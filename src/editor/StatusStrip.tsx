import type { MouseEvent } from 'react';

import type { useFix } from '../fix/useFix';
import type { Drawing } from '../picture/useDrawing';
import type { Size } from '../sheet/view';
import { Button } from '../ui/Button';
import { Message } from './Message';
import styles from './StatusStrip.module.css';

type Props = {
  drawing: Drawing;
  repair: ReturnType<typeof useFix>;
  /** The size the saved picture has at 1x, or null while there is none. */
  size: Size | null;
  /** Whether the last save of the draft worked, or null before the first one. */
  saved: boolean | null;
};

const NOT_DRAWN = 'This diagram could not be drawn. Check your connection and try again.';
const STILL_NOT_DRAWN = 'This diagram still could not be drawn. Reloading the page can help, and your draft is kept.';
const REVIEW = 'This is a suggested fix. Struck-out lines go, green lines are new.';
const WAITING = 'Looking for a fix...';
const NOT_SAVED = 'Draft not saved. This browser blocks storage.';

/** What the visitor needs to know about the text, under the editor. */
export function StatusStrip(props: Props) {
  const { drawing, repair, size, saved } = props;
  const { picture, state } = drawing;
  const mistake = mistakeIn(drawing);
  const reviewing = repair.fix.step === 'review';
  const notDrawn = failure(props);

  let content;
  if (notDrawn) {
    const actions = [{ label: 'Try again', press: drawing.retry }];
    if (notDrawn === STILL_NOT_DRAWN) actions.push({ label: 'Reload the page', press: () => location.reload() });
    content = <Row text={notDrawn} actions={actions} />;
  } else if (reviewing) {
    const actions = [
      { label: 'Keep it', press: repair.keep },
      { label: 'Put mine back', press: repair.putBack },
    ];
    content = <Row text={REVIEW} actions={actions} />;
  } else if (mistake) {
    content = (
      <>
        <p className={styles.message}>
          {mistake.reason === 'syntax' && <strong>Line {mistake.line}. </strong>}
          <Message text={mistake.message} />
        </p>
        <Repair repair={repair} canFix={mistake.reason === 'syntax'} hasPicture={picture !== null} />
      </>
    );
  } else {
    content = (
      <>
        {picture?.notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
        <div className={styles.row}>
          <p>{state === 'slow' ? 'Drawing...' : size && `${size.width} × ${size.height} px`}</p>
          {saved && <p>Draft saved</p>}
        </div>
      </>
    );
  }

  return (
    <div className={`${styles.strip} ${notDrawn || (mistake && !reviewing) ? styles.bad : ''}`}>
      {/* Always on the page and apart from the text above, so a screen reader hears each change once. */}
      <p className={styles.spoken} aria-live="polite">
        {spoken(props).replaceAll('`', '')}
      </p>
      {content}
      {saved === false && <p>{NOT_SAVED}</p>}
    </div>
  );
}

function Repair({ repair, canFix, hasPicture }: { repair: Props['repair']; canFix: boolean; hasPicture: boolean }) {
  const { fix, suggest, stop } = repair;
  if (fix.step === 'waiting') {
    // The second press of a double click must not cancel what the first one asked for.
    const cancel = (event: MouseEvent) => event.detail < 2 && stop();
    return <Row text={WAITING} actions={[{ label: 'Cancel', press: cancel }]} />;
  }
  if (fix.step === 'failed') {
    return <Row text={fix.message} actions={fix.retry ? [{ label: 'Try again', press: suggest }] : []} />;
  }
  const older = hasPicture ? 'The picture shows your last working version.' : '';
  return <Row quiet text={older} actions={canFix ? [{ label: 'Suggest a fix', press: suggest }] : []} />;
}

type Action = { label: string; press: (event: MouseEvent) => void };

/** A sentence and what can be done about it. */
function Row({ text, actions, quiet = false }: { text: string; actions: Action[]; quiet?: boolean }) {
  return (
    <div className={styles.row}>
      <p className={quiet ? styles.quiet : undefined}>{text}</p>
      {actions.length > 0 && (
        <div className={styles.actions}>
          {actions.map(({ label, press }, i) => (
            // Keyed by place, so the keyboard stays on a button whose label changes.
            <Button key={i} look="outlined" onClick={press}>
              {label}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

function mistakeIn({ problem }: Drawing) {
  return problem && problem.reason !== 'empty' ? problem : null;
}

function failure({ drawing: { state }, saved }: Props): string | null {
  // A new page would lose a draft that this browser does not store.
  if (state === 'stuck' && saved !== false) return STILL_NOT_DRAWN;
  return state === 'failed' || state === 'stuck' ? NOT_DRAWN : null;
}

/** Only what changes the visitor's next step. A new size after every key would be noise. */
function spoken(props: Props): string {
  const { drawing, repair, saved } = props;
  const { fix } = repair;
  const mistake = mistakeIn(drawing);
  const notDrawn = failure(props);
  if (notDrawn) return notDrawn;
  if (fix.step === 'review') return REVIEW;
  if (fix.step === 'waiting') return WAITING;
  if (fix.step === 'failed') return fix.message;
  if (mistake) return `${mistake.reason === 'syntax' ? `Line ${mistake.line}. ` : ''}${mistake.message}`;
  if (saved === false) return NOT_SAVED;
  return drawing.picture?.notes.join(' ') ?? '';
}
