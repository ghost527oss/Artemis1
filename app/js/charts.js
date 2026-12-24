/*
 * charts.js - inline SVG icons and charts for the Artemis1 planner.
 *
 * Classic script. Sets window.A1.charts. Needs A1.schedule. No network, no
 * images, no libraries. Colours come from CSS classes (style.css) so the dark
 * theme works. Every chart returns an <svg> with role="img" and an aria-label;
 * the caller shows the same numbers in a table or caption.
 *
 *   icon(name)                                  small stroke icon, 24x24 viewBox
 *   bars(weeks, opts)       weeks: [{label, value, target}]  weekly hours with a target tick
 *   sparkline(values, opts) values: [number]                  rate trend
 *   bands(rows, opts)       rows: [{label, optimistic, likely, pessimistic}] iso dates;
 *                           opts: {from, to, marks: [{date, label, cls}]}  projection bands
 *   ring(frac, opts)        opts: {center, label, size}       progress ring, frac 0..1
 *   levelBar(info, opts)    info: A1.pace.milestoneLevels()   min / ambitious / exceptional bar with a current fill
 *   budget(rows, opts)      rows: [{label, used, min, max}]    hours used against the planned range, one row each
 *   gantt(rows, opts)       rows: [{label, group, start, end, cls}]  one bar per row on a date axis;
 *                           opts: {from, to, width, rowH, marks: [{date, label}], flags: [{date, label}]}
 */
(function (root) {
  'use strict';

  var A1 = root.A1 = root.A1 || {};
  var S = A1.schedule;
  var NS = 'http://www.w3.org/2000/svg';

  function svg(tag, attrs, text) {
    var n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function root_(w, h, label, cls) {
    var s = svg('svg', { viewBox: '0 0 ' + w + ' ' + h, 'class': 'chart ' + (cls || ''), role: 'img', 'aria-label': label, focusable: 'false' });
    s.style.minWidth = cls === 'bars' ? '0' : Math.min(w, 520) + 'px';
    return s;
  }

  var PATHS = {
    dashboard: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
    targets: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',
    risks: 'M12 3 2 20h20zM12 10v5M12 17.5v.5',
    reports: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
    timeline: 'M3 6h12M3 12h18M9 18h12',
    syllabus: 'M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4zM8 4v16',
    planner: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4',
    log: 'M5 3h11l3 3v15H5zM8 10h8M8 14h8M8 18h5',
    problems: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17v.5',
    deadlines: 'M5 21V4M5 4h13l-2 4 2 4H5',
    metrics: 'M3 18l5-6 4 3 8-10M20 5v5M20 5h-5',
    review: 'M4 12l5 5L20 6',
    settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    plus: 'M12 5v14M5 12h14',
    check: 'M4 12l5 5L20 6',
    alert: 'M12 8v5M12 16.5v.5M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    empty: 'M4 7l2-3h12l2 3v13H4zM4 7h5l1 2h4l1-2h5',
    projects: 'M4 20h16M6 20V9h4v11M10 20V4h4v16M14 20v-7h4v7',
    milestones: 'M5 21V3M5 4h11l-2 4 2 4H5M9 21h10',
    close: 'M6 6l12 12M18 6 6 18'
  };

  function icon(name) {
    var s = svg('svg', { viewBox: '0 0 24 24', 'class': 'icon', 'aria-hidden': 'true', focusable: 'false' });
    s.appendChild(svg('path', { d: PATHS[name] || PATHS.dashboard }));
    return s;
  }

  // ---- pure helpers (no DOM; unit tested) ----
  // Ring fraction clamped to 0..1, whole percent, and the dash length of the filled arc.
  function ringFrac(frac) { return isFinite(frac) ? Math.max(0, Math.min(1, frac)) : 0; }
  function ringPercent(frac) { return Math.round(ringFrac(frac) * 100); }
  function ringDash(frac, size) {
    var sw = Math.max(6, size / 10), r = size / 2 - sw / 2 - 1, C = 2 * Math.PI * r;
    return { circumference: C, filled: C * ringFrac(frac) };
  }
  // x position of a date on an axis from `from` to `to` mapped to [left, right]; dates outside are clamped.
  function dateX(date, from, to, left, right) {
    var span = Math.max(1, S.diffDays(to, from));
    return left + (right - left) * Math.max(0, Math.min(1, S.diffDays(date, from) / span));
  }
  // Text anchors for labels along an axis so neighbours do not overlap. items: [{x, text}] left to right,
  // width: axis width. Works right to left: each label tries middle, then end (grows leftwards), then start;
  // the last one is end-anchored. Returns an array of 'start' | 'middle' | 'end' (same order).
  var CHAR_W = 6.4;
  function labelAnchors(items, width) {
    var out = [], nextLeft = Infinity;
    for (var i = items.length - 1; i >= 0; i--) {
      var x = items[i].x, w = String(items[i].text).length * CHAR_W, opts = i === items.length - 1 ? ['end', 'middle', 'start'] : ['middle', 'end', 'start'], pick = null;
      for (var k = 0; k < opts.length && !pick; k++) {
        var a = opts[k], l = a === 'middle' ? x - w / 2 : a === 'end' ? x - w : x, r = l + w;
        if (r + 3 <= nextLeft && l >= 0 && r <= width) pick = { a: a, l: l };
      }
      if (!pick) pick = { a: 'middle', l: x - w / 2 };
      out[i] = pick.a; nextLeft = pick.l;
    }
    return out;
  }

  function nice(max) {
    if (!(max > 0)) return 10;
    var step = max <= 10 ? 2 : max <= 30 ? 5 : 10;
    return Math.ceil(max / step) * step;
  }

  // Weekly hours: one bar per week, a tick for the target.
  function bars(weeks, opts) {
    var o = opts || {}, W = 440, H = 170, L = 30, B = 24, T = 10, R = 8;
    var label = o.label || 'Weekly hours against target';
    var s = root_(W, H, label + ': ' + weeks.map(function (w) { return w.label + ' ' + w.value + ' h of ' + w.target; }).join('; '), 'bars');
    var max = nice(Math.max.apply(null, weeks.map(function (w) { return Math.max(w.value, w.target); }).concat([1])));
    var plotH = H - T - B, step = (W - L - R) / Math.max(1, weeks.length), bw = Math.min(34, step * 0.6);
    [0, 0.5, 1].forEach(function (f) {
      var y = T + plotH - plotH * f;
      s.appendChild(svg('line', { x1: L, x2: W - R, y1: y, y2: y, 'class': 'grid' }));
      s.appendChild(svg('text', { x: L - 5, y: y + 4, 'class': 'axis', 'text-anchor': 'end' }, String(Math.round(max * f))));
    });
    weeks.forEach(function (w, i) {
      var cx = L + step * i + step / 2, h = plotH * Math.min(1, w.value / max), y = T + plotH - h;
      var r = svg('rect', { x: cx - bw / 2, y: y, width: bw, height: Math.max(h, w.value > 0 ? 1 : 0), 'class': 'bar' + (w.value >= w.target * 0.9 ? ' ok' : '') });
      r.style.transformOrigin = cx + 'px ' + (T + plotH) + 'px';
      s.appendChild(r);
      var ty = T + plotH - plotH * Math.min(1, w.target / max);
      s.appendChild(svg('line', { x1: cx - bw / 2 - 3, x2: cx + bw / 2 + 3, y1: ty, y2: ty, 'class': 'target' }));
      if (weeks.length <= 14 || i % 2 === 0) s.appendChild(svg('text', { x: cx, y: H - 7, 'class': 'axis', 'text-anchor': 'middle' }, w.label));
    });
    return s;
  }

  function sparkline(values, opts) {
    var o = opts || {}, W = o.width || 120, H = o.height || 28, P = 3;
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, 'class': 'spark', role: 'img', 'aria-label': o.label || 'Trend', focusable: 'false' });
    if (!values.length) { s.appendChild(svg('line', { x1: P, x2: W - P, y1: H / 2, y2: H / 2, 'class': 'grid' })); return s; }
    var lo = Math.min.apply(null, values), hi = Math.max.apply(null, values);
    if (hi === lo) { hi += 1; lo -= 1; }
    var n = values.length;
    var pts = values.map(function (v, i) {
      var x = n === 1 ? W / 2 : P + (W - 2 * P) * i / (n - 1);
      var y = H - P - (H - 2 * P) * (v - lo) / (hi - lo);
      return Math.round(x * 10) / 10 + ',' + Math.round(y * 10) / 10;
    });
    if (n > 1) s.appendChild(svg('polyline', { points: pts.join(' '), 'class': 'line' }));
    var last = pts[n - 1].split(',');
    s.appendChild(svg('circle', { cx: last[0], cy: last[1], r: 2.5, 'class': 'dot' }));
    return s;
  }

  // Projection bands on a date axis. A row's band runs optimistic to pessimistic with a tick at likely.
  function bands(rows, opts) {
    var o = opts || {}, L = 84, R = 14, T = 26, RH = 30, W = 720;
    var nm = (o.marks || []).length, H = T + rows.length * RH + 14 + Math.max(1, Math.min(nm, 3)) * 14;
    var dates = [];
    rows.forEach(function (r) { ['optimistic', 'likely', 'pessimistic'].forEach(function (k) { if (r[k]) dates.push(r[k]); }); });
    (o.marks || []).forEach(function (m) { if (S.isISO(m.date)) dates.push(m.date); });
    if (o.from) dates.push(o.from);
    if (o.to) dates.push(o.to);
    if (!dates.length) return svg('svg', { viewBox: '0 0 10 10', 'aria-hidden': 'true' });
    var from = dates.reduce(function (a, b) { return a < b ? a : b; }), to = dates.reduce(function (a, b) { return a > b ? a : b; });
    from = o.from || S.addDays(from, -14); to = S.addDays(to, 14);
    var span = Math.max(1, S.diffDays(to, from));
    function x(d) { return L + (W - L - R) * Math.max(0, Math.min(1, S.diffDays(d, from) / span)); }
    var s = root_(W, H, (o.label || 'Projected end dates') + ': ' + rows.map(function (r) {
      return r.label + ' likely ' + r.likely + ' (range ' + r.optimistic + ' to ' + r.pessimistic + ')';
    }).join('; '), 'bands');
    s.style.minWidth = '560px';
    // Year ticks.
    var y0 = Number(from.slice(0, 4)), y1 = Number(to.slice(0, 4));
    for (var y = y0; y <= y1 + 1; y++) {
      [y + '-01-01', y + '-07-01'].forEach(function (d) {
        if (d < from || d > to) return;
        var xx = x(d);
        s.appendChild(svg('line', { x1: xx, x2: xx, y1: T - 4, y2: H - 22, 'class': 'grid' }));
        if (xx < W - 50) s.appendChild(svg('text', { x: xx + 3, y: T - 9, 'class': 'axis' }, d.slice(5, 7) === '01' ? String(y) : 'Jul ' + y));
      });
    }
    rows.forEach(function (r, i) {
      var cy = T + i * RH + RH / 2;
      s.appendChild(svg('text', { x: 2, y: cy + 4, 'class': 'rowlabel' }, r.label));
      if (r.optimistic && r.pessimistic) {
        var x1 = x(r.optimistic), x2 = x(r.pessimistic);
        s.appendChild(svg('rect', { x: x1, y: cy - 6, width: Math.max(2, x2 - x1), height: 12, rx: 2, 'class': 'band ' + (r.cls || '') }));
      }
      if (r.likely) s.appendChild(svg('line', { x1: x(r.likely), x2: x(r.likely), y1: cy - 10, y2: cy + 10, 'class': 'likely ' + (r.cls || '') }));
    });
    // Label rows: a label goes on the first row where it does not touch the previous label on that row.
    var lastEnd = [], base = T + rows.length * RH + 6;
    (o.marks || []).slice().filter(function (m) { return S.isISO(m.date); }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (m) {
      var xx = x(m.date), anchor = xx > W - 110 ? 'end' : 'start', wpx = m.label.length * 6.6 + 6;
      var x0 = anchor === 'end' ? xx - wpx : xx, row = 0;
      while (lastEnd[row] !== undefined && lastEnd[row] > x0) row++;
      lastEnd[row] = x0 + wpx;
      var ty = base + 10 + row * 14;
      s.appendChild(svg('line', { x1: xx, x2: xx, y1: T - 4, y2: ty - 11, 'class': 'mark ' + (m.cls || '') }));
      s.appendChild(svg('text', { x: xx + (anchor === 'end' ? -3 : 3), y: ty, 'text-anchor': anchor, 'class': 'marklabel ' + (m.cls || '') }, m.label));
    });
    return s;
  }


  // Progress ring. frac 0..1 (clamped). The centre shows opts.center (default the percentage).
  function ring(frac, opts) {
    var o = opts || {}, size = o.size || 72, c = size / 2, sw = Math.max(6, size / 10), r = c - sw / 2 - 1, C = 2 * Math.PI * r;
    var f = ringFrac(frac);
    var s = svg('svg', { viewBox: '0 0 ' + size + ' ' + size, 'class': 'ring', role: 'img', 'aria-label': o.label || (Math.round(f * 100) + ' percent'), focusable: 'false' });
    s.appendChild(svg('circle', { cx: c, cy: c, r: r, 'class': 'ring-track', 'stroke-width': sw }));
    if (f > 0) s.appendChild(svg('circle', { cx: c, cy: c, r: r, 'class': 'ring-fill' + (f >= 1 ? ' ok' : ''), 'stroke-width': sw, 'stroke-dasharray': (C * f).toFixed(2) + ' ' + C.toFixed(2), transform: 'rotate(-90 ' + c + ' ' + c + ')' }));
    s.appendChild(svg('text', { x: c, y: c + 4, 'text-anchor': 'middle', 'class': 'ring-text' }, o.center !== undefined ? o.center : Math.round(f * 100) + '%'));
    return s;
  }

  // Min / ambitious / exceptional bar. The full width is the exceptional target. Numbers above the
  // ticks, level names below, a filled bar for the current value.
  var LV = { min: 'min', ambitious: 'ambitious', exceptional: 'exceptional' };
  function levelBar(info, opts) {
    var o = opts || {}, W = o.width || 320, H = 52, L = 6, R = 6, y = 18, bh = 10, w = W - L - R;
    var label = (info.metric || 'Milestone') + ': ' + (info.current === null ? 'no value yet' : 'now ' + info.current) + '; ' +
      info.levels.map(function (l) { return LV[l.name] + ' ' + l.text; }).join(', ');
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, 'class': 'chart levelbar', role: 'img', 'aria-label': label, focusable: 'false' });
    s.appendChild(svg('rect', { x: L, y: y, width: w, height: bh, rx: 2, 'class': 'lv-track' }));
    if (info.frac > 0) s.appendChild(svg('rect', { x: L, y: y, width: Math.max(2, w * info.frac), height: bh, rx: 2, 'class': 'lv-fill' + (info.reachedName ? ' ok' : '') }));
    var top = info.levels[info.levels.length - 1].target;
    var xs = info.levels.map(function (l) { return L + w * (top > 0 ? l.target / top : 1); });
    var nums = info.levels.map(function (l, i) { return { x: xs[i], text: String(l.text).replace(/^>=\s*/, '') }; });
    var names = info.levels.map(function (l, i) { return { x: xs[i], text: l.name === 'ambitious' ? 'amb.' : l.name === 'exceptional' ? 'exc.' : 'min' }; });
    var numAnchor = labelAnchors(nums, W), nameAnchor = labelAnchors(names, W);
    info.levels.forEach(function (l, i) {
      var x = xs[i];
      s.appendChild(svg('line', { x1: x, x2: x, y1: y - 4, y2: y + bh + 4, 'class': 'lv-tick' + (l.reached ? ' ok' : '') }));
      s.appendChild(svg('text', { x: x, y: y - 7, 'text-anchor': numAnchor[i], 'class': 'axis' }, nums[i].text));
      s.appendChild(svg('text', { x: x, y: H - 4, 'text-anchor': nameAnchor[i], 'class': 'axis' }, names[i].text));
    });
    return s;
  }

  // Greedy word wrap: lines of at most maxChars characters, never cut. A single word longer than a line
  // keeps its own line (it overflows rather than losing letters). Joining the lines with spaces gives the text back.
  function wrapLabel(text, maxChars) {
    var words = String(text).split(/\s+/).filter(Boolean), lines = [], cur = '';
    var n = Math.max(4, Math.floor(maxChars));
    words.forEach(function (w) {
      if (!cur) cur = w;
      else if ((cur + ' ' + w).length <= n) cur += ' ' + w;
      else { lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }
  var CHAR_PX = 6.4; // average width of the 11-12 px axis font
  // Width of the label column and how many characters fit on a line, for a chart width.
  function labelColumn(W) { return W < 520 ? 124 : W >= 900 ? 232 : 176; }
  function charsPerLine(LW) { return Math.floor((LW - 8) / CHAR_PX); }

  // One bar per row on a date axis, rows grouped under small headings (grouping is visual only).
  // Flags at the top for deadlines, dashed vertical lines with labels at the bottom for marks.
  function gantt(rows, opts) {
    var o = opts || {}, W = o.width || 720, narrow = W < 520, LW = o.labelW !== undefined ? o.labelW : labelColumn(W), R = 10;
    var RH = o.rowH || 18, GH = o.groupH !== undefined ? o.groupH : 16, from = o.from, to = o.to;
    var flags = (o.flags || []).filter(function (f) { return S.isISO(f.date) && f.date >= from && f.date <= to; });
    var marks = (o.marks || []).filter(function (m) { return S.isISO(m.date) && m.date >= from && m.date <= to; });
    function x(d) { return dateX(d, from, to, LW, W - R); }
    function fit(text, px) { var n = Math.max(3, Math.floor(px / 6.4)); return text.length > n ? text.slice(0, n - 1) + '.' : text; }
    // Flag rows: stagger labels so they do not overlap; unlabeled flags keep their line.
    var fEnd = [], fMax = o.flagRows || 3, flagPos = [];
    flags.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (f) {
      var xx = x(f.date), lab = fit(f.label, 150), wpx = lab.length * 6.4 + 18, right = xx + wpx > W - 4, x0 = right ? xx - wpx : xx, row = 0;
      while (row < fMax && fEnd[row] !== undefined && fEnd[row] > x0) row++;
      if (row >= fMax) { flagPos.push({ f: f, x: xx, row: -1 }); return; }
      fEnd[row] = right ? xx + 2 : x0 + wpx;
      flagPos.push({ f: f, x: xx, row: row, lab: lab, right: right });
    });
    var T = flags.length ? 8 + Math.max(1, Math.min(fMax, fEnd.length)) * 13 + 4 : 16;
    var rowCount = 0, lastGroup = null, plan = [], perLine = charsPerLine(LW), LINE = 11;
    rows.forEach(function (r) {
      if (r.group && r.group !== lastGroup) { plan.push({ head: r.group }); lastGroup = r.group; }
      var lines = wrapLabel(r.label, perLine);
      plan.push({ row: r, lines: lines, h: lines.length > 1 ? Math.max(RH, LINE * lines.length + 5) : RH });
    });
    var body = plan.reduce(function (a, p) { return a + (p.head ? GH : p.h); }, 0);
    var mEnd = [], mPos = [];
    var sortedMarks = marks.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    sortedMarks.forEach(function (m, i) {
      // A label that would run across the next mark's line is written to the left of its own line instead.
      var xx = x(m.date), wpx = m.label.length * 6.4 + 6, nx = i + 1 < sortedMarks.length ? x(sortedMarks[i + 1].date) : null;
      var right = xx + wpx > W - 4 || (nx !== null && nx - xx < wpx + 4), x0 = right ? xx - wpx : xx, row = 0;
      while (mEnd[row] !== undefined && mEnd[row] > x0) row++;
      mEnd[row] = right ? xx : x0 + wpx;
      mPos.push({ m: m, x: xx, row: row, right: right });
    });
    var H = T + body + 12 + Math.max(1, mEnd.length) * 13 + 6;
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, 'class': 'chart gantt', role: 'img', focusable: 'false',
      'aria-label': (o.label || 'Timeline') + ': ' + rows.length + ' bars from ' + from + ' to ' + to });
    s.style.minWidth = '0';
    // Year and half-year gridlines. The year labels are added last, with a halo, so a mark line never strikes through them.
    var axisTexts = [];
    for (var y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) {
      ['01-01', '07-01'].forEach(function (md) {
        var d = y + '-' + md;
        if (d < from || d > to) return;
        var xx = x(d);
        s.appendChild(svg('line', { x1: xx, x2: xx, y1: T - 2, y2: T + body, 'class': 'grid' }));
        if (md === '01-01' || !narrow) axisTexts.push(svg('text', { x: xx + 2, y: T + body + 9, 'class': 'axis' }, md === '01-01' ? String(y) : 'Jul ' + y));   // narrow: years only, so labels never touch
      });
    }
    var yy = T;
    plan.forEach(function (p) {
      if (p.head) { s.appendChild(svg('text', { x: 2, y: yy + 12, 'class': 'grouplabel' }, p.head)); yy += GH; return; }
      var r = p.row, cy = yy + p.h / 2;
      var lab = svg('text', { x: 4, y: cy + 4 - (p.lines.length - 1) * LINE / 2, 'class': 'rowlabel' });
      p.lines.forEach(function (ln, k) { lab.appendChild(svg('tspan', { x: 4, dy: k === 0 ? 0 : LINE }, ln)); });
      lab.appendChild(svg('title', {}, r.full || r.label));
      s.appendChild(lab);
      if (r.start && r.end) {
        var cut = r.end > to, x1 = x(r.start < from ? from : r.start), x2 = x(r.end > to ? to : r.end);
        if (r.start > to) { x1 = W - R - 3; x2 = W - R; }
        var b = svg('rect', { x: x1, y: cy - 5, width: Math.max(3, x2 - x1), height: 10, rx: 2, 'class': 'gbar ' + (r.cls || '') });
        b.appendChild(svg('title', {}, (r.full || r.label) + ': ' + r.start + ' to ' + r.end));
        s.appendChild(b);
        if (cut) s.appendChild(svg('path', { d: 'M' + (W - R - 1) + ' ' + (cy - 5) + 'l5 5l-5 5', 'class': 'gcut' }));
      }
      yy += p.h;
    });
    flagPos.forEach(function (p) {
      var f = p.f;
      s.appendChild(svg('line', { x1: p.x, x2: p.x, y1: p.row < 0 ? T - 6 : 6 + p.row * 13 + 9, y2: T + body, 'class': 'flagline' }));
      if (p.row < 0) { s.appendChild(svg('path', { d: 'M' + p.x + ' ' + (T - 8) + 'l3 4h-6z', 'class': 'flagpole' })); return; }
      var ty = 6 + p.row * 13 + 9;
      var t = svg('text', { x: p.x + (p.right ? -8 : 8), y: ty, 'text-anchor': p.right ? 'end' : 'start', 'class': 'flaglabel' }, p.lab);
      t.appendChild(svg('title', {}, f.label + ' ' + f.date));
      s.appendChild(svg('path', { d: 'M' + p.x + ' ' + (ty - 9) + 'v10M' + p.x + ' ' + (ty - 9) + 'h' + (p.right ? -5 : 5) + 'l' + (p.right ? 2 : -2) + ' 3l' + (p.right ? -2 : 2) + ' 3h' + (p.right ? 5 : -5), 'class': 'flagpole' }));
      s.appendChild(t);
    });
    mPos.forEach(function (p) {
      var ty = T + body + 26 + p.row * 13;
      s.appendChild(svg('line', { x1: p.x, x2: p.x, y1: T - 2, y2: ty - 10, 'class': 'mark' }));
      s.appendChild(svg('text', { x: p.x + (p.right ? -3 : 3), y: ty, 'text-anchor': p.right ? 'end' : 'start', 'class': 'marklabel' }, p.m.label));
    });
    axisTexts.forEach(function (t) { s.appendChild(t); });
    return s;
  }

  // Hours used against the planned range: an outline from 0 to max, a tick at min, a filled bar for the hours used.
  function budget(rows, opts) {
    var o = opts || {}, W = o.width || 520, narrow = W < 420, L = 126, R = 62, RH = 22, T = 6;
    var H = T + rows.length * RH + 16;
    var top = Math.max.apply(null, rows.map(function (r) { return Math.max(r.max, r.used); }).concat([1]));
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, 'class': 'chart budget', role: 'img', focusable: 'false',
      'aria-label': (o.label || 'Hours used against budget') + ': ' + rows.map(function (r) { return r.label + ' ' + r.used + ' of ' + r.min + (r.max !== r.min ? ' to ' + r.max : '') + ' h'; }).join('; ') });
    s.style.minWidth = '0';
    function x(v) { return L + (W - L - R) * Math.min(1, v / top); }
    rows.forEach(function (r, i) {
      var cy = T + i * RH + RH / 2;
      s.appendChild(svg('text', { x: 2, y: cy + 4, 'class': 'rowlabel' }, r.label));
      s.appendChild(svg('rect', { x: L, y: cy - 6, width: Math.max(2, x(r.max) - L), height: 12, rx: 2, 'class': 'bud-plan' }));
      if (r.used > 0) s.appendChild(svg('rect', { x: L, y: cy - 4, width: Math.max(2, x(r.used) - L), height: 8, rx: 1, 'class': 'bud-used' + (r.used > r.max ? ' over' : '') }));
      s.appendChild(svg('line', { x1: x(r.min), x2: x(r.min), y1: cy - 8, y2: cy + 8, 'class': 'bud-min' }));
      s.appendChild(svg('text', { x: W - R + 4, y: cy + 4, 'class': 'axis' }, r.used + '/' + (r.min === r.max ? r.max : r.min + '-' + r.max)));
    });
    s.appendChild(svg('text', { x: L, y: H - 3, 'class': 'axis' }, '0'));
    s.appendChild(svg('text', { x: W - R, y: H - 3, 'class': 'axis', 'text-anchor': 'end' }, top + ' h'));
    return s;
  }

  A1.charts = { budget: budget, icon: icon, bars: bars, sparkline: sparkline, bands: bands, ring: ring, levelBar: levelBar, gantt: gantt, svg: svg, ringFrac: ringFrac, ringPercent: ringPercent, ringDash: ringDash, dateX: dateX, labelAnchors: labelAnchors, niceMax: nice, wrapLabel: wrapLabel, labelColumn: labelColumn, charsPerLine: charsPerLine };
})(typeof window !== 'undefined' ? window : globalThis);
