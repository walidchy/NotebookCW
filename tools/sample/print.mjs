// Prints the two sample PDFs from the pages in this folder: node tools/sample/print.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(new URL('../../frontend/package.json', import.meta.url));
const { chromium } = require('@playwright/test');
const face = (family, name, axis = 'wght') => {
  const file = require.resolve(`@fontsource-variable/${name}/files/${name}-latin-${axis}-normal.woff2`);
  return `@font-face { font-family: "${family}"; font-weight: 200 900; src: url(data:font/woff2;base64,${readFileSync(file).toString('base64')}) }`;
};
const faces = [face('Mona Sans Variable', 'mona-sans'), face('Hanken Grotesk Variable', 'hanken-grotesk'), face('Source Serif 4 Variable', 'source-serif-4')].join('\n');

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage();
for (const name of ['testing-effect', 'spacing-and-forgetting']) {
  await page.goto(new URL(`${name}.html`, import.meta.url).href);
  await page.addStyleTag({ content: faces });
  await page.evaluate(() => document.fonts.ready);
  const tight = await page.locator('.page').evaluateAll(pages => pages.map(sheet => sheet.scrollHeight - sheet.clientHeight));
  if (tight.some(height => height > 0)) throw new Error(`${name}: text runs off a page (${tight})`);
  await page.pdf({ path: fileURLToPath(new URL(`../../frontend/src/sample/${name}.pdf`, import.meta.url)), format: 'A4', printBackground: true, preferCSSPageSize: true });
}
await browser.close();
