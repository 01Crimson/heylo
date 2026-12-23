const KEY = 'heylo-age-check';

/** Remembers a failed age check, so going back and typing another date does not work. */
export function rememberUnderage() {
  try {
    localStorage.setItem(KEY, String(Date.now()));
  } catch {
    /* storage is blocked: the database rules still refuse the account */
  }
}

export function failedAgeCheck(): boolean {
  try {
    const failedAt = Number(localStorage.getItem(KEY));
    return failedAt > 0 && Date.now() - failedAt < 30 * 86_400_000;
  } catch {
    return false;
  }
}
