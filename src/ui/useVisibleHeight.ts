import { useEffect } from 'react';

// Toolbars that slide away cover less than this. A keyboard covers more.
const KEYBOARD_MIN = 120;

/**
 * iOS lays its keyboard over the page instead of resizing it. While it is open this gives the app
 * the height that is left, as `--app-height`. Other browsers resize the page themselves.
 */
export function useVisibleHeight(): void {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const follow = () => {
      const { style } = document.documentElement;
      // Zooming in on the page changes the same numbers.
      if (viewport.scale === 1 && innerHeight - viewport.height > KEYBOARD_MIN) {
        style.setProperty('--app-height', `${viewport.height}px`);
        scrollTo(0, 0);
      } else {
        style.removeProperty('--app-height');
      }
    };
    viewport.addEventListener('resize', follow);
    return () => viewport.removeEventListener('resize', follow);
  }, []);
}
