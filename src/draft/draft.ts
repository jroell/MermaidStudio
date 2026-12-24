import { readDiagram, type Diagram } from '../diagram';
import { FLOWCHART } from '../picture/examples';
import { readShareHash } from '../share/codec';

const KEY = 'mermaid-studio.draft.v1';
const PREVIOUS_KEY = `${KEY}.previous`;
const SAVE_DELAY_MS = 400;

export const FIRST_DIAGRAM: Diagram = { code: FLOWCHART.code, style: 'studio', background: 'style', margin: 'm' };

/** `shared` marks a draft that arrived in a link and whose text the visitor has not changed. */
type Stored = { diagram: Diagram; shared: boolean };

export type Opened = {
  diagram: Diagram;
  /** The link could not be read, so the visitor's own draft is shown instead. */
  damagedLink: boolean;
  /** The visitor's own draft, set aside by a shared diagram and offered until `forgetPrevious`. */
  previous: Diagram | null;
};

// Storage can be blocked or full, and then even reading it throws.
function read(key: string): Stored | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    const diagram = readDiagram(value);
    return diagram && { diagram, shared: (value as { shared?: unknown }).shared === true };
  } catch {
    return null;
  }
}

function write(key: string, { diagram, shared }: Stored): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(shared ? { ...diagram, shared } : diagram));
    return true;
  } catch {
    return false;
  }
}

function loadPrevious(): Diagram | null {
  return read(PREVIOUS_KEY)?.diagram ?? null;
}

/** Stops offering the draft that a shared diagram set aside. */
export function forgetPrevious(): void {
  try {
    localStorage.removeItem(PREVIOUS_KEY);
  } catch {
    // Nothing was stored, so there is nothing to forget.
  }
}

export function loadDraft(): Diagram {
  return read(KEY)?.diagram ?? FIRST_DIAGRAM;
}

/** False when the browser would not store it. */
export function saveDraft(diagram: Diagram): boolean {
  const stored = read(KEY);
  // A new style on someone else's text does not make it the visitor's work.
  const shared = stored !== null && stored.shared && stored.diagram.code === diagram.code;
  return write(KEY, { diagram, shared });
}

/** Saves 400 ms after the last change. Call `flush` when the page is being left. */
export function draftSaver(report: (saved: boolean) => void) {
  let pending: Diagram | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    clearTimeout(timer);
    if (pending) report(saveDraft(pending));
    pending = undefined;
  };
  const change = (diagram: Diagram) => {
    clearTimeout(timer);
    pending = diagram;
    timer = setTimeout(flush, SAVE_DELAY_MS);
  };
  return { change, flush };
}

/**
 * What to show when the page opens: the diagram in the link if there is one, else the draft.
 * A shared diagram becomes the draft and leaves the address bar, so a reload keeps any edits.
 */
export async function openDiagram(
  page: Pick<Location, 'hash' | 'pathname' | 'search'>,
  replaceAddress: (address: string) => void,
): Promise<Opened> {
  const link = await readShareHash(page.hash);
  if (link.kind !== 'diagram') {
    return { diagram: loadDraft(), damagedLink: link.kind === 'damaged', previous: loadPrevious() };
  }

  const current = read(KEY);
  const ownWork = current !== null && !current.shared && current.diagram.code !== link.diagram.code;
  // The draft is replaced only once the visitor's own is safe. Otherwise the link stays, for a reload.
  if (!ownWork || write(PREVIOUS_KEY, current)) {
    if (write(KEY, { diagram: link.diagram, shared: true })) replaceAddress(page.pathname + page.search);
  }
  return { diagram: link.diagram, damagedLink: false, previous: loadPrevious() };
}
