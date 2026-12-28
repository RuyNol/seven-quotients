import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { makeQuiz, options, pageCount, pageSize, skipAnswer } from '../docs/model.mjs';

const files = new Map([
  ['index.html', 'text/html; charset=utf-8'], ['app.mjs', 'text/javascript; charset=utf-8'],
  ['model.mjs', 'text/javascript; charset=utf-8'], ['style.css', 'text/css; charset=utf-8'], ['star.svg', 'image/svg+xml'],
  ['questionnaire.mjs', 'text/javascript; charset=utf-8'], ['references.html', 'text/html; charset=utf-8'],
  ['visits.mjs', 'text/javascript; charset=utf-8'],
]);
const prefix = '/seven-quotients/';
const productionSite = 'https://ruynol.github.io/seven-quotients/';
const counterUrl = 'https://abacus.jasoncameron.dev/hit/ruynol.github.io/seven-quotients-pageviews';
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

async function stubCounter(page, respond = () => ({ json: { value: 123 } })) {
  await page.route(counterUrl, async (route) => route.fulfill({
    headers: { 'access-control-allow-origin': '*' }, ...await respond(route.request()),
  }));
}

async function counterTestSite(page) {
  if (url !== productionSite) {
    // Serve the same fixtures at the real hostname to test the production-only guard offline.
    await page.route(`${productionSite}**`, async (route) => {
      const pathname = new URL(route.request().url()).pathname;
      const name = pathname.slice(prefix.length) || 'index.html';
      if (!files.has(name)) { await route.fulfill({ status: 404 }); return; }
      await route.fulfill({ contentType: files.get(name), body: await readFile(new URL(`../docs/${name}`, import.meta.url)) });
    });
  }
  return productionSite;
}

test('completes 70 shuffled items, preserves choices on reload, and scores correctly', async () => {
  const context = await browser.newContext({ viewport: { width: 1360, height: 930 } });
  try {
    await context.addInitScript(() => {
      // Exercise copy without touching the user's actual clipboard.
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => { window.copiedPrompt = text; } } });
    });
    const page = await context.newPage();
    await stubCounter(page);
    const errors = [];
    const remoteRequests = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('request', (request) => { if (!request.url().startsWith(url) && request.url() !== counterUrl) remoteRequests.push(request.url()); });
    await page.goto(url);
    await page.getByRole('heading', { name: '这次会观察什么？' }).waitFor();
    assert.equal(await page.locator('.dimension').count(), 7);
    await screenshot(page, 'home-desktop.png');
    await page.getByRole('link', { name: '开始测试' }).click();
    await page.getByRole('button', { name: '下一页' }).click();
    assert.match(await page.getByRole('alert').innerText(), /还没处理/);
    assert.equal(await page.locator(':focus').getAttribute('name'), 'answer-0');

    const seed = await page.evaluate(() => JSON.parse(sessionStorage.getItem('seven-q-v2')).seed);
    const { order, choiceOrder } = makeQuiz(seed);
    const points = { IQ: 4, EQ: 3, SQ: 2, AQ: 1, MQ: 0, PQ: 3, TQ: 2 };
    const scenePoints = { IQ: 3, EQ: 2, SQ: 1, AQ: 1, MQ: 0, PQ: 2, TQ: 1 };
    let sceneReloadChecked = false;
    for (let step = 0; step < pageCount; step++) {
      const first = step * pageSize;
      await page.getByRole('heading', { name: `第 ${first + 1}–${first + pageSize} 题`, exact: true }).waitFor();
      assert.equal(await page.locator('fieldset:visible').count(), pageSize);
      assert.equal(await page.locator('#quiz-steps').getByText(/IQ|EQ|SQ|AQ|MQ|PQ|TQ/).count(), 0);
      const current = order.slice(first, first + pageSize);
      for (const [index, { id, dimension, reverse, kind, choices, text }] of current.entries()) {
        const field = page.locator(`#field-${index}`);
        assert.ok((await field.locator('legend').innerText()).includes(text));
        let label;
        if (kind === 'scenario') {
          assert.deepEqual(await field.locator('label:not(.skip-option) span').allTextContents(), choiceOrder[id].map((value) => choices[value]));
          label = choices[scenePoints[dimension]];
        } else {
          label = options[reverse ? 4 - points[dimension] : points[dimension]];
        }
        assert.equal(await field.locator('input').first().getAttribute('name'), `answer-${index}`);
        await field.getByText(label, { exact: true }).click();
      }
      if (step === 0 || !sceneReloadChecked && current.some(({ kind }) => kind === 'scenario')) {
        const sceneChoices = await page.locator('.scenario-options label span').allTextContents();
        await page.reload();
        assert.equal(await page.locator('input:checked').count(), pageSize);
        assert.equal(await page.locator('#quiz-count').innerText(), `已处理 ${first + pageSize} / 70 题`);
        assert.deepEqual(await page.locator('.scenario-options label span').allTextContents(), sceneChoices);
        if (sceneChoices.length) sceneReloadChecked = true;
      }
      await page.getByRole('button', { name: step === pageCount - 1 ? '查看报告' : '下一页' }).click();
    }

    await page.waitForURL('**/#results');
    await page.getByRole('heading', { name: '七项得分与行为标签' }).waitFor();
    assert.equal(sceneReloadChecked, true);
    assert.deepEqual(await page.locator('.score-list li b').evaluateAll((nodes) => nodes.map((node) => Number.parseInt(node.textContent, 10))), [100, 73, 47, 27, 0, 73, 47]);
    assert.equal(await page.locator('.insight').count(), 7);
    assert.equal(await page.locator('.facet-list li').count(), 21);
    assert.equal(await page.locator('.report-reference tbody tr').count(), 4);
    await page.locator('.score-list a').first().click();
    await page.waitForURL('**/#insight-IQ');
    await page.getByRole('link', { name: '用 AI 解读' }).click();
    await page.waitForURL('**/#ai-guide');
    await page.getByLabel('优先场景').selectOption('朋友与合作');
    await page.getByLabel('每天用时').selectOption('5');
    await page.getByRole('button', { name: '复制提示词' }).click();
    await page.getByText('已复制。你可以选择一个 AI 并粘贴提示词。').waitFor();
    const prompt = await page.evaluate(() => window.copiedPrompt);
    assert.match(prompt, /IQ｜日常认知习惯：100\/100/);
    assert.match(prompt, /朋友与合作.*5 分钟/);
    assert.ok(order.every(({ text }) => !prompt.includes(text)));
    await screenshot(page, 'v2-report-desktop.png');

    await page.getByRole('link', { name: '评分说明', exact: true }).click();
    await page.getByRole('heading', { name: '怎么看这些分数？' }).waitFor();
    await page.locator('#method-back').click();
    await page.waitForURL('**/#results');
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: '重新测试' }).click();
    await page.waitForURL('**/#quiz');
    await page.getByRole('heading', { name: '第 1–5 题', exact: true }).waitFor();
    assert.match(await page.locator('#quiz-count').innerText(), /0 \/ 70/);
    assert.equal(await page.locator('input:checked').count(), 0);
    const newSeed = await page.evaluate(() => JSON.parse(sessionStorage.getItem('seven-q-v2')).seed);
    assert.notEqual(seed, newSeed);
    assert.deepEqual(errors, []);
    assert.deepEqual(remoteRequests, []);
  } finally { await context.close(); }
});

test('works at mobile widths and redirects a report without answers', async () => {
  const context = await browser.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
  try {
    const page = await context.newPage();
    await stubCounter(page);
    const noOverflow = async () => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.goto(url);
    await noOverflow();
    await screenshot(page, 'home-mobile.png');
    await page.goto(`${url}#results`);
    await page.waitForURL('**/#quiz');
    await noOverflow();
    await page.getByRole('button', { name: '第 14 页', exact: true }).click();
    for (const field of await page.locator('fieldset:visible').all()) await field.getByText('不适用 / 不确定', { exact: true }).click();
    await page.getByRole('button', { name: '查看报告' }).click();
    await page.getByRole('heading', { name: '第 1–5 题', exact: true }).waitFor();
    assert.match(await page.getByRole('alert').innerText(), /还没处理/);
    assert.equal(await page.locator(':focus').getAttribute('name'), 'answer-0');
    await noOverflow();
    await page.setViewportSize({ width: 320, height: 680 });
    await noOverflow();
    await page.getByRole('link', { name: '研究来源', exact: true }).first().click();
    await page.waitForURL('**/references.html');
    assert.equal(await page.locator('.source-card').count(), 7);
    assert.equal(await page.locator('.source-list a[target="_blank"][rel="noopener noreferrer"]').count(), 9);
    await noOverflow();
    await screenshot(page, 'v2-references-mobile.png');
    await page.goBack();
    await page.waitForURL('**/#quiz');
    const seed = await page.evaluate(() => JSON.parse(sessionStorage.getItem('seven-q-v2')).seed);
    const { order } = makeQuiz(seed);
    await page.evaluate(({ ids, skip }) => {
      const state = JSON.parse(sessionStorage.getItem('seven-q-v2'));
      state.answers = Object.fromEntries(ids.map((id) => [id, id.startsWith('IQ-') ? skip : 1]));
      sessionStorage.setItem('seven-q-v2', JSON.stringify(state));
    }, { ids: order.map(({ id }) => id), skip: skipAnswer });
    await page.reload();
    await page.evaluate(() => { location.hash = 'results'; });
    await page.getByRole('heading', { name: '你的七维观测报告' }).waitFor();
    assert.match(await page.locator('.score-list li').first().innerText(), /未出分/);
    assert.equal(await page.locator('.radar circle').count(), 6);
    await noOverflow();
  } finally { await context.close(); }
});

test('footer uses one shared counter per page load and sends no referral, cookies, or quiz data', async () => {
  const context = await browser.newContext();
  try {
    await context.addCookies([{ name: 'test_cookie', value: 'do-not-share', url: new URL(counterUrl).origin, sameSite: 'None', secure: true }]);
    const page = await context.newPage();
    const origin = await counterTestSite(page);
    const requests = [];
    await stubCounter(page, async (request) => {
      requests.push({ method: request.method(), body: request.postData(), headers: await request.allHeaders(), url: request.url() });
      return { json: { value: 1233 + requests.length } };
    });
    await page.goto(origin);
    await page.locator('[data-site-visits]').getByText('1,234 次', { exact: true }).waitFor();
    await page.getByRole('link', { name: '开始测试' }).click();
    await page.locator('#quiz-form').waitFor();
    await page.locator('fieldset').first().locator('label').first().click();
    assert.equal(requests.length, 1);
    await page.reload();
    await page.locator('[data-site-visits]').getByText('1,235 次', { exact: true }).waitFor();
    await page.getByRole('link', { name: '研究来源', exact: true }).first().click();
    await page.locator('[data-site-visits]').getByText('1,236 次', { exact: true }).waitFor();
    assert.equal(requests.length, 3);
    for (const request of requests) {
      assert.equal(request.url, counterUrl);
      assert.equal(request.method, 'GET');
      assert.equal(request.body, null);
      assert.equal(request.headers.referer, undefined);
      assert.equal(request.headers.cookie, undefined);
    }
  } finally { await context.close(); }
});

test('footer count fails gracefully and is skipped when browser privacy opt-out is set', async () => {
  const context = await browser.newContext({ viewport: { width: 320, height: 680 } });
  try {
    const page = await context.newPage();
    const origin = await counterTestSite(page);
    let hits = 0;
    await stubCounter(page, () => { hits++; return { status: 503, json: { error: 'offline' } }; });
    await page.goto(origin);
    await page.locator('[data-site-visits]').getByText('暂不可用', { exact: true }).waitFor();
    await page.getByRole('link', { name: '开始测试' }).click();
    await page.locator('#quiz-form').waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }));
    await page.reload();
    assert.equal(await page.locator('[data-site-visits]').isVisible(), false);
    assert.equal(hits, 1);
  } finally { await context.close(); }
});
