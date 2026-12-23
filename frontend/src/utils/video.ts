import { UserError } from '@/services/errors';
import { MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS, PART_BYTES, type PreparedMedia } from '@/types/post';
import { frame, stills } from './image';

const LONG_SIDE = 854;
const FRAMES = 30;
// MP4 first: every phone can play it.
const FORMATS = [
  { kind: 'mp4', type: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2' },
  { kind: 'mp4', type: 'video/mp4' },
  { kind: 'webm', type: 'video/webm;codecs=vp8,opus' },
  { kind: 'webm', type: 'video/webm' },
] as const;

const once = (target: EventTarget, done: string, seconds: number) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Too slow')), seconds * 1000);
    target.addEventListener(done, () => { clearTimeout(timer); resolve(); }, { once: true });
    target.addEventListener('error', () => { clearTimeout(timer); reject(new Error('Unreadable')); }, { once: true });
  });

/**
 * Makes a video small enough to post by playing it once and recording a smaller copy.
 * That takes as long as the video lasts. It also drops hidden details such as the location.
 */
export async function prepareVideo(file: File, onProgress: (share: number) => void): Promise<PreparedMedia> {
  const format =
    typeof MediaRecorder === 'undefined' ? undefined : FORMATS.find((f) => MediaRecorder.isTypeSupported(f.type));
  if (!format) throw new UserError('This device can’t prepare videos. Try Chrome or a newer phone.');
  if (file.size > 500_000_000) throw new UserError('Choose a video smaller than 500 MB.');

  const video = document.createElement('video');
  video.playsInline = true;
  video.preload = 'auto';
  const url = URL.createObjectURL(file);
  let sound: AudioContext | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  try {
    const ready = once(video, 'loadeddata', 20);
    video.src = url;
    await ready.catch(() => {
      throw new UserError('We couldn’t open that video. Try an MP4.');
    });
    const { videoWidth: width, videoHeight: height } = video;
    if (!width || !height) throw new UserError('That file has no picture.');

    const { ratio, crop } = frame(width, height);
    const scale = Math.min(1, LONG_SIDE / Math.max(crop.width, crop.height));
    const canvas = document.createElement('canvas');
    // Video encoders need even sizes.
    canvas.width = Math.round((crop.width * scale) / 2) * 2;
    canvas.height = Math.round((crop.height * scale) / 2) * 2;
    const context = canvas.getContext('2d', { alpha: false });
    const paint = () =>
      context?.drawImage(video, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);

    paint();
    const pictures = stills(canvas);
    const known = Number.isFinite(video.duration) ? video.duration : MAX_VIDEO_SECONDS;
    const seconds = Math.min(known, MAX_VIDEO_SECONDS);

    const stream = canvas.captureStream(FRAMES);
    try {
      // The sound goes into the recording, not to the speaker.
      sound = new AudioContext();
      const output = sound.createMediaStreamDestination();
      sound.createMediaElementSource(video).connect(output);
      await sound.resume();
      output.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
    } catch {
      /* a video without sound is still worth posting */
    }

    const audioBits = 64_000;
    const budget = (MAX_VIDEO_BYTES * 8 * 0.85) / Math.max(seconds, 1) - audioBits;
    const recorder = new MediaRecorder(stream, {
      mimeType: format.type,
      videoBitsPerSecond: Math.round(Math.min(1_500_000, budget)),
      audioBitsPerSecond: audioBits,
    });
    const pieces: Blob[] = [];
    recorder.ondataavailable = ({ data }) => void (data.size > 0 && pieces.push(data));
    const stopped = once(recorder, 'stop', seconds * 4 + 30);

    recorder.start(1000);
    await video.play();
    await new Promise<void>((resolve, reject) => {
      const limit = Date.now() + (seconds * 3 + 15) * 1000;
      timer = setInterval(() => {
        paint();
        onProgress(Math.min(1, video.currentTime / seconds));
        if (video.ended || video.currentTime >= seconds) resolve();
        else if (Date.now() > limit) reject(new UserError('That took too long. Keep Heylo open while the video is prepared.'));
      }, 1000 / FRAMES);
    });
    clearInterval(timer);
    video.pause();
    recorder.stop();
    await stopped;

    const bytes = new Uint8Array(await new Blob(pieces).arrayBuffer());
    if (bytes.length === 0) throw new UserError('We couldn’t prepare that video. Try another one.');
    if (bytes.length > PART_BYTES * 3) throw new UserError('That video is too large even after shrinking. Try a shorter one.');
    return {
      item: { kind: format.kind, ratio, parts: Math.ceil(bytes.length / PART_BYTES) },
      still: pictures.still,
      thumb: pictures.thumb,
      video: bytes,
    };
  } catch (error) {
    throw error instanceof UserError ? error : new UserError('We couldn’t prepare that video. Try another one.');
  } finally {
    clearInterval(timer);
    video.pause();
    video.removeAttribute('src');
    URL.revokeObjectURL(url);
    void sound?.close().catch(() => {});
  }
}
