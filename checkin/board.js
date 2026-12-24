/* TPFM group challenge: rounds + ranking. Used by the app AND pasted as-is inside apps-script.gs (keep both the same).
   A challenge runs month by month. Members check in on Day 1, 5, 10, 15, 20, 25 and 30 (Kimi, 23 Dec: days, not dates), then it starts again at Day 1.
   Ranking = % lost from the member's first check-in of the month to their latest one, so big and small bodies compete fairly. */
var WDTBoard = (function () {
  var PARTS = ["waist", "hip", "chest", "arm", "thigh"];
  function p2(n) { return (n < 10 ? "0" : "") + n; }
  function utc(s) { var p = String(s).slice(0, 10).split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function iso(ms) { var d = new Date(ms); return d.getUTCFullYear() + "-" + p2(d.getUTCMonth() + 1) + "-" + p2(d.getUTCDate()); }
  function add(s, n) { return iso(utc(s) + n * 864e5); }
  function gap(a, b) { return Math.round((utc(b) - utc(a)) / 864e5); }
  function num(v) { if (v === "" || v === null || v === undefined) return null; var n = parseFloat(v); return isNaN(n) ? null : n; }
  function r1(v) { return Math.round(v * 10) / 10; }

  // which check-in day a date belongs to: every 5 -> 1, 5, 10, 15, 20, 25, 30
  function dayOf(date, every) { var d = +String(date).slice(8, 10), e = num(every) || 5; return d < e ? 1 : Math.floor(d / e) * e; }
  // the check-in rounds of one month. month = "2027-01" (default: the month of `today`)
  function season(group, today, month) {
    var gs = String(group.start || today).slice(0, 10), every = Math.max(2, Math.min(15, num(group.every) || 5));
    var m = month || (gs > today ? gs : today).slice(0, 7);
    var first = m + "-01", y = +m.slice(0, 4), mo = +m.slice(5, 7);
    var end = iso(Date.UTC(y, mo, 0)), start = gs > first ? gs : first;
    var out = { month: m, start: start, end: end, rounds: [], cur: -1, prev: gs < first };
    if (start > end) return out;
    // Day 1, Day 5, Day 10 ... Day 30, the same every month. A check-in is open until the next one starts.
    for (var days = +end.slice(8), d = 1; d <= days; d = d < every ? every : d + every) {
      var nx = d < every ? every : d + every, from = first.slice(0, 8) + p2(d), to = nx > days ? end : first.slice(0, 8) + p2(nx - 1);
      if (to >= start) out.rounds.push({ from: from > start ? from : start, to: to, day: d });
    }
    out.rounds.forEach(function (r, i) { if (today >= r.from) out.cur = i; });
    out.over = today > end;
    return out;
  }

  // every member with their numbers. For coaches and the server only: this has real names and kg.
  function compute(o) {
    var g = o.group, se = season(g, o.today, o.month);
    var members = o.clients.filter(function (c) { return String(c.group || "") === String(g.code) && String(c.active) !== "no" && !c.wipe; });   // wipe = asked us to delete their data: out of the ranking at once
    var rows = {};
    o.weekly.forEach(function (w) { if (w.date >= se.start && w.date <= se.end) (rows[w.key] = rows[w.key] || []).push(w); });
    var inRound = function (d) { for (var i = se.rounds.length - 1; i >= 0; i--) if (d >= se.rounds[i].from) return i; return -1; };
    var list = members.map(function (c, i) {
      var ws = (rows[c.key] || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
      var wt = ws.filter(function (w) { return num(w.weight) > 0; });
      var sz = ws.filter(function (w) { return PARTS.every(function (k) { return num(w[k]) > 0; }); });
      var done = se.rounds.map(function () { return false; });
      wt.forEach(function (w) { var r = inRound(w.date); if (r >= 0) done[r] = true; });
      var m = { key: c.key, name: c.name, coach: c.coach, under: c.under || c.coach || "", phone: c.phone, every: num(g.every) || 5, no: i + 1, done: done, count: done.filter(Boolean).length, w: null, s: null, why: "", fast: false };
      var span = function (l) { return l.length > 1 && inRound(l[0].date) !== inRound(l[l.length - 1].date); };
      if (span(wt)) {
        var a = num(wt[0].weight), b = num(wt[wt.length - 1].weight), days = gap(wt[0].date, wt[wt.length - 1].date);
        m.w = { from: a, to: b, diff: r1(b - a), pct: (a - b) / a * 100 };
        m.fast = m.w.pct / (days / 7) > 2 && m.w.pct > 1.5;   // more than ~2% a week: the coach should look at it
      }
      if (span(sz)) {
        var sum = function (w) { return PARTS.reduce(function (t, k) { return t + num(w[k]); }, 0); };
        var x = sum(sz[0]), z = sum(sz[sz.length - 1]);
        m.s = { from: r1(x), to: r1(z), diff: r1(z - x), pct: (x - z) / x * 100 };
      }
      m.last = wt.length ? { date: wt[wt.length - 1].date, weight: num(wt[wt.length - 1].weight) } : null;
      // no weight-loss race for someone who should gain, or who is already light for their height
      var hs = ws.map(function (w) { return num(w.height); }).filter(function (v) { return v; });
      var h = num(c.height) || hs.pop();
      if (/naik|gain|tambah/i.test(c.goal || "")) m.why = "gain";
      else if (h > 100 && m.last && m.last.weight / Math.pow(h / 100, 2) < 18.5) m.why = "low";
      return m;
    });
    shorten(list);
    return { group: g, season: se, members: list, boards: { w: rank(list, "w"), s: rank(list, "s") }, filled: se.cur >= 0 ? list.filter(function (m) { return m.done[se.cur]; }).length : 0 };
  }
  // people going down, best first. Same % = same place.
  function rank(list, k) {
    var l = list.filter(function (m) { return !m.why && m[k] && r1(m[k].pct) > 0; }).sort(function (a, b) { return b[k].pct - a[k].pct || b.count - a.count || a.no - b.no; });
    var pos = 0, prev = null;
    return l.map(function (m, i) { var v = r1(m[k].pct); if (v !== prev) { pos = i + 1; prev = v; } return { key: m.key, pos: pos, pct: v }; });
  }
  // short real names for the board: first name, or two words for names like "Siti Aminah" / "Nur Iman". Same name twice = add an initial.
  var PRE = /^(nur|nurul|noor|nor|siti|muhammad|muhamad|mohamad|mohammad|mohd|muhd|ahmad|abdul|wan|nik|tengku|kak|abang|puan|encik|sharifah|syed)$/i;
  function shorten(list) {
    var words = function (m) { return String(m.name || "").replace(/\(.*?\)/g, " ").trim().split(/\s+/); };
    var used = {};
    list.forEach(function (m) { var w = words(m), n = PRE.test(w[0]) && w[1] ? 2 : 1; m.short = w.slice(0, n).join(" ").slice(0, 18); m._r = w.slice(n).filter(function (x) { return !/^(bin|binti|bt|b\.?|a\/l|a\/p)$/i.test(x); })[0]; var k = m.short.toLowerCase(); used[k] = (used[k] || 0) + 1; });
    list.forEach(function (m) { if (used[m.short.toLowerCase()] > 1 && m._r) m.short += " " + m._r.charAt(0).toUpperCase() + "."; delete m._r; });
  }

  // every group together, for coaches only: who lost the most overall, and the average per group
  function all(fulls) {
    var ms = [], groups = fulls.map(function (f) {
      f.members.forEach(function (m) { m.group = f.group.name; m.pctOnly = f.group.show === "pct"; m.no = ms.length + 1; ms.push(m); });
      var l = f.members.filter(function (m) { return !m.why && m.w; }), z = f.members.filter(function (m) { return !m.why && m.s; });
      var avg = function (a, k) { return a.length ? r1(a.reduce(function (t, m) { return t + m[k].pct; }, 0) / a.length) : null; };
      return { code: f.group.code, name: f.group.name, total: f.members.length, filled: f.filled, avgW: avg(l, "w"), avgS: avg(z, "s") };
    });
    groups.sort(function (a, c) { return (c.avgW === null ? -99 : c.avgW) - (a.avgW === null ? -99 : a.avgW); });
    return { groups: groups, members: ms, boards: { w: rank(ms, "w"), s: rank(ms, "s") } };
  }

  // what a member may see (Kimi, 23 Dec): short real name, weight and %. Never anyone's key, phone, height or single tape measurements.
  // group.show = "pct" hides everyone's weight and cm, only % is left.
  function view(full, meKey) {
    var g = full.group, by = {};
    full.members.forEach(function (m) { by[m.key] = m; });
    var me = by[meKey];
    var board = function (k) {
      var l = full.boards[k], mine = null, rows = [];
      l.forEach(function (r, i) {
        var m = by[r.key], x = { pos: r.pos, name: m.short, pct: r.pct, count: m.count, me: r.key === meKey };
        if (g.show !== "pct" || x.me) { x.diff = m[k].diff; if (k === "w") { x.from = m.w.from; x.to = m.w.to; } }
        if (x.me) mine = x;
        if (i < 10) rows.push(x);
      });
      return { rows: rows, mine: mine, ranked: l.length };
    };
    return { group: { code: g.code, name: g.name, show: g.show === "pct" ? "pct" : "kg", every: num(g.every) || 5 }, season: full.season, total: full.members.length, filled: full.filled,
      me: me ? { done: me.done, why: me.why, w: me.w, s: me.s } : null, boards: { w: board("w"), s: board("s") } };
  }
  // the same combined ranking as members see it (Kimi, 23 Dec: customers may see it too)
  function allView(a, meKey) {
    var by = {}; a.members.forEach(function (m) { by[m.key] = m; });
    var board = function (k) {
      var mine = null, rows = [];
      a.boards[k].forEach(function (r, i) {
        var m = by[r.key], x = { pos: r.pos, name: m.short, group: m.group, pct: r.pct, me: r.key === meKey };
        if (!m.pctOnly || x.me) { x.diff = m[k].diff; if (k === "w") { x.from = m.w.from; x.to = m.w.to; } }
        if (x.me) mine = x;
        if (i < 20) rows.push(x);
      });
      return { rows: rows, mine: mine, ranked: a.boards[k].length };
    };
    var me = by[meKey];
    return { groups: a.groups.map(function (g) { return { name: g.name, avgW: g.avgW, avgS: g.avgS }; }), me: me ? { why: me.why, w: me.w, s: me.s } : null, boards: { w: board("w"), s: board("s") } };
  }
  return { PARTS: PARTS, dayOf: dayOf, season: season, compute: compute, view: view, all: all, allView: allView };
})();
