// Opens every screen of the app in demo mode, BM and English, on two phone sizes, and fails if a member or a coach would see a problem.
// Run: cd checkin/tests && npm ci && npx playwright install chromium && npm test
// Pictures land in shots/. Demo mode only: nothing here reaches the real Google Sheet.
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), SHOTS = path.join(__dirname, "shots"), AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const NOW = new Date("2026-12-27T21:00:00+08:00");   // Day 26 of Season 2 for Hybrid Coaching A
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".webmanifest": "application/manifest+json" };
const bad = [];
let where = "", BASE = "";
const fail = function (m) { bad.push(where + ": " + m); };
const check = function (ok, m) { if (!ok) fail(m); };

const server = http.createServer(function (q, r) {
  let f = path.join(ROOT, decodeURIComponent(new URL(q.url, "http://x").pathname)); if (f.endsWith(path.sep)) f += "index.html";
  if (f.indexOf(ROOT) !== 0 || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
});

// what must hold on every screen
async function screen(p, name) {
  where = name; await p.waitForTimeout(350);
  await p.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: true });
  const r = await p.evaluate(function () {
    const seen = function (e) { return e.offsetParent && e.getBoundingClientRect().width > 0; }, small = [];
    document.querySelectorAll("button,a,summary").forEach(function (e) {
      if (!seen(e) || e.disabled) return;
      e.scrollIntoView({ block: "center" });
      const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, hit = function (v) { const t = document.elementFromPoint(x, v); return t && (t === e || e.contains(t)); };
      let up = 0, down = 0; while (up < 40 && hit(y - up)) up++; while (down < 40 && hit(y + down)) down++;
      if (up + down > 0 && up + down < 43) small.push((e.textContent || e.id).trim().slice(0, 24) + " " + (up + down) + "px");
    });
    window.scrollTo(0, 0);
    return { wide: document.documentElement.scrollWidth - innerWidth, small: small, text: document.body.innerText };
  });
  check(r.wide <= 0, "wider than the phone by " + r.wide + "px");
  check(!r.small.length, "too small for a finger: " + r.small.join(", "));
  const odd = r.text.match(/undefined|NaN|\[object|\{[a-z]\}/); check(!odd, "broken text: " + (odd && odd[0]));
  await p.evaluate(AXE);
  const v = await p.evaluate(function () { return window.axe.run(document, { resultTypes: ["violations"] }).then(function (x) { return x.violations.filter(function (y) { return y.impact === "serious" || y.impact === "critical"; }).map(function (y) { return y.id + " " + y.nodes.slice(0, 3).map(function (n) { return n.target.join(" "); }).join(" | "); }); }); });
  check(!v.length, "hard to read or use: " + v.join("; "));
}
const tab = async function (p, id) { await p.click('[data-tab="' + id + '"]'); };
const top = function (p, sel) { return p.evaluate(function (s) { const e = [...document.querySelectorAll(s)].filter(function (x) { return x.offsetParent; })[0]; return e ? Math.round(e.getBoundingClientRect().top + scrollY) : null; }, sel); };

async function member(p, l, w, key, tabs) {
  await p.goto(BASE + "?demo=1&k=" + key + "&lang=" + l); await p.waitForSelector("#homeBox .hero");
  for (const id of tabs) { await tab(p, id); await screen(p, [w, l, key, id].join("-")); }
  if (w === 390 && key === "GRUP2341") {   // the Top 3 and the kg result are seen without scrolling
    await tab(p, "tRank"); await p.waitForTimeout(300);
    const y = await p.evaluate(function () { const l = document.querySelectorAll(".rks>li"); return { third: l[2].getBoundingClientRect().bottom, bar: document.getElementById("tabs").getBoundingClientRect().top }; });
    check(y.third <= y.bar, "the Top 3 is under the bottom menu (" + Math.round(y.third) + " / " + Math.round(y.bar) + ")");
    await tab(p, "tProg"); await p.waitForTimeout(300); check(await top(p, "#pSum") < 300, "the kg result is not at the top of Progress");
  }
}
async function joins(p, l, w) {   // someone new: the steps to save the app come first, and they are told how to get into the ranking
  await p.goto(BASE + "?demo=1&g=CONTOH1&lang=" + l); await p.waitForSelector("#jName"); await screen(p, [w, l, "join"].join("-"));
  await p.fill("#jName", "Aminah Contoh"); await p.fill("#jUnder", "Coach Contoh"); await p.fill("#jPhone", "0128887776"); await p.click('#jSex [data-v="f"]'); await p.fill("#jHeight", "160"); await p.fill("#j_weight", "70"); await p.check("#jAgree"); await p.click("#jBtn");
  await p.waitForSelector("#rankHi .win"); await screen(p, [w, l, "joined"].join("-"));
  check(await top(p, "#installCard") < 420, "the steps to save the app are not at the top after joining");
  check(/Day 30/.test(await p.textContent("#rankHi")), "no next weigh-in day after joining");
  check(await top(p, ".note.why") < await top(p, ".rks"), "the reason they are not in the ranking is not above the names");
  await tab(p, "tHome"); await screen(p, [w, l, "joined-home"].join("-"));
  check(!(await p.$(".htile.fig")), "Home shows a slimmer body to someone with one check-in");
  check(await top(p, "#installCard"), "Home has no steps to save the app");
}
// a new phone: the number they joined with opens their app. Personal clients and wrong numbers are told what to do
async function byPhone(p, l) {
  where = l + "-phone"; const forget = function () { return p.evaluate(function () { Object.keys(localStorage).filter(function (k) { return k.indexOf("key") >= 0; }).forEach(function (k) { localStorage.removeItem(k); }); }); };
  const err = async function (id, re, what) { await p.waitForFunction(function (i) { return document.getElementById(i).textContent; }, id, { timeout: 4000 }).catch(function () {}); const s = await p.textContent("#" + id); check(re.test(s), what + ": " + s); };
  await p.goto(BASE + "?demo=1&lang=" + l); await p.waitForSelector("#codeIn"); await screen(p, "390-" + l + "-login"); check(await p.getAttribute("#codeIn", "inputmode") === "tel", "no number keys for the phone number");
  await p.fill("#codeIn", "12"); await p.click("#codeBtn"); await err("codeErr", l === "en" ? /Check your phone/ : /semak nombor telefon/, "a short number");
  await p.fill("#codeIn", "0199999999"); await p.click("#codeBtn"); await err("codeErr", l === "en" ? /isn't in the app/ : /tidak dijumpai/, "an unknown number"); await screen(p, "390-" + l + "-login-wrong");
  await p.click("#langBtn"); await p.click("#langBtn"); check(await p.inputValue("#codeIn") === "0199999999", "changing the language wiped the number");
  await p.click("#codeSw"); await p.fill("#codeIn", "linda234"); await screen(p, "390-" + l + "-login-code"); await p.click("#codeBtn"); await p.waitForSelector("#homeBox .hero"); await forget();
  await p.goto(BASE + "?demo=1&lang=" + l); await p.fill("#codeIn", "+60 12-000 1003"); await p.click("#codeBtn"); await p.waitForSelector("#homeBox .hero"); const k = new URL(p.url()).searchParams.get("k"); check(/^[A-Z0-9]{8}$/.test(k || ""), "the phone number did not open the app"); await forget();
  // the same number in the join form again: shown the way in, no second member
  await p.goto(BASE + "?demo=1&g=CONTOH1&lang=" + l); await p.waitForSelector("#jName");
  await p.fill("#jName", "Aminah Contoh"); await p.fill("#jUnder", "Coach Contoh"); await p.fill("#jPhone", "012-0001003"); await p.click('#jSex [data-v="f"]'); await p.fill("#jHeight", "160"); await p.fill("#j_weight", "70"); await p.check("#jAgree"); await p.click("#jBtn");
  await p.waitForSelector("#jIn[open]"); check(await p.inputValue("#jCodeIn") === "012-0001003", "the number is not ready in the box"); await screen(p, "390-" + l + "-join-again");
  await p.click("#jCodeBtn"); await p.waitForFunction(function (x) { return location.search.indexOf("k=" + x) >= 0; }, k, { timeout: 4000 }).catch(function () { fail("the same number opened someone else"); }); await p.waitForSelector("#rankBox .rks"); await screen(p, "390-" + l + "-in-again");
}
// movement on: a check-in is saved, the row slides to its new place, the graphs draw, and nothing stays half way
async function moves(p, l) {
  where = l + "-moves"; await p.goto(BASE + "?demo=1&k=LINDA234&lang=" + l); await p.waitForSelector("#homeBox .hero"); await tab(p, "tRank"); await p.waitForTimeout(900);
  const place = function () { return p.evaluate(function () { return +document.querySelector(".rk.me .pos").textContent; }); }, was = await place();
  await p.click("#fillBox summary"); await p.waitForTimeout(600); await p.fill("#r_weight", "66.9"); await p.click("#rBtn");
  await p.waitForSelector(".tk.draw"); check(await p.$(".rounds .just"), "the Day just saved does not fill");
  await p.waitForFunction(function () { const r = document.querySelector(".rk.me"); return r && r.style.transform; }, null, { timeout: 5000 }).catch(function () { fail("the row did not slide"); });
  await p.waitForTimeout(3000);
  check(await place() < was, "a bigger loss did not move the row up");
  const left = await p.evaluate(function () { return [...document.querySelectorAll(".rk")].filter(function (r) { return r.style.transform || r.style.zIndex; }).length; }); check(!left, left + " ranking rows stopped half way");
  await screen(p, "390-" + l + "-moved");
  await tab(p, "tProg"); await p.waitForTimeout(500);
  const drew = await p.evaluate(function () { return document.querySelector("#pRec svg.chart .ln").getAnimations().length; }); check(drew, "the graph does not draw itself");
  for (const s of await p.$$("#tProg svg.chart")) if (await s.isVisible()) { await s.scrollIntoViewIfNeeded(); await p.waitForTimeout(150); }
  await p.waitForTimeout(1800);
  const still = await p.evaluate(function () { return [...document.querySelectorAll("#tProg svg.chart *")].filter(function (e) { return e.getClientRects().length && e.getAnimations().length; }).length; }); check(!still, still + " parts of a graph never finished");
}
// the phone keeps the app open for days, and the internet comes and goes
async function comesBack(p, l) {
  where = l + "-comes-back"; const back = function () { return p.evaluate(function () { document.dispatchEvent(new Event("visibilitychange")); }); };
  await p.goto(BASE + "?demo=1&k=LINDA234&lang=" + l); await p.waitForSelector("#homeBox .hero"); await tab(p, "tRank"); await p.click("#fillBox summary");
  // no internet: they are told the number is waiting, and it goes by itself
  await p.context().setOffline(true); await p.fill("#r_weight", "66,9"); await p.click("#rBtn"); await p.waitForSelector(".waitq"); await screen(p, "390-" + l + "-waiting");
  await p.context().setOffline(false); await p.waitForFunction(function () { return !document.querySelector(".waitq") && !document.getElementById("sync").textContent; }, null, { timeout: 4000 }).catch(function () { fail("the waiting number did not go when the internet came back"); });
  // left open until Day 30
  await p.clock.setFixedTime(new Date("2026-12-30T08:00:00+08:00")); await back(); await p.waitForTimeout(400);
  check(/Day 30/.test(await p.textContent("#fillBox summary").catch(function () { return ""; })), "an app left open still shows the old Day");
  await screen(p, "390-" + l + "-next-day");
  // a number half typed is never wiped, not by a short look at another app and not by a slow answer
  if (!(await p.isVisible("#r_weight"))) await p.click("#fillBox summary"); await p.fill("#r_weight", "66.1");
  await p.clock.setFixedTime(new Date("2026-12-30T08:20:00+08:00")); await back(); await p.waitForTimeout(400);
  check(await p.inputValue("#r_weight") === "66.1", "coming back wiped the number being typed");
  await p.evaluate(function () { const api = WDT.api; WDT.api = function (b) { return new Promise(function (ok) { setTimeout(ok, 1200); }).then(function () { return api(b); }); }; });
  await p.fill("#r_weight", ""); await p.clock.setFixedTime(new Date("2026-12-31T08:00:00+08:00")); await back(); await p.waitForTimeout(200);
  if (!(await p.isVisible("#r_weight"))) await p.click("#fillBox summary"); await p.fill("#r_weight", "66.2"); await p.waitForTimeout(1800);
  check(await p.inputValue("#r_weight") === "66.2", "a slow answer wiped the number being typed");
}
// numbers for a Day of the last Season go into the ranking on the screen, without opening the app again
async function pastDay(p, l) {
  where = l + "-past-day"; await p.clock.setFixedTime(new Date("2027-01-01T15:00:00+08:00"));
  await p.goto(BASE + "?demo=1&g=CONTOH1&lang=" + l); await p.waitForSelector("#jForm");
  await p.fill("#jName", "Zaiton Contoh"); await p.fill("#jUnder", "Coach Contoh"); await p.fill("#jPhone", "0128887775"); await p.click('#jSex [data-v="f"]'); await p.fill("#jHeight", "160"); await p.check("#jAgree"); await p.click("#jBtn");
  await p.waitForSelector("#rMonth button.on[data-v=prev]"); await p.click("#oldBox summary");
  for (const x of [["18", "70"], ["30", "66"]]) { await p.locator("#oDays button").filter({ hasText: new RegExp("Day " + x[0] + "$") }).click(); await p.fill("#o_weight", x[1]); await p.click("#oBtn"); await p.waitForFunction(function (d) { return new RegExp("Day " + d).test(document.getElementById("oOut").textContent); }, x[0]); }
  await p.waitForSelector(".rk.me", { timeout: 4000 }).catch(function () { fail("the ranking of the last Season did not change after filling in its Days"); });
}
// the phone still holds the last Season's numbers when a new one starts: the app opens on that Season's result, not on an empty list
async function newSeason(p, l) {
  where = l + "-new-season"; await p.clock.setFixedTime(new Date("2026-12-30T09:00:00+08:00"));
  await p.goto(BASE + "?demo=1&k=GRUP2341&lang=" + l); await p.click('[data-tab="tRank"]'); await p.waitForSelector("#rMonth button.on[data-v=now]");
  await p.clock.setFixedTime(new Date("2027-01-01T09:00:00+08:00")); await p.reload(); await p.click('[data-tab="tRank"]');
  await p.waitForSelector("#rMonth button.on[data-v=prev]", { timeout: 4000 }).then(function () { return p.waitForSelector("#rankList .rk", { timeout: 4000 }); }).catch(function () { fail("a new Season opens on an empty ranking"); });
}
// right after saving the last Day, before the new ranking is in: the app no longer asks for that Day
async function lastDay(p, l) {
  where = l + "-last-day"; await p.clock.setFixedTime(new Date("2026-12-30T09:00:00+08:00"));
  await p.goto(BASE + "?demo=1&k=GRUP2341&lang=" + l); await p.click('[data-tab="tRank"]'); await p.waitForSelector("#rankList .card");
  await p.evaluate(function () { const k = Object.keys(localStorage).filter(function (x) { return /demo-db/.test(x); })[0], d = JSON.parse(localStorage[k]); d.Weekly = d.Weekly.filter(function (w) { return !(w.key === "GRUP2341" && w.date >= "2026-12-30"); }); localStorage[k] = JSON.stringify(d); });
  await p.reload(); await p.click('[data-tab="tRank"]'); const asks = l === "en" ? /Fill in Day 30 to join/ : /Isi Day 30 untuk menyertai/;
  await p.waitForFunction(function (x) { return new RegExp(x).test(document.getElementById("rankList").textContent); }, asks.source, { timeout: 4000 }).catch(function () { fail("the last Day is missing and nothing says so"); });
  await p.evaluate(function () { const b = window.WDT.api; window.WDT.api = function (r) { return r.action === "board" ? new Promise(function () {}) : b(r); }; document.getElementById("fillBox").open = true; });   // the new ranking never comes
  await p.fill("#r_weight", "74"); await p.click("#rBtn"); await p.waitForTimeout(300); if (!(await p.$("#rankBox .doneline"))) await p.click("#rBtn"); await p.waitForSelector("#rankBox .doneline");
  check(!asks.test(await p.textContent("#rankList")), "the last Day is saved and the ranking still asks for it");
}
// every ranking since the group began can be opened again, for the group and for all groups together
async function older(p, l) {
  where = l + "-older"; await p.clock.setFixedTime(new Date("2027-04-20T09:00:00+08:00")); const en = l === "en", list = function () { return p.textContent("#rankList"); };
  await p.goto(BASE + "?demo=1&k=GRUP2341&lang=" + l); await p.waitForSelector('[data-tab="tRank"]');
  await p.evaluate(function () {
    const k = Object.keys(localStorage).filter(function (x) { return /demo-db/.test(x); })[0], d = JSON.parse(localStorage[k]); d.Groups.forEach(function (g) { g.start = "2026-12-01"; });
    const put = function (key, l) { l.forEach(function (x) { d.Weekly.push({ key: key, date: x[0], weight: x[1] }); }); };
    put("GRUP2341", [["2026-12-03", 90], ["2026-12-15", 88.2], ["2027-02-18", 86], ["2027-02-28", 84.9]]); put("GRUP2342", [["2026-12-03", 100], ["2026-12-15", 97], ["2026-12-30", 95]]); put("GRUP2343", [["2026-12-18", 80], ["2026-12-30", 78]]);
    localStorage[k] = JSON.stringify(d);
  });
  await p.reload(); await p.click('[data-tab="tRank"]'); await p.waitForSelector("#rMonth button.on[data-v=prev]"); await p.click("#rSw summary");
  const o = await p.$$eval("#rOld option", function (e) { return e.map(function (x) { return x.value; }); }); check(o.join() === "now,prev,2027-03-2,2027-03-1,2027-02-2,2027-02-1,2027-01-2,2027-01-1,2026-12-2,2026-12-1", "the list of older Seasons is wrong: " + o.join());
  const open = async function (v, want, not) { await p.selectOption("#rOld", v); await p.waitForFunction(function (x) { return x.every(function (w) { return document.getElementById("rankList").textContent.indexOf(w) >= 0; }); }, want, { timeout: 4000 }).catch(async function () { fail(v + " doesn't show " + want.join(" and ") + ": " + (await list()).slice(0, 300)); }); for (const w of not || []) check((await list()).indexOf(w) < 0, v + " also shows " + w); };
  await open("2026-12-1", [en ? "Season 1, December 2026" : "Season 1, Disember 2026", "9088.2 kg", "97 kg"], ["78 kg"]); check(await p.locator("#rMonth button.on[data-v='2026-12-1']").count() === 1, "the switch doesn't name the Season that is open"); await screen(p, "390-" + l + "-older");
  await open("2026-12-2", ["78 kg"], ["88.2 kg"]); await open("2027-02-2", ["84.9 kg"]);
  await p.click('#rScope [data-v="a"]'); await p.waitForFunction(function () { return document.getElementById("rOld").value === "2027-02" && document.querySelector("#rankList .rk, #rankList .empty"); }, null, { timeout: 4000 }).catch(function () { fail("all groups: February doesn't stay open"); });
  await open("2026-12", [en ? "December 2026" : "Disember 2026", "95 kg"], ["78 kg"]);
  await p.click('#rMonth [data-v="now"]'); await p.waitForSelector("#rMonth button.on[data-v=now]"); await p.click('#rScope [data-v="g"]'); await p.waitForSelector("#rMonth button.on[data-v=now]"); check(await p.inputValue("#rOld") === "now", "no way back to the Season running now");
  // a group without Seasons: months
  const z = await p.evaluate(function () { const k = Object.keys(localStorage).filter(function (x) { return /demo-db/.test(x); })[0], d = JSON.parse(localStorage[k]), c = d.Clients.filter(function (x) { return x.group === "CONTOH4"; })[0]; [["2027-01-01", 90], ["2027-01-30", 88.3]].forEach(function (x) { d.Weekly.push({ key: c.key, date: x[0], weight: x[1] }); }); localStorage[k] = JSON.stringify(d); return c.key; });
  await p.goto(BASE + "?demo=1&k=" + z + "&lang=" + l); await p.click('[data-tab="tRank"]'); await p.waitForSelector("#rMonth"); await p.click("#rSw summary");
  await open("2027-01", [en ? "January 2027" : "Januari 2027", "88.3 kg"]); await p.click('#rScope [data-v="a"]'); await p.waitForFunction(function () { return document.getElementById("rOld").value === "2027-01" && document.querySelector("#rankList .rk.me"); }, null, { timeout: 4000 }).catch(function () { fail("all groups: January doesn't stay open"); });
}
// a whole group opens the app together and the server turns this phone away twice: it says so, asks again by itself, and opens
async function crowded(p, l) {
  where = l + "-crowded"; let n = 0; const B = require("vm").runInNewContext(fs.readFileSync(path.join(ROOT, "board.js"), "utf8") + ";WDTBoard"), g = { code: "CONTOH1", name: "Hybrid Coaching A", every: 5, days: "3,7,11,15|18,22,26,30", show: "kg" };
  await p.route("https://*.supabase.co/**", function (r) { return ++n < 3 ? r.abort() : r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ ok: true, group: g, coaches: [], season: B.season(g, "2026-12-27") }) }); });
  await p.goto(BASE + "?g=CONTOH1&lang=" + l); await p.waitForFunction(function () { const e = document.getElementById("waitbar"); return e && e.textContent; }); await screen(p, "390-" + l + "-crowded");
  await p.waitForSelector("#jName"); check(await p.textContent("#waitbar") === "", "the waiting line stays on the screen");
}
// left and right thigh: both or none, old check-ins with one number keep it, and Progress shows a graph for each
async function thighs(p, l, w) {
  where = [w, l, "thighs"].join("-"); const en = l === "en", row = function (d) { return p.evaluate(function (x) { const k = Object.keys(localStorage).filter(function (y) { return /demo-db/.test(y); })[0]; return JSON.parse(localStorage[k]).Weekly.filter(function (y) { return y.key === "LINDA234" && y.date >= x[0] && y.date <= x[1]; })[0]; }, d); };
  await p.goto(BASE + "?demo=1&k=LINDA234&lang=" + l); await p.waitForSelector("#homeBox .hero"); await tab(p, "tRank"); await p.click("#fillBox summary"); await p.fill("#r_weight", "67.9"); if (!(await p.isVisible("#r_thighL"))) await p.click("#r_sizes summary");
  await p.fill("#r_thighL", "56,4"); await p.click("#rBtn"); check((await p.textContent("#rOut")).indexOf(en ? "left and right" : "kiri dan kanan") > 0, "one thigh only is taken"); await screen(p, [w, l, "thigh-one"].join("-"));
  await p.fill("#r_thighR", "55.9"); await p.click("#rBtn"); await p.waitForTimeout(200); if (!(await p.$("#rankBox .doneline"))) await p.click("#rBtn"); await p.waitForSelector("#rankBox .doneline"); const a = await row(["2026-12-26", "2026-12-29"]); check(a && a.thighL === 56.4 && a.thighR === 55.9 && a.thigh === 56.2, "the thighs are saved wrong: " + JSON.stringify(a));
  // a Day from before, with one thigh number: a new weight leaves it alone
  const was = await row(["2026-11-03", "2026-11-06"]); await p.evaluate(function () { document.getElementById("oldBox").open = true; }); await p.selectOption("#oMonth", "2026-11"); await p.locator("#oDays button").filter({ hasText: /Day 3$/ }).click(); check(was.thigh && !was.thighL && await p.getAttribute("#o_thighL", "placeholder") === String(was.thigh), "the old thigh number isn't shown"); await p.fill("#o_weight", "71"); await p.click("#oBtn"); await p.waitForTimeout(300);
  const now = await row(["2026-11-03", "2026-11-06"]); check(now.weight === 71 && now.thigh === was.thigh && !now.thighL, "the old thigh number is gone: " + JSON.stringify(now));
  await tab(p, "tProg"); await p.waitForTimeout(600); const txt = await p.textContent("#cBody"); check(txt.indexOf(en ? "Left thigh" : "Peha kiri") >= 0 && txt.indexOf(en ? "Right thigh" : "Peha kanan") >= 0, "Progress has no graph for each thigh"); await screen(p, [w, l, "thigh-progress"].join("-"));
}
// a coach puts in someone who can't do it alone, fills in the weights, and that person gets in with only a phone number
async function fillIn(p, l, w) {
  where = [w, l, "fill"].join("-"); const en = l === "en", out = function () { return p.textContent("#fOut"); }, dbm = function (name) { return p.evaluate(function (n) { const k = Object.keys(localStorage).filter(function (x) { return /demo-db/.test(x); })[0], d = JSON.parse(localStorage[k]), c = d.Clients.filter(function (x) { return x.name === n; })[0]; return { c: c, w: c && d.Weekly.filter(function (x) { return x.key === c.key; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }) }; }, name); };
  await p.goto(BASE + "coach/?demo=1"); await p.evaluate(function (x) { localStorage.setItem("wdtci-coach-lang", x); }, l); await p.reload();
  await p.fill("#pinIn", "8888"); await p.click("#pinBtn"); await p.waitForSelector("#gAll .rks"); await p.click('[data-g="CONTOH1"]'); await p.click("#gAdd"); await p.waitForSelector("#fForm");
  await screen(p, [w, l, "fill-new"].join("-"));
  const tries = async function (want) { await p.click("#fBtn"); check((await out()).indexOf(want) >= 0, "expected '" + want + "', got '" + await out() + "'"); };
  await tries(en ? "name" : "nama"); await p.fill("#fName", "Mak Cik Contoh"); await tries(en ? "phone" : "telefon"); await p.fill("#fPhone", "011-5550 9988"); await tries(en ? "sex" : "jantina"); await p.click('#fSex [data-v="f"]'); await tries(en ? "height" : "tinggi"); await p.fill("#fHeight", "155"); check(await p.inputValue("#fCoach") === "", "the shared login is filled in as a coach's name"); await tries("coach"); await p.fill("#fCoach", "hana contoh");
  await p.fill("#f_weight0", "6"); await tries("Day 18"); await p.fill("#f_weight0", "70,4"); await p.fill("#f_weight1", "69.5"); await p.click("#fDays details >> nth=0 >> summary"); await p.fill("#f_waist0", "92"); await p.fill("#f_thighL0", "58.5"); await tries(en ? "both thighs" : "peha kiri dan kanan"); await p.fill("#f_thighR0", "57.9"); check(await p.isVisible("#f_waist2") && !(await p.isVisible("#f_waist1")), "the measurements of the Day that is open now are hidden");
  await p.selectOption("#fPer", "2026-12-1"); await p.fill("#f_weight0", "73"); await p.selectOption("#fPer", "2026-12-2"); check(await p.inputValue("#f_weight0") === "70,4", "typed weights are lost after looking at another Season");
  await p.click("#langBtn"); await p.click("#langBtn"); check(await p.inputValue("#fName") === "Mak Cik Contoh" && await p.inputValue("#f_weight0") === "70,4" && await p.locator('#fSex .on[data-v="f"]').count() === 1, "switching the language empties the form");
  await tries(en ? "tick" : "kotak"); await p.check("#fAgree"); await screen(p, [w, l, "fill-filled"].join("-")); await p.click("#fBtn"); await p.waitForSelector("#fMsg"); await screen(p, [w, l, "fill-done"].join("-"));
  const a = await dbm("Mak Cik Contoh"); check(a.c && !a.c.coach && a.c.under === "Coach Hana Contoh" && a.w.map(function (x) { return x.date + " " + x.weight; }).join() === "2026-12-03 73,2026-12-18 70.4,2026-12-22 69.5" && a.w[1].waist === 92 && a.w[1].thighL === 58.5 && a.w[1].thighR === 57.9 && a.w[1].thigh === 58.2, "saved wrong: " + JSON.stringify(a)); check((await p.textContent("#fMsg")).indexOf("?k=" + a.c.key) > 0, "the message has no link for the client");
  await p.click("#fMore"); await p.fill("#fName", "Orang Lain"); await p.fill("#fPhone", "01155509988"); await p.click('#fSex [data-v="m"]'); await p.fill("#fHeight", "170"); check(await p.inputValue("#fCoach") === "Coach Hana Contoh", "the coach has to type their name again"); await p.check("#fAgree"); await p.click("#fBtn"); await p.waitForFunction(function () { return /Mak Cik Contoh/.test(document.getElementById("fOut").textContent); });
  await p.click("#fBack"); await p.click(".add2"); await p.waitForSelector("#fName"); await p.click("#fBack"); await p.waitForSelector('[data-fl="' + a.c.key + '"]'); check(/69\.5/.test(await p.textContent("table.mt tr:has([data-fl='" + a.c.key + "'])")), "the group list doesn't show the new weight");
  const u = 'table.mt [data-u="' + a.c.key + '"]'; await p.selectOption(u, "+"); await p.fill(u, "coach"); await p.press(u, "Enter"); check(await p.locator(u + ".bad").count() === 1, "an empty coach name is taken"); await p.fill(u, "Lina Baharu"); await p.press(u, "Enter"); await p.waitForFunction(function (q) { const e = document.querySelector(q); return e && e.tagName === "SELECT" && e.value === "Coach Lina Baharu"; }, u); check((await dbm("Mak Cik Contoh")).c.under === "Coach Lina Baharu", "the typed coach isn't saved"); await screen(p, [w, l, "fill-coach"].join("-"));
  await p.click('table.mt [data-fl="' + a.c.key + '"]'); check(await p.inputValue("#f_weight0") === "70.4" && await p.inputValue("#f_waist0") === "92", "saved numbers aren't shown"); await p.click("#fBtn"); check(/\S/.test(await out()), "saving nothing says nothing");
  await p.fill("#f_weight0", "71"); await p.fill("#f_weight2", "68.8"); await p.click("#fBtn"); await p.waitForFunction(function () { return /simpan|Saved/.test(document.getElementById("fOut").textContent); }); await screen(p, [w, l, "fill-again"].join("-"));
  const c = await dbm("Mak Cik Contoh"); check(c.w.map(function (x) { return x.weight; }).join() === "73,71,69.5,68.8" && c.w[1].waist === 92 && c.w[1].thighR === 57.9, "changing one weight changed something else: " + JSON.stringify(c.w));
  await p.goto(BASE + "?demo=1&g=CONTOH1&lang=" + l); await p.click("#jIn summary"); await p.fill("#jCodeIn", "0115550 9988"); await p.press("#jCodeIn", "Enter"); await p.waitForSelector('[data-tab="tProg"]'); await p.click('[data-tab="tProg"]'); await p.waitForTimeout(600); const txt = await p.textContent("#tProg"); check(/68\.8/.test(txt), "the client doesn't see the weight the coach filled in"); await screen(p, [w, l, "fill-client"].join("-"));
}
async function coach(p, l, w) {
  await p.goto(BASE + "coach/?demo=1"); await p.evaluate(function (x) { localStorage.setItem("wdtci-coach-lang", x); }, l); await p.reload();
  await screen(p, [w, l, "coach-pin"].join("-"));
  await p.fill("#pinIn", "8888"); await p.click("#pinBtn"); await p.waitForSelector("#gAll .rks"); await screen(p, [w, l, "coach-groups"].join("-"));
  await p.click('[data-g="CONTOH1"]'); await p.waitForSelector("table.mt"); await screen(p, [w, l, "coach-group"].join("-"));
  const cut = await p.evaluate(function () { const s = document.querySelector("table.mt").parentNode; return s.scrollWidth - s.clientWidth; }); check(cut <= 0, "the member list is cut off by " + cut + "px");
  const over = await p.evaluate(function () { return [...document.querySelectorAll(".mt td")].filter(function (e) { return e.scrollWidth > e.clientWidth + 1; }).length; }); check(!over, over + " numbers in the member list run into each other");
  check(await p.locator("[data-fl]").count() > 5 && await p.locator('[data-fl="DEMO2026"]').count() === 0, "another coach's client has a Fill in button that opens an empty form");
  check(await p.locator("#gClose").count() === 0 && await p.locator("#gEdit [type=submit]").count() === 1, "a coach can close a group");
  // on a PC and a tablet: every button of every member is on the screen, without scrolling sideways
  if (w === 390) { await p.evaluate(function () { document.querySelector("table.mt .c-n a").textContent = "Nurul Ain Syafiqah Mohamed Zakaria"; document.querySelector("table.mt .und").options[1].textContent = "Coach Nurul Ain Syafiqah"; document.querySelector("table.mt .und").selectedIndex = 1; });
    for (const x of [800, 1201, 1280, 1366, 1680]) { await p.setViewportSize({ width: x, height: 900 }); await p.waitForTimeout(150); const o = await p.evaluate(function () { const s = document.querySelector("table.mt").parentNode; return [s.scrollWidth - s.clientWidth, document.documentElement.scrollWidth - innerWidth]; }); check(o[0] <= 0 && o[1] <= 0, "the member list is cut off on a screen " + x + "px wide: " + o.join(" / ")); if (x === 1680 || x === 800) await p.screenshot({ path: path.join(SHOTS, x + "-" + l + "-coach-group.png"), fullPage: true }); }
    await p.setViewportSize({ width: 390, height: 844 }); }
  await p.click("#refresh"); await p.waitForSelector("table.mt");
  await p.click("#gBack"); await p.click("#gBack"); await screen(p, [w, l, "coach-list"].join("-"));
  await p.click("#outBtn"); await p.fill("#pinIn", "1234"); await p.click("#pinBtn"); await p.waitForSelector("#list .cl"); await screen(p, [w, l, "admin-list"].join("-"));
  await p.click("#grpBtn"); await p.click('[data-g="CONTOH1"]'); await p.click("#gSet summary"); await p.click("#gClose"); await p.waitForTimeout(200); check(/\?/.test(await p.textContent("#gClose")), "one tap closes a group"); await p.click("#gClose"); await p.waitForFunction(function () { const b = document.getElementById("gClose"); return b && !document.getElementById("gAdd"); });
}

(async function () {
  fs.rmSync(SHOTS, { recursive: true, force: true }); fs.mkdirSync(SHOTS);
  await new Promise(function (ok) { server.listen(0, "127.0.0.1", ok); }); BASE = "http://127.0.0.1:" + server.address().port + "/";
  const b = await chromium.launch();
  const run = async function (w, h, fn, motion) {   // a fresh phone every time
    const c = await b.newContext({ viewport: { width: w, height: h }, timezoneId: "Asia/Kuala_Lumpur", reducedMotion: motion ? "no-preference" : "reduce", serviceWorkers: "block" }), p = await c.newPage(); p.setDefaultTimeout(15000);
    p.on("pageerror", function (e) { fail("page error: " + e.message); });
    await p.clock.setFixedTime(NOW);
    try { await fn(p); } catch (e) { fail("stopped: " + e.message.split("\n")[0]); }
    await c.close();
  };
  for (const s of [[390, 844], [320, 640]]) for (const l of ["ms", "en"]) {
    await run(s[0], s[1], function (p) { return member(p, l, s[0], "GRUP2341", ["tHome", "tRank", "tProg"]); });
    await run(s[0], s[1], function (p) { return joins(p, l, s[0]); });
    await run(s[0], s[1], function (p) { return coach(p, l, s[0]); });
    await run(s[0], s[1], function (p) { return fillIn(p, l, s[0]); });
    await run(s[0], s[1], function (p) { return thighs(p, l, s[0]); });
    if (s[0] === 390) await run(390, 844, function (p) { return member(p, l, 390, "SURIA184", ["tHome", "tDaily", "tWeekly", "tProg"]); });
  }
  for (const l of ["ms", "en"]) await run(390, 844, function (p) { return byPhone(p, l); });
  for (const l of ["ms", "en"]) await run(390, 844, function (p) { return moves(p, l); }, true);
  for (const l of ["ms", "en"]) await run(390, 844, function (p) { return comesBack(p, l); });
  for (const l of ["ms", "en"]) await run(390, 844, function (p) { return crowded(p, l); });
  for (const l of ["ms", "en"]) await run(390, 844, function (p) { return pastDay(p, l); });
  for (const l of ["ms", "en"]) await run(390, 844, function (p) { return newSeason(p, l); });
  for (const l of ["ms", "en"]) await run(390, 844, function (p) { return lastDay(p, l); });
  for (const l of ["ms", "en"]) await run(390, 844, function (p) { return older(p, l); });
  await b.close(); server.close();
  if (bad.length) { console.error("\n" + bad.length + " problem(s):\n- " + bad.join("\n- ")); process.exit(1); }
  console.log("ok, " + fs.readdirSync(SHOTS).length + " screens");
})();
