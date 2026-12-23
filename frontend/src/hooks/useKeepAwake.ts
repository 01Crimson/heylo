import { useEffect } from 'react';
import { isNativeApp } from '@/utils/platform';

/** Keeps the screen on, for example during a call. */
export function useKeepAwake(active: boolean) {
  useEffect(() => {
    if (!active) return;
    if (isNativeApp()) {
      const plugin = import('@capacitor-community/keep-awake');
      void plugin.then(({ KeepAwake }) => KeepAwake.keepAwake()).catch(() => {});
      return () => void plugin.then(({ KeepAwake }) => KeepAwake.allowSleep()).catch(() => {});
    }
    let lock: WakeLockSentinel | undefined;
    let done = false;
    // Browsers drop the lock whenever the page is hidden, so ask again on return.
    const request = async () => {
      if (document.visibilityState !== 'visible') return;
      lock = await navigator.wakeLock?.request('screen').catch(() => undefined);
      if (done) await lock?.release();
    };
    void request();
    document.addEventListener('visibilitychange', request);
    return () => {
      done = true;
      document.removeEventListener('visibilitychange', request);
      void lock?.release();
    };
  }, [active]);
}
