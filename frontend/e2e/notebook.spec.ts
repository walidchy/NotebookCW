import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const lessons = ['testing-effect.pdf', 'spacing-and-forgetting.pdf'].map((name) => new URL(`../src/sample/${name}`, import.meta.url).pathname);
const failures = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  const list: string[] = [];
  failures.set(page, list);
  page.on('pageerror', (error) => list.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
});
test.afterEach(async ({ page }) => expect(failures.get(page)).toEqual([]));

const openSample = (page: Page) => page.getByRole('button', { name: 'Open the sample notebook' }).click();
const reader = (page: Page) => page.getByRole('complementary', { name: /^Reader/ });
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('an answer opens the page it cites and marks the sentence', async ({ page }) => {
  await openSample(page);
  await page.getByRole('button', { name: 'Should I reread my notes or test myself?' }).click();
  const answer = page.getByRole('article');
  await expect(answer).toContainText('kept 61 percent of its ideas after one week');
  await answer.getByRole('button', { name: 'Open The testing effect, page 2' }).first().click();

  await expect(reader(page)).toContainText('Page 2 of 4');
  const marks = reader(page).locator('mark');
  await expect(marks).toHaveCount(4);
  const sheet = (await reader(page).locator('canvas').boundingBox())!;
  for (const mark of await marks.all()) {
    const box = (await mark.boundingBox())!;
    expect(box.x).toBeGreaterThan(sheet.x + sheet.width / 2);
    expect(box.x + box.width).toBeLessThan(sheet.x + sheet.width);
  }
  await reader(page).getByRole('button', { name: 'Next page' }).click();
  await expect(reader(page)).toContainText('Page 3 of 4');
  await expect(marks).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(reader(page)).toBeHidden();
});

test('own PDFs are read, survive a reload and can be removed', async ({ page }, { project }) => {
  await page.getByTestId('picker').setInputFiles(lessons);
  const rail = page.getByRole('complementary', { name: /^Sources/ });
  if (project.name === 'phone') await page.getByRole('button', { name: 'Sources', exact: true }).click();
  await expect(rail).toContainText('2 of 8');
  await expect(rail.locator('.cover img')).toHaveCount(2);
  if (project.name === 'phone') await page.keyboard.press('Escape');

  await page.getByLabel('Question about your PDFs').fill('What was left after a week?');
  await page.keyboard.press('Enter');
  const answer = page.getByRole('article');
  await expect(answer).toContainText('kept 40 percent of the ideas');
  await expect(answer.locator('.cite')).toHaveCount(1); // The page that does not exist is dropped.

  await page.reload();
  await answer.locator('.cite').click();
  await expect(reader(page).locator('mark').first()).toBeVisible();
  await page.keyboard.press('Escape');

  if (project.name === 'phone') await page.getByRole('button', { name: 'Sources', exact: true }).click();
  await rail.getByRole('listitem').first().hover();
  await rail.getByRole('button', { name: 'Remove testing-effect.pdf' }).click();
  await expect(rail).toContainText('1 of 8');
  if (project.name === 'phone') await page.keyboard.press('Escape');
  await expect(answer.locator('.cite')).toHaveAttribute('aria-disabled', 'true');
});

test('a statement that its page does not support says so', async ({ page }) => {
  await page.getByTestId('picker').setInputFiles(lessons[0]);
  await page.getByLabel('Question about your PDFs').fill('What is on the moon?');
  await page.keyboard.press('Enter');
  await page.getByRole('article').locator('.cite').click();
  await expect(reader(page)).toContainText('No sentence on this page is close to the statement.');
});

test('a quiz is taken with the keyboard and marked out of 20', async ({ page }) => {
  await page.getByTestId('picker').setInputFiles(lessons[0]);
  await page.getByRole('tab', { name: 'Quiz' }).click();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  for (const answer of ['40 percent', '61 percent', '250']) {
    const letter = await page.locator('.option', { hasText: answer }).locator('b').innerText();
    await page.keyboard.press(letter);
    await expect(page.locator('.option', { hasText: answer }).locator('input')).toBeChecked();
    await page.getByRole('button', { name: /^(Next|Hand in)$/ }).click();
  }
  await expect(page.getByLabel('Your result: 13.5 out of 20')).toContainText('2 right out of 3.');
  await expect(page.getByRole('listitem').filter({ hasText: 'How many students' })).toContainText('Right answer180');
});

test('a briefing can be downloaded with its pages in words', async ({ page }) => {
  await page.getByTestId('picker').setInputFiles(lessons[0]);
  await page.getByRole('tab', { name: 'Briefing' }).click();
  await page.getByRole('button', { name: 'Write the briefing' }).click();
  await expect(page.getByRole('heading', { name: 'Recall and spacing' })).toBeVisible();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).click();
  const file = await downloading;
  expect(file.suggestedFilename()).toBe('Recall and spacing.md');
  expect(readFileSync((await file.path())!, 'utf8')).toContain('Recall beats rereading after a week (testing-effect, p. 2).');
});

test('every section fits narrow and wide screens in both themes', async ({ page }) => {
  await openSample(page);
  await page.getByRole('button', { name: 'What do the two sources agree on?' }).click();
  await expect(page.getByRole('article')).toContainText('lasting memory comes from effort');
  for (const scheme of ['light', 'dark'] as const) {
    if (scheme === 'dark') await page.getByRole('button', { name: 'Use the dark theme' }).click();
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      for (const name of ['Questions', 'Briefing', 'Quiz', 'Pictures']) {
        await page.getByRole('tab', { name }).click();
        expect(await fits(page), `${name} at ${width} px, ${scheme}`).toBeLessThanOrEqual(0);
      }
    }
  }
});
