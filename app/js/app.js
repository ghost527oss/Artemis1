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
  var L = A1.logic;
  var PRD0 = A1.data.projects;

  var state = store.load();
  var ALIAS = { planner: 'targets', reports: 'log', metrics: 'milestones', problems: 'dashboard', review: 'checkin' };   // pages folded into others or removed: old links still work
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
  // ---------- shared UI: (i) popover, menus, dialogs, toast, tabs ----------

  var live = null;   // the one open popover or menu: {node, btn}
  function closePop(back) {
    if (!live) return;
    var l = live; live = null;
    if (l.node.parentNode) l.node.parentNode.removeChild(l.node);
    l.btn.setAttribute('aria-expanded', 'false');
    if (back && l.btn.isConnected && l.btn.focus) l.btn.focus();
  }
  function placePop(node, btn) {
    var r = btn.getBoundingClientRect(), vw = root.innerWidth, vh = root.innerHeight, w = node.offsetWidth, h = node.offsetHeight;
    var left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, vw - w - 8));
    var top = r.bottom + 6;
    if (top + h > vh - 8 && r.top - h - 6 > 8) top = r.top - h - 6;
    node.style.left = left + 'px'; node.style.top = Math.max(8, top) + 'px';
  }
  function showPop(btn, node) {
    closePop();
    node.style.position = 'fixed'; node.style.visibility = 'hidden';
    (btn.closest('dialog') || document.body).appendChild(node);
    placePop(node, btn);
    node.style.visibility = '';
    live = { node: node, btn: btn };
    btn.setAttribute('aria-expanded', 'true');
  }
  // (i) button: opens a small popover with the explanation. Closes on Escape, on a click outside, or on a second press.
  // content: text, a node, or a function that returns either (built each time it opens).
  function popover(content, label) {
    var btn = el('button', { type: 'button', className: 'ibtn', 'aria-label': label || 'More information', 'aria-expanded': 'false', text: 'i' });
    btn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (live && live.btn === btn) { closePop(true); return; }
      var c = typeof content === 'function' ? content() : content;
      showPop(btn, el('div', { className: 'pop', role: 'note' }, typeof c === 'string' ? el('p', { text: c }) : c));
    });
    return btn;
  }
  function why(kids) { return popover(kids); }
  // Small menu under a button: items [{label, fn}].
  function openMenu(btn, title, items) {
    if (live && live.btn === btn) { closePop(true); return; }
    var node = el('div', { className: 'menu', role: 'menu' }, [title ? el('div', { className: 'mh', text: title }) : ''].concat(items.map(function (it) {
      return el('button', { type: 'button', role: 'menuitem', text: it.label, onclick: function () { closePop(true); it.fn(); } });
    })));
    showPop(btn, node);
    var first = node.querySelector('button'); if (first) first.focus();
  }
  root.document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && live) { ev.preventDefault(); ev.stopPropagation(); closePop(true); }
  }, true);
  root.document.addEventListener('click', function (ev) {
    if (live && !live.node.contains(ev.target) && !live.btn.contains(ev.target)) closePop();
  });
  root.addEventListener('resize', function () { closePop(); });
  root.addEventListener('scroll', function (ev) { if (live && !live.node.contains(ev.target)) closePop(); }, true);

  // A modal popup. build(body, api) fills it; api.rebuild() redraws it after a change; api.close() closes it.
  function openModal(title, build, opts) {
    var o = opts || {}, id = 'dlg-' + uid(), opener = o.opener || document.activeElement;
    closePop();
    Array.prototype.forEach.call(document.querySelectorAll('dialog.dlg'), function (d) { if (d.close) d.close(); });
    var dlg = el('dialog', { className: 'dlg ' + (o.cls || ''), 'aria-labelledby': id });
    if (o.id) dlg.id = o.id;
    var body = el('div', { className: 'dbody' });
    function close() { if (dlg.close) dlg.close(); else { dlg.removeAttribute('open'); dlg.dispatchEvent(new Event('close')); } }
    append(dlg, [el('div', { className: 'dhead' }, [el('h2', { id: id, text: title }), el('button', { type: 'button', className: 'roundbtn plain', 'aria-label': 'Close', onclick: close }, CH.icon('close'))]), body]);
    dlg.addEventListener('close', function () {
      closePop();
      if (dlg.parentNode) dlg.parentNode.removeChild(dlg);
      if (o.onclose) o.onclose();
      if (opener && opener.isConnected && opener.focus) opener.focus();
    });
    dlg.addEventListener('click', function (ev) { if (ev.target === dlg) close(); });
    document.body.appendChild(dlg);
    var api = { dlg: dlg, body: body, close: close, rebuild: function () { body.textContent = ''; build(body, api); } };
    api.rebuild();
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    return api;
  }

  var toastNode = null, toastTimer = 0;
  function clearToast() {
    if (toastTimer) { root.clearTimeout(toastTimer); toastTimer = 0; }
    if (toastNode && toastNode.parentNode) toastNode.parentNode.removeChild(toastNode);
    toastNode = null;
  }
  // A short message at the bottom, with optional buttons: actions [{label, fn}].
  function toast(text, actions, ms) {
    clearToast();
    toastNode = el('div', { className: 'toast', role: 'status' }, [el('span', { text: text })].concat((actions || []).map(function (a) {
      return el('button', { type: 'button', text: a.label, onclick: function () { clearToast(); a.fn(); } });
    })));
    document.body.appendChild(toastNode);
    toastTimer = root.setTimeout(clearToast, ms || 9000);
  }

  // Pill-shaped segmented control. kind 'tab' for page tabs, 'radio' for a choice. options: [{value, text}].
  function seg(options, value, onpick, label, kind) {
    var radio = kind === 'radio';
    return el('div', { className: 'seg', role: radio ? 'radiogroup' : 'tablist', 'aria-label': label }, options.map(function (o) {
      var on = o.value === value, p = { type: 'button', role: radio ? 'radio' : 'tab', text: o.text, onclick: function () { if (o.value !== value) onpick(o.value); } };
      p[radio ? 'aria-checked' : 'aria-selected'] = on ? 'true' : 'false';
      return el('button', p);
    }));
  }
  function pagehead(title, sub, extra) {
    return el('div', { className: 'pagehead' }, [el('div', { className: 'titlerow' }, [el('h2', { text: title }), extra || '']), sub ? el('p', { className: 'sub', text: sub }) : '']);
  }
  function cardOf(title, kids, cls, tip) {
    return el('div', { className: 'card ' + (cls || '') }, [el('div', { className: 'cardhead' }, [el('h4', { text: title }), tip || '']), kids]);
  }
  function iconBadge(name) { return el('span', { className: 'rbadge' }, CH.icon(name)); }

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
  // A stored number shown as text; a missing one (undefined, null, '') shows blank, never the word undefined.
  function blankNum(v) { return v === undefined || v === null || v === '' ? '' : String(v); }
  function blankOr(v) { return v === null || v === undefined ? '' : String(round1(v)); }

  // ---------- plain wording and shared pieces ----------

  // Internal ids (M5, P13, scope core, docs/06) become plain names in anything shown on screen.
  function plain(text) { return PC.plainNames(text); }
  function marginLabel(d) { return L.marginWords(d); }
  function chipc(text, cls) { return el('span', { className: 'chip ' + cls, text: text }); }
  var STATUS_TEXT = { overdue: 'Past plan date', current: 'In progress', upcoming: 'Not started', done: 'Done', skipped: 'Skipped (goals)' };
  function statusChip(st) { return chipc(STATUS_TEXT[st] || st, String(st).toLowerCase().replace(/[^a-z]+/g, '-')); }
  function shortTitle(t) { return String(t).replace(/\s*\(.*$/, '').replace(/\s+registration$/i, ''); }
  function periodName(p) { return String(p).replace(/^End Y(\d)/, 'End of year $1').replace(/^Y(\d)/, 'Year $1'); }

  // Width in px for a chart that fills `share` of the page content, so text stays readable on phones.
  function chartW(share) {
    var w = root.innerWidth || 1024, avail = Math.min(928, w - 32);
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
  // Hours ring, then up to `max` subject rings (the biggest targets first). Tests are task chips on Targets, not rings.
  function weekRings(wt, wr, max) {
    var boxes = [];
    if (!wt.exam && !wt.beforeStart && wt.hours > 0) {
      var hp = wr.hours / wt.hours;
      boxes.push(ringBox(hp, Math.round(100 * Math.min(hp, 9.99)) + '%', 'Hours', round1(wr.hours) + ' of ' + wt.hours + ' h'));
    }
    wt.targets.slice(0, Math.max(0, max || 3)).forEach(function (t) {
      var s = targetShape(t), f = t.units > 0 ? t.done / t.units : 0;
      boxes.push(ringBox(f, Math.round(100 * Math.min(f, 9.99)) + '%', shortItem(t.itemId), s.done + ' of ' + s.goal + ' ' + s.unit));
    });
    return boxes;
  }

  function mergedRisks(today) {
    var c = derived(today);
    if (!c.mr) c.mr = PC.mergeRisks(riskList(today));
    return c.mr;
  }
  function riskMargin(r) { return r.marginDays === null || r.marginDays === undefined ? '' : marginLabel(r.marginDays); }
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
    if (PC.exitTestPending(state, blockId, done, current)) out.push(chipc('Test not done', 'pending'));
    return out;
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
  // risks() is the slowest calculation (it searches for the hours that would fix each late date). The result is kept between redraws
  // while the saved data and the date are unchanged, so a redraw that changes nothing the risks read does not repeat it.
  var riskMemo = { sig: '', today: '', list: null };
  function riskList(today) {
    var c = derived(today);
    if (!c.r) {
      var sig = JSON.stringify(state);
      if (riskMemo.list && riskMemo.sig === sig && riskMemo.today === today) c.r = riskMemo.list;
      else { c.r = PC.risks(state, today).concat(A1.projects.risks(state, today)); riskMemo = { sig: sig, today: today, list: c.r }; }
    }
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
    return round1(sp.total) + ' h = about ' + lanes + ' h for study + ' + drills + ' h drills + ' + review + ' h review';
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
  function addExamWeekAt(iso, buffer) {
    state.settings.examWeeks = PC.addExamWeek(state.settings.examWeeks, iso, { buffer: !!buffer });
    commit('Exam week added (Monday to Sunday' + (buffer ? ', plus 7 buffer days' : '') + '). Projections updated.');
  }
  // The what-if figure and the chips that follow it. Typing a weekly hours number re-runs the plan without saving; "Use this" saves it.
  function chipFacts(g, p) {
    var rows = [['Hours per week used', g.hoursUsed + ' h'], ['Work left', g.workLeft + ' h'], ['Deadline', g.date], ['Best case', marginLabel(g.best)], ['Worst case', marginLabel(g.worst)]];
    var kids = [el('dl', null, rows.map(function (r) { return [el('dt', { text: r[0] }), el('dd', { text: r[1] })]; }))];
    if (p && p.hours.usingPlan && PC.hoursSetting(state.settings) === null) kids.push(el('p', { className: 'muted', text: 'A reference pace until you set your hours.' }));
    return kids;
  }
  function statusBox(today, opts) {
    var o = opts || {}, p = derived(today).p, base = L.gateChips(state, today, null, { projection: p });
    var box = el('div', { className: 'statusbox' }), row = el('div', { className: 'schips' }), res = el('span', { className: 'res', 'aria-live': 'polite' });
    function draw(chips) {
      row.textContent = '';
      if (!chips.length) {
        var a = PC.statusAnchor(state, today, p), txt = a.kind === 'hft' ? 'HFT postings \u00b7 ' + (a.daysLeft >= 0 ? 'in ' + days(a.daysLeft) : days(a.daysLeft) + ' ago') : 'Plan ends ' + a.date;
        append(row, el('span', { className: 'sc' }, txt));
        return;
      }
      chips.forEach(function (g) {
        append(row, el('span', { className: 'sc ' + g.tone }, [g.text, popover(function () { return chipFacts(g, p); }, 'Numbers behind GATE ' + g.year)]));
      });
    }
    draw(base);
    box.appendChild(row);
    if (L.gateChips(state, today, null, { projection: p }).length || PC.gateOn(state.settings)) {
      var inp = el('input', { type: 'number', min: 1, max: 80, step: 0.5, inputmode: 'decimal', 'aria-label': 'Hours per week to try', placeholder: String(round1(p.hours.likely)) });
      var use = el('button', { type: 'button', className: 'small primary', text: 'Use this', hidden: true });
      var timer = 0, cur = null;
      use.addEventListener('click', function () {
        if (cur === null) return;
        state.settings.capacity.college = cur;
        commit('Saved ' + cur + ' h per week');
      });
      inp.addEventListener('input', function () {
        if (timer) root.clearTimeout(timer);
        timer = root.setTimeout(function () {
          timer = 0;
          cur = L.parseHours(inp.value);
          if (cur === null) { draw(base); res.textContent = inp.value === '' ? '' : 'Enter 1 to 80'; use.hidden = true; return; }
          draw(L.gateChips(state, today, cur));
          res.textContent = 'Not saved';
          use.hidden = cur === PC.hoursSetting(state.settings);
        }, 120);
      });
      append(box, el('div', { className: 'whatif' }, [el('label', { className: 'check' }, ['What if I study', inp, 'h/week']), res, use]));
    }
    return box;
  }

  function setupCard(today, sp) {
    var steps = sp.steps, byId = {};
    steps.forEach(function (s) { byId[s.id] = s; });
    function tickMark(on) { return el('span', { className: 'tickc' + (on ? ' on' : ''), 'aria-hidden': 'true' }, on ? CH.icon('check') : ''); }
    var hin = el('input', { type: 'number', min: 1, max: 80, step: 0.5, inputmode: 'decimal', 'aria-label': 'Hours per week', placeholder: 'e.g. 15' });
    var li = [];
    li.push(el('li', null, [tickMark(byId.hours.done), el('span', { text: byId.hours.text }), byId.hours.done ? '' : [hin, el('button', { type: 'button', className: 'small primary', text: 'Save', onclick: function () {
      var n = L.parseHours(hin.value);
      if (n === null) { showMsg('Enter hours per week from 1 to 80.'); return; }
      state.settings.capacity.college = n; commit('Saved ' + n + ' h per week');
    } })]]));
    li.push(el('li', null, [tickMark(byId.exams.done), el('span', { text: byId.exams.text }), byId.exams.done ? '' : [el('button', { type: 'button', className: 'small', text: 'Add current week', onclick: function () { addExamWeekAt(today, false); } }),
      el('a', { href: '#settings', text: 'Settings', onclick: function () { settingsTab = 'weeks'; } })]]));
    li.push(el('li', null, [tickMark(byId.goals.done), el('span', { text: byId.goals.text }), byId.goals.done ? '' : [el('button', { type: 'button', className: 'small', text: 'Keep all', onclick: function () { state.settings.setup.goals = true; commit(); } }),
      el('a', { href: '#settings', text: 'Choose', onclick: function () { settingsTab = 'plan'; state.settings.setup.goals = true; store.save(state); } })]]));
    return el('div', { className: 'card setup span2' }, [el('div', { className: 'cardhead' }, [el('h4', { text: 'Set up' }),
      el('button', { type: 'button', className: 'roundbtn plain', 'aria-label': 'Hide set up', onclick: function () { state.settings.setup.dismissed = true; commit(); } }, CH.icon('close'))]), el('ul', null, li)]);
  }

  function trendCircle(sr, today) {
    var t = L.trend(sr.points), txt = t.pct !== null ? (t.diff > 0 ? '+' : '') + t.pct + '%' : (t.diff > 0 ? '+' : '') + t.diff;
    var btn = el('button', { type: 'button', className: 'trend', 'aria-label': sr.name + ': ' + txt + (t.notImproving ? ', not improving' : '') + '. Open', onclick: function (ev) { openTrend(sr, ev.currentTarget); } }, [
      el('span', { className: 'tcirc ' + t.dir }, [txt, t.notImproving ? el('span', { className: 'chip medium tflag', text: 'not improving' }) : '']),
      el('span', { className: 'tname', text: sr.name })]);
    return btn;
  }
  function openTrend(sr, opener) {
    openModal(sr.name, function (body, api) {
      var cur = L.scoreSeries(state).filter(function (x) { return x.key === sr.key; })[0] || sr, pts = cur.points;
      if (pts.length < 2) { append(body, empty('Add a second score to see the line.')); }
      else append(body, [el('div', { className: 'chartwrap' }, CH.line(pts, { label: sr.name }))]);
      var t = L.trend(pts);
      if (t) append(body, el('p', { className: 'muted', text: 'First ' + t.first + ', latest ' + t.last + ' (' + (t.diff > 0 ? '+' : '') + t.diff + (t.pct !== null ? ', ' + (t.pct > 0 ? '+' : '') + t.pct + '%' : '') + ')' + (t.notImproving ? '. Last 4 entries: no gain.' : '') }));
      append(body, table(['Date', 'Value', 'Note', ''], pts.slice().reverse().map(function (p) {
        return [p.date, String(p.value), String(p.note || ''), el('button', { type: 'button', className: 'small danger', text: 'Delete', onclick: function () {
          if (!root.confirm('Delete this entry?')) return;
          if (p.source === 'test') state.testScores = state.testScores.filter(function (x) { return x.id !== p.id; });
          else state.metrics = state.metrics.filter(function (x) { return x !== p.ref && x.id !== p.id; });
          commit('Entry deleted');
          if (L.scoreSeries(state).filter(function (x) { return x.key === sr.key; })[0].points.length) api.rebuild(); else api.close();
        } })];
      }), null, true));
    }, { opener: opener });
  }

  // The Home page: where you are now. Setup card, status chips, this week, hours, score trends, risk line, next deadline, tiles.
  function viewDashboard(today) {
    var c = derived(today), p = c.p, mon = S.weekStart(today), wt = PC.weeklyTargets(state, mon, today), wr = PC.weeklyReport(state, mon, today);
    var out = [pagehead('Home', 'Where you are now')], cards = [];
    var sp = L.setupSteps(state, today, p);
    if (sp.show) cards.push(setupCard(today, sp));
    cards.push(el('div', { className: 'card span2' }, [el('div', { className: 'cardhead' }, [el('h4', { text: 'Status' }), popover('Each chip is one GATE attempt. Tap (i) on a chip for the numbers behind it. The field below tries other weekly hours without saving.', 'About the status chips')]), statusBox(today)]));

    var weekBody;
    if (wt.beforeStart) weekBody = el('p', { className: 'muted', text: 'Starts ' + PC.planStartOf(state, today) });
    else if (wt.exam) weekBody = el('p', { className: 'muted', text: 'Exam week. Rest and revise.' });
    else {
      var rings = weekRings(wt, wr, 4);
      weekBody = rings.length ? el('a', { className: 'cardlink', href: '#targets', 'aria-label': 'This week. Open Targets' }, el('div', { className: 'rings big' }, rings)) : el('p', { className: 'muted', text: 'Add chapter totals in the Syllabus.' });
    }
    cards.push(cardOf('This week', weekBody));
    var weeks = L.weekBars(state, today, 8);
    cards.push(cardOf('Hours, last 8 weeks', weeks.length ? el('div', null, CH.bars(weeks, { onPick: function (w, b) { openWeekHours(w.mon, b); } })) : el('p', { className: 'muted', text: 'Log a session to see hours.' }),
      '', popover('The dashed line is your target. A bar above the line is extra time. Tap a bar to edit or add sessions for that week.', 'About the hours chart')));

    var series = L.scoreSeries(state).filter(function (x) { return x.points.length >= 2; });
    cards.push(el('div', { className: 'card span2' }, [el('div', { className: 'cardhead' }, [el('h4', { text: 'Score trends' }), popover('Change from your first entry to the latest. "Not improving" means the last 4 entries show no gain.', 'About score trends')]),
      series.length ? el('div', { className: 'trends' }, series.map(function (sr) { return trendCircle(sr, today); }))
        : el('div', { className: 'oneline' }, [el('span', { className: 't', text: 'Log a score to see trends' }), el('a', { className: 'chip tint', href: '#milestones', text: 'Log a score' })])]));

    var rs = mergedRisks(today), open = rs.filter(function (r) { return r.severity !== 'info'; }), top = open[0];
    var riskBody;
    if (!top) riskBody = el('p', { className: 'muted', text: 'No risks' });
    else {
      var bits = [plain(top.title)];
      if (top.marginDays !== null && top.marginDays !== undefined) bits.push(riskMargin(top));
      if (top.short) bits.push(top.short + (top.marginDays < 0 && /h\/week|drop/.test(top.short) ? ' would fix it' : ''));
      riskBody = el('a', { className: 'cardlink', href: '#risks', 'aria-label': open.length + ' risks. Open Risks' }, [el('div', { className: 'bigline' }, el('b', { text: open.length + (open.length === 1 ? ' risk' : ' risks') })),
        el('div', { className: 'oneline' }, [chip(top.severity), el('span', { className: 't', title: bits.join(' \u00b7 '), text: bits.join(' \u00b7 ') })])]);
    }
    cards.push(cardOf('Risks', riskBody));

    var up = S.upcomingDeadlines(deadlines(), today)[0], rem = L.reminders(state, today, p).filter(function (r) { return r.daysLeft >= 0 && r.daysLeft <= 30; });
    cards.push(cardOf('Next deadline', el('div', { className: 'nextdl' }, [up ? el('a', { href: '#deadlines', text: shortTitle(up.title) + ' \u00b7 ' + up.date + ' \u00b7 ' + days(up.daysLeft) }) : el('span', { className: 'muted', text: 'None coming up' })]
      .concat(rem.map(function (r) { return el('span', { className: 'chip tint' }, ['Checkpoint in ' + days(r.daysLeft), popover(plain(r.why), 'About this checkpoint')]); })))));

    var ac = L.achievements(state, today);
    cards.push(el('div', { className: 'card span2' }, [el('div', { className: 'cardhead' }, el('h4', { text: 'Achieved' })), el('div', { className: 'tiles' }, [
      tile(ac.hours, 'Hours this month'), tile(ac.chapters, 'Chapters done'), tile(ac.cses, 'CSES solved'), tile(ac.tests, 'Tests passed')])]));
    out.push(el('div', { className: 'cards' }, cards));
    return out;
  }
  function tile(v, label) { return el('div', { className: 'tile' }, [el('b', { text: String(v) }), el('span', { text: label })]); }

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
  // ---------- Risks ----------

  function riskLine(r) {
    var m = r.marginDays === null || r.marginDays === undefined ? '' : riskMargin(r);
    return el('button', { type: 'button', className: 'rline', 'aria-label': plain(r.title) + (m ? ', ' + m : '') + (r.short ? ', ' + r.short : '') + '. Open details', onclick: function (ev) { openRisk(r, ev.currentTarget); } }, [
      chip(r.severity), el('span', { className: 'rt', title: plain(r.title), text: plain(r.title) }), el('span', { className: 'rm', text: m }), el('span', { className: 'rf', text: r.short || '' })]);
  }
  // The numbers behind one risk, short and in label-value form.
  function openRisk(r, opener) {
    openModal(plain(r.title), function (body) {
      var rows = [['How serious', r.severity]];
      if (r.marginDays !== null && r.marginDays !== undefined) rows.push([r.marginDays < 0 ? 'Days late' : 'Days to spare', riskMargin(r).replace(/ (late|to spare)$/, '')]);
      if (r.short) rows.push(['Fix', r.short]);
      if (r.hoursNeeded) rows.push(['Hours needed', r.hoursNeeded + ' h/week']);
      if (r.dropCount) rows.push(['Or drop', r.dropCount + ' extra ' + (r.dropCount === 1 ? 'chapter' : 'chapters')]);
      if (r.blockIds) rows.push(['Parts', r.blockIds.map(PC.blockName).join(', ')]);
      append(body, el('dl', { className: 'facts' }, rows.map(function (x) { return [el('dt', { text: x[0] }), el('dd', { text: x[1] })]; })));
      append(body, [el('p', null, [el('b', { text: 'Why: ' }), plain(r.evidence)]), r.fix && !r.short ? el('p', null, [el('b', { text: 'Fix: ' }), plain(r.fix)]) : '']);
      if (r.fix && r.short) append(body, el('p', { className: 'muted', text: plain(r.fix) }));
      if (r.href) append(body, el('p', null, el('a', { href: r.href, text: 'Open Targets' })));
    }, { opener: opener });
  }
  function viewRisks(today) {
    var rs = mergedRisks(today), p = derived(today).p;
    var out = [pagehead('Risks'), el('div', { className: 'cards' }, el('div', { className: 'card span2' }, [el('div', { className: 'cardhead' }, el('h4', { text: 'What if' })), statusBox(today)]))];
    var open = rs.filter(function (r) { return r.severity !== 'info'; }), notes = rs.filter(function (r) { return r.severity === 'info'; });
    out.push(open.length ? el('div', { className: 'card' }, open.map(riskLine)) : empty('No risks'));
    if (notes.length) out.push(el('h3', { text: 'Notes' }), el('div', { className: 'card' }, notes.map(riskLine)));
    var fb = PC.gateOn(state.settings) ? PC.fitBoth(state, today, {}) : null;
    function fitTable(rows, year, role) {
      var cp = year === 2029 && gateIds().mainYear === 2029;
      out.push(el('h3', null, ['GATE ' + year + ' \u00b7 ' + role + ' ', popover('Days to spare or days late for each choice of "How much to cover". Change it in Settings, Plan.', 'About this table')]));
      out.push(table(['Cover', 'Fits', 'Days', 'Best case', 'Worst case'].concat(cp ? ['Checkpoint'] : []), rows.map(function (r) {
        return [PC.scopeName(r.scope), chip(r.fits ? 'fits' : 'late'), marginLabel(r.marginDays), marginLabel(r.optimistic), marginLabel(r.pessimistic)].concat(cp ? [r.checkpointTripped ? chipc('Missed', 'high') : marginLabel(r.checkpointMargin)] : []);
      }), null, true));
    }
    if (fb) { fitTable(fb.main, fb.mainYear, 'main'); fitTable(fb.practice, fb.practiceYear, 'practice'); }
    if (p.notices.length) {
      out.push(el('details', { className: 'tablebox' }, [el('summary', { text: 'Assumptions' }), el('ul', { className: 'plain' }, p.notices.map(function (n) { return el('li', { text: plain(n) }); }))]));
    }
    return out;
  }

  // ---------- Timeline ----------

  function setDeadline(d, k, v) {
    if (d.seeded) { var o = state.deadlines[d.id] = state.deadlines[d.id] || {}; o[k] = v; }
    else state.customDeadlines.forEach(function (c) { if (c.id === d.id) c[k] = v; });
    commit();
  }
  // The popup behind a flag: date, notes, links and the status selector from the Deadlines page.
  function openDeadline(id, opener) {
    openModal('Deadline', function (body, api) {
      var d = deadlines().filter(function (x) { return x.id === id; })[0];
      if (!d) { append(body, empty('Deadline not found')); return; }
      var left = d.date ? S.diffDays(d.date, todayISO()) : null;
      append(body, [el('h3', { text: shortTitle(d.title) }),
        el('dl', { className: 'facts' }, [el('dt', { text: 'Date' }), el('dd', { text: d.date || 'weekly' }), el('dt', { text: 'Left' }), el('dd', { text: left === null ? '' : left < 0 ? 'passed' : days(left) })]),
        d.note ? el('p', { className: 'muted', text: d.note }) : '',
        d.links.length ? el('p', null, d.links.map(function (l, i) { return [i ? ', ' : '', link(l.label, l.url)]; })) : '',
        el('div', { className: 'row' }, [field('Status', select(DL_STATUS, d.status, { 'aria-label': 'Status ' + d.id, onchange: function (ev) { setDeadline(d, 'status', ev.target.value); api.rebuild(); } })),
          field('Notes', el('input', { type: 'text', value: d.notes, maxlength: 500, 'aria-label': 'Notes ' + d.id, onchange: function (ev) { setDeadline(d, 'notes', ev.target.value); } }), true)])]);
    }, { opener: opener });
  }
  function timelineLegend() {
    return el('ul', { className: 'legendlist' }, [
      el('li', null, [el('span', { className: 'sw' }), 'Maths']), el('li', null, [el('span', { className: 'sw p' }), 'Programming']),
      el('li', null, [el('span', { className: 'sw late' }), 'Red: ends after the exam it feeds']), el('li', { text: 'Flags: fixed deadlines. Tap one to open it.' }), el('li', { text: 'Dashed line: today' })]);
  }
  function viewTimeline(today) {
    var pr = derived(today).p, ids = gateIds(), gate = gateDl(ids.main);
    var out = [pagehead('Timeline', '', popover(timelineLegend, 'Chart key'))];
    var from = S.addDays(today < PC.planStartOf(state, today) ? today : PC.planStartOf(state, today), -7), to = gate ? S.addDays(gate.date, 60) : S.addDays(today, 900);
    var dls = deadlines(), rows = [];
    D.lanes.forEach(function (l) {
      pr.blocks.filter(function (b) { return b.lane === l.id && !b.done && !b.skipped; }).forEach(function (b) {
        var def = blockDef(b.id), post = !!(def && def.post);
        if (post && b.likely.end > to) to = b.likely.end;
        rows.push({ group: PC.laneName(l.id), label: PC.blockName(b.id), full: def ? def.title + (def.conditional ? ' (only if needed)' : '') : '', start: b.likely.start, end: b.likely.end,
          cls: (!post && gate && b.likely.end > gate.date && def && def.dependsDeadline && def.dependsDeadline.indexOf(ids.main) >= 0 ? 'late' : l.id === 'P' ? 'p' : '') + (def && def.conditional ? ' cond' : '') });
      });
    });
    to = S.addDays(to, 21);
    var flags = dls.filter(function (d) { return d.id !== ids.main && d.date; }).map(function (d) { return { id: d.id, date: d.date, label: shortTitle(d.title) }; });
    var marks = gateMarks(today);
    out.push(rows.length ? el('div', { className: 'card' }, el('div', { className: 'chartwrap' }, CH.gantt(rows, { from: from, to: to, width: chartW(1) + 20, flags: flags, marks: marks, rowH: 18, label: 'Expected end dates', onFlag: function (f, node) { openDeadline(f.id, node); } }))) : empty('All parts are done'));
    return out;
  }

  // ---------- Syllabus, Parts tab: the part dates and checklists that used to sit under Timeline ----------

  function partsTab(today) {
    var sched = schedule(today), pr = derived(today).p, mainYear = gateIds().mainYear, dls = deadlines(), out = [];
    D.lanes.forEach(function (l) {
      var list = sched.filter(function (e) { return e.lane === l.id; });
      out.push(el('details', { className: 'tablebox' }, [el('summary', { text: PC.laneName(l.id) + ' parts' }),
        table(['Part', 'Work left', 'Expected', 'Status', 'Score', 'Done'], list.map(function (e) {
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
    out.push(blockChecklist(sched, today));
    var conflicts = PC.conflicts(state, today, { projection: pr });
    out.push(el('details', { className: 'tablebox' }, [el('summary', { text: 'Parts that end after a deadline (' + conflicts.length + ')' }),
      conflicts.length ? table(['Part', 'Expected end', 'Deadline', 'Deadline date', 'Days late'], conflicts.map(function (c) {
        var d = dls.filter(function (x) { return x.id === c.deadlineId; })[0];
        return [PC.blockName(c.blockId), c.projectedEnd, [chipc('Late', 'conflict'), ' ', d ? d.title : c.title], c.deadlineDate, String(c.daysLate)];
      }), null, true) : empty('None: every part ends before its deadline.')]));
    out.push(el('details', { className: 'tablebox' }, [el('summary', { text: 'All deadlines (' + dls.length + ')' }),
      table(['Date', 'Deadline', 'Kind'], dls.map(function (d) { return [d.date || 'recurring', d.title, d.kind]; }), null, true)]));
    out.push(el('details', { className: 'tablebox' }, [el('summary', { text: 'After these parts' }),
      table(['Period', 'Maths', 'Programming', 'Notes'], D.outlineFor(mainYear).map(function (o) { return [o.period, plain(o.laneM), plain(o.laneP), plain(o.notes)]; }), null, true)]));
    return out;
  }

  // ---------- block checklist (a collapsed section in Timeline) ----------

  function blockChecklist(sched, today) {
    var kids = [el('summary', { text: 'Part checklist' })];
    D.lanes.forEach(function (l) {
      kids.push(el('h4', { text: PC.laneName(l.id) + ': ' + l.title }));
      blocksNow().filter(function (b) { return b.lane === l.id; }).forEach(function (b) {
        var items = D.syllabus.filter(function (it) { return D.syllabusBlock(it, state.settings.gateTarget) === b.id; });
        var doneN = items.filter(function (it) { return itemState(it.id).status === 'done'; }).length;
        var e = sched.filter(function (x) { return x.id === b.id; })[0];
        var st = statusOf(e, today);
        kids.push(el('details', { open: st === 'current' || st === 'overdue' }, [
          el('summary', { 'data-key': 'blk-' + b.id, text: b.title + ' (' + doneN + '/' + items.length + ' done, ' + (STATUS_TEXT[st] || st).toLowerCase() + ')' }),
          el('p', { className: 'muted', text: 'Sources: ' + plain(b.sources) + '. Test: ' + plain(b.exitTest) + '.' + (b.note ? ' ' + plain(b.note) : '') }),
          table(['Item', 'Source', 'Guidance', 'Target', 'Status', 'Done on', 'Score /12', 'Decision'], items.map(function (it) {
            var s = itemState(it.id);
            var sel = select(ITEM_STATUS, s.status, { 'aria-label': 'Status ' + it.id, onchange: function (ev) {
              var v = ev.target.value;
              setItem(it.id, { status: v, doneDate: v === 'done' ? (s.doneDate || today) : '' });
              commit();
            } });
            var m = el('input', { type: 'number', min: 0, max: 12, step: 1, value: s.mastery, 'aria-label': 'Score ' + it.id, onchange: function (ev) {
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
    fields.push(field('Score out of 12', numIn(r.id, 'mastery', 'Score', pr.mastery === undefined ? '' : pr.mastery, null, 0, 12)));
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
    return el('details', { className: 'cdetails' }, [el('summary', { 'data-key': 'ced-' + r.id, text: 'Pages, exercises, score, dates, notes' }), el('div', { className: 'ceditor' }, [el('div', { className: 'cform' }, fields), el('div', { className: 'row' }, [mark])])]);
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
    var cur = r.override ? r.override : (r.skip ? 'skip' : r.tag), names = { essential: 'Must-do', stretch: 'Extra', optional: 'Optional', skip: 'Skip (not needed)' };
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
      priority: select([{ value: 'essential', text: 'Must-do' }, { value: 'stretch', text: 'Extra' }, { value: 'optional', text: 'Optional' }], rec ? rec.priority : 'stretch'),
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
      commit((rec ? 'Resource updated: ' : 'Resource added: ') + clean.title + '. It is scheduled after your last chapter in that subject.');
    } }, [field('Title', f.title), field('Unit', f.unit), field('Subject', f.lane), field('Priority', f.priority),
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

      mine.length ? el('ul', { className: 'plain' }, mine) : '', form]);
  }

  function viewSyllabus(today) {
    var pr = derived(today).p, books = PC.syllabusBooks(state, today, { projection: pr }), itemsById = {};
    pr.items.forEach(function (i) { itemsById[i.id] = i; });
    var shown = books.filter(function (b) { return b.counts.needed > 0; }), hidden = books.filter(function (b) { return b.counts.needed === 0; });
    var needed = 0, done = 0;
    shown.forEach(function (b) { needed += b.counts.needed; done += b.counts.done; });
    var out = [pagehead('Syllabus', done + ' of ' + needed + ' chapters done'),
      seg([{ value: 'books', text: 'Books' }, { value: 'parts', text: 'Parts' }], syllabusTab, function (v) { syllabusTab = v; render(); }, 'Syllabus view', 'tab')];
    if (syllabusTab === 'parts') return out.concat(partsTab(today));
    out.push(revisionBox(today), PC.gateOn(state.settings) ? gateSection(today, pr.items) : '');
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
      out.push(el('details', { className: 'notneeded' }, [el('summary', { 'data-key': 'skip-goals', text: 'Not needed: goal off (' + off.length + ')' }),
        
        el('ul', { className: 'plain' }, off.map(function (x) { return el('li', null, [el('b', { text: x.book.title + ', ' + x.row.title + ': ' }), x.row.goalNames.join(', ')]); }))]));
    }
    out.push(customSection(today));
    out.push(el('details', { className: 'tablebox' }, [el('summary', { text: 'How scores work' }),
      el('p', { className: 'muted', text: 'Score out of 12. 10 or more: move on. 8 to 9: move on and revise. Below 8: stay.' }),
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
    var itemSel = el('select', { 'aria-label': 'Chapter studied' }, [el('option', { value: '', text: '(none: hours only)' })].concat(allBooks().map(function (b) {
      return el('optgroup', { label: b.title }, allRows().filter(function (i) { return i.book === b.id; }).map(function (i) { return el('option', { value: i.id, text: i.title }); }));
    })));
    var unitHint = el('span', { className: 'sr' });
    itemSel.onchange = function () {
      var it = itemMeta[itemSel.value];
      unitHint.textContent = it ? 'This item counts in ' + it.unit + '.' : '';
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
      field('Date', f.date), field('Subject', f.lane), field('Topic', f.topic), field('Hours', f.hours),
      field('Hard hours', f.hHours), field('Tried', f.attempted), field('Solved alone', f.solved),
      field('Tiredness 1-5', f.fatigue), field('Sleep h', f.sleep),
      field('Chapter', itemSel, true), unitHint,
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

    return [pagehead('Study log')].concat(summarySection(today), [
      el('h3', null, ['Add an entry ', popover('Hard hours: time on problems you cannot yet solve easily, alone or under test conditions. Total hours are not hard hours.', 'About hard hours')]), form,
      el('h3', { text: 'Weekly totals' }),
      weekRows.length ? table(['Week of', 'Maths h', 'Programming h', 'Other h', 'Total h', 'Hard h', 'Tried', 'Solved', 'Avg tired', 'Avg sleep'], weekRows) : empty('No entries yet.'),
      el('h3', { text: 'Entries' }),
      logs.length ? table(['Date', 'Subject', 'Topic', 'Chapter', 'Amount', 'h', 'Hard h', 'Tried', 'Solved', 'Tired', 'Sleep', 'Notes', ''], logs.map(function (l) {
        var units = ['pages', 'exercises', 'problems', 'lectures', 'chapters'].filter(function (k) { return l[k] !== undefined; }).map(function (k) { return l[k] + ' ' + k; }).join(', ');
        return [String(l.date), l.lane === 'other' ? 'Other' : l.lane ? PC.laneName(l.lane) : '', String(l.topic || ''), l.itemId && itemMeta[l.itemId] ? itemMeta[l.itemId].title : '', units, String(l.hours), blankNum(l.hHours), blankNum(l.attempted),
          blankNum(l.solved), blankNum(l.fatigue), String(l.sleep === undefined ? '' : l.sleep), String(l.notes || ''),
          el('button', { type: 'button', text: 'Delete', onclick: function () {
            if (!root.confirm('Delete this log entry?')) return;
            state.logs = state.logs.filter(function (x) { return x !== l; });
            commit('Entry deleted.');
          } })];
      })) : empty('No entries yet.')]);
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
  // ---------- Check-in ----------

  function viewCheckin(today) {
    var n = L.checkinNumbers(state, today), apps = n.applications;
    var out = [pagehead('Check-in', 'Last 90 days')];
    out.push(el('div', { className: 'card' }, [el('div', { className: 'cardhead' }, el('h4', { text: 'Your numbers' })), el('div', { className: 'tiles' }, [
      tile(n.hours, 'Hours'), tile(n.hardHours, 'Hard hours'), tile(n.cfAverage === null ? '-' : n.cfAverage, 'Codeforces average'), tile(n.zetamacMedian === null ? '-' : round1(n.zetamacMedian), 'Zetamac median')]),
      el('h4', { text: 'Applications' }), el('div', { className: 'tiles' }, L.DL_STATUS.map(function (s) { return tile(apps[s] || 0, s.charAt(0).toUpperCase() + s.slice(1)); }))]));
    var date = el('input', { type: 'date', value: today, required: true }), fields = [['went', 'What went well'], ['focus', 'One focus next quarter'], ['drop', 'What to drop']];
    var inputs = fields.map(function () { return el('textarea', { maxlength: 2000 }); });
    out.push(el('div', { className: 'card' }, [el('div', { className: 'cardhead' }, el('h4', { text: 'New check-in' })), el('form', { onsubmit: function (ev) {
      ev.preventDefault();
      var input = { date: date.value };
      fields.forEach(function (f, i) { input[f[0]] = inputs[i].value; });
      var r = L.addCheckin(state, input, uid());
      if (!r.ok) { showMsg(r.error); return; }
      state = r.state; commit('Check-in saved');
    } }, [field('Date', date)].concat(fields.map(function (f, i) { return field(f[1], inputs[i], true); }), [el('button', { type: 'submit', text: 'Save' })]))]));
    var saved = state.checkins.slice().sort(byDate).reverse();
    out.push(el('h3', { text: 'Saved' }));
    out.push(saved.length ? saved.map(function (c) {
      var rows = [];
      fields.forEach(function (f) { if (c[f[0]]) rows.push([el('dt', { text: f[1] }), el('dd', { text: c[f[0]] })]); });
      Object.keys(c.old || {}).forEach(function (k) { rows.push([el('dt', { text: k }), el('dd', { text: c.old[k] })]); });
      return el('div', { className: 'card' }, [el('div', { className: 'cardhead' }, [el('h4', { text: (c.quarter || 'Check-in') + (c.date ? ' \u00b7 ' + c.date : '') }),
        el('button', { type: 'button', className: 'small danger', text: 'Delete', 'aria-label': 'Delete check-in ' + (c.quarter || c.date), onclick: function () {
          if (!root.confirm('Delete this check-in?')) return;
          state = L.deleteCheckin(state, c.id); commit('Check-in deleted');
        } })]), rows.length ? el('dl', { className: 'facts stack' }, rows) : el('p', { className: 'muted', text: 'Empty' })]);
    }) : empty('No check-ins yet'));
    return out;
  }

  // ---------- look: theme, mode, density ----------

  var PREFS_KEY = 'artemis1.theme', ROUTE_KEY = 'artemis1.lastRoute';
  var prefs = L.prefsFromText((function () { try { return root.localStorage.getItem(PREFS_KEY); } catch (e) { return null; } })());
  function savePrefs() { try { root.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) { /* private mode: the look lasts until the tab closes */ } }
  function applyPrefs() {
    var h = document.documentElement, dark = root.matchMedia && root.matchMedia('(prefers-color-scheme: dark)').matches;
    h.setAttribute('data-theme', prefs.theme);
    h.setAttribute('data-mode', L.resolveMode(prefs.mode, dark));
    h.setAttribute('data-density', prefs.density);
    var meta = document.getElementById('themecolor'), v = root.getComputedStyle(h).getPropertyValue('--paper').trim();
    if (meta && v) meta.setAttribute('content', v);
  }
  if (root.matchMedia) {
    var mq = root.matchMedia('(prefers-color-scheme: dark)');
    var onScheme = function () { if (prefs.mode === 'system') applyPrefs(); };
    if (mq.addEventListener) mq.addEventListener('change', onScheme);
  }
  function setPref(k, v) { prefs[k] = v; savePrefs(); applyPrefs(); if (k === 'density') { state.settings.density = v; store.save(state); } }
  var MODE_LABEL = [{ value: 'system', text: 'System' }, { value: 'light', text: 'Light' }, { value: 'dark', text: 'Dark' }];
  function modeSeg(onpick) { return seg(MODE_LABEL, prefs.mode, function (v) { setPref('mode', v); onpick(); }, 'Light or dark', 'radio'); }
  function openThemePicker(opener) {
    openModal('Theme', function (body, api) {
      var mode = L.resolveMode(prefs.mode, root.matchMedia && root.matchMedia('(prefers-color-scheme: dark)').matches);
      append(body, modeSeg(function () { api.rebuild(); render(); }));
      append(body, el('div', { className: 'themegrid' }, L.THEMES.map(function (t) {
        return el('button', { type: 'button', className: 'tcard', 'aria-pressed': prefs.theme === t.id ? 'true' : 'false', onclick: function () { setPref('theme', t.id); api.rebuild(); render(); } }, [
          el('span', { className: 'tprev', 'data-theme': t.id, 'data-mode': mode, style: 'background:var(--paper)' }, [el('i', { style: 'background:var(--panel)' }), el('i', { style: 'background:var(--accent)' }), el('b', { style: 'background:linear-gradient(135deg,var(--accent),var(--accent2))' })]),
          el('span', { className: 'tn' }, [t.name, el('small', { text: prefs.theme === t.id ? 'In use' : '' })])]);
      })));
      append(body, el('div', { className: 'dactions' }, el('button', { type: 'button', className: 'primary', text: 'Done', onclick: api.close })));
    }, { opener: opener, cls: 'themedlg', id: 'themedlg' });
  }

  // ---------- Settings ----------

  var HIDE_LIST = [['targets', 'Targets'], ['timeline', 'Timeline'], ['syllabus', 'Syllabus'], ['projects', 'Projects'], ['milestones', 'Milestones'], ['risks', 'Risks'], ['deadlines', 'Deadlines'], ['log', 'Study log'], ['checkin', 'Check-in']];
  function srow(label, control, tip, sub) {
    return el('div', { className: 'setrow' }, [el('div', { className: 'lab' }, [label, tip ? [' ', tip] : '', sub ? el('small', { text: sub }) : '']), control]);
  }
  function numRow(label, value, min, max, step, onsave, tip, ph) {
    var inp = el('input', { type: 'number', min: min, max: max, step: step, value: value === '' || value === null || value === undefined ? '' : value, 'aria-label': label, placeholder: ph || '' });
    inp.addEventListener('change', function () { onsave(inp.value, inp); });
    return srow(label, inp, tip);
  }
  function settingsPlan(today) {
    var st = state.settings, cap = st.capacity;
    var rows = [];
    rows.push(numRow('Hours per week', cap.college, 1, 100, 0.5, function (v, inp) {
      if (v === '') { cap.college = ''; commit('Cleared'); return; }
      var n = L.parseHours(v) || (num(v, 0) > 0 && num(v, 0) <= 100 ? num(v, 0) : null);
      if (n === null) { showMsg('Enter hours from 1 to 100.'); inp.value = cap.college; return; }
      cap.college = n; commit('Saved');
    }, popover('Your total study time. It sets every target and date. ' + hoursSplitText(PC.weeklyBase(st)) + '.', 'About hours per week'), 'e.g. 15'));
    rows.push(numRow('Project hours per week', st.projectHours, 1, 40, 0.5, function (v, inp) {
      var n = num(v, null); if (n === null || n < 1 || n > 40) { showMsg('Enter hours from 1 to 40.'); inp.value = st.projectHours; return; }
      st.projectHours = n; commit('Saved');
    }, popover('Extra to your study hours. Used only inside a project stage, so it never changes your study targets.', 'About project hours')));
    var ps = el('input', { type: 'date', value: S.isISO(st.planStart) ? st.planStart : '', 'aria-label': 'Plan start' });
    ps.addEventListener('change', function () { if (ps.value !== '' && !S.isISO(ps.value)) { showMsg('Enter a valid date.'); return; } st.planStart = ps.value; commit('Saved'); });
    rows.push(srow('Plan start', ps, popover('Now: ' + PC.planStartOf(state, today) + (S.isISO(st.planStart) ? ' (set by you).' : ' (automatic: your first session, or today).') + ' Leave blank for automatic.', 'About plan start')));
    var gateSel = select([{ value: '2030', text: '2030' }, { value: '2029', text: '2029' }], String(PC.gateTarget(st)), { 'aria-label': 'Main GATE attempt' });
    gateSel.onchange = function () { st.gateTarget = Number(gateSel.value) === 2029 ? 2029 : 2030; commit('Saved'); };
    rows.push(srow('Main GATE attempt', gateSel, popover(PC.gateTarget(st) === 2030 ? 'GATE 2030 is the main attempt. GATE 2029 is an optional practice try. Switch to 2029 only if a full mock in about Oct 2028 is strong.' : 'GATE 2029 is the main attempt. GATE 2030 is the second try.', 'About the main attempt')));
    var scopeSel = select([{ value: 'essential', text: 'Must-do only' }, { value: 'core', text: 'Must-do + extra' }, { value: 'all', text: 'Everything' }], st.scope, { 'aria-label': 'How much to cover' });
    scopeSel.onchange = function () { st.scope = scopeSel.value; commit('Saved'); };
    rows.push(srow('How much to cover', scopeSel, popover('Must-do only: the chapters marked must-do. Must-do + extra adds the extra ones. Everything adds the optional ones.', 'About how much to cover')));
    var rosen = select([{ value: '8', text: '8th' }, { value: '7', text: '7th' }, { value: 'unknown', text: 'Not sure' }], st.rosenEdition, { 'aria-label': 'Rosen edition' });
    rosen.onchange = function () { st.rosenEdition = rosen.value; commit('Saved'); };
    rows.push(srow('Rosen edition', rosen, popover('The chapters and pages in this app are checked for the 8th edition.', 'About the edition')));
    rows.push(numRow('Start lower (optional)', st.startHours, 1, 80, 0.5, function (v) { st.startHours = v === '' ? '' : Math.max(1, Math.min(80, num(v, 1))); commit('Saved'); },
      popover('Start below your weekly hours and rise 10% after each pair of good weeks.', 'About starting lower')));
    var goals = el('div', { className: 'fieldrow' }, PC.GOAL_IDS.map(function (g) {
      return el('label', { className: 'check' }, [el('input', { type: 'checkbox', className: 'switch', checked: PC.goalsOn(st)[g], 'aria-label': 'Goal ' + PC.GOAL_NAME[g], onchange: function (ev) {
        if (!ev.target.checked && PC.GOAL_IDS.filter(function (x) { return x !== g && PC.goalsOn(st)[x]; }).length === 0) { showMsg('Keep at least one goal on.'); render(); return; }
        st.goals[g] = ev.target.checked; st.setup.goals = true; commit('Saved');
      } }), PC.GOAL_NAME[g]]);
    }));
    rows.push(srow('Goals', goals, popover('A chapter is left out when all its goals are off. Dates tied to a goal that is off are hidden. Nothing is deleted.', 'About goals')));
    rows.push(srow('Decision rules', el('button', { type: 'button', className: 'small', text: 'Open', onclick: function (ev) { openRules(ev.currentTarget); } })));
    return el('div', { className: 'card' }, rows);
  }
  function openRules(opener) {
    openModal('Decision rules', function (body) { append(body, table(['When', 'Do this'], D.decisionRules.map(function (r) { return [r.trigger, plain(r.rule)]; }), null, true)); }, { opener: opener });
  }
  function settingsWeeks(today) {
    var st = state.settings, items = [];
    st.examWeeks.forEach(function (w) { items.push({ kind: 'Exam week', cls: 'medium', start: w.start, end: S.addDays(w.start, 6), extra: w.buffer ? '+7 days' : '', rm: function () { st.examWeeks = PC.removeExamWeek(st.examWeeks, w.start); commit('Removed'); } }); });
    st.holidayWeeks.forEach(function (w) { items.push({ kind: 'Holiday', cls: 'ok', start: w.start, end: S.addDays(w.start, 6), extra: PC.holidayHours(st) + ' h', rm: function () { st.holidayWeeks = PC.removeHolidayWeek(st.holidayWeeks, w.start); commit('Removed'); } }); });
    st.busyPeriods.forEach(function (p) { items.push({ kind: 'Busy', cls: 'low', start: p.start, end: p.end, extra: String(p.label || ''), rm: function () { st.busyPeriods = st.busyPeriods.filter(function (x) { return x !== p; }); commit('Removed'); } }); });
    items.sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : 0; });
    var list = items.length ? table(['Type', 'Dates', 'Note', ''], items.map(function (it) {
      return [chipc(it.kind, it.cls), it.start + ' to ' + it.end, it.extra, el('button', { type: 'button', className: 'small', text: 'Remove', 'aria-label': 'Remove ' + it.kind + ' ' + it.start, onclick: it.rm })];
    }), null, true) : empty('None yet');
    var kind = select([{ value: 'exam', text: 'Exam week' }, { value: 'holiday', text: 'Holiday week' }, { value: 'busy', text: 'Busy period' }], 'exam', { 'aria-label': 'Type' });
    var d1 = el('input', { type: 'date', value: today, required: true }), d2 = el('input', { type: 'date', value: today }), lab = el('input', { type: 'text', maxlength: 100, placeholder: 'e.g. Sem 2 exams' });
    var buf = el('input', { type: 'checkbox' });
    var f2 = field('End', d2), fl = field('Label', lab), fb = el('label', { className: 'check' }, [buf, '+7 buffer days']);
    function sync() { f2.hidden = kind.value !== 'busy'; fl.hidden = kind.value !== 'busy'; fb.hidden = kind.value !== 'exam'; }
    kind.addEventListener('change', sync); sync();
    var form = el('form', { onsubmit: function (ev) {
      ev.preventDefault();
      if (!S.isISO(d1.value)) { showMsg('Enter a valid date.'); return; }
      if (kind.value === 'exam') st.examWeeks = PC.addExamWeek(st.examWeeks, d1.value, { buffer: buf.checked });
      else if (kind.value === 'holiday') st.holidayWeeks = PC.addHolidayWeek(st.holidayWeeks, d1.value);
      else {
        if (!S.isISO(d2.value) || d1.value > d2.value) { showMsg('End must be on or after the start.'); return; }
        st.busyPeriods.push({ start: d1.value, end: d2.value, label: lab.value.trim() });
        st.busyPeriods.sort(function (a, b) { return a.start < b.start ? -1 : 1; });
      }
      commit('Added');
    } }, [field('Type', kind), field('Date', d1), f2, fl, fb, el('button', { type: 'submit', text: 'Add' }), el('button', { type: 'button', text: 'Add current week', onclick: function () { addExamWeekAt(today, buf.checked); } })]);
    return el('div', null, [el('div', { className: 'card' }, [list, form]),
      el('div', { className: 'card' }, numRow('Hours per holiday week', st.capacity.holiday, 0, 100, 1, function (v) { st.capacity.holiday = num(v, st.capacity.holiday); commit('Saved'); },
        popover('Holiday weeks use this figure instead of your weekly hours. Exam weeks are drills only.', 'About holiday hours')))]);
  }
  var WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  function settingsHabits() {
    var st = state.settings;
    return el('div', { className: 'card' }, L.HABITS.map(function (h) {
      var on = st.habits[h.id] || [];
      return srow(h.name, el('div', { className: 'chips wkchips', role: 'group', 'aria-label': h.name + ' days' }, WEEKDAYS.map(function (d, i) {
        var yes = on.indexOf(i) >= 0;
        return el('button', { type: 'button', className: 'chip' + (yes ? ' on' : ''), 'aria-pressed': yes ? 'true' : 'false', text: d, onclick: function () {
          var list = yes ? on.filter(function (x) { return x !== i; }) : on.concat([i]).sort(function (a, b) { return a - b; });
          st.habits[h.id] = list; commit();
        } });
      })), h.id === 'ga' ? popover('Runs only while GATE is on, from the start of the aptitude period until the exam.', 'About the aptitude set') : '');
    }));
  }
  function settingsReminders(today) {
    var list = L.reminders(state, today, derived(today).p);
    return el('div', { className: 'card' }, list.length ? list.map(function (r) {
      return el('div', { className: 'oneline' }, [el('span', { className: 'm', text: r.date }), el('span', { className: 't', text: plain(r.text) }), el('span', { className: 'm', text: r.daysLeft >= 0 ? days(r.daysLeft) : days(r.daysLeft) + ' ago' }), popover(plain(r.why), 'Why: ' + plain(r.text))]);
    }) : empty('No reminders'));
  }
  function settingsLook() {
    var st = state.settings, cur = L.THEMES.filter(function (t) { return t.id === prefs.theme; })[0];
    var rows = [srow('Theme', el('button', { type: 'button', className: 'small', text: cur.name + ' \u00b7 Change', onclick: function (ev) { openThemePicker(ev.currentTarget); } })),
      srow('Light or dark', modeSeg(function () { render(); })),
      srow('Spacing', seg([{ value: 'comfortable', text: 'Comfortable' }, { value: 'compact', text: 'Compact' }], prefs.density, function (v) { setPref('density', v); render(); }, 'Spacing', 'radio'))];
    var menu = el('div', { className: 'fieldrow' }, HIDE_LIST.map(function (it) {
      return el('label', { className: 'check' }, [el('input', { type: 'checkbox', className: 'switch', checked: !isHidden(it[0]), 'aria-label': 'Show ' + it[1] + ' in the menu', onchange: function (ev) {
        var list = (st.hiddenViews || []).filter(function (x) { return x !== it[0]; });
        if (!ev.target.checked) list.push(it[0]);
        st.hiddenViews = list; commit('Saved');
      } }), it[1]]);
    }));
    rows.push(srow('Pages in the menu', menu, popover('Switch a page off to hide it from the menu. It still opens from its address and its data stays.', 'About the menu')));
    return el('div', { className: 'card' }, rows);
  }
  function settingsData(today) {
    var file = el('input', { type: 'file', accept: '.json,application/json', 'aria-label': 'Import file', onchange: function (ev) {
      var fl = ev.target.files && ev.target.files[0];
      if (!fl) return;
      var reader = new FileReader();
      reader.onload = function () {
        var r = store.importText(String(reader.result));
        if (!r.ok) { showMsg(r.error); return; }
        state = r.state; commit('Import complete');
      };
      reader.onerror = function () { showMsg('Could not read the file.'); };
      reader.readAsText(fl);
    } });
    var kids = [installSection(), el('div', { className: 'card' }, [el('div', { className: 'cardhead' }, [el('h4', { text: 'Backup' }), popover('Your data lives only in this browser. Export a backup every week.', 'About backups')])]
      .concat(state.archived && state.archived.entries.length ? [el('p', { className: 'muted', text: state.archived.entries.length + ' archived entries are kept in your export.' })] : [],
        store.hasRecovery() ? [el('div', { className: 'alert' }, [el('b', { text: 'Recovery copy. ' }), 'Unreadable saved data was kept (' + store.recoveryCopies().length + ', newest ' + String(store.recoveryCopies()[0].at || '').slice(0, 10) + '). ',
          el('button', { type: 'button', text: 'Download', onclick: function () { if (!store.downloadRecovery(today)) showMsg('No recovery copy found.'); } }), ' ',
          el('button', { type: 'button', className: 'small', text: 'Delete', onclick: function () {
            if (!root.confirm('Delete the recovery copy? It cannot be brought back.')) return;
            store.deleteRecovery(); commit('Deleted');
          } })])] : [],
        [el('div', { className: 'row' }, [el('button', { type: 'button', text: 'Export JSON', onclick: function () { store.exportFile(state, today); } }), field('Import JSON', file),
          el('button', { type: 'button', className: 'danger', text: 'Reset all data', onclick: function () {
            if (!root.confirm('Erase all planner data in this browser? Export first if unsure.')) return;
            state = store.reset(); showMsg('All data reset.'); render();
          } })])]))];
    return el('div', null, kids);
  }
  // Install and offline state comes from js/pwa.js; the block redraws itself when the browser reports a change.
  function installSection() {
    var P = root.ArtemisPWA || { listeners: [], subscribe: function () {} };
    var box = el('div', { className: 'install' });
    function fill() {
      box.textContent = '';
      var lines = [];
      if (P.installed) lines.push(el('p', null, [el('b', { text: 'Installed' })]));
      if (P.offlineReady) lines.push(el('p', null, [el('b', { text: 'Works offline' })]));
      if (!P.secure) lines.push(el('p', { className: 'muted', text: 'Install needs the https address. This copy still works.' }));
      if (!P.installed && P.ios) lines.push(el('p', { className: 'muted', text: 'iPhone or iPad (Safari): Share, then Add to Home Screen.' }));
      var btns = [];
      if (P.canInstall && !P.installed) btns.push(el('button', { type: 'button', className: 'primary', text: 'Install app', onclick: function () { P.install(); } }));
      if (P.updateReady) btns.push(el('span', { text: 'Update available. ' }), el('button', { type: 'button', className: 'primary', text: 'Update and reload', onclick: function () { P.applyUpdate(); } }));
      append(box, lines);
      if (btns.length) append(box, el('div', { className: 'row' }, btns));
    }
    fill();
    if (P.subscribe) P.subscribe(function () { if (!box.isConnected) return false; fill(); });
    return el('div', { className: 'card' }, [el('div', { className: 'cardhead' }, [el('h4', { text: 'Install as an app' }), popover('Open Artemis1 in its own window or from your home screen. It works offline. Data in the installed app is separate from the file copy and the browser copy: use Export and Import to move it.', 'About installing')]), el('div', { role: 'status' }, box)]);
  }

  function viewSettings(today) {
    var tabs = [{ value: 'plan', text: 'Plan' }, { value: 'weeks', text: 'Weeks' }, { value: 'habits', text: 'Habits' }, { value: 'reminders', text: 'Reminders' }, { value: 'look', text: 'Look' }, { value: 'data', text: 'Data' }];
    if (!tabs.some(function (t) { return t.value === settingsTab; })) settingsTab = 'plan';
    var body = settingsTab === 'plan' ? settingsPlan(today) : settingsTab === 'weeks' ? settingsWeeks(today) : settingsTab === 'habits' ? settingsHabits() : settingsTab === 'reminders' ? settingsReminders(today) : settingsTab === 'look' ? settingsLook() : settingsData(today);
    return [pagehead('Settings'), seg(tabs, settingsTab, function (v) { settingsTab = v; render(); }, 'Settings sections', 'tab'), body];
  }

  // ---------- targets, risks, reports ----------

  var targetMonth = 0, reportMonth = 0, settingsTab = 'plan', syllabusTab = 'books';

  function monthOf(today, off) {
    var y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)) - 1 + off;
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    return y + '-' + ('0' + (m + 1)).slice(-2);
  }

  function navRow(prev, label, next, prevDisabled) {
    return el('div', { className: 'row' }, [el('button', { type: 'button', className: 'small', text: 'Previous', disabled: !!prevDisabled, onclick: prev }),
      el('b', { className: 'mono', text: label }), el('button', { type: 'button', className: 'small', text: 'Next', onclick: next })]);
  }
  // ---------- Targets: the week, day by day ----------

  var targetWeek = 0, addDay = '';
  function shortItem(id) {
    var l = PC.itemLabel(id), m = /^(.+?) (Ch \d+\S*)/.exec(l);
    return m ? m[1] + ' ' + m[2] : l.length > 20 ? l.slice(0, 19) + '...' : l;
  }
  // 'Rosen Ch 1 The Foundations: Logic and Proofs' -> 'Rosen \u00b7 Ch 1 Logic and Proofs'
  function taskLine(t) {
    var l = PC.itemLabel(t.itemId), m = /^(.+?) (Ch \d+\S*)\s*(.*)$/.exec(l);
    if (m) { var title = m[3].split(':').pop().trim(); return m[1] + ' \u00b7 ' + m[2] + (title ? ' ' + title : ''); }
    var i = l.indexOf(' ');
    return i > 0 ? l.slice(0, i) + ' \u00b7 ' + l.slice(i + 1) : l;
  }
  function taskFacts(t) {
    var s = targetShape(t), rows = [['Goal', s.goal + ' ' + s.unit], ['Done', s.done + ' ' + s.unit]];
    if (t.exercises) rows.push(['Exercises', String(t.exercises)]);
    rows.push(['Time', 'about ' + t.hours + ' h']);
    var kids = [el('dl', null, rows.map(function (r) { return [el('dt', { text: r[0] }), el('dd', { text: r[1] })]; }))];
    var pp = /pp\. [\d-]+/.exec(t.text); if (pp) kids.push(el('p', { className: 'muted', text: pp[0] }));
    return kids;
  }
  // Which tasks sit on which day this week, before your changes: study tasks laid over the days, habits on their weekdays, tests on the day the block ends.
  function weekModel(today, mon, wt) {
    var plan = planWeek(wt, mon), seen = [], byKey = {}, natural = {}, busyBy = {}, projEnd = {};
    derived(today).p.blocks.forEach(function (b) { projEnd[b.id] = b.likely.end; });
    var gate = deadlines().filter(function (d) { return d.id === gateIds().main; })[0];
    for (var i = 0; i < 7; i++) {
      var day = S.addDays(mon, i), busy = busyOn(day) || (wt.exam ? { label: 'Exam week' } : null), keys = [];
      if (!busy) D.lanes.forEach(function (l) {
        var slot = plan[l.id][i];
        if (slot) slot.targets.forEach(function (t) { if (seen.indexOf(t.key) < 0) { seen.push(t.key); byKey[t.key] = { kind: 'study', t: t }; keys.push(t.key); } });
      });
      L.habitsOn(state.settings, i).forEach(function (id) {
        if (id === 'ga' && !(!busy && PC.gateOn(state.settings) && day >= D.gaFromFor(gateIds().mainYear) && gate && day < gate.date)) return;
        var k = L.habitKey(id); byKey[k] = { kind: 'habit', id: id }; keys.push(k);
      });
      natural[day] = keys; busyBy[day] = busy;
    }
    wt.tests.forEach(function (t) {
      var end = projEnd[t.blockId], d = end && end >= mon && end <= S.addDays(mon, 6) ? end : S.addDays(mon, 6), k = 'test:' + t.blockId;
      byKey[k] = { kind: 'test', t: t }; natural[d].push(k);
    });
    return { natural: natural, byKey: byKey, busy: busyBy, naturalOf: function (d) { return natural[d] || []; } };
  }

  function tickOn(t, day, today) {
    var pre = logPrefill(t), auto = day + '|' + t.key;
    var r = L.tickLog(state, { key: t.key, itemId: t.itemId, unit: t.unit, count: pre.count, hours: pre.hours, exercises: pre.exercises }, day, today);
    if (!r.ok) { showMsg(r.error); render(); return; }
    state = r.state; commit();
    toast(r.summary, [{ label: 'Edit', fn: function () { editAuto(auto, t); } }, { label: 'Undo', fn: function () { undoAuto(auto); } }]);
  }
  function undoAuto(auto) {
    var r = L.undoTick(state, auto, todayISO());
    if (r.ok) { state = r.state; commit(); }
  }
  function editAuto(auto, t) {
    var e = L.autoLogs(state, auto)[0];
    if (!e) return;
    var f = L.unitField(itemMeta[e.itemId] ? itemMeta[e.itemId].unit : 'pages');
    openLog(null, { itemId: e.itemId, count: e[f], hours: e.hours, exercises: e.exercises === undefined ? '' : e.exercises, date: e.date, replaceAuto: auto });
  }

  function tbtn(icon, label, fn) { return el('button', { type: 'button', className: 'tb', 'aria-label': label, onclick: fn }, CH.icon(icon)); }
  function moveButton(model, day, mon, label, move) {
    return el('button', { type: 'button', className: 'tb', 'aria-label': 'Move to another day: ' + label, 'aria-expanded': 'false', onclick: function (ev) {
      var items = [];
      for (var j = 0; j < 7; j++) (function (d, j) { if (d !== day) items.push({ label: DAY_NAMES[j] + ' ' + d.slice(8), fn: function () { move(d); } }); })(S.addDays(mon, j), j);
      openMenu(ev.currentTarget, 'Move to...', items);
    } }, CH.icon('vdots'));
  }
  function taskRow(model, day, key, mon, today) {
    var info = model.byKey[key], doneAll = false, line, cb, extra = [], tt;
    function remove() { state = L.removeTask(state, day, key, model.natural[day] || []); commit(); }
    function move(to) { state = L.moveTask(state, key, day, to, model.naturalOf); commit(); }
    if (info.kind === 'study') {
      var t = info.t, auto = day + '|' + t.key, has = L.autoLogs(state, auto).length > 0;
      doneAll = t.status === 'done' || has; line = taskLine(t);
      cb = el('input', { type: 'checkbox', checked: doneAll, 'aria-label': 'Done: ' + line, onchange: function (ev) {
        if (ev.target.checked) { tickOn(t, day, today); return; }
        if (has) { undoAuto(auto); return; }
        ev.target.checked = true;
        toast('This comes from your logged sessions. Delete them in Study log to undo.');
      } });
      extra.push(popover(function () { return taskFacts(t); }, 'Amount for ' + line));
    } else if (info.kind === 'habit') {
      var h = L.HABITS.filter(function (x) { return x.id === info.id; })[0], ck = day + '|' + info.id; line = h.task; doneAll = !!state.planner.checks[ck];
      cb = el('input', { type: 'checkbox', checked: doneAll, 'aria-label': line, onchange: function (ev) {
        if (ev.target.checked) state.planner.checks[ck] = true; else delete state.planner.checks[ck];
        commit();
      } });
    } else {
      var te = info.t; doneAll = !!te.done; line = 'Test: ' + PC.blockName(te.blockId);
      return el('div', { className: 'task' + (doneAll ? ' done' : '') }, [tick(te.key, 'Passed: ' + PC.blockName(te.blockId)), el('div', { className: 'testrow' }, [el('span', { className: 'chip tint', text: line }),
        doneAll ? chipc(te.byScore ? 'Passed ' + te.score + '%' : 'Passed', 'done') : el('button', { type: 'button', className: 'small primary', text: '+ Score', 'aria-label': 'Add a score for ' + line, onclick: function (ev) { openLog(ev.currentTarget, { mode: 'test', blockId: te.blockId }); } })]),
        moveButton(model, day, mon, line, move), tbtn('close', 'Remove for this day: ' + line, remove)]);
    }
    return el('div', { className: 'task' + (doneAll ? ' done' : '') }, [el('label', { className: 'check' }, [cb, el('span', { className: 'tt', text: line })])].concat(extra, [moveButton(model, day, mon, line, move), tbtn('close', 'Remove for this day: ' + line, remove)]));
  }
  function ownRow(model, day, task, mon) {
    function move(to) { state = L.moveOwnTask(state, task.id, day, to); commit(); }
    return el('div', { className: 'task' + (task.done ? ' done' : '') }, [el('label', { className: 'check' }, [
      el('input', { type: 'checkbox', checked: !!task.done, 'aria-label': String(task.text || ''), onchange: function (ev) { task.done = ev.target.checked; commit(); } }), el('span', { className: 'tt', text: String(task.text || '') })]),
      moveButton(model, day, mon, String(task.text || ''), move), tbtn('close', 'Delete task: ' + String(task.text || ''), function () { state = L.removeOwnTask(state, day, task.id); commit(); })]);
  }
  function dayCard(model, day, i, today, mon) {
    var o = (state.planner.over || {})[day] || {}, rest = !!o.rest, busy = model.busy[day];
    var keys = L.visibleKeys(state, day, model.natural[day] || []).filter(function (k) { return model.byKey[k]; });
    var own = state.planner.tasks[day] || [], rows = [];
    if (busy && !rest) rows.push(el('p', { className: 'muted mini', text: 'Busy: ' + (busy.label || 'exam or busy') }));
    if (rest) rows.push(el('p', { className: 'muted mini', text: 'Rest day' }));
    else keys.forEach(function (k) { rows.push(taskRow(model, day, k, mon, today)); });
    own.forEach(function (t) { rows.push(ownRow(model, day, t, mon)); });
    if (!rows.length) rows.push(el('p', { className: 'muted mini', text: 'Nothing planned' }));
    var head = el('div', { className: 'dayhead' }, [el('b', null, [DAY_NAMES[i], el('span', { className: 'd', text: day.slice(5) + (day === today ? ' \u00b7 today' : '') })]),
      el('span', { className: 'fieldrow' }, [
        el('button', { type: 'button', className: 'chip' + (rest ? ' on' : ''), 'aria-pressed': rest ? 'true' : 'false', text: 'Rest day', onclick: function () { state = L.setRest(state, day, !rest); commit(); } }),
        tbtn('plus', 'Add a task on ' + DAY_NAMES[i], function () { addDay = addDay === day ? '' : day; render(); })])]);
    var kids = [head].concat(rows);
    if (addDay === day) {
      var input = el('input', { type: 'text', placeholder: 'Add task', 'aria-label': 'Task for ' + day, maxlength: 200 });
      kids.push(el('form', { className: 'add', onsubmit: function (ev) {
        ev.preventDefault();
        var r = L.addOwnTask(state, day, input.value, uid());
        if (!r.ok) { showMsg(r.error); return; }
        state = r.state; addDay = ''; commit();
      } }, [input, el('button', { type: 'submit', className: 'small', text: 'Add' })]));
      root.setTimeout(function () { if (input.isConnected) input.focus(); }, 0);
    }
    return el('div', { className: 'day' + (day === today ? ' today' : '') + (rest ? ' rest' : '') }, kids);
  }

  // One row per book being studied: pages (or lectures, problems) left, chapters left, a thin bar.
  function leftRows(today, wt) {
    var p = derived(today).p, active = {}, from = S.addDays(today, -28);
    wt.targets.forEach(function (t) { if (itemMeta[t.itemId]) active[itemMeta[t.itemId].book] = true; });
    (state.logs || []).forEach(function (l) { if (l.itemId && itemMeta[l.itemId] && S.isISO(l.date) && l.date >= from && l.date <= today) active[itemMeta[l.itemId].book] = true; });
    var rows = [];
    BK.books.concat(PC.customBooks(state)).forEach(function (b) {
      if (!active[b.id]) return;
      var items = p.items.filter(function (i) { return i.book === b.id && i.included && i.total; });
      if (!items.length) return;
      var left = items.reduce(function (a, i) { return a + (i.remaining || 0); }, 0), total = items.reduce(function (a, i) { return a + i.total; }, 0);
      var chapters = items.filter(function (i) { return !i.finished && (i.remaining || 0) > 0; }).length, unit = items[0].unit;
      if (!(left > 0)) return;
      var ppu = unit === 'chapters' ? (PC.RATES[b.id] && PC.RATES[b.id].pagesPerUnit || 50) : 1, shown = Math.round(left * ppu), word = unit === 'chapters' ? 'pages' : unit;
      rows.push({ name: PC.itemLabel(items[0].id).split(' ')[0] === 'PW' ? 'PW lectures' : PC.itemLabel(items[0].id).replace(/ (Ch \d+|\d+).*$/, ''), text: shown + ' ' + word + ' left' + (items.length > 1 ? ' \u00b7 ' + chapters + (chapters === 1 ? ' chapter' : ' chapters') + ' left' : ''), pct: Math.round(100 * (1 - left / total)) });
    });
    return rows;
  }

  // Chapters scored below 10 out of 12, lowest first. A card that only exists when there is something in it.
  function revisionBox(today) {
    var m = masteryOf(today), q = m.queue;
    if (!q.length) return '';
    var rows = q.map(function (r) {
      var btn = r.extra.state === 'adding' && r.status === 'low' ? el('button', { type: 'button', className: 'small', text: 'Revise later', 'aria-label': 'Revise later: ' + r.title, onclick: function () {
        state.progress = PC.carryForward(state, r.id, today); commit('Moved to revise later');
      } }) : '';
      return [mChip(r.status, 1, r.score), [el('a', { href: '#syllabus', text: r.title }), el('span', { className: 'msub', text: r.blockName })], r.reason || '', extraText(r), btn];
    });
    return el('details', { className: 'revq' }, [el('summary', { text: 'Revise later (' + q.length + ')' }),
      el('p', { className: 'mini' }, ['Chapters scored below 10 out of 12 ', popover('Lowest score first. Below 8 adds 25% of the chapter\'s time to the plan, up to 3 weeks per part. The extra time stops 3 weeks after the part ends, or when you press Revise later. A chapter stays here until it scores 8 or more.', 'About this list')]),
      table(['Score', 'Chapter', 'Weak spot', 'Plan', ''], rows, null, true)]);
  }
  function extraText(q) {
    if (q.extra.state === 'adding') return '+' + q.extra.hours + ' h';
    if (q.extra.state === 'carried') return 'Revise later';
    if (q.extra.state === 'ended') return 'Time ended';
    return '';
  }

  function viewTargets(today) {
    var minWeek = Math.round(S.diffDays(S.weekStart(PC.planStartOf(state, today)), S.weekStart(today)) / 7);
    if (targetWeek < minWeek) targetWeek = minWeek;
    var mon = S.addDays(S.weekStart(today), 7 * targetWeek), wt = PC.weeklyTargets(state, mon, today), wr = PC.weeklyReport(state, mon, today);
    var out = [pagehead('Targets', targetWeek === 0 ? 'This week' : ''),
      el('div', { className: 'weeknav' }, [el('button', { type: 'button', className: 'roundbtn plain', 'aria-label': 'Previous week', disabled: targetWeek <= minWeek, onclick: function () { if (targetWeek > minWeek) { targetWeek--; render(); } } }, CH.icon('chevl')),
        el('b', { text: 'Week of ' + mon }), el('button', { type: 'button', className: 'roundbtn plain', 'aria-label': 'Next week', onclick: function () { targetWeek++; render(); } }, CH.icon('chevr')),
        wt.beforeStart ? '' : chip(wt.status)])];
    var rings = wt.beforeStart || wt.exam ? [] : weekRings(wt, wr, 3);
    var ringBody = wt.beforeStart ? el('p', { className: 'muted', text: 'Plan starts ' + PC.planStartOf(state, today) })
      : wt.exam ? el('p', { className: 'muted', text: 'Exam week. Rest and revise.' })
      : rings.length ? el('div', { className: 'rings big' }, rings) : el('p', { className: 'muted', text: 'Add chapter totals in the Syllabus.' });
    var loadNote = wt.beforeStart ? '' : !wt.load.ramp ? 'Your weekly hours: ' + wt.load.cap + ' h.' : wt.load.held ? (wt.load.reasons.length ? 'Ramp-up held: ' + wt.load.reasons.join('; ') + '.' : 'Ramp-up held until two good weeks in a row (' + wt.load.streak + ' so far).') : 'Ramp-up x' + wt.load.factor + ' of ' + wt.load.base + ' h, toward your ' + wt.load.cap + ' h.';
    var weeks = L.weekBars(state, today, 8);
    out.push(el('div', { className: 'cards' }, [
      cardOf('Hours', ringBody, '', wt.beforeStart || wt.exam ? '' : popover('Hours goal ' + wt.hours + ' h: Maths ' + wt.laneHours.M + ' h, Programming ' + wt.laneHours.P + ' h. ' + loadNote, 'About the hours goal')),
      cardOf('Hours, last 8 weeks', weeks.length ? el('div', null, CH.bars(weeks, { onPick: function (w, b) { openWeekHours(w.mon, b); } })) : el('p', { className: 'muted', text: 'Log a session to see hours.' }),
        '', popover('The dashed line is your target. A bar above the line is extra time. Tap a bar to edit or add sessions for that week.', 'About the hours chart'))]));
    if (wt.beforeStart) out.push(empty('Nothing to do before the plan starts.'));
    else {
      var model = weekModel(today, mon, wt), cards = [];
      for (var i = 0; i < 7; i++) cards.push(dayCard(model, S.addDays(mon, i), i, today, mon));
      out.push(el('h3', { text: mon === S.weekStart(today) ? 'This week' : 'Week of ' + mon }), el('div', { className: 'days' }, cards));
    }
    var lr = wt.beforeStart ? [] : leftRows(today, wt);
    if (lr.length) out.push(el('div', { className: 'cards' }, [el('div', { className: 'card span2' }, [el('div', { className: 'cardhead' }, el('h4', { text: "What's left" })),
      lr.map(function (r) { return el('div', { className: 'leftrow' }, [el('div', null, [el('span', { className: 't', text: r.name }), el('span', { className: 'm', text: ' \u00b7 ' + r.text })]), meter(r.pct, 'thin')]); })])]));
    var rq = revisionBox(today);
    if (rq) out.push(rq);
    return out;
  }

  // The popup behind a bar: the week's sessions with edit hours, delete, and add hours.
  function openWeekHours(mon, opener) {
    openModal('Week of ' + mon, function (body, api) {
      var today = todayISO(), list = L.weekSessions(state, mon), rep = PC.weeklyReport(state, mon, today);
      append(body, el('p', { className: 'muted', text: rep.hours + ' of ' + (rep.exam ? 'no target (exam week)' : rep.targetHours + ' h') }));
      if (!list.length) append(body, empty('No sessions this week'));
      else append(body, el('ul', { className: 'sesslist' }, list.map(function (s) {
        var h = el('input', { type: 'number', min: 0.25, max: 24, step: 0.25, value: s.hours, 'aria-label': 'Hours on ' + s.date + ': ' + s.subject });
        function save() {
          var r = L.setSessionHours(state, s.id, h.value);
          if (!r.ok) { showMsg(r.error); h.value = s.hours; return; }
          state = r.state; commit('Hours saved'); api.rebuild();
        }
        h.addEventListener('change', save);
        return el('li', null, [el('span', { className: 'sd', text: s.date.slice(5) }), el('span', { className: 'ss', text: s.subject }), h, el('span', { className: 'muted', text: 'h' }),
          el('button', { type: 'button', className: 'small danger', text: 'Delete', 'aria-label': 'Delete session on ' + s.date, onclick: function () {
            if (!root.confirm('Delete this session?')) return;
            var r = L.deleteSession(state, s.id);
            if (r.ok) { state = r.state; commit('Session deleted'); api.rebuild(); }
          } })]);
      })));
      var f = { date: el('input', { type: 'date', value: today >= mon && today <= S.addDays(mon, 6) ? today : mon, min: mon, max: S.addDays(mon, 6), required: true }),
        lane: select([{ value: 'M', text: 'Maths' }, { value: 'P', text: 'Programming' }, { value: 'other', text: 'Other' }], 'M'), hours: el('input', { type: 'number', min: 0.25, max: 24, step: 0.25, required: true, placeholder: 'e.g. 1.5' }) };
      append(body, [el('h3', { text: 'Add hours' }), el('form', { onsubmit: function (ev) {
        ev.preventDefault();
        var r = L.addSession(state, { date: f.date.value, lane: f.lane.value, hours: f.hours.value });
        if (!r.ok) { showMsg(r.error); return; }
        state = r.state; commit('Hours added'); api.rebuild();
      } }, [field('Date', f.date), field('Subject', f.lane), field('Hours', f.hours), el('button', { type: 'submit', text: 'Add hours' })])]);
    }, { opener: opener });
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
    var out = [pagehead('Milestones')];

    // Visuals: month rings and the next year-end levels for the metrics the app can read.
    var rings = ms.map(function (m) {
      var f = m.manual ? (m.actual ? 1 : 0) : m.target > 0 ? m.actual / m.target : 1;
      var name = plain(m.text.replace(/ \(lower end of docs\/\d+\)/, '').replace(/^Finish (.+?) and pass its exit test:.*$/, 'Pass the $1 exit test')).replace(/^Contests this month.*/, 'Contests this month');
      return ringBox(f, m.manual ? (m.actual ? 'Done' : 'To do') : Math.round(100 * Math.min(f, 9.99)) + '%', name, m.manual ? '' : m.actual + ' of ' + m.target);
    }).slice(0, 5);
    var numeric = D.milestones.filter(function (m) { return m.period === near && PC.milestoneLevels(m, null).numeric && PC.milestoneCurrent(state, today, m.metric) !== null; });
    var lvl = D.milestones.filter(function (m) { return m.period === near && ['Codeforces rating', 'CSES solved'].indexOf(m.metric) >= 0; }).slice(0, 2);
    out.push(el('div', { className: 'cards' }, [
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

    return out;
  }
  // The old Reports page, now the top of the Study log.
  function summarySection(today) {
    var cur = S.weekStart(today), rows = [], i;
    for (i = 0; i < 8; i++) rows.push(PC.weeklyReport(state, S.addDays(cur, -7 * i), today));
    var out = [el('h3', { text: 'Weekly summary' }), el('h4', { text: 'Last 8 weeks' })];
    out.push(table(['Week', 'Hours', 'Target', '%', 'Hard h', 'Sleep', 'Tired', 'Status'], rows.map(function (r) {
      return [r.week, String(r.hours), r.exam ? 'exam' : String(r.targetHours), r.hoursPct === null ? '' : r.hoursPct + '%', String(r.hHours),
        r.sleep === null ? '' : String(round1(r.sleep)), r.fatigue === null ? '' : String(round1(r.fatigue)), chip(r.status)];
    }), null, true));
    var cw = rows[0], by = {};
    Object.keys(cw.units).forEach(function (id) { var it = itemMeta[id]; if (it) (by[it.book] = by[it.book] || []).push(it.title + ': ' + round1(cw.units[id]) + ' ' + it.unit); });
    out.push(el('h4', { text: 'This week by book' }));
    out.push(Object.keys(by).length ? el('ul', { className: 'clean' }, Object.keys(by).map(function (b) { return el('li', null, [el('b', { text: bookById[b].title + ': ' }), by[b].join('; ')]); })) : empty('Nothing logged this week'));

    var month = monthOf(today, reportMonth), mr = PC.monthlyReport(state, month, today);
    out.push(el('h4', { text: 'Monthly' }));
    out.push(navRow(function () { reportMonth--; render(); }, month, function () { reportMonth++; render(); }));
    out.push(el('div', { className: 'grid' }, [kpi('Hours', mr.hours, 'h', 'Target ' + mr.targetHours + ' h'), kpi('Hard hours', mr.hHours, 'h', 'Weeks counted: ' + mr.weeks.length)]));
    out.push(table(['Milestone', 'Status', 'Actual', 'Target'], mr.milestones.map(function (m) { return [plain(m.text), chip(m.status), m.manual ? (state.ticks[m.key] ? 'ticked' : 'not ticked') : String(m.actual), m.manual ? '' : String(m.target)]; })));

    out.push(el('h4', null, ['Speed against plan ', popover('Pages per hour for page books, otherwise the chapter unit per hour. Your own speed takes over from the plan figure over 6 sessions per book.', 'About speed')]));
    var rateRows = [];
    allBooks().forEach(function (b) {
      var r = PC.rateFor(state, b.id, today);
      if (!r.sessions) return;
      var k = PC.RATES[b.id] && PC.RATES[b.id].pagesPerUnit ? PC.RATES[b.id].pagesPerUnit : 1;
      var dates = state.logs.filter(function (l) { return l.itemId && itemMeta[l.itemId] && itemMeta[l.itemId].book === b.id && S.isISO(l.date) && l.date <= today; }).map(function (l) { return l.date; }).sort();
      var trend = dates.filter(function (d, j) { return dates.indexOf(d) === j; }).map(function (d) { return PC.rateFor(state, b.id, d).perHour * k; });
      rateRows.push([b.title, String(round1(r.defaultRate * k)), r.logRate === null ? '' : String(round1(r.logRate * k)), String(round1(r.perHour * k)), String(r.sessions), CH.sparkline(trend, { label: 'Blended rate for ' + b.title })]);
    });
    out.push(rateRows.length ? table(['Book', 'Plan /h', 'Yours /h', 'Used /h', 'Sessions', 'Trend'], rateRows) : empty('Nothing yet'));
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
      date: el('input', { type: 'date', value: pre && S.isISO(pre.date) ? pre.date : today, required: true }),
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
    if (thisWeek.length) groups.push(el('optgroup', { label: 'This week' }, thisWeek.map(function (id) { return el('option', { value: id, text: PC.itemLabel(id) }); })));
    allBooks().forEach(function (b) {
      groups.push(el('optgroup', { label: PC.laneName(PC.LANE_OF[b.id]) + ': ' + b.title }, allRows().filter(function (i) { return i.book === b.id; }).map(function (i) { return el('option', { value: i.id, text: i.title }); })));
    });
    var itemSel = el('select', { id: 'logitem' }, [el('option', { value: '', text: 'Hours only' })].concat(groups));
    var topicField = el('label', { className: 'wide' }, ['Topic', topicSel]), topicDoneField = el('label', { className: 'check wide' }, [topicDone, ' Mark this topic done']);
    var countLabel = el('span', { text: 'Pages read' }), exLabel = el('span', { text: 'Exercises done' });
    var countField = el('label', null, [countLabel, f.count]), exField = el('label', null, [exLabel, f.exercises]), laneField = el('label', null, ['Subject', f.lane]);
    var hint = el('span', { className: 'sr', 'aria-live': 'polite' });
    // Test score: an exit test of a block (pass mark from the plan) or a mock. A score at or above the pass mark ticks the exit test.
    f.score = el('input', { type: 'number', min: 0, max: 100, step: 'any', placeholder: 'e.g. 72' });
    f.tnote = el('input', { type: 'text', maxlength: 200 });
    f.mockName = el('input', { type: 'text', maxlength: 80, placeholder: 'e.g. GATE full mock 1' });
    var testSel = el('select', { id: 'logtest', 'aria-label': 'Test' }, blocksNow().filter(function (b) { return typeof b.exitMin === 'number'; }).map(function (b) {
      return el('option', { value: b.id, text: PC.blockName(b.id) + ' test (pass at ' + b.exitMin + '%)' });
    }).concat([el('option', { value: 'mock', text: 'Mock or other test' })]));
    var modeSel = select([{ value: 'study', text: 'Study session' }, { value: 'test', text: 'Test score' }], 'study', { id: 'logmode', 'aria-label': 'What to log' });
    var hoursLabel = el('label', null, ['Hours', f.hours]), studyLabel = el('label', { className: 'wide' }, ['Chapter', itemSel]);
    var moreBox = el('details', null, [el('summary', { text: 'More' }), el('div', null, [
      el('label', null, ['Hard hours', f.hHours]), el('label', null, ['Tiredness 1-5', f.fatigue]), el('label', null, ['Sleep (h)', f.sleep]), el('label', { className: 'wide' }, ['Notes', f.notes]), el('span', { className: 'muted mini' }, ['About hard hours ', popover('Time on problems you cannot yet solve easily, alone or under test conditions.', 'About hard hours')])])]);
    var testLabel = el('label', { className: 'wide' }, ['Test', testSel]), mockLabel = el('label', { className: 'wide' }, ['Name', f.mockName]);
    var scoreLabel = el('label', null, ['Score (%)', f.score]), tnoteLabel = el('label', { className: 'wide' }, ['Note', f.tnote]);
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
      hint.textContent = '';
    }
    itemSel.addEventListener('change', sync);
    topicSel.addEventListener('change', function () { topicDoneField.hidden = !topicSel.value; if (!topicSel.value) topicDone.checked = false; });
    var dlg = el('dialog', { className: 'dlg logdlg', id: 'logdlg', 'aria-labelledby': 'logdlg-t' });
    function close() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }
    var form = el('form', { onsubmit: function (ev) {
      ev.preventDefault();
      if (modeSel.value === 'test') {
        var mock = testSel.value === 'mock';
        var tr = PC.addTestScore(state, { date: f.date.value, kind: mock ? 'mock' : 'exit', blockId: mock ? '' : testSel.value, label: f.mockName.value, score: f.score.value, note: f.tnote.value });
        if (!tr.ok) { err.textContent = tr.error; err.hidden = false; return; }
        state = tr.state;
        close();
        commit('Score saved' + (mock ? '' : tr.passed ? '. Test passed.' : '. Below the pass mark of ' + PC.exitMinOf(tr.entry.blockId) + '%.'));
        return;
      }
      var it = itemMeta[itemSel.value], uf = it ? UNIT_FIELD[it.unit] : null;
      var input = { date: f.date.value, itemId: itemSel.value || undefined, lane: f.lane.value, hours: f.hours.value, hHours: f.hHours.value, fatigue: f.fatigue.value, sleep: f.sleep.value, notes: f.notes.value };
      if (topicSel.value) { input.topicId = topicSel.value; input.topicDone = topicDone.checked; }
      if (uf && f.count.value !== '') input[uf[0]] = f.count.value;
      if (it && it.unit !== 'exercises' && f.exercises.value !== '') input.exercises = f.exercises.value;
      var base = state;
      if (pre && pre.replaceAuto) { var u = L.undoTick(state, pre.replaceAuto, today); if (u.ok) base = u.state; }
      var r = PC.logSession(base, input, today);
      if (!r.ok) { err.textContent = r.error; err.hidden = false; return; }
      if (pre && pre.replaceAuto) r.entry.auto = pre.replaceAuto;
      state = r.state;
      close();
      commit('Session logged' + (r.newlyDone.length ? '. Finished: ' + r.newlyDone.map(PC.blockName).join(', ') + '.' : ''));
    } }, [
      el('label', { className: 'wide' }, ['Log', modeSel]), el('label', null, ['Date', f.date]), hoursLabel,
      studyLabel, topicField, topicDoneField, laneField, countField, exField, hint, moreBox,
      testLabel, mockLabel, scoreLabel, tnoteLabel,
      err,
      el('div', { className: 'dactions' }, [el('button', { type: 'button', text: 'Cancel', onclick: close }), el('button', { type: 'submit', className: 'primary', text: 'Save' })])
    ]);
    append(dlg, [el('div', { className: 'dhead' }, [el('h2', { id: 'logdlg-t', text: 'Log session' }), el('button', { type: 'button', className: 'roundbtn plain', 'aria-label': 'Close', onclick: close }, CH.icon('close'))]), form]);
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
      el('p', { className: 'mini', text: rd.needed + ' of ' + rd.lessons + ' lessons are in the budget.' }),
      table(['Chapter', 'Lessons in budget', 'Hours', 'Marked extra'], rows, null, true),
      el('p', { className: 'mini', text: rd.stretchLessons + ' extra lessons (' + rd.stretchHours + ' h) and ' + rd.optionalLessons + ' optional lessons (' + rd.optionalHours + ' h) are left out.' }),
      el('details', { className: 'tablebox' }, [el('summary', { text: 'Extra lessons, and why (' + stretch.length + ')' }), el('ul', { className: 'plain' }, stretch)])]);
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
    var proj = r.done ? 'Done ' + r.done : 'Expected end ' + r.projected.likely.end + (late ? ' (' + r.lateDays + ' days after plan)' : '');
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
    var out = [pagehead('Projects', PRD.title)];

    // Visuals first: overall progress, hours against budget, stage timeline.
    var pct = Math.round(prog.frac * 100);
    var first = PRD.stages[0].start, last = PRD.stages[PRD.stages.length - 1].end;
    var from = S.addDays(today < first ? today : first, -14), to = S.addDays(last > today ? last : today, 21);
    var budget = CH.budget(p.stages.map(function (r) { return { label: r.stage.short, used: r.used, min: r.budgetMin, max: r.budgetMax }; }), { width: chartW(0.5), label: 'Project hours used against budget' });
    out.push(el('div', { className: 'cards' }, [
      card('', [el('h4', { text: 'Overall progress' }),
        el('div', { className: 'rings' }, ringBox(prog.frac, pct + '%', 'Project', prog.stagesDone + ' of ' + PRD.stages.length + ' stages done')),
        el('p', { className: 'mini', text: prog.itemsDone + ' of ' + prog.itemsTotal + ' checklist items ticked. ' + prog.hoursLogged + ' h logged' + (prog.reading ? ' (plus ' + prog.reading.done + ' h of reading done)' : '') + ' of about ' + prog.hoursPlannedMin + '-' + prog.hoursPlannedMax + ' h, learncpp reading included.' })]),
      card('', [el('h4', { text: 'Hours used against budget' }), el('div', { className: 'chartwrap' }, budget),
        popover('Outline = planned range, tick = lower end, filled bar = hours you logged.', 'About this chart')])
    ]));
    var rows = p.stages.map(function (r) {
      return { label: r.stage.short, full: r.stage.name, start: r.stage.start, end: r.stage.end, cls: (r.lateDays > 0 && !r.done ? 'late' : r.done ? 'done' : 'p') };
    });
    var flags = h ? [{ date: h.deadline.date, label: 'HFT28 applications' }] : [];
    var marks = [{ date: today, label: 'Today' }];
    out.push(el('div', { className: 'chartwrap' }, CH.gantt(rows, { from: from, to: to, width: chartW(1), flags: flags, marks: marks, rowH: 18, groupH: 0, label: 'Project stages' })));
    out.push(el('p', { className: 'mini' }, ['Red: ends after its window. Green: done. ', popover('Bars are the planned windows. Stage 0 and Stage 1 share one window: Stage 0 is a small first step inside it.', 'About these bars')]));

    // HFT28 link.
    if (h) {
      var cls = h.late ? ' bad' : ' good';
      out.push(el('div', { className: 'alert' + cls }, [chipc(h.done ? 'Done' : h.late ? 'Late' : 'On plan', h.done ? 'done' : h.late ? (h.pastDeadline ? 'high' : 'medium') : 'ok'),
        ' Internship applications (HFT28, about ' + h.deadline.date + '): Stage 2 is planned to end ' + h.plannedEnd + '. ' +
        (h.done ? 'It is done.' : 'At your project pace it ends ' + h.projectedEnd + ' (' + marginLabel(h.marginDays) + ' before the postings date).') + ' ',
        why('Stage 2 is the replay and benchmark. Finish it before the postings so the repo has real numbers. If it ends after its planned end, it shows in Risks. ' + PRD.honestNote)]));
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
    out.push(el('details', { className: 'tablebox' }, [el('summary', { text: 'Mistakes to avoid, data and tools' }),
      el('ul', { className: 'plain' }, PRD.mistakes.map(function (m) { return el('li', null, [el('b', { text: m.tag }), ' (' + m.stages.map(function (id) { return PJ.stageById(id).short; }).join(', ') + ')']); })),
      el('ul', { className: 'plain' }, PRD.sources.map(function (x) { return el('li', null, [x.url ? link(x.name, x.url) : x.name, ' (' + x.cost + '). ' + x.note + '.']); }))]));
    return out;
  }

  // ---------- navigation ----------

  var NAV_MAIN = [['dashboard', 'Home', 'home'], ['targets', 'Targets', 'targets'], ['timeline', 'Timeline', 'timeline'], ['syllabus', 'Syllabus', 'syllabus']];
  var NAV_MORE = [['projects', 'Projects'], ['milestones', 'Milestones'], ['risks', 'Risks'], ['deadlines', 'Deadlines'], ['log', 'Study log'], ['checkin', 'Check-in'], ['settings', 'Settings']];
  // Pages the user switched off in Settings. Home and Settings are always shown. A hidden page still opens from its address.
  function isHidden(id) {
    var list = state.settings.hiddenViews || [];
    return id !== 'dashboard' && id !== 'settings' && (list.indexOf(id) >= 0 || (id === 'checkin' && list.indexOf('review') >= 0));
  }
  var sheetOpen = false;

  function buildNav(route) {
    var nav = document.getElementById('fnav'), sheet = document.getElementById('sheet');
    nav.textContent = ''; sheet.textContent = '';
    NAV_MAIN.filter(function (it) { return !isHidden(it[0]) || it[0] === route; }).forEach(function (it) {
      append(nav, el('a', { href: '#' + it[0], 'aria-current': it[0] === route ? 'page' : false }, [CH.icon(it[2]), el('span', { text: it[1] })]));
    });
    var inMore = NAV_MORE.some(function (it) { return it[0] === route; });
    append(nav, el('button', { type: 'button', id: 'morebtn', 'aria-expanded': sheetOpen ? 'true' : 'false', 'aria-controls': 'sheet', 'aria-current': inMore && !sheetOpen ? 'page' : false, onclick: function (ev) {
      ev.stopPropagation(); sheetOpen = !sheetOpen; buildNav(route);
      if (sheetOpen) { var f = document.querySelector('#sheet a'); if (f) f.focus(); }
    } }, [CH.icon('more'), el('span', { text: 'More' })]));
    sheet.hidden = !sheetOpen;
    NAV_MORE.filter(function (it) { return !isHidden(it[0]) || it[0] === route; }).forEach(function (it) {
      append(sheet, el('a', { href: '#' + it[0], 'aria-current': it[0] === route ? 'page' : false }, [iconBadge(it[0]), it[1]]));
    });
  }
  function closeSheet() { if (sheetOpen) { sheetOpen = false; buildNav(lastRoute); } }
  root.document.addEventListener('click', function (ev) {
    if (sheetOpen && !ev.target.closest('#sheet') && !ev.target.closest('#morebtn')) closeSheet();
  });
  root.document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && sheetOpen) { sheetOpen = false; buildNav(lastRoute); var m = document.getElementById('morebtn'); if (m) m.focus(); }
  });

  // ---------- router ----------

  var VIEWS = {
    dashboard: viewDashboard, timeline: viewTimeline, syllabus: viewSyllabus,
    log: viewLog, deadlines: viewDeadlines,
    projects: viewProjects, checkin: viewCheckin, settings: viewSettings, targets: viewTargets, milestones: viewMilestones, risks: viewRisks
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
    closePop();
    showRecovery();
    var route = (root.location.hash || '').slice(1);
    if (ALIAS[route]) { root.location.replace('#' + ALIAS[route]); return; }   // pages folded into others or removed: old links still open something
    refreshCustom();
    if (!VIEWS[route]) route = 'dashboard';
    try { root.localStorage.setItem(ROUTE_KEY, route); } catch (e) { /* the last page is not remembered in private mode */ }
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

  root.addEventListener('hashchange', function () { showMsg(''); sheetOpen = false; clearToast(); render(); document.getElementById('main').focus(); });
  // Charts size to the screen: redraw when the width crosses a layout breakpoint.
  var lastBand = '';
  root.addEventListener('resize', function () {
    var w = root.innerWidth, band = w < 600 ? 's' : w < 900 ? 'm' : 'l';
    if (band !== lastBand && lastBand !== '') render();
    lastBand = band;
  });
  lastBand = root.innerWidth < 600 ? 's' : root.innerWidth < 900 ? 'm' : 'l';
  if (store.lastError) showMsg(store.lastError);
  // The round Log button.
  (function () {
    var fab = document.getElementById('fab');
    fab.appendChild(CH.icon('plus'));
    fab.addEventListener('click', function () { openLog(fab); });
  })();
  // Open on the page you had last, unless the address names one (a link or an installed-app shortcut).
  (function () {
    var stored = null;
    try { stored = root.localStorage.getItem(ROUTE_KEY); } catch (e) { stored = null; }
    var start = L.resolveRoute(root.location.hash, stored, Object.keys(VIEWS));
    if (!root.location.hash && start !== 'dashboard' && root.history && root.history.replaceState) root.history.replaceState(null, '', '#' + start);
  })();
  prefs.density = state.settings.density === 'compact' ? 'compact' : 'comfortable';
  applyPrefs();
  render();
})(window);
