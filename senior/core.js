/* Senior Eat Clean Challenge: the rules and the ranking. The page uses it AND it is pasted as-is inside apps-script.gs (keep both the same, senior/test.js checks).
   Batches start on 2, 4 and 6 January 2027 (Kimi, 29 Dec). Every batch has its own 3 weigh-ins: Pre on Day 1, then Day 3, then Final on Day 6. Each one stays open the day after too.
   Places go by % lost from Pre to the newest weight. A person's batch is 1, 2 or 3: its place in the list of start dates. */
var Senior = (function () {
  var STAGES = [{ k: "pre", day: 1, last: 2 }, { k: "d3", day: 3, last: 4 }, { k: "fin", day: 6, last: 7 }], END = 7, MAX = 200;
  function utc(s) { var p = String(s).slice(0, 10).split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function dayNo(start, today) { return Math.round((utc(today) - utc(start)) / 864e5) + 1; }   // 1 = the day of Pre, 0 or less = not started
  function num(v) { var n = parseFloat(String(v === null || v === undefined ? "" : v).replace(",", ".")); return isNaN(n) ? null : n; }
  function r1(v) { return Math.round(v * 10) / 10; }
  function kg(v) { var n = num(v); return n !== null && n >= 25 && n <= 300 ? r1(n) : null; }
  function phone(v) { var d = String(v || "").replace(/\D/g, ""); return d.charAt(0) === "0" ? "6" + d : d.charAt(0) === "1" ? "60" + d : d; }   // 012-345 6789 -> 60123456789
  // the private 6-number code that brings a member back in on another phone. It comes from their secret id, so it never changes and needs no column in the Sheet.
  function code(p) { return String(100000 + parseInt(String(p.id).slice(0, 8), 16) % 900000); }
  function open(day) { var s = STAGES.filter(function (x) { return day >= x.day && day <= x.last; })[0]; return s ? s.k : ""; }
  // the weight this person should fill in now. No Pre = Pre first, because nothing can be counted without it.
  function todo(p, day) { if (day < 1 || day > END) return ""; if (!num(p.pre)) return "pre"; var k = open(day); return k && !num(p[k]) ? k : ""; }
  // a member can correct a weight while that weigh-in is open. After that only a coach can.
  function may(p, k, day) { return !!k && (k === todo(p, day) || (k === open(day) && !!num(p.pre))); }
  function result(p) {
    var a = num(p.pre), at = num(p.fin) ? "fin" : num(p.d3) ? "d3" : "", b = at ? num(p[at]) : null;
    return a && b ? { from: a, to: b, at: at, kg: r1(b - a), pct: r1((a - b) / a * 100) } : null;
  }
  // short real names: first name, or two words for names like "Siti Aminah". Same name twice = add an initial.
  var PRE = /^(nur|nurul|noor|nor|siti|muhammad|muhamad|mohamad|mohammad|mohd|muhd|ahmad|abdul|wan|nik|tengku|kak|abang|puan|encik|sharifah|syed|haji|hajah|hj|hjh)$/i;
  function short(list) {
    var used = {}, l = list.map(function (p) {
      var w = String(p.name || "").replace(/\(.*?\)/g, " ").trim().split(/\s+/), n = PRE.test(w[0]) && w[1] ? 2 : 1, s = w.slice(0, n).join(" ").slice(0, 18);
      used[s.toLowerCase()] = (used[s.toLowerCase()] || 0) + 1;
      return { s: s, r: w.slice(n).filter(function (x) { return !/^(bin|binti|bt|b\.?|a\/l|a\/p)$/i.test(x); })[0] };
    }), out = {};
    list.forEach(function (p, i) { out[p.id] = l[i].s + (used[l[i].s.toLowerCase()] > 1 && l[i].r ? " " + l[i].r.charAt(0).toUpperCase() + "." : ""); });
    return out;
  }
  // people whose weight went down, best % first. Same % = same place.
  function rank(people) {
    var pos = 0, prev = null;
    return people.map(function (p, i) { return { p: p, r: result(p), i: i }; }).filter(function (x) { return x.r && x.r.pct > 0; })
      .sort(function (a, b) { return b.r.pct - a.r.pct || a.r.kg - b.r.kg || a.i - b.i; })
      .map(function (x, i) { if (x.r.pct !== prev) { pos = i + 1; prev = x.r.pct; } return { id: x.p.id, pos: pos, from: x.r.from, to: x.r.to, at: x.r.at, kg: x.r.kg, pct: x.r.pct }; });
  }

  // the ranking of one batch (0 = everyone), with its own places
  function only(board, b) {
    var pos = 0, prev = null;
    return board.filter(function (x) { return !b || x.batch === b; }).map(function (x, i) { var o = {}; Object.keys(x).forEach(function (k) { o[k] = x[k]; }); if (x.pct !== prev) { pos = i + 1; prev = x.pct; } o.pos = pos; return o; });
  }

  // One request. db = { title, starts, code, coach, people }. Answers { res, save } where save = the person to write in the Sheet.
  function route(db, r, today, newId) {
    var no = function (e) { return { res: { ok: false, error: e } }; };
    if (!db.code || String(r.g || "").toUpperCase() !== db.code) return no("nolink");
    var boss = !!r.c && !!db.coach && String(r.c) === db.coach, all = db.people, on = all.filter(function (p) { return !p.off; });
    var bat = function (v) { var n = parseInt(v, 10); return db.starts[n - 1] ? n : 0; }, day = function (b) { return dayNo(db.starts[b - 1], today); };
    all.forEach(function (p) { p.batch = bat(p.batch) || 1; });
    var by = function (id) { return id ? all.filter(function (p) { return p.id === id; })[0] : null; }, me = by(r.k);
    var show = function (id, save) {
      var names = short(on), who = by(id), board = rank(on).map(function (x) { var o = { name: names[x.id], batch: by(x.id).batch, pos: x.pos, from: x.from, to: x.to, at: x.at, kg: x.kg, pct: x.pct }; if (x.id === id) o.me = true; if (boss) o.id = x.id; return o; });
      var batches = db.starts.map(function (d, i) {
        var l = on.filter(function (p) { return p.batch === i + 1; }), done = {}; STAGES.forEach(function (s) { done[s.k] = l.filter(function (p) { return num(p[s.k]); }).length; });
        return { b: i + 1, start: d, day: day(i + 1), total: l.length, done: done };
      });
      var res = { ok: true, title: db.title, batches: batches, total: on.length, board: board };
      if (who && !who.off) res.me = { id: who.id, code: code(who), name: who.name, batch: who.batch, pre: who.pre, d3: who.d3, fin: who.fin };
      if (boss) { res.boss = true; res.people = all; }
      return { res: res, save: save || null };
    };
    var a = r.action, d = r.data || {}, w;
    if (a === "view") return show(r.k);
    if (a === "find") {   // is this number already in? Never who: anyone can know a phone number
      var ph = phone(r.phone); if (ph.length < 10) return no("phone");
      return { res: { ok: true, known: on.some(function (p) { return p.phone === ph; }) } };
    }
    if (a === "enter") {   // a member on another phone: their number and their code. Two people can share one number.
      var tl = phone(r.phone), who = on.filter(function (p) { return tl && p.phone === tl && code(p) === String(r.code || "").replace(/\D/g, ""); })[0];
      return who ? show(who.id) : no("code");
    }
    if (a === "join") {
      var name = String(d.name || "").replace(/\s+/g, " ").trim().slice(0, 60), tel = phone(d.phone);
      if (name.length < 2) return no("name");
      if (tel.length < 10 && !(boss && !d.phone)) return no("phone");
      if (!String(d.coach || "").trim()) return no("coach");
      var same = all.filter(function (p) { return p.phone === tel && p.name.toLowerCase() === name.toLowerCase(); })[0];
      var rid = /^[a-f0-9]{20}$/.test(String(r.rid || "")) ? String(r.rid) : "", again = by(rid);
      if (again && !again.off) return show(boss ? r.k : again.id);   // the same phone asks twice (slow internet): no second row
      if (same) return no(same.off ? "off" : "dup");   // already in: only their code opens it
      var b = db.starts.length === 1 ? 1 : bat(d.batch); if (!b) return no("batch");
      if (day(b) > END && !boss) return no("over");
      if (on.length >= MAX) return no("full");
      var p = { id: rid && !again ? rid : newId(), name: name, batch: b, coach: String(d.coach).trim().slice(0, 40), phone: tel, pre: "", d3: "", fin: "", off: "" };
      if (d.pre !== undefined && d.pre !== "") { w = kg(d.pre); if (w === null) return no("weight"); if (day(b) < 1 && !boss) return no("closed"); p.pre = w; }
      if (boss) for (var i = 1; i < 3; i++) { var k = STAGES[i].k; if (d[k]) { w = kg(d[k]); if (w === null) return no("weight"); p[k] = w; } }
      all.push(p); on.push(p);
      return show(boss ? r.k : p.id, p);
    }
    if (a === "save") {
      if (!me || me.off) return no("nome");
      if (!may(me, r.stage, day(me.batch))) return no("closed");
      w = kg(r.weight); if (w === null) return no("weight");
      me[r.stage] = w; return show(me.id, me);
    }
    if (a === "edit") {   // coaches only
      if (!boss) return no("coachonly");
      var t = by(r.id); if (!t) return no("nome");
      var next = {}, bad = "";
      STAGES.forEach(function (s) { if (d[s.k] !== undefined) { next[s.k] = d[s.k] === "" ? "" : kg(d[s.k]); if (next[s.k] === null) bad = "weight"; } });
      if (d.name !== undefined) { next.name = String(d.name).replace(/\s+/g, " ").trim().slice(0, 60); if (next.name.length < 2) bad = "name"; }
      if (d.coach !== undefined) next.coach = String(d.coach).trim().slice(0, 40);
      if (d.phone !== undefined) { next.phone = phone(d.phone); if (next.phone && next.phone.length < 10) bad = "phone"; }
      if (d.batch !== undefined) { next.batch = bat(d.batch); if (!next.batch) bad = "batch"; }
      if (d.off !== undefined) next.off = d.off ? "ya" : "";
      if (bad) return no(bad);
      Object.keys(next).forEach(function (k) { t[k] = next[k]; });
      on = all.filter(function (x) { return !x.off; });
      return show(r.k, t);
    }
    return no("action");
  }
  return { STAGES: STAGES, END: END, dayNo: dayNo, open: open, todo: todo, may: may, result: result, rank: rank, only: only, short: short, num: num, kg: kg, phone: phone, code: code, route: route };
})();
if (typeof module !== "undefined") module.exports = Senior;
