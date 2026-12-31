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
// Day 1 on the 3rd: people see Day 1, 5, 10, the dates are 2 later
const GZ = { start: "2027-01-01", every: 5, days: "3" };
same(B.season(GZ, "2027-01-03").rounds.map(function (r) { return r.day + "=" + r.from.slice(5) + ".." + r.to.slice(5); }), ["1=01-03..01-06", "5=01-07..01-11", "10=01-12..01-16", "15=01-17..01-21", "20=01-22..01-26", "25=01-27..01-31"]);
same(["2026-12-31", "2027-01-02", "2027-01-03", "2027-01-07"].map(function (d) { return B.season(GZ, d).cur; }), [-1, -1, 0, 1]);
same(["2027-01-01", "2027-01-06", "2027-01-07", "2027-02-28"].map(function (d) { return B.dayOf(d, GZ); }), [1, 1, 5, 25]);
same([B.cleanDays("3"), B.cleanDays("1"), B.cleanDays(" 3 "), B.cleanDays("25"), B.season(GZ, "2027-01-03").part], ["3", "", "3", "", 0]);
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
console.log("ok");
