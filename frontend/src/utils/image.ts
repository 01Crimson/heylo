import { UserError } from '@/services/errors';

const SIZE = 256;
const MAX_LENGTH = 60_000; // the same limit as firestore.rules

/**
 * Crops to a square and draws the picture again. That proves it really is an image,
 * and drops hidden details such as the place where a photo was taken.
 */
export async function preparePhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/') || file.size > 20_000_000) {
    throw new UserError('Choose a photo smaller than 20 MB.');
  }
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new UserError('We couldn’t open that photo. Try a JPG or PNG.');
  });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const side = Math.min(bitmap.width, bitmap.height);
  canvas
    .getContext('2d')
    ?.drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      SIZE,
      SIZE,
    );
  bitmap.close();
  for (const quality of [0.85, 0.7, 0.5, 0.3]) {
    // Safari cannot write WebP and would return a PNG.
    const webp = canvas.toDataURL('image/webp', quality);
    const url = webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', quality);
    if (url.length <= MAX_LENGTH) return url;
  }
  throw new UserError('That photo is too detailed to save. Try another one.');
}
