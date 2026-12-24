import { describe, expect, it } from 'vitest';

import { fitView, keepInReach, rulerStep, zoomAt, type View } from '../src/sheet/view';

const MAT = { width: 950, height: 800 };
const RULER = 22;
const PADDING = 40;

/** The edges of the sheet on the mat. */
const edges = (sheet: { width: number; height: number }, { x, y, k }: View) => ({
  left: x,
  top: y,
  right: x + sheet.width * k,
  bottom: y + sheet.height * k,
});

describe('fitting the sheet on the mat', () => {
  it.each([
    ['tall', { width: 461, height: 733 }],
    ['wide', { width: 4000, height: 300 }],
    ['huge', { width: 20_000, height: 20_000 }],
  ])('shows all of a %s sheet, centered, clear of the rulers', (_shape, sheet) => {
    const { left, top, right, bottom } = edges(sheet, fitView(sheet, MAT, RULER, PADDING));

    expect(left).toBeGreaterThanOrEqual(RULER + PADDING - 1);
    expect(top).toBeGreaterThanOrEqual(RULER + PADDING - 1);
    expect(right).toBeLessThanOrEqual(MAT.width - PADDING + 1);
    expect(bottom).toBeLessThanOrEqual(MAT.height - PADDING + 1);
    expect(Math.abs(left - RULER - (MAT.width - right))).toBeLessThanOrEqual(1);
    expect(Math.abs(top - RULER - (MAT.height - bottom))).toBeLessThanOrEqual(1);
  });

  it('enlarges a small diagram to 160 percent and no further', () => {
    expect(fitView({ width: 100, height: 60 }, MAT, RULER, PADDING).k).toBe(1.6);
  });
});

describe('zooming', () => {
  it('keeps the spot under the pointer in place', () => {
    const before: View = { x: 120, y: -40, k: 0.8 };
    const after = zoomAt(before, 1.5, 300, 200);

    expect((300 - after.x) / after.k).toBeCloseTo((300 - before.x) / before.k);
    expect((200 - after.y) / after.k).toBeCloseTo((200 - before.y) / before.k);
    expect(after.k).toBeCloseTo(1.2);
  });

  it('stops at 800 percent and at 10 percent', () => {
    expect(zoomAt({ x: 0, y: 0, k: 7 }, 3, 0, 0).k).toBe(8);
    expect(zoomAt({ x: 0, y: 0, k: 0.2 }, 0.1, 0, 0).k).toBe(0.1);
  });

  it('does not jump when a huge diagram already fits below 10 percent', () => {
    expect(zoomAt({ x: 0, y: 0, k: 0.04 }, 0.5, 0, 0).k).toBe(0.04);
    expect(zoomAt({ x: 0, y: 0, k: 0.04 }, 1.25, 0, 0).k).toBeCloseTo(0.05);
  });
});

describe('moving', () => {
  it.each([
    ['left', { x: -9000, y: 100, k: 1 }],
    ['right', { x: 9000, y: 100, k: 1 }],
    ['up', { x: 100, y: -9000, k: 1 }],
    ['down', { x: 100, y: 9000, k: 1 }],
  ])('never loses the sheet when it is pushed far %s', (_direction, pushed) => {
    const sheet = { width: 461, height: 733 };
    const { left, top, right, bottom } = edges(sheet, keepInReach(pushed, sheet, MAT));

    expect(right).toBeGreaterThanOrEqual(48);
    expect(bottom).toBeGreaterThanOrEqual(48);
    expect(left).toBeLessThanOrEqual(MAT.width - 48);
    expect(top).toBeLessThanOrEqual(MAT.height - 48);
  });
});

describe('the ruler', () => {
  it('spaces its numbers at least 60 screen pixels apart at every zoom', () => {
    for (let k = 0.02; k <= 8; k *= 1.1) {
      expect(rulerStep(k) * k).toBeGreaterThanOrEqual(60);
      expect(rulerStep(k) * k).toBeLessThan(200);
    }
    expect(rulerStep(1)).toBe(100);
  });
});
