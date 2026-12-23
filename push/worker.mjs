// Sends phone notifications. It runs on Cloudflare Workers, because Firebase's free plan has no
// place for a server.
//
// It trusts nobody: the caller has to be logged in, and the message, call or comment must really
// exist in the database, sent by that person a moment ago. The text is written here, and never
// contains what a message says.
const FIREBASE_KEYS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const FRESH_MS = 90_000;
const ID = /^[\w-]{1,200}$/;

const text = new TextEncoder();
const toBase64 = (bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const fromBase64 = (value) =>
  Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const part = (value) => JSON.parse(new TextDecoder().decode(fromBase64(value)));
const RSA = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };

// Kept between requests while this copy of the worker is alive.
let keys = { until: 0, list: [] };
let google = { until: 0, token: '' };

/** The user ID in a Firebase login token, or null when the token is not genuine. */
export async function verify(token, project, now = Date.now()) {
  try {
    const [head, body, signature] = token.split('.');
    const { alg, kid } = part(head);
    const claims = part(body);
    const seconds = now / 1000;
    if (alg !== 'RS256' || claims.aud !== project || claims.iss !== `https://securetoken.google.com/${project}`) return null;
    if (!(claims.exp > seconds) || !(claims.iat <= seconds + 60) || !claims.email_verified || !ID.test(claims.sub)) return null;
    if (keys.until < now || !keys.list.some((k) => k.kid === kid)) {
      keys = { until: now + 3_600_000, list: (await (await fetch(FIREBASE_KEYS)).json()).keys };
    }
    const jwk = keys.list.find((k) => k.kid === kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, RSA, false, ['verify']);
    const good = await crypto.subtle.verify(RSA.name, key, fromBase64(signature), text.encode(`${head}.${body}`));
    return good ? claims.sub : null;
  } catch {
    return null;
  }
}

async function googleToken(account) {
  if (google.until > Date.now()) return google.token;
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => toBase64(text.encode(JSON.stringify(value)));
  const body = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })}`;
  const pem = fromBase64(account.private_key.replace(/-----[^-]+-----|\s/g, ''));
  const key = await crypto.subtle.importKey('pkcs8', pem, RSA, false, ['sign']);
  const signature = toBase64(await crypto.subtle.sign(RSA.name, key, text.encode(body)));
  const answer = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${body}.${signature}`,
  });
  if (!answer.ok) throw new Error('Google login failed');
  google = { token: (await answer.json()).access_token, until: Date.now() + 3_000_000 };
  return google.token;
}

const plain = (value) => {
  const [[kind, data]] = Object.entries(value);
  if (kind === 'mapValue') return Object.fromEntries(Object.entries(data.fields ?? {}).map(([k, v]) => [k, plain(v)]));
  if (kind === 'arrayValue') return (data.values ?? []).map(plain);
  return kind === 'timestampValue' ? Date.parse(data) : data;
};

/** What to say about an event, or null when it did not happen. */
async function describe(event, me, to, id, read) {
  const pair = [me, to].sort().join('_');
  const fresh = (at) => Math.abs(Date.now() - at) < FRESH_MS;
  if (event === 'message') {
    const chat = await read(`conversations/${pair}`);
    if (chat?.lastFrom !== me || !fresh(chat.lastAt) || chat.muted?.[to]) return null;
    return { say: 'sent you a message', path: `/messages/${me}`, tag: `message-${me}` };
  }
  if (event === 'friend') {
    const f = await read(`friendships/${pair}`);
    if (f?.from !== me || f.state !== 'pending' || !fresh(f.at)) return null;
    return { say: 'wants to be your friend', path: '/friends', tag: `friend-${me}` };
  }
  if (event === 'call') {
    const call = await read(`calls/${id}`);
    if (call?.caller !== me || call.callee !== to || call.state !== 'ringing' || !fresh(call.createdAt)) return null;
    return { say: 'is calling you', path: '/home', tag: `call-${me}`, call: true };
  }
  if (event === 'snap') {
    const snap = await read(`snaps/${to}/inbox/${id}`);
    if (snap?.from !== me || !fresh(snap.at)) return null;
    return { say: 'sent you a snap', path: '/feed', tag: `snap-${me}` };
  }
  if (event === 'alert') {
    const alert = await read(`alerts/${to}/items/${id}`);
    if (alert?.from !== me || !fresh(alert.at)) return null;
    if (alert.kind === 'live') return { say: 'is live now', path: `/live/${me}`, tag: `live-${me}` };
    const say = alert.kind === 'comment' ? 'commented on your post' : 'reacted to your post';
    return { say, path: `/posts/${alert.place}/${to}/${alert.post}`, tag: `${alert.kind}-${alert.post}` };
  }
  return null;
}

async function handle(request, env) {
  const account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
  const project = account.project_id;
  const token = (request.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  const me = await verify(token, project);
  if (!me) return 401;
  const { event, to, id = '' } = await request.json().catch(() => ({}));
  if (!ID.test(to ?? '') || to === me || (id !== '' && !ID.test(id))) return 400;

  const headers = { Authorization: `Bearer ${await googleToken(account)}`, 'Content-Type': 'application/json' };
  const base = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/`;
  const read = async (path) => {
    const answer = await fetch(base + path, { headers });
    if (answer.status === 404) return null;
    if (!answer.ok) throw new Error(`Database: ${answer.status}`);
    return plain({ mapValue: await answer.json() });
  };
  const news = await describe(event, me, to, id, read);
  if (!news) return 404;

  const [profile, devices] = await Promise.all([
    read(`profiles/${me}`),
    fetch(`${base}devices/${to}/tokens?pageSize=10`, { headers }).then((r) => r.json()),
  ]);
  const body = `${profile?.displayName ?? 'Someone'} ${news.say}`;
  await Promise.all(
    (devices.documents ?? []).map(async (device) => {
      const answer = await fetch(`https://fcm.googleapis.com/v1/projects/${project}/messages:send`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: {
            token: device.fields.token.stringValue,
            notification: { title: 'Heylo', body },
            data: { path: news.path },
            android: {
              priority: 'HIGH',
              ttl: news.call ? '40s' : '86400s',
              notification: { channel_id: news.call ? 'calls' : 'social', tag: news.tag },
            },
          },
        }),
      });
      // The app was removed from that phone.
      if (answer.status === 404) await fetch(`https://firestore.googleapis.com/v1/${device.name}`, { method: 'DELETE', headers });
    }),
  );
  return 204;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') ?? '';
    const allowed = (env.ORIGINS ?? '').split(',').includes(origin);
    const headers = {
      Vary: 'Origin',
      ...(allowed ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' } : {}),
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST' || !allowed) return new Response(null, { status: 403, headers });
    try {
      return new Response(null, { status: await handle(request, env), headers });
    } catch (error) {
      console.error(error instanceof Error ? error.message : 'Failed');
      return new Response(null, { status: 500, headers });
    }
  },
};
