import { expect, test } from 'vitest';
import { ageOn, parseBirthDate } from './age';

const on = (day: string) => new Date(`${day}T12:00:00Z`);

test('turns 18 on the birthday, not a day earlier', () => {
  const birth = on('2008-12-23');
  expect(ageOn(birth, on('2026-12-22'))).toBe(17);
  expect(ageOn(birth, on('2026-12-23'))).toBe(18);
});

test('a leap day birthday counts from March 1 in other years', () => {
  const birth = on('2008-02-29');
  expect(ageOn(birth, on('2026-02-28'))).toBe(17);
  expect(ageOn(birth, on('2026-03-01'))).toBe(18);
});

test('impossible dates are refused', () => {
  for (const value of ['', '2001-02-30', '1800-01-01', '2999-01-01', 'hello']) {
    expect(parseBirthDate(value)).toBeNull();
  }
  expect(parseBirthDate('2001-02-28')?.toISOString()).toBe('2001-02-28T00:00:00.000Z');
});
