import type { Diagram } from '../diagram';
import type { Picture } from '../picture/render';
import { fileSize } from '../save/file';
import { pngSize } from '../save/png';
import type { useSave } from '../save/useSave';
import { Button } from '../ui/Button';
import { ChevronIcon } from '../ui/icons';
import { Menu, type MenuItem } from '../ui/Menu';
import styles from './SaveMenu.module.css';

type Props = {
  diagram: Diagram;
  picture: Picture | null;
  save: ReturnType<typeof useSave>;
  /** There is nothing to save, as opposed to a picture that is still on its way. */
  nothing: boolean;
};

const SCALES = [1, 2, 4] as const;

/** The main button saves a PNG. The arrow beside it holds every other way to take the picture away. */
export function SaveMenu({ diagram, picture, save, nothing }: Props) {
  const at1x = picture && fileSize(picture, diagram.margin);

  const png = (scale: 1 | 2 | 4): MenuItem => {
    const size = at1x && pngSize(at1x.width, at1x.height, scale);
    return {
      label: `PNG ${scale}x`,
      hint: size ? `${size.width} × ${size.height} px` : '',
      run: () => save.savePng(scale),
    };
  };
  const items: MenuItem[] = [
    ...SCALES.map(png),
    { label: 'SVG', hint: 'sharp at any size', run: save.saveSvg },
    { label: 'Copy image', hint: 'at 2x', run: save.copyImage, starts: true },
    { label: 'Copy as Markdown', hint: 'for GitHub or Notion', run: save.copyMarkdown },
  ];

  return (
    <div className={styles.split}>
      <Button look="filled" className={styles.main} disabled={nothing} onClick={() => save.savePng(2)}>
        Download PNG
      </Button>
      <Menu
        label="More ways to save"
        icon={<ChevronIcon />}
        className={styles.more!}
        disabled={nothing}
        items={items}
      />
    </div>
  );
}
