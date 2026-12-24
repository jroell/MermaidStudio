import { useState } from 'react';

import type { Diagram } from '../diagram';
import type { Picture } from '../picture/render';
import { shareHash } from '../share/codec';
import type { Notify } from '../ui/Toast';
import { copyPng, copyText, markdownBlock } from './clipboard';
import { fileName, svgFile } from './file';
import { download, toPng } from './png';

// Some chat and mail apps cut an address off past about this length.
const LONG_LINK = 2000;

const size = ({ width, height }: { width: number; height: number }) => `${width} × ${height} px`;

/** Every way out of the studio. Each one ends in a notice that says what happened. */
export function useSave(diagram: Diagram, picture: Picture | null, notify: Notify) {
  /** Text the browser refused to copy, for the visitor to copy by hand. */
  const [refused, setRefused] = useState<string | null>(null);

  // The last picture that worked. The status strip says when that is not the text on screen.
  const withPicture = (run: (picture: Picture) => void) => () => {
    if (picture) run(picture);
    else notify({ text: 'Still drawing. Try again in a moment.' });
  };

  const attempt = async (what: string, run: () => Promise<string>) => {
    try {
      notify({ text: await run() });
    } catch (error) {
      console.error(`Could not make the ${what}`, error);
      notify({
        text: `The ${what} could not be made. Your diagram is safe.`,
        action: { label: 'Try again', run: () => void attempt(what, run) },
      });
    }
  };

  const copy = async (text: Promise<string>, done: (text: string) => string) => {
    try {
      await copyText(text);
      notify({ text: done(await text) });
    } catch {
      setRefused(await text);
    }
  };

  return {
    refused,
    forgetRefused: () => setRefused(null),

    savePng: (scale: 1 | 2 | 4) =>
      withPicture((drawn) =>
        attempt('PNG', async () => {
          const png = await toPng(await svgFile(drawn, diagram), scale);
          const name = fileName(drawn.code, 'png');
          download(png.blob, name);
          return png.size.note ?? `Saved ${name}, ${size(png.size)}.`;
        }),
      )(),

    saveSvg: withPicture((drawn) =>
      attempt('SVG', async () => {
        const file = await svgFile(drawn, diagram);
        const name = fileName(drawn.code, 'svg');
        download(new Blob([file.svg], { type: 'image/svg+xml' }), name);
        return `Saved ${name}.`;
      }),
    ),

    copyImage: withPicture((drawn) => {
      const png = svgFile(drawn, diagram)
        .then((file) => toPng(file, 2))
        .then(({ blob }) => blob);
      copyPng(png).then(
        () => notify({ text: 'Picture copied. Paste it into a document or a chat.' }),
        () => notify({ text: 'This browser does not let a page copy pictures. Download the PNG instead.' }),
      );
    }),

    copyMarkdown: () =>
      void copy(Promise.resolve(markdownBlock(diagram.code)), () => 'Copied. GitHub and Notion draw it as a diagram.'),

    shareLink: () =>
      void copy(
        shareHash(diagram).then((hash) => location.origin + location.pathname + hash),
        (link) =>
          link.length > LONG_LINK
            ? 'Link copied. It is long, and some apps cut long links.'
            : 'Link copied. The diagram is inside the link, not on a server.',
      ),
  };
}
