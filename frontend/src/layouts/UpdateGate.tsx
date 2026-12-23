import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BrandMark } from '@/components/brand/BrandMark';
import { Button } from '@/components/ui';
import { APK, confirmStart, findUpdate, restart } from '@/services/update';
import { useCall } from '@/stores/call';
import { isNativeApp } from '@/utils/platform';

const EVERY_MS = 10 * 60_000;
/** Someone in a call, live, or typing something is not interrupted. */
const busy = () => useCall.getState().phase !== 'idle' || document.querySelector('dialog[open]') !== null ||
  document.activeElement?.matches('input, textarea, select') === true;

/** Keeps the phone app on the newest version. On the website this does nothing. */
export function UpdateGate() {
  const [state, setState] = useState<'none' | 'loading' | 'apk'>('none');
  const [share, setShare] = useState(0);

  useEffect(() => {
    if (!isNativeApp()) return;
    let checking = false;
    let last = 0;
    const check = async (first: boolean) => {
      if (checking || (!first && Date.now() - last < EVERY_MS)) return;
      checking = true;
      last = Date.now();
      // On a very slow connection people can go on meanwhile.
      const patience = setTimeout(() => setState('none'), 45_000);
      const next = await findUpdate((now) => {
        setShare(now);
        // Only shown at the start: later it downloads quietly.
        if (first) setState('loading');
      });
      clearTimeout(patience);
      checking = false;
      if (next === 'apk') {
        if (busy()) last = 0;
        else setState('apk');
        return;
      }
      if (next === 'ready' && !busy()) {
        setState('loading');
        // If this fails, the new version is used the next time Heylo opens.
        await restart().catch(() => {});
      }
      setState('none');
    };
    void confirmStart().catch(() => {}).then(() => check(true));
    const again = () => void (document.visibilityState === 'visible' && check(false));
    const timer = setInterval(again, 60_000);
    document.addEventListener('visibilitychange', again);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', again);
    };
  }, []);

  if (state === 'none') return null;
  return (
    <div role="dialog" aria-modal="true" aria-label="Update Heylo" className="fixed inset-0 z-[100] grid place-items-center bg-bg px-8 text-center">
      <div className="flex max-w-xs flex-col items-center gap-4">
        <BrandMark size={72} animated={state === 'loading'} />
        {state === 'loading' ? (
          <>
            <p role="status" className="text-headline">Updating Heylo…</p>
            <span className="h-1.5 w-52 overflow-clip rounded-full bg-fill">
              <span className="block h-full bg-primary transition-[width]" style={{ width: `${Math.round(share * 100)}%` }} />
            </span>
          </>
        ) : (
          <>
            <h1 className="text-title">Update Heylo</h1>
            <p className="text-ink-2">This version is too old. Download the new one, open it, and tap Update. You stay logged in.</p>
            <Button variant="primary" size="lg" icon={Download} autoFocus onClick={() => window.open(APK, '_blank')}>Download update</Button>
          </>
        )}
      </div>
    </div>
  );
}
