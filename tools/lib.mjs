import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

const emulated = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
initializeApp({
  projectId: process.env.PROJECT_ID,
  ...(emulated ? {} : { credential: applicationDefault() }),
});
export const db = getFirestore();
export const ago = (hours) => Timestamp.fromMillis(Date.now() - hours * 3_600_000);
