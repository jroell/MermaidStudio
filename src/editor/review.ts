import { isolateHistory } from '@codemirror/commands';
import { Annotation, Compartment, EditorState, type Extension, type TransactionSpec } from '@codemirror/state';

/** Marks changes the app makes, as opposed to the visitor. */
export const byApp = Annotation.define<true>();

const marks = new Compartment();

/** Ends a review as soon as the visitor changes the text, by typing or by undoing the suggestion. */
export function reviewSupport(): Extension {
  return [
    marks.of([]),
    EditorState.transactionExtender.of((transaction) => {
      const over = transaction.docChanged && !transaction.annotation(byApp);
      return over ? endReview() : null;
    }),
  ];
}

export const endReview = () => ({ effects: marks.reconfigure([]) });

/** Changes the text to the suggestion as one undo step, and marks what was removed and added. */
export async function startReview(state: EditorState, text: string): Promise<TransactionSpec> {
  const { unifiedMergeView } = await import('@codemirror/merge');
  const change = onlyChange(state.doc.toString(), text);
  return {
    changes: change,
    // Brings the change into view in a long text.
    selection: { anchor: change.from },
    scrollIntoView: true,
    annotations: [byApp.of(true), isolateHistory.of('full')],
    effects: marks.reconfigure(unifiedMergeView({ original: state.doc, mergeControls: false })),
  };
}

/** The part between the common start and the common end of two texts. */
function onlyChange(before: string, after: string) {
  const longest = Math.min(before.length, after.length);
  let start = 0;
  while (start < longest && before[start] === after[start]) start++;
  let end = 0;
  while (end < longest - start && before.at(-1 - end) === after.at(-1 - end)) end++;
  return { from: start, to: before.length - end, insert: after.slice(start, after.length - end) };
}
