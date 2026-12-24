import { useEffect, type RefObject } from 'react';

import { zoomAt, type View } from './view';

type Change = (next: (view: View) => View) => void;
type Point = { x: number; y: number };

const KEY_STEP = 40;
const KEY_ZOOM = 1.25;
// A shaky click is not a drag.
const DRAG_START = 4;
const LINE = 16;

const ARROWS: Record<string, readonly [x: number, y: number]> = {
  ArrowLeft: [1, 0],
  ArrowRight: [-1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

/**
 * Moving and zooming with a mouse, a trackpad, fingers and the keyboard. Drag or scroll moves.
 * A pinch, or scrolling with Cmd or Ctrl, zooms at the pointer.
 */
export function useGestures(surface: RefObject<HTMLElement | null>, change: Change, fit: () => void): void {
  useEffect(() => {
    const element = surface.current!;
    const listening = new AbortController();
    const listen = <K extends keyof HTMLElementEventMap>(
      type: K,
      handle: (event: HTMLElementEventMap[K]) => void,
      options?: AddEventListenerOptions,
    ) => element.addEventListener(type, handle, { signal: listening.signal, ...options });

    const place = (event: { clientX: number; clientY: number }): Point => {
      const box = element.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    const move = (x: number, y: number) => change((view) => ({ ...view, x: view.x + x, y: view.y + y }));
    const zoom = (factor: number, { x, y }: Point) => change((view) => zoomAt(view, factor, x, y));

    listen(
      'wheel',
      (event) => {
        event.preventDefault();
        const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? LINE : 1;
        if (event.ctrlKey || event.metaKey) {
          // A mouse wheel turns in steps of 100 and a trackpad pinch in steps of about 5.
          const turn = Math.max(-30, Math.min(30, event.deltaY * unit));
          zoom(Math.exp(-turn / 100), place(event));
        } else {
          move(-event.deltaX * unit, -event.deltaY * unit);
        }
      },
      { passive: false },
    );

    const fingers = new Map<number, Point>();
    let start: Point | null = null;
    let dragging = false;

    listen('pointerdown', (event) => {
      if (event.button !== 0) return;
      if (fingers.size === 0) dragging = false;
      start = place(event);
      fingers.set(event.pointerId, start);
    });

    listen('pointermove', (event) => {
      const from = fingers.get(event.pointerId);
      if (!from || !start) return;
      const to = place(event);
      const other = [...fingers].find(([id]) => id !== event.pointerId)?.[1];
      if (!dragging && !other && Math.hypot(to.x - start.x, to.y - start.y) < DRAG_START) return;
      if (!dragging) {
        dragging = true;
        // Not on pointerdown, because capture would take the click away from the shape under it.
        element.setPointerCapture(event.pointerId);
      }
      fingers.set(event.pointerId, to);
      if (!other) {
        move(to.x - from.x, to.y - from.y);
        return;
      }
      const middle = (a: Point): Point => ({ x: (a.x + other.x) / 2, y: (a.y + other.y) / 2 });
      const apart = (a: Point) => Math.max(1, Math.hypot(a.x - other.x, a.y - other.y));
      move(middle(to).x - middle(from).x, middle(to).y - middle(from).y);
      zoom(apart(to) / apart(from), middle(to));
    });

    const lift = (event: PointerEvent) => void fingers.delete(event.pointerId);
    listen('pointerup', lift);
    listen('pointercancel', lift);
    listen('lostpointercapture', lift);

    listen(
      'click',
      (event) => {
        if (!dragging) return;
        // The click that ends a drag picks nothing.
        event.stopPropagation();
        event.preventDefault();
      },
      { capture: true },
    );

    listen('keydown', (event) => {
      if (event.target !== element || event.ctrlKey || event.metaKey || event.altKey) return;
      const center = { x: element.clientWidth / 2, y: element.clientHeight / 2 };
      const arrow = ARROWS[event.key];
      if (arrow) move(arrow[0] * KEY_STEP, arrow[1] * KEY_STEP);
      else if (event.key === '+' || event.key === '=') zoom(KEY_ZOOM, center);
      else if (event.key === '-') zoom(1 / KEY_ZOOM, center);
      else if (event.key === '0') fit();
      else return;
      event.preventDefault();
    });

    return () => listening.abort();
  }, [surface, change, fit]);
}
