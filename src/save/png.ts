import type { SvgFile } from './file';

// Browsers refuse a canvas past these sizes, some of them without saying so.
const MAX_SIDE = 16_384;
const MAX_PIXELS = 100_000_000;

export type PngSize = { scale: number; width: number; height: number; note: string | null };

/** The size a PNG will have at the wanted scale, or at the largest scale a browser can paint. */
export function pngSize(width: number, height: number, wanted: 1 | 2 | 4): PngSize {
  const fits = (scale: number) =>
    width * scale <= MAX_SIDE && height * scale <= MAX_SIDE && width * height * scale * scale <= MAX_PIXELS;
  if (fits(wanted)) return { scale: wanted, width: width * wanted, height: height * wanted, note: null };

  const largest = Math.min(MAX_SIDE / width, MAX_SIDE / height, Math.sqrt(MAX_PIXELS / (width * height)));
  const scale = [3, 2, 1].find(fits) ?? Math.floor(largest * 100) / 100;
  return {
    scale,
    width: Math.floor(width * scale),
    height: Math.floor(height * scale),
    note: `Saved at ${scale}x. ${wanted}x would be too large for a browser.`,
  };
}

/**
 * Paints the SVG file on a canvas. Browser only.
 *
 * @public
 */
export async function toPng(file: SvgFile, wanted: 1 | 2 | 4): Promise<{ blob: Blob; size: PngSize }> {
  const size = pngSize(file.width, file.height, wanted);
  const image = new Image();
  // A data: address, not a blob: one, which Safari treats as another origin when painting.
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(file.svg)}`;
  await image.decode();

  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('this browser gave no canvas to paint on');
  context.drawImage(image, 0, 0, size.width, size.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error(`this browser could not make a ${size.width} by ${size.height} PNG`);
  return { blob, size };
}

/**
 * Hands the visitor a file. Browser only.
 *
 * @public
 */
export function download(blob: Blob, name: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  // Revoked later, because some browsers read the address after click() returns.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
