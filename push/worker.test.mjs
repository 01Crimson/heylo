import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign } from 'node:crypto';
import { beforeEach, test } from 'node:test';
import worker from './worker.mjs';

const firebase = generateKeyPairSync('rsa', { modulusLength: 2048 });
const stranger = generateKeyPairSync('rsa', { modulusLength: 2048 });
const server = generateKeyPairSync('rsa', { modulusLength: 2048 });
const env = {
  ORIGINS: 'https://heyloapp.web.app',
  FIREBASE_SERVICE_ACCOUNT: JSON.stringify({
    project_id: 'demo', client_email: 'x@demo', private_key: server.privateKey.export({ type: 'pkcs8', format: 'pem' }),
  }),
};
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');
function login(sub, { pair = firebase, ...extra } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({ sub, aud: 'demo', iss: 'https://securetoken.google.com/demo', iat: now - 5, exp: now + 3000, email_verified: true, ...extra })}`;
  return `${body}.${createSign('RSA-SHA256').update(body).sign(pair.privateKey, 'base64url')}`;
}
const s = (stringValue) => ({ stringValue });
const at = (ms) => ({ timestampValue: new Date(Date.now() + ms).toISOString() });
let documents;
let sent;
let deleted;
beforeEach(() => {
  sent = [];
  deleted = [];
  documents = {
    'profiles/ana': { displayName: s('Ana') },
    'conversations/ana_bea': { lastFrom: s('ana'), lastAt: at(0), lastText: s('secret words'), muted: { mapValue: {} } },
    'calls/c1': { caller: s('ana'), callee: s('bea'), state: s('ringing'), createdAt: at(0) },
    'alerts/bea/items/comment_p1_ana': { from: s('ana'), kind: s('comment'), post: s('p1'), place: s('feed'), at: at(0) },
  };
  globalThis.fetch = async (url, options = {}) => {
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
    if (url.includes('securetoken@system')) return json({ keys: [{ ...firebase.publicKey.export({ format: 'jwk' }), kid: 'k1' }] });
    if (url.includes('oauth2')) return json({ access_token: 'google' });
    assert.equal(options.headers.Authorization, 'Bearer google');
    if (options.method === 'DELETE') return deleted.push(url), json({});
    if (url.includes('fcm')) {
      const { message } = JSON.parse(options.body);
      sent.push(message);
      return json({}, message.token === 'gone' ? 404 : 200);
    }
    if (url.includes('/tokens')) return json({ documents: ['phone', 'gone'].map((t) => ({ name: `projects/demo/${t}`, fields: { token: s(t) } })) });
    const fields = documents[url.split('/documents/')[1]];
    return fields ? json({ fields }) : json({}, 404);
  };
});
const ask = (token, body, origin = 'https://heyloapp.web.app') =>
  worker.fetch(new Request('https://push.test', { method: 'POST', headers: { Origin: origin, Authorization: `Bearer ${token}` }, body: JSON.stringify(body) }), env).then((r) => r.status);

test('a real message reaches the phones, without its text', async () => {
  assert.equal(await ask(login('ana'), { event: 'message', to: 'bea' }), 204);
  assert.equal(sent[0].notification.body, 'Ana sent you a message');
  assert.equal(sent[0].data.path, '/messages/ana');
  assert.ok(!JSON.stringify(sent).includes('secret'));
  assert.equal(deleted.length, 1);
});
test('calls ring loudly and comments open the post', async () => {
  assert.equal(await ask(login('ana'), { event: 'call', to: 'bea', id: 'c1' }), 204);
  assert.equal(sent[0].android.notification.channel_id, 'calls');
  assert.equal(await ask(login('ana'), { event: 'alert', to: 'bea', id: 'comment_p1_ana' }), 204);
  assert.equal(sent.at(-1).data.path, '/posts/feed/bea/p1');
});
test('forged, expired and unverified logins are refused', async () => {
  const body = { event: 'message', to: 'bea' };
  for (const token of ['', 'a.b.c', login('ana', { pair: stranger }), login('ana', { exp: 1 }), login('ana', { aud: 'other' }), login('ana', { email_verified: false })]) {
    assert.equal(await ask(token, body), 401);
  }
  assert.equal(await ask(login('ana'), body, 'https://evil.example'), 403);
  assert.equal(sent.length, 0);
});
test('nothing is sent about things that did not happen', async () => {
  assert.equal(await ask(login('cat'), { event: 'message', to: 'bea' }), 404);
  assert.equal(await ask(login('bea'), { event: 'message', to: 'ana' }), 404);
  assert.equal(await ask(login('ana'), { event: 'message', to: '../x' }), 400);
  assert.equal(await ask(login('ana'), { event: 'call', to: 'bea', id: 'nope' }), 404);
  documents['conversations/ana_bea'].lastAt = at(-600_000);
  assert.equal(await ask(login('ana'), { event: 'message', to: 'bea' }), 404);
  documents['conversations/ana_bea'].lastAt = at(0);
  documents['conversations/ana_bea'].muted = { mapValue: { fields: { bea: { booleanValue: true } } } };
  assert.equal(await ask(login('ana'), { event: 'message', to: 'bea' }), 404);
  assert.equal(sent.length, 0);
});
