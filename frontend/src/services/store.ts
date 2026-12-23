import { firebase } from './firebase';

/** The Firestore functions together with the open database, loaded once when first needed. */
export async function store() {
  const [sdk, { db }] = await Promise.all([import('firebase/firestore'), firebase()]);
  return { ...sdk, db };
}
export type Store = Awaited<ReturnType<typeof store>>;

/** Starts a live query right away, and can be stopped even before it is ready. */
export function live(start: (s: Store) => () => void): () => void {
  let stop = () => {};
  let stopped = false;
  void store().then((s) => {
    if (!stopped) stop = start(s);
  });
  return () => {
    stopped = true;
    stop();
  };
}
