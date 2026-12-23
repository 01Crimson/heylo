import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection, deleteDoc, doc, getCountFromServer, getDoc, getDocs, limit, orderBy, query,
  serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, test } from 'vitest';

let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-heylo-social',
    firestore: { rules: readFileSync('../firestore.rules', 'utf8') },
  });
});
afterAll(() => env.cleanup());

const as = (uid: string) =>
  env
    .authenticatedContext(uid, { email_verified: true, auth_time: Math.floor(Date.now() / 1000) })
    .firestore();
type Db = ReturnType<typeof as>;
const seed = (path: string, data: object) =>
  env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), path), data));
const past = (seconds: number) => Timestamp.fromMillis(Date.now() - seconds * 1000);

const traits = {
  gender: 'female', country: 'PH', languages: ['English'], interests: ['Anime'],
  personalities: ['Chill'], purposes: ['Study together'],
};
const prefs = {
  genders: [], minAge: 18, maxAge: 110, countries: [], sameCountry: false, languages: [],
  interests: [], personalities: [], purposes: [], mode: 'random',
};
const entry = (prefChange: object = {}, change: object = {}) => ({
  state: 'waiting', callId: '', heartbeat: serverTimestamp(), joinedAt: serverTimestamp(),
  recent: [], prefs: { ...prefs, ...prefChange }, age: 25, ...traits, ...change,
});
const call = (caller: string, callee: string, change: object = {}) => ({
  participants: [caller, callee], caller, callee, kind: 'stranger', state: 'connecting',
  createdAt: serverTimestamp(), connectedAt: null, endedAt: null, endedBy: '', waited: 3,
  duration: 0, ...change,
});

beforeEach(async () => {
  await env.clearFirestore();
  for (const uid of ['ana', 'bea', 'cat']) {
    await seed(`private/${uid}`, {
      sessionsValidFrom: Timestamp.fromMillis(0), createdAt: past(1000), country: 'PH',
      presenceId: `${uid}`.padEnd(20, 'x'),
    });
    await seed(`profiles/${uid}`, { age: 25, username: uid, ...traits });
  }
});

const wait = (uid: string, p: object = {}, c: object = {}) =>
  setDoc(doc(as(uid), 'sessions', uid), entry(p, c));
function claim(caller: string, callee: string, id = 'call1', db: Db = as(caller)) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'calls', id), call(caller, callee));
  batch.update(doc(db, 'sessions', caller), { state: 'matched', callId: id });
  batch.update(doc(db, 'sessions', callee), { state: 'matched', callId: id });
  return batch.commit();
}
const end = (uid: string, id = 'call1') =>
  updateDoc(doc(as(uid), 'calls', id), {
    state: 'ended', endedAt: serverTimestamp(), endedBy: uid, duration: 5,
  });

test('two people who fit are matched in one step', async () => {
  await assertSucceeds(wait('ana'));
  await assertSucceeds(wait('bea'));
  await assertSucceeds(getDoc(doc(as('ana'), 'sessions/bea')));
  await assertSucceeds(claim('ana', 'bea'));
});

test('waiting entries must be honest, and only about yourself', async () => {
  await assertFails(wait('ana', {}, { age: 19 }));
  await assertFails(wait('ana', {}, { gender: 'male' }));
  await assertFails(wait('ana', { minAge: 16 }));
  await assertFails(setDoc(doc(as('bea'), 'sessions/ana'), entry()));
});

test.each([
  ['gender', { genders: ['male'] }],
  ['age', { minAge: 30 }],
  ['country', { countries: ['JP'] }],
  ['strict interests', { mode: 'strict', interests: ['Sports'] }],
])('a required %s preference is enforced from both sides', async (_, wish) => {
  await wait('ana', wish);
  await wait('bea');
  await assertFails(claim('ana', 'bea'));
  await assertFails(claim('bea', 'ana'));
});

test('smart matching treats interests as a wish, not a requirement', async () => {
  await wait('ana', { mode: 'smart', interests: ['Sports'] });
  await wait('bea');
  await assertSucceeds(claim('ana', 'bea'));
});

test('no match with yourself, blocked, banned, recent, absent or busy people', async () => {
  await wait('ana');
  await assertFails(claim('ana', 'ana'));
  await assertFails(claim('ana', 'bea'));
  await wait('bea');
  await seed('blocks/bea/people/ana', { name: 'Ana' });
  await assertFails(claim('ana', 'bea'));
  await env.withSecurityRulesDisabled((c) => deleteDoc(doc(c.firestore(), 'blocks/bea/people/ana')));
  await seed('bans/bea', { until: Timestamp.fromMillis(Date.now() + 1e6) });
  await assertFails(claim('ana', 'bea'));
  await env.withSecurityRulesDisabled((c) => deleteDoc(doc(c.firestore(), 'bans/bea')));
  await wait('bea', {}, { recent: ['ana'] });
  await assertFails(claim('ana', 'bea'));
  await seed('sessions/bea', { ...entry(), heartbeat: past(90), joinedAt: past(90) });
  await assertFails(claim('ana', 'bea'));
  await seed('sessions/bea', { ...entry(), state: 'matched', callId: 'other' });
  await assertFails(claim('ana', 'bea'));
});

test('of two people claiming the same person at once, only one succeeds', async () => {
  await wait('ana');
  await wait('bea');
  await wait('cat');
  const results = await Promise.allSettled([claim('ana', 'bea', 'c1'), claim('cat', 'bea', 'c2')]);
  if (results.filter((r) => r.status === 'fulfilled').length !== 1) throw new Error('Double match');
});

test('nobody can search again until their call has ended', async () => {
  await wait('ana');
  await wait('bea');
  await claim('ana', 'bea');
  await assertFails(wait('ana'));
  await assertFails(deleteDoc(doc(as('ana'), 'sessions/ana')));
  await assertFails(end('cat'));
  await assertSucceeds(end('bea'));
  await assertFails(end('ana'));
  await assertSucceeds(wait('ana'));
  await assertSucceeds(deleteDoc(doc(as('bea'), 'sessions/bea')));
});

test('others can only clear out abandoned entries', async () => {
  await wait('ana');
  await assertFails(deleteDoc(doc(as('bea'), 'sessions/ana')));
  await seed('sessions/ana', { ...entry(), heartbeat: past(200) });
  await assertSucceeds(deleteDoc(doc(as('bea'), 'sessions/ana')));
});

test('the waiting list is only served in small pages', async () => {
  await wait('ana');
  const list = collection(as('bea'), 'sessions');
  await assertSucceeds(getDocs(query(list, where('heartbeat', '>', past(40)), orderBy('heartbeat', 'desc'), limit(30))));
  await assertFails(getDocs(list));
});

test('connection details are private to the two people, while the call lasts', async () => {
  await wait('ana');
  await wait('bea');
  await claim('ana', 'bea');
  const signal = (uid: string, from = uid) =>
    setDoc(doc(collection(as(uid), 'calls/call1/signals')), { from, data: '{}', at: serverTimestamp() });
  await assertSucceeds(signal('ana'));
  await assertFails(signal('ana', 'bea'));
  await assertFails(signal('cat'));
  await assertSucceeds(getDocs(collection(as('bea'), 'calls/call1/signals')));
  await assertFails(getDocs(collection(as('cat'), 'calls/call1/signals')));
  await assertFails(getDoc(doc(as('cat'), 'calls/call1')));
  await assertSucceeds(updateDoc(doc(as('bea'), 'calls/call1'), { state: 'active', connectedAt: serverTimestamp() }));
  await end('ana');
  await assertFails(signal('ana'));
});

const ask = (from: string, to: string) => {
  const people = [from, to].sort();
  return setDoc(doc(as(from), 'friendships', people.join('_')), {
    people, from, state: 'pending', at: serverTimestamp(),
  });
};
const accept = (uid: string, id: string) =>
  updateDoc(doc(as(uid), 'friendships', id), { state: 'accepted', at: serverTimestamp() });

test('friendship needs the other person to say yes', async () => {
  await assertSucceeds(ask('bea', 'ana'));
  await assertFails(accept('bea', 'ana_bea'));
  await assertFails(accept('cat', 'ana_bea'));
  await assertSucceeds(accept('ana', 'ana_bea'));
  await assertSucceeds(getDocs(query(collection(as('ana'), 'friendships'), where('people', 'array-contains', 'ana'))));
  await assertFails(getDocs(collection(as('ana'), 'friendships')));
  await assertSucceeds(deleteDoc(doc(as('bea'), 'friendships/ana_bea')));
});

test('blocks and the "allow requests" setting stop friend requests', async () => {
  await assertSucceeds(setDoc(doc(as('ana'), 'blocks/ana/people/bea'), { name: 'Bea', at: serverTimestamp() }));
  await assertFails(ask('bea', 'ana'));
  await assertFails(getDoc(doc(as('bea'), 'blocks/ana/people/bea')));
  await seed('private/ana', { sessionsValidFrom: Timestamp.fromMillis(0), privacy: { requests: false } });
  await assertFails(ask('cat', 'ana'));
});

const send = (from: string, text: string, first = false) => {
  const db = as(from);
  const batch = writeBatch(db);
  const last = { lastText: text, lastFrom: from, lastAt: serverTimestamp() };
  const chat = doc(db, 'conversations/ana_bea');
  if (first) {
    batch.set(chat, { people: ['ana', 'bea'], ...last, read: {}, delivered: {}, typing: {}, cleared: {}, muted: {} });
  } else batch.update(chat, last);
  batch.set(doc(collection(db, 'conversations/ana_bea/messages')), { from, text, at: serverTimestamp() });
  return batch.commit();
};

test('only friends can message, others cannot read, and flooding is stopped', async () => {
  await assertFails(send('ana', 'hi', true));
  await ask('ana', 'bea');
  await assertFails(send('ana', 'hi', true));
  await accept('bea', 'ana_bea');
  await assertSucceeds(send('ana', 'hi', true));
  await assertFails(send('ana', 'again at once'));
  await assertSucceeds(send('bea', 'hey'));
  await assertFails(send('bea', 'x'.repeat(1001)));
  await assertFails(getDocs(collection(as('cat'), 'conversations/ana_bea/messages')));
  await assertSucceeds(updateDoc(doc(as('ana'), 'conversations/ana_bea'), { 'read.ana': serverTimestamp() }));
  await assertFails(updateDoc(doc(as('ana'), 'conversations/ana_bea'), { 'read.bea': serverTimestamp() }));
  await deleteDoc(doc(as('ana'), 'friendships/ana_bea'));
  await new Promise((r) => setTimeout(r, 500));
  await assertFails(send('bea', 'still there?'));
});

test('friends can call each other, unless calls are turned off', async () => {
  const ring = (id: string) =>
    setDoc(doc(as('ana'), 'calls', id), call('ana', 'bea', { kind: 'friend', state: 'ringing', waited: 0 }));
  await assertFails(ring('r1'));
  await ask('ana', 'bea');
  await accept('bea', 'ana_bea');
  await assertSucceeds(ring('r1'));
  await assertSucceeds(getDocs(query(collection(as('bea'), 'calls'), where('callee', '==', 'bea'), where('state', '==', 'ringing'))));
  await assertFails(updateDoc(doc(as('ana'), 'calls/r1'), { state: 'connecting' }));
  await assertSucceeds(updateDoc(doc(as('bea'), 'calls/r1'), { state: 'connecting' }));
  await seed('private/bea', { sessionsValidFrom: Timestamp.fromMillis(0), privacy: { calls: false } });
  await assertFails(ring('r2'));
});

test('online people can be counted without showing who they are', async () => {
  const beat = (uid: string, id: string) =>
    setDoc(doc(as(uid), 'presence', id), { at: serverTimestamp(), joined: (joined[uid] ??= past(0)) });
  const joined: Record<string, Timestamp> = {};
  await env.withSecurityRulesDisabled(async (c) => {
    joined.ana = (await getDoc(doc(c.firestore(), 'private/ana'))).data()?.createdAt;
  });
  await assertSucceeds(beat('ana', 'ana'.padEnd(20, 'x')));
  await assertFails(beat('ana', 'bea'.padEnd(20, 'x')));
  await assertSucceeds(getCountFromServer(query(collection(as('bea'), 'presence'), where('at', '>', past(300)))));
  await setDoc(doc(as('ana'), 'status/ana'), { at: serverTimestamp() });
  await assertFails(getDoc(doc(as('bea'), 'status/ana')));
});

const report = (from: string, against: string, id = `call1_${from}`, callId = 'call1') =>
  setDoc(doc(as(from), 'reports', id), {
    from, against, category: 'spam', details: '', callId, messages: [], state: 'open',
    at: serverTimestamp(), assignedTo: '', decision: '', auditId: '',
  });

test('people can report someone they really met, once', async () => {
  await wait('ana');
  await wait('bea');
  await claim('ana', 'bea');
  await end('ana');
  await assertSucceeds(report('ana', 'bea'));
  await assertFails(report('ana', 'bea'));
  await assertFails(report('ana', 'cat', 'call1_ana2'));
  await assertFails(report('cat', 'bea'));
  await assertFails(getDoc(doc(as('bea'), 'reports/call1_ana')));
});

function suspend(by: string, uid: string, days: number, permanent = false, log = true) {
  const db = as(by);
  const batch = writeBatch(db);
  const id = `a${Math.random()}`.replace('.', '');
  batch.set(doc(db, 'bans', uid), {
    until: Timestamp.fromMillis(Date.now() + days * 864e5), permanent, reason: 'Spam',
    at: serverTimestamp(), auditId: id,
  });
  if (log) {
    batch.set(doc(db, 'audit', id), { by, action: 'suspend', target: uid, note: '', at: serverTimestamp() });
  }
  return batch.commit();
}

test('staff powers: logged, limited, and not self-granted', async () => {
  await assertFails(suspend('ana', 'bea', 1));
  await assertFails(setDoc(doc(as('ana'), 'admins/ana'), { role: 'administrator', auditId: 'x' }));
  await seed('admins/ana', { role: 'moderator' });
  await assertFails(suspend('ana', 'bea', 1, false, false));
  await assertFails(suspend('ana', 'bea', 90));
  await assertFails(suspend('ana', 'bea', 1, true));
  await assertSucceeds(suspend('ana', 'bea', 7));
  await assertFails(wait('bea'));
  await assertSucceeds(getDocs(collection(as('ana'), 'audit')));
  await seed('audit/old', { by: 'cat' });
  await assertFails(deleteDoc(doc(as('ana'), 'audit/old')));
  await seed('admins/cat', { role: 'administrator' });
  await assertFails(suspend('ana', 'cat', 1));
  await assertSucceeds(suspend('cat', 'bea', 36500, true));
  // Staff cannot listen in on private things.
  await seed('conversations/bea_dan', { people: ['bea', 'dan'] });
  await assertFails(getDoc(doc(as('cat'), 'conversations/bea_dan')));
  await assertFails(getDoc(doc(as('cat'), 'private/bea')));
  await seed('calls/x', { participants: ['bea', 'dan'], state: 'active' });
  await assertFails(getDocs(collection(as('cat'), 'calls/x/signals')));
});

test('only a banned person can appeal, once, and staff answer it', async () => {
  const appeal = (uid: string) =>
    setDoc(doc(as(uid), 'appeals', uid), { text: 'Please look again.', state: 'open', answer: '', at: serverTimestamp(), auditId: '' });
  await assertFails(appeal('bea'));
  await seed('bans/bea', { until: Timestamp.fromMillis(Date.now() + 1e6) });
  await assertSucceeds(appeal('bea'));
  await assertFails(appeal('bea'));
  await assertFails(updateDoc(doc(as('bea'), 'appeals/bea'), { state: 'accepted', answer: 'yes', auditId: 'q' }));
});
