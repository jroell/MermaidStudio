import { useEffect, useState } from 'react';

import { EXAMPLES, type Example } from '../picture/examples';
import type { Picture } from '../picture/render';
import { STYLES, type StyleId } from '../picture/styles';
import { loadRenderer } from '../picture/useDrawing';
import { Dialog } from '../ui/Dialog';
import styles from './Gallery.module.css';

type Props = {
  style: StyleId;
  onPick: (example: Example) => void;
  onClose: () => void;
};

/** Twelve diagrams to start from, drawn in the style the visitor has chosen. */
export function Gallery({ style, onPick, onClose }: Props) {
  const pictures = usePictures(style);

  return (
    <Dialog title="Examples" className={styles.gallery!} onClose={onClose}>
      <div className={styles.scroll}>
        <ul className={styles.cards}>
          {EXAMPLES.map((example) => {
            const picture = pictures.get(example.id);
            return (
              <li key={example.id}>
                <button type="submit" onClick={() => onPick(example)}>
                  <span className={styles.paper} style={{ background: STYLES[style].paper }} aria-hidden="true">
                    {/* A very wide picture is shown at twice the size and cut off, or it would be a speck. */}
                    {picture && (
                      <span
                        className={styles.picture}
                        style={{ width: picture.width > 3 * picture.height ? '200%' : '100%' }}
                        dangerouslySetInnerHTML={{ __html: picture.svg }}
                      />
                    )}
                  </span>
                  {example.name}
                </button>
              </li>
            );
          })}
        </ul>
        <p className={styles.links}>
          <a href="https://jasonroell.com">By Jason Roell</a>
          <a href="https://github.com/jroell/MermaidStudio">Source</a>
        </p>
      </div>
    </Dialog>
  );
}

const nextFrame = () => new Promise(requestAnimationFrame);

/** Draws one example per frame, so the window opens at once and fills up. */
function usePictures(style: StyleId): ReadonlyMap<string, Picture> {
  const [pictures, setPictures] = useState<ReadonlyMap<string, Picture>>(new Map());

  useEffect(() => {
    let wanted = true;
    const drawAll = async () => {
      const { draw } = await loadRenderer();
      for (const { id, code } of EXAMPLES) {
        await nextFrame();
        if (!wanted) return;
        const result = await draw(code, style);
        if (wanted && result.ok) setPictures((drawn) => new Map(drawn).set(id, result));
      }
    };
    // The names still work as buttons without their pictures.
    drawAll().catch((error: unknown) => console.error('Some examples could not be drawn', error));
    return () => {
      wanted = false;
    };
  }, [style]);

  return pictures;
}
