// node checkin/board.test.js: check-in days, intakes, short months, ranking, program total, and that apps-script.gs holds the same code
const fs = require("fs"), path = require("path"), assert = require("assert"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "board.js"), "utf8"), B = vm.runInNewContext(src + ";WDTBoard");
const same = function (a, b, m) { assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m); };
const A = { code: "A", name: "A", start: "2026-12-01", every: 5, days: "3,7,11,15|18,22,26,30" }, Bb = { start: "2026-12-01", days: "3,7,12,17|18,22,27,31" }, D = { start: "2026-12-01", days: "2,6,11,15|17,21,26,30" }, Z = { start: "2026-12-01", every: 5, days: "" };
const days = function (g, t, m) { return B.season(g, t, m).rounds.map(function (r) { return r.day; }); };

assert(fs.readFileSync(path.join(__dirname, "apps-script.gs"), "utf8").indexOf(src.trim()) > 0, "apps-script.gs must hold the same board.js");
same(days(Z, "2026-12-25"), [1, 5, 10, 15, 20, 25, 30]);
same(days(A, "2026-12-25"), [18, 22, 26, 30]); same(days(A, "2026-12-17"), [3, 7, 11, 15]); same(days(A, "2026-12-25", "2026-12"), [3, 7, 11, 15, 18, 22, 26, 30]);
same(days(Bb, "2026-12-31"), [18, 22, 27, 31]); same(days(D, "2026-12-17"), [17, 21, 26, 30]);
same(days(Bb, "2027-04-30"), [18, 22, 27, 30]); same(days(A, "2027-02-28"), [18, 22, 26, 28]); same(days(Bb, "2027-02-28"), [18, 22, 27, 28]); same(days(Bb, "2028-02-29"), [18, 22, 27, 29]);
let s = B.season(A, "2026-12-25"); same([s.key, s.before, s.start, s.end, s.cur, s.rounds[s.cur].day, s.prev, s.next], ["2026-12-2", "2026-12-1", "2026-12-18", "2026-12-31", 1, 22, true, 0]);
s = B.season(A, "2026-12-17"); same([s.key, s.before, s.end, s.cur, s.prev, s.next], ["2026-12-1", "2026-11-2", "2026-12-17", 3, false, 18]);
s = B.season(A, "2027-01-01"); same([s.key, s.before, s.cur, s.prev, s.start], ["2027-01-1", "2026-12-2", -1, true, "2027-01-03"]);
s = B.season(Z, "2027-01-01"); same([s.key, s.before, s.cur, s.prev], ["2027-01", "2026-12", 0, true]);
s = B.season(A, "2026-11-20"); same([s.key, s.cur], ["2026-12-1", -1], "a group that starts next month");
// every day of 3 years: the open round holds today, the next period starts right after this one
[A, Bb, D, Z].forEach(function (g) {
  for (let t = Date.UTC(2027, 0, 1), last = null; t < Date.UTC(2030, 0, 1); t += 864e5) {
    const d = new Date(t).toISOString().slice(0, 10), x = B.season(g, d), r = x.rounds[x.cur];
    if (r) { assert(r.from <= d && d <= r.to, d); assert.strictEqual(B.dayOf(d, g), r.day, d); } else assert(d < x.start, d);
    x.rounds.forEach(function (y, i) { if (i) assert(x.rounds[i - 1].to < y.from); });
    if (last && last.key !== x.key) assert.strictEqual(x.before, last.key, d);
    last = x;
  }
});
["", "3", "abc", "7,3|2,5", "3,7|7,9", "0,40"].forEach(function (x) { assert.strictEqual(B.plan(x), null, x); });
same(B.cleanDays(" 11, 3,7 ,,15|18,22,26,30|"), "3,7,11,15|18,22,26,30");
// ranking per intake, whole month for all groups, whole program total
const cl = [{ key: "K1", name: "Ana", group: "A", startWeight: 78, startMonth: "2025-02" }, { key: "K2", name: "Ben", group: "A" }];
const wk = [["K1", "2026-12-03", 72], ["K1", "2026-12-15", 70], ["K1", "2026-12-18", 70], ["K1", "2026-12-22", 69], ["K2", "2026-12-18", 80], ["K2", "2026-12-22", 78]].map(function (x) { return { key: x[0], date: x[1], weight: x[2] }; });
const run = function (o) { return B.compute(Object.assign({ group: A, today: "2026-12-25", clients: cl, weekly: wk }, o)); };
same(run({}).boards.w.map(function (x) { return x.key; }), ["K2", "K1"]); same(run({}).members[0].w.diff, -1);
same(run({ month: "2026-12-1" }).boards.w.map(function (x) { return x.key; }), ["K1"]);
same(run({ whole: true }).boards.w.map(function (x) { return x.key; }), ["K1", "K2"]); same(run({ whole: true }).members[0].w.diff, -3);
same([run({}).members[0].t.diff, run({}).members[0].t.from, run({}).members[1].t.diff], [-9, 78, -2]);
assert(!/startWeight|2025-02|"t":/.test(JSON.stringify(B.view(run({}), "K2"))), "other members never see a starting weight");
// a 6-day challenge next to the groups: Pre (Day 1), Day 3, Final (Day 6), from its own start date
const C = { code: "RACE234", name: "Cabaran", start: "2027-01-01", days: "1,3,6", kind: "challenge" };
same(B.season(C, "2027-01-04").rounds, [{ from: "2027-01-01", to: "2027-01-02", day: 1, tag: "Pre" }, { from: "2027-01-03", to: "2027-01-05", day: 3, tag: "" }, { from: "2027-01-06", to: "2027-01-07", day: 6, tag: "Final" }]);
same(["2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-05", "2027-01-06", "2027-01-07"].map(function (d) { return B.season(C, d).cur; }), [-1, 0, 0, 1, 1, 2, 2]);
same([B.season(C, "2027-01-07").over, B.season(C, "2027-01-08").over, B.season(C, "2027-01-08").end], [false, true, "2027-01-07"]);
same(["2027-01-01", "2027-01-02", "2027-01-05", "2027-01-06", "2027-01-20"].map(function (d) { return B.dayOf(d, C); }), [1, 1, 3, 6, 6]);
same(B.season(Object.assign({}, C, { start: "2027-01-29" }), "2027-02-03").rounds.map(function (r) { return r.from; }), ["2027-01-29", "2027-01-31", "2027-02-03"], "a challenge can cross into the next month");
same([B.dayOf("2027-01-01", A), B.dayOf("2027-01-03", A)], [1, 3], "a challenge weigh-in on the 1st is not Day 3 of Hybrid A");
const c3 = [{ key: "K1", name: "Ana", group: "A", challenge: "OLD2345,RACE234" }, { key: "K2", name: "Ben", group: "D", challenge: "RACE234" }, { key: "K3", name: "Cik", group: "", challenge: "RACE234" }, { key: "K4", name: "Dan", group: "A", challenge: "" }];
const w3 = [["K1", "2026-12-30", 75], ["K1", "2027-01-01", 72], ["K1", "2027-01-03", 71], ["K1", "2027-01-06", 70.56], ["K1", "2027-01-15", 60], ["K2", "2027-01-01", 80], ["K2", "2027-01-06", 77.6], ["K3", "2027-01-06", 60], ["K4", "2027-01-01", 90], ["K4", "2027-01-06", 80]].map(function (x) { return { key: x[0], date: x[1], weight: x[2] }; });
const race = B.compute({ group: C, today: "2027-01-07", clients: c3, weekly: w3 });
same(race.boards.w, [{ key: "K2", pos: 1, pct: 3 }, { key: "K1", pos: 2, pct: 2 }], "Pre to Final only, and only people in the challenge");
same(B.compute({ group: Object.assign({}, A, { code: "A" }), today: "2027-01-07", clients: c3, weekly: w3 }).members.map(function (m) { return m.key; }), ["K1", "K4"], "they stay in their own group");
same([B.raceOf(c3[0], [C, Object.assign({}, C, { code: "OLD2345", start: "2026-12-01" })], "2027-01-02").code, B.raceOf(c3[0], [Object.assign({}, C, { start: "2027-02-01" }), Object.assign({}, C, { code: "OLD2345" })], "2027-01-02").code, B.raceOf(c3[3], [C], "2027-01-02")], ["RACE234", "OLD2345", null]);
console.log("ok");
