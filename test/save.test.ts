import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { EXAMPLES } from '../src/picture/examples';
import { loadFonts } from '../src/picture/fonts';
import { draw, type Picture } from '../src/picture/render';
import { STYLE_IDS, type StyleId } from '../src/picture/styles';
import { fileName, svgFile } from '../src/save/file';
import { pngSize } from '../src/save/png';
import { activeContent } from './svg';

/** Reads the font the app would fetch, from the same package file. */
const readFont = async (url: string) =>
  new Uint8Array(await readFile(join(import.meta.dirname, '..', url.split('?')[0]!))).buffer;

async function picture(code: string, styleId: StyleId = 'studio'): Promise<Picture> {
  const result = await draw(code, styleId);
  if (!result.ok) throw new Error(`expected a picture, got ${JSON.stringify(result)}`);
  return result;
}

/** The embedded faces as "family weight", checking each one carries real woff2 data. */
function embeddedFaces(svg: string): string[] {
  return [...svg.matchAll(/@font-face\{font-family:"([^"]+)";font-weight:([\d ]+);[^}]*base64,(\w{6})/g)].map(
    ([, family, weight, start]) => {
      expect(start).toBe(btoa('wOF2').slice(0, 6));
      return `${family} ${weight}`;
    },
  );
}

const FLOW = 'flowchart LR\n  A[Start] --> B[End]';

describe('the saved SVG file', () => {
  it.each([
    ['s', 16],
    ['m', 40],
    ['l', 80],
  ] as const)('is the picture plus a %s margin of %i pixels on each side', async (margin, space) => {
    const drawn = await picture(FLOW);

    const file = await svgFile(drawn, { background: 'style', margin }, readFont);

    expect(file.width).toBe(Math.ceil(drawn.width) + 2 * space);
    expect(file.height).toBe(Math.ceil(drawn.height) + 2 * space);
    expect(file.svg).toMatch(new RegExp(`^<svg [^>]*width="${file.width}" height="${file.height}"`));
    expect(file.svg).toContain(`<svg x="${space}" y="${space}" width="${drawn.width}" height="${drawn.height}"`);
  });

  it.each([
    ['studio', 'style', '#FFFFFF'],
    ['blueprint', 'style', '#143F87'],
    ['riso', 'white', '#FFFFFF'],
    ['blueprint', 'white', '#143F87'],
    ['night', 'white', '#101517'],
  ] as const)('puts %s with the "%s" background on %s paper', async (style, background, color) => {
    const { svg, width, height } = await svgFile(await picture(FLOW, style), { background, margin: 'm' }, readFont);

    expect(svg).toContain(`<rect width="${width}" height="${height}" fill="${color}"/>`);
  });

  it('has no paper at all with the background set to none', async () => {
    const { svg, width, height } = await svgFile(await picture(FLOW), { background: 'none', margin: 'm' }, readFont);

    expect(svg).not.toContain(`<rect width="${width}" height="${height}"`);
  });

  it.each([
    ['studio', ['Barlow 500', 'Barlow 600']],
    ['blueprint', ['JetBrains Mono 400', 'JetBrains Mono 700']],
    ['sketch', ['Shantell Sans 300 800']],
    ['ink', []],
  ] as const)('carries the fonts %s is drawn in', async (style, faces) => {
    const { svg } = await svgFile(await picture(FLOW, style), { background: 'style', margin: 'm' }, readFont);

    expect(embeddedFaces(svg)).toEqual(faces);
  });

  it('adds the extended Latin files only when a label needs them', async () => {
    const drawn = await picture('flowchart LR\n  A[Łódź] --> B[Győr]');

    const { svg } = await svgFile(drawn, { background: 'style', margin: 'm' }, readFont);

    expect(embeddedFaces(svg)).toEqual(['Barlow 500', 'Barlow 600', 'Barlow 500', 'Barlow 600']);
  });

  it('loads nothing from outside the file in any example or style', async () => {
    const found: string[] = [];
    for (const style of STYLE_IDS) {
      for (const example of EXAMPLES) {
        const drawn = await picture(example.code, style);
        const { svg } = await svgFile(drawn, { background: 'style', margin: 'm' }, readFont);
        found.push(...activeContent(svg).map((item) => `${example.id} in ${style}: ${item.slice(0, 80)}`));
      }
    }
    expect(found).toEqual([]);
  }, 60_000);
});

describe('the file name', () => {
  it.each([
    ['gantt\n  title Kitchen renovation\n  section A', 'kitchen-renovation.png'],
    ['pie showData title Where a day goes\n  "a": 1', 'where-a-day-goes.png'],
    ['xychart-beta\n  title "Bread baked, per day!"\n  bar [1]', 'bread-baked-per-day.png'],
    ['---\ntitle: Zażółć gęślą\n---\nflowchart LR\n  A --> B', 'zażółć-gęślą.png'],
    ['sequenceDiagram\n  title: Sign in\n  A->>B: hi', 'sign-in.png'],
    ['flowchart LR\n  title --> B', 'flowchart.png'],
    ['erDiagram\n  RECIPE {\n    string title\n  }', 'er-diagram.png'],
    ['flowchart LR\n  A --> B', 'flowchart.png'],
  ])('of %j is %s', (code, name) => {
    expect(fileName(code, 'png')).toBe(name);
  });

  it.each([
    ['mindmap\n  root', 'mindmap.png'],
    ['graph TD\n  a --> b', 'flowchart.png'],
    ['%% plan\nsequenceDiagram\n  A->>B: hi', 'sequence-diagram.png'],
    ['---\nconfig:\n  look: classic\n---\nstateDiagram-v2\n  [*] --> On', 'state-diagram.png'],
    ['%%{init: {"theme": "dark"}}%%\ngitGraph\n  commit', 'git-graph.png'],
  ])('takes its name from the diagram type when there is no title: %j', (code, name) => {
    expect(fileName(code, 'png')).toBe(name);
  });
});

describe('the PNG size', () => {
  it('is the picture at the chosen scale', () => {
    expect(pngSize(461, 733, 2)).toEqual({ scale: 2, width: 922, height: 1466, note: null });
  });

  it('steps down to a scale a browser can paint and says which', () => {
    expect(pngSize(5000, 2000, 4)).toEqual({
      scale: 3,
      width: 15_000,
      height: 6000,
      note: 'Saved at 3x. 4x would be too large for a browser.',
    });
  });

  it('shrinks a picture too large even at 1x to under 100 megapixels', () => {
    const size = pngSize(20_000, 10_000, 2);

    expect(size.width).toBeLessThanOrEqual(16_384);
    expect(size.width * size.height).toBeLessThanOrEqual(100_000_000);
    expect(size.note).toMatch(/^Saved at 0\.\d+x\. 2x would be too large for a browser\.$/);
  });
});

describe('loading the fonts in the browser', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks for a file again after its download failed, so trying again can work', async () => {
    let online = false;
    const added = new Set<unknown>();
    vi.stubGlobal('document', { fonts: added });
    // Like the real one: a face that failed stays failed however often it is asked.
    vi.stubGlobal(
      'FontFace',
      class {
        result: Promise<void> | undefined;
        load() {
          this.result ??= online ? Promise.resolve() : Promise.reject(new Error('NetworkError'));
          return this.result;
        }
      },
    );

    await expect(loadFonts('Shantell Sans', 'abc')).rejects.toThrow('NetworkError');
    online = true;

    await expect(loadFonts('Shantell Sans', 'abc')).resolves.toBeUndefined();
    expect(added.size).toBe(1);
  });
});
