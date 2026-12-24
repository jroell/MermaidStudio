import { useRef, useState } from 'react';

import styles from './App.module.css';
import type { Opened } from './draft/draft';
import { useDraft } from './draft/useDraft';
import { Editor, type EditorHandle } from './editor/Editor';
import { StatusStrip } from './editor/StatusStrip';
import { useDrawing } from './picture/useDrawing';
import { fileSize } from './save/file';
import { Mat } from './sheet/Mat';
import { Logo } from './ui/Logo';
import { ThemeButton } from './ui/ThemeButton';

export function App({ opened }: { opened: Opened }) {
  const [diagram, setDiagram] = useState(opened.diagram);
  const saved = useDraft(diagram, opened.diagram, false);
  const drawing = useDrawing(diagram.code, diagram.style, 0);
  const { picture, problem } = drawing;
  const editor = useRef<EditorHandle>(null);
  const [cursorShapes, setCursorShapes] = useState<readonly string[]>([]);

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
            onChange={(code) => setDiagram((current) => ({ ...current, code }))}
            onCursor={setCursorShapes}
          />
          <StatusStrip drawing={drawing} size={picture && fileSize(picture, diagram.margin)} saved={saved} />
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
          />
        </div>
      </main>
    </div>
  );
}
