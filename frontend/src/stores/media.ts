import { create } from 'zustand';
import { useDeviceSettings, videoProfile } from './deviceSettings';

export type MediaProblem = '' | 'denied' | 'missing' | 'busy' | 'unsupported';

interface MediaStore {
  stream: MediaStream | null;
  camera: boolean;
  microphone: boolean;
  facing: 'user' | 'environment';
  starting: boolean;
  problem: MediaProblem;
  start: () => Promise<MediaStream | null>;
  /** Turns the hardware off. The camera light goes out. */
  stop: () => void;
  setCamera: (on: boolean) => Promise<void>;
  setMicrophone: (on: boolean) => void;
  flip: () => Promise<void>;
}

const problemOf = (error: unknown): MediaProblem => {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'missing';
  return 'busy';
};

function videoConstraints(facing: string): MediaTrackConstraints {
  const settings = useDeviceSettings.getState();
  const { width, height, frameRate } = videoProfile(settings);
  return {
    width: { ideal: width },
    height: { ideal: height },
    frameRate: { ideal: frameRate, max: 60 },
    ...(settings.cameraId && facing === 'user'
      ? { deviceId: { ideal: settings.cameraId } }
      : { facingMode: { ideal: facing } }),
  };
}

function audioConstraints(): MediaTrackConstraints {
  const { microphoneId, noiseSuppression } = useDeviceSettings.getState();
  return {
    echoCancellation: true,
    autoGainControl: true,
    noiseSuppression,
    ...(microphoneId ? { deviceId: { ideal: microphoneId } } : {}),
  };
}

export const useMedia = create<MediaStore>()((set, get) => {
  /** Changes a stream by making a new one, so everything showing it notices. */
  const swapVideo = (next: MediaStreamTrack | null) => {
    const { stream } = get();
    stream?.getVideoTracks().forEach((track) => track.stop());
    set({ stream: new MediaStream([...(stream?.getAudioTracks() ?? []), ...(next ? [next] : [])]) });
  };
  const openCamera = async (facing: string) => {
    const opened = await navigator.mediaDevices.getUserMedia({ video: videoConstraints(facing) });
    return opened.getVideoTracks()[0] ?? null;
  };

  return {
    stream: null,
    camera: true,
    microphone: true,
    facing: 'user',
    starting: false,
    problem: '',
    start: async () => {
      const existing = get().stream;
      if (existing) return existing;
      if (!navigator.mediaDevices) {
        set({ problem: 'unsupported' });
        return null;
      }
      const { startWithCamera, startWithMicrophone } = useDeviceSettings.getState();
      set({ starting: true, problem: '' });
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraints(),
          video: startWithCamera ? videoConstraints(get().facing) : false,
        });
        stream.getAudioTracks().forEach((track) => (track.enabled = startWithMicrophone));
        set({ stream, camera: startWithCamera, microphone: startWithMicrophone });
        return stream;
      } catch (error) {
        set({ problem: problemOf(error) });
        return null;
      } finally {
        set({ starting: false });
      }
    },
    stop: () => {
      get().stream?.getTracks().forEach((track) => track.stop());
      set({ stream: null });
    },
    setCamera: async (on) => {
      if (!get().stream) return;
      if (!on) {
        swapVideo(null);
        set({ camera: false });
        return;
      }
      try {
        swapVideo(await openCamera(get().facing));
        set({ camera: true, problem: '' });
      } catch (error) {
        set({ problem: problemOf(error) });
      }
    },
    setMicrophone: (on) => {
      get().stream?.getAudioTracks().forEach((track) => (track.enabled = on));
      set({ microphone: on });
    },
    flip: async () => {
      const facing = get().facing === 'user' ? 'environment' : 'user';
      // Phones can't open the second camera while the first is in use.
      get().stream?.getVideoTracks().forEach((track) => track.stop());
      try {
        swapVideo(await openCamera(facing));
        set({ facing, camera: true, problem: '' });
      } catch {
        const back = await openCamera(get().facing).catch(() => null);
        swapVideo(back);
        set({ camera: back !== null });
      }
    },
  };
});
