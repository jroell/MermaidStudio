import { Button } from '../ui/Button';
import { MinusIcon, PlusIcon } from '../ui/icons';
import styles from './ZoomControl.module.css';

type Props = { k: number; onZoom: (factor: number) => void; onFit: () => void };

const STEP = 1.25;

export function ZoomControl({ k, onZoom, onFit }: Props) {
  const percent = `${Math.round(k * 100)}%`;
  return (
    <div className={styles.zoom}>
      <Button icon aria-label="Zoom out" onClick={() => onZoom(1 / STEP)}>
        <MinusIcon />
      </Button>
      <Button className={styles.percent} aria-label={`Zoom ${percent}. Fit the picture`} title="Fit" onClick={onFit}>
        {percent}
      </Button>
      <Button icon aria-label="Zoom in" onClick={() => onZoom(STEP)}>
        <PlusIcon />
      </Button>
    </div>
  );
}
