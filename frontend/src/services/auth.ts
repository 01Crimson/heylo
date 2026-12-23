import type { User } from 'firebase/auth';
import { isNativeApp } from '@/utils/platform';
import { errorCode, UserError } from './errors';
import { firebase } from './firebase';
import { disablePush } from './push';

const sdk = () => import('firebase/auth');
/** Where links in emails lead. Inside the phone app that is the website. */
const home = async () =>
  isNativeApp()
    ? `https://${(await firebase()).app.options.projectId}.web.app/`
    : `${window.location.origin}/`;

async function currentUser(): Promise<User> {
  const user = (await firebase()).auth.currentUser;
  if (!user) throw new UserError('You’re logged out. Log in and try again.');
  return user;
}

async function remember(keep: boolean) {
  const { browserLocalPersistence, browserSessionPersistence, setPersistence } = await sdk();
  const { auth } = await firebase();
  await setPersistence(auth, keep ? browserLocalPersistence : browserSessionPersistence);
}

export async function signUp(email: string, password: string) {
  const { createUserWithEmailAndPassword, sendEmailVerification } = await sdk();
  const { auth } = await firebase();
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  await sendEmailVerification(user, { url: await home() });
}

export async function logIn(email: string, password: string, keep: boolean) {
  await remember(keep);
  const { signInWithEmailAndPassword } = await sdk();
  await signInWithEmailAndPassword((await firebase()).auth, email, password);
}

/** Google's own account picker on the phone. Returns null when it was closed. */
async function nativeGoogleCredential() {
  const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
  try {
    const { credential } = await FirebaseAuthentication.signInWithGoogle();
    if (!credential?.idToken) return null;
    const { GoogleAuthProvider } = await sdk();
    return GoogleAuthProvider.credential(credential.idToken);
  } catch (error) {
    if (/cancel/i.test(error instanceof Error ? error.message : '')) return null;
    throw new UserError('Google login didn’t work. Try again, or use your email and password.');
  }
}

/** Returns false when the person closed the Google window. */
export async function logInWithGoogle(keep: boolean): Promise<boolean> {
  const { GoogleAuthProvider, signInWithPopup } = await sdk();
  await remember(keep);
  if (isNativeApp()) {
    const credential = await nativeGoogleCredential();
    if (!credential) return false;
    const { signInWithCredential } = await sdk();
    await signInWithCredential((await firebase()).auth, credential);
    return true;
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup((await firebase()).auth, provider);
    return true;
  } catch (error) {
    if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(errorCode(error))) {
      return false;
    }
    throw error;
  }
}

export async function logOut() {
  const { auth } = await firebase();
  if (auth.currentUser) await disablePush(auth.currentUser.uid).catch(() => {});
  await auth.signOut();
}

export async function sendPasswordReset(email: string) {
  const { sendPasswordResetEmail } = await sdk();
  try {
    await sendPasswordResetEmail((await firebase()).auth, email, { url: await home() });
  } catch (error) {
    // Never reveal whether an address has an account.
    if (errorCode(error) !== 'auth/user-not-found') throw error;
  }
}

export async function resendVerification() {
  const { sendEmailVerification } = await sdk();
  await sendEmailVerification(await currentUser(), { url: await home() });
}

/** Asks Firebase again whether the link in the email was opened. */
export async function refreshVerification(): Promise<boolean> {
  const user = await currentUser();
  await user.reload();
  if (!user.emailVerified) return false;
  await user.getIdToken(true);
  return true;
}

/** Firebase asks for proof of identity again before sensitive changes. */
export async function confirmIdentity(password: string) {
  const auth = await sdk();
  const user = await currentUser();
  if (user.providerData.some((provider) => provider.providerId === 'password')) {
    const credential = auth.EmailAuthProvider.credential(user.email ?? '', password);
    await auth.reauthenticateWithCredential(user, credential);
  } else if (isNativeApp()) {
    const credential = await nativeGoogleCredential();
    if (!credential) throw new UserError('Confirm with Google to continue.');
    await auth.reauthenticateWithCredential(user, credential);
  } else {
    await auth.reauthenticateWithPopup(user, new auth.GoogleAuthProvider());
  }
}

export async function changePassword(current: string, next: string) {
  await confirmIdentity(current);
  const { updatePassword } = await sdk();
  await updatePassword(await currentUser(), next);
}

/** The address only changes once the link sent to the new one is opened. */
export async function changeEmail(password: string, email: string) {
  await confirmIdentity(password);
  const { verifyBeforeUpdateEmail } = await sdk();
  await verifyBeforeUpdateEmail(await currentUser(), email, { url: await home() });
}

export async function deleteLogin() {
  const { deleteUser } = await sdk();
  await deleteUser(await currentUser());
}
