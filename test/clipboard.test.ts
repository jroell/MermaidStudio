import { expect, it } from 'vitest';

import { markdownBlock } from '../src/save/clipboard';

it('Copy as Markdown gives a mermaid code block', () => {
  expect(markdownBlock('pie\n  "a": 1\n\n')).toBe('```mermaid\npie\n  "a": 1\n```\n');
});

it('Copy as Markdown keeps a diagram with backticks in one block', () => {
  const block = markdownBlock('flowchart LR\n  A["```code```"]');

  expect(block.startsWith('````mermaid\n')).toBe(true);
  expect(block.endsWith('\n````\n')).toBe(true);
});
