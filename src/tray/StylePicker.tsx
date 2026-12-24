import { STYLE_IDS, STYLES, type Style, type StyleId } from '../picture/styles';
import styles from './StylePicker.module.css';

type Props = { value: StyleId; onChange: (style: StyleId) => void };

export function StylePicker({ value, onChange }: Props) {
  return (
    <fieldset className={styles.picker}>
      <legend>Style</legend>
      <div className={styles.tiles}>
        {STYLE_IDS.map((id) => (
          <label key={id}>
            <input type="radio" name="style" checked={id === value} onChange={() => onChange(id)} />
            <Tile style={STYLES[id]} />
            <span>{STYLES[id].name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Two boxes in the style's own colors. One is square and one round, as Mermaid draws them. */
function Tile({ style }: { style: Style }) {
  const [first, second] = style.series;
  return (
    <svg viewBox="0 0 54 36" aria-hidden="true" strokeWidth={style.stroke}>
      <rect width="54" height="36" fill={style.paper} />
      <path d="M22 13h11v11h4" fill="none" stroke={style.line} />
      <rect x="6" y="7" width="16" height="11" fill={first![0]} stroke={first![1]} />
      <rect x="33" y="18" width="16" height="11" rx="5.5" fill={second![0]} stroke={second![1]} />
    </svg>
  );
}
