import type { DocumentData } from 'firebase/firestore';
import type { Candidate, Preferences, Traits } from '@/types/social';
import type { Profile } from '@/types/user';
import { defaultPreferences, rank } from '@/matching/score';
import { errorCode } from './errors';
import { store } from './store';
import { millis } from './time';

const POLL_MS = 3000;
const BEAT_MS = 20_000;
const FRESH_MS = 45_000;

export async function loadPreferences(uid: string): Promise<Preferences> {
  const { doc, getDoc, db } = await store();
  const saved = await getDoc(doc(db, 'preferences', uid));
  return { ...defaultPreferences, ...(saved.data() as Partial<Preferences> | undefined) };
}

export async function savePreferences(uid: string, preferences: Preferences) {
  const { doc, setDoc, db } = await store();
  await setDoc(doc(db, 'preferences', uid), preferences);
}

export const traitsOf = (profile: Profile): Traits => ({
  age: profile.age,
  gender: profile.gender,
  country: profile.country,
  languages: profile.languages,
  interests: profile.interests,
  personalities: profile.personalities,
  purposes: profile.purposes,
});

const toCandidate = (uid: string, data: DocumentData): Candidate => ({
  ...(data as Omit<Candidate, 'uid' | 'waitedMs'>),
  uid,
  waitedMs: Math.max(0, Date.now() - millis(data.joinedAt)),
});

/** Ends a stranger call that a crash or a closed tab left open. */
async function closeLeftoverCall(uid: string) {
  const { doc, getDoc, db } = await store();
  const session = (await getDoc(doc(db, 'sessions', uid))).data();
  if (session?.state !== 'matched') return;
  const call = await getDoc(doc(db, 'calls', session.callId));
  if (call.exists() && call.data().state !== 'ended') await endCall(session.callId, uid, 0);
}

export async function endCall(callId: string, uid: string, seconds: number) {
  const { doc, serverTimestamp, updateDoc, db } = await store();
  await updateDoc(doc(db, 'calls', callId), {
    state: 'ended',
    endedAt: serverTimestamp(),
    endedBy: uid,
    duration: Math.min(86_400, Math.max(0, Math.round(seconds))),
  }).catch((error: unknown) => {
    // The other person ended it first.
    if (errorCode(error) !== 'permission-denied') throw error;
  });
}

export interface Search {
  /** Leaves the waiting list, unless a match was just made. */
  cancel: () => Promise<void>;
}

/**
 * Waits in line and looks for someone at the same time. Whoever finds a fit first claims
 * both entries in one transaction, so a person can never be matched twice.
 */
export async function search(
  uid: string,
  profile: Profile,
  prefs: Preferences,
  recent: string[],
  onMatch: (callId: string) => void,
  onError: (error: unknown) => void,
): Promise<Search> {
  const s = await store();
  const { collection, db, doc, serverTimestamp } = s;
  const session = doc(db, 'sessions', uid);
  const entry = {
    state: 'waiting',
    callId: '',
    recent: recent.slice(-10),
    prefs,
    ...traitsOf(profile),
  };
  const startedAt = Date.now();
  const me = (): Candidate => ({
    ...traitsOf(profile),
    uid,
    prefs,
    recent: entry.recent,
    waitedMs: Date.now() - startedAt,
  });
  const skip = new Set<string>();
  let done = false;
  let pollTimer: ReturnType<typeof setTimeout> | undefined;
  let stopListening = () => {};

  const stop = () => {
    done = true;
    clearTimeout(pollTimer);
    clearInterval(beatTimer);
    stopListening();
  };

  await closeLeftoverCall(uid);
  await s.setDoc(session, { ...entry, heartbeat: serverTimestamp(), joinedAt: serverTimestamp() });

  const beatTimer = setInterval(() => {
    if (done) return;
    void s
      .runTransaction(db, async (tx) => {
        const now = (await tx.get(session)).data();
        if (now?.state === 'waiting') tx.update(session, { heartbeat: serverTimestamp() });
      })
      .catch(() => {});
  }, BEAT_MS);

  stopListening = s.onSnapshot(session, (snapshot) => {
    const data = snapshot.data();
    // Only trust the server: a claim that fails would briefly show up here too.
    if (done || snapshot.metadata.hasPendingWrites || data?.state !== 'matched') return;
    stop();
    onMatch(data.callId);
  }, (error) => {
    stop();
    onError(error);
  });

  const claim = async (other: Candidate) => {
    const theirs = doc(db, 'sessions', other.uid);
    const call = doc(collection(db, 'calls'));
    await s.runTransaction(
      db,
      async (tx) => {
        const [mine, target] = [await tx.get(session), await tx.get(theirs)];
        if (mine.data()?.state !== 'waiting' || target.data()?.state !== 'waiting') return;
        tx.set(call, {
          participants: [uid, other.uid],
          caller: uid,
          callee: other.uid,
          kind: 'stranger',
          state: 'connecting',
          createdAt: serverTimestamp(),
          connectedAt: null,
          endedAt: null,
          endedBy: '',
          waited: Math.round((Date.now() - startedAt) / 1000),
          duration: 0,
        });
        tx.update(session, { state: 'matched', callId: call.id });
        tx.update(theirs, { state: 'matched', callId: call.id });
      },
      { maxAttempts: 2 },
    );
  };

  const poll = async () => {
    try {
      const found = await s.getDocs(
        s.query(
          collection(db, 'sessions'),
          s.where('heartbeat', '>', s.Timestamp.fromMillis(Date.now() - FRESH_MS)),
          s.orderBy('heartbeat', 'desc'),
          s.limit(30),
        ),
      );
      const waiting = found.docs
        .filter((d) => d.data().state === 'waiting')
        .map((d) => toCandidate(d.id, d.data()));
      for (const other of rank(me(), waiting, skip).slice(0, 3)) {
        if (done) return;
        try {
          await claim(other);
          break;
        } catch (error) {
          // The rules said no, for example because one of them blocked the other.
          if (errorCode(error) === 'permission-denied') skip.add(other.uid);
        }
      }
    } catch (error) {
      if (errorCode(error) === 'resource-exhausted') {
        stop();
        return onError(error);
      }
    }
    // Random gaps keep two waiting people from always trying at the same moment.
    if (!done) pollTimer = setTimeout(() => void poll(), POLL_MS + Math.random() * 2000);
  };
  pollTimer = setTimeout(() => void poll(), Math.random() * 1200);

  return {
    cancel: async () => {
      if (done) return;
      stop();
      await s.runTransaction(db, async (tx) => {
        const now = (await tx.get(session)).data();
        if (now?.state === 'waiting') tx.delete(session);
        else if (now?.state === 'matched') {
          // Matched in the same instant: leave politely, so the other person can move on.
          tx.update(doc(db, 'calls', now.callId), {
            state: 'ended', endedAt: serverTimestamp(), endedBy: uid, duration: 0,
          });
        }
      }).catch(() => {});
    },
  };
}
