import type { PreparedMedia, Snap, Story } from '@/types/post';
import type { Alert } from '@/types/social';
import { errorCode, UserError } from './errors';
import { attach, picture, videoAt } from './posts';
import { push } from './push';
import { live, store } from './store';
import { millis } from './time';

const DAY = 86_400_000;

// --- stories ---------------------------------------------------------------

export const storyPlace = (story: Story) => `stories/${story.author}/items/${story.id}`;

export async function postStory(me: string, media: PreparedMedia, text: string) {
  const s = await store();
  const place = s.doc(s.collection(s.db, 'stories', me, 'items'));
  const batch = s.writeBatch(s.db);
  batch.set(place, {
    at: s.serverTimestamp(),
    expiresAt: s.Timestamp.fromMillis(Date.now() + DAY),
    text: text.trim().slice(0, 200),
    media: [media.item],
  });
  attach(s, batch, place.path, [media], false);
  batch.set(s.doc(s.db, 'walls', me), { lastAt: s.serverTimestamp() });
  await batch.commit().catch((error: unknown) => {
    if (errorCode(error) !== 'permission-denied') throw error;
    throw new UserError('You just shared something. Wait a few seconds, then try again.');
  });
}

async function storiesOf(author: string): Promise<Story[]> {
  const s = await store();
  const found = await s.getDocs(
    s.query(
      s.collection(s.db, 'stories', author, 'items'),
      s.where('expiresAt', '>', s.Timestamp.now()),
      s.orderBy('expiresAt'),
      s.limit(30),
    ),
  );
  return found.docs.map((d) => {
    const data = d.data();
    return { id: d.id, author, at: millis(data.at), expiresAt: millis(data.expiresAt), text: data.text, item: data.media[0] };
  });
}

export interface StoryGroup {
  author: string;
  stories: Story[];
  live: { title: string } | null;
}

const BEAT_LIMIT = 80_000; // the same as in live.ts, which would load the call code here

/** My stories and those of my friends, and who is live right now. */
export async function loadStories(me: string, friends: string[]): Promise<StoryGroup[]> {
  const s = await store();
  const groups = await Promise.all(
    [me, ...friends.slice(0, 40)].map(async (author): Promise<StoryGroup> => {
      const [stories, broadcast] = await Promise.all([
        storiesOf(author).catch(() => []),
        author === me ? null : s.getDoc(s.doc(s.db, 'live', author)).catch(() => null),
      ]);
      const data = broadcast?.data();
      const on = data && Date.now() - millis(data.beat) < BEAT_LIMIT;
      return { author, stories, live: on ? { title: data.title } : null };
    }),
  );
  return groups.filter((g) => g.author === me || g.stories.length > 0 || g.live);
}

export async function deleteStory(story: Story) {
  const s = await store();
  const place = s.doc(s.db, storyPlace(story));
  const batch = s.writeBatch(s.db);
  batch.delete(place);
  batch.delete(s.doc(place, 'media', '0'));
  for (let part = 0; part < story.item.parts; part++) batch.delete(s.doc(place, 'media', `0_${part}`));
  await batch.commit();
}

export const storyPicture = (story: Story) => picture(storyPlace(story));
export const storyVideo = (story: Story) => videoAt(storyPlace(story), 0, story.item);

const SEEN = 'heylo-stories-seen';
export function seenStories(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}
export function markSeen(story: Story) {
  try {
    localStorage.setItem(SEEN, JSON.stringify([...seenStories().add(story.id)].slice(-300)));
  } catch {
    /* storage is blocked */
  }
}

// --- snaps -----------------------------------------------------------------

/** Sends one photo to several friends. Returns a function that takes it back. */
export async function sendSnap(me: string, friends: string[], photo: PreparedMedia, text: string) {
  const s = await store();
  const sent = await Promise.allSettled(
    friends.map(async (to) => {
      const place = s.doc(s.collection(s.db, 'snaps', to, 'inbox'));
      const batch = s.writeBatch(s.db);
      batch.set(place, {
        from: me,
        at: s.serverTimestamp(),
        expiresAt: s.Timestamp.fromMillis(Date.now() + DAY),
        text: text.trim().slice(0, 200),
        ratio: photo.item.ratio,
      });
      attach(s, batch, place.path, [photo], false);
      await batch.commit();
      void push('snap', to, place.id);
      return place;
    }),
  );
  const places = sent.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  if (places.length === 0) throw new UserError('Your snap wasn’t sent. Please try again.');
  return {
    count: places.length,
    undo: async () => {
      const batch = s.writeBatch(s.db);
      for (const place of places) {
        batch.delete(place);
        batch.delete(s.doc(place, 'media', '0'));
      }
      await batch.commit();
    },
  };
}

export const watchSnaps = (me: string, onChange: (snaps: Snap[]) => void) =>
  live((s) =>
    s.onSnapshot(
      s.query(s.collection(s.db, 'snaps', me, 'inbox'), s.limit(30)),
      (snapshot) =>
        onChange(
          snapshot.docs
            .filter((d) => millis(d.data().expiresAt) > Date.now())
            .map((d) => ({ id: d.id, from: d.data().from, at: millis(d.data().at), text: d.data().text, ratio: d.data().ratio }))
            .sort((a, b) => a.at - b.at),
        ),
      () => {},
    ),
  );

/** Fetches the photo and deletes it from the database, so it can only be opened once. */
export async function openSnap(me: string, snap: Snap): Promise<string> {
  const s = await store();
  const place = s.doc(s.db, 'snaps', me, 'inbox', snap.id);
  const data: unknown = (await s.getDoc(s.doc(place, 'media', '0'))).data()?.data;
  const batch = s.writeBatch(s.db);
  batch.delete(place);
  batch.delete(s.doc(place, 'media', '0'));
  await batch.commit();
  if (typeof data !== 'string' || !data.startsWith('data:image/')) throw new UserError('This snap is gone.');
  return data;
}

// --- alerts ----------------------------------------------------------------

export const watchAlerts = (me: string, onChange: (alerts: Alert[]) => void) =>
  live((s) =>
    s.onSnapshot(
      s.query(s.collection(s.db, 'alerts', me, 'items'), s.orderBy('at', 'desc'), s.limit(30)),
      (snapshot) =>
        onChange(snapshot.docs.map((d) => ({ ...d.data(), id: d.id, at: millis(d.data().at) }) as Alert)),
      () => {},
    ),
  );

export async function clearAlerts(me: string, alerts: Alert[]) {
  const s = await store();
  const batch = s.writeBatch(s.db);
  for (const { id } of alerts) batch.delete(s.doc(s.db, 'alerts', me, 'items', id));
  await batch.commit();
}
