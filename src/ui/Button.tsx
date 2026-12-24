import type { ComponentProps } from 'react';

import styles from './Button.module.css';

type Props = ComponentProps<'button'> & {
  look?: 'quiet' | 'outlined' | 'filled';
  /** A square button that holds only an icon. Give it an `aria-label`. */
  icon?: boolean;
};

export function Button({ look = 'quiet', icon = false, className = '', ...props }: Props) {
  return (
    <button
      type="button"
      className={`${styles.button} ${styles[look]} ${icon ? styles.icon : ''} ${className}`}
      {...props}
    />
  );
}
