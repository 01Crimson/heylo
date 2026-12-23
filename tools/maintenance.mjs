// Keeps the promises in the privacy policy: old records go, and so does whatever a deleted
// account left behind. Prints totals only, because these logs are public.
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
console.log('Removed:', JSON.stringify(removed));
