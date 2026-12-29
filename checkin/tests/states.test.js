// The real pages against a pretend server that is empty, slow, broken or gone: every list must say what is going on, and no wrong number may leave the phone.
// Run: node states.test.js (part of npm test). Nothing here reaches the real server.
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B = require("vm").runInNewContext(fs.readFileSync(path.join(ROOT, "board.js"), "utf8") + ";WDTBoard");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".webmanifest": "application/manifest+json" };
const TODAY = "2026-12-27", bad = []; let where = "", BASE = "", done = 0;
const check = function (ok, m) { done++; if (!ok) bad.push(where + ": " + m); };
const server = http.createServer(function (q, r) {
  let f = path.join(ROOT, decodeURIComponent(new URL(q.url, "http://x").pathname)); if (f.endsWith(path.sep)) f += "index.html";
  if (f.indexOf(ROOT) !== 0 || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  if (f.endsWith("config.js")) return r.end('window.CHECKIN_API = "' + BASE + 'api";'); fs.createReadStream(f).pipe(r);
});
// ---------- a small pretend server: one group, one personal client
const day = function (n) { return new Date(Date.parse(TODAY) + n * 864e5).toISOString().slice(0, 10); };
const G = { code: "CONTOH1", name: "Hybrid Contoh", every: 5, days: "3,7,11,15|18,22,26,30", show: "kg", start: "2026-10-01", active: "yes" };
const P = { key: "ORANG222", name: "Peribadi Contoh", coach: "Kimi", start: day(-40), end: day(40), sex: "f", height: 160, goal: "turun", active: "yes", phone: "60120000001", group: "" };
const M = { key: "ORANG333", name: "Aina Contoh", coach: "", start: "", sex: "f", height: 160, goal: "", active: "yes", phone: "60120000002", group: "CONTOH1", under: "Coach Kimi" };
const W0 = function () { return [[P, -10, 72.4, 84], [P, -3, 71.1, 82.5], [M, -24, 80, 90], [M, -8, 78.5, 89], [M, -4, 78, 88]].map(function (x) { return { key: x[0].key, date: day(x[1]), weight: x[2], waist: x[3], hip: 100, chest: 95, arm: 30, thigh: 55 }; }); };
function answer(o, r) {
  const people = o.empty ? [] : [P, M], weekly = o.weekly, groups = o.empty ? [] : [G], c = people.concat(o.empty ? [P, M] : []).find(function (x) { return x.key === r.key; });
  const full = function (m, whole) { return B.compute({ group: G, today: TODAY, month: m, whole: whole, clients: people, weekly: weekly }); };
  if (r.action === "groupInfo") return { ok: true, group: G, coaches: ["Kimi"], season: B.season(G, TODAY) };
  if (r.action === "me") return c ? { ok: true, client: c, daily: [], weekly: weekly.filter(function (w) { return w.key === c.key; }), smart: false, board: c.group ? Object.assign(B.view(full(), c.key), { many: true }) : null } : { ok: false, error: "nokey" };
  if (r.action === "board") return r.all ? { ok: true, all: B.allView(B.all([full(r.month, true)]), c.key) } : { ok: true, board: Object.assign(B.view(full(r.month), c.key), { many: true }) };
  if (r.action === "list") return r.pin === "1234" ? { ok: true, me: { name: "Kimi", role: "admin" }, smart: false, clients: people, coaches: o.empty ? [] : [{ name: "Contoh", pin: "555555", role: "coach", active: "yes" }], groups: groups, daily: [], weekly: o.empty ? [] : weekly, meals: [] } : { ok: false, error: "pin" };
  if (r.action === "allBoard") return { ok: true, all: B.all([full(r.month, true)]) };
  if (r.action === "groupBoard") return { ok: true, full: full(r.month) };
  return { ok: true, key: "ORANG444", pin: "666666", code: "CONTOH9" };
}
(async function () {
  await new Promise(function (ok) { server.listen(0, "127.0.0.1", ok); }); BASE = "http://127.0.0.1:" + server.address().port + "/";
  const b = await chromium.launch();
  // mode: action -> "ok" | "down" (no internet) | "slow" (no answer yet) | an error word from the server. "*" = every other action
  const open = async function (lang, url, mode, o) {
    const c = await b.newContext({ viewport: { width: lang === "en" ? 390 : 360, height: 800 }, serviceWorkers: "block", timezoneId: "Asia/Kuala_Lumpur", reducedMotion: "reduce" }), p = await c.newPage(), s = Object.assign({ weekly: W0(), empty: false, asked: [] }, o);
    p.on("pageerror", function (e) { bad.push(where + ": " + e.message); });
    await p.clock.install({ time: new Date(TODAY + "T21:00:00+08:00") });
    await p.addInitScript(function (l) { localStorage.setItem("wdtci-lang", l); localStorage.setItem("wdtci-coach-lang", l); localStorage.setItem("wdtci-noinstall", "1"); }, lang);
    if (o && o.pin) await p.addInitScript(function (x) { localStorage.setItem("wdtci-pin", x); }, o.pin);
    await p.route("**/api", function (q) {
      const r = JSON.parse(q.request().postData()), m = mode[r.action] || mode["*"] || "ok"; s.asked.push(r);
      if (m === "down") return q.abort(); if (m === "slow") return;
      return q.fulfill({ json: m === "ok" ? answer(s, r) : { ok: false, error: m }, headers: { "access-control-allow-origin": "*" } });
    });
    await p.goto(BASE + url); p.s = s; p.mode = mode; return p;
  };
  const wait = async function (p, ms) { for (let i = 0; i < Math.ceil(ms / 4000); i++) { await p.clock.runFor(4000); await new Promise(function (ok) { setTimeout(ok, 25); }); } };   // the phone asks again for about half a minute
  const text = function (p, sel) { return p.evaluate(function (x) { return !x ? document.body.innerText : [...document.querySelectorAll(x)].filter(function (e) { return e.offsetParent; }).map(function (e) { return e.innerText; }).join("\n"); }, sel); };
  const says = async function (p, re, what, sel) { let t = ""; for (let i = 0; i < 40; i++) { t = await text(p, sel); if (re.test(t)) break; await new Promise(function (ok) { setTimeout(ok, 50); }); } check(re.test(t), what + ", but it says: " + t.replace(/\s+/g, " ").slice(0, 160)); const w = await p.evaluate(function () { return document.documentElement.scrollWidth - innerWidth; }); check(w <= 0, what + ": wider than the phone by " + w + "px"); };

  for (const l of ["ms", "en"]) {
    const en = l === "en", NET = en ? /No internet|Can't connect/ : /Tiada internet|Tak dapat sambung/, LOAD = en ? /Still loading/ : /sedang dimuatkan/, AGAIN = en ? "Try again" : "Cuba lagi";
    let p;
    // ---------- members
    where = l + " member, slow"; p = await open(l, "?k=ORANG333", { "*": "slow" }); await p.clock.runFor(2000); await says(p, LOAD, "a slow first opening must say it is loading"); await p.context().close();
    where = l + " member, no internet"; p = await open(l, "?k=ORANG333", { "*": "down" }); await wait(p, 60000); await says(p, NET, "no internet on the first opening"); check(await p.inputValue("#codeIn") === "ORANG333", "their code is not ready to try again");
    p.mode["*"] = "ok"; await p.click("#codeBtn"); await says(p, /78/, "opens when the internet is back", "#homeBox"); await p.context().close();
    where = l + " member, wrong code"; p = await open(l, "?k=SALAH999", {}); await says(p, en ? /Code not found/ : /Kod tidak dijumpai/, "a wrong code"); await p.context().close();
    where = l + " member, nothing filled in yet"; p = await open(l, "?k=ORANG333", {}, { weekly: [] }); await says(p, en ? /No weight yet|first check-in/i : /Belum ada berat/, "Home without numbers", "#homeBox");
    await p.click('[data-tab="tRank"]'); await says(p, en ? /No numbers for this ranking|ranking starts/ : /Belum ada nombor|Ranking dipaparkan/, "an empty ranking", "#rankList"); await p.click('[data-tab="tProg"]'); check(!/NaN|undefined|Infinity/.test(await text(p)), "broken text on an empty Progress"); await p.context().close();
    where = l + " member, ranking fails"; p = await open(l, "?k=ORANG333", {}); await says(p, /78/, "Home", "#homeBox"); await p.click('[data-tab="tRank"]'); await says(p, /Aina/, "the ranking", "#rankList"); await wait(p, 4000);
    p.mode.board = "down"; await p.click("#rSw summary"); await p.click('#rScope [data-v="a"]'); await wait(p, 60000); await says(p, NET, "all groups can't be opened", "#rankList");
    p.mode.board = "ok"; await p.click("#rAgain"); await says(p, /Aina/, AGAIN + " brings the list", "#rankList"); await p.click('#rScope [data-v="g"]'); check(await p.locator('#rScope [data-v="g"].on').count() === 1, "no way back from all groups to their own group"); await p.context().close();
    where = l + " join, no internet"; p = await open(l, "?g=CONTOH1", { "*": "down" }); await wait(p, 60000); await says(p, NET, "the group link without internet", "#join"); p.mode["*"] = "ok"; await p.click("#jAgain"); await p.waitForSelector("#jName", { timeout: 5000 }).catch(function () { check(false, AGAIN + " doesn't open the form"); }); await p.context().close();
    where = l + " join form";
    p = await open(l, "?g=CONTOH1", {}); await p.waitForSelector("#jForm"); const fill = async function (o) { const v = Object.assign({ jName: "Aminah", jUnder: "Coach Kimi", jPhone: "012-888 7776", jHeight: "160", j_weight: "70" }, o); for (const k of Object.keys(v)) await p.fill("#" + k, v[k]); await p.click("#jBtn"); return text(p, "#jErr"); };
    check(/./.test(await fill({})), "no sex chosen"); await p.click('#jSex [data-v="f"]');
    for (const o of [{ jName: "" }, { jName: " " }, { jUnder: "" }, { jPhone: "" }, { jPhone: "123" }, { jPhone: "abc" }, { jHeight: "" }, { jHeight: "-160" }, { jHeight: "16" }, { j_weight: "" }, { j_weight: "-70" }, { j_weight: "7000" }, { j_weight: "berat" }, {}]) check(/./.test(await fill(o)), "the form takes " + JSON.stringify(o));
    check(!p.s.asked.some(function (r) { return r.action === "join"; }), "a wrong form was sent");
    await p.check("#jAgree"); p.mode.join = "slow"; await fill({ j_weight: "70,5" }); await p.evaluate(function () { document.getElementById("jBtn").click(); }); const j = p.s.asked.filter(function (r) { return r.action === "join"; }); check(j.length === 1, "two taps sent the form " + j.length + " times"); check(j[0] && j[0].week.weight === 70.5, "70,5 became " + (j[0] && j[0].week.weight)); await p.context().close();
    // a personal client: numbers that can't be right stay on the page, with a message
    where = l + " weekly and daily form"; p = await open(l, "?k=ORANG222", {}); await says(p, /71/, "Home", "#homeBox"); await p.click('[data-tab="tWeekly"]');
    const week = async function (o) { for (const k of Object.keys(o)) { if (["bodyfat", "muscle", "visceral"].indexOf(k) >= 0) await p.evaluate(function () { document.querySelectorAll("#wForm details").forEach(function (d) { d.open = true; }); }); await p.fill("#" + k, o[k]); } await p.click('#wForm [type="submit"]'); return text(p, "#wSaved"); };
    const RANGE = en ? /Check .+between/ : /Sila semak .+antara/;
    for (const o of [{ weight: "-70", waist: "80" }, { weight: "7000", waist: "80" }, { weight: "abc", waist: "80" }, { weight: "70", waist: "-80" }, { weight: "70", waist: "80", height: "16" }, { height: "160", age: "500" }]) check(RANGE.test(await week(o)), "the weekly form takes " + JSON.stringify(o));
    check(!p.s.asked.some(function (r) { return r.action === "weekly"; }), "a wrong weekly check-in was sent");
    await week({ age: "40", weight: "70,5", waist: "80,2" }); await says(p, en ? /Saved/ : /Sudah disimpan/, "a good weekly check-in", "#wSaved"); const w1 = p.s.asked.filter(function (r) { return r.action === "weekly"; }).pop(); check(w1 && w1.data.weight === 70.5 && w1.data.waist === 80.2, "70,5 and 80,2 became " + JSON.stringify(w1 && [w1.data.weight, w1.data.waist]));
    await p.click('[data-tab="tDaily"]');
    for (const o of [{ water: "-2" }, { water: "2", steps: "-500" }, { steps: "9999999" }, { steps: "8000", sleep: "40" }, { sleep: "7", dWeight: "-70" }]) { for (const k of Object.keys(o)) await p.fill("#" + k, o[k]); await p.click('#dForm [type="submit"]'); check(RANGE.test(await text(p, "#dSaved")), "the daily form takes " + JSON.stringify(o)); }
    check(!p.s.asked.some(function (r) { return r.action === "daily"; }), "a wrong daily check-in was sent"); await p.context().close();
    where = l + " a number the server never takes"; p = await open(l, "?k=ORANG222", {}, {}); await says(p, /71/, "Home", "#homeBox");
    const q = await p.evaluate(function () {
      const mk = function (key, d) { return { action: "daily", key: key, data: { date: d, steps: 1 } }; }, W = window.WDT, real = W.api; localStorage.setItem("wdtci-queue", JSON.stringify([mk("PADAM999", "2026-12-20"), mk("ORANG222", "2026-12-28"), mk("ORANG222", "2026-12-26")]));
      W.api = function (r) { return Promise.resolve(r.key === "PADAM999" ? { ok: false, error: "nokey" } : r.data.date > "2026-12-27" ? { ok: false, error: "bad date" } : { ok: true }); }; return W.flush().then(function (n) { W.api = real; return n + JSON.stringify(W.queue().map(function (x) { return x.data.date; })); });
    });
    check(q === '1["2026-12-28"]', "it holds up the numbers behind it: " + q); await p.context().close();

    // ---------- coaches
    where = l + " coach signs in"; p = await open(l, "coach/", { list: "slow" }); await p.fill("#pinIn", "1234"); await p.click("#pinBtn"); await p.clock.runFor(2000); await says(p, LOAD, "signing in must show that it is loading"); check(await p.isDisabled("#pinBtn"), "the button can be tapped again"); await p.context().close();
    p = await open(l, "coach/", {}); await p.fill("#pinIn", "9999"); await p.click("#pinBtn"); await says(p, en ? /Wrong PIN/ : /PIN salah/, "a wrong PIN"); check(!/Aina|Peribadi/.test(await text(p)), "a wrong PIN shows members"); await p.context().close();
    p = await open(l, "coach/", { "*": "down" }, { pin: "1234" }); await wait(p, 60000); await says(p, NET, "no internet at sign-in"); await p.context().close();
    where = l + " coach, nothing yet"; p = await open(l, "coach/", {}, { pin: "1234", empty: true, weekly: [] }); await says(p, en ? /No numbers yet/ : /Belum ada nombor/, "no clients", "#list"); await p.click("#teamBtn"); check(!/NaN|undefined|Infinity/.test(await text(p)), "broken text on an empty dashboard"); await p.click("#teamBack"); await p.click("#grpBtn"); await says(p, en ? /No groups yet/ : /Belum ada group/, "no groups", "#grpBox"); await p.context().close();
    where = l + " coach page"; p = await open(l, "coach/", {}, { pin: "1234" }); await says(p, /Peribadi/, "the list", "#list");
    await p.fill("#q", "zzz"); await p.clock.runFor(400); await says(p, en ? /No client with that name/ : /Takde klien nama tu/, "a search without a result", "#list"); await p.fill("#q", "AINA"); await p.clock.runFor(400); await says(p, /Aina/, "search finds a group member, capital letters or not", "#list"); await p.fill("#q", ""); await p.clock.runFor(400);
    p.mode.list = "server"; await p.click("#refresh"); await says(p, NET, "a refresh that fails"); check(/Peribadi/.test(await text(p, "#list")), "the old list is gone after a failed refresh"); p.mode.list = "ok"; await wait(p, 8000);
    p.mode.editCoach = "server"; await p.click("#teamBtn"); await p.click('#teamList [data-act="pin"]'); await says(p, NET, "a new PIN that fails"); await wait(p, 8000); await p.click("#teamBack");
    p.mode.allBoard = p.mode.groupBoard = "down"; await p.click("#grpBtn"); await wait(p, 60000); await says(p, NET, "all groups can't be opened", "#gAll"); p.mode.allBoard = "ok"; await p.click("#aAgain"); await says(p, /Hybrid Contoh/, AGAIN + " brings all groups", "#gAll");
    await p.click("[data-g]"); await wait(p, 60000); await says(p, NET, "one group can't be opened", "#grpBox"); p.mode.groupBoard = "ok"; await p.click("#gAgain"); await says(p, /Aina/, AGAIN + " brings the group", "#grpBox");
    where = l + " client form"; await p.click("#gBack"); await p.click("#gBack"); await p.click("#addBtn");
    const add = async function (o) { const v = Object.assign({ a_name: "Baru", a_start: "2026-12-20", a_end: "2027-03-20", a_height: "160", a_goalWeight: "60", a_kcal: "1500" }, o); for (const k of Object.keys(v)) await p.fill("#" + k, v[k]); await p.click('#addView [type="submit"]'); return text(p, "#addOut"); };
    for (const o of [{ a_end: "2026-12-01" }, { a_height: "-160" }, { a_goalWeight: "abc" }, { a_kcal: "-1500" }]) check(/./.test(await add(o)), "the client form takes " + JSON.stringify(o));
    check(!p.s.asked.some(function (r) { return r.action === "addClient"; }), "a wrong client form was sent"); p.mode.addClient = "dup"; await add({ a_phone: "0120000001" }); await says(p, en ? /already has this WhatsApp/ : /dah ada pada klien lain/, "a phone number twice", "#addOut");
    const ids = function () { return p.s.asked.filter(function (r) { return r.action === "addClient"; }).map(function (r) { return r.rid; }); }; p.mode.addClient = "down"; await add({}); await says(p, NET, "saving a client fails", "#addOut"); await add({}); check(ids().length === 3 && new Set(ids()).size === 1, "the same form sent again can become a second client"); await p.context().close();
  }
  await b.close(); server.close();
  if (bad.length) { console.log(bad.length + " problems:\n" + bad.join("\n")); process.exit(1); }
  console.log("ok, " + done + " checks: empty, loading, failing and wrong numbers, BM and English");
})().catch(function (e) { console.error(where, e); console.log(bad.join("\n")); process.exit(1); });
