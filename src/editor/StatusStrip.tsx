import type { Drawing } from '../picture/useDrawing';
import type { Size } from '../sheet/view';
import { Button } from '../ui/Button';
import { Message } from './Message';
import styles from './StatusStrip.module.css';

type Props = {
  drawing: Drawing;
  /** The size the saved picture has at 1x, or null while there is none. */
  size: Size | null;
  /** Whether the last save of the draft worked, or null before the first one. */
  saved: boolean | null;
};

/** What the visitor needs to know about the text, under the editor. */
export function StatusStrip({ drawing, size, saved }: Props) {
  const { picture, problem, state } = drawing;
  const mistake = state !== 'failed' && problem && problem.reason !== 'empty' ? problem : null;
  const bad = state === 'failed' || mistake !== null;

  return (
    <div className={`${styles.strip} ${bad ? styles.bad : ''}`}>
      {/* Only what changes the visitor's next step is announced, not every new size. */}
      <div aria-live="polite" className={styles.message}>
        {state === 'failed' && <p>This diagram could not be drawn. Check your connection and try again.</p>}
        {mistake && (
          <p>
            {mistake.reason === 'syntax' && <strong>Line {mistake.line}. </strong>}
            <Message text={mistake.message} />
          </p>
        )}
        {!bad && picture?.notes.map((note) => <p key={note}>{note}</p>)}
      </div>
      <div className={styles.row}>
        {bad ? (
          <p className={styles.quiet}>{picture ? 'The picture shows your last working version.' : ''}</p>
        ) : (
          <p>{state === 'slow' ? 'Drawing...' : size && `${size.width} × ${size.height} px`}</p>
        )}
        {state === 'failed' && (
          <Button look="outlined" onClick={drawing.retry}>
            Try again
          </Button>
        )}
        {!bad && saved && <p>Draft saved</p>}
      </div>
      {saved === false && <p>Draft not saved. This browser blocks storage.</p>}
    </div>
  );
}
