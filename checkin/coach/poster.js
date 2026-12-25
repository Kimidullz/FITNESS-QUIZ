// Coach page: result poster (1080x1350) from one member's own weigh-ins. Kimi, 25 Dec, after Coach Haslina's hand-made one:
// big number, start / now / target, a graph instead of the handwritten list, kg per week or month, and the coach's own IG and button text ("DM CANTIK", "KOMEN NAK", anything).
window.WDTPoster = function (ctx) {
  const W = window.WDT, $ = ctx.$, esc = W.esc;
  const T = {
    ms: { h: "Poster result", p: "Nombor dan graf diambil terus dari check-in ahli.", per: "Tempoh", d30: "30 hari", month: "Bulan ni", all: "Keseluruhan", who: "Nama ahli", hide: "Tak tunjuk", show: "Tunjuk", coach: "Nama coach", ig: "Instagram coach", dm: "Tulisan butang", target: "Target (kg)", opt: "tak wajib", ask: "Minta izin ahli dulu sebelum post di tempat umum.", few: "Perlukan sekurang-kurangnya 2 timbangan dalam tempoh ni. Cuba tempoh lain.", up: "Berat belum turun dalam tempoh ni. Cuba tempoh lain.", back: "‹ Kembali" },
    en: { h: "Result poster", p: "Numbers and graph come straight from the member's check-ins.", per: "Period", d30: "30 days", month: "This month", all: "Whole program", who: "Member's name", hide: "Hide", show: "Show", coach: "Coach's name", ig: "Coach's Instagram", dm: "Button text", target: "Target (kg)", opt: "optional", ask: "Ask the member first before you post it in public.", few: "This needs at least 2 weigh-ins in the period. Try another one.", up: "No weight lost in this period yet. Try another one.", back: "‹ Back" }
  };
  const P = {
    ms: { tag: "RESULT CLIENT", inn: "DALAM", since: "SEJAK", d: "HARI", m: "BULAN", from: "BERAT MULA", to: "BERAT KINI", target: "TARGET", pct: "PERUBAHAN", wk: "MINGGU", s: "Mula", n: "Kini", q: "Nak result macam ni?", join: "Join Program Coaching Online", w: "bersama", dis: "Hasil setiap orang berbeza." },
    en: { tag: "CLIENT RESULT", inn: "IN", since: "SINCE", d: "DAYS", m: "MONTHS", from: "START", to: "NOW", target: "TARGET", pct: "CHANGE", wk: "WEEK", s: "Start", n: "Now", q: "Want a result like this?", join: "Join the online coaching program", w: "with", dis: "Results differ for everyone." }
  };
  const t = function (k) { return T[ctx.lang()][k]; }, KEY = "wdtci-poster";
  let c = null, s = {}, saved = {}, back = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* private mode */ }
  // "Mohd Faizal", not "Mohd": the same rule as the ranking (board.js)
  function shortName() { const w = String(c.name || "").replace(/\(.*?\)/g, " ").trim().split(/\s+/); return w.slice(0, /^(nur|nurul|noor|nor|siti|muhammad|muhamad|mohamad|mohammad|mohd|muhd|ahmad|abdul|wan|nik|tengku|kak|abang|puan|encik|sharifah|syed)$/i.test(w[0]) ? 2 : 1).join(" "); }
  const logo = new Image(); logo.src = "../logo.png";

  // kg per week (about a month) or inside each month (longer). Weeks add up to the total; a week without a weigh-in shows a dash.
  function steps(pts, weekly, lang) {
    const a = pts[0], z = pts[pts.length - 1], days = W.daysBetween(a.x, z.x), out = [];
    if (days <= 38 && !a.own) {
      const wk = function (p) { return Math.max(1, Math.round(W.daysBetween(a.x, p.x) / 7)); }; let was = a.y;   // weighed on day 8 = week 1, day 15 = week 2
      for (let k = 1; k <= wk(z); k++) { const l = pts.slice(1).filter(function (p) { return wk(p) === k; }).pop(); out.push({ l: P[lang].wk + " " + k, d: l ? l.y - was : null }); if (l) was = l.y; }
    } else {
      const by = {}; weekly.filter(function (w) { return W.num(w.weight) != null; }).sort(function (x, y) { return x.date < y.date ? -1 : 1; }).forEach(function (w) { const m = w.date.slice(0, 7); (by[m] = by[m] || []).push(W.num(w.weight)); });
      Object.keys(by).sort().forEach(function (m) { if (by[m].length > 1) out.push({ l: W.month(m, lang).toUpperCase(), d: by[m][by[m].length - 1] - by[m][0] }); });
    }
    return out.length > 1 ? out.slice(-5) : [];
  }

  function data() {
    const l = ctx.db().weekly.filter(function (w) { return w.key === c.key; }), pts = W.recPts(c, l, s.per);
    if (pts.length < 2) return { why: "few" };
    const a = pts[0], z = pts[pts.length - 1], d = Math.round((z.y - a.y) * 100) / 100, gain = /naik|gain|tambah/i.test(c.goal || "");
    if (gain ? d <= 0 : d >= 0) return { why: gain ? "few" : "up" };
    return { pts: pts, a: a, z: z, d: d, days: W.daysBetween(a.x, z.x), steps: steps(pts, l, s.lang) };
  }

  function open(client, goBack) {
    c = client; back = goBack;
    const under = W.coachFull(c.under) || (c.coach ? "Coach " + String(c.coach).replace(/^coach\s+/i, "") : "") || saved.coach || "Coach Kimi", keep = s;
    s = { lang: keep.lang || ctx.lang(), per: "30", who: "hide", coach: under, ig: saved.ig || "", dm: saved.dm == null ? "DM CANTIK" : saved.dm, target: W.num(c.goalWeight) > 0 ? W.kg(W.num(c.goalWeight)) : "" };
    if (data().why) s.per = ["all", "month"].filter(function (p) { s.per = p; return !data().why; })[0] || "30";   // start on a period that has a result
    render(); ctx.show("posterView");
    const f = document.fonts, ready = [logo.decode ? logo.decode().catch(function () {}) : 0]; if (f) [bc(80), mo(40)].forEach(function (x) { ready.push(f.load(x)); });
    Promise.all(ready).then(draw, draw);
  }
  function render() {
    const seg = function (id, o) { return '<div class="seg" id="' + id + '">' + o.map(function (x) { return '<button type="button" data-v="' + x[0] + '"' + (s[id.slice(2)] === x[0] ? ' class="on"' : "") + ">" + x[1] + "</button>"; }).join("") + "</div>"; };
    const inp = function (k, o) { return '<div><label class="f" for="p_' + k + '">' + t(k) + (o && o.opt ? " <small>" + t("opt") + "</small>" : "") + '</label><input id="p_' + k + '" maxlength="' + (o && o.max || 40) + '"' + (o && o.num ? ' inputmode="decimal"' : "") + ' autocomplete="off" autocapitalize="off" value="' + esc(s[k]) + '"' + (o && o.ph ? ' placeholder="' + o.ph + '"' : "") + "></div>"; };
    $("posterBox").innerHTML = '<button class="pill back" type="button" id="pBack">' + t("back") + '</button><div class="card" style="max-width:560px"><h2>' + t("h") + ": " + esc(c.name) + '</h2><p class="sm mut">' + t("p") + '</p><label class="f">' + t("per") + "</label>" + seg("p_per", [["30", t("d30")], ["month", t("month")], ["all", t("all")]]) +
      '<div class="grid2" style="margin-top:10px">' + seg("p_lang", [["ms", "BM"], ["en", "English"]]) + '</div><canvas id="pCv" width="1080" height="1350" style="width:100%;border-radius:12px;margin-top:14px;border:1px solid #333"></canvas><div class="note hide" id="pWhy"></div><div class="grid2" id="pBtns"><button class="btn y" type="button" id="pShare">' + ctx.t("share") + '</button><button class="btn ghost" type="button" id="pDl">' + ctx.t("download") + '</button></div><p class="sm mut">' + t("ask") + '</p><label class="f">' + t("who") + "</label>" + seg("p_who", [["hide", t("hide")], ["show", t("show")]]) +
      '<div class="grid2">' + inp("coach") + inp("target", { opt: 1, num: 1, max: 6 }) + '</div><div class="grid2">' + inp("ig", { opt: 1, ph: "@" }) + inp("dm", { opt: 1, max: 24, ph: "DM CANTIK" }) + "</div></div>";
    $("pBack").onclick = back;
    ["per", "lang", "who"].forEach(function (k) { $("p_" + k).onclick = function (e) { const b = e.target.closest("button"); if (!b) return; s[k] = b.dataset.v; this.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); }); draw(); }; });
    ["coach", "ig", "dm", "target"].forEach(function (k) { $("p_" + k).oninput = function () { s[k] = this.value.trim(); draw(); if (k !== "target") { saved[k] = s[k]; try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* private mode */ } } }; });
    const name = function () { return "TPFM-result-" + (s.who === "show" ? shortName().replace(/[^\w-]/g, "") + "-" : "") + W.iso() + ".png"; };
    $("pDl").onclick = function () { const a = document.createElement("a"); a.download = name(); a.href = $("pCv").toDataURL("image/png"); a.click(); };
    $("pShare").onclick = function () { $("pCv").toBlob(function (b) { const f = new File([b], name(), { type: "image/png" }); if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f] }).catch(function () {}); else $("pDl").click(); }, "image/png"); };
  }

  // ---------- the picture: same black arena, red light and metal letters as the ranking video (video.js) ----------
  const RED = "#E11D2A", LINE = "#FF4A55", INK = "#09090D", LT = "#FFB9BE", GREY = "#C9CCD3";
  const bc = function (z) { return "italic 900 " + z + 'px "Barlow Condensed", Impact, sans-serif'; }, mo = function (z) { return "700 " + z + 'px "Plus Jakarta Sans", Manrope, Arial, sans-serif'; };
  const rnd = function (i) { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const stops = function (l, a) { a.forEach(function (x) { l.addColorStop(x[0], x[1]); }); return l; };
  function arena(g) {
    const HZ = 900; g.fillStyle = stops(g.createLinearGradient(0, 0, 0, 1350), [[0, "#160507"], [.3, INK], [.62, "#2b070c"], [.67, "#1c0508"], [1, "#050508"]]); g.fillRect(0, 0, 1080, 1350);
    g.save(); g.globalCompositeOperation = "lighter";
    for (let i = -3; i <= 3; i++) { g.save(); g.translate(540 + i * 185, -70); g.rotate(-i * .09 + (rnd(i + 9) - .5) * .3); g.fillStyle = stops(g.createLinearGradient(0, 0, 0, 1000), [[0, "rgba(225,29,42,.085)"], [.45, "rgba(225,29,42,.03)"], [1, "rgba(225,29,42,0)"]]); for (let q = 1; q <= 8; q++) { g.beginPath(); g.moveTo(-3 * q, 0); g.lineTo(3 * q, 0); g.lineTo(15 * q, 1000); g.lineTo(-15 * q, 1000); g.fill(); } g.restore(); }
    g.fillStyle = stops(g.createRadialGradient(540, HZ, 0, 540, HZ, 620), [[0, "rgba(225,29,42,.38)"], [1, "rgba(225,29,42,0)"]]); g.fillRect(0, HZ - 620, 1080, 1240);
    g.beginPath(); g.rect(0, HZ, 1080, 450); g.clip(); g.strokeStyle = "rgba(255,60,72,.34)"; g.lineWidth = 2; g.beginPath();
    for (let i = -15; i <= 15; i++) { g.moveTo(540 + i * 34, HZ); g.lineTo(540 + i * 260, 1350); } for (let i = 1; i < 14; i++) { const y = HZ + 720 / (i * 1.5 + .3); g.moveTo(0, y); g.lineTo(1080, y); } g.stroke(); g.restore();
    for (let i = 0; i < 46; i++) { const n = Math.pow(rnd(i + 31), 2), z = 1.5 + n * 4; g.globalAlpha = .25 + rnd(i + 5) * .5; g.fillStyle = "#ffcb8a"; g.beginPath(); g.arc(rnd(i + 143) * 1080, rnd(i + 77) * 1350, z, 0, 7); g.fill(); } g.globalAlpha = 1;
  }
  function draw() {
    const cv = $("pCv"); if (!cv) return;
    const r = data(), L = P[s.lang], g = cv.getContext("2d"), up = function (v) { return String(v).toUpperCase(); }, sg = function (v) { return (v > 0 ? "+" : v < 0 ? "−" : "") + W.kg(Math.abs(v)); };
    ["pCv", "pBtns"].forEach(function (id) { $(id).classList.toggle("hide", !!r.why); }); $("pWhy").classList.toggle("hide", !r.why);
    if (r.why) { $("pWhy").textContent = t(r.why); return; }
    const txt = function (v, x, y, f, z, col, al, max) { g.font = f(z); while (max && z > 16 && g.measureText(v).width > max) g.font = f(--z); g.fillStyle = col; g.textAlign = al || "left"; g.fillText(v, x, y); return g.measureText(v).width; };
    // metal letters: dark red side for depth, chrome face with a hard horizon
    const metal = function (v, x, y, z, deep) { g.font = bc(z); g.textAlign = "left"; for (let i = deep; i > 0; i--) { g.fillStyle = i > deep - 3 ? "#000" : "#6d0812"; g.fillText(v, x + i * .55, y + i); } g.fillStyle = stops(g.createLinearGradient(0, y - z * .7, 0, y), [[0, "#fff"], [.5, "#fff"], [.54, "#AEB4BF"], [1, "#F4F6F9"]]); g.fillText(v, x, y); return g.measureText(v).width; };
    // red tab with slanted ends and white edges
    const tab = function (v, x, y, z, max) { g.font = bc(z); while (g.measureText(v).width > max) g.font = bc(--z); const h = z * 1.2, k = h * .22, w = g.measureText(v).width + z * .9, sh = function (a, b) { g.beginPath(); g.moveTo(a + k, y); g.lineTo(b + k, y); g.lineTo(b, y + h); g.lineTo(a, y + h); g.fill(); }; g.fillStyle = "#fff"; sh(x, x + 9); g.fillStyle = stops(g.createLinearGradient(x, 0, x + w, h), [[0, "#C3131F"], [.5, "#F2303D"], [1, "#C3131F"]]); sh(x + 18, x + 18 + w); g.fillStyle = "#fff"; sh(x + w + 27, x + w + 36); g.textAlign = "center"; g.fillText(v, x + 18 + (w + k) / 2 - 2, y + h * .5 + z * .35); return w + 36 + k; };
    const glass = function (x, y, w, h, q, red) {
      g.save(); g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 34; g.shadowOffsetY = 14; ctx.roundRect(g, x, y, w, h, q); g.fillStyle = red ? stops(g.createLinearGradient(x, y, x + w, y + h), [[0, "#C3131F"], [.5, "#EE2A37"], [1, "#B0101C"]]) : "rgba(18,16,21,.94)"; g.fill(); g.restore();
      if (!red) { ctx.roundRect(g, x, y, w, h, q); g.fillStyle = stops(g.createLinearGradient(0, y, 0, y + h), [[0, "rgba(255,255,255,.07)"], [.5, "rgba(255,255,255,0)"], [1, "rgba(225,29,42,.2)"]]); g.fill(); }
      g.lineWidth = 2; g.strokeStyle = red ? "rgba(255,185,190,.6)" : "rgba(225,60,70,.5)"; g.stroke(); g.fillStyle = stops(g.createLinearGradient(x + q, 0, x + w - q, 0), [[0, "rgba(255,255,255,0)"], [.5, "#fff"], [1, "rgba(255,255,255,0)"]]); g.fillRect(x + q, y - 1, w - q * 2, 2);
    };
    arena(g);
    g.save(); g.translate(1080, 0); g.rotate(Math.PI / 4.2); g.fillStyle = "#fff"; g.fillRect(-40, 70, 560, 36); g.fillStyle = RED; g.fillRect(-40, 118, 560, 36); g.restore();   // the corner stripes of the ranking picture
    ctx.roundRect(g, 60, 44, 262, 156, 26); g.fillStyle = "#fff"; g.fill(); g.lineWidth = 6; g.strokeStyle = RED; g.stroke(); if (logo.naturalWidth) g.drawImage(logo, 78, 57, 226, 226 * logo.naturalHeight / logo.naturalWidth);
    txt(L.tag + (s.who === "show" ? " • " + up(shortName()) : ""), 62, 268, bc, 50, LT, "left", 900);
    // how much, how long
    let z = 268; const num = sg(r.d); g.font = bc(z); while (g.measureText(num).width > 760) g.font = bc(--z);
    const nw = metal(num, 50, 480, z, 15); metal("KG", 74 + nw, 480, z * .48, 10);
    // a starting weight the member typed only has a month, so it never becomes a number of days
    const ym = function (x) { return +x.slice(0, 4) * 12 + +x.slice(5, 7); }, since = r.a.own && r.days <= 75, len = since ? up(W.month(r.a.x, s.lang)) : r.days > 75 ? ym(r.z.x) - ym(r.a.x) + " " + L.m : r.days + " " + L.d, iw = txt(since ? L.since : L.inn, 62, 587, bc, 80, "#fff");
    tab(len, 62 + iw + 24, 518, 74, 640);
    // start, now, target
    const st = r.steps, y0 = 636, H = st.length ? 312 : 424, ch = (H - 24) / 3, tg = W.num(s.target) > 0 ? W.num(s.target) : null, pc = Math.abs(r.d / r.a.y * 100).toFixed(1);
    [[L.from, W.kg(r.a.y) + " kg"], [L.to, W.kg(r.z.y) + " kg"], tg ? [L.target, W.kg(tg) + " kg"] : [L.pct, (r.d < 0 ? "−" : "+") + pc + "%"]].forEach(function (x, i) {
      const y = y0 + i * (ch + 12), m = y + ch / 2; glass(60, y, 366, ch, 18, i === 2); txt(x[0], 84, m - 18, mo, 21, i === 2 ? "#fff" : GREY); txt(x[1], 82, m + 31, bc, 58, "#fff", "left", 320);
    });
    graph(r, 450, y0, 570, H, glass, txt, L);
    // kg per week or month
    const by = y0 + H + 22, n = st.length, bw = (960 - 14 * (n - 1)) / n;
    st.forEach(function (x, i) { const X = 60 + i * (bw + 14), good = x.d && x.d > 0 === r.d > 0; glass(X, by, bw, 100, 18); txt(x.d == null ? "–" : sg(Math.round(x.d * 100) / 100), X + bw / 2, by + 56, bc, 56, good ? "#fff" : "#9a9aa2", "center", bw - 20); txt(x.l, X + bw / 2, by + 84, mo, 20, LT, "center", bw - 20); });
    // what to do next. The button says whatever the coach typed
    const cy = n ? by + 122 : by; glass(60, cy, 960, 116, 24, true); let right = 990;
    if (s.dm) { const w = up(s.dm); let q = 44; g.font = bc(q); while (g.measureText(w).width > 330) g.font = bc(--q); const ww = g.measureText(w).width + 56; ctx.roundRect(g, 990 - ww, cy + 23, ww, 70, 16); g.fillStyle = "#fff"; g.fill(); txt(w, 990 - ww / 2 - 2, cy + 58 + q * .35, bc, q, "#111", "center"); right = 990 - ww - 24; }
    txt(L.q, 88, cy + 54, bc, 46, "#fff", "left", right - 88); txt(L.join + (s.coach ? " " + L.w + " " + s.coach : ""), 88, cy + 90, mo, 23, "#fff", "left", right - 88);
    const fy = cy + 116 + (1350 - cy - 116) / 2, ig = s.ig.replace(/^@+/, "").replace(/\s/g, "");
    txt(L.dis, 540, ig ? fy - 10 : fy + 8, mo, 21, GREY, "center"); if (ig) txt("@" + ig, 540, fy + 28, mo, 28, "#fff", "center", 900);
    g.textAlign = "left";
  }
  // the member's own weigh-ins
  function graph(r, x, y, w, h, glass, txt, L) {
    const g = $("pCv").getContext("2d"), pts = r.pts, n = pts.length - 1, l = x + 58, rt = x + w - 58, tp = y + 88, bt = y + h - 68, D = function (p) { return W.daysBetween(pts[0].x, p.x); }, tot = D(pts[n]) || 1;
    const ys = pts.map(function (p) { return p.y; }), hi = Math.max.apply(null, ys), lo = Math.min.apply(null, ys), sp = Math.max(hi - lo, 1), X = pts.map(function (p) { return l + D(p) / tot * (rt - l); }), Y = pts.map(function (p) { return tp + (hi - p.y) / sp * (bt - tp); }), base = bt + 20;
    glass(x, y, w, h, 20);
    g.beginPath(); X.forEach(function (v, i) { if (i) g.lineTo(v, Y[i]); else g.moveTo(v, Y[i]); }); g.lineTo(X[n], base); g.lineTo(X[0], base); g.closePath(); g.fillStyle = stops(g.createLinearGradient(0, tp, 0, base), [[0, "rgba(255,74,85,.42)"], [1, "rgba(255,74,85,.05)"]]); g.fill();
    g.strokeStyle = "rgba(255,255,255,.22)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 28, base); g.lineTo(x + w - 28, base); g.stroke();
    g.save(); g.strokeStyle = LINE; g.lineWidth = 8; g.lineCap = "round"; g.lineJoin = "round"; g.shadowColor = "rgba(255,50,64,.8)"; g.shadowBlur = 18;
    for (let i = 1; i <= n; i++) { g.setLineDash(D(pts[i]) - D(pts[i - 1]) > W.GAP ? [3, 17] : []); g.beginPath(); g.moveTo(X[i - 1], Y[i - 1]); g.lineTo(X[i], Y[i]); g.stroke(); } g.restore();
    X.forEach(function (v, i) { g.beginPath(); g.arc(v, Y[i], i === n ? 15 : 10, 0, 7); g.fillStyle = i === n ? "#fff" : "#141116"; g.fill(); g.lineWidth = i === n ? 7 : 5; g.strokeStyle = LINE; g.stroke(); });
    const halo = function (v, a, b, q, col, al) { g.font = bc(q); g.textAlign = al; g.lineJoin = "round"; g.lineWidth = 9; g.strokeStyle = "#141116"; g.strokeText(v, a, b); g.fillStyle = col; g.fillText(v, a, b); };
    g.font = bc(52); const last = W.kg(pts[n].y), top = W.recTop(X, Y, x + w - 28 - g.measureText(last).width);
    W.recLabels(X, 84).forEach(function (i) { if (!i) halo(W.kg(pts[i].y), x + 28, Y[i] - 24, 52, "#fff", "left"); else if (i === n) halo(last, x + w - 26, top - 26, 52, "#fff", "right"); else { const steep = W.recTop(X.slice(0, i + 1), Y.slice(0, i + 1), X[i] - 30) < Y[i] - 16; halo(W.kg(pts[i].y), steep ? X[i] - 6 : X[i], Y[i] - 20, 34, GREY, steep ? "left" : "center"); } });
    txt(L.s, x + 30, y + h - 17, mo, 21, GREY); txt(L.n, x + w - 30, y + h - 17, mo, 21, GREY, "right");
  }
  return { open: open, relang: function () { if (c && !$("posterView").classList.contains("hide")) { render(); draw(); } } };
};
