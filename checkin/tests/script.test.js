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
    Utilities: { formatDate: function (d) { return new Date(+d + 8 * 36e5).toISOString().slice(0, 10); }, getUuid: function () { return webcrypto.randomUUID(); } },
    ContentService: { MimeType: {}, createTextOutput: function (t) { return { text: t, setMimeType: function () { return this; } }; } },
    LockService: { getScriptLock: function () { return { tryLock: function () { return true; }, releaseLock: function () {} }; } } };
  const script = new vm.Script(code + "\n;({ TABS: TABS, doPost: doPost, randCode: randCode_, newPin: newPin_ })"), run = function () { return script.runInNewContext(Object.assign({}, box)); };   // like Google: every request starts fresh
  const g = { tabs: tabs, now: 0, most: 0, refused: 0, busy: 0, queue: Promise.resolve(), waiting: 0, full: null, sheetFull: 0, mails: [],
    post: function (body) { return JSON.parse(run().doPost({ postData: { contents: JSON.stringify(body) } }).text); } };
  g.codes = function () { const s = run(); return { code: s.randCode, pin: s.newPin }; };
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
  assert.strictEqual(g.post(Object.assign({}, join, { rid: "b".repeat(32) })).error, "dup", "one phone number, one member");
  const way = function (p) { return g.post({ action: "enter", phone: p }); }; assert.strictEqual(way("+60 12-345 6789").key, way("12-3456789").key); assert(way("0123456789").ok); assert.strictEqual(way("0123456780").error, "nophone"); assert.strictEqual(way("").error, "nophone");

  // ---- the Sheet itself is too busy: the phone hears "busy" and nobody gets an email. A real fault still sends one email, not ten
  g.full = function () { return true; };
  for (let i = 0; i < 5; i++) { assert.strictEqual(g.post({ action: "me", key: "AAAA2222" }).error, "busy"); assert.strictEqual(g.post({ action: "weekly", round: true, key: "AAAA2222", data: { date: today, weight: 69 } }).error, "busy"); }
  assert.strictEqual(g.mails.length, 0, "an email about a busy moment"); g.full = null;
  const kept = g.tabs.Clients; delete g.tabs.Clients; for (let i = 0; i < 10; i++) assert.strictEqual(g.post({ action: "me", key: "AAAA2222" }).error, "Run setup first"); g.tabs.Clients = kept;
  assert.strictEqual(g.mails.length, 1, g.mails.length + " emails about one fault");

  // ---- member codes and coach PINs: right letters, no repeats, not from the guessable Math.random
  const c = g.codes(), made = Array.from({ length: 2000 }, function () { return c.code(8); }); assert(made.every(function (k) { return /^[A-HJ-NP-Z2-9]{8}$/.test(k); })); assert.strictEqual(new Set(made).size, 2000);
  assert.strictEqual(new Set(made.join("")).size, 31, "some letters never come up"); for (let i = 0; i < 200; i++) assert(/^[1-9]\d{5}$/.test(c.pin()));
  assert(!/Math\.random/.test(read("apps-script.gs")), "a code is made with Math.random");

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
