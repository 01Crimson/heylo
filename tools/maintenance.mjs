// Keeps the promises in the privacy policy: old records go, and so does whatever a deleted
// account left behind. Prints totals only, because these logs are public.
import { FieldValue } from 'firebase-admin/firestore';
import { ago, db } from './lib.mjs';

const DAY = 24;
const removed = {};
const remove = async (kind, docs) => {
  for (const doc of docs) await db.recursiveDelete(doc.ref);
  removed[kind] = (removed[kind] ?? 0) + docs.length;
};

// Connection details are useless once a call is over.
const recentlyEnded = await db.collection('calls').where('endedAt', '>', ago(2 * DAY)).get();
for (const call of recentlyEnded.docs) {
  if (call.data().endedAt.toMillis() < ago(1).toMillis()) {
    await remove('signals', (await call.ref.collection('signals').limit(500).get()).docs);
  }
}

// Call records: 30 days, or longer while a report about them is open.
const open = await db.collection('reports').where('state', '==', 'open').get();
const needed = new Set(open.docs.map((d) => d.data().callId));
const oldCalls = await db.collection('calls').where('createdAt', '<', ago(30 * DAY)).limit(500).get();
await remove('calls', oldCalls.docs.filter((d) => !needed.has(d.id)));

const oldReports = await db.collection('reports').where('at', '<', ago(180 * DAY)).limit(500).get();
await remove('reports', oldReports.docs.filter((d) => d.data().state === 'resolved'));

for (const [name, field, hours] of [
  ['sessions', 'heartbeat', DAY],
  ['presence', 'at', 90 * DAY],
  ['status', 'at', 90 * DAY],
]) {
  await remove(name, (await db.collection(name).where(field, '<', ago(hours)).limit(500).get()).docs);
}

// Deleted accounts: remove their chats and friendships.
const known = new Map();
const exists = async (uid) => {
  if (!known.has(uid)) known.set(uid, (await db.doc(`private/${uid}`).get()).exists);
  return known.get(uid);
};
for (const name of ['conversations', 'friendships']) {
  const gone = [];
  for (const doc of (await db.collection(name).get()).docs) {
    const people = await Promise.all(doc.data().people.map(exists));
    if (people.includes(false)) gone.push(doc);
  }
  await remove(name, gone);
}
// Posts: those of deleted accounts, and reactions left behind under deleted posts.
// listDocuments also returns places that only have something underneath them.
const clean = async (posts, author) => {
  for (const ref of await posts.listDocuments()) {
    const post = await ref.get();
    if (!post.exists || !(await exists(author ?? post.data().author))) await remove('posts', [post]);
  }
};
await clean(db.collection('feed'));
for (const wall of await db.collection('walls').listDocuments()) {
  await clean(wall.collection('posts'), wall.id);
  if (!(await exists(wall.id))) await remove('walls', [await wall.get()]);
}

// Stories and snaps last a day.
const now = ago(0);
for (const [name, list] of [['stories', 'items'], ['snaps', 'inbox']]) {
  for (const person of await db.collection(name).listDocuments()) {
    const gone = !(await exists(person.id));
    const items = person.collection(list);
    await remove(name, (await (gone ? items : items.where('expiresAt', '<', now)).limit(300).get()).docs);
  }
}
// Live videos that ended without a goodbye, with their connection details.
for (const host of await db.collection('live').listDocuments()) {
  const doc = await host.get();
  if (!doc.exists || doc.data().beat.toMillis() < ago(1).toMillis()) await remove('live', [doc]);
}
for (const person of await db.collection('alerts').listDocuments()) {
  const gone = !(await exists(person.id));
  const items = person.collection('items');
  await remove('alerts', (await (gone ? items : items.where('at', '<', ago(30 * DAY))).limit(500).get()).docs);
}
for (const person of await db.collection('devices').listDocuments()) {
  if (!(await exists(person.id))) await remove('devices', [await person.get()]);
}
for (const person of await db.collection('directory').listDocuments()) {
  if (!(await exists(person.id))) await remove('directory', [await person.get()]);
}
// Comments by deleted accounts. Reading all of them takes a while, so only once a day.
if (process.env.EVERYTHING || new Date().getUTCHours() < 6) {
  for (const comment of (await db.collectionGroup('comments').get()).docs) {
    if (await exists(comment.data().author)) continue;
    await remove('comments', [comment]);
    await comment.ref.parent.parent.update({ comments: FieldValue.increment(-1) }).catch(() => {});
  }
}
console.log('Removed:', JSON.stringify(removed));
