/* TPFM leaderboard video: a countdown (Top 20, Top 10, 3, 2, 1) drawn on a canvas and saved as an MP4 on the coach's own phone. Nothing is uploaded.
   WDTVideo.make({ canvas, lang, title, month, kind: "w" | "s", rows: [{ pos, name, group, pct, diff }], images: { logo }, progress, stopped }) -> Promise<Blob>
   WDTVideo.metal(g, tier, x, y, w, h) also colours the ranking picture in groups.js, so the picture and the video match. */
window.WDTVideo = (function () {
  const W = 1080, H = 1920, FPS = 30;
  const FR = 1024 / 48000, U = 47 * FR;   // the music is cut in half bars of 47 AAC frames (about 1 second), and so is every scene
  // where each scene sits in sound/ranking.aac: [first frame, length in frames]. Printed by sound/music.py.
  const CUT = { intro: [4, 188], t20: [196, 188], t10: [388, 282], tease: [674, 94], p3: [772, 141], p2: [917, 141], roll: [1062, 94], p1: [1160, 282], end: [1446, 235] };
  const RED = "#ED1C24", LT = "#FF5A60";
  const METAL = { 1: ["#FFF0A8", "#F9C22B", "#C98A06"], 2: ["#FFFFFF", "#CDD2DA", "#8E959F"], 3: ["#FFD9B0", "#DE9150", "#A65E24"] };
  const T = {
    ms: { rank: "Ranking", nw: "{n} ahli berjaya menurunkan berat badan", ns: "{n} ahli berjaya menurunkan ukuran badan", sum: "Jumlah penurunan", who: "Siapa", no1: "nombor 1", champ: "Juara", n: "Nombor {n}", end: "Tahniah semua", foot: "Hasil setiap orang berbeza." },
    en: { rank: "Ranking", nw: "{n} members lost weight", ns: "{n} members lost size", sum: "Total lost", who: "Who is", no1: "number 1", champ: "Champion", n: "Number {n}", end: "Well done, everyone", foot: "Results differ for everyone." }
  };
  const an = function (s) { return "italic 400 " + s + "px Anton, Impact, sans-serif"; }, bc = function (s) { return 'italic 800 ' + s + 'px "Barlow Condensed", Manrope, sans-serif'; }, mn = function (s, w) { return (w || 700) + " " + s + "px Manrope, Arial, sans-serif"; };
  const FONTS = [an(80), bc(60), mn(40, 600), mn(40, 800)];
  const clamp = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
  const out = function (x) { x = clamp(x); return 1 - Math.pow(1 - x, 4); };                          // fast in, soft stop
  const back = function (x) { x = clamp(x) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x; };            // a small overshoot
  const rnd = function (i) { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const up = function (s) { return String(s).toUpperCase(); };

  function metal(g, tier, x, y, w, h) { const m = METAL[tier], l = g.createLinearGradient(x, y, x + w, y + h); l.addColorStop(0, m[0]); l.addColorStop(.45, m[1]); l.addColorStop(1, m[2]); return l; }
  function box(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function fit(g, s, font, size, max, min) { do { g.font = font(size); if (g.measureText(s).width <= max) return size; size -= 4; } while (size > (min || 30)); return size; }
  function cut(g, s, max) { if (g.measureText(s).width <= max) return s; while (s && g.measureText(s + "…").width > max) s = s.slice(0, -1); return s + "…"; }
  // one or two lines, whichever keeps the letters bigger
  function lines(g, s, size, max) {
    const w = s.split(" "), one = fit(g, s, an, size, max, 40); if (w.length < 2 || one > size * .8) return { l: [s], s: one };
    let best = null; for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(" "), b = w.slice(i).join(" "), z = Math.min(fit(g, a, an, size, max, 40), fit(g, b, an, size, max, 40)); if (!best || z > best.s) best = { l: [a, b], s: z }; }
    return best;
  }

  function plan(d) {   // which scenes this group has
    const at = function (p) { return d.rows.filter(function (r) { return r.pos === p; }); }, t10 = d.rows.filter(function (r) { return r.pos > 3 && r.pos <= 10; }).slice(0, 8), t20 = d.rows.filter(function (r) { return r.pos > 10 && r.pos <= 20; }).slice(0, 10);
    const l = [["intro"]];
    if (t20.length) l.push(["t20", t20]); if (t10.length) l.push(["t10", t10]);
    if (at(3).length || at(2).length) l.push(["tease"]);
    if (at(3).length) l.push(["p3", at(3)]); if (at(2).length) l.push(["p2", at(2)]);
    l.push(["roll"], ["p1", at(1)], ["end"]);
    let f = 0; return l.map(function (x) { const s = { k: x[0], rows: x[1] || [], a: f * FR, len: CUT[x[0]][1] / 47 }; f += CUT[x[0]][1]; s.b = f * FR; return s; });
  }

  function painter(g, d, im) {
    const t = T[d.lang === "en" ? "en" : "ms"], unit = d.kind === "w" ? " kg" : " cm";
    const small = function (r) { return r.diff == null ? "" : "−" + Math.abs(r.diff).toFixed(1) + unit; };
    const layer = function (fn) { const c = document.createElement("canvas"); c.width = W; c.height = H; fn(c.getContext("2d")); return c; };
    // backgrounds are drawn once
    const glow = function (col) { return layer(function (c) { c.fillStyle = "#0a0a0a"; c.fillRect(0, 0, W, H); const r = c.createRadialGradient(W / 2, 820, 60, W / 2, 820, 1050); r.addColorStop(0, col); r.addColorStop(1, "rgba(10,10,10,0)"); c.fillStyle = r; c.fillRect(0, 0, W, H); }); };
    const bg = { red: glow("rgba(237,28,36,.34)"), dim: glow("rgba(120,120,120,.22)"), 1: glow("rgba(249,194,43,.5)"), 2: glow("rgba(205,210,218,.36)"), 3: glow("rgba(222,145,80,.42)") };
    const title = up(d.title);

    const stripes = function (q) {   // the logo's red and white, moving behind everything
      g.save(); g.translate(W / 2, H / 2); g.rotate(-.42);
      for (let i = 0; i < 7; i++) { const y = ((i * 420 + q * 190) % 2940) - 1470; g.globalAlpha = .1; g.fillStyle = i % 2 ? "#fff" : RED; g.fillRect(-1400, y, 2800, 46); }
      g.restore(); g.globalAlpha = 1;
    };
    const flash = function (q, col) { const a = 1 - q / .22; if (a > 0) { g.globalAlpha = a * .85; g.fillStyle = col || "#fff"; g.fillRect(0, 0, W, H); g.globalAlpha = 1; } };
    const text = function (s, x, y, font, fill, align) { g.font = font; g.textAlign = align || "center"; g.fillStyle = fill; g.fillText(s, x, y); };
    const brand = function () { g.save(); box(g, 60, 70, 84, 84, 17); g.clip(); g.fillStyle = "#fff"; g.fillRect(60, 70, 84, 84); if (im.icon) g.drawImage(im.icon, 60, 70, 84, 84); g.restore(); g.font = an(34); text(cut(g, title, 840), 164, 108, an(34), "#fff", "left"); text(up(t.rank + " · " + d.month), 164, 146, an(25), LT, "left"); };
    const confetti = function (q, cols, n, rain) {
      for (let i = 0; i < n; i++) {
        const a = rnd(i), b = rnd(i + 500), c = rnd(i + 900), q0 = rain ? q - b * 2.2 : q; if (q0 < 0) continue;
        let x, y; if (rain) { x = a * W + Math.sin(q0 * 2 + i) * 40; y = -60 + ((q0 * (330 + c * 260)) % (H + 160)); }
        else { const s = i % 2 ? 1 : -1; x = (s < 0 ? -20 : W + 20) - s * (500 + a * 1250) * (1 - Math.exp(-q0 * 1.5)) * .75; y = 1350 - (700 + b * 1250) * (1 - Math.exp(-q0 * 1.9)) + 420 * q0 * q0 * (.7 + c * .6); }
        if (y > H + 40) continue;
        g.save(); g.translate(x, y); g.rotate(i + q0 * (3 + c * 5)); g.scale(1, Math.cos(q0 * (5 + a * 6) + i)); g.fillStyle = cols[i % cols.length]; g.fillRect(-13, -8, 26, 16); g.restore();
      }
    };
    const CONF = { 1: ["#FFF0A8", "#F9C22B", "#fff", RED], 2: ["#fff", "#CDD2DA", RED], 3: ["#FFD9B0", "#DE9150", "#fff", RED] };
    const crown = function (x, y, s, fill) { g.save(); g.translate(x, y); g.scale(s, s); g.beginPath(); g.moveTo(-100, 45); g.lineTo(-118, -42); g.lineTo(-55, 0); g.lineTo(0, -78); g.lineTo(55, 0); g.lineTo(118, -42); g.lineTo(100, 45); g.closePath(); g.fillStyle = fill; g.fill(); g.fillRect(-100, 58, 200, 20); [[-118, -52], [0, -90], [118, -52]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 14, 0, 7); g.fill(); }); g.restore(); };

    const list = function (s, u, gold) {   // Top 10 and Top 20: the lowest place first, then up
      const n = s.rows.length, t10 = s.k === "t10", slots = t10 ? 7 : 10, step = t10 ? .5 : .25, gap = 14, rh = Math.min(t10 ? 170 : 124, 1250 / n), top = 470 + Math.max(0, 1300 - n * (rh + gap)) * .3;
      const w = "TOP " + (t10 ? 10 : 20), hx = out(u / .35);
      g.save(); g.translate((hx - 1) * 700, 0); g.font = an(t10 ? 210 : 180); g.textAlign = "left";
      if (t10) { g.fillStyle = RED; g.fillRect(0, 228, 40, 178); g.fillStyle = "#fff"; g.fillText(w, 76, 410); } else { g.lineWidth = 5; g.strokeStyle = "#fff"; g.strokeText(w, 64, 410); }
      g.restore();
      s.rows.forEach(function (r, i) {
        const k = n - 1 - i, at = n <= slots ? (slots - n + k) * step : k * (slots - 1) * step / (n - 1), q = (u - at) / .32; if (q <= 0) return;
        const e = out(q), x = 60 + (1 - e) * (k % 2 ? 900 : -900), y = top + i * (rh + gap), hot = clamp(1 - (u - at) / .6);
        g.globalAlpha = clamp(q * 2);
        box(g, x, y, 960, rh, 20); g.fillStyle = t10 ? "#241315" : "#141414"; g.fill();
        if (hot > 0) { g.globalAlpha = hot * .5; g.fillStyle = t10 ? RED : "#fff"; g.fill(); g.globalAlpha = 1; }
        const mid = y + rh / 2;
        if (t10) {
          g.save(); g.clip(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 168, y); g.lineTo(x + 128, y + rh); g.lineTo(x, y + rh); g.fillStyle = RED; g.fill(); g.restore();
          text(r.pos, x + 74, mid + 29, an(80), "#fff");
        } else { g.lineWidth = 2; g.strokeStyle = "#4a4a4a"; box(g, x, y, 960, rh, 20); g.stroke(); text(r.pos, x + 70, mid + 17, mn(46, 800), "#bdbdbd"); }
        const nx = x + (t10 ? 200 : 140), sub = r.group && rh > 100, nf = t10 ? bc(70) : mn(44, 700); g.font = nf;
        text(cut(g, t10 ? up(r.name) : r.name, t10 ? 500 : 540), nx, mid + (sub ? 4 : t10 ? 24 : 16), nf, "#fff", "left"); if (sub) text(r.group, nx, mid + 46, mn(28, 600), "#a8a8a8", "left");
        const sm = small(r); text("−" + r.pct.toFixed(1) + "%", x + 930, mid + (sm ? 6 : 22), t10 ? bc(72) : mn(46, 800), "#fff", "right"); if (sm) text(sm, x + 930, mid + 46, mn(30, 600), t10 ? "#ff9ea1" : "#a8a8a8", "right");
        g.globalAlpha = 1;
      });
    };
    const winner = function (s, u, tier) {   // No. 3, 2 and 1
      const one = tier === 1, m = s.rows.slice(0, 3), n = m.length, k = back(u / .35), col = metal(g, tier, 100, 250, 880, 700);
      if (one) { g.save(); g.translate(W / 2, 700); g.rotate(u * .22); for (let i = 0; i < 14; i++) { g.rotate(Math.PI / 7); g.globalAlpha = .13; g.fillStyle = "#F9C22B"; g.beginPath(); g.moveTo(0, 0); g.lineTo(-120, -1700); g.lineTo(120, -1700); g.fill(); } g.restore(); g.globalAlpha = 1; }
      const cy = one ? 830 : 800;
      g.save(); g.translate(W / 2, cy); g.scale(2.4 - 1.4 * k, 2.4 - 1.4 * k); g.globalAlpha = clamp(u / .1); g.font = an(one ? 720 : 660); g.textAlign = "center"; g.translate(-W / 2, -cy);
      g.lineWidth = 26; g.lineJoin = "round"; g.strokeStyle = "rgba(0,0,0,.55)"; g.strokeText(tier, W / 2 - 20, cy + 230); g.fillStyle = col; g.fillText(tier, W / 2 - 20, cy + 230); g.restore(); g.globalAlpha = 1;
      if (one) { const c = back((u - .3) / .4); if (u > .3) crown(W / 2 + 10, 322 - (1 - c) * 260, 1.25, metal(g, 1, -118, -90, 236, 170)); }
      const lab = up(one ? t.champ : t.n.replace("{n}", tier)), lq = out((u - .2) / .35);
      if (lq > 0) { g.font = an(66); const lw = g.measureText(lab).width + 90; g.save(); g.translate(W / 2, 1130); g.scale(lq, 1); g.transform(1, 0, -.18, 1, 0, 0); g.fillStyle = RED; g.fillRect(-lw / 2, -52, lw, 104); g.restore(); if (lq > .7) text(lab, W / 2, 1154, an(66), "#fff"); }
      const nq = out((u - .45) / .4); if (nq <= 0) return;
      g.save(); g.globalAlpha = nq; g.translate(0, (1 - nq) * 120);
      if (n === 1) {
        const r = m[0], l = lines(g, up(r.name), 190, 900), y0 = 1210 + l.s * .95; l.l.forEach(function (x, i) { text(x, W / 2, y0 + i * l.s * 1.08, an(l.s), "#fff"); });
        let y = y0 + (l.l.length - 1) * l.s * 1.08; if (r.group) { y += 62; text(r.group, W / 2, y, mn(38, 700), "#cfcfcf"); }
        const c = r.pct * out((u - .5) / .8), sm = small(r), big = "−" + c.toFixed(1) + "%"; y += 165; g.font = an(130);
        const bw = g.measureText(big).width; g.font = an(80); const sw = sm ? g.measureText(sm).width + 70 : 0, bx = W / 2 - (bw + sw) / 2; text(big, bx, y, an(130), metal(g, tier, bx, y - 120, bw, 130), "left"); if (sm) text(sm, bx + bw + 70, y - 8, an(80), "#fff", "left");
      } else m.forEach(function (r, i) { const y = 1290 + i * 165; box(g, 60, y - 82, 960, 146, 22); g.fillStyle = "rgba(0,0,0,.55)"; g.fill(); const nm = up(r.name); fit(g, nm, an, 78, 560); text(nm, 100, y + (r.group ? 6 : 22), g.font, "#fff", "left"); if (r.group) text(r.group, 100, y + 46, mn(28, 700), "#cfcfcf", "left"); text("−" + r.pct.toFixed(1) + "%", 985, y + 6, an(74), metal(g, tier, 700, y - 60, 290, 70), "right"); text(small(r), 985, y + 48, mn(32, 700), "#fff", "right"); });
      g.restore();
    };

    const scene = {
      intro: function (s, u) {
        g.drawImage(bg.red, 0, 0); stripes(u);
        const k = back(u / .4); g.save(); g.translate(W / 2, 470); g.scale(k, k); box(g, -300, -185, 600, 370, 44); g.fillStyle = "#fff"; g.fill(); if (im.logo) g.drawImage(im.logo, -262, -148, 524, 297); g.restore();
        const l = lines(g, title, 210, 900), y1 = 700 + l.s, e = out((u - .5) / .45);
        l.l.forEach(function (x, i) { g.globalAlpha = e; text(x, W / 2 + (i % 2 ? 1 : -1) * (1 - e) * 700, y1 + i * l.s * 1.1, an(l.s), "#fff"); });
        const y = y1 + (l.l.length - 1) * l.s * 1.1, e2 = out((u - 1) / .4); g.globalAlpha = e2;
        const lab = up(t.rank + " · " + d.month); g.font = an(64); const lw = g.measureText(lab).width + 80; g.save(); g.translate(W / 2, y + 110); g.transform(e2, 0, -.18, 1, 0, 0); g.fillStyle = RED; g.fillRect(-lw / 2, -50, lw, 100); g.restore(); text(lab, W / 2, y + 133, an(64), "#fff");
        const e3 = out((u - 2) / .4); g.globalAlpha = e3;
        if (e3 > 0) { text(t[d.kind === "w" ? "nw" : "ns"].replace("{n}", d.total).replace(/^1 members/, "1 member"), W / 2, 1390 + (1 - e3) * 80, mn(50, 700), "#fff"); if (d.sum != null) { text(up(t.sum), W / 2, 1500 + (1 - e3) * 80, an(50), LT); text((d.sum * out((u - 2) / 1.3)).toFixed(1) + unit, W / 2, 1680 + (1 - e3) * 80, an(170), "#fff"); } }
        g.globalAlpha = 1; flash(u);
      },
      t20: function (s, u) { g.drawImage(bg.dim, 0, 0); stripes(u + 4); brand(); list(s, u); flash(u); },
      t10: function (s, u) { g.drawImage(bg.red, 0, 0); stripes(u + 8); brand(); list(s, u); flash(u, RED); },
      tease: function (s, u) {
        g.drawImage(bg.red, 0, 0); const z = 1 + u * .16, j = u * u * 5; g.save(); g.translate(W / 2 + (rnd(Math.floor(u * 30)) - .5) * j, 960 + (rnd(Math.floor(u * 30) + 40) - .5) * j); g.scale(z, z);
        text("TOP", 0, -30, an(330), "#fff"); [3, 2, 1].forEach(function (p, i) { const e = back((u - i * .25) / .3); if (u > i * .25) { g.save(); g.translate(-250 + i * 250, 190); g.scale(e, e); text(p, 0, 110, an(330), metal(g, p, -90, -170, 180, 280)); g.restore(); } }); g.restore(); flash(u);
      },
      p3: function (s, u) { g.drawImage(bg[3], 0, 0); stripes(u); brand(); winner(s, u, 3); confetti(u, CONF[3], 90); flash(u, "#FFD9B0"); },
      p2: function (s, u) { g.drawImage(bg[2], 0, 0); stripes(u); brand(); winner(s, u, 2); confetti(u, CONF[2], 110); flash(u); },
      roll: function (s, u) {
        g.fillStyle = "#0a0a0a"; g.fillRect(0, 0, W, H); const f = u / 2, j = 3 + f * 16, i = Math.floor(u * 30); g.save(); g.globalAlpha = f * f; g.drawImage(bg[1], 0, 0); g.globalAlpha = 1; g.translate((rnd(i) - .5) * j, (rnd(i + 70) - .5) * j);
        const e = out(u / .3); g.globalAlpha = e; text(up(t.who), W / 2, 700, an(150), "#fff"); const s1 = up(t.no1); fit(g, s1, an, 230, 940); text(s1, W / 2, 950, g.font, metal(g, 1, 100, 760, 880, 200)); g.globalAlpha = 1;
        for (let k = 0; k < 8; k++) { const on = u * 4 > k; g.fillStyle = on ? (k % 2 ? "#fff" : RED) : "#262626"; g.save(); g.translate(170 + k * 97, 1100); g.transform(1, 0, -.25, 1, 0, 0); g.fillRect(0, 0, 78, on ? 70 : 62); g.restore(); } g.restore(); flash(u, RED);
      },
      p1: function (s, u) { g.drawImage(bg[1], 0, 0); brand(); winner(s, u, 1); confetti(u, CONF[1], 160); confetti(u - 1, CONF[1], 120, true); flash(u, "#FFF0A8"); },
      end: function (s, u) {
        g.drawImage(bg.red, 0, 0); stripes(u + 2); const k = back(u / .4); g.save(); g.translate(W / 2, 330); g.scale(k, k); box(g, -222, -137, 444, 274, 34); g.fillStyle = "#fff"; g.fill(); if (im.logo) g.drawImage(im.logo, -194, -110, 388, 220); g.restore();
        const h = up(t.end), z = fit(g, h, an, 130, 960); text(h, W / 2, 640, an(z), "#fff"); g.font = an(48); text(cut(g, title + " · " + up(d.month), 960), W / 2, 715, an(48), LT);
        const by = [2, 1, 3].map(function (p) { return d.rows.filter(function (r) { return r.pos === p; }); });   // the podium
        by.forEach(function (m, i) {
          if (!m.length) return; const p = m[0].pos, hh = p === 1 ? 560 : p === 2 ? 420 : 320, e = out((u - .25 - (p === 1 ? .5 : p === 2 ? .25 : 0)) / .5), x = 60 + i * 325, y = 1600 - hh * e; if (e <= 0) return;
          g.fillStyle = metal(g, p, x, y, 310, hh); box(g, x, y, 310, hh + 30, 24); g.save(); g.clip(); g.fillRect(x, y, 310, hh * e); g.restore();
          if (e < .6) return; g.globalAlpha = clamp((e - .6) / .3); text(p, x + 150, y + (p === 1 ? 215 : 190), an(p === 1 ? 210 : 170), "#141008"); text("−" + m[0].pct.toFixed(1) + "%", x + 155, y + (p === 1 ? 300 : 262), an(62), "#141008");
          m.slice(0, 2).forEach(function (r, q, a) { const l = up(r.name).split(" "), nm = l.length > 1 && up(r.name).length > 9 ? [l.slice(0, Math.ceil(l.length / 2)).join(" "), l.slice(Math.ceil(l.length / 2)).join(" ")] : [up(r.name)], tot = nm.length; if (a.length > 1) { const s2 = up(r.name); fit(g, s2, an, 44, 295, 24); text(s2, x + 155, y - 26 - (a.length - 1 - q) * 52, g.font, "#fff"); return; } nm.forEach(function (w, j) { fit(g, w, an, 62, 295, 28); text(w, x + 155, y - 28 - (tot - 1 - j) * 66, g.font, "#fff"); }); });
          if (p === 1 && m.length === 1) crown(x + 155, y - 225, .62, metal(g, 1, -118, -90, 236, 170)); g.globalAlpha = 1;
        });
        confetti(u, CONF[1], 80, true); g.fillStyle = "#0a0a0a"; g.fillRect(0, 1600, W, 320); g.fillStyle = "#fff"; g.fillRect(0, 1600, W / 2, 8); g.fillStyle = RED; g.fillRect(W / 2, 1600, W / 2, 8);
        text("#TEAMPOWERFITMALAYSIA", W / 2, 1712, an(56), "#fff"); text(t.foot, W / 2, 1778, mn(34, 600), "#a8a8a8"); flash(u);
      }
    };
    const p = plan(d);
    return { len: p[p.length - 1].b, plan: p, draw: function (time) { const s = p.filter(function (x) { return time < x.b; })[0] || p[p.length - 1]; g.save(); g.globalAlpha = 1; g.textBaseline = "alphabetic"; scene[s.k](s, Math.min(s.len, (time - s.a) / U)); g.restore(); } };
  }

  const load = function (src) { return new Promise(function (ok, no) { if (window.WDTMux) return ok(); const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); };
  function packets(buf) {   // cut the .aac file into its frames (each starts with a 7 byte header)
    const b = new Uint8Array(buf), l = []; let i = 0;
    while (i + 7 < b.length && b[i] === 0xff) { const n = (b[i + 3] & 3) << 11 | b[i + 4] << 3 | b[i + 5] >> 5; l.push(b.subarray(i + (b[i + 1] & 1 ? 7 : 9), i + n)); i += n; }
    return l;
  }
  const sum = function (rows) { return rows.length && rows.every(function (r) { return r.diff != null; }) ? rows.reduce(function (t, r) { return t + Math.abs(r.diff); }, 0) : null; };
  function data(o) { return { lang: o.lang, title: o.title, month: o.month, kind: o.kind, rows: o.rows, total: o.rows.length, sum: sum(o.rows) }; }

  function make(o) {
    if (typeof VideoEncoder === "undefined") return Promise.reject(new Error("old"));
    const cv = o.canvas, g = cv.getContext("2d", { alpha: false });
    return Promise.all([load("../vendor/mediabunny-mp4.js"), fetch("sound/ranking.aac").then(function (r) { if (!r.ok) throw new Error("net"); return r.arrayBuffer(); }), document.fonts ? Promise.all(FONTS.map(function (f) { return document.fonts.load(f); })).catch(function () {}) : 0]).then(async function (r) {
      const M = window.WDTMux, snd = packets(r[1]); let k = 1, rate = 5e6;
      if (!await M.canEncodeVideo("avc", { width: W, height: H, bitrate: rate })) { k = 2 / 3; rate = 3e6; if (!await M.canEncodeVideo("avc", { width: W * k, height: H * k, bitrate: rate })) throw new Error("old"); }   // weaker phones: 720 x 1280
      cv.width = W * k; cv.height = H * k; g.setTransform(k, 0, 0, k, 0, 0);
      const p = painter(g, data(o), o.images || {}), out_ = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: "in-memory" }), target: new M.BufferTarget() });
      const vs = new M.CanvasSource(cv, { codec: "avc", bitrate: rate, keyFrameInterval: 2 }), as = new M.EncodedAudioPacketSource("aac");
      out_.addVideoTrack(vs, { frameRate: FPS }); out_.addAudioTrack(as); await out_.start();
      // sound: the frames of each scene, one after the other
      let ai = 0; const sound = []; p.plan.forEach(function (s) { const c = CUT[s.k]; for (let i = 1; i <= c[1]; i++) sound.push(snd[c[0] + i]); });
      const meta = { decoderConfig: { codec: "mp4a.40.2", sampleRate: 48000, numberOfChannels: 2, description: new Uint8Array([0x11, 0x90]) } };
      const feed = async function (to) { for (; ai < sound.length && ai * FR <= to; ai++) await as.add(new M.EncodedPacket(sound[ai], "key", ai * FR, FR), ai ? undefined : meta); };
      const n = Math.round(p.len * FPS);
      try {
        for (let i = 0; i < n; i++) {
          if (o.stopped && o.stopped()) throw new Error("stop");
          p.draw(i ? i / FPS : 3.6);   // the very first picture is the finished title, because WhatsApp shows it before the video plays
          if (!i && o.first) o.first(cv.toDataURL("image/jpeg", .8));
          await vs.add(i / FPS, 1 / FPS); await feed(i / FPS);
          if (i % 6 === 0) { if (o.progress) o.progress(i / n); await new Promise(function (ok) { setTimeout(ok, 0); }); }   // let the phone breathe and show the picture
        }
        await feed(Infinity); await out_.finalize();
      } catch (e) { try { await out_.cancel(); } catch (x) {} throw e; }
      if (o.progress) o.progress(1);
      return new Blob([out_.target.buffer], { type: "video/mp4" });
    });
  }
  return { make: make, metal: metal, METAL: METAL, painter: painter, data: data, FONTS: FONTS, W: W, H: H };
})();
