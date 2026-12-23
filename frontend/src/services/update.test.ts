import { expect, test } from 'vitest';
import { decide, parseLatest } from './update';

const latest = { version: 200, needsApk: 6, bundle: 'heylo-200.zip', checksum: 'a'.repeat(64) };

test('phones fetch newer files, and only newer ones', () => {
  expect(decide(latest, 100, 6, [])).toBe('files');
  expect(decide(latest, 200, 6, [])).toBe('nothing');
  expect(decide(latest, 300, 7, [])).toBe('nothing');
});
test('an APK that is too old has to be replaced first', () => {
  expect(decide(latest, 100, 5, [])).toBe('apk');
  expect(decide(latest, 300, 5, [])).toBe('apk');
});
test('a version that failed to start is not tried again', () => {
  expect(decide(latest, 100, 6, ['200'])).toBe('nothing');
});
test('anything that is not a proper description is ignored', () => {
  expect(parseLatest(latest)).toEqual(latest);
  for (const bad of [null, {}, '<!doctype html>', { ...latest, bundle: '../x.zip' }, { ...latest, checksum: '' }, { ...latest, version: '200' }]) {
    expect(parseLatest(bad)).toBeNull();
  }
});
