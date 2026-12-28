import { bands, isAnswer, makeAiPrompt, normalizeAnswers, options, questions, scoreAnswers, sections } from './model.mjs';

const get = (id) => document.getElementById(id);
const storageKey = 'seven-q-v1';
const views = ['home', 'quiz', 'results', 'method'];
const labels = { home: '七项能力自评', quiz: '答题', results: '观测报告', method: '评分说明' };
let saved;
try { saved = JSON.parse(sessionStorage.getItem(storageKey)); } catch { /* Storage is optional. */ }
let answers = normalizeAnswers(saved?.answers);
let step = Number.isInteger(saved?.step) && sections[saved.step] ? saved.step : 0;
let activeView;
let methodReturn = 'home';

function persist() {
  try { sessionStorage.setItem(storageKey, JSON.stringify({ answers, step })); } catch { /* Keep this session usable. */ }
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
  return `<table class="reference-table"><thead><tr><th scope="col">得分</th><th scope="col">行为频率参考</th></tr></thead>
    <tbody>${bands.map(({ min, max, label }) => `<tr><th scope="row">${min}–${max}</th><td>${label}</td></tr>`).join('')}</tbody></table>`;
}
get('method-reference').innerHTML = referenceTable();

function updateProgress() {
  const done = Object.keys(answers).length;
  get('quiz-count').textContent = `已答 ${done} / ${questions.length} 题`;
  get('quiz-progress').value = done;
  get('quiz-steps').querySelectorAll('button').forEach((button, index) => {
    const complete = sections[index].questions.every(({ id }) => isAnswer(answers[id]));
    button.classList.toggle('done', complete);
    button.setAttribute('aria-label', `${sections[index].id} ${sections[index].name}${complete ? '，已答完' : ''}`);
  });
}

function setStep(index, missing) {
  step = index;
  persist();
  renderQuiz();
  get('question-group-title').focus();
  if (missing) showQuizError(missing);
}

function showQuizError(id) {
  const error = get('quiz-error');
  const field = document.getElementById(`field-${id}`);
  error.hidden = false;
  error.textContent = '这道题还没作答，请先选一个最贴近实际情况的选项。';
  const first = field.querySelector('input');
  first.setAttribute('aria-describedby', 'quiz-error');
  first.focus();
}

function renderQuiz() {
  const current = sections[step];
  get('quiz-sheet').innerHTML = `
    <div class="progress-label"><span>第 ${step + 1} / ${sections.length} 组</span><b id="quiz-count"></b></div>
    <progress id="quiz-progress" class="quiz-progress" aria-label="问卷完成进度" max="${questions.length}"></progress>
    <div id="quiz-steps" class="quiz-steps" aria-label="切换维度">${sections.map(({ id, color }, index) => `
      <button type="button" data-step="${index}" style="--tone:${color}" ${index === step ? 'aria-current="step"' : ''}>${id}</button>`).join('')}
    </div>
    <div class="question-intro" style="--tone:${current.color}">
      <span class="dimension-icon" aria-hidden="true">${current.icon}</span>
      <div><h2 id="question-group-title" tabindex="-1">${current.id} · ${current.name}</h2><p>${current.description}</p></div>
    </div>
    <form id="quiz-form">
      ${current.questions.map(({ id, text }, index) => `<fieldset class="question" id="field-${id}">
        <legend><span class="question-num">${String(step * 6 + index + 1).padStart(2, '0')}</span>${text}</legend>
        <div class="options">${options.map((label, value) => `<label>
          <input type="radio" name="${id}" value="${value}" ${answers[id] === value ? 'checked' : ''}>
          <span>${label}</span></label>`).join('')}</div>
      </fieldset>`).join('')}
      <p class="quiz-error" id="quiz-error" role="alert" hidden></p>
      <div class="quiz-actions">
        <button class="button secondary" id="quiz-prev" type="button" ${step === 0 ? 'disabled' : ''}>← 上一组</button>
        <button class="button primary" type="submit">${step === sections.length - 1 ? '查看报告' : '下一组'} <span aria-hidden="true">→</span></button>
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
    answers[input.name] = Number(input.value);
    const invalid = input.closest('fieldset').querySelector('input[aria-describedby="quiz-error"]');
    if (invalid) { invalid.removeAttribute('aria-describedby'); get('quiz-error').hidden = true; }
    persist();
    updateProgress();
  });
  get('quiz-form').addEventListener('submit', (event) => {
    event.preventDefault();
    get('quiz-form').querySelector('[aria-describedby]')?.removeAttribute('aria-describedby');
    const missing = current.questions.find(({ id }) => !isAnswer(answers[id]));
    if (missing) { showQuizError(missing.id); return; }
    if (step < sections.length - 1) { setStep(step + 1); return; }
    const firstMissing = sections.findIndex(({ questions: sectionQuestions }) => sectionQuestions.some(({ id }) => !isAnswer(answers[id])));
    if (firstMissing >= 0) {
      setStep(firstMissing, sections[firstMissing].questions.find(({ id }) => !isAnswer(answers[id])).id);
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
  return `<svg class="radar" viewBox="0 0 356 316" aria-hidden="true" focusable="false">
    ${[27, 54, 81, 108].map((radius) => `<polygon class="radar-grid" points="${shape(() => radius)}"/>`).join('')}
    ${results.map((_, index) => `<line class="radar-grid" x1="178" y1="162" x2="${point(index,108)[0]}" y2="${point(index,108)[1]}"/>`).join('')}
    <polygon class="radar-shape" points="${shape((index) => 108 * results[index].score / 100)}"/>
    ${results.map(({ id, score, color }, index) => {
      const [x, y] = point(index, 108 * score / 100);
      const [labelX, labelY] = point(index, 135);
      return `<circle cx="${x}" cy="${y}" r="4.5" fill="${color}"/><text x="${labelX}" y="${labelY}" fill="${color}" dominant-baseline="middle" text-anchor="middle">${id}</text>`;
    }).join('')}
  </svg>`;
}

function summaryText(results) {
  const top = Math.max(...results.map(({ score }) => score));
  const bottom = Math.min(...results.map(({ score }) => score));
  const names = (score) => results.filter((item) => item.score === score).map(({ id, name }) => `${id} ${name}`).join('、');
  if (top === bottom) return `七项都是 <strong>${top}</strong> 分，没有明显的高低差异。可以从你最想改变的一项开始，选一个可观察的小行为试一周。`;
  if (top - bottom <= 5) return `七项分数集中在 <strong>${bottom}–${top}</strong> 分，差距很小，不建议据此区分强弱。可以选最贴近近期需求的一项做练习。`;
  return `在这次自评中，<strong>${names(top)}</strong>所涵盖的行为报告得更频繁（${top} 分），<strong>${names(bottom)}</strong>相对少一些（${bottom} 分）。这不等同于能力差距；如果后者对你重要，可以从下面的一个小练习开始。`;
}

function renderResults(results) {
  get('report').innerHTML = `
    <div class="report-grid">
      <section class="sheet radar-card" aria-labelledby="radar-title">
        <p class="kicker">PROFILE / 0–100</p><h2 id="radar-title">七维雷达图</h2>
        ${radar(results)}<p class="quiet">刻度每圈 25 分，外圈为 100 分。</p>
      </section>
      <section class="sheet scores-card" aria-labelledby="scores-title">
        <h2 id="scores-title">七项得分</h2><p class="quiet">下方标签为行为频率参考，不是百分位。</p>
        <ul class="score-list">${results.map(({ id, name, score, color, band }) => `
          <li style="--tone:${color}"><div><strong><span>${id}</span> ${name}</strong><span class="score-band">${band.label}</span><b>${score}<span class="sr-only"> 分（满分 100）</span></b></div>
          <div class="score-track" aria-hidden="true"><i style="--score:${score}%"></i></div></li>`).join('')}</ul>
      </section>
    </div>
    <div class="section-heading report-heading"><div><p class="kicker">READOUT / 本地解析</p><h2>分数背后的行为</h2></div><a href="#method" class="back-link">查看评分说明 →</a></div>
    <section class="sheet summary-card" aria-label="报告概览"><p>${summaryText(results)}</p></section>
    <div class="insights">${results.map(({ id, name, icon, band, focus, score, color, strengths, practice }) => `
      <article class="sheet insight" style="--tone:${color}">
        <div class="insight-head"><span class="dimension-icon" aria-hidden="true">${icon}</span><h3>${id} · ${name}</h3><b>${score}</b></div>
        <p class="insight-focus">${focus} <span aria-hidden="true">/</span> ${band.label}</p>
        <p>${band.note}</p>
        <p><strong>观察重点：</strong>${strengths}</p>
        <p class="practice"><strong>一周练习：</strong>${practice}</p>
      </article>`).join('')}</div>
    <div class="report-end">
      <section class="sheet report-reference" aria-labelledby="reference-title">
        <p class="kicker">REFERENCE / 参考区间</p><h2 id="reference-title">频率对照</h2>
        <p class="quiet">每个维度都用同一张频率对照表。</p>${referenceTable()}
      </section>
      <section class="sheet ai-card" aria-labelledby="ai-title">
        <p class="kicker">OPTIONAL / AI 解读</p><h2 id="ai-title">用 AI 制定一周计划</h2>
        <p>复制本站生成的提示词，再粘贴到你常用的 AI。提示词只包含七项得分和频率标签，不会自动发送。</p>
        <details><summary>查看或手动复制提示词</summary><textarea id="ai-prompt" aria-label="AI 解读提示词" readonly rows="8"></textarea></details>
        <div class="ai-actions"><button class="button primary" type="button" id="copy-prompt">复制提示词</button>
        <a class="button secondary" href="https://chat.deepseek.com/" target="_blank" rel="noopener noreferrer">打开 DeepSeek <span aria-hidden="true">↗</span></a></div>
        <p id="copy-status" class="copy-status" role="status"></p>
      </section>
    </div>
    <div class="restart-row"><button class="button secondary" id="restart" type="button">重新测试</button></div>`;
  get('ai-prompt').value = makeAiPrompt(results);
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
    get('report').replaceChildren();
    try { sessionStorage.removeItem(storageKey); } catch { /* No storage to clear. */ }
    location.hash = 'quiz';
  });
}

function route(focus = true) {
  let target = location.hash.slice(1);
  if (target === 'main') return; // Preserve the skip-link's native focus behavior.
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
    get(`${target}-title`).focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

window.addEventListener('hashchange', () => route());
if (location.hash === '#main') history.replaceState(null, '', '#home');
route(Boolean(location.hash));
