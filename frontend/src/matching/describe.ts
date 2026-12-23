import { countryName, GENDERS } from '@/data/options';
import type { Preferences } from '@/types/social';

/** Preferences as short labels. */
export function describe(p: Preferences): string[] {
  const place = p.sameCountry
    ? ['My country']
    : p.countries.length > 0
      ? p.countries.map(countryName)
      : ['Worldwide'];
  return [
    ...place,
    ...(p.genders.length > 0
      ? p.genders.map((g) => GENDERS.find((o) => o.value === g)?.label ?? g)
      : ['Everyone']),
    p.maxAge >= 99 ? `${p.minAge}+` : `${p.minAge}–${p.maxAge}`,
    ...p.languages,
    ...p.interests,
    ...p.personalities,
    ...p.purposes,
  ];
}
