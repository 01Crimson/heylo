import { afterEach, beforeEach, expect, test, vi } from 'vitest';

// Behaves like the bridge inside the phone app: a real Capacitor proxy, which also answers to `then`.
const calls: string[] = [];
const answers: Record<string, unknown> = {
  checkPermissions: { receive: 'granted' },
  getToken: { token: 'a-phone-token-long-enough' },
  getVersionCode: { versionCode: '6' },
  getBlockedBundles: { bundleIds: [] },
  getDownloadedBundles: { bundleIds: [] },
};
const methods = (names: string) => names.split(' ').map((name) => ({ name, rtype: 'promise' }));
vi.mock('./store', () => ({
  store: async () => ({ db: {}, doc: (...p: unknown[]) => p.slice(1).join('/'), serverTimestamp: () => 0, setDoc: async (p: string) => void calls.push(`save ${p}`), deleteDoc: async (p: string) => void calls.push(`delete ${p}`) }),
}));

beforeEach(() => {
  calls.length = 0;
  vi.resetModules();
  Object.assign(window, {
    androidBridge: { postMessage() {} },
    Capacitor: {
      PluginHeaders: [
        { name: 'FirebaseMessaging', methods: methods('checkPermissions requestPermissions createChannel getToken deleteToken') },
        { name: 'LiveUpdate', methods: [...methods('ready reload getVersionCode getBlockedBundles getDownloadedBundles downloadBundle setNextBundle removeListener'), { name: 'addListener', rtype: 'callback' }] },
      ],
      nativeCallback: () => Promise.resolve('1'),
      nativePromise: async (_: string, name: string) => {
        calls.push(name);
        return answers[name] ?? {};
      },
    },
  });
});
afterEach(() => {
  Reflect.deleteProperty(window, 'androidBridge');
  Reflect.deleteProperty(window, 'Capacitor');
});

test('the phone app registers for notifications, and forgets the phone when logging out', async () => {
  const push = await import('./push');
  expect(await push.enablePush('ana', true)).toBe('granted');
  expect(calls.some((c) => c.startsWith('save devices/ana/tokens/'))).toBe(true);
  await push.disablePush('ana');
  expect(calls.some((c) => c.startsWith('delete devices/ana/tokens/'))).toBe(true);
  expect(calls.at(-1)).toBe('deleteToken');
});

test('the phone app fetches a newer version', async () => {
  const latest = { version: 9_999_999_999, needsApk: 6, bundle: 'heylo-9999999999.zip', checksum: 'a'.repeat(64) };
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify(latest)));
  const update = await import('./update');
  await update.confirmStart();
  expect(await update.findUpdate(() => {})).toBe('ready');
  expect(calls).toEqual(expect.arrayContaining(['ready', 'downloadBundle', 'setNextBundle']));
  answers.getVersionCode = { versionCode: '5' };
  expect(await update.findUpdate(() => {})).toBe('apk');
});
