import test from 'node:test';
import assert from 'node:assert/strict';
import { bands, isAnswer, makeAiPrompt, makeQuiz, normalizeAnswers, pageCount, pageSize, questions, scoreAnswers, sections, skipAnswer } from '../docs/model.mjs';

const response = (behaviorPoints, sceneIndex) => Object.fromEntries(questions.map(({ id, kind, reverse }) => [id,
  kind === 'scenario' ? sceneIndex : reverse ? 4 - behaviorPoints : behaviorPoints,
]));

test('contains 70 unique items, with 8 behavior and 2 scenario items in each of 7 dimensions', () => {
  assert.deepEqual(sections.map(({ id }) => id), ['IQ', 'EQ', 'SQ', 'AQ', 'MQ', 'PQ', 'TQ']);
  assert.equal(questions.length, 70);
  assert.equal(new Set(questions.map(({ id }) => id)).size, 70);
  assert.equal(new Set(questions.map(({ text }) => text)).size, 70);
  assert.equal(pageCount * pageSize, 70);
  for (const { questions: items, facets } of sections) {
    assert.equal(items.filter(({ kind }) => kind === 'behavior').length, 8);
    assert.equal(items.filter(({ kind, choices }) => kind === 'scenario' && new Set(choices).size === 4).length, 2);
    assert.equal(items.filter(({ reverse }) => reverse).length, 2);
    assert.deepEqual(facets.map(({ key }) => items.filter(({ facet }) => facet === key).length).sort(), [3, 3, 4]);
  }
});

test('seeded shuffle is repeatable, mixes dimensions, and permutes scene options', () => {
  const a = makeQuiz(123);
  const b = makeQuiz(456);
  assert.deepEqual(a, makeQuiz(123));
  assert.notDeepEqual(a.order, b.order);
  assert.notDeepEqual(a.choiceOrder, b.choiceOrder);
  assert.equal(new Set(a.order).size, 70);
  assert.ok(a.order.every(({ dimension }, index) => index === 0 || dimension !== a.order[index - 1].dimension));
  for (const indices of Object.values(a.choiceOrder)) assert.deepEqual([...indices].sort(), [0, 1, 2, 3]);
  assert.equal(Object.keys(a.choiceOrder).length, 14);
});

test('scores mixed formats, reverse behavior and independent dimensions', () => {
  assert.ok(scoreAnswers(response(0, 0)).every(({ score }) => score === 0));
  assert.ok(scoreAnswers(response(4, 3)).every(({ score }) => score === 100));
  const answers = response(2, 2); // (8 × 2 + 2 × 8/3) / 40 = 53.33%
  for (const { id, reverse, kind } of sections[0].questions) answers[id] = kind === 'scenario' ? 3 : reverse ? 0 : 4;
  assert.deepEqual(scoreAnswers(answers).map(({ score }) => score), [100, 53, 53, 53, 53, 53, 53]);
  for (let score = 0; score <= 100; score++) assert.equal(bands.filter(({ min, max }) => min <= score && score <= max).length, 1);
});

test('skips do not count as zero and both coverage requirements are enforced', () => {
  const answers = response(4, 3);
  const iq = sections[0].questions;
  for (const facet of sections[0].facets) answers[iq.find((item) => item.facet === facet.key).id] = skipAnswer;
  const [seven] = scoreAnswers(answers);
  assert.equal(seven.answered, 7);
  assert.equal(seven.score, 100);
  answers['IQ-6'] = skipAnswer;
  assert.equal(scoreAnswers(answers)[0].score, null);
  const lowCoverage = response(4, 3);
  lowCoverage['IQ-5'] = lowCoverage['IQ-6'] = skipAnswer;
  const [eight] = scoreAnswers(lowCoverage);
  assert.equal(eight.answered, 8);
  assert.equal(eight.score, null);
  assert.equal(eight.tag, '这项线索暂不够');
  assert.ok(scoreAnswers(Object.fromEntries(questions.map(({ id }) => [id, skipAnswer]))).every(({ score }) => score === null));
});

test('same dimension score can yield different behavior tags and evidence', () => {
  const run = (facetKey) => {
    const answers = response(2, 2);
    for (const item of sections[0].questions.filter((question) => question.facet !== 'evidence')) {
      const points = item.facet === facetKey ? 4 : 0;
      answers[item.id] = item.kind === 'scenario' ? (points ? 3 : 0) : item.reverse ? 4 - points : points;
    }
    return scoreAnswers(answers)[0];
  };
  const structure = run('structure');
  const check = run('check');
  assert.equal(structure.score, check.score);
  assert.equal(structure.tag, '卡住时先拆题');
  assert.equal(check.tag, '会用例子验懂没懂');
  assert.equal(structure.strong.positiveExample.kind, 'behavior');
  assert.equal(structure.next.key, 'check');
});

test('balanced and close-score profiles still include a concrete practice', () => {
  const [balanced] = scoreAnswers(response(3, 2));
  assert.equal(balanced.kind, 'balanced');
  assert.ok(balanced.example?.response);
  assert.ok(balanced.practiceFacet?.check);
  const [even] = scoreAnswers(response(2, 1));
  assert.equal(even.kind, 'even');
  assert.match(even.tag, /核对证据/);
  assert.ok(even.practiceFacet?.action);
});

test('validates answers according to the item type and filters unknown stored properties', () => {
  const answers = response(2, 2);
  delete answers['IQ-1'];
  assert.equal(scoreAnswers(answers), null);
  assert.equal(scoreAnswers({ ...answers, 'IQ-1': '2' }), null);
  assert.equal(scoreAnswers(null), null);
  for (const value of [null, undefined, '2', -1, 1.5, NaN, 5, true]) assert.equal(isAnswer('IQ-1', value), false);
  assert.equal(isAnswer('IQ-4', 4), false);
  assert.equal(isAnswer('IQ-4', skipAnswer), true);
  assert.deepEqual(normalizeAnswers({ 'IQ-1': 0, 'IQ-2': '2', 'IQ-4': skipAnswer, 'IQ-10': 4, unknown: 1 }), { 'IQ-1': 0, 'IQ-4': skipAnswer });
});

test('AI prompt honors preferences, identifies missing data, and excludes raw answers', () => {
  const answers = response(3, 3);
  for (const { id } of sections[0].questions) answers[id] = skipAnswer;
  const prompt = makeAiPrompt(scoreAnswers(answers), { context: '实习与工作', minutes: 5 });
  assert.match(prompt, /实习与工作.*5 分钟/);
  assert.match(prompt, /IQ｜日常认知习惯：资料不足，未出分（0\/10/);
  assert.ok(sections.every(({ id }) => prompt.includes(`- ${id}｜`)));
  assert.ok(questions.every(({ id, text, choices }) => !prompt.includes(id) && !prompt.includes(text) && (choices ?? []).every((choice) => !prompt.includes(choice))));
});
