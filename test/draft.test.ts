import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Diagram } from '../src/diagram';
import { draftSaver, FIRST_DIAGRAM, forgetPrevious, loadDraft, openDiagram, saveDraft } from '../src/draft/draft';
import { shareHash } from '../src/share/codec';

const MINE: Diagram = { code: 'flowchart LR\n  Mine --> Work', style: 'ink', background: 'white', margin: 's' };
const THEIRS: Diagram = { code: 'flowchart LR\n  From --> Link', style: 'night', background: 'style', margin: 'l' };

/** The browser's storage, kept in memory for one test. */
function browserStorage(overrides: Partial<Storage> = {}) {
  const items = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
    ...overrides,
  });
  return items;
}

const blocked = () => {
  throw new DOMException('The operation is insecure.', 'SecurityError');
};

async function open(diagram: Diagram | null, address = vi.fn<(address: string) => void>()) {
  const hash = diagram ? await shareHash(diagram) : '';
  return openDiagram({ hash, pathname: '/', search: '' }, address);
}

let items: Map<string, string>;
beforeEach(() => {
  items = browserStorage();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('the draft', () => {
  it('is the example flowchart on a first visit', () => {
    expect(loadDraft()).toEqual(FIRST_DIAGRAM);
  });

  it('keeps the text and its look across a reload', () => {
    expect(saveDraft(MINE)).toBe(true);

    expect(loadDraft()).toEqual(MINE);
  });

  it('keeps text the visitor cleared as cleared', () => {
    saveDraft({ ...MINE, code: '' });

    expect(loadDraft().code).toBe('');
  });

  it.each(['{"code":', 'null', '"text"', '{"code":"a"}'])('that is damaged (%s) gives the example', (stored) => {
    items.set('mermaid-studio.draft.v1', stored);

    expect(loadDraft()).toEqual(FIRST_DIAGRAM);
  });

  it('is written once, 400 ms after the last change', () => {
    vi.useFakeTimers();
    const report = vi.fn<(saved: boolean) => void>();
    const saver = draftSaver(report);

    saver.change({ ...MINE, code: 'first' });
    vi.advanceTimersByTime(399);
    saver.change(MINE);
    vi.advanceTimersByTime(399);
    expect(loadDraft()).toEqual(FIRST_DIAGRAM);
    vi.advanceTimersByTime(1);

    expect(loadDraft()).toEqual(MINE);
    expect(report.mock.calls).toEqual([[true]]);
  });

  it('is written at once when the page is left', () => {
    vi.useFakeTimers();
    const saver = draftSaver(() => {});

    saver.change(MINE);
    saver.flush();

    expect(loadDraft()).toEqual(MINE);
  });

  it.each([
    ['blocked', { getItem: blocked, setItem: blocked }],
    ['full', { setItem: blocked }],
  ])('says it could not save, without failing, when storage is %s', (_why, overrides) => {
    browserStorage(overrides);

    expect(saveDraft(MINE)).toBe(false);
    expect(loadDraft()).toEqual(FIRST_DIAGRAM);
  });
});

describe('opening a shared link', () => {
  it('shows the shared diagram, keeps the visitor draft and clears the address', async () => {
    saveDraft(MINE);
    const address = vi.fn<(address: string) => void>();

    const opened = await open(THEIRS, address);

    expect(opened).toEqual({ diagram: THEIRS, damagedLink: false, previous: MINE });
    expect(address).toHaveBeenCalledWith('/');
    // A reload, now without the link, shows the same diagram.
    expect((await open(null)).diagram).toEqual(THEIRS);
  });

  it('still offers the visitor draft after a reload, until it is opened or dismissed', async () => {
    saveDraft(MINE);
    await open(THEIRS);

    expect(await open(null)).toEqual({ diagram: THEIRS, damagedLink: false, previous: MINE });

    forgetPrevious();
    expect((await open(null)).previous).toBeNull();
  });

  it('offers no earlier draft on a first visit', async () => {
    expect((await open(THEIRS)).previous).toBeNull();
  });

  it('still offers the visitor draft after a second link, even with the first restyled', async () => {
    saveDraft(MINE);
    await open(THEIRS);
    saveDraft({ ...THEIRS, style: 'sketch' });

    const opened = await open({ ...THEIRS, code: 'pie\n  "a": 1' });

    expect(opened.previous).toEqual(MINE);
  });

  it('sets aside an edited shared diagram as the visitor work', async () => {
    await open(THEIRS);
    saveDraft({ ...THEIRS, code: `${THEIRS.code}\n  Link --> Edited` });

    const opened = await open(MINE);

    expect(opened.previous?.code).toContain('Edited');
  });

  it('leaves the link in the address when the browser cannot store it, so a reload still works', async () => {
    browserStorage({ setItem: blocked });
    const address = vi.fn<(address: string) => void>();

    const opened = await open(THEIRS, address);

    expect(opened.diagram).toEqual(THEIRS);
    expect(address).not.toHaveBeenCalled();
  });

  it('that is damaged says so and shows the visitor draft', async () => {
    saveDraft(MINE);
    const address = vi.fn<(address: string) => void>();

    const opened = await openDiagram({ hash: '#d=broken', pathname: '/', search: '' }, address);

    expect(opened).toEqual({ diagram: MINE, damagedLink: true, previous: null });
    expect(address).not.toHaveBeenCalled();
  });
});
