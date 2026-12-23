import { describe, expect, test } from 'vitest';
import type { Candidate, Preferences } from '@/types/social';
import { compatibility, defaultPreferences, fits, minimumScore, rank } from './score';

const person = (uid: string, prefs: Partial<Preferences> = {}, change: Partial<Candidate> = {}): Candidate => ({
  uid, age: 25, gender: 'female', country: 'PH', languages: ['English'], interests: [],
  personalities: [], purposes: [], recent: [], waitedMs: 0,
  prefs: { ...defaultPreferences, ...prefs }, ...change,
});
const names = (me: Candidate, others: Candidate[]) => rank(me, others, new Set()).map((p) => p.uid);

describe('who may meet', () => {
  test('gender, age and country are always required', () => {
    const { prefs } = person('a', { genders: ['male'], minAge: 20, maxAge: 30, countries: ['JP'] });
    expect(fits(prefs, person('b', {}, { gender: 'male', country: 'JP' }))).toBe(true);
    expect(fits(prefs, person('b', {}, { gender: 'female', country: 'JP' }))).toBe(false);
    expect(fits(prefs, person('b', {}, { gender: 'male', country: 'JP', age: 31 }))).toBe(false);
    expect(fits(prefs, person('b', {}, { gender: 'male', country: '' }))).toBe(false);
  });
  test('both sides have to agree', () => {
    const picky = person('b', { minAge: 40 });
    expect(names(person('a', { mode: 'random' }), [picky])).toEqual([]);
  });
  test('never yourself, someone recent, or someone skipped', () => {
    const me = person('a', { mode: 'random' }, { recent: ['b'] });
    expect(names(me, [person('a'), person('b'), person('c', {}, { recent: ['a'] })])).toEqual([]);
    expect(rank(me, [person('d')], new Set(['d']))).toEqual([]);
  });
});

describe('who fits best', () => {
  const anime = person('a', {}, { interests: ['Anime', 'Music'] });
  test('shared interests win, and the score is the same from both sides', () => {
    const fan = person('fan', {}, { interests: ['Anime', 'Music'] });
    const other = person('other', {}, { interests: ['Sports'], waitedMs: 0 });
    expect(compatibility(anime, fan)).toBe(100);
    expect(compatibility(anime, fan)).toBe(compatibility(fan, anime));
    expect(compatibility(anime, other)).toBeLessThan(compatibility(anime, fan));
  });
  test('someone who left everything empty is neither favored nor punished', () => {
    const blank = person('blank', {}, { languages: [] });
    expect(compatibility(anime, blank)).toBe(50);
  });
  test('a poor fit is only offered after waiting', () => {
    const stranger = person('b', {}, { interests: ['Sports'], languages: ['Korean'] });
    expect(names(anime, [stranger])).toEqual([]);
    expect(names({ ...anime, waitedMs: 21_000 }, [stranger])).toEqual(['b']);
    expect(minimumScore(60_000)).toBe(0);
  });
});
