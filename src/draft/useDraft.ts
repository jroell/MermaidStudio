import { useEffect, useState } from 'react';

import type { Diagram } from '../diagram';
import { draftSaver } from './draft';

/**
 * Saves the diagram whenever it changes from the one the page opened with. Returns whether the
 * last save worked, or null before the first one. While `held`, nothing is saved.
 */
export function useDraft(diagram: Diagram, opened: Diagram, held: boolean): boolean | null {
  const [saved, setSaved] = useState<boolean | null>(null);
  const [saver] = useState(() => draftSaver(setSaved));

  useEffect(() => {
    if (diagram !== opened && !held) saver.change(diagram);
  }, [diagram, opened, held, saver]);

  useEffect(() => {
    addEventListener('pagehide', saver.flush);
    return () => removeEventListener('pagehide', saver.flush);
  }, [saver]);

  return saved;
}
