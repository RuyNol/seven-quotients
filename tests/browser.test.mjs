import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { options, sections } from '../docs/model.mjs';

const files = new Map([
  ['index.html', 'text/html; charset=utf-8'], ['app.mjs', 'text/javascript; charset=utf-8'],
  ['model.mjs', 'text/javascript; charset=utf-8'], ['style.css', 'text/css; charset=utf-8'], ['star.svg', 'image/svg+xml'],
]);
const prefix = '/seven-quotients/';
const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  const filename = path.startsWith(prefix) ? path.slice(prefix.length) || 'index.html' : null;
  if (!files.has(filename)) { response.writeHead(404).end(); return; }
  const body = await readFile(new URL(`../docs/${filename}`, import.meta.url));
  response.writeHead(200, { 'Content-Type': files.get(filename) }).end(body);
});
let browser;
let url;

before(async () => {
  if (process.env.TEST_SITE_URL) url = new URL(process.env.TEST_SITE_URL).href.replace(/\/?$/, '/');
  else {
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${server.address().port}${prefix}`;
  }
  browser = process.env.CHROME_CDP_URL
    ? await chromium.connectOverCDP(process.env.CHROME_CDP_URL)
    : await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
});
after(async () => {
  await browser?.close();
  if (server.listening) await new Promise((resolve) => server.close(resolve));
});

async function screenshot(page, filename) {
  if (!process.env.SCREENSHOT_DIR) return;
  await mkdir(process.env.SCREENSHOT_DIR, { recursive: true });
  await page.screenshot({ path: join(process.env.SCREENSHOT_DIR, filename), fullPage: true });
}

test('completes 42 answers, persists across reload, and shows correctly scored results', async () => {
  const context = await browser.newContext({ viewport: { width: 1360, height: 930 } });
  try {
    await context.addInitScript(() => {
      // Exercise copy without touching the user's actual clipboard.
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => { window.copiedPrompt = text; } } });
    });
    const page = await context.newPage();
    const errors = [];
    const remoteRequests = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('request', (request) => { if (!request.url().startsWith(url)) remoteRequests.push(request.url()); });
    await page.goto(url);
    await page.getByRole('heading', { name: '这次会观察什么？' }).waitFor();
    assert.equal(await page.locator('.dimension').count(), 7);
    await screenshot(page, 'home-desktop.png');
    await page.getByRole('link', { name: '开始测试' }).click();
    await page.getByRole('button', { name: '下一组' }).click();
    assert.match(await page.getByRole('alert').innerText(), /还没作答/);
    assert.equal(await page.locator(':focus').getAttribute('name'), 'IQ-1');

    const frequency = [4, 3, 2, 1, 0, 3, 2];
    for (const [step, dimension] of sections.entries()) {
      await page.getByRole('heading', { name: `${dimension.id} · ${dimension.name}`, exact: true }).waitFor();
      assert.equal(await page.locator('fieldset:visible').count(), 6);
      for (const { id, reverse } of dimension.questions) {
        const label = options[reverse ? 4 - frequency[step] : frequency[step]];
        await page.locator(`#field-${id}`).getByText(label, { exact: true }).click();
      }
      if (step === 0) {
        await page.reload();
        assert.equal(await page.locator('input:checked').count(), 6);
        assert.match(await page.locator('#quiz-count').innerText(), /6 \/ 42/);
      }
      await page.getByRole('button', { name: step === 6 ? '查看报告' : '下一组' }).click();
    }

    await page.waitForURL('**/#results');
    assert.deepEqual(await page.locator('.score-list li b').evaluateAll((nodes) => nodes.map((node) => Number.parseInt(node.textContent, 10))), [100, 75, 50, 25, 0, 75, 50]);
    assert.equal(await page.locator('.insight').count(), 7);
    assert.equal(await page.locator('.report-reference tbody tr').count(), 5);
    await page.getByRole('button', { name: '复制提示词' }).click();
    await page.getByText('已复制。你可以选择一个 AI 并粘贴提示词。').waitFor();
    assert.match(await page.evaluate(() => window.copiedPrompt), /IQ（认知习惯）：100\/100/);
    await screenshot(page, 'report-desktop.png');

    await page.getByRole('link', { name: '查看评分说明' }).click();
    await page.getByRole('heading', { name: '怎么看这些分数？' }).waitFor();
    await page.locator('#method-back').click();
    await page.waitForURL('**/#results');
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: '重新测试' }).click();
    await page.waitForURL('**/#quiz');
    assert.match(await page.locator('#quiz-count').innerText(), /0 \/ 42/);
    assert.equal(await page.locator('input:checked').count(), 0);
    assert.deepEqual(errors, []);
    assert.deepEqual(remoteRequests, []);
  } finally { await context.close(); }
});

test('works at mobile widths and redirects a report without answers', async () => {
  const context = await browser.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
  try {
    const page = await context.newPage();
    const noOverflow = async () => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.goto(url);
    await noOverflow();
    await screenshot(page, 'home-mobile.png');
    await page.goto(`${url}#results`);
    await page.waitForURL('**/#quiz');
    await noOverflow();
    await page.getByRole('button', { name: 'TQ 技商' }).click();
    for (const { id } of sections.at(-1).questions) await page.locator(`#field-${id}`).getByText('有时', { exact: true }).click();
    await page.getByRole('button', { name: '查看报告' }).click();
    await page.getByRole('heading', { name: 'IQ · 智商', exact: true }).waitFor();
    assert.match(await page.getByRole('alert').innerText(), /还没作答/);
    await noOverflow();
    await page.setViewportSize({ width: 320, height: 680 });
    await noOverflow();
  } finally { await context.close(); }
});
