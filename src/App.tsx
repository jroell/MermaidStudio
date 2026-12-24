import { useEffect, useEffectEvent, useRef, useState } from 'react';

import styles from './App.module.css';
import type { Diagram } from './diagram';
import type { Opened } from './draft/draft';
import { useDraft } from './draft/useDraft';
import { Editor, type EditorHandle } from './editor/Editor';
import { StatusStrip } from './editor/StatusStrip';
import { useFix } from './fix/useFix';
import { useDrawing } from './picture/useDrawing';
import { CopyByHand } from './save/CopyByHand';
import { fileSize } from './save/file';
import { useSave } from './save/useSave';
import { Mat } from './sheet/Mat';
import { Tray } from './tray/Tray';
import { Logo } from './ui/Logo';
import { ThemeButton } from './ui/ThemeButton';
import { Toast, useToast } from './ui/Toast';
import { useVisibleHeight } from './ui/useVisibleHeight';

export function App({ opened }: { opened: Opened }) {
  const [diagram, setDiagram] = useState(opened.diagram);
  const drawing = useDrawing(diagram.code, diagram.style, 0);
  const { picture, problem } = drawing;
  const editor = useRef<EditorHandle>(null);
  const repair = useFix(diagram, problem, editor);
  // A suggestion is not the visitor's draft until they keep it.
  const saved = useDraft(diagram, opened.diagram, repair.fix.step === 'review');
  const { notice, notify, close } = useToast();
  const save = useSave(diagram, picture, notify);
  const [cursorShapes, setCursorShapes] = useState<readonly string[]>([]);
  useVisibleHeight();

  const change = (part: Partial<Diagram>) => setDiagram((current) => ({ ...current, ...part }));
  const nothingToSave = !picture && (problem !== null || drawing.state === 'failed');

  const saveShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (event.key.toLowerCase() !== 's' || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!nothingToSave) save.savePng(2);
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => saveShortcut(event);
    addEventListener('keydown', onKeyDown);
    return () => removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className={styles.app}>
      <main className={styles.columns}>
        <div className={styles.desk}>
          <header className={styles.name}>
            <Logo size={28} />
            <h1>Mermaid Studio</h1>
            <ThemeButton />
          </header>
          <Editor
            ref={editor}
            initialText={opened.diagram.code}
            problem={problem}
            loadSupport={picture !== null || problem !== null}
            onChange={(code, byVisitor) => {
              change({ code });
              if (byVisitor) repair.stop();
            }}
            onCursor={setCursorShapes}
          />
          <StatusStrip
            drawing={drawing}
            repair={repair}
            size={picture && fileSize(picture, diagram.margin)}
            saved={saved}
          />
          <footer className={styles.links}>
            <a href="https://jasonroell.com">By Jason Roell</a>
            <a href="https://github.com/jroell/MermaidStudio">Source</a>
          </footer>
        </div>
        <div className={styles.bench}>
          <Mat
            picture={picture}
            diagram={diagram}
            refitKey={diagram.style}
            cursorShapes={cursorShapes}
            onPick={(shape, byMouse) => editor.current?.selectShape(shape, byMouse)}
            blank={
              problem?.reason === 'empty' ? (
                <p>Write a diagram, and its picture appears here.</p>
              ) : (
                problem && <p>The picture appears here once the text can be drawn.</p>
              )
            }
          >
            <Toast notice={notice} onClose={close} />
          </Mat>
          <Tray diagram={diagram} onChange={change} picture={picture} save={save} nothing={nothingToSave} />
        </div>
      </main>
      {save.refused !== null && <CopyByHand text={save.refused} onClose={save.forgetRefused} />}
    </div>
  );
}
