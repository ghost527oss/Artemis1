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
  var store = A1.store;
  var SVG_NS = 'http://www.w3.org/2000/svg';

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

  function table(headers, rows, rowClass) {
    return el('div', { className: 'wrap' }, el('table', null, [
      el('thead', null, el('tr', null, headers.map(function (h) { return el('th', { text: h }); }))),
      el('tbody', null, rows.map(function (r, i) {
        return el('tr', { className: rowClass ? rowClass(i) : '' }, r.map(function (c) { return el('td', null, c); }));
      }))
    ]));
  }

  function empty(text) { return el('p', { className: 'muted', text: text }); }
  function flag(text) { return el('span', { className: 'flag', text: '[' + text + ']' }); }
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
    var p = num(state.settings.capacity.college, D.planHoursPerWeek) / D.planHoursPerWeek;
    return Math.min(4, Math.max(0.25, p)); // same clamp as schedule.js
  }

  function schedule(today) {
    return S.computeSchedule(D.blocks, state.settings.planStart, state.settings.busyPeriods, state.blocksDone,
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

  function viewDashboard(today) {
    var sched = schedule(today);
    var out = [el('h2', { text: 'Dashboard' }), el('p', null, ['Today: ', el('b', { text: today }), '. Plan start: ' + state.settings.planStart + '.'])];

    var estimates = S.estimatesDue(state.settings.busyPeriods, today).length;
    var firstEst = D.settings.busyPeriods[0];
    var earlyReal = state.settings.busyPeriods.some(function (p) { return !p.estimate && p.start < firstEst.start; });
    if (!state.settings.examsAsked && !earlyReal && today < firstEst.start) {
      out.push(el('div', { className: 'alert' }, [
        'Are exams of your current semester still ahead (before ' + firstEst.start + ')? Add them in ',
        el('a', { href: '#settings', text: 'Settings' }),
        ' now: M1, P1 and every later block move with them. ',
        el('button', { type: 'button', text: 'No exams before ' + firstEst.start, onclick: function () {
          state.settings.examsAsked = today;
          commit();
        } })
      ]));
    }
    if (!state.settings.busyPeriods.length) {
      out.push(el('div', { className: 'alert' }, [
        'No exam or busy periods set. Add your semester exam dates in ',
        el('a', { href: '#settings', text: 'Settings' }),
        ' so projected dates are realistic.'
      ]));
    } else if (estimates) {
      out.push(el('div', { className: 'alert' }, [
        estimates + ' estimated exam period(s) start within 90 days or have passed. Replace them with your college timetable in ',
        el('a', { href: '#settings', text: 'Settings' }), '.'
      ]));
    }

    out.push(el('h3', { text: 'Current block per lane' }));
    out.push(table(['Lane', 'Block', 'Projected', 'Days left', 'Status'], D.lanes.map(function (l) {
      var e = currentEntry(sched, l.id, today);
      if (!e) return [l.title, 'All blocks done', '', '', ''];
      return [l.title, e.id + ': ' + blockById[e.id].title, e.projectedStart + ' to ' + e.projectedEnd,
        String(S.daysLeft(e, today)), statusCell(e, today)];
    })));

    var conflicts = S.deadlineConflicts(sched, deadlines());
    if (conflicts.length) {
      out.push(el('div', { className: 'alert' }, [conflicts.length + ' block(s) now end after a deadline they feed. See ',
        el('a', { href: '#timeline', text: 'Timeline' }), '.']));
    }

    out.push(el('h3', { text: 'Next 5 deadlines' }));
    var up = S.upcomingDeadlines(deadlines(), today);
    out.push(up.length ? table(['Date', 'Days left', 'Deadline', 'Status'], up.map(function (d) {
      return [d.date, [String(d.daysLeft), d.alert ? [' ', flag('ALERT')] : ''], d.title, d.status];
    })) : empty('No upcoming dated deadlines.'));

    var done = D.syllabus.filter(function (it) { return itemState(it.id).status === 'done'; }).length;
    out.push(el('h3', { text: 'Syllabus progress' }));
    out.push(el('p', { text: done + ' of ' + D.syllabus.length + ' items done (' + Math.round(100 * done / D.syllabus.length) + '%).' }));

    var due = S.dueOn(state.problems, today);
    out.push(el('h3', { text: 'Re-solves' }));
    out.push(el('p', null, [due.length + ' M re-solve(s) due today or overdue. ', el('a', { href: '#problems', text: 'Open Problems' })]));

    out.push(el('h3', { text: 'Milestones by period' }));
    var periods = [];
    D.milestones.forEach(function (m) { if (periods.indexOf(m.period) < 0) periods.push(m.period); });
    out.push(table(['Period'].concat(MS_STATUS), periods.map(function (p) {
      var rows = D.milestones.filter(function (m) { return m.period === p; });
      return [p].concat(MS_STATUS.map(function (s) {
        return String(rows.filter(function (m) { return (state.milestones[msKey(m)] || 'not set') === s; }).length);
      }));
    })));
    out.push(el('p', { className: 'muted', text: 'Set milestone status in Review.' }));
    return out;
  }

  function viewTimeline(today) {
    var sched = schedule(today);
    var out = [el('h2', { text: 'Timeline' }),
      el('p', { className: 'muted', text: 'Planned = no exam periods, 22 h weeks. Projected = your exam periods (estimates until replaced), pace from college-week hours, done ticks, and unfinished blocks extended to today. Deadlines never move.' })];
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
    D.lanes.forEach(function (l) {
      out.push(el('h3', { text: 'Lane ' + l.id + ': ' + l.title }));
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
      el('p', { className: 'muted', text: 'College week ' + state.settings.capacity.college + ' h (pace ' + round1(pace()) +
        ' of the 22 h plan; sets projected block lengths). Holiday ' + state.settings.capacity.holiday + ' h, exam ' +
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
      notes: el('textarea', { maxlength: 1000 })
    };
    var form = el('form', { onsubmit: function (ev) {
      ev.preventDefault();
      if (!S.isISO(f.date.value)) { showMsg('Enter a valid date.'); return; }
      state.logs.push({
        id: uid(), date: f.date.value, lane: f.lane.value, topic: f.topic.value.trim(),
        hours: num(f.hours.value, 0), hHours: num(f.hHours.value, 0), attempted: num(f.attempted.value, 0),
        solved: num(f.solved.value, 0), fatigue: num(f.fatigue.value, 3), sleep: num(f.sleep.value, ''),
        notes: f.notes.value.trim()
      });
      commit('Log entry added.');
    } }, [
      field('Date', f.date), field('Lane', f.lane), field('Subject / topic', f.topic), field('Total h', f.hours),
      field('H-hours', f.hHours), field('Attempted', f.attempted), field('Solved unaided', f.solved),
      field('Fatigue 1-5', f.fatigue), field('Sleep h', f.sleep), field('Notes', f.notes, true),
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
      logs.length ? table(['Date', 'Lane', 'Topic', 'h', 'H-h', 'Att', 'Solved', 'Fatigue', 'Sleep', 'Notes', ''], logs.map(function (l) {
        return [String(l.date), String(l.lane || ''), String(l.topic || ''), String(l.hours), String(l.hHours), String(l.attempted),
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
      })),
      el('h3', { text: 'Decision rules' }),
      table(['Trigger', 'Rule'], D.decisionRules.map(function (r) { return [r.trigger, r.rule]; }))];
  }

  function viewSettings(today) {
    var st = state.settings;
    var planStart = el('input', { type: 'date', value: st.planStart, required: true });
    var cap = {};
    ['college', 'holiday', 'exam'].forEach(function (k) { cap[k] = el('input', { type: 'number', min: 0, max: 100, step: 1, value: st.capacity[k] }); });
    var general = el('form', { onsubmit: function (ev) {
      ev.preventDefault();
      if (!S.isISO(planStart.value)) { showMsg('Enter a valid plan start date.'); return; }
      st.planStart = planStart.value;
      Object.keys(cap).forEach(function (k) { st.capacity[k] = num(cap[k].value, st.capacity[k]); });
      commit('Settings saved.');
    } }, [field('Plan start', planStart), field('College week h (sets pace)', cap.college), field('Holiday week h (shown only)', cap.holiday),
      field('Exam week h (shown only)', cap.exam), el('button', { type: 'submit', text: 'Save' })]);
    var capNote = el('p', { className: 'muted', text: 'Block lengths assume ' + D.planHoursPerWeek + ' h college weeks. A lower value stretches every projected block (18 h: x' +
      round1(D.planHoursPerWeek / 18) + '). Holiday weeks do not shorten blocks automatically: finish early and tick the block done.' });

    // Offer the estimates only when no periods exist (after a reset or an import
    // without periods), so a replaced estimate is never added back.
    var missing = st.busyPeriods.length ? [] : D.settings.busyPeriods;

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

    return [el('h2', { text: 'Settings' }), general, capNote,
      el('h3', { text: 'Exam and busy periods' }),
      el('p', { className: 'muted', text: 'Days inside these periods are not counted as study days. Blocks after them move later; deadlines do not. [ESTIMATE] rows are guesses (docs/01): remove each one and add the real dates when your timetable is out.' }),
      st.busyPeriods.length ? table(['Start', 'End', 'Label', ''], st.busyPeriods.map(function (p) {
        return [p.start, p.end, [String(p.label || ''), p.estimate ? [' ', flag('ESTIMATE')] : ''], el('button', { type: 'button', text: 'Remove', onclick: function () {
          st.busyPeriods = st.busyPeriods.filter(function (x) { return x !== p; });
          commit('Busy period removed.');
        } })];
      })) : empty('None yet.'),
      busyForm,
      missing.length ? el('button', { type: 'button', text: 'Add the ' + missing.length + ' estimated exam windows', onclick: function () {
        missing.forEach(function (d) { st.busyPeriods.push({ start: d.start, end: d.end, label: d.label, estimate: true }); });
        st.busyPeriods.sort(function (a, b) { return a.start < b.start ? -1 : 1; });
        commit('Estimated exam windows added.');
      } }) : '',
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

  // ---------- router ----------

  var VIEWS = {
    dashboard: viewDashboard, timeline: viewTimeline, syllabus: viewSyllabus, planner: viewPlanner,
    log: viewLog, problems: viewProblems, deadlines: viewDeadlines, metrics: viewMetrics,
    review: viewReview, settings: viewSettings
  };

  function render() {
    var route = (root.location.hash || '').slice(1);
    if (!VIEWS[route]) route = 'dashboard';
    var y = route === lastRoute ? root.scrollY : 0;
    lastRoute = route;
    var main = document.getElementById('main');
    main.textContent = '';
    append(main, VIEWS[route](todayISO()));
    Array.prototype.forEach.call(document.querySelectorAll('#nav a'), function (a) {
      if (a.getAttribute('href') === '#' + route) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    root.scrollTo(0, y);
  }

  root.addEventListener('hashchange', function () { showMsg(''); render(); });
  if (store.lastError) showMsg(store.lastError);
  render();
})(window);
