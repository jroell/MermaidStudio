export type Size = { width: number; height: number };

/** Where the sheet lies on the mat: the position of its corner in CSS pixels, and its zoom. */
export type View = { x: number; y: number; k: number };

// A small diagram should not balloon to fill a wide screen.
const MAX_FIT = 1.6;

/** Centers the whole sheet in the part of the mat the rulers leave free. */
export function fitView(sheet: Size, mat: Size, ruler: number, padding: number): View {
  const free = { width: mat.width - ruler, height: mat.height - ruler };
  const k = Math.min(
    MAX_FIT,
    Math.max(1, free.width - 2 * padding) / sheet.width,
    Math.max(1, free.height - 2 * padding) / sheet.height,
  );
  return {
    k,
    x: Math.round(ruler + (free.width - sheet.width * k) / 2),
    y: Math.round(ruler + (free.height - sheet.height * k) / 2),
  };
}
