// Senior Eat Clean Challenge: the rules, the Google script with a pretend Sheet, then every screen in BM and English on two phone sizes.
// Run: cd checkin/tests && npm ci && cd ../../senior && node test.js      Nothing here reaches the real Sheet. One phone size only: node test.js 390. Pictures land in checkin/tests/shots/.
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert"), http = require("http"), M = path.join(__dirname, "../checkin/tests/node_modules");
const { chromium } = require(path.join(M, "playwright")), AXE = fs.readFileSync(path.join(M, "axe-core/axe.min.js"), "utf8"), SHOTS = path.join(__dirname, "../checkin/tests/shots");
const read = function (f) { return fs.readFileSync(path.join(__dirname, f), "utf8"); }, S = require("./core.js");

// ---------- 1. the script and a pretend Sheet ----------
assert(read("apps-script.gs").endsWith(read("core.js")), "core.js and the copy in apps-script.gs are different");
let TODAY = "2026-12-31";
function google() {
  const tabs = {}, cache = {}, g = { tabs: tabs, reads: 0 }; let n = 0;
  const sheet = function () {
    const rows = [], cell = function (v) { return typeof v === "string" ? v.replace(/^'/, "") : v; };
    return { rows: rows, getLastRow: function () { return rows.length; }, setFrozenRows() {}, hideColumns() {}, showColumns() {}, setColumnWidth() {},
      getRange: function (r, c, h, w) { return {
        getValues: function () { g.reads++; return Array.from({ length: h }, function (_, i) { return Array.from({ length: w }, function (_, j) { const x = (rows[r - 1 + i] || [])[c - 1 + j]; return x === undefined ? "" : x; }); }); },
        setValues: function (v) { v.forEach(function (l, i) { const row = rows[r - 1 + i] = rows[r - 1 + i] || []; l.forEach(function (x, j) { assert(!/^=/.test(String(x)), "a formula went into the Sheet"); row[c - 1 + j] = cell(x); }); }); return this; }, setValue: function (v) { return this.setValues([[v]]); }, setFontWeight: function () { return this; } }; } };
  };
  const box = { console: console, SpreadsheetApp: { flush() {}, getActive: function () { return { getSheetByName: function (x) { return tabs[x] || null; }, insertSheet: function (x) { return tabs[x] = sheet(); }, deleteSheet() {} }; } },
    CacheService: { getScriptCache: function () { return { get: function (k) { return cache[k] || null; }, put: function (k, v) { cache[k] = v; }, remove: function (k) { delete cache[k]; } }; } },
    LockService: { getScriptLock: function () { return { tryLock: function () { return !g.locked; }, releaseLock() {} }; } },
    ContentService: { MimeType: {}, createTextOutput: function (x) { return { text: x, setMimeType: function () { return this; } }; } },
    Utilities: { formatDate: function (d, z, f) { return TODAY + (f.length > 10 ? " 07:00" : ""); }, getUuid: function () { return require("crypto").randomUUID(); } } };
  const code = new vm.Script(read("apps-script.gs") + "\n;({ doPost: doPost, setup: setup })"), run = function () { return code.runInNewContext(Object.assign({}, box)); };
  g.setup = function () { run().setup(); }; g.fresh = function () { delete cache.db; };
  g.post = function (b) { return JSON.parse(run().doPost({ postData: { contents: JSON.stringify(b) } }).text); };
  return g;
}
(function () {
  const g = google(); g.setup(); const s = g.tabs.Tetapan.rows, G = s[2][1], C = s[3][1]; g.setup(); assert.equal(g.tabs.Tetapan.rows[2][1], G, "running setup again changed the link");
  assert(/^[A-Z2-9]{7}$/.test(G) && /^[A-Z2-9]{14}$/.test(C)); assert(s[5][1].endsWith("?g=" + G + "&c=" + C));
  const q = function (o) { return g.post(Object.assign({ g: G }, o)); }, join = function (n, p, w, x) { return q(Object.assign({ action: "join", data: { name: n, phone: p, coach: "Lina Contoh", batch: 1, pre: w } }, x)); };
  assert.equal(g.post({ action: "view", g: "WRONG" }).error, "nolink");
  assert.equal(join("Aminah Contoh", "012-888 7776", 80).error, "closed", "a Pre weight before Day 1");
  const a = join("Aminah Contoh", "012-888 7776"); assert(a.ok && a.me.id && a.batches[0].day === -1 && a.me.batch === 1);
  assert.equal(join("aminah  contoh", "+60128887776").error, "dup", "a name and a phone number open someone's page");
  const rid = "0123456789abcdef0123", r1 = join("Zaharah Contoh", "0128887770", undefined, { rid: rid }), r2 = join("Zaharah Contoh", "0128887770", undefined, { rid: rid }); assert.equal(r1.me.id, rid); assert.equal(r2.me.id, rid, "asking twice is refused"); assert.equal(r2.total, 2, "asking twice made a second person"); g.tabs.Ahli.rows.pop(); g.fresh(); assert.equal(g.tabs.Ahli.rows.length, 2); assert.equal(g.tabs.Ahli.rows[1][3], "60128887776");
  const b = join("=Osman Contoh", "0128887776"); assert.notEqual(b.me.id, a.me.id); 
  const f = q({ action: "find", phone: "0128887776" }); assert.deepEqual(Object.keys(f).sort(), ["known", "ok"], "a phone number shows who it is"); assert(f.known); assert.equal(q({ action: "find", phone: "0129990000" }).known, false);
  assert(/^\d{6}$/.test(a.me.code) && a.me.code !== b.me.code); const enter = function (p, c) { return q({ action: "enter", phone: p, code: c }); };
  assert.equal(enter("012-888 7776", a.me.code).me.id, a.me.id); assert.equal(enter("0128887776", b.me.code.replace(/^(...)/, "$1 ")).me.id, b.me.id, "two people on one phone"); assert.equal(enter("0129990000", a.me.code).error, "code"); assert.equal(enter("", a.me.code).error, "code");
  for (let i = 0; i < 10; i++) assert.equal(enter("0128887776", "000000").error, "code"); assert.equal(enter("0128887776", a.me.code).error, "wait", "codes can be guessed without end"); assert.equal(enter("0129990000", "000000").error, "code", "one number stops everyone");
  assert.deepEqual(a.batches.map(function (x) { return x.start; }), ["2027-01-02", "2027-01-04", "2027-01-06"]);
  assert.equal(q({ action: "join", data: { name: "Tiada Batch", phone: "0128887775", coach: "Lina" } }).error, "batch"); assert.equal(q({ action: "join", data: { name: "Tiada Batch", phone: "0128887775", coach: "Lina", batch: 4 } }).error, "batch"); assert.equal(join("X", "0128887776").error, "name"); assert.equal(join("Ali", "12").error, "phone");
  TODAY = "2027-01-02"; const save = function (id, st, w) { return q({ action: "save", k: id, stage: st, weight: w }); };
  assert.equal(save(a.me.id, "d3", 79).error, "closed"); assert.equal(save(a.me.id, "pre", 8).error, "weight"); assert(save(a.me.id, "pre", "80,4").ok); assert(save(a.me.id, "pre", 80).ok, "no correction on the same day");
  assert.equal(save("nobody", "pre", 80).error, "nome"); assert.equal(q({ action: "view" }).board.length, 0);
  TODAY = "2027-01-04"; g.fresh(); assert.equal(save(a.me.id, "pre", 90).error, "closed", "Pre can be made bigger later"); assert.equal(save(b.me.id, "d3", 89).error, "closed", "Day 3 without Pre"); assert(save(b.me.id, "pre", 100).ok);
  save(a.me.id, "d3", 78.4); const r = save(b.me.id, "d3", 98); assert.deepEqual(r.board.map(function (x) { return [x.pos, x.kg, x.pct, !!x.me]; }), [[1, -1.6, 2, false], [1, -2, 2, true]].sort(function (x, y) { return x[1] - y[1]; }), "same % is not the same place");
  assert.equal(g.tabs.Ahli.rows[1][7], -1.6); assert.equal(g.tabs.Ahli.rows[1][8], 2);
  const open = JSON.stringify(q({ action: "view" })); assert(!/60128887776/.test(open) && !open.includes(a.me.id) && !open.includes(a.me.code) && !open.includes(C), "a member's phone sees numbers or codes of others");
  ["edit"].forEach(function (x) { assert.equal(q({ action: x, id: a.me.id, data: { pre: 99 } }).error, "coachonly"); assert.equal(q({ action: x, c: "WRONG", id: a.me.id, data: { off: true } }).error, "coachonly"); });
  const v = q({ action: "view", c: C }); assert(v.boss && v.people.length === 2 && v.people[0].phone);
  assert(q({ action: "edit", c: C, id: b.me.id, data: { off: true } }).ok); assert.equal(q({ action: "view" }).total, 1); assert.equal(q({ action: "view", k: b.me.id }).me, undefined); assert.equal(join("=Osman Contoh", "0128887776").error, "off");
  assert(q({ action: "edit", c: C, id: b.me.id, data: { off: false, d3: "" } }).ok); assert.equal(q({ action: "view" }).board.length, 1);
  assert.equal(q({ action: "join", c: C, data: { name: "Tanpa Telefon", coach: "Lina", phone: "", batch: 1, pre: 70, d3: 69 } }).total, 3); assert.equal(g.tabs.Ahli.rows.length, 4);
  assert.equal(join("Tanpa Nombor", "").error, "phone");
  TODAY = "2027-01-06"; assert.equal(save(a.me.id, "fin", 77.6).error, "closed", "Final opens before Day 6"); TODAY = "2027-01-07"; assert(save(a.me.id, "fin", 77.6).ok); assert.equal(q({ action: "view" }).board[0].at, "fin"); TODAY = "2027-01-09"; assert.equal(save(a.me.id, "fin", 70).error, "closed"); assert.equal(join("Lambat", "0127776665", 80).error, "over");
  // the batch of 4 January: its own days and its own places
  TODAY = "2027-01-03"; const j2 = function (n, p, w) { return q({ action: "join", data: { name: n, phone: p, coach: "Lina", batch: 2, pre: w } }); }; assert.equal(j2("Batch Dua", "0121110001", 90).error, "closed"); const c2 = j2("Batch Dua", "0121110001"); assert.equal(c2.me.batch, 2); assert.equal(save(c2.me.id, "pre", 90).error, "closed");
  TODAY = "2027-01-04"; assert(save(c2.me.id, "pre", 90).ok); TODAY = "2027-01-06"; const m2 = save(c2.me.id, "d3", 89.5); assert.equal(m2.me.d3, 89.5); assert.equal(m2.batches[1].done.d3, 1); assert.equal(m2.batches[1].total, 1);
  assert.equal(S.only(m2.board, 2)[0].pos, 1); assert.equal(S.only(m2.board, 0).length, m2.board.length); assert(m2.board.filter(function (x) { return x.batch === 2; })[0].pos > 1);
  TODAY = "2027-01-09"; assert(save(c2.me.id, "fin", 88).ok); assert.equal(q({ action: "edit", c: C, id: c2.me.id, data: { batch: 9 } }).error, "batch"); assert(q({ action: "edit", c: C, id: c2.me.id, data: { batch: 3 } }).ok); assert.equal(g.tabs.Ahli.rows.filter(function (x) { return x[12] === c2.me.id; })[0][2], 3);
  g.fresh(); g.reads = 0; for (let i = 0; i < 50; i++) q({ action: "view" }); assert(g.reads <= 2, "50 phones read the Sheet " + g.reads + " times");
  g.locked = true; assert.equal(save(a.me.id, "fin", 70).error, "busy"); assert(q({ action: "view" }).ok); g.locked = false;
  TODAY = "2027-01-02"; g.fresh(); for (let i = 0; i < 50; i++) assert(join("Orang " + i, "01290000" + (10 + i), 70 + i).me.pre === 70 + i); assert.equal(g.tabs.Ahli.rows.length, 55);
  console.log("senior script ok");
})();

// ---------- 2. the screens ----------
const CODE = S.code({ id: "a0300000000000000000" });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" }, bad = [];
const server = http.createServer(function (q, r) { let f = path.join(__dirname, new URL(q.url, "http://x").pathname); if (f.endsWith("/")) f += "index.html"; if (!f.startsWith(__dirname) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "text/plain" }); r.end(fs.readFileSync(f)); });
(async function () {
  fs.mkdirSync(SHOTS, { recursive: true }); await new Promise(function (ok) { server.listen(0, "127.0.0.1", ok); }); const base = "http://127.0.0.1:" + server.address().port + "/";
  const br = await chromium.launch(); let count = 0, where = "";
  const no = function (ok, m) { if (!ok) bad.push(where + ": " + m); };
  for (const w of [390, 320].filter(function (x) { return !process.argv[2] || +process.argv[2] === x; })) for (const l of ["ms", "en"]) {
    const ctx = await br.newContext({ viewport: { width: w, height: w === 390 ? 844 : 568 }, deviceScaleFactor: 2 }), p = await ctx.newPage(); p.on("pageerror", function (e) { bad.push(where + ": " + e.message); });
    await ctx.route(/fonts\.g/, function (r) { return r.abort(); });
    const go = async function (q) { await p.clock.setFixedTime(new Date(Date.UTC(2027, 0, 1 + +q.match(/day=(-?\d+)/)[1])));   // the real dates: Pre is 2 January
      await p.goto(base + "?demo=1&lang=" + l + "&" + q); await p.waitForSelector("#board h2"); };
    const shot = async function (name) {
      where = ["senior", w, l, name].join("-"); count++; await p.waitForTimeout(60); await p.screenshot({ path: path.join(SHOTS, where + ".png"), fullPage: true });
      const r = await p.evaluate(function () { return { wide: document.documentElement.scrollWidth - innerWidth, text: document.body.innerText, small: [...document.querySelectorAll("button,a,summary,input")].filter(function (e) { const b = e.getBoundingClientRect(); return b.width && b.height < 44; }).map(function (e) { return e.textContent.slice(0, 20); }), cut: [...document.querySelectorAll(".rk,.nums span,.days li,.tiles div")].filter(function (e) { return e.scrollWidth > e.clientWidth + 1; }).length }; });
      no(r.wide <= 0, "wider than the phone by " + r.wide + "px"); no(!r.small.length, "too small for a finger: " + r.small.join(", ")); no(!r.cut, r.cut + " boxes with words cut off"); no(!/undefined|NaN|\[object|\{[a-z]\}|e_x/.test(r.text), "broken text");
      await p.evaluate(AXE); const v = await p.evaluate(function () { return axe.run().then(function (x) { return x.violations.filter(function (y) { return /serious|critical/.test(y.impact); }).map(function (y) { return y.id + " " + y.nodes[0].target; }); }); }); no(!v.length, v.join("; "));
    };
    await go("as=new&day=-1"); await shot("before"); no(/Day 1.*Pre.*Day 3.*Day 6.*Final/.test(await p.textContent("#days")), "wrong weigh-in days: " + await p.textContent("#days")); no(/2.Jan.*4.Jan.*6.Jan/.test(await p.textContent("#mine")), "the batches are not named"); no(!(await p.$("#kg")), "asks for a weight before Day 1");
    await go("as=new&day=1"); await p.click(".btn"); no((await p.textContent("#err")).length > 5, "no message for an empty phone number"); await p.fill("#ph", "012-888 7776"); await p.click(".btn"); await p.waitForSelector('[data-do="batch"]'); await shot("batch"); no(/2.Jan.*4.Jan.*7.Jan.*4.Jan.*6.Jan.*9.Jan.*6.Jan.*8.Jan.*11.Jan/s.test(await p.textContent("#mine")), "wrong batch dates: " + await p.textContent("#mine"));
    await p.click('[data-b="3"]'); no(!(await p.$("#kg")), "asks batch 3 for a weight before its Day 1"); no(/6.Jan.*8.Jan.*11.Jan/.test(await p.textContent("#days")), "wrong days for batch 3"); await shot("join-later"); await p.click('[data-do="new"]'); await p.click('[data-b="1"]'); await p.waitForSelector("#kg"); await shot("join");
    await p.fill("#nm", "Aminah Contoh"); await p.fill("#co", "Lina Contoh"); await p.fill("#kg", "72,5"); await p.click("form .btn"); await p.waitForSelector(".savedline"); await shot("joined"); no(/\d{3}\s\d{3}/.test(await p.textContent(".mycode")), "no code after joining"); no(/72\.5/.test(await p.textContent("#mine")), "the weight is not shown after joining");
    await go("as=new&day=3"); await p.fill("#ph", "60120001003"); await p.click(".btn"); await p.waitForSelector("#cd"); await shot("code"); no(!/Kamariah/.test(await p.textContent("#mine")), "a phone number shows who it is"); await p.fill("#cd", "111111"); await p.click("form .btn"); await p.waitForFunction(function () { return document.querySelector("#err").textContent.length > 5; });
    await p.fill("#cd", CODE); await p.click("form .btn"); await p.waitForSelector("#kg"); await shot("day3");
    await p.fill("#kg", "37"); await p.click("form .btn"); no(/37\.0/.test(await p.textContent("#err")), "a typing slip is saved without asking"); await p.fill("#kg", "72.8"); await p.click("form .btn"); await p.waitForSelector(".res"); await shot("day3-saved"); no(/1\.2/.test(await p.textContent(".res")), "wrong kg");
    await p.click('[data-do="fix"]'); await p.fill("#kg", "72.6"); await p.click("form .btn"); await p.waitForSelector(".res"); no(/1\.4/.test(await p.textContent(".res")), "a correction does not count");
    await go("day=5"); await shot("day5"); no(/7.Jan/.test(await p.textContent("#mine")), "Final is not on Day 6");
    await go("day=6"); await shot("final-todo"); await go("day=6&filled=1"); await shot("final"); const mineRows = await p.$$eval(".rk", function (e) { return e.length; });
    if (w === 390) { const y = await p.evaluate(function () { const e = document.querySelectorAll(".rk")[2].getBoundingClientRect(); return e.bottom; }); no(y <= 844, "the Top 3 needs scrolling (" + Math.round(y) + ")"); }
    await p.click('[data-do="code"]'); await shot("final-code"); no((await p.textContent(".mycode")).includes(CODE.slice(0, 3)), "the code is not shown"); await p.click('.seg [data-b="0"]'); await shot("final-all"); no((await p.$$eval(".rk", function (e) { return e.length; })) > mineRows, "All does not show the other batches");
    await p.click('[data-do="notme"]'); no(await p.$("#ph"), "no way back to the phone number"); await go("day=8"); await shot("over"); await go("as=new&day=12"); await shot("over-new");
    await go("as=coach&day=3"); await shot("coach"); await p.click('.seg [data-b="2"]'); await shot("coach-batch2"); await p.click('.seg [data-b="0"]'); no((await p.$$('a[href^="https://wa.me/"]')).length === 6, "WhatsApp buttons are not the people who are missing"); no(decodeURIComponent(await p.getAttribute('a[href^="https://wa.me/"]', "href")).match(/\d{3}\s\d{3}/), "no code in the WhatsApp message");
    await p.click('[data-do="edit"]'); await shot("coach-edit"); await p.fill("#f_d3", "7"); await p.click('form[data-form="edit"] .btn'); no((await p.textContent("#ferr")).length > 5, "a wrong weight goes through"); await p.click('[data-do="out"]'); await p.click('[data-do="out"]'); await p.waitForSelector('[data-do="in"]', { state: "attached" }); await p.click("summary"); await p.click('[data-do="in"]'); await p.waitForSelector('[data-do="in"]', { state: "detached" });
    await p.click('[data-do="add"]'); await p.fill("#f_name", "Orang Baru"); await p.fill("#f_coach", "Lina"); await p.fill("#f_pre", "70"); await p.click('form[data-form="add"] .btn'); await p.waitForFunction(function () { return /Orang Baru/.test(document.body.innerText); });
    await p.click("#lang"); no(await p.evaluate(function () { return document.documentElement.lang; }) !== l, "the language button does nothing"); await ctx.close();
  }
  await br.close(); server.close(); if (bad.length) { console.error(bad.join("\n")); process.exit(1); } console.log("senior screens ok (" + count + ")");
})().catch(function (e) { console.error(bad.join("\n"), e); process.exit(1); });
