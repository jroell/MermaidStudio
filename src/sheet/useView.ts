import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';

import { fitView, keepInReach, type Size, type View } from './view';

/**
 * Where the sheet lies. It keeps fitting the sheet to the mat until the visitor moves it, and
 * starts fitting again when `refitKey` changes.
 */
export function useView(mat: RefObject<HTMLElement | null>, sheet: Size, refitKey: string) {
  const [view, setView] = useState<View | null>(null);
  const [matSize, setMatSize] = useState<Size>({ width: 0, height: 0 });
  const moved = useRef(false);
  const fittedKey = useRef(refitKey);
  const { width, height } = sheet;

  const fit = useCallback(() => {
    moved.current = false;
    const element = mat.current!;
    const css = getComputedStyle(element);
    const pixels = (name: string) => parseFloat(css.getPropertyValue(name));
    const size = { width: element.clientWidth, height: element.clientHeight };
    setView(fitView({ width, height }, size, pixels('--ruler'), pixels('--clear')));
  }, [mat, width, height]);

  const change = useCallback(
    (next: (view: View) => View) => {
      moved.current = true;
      const size = { width: mat.current!.clientWidth, height: mat.current!.clientHeight };
      setView((current) => current && keepInReach(next(current), { width, height }, size));
    },
    [mat, width, height],
  );

  useLayoutEffect(() => {
    if (fittedKey.current !== refitKey) moved.current = false;
    fittedKey.current = refitKey;
    if (!moved.current) fit();
  }, [fit, refitKey]);

  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => {
      setMatSize({ width: mat.current!.clientWidth, height: mat.current!.clientHeight });
      if (moved.current) change((current) => current);
      else fit();
    });
    observer.observe(mat.current!);
    return () => observer.disconnect();
  }, [mat, fit, change]);

  return { view, matSize, fit, change };
}
