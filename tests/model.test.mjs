import test from 'node:test';
import assert from 'node:assert/strict';
import { bands, isAnswer, makeAiPrompt, makeQuiz, normalizeAnswers, pageCount, pageSize, questions, scoreAnswers, sections, skipAnswer } from '../docs/model.mjs';
import { createYinQuiz, scoreYinQuiz, YIN_DIMENSION_IDS } from '../docs/yin-model.mjs';
import { yinDimensions } from '../docs/yin-questions.mjs';

const response = (behaviorPoints, scenarioChoice = ({ points }) => points.indexOf(Math.max(...points))) => Object.fromEntries(questions.map((question) => {
  const { id, kind, reverse } = question;
  return [id, kind === 'scenario' ? scenarioChoice(question) : reverse ? 4 - behaviorPoints : behaviorPoints];
}));

test('contains 42 unique items, four behavior and two scenario per dimension, including 14 reverse items', () => {
  assert.deepEqual(sections.map(({ id }) => id), ['IQ', 'EQ', 'SQ', 'AQ', 'MQ', 'PQ', 'TQ']);
  assert.equal(questions.length, 42);
  assert.equal(new Set(questions.map(({ id }) => id)).size, 42);
  assert.equal(new Set(questions.map(({ text }) => text)).size, 42);
  assert.equal(pageCount * pageSize, 42);
  for (const { questions: items, facets } of sections) {
    assert.equal(items.filter(({ kind }) => kind === 'behavior').length, 4);
    assert.equal(items.filter(({ kind, choices }) => kind === 'scenario' && new Set(choices).size === 4).length, 2);
    assert.equal(items.filter(({ kind, reverse }) => reverse && kind === 'behavior').length, 2);
    assert.ok(items.every(({ facet }) => facets.some(({ key }) => key === facet)));
    assert.ok(items.filter(({ kind }) => kind === 'scenario').every(({ points }) => points.length === 4 && points.every((point) => Number.isInteger(point) && point >= 0 && point <= 4)));
    assert.ok(items.some(({ points }) => points?.filter((point) => point === 4).length === 2) || ['EQ', 'AQ'].includes(items[0].dimension));
  }
});

test('seeded shuffle is repeatable, mixes dimensions, and permutes scene options', () => {
  const a = makeQuiz(123);
  const b = makeQuiz(456);
  assert.deepEqual(a, makeQuiz(123));
  assert.notDeepEqual(a.order, b.order);
  assert.notDeepEqual(a.choiceOrder, b.choiceOrder);
  assert.equal(new Set(a.order).size, 42);
  assert.ok(a.order.every(({ dimension }, index) => index === 0 || dimension !== a.order[index - 1].dimension));
  for (const indices of Object.values(a.choiceOrder)) assert.deepEqual([...indices].sort(), [0, 1, 2, 3]);
  assert.equal(Object.keys(a.choiceOrder).length, 14);
});

test('scores mixed formats, canonical scenario points, reverse items and independent dimensions', () => {
  assert.ok(scoreAnswers(response(4)).every(({ score }) => score === 100));
  const answers = response(2);
  answers['IQ-1'] = 4; // reverse, 0 points
  answers['IQ-5'] = 1; // B, 1 point
  answers['IQ-6'] = 2; // C, 4 points, equal to B
  assert.deepEqual(scoreAnswers(answers).map(({ score }) => score), [46, 67, 67, 67, 67, 67, 67]);
  answers['IQ-6'] = 1;
  assert.equal(scoreAnswers(answers)[0].score, 46);
  for (let score = 0; score <= 100; score++) assert.equal(bands.filter(({ min, max }) => min <= score && score <= max).length, 1);
});

test('skips do not count as zero; a dimension needs four valid responses', () => {
  const answers = { ...response(4), 'IQ-4': skipAnswer, 'IQ-5': skipAnswer };
  const [four] = scoreAnswers(answers);
  assert.equal(four.answered, 4);
  assert.equal(four.score, 100);
  answers['IQ-6'] = skipAnswer;
  const [three] = scoreAnswers(answers);
  assert.equal(three.answered, 3);
  assert.equal(three.score, null);
  assert.equal(three.example, null);
  assert.equal(three.practice, null);
  assert.ok(scoreAnswers(Object.fromEntries(questions.map(({ id }) => [id, skipAnswer]))).every(({ score }) => score === null));
});

test('same dimension score can yield different labels, response evidence and advice', () => {
  const [structure] = scoreAnswers({ ...response(2), 'IQ-2': 0 });
  const [check] = scoreAnswers({ ...response(2), 'IQ-4': 4 });
  assert.equal(structure.score, check.score);
  assert.match(structure.tag, /拆解问题/);
  assert.match(check.tag, /判断需求/);
  assert.equal(structure.example.kind, 'behavior');
  assert.equal(check.example.response, '几乎每次');
  assert.notEqual(structure.practice.action, check.practice.action);
  assert.equal(structure.facets, undefined);
});

test('validates item types and rejects missing, invalid and unknown stored values', () => {
  const answers = response(2);
  delete answers['IQ-1'];
  assert.equal(scoreAnswers(answers), null);
  assert.equal(scoreAnswers({ ...answers, 'IQ-1': '2' }), null);
  assert.equal(scoreAnswers(null), null);
  for (const value of [null, undefined, '2', -1, 1.5, NaN, 5, true]) assert.equal(isAnswer('IQ-1', value), false);
  assert.equal(isAnswer('IQ-5', 4), false);
  assert.equal(isAnswer('IQ-5', skipAnswer), true);
  assert.deepEqual(normalizeAnswers({ 'IQ-1': 0, 'IQ-2': '2', 'IQ-5': skipAnswer, 'IQ-10': 4, unknown: 1 }), { 'IQ-1': 0, 'IQ-5': skipAnswer });
});

test('AI prompt honors preferences, identifies missing data, and excludes raw answers', () => {
  const answers = response(3);
  for (const { id } of sections[0].questions) answers[id] = skipAnswer;
  const prompt = makeAiPrompt(scoreAnswers(answers), { context: '实习与工作', minutes: 5 });
  assert.match(prompt, /实习与工作.*5 分钟/);
  assert.match(prompt, /IQ｜日常认知习惯：资料不足，未出分（0\/6/);
  assert.ok(sections.every(({ id }) => prompt.includes(`- ${id}｜`)));
  assert.ok(questions.every(({ id, text, choices }) => !prompt.includes(id) && !prompt.includes(text) && (choices ?? []).every((choice) => !prompt.includes(choice))));
});

const yinQuiz = () => createYinQuiz(yinDimensions, () => 0);

test('adult quiz shuffles all 24 items and keeps the authored option weights aligned', () => {
  const quiz = yinQuiz();
  assert.equal(quiz.length, 24);
  assert.equal(new Set(quiz.map(({ id }) => id)).size, 24);
  assert.equal(new Set(quiz.map(({ text }) => text)).size, 24);
  assert.notEqual(quiz[0].id, 'speed-1');
  for (const dimensionId of YIN_DIMENSION_IDS) assert.equal(quiz.filter((item) => item.dimensionId === dimensionId).length, 6);
  for (const item of quiz) {
    const authored = yinDimensions.find(({ id }) => id === item.dimensionId).items.find(({ text }) => text === item.text);
    assert.ok(item.choices.every(({ text, points }) => authored.points[authored.choices.indexOf(text)] === points));
  }
});

test('adult style never uses boundary scores and skips do not reduce value or invent a label', () => {
  const quiz = yinQuiz();
  const answers = new Map(quiz.map(({ id, choices }) => [id, choices.findIndex(({ points }) => points === Math.max(...choices.map((choice) => choice.points)))]));
  assert.equal(scoreYinQuiz(quiz, answers).overall, 1);
  const lowCare = quiz.find(({ dimensionId, choices }) => dimensionId === 'care' && choices.some(({ points }) => points === 0));
  answers.set(lowCare.id, lowCare.choices.findIndex(({ points }) => points === 0));
  assert.equal(scoreYinQuiz(quiz, answers).overall, 1);
  assert.equal(scoreYinQuiz(quiz, answers).dimensions[3].hasZero, true);
  const speedQuestions = quiz.filter(({ dimensionId }) => dimensionId === 'speed');
  for (const { id } of speedQuestions.slice(0, 2)) answers.set(id, null);
  assert.equal(scoreYinQuiz(quiz, answers).overall, 1);
  answers.set(speedQuestions[2].id, null);
  const partial = scoreYinQuiz(quiz, answers);
  assert.equal(partial.overall, null);
  assert.equal(partial.dimensions[0].score, null);
  assert.equal(partial.skipped, 3);
  assert.equal(partial.answered, 21);
});
