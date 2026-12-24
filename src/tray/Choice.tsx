import { useId } from 'react';

import styles from './Choice.module.css';

type Option<T extends string> = {
  value: T;
  label: string;
  /** The full name, when the label is short for something. */
  name?: string;
  /** Why this one cannot be chosen now. */
  blocked?: string | undefined;
};

type Props<T extends string> = {
  legend: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
};

/** A few short options side by side. The arrow keys move between them, as in any radio group. */
export function Choice<T extends string>({ legend, value, options, onChange }: Props<T>) {
  const group = useId();
  return (
    <fieldset className={styles.choice}>
      <legend>{legend}</legend>
      <div className={styles.options}>
        {options.map((option) => (
          <label key={option.value} title={option.blocked ?? option.name}>
            <input
              type="radio"
              name={group}
              checked={option.value === value}
              disabled={option.blocked !== undefined}
              aria-label={option.blocked ? `${option.label}. ${option.blocked}` : option.name}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
