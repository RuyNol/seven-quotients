import { aiContexts, aiMinutes, bands, isAnswer, makeAiPrompt, makeQuiz, newSeed, normalizeAnswers, options, pageCount, pageSize, questions, scoreAnswers, sections, skipAnswer, skipLabel } from './model.mjs?v=3';

const get = (id) => document.getElementById(id);
const storageKey = 'seven-q-v3';
const views = ['home', 'quiz', 'results', 'method'];
const labels = { home: '七项能力自评', quiz: '答题', results: '观测报告', method: '评分说明' };
let saved;
try { saved = JSON.parse(sessionStorage.getItem(storageKey)); } catch { /* Storage is optional. */ }
let answers = normalizeAnswers(saved?.answers);
let step = Number.isInteger(saved?.step) && saved.step >= 0 && saved.step < pageCount ? saved.step : 0;
let seed = Number.isInteger(saved?.seed) && saved.seed >= 0 && saved.seed < 2 ** 32 ? saved.seed : newSeed();
let quiz = makeQuiz(seed);
let activeView;
let methodReturn = 'home';

function persist() {
  try { sessionStorage.setItem(storageKey, JSON.stringify({ answers, step, seed })); } catch { /* Keep this session usable. */ }
}

function creature(index) {
  return `<svg viewBox="0 0 104 126" focusable="false" aria-hidden="true">
    <defs><linearGradient id="glow-${index}" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="white" stop-opacity=".5"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient></defs>
    <ellipse cx="52" cy="115" rx="39" ry="6" fill="currentColor" opacity=".22"/>
    <path d="M51 37 Q49 22 61 15" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M62 6c.9 4.8 2.7 6.7 7.5 7.6-4.8.9-6.6 2.8-7.5 7.6-.9-4.8-2.7-6.7-7.5-7.6 4.8-.9 6.6-2.8 7.5-7.6Z" fill="#fff4d8"/>
    <path d="M42 100v10m20-10v10M28 79l-7 12m55-12 7 12" stroke="currentColor" stroke-width="11" stroke-linecap="round"/>
    <path d="M23 66a29 29 0 0 1 58 0l3 21c2 12-5 19-16 19H36c-11 0-18-7-16-19Z" fill="currentColor"/>
    <path d="M23 66a29 29 0 0 1 58 0l3 21c2 12-5 19-16 19H36c-11 0-18-7-16-19Z" fill="url(#glow-${index})"/>
    <path d="M23 80h58m-17 1 1 14" stroke="#17213e" opacity=".34" stroke-width="7" stroke-linecap="round"/>
    <ellipse cx="42" cy="58" rx="3.4" ry="4.2" fill="#20213a"/><ellipse cx="62" cy="58" rx="3.4" ry="4.2" fill="#20213a"/>
    <circle cx="43" cy="57" r="1" fill="white"/><circle cx="63" cy="57" r="1" fill="white"/>
    <path d="M48 68q4 4 8 0" stroke="#20213a" stroke-width="2.1" stroke-linecap="round" fill="none"/>
  </svg>`;
}

get('mascots').innerHTML = sections.map(({ id, color }, index) => `
  <div class="mascot" style="--tone:${color}">${creature(index)}<span>${id}</span></div>`).join('');
get('dimensions').innerHTML = sections.map(({ id, name, focus, color, icon, description }) => `
  <article class="dimension" style="--tone:${color}">
    <div class="dimension-top"><span aria-hidden="true" class="dimension-icon">${icon}</span><b>${id}</b></div>
    <h3>${name}</h3><span class="dimension-focus">${focus}</span><p>${description}</p>
  </article>`).join('');

function referenceTable() {
  return `<table class="reference-table"><thead><tr><th scope="col">题内得分</th><th scope="col">下一步可以试</th></tr></thead>
    <tbody>${bands.map(({ min, max, label, note }) => `<tr><th scope="row">${min}–${max}</th><td><strong>${label}</strong><br><span class="quiet">${note}</span></td></tr>`).join('')}</tbody></table>`;
}
get('method-reference').innerHTML = referenceTable();

function pageQuestions(index) {
  return quiz.order.slice(index * pageSize, (index + 1) * pageSize);
}

function updateProgress() {
  const done = Object.keys(answers).length;
  get('quiz-count').textContent = `已处理 ${done} / ${questions.length} 题`;
  get('quiz-progress').value = done;
  get('quiz-steps').querySelectorAll('button').forEach((button, index) => {
    const complete = pageQuestions(index).every(({ id }) => isAnswer(id, answers[id]));
    button.classList.toggle('done', complete);
    button.setAttribute('aria-label', `第 ${index + 1} 页${complete ? '，已处理' : ''}`);
  });
}

function setStep(index, missing) {
  step = index;
  persist();
  renderQuiz();
  get('question-group-title').focus();
  if (missing !== undefined) showQuizError(missing);
}

function showQuizError(index) {
  const error = get('quiz-error');
  const field = get(`field-${index}`);
  error.hidden = false;
  error.textContent = `这道题还没处理。选一个最像你的答案，或选「${skipLabel}」。`;
  const first = field.querySelector('input');
  first.setAttribute('aria-describedby', 'quiz-error');
  first.focus();
}

function renderQuestion(question, index) {
  const { id, kind, text, choices } = question;
  const scene = kind === 'scenario';
  const items = scene ? quiz.choiceOrder[id].map((value) => [value, choices[value]]) : options.map((label, value) => [value, label]);
  return `<fieldset class="question" id="field-${index}">
    <legend><span class="question-num">${String(step * pageSize + index + 1).padStart(2, '0')}</span><span class="question-kind">${scene ? '情境选择' : '近期行为'}</span>${text}</legend>
    <div class="options${scene ? ' scenario-options' : ''}">${[...items, [skipAnswer, skipLabel]].map(([value, label], displayIndex) => `
      <label${value === skipAnswer ? ' class="skip-option"' : ''}>
        <input type="radio" name="answer-${index}" value="${value === skipAnswer ? skipAnswer : displayIndex}" ${answers[id] === value ? 'checked' : ''}>
        <span>${label}</span></label>`).join('')}</div>
  </fieldset>`;
}

function renderQuiz() {
  const current = pageQuestions(step);
  persist();
  get('quiz-sheet').innerHTML = `
    <div class="progress-label"><span>第 ${step + 1} / ${pageCount} 页</span><b id="quiz-count"></b></div>
    <progress id="quiz-progress" class="quiz-progress" aria-label="问卷完成进度" max="${questions.length}"></progress>
    <nav id="quiz-steps" class="quiz-steps" aria-label="答题页码">${Array.from({ length: pageCount }, (_, index) => `
      <button type="button" data-step="${index}" ${index === step ? 'aria-current="step"' : ''}>${index + 1}</button>`).join('')}
    </nav>
    <div class="question-intro">
      <div><h2 id="question-group-title" tabindex="-1">第 ${step * pageSize + 1}–${step * pageSize + current.length} 题</h2><p>行为题按过去四周作答；情境题选你最可能先做的事。</p></div>
    </div>
    <form id="quiz-form">
      ${current.map(renderQuestion).join('')}
      <p class="quiz-error" id="quiz-error" role="alert" hidden></p>
      <div class="quiz-actions">
        <button class="button secondary" id="quiz-prev" type="button" ${step === 0 ? 'disabled' : ''}>← 上一页</button>
        <button class="button primary" type="submit">${step === pageCount - 1 ? '查看报告' : '下一页'} <span aria-hidden="true">→</span></button>
      </div>
    </form>`;
  updateProgress();
  get('quiz-steps').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-step]');
    if (button && Number(button.dataset.step) !== step) setStep(Number(button.dataset.step));
  });
  get('quiz-prev').addEventListener('click', () => { if (step > 0) setStep(step - 1); });
  get('quiz-form').addEventListener('change', (event) => {
    const input = event.target;
    if (!input.matches('input[type="radio"]')) return;
    const { id, kind } = current[Number(input.name.slice('answer-'.length))];
    const displayed = Number(input.value);
    answers[id] = input.value === skipAnswer ? skipAnswer : kind === 'scenario' ? quiz.choiceOrder[id][displayed] : displayed;
    const invalid = input.closest('fieldset').querySelector('input[aria-describedby="quiz-error"]');
    if (invalid) { invalid.removeAttribute('aria-describedby'); get('quiz-error').hidden = true; }
    persist();
    updateProgress();
  });
  get('quiz-form').addEventListener('submit', (event) => {
    event.preventDefault();
    get('quiz-form').querySelector('[aria-describedby]')?.removeAttribute('aria-describedby');
    const missing = current.findIndex(({ id }) => !isAnswer(id, answers[id]));
    if (missing >= 0) { showQuizError(missing); return; }
    if (step < pageCount - 1) { setStep(step + 1); return; }
    const firstMissing = quiz.order.findIndex(({ id }) => !isAnswer(id, answers[id]));
    if (firstMissing >= 0) {
      setStep(Math.floor(firstMissing / pageSize), firstMissing % pageSize);
      return;
    }
    location.hash = 'results';
  });
}

function radar(results) {
  const point = (index, scale) => {
    const angle = index * Math.PI * 2 / results.length - Math.PI / 2;
    return [(178 + Math.cos(angle) * scale).toFixed(2), (162 + Math.sin(angle) * scale).toFixed(2)];
  };
  const shape = (radii) => results.map((_, index) => point(index, radii(index)).join(',')).join(' ');
  const complete = results.every(({ score }) => score !== null);
  const plotPoint = (index) => point(index, 108 * results[index].score / 100);
  return `<svg class="radar" viewBox="0 0 356 316" aria-hidden="true" focusable="false">
    ${[27, 54, 81, 108].map((radius) => `<polygon class="radar-grid" points="${shape(() => radius)}"/>`).join('')}
    ${results.map((_, index) => `<line class="radar-grid" x1="178" y1="162" x2="${point(index,108)[0]}" y2="${point(index,108)[1]}"/>`).join('')}
    ${complete ? `<polygon class="radar-shape" points="${shape((index) => 108 * results[index].score / 100)}"/>` : results.map(({ score }, index) => {
      const next = (index + 1) % results.length;
      if (score === null || results[next].score === null) return '';
      const [x1, y1] = plotPoint(index);
      const [x2, y2] = plotPoint(next);
      return `<line class="radar-shape" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
    }).join('')}
    ${results.map(({ id, score, color }, index) => {
      const [labelX, labelY] = point(index, 135);
      const dot = score === null ? '' : `<circle cx="${plotPoint(index)[0]}" cy="${plotPoint(index)[1]}" r="4.5" fill="${color}"/>`;
      return `${dot}<text x="${labelX}" y="${labelY}" fill="${score === null ? '#9aa6c0' : color}" dominant-baseline="middle" text-anchor="middle">${id}</text>`;
    }).join('')}
  </svg>`;
}

function summaryText(results) {
  const available = results.filter(({ score }) => score !== null);
  if (!available.length) return `这次答题没有足够的线索给出维度分数。没遇过的情境不用补猜；可以先在日常里留意一周，或返回检查是否误选了「${skipLabel}」。`;
  const coverage = available.length < results.length ? `这次有 <strong>${available.length} 项</strong>可出分，其余留空，不按零分处理。` : '七个维度都已出分。';
  return `${coverage} 每项提示都对应一条作答线索，不代表能力高低。选一个与你这周生活有关的动作试试就好。`;
}

function renderInsight({ id, name, icon, score, answered, total, tag, color, limit, example, practice }) {
  const evidence = example
    ? `<p class="response-evidence"><strong>${example.kind === 'scenario' ? '假设情境的选择' : '过去四周的自报'}：</strong>${example.topic} →「${example.response}」${example.kind === 'scenario' ? '。这不代表实际发生过。' : ''}</p>`
    : '<p>有效题不足，暂不给出整项结论。未出分不代表做得不好。</p>';
  return `<article class="sheet insight" style="--tone:${color}" id="insight-${id}" tabindex="-1">
    <div class="insight-head"><span class="dimension-icon" aria-hidden="true">${icon}</span><h3>${id} · ${name}</h3><b>${score === null ? '未出分' : `${score}<small> / 100</small>`}</b></div>
    <p class="insight-focus">${tag} <span aria-hidden="true">·</span> ${answered}/${total} 题计分</p>
    ${evidence}
    <p><strong>别急着下结论：</strong>${limit}</p>
    ${!practice ? '' : `<div class="practice"><p><strong>一周小实验：</strong>${practice.action}</p>
    <p><strong>怎么知道试过：</strong>${practice.check}</p></div>`}
  </article>`;
}

function renderResults(results) {
  const hasMissing = results.some(({ score }) => score === null);
  get('report').innerHTML = `
    <div class="report-grid">
      <section class="sheet radar-card" aria-labelledby="radar-title">
        <p class="kicker">PROFILE / 0–100</p><h2 id="radar-title">七维雷达图</h2>
        ${radar(results)}<p class="quiet">${hasMissing ? '未出分的轴不画数据点，也不按 0 分计算。' : '刻度每圈 25 分，外圈为 100 分。'}</p>
      </section>
      <section class="sheet scores-card" aria-labelledby="scores-title">
        <h2 id="scores-title">七项得分与行为标签</h2><p class="quiet">标签来自一条作答线索，不是按分数套等级。点开看它对应什么行为。</p>
        <ul class="score-list">${results.map(({ id, name, score, color, tag }) => `
          <li style="--tone:${color}"><div><a href="#insight-${id}"><strong><span>${id}</span> ${name}</strong><span class="score-band">${tag}</span></a><b>${score === null ? '<small>未出分</small>' : `${score}<span class="sr-only"> 分（满分 100）</span>`}</b></div>
          ${score === null ? '' : `<div class="score-track" aria-hidden="true"><i style="--score:${score}%"></i></div>`}</li>`).join('')}</ul>
      </section>
    </div>
    <div class="section-heading report-heading"><div><p class="kicker">READOUT / 本地解析</p><h2>分数背后的行为</h2></div><div class="report-shortcuts"><a href="#ai-guide" class="back-link">用 AI 解读 ↓</a><a href="./references.html" class="back-link">查看研究来源 →</a></div></div>
    <section class="sheet summary-card" aria-label="报告概览"><p>${summaryText(results)}</p></section>
    <div class="insights">${results.map(renderInsight).join('')}</div>
    <div class="report-end">
      <section class="sheet report-reference" aria-labelledby="reference-title">
        <p class="kicker">REFERENCE / 参考区间</p><h2 id="reference-title">分数怎么用？</h2>
        <p class="quiet">这是站内行动参考，不是人群常模。要选具体练习，优先看各维度里对应的行为。</p>${referenceTable()}
      </section>
      <section class="sheet ai-card" id="ai-guide" tabindex="-1" aria-labelledby="ai-title">
        <p class="kicker">OPTIONAL / AI 解读</p><h2 id="ai-title">用 AI 制定一周计划</h2>
        <p>选一个生活场景和时间预算，让 AI 帮你提出两条可验证的行为假设、做一份七天小计划。提示词包含维度得分、计分题数和行为标签，不含题目或所选答案，不会自动发送。</p>
        <div class="ai-settings">
          <label>优先场景<select id="ai-context">${aiContexts.map((context) => `<option>${context}</option>`).join('')}</select></label>
          <label>每天用时<select id="ai-minutes">${aiMinutes.map((minutes) => `<option value="${minutes}" ${minutes === 10 ? 'selected' : ''}>${minutes} 分钟</option>`).join('')}</select></label>
        </div>
        <details><summary>查看或手动复制提示词</summary><textarea id="ai-prompt" aria-label="AI 解读提示词" readonly rows="8"></textarea></details>
        <div class="ai-actions"><button class="button primary" type="button" id="copy-prompt">复制提示词</button>
        <a class="button secondary" href="https://chat.deepseek.com/" target="_blank" rel="noopener noreferrer">打开 DeepSeek <span aria-hidden="true">↗</span></a></div>
        <p id="copy-status" class="copy-status" role="status"></p>
      </section>
    </div>
    <div class="restart-row"><button class="button secondary" id="restart" type="button">重新测试</button></div>`;
  const updatePrompt = () => {
    get('ai-prompt').value = makeAiPrompt(results, { context: get('ai-context').value, minutes: Number(get('ai-minutes').value) });
    get('copy-status').textContent = '';
  };
  updatePrompt();
  get('ai-context').addEventListener('change', updatePrompt);
  get('ai-minutes').addEventListener('change', updatePrompt);
  get('copy-prompt').addEventListener('click', async () => {
    const field = get('ai-prompt');
    const status = get('copy-status');
    try {
      await navigator.clipboard.writeText(field.value);
      status.textContent = '已复制。你可以选择一个 AI 并粘贴提示词。';
    } catch {
      field.closest('details').open = true;
      field.focus(); field.select();
      status.textContent = '自动复制不可用，提示词已选中，可以手动复制。';
    }
  });
  get('restart').addEventListener('click', () => {
    if (!window.confirm('清除本次答案，重新开始测试？')) return;
    answers = {};
    step = 0;
    seed = newSeed();
    quiz = makeQuiz(seed);
    get('report').replaceChildren();
    try { sessionStorage.removeItem(storageKey); } catch { /* No storage to clear. */ }
    location.hash = 'quiz';
  });
}

function route(focus = true) {
  let target = location.hash.slice(1);
  if (target === 'main') return; // Preserve the skip-link's native focus behavior.
  const reportAnchor = /^(ai-guide|insight-(IQ|EQ|SQ|AQ|MQ|PQ|TQ))$/.test(target) ? target : null;
  if (reportAnchor && activeView === 'results') {
    get(reportAnchor).focus({ preventScroll: true });
    return;
  }
  if (reportAnchor) target = 'results';
  if (!views.includes(target)) target = 'home';
  const results = (target === 'results' || target === 'home') ? scoreAnswers(answers) : null;
  if (target === 'results' && !results) {
    history.replaceState(null, '', '#quiz');
    target = 'quiz';
  }
  if (target === 'method' && activeView && activeView !== 'method') methodReturn = activeView;
  activeView = target;
  for (const view of views) get(view).hidden = view !== target;
  document.title = `七维观察室 · ${labels[target]}`;
  if (target === 'home') {
    get('start').href = results ? '#results' : '#quiz';
    get('start').firstChild.nodeValue = results ? '查看我的报告 ' : Object.keys(answers).length ? '继续测试 ' : '开始测试 ';
  } else if (target === 'quiz') renderQuiz();
  else if (target === 'results') renderResults(results);
  else get('method-back').href = `#${methodReturn}`;
  if (focus) {
    if (reportAnchor && target === 'results') {
      get(reportAnchor).focus({ preventScroll: true });
      get(reportAnchor).scrollIntoView();
    } else {
      get(`${target}-title`).focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }
}

window.addEventListener('hashchange', () => route());
if (location.hash === '#main') history.replaceState(null, '', '#home');
route(Boolean(location.hash));
