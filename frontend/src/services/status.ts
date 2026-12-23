import type { FirebaseApp } from 'firebase/app';
import type { ServiceStatus } from '@/types/status';
import { getFirebase } from './firebase';

export async function checkServices(): Promise<ServiceStatus> {
  let app: FirebaseApp;
  try {
    app = await getFirebase();
  } catch {
    return { firebase: navigator.onLine ? 'not_set_up' : 'offline', database: 'unknown' };
  }
  return { firebase: 'up', database: await checkDatabase(app) };
}

async function checkDatabase(app: FirebaseApp): Promise<ServiceStatus['database']> {
  try {
    const { doc, getDoc, getFirestore } = await import('firebase/firestore/lite');
    // A real read. The document does not need to exist: an answer is enough.
    await getDoc(doc(getFirestore(app), 'system/status'));
    return 'up';
  } catch (error) {
    const code = error instanceof Error && 'code' in error ? error.code : undefined;
    if (code === 'permission-denied') return 'rules_missing';
    if (code === 'not-found') return 'not_created';
    return 'offline';
  }
}
