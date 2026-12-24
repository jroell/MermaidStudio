import { countColumn, RangeSetBuilder } from '@codemirror/state';
import { Decoration, ViewPlugin, type DecorationSet, type EditorView, type ViewUpdate } from '@codemirror/view';

// How much deeper the rest of a wrapped line starts than the line itself.
const EXTRA = 2;
// The left padding of a line in setup.ts.
const PADDING = '6px';

/** Starts the rest of a wrapped line under its own text, so the indentation still reads at a glance. */
export const hangingIndent = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = indentLines(view);
    }

    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) this.decorations = indentLines(update.view);
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

function indentLines(view: EditorView): DecorationSet {
  const { doc, tabSize } = view.state;
  const builder = new RangeSetBuilder<Decoration>();
  for (const { from, to } of view.visibleRanges) {
    for (let at = from; at <= to;) {
      const line = doc.lineAt(at);
      const spaces = line.text.match(/^\s*/)![0];
      const columns = countColumn(spaces, tabSize) + EXTRA;
      const style = `padding-left: calc(${PADDING} + ${columns}ch); text-indent: -${columns}ch`;
      builder.add(line.from, line.from, Decoration.line({ attributes: { style } }));
      at = line.to + 1;
    }
  }
  return builder.finish();
}
