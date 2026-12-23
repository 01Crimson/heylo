/**
 * Edge refraction. Builds a displacement map for a rounded rectangle: the middle is
 * neutral and the rim bends what is behind it, the way thick glass does.
 */
export function supportsLens(): boolean {
  // backdrop-filter: url(#…) only renders in Chromium. Safari and Firefox accept the
  // syntax and then drop the whole blur, so CSS.supports() cannot be trusted here.
  return /Chrome\/\d+/.test(navigator.userAgent);
}

export function createLensMap(
  width: number,
  height: number,
  radius: number,
  rim: number,
): string | null {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return null;

  const image = context.createImageData(width, height);
  const halfW = width / 2;
  const halfH = height / 2;
  const r = Math.min(radius, halfW, halfH);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = x + 0.5 - halfW;
      const py = y + 0.5 - halfH;
      const qx = Math.abs(px) - (halfW - r);
      const qy = Math.abs(py) - (halfH - r);
      const ox = Math.max(qx, 0);
      const oy = Math.max(qy, 0);
      const corner = Math.hypot(ox, oy);
      const depth = r - corner - Math.min(Math.max(qx, qy), 0);

      let nx = 0;
      let ny = 0;
      if (corner > 0) {
        nx = (ox / corner) * Math.sign(px);
        ny = (oy / corner) * Math.sign(py);
      } else if (qx > qy) nx = Math.sign(px);
      else ny = Math.sign(py);

      const bend = Math.min(1, Math.max(0, 1 - depth / rim)) ** 2;
      const i = (y * width + x) * 4;
      image.data[i] = 128 - nx * bend * 127;
      image.data[i + 1] = 128 - ny * bend * 127;
      image.data[i + 2] = 128;
      image.data[i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}
