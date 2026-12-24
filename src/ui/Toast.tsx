import { useCallback, useEffect, useState } from 'react';

import { Button } from './Button';
import styles from './Toast.module.css';

export type Notice = { text: string; action?: { label: string; run: () => void } };
export type Notify = (notice: Notice) => void;

const SHOWN_MS = 5000;
const SHOWN_WITH_ACTION_MS = 9000;

/** One short notice at a time. A new one replaces the last. */
export function useToast() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const close = useCallback(() => setNotice(null), []);
  // A copy, so that the same notice twice starts its time again.
  const notify: Notify = useCallback((next) => setNotice({ ...next }), []);
  return { notice, notify, close };
}

export function Toast({ notice, onClose }: { notice: Notice | null; onClose: () => void }) {
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!notice || held) return;
    const timer = setTimeout(onClose, notice.action ? SHOWN_WITH_ACTION_MS : SHOWN_MS);
    return () => clearTimeout(timer);
  }, [notice, held, onClose]);

  return (
    // The region is always on the page, because a screen reader only follows one it already knows.
    <div className={styles.region} aria-live="polite">
      {notice && (
        // Time stops while a visitor reads it or reaches for its button.
        <div
          className={styles.toast}
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
        >
          <p>{notice.text}</p>
          {notice.action && (
            <Button
              look="outlined"
              onClick={() => {
                setHeld(false);
                onClose();
                notice.action!.run();
              }}
            >
              {notice.action.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
