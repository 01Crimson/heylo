import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const css = readFileSync('src/styles/tokens.css', 'utf8');

function block(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1] ?? '', m[2] ?? '']),
  );
}
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (rgb: number[]) => {
  const [r = 0, g = 0, b = 0] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: number[], b: number[]) => {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};
const over = (top: number[], alpha: number, base: number[]) =>
  top.map((c, i) => c * alpha + (base[i] ?? 0) * (1 - alpha));

const white = [255, 255, 255];
const violet = channels('#8b5cf6');
const inks = ['ink', 'ink-2', 'ink-3', 'link', 'good', 'warn', 'bad'];

// The hardest case: glass sitting on the strongest part of the violet glow.
test.each([
  ['dark', 0.34, 0.1],
  ['light', 0.26, 0.52],
])('%s text passes WCAG AA on the page and on glass', (theme, glow, glass) => {
  const colors = block(`data-theme='${theme}'`);
  const page = channels(colors['bg'] ?? '');
  const surface = over(white, glass, over(violet, glow, page));
  const failures = inks.flatMap((name) => {
    const ink = channels(colors[name] ?? '');
    return [page, surface]
      .map((background) => contrast(ink, background))
      .filter((ratio) => !(ratio >= 4.5))
      .map((ratio) => `${name}: ${ratio.toFixed(2)}`);
  });
  expect(failures).toEqual([]);
});

test('white labels pass WCAG AA on the main button', () => {
  const root = block(':root');
  for (const name of ['cta-from', 'cta-to']) {
    expect(contrast(white, channels(root[name] ?? ''))).toBeGreaterThanOrEqual(4.5);
  }
});
