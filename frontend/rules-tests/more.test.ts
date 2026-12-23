import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection, deleteDoc, deleteField, doc, getDoc, getDocs, increment, limit, orderBy, query, serverTimestamp,
  setDoc, Timestamp, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, test } from 'vitest';

let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-heylo-more',
    firestore: { rules: readFileSync('../firestore.rules', 'utf8') },
  });
});
afterAll(() => env.cleanup());
const as = (uid: string) =>
  env.authenticatedContext(uid, { email_verified: true, auth_time: Math.floor(Date.now() / 1000) }).firestore();
type Db = ReturnType<typeof as>;
const seed = (path: string, data: object) =>
  env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), path), data));
const PHOTO = 'data:image/webp;base64,' + 'A'.repeat(400);
const later = (hours: number) => Timestamp.fromMillis(Date.now() + hours * 3_600_000);
const batch = async (uid: string, fill: (b: ReturnType<typeof writeBatch>, db: Db) => void) => {
  const db = as(uid);
  const b = writeBatch(db);
  fill(b, db);
  await b.commit();
};

beforeEach(async () => {
  await env.clearFirestore();
  for (const uid of ['ana', 'bea', 'cat', 'mod']) {
    await seed(`private/${uid}`, { sessionsValidFrom: Timestamp.fromMillis(0) });
    await seed(`profiles/${uid}`, { displayName: `${uid} Reyes`, username: uid });
  }
  await seed('friendships/ana_bea', { people: ['ana', 'bea'], state: 'accepted' });
  await seed('admins/mod', { role: 'moderator' });
  await seed('feed/p1', { author: 'ana', text: 'Hi', media: [], flags: 0, reactions: {} });
  await seed('walls/ana/posts/w1', { author: 'ana', text: 'Hi', media: [], flags: 0, reactions: {} });
});

const comment = (uid: string, place: string, id: string, by = 1, text = 'Nice') =>
  batch(uid, (b, db) => {
    b.set(doc(db, place, 'comments', id), { author: uid, text, at: serverTimestamp() });
    b.update(doc(db, place), { comments: increment(by), lastComment: id });
  });
const uncomment = (uid: string, place: string, id: string) =>
  batch(uid, (b, db) => {
    b.delete(doc(db, place, 'comments', id));
    b.update(doc(db, place), { comments: increment(-1), lastComment: id });
  });

test('comments are counted honestly, even on posts from before comments existed', async () => {
  await assertSucceeds(comment('cat', 'feed/p1', 'c1'));
  await assertFails(comment('cat', 'feed/p1', 'c2', 5));
  await assertFails(comment('cat', 'feed/p1', 'c1'));
  await assertFails(comment('cat', 'feed/p1', 'c2', 1, 'x'.repeat(501)));
  await assertFails(updateDoc(doc(as('cat'), 'feed/p1'), { comments: increment(1), lastComment: 'zz' }));
  await assertFails(setDoc(doc(as('cat'), 'feed/p1/comments/c9'), { author: 'cat', text: 'x', at: serverTimestamp() }));
  await assertFails(comment('cat', 'walls/ana/posts/w1', 'c1'));
  await assertSucceeds(comment('bea', 'walls/ana/posts/w1', 'c1'));
  await assertFails(getDocs(query(collection(as('cat'), 'walls/ana/posts/w1/comments'), limit(20))));
  await seed('blocks/ana/people/cat', { name: 'Cat' });
  await assertFails(comment('cat', 'feed/p1', 'c3'));
});

test('comments can be deleted by their writer, the post’s author and staff', async () => {
  for (const id of ['c1', 'c2', 'c3']) await comment('cat', 'feed/p1', id);
  await assertFails(uncomment('bea', 'feed/p1', 'c1'));
  await assertSucceeds(uncomment('cat', 'feed/p1', 'c1'));
  await assertSucceeds(uncomment('ana', 'feed/p1', 'c2'));
  await assertFails(deleteDoc(doc(as('cat'), 'feed/p1/comments/c3')));
  await assertFails(uncomment('mod', 'feed/p1', 'c3'));
  await assertSucceeds(
    batch('mod', (b, db) => {
      b.set(doc(db, 'audit/post_c3'), { by: 'mod', action: 'remove', target: 'cat', note: '', at: serverTimestamp() });
      b.delete(doc(db, 'feed/p1/comments/c3'));
      b.update(doc(db, 'feed/p1'), { comments: increment(-1), lastComment: 'c3' });
    }),
  );
});

test('staff can take a comment away from a friends-only post, and nothing else there', async () => {
  await comment('bea', 'walls/ana/posts/w1', 'c1');
  await assertFails(updateDoc(doc(as('mod'), 'walls/ana/posts/w1'), { flags: increment(1) }));
  await assertFails(comment('mod', 'walls/ana/posts/w1', 'c2'));
  await assertFails(uncomment('mod', 'walls/ana/posts/w1', 'c1'));
  await assertSucceeds(
    batch('mod', (b, db) => {
      b.set(doc(db, 'audit/post_c1'), { by: 'mod', action: 'remove', target: 'bea', note: '', at: serverTimestamp() });
      b.delete(doc(db, 'walls/ana/posts/w1/comments/c1'));
      b.update(doc(db, 'walls/ana/posts/w1'), { comments: increment(-1), lastComment: 'c1' });
    }),
  );
});

test('a comment can be reported once', async () => {
  await comment('cat', 'feed/p1', 'c1');
  const report = (against: string) =>
    setDoc(doc(as('bea'), 'reports/c_c1_bea'), {
      from: 'bea', against, category: 'hate', details: '', callId: 'p1', messages: ['Nice'], state: 'open',
      at: serverTimestamp(), assignedTo: '', decision: '', auditId: '', post: 'feed', comment: 'c1', owner: 'ana',
    });
  await assertFails(report('ana'));
  await assertSucceeds(report('cat'));
  await assertFails(report('cat'));
});

test('search finds only people who allow it', async () => {
  const entry = { name: 'ana reyes', last: 'reyes', username: 'ana' };
  await assertFails(setDoc(doc(as('ana'), 'directory/ana'), { ...entry, name: 'someone else' }));
  await assertFails(setDoc(doc(as('bea'), 'directory/ana'), entry));
  await assertSucceeds(setDoc(doc(as('ana'), 'directory/ana'), entry));
  const list = collection(as('cat'), 'directory');
  await assertSucceeds(getDocs(query(list, orderBy('name'), where('name', '>=', 'an'), limit(10))));
  await assertFails(getDocs(list));
  await seed('private/ana', { sessionsValidFrom: Timestamp.fromMillis(0), privacy: { search: false } });
  await assertFails(setDoc(doc(as('ana'), 'directory/ana'), entry));
  await assertSucceeds(deleteDoc(doc(as('ana'), 'directory/ana')));
});

const send = (from: string, id: string, extra: object, photo = false) =>
  batch(from, (b, db) => {
    b.update(doc(db, 'conversations/ana_bea'), { lastText: 'Photo', lastFrom: from, lastAt: serverTimestamp() });
    b.set(doc(db, 'conversations/ana_bea/messages', id), { from, text: '', at: serverTimestamp(), ...extra });
    if (photo) b.set(doc(db, 'conversations/ana_bea/messages', id, 'media/0'), { data: PHOTO });
  });

test('chat pictures and reactions stay between the two friends', async () => {
  await seed('conversations/ana_bea', {
    people: ['ana', 'bea'], lastText: 'x', lastFrom: 'bea', lastAt: Timestamp.fromMillis(0),
    read: {}, delivered: {}, typing: {}, cleared: {}, muted: {},
  });
  await assertFails(send('ana', 'm0', {}));
  await assertSucceeds(send('ana', 'm1', { photo: 1.5 }, true));
  const picture = 'conversations/ana_bea/messages/m1/media/0';
  await assertSucceeds(getDoc(doc(as('bea'), picture)));
  await assertFails(getDoc(doc(as('cat'), picture)));
  await assertFails(getDoc(doc(as('mod'), picture)));
  const react = (uid: string, key: string, kind: unknown) =>
    updateDoc(doc(as(uid), 'conversations/ana_bea/messages/m1'), { [`reactions.${key}`]: kind });
  await assertSucceeds(react('bea', 'bea', 'love'));
  await assertSucceeds(react('ana', 'ana', 'laugh'));
  await assertFails(react('bea', 'ana', 'sad'));
  await assertFails(react('bea', 'bea', 'bomb'));
  await assertFails(react('cat', 'cat', 'love'));
  await assertSucceeds(react('bea', 'bea', deleteField()));
  await assertFails(updateDoc(doc(as('ana'), 'conversations/ana_bea/messages/m1'), { text: 'edited' }));
});

const story = (uid: string, id: string, hours: number) =>
  batch(uid, (b, db) => {
    b.set(doc(db, 'stories', uid, 'items', id), {
      at: serverTimestamp(), expiresAt: later(hours), text: '', media: [{ kind: 'photo', ratio: 0.5625, parts: 0 }],
    });
    b.set(doc(db, 'stories', uid, 'items', id, 'media/0'), { data: PHOTO });
    b.set(doc(db, 'walls', uid), { lastAt: serverTimestamp() });
  });

test('stories are for friends and end after a day', async () => {
  await assertFails(story('ana', 's1', 72));
  await assertSucceeds(story('ana', 's1', 24));
  const list = (uid: string) =>
    getDocs(query(collection(as(uid), 'stories/ana/items'), where('expiresAt', '>', Timestamp.now()), limit(20)));
  await assertSucceeds(list('bea'));
  await assertFails(list('cat'));
  await assertSucceeds(getDoc(doc(as('bea'), 'stories/ana/items/s1/media/0')));
  await assertFails(getDoc(doc(as('cat'), 'stories/ana/items/s1/media/0')));
  await seed('stories/ana/items/s1', { expiresAt: later(-1) });
  await assertFails(getDoc(doc(as('bea'), 'stories/ana/items/s1/media/0')));
});

test('a snap reaches one friend, and either side can delete it', async () => {
  const snap = (from: string, to: string, id: string) =>
    batch(from, (b, db) => {
      b.set(doc(db, 'snaps', to, 'inbox', id), { from, at: serverTimestamp(), expiresAt: later(24), text: 'hey', ratio: 0.75 });
      b.set(doc(db, 'snaps', to, 'inbox', id, 'media/0'), { data: PHOTO });
    });
  await assertFails(snap('cat', 'ana', 'x'));
  await assertSucceeds(snap('ana', 'bea', 's1'));
  await assertSucceeds(getDocs(query(collection(as('bea'), 'snaps/bea/inbox'), limit(20))));
  await assertFails(getDocs(query(collection(as('ana'), 'snaps/bea/inbox'), limit(20))));
  await assertSucceeds(getDoc(doc(as('bea'), 'snaps/bea/inbox/s1/media/0')));
  await assertFails(getDoc(doc(as('ana'), 'snaps/bea/inbox/s1/media/0')));
  await assertSucceeds(
    batch('bea', (b, db) => {
      b.delete(doc(db, 'snaps/bea/inbox/s1'));
      b.delete(doc(db, 'snaps/bea/inbox/s1/media/0'));
    }),
  );
});

test('only friends can join a live video', async () => {
  const go = (uid: string) =>
    setDoc(doc(as(uid), 'live/ana'), { title: 'Hi', startedAt: serverTimestamp(), beat: serverTimestamp() });
  const watch = (uid: string) => setDoc(doc(as(uid), 'live/ana/viewers', uid), { at: serverTimestamp() });
  await assertFails(watch('bea'));
  await assertFails(go('bea'));
  await assertSucceeds(go('ana'));
  await assertSucceeds(watch('bea'));
  await assertFails(watch('cat'));
  await assertFails(getDoc(doc(as('cat'), 'live/ana')));
  const signal = (uid: string, viewer: string) =>
    setDoc(doc(collection(as(uid), 'live/ana/viewers', viewer, 'signals')), { from: uid, data: '{}', at: serverTimestamp() });
  await assertSucceeds(signal('ana', 'bea'));
  await assertSucceeds(signal('bea', 'bea'));
  await assertFails(signal('cat', 'bea'));
});

test('alerts are only sent about real things', async () => {
  const alert = (from: string, to: string, kind: string, post: string, place: string) =>
    setDoc(doc(as(from), 'alerts', to, 'items', `${kind}_${post}_${from}`), { from, kind, post, place, at: serverTimestamp() });
  await assertSucceeds(alert('cat', 'ana', 'comment', 'p1', 'feed'));
  await assertFails(alert('cat', 'bea', 'comment', 'p1', 'feed'));
  await assertFails(alert('cat', 'ana', 'react', 'nope', 'feed'));
  await assertFails(alert('cat', 'ana', 'comment', 'w1', 'wall'));
  await assertSucceeds(alert('bea', 'ana', 'react', 'w1', 'wall'));
  await assertFails(alert('ana', 'bea', 'live', 'live', ''));
  await assertSucceeds(getDocs(query(collection(as('ana'), 'alerts/ana/items'), limit(30))));
  await assertFails(getDocs(query(collection(as('cat'), 'alerts/ana/items'), limit(30))));
  await assertFails(getDoc(doc(as('cat'), 'devices/ana/tokens/x')));
});
