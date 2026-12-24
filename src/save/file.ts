import { toBase64 } from '../base64';
import { MARGINS, paperColor, type Background, type Margin } from '../diagram';
import { fontFilesFor } from '../picture/fonts';
import type { Picture } from '../picture/render';
import { STYLES } from '../picture/styles';

export type SvgFile = { svg: string; width: number; height: number };

/** The size of the saved picture at 1x: the drawing and its margin. */
export function fileSize(picture: Picture, margin: Margin): { width: number; height: number } {
  const space = 2 * MARGINS[margin];
  return { width: Math.ceil(picture.width) + space, height: Math.ceil(picture.height) + space };
}

type ReadFont = (url: string) => Promise<ArrayBuffer>;

const fetchFont: ReadFont = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`could not load the font ${url}: status ${response.status}`);
  return response.arrayBuffer();
};

/** One standalone SVG: the fonts, the paper, the margin and the picture. */
export async function svgFile(
  picture: Picture,
  { background, margin }: { background: Background; margin: Margin },
  readFont: ReadFont = fetchFont,
): Promise<SvgFile> {
  const space = MARGINS[margin];
  const { width, height } = fileSize(picture, margin);
  const color = paperColor(picture.style, background);
  const paper = color ? `<rect width="${width}" height="${height}" fill="${color}"/>` : '';
  const placed = picture.svg.replace(
    /^<svg\b/,
    `<svg x="${space}" y="${space}" width="${picture.width}" height="${picture.height}"`,
  );
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `${await fontStyle(picture, readFont)}${paper}${placed}</svg>`;
  return { svg, width, height };
}

/** The diagram's title in lower case with hyphens, or its type, such as "sequence-diagram". */
export function fileName(code: string, extension: 'png' | 'svg'): string {
  const slug = (diagramTitle(code) ?? diagramType(code))
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .slice(0, 80)
    .replace(/^-+|-+$/g, '');
  return `${slug || 'diagram'}.${extension}`;
}

/** The first word after any front matter, directives and comments, as separate words. */
function diagramType(code: string): string {
  const body = code.replace(/^\s*---\r?\n[\s\S]*?\r?\n---/, '').replace(/^\s*%%.*$/gm, '');
  const type = body.match(/[A-Za-z]+/)?.[0] ?? '';
  return type === 'graph' ? 'flowchart' : type.replace(/([a-z])([A-Z])/g, '$1 $2');
}

function diagramTitle(code: string): string | undefined {
  const frontMatter = code.match(/^\s*---\r?\n([\s\S]*?)\r?\n---/)?.[1];
  const title =
    frontMatter?.match(/^title:[ \t]*(.+)$/m)?.[1] ??
    // A title line, as written by gantt, timeline, pie and the chart types.
    code.match(/^[ \t]*(?:pie[ \t]+(?:showData[ \t]+)?)?title(?::|[ \t])[ \t]*(?![-=.<])(.+)$/m)?.[1];
  return title?.trim().replace(/^(["'])(.*)\1$/, '$2');
}

async function fontStyle(picture: Picture, readFont: ReadFont): Promise<string> {
  const family = STYLES[picture.style].face;
  if (!family) return '';
  const faces = await Promise.all(
    fontFilesFor(family, picture.svg).map(async ({ url, weight, unicodeRange }) => {
      const data = toBase64(new Uint8Array(await readFont(url)));
      return (
        `@font-face{font-family:"${family}";font-weight:${weight};unicode-range:${unicodeRange};` +
        `src:url(data:font/woff2;base64,${data}) format("woff2")}`
      );
    }),
  );
  return `<style>${faces.join('')}</style>`;
}
