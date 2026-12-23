import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type VideoQuality = 'low' | 'standard' | 'high';

interface DeviceSettings {
  cameraId: string;
  microphoneId: string;
  quality: VideoQuality;
  dataSaver: boolean;
  mirror: boolean;
  noiseSuppression: boolean;
  startWithCamera: boolean;
  startWithMicrophone: boolean;
  /** Strangers' video stays blurred until you choose to see it. */
  blurStrangers: boolean;
  notifyRequests: boolean;
  notifyMessages: boolean;
  notifyCalls: boolean;
  /** Reactions, comments, snaps and live videos. */
  notifyActivity: boolean;
  sounds: boolean;
  vibration: boolean;
}

interface DeviceSettingsStore extends DeviceSettings {
  update: (change: Partial<DeviceSettings>) => void;
}

export const useDeviceSettings = create<DeviceSettingsStore>()(
  persist(
    (set) => ({
      cameraId: '',
      microphoneId: '',
      quality: 'standard',
      dataSaver: false,
      mirror: true,
      noiseSuppression: true,
      startWithCamera: true,
      startWithMicrophone: true,
      blurStrangers: true,
      notifyRequests: true,
      notifyMessages: true,
      notifyCalls: true,
      notifyActivity: true,
      sounds: true,
      vibration: true,
      update: (change) => set(change),
    }),
    { name: 'heylo-device', version: 1 },
  ),
);

export const VIDEO = {
  low: { width: 640, height: 360, frameRate: 24, bitrate: 500_000 },
  standard: { width: 1280, height: 720, frameRate: 30, bitrate: 1_800_000 },
  high: { width: 1920, height: 1080, frameRate: 30, bitrate: 3_500_000 },
} as const;

export const videoProfile = ({ quality, dataSaver }: Pick<DeviceSettings, 'quality' | 'dataSaver'>) =>
  VIDEO[dataSaver ? 'low' : quality];
