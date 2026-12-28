// The Google script (apps-script.gs) and the phones (lib.js) together, with a pretend Google: 30 requests at a time, one save at a time.
// Checks that a whole group can open, join and save in the same minute and nobody's number is lost or doubled. No internet, no real Sheet.
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert"), { webcrypto } = require("crypto");
const DIR = path.join(__dirname, ".."), read = function (f) { return fs.readFileSync(path.join(DIR, f), "utf8"); };
const SPEED = 40;   // pretend time runs 40 times faster
let reads = 0;

function sheet() {   // only what the script uses
  const rows = [];
  return { rows: rows, getLastRow: function () { return rows.length; }, appendRow: function (r) { rows.push(r.map(clean)); },
    getRange: function (r, c, n, w) { return {
      getValues: function () { reads++; return rows.slice(r - 1, r - 1 + (n || 1)).map(function (x) { return Array.from({ length: w || 1 }, function (_, i) { return x[c - 1 + i] == null ? "" : x[c - 1 + i]; }); }); },
      setValue: function (v) { rows[r - 1][c - 1] = clean(v); } }; } };
}
function clean(v) { return typeof v === "string" ? v.replace(/^'/, "") : v; }   // Sheets eats the leading ' that keeps text as text

function google() {
  const tabs = {}, cache = {}, code = read("apps-script.gs");
  const box = { console: { log: function () {} },
    SpreadsheetApp: { flush: function () {}, getActive: function () {
      if (g.full && g.full()) { g.sheetFull++; throw new Error("Too many simultaneous invocations: Spreadsheets"); }   // Google's second limit: too many phones reading the Sheet itself
      return { getSheetByName: function (n) { return tabs[n] || null; }, getOwner: function () { return { getEmail: function () { return "coach@example.test"; } }; }, getUrl: function () { return ""; } }; } },
    MailApp: { sendEmail: function (to, subject) { g.mails.push(subject); } },
    CacheService: { getScriptCache: function () { return { get: function (k) { return k in cache ? cache[k] : null; }, put: function (k, v) { cache[k] = String(v); }, remove: function (k) { delete cache[k]; } }; } },
    PropertiesService: { getScriptProperties: function () { return { getProperty: function () { return null; }, setProperty: function () {} }; } },
    Utilities: { formatDate: function (d) { return new Date(+d + 8 * 36e5).toISOString().slice(0, 10); } },
    ContentService: { MimeType: {}, createTextOutput: function (t) { return { text: t, setMimeType: function () { return this; } }; } },
    LockService: { getScriptLock: function () { return { tryLock: function () { return true; }, releaseLock: function () {} }; } } };
  const script = new vm.Script(code + "\n;({ TABS: TABS, doPost: doPost, draw: refreshBoards_ })"), run = function () { return script.runInNewContext(Object.assign({}, box)); };   // like Google: every request starts fresh
  const g = { tabs: tabs, box: box, draw: function () { run().draw(); }, now: 0, most: 0, refused: 0, busy: 0, queue: Promise.resolve(), waiting: 0, full: null, sheetFull: 0, mails: [],
    post: function (body) { return JSON.parse(run().doPost({ postData: { contents: JSON.stringify(body) } }).text); } };
  const T = g.T = run().TABS; Object.keys(T).forEach(function (n) { tabs[n] = sheet(); tabs[n].rows.push(T[n]); });
  g.add = function (name, o) { tabs[name].rows.push(T[name].map(function (h) { return o[h] == null ? "" : o[h]; })); };
  g.all = function (name) { return tabs[name].rows.slice(1).map(function (r) { const o = {}; T[name].forEach(function (h, i) { o[h] = r[i]; }); return o; }); };
  // one request over the internet: refused when 30 are already running; saves go one by one and give up after 10 seconds
  g.fetch = async function (body) {
    if (g.now >= 30) { g.refused++; throw new TypeError("Failed to fetch"); }
    g.now++; g.most = Math.max(g.most, g.now);
    try {
      if (["me", "board", "groupInfo"].indexOf(body.action) >= 0) { await zz(1500); return g.post(body); }
      const start = Date.now(); let free; const before = g.queue; g.queue = new Promise(function (ok) { free = ok; });
      const mine = await Promise.race([before.then(function () { return true; }), zz(10000).then(function () { return false; })]);
      if (!mine) { before.then(free); g.busy++; return { ok: false, error: "busy" }; }
      try { await zz(900); return g.post(body); } finally { free(); }
    } finally { g.now--; }
  };
  return g;
}
const zz = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms / SPEED); }); };

function phone(g, lose) {   // lib.js on one phone
  const store = {}, el = { setAttribute: function () {}, textContent: "" };
  const w = { CHECKIN_API: "https://example.test/exec", location: { search: "" }, navigator: { onLine: true }, crypto: webcrypto, URL: URL, Math: Math, Date: Date, Promise: Promise, Uint8Array: Uint8Array, Array: Array, JSON: JSON, console: console, matchMedia: function () { return { matches: false }; },
    localStorage: { getItem: function (k) { return k in store ? store[k] : null; }, setItem: function (k, v) { store[k] = String(v); }, removeItem: function (k) { delete store[k]; } },
    document: { documentElement: { lang: "ms" }, currentScript: { src: "https://example.test/lib.js" }, body: { appendChild: function () {} }, getElementById: function () { return el; }, createElement: function () { return el; }, addEventListener: function () {} },
    setTimeout: function (f, ms) { return setTimeout(f, ms / SPEED); }, clearTimeout: clearTimeout, addEventListener: function () {},
    fetch: async function (u, o) { const r = await g.fetch(JSON.parse(o.body)); if (lose && lose()) throw new TypeError("Failed to fetch"); return { json: async function () { return r; } }; } };
  w.window = w; vm.runInNewContext(read("board.js") + "\n;window.WDTBoard = WDTBoard;", w); vm.runInNewContext(read("lib.js"), w);
  w.WDT.waitText = function () { return el.textContent; };
  return w.WDT;
}
const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);

(async function () {
  // ---- one request reads each tab once, and says the same as before
  let g = google(); g.add("Groups", { code: "CONTOH1", name: "Contoh", start: "2026-12-01", every: 5, active: "yes" });
  g.add("Clients", { key: "AAAA2222", name: "Aminah", group: "CONTOH1", active: "yes" }); g.add("Weekly", { key: "AAAA2222", date: today, weight: 70 });
  reads = 0; const me = g.post({ action: "me", key: "AAAA2222" }); assert(me.ok && me.board && me.weekly.length === 1); assert(reads <= 4, "opening the app reads the Sheet " + reads + " times");
  reads = 0; assert(g.post({ action: "weekly", round: true, key: "AAAA2222", data: { date: today, weight: 69.5 } }).ok); assert(reads <= 3, "saving reads the Sheet " + reads + " times");
  assert.strictEqual(g.all("Weekly").length, 1); assert.strictEqual(g.all("Weekly")[0].weight, 69.5);

  // ---- the answer to "join" gets lost: the phone asks again and is still one person
  const join = { action: "join", g: "CONTOH1", rid: "a".repeat(32), data: { name: "Budi", phone: "0123456789", sex: "m", height: 170 }, week: { date: today, weight: 80 } };
  const k1 = g.post(join), k2 = g.post(join); assert(k1.ok && k1.key === k2.key, "asked twice, two answers"); assert.strictEqual(g.all("Clients").length, 2); assert.strictEqual(g.all("Weekly").length, 2);
  assert.strictEqual(g.post(Object.assign({}, join, { rid: "b".repeat(32) })).error, "dup", "someone else must never get a code by phone number");

  // ---- a 6-day challenge next to the groups: joining it never takes someone out of their group, and one weigh-in counts in both
  g.add("Coaches", { name: "Contoh", pin: "4321", role: "coach", active: "yes" });
  const race = g.post({ action: "addGroup", pin: "4321", data: { name: "Cabaran", kind: "challenge", start: today, show: "kg" } }), who = function (k) { return g.all("Clients").filter(function (c) { return c.key === k; })[0]; }, open = function (k) { return g.post({ action: "me", key: k }); };
  assert(race.ok); assert.strictEqual(g.all("Groups")[1].kind + g.all("Groups")[1].days, "challenge1,3,6"); assert.strictEqual(g.post({ action: "groupInfo", g: race.code }).group.kind, "challenge");
  assert(!open("AAAA2222").ch); assert(g.post({ action: "join", g: race.code, key: "AAAA2222" }).ok); assert(g.post({ action: "join", g: race.code, key: "AAAA2222" }).ok);
  assert.deepStrictEqual([who("AAAA2222").group, who("AAAA2222").challenge], ["CONTOH1", race.code]);
  const both = open("AAAA2222"); assert.strictEqual(both.board.group.code, "CONTOH1"); assert.strictEqual(both.ch.group.code, race.code); assert.deepStrictEqual(both.ch.me.done, [true, false, false]); assert.strictEqual(both.board.many, false, "the challenge counts as a group");
  assert(!/AAAA2222|phone/.test(JSON.stringify(both.ch)), "the challenge shows a private code or phone number");
  const fresh = g.post({ action: "join", g: race.code, rid: "c".repeat(32), data: { name: "Citra", phone: "0139999999", sex: "f", height: 160 }, week: { date: today, weight: 65 } }), only = open(fresh.key);
  assert.deepStrictEqual([who(fresh.key).group, who(fresh.key).challenge, only.board.group.code, only.ch], ["", race.code, race.code, null]); assert.strictEqual(only.board.total, 2);
  assert(g.post({ action: "join", g: "CONTOH1", key: fresh.key }).ok); assert.deepStrictEqual([who(fresh.key).group, who(fresh.key).challenge], ["CONTOH1", race.code], "joining a group later took them out of the challenge");
  assert.strictEqual(g.post({ action: "challenge", g: race.code, keys: [k1.key], on: true }).error, "pin", "only coaches add people"); assert.strictEqual(g.post({ action: "challenge", pin: "4321", g: "CONTOH1", keys: [k1.key], on: true }).error, "nogroup");
  assert.strictEqual(g.post({ action: "challenge", pin: "4321", g: race.code, keys: [k1.key, "AAAA2222", "NOBODY22"], on: true }).n, 1); assert.strictEqual(g.post({ action: "groupBoard", pin: "4321", g: race.code }).full.members.length, 3);
  assert.strictEqual(g.post({ action: "challenge", pin: "4321", g: race.code, keys: ["AAAA2222"], on: false }).n, 1); assert.deepStrictEqual([who("AAAA2222").group, who("AAAA2222").challenge], ["CONTOH1", ""]);
  assert.deepStrictEqual(g.post({ action: "allBoard", pin: "4321" }).all.groups.map(function (x) { return x.code; }), ["CONTOH1"], "the challenge is counted in all groups together");
  assert.strictEqual(g.post({ action: "editClient", pin: "4321", key: k1.key, data: { group: "" } }).ok, true); assert.strictEqual(open(k1.key).board.group.code, race.code, "out of the group, still in the challenge");

  // ---- the timer draws the tabs for coaches: one per group, one for the challenge, and nobody counted twice in "Semua Group"
  const book = function (at) { return { getSheetByName: function (n) { return at[n] || null; }, getSheets: function () { return Object.keys(at).map(function (n) { return at[n]; }); }, deleteSheet: function () {}, insertSheet: function (n) { const none = function () { return this; }; return at[n] = { rows: [], getName: function () { return n; }, clear: none, setColumnWidth: none, setFrozenRows: none, getRange: function () { const sh = this; return { setValues: function (v) { sh.rows = v; }, setNumberFormat: none, setFontWeight: none }; } }; } }; };
  const was = g.box.SpreadsheetApp, mine = {}, theirs = {}, main = book(mine); g.box.SpreadsheetApp = { getActive: function () { return { getSheetByName: function (n) { return mine[n] || g.tabs[n] || null; }, insertSheet: main.insertSheet }; }, openById: function () { return book(theirs); } };
  g.box.PropertiesService = { getScriptProperties: function () { return { getProperty: function (k) { return k === "coachBook" ? "BOOK" : null; }, setProperty: function () {} }; } }; g.box.DriveApp = { Access: { PRIVATE: "p" }, getFileById: function () { return { isTrashed: function () { return false; }, getSharingAccess: function () { return "link"; } }; } };
  g.draw(); g.box.SpreadsheetApp = was;
  assert.deepStrictEqual(Object.keys(theirs), ["Semua Group", "Contoh", "Cabaran", "Semua check-in"]);
  const names = function (rows) { return rows.map(function (r) { return r[1]; }).filter(function (n) { return n === "Citra"; }).length; };
  assert.strictEqual(names(theirs.Cabaran.rows), 1); assert.strictEqual(names(theirs["Semua Group"].rows), 2, "once this month, once last month"); assert(!/60139999999/.test(JSON.stringify(theirs)), "a phone number in the open coach Sheet");
  assert.strictEqual(theirs["Semua check-in"].rows.filter(function (r) { return r[2] === "Citra"; }).length, 1);

  // ---- the Sheet itself is too busy: the phone hears "busy" and nobody gets an email. A real fault still sends one email, not ten
  g.full = function () { return true; };
  for (let i = 0; i < 5; i++) { assert.strictEqual(g.post({ action: "me", key: "AAAA2222" }).error, "busy"); assert.strictEqual(g.post({ action: "weekly", round: true, key: "AAAA2222", data: { date: today, weight: 69 } }).error, "busy"); }
  assert.strictEqual(g.mails.length, 0, "an email about a busy moment"); g.full = null;
  const kept = g.tabs.Clients; delete g.tabs.Clients; for (let i = 0; i < 10; i++) assert.strictEqual(g.post({ action: "me", key: "AAAA2222" }).error, "Run setup first"); g.tabs.Clients = kept;
  assert.strictEqual(g.mails.length, 1, g.mails.length + " emails about one fault");

  // ---- crowds
  for (const n of [50, 120]) {
    g = google(); g.add("Groups", { code: "CONTOH1", name: "Contoh", start: "2026-12-01", every: 5, active: "yes" });
    for (let i = 0; i < n; i++) g.add("Clients", { key: "MEMB" + (1000 + i), name: "Ahli " + i, group: "CONTOH1", active: "yes" });
    g.full = function () { return g.now > 10 && Math.random() < .1; };
    const all = Array.from({ length: n }, function () { return phone(g); }), secs = function (t) { return Math.round((Date.now() - t) * SPEED / 1000); };
    let t = Date.now(); const opened = await Promise.all(all.map(function (W, i) { return W.api({ action: "me", key: "MEMB" + (1000 + i) }).catch(function () { return {}; }); })), a = secs(t);
    assert.strictEqual(opened.filter(function (r) { return r.ok; }).length, n, "not everyone could open the app");
    assert(all.every(function (W) { return W.waitText() === ""; }), "the waiting line stays on the screen");
    // everyone saves at the same moment; what is still waiting is sent again every 20 to 40 seconds, like the app does
    t = Date.now(); let slow = 0;
    await Promise.all(all.map(async function (W, i) { W.enqueue({ action: "weekly", round: true, key: "MEMB" + (1000 + i), data: { date: today, weight: 60 + i / 10 } }); let left = await W.flush(), k = 0; if (left) slow++; while (left && k++ < 20) { await zz(20000 + Math.random() * 20000); left = await W.flush(); } assert.strictEqual(left, 0); }));
    const w = g.all("Weekly"); assert.strictEqual(w.length, n, w.length + " numbers saved, not " + n); assert.strictEqual(new Set(w.map(function (x) { return x.key; })).size, n);
    console.log(n + " phones at once: all open in " + a + " s, all saved in " + secs(t) + " s (" + g.refused + " turned away, " + g.sheetFull + " times the Sheet was full, " + g.busy + " told to wait, " + slow + " saw \"saved on your phone\")");
  }
  // ---- 50 join together, and one in five answers gets lost on the way
  g = google(); g.add("Groups", { code: "CONTOH1", name: "Contoh", start: "2026-12-01", every: 5, active: "yes" });
  g.full = function () { return g.now > 10 && Math.random() < .1; };
  const got = await Promise.all(Array.from({ length: 50 }, function (_, i) { let k = 0; const W = phone(g, function () { return k++ === 0 && i % 5 === 0; }), body = { action: "join", g: "CONTOH1", rid: W.newId(), data: { name: "Ahli " + i, phone: "01255500" + (10 + i), sex: "f", height: 160 }, week: { date: today, weight: 70 } };
    return (async function () { for (let n = 0; n < 4; n++) { const r = await W.api(body).catch(function () { return {}; }); if (r.ok) return r.key; assert(!r.error || r.error === "busy", "joining stopped: " + r.error); } })(); }));
  assert.strictEqual(new Set(got.filter(Boolean)).size, 50, "not all 50 could join"); assert.strictEqual(g.all("Clients").length, 50); assert.strictEqual(g.all("Weekly").length, 50); assert.strictEqual(g.mails.length, 0);
  console.log("50 join at once: ok");
})().catch(function (e) { console.error(e); process.exit(1); });
