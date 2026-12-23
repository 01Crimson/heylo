import { describe, expect, test } from 'vitest';
import { resolveAppearance } from './appearance';

const settings = { theme: 'system', reduceTransparency: false, reduceMotion: false } as const;
const device = {
  prefersLight: false,
  prefersReducedMotion: false,
  prefersReducedTransparency: false,
  cores: 8,
  memoryGb: 8,
};

describe('resolveAppearance', () => {
  test('system follows the device, and an explicit choice wins', () => {
    expect(resolveAppearance(settings, { ...device, prefersLight: true }).theme).toBe('light');
    expect(
      resolveAppearance({ ...settings, theme: 'dark' }, { ...device, prefersLight: true }).theme,
    ).toBe('dark');
  });
  test('modest hardware gets lighter glass', () => {
    expect(resolveAppearance(settings, device).glass).toBe('full');
    expect(resolveAppearance(settings, { ...device, cores: 4 }).glass).toBe('lite');
    expect(resolveAppearance(settings, { ...device, memoryGb: 2 }).glass).toBe('lite');
  });
  test('unknown hardware (Safari hides memory) keeps full glass', () => {
    const hidden = { ...device, cores: undefined, memoryGb: undefined };
    expect(resolveAppearance(settings, hidden).glass).toBe('full');
  });
  test('the app setting and the device setting can each ask for less', () => {
    expect(resolveAppearance({ ...settings, reduceTransparency: true }, device).glass).toBe('solid');
    expect(
      resolveAppearance(settings, { ...device, prefersReducedTransparency: true }).glass,
    ).toBe('solid');
    expect(resolveAppearance({ ...settings, reduceMotion: true }, device).reduceMotion).toBe(true);
    expect(
      resolveAppearance(settings, { ...device, prefersReducedMotion: true }).reduceMotion,
    ).toBe(true);
  });
});
