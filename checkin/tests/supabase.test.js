// The new server (supabase/) next to the old Google script: the same questions must get the same answers, and 200 phones at once must all be served.
// Needs Postgres 16, PostgREST and Deno: see supabase/README.md. Everything runs on this computer with made-up people, nothing touches the real app.
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert"), cp = require("child_process"), crypto = require("crypto"), http = require("http");
const DIR = path.join(__dirname, ".."), read = function (f) { return fs.readFileSync(path.join(DIR, f), "utf8"); }, webcrypto = crypto.webcrypto;
const PG = process.env.WDT_PG || "postgres://postgres@127.0.0.1:55432/postgres", POSTGREST = process.env.POSTGREST || "postgrest", DENO = process.env.DENO || "deno";
const sql = function (q) { return cp.execFileSync("psql", [PG, "-qAt", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim(); };
const JWT = "only-for-this-test-0123456789abcdef0123456789", b64 = function (o) { return Buffer.from(JSON.stringify(o)).toString("base64url"); };
const KEY = (function () { const h = b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ role: "service_role" }); return h + "." + crypto.createHmac("sha256", JWT).update(h).digest("base64url"); })();
const kids = [], env = Object.assign({}, process.env, { NO_PROXY: "127.0.0.1" });
const start = function (cmd, args, e) { const k = cp.spawn(cmd, args, { env: Object.assign({}, env, e), stdio: ["ignore", process.env.LOUD ? "inherit" : "ignore", "inherit"] }); kids.push(k); return k; };
const stop = function () { kids.forEach(function (k) { k.kill(); }); }, zz = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
const API = "http://127.0.0.1:55480/", post = function (o) { return fetch(API, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(o) }).then(function (r) { return r.json(); }); };
async function up(u) { for (let i = 0; i < 100; i++) { try { if ((await fetch(u)).status < 500) return; } catch (e) {} await zz(150); } throw new Error("did not start: " + u); }

// a pretend photo store, like Supabase Storage
const files = {}, store = http.createServer(function (q, s) {
  const c = []; q.on("data", function (d) { c.push(d); }); q.on("end", function () {
    const b = Buffer.concat(c), p = q.url.replace("/storage/v1/object/", ""), ok = function (x) { s.setHeader("content-type", "application/json"); s.end(JSON.stringify(x || {})); };
    if (q.headers.apikey !== KEY) { s.statusCode = 401; return s.end(); }
    if (p === "list/photos") { const pre = JSON.parse(b).prefix; return ok(Object.keys(files).filter(function (f) { return f.indexOf(pre) === 0; }).map(function (f) { return { name: f.slice(pre.length) }; })); }
    if (q.method === "DELETE") { JSON.parse(b).prefixes.forEach(function (f) { delete files[f]; }); return ok(); }
    const f = p.replace("photos/", ""); if (q.method === "POST") { files[f] = b; return ok(); }
    if (!files[f]) { s.statusCode = 404; return s.end(); } s.end(files[f]);
  });
});

// the old script with a pretend Google (the Sheet is a list of lists)
function google() {
  const tabs = {}, cache = {}, props = {}, mails = [], asText = function (v) { return typeof v === "string" ? v.replace(/^'/, "") : v; };
  const tab = function () { const rows = []; return { rows: rows, getLastRow: function () { let n = rows.length; while (n && rows[n - 1].every(function (v) { return v === ""; })) n--; return n; }, appendRow: function (r) { rows.push(r.map(asText)); }, deleteRow: function (n) { rows.splice(n - 1, 1); },
    getRange: function (r, c, n, w) { return { getValues: function () { return rows.slice(r - 1, r - 1 + (n || 1)).map(function (x) { return Array.from({ length: w || 1 }, function (_, i) { return x[c - 1 + i] == null ? "" : x[c - 1 + i]; }); }); },
      setValue: function (v) { rows[r - 1][c - 1] = asText(v); }, setValues: function (l) { l.forEach(function (x, i) { rows[r - 1 + i] = x.map(asText); }); }, clearContent: function () { for (let i = 0; i < n; i++) rows[r - 1 + i] = Array(w).fill(""); } }; } }; };
  const box = { console: { log: function () {} }, Date: Date,
    SpreadsheetApp: { flush: function () {}, getActive: function () { return { getSheetByName: function (n) { return tabs[n] || null; }, getOwner: function () { return { getEmail: function () { return "coach@example.test"; } }; }, getUrl: function () { return ""; } }; } },
    MailApp: { sendEmail: function (to, s, t) { mails.push(s + "\n" + t); } }, DriveApp: { getFolderById: function () { return { getId: function () { return "f"; } }; }, createFolder: function () { return { getId: function () { return "f"; } }; } },
    CacheService: { getScriptCache: function () { return { get: function (k) { return k in cache ? cache[k] : null; }, put: function (k, v) { cache[k] = String(v); }, remove: function (k) { delete cache[k]; } }; } },
    PropertiesService: { getScriptProperties: function () { return { getProperty: function (k) { return k in props ? props[k] : null; }, setProperty: function (k, v) { props[k] = String(v); } }; } },
    Utilities: { formatDate: function (d) { return new Date(+d + 8 * 36e5).toISOString().slice(0, 10); }, getUuid: function () { return webcrypto.randomUUID(); } },
    UrlFetchApp: { fetch: function (u, o) { const t = cp.execFileSync("curl", ["-sS", "--noproxy", "127.0.0.1", "-X", "POST", "-H", "Content-Type: text/plain", "--data-binary", "@-", u], { input: o.payload, encoding: "utf8", maxBuffer: 1e8 }); return { getResponseCode: function () { return 200; }, getContentText: function () { return t; } }; } },
    ContentService: { MimeType: {}, createTextOutput: function (t) { return { text: t, setMimeType: function () { return this; } }; } },
    LockService: { getScriptLock: function () { return { tryLock: function () { return true; }, waitLock: function () {}, releaseLock: function () {} }; } } };
  const code = read("apps-script.gs").replace(/const NEW_API = "[^"]*"/, 'const NEW_API = "' + API + '"') + "\n;({ TABS: TABS, doPost: doPost, copyTest: copyTest, moveNow: moveNow, moveBack: moveBack, pull: pull_, moved: moved_ })", script = new vm.Script(code);
  const run = function () { return script.runInNewContext(Object.assign({}, box)); }, T = run().TABS;
  Object.keys(T).forEach(function (n) { tabs[n] = tab(); tabs[n].rows.push(T[n].slice()); });
  return { tabs: tabs, mails: mails, props: props, cache: cache, run: run, post: function (b) { return JSON.parse(run().doPost({ postData: { contents: JSON.stringify(b) } }).text); } };
}

const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10), back = function (n) { return new Date(Date.parse(today) - n * 864e5).toISOString().slice(0, 10); };
// the same answer, apart from the things that are random or a clock, and boxes that are empty (the new server leaves those out of the coach's list)
function same(a, b, what) {
  const tidy = function (v) { if (Array.isArray(v)) return v.map(tidy); if (v && typeof v === "object") { const o = {}; Object.keys(v).sort().forEach(function (k) { if (["ts", "created", "_row", "aiDraft"].indexOf(k) < 0 && v[k] !== "" && v[k] != null) o[k] = tidy(v[k]); }); return o; } return typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v; };
  assert.deepStrictEqual(tidy(b), tidy(a), what);
}

(async function () {
  store.listen(55481, "127.0.0.1");
  sql("drop schema if exists wdt cascade"); cp.execFileSync("psql", [PG, "-q", "-v", "ON_ERROR_STOP=1", "-f", path.join(DIR, "supabase/schema.sql")], { stdio: ["ignore", "ignore", "pipe"] });
  assert.strictEqual(read("supabase/board.mjs"), read("board.js") + "export default WDTBoard;\n", "supabase/board.mjs must be exactly board.js");
  assert(!/Math\.random/.test(read("supabase/index.ts")));
  start(POSTGREST, [], { PGRST_DB_URI: PG.replace("postgres@", "authenticator@"), PGRST_DB_SCHEMAS: "public", PGRST_DB_ANON_ROLE: "anon", PGRST_JWT_SECRET: JWT, PGRST_SERVER_PORT: "55479", PGRST_SERVER_HOST: "127.0.0.1", PGRST_DB_POOL: "10", PGRST_LOG_LEVEL: "crit" });
  start(DENO, ["run", "-A", path.join(__dirname, "supabase-serve.ts")], { WDT_TEST: "1", WDT_REST_URL: "http://127.0.0.1:55479", SUPABASE_URL: "http://127.0.0.1:55481", SUPABASE_SERVICE_ROLE_KEY: KEY });
  await up("http://127.0.0.1:55479/"); await up(API);

  // ---- the public key gets nowhere
  for (const f of ["wdt_everyone", "wdt_copy", "wdt_me", "wdt_coach"]) assert((await fetch("http://127.0.0.1:55479/rpc/" + f, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })).status >= 400, f);
  const anon = await fetch("http://127.0.0.1:55479/rpc/wdt_coach", { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"p_pin":"1"}' }); assert.strictEqual(anon.status, 401); assert.strictEqual((await anon.json()).code, "42501");

  // ---- fill the old Sheet through the old script, copy it over, then ask both the same things
  const g = google(), P = "ganti-pin-ini", old = function (o) { return g.post(o); };
  const ca = old({ action: "addCoach", pin: P, data: { name: "Contoh Satu" } }).pin, cb = old({ action: "addCoach", pin: P, data: { name: "Semua coach" } }).pin;
  const g1 = old({ action: "addGroup", pin: P, data: { name: "Contoh A", start: back(70), days: "3,7,11,15|18,22,26,30" } }).code, g2 = old({ action: "addGroup", pin: ca, data: { name: "Contoh Z", start: back(70), every: 5, show: "pct" } }).code, g3 = old({ action: "addGroup", pin: P, data: { name: "Tutup", start: back(70) } }).code;
  old({ action: "editGroup", pin: P, g: g3, data: { active: "no" } });
  const keys = [];
  for (let i = 0; i < 24; i++) { const k = old({ action: "join", g: i % 3 ? g1 : g2, rid: ("r" + i).padEnd(24, "x"), data: { name: ["Nur Aina", "Budi Bin Ali", "Siti Aminah", "=Kamal", "Aina Sofea"][i % 5] + " " + i, phone: "0125550" + (100 + i), sex: i % 2 ? "m" : "f", height: 150 + i, under: "Coach Contoh", start0: i % 4 ? undefined : { weight: 95.5, month: back(200).slice(0, 7) } } }); assert(k.ok, k.error); keys.push(k.key);
    for (let d = 62; d >= 0; d -= 4 + i % 3) old({ action: "weekly", round: true, key: k.key, lang: i % 2 ? "en" : "bm", data: { date: back(d), weight: Math.round((90 - i + d * (i % 6 - 1) / 20) * 10) / 10, waist: d % 2 ? 90 + d / 10 : "", hip: d % 2 ? 100 : "", chest: d % 2 ? 95 : "", arm: d % 2 ? 30 : "", thigh: d % 2 ? 55.5 : "" } }); }
  const pc = old({ action: "addClient", pin: ca, data: { name: "Peribadi", start: back(30), height: "165", goalWeight: "60", kcal: "1500", water: "2.5", phone: "012-999 0000", goal: "Turun", note: "-5 kg \"dulu\"" } }).key;
  old({ action: "daily", key: pc, data: { date: back(2), shakes: "2", breakfast: "Roti, telur", water: 2.5, steps: 8000, workout: "yes", sleep: 7, energy: "4", hunger: "2", weight: "" } });
  old({ action: "weekly", key: pc, lang: "en", data: { date: back(1), weight: 70.5, waist: 80, wins: "Tidur awal", rating: "4", nsv: "clothes,sleep" } }); old({ action: "note", pin: ca, key: pc, date: back(1), note: "Bagus" });
  old({ action: "wipeAsk", key: keys[5], on: true }); old({ action: "editClient", pin: P, key: keys[6], data: { active: "no" } }); old({ action: "editClient", pin: P, key: keys[7], data: { goal: "Naik berat" } });

  const said = g.run().copyTest(); assert(/different: 0/.test(said), said);
  assert(!g.run().moved()); assert.strictEqual((await post({ action: "import", token: "x".repeat(64), tables: {} })).error, "token", "someone else can write everything"); assert.strictEqual((await post({ action: "pull", token: "x".repeat(64) })).error, "token"); assert.strictEqual((await post({ action: "pair", token: "y".repeat(64) })).ok, false);

  const months = [undefined, today.slice(0, 7), back(35).slice(0, 7), back(35).slice(0, 7) + "-1", back(35).slice(0, 7) + "-2", "2025-01", "rubbish"], ask = [];
  [g1, g2, g3, "NOSUCH1", ""].forEach(function (c) { ask.push({ action: "groupInfo", g: c }); months.forEach(function (m) { ask.push({ action: "groupBoard", pin: ca, g: c, month: m }); }); });
  keys.concat([pc, "NOSUCH22", "", pc.toLowerCase()]).forEach(function (k, i) { ask.push({ action: "me", key: k }); (i < 6 ? months : [undefined]).forEach(function (m) { ask.push({ action: "board", key: k, month: m }, { action: "board", key: k, month: m, all: true }); }); });
  months.forEach(function (m) { ask.push({ action: "allBoard", pin: ca, month: m }); });
  [P, ca, cb, "000000", ""].forEach(function (p) { ask.push({ action: "list", pin: p }, { action: "addCoach", pin: p, data: { name: "" } }, { action: "wipe", pin: p, key: "NOSUCH22" }, { action: "nonsense", pin: p }); });
  ask.push({ action: "weekly", round: true, key: keys[0], data: { date: "2099-01-01", weight: 70 } }, { action: "weekly", round: true, key: keys[0], data: { date: "x", weight: 70 } }, { action: "weekly", round: true, key: keys[0], data: { date: today, weight: 5 } }, { action: "daily", key: pc, data: {} }, { action: "startWeight", key: pc, data: { weight: 1 } },
    { action: "join", g: "NOSUCH1" }, { action: "join", g: g1, data: { name: "A", phone: "0123456789" } }, { action: "join", g: g1, data: { name: "Ada", phone: "12" } }, { action: "join", g: g1, data: { name: "Ada", phone: "60125550100" } }, { action: "join", g: g1, key: "NOSUCH22" }, { action: "join", g: g1, week: { weight: 1 } }, { action: "photos", key: pc }, { action: "photos", key: "NOSUCH22" }, { action: "readSteps", key: pc }, { action: "enter" }, { action: "enter", phone: "0199999999" }, { action: "enter", phone: "012-999 0000" }, { action: "meal", pin: P, key: pc, date: today, text: "nasi" },
    { action: "editGroup", pin: P, g: "NOSUCH1" }, { action: "editGroup", pin: ca, g: g1, data: { active: "no" } }, { action: "editGroup", pin: ca, g: g1, data: { name: "X", active: "no" } }, { action: "editCoach", pin: P, name: "Nobody" }, { action: "addCoach", pin: P, data: { name: "contoh satu" } }, { action: "note", pin: ca, key: "NOSUCH22", date: today }, { action: "editClient", pin: ca, key: keys[0], data: { group: g1 } });
  const calm = function () { sql("delete from wdt.hits where kind = 'pin'"); delete g.cache.pinFails; };   // or both would only say "pin"
  const compare = async function (l) { for (const q of l) { const a = old(q); let b = await post(q); same(a, b, "different answer to " + JSON.stringify(q)); } };
  await compare(ask); calm();
  // ---- change things in both, ask everything again
  const both = [{ action: "weekly", round: true, key: keys[0], lang: "bm", data: { date: today, weight: 71.25, waist: 81 } }, { action: "weekly", round: true, key: keys[0], lang: "en", data: { date: today, weight: 71 } }, { action: "startWeight", key: keys[1], data: { weight: 99, month: "2026-01" } },
    { action: "weekly", round: true, key: keys[2], data: { date: today, weight: 70, thigh: 1, thighL: 58.4, thighR: 57.7 } }, { action: "weekly", round: true, key: keys[3], data: { date: today, weight: 70, thigh: 55.5, thighL: "", thighR: "" } }, { action: "fill", pin: ca, key: keys[2], rounds: [{ date: back(4), weight: 71, thighL: 59, thighR: 58 }, { date: today, weight: 69 }] }, { action: "fill", pin: ca, key: keys[4], rounds: [{ date: today, weight: 69, thighL: 60, thighR: 999 }] }, { action: "wipeAsk", key: keys[5], on: false }, { action: "wipeAsk", key: keys[8], on: true },
    { action: "daily", key: pc, data: { date: today, shakes: 1, notes: "Letih" } }, { action: "daily", key: pc, data: { date: today, shakes: "", steps: 100 } }, { action: "weekly", key: pc, lang: "bm", data: { date: today, weight: 70, coachNote: "hack" } }, { action: "note", pin: ca, key: pc, date: today, note: "Teruskan" }, { action: "editClient", pin: ca, key: pc, data: { name: "Peribadi Dua", phone: "", coach: "Kimi", kcal: "1400", active: "yes", wipe: "x" } }, { action: "editClient", pin: ca, key: keys[9], data: { group: "" } },
    { action: "editGroup", pin: cb, g: g2, data: { name: "Contoh Baru", days: "2,6|17,21", every: 7, show: "kg" } }, { action: "editGroup", pin: cb, g: g1, data: { days: "" } }, { action: "editCoach", pin: P, name: "Semua coach", data: { active: "no" } }, { action: "wipe", pin: P, key: keys[10] }, { action: "join", g: g2, key: pc, week: { date: today, weight: 69 } },
    { action: "fill", pin: ca, key: keys[0], lang: "bm", rounds: [{ date: today, weight: 70.5 }, { date: back(4), weight: 72.1, waist: 83, hip: "" }], data: { start0: { weight: 90, month: back(200).slice(0, 7) } } }, { action: "fill", pin: ca, key: keys[1], rounds: [{ date: today, weight: 7 }] }, { action: "fill", pin: ca, key: keys[1], rounds: [{ date: back(-3), weight: 70 }] }, { action: "fill", pin: ca, key: keys[1], data: { start0: { weight: 5 } } },
    { action: "fill", pin: "000000", key: keys[1], rounds: [{ date: today, weight: 70 }] }, { action: "fill", pin: ca, key: "NOSUCH22", rounds: [] }, { action: "fill", pin: ca, g: "NOSUCH1", data: { name: "Ada", phone: "0123456789" } }, { action: "fill", pin: ca, g: g1, data: { name: "Ada", phone: "12" } }, { action: "fill", pin: ca, g: g1, data: { name: "Ada", phone: "0125550101" } }];
  for (const q of both) same(old(q), await post(q), "different answer to " + JSON.stringify(q));
  await zz(5100);   // the all-groups ranking may be 5 seconds old
  await compare(ask); calm();
  console.log(ask.length * 2 + both.length + " questions: old and new give the same answers");

  // ---- new codes and PINs, the same phone twice, the same number twice
  const join = { action: "join", g: g1, rid: "a".repeat(32), data: { name: "Budi", phone: "0111222333", sex: "m", height: 170 }, week: { date: today, weight: 80 } }, k1 = await post(join), k2 = await post(join);
  assert(/^[A-HJ-NP-Z2-9]{8}$/.test(k1.key), JSON.stringify(k1)); assert.strictEqual(k1.key, k2.key); assert.strictEqual((await post(Object.assign({}, join, { rid: "b".repeat(32) }))).error, "dup");
  assert.strictEqual(sql("select count(*) from wdt.weekly where key = '" + k1.key + "'"), "1");
  const np = await post({ action: "addCoach", pin: P, data: { name: "Baru" } }); assert(/^[1-9]\d{5}$/.test(np.pin), JSON.stringify(np)); assert((await post({ action: "list", pin: np.pin })).ok); const p2 = (await post({ action: "editCoach", pin: P, name: "Baru", data: { newPin: true } })).pin; assert.strictEqual((await post({ action: "list", pin: np.pin })).error, "pin"); assert((await post({ action: "list", pin: p2 })).ok);
  assert((await post({ action: "addGroup", pin: p2, data: { name: "G" } })).code.length === 7); assert((await post({ action: "addClient", pin: p2, data: { name: "Orang" } })).key.length === 8);
  // ---- in with the phone number: only group members, and never with photos behind it
  const way = function (p) { return post({ action: "enter", phone: p }); };
  for (const p of ["0111222333", "+60 11-122 2333", "111222333", "0060111222333"]) assert.deepStrictEqual(await way(p), { ok: true, key: k1.key }, p);
  for (const p of [undefined, "", "0", "111", "0111222334", { a: 1 }]) assert.strictEqual((await way(p)).error, "nophone", String(p));
  sql("update wdt.weekly set photo = 'x' where key = '" + k1.key + "'"); assert.strictEqual((await way("0111222333")).error, "own"); sql("update wdt.weekly set photo = null where key = '" + k1.key + "'");
  sql("update wdt.clients set active = 'no' where key = '" + k1.key + "'"); assert.strictEqual((await way("0111222333")).error, "nophone"); sql("update wdt.clients set active = 'yes' where key = '" + k1.key + "'");
  const pk = await post({ action: "addClient", pin: ca, data: { name: "Ada Coach", phone: "0198887770" } }); assert(pk.ok); assert.strictEqual((await way("0198887770")).error, "own");
  sql("delete from wdt.hits"); for (let i = 0; i < 100; i++) await way("01" + (70000000 + i)); assert.strictEqual((await way("0111222333")).error, "limit"); assert((await post({ action: "me", key: k1.key })).ok); sql("delete from wdt.hits");
  // ---- a coach puts someone in and fills in the weights; that person gets in with only the phone number, and nothing else of theirs changes
  const put = { action: "fill", pin: ca, g: g1, rid: "d".repeat(32), lang: "bm", data: { name: "Mak Cik", phone: "011-5550 9988", sex: "f", height: 155, under: "Coach Satu", start0: { weight: 80, month: today.slice(0, 7) } }, rounds: [{ date: back(5), weight: 70.4, waist: 92 }, { date: today, weight: 69.5 }] }, pa = await Promise.all([post(put), post(put)]), mk = pa[0].key;
  assert(mk && pa[1].key === mk, JSON.stringify(pa)); assert.deepStrictEqual(await way("01155509988"), { ok: true, key: mk }); assert.strictEqual((await post(Object.assign({}, put, { rid: "e".repeat(32) }))).error, "dup");
  assert((await post({ action: "fill", pin: ca, key: mk, rounds: [{ date: back(5), weight: 71 }] })).ok); const me1 = await post({ action: "me", key: mk }); assert.deepStrictEqual(me1.weekly.map(function (w) { return [String(w.date).slice(0, 10), +w.weight, +w.waist || 0]; }).sort(), [[back(5), 71, 92], [today, 69.5, 0]].sort()); assert.strictEqual(+me1.client.startWeight, 80);
  // ---- left and right thigh: the average goes to the ranking, an old number stays, and an older app that only knows one thigh takes nothing away
  const th = async function (q) { assert((await post(Object.assign({ key: mk }, q))).ok, JSON.stringify(q)); return sql("select concat_ws('/', coalesce(thigh::text, '-'), coalesce(\"thighL\"::text, '-'), coalesce(\"thighR\"::text, '-')) from wdt.weekly where key = '" + mk + "' and date = '" + back(5) + "'"); }, one = function (d) { return { action: "weekly", round: true, data: Object.assign({ date: back(5), weight: 71 }, d) }; }, co = function (d) { return { action: "fill", pin: ca, rounds: [Object.assign({ date: back(5), weight: 71 }, d)] }; };
  assert.strictEqual(await th(one({ thigh: 56 })), "56/-/-"); assert.strictEqual(await th(one({ thigh: 56, thighL: "", thighR: "" })), "56/-/-"); assert.strictEqual(await th(co({ waist: 92 })), "56/-/-", "a coach changing something else loses the old thigh");
  assert.strictEqual(await th(co({ thighL: 58.4, thighR: 57.6 })), "58.0/58.4/57.6".replace("58.0", "58")); assert.strictEqual(await th(co({ hip: 100 })), "58/58.4/57.6"); assert.strictEqual(await th(one({ thigh: 58 })), "58/58.4/57.6", "the older app takes the two sides away"); assert.strictEqual(await th(one({ thighL: 57, thighR: 56.1 })), "56.6/57/56.1"); assert.strictEqual(await th(co({ thighL: "", thighR: "", thigh: "" })), "-/-/-");
  assert.strictEqual((await post(Object.assign({}, put, { rid: "f".repeat(32), data: { name: "Lain", phone: "01155509977", sex: "m", height: 170 }, rounds: [{ date: today, weight: 70 }, { date: today, weight: 700 }] }))).error, "weight"); assert.strictEqual((await way("01155509977")).error, "nophone", "someone is added although a weight is wrong");
  // ---- photos: kept, shown, gone after a wipe
  const pic = "data:image/png;base64," + Buffer.from("made-up picture").toString("base64");
  for (const d of [back(9), back(3)]) assert((await post({ action: "weekly", key: pc, data: { date: d, weight: 72 }, photo: pic })).photo);
  const ph = await post({ action: "photos", key: pc }); assert(ph.first.img === pic && ph.last.img === pic && ph.list.length === 2); assert.strictEqual((await post({ action: "photos", key: pc, pin: "111111" })).error, "nokey");
  assert.deepStrictEqual(await post({ action: "wipe", pin: P, key: pc }), { ok: true, left: 0 }); assert.strictEqual(Object.keys(files).length, 0); assert.strictEqual(sql("select count(*) from wdt.daily"), "0");
  // ---- 40 wrong PINs: pause
  sql("delete from wdt.hits"); for (let i = 0; i < 40; i++) await post({ action: "list", pin: "99999" + i }); assert.strictEqual((await post({ action: "list", pin: P })).error, "pin"); sql("delete from wdt.hits");

  // ---- numbers and dates that can't be right are refused or left out, and nothing is made twice (tests before the launch, 29 Dec 2026)
  const own = (await post({ action: "addClient", pin: ca, data: { name: "Ujian Had", phone: "0198880001", start: back(40), end: back(-60) } })).key, sub = (await post({ action: "addClient", pin: p2, data: { name: "Klien Lain" } })).key, no = async function (q, e, what) { const r = await post(q); assert(r.ok === false && r.error !== "server" && (!e || r.error === e), (what || JSON.stringify(q)) + " -> " + JSON.stringify(r)); }, cell = function (t, c, d) { return sql("select coalesce(" + c + "::text, '') from wdt." + t + " where key = '" + own + "' and date = '" + d + "'"); };
  for (const d of [back(-1), back(-365), "2026-02-31", "1900-01-01", "esok"]) for (const a of ["daily", "weekly"]) await no({ action: a, key: own, data: { date: d, weight: 70, waist: 80 } });
  for (const w of [-70, 0, 9999, "abc", ""]) await no({ action: "weekly", key: own, data: { date: today, weight: w, waist: 80 } }, "weight");
  assert((await post({ action: "weekly", key: own, data: { date: today, weight: 70, waist: -80, hip: 9999, coachNote: "hack" } })).ok); assert.strictEqual(cell("weekly", 'waist', today) + cell("weekly", "hip", today) + cell("weekly", '"coachNote"', today), "");
  assert((await post({ action: "daily", key: own, data: { date: today, shakes: 1, water: -3, steps: 999999, sleep: 40, energy: 99, weight: -80 } })).ok); assert.strictEqual(["water", "steps", "sleep", "energy", "weight"].map(function (c) { return cell("daily", c, today); }).join(""), "");
  for (const d of [{ name: " " }, { start: today, end: back(30) }, { height: -160 }, { goalWeight: "abc" }, { goalWeight: -50 }, { kcal: -1500 }, { start: "2026-02-31" }, { phone: "60198880001" }]) await no({ action: "addClient", pin: ca, data: Object.assign({ name: "Baru", phone: "0198880002" }, d) });
  for (const d of [{ end: back(90) }, { height: 16 }, { group: "NOSUCH1" }]) await no({ action: "editClient", pin: ca, key: own, data: d });
  const twice = { action: "addClient", pin: ca, rid: "c".repeat(24), data: { name: "Dua Kali", phone: "0198880003" } }, tw = await Promise.all([post(twice), post(twice), post(twice)]); assert(tw[0].key && tw.every(function (r) { return r.key === tw[0].key; }), JSON.stringify(tw)); assert.strictEqual(sql("select count(*) from wdt.clients where name = 'Dua Kali'"), "1");
  await Promise.all([1, 2, 3, 4, 5].map(function () { return post({ action: "weekly", key: own, data: { date: today, weight: 69, waist: 80 } }); })); assert.strictEqual(sql("select count(*) from wdt.weekly where key = '" + own + "'"), "1");
  await no({ action: "note", pin: ca, key: own, date: back(20), note: "x" }, "nocheck"); await no({ action: "addGroup", pin: ca, data: { name: "contoh baru" } }, "exists");
  for (const q of [{ action: "editClient", data: { name: "Hacked" } }, { action: "note", date: today, note: "x" }, { action: "photos" }, { action: "meal", date: today, text: "x" }]) await no(Object.assign({ pin: ca, key: sub }, q), "nokey", "a coach reaches another coach's client: " + q.action);
  for (const q of [{ action: "wipe", key: own }, { action: "addCoach", data: { name: "Z" } }, { action: "editCoach", name: "Contoh Satu", data: { role: "admin" } }]) await no(Object.assign({ pin: ca }, q), "admin");
  for (const k of [undefined, "", "ABC", "' or 1=1 --", { a: 1 }]) for (const a of ["me", "board", "daily", "weekly", "photos", "wipeAsk", "startWeight"]) await no({ action: a, key: k, data: { date: today, weight: 70 } }); sql("delete from wdt.hits");
  await post({ action: "wipe", pin: P, key: own }); assert.strictEqual(sql("select (select count(*) from wdt.weekly where key = '" + own + "') + (select count(*) from wdt.daily where key = '" + own + "')"), "0"); await no({ action: "wipe", pin: P, key: own }, "nokey"); await no({ action: "weekly", key: own, data: { date: today, weight: 70 } }, "nokey");
  console.log("wrong numbers, wrong dates, double taps, other people's records: all refused");

  // ---- the move: old phones keep working, the Sheet becomes the copy, emails still go out
  sql("delete from wdt.settings where name = 'live'"); g.run().moveNow(); assert(g.run().moved()); assert.strictEqual((await post({ action: "import", token: g.props.newToken, tables: {} })).error, "live", "a second import would delete everything");
  assert(g.post({ action: "weekly", round: true, key: keys[2], data: { date: today, weight: 66.6 } }).ok); assert.strictEqual(sql("select weight from wdt.weekly where key = '" + keys[2] + "' and date = '" + today + "'"), "66.6");
  const n0 = g.mails.length; await post({ action: "wipeAsk", key: keys[3], on: true }); g.run().pull(); g.run().pull(); assert.strictEqual(g.mails.length, n0 + 1); assert(/deleted/.test(g.mails[n0]));
  const wk = g.tabs.Weekly.rows.filter(function (r) { return r[1] === keys[2] && r[2] === today; }); assert.strictEqual(wk.length, 1); assert.strictEqual(wk[0][3], 66.6);
  await post({ action: "wipe", pin: P, key: keys[3] }); g.run().pull(); assert(!g.tabs.Clients.rows.concat(g.tabs.Weekly.rows).some(function (r) { return r.indexOf(keys[3]) >= 0; }), "a deleted member is still in the Sheet");
  g.run().moveBack(); same(await post({ action: "list", pin: P }), old({ action: "list", pin: P }), "after going back the Sheet has everything");
  console.log("move, copy back to the Sheet, emails and way back: ok");

  // ---- crowds: everyone at the same second, straight at the server
  sql("truncate wdt.clients cascade; truncate wdt.joins");
  for (const n of [60, 200, 400]) {
    await zz(5100);
    sql("truncate wdt.clients cascade; truncate wdt.joins; delete from wdt.groups"); const gs = [0, 1, 2, 3].map(function (i) { return "GROUP00" + i; });
    gs.forEach(function (c) { sql("insert into wdt.groups (code, name, start, days) values ('" + c + "', '" + c + "', '" + back(100) + "', '3,7,11,15|18,22,26,30')"); });
    const time = async function (what, f) { const each = [], t = Date.now(), l = await Promise.all(Array.from({ length: n }, async function (_, i) { const s = Date.now(), r = await f(i); each.push(Date.now() - s); return r; })); each.sort(function (a, b) { return a - b; }); return { l: l, s: what + " " + ((Date.now() - t) / 1000).toFixed(1) + " s" }; };
    const j = await time("join", function (i) { return post({ action: "join", g: gs[i % 4], rid: webcrypto.randomUUID().replace(/-/g, ""), data: { name: "Ahli " + i, phone: "01255" + (10000 + i), sex: "f", height: 160 }, week: { date: today, weight: 60 + i / 10 } }); });
    const okj = j.l.filter(function (r) { return r.ok; }); assert.strictEqual(okj.length, Math.min(n, 300), JSON.stringify(j.l.find(function (r) { return !r.ok; }))); assert.strictEqual(new Set(okj.map(function (r) { return r.key; })).size, okj.length);
    if (n > 300) { sql("truncate wdt.joins"); for (let i = 0; i < n; i++) if (!j.l[i].ok) j.l[i] = await post({ action: "join", g: gs[i % 4], data: { name: "Ahli " + i, phone: "01255" + (10000 + i), sex: "f", height: 160 }, week: { date: today, weight: 60 } }); }
    sql("insert into wdt.weekly (key, date, weight) select c.key, d::date, 70 from wdt.clients c, generate_series('" + back(180) + "'::date, '" + back(1) + "'::date, '4 days') d");   // half a year of check-ins each
    const o = await time("open", function (i) { return post({ action: "me", key: j.l[i].key }); }); assert(o.l.every(function (r) { return r.ok && r.board.total === n / 4 && r.weekly.length > 40; }), n + JSON.stringify(o.l.filter(function (r) { return !r.ok; }).slice(0, 2)) + JSON.stringify(o.l.slice(0, 2)).slice(0, 1500));
    const s = await time("save", function (i) { return post({ action: "weekly", round: true, key: j.l[i].key, data: { date: today, weight: 50 + i / 10 } }); }); assert(s.l.every(function (r) { return r.ok; }), n + JSON.stringify(s.l.find(function (r) { return !r.ok; }))); assert.strictEqual(sql("select count(*) from wdt.weekly w where w.date = '" + today + "'"), String(n), 'count'); assert.strictEqual(+sql("select sum(weight) from wdt.weekly w where w.date = '" + today + "'"), (Math.round((50 * n + n * (n - 1) / 20) * 10) / 10));
    const a = await time("all groups", function (i) { return post({ action: "board", key: j.l[i].key, all: true }); }); assert(a.l.every(function (r) { return r.ok && r.all.groups.length === 4; }), n + JSON.stringify(a.l.find(function (r) { return !r.ok; })));
    console.log(n + " phones at the same second: " + [j.s, o.s, s.s, a.s].join(", ") + ". Nobody turned away");
  }
  const lists = await Promise.all(Array.from({ length: 12 }, function () { return post({ action: "list", pin: P, packed: true }); })); assert(lists.every(function (r) { return r.ok && r.clients.r.length === 400; }), "12 coaches at the same second"); console.log("12 coaches open the whole list at the same second: ok");
  assert.strictEqual(sql("select count(*) from wdt.events where kind <> 'wipe'"), "0", sql("select string_agg(text, ' | ') from wdt.events"));
  stop(); store.close(); process.exit(0);
})().catch(function (e) { console.error(e); stop(); process.exit(1); });
