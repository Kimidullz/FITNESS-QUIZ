/* TPFM group challenge: rounds + ranking. Used by the app AND pasted as-is inside apps-script.gs (keep both the same).
   A group has its own weigh-in days with 1 or more intakes a month (Kimi, 25 Dec), or checks in on Day 1, 5, 10, 15, 20, 25 and 30. Every month it starts again.
   Ranking = % lost from the first Day of the intake (or month) to the member's latest check-in, so big and small bodies compete fairly.
   The first Day and the last Day are a must (Kimi, 1 Jan 2027): without the first one nobody is ranked, and once the last Day is here only those who filled it in stay. */
var WDTBoard = (function () {
  var PARTS = ["waist", "hip", "chest", "arm", "thigh"];
  function p2(n) { return (n < 10 ? "0" : "") + n; }
  function utc(s) { var p = String(s).slice(0, 10).split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function iso(ms) { var d = new Date(ms); return d.getUTCFullYear() + "-" + p2(d.getUTCMonth() + 1) + "-" + p2(d.getUTCDate()); }
  function add(s, n) { return iso(utc(s) + n * 864e5); }
  function gap(a, b) { return Math.round((utc(b) - utc(a)) / 864e5); }
  function num(v) { if (v === "" || v === null || v === undefined) return null; var n = parseFloat(v); return isNaN(n) ? null : n; }
  function r1(v) { return Math.round(v * 10) / 10; }

  // group.days = "3,7,11,15|18,22,26,30": the weigh-in days of each intake. Anything that can't work gives null, and the group uses `every` instead.
  function plan(days) {
    var last = 0, l = String(days || "").split("|").map(function (p) {
      return p.split(",").map(function (x) { return parseInt(x, 10); }).filter(function (d, i, a) { return d >= 1 && d <= 31 && a.indexOf(d) === i; }).sort(function (a, b) { return a - b; });
    }).filter(function (p) { return p.length; });
    var ok = l.length > 0 && l.every(function (p) { var fine = p.length > 1 && p[0] > last; last = p[p.length - 1]; return fine; });
    return ok ? l : null;
  }
  // one number only, "3": Day 1 falls on the 3rd, so Day 1, 5, 10... are the 3rd, 7th, 12th... (Kimi, 31 Dec: GenZ)
  function first(days) { var m = /^\s*(\d+)\s*$/.exec(days === null || days === undefined ? "" : days); return m && +m[1] >= 1 && +m[1] <= 20 ? +m[1] : 1; }
  function cleanDays(days) { var p = plan(days), f = first(days); return p ? p.map(function (x) { return x.join(","); }).join("|") : f > 1 ? String(f) : ""; }
  // the check-in days of one month: [{ day, at, part }]. day = the Day number people see, at = the day of the month, part = intake 1, 2... or 0. A day the month doesn't have (31 in April) moves to its last day.
  function marks(g, month) {
    var n = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate(), p = plan(g.days), f = first(g.days) - 1, l = [];
    if (p) p.forEach(function (ds, i) { ds.forEach(function (d) { d = Math.min(d, n); if (!l.length || l[l.length - 1].day < d) l.push({ day: d, at: d, part: i + 1 }); }); });
    else for (var e = Math.max(2, Math.min(15, num(g.every) || 5)), d = 1; d + f <= n; d = d < e ? e : d + e) l.push({ day: d, at: d + f, part: 0 });
    return l;
  }
  // which check-in day a date belongs to: every 5 -> 1, 5, 10, 15, 20, 25, 30. g = the group
  function dayOf(date, g) {
    var d = +String(date).slice(8, 10), l = marks(g, String(date)).filter(function (x, i) { return !i || x.at <= d; });
    return l[l.length - 1].day;
  }
  function monthBefore(m) { return iso(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1, 0)).slice(0, 7); }
  // the check-in rounds of one period: "2027-01" = that whole month, "2027-01-2" = its intake 2. Default: the one running at `today`.
  function season(group, today, period) {
    var gs = String(group.start || today).slice(0, 10), now = gs > today ? gs : today, p = plan(group.days);
    var m = (period || now).slice(0, 7), head = m + "-", end = iso(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)), part = p && period ? +period.slice(8) : 0;
    var l = marks(group, m).map(function (x, i, a) { return { from: head + p2(x.at), to: a[i + 1] ? head + p2(a[i + 1].at - 1) : end, day: x.day, part: x.part }; });
    if (p && (!period || part > p.length)) { part = 1; l.forEach(function (x) { if (x.from <= now) part = x.part; }); }
    var after = l.filter(function (x) { return x.part > part; })[0];
    if (part) l = l.filter(function (x) { return x.part === part; });
    var open = l.length ? l[0].from : end, start = gs > open ? gs : open;
    if (l.length) end = l[l.length - 1].to;
    // key = this period, before = the one before it, prev = was the group running then, prevM = and last month, next = first day of the next intake this month
    var out = { month: m, part: part, key: part ? m + "-" + part : m, before: part > 1 ? m + "-" + (part - 1) : monthBefore(m) + (part ? "-" + p.length : ""), start: start, end: end, rounds: [], cur: -1,
      prev: gs < (part > 1 ? open : head + "01"), prevM: gs < head + "01", next: part && after ? after.day : 0 };
    if (start > end) return out;
    l.forEach(function (x) { if (x.to >= start) out.rounds.push({ from: x.from > start ? x.from : start, to: x.to, day: x.day }); });   // a check-in is open until the next one starts
    out.rounds.forEach(function (r, i) { if (today >= r.from) out.cur = i; });
    out.over = today > end;
    return out;
  }
  // every season or month a group has had so far, newest first: ["2027-03-1", "2027-02-2", ...]. whole = months only, for all groups together
  function periods(group, today, whole) {
    var s = season(group, today, whole ? season(group, today).month : undefined), l = [s.key], go = function () { return whole ? s.prevM : s.prev; };
    if (whole) l = [s.month];
    while (group.start && go() && l.length < 120) { var k = whole ? monthBefore(s.month) : s.before; s = season(group, today, k); l.push(k); }
    return l;
  }
  // the Days someone still has to fill in to be ranked: the first one, and the last one once it's here. dates = their own check-ins
  function missed(se, dates) {
    var r = se.rounds, z = r.length - 1, l = [], has = function (x) { return dates.some(function (d) { return d >= x.from && d <= x.to; }); };
    if (se.cur >= 0 && !has(r[0])) l.push(r[0].day);
    if (z > 0 && se.cur >= z && !has(r[z])) l.push(r[z].day);
    return l;
  }
  // the whole program: the weight a member started with (their own answer, else their first check-in) against their latest one. Never starts again.
  function total(c, weekly) {
    var l = weekly.filter(function (w) { return num(w.weight) > 0; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }), z = l[l.length - 1], own = num(c.startWeight) > 0;
    if (!z || (!own && l.length < 2)) return null;
    var from = own ? num(c.startWeight) : num(l[0].weight), to = num(z.weight);
    return { own: own, from: from, since: own ? String(c.startMonth || "") : l[0].date, to: to, date: z.date, diff: r1(to - from), pct: (from - to) / from * 100 };
  }

  // every member with their numbers. For coaches and the server only: this has real names and kg.
  function compute(o) {
    var g = o.group, se = season(g, o.today, o.month || (o.whole && plan(g.days) ? String(o.today).slice(0, 7) : undefined));   // whole = the month, not the intake (all groups together)
    var members = o.clients.filter(function (c) { return String(c.group || "") === String(g.code) && String(c.active) !== "no" && !c.wipe; });   // wipe = asked us to delete their data: out of the ranking at once
    var rows = {}, ever = {};
    o.weekly.forEach(function (w) { (ever[w.key] = ever[w.key] || []).push(w); if (w.date >= se.start && w.date <= se.end) (rows[w.key] = rows[w.key] || []).push(w); });
    var inRound = function (d) { for (var i = se.rounds.length - 1; i >= 0; i--) if (d >= se.rounds[i].from) return i; return -1; };
    var list = members.map(function (c, i) {
      var ws = (rows[c.key] || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
      var wt = ws.filter(function (w) { return num(w.weight) > 0; });
      var sz = ws.filter(function (w) { return PARTS.every(function (k) { return num(w[k]) > 0; }); });
      var done = se.rounds.map(function () { return false; });
      wt.forEach(function (w) { var r = inRound(w.date); if (r >= 0) done[r] = true; });
      var m = { key: c.key, name: c.name, coach: c.coach, under: c.under || c.coach || "", phone: c.phone, group: g.name, no: i + 1, done: done, count: done.filter(Boolean).length, w: null, s: null, t: total(c, ever[c.key] || []), why: "", fast: false };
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
      var dates = function (l) { return l.map(function (w) { return w.date; }); };
      m.miss = { w: missed(se, dates(wt)), s: missed(se, dates(sz)) };
      m.last = wt.length ? { date: wt[wt.length - 1].date, weight: num(wt[wt.length - 1].weight), day: dayOf(wt[wt.length - 1].date, g) } : null;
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
    var l = list.filter(function (m) { return !m.why && m[k] && !m.miss[k].length && r1(m[k].pct) > 0; }).sort(function (a, b) { return b[k].pct - a[k].pct || b.count - a.count || a.no - b.no; });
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
      f.members.forEach(function (m) { m.pctOnly = f.group.show === "pct"; m.no = ms.length + 1; ms.push(m); });
      var l = f.members.filter(function (m) { return !m.why && m.w && !m.miss.w.length; }), z = f.members.filter(function (m) { return !m.why && m.s && !m.miss.s.length; });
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
        if (i < 20) rows.push(x);
      });
      return { rows: rows, mine: mine, ranked: l.length };
    };
    return { group: { code: g.code, name: g.name, show: g.show === "pct" ? "pct" : "kg", every: num(g.every) || 5, days: cleanDays(g.days), start: String(g.start || "").slice(0, 10) }, season: full.season, total: full.members.length, filled: full.filled,
      me: me ? { done: me.done, why: me.why, w: me.w, s: me.s, miss: me.miss } : null, boards: { w: board("w"), s: board("s") } };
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
    return { groups: a.groups.map(function (g) { return { name: g.name, avgW: g.avgW, avgS: g.avgS }; }), me: me ? { why: me.why, w: me.w, s: me.s, miss: me.miss } : null, boards: { w: board("w"), s: board("s") } };
  }
  return { PARTS: PARTS, plan: plan, first: first, cleanDays: cleanDays, monthBefore: monthBefore, periods: periods, dayOf: dayOf, missed: missed, total: total, season: season, compute: compute, view: view, all: all, allView: allView };
})();
export default WDTBoard;
