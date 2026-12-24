import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { bracketMatching, HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { lintGutter, type Diagnostic } from '@codemirror/lint';
import type { Extension } from '@codemirror/state';
import { drawSelection, EditorView, highlightActiveLine, keymap, lineNumbers, placeholder } from '@codemirror/view';
import { tags } from '@lezer/highlight';

import type { Problem } from '../picture/render';
import { hangingIndent } from './hangingIndent';

const colors = HighlightStyle.define([
  {
    tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword, tags.modifier, tags.typeName],
    color: 'var(--code-keyword)',
    fontWeight: '600',
  },
  { tag: [tags.string, tags.content], color: 'var(--code-label)' },
  {
    tag: [tags.operator, tags.punctuation, tags.bracket, tags.arithmeticOperator],
    color: 'var(--code-mark)',
  },
  { tag: tags.comment, color: 'var(--code-comment)', fontStyle: 'italic' },
]);

const theme = EditorView.theme({
  '&': { height: '100%', color: 'var(--ink)', fontSize: 'var(--editor-size)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': {
    fontFamily: 'var(--mono)',
    // An arrow glyph in place of "-->" would hide what was typed.
    fontVariantLigatures: 'none',
    fontWeight: '400',
    lineHeight: '1.65',
  },
  '.cm-content': { padding: '10px 0', caretColor: 'var(--ink)' },
  '.cm-line': { padding: '0 14px 0 6px' },
  '.cm-placeholder': { color: 'var(--muted)' },
  '.cm-cursor': { borderLeftColor: 'var(--ink)', borderLeftWidth: '2px' },
  '.cm-gutters': { border: 'none', background: 'none', color: 'var(--code-comment)' },
  '.cm-lineNumbers .cm-gutterElement': { minWidth: '30px', padding: '0 2px 0 8px' },
  '.cm-activeLine': { backgroundColor: 'color-mix(in srgb, var(--accent) 7%, transparent)' },
  '&:not(.cm-focused) .cm-activeLine': { backgroundColor: 'transparent' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': {
    background: 'color-mix(in srgb, var(--accent) 24%, transparent)',
  },
  '&.cm-focused .cm-matchingBracket, &.cm-focused .cm-nonmatchingBracket': {
    background: 'color-mix(in srgb, var(--accent) 20%, transparent)',
    borderRadius: '2px',
  },
  '.cm-gutter-lint': { width: '14px' },
  '.cm-gutter-lint .cm-gutterElement': { display: 'grid', placeItems: 'center', padding: '0' },
  '.cm-lint-marker': {
    content: 'none',
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    background: 'var(--danger)',
  },
  '.cm-lintRange-error': {
    backgroundImage: 'none',
    textDecoration: 'underline wavy var(--danger) 1.5px',
    textUnderlineOffset: '4px',
  },
  // A suggested fix. Removed lines are struck out too, so the marks never rely on color alone.
  '.cm-changedLine': { background: 'color-mix(in srgb, var(--added) 14%, transparent) !important' },
  '.cm-changedText': { background: 'color-mix(in srgb, var(--added) 40%, transparent) !important' },
  '.cm-deletedChunk': { padding: '0 14px 0 6px', background: 'color-mix(in srgb, var(--danger) 12%, transparent)' },
  '.cm-deletedChunk .cm-deletedLine': { textDecoration: 'line-through' },
  '.cm-deletedChunk .cm-deletedText': { background: 'color-mix(in srgb, var(--danger) 26%, transparent)' },
  '.cm-changeGutter': { width: '3px' },
  '.cm-changedLineGutter': { background: 'var(--added)' },
  '.cm-deletedLineGutter': { background: 'var(--danger)' },
  '.cm-lintPoint-error::after': { borderBottomColor: 'var(--danger)' },
  '.cm-tooltip': {
    overflow: 'hidden',
    border: '1px solid var(--rule)',
    borderRadius: '8px',
    background: 'var(--panel)',
    color: 'var(--ink)',
    boxShadow: '0 6px 20px -6px rgb(0 0 0 / 0.35)',
  },
  // Named twice to come before CodeMirror's own rules for the list.
  '.cm-tooltip.cm-tooltip-autocomplete > ul': {
    maxHeight: '13em',
    padding: '4px',
    fontFamily: 'var(--mono)',
    fontSize: '0.8125rem',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li': { padding: '6px 8px', borderRadius: '5px' },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
    background: 'var(--accent)',
    color: 'var(--panel)',
  },
  '.cm-completionMatchedText': { textDecoration: 'none', fontWeight: '700' },
  '.cm-completionDetail': { fontFamily: 'var(--sans)', fontStyle: 'normal', opacity: '0.85' },
  '.cm-completionInfo': { maxWidth: '260px', fontFamily: 'var(--sans)', fontSize: '0.8125rem' },
  '.cm-diagnostic': { maxWidth: '320px', padding: '8px 12px', fontFamily: 'var(--sans)', fontSize: '0.8125rem' },
  '.cm-diagnostic-error': { borderLeft: '3px solid var(--danger)' },
});

/** Everything the editor needs at once. Coloring and completion follow in language.ts. */
export function editorSetup(): Extension {
  return [
    lineNumbers(),
    lintGutter(),
    history(),
    drawSelection(),
    highlightActiveLine(),
    bracketMatching(),
    syntaxHighlighting(colors),
    EditorView.lineWrapping,
    hangingIndent,
    placeholder('Write your diagram here'),
    theme,
    // Tab is not bound, so it leaves the editor. Cmd or Ctrl with ] indents.
    keymap.of([...defaultKeymap, ...historyKeymap]),
    EditorView.contentAttributes.of({ 'aria-label': 'Diagram text' }),
  ];
}

/** The mark for a problem's place in the text. Only a mistake in the text has one. */
export function marks(problem: Problem | null, length: number): Diagnostic[] {
  if (problem?.reason !== 'syntax') return [];
  return [
    {
      from: Math.min(problem.from, length),
      to: Math.min(problem.to, length),
      severity: 'error',
      message: problem.message.replaceAll('`', '"'),
    },
  ];
}
