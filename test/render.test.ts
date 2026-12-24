import { describe, expect, it } from 'vitest';

import { EXAMPLES } from '../src/picture/examples';
import { draw, type Picture } from '../src/picture/render';
import { STYLE_IDS, STYLES } from '../src/picture/styles';
import { themeVariables } from '../src/picture/theme';
import { activeContent } from './svg';

async function picture(code: string): Promise<Picture> {
  const result = await draw(code, 'studio');
  if (!result.ok) throw new Error(`expected a picture, got ${JSON.stringify(result)}`);
  return result;
}

describe('the pictures', () => {
  it('draw every example in every style without notes, web-page boxes or CSS a file cannot hold', async () => {
    const problems: string[] = [];
    for (const styleId of STYLE_IDS) {
      for (const example of EXAMPLES) {
        const result = await draw(example.code, styleId);
        const name = `${example.id} in ${styleId}`;
        if (!result.ok) {
          problems.push(`${name}: ${JSON.stringify(result)}`);
          continue;
        }
        if (result.notes.length) problems.push(`${name}: ${result.notes.join(' ')}`);
        if (!(result.width > 16 && result.height > 16)) problems.push(`${name}: empty picture`);
        const unfit = result.svg.match(/foreignObject|var\(|color-mix/);
        if (unfit) problems.push(`${name}: contains ${unfit[0]}`);
        problems.push(...activeContent(result.svg).map((found) => `${name}: ${found}`));
      }
    }
    expect(problems).toEqual([]);
  }, 60_000);

  it('come back with no fixed size, so the page and the saved file can set their own', async () => {
    const { svg, width, height } = await picture('flowchart LR\n  A --> B');

    expect(svg.match(/^<svg[^>]*>/)?.[0]).toContain('viewBox=');
    expect(svg.match(/^<svg[^>]*>/)?.[0]).not.toMatch(/\s(width|height|style)=/);
    expect(width).toBeGreaterThan(height);
  });
});

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const v = parseInt(hex.slice(start, start + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** WCAG contrast ratio between two #RRGGBB colors. */
function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].toSorted((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

describe('the six styles', () => {
  it.each(STYLE_IDS)('keep text on every fill at a contrast of at least 4.5 in %s', (styleId) => {
    const theme = themeVariables(STYLES[styleId]);
    const color = (name: string) => String(theme[name]);
    const list = (name: string) => theme[name] as string[];
    const each = (count: number, text: string, fill: (i: number) => string): [string, string, string][] =>
      Array.from({ length: count }, (_, i) => [fill(i), color(text), fill(i)]);
    const pairs: [name: string, text: string, fill: string][] = [
      ...[
        ['textColor', 'background'],
        ['textColor', 'rowBkg'],
        ['textColor', 'rowAltBkg'],
        ['primaryTextColor', 'primaryColor'],
        ['secondaryTextColor', 'secondaryColor'],
        ['tertiaryTextColor', 'tertiaryColor'],
        ['titleColor', 'clusterBkg'],
        ['noteTextColor', 'noteBkgColor'],
        ['labelTextColor', 'labelBoxBkgColor'],
        ['taskTextColor', 'taskBkgColor'],
        ['taskTextColor', 'activeTaskBkgColor'],
        ['taskTextColor', 'doneTaskBkgColor'],
        ['critTextColor', 'critBkgColor'],
        ['commitLabelColor', 'commitLabelBackground'],
        ['tagLabelColor', 'tagLabelBackground'],
        ['quadrant1TextFill', 'quadrant1Fill'],
        ['quadrant2TextFill', 'quadrant2Fill'],
        ['quadrant3TextFill', 'quadrant3Fill'],
        ['quadrant4TextFill', 'quadrant4Fill'],
      ].map(([text, fill]): [string, string, string] => [`${text} on ${fill}`, color(text!), color(fill!)]),
      ...each(12, 'textColor', (i) => list('cScale')[i]!),
      ...each(12, 'pieSectionTextColor', (i) => color(`pie${i + 1}`)),
      ...each(12, 'textColor', (i) => color(`timelineSlotFill${i}`)),
      ...each(11, 'textColor', (i) => color(`mindmapSectionFill${i + 1}`)),
      ...list('git').map((fill, i): [string, string, string] => [`branch ${i}`, list('gitBranchLabel')[i]!, fill]),
    ];

    const unreadable = pairs
      .filter(([, text, fill]) => !(contrast(text, fill) >= 4.5))
      .map(([name, text, fill]) => `${name}: ${text} on ${fill} is ${contrast(text, fill).toFixed(2)}`);

    expect(unreadable).toEqual([]);
  });
});

describe('the timeline boxes, which Mermaid recolors itself in dark styles', () => {
  it.each(STYLE_IDS)('keep their labels at a contrast of at least 4.5 in %s', async (styleId) => {
    const timeline = EXAMPLES.find((example) => example.id === 'timeline')!;
    const result = await draw(timeline.code, styleId);
    if (!result.ok) throw new Error(JSON.stringify(result));

    const boxes = [
      ...result.svg.matchAll(/class="node-bkg" [^>]*?fill="(#\w{6})"(?:(?!<\/g>)[\s\S])*?<text [^>]*?fill="(#\w{6})"/g),
    ];

    expect(boxes.length).toBeGreaterThanOrEqual(12);
    const unreadable = boxes.flatMap(([, fill = '', text = '']) =>
      contrast(text, fill) >= 4.5 ? [] : [`${text} on ${fill} is ${contrast(text, fill).toFixed(2)}`],
    );
    expect(unreadable).toEqual([]);
  });
});

describe('a diagram from a stranger', () => {
  it('has a javascript link removed and keeps an ordinary one', async () => {
    const { svg } = await picture(
      'flowchart LR\n  A --> B\n  click A href "javascript:alert(1)"\n  click B "https://example.com/ok"',
    );

    expect(svg).not.toMatch(/javascript:/i);
    expect(svg).toContain('href="https://example.com/ok"');
    expect(activeContent(svg)).toEqual([]);
  });

  it.each([
    ['a click callback', 'flowchart LR\n  A --> B\n  click A call alert(1)\n  click B callback'],
    ['raw HTML in a label', 'flowchart LR\n  A["<img src=x onerror=alert(1)>"] --> B["<script>alert(2)</script>"]'],
    ['raw HTML in a message', 'sequenceDiagram\n  A->>B: <iframe src="https://evil.example"></iframe>'],
    [
      'a script link in a sequence',
      'sequenceDiagram\n  participant A\n  link A: Menu @ javascript:alert(1)\n  A->>A: x',
    ],
    [
      'a request to turn strict mode off',
      '%%{init: {"securityLevel": "loose"}}%%\nflowchart LR\n  A["<img src=x onerror=alert(1)>"] --> B\n  click A href "javascript:alert(1)"',
    ],
  ])('does nothing with %s', async (_what, code) => {
    const { svg } = await picture(code);

    expect(activeContent(svg)).toEqual([]);
  });

  it('cannot load a stylesheet or a background from another site', async () => {
    const { svg } = await picture(
      '%%{init: {"themeCSS": "@import url(https://evil.example/a.css); * { background: url(https://evil.example/b.png) }", "themeVariables": {"mainBkg": "url(https://evil.example/c.png)"}}}%%\nflowchart LR\n  A --> B',
    );

    expect(svg).not.toContain('evil.example');
  });

  it.each([
    ['on another site', 'https://evil.example/x.png'],
    ['at a relative address', '/api/generate'],
  ])('has a picture %s removed and says so', async (_where, address) => {
    const result = await picture(`flowchart LR\n  A@{ img: "${address}", label: "x", w: 60, h: 60 } --> B`);

    expect(result.svg).not.toContain('<image');
    expect(result.svg).not.toContain(address);
    expect(result.notes).toEqual(['Pictures from other sites are left out.']);
  });

  it('keeps a picture that travels inside the diagram', async () => {
    const data = 'data:image/png;base64,iVBORw0KGgo=';

    const result = await picture(`flowchart LR\n  A@{ img: "${data}", label: "x" } --> B`);

    expect(result.svg).toContain(`href="${data}"`);
    expect(result.notes).toEqual([]);
  });
});

describe('what the visitor is told', () => {
  it('reports a missing bracket on its line in plain words, at the spot in the text', async () => {
    const code = 'flowchart TD\n    A[Start] --> B{Missing Bracket\n    B --> C[End]';

    const result = await draw(code, 'studio');

    expect(result).toMatchObject({ ok: false, reason: 'syntax', line: 2 });
    if (result.ok || result.reason !== 'syntax') return;
    expect(result.message).toContain('Add `}` to close it.');
    expect(code.slice(result.from, result.to)).toBe('{');
  });

  it('asks for a diagram type when the first line names none', async () => {
    expect(await draw('hello there', 'studio')).toMatchObject({
      reason: 'syntax',
      line: 1,
      message: 'Start with a diagram type, such as flowchart, sequenceDiagram or gantt.',
    });
  });

  it('treats blank text as empty, not as a mistake', async () => {
    expect(await draw('  \n ', 'studio')).toEqual({ ok: false, reason: 'empty' });
  });

  it('refuses more than 50,000 characters and names the limit', async () => {
    const result = await draw(`flowchart LR\n${'%'.repeat(50_000)}`, 'studio');

    expect(result).toMatchObject({ ok: false, reason: 'limit' });
    expect(result).toHaveProperty('message', expect.stringContaining('50,000 characters'));
  });

  it('notes that math and icons are shown as typed', async () => {
    const { notes } = await picture('flowchart LR\n  A["$$x^2$$"] --> B[fa:fa-car Car]');

    expect(notes.toSorted()).toEqual(['Icons are shown as typed.', 'Math is shown as typed.']);
  });

  it.each([
    ['an init line', '%%{init: {"theme": "forest"}}%%\nflowchart LR\n  A --> B'],
    ['front matter', '---\nconfig:\n  theme: dark\n---\npie\n  "a": 1'],
  ])('notes that a theme set by %s overrides the style', async (_how, code) => {
    const { notes } = await picture(code);

    expect(notes).toEqual(['This diagram sets its own theme, so Style has no effect on it.']);
  });
});
