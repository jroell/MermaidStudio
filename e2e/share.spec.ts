import type { Diagram } from '../src/diagram';
import { shareHash } from '../src/share/codec';
import { expect, test } from './studio';

const linkTo = async (code: string, style: Diagram['style'] = 'studio') =>
  `/${await shareHash({ code, style, background: 'style', margin: 'm' })}`;

test('a share link opens the same diagram and offers the earlier draft', async ({ studio, page }) => {
  await studio.open();
  await studio.write('flowchart LR\n  my --> draft');
  await expect(page.getByText('Draft saved')).toBeVisible();

  await page.goto('about:blank');
  await studio.open(await linkTo('flowchart LR\n  sent --> here', 'blueprint'));
  await expect(studio.editor).toContainText('sent --> here');
  await expect(page.getByRole('radio', { name: 'Blueprint' })).toBeChecked();
  expect(new URL(page.url()).hash).toBe('');

  await studio.button('Open it').click();
  await expect(studio.editor).toContainText('my --> draft');
  await expect(page.getByRole('radio', { name: 'Studio' })).toBeChecked();
});

test('Share hands over a link that opens the diagram, even when the clipboard is refused', async ({
  studio,
  page,
  context,
}) => {
  await page.addInitScript(() => {
    navigator.clipboard.write = navigator.clipboard.writeText = async () => {
      throw new DOMException('refused', 'NotAllowedError');
    };
  });
  await studio.open();
  await studio.write('flowchart LR\n  sent --> here');
  await expect(studio.picture).toContainText('here');
  await studio.button('Share').press('Enter');

  const field = page.getByRole('textbox', { name: 'Text to copy' });
  await expect(field).toBeFocused();
  const link = await field.inputValue();
  await page.keyboard.press('Escape');
  await expect(studio.button('Share')).toBeFocused();

  const reader = await (await context.browser()!.newContext()).newPage();
  await reader.goto(link);
  await expect(reader.getByRole('textbox', { name: 'Diagram text' })).toContainText('sent --> here');
});

test('a link that was cut short says so and shows a working diagram', async ({ studio, page }) => {
  await studio.open((await linkTo('flowchart LR\n  sent --> here')).slice(0, -8));

  await expect(page.getByText(/^This link is damaged\./)).toBeVisible();
  await expect(studio.picture).toContainText('Rough idea');
});

test('a hostile shared diagram runs no script, opens no page and calls no other site', async ({ studio, page }) => {
  const outside: string[] = [];
  page.on('request', (request) => {
    if (/^https?:/.test(request.url()) && new URL(request.url()).hostname !== 'localhost') outside.push(request.url());
  });
  page.on('dialog', (dialog) => outside.push(`a dialog: ${dialog.message()}`));

  await studio.open(
    await linkTo(`flowchart TD
  script["<script>window.owned = 'script'</script>"] --> image["<img src=x onerror=window.owned='image'>"]
  image --> handler["<b onclick=window.owned='handler'>press me</b>"]
  handler --> address[A script address]
  address --> site[Another site]
  site --> picture@{ img: "https://example.com/pixel.png", label: "A picture" }
  click address "javascript:window.owned='address'"
  click handler call alert("called")
  click site "https://example.com/" "Go" _blank`),
  );

  const found = await studio.picture.evaluate((figure) => ({
    elements: figure.querySelectorAll('script, img, image, iframe, foreignObject, b').length,
    handlers: [...figure.querySelectorAll('*')].flatMap((element) =>
      element.getAttributeNames().filter((name) => name.startsWith('on')),
    ),
    scriptLinks: [...figure.querySelectorAll('a')].filter((link) => /script:/i.test(link.outerHTML)).length,
  }));
  expect(found).toEqual({ elements: 0, handlers: [], scriptLinks: 0 });

  const pages = page.context().pages().length;
  for (const label of ['press me', 'A script address', 'Another site']) {
    await studio.picture.getByText(label).click();
  }
  await expect(studio.picture).toBeVisible();
  expect(await page.evaluate(() => 'owned' in window)).toBe(false);
  expect(page.context().pages()).toHaveLength(pages);
  expect(outside).toEqual([]);
});
