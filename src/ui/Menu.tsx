import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

import { Button } from './Button';
import styles from './Menu.module.css';
import { useDismiss } from './useDismiss';

export type MenuItem = {
  label: string;
  hint: string;
  run: () => void;
  /** Draws a line above this item. */
  starts?: boolean;
};

type Props = {
  /** Names the button, which holds only an icon. */
  label: string;
  icon: ReactNode;
  className: string;
  disabled: boolean;
  items: readonly MenuItem[];
};

const MOVES: Record<string, (at: number, count: number) => number> = {
  ArrowDown: (at, count) => (at + 1) % count,
  ArrowUp: (at, count) => (at - 1 + count) % count,
  Home: () => 0,
  End: (_, count) => count - 1,
};

/** A menu that opens upwards from a button. */
export function Menu({ label, icon, className, disabled, items }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useDismiss(open, root, () => setOpen(false));

  const buttons = () => [...list.current!.querySelectorAll('button')];
  useEffect(() => {
    if (open) list.current!.querySelector('button')!.focus();
  }, [open]);

  const steer = (event: KeyboardEvent) => {
    const move = MOVES[event.key];
    if (move) {
      const all = buttons();
      event.preventDefault();
      all[move(all.indexOf(document.activeElement as HTMLButtonElement), all.length)]!.focus();
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={root} className={styles.menu}>
      <Button
        look="filled"
        icon
        className={className}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((wasOpen) => !wasOpen)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          event.preventDefault();
          setOpen(true);
        }}
      >
        {icon}
      </Button>
      {open && (
        <div ref={list} role="menu" aria-label={label} tabIndex={-1} className={styles.list} onKeyDown={steer}>
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={item.starts ? styles.starts : undefined}
              onClick={() => {
                setOpen(false);
                root.current!.querySelector('button')!.focus();
                item.run();
              }}
            >
              {item.label}
              <span>{item.hint}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
