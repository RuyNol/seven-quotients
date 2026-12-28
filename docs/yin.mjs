import { createYinQuiz, scoreYinQuiz, YIN_MIN_ANSWERS } from './yin-model.mjs';

const $ = (id) => document.getElementById(id);
const gate = $('yin-gate');
const quiz = $('yin-quiz');
const results = $('yin-results');
const enter = $('yin-enter');
const loadNote = $('yin-load-note');
const form = $('yin-form');
const questionTitle = $('yin-question');
const choices = $('yin-choices');
const error = $('yin-question-error');
const skipNote = $('yin-skip-note');
const previous = $('yin-previous');
const next = $('yin-next');
const restartDialog = $('yin-restart-dialog');

const paceLabels = [
  ['慢车道兜风', '你的选择偏含蓄，喜欢让梗和好感慢慢浮出来。'],
  ['红灯也能听歌', '你的选择在认真和玩笑之间切换，偶尔也会接个梗。'],
  ['双关挂挡', '你的选择偏向听懂暗示、接住玩笑，也愿意聊聊新点子。'],
  ['直球巡航', '你的选择偏直白、爱接梗，也对新点子好奇。接得住梗不等于同意下一步。'],
];

const styles = {
  speed: { mark: '◈', labels: [
    ['字面阅读派', '你的第一反应偏字面，不急着另找一层意思。'],
    ['语境雷达', '会不会想到双关，取决于当时的语气和场合。'],
    ['双关接收器', '你的选择常能听出暗示，但未必每次都接梗。'],
    ['脑内字幕组', '你的选择偏向快速听出双关，也爱顺手想个下文。'],
  ] },
  flirt: { mark: '✧', labels: [
    ['低调发信号', '不太爱用暗示或玩笑，关系明朗一点更自在。'],
    ['轻轻抛梗', '愿意偶尔调节一下气氛，留给对方轻松接话的空间。'],
    ['气氛点灯人', '互动有来有回时，愿意用俏皮话表达好感。'],
    ['好感开麦', '偏爱有趣而明显的表达；有来有回也不等于同意。'],
  ] },
  explore: { mark: '✦', labels: [
    ['固定座位派', '熟悉的互动方式会让你更放松。'],
    ['偶尔拆盲盒', '愿意偶尔试试不同的表达方式，不必改变自己喜欢的节奏。'],
    ['给好奇留个座', '倾向把新点子聊一聊，再决定是否一起尝试。'],
    ['点子随身带', '你更常选开放讨论；能不能一起试，由双方共同决定。'],
  ] },
  care: { mark: '◎', labels: [
    ['先停一下 / 尊重反馈', '先停下、听清对方的反馈，再决定要不要继续。不确定就不继续。'],
    ['留一点确认时间', '别只靠猜：问清楚意愿，也给双方都留出说不的空间。'],
    ['问一句，再往前', '你在这些情境里倾向于开口确认，意愿改变时也记得再问。'],
    ['给对方留足空间', '你的选择更常给双方明确表达、随时改变主意的空间。'],
  ] },
};

let dimensions;
let questions = [];
let position = 0;
let loadGeneration = 0;
const answers = new Map();

function show(view, focusTarget) {
  for (const candidate of [gate, quiz, results]) candidate.hidden = candidate !== view;
  if (focusTarget) {
    window.scrollTo(0, 0);
    focusTarget.focus({ preventScroll: true });
  }
}

function countsText({ answered, skipped }) {
  return `已作答 ${answered} · 已跳过 ${skipped}`;
}

function updateCounts() {
  $('yin-progress-counts').textContent = countsText(scoreYinQuiz(questions, answers));
}

function setError(message = '') {
  if (error.textContent !== message) error.textContent = message;
  for (const input of choices.querySelectorAll('input')) {
    if (message) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', error.id);
    } else {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
  }
}

function showQuestion() {
  const question = questions[position];
  const selected = answers.get(question.id);
  $('yin-progress-label').textContent = `第 ${position + 1} / ${questions.length} 题`;
  $('yin-progress').max = questions.length;
  $('yin-progress').value = position + 1;
  questionTitle.textContent = question.text;
  choices.replaceChildren(...question.choices.map(({ text }, index) => {
    const option = document.createElement('label');
    option.className = 'yin-choice';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'choice';
    input.value = String(index);
    input.checked = selected === index;
    const letter = document.createElement('span');
    letter.className = 'yin-choice-letter';
    letter.textContent = 'ABCD'[index];
    letter.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = text;
    option.append(input, letter, label);
    return option;
  }));
  previous.disabled = position === 0;
  next.textContent = position === questions.length - 1 ? '查看报告 →' : '下一题 →';
  skipNote.hidden = selected !== null;
  setError();
  updateCounts();
  show(quiz, questionTitle);
}

function startQuiz() {
  questions = createYinQuiz(dimensions);
  answers.clear();
  $('yin-report-cards').replaceChildren();
  $('yin-overall-label').textContent = '';
  $('yin-overall-copy').textContent = '';
  $('yin-report-counts').textContent = '';
  position = 0;
  showQuestion();
}

function advance() {
  if (position === questions.length - 1) {
    showReport();
  } else {
    position += 1;
    showQuestion();
  }
}

function band(score) {
  return Math.min(3, Math.floor(score * 4));
}

function reportCard({ id, answered, skipped, score, hasZero }) {
  const { name, description } = dimensions.find((dimension) => dimension.id === id);
  const { mark, labels } = styles[id];
  const card = document.createElement('article');
  card.className = `yin-report-card sheet yin-report-card-${id}`;
  const heading = document.createElement('h3');
  const icon = document.createElement('span');
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = mark;
  heading.append(icon, name);
  const tag = document.createElement('p');
  tag.className = 'yin-card-label';
  const copy = document.createElement('p');
  copy.className = 'yin-card-copy';
  if (score === null) {
    tag.textContent = '暂不贴标签';
    copy.textContent = `至少作答 ${YIN_MIN_ANSWERS} 题才显示标签。`;
    if (id === 'care' && hasZero) copy.textContent += ` ${labels[0].join('：')}`;
  } else {
    const [label, caption] = labels[id === 'care' && hasZero ? 0 : band(score)];
    tag.textContent = label;
    copy.textContent = caption;
  }
  const meta = document.createElement('p');
  meta.className = 'yin-card-meta';
  meta.textContent = `作答 ${answered} / 6${skipped ? ` · 跳过 ${skipped}` : ''}`;
  const scope = document.createElement('p');
  scope.className = 'yin-card-description';
  scope.textContent = description;
  card.append(heading, scope, tag, copy, meta);
  return card;
}

function showReport() {
  const report = scoreYinQuiz(questions, answers);
  const [label, copy] = report.overall === null
    ? ['这次先不贴标签', '前三项风格维度各至少作答 4 题才会生成车速标签。跳过的题不计分。']
    : paceLabels[band(report.overall)];
  $('yin-overall-label').textContent = label;
  $('yin-overall-copy').textContent = copy;
  $('yin-report-counts').textContent = `${countsText(report)}。仅供娱乐；不推测真实经历，不排名，也不作诊断。`;
  $('yin-report-cards').replaceChildren(...report.dimensions.map(reportCard));
  show(results, $('yin-results-title'));
}

enter.addEventListener('click', async () => {
  const generation = ++loadGeneration;
  enter.disabled = true;
  loadNote.textContent = '正在准备测试…';
  try {
    const { yinDimensions } = await import('./yin-questions.mjs');
    if (generation !== loadGeneration) return;
    dimensions = yinDimensions;
    startQuiz();
    loadNote.textContent = '';
  } catch {
    if (generation !== loadGeneration) return;
    loadNote.textContent = '没能打开问卷，请刷新页面重试，或返回首页。';
    enter.disabled = false;
    enter.focus();
  }
});

choices.addEventListener('change', (event) => {
  const { target } = event;
  if (!(target instanceof HTMLInputElement) || target.name !== 'choice' || !target.checked) return;
  answers.set(questions[position].id, Number(target.value));
  skipNote.hidden = true;
  setError();
  updateCounts();
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (quiz.hidden) return;
  if (!answers.has(questions[position].id)) {
    setError('请选择一项，或点「跳过此题」。');
    choices.querySelector('input')?.focus();
    return;
  }
  advance();
});

$('yin-skip').addEventListener('click', () => {
  answers.set(questions[position].id, null);
  advance();
});

previous.addEventListener('click', () => {
  if (position === 0) return;
  position -= 1;
  showQuestion();
});

$('yin-review').addEventListener('click', showQuestion);
for (const id of ['yin-quiz-restart', 'yin-restart']) {
  $(id).addEventListener('click', () => restartDialog.showModal());
}
$('yin-cancel-restart').addEventListener('click', () => restartDialog.close());
$('yin-confirm-restart').addEventListener('click', () => {
  restartDialog.close();
  startQuiz();
});

function resetGate() {
  loadGeneration += 1;
  if (restartDialog.open) restartDialog.close();
  dimensions = undefined;
  questions = [];
  position = 0;
  answers.clear();
  questionTitle.textContent = '';
  choices.replaceChildren();
  $('yin-progress-counts').textContent = '';
  $('yin-report-cards').replaceChildren();
  $('yin-overall-label').textContent = '';
  $('yin-overall-copy').textContent = '';
  $('yin-report-counts').textContent = '';
  loadNote.textContent = '';
  enter.disabled = false;
  show(gate);
}

// Browsers can retain the document in their back-forward cache when it is left.
window.addEventListener('pagehide', resetGate);
window.addEventListener('pageshow', (event) => {
  if (event.persisted) resetGate();
});

enter.hidden = false;
