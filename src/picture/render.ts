import { createMermaid, MermaidError, type Mermaid } from 'mermaid';

import { loadFonts } from './fonts';
import { STYLES, type Style, type StyleId } from './styles';
import { themeVariables } from './theme';

const MAX_CHARS = 50_000;

export type Picture = {
  ok: true;
  /** A root svg with a viewBox and no width, height or style, so the caller sets its size. */
  svg: string;
  /** Size in CSS pixels, without any margin. */
  width: number;
  height: number;
  /** What the picture does not show as written, in words for the visitor. */
  notes: string[];
  /** The text and style the picture was drawn from. */
  code: string;
  style: StyleId;
};

export type Problem =
  | { ok: false; reason: 'empty' }
  | { ok: false; reason: 'limit'; message: string }
  /** `from` and `to` are offsets into the text, for the editor to underline. */
  | { ok: false; reason: 'syntax'; line: number; message: string; from: number; to: number };

const WARNING_NOTES: Record<string, string> = {
  MATH_NOT_RENDERED: 'Math is shown as typed.',
  ICON_NOT_RENDERED: 'Icons are shown as typed.',
};

const instances = new Map<StyleId, Promise<Mermaid>>();
let drawn = 0;

/**
 * Draws the text in one of the styles. Rejects only when the drawing code cannot be loaded or
 * fails unexpectedly; a mistake in the text comes back as a `Problem`.
 */
export async function draw(code: string, styleId: StyleId): Promise<Picture | Problem> {
  if (!code.trim()) return { ok: false, reason: 'empty' };
  if (code.length > MAX_CHARS) {
    const limit = MAX_CHARS.toLocaleString('en-US');
    const message = `This diagram is over ${limit} characters, which is the most Mermaid Studio can draw.`;
    return { ok: false, reason: 'limit', message };
  }

  const style = STYLES[styleId];
  const mermaid = await instanceFor(style);
  if (style.face && typeof document !== 'undefined') await loadFonts(style.face, code);

  try {
    const { config } = await mermaid.parse(code);
    const result = await mermaid.render(`picture-${++drawn}`, code);
    const { svg, removed } = withoutOutsideImages(result.svg);
    const notes = new Set(result.warnings.flatMap((w) => WARNING_NOTES[w.code] ?? []));
    if (removed) notes.add('Pictures from other sites are left out.');
    if (config.theme && config.theme !== 'base') {
      notes.add('This diagram sets its own theme, so Style has no effect on it.');
    }
    const { width, height } = result;
    return { ok: true, svg: unsized(svg), width, height, notes: [...notes], code, style: styleId };
  } catch (error) {
    // INTERNAL covers a part of Mermaid that did not download, which is not a mistake in the text.
    if (!(error instanceof MermaidError) || error.code === 'INTERNAL') {
      // An instance never asks for that part again, so the next drawing starts with a new one.
      instances.delete(styleId);
      throw error;
    }
    return describe(error, code);
  }
}

// One instance per style, configured once, so two drawings running at once cannot mix their themes.
function instanceFor(style: Style): Promise<Mermaid> {
  let instance = instances.get(style.id);
  if (!instance) {
    instance = configure(style).catch((error: unknown) => {
      instances.delete(style.id);
      throw error;
    });
    instances.set(style.id, instance);
  }
  return instance;
}

async function configure(style: Style): Promise<Mermaid> {
  const mermaid = createMermaid();
  if (style.hand) {
    const { handDrawn } = await import('@mermaid-js/plugin-hand-drawn');
    await mermaid.registerPlugins([handDrawn]);
  }
  mermaid.initialize({
    startOnLoad: false,
    theme: 'base',
    // A share link carries a stranger's diagram, so nothing in it may run or load.
    securityLevel: 'strict',
    fontFamily: style.font,
    themeVariables: themeVariables(style),
    output: { cssVariables: false },
    ...(style.hand ? { handDrawn: true } : {}),
  });
  return mermaid;
}

// Strict mode still draws <image> with any address, which would make a reader's browser call that
// site. An attribute value may hold ">", so the pattern steps over quoted strings.
const IMAGE_ELEMENT = /<image\b(?:[^>"']|"[^"]*"|'[^']*')*?(?:\/>|>[\s\S]*?<\/image>)/g;

function withoutOutsideImages(svg: string): { svg: string; removed: boolean } {
  let removed = false;
  const cleaned = svg.replace(IMAGE_ELEMENT, (element) => {
    if (/\s(?:xlink:)?href\s*=\s*["']data:/.test(element)) return element;
    removed = true;
    return '';
  });
  return { svg: cleaned, removed };
}

function unsized(svg: string): string {
  return svg.replace(/^<svg\b[^>]*>/, (root) => root.replace(/\s(?:width|height|style)="[^"]*"/g, ''));
}

function describe(error: MermaidError, code: string): Problem {
  if (error.code === 'LIMIT') {
    return { ok: false, reason: 'limit', message: 'This diagram is too large for Mermaid Studio to draw.' };
  }
  const from = Math.min(error.offset ?? 0, code.length);
  const message =
    error.code === 'UNSUPPORTED_DIAGRAM'
      ? 'Start with a diagram type, such as flowchart, sequenceDiagram or gantt.'
      : (error.shortMessage ?? error.message);
  const to = Math.min(from + Math.max(1, error.length ?? 1), code.length);
  return { ok: false, reason: 'syntax', line: error.line ?? 1, message, from, to };
}
