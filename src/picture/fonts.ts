import shantellRanges from '@fontsource-variable/shantell-sans/unicode.json';
import shantellExt from '@fontsource-variable/shantell-sans/files/shantell-sans-latin-ext-wght-normal.woff2?url';
import shantellLatin from '@fontsource-variable/shantell-sans/files/shantell-sans-latin-wght-normal.woff2?url';
import barlowRanges from '@fontsource/barlow/unicode.json';
import barlow500Ext from '@fontsource/barlow/files/barlow-latin-ext-500-normal.woff2?url';
import barlow500 from '@fontsource/barlow/files/barlow-latin-500-normal.woff2?url';
import barlow600Ext from '@fontsource/barlow/files/barlow-latin-ext-600-normal.woff2?url';
import barlow600 from '@fontsource/barlow/files/barlow-latin-600-normal.woff2?url';
import jetBrainsRanges from '@fontsource/jetbrains-mono/unicode.json';
import jetBrains400Ext from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-ext-400-normal.woff2?url';
import jetBrains400 from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2?url';
import jetBrains700Ext from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-ext-700-normal.woff2?url';
import jetBrains700 from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2?url';

// Named without fontsource's "Variable" suffix, so a design tool can match the family in a saved SVG.
export type FontFamily = 'Barlow' | 'JetBrains Mono' | 'Shantell Sans';

type FontFile = { url: string; weight: string; unicodeRange: string };

const file = (url: string, weight: string, unicodeRange: string): FontFile => ({ url, weight, unicodeRange });

const FILES: Record<FontFamily, readonly FontFile[]> = {
  Barlow: [
    file(barlow500, '500', barlowRanges.latin),
    file(barlow600, '600', barlowRanges.latin),
    file(barlow500Ext, '500', barlowRanges['latin-ext']),
    file(barlow600Ext, '600', barlowRanges['latin-ext']),
  ],
  'JetBrains Mono': [
    file(jetBrains400, '400', jetBrainsRanges.latin),
    file(jetBrains700, '700', jetBrainsRanges.latin),
    file(jetBrains400Ext, '400', jetBrainsRanges['latin-ext']),
    file(jetBrains700Ext, '700', jetBrainsRanges['latin-ext']),
  ],
  'Shantell Sans': [
    file(shantellLatin, '300 800', shantellRanges.latin),
    file(shantellExt, '300 800', shantellRanges['latin-ext']),
  ],
};

/** The files of a family that hold at least one character of the text. */
export function fontFilesFor(family: FontFamily, text: string): FontFile[] {
  const points = [...new Set(text)].map((character) => character.codePointAt(0)!);
  return FILES[family].filter((f) => {
    const ranges = f.unicodeRange.split(',').map((range) => {
      const [from, to = from] = range.replace('U+', '').split('-');
      return [parseInt(from!, 16), parseInt(to!, 16)] as const;
    });
    return points.some((point) => ranges.some(([from, to]) => point >= from && point <= to));
  });
}

const faces = new Map<string, FontFace>();

/** Waits for the faces the text needs, so Mermaid never measures with a fallback font. Browser only. */
export async function loadFonts(family: FontFamily, text: string): Promise<void> {
  await Promise.all(
    fontFilesFor(family, text).map(async (f) => {
      let face = faces.get(f.url);
      if (!face) {
        face = new FontFace(family, `url("${f.url}") format("woff2")`, {
          weight: f.weight,
          unicodeRange: f.unicodeRange,
        });
        faces.set(f.url, face);
        document.fonts.add(face);
      }
      try {
        await face.load();
      } catch (error) {
        // A failed face never retries, so drop it and let the next drawing make a new one.
        faces.delete(f.url);
        document.fonts.delete(face);
        throw error;
      }
    }),
  );
}
