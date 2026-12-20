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

  var state = store.load();
  var weekOffset = 0;
  var lastRoute = '';

  var RESULTS = ['S', 'S*', 'M', 'T'];
  var LOG_LANES = ['M', 'P', 'other'];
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

  function showMsg(text) {
    var m = document.getElementById('msg');
    m.textContent = text || '';
    m.hidden = !text;
  }

  function commit(text) {
    if (!store.save(state)) { showMsg(store.lastError); render(); return; }
    if (text !== undefined) showMsg(text);
    render();
  }

  // ---------- derived data ----------

  // College-week hours relative to the hours the block weeks assume.
  function pace() {
    var p = PC.weeklyBase(state.settings) / D.planHoursPerWeek;
    return Math.min(4, Math.max(0.25, p)); // same clamp as schedule.js
  }

  function schedule(today) {
    return S.computeSchedule(D.blocks, PC.planStartOf(state, today), PC.allBusy(state.settings), state.blocksDone,
      { today: today, pace: pace() });
  }

  function statusCell(e, today) {
    var st = statusOf(e, today);
    return [flag(st.toUpperCase()), e.lateDays > 0 ? ' ' + e.lateDays + ' d late' : ''];
  }

  var blockById = {};
  D.blocks.forEach(function (b) { blockById[b.id] = b; });

  function statusOf(e, today) { return S.blockStatus(e, today, !!state.blocksDone[e.id]); }

  function currentEntry(sched, lane, today) {
    var list = sched.filter(function (e) { return e.lane === lane && !state.blocksDone[e.id]; });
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

  function nextItems(blockId, n) {
    return D.syllabus.filter(function (it) {
      return it.blockId === blockId && itemState(it.id).status !== 'done';
    }).slice(0, n);
  }

  function deadlines() {
    var list = D.deadlines.map(function (d) {
      var o = state.deadlines[d.id] || {};
      return {
        id: d.id, title: d.title, kind: d.kind, verify: d.verify, links: d.links || [],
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
    if (!c.r) c.r = PC.risks(state, today);
    return c.r;
  }
  function gate29(today) {
    var rows = derived(today).p.deadlines.filter(function (d) { return d.deadlineId === 'GATE29'; });
    if (!rows.length) return null;
    var worst = rows.reduce(function (a, b) { return b.margin.likely < a.margin.likely ? b : a; });
    return { row: worst, likely: worst.margin.likely, optimistic: Math.min.apply(null, rows.map(function (d) { return d.margin.optimistic; })),
      pessimistic: Math.min.apply(null, rows.map(function (d) { return d.margin.pessimistic; })) };
  }
  var K_MIN_WEEKS = PC.K.minWeeks;
  function days(n) { return Math.abs(n) + (Math.abs(n) === 1 ? ' day' : ' days'); }
  // Short spans stay in days; long spans read as weeks, months or years so a big number is not alarming nonsense.
  function span(n) {
    var a = Math.abs(n);
    if (a < 60) return days(a);
    if (a < 365) return 'about ' + Math.round(a / 30.4) + ' months';
    var y = Math.round(a / 36.5) / 10;
    return 'about ' + y + ' years';
  }
  function fitSentence(g, p) {
    if (!g) return 'GATE 2029 deadline not found in the plan data.';
    if (p && p.hours.usingPlan) {
      return 'Based on ' + (p.hours.hoursSet ? 'your ' + p.hours.planned + ' h/week' : 'a reference ' + p.hours.planned + ' h/week (set yours in Settings)') + ' until about ' + K_MIN_WEEKS + ' weeks are logged, the plan finishes '
        + (g.likely >= 0 ? span(g.likely) + ' before' : span(g.likely) + ' after') + ' the GATE 2029 deadline (' + g.row.date + '). This is not your pace yet.';
    }
    var o = g.optimistic >= 0 ? span(g.optimistic) + ' early' : span(g.optimistic) + ' late';
    var q = g.pessimistic >= 0 ? span(g.pessimistic) + ' early' : span(g.pessimistic) + ' late';
    return (g.likely >= 0 ? 'At your pace the plan finishes ' + span(g.likely) + ' before' : 'At your pace the plan finishes ' + span(g.likely) + ' after')
      + ' the GATE 2029 deadline (' + g.row.date + '). Range: ' + o + ' to ' + q + '.';
  }
  function fitHelp(g, today, p) {
    if (!g || g.likely >= 0) return '';
    var need = PC.hoursNeeded(state, today, 'GATE29', {});
    var s = p.hours.usingPlan ? '' : 'Why: the whole plan is about ' + D.planHoursPerWeek + ' h/week for two years, and you are logging ' + round1(p.hours.likely) + ' h/week, so it stretches in proportion. ';
    return s + (need !== null ? 'About ' + need + ' h/week would meet the deadline; the Reports view shows which items to cut if that is not possible.' : 'More hours alone cannot close it; the Reports view shows which items to cut.');
  }
  function addExamWeekAt(iso, buffer) {
    state.settings.examWeeks = PC.addExamWeek(state.settings.examWeeks, iso, { buffer: !!buffer });
    commit('Exam week added (Monday to Sunday' + (buffer ? ', plus 7 buffer days' : '') + '). Projections updated.');
  }

  function riskCard(r) {
    return card(r.severity, [
      el('div', { className: 'row' }, [chip(r.severity), el('h4', { text: r.title })]),
      el('p', { text: r.evidence }),
      r.marginDays !== null && r.marginDays !== undefined ? el('p', { className: 'muted mono', text: 'Margin: ' + r.marginDays + ' days' }) : '',
      el('p', null, [el('b', { text: 'What to do: ' }), r.fix])
    ]);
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

  // Shown on the dashboard until the user enters how many hours per week they can study.
  function hoursPrompt() {
    var inp = el('input', { type: 'number', min: 1, max: 80, step: 0.5, placeholder: 'e.g. 15', 'aria-label': 'Hours I can study per week' });
    return el('form', { className: 'card info', onsubmit: function (ev) {
      ev.preventDefault();
      var n = num(inp.value, 0);
      if (!(n > 0 && n <= 80)) { showMsg('Enter hours per week between 1 and 80.'); return; }
      state.settings.capacity.college = n;
      commit('Weekly hours saved. Projections and targets now use ' + n + ' h/week.');
    } }, [el('div', { className: 'label mono muted', text: 'SET YOUR WEEKLY HOURS' }),
      el('p', null, 'How many hours per week can you study? Targets, projections and the GATE 2029 check are computed from this number, and later blended with the hours you log. Until you set it, the figures use a reference ' + D.planHoursPerWeek + ' h/week.'),
      el('div', { className: 'row' }, [field('Hours I can study per week', inp), el('button', { type: 'submit', text: 'Save hours' })])]);
  }

  function viewDashboard(today) {
    var c = derived(today), p = c.p, g = gate29(today);
    var mon = S.weekStart(today), wt = PC.weeklyTargets(state, mon, today), wr = PC.weeklyReport(state, mon, today);
    var rs = riskList(today), rc = PC.riskCounts(rs), high = rc.high;
    var out = [el('h2', { text: 'Dashboard' }),
      el('p', { className: 'muted mono', text: today + '  |  plan start ' + PC.planStartOf(state, today) + (S.isISO(state.settings.planStart) ? '' : ' (automatic)') + '  |  scope ' + state.settings.scope })];

    if (PC.hoursSetting(state.settings) === null) out.push(hoursPrompt());
    var fitCls = !g ? 'info' : g.likely >= 0 && g.pessimistic >= 0 ? 'ok' : g.likely >= 0 ? 'medium' : 'high';
    out.push(card(fitCls, [el('div', { className: 'label mono muted', text: 'GATE 2029 FIT' }),
      el('div', { className: 'bigfit' }, [g ? chip(g.likely >= 0 ? (g.pessimistic >= 0 ? 'fits' : 'tight') : 'late') : '', ' ', fitSentence(g, p)]),
      el('p', { className: 'muted', text: 'Computed from hours and units, not a fixed calendar. Pace: ' + p.hours.source + '.' }),
      fitHelp(g, today, p) ? el('p', { text: fitHelp(g, today, p) }) : '',
      el('div', { className: 'row' }, [el('a', { href: '#risks', text: 'See risks' }), el('a', { href: '#timeline', text: 'See timeline' })])]));
    if (!p.exam.entered) {
      out.push(el('div', { className: 'alert' }, [el('b', { text: 'No exam weeks entered. ' }),
        'Dates are optimistic; a typical year adds about ' + p.exam.typicalAddedDays + ' days. ',
        el('button', { type: 'button', className: 'small', text: 'Add this week as exam week', onclick: function () { addExamWeekAt(today, false); } }), ' ',
        el('a', { href: '#settings', text: 'Pick other weeks' })]));
    }

    out.push(el('div', { className: 'grid' }, [
      kpi('Hours this week', wr.hours, 'h', 'Target ' + (wt.exam ? 'none (exam week)' : wt.beforeStart ? 'none (before plan start)' : wt.hours + ' h') + (wr.hoursPct !== null ? ', ' + wr.hoursPct + '%' : ''), ''),
      kpi('Projection pace', round1(p.hours.likely), 'h/wk', 'Range ' + round1(p.hours.pessimistic) + ' to ' + round1(p.hours.optimistic) + ' h; ' + p.hours.weeksLogged + ' week(s) logged'),
      kpi('Week status', wt.status, '', 'Targets: ' + wt.targets.length + ' units, ' + wt.tests.length + ' test(s)'),
      kpi('Open risks', rc.open, '', high + ' high severity', high ? 'high' : '')
    ]));

    out.push(el('h3', { text: 'Risks' }));
    var top = rs.filter(function (r) { return r.severity !== 'info'; }).slice(0, 3);
    out.push(top.length ? el('div', { className: 'grid' }, top.map(riskCard)) : card('ok', [el('b', { text: 'No active risks.' }), el('p', { className: 'muted', text: 'Risks come from your logs: pace, sleep, retests and deadline margin.' })]));
    if (rc.open > top.length) out.push(el('p', null, el('a', { href: '#risks', text: 'All ' + rc.open + ' open risks' })));

    out.push(el('h3', { text: 'Weekly hours, last 8 weeks' }));
    out.push(chartBox(CH.bars(weekBars(today, 8)), 'Bars are logged hours. The red tick is that week\'s target (your weekly hours; 0 in exam weeks). Weeks before the plan start are not shown.'));

    out.push(el('h3', { text: 'Projected finish by lane' }));
    var rowsL = ['M', 'P'].map(function (l) {
      var e = p.lanes[l].end;
      return { label: 'Lane ' + l, optimistic: e.optimistic, likely: e.likely, pessimistic: e.pessimistic };
    });
    out.push(chartBox(CH.bands(rowsL, { marks: gateMarks(today) }), 'Band: optimistic to pessimistic end of the last block. Black tick: likely.'));

    out.push(el('h3', { text: 'This week\'s targets' }));
    out.push(wt.targets.length ? el('ul', { className: 'clean' }, wt.targets.slice(0, 5).map(function (t) {
      return el('li', null, [chip(t.status), ' ', t.text]);
    })) : empty(wt.exam ? 'Exam week: no study target. Rest and revise lightly.' : 'No open items. Check Syllabus for missing totals.'));
    out.push(el('p', null, el('a', { href: '#targets', text: 'All targets' })));

    out.push(el('h3', { text: 'Current block per lane' }));
    var sched = schedule(today);
    out.push(table(['Lane', 'Block', 'Projected', 'Days left', 'Status'], D.lanes.map(function (l) {
      var e = currentEntry(sched, l.id, today);
      if (!e) return [l.title, 'All blocks done', '', '', ''];
      return [l.title, e.id + ': ' + blockById[e.id].title, e.projectedStart + ' to ' + e.projectedEnd,
        String(S.daysLeft(e, today)), statusCell(e, today)];
    }), null, true));

    out.push(el('h3', { text: 'Next 5 deadlines' }));
    var up = S.upcomingDeadlines(deadlines(), today);
    out.push(up.length ? table(['Date', 'Days left', 'Deadline', 'Status'], up.map(function (d) {
      return [d.date, [String(d.daysLeft), d.alert ? [' ', flag('ALERT')] : ''], d.title, d.status];
    })) : empty('No upcoming dated deadlines.'));

    var due = S.dueOn(state.problems, today);
    out.push(el('p', null, [due.length + ' M re-solve(s) due today or overdue. ', el('a', { href: '#problems', text: 'Open Problems' })]));
    return out;
  }

  function gateMarks(today) {
    var marks = [], g = D.deadlines.filter(function (d) { return d.id === 'GATE29'; })[0];
    if (g && S.isISO(g.date)) marks.push({ date: g.date, label: 'GATE 2029', cls: '' });
    var cp = PC.checkpointDate(state.settings);
    marks.push({ date: cp.date, label: 'Checkpoint' + (cp.assumed ? ' (assumed)' : ''), cls: '' });
    marks.push({ date: today, label: 'Today', cls: '' });
    return marks;
  }

  function viewTimeline(today) {
    var sched = schedule(today);
    var out = [el('h2', { text: 'Timeline' }),
      el('p', { className: 'muted', text: 'Planned = no exam periods, ' + D.planHoursPerWeek + ' h weeks. Projected = your exam weeks, your logged pace, done ticks, and unfinished blocks extended to today. Deadlines never move.' })];
    var pr = derived(today).p, cpt = PC.gate2030Checkpoint(state, today, { projection: pr });
    out.push(el('div', { className: 'alert' + (cpt.tripped ? ' bad' : '') }, [chip(cpt.tripped ? 'tripped' : 'clear'), ' GATE 2030 checkpoint ' + cpt.date + ' (' + cpt.source + '): ' +
      (cpt.marginDays === null ? 'no data' : (cpt.marginDays >= 0 ? cpt.marginDays + ' days of margin on M15 and P12' : (-cpt.marginDays) + ' days short on M15 or P12')) + '.']));
    D.lanes.forEach(function (l) {
      var rows = pr.blocks.filter(function (b) { return b.lane === l.id && !b.done; }).map(function (b) {
        return { label: b.id, optimistic: b.optimistic.end, likely: b.likely.end, pessimistic: b.pessimistic.end };
      });
      out.push(el('h3', { text: 'Lane ' + l.id + ' bands: ' + l.title }));
      out.push(rows.length ? chartBox(CH.bands(rows, { marks: gateMarks(today), label: 'Block end dates, lane ' + l.id }), 'Each row is a block end date: band optimistic to pessimistic, black tick likely. Dashed lines: GATE 2029, the 1 Sep 2028 checkpoint comparison date, today.') : empty('All blocks in this lane are done.'));
    });
    D.lanes.forEach(function (l) {
      var list = sched.filter(function (e) { return e.lane === l.id; });
      out.push(el('h3', { text: 'Lane ' + l.id + ': ' + l.title }));
      out.push(table(['Block', 'Title', 'Weeks', 'Planned', 'Projected', 'Shift', 'Status', 'Done'], list.map(function (e) {
        var box = el('input', { type: 'checkbox', checked: !!state.blocksDone[e.id], 'aria-label': 'Done ' + e.id, onchange: function (ev) {
          if (ev.target.checked) state.blocksDone[e.id] = today; else delete state.blocksDone[e.id];
          commit();
        } });
        return [e.id, blockById[e.id].title, String(e.weeks), e.plannedStart + ' to ' + e.plannedEnd,
          e.projectedStart + ' to ' + e.projectedEnd, (e.shiftDays > 0 ? '+' : '') + e.shiftDays + ' d',
          statusCell(e, today), [box, state.blocksDone[e.id] ? ' ' + state.blocksDone[e.id] : '']];
      }), function (i) { var st = statusOf(list[i], today); return st === 'current' || st === 'overdue' ? 'current' : ''; }));
    });

    var dls = deadlines();
    var conflicts = S.deadlineConflicts(sched, dls);
    out.push(el('h3', { text: 'Conflicts' }));
    out.push(conflicts.length ? table(['Block', 'Projected end', 'Deadline', 'Deadline date', 'Days late'], conflicts.map(function (c) {
      var d = dls.filter(function (x) { return x.id === c.deadlineId; })[0];
      return [c.blockId, c.projectedEnd, [flag('CONFLICT'), ' ', d ? d.title : c.deadlineId], c.deadlineDate, String(c.daysLate)];
    })) : empty('No conflicts: every feeder block ends before its deadline.'));

    out.push(el('h3', { text: 'Deadlines (fixed)' }));
    out.push(table(['Date', 'Deadline', 'Kind', ''], dls.map(function (d) {
      return [d.date || 'recurring', d.title, d.kind, flag('FIXED')];
    })));

    out.push(el('h3', { text: 'After the scheduled blocks (outline, not scheduled)' }));
    out.push(table(['Period', 'Lane M', 'Lane P', 'Notes'], D.outline.map(function (o) {
      return [o.period, o.laneM, o.laneP, o.notes];
    })));
    return out;
  }

  function viewSyllabus(today) {
    var sched = schedule(today);
    var out = [el('h2', { text: 'Syllabus' }),
      el('p', { className: 'muted', text: 'Mastery is scored /12 with the rubric in docs/05. 10+ advance, 8-9 advance and revise, below 8 stay.' })];
    out = out.concat(trackerSection(today));
    out.push(el('h3', { text: 'Block checklist' }));
    D.lanes.forEach(function (l) {
      out.push(el('h4', { text: 'Lane ' + l.id + ': ' + l.title }));
      D.blocks.filter(function (b) { return b.lane === l.id; }).forEach(function (b) {
        var items = D.syllabus.filter(function (it) { return it.blockId === b.id; });
        var doneN = items.filter(function (it) { return itemState(it.id).status === 'done'; }).length;
        var e = sched.filter(function (x) { return x.id === b.id; })[0];
        var st = statusOf(e, today);
        var det = el('details', { open: st === 'current' || st === 'overdue' }, [
          el('summary', { text: b.id + ': ' + b.title + ' (' + doneN + '/' + items.length + ') [' + st.toUpperCase() + ']' }),
          el('p', { className: 'muted', text: 'Sources: ' + b.sources + '. Exit test: ' + b.exitTest + '.' }),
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
        ]);
        out.push(det);
      });
    });
    out.push(el('h3', { text: 'Mastery rubric' }));
    out.push(table(['Criterion', '0', '1', '2'], D.rubric.map(function (r) { return [r.criterion].concat(r.levels); })));
    return out;
  }

  function viewPlanner(today) {
    var sched = schedule(today);
    var mon = S.addDays(S.weekStart(today), 7 * weekOffset);
    var out = [el('h2', { text: 'Planner: week of ' + mon }),
      el('div', { className: 'row' }, [
        el('button', { type: 'button', text: 'Previous week', onclick: function () { weekOffset--; render(); } }),
        el('button', { type: 'button', text: 'This week', onclick: function () { weekOffset = 0; render(); } }),
        el('button', { type: 'button', text: 'Next week', onclick: function () { weekOffset++; render(); } })
      ]),
      el('p', { className: 'muted', text: 'Your week ' + PC.weeklyBase(state.settings) + ' h (pace ' + round1(pace()) +
        ' of the ' + D.planHoursPerWeek + ' h plan; sets projected block lengths). Holiday ' + state.settings.capacity.holiday + ' h, exam ' +
        state.settings.capacity.exam + ' h: shown only. Day pattern from docs/07.' })];

    var targets = [];
    D.lanes.forEach(function (l) {
      var e = entryOn(sched, l.id, mon, today) || entryOn(sched, l.id, S.addDays(mon, 6), today);
      if (!e) return;
      nextItems(e.id, 3).forEach(function (it) {
        targets.push(el('li', { text: e.id + ': ' + it.title + ' (target: ' + it.target + ')' }));
      });
    });
    out.push(el('div', { className: 'box' }, [el('b', { text: 'Targets this week' }),
      targets.length ? el('ul', { className: 'plain' }, targets) : empty('No open syllabus items in the current blocks.')]));

    var days = [];
    for (var i = 0; i < 7; i++) days.push(dayCard(sched, S.addDays(mon, i), i, today));
    out.push(el('div', { className: 'days' }, days));
    return out;
  }

  function dayCard(sched, day, i, today) {
    var busy = busyOn(day);
    var sugg = [];
    var pattern = D.collegeDays[i];
    if (busy) sugg.push({ key: 'busy', text: 'Busy: ' + (busy.label || 'exam/busy') + '. Drills only.' });
    else {
      D.lanes.forEach(function (l) {
        var hours = pattern[l.id];
        var e = entryOn(sched, l.id, day, today);
        if (!hours || !e) return;
        var it = nextItems(e.id, 1)[0];
        sugg.push({ key: l.id, text: l.id + ' ' + hours + ': ' + e.id + (it ? ' - ' + it.title : ' - exit test / review') });
      });
    }
    sugg.push({ key: 'drills', text: 'Drills: Zetamac 10 min + Anki 15 min' });
    if (i === 6) {
      sugg.push({ key: 'review', text: 'Sunday review (1 h): totals, re-solves, next week' });
      var gate = deadlines().filter(function (d) { return d.id === 'GATE29'; })[0];
      if (!busy && day >= D.gaFrom && gate && day < gate.date) {
        sugg.push({ key: 'ga', text: 'GATE General Aptitude: one timed past-paper section (45 min)' });
      }
    }

    var checks = state.planner.checks;
    var tasks = state.planner.tasks[day] || [];
    var input = el('input', { type: 'text', placeholder: 'Add task', 'aria-label': 'Task for ' + day, maxlength: 200 });
    return el('div', { className: 'day' + (day === today ? ' today' : '') }, [
      el('b', { text: DAY_NAMES[i] + ' ' + day + (day === today ? ' (today)' : '') }),
      el('ul', null, sugg.map(function (s) {
        var k = day + '|' + s.key;
        return el('li', null, el('label', { className: 'check' }, [
          el('input', { type: 'checkbox', checked: !!checks[k], onchange: function (ev) {
            if (ev.target.checked) checks[k] = true; else delete checks[k];
            commit();
          } }), s.text]));
      }).concat(tasks.map(function (t) {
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
      lane: select(LOG_LANES, 'M'),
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
    var itemSel = el('select', { 'aria-label': 'Item studied' }, [el('option', { value: '', text: '(none: hours only)' })].concat(BK.books.map(function (b) {
      return el('optgroup', { label: b.title }, BK.items.filter(function (i) { return i.book === b.id; }).map(function (i) { return el('option', { value: i.id, text: i.title }); }));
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
      field('Date', f.date), field('Lane', f.lane), field('Subject / topic', f.topic), field('Total h', f.hours),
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
      var sl = ls.filter(function (l) { return l.sleep !== '' && l.sleep !== undefined; });
      return [w, String(byLane('M')), String(byLane('P')), String(byLane('other')), String(round1(sum(ls, 'hours'))),
        String(round1(sum(ls, 'hHours'))), String(sum(ls, 'attempted')), String(sum(ls, 'solved')),
        String(round1(sum(ls, 'fatigue') / ls.length)), sl.length ? String(round1(sum(sl, 'sleep') / sl.length)) : ''];
    });

    return [el('h2', { text: 'Study log' }),
      el('p', { className: 'muted', text: 'H-hours = time on problems you cannot yet solve easily, unaided, or under timed test conditions. Total hours are not H-hours.' }), form,
      el('h3', { text: 'Weekly totals' }),
      weekRows.length ? table(['Week of', 'M h', 'P h', 'Other h', 'Total h', 'H-h', 'Attempted', 'Solved', 'Avg fatigue', 'Avg sleep'], weekRows) : empty('No entries yet.'),
      el('h3', { text: 'Entries' }),
      logs.length ? table(['Date', 'Lane', 'Topic', 'Item', 'Units', 'h', 'H-h', 'Att', 'Solved', 'Fatigue', 'Sleep', 'Notes', ''], logs.map(function (l) {
        var units = ['pages', 'exercises', 'problems', 'lectures', 'chapters'].filter(function (k) { return l[k] !== undefined; }).map(function (k) { return l[k] + ' ' + k; }).join(', ');
        return [String(l.date), String(l.lane || ''), String(l.topic || ''), l.itemId && itemMeta[l.itemId] ? itemMeta[l.itemId].title : '', units, String(l.hours), String(l.hHours), String(l.attempted),
          String(l.solved), String(l.fatigue), String(l.sleep === undefined ? '' : l.sleep), String(l.notes || ''),
          el('button', { type: 'button', text: 'Delete', onclick: function () {
            if (!root.confirm('Delete this log entry?')) return;
            state.logs = state.logs.filter(function (x) { return x !== l; });
            commit('Entry deleted.');
          } })];
      })) : empty('No entries yet.')];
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

  function viewMetrics(today) {
    var f = {
      kind: select(METRICS.map(function (m) { return { value: m.kind, text: m.title }; }), 'cf'),
      date: el('input', { type: 'date', value: today, required: true }),
      value: el('input', { type: 'number', step: 'any', required: true }),
      note: el('input', { type: 'text', maxlength: 200, placeholder: 'contest / test name' })
    };
    var out = [el('h2', { text: 'Metrics' }), el('form', { onsubmit: function (ev) {
      ev.preventDefault();
      var v = num(f.value.value, null);
      if (!S.isISO(f.date.value) || v === null) { showMsg('Enter a valid date and number.'); return; }
      state.metrics.push({ id: uid(), kind: f.kind.value, date: f.date.value, value: v, note: f.note.value.trim() });
      commit('Metric added.');
    } }, [field('Metric', f.kind), field('Date', f.date), field('Value', f.value), field('Note', f.note),
      el('button', { type: 'submit', text: 'Add' })])];
    METRICS.forEach(function (m) {
      var pts = state.metrics.filter(function (x) { return x.kind === m.kind && S.isISO(x.date) && isFinite(Number(x.value)); }).sort(byDate);
      out.push(el('h3', { text: m.title }));
      out.push(chart(pts));
      if (pts.length) {
        out.push(table(['Date', 'Value', 'Note', ''], pts.slice().reverse().map(function (p) {
          return [p.date, String(p.value), String(p.note || ''), el('button', { type: 'button', text: 'Delete', onclick: function () {
            if (!root.confirm('Delete this entry?')) return;
            state.metrics = state.metrics.filter(function (x) { return x !== p; });
            commit('Entry deleted.');
          } })];
        })));
      }
    });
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
    var sl = logs.filter(function (l) { return l.sleep !== '' && l.sleep !== undefined; });
    var computed = [
      ['Hours, last 91 days', String(round1(sum(logs, 'hours')))],
      ['H-hours, last 91 days', String(round1(sum(logs, 'hHours')))],
      ['Syllabus items with a mastery score', String(scored)],
      ['CF rating, average of last 10', cf.length ? String(Math.round(cf.reduce(function (a, b) { return a + b; }, 0) / cf.length)) : ''],
      ['Zetamac, median of last 10', String(median(metric('zetamac')))],
      ['Deadlines by status', DL_STATUS.map(function (s) { return s + ' ' + (counts[s] || 0); }).join(', ')],
      ['Avg fatigue / sleep, last 91 days', logs.length ? round1(sum(logs, 'fatigue') / logs.length) + ' / ' + (sl.length ? round1(sum(sl, 'sleep') / sl.length) : '') : '']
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
      el('h3', { text: 'Milestones' }),
      table(['When', 'Metric', 'Min', 'Ambitious', 'Exceptional', 'Status'], D.milestones.map(function (m) {
        return [m.period, m.metric, m.min, m.ambitious, m.exceptional,
          select(MS_STATUS, state.milestones[msKey(m)] || 'not set', { 'aria-label': 'Status ' + m.metric, onchange: function (ev) {
            if (ev.target.value === 'not set') delete state.milestones[msKey(m)]; else state.milestones[msKey(m)] = ev.target.value;
            commit();
          } })];
      }), null, true),
      el('h3', { text: 'Decision rules' }),
      table(['Trigger', 'Rule'], D.decisionRules.map(function (r) { return [r.trigger, r.rule]; }))];
  }

  function viewSettings(today) {
    var st = state.settings;
    var planStart = el('input', { type: 'date', value: S.isISO(st.planStart) ? st.planStart : '' });
    var cap = {};
    ['college', 'holiday', 'exam'].forEach(function (k) { cap[k] = el('input', { type: 'number', min: k === 'college' ? 1 : 0, max: 100, step: k === 'college' ? 0.5 : 1, value: st.capacity[k], placeholder: k === 'college' ? 'e.g. 15' : '' }); });
    var general = el('form', { onsubmit: function (ev) {
      ev.preventDefault();
      if (planStart.value !== '' && !S.isISO(planStart.value)) { showMsg('Enter a valid plan start date, or clear it for automatic.'); return; }
      st.planStart = planStart.value;
      st.capacity.college = cap.college.value === '' ? '' : Math.max(1, Math.min(100, num(cap.college.value, 1)));
      ['holiday', 'exam'].forEach(function (k) { st.capacity[k] = num(cap[k].value, st.capacity[k]); });
      commit('Settings saved.');
    } }, [field('Hours I can study per week', cap.college), field('Plan start (blank = automatic)', planStart), field('Holiday week h (shown only)', cap.holiday),
      field('Exam week h (shown only)', cap.exam), el('button', { type: 'submit', text: 'Save' })]);
    var capNote = el('p', { className: 'muted', text: 'Plan start now: ' + PC.planStartOf(state, today) + (S.isISO(st.planStart) ? ' (set by you)' : ' (automatic: your first logged session, or today until you log one)') +
      '. Your weekly hours drive every target, projection and the GATE 2029 check. Block lengths assume ' + D.planHoursPerWeek + ' h weeks, so fewer hours stretch every projected block (18 h: x' +
      round1(D.planHoursPerWeek / 18) + '). Holiday weeks do not shorten blocks automatically: finish early and tick the block done.' });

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
      el('button', { type: 'button', text: 'Add current week (one click)', onclick: function () { addExamWeekAt(today, ewBuf.checked); } })]);
    var examList = st.examWeeks.length ? table(['Week (Mon-Sun)', 'Buffer', ''], st.examWeeks.map(function (w) {
      return [w.start + ' to ' + S.addDays(w.start, 6), w.buffer ? '+7 days' : 'no', el('button', { type: 'button', text: 'Remove', onclick: function () {
        st.examWeeks = PC.removeExamWeek(st.examWeeks, w.start);
        commit('Exam week removed.');
      } })];
    })) : empty('No exam weeks yet.');
    var scopeSel = select(['essential', 'core', 'all'], st.scope);
    scopeSel.onchange = function () { st.scope = scopeSel.value; commit('Scope saved.'); };
    var startH = el('input', { type: 'number', min: 1, max: 80, step: 0.5, value: st.startHours });
    startH.onchange = function () { st.startHours = startH.value === '' ? '' : Math.max(1, Math.min(80, num(startH.value, 1))); commit('Ramp-up start saved.'); };
    var rosen = select(['unknown', '7', '8'], st.rosenEdition);
    rosen.onchange = function () { st.rosenEdition = rosen.value; commit('Rosen edition saved.'); };

    return [el('h2', { text: 'Settings' }), general, capNote,
      el('h3', { text: 'Exam weeks' }), examList, examForm,
      el('div', { className: 'row' }, [field('Rosen edition', rosen), field('Scope (essential, core, all)', scopeSel), field('Ramp-up: start lower than your weekly hours (optional)', startH)]),
      el('h3', { text: 'Exam and busy periods' }),
      el('p', { className: 'muted', text: 'Days inside these periods are not counted as study days. Blocks after them move later; deadlines do not. No exam weeks are set by default: add the real dates when your timetable is out.' }),
      st.busyPeriods.length ? table(['Start', 'End', 'Label', ''], st.busyPeriods.map(function (p) {
        return [p.start, p.end, [String(p.label || ''), p.estimate ? [' ', flag('ESTIMATE')] : ''], el('button', { type: 'button', text: 'Remove', onclick: function () {
          st.busyPeriods = st.busyPeriods.filter(function (x) { return x !== p; });
          commit('Busy period removed.');
        } })];
      })) : empty('None yet.'),
      busyForm,
      el('h3', { text: 'Backup' }),
      el('p', { className: 'muted', text: 'Data lives only in this browser (localStorage). Export a backup every week.' }),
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
    var mon = S.addDays(S.weekStart(today), 7 * targetWeek), wt = PC.weeklyTargets(state, mon, today);
    var month = monthOf(today, targetMonth), ms = PC.monthlyMilestones(state, month, today);
    var out = [el('h2', { text: 'Targets' }),
      el('p', { className: 'muted', text: 'Small goals you can tick off each week and month. They are sized from your own pace: the weekly hours are the ones you set in Settings (with an optional ramp-up that rises 10% after two good weeks), and each unit target uses your logged rate. Weeks are graded only after the plan starts: the current week is "in progress" for its first days, and only finished weeks can be "behind". Targets tick themselves from your study log; tests you tick by hand.' }),
      el('h3', { text: 'Weekly' }),
      navRow(function () { if (targetWeek > minWeek) { targetWeek--; render(); } }, 'Week of ' + mon, function () { targetWeek++; render(); }, targetWeek <= minWeek),
      el('div', { className: 'grid' }, [
        kpi('Hours target', wt.exam ? 0 : wt.hours, 'h', wt.exam ? 'Exam week: rest' : wt.beforeStart ? 'Before plan start' : 'M ' + wt.laneHours.M + ' h, P ' + wt.laneHours.P + ' h'),
        kpi('Status', wt.status, '', wt.beforeStart ? 'The plan starts ' + PC.planStartOf(state, today) + '. This week is not graded.' : !wt.load.ramp ? 'Your weekly hours: ' + wt.load.cap + ' h' : wt.load.held ? (wt.load.reasons.length ? 'Ramp-up held: ' + wt.load.reasons.join('; ') : 'Ramp-up held until two passing weeks in a row (' + wt.load.streak + ' so far)') : 'Ramp-up x' + wt.load.factor + ' of ' + wt.load.base + ' h, toward your ' + wt.load.cap + ' h')
      ])];
    out.push(wt.beforeStart ? empty('Before plan start: nothing to do or grade this week.') : wt.targets.length ? table(['Status', 'Target', 'Done', 'Goal', 'Rate'], wt.targets.map(function (t) {
      return [chip(t.status), t.text, String(t.done), String(round1(t.units)) + ' ' + t.unit, t.estimate ? flag('estimate') : 'your pace'];
    }), null, true) : empty(wt.exam ? 'Exam week: no unit targets.' : 'No open items to target. Enter missing totals in Syllabus.'));
    out.push(el('h4', { text: 'Tests (tick by hand)' }));
    out.push(wt.beforeStart ? empty('No tests before the plan starts.') : wt.tests.length ? el('ul', { className: 'clean' }, wt.tests.map(function (t) {
      return el('li', null, el('label', { className: 'check' }, [el('input', { type: 'checkbox', checked: !!state.ticks[t.key], onchange: function (ev) {
        if (ev.target.checked) state.ticks[t.key] = true; else delete state.ticks[t.key];
        commit();
      } }), t.text]));
    })) : empty('No exit test projected this week.'));

    out.push(el('h3', { text: 'Monthly milestones' }));
    var minMonth = (Number(PC.planStartOf(state, today).slice(0, 4)) - Number(today.slice(0, 4))) * 12 + Number(PC.planStartOf(state, today).slice(5, 7)) - Number(today.slice(5, 7));
    if (targetMonth < minMonth) targetMonth = minMonth;
    month = monthOf(today, targetMonth); ms = PC.monthlyMilestones(state, month, today);
    out.push(navRow(function () { if (targetMonth > minMonth) { targetMonth--; render(); } }, month, function () { targetMonth++; render(); }, targetMonth <= minMonth));
    out.push(ms.length ? table(['Status', 'Milestone', 'Actual', 'Target'], ms.map(function (m) {
      var actual = m.manual ? el('input', { type: 'checkbox', checked: !!state.ticks[m.key], 'aria-label': 'Done: ' + m.text, onchange: function (ev) {
        if (ev.target.checked) state.ticks[m.key] = true; else delete state.ticks[m.key];
        commit();
      } }) : String(m.actual);
      return [chip(m.status), m.text, actual, m.manual ? 'tick' : String(m.target)];
    }), null, true) : empty('No milestone falls in this month.'));
    return out;
  }

  function viewRisks(today) {
    var rs = riskList(today), p = derived(today).p;
    var out = [el('h2', { text: 'Risks' }),
      el('p', { className: 'muted', text: 'Found by arithmetic on your hours, units, sleep, retests and exam weeks. No guessing: each card shows the numbers behind it and a fix. A slow chapter (3 h for 9 pages) is expected: it lowers your rate and moves the dates, it is not hidden.' })];
    var open = rs.filter(function (r) { return r.severity !== 'info'; }), notes = rs.filter(function (r) { return r.severity === 'info'; });
    out.push(el('p', { className: 'muted', text: open.length + ' open risk(s), ' + PC.riskCounts(rs).high + ' high severity.' + (notes.length ? ' ' + notes.length + ' note(s) below are not counted as risks.' : '') }));
    out.push(open.length ? el('div', { className: 'grid' }, open.map(riskCard)) : empty('No risks found.'));
    if (notes.length) { out.push(el('h3', { text: 'Notes (not counted as risks)' })); out.push(el('div', { className: 'grid' }, notes.map(riskCard))); }
    out.push(el('h3', { text: 'Does it fit GATE 2029?' }));
    var fr = PC.fitReport(state, today, {});
    out.push(table(['Scope', 'Fits', 'Likely margin', 'Optimistic', 'Pessimistic', 'Checkpoint'], fr.map(function (r) {
      return [r.scope, chip(r.fits ? 'fits' : 'late'), r.marginDays + ' d', r.optimistic + ' d', r.pessimistic + ' d', r.checkpointTripped ? flag('tripped') : r.checkpointMargin + ' d'];
    }), null, true));
    out.push(el('p', { className: 'muted', text: 'Scope essential = must-do items; core adds stretch; all adds optional. Change it in Settings. Margins are days before the deadline (negative = late).' }));
    if (p.notices.length) {
      out.push(el('h3', { text: 'Assumptions behind the numbers' }));
      out.push(el('ul', { className: 'plain' }, p.notices.map(function (n) { return el('li', { text: n }); })));
    }
    return out;
  }

  function viewReports(today) {
    var cur = S.weekStart(today), rows = [], i;
    for (i = 0; i < 8; i++) rows.push(PC.weeklyReport(state, S.addDays(cur, -7 * i), today));
    var out = [el('h2', { text: 'Pace reports' }),
      el('p', { className: 'muted', text: 'What you did against what the plan asked for.' }), el('h3', { text: 'Weekly, last 8 weeks' })];
    out.push(table(['Week', 'Hours', 'Target', '%', 'H-hours', 'Sleep', 'Fatigue', 'Status'], rows.map(function (r) {
      return [r.week, String(r.hours), r.exam ? 'exam' : String(r.targetHours), r.hoursPct === null ? '' : r.hoursPct + '%', String(r.hHours),
        r.sleep === null ? '' : String(round1(r.sleep)), r.fatigue === null ? '' : String(round1(r.fatigue)), chip(r.status)];
    }), null, true));
    var cw = rows[0], by = {};
    Object.keys(cw.units).forEach(function (id) { var it = itemMeta[id]; if (it) (by[it.book] = by[it.book] || []).push(it.title + ': ' + round1(cw.units[id]) + ' ' + it.unit); });
    out.push(el('h4', { text: 'Units this week by subject' }));
    out.push(Object.keys(by).length ? el('ul', { className: 'clean' }, Object.keys(by).map(function (b) { return el('li', null, [el('b', { text: bookById[b].title + ': ' }), by[b].join('; ')]); })) : empty('No units logged this week. Add item and units in the Study log.'));

    var month = monthOf(today, reportMonth), mr = PC.monthlyReport(state, month, today);
    out.push(el('h3', { text: 'Monthly' }));
    out.push(navRow(function () { reportMonth--; render(); }, month, function () { reportMonth++; render(); }));
    out.push(el('div', { className: 'grid' }, [kpi('Hours', mr.hours, 'h', 'Target ' + mr.targetHours + ' h'), kpi('H-hours', mr.hHours, 'h', 'Weeks counted: ' + mr.weeks.length)]));
    out.push(table(['Milestone', 'Status', 'Actual', 'Target'], mr.milestones.map(function (m) { return [m.text, chip(m.status), m.manual ? (state.ticks[m.key] ? 'ticked' : 'not ticked') : String(m.actual), m.manual ? '' : String(m.target)]; })));

    out.push(el('h3', { text: 'Rate against plan' }));
    var rateRows = [];
    BK.books.forEach(function (b) {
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

  function trackerSection(today) {
    var p = derived(today).p, its = p.items, end = {};
    p.blocks.forEach(function (b) { b.items.forEach(function (i) { end[i.id] = i.end; }); });
    var out = [el('h3', { text: 'Chapter tracker' }),
      el('p', { className: 'muted', text: 'One row per chapter or section. Edit totals and page ranges to match your copy: the projection uses what you enter. "Done" is your baseline before logging; the study log adds on top. A slow chapter simply stretches its own dates.' })];
    var missing = its.filter(function (i) { return i.excludedUnknown && i.tag !== 'optional'; });
    if (missing.length) out.push(el('div', { className: 'alert' }, [chip('total needed'), ' ' + missing.length + ' item(s) have no known total and are left out of the projection: ' + missing.map(function (i) { return i.title; }).slice(0, 4).join(', ') + (missing.length > 4 ? ' and more' : '') + '. Enter a total in the Total column.']));
    BK.books.forEach(function (b) {
      var list = its.filter(function (i) { return i.book === b.id; });
      if (!list.length) return;
      var doneN = list.filter(function (i) { return i.total && i.remaining === 0; }).length;
      var det = el('details', null, [el('summary', null, [b.title + ' (' + doneN + '/' + list.length + ' done) ', chip(b.verified ? 'verified' : 'unverified')]),
        el('p', { className: 'muted' }, [b.edition ? 'Edition: ' + b.edition + '. ' : '', 'Source: ', link('link', b.source), b.note ? '. ' + b.note : ''])]);
      det.appendChild(el('div', { className: 'wrap' }, el('table', { className: 'tracker' }, [
        el('thead', null, el('tr', null, ['Item', 'Range', 'Total', 'Done', 'Exercises', 'Mastery /12', 'Started', 'Finished', 'Likely end', 'Notes'].map(function (h) { return el('th', { text: h }); }))),
        el('tbody', null, list.map(function (i) {
          var pr = state.progress[i.id] || {}, meta = itemMeta[i.id], isPages = i.unit === 'pages';
          var range = isPages ? el('div', { className: 'row' }, [
            numIn(i.id, 'pageStart', 'First page', pr.pageStart !== undefined ? pr.pageStart : (meta.pageStart === null ? '' : meta.pageStart), { placeholder: 'from' }),
            numIn(i.id, 'pageEnd', 'Last page', pr.pageEnd !== undefined ? pr.pageEnd : (meta.pageEnd === null ? '' : meta.pageEnd), { placeholder: 'to' })]) : el('span', { className: 'muted', text: i.unit });
          var pct = i.total ? Math.round(100 * i.done / i.total) : null;
          return el('tr', null, [
            el('td', null, [i.title, ' ', chip(i.tag), ' ', chip(i.verified ? 'verified' : 'unverified'), ' ', link('source', meta.source),
              i.assumedTotal ? [' ', flag('assumed')] : '', i.total === null ? el('div', null, flag('total needed')) : el('div', { className: 'meter' + (pct >= 100 ? ' ok' : ''), role: 'img', 'aria-label': pct + ' percent' }, el('i', { style: 'width:' + Math.min(100, pct) + '%' }))]),
            el('td', null, range),
            el('td', null, isPages ? [String(i.total === null ? '' : i.total) + ' pp'] : numIn(i.id, 'total', 'Total', pr.total !== undefined ? pr.total : (meta.total === null ? '' : meta.total), { placeholder: 'enter' })),
            el('td', null, [numIn(i.id, isPages ? 'pagesRead' : 'unitsDone', 'Done', isPages ? pr.pagesRead || 0 : pr.unitsDone || 0), el('div', { className: 'muted mono', text: 'now ' + round1(i.done) + (i.total ? '/' + i.total : '') })]),
            el('td', null, numIn(i.id, 'exercisesDone', 'Exercises done', pr.exercisesDone || 0)),
            el('td', null, numIn(i.id, 'mastery', 'Mastery', pr.mastery === undefined ? '' : pr.mastery, null, 0, 12)),
            el('td', null, dateIn(i.id, 'startDate', 'Start date', pr.startDate)),
            el('td', null, dateIn(i.id, 'doneDate', 'Finish date', pr.doneDate)),
            el('td', { className: 'mono', text: end[i.id] ? end[i.id].likely : (i.remaining === 0 ? 'done' : '') }),
            el('td', null, el('input', { type: 'text', maxlength: 1000, value: pr.notes || '', 'aria-label': 'Notes ' + i.id, onchange: function (ev) { setProg(i.id, { notes: ev.target.value }); commit(); } }))
          ]);
        }))
      ])));
      out.push(det);
    });
    return out;
  }

  // ---------- navigation ----------

  var NAV = [
    { group: 'Overview', items: [['dashboard', 'Dashboard'], ['targets', 'Targets'], ['risks', 'Risks'], ['reports', 'Reports']] },
    { group: 'Plan', items: [['timeline', 'Timeline'], ['syllabus', 'Syllabus'], ['planner', 'Planner'], ['deadlines', 'Deadlines']] },
    { group: 'Record', items: [['log', 'Study log'], ['problems', 'Mistakes'], ['metrics', 'Metrics'], ['review', 'Review']] },
    { group: 'App', items: [['settings', 'Settings']] }
  ];
  var TABS = ['dashboard', 'targets', 'log', 'risks'];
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
    NAV.forEach(function (g) {
      append(rail, el('div', { className: 'navgroup', text: g.group }));
      g.items.forEach(function (it) { append(rail, navLink(it[0], it[1], route, 'nav', it[0] === 'risks' ? high : 0)); });
    });
    var labels = {};
    NAV.forEach(function (g) { g.items.forEach(function (it) { labels[it[0]] = it[1]; }); });
    TABS.forEach(function (id) { append(tab, el('a', { href: '#' + id, 'aria-current': id === route ? 'page' : false }, [CH.icon(id), labels[id]])); });
    append(tab, el('button', { type: 'button', 'aria-expanded': sheetOpen ? 'true' : 'false', 'aria-controls': 'sheet', onclick: function () { sheetOpen = !sheetOpen; buildNav(route); } }, [CH.icon('more'), 'More']));
    sheet.hidden = !sheetOpen;
    Object.keys(labels).filter(function (id) { return TABS.indexOf(id) < 0; }).forEach(function (id) { append(sheet, navLink(id, labels[id], route, '')); });
  }

  // ---------- router ----------

  var VIEWS = {
    dashboard: viewDashboard, timeline: viewTimeline, syllabus: viewSyllabus, planner: viewPlanner,
    log: viewLog, problems: viewProblems, deadlines: viewDeadlines, metrics: viewMetrics,
    review: viewReview, settings: viewSettings, targets: viewTargets, risks: viewRisks, reports: viewReports
  };

  function render() {
    var route = (root.location.hash || '').slice(1);
    if (!VIEWS[route]) route = 'dashboard';
    var y = route === lastRoute ? root.scrollY : 0;
    lastRoute = route;
    var main = document.getElementById('main');
    main.textContent = '';
    cache = {};
    try {
      var view = el('div', { className: 'view' });
      append(view, VIEWS[route](todayISO()));
      main.appendChild(view);
    } catch (err) {
      main.textContent = '';
      append(main, el('div', { className: 'state error' }, [CH.icon('alert'),
        el('b', { text: 'This view could not be drawn.' }), el('p', { text: String(err && err.message || err) }),
        el('p', { className: 'muted', text: 'Your data is untouched. Export a backup in Settings, then reload.' }),
        el('a', { href: '#settings', text: 'Open Settings' })]));
    }
    buildNav(route);
    root.scrollTo(0, y);
  }

  root.addEventListener('hashchange', function () { showMsg(''); sheetOpen = false; render(); document.getElementById('main').focus(); });
  if (store.lastError) showMsg(store.lastError);
  render();
})(window);
