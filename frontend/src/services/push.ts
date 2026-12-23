import { isNativeApp } from '@/utils/platform';
import { firebase } from './firebase';
import { store } from './store';

type Event = 'message' | 'friend' | 'call' | 'alert' | 'snap';

let address: Promise<string> | null = null;
/** Where the notification service lives. Empty until it has been set up. */
const service = () =>
  (address ??= store()
    .then(({ doc, getDoc, db }) => getDoc(doc(db, 'system', 'push')))
    .then((d) => String(d.data()?.url ?? ''))
    .catch(() => {
      address = null;
      return '';
    }));

/**
 * Asks the service to notify someone's phone. The service checks in the database that the
 * thing really happened, and writes the text itself. Failing here never disturbs the app.
 */
export async function push(event: Event, to: string, id = ''): Promise<void> {
  try {
    const url = await service();
    if (!url.startsWith('https://')) return;
    const token = await (await firebase()).auth.currentUser?.getIdToken();
    if (!token) return;
    await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, to, id }),
      keepalive: true,
    });
  } catch {
    /* the person will still see it inside Heylo */
  }
}

const tokenId = async (token: string) => {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(hash)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
};

export type PushPermission = 'granted' | 'denied' | 'prompt' | 'unsupported';

async function plugin() {
  const { Capacitor } = await import('@capacitor/core');
  if (!isNativeApp() || !Capacitor.isPluginAvailable('FirebaseMessaging')) return null;
  return (await import('@capacitor-firebase/messaging')).FirebaseMessaging;
}

export async function pushPermission(): Promise<PushPermission> {
  const messaging = await plugin();
  if (!messaging) return 'unsupported';
  const { receive } = await messaging.checkPermissions();
  return receive === 'prompt-with-rationale' ? 'prompt' : receive;
}

/** Registers this phone. Asks for permission only when `ask` is set. */
export async function enablePush(me: string, ask: boolean): Promise<PushPermission> {
  const messaging = await plugin();
  if (!messaging) return 'unsupported';
  let permission = await pushPermission();
  if (permission === 'prompt' && ask) {
    permission = (await messaging.requestPermissions()).receive === 'granted' ? 'granted' : 'denied';
  }
  if (permission !== 'granted') return permission;
  await messaging.createChannel({ id: 'calls', name: 'Calls', importance: 5, vibration: true });
  await messaging.createChannel({ id: 'social', name: 'Messages and activity', importance: 4 });
  const { token } = await messaging.getToken();
  const s = await store();
  await s.setDoc(s.doc(s.db, 'devices', me, 'tokens', await tokenId(token)), {
    token, at: s.serverTimestamp(),
  });
  return 'granted';
}

/** Before logging out, so the next person on this phone doesn't get my notifications. */
export async function disablePush(me: string) {
  const messaging = await plugin().catch(() => null);
  if (!messaging || (await pushPermission()) !== 'granted') return;
  const { token } = await messaging.getToken();
  const s = await store();
  await s.deleteDoc(s.doc(s.db, 'devices', me, 'tokens', await tokenId(token))).catch(() => {});
  await messaging.deleteToken();
}

/** Opens the right page when a notification is tapped. */
export async function onPushTap(open: (path: string) => void): Promise<() => void> {
  const messaging = await plugin();
  if (!messaging) return () => {};
  const listener = await messaging.addListener('notificationActionPerformed', ({ notification }) => {
    const path = (notification.data as { path?: unknown } | undefined)?.path;
    if (typeof path === 'string' && /^\/[\w/-]*$/.test(path)) open(path);
  });
  return () => void listener.remove();
}
