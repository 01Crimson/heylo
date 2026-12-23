import type { DocumentSnapshot, QueryDocumentSnapshot } from 'firebase/firestore';
import { PART_BYTES, type Audience, type Post, type PreparedMedia, type ReactionKind } from '@/types/post';
import { errorCode, UserError } from './errors';
import { withoutLinks } from './safety';
import { store, type Store } from './store';
import { millis } from './time';

const PAGE = 10;
/** Posts with this many reports are hidden until a moderator has looked at them. */
const HIDDEN_AT = 3;

type Place = Pick<Post, 'id' | 'author' | 'audience'>;
const path = ({ id, author, audience }: Place) =>
  audience === 'everyone' ? `feed/${id}` : `walls/${author}/posts/${id}`;

const toPost = (audience: Audience) => (snapshot: DocumentSnapshot): Post =>
  ({
    ...snapshot.data(),
    id: snapshot.id,
    audience,
    at: millis(snapshot.data({ serverTimestamps: 'estimate' })?.at),
  }) as Post;

const newestFirst = (a: Post, b: Post) => b.at - a.at;
const shown = (me: string, blocked: ReadonlySet<string>) => (post: Post) =>
  post.author === me || (post.flags < HIDDEN_AT && !blocked.has(post.author));

export interface FeedPage {
  posts: Post[];
  /** Fetches older posts, or null at the end. */
  more: (() => Promise<FeedPage>) | null;
}

/** Newest posts by anyone. */
export async function publicFeed(me: string, blocked: ReadonlySet<string>): Promise<FeedPage> {
  const s = await store();
  const load = async (after?: QueryDocumentSnapshot): Promise<FeedPage> => {
    const found = await s.getDocs(
      s.query(
        s.collection(s.db, 'feed'),
        s.orderBy('at', 'desc'),
        ...(after ? [s.startAfter(after)] : []),
        s.limit(PAGE),
      ),
    );
    const last = found.docs.at(-1);
    return {
      posts: found.docs.map(toPost('everyone')).filter(shown(me, blocked)),
      more: found.size === PAGE && last ? () => load(last) : null,
    };
  };
  return load();
}

async function byAuthor(s: Store, author: string, count: number, friendly: boolean): Promise<Post[]> {
  const [open, close] = await Promise.all([
    // Comes back in the order of the IDs, newest first (see createPost).
    s.getDocs(
      s.query(s.collection(s.db, 'feed'), s.where('author', '==', author), s.limit(50)),
    ),
    friendly
      ? s.getDocs(
          s.query(s.collection(s.db, 'walls', author, 'posts'), s.orderBy('at', 'desc'), s.limit(count)),
        )
      : null,
  ]);
  return [
    ...open.docs.map(toPost('everyone')),
    ...(close?.docs.map(toPost('friends')) ?? []),
  ].sort(newestFirst);
}

/** Posts by friends and by me, both the public and the friends-only ones. */
export async function friendsFeed(me: string, friends: string[]): Promise<FeedPage> {
  const s = await store();
  const lists = await Promise.all(
    // Someone who stopped being a friend a moment ago must not break the whole list.
    [me, ...friends.slice(0, 40)].map((uid) => byAuthor(s, uid, 10, true).catch(() => [])),
  );
  const all = lists.flat().filter(shown(me, new Set())).sort(newestFirst);
  const page = (from: number): FeedPage => ({
    posts: all.slice(from, from + PAGE),
    more: from + PAGE < all.length ? async () => page(from + PAGE) : null,
  });
  return page(0);
}

/** One person's posts. Friends-only posts are included for friends and for me. */
export async function timeline(me: string, author: string, friendly: boolean): Promise<Post[]> {
  const posts = await byAuthor(await store(), author, 50, friendly);
  return posts.filter(shown(me, new Set()));
}

export async function createPost(
  me: string,
  audience: Audience,
  rawText: string,
  media: PreparedMedia[],
): Promise<Post> {
  const s = await store();
  const text = (audience === 'everyone' ? withoutLinks(rawText) : rawText).trim().slice(0, 1000);
  // Newer posts get smaller IDs, so a list without its own order still starts with the newest.
  const id =
    (1e13 - Date.now()).toString(36).padStart(9, '0') + s.doc(s.collection(s.db, 'feed')).id;
  const data = {
    author: me,
    text,
    media: media.map((m) => m.item),
    reactions: { love: 0, laugh: 0, angry: 0, sad: 0 },
    flags: 0,
  };
  const place = path({ id, author: me, audience });
  const batch = s.writeBatch(s.db);
  batch.set(s.doc(s.db, place), { ...data, at: s.serverTimestamp() });
  const file = (name: string) => s.doc(s.db, place, 'media', name);
  media.forEach(({ still, video }, i) => {
    batch.set(file(`${i}`), { data: still });
    for (let part = 0; video && part * PART_BYTES < video.length; part++) {
      const piece = video.slice(part * PART_BYTES, (part + 1) * PART_BYTES);
      batch.set(file(`${i}_${part}`), { bytes: s.Bytes.fromUint8Array(piece) });
    }
  });
  if (media[0]) batch.set(file('thumb'), { data: media[0].thumb });
  batch.set(s.doc(s.db, 'walls', me), { lastAt: s.serverTimestamp() });
  await batch.commit().catch((error: unknown) => {
    if (errorCode(error) !== 'permission-denied') throw error;
    throw new UserError('You just posted. Wait a few seconds, then try again.');
  });
  media.forEach(({ still }, i) => remember(`${place}/${i}`, still));
  if (media[0]) remember(`${place}/thumb`, media[0].thumb);
  return { ...data, id, audience, at: Date.now() };
}

/** Everything stored for a post, so it can be deleted together. */
function documents(s: Store, post: Post) {
  const place = path(post);
  const names = post.media.flatMap((item, i) => [
    `${i}`,
    ...Array.from({ length: item.parts }, (_, part) => `${i}_${part}`),
  ]);
  if (post.media.length > 0) names.push('thumb');
  return [s.doc(s.db, place), ...names.map((name) => s.doc(s.db, place, 'media', name))];
}

export async function deletePost(post: Post) {
  const s = await store();
  const batch = s.writeBatch(s.db);
  documents(s, post).forEach((d) => batch.delete(d));
  await batch.commit();
}

// --- photos and videos -----------------------------------------------------

const stillPictures = new Map<string, Promise<string>>();
function remember(key: string, data: string) {
  stillPictures.set(key, Promise.resolve(data));
}

/** A photo, a video's first picture (by its number), or the small square. Fetched once. */
export function stillPicture(post: Place, name: number | 'thumb'): Promise<string> {
  const key = `${path(post)}/${name}`;
  const known = stillPictures.get(key);
  if (known) return known;
  const loading = store()
    .then((s) => s.getDoc(s.doc(s.db, path(post), 'media', `${name}`)))
    .then((snapshot) => {
      const data: unknown = snapshot.data()?.data;
      if (typeof data !== 'string' || !data.startsWith('data:image/')) throw new Error('No photo');
      return data;
    });
  loading.catch(() => stillPictures.delete(key));
  stillPictures.set(key, loading);
  // Keep memory in check on phones: forget the oldest.
  const oldest = stillPictures.keys().next().value;
  if (stillPictures.size > 80 && oldest) stillPictures.delete(oldest);
  return loading;
}

/** Puts the pieces of a video back together. Only fetched when someone presses play. */
export async function loadVideo(post: Post, index: number): Promise<Blob> {
  const item = post.media[index];
  if (!item || item.kind === 'photo') throw new Error('Not a video');
  const s = await store();
  const pieces = await Promise.all(
    Array.from({ length: item.parts }, async (_, part) => {
      const snapshot = await s.getDoc(s.doc(s.db, path(post), 'media', `${index}_${part}`));
      const bytes: unknown = snapshot.data()?.bytes;
      if (!(bytes instanceof s.Bytes)) throw new Error('A piece is missing');
      return bytes.toUint8Array() as Uint8Array<ArrayBuffer>;
    }),
  );
  return new Blob(pieces, { type: `video/${item.kind}` });
}

// --- reactions -------------------------------------------------------------

export async function myReaction(me: string, post: Post): Promise<ReactionKind | null> {
  const s = await store();
  const mine = await s.getDoc(s.doc(s.db, path(post), 'reactions', me));
  return (mine.data()?.kind as ReactionKind | undefined) ?? null;
}

/** Sets, changes or removes (null) my reaction, together with the counters. */
export async function react(me: string, post: Post, kind: ReactionKind | null) {
  const s = await store();
  const target = s.doc(s.db, path(post));
  const mine = s.doc(target, 'reactions', me);
  await s.runTransaction(s.db, async (tx) => {
    const before = (await tx.get(mine)).data()?.kind as ReactionKind | undefined;
    if ((before ?? null) === kind) return;
    if (kind) tx.set(mine, { kind, at: s.serverTimestamp() });
    else tx.delete(mine);
    tx.update(target, {
      ...(before ? { [`reactions.${before}`]: s.increment(-1) } : {}),
      ...(kind ? { [`reactions.${kind}`]: s.increment(1) } : {}),
    });
  });
}

export async function whoReacted(post: Post): Promise<{ uid: string; kind: ReactionKind }[]> {
  const s = await store();
  const found = await s.getDocs(s.query(s.collection(s.db, path(post), 'reactions'), s.limit(50)));
  return found.docs.map((d) => ({ uid: d.id, kind: d.data().kind }));
}

// --- safety ----------------------------------------------------------------

export async function reportPost(me: string, post: Post, category: string, details: string) {
  const s = await store();
  const batch = s.writeBatch(s.db);
  batch.set(s.doc(s.db, 'reports', `p_${post.id}_${me}`), {
    from: me,
    against: post.author,
    category,
    details: details.trim().slice(0, 1000),
    callId: post.id,
    messages: post.text ? [post.text] : [],
    state: 'open',
    at: s.serverTimestamp(),
    assignedTo: '',
    decision: '',
    auditId: '',
    post: post.audience === 'everyone' ? 'feed' : 'wall',
  });
  batch.update(s.doc(s.db, path(post)), { flags: s.increment(1) });
  await batch.commit().catch((error: unknown) => {
    if (errorCode(error) !== 'permission-denied') throw error;
    throw new UserError('You already reported this post. Our moderators will look at it.');
  });
}

/** For moderators: the post a report is about, or null when it is gone. */
export async function reportedPost(place: Place): Promise<Post | null> {
  const s = await store();
  const snapshot = await s.getDoc(s.doc(s.db, path(place)));
  return snapshot.exists() ? toPost(place.audience)(snapshot) : null;
}

export async function removeAsStaff(me: string, post: Post, note: string) {
  const s = await store();
  const batch = s.writeBatch(s.db);
  batch.set(s.doc(s.db, 'audit', `post_${post.id}`), {
    by: me, action: 'remove', target: post.author, note, at: s.serverTimestamp(),
  });
  documents(s, post).forEach((d) => batch.delete(d));
  await batch.commit();
}

/** Used when an account is deleted. */
export async function deleteAllPosts(me: string) {
  const posts = await byAuthor(await store(), me, 50, true);
  await Promise.allSettled(posts.map(deletePost));
}
