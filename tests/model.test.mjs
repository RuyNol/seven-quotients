import test from 'node:test';
import assert from 'node:assert/strict';
import { bands, isAnswer, makeAiPrompt, normalizeAnswers, questions, scoreAnswers, sections } from '../docs/model.mjs';

const response = (positive, negative) => Object.fromEntries(questions.map(({ id, reverse }) => [id, reverse ? negative : positive]));

test('covers seven dimensions with six distinct items and one reverse item in each', () => {
  assert.deepEqual(sections.map(({ id }) => id), ['IQ', 'EQ', 'SQ', 'AQ', 'MQ', 'PQ', 'TQ']);
  assert.equal(questions.length, 42);
  assert.equal(new Set(questions.map(({ id }) => id)).size, 42);
  assert.ok(sections.every(({ questions: items }) => items.length === 6 && items.filter(({ reverse }) => reverse).length === 1));
});

test('maps correctly keyed response anchors to 0, 25, 50, 75, and 100', () => {
  for (let responseValue = 0; responseValue <= 4; responseValue++) {
    const results = scoreAnswers(response(responseValue, 4 - responseValue));
    assert.ok(results.every(({ score, band }) => score === responseValue * 25 && band === bands[responseValue]));
  }
  assert.ok(scoreAnswers(response(0, 0)).every(({ score }) => score === 17));
  assert.ok(scoreAnswers(response(4, 4)).every(({ score }) => score === 83));
});

test('dimensions score independently, and all potential scores have one band', () => {
  const answers = response(2, 2);
  for (const { id, reverse } of sections[0].questions) answers[id] = reverse ? 0 : 4;
  assert.deepEqual(scoreAnswers(answers).map(({ score }) => score), [100, 50, 50, 50, 50, 50, 50]);
  for (let score = 0; score <= 100; score++) {
    assert.equal(bands.filter(({ min, max }) => min <= score && score <= max).length, 1);
  }
});

test('rejects missing or malformed values and filters unknown stored properties', () => {
  const answers = response(2, 2);
  delete answers['IQ-1'];
  assert.equal(scoreAnswers(answers), null);
  assert.equal(scoreAnswers({ ...answers, 'IQ-1': '2' }), null);
  assert.equal(scoreAnswers(null), null);
  for (const value of [null, undefined, '2', -1, 1.5, NaN, 5, true]) assert.equal(isAnswer(value), false);
  assert.deepEqual(normalizeAnswers({ 'IQ-1': 0, 'IQ-2': '2', unknown: 1 }), { 'IQ-1': 0 });
});

test('AI prompt uses all seven aggregate scores and no item text or response IDs', () => {
  const prompt = makeAiPrompt(scoreAnswers(response(3, 1)));
  assert.equal((prompt.match(/75\/100/g) ?? []).length, 7);
  assert.ok(sections.every(({ id }) => prompt.includes(`- ${id}（`)));
  assert.ok(questions.every(({ id, text }) => !prompt.includes(id) && !prompt.includes(text)));
});
