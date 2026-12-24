import { readFile } from 'node:fs/promises';

import { BROKEN, expect, REPAIRED, test } from './studio';

test('first screen shows a finished diagram with no label cut off', async ({ studio }) => {
  await studio.open();

  const labels = await studio.picture.locator('.node').evaluateAll((nodes) =>
    nodes.map((node) => {
      const shape = node.querySelector('rect, polygon, path')!.getBoundingClientRect();
      const label = node.querySelector('text')!.getBoundingClientRect();
      return { text: node.textContent, room: Math.min(label.left - shape.left, shape.right - label.right) };
    }),
  );
  expect(labels.map(({ text }) => text)).toHaveLength(6);
  for (const { text, room } of labels) expect(room, `room beside "${text}"`).toBeGreaterThan(4);
});

const SAVED_TYPES = [
  { file: 'flowchart.png', text: 'flowchart TD\n  a[Beans arrive] --> b[Roast day]\n' },
  { file: 'sequence-diagram.png', text: 'sequenceDiagram\n  You->>Shop: Two coffees\n  Shop-->>You: Coming up\n' },
  { file: 'cups-sold.png', text: 'pie title Cups sold\n  "Filter" : 60\n  "Espresso" : 40\n' },
];

for (const { file, text } of SAVED_TYPES) {
  test(`Download PNG saves ${file} at twice the size with every label in it`, async ({ studio, page }) => {
    await studio.open();
    const firstWord = /[A-Z]\w+ \w+/.exec(text)![0];
    await studio.write(text);
    await expect(studio.picture).toContainText(firstWord);
    const size = await page.getByText(/^\d+ × \d+ px$/).innerText();
    const [width, height] = size.split(/\D+/).map(Number);

    const download = page.waitForEvent('download');
    await studio.button('Download PNG').click();
    const saved = await download;
    const bytes = await readFile(await saved.path());

    expect(saved.suggestedFilename()).toBe(file);
    expect(bytes.subarray(1, 4).toString()).toBe('PNG');
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([width! * 2, height! * 2]);
    const labels = await studio.contrastBehindLabels(bytes);
    expect(labels.length).toBeGreaterThan(1);
    for (const { label, contrast } of labels) expect(contrast, `contrast at "${label}"`).toBeGreaterThan(80);
  });
}

test('a missing bracket marks its line and keeps the last picture', async ({ studio }) => {
  await studio.open();
  await studio.write(BROKEN);

  await expect(studio.sentence(/^Line 2\. Unclosed/)).toBeVisible();
  await expect(studio.sentence(/^The picture shows your last working version\./)).toBeVisible();
  await expect(studio.editor.locator('.cm-lintRange-error')).toBeVisible();
  await expect(studio.picture).toContainText('Pick a style');

  await studio.write(REPAIRED);
  await expect(studio.sentence(/^Line 2\./)).toHaveCount(0);
  await expect(studio.picture).toContainText('Reads well?');
  await expect(studio.picture).not.toContainText('Pick a style');
});

test('a suggested fix can be accepted and then undone', async ({ studio }) => {
  await studio.answerFixes(200, { code: REPAIRED });
  await studio.open();
  await studio.write(BROKEN);
  await studio.button('Suggest a fix').click();

  await expect(studio.sentence(/^This is a suggested fix\./)).toBeVisible();
  await expect(studio.picture).toContainText('Reads well?');
  await studio.button('Keep it').click();
  await expect(studio.editor).toContainText('check{Reads well?}');

  await studio.editor.press('ControlOrMeta+z');
  await expect(studio.editor).not.toContainText('check{Reads well?}');
  await expect(studio.button('Suggest a fix')).toBeVisible();
});

test('Put mine back returns the text as it was before the suggested fix', async ({ studio }) => {
  await studio.answerFixes(200, { code: REPAIRED });
  await studio.open();
  await studio.write(BROKEN);
  await studio.button('Suggest a fix').click();
  await expect(studio.editor).toContainText('check{Reads well?}');

  await studio.button('Put mine back').click();
  await expect(studio.editor).toContainText('check{Reads well?');
  await expect(studio.editor).not.toContainText('check{Reads well?}');
  await expect(studio.button('Suggest a fix')).toBeVisible();
});

test('a suggested fix that does not draw leaves the text alone', async ({ studio }) => {
  await studio.answerFixes(200, { code: 'flowchart TD\n  still[broken' });
  await studio.open();
  await studio.write(BROKEN);
  await studio.button('Suggest a fix').click();

  await expect(studio.sentence(/did not work either/)).toBeVisible();
  await expect(studio.button('Try again')).toBeVisible();
  await expect(studio.editor).toContainText('check{Reads well?');
  await expect(studio.editor).not.toContainText('still[broken');
});

test('a fix service without a key says so and leaves everything else working', async ({ studio, page }) => {
  const message = 'Fixes are not available right now. Your diagram is safe, and you can keep editing.';
  await studio.answerFixes(503, { error: 'not_configured', message });
  await studio.open();
  await studio.write(BROKEN);
  await studio.button('Suggest a fix').click();

  await expect(studio.sentence(new RegExp(`^${message}`))).toBeVisible();
  await expect(studio.button('Try again')).toHaveCount(0);
  const download = page.waitForEvent('download');
  await studio.button('Download PNG').click();
  await download;
  await studio.write(REPAIRED);
  await expect(studio.picture).toContainText('Reads well?');
});

test('a diagram type that did not download is drawn after Try again', async ({ studio, page }) => {
  await studio.open();
  await page.route('**/assets/*.js', (route) => route.abort());
  await studio.write('sequenceDiagram\n  You->>Shop: Two coffees\n');
  await expect(studio.sentence(/^This diagram could not be drawn\./)).toBeVisible();

  await page.unroute('**/assets/*.js');
  await studio.button('Try again').click();
  await expect(studio.picture).toContainText('Two coffees');
  await expect(studio.button('Try again')).toHaveCount(0);
});

test('a diagram type that keeps failing is drawn after Reload the page', async ({ studio, page }) => {
  await studio.open();
  await page.route('**/assets/*.js', (route) => route.abort());
  await studio.write('sequenceDiagram\n  You->>Shop: Two coffees\n');
  await studio.button('Try again').click();
  await expect(studio.sentence(/^This diagram still could not be drawn\./)).toBeVisible();

  await page.unroute('**/assets/*.js');
  await studio.button('Reload the page').click();
  await expect(studio.picture).toContainText('Two coffees');
});

test('picking an example replaces the text and Undo brings it back', async ({ studio, page }) => {
  await studio.open();
  await studio.write('flowchart LR\n  mine --> own');
  // By keyboard, because Safari gives no focus to a button that is clicked.
  await studio.button('Examples').press('Enter');
  await page.getByRole('dialog', { name: 'Examples' }).getByRole('button', { name: 'Schedule' }).press('Enter');

  await expect(studio.editor).toContainText('gantt');
  await expect(studio.picture).toContainText('Kitchen renovation');
  await expect(studio.button('Examples')).toBeFocused();
  await studio.button('Undo').click();
  await expect(studio.editor).toContainText('mine --> own');
});
