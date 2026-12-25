/*
 * plan.js - your own plan on top of the built-in plan (pure functions, no DOM, no clock).
 *
 * Classic script. In the browser it sets window.A1.plan; in Node, require('./app/js/plan.js') returns the same object.
 * The built-in plan stays in data.js, books.js and toc.js and is never changed. What you add, edit, move or delete is a small overlay
 * saved as state.plan. effectivePlan(baseData, baseBooks, overlay, opts) merges the two. With an empty overlay it returns the base plan itself
 * (same arrays, same objects), so nothing changes until you edit something. Deleting is soft: the item is hidden and listed in
 * overlay.deleted until you restore it. Logs, progress and ticks are never touched.
 *
 * Overlay shape (state.plan)
 *   books [{id: 'ub3', title, unit, lane, source, note}]           your own resources
 *   items [{id: 'ub3-4', book, title, unit, total, pageStart, pageEnd, tag, goals}]   your own chapters
 *   bookEdits {bookId: {title, unit, source, note, lane}}          itemEdits {itemId: {title, unit, total, pageStart, pageEnd, tag, goals, book, note}}
 *   topicEdits {topicId: {title}}   topicOrder {itemId: [topic ids]}
 *   parts [{id: 'UP5', lane, title, short, notBefore}]             your own parts (blocks)
 *   partEdits {partId: {title, short, lane, notBefore, hours}}     hours = "work left" you typed (the engine uses it instead of the calculated hours)
 *   assign {itemId: partId | ''}                                  which part holds a chapter ('' = none, it goes to the extras bucket)
 *   order {books: [ids], items: {bookId: [ids]}, parts: {M: [ids], P: [ids]}, partItems: {partId: [ids]}}
 *   deleted [{kind: 'book'|'item'|'topic'|'part', id, name, at, n, hours}]
 *   keep {itemId: true}   chapters you reviewed under "Check these" and kept
 *   shiftWeeks   whole weeks every movable part is moved (negative = earlier)   seq   id counter
 */
(function (root) {
  'use strict';

  var plan = {};
  var LANES = ['M', 'P'], UNITS = ['pages', 'lectures', 'exercises', 'problems'], TAGS = ['essential', 'stretch', 'optional'], GOALS = ['gate', 'quant', 'aiml', 'swe'];
  var KINDS = ['book', 'item', 'topic', 'part'];

  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function str(v, n) { return typeof v === 'string' ? v.trim().slice(0, n) : ''; }
  function okId(v) { return typeof v === 'string' && /^[A-Za-z0-9:_.\-]{1,80}$/.test(v); }
  function numOrNull(v) { if (v === '' || v === null || v === undefined) return null; var n = Number(v); return isFinite(n) ? n : null; }
  function posOrNull(v) { var n = numOrNull(v); return n !== null && n > 0 && n <= 1e6 ? n : null; }
  function idList(v) { var seen = {}; return (Array.isArray(v) ? v : []).filter(function (x) { return okId(x) && !seen[x] && (seen[x] = true); }); }

  plan.emptyOverlay = function () {
    return { books: [], items: [], bookEdits: {}, itemEdits: {}, topicEdits: {}, topicOrder: {}, parts: [], partEdits: {}, assign: {}, order: { books: [], items: {}, parts: { M: [], P: [] }, partItems: {} },
      deleted: [], keep: {}, shiftWeeks: 0, seq: 0 };
  };

  function cleanEdit(e) {
    var o = {};
    if (!isObj(e)) return o;
    if (typeof e.title === 'string' && str(e.title, 120)) o.title = str(e.title, 120);
    if (typeof e.short === 'string' && str(e.short, 30)) o.short = str(e.short, 30);
    if (UNITS.indexOf(e.unit) >= 0) o.unit = e.unit;
    if (e.total !== undefined) o.total = posOrNull(e.total);
    if (e.pageStart !== undefined) o.pageStart = posOrNull(e.pageStart);
    if (e.pageEnd !== undefined) o.pageEnd = posOrNull(e.pageEnd);
    if (TAGS.indexOf(e.tag) >= 0) o.tag = e.tag;
    if (Array.isArray(e.goals)) o.goals = e.goals.filter(function (g, i, a) { return GOALS.indexOf(g) >= 0 && a.indexOf(g) === i; });
    if (okId(e.book)) o.book = e.book;
    if (typeof e.source === 'string') o.source = str(e.source, 200);
    if (typeof e.note === 'string') o.note = str(e.note, 300);
    if (LANES.indexOf(e.lane) >= 0) o.lane = e.lane;
    if (e.notBefore !== undefined) o.notBefore = typeof e.notBefore === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.notBefore) ? e.notBefore : null;
    if (e.hours !== undefined) { var h = numOrNull(e.hours); o.hours = h !== null && h >= 0 && h <= 100000 ? h : null; }
    return o;
  }
  function cleanMap(m, fn) {
    var out = {};
    if (isObj(m)) Object.keys(m).forEach(function (k) { if (okId(k)) { var v = fn(m[k]); if (v !== undefined) out[k] = v; } });
    return out;
  }
  function cleanOwn(list, withBook) {
    var seen = {};
    return (Array.isArray(list) ? list : []).filter(function (r) { return isObj(r) && okId(r.id) && !seen[r.id] && (seen[r.id] = true) && str(r.title, 120); }).slice(0, 5000).map(function (r) {
      var e = cleanEdit(r), o = { id: r.id, title: e.title };
      if (withBook === 'item') { o.book = okId(r.book) ? r.book : ''; o.unit = e.unit || 'pages'; o.total = e.total === undefined ? null : e.total; o.pageStart = e.pageStart === undefined ? null : e.pageStart; o.pageEnd = e.pageEnd === undefined ? null : e.pageEnd; o.tag = e.tag || 'stretch'; o.goals = e.goals || []; }
      else if (withBook === 'part') { o.lane = e.lane || 'M'; o.short = e.short || str(e.title, 30); o.notBefore = e.notBefore || null; }
      else { o.unit = e.unit || 'pages'; o.lane = e.lane || 'M'; o.source = e.source || ''; o.note = e.note || ''; }
      return o;
    });
  }
  // Any parsed object into a safe overlay (store.js). Unknown fields are dropped; bad values are skipped, never thrown.
  plan.cleanOverlay = function (raw) {
    var o = plan.emptyOverlay();
    if (!isObj(raw)) return o;
    o.books = cleanOwn(raw.books, 'book'); o.items = cleanOwn(raw.items, 'item').filter(function (i) { return i.book; }); o.parts = cleanOwn(raw.parts, 'part');
    o.bookEdits = cleanMap(raw.bookEdits, function (v) { return cleanEdit(v); });
    o.itemEdits = cleanMap(raw.itemEdits, function (v) { return cleanEdit(v); });
    o.partEdits = cleanMap(raw.partEdits, function (v) { return cleanEdit(v); });
    o.topicEdits = cleanMap(raw.topicEdits, function (v) { var t = isObj(v) ? str(v.title, 150) : ''; return t ? { title: t } : undefined; });
    o.topicOrder = cleanMap(raw.topicOrder, function (v) { var l = idList(v); return l.length ? l : undefined; });
    o.assign = cleanMap(raw.assign, function (v) { return v === '' || okId(v) ? v : undefined; });
    o.keep = cleanMap(raw.keep, function (v) { return v === true ? true : undefined; });
    var od = isObj(raw.order) ? raw.order : {};
    o.order.books = idList(od.books);
    o.order.items = cleanMap(od.items, function (v) { var l = idList(v); return l.length ? l : undefined; });
    o.order.partItems = cleanMap(od.partItems, function (v) { var l = idList(v); return l.length ? l : undefined; });
    LANES.forEach(function (l) { o.order.parts[l] = idList(isObj(od.parts) ? od.parts[l] : []); });
    var seen = {};
    o.deleted = (Array.isArray(raw.deleted) ? raw.deleted : []).filter(function (d) {
      return isObj(d) && KINDS.indexOf(d.kind) >= 0 && okId(d.id) && !seen[d.kind + d.id] && (seen[d.kind + d.id] = true);
    }).slice(0, 5000).map(function (d) { return { kind: d.kind, id: d.id, name: str(d.name, 120), at: typeof d.at === 'string' ? d.at.slice(0, 10) : '', n: Math.max(0, Math.round(Number(d.n) || 0)), hours: Math.max(0, Math.round((Number(d.hours) || 0) * 10) / 10) }; });
    var w = Math.round(Number(raw.shiftWeeks));
    o.shiftWeeks = isFinite(w) ? Math.max(-520, Math.min(520, w)) : 0;
    o.seq = Math.max(0, Math.round(Number(raw.seq) || 0));
    var maxId = 0;
    o.books.concat(o.items, o.parts).forEach(function (r) { var m = /(\d+)$/.exec(r.id); if (m) maxId = Math.max(maxId, Number(m[1])); });
    if (o.seq < maxId) o.seq = maxId;
    return o;
  };
  plan.isEmpty = function (ov) {
    if (!ov) return true;
    var c = plan.cleanOverlay(ov);
    return JSON.stringify(c) === JSON.stringify(plan.emptyOverlay());
  };
  // Cache key: the content of the overlay (seq is not part of what you see).
  plan.signature = function (ov) { return ov ? JSON.stringify(ov) : ''; };

  /* ---------------- dates ---------------- */

  plan.shiftDate = function (iso, weeks) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso)) || !weeks) return iso;
    var t = Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) + weeks * 7 * 86400000;
    return new Date(t).toISOString().slice(0, 10);
  };
  plan.shiftText = function (weeks) { var w = Math.round(Number(weeks) || 0); return (w > 0 ? '+' : w < 0 ? '-' : '') + Math.abs(w) + ' week' + (Math.abs(w) === 1 ? '' : 's'); };

  // Your own deadline moves with the plan only when it has moves: true. Built-in (external) deadlines are never passed here.
  plan.deadlineDate = function (d, weeks) { return d && d.moves ? plan.shiftDate(d.date, weeks) : (d ? d.date : null); };

  // The two questions before a delete. info: {n: chapters or topics it holds, hours: logged hours}. The second one names the undo.
  plan.confirmText = function (kind, name, info) {
    var n = (info && info.n) || 0, h = (info && info.hours) || 0, noun = kind === 'part' || kind === 'book' ? 'chapter' : 'topic';
    var first = 'Delete ' + name + '?' + (kind === 'item' ? '' : ' It has ' + n + ' ' + noun + (n === 1 ? '' : 's')) + (kind === 'item' || kind === 'topic' ? ' ' : ' and ') + (Math.round(h * 10) / 10) + ' hours logged';
    if (kind === 'item' || kind === 'topic') first = 'Delete ' + name + '? ' + (Math.round(h * 10) / 10) + ' hours logged on it';
    return { first: first, second: 'Really delete? You can undo this from Settings > Data > Restore deleted', yes: 'Delete', no: 'Cancel' };
  };

  /* ---------------- the effective plan ---------------- */

  function orderBy(list, ids, key) {
    if (!ids || !ids.length) return list;
    var pos = {}; ids.forEach(function (id, i) { pos[id] = i; });
    return list.map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) {
      var pa = pos[key(a.x)], pb = pos[key(b.x)];
      if (pa === undefined && pb === undefined) return a.i - b.i;
      if (pa === undefined) return 1;
      if (pb === undefined) return -1;
      return pa - pb;
    }).map(function (z) { return z.x; });
  }

  // D: data.js (blocksFor, shape of a block). B: {books, items} (books.js plus your older own resources). ov: overlay.
  // opts: {blockItems: {blockId: [itemId]}, trackBlock: {itemId: blockId}, project: {itemId: true}}
  plan.effectivePlan = function (D, B, ov, opts) {
    var o = opts || {}, base0 = o.blockItems || {}, track0 = o.trackBlock || {}, project = o.project || {};
    var empty = plan.isEmpty(ov), cleaned = empty ? plan.emptyOverlay() : plan.cleanOverlay(ov);
    var baseUnmapped = {}, mapped0 = {};
    Object.keys(base0).forEach(function (k) { base0[k].forEach(function (id) { mapped0[id] = true; }); });
    B.items.forEach(function (i) { if (!mapped0[i.id] && !track0[i.id] && !i.track && !project[i.id]) baseUnmapped[i.id] = true; });
    var eff = { empty: empty, overlay: cleaned, shiftWeeks: empty ? 0 : cleaned.shiftWeeks, deleted: cleaned.deleted, baseUnmapped: baseUnmapped, project: project, keep: cleaned.keep,
      topicOrder: cleaned.topicOrder };
    function hid(kind) { var m = {}; cleaned.deleted.forEach(function (d) { if (d.kind === kind) m[d.id] = d; }); return m; }
    eff.hiddenBooks = hid('book'); eff.hiddenItems = hid('item'); eff.hiddenParts = hid('part');
    var memo = {};
    eff.blocksFor = function (target) {
      if (empty) return D.blocksFor(target);
      if (memo[target]) return memo[target];
      var base = D.blocksFor(target), byLane = { M: [], P: [] };
      base.map(function (b) { return Object.assign({}, b, cleaned.partEdits[b.id] ? blockEdit(cleaned.partEdits[b.id]) : {}); })
        .concat(cleaned.parts.map(function (p) { return { id: p.id, lane: p.lane, short: p.short || p.title, title: p.title, weeks: 0, notBefore: p.notBefore || null, sources: '', exitTest: '', dependsDeadline: [], note: '', custom: true }; })
          .map(function (b) { return Object.assign(b, cleaned.partEdits[b.id] ? blockEdit(cleaned.partEdits[b.id]) : {}); }))
        .forEach(function (b) { if (!eff.hiddenParts[b.id] && byLane[b.lane]) byLane[b.lane].push(b); });
      LANES.forEach(function (l) { byLane[l] = orderBy(byLane[l], cleaned.order.parts[l], function (b) { return b.id; }); });
      memo[target] = byLane.M.concat(byLane.P);
      return memo[target];
    };
    function blockEdit(e) {
      var r = {};
      if (e.title) r.title = e.title;
      if (e.short) r.short = e.short; else if (e.title) r.short = e.title.slice(0, 30);
      if (e.lane) r.lane = e.lane;
      if (e.notBefore !== undefined) r.notBefore = e.notBefore;
      if (e.hours !== undefined && e.hours !== null) r.hoursOverride = e.hours;
      return r;
    }
    if (empty) {
      eff.books = B.books; eff.items = B.items; eff.blockItems = base0; eff.trackBlock = track0; eff.bookOrder = null;
      eff.partOf = function (id) { return track0[id] || (Object.keys(base0).filter(function (k) { return base0[k].indexOf(id) >= 0; })[0]) || ''; };
      return eff;
    }
    // books
    var books = B.books.filter(function (b) { return !eff.hiddenBooks[b.id]; }).map(function (b) { var e = cleaned.bookEdits[b.id]; return e ? Object.assign({}, b, bookFields(e)) : b; });
    cleaned.books.forEach(function (r) {
      if (eff.hiddenBooks[r.id]) return;
      var e = cleaned.bookEdits[r.id] || {}, unit = e.unit || r.unit;
      books.push(Object.assign({ id: r.id, title: r.title, author: 'You', edition: 'your own resource', unit: unit, pageStart: null, pageEnd: null, role: 'practice', verified: false, source: r.source, topicsSource: '',
        topicsVerified: true, note: r.note || 'Added by you. Hours use an assumed rate until you log sessions.', caution: '', rowWord: 'chapters', custom: true, own: true, lane: r.lane, total: null }, bookFields(e)));
    });
    function bookFields(e) { var r = {}; ['title', 'unit', 'source', 'note', 'lane'].forEach(function (k) { if (e[k] !== undefined && e[k] !== '') r[k] = e[k]; }); return r; }
    books = orderBy(books, cleaned.order.books, function (b) { return b.id; });
    var bookIds = {}; books.forEach(function (b) { bookIds[b.id] = b; });
    // items
    function topicsOf(it) {
      var hide = {}; cleaned.deleted.forEach(function (d) { if (d.kind === 'topic') hide[d.id] = true; });
      return (it.topics || []).filter(function (t) { return !hide[t.id]; }).map(function (t) { var e = cleaned.topicEdits[t.id]; return e ? Object.assign({}, t, { title: e.title }) : t; });
    }
    function itemFields(e, it) {
      var r = {};
      ['title', 'unit', 'total', 'pageStart', 'pageEnd', 'tag', 'goals', 'book', 'note'].forEach(function (k) { if (e[k] !== undefined && !(k === 'title' && !e[k])) r[k] = e[k]; });
      if (e.tag) { r.skip = false; }
      var u = r.unit || it.unit, ps = r.pageStart !== undefined ? r.pageStart : it.pageStart, pe = r.pageEnd !== undefined ? r.pageEnd : it.pageEnd;
      if (u === 'pages' && ps !== null && ps !== undefined && pe !== null && pe !== undefined && pe >= ps) r.total = pe - ps + 1;
      return r;
    }
    var baseItems = B.items.filter(function (i) { return !eff.hiddenItems[i.id]; }), ownItems = cleaned.items.filter(function (i) { return !eff.hiddenItems[i.id]; }).map(function (r) {
      return { id: r.id, book: r.book, key: '', title: r.title, unit: r.unit, total: r.total, pageStart: r.pageStart, pageEnd: r.pageEnd, tag: r.tag, tagReason: 'Your own chapter.', verified: false, source: '',
        note: '', skip: false, track: false, topics: [], topicsVerified: true, atomic: true, topicsSource: '', goals: r.goals.slice(), custom: true, own: true };
    });
    var all = baseItems.concat(ownItems).map(function (it) {
      var e = cleaned.itemEdits[it.id], c = e ? Object.assign({}, it, itemFields(e, it)) : it;
      if (it.topics && it.topics.length) {
        var t = topicsOf(it);
        if (e || t.length !== it.topics.length || t.some(function (x, i) { return x !== it.topics[i]; })) c = c === it ? Object.assign({}, it) : c;
        c.topics = t;
      }
      return c;
    }).filter(function (it) { return bookIds[it.book]; });
    // group by book (first appearance), then your order inside each book
    var bucket = {}, seq = [];
    all.forEach(function (it) { if (!bucket[it.book]) { bucket[it.book] = []; seq.push(it.book); } bucket[it.book].push(it); });
    var items = [];
    seq.forEach(function (b) { orderBy(bucket[b], cleaned.order.items[b], function (x) { return x.id; }).forEach(function (x) { items.push(x); }); });
    // totals of your own books are the sum of their chapters
    books.forEach(function (b) {
      if (!b.own) return;
      var its = items.filter(function (i) { return i.book === b.id; });
      b.total = its.length && its.every(function (i) { return i.total !== null && i.total !== undefined; }) ? its.reduce(function (a, i) { return a + i.total; }, 0) : null;
    });
    eff.books = books; eff.items = items; eff.bookOrder = books.map(function (b) { return b.id; });
    var byItem = {}; items.forEach(function (i) { byItem[i.id] = i; });
    // parts: which chapters each part holds
    var blockItems = {}, trackBlock = {}, partIds = {};
    var allBlocks = eff.blocksFor(2030).concat(eff.blocksFor(2029)); allBlocks.forEach(function (b) { partIds[b.id] = true; });
    Object.keys(base0).forEach(function (k) {
      if (eff.hiddenParts[k]) return;
      blockItems[k] = base0[k].filter(function (id) { return byItem[id] && cleaned.assign[id] === undefined; });
      if (!blockItems[k].length && base0[k].length) blockItems[k] = [];
    });
    Object.keys(track0).forEach(function (id) { if (byItem[id] && !eff.hiddenParts[track0[id]] && cleaned.assign[id] === undefined) trackBlock[id] = track0[id]; });
    cleaned.parts.forEach(function (p) { if (!eff.hiddenParts[p.id] && !blockItems[p.id]) blockItems[p.id] = []; });
    Object.keys(cleaned.assign).forEach(function (id) {
      var pid = cleaned.assign[id];
      if (!byItem[id] || !pid || !partIds[pid] || eff.hiddenParts[pid]) return;
      (blockItems[pid] = blockItems[pid] || []).push(id);
    });
    Object.keys(blockItems).forEach(function (k) {
      blockItems[k] = orderBy(blockItems[k], cleaned.order.partItems[k], function (id) { return id; });
      // a part that held rows in the base plan keeps its list (even if empty now); a part of yours with none has no rows
      if (!blockItems[k].length && !base0[k]) delete blockItems[k];
    });
    eff.blockItems = blockItems; eff.trackBlock = trackBlock;
    eff.partOf = function (id) {
      if (trackBlock[id]) return trackBlock[id];
      var f = ''; Object.keys(blockItems).forEach(function (k) { if (blockItems[k].indexOf(id) >= 0) f = k; });
      return f;
    };
    return eff;
  };

  /* ---------------- checks that read the effective plan ---------------- */

  // Chapters that are in no part and were not already outside every part in the built-in plan (those wait in the extras bucket on purpose).
  // needed(item) decides whether a chapter counts (not skipped, not switched off by a goal). Returns [{id, why}].
  plan.coverage = function (eff, needed) {
    var out = [];
    eff.items.forEach(function (it) {
      if (it.track || it.skip || eff.project[it.id] || eff.partOf(it.id) || (needed && !needed(it))) return;
      if (eff.baseUnmapped[it.id] && !(eff.overlay.assign[it.id] === '' || eff.overlay.assign[it.id] !== undefined)) return;
      out.push({ id: it.id, why: it.own ? 'New chapter, no part yet' : 'Its part was deleted or you moved it out' });
    });
    return out;
  };

  // gate.js reverse index: itemId -> [gate topic titles] (topic-level maps count for their chapter).
  plan.gateIndex = function (gate) {
    var idx = {};
    if (gate && gate.sections) gate.sections.forEach(function (s) {
      s.topics.forEach(function (t) { t.map.forEach(function (ref) { var id = String(ref).split(':')[0]; (idx[id] = idx[id] || []); if (idx[id].indexOf(s.id + ': ' + t.title) < 0) idx[id].push(s.id + ': ' + t.title); }); });
    });
    return idx;
  };
  // Why a chapter is in the plan: the GATE topics it covers, the goals it serves, and the plan's own reason.
  plan.whyNeeded = function (it, gateIdx) {
    return { gate: (gateIdx && gateIdx[it.id]) || [], goals: (it.goals || []).slice(), reason: it.tagReason || '' };
  };
  // Must-do chapters that serve no GATE topic and carry only Quant, AI/ML or SWE goals. Advice only: nothing is cut.
  // tagOf(item) gives the effective priority.
  plan.checkThese = function (eff, gateIdx, tagOf) {
    return eff.items.filter(function (it) {
      var g = it.goals || [];
      return !it.own && !it.track && !it.skip && g.length > 0 && g.indexOf('gate') < 0 && !(gateIdx[it.id] && gateIdx[it.id].length) && !eff.keep[it.id] && tagOf(it) === 'essential';
    });
  };

  /* ---------------- edits (each returns a new overlay) ---------------- */

  function work(ov) { return plan.cleanOverlay(copy(ov || plan.emptyOverlay())); }
  function nextId(o, prefix) { o.seq += 1; return prefix + o.seq; }
  function entry(kind, id, name, at, n, hours) { return { kind: kind, id: id, name: str(name, 120), at: at || '', n: n || 0, hours: hours || 0 }; }
  function insertAt(ids, id, beforeId, afterId) {
    var l = ids.filter(function (x) { return x !== id; }), i = l.length;
    if (beforeId && l.indexOf(beforeId) >= 0) i = l.indexOf(beforeId);
    else if (afterId && l.indexOf(afterId) >= 0) i = l.indexOf(afterId) + 1;
    l.splice(i, 0, id);
    return l;
  }

  plan.addBook = function (ov, f) {
    var o = work(ov), title = str(f && f.title, 120);
    if (!title) return { ok: false, error: 'Give the resource a name.' };
    var id = nextId(o, 'ub');
    o.books.push({ id: id, title: title, unit: UNITS.indexOf(f.unit) >= 0 ? f.unit : 'pages', lane: f.lane === 'P' ? 'P' : 'M', source: str(f.source, 200), note: str(f.note, 300) });
    return { ok: true, overlay: o, id: id };
  };
  plan.editBook = function (ov, id, patch) {
    var o = work(ov), e = cleanEdit(patch);
    if (patch && patch.title !== undefined && !e.title) return { ok: false, error: 'A resource needs a name.' };
    o.bookEdits[id] = Object.assign({}, o.bookEdits[id], e);
    return { ok: true, overlay: o };
  };
  plan.deleteBook = function (ov, id, name, at, n, hours) { var o = work(ov); if (!o.deleted.some(function (d) { return d.kind === 'book' && d.id === id; })) o.deleted.push(entry('book', id, name, at, n, hours)); return o; };

  // at: {before: itemId, after: itemId} or nothing (end of the book). ids: the book's current chapter ids in order.
  plan.addItem = function (ov, f, ids, at) {
    var o = work(ov), title = str(f && f.title, 120);
    if (!title) return { ok: false, error: 'Give the chapter a name.' };
    if (!okId(f.book)) return { ok: false, error: 'Pick a resource.' };
    var unit = UNITS.indexOf(f.unit) >= 0 ? f.unit : 'pages', e = cleanEdit({ total: f.total, pageStart: f.pageStart, pageEnd: f.pageEnd, goals: f.goals, tag: f.tag }), total = e.total === undefined ? null : e.total;
    var ps = e.pageStart === undefined ? null : e.pageStart, pe = e.pageEnd === undefined ? null : e.pageEnd;
    if (unit === 'pages' && ps !== null && pe !== null && pe >= ps) total = pe - ps + 1;
    var id = nextId(o, f.book + '-');
    o.items.push({ id: id, book: f.book, title: title, unit: unit, total: total, pageStart: ps, pageEnd: pe, tag: e.tag || 'stretch', goals: e.goals || [] });
    o.order.items[f.book] = insertAt(ids || [], id, at && at.before, at && at.after);
    if (f.part !== undefined && f.part !== null) o.assign[id] = String(f.part);
    return { ok: true, overlay: o, id: id };
  };
  plan.editItem = function (ov, id, patch) {
    var o = work(ov), e = cleanEdit(patch);
    if (patch && patch.title !== undefined && !e.title) return { ok: false, error: 'A chapter needs a name.' };
    o.itemEdits[id] = Object.assign({}, o.itemEdits[id], e);
    if (patch && patch.part !== undefined) o.assign[id] = String(patch.part || '');
    return { ok: true, overlay: o };
  };
  // Move a chapter to another resource. ids: the target book's chapter ids in order; at: {before|after} or the end.
  plan.moveItem = function (ov, id, bookId, ids, at) {
    var o = work(ov);
    o.itemEdits[id] = Object.assign({}, o.itemEdits[id], { book: bookId });
    o.order.items[bookId] = insertAt(ids || [], id, at && at.before, at && at.after);
    return o;
  };
  // dir -1 up, +1 down. ids: the book's current chapter ids in order. Returns the overlay (unchanged at the ends).
  plan.moveWithin = function (ov, key, ids, id, dir) {
    var o = work(ov), l = ids.slice(), i = l.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= l.length) return o;
    l.splice(i, 1); l.splice(j, 0, id);
    if (key.kind === 'items') o.order.items[key.id] = l;
    else if (key.kind === 'parts') o.order.parts[key.id] = l;
    else if (key.kind === 'books') o.order.books = l;
    else if (key.kind === 'partItems') o.order.partItems[key.id] = l;
    else if (key.kind === 'topics') o.topicOrder[key.id] = l;
    return o;
  };
  plan.deleteItem = function (ov, id, name, at, hours) { var o = work(ov); if (!o.deleted.some(function (d) { return d.kind === 'item' && d.id === id; })) o.deleted.push(entry('item', id, name, at, 0, hours)); return o; };
  plan.renameTopic = function (ov, id, title) {
    var t = str(title, 150);
    if (!t) return { ok: false, error: 'A topic needs a name.' };
    var o = work(ov); o.topicEdits[id] = { title: t }; return { ok: true, overlay: o };
  };
  plan.deleteTopic = function (ov, id, name, at) { var o = work(ov); if (!o.deleted.some(function (d) { return d.kind === 'topic' && d.id === id; })) o.deleted.push(entry('topic', id, name, at)); return o; };

  // laneIds: the lane's current part ids in order. f: {title, lane, notBefore, items: [ids], before|after: part id}
  plan.addPart = function (ov, f, laneIds) {
    var o = work(ov), title = str(f && f.title, 120), lane = f && f.lane === 'P' ? 'P' : 'M';
    if (!title) return { ok: false, error: 'Give the part a name.' };
    var nb = f.notBefore && /^\d{4}-\d{2}-\d{2}$/.test(f.notBefore) ? f.notBefore : null, id = nextId(o, 'UP');
    o.parts.push({ id: id, lane: lane, title: title, short: title.slice(0, 30), notBefore: nb });
    o.order.parts[lane] = insertAt(laneIds || [], id, f.before, f.after);
    (f.items || []).forEach(function (i) { o.assign[i] = id; });
    return { ok: true, overlay: o, id: id };
  };
  plan.editPart = function (ov, id, patch) {
    var o = work(ov), e = cleanEdit(patch);
    if (patch && patch.title !== undefined && !e.title) return { ok: false, error: 'A part needs a name.' };
    o.partEdits[id] = Object.assign({}, o.partEdits[id], e);
    return { ok: true, overlay: o };
  };
  // hours: number = your work left; null = use the calculated hours again.
  plan.setPartHours = function (ov, id, hours) {
    var o = work(ov), h = numOrNull(hours);
    if (h !== null && (h < 0 || h > 100000)) return { ok: false, error: 'Hours must be 0 or more.' };
    o.partEdits[id] = Object.assign({}, o.partEdits[id], { hours: h });
    if (h === null) { delete o.partEdits[id].hours; if (!Object.keys(o.partEdits[id]).length) delete o.partEdits[id]; }
    return { ok: true, overlay: o };
  };
  plan.assign = function (ov, itemId, partId) { var o = work(ov); o.assign[itemId] = partId || ''; return o; };
  plan.deletePart = function (ov, id, name, at, n, hours) { var o = work(ov); if (!o.deleted.some(function (d) { return d.kind === 'part' && d.id === id; })) o.deleted.push(entry('part', id, name, at, n, hours)); return o; };
  plan.restore = function (ov, kind, id) { var o = work(ov); o.deleted = o.deleted.filter(function (d) { return !(d.kind === kind && d.id === id); }); return o; };
  plan.setShift = function (ov, weeks) { var o = work(ov), w = Math.round(Number(weeks)); o.shiftWeeks = isFinite(w) ? Math.max(-520, Math.min(520, w)) : 0; return o; };
  plan.keepItem = function (ov, id) { var o = work(ov); o.keep[id] = true; return o; };

  root.A1 = root.A1 || {};
  root.A1.plan = plan;
  if (typeof module !== 'undefined' && module.exports) module.exports = plan;
})(typeof window !== 'undefined' ? window : globalThis);
