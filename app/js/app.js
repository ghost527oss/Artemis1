/*
 * app.js - views and hash router for the Artemis1 planner.
 *
 * Classic script, loaded last. Uses A1.schedule (date logic), A1.data (plan
 * content) and A1.store (localStorage). All user and imported text is written
 * with textContent / createElement, never innerHTML.
 *
 * Today's date comes from todayISO() only. For testing, '?today=YYYY-MM-DD'
 * in the URL overrides it.
 */
(function (root) {
  'use strict';

  var A1 = root.A1;
  var S = A1.schedule;
  var D = A1.data;
  var PC = A1.pace;
  var store = A1.store;
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var CH = A1.charts;
  var BK = A1.books;
  var PRD0 = A1.data.projects;

  var state = store.load();
  var ALIAS = { planner: 'targets', reports: 'log', metrics: 'milestones' };   // pages folded into others: old links still work
  var lastRoute = '', prevRoute = '';

  var RESULTS = ['S', 'S*', 'M', 'T'];
  var ITEM_STATUS = ['todo', 'doing', 'done'];
  var DL_STATUS = ['watching', 'applied', 'interview', 'result'];
  var MS_STATUS = ['not set', 'on track', 'hit', 'missed'];
  var METRICS = [
    { kind: 'cf', title: 'Codeforces rating' },
    { kind: 'zetamac', title: 'Zetamac score' },
    { kind: 'mock', title: 'Mock / test score (%)' }
  ];
  var DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  // ---------- small helpers ----------

  function todayISO() {
    var m = /[?&]today=(\d{4}-\d{2}-\d{2})/.exec(root.location.search);
    if (m && S.isISO(m[1])) return m[1];
    var d = new Date();
    var iso = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    return iso;
  }

  function append(node, kids) {
    if (kids === undefined || kids === null || kids === false) return;
    if (!Array.isArray(kids)) kids = [kids];
    kids.forEach(function (k) {
      if (k === undefined || k === null || k === false) return;
      if (Array.isArray(k)) { append(node, k); return; }
      node.appendChild(typeof k === 'object' ? k : document.createTextNode(String(k)));
    });
  }

  // el('input', {type: 'date', value: x, onchange: fn}, kids)
  function el(tag, props, kids) {
    var n = document.createElement(tag);
    var value;
    Object.keys(props || {}).forEach(function (k) {
      var v = props[k];
      if (v === undefined || v === null || v === false) return;
      if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else if (k === 'text') n.textContent = String(v);
      else if (k === 'value') value = v;
      else if (k === 'className' || k === 'checked' || k === 'disabled') n[k] = v;
      else n.setAttribute(k, v === true ? '' : String(v));
    });
    append(n, kids);
    if (value !== undefined) n.value = String(value);
    return n;
  }

  function field(label, input, wide) {
    return el('label', { className: wide ? 'wide' : '' }, [label, input]);
  }

  function select(options, value, props) {
    props = props || {};
    props.value = value;
    return el('select', props, options.map(function (o) {
      var v = typeof o === 'object' ? o.value : o;
      var t = typeof o === 'object' ? o.text : o;
      return el('option', { value: v, text: t });
    }));
  }

  // stack: under 600px each row becomes a block with "Header: value" lines instead of scrolling sideways.
  function table(headers, rows, rowClass, stack) {
    return el('div', { className: 'wrap' + (stack ? ' stackwrap' : '') }, el('table', { className: stack ? 'stack' : '' }, [
      el('thead', null, el('tr', null, headers.map(function (h) { return el('th', { text: h }); }))),
      el('tbody', null, rows.map(function (r, i) {
        return el('tr', { className: rowClass ? rowClass(i) : '' }, r.map(function (c, j) { return el('td', stack ? { 'data-label': headers[j] } : null, c); }));
      }))
    ]));
  }

  function empty(text) { return el('div', { className: 'state' }, [CH.icon('empty'), text]); }
  function flag(text) { return el('span', { className: 'chip ' + String(text).toLowerCase().replace(/[^a-z]+/g, '-'), text: text }); }
  function chip(text) { return flag(String(text)); }
  function card(cls, kids) { return el('div', { className: 'card ' + (cls || '') }, kids); }
  function kpi(label, value, unit, sub, cls) {
    return card('kpi ' + (cls || ''), [el('div', { className: 'label', text: label }),
      el('div', { className: 'value' }, [String(value), unit ? el('small', { text: ' ' + unit }) : '']), el('div', { className: 'sub', text: sub || '' })]);
  }
  function chartBox(svg, caption) {
    return [el('div', { className: 'chartwrap' }, svg), caption ? el('p', { className: 'legend', text: caption }) : ''];
  }
  var bookById = {};
  BK.books.forEach(function (b) { bookById[b.id] = b; });
  var itemMeta = {};
  BK.items.forEach(function (i) { itemMeta[i.id] = i; });
  // Your own resources (state.customItems) are registered with the engine and added here, so every view finds them like built-in rows.
  function refreshCustom() {
    Object.keys(itemMeta).forEach(function (k) { if (itemMeta[k].custom) delete itemMeta[k]; });
    Object.keys(bookById).forEach(function (k) { if (bookById[k].custom) delete bookById[k]; });
    var c = PC.syncCustom(state);
    c.items.forEach(function (i) { itemMeta[i.id] = i; });
    c.books.forEach(function (b) { bookById[b.id] = b; });
  }
  function allBooks() { return BK.books.concat(PC.customBooks(state)); }
  function allRows() { return PC.allItems(state); }
  function num(v, d) { var n = Number(v); return v !== '' && isFinite(n) ? n : d; }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function safeUrl(u) { return /^https?:\/\//i.test(String(u || '')) ? String(u) : ''; }
  function link(label, url) {
    var u = safeUrl(url);
    return u ? el('a', { href: u, target: '_blank', rel: 'noopener noreferrer', text: label }) : label;
  }
  function byDate(a, b) {
    var x = a.date || '9999', y = b.date || '9999';
    return x < y ? -1 : x > y ? 1 : 0;
  }
  function sum(list, k) { return list.reduce(function (s, x) { return s + num(x[k], 0); }, 0); }
  function round1(n) { return Math.round(n * 10) / 10; }
  // An average that may not exist (no entry had the value): shown blank, never as 0.
  function blankOr(v) { return v === null || v === undefined ? '' : String(round1(v)); }

  // ---------- plain wording and shared pieces ----------

  // Internal ids (M5, P13, scope core, docs/06) become plain names in anything shown on screen.
  function plain(text) { return PC.plainNames(text); }
  // Margin in days as words; long spans read as months or years.
  function marginLabel(d) {
    if (d === null || d === undefined || !isFinite(d)) return '';
    var a = Math.abs(d);
    if (a < 120) return PC.marginText(d);
    return (a < 730 ? 'about ' + Math.round(a / 30.4) + ' months' : 'about ' + (Math.round(a / 36.5) / 10) + ' years') + (d > 0 ? ' to spare' : ' late');
  }
  function why(kids) { return el('details', { className: 'why' }, [el('summary', { text: 'Why?' }), el('div', null, kids)]); }
  function chipc(text, cls) { return el('span', { className: 'chip ' + cls, text: text }); }
  var STATUS_TEXT = { overdue: 'Past plan date', current: 'In progress', upcoming: 'Not started', done: 'Done', skipped: 'Skipped (goals)' };
  function statusChip(st) { return chipc(STATUS_TEXT[st] || st, String(st).toLowerCase().replace(/[^a-z]+/g, '-')); }
  function shortTitle(t) { return String(t).replace(/\s*\(.*$/, '').replace(/\s+registration$/i, ''); }
  function periodName(p) { return String(p).replace(/^End Y(\d)/, 'End of year $1').replace(/^Y(\d)/, 'Year $1'); }

  // Width in px for a chart that fills `share` of the page content, so text stays readable on phones.
  function chartW(share) {
    var w = root.innerWidth || 1024, avail = Math.min(1056, w >= 900 ? w - 232 - 64 : w - 32);
    return Math.max(260, Math.floor(avail * (share || 1) - 34));
  }

  var dismissed = {};
  function isDismissed(k) { try { return !!dismissed[k] || root.sessionStorage.getItem('a1.dismiss.' + k) === '1'; } catch (e) { return !!dismissed[k]; } }
  function dismiss(k) { dismissed[k] = true; try { root.sessionStorage.setItem('a1.dismiss.' + k, '1'); } catch (e) { /* private mode: in-memory only */ } render(); }
  function dismissBtn(k) { return el('button', { type: 'button', className: 'small', text: 'Dismiss', 'aria-label': 'Dismiss this notice', onclick: function () { dismiss(k); } }); }

  function tick(key, label) {
    return el('input', { type: 'checkbox', checked: !!state.ticks[key], 'aria-label': label, onchange: function (ev) {
      if (ev.target.checked) state.ticks[key] = true; else delete state.ticks[key];
      commit();
    } });
  }

  // Rosen and the other chapter items show pages, never chapters.
  function targetShape(t) {
    var it = itemMeta[t.itemId], ppu = it && PC.RATES[it.book] && PC.RATES[it.book].pagesPerUnit || 50;
    if (t.unit === 'chapters') return { unit: 'pages', goal: t.amount, done: Math.round(t.done * ppu), ppu: ppu, chapters: true };
    return { unit: t.unit, goal: t.amount, done: t.done, ppu: 1, chapters: false };
  }
  function targetLine(t) {
    var s = targetShape(t);
    return PC.itemLabel(t.itemId) + ': ' + s.goal + ' ' + s.unit + (t.exercises ? ', ' + t.exercises + ' exercises' : '');
  }
  function ringBox(frac, center, name, sub, extra) {
    return el('div', { className: 'ringbox' }, [CH.ring(frac, { center: center, label: name + ': ' + sub }), el('div', { className: 'rn', text: name }), el('div', { className: 'rs', text: sub }), extra || '']);
  }
  // Hours ring, one ring per unit target, one tick ring per exit test. max limits the count.
  function weekRings(wt, wr, max) {
    var boxes = [], room = max ? max - (wt.exam || wt.beforeStart || !(wt.hours > 0) ? 0 : 1) - wt.tests.length : 99;
    if (!wt.exam && !wt.beforeStart && wt.hours > 0) {
      var hp = wr.hours / wt.hours;
      boxes.push(ringBox(hp, Math.round(100 * Math.min(hp, 9.99)) + '%', 'Hours', round1(wr.hours) + ' of ' + wt.hours + ' h'));
    }
    wt.targets.slice(0, Math.max(0, room)).forEach(function (t) {
      var s = targetShape(t), f = t.units > 0 ? t.done / t.units : 0;
      boxes.push(ringBox(f, Math.round(100 * Math.min(f, 9.99)) + '%', PC.itemLabel(t.itemId), s.done + ' of ' + s.goal + ' ' + s.unit));
    });
    wt.tests.forEach(function (t) {
      var on = !!t.done;
      boxes.push(ringBox(on ? 1 : 0, on ? 'Done' : 'To do', 'Exit test: ' + PC.blockName(t.blockId), '',
        el('label', { className: 'check' }, [tick(t.key, 'Passed the exit test for ' + PC.blockName(t.blockId)), 'Passed'])));
    });
    return boxes;
  }
  function aboutGoal(extra) {
    var gate = gateDl(gateIds().main);
    return el('section', { className: 'about' }, [el('h3', { text: 'About this goal' }),
      el('p', { text: (PC.gateOn(state.settings) ? 'Sit GATE ' + gateIds().mainYear + (gate ? ' (exam ' + gate.date + ')' : '') + ' with a solid maths and programming base,' : 'Build a solid maths and programming base,')+ ' and build the contest rating, C++ project and competition record that quant and software employers can check.' + (PC.gateOn(state.settings) && gateIds().mainYear === 2030 ? ' GATE 2029 is an optional practice try.' : '') + ' Two lanes run side by side: maths and programming. Each lane is a row of blocks; each block is a few chapters or lectures plus a timed test.' }),
      extra || '',
      el('p', null, [el('a', { href: '#milestones', text: 'Milestones' }), ' | ', el('a', { href: '#timeline', text: 'Timeline' }), ' | ', el('a', { href: '#syllabus', text: 'Syllabus' }), ' | ', el('a', { href: '#projects', text: 'Projects' })])]);
  }
  function fitShort(g, p) {
    if (!g) return 'The GATE date is missing from the plan data.';
    var tail = p.hours.usingPlan ? ' This uses a reference pace until two weeks are logged.' : '';
    return (g.likely >= 0 ? 'At this pace the plan finishes ' + approx(g.likely) + ' before GATE ' + g.year + '.' : 'At this pace the plan finishes ' + approx(g.likely) + ' after GATE ' + g.year + '.') + tail;
  }
  // Small second line: the other GATE year, shown as practice while 2030 is the main attempt.
  function practiceLine(gp) {
    if (!gp) return '';
    var main = gateIds().mainYear === gp.year;
    return 'GATE ' + gp.year + (main ? '' : ' (practice)') + ': ' + approx(gp.likely) + (gp.likely >= 0 ? ' before' : ' after');
  }
  function mergedRisks(today) {
    var c = derived(today);
    if (!c.mr) c.mr = PC.mergeRisks(riskList(today));
    return c.mr;
  }
  function riskMargin(r) { return r.marginDays === null || r.marginDays === undefined ? '' : marginLabel(r.marginDays); }
  function riskRow(r) {
    return el('details', { className: 'rrow ' + r.severity }, [
      el('summary', null, [chip(r.severity), el('span', { className: 'rt', text: plain(r.title), title: plain(r.title) }), el('span', { className: 'rm', text: riskMargin(r) }), el('span', { className: 'rf', text: plain(r.fix) })]),
      el('div', { className: 'rbody' }, [
        el('p', null, [el('b', { text: 'What to do: ' }), plain(r.fix)]),
        el('p', null, [el('b', { text: 'Evidence: ' }), plain(r.evidence)]),
        r.blockIds ? el('p', { className: 'muted', text: 'Blocks involved: ' + r.blockIds.map(PC.blockName).join(', ') + '.' }) : '',
        r.href ? el('p', null, el('a', { href: r.href, text: 'Open the revision queue' })) : ''
      ])]);
  }

  // ---------- mastery (soft gate, docs/05) ----------

  function masteryOf(today) {
    var c = derived(today);
    if (!c.m) c.m = PC.masteryReport(state, today, { items: c.p.items });
    return c.m;
  }
  function mChip(status, count, score) { return chipc(PC.masteryChipText(status, count, score), 'm-' + status); }
  // Chip for a block: nothing while no chapter of it is scored (the gentle prompt lives on Targets), else the worst status.
  function blockMasteryChips(blockId, today, done, current) {
    var m = masteryOf(today).byBlock[blockId], out = [];
    if (!m) return out;
    if (m.status !== 'unscored') out.push(mChip(m.status, m.status === 'low' ? m.low : m.revise));
    if (PC.exitTestPending(state, blockId, done, current)) out.push(chipc('Exit test pending', 'pending'));
    return out;
  }
  function extraText(q) {
    if (q.extra.state === 'adding') return '+' + q.extra.hours + ' h on the plan';
    if (q.extra.state === 'carried') return 'Carried forward: no extra time';
    if (q.extra.state === 'ended') return '3 weeks passed: no extra time';
    return q.status === 'low' ? 'No extra time' : 'No extra time (revise)';
  }
  // The Revision queue: chapters scored below 10/12, lowest first. Shown on Targets and on the Syllabus.
  function revisionBox(today) {
    var m = masteryOf(today), q = m.queue;
    var kids = [el('h3', { text: 'Revision queue' })];
    if (!q.length) kids.push(el('p', { className: 'muted', text: 'Nothing to revise. A chapter you score below 10 out of 12 is listed here, lowest first.' }));
    else {
      kids.push(el('p', { className: 'muted', text: 'Chapters scored below 10 out of 12, lowest first. A score of 8 to 9 means revise it soon. Below 8 adds 25% of the chapter\'s time to the plan, up to 3 weeks a block; the extra time stops 3 weeks after its block ends, or when you carry it forward. A chapter stays here until it scores 8 or more.' }));
      kids.push(table(['Score', 'Chapter', 'Why', 'Plan', ''], q.map(function (r) {
        var btn = r.extra.state === 'adding' && r.status === 'low' ? el('button', { type: 'button', className: 'small', text: 'Carry forward', 'aria-label': 'Carry forward: ' + r.title, onclick: function () {
          state.progress = PC.carryForward(state, r.id, today); commit('Carried forward: ' + r.title + '. No extra time is added; it stays in the queue until it scores 8.');
        } }) : '';
        return [mChip(r.status, 1, r.score), [el('a', { href: '#syllabus', text: r.title }), el('span', { className: 'msub', text: r.blockName })], r.reason || 'Weakest check not recorded', extraText(r), btn];
      }), null, true));
    }
    if (m.notScored) kids.push(el('p', { className: 'muted mini', text: m.notScored + (m.notScored === 1 ? ' chapter' : ' chapters') + ' not scored. Score a finished chapter in the Syllabus (open the chapter, then "Pages, exercises, mastery, dates, notes").' }));
    return el('div', { className: 'revq' }, kids);
  }

  function showMsg(text) {
    var m = document.getElementById('msg');
    m.textContent = text || '';
    m.hidden = !text;
  }

  // Blocks follow the log and chapter progress: done when every essential item is done, unless the user ticked or unticked by hand.
  function syncBlocksNow() {
    try {
      var sy = PC.syncBlocks(state, todayISO());
      state.blocksDone = sy.blocksDone; state.blocksAuto = sy.blocksAuto;
    } catch (e) { /* a damaged item list must not block saving */ }
  }

  var pendingFocus = '';   // data-focus value to focus after the next redraw (keeps keyboard users on the Skip/Undo button)

  function commit(text) {
    syncBlocksNow();
    if (!store.save(state)) { showMsg(store.lastError); render(); return; }
    if (text !== undefined) showMsg(text);
    render();
  }

  // ---------- derived data ----------

  // One model: every date on screen comes from the effort model (pace.js project()). schedule() is its per-block view.
  function schedule(today) {
    var c = derived(today);
    if (!c.sched) c.sched = PC.schedule(state, today, { projection: c.p });
    return c.sched;
  }
  // Blocks of the chosen main GATE attempt (2030 by default).
  function blocksNow() { return PC.blocksOf(state.settings); }
  function blockDef(id) { return blocksNow().filter(function (b) { return b.id === id; })[0] || blockById[id]; }
  function gateIds() { return PC.gateIds(state.settings); }
  function gateDl(id) {
    var d = D.deadlines.filter(function (x) { return x.id === id; })[0];
    if (d && PC.deadlineHidden(state.settings, id)) return null;
    return d ? Object.assign({}, d, { date: S.isISO((state.deadlines[id] || {}).date) ? state.deadlines[id].date : d.date, title: D.deadlineTitle(id, gateIds().mainYear, d.title) }) : null;
  }

  function statusCell(e, today) {
    var st = statusOf(e, today);
    return [statusChip(st), e.lateDays > 0 ? ' ' + e.lateDays + ' d late' : ''];
  }

  var blockById = {};
  D.blocks.forEach(function (b) { blockById[b.id] = b; });

  function statusOf(e, today) { return e.skipped ? 'skipped' : S.blockStatus(e, today, !!state.blocksDone[e.id]); }

  function currentEntry(sched, lane, today) {
    var list = sched.filter(function (e) { return e.lane === lane && !state.blocksDone[e.id] && !e.skipped; });
    for (var i = 0; i < list.length; i++) {
      var st = statusOf(list[i], today);
      if (st === 'current' || st === 'overdue') return list[i];
    }
    return list[0] || null;
  }

  function entryOn(sched, lane, day, today) {
    return S.entryForDay(sched, lane, day, today, state.blocksDone);
  }

  function itemState(id) {
    return state.syllabus[id] || { status: 'todo', doneDate: '', mastery: '' };
  }

  function setItem(id, patch) {
    var cur = itemState(id);
    var next = { status: cur.status, doneDate: cur.doneDate, mastery: cur.mastery };
    Object.keys(patch).forEach(function (k) { next[k] = patch[k]; });
    state.syllabus[id] = next;
  }

  function deadlines() {
    var list = D.deadlines.filter(function (d) { return !PC.deadlineHidden(state.settings, d.id); }).map(function (d) {
      var o = state.deadlines[d.id] || {};
      return {
        id: d.id, title: D.deadlineTitle(d.id, state.settings.gateTarget, d.title), kind: d.kind, verify: d.verify, links: d.links || [],
        action: d.action, note: d.note, seeded: true, seedDate: d.date,
        date: S.isISO(o.date) ? o.date : d.date,
        status: DL_STATUS.indexOf(o.status) >= 0 ? o.status : 'watching',
        notes: String(o.notes || '')
      };
    });
    state.customDeadlines.forEach(function (d) {
      list.push({
        id: d.id, title: String(d.title || ''), kind: 'custom', verify: false,
        links: safeUrl(d.url) ? [{ label: 'link', url: d.url }] : [], action: '', note: '',
        seeded: false, date: S.isISO(d.date) ? d.date : null,
        status: DL_STATUS.indexOf(d.status) >= 0 ? d.status : 'watching',
        notes: String(d.notes || '')
      });
    });
    return list.sort(byDate);
  }

  function busyOn(day) {
    var list = state.settings.busyPeriods;
    for (var i = 0; i < list.length; i++) {
      if (list[i].start <= day && day <= list[i].end) return list[i];
    }
    return null;
  }

  function msKey(m) { return m.period + '|' + m.metric; }

  // ---------- views ----------

  // Per-render cache of the heavy derived data (projection, risks).
  var cache = {};
  function derived(today) {
    if (cache.today !== today) cache = { today: today };
    if (!cache.p) cache.p = PC.project(state, today, {});
    return cache;
  }
  function riskList(today) {
    var c = derived(today);
    if (!c.r) c.r = PC.risks(state, today).concat(A1.projects.risks(state, today));
    return c.r;
  }
  // Margin before the main GATE attempt, from the one projection: {row, year, likely, optimistic, pessimistic}.
  function gateMain(today) {
    if (!PC.gateOn(state.settings)) return null;
    var ids = gateIds();
    var rows = derived(today).p.deadlines.filter(function (d) { return d.deadlineId === ids.main; });
    if (!rows.length) return null;
    var worst = rows.reduce(function (a, b) { return b.margin.likely < a.margin.likely ? b : a; });
    return { row: worst, year: ids.mainYear, likely: worst.margin.likely, optimistic: Math.min.apply(null, rows.map(function (d) { return d.margin.optimistic; })),
      pessimistic: Math.min.apply(null, rows.map(function (d) { return d.margin.pessimistic; })) };
  }
  // The same engine run for the other GATE year (practice while 2030 is the main attempt): {year, likely, date} or null.
  function gatePractice(today) {
    if (!PC.gateOn(state.settings)) return null;
    var c = derived(today);
    if (c.gp === undefined) c.gp = PC.gateMargins(state, today, { projection: c.p }).practice;
    return c.gp;
  }
  var K_MIN_WEEKS = PC.K.minWeeks;
  // '22 h = about 18 h for lanes + 3 h drills + 1 h review' (docs/07). The parts always add up to the total.
  function hoursSplitText(total) {
    var sp = PC.hoursSplit(total), drills = Math.round(sp.drills), review = Math.round(sp.review * 10) / 10;
    var lanes = Math.round((sp.total - drills - review) * 10) / 10;
    return round1(sp.total) + ' h = about ' + lanes + ' h for lanes + ' + drills + ' h drills + ' + review + ' h review';
  }
  function days(n) { return Math.abs(n) + (Math.abs(n) === 1 ? ' day' : ' days'); }
  // Short spans stay in days; long spans read as weeks, months or years so a big number is not alarming nonsense.
  function span(n) {
    var a = Math.abs(n);
    if (a < 60) return days(a);
    if (a < 365) return 'about ' + Math.round(a / 30.4) + ' months';
    var y = Math.round(a / 36.5) / 10;
    return 'about ' + y + ' years';
  }
  // 'about 16 days' (span already says 'about' for months and years).
  function approx(n) { var t = span(n); return /^about/.test(t) ? t : 'about ' + t; }
  function fitSentence(g, p) {
    if (!g) return 'GATE deadline not found in the plan data.';
    if (p && p.hours.usingPlan) {
      return 'Based on ' + (p.hours.hoursSet ? 'your ' + p.hours.planned + ' h/week' : 'a reference ' + p.hours.planned + ' h/week (set yours in Settings)') + ' until about ' + K_MIN_WEEKS + ' weeks are logged, the plan finishes '
        + (g.likely >= 0 ? span(g.likely) + ' before' : span(g.likely) + ' after') + ' the GATE ' + g.year + ' deadline (' + g.row.date + '). This is not your pace yet.';
    }
    var o = g.optimistic >= 0 ? span(g.optimistic) + ' early' : span(g.optimistic) + ' late';
    var q = g.pessimistic >= 0 ? span(g.pessimistic) + ' early' : span(g.pessimistic) + ' late';
    return (g.likely >= 0 ? 'At your pace the plan finishes ' + span(g.likely) + ' before' : 'At your pace the plan finishes ' + span(g.likely) + ' after')
      + ' the GATE ' + g.year + ' deadline (' + g.row.date + '). Range: ' + o + ' to ' + q + '.';
  }
  function fitHelp(g, today, p) {
    if (!g || g.likely >= 0) return '';
    var need = PC.hoursNeeded(state, today, gateIds().main, {});
    var s = p.hours.usingPlan ? '' : 'Why: the whole plan is sized for about ' + D.planHoursPerWeek + ' h/week (' + hoursSplitText(D.planHoursPerWeek) + '), and you are logging ' + round1(p.hours.likely) + ' h/week, so it stretches in proportion. ';
    return s + (need !== null ? 'About ' + need + ' h/week would meet the deadline; the Risks page shows which items to cut if that is not possible.' : 'More hours alone cannot close it; the Risks page shows which items to cut.');
  }
  function addExamWeekAt(iso, buffer) {
    state.settings.examWeeks = PC.addExamWeek(state.settings.examWeeks, iso, { buffer: !!buffer });
    commit('Exam week added (Monday to Sunday' + (buffer ? ', plus 7 buffer days' : '') + '). Projections updated.');
  }

  function weekBars(today, n) {
    var cur = S.weekStart(today), list = [], first = S.weekStart(PC.planStartOf(state, today));
    for (var i = n - 1; i >= 0; i--) {
      var mon = S.addDays(cur, -7 * i), rep;
      if (mon < first) continue;
      rep = PC.weeklyReport(state, mon, today);
      list.push({ label: mon.slice(5), value: rep.hours, target: rep.targetHours });
    }
    return list;
  }

  function hoursPrompt() {
    var inp = el('input', { type: 'number', min: 1, max: 80, step: 0.5, placeholder: 'e.g. 15', 'aria-label': 'Hours I can study per week' });
    return el('form', { className: 'dismiss', onsubmit: function (ev) {
      ev.preventDefault();
      var n = num(inp.value, 0);
      if (!(n > 0 && n <= 80)) { showMsg('Enter hours per week between 1 and 80.'); return; }
      state.settings.capacity.college = n;
      commit('Weekly hours saved. Projections and targets now use ' + n + ' h/week.');
    } }, [el('span', null, [el('b', { text: 'How many hours a week can you study? ' }), 'This is your total study time: lanes, drills and the Sunday review. Targets and the GATE check are computed from it. Until then a reference ' + D.planHoursPerWeek + ' h is used.']),
      inp, el('button', { type: 'submit', className: 'small', text: 'Save' }), dismissBtn('hours')]);
  }

  function viewDashboard(today) {
    var c = derived(today), p = c.p, g = gateMain(today), gp = gatePractice(today);
    var mon = S.weekStart(today), wt = PC.weeklyTargets(state, mon, today), wr = PC.weeklyReport(state, mon, today);
    var rs = mergedRisks(today), rc = PC.riskCounts(riskList(today));
    var out = [el('div', { className: 'pagehead' }, [el('h2', { text: 'Dashboard' }),
      el('p', { className: 'muted mono', text: today + ' | plan started ' + PC.planStartOf(state, today) + ' | plan size ' + PC.scopeName(state.settings.scope) })])];

    if (PC.hoursSetting(state.settings) === null && !isDismissed('hours')) out.push(hoursPrompt());
    if (!p.exam.entered && !isDismissed('exam')) {
      out.push(el('div', { className: 'dismiss' }, [el('span', null, [el('b', { text: 'Exam weeks not entered. ' }), 'Dates are optimistic. ' + PC.examAllowanceText(p.exam)]),
        el('button', { type: 'button', className: 'small', text: 'Add this week as exam week', onclick: function () { addExamWeekAt(today, false); } }),
        el('a', { href: '#settings', text: 'Pick other weeks' }), dismissBtn('exam')]));
    }

    // Visuals first: this week's rings and hours against target.
    var weekBody;
    if (wt.beforeStart) weekBody = el('p', { className: 'muted', text: 'The plan starts ' + PC.planStartOf(state, today) + '. Nothing is graded before then.' });
    else if (wt.exam) weekBody = el('p', { className: 'muted', text: 'Exam week: no study target. Rest and revise lightly.' });
    else {
      var rings = weekRings(wt, wr, 5);
      weekBody = rings.length ? el('div', { className: 'rings' }, rings) : el('p', { className: 'muted', text: 'No open items this week. Add chapter totals in the Syllabus.' });
    }
    var weeks = weekBars(today, 8);
    out.push(el('div', { className: 'hero' }, [
      card('', [el('h4', { text: 'This week' }), weekBody, el('p', { className: 'mini' }, [el('a', { href: '#targets', text: 'All targets' }), ' ', why('Rings show what you have logged against the goal for the week. Goals are sized from your own pace and the weekly hours you set. Week status: ' + wt.status + '.')])]),
      card('', [el('h4', { text: 'Hours against target, last 8 weeks' }), weeks.length ? el('div', null, CH.bars(weeks)) : el('p', { className: 'muted', text: 'Log a session to see weekly hours.' })])
    ]));

    // Where you are now: the current block of each lane, with its mastery and exit-test state.
    var sched0 = schedule(today), nowRows = [];
    D.lanes.forEach(function (l) {
      var e = currentEntry(sched0, l.id, today);
      if (!e || e.done || (blockDef(e.id) && blockDef(e.id).post)) return;
      var st = statusOf(e, today), live = st === 'current' || st === 'overdue';
      nowRows.push(el('div', { className: 'oneline' }, [el('span', { className: 't', text: PC.laneName(l.id) + ': ' + PC.blockName(e.id) + (live ? ', until ' + e.projectedEnd : ', from ' + e.projectedStart) }),
        blockMasteryChips(e.id, today, false, live)]));
    });
    var mrep = masteryOf(today);
    if (nowRows.length || mrep.notScored) {
      out.push(card('', [el('h4', { text: 'Now' }), nowRows, mrep.notScored ? el('p', { className: 'muted mini' }, [mrep.notScored + (mrep.notScored === 1 ? ' chapter' : ' chapters') + ' not scored. ', el('a', { href: '#targets', text: 'Revision queue' })]) : '']));
    }

    // Status line, top two risks, small timeline strip, next deadline.
    var anchor = PC.statusAnchor(state, today, p), noGate = anchor.kind !== 'gate';
    var fitCls = noGate || !g ? 'info' : g.likely >= 0 && g.pessimistic >= 0 ? 'ok' : g.likely >= 0 ? 'medium' : 'high';
    var top = rs.filter(function (r) { return r.severity !== 'info'; }).slice(0, 2);
    var up = S.upcomingDeadlines(deadlines(), today)[0];
    var gdate = gateDl(gateIds().main);
    var rows = D.lanes.map(function (l) {
      var bl = p.blocks.filter(function (b) { return b.lane === l.id && !b.done && !b.skipped && !(blockDef(b.id) && blockDef(b.id).post); });
      if (!bl.length) return null;
      return { label: PC.laneName(l.id), start: bl[0].likely.start, end: bl[bl.length - 1].likely.end, cls: l.id === 'P' ? 'p' : '' };
    }).filter(Boolean);
    var stripFrom = S.addDays(today, -7), stripTo = gdate ? S.addDays(gdate.date, 45) : S.addDays(anchor.date && anchor.date > today ? anchor.date : today, 45);
    var sw = chartW(0.44), marks = [{ date: today, label: 'Today' }];
    if (gdate) marks.push({ date: gdate.date, label: 'GATE ' + gateIds().mainYear });
    else if (anchor.kind === 'hft') marks.push({ date: anchor.date, label: 'HFT postings' });
    out.push(el('div', { className: 'hero' }, [
      card(fitCls, [el('h4', { text: 'Status' }),
        el('div', { className: 'statusline' }, [noGate ? chip(anchor.kind === 'hft' ? 'quant date' : 'plan end') : (g ? chip(g.likely >= 0 ? (g.pessimistic >= 0 ? 'fits' : 'tight') : 'late') : ''), el('span', { className: 'sentence', text: noGate ? anchorSentence(anchor) : fitShort(g, p) })]),
        gp ? el('p', { className: 'mini muted practice', text: practiceLine(gp) }) : '',
        why([noGate ? 'GATE is switched off in Settings (My goals), so the status line uses ' + (anchor.kind === 'hft' ? 'the next main date of your other goals.' : 'the projected end of the plan.') : [fitSentence(g, p), ' ', fitHelp(g, today, p)], ' Pace: ' + p.hours.source + '. Lanes get ' + hoursSplitText(p.hours.likely) + '. Computed from hours and units, not a fixed calendar.']),
        el('h4', { text: rc.open + ' open risk' + (rc.open === 1 ? '' : 's') + (rc.high ? ', ' + rc.high + ' high' : ''), style: 'margin-top:10px' }),
        top.length ? top.map(function (r) {
          return el('div', { className: 'oneline' }, [chip(r.severity), el('a', { className: 't', href: '#risks', text: plain(r.title) }), el('span', { className: 'm', text: riskMargin(r) })]);
        }) : el('p', { className: 'muted mini', text: 'No active risks.' }),
        rc.open > top.length ? el('p', { className: 'mini' }, el('a', { href: '#risks', text: 'All ' + rc.open + ' open risks' })) : '']),
      card('', [el('h4', { text: 'Plan timeline' }),
        rows.length ? el('div', null, CH.gantt(rows, { from: stripFrom, to: stripTo, width: sw, rowH: 18, groupH: 0, labelW: sw < 400 ? 84 : 96, marks: marks, label: 'Plan timeline by lane' })) : el('p', { className: 'muted', text: 'All blocks are done.' }),
        el('p', { className: 'mini' }, up ? [el('b', { text: 'Next deadline: ' }), shortTitle(up.title) + ', ' + up.date + ' (' + up.daysLeft + (up.daysLeft === 1 ? ' day' : ' days') + ')'] : 'No upcoming dated deadlines.'),
        el('p', { className: 'mini' }, el('a', { href: '#timeline', text: 'Full timeline' }))])
    ]));
    out.push(aboutGoal());
    return out;
  }

  // Status line when GATE is off: the HFT postings date (Quant on), else the projected end of the plan.
  function anchorSentence(a) {
    if (a.kind === 'hft') return 'Main date: ' + shortTitle(a.title) + ', ' + a.date + (a.daysLeft >= 0 ? ' (in ' + days(a.daysLeft) + ').' : ' (' + days(a.daysLeft) + ' ago).');
    return 'At this pace the plan finishes on ' + a.date + '.';
  }
  function gateMarks(today) {
    if (!PC.gateOn(state.settings)) return [{ date: today, label: 'Today', cls: '' }];
    var marks = [], ids = gateIds(), g = gateDl(ids.main), pr = gateDl(ids.practice);
    if (g && S.isISO(g.date)) marks.push({ date: g.date, label: 'GATE ' + ids.mainYear, cls: '' });
    if (pr && S.isISO(pr.date)) marks.push({ date: pr.date, label: 'GATE ' + ids.practiceYear + (ids.mainYear === 2030 ? ' (practice)' : ''), cls: '' });
    if (ids.mainYear === 2029) {
      var cp = PC.checkpointDate(state.settings);
      marks.push({ date: cp.date, label: 'Checkpoint' + (cp.assumed ? ' (assumed)' : ''), cls: '' });
    } else {
      PC.checkpoints(state, today, { projection: derived(today).p }).forEach(function (c) { marks.push({ date: c.date, label: (c.id === 'mock29' ? 'Mock check' : 'Content check'), cls: '' }); });
    }
    marks.push({ date: today, label: 'Today', cls: '' });
    return marks;
  }

  function viewTimeline(today) {
    var sched = schedule(today);
    var pr = derived(today).p, ids = gateIds(), mainYear = ids.mainYear;
    var gate = gateDl(ids.main);
    var out = [el('div', { className: 'pagehead' }, [el('h2', { text: 'Timeline' }), el('p', { className: 'muted', text: 'When each block is projected to finish, at your pace' })])];
    var from = S.addDays(today < PC.planStartOf(state, today) ? today : PC.planStartOf(state, today), -7), to = gate ? S.addDays(gate.date, 60) : S.addDays(today, 900);
    var dls = deadlines();
    var rows = [];
    D.lanes.forEach(function (l) {
      pr.blocks.filter(function (b) { return b.lane === l.id && !b.done && !b.skipped; }).forEach(function (b) {
        var def = blockDef(b.id), post = !!(def && def.post);
        if (post && b.likely.end > to) to = b.likely.end;
        rows.push({ group: PC.laneName(l.id), label: PC.blockName(b.id), full: def ? def.title + (def.conditional ? ' (only if needed)' : '') : '', start: b.likely.start, end: b.likely.end,
          cls: (!post && gate && b.likely.end > gate.date && def && def.dependsDeadline && def.dependsDeadline.indexOf(ids.main) >= 0 ? 'late' : l.id === 'P' ? 'p' : '') + (def && def.conditional ? ' cond' : '') });
      });
    });
    to = S.addDays(to, 21);
    var flags = dls.filter(function (d) { return d.id !== ids.main && d.date; }).map(function (d) { return { date: d.date, label: shortTitle(d.title) }; });
    var marks = gateMarks(today);
    var w = chartW(1);
    out.push(rows.length ? el('div', { className: 'chartwrap' }, CH.gantt(rows, { from: from, to: to, width: w, flags: flags, marks: marks, rowH: 18, label: 'Projected block dates' })) : empty('All blocks are done.'));
    out.push(el('p', { className: 'legend' }, [el('span', { className: 'sw' }), 'Maths ', el('span', { className: 'sw p' }), 'Programming. ', 'Red bars end after the GATE ' + mainYear + ' exam they feed. ' + (mainYear === 2030 ? 'GATE 2029 is a practice try. Statistics and interview prep run before the final GATE revision. ' : 'Dashed bars run only if needed. Blocks after GATE 2029 are the rest of the degree: statistics and interview prep. ') + 'Hover a name for the full title. Flags are deadlines, which never move.']));
    if (!PC.gateOn(state.settings)) {
      out.push(el('p', { className: 'muted', text: 'GATE is switched off in Settings (My goals): GATE blocks are skipped and GATE dates are hidden.' }));
    } else if (mainYear === 2029) {
      var cpt = PC.gate2030Checkpoint(state, today, { projection: pr });
      out.push(el('div', { className: 'alert' + (cpt.tripped ? ' bad' : '') }, [chipc(cpt.tripped ? 'Missed' : 'Clear', cpt.tripped ? 'high' : 'ok'), ' Checkpoint on ' + cpt.date + ': ' +
        (cpt.marginDays === null ? 'no data yet' : marginLabel(cpt.marginDays) + ' for ' + PC.blockName('M15') + ' and ' + PC.blockName('P12')) + '. ',
        why('GATE 2029 is the main attempt you chose. If ' + PC.blockName('M15') + ' or ' + PC.blockName('P12') + ' would end after the checkpoint date, the plan says to switch the main attempt to GATE 2030 in Settings. Dates here use your hours, your exam weeks, your logged pace and done ticks.')]));
    } else {
      PC.checkpoints(state, today, { projection: pr }).forEach(function (c) {
        out.push(el('div', { className: 'alert' }, [chipc('Estimate', 'info'), ' About ' + c.date + ' (' + (c.daysLeft >= 0 ? 'in ' + days(c.daysLeft) : days(c.daysLeft) + ' ago') + '): ' + c.title + '. ' + (c.marginDays === null ? '' : 'GATE content ends ' + marginLabel(c.marginDays) + ' before this date. '),
          why(c.action + ' This date is an estimate, not an official one.')]));
      });
    }

    D.lanes.forEach(function (l) {
      var list = sched.filter(function (e) { return e.lane === l.id; });
      out.push(el('details', { className: 'tablebox' }, [el('summary', { text: PC.laneName(l.id) + ' block dates' }),
        table(['Block', 'Work left', 'Projected', 'Status', 'Mastery', 'Done'], list.map(function (e) {
          var box = el('input', { type: 'checkbox', checked: !!state.blocksDone[e.id], 'aria-label': 'Done: ' + PC.blockName(e.id), onchange: function (ev) {
            var r = PC.setBlockDone(state, e.id, ev.target.checked, today);
            state.blocksDone = r.blocksDone; state.blocksAuto = r.blocksAuto; state.blocksOpen = r.blocksOpen;
            commit();
          } });
          var st = statusOf(e, today);
          return [blockDef(e.id).title, e.done || e.skipped ? '' : round1(e.hours) + ' h (about ' + e.weeks + ' wk)' + (e.revisionHours > 0 ? ', ' + round1(e.revisionHours) + ' h of it revision' : ''),
            e.skipped ? 'not scheduled' : e.projectedStart + ' to ' + e.projectedEnd,
            statusCell(e, today), blockMasteryChips(e.id, today, !!e.done, st === 'current' || st === 'overdue'), [box, state.blocksDone[e.id] ? ' ' + state.blocksDone[e.id] + (state.blocksAuto && state.blocksAuto[e.id] ? ' (automatic)' : '') : '']];
        }), function (i) { var st = statusOf(list[i], today); return st === 'current' || st === 'overdue' ? 'current' : ''; })]));
    });
    out.push(el('p', { className: 'muted mini', text: 'Every date comes from one calculation: the work left in each block, divided by the lane hours you have (' + hoursSplitText(pr.hours.likely) + '), with your exam weeks taken out. Blocks with a start date wait for it. Hours you log and blocks you tick move the dates.' }));

    out.push(blockChecklist(sched, today));
    var conflicts = PC.conflicts(state, today, { projection: pr });
    out.push(el('details', { className: 'tablebox' }, [el('summary', { text: 'Blocks that end after a deadline (' + conflicts.length + ')' }),
      conflicts.length ? table(['Block', 'Projected end', 'Deadline', 'Deadline date', 'Days late'], conflicts.map(function (c) {
        var d = dls.filter(function (x) { return x.id === c.deadlineId; })[0];
        return [PC.blockName(c.blockId), c.projectedEnd, [chipc('Late', 'conflict'), ' ', d ? d.title : c.title], c.deadlineDate, String(c.daysLate)];
      }), null, true) : empty('None: every feeder block ends before its deadline.')]));
    out.push(el('details', { className: 'tablebox' }, [el('summary', { text: 'All deadlines (' + dls.length + ')' }),
      table(['Date', 'Deadline', 'Kind'], dls.map(function (d) { return [d.date || 'recurring', d.title, d.kind]; }), null, true)]));
    out.push(el('details', { className: 'tablebox' }, [el('summary', { text: 'After the scheduled blocks (outline)' }),
      table(['Period', 'Maths', 'Programming', 'Notes'], D.outlineFor(mainYear).map(function (o) { return [o.period, plain(o.laneM), plain(o.laneP), plain(o.notes)]; }), null, true)]));
    return out;
  }

  // ---------- block checklist (a collapsed section in Timeline) ----------

  function blockChecklist(sched, today) {
    var kids = [el('summary', { text: 'Block checklist: what each block covers' }),
      el('p', { className: 'muted', text: 'Per-block items, mastery and sign-off. The Syllabus lists chapters by book; this lists the work by block.' })];
    D.lanes.forEach(function (l) {
      kids.push(el('h4', { text: PC.laneName(l.id) + ': ' + l.title }));
      blocksNow().filter(function (b) { return b.lane === l.id; }).forEach(function (b) {
        var items = D.syllabus.filter(function (it) { return D.syllabusBlock(it, state.settings.gateTarget) === b.id; });
        var doneN = items.filter(function (it) { return itemState(it.id).status === 'done'; }).length;
        var e = sched.filter(function (x) { return x.id === b.id; })[0];
        var st = statusOf(e, today);
        kids.push(el('details', { open: st === 'current' || st === 'overdue' }, [
          el('summary', { 'data-key': 'blk-' + b.id, text: b.title + ' (' + doneN + '/' + items.length + ' done, ' + (STATUS_TEXT[st] || st).toLowerCase() + ')' }),
          el('p', { className: 'muted', text: 'Sources: ' + plain(b.sources) + '. Exit test: ' + plain(b.exitTest) + '.' + (b.note ? ' ' + b.note : '') }),
          table(['Item', 'Source', 'Guidance', 'Target', 'Status', 'Done on', 'Mastery /12', 'Decision'], items.map(function (it) {
            var s = itemState(it.id);
            var sel = select(ITEM_STATUS, s.status, { 'aria-label': 'Status ' + it.id, onchange: function (ev) {
              var v = ev.target.value;
              setItem(it.id, { status: v, doneDate: v === 'done' ? (s.doneDate || today) : '' });
              commit();
            } });
            var m = el('input', { type: 'number', min: 0, max: 12, step: 1, value: s.mastery, 'aria-label': 'Mastery ' + it.id, onchange: function (ev) {
              var v = num(ev.target.value, '');
              if (v !== '') v = Math.max(0, Math.min(12, Math.round(v)));
              setItem(it.id, { mastery: v });
              commit();
            } });
            return [it.title, it.source, it.guidance, it.target, sel, s.doneDate || '',
              m, s.mastery === '' || s.mastery === undefined ? '' : S.masteryDecision(Number(s.mastery))];
          }))
        ]));
      });
    });
    return el('details', { className: 'tablebox' }, kids);
  }

  // ---------- Syllabus: book first ----------

  // 'Headline sentence. Rest of the explanation.' -> bold headline plus plain text.
  function noteBox(text) {
    var i = text.indexOf('. ');
    return el('p', { className: 'note' }, i > 0 ? [el('b', { text: text.slice(0, i + 1) }), ' ' + text.slice(i + 2)] : [el('b', { text: text })]);
  }

  function bookSummary(b) {
    var c = b.counts;
    return el('summary', { className: 'book', 'data-key': 'book-' + b.id }, [
      el('span', { className: 'bname', text: b.title }),
      el('span', { className: 'bcount', text: c.done + ' of ' + c.needed + ' ' + b.rowWord + ' done' }),
      el('span', { className: 'meter' + (c.needed && c.done === c.needed ? ' ok' : ''), role: 'img', 'aria-label': b.pct + ' percent' }, el('i', { style: 'width:' + Math.min(100, b.pct) + '%' })),
      el('span', { className: 'bess', text: c.essential + ' essential' })
    ]);
  }

  // A <details> whose body is built the first time it opens, so a page with hundreds of topics stays light.
  function lazy(det, build) {
    det._build = function () { if (det._built) return; det._built = true; build(); };
    det.addEventListener('toggle', function () { if (det.open) det._build(); });
    return det;
  }

  function meter(pct, cls) {
    return el('span', { className: 'meter' + (cls ? ' ' + cls : ''), role: 'img', 'aria-label': pct + ' percent' }, el('i', { style: 'width:' + Math.min(100, pct) + '%' }));
  }

  var WORK_LABEL = { pages: 'Pages read', chapters: 'Pages read', lectures: 'Lectures done', problems: 'Problems done', exercises: 'Problem sets done' };

  // One topic: tick, name, priority, and "Skip" (mark not needed) with an optional one-line reason. Your own topics can be renamed and removed.
  function topicRow(chapterId, t, today, redraw) {
    var cb = el('input', { type: 'checkbox', checked: t.done, 'aria-label': t.title, onchange: function (ev) {
      var r = PC.setTopicDone(state, chapterId, t.id, ev.target.checked, today);
      state.topics = r.topics; state.progress = r.progress; commit();
    } });
    var name = t.official ? el('span', { className: 'tname', text: (t.key ? t.key + ' ' : '') + t.title }) :
      el('input', { type: 'text', className: 'tedit', value: t.title, maxlength: 150, 'aria-label': 'Topic name', onchange: function (ev) {
        var next = PC.renameCustomTopic(state, chapterId, t.id, ev.target.value);
        if (!next) { showMsg('A topic needs a name.'); render(); return; }
        state.customTopics = next; commit();
      } });
    var actions = [];
    if (t.official) {
      // "Skip" is a plain text button. It opens a one-line reason box (optional); Enter saves, Escape cancels.
      var form = el('form', { className: 'tskip', hidden: true, onsubmit: function (ev) {
        ev.preventDefault();
        pendingFocus = 'undo-' + t.id;
        state.topics = PC.setTopicSkip(state, t.id, true, ev.target.elements.reason.value); commit('Skipped: ' + t.title + '. Undo is on its row.');
      }, onkeydown: function (ev) { if (ev.key === 'Escape') { ev.preventDefault(); close(); } } }, [
        el('input', { type: 'text', name: 'reason', maxlength: 200, placeholder: 'Why? (optional, one line)', 'aria-label': 'Reason for skipping ' + t.title }),
        el('button', { type: 'submit', className: 'small', text: 'Skip topic' }), el('button', { type: 'button', className: 'small', text: 'Cancel', onclick: close })]);
      var btn = el('button', { type: 'button', className: 'skipbtn', text: 'Skip', title: 'Mark this topic as not needed', 'aria-label': 'Mark this topic as not needed: ' + t.title, 'aria-expanded': 'false', 'data-focus': 'skip-' + t.id, onclick: function () {
        form.hidden = false; btn.hidden = true; btn.setAttribute('aria-expanded', 'true'); form.elements.reason.focus();
      } });
      var close = function () { form.hidden = true; btn.hidden = false; btn.setAttribute('aria-expanded', 'false'); btn.focus(); };
      actions = [btn, form];
    } else {
      actions = [el('button', { type: 'button', className: 'small ghost', text: 'Remove', onclick: function () {
        var r = PC.removeCustomTopic(state, chapterId, t.id); state.customTopics = r.customTopics; state.topics = r.topics; commit();
      } })];
    }
    return el('div', { className: 'trow' + (t.done ? ' done' : '') }, [el('label', { className: 'tcheck' }, [cb, name]), el('span', { className: 'chip ' + t.tag, text: t.priority }), actions]);
  }

  // A skipped topic stays in the list, marked "Skipped", with the reason and an Undo button.
  function skippedRow(t) {
    return el('div', { className: 'trow skipped' }, [
      el('span', { className: 'tcheck' }, [el('span', { className: 'tname', text: (t.key ? t.key + ' ' : '') + t.title })]),
      el('span', { className: 'chip skippedchip', text: 'Skipped' }),
      el('span', { className: 'treason muted', text: t.reason || '' }),
      el('button', { type: 'button', className: 'skipbtn', text: 'Undo', 'aria-label': 'Undo skip: ' + t.title, 'data-focus': 'undo-' + t.id, onclick: function () {
        pendingFocus = 'skip-' + t.id;
        state.topics = PC.setTopicSkip(state, t.id, false, ''); commit('Back on your list: ' + t.title + '.');
      } })]);
  }

  function topicsBlock(r, it, meta, today) {
    var list = PC.topicList(state, r.id), needed = list.filter(function (t) { return !t.skip; }), skipped = list.filter(function (t) { return t.skip; });
    var kids = [];
    if (meta.atomic) { if (needed.length) kids.push(el('p', { className: 'muted', text: 'Your topics for this row:' })); }
    else if (!meta.topicsVerified) kids.push(el('p', { className: 'note' }, [el('b', { text: 'Topics unverified. ' }), 'Add topics from your copy.']));
    else kids.push(el('p', { className: 'muted', text: 'Topics from ' + (bookById[meta.book].title) + ' (' + needed.length + ' needed). Source: ' }, [link('contents', meta.topicsSource), '.']));
    if (needed.length || skipped.length) kids.push(el('div', { className: 'topics' }, needed.map(function (t) { return topicRow(r.id, t, today); }).concat(skipped.map(function (t) { return skippedRow(t); }))));
    kids.push(el('form', { className: 'tadd', onsubmit: function (ev) {
      ev.preventDefault();
      var next = PC.addCustomTopic(state, r.id, ev.target.elements.title.value);
      if (!next) { ev.target.elements.title.focus(); return; }
      state.customTopics = next; commit();
    } }, [el('input', { type: 'text', name: 'title', maxlength: 150, placeholder: 'Add a topic', 'aria-label': 'Add a topic to ' + r.title }), el('button', { type: 'submit', className: 'small', text: 'Add topic' })]));
    return el('div', { className: 'tblock' }, kids);
  }

  function chapterEditor(r, it, today) {
    var pr = state.progress[r.id] || {}, meta = itemMeta[r.id], isPages = r.unit === 'pages', isCh = r.unit === 'chapters';
    var fields = [];
    var ppc = it.pagesPerChapter || 1;
    if (r.book === 'pw') {
      // PW lectures: topics are the official GATE topics. The number of lectures is yours to enter; no count is assumed.
      fields.push(field('Number of lectures', numIn(r.id, 'total', 'Number of lectures', pr.total !== undefined ? pr.total : '', { placeholder: 'enter yours', step: 1 })));
      fields.push(field('Lectures done', el('input', { type: 'number', min: 0, step: 'any', value: round1(it.entered + it.logged), 'aria-label': 'Done ' + r.id, onchange: function (ev) {
        var v = Number(ev.target.value);
        if (ev.target.value === '' || !isFinite(v) || v < 0) { showMsg('Enter a number of 0 or more.'); render(); return; }
        setProg(r.id, { unitsDone: Math.max(0, round1(v - it.logged)) }); commit();
      } })));
    }
    if (!r.track && it.total !== null) {
      // One number per field: what you entered plus what your logged sessions added. Editing it changes the entered part only.
      var workShown = isPages ? it.entered + it.logged : (isCh ? (it.entered + it.logged) * ppc : it.entered + it.logged);
      if (isPages || isCh) {
        fields.push(field('First page', numIn(r.id, 'pageStart', 'First page', pr.pageStart !== undefined ? pr.pageStart : (meta.pageStart === null ? '' : meta.pageStart), { placeholder: 'from' })));
        fields.push(field('Last page', numIn(r.id, 'pageEnd', 'Last page', pr.pageEnd !== undefined ? pr.pageEnd : (meta.pageEnd === null ? '' : meta.pageEnd), { placeholder: 'to' })));
      }
      fields.push(field(WORK_LABEL[r.unit] || 'Done', el('input', { type: 'number', min: 0, step: 'any', value: round1(workShown), 'aria-label': 'Done ' + r.id, onchange: function (ev) {
        var v = Number(ev.target.value);
        if (ev.target.value === '' || !isFinite(v) || v < 0) { showMsg('Enter a number of 0 or more.'); render(); return; }
        var units = isCh ? v / ppc : v;
        setProg(r.id, { [isPages ? 'pagesRead' : 'unitsDone']: Math.max(0, round1(units - it.logged)) }); commit();
      } })));
      if (!isPages && !isCh) fields.push(field('Total ' + r.unit, numIn(r.id, 'total', 'Total', pr.total !== undefined ? pr.total : (meta.total === null ? '' : meta.total), { placeholder: 'enter' })));
    } else if (!r.track) {
      fields.push(field(WORK_LABEL[r.unit] || 'Done', el('input', { type: 'number', min: 0, step: 'any', value: round1(it.entered + it.logged), 'aria-label': 'Done ' + r.id, onchange: function (ev) {
        var v = Number(ev.target.value);
        if (ev.target.value === '' || !isFinite(v) || v < 0) { showMsg('Enter a number of 0 or more.'); render(); return; }
        setProg(r.id, { unitsDone: Math.max(0, round1(v - it.logged)) }); commit();
      } })));
    }
    if (!r.track) fields.push(field('Exercises done', el('input', { type: 'number', min: 0, step: 'any', value: round1(it.exDone), 'aria-label': 'Exercises done ' + r.id, onchange: function (ev) {
      var v = Number(ev.target.value);
      if (ev.target.value === '' || !isFinite(v) || v < 0) { showMsg('Enter a number of 0 or more.'); render(); return; }
      setProg(r.id, { exercisesDone: Math.max(0, round1(v - (it.exDone - it.exEntered))) }); commit();
    } })));
    fields.push(field('Mastery /12', numIn(r.id, 'mastery', 'Mastery', pr.mastery === undefined ? '' : pr.mastery, null, 0, 12)));
    fields.push(field('Weakest check', select([{ value: '', text: 'Not recorded' }].concat(PC.CHECKS.map(function (c) { return { value: c.id, text: c.name }; })), pr.weak || '', { 'aria-label': 'Weakest check ' + r.id, onchange: function (ev) {
      state.progress = PC.setWeakCheck(state, r.id, ev.target.value); commit();
    } })));
    fields.push(field('Started', dateIn(r.id, 'startDate', 'Start date', pr.startDate)));
    fields.push(field('Finished', dateIn(r.id, 'doneDate', 'Finish date', pr.doneDate)));
    fields.push(el('label', { className: 'wide' }, ['Notes', el('input', { type: 'text', maxlength: 1000, value: pr.notes || '', 'aria-label': 'Notes ' + r.id, onchange: function (ev) { setProg(r.id, { notes: ev.target.value }); commit(); } })]));
    var mark = el('button', { type: 'button', className: 'small', text: r.finished ? 'Finished' : 'Mark finished', disabled: r.finished && !!pr.doneDate, onclick: function () {
      var patch = { doneDate: today };
      if (!r.track && it.total !== null) patch[isPages ? 'pagesRead' : 'unitsDone'] = Math.max(0, round1((isPages ? it.total : (isCh ? 1 : it.total)) - it.logged));
      setProg(r.id, patch); commit('Marked finished.');
    } });
    return el('details', { className: 'cdetails' }, [el('summary', { 'data-key': 'ced-' + r.id, text: 'Pages, exercises, mastery, dates, notes' }), el('div', { className: 'ceditor' }, [el('div', { className: 'cform' }, fields), el('div', { className: 'row' }, [mark])])]);
  }

  // The one line that says where a chapter's percentage comes from. Every figure is read from the same item.
  function progressLine(r, it) {
    var bits = [];
    if (it.topicsNeeded) bits.push(it.topicsDone + ' of ' + it.topicsNeeded + ' topics ticked');
    if (r.book === 'pw') {
      if (it.total !== null) bits.push(round1(it.entered + it.logged) + ' of ' + it.total + ' lectures done');
      else bits.push('number of lectures not entered, so the plan uses the block\'s planned weeks');
    } else if (!r.track && it.total !== null) {
      if (r.unit === 'pages') bits.push(round1(it.entered + it.logged) + ' of ' + it.total + ' pages read');
      else if (r.unit === 'chapters') bits.push(round1((it.entered + it.logged) * (it.pagesPerChapter || 1)) + ' of about ' + it.pagesPerChapter + ' pages read');
      else bits.push(round1(it.entered + it.logged) + ' of ' + it.total + ' ' + r.unit + ' done');
    }
    return el('p', { className: 'mono pline', text: it.pct + '% done' + (bits.length ? ': ' + bits.join(', ') : '') });
  }

  // Priority of one chapter: Essential, Stretch, Optional or Skip. Skip asks for a short reason. The plan's own tag is kept, so Reset works.
  function priorityControl(r) {
    var cur = r.override ? r.override : (r.skip ? 'skip' : r.tag), names = { essential: 'Essential', stretch: 'Stretch', optional: 'Optional', skip: 'Skip (not needed)' };
    var reason = el('input', { type: 'text', maxlength: 200, placeholder: 'Why skip it? (a few words)', 'aria-label': 'Reason to skip ' + r.title, value: r.overrideReason || '' });
    var reasonRow = el('span', { className: 'prioreason', hidden: cur !== 'skip' || !!r.override }, [reason, el('button', { type: 'button', className: 'small', text: 'Skip it', onclick: function () { apply('skip'); } })]);
    function apply(v) {
      var res = PC.setPriority(state, r.id, v, reason.value);
      if (!res.ok) { showMsg(res.error); reason.focus(); return; }
      state.priorities = res.priorities;
      commit('Priority saved: ' + names[v] + '. Hours and dates updated.');
    }
    var sel = select(['essential', 'stretch', 'optional', 'skip'].map(function (v) { return { value: v, text: names[v] }; }), cur, { 'aria-label': 'Priority of ' + r.title, onchange: function (ev) {
      if (ev.target.value === 'skip') { reasonRow.hidden = false; reason.focus(); return; }
      reasonRow.hidden = true; apply(ev.target.value);
    } });
    var kids = [el('label', null, ['Priority ', sel]), reasonRow];
    if (r.override) kids.push(el('span', { className: 'chip changed', text: 'changed by you' }), el('button', { type: 'button', className: 'small', text: 'Reset to default (' + (r.defaultTag === 'skip' || (itemMeta[r.id] && itemMeta[r.id].skip) ? 'Not needed' : r.defaultPriority) + ')', onclick: function () {
      state.priorities = PC.resetPriority(state, r.id); commit('Back to the plan\'s priority.');
    } }));
    if (r.override === 'skip' && r.overrideReason) kids.push(el('span', { className: 'muted mini', text: 'Reason: ' + r.overrideReason }));
    return el('div', { className: 'prio' }, kids);
  }

  function chapterRow(r, itemsById, today) {
    var meta = itemMeta[r.id], it = itemsById[r.id];
    var pagesChip = r.pagesAssumed && !r.track ? el('span', { className: 'chip assumed', title: 'Pages per chapter are a guess until you enter yours', text: 'pages assumed' }) : '';
    var unv = !meta.topicsVerified && !meta.atomic ? el('span', { className: 'chip unverified', title: 'The section list was not checked', text: 'topics unverified' }) : '';
    var mr = masteryOf(today).byItem[r.id], mch = mr && mr.status !== 'unscored' ? mChip(mr.status, 1, mr.score) : '';
    var sum = el('summary', { className: 'chap', 'data-key': 'ch-' + r.id }, [
      el('span', { className: 'cname', text: r.title }),
      el('span', { className: 'cmeta' }, [el('span', { className: 'chip ' + r.tag, text: r.priority }), r.override ? el('span', { className: 'chip changed', text: 'changed by you' }) : '', r.goalNames.map(function (g) { return el('span', { className: 'goal', text: g }); }), pagesChip, unv, mch]),
      el('span', { className: 'cwhen', text: r.when }),
      el('span', { className: 'cstat' }, [el('span', { className: 'chip ' + r.status.toLowerCase().replace(/ /g, '-'), text: r.status }), meter(r.pct, r.finished ? 'ok' : ''), el('span', { className: 'mono', text: r.pct + '%' })])
    ]);
    var det = el('details', { className: 'chapter' }, sum);
    return lazy(det, function () {
      append(det, el('div', { className: 'cbody' }, [
        el('p', { className: 'muted' }, ['Why ' + r.priority.toLowerCase() + ': ' + meta.tagReason + ' ', link('Source', meta.source)]),
        priorityControl(r),
        meta.note && !r.track ? el('p', { className: 'muted', text: meta.note }) : '',
        progressLine(r, it),
        topicsBlock(r, it, meta, today),
        chapterEditor(r, it, today)
      ]));
    });
  }

  // GATE CS 2027: the official syllabus by subject and topic, with where each topic is studied. Progress is read from the book rows.
  function gateSection(today, items) {
    var secs = PC.gateTopics(state, today, { items: items }), total = 0, done = 0;
    secs.forEach(function (s) { total += s.count; done += s.done; });
    var pct = total ? Math.round(secs.reduce(function (a, s) { return a + s.pct * s.count; }, 0) / total) : 0;
    var det = el('details', { className: 'bookbox gatebox' }, el('summary', { className: 'book', 'data-key': 'gate-syllabus' }, [
      el('span', { className: 'bname', text: 'GATE CS 2027 syllabus (official)' }),
      el('span', { className: 'bcount', text: done + ' of ' + total + ' topics done' }),
      meter(pct, total && done === total ? 'ok' : ''),
      el('span', { className: 'bess', text: secs.length + ' subjects' })
    ]));
    return lazy(det, function () {
      append(det, [
        el('p', { className: 'muted' }, ['Subjects and topics as published by the GATE 2027 organizing institute. ', link('Official syllabus', A1.gate.source), '.']),
        el('p', { className: 'muted', text: 'Each topic shows where you study it. A topic you tick in a book counts here too, so nothing is tracked twice.' }),
        el('div', { className: 'chapters' }, secs.map(function (s) {
          var sd = el('details', { className: 'chapter gsub' }, el('summary', { className: 'chap', 'data-key': 'gate-' + s.id }, [
            el('span', { className: 'cname', text: s.title }),
            el('span', { className: 'cmeta' }),
            el('span', { className: 'cwhen mono', text: s.done + ' of ' + s.count + ' topics done' }),
            el('span', { className: 'cstat' }, [meter(s.pct, s.count && s.done === s.count ? 'ok' : ''), el('span', { className: 'mono', text: s.pct + '%' })])
          ]));
          return lazy(sd, function () {
            var area = null, kids = [];
            s.topics.forEach(function (t) {
              if (t.area && t.area !== area) { area = t.area; kids.push(el('h4', { className: 'garea', text: area })); }
              kids.push(el('div', { className: 'grow' + (t.done ? ' done' : '') }, [
                el('div', { className: 'gtop' }, [el('span', { className: 'gtitle', text: t.title }),
                  el('span', { className: 'chip ' + (t.done ? 'done' : t.pct > 0 ? 'in-progress' : 'not-started'), text: t.done ? 'Done' : t.pct > 0 ? t.pct + '%' : 'Not started' })]),
                el('div', { className: 'gwhere' }, [el('span', { className: 'muted', text: 'Studied in: ' })].concat(t.where.map(function (w) {
                  return el('span', { className: 'src' + (w.skip ? ' skipped' : ''), text: w.name + (w.skip ? ' (not needed)' : ' ' + w.pct + '%') });
                })))]));
            });
            append(sd, el('div', { className: 'gbody' }, kids));
          });
        }))
      ]);
    });
  }

  // Add your own resource: it joins the plan like a book (rows with no block are scheduled after the lane's last movable block).
  var editingCustom = '';
  function customSection(today) {
    var list = state.customItems || [], rec = list.filter(function (r) { return r.id === editingCustom; })[0] || null;
    var f = {
      title: el('input', { type: 'text', maxlength: 80, required: true, value: rec ? rec.title : '' }),
      unit: select([{ value: 'pages', text: 'Pages' }, { value: 'lectures', text: 'Lectures' }, { value: 'exercises', text: 'Exercises' }, { value: 'problems', text: 'Problems' }], rec ? rec.unit : 'pages'),
      lane: select([{ value: 'M', text: 'Maths' }, { value: 'P', text: 'Programming' }], rec ? rec.lane : 'M'),
      priority: select([{ value: 'essential', text: 'Essential' }, { value: 'stretch', text: 'Stretch' }, { value: 'optional', text: 'Optional' }], rec ? rec.priority : 'stretch'),
      chapters: el('textarea', { rows: 4, required: true, maxlength: 4000, placeholder: 'One chapter per line: name, total\nChapter 1, 30\nChapter 2, 45', 'aria-label': 'Chapters, one per line as name and total',
        value: rec ? rec.chapters.map(function (c) { return c.name + ', ' + c.total; }).join('\n') : '' })
    };
    if (rec) f.chapters.value = rec.chapters.map(function (c) { return c.name + ', ' + c.total; }).join('\n');
    var goalBoxes = PC.GOAL_IDS.map(function (g) {
      return el('label', { className: 'check' }, [el('input', { type: 'checkbox', value: g, checked: !!rec && rec.goals.indexOf(g) >= 0 }), ' ' + PC.GOAL_NAME[g]]);
    });
    var form = el('form', { className: 'customform', onsubmit: function (ev) {
      ev.preventDefault();
      var chapters = [], bad = '';
      f.chapters.value.split('\n').forEach(function (line) {
        line = line.trim(); if (!line) return;
        var m = /^(.*?)[\s,;:]+(\d+(?:\.\d+)?)\s*$/.exec(line);
        if (!m || !m[1].trim() || Number(m[2]) <= 0) bad = line; else chapters.push({ name: m[1].trim(), total: Number(m[2]) });
      });
      if (bad) { showMsg('Each chapter line needs a name and a total above 0: "' + bad + '".'); return; }
      var goals = goalBoxes.map(function (l) { return l.firstChild; }).filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
      var clean = PC.cleanCustomItem({ id: rec ? rec.id : PC.nextCustomId(list), title: f.title.value, unit: f.unit.value, lane: f.lane.value, priority: f.priority.value, goals: goals, chapters: chapters });
      if (!clean) { showMsg('Add a title and at least one chapter with a total.'); return; }
      state.customItems = rec ? list.map(function (r) { return r.id === rec.id ? clean : r; }) : list.concat([clean]);
      editingCustom = '';
      commit((rec ? 'Resource updated: ' : 'Resource added: ') + clean.title + '. It is scheduled after the last movable block of its lane.');
    } }, [field('Title', f.title), field('Unit', f.unit), field('Lane', f.lane), field('Priority', f.priority),
      el('div', { className: 'wide' }, [el('span', { text: 'Goals (none ticked: always needed)' }), el('div', { className: 'row' }, goalBoxes)]),
      field('Chapters (name, total)', f.chapters, true),
      el('button', { type: 'submit', className: 'primary', text: rec ? 'Save changes' : 'Add resource' }),
      rec ? el('button', { type: 'button', text: 'Cancel', onclick: function () { editingCustom = ''; render(); } }) : '']);
    var mine = list.map(function (r) {
      return el('li', null, [el('b', { text: r.title }), ' ' + r.chapters.length + ' chapter' + (r.chapters.length === 1 ? '' : 's') + ', ' + r.unit + ', ' + PC.laneName(r.lane) + ', ' + r.priority + '. ',
        el('button', { type: 'button', className: 'small', text: 'Edit', onclick: function () { editingCustom = r.id; render(); } }), ' ',
        el('button', { type: 'button', className: 'small', text: 'Remove', onclick: function () {
          if (!root.confirm('Remove ' + r.title + '? Its logs keep their hours; its progress is kept in the archive.')) return;
          var res = PC.removeCustomItem(state, r.id);
          if (res) { Object.keys(res).forEach(function (k) { state[k] = res[k]; }); }
          if (editingCustom === r.id) editingCustom = '';
          commit('Resource removed.');
        } })]);
    });
    return el('details', { className: 'tablebox customsec', open: !!rec }, [el('summary', { 'data-key': 'custom-add', text: 'Add your own resource' + (list.length ? ' (' + list.length + ' added)' : '') }),
      el('p', { className: 'muted', text: 'A book, course or problem set that is not in the plan. Each chapter becomes a row in its own book above. The hours use an assumed rate per ' + 'unit until you log sessions, and the rows run after the last movable block of their lane.' }),
      mine.length ? el('ul', { className: 'plain' }, mine) : '', form]);
  }

  function viewSyllabus(today) {
    var pr = derived(today).p, books = PC.syllabusBooks(state, today, { projection: pr }), itemsById = {};
    pr.items.forEach(function (i) { itemsById[i.id] = i; });
    var shown = books.filter(function (b) { return b.counts.needed > 0; }), hidden = books.filter(function (b) { return b.counts.needed === 0; });
    var needed = 0, done = 0;
    shown.forEach(function (b) { needed += b.counts.needed; done += b.counts.done; });
    var out = [el('div', { className: 'pagehead' }, [el('h2', { text: 'Syllabus' }),
      el('p', { className: 'muted', text: 'Every chapter you need to finish by the end of your degree, book by book: ' + done + ' of ' + needed + ' done.' })]),
      el('p', { className: 'muted', text: 'Open a book to see its chapters, and a chapter to see its topics. Progress is whichever is higher: topics ticked or pages read. Mark finished ticks every topic.' }),
      revisionBox(today), PC.gateOn(state.settings) ? gateSection(today, pr.items) : ''];
    shown.forEach(function (b) {
      var holder = el('div', { className: 'chapters' });
      var det = el('details', { className: 'bookbox' }, [bookSummary(b)]);
      lazy(det, function () {
        if (b.caution) append(det, noteBox(b.caution));
        append(det, el('p', { className: 'muted' }, [b.edition ? 'Edition: ' + b.edition + '. ' : '', 'Source: ', link('link', b.source), '.']));
        b.rows.forEach(function (r) { holder.appendChild(chapterRow(r, itemsById, today)); });
        append(det, holder);
        if (b.skipped.length) {
          append(det, el('details', { className: 'notneeded' }, [el('summary', { 'data-key': 'skip-' + b.id, text: 'Not needed (' + b.skipped.length + ')' }),
            el('ul', { className: 'plain' }, b.skipped.map(function (r) { return el('li', null, [el('b', { text: r.title + ': ' }), r.override === 'skip' ? 'You skipped it' + (r.overrideReason ? ': ' + r.overrideReason : '.') : itemMeta[r.id].tagReason, priorityControl(r)]); }))]));
        }
      });
      out.push(det);
    });
    if (hidden.length) {
      out.push(el('details', { className: 'notneeded' }, [el('summary', { 'data-key': 'skip-books', text: 'Books you do not need (' + hidden.length + ')' }),
        el('ul', { className: 'plain' }, hidden.filter(function (b) { return b.skipped.length; }).map(function (b) { return el('li', null, [el('b', { text: b.title + ': ' }), b.skipped.map(function (r) { return r.override === 'skip' ? 'You skipped it.' : itemMeta[r.id].tagReason; }).join(' ')]); }))]));
    }
    var off = [];
    books.forEach(function (b) { b.goalOff.forEach(function (r) { off.push({ book: b, row: r }); }); });
    if (off.length) {
      out.push(el('details', { className: 'notneeded' }, [el('summary', { 'data-key': 'skip-goals', text: 'Not needed (goal switched off) (' + off.length + ')' }),
        el('p', { className: 'muted', text: 'Every goal tag of these chapters is switched off in Settings (My goals), so they are left out of the hours and dates. A chapter with another goal still on stays in the plan.' }),
        el('ul', { className: 'plain' }, off.map(function (x) { return el('li', null, [el('b', { text: x.book.title + ', ' + x.row.title + ': ' }), x.row.goalNames.join(', ')]); }))]));
    }
    out.push(customSection(today));
    out.push(el('details', { className: 'tablebox' }, [el('summary', { text: 'How mastery is scored' }),
      el('p', { className: 'muted', text: 'Mastery is scored out of 12 with the rubric below. 10+ advance, 8-9 advance and revise, below 8 stay.' }),
      table(['Criterion', '0', '1', '2'], D.rubric.map(function (r) { return [r.criterion].concat(r.levels); }))]));
    return out;
  }

  // The Planner reads this week's targets from the same function as the Targets view (PC.weeklyTargets), so both show the same tasks
  // and numbers. This only lays them over the days: each lane's target hours are spread over the lane's college-week hours (docs/07),
  // skipping busy days; a lane whose partner lane has nothing to do also uses the partner's slots (it gets all the content hours).
  function hoursOf(text) { var m = /^\s*(\d+(?:\.\d+)?)/.exec(String(text || '')); return m ? Number(m[1]) : 0; }
  function planWeek(wt, mon) {
    var plan = { M: [], P: [] };
    ['M', 'P'].forEach(function (lane) {
      var other = lane === 'M' ? 'P' : 'M', tl = wt.targets.filter(function (t) { return t.lane === lane; }), w = [], total = 0, i;
      for (i = 0; i < 7; i++) {
        var h = busyOn(S.addDays(mon, i)) ? 0 : hoursOf(D.collegeDays[i][lane]) + (wt.shares && wt.shares[other] === 0 ? hoursOf(D.collegeDays[i][other]) : 0);
        w.push(h); total += h;
        plan[lane].push({ hours: 0, targets: [] });
      }
      if (!tl.length || !total) return;
      var all = tl.reduce(function (a, t) { return a + t.hours; }, 0), rem = tl.map(function (t) { return t.hours; }), j = 0;
      for (i = 0; i < 7 && j < tl.length; i++) {
        var budget = all * w[i] / total;
        plan[lane][i].hours = budget;
        while (budget > 0.01 && j < tl.length) {
          var take = Math.min(budget, rem[j]);
          if (plan[lane][i].targets.indexOf(tl[j]) < 0) plan[lane][i].targets.push(tl[j]);
          rem[j] -= take; budget -= take;
          if (rem[j] <= 0.01) j++;
        }
      }
    });
    return plan;
  }

  // "This week, day by day": the same targets as above laid over the days. A study task (chapter, lectures, exercises, problems) is done
  // when your logged units cover it, so ticking it opens Log session with the item, units and hours filled in. Drills, the Sunday review,
  // the GATE aptitude set and your own tasks are plain ticks stored in state.planner.
  function logPrefill(t) {
    var sh = targetShape(t), left = Math.max(0, sh.goal - sh.done), frac = sh.goal > 0 ? Math.min(1, left / sh.goal) : 1;
    return { itemId: t.itemId, count: Math.max(1, Math.ceil(left)), hours: Math.max(0.25, Math.round(t.hours * frac * 4) / 4), exercises: t.exercises ? Math.round(t.exercises * frac) : '' };
  }
  function weekPlanSection(today, mon, wt) {
    var out = [el('h3', { text: mon === S.weekStart(today) ? 'This week, day by day' : 'Week of ' + mon + ', day by day' })];
    if (wt.beforeStart) return out.concat(empty('The plan starts ' + PC.planStartOf(state, today) + '. Nothing to do this week.'));
    out.push(el('p', { className: 'muted', text: 'Tick a study task to log it: Log session opens with the item, the units and the hours filled in, and the task shows done once your logged units cover it. ' +
      (wt.holiday ? 'Holiday week: ' + wt.hours + ' h. ' : wt.exam ? '' : 'Your week: ' + hoursSplitText(PC.weeklyBase(state.settings)) + '. ') + 'Drills and the review are plain ticks.' }));
    var plan = planWeek(wt, mon), seen = [], cards = [];
    for (var i = 0; i < 7; i++) cards.push(dayCard(plan, S.addDays(mon, i), i, today, wt, seen));
    out.push(el('div', { className: 'days' }, cards));
    return out;
  }

  function dayCard(plan, day, i, today, wt, seen) {
    var busy = busyOn(day) || (wt.exam ? { label: 'Exam week' } : null);
    var study = [], habits = [];
    if (busy) habits.push({ key: 'busy', text: 'Busy: ' + (busy.label || 'exam/busy') + '. Drills only.' });
    else {
      D.lanes.forEach(function (l) {
        var slot = plan[l.id][i];
        if (!slot) return;
        slot.targets.forEach(function (t) { if (seen.indexOf(t.key) < 0) { seen.push(t.key); study.push(t); } });
      });
    }
    habits.push({ key: 'drills', text: 'Drills: Zetamac 10 min + Anki 15 min' });
    if (i === 6) {
      habits.push({ key: 'review', text: 'Sunday review (1 h): totals, re-solves, next week' });
      var gate = deadlines().filter(function (d) { return d.id === gateIds().main; })[0];
      if (!busy && PC.gateOn(state.settings) && day >= D.gaFromFor(gateIds().mainYear) && gate && day < gate.date) {
        habits.push({ key: 'ga', text: 'GATE General Aptitude: one timed past-paper section (45 min)' });
      }
    }
    var checks = state.planner.checks;
    var tasks = state.planner.tasks[day] || [];
    var input = el('input', { type: 'text', placeholder: 'Add task', 'aria-label': 'Task for ' + day, maxlength: 200 });
    var studyLis = study.map(function (t) {
      var sh = targetShape(t), done = t.status === 'done', line = targetLine(t);
      return el('li', { className: 'study' + (done ? ' done' : '') }, el('label', { className: 'check' }, [
        el('input', { type: 'checkbox', checked: done, disabled: done, 'aria-label': (done ? 'Done from your log: ' : 'Log this task: ') + line, onchange: function (ev) {
          ev.target.checked = false;
          openLog(ev.target, logPrefill(t));
        } }), line + ' (' + sh.done + ' of ' + sh.goal + ' ' + sh.unit + ', about ' + t.hours + ' h) ', done ? chip('done') : '']));
    });
    var habitLis = habits.map(function (h) {
      var k = day + '|' + h.key;
      return el('li', null, el('label', { className: 'check' }, [
        el('input', { type: 'checkbox', checked: !!checks[k], onchange: function (ev) {
          if (ev.target.checked) checks[k] = true; else delete checks[k];
          commit();
        } }), h.text]));
    });
    return el('div', { className: 'day' + (day === today ? ' today' : '') }, [
      el('b', { text: DAY_NAMES[i] + ' ' + day + (day === today ? ' (today)' : '') }),
      el('ul', null, studyLis.concat(habitLis).concat(tasks.map(function (t) {
        return el('li', null, el('label', { className: 'check' }, [
          el('input', { type: 'checkbox', checked: !!t.done, onchange: function (ev) { t.done = ev.target.checked; commit(); } }),
          String(t.text || ''), ' ',
          el('button', { type: 'button', text: 'x', 'aria-label': 'Delete task', onclick: function () {
            state.planner.tasks[day] = tasks.filter(function (x) { return x !== t; });
            commit();
          } })
        ]));
      }))),
      el('form', { onsubmit: function (ev) {
        ev.preventDefault();
        var text = input.value.trim();
        if (!text) return;
        (state.planner.tasks[day] = tasks).push({ id: uid(), text: text, done: false });
        commit();
      } }, [input, el('button', { type: 'submit', text: 'Add' })])
    ]);
  }

  function viewLog(today) {
    var f = {
      date: el('input', { type: 'date', value: today, required: true }),
      lane: select([{ value: 'M', text: 'Maths' }, { value: 'P', text: 'Programming' }, { value: 'other', text: 'Other' }], 'M'),
      topic: el('input', { type: 'text', maxlength: 200 }),
      hours: el('input', { type: 'number', min: 0, max: 24, step: 0.25, required: true }),
      hHours: el('input', { type: 'number', min: 0, max: 24, step: 0.25 }),
      attempted: el('input', { type: 'number', min: 0, step: 1 }),
      solved: el('input', { type: 'number', min: 0, step: 1 }),
      fatigue: select(['1', '2', '3', '4', '5'], '3'),
      sleep: el('input', { type: 'number', min: 0, max: 24, step: 0.5 }),
      notes: el('textarea', { maxlength: 1000 }),
      pages: el('input', { type: 'number', min: 0, step: 'any' }),
      exercises: el('input', { type: 'number', min: 0, step: 1 }),
      problems: el('input', { type: 'number', min: 0, step: 1 }),
      lectures: el('input', { type: 'number', min: 0, step: 1 }),
      chapters: el('input', { type: 'number', min: 0, step: 'any' })
    };
    var itemSel = el('select', { 'aria-label': 'Item studied' }, [el('option', { value: '', text: '(none: hours only)' })].concat(allBooks().map(function (b) {
      return el('optgroup', { label: b.title }, allRows().filter(function (i) { return i.book === b.id; }).map(function (i) { return el('option', { value: i.id, text: i.title }); }));
    })));
    var unitHint = el('p', { className: 'muted', text: 'Pick an item and fill the unit that fits it (pages for page books, problems for CSES, lectures for courses). Rates and projections learn from these.' });
    itemSel.onchange = function () {
      var it = itemMeta[itemSel.value];
      unitHint.textContent = it ? 'This item counts in ' + it.unit + '. Fill that field (pages also count for chapter items).' : 'Pick an item and fill the unit that fits it.';
      if (it && PC.LANE_OF[it.book]) f.lane.value = PC.LANE_OF[it.book];
    };
    var form = el('form', { onsubmit: function (ev) {
      ev.preventDefault();
      if (!S.isISO(f.date.value)) { showMsg('Enter a valid date.'); return; }
      var entry = {
        id: uid(), date: f.date.value, lane: f.lane.value, topic: f.topic.value.trim(),
        hours: num(f.hours.value, 0), hHours: num(f.hHours.value, 0), attempted: num(f.attempted.value, 0),
        solved: num(f.solved.value, 0), fatigue: num(f.fatigue.value, 3), sleep: num(f.sleep.value, ''),
        notes: f.notes.value.trim()
      };
      if (itemSel.value) entry.itemId = itemSel.value;
      ['pages', 'exercises', 'problems', 'lectures', 'chapters'].forEach(function (k) {
        var v = num(f[k].value, ''); if (v !== '' && v >= 0) entry[k] = v;
      });
      state.logs.push(entry);
      commit('Log entry added.');
    } }, [
      field('Date', f.date), field('Subject', f.lane), field('Subject / topic', f.topic), field('Total h', f.hours),
      field('H-hours', f.hHours), field('Attempted', f.attempted), field('Solved unaided', f.solved),
      field('Fatigue 1-5', f.fatigue), field('Sleep h', f.sleep),
      field('Item studied', itemSel, true), unitHint,
      field('Pages', f.pages), field('Exercises', f.exercises), field('Problems', f.problems), field('Lectures', f.lectures), field('Chapters', f.chapters),
      field('Notes', f.notes, true),
      el('button', { type: 'submit', text: 'Add entry' })
    ]);

    var logs = state.logs.slice().sort(byDate).reverse();
    var weeks = {};
    logs.forEach(function (l) {
      if (!S.isISO(l.date)) return;
      var w = S.weekStart(l.date);
      (weeks[w] = weeks[w] || []).push(l);
    });
    var weekRows = Object.keys(weeks).sort().reverse().map(function (w) {
      var ls = weeks[w];
      var byLane = function (x) { return round1(sum(ls.filter(function (l) { return l.lane === x; }), 'hours')); };
      return [w, String(byLane('M')), String(byLane('P')), String(byLane('other')), String(round1(sum(ls, 'hours'))),
        String(round1(sum(ls, 'hHours'))), String(sum(ls, 'attempted')), String(sum(ls, 'solved')),
        blankOr(PC.averageOf(ls, 'fatigue')), blankOr(PC.averageOf(ls, 'sleep'))];
    });

    return [el('h2', { text: 'Study log' })].concat(summarySection(today), [
      el('h3', { text: 'Add an entry' }),
      el('p', { className: 'muted', text: 'Use the Log session button for a quick entry. H-hours = time on problems you cannot yet solve easily, unaided, or under timed test conditions. Total hours are not H-hours.' }), form,
      el('h3', { text: 'Weekly totals' }),
      weekRows.length ? table(['Week of', 'Maths h', 'Programming h', 'Other h', 'Total h', 'H-h', 'Attempted', 'Solved', 'Avg fatigue', 'Avg sleep'], weekRows) : empty('No entries yet.'),
      el('h3', { text: 'Entries' }),
      logs.length ? table(['Date', 'Lane', 'Topic', 'Item', 'Units', 'h', 'H-h', 'Att', 'Solved', 'Fatigue', 'Sleep', 'Notes', ''], logs.map(function (l) {
        var units = ['pages', 'exercises', 'problems', 'lectures', 'chapters'].filter(function (k) { return l[k] !== undefined; }).map(function (k) { return l[k] + ' ' + k; }).join(', ');
        return [String(l.date), l.lane === 'other' ? 'Other' : l.lane ? PC.laneName(l.lane) : '', String(l.topic || ''), l.itemId && itemMeta[l.itemId] ? itemMeta[l.itemId].title : '', units, String(l.hours), String(l.hHours), String(l.attempted),
          String(l.solved), String(l.fatigue), String(l.sleep === undefined ? '' : l.sleep), String(l.notes || ''),
          el('button', { type: 'button', text: 'Delete', onclick: function () {
            if (!root.confirm('Delete this log entry?')) return;
            state.logs = state.logs.filter(function (x) { return x !== l; });
            commit('Entry deleted.');
          } })];
      })) : empty('No entries yet.')]);
  }

  function viewProblems(today) {
    var f = {
      date: el('input', { type: 'date', value: today, required: true }),
      source: el('input', { type: 'text', maxlength: 200, placeholder: 'e.g. CSES 1633', required: true }),
      technique: el('input', { type: 'text', maxlength: 200 }),
      result: select(RESULTS, 'S'),
      tag: select([{ value: '', text: '(none)' }].concat(D.mistakeTags), ''),
      note: el('textarea', { maxlength: 1000, placeholder: 'For M: trigger missed, key idea, check next time' })
    };
    var form = el('form', { onsubmit: function (ev) {
      ev.preventDefault();
      if (!S.isISO(f.date.value)) { showMsg('Enter a valid date.'); return; }
      state.problems.push({
        id: uid(), date: f.date.value, source: f.source.value.trim(), technique: f.technique.value.trim(),
        result: f.result.value, tags: f.tag.value ? [f.tag.value] : [], note: f.note.value.trim(),
        resolveDone: [false, false]
      });
      commit(f.result.value === 'M' ? 'Problem added. Re-solves: ' + S.resolveDates(f.date.value, 'M').join(' and ') + '.' : 'Problem added.');
    } }, [field('Date', f.date), field('Source', f.source), field('Technique', f.technique), field('Result', f.result),
      field('Mistake tag', f.tag), field('Note', f.note, true), el('button', { type: 'submit', text: 'Add problem' })]);

    var byId = {};
    state.problems.forEach(function (p) { byId[p.id] = p; });
    var due = S.dueOn(state.problems, today);
    var top = S.topTags(state.problems, today);
    var list = state.problems.slice().sort(byDate).reverse();

    function resolveCell(p, i) {
      var dates = S.resolveDates(p.date, p.result);
      if (!dates.length) return '';
      return el('label', { className: 'check' }, [
        el('input', { type: 'checkbox', checked: !!p.resolveDone[i], 'aria-label': 'Re-solve ' + (i + 1) + ' done', onchange: function (ev) {
          p.resolveDone[i] = ev.target.checked; commit();
        } }), dates[i]]);
    }

    return [el('h2', { text: 'Problems' }),
      el('p', { className: 'muted', text: 'S clean, S* slow/messy, M missed or needed help (re-solve at +3 and +14 days), T new technique.' }),
      form,
      el('h3', { text: 'Due today' }),
      due.length ? table(['Due', 'Overdue', 'Problem', 'Which', ''], due.map(function (d) {
        var p = byId[d.problemId];
        return [d.due, d.daysOverdue ? [flag('OVERDUE'), ' ' + d.daysOverdue + ' d'] : 'today', String(p.source || '') + (p.technique ? ' (' + p.technique + ')' : ''),
          d.index === 0 ? '+3 outline re-solve' : '+14 sibling problem',
          el('button', { type: 'button', text: 'Mark done', onclick: function () { p.resolveDone[d.index] = true; commit('Re-solve marked done.'); } })];
      })) : empty('Nothing due.'),
      el('h3', { text: 'Top mistake tags, last 28 days' }),
      top.length ? el('ul', { className: 'plain' }, top.map(function (t) { return el('li', { text: t.tag + ': ' + t.count }); })) : empty('No tagged problems in the last 28 days.'),
      el('h3', { text: 'All problems' }),
      list.length ? table(['Date', 'Source', 'Technique', 'Result', 'Tag', 'Note', 'Re-solve 1', 'Re-solve 2', ''], list.map(function (p) {
        return [p.date, String(p.source || ''), String(p.technique || ''), String(p.result || ''), p.tags.join(', '), String(p.note || ''),
          resolveCell(p, 0), resolveCell(p, 1),
          el('button', { type: 'button', text: 'Delete', onclick: function () {
            if (!root.confirm('Delete this problem?')) return;
            state.problems = state.problems.filter(function (x) { return x !== p; });
            commit('Problem deleted.');
          } })];
      })) : empty('No problems logged yet.')];
  }

  function viewDeadlines(today) {
    var list = deadlines();
    function patch(d, k, v) {
      if (d.seeded) {
        var o = state.deadlines[d.id] = state.deadlines[d.id] || {};
        o[k] = v;
      } else {
        state.customDeadlines.forEach(function (c) { if (c.id === d.id) c[k] = v; });
      }
      commit();
    }
    var f = {
      title: el('input', { type: 'text', maxlength: 200, required: true }),
      date: el('input', { type: 'date', required: true }),
      url: el('input', { type: 'url', maxlength: 500, placeholder: 'https://' }),
      notes: el('input', { type: 'text', maxlength: 500 })
    };
    var form = el('form', { onsubmit: function (ev) {
      ev.preventDefault();
      if (!S.isISO(f.date.value) || !f.title.value.trim()) { showMsg('Enter a title and a valid date.'); return; }
      if (f.url.value && !safeUrl(f.url.value)) { showMsg('Link must start with http:// or https://.'); return; }
      state.customDeadlines.push({ id: 'C-' + uid(), title: f.title.value.trim(), date: f.date.value, url: f.url.value.trim(), status: 'watching', notes: f.notes.value.trim() });
      commit('Deadline added.');
    } }, [field('Title', f.title), field('Date', f.date), field('Link', f.url), field('Notes', f.notes),
      el('button', { type: 'submit', text: 'Add deadline' })]);

    return [el('h2', { text: 'Deadlines' }),
      el('p', { className: 'muted', text: '[VERIFY] = date is from a past cycle or estimated. Open the link and correct the date each year. Busy periods never move these.' }),
      table(['Date', 'Left', 'Deadline', 'Kind', 'Links', 'Action', 'Status', 'Notes', ''], list.map(function (d) {
        var left = d.date ? S.diffDays(d.date, today) : null;
        var leftCell = left === null ? 'weekly' : left < 0 ? flag('PASSED') : [String(left) + ' d', left <= 14 ? [' ', flag('ALERT')] : ''];
        return [
          el('input', { type: 'date', value: d.date || '', 'aria-label': 'Date ' + d.id, onchange: function (ev) {
            if (ev.target.value && !S.isISO(ev.target.value)) return;
            patch(d, 'date', ev.target.value || (d.seeded ? null : ''));
          } }),
          leftCell,
          [d.title, d.verify ? [' ', flag('VERIFY')] : '', d.note ? el('div', { className: 'muted', text: d.note }) : ''],
          d.kind,
          d.links.map(function (l, i) { return [i ? ', ' : '', link(l.label, l.url)]; }),
          d.action || '',
          select(DL_STATUS, d.status, { 'aria-label': 'Status ' + d.id, onchange: function (ev) { patch(d, 'status', ev.target.value); } }),
          el('input', { type: 'text', value: d.notes, maxlength: 500, 'aria-label': 'Notes ' + d.id, onchange: function (ev) { patch(d, 'notes', ev.target.value); } }),
          d.seeded ? '' : el('button', { type: 'button', text: 'Delete', onclick: function () {
            if (!root.confirm('Delete this deadline?')) return;
            state.customDeadlines = state.customDeadlines.filter(function (c) { return c.id !== d.id; });
            commit('Deadline deleted.');
          } })
        ];
      })),
      el('h3', { text: 'Add custom deadline' }), form];
  }

  function chart(points) {
    if (points.length < 2) return empty('Add at least 2 entries to see a line.');
    var W = 600, H = 160, P = 30;
    var xs = points.map(function (p) { return S.parseISO(p.date); });
    var ys = points.map(function (p) { return Number(p.value); });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    var y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    if (x1 === x0) x1 = x0 + 1;
    if (y1 === y0) { y1 = y0 + 1; }
    var pts = points.map(function (p, i) {
      var x = P + (xs[i] - x0) / (x1 - x0) * (W - 2 * P);
      var y = H - P - (ys[i] - y0) / (y1 - y0) * (H - 2 * P);
      return Math.round(x) + ',' + Math.round(y);
    }).join(' ');
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('class', 'chart');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Line chart');
    function add(tag, attrs, text) {
      var n = document.createElementNS(SVG_NS, tag);
      Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
      if (text !== undefined) n.textContent = text;
      svg.appendChild(n);
    }
    add('line', { x1: P, y1: H - P, x2: W - P, y2: H - P, stroke: '#999' });
    add('line', { x1: P, y1: P, x2: P, y2: H - P, stroke: '#999' });
    add('polyline', { points: pts, fill: 'none', stroke: '#000', 'stroke-width': 2 });
    add('text', { x: 2, y: P + 4, 'font-size': 11 }, String(y1));
    add('text', { x: 2, y: H - P, 'font-size': 11 }, String(y0));
    add('text', { x: P, y: H - 8, 'font-size': 11 }, points[0].date);
    add('text', { x: W - P, y: H - 8, 'font-size': 11, 'text-anchor': 'end' }, points[points.length - 1].date);
    return svg;
  }

  // The old Metrics page, now a section of Milestones.
  function scoreSection(today) {
    var f = {
      kind: select(METRICS.map(function (m) { return { value: m.kind, text: m.title }; }), 'cf'),
      date: el('input', { type: 'date', value: today, required: true }),
      value: el('input', { type: 'number', step: 'any', required: true }),
      note: el('input', { type: 'text', maxlength: 200, placeholder: 'contest / test name' })
    };
    var out = [el('h3', { text: 'Log a score' }), el('p', { className: 'muted', text: 'Codeforces rating, Zetamac score or a mock test in %. The year goals below read these. Test scores from Log session (exit tests and mocks) are listed here too.' }), el('form', { onsubmit: function (ev) {
      ev.preventDefault();
      var v = num(f.value.value, null);
      if (!S.isISO(f.date.value) || v === null) { showMsg('Enter a valid date and number.'); return; }
      state.metrics.push({ id: uid(), kind: f.kind.value, date: f.date.value, value: v, note: f.note.value.trim() });
      commit('Metric added.');
    } }, [field('Metric', f.kind), field('Date', f.date), field('Value', f.value), field('Note', f.note),
      el('button', { type: 'submit', text: 'Add' })])];
    METRICS.forEach(function (m) {
      var pts = PC.metricSeries(state, m.kind);
      out.push(el('h4', { text: m.title }));
      out.push(chart(pts));
      if (pts.length) {
        out.push(table(['Date', 'Value', 'Note', ''], pts.slice().reverse().map(function (p) {
          return [p.date, String(p.value), String(p.note || '') + (p.source === 'test' ? ' (from Log session)' : ''), el('button', { type: 'button', text: 'Delete', onclick: function () {
            if (!root.confirm('Delete this entry?')) return;
            if (p.source === 'test') state.testScores = state.testScores.filter(function (x) { return x.id !== p.id; });
            else state.metrics = state.metrics.filter(function (x) { return x !== p.ref; });
            commit('Entry deleted.');
          } })];
        })));
      }
    });
    var exits = PC.testScoresOf(state).filter(function (t) { return t.kind === 'exit'; }).sort(byDate).reverse();
    out.push(el('h4', { text: 'Exit test scores' }));
    out.push(exits.length ? table(['Date', 'Test', 'Score', 'Pass mark', 'Result', ''], exits.map(function (t) {
      var min = PC.exitMinOf(t.blockId);
      return [t.date, PC.blockName(t.blockId) + (t.note ? ' (' + t.note + ')' : ''), t.score + '%', min === null ? '' : min + '%', min !== null && t.score >= min ? chip('done') : chip('behind'), el('button', { type: 'button', text: 'Delete', onclick: function () {
        if (!root.confirm('Delete this score?')) return;
        state.testScores = state.testScores.filter(function (x) { return x.id !== t.id; });
        commit('Score deleted.');
      } })];
    })) : el('p', { className: 'muted', text: 'None yet. Use Log session, Test score, or the Log a score button next to an exit test on Targets.' }));
    return out;
  }

  function median(a) {
    if (!a.length) return '';
    var s = a.slice().sort(function (x, y) { return x - y; });
    var m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  function viewReview(today) {
    var from = S.addDays(today, -90);
    var logs = state.logs.filter(function (l) { return S.isISO(l.date) && l.date >= from && l.date <= today; });
    var metric = function (k) {
      return state.metrics.filter(function (x) { return x.kind === k && S.isISO(x.date); }).sort(byDate).slice(-10).map(function (x) { return Number(x.value); });
    };
    var cf = metric('cf');
    var counts = {};
    deadlines().forEach(function (d) { counts[d.status] = (counts[d.status] || 0) + 1; });
    var scored = D.syllabus.filter(function (it) { var s = itemState(it.id); return s.mastery !== '' && s.mastery !== undefined; }).length;
    var computed = [
      ['Hours, last 91 days', String(round1(sum(logs, 'hours')))],
      ['H-hours, last 91 days', String(round1(sum(logs, 'hHours')))],
      ['Syllabus items with a mastery score', String(scored)],
      ['CF rating, average of last 10', cf.length ? String(Math.round(cf.reduce(function (a, b) { return a + b; }, 0) / cf.length)) : ''],
      ['Zetamac, median of last 10', String(median(metric('zetamac')))],
      ['Deadlines by status', DL_STATUS.map(function (s) { return s + ' ' + (counts[s] || 0); }).join(', ')],
      ['Avg fatigue / sleep, last 91 days', blankOr(PC.averageOf(logs, 'fatigue')) + ' / ' + blankOr(PC.averageOf(logs, 'sleep'))]
    ];

    var quarter = el('input', { type: 'text', maxlength: 40, placeholder: 'e.g. 2027 Q1', required: true });
    var date = el('input', { type: 'date', value: today, required: true });
    var inputs = D.reviewFields.map(function (rf) { return el('textarea', { maxlength: 2000, placeholder: rf.how }); });
    var form = el('form', { onsubmit: function (ev) {
      ev.preventDefault();
      if (!quarter.value.trim() || !S.isISO(date.value)) { showMsg('Enter a quarter label and a valid date.'); return; }
      var fields = {};
      D.reviewFields.forEach(function (rf, i) { fields[rf.field] = inputs[i].value.trim(); });
      state.reviews.push({ id: uid(), quarter: quarter.value.trim(), date: date.value, fields: fields });
      commit('Review saved.');
    } }, [field('Quarter', quarter), field('Date', date)].concat(D.reviewFields.map(function (rf, i) {
      return field(rf.field + ' (' + rf.how + ')', inputs[i], true);
    })).concat([el('button', { type: 'submit', text: 'Save review' })]));

    var saved = state.reviews.slice().sort(byDate).reverse().map(function (r) {
      var fields = r.fields && typeof r.fields === 'object' ? r.fields : {};
      return el('details', null, [el('summary', { text: String(r.quarter || '') + ' (' + String(r.date || '') + ')' }),
        table(['Field', 'Entry'], Object.keys(fields).map(function (k) { return [k, String(fields[k])]; })),
        el('button', { type: 'button', text: 'Delete', onclick: function () {
          if (!root.confirm('Delete this review?')) return;
          state.reviews = state.reviews.filter(function (x) { return x !== r; });
          commit('Review deleted.');
        } })]);
    });

    return [el('h2', { text: 'Quarterly review' }),
      el('h3', { text: 'Computed from your data' }), table(['Item', 'Value'], computed),
      el('h3', { text: 'New review' }), form,
      el('h3', { text: 'Saved reviews' }), saved.length ? saved : empty('No reviews yet.'),
      el('p', null, [el('a', { href: '#milestones', text: 'Milestones' }), ' (year goals and their status) have their own page.']),
      el('h3', { text: 'Decision rules' }),
      table(['Trigger', 'Rule'], D.decisionRules.map(function (r) { return [r.trigger, r.rule]; }))];
  }

  // Settings > Install as an app. State comes from js/pwa.js; the block redraws itself when the browser reports a change.
  function installSection() {
    var P = root.ArtemisPWA || { listeners: [], subscribe: function () {} };
    var box = el('div', { className: 'install' });
    function fill() {
      box.textContent = '';
      var lines = [];
      if (P.installed) lines.push(el('p', null, [el('b', { text: 'Installed. ' }), 'You are using the installed app.']));
      if (P.offlineReady) lines.push(el('p', null, [el('b', { text: 'Offline ready. ' }), 'The app opens without a connection.']));
      if (!P.secure) lines.push(el('p', { className: 'muted', text: 'Install and offline need the web address (https). This copy was opened from a file or an address without https, so it works as before and cannot install.' }));
      if (!P.installed && P.ios) lines.push(el('p', { className: 'muted', text: 'On iPhone or iPad (Safari): tap Share, then Add to Home Screen.' }));
      var btns = [];
      if (P.canInstall && !P.installed) btns.push(el('button', { type: 'button', text: 'Install app', onclick: function () { P.install(); } }));
      if (P.updateReady) btns.push(el('span', { text: 'Update available. ' }), el('button', { type: 'button', text: 'Update and reload', onclick: function () { P.applyUpdate(); } }));
      append(box, lines);
      if (btns.length) append(box, el('div', { className: 'row' }, btns));
    }
    fill();
    if (P.subscribe) P.subscribe(function () { if (!box.isConnected) return false; fill(); });
    return [el('h3', { text: 'Install as an app' }),
      el('p', { className: 'muted', text: 'Install Artemis1 to open it in its own window or from your home screen. It keeps working offline.' }),
      el('div', { role: 'status' }, box),
      el('p', { className: 'muted', text: 'Data in the installed app is separate from the file copy and from the browser copy. Use Export JSON and Import JSON under Backup to move it.' })];
  }

  function viewSettings(today) {
    var st = state.settings;
    var planStart = el('input', { type: 'date', value: S.isISO(st.planStart) ? st.planStart : '' });
    var cap = {};
    ['college', 'holiday', 'exam'].forEach(function (k) { cap[k] = el('input', { type: 'number', min: k === 'college' ? 1 : 0, max: 100, step: k === 'college' ? 0.5 : 1, value: st.capacity[k], placeholder: k === 'college' ? 'e.g. 15' : '' }); });
    var projH = el('input', { type: 'number', min: 1, max: 40, step: 0.5, value: st.projectHours });
    var general = el('form', { onsubmit: function (ev) {
      ev.preventDefault();
      if (planStart.value !== '' && !S.isISO(planStart.value)) { showMsg('Enter a valid plan start date, or clear it for automatic.'); return; }
      st.planStart = planStart.value;
      st.capacity.college = cap.college.value === '' ? '' : Math.max(1, Math.min(100, num(cap.college.value, 1)));
      ['holiday', 'exam'].forEach(function (k) { st.capacity[k] = num(cap[k].value, st.capacity[k]); });
      st.projectHours = Math.max(1, Math.min(40, num(projH.value, PRD0.hoursPerWeek)));
      commit('Settings saved.');
    } }, [field('Hours I can study per week', cap.college), field('Hours per week for projects', projH), field('Plan start (blank = automatic)', planStart), field('Hours per holiday week', cap.holiday),
      field('Exam week h (shown only)', cap.exam), el('button', { type: 'submit', text: 'Save' })]);
    var capNote = el('p', { className: 'muted', text: 'Plan start now: ' + PC.planStartOf(state, today) + (S.isISO(st.planStart) ? ' (set by you)' : ' (automatic: your first logged session, or today until you log one)') +
      '. Your weekly hours are your total study time. They drive every target, projection and the GATE check. Fewer hours stretch every projected block. Add holiday weeks below: they use the holiday hours, so blocks move earlier. Exam weeks are drills only.' });
    var splitNote = el('p', { className: 'muted split', id: 'hours-split' });
    function showSplit() {
      var h = cap.college.value === '' ? PC.weeklyBase(st) : num(cap.college.value, PC.weeklyBase(st));
      splitNote.textContent = (cap.college.value === '' ? 'Reference week: ' : 'Your week: ') + hoursSplitText(h) + '. Drills are Zetamac and Anki, 25 min a day. Exam weeks are drills only.';
    }
    cap.college.addEventListener('input', showSplit);
    showSplit();
    var gateSel = select([{ value: '2030', text: '2030 (default)' }, { value: '2029', text: '2029' }], String(PC.gateTarget(st)));
    gateSel.onchange = function () { st.gateTarget = Number(gateSel.value) === 2029 ? 2029 : 2030; commit('Main GATE attempt: ' + st.gateTarget + '. Dates and checks updated.'); };
    var gateNote = el('p', { className: 'muted', text: PC.gateTarget(st) === 2030 ?
      'GATE 2030 is the main attempt: a score from Feb 2030 is valid for 3 years and is in time for 2030 M.Tech admission. GATE 2029 is an optional practice attempt. Switch to 2029 only if a full-length mock in about Oct 2028 is strong.' :
      'GATE 2029 is the main attempt. GATE 2030 is the second try if needed.' });

    var projNote = el('p', { className: 'muted', text: 'Your study hours per week are for study only; project hours are extra. Project hours (default ' + PRD0.hoursPerWeek + ') are used only inside a project stage window, so they never change your study targets or the GATE check.' });
    var bs = el('input', { type: 'date', required: true });
    var be = el('input', { type: 'date', required: true });
    var bl = el('input', { type: 'text', maxlength: 100, placeholder: 'e.g. Sem 2 end exams' });
    var busyForm = el('form', { onsubmit: function (ev) {
      ev.preventDefault();
      if (!S.isISO(bs.value) || !S.isISO(be.value) || bs.value > be.value) { showMsg('Enter a valid start and end (start on or before end).'); return; }
      st.busyPeriods.push({ start: bs.value, end: be.value, label: bl.value.trim() });
      st.busyPeriods.sort(function (a, b) { return a.start < b.start ? -1 : 1; });
      commit('Busy period added. Projected dates updated.');
    } }, [field('Start', bs), field('End', be), field('Label', bl), el('button', { type: 'submit', text: 'Add busy period' })]);

    var file = el('input', { type: 'file', accept: '.json,application/json', 'aria-label': 'Import file', onchange: function (ev) {
      var fl = ev.target.files && ev.target.files[0];
      if (!fl) return;
      var reader = new FileReader();
      reader.onload = function () {
        var r = store.importText(String(reader.result));
        if (!r.ok) { showMsg(r.error); return; }
        state = r.state;
        commit('Import complete.');
      };
      reader.onerror = function () { showMsg('Could not read the file.'); };
      reader.readAsText(fl);
    } });

    var ew = el('input', { type: 'date', value: today, required: true });
    var ewBuf = el('input', { type: 'checkbox' });
    var examForm = el('form', { onsubmit: function (ev) {
      ev.preventDefault();
      if (!S.isISO(ew.value)) { showMsg('Enter a valid date.'); return; }
      st.examWeeks = PC.addExamWeek(st.examWeeks, ew.value, { buffer: ewBuf.checked });
      commit('Exam week added (Monday to Sunday). Projected dates updated.');
    } }, [field('Any day in the exam week', ew), field('Add 7 buffer days after', ewBuf), el('button', { type: 'submit', text: 'Add exam week' }),
      el('button', { type: 'button', text: 'Add holiday week', onclick: function () {
        if (!S.isISO(ew.value)) { showMsg('Enter a valid date.'); return; }
        st.holidayWeeks = PC.addHolidayWeek(st.holidayWeeks, ew.value);
        commit('Holiday week added (Monday to Sunday, ' + PC.holidayHours(st) + ' h). Projected dates updated.');
      } }),
      el('button', { type: 'button', text: 'Add current week (one click)', onclick: function () { addExamWeekAt(today, ewBuf.checked); } })]);
    var holList = st.holidayWeeks.length ? table(['Holiday week (Mon-Sun)', 'Hours', ''], st.holidayWeeks.map(function (w) {
      return [w.start + ' to ' + S.addDays(w.start, 6) + (PC.weekIsExam(st, w.start) ? ' (also an exam week: drills only)' : ''), String(PC.holidayHours(st)), el('button', { type: 'button', text: 'Remove', onclick: function () {
        st.holidayWeeks = PC.removeHolidayWeek(st.holidayWeeks, w.start);
        commit('Holiday week removed.');
      } })];
    })) : empty('No holiday weeks yet.');
    // My goals: switch off a goal you do not need. Chapters whose goal tags are all off leave the plan; the dates move.
    var goalBox = el('div', { className: 'row goals' }, PC.GOAL_IDS.map(function (g) {
      return el('label', { className: 'check' }, [el('input', { type: 'checkbox', checked: PC.goalsOn(st)[g], 'aria-label': 'Goal ' + PC.GOAL_NAME[g], onchange: function (ev) {
        if (!ev.target.checked && PC.GOAL_IDS.filter(function (x) { return x !== g && PC.goalsOn(st)[x]; }).length === 0) { showMsg('Keep at least one goal switched on.'); render(); return; }
        st.goals[g] = ev.target.checked;
        commit('Goals updated. Hours and dates now follow your goals.');
      } }), ' ' + PC.GOAL_NAME[g]]);
    }));
    var viewBox = el('div', { className: 'row goals' }, NAV.reduce(function (a, g) { return a.concat(g.items); }, []).filter(function (it) { return it[0] !== 'dashboard' && it[0] !== 'settings'; }).map(function (it) {
      return el('label', { className: 'check' }, [el('input', { type: 'checkbox', checked: !isHidden(it[0]), 'aria-label': 'Show ' + it[1] + ' in the menu', onchange: function (ev) {
        var list = (st.hiddenViews || []).filter(function (x) { return x !== it[0]; });
        if (!ev.target.checked) list.push(it[0]);
        st.hiddenViews = list;
        commit('Menu updated. A hidden page still opens from its address, and its data stays.');
      } }), ' ' + it[1]]);
    }));
    var examList = st.examWeeks.length ? table(['Week (Mon-Sun)', 'Buffer', ''], st.examWeeks.map(function (w) {
      return [w.start + ' to ' + S.addDays(w.start, 6), w.buffer ? '+7 days' : 'no', el('button', { type: 'button', text: 'Remove', onclick: function () {
        st.examWeeks = PC.removeExamWeek(st.examWeeks, w.start);
        commit('Exam week removed.');
      } })];
    })) : empty('No exam weeks yet.');
    var scopeSel = select([{ value: 'essential', text: 'Essential' }, { value: 'core', text: 'Standard' }, { value: 'all', text: 'All' }], st.scope);
    scopeSel.onchange = function () { st.scope = scopeSel.value; commit('Plan size saved.'); };
    var startH = el('input', { type: 'number', min: 1, max: 80, step: 0.5, value: st.startHours });
    startH.onchange = function () { st.startHours = startH.value === '' ? '' : Math.max(1, Math.min(80, num(startH.value, 1))); commit('Ramp-up start saved.'); };
    var rosen = select([{ value: '8', text: '8th (the app\'s data)' }, { value: '7', text: '7th' }, { value: 'unknown', text: 'Not sure' }], st.rosenEdition);
    rosen.onchange = function () { st.rosenEdition = rosen.value; commit('Rosen edition saved.'); };

    return [el('h2', { text: 'Settings' }), general, splitNote, capNote, projNote,
      el('h3', { text: 'My goals' }),
      el('p', { className: 'muted', text: 'Switch off a goal you do not need. A chapter is left out when all of its goal tags are off (a chapter shared with a goal that is still on stays). Hours and dates update. Fixed dates tied to a switched-off goal (GATE exam and registration, or Prosperity, QuantFest and the HFT postings) are hidden. Nothing is deleted: switch the goal on again and everything returns.' }), goalBox,
      el('h3', { text: 'Pages in the menu' }),
      el('p', { className: 'muted', text: 'Untick a page you do not use to hide it from the menu. Dashboard and Settings always stay. Your data is not touched.' }), viewBox,
      el('div', { className: 'row' }, [field('Main GATE attempt', gateSel)]), gateNote,
      el('h3', { text: 'Exam weeks and holiday weeks' }), examList, examForm,
      el('h3', { text: 'Holiday weeks' }),
      el('p', { className: 'muted', text: 'A holiday week (Monday to Sunday) uses the "Hours per holiday week" figure above instead of your term hours, so the plan, the weekly targets and the Dashboard chart use more time in it. Several are allowed. An exam week stays drills only.' }), holList,
      el('div', { className: 'row' }, [field('Rosen edition', rosen), field('Plan size', scopeSel), field('Ramp-up: start lower than your weekly hours (optional)', startH)]),
      el('h3', { text: 'Exam and busy periods' }),
      el('p', { className: 'muted', text: 'Days inside these periods are not counted as study days. Blocks after them move later; deadlines do not. No exam weeks are set by default: add the real dates when your timetable is out.' }),
      st.busyPeriods.length ? table(['Start', 'End', 'Label', ''], st.busyPeriods.map(function (p) {
        return [p.start, p.end, [String(p.label || ''), p.estimate ? [' ', flag('ESTIMATE')] : ''], el('button', { type: 'button', text: 'Remove', onclick: function () {
          st.busyPeriods = st.busyPeriods.filter(function (x) { return x !== p; });
          commit('Busy period removed.');
        } })];
      })) : empty('None yet.'),
      busyForm,
      installSection(),
      el('h3', { text: 'Backup' }),
      el('p', { className: 'muted', text: 'Data lives only in this browser (localStorage). Export a backup every week.' }),
      state.archived && state.archived.entries.length ? el('p', { className: 'muted', text: state.archived.entries.length + ' entries from removed books and blocks archived (kept in your export)' }) : '',
      store.hasRecovery() ? el('div', { className: 'alert' }, [el('b', { text: 'Recovery copy. ' }), 'Saved data that could not be read was kept as text (' + store.recoveryCopies().length + ' copy' + (store.recoveryCopies().length === 1 ? '' : ' copies') + ', newest ' + String(store.recoveryCopies()[0].at || '').slice(0, 10) + '). Your next save does not touch it. ',
        el('button', { type: 'button', text: 'Download recovery copy', onclick: function () { if (!store.downloadRecovery(today)) showMsg('No recovery copy found.'); } }), ' ',
        el('button', { type: 'button', className: 'small', text: 'Delete recovery copy', onclick: function () {
          if (!root.confirm('Delete the recovery copy? It cannot be brought back.')) return;
          store.deleteRecovery(); commit('Recovery copy deleted.');
        } })]) : '',
      el('div', { className: 'row' }, [
        el('button', { type: 'button', text: 'Export JSON', onclick: function () { store.exportFile(state, today); } }),
        field('Import JSON', file),
        el('button', { type: 'button', text: 'Reset all data', onclick: function () {
          if (!root.confirm('Erase all planner data in this browser? Export first if unsure.')) return;
          state = store.reset();
          showMsg('All data reset.');
          render();
        } })
      ])];
  }

  // ---------- targets, risks, reports ----------

  var targetWeek = 0, targetMonth = 0, reportMonth = 0;

  function monthOf(today, off) {
    var y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)) - 1 + off;
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    return y + '-' + ('0' + (m + 1)).slice(-2);
  }

  function navRow(prev, label, next, prevDisabled) {
    return el('div', { className: 'row' }, [el('button', { type: 'button', className: 'small', text: 'Previous', disabled: !!prevDisabled, onclick: prev }),
      el('b', { className: 'mono', text: label }), el('button', { type: 'button', className: 'small', text: 'Next', onclick: next })]);
  }

  function viewTargets(today) {
    var minWeek = Math.round(S.diffDays(S.weekStart(PC.planStartOf(state, today)), S.weekStart(today)) / 7);
    if (targetWeek < minWeek) targetWeek = minWeek; // never page to weeks before the plan start
    var mon = S.addDays(S.weekStart(today), 7 * targetWeek), wt = PC.weeklyTargets(state, mon, today), wr = PC.weeklyReport(state, mon, today);
    var out = [el('div', { className: 'pagehead' }, [el('h2', { text: 'Targets' }), el('p', { className: 'muted', text: 'Weekly goals, sized from your own pace' })]),
      navRow(function () { if (targetWeek > minWeek) { targetWeek--; render(); } }, 'Week of ' + mon, function () { targetWeek++; render(); }, targetWeek <= minWeek)];

    var rings = wt.beforeStart || wt.exam ? [] : weekRings(wt, wr, 12);
    var ringBody = wt.beforeStart ? el('p', { className: 'muted', text: 'The plan starts ' + PC.planStartOf(state, today) + '. This week is not graded.' })
      : wt.exam ? el('p', { className: 'muted', text: 'Exam week: rest and revise lightly. No study target.' })
      : rings.length ? el('div', { className: 'rings' }, rings) : el('p', { className: 'muted', text: 'No open items to target. Enter missing totals in the Syllabus.' });
    var loadNote = wt.beforeStart ? '' : !wt.load.ramp ? 'Your weekly hours: ' + wt.load.cap + ' h.' : wt.load.held ? (wt.load.reasons.length ? 'Ramp-up held: ' + wt.load.reasons.join('; ') + '.' : 'Ramp-up held until two passing weeks in a row (' + wt.load.streak + ' so far).') : 'Ramp-up x' + wt.load.factor + ' of ' + wt.load.base + ' h, toward your ' + wt.load.cap + ' h.';
    out.push(el('div', { className: 'hero' }, [
      card('', [el('h4', { text: 'This week: ' + wt.status }), ringBody, wt.exam || wt.beforeStart ? '' : el('p', { className: 'mini muted', text: 'Hours goal ' + wt.hours + ' h: Maths ' + wt.laneHours.M + ' h, Programming ' + wt.laneHours.P + ' h. ' }), loadNote ? why(loadNote) : '']),
      card('', [el('h4', { text: 'Hours against target, last 8 weeks' }), weekBars(today, 8).length ? el('div', { className: 'chartwrap', style: 'border:0;padding:0;margin:0' }, CH.bars(weekBars(today, 8))) : el('p', { className: 'muted', text: 'Log a session to see weekly hours.' })])
    ]));

    // Table: unit targets, then the exit tests next to them with their own tick.
    var rows = wt.targets.map(function (t) {
      var s = targetShape(t);
      return [chip(t.status), [targetLine(t), why('Rate: ' + (t.estimate ? 'a plan estimate until you log more sessions of this kind' : 'your own logged pace') + '.' + (s.chapters ? ' Chapters are shown as pages (' + s.ppu + ' pages per chapter assumed).' : ''))], s.done + ' ' + s.unit, s.goal + ' ' + s.unit];
    }).concat(wt.tests.map(function (t) {
      return [chip(t.done ? 'done' : 'open'), plain(t.text), [t.byScore ? 'Passed by your score of ' + t.score + '% (needs ' + t.min + '%). ' : '', tick(t.key, 'Passed: ' + plain(t.text)), t.byScore ? ' tick by hand to override ' : ' tick when passed ', el('button', { type: 'button', className: 'small', text: 'Log a score', onclick: function (ev) { openLog(ev.currentTarget, { mode: 'test', blockId: t.blockId }); } })], 'tick'];
    }));
    out.push(wt.beforeStart ? empty('Before the plan starts: nothing to do or grade this week.') : rows.length ? table(['Status', 'Target', 'Done', 'Goal'], rows, null, true) : empty(wt.exam ? 'Exam week: no unit targets.' : 'No open items to target.'));
    weekPlanSection(today, mon, wt).forEach(function (n) { out.push(n); });
    out.push(revisionBox(today));
    out.push(el('p', { className: 'muted' }, ['Month goals and year goals are on the ', el('a', { href: '#milestones', text: 'Milestones' }), ' page. Log what you did with the Log session button.']));
    out.push(aboutGoal(el('p', { text: 'Weekly targets tick themselves from your study log; a test ticks itself when you log a score at or above its pass mark (Log session, Test score), or you can tick it by hand. The weekly hours are the ones you set in Settings (with an optional ramp-up that rises 10% after two good weeks). Weeks are graded only after the plan starts: the current week is "in progress" for its first days, and only finished weeks can be "behind".' })));
    return out;
  }

  var msMonth = 0;
  var MS_NOTE = {
    'Codeforces rating': 'Current value is the average of your last 10 contests (Log a score, above).',
    'CSES solved': 'Current value is the total CSES problems you have logged as solved.',
    '18.01SC final exam': 'Current value is your latest logged score for the Calculus III + Probability II exit test (Log session, Test score).',
    'Ross ch 1-4 self-test problems': 'Current value is your latest logged score for the Probability I exit test (Log session, Test score).'
  };
  function nearestPeriod(today) {
    if (today <= '2027-08-31') return D.milestones[0].period;
    if (today <= '2028-08-31') return 'End Y2 (Aug 2028)';
    if (today <= '2029-08-31') return 'End Y3 (Aug 2029)';
    return 'Y4 (2030)';
  }
  function yearRow(m, today) {
    var cur = PC.milestoneCurrent(state, today, m.metric), info = PC.milestoneLevels(m, cur);
    var mst = PC.milestoneStatus(state, today, m, state.milestones[msKey(m)] || ''), status;
    if (mst.numeric) {
      // Worked out from your scores (not set, min, ambitious, exceptional). Choosing a level yourself overrides it; "Automatic" hands it back.
      var base = ['not set', 'min', 'ambitious', 'exceptional'], cur0 = state.milestones[msKey(m)] || '';
      var opts = [{ value: '', text: 'Automatic: ' + mst.auto }].concat(base.map(function (x) { return { value: x, text: x === 'not set' ? 'Set to: not set' : 'Set to: ' + x }; }));
      if (cur0 && base.indexOf(cur0) < 0) opts.push({ value: cur0, text: 'Set to: ' + cur0 });
      status = select(opts, cur0, { 'aria-label': 'Status: ' + m.metric + ', ' + periodName(m.period), onchange: function (ev) {
        if (ev.target.value === '') delete state.milestones[msKey(m)]; else state.milestones[msKey(m)] = ev.target.value;
        commit();
      } });
    } else status = select(MS_STATUS, state.milestones[msKey(m)] || 'not set', { 'aria-label': 'Status: ' + m.metric + ', ' + periodName(m.period), onchange: function (ev) {
      if (ev.target.value === 'not set') delete state.milestones[msKey(m)]; else state.milestones[msKey(m)] = ev.target.value;
      commit();
    } });
    var sub, viz;
    if (m.projects) {
      var ms = A1.projects.milestoneStatus(state, m.projects);
      sub = ms.text;
      viz = el('div', { className: 'mtext' }, [el('div', null, [el('b', { text: 'Minimum: ' }), m.min]), el('a', { href: '#projects', text: 'Open Projects' })]);
      status.value = state.milestones[msKey(m)] || (ms.allDone ? 'hit' : 'not set');
    } else if (info.numeric) {
      sub = cur === null ? 'No value yet' + (/final exam|self-test/.test(m.metric) ? '. Log a test score (Log session, Test score).' : MS_NOTE[m.metric] ? '. Add contests or problems to see it.' : '. Log a score when you have a result.')
        : 'Now ' + cur + (info.next ? '; ' + info.toNext + ' to go for ' + info.next : '; all levels reached') + (mst.override ? ' (status set by you)' : '');
      viz = CH.levelBar(info, { width: 340 });
    } else {
      sub = 'Tick a level in the status box when you get there';
      viz = el('div', { className: 'mtext' }, [['min', 'Minimum'], ['ambitious', 'Ambitious'], ['exceptional', 'Exceptional']].filter(function (k) { return m[k[0]]; }).map(function (k) {
        return el('div', null, [el('b', { text: k[1] + ': ' }), m[k[0]]]);
      }));
    }
    return el('div', { className: 'mrow' }, [
      el('div', { className: 'mname' }, [plain(m.metric), el('span', { className: 'msub', text: sub }), MS_NOTE[m.metric] ? why(MS_NOTE[m.metric]) : '']),
      el('div', { className: 'mviz' }, viz), status]);
  }

  function viewMilestones(today) {
    var near = nearestPeriod(today);
    var planStart = PC.planStartOf(state, today);
    var minMonth = (Number(planStart.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + Number(planStart.slice(5, 7)) - Number(today.slice(5, 7));
    if (msMonth < minMonth) msMonth = minMonth;
    var month = monthOf(today, msMonth), ms = PC.monthlyMilestones(state, month, today);
    var out = [el('div', { className: 'pagehead' }, [el('h2', { text: 'Milestones' }), el('p', { className: 'muted', text: 'Month goals and year goals, each with a minimum, ambitious and exceptional level' })])];

    // Visuals: month rings and the next year-end levels for the metrics the app can read.
    var rings = ms.map(function (m) {
      var f = m.manual ? (m.actual ? 1 : 0) : m.target > 0 ? m.actual / m.target : 1;
      var name = plain(m.text.replace(/ \(lower end of docs\/\d+\)/, '').replace(/^Finish (.+?) and pass its exit test:.*$/, 'Pass the $1 exit test')).replace(/^Contests this month.*/, 'Contests this month');
      return ringBox(f, m.manual ? (m.actual ? 'Done' : 'To do') : Math.round(100 * Math.min(f, 9.99)) + '%', name, m.manual ? '' : m.actual + ' of ' + m.target);
    }).slice(0, 5);
    var numeric = D.milestones.filter(function (m) { return m.period === near && PC.milestoneLevels(m, null).numeric && PC.milestoneCurrent(state, today, m.metric) !== null; });
    var lvl = D.milestones.filter(function (m) { return m.period === near && ['Codeforces rating', 'CSES solved'].indexOf(m.metric) >= 0; }).slice(0, 2);
    out.push(el('div', { className: 'hero' }, [
      card('', [el('h4', { text: 'This month' }), rings.length ? el('div', { className: 'rings month' }, rings) : el('p', { className: 'muted', text: 'No month goal falls in this month yet.' })]),
      card('', [el('h4', { text: periodName(near) + ': where you are' }), lvl.map(function (m) {
        var cur = PC.milestoneCurrent(state, today, m.metric), info = PC.milestoneLevels(m, cur);
        return el('div', { className: 'mrow', style: 'grid-template-columns:minmax(0,1fr)' }, [el('div', { className: 'mname' }, [m.metric, el('span', { className: 'msub', text: cur === null ? 'No value yet' : 'Now ' + cur })]), CH.levelBar(info, { width: 340 })]);
      }), numeric.length ? '' : ''])
    ]));

    scoreSection(today).forEach(function (n) { out.push(n); });
    out.push(el('h3', { text: 'Monthly milestones' }));
    out.push(navRow(function () { if (msMonth > minMonth) { msMonth--; render(); } }, month, function () { msMonth++; render(); }, msMonth <= minMonth));
    out.push(ms.length ? table(['Status', 'Milestone', 'Actual', 'Target'], ms.map(function (m) {
      var name = plain(m.text.replace(/ \(lower end of docs\/\d+\)/, ''));
      return [chip(m.status), name, m.manual ? tick(m.key, 'Done: ' + name) : String(m.actual), m.manual ? 'tick' : String(m.target)];
    }), null, true) : empty('No milestone falls in this month.'));

    out.push(el('h3', { text: 'Year milestones' }));
    var periods = [];
    D.milestones.forEach(function (m) { if (periods.indexOf(m.period) < 0) periods.push(m.period); });
    periods.forEach(function (per) {
      out.push(el('details', { open: per === near, className: 'tablebox' }, [el('summary', { text: periodName(per) }),
        D.milestones.filter(function (m) { return m.period === per; }).map(function (m) { return yearRow(m, today); })]));
    });
    out.push(aboutGoal(el('p', { text: 'Each year goal has three levels. Minimum is the level the plan needs to stay on track, ambitious is a stretch, exceptional is the top end. The bar fills toward exceptional and the ticks mark the three levels (min, amb. for ambitious, exc. for exceptional). Numbers (Codeforces, Zetamac, CSES and the two test percentages) come from Log a score, Log session and your study log, and the status follows them unless you pick one; for the rest, set the status yourself.' })));
    return out;
  }

  function viewRisks(today) {
    var rs = mergedRisks(today), p = derived(today).p, rc = PC.riskCounts(riskList(today));
    var out = [el('div', { className: 'pagehead' }, [el('h2', { text: 'Risks' }),
      el('p', { className: 'muted', text: rc.open + ' open' + (rc.high ? ', ' + rc.high + ' high' : '') + '. Tap a row for the numbers behind it.' })])];
    var open = rs.filter(function (r) { return r.severity !== 'info'; }), notes = rs.filter(function (r) { return r.severity === 'info'; });
    out.push(open.length ? el('div', null, open.map(riskRow)) : empty('No risks found.'));
    if (notes.length) { out.push(el('h3', { text: 'Notes (not counted as risks)' })); out.push(el('div', null, notes.map(riskRow))); }
    var fb = PC.gateOn(state.settings) ? PC.fitBoth(state, today, {}) : null;
    function fitTable(rows, year, role) {
      out.push(el('h3', { text: 'Does it fit GATE ' + year + '? (' + role + ')' }));
      out.push(table(['Plan size', 'Fits', 'Margin', 'Best case', 'Worst case'].concat(year === 2029 && gateIds().mainYear === 2029 ? ['Checkpoint'] : []), rows.map(function (r) {
        return [PC.scopeName(r.scope), chip(r.fits ? 'fits' : 'late'), marginLabel(r.marginDays), marginLabel(r.optimistic), marginLabel(r.pessimistic)]
          .concat(year === 2029 && gateIds().mainYear === 2029 ? [r.checkpointTripped ? chipc('Missed', 'high') : marginLabel(r.checkpointMargin)] : []);
      }), null, true));
    }
    if (fb) { fitTable(fb.main, fb.mainYear, 'main attempt'); fitTable(fb.practice, fb.practiceYear, fb.mainYear === 2030 ? 'practice attempt' : 'second attempt'); }
    out.push(why('Plan size Essential means must-do items only, Standard adds stretch items, All adds optional ones. Change it in Settings. Margin is days before the deadline; "late" means after it.'));
    if (p.notices.length) {
      out.push(el('details', { className: 'tablebox' }, [el('summary', { text: 'Assumptions behind the numbers' }),
        el('ul', { className: 'plain' }, p.notices.map(function (n) { return el('li', { text: plain(n) }); }))]));
    }
    out.push(el('p', { className: 'muted', text: 'Found by arithmetic on your hours, units, sleep, retests and exam weeks. A slow chapter lowers your rate and moves the dates; it is not hidden.' }));
    return out;
  }

  // The old Reports page, now the top of the Study log.
  function summarySection(today) {
    var cur = S.weekStart(today), rows = [], i;
    for (i = 0; i < 8; i++) rows.push(PC.weeklyReport(state, S.addDays(cur, -7 * i), today));
    var out = [el('h3', { text: 'Weekly and monthly summary' }),
      el('p', { className: 'muted', text: 'What you did against what the plan asked for.' }), el('h4', { text: 'Weekly, last 8 weeks' })];
    out.push(table(['Week', 'Hours', 'Target', '%', 'H-hours', 'Sleep', 'Fatigue', 'Status'], rows.map(function (r) {
      return [r.week, String(r.hours), r.exam ? 'exam' : String(r.targetHours), r.hoursPct === null ? '' : r.hoursPct + '%', String(r.hHours),
        r.sleep === null ? '' : String(round1(r.sleep)), r.fatigue === null ? '' : String(round1(r.fatigue)), chip(r.status)];
    }), null, true));
    var cw = rows[0], by = {};
    Object.keys(cw.units).forEach(function (id) { var it = itemMeta[id]; if (it) (by[it.book] = by[it.book] || []).push(it.title + ': ' + round1(cw.units[id]) + ' ' + it.unit); });
    out.push(el('h4', { text: 'Units this week by subject' }));
    out.push(Object.keys(by).length ? el('ul', { className: 'clean' }, Object.keys(by).map(function (b) { return el('li', null, [el('b', { text: bookById[b].title + ': ' }), by[b].join('; ')]); })) : empty('No units logged this week. Add item and units in the Study log.'));

    var month = monthOf(today, reportMonth), mr = PC.monthlyReport(state, month, today);
    out.push(el('h4', { text: 'Monthly' }));
    out.push(navRow(function () { reportMonth--; render(); }, month, function () { reportMonth++; render(); }));
    out.push(el('div', { className: 'grid' }, [kpi('Hours', mr.hours, 'h', 'Target ' + mr.targetHours + ' h'), kpi('H-hours', mr.hHours, 'h', 'Weeks counted: ' + mr.weeks.length)]));
    out.push(table(['Milestone', 'Status', 'Actual', 'Target'], mr.milestones.map(function (m) { return [m.text, chip(m.status), m.manual ? (state.ticks[m.key] ? 'ticked' : 'not ticked') : String(m.actual), m.manual ? '' : String(m.target)]; })));

    out.push(el('h4', { text: 'Rate against plan' }));
    var rateRows = [];
    allBooks().forEach(function (b) {
      var r = PC.rateFor(state, b.id, today);
      if (!r.sessions) return;
      var k = PC.RATES[b.id] && PC.RATES[b.id].pagesPerUnit ? PC.RATES[b.id].pagesPerUnit : 1;
      var dates = state.logs.filter(function (l) { return l.itemId && itemMeta[l.itemId] && itemMeta[l.itemId].book === b.id && S.isISO(l.date) && l.date <= today; }).map(function (l) { return l.date; }).sort();
      var trend = dates.filter(function (d, j) { return dates.indexOf(d) === j; }).map(function (d) { return PC.rateFor(state, b.id, d).perHour * k; });
      rateRows.push([b.title, String(round1(r.defaultRate * k)), r.logRate === null ? '' : String(round1(r.logRate * k)), String(round1(r.perHour * k)), String(r.sessions), CH.sparkline(trend, { label: 'Blended rate for ' + b.title })]);
    });
    out.push(rateRows.length ? table(['Book', 'Plan /h', 'Yours /h', 'Blended /h', 'Sessions', 'Trend'], rateRows) : empty('No rates yet. Log pages, problems or lectures with hours and they will show here.'));
    out.push(el('p', { className: 'muted', text: 'Units per hour: pages for page books and Rosen, otherwise the item unit. Blended = your rate takes over from the plan default over 6 sessions per book.' }));
    return out;
  }

  // ---------- chapter tracker ----------

  function setProg(id, patch) {
    var cur = state.progress[id] || { pagesRead: 0, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '' };
    var next = {};
    Object.keys(cur).forEach(function (k) { next[k] = cur[k]; });
    Object.keys(patch).forEach(function (k) { next[k] = patch[k]; });
    state.progress[id] = next;
  }
  function numIn(id, field, aria, value, props, min, max) {
    var p = { type: 'number', min: min === undefined ? 0 : min, step: 'any', value: value === undefined || value === null ? '' : value, 'aria-label': aria + ' ' + id,
      onchange: function (ev) {
        var raw = ev.target.value, v = raw === '' ? '' : Number(raw);
        if (v !== '' && (!isFinite(v) || v < 0 || (max !== undefined && v > max))) { showMsg('Enter a number' + (max !== undefined ? ' from 0 to ' + max : ' of 0 or more') + '.'); render(); return; }
        var patch = {}; patch[field] = v;
        if (field === 'mastery') { state.progress = PC.setMastery(state, id, v); commit(); return; }   // a new score ends a carry-forward
        if (v === '' && (field === 'total' || field === 'pageStart' || field === 'pageEnd')) { var cur = state.progress[id]; if (cur) { delete cur[field]; } if (!cur) return; commit(); return; }
        setProg(id, patch); commit();
      } };
    Object.keys(props || {}).forEach(function (k) { p[k] = props[k]; });
    return el('input', p);
  }
  function dateIn(id, field, aria, value) {
    return el('input', { type: 'date', value: value || '', 'aria-label': aria + ' ' + id, onchange: function (ev) {
      var patch = {}; patch[field] = S.isISO(ev.target.value) ? ev.target.value : ''; setProg(id, patch); commit();
    } });
  }

  // ---------- global Log session dialog ----------

  var UNIT_FIELD = { pages: ['pages', 'Pages read'], chapters: ['pages', 'Pages read'], problems: ['problems', 'Problems solved'], lectures: ['lectures', 'Lectures watched'], exercises: ['exercises', 'Exercises done'] };

  // pre (optional): {itemId, count, hours, exercises} fills a study session; {mode: 'test', blockId} opens the Test score form.
  function openLog(opener, pre) {
    if (document.getElementById('logdlg')) return;
    refreshCustom();
    var today = todayISO(), mon = S.weekStart(today), wt = PC.weeklyTargets(state, mon, today);
    var f = {
      date: el('input', { type: 'date', value: today, required: true }),
      hours: el('input', { type: 'number', min: 0.25, max: 24, step: 0.25, required: true, placeholder: 'e.g. 2' }),
      count: el('input', { type: 'number', min: 0, step: 'any' }),
      exercises: el('input', { type: 'number', min: 0, step: 1 }),
      lane: select([{ value: 'M', text: 'Maths' }, { value: 'P', text: 'Programming' }], 'M'),
      hHours: el('input', { type: 'number', min: 0, max: 24, step: 0.25 }),
      fatigue: select([{ value: '', text: 'Skip' }, '1', '2', '3', '4', '5'], ''),
      sleep: el('input', { type: 'number', min: 0, max: 24, step: 0.5 }),
      notes: el('textarea', { maxlength: 1000 })
    };
    var topicSel = el('select', { id: 'logtopic', 'aria-label': 'Topic' });
    var topicDone = el('input', { type: 'checkbox', id: 'logtopicdone' });
    var thisWeek = wt.targets.map(function (t) { return t.itemId; });
    var groups = [];
    if (thisWeek.length) groups.push(el('optgroup', { label: 'This week\'s targets' }, thisWeek.map(function (id) { return el('option', { value: id, text: PC.itemLabel(id) }); })));
    allBooks().forEach(function (b) {
      groups.push(el('optgroup', { label: PC.laneName(PC.LANE_OF[b.id]) + ': ' + b.title }, allRows().filter(function (i) { return i.book === b.id; }).map(function (i) { return el('option', { value: i.id, text: i.title }); })));
    });
    var itemSel = el('select', { id: 'logitem' }, [el('option', { value: '', text: 'Hours only (no chapter)' })].concat(groups));
    var topicField = el('label', { className: 'wide' }, ['Topic (optional)', topicSel]), topicDoneField = el('label', { className: 'check wide' }, [topicDone, ' Mark this topic done']);
    var countLabel = el('span', { text: 'Pages read' }), exLabel = el('span', { text: 'Exercises done' });
    var countField = el('label', null, [countLabel, f.count]), exField = el('label', null, [exLabel, f.exercises]), laneField = el('label', null, ['Subject', f.lane]);
    var hint = el('p', { className: 'muted wide', style: 'flex:1 1 100%;margin:0' });
    // Test score: an exit test of a block (pass mark from the plan) or a mock. A score at or above the pass mark ticks the exit test.
    f.score = el('input', { type: 'number', min: 0, max: 100, step: 'any', placeholder: 'e.g. 72' });
    f.tnote = el('input', { type: 'text', maxlength: 200 });
    f.mockName = el('input', { type: 'text', maxlength: 80, placeholder: 'e.g. GATE full mock 1' });
    var testSel = el('select', { id: 'logtest', 'aria-label': 'Test' }, blocksNow().filter(function (b) { return typeof b.exitMin === 'number'; }).map(function (b) {
      return el('option', { value: b.id, text: PC.blockName(b.id) + ' exit test (pass at ' + b.exitMin + '%)' });
    }).concat([el('option', { value: 'mock', text: 'Mock or other test (shows in the mock % chart)' })]));
    var modeSel = select([{ value: 'study', text: 'Study session' }, { value: 'test', text: 'Test score' }], 'study', { id: 'logmode', 'aria-label': 'What to log' });
    var hoursLabel = el('label', null, ['Hours studied', f.hours]), studyLabel = el('label', { className: 'wide' }, ['What did you study?', itemSel]);
    var moreBox = el('details', null, [el('summary', { text: 'More (optional)' }), el('div', null, [
      el('label', null, ['H-hours (hard, unaided)', f.hHours]), el('label', null, ['Fatigue 1-5', f.fatigue]), el('label', null, ['Sleep last night (h)', f.sleep]), el('label', { className: 'wide' }, ['Notes', f.notes])])]);
    var testLabel = el('label', { className: 'wide' }, ['Which test?', testSel]), mockLabel = el('label', { className: 'wide' }, ['Name of the test', f.mockName]);
    var scoreLabel = el('label', null, ['Score (%)', f.score]), tnoteLabel = el('label', { className: 'wide' }, ['Note (optional)', f.tnote]);
    var studyEls = [hoursLabel, studyLabel, topicField, topicDoneField, laneField, countField, exField, hint, moreBox], testEls = [testLabel, mockLabel, scoreLabel, tnoteLabel];
    function setMode() {
      var test = modeSel.value === 'test';
      studyEls.forEach(function (n) { n.hidden = test; }); testEls.forEach(function (n) { n.hidden = !test; });
      f.hours.required = !test; f.score.required = test;
      mockLabel.hidden = !test || testSel.value !== 'mock';
      if (!test) sync();
    }
    modeSel.addEventListener('change', setMode); testSel.addEventListener('change', setMode);
    var err = el('p', { className: 'err', role: 'alert', hidden: true });
    function sync() {
      var it = itemMeta[itemSel.value], uf = it ? UNIT_FIELD[it.unit] : null;
      countField.hidden = !uf; exField.hidden = !it || it.unit === 'exercises'; laneField.hidden = !!it;
      if (uf) countLabel.textContent = uf[1];
      var tl = it ? PC.topicList(state, it.id).filter(function (t) { return !t.skip; }) : [];
      topicSel.textContent = '';
      append(topicSel, [el('option', { value: '', text: 'Whole chapter' })].concat(tl.map(function (t) { return el('option', { value: t.id, text: (t.key ? t.key + ' ' : '') + t.title }); })));
      topicField.hidden = !tl.length; topicDoneField.hidden = !tl.length || !topicSel.value;
      hint.textContent = it ? (it.unit === 'chapters' ? 'Pages count toward the chapter; the plan converts them.' : 'Counts toward this item, this week\'s target and its block.') : 'Hours still count toward this week\'s hours target.';
    }
    itemSel.addEventListener('change', sync);
    topicSel.addEventListener('change', function () { topicDoneField.hidden = !topicSel.value; if (!topicSel.value) topicDone.checked = false; });
    var dlg = el('dialog', { className: 'logdlg', id: 'logdlg', 'aria-labelledby': 'logdlg-t' });
    function close() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }
    var form = el('form', { onsubmit: function (ev) {
      ev.preventDefault();
      if (modeSel.value === 'test') {
        var mock = testSel.value === 'mock';
        var tr = PC.addTestScore(state, { date: f.date.value, kind: mock ? 'mock' : 'exit', blockId: mock ? '' : testSel.value, label: f.mockName.value, score: f.score.value, note: f.tnote.value });
        if (!tr.ok) { err.textContent = tr.error; err.hidden = false; return; }
        state = tr.state;
        close();
        commit('Score saved' + (mock ? '.' : tr.passed ? '. The ' + PC.blockName(tr.entry.blockId) + ' exit test is ticked (' + tr.entry.score + '% is at or above ' + PC.exitMinOf(tr.entry.blockId) + '%).' : '. It is below the pass mark of ' + PC.exitMinOf(tr.entry.blockId) + '%, so the exit test stays open.'));
        return;
      }
      var it = itemMeta[itemSel.value], uf = it ? UNIT_FIELD[it.unit] : null;
      var input = { date: f.date.value, itemId: itemSel.value || undefined, lane: f.lane.value, hours: f.hours.value, hHours: f.hHours.value, fatigue: f.fatigue.value, sleep: f.sleep.value, notes: f.notes.value };
      if (topicSel.value) { input.topicId = topicSel.value; input.topicDone = topicDone.checked; }
      if (uf && f.count.value !== '') input[uf[0]] = f.count.value;
      if (it && it.unit !== 'exercises' && f.exercises.value !== '') input.exercises = f.exercises.value;
      var r = PC.logSession(state, input, today);
      if (!r.ok) { err.textContent = r.error; err.hidden = false; return; }
      state = r.state;
      close();
      commit('Session logged' + (r.newlyDone.length ? '. Finished: ' + r.newlyDone.map(PC.blockName).join(', ') + '.' : '.'));
    } }, [
      el('label', { className: 'wide' }, ['What do you want to log?', modeSel]), el('label', null, ['Date', f.date]), hoursLabel,
      studyLabel, topicField, topicDoneField, laneField, countField, exField, hint, moreBox,
      testLabel, mockLabel, scoreLabel, tnoteLabel,
      err,
      el('div', { className: 'actions' }, [el('button', { type: 'button', text: 'Cancel', onclick: close }), el('button', { type: 'submit', className: 'primary', text: 'Save session' })])
    ]);
    append(dlg, [el('h2', { id: 'logdlg-t', text: 'Log session' }), el('p', { className: 'muted', text: 'Updates this week\'s targets, chapter progress and block status. A test score at or above its pass mark ticks the exit test.' }), form]);
    dlg.addEventListener('close', function () { if (dlg.parentNode) dlg.parentNode.removeChild(dlg); if (opener && opener.focus) opener.focus(); });
    dlg.addEventListener('click', function (ev) { if (ev.target === dlg) close(); });
    document.body.appendChild(dlg);
    sync();
    if (pre && pre.mode === 'test') { modeSel.value = 'test'; if (pre.blockId && Array.prototype.some.call(testSel.options, function (o) { return o.value === pre.blockId; })) testSel.value = pre.blockId; }
    else if (pre && pre.itemId && itemMeta[pre.itemId]) {
      itemSel.value = pre.itemId; sync();
      f.hours.value = pre.hours; if (pre.count !== undefined && !countField.hidden) f.count.value = pre.count;
      if (pre.exercises !== '' && pre.exercises !== undefined && !exField.hidden) f.exercises.value = pre.exercises;
    } else if (thisWeek.length) { itemSel.value = thisWeek[0]; sync(); }
    setMode();
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    f.hours.focus();
  }

  // ---------- projects ----------

  var PJ = A1.projects;
  var PRD = D.projects;
  var PSTATUS = { done: 'Done', current: 'In progress', upcoming: 'Not started', overdue: 'Past plan date' };
  function pStatusChip(s) { return chipc(PSTATUS[s] || s, String(s)); }
  function fmtRange(a, b) { return a === b ? String(a) : a + '-' + b; }

  function projectLogForm(today) {
    var f = {
      date: el('input', { type: 'date', value: today, required: true }),
      stage: select(PRD.stages.map(function (s) { return { value: s.id, text: s.name }; }), PJ.project(state, today).stages.filter(function (r) { return r.status === 'current'; }).map(function (r) { return r.id; })[0] || 'S0'),
      hours: el('input', { type: 'number', min: 0.25, max: 24, step: 0.25, required: true }),
      note: el('input', { type: 'text', maxlength: 200 })
    };
    f.stage.setAttribute('aria-label', 'Stage');
    return el('form', { className: 'row', onsubmit: function (ev) {
      ev.preventDefault();
      var r = PJ.addLog(state, { date: f.date.value, stage: f.stage.value, hours: f.hours.value, note: f.note.value });
      if (!r.ok) { showMsg(r.error); return; }
      state.projects = r.projects;
      commit('Project hours saved. This is not counted as study time.');
    } }, [field('Date', f.date), field('Stage', f.stage), field('Hours', f.hours), field('Note', f.note), el('button', { type: 'submit', className: 'primary', text: 'Add project hours' })]);
  }

  // Stage 1 reading: the learncpp chapters 9-18 the order book needs. Hours count toward the Stage 1 budget; lessons marked Stretch are the author's
  // judgment from the lesson titles and are left out of the hours (and listed here so you can overrule it by reading them).
  function readingBox(rd) {
    var rows = rd.rows.filter(function (x) { return !x.optional; }).map(function (x) {
      return [x.title, x.needed + ' of ' + x.lessons, x.hours + ' h', x.stretch ? x.stretch + ' (' + x.stretchHours + ' h)' : ''];
    });
    var stretch = [];
    D.projects.learnItems.forEach(function (id) {
      var meta = BK.byId[id];
      (meta.topics || []).forEach(function (t) { if (t.judgment) stretch.push(el('li', null, [el('b', { text: t.key + ' ' + t.title + ': ' }), t.judgment])); });
    });
    return el('details', { className: 'tablebox' }, [el('summary', { 'data-key': 'pj-reading', text: 'Reading: learncpp chapters 9-18, ' + rd.remaining + ' h left of ' + rd.hours + ' h' }),
      el('p', { className: 'muted', text: 'Reading is part of Stage 1, on top of the building hours. It is counted by lessons you finish in the Syllabus (about 50 minutes a lesson, your own pace once you log). ' + rd.needed + ' of ' + rd.lessons + ' lessons are in the budget.' }),
      table(['Chapter', 'Lessons in budget', 'Hours', 'Marked stretch'], rows, null, true),
      el('p', { className: 'muted', text: rd.stretchLessons + ' lessons are marked Stretch (' + rd.stretchHours + ' h) and the optional constexpr chapter F is left out (' + rd.optionalLessons + ' lessons, ' + rd.optionalHours + ' h). The Stretch marks are my judgment from the lesson titles, not learncpp\'s. Read any of them and the chapter progress counts it.' }),
      el('details', { className: 'tablebox' }, [el('summary', { text: 'Lessons marked Stretch, and why (' + stretch.length + ')' }), el('ul', { className: 'plain' }, stretch)])]);
  }

  function stageCard(r, today, firstOpen) {
    var s = r.stage, id = s.id;
    var late = r.lateDays > 0 && !r.done;
    var box = el('button', { type: 'button', className: r.done ? '' : 'primary', text: r.done ? 'Reopen' : 'Done', 'aria-label': (r.done ? 'Reopen ' : 'Mark done: ') + s.name, onclick: function () {
      state.projects = PJ.setStageDone(state, id, !r.done, today);
      commit(r.done ? s.name + ' reopened.' : s.name + ' marked done.');
    } });
    var list = el('ul', { className: 'checklist' }, r.items.map(function (i) {
      return el('li', null, el('label', { className: 'check' }, [
        el('input', { type: 'checkbox', checked: i.ticked, onchange: function (ev) { state.projects = PJ.tickItem(state, id, i.key, ev.target.checked); commit(); } }), ' ', i.text]));
    }));
    var proj = r.done ? 'Done ' + r.done : 'Projected end ' + r.projected.likely.end + (late ? ' (' + r.lateDays + ' days after plan)' : '');
    function notes(title, arr) { return el('div', null, [el('h5', { text: title }), el('ul', { className: 'plain' }, arr.map(function (t) { return el('li', { text: t }); }))]); }
    return el('section', { className: 'card pstage ' + r.status + (late ? ' late' : '') }, [
      el('div', { className: 'phead' }, [el('h4', { text: s.name }), pStatusChip(r.status), box]),
      el('p', { className: 'muted mini' }, [s.when + '. Plan ' + s.start + ' to ' + s.end + '. ', proj + '.']),
      el('p', { className: 'pdeliver', text: s.deliverable }),
      el('p', { className: 'mini' }, [el('b', { text: r.logged + ' h logged' }), ' of ' + fmtRange(r.hoursMin, r.hoursMax) + ' h planned' + (r.reading ? ' for building, plus ' + r.reading.hours + ' h of reading (below)' : '') + '. ' + r.itemsDone + ' of ' + r.itemsTotal + ' items ticked.']),
      r.reading ? readingBox(r.reading) : '',
      list,
      el('details', { className: 'tablebox' }, [el('summary', { 'data-key': 'pj-' + id, text: 'Learn, interview, measure, mistakes' }), el('div', { className: 'pnotes' }, [
        notes('What to learn', s.learn), notes('Interview questions it prepares for', s.interview), notes('How to measure results', s.measure), notes('Mistakes to avoid', s.mistakes)])])
    ]);
  }

  function viewProjects(today) {
    var p = PJ.project(state, today), prog = p.progress, h = PJ.hft(state, today, p);
    var out = [el('div', { className: 'pagehead' }, [el('h2', { text: 'Projects' }),
      el('p', { className: 'muted', text: PRD.title + ': one staged project, tracked on its own. It is not part of the study lanes, syllabus, targets or study log.' })])];

    // Visuals first: overall progress, hours against budget, stage timeline.
    var pct = Math.round(prog.frac * 100);
    var first = PRD.stages[0].start, last = PRD.stages[PRD.stages.length - 1].end;
    var from = S.addDays(today < first ? today : first, -14), to = S.addDays(last > today ? last : today, 21);
    var budget = CH.budget(p.stages.map(function (r) { return { label: r.stage.short, used: r.used, min: r.budgetMin, max: r.budgetMax }; }), { width: chartW(0.5), label: 'Project hours used against budget' });
    out.push(el('div', { className: 'hero' }, [
      card('', [el('h4', { text: 'Overall progress' }),
        el('div', { className: 'rings' }, ringBox(prog.frac, pct + '%', 'Project', prog.stagesDone + ' of ' + PRD.stages.length + ' stages done')),
        el('p', { className: 'mini', text: prog.itemsDone + ' of ' + prog.itemsTotal + ' checklist items ticked. ' + prog.hoursLogged + ' h logged' + (prog.reading ? ' (plus ' + prog.reading.done + ' h of reading done)' : '') + ' of about ' + prog.hoursPlannedMin + '-' + prog.hoursPlannedMax + ' h, learncpp reading included.' })]),
      card('', [el('h4', { text: 'Hours used against budget' }), el('div', { className: 'chartwrap' }, budget),
        el('p', { className: 'legend', text: 'Outline = planned range, tick = lower end, filled bar = hours you logged.' })])
    ]));
    var rows = p.stages.map(function (r) {
      return { label: r.stage.short, full: r.stage.name, start: r.stage.start, end: r.stage.end, cls: (r.lateDays > 0 && !r.done ? 'late' : r.done ? 'done' : 'p') };
    });
    var flags = h ? [{ date: h.deadline.date, label: 'HFT28 applications' }] : [];
    var marks = [{ date: today, label: 'Today' }];
    out.push(el('div', { className: 'chartwrap' }, CH.gantt(rows, { from: from, to: to, width: chartW(1), flags: flags, marks: marks, rowH: 18, groupH: 0, label: 'Project stages' })));
    out.push(el('p', { className: 'legend' }, ['Bars are the planned windows. Red = projected to end after its window. Green = done. ',
      'Stage 0 and Stage 1 share one window: Stage 0 is a small first step inside it.']));

    // HFT28 link.
    if (h) {
      var cls = h.late ? ' bad' : ' good';
      out.push(el('div', { className: 'alert' + cls }, [chipc(h.done ? 'Done' : h.late ? 'Late' : 'On plan', h.done ? 'done' : h.late ? (h.pastDeadline ? 'high' : 'medium') : 'ok'),
        ' Internship applications (HFT28, about ' + h.deadline.date + '): Stage 2 is planned to end ' + h.plannedEnd + '. ' +
        (h.done ? 'It is done.' : 'At your project pace it ends ' + h.projectedEnd + ' (' + marginLabel(h.marginDays) + ' before the postings date).') + ' ',
        why('Stage 2 is the replay and benchmark. Finish it before the postings so the repo has real numbers. If it is projected after its planned end, it shows in Risks. ' + PRD.honestNote)]));
    }

    // Pace.
    out.push(el('p', { className: 'muted mini' }, ['Project pace: ' + p.hours.source + '. ', 'Project hours are extra to your study hours and are used only inside a stage window. ', el('a', { href: '#settings', text: 'Change in Settings' }), '.']));

    // Stages.
    out.push(el('h3', { text: 'Stages' }));
    out.push(el('div', { className: 'pstages' }, p.stages.map(function (r) { return stageCard(r, today); })));

    // Optional extensions.
    out.push(el('h3', { text: 'Optional extensions' }));
    out.push(el('div', { className: 'card' }, PRD.extensions.map(function (x) {
      var d = state.projects.ext[x.id];
      return el('div', { className: 'mrow', style: 'grid-template-columns:minmax(0,1fr) auto' }, [
        el('div', { className: 'mname' }, [x.name, el('span', { className: 'msub', text: x.note })]),
        el('label', { className: 'check' }, [el('input', { type: 'checkbox', checked: !!d, 'aria-label': 'Done: ' + x.name, onchange: function (ev) {
          state.projects = PJ.setExtensionDone(state, x.id, ev.target.checked, today); commit(); } }), d ? ' Done ' + d : ' Done'])]);
    })));

    // Log.
    var logs = state.projects.logs.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    out.push(el('h3', { text: 'Project hours log' }));
    out.push(el('p', { className: 'muted', text: 'Separate from the study log. These hours never change your study targets or the GATE check.' }));
    out.push(projectLogForm(today));
    out.push(logs.length ? table(['Date', 'Stage', 'Hours', 'Note', ''], logs.slice(0, 30).map(function (l) {
      var st = PJ.stageById(l.stage);
      return [l.date, st ? st.short : l.stage, String(l.hours), l.note, el('button', { type: 'button', className: 'small', text: 'Delete', 'aria-label': 'Delete project log ' + l.date, onclick: function () {
        state.projects = PJ.removeLog(state, l.id); commit('Project log deleted.'); } })];
    }), null, true) : empty('No project hours logged yet.'));
    if (logs.length > 30) out.push(el('p', { className: 'muted mini', text: 'Showing the latest 30 of ' + logs.length + '. All are kept and exported.' }));

    // About.
    out.push(el('section', { className: 'about' }, [el('h3', { text: 'About this project' }),
      el('p', { text: 'Build a C++ order book, replay free real market data through it, measure it honestly, then add features, a baseline-to-gradient-boosting model and a backtester, and write up what you found. It is built in six stages so each one ships something you can show.' }),
      el('p', { text: PRD.honestNote }),
      el('p', { text: 'It does not claim a profitable trading strategy. Free sample data is for learning and for showing method, not for proving returns.' }),
      el('h4', { text: 'Mistakes to avoid' }),
      el('ul', { className: 'plain' }, PRD.mistakes.map(function (m) { return el('li', null, [el('b', { text: m.tag }), ' (' + m.stages.map(function (id) { return PJ.stageById(id).short; }).join(', ') + ')']); })),
      el('h4', { text: 'Data and tools (all free)' }),
      el('ul', { className: 'plain' }, PRD.sources.map(function (x) { return el('li', null, [x.url ? link(x.name, x.url) : x.name, ' (' + x.cost + '). ' + x.note + '.']); })),
      el('p', null, [el('a', { href: '#timeline', text: 'Timeline' }), ' | ', el('a', { href: '#risks', text: 'Risks' }), ' | ', el('a', { href: '#settings', text: 'Settings' })])]));
    return out;
  }

  // ---------- navigation ----------

  var NAV = [
    { group: 'Overview', items: [['dashboard', 'Dashboard'], ['targets', 'Targets'], ['milestones', 'Milestones'], ['risks', 'Risks']] },
    { group: 'Plan', items: [['timeline', 'Timeline'], ['projects', 'Projects'], ['syllabus', 'Syllabus'], ['deadlines', 'Deadlines']] },
    { group: 'Record', items: [['log', 'Study log'], ['problems', 'Mistakes'], ['review', 'Review']] },
    { group: 'App', items: [['settings', 'Settings']] }
  ];
  var TABS = ['dashboard', 'targets', 'risks'];
  // Navigation entries the user switched off in Settings. Dashboard and Settings are always shown. The page itself still opens from its address.
  function isHidden(id) { return id !== 'dashboard' && id !== 'settings' && (state.settings.hiddenViews || []).indexOf(id) >= 0; }
  var sheetOpen = false;

  function navLink(id, label, route, cls, badge) {
    return el('a', { href: '#' + id, className: cls, 'aria-current': id === route ? 'page' : false }, [CH.icon(id), label, badge ? el('span', { className: 'badge', text: String(badge), title: badge + ' high-severity risk(s)', 'aria-label': badge + ' high-severity risk(s)' }) : '']);
  }
  function buildNav(route) {
    var high = 0;
    try { high = PC.riskCounts(riskList(todayISO())).high; } catch (e) { high = 0; }
    var rail = document.getElementById('rail'), tab = document.getElementById('tabbar'), sheet = document.getElementById('sheet');
    rail.textContent = ''; tab.textContent = ''; sheet.textContent = '';
    append(rail, el('div', { className: 'brand' }, [el('span', { className: 'mark' }), el('span', null, ['ARTEMIS1', el('small', { text: 'Study and quant-prep cockpit' })])]));
    append(rail, el('button', { type: 'button', className: 'logbtn primary', onclick: function (ev) { openLog(ev.currentTarget); } }, [CH.icon('plus'), 'Log session']));
    NAV.forEach(function (g) {
      append(rail, el('div', { className: 'navgroup', text: g.group }));
      var shown = g.items.filter(function (it) { return !isHidden(it[0]) || it[0] === route; });
      if (!shown.length) { rail.removeChild(rail.lastChild); return; }
      shown.forEach(function (it) { append(rail, navLink(it[0], it[1], route, 'nav', it[0] === 'risks' ? high : 0)); });
    });
    var labels = {};
    NAV.forEach(function (g) { g.items.forEach(function (it) { labels[it[0]] = it[1]; }); });
    TABS.slice(0, 2).filter(function (id) { return !isHidden(id); }).forEach(function (id) { append(tab, el('a', { href: '#' + id, 'aria-current': id === route ? 'page' : false }, [CH.icon(id), labels[id]])); });
    append(tab, el('button', { type: 'button', className: 'tablog', 'aria-label': 'Log session', onclick: function (ev) { openLog(ev.currentTarget); } }, [el('span', { className: 'pill' }, CH.icon('plus')), 'Log session']));
    if (!isHidden('risks')) append(tab, el('a', { href: '#risks', 'aria-current': route === 'risks' ? 'page' : false }, [CH.icon('risks'), 'Risks', high ? el('span', { className: 'sr', text: ' (' + high + ' high)' }) : '']));
    append(tab, el('button', { type: 'button', 'aria-expanded': sheetOpen ? 'true' : 'false', 'aria-controls': 'sheet', onclick: function () { sheetOpen = !sheetOpen; buildNav(route); } }, [CH.icon('more'), 'More']));
    sheet.hidden = !sheetOpen;
    Object.keys(labels).filter(function (id) { return TABS.indexOf(id) < 0 && (!isHidden(id) || id === route); }).forEach(function (id) { append(sheet, navLink(id, labels[id], route, '')); });
  }

  // ---------- router ----------

  var VIEWS = {
    dashboard: viewDashboard, timeline: viewTimeline, syllabus: viewSyllabus,
    log: viewLog, problems: viewProblems, deadlines: viewDeadlines,
    projects: viewProjects, review: viewReview, settings: viewSettings, targets: viewTargets, milestones: viewMilestones, risks: viewRisks
  };

  // Visible notice while a recovery copy of unreadable saved data exists (store.js keeps it apart from normal saves).
  function showRecovery() {
    var box = document.getElementById('recovery');
    if (!box) return;
    box.textContent = '';
    var on = store.hasRecovery() && !isDismissed('recovery');
    box.hidden = !on;
    if (!on) return;
    append(box, [el('span', { text: 'Your saved data could not be read. A copy was kept: Settings > Download recovery copy.' }),
      el('a', { href: '#settings', text: 'Open Settings' }), dismissBtn('recovery')]);
  }

  function render() {
    showRecovery();
    var route = (root.location.hash || '').slice(1);
    if (ALIAS[route]) { root.location.replace('#' + ALIAS[route]); return; }   // Planner, Reports and Metrics moved into other pages
    refreshCustom();
    if (!VIEWS[route]) route = 'dashboard';
    var y = route === lastRoute ? root.scrollY : 0;
    lastRoute = route;
    var main = document.getElementById('main');
    // Keep expanded sections open across a redraw on the same page (a tick would otherwise collapse its table).
    var openKeys = {};
    if (route === prevRoute) Array.prototype.forEach.call(main.querySelectorAll('details[open] > summary'), function (sm) { openKeys[sm.getAttribute('data-key') || sm.textContent] = true; });
    prevRoute = route;
    main.textContent = '';
    cache = {};
    try {
      var view = el('div', { className: 'view' });
      append(view, VIEWS[route](todayISO()));
      main.appendChild(view);
      // Re-open what was open. Lazy sections build their body when opened, which can add more sections, so repeat until nothing new appears.
      for (var pass = 0, more = true; more && pass < 6; pass++) {
        more = false;
        Array.prototype.forEach.call(view.querySelectorAll('details > summary'), function (sm) {
          if (sm._seen) return;
          sm._seen = true; more = true;
          var d = sm.parentNode;
          if (openKeys[sm.getAttribute('data-key') || sm.textContent]) { d.open = true; if (d._build) d._build(); }
        });
      }
    } catch (err) {
      main.textContent = '';
      append(main, el('div', { className: 'state error' }, [CH.icon('alert'),
        el('b', { text: 'This view could not be drawn.' }), el('p', { text: String(err && err.message || err) }),
        el('p', { className: 'muted', text: 'Your data is untouched. Export a backup in Settings, then reload.' }),
        el('a', { href: '#settings', text: 'Open Settings' })]));
    }
    buildNav(route);
    root.scrollTo(0, y);
    if (pendingFocus) {
      var want = pendingFocus; pendingFocus = '';
      Array.prototype.some.call(main.querySelectorAll('[data-focus]'), function (n) { if (n.getAttribute('data-focus') === want) { n.focus({ preventScroll: true }); return true; } return false; });
    }
  }

  root.addEventListener('hashchange', function () { showMsg(''); sheetOpen = false; render(); document.getElementById('main').focus(); });
  // Charts size to the screen: redraw when the width crosses a layout breakpoint.
  var lastBand = '';
  root.addEventListener('resize', function () {
    var w = root.innerWidth, band = w < 600 ? 's' : w < 900 ? 'm' : 'l';
    if (band !== lastBand && lastBand !== '') render();
    lastBand = band;
  });
  lastBand = root.innerWidth < 600 ? 's' : root.innerWidth < 900 ? 'm' : 'l';
  if (store.lastError) showMsg(store.lastError);
  render();
})(window);
