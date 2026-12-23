import type { Privacy } from '@/types/user';
import { store } from './store';

const ONLINE_MS = 5 * 60_000;
const BEAT_MS = 4 * 60_000;

const newId = () =>
  [...crypto.getRandomValues(new Uint8Array(24))].map((n) => (n % 36).toString(36)).join('');

/** Says "I'm here" while the app is open and visible. Returns a function that stops it. */
export function keepPresence(uid: string, privacy: Privacy): () => void {
  let timer: ReturnType<typeof setInterval> | undefined;
  let last = 0;
  const beat = async () => {
    if (document.visibilityState !== 'visible' || Date.now() - last < BEAT_MS - 5000) return;
    last = Date.now();
    const { doc, getDoc, serverTimestamp, setDoc, updateDoc, db } = await store();
    const account = doc(db, 'private', uid);
    const data = (await getDoc(account)).data();
    if (!data) return;
    let id = data.presenceId as string | undefined;
    if (!id) {
      id = newId();
      await updateDoc(account, { presenceId: id });
    }
    await setDoc(doc(db, 'presence', id), { at: serverTimestamp(), joined: data.createdAt });
    if (privacy.online) await setDoc(doc(db, 'status', uid), { at: serverTimestamp() });
  };
  const quietly = () => void beat().catch(() => {});
  quietly();
  timer = setInterval(quietly, BEAT_MS);
  document.addEventListener('visibilitychange', quietly);
  return () => {
    clearInterval(timer);
    timer = undefined;
    document.removeEventListener('visibilitychange', quietly);
  };
}

export const isOnline = (seen: number | null | undefined) =>
  seen != null && Date.now() - seen < ONLINE_MS;

/** A real count, from the server. */
export async function countOnline(): Promise<number> {
  const { collection, getCountFromServer, query, Timestamp, where, db } = await store();
  const since = Timestamp.fromMillis(Date.now() - ONLINE_MS);
  const result = await getCountFromServer(
    query(collection(db, 'presence'), where('at', '>', since)),
  );
  return result.data().count;
}
