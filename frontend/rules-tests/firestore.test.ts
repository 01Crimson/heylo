import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';

let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-heylo',
    firestore: { rules: readFileSync('../firestore.rules', 'utf8') },
  });
});
beforeEach(() => env.clearFirestore());
afterAll(() => env.cleanup());

const DAY = 86_400;
const now = () => Math.floor(Date.now() / 1000);
const as = (uid: string, token: object = {}) =>
  env
    .authenticatedContext(uid, { email_verified: true, auth_time: now(), ...token })
    .firestore();
type Db = ReturnType<typeof as>;

/** The date someone turned `years` old, shifted by some days. */
const born = (years: number, days = 0) => {
  const d = new Date();
  return Timestamp.fromMillis(Date.UTC(d.getUTCFullYear() - years, d.getUTCMonth(), d.getUTCDate() + days));
};

const profile = (username: string, change: object = {}) => ({
  displayName: 'Ana', username, age: 25, gender: 'female', country: 'PH',
  languages: ['English'], bio: '', interests: ['Anime'], personalities: [], purposes: [],
  style: 'balanced', photo: '', updatedAt: serverTimestamp(), ...change,
});
const account = (change: object = {}) => ({
  birthDate: born(25), termsAcceptedAt: serverTimestamp(), createdAt: serverTimestamp(),
  sessionsValidFrom: Timestamp.fromMillis(0), country: 'PH', gender: 'female',
  interests: ['Anime'], visibility: { country: true, interests: true, gender: true }, ...change,
});
function join(db: Db, uid: string, { p = {}, a = {}, name = uid } = {}) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'private', uid), account(a));
  batch.set(doc(db, 'profiles', uid), profile(name, p));
  batch.set(doc(db, 'usernames', name), { uid });
  return batch.commit();
}
const ban = (uid: string, until: Timestamp) =>
  env.withSecurityRulesDisabled((admin) =>
    setDoc(doc(admin.firestore(), 'bans', uid), { until, reason: 'Spam', permanent: false }),
  );

test('an adult with a confirmed email can join', async () => {
  await assertSucceeds(join(as('ana'), 'ana'));
});

test('the age limit is exact', async () => {
  await assertFails(join(as('kid'), 'kid', { a: { birthDate: born(18, 1) }, p: { age: 17 } }));
  await assertFails(join(as('liar'), 'liar', { a: { birthDate: born(18, 1) }, p: { age: 18 } }));
  await assertSucceeds(join(as('adult'), 'adult', { a: { birthDate: born(18) }, p: { age: 18 } }));
});

test('joining needs a confirmed email, a recent login and a matching age', async () => {
  await assertFails(join(as('ana', { email_verified: false }), 'ana'));
  await assertFails(join(as('ana', { auth_time: now() - 31 * DAY }), 'ana'));
  await assertFails(join(as('ana'), 'ana', { p: { age: 21 } }));
  await assertFails(join(as('ana'), 'bea'));
});

test('a taken username cannot be claimed, and renaming frees the old one', async () => {
  await join(as('ana'), 'ana');
  await assertFails(join(as('bea'), 'bea', { name: 'ana' }));
  const db = as('ana');
  await assertFails(setDoc(doc(db, 'profiles', 'ana'), profile('other')));
  const batch = writeBatch(db);
  batch.set(doc(db, 'profiles', 'ana'), profile('ana_2'));
  batch.set(doc(db, 'usernames', 'ana_2'), { uid: 'ana' });
  batch.delete(doc(db, 'usernames', 'ana'));
  await assertSucceeds(batch.commit());
  await assertSucceeds(join(as('bea'), 'bea', { name: 'ana' }));
});

test('birth dates and private details are only for their owner', async () => {
  await join(as('ana'), 'ana');
  await join(as('bea'), 'bea');
  await assertSucceeds(getDoc(doc(as('ana'), 'private/ana')));
  await assertFails(getDoc(doc(as('bea'), 'private/ana')));
  await assertFails(updateDoc(doc(as('ana'), 'private/ana'), { birthDate: born(30) }));
});

test('members can open a profile, but nobody can list them all', async () => {
  await join(as('ana'), 'ana');
  await join(as('bea'), 'bea');
  await assertSucceeds(getDoc(doc(as('bea'), 'profiles/ana')));
  await assertFails(getDocs(collection(as('bea'), 'profiles')));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'profiles/ana')));
  await assertFails(getDoc(doc(as('stranger'), 'profiles/ana')));
});

test('profiles refuse extra fields, web images and oversized text', async () => {
  await join(as('ana'), 'ana');
  const save = (change: object) => setDoc(doc(as('ana'), 'profiles/ana'), profile('ana', change));
  await assertSucceeds(save({ bio: 'Hi', photo: 'data:image/webp;base64,AAAA' }));
  await assertFails(save({ verified: true }));
  await assertFails(save({ photo: 'https://example.com/track.png' }));
  await assertFails(save({ bio: 'x'.repeat(201) }));
  await assertFails(save({ interests: ['x'.repeat(5000)] }));
  await assertFails(setDoc(doc(as('bea'), 'profiles/ana'), profile('ana')));
});

test('a banned person is locked out until the ban ends, and cannot lift it', async () => {
  await join(as('ana'), 'ana');
  await join(as('bea'), 'bea');
  await ban('ana', Timestamp.fromMillis(Date.now() + 60_000));
  await assertFails(getDoc(doc(as('ana'), 'profiles/bea')));
  await assertFails(setDoc(doc(as('ana'), 'profiles/ana'), profile('ana')));
  await assertSucceeds(getDoc(doc(as('ana'), 'bans/ana')));
  await assertFails(setDoc(doc(as('ana'), 'bans/ana'), { until: Timestamp.fromMillis(0) }));
  await ban('ana', Timestamp.fromMillis(Date.now() - 1000));
  await assertSucceeds(getDoc(doc(as('ana'), 'profiles/bea')));
});

test('logging out everywhere ends older sessions only', async () => {
  const old = { auth_time: now() - 3600 };
  await join(as('ana', old), 'ana');
  await join(as('bea'), 'bea');
  await assertSucceeds(
    updateDoc(doc(as('ana', old), 'private/ana'), { sessionsValidFrom: serverTimestamp() }),
  );
  await assertFails(getDoc(doc(as('ana', old), 'profiles/bea')));
  await assertSucceeds(getDoc(doc(as('ana', { auth_time: now() + 1 }), 'profiles/bea')));
});

test('deleting an account removes all of it, or nothing', async () => {
  await join(as('ana'), 'ana');
  const db = as('ana');
  const partly = writeBatch(db);
  partly.delete(doc(db, 'profiles/ana'));
  await assertFails(partly.commit());
  const all = writeBatch(db);
  for (const path of ['usernames/ana', 'profiles/ana', 'private/ana']) all.delete(doc(db, path));
  await assertSucceeds(all.commit());
  await env.withSecurityRulesDisabled(async (admin) => {
    expect((await getDoc(doc(admin.firestore(), 'usernames/ana'))).exists()).toBe(false);
  });
});

test('anything not mentioned in the rules is closed', async () => {
  await join(as('ana'), 'ana');
  await assertFails(getDoc(doc(as('ana'), 'secrets/x')));
  await assertFails(setDoc(doc(as('ana'), 'secrets/x'), { a: 1 }));
});
