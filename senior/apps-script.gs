/**
 * Senior Eat Clean Challenge: the backend of senior/ (its own Google Sheet + this script). It is NOT part of the check-in app and never touches its Sheet.
 *
 * SETUP (once): new Google Sheet > Extensions > Apps Script > paste ALL of this > Save > run "setup" and allow it.
 * Then Deploy > New deployment > Web app > Execute as: Me, Who has access: Anyone. Put the /exec address in senior/config.js.
 * "setup" makes two tabs:
 *   Ahli     one row per person: name, coach, batch (1, 2 or 3), phone, the 3 weights, kg and % lost. A weight can also be corrected here.
 *   Tetapan  the name of the challenge, the first day of each batch with commas between them (Day 3 and Final are 2 and 5 days later), and the two links (members, coaches). Never put those codes in the website: this repository is public.
 */
const SITE = "https://kimidullz.github.io/FITNESS-QUIZ/senior/";
const FIRST = { title: "Senior Eat Clean Challenge", starts: "2027-01-02, 2027-01-04, 2027-01-06" };
const HEAD = ["Nama", "Coach", "Batch", "Telefon", "Pre", "Day 3", "Final", "Turun (kg)", "Turun (%)", "Keluar", "Masuk pada", "Dikemas kini", "id"];
const COLS = { name: 0, coach: 1, batch: 2, phone: 3, pre: 4, d3: 5, fin: 6, off: 9, id: 12 };

function setup() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName("Ahli"), st = ss.getSheetByName("Tetapan");
  if (!sh) sh = ss.insertSheet("Ahli", 0);
  sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight("bold");
  sh.setFrozenRows(1); sh.showColumns(1, HEAD.length); sh.hideColumns(HEAD.length);
  if (!st) {   // run again = the links stay the same
    st = ss.insertSheet("Tetapan", 1);
    const g = code_(7), c = code_(14);
    st.getRange(1, 1, 6, 2).setValues([["Nama cabaran", FIRST.title], ["Tarikh Day 1 setiap batch", "'" + FIRST.starts], ["Kod ahli", g], ["Kod coach", c], ["Link ahli", SITE + "?g=" + g], ["Link coach (untuk coach sahaja)", SITE + "?g=" + g + "&c=" + c]]);
    st.getRange(1, 1, 6, 1).setFontWeight("bold"); st.setColumnWidth(1, 230); st.setColumnWidth(2, 620);
  }
  const s1 = ss.getSheetByName("Sheet1");
  if (s1 && s1.getLastRow() === 0) ss.deleteSheet(s1);
  CacheService.getScriptCache().remove("db2");
}

function code_(n) { const L = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; let s = ""; while (s.length < n) { const h = Utilities.getUuid().replace(/-/g, ""); for (let i = 0; i + 1 < 24 && s.length < n; i += 2) { const v = parseInt(h.substr(i, 2), 16); if (v < 248) s += L.charAt(v % 31); } } return s; }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function dates_(v) {   // "2027-01-02, 2027-01-04" -> the first day of batch 1, batch 2 ...
  const l = v instanceof Date ? [Utilities.formatDate(v, "Asia/Kuala_Lumpur", "yyyy-MM-dd")] : String(v).match(/\d{4}-\d{2}-\d{2}/g);
  if (!l) throw new Error("Tetapan: no start dates"); return l;
}
function text_(v) { return "'" + String(v === null || v === undefined ? "" : v); }   // the leading ' keeps it text: no formulas, no lost zeros

function doGet() { return out_({ ok: true, app: "senior-challenge" }); }
function doPost(e) {
  let r; try { r = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: "bad request" }); }
  const read = ["view", "find", "enter"].indexOf(r.action) >= 0, lock = LockService.getScriptLock();
  if (!read && !lock.tryLock(10000)) return out_({ ok: false, error: "busy" });
  try {
    // 10 wrong codes for one phone number = wait 10 minutes. Nobody can try them all
    const cache = CacheService.getScriptCache(), tk = r.action === "enter" ? "try-" + Senior.phone(r.phone).slice(0, 20) : "", tries = tk ? Number(cache.get(tk) || 0) : 0;
    if (tries >= 10) return out_({ ok: false, error: "wait" });
    const db = load_(!read), a = Senior.route(db, r, Utilities.formatDate(new Date(), "Asia/Kuala_Lumpur", "yyyy-MM-dd"), function () { return Utilities.getUuid().replace(/-/g, "").slice(0, 20); });
    if (tk && a.res.error === "code") cache.put(tk, String(tries + 1), 600);
    if (a.save) { write_(db, a.save); SpreadsheetApp.flush(); keep_(db); }   // only say "saved" when it really is in the Sheet
    return out_(a.res);
  } catch (err) {
    console.error(r.action + ": " + (err && err.stack || err));
    return out_({ ok: false, error: /too many (simultaneous|times)/i.test(String(err)) ? "busy" : "server" });
  } finally { if (!read) lock.releaseLock(); }
}

// everyone in one read. Kept for 15 seconds, so a whole group opening the link together reads the Sheet once or twice, not fifty times
function load_(fresh) {
  if (!fresh) { const c = CacheService.getScriptCache().get("db2"); if (c) return JSON.parse(c); }
  const ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName("Ahli"), t = ss.getSheetByName("Tetapan").getRange(1, 2, 4, 1).getValues(), n = sh.getLastRow() - 1;
  const people = (n > 0 ? sh.getRange(2, 1, n, HEAD.length).getValues() : []).map(function (v, i) {
    const p = { row: i + 2 }; Object.keys(COLS).forEach(function (k) { const x = v[COLS[k]]; p[k] = k === "pre" || k === "d3" || k === "fin" ? (Senior.kg(x) || "") : String(x).trim(); }); return p;
  }).filter(function (p) { return p.id && p.name; });
  const db = { title: String(t[0][0]), starts: dates_(t[1][0]), code: String(t[2][0]).trim(), coach: String(t[3][0]).trim(), people: people };
  if (!fresh) keep_(db);
  return db;
}
function keep_(db) { try { CacheService.getScriptCache().put("db2", JSON.stringify(db), 15); } catch (err) { console.log("cache: " + err); } }
function write_(db, p) {
  const sh = SpreadsheetApp.getActive().getSheetByName("Ahli"), now = Utilities.formatDate(new Date(), "Asia/Kuala_Lumpur", "yyyy-MM-dd HH:mm"), x = Senior.result(p), isNew = !p.row;
  if (isNew) p.row = sh.getLastRow() + 1;
  sh.getRange(p.row, 1, 1, 10).setValues([[text_(p.name), text_(p.coach), p.batch, text_(p.phone), p.pre, p.d3, p.fin, x ? x.kg : "", x ? x.pct : "", p.off]]);
  if (isNew) sh.getRange(p.row, 11, 1, 3).setValues([[text_(now), text_(now), text_(p.id)]]); else sh.getRange(p.row, 12).setValue(text_(now));
}

// ---------- the rules, the same text as senior/core.js ----------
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
