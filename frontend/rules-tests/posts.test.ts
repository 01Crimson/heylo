import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import {
  Bytes, collection, deleteDoc, doc, getDoc, getDocs, increment, limit, orderBy, query, serverTimestamp, setDoc,
  Timestamp, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, test } from 'vitest';

let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-heylo-posts',
    firestore: { rules: readFileSync('../firestore.rules', 'utf8') },
  });
});
afterAll(() => env.cleanup());

const as = (uid: string) =>
  env.authenticatedContext(uid, { email_verified: true, auth_time: Math.floor(Date.now() / 1000) }).firestore();
const seed = (path: string, data: object) =>
  env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), path), data));
const PHOTO = 'data:image/webp;base64,' + 'A'.repeat(400);
const none = { love: 0, laugh: 0, angry: 0, sad: 0 };

beforeEach(async () => {
  await env.clearFirestore();
  for (const uid of ['ana', 'bea', 'cat', 'dan', 'mod']) {
    await seed(`private/${uid}`, { sessionsValidFrom: Timestamp.fromMillis(0) });
  }
  await seed('friendships/ana_bea', { people: ['ana', 'bea'], state: 'accepted' });
  await seed('admins/mod', { role: 'moderator' });
});

function post(uid: string, place: string, change: object = {}, photo = '', by = uid) {
  const db = as(by);
  const batch = writeBatch(db);
  batch.set(doc(db, place), {
    author: uid, text: 'Hello', media: photo ? [{ kind: 'photo', ratio: 1, parts: 0 }] : [], at: serverTimestamp(), reactions: none, flags: 0, ...change,
  });
  if (photo) {
    batch.set(doc(db, place, 'media/0'), { data: photo });
    batch.set(doc(db, place, 'media/thumb'), { data: PHOTO });
  }
  batch.set(doc(db, 'walls', by), { lastAt: serverTimestamp() });
  return batch.commit();
}
function react(uid: string, place: string, kind: string | null, counts: Record<string, number>) {
  const db = as(uid);
  const batch = writeBatch(db);
  const mine = doc(db, place, 'reactions', uid);
  if (kind) batch.set(mine, { kind, at: serverTimestamp() });
  else batch.delete(mine);
  batch.update(doc(db, place), Object.fromEntries(Object.entries(counts).map(([k, n]) => [`reactions.${k}`, increment(n)])));
  return batch.commit();
}

test('members can post text or a photo, as themselves, and not too fast', async () => {
  await assertSucceeds(post('ana', 'feed/p1', {}, PHOTO));
  await assertFails(post('ana', 'feed/p2'));
  await assertFails(post('ana', 'feed/p3', {}, '', 'bea'));
  await assertFails(post('bea', 'feed/p4', { text: '' }));
  await assertFails(post('bea', 'feed/p4', { reactions: { ...none, love: 99 } }));
  await assertFails(post('bea', 'feed/p4', {}, 'data:image/svg+xml;base64,AAAA'.padEnd(60, 'A')));
  await assertSucceeds(post('bea', 'feed/p4', {}, 'data:image/jpeg;base64,' + 'A'.repeat(240_000)));
  const list = collection(as('cat'), 'feed');
  await assertSucceeds(getDocs(query(list, orderBy('at', 'desc'), limit(20))));
  await assertSucceeds(getDocs(query(list, where('author', '==', 'ana'), limit(50))));
  await assertFails(getDocs(list));
  await assertFails(getDocs(query(collection(env.unauthenticatedContext().firestore(), 'feed'), limit(5))));
});

test('several photos and videos fit in one post, within the limits', async () => {
  const album = (id: string, media: object[], pieces: Record<string, object>) => {
    const db = as('ana');
    const batch = writeBatch(db);
    batch.set(doc(db, 'feed', id), { author: 'ana', text: '', media, at: serverTimestamp(), reactions: none, flags: 0 });
    for (const [name, data] of Object.entries(pieces)) batch.set(doc(db, 'feed', id, 'media', name), data);
    batch.set(doc(db, 'walls/ana'), { lastAt: serverTimestamp() });
    return batch.commit();
  };
  const photo = { kind: 'photo', ratio: 1, parts: 0 };
  const video = { kind: 'mp4', ratio: 0.75, parts: 3 };
  const still = { data: PHOTO };
  const piece = (size: number) => ({ bytes: Bytes.fromUint8Array(new Uint8Array(size)) });
  await assertFails(album('a', Array(7).fill(photo), { '0': still }));
  await assertFails(album('a', [{ ...video, parts: 4 }], { '0': still }));
  await assertFails(album('a', [{ kind: 'exe', ratio: 1, parts: 1 }], { '0': still }));
  await assertFails(album('a', [video], { '0': still, '0_0': piece(900_001) }));
  await assertFails(album('a', [video], { '0': still, '0_3': piece(10) }));
  await assertFails(album('a', [], { '0': still }));
  await assertSucceeds(
    album('a', [video, photo, video, photo, photo, photo], {
      '0': still, '1': still, '2': still, '3': still, '4': still, '5': still, thumb: still,
      '0_0': piece(900_000), '0_1': piece(900_000), '0_2': piece(600_000),
      '2_0': piece(900_000), '2_1': piece(900_000), '2_2': piece(600_000),
    }),
  );
  await assertFails(setDoc(doc(as('ana'), 'feed/a/media/1_0'), piece(10)));
});

test('friends-only posts are only for friends', async () => {
  await assertSucceeds(post('ana', 'walls/ana/posts/p1', {}, PHOTO));
  const read = (uid: string) => getDocs(query(collection(as(uid), 'walls/ana/posts'), orderBy('at', 'desc'), limit(20)));
  await assertSucceeds(read('bea'));
  await assertFails(read('cat'));
  await assertFails(getDoc(doc(as('cat'), 'walls/ana/posts/p1/media/0')));
  await assertSucceeds(getDoc(doc(as('bea'), 'walls/ana/posts/p1/media/0')));
  await assertFails(post('ana', 'walls/bea/posts/x'));
  await assertFails(react('cat', 'walls/ana/posts/p1', 'love', { love: 1 }));
  await assertSucceeds(react('bea', 'walls/ana/posts/p1', 'sad', { sad: 1 }));
});

test('one reaction per person, and the counters cannot be cheated', async () => {
  await post('ana', 'feed/p1');
  await assertFails(react('cat', 'feed/p1', 'love', { love: 2 }));
  await assertFails(react('cat', 'feed/p1', 'love', { laugh: 1 }));
  await assertFails(react('cat', 'feed/p1', 'wow', { love: 1 }));
  await assertFails(updateDoc(doc(as('cat'), 'feed/p1'), { 'reactions.love': 5 }));
  await assertFails(setDoc(doc(as('cat'), 'feed/p1/reactions/cat'), { kind: 'love', at: serverTimestamp() }));
  await assertSucceeds(react('cat', 'feed/p1', 'love', { love: 1 }));
  await assertFails(react('cat', 'feed/p1', 'love', { love: 1 }));
  await assertSucceeds(react('cat', 'feed/p1', 'angry', { love: -1, angry: 1 }));
  await assertSucceeds(react('bea', 'feed/p1', 'laugh', { laugh: 1 }));
  await assertSucceeds(react('cat', 'feed/p1', null, { angry: -1 }));
  await assertSucceeds(getDocs(query(collection(as('dan'), 'feed/p1/reactions'), limit(50))));
});

test('blocked people cannot react', async () => {
  await post('ana', 'feed/p1');
  await seed('blocks/ana/people/cat', { name: 'Cat' });
  await assertFails(react('cat', 'feed/p1', 'love', { love: 1 }));
});

test('only the author can edit nothing and delete everything', async () => {
  await post('ana', 'feed/p1', {}, PHOTO);
  await assertFails(updateDoc(doc(as('ana'), 'feed/p1'), { text: 'changed' }));
  await assertFails(deleteDoc(doc(as('cat'), 'feed/p1')));
  await assertFails(deleteDoc(doc(as('ana'), 'feed/p1/media/0')));
  const db = as('ana');
  const batch = writeBatch(db);
  batch.delete(doc(db, 'feed/p1'));
  batch.delete(doc(db, 'feed/p1/media/0'));
  batch.delete(doc(db, 'feed/p1/media/thumb'));
  await assertSucceeds(batch.commit());
});

function report(uid: string, against: string, id: string, where_: 'feed' | 'wall', flag = true) {
  const db = as(uid);
  const batch = writeBatch(db);
  batch.set(doc(db, 'reports', `p_${id}_${uid}`), {
    from: uid, against, category: 'nudity', details: '', callId: id, messages: ['Hello'], state: 'open',
    at: serverTimestamp(), assignedTo: '', decision: '', auditId: '', post: where_,
  });
  const place = where_ === 'feed' ? `feed/${id}` : `walls/${against}/posts/${id}`;
  if (flag) batch.update(doc(db, place), { flags: increment(1) });
  return batch.commit();
}

test('three reports hide a post and its photo, except from its author and staff', async () => {
  await post('ana', 'feed/p1', {}, PHOTO);
  await assertFails(report('bea', 'cat', 'p1', 'feed'));
  await assertFails(report('bea', 'ana', 'p1', 'feed', false));
  await assertFails(updateDoc(doc(as('bea'), 'feed/p1'), { flags: increment(1) }));
  await assertSucceeds(report('bea', 'ana', 'p1', 'feed'));
  await assertFails(report('bea', 'ana', 'p1', 'feed'));
  await assertSucceeds(report('cat', 'ana', 'p1', 'feed'));
  await assertSucceeds(getDoc(doc(as('dan'), 'feed/p1/media/0')));
  await assertSucceeds(report('dan', 'ana', 'p1', 'feed'));
  await assertFails(getDoc(doc(as('dan'), 'feed/p1')));
  await assertFails(getDoc(doc(as('dan'), 'feed/p1/media/0')));
  await assertSucceeds(getDoc(doc(as('ana'), 'feed/p1')));
  await assertSucceeds(getDoc(doc(as('mod'), 'feed/p1/media/0')));
});

test('staff can remove a post only with an audit entry', async () => {
  await post('ana', 'walls/ana/posts/p1');
  await assertFails(report('cat', 'ana', 'p1', 'wall'));
  await assertSucceeds(report('bea', 'ana', 'p1', 'wall'));
  await assertFails(deleteDoc(doc(as('mod'), 'walls/ana/posts/p1')));
  const db = as('mod');
  const batch = writeBatch(db);
  batch.set(doc(db, 'audit/post_p1'), { by: 'mod', action: 'remove', target: 'ana', note: 'Nudity', at: serverTimestamp() });
  batch.delete(doc(db, 'walls/ana/posts/p1'));
  await assertSucceeds(batch.commit());
});
