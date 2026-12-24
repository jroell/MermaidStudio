import { useMemo, useRef, type CSSProperties, type ReactNode } from 'react';

import { MARGINS, paperColor, type Diagram } from '../diagram';
import type { Picture } from '../picture/render';
import { STYLES } from '../picture/styles';
import { fileSize } from '../save/file';
import { Drawing } from './Drawing';
import styles from './Mat.module.css';
import { Rulers } from './Rulers';
import { useGestures } from './useGestures';
import { useView } from './useView';
import { rulerStep, zoomAt, type Size } from './view';
import { ZoomControl } from './ZoomControl';

const BLANK: Size = { width: 460, height: 340 };

type Props = {
  picture: Picture | null;
  diagram: Diagram;
  /** The sheet is fitted to the mat again whenever this changes. */
  refitKey: string;
  /** The shapes the editor's cursor is in, innermost first. */
  cursorShapes: readonly string[];
  onPick: (shape: string, byMouse: boolean) => void;
  /** What an empty sheet says while there is no picture. */
  blank: ReactNode;
  /** Drawn over the mat, such as a notice. */
  children: ReactNode;
};

/** The cutting mat with the sheet on it: exactly the picture that will be saved. */
export function Mat({ picture, diagram, refitKey, cursorShapes, onPick, blank, children }: Props) {
  const { background, margin } = diagram;
  const style = STYLES[picture?.style ?? diagram.style];
  const paper = paperColor(style.id, background);
  const size = useMemo(() => (picture ? fileSize(picture, margin) : BLANK), [picture, margin]);

  const mat = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLElement>(null);
  const { view, matSize, fit, change } = useView(mat, size, refitKey);
  useGestures(surface, change, fit);

  // Zoom is applied as a size and not as a CSS scale, which draws the letters at the wrong size and place.
  const place = view && {
    '--x': `${view.x}px`,
    '--y': `${view.y}px`,
    '--cell': `${rulerStep(view.k) * view.k}px`,
  };

  return (
    <div ref={mat} className={styles.mat} style={place as CSSProperties}>
      {/* oxlint-disable jsx-a11y/no-noninteractive-tabindex -- the keyboard moves the picture from here */}
      <section
        ref={surface}
        className={styles.surface}
        tabIndex={0}
        aria-label="Mat. Arrow keys move the picture, plus and minus zoom, zero fits it."
      >
        {/* oxlint-enable jsx-a11y/no-noninteractive-tabindex */}
        {view && (picture || blank) && (
          <div
            className={`${styles.sheet} ${paper ? '' : styles.clear}`}
            style={{
              width: size.width * view.k,
              height: size.height * view.k,
              padding: picture ? MARGINS[margin] * view.k : undefined,
              backgroundColor: paper ?? style.paper,
            }}
          >
            {picture ? (
              <Drawing key={picture.style} svg={picture.svg} cursorShapes={cursorShapes} onPick={onPick} />
            ) : (
              <div className={styles.blank} style={{ color: style.ink }}>
                {blank}
              </div>
            )}
          </div>
        )}
      </section>
      {view && <Rulers view={view} mat={matSize} />}
      {view && (
        <ZoomControl
          k={view.k}
          onFit={fit}
          onZoom={(factor) => change((v) => zoomAt(v, factor, matSize.width / 2, matSize.height / 2))}
        />
      )}
      {children}
    </div>
  );
}
