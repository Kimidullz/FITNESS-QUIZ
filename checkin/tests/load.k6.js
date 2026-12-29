// Load test (Grafana k6): 100 people at once on a TEST copy of the server. Never on the live app: it stops by itself if the address is the live one.
//   k6 run -e API=https://<test project>.supabase.co/functions/v1/checkin -e PIN=<admin PIN of the test copy> tests/load.k6.js
// How to make a test copy: ../supabase/README.md, "Load test". Everything it makes is called "k6 ...", with made-up phone numbers. Shorter try: -e USERS=10 -e HOLD=20s
import http from "k6/http";
import { check, sleep, fail } from "k6";
import { Trend, Rate, Counter } from "k6/metrics";

const API = __ENV.API || "", LIVE = (open("../config.js").match(/https:\/\/[^"']+/) || [""])[0], USERS = +(__ENV.USERS || 100), COACHES = +(__ENV.COACHES || Math.max(1, Math.round(USERS / 10)));   // 1 in 10 is a coach
const STEPS = { signin: "1 Sign in", dashboard: "2 Open dashboard", filter: "3 Search and filter", create: "4 Create a record", edit: "5 Edit a record", workflow: "6 Main workflow (all of it)" };
const time = {}, no = {}; Object.keys(STEPS).forEach(function (s) { time[s] = new Trend("step_" + s, true); no[s] = new Counter("no_" + s); });
const refused = new Rate("refused"), wrong = new Rate("wrong_answer"), total = new Counter("requests");
export const options = {
  scenarios: { people: { executor: "ramping-vus", startVUs: 0, stages: [{ duration: __ENV.RAMP || "1m", target: USERS }, { duration: __ENV.HOLD || "2m", target: USERS }, { duration: __ENV.DOWN || "30s", target: 0 }], gracefulRampDown: "30s" } },
  thresholds: { http_req_failed: ["rate<0.01"], refused: ["rate<0.01"], wrong_answer: ["rate==0"], http_req_duration: ["p(95)<3000"] },
  summaryTrendStats: ["med", "avg", "p(95)", "p(99)", "max", "count"]
};
const day = function (n) { return new Date(Date.now() + 8 * 36e5 + n * 864e5).toISOString().slice(0, 10); }, hex = function () { let s = ""; while (s.length < 32) s += Math.random().toString(36).slice(2); return s.slice(0, 32); };
// x-region: the function runs in Singapore, where it runs for people in Malaysia, also when k6 runs somewhere else
// one question to the server, like the app asks it. No second try here (the app does try again), so every hiccup is counted
function ask(step, body) {
  const r = http.post(API, JSON.stringify(body), { headers: { "Content-Type": "text/plain", "Accept-Encoding": "gzip", "x-region": __ENV.REGION || "ap-southeast-1" }, tags: { step: step, name: body.action }, timeout: "60s" });
  let a = {}; try { a = r.json(); } catch (e) {} total.add(1); if (step !== "workflow") time[step].add(r.timings.duration);
  const ok = r.status === 200 && a.ok === true; refused.add(!ok); if (!ok) { no[step].add(1); console.warn(step + " " + body.action + ": " + r.status + " " + (a.error || r.error || "")); } return a;
}
const right = function (what, ok) { const o = {}; o[what] = function () { return !!ok; }; check(null, o); wrong.add(!ok); if (!ok) console.warn("WRONG: " + what); };
const think = function () { sleep(1 + Math.random() * 2); };   // people read before they tap

export function setup() {
  if (!API || !__ENV.PIN) fail("Give API (the test copy) and PIN.");
  if (!LIVE || API.indexOf(LIVE.split("/")[2]) >= 0) fail("This is the LIVE app. The load test only runs on a test copy.");
  const run = String(Date.now()).slice(-7), pin = __ENV.PIN, one = function (b) { const a = http.post(API, JSON.stringify(b)).json(); if (!a.ok) fail(b.action + ": " + a.error); return a; };
  const groups = [1, 2, 3, 4].map(function (i) { return one({ action: "addGroup", pin: pin, data: { name: "k6 " + run + " " + i, start: day(-100), days: "3,7,11,15|18,22,26,30" } }).code; });
  return { run: run, groups: groups, pins: Array.from({ length: COACHES }, function (_, i) { return one({ action: "addCoach", pin: pin, data: { name: "k6 " + run + " " + i } }).pin; }) };
}
let me = null, turn = 0, form = "";
export default function (d) { turn++; if (__VU <= COACHES) coach(d); else member(d); think(); }

function member(d) {
  const g = d.groups[__VU % 4], w = Math.round(600 + Math.random() * 300) / 10; let a;
  if (!me) {   // the first time: the join form makes a new member with a first weight
    form = form || hex();   // the same form sent again keeps its number, like on a phone
    a = ask("create", { action: "join", g: g, rid: form, data: { name: "k6 Ahli " + __VU, phone: "0" + (1900000000 + (+d.run % 90000) * 1000 + __VU), sex: "f", height: 160, under: "k6" }, week: { date: day(-90), weight: 95 } });
    if (!a.ok) return; me = a.key; think();
  }
  a = ask("signin", { action: "me", key: me }); right("the right member opens", a.client && a.client.name === "k6 Ahli " + __VU); think();
  a = ask("dashboard", { action: "board", key: me }); right("the ranking has members", a.board && a.board.total > 0); think();
  a = ask("filter", { action: "board", key: me, month: day(-31).slice(0, 7) }); right("last month opens", a.board); think();
  a = ask("filter", { action: "board", key: me, all: true }); right("all groups open", a.all && a.all.groups.length >= 4); think();
  const old = day(-3 - turn % 80); ask("create", { action: "weekly", round: true, key: me, data: { date: old, weight: w } }); think();
  ask("edit", { action: "weekly", round: true, key: me, data: { date: old, weight: Math.round(w * 10 - 10) / 10 } }); think();
  // the main workflow: weigh in today, the app opens again with the new weight, then the ranking
  const t = Date.now(), x = Math.round(550 + Math.random() * 200) / 10;
  ask("workflow", { action: "weekly", round: true, key: me, data: { date: day(0), weight: x } }); a = ask("workflow", { action: "me", key: me }); const rows = a.weekly || [], at = function (k) { return (rows.filter(function (r) { return r.date === k; })[0] || {}).weight; };
  ask("workflow", { action: "board", key: me }); time.workflow.add(Date.now() - t);
  right("today's weight is saved", +at(day(0)) === x); right("the edited weight is saved, once", +at(old) === Math.round(w * 10 - 10) / 10 && rows.filter(function (r) { return r.date === old; }).length === 1);
}
function coach(d) {
  const pin = d.pins[(__VU - 1) % COACHES], name = "k6 Klien " + __VU + "-" + turn; let a = ask("signin", { action: "list", pin: pin, packed: true }); const list = a.clients ? a.clients.r.map(function (r) { return { key: r[0], name: r[1] }; }) : []; right("the coach list opens", list.length > 0); think();
  a = ask("dashboard", { action: "allBoard", pin: pin }); right("all groups for the coach", a.all && a.all.groups.length >= 4); think();
  // searching a name happens on the coach's phone, in the list it already has. The filters (group, month) ask the server
  const hit = list.filter(function (c) { return String(c.name).toLowerCase().indexOf("a") >= 0; }); right("search finds the same as the list", hit.length <= list.length);
  a = ask("filter", { action: "groupBoard", pin: pin, g: d.groups[turn % 4], month: day(-31).slice(0, 7) }); right("one group, last month", a.full); think();
  a = ask("create", { action: "addClient", pin: pin, rid: hex(), data: { name: name, start: day(-5), end: day(60), height: 165, goalWeight: 60 } }); const key = a.key; if (!key) return; think();
  ask("edit", { action: "editClient", pin: pin, key: key, data: { goalWeight: 62, kcal: 1500 } }); think();
  // the main workflow: the client checks in, the coach writes back, the client sees it
  const t = Date.now(); ask("workflow", { action: "weekly", key: key, data: { date: day(0), weight: 70.5, waist: 80 } }); ask("workflow", { action: "note", pin: pin, key: key, date: day(0), note: "Bagus " + turn }); a = ask("workflow", { action: "me", key: key }); time.workflow.add(Date.now() - t);
  const w = (a.weekly || [])[0] || {}; right("the coach's note arrives", w.coachNote === "Bagus " + turn && +w.weight === 70.5); right("the edited client is saved", a.client && +a.client.goalWeight === 62);
}
export function handleSummary(r) {
  const m = r.metrics, v = function (n) { return m[n] ? m[n].values : {}; }, s = function (x) { return x == null ? "-" : (x / 1000).toFixed(2) + " s"; }, pad = function (t, n) { return (t + " ".repeat(n)).slice(0, n); }, pct = function (x) { return ((x || 0) * 100).toFixed(2) + "%"; };
  let t = "\n" + pad("Step", 30) + pad("times", 8) + pad("middle", 10) + pad("95%", 10) + pad("slowest", 10) + "failed\n";
  Object.keys(STEPS).forEach(function (k) { const x = v("step_" + k); t += pad(STEPS[k], 30) + pad(String(x.count || 0), 8) + pad(s(x.med), 10) + pad(s(x["p(95)"]), 10) + pad(s(x.max), 10) + (v("no_" + k).count || 0) + "\n"; });
  const q = v("http_req_duration"); t += "\nPeople at once: " + v("vus_max").max + "\nRequests: " + v("requests").count + " (" + (v("http_reqs").rate || 0).toFixed(1) + " a second)\nOne request: middle " + s(q.med) + ", 95% under " + s(q["p(95)"]) + ", slowest " + s(q.max) +
    "\nNo connection or server error: " + pct(v("http_req_failed").rate) + "\nTurned away by the app: " + pct(v("refused").rate) + "\nWrong or missing data in an answer: " + pct(v("wrong_answer").rate) + "\nReceived: " + ((v("data_received").count || 0) / 1e6).toFixed(1) + " MB\n";
  const out = { stdout: t }; if (__ENV.OUT) out[__ENV.OUT] = JSON.stringify(r, null, 1); return out;
}
