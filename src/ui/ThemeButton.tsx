import { useState, useSyncExternalStore } from 'react';

import { Button } from './Button';
import { MoonIcon, SunIcon } from './icons';

type Theme = 'light' | 'dark';

const KEY = 'mermaid-studio.theme';

const systemDark = () => matchMedia('(prefers-color-scheme: dark)');

function watchSystem(changed: () => void) {
  const query = systemDark();
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
}

/** Follows the system until the visitor chooses. public/theme.js applies a stored choice on load. */
export function ThemeButton() {
  const system: Theme = useSyncExternalStore(watchSystem, () => systemDark().matches) ? 'dark' : 'light';
  const [choice, setChoice] = useState(() => document.documentElement.dataset.theme as Theme | undefined);
  const next: Theme = (choice ?? system) === 'dark' ? 'light' : 'dark';

  const choose = () => {
    setChoice(next);
    document.documentElement.dataset.theme = next;
    const { backgroundColor } = getComputedStyle(document.body);
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
      meta.content = backgroundColor;
    }
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // The choice still holds until the page is closed.
    }
  };

  return (
    <Button icon aria-label={`Use ${next} theme`} title={`Use ${next} theme`} onClick={choose}>
      {next === 'dark' ? <MoonIcon /> : <SunIcon />}
    </Button>
  );
}
