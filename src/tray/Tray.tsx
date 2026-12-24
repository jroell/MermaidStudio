import type { Diagram } from '../diagram';
import type { Picture } from '../picture/render';
import type { useSave } from '../save/useSave';
import { Button } from '../ui/Button';
import { Paper } from './Paper';
import { SaveMenu } from './SaveMenu';
import { StylePicker } from './StylePicker';
import styles from './Tray.module.css';

type Props = {
  diagram: Diagram;
  onChange: (change: Partial<Diagram>) => void;
  picture: Picture | null;
  save: ReturnType<typeof useSave>;
  nothing: boolean;
};

/** How the picture looks, on the left, and how it leaves, on the right. */
export function Tray({ diagram, onChange, picture, save, nothing }: Props) {
  return (
    <div className={styles.tray}>
      <div className={styles.row}>
        <StylePicker value={diagram.style} onChange={(style) => onChange({ style })} />
        <Paper diagram={diagram} onChange={onChange} />
        <div className={styles.out}>
          <Button look="outlined" disabled={!diagram.code.trim()} onClick={save.shareLink}>
            Share
          </Button>
          <SaveMenu diagram={diagram} picture={picture} save={save} nothing={nothing} />
        </div>
      </div>
    </div>
  );
}
