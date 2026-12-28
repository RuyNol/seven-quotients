const productionOrigin = 'https://ruynol.github.io';
const counterBase = 'https://abacus.jasoncameron.dev/hit/ruynol.github.io/';
const counters = new Map([
  ['/seven-quotients/', 'seven-quotients-pageviews'],
  ['/seven-quotients/index.html', 'seven-quotients-pageviews'],
  ['/seven-quotients/references.html', 'seven-quotients-pageviews'],
  ['/seven-quotients/yin.html', 'seven-quotients-edition-b-pageviews'],
]);

async function showVisits() {
  const badge = document.querySelector('[data-site-visits]');
  const counter = counters.get(location.pathname);
  if (!badge || location.origin !== productionOrigin || !counter || navigator.globalPrivacyControl === true || navigator.doNotTrack === '1') return;

  badge.hidden = false;
  const value = badge.querySelector('span');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    // Only the fixed public counter identifier is sent; no quiz data or page URL.
    const response = await fetch(`${counterBase}${counter}`, {
      cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', signal: controller.signal,
    });
    if (!response.ok) throw new Error('Counter unavailable');
    const { value: count } = await response.json();
    if (!Number.isSafeInteger(count) || count < 1) throw new Error('Invalid counter response');
    value.textContent = `${count.toLocaleString('zh-CN')} 次`;
  } catch {
    value.textContent = '暂不可用';
  } finally {
    clearTimeout(timeout);
  }
}

// One fetch per document load. Quiz steps and hash navigation do not ping it.
void showVisits();
