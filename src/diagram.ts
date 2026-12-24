import { STYLES, type StyleId } from './picture/styles';

export type Background = 'style' | 'white' | 'none';
export type Margin = 's' | 'm' | 'l';

/** The space around the picture, in CSS pixels. */
export const MARGINS: Record<Margin, number> = { s: 16, m: 40, l: 80 };

/** The color behind the picture, or null for a transparent file. */
export function paperColor(styleId: StyleId, background: Background): string | null {
  if (background === 'none') return null;
  const style = STYLES[styleId];
  // The pale lines of a dark style would vanish on white.
  return background === 'white' && !style.dark ? '#FFFFFF' : style.paper;
}
