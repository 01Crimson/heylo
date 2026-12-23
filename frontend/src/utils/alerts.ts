import { useDeviceSettings } from '@/stores/deviceSettings';

let audio: AudioContext | null = null;

/** A short two-note sound, made in code so there is no audio file to download. */
export function chime(notes = [660, 880]) {
  if (!useDeviceSettings.getState().sounds) return;
  try {
    audio ??= new AudioContext();
    const start = audio.currentTime;
    notes.forEach((frequency, i) => {
      if (!audio) return;
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      const at = start + i * 0.14;
      tone.frequency.value = frequency;
      volume.gain.setValueAtTime(0.0001, at);
      volume.gain.exponentialRampToValueAtTime(0.12, at + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
      tone.connect(volume).connect(audio.destination);
      tone.start(at);
      tone.stop(at + 0.32);
    });
  } catch {
    /* sound is not available */
  }
}

export function buzz(pattern: number | number[] = 60) {
  // Browsers refuse to vibrate, and complain, before the first tap.
  if (!useDeviceSettings.getState().vibration || !navigator.userActivation?.hasBeenActive) return;
  navigator.vibrate?.(pattern);
}

/** A system notification, only when Heylo is open but not being looked at. */
export function notify(title: string, body: string) {
  if (document.visibilityState === 'visible') return;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try {
    new Notification(title, { body, icon: '/favicon.svg', tag: title });
  } catch {
    /* Android only allows these from a service worker */
  }
}
