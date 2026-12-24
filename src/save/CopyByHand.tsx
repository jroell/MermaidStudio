import { Dialog } from '../ui/Dialog';
import styles from './CopyByHand.module.css';

const KEY = /Mac|iPhone|iPad/.test(navigator.userAgent) ? 'Cmd' : 'Ctrl';

/** Shown when the browser refuses the clipboard. */
export function CopyByHand({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <Dialog title="Copy this" className={styles.dialog!} onClose={onClose}>
      <div className={styles.body}>
        <p>This browser does not let a page copy for you. Press {KEY}+C to copy.</p>
        <textarea
          readOnly
          rows={4}
          value={text}
          aria-label="Text to copy"
          ref={(field) => field?.select()}
          onFocus={(event) => event.target.select()}
        />
      </div>
    </Dialog>
  );
}
