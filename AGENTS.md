# Working in this repo

Mermaid Studio turns Mermaid text into a styled picture. Everything but "Suggest a fix" runs in the browser. `README.md` says what it does and how the main parts work.

## Commands

```sh
npm run dev            # port 3000, without the fix endpoint
npm run check          # lint, format check, types, knip, unit tests, build
npm run test:browser   # builds, then Playwright in Chromium, WebKit and Firefox
npm run format
```

Both `check` and `test:browser` must pass before a push. If your shell sets `NODE_ENV=development`, unset it for `npm run build`, or the bundle contains the development build of React.

## Where things are

| Path              | What                                                                   |
| ----------------- | ---------------------------------------------------------------------- |
| `src/App.tsx`     | Holds the diagram and joins the parts                                  |
| `src/diagram.ts`  | The `Diagram` type and the check for diagrams from links and storage   |
| `src/tokens.css`  | Colors for both themes, type and fonts                                 |
| `src/picture/`    | Styles, Mermaid theme, fonts, examples, and `draw(code, style)`        |
| `src/editor/`     | CodeMirror, error marks, the review of a fix, the strip under the text |
| `src/sheet/`      | The mat, the sheet, rulers, pan and zoom                               |
| `src/tray/`       | Style, background, margin, share and download                          |
| `src/save/`       | The SVG file, the PNG, the clipboard                                   |
| `src/share/`      | The diagram in a link                                                  |
| `src/draft/`      | The draft in `localStorage`                                            |
| `src/fix/`        | The request for a fix and its steps                                    |
| `src/examples/`   | The examples window                                                    |
| `src/ui/`         | Button, menu, dialog, toast, theme button                              |
| `api/`, `server/` | The fix endpoint. Prices and limits are in `server/fixMermaid.ts`      |
| `test/`, `e2e/`   | Unit tests in Node, and browser tests                                  |

## Traps

- Keep `mermaid` and the `@mermaid-js` packages on the same exact version. They are one release.
- `draw` waits for the fonts a text needs. Drawing without that wait measures labels in another font.
- Never zoom the sheet with CSS `scale()`. Chromium draws the letters at the wrong size and place. Change its width and height.
- Do not use `mermaid` as a class name in our CSS. The root of every picture has it.
- `style` is a reserved word in Mermaid 13, so it cannot be the id of a box in an example.
- Mermaid's strict mode still draws `<image>` with any address. `withoutOutsideImages` in `render.ts` takes them out, or a shared link could make a reader's browser call another site.
- Mermaid reports a part that did not download as an `INTERNAL` error. That is not a mistake in the text, so `draw` rejects and the strip offers "Try again". Safari never asks again for a module that failed, so the second time it offers to reload the page.
- Give `createLanguageService` a `schema`. Without one it downloads its own, which is 450 KB.
- `vercel.json` sets the content policy, and `vite preview` reads it from there. A new outside address needs a change in that file.
- Visitors have work in `localStorage` (`mermaid-studio.draft.v1`, `mermaid-studio.draft.v1.previous`, `mermaid-studio.theme`) and in `#d=` links. Whatever you change, the old ones must still load.
- `api/` and `server/` run as Node ES modules on Vercel, so relative imports there end in `.js`.
- The fix endpoint must refuse the call when a key, a cap or Redis is missing. Never let it spend without a limit.
