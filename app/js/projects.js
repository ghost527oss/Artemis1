/*
 * projects.js - pace, projection and risk for the Projects view (the order-book lab, docs/11-projects.md).
 *
 * Classic script. In the browser it sets window.A1.projects; in Node, require('./app/js/projects.js') returns the same object.
 * Needs schedule.js, data.js and pace.js (loaded first). No DOM, no Date.now(), no network. Every function takes `state` and `today` (ISO).
 *
 * Hours rule: project hours are separate from study hours. settings.capacity.college (study hours per week) drives the study plan and the
 * GATE 2029 check only. settings.projectHours (default 5) is extra, and it is used only inside a stage's window: a stage's window opens on
 * its start date and stays open until the stage is marked done. Project logs (state.projects.logs) never enter the study logs, pace or targets.
 *
 * State used: settings.projectHours, settings.busyPeriods, settings.examWeeks (exam weeks pause project hours too),
 *   projects: {done: {stageId: iso}, ticks: {'S1:add': true}, ext: {X1: iso}, logs: [{id, date, stage, hours, note}]}
 *
 * Exported
 *   stages() -> data.projects.stages            ids() -> ['S0'..'S5']
 *   hoursSetting(settings) -> project hours per week (default from data)
 *   loggedHours(state, stageId, today) -> hours logged up to today          totalLogged(state, today)
 *   hoursBand(state, today) -> {planned, likely, optimistic, pessimistic, weeksLogged, usingPlan, sd, source}
 *       Same blend as the study pace: your setting until two completed active weeks are logged, then a mix with your real weeks.
 *   project(state, today) -> {today, hours: band, stages: [record], progress, risksFor...}
 *       record (Stage 1 also has reading: {hours, remaining, done, ...} = the learncpp chapters 9-18 and budgetMin/budgetMax/used including it):
 *              {id, stage, done, status: 'done'|'current'|'upcoming'|'overdue', logged, hoursMin, hoursMax, remaining: {optimistic, likely, pessimistic},
 *                items: [{key, text, ticked}], itemsDone, itemsTotal, projected: {optimistic, likely, pessimistic: {start, end}}, lateDays, frac}
 *       progress: {frac, stagesDone, hoursLogged, hoursPlanned, itemsDone, itemsTotal}
 *   risks(state, today) -> risk rows in the same shape as pace.risks (HFT28 vs Stage 2)
 *   hft(state, today) -> {stage, deadline, plannedEnd, projectedEnd, marginDays, late, done}
 *   milestoneStatus(state, stageIds) -> {done, total, text, allDone}
 *   Updaters (return new pieces, never touch the input): setStageDone, tickItem, addLog, removeLog, setExtensionDone
 */
(function (root) {
  'use strict';

  var A1 = root.A1 = root.A1 || {};
  var S, D, PC;
  if (typeof require === 'function' && typeof module !== 'undefined') {
    S = require('./schedule.js'); D = require('./data.js'); PC = require('./pace.js');
  } else { S = A1.schedule; D = A1.data; PC = A1.pace; }

  var PR = D.projects;
  var K = { minWeeks: 2, recentWeeks: 4, minHours: 0.5 };
  var READING_STAGE = 'S1';   // the learncpp chapters 9-18 are Stage 1 reading (data.projects.learnItems)

  function num(v, d) { var n = Number(v); return v !== '' && v !== null && v !== undefined && isFinite(n) ? n : d; }
  function sum(a) { var t = 0; a.forEach(function (x) { t += x; }); return t; }
  function round1(x) { return Math.round(x * 10) / 10; }
  function stages() { return PR.stages; }
  function ids() { return PR.stages.map(function (s) { return s.id; }); }
  function stageById(id) { return PR.stages.filter(function (s) { return s.id === id; })[0] || null; }
  function pj(state) { return (state && state.projects) || { done: {}, ticks: {}, ext: {}, logs: [] }; }

  function hoursSetting(settings) {
    var n = Number(settings && settings.projectHours);
    return isFinite(n) && n > 0 ? n : PR.hoursPerWeek;
  }

  function logsOf(state) { return (pj(state).logs || []).filter(function (l) { return l && S.isISO(l.date); }); }
  function loggedHours(state, stageId, today) {
    return sum(logsOf(state).filter(function (l) { return l.stage === stageId && l.date <= today; }).map(function (l) { return num(l.hours, 0); }));
  }
  function totalLogged(state, today) {
    return sum(logsOf(state).filter(function (l) { return l.date <= today; }).map(function (l) { return num(l.hours, 0); }));
  }

  // A stage's window opens on its start date and stays open until the stage is marked done.
  function windowOpen(state, stage, day) {
    var done = pj(state).done[stage.id];
    return day >= stage.start && (!done || day <= done);
  }
  function weekActive(state, mon) {
    for (var i = 0; i < 7; i++) {
      var d = S.addDays(mon, i);
      if (PR.stages.some(function (s) { return windowOpen(state, s, d); })) return true;
    }
    return false;
  }
  function weekIsExam(state, mon) {
    var busy = PC.allBusy(state.settings || {}), n = 0;
    for (var i = 0; i < 7; i++) {
      var d = S.addDays(mon, i);
      if (busy.some(function (p) { return p.start <= d && d <= p.end; })) n++;
    }
    return n >= 4;
  }
  function weekHours(state, mon) {
    var end = S.addDays(mon, 6);
    return sum(logsOf(state).filter(function (l) { return l.date >= mon && l.date <= end; }).map(function (l) { return num(l.hours, 0); }));
  }

  // Weekly project hours: the setting until two completed active weeks are logged, then a blend with the real weeks.
  function hoursBand(state, today) {
    var planned = hoursSetting(state.settings), logs = logsOf(state), first = null;
    logs.forEach(function (l) { if (first === null || l.date < first) first = l.date; });
    var weeks = [];
    if (first) {
      var cur = S.weekStart(today), mon = S.addDays(cur, -7), floor = S.weekStart(first);
      for (var guard = 0; mon >= floor && weeks.length < K.recentWeeks && guard < 80; guard++) {
        if (weekActive(state, mon) && !weekIsExam(state, mon)) weeks.push(weekHours(state, mon));
        mon = S.addDays(mon, -7);
      }
    }
    var usingPlan = weeks.length < K.minWeeks;
    var w = usingPlan ? 0 : Math.min(1, weeks.length / K.recentWeeks);
    var actual = weeks.length ? sum(weeks) / weeks.length : null;
    var likely = usingPlan ? planned : w * actual + (1 - w) * planned;
    var sd = 0;
    if (weeks.length >= 2) {
      var m = actual;
      sd = Math.sqrt(sum(weeks.map(function (x) { return (x - m) * (x - m); })) / (weeks.length - 1));
    }
    var spread = weeks.length >= 2 ? Math.max(sd, 0.1 * likely) : 0.2 * planned;
    return {
      planned: planned, likely: likely,
      optimistic: Math.max(likely, Math.min(likely + spread, planned * 1.1)),
      pessimistic: Math.min(likely, Math.max(likely - spread, likely * 0.5)),
      weeksLogged: weeks.length, usingPlan: usingPlan, sd: spread,
      source: usingPlan ? 'your ' + planned + ' h/week until ' + K.minWeeks + ' active weeks are logged (' + weeks.length + ' so far)'
        : 'mix of your ' + planned + ' h/week and your last ' + weeks.length + ' active weeks (average ' + round1(actual) + ' h)'
    };
  }

  function statusOf(state, stage, today, logged) {
    if (pj(state).done[stage.id]) return 'done';
    if (today > stage.end) return 'overdue';
    if (today < stage.start && !(logged > 0)) return 'upcoming';
    return 'current';
  }

  function project(state, today) {
    var P = pj(state), band = hoursBand(state, today), busy = PC.allBusy(state.settings || {});
    var names = ['optimistic', 'likely', 'pessimistic'];
    var reading = PC.projectReading(state, today);   // learncpp chapters 9-18: Stage 1 reading hours, on top of the 60-80 h of building
    var recs = PR.stages.map(function (s) {
      var logged = loggedHours(state, s.id, today), done = P.done[s.id] || '';
      var items = s.items.map(function (i) { return { key: i.key, text: i.text, ticked: !!P.ticks[s.id + ':' + i.key] }; });
      var itemsDone = items.filter(function (i) { return i.ticked; }).length;
      var mid = (s.hoursMin + s.hoursMax) / 2, rd = s.id === READING_STAGE ? reading : null;
      // Reading is counted by lessons done, not by logged hours, so logged project hours reduce only the building budget.
      function rem(h) { return done ? 0 : Math.max(K.minHours, h - logged) + (rd ? rd.remaining : 0); }
      return {
        id: s.id, stage: s, done: done, status: statusOf(state, s, today, logged), logged: round1(logged), hoursMin: s.hoursMin, hoursMax: s.hoursMax,
        reading: rd, budgetMin: s.hoursMin + (rd ? rd.hours : 0), budgetMax: s.hoursMax + (rd ? rd.hours : 0), used: round1(logged + (rd ? rd.done : 0)),
        remaining: { optimistic: rem(s.hoursMin), likely: rem(mid), pessimistic: rem(s.hoursMax) },
        items: items, itemsDone: itemsDone, itemsTotal: items.length,
        frac: done ? 1 : items.length ? Math.min(0.99, itemsDone / items.length) : 0,
        projected: {}, lateDays: 0
      };
    });
    names.forEach(function (n) {
      var rate = Math.max(band[n], 0.01);
      var live = recs.filter(function (r) { return !r.done; });
      var pseudo = live.map(function (r) { return { id: r.id, lane: 'J', weeks: r.remaining[n] / rate, notBefore: r.stage.start, dependsDeadline: [] }; });
      var sched = S.computeLaneSchedule(pseudo, today, busy, {}, { today: today }), by = {};
      sched.forEach(function (e) { by[e.id] = e; });
      recs.forEach(function (r) {
        r.projected[n] = r.done ? { start: r.done, end: r.done } : { start: by[r.id].projectedStart, end: by[r.id].projectedEnd };
      });
    });
    recs.forEach(function (r) { r.lateDays = r.done ? Math.max(0, S.diffDays(r.done, r.stage.end)) : Math.max(0, S.diffDays(r.projected.likely.end, r.stage.end)); });
    var wsum = sum(recs.map(function (r) { return (r.budgetMin + r.budgetMax) / 2; }));
    var frac = sum(recs.map(function (r) { return r.frac * (r.budgetMin + r.budgetMax) / 2; })) / wsum;
    return {
      today: today, hours: band, stages: recs,
      progress: {
        frac: frac, stagesDone: recs.filter(function (r) { return r.done; }).length, hoursLogged: round1(totalLogged(state, today)),
        hoursPlannedMin: sum(recs.map(function (r) { return r.budgetMin; })), hoursPlannedMax: sum(recs.map(function (r) { return r.budgetMax; })), reading: reading,
        itemsDone: sum(recs.map(function (r) { return r.itemsDone; })), itemsTotal: sum(recs.map(function (r) { return r.itemsTotal; }))
      }
    };
  }

  // HFT28 depends on the stage that lists it in dependsDeadline (Stage 2). Late means projected after the stage's planned end.
  function hft(state, today, proj) {
    var stage = PR.stages.filter(function (s) { return (s.dependsDeadline || []).indexOf('HFT28') >= 0; })[0];
    var dl = PC.deadlineOf(state, 'HFT28');   // the same deadline date the study projection reads (including a date you edited)
    if (!stage || !dl) return null;
    var p = proj || project(state, today), r = p.stages.filter(function (x) { return x.id === stage.id; })[0];
    var end = r.projected.likely.end;
    return {
      stage: stage, record: r, deadline: dl, plannedEnd: stage.end, projectedEnd: end, done: !!r.done,
      marginDays: S.diffDays(dl.date, end), late: !r.done && end > stage.end, latePessimistic: !r.done && r.projected.pessimistic.end > stage.end,
      pastDeadline: !r.done && end >= dl.date
    };
  }

  // Same row shape as pace.risks: {id, severity, title, evidence, marginDays, fix}.
  function risks(state, today) {
    var out = [], h = hft(state, today);
    if (!h || h.done) return out;
    if (h.late || h.latePessimistic) {
      var sev = h.pastDeadline ? 'high' : h.late ? 'medium' : 'low';
      out.push({
        id: 'projects-stage2-hft28', severity: sev, title: 'Projects: Replay and benchmark vs the HFT internship applications',
        evidence: 'Stage 2 is planned to end ' + h.plannedEnd + '. At your project pace it likely ends ' + h.projectedEnd + ' (range ' + h.record.projected.optimistic.end + ' to ' + h.record.projected.pessimistic.end + '). Postings are expected about ' + h.deadline.date + '.',
        marginDays: h.marginDays,
        fix: 'Log your project hours so the estimate tightens, or lower the scope of Stage 2 (fewer benchmark extras). The study hours are not touched.'
      });
    }
    return out;
  }

  function milestoneStatus(state, stageIds) {
    var P = pj(state), n = stageIds.length, d = stageIds.filter(function (id) { return !!P.done[id]; }).length;
    var names = stageIds.map(function (id) { var s = stageById(id); return s ? s.short : id; });
    return { done: d, total: n, allDone: n > 0 && d === n, text: d + ' of ' + n + ' stages done (' + names.join(', ') + ')' };
  }

  /* ---------------- updaters ---------------- */

  function copyP(state) {
    var P = pj(state);
    return { done: Object.assign({}, P.done), ticks: Object.assign({}, P.ticks), ext: Object.assign({}, P.ext), logs: (P.logs || []).slice() };
  }
  function setStageDone(state, id, isDone, date) {
    var P = copyP(state);
    if (!stageById(id)) return P;
    if (isDone && S.isISO(date)) P.done[id] = date; else delete P.done[id];
    return P;
  }
  function tickItem(state, id, key, on) {
    var P = copyP(state), s = stageById(id);
    if (!s || !s.items.some(function (i) { return i.key === key; })) return P;
    if (on) P.ticks[id + ':' + key] = true; else delete P.ticks[id + ':' + key];
    return P;
  }
  function setExtensionDone(state, id, isDone, date) {
    var P = copyP(state);
    if (!PR.extensions.some(function (x) { return x.id === id; })) return P;
    if (isDone && S.isISO(date)) P.ext[id] = date; else delete P.ext[id];
    return P;
  }
  // Returns {ok: true, projects, entry} or {ok: false, error}.
  function addLog(state, input) {
    var e = input || {}, h = Number(e.hours);
    if (!S.isISO(e.date)) return { ok: false, error: 'Enter a valid date.' };
    if (!stageById(e.stage)) return { ok: false, error: 'Pick a stage.' };
    if (e.hours === '' || e.hours === null || e.hours === undefined || !isFinite(h) || h <= 0 || h > 24) return { ok: false, error: 'Hours must be more than 0 and at most 24.' };
    var P = copyP(state), n = P.logs.length + 1, id = 'PL' + e.date + '-' + n;
    while (P.logs.some(function (l) { return l.id === id; })) id += 'x';
    var entry = { id: id, date: e.date, stage: e.stage, hours: h, note: String(e.note || '').trim().slice(0, 200) };
    P.logs.push(entry);
    return { ok: true, projects: P, entry: entry };
  }
  function removeLog(state, id) {
    var P = copyP(state);
    P.logs = P.logs.filter(function (l) { return l.id !== id; });
    return P;
  }

  A1.projects = {
    K: K, stages: stages, ids: ids, stageById: stageById, hoursSetting: hoursSetting, loggedHours: loggedHours, totalLogged: totalLogged,
    hoursBand: hoursBand, project: project, hft: hft, risks: risks, milestoneStatus: milestoneStatus,
    setStageDone: setStageDone, tickItem: tickItem, addLog: addLog, removeLog: removeLog, setExtensionDone: setExtensionDone
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = A1.projects;
})(typeof window !== 'undefined' ? window : globalThis);
