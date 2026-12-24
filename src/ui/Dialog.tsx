import { useEffect, useRef, type ReactNode } from 'react';

import { Button } from './Button';
import styles from './Dialog.module.css';
import { CloseIcon } from './icons';

type Props = { title: string; className: string; onClose: () => void; children: ReactNode };

/**
 * A modal window for as long as it is on the page. A submit button inside it closes it. Every way out goes through
 * the browser's own close, which gives the focus back to the button that opened the window.
 */
export function Dialog({ title, className, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => dialog.current!.showModal(), []);

  return (
    // A press on the backdrop lands on the dialog itself, whose contents cover all of its box.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={dialog}
      className={`${styles.dialog} ${className}`}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
    >
      <form method="dialog" className={styles.contents}>
        <header className={styles.header}>
          <h2>{title}</h2>
          <Button icon type="submit" aria-label="Close">
            <CloseIcon />
          </Button>
        </header>
        {children}
      </form>
    </dialog>
  );
}
