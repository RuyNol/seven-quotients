import { dimensions } from './questionnaire.mjs';

export const pageSize = 5;
export const minDimensionAnswers = 7;
export const minFacetAnswers = 2;
export const skipAnswer = 'na';
export const options = ['几乎没有', '少数时候', '有时', '多数时候', '几乎每次'];

export const bands = [
  { min: 0, max: 39, label: '从一个动作开始', note: '选择一个容易遇到的情境，先试一次。' },
  { min: 40, max: 64, label: '尝试固定触发点', note: '把想练的动作接到每天都可能发生的一件事后。' },
  { min: 65, max: 84, label: '留意哪些场景例外', note: '回顾在什么条件下比较容易做、什么时候需要提示。' },
  { min: 85, max: 100, label: '观察习惯能否迁移', note: '试着把已有做法用到另一个合适的新场景。' },
];

export const sections = dimensions.map(({ items, ...dimension }) => ({
  ...dimension,
  questions: items.map((item, index) => ({ ...item, dimension: dimension.id, id: `${dimension.id}-${index + 1}` })),
}));
export const questions = sections.flatMap((dimension) => dimension.questions);
export const pageCount = Math.ceil(questions.length / pageSize);
export const aiContexts = ['日常通用', '学习与备考', '实习与工作', '朋友与合作', '数字生活'];
export const aiMinutes = [5, 10, 15];
const byId = new Map(questions.map((question) => [question.id, question]));

export function newSeed() {
  return Math.floor(Math.random() * 2 ** 32);
}

// The seed keeps shuffling stable across refreshes; it is not a security mechanism.
export function makeQuiz(seed) {
  let state = seed >>> 0;
  const random = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const shuffled = (items) => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const pools = sections.map((section) => shuffled(section.questions));
  const order = [];
  for (let round = 0; round < sections[0].questions.length; round++) {
    const batch = shuffled(pools.map((pool) => pool[round]));
    if (order.at(-1)?.dimension === batch[0].dimension) [batch[0], batch[1]] = [batch[1], batch[0]];
    order.push(...batch);
  }
  const choiceOrder = Object.fromEntries(questions.filter(({ kind }) => kind === 'scenario').map((question) => [
    question.id, shuffled(question.choices.map((_, index) => index)),
  ]));
  return { order, choiceOrder };
}

export function isAnswer(id, value) {
  const question = byId.get(id);
  if (!question) return false;
  if (value === skipAnswer) return true;
  return Number.isInteger(value) && value >= 0 && value < (question.choices ?? options).length;
}

export function normalizeAnswers(input) {
  return Object.fromEntries(questions.filter(({ id }) => isAnswer(id, input?.[id])).map(({ id }) => [id, input[id]]));
}

function itemPoints(question, value) {
  if (!isAnswer(question.id, value) || value === skipAnswer) return null;
  if (question.kind === 'scenario') return value * 4 / (question.choices.length - 1);
  return question.reverse ? 4 - value : value;
}

function roundedScore(items) {
  return items.length ? Math.round(25 * items.reduce((total, item) => total + item.points, 0) / items.length) : null;
}

function findExample(items, high) {
  const ranked = [...items].sort((left, right) => (
    (high ? right.points - left.points : left.points - right.points)
      || Number(left.question.kind === 'scenario') - Number(right.question.kind === 'scenario')
  ));
  const first = ranked[0];
  if (!first) return null;
  const { question, answer } = first;
  return {
    kind: question.kind,
    topic: question.evidence,
    response: question.kind === 'scenario' ? question.choices[answer] : options[answer],
  };
}

function describeProfile(dimension, score, facets) {
  if (score === null) return { tag: '这项线索暂不够', kind: 'missing', strong: null, next: null };
  const ranked = [...facets].sort((a, b) => b.score - a.score);
  const [first, second, last] = ranked;
  const range = first.score - last.score;
  if (last.score >= 65 && range < 15) {
    return { tag: dimension.balancedTag, kind: 'balanced', strong: null, next: null, example: first.positiveExample, practiceFacet: last };
  }
  if (first.score >= 70 && first.score - second.score >= 12) {
    return { tag: first.tag, kind: 'strong', strong: first, next: range >= 15 && last.score < 75 ? last : null };
  }
  if (range >= 15) return { tag: `可先练「${last.label}」`, kind: 'focus', strong: null, next: last };
  // A small spread does not justify calling one facet weaker. Offer the first as a starting point.
  const practiceFacet = facets[0];
  return { tag: `可从「${practiceFacet.label}」试起`, kind: 'even', strong: null, next: null, practiceFacet };
}

export function scoreAnswers(answers) {
  if (questions.some(({ id }) => !isAnswer(id, answers?.[id]))) return null;
  return sections.map((dimension) => {
    const graded = dimension.questions.map((question) => ({
      question, answer: answers[question.id], points: itemPoints(question, answers[question.id]),
    })).filter(({ points }) => points !== null);
    const facets = dimension.facets.map((facet) => {
      const items = graded.filter(({ question }) => question.facet === facet.key);
      return {
        ...facet, answered: items.length, total: dimension.questions.filter(({ facet: key }) => key === facet.key).length,
        score: items.length >= minFacetAnswers ? roundedScore(items) : null,
        positiveExample: findExample(items, true), growthExample: findExample(items, false),
      };
    });
    const score = graded.length >= minDimensionAnswers && facets.every((facet) => facet.score !== null) ? roundedScore(graded) : null;
    return {
      id: dimension.id, name: dimension.name, focus: dimension.focus, color: dimension.color, icon: dimension.icon, limit: dimension.limit,
      score, answered: graded.length, total: dimension.questions.length, facets,
      band: bands.find(({ min, max }) => score !== null && min <= score && score <= max) ?? null,
      ...describeProfile(dimension, score, facets),
    };
  });
}

export function makeAiPrompt(results, settings = {}) {
  const context = aiContexts.includes(settings.context) ? settings.context : aiContexts[0];
  const minutes = aiMinutes.includes(settings.minutes) ? settings.minutes : 10;
  return [
    '你是我的行为复盘伙伴。请把下面的七维自评变成一份可验证的观察报告和一周小实验，用轻松、直接的简体中文，不给我贴人格标签。',
    '',
    `我希望建议优先放在「${context}」里。每天大约可以拿出 ${minutes} 分钟，不要求买工具或披露隐私。`,
    '数据来自过去四周的行为频率自报和若干假设情境中的选择。情境意向不是发生过的事实。各维原始指标按 0–100 换算，不是常模、百分位、标准 IQ、健康指标或道德鉴定；分项题数很少。',
    '',
    '【本次自评摘要：没有逐题作答记录】',
    ...results.map(({ id, focus, score, tag, answered, total, facets, strong, next }) => [
      `- ${id}｜${focus}：${score === null ? '资料不足，未出分' : `${score}/100`}（${answered}/${total} 题计分）；站内提示：${tag}。`,
      `  分项：${facets.map((facet) => `${facet.label} ${facet.score === null ? '证据不足' : `${facet.score}/100`}（${facet.answered}/${facet.total}）`).join('；')}。`,
      ...(strong ? [`  相对突出线索：${strong.behavior}。`] : []),
      ...(next ? [`  可尝试方向：${next.behavior}。`] : []),
    ].join('\n')),
    '',
    '【请按这五段回答】',
    '1. 一句话概览：说最值得留意的行为模式，不必硬找全局最强或最弱，也不要把几分差当成真实差距。',
    '2. 两条行为假设：分别引用具体维度、分项与计分覆盖；对每条写「什么情境可能成立」「什么情境会反过来」。如果证据不足，就告诉我需要观察什么。如果跨维度关联，仅写成假设。',
    '3. 一项可迁移的做法：从相对稳定的分项借一个动作，应用到另一件有价值的小事。先说为什么适用，再给一个符合我所选情境的例子。',
    `4. 七天计划：最多两项，每项写成「遇到……，我就做……」，每天合计不超过 ${minutes} 分钟。给出打勾标准、条件不允许时的替代做法，以及第七天回顾时要记录的证据。`,
    '5. 两个可选追问：帮我补充场景与阻碍，不要求提供姓名、账号、聊天截图或可识别信息。',
    '',
    '区分数据与推测。不得补写我没有提供的逐题答案、个人经历、医疗情况、人格类型或人群排名。对未出分的维度不下结论；不要把低分归咎于动机或意志力。',
  ].join('\n');
}
