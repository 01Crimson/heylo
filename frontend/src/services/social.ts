import type { Conversation, Friendship, Message } from '@/types/social';
import type { Profile } from '@/types/user';
import { errorCode, UserError } from './errors';
import { live, store } from './store';
import { millis, millisMap } from './time';

export const pairId = (a: string, b: string) => [a, b].sort().join('_');

const profiles = new Map<string, { at: number; value: Promise<Profile | null> }>();

/** Someone's public profile, remembered for five minutes. */
export function getProfile(uid: string): Promise<Profile | null> {
  const known = profiles.get(uid);
  if (known && Date.now() - known.at < 300_000) return known.value;
  const value = store()
    .then(({ doc, getDoc, db }) => getDoc(doc(db, 'profiles', uid)))
    .then((snapshot) => (snapshot.data() as Profile | undefined) ?? null)
    .catch(() => {
      profiles.delete(uid);
      return null;
    });
  profiles.set(uid, { at: Date.now(), value });
  return value;
}

export async function findByUsername(name: string): Promise<{ uid: string; profile: Profile } | null> {
  const username = name.trim().replace(/^@/, '').toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(username)) return null;
  const { doc, getDoc, db } = await store();
  const uid = (await getDoc(doc(db, 'usernames', username))).data()?.uid as string | undefined;
  const profile = uid ? await getProfile(uid) : null;
  return uid && profile ? { uid, profile } : null;
}

// --- friends ---------------------------------------------------------------

export const watchFriendships = (me: string, onChange: (list: Friendship[]) => void) =>
  live(({ collection, onSnapshot, query, where, db }) =>
    onSnapshot(
      query(collection(db, 'friendships'), where('people', 'array-contains', me)),
      (snapshot) =>
        onChange(
          snapshot.docs.map((d) => {
            const { people, from, state } = d.data();
            return { id: d.id, from, state, other: people.find((p: string) => p !== me) };
          }),
        ),
      () => {},
    ),
  );

export async function requestFriend(me: string, other: string) {
  const { doc, serverTimestamp, setDoc, db } = await store();
  await setDoc(doc(db, 'friendships', pairId(me, other)), {
    people: [me, other].sort(),
    from: me,
    state: 'pending',
    at: serverTimestamp(),
  }).catch((error: unknown) => {
    if (errorCode(error) !== 'permission-denied') throw error;
    throw new UserError('You can’t send this person a friend request right now.');
  });
}

export async function acceptFriend(id: string) {
  const { doc, serverTimestamp, updateDoc, db } = await store();
  await updateDoc(doc(db, 'friendships', id), { state: 'accepted', at: serverTimestamp() });
}

/** Also declines or cancels a request. */
export async function removeFriend(id: string) {
  const { deleteDoc, doc, db } = await store();
  await deleteDoc(doc(db, 'friendships', id));
}

export async function lastSeen(uid: string): Promise<number | null> {
  const { doc, getDoc, db } = await store();
  try {
    const data = (await getDoc(doc(db, 'status', uid))).data();
    return data ? millis(data.at) : null;
  } catch {
    return null; // they turned it off
  }
}

// --- blocking --------------------------------------------------------------

export async function block(me: string, other: string, name: string) {
  const { deleteDoc, doc, serverTimestamp, setDoc, db } = await store();
  await setDoc(doc(db, 'blocks', me, 'people', other), {
    name: name.slice(0, 30) || 'Someone',
    at: serverTimestamp(),
  });
  await deleteDoc(doc(db, 'friendships', pairId(me, other))).catch(() => {});
}

export async function unblock(me: string, other: string) {
  const { deleteDoc, doc, db } = await store();
  await deleteDoc(doc(db, 'blocks', me, 'people', other));
}

export const watchBlocks = (me: string, onChange: (list: { uid: string; name: string }[]) => void) =>
  live(({ collection, onSnapshot, db }) =>
    onSnapshot(
      collection(db, 'blocks', me, 'people'),
      (snapshot) => onChange(snapshot.docs.map((d) => ({ uid: d.id, name: d.data().name }))),
      () => {},
    ),
  );

// --- messages --------------------------------------------------------------

export const watchConversations = (me: string, onChange: (list: Conversation[]) => void) =>
  live(({ collection, onSnapshot, query, where, db }) =>
    onSnapshot(
      query(collection(db, 'conversations'), where('people', 'array-contains', me)),
      (snapshot) =>
        onChange(
          snapshot.docs
            .map((d): Conversation => {
              const data = d.data();
              return {
                id: d.id,
                other: data.people.find((p: string) => p !== me),
                lastText: data.lastText,
                lastFrom: data.lastFrom,
                lastAt: millis(data.lastAt),
                read: millisMap(data.read),
                delivered: millisMap(data.delivered),
                typing: millisMap(data.typing),
                cleared: millisMap(data.cleared),
                muted: data.muted ?? {},
              };
            })
            // A deleted conversation comes back when a new message arrives.
            .filter((c) => c.lastAt > (c.cleared[me] ?? 0))
            .sort((a, b) => b.lastAt - a.lastAt),
        ),
      () => {},
    ),
  );

export const watchMessages = (
  id: string,
  since: number,
  count: number,
  onChange: (messages: Message[]) => void,
) =>
  live(({ collection, limit, onSnapshot, orderBy, query, Timestamp, where, db }) =>
    onSnapshot(
      query(
        collection(db, 'conversations', id, 'messages'),
        where('at', '>', Timestamp.fromMillis(since)),
        orderBy('at', 'desc'),
        limit(count),
      ),
      (snapshot) =>
        onChange(
          snapshot.docs
            .map((d) => ({ id: d.id, from: d.data().from, text: d.data().text, at: millis(d.data().at) }))
            .reverse(),
        ),
      () => onChange([]),
    ),
  );

export async function sendMessage(me: string, other: string, text: string) {
  const s = await store();
  const { db, doc, serverTimestamp } = s;
  const chat = doc(db, 'conversations', pairId(me, other));
  const last = { lastText: text, lastFrom: me, lastAt: serverTimestamp() };
  const batch = s.writeBatch(db);
  if ((await s.getDoc(chat)).exists()) batch.update(chat, last);
  else {
    batch.set(chat, {
      people: [me, other].sort(), ...last, read: {}, delivered: {}, typing: {}, cleared: {}, muted: {},
    });
  }
  batch.set(doc(s.collection(chat, 'messages')), { from: me, text, at: serverTimestamp() });
  await batch.commit().catch((error: unknown) => {
    if (errorCode(error) !== 'permission-denied') throw error;
    throw new UserError('That message wasn’t sent. You may no longer be friends.');
  });
}

type Mark = 'read' | 'delivered' | 'typing' | 'cleared';

export async function mark(me: string, conversationId: string, what: Mark) {
  const { doc, serverTimestamp, updateDoc, db } = await store();
  await updateDoc(doc(db, 'conversations', conversationId), {
    [`${what}.${me}`]: serverTimestamp(),
  }).catch(() => {});
}

export async function setMuted(me: string, conversationId: string, muted: boolean) {
  const { doc, updateDoc, db } = await store();
  await updateDoc(doc(db, 'conversations', conversationId), { [`muted.${me}`]: muted });
}
