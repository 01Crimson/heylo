import type { FirebaseApp, FirebaseOptions } from 'firebase/app';

let app: Promise<FirebaseApp> | null = null;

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

export function getFirebase(): Promise<FirebaseApp> {
  app ??= (async () => {
    const [{ initializeApp }, config] = await Promise.all([import('firebase/app'), loadConfig()]);
    return initializeApp(config);
  })().catch((error: unknown) => {
    // Forget the failure so the next call can try again.
    app = null;
    throw error;
  });
  return app;
}
