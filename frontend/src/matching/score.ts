import type { Candidate, Preferences, Traits } from '@/types/social';

/** How much each part counts. Parts nobody expressed a wish about are left out. */
export const WEIGHTS = {
  interests: 30,
  languages: 25,
  purposes: 20,
  personalities: 15,
  country: 10,
};

export const defaultPreferences: Preferences = {
  genders: [], minAge: 18, maxAge: 99, countries: [], sameCountry: false, languages: [],
  interests: [], personalities: [], purposes: [], mode: 'smart',
};

const overlap = (a: string[], b: string[]) => a.filter((item) => b.includes(item));

/** The same test as wants() in firestore.rules, which has the final say. */
export function fits(prefs: Preferences, person: Traits): boolean {
  const any = (wanted: string[], has: string[]) =>
    wanted.length === 0 || overlap(wanted, has).length > 0;
  return (
    any(prefs.genders, [person.gender]) &&
    person.age >= prefs.minAge &&
    person.age <= prefs.maxAge &&
    any(prefs.countries, [person.country]) &&
    (prefs.mode !== 'strict' ||
      (any(prefs.languages, person.languages) &&
        any(prefs.interests, person.interests) &&
        any(prefs.personalities, person.personalities) &&
        any(prefs.purposes, person.purposes)))
  );
}

/** 0 to 100: how well a person fits someone's wishes, or their own profile where they have none. */
function oneWay(prefs: Preferences, self: Traits, person: Traits): number {
  let points = 0;
  let possible = 0;
  const part = (weight: number, wanted: string[], has: string[], enough: number) => {
    if (wanted.length === 0 || has.length === 0) return;
    possible += weight;
    points += weight * Math.min(1, overlap(wanted, has).length / Math.min(enough, wanted.length));
  };
  const or = (a: string[], b: string[]) => (a.length > 0 ? a : b);
  part(WEIGHTS.interests, or(prefs.interests, self.interests), person.interests, 3);
  part(WEIGHTS.languages, or(prefs.languages, self.languages), person.languages, 1);
  part(WEIGHTS.purposes, or(prefs.purposes, self.purposes), person.purposes, 1);
  part(WEIGHTS.personalities, prefs.personalities, person.personalities, 1);
  part(WEIGHTS.country, prefs.countries, [person.country].filter(Boolean), 1);
  return possible === 0 ? 50 : (100 * points) / possible;
}

export const compatibility = (me: Candidate, other: Candidate) =>
  Math.round((oneWay(me.prefs, me, other) + oneWay(other.prefs, other, me)) / 2);

/** Smart matching starts picky and stops being picky after about 20 seconds. */
export const minimumScore = (waitedMs: number) => Math.max(0, 60 - waitedMs / 333);

/** The people to try, best first. */
export function rank(me: Candidate, waiting: Candidate[], skip: ReadonlySet<string>): Candidate[] {
  const smart = me.prefs.mode === 'smart';
  return waiting
    .filter(
      (person) =>
        person.uid !== me.uid &&
        !skip.has(person.uid) &&
        !me.recent.includes(person.uid) &&
        !person.recent.includes(me.uid) &&
        fits(me.prefs, person) &&
        fits(person.prefs, me),
    )
    .map((person) => ({
      person,
      score: compatibility(me, person),
      // Whoever has waited longest gets a small push, so nobody is left behind.
      order: (smart ? compatibility(me, person) : 0) + Math.min(25, person.waitedMs / 2000),
    }))
    .filter(
      ({ person, score }) =>
        !smart || score >= minimumScore(Math.max(me.waitedMs, person.waitedMs)),
    )
    .sort((a, b) => b.order - a.order)
    .map(({ person }) => person);
}
