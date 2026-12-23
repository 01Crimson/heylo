/** An expected problem whose message is safe and useful to show. */
export class UserError extends Error {}

const messages: Record<string, string> = {
  'auth/invalid-credential': 'Those login details aren’t right.',
  'auth/wrong-password': 'Those login details aren’t right.',
  'auth/user-not-found': 'Those login details aren’t right.',
  'auth/email-already-in-use': 'We couldn’t create that account. Try logging in instead.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/weak-password': 'Choose a longer password that is harder to guess.',
  'auth/password-does-not-meet-requirements': 'Choose a longer password that is harder to guess.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes, then try again.',
  'auth/user-disabled': 'This account has been turned off.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups and try again.',
  'auth/network-request-failed': 'We can’t reach Heylo. Check your connection and try again.',
  'auth/operation-not-allowed': 'This way of logging in isn’t turned on yet.',
  'auth/requires-recent-login': 'For your safety, log out, log in again, then retry.',
  'auth/account-exists-with-different-credential':
    'You already have an account with this email. Log in with your password.',
  'permission-denied': 'That isn’t allowed right now. Refresh the page and try again.',
  unavailable: 'We can’t reach Heylo. Check your connection and try again.',
  'resource-exhausted': 'Heylo has reached today’s free limit. Please try again tomorrow.',
};

export const errorCode = (error: unknown) =>
  error instanceof Error && 'code' in error ? String(error.code) : '';

export function errorMessage(error: unknown): string {
  if (error instanceof UserError) return error.message;
  return messages[errorCode(error)] ?? 'Something went wrong. Please try again.';
}
