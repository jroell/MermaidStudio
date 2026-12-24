import { useRef, useState, type RefObject } from 'react';

import type { Diagram } from '../diagram';
import type { EditorHandle } from '../editor/Editor';
import type { Problem } from '../picture/render';
import { loadRenderer } from '../picture/useDrawing';
import { FixError, requestFix } from './requestFix';

export type Fix =
  | { step: 'none' }
  | { step: 'waiting' }
  | { step: 'failed'; message: string; retry: boolean }
  /** The editor shows the suggestion and the picture shows its result. Nothing is saved yet. */
  | { step: 'review' };

const NONE: Fix = { step: 'none' };

/** Asks for a repair of broken text, checks that it draws, and lets the visitor decide. */
export function useFix(diagram: Diagram, problem: Problem | null, editor: RefObject<EditorHandle | null>) {
  const [fix, setFix] = useState<Fix>(NONE);
  const request = useRef<AbortController>(null);

  /** Drops whatever is going on. The text stays as it is. */
  const stop = () => {
    request.current?.abort();
    setFix(NONE);
  };

  const suggest = async () => {
    if (problem?.reason !== 'syntax') return;
    request.current?.abort();
    request.current = new AbortController();
    const { signal } = request.current;
    setFix({ step: 'waiting' });
    try {
      const answer = await requestFix(diagram.code, `Line ${problem.line}: ${problem.message}`, signal);
      const { draw } = await loadRenderer();
      const result = await draw(answer, diagram.style);
      if (signal.aborted) return;
      if (!result.ok) {
        throw new FixError('The suggested fix did not work either, so your text was left alone.', true);
      }
      if (await editor.current!.review(answer, signal)) setFix({ step: 'review' });
    } catch (error) {
      if (signal.aborted) return;
      console.error('No fix to show', error);
      const known = error instanceof FixError ? error : new FixError('The fix could not be shown. Try again.', true);
      setFix({ step: 'failed', message: known.message, retry: known.retry });
    }
  };

  const keep = () => {
    editor.current!.keep();
    setFix(NONE);
  };

  // Undoing is an edit like any other, so it ends the review by itself.
  const putBack = () => editor.current!.undo();

  return { fix, suggest, stop, keep, putBack };
}
