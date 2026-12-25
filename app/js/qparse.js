/*
 * qparse.js - parse question and answer text into numbered blocks.
 *
 * Classic script. Sets window.A1.qparse; in Node, require('./app/js/qparse.js') returns the same object.
 * Pure functions only. No DOM, no Date, no network, no random.
 *
 * Supported numbering styles (each must start a line, optionally after whitespace):
 *   1.      1)      (1)      Q1      Ques 1      Question 1      2.36 (chapter.question)
 *   Sub-parts: a)  A)  a.  (a)  — found inside a question body, kept as part of that question.
 *
 * parseQuestions(text) -> { questions: [{id, num, label, body, parts}], style, errors: [] }
 *   id: 'q1', 'q2', … (sequential regardless of numbering in text)
 *   num: original number string ('1', '2.36', '3', …)
 *   label: original full label text ('Question 3', 'Q7', '(5)', …)
 *   body: array of strings — the lines of the question (label line stripped)
 *   parts: array of {key: 'a', body: [lines]} — the sub-parts, in order
 *
 * detectStyle(text) -> one of STYLES or null
 * mergeQuestions(questions, fromIdx, toIdx) -> new questions array (toIdx merged into fromIdx)
 * splitQuestion(question, lineIdx) -> [q1, q2]  (split after lineIdx)
 * normaliseText(text) -> text with Windows line endings replaced by Unix
 * parseAnswers(text, questionCount) -> {answers: ['answer body', …], errors: []}
 *   Maps answer i to question i (1-indexed). Missing: empty string. Extra: pushed with an error note.
 */
(function (root) {
  'use strict';

  var A1 = root.A1 = root.A1 || {};

  var STYLES = ['1.', '1)', '(1)', 'Q1', 'Question1', 'Ques1', 'ch.q'];

  // For disambiguation: "2.5 liters" should not be a question break; "2.36" at the start of a line might be.
  // We only split on chapter.question when the number starts a line AND the next-question running-count matches.
  var UNIT_WORDS = /^\s*[\d.]+\s+(liter|litre|kg|g|mg|km|cm|mm|m\b|sec|second|minute|hour|day|week|month|year|inch|foot|feet|lb|oz|ml|mol|amp|volt|watt|ohm|pascal|newton|joule|cal|kcal|percent|%)/i;

  function normaliseText(t) {
    return String(t || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  }

  // Returns {style, re, extract} or null.
  function styleInfo(style) {
    switch (style) {
      case '1.':      return { style: style, re: /^[ \t]*(\d+)\.\s*(.*)/, num: 1 };
      case '1)':      return { style: style, re: /^[ \t]*(\d+)\)\s*(.*)/, num: 1 };
      case '(1)':     return { style: style, re: /^[ \t]*\((\d+)\)\s*(.*)/, num: 1 };
      case 'Q1':      return { style: style, re: /^[ \t]*[Qq](\d+)[.:)\s]\s*(.*)/, num: 1 };
      case 'Ques1':   return { style: style, re: /^[ \t]*[Qq]ues(?!tion)\s+(\d+)[.:)?\s]\s*(.*)/i, num: 1 };
      case 'Question1': return { style: style, re: /^[ \t]*[Qq]uestion\s+(\d+)[.:)?\s]\s*(.*)/i, num: 1 };
      case 'ch.q':    return { style: style, re: /^[ \t]*(\d+\.\d+)\s+(.*)/, num: 1 };
      default: return null;
    }
  }

  function detectStyle(text) {
    var lines = normaliseText(text).split('\n');
    // Count how many lines match each pattern starting from 1 (or 1.1 for ch.q).
    var best = null, bestScore = 0;
    STYLES.forEach(function (s) {
      var info = styleInfo(s);
      if (!info) return;
      var score = 0;
      if (s === 'ch.q') {
        // Count matching ch.q lines (any chapter.question); at least 2 required.
        lines.forEach(function (line) {
          if (info.re.test(line) && !UNIT_WORDS.test(line)) score++;
        });
      } else {
        var expected = 1;
        lines.forEach(function (line) {
          var m = info.re.exec(line);
          if (m && parseInt(m[1], 10) === expected) { score++; expected++; }
        });
      }
      if (score > bestScore || (score === bestScore && best === null)) { bestScore = score; best = s; }
    });
    return bestScore >= 1 ? best : null;
  }

  var SUB_RE = /^[ \t]*(?:\(([a-zA-Z])\)|([a-zA-Z])[.)]\s)/;

  function parseQuestions(text, forceStyle) {
    var raw = normaliseText(text);
    var lines = raw.split('\n');
    var style = forceStyle || detectStyle(raw);
    var info = style ? styleInfo(style) : null;
    var questions = [], errors = [];

    if (!info) {
      // No numbering detected: treat the whole text as one block.
      return { questions: [{ id: 'q1', num: '1', label: '1.', body: lines.filter(function (l) { return l.trim(); }), parts: [] }], style: null, errors: ['Could not detect question numbering. The whole text is treated as one question.'] };
    }

    var isCh = style === 'ch.q';
    var runningCount = 1, chapterCount = null;
    var current = null;

    function pushCurrent() {
      if (!current) return;
      current.parts = extractParts(current.body);
      questions.push(current);
    }

    function nextExpected() {
      if (!isCh) return String(runningCount);
      return null;   // ch.q: any chapter.question matches
    }

    lines.forEach(function (line) {
      var m = info.re.exec(line);
      var numStr = m ? m[1] : null;

      // ch.q disambiguation: skip if unit words follow
      if (isCh && m && UNIT_WORDS.test(line)) { m = null; numStr = null; }

      // For ch.q: check if this is a new chapter (integer part changed) and reset chapter question counter
      var isNew = false;
      if (m && numStr !== null) {
        if (isCh) {
          var parts = numStr.split('.');
          var ch = parseInt(parts[0], 10), q = parseInt(parts[1], 10);
          if (chapterCount === null || ch !== chapterCount) { chapterCount = ch; }
          isNew = true;
        } else {
          var n = parseInt(numStr, 10);
          if (n === runningCount) { isNew = true; }
          else if (n === runningCount + 1 || n === runningCount - 1) {
            // tolerate a small skip
            isNew = true; runningCount = n;
          }
        }
      }

      if (isNew) {
        pushCurrent();
        var label = isCh ? numStr : (style === '(1)' ? '(' + numStr + ')' : (style === 'Q1' ? 'Q' + numStr : (style === 'Ques1' ? 'Ques ' + numStr : (style === 'Question1' ? 'Question ' + numStr : numStr + (style === '1.' ? '.' : ')')))));
        var rest = m[2] ? m[2].trim() : '';
        current = { id: 'q' + (questions.length + 1), num: numStr, label: label, body: rest ? [rest] : [], parts: [] };
        if (!isCh) runningCount++;
      } else {
        if (current) current.body.push(line);
        // No current and no match: skip leading blank lines before first question.
      }
    });
    pushCurrent();

    // Re-assign sequential ids.
    questions.forEach(function (q, i) { q.id = 'q' + (i + 1); });

    return { questions: questions, style: style, errors: errors };
  }

  function extractParts(bodyLines) {
    var parts = [], current = null;
    bodyLines.forEach(function (line) {
      var m = SUB_RE.exec(line);
      var key = m ? (m[1] || m[2]).toLowerCase() : null;
      if (key) {
        if (current) parts.push(current);
        var rest = line.replace(SUB_RE, '').trim();
        current = { key: key, body: rest ? [rest] : [] };
      } else {
        if (current) current.body.push(line);
      }
    });
    if (current) parts.push(current);
    return parts;
  }

  function mergeQuestions(questions, fromIdx, toIdx) {
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= questions.length || toIdx >= questions.length || fromIdx === toIdx) return questions.slice();
    var out = questions.slice();
    var a = out[fromIdx], b = out[toIdx];
    var merged = {
      id: a.id, num: a.num, label: a.label,
      body: a.body.concat([b.label ? b.label : b.num].concat(b.body)),
      parts: a.parts.concat(b.parts)
    };
    out[fromIdx] = merged;
    out.splice(toIdx, 1);
    out.forEach(function (q, i) { q.id = 'q' + (i + 1); });
    return out;
  }

  function splitQuestion(question, lineIdx) {
    var body = question.body.slice();
    var a = Object.assign({}, question, { body: body.slice(0, lineIdx + 1), parts: [] });
    var b = Object.assign({}, question, { id: question.id + 'b', body: body.slice(lineIdx + 1), parts: [] });
    a.parts = extractParts(a.body);
    b.parts = extractParts(b.body);
    return [a, b];
  }

  function parseAnswers(text, questionCount) {
    var raw = normaliseText(text);
    var style = detectStyle(raw);
    var info = style ? styleInfo(style) : null;
    var answers = [], errors = [];
    for (var i = 0; i < (questionCount || 0); i++) answers.push('');

    if (!info) {
      // No numbering: treat as a single block mapped to Q1.
      if (raw.trim()) { if (questionCount >= 1) answers[0] = raw.trim(); }
      return { answers: answers, errors: errors };
    }

    var lines = raw.split('\n');
    var current = null, currentIdx = -1;
    function pushCurrent() {
      if (current === null || currentIdx < 0) return;
      var body = current.join('\n').trim();
      if (currentIdx < answers.length) answers[currentIdx] = body;
      else errors.push('Answer ' + (currentIdx + 1) + ' has no matching question.');
    }
    var runningCount = 1;
    lines.forEach(function (line) {
      var m = info.re.exec(line);
      if (m) {
        var n = style === 'ch.q' ? m[1] : parseInt(m[1], 10);
        var idx = style === 'ch.q' ? currentIdx + 1 : n - 1;
        pushCurrent();
        current = m[2] ? [m[2].trim()] : [];
        currentIdx = idx;
        if (style !== 'ch.q') runningCount = parseInt(m[1], 10) + 1;
      } else {
        if (current !== null) current.push(line);
      }
    });
    pushCurrent();
    return { answers: answers, errors: errors };
  }

  var qparse = { STYLES: STYLES, normaliseText: normaliseText, detectStyle: detectStyle, parseQuestions: parseQuestions, parseAnswers: parseAnswers, mergeQuestions: mergeQuestions, splitQuestion: splitQuestion };
  A1.qparse = qparse;
  if (typeof module !== 'undefined' && module.exports) module.exports = qparse;
})(typeof window !== 'undefined' ? window : globalThis);
