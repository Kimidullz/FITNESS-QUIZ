/* TPFM leaderboard video: a sports-show countdown (Top 10, 3, 2, 1) drawn on a canvas, 1080 x 1920, 60 frames a second.
   The look is the one of the 30-second Remotion cut (/leaderboard-video, composition "Ranking"), redrawn so that phones can make it with a group's own names.
   The metal numbers, crown and podium are real 3D: ../vendor/stage3d.js, built from /leaderboard-video/src/phone/stage.ts. A phone without 3D gets flat metal numbers.
   The same drawing is used in two places, so both videos look the same:
   - the coach page: WDTVideo.make({ canvas, lang, title, month, kind: "w" | "s", rows: [{ pos, name, group, pct, diff }], images: { logo, icon }, progress, stopped }) -> Promise<Blob>. Made on the coach's own phone, nothing is uploaded.
   - the Remotion project in /leaderboard-video: WDTVideo.painter(g, WDTVideo.data({...}), { logo, icon, stage }).draw(seconds)
   WDTVideo.rank(participants) sorts and numbers a plain list. WDTVideo.metal(g, tier, x, y, w, h) also colours the ranking picture in groups.js. */
window.WDTVideo = (function () {
  const W = 1080, H = 1920, FPS = 60;
  const FR = 1024 / 48000, U = 47 * FR, BEAT = .5;   // the music is cut in half bars of 47 AAC frames (about 1 second, called U), and so is every scene. A kick every half U.
  // where each scene sits in sound/ranking.aac: [first frame, length in frames]. Printed by sound/music.py.
  const CUT = { intro: [4, 188], t10: [196, 282], tease: [482, 94], p3: [580, 141], p2: [725, 141], roll: [870, 94], p1: [968, 282], end: [1254, 235] };
  const RED = "#E11D2A", LT = "#FFB9BE", INK = "#09090D";   // LT: light red for small text, plain red is too dark to read on black
  const METAL = { 1: ["#FFF0A8", "#F9C22B", "#C98A06"], 2: ["#FFFFFF", "#CDD2DA", "#8E959F"], 3: ["#FFD9B0", "#DE9150", "#A65E24"] };
  // polished metal: bright sky, a hard dark horizon, then light bouncing back from the floor
  const SHINE = {
    1: [[0, "#7a4a04"], [.1, "#d9980f"], [.26, "#fff6c9"], [.4, "#fbcf3b"], [.5, "#b87708"], [.53, "#6d4203"], [.64, "#c98a10"], [.82, "#ffe98c"], [1, "#9a6206"]],
    2: [[0, "#565d68"], [.1, "#a9b1bd"], [.26, "#ffffff"], [.4, "#d5dbe4"], [.5, "#8a93a0"], [.53, "#49505b"], [.64, "#9aa3b0"], [.82, "#f7f9fc"], [1, "#6d7480"]],
    3: [[0, "#5b2a0c"], [.1, "#b8672c"], [.26, "#ffe3c4"], [.4, "#e79a5b"], [.5, "#9a4f1c"], [.53, "#532407"], [.64, "#b4662c"], [.82, "#ffc793"], [1, "#77380f"]]
  };
  const DARK = { 1: "#3d2401", 2: "#23272e", 3: "#2f1303" };
  // the five metals: rgb of the light, and dark / mid / light for letters. 0 = chrome, "r" = red
  const TONE = {
    0: { dark: "#5E0710", mid: "#D5DAE2", light: "#FFFFFF", rgb: "225,60,70" }, r: { dark: "#5E0710", mid: "#E11D2A", light: "#FF8A90", rgb: "225,29,42" },
    1: { dark: "#7A4E00", mid: "#F5B700", light: "#FFF1B0", rgb: "245,183,0" }, 2: { dark: "#4A515C", mid: "#B9C1CC", light: "#FFFFFF", rgb: "176,196,226" }, 3: { dark: "#5A2A0E", mid: "#C9793A", light: "#FFD9B5", rgb: "226,128,58" }
  };
  const T = {
    ms: { rank: "Ranking", nw: "{n} ahli berjaya menurunkan berat badan", ns: "{n} ahli berjaya menurunkan ukuran badan", sum: "Jumlah penurunan", who: "Siapa", no1: "nombor 1", champ: "Juara", n: "Nombor {n}", end: ["Tahniah", "semua"], foot: "Hasil setiap orang berbeza.", more: "dan {n} lagi" },
    en: { rank: "Ranking", nw: "{n} members lost weight", ns: "{n} members lost size", sum: "Total lost", who: "Who is", no1: "number 1", champ: "Champion", n: "Number {n}", end: ["Well done,", "everyone"], foot: "Results differ for everyone.", more: "and {n} more" }
  };
  const TAG = "#TEAMPOWERFITMALAYSIA", BRAND = "TEAM POWERFIT MALAYSIA";
  const bc = function (s) { return "italic 900 " + s + 'px "Barlow Condensed", Impact, sans-serif'; }, mo = function (s) { return "700 " + s + 'px "Plus Jakarta Sans", Arial, sans-serif'; };
  const FONTS = [bc(80), mo(40)];
  const clamp = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
  const rnd = function (i) { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const up = function (s) { return String(s).toUpperCase(); };
  // Motion. Time is in frames of 1/60 s with 30 to a beat, as in the Remotion cut.
  // The spring everything lands with: stiffness 220, damping 12, mass .7 (the same curve as Remotion's spring())
  const MASS = .7, W0 = Math.sqrt(220 / MASS), Z = 12 / (2 * Math.sqrt(220 * MASS)), WD = W0 * Math.sqrt(1 - Z * Z);
  const spring = function (s) { return s <= 0 ? 0 : 1 - Math.exp(-Z * W0 * s) * (Math.cos(WD * s) + Z * W0 / WD * Math.sin(WD * s)); };
  const slam = function (f, at) { return spring((f - at + 7) / 60); };                    // reaches its place on frame `at`, with a little overshoot
  const away = function (s, dist, knock) { return s < 1 ? (1 - s) * dist : (1 - s) * Math.sign(dist) * (knock || 26) * 5; };   // far travel: only a small knock past the end
  const zoom = function (s, from) { return s < 1 ? from + (1 - from) * s : 1 - (s - 1) * .22; };
  const bez = function (x) { x = clamp(x); if (x === 0 || x === 1) return x; let a = 0, b = 1; for (let i = 0; i < 20; i++) { const m = (a + b) / 2, n = 1 - m; if (3 * n * n * m * .16 + 3 * n * m * m * .3 + m * m * m < x) a = m; else b = m; } const n = 1 - a; return 3 * n * n * a + 3 * n * a * a + a * a * a; };   // cubic-bezier(.16, 1, .3, 1)
  const ease = function (f, from, len, a, b) { a = a == null ? 0 : a; b = b == null ? 1 : b; return a + (b - a) * bez((f - from) / len); };
  const decay = function (f, at, len) { return f < at ? 0 : Math.exp(-3 * (f - at) / len); };   // 1 at the hit, then it dies away
  const wave = function (x, i) { return (Math.sin(x * 1.7 + i * 4.1) + Math.sin(x * 2.9 + i * 1.3) * .6) / 1.6; };   // smooth random, -1..1

  function metal(g, tier, x, y, w, h) { const m = METAL[tier], l = g.createLinearGradient(x, y, x + w, y + h); l.addColorStop(0, m[0]); l.addColorStop(.45, m[1]); l.addColorStop(1, m[2]); return l; }
  function shine(g, tier, y, h, set) { const l = g.createLinearGradient(0, y, h * .12, y + h); (set || SHINE)[tier].forEach(function (s) { l.addColorStop(s[0], s[1]); }); return l; }
  function box(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  // text with tight tracking, letter by letter (Safari has no canvas letterSpacing). tr = extra space between letters, in px
  function wide(g, s, tr) { return g.measureText(s).width + tr * Math.max(0, s.length - 1); }
  function type(g, s, x, y, tr, how) { const c = Array.from(s); for (let i = 0; i < c.length; i++) g[how || "fillText"](c[i], x + g.measureText(c.slice(0, i + 1).join("")).width - g.measureText(c[i]).width + i * tr, y); }
  const track = function (size) { return -size * .018; };
  function fit(g, s, font, size, max, min) { for (;;) { g.font = font(size); if (wide(g, s, track(size)) <= max || size <= (min || 28)) return size; size -= 2; } }
  function cut(g, s, max, tr) { if (wide(g, s, tr) <= max) return s; while (s && wide(g, s + "…", tr) > max) s = s.slice(0, -1); return s.trim() + "…"; }
  // one or two lines, whichever keeps the letters bigger
  function lines(g, s, font, size, max) {
    const w = s.split(" "), one = fit(g, s, font, size, max); if (w.length < 2 || one > size * .8) return { l: [s], s: one };
    let best = null; for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(" "), b = w.slice(i).join(" "), z = Math.min(fit(g, a, font, size, max), fit(g, b, font, size, max)); if (!best || z > best.s) best = { l: [a, b], s: z }; }
    return best;
  }

  // Checks a plain list, sorts it by % lost and gives shared places: two people at 7 means the next one is 9.
  // The % is compared the way it is shown (one decimal), so two people who both show 1.4% share a place. Same rule as board.js.
  function rank(list) {
    if (!Array.isArray(list) || !list.length) throw new Error("No participants");
    const r = list.map(function (p, i) {
      const name = String(p.name == null ? "" : p.name).trim(), pct = Number(p.percentLost), kg = p.kgLost == null ? null : Number(p.kgLost), at = "Participant " + (i + 1) + (name ? " (" + name + ")" : "") + ": ";
      if (!name) throw new Error(at + "no name");
      if (p.percentLost == null || p.percentLost === "" || !isFinite(pct) || pct < 0 || pct > 100) throw new Error(at + "percentLost must be a number from 0 to 100");
      if (kg !== null && (!isFinite(kg) || kg < 0)) throw new Error(at + "kgLost must be a number, 0 or more");
      return { name: name, group: p.group || "", pct: Math.round(pct * 10) / 10, diff: kg };
    }).filter(function (p) { return p.pct > 0; });   // no loss, no place
    r.sort(function (a, b) { return b.pct - a.pct || (b.diff || 0) - (a.diff || 0) || a.name.localeCompare(b.name); });
    let pos = 0, prev = null; r.forEach(function (p, i) { if (p.pct !== prev) { pos = i + 1; prev = p.pct; } p.pos = pos; });
    return r;
  }

  function plan(d) {   // which scenes this group has
    const at = function (p) { return d.rows.filter(function (r) { return r.pos === p; }); }, t10 = d.rows.filter(function (r) { return r.pos > 3 && r.pos <= 10; }).slice(0, 12);
    const l = [["intro"]];
    if (t10.length) l.push(["t10", t10]);
    if (at(3).length || at(2).length) l.push(["tease"]);
    if (at(3).length) l.push(["p3", at(3)]); if (at(2).length) l.push(["p2", at(2)]);
    l.push(["roll"], ["p1", at(1)], ["end"]);
    let f = 0; return l.map(function (x) { const s = { k: x[0], rows: x[1] || [], a: f * FR, len: CUT[x[0]][1] / 47 }; f += CUT[x[0]][1]; s.b = f * FR; return s; });
  }

  function painter(g, d, im) {
    const t = T[d.lang === "en" ? "en" : "ms"], unit = d.kind === "w" ? " kg" : " cm", title = up(d.title), sub = up(t.rank + " \u2022 " + d.month), tag = d.tag || TAG, foot = d.foot || t.foot, brandName = d.brand || BRAND;
    const canvas = function (w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
    const layer = function (w, h, fn) { const c = canvas(w, h); fn(c.getContext("2d"), w, h); return c; };
    const add = function (fn) { g.globalCompositeOperation = "lighter"; fn(); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; };
    let stage = im.stage || null;   // the 3D part. If it stops working halfway, the flat numbers take over
    const solid = function (fn) { if (!stage) return null; try { if (stage.lost()) throw new Error("3D stopped"); return fn(); } catch (e) { stage = null; return null; } };

    // ---------- things drawn once ----------
    const stops = function (l, list) { list.forEach(function (s) { l.addColorStop(s[0], s[1]); }); return l; };
    const round = function (size, rgb, list) { return layer(size, size, function (c) { const h = size / 2; c.fillStyle = stops(c.createRadialGradient(h, h, 0, h, h, h), list.map(function (s) { return [s[0], "rgba(" + rgb + "," + s[1] + ")"]; })); c.fillRect(0, 0, size, size); }); };
    const SOFT = [[0, 1], [.2, .6], [.5, .17], [1, 0]], DISC = [[0, .42], [.78, .5], [.9, .75], [.97, 0]];
    const dot = round(128, "255,255,255", SOFT), ember = round(64, "255,203,77", SOFT), blurred = round(96, "245,183,0", DISC);
    const beam = layer(300, 900, function (c, w, h) {   // one spotlight, soft on both sides
      for (let x = 0; x < w; x++) { c.fillStyle = "rgba(255,255,255," + (Math.pow(Math.sin(Math.PI * x / (w - 1)), 2.1) * .6).toFixed(3) + ")"; c.beginPath(); c.moveTo(w / 2 + (x - w / 2) * .07, 0); c.lineTo(w / 2 + (x + 1 - w / 2) * .07, 0); c.lineTo(x + 1, h); c.lineTo(x, h); c.fill(); }
      c.globalCompositeOperation = "destination-in"; c.fillStyle = stops(c.createLinearGradient(0, 0, 0, h), [[0, "rgba(0,0,0,1)"], [.45, "rgba(0,0,0,.42)"], [1, "rgba(0,0,0,0)"]]); c.fillRect(0, 0, w, h);
    });
    const HZ = 1130;   // the horizon
    const crowd = layer(W, 420, function (c) { for (let i = 0; i < 1500; i++) { const near = Math.pow(rnd(i + 3), 1.5); c.fillStyle = "rgba(255,255,255," + (.06 + (1 - near) * .5 * rnd(i + 900)).toFixed(3) + ")"; c.beginPath(); c.arc(rnd(i + 2000) * W, 410 - near * 400, 1.4 + rnd(i + 5000) * 2.6, 0, 7); c.fill(); } });
    const vig = layer(W / 4, H / 4, function (c, w, h) { c.fillStyle = stops(c.createRadialGradient(w / 2, h * .46, 105, w / 2, h * .46, 308), [[0, "rgba(5,5,8,0)"], [1, "rgba(5,5,8,.82)"]]); c.fillRect(0, 0, w, h); });
    const flashPic = layer(W / 8, H / 8, function (c, w, h) { c.fillStyle = stops(c.createRadialGradient(w / 2, h * .46, 0, w / 2, h * .46, h * .54), [[0, "#FF8088"], [.3, "#F4404C"], [.6, RED], [1, "rgba(225,29,42,0)"]]); c.fillRect(0, 0, w, h); });
    const grain = [0, 1, 2].map(function (k) { return layer(256, 256, function (c) { const q = c.createImageData(256, 256); let n = 7919 * (k + 1); for (let i = 0; i < q.data.length; i += 4) { n = n * 48271 % 2147483647; q.data[i] = q.data[i + 1] = q.data[i + 2] = n & 255; q.data[i + 3] = 255; } c.putImageData(q, 0, 0); }); });
    const lights = canvas(W / 4, H / 4), lg = lights.getContext("2d");
    const whole = canvas(g.canvas.width, g.canvas.height), wg = whole.getContext("2d");   // one scene on its own, for the whip from one to the next
    // pictures of one scene (cards, titles) are made at first use and thrown away with the scene
    let pics = {}, picsOf = null;
    const pic = function (key, w, h, fn) { return pics[key] || (pics[key] = layer(Math.ceil(w), Math.ceil(h), fn)); };
    const drop = function () { Object.keys(pics).forEach(function (k) { pics[k].width = pics[k].height = 0; }); pics = {}; };

    // ---------- text ----------
    const say = function (c, s, x, y, font, size, fill, align) { c.fillStyle = fill; c.font = font(size); const tr = font === bc ? 0 : track(size), w = wide(c, s, tr); type(c, s, align === "left" ? x : align === "right" ? x - w : x - w / 2, y, tr); };
    const width = function (s, size) { g.font = bc(size); return g.measureText(s).width; };
    const amount = function (v) { return "\u2212" + v.toFixed(1); };
    const lost = function (r, v) { return r.diff == null ? "" : amount(Math.abs(r.diff) * (v == null ? 1 : v)) + unit; };
    const pc = function (r, v) { return amount(r.pct * (v == null ? 1 : v)) + "%"; };

    // A title cut out of metal: a dark side for depth, a face with a hard horizon, a light edge. A picture with its mask for the moving reflection
    const cutTitle = function (key, s, size, tone, deep) {
      const w = width(s, size), c0 = TONE[tone], pad = size * .14 + deep, pw = w + pad * 2, ph = size * 1.06 + deep + 10, by = size * .8, face = tone === 0 ? ["#fff", "#fff", "#AEB4BF", "#F4F6F9"] : [c0.light, c0.mid, c0.dark, c0.mid];
      const p = pic(key, pw, ph, function (c) {
        c.font = bc(size); c.lineJoin = "round"; for (let i = 0; i < deep; i++) { c.fillStyle = i ? c0.dark : "#000"; c.fillText(s, pad + (deep - i) * .55, by + (deep - i)); }
        c.fillStyle = stops(c.createLinearGradient(0, by - size * .7, 0, by), [[0, face[0]], [.5, face[1]], [.54, face[2]], [1, face[3]]]); c.fillText(s, pad, by); c.lineWidth = Math.max(1, size * .008); c.strokeStyle = c0.light; c.strokeText(s, pad, by);
      });
      return { p: p, mask: function () { return pic(key + "m", pw, ph, function (c) { c.font = bc(size); c.fillStyle = "#fff"; c.fillText(s, pad, by); }); }, pad: pad, by: by, w: w, size: size };
    };
    const putTitle = function (m, x, y, q, align) {   // x = middle (or left edge), y = the line the letters stand on, q = reflection 0..1
      const px = (align === "left" ? x : x - m.w / 2) - m.pad, py = y - m.by; g.drawImage(m.p, px, py); if (!(q > 0 && q < 1)) return;
      const k = m.mask(), c = pic("shine" + k.width + "x" + k.height, k.width, k.height, function () {}), z = c.getContext("2d"), at = -m.size * .6 + (k.width + m.size * .9) * q; z.globalCompositeOperation = "source-over"; z.clearRect(0, 0, k.width, k.height); z.drawImage(k, 0, 0); z.globalCompositeOperation = "source-in";
      z.fillStyle = stops(z.createLinearGradient(at, 0, at + m.size * .8, m.size * .4), [[0, "rgba(255,255,255,0)"], [.5, "rgba(255,255,255,.95)"], [1, "rgba(255,255,255,0)"]]); z.fillRect(0, 0, k.width, k.height); g.drawImage(c, px, py);
    };
    const around = function (x, y, k, fn) { g.save(); g.translate(x, y); g.scale(k, k); g.translate(-x, -y); fn(); g.restore(); };
    const shift = function (x, y, fn) { g.save(); g.translate(x, y); fn(); g.restore(); };
    // something that flies in fast leaves two faint copies behind
    const fly = function (f, at, fn) { if (f < at + 6) for (let j = 2; j > 0; j--) { const s = slam(f - j * 1.3, at); if (s > 0) { g.globalAlpha = .26 / j; fn(s, true); } } g.globalAlpha = 1; const s = slam(f, at); if (s > 0) fn(s, false); g.globalAlpha = 1; };
    // a red tab with slanted ends, open 0..1
    const tab = function (key, s, y, size, open) {
      if (open <= 0) return; const w = width(s, size) + size * 1.25, h = size * 1.2, k = h * .22, pw = w + 80, p = pic(key, pw, h + 24, function (c) {
        c.translate(40, 2); const shape = function (x, y0, w2) { c.beginPath(); c.moveTo(k + x, y0); c.lineTo(w2 + x, y0); c.lineTo(w2 - k + x, h + y0); c.lineTo(x, h + y0); c.closePath(); c.fill(); };
        c.fillStyle = "rgba(0,0,0,.5)"; shape(9, 12, w); c.fillStyle = stops(c.createLinearGradient(0, 0, w, h), [[0, "#A60E19"], [.5, "#F2303D"], [1, "#B0101C"]]); shape(0, 0, w); c.fillStyle = "#FF9AA0"; c.fillRect(k, 0, w - k, 1.5); c.fillStyle = "#fff"; shape(-22, 0, k + 11); shape(w - k + 10, 0, k + 11); say(c, s, w / 2, h / 2 + size * .35, bc, size, "#fff");
      }); g.save(); g.translate(W / 2, y); g.scale(open, 1); g.drawImage(p, -pw / 2, -2); g.restore();
    };

    // ---------- dark glass ----------
    const PAD = 60;
    const glass = function (key, x, y, w, h, tone, r, heat, q, inside) {   // heat 0..1 lights it up on a hit, q 0..1 runs a band of light across
      const rgb = TONE[tone].rgb, lt = TONE[tone].light, body = function (hot) { return function (c) {
        c.translate(PAD, PAD); c.save(); c.shadowColor = hot ? "rgba(" + rgb + ",.8)" : "rgba(0,0,0,.6)"; c.shadowBlur = hot ? 50 : 44; c.shadowOffsetY = hot ? 0 : 22; c.fillStyle = hot ? "rgba(" + rgb + ",.35)" : "rgba(16,16,22,.85)"; box(c, 0, 0, w, h, r); c.fill(); c.restore();
        c.save(); box(c, 0, 0, w, h, r); c.clip(); c.save(); c.translate(w / 2, h * 1.18); c.scale(w * .85 / 100, h * .9 / 100); c.fillStyle = stops(c.createRadialGradient(0, 0, 0, 0, 0, 100), [[0, "rgba(" + rgb + "," + (hot ? .8 : .36) + ")"], [.62, "rgba(" + rgb + ",0)"]]); c.fillRect(-100, -140, 200, 240); c.restore();
        if (!hot) { c.fillStyle = stops(c.createLinearGradient(0, 0, 0, h), [[0, "rgba(255,255,255,.085)"], [.46, "rgba(255,255,255,.02)"], [.47, "rgba(255,255,255,0)"]]); c.fillRect(0, 0, w, h); }
        c.save(); c.translate(w / 2, 0); c.scale(w * .38 / 100, .22); c.fillStyle = stops(c.createRadialGradient(0, 0, 0, 0, 0, 100), [[0, "rgba(" + rgb + ",.8)"], [1, "rgba(" + rgb + ",0)"]]); c.fillRect(-100, 0, 200, 100); c.restore(); c.restore();
        box(c, 0, 0, w, h, r); c.lineWidth = 1.5; c.strokeStyle = "rgba(" + rgb + "," + (hot ? 1 : .42) + ")"; c.stroke(); c.fillStyle = stops(c.createLinearGradient(r, 0, w - r, 0), [[0, "rgba(255,255,255,0)"], [.22, lt], [.5, "#fff"], [.78, lt], [1, "rgba(255,255,255,0)"]]); c.fillRect(r, -1, w - r * 2, 2); if (inside && !hot) inside(c);
      }; };
      const a = g.globalAlpha; g.drawImage(pic(key, w + PAD * 2, h + PAD * 2, body(false)), x - PAD, y - PAD); if (heat > .02) { const p = pic("hot" + w + "x" + h + tone, w + PAD * 2, h + PAD * 2, body(true)); g.globalCompositeOperation = "lighter"; g.globalAlpha = a * Math.min(1, heat); g.drawImage(p, x - PAD, y - PAD); g.globalCompositeOperation = "source-over"; g.globalAlpha = a; }
      if (q > 0 && q < 1) { const at = x - 260 + (w + 520) * q; g.save(); box(g, x, y, w, h, r); g.clip(); g.transform(1, 0, -.33, 1, (y + h / 2) * .33, 0); g.fillStyle = stops(g.createLinearGradient(at - 120, 0, at + 120, 0), [[0, "rgba(255,255,255,0)"], [.5, "rgba(255,255,255,.3)"], [1, "rgba(255,255,255,0)"]]); g.fillRect(at - 120, y - 20, 240, h + 40); g.restore(); }
    };

    // ---------- the arena ----------
    // The light on stage. Gold light on black turns green, so it is warmer than the gold of the letters
    const LIGHT = { r: [225, 29, 42], 1: [255, 156, 34], 2: [176, 196, 226], 3: [226, 128, 58] };
    const kick = function (u) { return Math.exp(-((u / BEAT) % 1) * 4.2); };   // 1 on the beat, then it fades
    let mood = null;   // the light of the scene before, so one colour turns into the next
    const arena = function (tone, power, f, time, bass, o) {
      o = o || {}; const q = clamp(f / 12), from = mood && mood.of !== o.of ? mood.now : mood ? mood.from : null, now = LIGHT[tone].concat(power); if (!mood || mood.of !== o.of) mood = { of: o.of, from: from, now: now };
      const mix = now.map(function (v, i) { return mood.from ? mood.from[i] + (v - mood.from[i]) * q : v; }), rgb = mix.slice(0, 3).map(Math.round).join(","), k = mix[3], shade = function (b, a) { return "rgb(" + mix.slice(0, 3).map(function (v) { return Math.round(b + v * a * k); }).join(",") + ")"; }, tint = function (a) { return "rgba(" + rgb + "," + clamp(a).toFixed(3) + ")"; };
      g.fillStyle = stops(g.createLinearGradient(0, 0, 0, HZ), [[0, INK], [.5, INK], [1, shade(9, .2)]]); g.fillRect(-60, -60, W + 120, HZ + 61); g.fillStyle = stops(g.createLinearGradient(0, HZ, 0, H), [[0, shade(8, .17)], [.4, INK], [1, "#050508"]]); g.fillRect(-60, HZ, W + 120, H - HZ + 60);
      // the soft lights are mixed in white on a quarter-size picture, coloured, then laid over the arena. It looks the same and phones finish much sooner
      const s = lg; s.setTransform(.25, 0, 0, .25, 0, 0); s.globalCompositeOperation = "source-over"; s.globalAlpha = 1; s.clearRect(0, 0, W, H); s.globalCompositeOperation = "lighter"; s.globalAlpha = clamp(.75 * k); s.drawImage(crowd, 0, HZ - 425);
      if (o.rays) for (let i = 0; i < 14; i++) { s.save(); s.translate(W / 2, 640); s.rotate(time * .21 + i * Math.PI / 7); s.globalAlpha = clamp((.62 + bass * .38) * o.rays); const wd = 560 + 240 * wave(time * .5, i); s.drawImage(beam, -wd / 2, 0, wd, 1500); s.restore(); }   // god rays turning behind the champion
      for (let i = 0; i < 7; i++) {   // stadium spotlights swinging from the roof
        const side = i - 3, sw = wave(time * (o.fast ? 1.8 : .57), i) * (.32 + (o.fast ? .25 : 0)), fl = i % 2 ? bass : bass * .45, z = 130 + fl * 190, x = W / 2 + side * 185;
        s.save(); s.translate(x, -70); s.rotate(side * -.05 + sw); s.globalAlpha = clamp((.5 + fl * .7) * k); s.drawImage(beam, -230, 0, 460, 1880); s.restore(); s.globalAlpha = clamp(.35 + fl * .65); s.drawImage(dot, x - z / 2, -26 - z / 2, z, z);
      }
      s.globalAlpha = clamp((.42 + bass * .5) * k); s.drawImage(dot, -420, HZ - 230, W + 840, 460); s.globalAlpha = (.1 + bass * .16) * k; s.drawImage(dot, W / 2 - 900, -200, 1800, 1800);
      s.globalCompositeOperation = "source-atop"; s.globalAlpha = .86; s.fillStyle = "rgb(" + rgb + ")"; s.fillRect(0, 0, W, H);
      add(function () { g.drawImage(lights, 0, 0, W, H); });
      // the laser floor: one row of tiles goes by on every beat
      const go = (f / 30) % 1; g.save(); g.beginPath(); g.rect(-60, HZ, W + 120, H - HZ + 60); g.clip(); g.globalCompositeOperation = "lighter";
      [[9, .05 + bass * .12], [2.2, .3 + bass * .62]].forEach(function (p) {
        g.strokeStyle = stops(g.createLinearGradient(0, HZ, 0, H), [[0, tint(p[1] * .35)], [.25, tint(p[1])], [1, tint(p[1] * .45)]]); g.lineWidth = p[0]; g.beginPath(); for (let i = -15; i <= 15; i++) { g.moveTo(W / 2 + i * 24, HZ); g.lineTo(W / 2 + i * 320, H + 60); } g.stroke();
        for (let i = 0; i < 15; i++) { const z = i + 1 - go, y = HZ + 1450 / (z * 1.5 + .3); if (y > H + 60) continue; g.lineWidth = Math.max(.8, p[0] * 2.4 / z); g.beginPath(); g.moveTo(-60, y); g.lineTo(W + 60, y); g.stroke(); }
      }); g.restore();
      // embers: small and sharp far away, big and out of focus near the lens. For the champion they rain down
      add(function () {
        for (let i = 0; i < 80; i++) {
          const n = Math.pow(rnd(i + 31), 1.6), big = n > .62, x = rnd(i + 143) * (W + 200) - 100 + wave(time * .4, i) * (40 + n * 130), v = (54 + n * 312) * (o.rays ? (big ? 1.7 : -2.4) : o.fast ? 2.4 : 1), y = ((rnd(i + 77) * (H + 400) - time * v) % (H + 400) + H + 400) % (H + 400) - 200, z = big ? 34 + (n - .62) * 210 : 9 + n * 30;
          g.globalAlpha = clamp((big ? .17 : .85) * (.55 + .45 * wave(time * 2.6, i + 40)) * (.65 + bass * .35)); g.drawImage(big ? blurred : ember, x - z / 2, y - z / 2, z, z);
        }
      });
      g.drawImage(vig, -60, -60, W + 120, H + 120);
    };

    // ---------- the show's frame: logo on top, running text below ----------
    const brand = function (k) {
      if (k <= 0) return; shift(away(k, -720), 0, function () {
        g.drawImage(pic("brand", W, 200, function (c) {
          const x = 54, y = 58; c.save(); box(c, x, y, 88, 88, 18); c.clip(); c.fillStyle = "#fff"; c.fillRect(x, y, 88, 88); if (im.icon) c.drawImage(im.icon, x, y, 88, 88); c.restore();
          c.font = bc(50); say(c, cut(c, title, 850, 0), 162, 101, bc, 50, "#fff", "left"); say(c, sub, 162, 143, bc, 34, LT, "left");
        }), 0, 0);
      });
    };
    let tick = null;
    const ticker = function (time) {
      const y = 1812, h = 66, s = [brandName, tag, up(foot).replace(/\.$/, ""), title + " " + sub].join("   /   ") + "   /   "; if (!tick) { const w = width(s, 40); tick = { w: w, p: layer(Math.ceil(w) + 20, h, function (c) { c.font = bc(40); c.fillStyle = "#fff"; c.fillText(s, 0, 48); }) }; }
      g.fillStyle = "rgba(10,10,14,.9)"; g.fillRect(-60, y, W + 120, h); g.fillStyle = stops(g.createLinearGradient(0, 0, W, 0), [[0, "#fff"], [.46, "#fff"], [.54, RED], [1, RED]]); g.fillRect(-60, y, W + 120, 4);
      for (let x = -((time * 126) % tick.w); x < W; x += tick.w) g.drawImage(tick.p, x, y);
    };

    // ---------- flat metal numbers, for a phone without 3D ----------
    const flat = function (key, s, size, tier, deep, x, y, k) {
      g.font = bc(size); const w = g.measureText(s).width, p = pic(key, w + size * .4, size * 1.1, function (c) { const bx = size * .15, by = size * .85; c.font = bc(size); for (let i = deep; i > 0; i -= 1.5) { c.fillStyle = i > deep - 3 ? "#000" : DARK[tier]; c.fillText(s, bx + i * .55, by + i); } c.fillStyle = "#fff"; c.fillText(s, bx - size * .006, by - size * .007); c.fillStyle = shine(c, tier, by - size * .72, size * .74); c.fillText(s, bx, by); });
      g.save(); g.translate(x, y); g.scale(k, k); g.drawImage(p, -w / 2 - size * .15, -size * .85); g.restore();
    };
    const flatStage = function (tier, cy) { g.drawImage(pic("stage", 900, 190, function (c) { c.beginPath(); c.ellipse(450, 100, 400, 62, 0, 0, 7); c.fillStyle = DARK[tier]; c.fill(); c.beginPath(); c.ellipse(450, 78, 400, 62, 0, 0, 7); c.fillStyle = metal(c, tier, 50, 20, 800, 120); c.fill(); c.beginPath(); c.ellipse(450, 78, 366, 52, 0, 0, 7); c.fillStyle = INK; c.fill(); }), W / 2 - 450, cy - 82); };

    // ---------- the scenes. f = frames since the scene began, 30 to a beat ----------
    const glowAt = function (rgb, x, y, w, h, a) { const p = pic("glow" + rgb, 128, 128, function (c) { c.fillStyle = stops(c.createRadialGradient(64, 64, 0, 64, 64, 64), [[0, "rgba(" + rgb + ",.62)"], [.45, "rgba(" + rgb + ",.2)"], [1, "rgba(" + rgb + ",0)"]]); c.fillRect(0, 0, 128, 128); }); add(function () { g.globalAlpha = clamp(a); g.drawImage(p, x, y, w, h); }); };
    // digits on wheels, like a stadium scoreboard: they all stop together. `right` is where the number ends, so "kg" never moves
    const wheels = function (value, p, right, y, size) {
      g.font = bc(size); const digits = value.toFixed(1).split(""), zero = g.measureText("0").width, l = digits.map(function (c, i) { if (c === ".") return { c: c, w: g.measureText(".").width }; const turns = Number(c) + 10 * (Math.min(i, 3) + 1), left = turns * (1 - p); return { c: c, turns: turns, left: left, w: g.measureText(c).width + (zero - g.measureText(c).width) * clamp(left / 3) }; });
      let x = right - l.reduce(function (s, q) { return s + q.w; }, 0); g.fillStyle = "#fff"; l.forEach(function (q) {
        if (q.c === ".") g.fillText(".", x, y); else { const now = q.turns - q.left; g.save(); g.beginPath(); g.rect(x - size * .2, y - size * .76, q.w + size * .4, size * .8); g.clip(); [Math.floor(now), Math.floor(now) + 1].forEach(function (k) { if (k > q.turns) return; const s = String(k % 10); g.fillText(s, x + (q.w - g.measureText(s).width) / 2, y + (now - k) * size * .9); }); g.restore(); } x += q.w;
      });
    };
    const scene = {
      intro: function (s, f, time, bass) {
        const lift = ease(f, 48, 22);   // the logo first, then it makes room for the name
        fly(f, 6, function (k) { around(W / 2, 540 - 186 * lift, zoom(k, 6) * (1 - .18 * lift), function () { const x = 200, y = 330 - 186 * lift, w = 680, h = 420; g.save(); g.fillStyle = "rgba(225,29,42,.28)"; box(g, x - 12, y - 12, w + 24, h + 24, 58); g.fill(); g.fillStyle = RED; box(g, x - 4, y - 4, w + 8, h + 8, 52); g.fill(); g.fillStyle = "#fff"; box(g, x, y, w, h, 48); g.fill(); if (im.logo) { const k2 = Math.min(w * .88 / im.logo.width, h * .8 / im.logo.height), lw = im.logo.width * k2, lh = im.logo.height * k2; g.drawImage(im.logo, x + (w - lw) / 2, y + (h - lh) / 2, lw, lh); } g.restore(); }); });
        const l = lines(g, title, bc, 262, 960), two = l.l.length > 1; l.l.forEach(function (x, i) { fly(f, 60 + i * 5, function (k, ghost) { shift(away(k, i ? 900 : -900), 0, function () { around(W / 2, 800, zoom(k, 1.7), function () { putTitle(cutTitle("ti" + i, x, l.s, 0, 12), W / 2, two ? (i ? 965 : 965 - l.s * .77) : 900, ghost ? 0 : ease(f, 76, 60)); }); }); }); });
        tab("date", sub, 1032, 78, slam(f, 82)); const full = d.sum != null, ph = full ? 500 : 190, py = full ? 1230 : 1330, pop = decay(f, 180, 34), k = slam(f, 105); if (k <= 0) return;
        shift(0, away(k, 900), function () { around(W / 2, py + ph / 2, 1 + (full ? .045 * pop : 0), function () {
          if (full && pop > .02) glowAt("255,90,100", -260, 1000, 1600, 1000, pop);
          glass("sum", 60, py, 960, ph, "r", 36, full ? Math.max(pop, bass * .25) : bass * .25, ease(f, 180, 44), function (c) { const a = t[d.kind === "w" ? "nw" : "ns"].replace("{n}", d.total).replace(/^1 members/, "1 member"), z = fit(c, a, mo, 50, 880); say(c, a, 480, full ? 92 : 112, mo, z, "#fff"); if (full) say(c, up(t.sum), 480, 182, bc, 74, LT); });
          if (full) { const v = d.sum.toFixed(1), z = Math.min(330, 820 / width(v + unit, 1000) * 1000), left = W / 2 - width(v + unit, z) / 2, nr = left + width(v, z); g.fillStyle = "#fff"; g.font = bc(z); g.fillText(unit.trim(), nr + z * .16, py + 452); wheels(d.sum, ease(f, 120, 60), nr, py + 452, z); }
        }); });
      },
      t10: function (s, f, time, bass) {
        const top = cutTitle("top", "TOP", 330, 0, 12), ten = cutTitle("ten", "10", 330, "r", 12); fly(f, 8, function (k) { shift(away(k, -1000), 0, function () { putTitle(top, 54, 436, ease(f, 24, 50), "left"); }); }); fly(f, 15, function (k) { around(720, 320, zoom(k, 3.4), function () { putTitle(ten, 590, 436, ease(f, 34, 50), "left"); }); });
        const n = s.rows.length, gap = n > 8 ? 10 : 14, h = Math.min(n < 4 ? 210 : 172, 1300 / n - gap), y0 = 486 + Math.max(0, 1300 - n * (h + gap)) * .3, every = n > 9 ? 15 : 30 * Math.max(1, Math.min(2, Math.floor(8 / Math.max(1, n - 1)))), in_ = 30 + (n - 1) * every + 30;
        const pct = !s.rows.every(function (r) { return r.diff != null; }), kz = Math.min(118, h * .68), pz = kz * .58, col = 1000 - Math.max.apply(null, s.rows.map(function (r) { return r.diff == null ? width(pc(r), kz) : width(lost(r), kz); }));
        s.rows.forEach(function (r, i) {   // the lowest place comes first, so they climb up to number 4
          const at = 30 + (n - 1 - i) * every, y = y0 + i * (h + gap), side = i % 2 ? 1 : -1, v = ease(f, at, 26), sp = h - kz * .7 - pz * .7, l1 = y + sp * .36 + kz * .7, q = f < in_ ? ease(f, at + 3, 34) : ease(f, in_ + (n - i) * 4, 40);
          fly(f, at, function (k, ghost) { g.save(); g.translate(W / 2 + away(k, side * 1150, 30), y + h / 2); g.rotate(k < 1 ? (1 - k) * side * .087 : 0); g.translate(-W / 2, -y - h / 2);
            glass("c" + i, 50, y, 980, h, "r", 26, ghost ? 0 : decay(f, at, 26), ghost ? 0 : q, function (c) {
              c.save(); box(c, 0, 0, 980, h, 26); c.clip(); c.beginPath(); c.moveTo(0, 0); c.lineTo(168, 0); c.lineTo(134, h); c.lineTo(0, h); c.closePath(); c.fillStyle = stops(c.createLinearGradient(0, 0, 0, h), [[0, "#FF4A56"], [.5, RED], [1, "#8A0B15"]]); c.fill(); c.strokeStyle = "#FF9AA0"; c.lineWidth = 2; c.beginPath(); c.moveTo(168, 0); c.lineTo(134, h); c.stroke(); c.restore();
              const bz = Math.min(122, h * .74), mw = col - 50 - 206 - 24; say(c, String(r.pos), 72, h / 2 + bz * .35, bc, bz, "#fff"); const z = fit(c, r.name, mo, Math.min(70, h * .42), mw, 34), has = r.group && h > 84; c.font = mo(z); say(c, cut(c, r.name, mw, track(z)), 206, h / 2 + (has ? -2 : z * .35), mo, z, "#fff", "left"); if (has) { c.font = mo(30); say(c, cut(c, r.group, mw, track(30)), 206, h / 2 + 42, mo, 30, "rgba(255,255,255,.75)", "left"); }
            });
            if (r.diff == null) say(g, pc(r, v), col, y + h / 2 + kz * .35, bc, kz, "#fff", "left"); else { say(g, lost(r, v), col, l1, bc, kz, "#fff", "left"); say(g, pc(r, v), col, l1 + sp * .28 + pz * .7, bc, pz, LT, "left"); } g.restore(); });
        });
      },
      tease: function (s, f, time, bass) {
        const c = solid(function () { return stage.countdown(f, bass); }); if (c) { g.drawImage(c, 0, 190, W, 1500); return; }
        fly(f, 3, function (k) { around(W / 2, 780, zoom(k, 2.4), function () { putTitle(cutTitle("top", "TOP", 420, 0, 16), W / 2, 880, 0); }); }); [3, 2, 1].forEach(function (p, i) { fly(f, 30 + i * 30, function (k) { flat("t" + p, String(p), 480, p, 18, W / 2 - 280 + i * 280, 1290, zoom(k, 2.4)); }); });
      },
      p3: function (s, f, time, bass) { winner(s, f, 3, bass); }, p2: function (s, f, time, bass) { winner(s, f, 2, bass); }, p1: function (s, f, time, bass) { winner(s, f, 1, bass); },
      roll: function (s, f, time, bass) {   // who is number 1: the words close in while the light bars fill up
        const e = clamp(f / 120); for (let i = 0; i < 9; i++) { const run = (e * e * 7 + e * 3) % 1, near = 1 - Math.min(1, Math.abs(((1 - i / 9 - run + 1.5) % 1) - .5) * 3.2); [34, W - 56].forEach(function (x) { g.globalAlpha = .12 + .88 * near; g.fillStyle = i % 2 ? "#F1F2F5" : RED; box(g, x, 330 + i * 146, 22, 118, 11); g.fill(); }); } g.globalAlpha = 1;
        const j = e * e * 11, who = cutTitle("who", up(t.who), 270, 0, 11), z = Math.min(330, 800 / width(up(t.no1), 1000) * 1000), no1 = cutTitle("no1", up(t.no1), z, 1, 14);
        shift(wave(time * 20, 1) * j, 60 + wave(time * 20, 2) * j, function () { around(W / 2, 960, .96 + e * .13 + bass * .015, function () {
          fly(f, 6, function (k) { around(W / 2, 760, zoom(k, 2.6), function () { putTitle(who, W / 2, 850, ease(f, 14, 50)); }); }); fly(f, 30, function (k) { around(W / 2, 1000, zoom(k, 3), function () { putTitle(no1, W / 2, 1110, (f / 46) % 1); }); });
          for (let i = 0; i < 12; i++) { const on = slam(f, 36 + i * 6.4), x = 132 + i * 68, bar = function () { g.beginPath(); g.moveTo(20, 0); g.lineTo(66, 0); g.lineTo(46, 92); g.lineTo(0, 92); g.closePath(); g.fill(); }; g.save(); g.translate(x, 1210); g.fillStyle = "rgba(255,255,255,.09)"; bar(); if (on > 0) { g.globalAlpha = clamp(on); g.translate(33, 46); g.scale(.4 + .6 * on, .4 + .6 * on); g.translate(-33, -46); g.fillStyle = i % 2 ? "#fff" : RED; bar(); } g.restore(); }
        }); });
      },
      end: function (s, f, time, bass) {
        glowAt("245,150,20", -100, 420, 1280, 1500, .5 + bass * .4);
        const by = [2, 1, 3].map(function (p) { return d.rows.filter(function (r) { return r.pos === p; }); }).filter(function (m) { return m.length; }), tall = { 1: 4.3, 2: 3.55, 3: 3.1 }, when = { 1: 90, 2: 60, 3: 30 };
        const steps = by.map(function (m, i) { const p = m[0].pos; return { place: p, x: (i - (by.length - 1) / 2) * 2.08, height: tall[p], at: when[p], m: m }; }), top = 1812 - 1290 + 100;
        const c = solid(function () { return stage.podium(steps, f, bass); }), eye = c ? stage.project(f) : null;
        if (c) { const q = c.height / 1290; g.drawImage(c, 0, 0, c.width, 1156 * q, 0, top, W, 1156); g.fillStyle = "#08080c"; g.fillRect(-60, top + 1156, W + 120, 42); } else {   // cut just above the running text: the steps rise from behind it
          g.fillStyle = "#0b0b10"; g.fillRect(-60, 1706, W + 120, 120); g.fillStyle = RED; g.fillRect(-60, 1752, W + 120, 6); }
        steps.forEach(function (st) {
          const p = st.place, k = slam(f, st.at), one = st.m.length === 1, r = st.m[0], v = ease(f, st.at + 6, 30); let x, roof, num, unitPx;
          if (c) { const a = eye(st.x, st.height, .75), b = eye(st.x, st.height, 0), n = eye(st.x, st.height - (p === 1 ? 1.72 : 1.48), .75); x = a.x; roof = top + b.y - 18; num = top + n.y; unitPx = a.unit; }
          else { x = W / 2 + st.x * 166; const y = 1706 - st.height * 164 * Math.min(1, k); if (k <= 0) return; g.fillStyle = "#101016"; g.fillRect(x - 160, y, 320, 1706 - y); g.fillStyle = metal(g, p, x - 164, y, 328, 28); g.fillRect(x - 164, y, 328, 28); g.fillRect(x - 160, y, 8, 1706 - y); g.fillRect(x + 152, y, 8, 1706 - y); flat("pod" + p, String(p), p === 1 ? 290 : 250, p, 10, x, y + (p === 1 ? 280 : 240), 1); roof = y - 22; num = y + (p === 1 ? 282 : 243); unitPx = 164; }
          const q = slam(f, st.at + 10); if (q <= 0) return; const kz = Math.min(unitPx * .6, 292 / width(lost(r) || pc(r), 1000) * 1000), pz = kz * .62, keep = st.m.length > (p === 1 ? 2 : 3) ? (p === 1 ? 1 : 2) : 3, names = st.m.slice(0, keep);   // the crown needs room above number 1
          around(x, roof, q, function () { let y = roof; if (one) { const wd = r.name.split(" "), l = wd.length > 1 && r.name.length > 8 ? [wd.slice(0, Math.ceil(wd.length / 2)).join(" "), wd.slice(Math.ceil(wd.length / 2)).join(" ")] : [r.name], z = Math.min.apply(null, l.map(function (n) { return fit(g, n, mo, unitPx * .335, 320, 26); })); l.reverse().forEach(function (n) { say(g, n, x, y, mo, z, "#fff"); y -= z * 1.06; }); } else { if (st.m.length > keep) { say(g, "+" + (st.m.length - keep), x, y, mo, 34, "#fff"); y -= 42; } names.slice().reverse().forEach(function (n) { const z = fit(g, n.name, mo, 42, 320, 24); say(g, n.name, x, y, mo, z, "#fff"); y -= 46; }); } });
          if (one && r.diff != null) { say(g, lost(r, v), x, num + kz * .7 + unitPx * .2, bc, kz, "#fff"); say(g, pc(r, v), x, num + kz * .7 + pz * .7 + unitPx * .36, bc, pz, TONE[p].light); } else say(g, pc(r, v), x, num + kz * .7 + unitPx * .2, bc, kz, "#fff");
        });
        const h = t.end.map(up), z = Math.min.apply(null, [222].concat(h.map(function (x) { return 900 / width(x, 1000) * 1000; }))), bw = width(brandName, 62), bx = W / 2 - (bw + 118) / 2;
        shift(0, away(slam(f, 8), -500), function () { g.save(); box(g, bx, 70, 96, 96, 20); g.clip(); g.fillStyle = "#fff"; g.fillRect(bx, 70, 96, 96); if (im.icon) g.drawImage(im.icon, bx, 70, 96, 96); g.restore(); say(g, brandName, bx + 118, 140, bc, 62, "#fff", "left"); });
        h.forEach(function (x, i) { fly(f, 14 + i * 7, function (k, ghost) { around(W / 2, 380, zoom(k, 2.8), function () { putTitle(cutTitle("h" + i, x, z, 0, 12), W / 2, i ? 570 : 362, ghost ? 0 : ease(f, 34 + i * 6, 70)); }); }); });
      }
    };
    // number 3, 2 or 1 on its stage, then the plate with the name. A shared place gives everyone a line
    const winner = function (s, f, p, bass) {
      const rgb = TONE[p].rgb, land = decay(f, 30, 40), m = s.rows; glowAt(p === 1 ? "255,156,34" : rgb, -160, 60, 1400, 1300, .34 + .4 * bass + .5 * land);
      const go = ease(f, 30, 40); if (f >= 30 && go < 1) add(function () { [0, .18].forEach(function (late) { const q = clamp((go - late) / (1 - late)); g.globalAlpha = .75 * (1 - q); g.strokeStyle = TONE[p].light; g.lineWidth = 26 * (1 - q) + 1; g.beginPath(); g.ellipse(W / 2, 1075, 180 + 900 * q, 44 + 230 * q, 0, 0, 7); g.stroke(); }); });
      const n = s.rows.length, hs = 1 - Math.max(0, Math.min(n, 6) - 3) * .055, c = solid(function () { return stage.hero(p, f, bass); }); g.save(); g.translate(W / 2, 150); g.scale(hs, hs); g.translate(-W / 2, -150); if (c) g.drawImage(c, 0, 130, W, 1200); else { flatStage(p, 1080); const k = slam(f, 30); flat("num", String(p), 840, p, 30, W / 2 - 14, 1080 - (k < 1 ? (1 - k) * 500 : 0), 1); } g.restore();
      const lab = up(p === 1 ? t.champ : t.n.replace("{n}", p)), many = n > 1, py = 1230 - Math.max(0, Math.min(n, 6) - 3) * 62, ph = 1740 - py;
      fly(f, 45, function (k, ghost) { shift(0, away(k, 760), function () { around(W / 2, 1480, zoom(k, 1.25), function () {
        glass("win", 50, py, 980, ph, p, 36, ghost ? 0 : decay(f, 45, 30), ghost ? 0 : ease(f, 51, 50)); const v = ease(f, 48, 30), lt = TONE[p].light;
        if (!many) {
          const r = m[0], l = lines(g, up(r.name), bc, 170, 880), gr = r.group ? 52 : 0, two = l.l.length > 1; if (two) l.s = Math.min(l.s, 122); const y0 = py + (two ? 76 + l.s * .7 : 218 - gr * .5), lh = l.s * .88; l.l.forEach(function (x, i) { putTitle(cutTitle("nm" + i, x, l.s, 0, 7), W / 2, y0 + i * lh, ghost ? 0 : ease(f, 59, 60)); }); if (gr) say(g, r.group, W / 2, y0 + (l.l.length - 1) * lh + (two ? 44 : 54), mo, two ? 34 : 38, "rgba(255,255,255,.8)");
          const a = lost(r), b = pc(r), z = a ? 236 : 260, w1 = a ? width(a, z) + 76 : 0, w2 = a ? width(b, z * .6) : width(b, z), sc = Math.min(1, 884 / (w1 + w2)) * (two ? .76 : 1), y = py + ph - (two ? 44 : 62), x = W / 2 - (w1 + w2) * sc / 2; around(W / 2, y, 1 + .06 * decay(f, 67, 14), function () { if (a) { say(g, lost(r, v), x, y, bc, z * sc, "#fff", "left"); g.fillStyle = lt; g.globalAlpha *= .6; g.fillRect(x + (w1 - 38) * sc, y - z * sc * .64, 3, z * sc * .6); g.globalAlpha = 1; } say(g, pc(r, v), x + w1 * sc, y, bc, (a ? z * .6 : z) * sc, a ? lt : "#fff", "left"); });
        } else {
          const show = m.slice(0, 6), more = n > 6 ? 44 : 0, h = Math.min(190, (ph - 96 - more) / show.length), y0 = py + 76 + (ph - 96 - more - h * show.length) / 2, kz = Math.min(130, h * .86), pz = kz * .6, w1 = Math.max.apply(null, show.map(function (r) { return width(lost(r), kz); })), w2 = Math.max.apply(null, show.map(function (r) { return width(pc(r), lost(r) ? pz : kz); })), xk = 990 - w2 - (w1 ? w1 + 28 : 0), mw = xk - 90 - 24;
          show.forEach(function (r, i) { const mid = y0 + h * (i + .5), q = slam(f, 52 + i * 4), z = fit(g, r.name, mo, Math.min(66, h * .5), mw, 34), gr = r.group && h > 80; if (q <= 0) return; shift(away(q, 300), 0, function () { g.font = mo(z); say(g, cut(g, r.name, mw, track(z)), 90, mid + (gr ? 0 : z * .35), mo, z, "#fff", "left"); if (gr) { g.font = mo(28); say(g, cut(g, r.group, mw, track(28)), 90, mid + 38, mo, 28, "rgba(255,255,255,.75)", "left"); } if (lost(r)) { say(g, lost(r, v), xk, mid + kz * .35, bc, kz, "#fff", "left"); say(g, pc(r, v), 990, mid + kz * .35, bc, pz, lt, "right"); } else say(g, pc(r, v), 990, mid + kz * .35, bc, kz, "#fff", "right"); }); });
          if (more) say(g, t.more.replace("{n}", n - 6), W / 2, py + ph - 26, mo, 30, "rgba(255,255,255,.8)");
        }
        tab("lab", lab, py - 58, 94, slam(f, 51));
      }); }); });
    };

    // light, how strong, and the moments that shake the camera: [frame, strength]
    const LOOK = {
      intro: ["r", 1, [[0, .7], [60, .7], [180, 1.1]]], t10: ["r", 1, [[0, .6]]], tease: ["r", 1.15, [[0, .8], [30, .6], [60, .7], [90, .9]]], p3: [3, 1, [[30, 1.1]]], p2: [2, .95, [[30, 1.15]]], roll: ["r", .5, [], { fast: true }], p1: [1, 1.15, [[30, 1.7], [60, .6]], { rays: 1 }], end: [1, .8, [[30, .6], [60, .7], [90, 1], [120, .7]], { rays: 1 }]
    };
    const FLASH = { t10: .6, tease: .7, p3: .6, p2: .65, roll: .35, p1: .6, end: .6 };   // one soft flash per scene, never more than 3 in a second, so the video is safe for people who react to flashing
    const streaks = function (go) { g.save(); g.translate(W / 2, H / 2); g.lineCap = "round"; for (let i = 0; i < 34; i++) { const a = (i / 34) * Math.PI * 2 + rnd(i + 5) * .16, x = 130 + rnd(i + 50) * 260 + go * 900, l = 90 + rnd(i + 90) * 420 * go; g.globalAlpha = .5 * (1 - go); g.strokeStyle = i % 3 ? "#fff" : RED; g.lineWidth = 2 + rnd(i + 130) * 5; g.beginPath(); g.moveTo(Math.cos(a) * x, Math.sin(a) * x); g.lineTo(Math.cos(a) * (x + l), Math.sin(a) * (x + l)); g.stroke(); } g.restore(); };
    const p = plan(d), last = p[p.length - 1];
    return { len: last.b, plan: p, draw: function (time) {
      const i = time >= last.b ? p.length - 1 : Math.max(0, p.findIndex(function (x) { return time < x.b; })), s = p[i], next = p[i + 1]; if (picsOf !== s) { drop(); picsOf = s; }
      const u = Math.min(s.len, (time - s.a) / U), f = u * 60, end = s.len * 60, look = LOOK[s.k], bass = s.k === "roll" ? .35 + .3 * Math.abs(Math.sin(f / 9)) * f / 120 : s.k === "end" && f > 150 ? decay(f, 120, 90) : kick(u), o = Object.assign({ of: i }, look[3]); if (o.rays) o.rays = s.k === "p1" ? clamp((f - 26) / 14) : 1;
      g.save(); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.textBaseline = "alphabetic"; g.textAlign = "left"; g.imageSmoothingQuality = "high";
      // a camera on a shoulder: always moving a little, and every impact shakes it
      const hit = look[2].reduce(function (a, x) { return Math.max(a, x[1] * decay(f, x[0], 24)); }, 0), cx = wave(time * .5, 1) * 7 + wave(time * 17, 2) * hit * 30, cy = wave(time * .6, 3) * 9 + wave(time * 19, 4) * hit * 36, cz = 1.014 + hit * .028;
      g.save(); g.translate(W / 2 + cx, H / 2 + cy); g.rotate((wave(time * .4, 5) * .22 + wave(time * 15, 6) * hit * .9) * Math.PI / 180); g.scale(cz, cz); g.translate(-W / 2, -H / 2);
      arena(look[0], look[1], f, time, bass, o);
      // every scene flies in from behind the camera and whips out through it
      const come = i ? slam(f, 7) : 1, leave = next ? Math.pow(ease(f, end - 9, 9), 2) : 0;
      if (come > .985 && come < 1.02 && !leave || !i && !leave) scene[s.k](s, f, time, bass);
      else {
        const main = g, k = g.canvas.width / W; wg.setTransform(1, 0, 0, 1, 0, 0); wg.clearRect(0, 0, whole.width, whole.height); wg.setTransform(k, 0, 0, k, 0, 0); wg.imageSmoothingQuality = "high"; g = wg; g.save(); scene[s.k](s, f, time, bass); g.restore(); g = main;
        const z = zoom(come, .62) + leave * 1.5, a = Math.min(1, i ? (f + 1) / 3 : 1) * (1 - leave), speed = Math.max(leave, i ? clamp(1 - f / 6) : 0), n = speed > .04 ? 5 : 1;   // the blur of a fast zoom: five copies, each a little bigger
        for (let j = 0; j < n; j++) { const zz = z * (1 + j * .035 * speed); g.globalAlpha = a / (j + 1); g.drawImage(whole, W / 2 - W * zz / 2, H / 2 - H * zz / 2, W * zz, H * zz); } g.globalAlpha = 1;
      }
      g.restore();
      const first = p.findIndex(function (x) { return x.k !== "intro"; }), tl = p.length - 1; if (i >= first && i < tl) brand(i === first ? slam(f, 14) : 1);
      ticker(time);
      const light = FLASH[s.k] ? decay(f, 0, 9) * FLASH[s.k] : 0, soon = next && FLASH[next.k] ? ease(f, end - 6, 6) * .5 * FLASH[next.k] : 0; if (light + soon > .02) add(function () { g.globalAlpha = clamp(light + soon); g.drawImage(flashPic, -60, -60, W + 120, H + 120); });
      if (i && f < 12) streaks(ease(f + 9, 0, 20)); else if (next && end - f < 9) streaks(ease(9 - (end - f), 0, 20));
      g.globalAlpha = .035; g.fillStyle = g.createPattern(grain[Math.floor(time * 30) % 3], "repeat"); g.globalCompositeOperation = "lighter"; g.fillRect(0, 0, W, H); g.restore();
    } };
  }

  const load = function (src, has) { return new Promise(function (ok, no) { if (window[has]) return ok(); const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); };
  function packets(buf) {   // cut the .aac file into its frames (each starts with a 7 byte header)
    const b = new Uint8Array(buf), l = []; let i = 0;
    while (i + 7 < b.length && b[i] === 0xff) { const n = (b[i + 3] & 3) << 11 | b[i + 4] << 3 | b[i + 5] >> 5; l.push(b.subarray(i + (b[i + 1] & 1 ? 7 : 9), i + n)); i += n; }
    return l;
  }
  const sum = function (rows) { return rows.length && rows.every(function (r) { return r.diff != null; }) ? rows.reduce(function (t, r) { return t + Math.abs(r.diff); }, 0) : null; };
  function data(o) { return { lang: o.lang, title: o.title, month: o.month, kind: o.kind, rows: o.rows, total: o.rows.length, sum: sum(o.rows), brand: o.brand, tag: o.tag, foot: o.foot }; }

  // the 3D numbers move with the same curves and colours as the rest. k = size of the picture (1 = 1080 wide)
  const stage3d = function (k) { return window.WDTStage.create({ slam: slam, ease: ease, decay: decay }, { red: RED, crimson: TONE.r, chrome: TONE[0], gold: TONE[1], silver: TONE[2], bronze: TONE[3] }, k || 1); };

  function make(o) {
    if (typeof VideoEncoder === "undefined") return Promise.reject(new Error("old"));
    const cv = o.canvas, g = cv.getContext("2d", { alpha: false });
    return Promise.all([load("../vendor/mediabunny-mp4.js", "WDTMux"), fetch("sound/ranking.aac").then(function (r) { if (!r.ok) throw new Error("net"); return r.arrayBuffer(); }), document.fonts ? Promise.all(FONTS.map(function (f) { return document.fonts.load(f); })).catch(function () {}) : 0, load("../vendor/stage3d.js", "WDTStage").catch(function () {})]).then(async function (r) {
      const M = window.WDTMux, snd = packets(r[1]); let k = 1, rate = 8e6, code = "avc1.64002a";   // H.264 High, level 4.2: 1080 x 1920 at 60
      if (!await M.canEncodeVideo("avc", { width: W, height: H, bitrate: rate, fullCodecString: code })) { k = 2 / 3; rate = 5e6; code = "avc1.640020"; if (!await M.canEncodeVideo("avc", { width: W * k, height: H * k, bitrate: rate, fullCodecString: code })) throw new Error("old"); }   // weaker phones: 720 x 1280
      cv.width = W * k; cv.height = H * k; g.setTransform(k, 0, 0, k, 0, 0);
      const im = Object.assign({}, o.images); try { im.stage = window.WDTStage ? stage3d(k) : null; } catch (e) { im.stage = null; }   // no 3D on this phone: flat metal numbers
      const p = painter(g, data(o), im), out_ = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: "in-memory" }), target: new M.BufferTarget() });
      const vs = new M.CanvasSource(cv, { codec: "avc", fullCodecString: code, bitrate: rate, keyFrameInterval: 2 }), as = new M.EncodedAudioPacketSource("aac");
      out_.addVideoTrack(vs, { frameRate: FPS }); out_.addAudioTrack(as); await out_.start();
      // sound: the frames of each scene, one after the other
      let ai = 0; const sound = []; p.plan.forEach(function (s) { const c = CUT[s.k]; for (let i = 1; i <= c[1]; i++) sound.push(snd[c[0] + i]); });
      const meta = { decoderConfig: { codec: "mp4a.40.2", sampleRate: 48000, numberOfChannels: 2, description: new Uint8Array([0x11, 0x90]) } };
      const feed = async function (to) { for (; ai < sound.length && ai * FR <= to; ai++) await as.add(new M.EncodedPacket(sound[ai], "key", ai * FR, FR), ai ? undefined : meta); };
      const n = Math.round(p.len * FPS), slow = o.slow || 60; let step = 1, t0 = 0;   // a phone that needs more than 60 ms a picture makes 30 a second, so the coach doesn't wait for minutes
      try {
        for (let i = 0; i < n; i += step) {
          if (o.stopped && o.stopped()) throw new Error("stop");
          p.draw(i ? i / FPS : 3.6);   // the very first picture is the finished title, because WhatsApp shows it before the video plays
          if (!i && o.first) o.first(cv.toDataURL("image/jpeg", .8));
          await vs.add(i / FPS, step / FPS); await feed(i / FPS);
          if (i === 6) t0 = performance.now(); if (i === 66 && performance.now() - t0 > 60 * slow) step = 2;
          if (i % 6 === 0) { if (o.progress) o.progress(i / n); await new Promise(function (ok) { setTimeout(ok, 0); }); }   // let the phone breathe and show the picture
        }
        await feed(Infinity); await out_.finalize();
      } catch (e) { try { await out_.cancel(); } catch (x) {} throw e; } finally { if (im.stage) im.stage.close(); }
      if (o.progress) o.progress(1);
      return new Blob([out_.target.buffer], { type: "video/mp4" });
    });
  }
  return { make: make, rank: rank, spring: spring, ease: ease, stage3d: stage3d, plan: plan, CUT: CUT, FR: FR, FPS: FPS, metal: metal, METAL: METAL, painter: painter, data: data, FONTS: FONTS, W: W, H: H };
})();
if (typeof module === "object") module.exports = window.WDTVideo;   // for the Remotion project in /leaderboard-video
