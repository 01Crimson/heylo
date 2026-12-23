import { UserError } from '@/services/errors';
import type { PreparedMedia } from '@/types/post';

async function open(file: File): Promise<ImageBitmap> {
  if (!file.type.startsWith('image/') || file.size > 20_000_000) {
    throw new UserError('Choose a photo smaller than 20 MB.');
  }
  return createImageBitmap(file).catch(() => {
    throw new UserError('We couldn’t open that photo. Try a JPG or PNG.');
  });
}

/**
 * Draws part of a picture at a new size, as small a file as needed. Drawing it again proves
 * it really is an image, and drops hidden details such as the place where it was taken.
 */
function draw(
  bitmap: ImageBitmap | HTMLCanvasElement,
  crop: { x: number; y: number; width: number; height: number },
  width: number,
  height: number,
  maxLength: number,
): string {
  for (const scale of [1, 0.8, 0.6]) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    canvas
      .getContext('2d')
      ?.drawImage(bitmap, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.7, 0.5, 0.35]) {
      // Safari cannot write WebP and would return a PNG.
      const webp = canvas.toDataURL('image/webp', quality);
      const url = webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', quality);
      if (url.length <= maxLength) return url;
    }
  }
  throw new UserError('That photo is too detailed to save. Try another one.');
}

const square = ({ width, height }: { width: number; height: number }) => {
  const side = Math.min(width, height);
  return { x: (width - side) / 2, y: (height - side) / 2, width: side, height: side };
};

// The lengths below are the same limits as in firestore.rules.

/** A profile picture: a small square. */
export async function preparePhoto(file: File): Promise<string> {
  const bitmap = await open(file);
  try {
    return draw(bitmap, square(bitmap), 256, 256, 60_000);
  } finally {
    bitmap.close();
  }
}

/** The part of a picture to show. Very tall or wide pictures are trimmed. */
export function frame(width: number, height: number) {
  const ratio = Math.min(1.91, Math.max(0.5625, width / height));
  const w = Math.min(width, height * ratio);
  const h = w / ratio;
  return { ratio: Math.round(ratio * 1000) / 1000, crop: { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h } };
}

/** The two still versions of a picture: one for the feed, one for the profile grid. */
export function stills(source: ImageBitmap | HTMLCanvasElement) {
  const { ratio, crop } = frame(source.width, source.height);
  const width = Math.min(1080, Math.round(crop.width));
  return {
    ratio,
    still: draw(source, crop, width, Math.round(width / ratio), 270_000),
    thumb: draw(source, square(source), 300, 300, 30_000),
  };
}

export function preparePicture(source: ImageBitmap | HTMLCanvasElement): PreparedMedia {
  const { ratio, still, thumb } = stills(source);
  return { item: { kind: 'photo', ratio, parts: 0 }, still, thumb, video: null };
}

export async function preparePostPhoto(file: File): Promise<PreparedMedia> {
  const bitmap = await open(file);
  try {
    return preparePicture(bitmap);
  } finally {
    bitmap.close();
  }
}
