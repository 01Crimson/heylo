import { isNativeApp } from '@/utils/platform';

/** Written next to the website by tools/app-bundle.mjs, every time it is published. */
export interface Latest {
  version: number;
  needsApk: number;
  bundle: string;
  checksum: string;
}

const SITE = 'https://heyloapp.web.app';
export const APK = 'https://github.com/01Crimson/heylo/releases/latest/download/Heylo.apk';

export function parseLatest(data: unknown): Latest | null {
  const { version, needsApk, bundle, checksum } = (data ?? {}) as Partial<Latest>;
  const good =
    Number.isSafeInteger(version) &&
    Number.isSafeInteger(needsApk) &&
    /^heylo-\d+\.zip$/.test(String(bundle)) &&
    /^[0-9a-f]{64}$/.test(String(checksum));
  return good ? (data as Latest) : null;
}

/**
 * What this phone has to do. Most updates are only new web files, which the app fetches by
 * itself. Android only lets people install a new APK by hand.
 */
export function decide(latest: Latest, version: number, apk: number, blocked: string[]): 'nothing' | 'files' | 'apk' {
  if (apk < latest.needsApk) return 'apk';
  // A version that failed to start on this phone is not tried again.
  if (latest.version <= version || blocked.includes(String(latest.version))) return 'nothing';
  return 'files';
}

// Wrapped in an object: see push.ts.
const plugin = async () => {
  const { Capacitor } = await import('@capacitor/core');
  if (!isNativeApp() || !Capacitor.isPluginAvailable('LiveUpdate')) return null;
  return { live: (await import('@capawesome/capacitor-live-update')).LiveUpdate };
};

/** Without this call the phone goes back to the version inside the APK after a while. */
export async function confirmStart() {
  // The virtual phone test reads this line.
  if (isNativeApp()) console.info(`Heylo version ${__VERSION__}`);
  await (await plugin())?.live.ready();
}

/**
 * Looks for a newer version and gets it ready. `onProgress` is called from 0 to 1 while files
 * are coming in. Never throws: without a connection, people just keep the version they have.
 */
export async function findUpdate(onProgress: (share: number) => void): Promise<'nothing' | 'ready' | 'apk'> {
  try {
    const found = await plugin();
    if (!found) return 'nothing';
    const { live } = found;
    const answer = await fetch(`${SITE}/app/latest.json`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    const latest = parseLatest(await answer.json());
    if (!latest) return 'nothing';
    const [{ versionCode }, { bundleIds: blocked }, { bundleIds: known }] = await Promise.all([
      live.getVersionCode(), live.getBlockedBundles(), live.getDownloadedBundles(),
    ]);
    const next = decide(latest, __VERSION__, Number(versionCode), blocked);
    if (next !== 'files') return next;
    const bundleId = String(latest.version);
    if (!known.includes(bundleId)) {
      onProgress(0);
      const progress = await live.addListener('downloadBundleProgress', (event) => onProgress(event.progress));
      try {
        await live.downloadBundle({ bundleId, url: `${SITE}/app/${latest.bundle}`, checksum: latest.checksum });
      } finally {
        await progress.remove();
      }
    }
    await live.setNextBundle({ bundleId });
    return 'ready';
  } catch {
    return 'nothing';
  }
}

export const restart = async () => (await plugin())?.live.reload();
