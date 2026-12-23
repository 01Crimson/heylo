import { Capacitor } from '@capacitor/core';

/** True inside the Android and iOS apps, false on the website. */
export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

/** Websites use Google's pop-up. The Android app has its own Google login; iOS does not yet. */
export const hasGoogleLogin = (): boolean =>
  !isNativeApp() || Capacitor.isPluginAvailable('FirebaseAuthentication');
