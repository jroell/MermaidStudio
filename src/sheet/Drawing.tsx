import { memo, useEffect, useMemo, useRef, type MouseEvent } from 'react';

import styles from './Drawing.module.css';

type Props = {
  svg: string;
  cursorShapes: readonly string[];
  onPick: (shape: string, byMouse: boolean) => void;
};

/** The picture itself. Moving and zooming the sheet does not touch it. */
export const Drawing = memo(function Drawing({ svg, cursorShapes, onPick }: Props) {
  const root = useRef<HTMLElement>(null);
  const markup = useMemo(() => ({ __html: readable(svg) }), [svg]);

  useEffect(() => {
    const find = (shape: string) => root.current!.querySelectorAll(`[data-ast="${CSS.escape(shape)}"]`);
    // The innermost shape that is drawn. An arrow's text, for one, has no shape of its own.
    const elements = cursorShapes.map(find).find((found) => found.length > 0) ?? [];
    for (const element of elements) element.classList.add(styles.atCursor!);
    return () => {
      for (const element of elements) element.classList.remove(styles.atCursor!);
    };
    // Runs for new markup too, because its elements have lost the class.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [cursorShapes, markup]);

  const pick = (event: MouseEvent) => {
    const target = event.target as Element;
    // Links work in the saved file. Here one would take the visitor away from their work.
    if (target.closest('a')) event.preventDefault();
    const shape = target.closest('[data-ast]')?.getAttribute('data-ast');
    if (shape) onPick(shape, (event.nativeEvent as globalThis.PointerEvent).pointerType !== 'touch');
  };

  return (
    // Clicking is a shortcut into the text, which the keyboard reaches directly.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <figure
      ref={root}
      aria-label="Picture of your diagram"
      className={styles.drawing}
      onClick={pick}
      dangerouslySetInnerHTML={markup}
    />
  );
});

/** Mermaid marks the svg as one image, which hides its text from a screen reader. */
function readable(svg: string): string {
  return svg.replace(/^<svg\b[^>]*>/, (root) => root.replace(/\s(?:role|aria-roledescription)="[^"]*"/g, ''));
}
