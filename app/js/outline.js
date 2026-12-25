/*
 * outline.js - turns a pasted syllabus into chapters and topics (rule-based, no AI, no network).
 *
 * Classic script. In the browser it sets window.A1.outline; in Node, require('./app/js/outline.js') returns the same object.
 * parseOutline(text) -> rows [{level: 1 | 2, title}]   level 1 = chapter, level 2 = topic (deeper levels are flattened to topics)
 * The row list is flat so the preview can be fixed by hand: indent(rows, i) makes a chapter a topic of the chapter before it (merge),
 * outdent(rows, i) makes a topic a chapter that takes the topics after it (split), moveTopic, rename, remove.
 * toChapters(rows) -> [{title, topics: [title]}].  importInto(plan, overlay, customTopics, chapters, dest) adds them to the plan.
 */
(function (root) {
  'use strict';

  var outline = {};
  var KEYWORD = /^(?:chapter|chap\.?|ch\.?|unit|module|lecture|lec\.?|week|section|part)\s*(\d+|[ivxlc]+)\b\s*[:.)\-\u2013\u2014]*\s*(.*)$/i;
  var DOTTED = /^(\d+(?:\.\d+)+)[.)]?\s+(\S.*)$/;
  var SINGLE = /^(\d+)\s*[.)]\s+(\S.*)$/;
  var BULLET = /^[-*\u2022\u00b7\u25aa\u25e6\u2013\u2014+]\s+(\S.*)$/;

  function clean(t) { return String(t).replace(/\s+/g, ' ').replace(/^[\s:.\-\u2013\u2014]+|[\s:]+$/g, '').slice(0, 150); }

  outline.parseOutline = function (text) {
    var rows = [], chapterIndent = -1, haveChapter = false;
    String(text === undefined || text === null ? '' : text).replace(/\r\n?/g, '\n').split('\n').slice(0, 5000).forEach(function (raw) {
      var line = raw.replace(/\t/g, '    ').replace(/\s+$/, '');
      if (!line.trim()) return;
      var indent = line.length - line.replace(/^\s+/, '').length, s = line.trim(), m;
      function chapter(t) { var title = clean(t); if (!title) return; rows.push({ level: 1, title: title }); haveChapter = true; chapterIndent = indent; }
      function topic(t) { var title = clean(t); if (!title) return; if (!haveChapter) { chapter(title); return; } rows.push({ level: 2, title: title }); }
      if ((m = KEYWORD.exec(s)) && (m[2] || /^\d+$/.test(m[1]))) {
        // "Chapter 3" alone keeps its number as the title; "Unit 2 - Title" keeps the title.
        chapter(m[2] ? m[2] : s);
      } else if ((m = DOTTED.exec(s)) && /^[A-Za-z(]/.test(m[2])) {
        topic(m[2]);
      } else if ((m = SINGLE.exec(s))) {
        if (haveChapter && indent > chapterIndent) topic(m[2]); else chapter(m[2]);
      } else if ((m = BULLET.exec(s))) {
        topic(m[1]);
      } else {
        topic(s);   // a plain line under a chapter is a topic; with no chapter yet it becomes one
      }
    });
    return rows;
  };

  function copy(rows) { return rows.map(function (r) { return { level: r.level, title: r.title }; }); }
  function chapterStart(rows, i) { for (var j = i; j >= 0; j--) if (rows[j].level === 1) return j; return -1; }
  function chapterEnd(rows, i) { var j = i + 1; while (j < rows.length && rows[j].level !== 1) j++; return j; }

  outline.rename = function (rows, i, title) { var r = copy(rows), t = clean(title); if (r[i] && t) r[i].title = t; return r; };
  outline.remove = function (rows, i) {
    var r = copy(rows);
    if (!r[i]) return r;
    // removing a chapter removes its topics too
    if (r[i].level === 1) r.splice(i, chapterEnd(r, i) - i); else r.splice(i, 1);
    return r;
  };
  // A chapter becomes a topic of the chapter before it (merge). A topic below level 2 stays a topic.
  outline.indent = function (rows, i) {
    var r = copy(rows);
    if (r[i] && r[i].level === 1 && chapterStart(r, i - 1) >= 0) r[i].level = 2;
    return r;
  };
  // A topic becomes a chapter and the topics after it belong to it (split).
  outline.outdent = function (rows, i) { var r = copy(rows); if (r[i] && r[i].level === 2) r[i].level = 1; return r; };
  // Move topic i to the end of the chapter that starts at row `chapterRow`.
  outline.moveTopic = function (rows, i, chapterRow) {
    var r = copy(rows);
    if (!r[i] || r[i].level !== 2 || !r[chapterRow] || r[chapterRow].level !== 1) return r;
    var t = r.splice(i, 1)[0];
    if (i < chapterRow) chapterRow -= 1;
    r.splice(chapterEnd(r, chapterRow), 0, t);
    return r;
  };
  outline.toChapters = function (rows) {
    var out = [];
    (rows || []).forEach(function (r) {
      if (r.level === 1) out.push({ title: r.title, topics: [] });
      else if (out.length) out[out.length - 1].topics.push(r.title);
    });
    return out;
  };

  // plan: A1.plan. dest: {book: existing id | '', newBook: {title, unit, lane, source}, amount (default per chapter), tag, goals, part: existing part id | 'new' | '',
  // partTitle, lane, ids: current chapter ids of the existing book}. customTopics: state.customTopics.
  // Returns {ok, overlay, customTopics, chapterIds, bookId, partId} or {ok: false, error}.
  outline.importInto = function (plan, ov, customTopics, chapters, dest, laneIds) {
    var d = dest || {}, o = ov, bookId = d.book, unit = d.unit || 'pages', ids = (d.ids || []).slice(), res;
    if (!chapters || !chapters.length) return { ok: false, error: 'There is nothing to add yet.' };
    if (!bookId) {
      res = plan.addBook(o, d.newBook || {});
      if (!res.ok) return res;
      o = res.overlay; bookId = res.id; unit = (d.newBook && d.newBook.unit) || 'pages'; ids = [];
    }
    var lane = d.lane === 'P' ? 'P' : 'M', partId = d.part && d.part !== 'new' ? d.part : '';
    if (d.part === 'new') {
      res = plan.addPart(o, { title: d.partTitle || (d.newBook && d.newBook.title) || 'Imported syllabus', lane: lane }, laneIds || []);
      if (!res.ok) return res;
      o = res.overlay; partId = res.id;
    }
    var ct = JSON.parse(JSON.stringify(customTopics || {})), chapterIds = [];
    chapters.forEach(function (c) {
      var r = plan.addItem(o, { book: bookId, title: c.title, unit: unit, total: d.amount, tag: d.tag, goals: d.goals, part: partId || undefined }, ids);
      if (!r.ok) return;
      o = r.overlay; ids.push(r.id); chapterIds.push(r.id);
      if (c.topics.length) ct[r.id] = c.topics.map(function (t, i) { return { id: 'u:' + r.id + ':' + (i + 1), title: t.slice(0, 150) }; });
    });
    return { ok: true, overlay: o, customTopics: ct, chapterIds: chapterIds, bookId: bookId, partId: partId };
  };

  root.A1 = root.A1 || {};
  root.A1.outline = outline;
  if (typeof module !== 'undefined' && module.exports) module.exports = outline;
})(typeof window !== 'undefined' ? window : globalThis);
