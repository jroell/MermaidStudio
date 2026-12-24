import { setDiagnostics } from '@codemirror/lint';
import { Compartment, Transaction } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { isolateHistory } from '@codemirror/commands';
import { useEffect, useEffectEvent, useImperativeHandle, useRef, type Ref } from 'react';

import type { Problem } from '../picture/render';
import styles from './Editor.module.css';
import { editorSetup, marks } from './setup';

export type EditorHandle = {
  /** Puts other text in place of all of it, as one undo step. */
  replace: (text: string) => void;
  /** Selects the text a shape of the picture was drawn from. */
  selectShape: (shape: string, focus: boolean) => void;
};

type Props = {
  ref: Ref<EditorHandle>;
  /** The text to start with. Later changes go through the handle. */
  initialText: string;
  problem: Problem | null;
  /** Coloring and completion wait for this, so they never delay the first picture. */
  loadSupport: boolean;
  onChange: (text: string) => void;
  /** The shapes the cursor is in, innermost first. */
  onCursor: (shapes: readonly string[]) => void;
};

export function Editor({ ref, initialText, problem, loadSupport, onChange, onCursor }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  // The editor owns its text once it exists.
  const firstText = useRef(initialText);
  const support = useRef(new Compartment());
  const shapeRange = useRef<typeof import('./language').shapeRange>(null);
  const changed = useEffectEvent(onChange);
  const cursorMoved = useEffectEvent(onCursor);

  useEffect(() => {
    const created = new EditorView({
      parent: host.current!,
      doc: firstText.current,
      extensions: [editorSetup((text) => changed(text)), support.current.of([])],
    });
    view.current = created;
    return () => created.destroy();
  }, []);

  useEffect(() => {
    if (!loadSupport) return;
    let wanted = true;
    import('./language').then(
      (language) => {
        if (!wanted || !view.current) return;
        shapeRange.current = language.shapeRange;
        const extension = language.mermaidSupport((shapes) => cursorMoved(shapes));
        view.current.dispatch({ effects: support.current.reconfigure(extension) });
      },
      // The editor works without colors, so there is nothing to tell the visitor.
      (error: unknown) => console.error('Coloring and completion did not load', error),
    );
    return () => {
      wanted = false;
    };
  }, [loadSupport]);

  useEffect(() => {
    const editor = view.current!;
    editor.dispatch(setDiagnostics(editor.state, marks(problem, editor.state.doc.length)));
  }, [problem]);

  useImperativeHandle(ref, () => ({
    replace(text) {
      const editor = view.current!;
      editor.dispatch({
        changes: { from: 0, to: editor.state.doc.length, insert: text },
        selection: { anchor: 0 },
        scrollIntoView: true,
        annotations: [isolateHistory.of('full'), Transaction.userEvent.of('input.replace')],
      });
    },
    selectShape(shape, focus) {
      const editor = view.current!;
      const range = shapeRange.current?.(editor.state, shape);
      if (!range) return;
      // The first line of it, because a group's text runs on until its end.
      const end = Math.min(range.end, editor.state.doc.lineAt(range.start).to);
      editor.dispatch({ selection: { anchor: end, head: range.start }, scrollIntoView: true });
      if (focus) editor.focus();
    },
  }));

  return <div ref={host} className={styles.editor} />;
}
