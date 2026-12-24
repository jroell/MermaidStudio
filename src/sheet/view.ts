export type Size = { width: number; height: number };

/** Where the sheet lies on the mat: the position of its corner in CSS pixels, and its zoom. */
export type View = { x: number; y: number; k: number };

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 8;
// A small diagram should not balloon to fill a wide screen.
const MAX_FIT = 1.6;
// How much of the sheet always stays on the mat, in CSS pixels.
const IN_REACH = 48;
const MIN_RULER_GAP = 60;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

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

/** Zooms by a factor and keeps the spot at `x`, `y` on the mat where it is. */
export function zoomAt(view: View, factor: number, x: number, y: number): View {
  // Fitting a huge diagram can go below the smallest zoom, and zooming out from there must not zoom in.
  const k = clamp(view.k * factor, Math.min(MIN_ZOOM, view.k), MAX_ZOOM);
  return { k, x: x - ((x - view.x) * k) / view.k, y: y - ((y - view.y) * k) / view.k };
}

/** Stops a move that would push the sheet off the mat. */
export function keepInReach(view: View, sheet: Size, mat: Size): View {
  return {
    k: view.k,
    x: clamp(view.x, IN_REACH - sheet.width * view.k, mat.width - IN_REACH),
    y: clamp(view.y, IN_REACH - sheet.height * view.k, mat.height - IN_REACH),
  };
}

/** The distance between two numbers on the ruler, in pixels of the saved file: 10, 20, 50, 100 and so on. */
export function rulerStep(k: number): number {
  for (let ten = 1; ; ten *= 10) {
    const step = [1, 2, 5].map((n) => n * ten).find((candidate) => candidate * k >= MIN_RULER_GAP);
    if (step) return step;
  }
}
