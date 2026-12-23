import type { User } from 'firebase/auth';
import type { DocumentData, DocumentSnapshot } from 'firebase/firestore';
import { create } from 'zustand';
import { firebase } from '@/services/firebase';
import type { Ban, PrivateData, Profile } from '@/types/user';

export type SessionStatus =
  | 'loading'
  | 'offline'
  | 'signedOut'
  | 'unverified'
  | 'needsProfile'
  | 'suspended'
  | 'member';

interface SessionStore {
  status: SessionStatus;
  uid: string;
  email: string;
  hasPassword: boolean;
  account: PrivateData | null;
  profile: Profile | null;
  ban: Ban | null;
  /** Why the person was logged out, shown once on the login page. */
  notice: string;
  start: () => void;
  /** Call after the email is confirmed: Firebase does not announce that by itself. */
  refresh: () => Promise<void>;
}

const empty = {
  uid: '',
  email: '',
  hasPassword: false,
  account: null,
  profile: null,
  ban: null,
};
const SESSION_DAYS = 30;
const LOAD_TIMEOUT_MS = 15_000;

let started = false;
let stopWatching = () => {};

export const useSession = create<SessionStore>()((set, get) => {
  async function open(user: User | null) {
    stopWatching();
    if (!user) return set({ ...empty, status: 'signedOut' });

    const identity = {
      uid: user.uid,
      email: user.email ?? '',
      hasPassword: user.providerData.some((p) => p.providerId === 'password'),
    };
    if (!user.emailVerified) return set({ ...empty, ...identity, status: 'unverified' });
    set({ ...empty, ...identity, status: 'loading' });

    const [{ doc, onSnapshot }, { auth, db }, token] = await Promise.all([
      import('firebase/firestore'),
      firebase(),
      user.getIdTokenResult(),
    ]);
    const signedInAt = new Date(token.authTime).getTime();
    const expire = async (notice: string) => {
      set({ notice });
      await auth.signOut();
    };
    if (Date.now() - signedInAt > SESSION_DAYS * 86_400_000) {
      return expire('Your session ended. Please log in again.');
    }
    if (auth.currentUser?.uid !== user.uid) return;

    const answers: Partial<Pick<SessionStore, 'account' | 'profile' | 'ban'>> = {};
    let banTimer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      const { account, profile, ban } = answers;
      if (account === undefined || profile === undefined || ban === undefined) return;
      if (account && account.sessionsValidFrom.getTime() - 1000 > signedInAt) {
        return void expire('You were logged out of all devices.');
      }
      clearTimeout(banTimer);
      const left = ban ? ban.until.getTime() - Date.now() : 0;
      if (left > 0) banTimer = setTimeout(update, Math.min(left + 1000, 2 ** 31 - 1));
      set({
        account,
        profile,
        ban,
        status: left > 0 ? 'suspended' : account && profile ? 'member' : 'needsProfile',
      });
    };
    const watch = <K extends keyof typeof answers>(
      path: string,
      key: K,
      read: (data: DocumentData) => (typeof answers)[K],
    ) =>
      onSnapshot(
        doc(db, path, user.uid),
        { includeMetadataChanges: true },
        (snapshot: DocumentSnapshot) => {
          // While offline, "not in the local copy" does not mean "does not exist".
          if (!snapshot.exists() && snapshot.metadata.fromCache) return;
          // "estimate" fills in times the server has not confirmed yet.
          const data = snapshot.data({ serverTimestamps: 'estimate' });
          answers[key] = (data ? read(data) : null) as (typeof answers)[K];
          update();
        },
        () => {
          if (get().status === 'loading') set({ status: 'offline' });
        },
      );
    const slow = setTimeout(() => {
      if (get().status === 'loading') set({ status: 'offline' });
    }, LOAD_TIMEOUT_MS);
    const stops = [
      watch('private', 'account', (data) => ({
        birthDate: data.birthDate.toDate(),
        sessionsValidFrom: data.sessionsValidFrom.toDate(),
        country: data.country,
        gender: data.gender,
        interests: data.interests,
        visibility: data.visibility,
        privacy: { online: true, requests: true, calls: true, receipts: true, search: true, ...data.privacy },
      })),
      watch('profiles', 'profile', (data) => data as Profile),
      watch('bans', 'ban', (data) => ({
        until: data.until.toDate(),
        permanent: data.permanent === true,
        reason: data.reason,
      })),
    ];
    stopWatching = () => {
      clearTimeout(slow);
      clearTimeout(banTimer);
      stops.forEach((stop) => stop());
      stopWatching = () => {};
    };
  }

  return {
    ...empty,
    status: 'loading',
    notice: '',
    start: () => {
      if (started) return;
      started = true;
      set({ status: 'loading' });
      firebase()
        .then(({ auth }) => auth.onAuthStateChanged((user) => void open(user)))
        .catch(() => {
          started = false;
          set({ status: 'offline' });
        });
    },
    refresh: async () => open((await firebase()).auth.currentUser),
  };
});
