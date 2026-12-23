import type { Gender, Privacy, PrivateData, Profile, Visibility } from '@/types/user';
import { ageOn } from '@/utils/age';
import { UserError } from './errors';
import { firebase } from './firebase';
import { deleteAllPosts } from './posts';

const sdk = () => import('firebase/firestore');

export interface ProfileDraft extends Omit<Profile, 'age' | 'country' | 'gender'> {
  gender: Gender;
  country: string;
}

/** Hidden details are removed before saving, so other people's browsers never get them. */
export function toPublic(draft: ProfileDraft, birthDate: Date, visible: Visibility): Profile {
  return {
    username: draft.username,
    languages: draft.languages,
    personalities: draft.personalities,
    purposes: draft.purposes,
    style: draft.style,
    photo: draft.photo,
    displayName: draft.displayName.trim(),
    bio: draft.bio.trim(),
    age: ageOn(birthDate),
    gender: visible.gender ? draft.gender : '',
    country: visible.country ? draft.country : '',
    interests: visible.interests ? draft.interests : [],
  };
}

const hiddenCopy = ({ country, gender, interests }: ProfileDraft) => ({ country, gender, interests });

export async function usernameIsFree(username: string): Promise<boolean> {
  const { doc, getDoc } = await sdk();
  const { db } = await firebase();
  return !(await getDoc(doc(db, 'usernames', username))).exists();
}

export async function createAccount(uid: string, birthDate: Date, draft: ProfileDraft) {
  if (!(await usernameIsFree(draft.username))) {
    throw new UserError('That username is taken. Try another one.');
  }
  const { doc, serverTimestamp, Timestamp, writeBatch } = await sdk();
  const { db } = await firebase();
  const visibility: Visibility = { country: true, interests: true, gender: true };
  const batch = writeBatch(db);
  batch.set(doc(db, 'private', uid), {
    birthDate: Timestamp.fromDate(birthDate),
    termsAcceptedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    sessionsValidFrom: Timestamp.fromMillis(0),
    ...hiddenCopy(draft),
    visibility,
  });
  batch.set(doc(db, 'profiles', uid), {
    ...toPublic(draft, birthDate, visibility),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'usernames', draft.username), { uid });
  await batch.commit();
}

export async function saveProfile(
  uid: string,
  previousUsername: string,
  account: PrivateData,
  next: ProfileDraft,
  visibility: Visibility,
) {
  const renamed = next.username !== previousUsername;
  if (renamed && !(await usernameIsFree(next.username))) {
    throw new UserError('That username is taken. Try another one.');
  }
  const { doc, serverTimestamp, writeBatch } = await sdk();
  const { db } = await firebase();
  const batch = writeBatch(db);
  batch.set(doc(db, 'profiles', uid), {
    ...toPublic(next, account.birthDate, visibility),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'private', uid), { ...hiddenCopy(next), visibility });
  if (renamed) {
    batch.set(doc(db, 'usernames', next.username), { uid });
    batch.delete(doc(db, 'usernames', previousUsername));
  }
  await batch.commit();
}

export async function savePrivacy(uid: string, privacy: Privacy) {
  const { deleteDoc, doc, updateDoc } = await sdk();
  const { db } = await firebase();
  await updateDoc(doc(db, 'private', uid), { privacy });
  if (!privacy.online) await deleteDoc(doc(db, 'status', uid));
}

/** Every signed-in device, this one included, has to log in again. */
export async function endAllSessions(uid: string) {
  const { doc, serverTimestamp, updateDoc } = await sdk();
  const { db } = await firebase();
  await updateDoc(doc(db, 'private', uid), { sessionsValidFrom: serverTimestamp() });
}

/**
 * Removes everything the person owns. Messages they sent and old call records are removed
 * by the daily maintenance job (tools/maintenance.mjs).
 */
export async function deleteAccountData(uid: string, username: string) {
  const { collection, deleteDoc, doc, getDoc, getDocs, limit, query, where, writeBatch } = await sdk();
  const { db } = await firebase();
  const [friendships, blocks, account, stories, snaps, alerts] = await Promise.all([
    getDocs(query(collection(db, 'friendships'), where('people', 'array-contains', uid))),
    getDocs(collection(db, 'blocks', uid, 'people')),
    getDoc(doc(db, 'private', uid)),
    getDocs(query(collection(db, 'stories', uid, 'items'), limit(30))),
    getDocs(query(collection(db, 'snaps', uid, 'inbox'), limit(30))),
    getDocs(query(collection(db, 'alerts', uid, 'items'), limit(200))),
  ]);
  const extras = [
    ...friendships.docs.map((d) => d.ref),
    ...blocks.docs.map((d) => d.ref),
    ...stories.docs.map((d) => d.ref),
    ...snaps.docs.map((d) => d.ref),
    ...alerts.docs.map((d) => d.ref),
    doc(db, 'directory', uid),
    doc(db, 'live', uid),
    doc(db, 'preferences', uid),
    doc(db, 'status', uid),
    doc(db, 'sessions', uid),
  ];
  const presenceId = account.data()?.presenceId;
  if (presenceId) extras.push(doc(db, 'presence', presenceId));
  await deleteAllPosts(uid);
  extras.push(doc(db, 'walls', uid));
  // One by one: a missing document must not stop the others.
  await Promise.allSettled(extras.map((ref) => deleteDoc(ref)));

  const batch = writeBatch(db);
  batch.delete(doc(db, 'usernames', username));
  batch.delete(doc(db, 'profiles', uid));
  batch.delete(doc(db, 'private', uid));
  await batch.commit();
}
