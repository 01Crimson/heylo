import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { afterAll, beforeAll, test } from 'vitest';

let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-heylo',
    firestore: { rules: readFileSync('../firestore.rules', 'utf8') },
  });
});
afterAll(() => env.cleanup());

test('anyone can read the status document, and nobody can change it', async () => {
  const visitor = env.unauthenticatedContext().firestore();
  const member = env.authenticatedContext('ana').firestore();
  await assertSucceeds(getDoc(doc(visitor, 'system/status')));
  await assertFails(setDoc(doc(visitor, 'system/status'), { a: 1 }));
  await assertFails(setDoc(doc(member, 'system/status'), { a: 1 }));
});

test('everything else is closed until its phase opens it', async () => {
  for (const context of [env.unauthenticatedContext(), env.authenticatedContext('ana')]) {
    const db = context.firestore();
    await assertFails(getDoc(doc(db, 'users/ana')));
    await assertFails(setDoc(doc(db, 'users/ana'), { a: 1 }));
    await assertFails(getDocs(collection(db, 'system')));
  }
});
