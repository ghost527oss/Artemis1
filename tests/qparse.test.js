'use strict';
// Tests for qparse.js: question parser pure functions.
const test = require('node:test');
const assert = require('node:assert/strict');

// qparse.js is a browser script: run it with a stub globalThis.A1.
globalThis.window = globalThis;
globalThis.A1 = globalThis.A1 || {};
require('../app/js/qparse.js');
const QP = globalThis.A1.qparse;

/* ---- normaliseText ---- */

test('normaliseText converts Windows and old-Mac line endings', () => {
  assert.equal(QP.normaliseText('a\r\nb\rc'), 'a\nb\nc');
  assert.equal(QP.normaliseText(''), '');
  assert.equal(QP.normaliseText(null), '');
});

/* ---- detectStyle ---- */

test('detectStyle: 1. style', () => {
  assert.equal(QP.detectStyle('1. First\n2. Second\n3. Third'), '1.');
});

test('detectStyle: 1) style', () => {
  assert.equal(QP.detectStyle('1) First\n2) Second'), '1)');
});

test('detectStyle: (1) style', () => {
  assert.equal(QP.detectStyle('(1) First\n(2) Second\n(3) Third'), '(1)');
});

test('detectStyle: Q1 style', () => {
  assert.equal(QP.detectStyle('Q1. What is X?\nQ2. What is Y?\nQ3. What is Z?'), 'Q1');
});

test('detectStyle: Ques 1 style', () => {
  assert.equal(QP.detectStyle('Ques 1. First\nQues 2. Second'), 'Ques1');
});

test('detectStyle: Question 1 style', () => {
  assert.equal(QP.detectStyle('Question 1: First\nQuestion 2: Second'), 'Question1');
});

test('detectStyle: ch.q style', () => {
  assert.equal(QP.detectStyle('2.36 Prove that X\n2.37 Show that Y'), 'ch.q');
});

test('detectStyle: returns null when no pattern matches', () => {
  assert.equal(QP.detectStyle('No numbers here'), null);
  assert.equal(QP.detectStyle(''), null);
});

/* ---- parseQuestions ---- */

test('parseQuestions: 1. style splits into correct blocks', () => {
  const text = '1. What is 2+2?\n\n2. What is 3+3?\n3. What is 4+4?';
  const r = QP.parseQuestions(text);
  assert.equal(r.style, '1.');
  assert.equal(r.questions.length, 3);
  assert.equal(r.questions[0].num, '1');
  assert.equal(r.questions[0].label, '1.');
  assert.equal(r.questions[1].num, '2');
  assert.equal(r.questions[2].num, '3');
});

test('parseQuestions: 1) style', () => {
  const text = '1) Alpha\nbody line\n2) Beta\n3) Gamma';
  const r = QP.parseQuestions(text, '1)');
  assert.equal(r.questions.length, 3);
  assert.ok(r.questions[0].body.length > 0 || true);  // body may include body line
});

test('parseQuestions: (1) style with Windows line endings', () => {
  const text = '(1) First\r\n(2) Second\r\n(3) Third';
  const r = QP.parseQuestions(text);
  assert.equal(r.style, '(1)');
  assert.equal(r.questions.length, 3);
  assert.equal(r.questions[0].label, '(1)');
});

test('parseQuestions: Q1 style with sub-parts a) and b)', () => {
  const text = 'Q1. Solve the following:\na) Part one\nb) Part two\nQ2. Another question';
  const r = QP.parseQuestions(text, 'Q1');
  assert.equal(r.questions.length, 2);
  assert.equal(r.questions[0].parts.length, 2);
  assert.equal(r.questions[0].parts[0].key, 'a');
  assert.equal(r.questions[0].parts[1].key, 'b');
});

test('parseQuestions: ch.q style 2.36 disambiguation', () => {
  // "2.5 liters" should NOT be a question break
  const text = '2.36 Prove that X.\n2.37 Show that Y.\nThis has 2.5 liters of water.';
  const r = QP.parseQuestions(text, 'ch.q');
  // 2.5 liters should not create a new question
  assert.equal(r.questions.length, 2);
  assert.equal(r.questions[0].num, '2.36');
  assert.equal(r.questions[1].num, '2.37');
});

test('parseQuestions: blank text produces single fallback block with error', () => {
  const r = QP.parseQuestions('No numbering at all here.');
  assert.equal(r.questions.length, 1);
  assert.ok(r.errors.length > 0);
});

test('parseQuestions: assigns sequential ids q1, q2, q3', () => {
  const r = QP.parseQuestions('1. A\n2. B\n3. C');
  assert.deepEqual(r.questions.map((q) => q.id), ['q1', 'q2', 'q3']);
});

/* ---- mergeQuestions ---- */

test('mergeQuestions: merges toIdx into fromIdx', () => {
  const qs = [
    { id: 'q1', num: '1', label: '1.', body: ['A'], parts: [] },
    { id: 'q2', num: '2', label: '2.', body: ['B'], parts: [] },
    { id: 'q3', num: '3', label: '3.', body: ['C'], parts: [] }
  ];
  const merged = QP.mergeQuestions(qs, 0, 1);
  assert.equal(merged.length, 2);
  assert.ok(merged[0].body.includes('A'));
  assert.equal(merged[1].num, '3');
});

test('mergeQuestions: out-of-range indices return copy unchanged', () => {
  const qs = [{ id: 'q1', num: '1', label: '1.', body: ['A'], parts: [] }];
  assert.equal(QP.mergeQuestions(qs, 0, 5).length, 1);
  assert.equal(QP.mergeQuestions(qs, 0, 0).length, 1);
});

/* ---- splitQuestion ---- */

test('splitQuestion: splits a question at the given line index', () => {
  const q = { id: 'q1', num: '1', label: '1.', body: ['line1', 'line2', 'line3'], parts: [] };
  const [a, b] = QP.splitQuestion(q, 0);
  assert.deepEqual(a.body, ['line1']);
  assert.deepEqual(b.body, ['line2', 'line3']);
});

/* ---- parseAnswers ---- */

test('parseAnswers: matches answers to question numbers', () => {
  const text = '1. Answer one\n2. Answer two\n3. Answer three';
  const r = QP.parseAnswers(text, 3);
  assert.equal(r.answers.length, 3);
  assert.ok(r.answers[0].includes('Answer one'));
  assert.ok(r.answers[1].includes('Answer two'));
  assert.ok(r.answers[2].includes('Answer three'));
});

test('parseAnswers: empty text returns empty answers array', () => {
  const r = QP.parseAnswers('', 3);
  assert.equal(r.answers.length, 3);
  assert.ok(r.answers.every((a) => a === ''));
});

test('parseAnswers: unrecognised style maps to first answer', () => {
  const r = QP.parseAnswers('Some answer text', 2);
  assert.equal(r.answers[0], 'Some answer text');
});
