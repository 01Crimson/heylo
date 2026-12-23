import type { Conversation, Friendship, Message } from '@/types/social';
import type { Profile } from '@/types/user';
import { errorCode, UserError } from './errors';
import type { PreparedMedia, ReactionKind } from '@/types/post';
import { attach } from './posts';
import { push } from './push';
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

// --- search ----------------------------------------------------------------

export const directoryEntry = (profile: Pick<Profile, 'displayName' | 'username'>) => {
  const name = profile.displayName.trim().toLowerCase();
  // Only plain letters: the rules compare this as a pattern.
  const last = /^[\p{L}\d]+$/u.exec(name.split(/\s+/).slice(1).at(-1) ?? '')?.[0] ?? '';
  return { name, last, username: profile.username };
};

/** Keeps my search entry up to date, or removes it when I don't want to be found. */
export async function updateDirectory(me: string, profile: Profile, findable: boolean) {
  const key = `heylo-directory-${me}`;
  const entry = findable ? JSON.stringify(directoryEntry(profile)) : 'hidden';
  // Written once per change, not every time Heylo opens.
  if (localStorage.getItem(key) === entry) return;
  const { deleteDoc, doc, setDoc, db } = await store();
  const mine = doc(db, 'directory', me);
  await (findable ? setDoc(mine, directoryEntry(profile)) : deleteDoc(mine));
  localStorage.setItem(key, entry);
}

/** People whose first name, last name or username starts with the text. */
export async function searchPeople(me: string, raw: string): Promise<string[]> {
  const wanted = raw.trim().replace(/^@/, '').toLowerCase();
  if (wanted.length < 2) return [];
  const s = await store();
  const found = await Promise.all(
    (['name', 'username', 'last'] as const).map((field) =>
      s.getDocs(
        s.query(
          s.collection(s.db, 'directory'),
          s.orderBy(field),
          s.startAt(wanted),
          s.endAt(`${wanted}\uf8ff`),
          s.limit(12),
        ),
      ),
    ),
  );
  return [...new Set(found.flatMap((f) => f.docs.map((d) => d.id)))].filter((uid) => uid !== me);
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
  void push('friend', other);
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
            .map((d) => ({
              id: d.id,
              from: d.data().from,
              text: d.data().text,
              at: millis(d.data().at),
              photo: d.data().photo ?? 0,
              reactions: d.data().reactions ?? {},
            }))
            .reverse(),
        ),
      () => onChange([]),
    ),
  );

export async function sendMessage(me: string, other: string, text: string, photo?: PreparedMedia, again = true): Promise<void> {
  const s = await store();
  const { db, doc, serverTimestamp } = s;
  const chat = doc(db, 'conversations', pairId(me, other));
  const last = { lastText: text || '📷 Photo', lastFrom: me, lastAt: serverTimestamp() };
  const batch = s.writeBatch(db);
  if ((await s.getDoc(chat)).exists()) batch.update(chat, last);
  else {
    batch.set(chat, {
      people: [me, other].sort(), ...last, read: {}, delivered: {}, typing: {}, cleared: {}, muted: {},
    });
  }
  const message = doc(s.collection(chat, 'messages'));
  batch.set(message, {
    from: me, text, at: serverTimestamp(), ...(photo ? { photo: photo.item.ratio } : {}),
  });
  if (photo) attach(s, batch, message.path, [photo], false);
  try {
    await batch.commit();
  } catch (error) {
    if (errorCode(error) !== 'permission-denied') throw error;
    if (!again) throw new UserError('That message wasn’t sent. You may no longer be friends.');
    // Two messages in the same half second are refused, so wait a moment and try once more.
    await new Promise((done) => setTimeout(done, 600));
    return sendMessage(me, other, text, photo, false);
  }
  void push('message', other);
}

/** Sets or removes (null) my reaction to a message. */
export async function reactToMessage(me: string, chat: string, id: string, kind: ReactionKind | null) {
  const { deleteField, doc, updateDoc, db } = await store();
  await updateDoc(doc(db, 'conversations', chat, 'messages', id), {
    [`reactions.${me}`]: kind ?? deleteField(),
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
