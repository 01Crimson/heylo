import type { AppearanceSettings, GlassQuality } from '@/types/appearance';

interface DeviceHints {
  prefersLight: boolean;
  prefersReducedMotion: boolean;
  prefersReducedTransparency: boolean;
  cores?: number;
  memoryGb?: number;
}

export interface ResolvedAppearance {
  theme: 'light' | 'dark';
  glass: GlassQuality;
  reduceMotion: boolean;
}

export const THEME_COLORS = { dark: '#000207', light: '#F3F7FE' } as const;

export function resolveAppearance(
  settings: AppearanceSettings,
  device: DeviceHints,
): ResolvedAppearance {
  const systemTheme = device.prefersLight ? 'light' : 'dark';
  const modestHardware = (device.cores ?? 8) <= 4 || (device.memoryGb ?? 8) <= 3;
  const solid = settings.reduceTransparency || device.prefersReducedTransparency;
  return {
    theme: settings.theme === 'system' ? systemTheme : settings.theme,
    glass: solid ? 'solid' : modestHardware ? 'lite' : 'full',
    reduceMotion: settings.reduceMotion || device.prefersReducedMotion,
  };
}

export const MEDIA_QUERIES = {
  light: '(prefers-color-scheme: light)',
  motion: '(prefers-reduced-motion: reduce)',
  transparency: '(prefers-reduced-transparency: reduce)',
} as const;

export function readDeviceHints(): DeviceHints {
  return {
    prefersLight: matchMedia(MEDIA_QUERIES.light).matches,
    prefersReducedMotion: matchMedia(MEDIA_QUERIES.motion).matches,
    prefersReducedTransparency: matchMedia(MEDIA_QUERIES.transparency).matches,
    cores: navigator.hardwareConcurrency,
    // Chromium only, so it is not in the standard DOM types.
    memoryGb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
  };
}
