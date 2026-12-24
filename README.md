# Mermaid Studio

Write a diagram in [Mermaid](https://mermaid.js.org) text, pick one of six styles, and save it as a PNG or SVG.

**Try it at [mermaid.jasonroell.com](https://mermaid.jasonroell.com).** It is free and needs no account.

![Mermaid Studio with the text of a flowchart on the left and its picture on a green cutting mat on the right](docs/screenshot.png)

## What it does

- Draws the diagram while you type. A mistake is marked on its line with a plain sentence about it, and the last good picture stays.
- Offers six styles, three backgrounds and three margins. The sheet on the mat is the file you will get, and the rulers count its pixels.
- Saves a PNG at 1x, 2x or 4x, or an SVG with its fonts inside. It also copies the picture, or the text as Markdown.
- Puts the whole diagram in a link you can share.
- Keeps your draft in the browser, and starts you off with twelve examples.
- Suggests a fix for a broken diagram and shows the change before you accept it.

It works on a phone, with the keyboard alone, and in light and dark mode.

## How it works

### Fonts load before the picture

Mermaid measures each label to size its box. If the font arrives after that, the boxes are the wrong size. So `src/picture/render.ts` waits for the exact font files the text needs, and then draws. The fonts are part of the site, and only the ones a style uses are downloaded.

### One file for SVG and PNG

`src/save/file.ts` builds a single SVG with the fonts, the paper, the margin and the picture in it. That string is the SVG download. For a PNG, the browser paints the same string on a canvas, so the two cannot drift apart. The sheet on the mat uses the same sizes. Zooming changes its width and height, because Chromium drew the letters at the wrong size and place under a CSS `scale()`.

### The diagram is in the link

A share link holds the text and its style, compressed, after the `#`. Browsers do not send that part to a server, so nobody stores the diagram. The links of the twelve examples are 236 to 418 characters long.

That also means a link can carry a stranger's text. Mermaid runs in its strict mode, pictures from other sites are taken out, and the page's content policy allows no outside scripts or requests. A browser test opens a hostile link and checks that nothing in it runs.

### The fix endpoint checks the budget before it spends

"Suggest a fix" is the only part with a server. It posts the text and Mermaid's message to `/api/generate`, a Vercel function that asks the newest Gemini Flash model through [OpenRouter](https://openrouter.ai). Before each call, [spend-guard](https://github.com/jroell/spend-guard) checks the visitor's rate limit and whether the most this call could cost still fits the daily cap. The browser then draws the answer out of sight. If it does not draw, your text is left alone. If it does, you see the change in the editor and decide.

## Run it locally

You need Node.js 26.

```sh
npm install
npm run dev
```

The app opens on http://localhost:3000. Everything works except "Suggest a fix", which needs the function in `api/`. To run that too, install the [Vercel CLI](https://vercel.com/docs/cli), link the project with `vercel link`, fetch its settings with `vercel env pull .env.local`, and start both with `vercel dev`.

## Checks

```sh
npm run check
npx playwright install
npm run test:browser
```

`npm run check` runs the linter, the format check, the type check, a search for unused code, the unit tests and a production build. One unit test builds the site with a fake OpenRouter key and fails if the key turns up in any file.

`npm run test:browser` builds the site and tests it in Chromium, WebKit and Firefox, with the fix endpoint stubbed. GitHub Actions runs both on every push and pull request.

## Deploy

The site is a static Vite build plus one Node.js function on Vercel. `vercel.json` holds the build settings, the security headers and the function's 120 second limit. The same headers apply to `npm run preview`, so the browser tests run under them.

| Variable                   | Purpose                                                                                                                                                                |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `OPENROUTER_API_KEY`       | OpenRouter API key. Give the key its own daily limit there too. Server only. Never give it a `VITE_` prefix, because Vite puts `VITE_` variables in the public bundle. |
| `UPSTASH_REDIS_REST_URL`   | Upstash Redis REST URL, used for rate limits and spend counters. The Vercel Upstash integration sets `KV_REST_API_URL` instead, which also works.                      |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST token. `KV_REST_API_TOKEN` also works.                                                                                                              |
| `DAILY_CAP_USD`            | Daily spend limit for this app, in US dollars, for example `1.5`. Keep it below the limit on the key.                                                                  |
| `TOTAL_DAILY_CAP_USD`      | Daily spend limit shared by every app that uses the same Redis database.                                                                                               |

If the OpenRouter key or either cap is missing, `/api/generate` returns 503 and the visitor reads "Fixes are not available right now. Your diagram is safe, and you can keep editing." If OpenRouter refuses the key, or the key has reached its own limit, the visitor reads the same message with status 502, and the server log gives the reason. If Redis cannot be reached, the function refuses the call instead of spending without a limit.

Each visitor gets 30 requests per hour. Spend is counted from the tokens OpenRouter reports, at $1.50 per million input tokens and $7.50 per million output tokens, thinking included. Each request also sends those two numbers as the highest price to accept. If the newest model costs more, OpenRouter refuses the call, and `PRICES` in `server/fixMermaid.ts` needs the new price before fixes work again.

## Limits

- Math (`$$x^2$$`) and `fa:` icons are shown as typed, because Mermaid 13 no longer draws them by itself.
- Pictures from other sites are left out.
- The Sketch style draws rough outlines on flowcharts and similar types. Other types get only its lettering.
- A diagram can have up to 50,000 characters, and "Suggest a fix" takes up to 20,000.
- A PNG stops at 16,384 pixels a side and 100 megapixels. Past that, it is saved at the largest size that fits, and the app says so.
