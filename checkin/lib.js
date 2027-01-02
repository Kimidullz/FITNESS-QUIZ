/* TPFM Weight Loss Leaderboard, shared code: API (real or demo), dates, charts, weekly summaries. */
(function () {
  const DEMO = !window.CHECKIN_API || /[?&]demo=1/.test(location.search);
  const W = {};
  W.DEMO = DEMO;
  // demo pages keep their own code/PIN/queue, so trying the demo never touches the real app on the same phone
  W.K = { key: DEMO ? "wdtci-demo-key" : "wdtci-key", pin: DEMO ? "wdtci-demo-pin" : "wdtci-pin" };
  W.demoQ = DEMO && window.CHECKIN_API ? "&demo=1" : "";   // keep ?demo=1 when we build links

  // ---------- dates (local time) ----------
  W.iso = function (d) { d = d || new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  W.parse = function (s) { const p = String(s).slice(0, 10).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); };
  W.addDays = function (s, n) { const d = W.parse(s); d.setDate(d.getDate() + n); return W.iso(d); };
  W.daysBetween = function (a, b) { return Math.round((W.parse(b) - W.parse(a)) / 864e5); };
  W.monday = function (s) { const d = W.parse(s); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return W.iso(d); };
  W.fmt = function (s, lang) {
    if (!s) return "";
    if (W.dayEvery) return W.dayFmt(s, W.dayEvery, lang);   // coaching group members see "Day 20 (Dis)", never dates
    return W.parse(s).toLocaleDateString(lang === "en" ? "en-GB" : "ms-MY", { day: "numeric", month: "short" });
  };
  W.month = function (s, lang, len) { return W.parse(String(s).slice(0, 7) + "-01").toLocaleDateString(lang === "en" ? "en-GB" : "ms-MY", { month: len || "long" }); };
  W.dayFmt = function (s, group, lang) { return "Day " + window.WDTBoard.dayOf(s, group) + " (" + W.month(s, lang, "short") + ")"; };
  // a group's weigh-in days in words: "Day 3, 7, 11 dan 15 (Season 1) dan Day 18, 22, 26 dan 30 (Season 2)"
  W.dayList = function (g, lang) {
    const and = lang === "en" ? " and " : " dan ", say = function (l) { return "Day " + l.slice(0, -1).join(", ") + and + l[l.length - 1]; }, p = window.WDTBoard.plan(g.days);
    if (p) return p.map(function (l, i) { return say(l) + (p.length > 1 ? " (Season " + (i + 1) + ")" : ""); }).join(p.length > 2 ? ", " : and);
    return say(window.WDTBoard.season({ start: "2027-01-01", every: g.every, days: g.days }, "2027-01-01").rounds.map(function (r) { return r.day; }));
  };
  W.monthYear = function (m, lang) { return W.month(m, lang) + " " + String(m).slice(0, 4); };
  W.period = function (se, lang) { return (se.part ? "Season " + se.part + ", " : "") + W.monthYear(se.month, lang); };   // "Season 2, Disember 2026"
  W.seasonDays = function (days, part, lang) { const l = window.WDTBoard.plan(days)[part - 1]; return "Day " + l[0] + (lang === "en" ? " to " : " hingga ") + l[l.length - 1]; };   // "Day 18 hingga 30"
  // the two buttons of a group with seasons, oldest first: Season 1 | Season 2, or Season 2 (Dis) | Season 1 when a new month has begun
  W.seasonTabs = function (se, lang) {
    const now = ["now", "Season " + se.part]; if (!se.prev) return [now];
    return [["prev", "Season " + se.before.slice(8) + (se.before.slice(0, 7) === se.month ? "" : " (" + W.month(se.before, lang, "short") + ")")], now];
  };
  W.num = function (v) { const n = parseFloat(v); return isNaN(n) ? null : n; };
  W.esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  // a member's coach is always written in full, "Coach Haslina" (Kimi, 24 Dec). "haslina" gets the word Coach; a short form ("CAA", "Zr", "H.") gives "" so the form asks again.
  W.coachFull = function (v, team) {
    const bare = function (x) { return String(x).replace(/^\s*coach\b\s*/i, "").replace(/\s+/g, " ").replace(/[.,]+$/, "").trim(); }, n = bare(v || ""), l = n.replace(/[^\p{L}]/gu, "");
    const known = (team || []).map(bare).filter(function (x) { return x && x.toLowerCase() === n.toLowerCase(); })[0];
    if (known) return "Coach " + known;
    if (l.length < 3 || (l.length === 3 && l === l.toUpperCase()) || (/^[a-z]+$/i.test(l) && !/[aeiouy]/i.test(l)) || /^(tak|tk|not) ?(pasti|sure|tahu|tau)$/i.test(n)) return "";
    return "Coach " + (n === n.toLowerCase() || n === n.toUpperCase() ? n.toLowerCase().replace(/(^|[\s\-])\p{L}/gu, function (c) { return c.toUpperCase(); }) : n);
  };

  // ---------- API ----------
  // When the server is full (or still on Google, about 30 phones at the same moment) some phones get turned away,
  // so the phone waits a little (every phone a different time) and asks again. Only for requests that are safe to repeat.
  const AGAIN = ["me", "board", "groupInfo", "list", "groupBoard", "allBoard", "daily", "weekly", "join", "enter", "startWeight", "fill"], WAITS = [1500, 3000, 5000, 8000, 12000];
  let waiting = 0;
  function waitbar(n) {   // a quiet line at the bottom while a phone is waiting its turn
    waiting += n; let el = document.getElementById("waitbar");
    if (!el) { if (!waiting) return; el = document.createElement("div"); el.id = "waitbar"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = waiting ? (document.documentElement.lang === "en" ? "Still loading. One moment." : "App sedang dimuatkan. Sebentar.") : "";
  }
  let sayT = 0;
  W.say = function (text) {   // something on this screen didn't work: say so for a few seconds, wherever they are
    let el = document.getElementById("saybar");
    if (!el) { el = document.createElement("div"); el.id = "saybar"; el.setAttribute("role", "alert"); document.body.appendChild(el); }
    el.textContent = text; clearTimeout(sayT); sayT = setTimeout(function () { el.textContent = ""; }, 7000);
  };
  // what a person can really weigh, eat, walk or measure. The server has the same limits (supabase/index.ts)
  W.FAIR = { weight: [25, 300], goalWeight: [25, 300], height: [100, 230], age: [10, 110], waist: [10, 250], hip: [10, 250], chest: [10, 250], arm: [10, 250], thigh: [10, 250], thighL: [10, 250], thighR: [10, 250], bodyfat: [1, 80], muscle: [1, 150], visceral: [0, 60], shakes: [0, 10], water: [0, 15], steps: [0, 100000], sleep: [0, 24], kcal: [500, 6000], protein: [10, 400] };
  W.read = function (el) { const v = String(el.value).trim().replace(",", "."); return v === "" ? null : /^-?\d*\.?\d+$|^-?\d+\.$/.test(v) ? parseFloat(v) : NaN; };   // "70,5" is 70.5, "abc" is NaN, empty is null
  // the boxes for the tape: left and right thigh each have their own (Kimi, 2 Jan 2027). "thigh" stays one number, the average of both, for the ranking, the body and check-ins from before. The server works it out the same way
  W.SIZES = ["waist", "hip", "chest", "arm", "thighL", "thighR"];
  W.size = function (row, k) { const v = W.num(row[k]); return v != null || (k !== "thighL" && k !== "thighR") || W.num(row.thighL) != null || W.num(row.thighR) != null ? v : W.num(row.thigh); };   // measured before there were two boxes: that one number counts for both
  W.twoThighs = function (rows) { return rows.some(function (w) { return W.num(w.thighL) != null || W.num(w.thighR) != null; }); };
  W.thigh = function (d, was) {   // was = the row as it is now: an old number stays when both boxes are left empty
    const v = [d.thighL, d.thighR].map(W.num).filter(function (x) { return x != null; });
    d.thigh = v.length ? Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length * 10) / 10 : was && !W.twoThighs([was]) && W.num(was.thigh) != null ? W.num(was.thigh) : "";
    return d;
  };
  W.unfair = function (k, v) { return v != null && !(v >= W.FAIR[k][0] && v <= W.FAIR[k][1]); };
  W.unpack = function (r) {   // the coach's list comes in parts, with the column names only once: { c: [names], r: [[values]] }. Empty is "" like everywhere
    const rows = function (t) { return t.r.map(function (v) { const o = {}; t.c.forEach(function (c, i) { o[c] = v[i] === null ? "" : v[i]; }); return o; }); };
    if (r.parts) { r.clients = rows(r.clients); ["daily", "weekly", "meals"].forEach(function (k) { r[k] = [].concat.apply([], r.parts.map(function (p) { return rows(p[k]); })); }); delete r.parts; }
    ["groups", "coaches"].forEach(function (k) { (r[k] || []).forEach(function (x) { Object.keys(x).forEach(function (c) { if (x[c] === null) x[c] = ""; }); }); });
    return r;
  };
  W.newId = function () { return Array.from(crypto.getRandomValues(new Uint8Array(16)), function (x) { return x.toString(16).padStart(2, "0"); }).join(""); };
  function ask(body) {
    return fetch(window.CHECKIN_API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); });
  }
  W.api = function (body) {
    if (DEMO) return Promise.resolve(demo(body));
    let turn = 0, shown = false;
    const done = function () { if (shown) { shown = false; waitbar(-1); } };
    const slow = setTimeout(function () { if (!shown) { shown = true; waitbar(1); } }, 1200);   // no blank screen: after a moment, say it is still loading
    const go = function () {
      return ask(body).then(function (r) { if (r && r.error === "busy") throw r; return r; }).catch(function (e) {
        if (AGAIN.indexOf(body.action) < 0 || turn >= WAITS.length || !navigator.onLine) { if (e && e.error) return e; throw e; }
        if (!shown) { shown = true; waitbar(1); }
        const w = WAITS[turn++];
        return new Promise(function (ok) { setTimeout(ok, w * (.4 + Math.random() * 1.2)); }).then(go);
      });
    };
    return go().then(function (r) { clearTimeout(slow); done(); return r; }, function (e) { clearTimeout(slow); done(); throw e; });
  };

  // ---------- getting in on another phone: the phone number they joined with, or the 8-letter code for personal clients (Kimi, 1 Jan 2027) ----------
  const IN = {
    ms: { tel: "Nombor telefon", telP: "Nombor yang anda isi semasa mendaftar.", code: "Kod 8 huruf", codeP: "Kod daripada coach anda.", toCode: "Guna kod 8 huruf", toTel: "Guna nombor telefon", go: "Masuk", ePhone: "Sila semak nombor telefon anda.", nokey: "Kod tidak dijumpai. Sila semak semula atau tanya coach anda.",
      nophone: "Nombor ini tidak dijumpai. Sila semak semula atau tanya coach anda.", own: "Untuk menjaga data peribadi anda, nombor ini perlu masuk dengan kod 8 huruf. Sila minta link atau kod anda daripada coach.", limit: "Terlalu banyak cubaan. Sila cuba lagi dalam 10 minit.", net: "Tiada internet. Sila cuba sebentar lagi." },
    en: { tel: "Phone number", telP: "The number you joined with.", code: "8-letter code", codeP: "The code your coach gave you.", toCode: "Use an 8-letter code", toTel: "Use my phone number", go: "Enter", ePhone: "Check your phone number.", nokey: "Code not found. Check it, or ask your coach.",
      nophone: "This number isn't in the app. Check it, or ask your coach.", own: "To protect your personal data, this number needs the 8-letter code. Ask your coach for your link or code.", limit: "Too many tries. Try again in 10 minutes.", net: "No internet. Try again in a minute." }
  };
  W.enterBox = function (box, id, lang, open) {   // open(key) -> a promise: the answer of the server, or nothing when the app is open
    const t = IN[lang], was = document.getElementById(id + "In"), old = was ? was.value : "";
    let code = was ? was.dataset.code === "1" : false;
    box.innerHTML = '<label class="f" for="' + id + 'In"></label><input id="' + id + 'In" maxlength="20" autocomplete="off"><div class="ftxt"></div><button class="btn" type="button" id="' + id + 'Btn">' + t.go + '</button><div class="saved bad" id="' + id + 'Err" role="alert"></div><button class="lk" type="button" id="' + id + 'Sw" style="background:none;border:0;color:var(--mut);font:inherit;font-size:14px;text-decoration:underline;padding-left:0"></button>';
    const inp = document.getElementById(id + "In"), btn = document.getElementById(id + "Btn"), err = document.getElementById(id + "Err"), sw = document.getElementById(id + "Sw");
    const paint = function () {
      box.firstChild.textContent = code ? t.code : t.tel; inp.nextSibling.textContent = code ? t.codeP : t.telP; sw.textContent = code ? t.toTel : t.toCode;
      inp.dataset.code = code ? "1" : ""; inp.inputMode = code ? "text" : "tel"; inp.autocapitalize = code ? "characters" : "off"; inp.placeholder = code ? "ABCD2345" : "012-345 6789"; inp.style.textTransform = code ? "uppercase" : "";
    };
    const say = function (e) { btn.disabled = false; err.textContent = e ? t[e] || t.net : ""; };
    inp.value = old; paint();
    sw.onclick = function () { code = !code; inp.value = ""; say(""); paint(); inp.focus(); };
    btn.onclick = function () {
      const v = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, ""), isCode = code || /[A-Z]/.test(v);
      if (isCode ? v.length < 6 : v.length < 9 || v.length > 15) return say(isCode ? "nokey" : "ePhone");
      btn.disabled = true; err.textContent = "";
      (isCode ? Promise.resolve({ ok: true, key: v }) : W.api({ action: "enter", phone: v })).then(function (r) { return r && r.ok ? open(r.key) : r; }).then(function (r) { say(r && !r.ok ? r.error || "net" : ""); }).catch(function () { say("net"); });
    };
    inp.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); btn.click(); } };
    return { fill: function (v, isCode) { code = !!isCode; inp.value = v; paint(); }, say: function (text) { err.textContent = text; } };
  };

  // ---------- offline queue (client saves) ----------
  const QK = DEMO ? "wdtci-demo-queue" : "wdtci-queue";
  W.queue = function () { try { return JSON.parse(localStorage.getItem(QK)) || []; } catch (e) { return []; } };
  W.enqueue = function (body) {
    const q = W.queue().filter(function (x) { return !(x.action === body.action && x.key === body.key && !x.round === !body.round && x.data && body.data && x.data.date === body.data.date); });
    q.push(body); localStorage.setItem(QK, JSON.stringify(q));
  };
  let sending = null;   // one send at a time, so a number is never sent twice
  W.flush = function () {
    if (sending) return sending.then(W.flush);
    sending = push().then(function (n) { sending = null; return n; });
    return sending;
  };
  function push(skip) {   // skip = how many the server doesn't take now. They wait, and don't hold up the ones behind them
    const n = skip || 0, q = W.queue();
    if (q.length <= n || !navigator.onLine) return Promise.resolve(q.length);
    const next = JSON.stringify(q[n]);
    return W.api(q[n]).then(function (r) {
      if (!r || r.error === "busy") return W.queue().length;
      const never = r.error === "nokey" || r.error === "weight";   // deleted member, or a number that can't be right: asking again won't help
      if (never) W.refused = r.error;
      if (!r.ok && !never) return push(n + 1);
      // only take out what was sent: a number corrected in the meantime stays in line
      localStorage.setItem(QK, JSON.stringify(W.queue().filter(function (x) { return JSON.stringify(x) !== next; })));
      return push(n);
    }).catch(function () { return W.queue().length; });
  }

  // ---------- weekly summary from daily logs ----------
  W.weeks = function (daily, weekly) {
    const map = {};
    function wk(m) { return map[m] || (map[m] = { monday: m, days: 0, shakeDays: 0, shakes: 0, water: [], steps: [], sleep: [], energy: [], workouts: 0, logs: [], check: null }); }
    daily.forEach(function (d) {
      const w = wk(W.monday(d.date));
      w.days++; w.logs.push(d);
      const sh = W.num(d.shakes) || 0; w.shakes += sh; if (sh > 0) w.shakeDays++;
      ["water", "steps", "sleep", "energy"].forEach(function (k) { const n = W.num(d[k]); if (n != null) w[k].push(n); });
      if (d.workout === "yes" || d.workout === true || d.workout === "TRUE") w.workouts++;
    });
    weekly.forEach(function (c) { const w = wk(W.monday(c.date)); if (!w.check || c.date > w.check.date) w.check = c; });
    const avg = function (a) { return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : null; };
    return Object.keys(map).sort().map(function (k) {
      const w = map[k];
      w.logs.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
      w.avgWater = avg(w.water); w.avgSteps = avg(w.steps); w.avgSleep = avg(w.sleep); w.avgEnergy = avg(w.energy);
      return w;
    });
  };
  W.streak = function (daily) {
    const set = {}; daily.forEach(function (d) { set[d.date] = 1; });
    let s = 0, day = W.iso();
    if (!set[day]) day = W.addDays(day, -1);
    while (set[day]) { s++; day = W.addDays(day, -1); }
    return s;
  };
  // 30-day waist guarantee: daily shake (proof = mealform in the group chat) + weekly check-in with photo
  W.guarantee = function (client, daily, weekly) {
    if (!client.start) return null;
    const start = String(client.start).slice(0, 10);
    const day = Math.min(30, Math.max(0, W.daysBetween(start, W.iso()) + 1));
    const end = W.addDays(start, 29);
    const checkWeeks = {};
    weekly.filter(function (c) { return c.date >= start && c.date <= end && c.photo; }).forEach(function (c) { checkWeeks[Math.min(3, Math.floor(W.daysBetween(start, c.date) / 7))] = 1; });
    const weeksDue = Math.min(4, Math.floor((day - 1) / 7));   // week 1 check-in due by day 8, etc.
    const checks = Object.keys(checkWeeks).length;
    return { day: day, checks: checks, weeksDue: weeksDue, onTrack: checks >= weeksDue, done: W.daysBetween(start, W.iso()) >= 29, end: end };
  };
  W.MIN_DAYS = 3;   // daily check-ins a week (Kimi, 16 Dec)
  W.thisWeekDays = function (daily) { const m = W.monday(W.iso()); return daily.filter(function (d) { return d.date >= m && d.date <= W.iso(); }).length; };
  // who needs a reminder: no daily check-in for 3+ days, or weekly check-in overdue (8+ days)
  W.chase = function (client, daily, weekly) {
    if (String(client.active) === "no") return null;
    if (client.group && !client.start) return null;   // joined by the group link only: the Group page chases them, not this list
    const today = W.iso();
    const since = String(client.start || client.created || today).slice(0, 10);
    if (since > today) return null;
    const lastD = daily.map(function (d) { return d.date; }).sort().pop();
    const lastW = weekly.map(function (d) { return d.date; }).sort().pop();
    const missed = lastD ? W.daysBetween(lastD, today) - 1 : W.daysBetween(since, today);   // full days missed, today not counted yet
    const wOver = lastW ? W.daysBetween(lastW, today) >= 8 : W.daysBetween(since, today) >= 2;
    const r = { daily: missed >= 3 ? missed : 0, weekly: wOver, lastD: lastD, lastW: lastW };
    return r.daily || r.weekly ? r : null;
  };
  // renewal: program end date within 14 days (or ended up to 7 days ago)
  W.renewal = function (client) {
    if (String(client.active) === "no" || !client.end) return null;
    const left = W.daysBetween(W.iso(), String(client.end).slice(0, 10));
    return left <= 14 && left >= -7 ? { left: left, end: String(client.end).slice(0, 10) } : null;
  };
  // needs attention: catch clients before they quit
  W.attention = function (client, daily, weekly) {
    if (String(client.active) === "no") return null;
    const gain = /naik|gain|tambah/i.test(client.goal || "");
    const ws = weekly.filter(function (x) { return W.num(x.weight) != null; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    const why = [];
    if (ws.length >= 3) {
      const a = W.num(ws[ws.length - 3].weight), b = W.num(ws[ws.length - 2].weight), c = W.num(ws[ws.length - 1].weight);
      if (gain ? (b < a && c < b) : (b > a && c > b)) why.push("up2");
    }
    const lastW = weekly.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).pop();
    if (lastW && W.daysBetween(lastW.date, W.iso()) <= 10 && W.num(lastW.rating) != null && W.num(lastW.rating) <= 2) why.push("rating");
    const since = W.addDays(W.iso(), -7);
    const recent = daily.filter(function (d) { return d.date > since; });
    const avg = function (k) { const v = recent.map(function (d) { return W.num(d[k]); }).filter(function (x) { return x != null; }); return v.length >= 2 ? v.reduce(function (x, y) { return x + y; }, 0) / v.length : null; };
    const sl = avg("sleep"), hu = avg("hunger"), en = avg("energy");
    if (sl != null && sl < 6) why.push("sleep");
    if (hu != null && hu >= 4) why.push("hunger");
    if (en != null && en <= 2) why.push("energy");
    return why.length ? { why: why, sleep: sl, hunger: hu, energy: en, rating: lastW && lastW.rating } : null;
  };
  // steps (or any daily number) for each day, oldest first; "x" is the day label
  W.dayBars = function (daily, from, n, field, lang) {
    const by = {}; daily.forEach(function (d) { by[d.date] = d; });
    const out = [];
    for (let i = 0; i < n; i++) {
      const day = W.addDays(from, i), v = by[day] ? W.num(by[day][field]) : null;
      const dt = W.parse(day);
      out.push({ x: dt.toLocaleDateString(lang === "en" ? "en-GB" : "ms-MY", { weekday: "short" }).slice(0, 3) + " " + dt.getDate(), y: v, label: v == null ? "–" : (v >= 1000 ? (v / 1000).toFixed(1) + "k" : String(v)), day: day });
    }
    return out;
  };
  // ---------- weight: daily weigh-ins (optional) + weekly check-ins, smoothed with a 7-day average ----------
  W.weights = function (daily, weekly) {
    const by = {};
    daily.forEach(function (d) { const v = W.num(d.weight); if (v != null) by[d.date] = v; });
    weekly.forEach(function (d) { const v = W.num(d.weight); if (v != null) by[d.date] = v; });
    return Object.keys(by).sort().map(function (k) { return { x: k, y: by[k] }; });
  };
  W.avg7 = function (series, date) {
    const from = W.addDays(date, -6), v = series.filter(function (p) { return p.x >= from && p.x <= date; }).map(function (p) { return p.y; });
    return v.length ? Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length * 10) / 10 : null;
  };
  W.trend = function (series) { return series.map(function (p) { return { x: p.x, y: W.avg7(series, p.x) }; }); };
  W.weekAvg = function (series, monday) {
    const v = series.filter(function (p) { return p.x >= monday && p.x <= W.addDays(monday, 6); }).map(function (p) { return p.y; });
    if (!v.length) return null;
    return { avg: Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length * 10) / 10, n: v.length, lo: Math.min.apply(null, v), hi: Math.max.apply(null, v) };
  };
  // this week's average weight vs last week's (weeks start on Monday)
  W.weekCompare = function (series, today) {
    const m = W.monday(today || W.iso());
    const cur = W.weekAvg(series, m), prev = W.weekAvg(series, W.addDays(m, -7));
    return { cur: cur, prev: prev, delta: cur && prev ? Math.round((cur.avg - prev.avg) * 10) / 10 : null };
  };
  // weight chart: with enough daily weigh-ins, grey dots = each weigh-in and the line = 7-day average
  W.weightChart = function (daily, weekly, o) {
    const series = W.weights(daily, weekly);
    const wk = weekly.filter(function (x) { return W.num(x.weight) != null; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).map(function (x) { return { x: x.date, y: W.num(x.weight) }; });
    if (series.length >= wk.length + 3) return { trend: true, col: W.trendCol(W.trend(series), o && o.gain), svg: W.lineChart(W.trend(series), Object.assign({}, o, { dots: series, thin: true })) };
    return { trend: false, svg: W.lineChart(wk, o) };
  };
  // ---------- body figure: a front-view outline drawn from the client's own tape measurements ----------
  // Widths come straight from the tape numbers (no exaggeration). Parts never measured are estimated from the waist and marked est.
  const BODY_K = ["chest", "waist", "hip", "thigh", "arm"];
  const BODY_R = { f: { chest: 1.1, hip: 1.22, thigh: 0.68, arm: 0.35 }, m: { chest: 1.08, hip: 1.03, thigh: 0.6, arm: 0.36 } };
  W.bodySex = function (c) { return String((c && c.sex) || "").toLowerCase().charAt(0) === "m" ? "m" : "f"; };
  W.bodyStates = function (weekly, client) {
    const sex = W.bodySex(client);
    const ws = weekly.filter(function (w) { return W.num(w.waist) != null; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    const last = {}, lastWa = {}, base = {};
    BODY_K.forEach(function (k) { const f = ws.filter(function (w) { return W.num(w[k]) != null; })[0]; base[k] = f ? { v: W.num(f[k]), wa: W.num(f.waist) } : null; });
    return ws.map(function (w) {
      const wa = W.num(w.waist), m = { waist: wa }, est = {};
      BODY_K.forEach(function (k) {
        if (k === "waist") return;
        const v = W.num(w[k]);
        if (v != null) { m[k] = v; last[k] = v; lastWa[k] = wa; return; }
        est[k] = true;
        if (last[k] != null) m[k] = last[k] * Math.pow(wa / lastWa[k], 0.5);
        else if (base[k]) m[k] = base[k].v * Math.pow(wa / base[k].wa, 0.5);
        else m[k] = wa * BODY_R[sex][k];
      });
      return { date: w.date, weight: W.num(w.weight), m: m, est: est, sex: sex };
    });
  };
  // members who weigh in without a tape: the body stands still at a normal size, no rings, and the timeline shows their kg
  W.bodyPlain = function (weekly, client) {
    const sex = W.bodySex(client), wa = sex === "m" ? 88 : 78, m = { waist: wa }, est = { waist: true };
    BODY_K.forEach(function (k) { if (k !== "waist") { m[k] = wa * BODY_R[sex][k]; est[k] = true; } });
    return weekly.filter(function (w) { return W.num(w.weight) != null; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).map(function (w) { return { date: w.date, weight: W.num(w.weight), m: m, est: est, sex: sex }; });
  };
  W.bodyAt = function (states, p) {
    const i = Math.max(0, Math.min(states.length - 1, Math.floor(p))), j = Math.min(states.length - 1, i + 1), t = p - i;
    const a = states[i], b = states[j], m = {};
    BODY_K.forEach(function (k) { m[k] = a.m[k] + (b.m[k] - a.m[k]) * t; });
    return { m: m, sex: a.sex, date: t < 0.5 ? a.date : b.date, weight: a.weight != null && b.weight != null ? a.weight + (b.weight - a.weight) * t : (t < 0.5 ? a.weight : b.weight), est: t < 0.5 ? a.est : b.est };
  };
  function bodyPath(pts, closed) {
    const n = pts.length, P = function (i) { return closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]; };
    let d = "M" + pts[0][0].toFixed(1) + " " + pts[0][1].toFixed(1);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      d += "C" + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + " " + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + " " + (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + " " + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + " " + p2[0].toFixed(1) + " " + p2[1].toFixed(1);
    }
    return d + (closed ? "Z" : "");
  }
  // geometry in px: c = centre x, top = y of head top, s = px per cm, H = height in cm
  W.bodyShape = function (m, sex, o) {
    const H = o.H, s = o.s, c = o.c, top = o.top, f = sex === "f";
    const Y = function (fr) { return top + fr * H * s; }, X = function (cm) { return cm * s; };
    const ch = m.chest * 0.32 / 2, wa = m.waist * 0.33 / 2, hi = m.hip * 0.36 / 2, th = m.thigh * 0.34, ar = m.arm * 0.32;
    const sh = m.chest * (f ? 0.205 : 0.225), neck = f ? 5.4 : 6.6;
    const knee = th * 0.52 + 1.2, calf = th * 0.55 + 1.4, ank = f ? 6 : 7;
    // left half, outer edge going down, then inner leg going up (cm offsets from centre, negative = left)
    const kneeC = -Math.max(knee / 2 + 0.6, hi * 0.45), ankC = kneeC + 0.6;
    const thOut = -hi * 0.97, thIn = Math.min(-0.4, thOut + th);
    const L = [
      [-neck, 0.138], [-neck * 1.05, 0.162], [-sh * 0.78, 0.178], [-sh, 0.195], [-ch * (f ? 0.96 : 1.04), 0.235],
      [-ch * (f ? 1.05 : 1.0), 0.275], [-(ch + wa) / 2, 0.33], [-wa, 0.385], [-(wa + hi) / 2 - 0.6, 0.44], [-hi, 0.49],
      [thOut, 0.56], [kneeC - knee / 2, 0.72], [kneeC - calf / 2 - 0.3, 0.8], [ankC - ank / 2, 0.95], [ankC - ank / 2 - 2.2, 0.99], [ankC - ank / 2 - 1.6, 1.0],
      [ankC + ank / 2 + 0.4, 1.0], [ankC + ank / 2, 0.95], [kneeC + calf / 2 - 0.6, 0.8], [kneeC + knee / 2, 0.72], [thIn, 0.58], [-0.3, 0.535]
    ];
    const R = L.slice().reverse().map(function (p) { return [-p[0], p[1]]; });
    const body = L.concat([[0, 0.528]], R).map(function (p) { return [c + X(p[0]), Y(p[1])]; });
    // arms hang beside the body with a small gap so the waist stays visible
    const arm = function (side) {
      const j = [[-sh + ar * 0.45, 0.2], [-Math.max(ch, wa + 2.2) - ar * 0.55 - 0.8, 0.385], [-Math.max(hi, wa) - ar * 0.3 - 1.6, 0.5], [-Math.max(hi, wa) - ar * 0.3 - 1.9, 0.565]];
      const wd = [ar * 1.05, ar * 0.8, ar * 0.5, ar * 0.62];
      const a = [], b = [];
      j.forEach(function (p, i) {
        const q = j[Math.min(i + 1, j.length - 1)], r = j[Math.max(i - 1, 0)];
        let dx = (q[0] - r[0]) * s, dy = (q[1] - r[1]) * H * s; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
        const px = c + side * X(p[0]), py = Y(p[1]), hw = X(wd[i]) / 2;
        a.push([px - dy * hw * side, py + dx * hw]); b.push([px + dy * hw * side, py - dx * hw]);
      });
      const tip = j[j.length - 1];
      return bodyPath(a.concat([[c + side * X(tip[0]), Y(tip[1]) + X(wd[3]) * 0.55]], b.reverse()), true);
    };
    const armOut = function (fr) {
      const j0 = Math.max(ch, wa + 2.2) + ar * 0.55 + 0.8, t = Math.max(0, Math.min(1, (fr - 0.2) / 0.185));
      const x = (sh - ar * 0.45) + (j0 - (sh - ar * 0.45)) * t, wd = ar * 1.05 + (ar * 0.8 - ar * 1.05) * t;
      return c + X(x + wd / 2);
    };
    return { body: bodyPath(body, true), arms: [arm(1), arm(-1)], head: { cx: c, cy: Y(0.068), rx: X(f ? 7.4 : 7.9), ry: X(11.2) },
      lv: { arm: Y(0.3), chest: Y(0.255), waist: Y(0.385), hip: Y(0.49), thigh: Y(0.6) }, edge: { arm: armOut(0.3), chest: armOut(0.255), waist: c + X(wa), hip: c + X(hi), thigh: c + X(hi * 0.95) } };
  };
  // arms first, body on top, so one clean outline: a wide stroke under an unstroked fill
  function bodyDraw(g, fill, stroke, sw, dash) {
    const parts = function (st) { return '<path d="' + g.arms[0] + '"' + st + '/><path d="' + g.arms[1] + '"' + st + '/><path d="' + g.body + '"' + st + '/><ellipse cx="' + g.head.cx.toFixed(1) + '" cy="' + g.head.cy.toFixed(1) + '" rx="' + g.head.rx.toFixed(1) + '" ry="' + g.head.ry.toFixed(1) + '"' + st + "/>"; };
    return (stroke ? "<g>" + parts(' fill="none" stroke="' + stroke + '" stroke-width="' + (sw * 2) + '" stroke-linejoin="round"' + (dash ? ' stroke-dasharray="' + dash + '"' : "")) + "</g>" : "") + "<g>" + parts(' fill="' + fill + '"') + "</g>";
  }
  // the change since the start drawn 3 times bigger, so it can be seen on a phone (same curve as shapeKey in the 3D viewer). Labels always use the real cm.
  const FULL = { chest: 12, arm: 6, waist: 18, hip: 15, thigh: 10 };
  function bigger(m, from) {
    const r = {};
    BODY_K.forEach(function (k) { const x = (from[k] - m[k]) / FULL[k] * 3; r[k] = from[k] - FULL[k] * (x < 0 ? Math.max(x, -0.6) : x <= 0.8 ? x : 0.8 + 0.55 * (1 - Math.exp(-(x - 0.8) / 0.55))); });
    return r;
  }
  // o: { H (height cm), lang, names {chest,waist,hip,thigh,arm}, labels: true, w, h, big (draw the change 3x) }
  W.bodySvg = function (now, start, o) {
    o = o || {};
    const w = o.w || 320, h = o.h || 400, H = o.H || (now.sex === "m" ? 170 : 158), top = 14, s = (h - top - 12) / H, c = o.labels === false ? w / 2 : 98;
    const gn = W.bodyShape(o.big && start ? bigger(now.m, start.m) : now.m, now.sex, { H: H, s: s, c: c, top: top });
    let svg = '<svg viewBox="0 0 ' + w + " " + h + '" class="bodyfig" role="img" aria-label="' + W.esc(o.label || "") + '">';
    if (start) {
      const gs = W.bodyShape(start.m, start.sex, { H: H, s: s, c: c, top: top });
      // red band = what's gone: start shape (amber edge, red fill) under the current shape
      // gaining clients: the bigger shape is "now", so the band is what they built
      svg += o.gain ? bodyDraw(gn, "#4a3a0a", "#f4f4f4", 1.5, "") + bodyDraw(gs, "#3E3E4A", "#F5B700", 1.4, "5 4") : bodyDraw(gs, "#8f2a2e", "#FFC53D", 1.8, "") + bodyDraw(gn, "#3E3E4A", "#f4f4f4", 1.5, "");
    } else svg += bodyDraw(gn, "#3E3E4A", "#f4f4f4", 1.5, "");
    if (o.labels !== false && start) {
      const nm = o.names || {};
      let lastY = -99;
      ["arm", "chest", "waist", "hip", "thigh"].sort(function (a, b) { return gn.lv[a] - gn.lv[b]; }).forEach(function (k) {
        if ((now.est && now.est[k]) || (start.est && start.est[k])) return;
        const d = Math.round((now.m[k] - start.m[k]) * 10) / 10;
        let y = gn.lv[k]; if (y - lastY < 42) y = lastY + 42; lastY = y;
        const x0 = gn.edge[k] + 3, lx = 196;
        svg += '<line x1="' + x0.toFixed(1) + '" y1="' + gn.lv[k].toFixed(1) + '" x2="' + (lx - 6) + '" y2="' + y.toFixed(1) + '" stroke="#cfcfd6" stroke-width="1.3"/>';
        svg += '<text x="' + lx + '" y="' + (y - 3).toFixed(1) + '" class="bl">' + W.esc(nm[k] || k) + '</text><text x="' + lx + '" y="' + (y + 14).toFixed(1) + '" class="bv">' + (d < 0 ? "↓ " : d > 0 ? "↑ " : "") + Math.abs(d) + " cm</text>";
      });
    }
    return svg + "</svg>";
  };
  // ---------- 3D body: replaces the drawing once it has loaded. The drawing stays if the phone can't show 3D ----------
  const VIEWER = new URL("viewer/", document.currentScript.src).href;
  const ZONE3D = { dada: "chest", lengan: "arm", pinggang: "waist", pinggul: "hip", peha: "thigh" };
  let viewerJs = null;
  function loadViewer() {
    if (!viewerJs) viewerJs = new Promise(function (ok, no) {
      const c = navigator.connection, gl = document.createElement("canvas").getContext("webgl2");
      if (!gl || (c && c.saveData)) return no();
      const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext();
      const s = document.createElement("script"); s.src = VIEWER + "body-viewer.js?v=3";   // raise v with every new build: the phone keeps this file
      s.onload = ok;
      s.onerror = function () { viewerJs = null; s.remove(); no(); };
      document.head.appendChild(s);
    });
    return viewerJs;
  }
  // calls done(view) when the body is on screen, or done(null) to keep the drawing
  function body3d(box, start, first, o, done) {
    const cm = function (m) { const r = {}; Object.keys(ZONE3D).forEach(function (z) { r[z] = m[ZONE3D[z]]; }); return r; };
    const props = function (cur) { return { currentCm: cm(cur.m), estimated: Object.keys(ZONE3D).filter(function (z) { return cur.est[ZONE3D[z]] || start.est[ZONE3D[z]]; }) }; };
    loadViewer().then(function () {
      if (!box.isConnected) return;
      let over = false;
      const view = window.WDTBody.mount(box, Object.assign(props(first), { gender: start.sex === "m" ? "male" : "female", baselineCm: cm(start.m), turn: { deg: 40 }, lang: o.lang === "en" ? "en" : "ms", assetBase: VIEWER, height: 350, showLabels: o.labels3d !== false,
        style: { background: "transparent" },
        onTurn: o.onTurn,
        onState: function (ok) { if (over) return; over = true; if (ok) done({ update: function (cur, jump) { view.update(Object.assign(props(cur), { instant: !!jump })); }, turn: function (deg) { view.update({ turn: { deg: deg } }); }, unmount: view.unmount }); else { setTimeout(view.unmount); done(null); } } }));
      box._view = view;
    }).catch(function () { done(null); });
  }
  // interactive card: 3D stage, timeline through every check-in with play and pause, starting size as a see-through shell
  W.bodyCard = function (el, states, o) {
    o = o || {};
    const old = el.querySelector(".body3d"), en = o.lang === "en";
    if (old && old._view) old._view.unmount();
    if (el._stop) el._stop();
    el.classList.remove("is3d");
    if (!states.length) { el.innerHTML = '<div class="empty">' + W.esc(o.none || "") + "</div>"; return; }
    const n = states.length, start = states[0], end = n - 1, plain = !!start.est.waist;
    const PLAY = '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>', PAUSE = '<rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/>';   // Lucide play, pause
    const at100 = function (i) { return "left:calc(11px + (100% - 22px) * " + (i / Math.max(1, end)).toFixed(4) + ")"; };
    const views = [[0, en ? "Front" : "Depan"], [40, en ? "Angled" : "Serong"], [90, en ? "Side" : "Sisi"]];
    el.innerHTML = '<div class="bodywrap"><div class="bodysvg"></div><div class="body3d"></div></div>' +
      '<div class="gseg bview" id="bview">' + views.map(function (v) { return '<button type="button" data-v="' + v[0] + '"' + (v[0] === 40 ? ' class="on"' : "") + ">" + v[1] + "</button>"; }).join("") + "</div>" +
      '<div class="bodycap"></div>' +
      (n > 1 ? '<div class="bodyctl"><button type="button" class="bplay"></button>' + (plain ? "" : '<button type="button" class="bhold" aria-pressed="false"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg><span></span></button>') + '</div><div class="btime"><i class="btrack"></i>' + (n <= 20 ? states.map(function (_, i) { return '<i class="btick" style="' + at100(i) + '"></i>'; }).join("") : "") + '<input type="range" class="brange" min="0" max="' + end * 100 + '" value="' + end * 100 + '" aria-label="' + W.esc(o.week || "") + '"></div>' +
        '<div class="bends"><span>' + W.esc(W.fmt(start.date, o.lang)) + "</span><span>" + W.esc(W.fmt(states[end].date, o.lang)) + "</span></div>" : "") +
      (n > 1 && !plain && !o.gain ? '<div class="key bkey"><span><i class="ghost"></i>' + (en ? "What's gone" : "Yang sudah hilang") + '</span><span><i class="now"></i>' + (en ? "Current" : "Sekarang") + "</span></div>" : "") +
      '<p class="sm mut" style="margin:8px 0 0">' + W.esc(plain ? o.plain || "" : n > 1 ? o.note || "" : o.one || "") + (n > 1 && !plain ? " " + (en ? "The cm numbers are exact. The change in the picture is drawn 3 times bigger so it's easy to see." : "Nombor cm adalah tepat. Perubahan pada gambar dibesarkan 3 kali supaya mudah dilihat.") : "") + '<span class="k3d"> ' + (en ? "Drag sideways to turn it." : "Seret ke tepi untuk memusingkannya.") + "</span></p>";
    let view = null, at = end, raf = 0;
    const q = function (s) { return el.querySelector(s); }, box = q(".bodysvg"), cap = q(".bodycap"), rng = q(".brange"), play = q(".bplay"), track = q(".btrack"), ticks = el.querySelectorAll(".btick"), vs = q(".bview"), hold = q(".bhold");
    const diff = function (a, b, u) { const d = Math.round((b - a) * 10) / 10; return d ? '<em class="' + ((o.gain ? d > 0 : d < 0) ? "good" : "") + '">' + (d < 0 ? "−" : "+") + Math.abs(d).toFixed(1) + " " + u + "</em>" : ""; };
    const draw = function (p, jump) {
      const cur = W.bodyAt(states, p), wk = Math.round(p), s = states[wk];
      at = p;
      if (view) view.update(cur, jump); else box.innerHTML = W.bodySvg(cur, n > 1 ? start : null, Object.assign({}, o, { big: true }));
      cap.innerHTML = "<div><b>" + W.esc(W.fmt(s.date, o.lang)) + "</b><small>" + W.esc((o.weekL || "").replace("{n}", wk + 1)) + (plain ? "" : " · " + W.esc(o.waistL || "") + " " + s.m.waist + " cm") + "</small></div>" + (s.weight != null ? "<div><b>" + s.weight + " kg</b>" + (o.fromKg ? diff(o.fromKg, s.weight, "kg") : wk && start.weight != null ? diff(start.weight, s.weight, "kg") : "") + "</div>" : "");
      if (track) { track.style.setProperty("--p", end ? p / end : 1); ticks.forEach(function (x, i) { x.classList.toggle("on", i <= p + .01); }); }
      if (hold) { const s0 = p < .01; if (hold.getAttribute("aria-pressed") !== String(s0) || !hold.lastChild.textContent) { hold.setAttribute("aria-pressed", s0); hold.lastChild.textContent = s0 ? (en ? "Back to Current" : "Kembali ke Sekarang") : (en ? "Hold for Start" : "Tahan untuk lihat Mula"); } }
    };
    const icon = function (on) { if (!play) return; play.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" stroke="none" aria-hidden="true">' + (on ? PAUSE : PLAY) + "</svg>"; play.setAttribute("aria-label", on ? (en ? "Pause" : "Jeda") : o.play || "Play"); };
    const stop = el._stop = function () { cancelAnimationFrame(raf); raf = 0; icon(false); };
    const anim = function () {   // from where the slider is, or from the start when it is at the end
      stop();
      const from = at >= end - .01 ? 0 : at, dur = Math.min(900 + end * 600, 8000) * (end - from) / end; let t0 = 0;
      icon(true);
      const step = function (t) {
        if (!el.isConnected) return; t0 = t0 || t;
        const k = Math.min(1, (t - t0) / dur), p = from + (end - from) * k; rng.value = Math.round(p * 100); draw(p);
        if (k < 1) raf = requestAnimationFrame(step); else stop();
      };
      raf = requestAnimationFrame(step);
    };
    draw(end); icon(false);
    const pick = function (deg) { vs.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", Math.abs(Math.abs(deg) - b.dataset.v) < 20); }); if (window.WDTUI) window.WDTUI.segs(el); };
    vs.onclick = function (e) { const b = e.target.closest("button"); if (b && view) { view.turn(+b.dataset.v); pick(+b.dataset.v); } };
    const still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const open3d = function () {
      body3d(q(".body3d"), start, W.bodyAt(states, at), Object.assign({}, o, { labels3d: n > 1 && !plain, onTurn: pick }), function (v) {
        if (v) { view = v; el.classList.add("is3d"); draw(at); }
        if (n > 1 && !still && !raf && at >= end - .01) setTimeout(function () { if (!raf && at >= end - .01 && el.isConnected) anim(); }, 250);
      });
    };
    // loaded only when the card is on screen, so nobody downloads 3D they don't look at
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); open3d(); } }, { threshold: 0.3 });
      io.observe(el);
    }
    if (n > 1) {
      rng.oninput = function () { stop(); draw(rng.value / 100); };
      play.onclick = function () { if (raf) stop(); else anim(); };
      // flip between the first check-in and the latest: hold it and let go, or tap once to stay on the first and again to come back
      if (hold) {
        let t0 = 0, was = false;
        const flip = function (first) { stop(); rng.value = first ? 0 : end * 100; draw(first ? 0 : end, true); };
        hold.onpointerdown = function (e) { if (e.button) return; t0 = Date.now(); was = at < .01; try { hold.setPointerCapture(e.pointerId); } catch (x) {} flip(!was); };
        hold.onpointerup = hold.onpointercancel = function (e) { if (!t0) return; const long = Date.now() - t0 > 350; t0 = 0; if (long || e.type === "pointercancel") flip(false); };
        hold.onclick = function (e) { if (!e.detail) flip(at >= .01); };   // keyboard
        hold.oncontextmenu = function (e) { e.preventDefault(); };
      }
    }
  };
  // photo compare: drag to wipe between two check-in photos, or side by side; pick any two weeks
  // o: { start, now, one, none, lang, wipe, side, pickA, pickB, wait, err, fetch(a, b) -> Promise }
  W.photoCompare = function (el, r, o) {
    o = o || {};
    let mode = "wipe";
    const capTxt = function (p) {
      const bits = [W.fmt(p.date, o.lang)];
      if (W.num(p.weight) != null) bits.push(p.weight + " kg");
      if (W.num(p.waist) != null) bits.push((o.lang === "en" ? "waist " : "pinggang ") + p.waist + " cm");
      return bits.join(" · ");
    };
    const render = function () {
      if (!r || !r.first) { el.innerHTML = '<div class="empty">' + W.esc(o.none || "") + "</div>"; return; }
      if (!r.last) { el.innerHTML = W.photoPair(r, o); return; }
      const list = r.list || [];
      const opt = function (sel) { return list.map(function (x) { return '<option value="' + W.esc(x.date) + '"' + (x.date === sel ? " selected" : "") + ">" + W.esc(W.fmt(x.date, o.lang)) + (W.num(x.weight) != null ? " · " + x.weight + " kg" : "") + "</option>"; }).join(""); };
      let h = '<div class="seg phmode"><button type="button" data-m="wipe"' + (mode === "wipe" ? ' class="on"' : "") + ">" + W.esc(o.wipe || "") + '</button><button type="button" data-m="side"' + (mode === "side" ? ' class="on"' : "") + ">" + W.esc(o.side || "") + "</button></div>";
      if (mode === "wipe") {
        h += '<div class="wipe"><img draggable="false" src="' + W.esc(r.last.img) + '" alt="' + W.esc(o.now || "") + '"><div class="wtop"><img draggable="false" src="' + W.esc(r.first.img) + '" alt="' + W.esc(o.start || "") + '"></div><i class="wline"></i>' +
          '<span class="wtag l">' + W.esc(o.start || "") + '</span><span class="wtag r">' + W.esc(o.now || "") + '</span><input type="range" class="wr" min="0" max="100" value="50" aria-label="' + W.esc(o.wipe || "") + '"></div>' +
          '<div class="wcap"><div><b>' + W.esc(o.start || "") + "</b><br>" + W.esc(capTxt(r.first)) + '</div><div style="text-align:right"><b>' + W.esc(o.now || "") + "</b><br>" + W.esc(capTxt(r.last)) + "</div></div>";
      } else h += W.photoPair(r, o);
      if (list.length > 2 && o.fetch) h += '<div class="grid2 phpick"><label class="sm mut">' + W.esc(o.pickA || "") + '<select class="pa">' + opt(r.first.date) + '</select></label><label class="sm mut">' + W.esc(o.pickB || "") + '<select class="pb">' + opt(r.last.date) + "</select></label></div>";
      el.innerHTML = h;
      el.querySelectorAll(".phmode button").forEach(function (b) { b.onclick = function () { mode = b.dataset.m; render(); }; });
      const wr = el.querySelector(".wr");
      if (wr) {
        const set = function () { const v = wr.value; el.querySelector(".wtop").style.clipPath = "inset(0 " + (100 - v) + "% 0 0)"; el.querySelector(".wline").style.left = v + "%"; };
        wr.oninput = set; set();
        // drag anywhere on the photo (touch or mouse); the hidden range keeps keyboard access
        const wp = el.querySelector(".wipe");
        const mv = function (e) { const b = wp.getBoundingClientRect(); wr.value = Math.max(0, Math.min(100, Math.round((e.clientX - b.left) / b.width * 100))); set(); };
        wp.onpointerdown = function (e) { e.preventDefault(); wp.setPointerCapture(e.pointerId); mv(e); wp.onpointermove = mv; };
        wp.onpointerup = wp.onpointercancel = function () { wp.onpointermove = null; };
      }
      const pa = el.querySelector(".pa"), pb = el.querySelector(".pb");
      if (pa) pa.onchange = pb.onchange = function () {
        if (pa.value === pb.value) return;
        const a = pa.value < pb.value ? pa.value : pb.value, b = pa.value < pb.value ? pb.value : pa.value;
        el.style.opacity = ".6";
        o.fetch(a, b).then(function (x) { el.style.opacity = ""; if (x && x.ok) { r = x; render(); } }).catch(function () { el.style.opacity = ""; });
      };
    };
    render();
  };
  // progress photos side by side: first check-in photo vs the latest one
  W.photoPair = function (r, o) {
    o = o || {};
    if (!r || !r.first) return '<div class="empty">' + W.esc(o.none || "") + "</div>";
    const cap = function (p, title) {
      const bits = [W.fmt(p.date, o.lang)];
      if (W.num(p.weight) != null) bits.push(p.weight + " kg");
      if (W.num(p.waist) != null) bits.push((o.lang === "en" ? "waist " : "pinggang ") + p.waist + " cm");
      return '<figure><img src="' + W.esc(p.img) + '" alt="' + W.esc(title) + '" loading="lazy"><figcaption><b>' + W.esc(title) + "</b><br>" + W.esc(bits.join(" · ")) + "</figcaption></figure>";
    };
    if (!r.last || r.last.date === r.first.date) return '<div class="pair one">' + cap(r.first, o.start || "") + '</div><p class="sm mut" style="margin:8px 0 0">' + W.esc(o.one || "") + "</p>";
    return '<div class="pair">' + cap(r.first, o.start || "") + cap(r.last, o.now || "") + "</div>";
  };
  W.NSV = ["clothes", "energy", "sleep", "compliment", "craving", "strength", "mood"];
  // "kalau konsisten" forecast from the client's own pace (last 3-4 weekly check-ins)
  W.forecast = function (weekly, field, o) {
    o = o || {};
    const pts = weekly.filter(function (x) { return W.num(x[field]) != null; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).slice(-4);
    if (pts.length < 2) return { why: "few" };
    const t0 = W.parse(pts[0].date).getTime();
    const xs = pts.map(function (p) { return (W.parse(p.date).getTime() - t0) / (7 * 864e5); }), ys = pts.map(function (p) { return W.num(p[field]); });
    const n = xs.length, mx = xs.reduce(function (a, b) { return a + b; }) / n, my = ys.reduce(function (a, b) { return a + b; }) / n;
    let num = 0, den = 0; for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) * (xs[i] - mx); }
    if (!den) return { why: "few" };
    let rate = num / den;                         // per week
    const want = o.gain ? 1 : -1;
    if (rate * want <= 0.02) return { why: "flat", rate: rate };
    const cap = o.cap || 1;
    if (Math.abs(rate) > cap) rate = cap * want;
    const last = pts[pts.length - 1], lv = W.num(last[field]);
    const at = function (wk) {
      let v = lv + rate * wk;
      if (o.goal != null && (o.gain ? v > o.goal : v < o.goal)) v = o.goal;
      return { x: W.addDays(last.date, wk * 7), y: Math.round(v * 10) / 10 };
    };
    return { rate: Math.round(rate * 100) / 100, from: { x: last.date, y: lv }, w4: at(4), w8: at(8) };
  };

  // ---------- charts (SVG, no library) ----------
  // one meaning for each colour, same as the boxes: green = the change we want, light grey = not yet. Red stays for buttons and the brand
  W.trendCol = function (pts, gain) { const d = pts.length > 1 ? pts[pts.length - 1].y - pts[0].y : 0; return (gain ? d > 0 : d < 0) ? "#22C55E" : "#C9C9D1"; };
  W.lineChart = function (pts, o) {
    o = o || {};
    pts = pts.filter(function (p) { return p.y != null; });
    const w = 340, h = o.h || 170, pl = 38, pr = 14, pt = 16, pb = 26;
    if (pts.length === 0) return '<div class="empty">' + W.esc(o.empty || "—") + "</div>";
    const proj = o.proj && o.proj.w8 ? [o.proj.from, o.proj.w4, o.proj.w8] : null;
    let ys = pts.map(function (p) { return p.y; });
    if (o.goal != null) ys = ys.concat([o.goal]);
    const dots = (o.dots || []).filter(function (p) { return p.y != null; });
    if (dots.length) ys = ys.concat(dots.map(function (p) { return p.y; }));
    if (proj) ys = ys.concat(proj.map(function (p) { return p.y; }));
    let lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys);
    const pad = Math.max((hi - lo) * 0.15, o.minPad || 1);
    lo -= pad; hi += pad;
    const xs = pts.map(function (p) { return W.parse(p.x).getTime(); });
    let x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs.concat(proj ? [W.parse(proj[2].x).getTime()] : []));
    if (x0 === x1) { x0 -= 3 * 864e5; x1 += 3 * 864e5; }
    const X = function (t) { return pl + (t - x0) / (x1 - x0) * (w - pl - pr); };
    const Y = function (v) { return pt + (hi - v) / (hi - lo) * (h - pt - pb); };
    const col = W.trendCol(pts, o.gain);
    let s = '<svg viewBox="0 0 ' + w + " " + h + '" class="chart" role="img" aria-label="' + W.esc(o.label || "") + '">';
    for (let i = 0; i <= 3; i++) {
      const v = lo + (hi - lo) * i / 3, y = Y(v);
      s += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + y + '" y2="' + y + '" class="grid"/><text x="' + (pl - 6) + '" y="' + (y + 4) + '" class="ax" text-anchor="end">' + v.toFixed(o.dp == null ? 1 : o.dp) + "</text>";
    }
    if (o.goal != null) s += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + Y(o.goal) + '" y2="' + Y(o.goal) + '" class="goal"/><text x="' + pl + 4 + '" y="' + (Y(o.goal) - 5) + '" class="ax">' + W.esc(o.goalLabel || "goal") + " " + o.goal + "</text>";
    dots.forEach(function (p) { s += '<circle cx="' + X(W.parse(p.x).getTime()).toFixed(1) + '" cy="' + Y(p.y).toFixed(1) + '" r="2.4" fill="#6a6a6a" class="pt"><title>' + W.esc(W.fmt(p.x, o.lang)) + ": " + p.y + (o.unit || "") + "</title></circle>"; });
    const path = pts.map(function (p, i) { return (i ? "L" : "M") + X(xs[i]).toFixed(1) + " " + Y(p.y).toFixed(1); }).join(" ");
    s += '<path class="ln" d="' + path + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
    pts.forEach(function (p, i) { if ((o.thin || pts.length > 14) && i !== pts.length - 1) return; s += '<circle class="pt" cx="' + X(xs[i]) + '" cy="' + Y(p.y) + '" r="4" fill="' + (i === pts.length - 1 ? col : "#141419") + '" stroke="' + col + '" stroke-width="2"><title>' + W.esc(W.fmt(p.x, o.lang)) + ": " + p.y + (o.unit || "") + "</title></circle>"; });
    if (proj) {
      const px = proj.map(function (p) { return X(W.parse(p.x).getTime()).toFixed(1) + " " + Y(p.y).toFixed(1); });
      s += '<path class="late" d="M' + px.join(" L") + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-dasharray="4 5" opacity=".55"/>';
      s += '<text x="' + (w - pr) + '" y="' + (Y(proj[2].y) + 16) + '" class="ax late" text-anchor="end">~' + proj[2].y + (o.unit || "") + "</text>";
    }
    const last = pts[pts.length - 1];
    // the newest number is big, so it sits above every part of the line it would cover
    const vx = Math.min(X(xs[xs.length - 1]), w - pr - 4), vl = vx - String(last.y + (o.unit || "")).length * 10 - 4;
    const vy = pts.reduce(function (m, p, i) {
      const a = X(xs[i]), b = i ? X(xs[i - 1]) : a; if (a < vl) return m;
      return Math.min(m, Y(p.y), b < vl && a > b ? Y(p.y) + (Y(pts[i - 1].y) - Y(p.y)) * (a - vl) / (a - b) : Y(p.y));
    }, Y(last.y));
    s += '<text x="' + vx + '" y="' + Math.max(14, vy - 10) + '" class="val pt" text-anchor="end">' + last.y + (o.unit || "") + "</text>";
    s += '<text x="' + pl + '" y="' + (h - 6) + '" class="ax">' + W.esc(W.fmt(pts[0].x, o.lang)) + '</text><text x="' + (w - pr) + '" y="' + (h - 6) + '" class="ax" text-anchor="end">' + W.esc(W.fmt(proj ? proj[2].x : last.x, o.lang)) + "</text>";
    return s + "</svg>";
  };
  // the weights behind the two Progress cards and the coach's result poster, oldest first.
  // how: "month" (latest month), "30" (last 30 days) or "all" (whole program, from the starting weight the member typed)
  W.kg = function (v) { return String(Math.round(v * 100) / 100); };
  W.recPts = function (client, weekly, how) {
    const l = weekly.filter(function (w) { return W.num(w.weight) != null; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).map(function (w) { return { x: w.date, y: W.num(w.weight) }; });
    if (!l.length) return l;
    const z = l[l.length - 1];
    if (how === "month") return l.filter(function (p) { return p.x.slice(0, 7) === z.x.slice(0, 7); });
    if (how === "30") return l.filter(function (p) { return W.daysBetween(p.x, z.x) <= 30; });
    let r = l;
    if (W.num(client.startWeight) > 0) { const d = String(client.startMonth || "") + "-01"; r = [{ x: d.length === 10 && d < l[0].x ? d : W.addDays(l[0].x, -1), y: W.num(client.startWeight), own: true }].concat(l); }
    // months or years: one point a month, the last weight of that month
    if (W.daysBetween(r[0].x, z.x) > 75) r = r.filter(function (p, i) { return !i || i === r.length - 1 || r[i + 1].x.slice(0, 7) !== p.x.slice(0, 7); });
    return r;
  };
  // which points get their number written next to them: the first, the last, and any in between with room
  W.recLabels = function (xs, room) {
    const n = xs.length - 1, r = [0]; for (let i = 1; i < n; i++) if (xs[i] - xs[r[r.length - 1]] >= room && xs[n] - xs[i] >= room) r.push(i);
    if (n) r.push(n); return r;
  };
  // highest point of the line from x to its end
  W.recTop = function (X, Y, x) {
    let m = Y[Y.length - 1]; for (let i = X.length - 1; i > 0; i--) { if (X[i] < x) break; m = Math.min(m, X[i - 1] >= x ? Y[i - 1] : Y[i] + (Y[i - 1] - Y[i]) * (X[i] - x) / (X[i] - X[i - 1])); } return m;
  };
  W.GAP = 45;   // longer than this without a weigh-in: dashed line
  W.recChart = function (pts, o) {
    if (pts.length < 2) return "";
    const col = W.trendCol(pts, o.gain), w = 340, h = 190, pl = 24, pr = 24, pt = 34, pb = 34, T = function (p) { return W.parse(p.x).getTime(); }, t0 = T(pts[0]), t1 = T(pts[pts.length - 1]), long = W.daysBetween(pts[0].x, pts[pts.length - 1].x) > 75, n = pts.length - 1;
    const ys = pts.map(function (p) { return p.y; }), hi = Math.max.apply(null, ys), lo = Math.min.apply(null, ys), span = Math.max(hi - lo, 1);
    const X = pts.map(function (p) { return pl + (T(p) - t0) / (t1 - t0 || 1) * (w - pl - pr); }), Y = pts.map(function (p) { return pt + (hi - p.y) / span * (h - pt - pb); }), f = function (v) { return v.toFixed(1); };
    const name = function (p) { return p.own || long ? W.month(p.x, o.lang, "short") + " " + p.x.slice(0, 4) : W.fmt(p.x, o.lang); };
    let s = '<svg viewBox="0 0 ' + w + " " + h + '" class="chart recC" role="img" aria-label="' + W.esc(o.label + ": " + pts.map(function (p) { return name(p) + " " + W.kg(p.y) + " kg"; }).join(", ")) + '">';
    s += '<path class="late" d="M' + X.map(function (x, i) { return f(x) + " " + f(Y[i]); }).join("L") + "L" + f(X[n]) + " " + (h - pb + 8) + "L" + f(X[0]) + " " + (h - pb + 8) + 'Z" fill="' + col + '" opacity=".12"/><line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + (h - pb + 8) + '" y2="' + (h - pb + 8) + '" class="grid"/>';
    for (let i = 1; i <= n; i++) s += '<line class="ln" x1="' + f(X[i - 1]) + '" y1="' + f(Y[i - 1]) + '" x2="' + f(X[i]) + '" y2="' + f(Y[i]) + '" stroke="' + col + '" stroke-width="3" stroke-linecap="round"' + (W.daysBetween(pts[i - 1].x, pts[i].x) > W.GAP ? ' stroke-dasharray="2 7"' : "") + "/>";
    X.forEach(function (x, i) { s += '<circle class="pt" cx="' + f(x) + '" cy="' + f(Y[i]) + '" r="' + (i === n ? 6 : 4.5) + '" fill="' + (i === n ? col : "#141419") + '" stroke="' + (i === n ? "#141419" : col) + '" stroke-width="2"/>'; });
    const top = W.recTop(X, Y, w - 6 - W.kg(pts[n].y).length * 10.5);   // the newest number sits above the part of the line it would cover
    W.recLabels(X, 44).forEach(function (i) { const e = !i || i === n, steep = !e && W.recTop(X.slice(0, i + 1), Y.slice(0, i + 1), X[i] - 16) < Y[i] - 9; s += '<text x="' + f(e ? (i ? w - 6 : 6) : steep ? X[i] - 4 : X[i]) + '" y="' + f((i === n ? top : Y[i]) - 13) + '" class="rv pt' + (e ? " e" : "") + '" text-anchor="' + (e ? (i ? "end" : "start") : steep ? "start" : "middle") + '">' + W.kg(pts[i].y) + "</text>"; });
    s += '<text x="6" y="' + (h - 6) + '" class="rx">' + W.esc(name(pts[0])) + '</text><text x="' + (w - 6) + '" y="' + (h - 6) + '" class="rx" text-anchor="end">' + W.esc(name(pts[n])) + "</text>";
    return s + "</svg>";
  };
  // small weight line for the Home card
  W.spark = function (pts) {
    if (pts.length < 3) return "";
    const w = 300, h = 110, ys = pts.map(function (p) { return p.y; }), lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys), T = function (p) { return W.parse(p.x).getTime(); }, t0 = T(pts[0]), t1 = T(pts[pts.length - 1]);
    const at = function (p) { return ((T(p) - t0) / (t1 - t0 || 1) * (w - 16) + 6).toFixed(1) + " " + (8 + (hi - p.y) / (hi - lo || 1) * (h - 18)).toFixed(1); };
    const e = at(pts[pts.length - 1]).split(" ");
    return '<svg class="spark" viewBox="0 0 ' + w + " " + h + '" aria-hidden="true"><path d="M' + pts.map(at).join("L") + '" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="' + e[0] + '" cy="' + e[1] + '" r="8" fill="currentColor"/></svg>';
  };
  W.barChart = function (bars, o) {
    o = o || {};
    if (!bars.length) return '<div class="empty">' + W.esc(o.empty || "—") + "</div>";
    const w = 340, h = o.h || 150, pl = 8, pr = 8, pt = 18, pb = 24;
    const max = Math.max(o.max || 0, Math.max.apply(null, bars.map(function (b) { return b.y || 0; }))) || 1;
    const bw = (w - pl - pr) / bars.length;
    let s = '<svg viewBox="0 0 ' + w + " " + h + '" class="chart" role="img" aria-label="' + W.esc(o.label || "") + '">';
    if (o.target) { const ty = pt + (1 - o.target / max) * (h - pt - pb); s += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + ty + '" y2="' + ty + '" class="goal"/>'; }
    bars.forEach(function (b, i) {
      const v = b.y || 0, bh = v / max * (h - pt - pb), x = pl + i * bw + bw * 0.18, y = h - pb - bh;
      const now = o.hi != null ? i === o.hi : i === bars.length - 1;   // this week / today stands out, the rest recede
      s += '<rect x="' + x + '" y="' + y + '" width="' + bw * 0.64 + '" height="' + Math.max(bh, 1) + '" rx="4" fill="' + (now ? "#FF5A60" : "#4a4a4a") + '"><title>' + W.esc(b.x) + ": " + (b.label != null ? b.label : (o.dp ? v.toFixed(o.dp) : Math.round(v))) + "</title></rect>";
      s += '<text x="' + (x + bw * 0.32) + '" y="' + (y - 4) + '" class="val sm" text-anchor="middle">' + (b.label != null ? b.label : (o.dp ? v.toFixed(o.dp) : Math.round(v))) + "</text>";
      if (bars.length < 8 || (bars.length - 1 - i) % 2 === 0) s += '<text x="' + (x + bw * 0.32) + '" y="' + (h - 7) + '" class="ax bx" text-anchor="middle">' + W.esc(b.x) + "</text>";   // 8 weeks: every second date, so they don't run into each other
    });
    return s + "</svg>";
  };

  // ---------- image to small JPEG (for weekly photo) ----------
  W.shrink = function (file, max) {
    max = max || 1000;
    return new Promise(function (res, rej) {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        res(c.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = rej; img.src = url;
    });
  };

  // ---------- ranking list: gold, silver, bronze, then Top 10 ----------
  // rows: { pos, name, tag, lines: [small text], pct, small, me }. extra: my own row when I'm further down.
  W.tier = function (pos) { return pos <= 3 ? "g" + pos : pos <= 10 ? "t10" : ""; };
  W.ranks = function (rows, extra) {
    let last = "";
    const pair = rows.filter(function (x) { return x.pos === 2 || x.pos === 3; }).length === 2;   // No. 2 and 3 stand side by side
    const arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="→"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>';   // Lucide arrow-right
    const li = function (x, i) {
      const k = W.tier(x.pos), head = k !== last && k === "t10" ? '<li class="tier t10"><b>Top 10</b></li>' : ""; last = k;
      return head + '<li class="rk ' + k + (x.me ? " me" : "") + (pair && (k === "g2" || k === "g3") ? " half" : "") + (x.name.length > 14 ? " long" : "") + '"' + (x.who ? ' data-who="' + W.esc(x.who) + '"' : "") + ' style="--i:' + i + '"><b class="pos">' + x.pos + '</b><div class="nm"><b>' + W.esc(x.name) + (x.tag ? ' <span class="tagme">' + W.esc(x.tag) + "</span>" : "") + "</b>" + (x.lines || []).map(function (l) { return "<small>" + W.esc(l).replace(" → ", arrow) + "</small>"; }).join("") + '</div><div class="pc">' + (x.small ? "<b>" + W.esc(x.small) + "</b><small>−" + x.pct.toFixed(1) + "%</small>" : "<b>−" + x.pct.toFixed(1) + "%</b>") + "</div></li>";   // kg first and big: older members read it most easily
    };
    return '<ol class="rks">' + rows.map(li).join("") + (extra ? '<li class="gapdots" aria-hidden="true">···</li>' + li(extra, rows.length) : "") + "</ol>";
  };

  // ---------- demo backend (localStorage) ----------
  const DK = "wdtci-demo-db14";
  function db() {
    let d; try { d = JSON.parse(localStorage.getItem(DK)); } catch (e) {}
    if (d && d.seeded && W.daysBetween(d.seeded, W.iso()) > 3) d = null;   // sample dates follow today, so refresh old ones
    if (!d) { d = seed(); seedGroup(d); d.seeded = W.iso(); localStorage.setItem(DK, JSON.stringify(d)); }
    return d;
  }
  function save(d) { localStorage.setItem(DK, JSON.stringify(d)); }
  function seed() {
    const start = W.addDays(W.iso(), -24);
    const d = { Coaches: [{ name: "Zara", pin: "1111", role: "coach", active: "yes" }, { name: "Mel", pin: "2222", role: "coach", active: "yes" }], Clients: [{ key: "BAIK4567", name: "Hafiz (contoh)", coach: "Mel", start: W.addDays(W.iso(), -9), end: W.addDays(W.iso(), 51), sex: "m", age: 38, height: 170, goal: "Turun 8kg", goalWeight: 80, kcal: 1900, protein: 130, water: 3, steps: 8000, active: "yes", created: W.iso() }, { key: "DEMO2026", name: "Aina (contoh)", coach: "Zara", phone: "60120000000", end: W.addDays(start, 29), start: start, sex: "f", age: 31, height: 158, goal: "Turun 5kg, pinggang kecil", goalWeight: 64, kcal: 1500, protein: 100, water: 2.5, steps: 8000, active: "yes", created: start }], Daily: [], Weekly: [] };
    const meals = [["Shake", "Nasi + ayam bakar + sayur", "Ikan + sayur", "Epal"], ["Shake", "Mee sup", "Nasi separuh + ayam + sayur", "Yogurt"], ["Roti telur", "Nasi campur", "Shake", "Kacang"]];
    for (let i = 0; i <= 24; i++) {
      if (i % 9 === 5) continue;
      const m = meals[i % 3];
      d.Daily.push({ key: "DEMO2026", date: W.addDays(start, i), shakes: i % 7 === 3 ? 1 : 2, breakfast: m[0], lunch: m[1], dinner: m[2], snacks: m[3], water: 1.8 + (i % 4) * 0.3, steps: 5200 + (i * 173) % 4800, weight: i % 3 === 2 ? "" : Math.round((69.8 - i * 0.08 + Math.sin(i * 1.7) * 0.35) * 10) / 10, workout: i % 2 ? "yes" : "no", workoutNote: i % 2 ? "jalan 30 min" : "", sleep: 6 + (i % 3) * 0.5, energy: 3 + (i % 3), hunger: 2 + (i % 2), notes: "" });
    }
    [[0, 69.8, 88], [7, 69.0, 86.5], [14, 68.4, 85.5], [21, 67.9, 84]].forEach(function (x) {
      d.Weekly.push({ key: "DEMO2026", date: W.addDays(start, x[0]), weight: x[1], height: 158, age: 31, waist: x[2], hip: 102 - x[0] / 7, chest: Math.round((92 - x[0] / 14) * 10) / 10, arm: Math.round((30 - x[0] / 21) * 10) / 10, thigh: 58 - x[0] / 14, bodyfat: "", muscle: "", visceral: "", photo: "demo", wins: "Konsisten shake", struggles: "Hujung minggu makan luar", rating: 4, coachNote: x[0] && x[0] < 21 ? "Bagus. Teruskan jalan kaki selepas makan." : "", nsv: x[0] ? "clothes,energy" : "",
        aiDraft: x[0] === 21 ? "Aina, pinggang anda turun lagi 1.5 cm minggu ini kepada 84 cm. Dari mula, sudah turun ~4 cm. Berat juga turun ~0.5 kg. Anda minum shake hampir setiap hari, dan itu yang membawa hasil ini. Minggu hadapan, fokus pada hujung minggu: apabila makan di luar, pilih nasi separuh dengan lauk bakar. Teruskan." : "" });
    });
    d.Meals = [];
    const mf = [["Shake 2 kali, nasi + ayam bakar + sayur, ikan + sayur, epal", 1290, 95], ["Shake pagi, mee sup, nasi separuh + ayam + sayur, yogurt, teh tarik", 1420, 78], ["Roti telur, nasi campur ayam, shake malam, kacang", 1560, 82]];
    for (let i = 17; i <= 24; i++) { if (i % 9 === 5 || i === 21) continue; const x = mf[i % 3]; d.Meals.push({ key: "DEMO2026", date: W.addDays(start, i), text: x[0], kcal: x[1], protein: x[2], items: "[]", tip: i % 3 === 1 ? "Teh tarik ~150 kcal. Cuba teh O kurang manis." : "Protein makan malam rendah. Tambah ikan atau telur.", by: "Zara" }); }
    // a client who needs attention (weight up 2 weeks, poor sleep, low rating)
    const s2 = W.addDays(W.iso(), -30);
    d.Clients.push({ key: "FARA7788", name: "Farah (contoh)", coach: "Kimi", phone: "", start: s2, end: W.addDays(s2, 89), sex: "f", age: 42, height: 155, goal: "Turun 6kg", goalWeight: 66, kcal: 1500, protein: 100, water: 2.5, steps: 7000, active: "yes", created: s2 });
    [[0, 72.4, 94], [7, 71.6, 93], [14, 71.9, 93], [21, 72.3, 93.5], [28, 72.6, 93.5]].forEach(function (x, i) {
      d.Weekly.push({ key: "FARA7788", date: W.addDays(s2, x[0]), weight: x[1], waist: x[2], height: 155, age: 42, photo: i < 4 ? "demo" : "", rating: i === 4 ? 2 : 3, wins: "", struggles: i === 4 ? "Kerja syif malam, penat" : "", nsv: "",
        aiDraft: i === 4 ? "Farah, minggu ini berat anda naik ~0.3 kg dan tidur anda ~5 jam sahaja. Syif malam memang memenatkan, jadi kita pilih satu perkara dahulu. Minggu hadapan, cuba tidur 6 jam pada hari cuti, dan bawa shake semasa kerja malam. Isi check-in sekurang-kurangnya 3 kali supaya saya boleh membantu dengan lebih tepat." : "" });
    });
    for (let i = 20; i <= 29; i += 2) d.Daily.push({ key: "FARA7788", date: W.addDays(s2, i), weight: Math.round((72.2 + (i - 20) * 0.05 + Math.cos(i) * 0.3) * 10) / 10, shakes: 1, water: 1.5, steps: 4000, workout: "no", sleep: 5, energy: 2, hunger: 4 });
    // a client who lost a lot: 26 weeks, 84.6 to 66.2 kg
    const s3 = W.addDays(W.iso(), -183), M = 26;
    d.Clients.push({ key: "SURIA184", name: "Suria (contoh)", coach: "Kimi", phone: "", start: s3, end: W.addDays(W.iso(), 60), sex: "f", age: 36, height: 160, goal: "Turun 20kg", goalWeight: 64, kcal: 1500, protein: 110, water: 2.5, steps: 8000, active: "yes", created: s3 });
    for (let i = 0; i <= M; i++) {
      const f = 1 - Math.pow(1 - i / M, 1.35), wob = i && i < M ? Math.sin(i * 2.3) : 0, v = function (a, b, k) { return Math.round((a - (a - b) * f + wob * k) * 10) / 10; };
      d.Weekly.push({ key: "SURIA184", date: W.addDays(s3, i * 7), weight: v(84.6, 66.2, 0.3), height: 160, age: 36, waist: v(104, 86, 0.3), hip: v(116, 102, 0.2), chest: v(108, 97, 0.2), arm: v(37, 31.5, 0.1), thigh: v(68, 59, 0.2), photo: i % 4 === 0 || i === M ? "demo" : "", wins: "", struggles: "", rating: 4, nsv: i > 2 ? "clothes,energy" : "", coachNote: i === M - 1 ? "Pinggang turun lagi. Kekalkan shake pagi dan jalan kaki." : "", aiDraft: "-" });
    }
    for (let i = 0; i < 21; i++) if (i % 6 !== 4) d.Daily.push({ key: "SURIA184", date: W.addDays(W.iso(), i - 21), shakes: 2, water: 2.2 + (i % 3) * 0.2, steps: 7400 + (i * 311) % 3200, workout: i % 2 ? "yes" : "no", workoutNote: i % 2 ? "jalan 30 min" : "", sleep: 7, energy: 4, hunger: 2, weight: "" });
    return d;
  }
  // sample coaching groups with made-up members: last month finished + this month running
  function seedGroup(d) {
    const B = window.WDTBoard; if (!B) return;
    const today = W.iso(), pm = W.parse(today.slice(0, 7) + "-01"); pm.setMonth(pm.getMonth() - 1);
    d.Groups = [["CONTOH1", "Hybrid Coaching A", "3,7,11,15|18,22,26,30"], ["CONTOH2", "Hybrid Coaching B", "3,7,12,17|18,22,27,31"], ["CONTOH3", "Hybrid Coaching D", "2,6,11,15|17,21,26,30"], ["CONTOH4", "GenZ Coaching", ""]].map(function (x) { return { code: x[0], name: x[1], coach: "Kimi", start: W.iso(pm), every: 5, days: x[2], show: "kg", active: "yes", created: W.iso(pm) }; });
    d.Coaches.push({ name: "Semua coach", pin: "8888", role: "coach", active: "yes" });
    // name, sex, height, start weight, [waist, hip, chest, arm, thigh], % weight a month, % size a month, rounds skipped
    const P = [["Linda Wong", "f", 160, 71.4, [89, 103, 95, 31, 59], 2.6, 2.2, []], ["Siti Aminah Yusof", "f", 156, 78.2, [96, 108, 101, 33, 62], 3.4, 2.4, []], ["Mohd Faizal Rahman", "m", 172, 94.6, [104, 107, 110, 36, 61], 3.9, 3.1, []],
      ["Kavitha Raj", "f", 161, 69.8, [86, 101, 94, 30, 58], 2.1, 2.9, []], ["Azman Harun", "m", 168, 88.3, [101, 104, 107, 35, 58], 2.9, 1.8, [3]], ["Nurul Huda Ismail", "f", 154, 65.7, [84, 99, 91, 29, 56], 1.7, 1.9, []],
      ["Jason Lim", "m", 175, 91.2, [99, 105, 108, 36, 60], 1.4, 1.2, []], ["Rosnah Kassim", "f", 152, 73.9, [94, 106, 99, 32, 60], 1.1, 1.5, [2]], ["Farid Osman", "m", 170, 86.4, [98, 102, 105, 34, 57], 2.3, 0, []],
      ["Hana Zulkifli", "f", 158, 67.1, [85, 100, 92, 30, 57], 0.6, 0.9, []], ["Sofia Rahim", "f", 157, 70.5, [88, 102, 95, 31, 59], -0.8, -0.3, []], ["Amir Hakim", "m", 171, 84.9, [96, 101, 104, 34, 57], 2.0, 1.6, []],
      ["Balqis Nordin", "f", 159, 72.8, [90, 104, 96, 31, 60], 2.4, 2.0, [], 1], ["Khairul Anuar", "m", 173, 96.1, [105, 108, 111, 37, 62], 3.1, 2.5, [], 1], ["Priya Nair", "f", 160, 68.3, [85, 100, 93, 30, 57], 1.9, 1.7, [], 1], ["Suraya Ali", "f", 155, 75.6, [95, 106, 99, 32, 61], 1.3, 1.1, [2], 1], ["Hafizul Zaman", "m", 169, 87.7, [99, 103, 106, 35, 58], 2.7, 2.1, [], 1],
      ["Ken Tan", "m", 176, 93.4, [100, 106, 109, 36, 61], 2.2, 1.6, [], 2], ["Fatin Nabila", "f", 158, 70.2, [87, 102, 94, 31, 58], 2.8, 2.6, [], 2], ["Zulaikha Omar", "f", 153, 67.5, [86, 100, 92, 30, 57], 1.5, 1.4, [], 2], ["Rizal Mansor", "m", 170, 90.8, [102, 105, 108, 36, 59], 1.9, 1.5, [3], 2],
      ["Irfan Danish", "m", 174, 82.6, [91, 99, 102, 33, 56], 2.9, 2.3, [], 3], ["Alya Sofea", "f", 161, 66.4, [80, 98, 90, 29, 55], 1.8, 1.9, [], 3], ["Jia Hui", "f", 163, 67.9, [81, 99, 91, 29, 56], 2.3, 1.7, [], 3], ["Haziq Iman", "m", 172, 88.5, [96, 104, 106, 35, 59], 3.2, 2.4, [], 3], ["Danial Rayyan", "m", 169, 79.8, [90, 98, 101, 33, 55], 1.2, 1.0, [], 3]];
    const g = d.Groups[0], months = [g.start.slice(0, 7), today.slice(0, 7)], r1 = function (v) { return Math.round(v * 10) / 10; };
    const OLD = { 0: { startWeight: 82.6, startMonth: String(+today.slice(0, 4) - 1) + "-02" }, 2: { startWeight: 108.4, startMonth: String(+today.slice(0, 4) - 1) + "-09" } };   // two who have been here long before the app
    P.forEach(function (p, i) {
      const key = i ? "GRUP" + (2340 + i) : "LINDA234";
      d.Clients.push(Object.assign({ key: key, name: p[0], coach: "", phone: "6012000" + (1000 + i), sex: p[1], height: p[2], group: d.Groups[p[8] || 0].code, under: ["Kimi", "Zara", "Mel"][i % 3], active: "yes", created: g.start }, OLD[i] || {}));
      let w = p[3], z = 1;
      months.forEach(function (m, mi) {
        const se = B.season(d.Groups[p[8] || 0], today, m), n = se.rounds.length;
        se.rounds.forEach(function (rd, ri) {
          const day = W.addDays(rd.from, i % 3 === 0 ? 1 : 0), date = day > rd.to ? rd.to : day, cur = mi === 1 && ri === se.cur;
          if (date > today || p[7].indexOf(ri) >= 0 || (cur && (i === 0 || i === 7 || i === 10))) return;   // Linda (your sample phone) still has to fill in this round
          const f = ri / (n - 1), wob = ri ? Math.sin(i * 2 + ri * 1.9) * 0.12 : 0;
          const row = { key: key, date: date, weight: r1(w * (1 - p[5] / 100 * f) + wob), aiDraft: "-" };
          if (i !== 8) B.PARTS.forEach(function (k, j) { row[k] = r1(p[4][j] * z * (1 - p[6] / 100 * f * (j === 0 ? 1.5 : 0.85))); });
          if (row.thigh && mi) { row.thighL = r1(row.thigh + 0.4); row.thighR = r1(row.thigh - 0.4); }   // last month they measured one thigh
          d.Weekly.push(row);
        });
        w *= 1 - p[5] / 100; z *= 1 - p[6] / 100;
      });
    });
    const a = d.Clients.filter(function (c) { return c.key === "DEMO2026"; })[0]; if (a) a.group = g.code;
  }
  function demoGroup(d, code) { return (d.Groups || []).filter(function (g) { return g.code === String(code || "").toUpperCase().trim(); })[0] || null; }
  function demoFull(d, g, month, whole) { return window.WDTBoard.compute({ group: g, today: W.iso(), month: month, whole: whole, clients: d.Clients, weekly: d.Weekly }); }
  function demoBoard(d, c, month) { const g = c.group ? demoGroup(d, c.group) : null; if (!g || g.active === "no") return null; const v = window.WDTBoard.view(demoFull(d, g, month), c.key); v.many = d.Groups.length > 1; return v; }
  function demoAll(d, month) { return window.WDTBoard.all((d.Groups || []).filter(function (g) { return g.active !== "no"; }).map(function (g) { return demoFull(d, g, month, true); })); }
  function demoRound(d, key, raw) {
    const row = { date: raw.date, weight: raw.weight }; W.SIZES.concat("thigh").forEach(function (k) { row[k] = raw[k]; });
    if (!d.Weekly.some(function (x) { return x.key === key && x.date === raw.date; })) row.aiDraft = "-";
    upsert(d.Weekly, key, row);
  }
  function demoKey(n) { const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; let k = ""; for (let i = 0; i < n; i++) k += abc[Math.floor(Math.random() * abc.length)]; return k; }
  function demoPhone(v) { v = String(v || "").replace(/\D/g, "").replace(/^00/, ""); return v.charAt(0) === "0" ? "6" + v : /^1\d{8,9}$/.test(v) ? "60" + v : v; }
  function demoEnter(d, r) {
    const p = demoPhone(r.phone), c = d.Clients.filter(function (x) { return x.phone && demoPhone(x.phone) === p && x.active !== "no"; })[0];
    return !c ? { ok: false, error: "nophone" } : c.coach || d.Weekly.some(function (w) { return w.key === c.key && w.photo; }) ? { ok: false, error: "own" } : { ok: true, key: c.key };
  }
  function demoJoin(d, r) {
    const g = demoGroup(d, r.g); if (!g || g.active === "no") return { ok: false, error: "nogroup" };
    let c;
    if (r.key) { c = d.Clients.filter(function (x) { return x.key === r.key; })[0]; if (!c) return { ok: false, error: "nokey" }; c.group = g.code; }
    else {
      const x = r.data || {}, ph = demoPhone;
      if (d.Clients.some(function (y) { return y.phone && ph(y.phone) === ph(x.phone); })) return { ok: false, error: "dup" };
      c = { key: demoKey(8), name: x.name, coach: "", sex: x.sex, height: x.height, phone: ph(x.phone), group: g.code, under: x.under || "", active: "yes", created: W.iso() };
      if (x.start0) { c.startWeight = x.start0.weight; c.startMonth = x.start0.month; }
      d.Clients.push(c);
    }
    if (r.week) demoRound(d, c.key, r.week);
    save(d); return { ok: true, key: c.key };
  }
  function upsert(t, key, data) {
    const rows = t.filter(function (r) { return r.key === key && r.date === data.date; });
    if (rows.length) Object.assign(rows[0], data); else t.push(Object.assign({ key: key }, data));
  }
  // demo only: a rough keyword estimate (the real one is done by the Sheet script)
  const FOODS = [["shake", 210, 18], ["nasi lemak", 650, 18], ["nasi", 300, 6], ["ayam", 250, 25], ["ikan", 180, 22], ["telur", 80, 7], ["roti canai", 300, 6], ["roti", 250, 7], ["mee", 450, 14], ["teh tarik", 150, 3], ["kopi", 90, 2], ["sayur", 60, 2], ["susu", 120, 8], ["epal", 80, 0], ["pisang", 100, 1], ["kuih", 150, 2], ["yogurt", 100, 6], ["kacang", 160, 7]];
  function demoMeal(text, lang) {
    const items = []; let left = text.toLowerCase();
    FOODS.forEach(function (f) { if (left.indexOf(f[0]) >= 0) { items.push({ meal: "", food: f[0], kcal: f[1], protein: f[2] }); left = left.split(f[0]).join(" "); } });
    const k = items.reduce(function (a, b) { return a + b.kcal; }, 0), p = items.reduce(function (a, b) { return a + b.protein; }, 0);
    return { text: text, kcal: k, protein: p, items: JSON.stringify(items), tip: lang === "en" ? "Demo estimate from key words only." : "Anggaran demo, ikut perkataan je." };
  }
  // demo only: a fixed-pattern reply draft (the real one is written by the Sheet script)
  function demoDraft(c, w, lang) {
    const first = String(c.name).split(" ")[0], en = lang === "en";
    return en
      ? first + ", thanks for checking in. Your weight this week is " + w.weight + " kg and your waist " + w.waist + " cm. Next week, focus on 3 daily check-ins and your shake every morning. Keep going."
      : first + ", terima kasih check-in. Berat anda minggu ini " + w.weight + " kg, pinggang " + w.waist + " cm. Minggu hadapan, fokus pada 3 check-in harian dan shake setiap pagi. Teruskan.";
  }
  // demo only: a stand-in "photo" drawn from that week's measurements
  function demoPhoto(st, label) {
    const cv = document.createElement("canvas"); cv.width = 360; cv.height = 480;
    const g = cv.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 480);
    gr.addColorStop(0, "#3a332c"); gr.addColorStop(1, "#211d19"); g.fillStyle = gr; g.fillRect(0, 0, 360, 480);
    if (st) {
      const sh = W.bodyShape(st.m, st.sex, { H: 160, s: 430 / 160, c: 180, top: 26 });
      g.fillStyle = "#b98f72"; sh.arms.forEach(function (a) { g.fill(new Path2D(a)); });
      g.fill(new Path2D(sh.body)); g.beginPath(); g.ellipse(sh.head.cx, sh.head.cy, sh.head.rx, sh.head.ry, 0, 0, 7); g.fill();
      g.fillStyle = "#2f4f77"; g.save(); g.beginPath(); g.rect(0, sh.lv.chest - 34, 360, 120); g.clip(); g.fill(new Path2D(sh.body)); g.restore();
      g.fillStyle = "#2b3346"; g.save(); g.beginPath(); g.rect(0, sh.lv.hip - 22, 360, 150); g.clip(); g.fill(new Path2D(sh.body)); g.restore();
    }
    g.fillStyle = "#fffc"; g.font = "bold 15px sans-serif"; g.textAlign = "center"; g.fillText(label, 180, 470);
    return cv.toDataURL("image/jpeg", 0.8);
  }
  function demoPhotos(c, d, r) {
    const ws = d.Weekly.filter(function (x) { return x.key === c.key && x.photo; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    if (ws.length < 1) return { ok: true, first: null, last: null, list: [] };
    const at = function (dt) { return ws.filter(function (x) { return x.date === dt; })[0]; };
    const a = (r && r.a && at(r.a)) || ws[0], b = (r && r.b && at(r.b)) || ws[ws.length - 1];
    const sts = W.bodyStates(d.Weekly.filter(function (x) { return x.key === c.key; }), c);
    const pick = function (x) { return { date: x.date, weight: x.weight, waist: x.waist, img: demoPhoto(sts.filter(function (q) { return q.date === x.date; })[0], "demo " + x.date) }; };
    return { ok: true, list: ws.map(function (x) { return { date: x.date, weight: x.weight, waist: x.waist }; }), first: pick(a), last: a === b ? null : pick(b) };
  }
  function demo(r) {
    const d = db();
    const c = d.Clients.filter(function (x) { return x.key === String(r.key || "").toUpperCase().trim(); })[0];
    if (r.action === "photos" && !r.pin) return c ? demoPhotos(c, d, r) : { ok: false, error: "nokey" };
    if (r.action === "readSteps") return c ? { ok: true, steps: 8432 } : { ok: false, error: "nokey" };   // demo: pretend we read the screenshot
    if (r.action === "groupInfo") { const g = demoGroup(d, r.g); return g && g.active !== "no" ? { ok: true, group: g, coaches: ["Kimi"].concat(d.Coaches.filter(function (x) { return x.active !== "no" && !/^(semua|all)\b/i.test(x.name); }).map(function (x) { return x.name; })), season: window.WDTBoard.season(g, W.iso()) } : { ok: false, error: "nogroup" }; }
    if (r.action === "join") return demoJoin(d, r);
    if (r.action === "enter") return demoEnter(d, r);
    if (["me", "daily", "weekly", "board", "wipeAsk", "startWeight"].indexOf(r.action) >= 0) {
      if (!c) return { ok: false, error: "nokey" };
      if (r.action === "startWeight") { c.startWeight = r.data.weight; c.startMonth = r.data.month; save(d); return { ok: true }; }
      if (r.action === "wipeAsk") { c.wipe = r.on ? W.iso() : ""; save(d); return { ok: true, wipe: c.wipe }; }
      if (r.action === "board" && r.all) return { ok: true, all: window.WDTBoard.allView(demoAll(d, r.month), c.key) };
      if (r.action === "board") return { ok: true, board: demoBoard(d, c, r.month) };
      if (r.action === "weekly" && r.round) { demoRound(d, c.key, r.data); save(d); return { ok: true }; }
      if (r.action === "me") return { ok: true, smart: true, board: demoBoard(d, c), client: Object.assign({}, c, { phone: undefined, note: undefined }), daily: d.Daily.filter(function (x) { return x.key === c.key; }), weekly: d.Weekly.filter(function (x) { return x.key === c.key; }).map(function (x) { return Object.assign({}, x, { aiDraft: undefined }); }) };
      const data = Object.assign({}, r.data); delete data.coachNote;
      if (r.action === "weekly") data.aiDraft = demoDraft(c, data, r.lang);
      if (r.action === "weekly") data.photo = r.photo ? "demo" : (d.Weekly.filter(function (x) { return x.key === c.key && x.date === data.date; })[0] || {}).photo || "";
      upsert(r.action === "daily" ? d.Daily : d.Weekly, c.key, data); save(d);
      return { ok: true };
    }
    const pin = String(r.pin || "");
    const co = d.Coaches.filter(function (x) { return x.pin === pin && x.active !== "no"; })[0];
    const me = pin === "1234" ? { name: "Kimi", role: "admin" } : co ? { name: co.name, role: co.role } : null;
    if (!me) return { ok: false, error: "pin" };
    const admin = me.role === "admin";
    const mine = function (x) { return x && (admin || x.coach === me.name || (!!x.group && !x.coach)); };
    if (r.action === "list") {
      const cl = d.Clients.filter(mine), keys = {}; cl.forEach(function (x) { keys[x.key] = 1; });
      return { ok: true, smart: true, me: me, groups: d.Groups || [], coaches: d.Coaches.map(function (x) { return admin ? x : { name: x.name, role: x.role, active: x.active }; }), clients: cl,
        daily: d.Daily.filter(function (x) { return keys[x.key]; }), weekly: d.Weekly.filter(function (x) { return keys[x.key]; }), meals: (d.Meals || []).filter(function (x) { return keys[x.key]; }) };
    }
    if (r.action === "addGroup") {
      const g = Object.assign({ start: W.iso(), every: 5, show: "kg", coach: me.name }, r.data, { code: demoKey(7), active: "yes", created: W.iso() }); if (!g.name) return { ok: false, error: "name" };
      (d.Groups = d.Groups || []).push(g); save(d); return { ok: true, code: g.code };
    }
    if (r.action === "allBoard") return { ok: true, all: demoAll(d, r.month) };
    if (r.action === "editGroup" || r.action === "groupBoard") {
      const g = demoGroup(d, r.g); if (!g) return { ok: false, error: "nogroup" };
      if (r.action === "groupBoard") return { ok: true, full: demoFull(d, g, r.month) };
      if (!admin && (r.data || {}).active != null) return { ok: false, error: "admin" };
      Object.assign(g, r.data, { code: g.code }); save(d); return { ok: true };
    }
    if (r.action === "fill") {
      if (r.key && !mine(c)) return { ok: false, error: "nokey" };
      const j = r.key ? { ok: true, key: c.key } : demoJoin(d, { g: r.g, data: r.data }); if (!j.ok) return j;
      if (r.key && (r.data || {}).start0) { c.startWeight = r.data.start0.weight; c.startMonth = r.data.start0.month; }
      (r.rounds || []).forEach(function (x) { upsert(d.Weekly, j.key, Object.assign(d.Weekly.some(function (w) { return w.key === j.key && w.date === x.date; }) ? {} : { aiDraft: "-" }, x)); });
      save(d); return j;
    }
    if (r.action === "addClient") {
      const k = demoKey(8);
      const data = Object.assign({}, r.data); if (!admin || !data.coach) data.coach = me.name;
      d.Clients.push(Object.assign(data, { key: k, active: "yes", created: W.iso() })); save(d);
      return { ok: true, key: k };
    }
    if (r.action === "editClient") { if (!mine(c) && !(c && c.group && Object.keys(r.data).join() === "group")) return { ok: false, error: "nokey" }; const data = Object.assign({}, r.data); if (!admin) delete data.coach; Object.assign(c, data, { key: c.key }); save(d); return { ok: true }; }
    if (r.action === "photos") return mine(c) ? demoPhotos(c, d, r) : { ok: false, error: "nokey" };
    if (r.action === "meal") {
      if (!mine(c)) return { ok: false, error: "nokey" };
      d.Meals = d.Meals || [];
      const old = d.Meals.filter(function (x) { return x.key === c.key && x.date === r.date; })[0];
      const text = ((old && !r.replace ? old.text + "\n" : "") + String(r.text || "")).trim();
      if (!text && !r.photo) return { ok: false, error: "empty" };
      const row = Object.assign({ key: c.key, date: r.date, by: me.name }, demoMeal(text || "shake", r.lang));
      if (old) Object.assign(old, row); else d.Meals.push(row);
      save(d); return { ok: true, meal: row };
    }
    if (r.action === "note") { if (!mine(c)) return { ok: false, error: "nokey" }; upsert(d.Weekly, c.key, { date: r.date, coachNote: r.note }); save(d); return { ok: true }; }
    if (!admin) return { ok: false, error: "admin" };
    if (r.action === "wipe") {
      if (!c) return { ok: false, error: "nokey" };
      ["Daily", "Weekly", "Meals", "Clients"].forEach(function (n) { d[n] = (d[n] || []).filter(function (x) { return x.key !== c.key; }); }); save(d);
      return { ok: true, left: 0 };
    }
    const newPin = function () { let p; do { p = String(Math.floor(100000 + Math.random() * 900000)); } while (d.Coaches.some(function (x) { return x.pin === p; })); return p; };
    if (r.action === "addCoach") {
      const name = String((r.data || {}).name || "").trim();
      if (!name) return { ok: false, error: "name" };
      if (name.toLowerCase() === "kimi" || d.Coaches.some(function (x) { return x.name.toLowerCase() === name.toLowerCase(); })) return { ok: false, error: "exists" };
      const p = newPin(); d.Coaches.push({ name: name, pin: p, role: (r.data || {}).role === "admin" ? "admin" : "coach", active: "yes" }); save(d);
      return { ok: true, pin: p };
    }
    if (r.action === "editCoach") {
      const x = d.Coaches.filter(function (y) { return y.name === r.name; })[0]; if (!x) return { ok: false, error: "nocoach" };
      const dd = r.data || {};
      if (dd.active) x.active = dd.active === "no" ? "no" : "yes";
      if (dd.role) x.role = dd.role === "admin" ? "admin" : "coach";
      if (dd.newPin) x.pin = newPin();
      save(d); return { ok: true, pin: dd.newPin ? x.pin : undefined };
    }
    return { ok: false, error: "unknown action" };
  }

  window.WDT = W;
})();
