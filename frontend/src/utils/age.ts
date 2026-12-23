export const MINIMUM_AGE = 18;

/** Whole years in UTC. firestore.rules counts the same way and has the final say. */
export function ageOn(birthDate: Date, today = new Date()): number {
  const beforeBirthday =
    today.getUTCMonth() < birthDate.getUTCMonth() ||
    (today.getUTCMonth() === birthDate.getUTCMonth() &&
      today.getUTCDate() < birthDate.getUTCDate());
  return today.getUTCFullYear() - birthDate.getUTCFullYear() - (beforeBirthday ? 1 : 0);
}

/** Reads the value of a date field ("2000-01-31") as midnight UTC. */
export function parseBirthDate(value: string): Date | null {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  const age = ageOn(date);
  return age >= 0 && age <= 110 ? date : null;
}
