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
  var ALIAS = { problems: 'dashboard', review: 'checkin' };   // pages removed or renamed: old links still work (planner, reports and metrics are pages again)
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
  // Every page title has a small Settings gear at the right, so Settings is one tap away from anywhere.
  function pagehead(title, sub, extra) {
    var gear = el('a', { className: 'gear', href: '#settings', 'aria-label': 'Settings', title: 'Settings', 'aria-current': lastRoute === 'settings' ? 'page' : false }, CH.icon('gear'));
    return el('div', { className: 'pagehead' }, [el('div', { className: 'titlerow' }, [el('h2', { text: title }), extra || '', gear]), sub ? el('p', { className: 'sub', text: sub }) : '']);
  }
  function cardOf(title, kids, cls, tip) {
    return el('div', { className: 'card ' + (cls || '') }, [el('div', { className: 'cardhead' }, [el('h4', { text: title }), tip || '']), kids]);
  }
  function iconBadge(name) { return el('span', { className: 'rbadge' }, CH.icon(name)); }

  var bookById = {};
  BK.books.forEach(function (b) { bookById[b.id] = b; });
  var itemMeta = {};
  BK.items.forEach(function (i) { itemMeta[i.id] = i; });
  // Everything you added, edited or deleted (state.plan, and the older own resources) is merged by the engine; these registries follow it.
  function refreshCustom() {
    var eff = PC.planOf(state);
    Object.keys(itemMeta).forEach(function (k) { delete itemMeta[k]; });
    Object.keys(bookById).forEach(function (k) { delete bookById[k]; });
    eff.items.forEach(function (i) { itemMeta[i.id] = i; });
    eff.books.forEach(function (b) { bookById[b.id] = b; });
  }
  function allBooks() { return PC.planOf(state).books; }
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

  var modalRefresh = null;   // set by a popup that must redraw after a change (the stage and project-day popups)
  function commit(text) {
    syncBlocksNow();
    if (!store.save(state)) { showMsg(store.lastError); render(); return; }
    if (text !== undefined) showMsg(text);
    render();
    if (modalRefresh) modalRefresh();   // a popup that is still open shows the new numbers
  }

  // ---------- derived data ----------

  // One model: every date on screen comes from the effort model (pace.js project()). schedule() is its per-block view.
  function schedule(today) {
    var c = derived(today);
    if (!c.sched) c.sched = PC.schedule(state, today, { projection: c.p });
    return c.sched;
  }
  // Blocks of the chosen main GATE attempt (2030 by default).
  function blocksNow() { return PC.planOf(state).blocksFor(PC.gateTarget(state.settings)); }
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
        seeded: false, date: S.isISO(d.date) ? A1.plan.deadlineDate(d, PC.planOf(state).shiftWeeks) : null, rawDate: S.isISO(d.date) ? d.date : '', moves: !!d.moves,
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
      var inp = el('input', { type: 'number', min: 1, max: 80, step: 0.5, inputmode: 'decimal', 'aria-label': 'Hours per week to try', placeholder: String(PC.hoursSetting(state.settings) !== null ? PC.hoursSetting(state.settings) : state.settings.capacity.college) });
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
    var sp = L.setupSteps(state, today, p), hb = hftBar(today);
    if (hb) cards.push(el('div', { className: 'span2 thinwrap' }, hb));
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
        el('div', { className: 'oneline wrap' }, [chip(top.severity), el('span', { className: 't', text: bits.join(' \u00b7 ') })])]);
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
    var out = [pagehead('Risks'), hftBar(today), el('div', { className: 'cards' }, el('div', { className: 'card span2' }, [el('div', { className: 'cardhead' }, el('h4', { text: 'What if' })), statusBox(today)]))];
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
    var out = [pagehead('Timeline', '', el('span', { className: 'row' }, [shiftChip(), shiftButton(), popover(timelineLegend, 'Chart key')]))];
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
    out.push(el('div', { className: 'row ptop' }, [textBtn('Add part', function (b) { openPartEditor(null, { lane: 'M' }, b); }, 'primary'), textBtn('Paste syllabus', function (b) { openPaste({}, b); }), shiftButton(), shiftChip()]));
    out.push(coverageCard(today));
    D.lanes.forEach(function (l) {
      var list = sched.filter(function (e) { return e.lane === l.id; });
      out.push(el('details', { className: 'tablebox', open: true }, [el('summary', { 'data-key': 'parts-' + l.id, text: PC.laneName(l.id) + ' parts' }),
        table(['Part', 'Work left', 'Expected', 'Status', 'Score', 'Done', 'Edit'], list.map(function (e, idx) {
          var box = el('input', { type: 'checkbox', checked: !!state.blocksDone[e.id], 'aria-label': 'Done: ' + PC.blockName(e.id), onchange: function (ev) {
            var r = PC.setBlockDone(state, e.id, ev.target.checked, today);
            state.blocksDone = r.blocksDone; state.blocksAuto = r.blocksAuto; state.blocksOpen = r.blocksOpen;
            commit();
          } });
          var st = statusOf(e, today);
          var own = typeof blockDef(e.id).hoursOverride === 'number';
          return [blockDef(e.id).title, e.done || e.skipped ? '' : round1(e.hours) + ' h' + (own ? ' (yours, calculated ' + PC.calculatedHours(state, today, e.id) + ' h)' : ' (about ' + e.weeks + ' wk)') + (e.revisionHours > 0 && !own ? ', ' + round1(e.revisionHours) + ' h of it revision' : ''),
            e.skipped ? 'not scheduled' : e.projectedStart + ' to ' + e.projectedEnd,
            statusCell(e, today), blockMasteryChips(e.id, today, !!e.done, st === 'current' || st === 'overdue'), [box, state.blocksDone[e.id] ? ' ' + state.blocksDone[e.id] + (state.blocksAuto && state.blocksAuto[e.id] ? ' (automatic)' : '') : ''],
            el('span', { className: 'ptools' }, [textBtn('Edit', function (b) { openPartEditor(e.id, {}, b); }), toolBtn('chevu', 'Move up: ' + blockDef(e.id).title, function () { movePart(e.id, -1); }, idx === 0),
              toolBtn('chevd', 'Move down: ' + blockDef(e.id).title, function () { movePart(e.id, 1); }, idx === list.length - 1)])];
        }), function (i) { var st = statusOf(list[i], today); return st === 'current' || st === 'overdue' ? 'current' : ''; }, true)]));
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
    actions.push(el('button', { type: 'button', className: 'small ghost', text: 'Edit', 'aria-label': 'Edit topic: ' + t.title, onclick: function (ev) { openTopicEditor(chapterId, t, ev.currentTarget); } }));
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

  function chapterRow(r, itemsById, today, bookRows) {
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
        el('p', { className: 'muted' }, ['Why ' + r.priority.toLowerCase() + ': ' + meta.tagReason + ' ', safeUrl(meta.source) ? link('Source', meta.source) : '', ' ', whyNeeded(r, meta)]),
        chapterTools(r, bookRows || [r]),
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
        el('p', { className: 'muted mini' }, ['Subjects and topics of the GATE 2027 syllabus ', popover(function () { return [el('p', null, ['Published by the GATE 2027 organizing institute. ', link('Official syllabus', A1.gate.source), '.']), el('p', { text: 'Each topic shows where you study it. A topic you tick in a book counts here too, so nothing is tracked twice.' })]; }, 'About the GATE syllabus')]),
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

  // ---------- your own plan (step 2a): add, edit, move, reorder and delete anything; paste a syllabus; shift the plan ----------

  var PLN = A1.plan, OLN = A1.outline;
  function planNow() { return PC.planOf(state); }
  function savePlan(ov, text) { state.plan = ov; commit(text); }
  function targetNow() { return PC.gateTarget(state.settings); }
  function partList(lane) { return planNow().blocksFor(targetNow()).filter(function (b) { return !lane || b.lane === lane; }); }
  function bookObj(id) { return planNow().books.filter(function (b) { return b.id === id; })[0] || null; }
  function bookItems(id) { return planNow().items.filter(function (i) { return i.book === id; }); }
  function loggedHours(ids) {
    var set = {}; ids.forEach(function (i) { set[i] = true; });
    return round1((state.logs || []).reduce(function (t, l) { return l && set[l.itemId] ? t + num(l.hours, 0) : t; }, 0));
  }
  var UNIT_CHOICES = [{ value: 'pages', text: 'Pages' }, { value: 'lectures', text: 'Lectures' }, { value: 'exercises', text: 'Exercises' }, { value: 'problems', text: 'Problems' }];
  var PRIO_CHOICES = [{ value: 'essential', text: 'Must-do' }, { value: 'stretch', text: 'Extra' }, { value: 'optional', text: 'Optional' }];
  function goalChips(current) {
    return PC.GOAL_IDS.map(function (g) { return el('label', { className: 'check chipbox' }, [el('input', { type: 'checkbox', value: g, checked: current.indexOf(g) >= 0 }), PC.GOAL_NAME[g]]); });
  }
  function goalsPicked(chips) { return chips.map(function (l) { return l.firstChild; }).filter(function (c) { return c.checked; }).map(function (c) { return c.value; }); }
  function toolBtn(icon, label, fn, disabled) {
    return el('button', { type: 'button', className: 'tb', 'aria-label': label, title: label, disabled: !!disabled, onclick: function (ev) { ev.stopPropagation(); fn(ev.currentTarget); } }, CH.icon(icon));
  }
  function textBtn(text, fn, cls) { return el('button', { type: 'button', className: 'small ' + (cls || ''), text: text, onclick: function (ev) { ev.stopPropagation(); fn(ev.currentTarget); } }); }
  function partOptions(none) {
    var out = [{ value: '', text: none || 'No part (extras)' }];
    ['M', 'P'].forEach(function (l) { partList(l).forEach(function (b) { out.push({ value: b.id, text: PC.laneName(l) + ': ' + (b.title || b.short) }); }); });
    return out;
  }

  // Deleting asks twice. Nothing is erased: the item is hidden and Settings, Data, Restore deleted brings it back.
  function askDelete(kind, id, name, info, opener) {
    var c = PLN.confirmText(kind, name, info), step = 1;
    openModal('Delete ' + name, function (body, api) {
      append(body, [el('p', { text: step === 1 ? c.first : c.second }),
        el('div', { className: 'dactions' }, [el('button', { type: 'button', text: c.no, onclick: api.close }),
          el('button', { type: 'button', className: 'danger', text: step === 1 ? c.yes : 'Yes, delete', onclick: function () {
            if (step === 1) { step = 2; api.rebuild(); return; }
            api.close();
            var today = todayISO(), ov = state.plan;
            if (kind === 'book') ov = PLN.deleteBook(ov, id, name, today, info.n, info.hours);
            else if (kind === 'item') ov = PLN.deleteItem(ov, id, name, today, info.hours);
            else if (kind === 'part') ov = PLN.deletePart(ov, id, name, today, info.n, info.hours);
            else ov = PLN.deleteTopic(ov, id, name, today);
            savePlan(ov, name + ' deleted. Undo it in Settings > Data > Restore deleted.');
          } })])]);
    }, { opener: opener });
  }

  function openBookEditor(bookId, opener) {
    var b = bookId ? bookObj(bookId) : null;
    openModal(b ? 'Edit resource' : 'Add resource', function (body, api) {
      var f = {
        title: el('input', { type: 'text', maxlength: 120, required: true, value: b ? b.title : '', 'aria-label': 'Resource name' }),
        unit: select(UNIT_CHOICES, b ? b.unit : 'pages', { 'aria-label': 'What you count', disabled: !!b }),
        lane: select([{ value: 'M', text: 'Maths' }, { value: 'P', text: 'Programming' }], b && b.lane ? b.lane : (PC.LANE_OF[bookId] || 'M'), { 'aria-label': 'Subject', disabled: !!b }),
        source: el('input', { type: 'text', maxlength: 200, value: b ? (b.source || '') : '', placeholder: 'Author, link or where you found it', 'aria-label': 'Source note' })
      };
      var form = el('form', { onsubmit: function (ev) {
        ev.preventDefault();
        var r = b ? PLN.editBook(state.plan, b.id, { title: f.title.value, source: f.source.value }) : PLN.addBook(state.plan, { title: f.title.value, unit: f.unit.value, lane: f.lane.value, source: f.source.value });
        if (!r.ok) { showMsg(r.error); return; }
        api.close();
        if (!b) { syllabusTab = 'books'; syllabusOpen = r.id; }
        savePlan(r.overlay, b ? 'Saved.' : 'Resource added. Add its chapters or paste a syllabus.');
      } }, [field('Resource name', f.title, true), field('What you count', f.unit), field('Subject', f.lane), field('Source note (optional)', f.source, true),
        el('div', { className: 'dactions' }, [b ? textBtn('Delete', function () { api.close(); askDelete('book', b.id, b.title, { n: bookItems(b.id).length, hours: loggedHours(bookItems(b.id).map(function (i) { return i.id; })) }, opener); }, 'danger') : '',
          el('button', { type: 'button', text: 'Cancel', onclick: api.close }), el('button', { type: 'submit', className: 'primary', text: b ? 'Save' : 'Add resource' })])]);
      append(body, form);
    }, { opener: opener });
  }

  // pos: {book, before, after, part} for a new chapter.
  function openChapterEditor(itemId, pos, opener) {
    var eff = planNow(), it = itemId ? eff.items.filter(function (i) { return i.id === itemId; })[0] : null;
    if (itemId && !it) return;
    var book = it ? it.book : pos.book, bk = bookObj(book), unit = it ? it.unit : (bk && bk.unit) || 'pages';
    var row = it ? PC.itemList(state, todayISO(), { scope: 'all' }).filter(function (r) { return r.id === itemId; })[0] : null;
    openModal(it ? 'Edit chapter' : 'Add chapter', function (body, api) {
      var cur = row ? (row.override ? row.override : row.tag) : 'stretch';
      var f = {
        title: el('input', { type: 'text', maxlength: 120, required: true, value: it ? it.title : '', 'aria-label': 'Chapter name' }),
        unit: select(UNIT_CHOICES, unit === 'chapters' ? 'pages' : unit, { 'aria-label': 'What you count', disabled: !!it && !it.own }),
        total: el('input', { type: 'number', min: 0, step: 'any', value: it && it.total !== null && it.total !== undefined ? it.total : '', 'aria-label': 'How many ' + unit }),
        ps: el('input', { type: 'number', min: 0, step: 1, value: it && it.pageStart !== null && it.pageStart !== undefined ? it.pageStart : '', 'aria-label': 'First page' }),
        pe: el('input', { type: 'number', min: 0, step: 1, value: it && it.pageEnd !== null && it.pageEnd !== undefined ? it.pageEnd : '', 'aria-label': 'Last page' }),
        prio: select(PRIO_CHOICES.concat(it ? [{ value: 'skip', text: 'Skip (not needed)' }] : []), cur, { 'aria-label': 'Priority' }),
        reason: el('input', { type: 'text', maxlength: 200, placeholder: 'Only for Skip', value: row ? row.overrideReason : '', 'aria-label': 'Reason to skip' }),
        part: select(partOptions(), it ? planNow().partOf(it.id) : (pos.part || ''), { 'aria-label': 'Part' }),
        book: select(planNow().books.map(function (x) { return { value: x.id, text: x.title }; }), book, { 'aria-label': 'Resource', disabled: !it })
      };
      var chips = goalChips(it ? (it.goals || []) : []);
      var totalLabel = el('span', { text: 'How many ' + (unit === 'chapters' ? 'pages' : unit) });
      var pagesBox = el('div', { className: 'wide pagebox', hidden: unit !== 'pages' && unit !== 'chapters' }, [field('First page (optional)', f.ps), field('Last page (optional)', f.pe)]);
      f.unit.onchange = function () { totalLabel.textContent = 'How many ' + f.unit.value; pagesBox.hidden = f.unit.value !== 'pages'; };
      var form = el('form', { onsubmit: function (ev) {
        ev.preventDefault();
        var ps = f.ps.value === '' ? null : Number(f.ps.value), pe = f.pe.value === '' ? null : Number(f.pe.value);
        if (ps !== null && pe !== null && pe < ps) { showMsg('The last page must come after the first.'); return; }
        var goals = goalsPicked(chips), ov = state.plan, r;
        if (!it) {
          var ids = bookItems(book).map(function (i) { return i.id; });
          r = PLN.addItem(ov, { book: book, title: f.title.value, unit: f.unit.value, total: f.total.value, pageStart: f.ps.value, pageEnd: f.pe.value, tag: f.prio.value, goals: goals, part: f.part.value }, ids, { before: pos.before, after: pos.after });
          if (!r.ok) { showMsg(r.error); return; }
          api.close(); savePlan(r.overlay, 'Chapter added.'); return;
        }
        var patch = { title: f.title.value, goals: goals, part: f.part.value, pageStart: f.ps.value, pageEnd: f.pe.value };
        if (it.own) patch.unit = f.unit.value;
        if (f.total.value !== '') patch.total = f.total.value;
        r = PLN.editItem(ov, it.id, patch);
        if (!r.ok) { showMsg(r.error); return; }
        ov = r.overlay;
        if (f.book.value !== it.book) ov = PLN.moveItem(ov, it.id, f.book.value, bookItems(f.book.value).map(function (i) { return i.id; }));
        if (f.prio.value !== cur) {
          var pr = PC.setPriority(state, it.id, f.prio.value, f.reason.value);
          if (!pr.ok) { showMsg(pr.error); return; }
          state.priorities = pr.priorities;
        }
        api.close(); savePlan(ov, 'Saved.');
      } }, [field('Chapter name', f.title, true), field('What you count', f.unit), el('label', null, [totalLabel, f.total]), pagesBox,
        field('Priority', f.prio), it ? field('Why skip?', f.reason) : '',
        el('div', { className: 'wide' }, [el('span', { className: 'lbl', text: 'Goals (none ticked: always needed)' }), el('div', { className: 'row' }, chips)]),
        field('Part', f.part), it ? field('Resource', f.book) : '',
        el('div', { className: 'dactions' }, [it ? textBtn('Delete', function () { api.close(); askDelete('item', it.id, it.title, { n: 0, hours: loggedHours([it.id]) }, opener); }, 'danger') : '',
          el('button', { type: 'button', text: 'Cancel', onclick: api.close }), el('button', { type: 'submit', className: 'primary', text: it ? 'Save' : 'Add chapter' })])]);
      append(body, form);
    }, { opener: opener });
  }

  function openTopicEditor(chapterId, t, opener) {
    openModal('Edit topic', function (body, api) {
      var ids = PC.topicList(state, chapterId).map(function (x) { return x.id; });
      var name = el('input', { type: 'text', maxlength: 150, required: true, value: t.title, 'aria-label': 'Topic name' });
      function move(d) { api.close(); savePlan(PLN.moveWithin(state.plan, { kind: 'topics', id: chapterId }, ids, t.id, d), 'Moved.'); }
      function askMine() {
        var step = 1;
        openModal('Delete ' + t.title, function (b2, a2) {
          append(b2, [el('p', { text: step === 1 ? 'Delete ' + t.title + '?' : 'Really delete? This topic is yours and cannot be restored.' }), el('div', { className: 'dactions' }, [el('button', { type: 'button', text: 'Cancel', onclick: a2.close }),
            el('button', { type: 'button', className: 'danger', text: step === 1 ? 'Delete' : 'Yes, delete', onclick: function () {
              if (step === 1) { step = 2; a2.rebuild(); return; }
              a2.close(); var r = PC.removeCustomTopic(state, chapterId, t.id); state.customTopics = r.customTopics; state.topics = r.topics; commit('Topic deleted.');
            } })])]);
        }, { opener: opener });
      }
      append(body, el('form', { onsubmit: function (ev) {
        ev.preventDefault();
        if (!t.official) {
          var next = PC.renameCustomTopic(state, chapterId, t.id, name.value);
          if (!next) { showMsg('A topic needs a name.'); return; }
          state.customTopics = next; api.close(); commit('Saved.'); return;
        }
        var r = PLN.renameTopic(state.plan, t.id, name.value);
        if (!r.ok) { showMsg(r.error); return; }
        api.close(); savePlan(r.overlay, 'Saved.');
      } }, [field('Topic name', name, true),
        el('div', { className: 'row wide' }, [textBtn('Move up', function () { move(-1); }), textBtn('Move down', function () { move(1); })]),
        el('div', { className: 'dactions' }, [textBtn('Delete', function () { api.close(); if (t.official) askDelete('topic', t.id, t.title, { n: 0, hours: 0 }, opener); else askMine(); }, 'danger'),
          el('button', { type: 'button', text: 'Cancel', onclick: api.close }), el('button', { type: 'submit', className: 'primary', text: 'Save' })])]));
    }, { opener: opener });
  }

  // A part: name, subject, fixed start date, work left, the chapters it holds, where it sits. pos {before|after, lane} for a new part.
  function openPartEditor(partId, pos, opener) {
    var today = todayISO(), def = partId ? PC.blockDefOf(partId) : null;
    if (partId && !def) return;
    var pendingAdd = [];
    openModal(def ? 'Edit part' : 'Add part', function (body, api) {
      var eff = planNow(), held = def ? (eff.blockItems[partId] || []).concat(Object.keys(eff.trackBlock).filter(function (k) { return eff.trackBlock[k] === partId; })) : pendingAdd.slice();
      var calc = def ? PC.calculatedHours(state, today, partId) : 0, cur = def && typeof def.hoursOverride === 'number' ? def.hoursOverride : '';
      var f = {
        title: el('input', { type: 'text', maxlength: 120, required: true, value: def ? def.title : '', 'aria-label': 'Part name' }),
        lane: select([{ value: 'M', text: 'Maths' }, { value: 'P', text: 'Programming' }], def ? def.lane : (pos.lane || 'M'), { 'aria-label': 'Subject' }),
        start: el('input', { type: 'date', value: def && def.notBefore ? def.notBefore : '', 'aria-label': 'Fixed start date' }),
        hours: el('input', { type: 'number', min: 0, step: 0.5, value: cur, placeholder: def ? 'Calculated: ' + calc : 'Calculated', 'aria-label': 'Work left in hours' })
      };
      function drop(id) { if (def) { state.plan = PLN.assign(state.plan, id, ''); commit('Removed from the part. It waits in extras until you give it a part.'); } else { pendingAdd = pendingAdd.filter(function (x) { return x !== id; }); } api.rebuild(); }
      var list = el('ul', { className: 'plain partitems' }, held.map(function (id) { return el('li', null, [PC.itemLabel(id), ' ', textBtn('Remove', function () { drop(id); }, 'ghost')]); }));
      var adder = select([{ value: '', text: 'Add a chapter...' }].concat(eff.items.filter(function (i) { return held.indexOf(i.id) < 0 && !i.track; }).map(function (i) { return { value: i.id, text: PC.itemLabel(i.id) }; })), '', { 'aria-label': 'Add a chapter to this part' });
      adder.onchange = function () {
        if (!adder.value) return;
        if (!def) { pendingAdd.push(adder.value); api.rebuild(); return; }
        state.plan = PLN.assign(state.plan, adder.value, partId); commit('Added.'); api.rebuild();
      };
      var form = el('form', { onsubmit: function (ev) {
        ev.preventDefault();
        var r;
        if (!def) {
          r = PLN.addPart(state.plan, { title: f.title.value, lane: f.lane.value, notBefore: f.start.value, before: pos.before, after: pos.after, items: pendingAdd }, partList(f.lane.value).map(function (b) { return b.id; }));
          if (!r.ok) { showMsg(r.error); return; }
          if (f.hours.value !== '') { var h0 = PLN.setPartHours(r.overlay, r.id, f.hours.value); if (h0.ok) r = h0; }
          api.close(); savePlan(r.overlay, 'Part added.'); return;
        }
        r = PLN.editPart(state.plan, partId, { title: f.title.value, lane: f.lane.value, notBefore: f.start.value || null });
        if (!r.ok) { showMsg(r.error); return; }
        var h = PLN.setPartHours(r.overlay, partId, f.hours.value);
        if (!h.ok) { showMsg(h.error); return; }
        api.close(); savePlan(h.overlay, 'Saved.');
      } }, [field('Part name', f.title, true), field('Subject', f.lane), field('Fixed start date (optional)', f.start),
        el('label', { className: 'wide' }, [el('span', null, ['Work left (hours) ', popover('The hours still needed for this part. Leave it blank to use the calculated figure. The timeline uses what you type.', 'About work left')]), f.hours]),
        def ? el('div', { className: 'row wide' }, [el('span', { className: 'muted', text: 'Calculated: ' + calc + ' h' }), textBtn('Use calculated', function () {
          var r = PLN.setPartHours(state.plan, partId, null); api.close(); savePlan(r.overlay, 'Using the calculated hours.');
        })]) : '',
        el('div', { className: 'wide' }, [el('span', { className: 'lbl', text: 'Chapters in this part (' + held.length + ')' }), list, adder]),
        def ? el('div', { className: 'row wide' }, [textBtn('Add a part before', function () { api.close(); openPartEditor(null, { before: partId, lane: def.lane }, opener); }), textBtn('Add a part after', function () { api.close(); openPartEditor(null, { after: partId, lane: def.lane }, opener); })]) : '',
        el('div', { className: 'dactions' }, [def ? textBtn('Delete', function () { api.close(); askDelete('part', partId, def.title, { n: held.length, hours: loggedHours(held) }, opener); }, 'danger') : '',
          el('button', { type: 'button', text: 'Cancel', onclick: api.close }), el('button', { type: 'submit', className: 'primary', text: def ? 'Save' : 'Add part' })])]);
      append(body, form);
    }, { opener: opener });
  }

  function movePart(id, dir) {
    var def = PC.blockDefOf(id), ids = partList(def.lane).map(function (b) { return b.id; });
    savePlan(PLN.moveWithin(state.plan, { kind: 'parts', id: def.lane }, ids, id, dir), 'Moved.');
  }
  function moveChapter(r, bookRows, dir) {
    var full = bookItems(r.book).map(function (i) { return i.id; }), vis = bookRows.map(function (x) { return x.id; }), nb = vis[vis.indexOf(r.id) + dir];
    if (!nb) return;
    savePlan(PLN.moveWithin(state.plan, { kind: 'items', id: r.book }, full, r.id, full.indexOf(nb) - full.indexOf(r.id)), 'Moved.');
  }

  // The row of buttons on every chapter: edit, up, down, add above, add below, delete.
  function chapterTools(r, bookRows) {
    var i = bookRows.map(function (x) { return x.id; }).indexOf(r.id);
    return el('div', { className: 'ptools', role: 'group', 'aria-label': 'Edit ' + r.title }, [
      textBtn('Edit', function (b) { openChapterEditor(r.id, null, b); }),
      toolBtn('chevu', 'Move up', function () { moveChapter(r, bookRows, -1); }, i <= 0),
      toolBtn('chevd', 'Move down', function () { moveChapter(r, bookRows, 1); }, i < 0 || i >= bookRows.length - 1),
      textBtn('Add above', function (b) { openChapterEditor(null, { book: r.book, before: r.id, part: planNow().partOf(r.id) }, b); }, 'ghost'),
      textBtn('Add below', function (b) { openChapterEditor(null, { book: r.book, after: r.id, part: planNow().partOf(r.id) }, b); }, 'ghost'),
      textBtn('Delete', function (b) { askDelete('item', r.id, r.title, { n: 0, hours: loggedHours([r.id]) }, b); }, 'ghost')]);
  }
  function bookTools(b) {
    var ids = bookItems(b.id).map(function (i) { return i.id; });
    return el('div', { className: 'ptools booktools' }, [textBtn('Edit resource', function (x) { openBookEditor(b.id, x); }),
      textBtn('Add chapter', function (x) { openChapterEditor(null, { book: b.id }, x); }), textBtn('Paste syllabus', function (x) { openPaste({ book: b.id }, x); }),
      textBtn('Delete resource', function (x) { askDelete('book', b.id, b.title, { n: ids.length, hours: loggedHours(ids) }, x); }, 'ghost')]);
  }

  // What a chapter is for: GATE topics, goals and the plan's reason.
  var gateIdxCache = null;
  function gateIdx() { return gateIdxCache || (gateIdxCache = PLN.gateIndex(A1.gate)); }
  function whyNeeded(r, meta) {
    return popover(function () {
      var w = PLN.whyNeeded(meta, gateIdx());
      return el('div', null, [el('p', null, [el('b', { text: 'GATE topics: ' }), w.gate.length ? w.gate.slice(0, 6).join('; ') + (w.gate.length > 6 ? ' +' + (w.gate.length - 6) + ' more' : '') : 'none']),
        el('p', null, [el('b', { text: 'Goals: ' }), w.goals.length ? w.goals.map(function (g) { return PC.GOAL_NAME[g]; }).join(', ') : 'always needed']),
        el('p', null, [el('b', { text: 'Priority: ' }), w.reason || 'set by you'])]);
    }, 'Why needed: ' + r.title);
  }

  // ---------- paste a syllabus ----------

  function openPaste(pre, opener) {
    var rows = [], dest = pre && pre.book ? 'existing' : 'new';
    openModal('Paste syllabus', function (body, api) {
      var area = el('textarea', { rows: 7, maxlength: 60000, placeholder: '1. Vector spaces\n1.1 Subspaces\n2. Linear maps\n- Kernel and image', 'aria-label': 'Pasted syllabus' });
      var tree = el('div', { className: 'pvtree', 'aria-live': 'polite' }), msg = el('p', { className: 'muted' });
      var books = planNow().books;
      var f = {
        book: select(books.map(function (b) { return { value: b.id, text: b.title }; }), pre && pre.book ? pre.book : (books[0] ? books[0].id : ''), { 'aria-label': 'Existing resource' }),
        title: el('input', { type: 'text', maxlength: 120, 'aria-label': 'New resource name' }),
        unit: select(UNIT_CHOICES, 'pages', { 'aria-label': 'What you count' }),
        lane: select([{ value: 'M', text: 'Maths' }, { value: 'P', text: 'Programming' }], 'M', { 'aria-label': 'Subject' }),
        amount: el('input', { type: 'number', min: 0, step: 'any', value: 10, 'aria-label': 'Default amount per chapter' }),
        prio: select(PRIO_CHOICES, 'essential', { 'aria-label': 'Priority' }),
        part: select([{ value: 'new', text: 'A new part' }].concat(partOptions('No part (extras)')), 'new', { 'aria-label': 'Part' })
      };
      var chips = goalChips(['gate']);
      function draw() {
        tree.textContent = '';
        var chs = []; rows.forEach(function (r, i) { if (r.level === 1) chs.push(i); });
        var nCh = chs.length, nTp = rows.length - nCh;
        msg.textContent = rows.length ? nCh + ' chapter' + (nCh === 1 ? '' : 's') + ', ' + nTp + ' topic' + (nTp === 1 ? '' : 's') + '. Fix anything below.' : 'Paste your outline above. Numbered lines become chapters. Indented or dashed lines become topics.';
        rows.forEach(function (r, i) {
          var isCh = r.level === 1;
          var name = el('input', { type: 'text', value: r.title, maxlength: 150, 'aria-label': (isCh ? 'Chapter ' : 'Topic ') + (i + 1), onchange: function (ev) { rows = OLN.rename(rows, i, ev.target.value); draw(); } });
          var btns = [];
          if (isCh) btns.push(toolBtn('chevr', 'Merge into the chapter above (becomes a topic)', function () { rows = OLN.indent(rows, i); draw(); }, chs.indexOf(i) === 0));
          else {
            btns.push(toolBtn('chevl', 'Split here (becomes a chapter)', function () { rows = OLN.outdent(rows, i); draw(); }));
            btns.push(select([{ value: '', text: 'Move to...' }].concat(chs.map(function (c) { return { value: String(c), text: rows[c].title.slice(0, 40) }; })), '', { className: 'pvmove', 'aria-label': 'Move topic to another chapter', onchange: function (ev) { if (ev.target.value) { rows = OLN.moveTopic(rows, i, Number(ev.target.value)); draw(); } } }));
          }
          btns.push(toolBtn('trash', isCh ? 'Delete this chapter and its topics' : 'Delete this topic', function () { rows = OLN.remove(rows, i); draw(); }));
          tree.appendChild(el('div', { className: 'pvrow ' + (isCh ? 'pvch' : 'pvtp') }, [name, el('span', { className: 'pvbtn' }, btns)]));
        });
      }
      area.addEventListener('input', function () { rows = OLN.parseOutline(area.value); draw(); });
      var newBox = el('div', { className: 'pvdest wide' }, [field('New resource name', f.title, true), field('What you count', f.unit), field('Subject', f.lane)]);
      var oldBox = el('div', { className: 'pvdest wide' }, [field('Add to the end of', f.book, true)]);
      function sync() { newBox.hidden = dest !== 'new'; oldBox.hidden = dest !== 'existing'; }
      var pick = select([{ value: 'new', text: 'A new resource' }, { value: 'existing', text: 'An existing resource' }], dest, { 'aria-label': 'Where to add' });
      pick.onchange = function () { dest = pick.value; sync(); };
      sync();
      var form = el('form', { onsubmit: function (ev) {
        ev.preventDefault();
        var chaps = OLN.toChapters(rows);
        if (!chaps.length) { showMsg('There is nothing to add yet.'); return; }
        var d = { amount: f.amount.value, tag: f.prio.value, goals: goalsPicked(chips), part: f.part.value, lane: dest === 'new' ? f.lane.value : (PC.LANE_OF[f.book.value] || 'M'), partTitle: dest === 'new' ? f.title.value : (bookObj(f.book.value) || {}).title };
        if (dest === 'new') { d.newBook = { title: f.title.value, unit: f.unit.value, lane: f.lane.value }; d.unit = f.unit.value; }
        else { d.book = f.book.value; d.unit = (bookObj(d.book) || {}).unit || 'pages'; d.ids = bookItems(d.book).map(function (i) { return i.id; }); }
        var r = OLN.importInto(PLN, state.plan, state.customTopics, chaps, d, partList(d.lane).map(function (b) { return b.id; }));
        if (!r.ok) { showMsg(r.error); return; }
        state.customTopics = r.customTopics; api.close();
        syllabusTab = 'books'; syllabusOpen = r.bookId;
        savePlan(r.overlay, chaps.length + ' chapter' + (chaps.length === 1 ? '' : 's') + ' added.');
      } }, [el('label', { className: 'wide' }, ['Your syllabus', area]), msg, tree,
        field('Add it to', pick, true), newBox, oldBox,
        field('Default amount per chapter', f.amount), field('Priority', f.prio), field('Part', f.part),
        el('div', { className: 'wide' }, [el('span', { className: 'lbl', text: 'Goals (none ticked: always needed)' }), el('div', { className: 'row' }, chips)]),
        el('div', { className: 'dactions' }, [el('button', { type: 'button', text: 'Cancel', onclick: api.close }), el('button', { type: 'submit', className: 'primary', text: 'Add' })])]);
      append(body, form); draw();
    }, { opener: opener, cls: 'widedlg' });
  }

  // ---------- shift plan ----------

  function shiftChip() {
    var w = planNow().shiftWeeks || 0;
    return w ? el('span', { className: 'chip changed', text: 'Shifted ' + PLN.shiftText(w) }) : '';
  }
  function openShift(opener) {
    openModal('Shift plan', function (body, api) {
      var w = state.plan.shiftWeeks || 0;
      var inp = el('input', { type: 'number', step: 1, min: -520, max: 520, value: w, 'aria-label': 'Weeks to shift' }), out = el('b', { className: 'shiftout', text: PLN.shiftText(w) });
      function upd() { var n = Math.round(Number(inp.value)); out.textContent = PLN.shiftText(isFinite(n) ? n : 0); }
      inp.addEventListener('input', upd);
      append(body, [el('p', { className: 'muted' }, ['Move every part that can move, later (+) or earlier (-), by whole weeks. ', popover('Fixed dates such as exams and competitions never move. A part with a fixed start date stays too. Your own deadlines move only if you ticked "Moves with the plan".', 'About shifting')]),
        el('div', { className: 'row' }, [toolBtn('chevl', 'One week earlier', function () { inp.value = Number(inp.value || 0) - 1; upd(); }), field('Weeks', inp), toolBtn('chevr', 'One week later', function () { inp.value = Number(inp.value || 0) + 1; upd(); }), out]),
        el('div', { className: 'dactions' }, [textBtn('Reset shift', function () { api.close(); savePlan(PLN.setShift(state.plan, 0), 'Shift reset.'); }), el('button', { type: 'button', text: 'Cancel', onclick: api.close }),
          el('button', { type: 'button', className: 'primary', text: 'Apply', onclick: function () {
            var n = Math.round(Number(inp.value));
            if (!isFinite(n) || n < -520 || n > 520) { showMsg('Enter whole weeks, for example 2 or -1.'); return; }
            api.close(); savePlan(PLN.setShift(state.plan, n), n ? 'Plan shifted ' + PLN.shiftText(n) + '.' : 'Shift reset.');
          } })])]);
    }, { opener: opener });
  }
  function shiftButton() { return el('button', { type: 'button', className: 'small', text: 'Shift plan', onclick: function (ev) { openShift(ev.currentTarget); } }); }

  // ---------- advice: chapters in no part, chapters to check ----------

  function neededRow(today) {
    var byId = {}; PC.itemList(state, today, { scope: 'all' }).forEach(function (r) { byId[r.id] = r; });
    return function (it) { var r = byId[it.id]; return !!r && !r.userSkip && !r.goalOff && !r.project && !r.track; };
  }
  function coverageCard(today) {
    var list = PLN.coverage(planNow(), neededRow(today));
    if (!list.length) return '';
    return el('details', { className: 'tablebox warnbox', open: true }, [el('summary', { 'data-key': 'coverage', text: list.length + ' chapter' + (list.length === 1 ? ' is' : 's are') + ' in no part' }),
      el('p', { className: 'muted', text: 'They wait in the extras at the end. Give them a part so they get a date.' }),
      el('ul', { className: 'plain' }, list.slice(0, 40).map(function (c) { return el('li', null, [PC.itemLabel(c.id), ' ', el('span', { className: 'muted', text: c.why })]); })),
      list.length > 40 ? el('p', { className: 'muted', text: '+' + (list.length - 40) + ' more' }) : '',
      textBtn('Add to a part', function (b) { openAssign(list.map(function (c) { return c.id; }), b); })]);
  }
  function openAssign(ids, opener) {
    openModal('Add to a part', function (body, api) {
      var sel = select(partOptions('Pick a part').concat([{ value: '__new', text: 'A new part' }]), '', { 'aria-label': 'Part' });
      append(body, [el('p', { className: 'muted', text: ids.length + ' chapter' + (ids.length === 1 ? '' : 's') + ' will go into the part you pick.' }), field('Part', sel, true),
        el('div', { className: 'dactions' }, [el('button', { type: 'button', text: 'Cancel', onclick: api.close }), el('button', { type: 'button', className: 'primary', text: 'Add', onclick: function () {
          if (!sel.value) { showMsg('Pick a part first.'); return; }
          if (sel.value === '__new') {
            api.close();
            var first = planNow().items.filter(function (i) { return i.id === ids[0]; })[0] || {};
            var r = PLN.addPart(state.plan, { title: 'New part', lane: PC.LANE_OF[first.book] || 'M', items: ids }, partList(PC.LANE_OF[first.book] || 'M').map(function (b) { return b.id; }));
            savePlan(r.overlay, 'Part added. Rename it with Edit.'); return;
          }
          var ov = state.plan; ids.forEach(function (id) { ov = PLN.assign(ov, id, sel.value); });
          api.close(); savePlan(ov, 'Added.');
        } })])]);
    }, { opener: opener });
  }
  function checkTheseCard(today) {
    var tags = {}; PC.itemList(state, today, { scope: 'all' }).forEach(function (r) { tags[r.id] = r.userSkip ? 'skip' : r.tag; });
    var list = PLN.checkThese(planNow(), gateIdx(), function (it) { return tags[it.id]; });
    if (!list.length) return '';
    return el('details', { className: 'tablebox' }, [el('summary', { 'data-key': 'check-these', text: 'Check these (' + list.length + ')' }),
      el('p', { className: 'muted' }, ['Must-do chapters that no GATE topic needs. ', popover('They serve only Quant, AI/ML or SWE goals. This is advice only. Nothing is cut unless you press Mark as Extra.', 'About Check these')]),
      el('ul', { className: 'plain' }, list.map(function (it) {
        return el('li', null, [el('b', { text: PC.itemLabel(it.id) }), ' ' + (it.goals || []).map(function (g) { return PC.GOAL_NAME[g]; }).join(', ') + ' ',
          textBtn('Mark as Extra', function () { var r = PC.setPriority(state, it.id, 'stretch', ''); if (r.ok) { state.priorities = r.priorities; commit('Marked as Extra.'); } }), ' ',
          textBtn('Keep', function () { savePlan(PLN.keepItem(state.plan, it.id), 'Kept as Must-do.'); }, 'ghost')]);
      }))]);
  }

  function restoreCard() {
    var list = (state.plan && state.plan.deleted) || [], names = { book: 'Resource', item: 'Chapter', part: 'Part', topic: 'Topic' };
    return el('div', { className: 'card' }, [el('div', { className: 'cardhead' }, [el('h4', { text: 'Restore deleted' }), popover('Deleted resources, chapters, topics and parts are only hidden. Your logs and progress are kept. Restore puts one back where it was.', 'About restoring')]),
      list.length ? el('ul', { className: 'plain' }, list.map(function (d) {
        return el('li', null, [el('b', { text: d.name || d.id }), ' ' + names[d.kind] + (d.at ? ', deleted ' + d.at : '') + ' ',
          textBtn('Restore', function () { savePlan(PLN.restore(state.plan, d.kind, d.id), (d.name || d.id) + ' restored.'); })]);
      })) : el('p', { className: 'muted', text: 'Nothing deleted.' })]);
  }

  var syllabusOpen = '';
  function subjectCard(id, title, pct, counts, sub) {
    var on = syllabusOpen === id;
    return el('button', { type: 'button', className: 'subj' + (on ? ' on' : ''), 'aria-expanded': on ? 'true' : 'false', 'aria-label': title + ': ' + counts + '. ' + (on ? 'Close' : 'Open') + ' its chapters', onclick: function () { syllabusOpen = on ? '' : id; render(); } }, [
      CH.ring(pct / 100, { size: 64, center: pct + '%', label: pct + ' percent' }),
      el('span', { className: 'sbody' }, [el('b', { className: 'sname', text: title }), el('span', { className: 'scount', text: counts }), el('span', { className: 'ssub', text: sub }), meter(pct, pct >= 100 ? 'ok' : 'thin')])]);
  }
  function viewSyllabus(today) {
    var pr = derived(today).p, books = PC.syllabusBooks(state, today, { projection: pr }), itemsById = {};
    pr.items.forEach(function (i) { itemsById[i.id] = i; });
    var shown = books.filter(function (b) { return b.counts.needed > 0 || b.custom; }), hidden = books.filter(function (b) { return b.counts.needed === 0 && !b.custom; });
    var needed = 0, done = 0;
    shown.forEach(function (b) { needed += b.counts.needed; done += b.counts.done; });
    var out = [pagehead('Syllabus', done + ' of ' + needed + ' chapters done'),
      seg([{ value: 'books', text: 'Books' }, { value: 'parts', text: 'Parts' }], syllabusTab, function (v) { syllabusTab = v; render(); }, 'Syllabus view', 'tab')];
    if (syllabusTab === 'parts') return out.concat(partsTab(today));
    out.push(el('div', { className: 'row ptop' }, [textBtn('Add resource', function (b) { openBookEditor(null, b); }, 'primary'), textBtn('Paste syllabus', function (b) { openPaste({}, b); })]));
    out.push(checkTheseCard(today));
    out.push(revisionBox(today));
    // One card per subject: a ring, the counts and a bar. Open a card to see its chapters.
    var cardsRow = [], gateOn = PC.gateOn(state.settings), gsecs = null, gtotal = 0, gdone = 0;
    if (gateOn) {
      gsecs = PC.gateTopics(state, today, { items: pr.items });
      gsecs.forEach(function (x) { gtotal += x.count; gdone += x.done; });
      cardsRow.push(subjectCard('gate', 'GATE CS syllabus', gtotal ? Math.round(gsecs.reduce(function (a, x) { return a + x.pct * x.count; }, 0) / gtotal) : 0, gdone + ' of ' + gtotal + ' topics done', gsecs.length + ' subjects'));
    }
    shown.forEach(function (b) { cardsRow.push(subjectCard(b.id, b.title, b.pct, b.counts.done + ' of ' + b.counts.needed + ' ' + b.rowWord + ' done', b.counts.essential + ' must-do')); });
    out.push(el('div', { className: 'subjects' }, cardsRow));
    if (syllabusOpen === 'gate' && gateOn) {
      var gd = gateSection(today, pr.items); out.push(gd); gd.open = true; gd._build();
    }
    shown.forEach(function (b) {
      if (b.id !== syllabusOpen) return;
      var holder = el('div', { className: 'chapters' });
      var det = el('details', { className: 'bookbox', open: true }, [bookSummary(b)]);
      lazy(det, function () {
        var info = [];
        if (b.caution) info.push(noteBox(b.caution));
        info.push(el('p', { className: 'muted' }, [b.edition ? 'Edition: ' + b.edition + '. ' : '', 'Source: ', link('link', b.source), '.']));
        append(det, el('p', { className: 'muted mini' }, ['About this book ', popover(function () { return info; }, 'About ' + b.title)]));
        append(det, bookTools(b));
        if (!b.rows.length) append(det, el('p', { className: 'muted', text: 'No chapters yet. Add one, or paste a syllabus.' }));
        b.rows.forEach(function (r) { holder.appendChild(chapterRow(r, itemsById, today, b.rows)); });
        append(det, holder);
        if (b.skipped.length) {
          append(det, el('details', { className: 'notneeded' }, [el('summary', { 'data-key': 'skip-' + b.id, text: 'Not needed (' + b.skipped.length + ')' }),
            el('ul', { className: 'plain' }, b.skipped.map(function (r) { return el('li', null, [el('b', { text: r.title + ': ' }), r.override === 'skip' ? 'You skipped it' + (r.overrideReason ? ': ' + r.overrideReason : '.') : itemMeta[r.id].tagReason, priorityControl(r)]); }))]));
        }
      });
      out.push(det); det._build();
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
    out.push(el('details', { className: 'tablebox' }, [el('summary', { text: 'How scores work' }),
      el('p', { className: 'muted', text: 'Score out of 12. 10 or more: move on. 8 to 9: move on and revise. Below 8: stay.' }),
      table(['Criterion', '0', '1', '2'], D.rubric.map(function (r) { return [r.criterion].concat(r.levels); }))]));
    return out;
  }

  function hoursOf(text) { var m = /^\s*(\d+(?:\.\d+)?)/.exec(String(text || '')); return m ? Number(m[1]) : 0; }

  // "This week, day by day": the same targets as above laid over the days. A study task (chapter, lectures, exercises, problems) is done
  // when your logged units cover it, so ticking it opens Log session with the item, units and hours filled in. Drills, the Sunday review,
  // the GATE aptitude set and your own tasks are plain ticks stored in state.planner.
  function logPrefill(t) {
    if (t.slice) return { itemId: t.itemId, count: t.amount, hours: t.hours, exercises: t.exercises || '' };   // one day's piece of a weekly target
    var sh = targetShape(t), left = Math.max(0, sh.goal - sh.done), frac = sh.goal > 0 ? Math.min(1, left / sh.goal) : 1;
    return { itemId: t.itemId, count: Math.max(1, Math.ceil(left)), hours: Math.max(0.25, Math.round(t.hours * frac * 4) / 4), exercises: t.exercises ? Math.round(t.exercises * frac) : '' };
  }
  // ---------- Study log: month at a glance, speed, units this week, a short entry list ----------

  function monthDots(today, month) {
    var by = {};
    state.logs.forEach(function (l) { if (S.isISO(l.date) && l.date.slice(0, 7) === month) by[l.date] = (by[l.date] || 0) + num(l.hours, 0); });
    var cells = [];
    for (var d = 1; d <= 31; d++) {
      var iso = month + '-' + ('0' + d).slice(-2);
      if (!S.isISO(iso) || iso.slice(0, 7) !== month) break;
      var h = round1(by[iso] || 0), lv = h <= 0 ? 0 : h <= 1 ? 1 : h <= 2 ? 2 : h <= 4 ? 3 : 4;
      cells.push(el('span', { className: 'dot l' + lv + (iso > today ? ' future' : '') + (iso === today ? ' today' : ''), title: iso + ': ' + h + ' h', 'data-d': String(d) }));
    }
    return el('div', { className: 'dots', role: 'img', 'aria-label': 'Hours per day this month: ' + Object.keys(by).length + ' days with study' }, cells);
  }
  function speedRows(today) {
    var rows = [];
    allBooks().forEach(function (b) {
      var r = PC.rateFor(state, b.id, today);
      if (!r.sessions) return;
      var k = PC.RATES[b.id] && PC.RATES[b.id].pagesPerUnit ? PC.RATES[b.id].pagesPerUnit : 1;
      var dates = state.logs.filter(function (l) { return l.itemId && itemMeta[l.itemId] && itemMeta[l.itemId].book === b.id && S.isISO(l.date) && l.date <= today; }).map(function (l) { return l.date; }).sort();
      var trend = dates.filter(function (d, j) { return dates.indexOf(d) === j; }).map(function (d) { return PC.rateFor(state, b.id, d).perHour * k; });
      var plan = r.defaultRate * k, used = r.perHour * k, ratio = plan > 0 ? used / plan : 1;
      rows.push(el('div', { className: 'speedrow' }, [el('span', { className: 't', text: b.title }), CH.sparkline(trend, { label: 'Speed trend for ' + b.title, width: 90 }),
        el('span', { className: 'm', text: round1(used) + ' /h of ' + round1(plan) + ' planned' }), chipc(ratio >= 1.05 ? 'Faster' : ratio < 0.9 ? 'Slower' : 'On plan', ratio >= 1.05 ? 'ok' : ratio < 0.9 ? 'medium' : 'done')]));
    });
    return rows;
  }
  function weekUnitsCard(today) {
    var mon = S.weekStart(today), wt = PC.weeklyTargets(state, mon, today), kids = [];
    if (wt.beforeStart || wt.exam || !wt.targets.length) return el('p', { className: 'muted', text: wt.exam ? 'Exam week.' : 'Nothing planned this week.' });
    D.lanes.forEach(function (ln) {
      var list = wt.targets.filter(function (t) { return t.lane === ln.id; });
      if (!list.length) return;
      kids.push(el('h5', { text: PC.laneName(ln.id) }));
      list.forEach(function (t) {
        var sh = targetShape(t), auto = today + '|' + t.key, has = L.autoLogs(state, auto).length > 0, done = t.status === 'done' || has;
        var cb = el('input', { type: 'checkbox', checked: done, 'aria-label': 'Mark done: ' + taskLine(t), onchange: function (ev) {
          if (ev.target.checked) { tickOn(t, today, today); return; }
          if (has) { undoAuto(auto); return; }
          ev.target.checked = true; toast('This comes from your logged sessions. Delete them below to undo.');
        } });
        kids.push(el('div', { className: 'urow' + (done ? ' done' : '') }, [el('label', { className: 'check' }, [cb, el('span', { className: 'tt', text: taskLine(t) })]), el('span', { className: 'm', text: sh.done + ' of ' + sh.goal + ' ' + sh.unit })]));
      });
    });
    return el('div', null, kids);
  }

  function openEntry(l, opener) {
    openModal('Edit entry', function (body, api) {
      var f = { date: el('input', { type: 'date', value: l.date, required: true }), hours: el('input', { type: 'number', min: 0, max: 24, step: 0.25, value: l.hours, required: true }),
        hHours: el('input', { type: 'number', min: 0, max: 24, step: 0.25, value: blankNum(l.hHours) }), notes: el('input', { type: 'text', maxlength: 1000, value: l.notes || '' }) };
      append(body, el('form', { className: 'row', onsubmit: function (ev) {
        ev.preventDefault();
        var h = num(f.hours.value, null), hh = num(f.hHours.value, 0);
        if (!S.isISO(f.date.value) || h === null || h < 0 || h > 24) { showMsg('Enter a valid date and hours from 0 to 24.'); return; }
        if (hh < 0 || hh > h) { showMsg('Hard hours must be between 0 and the total hours.'); return; }
        state.logs = state.logs.map(function (x) { return x === l ? Object.assign({}, x, { date: f.date.value, hours: h, hHours: hh, notes: f.notes.value.trim() }) : x; });
        api.close(); commit('Entry saved.');
      } }, [field('Date', f.date), field('Hours', f.hours), field('Hard hours', f.hHours), field('Notes', f.notes, true),
        el('div', { className: 'dactions' }, [el('button', { type: 'button', className: 'danger', text: 'Delete', onclick: function () {
          if (!root.confirm('Delete this log entry?')) return;
          state.logs = state.logs.filter(function (x) { return x !== l; }); api.close(); commit('Entry deleted.');
        } }), el('button', { type: 'submit', className: 'primary', text: 'Save' })])]));
    }, { opener: opener });
  }
  function entryRows(logs) {
    return el('ul', { className: 'entries' }, logs.slice(0, 60).map(function (l) {
      var units = ['pages', 'exercises', 'problems', 'lectures', 'chapters'].filter(function (k) { return l[k] !== undefined; }).map(function (k) { return l[k] + ' ' + (k === 'exercises' ? 'questions' : k); })
        .concat(Object.keys(l.counts || {}).map(function (k) { return l.counts[k] + ' ' + k; })).join(', ');
      var what = l.itemId && itemMeta[l.itemId] ? PC.itemLabel(l.itemId) : (l.topic || (l.lane === 'other' ? 'Other' : PC.laneName(l.lane)));
      return el('li', null, [el('span', { className: 'ed mono', text: String(l.date).slice(5) }), el('span', { className: 'et', text: what + (units ? ' \u00b7 ' + units : '') }), el('span', { className: 'eh mono', text: round1(num(l.hours, 0)) + ' h' }),
        el('button', { type: 'button', className: 'tb', 'aria-label': 'Edit entry ' + l.date + ' ' + what, onclick: function (ev) { openEntry(l, ev.currentTarget); } }, CH.icon('edit'))]);
    }));
  }

  function viewLog(today) {
    var month = today.slice(0, 7), mr = PC.monthlyReport(state, month, today), frac = mr.targetHours > 0 ? mr.hours / mr.targetHours : 0;
    var logs = state.logs.filter(function (l) { return S.isISO(l.date); }).sort(byDate).reverse();
    var out = [pagehead('Study log', 'Your sessions', el('button', { type: 'button', className: 'small primary', text: '+ Log session', onclick: function (ev) { openLog(ev.currentTarget); } }))];
    var speed = speedRows(today);
    out.push(el('div', { className: 'cards' }, [
      cardOf('This month', el('div', { className: 'monthbox' }, [CH.ring(frac, { size: 84, center: round1(mr.hours) + ' h', label: round1(mr.hours) + ' of ' + mr.targetHours + ' hours this month' }),
        el('div', null, [el('div', { className: 'rs', text: mr.targetHours ? round1(mr.hours) + ' of ' + mr.targetHours + ' h' : round1(mr.hours) + ' h' }), el('div', { className: 'rs', text: round1(mr.hHours) + ' hard h' }), monthDots(today, month)])]), '',
        popover('Each dot is a day. A darker dot is more hours.', 'About the dots')),
      cardOf('Speed against plan', speed.length ? el('div', null, speed) : el('p', { className: 'muted', text: 'Log sessions with a chapter to see speed.' }), '',
        popover('Pages per hour for page books, otherwise the chapter unit per hour. Your own speed takes over from the plan figure over 6 sessions per book.', 'About speed'))]));
    out.push(el('div', { className: 'cards' }, [el('div', { className: 'card span2' }, [el('div', { className: 'cardhead' }, [el('h4', { text: 'Units this week' }), popover('A tick logs what is left of that target for today. Un-tick to undo it.', 'About units this week')]), weekUnitsCard(today)])]));
    var det = el('details', { className: 'tablebox entrybox' }, [el('summary', { 'data-key': 'entries', text: 'Entries (' + logs.length + ')' })]);
    lazy(det, function () {
      append(det, logs.length ? entryRows(logs) : empty('No entries yet.'));
      if (logs.length > 60) append(det, el('p', { className: 'muted mini', text: 'Showing the latest 60 of ' + logs.length + '. All are kept and exported.' }));
    });
    out.push(det);
    out.push(el('p', { className: 'linkline' }, [el('a', { className: 'chip tint', href: '#reports', text: 'Weekly and monthly summary: Reports' })]));
    return out;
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
      notes: el('input', { type: 'text', maxlength: 500 }),
      moves: el('input', { type: 'checkbox' })
    };
    var form = el('form', { onsubmit: function (ev) {
      ev.preventDefault();
      if (!S.isISO(f.date.value) || !f.title.value.trim()) { showMsg('Enter a title and a valid date.'); return; }
      if (f.url.value && !safeUrl(f.url.value)) { showMsg('Link must start with http:// or https://.'); return; }
      state.customDeadlines.push({ id: 'C-' + uid(), title: f.title.value.trim(), date: f.date.value, url: f.url.value.trim(), status: 'watching', notes: f.notes.value.trim(), moves: f.moves.checked });
      commit('Deadline added.');
    } }, [field('Title', f.title), field('Date', f.date), field('Link', f.url), field('Notes', f.notes), el('label', { className: 'check' }, [f.moves, 'Moves with the plan']),
      el('button', { type: 'submit', text: 'Add deadline' })]);

    return [el('h2', { text: 'Deadlines' }),
      el('p', { className: 'muted', text: '[VERIFY] = date is from a past cycle or estimated. Open the link and correct the date each year. Busy periods never move these.' }),
      table(['Date', 'Left', 'Deadline', 'Kind', 'Links', 'Action', 'Status', 'Notes', 'Plan', ''], list.map(function (d) {
        var left = d.date ? S.diffDays(d.date, today) : null;
        var leftCell = left === null ? 'weekly' : left < 0 ? flag('PASSED') : [String(left) + ' d', left <= 14 ? [' ', flag('ALERT')] : ''];
        return [
          el('input', { type: 'date', value: d.rawDate !== undefined ? d.rawDate : (d.date || ''), 'aria-label': 'Date ' + d.id, onchange: function (ev) {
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
          d.seeded ? '' : el('label', { className: 'check' }, [el('input', { type: 'checkbox', checked: !!d.moves, 'aria-label': 'Moves with the plan: ' + d.title, onchange: function (ev) { patch(d, 'moves', ev.target.checked); } }), 'Moves with the plan']),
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

  // Score logging: one short row. Used on Metrics and Milestones.
  function scoreForm(today) {
    var f = {
      kind: select(METRICS.map(function (m) { return { value: m.kind, text: m.title }; }), 'cf'),
      date: el('input', { type: 'date', value: today, required: true }),
      value: el('input', { type: 'number', step: 'any', required: true, 'aria-label': 'Value' }),
      note: el('input', { type: 'text', maxlength: 200, placeholder: 'Name (optional)', 'aria-label': 'Name' })
    };
    f.kind.setAttribute('aria-label', 'Score type'); f.date.setAttribute('aria-label', 'Date');
    return el('form', { className: 'scoreform', onsubmit: function (ev) {
      ev.preventDefault();
      var v = num(f.value.value, null);
      if (!S.isISO(f.date.value) || v === null) { showMsg('Enter a valid date and number.'); return; }
      state.metrics.push({ id: uid(), kind: f.kind.value, date: f.date.value, value: v, note: f.note.value.trim() });
      commit('Score added.');
    } }, [f.kind, f.value, f.date, f.note, el('button', { type: 'submit', className: 'primary', text: 'Add' })]);
  }
  function viewMetrics(today) {
    var out = [pagehead('Metrics', 'Scores over time'), cardOf('Log a score', [scoreForm(today)], '', popover('Codeforces rating, Zetamac score or a mock test in %. The year goals on Milestones read these. Test scores from Log session are listed here too.', 'About scores'))];
    var charts = [];
    METRICS.forEach(function (m) {
      var pts = PC.metricSeries(state, m.kind);
      var kids = [pts.length >= 2 ? CH.line(pts, { label: m.title }) : empty(pts.length ? 'Add one more score to see a line.' : 'No scores yet.')];
      if (pts.length) {
        kids.push(el('details', { className: 'tablebox' }, [el('summary', { 'data-key': 'ms-' + m.kind, text: 'Entries (' + pts.length + ')' }), table(['Date', 'Value', 'Name', ''], pts.slice().reverse().map(function (p) {
          return [p.date, String(p.value), String(p.note || '') + (p.source === 'test' ? ' (from Log session)' : ''), el('button', { type: 'button', className: 'small', text: 'Delete', onclick: function () {
            if (!root.confirm('Delete this entry?')) return;
            if (p.source === 'test') state.testScores = state.testScores.filter(function (x) { return x.id !== p.id; });
            else state.metrics = state.metrics.filter(function (x) { return x !== p.ref; });
            commit('Entry deleted.');
          } })];
        }))]));
      }
      charts.push(cardOf(m.title, kids));
    });
    out.push(el('div', { className: 'cards' }, charts));

    // Custom score tracks (v14)
    out.push(el('h3', { text: 'Your score tracks' }));
    var tracks = state.scoreTracks || [];
    if (tracks.length) {
      tracks.forEach(function (tr) {
        var pts = tr.entries ? tr.entries.map(function (e) { return { id: e.id, date: e.date, value: Number(e.value), note: e.note || '' }; }) : [];
        var kids2 = [
          el('div', { className: 'cardhead' }, [el('h4', { text: tr.name + (tr.type === 'percentage' ? ' (%)' : '') }),
            el('button', { type: 'button', className: 'small', text: '+ Entry', onclick: function (ev) { openAddTrackEntry(tr, ev.currentTarget); } }),
            el('button', { type: 'button', className: 'roundbtn plain', 'aria-label': 'Edit track', onclick: function (ev) { openTrackEditor(tr, ev.currentTarget); } }, CH.icon('edit'))
          ]),
          pts.length >= 2 ? el('div', { className: 'chartwrap' }, CH.line(pts, { label: tr.name })) : el('p', { className: 'muted', text: 'Add at least 2 entries to see a chart.' })
        ];
        if (pts.length) {
          var t2 = L.trend(pts), txt = t2 ? (t2.diff > 0 ? '+' : '') + t2.diff + (tr.type === 'percentage' ? '%' : '') : '';
          kids2.push(el('p', { className: 'muted', text: 'Latest: ' + pts[pts.length - 1].value + (tr.type === 'percentage' ? '%' : '') + (txt ? ' (' + txt + ')' : '') + (L.notImproving(pts) ? ' — not improving' : '') }));
          kids2.push(el('details', { className: 'tablebox' }, [el('summary', { 'data-key': 'tr-' + tr.id, text: 'Entries (' + pts.length + ')' }), table(['Date', 'Value', 'Note', ''], pts.slice().reverse().map(function (p) {
            return [p.date, String(p.value), String(p.note || ''), el('button', { type: 'button', className: 'small', text: 'Delete', onclick: function () {
              if (!root.confirm('Delete this entry?')) return;
              state.scoreTracks = state.scoreTracks.map(function (t) { return t.id === tr.id ? Object.assign({}, t, { entries: (t.entries || []).filter(function (e) { return e.id !== p.id; }) }) : t; });
              commit('Entry deleted.');
            } })];
          }))]));
        }
        out.push(el('div', { className: 'card' }, kids2));
      });
    } else {
      out.push(empty('No tracks yet. Use "Add track" to create one.'));
    }
    out.push(el('div', { className: 'dactions' }, el('button', { type: 'button', className: 'primary', text: 'Add track', onclick: function (ev) { openTrackEditor(null, ev.currentTarget); } })));

    var exits = PC.testScoresOf(state).filter(function (t) { return t.kind === 'exit'; }).sort(byDate).reverse();
    out.push(el('details', { className: 'tablebox' }, [el('summary', { 'data-key': 'exit-scores', text: 'Exit test scores (' + exits.length + ')' }), exits.length ? table(['Date', 'Test', 'Score', 'Pass mark', 'Result', ''], exits.map(function (t) {
      var min = PC.exitMinOf(t.blockId);
      return [t.date, PC.blockName(t.blockId) + (t.note ? ' (' + t.note + ')' : ''), t.score + '%', min === null ? '' : min + '%', min !== null && t.score >= min ? chip('done') : chip('behind'), el('button', { type: 'button', className: 'small', text: 'Delete', onclick: function () {
        if (!root.confirm('Delete this score?')) return;
        state.testScores = state.testScores.filter(function (x) { return x.id !== t.id; });
        commit('Score deleted.');
      } })];
    })) : el('p', { className: 'muted', text: 'None yet. Use Log session, Test score.' })]));
    out.push(el('p', { className: 'linkline' }, [el('a', { className: 'chip tint', href: '#milestones', text: 'Year goals: Milestones' })]));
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

  var HIDE_LIST = L.PAGES.filter(function (p) { return p[0] !== 'dashboard' && p[0] !== 'settings'; }).map(function (p) { return [p[0], p[1]]; });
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
    rows.push(srow('Shift plan', el('span', { className: 'row' }, [shiftChip(), shiftButton()]), popover('Moves every part that can move by whole weeks. Exams and other fixed dates stay. Reset it in the same popup.', 'About shifting')));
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
  function chipDays(label, on, onsave) {
    return el('div', { className: 'chips wkchips', role: 'group', 'aria-label': label }, WEEKDAYS.map(function (d, i) {
      var yes = on.indexOf(i) >= 0;
      return el('button', { type: 'button', className: 'chip' + (yes ? ' on' : ''), 'aria-pressed': yes ? 'true' : 'false', text: d, onclick: function () {
        onsave(yes ? on.filter(function (x) { return x !== i; }) : on.concat([i]).sort(function (a, b) { return a - b; }));
      } });
    }));
  }
  // Your own units for Log session: a name each, such as "Whole exercise sets".
  function unitsRow() {
    var st = state.settings, list = st.units || [], inp = el('input', { type: 'text', maxlength: 30, placeholder: 'New unit', 'aria-label': 'New unit name' });
    function add() {
      var t = inp.value.trim();
      if (!t) return;
      if (list.indexOf(t) >= 0) { showMsg('That unit is already there.'); return; }
      if (list.length >= 8) { showMsg('At most 8 units.'); return; }
      st.units = list.concat([t]); commit('Unit added.');
    }
    inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); add(); } });
    return srow('Your units', el('div', { className: 'unitedit' }, [el('div', { className: 'chips' }, list.map(function (u) {
      return el('span', { className: 'chip tint' }, [u, ' ', el('button', { type: 'button', className: 'tb', 'aria-label': 'Remove unit ' + u, onclick: function () { st.units = list.filter(function (x) { return x !== u; }); commit('Unit removed.'); } }, CH.icon('close'))]);
    })), el('div', { className: 'fieldrow' }, [inp, el('button', { type: 'button', className: 'small', text: 'Add', onclick: add })])]),
      popover('Shown as number fields in Log session, next to pages and questions. Old entries keep their amounts when you remove a unit.', 'About your units'));
  }
  function settingsHabits() {
    var st = state.settings;
    var days = srow('Study days', chipDays('Study days', L.studyDaysOf(st), function (list) {
      if (!list.length) { showMsg('Keep at least one study day.'); return; }
      st.studyDays = list; commit('Saved');
    }), popover('Each weekly target is spread over these days, so every study day has a task. You can still remove or move a task.', 'About study days'));
    return el('div', { className: 'card' }, [days, unitsRow()].concat(L.HABITS.map(function (h) {
      var on = st.habits[h.id] || [];
      return srow(h.name, el('div', { className: 'chips wkchips', role: 'group', 'aria-label': h.name + ' days' }, WEEKDAYS.map(function (d, i) {
        var yes = on.indexOf(i) >= 0;
        return el('button', { type: 'button', className: 'chip' + (yes ? ' on' : ''), 'aria-pressed': yes ? 'true' : 'false', text: d, onclick: function () {
          var list = yes ? on.filter(function (x) { return x !== i; }) : on.concat([i]).sort(function (a, b) { return a - b; });
          st.habits[h.id] = list; commit();
        } });
      })), h.id === 'ga' ? popover('Runs only while GATE is on, from the start of the aptitude period until the exam.', 'About the aptitude set') : '');
    })));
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
    var kids = [installSection(), restoreCard(), el('div', { className: 'card' }, [el('div', { className: 'cardhead' }, [el('h4', { text: 'Backup' }), popover('Your data lives only in this browser. Export a backup every week.', 'About backups')])]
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
  function hoursText(h) { return (Math.round(h * 100) / 100) + ' h'; }
  function taskFacts(t) {
    var s = targetShape(t), rows = [['Goal', s.goal + ' ' + s.unit], ['Done', s.done + ' ' + s.unit]];
    if (t.exercises) rows.push(['Exercises', String(t.exercises)]);
    rows.push(['Time', 'about ' + hoursText(t.hours)]);
    if (t.slice && t.slice.p > 1) rows.push(['Part', (t.slice.k + 1) + ' of ' + t.slice.p + ' this week']);
    var kids = [el('dl', null, rows.map(function (r) { return [el('dt', { text: r[0] }), el('dd', { text: r[1] })]; }))];
    var pp = /pp\. [\d-]+/.exec(t.text); if (pp) kids.push(el('p', { className: 'muted', text: pp[0] }));
    return kids;
  }
  // Which tasks sit on which day this week, before your changes: study tasks laid over the days, habits on their weekdays, tests on the day the block ends.
  function weekModel(today, mon, wt) {
    var byKey = {}, natural = {}, busyBy = {}, projEnd = {}, blocked = [], busies = [];
    derived(today).p.blocks.forEach(function (b) { projEnd[b.id] = b.likely.end; });
    var gate = deadlines().filter(function (d) { return d.id === gateIds().main; })[0];
    var i;
    for (i = 0; i < 7; i++) { busies.push(busyOn(S.addDays(mon, i)) || (wt.exam ? { label: 'Exam week' } : null)); blocked.push(!!busies[i]); }
    // Each weekly target is cut into pieces over your study days (Settings, Habits), at most 4 h a piece, so every study day has a task.
    var spread = L.spreadWeek(wt.targets, L.studyDaysOf(state.settings), blocked);
    for (i = 0; i < 7; i++) {
      var day = S.addDays(mon, i), busy = busies[i], keys = [];
      spread[i].forEach(function (pc) {
        var t = Object.assign({}, pc.target, { key: pc.key, hours: pc.hours, amount: pc.amount, units: pc.units, exercises: pc.exercises, done: pc.done, status: pc.status, slice: { k: pc.k, p: pc.p }, weekKey: pc.target.key });
        byKey[t.key] = { kind: 'study', t: t }; keys.push(t.key);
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
      doneAll = t.status === 'done' || has; line = taskLine(t) + ' \u00b7 ' + hoursText(t.hours);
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
        tbtn('plus', 'Add a task on ' + DAY_NAMES[i], function () { addDay = addDay === day ? '' : day; render(); }),
        el('button', { type: 'button', className: 'tb', 'aria-label': 'More for ' + DAY_NAMES[i], 'aria-haspopup': 'menu', onclick: function (ev) {
          openMenu(ev.currentTarget, DAY_NAMES[i] + ' ' + day.slice(5), [{ label: rest ? 'Make it a normal day' : 'Rest day', fn: function () { state = L.setRest(state, day, !rest); commit(); } }]);
        } }, CH.icon('vdots'))])]);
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

  // Targets and Planner share the chosen week.
  function weekHead(today, title) {
    var minWeek = Math.round(S.diffDays(S.weekStart(PC.planStartOf(state, today)), S.weekStart(today)) / 7);
    if (targetWeek < minWeek) targetWeek = minWeek;
    var mon = S.addDays(S.weekStart(today), 7 * targetWeek), wt = PC.weeklyTargets(state, mon, today);
    var head = [pagehead(title, targetWeek === 0 ? 'This week' : ''),
      el('div', { className: 'weeknav' }, [el('button', { type: 'button', className: 'roundbtn plain', 'aria-label': 'Previous week', disabled: targetWeek <= minWeek, onclick: function () { if (targetWeek > minWeek) { targetWeek--; render(); } } }, CH.icon('chevl')),
        el('b', { text: 'Week of ' + mon }), el('button', { type: 'button', className: 'roundbtn plain', 'aria-label': 'Next week', onclick: function () { targetWeek++; render(); } }, CH.icon('chevr')),
        wt.beforeStart ? '' : chip(wt.status)])];
    return { mon: mon, wt: wt, head: head };
  }

  function viewTargets(today) {
    var w = weekHead(today, 'Targets'), mon = w.mon, wt = w.wt, wr = PC.weeklyReport(state, mon, today), out = w.head;
    var rings = wt.beforeStart || wt.exam ? [] : weekRings(wt, wr, 3);
    var ringBody = wt.beforeStart ? el('p', { className: 'muted', text: 'Plan starts ' + PC.planStartOf(state, today) })
      : wt.exam ? el('p', { className: 'muted', text: 'Exam week. Rest and revise.' })
      : rings.length ? el('div', { className: 'rings big' }, rings) : el('p', { className: 'muted', text: 'Add chapter totals in the Syllabus.' });
    var loadNote = wt.beforeStart ? '' : !wt.load.ramp ? 'Your weekly hours: ' + wt.load.cap + ' h.' : wt.load.held ? (wt.load.reasons.length ? 'Ramp-up held: ' + wt.load.reasons.join('; ') + '.' : 'Ramp-up held until two good weeks in a row (' + wt.load.streak + ' so far).') : 'Ramp-up x' + wt.load.factor + ' of ' + wt.load.base + ' h, toward your ' + wt.load.cap + ' h.';
    var weeks = L.weekBars(state, today, 8);
    out.push(el('div', { className: 'cards' }, [
      cardOf('Hours', ringBody, '', wt.beforeStart || wt.exam ? '' : popover('Hours goal ' + wt.hours + ' h: Maths ' + wt.laneHours.M + ' h, Programming ' + wt.laneHours.P + ' h. ' + loadNote, 'About the hours goal')),
      cardOf('Hours, last 8 weeks', weeks.length ? el('div', null, CH.bars(weeks, { onPick: function (w2, b) { openWeekHours(w2.mon, b); } })) : el('p', { className: 'muted', text: 'Log a session to see hours.' }),
        '', popover('The dashed line is your target. A bar above the line is extra time. Tap a bar to edit or add sessions for that week.', 'About the hours chart'))]));
    if (wt.beforeStart) out.push(empty('Nothing to do before the plan starts.'));
    else out.push(el('p', { className: 'linkline' }, [el('a', { className: 'chip tint', href: '#planner', text: 'Day by day: open the Planner' })]));
    var lr = wt.beforeStart ? [] : leftRows(today, wt);
    if (lr.length) out.push(el('div', { className: 'cards' }, [el('div', { className: 'card span2' }, [el('div', { className: 'cardhead' }, el('h4', { text: "What's left" })),
      lr.map(function (r) { return el('div', { className: 'leftrow' }, [el('div', null, [el('span', { className: 't', text: r.name }), el('span', { className: 'm', text: ' \u00b7 ' + r.text })]), meter(r.pct, 'thin')]); })])]));
    var rq = revisionBox(today);
    if (rq) out.push(rq);
    return out;
  }

  // This week, day by day: the task cards. Ticking a task logs it.
  function viewPlanner(today) {
    var w = weekHead(today, 'Planner'), mon = w.mon, wt = w.wt, out = w.head;
    if (wt.beforeStart) { out.push(empty('Nothing to do before the plan starts.')); return out; }
    var model = weekModel(today, mon, wt), cards = [];
    for (var i = 0; i < 7; i++) cards.push(dayCard(model, S.addDays(mon, i), i, today, mon));
    out.push(el('div', { className: 'days' }, cards));
    out.push(el('p', { className: 'linkline' }, [el('a', { className: 'chip tint', href: '#targets', text: 'Targets: hours and what is left' }), ' ',
      el('a', { className: 'chip tint', href: '#settings', text: 'Study days: Settings, Habits' })]));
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

    out.push(el('div', { className: 'cards' }, [el('div', { className: 'card span2' }, [el('div', { className: 'cardhead' }, [el('h4', { text: 'Log a score' }), popover('Codeforces rating, Zetamac score or a mock test in %. The year goals below read these.', 'About scores')]), scoreForm(today),
      el('p', { className: 'linkline' }, el('a', { className: 'chip tint', href: '#metrics', text: 'Charts: Metrics' }))])]));
    out.push(el('h3', { text: 'Monthly milestones' }));
    out.push(navRow(function () { if (msMonth > minMonth) { msMonth--; render(); } }, month, function () { msMonth++; render(); }, msMonth <= minMonth));
    out.push(ms.length ? el('div', { className: 'card msbars' }, ms.map(function (m) {
      var name = plain(m.text.replace(/ \(lower end of docs\/\d+\)/, '')), f = m.manual ? (m.actual ? 1 : 0) : m.target > 0 ? m.actual / m.target : 1;
      return el('div', { className: 'msrow' }, [chip(m.status), el('span', { className: 'msn', text: name }), meter(Math.round(100 * Math.min(1, f)), f >= 1 ? 'ok' : ''),
        m.manual ? tick(m.key, 'Done: ' + name) : el('span', { className: 'mono', text: m.actual + ' / ' + m.target })]);
    })) : empty('No milestone falls in this month.'));

    out.push(el('h3', { text: 'Year milestones' }));
    var periods = [];
    D.milestones.forEach(function (m) { if (periods.indexOf(m.period) < 0) periods.push(m.period); });
    periods.forEach(function (per) {
      out.push(el('details', { open: per === near, className: 'tablebox' }, [el('summary', { text: periodName(per) }),
        D.milestones.filter(function (m) { return m.period === per; }).map(function (m) { return yearRow(m, today); })]));
    });

    // Own milestones (v14)
    out.push(el('h3', { text: 'Your milestones' }));
    var ownMs = (state.ownMilestones || []).filter(function (m) { return !m.hidden; });
    if (ownMs.length) {
      out.push(el('div', { className: 'card msbars' }, ownMs.map(function (m) {
        var row = ownMilestoneBar(m);
        var editBtn = el('button', { type: 'button', className: 'roundbtn plain', 'aria-label': 'Edit ' + m.name, onclick: function (ev) { openOwnMilestoneEditor(m, ev.currentTarget, render); } }, CH.icon('edit'));
        append(row, editBtn);
        return row;
      })));
    } else {
      out.push(empty('No milestones yet.'));
    }
    out.push(el('div', { className: 'dactions' }, el('button', { type: 'button', className: 'primary', text: '+ New milestone', onclick: function (ev) { openOwnMilestoneEditor(null, ev.currentTarget, render); } })));

    return out;
  }
  // Reports: weekly and monthly summary of the Study log. Weeks before the plan starts are left out.
  function viewReports(today) {
    var cur = S.weekStart(today), rows = [], i, first = S.weekStart(PC.planStartOf(state, today));
    for (i = 0; i < 8; i++) { var wk = S.addDays(cur, -7 * i); if (wk >= first) rows.push(PC.weeklyReport(state, wk, today)); }
    var out = [pagehead('Reports', 'From your Study log'), el('h3', { text: 'Weekly summary' })];
    out.push(rows.length ? table(['Week', 'Hours', 'Target', '%', 'Hard h', 'Sleep', 'Tired', 'Status'], rows.map(function (r) {
      return [r.week, String(r.hours), r.exam ? 'exam' : String(r.targetHours), r.hoursPct === null ? '' : r.hoursPct + '%', String(r.hHours),
        r.sleep === null ? '' : String(round1(r.sleep)), r.fatigue === null ? '' : String(round1(r.fatigue)), chip(r.status)];
    }), null, true) : empty('The plan has not started yet.'));
    var cw = rows[0], by = {};
    if (cw) Object.keys(cw.units).forEach(function (id) { var it = itemMeta[id]; if (it) (by[it.book] = by[it.book] || []).push(it.title + ': ' + round1(cw.units[id]) + ' ' + it.unit); });
    out.push(el('h4', { text: 'This week by book' }));
    out.push(Object.keys(by).length ? el('ul', { className: 'clean' }, Object.keys(by).map(function (b) { return el('li', null, [el('b', { text: bookById[b].title + ': ' }), by[b].join('; ')]); })) : empty('Nothing logged this week'));
    var minOff = (Number(first.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + Number(first.slice(5, 7)) - Number(today.slice(5, 7));
    if (reportMonth < minOff) reportMonth = minOff;
    var month = monthOf(today, reportMonth), mr = PC.monthlyReport(state, month, today);
    out.push(el('h4', { text: 'Monthly' }));
    out.push(navRow(function () { if (reportMonth > minOff) { reportMonth--; render(); } }, month, function () { reportMonth++; render(); }, reportMonth <= minOff));
    out.push(el('div', { className: 'grid' }, [kpi('Hours', mr.hours, 'h', 'Target ' + mr.targetHours + ' h'), kpi('Hard hours', mr.hHours, 'h', 'Weeks counted: ' + mr.weeks.length)]));
    out.push(mr.milestones.length ? table(['Milestone', 'Status', 'Actual', 'Target'], mr.milestones.map(function (m) { return [plain(m.text), chip(m.status), m.manual ? (state.ticks[m.key] ? 'ticked' : 'not ticked') : String(m.actual), m.manual ? '' : String(m.target)]; })) : empty('No milestone falls in this month.'));
    out.push(el('p', { className: 'linkline' }, [el('a', { className: 'chip tint', href: '#log', text: 'Speed against plan: Study log' })]));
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

  var UNIT_FIELD = { pages: ['pages', 'Pages'], chapters: ['pages', 'Pages'], problems: ['problems', 'Problems'], lectures: ['lectures', 'Lectures'], exercises: ['exercises', 'Exercises'] };

  // Log session: notes, a chapter you find by typing, then one row of numbers. Enter goes to the next field and saves on the last one.
  // pre (optional): {itemId, count, hours, exercises, date, replaceAuto} fills a study session; {mode: 'test', blockId} opens the Test score form.
  function openLog(opener, pre) {
    if (document.getElementById('logdlg')) return;
    refreshCustom();
    var today = todayISO(), mon = S.weekStart(today), wt = PC.weeklyTargets(state, mon, today);
    function numField(label, props) {
      var inp = el('input', Object.assign({ type: 'number', min: 0, step: 'any', inputmode: 'decimal', placeholder: '0' }, props || {}));
      return { box: el('label', { className: 'nf' }, [el('span', { text: label }), inp]), inp: inp };
    }
    var date = el('input', { type: 'date', value: pre && S.isISO(pre.date) ? pre.date : today, required: true, 'aria-label': 'Date' });
    var notes = el('input', { type: 'text', maxlength: 300, placeholder: 'Notes (short)', 'aria-label': 'Notes' });
    var hours = numField('Hours', { min: 0.25, max: 24, step: 0.25, required: true, id: 'loghours' });
    var hard = numField('Hard hours', { min: 0, max: 24, step: 0.25 });
    var main = numField('Pages'), quest = numField('Questions', { step: 1 });
    var custom = (state.settings.units || []).map(function (u) { var nf = numField(u, { step: 'any' }); nf.name = u; return nf; });
    var lane = select([{ value: 'M', text: 'Maths' }, { value: 'P', text: 'Programming' }, { value: 'other', text: 'Other' }], 'M', { 'aria-label': 'Subject' });
    var fatigue = select([{ value: '', text: 'Skip' }, '1', '2', '3', '4', '5'], '');
    var sleep = el('input', { type: 'number', min: 0, max: 24, step: 0.5 });
    var topicSel = el('select', { id: 'logtopic', 'aria-label': 'Topic' }), topicDone = el('input', { type: 'checkbox', id: 'logtopicdone' });
    var topicField = el('label', { className: 'wide' }, ['Topic', topicSel]), topicDoneField = el('label', { className: 'check wide' }, [topicDone, ' Mark this topic done']);
    var selected = '', active = 0, err = el('p', { className: 'err', role: 'alert', hidden: true });

    // The chapter picker.
    var thisWeek = wt.targets.map(function (t) { return t.itemId; });
    var pool = allRows().map(function (i) { return { id: i.id, label: PC.itemLabel(i.id) + ' ' + (bookById[i.book] ? bookById[i.book].title : ''), name: PC.itemLabel(i.id) }; });
    var poolBy = {}; pool.forEach(function (x) { poolBy[x.id] = x; });
    var pick = el('input', { type: 'text', id: 'logpick', role: 'combobox', autocomplete: 'off', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': 'logpicklist', placeholder: 'Chapter: type to search (blank: hours only)', 'aria-label': 'Chapter' });
    var plist = el('ul', { id: 'logpicklist', className: 'picklist', role: 'listbox', hidden: true }), chosen = el('div', { className: 'chosen' });
    function matches() {
      var q = pick.value.trim();
      if (!q) return thisWeek.map(function (id) { return poolBy[id]; }).filter(Boolean).slice(0, 8);
      return L.filterItems(pool, q).slice(0, 8);
    }
    function drawList() {
      var m = matches(); plist.textContent = '';
      if (active >= m.length) active = 0;
      m.forEach(function (x, i) {
        plist.appendChild(el('li', { role: 'option', id: 'logopt' + i, className: i === active ? 'on' : '', 'aria-selected': i === active ? 'true' : 'false', text: x.name, onmousedown: function (ev) { ev.preventDefault(); choose(x.id); } }));
      });
      var open = m.length > 0 && document.activeElement === pick;
      plist.hidden = !open; pick.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) pick.setAttribute('aria-activedescendant', 'logopt' + active); else pick.removeAttribute('aria-activedescendant');
    }
    function drawChosen() {
      chosen.textContent = '';
      if (selected) append(chosen, [el('span', { className: 'chip tint', text: poolBy[selected] ? poolBy[selected].name : selected }), el('button', { type: 'button', className: 'small', text: 'Clear', 'aria-label': 'Clear the chapter', onclick: function () { selected = ''; sync(); pick.focus(); } })]);
      else append(chosen, el('span', { className: 'muted mini', text: 'Hours only' }));
    }
    function choose(id) { selected = id; pick.value = ''; sync(); plist.hidden = true; pick.setAttribute('aria-expanded', 'false'); hours.inp.focus(); hours.inp.select(); }
    pick.addEventListener('input', function () { active = 0; drawList(); });
    pick.addEventListener('focus', drawList);
    pick.addEventListener('blur', function () { plist.hidden = true; pick.setAttribute('aria-expanded', 'false'); });
    pick.addEventListener('keydown', function (ev) {
      var m = matches();
      if (ev.key === 'ArrowDown' && m.length) { ev.preventDefault(); active = (active + 1) % m.length; drawList(); }
      else if (ev.key === 'ArrowUp' && m.length) { ev.preventDefault(); active = (active + m.length - 1) % m.length; drawList(); }
      else if (ev.key === 'Enter') {
        ev.preventDefault(); ev.stopPropagation();
        if (pick.value.trim() && m.length) choose(m[active].id); else { hours.inp.focus(); hours.inp.select(); }
      }
    });

    // Test score: an exit test of a part (pass mark from the plan) or a mock. A score at or above the pass mark ticks the exit test.
    var score = el('input', { type: 'number', min: 0, max: 100, step: 'any', placeholder: 'e.g. 72', required: false, 'aria-label': 'Score (%)' });
    var tnote = el('input', { type: 'text', maxlength: 200, placeholder: 'Note (short)', 'aria-label': 'Note' });
    var mockName = el('input', { type: 'text', maxlength: 80, placeholder: 'e.g. GATE full mock 1', 'aria-label': 'Name' });
    var testSel = el('select', { id: 'logtest', 'aria-label': 'Test' }, blocksNow().filter(function (b) { return typeof b.exitMin === 'number'; }).map(function (b) {
      return el('option', { value: b.id, text: PC.blockName(b.id) + ' test (pass at ' + b.exitMin + '%)' });
    }).concat([el('option', { value: 'mock', text: 'Mock or other test' })]));
    var mode = 'study';
    var modeSeg = el('div', { className: 'seg', role: 'tablist', 'aria-label': 'What to log' });
    var studyBox = el('div', { className: 'logstudy' }), testBox = el('div', { className: 'logtest', hidden: true });
    var numRow = el('div', { className: 'numrow' }), laneBox = el('label', { className: 'nf subj' }, [el('span', { text: 'Subject' }), lane]);
    var more = el('details', { className: 'logmore' }, [el('summary', { text: 'More' }), el('div', { className: 'fieldrow' }, [
      el('label', null, ['Tiredness 1-5', fatigue]), el('label', null, ['Sleep (h)', sleep]), topicField, topicDoneField,
      el('span', { className: 'muted mini' }, ['About hard hours ', popover('Time on problems you cannot yet solve easily, alone or under test conditions.', 'About hard hours')])])]);
    append(studyBox, [pick, plist, chosen, numRow, more]);
    append(testBox, [el('label', { className: 'wide' }, ['Test', testSel]), el('label', { className: 'wide mockname' }, ['Name', mockName]), el('div', { className: 'numrow' }, [el('label', { className: 'nf' }, [el('span', { text: 'Score (%)' }), score]), el('label', { className: 'nf grow' }, [el('span', { text: 'Note' }), tnote])])]);

    function chain() {
      if (mode === 'test') return [notes, testSel].concat(testSel.value === 'mock' ? [mockName] : [], [score, tnote]);
      var f = [notes, pick, hours.inp, hard.inp];
      if (!main.box.hidden) f.push(main.inp);
      if (!quest.box.hidden) f.push(quest.inp);
      custom.forEach(function (c) { f.push(c.inp); });
      return f;
    }
    function sync() {
      var it = itemMeta[selected], uf = it ? UNIT_FIELD[it.unit] : null;
      main.box.hidden = !uf; quest.box.hidden = !!it && it.unit === 'exercises';
      if (uf) main.box.firstChild.textContent = uf[1];
      laneBox.hidden = !!it;
      var tl = it ? PC.topicList(state, it.id).filter(function (t) { return !t.skip; }) : [];
      topicSel.textContent = '';
      append(topicSel, [el('option', { value: '', text: 'Whole chapter' })].concat(tl.map(function (t) { return el('option', { value: t.id, text: (t.key ? t.key + ' ' : '') + t.title }); })));
      topicField.hidden = !tl.length; topicDoneField.hidden = !tl.length || !topicSel.value;
      numRow.textContent = '';
      append(numRow, [hours.box, hard.box, main.box, quest.box].concat(custom.map(function (c) { return c.box; }), [laneBox]));
      drawChosen();
    }
    topicSel.addEventListener('change', function () { topicDoneField.hidden = !topicSel.value; if (!topicSel.value) topicDone.checked = false; });
    function setMode(m) {
      mode = m; studyBox.hidden = m === 'test'; testBox.hidden = m !== 'test';
      mockName.parentNode.hidden = m !== 'test' || testSel.value !== 'mock';
      hours.inp.required = m !== 'test'; score.required = m === 'test';
      Array.prototype.forEach.call(modeSeg.children, function (b) { b.setAttribute('aria-selected', b.getAttribute('data-m') === m ? 'true' : 'false'); });
    }
    [['study', 'Study session'], ['test', 'Test score']].forEach(function (x) {
      append(modeSeg, el('button', { type: 'button', role: 'tab', 'data-m': x[0], text: x[1], onclick: function () { setMode(x[0]); } }));
    });
    testSel.addEventListener('change', function () { setMode(mode); });

    var dlg = el('dialog', { className: 'dlg logdlg', id: 'logdlg', 'aria-labelledby': 'logdlg-t' });
    function close() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }
    function submit() {
      err.hidden = true;
      if (mode === 'test') {
        var mock = testSel.value === 'mock';
        var tr = PC.addTestScore(state, { date: date.value, kind: mock ? 'mock' : 'exit', blockId: mock ? '' : testSel.value, label: mockName.value, score: score.value, note: tnote.value || notes.value });
        if (!tr.ok) { err.textContent = tr.error; err.hidden = false; return; }
        state = tr.state;
        close();
        commit('Score saved' + (mock ? '' : tr.passed ? '. Test passed.' : '. Below the pass mark of ' + PC.exitMinOf(tr.entry.blockId) + '%.'));
        return;
      }
      var it = itemMeta[selected], uf = it ? UNIT_FIELD[it.unit] : null;
      if (hours.inp.value === '') { err.textContent = 'Enter the hours.'; err.hidden = false; hours.inp.focus(); return; }
      var input = { date: date.value, itemId: selected || undefined, lane: lane.value, hours: hours.inp.value, hHours: hard.inp.value, fatigue: fatigue.value, sleep: sleep.value, notes: notes.value };
      if (topicSel.value) { input.topicId = topicSel.value; input.topicDone = topicDone.checked; }
      if (uf && main.inp.value !== '') input[uf[0]] = main.inp.value;
      if (!quest.box.hidden && quest.inp.value !== '') input.exercises = quest.inp.value;
      var cv = {}; custom.forEach(function (c) { cv[c.name] = c.inp.value; });
      var counts = L.countsOf(cv); if (counts) input.counts = counts;
      var base = state;
      if (pre && pre.replaceAuto) { var u = L.undoTick(state, pre.replaceAuto, today); if (u.ok) base = u.state; }
      var r = PC.logSession(base, input, today);
      if (!r.ok) { err.textContent = r.error; err.hidden = false; return; }
      if (pre && pre.replaceAuto) r.entry.auto = pre.replaceAuto;
      state = r.state;
      close();
      commit('Session logged' + (r.newlyDone.length ? '. Finished: ' + r.newlyDone.map(PC.blockName).join(', ') + '.' : ''));
    }
    var form = el('form', { className: 'logform', onsubmit: function (ev) { ev.preventDefault(); submit(); } }, [
      el('div', { className: 'logtop' }, [modeSeg, date]), notes, studyBox, testBox, err,
      el('div', { className: 'dactions' }, [el('button', { type: 'button', text: 'Cancel', onclick: close }), el('button', { type: 'submit', className: 'primary', text: 'Save' })])
    ]);
    // Enter: next field, or save on the last one. Selects, buttons and the date keep their own Enter.
    form.addEventListener('keydown', function (ev) {
      var t = ev.target;
      if (ev.key !== 'Enter' || t.tagName !== 'INPUT' || t === date || t.type === 'checkbox') return;
      var fields = chain().filter(function (x) { return x.tagName === 'SELECT' || !x.disabled; }), act = L.enterAction(fields, t);
      if (act === 'none') return;
      ev.preventDefault();
      if (act === 'save') submit(); else { var nx = fields[fields.indexOf(t) + 1]; nx.focus(); if (nx.select && nx.tagName === 'INPUT') nx.select(); }
    });
    append(dlg, [el('div', { className: 'dhead' }, [el('h2', { id: 'logdlg-t', text: 'Log session' }), el('button', { type: 'button', className: 'roundbtn plain', 'aria-label': 'Close', onclick: close }, CH.icon('close'))]), form]);
    dlg.addEventListener('close', function () { if (dlg.parentNode) dlg.parentNode.removeChild(dlg); if (opener && opener.focus) opener.focus(); });
    dlg.addEventListener('click', function (ev) { if (ev.target === dlg) close(); });
    document.body.appendChild(dlg);
    if (pre && pre.itemId && itemMeta[pre.itemId]) {
      selected = pre.itemId; sync();
      hours.inp.value = pre.hours === undefined ? '' : pre.hours; if (pre.count !== undefined && !main.box.hidden) main.inp.value = pre.count;
      if (pre.exercises !== '' && pre.exercises !== undefined && !quest.box.hidden) quest.inp.value = pre.exercises;
    } else if (!(pre && pre.mode === 'test') && thisWeek.length) { selected = thisWeek[0]; sync(); }
    else sync();
    if (pre && pre.mode === 'test') { if (pre.blockId && Array.prototype.some.call(testSel.options, function (o) { return o.value === pre.blockId; })) testSel.value = pre.blockId; setMode('test'); }
    else setMode('study');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    (mode === 'test' ? score : hours.inp).focus();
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

  // The internship (HFT28) line: one thin bar on Home and Risks. Empty when the project is not linked to a posting date.
  function hftBar(today) {
    var h = PJ.hft(state, today, PJ.project(state, today));
    if (!h) return '';
    var tone = h.done ? 'done' : h.late ? (h.pastDeadline ? 'high' : 'medium') : 'ok';
    return el('div', { className: 'thinbar ' + tone }, [chipc(h.done ? 'Done' : h.late ? 'Late' : 'On plan', tone),
      el('span', { className: 't', text: 'Internship (HFT28, about ' + h.deadline.date + '): Stage 2 ' + (h.done ? 'is done.' : 'ends ' + h.projectedEnd + ', ' + marginLabel(h.marginDays) + ' before postings.') }),
      popover('Stage 2 is the replay and benchmark. Finish it before the postings so the repo has real numbers. If it ends after its planned end, it shows in Risks. ' + PRD.honestNote, 'About the internship line')]);
  }

  // One stage in a popup: the whole stage card, redrawn after every change.
  function openStage(id, opener) {
    var api = openModal(PJ.stageById(id).name, function (body) {
      var today = todayISO(), r = PJ.project(state, today).stages.filter(function (x) { return x.id === id; })[0];
      if (r) append(body, stageCard(r, today));
    }, { opener: opener, cls: 'wide', onclose: function () { modalRefresh = null; } });
    modalRefresh = api.rebuild;
  }
  // One day of the project calendar: its entries, and a form to add stage, hours and a note.
  function openProjectDay(date, opener) {
    var api = openModal(date, function (body) {
      var today = todayISO(), list = state.projects.logs.filter(function (l) { return l.date === date; });
      var f = {
        stage: select(PRD.stages.map(function (st) { return { value: st.id, text: st.name }; }), PJ.project(state, today).stages.filter(function (r) { return r.status === 'current'; }).map(function (r) { return r.id; })[0] || 'S0', { 'aria-label': 'Stage' }),
        hours: el('input', { type: 'number', min: 0.25, max: 24, step: 0.25, required: true, 'aria-label': 'Hours', placeholder: 'Hours' }),
        note: el('input', { type: 'text', maxlength: 200, 'aria-label': 'Note', placeholder: 'Note (short)' })
      };
      append(body, list.length ? el('ul', { className: 'entries' }, list.map(function (l) {
        var st = PJ.stageById(l.stage);
        return el('li', null, [el('span', { className: 'et', text: (st ? st.short : l.stage) + (l.note ? ' \u00b7 ' + l.note : '') }), el('span', { className: 'eh mono', text: l.hours + ' h' }),
          el('button', { type: 'button', className: 'tb', 'aria-label': 'Delete project hours ' + l.date, onclick: function () { state.projects = PJ.removeLog(state, l.id); commit('Project hours deleted.'); } }, CH.icon('trash'))]);
      })) : el('p', { className: 'muted', text: 'No project hours this day.' }));
      var form = el('form', { className: 'row', onsubmit: function (ev) {
        ev.preventDefault();
        var r = PJ.addLog(state, { date: date, stage: f.stage.value, hours: f.hours.value, note: f.note.value });
        if (!r.ok) { showMsg(r.error); return; }
        state.projects = r.projects; commit('Project hours saved. This is not counted as study time.');
      } }, [field('Stage', f.stage), field('Hours', f.hours), field('Note', f.note, true), el('button', { type: 'submit', className: 'primary', text: 'Add' })]);
      append(body, form);
      root.setTimeout(function () { if (f.hours.isConnected) f.hours.focus(); }, 0);
    }, { opener: opener, onclose: function () { modalRefresh = null; } });
    modalRefresh = api.rebuild;
  }
  function projectCalendarView(today) {
    var weeks = root.innerWidth < 600 ? 18 : 26, cal = L.projectCalendar(state, today, weeks);
    var grid = el('div', { className: 'pcal', style: 'grid-template-columns:repeat(' + weeks + ',minmax(0,1fr))', role: 'group', 'aria-label': 'Project hours by day, last ' + weeks + ' weeks' });
    cal.weeks.forEach(function (col) {
      col.forEach(function (d) {
        append(grid, el('button', { type: 'button', className: 'pc l' + d.level + (d.future ? ' future' : '') + (d.date === today ? ' today' : ''), title: d.date + ': ' + d.hours + ' h', 'aria-label': d.date + ', ' + d.hours + ' hours. Open', onclick: function (ev) { openProjectDay(d.date, ev.currentTarget); } }));
      });
    });
    return [grid, el('div', { className: 'pcalkey' }, [el('span', { className: 'muted mini', text: cal.total + ' h in ' + weeks + ' weeks. Less' })].concat([0, 1, 2, 3, 4].map(function (l) { return el('span', { className: 'pc l' + l + ' key' }); }), [el('span', { className: 'muted mini', text: 'More' })]))];
  }

  function viewProjects(today) {
    var p = PJ.project(state, today), prog = p.progress;
    var legend = popover(function () { return [el('p', { text: 'Project hours are extra to your study hours and are used only inside a stage window. Pace: ' + p.hours.source + '.' }), el('p', { text: 'Bars are the planned windows. Red: ends after its window. Green: done. Stage 0 and Stage 1 share one window.' }), el('p', null, el('a', { href: '#settings', text: 'Change the pace in Settings' }))]; }, 'About projects');
    var out = [pagehead('Projects', PRD.title, legend)];
    var pct = Math.round(prog.frac * 100);
    out.push(el('div', { className: 'cards' }, [
      cardOf('Overall', el('div', { className: 'rings' }, ringBox(prog.frac, pct + '%', 'Project', prog.stagesDone + ' of ' + PRD.stages.length + ' stages done')), '',
        popover(prog.itemsDone + ' of ' + prog.itemsTotal + ' checklist items ticked. ' + prog.hoursLogged + ' h logged' + (prog.reading ? ' (plus ' + prog.reading.done + ' h of reading done)' : '') + ' of about ' + prog.hoursPlannedMin + '-' + prog.hoursPlannedMax + ' h, learncpp reading included.', 'About overall progress')),
      cardOf('Project hours', projectCalendarView(today), '', popover('Each square is a day. A darker square is more hours. Tap a day to add stage, hours and a note.', 'About the calendar'))]));

    // Summary rows with live numbers. A row opens its stage in a popup.
    out.push(el('div', { className: 'card prows' }, [el('div', { className: 'cardhead' }, el('h4', { text: 'Stages' }))].concat(p.stages.map(function (r) {
      var max = Math.max(r.hoursMax, 1), pc = Math.round(100 * Math.min(1, r.logged / max)), late = r.lateDays > 0 && !r.done;
      return el('button', { type: 'button', className: 'prow ' + r.status + (late ? ' late' : ''), 'aria-label': r.stage.name + ': ' + PSTATUS[r.status] + ', ' + r.logged + ' h logged, ' + r.itemsDone + ' of ' + r.itemsTotal + ' ticked. Open details', onclick: function (ev) { openStage(r.id, ev.currentTarget); } }, [
        el('span', { className: 'pn', text: r.stage.name }), pStatusChip(r.status), meter(pc, r.done ? 'ok' : late ? 'bad' : ''),
        el('span', { className: 'pfs' }, [el('span', { className: 'pf mono', text: r.logged + ' / ' + fmtRange(r.hoursMin, r.hoursMax) + ' h' }),
          el('span', { className: 'pf mono', text: r.itemsDone + '/' + r.itemsTotal + ' ticks' }),
          el('span', { className: 'pf mono', text: r.done ? 'Done ' + r.done : 'Ends ' + r.projected.likely.end })])]);
    }))));

    // Charts, kept out of the first view.
    var first = PRD.stages[0].start, last = PRD.stages[PRD.stages.length - 1].end;
    var from = S.addDays(today < first ? today : first, -14), to = S.addDays(last > today ? last : today, 21);
    var chartsDet = el('details', { className: 'tablebox' }, [el('summary', { 'data-key': 'pj-charts', text: 'Charts: budget and timeline' })]);
    lazy(chartsDet, function () {
      var budget = CH.budget(p.stages.map(function (r) { return { label: r.stage.short, used: r.used, min: r.budgetMin, max: r.budgetMax }; }), { width: chartW(0.5), label: 'Project hours used against budget' });
      var rows = p.stages.map(function (r) { return { label: r.stage.short, full: r.stage.name, start: r.stage.start, end: r.stage.end, cls: (r.lateDays > 0 && !r.done ? 'late' : r.done ? 'done' : 'p') }; });
      append(chartsDet, [el('div', { className: 'chartwrap' }, budget), el('p', { className: 'muted mini', text: 'Outline: planned range. Tick: lower end. Filled bar: hours you logged.' }),
        el('div', { className: 'chartwrap' }, CH.gantt(rows, { from: from, to: to, width: chartW(1), marks: [{ date: today, label: 'Today' }], rowH: 18, groupH: 0, label: 'Project stages' }))]);
    });
    out.push(chartsDet);

    // Optional extensions.
    out.push(el('details', { className: 'tablebox' }, [el('summary', { 'data-key': 'pj-ext', text: 'Optional extensions (' + PRD.extensions.length + ')' })].concat(PRD.extensions.map(function (x) {
      var d = state.projects.ext[x.id];
      return el('div', { className: 'mrow', style: 'grid-template-columns:minmax(0,1fr) auto' }, [
        el('div', { className: 'mname' }, [x.name, el('span', { className: 'msub', text: x.note })]),
        el('label', { className: 'check' }, [el('input', { type: 'checkbox', checked: !!d, 'aria-label': 'Done: ' + x.name, onchange: function (ev) {
          state.projects = PJ.setExtensionDone(state, x.id, ev.target.checked, today); commit(); } }), d ? ' Done ' + d : ' Done'])]);
    }))));

    // Project hours log, inside this page.
    var logs = state.projects.logs.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    var logDet = el('details', { className: 'tablebox' }, [el('summary', { 'data-key': 'pj-log', text: 'Project hours log (' + logs.length + ')' }),
      el('p', { className: 'muted mini', text: 'Separate from the study log. These hours never change your study targets or the GATE check.' }), projectLogForm(today)]);
    logDet.appendChild(logs.length ? table(['Date', 'Stage', 'Hours', 'Note', ''], logs.slice(0, 30).map(function (l) {
      var st = PJ.stageById(l.stage);
      return [l.date, st ? st.short : l.stage, String(l.hours), l.note, el('button', { type: 'button', className: 'small', text: 'Delete', 'aria-label': 'Delete project log ' + l.date, onclick: function () {
        state.projects = PJ.removeLog(state, l.id); commit('Project log deleted.'); } })];
    }), null, true) : empty('No project hours logged yet.'));
    if (logs.length > 30) logDet.appendChild(el('p', { className: 'muted mini', text: 'Showing the latest 30 of ' + logs.length + '. All are kept and exported.' }));
    out.push(logDet);

    out.push(el('details', { className: 'tablebox' }, [el('summary', { text: 'Mistakes to avoid, data and tools' }),
      el('ul', { className: 'plain' }, PRD.mistakes.map(function (m) { return el('li', null, [el('b', { text: m.tag }), ' (' + m.stages.map(function (id) { return PJ.stageById(id).short; }).join(', ') + ')']); })),
      el('ul', { className: 'plain' }, PRD.sources.map(function (x) { return el('li', null, [x.url ? link(x.name, x.url) : x.name, ' (' + x.cost + '). ' + x.note + '.']); }))]));

    // Own projects (v14)
    out.push(el('h3', { text: 'Your projects' }));
    var ownProjs = state.ownProjects || [];
    if (ownProjs.length) {
      ownProjs.forEach(function (proj) {
        var totalH = 0;
        (proj.stages || []).forEach(function (s) { (s.logs || []).forEach(function (l) { totalH += l.hours || 0; }); });
        var pdet = el('details', { className: 'card' }, [
          el('summary', null, [el('b', { text: proj.name }), proj.note ? el('span', { className: 'msub', text: ' — ' + proj.note }) : '', el('span', { className: 'mono', text: ' ' + round1(totalH) + ' h logged' }),
            el('button', { type: 'button', className: 'roundbtn plain', 'aria-label': 'Edit project', onclick: function (ev) { ev.stopPropagation(); openOwnProjectEditor(proj, ev.currentTarget); } }, CH.icon('edit'))]),
        ]);
        // Stages
        var stageList = el('div', { className: 'prows' });
        (proj.stages || []).forEach(function (s) {
          var sh = 0; (s.logs || []).forEach(function (l) { sh += l.hours || 0; });
          var doneCount = (s.items || []).filter(function (i) { return i.done; }).length;
          var srow = el('div', { className: 'prow' }, [
            el('span', { className: 'pn', text: s.name }),
            s.start && s.end ? el('span', { className: 'msub', text: s.start + ' \u2013 ' + s.end }) : '',
            el('span', { className: 'mono', text: round1(sh) + ' h ' + (s.budgetH ? '/ ' + s.budgetH + ' h' : '') }),
            el('span', { className: 'mono', text: doneCount + '/' + ((s.items || []).length) + ' ticks' }),
            el('button', { type: 'button', className: 'roundbtn plain', 'aria-label': 'Edit stage', onclick: function (ev) { openOwnStageEditor(proj, s, ev.currentTarget); } }, CH.icon('edit'))
          ]);
          stageList.appendChild(srow);
        });
        pdet.appendChild(stageList);
        pdet.appendChild(el('button', { type: 'button', className: 'small', text: '+ Stage', onclick: function (ev) { openOwnStageEditor(proj, null, ev.currentTarget); } }));
        out.push(pdet);
      });
    } else {
      out.push(empty('No projects yet. The order-book lab above is the preset project.'));
    }
    out.push(el('div', { className: 'dactions' }, el('button', { type: 'button', className: 'primary', text: '+ New project', onclick: function (ev) { openOwnProjectEditor(null, ev.currentTarget); } })));

    return out;
  }

  // ---------- navigation ----------

  // Pages the user switched off in Settings. Home and Settings are always shown. A hidden page still opens from its address.
  function isHidden(id) { return L.pageHidden(state.settings, id); }
  var sheetOpen = false;

  // From 900 px up the pill shows every page and scrolls sideways if the screen is a little too narrow; below that it shows 5 pages and More.
  function buildNav(route) {
    var nav = document.getElementById('fnav'), sheet = document.getElementById('sheet');
    nav.textContent = ''; sheet.textContent = '';
    var split = L.navSplit(root.innerWidth, state.settings, route);
    nav.className = 'fnav' + (split.wide ? ' wide' : '');
    split.main.forEach(function (it) {
      append(nav, el('a', { href: '#' + it[0], 'aria-current': it[0] === route ? 'page' : false }, [CH.icon(it[2]), el('span', { text: it[1] })]));
    });
    if (!split.more.length) { sheetOpen = false; sheet.hidden = true; return; }
    var inMore = split.more.some(function (it) { return it[0] === route; });
    append(nav, el('button', { type: 'button', id: 'morebtn', 'aria-expanded': sheetOpen ? 'true' : 'false', 'aria-controls': 'sheet', 'aria-current': inMore && !sheetOpen ? 'page' : false, onclick: function (ev) {
      ev.stopPropagation(); sheetOpen = !sheetOpen; buildNav(route);
      if (sheetOpen) { var f = document.querySelector('#sheet a'); if (f) f.focus(); }
    } }, [CH.icon('more'), el('span', { text: 'More' })]));
    sheet.hidden = !sheetOpen;
    split.more.forEach(function (it) {
      append(sheet, el('a', { href: '#' + it[0], 'aria-current': it[0] === route ? 'page' : false }, [iconBadge(it[2]), it[1]]));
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

  // -------- own milestones helpers --------
  function ownMilestoneValue(m, state) {
    var metric = m.metric;
    if (!metric) return null;
    // A score track by id or name
    var tracks = state.scoreTracks || [];
    var tr = tracks.filter(function (t) { return t.id === metric || t.name === metric; })[0];
    if (tr && tr.entries && tr.entries.length) return tr.entries[tr.entries.length - 1].value;
    // Built-in metrics
    var builtIn = { 'Codeforces rating': 'cf', 'Zetamac score': 'zetamac' };
    if (builtIn[metric]) {
      var pts = PC.metricSeries(state, builtIn[metric]);
      if (pts.length) return pts[pts.length - 1].value;
    }
    return null;
  }
  function openOwnMilestoneEditor(ms, opener, onSave) {
    // ms: existing milestone or null for new
    openModal(ms ? 'Edit milestone' : 'New milestone', function (body, api) {
      var nameIn = el('input', { type: 'text', maxlength: 100, value: ms ? ms.name : '', required: true, 'aria-label': 'Name' });
      var metricIn = el('input', { type: 'text', maxlength: 80, value: ms ? (ms.metric || '') : '', placeholder: 'e.g. Codeforces rating, track name', 'aria-label': 'What to measure' });
      var goalIn = el('input', { type: 'number', min: 0, step: 'any', value: ms ? String(ms.goal) : '', 'aria-label': 'Goal' });
      var unitIn = el('input', { type: 'text', maxlength: 40, value: ms ? (ms.unit || '') : '', placeholder: 'e.g. chapters, points', 'aria-label': 'Unit' });
      var dateIn2 = el('input', { type: 'date', value: ms ? (ms.date || '') : '', 'aria-label': 'Date' });
      append(body, [field('Name', nameIn, true), field('What to measure', metricIn, true), field('Goal', goalIn), field('Unit', unitIn), field('Date', dateIn2)]);
      if (ms && !ms.preset) {
        append(body, el('div', { className: 'dactions' }, [
          el('button', { type: 'button', className: 'danger', text: 'Delete', onclick: function () {
            if (!root.confirm('Delete this milestone?')) return;
            state.ownMilestones = state.ownMilestones.filter(function (x) { return x.id !== ms.id; });
            commit('Milestone deleted'); api.close(); if (onSave) onSave();
          } }),
          el('button', { type: 'button', className: 'primary', text: 'Save', onclick: save })
        ]));
      } else {
        append(body, el('div', { className: 'dactions' }, el('button', { type: 'button', className: 'primary', text: 'Save', onclick: save })));
      }
      function save() {
        var name = nameIn.value.trim();
        if (!name) { showMsg('Enter a name.'); return; }
        var goal = Number(goalIn.value);
        if (!isFinite(goal) || goal < 0) { showMsg('Enter a goal (a number of 0 or more).'); return; }
        var rec = { id: ms ? ms.id : 'OM' + uid(), name: name, metric: metricIn.value.trim(), goal: goal, unit: unitIn.value.trim(), date: S.isISO(dateIn2.value) ? dateIn2.value : '', hidden: ms ? !!ms.hidden : false, preset: ms ? !!ms.preset : false };
        if (ms) state.ownMilestones = state.ownMilestones.map(function (x) { return x.id === ms.id ? rec : x; });
        else state.ownMilestones = (state.ownMilestones || []).concat([rec]);
        commit('Milestone saved'); api.close(); if (onSave) onSave();
      }
    }, { opener: opener });
  }

  function ownMilestoneBar(m) {
    var val = ownMilestoneValue(m, state), frac = 0, centerText = '0%', chips = [];
    if (m.metric && val !== null) {
      frac = m.goal > 0 ? val / m.goal : (val > 0 ? 1 : 0);
      centerText = Math.round(100 * Math.min(frac, 9.99)) + '%';
      if (frac >= 1 && m.bestValue !== undefined && m.bestValue > m.goal) chips.push(chipc('goal raised \u2192 ' + m.bestValue, 'tint'));
      else if (frac < 1 && m.prevGoal !== undefined && m.prevGoal > m.goal) chips.push(chipc('step down from ' + m.prevGoal, 'muted'));
    } else if (!m.metric) {
      // tick-when-done style
      frac = state.ticks['OM:' + m.id] ? 1 : 0;
      centerText = frac ? 'Done' : 'To do';
    }
    var row = el('div', { className: 'msrow' });
    append(row, [
      el('span', { className: 'msn' }, [m.name, m.date ? el('span', { className: 'msub', text: ' \u00b7 ' + m.date }) : '']),
      chips.length ? el('span', null, chips) : '',
      meter(Math.round(100 * Math.min(1, frac)), frac >= 1 ? 'ok' : ''),
      m.metric ? el('span', { className: 'mono', text: val !== null ? String(val) + ' / ' + m.goal + (m.unit ? ' ' + m.unit : '') : 'No value yet' }) :
        el('input', { type: 'checkbox', checked: !!state.ticks['OM:' + m.id], 'aria-label': 'Done: ' + m.name, onchange: function (ev) { if (ev.target.checked) state.ticks['OM:' + m.id] = true; else delete state.ticks['OM:' + m.id]; commit(); } })
    ]);
    return row;
  }

  // -------- own score tracks helpers --------
  function openAddTrackEntry(tr, opener) {
    openModal('Add entry — ' + tr.name, function (body, api) {
      var today2 = todayISO();
      var dateIn2 = el('input', { type: 'date', value: today2, required: true, 'aria-label': 'Date', id: 'trdate' });
      var valIn = el('input', { type: 'number', step: 'any', required: true, placeholder: tr.type === 'percentage' ? '0–100' : '', 'aria-label': 'Value', id: 'trval' });
      var noteIn = el('input', { type: 'text', maxlength: 200, placeholder: 'Note (optional)', 'aria-label': 'Note' });
      function save(ev) {
        if (ev && ev.type === 'keydown' && ev.key !== 'Enter') return;
        var v = Number(valIn.value);
        if (valIn.value === '' || !isFinite(v)) { showMsg('Enter a value.'); return; }
        var date = dateIn2.value;
        if (!S.isISO(date)) { showMsg('Enter a date.'); return; }
        var entry = { id: 'TE' + uid(), date: date, value: v, note: noteIn.value.trim() };
        state.scoreTracks = state.scoreTracks.map(function (t) {
          if (t.id !== tr.id) return t;
          var entries = (t.entries || []).concat([entry]).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
          return Object.assign({}, t, { entries: entries });
        });
        commit('Entry saved'); api.close();
      }
      noteIn.addEventListener('keydown', save);
      append(body, [field('Date', dateIn2), field('Value', valIn), field('Note', noteIn, true)]);
      append(body, el('div', { className: 'dactions' }, el('button', { type: 'button', className: 'primary', text: 'Save', onclick: save })));
      root.setTimeout(function () { valIn.focus(); }, 50);
    }, { opener: opener });
  }
  function openTrackEditor(tr, opener) {
    openModal(tr ? 'Edit track' : 'Add track', function (body, api) {
      var nameIn = el('input', { type: 'text', maxlength: 80, value: tr ? tr.name : '', required: true, 'aria-label': 'Name' });
      var typeIn = select([{ value: 'number', text: 'Number' }, { value: 'percentage', text: 'Percentage (%)' }, { value: 'rating', text: 'Rating' }], tr ? tr.type : 'number', { 'aria-label': 'Type' });
      var noteIn = el('input', { type: 'text', maxlength: 200, value: tr ? (tr.note || '') : '', placeholder: 'Note (optional)', 'aria-label': 'Note' });
      append(body, [field('Name', nameIn, true), field('Type', typeIn), field('Note', noteIn, true)]);
      if (tr && !tr.preset) {
        append(body, el('div', { className: 'dactions' }, [
          el('button', { type: 'button', className: 'danger', text: 'Delete', onclick: function () {
            if (!root.confirm('Delete this track and all its entries?')) return;
            state.scoreTracks = state.scoreTracks.filter(function (x) { return x.id !== tr.id; });
            commit('Track deleted'); api.close();
          } }),
          el('button', { type: 'button', className: 'primary', text: 'Save', onclick: save })
        ]));
      } else {
        append(body, el('div', { className: 'dactions' }, el('button', { type: 'button', className: 'primary', text: 'Save', onclick: save })));
      }
      function save() {
        var name = nameIn.value.trim();
        if (!name) { showMsg('Enter a name.'); return; }
        var rec = { id: tr ? tr.id : 'TR' + uid(), name: name, type: typeIn.value, note: noteIn.value.trim(), preset: tr ? !!tr.preset : false, entries: tr ? (tr.entries || []) : [] };
        if (tr) state.scoreTracks = state.scoreTracks.map(function (x) { return x.id === tr.id ? rec : x; });
        else state.scoreTracks = (state.scoreTracks || []).concat([rec]);
        commit('Track saved'); api.close();
      }
    }, { opener: opener });
  }

  // -------- own projects helpers --------
  function openOwnProjectEditor(proj, opener) {
    openModal(proj ? 'Edit project' : 'New project', function (body, api) {
      var nameIn = el('input', { type: 'text', maxlength: 100, value: proj ? proj.name : '', required: true, 'aria-label': 'Name' });
      var noteIn = el('textarea', { maxlength: 500, 'aria-label': 'Note' });
      noteIn.value = proj ? (proj.note || '') : '';
      append(body, [field('Name', nameIn, true), field('Note', noteIn, true)]);
      if (proj && !proj.preset) {
        append(body, el('div', { className: 'dactions' }, [
          el('button', { type: 'button', className: 'danger', text: 'Delete', onclick: function () {
            if (!root.confirm('Delete this project?')) return;
            state.ownProjects = state.ownProjects.filter(function (x) { return x.id !== proj.id; });
            commit('Project deleted'); api.close();
          } }),
          el('button', { type: 'button', className: 'primary', text: 'Save', onclick: save })
        ]));
      } else {
        append(body, el('div', { className: 'dactions' }, el('button', { type: 'button', className: 'primary', text: 'Save', onclick: save })));
      }
      function save() {
        var name = nameIn.value.trim();
        if (!name) { showMsg('Enter a name.'); return; }
        var rec = { id: proj ? proj.id : 'OP' + uid(), name: name, note: noteIn.value.trim(), preset: proj ? !!proj.preset : false, stages: proj ? (proj.stages || []) : [] };
        if (proj) state.ownProjects = state.ownProjects.map(function (x) { return x.id === proj.id ? rec : x; });
        else state.ownProjects = (state.ownProjects || []).concat([rec]);
        commit('Project saved'); api.close();
      }
    }, { opener: opener });
  }

  function openOwnStageEditor(proj, stage, opener) {
    openModal(stage ? 'Edit stage' : 'New stage', function (body, api) {
      var nameIn = el('input', { type: 'text', maxlength: 100, value: stage ? stage.name : '', required: true, 'aria-label': 'Stage name' });
      var startIn = el('input', { type: 'date', value: stage ? (stage.start || '') : '', 'aria-label': 'Start date' });
      var endIn = el('input', { type: 'date', value: stage ? (stage.end || '') : '', 'aria-label': 'End date' });
      var budgetIn = el('input', { type: 'number', min: 0, step: 'any', value: stage ? String(stage.budgetH || '') : '', 'aria-label': 'Budget hours' });
      var learnIn = el('textarea', { maxlength: 1000, 'aria-label': 'What to learn' }); learnIn.value = stage ? (stage.learn || '') : '';
      var interviewIn = el('textarea', { maxlength: 1000, 'aria-label': 'Interview prep' }); interviewIn.value = stage ? (stage.interview || '') : '';
      var measureIn = el('textarea', { maxlength: 1000, 'aria-label': 'How to measure' }); measureIn.value = stage ? (stage.measure || '') : '';
      var mistakesIn = el('textarea', { maxlength: 1000, 'aria-label': 'Mistakes to avoid' }); mistakesIn.value = stage ? (stage.mistakes || '') : '';
      append(body, [field('Name', nameIn, true), field('Start', startIn), field('End', endIn), field('Budget (hours)', budgetIn)]);
      append(body, el('details', null, [el('summary', { text: 'Notes' }), field('What to learn', learnIn, true), field('Interview prep', interviewIn, true), field('How to measure', measureIn, true), field('Mistakes', mistakesIn, true)]));
      append(body, el('div', { className: 'dactions' }, [
        stage && !proj.preset ? el('button', { type: 'button', className: 'danger', text: 'Delete stage', onclick: function () {
          if (!root.confirm('Delete this stage?')) return;
          state.ownProjects = state.ownProjects.map(function (p) {
            if (p.id !== proj.id) return p;
            return Object.assign({}, p, { stages: p.stages.filter(function (s) { return s.id !== stage.id; }) });
          });
          commit('Stage deleted'); api.close();
        } }) : '',
        el('button', { type: 'button', className: 'primary', text: 'Save', onclick: save })
      ]));
      function save() {
        var name = nameIn.value.trim();
        if (!name) { showMsg('Enter a stage name.'); return; }
        var rec = { id: stage ? stage.id : 'OS' + uid(), name: name, start: S.isISO(startIn.value) ? startIn.value : '', end: S.isISO(endIn.value) ? endIn.value : '', budgetH: num(budgetIn.value, 0), items: stage ? (stage.items || []) : [], learn: learnIn.value.trim(), interview: interviewIn.value.trim(), measure: measureIn.value.trim(), mistakes: mistakesIn.value.trim(), logs: stage ? (stage.logs || []) : [] };
        state.ownProjects = state.ownProjects.map(function (p) {
          if (p.id !== proj.id) return p;
          var stages = stage ? p.stages.map(function (s) { return s.id === stage.id ? rec : s; }) : (p.stages || []).concat([rec]);
          return Object.assign({}, p, { stages: stages });
        });
        commit('Stage saved'); api.close();
      }
    }, { opener: opener });
  }

  // -------- Exam view --------
  var QP = A1.qparse;
  var examDraft = null;   // the in-progress exam (questions pasted, not yet confirmed)
  var examSession = null; // active test session {examId, questions[], answers[], score, shuffled, mode, timer, started}
  var examTimerID = 0, examTimerLeft = 0;

  function viewExam(today) {
    var out = [pagehead('Exam', 'Practice any question set')];
    var exams = state.exams || [];
    // Active test session
    if (examSession) { out.push(examSessionView(today)); return out; }
    // Paste / build a new exam
    out.push(el('div', { className: 'card span2' }, [
      el('div', { className: 'cardhead' }, [el('h4', { text: 'New question set' }), why('Paste numbered questions. The app detects the style (1. 1) (1) Q1 Ques 1 2.36). Confirm the blocks, then optionally paste answers.')]),
      examBuilderForm(today)
    ]));
    // Saved sets
    if (exams.length) {
      out.push(el('h3', { text: 'Saved sets (' + exams.length + ')' }));
      out.push(el('div', { className: 'card' }, exams.map(function (ex) {
        var total = ex.questions ? ex.questions.length : 0, runs = ex.history ? ex.history.length : 0;
        var lastRun = ex.history && ex.history.length ? ex.history[ex.history.length - 1] : null;
        return el('div', { className: 'msrow' }, [
          el('div', { className: 'mname' }, [el('b', { text: ex.title }), el('span', { className: 'msub', text: total + ' questions \u00b7 ' + runs + ' run' + (runs !== 1 ? 's' : '') + (lastRun ? ' \u00b7 last: ' + lastRun.score + '/' + lastRun.total : '') })]),
          el('button', { type: 'button', className: 'small primary', text: 'Start', onclick: function () { startExamSession(ex, 'order', null); } }),
          el('button', { type: 'button', className: 'small', text: 'Shuffle', onclick: function () { startExamSession(ex, 'shuffle', null); } }),
          el('button', { type: 'button', className: 'small', text: 'Practice', onclick: function () { startExamSession(ex, 'practice', null); } }),
          el('button', { type: 'button', className: 'roundbtn plain', 'aria-label': 'More options', onclick: function (ev) {
            openMenu(ev.currentTarget, ex.title, [
              { label: 'Edit title', fn: function () { var t = root.prompt('Title', ex.title); if (t && t.trim()) { state.exams = state.exams.map(function (x) { return x.id === ex.id ? Object.assign({}, x, { title: t.trim() }) : x; }); commit('Title saved'); } } },
              { label: 'Delete', fn: function () { if (!root.confirm('Delete "' + ex.title + '"?')) return; state.exams = state.exams.filter(function (x) { return x.id !== ex.id; }); commit('Deleted'); } }
            ]);
          } }, CH.icon('more'))
        ]);
      })));
    } else {
      out.push(empty('Paste a question set above to get started.'));
    }
    return out;
  }

  function examBuilderForm(today) {
    var body = el('div');
    var titleIn = el('input', { type: 'text', maxlength: 100, placeholder: 'Title (e.g. Chapter 3 test)', 'aria-label': 'Set title' });
    var pasteIn = el('textarea', { rows: 8, placeholder: 'Paste questions here...', 'aria-label': 'Questions text', className: 'wide' });
    var styleChips = el('div', { className: 'seg', role: 'radiogroup', 'aria-label': 'Numbering style' });
    var preview = el('div');
    var confirmed = false;
    var parsedQ = null, chosenStyle = null;
    function rebuildStyleChips(detected) {
      styleChips.textContent = '';
      var styles = [{ value: '', text: 'Auto' }].concat(QP.STYLES.map(function (s) { return { value: s, text: s }; }));
      styles.forEach(function (s) {
        var on = detected ? (s.value === '' || s.value === detected) : s.value === '';
        var btn = el('button', { type: 'button', role: 'radio', 'aria-checked': (s.value === chosenStyle || (s.value === '' && chosenStyle === null)) ? 'true' : 'false', text: s.text, onclick: function () {
          chosenStyle = s.value === '' ? null : s.value;
          rebuildStyleChips(detected);
          parseAndPreview();
        } });
        styleChips.appendChild(btn);
      });
    }
    function parseAndPreview() {
      var text = pasteIn.value;
      if (!text.trim()) { preview.textContent = ''; return; }
      var result = QP.parseQuestions(text, chosenStyle);
      parsedQ = result.questions;
      confirmed = false;
      rebuildStyleChips(result.style);
      preview.textContent = '';
      if (result.errors.length) append(preview, el('p', { className: 'muted', text: result.errors.join(' ') }));
      append(preview, el('p', { className: 'muted', text: parsedQ.length + ' question' + (parsedQ.length !== 1 ? 's' : '') + ' detected (style: ' + (result.style || 'none') + ').' }));
      var list = el('ol', { className: 'qlist' });
      parsedQ.forEach(function (q, qi) {
        var bodyText = q.body.join(' ').slice(0, 120);
        var item = el('li', null, [el('span', { className: 'qnum', text: q.label + ' ' }), el('span', { className: 'qbody', text: bodyText + (q.body.join(' ').length > 120 ? '…' : '') })]);
        list.appendChild(item);
      });
      append(preview, list);
      var confirmBtn = el('button', { type: 'button', className: 'primary', text: 'Confirm questions', onclick: function () { confirmQuestions(today); } });
      append(preview, confirmBtn);
    }
    var timer2 = 0;
    pasteIn.addEventListener('input', function () { clearTimeout(timer2); timer2 = setTimeout(parseAndPreview, 300); });
    rebuildStyleChips(null);
    append(body, [field('Title', titleIn, true), el('label', { className: 'wide' }, ['Questions', pasteIn]), el('div', { className: 'segrow' }, ['Style: ', styleChips]), preview]);

    function confirmQuestions(today) {
      if (!parsedQ || !parsedQ.length) { showMsg('No questions detected.'); return; }
      var title = titleIn.value.trim() || ('Exam ' + today);
      examDraft = { id: 'EX' + uid(), title: title, style: chosenStyle, questions: parsedQ, answers: parsedQ.map(function () { return ''; }) };
      // Show the answer paste step
      body.textContent = '';
      append(body, el('p', { className: 'muted', text: parsedQ.length + ' questions saved. Paste answers below (optional).' }));
      var ansPaste = el('textarea', { rows: 6, placeholder: 'Paste answers (same numbering)...', 'aria-label': 'Answers text', className: 'wide' });
      var ansPreview = el('div');
      var ansTimer = 0;
      ansPaste.addEventListener('input', function () {
        clearTimeout(ansTimer);
        ansTimer = setTimeout(function () {
          var text = ansPaste.value.trim();
          if (!text) { ansPreview.textContent = ''; return; }
          var r = QP.parseAnswers(text, parsedQ.length);
          examDraft.answers = r.answers;
          ansPreview.textContent = '';
          if (r.errors.length) append(ansPreview, el('p', { className: 'muted', text: r.errors.join(' ') }));
          append(ansPreview, el('p', { className: 'muted', text: 'Matched ' + r.answers.filter(function (a) { return a; }).length + ' of ' + parsedQ.length + ' answers.' }));
        }, 300);
      });
      append(body, [el('label', { className: 'wide' }, ['Answers (optional)', ansPaste]), ansPreview,
        el('div', { className: 'dactions' }, [
          el('button', { type: 'button', text: 'Skip answers', onclick: function () { saveExamDraft(); } }),
          el('button', { type: 'button', className: 'primary', text: 'Save and start', onclick: function () { saveExamDraft(); startExamSession(examDraft, 'order', null); } })
        ])
      ]);
    }
    function saveExamDraft() {
      if (!examDraft) return;
      state.exams = (state.exams || []).concat([examDraft]);
      commit('Question set saved');
      examDraft = null;
    }
    return body;
  }

  function startExamSession(ex, mode, timerMin) {
    var qs = ex.questions ? ex.questions.slice() : [];
    if (mode === 'shuffle') qs = qs.slice().sort(function () { return Math.random() - 0.5; });
    examSession = { examId: ex.id, questions: qs, userAnswers: qs.map(function () { return ''; }), score: 0, mode: mode || 'order', timerMin: timerMin, timerLeft: timerMin ? timerMin * 60 : 0, qIdx: 0, finished: false };
    if (timerMin > 0) {
      if (examTimerID) clearInterval(examTimerID);
      examTimerID = setInterval(function () {
        examSession.timerLeft--;
        if (examSession.timerLeft <= 0) { clearInterval(examTimerID); examTimerID = 0; finishExam(); }
        else render();
      }, 1000);
    }
    render();
  }

  function finishExam() {
    if (!examSession) return;
    var ex = (state.exams || []).filter(function (e) { return e.id === examSession.examId; })[0];
    if (!ex) { examSession = null; render(); return; }
    // Score: compare user answers to saved answers (simple presence check if answer not set)
    var score = 0, total = examSession.questions.length;
    examSession.questions.forEach(function (q, i) {
      var ua = (examSession.userAnswers[i] || '').trim().toLowerCase();
      var sa = (ex.answers[examSession.questions[i]._origIdx !== undefined ? examSession.questions[i]._origIdx : i] || '').trim().toLowerCase();
      if (ua && sa && ua === sa) score++;
    });
    // If no model answers: score = manually-entered count or 0
    var manualScore = examSession.manualScore !== undefined ? examSession.manualScore : 0;
    if (!ex.answers.some(function (a) { return a; })) score = manualScore;
    // Save to history
    var run = { id: 'ER' + uid(), date: today || todayISO(), score: score, total: total, mode: examSession.mode };
    // Add to a score track named after the exam
    var trackName = ex.title;
    var tr = (state.scoreTracks || []).filter(function (t) { return t.name === trackName && t.preset !== true; })[0];
    if (!tr) {
      tr = { id: 'TR' + uid(), name: trackName, type: 'number', note: 'Auto-created from exam results', preset: false, entries: [] };
      state.scoreTracks = (state.scoreTracks || []).concat([tr]);
    }
    var entry = { id: 'TE' + uid(), date: run.date, value: score, note: 'Mode: ' + run.mode };
    run.trackId = tr.id;
    state.scoreTracks = state.scoreTracks.map(function (t) {
      if (t.id !== tr.id) return t;
      return Object.assign({}, t, { entries: (t.entries || []).concat([entry]).sort(function (a, b) { return a.date < b.date ? -1 : 1; }) });
    });
    state.exams = state.exams.map(function (e) {
      if (e.id !== ex.id) return e;
      return Object.assign({}, e, { history: (e.history || []).concat([run]) });
    });
    examSession = null;
    commit('Exam finished: ' + score + '/' + total);
  }

  function examSessionView(today) {
    if (!examSession) return el('div');
    var sess = examSession, qs = sess.questions, q = qs[sess.qIdx];
    var out = el('div', { className: 'card span2' });
    // Timer display
    if (sess.timerMin > 0 && !sess.finished) {
      var m = Math.floor(sess.timerLeft / 60), s = sess.timerLeft % 60;
      append(out, el('div', { className: 'examtimer', 'aria-live': 'polite' }, m + ':' + (s < 10 ? '0' : '') + s));
    }
    if (sess.finished) {
      var ex = (state.exams || []).filter(function (e) { return e.id === sess.examId; })[0];
      var manualScoreIn = el('input', { type: 'number', min: 0, max: qs.length, step: 1, placeholder: '0', 'aria-label': 'Your score', value: sess.manualScore !== undefined ? String(sess.manualScore) : '' });
      var hasAnswers = ex && ex.answers && ex.answers.some(function (a) { return a; });
      append(out, [el('h4', { text: 'Finished! ' + qs.length + ' questions' }),
        hasAnswers ? el('p', { className: 'muted', text: 'Score calculated from model answers.' }) :
          el('div', null, [el('label', null, ['Enter your score out of ' + qs.length + ': ', manualScoreIn]), ' ',
            el('button', { type: 'button', className: 'small', text: 'Save score', onclick: function () { sess.manualScore = Number(manualScoreIn.value) || 0; } })]),
        el('button', { type: 'button', className: 'primary', text: 'Finish and save', onclick: function () { finishExam(); } }),
        el('button', { type: 'button', className: 'small', text: 'Cancel', onclick: function () { if (examTimerID) clearInterval(examTimerID); examTimerID = 0; examSession = null; render(); } })
      ]);
      return out;
    }
    // Show current question
    append(out, [
      el('div', { className: 'examhd' }, [el('span', { className: 'muted', text: (sess.qIdx + 1) + ' of ' + qs.length }), el('button', { type: 'button', className: 'small', text: 'End test', onclick: function () { sess.finished = true; render(); } })]),
      el('div', { className: 'qcard' }, [el('div', { className: 'qlabel', text: q.label }), el('div', { className: 'qbody' }, q.body.map(function (l) { return el('p', null, l || el('br')); })),
        q.parts.length ? el('ul', null, q.parts.map(function (pt) { return el('li', null, [el('b', { text: '(' + pt.key + ') ' }), pt.body.join(' ')].filter(Boolean)); })) : ''])
    ]);
    if (sess.mode === 'practice') {
      var ex2 = (state.exams || []).filter(function (e) { return e.id === sess.examId; })[0];
      var modelAns = ex2 && ex2.answers ? ex2.answers[sess.qIdx] || '' : '';
      if (modelAns) append(out, el('div', { className: 'card tint' }, el('p', { text: 'Answer: ' + modelAns })));
    } else {
      var ansIn = el('textarea', { rows: 3, className: 'wide', placeholder: 'Your answer...', 'aria-label': 'Your answer', value: sess.userAnswers[sess.qIdx] || '' });
      ansIn.addEventListener('input', function () { sess.userAnswers[sess.qIdx] = ansIn.value; });
      append(out, ansIn);
    }
    // Nav buttons
    var nav = el('div', { className: 'dactions' });
    if (sess.qIdx > 0) append(nav, el('button', { type: 'button', text: '\u2190 Prev', onclick: function () { sess.qIdx--; render(); } }));
    if (sess.qIdx < qs.length - 1) append(nav, el('button', { type: 'button', className: 'primary', text: 'Next \u2192', onclick: function () { sess.qIdx++; render(); } }));
    else append(nav, el('button', { type: 'button', className: 'primary', text: 'Finish', onclick: function () { sess.finished = true; render(); } }));
    append(out, nav);
    return out;
  }

  // -------- Notes view --------
  var notesDB = A1.notes;
  var currentNoteId = null;
  var noteEditorBody = '';
  var notesDBReady = false;
  notesDB.open().then(function () {
    notesDBReady = true;
    // One-time migration from old state.notes if any
    if (Array.isArray(state.notes) && state.notes.length) {
      notesDB.migrateFromState(state.notes).then(function (ids) {
        if (ids.length) {
          // Update noteMeta for migrated notes
          ids.forEach(function (id) {
            var old = state.notes.filter(function (n) { return n.id === id; })[0];
            if (old && !(state.noteMeta || []).some(function (m) { return m.id === id; })) {
              state.noteMeta = (state.noteMeta || []).concat([{ id: id, title: old.title || 'Untitled', folder: '', createdAt: old.createdAt || '', updatedAt: old.updatedAt || '' }]);
            }
          });
          delete state.notes;
          commit();
        }
      }).catch(function () { /* non-fatal */ });
    }
  }).catch(function () { notesDBReady = false; });

  function viewNotes(today) {
    var meta = state.noteMeta || [];
    var folders = [], seen = {};
    meta.forEach(function (n) { if (n.folder && !seen[n.folder]) { folders.push(n.folder); seen[n.folder] = true; } });
    var out = [pagehead('Notes')];
    // Toolbar
    var toolbar = el('div', { className: 'notestbar' }, [
      el('button', { type: 'button', className: 'small primary', text: '+ Note', onclick: function () { openNoteEditor(null, today); } }),
      el('button', { type: 'button', className: 'small', text: '+ Folder', onclick: function () {
        var f = root.prompt('Folder name');
        if (f && f.trim()) { showMsg('Folder "' + f.trim() + '" ready. Add a note to it.'); }
      } }),
      el('button', { type: 'button', className: 'small', text: 'Link vault', onclick: function () { linkVault(); } })
    ]);
    out.push(toolbar);
    if (!notesDBReady) out.push(el('p', { className: 'muted', text: 'Notes storage is not available in this browser.' }));
    // Notes by folder
    var notesByFolder = {};
    meta.forEach(function (n) { var f = n.folder || ''; (notesByFolder[f] = notesByFolder[f] || []).push(n); });
    var allFolders = [''].concat(folders);
    allFolders.forEach(function (f) {
      var notes = notesByFolder[f] || [];
      if (!notes.length && f !== '') return;
      if (f) out.push(el('h4', { text: f }));
      if (!notes.length) { out.push(el('p', { className: 'muted', text: 'No notes yet. Click "+ Note" to create one.' })); return; }
      out.push(el('div', { className: 'card notelist' }, notes.map(function (n) {
        return el('button', { type: 'button', className: 'noterow' + (n.id === currentNoteId ? ' active' : ''), 'aria-pressed': n.id === currentNoteId ? 'true' : 'false', onclick: function () { openNoteEditor(n, today); } }, [
          el('span', { className: 'notetitle', text: n.title }),
          n.updatedAt ? el('span', { className: 'muted mini', text: n.updatedAt.slice(0, 10) }) : '',
          n.linkedTo ? el('span', { className: 'chip tint mini', text: n.linkedTo.type }) : ''
        ]);
      })));
    });
    // Vault section
    out.push(el('details', { className: 'tablebox' }, [el('summary', { text: 'Vault (Obsidian link)' }), el('div', { id: 'vaultarea' }, el('p', { className: 'muted', text: 'Loading…' }))]));
    // Lazy-load vault list when the section opens
    var vaultDet = out[out.length - 1];
    vaultDet.addEventListener('toggle', function () {
      if (vaultDet.open) loadVaultArea();
    });
    return out;
  }

  function openNoteEditor(meta, today) {
    currentNoteId = meta ? meta.id : null;
    var id = meta ? meta.id : ('N' + uid());
    var now = today || todayISO();
    openModal(meta ? meta.title : 'New note', function (body, api) {
      var titleIn = el('input', { type: 'text', maxlength: 150, value: meta ? meta.title : '', placeholder: 'Title', 'aria-label': 'Note title' });
      var folderIn = el('input', { type: 'text', maxlength: 100, value: meta ? (meta.folder || '') : '', placeholder: 'Folder (optional)', 'aria-label': 'Folder' });
      var editor = el('div', { className: 'noteeditor', contenteditable: 'true', 'aria-label': 'Note body', role: 'textbox', 'aria-multiline': 'true' });
      // Load body
      if (notesDBReady) {
        notesDB.getNote(id).then(function (body2) { if (body2) editor.textContent = body2; }).catch(function () {});
      }
      // Keyboard shortcuts for Markdown-like behaviour
      editor.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          // Continue list if on a list line
          var sel = root.getSelection();
          if (!sel || !sel.rangeCount) return;
          var range = sel.getRangeAt(0);
          var node = range.startContainer;
          var lineText = node.textContent || '';
          var m = /^(- |\d+\. )/.exec(lineText);
          if (m) { ev.preventDefault(); document.execCommand('insertText', false, '\n' + m[1]); }
        }
      });
      var saveTimer = 0;
      function scheduleSave() {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(function () {
          var body3 = noteBodyToMd(editor);
          if (notesDBReady) notesDB.putNote(id, body3).catch(function () {});
          var title = titleIn.value.trim() || 'Untitled';
          var existing = (state.noteMeta || []).filter(function (n) { return n.id === id; })[0];
          var rec = { id: id, title: title, folder: folderIn.value.trim(), createdAt: existing ? existing.createdAt : now, updatedAt: now };
          if (existing) state.noteMeta = state.noteMeta.map(function (n) { return n.id === id ? rec : n; });
          else state.noteMeta = (state.noteMeta || []).concat([rec]);
          store.save(state);
        }, 500);
      }
      editor.addEventListener('input', scheduleSave);
      titleIn.addEventListener('input', scheduleSave);
      folderIn.addEventListener('input', scheduleSave);
      // Floating toolbar on selection
      var floatTb = el('div', { className: 'floattb', hidden: true }, [
        el('button', { type: 'button', text: 'B', title: 'Bold', onclick: function () { document.execCommand('bold'); } }),
        el('button', { type: 'button', text: 'I', title: 'Italic', onclick: function () { document.execCommand('italic'); } }),
        el('button', { type: 'button', text: 'U', title: 'Underline', onclick: function () { document.execCommand('underline'); } })
      ]);
      editor.addEventListener('mouseup', function () {
        var sel = root.getSelection();
        floatTb.hidden = !sel || sel.isCollapsed;
      });
      var exportBtn = el('button', { type: 'button', className: 'small', text: 'Export Markdown', onclick: function () {
        var md = noteBodyToMd(editor);
        var blob = new Blob([md], { type: 'text/markdown' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url; a.download = (titleIn.value.trim() || 'note') + '.md';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      } });
      var deleteBtn = meta ? el('button', { type: 'button', className: 'small danger', text: 'Delete', onclick: function () {
        if (!root.confirm('Delete this note?')) return;
        state.noteMeta = (state.noteMeta || []).filter(function (n) { return n.id !== id; });
        if (notesDBReady) notesDB.deleteNote(id).catch(function () {});
        commit('Note deleted'); api.close();
      } }) : '';
      append(body, [field('Title', titleIn, true), field('Folder', folderIn, true), floatTb, editor, el('div', { className: 'dactions' }, [deleteBtn, exportBtn])]);
    }, { opener: null, onclose: function () { currentNoteId = null; } });
  }

  function noteBodyToMd(el2) {
    // Simple conversion: textContent is good enough for now
    return el2.innerText || el2.textContent || '';
  }

  function linkVault() {
    if (!root.showDirectoryPicker) {
      toast('Vault linking needs desktop Chrome or Edge.', null, 6000);
      return;
    }
    root.showDirectoryPicker({ mode: 'read' }).then(function (handle) {
      return notesDB.saveVaultHandle(handle).then(function () {
        toast('Vault linked. Open the Vault section on the Notes page.');
        loadVaultArea();
      });
    }).catch(function (e) {
      if (e && e.name !== 'AbortError') toast('Could not link vault: ' + (e.message || e));
    });
  }

  function loadVaultArea() {
    var area = document.getElementById('vaultarea');
    if (!area) return;
    if (!notesDBReady) { area.textContent = ''; append(area, el('p', { className: 'muted', text: 'IndexedDB not available.' })); return; }
    if (!root.showDirectoryPicker) {
      area.textContent = '';
      append(area, el('p', { className: 'muted', text: '(i) Vault linking needs desktop Chrome or Edge.' }));
      return;
    }
    notesDB.getVaultHandle().then(function (handle) {
      area.textContent = '';
      if (!handle) {
        append(area, [el('p', { className: 'muted', text: 'No vault linked yet.' }), el('button', { type: 'button', className: 'small', text: 'Link vault folder', onclick: function () { linkVault(); } })]);
        return;
      }
      handle.requestPermission({ mode: 'read' }).then(function (perm) {
        if (perm !== 'granted') { append(area, el('p', { className: 'muted', text: 'Permission not granted. Click the button to re-link.' })); return; }
        var list = [];
        var iter = handle.values();
        function readNext() {
          return iter.next().then(function (r) {
            if (r.done) { renderVaultList(area, handle, list); return; }
            if (r.value.kind === 'file' && /\.md$/.test(r.value.name)) list.push(r.value);
            return readNext();
          });
        }
        return readNext();
      });
    }).catch(function (e) {
      area.textContent = '';
      append(area, el('p', { className: 'muted', text: 'Could not read vault: ' + (e.message || e) }));
    });
  }

  function renderVaultList(area, dirHandle, entries) {
    area.textContent = '';
    if (!entries.length) { append(area, el('p', { className: 'muted', text: 'No .md files found in vault.' })); return; }
    append(area, el('p', { className: 'muted', text: entries.length + ' .md files in vault (read-only).' }));
    append(area, el('ul', { className: 'clean' }, entries.slice(0, 50).map(function (fh) {
      return el('li', null, [el('button', { type: 'button', className: 'link', text: fh.name, onclick: function () { openVaultFile(fh); } })]);
    })));
  }

  function openVaultFile(fh) {
    fh.getFile().then(function (file) {
      return file.text();
    }).then(function (text) {
      openModal(fh.name, function (body, api) {
        append(body, [el('pre', { className: 'vaultmd', text: text }),
          el('div', { className: 'dactions' }, [
            el('button', { type: 'button', className: 'primary', text: 'Copy to Notes', onclick: function () {
              var id2 = 'N' + uid();
              var title = fh.name.replace(/\.md$/, '');
              var now2 = todayISO();
              if (notesDBReady) notesDB.putNote(id2, text).catch(function () {});
              state.noteMeta = (state.noteMeta || []).concat([{ id: id2, title: title, folder: 'Vault', createdAt: now2, updatedAt: now2 }]);
              commit('Note copied'); api.close();
            } }),
            el('button', { type: 'button', text: 'Close', onclick: api.close })
          ])
        ]);
      });
    }).catch(function (e) {
      toast('Could not read file: ' + (e.message || e));
    });
  }

  var VIEWS = {
    dashboard: viewDashboard, timeline: viewTimeline, syllabus: viewSyllabus,
    log: viewLog, deadlines: viewDeadlines,
    projects: viewProjects, checkin: viewCheckin, settings: viewSettings, targets: viewTargets, milestones: viewMilestones, risks: viewRisks,
    planner: viewPlanner, reports: viewReports, metrics: viewMetrics,
    exam: viewExam, notes: viewNotes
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
