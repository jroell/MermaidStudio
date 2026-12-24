import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { MARGINS, paperColor, type Diagram } from '../diagram';
import type { Picture } from '../picture/render';
import { STYLES } from '../picture/styles';
import { fileSize } from '../save/file';
import styles from './Mat.module.css';
import { Drawing } from './Drawing';
import { fitView, type Size } from './view';

const BLANK: Size = { width: 460, height: 340 };

type Props = {
  picture: Picture | null;
  diagram: Diagram;
  /** The shapes the editor's cursor is in, innermost first. */
  cursorShapes: readonly string[];
  onPick: (shape: string, byMouse: boolean) => void;
  /** What an empty sheet says while there is no picture. */
  blank: ReactNode;
};

/** The cutting mat with the sheet on it: exactly the picture that will be saved. */
export function Mat({ picture, diagram, cursorShapes, onPick, blank }: Props) {
  const { background, margin } = diagram;
  const mat = useRef<HTMLElement>(null);
  const [matSize, setMatSize] = useState<Size | null>(null);

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setMatSize(entry!.contentRect));
    observer.observe(mat.current!);
    return () => observer.disconnect();
  }, []);

  const size = useMemo(() => (picture ? fileSize(picture, margin) : BLANK), [picture, margin]);
  const view = matSize ? fitView(size, matSize, 0, 24) : null;
  const paper = paperColor(picture?.style ?? diagram.style, background);

  return (
    <section
      ref={mat}
      className={styles.mat}
      aria-label="Picture"
      style={view ? ({ '--x': `${view.x}px`, '--y': `${view.y}px`, '--k': view.k } as CSSProperties) : undefined}
    >
      {view && (picture || blank) && (
        <div
          className={styles.sheet}
          style={{
            width: size.width * view.k,
            height: size.height * view.k,
            padding: picture ? MARGINS[margin] * view.k : undefined,
            background: paper ?? STYLES[picture?.style ?? diagram.style].paper,
          }}
        >
          {picture ? (
            <Drawing svg={picture.svg} cursorShapes={cursorShapes} onPick={onPick} />
          ) : (
            <div className={styles.blank}>{blank}</div>
          )}
        </div>
      )}
    </section>
  );
}
