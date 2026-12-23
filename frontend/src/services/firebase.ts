import type { FirebaseApp, FirebaseOptions } from 'firebase/app';
import type { Auth } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import { isNativeApp } from '@/utils/platform';

interface Clients {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

/**
 * Firebase Hosting serves the project's own settings at this address, so there is no
 * config file to copy. It only holds public identifiers. firestore.rules protects the data.
 */
async function loadConfig(): Promise<FirebaseOptions> {
  const response = await fetch('/__/firebase/init.json', { signal: AbortSignal.timeout(10_000) });
  const config = (await response.json()) as FirebaseOptions;
  if (!config.projectId || !config.apiKey) throw new Error('Incomplete Firebase config');
  return config;
}

async function connect(): Promise<Clients> {
  const emulated = import.meta.env.VITE_EMULATORS === '1';
  const [{ initializeApp }, authModule, storeModule, config] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore'),
    emulated ? { projectId: 'demo-heylo', apiKey: 'demo' } : loadConfig(),
  ]);
  const app = initializeApp(config);
  const auth = authModule.initializeAuth(app, {
    persistence: [
      authModule.indexedDBLocalPersistence,
      authModule.browserLocalPersistence,
      authModule.browserSessionPersistence,
    ],
    // Google does not allow its login window inside an app's web view.
    ...(isNativeApp() ? {} : { popupRedirectResolver: authModule.browserPopupRedirectResolver }),
  });
  const db = storeModule.getFirestore(app);
  if (emulated) {
    authModule.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    storeModule.connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  return { app, auth, db };
}

let clients: Promise<Clients> | null = null;

export function firebase(): Promise<Clients> {
  clients ??= connect().catch((error: unknown) => {
    // Forget the failure so the next call can try again.
    clients = null;
    throw error;
  });
  return clients;
}
