import './tokens.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App';
import { openDiagram } from './draft/draft';
import { loadRenderer } from './picture/useDrawing';

// Mermaid starts loading now instead of after the first render. The hook reports a failure.
loadRenderer().catch(() => {});

async function start() {
  const opened = await openDiagram(location, (address) => history.replaceState(null, '', address));
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App opened={opened} />
    </StrictMode>,
  );
}

// A link pasted into an open tab changes only the fragment. The draft is saved as the page goes away.
addEventListener('hashchange', () => {
  if (location.hash.startsWith('#d=')) location.reload();
});

void start();
