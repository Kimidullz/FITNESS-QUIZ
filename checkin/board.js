/* TPFM group challenge: rounds + ranking. Used by the app AND pasted as-is inside apps-script.gs (keep both the same).
   A group has its own weigh-in days with 1 or more intakes a month (Kimi, 25 Dec), or checks in on Day 1, 5, 10, 15, 20, 25 and 30. Every month it starts again.
   A challenge (group.kind = "challenge") is one short race on top of the groups: its days count from its own start date, "1,3,6" = the start, 2 days later, 5 days later. It never starts again by itself.
   Ranking = % lost from the member's first check-in of the intake (or month) to their latest one, so big and small bodies compete fairly. */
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
  function cleanDays(days) { var p = plan(days); return p ? p.map(function (x) { return x.join(","); }).join("|") : ""; }
  // the check-in days of one month: [{ day, part }]. part = intake 1, 2... or 0. A day the month doesn't have (31 in April) moves to its last day.
  function marks(g, month) {
    var n = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate(), p = plan(g.days), l = [];
    if (p) p.forEach(function (ds, i) { ds.forEach(function (d) { d = Math.min(d, n); if (!l.length || l[l.length - 1].day < d) l.push({ day: d, part: i + 1 }); }); });
    else for (var e = Math.max(2, Math.min(15, num(g.every) || 5)), d = 1; d <= n; d = d < e ? e : d + e) l.push({ day: d, part: 0 });
    return l;
  }
  function isCh(g) { return !!g && g.kind === "challenge"; }
  // the challenges someone is in, next to their own group: "ABC2345,DEF6789"
  function inCh(c, code) { return String(c.challenge || "").split(",").indexOf(String(code)) >= 0; }
  // Day 1 (Pre), Day 3, Day 6 (Final). A check-in is open until the next one starts, the last one stays open one day longer.
  function race(g, today) {
    var gs = String(g.start || today).slice(0, 10), ds = (plan(g.days) || [[1, 3, 6]])[0], z = ds.length - 1;
    var out = { month: gs.slice(0, 7), part: 0, key: gs, before: "", start: gs, end: add(gs, ds[z]), cur: -1, prev: false, prevM: false, next: 0,
      rounds: ds.map(function (d, i) { return { from: add(gs, d - 1), to: add(gs, i < z ? ds[i + 1] - 2 : d), day: d, tag: i === 0 ? "Pre" : i === z ? "Final" : "" }; }) };
    out.rounds.forEach(function (r, i) { if (today >= r.from) out.cur = i; });
    out.over = today > out.end;
    return out;
  }
  // the challenge to show someone: the one running today, else the newest one they are in. null = none
  function raceOf(c, groups, today) {
    var on = function (g) { var x = race(g, today); return x.cur >= 0 && !x.over ? 1 : 0; };
    return !c.challenge ? null : groups.filter(function (g) { return isCh(g) && String(g.active) !== "no" && inCh(c, g.code); }).sort(function (a, b) { return on(b) - on(a) || (a.start < b.start ? 1 : -1); })[0] || null;
  }
  // which check-in day a date belongs to: every 5 -> 1, 5, 10, 15, 20, 25, 30. g = the group
  function dayOf(date, g) {
    if (isCh(g)) { var n = gap(g.start, date) + 1; return race(g, date).rounds.reduce(function (a, r) { return r.day <= n ? r.day : a; }, 1); }
    var d = +String(date).slice(8, 10), l = marks(g, String(date)).filter(function (x) { return x.day <= d; });
    return l.length ? l[l.length - 1].day : d;   // before the first day of the month (a challenge weigh-in on the 1st): that day itself
  }
  function monthBefore(m) { return iso(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1, 0)).slice(0, 7); }
  // the check-in rounds of one period: "2027-01" = that whole month, "2027-01-2" = its intake 2. Default: the one running at `today`.
  function season(group, today, period) {
    if (isCh(group)) return race(group, today);
    var gs = String(group.start || today).slice(0, 10), now = gs > today ? gs : today, p = plan(group.days);
    var m = (period || now).slice(0, 7), first = m + "-", end = iso(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)), part = p && period ? +period.slice(8) : 0;
    var l = marks(group, m).map(function (x, i, a) { return { from: first + p2(x.day), to: a[i + 1] ? first + p2(a[i + 1].day - 1) : end, day: x.day, part: x.part }; });
    if (p && (!period || part > p.length)) { part = 1; l.forEach(function (x) { if (x.from <= now) part = x.part; }); }
    var after = l.filter(function (x) { return x.part > part; })[0];
    if (part) l = l.filter(function (x) { return x.part === part; });
    var open = l.length ? l[0].from : end, start = gs > open ? gs : open;
    if (l.length) end = l[l.length - 1].to;
    // key = this period, before = the one before it, prev = was the group running then, prevM = and last month, next = first day of the next intake this month
    var out = { month: m, part: part, key: part ? m + "-" + part : m, before: part > 1 ? m + "-" + (part - 1) : monthBefore(m) + (part ? "-" + p.length : ""), start: start, end: end, rounds: [], cur: -1,
      prev: gs < (part > 1 ? open : first + "01"), prevM: gs < first + "01", next: part && after ? after.day : 0 };
    if (start > end) return out;
    l.forEach(function (x) { if (x.to >= start) out.rounds.push({ from: x.from > start ? x.from : start, to: x.to, day: x.day }); });   // a check-in is open until the next one starts
    out.rounds.forEach(function (r, i) { if (today >= r.from) out.cur = i; });
    out.over = today > end;
    return out;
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
    var members = o.clients.filter(function (c) { return (isCh(g) ? inCh(c, g.code) : String(c.group || "") === String(g.code)) && String(c.active) !== "no" && !c.wipe; });   // wipe = asked us to delete their data: out of the ranking at once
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
      f.members.forEach(function (m) { m.pctOnly = f.group.show === "pct"; m.no = ms.length + 1; ms.push(m); });
      var l = f.members.filter(function (m) { return !m.why && m.w; }), z = f.members.filter(function (m) { return !m.why && m.s; });
      var avg = function (a, k) { return a.length ? r1(a.reduce(function (t, m) { return t + m[k].pct; }, 0) / a.length) : null; };
      return { code: f.group.code, name: f.group.name, total: f.members.length, filled: f.filled, avgW: avg(l, "w"), avgS: avg(z, "s") };
    });
    groups.sort(function (a, c) { return (c.avgW === null ? -99 : c.avgW) - (a.avgW === null ? -99 : a.avgW); });
    return { groups: groups, members: ms, boards: { w: rank(ms, "w"), s: rank(ms, "s") } };
  }

  // what a phone may know about a group
  function info(g) {
    var o = { code: g.code, name: g.name, show: g.show === "pct" ? "pct" : "kg", every: num(g.every) || 5, days: cleanDays(g.days) };
    if (isCh(g)) { o.kind = "challenge"; o.start = String(g.start).slice(0, 10); }
    return o;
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
    return { group: info(g), season: full.season, total: full.members.length, filled: full.filled,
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
  return { PARTS: PARTS, isCh: isCh, inCh: inCh, raceOf: raceOf, info: info, plan: plan, cleanDays: cleanDays, monthBefore: monthBefore, dayOf: dayOf, total: total, season: season, compute: compute, view: view, all: all, allView: allView };
})();
