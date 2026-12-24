import styles from './Rulers.module.css';
import { rulerStep, type Size, type View } from './view';

// A number nearer than this to the start would be cut by the corner where the rulers meet.
const ACROSS_START = 20;
const DOWN_START = 52;

/** Counts the pixels of the saved file from the corner of the sheet. */
export function Rulers({ view, mat }: { view: View; mat: Size }) {
  const step = rulerStep(view.k);
  return (
    <div aria-hidden="true">
      <div className={styles.across}>
        {numbers(view.x, view.k, step, ACROSS_START, mat.width).map((n) => (
          <span key={n} style={{ transform: `translateX(${Math.round(view.x + n * view.k)}px)` }}>
            {n}
          </span>
        ))}
      </div>
      <div className={styles.down}>
        {numbers(view.y, view.k, step, DOWN_START, mat.height).map((n) => (
          <span key={n} style={{ transform: `translateY(${Math.round(view.y + n * view.k)}px)` }}>
            <span>{n}</span>
          </span>
        ))}
      </div>
      <div className={styles.corner} />
    </div>
  );
}

/** The numbers whose ticks fall between two places on the ruler. */
function numbers(origin: number, k: number, step: number, from: number, to: number): number[] {
  const first = Math.ceil((from - origin) / k / step);
  const last = Math.floor((to - origin) / k / step);
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => (first + i) * step);
}
