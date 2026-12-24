import { test as base, expect, type Page } from '@playwright/test';

export { expect };

export const BROKEN = 'flowchart TD\n  idea([Rough idea]) --> check{Reads well?\n  check --> link[Share link]\n';
export const REPAIRED = BROKEN.replace('well?', 'well?}');

/** The app as a visitor meets it. A test fails if the page throws or breaks its own content policy. */
export class Studio {
  readonly editor;
  readonly picture;

  constructor(readonly page: Page) {
    this.editor = page.getByRole('textbox', { name: 'Diagram text' });
    this.picture = page.getByRole('figure', { name: 'Picture of your diagram' });
  }

  async open(address = '/'): Promise<void> {
    await this.page.goto(address);
    await expect(this.picture.locator('svg').first()).toBeVisible();
  }

  async write(text: string): Promise<void> {
    await this.editor.click();
    await this.page.keyboard.press('ControlOrMeta+a');
    await this.page.keyboard.insertText(text);
  }

  button(name: string) {
    return this.page.getByRole('button', { name, exact: true });
  }

  /** A sentence on the page. The live region repeats some of them for screen readers. */
  sentence(text: RegExp) {
    return this.page.locator('p:not([aria-live])', { hasText: text });
  }

  /** For each label on screen, the brightness range at the same place in a saved PNG. A blank place gives 0. */
  contrastBehindLabels(png: Buffer): Promise<{ label: string; contrast: number }[]> {
    return this.picture
      .locator('svg')
      .first()
      .evaluate(async (svg, base64) => {
        const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
        const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const pen = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
        pen.drawImage(image, 0, 0);
        const frame = svg.getBoundingClientRect();
        const scale = image.width / frame.width;
        return [...svg.querySelectorAll('text')]
          .filter((text) => text.textContent.trim() !== '')
          .map((text) => {
            const box = text.getBoundingClientRect();
            const { data } = pen.getImageData(
              Math.round((box.left - frame.left) * scale),
              Math.round((box.top - frame.top) * scale),
              Math.max(1, Math.round(box.width * scale)),
              Math.max(1, Math.round(box.height * scale)),
            );
            let darkest = 255;
            let lightest = 0;
            for (let i = 0; i < data.length; i += 4) {
              const brightness = (data[i]! + data[i + 1]! + data[i + 2]!) / 3;
              darkest = Math.min(darkest, brightness);
              lightest = Math.max(lightest, brightness);
            }
            return { label: text.textContent.trim(), contrast: lightest - darkest };
          });
      }, png.toString('base64'));
  }

  async answerFixes(status: number, body: object): Promise<void> {
    await this.page.route('**/api/generate', (route) => route.fulfill({ status, json: body }));
  }
}

export const test = base.extend<{ studio: Studio }>({
  studio: async ({ page }, use) => {
    const faults: string[] = [];
    page.on('pageerror', (error) => faults.push(error.message));
    page.on('console', (message) => {
      if (message.text().includes('Content Security Policy')) faults.push(message.text());
    });
    await use(new Studio(page));
    expect(faults).toEqual([]);
  },
});
