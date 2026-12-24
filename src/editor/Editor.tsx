import styles from './Editor.module.css';

type Props = { text: string; onChange: (text: string) => void };

export function Editor({ text, onChange }: Props) {
  return (
    <textarea
      className={styles.editor}
      aria-label="Diagram text"
      spellCheck={false}
      value={text}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
