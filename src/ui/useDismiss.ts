import { useEffect, useEffectEvent, type RefObject } from 'react';

/**
 * Closes a menu or panel on a press outside it, on Escape, and when focus moves out of it.
 * `within` holds both the panel and the button that opens it, and gets focus back on Escape.
 */
export function useDismiss(open: boolean, within: RefObject<HTMLElement | null>, onClose: () => void): void {
  const close = useEffectEvent(onClose);

  useEffect(() => {
    if (!open) return;
    const listening = new AbortController();
    const { signal } = listening;
    const outside = (event: Event) => {
      if (event.target instanceof Node && !within.current!.contains(event.target)) close();
    };
    addEventListener('pointerdown', outside, { signal, capture: true });
    addEventListener('focusin', outside, { signal });
    addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        close();
        within.current!.querySelector<HTMLElement>('[aria-expanded]')?.focus();
      },
      { signal },
    );
    return () => listening.abort();
  }, [open, within]);
}
