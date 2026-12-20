/*
 * schedule.js - pure date and schedule logic for the Artemis1 planner.
 *
 * Classic script. In the browser it sets window.A1.schedule; in Node,
 * require('./app/js/schedule.js') returns the same object. No DOM access and
 * no Date.now(): callers pass `today` as an ISO string.
 *
 * Dates are ISO 'YYYY-MM-DD' strings. All arithmetic is UTC day counts, so
 * there is no timezone off-by-one. Periods are inclusive: {start, end}.
 *
 * Exported functions
 *   isISO(s) -> boolean                    strict 'YYYY-MM-DD' that is a real date
 *   parseISO(s) -> number                  days since 1970-01-01 (throws on bad input)
 *   toISO(dayNumber) -> string
 *   addDays(iso, n) -> iso
 *   diffDays(a, b) -> number               a - b in days
 *   maxISO(a, b) -> iso                    later date; null/undefined ignored
 *   weekStart(iso) -> iso                  Monday of that week (weeks are Mon-Sun)
 *   mergePeriods(periods) -> [{start,end}] sorted, overlapping/adjacent merged
 *
 *   computeLaneSchedule(blocks, planStart, busyPeriods, actualEnds, opts) -> [entry]
 *     blocks: one lane, in order: {id, lane, weeks, notBefore?, dependsDeadline?}
 *     busyPeriods: [{start, end, label?}] (exams, illness, travel)
 *     actualEnds: optional {blockId: iso} for finished blocks; overrides projectedEnd
 *     opts: optional {today: iso, pace: number}
 *       today: an unfinished block that started on or before today and whose
 *         projected end is before today is extended to end today (lateDays > 0),
 *         so later blocks and deadlineConflicts reflect falling behind.
 *       pace: capacity / plan hours (1 = plan pace). Projected block length is
 *         round(weeks * 7 / pace) free days; clamped to 0.25-4. Planned dates
 *         always use pace 1.
 *     entry: {id, lane, weeks, notBefore, dependsDeadline,
 *             plannedStart, plannedEnd, projectedStart, projectedEnd,
 *             busyDays, shiftDays, lateDays}
 *   computeSchedule(blocks, planStart, busyPeriods, actualEnds, opts) -> [entry]
 *     all lanes; each lane chained independently, input order kept.
 *
 *   blockStatus(entry, today, done) -> 'done' | 'upcoming' | 'current' | 'overdue'
 *     ('overdue' also when entry.lateDays > 0)
 *   daysLeft(entry, today) -> projectedEnd - today (negative when past)
 *   entryForDay(schedule, lane, day, today, done) -> entry | null
 *     block to work on that day. Normally the block whose projected range holds
 *     the day; for days after today while a block is overdue, that overdue block
 *     (you finish it before starting the next one). done: {blockId: iso}.
 *   estimatesDue(periods, today, withinDays=90) -> [period]
 *     estimate periods that start within withinDays of today or already started
 *   deadlineConflicts(schedule, deadlines) -> [{blockId, deadlineId, projectedEnd,
 *                                               deadlineDate, daysLate}]
 *   resolveDates(solveDate, result) -> ['+3 days', '+14 days'] for 'M', else []
 *   dueOn(problems, today) -> [{problemId, index, due, daysOverdue}]
 *   upcomingDeadlines(deadlines, today, n=5, alertDays=14)
 *     -> [{...deadline, daysLeft, alert}]
 *   topTags(problems, today, windowDays=28, n=2) -> [{tag, count}]
 *   masteryDecision(score) -> 'advance' (>=10) | 'advance+revise' (8-9) | 'stay' (<8)
 *
 * Scheduling rule (docs/01-roadmap-timeline.md)
 *   Planned: first block starts at max(planStart, notBefore); each later block
 *   starts at max(previous plannedEnd + 1, notBefore). A block lasts weeks * 7 days.
 *   Projected: start = max(previous projectedEnd + 1, notBefore). If that day is
 *   inside a busy period, start moves to the day after the period. The block then
 *   needs weeks * 7 non-busy days, so its end extends by every busy day it
 *   overlaps (each day counted once, even when periods overlap). Because the
 *   notBefore anchor is applied to the projected chain too, a shift first eats
 *   the slack before the next anchored block and only moves it when the slack
 *   is used up. Hard deadlines are data and never shift.
 *
 * Problem shape used by dueOn/topTags:
 *   {id, date, result: 'S'|'S*'|'M'|'T', tags: [tag], resolveDone: [bool, bool]}
 */
(function (root) {
  'use strict';

  var DAY_MS = 86400000;
  var ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

  function isISO(s) {
    if (typeof s !== 'string') return false;
    var m = ISO_RE.exec(s);
    if (!m) return false;
    var y = +m[1], mo = +m[2], d = +m[3];
    var t = new Date(Date.UTC(y, mo - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
  }

  function parseISO(s) {
    if (!isISO(s)) throw new Error('Invalid ISO date: ' + s);
    var m = ISO_RE.exec(s);
    return Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY_MS);
  }

  function pad(n, w) {
    var s = String(n);
    while (s.length < w) s = '0' + s;
    return s;
  }

  function toISO(dayNumber) {
    var t = new Date(dayNumber * DAY_MS);
    return pad(t.getUTCFullYear(), 4) + '-' + pad(t.getUTCMonth() + 1, 2) + '-' + pad(t.getUTCDate(), 2);
  }

  function addDays(iso, n) {
    return toISO(parseISO(iso) + n);
  }

  function diffDays(a, b) {
    return parseISO(a) - parseISO(b);
  }

  function maxISO(a, b) {
    if (!a) return b;
    if (!b) return a;
    return a >= b ? a : b; // ISO strings sort lexically
  }

  function weekStart(iso) {
    var n = parseISO(iso);
    var dow = new Date(n * DAY_MS).getUTCDay(); // 0 = Sun
    return toISO(n - ((dow + 6) % 7));
  }

  // Returns sorted, merged periods as day-number pairs plus ISO strings.
  function mergeToDays(periods) {
    var list = [];
    (periods || []).forEach(function (p) {
      if (!p || !isISO(p.start) || !isISO(p.end)) return;
      var s = parseISO(p.start), e = parseISO(p.end);
      if (e < s) { var t = s; s = e; e = t; }
      list.push([s, e]);
    });
    list.sort(function (a, b) { return a[0] - b[0]; });
    var out = [];
    list.forEach(function (p) {
      var last = out[out.length - 1];
      if (last && p[0] <= last[1] + 1) {
        if (p[1] > last[1]) last[1] = p[1];
      } else {
        out.push([p[0], p[1]]);
      }
    });
    return out;
  }

  function mergePeriods(periods) {
    return mergeToDays(periods).map(function (p) {
      return { start: toISO(p[0]), end: toISO(p[1]) };
    });
  }

  // Busy period containing day d, or null. merged is sorted and disjoint.
  function busyAt(merged, d) {
    for (var i = 0; i < merged.length; i++) {
      if (merged[i][0] > d) return null;
      if (d <= merged[i][1]) return merged[i];
    }
    return null;
  }

  // Count busy days in [s, e].
  function busyBetween(merged, s, e) {
    var n = 0;
    for (var i = 0; i < merged.length; i++) {
      var a = Math.max(s, merged[i][0]), b = Math.min(e, merged[i][1]);
      if (b >= a) n += b - a + 1;
    }
    return n;
  }

  // End day for a block that starts on a free day and needs `need` free days.
  function workEnd(merged, start, need) {
    var end = start + need - 1;
    var counted = 0;
    // Extend until the window [start, end] holds `need` free days. Iterating
    // from below reaches the smallest such end, which is always a free day.
    for (;;) {
      var busy = busyBetween(merged, start, end);
      if (busy === counted) break;
      end += busy - counted;
      counted = busy;
    }
    return end;
  }

  function paceOf(opts) {
    var p = opts && Number(opts.pace);
    if (!isFinite(p) || p <= 0) return 1;
    return Math.min(4, Math.max(0.25, p));
  }

  function computeLaneSchedule(blocks, planStart, busyPeriods, actualEnds, opts) {
    var merged = mergeToDays(busyPeriods);
    var ends = actualEnds || {};
    var pace = paceOf(opts);
    var today = opts && isISO(opts.today) ? parseISO(opts.today) : null;
    var out = [];
    var prevPlanned = null, prevProjected = null;
    var first = parseISO(planStart);

    (blocks || []).forEach(function (b) {
      var len = (b.weeks || 0) * 7;
      var need = Math.round(len / pace);
      var anchor = b.notBefore ? parseISO(b.notBefore) : null;

      var ps = prevPlanned === null ? first : prevPlanned + 1;
      if (anchor !== null && anchor > ps) ps = anchor;
      var pe = ps + len - 1;

      var js = prevProjected === null ? first : prevProjected + 1;
      if (anchor !== null && anchor > js) js = anchor;
      var hit = busyAt(merged, js);
      if (hit) js = hit[1] + 1;
      var je = need > 0 ? workEnd(merged, js, need) : js - 1;
      var lateDays = 0;
      if (ends[b.id] && isISO(ends[b.id])) {
        je = parseISO(ends[b.id]);
      } else if (today !== null && js <= today && je < today) {
        // Started, not ticked done, past its end: it cannot end before today.
        lateDays = today - je;
        je = today;
      }

      out.push({
        id: b.id,
        lane: b.lane,
        weeks: b.weeks,
        notBefore: b.notBefore || null,
        dependsDeadline: b.dependsDeadline || [],
        plannedStart: toISO(ps),
        plannedEnd: toISO(pe),
        projectedStart: toISO(js),
        projectedEnd: toISO(je),
        busyDays: busyBetween(merged, js, je),
        shiftDays: je - pe,
        lateDays: lateDays
      });
      prevPlanned = pe;
      prevProjected = je;
    });
    return out;
  }

  function computeSchedule(blocks, planStart, busyPeriods, actualEnds, opts) {
    var lanes = [], byLane = {};
    (blocks || []).forEach(function (b) {
      if (!byLane[b.lane]) { byLane[b.lane] = []; lanes.push(b.lane); }
      byLane[b.lane].push(b);
    });
    var byId = {};
    lanes.forEach(function (l) {
      computeLaneSchedule(byLane[l], planStart, busyPeriods, actualEnds, opts).forEach(function (e) {
        byId[e.id] = e;
      });
    });
    return (blocks || []).map(function (b) { return byId[b.id]; });
  }

  function blockStatus(entry, today, done) {
    if (done) return 'done';
    if (today < entry.projectedStart) return 'upcoming';
    if (today > entry.projectedEnd || entry.lateDays > 0) return 'overdue';
    return 'current';
  }

  function daysLeft(entry, today) {
    return diffDays(entry.projectedEnd, today);
  }

  function entryForDay(sched, lane, day, today, done) {
    done = done || {};
    var list = (sched || []).filter(function (e) { return e.lane === lane; });
    if (day > today) {
      for (var i = 0; i < list.length; i++) {
        if (done[list[i].id]) continue;
        var st = blockStatus(list[i], today, false);
        if (st === 'overdue') return list[i];
        if (st === 'current' || st === 'upcoming') break;
      }
    }
    for (var j = 0; j < list.length; j++) {
      if (list[j].projectedStart <= day && day <= list[j].projectedEnd) return list[j];
    }
    return null;
  }

  function estimatesDue(periods, today, withinDays) {
    if (withinDays === undefined) withinDays = 90;
    var limit = addDays(today, withinDays);
    return (periods || []).filter(function (p) { return p.estimate && isISO(p.start) && p.start <= limit; });
  }

  function deadlineConflicts(schedule, deadlines) {
    var byId = {};
    (deadlines || []).forEach(function (d) { byId[d.id] = d; });
    var out = [];
    (schedule || []).forEach(function (e) {
      (e.dependsDeadline || []).forEach(function (id) {
        var d = byId[id];
        if (!d || !isISO(d.date)) return;
        if (e.projectedEnd > d.date) {
          out.push({
            blockId: e.id,
            deadlineId: id,
            projectedEnd: e.projectedEnd,
            deadlineDate: d.date,
            daysLate: diffDays(e.projectedEnd, d.date)
          });
        }
      });
    });
    return out;
  }

  function resolveDates(solveDate, result) {
    if (result !== 'M') return [];
    return [addDays(solveDate, 3), addDays(solveDate, 14)];
  }

  function dueOn(problems, today) {
    var out = [];
    (problems || []).forEach(function (p) {
      var dates = resolveDates(p.date, p.result);
      var done = p.resolveDone || [];
      dates.forEach(function (due, i) {
        if (!done[i] && due <= today) {
          out.push({ problemId: p.id, index: i, due: due, daysOverdue: diffDays(today, due) });
        }
      });
    });
    out.sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; });
    return out;
  }

  function upcomingDeadlines(deadlines, today, n, alertDays) {
    if (n === undefined) n = 5;
    if (alertDays === undefined) alertDays = 14;
    return (deadlines || [])
      .filter(function (d) { return isISO(d.date) && d.date >= today; })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; })
      .slice(0, n)
      .map(function (d) {
        var left = diffDays(d.date, today);
        var copy = {};
        Object.keys(d).forEach(function (k) { copy[k] = d[k]; });
        copy.daysLeft = left;
        copy.alert = left >= 0 && left <= alertDays;
        return copy;
      });
  }

  // Window = today and the previous windowDays - 1 days.
  function topTags(problems, today, windowDays, n) {
    if (windowDays === undefined) windowDays = 28;
    if (n === undefined) n = 2;
    var from = addDays(today, -(windowDays - 1));
    var counts = {};
    (problems || []).forEach(function (p) {
      if (!isISO(p.date) || p.date < from || p.date > today) return;
      (p.tags || []).forEach(function (t) { counts[t] = (counts[t] || 0) + 1; });
    });
    return Object.keys(counts)
      .map(function (t) { return { tag: t, count: counts[t] }; })
      .sort(function (a, b) { return b.count - a.count || (a.tag < b.tag ? -1 : 1); })
      .slice(0, n);
  }

  function masteryDecision(score) {
    if (score >= 10) return 'advance';
    if (score >= 8) return 'advance+revise';
    return 'stay';
  }

  var schedule = {
    isISO: isISO,
    parseISO: parseISO,
    toISO: toISO,
    addDays: addDays,
    diffDays: diffDays,
    maxISO: maxISO,
    weekStart: weekStart,
    mergePeriods: mergePeriods,
    computeLaneSchedule: computeLaneSchedule,
    computeSchedule: computeSchedule,
    blockStatus: blockStatus,
    daysLeft: daysLeft,
    entryForDay: entryForDay,
    estimatesDue: estimatesDue,
    deadlineConflicts: deadlineConflicts,
    resolveDates: resolveDates,
    dueOn: dueOn,
    upcomingDeadlines: upcomingDeadlines,
    topTags: topTags,
    masteryDecision: masteryDecision
  };

  root.A1 = root.A1 || {};
  root.A1.schedule = schedule;
  if (typeof module !== 'undefined' && module.exports) module.exports = schedule;
})(typeof window !== 'undefined' ? window : globalThis);
