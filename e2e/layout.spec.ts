import { AxeBuilder } from '@axe-core/playwright';

import { BROKEN, expect, test } from './studio';

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('phone at 390 px shows both the picture and the text', async ({ studio, page }) => {
    await studio.open();

    for (const part of [studio.picture, studio.editor, studio.button('Download PNG')]) {
      await expect(part).toBeInViewport({ ratio: 0.9 });
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the controls never overlap or leave the page from 360 to 2560 px in ${colorScheme} mode`, async ({
    studio,
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await studio.open();

    const problems: string[] = [];
    for (let width = 360; width <= 2560; width += width < 1600 ? 20 : 160) {
      await page.setViewportSize({ width, height: 800 });
      const found = await page.evaluate(() => {
        const out: string[] = [];
        const controls = [...document.querySelectorAll('header button, h1, legend, label, button')]
          .filter((element) => (element as HTMLElement).offsetParent && !element.closest('section'))
          // On a phone the word above the style tiles is there for screen readers only.
          .filter((element) => getComputedStyle(element).position !== 'absolute')
          .map((element) => ({ name: element.textContent || element.ariaLabel, box: element.getBoundingClientRect() }));
        for (const [i, { name, box }] of controls.entries()) {
          if (box.left < 0 || box.right > innerWidth) out.push(`${name} leaves the page`);
          for (const other of controls.slice(i + 1)) {
            const across = Math.min(box.right, other.box.right) - Math.max(box.left, other.box.left);
            const down = Math.min(box.bottom, other.box.bottom) - Math.max(box.top, other.box.top);
            if (across > 1 && down > 1) out.push(`${name} is over ${other.name}`);
          }
        }
        if (document.documentElement.scrollWidth > innerWidth) out.push('the page scrolls sideways');
        return out;
      });
      problems.push(...found.map((problem) => `${width} px: ${problem}`));
    }
    expect(problems).toEqual([]);
  });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`axe finds no violations in ${colorScheme} mode, with the menu or the examples open, or with an error`, async ({
    studio,
    page,
  }) => {
    const violations = async () => {
      const { violations: found } = await new AxeBuilder({ page }).analyze();
      return found.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`);
    };
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await studio.open();
    expect(await violations()).toEqual([]);

    await studio.button('More ways to save').click();
    expect(await violations(), 'menu').toEqual([]);
    await page.keyboard.press('Escape');

    await studio.button('Examples').click();
    await expect(page.getByRole('listitem').last().locator('svg').first()).toBeVisible();
    expect(await violations(), 'examples').toEqual([]);
    await page.keyboard.press('Escape');

    await studio.write(BROKEN);
    await expect(studio.button('Suggest a fix')).toBeVisible();
    expect(await violations(), 'error').toEqual([]);

    await page.setViewportSize({ width: 390, height: 844 });
    expect(await violations(), 'error on a phone').toEqual([]);
  });
}

test('the keyboard alone can pick a style, save a file and leave every menu', async ({ studio, page }) => {
  await studio.open();
  await page.getByRole('radio', { name: 'Studio' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Ink', exact: true })).toBeChecked();

  const more = studio.button('More ways to save');
  await more.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(more).toBeFocused();

  await page.keyboard.press('Enter');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
  const download = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  expect((await download).suggestedFilename()).toBe('flowchart.svg');

  await studio.editor.focus();
  await page.keyboard.press('Tab');
  await expect(studio.editor).not.toBeFocused();
});
