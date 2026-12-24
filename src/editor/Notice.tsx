import { Button } from '../ui/Button';
import { CloseIcon } from '../ui/icons';
import styles from './Notice.module.css';

type Props = {
  text: string;
  action?: { label: string; run: () => void };
  onDismiss: () => void;
};

/** A message that waits for an answer, between the text and the status strip. */
export function Notice({ text, action, onDismiss }: Props) {
  return (
    <div className={styles.notice}>
      <p>{text}</p>
      {action && (
        <Button look="outlined" onClick={action.run}>
          {action.label}
        </Button>
      )}
      <Button icon aria-label="Dismiss" onClick={onDismiss}>
        <CloseIcon />
      </Button>
    </div>
  );
}
