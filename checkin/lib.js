/* WDT Check-in shared code: API (real or demo), dates, charts, weekly summaries. */
(function () {
  const DEMO = !window.CHECKIN_API || /[?&]demo=1/.test(location.search);
  const W = {};
  W.DEMO = DEMO;

  // ---------- dates (local time) ----------
  W.iso = function (d) { d = d || new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  W.parse = function (s) { const p = String(s).slice(0, 10).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); };
  W.addDays = function (s, n) { const d = W.parse(s); d.setDate(d.getDate() + n); return W.iso(d); };
  W.daysBetween = function (a, b) { return Math.round((W.parse(b) - W.parse(a)) / 864e5); };
  W.monday = function (s) { const d = W.parse(s); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return W.iso(d); };
  W.fmt = function (s, lang) {
    if (!s) return "";
    return W.parse(s).toLocaleDateString(lang === "en" ? "en-GB" : "ms-MY", { day: "numeric", month: "short" });
  };
  W.num = function (v) { const n = parseFloat(v); return isNaN(n) ? null : n; };
  W.esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };

  // ---------- API ----------
  W.api = function (body) {
    if (DEMO) return Promise.resolve(demo(body));
    return fetch(window.CHECKIN_API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); });
  };

  // ---------- offline queue (client saves) ----------
  const QK = "wdtci-queue";
  W.queue = function () { try { return JSON.parse(localStorage.getItem(QK)) || []; } catch (e) { return []; } };
  W.enqueue = function (body) {
    const q = W.queue().filter(function (x) { return !(x.action === body.action && x.data && body.data && x.data.date === body.data.date); });
    q.push(body); localStorage.setItem(QK, JSON.stringify(q));
  };
  W.flush = function () {
    const q = W.queue();
    if (!q.length || !navigator.onLine) return Promise.resolve(q.length);
    const next = q[0];
    return W.api(next).then(function (r) {
      if (r && r.ok) { localStorage.setItem(QK, JSON.stringify(W.queue().slice(1))); return W.flush(); }
      return W.queue().length;
    }).catch(function () { return W.queue().length; });
  };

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
  // weight chart: with enough daily weigh-ins, grey dots = each weigh-in and the yellow line = 7-day average
  W.weightChart = function (daily, weekly, o) {
    const series = W.weights(daily, weekly);
    const wk = weekly.filter(function (x) { return W.num(x.weight) != null; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).map(function (x) { return { x: x.date, y: W.num(x.weight) }; });
    if (series.length >= wk.length + 3) return { trend: true, svg: W.lineChart(W.trend(series), Object.assign({}, o, { dots: series, thin: true })) };
    return { trend: false, svg: W.lineChart(wk, o) };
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
    const col = "#FFD200";   // one data colour everywhere (quiet design): yellow = your numbers
    let s = '<svg viewBox="0 0 ' + w + " " + h + '" class="chart" role="img" aria-label="' + W.esc(o.label || "") + '">';
    for (let i = 0; i <= 3; i++) {
      const v = lo + (hi - lo) * i / 3, y = Y(v);
      s += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + y + '" y2="' + y + '" class="grid"/><text x="' + (pl - 6) + '" y="' + (y + 4) + '" class="ax" text-anchor="end">' + v.toFixed(o.dp == null ? 1 : o.dp) + "</text>";
    }
    if (o.goal != null) s += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + Y(o.goal) + '" y2="' + Y(o.goal) + '" class="goal"/><text x="' + pl + 4 + '" y="' + (Y(o.goal) - 5) + '" class="ax">' + W.esc(o.goalLabel || "goal") + " " + o.goal + "</text>";
    dots.forEach(function (p) { s += '<circle cx="' + X(W.parse(p.x).getTime()).toFixed(1) + '" cy="' + Y(p.y).toFixed(1) + '" r="2.4" fill="#6a6a6a"><title>' + W.esc(W.fmt(p.x, o.lang)) + ": " + p.y + (o.unit || "") + "</title></circle>"; });
    const path = pts.map(function (p, i) { return (i ? "L" : "M") + X(xs[i]).toFixed(1) + " " + Y(p.y).toFixed(1); }).join(" ");
    s += '<path d="' + path + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
    pts.forEach(function (p, i) { if (o.thin && i !== pts.length - 1) return; s += '<circle cx="' + X(xs[i]) + '" cy="' + Y(p.y) + '" r="4" fill="' + (i === pts.length - 1 ? col : "#161616") + '" stroke="' + col + '" stroke-width="2"><title>' + W.esc(W.fmt(p.x, o.lang)) + ": " + p.y + (o.unit || "") + "</title></circle>"; });
    if (proj) {
      const px = proj.map(function (p) { return X(W.parse(p.x).getTime()).toFixed(1) + " " + Y(p.y).toFixed(1); });
      s += '<path d="M' + px.join(" L") + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-dasharray="4 5" opacity=".55"/>';
      s += '<text x="' + (w - pr) + '" y="' + (Y(proj[2].y) + 16) + '" class="ax" text-anchor="end">~' + proj[2].y + (o.unit || "") + "</text>";
    }
    const last = pts[pts.length - 1];
    s += '<text x="' + Math.min(X(xs[xs.length - 1]), w - pr - 4) + '" y="' + (Y(last.y) - 9) + '" class="val" text-anchor="end">' + last.y + (o.unit || "") + "</text>";
    s += '<text x="' + pl + '" y="' + (h - 6) + '" class="ax">' + W.esc(W.fmt(pts[0].x, o.lang)) + '</text><text x="' + (w - pr) + '" y="' + (h - 6) + '" class="ax" text-anchor="end">' + W.esc(W.fmt(proj ? proj[2].x : last.x, o.lang)) + "</text>";
    return s + "</svg>";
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
      s += '<rect x="' + x + '" y="' + y + '" width="' + bw * 0.64 + '" height="' + Math.max(bh, 1) + '" rx="4" fill="' + (now ? "#FFD200" : "#4a4a4a") + '"><title>' + W.esc(b.x) + ": " + (b.label != null ? b.label : (o.dp ? v.toFixed(o.dp) : Math.round(v))) + "</title></rect>";
      s += '<text x="' + (x + bw * 0.32) + '" y="' + (y - 4) + '" class="val sm" text-anchor="middle">' + (b.label != null ? b.label : (o.dp ? v.toFixed(o.dp) : Math.round(v))) + "</text>";
      s += '<text x="' + (x + bw * 0.32) + '" y="' + (h - 7) + '" class="ax" text-anchor="middle">' + W.esc(b.x) + "</text>";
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

  // ---------- demo backend (localStorage) ----------
  const DK = "wdtci-demo-db8";
  function db() {
    let d; try { d = JSON.parse(localStorage.getItem(DK)); } catch (e) {}
    if (!d) { d = seed(); localStorage.setItem(DK, JSON.stringify(d)); }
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
      d.Daily.push({ key: "DEMO2026", date: W.addDays(start, i), shakes: i % 7 === 3 ? 1 : 2, breakfast: m[0], lunch: m[1], dinner: m[2], snacks: m[3], water: 1.8 + (i % 4) * 0.3, steps: 5200 + (i * 173) % 4800, weight: i % 3 === 2 ? "" : Math.round((69.8 - i * 0.08 + Math.sin(i * 1.7) * 0.35) * 10) / 10, workout: i % 2 ? "yes" : "no", workoutNote: i % 2 ? "WDT app 30 min" : "", sleep: 6 + (i % 3) * 0.5, energy: 3 + (i % 3), hunger: 2 + (i % 2), notes: "" });
    }
    [[0, 69.8, 88], [7, 69.0, 86.5], [14, 68.4, 85.5], [21, 67.9, 84]].forEach(function (x) {
      d.Weekly.push({ key: "DEMO2026", date: W.addDays(start, x[0]), weight: x[1], height: 158, age: 31, waist: x[2], hip: 102 - x[0] / 7, chest: 92, arm: 30, thigh: 58 - x[0] / 14, bodyfat: "", muscle: "", visceral: "", photo: "demo", wins: "Konsisten shake", struggles: "Hujung minggu makan luar", rating: 4, coachNote: x[0] && x[0] < 21 ? "Bagus. Teruskan jalan kaki lepas makan." : "", nsv: x[0] ? "clothes,energy" : "",
        aiDraft: x[0] === 21 ? "Aina, pinggang you turun lagi 1.5 cm minggu ni, jadi 84 cm. Dari mula, dah ~4 cm. Berat pun turun ~0.5 kg. Shake you konsisten hampir setiap hari, tu yang bawa hasil ni. Minggu depan, fokus hujung minggu: bila makan luar, pilih nasi separuh dengan lauk bakar. Teruskan macam ni." : "" });
    });
    d.Meals = [];
    const mf = [["Shake 2 kali, nasi + ayam bakar + sayur, ikan + sayur, epal", 1290, 95], ["Shake pagi, mee sup, nasi separuh + ayam + sayur, yogurt, teh tarik", 1420, 78], ["Roti telur, nasi campur ayam, shake malam, kacang", 1560, 82]];
    for (let i = 17; i <= 24; i++) { if (i % 9 === 5 || i === 21) continue; const x = mf[i % 3]; d.Meals.push({ key: "DEMO2026", date: W.addDays(start, i), text: x[0], kcal: x[1], protein: x[2], items: "[]", tip: i % 3 === 1 ? "Teh tarik ~150 kcal. Cuba teh O kurang manis." : "Protein makan malam rendah. Tambah ikan atau telur.", by: "Zara" }); }
    // a client who needs attention (weight up 2 weeks, poor sleep, low rating)
    const s2 = W.addDays(W.iso(), -30);
    d.Clients.push({ key: "FARA7788", name: "Farah (contoh)", coach: "Kimi", phone: "", start: s2, end: W.addDays(s2, 89), sex: "f", age: 42, height: 155, goal: "Turun 6kg", goalWeight: 66, kcal: 1500, protein: 100, water: 2.5, steps: 7000, active: "yes", created: s2 });
    [[0, 72.4, 94], [7, 71.6, 93], [14, 71.9, 93], [21, 72.3, 93.5], [28, 72.6, 93.5]].forEach(function (x, i) {
      d.Weekly.push({ key: "FARA7788", date: W.addDays(s2, x[0]), weight: x[1], waist: x[2], height: 155, age: 42, photo: i < 4 ? "demo" : "", rating: i === 4 ? 2 : 3, wins: "", struggles: i === 4 ? "Kerja syif malam, penat" : "", nsv: "",
        aiDraft: i === 4 ? "Farah, saya nampak minggu ni berat naik ~0.3 kg dan tidur you ~5 jam je. Syif malam memang penat, jadi kita pilih satu benda dulu. Minggu depan, cuba tidur 6 jam pada hari cuti, dan bawa shake masa kerja malam. Check-in sekurang-kurangnya 3 kali, supaya saya boleh tolong lebih tepat." : "" });
    });
    for (let i = 20; i <= 29; i += 2) d.Daily.push({ key: "FARA7788", date: W.addDays(s2, i), weight: Math.round((72.2 + (i - 20) * 0.05 + Math.cos(i) * 0.3) * 10) / 10, shakes: 1, water: 1.5, steps: 4000, workout: "no", sleep: 5, energy: 2, hunger: 4 });
    return d;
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
      : first + ", terima kasih check-in. Berat you minggu ni " + w.weight + " kg, pinggang " + w.waist + " cm. Minggu depan, fokus 3 check-in harian dan shake setiap pagi. Teruskan.";
  }
  function demoPhoto(slim, label) {
    const c = document.createElement("canvas"); c.width = 300; c.height = 400;
    const g = c.getContext("2d");
    g.fillStyle = "#2a2622"; g.fillRect(0, 0, 300, 400);
    g.fillStyle = "#c9a68a"; g.beginPath(); g.arc(150, 80, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#3a6a9a"; const bw = 120 - slim * 22; g.beginPath(); g.roundRect(150 - bw / 2, 122, bw, 160, 26); g.fill();
    g.fillStyle = "#2d3b55"; g.fillRect(150 - bw / 2 + 6, 282, bw / 2 - 10, 100); g.fillRect(154, 282, bw / 2 - 10, 100);
    g.fillStyle = "#fff"; g.font = "bold 16px sans-serif"; g.textAlign = "center"; g.fillText(label, 150, 388);
    return c.toDataURL("image/jpeg", 0.75);
  }
  function demoPhotos(c, d) {
    const ws = d.Weekly.filter(function (x) { return x.key === c.key && x.photo; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    if (ws.length < 1) return { ok: true, first: null, last: null };
    const a = ws[0], b = ws[ws.length - 1];
    const pick = function (x, slim) { return { date: x.date, weight: x.weight, waist: x.waist, img: demoPhoto(slim, "demo " + x.date) }; };
    return { ok: true, first: pick(a, 0), last: ws.length > 1 ? pick(b, ws.length - 1) : null };
  }
  function demo(r) {
    const d = db();
    const c = d.Clients.filter(function (x) { return x.key === String(r.key || "").toUpperCase().trim(); })[0];
    if (r.action === "photos" && !r.pin) return c ? demoPhotos(c, d) : { ok: false, error: "nokey" };
    if (r.action === "readSteps") return c ? { ok: true, steps: 8432 } : { ok: false, error: "nokey" };   // demo: pretend we read the screenshot
    if (["me", "daily", "weekly"].indexOf(r.action) >= 0) {
      if (!c) return { ok: false, error: "nokey" };
      if (r.action === "me") return { ok: true, smart: true, client: Object.assign({}, c, { phone: undefined, note: undefined }), daily: d.Daily.filter(function (x) { return x.key === c.key; }), weekly: d.Weekly.filter(function (x) { return x.key === c.key; }).map(function (x) { return Object.assign({}, x, { aiDraft: undefined }); }) };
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
    const mine = function (x) { return x && (admin || x.coach === me.name); };
    if (r.action === "list") {
      const cl = d.Clients.filter(mine), keys = {}; cl.forEach(function (x) { keys[x.key] = 1; });
      return { ok: true, smart: true, me: me, coaches: d.Coaches.map(function (x) { return admin ? x : { name: x.name, role: x.role, active: x.active }; }), clients: cl,
        daily: d.Daily.filter(function (x) { return keys[x.key]; }), weekly: d.Weekly.filter(function (x) { return keys[x.key]; }), meals: (d.Meals || []).filter(function (x) { return keys[x.key]; }) };
    }
    if (r.action === "addClient") {
      const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; let k = "";
      for (let i = 0; i < 8; i++) k += abc[Math.floor(Math.random() * abc.length)];
      const data = Object.assign({}, r.data); if (!admin || !data.coach) data.coach = me.name;
      d.Clients.push(Object.assign(data, { key: k, active: "yes", created: W.iso() })); save(d);
      return { ok: true, key: k };
    }
    if (r.action === "editClient") { if (!mine(c)) return { ok: false, error: "nokey" }; const data = Object.assign({}, r.data); if (!admin) delete data.coach; Object.assign(c, data, { key: c.key }); save(d); return { ok: true }; }
    if (r.action === "photos") return mine(c) ? demoPhotos(c, d) : { ok: false, error: "nokey" };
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
