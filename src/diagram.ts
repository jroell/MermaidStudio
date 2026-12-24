import { isStyleId, STYLES, type StyleId } from './picture/styles';

export type Background = 'style' | 'white' | 'none';
export type Margin = 's' | 'm' | 'l';

/** What the visitor is working on: the text and how the picture of it looks. */
export type Diagram = { code: string; style: StyleId; background: Background; margin: Margin };

/** The space around the picture, in CSS pixels. */
export const MARGINS: Record<Margin, number> = { s: 16, m: 40, l: 80 };

/** The color behind the picture, or null for a transparent file. */
export function paperColor(styleId: StyleId, background: Background): string | null {
  if (background === 'none') return null;
  const style = STYLES[styleId];
  // The pale lines of a dark style would vanish on white.
  return background === 'white' && !style.dark ? '#FFFFFF' : style.paper;
}

/** Checks a diagram read from a link or from storage, and returns null when it is damaged. */
export function readDiagram(value: unknown): Diagram | null {
  if (typeof value !== 'object' || value === null) return null;
  const { code, style, background, margin } = value as Record<string, unknown>;
  if (typeof code !== 'string' || typeof style !== 'string') return null;
  if (background !== 'style' && background !== 'white' && background !== 'none') return null;
  if (margin !== 's' && margin !== 'm' && margin !== 'l') return null;
  // A style this version does not have is not worth losing the diagram over.
  return { code, style: isStyleId(style) ? style : 'studio', background, margin };
}
