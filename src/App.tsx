import { useEffect, useEffectEvent, useRef, useState } from 'react';

import styles from './App.module.css';
import type { Diagram } from './diagram';
import { forgetPrevious, type Opened } from './draft/draft';
import { useDraft } from './draft/useDraft';
import { Editor, type EditorHandle } from './editor/Editor';
import { Notice } from './editor/Notice';
import { StatusStrip } from './editor/StatusStrip';
import { Gallery } from './examples/Gallery';
import { useFix } from './fix/useFix';
import type { Example } from './picture/examples';
import { useDrawing } from './picture/useDrawing';
import { CopyByHand } from './save/CopyByHand';
import { fileSize } from './save/file';
import { useSave } from './save/useSave';
import { Mat } from './sheet/Mat';
import { Tray } from './tray/Tray';
import { Button } from './ui/Button';
import { ThemeButton } from './ui/ThemeButton';
import { Toast, useToast } from './ui/Toast';
import { useVisibleHeight } from './ui/useVisibleHeight';

export function App({ opened }: { opened: Opened }) {
  const [diagram, setDiagram] = useState(opened.diagram);
  // Counts the diagrams put in place of the text, as opposed to typed.
  const [scene, setScene] = useState(0);
  const drawing = useDrawing(diagram.code, diagram.style, scene);
  const { picture, problem } = drawing;
  const editor = useRef<EditorHandle>(null);
  const repair = useFix(diagram, problem, editor);
  // A suggestion is not the visitor's draft until they keep it.
  const saved = useDraft(diagram, opened.diagram, repair.fix.step === 'review');
  const { notice, notify, close } = useToast();
  const save = useSave(diagram, picture, notify);
  const [cursorShapes, setCursorShapes] = useState<readonly string[]>([]);
  const [gallery, setGallery] = useState(false);
  const [damagedLink, setDamagedLink] = useState(opened.damagedLink);
  const [previous, setPrevious] = useState(opened.previous);
  useVisibleHeight();

  const change = (part: Partial<Diagram>) => setDiagram((current) => ({ ...current, ...part }));

  const load = (next: Diagram) => {
    repair.stop();
    editor.current!.replace(next.code);
    setDiagram(next);
    setScene((n) => n + 1);
  };
  const loadExample = ({ code }: Example) => {
    const before = diagram;
    load({ ...diagram, code });
    notify({ text: 'Example loaded.', action: { label: 'Undo', run: () => load(before) } });
  };
  const dropPrevious = () => {
    forgetPrevious();
    setPrevious(null);
  };

  const nothingToSave = !picture && (problem !== null || drawing.state === 'failed' || drawing.state === 'stuck');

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
            <img src="/favicon.svg" width="28" height="28" alt="" />
            <h1>Mermaid Studio</h1>
            <Button onClick={() => setGallery(true)}>Examples</Button>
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
          <div>
            {damagedLink ? (
              <Notice
                text="This link is damaged. It may have been cut short when it was copied."
                onDismiss={() => setDamagedLink(false)}
              />
            ) : (
              previous && (
                <Notice
                  text="Your earlier draft is still here."
                  action={{
                    label: 'Open it',
                    run: () => {
                      load(previous);
                      dropPrevious();
                    },
                  }}
                  onDismiss={dropPrevious}
                />
              )
            )}
            <StatusStrip
              drawing={drawing}
              repair={repair}
              size={picture && fileSize(picture, diagram.margin)}
              saved={saved}
            />
          </div>
          <footer className={styles.links}>
            <a href="https://jasonroell.com">By Jason Roell</a>
            <a href="https://github.com/jroell/MermaidStudio">Source</a>
          </footer>
        </div>
        <div className={styles.bench}>
          <Mat
            picture={picture}
            diagram={diagram}
            refitKey={`${diagram.style} ${scene}`}
            cursorShapes={cursorShapes}
            onPick={(shape, byMouse) => editor.current?.selectShape(shape, byMouse)}
            blank={
              problem?.reason === 'empty' ? (
                <>
                  <p>
                    Write a diagram <span className={styles.beside}>on the left</span>
                    <span className={styles.below}>below</span>, or start from an example.
                  </p>
                  <Button look="outlined" onClick={() => setGallery(true)}>
                    Examples
                  </Button>
                </>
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
      {gallery && <Gallery style={diagram.style} onPick={loadExample} onClose={() => setGallery(false)} />}
      {save.refused !== null && <CopyByHand text={save.refused} onClose={save.forgetRefused} />}
    </div>
  );
}
