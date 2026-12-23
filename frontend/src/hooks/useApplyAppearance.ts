import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useAppearance } from '@/stores/appearance';
import { isNativeApp } from '@/utils/platform';
import {
  MEDIA_QUERIES,
  readDeviceHints,
  resolveAppearance,
  THEME_COLORS,
  type ResolvedAppearance,
} from '@/utils/appearance';

const queries = () => Object.values(MEDIA_QUERIES).map((query) => matchMedia(query));

function subscribe(onChange: () => void) {
  const lists = queries();
  lists.forEach((list) => list.addEventListener('change', onChange));
  return () => lists.forEach((list) => list.removeEventListener('change', onChange));
}
const snapshot = () => queries().map((list) => Number(list.matches)).join('');

/** Saved settings combined with what the device asks for. */
export function useResolvedAppearance(): ResolvedAppearance {
  const theme = useAppearance((s) => s.theme);
  const reduceTransparency = useAppearance((s) => s.reduceTransparency);
  const reduceMotion = useAppearance((s) => s.reduceMotion);
  const media = useSyncExternalStore(subscribe, snapshot);
  return useMemo(
    () => resolveAppearance({ theme, reduceTransparency, reduceMotion }, readDeviceHints()),
    // `media` is not read directly: it says when the device hints have changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [theme, reduceTransparency, reduceMotion, media],
  );
}

/** Call once, at the root. */
export function useApplyAppearance(): ResolvedAppearance {
  const resolved = useResolvedAppearance();
  const { theme, glass, reduceMotion } = resolved;
  useEffect(() => {
    const { dataset } = document.documentElement;
    dataset.theme = theme;
    dataset.glass = glass;
    dataset.motion = reduceMotion ? 'reduced' : 'full';
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', THEME_COLORS[theme]);
    if (isNativeApp()) {
      // Light clock and battery icons on the dark theme, and the other way round.
      const style = theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light;
      void SystemBars.setStyle({ style }).catch(() => {});
    }
  }, [theme, glass, reduceMotion]);
  return resolved;
}
