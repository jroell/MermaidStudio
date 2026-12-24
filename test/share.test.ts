import { describe, expect, it } from 'vitest';

import type { Diagram } from '../src/diagram';
import { EXAMPLES } from '../src/picture/examples';
import { draw } from '../src/picture/render';
import { readShareHash, shareHash } from '../src/share/codec';
import { activeContent } from './svg';

const DIAGRAM: Diagram = { code: 'flowchart LR\n  A --> B', style: 'blueprint', background: 'none', margin: 'l' };

/** A link made by hand, for payloads the app itself would never write. */
async function handMade(json: string): Promise<string> {
  const packed = new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return `#d=${Buffer.from(await new Response(packed).arrayBuffer()).toString('base64url')}`;
}

async function opened(hash: string): Promise<Diagram> {
  const link = await readShareHash(hash);
  if (link.kind !== 'diagram') throw new Error(`expected a diagram, got ${link.kind}`);
  return link.diagram;
}

describe('a share link', () => {
  it.each(EXAMPLES)('opens the $name example as it was sent', async ({ code }) => {
    const hash = await shareHash({ ...DIAGRAM, code });

    expect(hash).toMatch(/^#d=[\w-]+$/);
    expect(hash.length).toBeLessThan(600);
    expect(await opened(hash)).toEqual({ ...DIAGRAM, code });
  });

  it('keeps text in any language', async () => {
    const code = 'flowchart LR\n  A["Zażółć gęślą"] --> B["図を描く 🚀"]\n  B --> C["مرحبا"]';

    expect((await opened(await shareHash({ ...DIAGRAM, code }))).code).toBe(code);
  });

  it('written earlier still opens, so old links keep working', async () => {
    // {"v":1,"code":"flowchart LR\n  A --> B","style":"riso","background":"white","margin":"s"}
    const hash =
      '#d=FcqxCoAgFAXQX3ncWYdWh6DmpuYWU1PJFNSSiP49OvN5cEF0DCppA4EtpKaczJWmeYlEA3He0wiGUu_wj-xLAsMq1W5zOqOGQHO-GjAcMlsfIVDwfg';

    expect(await opened(hash)).toEqual({
      code: 'flowchart LR\n  A --> B',
      style: 'riso',
      background: 'white',
      margin: 's',
    });
  });

  it('is not mistaken for an ordinary address', async () => {
    expect(await readShareHash('')).toEqual({ kind: 'none' });
    expect(await readShareHash('#help')).toEqual({ kind: 'none' });
  });

  it.each([1, 10, 40])('with %i characters cut off the end is reported as damaged', async (missing) => {
    const hash = await shareHash(DIAGRAM);

    expect(await readShareHash(hash.slice(0, -missing))).toEqual({ kind: 'damaged' });
  });

  it.each([
    ['a later version', { v: 2 }],
    ['no version', { v: undefined }],
    ['code that is not text', { code: 7 }],
    ['an unknown background', { background: 'red' }],
    ['an unknown margin', { margin: 'xl' }],
  ])('with %s is reported as damaged', async (_what, change) => {
    const hash = await handMade(JSON.stringify({ v: 1, ...DIAGRAM, ...change }));

    expect(await readShareHash(hash)).toEqual({ kind: 'damaged' });
  });

  it('naming a style this version lacks opens in Studio', async () => {
    const hash = await handMade(JSON.stringify({ v: 1, ...DIAGRAM, style: 'neon' }));

    expect((await opened(hash)).style).toBe('studio');
  });

  it('that unpacks to more than 200 KB is refused', async () => {
    const hash = await handMade(JSON.stringify({ v: 1, ...DIAGRAM, code: 'a'.repeat(300_000) }));

    // Small on the wire, so only the unpacked size can stop it.
    expect(hash.length).toBeLessThan(1000);
    expect(await readShareHash(hash)).toEqual({ kind: 'damaged' });
  });

  it.each([
    ['a javascript link', 'flowchart LR\n  A --> B\n  click A href "javascript:alert(document.cookie)"'],
    ['an event handler', 'flowchart LR\n  A["<img src=x onerror=alert(1)>"] --> B\n  click B call alert(1)'],
    ['raw HTML', 'flowchart LR\n  A["<iframe src=https://evil.example></iframe><script>alert(1)</script>"] --> B'],
  ])('carrying %s does nothing when it is opened and drawn', async (_what, code) => {
    const shared = await opened(await shareHash({ ...DIAGRAM, code }));

    const result = await draw(shared.code, shared.style);

    if (!result.ok) throw new Error(JSON.stringify(result));
    expect(activeContent(result.svg)).toEqual([]);
  });
});
