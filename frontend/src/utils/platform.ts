/** True inside the Android and iOS apps. Capacitor adds this object before the page loads. */
export const isNativeApp = (): boolean =>
  (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.() ??
  false;
