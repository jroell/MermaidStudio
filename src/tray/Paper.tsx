import { useId, useRef, useState } from 'react';

import type { Background, Diagram, Margin } from '../diagram';
import { STYLES } from '../picture/styles';
import { Button } from '../ui/Button';
import { ChevronIcon } from '../ui/icons';
import { useDismiss } from '../ui/useDismiss';
import { Choice } from './Choice';
import styles from './Paper.module.css';

type Props = { diagram: Diagram; onChange: (change: Partial<Diagram>) => void };

const MARGIN_OPTIONS: readonly { value: Margin; label: string; name: string }[] = [
  { value: 's', label: 'S', name: 'Small, 16 px' },
  { value: 'm', label: 'M', name: 'Medium, 40 px' },
  { value: 'l', label: 'L', name: 'Large, 80 px' },
];

/** Background and margin. They stand in the tray when it is wide enough, else behind a button. */
export function Paper({ diagram, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panel = useId();
  useDismiss(open, root, () => setOpen(false));

  const { dark, name } = STYLES[diagram.style];
  const blocked = dark ? `${name} has pale lines that would vanish on white` : undefined;
  const background: Background = blocked && diagram.background === 'white' ? 'style' : diagram.background;

  return (
    <div ref={root} className={styles.paper}>
      <Button
        look="outlined"
        className={styles.trigger}
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((wasOpen) => !wasOpen)}
      >
        Paper
        <ChevronIcon />
      </Button>
      <div id={panel} className={`${styles.panel} ${open ? styles.open : ''}`}>
        <Choice
          legend="Background"
          value={background}
          options={[
            { value: 'style', label: 'Style', name: `The paper of ${name}` },
            { value: 'white', label: 'White', blocked },
            { value: 'none', label: 'None', name: 'None, see-through' },
          ]}
          onChange={(next) => onChange({ background: next })}
        />
        <Choice
          legend="Margin"
          value={diagram.margin}
          options={MARGIN_OPTIONS}
          onChange={(margin) => onChange({ margin })}
        />
      </div>
    </div>
  );
}
