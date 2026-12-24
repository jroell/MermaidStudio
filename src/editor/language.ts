import { autocompletion, closeBrackets } from '@codemirror/autocomplete';
import { Compartment, type EditorState, type Extension } from '@codemirror/state';
import { ViewPlugin, type EditorView, type ViewUpdate } from '@codemirror/view';
import { createLanguageService } from '@mermaid-js/language-service';
import {
  mermaidCompletion,
  mermaidCursorAst,
  mermaidLanguage,
  mermaidService,
  mermaidSnapshot,
} from '@mermaid-js/language-service-codemirror';

const DELAY_MS = 180;
const URI = 'diagram.mmd';

/**
 * Coloring, completion and the shape under the cursor. Mermaid's language service parses every
 * diagram type with a module of its own, so only the modules of types in use are loaded.
 */
export function mermaidSupport(onCursor: (shapes: readonly string[]) => void): Extension {
  // Without a schema of ours the service loads its own, which is 450 KB for front matter alone.
  const service = createLanguageService({ schema: {} });
  const known = new Compartment();
  const asked = new Set<string>();

  const loadType = async (view: EditorView) => {
    // Text that names no diagram type yet still gets the service, for its list of types.
    const type = service.update(URI, view.state.doc.toString()).type ?? '';
    if (asked.has(type)) return;
    asked.add(type);
    // A new service extension makes the editor read the text again with the new module.
    const extension = await mermaidService({ service, uri: URI, preload: { types: [type] } });
    view.dispatch({ effects: known.reconfigure(extension) });
  };

  const followType = ViewPlugin.fromClass(
    class {
      timer: ReturnType<typeof setTimeout> | undefined;

      constructor(readonly view: EditorView) {
        this.schedule(0);
      }

      update(update: ViewUpdate) {
        if (update.docChanged) this.schedule(DELAY_MS);
      }

      schedule(delay: number) {
        clearTimeout(this.timer);
        this.timer = setTimeout(() => void loadType(this.view), delay);
      }

      destroy() {
        clearTimeout(this.timer);
      }
    },
  );

  return [
    known.of([]),
    followType,
    mermaidLanguage(),
    mermaidCompletion(),
    autocompletion({ icons: false }),
    closeBrackets(),
    mermaidCursorAst(onCursor, { delay: DELAY_MS }),
  ];
}

/** Where a shape of the picture is written in the text. */
export function shapeRange(state: EditorState, shape: string): { start: number; end: number } | undefined {
  return mermaidSnapshot(state)?.rangeOf(shape);
}
