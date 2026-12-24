import { autocompletion, closeBrackets } from '@codemirror/autocomplete';
import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { mermaidCompletion } from '@mermaid-js/language-service-codemirror';

const theme = EditorView.theme({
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
  '.cm-completionMatchedText': { textDecoration: 'underline', textUnderlineOffset: '3px' },
  '.cm-completionDetail': { fontFamily: 'var(--sans)', fontStyle: 'normal', opacity: '0.85' },
  '.cm-completionInfo': { maxWidth: '260px', fontFamily: 'var(--sans)', fontSize: '0.8125rem' },
});

/** A list of what can come next, and the closing half of each bracket. */
export function completionSupport(): Extension {
  return [mermaidCompletion(), autocompletion({ icons: false }), closeBrackets(), theme];
}
