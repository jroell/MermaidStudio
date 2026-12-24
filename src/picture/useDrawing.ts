import { useEffect, useRef, useState } from 'react';

import type { Picture, Problem } from './render';
import type { StyleId } from './styles';

const TYPING_DELAY_MS = 180;
const SLOW_MS = 400;

/** Mermaid is large, so it loads apart from the page. */
export const loadRenderer = () => import('./render');

export type Drawing = {
  /** The last picture that could be drawn. It is older than the text while there is a problem. */
  picture: Picture | null;
  /** What is wrong with the text as it is now. */
  problem: Problem | null;
  /**
   * `failed` means the drawing code did not load or broke, which is not the text's fault. `stuck`
   * means a retry failed as well. Safari never asks again for a module whose import did not load,
   * so there only a new page helps.
   */
  state: 'settled' | 'slow' | 'failed' | 'stuck';
  retry: () => void;
};

/**
 * Keeps a picture of the text. Typing is drawn after a short pause. A new style or a new `scene`,
 * which counts the diagrams loaded in place of the text, is drawn at once.
 */
export function useDrawing(code: string, style: StyleId, scene: number): Drawing {
  const [picture, setPicture] = useState<Picture | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [state, setState] = useState<Drawing['state']>('settled');
  const [attempt, setAttempt] = useState(0);
  const lastRequest = useRef('');
  const lastPicture = useRef<Picture | null>(null);
  const settledAttempt = useRef(0);

  useEffect(() => {
    let wanted = true;
    const request = `${style} ${scene} ${attempt}`;
    const typing = lastRequest.current === request;
    lastRequest.current = request;

    const show = (next: Picture | null) => {
      lastPicture.current = next;
      setPicture(next);
    };

    const redraw = async () => {
      const slow = setTimeout(() => wanted && setState('slow'), SLOW_MS);
      try {
        const { draw } = await loadRenderer();
        const result = await draw(code, style);
        // A new style still applies to the last picture that worked while the text is broken.
        const old = lastPicture.current;
        const restyled = !result.ok && old && old.style !== style ? await draw(old.code, style) : null;
        if (!wanted) return;
        if (result.ok) show(result);
        else if (result.reason === 'empty') show(null);
        else if (restyled?.ok) show(restyled);
        setProblem(result.ok ? null : result);
        setState('settled');
        settledAttempt.current = attempt;
      } catch (error) {
        console.error('The diagram could not be drawn', error);
        if (wanted) setState(attempt > settledAttempt.current ? 'stuck' : 'failed');
      } finally {
        clearTimeout(slow);
      }
    };

    const timer = setTimeout(redraw, typing ? TYPING_DELAY_MS : 0);
    return () => {
      wanted = false;
      clearTimeout(timer);
    };
  }, [code, style, scene, attempt]);

  const retry = () => {
    setState('slow');
    setAttempt((n) => n + 1);
  };
  return { picture, problem, state, retry };
}
