import { Fragment } from 'react';

import styles from './StatusStrip.module.css';

/** Mermaid puts the text it talks about in backticks. */
export function Message({ text }: { text: string }) {
  return text.split(/`([^`]+)`/).map((part, i) =>
    i % 2 ? (
      <code key={i} className={styles.code}>
        {part}
      </code>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}
