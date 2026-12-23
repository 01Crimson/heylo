import { isNativeApp } from './platform';

/** A light tap: native vibration in the apps, and where browsers support it. */
export function tapFeedback(): void {
  if (isNativeApp()) {
    void import('@capacitor/haptics')
      .then(({ Haptics, ImpactStyle }) => Haptics.impact({ style: ImpactStyle.Light }))
      .catch(() => {});
  } else if (navigator.userActivation?.hasBeenActive) {
    navigator.vibrate?.(8);
  }
}
