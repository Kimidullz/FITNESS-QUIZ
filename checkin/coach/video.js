/* TPFM leaderboard video: a sports-show countdown (Top 10, 3, 2, 1) drawn on a canvas, 1080 x 1920, 60 frames a second.
   The same drawing is used in two places, so both videos look the same:
   - the coach page: WDTVideo.make({ canvas, lang, title, month, kind: "w" | "s", rows: [{ pos, name, group, pct, diff }], images: { logo, icon }, progress, stopped }) -> Promise<Blob>. Made on the coach's own phone, nothing is uploaded.
   - the Remotion project in /leaderboard-video: WDTVideo.painter(g, WDTVideo.data({...}), images).draw(seconds)
   WDTVideo.rank(participants) sorts and numbers a plain list. WDTVideo.metal(g, tier, x, y, w, h) also colours the ranking picture in groups.js. */
window.WDTVideo = (function () {
  const W = 1080, H = 1920, FPS = 60;
  const FR = 1024 / 48000, U = 47 * FR, BEAT = .5;   // the music is cut in half bars of 47 AAC frames (about 1 second, called U), and so is every scene. A kick every half U.
  // where each scene sits in sound/ranking.aac: [first frame, length in frames]. Printed by sound/music.py.
  const CUT = { intro: [4, 188], t10: [196, 282], tease: [482, 94], p3: [580, 141], p2: [725, 141], roll: [870, 94], p1: [968, 282], end: [1254, 235] };
  const RED = "#ED1C24", LT = "#FF5A60", GOLD = "#F9C22B";
  const METAL = { 1: ["#FFF0A8", "#F9C22B", "#C98A06"], 2: ["#FFFFFF", "#CDD2DA", "#8E959F"], 3: ["#FFD9B0", "#DE9150", "#A65E24"] };
  // polished metal: bright sky, a hard dark horizon, then light bouncing back from the floor
  const SHINE = {
    1: [[0, "#7a4a04"], [.1, "#d9980f"], [.26, "#fff6c9"], [.4, "#fbcf3b"], [.5, "#b87708"], [.53, "#6d4203"], [.64, "#c98a10"], [.82, "#ffe98c"], [1, "#9a6206"]],
    2: [[0, "#565d68"], [.1, "#a9b1bd"], [.26, "#ffffff"], [.4, "#d5dbe4"], [.5, "#8a93a0"], [.53, "#49505b"], [.64, "#9aa3b0"], [.82, "#f7f9fc"], [1, "#6d7480"]],
    3: [[0, "#5b2a0c"], [.1, "#b8672c"], [.26, "#ffe3c4"], [.4, "#e79a5b"], [.5, "#9a4f1c"], [.53, "#532407"], [.64, "#b4662c"], [.82, "#ffc793"], [1, "#77380f"]]
  };
  const BRIGHT = { 1: [[0, "#fff3b8"], [.45, "#ffd23f"], [.55, "#f0a510"], [1, "#ffe58a"]], 2: [[0, "#ffffff"], [.45, "#dfe5ee"], [.55, "#aab4c2"], [1, "#ffffff"]], 3: [[0, "#ffe2c6"], [.45, "#f5a76a"], [.55, "#d97f3e"], [1, "#ffd0a3"]] };
  const DARK = { 1: "#3d2401", 2: "#23272e", 3: "#2f1303" }, AURA = { 1: "255,190,40", 2: "190,210,240", 3: "240,130,60" };
  const T = {
    ms: { rank: "Ranking", nw: "{n} ahli berjaya menurunkan berat badan", ns: "{n} ahli berjaya menurunkan ukuran badan", sum: "Jumlah penurunan", who: "Siapa", no1: "nombor 1", champ: "Juara", n: "Nombor {n}", end: "Tahniah semua", foot: "Hasil setiap orang berbeza.", more: "dan {n} lagi" },
    en: { rank: "Ranking", nw: "{n} members lost weight", ns: "{n} members lost size", sum: "Total lost", who: "Who is", no1: "number 1", champ: "Champion", n: "Number {n}", end: "Well done, everyone", foot: "Results differ for everyone.", more: "and {n} more" }
  };
  const TAG = "#TEAMPOWERFITMALAYSIA", BRAND = "T.E.A.M POWERFIT MALAYSIA";
  const bc = function (s) { return "italic 900 " + s + 'px "Barlow Condensed", Impact, sans-serif'; }, mo = function (s) { return "800 " + s + "px Montserrat, Arial, sans-serif"; };
  const FONTS = [bc(80), mo(40)];
  const clamp = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
  const out = function (x) { x = clamp(x); return 1 - Math.pow(1 - x, 4); };                          // fast in, soft stop
  const roll = function (x) { x = clamp(x); return x === 1 ? 1 : 1 - Math.pow(2, -10 * x); };          // numbers: race up, then settle
  const rnd = function (i) { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const up = function (s) { return String(s).toUpperCase(); };
  // the spring every card and number lands with: stiffness 220, damping 14, mass 1 (the same curve as Remotion's spring())
  const STIFF = 220, DAMP = 14, W0 = Math.sqrt(STIFF), Z = DAMP / (2 * W0), WD = W0 * Math.sqrt(1 - Z * Z);
  const spring = function (s) { return s <= 0 ? 0 : 1 - Math.exp(-Z * W0 * s) * (Math.cos(WD * s) + Z * W0 / WD * Math.sin(WD * s)); };
  const STAG = 3 / 60;   // cards follow each other by 3 frames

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
    const t = T[d.lang === "en" ? "en" : "ms"], unit = d.kind === "w" ? " kg" : " cm", title = up(d.title), sub = up(t.rank + " · " + d.month), tag = d.tag || TAG, foot = d.foot || t.foot;
    const canvas = function (w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
    const layer = function (w, h, fn) { const c = canvas(w, h); fn(c.getContext("2d"), w, h); return c; };
    const add = function (fn) { g.globalCompositeOperation = "lighter"; fn(); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; };

    // ---------- things drawn once ----------
    const dot = function (rgb, size) { return layer(size, size, function (c) { const r = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); r.addColorStop(0, "rgba(" + rgb + ",1)"); r.addColorStop(.18, "rgba(" + rgb + ",.62)"); r.addColorStop(.5, "rgba(" + rgb + ",.16)"); r.addColorStop(1, "rgba(" + rgb + ",0)"); c.fillStyle = r; c.fillRect(0, 0, size, size); }); };
    const beam = function (rgb) { return layer(260, 800, function (c, w, h) {   // one spotlight, soft on both sides
      for (let x = 0; x < w; x++) { const e = Math.pow(Math.sin(Math.PI * x / (w - 1)), 1.6); c.fillStyle = "rgba(" + rgb + "," + (e * .5).toFixed(3) + ")"; c.beginPath(); c.moveTo(w / 2 + (x - w / 2) * .1, 0); c.lineTo(w / 2 + (x + 1 - w / 2) * .1, 0); c.lineTo(x + 1, h); c.lineTo(x, h); c.fill(); }
      const f = c.createLinearGradient(0, 0, 0, h); f.addColorStop(0, "rgba(0,0,0,1)"); f.addColorStop(.5, "rgba(0,0,0,.45)"); f.addColorStop(1, "rgba(0,0,0,0)"); c.globalCompositeOperation = "destination-in"; c.fillStyle = f; c.fillRect(0, 0, w, h);
    }); };
    const HZ = 1130;   // the horizon
    const THEME = {
      red: { sky: "74,6,12", glow: "237,28,36", line: "255,52,58", ember: "255,120,50" }, dim: { sky: "44,8,14", glow: "170,30,40", line: "205,48,56", ember: "255,120,60" },
      1: { sky: "70,38,2", glow: "255,176,30", line: "255,186,50", ember: "255,205,90" }, 2: { sky: "34,38,50", glow: "170,190,225", line: "190,205,235", ember: "225,235,255" }, 3: { sky: "66,26,6", glow: "235,120,50", line: "245,135,70", ember: "255,160,90" }
    };
    const made = {};
    const theme = function (k) {
      if (made[k]) return made[k]; const c = THEME[k];
      return made[k] = {
        c: c, ember: dot(c.ember, 64), glow: dot(c.glow, 256), beam: beam(k === "red" || k === "dim" ? "255,110,100" : c.glow), white: beam("255,240,235"),
        base: layer(W / 2, H / 2, function (g2) {   // half size: it is all soft light
          g2.scale(.5, .5); let l = g2.createLinearGradient(0, 0, 0, HZ); l.addColorStop(0, "#050304"); l.addColorStop(.55, "#0b0506"); l.addColorStop(1, "rgb(" + c.sky + ")"); g2.fillStyle = l; g2.fillRect(0, 0, W, HZ + 2);
          l = g2.createLinearGradient(0, HZ, 0, H); l.addColorStop(0, "rgb(" + c.sky + ")"); l.addColorStop(.25, "#0d0506"); l.addColorStop(1, "#030203"); g2.fillStyle = l; g2.fillRect(0, HZ, W, H - HZ);
          // the stands: rows of tiny lights that get denser towards the floor
          for (let i = 0; i < 1500; i++) { const r = rnd(i + 3), y = HZ - 16 - Math.pow(r, 1.5) * 400, x = rnd(i + 2000) * W, a = (1 - r) * .5 + .06; g2.fillStyle = i % 9 ? "rgba(" + c.line + "," + (a * .55).toFixed(2) + ")" : "rgba(255,240,230," + a.toFixed(2) + ")"; const z = 2 + rnd(i + 5000) * 3.4; g2.fillRect(x, y, z, z); }
          g2.fillStyle = "rgba(4,2,3,.5)"; [HZ - 110, HZ - 215, HZ - 325].forEach(function (y, i) { g2.fillRect(0, y, W, 15 - i * 3); });
          l = g2.createLinearGradient(0, HZ - 110, 0, HZ + 90); l.addColorStop(0, "rgba(" + c.glow + ",0)"); l.addColorStop(.55, "rgba(" + c.glow + ",.5)"); l.addColorStop(1, "rgba(" + c.glow + ",0)"); g2.fillStyle = l; g2.fillRect(0, HZ - 110, W, 200);
        })
      };
    };
    const vig = layer(W / 4, H / 4, function (c, w, h) { const r = c.createRadialGradient(w / 2, h * .48, h * .24, w / 2, h * .48, h * .62); r.addColorStop(0, "rgba(0,0,0,0)"); r.addColorStop(1, "rgba(0,0,0,.72)"); c.fillStyle = r; c.fillRect(0, 0, w, h); });
    const small1 = canvas(136, 240), small2 = canvas(54, 96), s1 = small1.getContext("2d"), s2 = small2.getContext("2d");   // the frosted glass: a tiny copy of the picture, stretched back
    const lights = canvas(W / 4, H / 4), lg = lights.getContext("2d", { alpha: false }); lg.scale(.25, .25);
    s1.imageSmoothingQuality = s2.imageSmoothingQuality = "high";
    // pictures of one scene (cards, big numbers, names) are made at first use and thrown away with the scene
    let pics = {}, picsOf = null;
    const pic = function (key, w, h, fn) { return pics[key] || (pics[key] = layer(Math.ceil(w), Math.ceil(h), fn)); };
    const drop = function () { Object.keys(pics).forEach(function (k) { pics[k].width = pics[k].height = 0; }); pics = {}; };

    // ---------- text ----------
    const halo = function (c, fn, rgb, size) { c.save(); c.shadowColor = "rgba(" + rgb + ",.75)"; c.shadowBlur = size; fn(); c.shadowBlur = size * 2.2; c.shadowColor = "rgba(" + rgb + ",.4)"; fn(); c.restore(); };   // a real glow. Slow, so only for pictures that are drawn once
    const text = function (c, s, x, y, font, size, fill, align, glow) {
      c.font = font(size); const tr = track(size), w = wide(c, s, tr); x = align === "left" ? x : align === "right" ? x - w : x - w / 2;
      if (glow && c === g) { c.lineJoin = "round"; c.strokeStyle = "rgba(" + glow + ",.16)"; c.lineWidth = size * .07; type(c, s, x, y, tr, "strokeText"); }   // changes every frame: a thin edge, no slow blur
      else if (glow) halo(c, function () { c.fillStyle = "rgb(" + glow + ")"; type(c, s, x, y, tr); }, glow, size * .16);
      c.fillStyle = fill; type(c, s, x, y, tr); return w;
    };
    const amount = function (v) { return "−" + v.toFixed(1); };
    const lost = function (r) { return r.diff == null ? "" : amount(Math.abs(r.diff)) + unit; };

    // kg (or cm) and % next to a name, with the kg big enough for older eyes. Tall row: kg above %. Low row: side by side, same size.
    // v = how far the numbers have counted (0..1). Returns nothing; nameMax says how wide the name may be
    const TALL = 130, nameMax = function (r, h, max) { return r.diff != null && h < TALL ? Math.min(max, 360) : max; };
    const results = function (r, v, x, mid, h, fill, rgb) {
      const pc = amount(r.pct * v) + "%"; if (r.diff == null) { const z = Math.min(140, h * .66); text(g, pc, x, mid + z * .35, bc, z, fill(z, mid + z * .35), "right", rgb); return; }
      const kg = amount(Math.abs(r.diff) * v) + unit;
      if (h >= TALL) { const z = Math.min(118, h * .6), z2 = z * .64, gap = z * .25, y1 = mid + (z * .7 - z2 * .7 - gap) / 2, y2 = y1 + gap + z2 * .7; text(g, kg, x, y1, bc, z, "#fff", "right", rgb); text(g, pc, x, y2, bc, z2, fill(z2, y2), "right"); return; }
      const z = Math.min(74, h * .66), y = mid + z * .35; g.font = bc(z); const w = wide(g, amount(r.pct) + "%", track(z)); text(g, pc, x, y, bc, z, fill(z, y), "right"); text(g, kg, x - w - 26, y, bc, z, "#fff", "right", rgb);
    };

    // ---------- the arena ----------
    // lights never flash more than 3 times a second, so the video is safe for people who react to flashing
    const kick = function (u) { return Math.exp(-((u / BEAT) % 1) * 4.2); };   // 1 on the beat, then it fades
    const arena = function (k, time, u, beat, o) {
      const a = theme(k), c = a.c; o = o || {}; const e = o.hot || 0;
      g.imageSmoothingQuality = "low"; g.drawImage(a.base, 0, 0, W, H);
      // the big soft lights are mixed in a quarter-size picture first: it looks the same and phones finish much sooner
      const main = g; g = lg; g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
      add(function () {
        // pulsing light behind the middle, bigger on every beat
        const z = 1500 + beat * 380 + e * 300; g.globalAlpha = .34 + beat * .3 + e * .2; g.drawImage(a.glow, W / 2 - z / 2, 760 - z / 2, z, z);
        g.globalAlpha = .55 + beat * .35; g.drawImage(a.glow, -300, HZ - 150, W + 600, 300);
        // stadium spotlights, swinging from the roof
        for (let i = 0; i < 6; i++) {
          const side = i - 2.5, sw = Math.sin(time * (o.fast ? 3.4 : .95) + i * 1.9) * (o.fast ? .34 : .2), x = W / 2 + side * 210, on = (i + Math.floor(u / BEAT)) % 2;
          g.save(); g.translate(x, -60); g.rotate(side * -.05 + sw); g.globalAlpha = .26 + beat * (on ? .52 : .14); g.drawImage(on ? a.beam : a.white, -250, 0, 500, 1750); g.restore();
          g.globalAlpha = .55 + beat * .45; const q = 150 + beat * (on ? 130 : 40); g.drawImage(a.glow, x - q / 2, -20 - q / 2, q, q);
        }
      });
      g = main; add(function () { g.drawImage(lights, 0, 0, W, H); });
      // the 3D floor: one row of tiles goes by on every beat
      const line = "rgba(" + c.line + ",", vy = HZ, go = (u / BEAT) % 1;
      g.save(); g.beginPath(); g.rect(-80, vy, W + 160, H - vy + 80); g.clip(); g.globalCompositeOperation = "lighter";
      [[9, .07 + beat * .07], [2.4, .42 + beat * .4]].forEach(function (p) {
        g.lineWidth = p[0]; g.strokeStyle = line + p[1].toFixed(3) + ")"; g.beginPath();
        for (let i = -16; i <= 16; i++) { g.moveTo(W / 2 + i * 26, vy); g.lineTo(W / 2 + i * 330, H + 80); } g.stroke();
      });
      for (let i = 0; i < 15; i++) { const z = i + 1 - go, y = vy + 1500 / (z * 1.55 + .3), f = clamp(1.25 - z / 14); if (y > H + 60) continue; g.strokeStyle = line + (f * (.4 + beat * .45)).toFixed(3) + ")"; g.lineWidth = Math.max(1.2, 6.5 / z); g.beginPath(); g.moveTo(-80, y); g.lineTo(W + 80, y); g.stroke(); }
      g.restore();
      // glowing embers, near ones bigger and faster
      add(function () {
        for (let i = 0; i < 64; i++) {
          const n = rnd(i + 31), v = 70 + n * 230 + e * 160, y = H + 60 - ((rnd(i + 77) * 2100 + time * v) % 2100), x = rnd(i + 143) * W + Math.sin(time * (.7 + n) + i) * (24 + n * 50), z = 10 + n * n * 46;
          g.globalAlpha = clamp((.25 + .6 * Math.abs(Math.sin(time * (2 + n * 4) + i))) * (.5 + beat * .5)); g.drawImage(a.ember, x - z / 2, y - z / 2, z, z);
        }
      });
      g.drawImage(vig, 0, 0, W, H); g.imageSmoothingQuality = "high";
    };
    const frost = function () { const c = g.canvas; s1.drawImage(c, 0, 0, 136, 240); s2.drawImage(small1, 0, 0, 54, 96); s1.drawImage(small2, 0, 0, 136, 240); };   // call once the arena is drawn
    // a pane of frosted glass at x, y. The picture behind it is blurred and a little brighter
    const pane = function (x, y, w, h, r, dark) {
      g.save(); box(g, x, y, w, h, r); g.clip(); g.globalAlpha *= .92; g.imageSmoothingQuality = "low"; g.drawImage(small1, -14, -14, W + 28, H + 28); g.fillStyle = dark || "rgba(12,4,6,.5)"; g.fillRect(x, y, w, h); g.restore();
    };
    const sweep = function (x, y, w, h, r, q, a) {   // a band of light running across
      if (q <= 0 || q >= 1) return; const p = x - 260 + (w + 520) * q; g.save(); box(g, x, y, w, h, r); g.clip(); g.globalCompositeOperation = "lighter"; g.transform(1, 0, -.35, 1, (y + h / 2) * .35, 0);
      const l = g.createLinearGradient(p - 130, 0, p + 130, 0); l.addColorStop(0, "rgba(255,255,255,0)"); l.addColorStop(.5, "rgba(255,255,255," + a + ")"); l.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = l; g.fillRect(p - 130, y - 20, 260, h + 40); g.restore();
    };
    // the glass edge: light on top, a glowing line around it. Drawn into a picture with 40 px of room for the glow
    const PAD = 40;
    const edge = function (c, w, h, r, rgb, hard) {
      let l = c.createLinearGradient(0, PAD, 0, PAD + h); l.addColorStop(0, "rgba(255,255,255,.2)"); l.addColorStop(.42, "rgba(255,255,255,.05)"); l.addColorStop(.43, "rgba(255,255,255,0)"); l.addColorStop(1, "rgba(" + rgb + ",.16)"); box(c, PAD, PAD, w, h, r); c.fillStyle = l; c.fill();
      [[34, .035], [22, .06], [12, .13]].forEach(function (p) { c.lineWidth = p[0]; c.strokeStyle = "rgba(" + rgb + "," + p[1] + ")"; c.stroke(); });
      l = c.createLinearGradient(PAD, PAD, PAD + w, PAD + h); l.addColorStop(0, "#fff"); l.addColorStop(.18, hard); l.addColorStop(.7, "rgba(" + rgb + ",.55)"); l.addColorStop(1, hard); c.lineWidth = 3.5; c.strokeStyle = l; c.stroke();
    };
    const plate = function (c, x, y, w, h, fill, sk) { c.save(); c.translate(x, y); c.transform(1, 0, -(sk || .2), 1, 0, 0); c.fillStyle = fill; c.fillRect(-w / 2, -h / 2, w, h); c.restore(); };
    const redBar = function (c, x, w) { const l = c.createLinearGradient(x, 0, x + w, 0); l.addColorStop(0, "#a30a12"); l.addColorStop(.5, "#ff2b33"); l.addColorStop(1, "#b90f17"); return l; };

    // ---------- the show's frame: logo on top, running text below ----------
    const brand = function () {
      g.drawImage(pic("brand", W, 200, function (c) {
        const x = 56, y = 62; c.save(); box(c, x, y, 92, 92, 18); c.clip(); c.fillStyle = "#fff"; c.fillRect(x, y, 92, 92); if (im.icon) c.drawImage(im.icon, x, y, 92, 92); c.restore();
        c.font = bc(50); text(c, cut(c, title, 830, track(50)), 170, 106, bc, 50, "#fff", "left"); text(c, sub, 170, 148, bc, 34, LT, "left");
      }), 0, 0);
    };
    const ticker = function (time) {
      const y = 1812, h = 66, s = [d.brand || BRAND, title, sub, tag, up(foot)].join("   /   ") + "   /   ";
      const p = pic("tick", 3200, h, function (c) { c.font = bc(38); c.fillStyle = "#fff"; type(c, s, 0, 46, .6); }); g.font = bc(38); const w = wide(g, s, .6);
      g.fillStyle = "rgba(6,3,4,.82)"; g.fillRect(-60, y, W + 120, h); g.fillStyle = "#fff"; g.fillRect(-60, y - 5, W / 2 + 60, 5); g.fillStyle = RED; g.fillRect(W / 2, y - 5, W / 2 + 60, 5);
      const x = -((time * 95) % w); for (let i = 0; i < 4; i++) if (x + i * w < W) g.drawImage(p, 0, 0, Math.min(3200, w), h, x + i * w, y, Math.min(3200, w), h);
    };

    // ---------- hits: flash, shake, ring, confetti ----------
    const flash = function (q, rgb) { const a = 1 - q / .26; if (a > 0) { g.globalAlpha = a * a * .9; g.fillStyle = "rgb(" + (rgb || "255,255,255") + ")"; g.fillRect(-90, -90, W + 180, H + 180); g.globalAlpha = 1; } };
    const shake = function (s, size) { if (s < 0) return; const a = size * Math.exp(-s * 8.5); if (a < .3) return; g.translate(W / 2 + Math.sin(s * 83) * a, H / 2 + Math.cos(s * 97 + .6) * a); g.rotate(Math.sin(s * 71) * a * .0006); g.scale(1 + a * .0016, 1 + a * .0016); g.translate(-W / 2, -H / 2); };
    const ring = function (s, x, y, rgb) { if (s <= 0 || s > .7) return; const q = out(s / .7); add(function () { [[26, .25], [7, .8]].forEach(function (p) { g.globalAlpha = (1 - q) * p[1]; g.lineWidth = p[0] * (1.4 - q); g.strokeStyle = "rgb(" + rgb + ")"; g.beginPath(); g.ellipse(x, y, 120 + 760 * q, 40 + 250 * q, 0, 0, 7); g.stroke(); }); }); };
    // an explosion from x, y at s = 0, then paper falling with some air under it
    const burst = function (s, x, y, n, cols, seed, power) {
      if (s <= 0 || s > 3.6) return; const drag = 2.1, k = (1 - Math.exp(-drag * s)) / drag;
      for (let i = 0; i < n; i++) {
        const j = i + seed * 211, a = rnd(j) * Math.PI * 2, v = (500 + rnd(j + 400) * 1900) * (power || 1), px = x + Math.cos(a) * v * k, py = y + (Math.sin(a) * v - 620 * (power || 1)) * k + 330 * Math.pow(Math.max(0, s - .12), 1.75), z = .6 + rnd(j + 800) * 1.1;
        if (py > H + 40 || px < -40 || px > W + 40) continue;
        const f = Math.cos(s * (6 + rnd(j + 60) * 9) + i), r = i + s * (2 + rnd(j + 900) * 6), c = Math.cos(r), n2 = Math.sin(r); g.save(); g.transform(c * z, n2 * z, -n2 * f * z, c * f * z, px, py); g.globalAlpha = clamp((3.6 - s) / .8) * (f < 0 ? .72 : 1); g.fillStyle = cols[i % cols.length]; if (i % 5) g.fillRect(-13, -8, 26, 16); else g.fillRect(-26, -4, 52, 8); g.restore();
      }
      g.globalAlpha = 1;
    };
    const rain = function (s, n, cols) { for (let i = 0; i < n; i++) { const a = rnd(i + 11), b = rnd(i + 511), q = s - b * 2; if (q < 0) continue; const y = -60 + (q * (330 + a * 300)) % (H + 160), x = rnd(i + 911) * W + Math.sin(q * 2.2 + i) * 46, f = Math.cos(q * (5 + a * 6) + i); g.save(); g.translate(x, y); g.rotate(i + q * (2 + b * 4)); g.scale(1, f); g.fillStyle = cols[i % cols.length]; g.fillRect(-12, -8, 24, 16); g.restore(); } };
    const CONF = { 1: ["#FFF0A8", GOLD, "#fff", RED, "#C98A06"], 2: ["#fff", "#CDD2DA", RED, "#8E959F"], 3: ["#FFD9B0", "#DE9150", "#fff", RED] };
    // diagonal panels that wipe from one scene to the next
    const wipe = function (q) {   // -1..0 closing, 0..1 opening
      const cols = ["#fff", RED, "#8d0b12", "#0b0405"]; g.save(); g.transform(1, 0, -.35, 1, H * .175, 0);
      cols.forEach(function (c, i) { const lag = i * .16, p = q < 0 ? out((q + 1 - (.48 - lag)) / .52) : clamp(q * 1.5 - (.48 - lag)); const e = q < 0 ? p : p * p; const x = q < 0 ? -500 - (W + 1000) * (1 - e) : -500 + (W + 1000) * e; g.fillStyle = c; g.fillRect(x, -90, W + 1000, H + 180); });
      g.restore();
    };

    // ---------- big metal numbers and letters ----------
    const metalText = function (key, s, font, size, tier, deep) {   // a picture of the text in 3D metal, with its mask for the light sweep
      g.font = font(size); const tr = track(size), w = wide(g, s, tr) + size * .3 + deep * 2, h = size * 1.12 + deep * 2, bx = size * .12 + deep, by = size * .92 + deep * .4;
      const face = pic(key, w, h, function (c) {
        c.font = font(size); c.lineJoin = "round";
        halo(c, function () { c.fillStyle = "rgb(" + AURA[tier] + ")"; type(c, s, bx, by, tr); }, AURA[tier], Math.min(60, size * .13));
        for (let i = deep; i > 0; i -= 1.5) { c.fillStyle = i > deep - 3 ? "#000" : DARK[tier]; type(c, s, bx + i * .55, by + i, tr); }   // the side of the letters
        c.fillStyle = "#fff"; type(c, s, bx - size * .006, by - size * .007, tr);                                                              // light edge, top left
        c.fillStyle = DARK[tier]; type(c, s, bx + size * .006, by + size * .007, tr);                                                          // dark edge, bottom right
        c.fillStyle = shine(c, tier, by - size * .72, size * .74); type(c, s, bx, by, tr);
      });
      const mask = pic(key + "m", w, h, function (c) { c.font = font(size); c.fillStyle = "#fff"; type(c, s, bx, by, tr); });
      return { face: face, mask: mask, w: Math.ceil(w), h: Math.ceil(h), cx: bx + (w - size * .3 - deep * 2) / 2, base: by, size: size };
    };
    const putMetal = function (m, x, y, k, q) {   // centre x, baseline y, scale k, sweep q (0..1)
      g.save(); g.translate(x, y); g.scale(k, k); g.drawImage(m.face, -m.cx, -m.base);
      if (q > 0 && q < 1) {
        const c = pic("sweep" + m.w + "x" + m.h, m.w, m.h, function () {}), z = c.getContext("2d"), p = -m.h * .5 + (m.w + m.h) * q; z.globalCompositeOperation = "source-over"; z.clearRect(0, 0, m.w, m.h); z.drawImage(m.mask, 0, 0); z.globalCompositeOperation = "source-in";
        const l = z.createLinearGradient(p - m.size * .3, 0, p + m.size * .3, m.size * .22); l.addColorStop(0, "rgba(255,255,255,0)"); l.addColorStop(.42, "rgba(255,255,255,.35)"); l.addColorStop(.5, "rgba(255,255,255,1)"); l.addColorStop(.58, "rgba(255,255,255,.35)"); l.addColorStop(1, "rgba(255,255,255,0)"); z.fillStyle = l; z.fillRect(0, 0, m.w, m.h);
        g.globalCompositeOperation = "lighter"; g.drawImage(c, -m.cx, -m.base);
      }
      g.restore();
    };
    const crown = function (x, y, s, q) {
      const c = pic("crown", 360, 300, function (c) {
        const path = function () { c.beginPath(); c.moveTo(-100, 45); c.lineTo(-122, -46); c.quadraticCurveTo(-82, -6, -58, -4); c.lineTo(0, -88); c.lineTo(58, -4); c.quadraticCurveTo(82, -6, 122, -46); c.lineTo(100, 45); c.closePath(); };
        c.translate(180, 160); for (let i = 9; i > 0; i--) { c.save(); c.translate(i * .6, i); c.fillStyle = DARK[1]; path(); c.fill(); c.fillRect(-100, 56, 200, 24); c.restore(); }
        c.fillStyle = shine(c, 1, -96, 150); path(); c.fill(); c.fillStyle = shine(c, 1, 50, 36); c.fillRect(-100, 56, 200, 24);
        [[-122, -56], [0, -100], [122, -56]].forEach(function (p) { c.fillStyle = shine(c, 1, p[1] - 16, 32); c.beginPath(); c.arc(p[0], p[1], 15, 0, 7); c.fill(); }); [[-52, 24, 9], [0, 18, 13], [52, 24, 9]].forEach(function (p) { c.fillStyle = "#c40f18"; c.beginPath(); c.arc(p[0], p[1], p[2], 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,.75)"; c.beginPath(); c.arc(p[0] - p[2] * .3, p[1] - p[2] * .35, p[2] * .28, 0, 7); c.fill(); });
      });
      g.save(); g.translate(x, y); g.rotate(q); g.scale(s, s); g.drawImage(c, -180, -160); g.restore();
    };

    // ---------- Top 10 (places 4 to 10) ----------
    const list = function (s, u, time) {
      const n = s.rows.length, gap = n > 8 ? 13 : 18, rh = Math.min(n < 4 ? 215 : 172, 1290 / n - gap), top = 468 + Math.max(0, 1290 - n * (rh + gap)) * .36, sec = u * U, rgb = "255,60,60", hard = "#ff6b6b";
      // the title slams in first
      const k = spring(sec + .06), m = pic("top", 1000, 330, function (c) {
        const w = "TOP", z = "10"; c.lineJoin = "round"; c.font = bc(270); const w1 = wide(c, w, track(270)); halo(c, function () { c.fillStyle = RED; type(c, w, 34, 262, track(270)); type(c, z, 70 + w1, 262, track(270)); }, "255,40,48", 34);
        c.lineWidth = 5; c.strokeStyle = RED; type(c, w, 46, 270, track(270), "strokeText"); let l = c.createLinearGradient(0, 70, 0, 262); l.addColorStop(0, "#fff"); l.addColorStop(.52, "#fff"); l.addColorStop(.54, "#c9c9cf"); l.addColorStop(1, "#fff"); c.fillStyle = l; type(c, w, 34, 262, track(270));
        for (let i = 12; i > 0; i -= 1.5) { c.fillStyle = "#43040a"; type(c, z, 70 + w1 + i * .6, 262 + i, track(270)); } l = c.createLinearGradient(0, 70, 0, 262); l.addColorStop(0, "#ff7a7e"); l.addColorStop(.5, "#ff2932"); l.addColorStop(.53, "#a50c14"); l.addColorStop(1, "#ff333b"); c.fillStyle = l; type(c, z, 70 + w1, 262, track(270));
      });
      g.save(); g.globalAlpha = clamp(sec / .05); g.translate(30 + (k - 1) * 380, 168); g.drawImage(m, 0, 0); g.restore(); g.globalAlpha = 1;
      const every = BEAT * Math.max(1, Math.min(4, Math.floor(8 / n))), last = 4.5, gapU = Math.min(every, n > 1 ? last / (n - 1) : every);
      for (let i = n - 1; i >= 0; i--) {   // the lowest place first
        const r = s.rows[i], o = n - 1 - i, q = sec - .05 - o * STAG; if (q <= 0) continue;
        const e = spring(q), dir = o % 2 ? 1 : -1, y = top + i * (rh + gap), at = BEAT + o * gapU, hu = (u - at) * U, hot = hu > 0 ? Math.exp(-hu * 3.4) : 0, sc = 1.42 - .42 * e + (hu > 0 ? .05 * Math.exp(-hu * 7) * Math.cos(hu * 16) : 0);
        const cw = 960, x = 60, mid = y + rh / 2, base = clamp(q / .06);
        const card = pic("c" + i, cw + PAD * 2, rh + PAD * 2, function (c) {
          edge(c, cw, rh, 22, rgb, hard); const X = PAD, Y = PAD;
          c.save(); box(c, X, Y, cw, rh, 22); c.clip(); c.beginPath(); c.moveTo(X, Y); c.lineTo(X + 178, Y); c.lineTo(X + 138, Y + rh); c.lineTo(X, Y + rh); c.closePath(); const l = c.createLinearGradient(0, Y, 0, Y + rh); l.addColorStop(0, "#ff4850"); l.addColorStop(.5, "#e0131c"); l.addColorStop(1, "#8c0a11"); c.fillStyle = l; c.fill(); c.restore();
          const zn = Math.min(112, rh * .7); text(c, String(r.pos), X + 76, Y + rh / 2 + zn * .35, bc, zn, "#fff");
          const nm = r.name, nw = nameMax(r, rh, 450), z = fit(c, nm, mo, Math.min(62, rh * .36), nw, 32), has = r.group && rh > 84; c.font = mo(z); text(c, cut(c, nm, nw, track(z)), X + 204, Y + rh / 2 + (has ? -2 : z * .35), mo, z, "#fff", "left"); if (has) { c.font = mo(27); text(c, cut(c, r.group, nw, track(27)), X + 204, Y + rh / 2 + 38, mo, 27, "rgba(255,255,255,.72)", "left"); }
        });
        const put = function (dx, a, k2) { g.save(); g.globalAlpha = a; g.translate(W / 2 + dx, mid); g.scale(k2, k2); g.translate(-W / 2, -mid); return dx; };
        const dx = dir * 420 * (1 - e);
        if (q < .16) for (let j = 2; j > 0; j--) { const e2 = spring(q - j * .016); if (e2 <= 0) continue; put(dir * 420 * (1 - e2), base * .22 / j, 1.42 - .42 * e2); g.drawImage(card, x - PAD, y - PAD); g.restore(); }   // a trail while it is fast
        put(dx, base, sc); pane(x, y, cw, rh, 22, "rgba(38,4,8,.52)"); if (hot > .02) { g.globalAlpha = hot * .5; box(g, x, y, cw, rh, 22); g.fillStyle = "#ff2b33"; g.fill(); g.globalAlpha = base; } g.drawImage(card, x - PAD, y - PAD);
        if (hot > .02) { g.globalCompositeOperation = "lighter"; g.globalAlpha = hot; g.drawImage(card, x - PAD, y - PAD); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; }
        if (hu > 0) results(r, roll(hu / .55), x + cw - 34, mid, rh, function () { return "#ffc9cb"; }, rgb); else { g.globalAlpha = .34; text(g, "–", x + cw - 34, mid + 34, bc, 100, "#fff", "right"); }
        g.globalAlpha = 1; sweep(x, y, cw, rh, 22, hu / .55, .55); if (u > last + 1) sweep(x, y, cw, rh, 22, ((u - last - 1) * U - i * .05) / .7, .32); g.restore();
      }
      g.globalAlpha = 1;
    };

    // ---------- number 3, 2 and 1 ----------
    const LAND = .1;   // the number is already on its way when the scene starts, so it lands on the hit
    const winner = function (s, u, tier) {
      const one = tier === 1, sec = u * U, cy = one ? 960 : 930, k = spring(sec + LAND), m = s.rows, n = m.length, big = metalText("num", String(tier), bc, one ? 800 : 740, tier, one ? 34 : 28), rgb = AURA[tier];
      if (one) add(function () { g.save(); g.translate(W / 2, 700); g.rotate(sec * .2); for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.globalAlpha = (.05 + kick(u) * .06) * clamp(sec * 4); g.fillStyle = GOLD; g.beginPath(); g.moveTo(0, 0); g.lineTo(-110, -1700); g.lineTo(110, -1700); g.fill(); } g.restore(); });
      // the stage the number stands on
      add(function () { const a = clamp(sec / .15), q = kick(u); g.globalAlpha = a * (.5 + q * .4); g.drawImage(theme(tier).glow, W / 2 - 560, cy - 150, 1120, 330); });
      const st = pic("stage", 900, 190, function (c) { c.beginPath(); c.ellipse(450, 100, 400, 62, 0, 0, 7); c.fillStyle = DARK[tier]; c.fill(); c.beginPath(); c.ellipse(450, 78, 400, 62, 0, 0, 7); const l = c.createLinearGradient(50, 0, 850, 0); [0, .2, .38, .5, .64, .82, 1].forEach(function (p, i) { l.addColorStop(p, METAL[tier][[2, 1, 0, 1, 2, 0, 2][i]]); }); c.fillStyle = l; c.fill(); c.beginPath(); c.ellipse(450, 78, 366, 52, 0, 0, 7); c.fillStyle = "#0a0506"; c.fill(); c.lineWidth = 3; c.strokeStyle = "rgba(255,255,255,.5)"; c.stroke(); });
      g.globalAlpha = clamp(sec / .1); g.drawImage(st, W / 2 - 450, cy - 82); g.globalAlpha = 1;
      ring(sec - .06, W / 2, cy, rgb);
      const beat2 = u / (BEAT * 4); putMetal(big, W / 2 - 14, cy + 4, (2.15 - 1.15 * k) * (1 + kick(u) * .012), u < .35 ? 0 : ((beat2 - .16) % 1) / .55);
      if (one && sec > .28) { const c = spring(sec - .28); crown(W / 2 + 34, 318 - (1 - c) * 420, 1.18, (1 - c) * -.5 + .05); }
      const lab = up(one ? t.champ : t.n.replace("{n}", tier)), lq = spring(sec - .2);
      // the name and result on glass
      const q = sec - .34, e = spring(q), pw = 960, single = n === 1, py = 1090, ph = 610, rgbHard = METAL[tier][0];
      if (q > 0) {
        g.save(); g.globalAlpha = clamp(q / .08); g.translate(W / 2, py + ph / 2 + (1 - e) * 340); g.scale(1.12 - .12 * e, 1.12 - .12 * e); g.translate(-W / 2, -py - ph / 2);
        pane(60, py, pw, ph, 34, "rgba(10,5,5,.6)"); g.drawImage(pic("win", pw + PAD * 2, ph + PAD * 2, function (c) {
          edge(c, pw, ph, 34, rgb, rgbHard);
          if (single) { const r = m[0], l = lines(c, up(r.name), mo, 140, 860), gr = r.group, y0 = PAD + (l.l.length > 1 ? 98 : 122) + l.s * .72; l.l.forEach(function (x, i) { text(c, x, PAD + pw / 2, y0 + i * l.s * 1.04, mo, l.s, "#fff", "center", rgb); }); if (gr) text(c, r.group, PAD + pw / 2, y0 + (l.l.length - 1) * l.s * 1.04 + 52, mo, 34, "rgba(255,255,255,.75)"); }
        }), 60 - PAD, py - PAD);
        const c2 = roll((sec - .6) / 1);
        if (single) {
          const r = m[0], kg = r.diff == null ? "" : amount(Math.abs(r.diff) * c2) + unit, v = amount(r.pct * c2) + "%", z = kg ? 190 : 250; if (sec > .55) {   // kg and % the same size
            const pop = 1 + .07 * Math.exp(-Math.max(0, sec - 1.2) * 9) * (sec > 1.2 ? 1 : 0); g.font = bc(z); const wb = kg ? wide(g, lost(r), track(z)) + 72 : 0, wa = wide(g, amount(r.pct) + "%", track(z)), sc = Math.min(1, 890 / (wa + wb));
            g.save(); g.translate(W / 2, py + ph - 72); g.scale(sc * pop, sc * pop); g.translate(-(wa + wb) / 2, 0); if (kg) { text(g, kg, 0, 0, bc, z, "#fff", "left", rgb); g.fillStyle = "rgba(255,255,255,.4)"; g.fillRect(wb - 38, -z * .72, 5, z * .74); } text(g, v, wb, 0, bc, z, shine(g, tier, -z * .72, z * .74, BRIGHT), "left", rgb); g.restore();
          }
        } else {   // a shared place: everyone gets a line
          const show = m.slice(0, 6), h = Math.min(215, (ph - 110) / show.length); show.forEach(function (r, i) {
            const y = py + 78 + (ph - 100 - show.length * h) / 2 + i * h, qq = spring(q - .1 - i * STAG), a = clamp((q - .1 - i * STAG) / .08); if (a <= 0) return; g.save(); g.globalAlpha = a; g.translate((1 - qq) * 260, 0);
            const l = h >= TALL ? lines(g, r.name, mo, 66, 500) : { l: [r.name], s: fit(g, r.name, mo, Math.min(58, h * .42), nameMax(r, h, 500), 28) }, y0 = y + h / 2 + l.s * .35 - (l.l.length - 1) * l.s * .55 - (r.group ? 18 : 0); l.l.forEach(function (x, j) { text(g, x, 104, y0 + j * l.s * 1.1, mo, l.s, "#fff", "left"); }); if (r.group) text(g, r.group, 104, y0 + (l.l.length - 1) * l.s * 1.1 + 40, mo, 28, "rgba(255,255,255,.72)", "left");
            results(r, c2, 976, y + h / 2, h, function (z, b) { return shine(g, tier, b - z * .72, z * .74, BRIGHT); }, rgb); g.restore();
          }); if (n > 6) text(g, t.more.replace("{n}", n - 6), W / 2, py + ph - 20, mo, 26, "rgba(255,255,255,.75)");
        }
        sweep(60, py, pw, ph, 34, (sec - .5) / .8, .28); g.restore(); g.globalAlpha = 1;
      }
      if (lq > 0) { g.font = bc(92); const lw = wide(g, lab, track(92)) + 120; g.save(); g.translate(W / 2, 1090); g.scale(lq, 1); plate(g, 10, 10, lw, 116, "rgba(0,0,0,.5)"); plate(g, 0, 0, lw, 116, redBar(g, -lw / 2, lw)); plate(g, -lw / 2 - 16, 0, 12, 116, "#fff"); plate(g, lw / 2 + 16, 0, 12, 116, "#fff"); if (sec > .26) text(g, lab, 0, 32, bc, 92, "#fff"); g.restore(); }
    };

    const logo = function (x, y, w, k) { const h = w * .62; g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = "rgba(0,0,0,.45)"; box(g, -w / 2 + 8, -h / 2 + 14, w, h, 40); g.fill(); g.fillStyle = "#fff"; box(g, -w / 2, -h / 2, w, h, 40); g.fill(); if (im.logo) g.drawImage(im.logo, -w * .437, -w * .248, w * .874, w * .496); g.restore(); };
    const scene = {
      intro: function (s, u, time) {
        const sec = u * U; shake(sec - .05, 14); arena("red", time, u, kick(u), { hot: Math.exp(-sec * 2) }); frost(); ring(sec - .04, W / 2, 430, "255,60,60");
        const k = spring(sec + LAND); logo(W / 2, 400, 640, 2.4 - 1.4 * k); sweep(W / 2 - 320, 202, 640, 397, 40, (sec - .7) / .7, .8);
        const l = lines(g, title, bc, 260, 960), y1 = 690 + l.s * .72;
        l.l.forEach(function (x, i) {
          const q = sec - .42 - i * STAG * 2, e = spring(q); if (q <= 0) return; const p = pic("ti" + i, 1080, l.s * 1.3, function (c) { const y = l.s * .95; c.lineJoin = "round"; c.font = bc(l.s); const w = wide(c, x, track(l.s)); c.lineWidth = 5; c.strokeStyle = RED; type(c, x, W / 2 - w / 2 + 11, y + 9, track(l.s), "strokeText"); const f = c.createLinearGradient(0, y - l.s * .72, 0, y); f.addColorStop(0, "#fff"); f.addColorStop(.52, "#fff"); f.addColorStop(.54, "#c4c4cc"); f.addColorStop(1, "#fff"); text(c, x, W / 2, y, bc, l.s, f, "center", "255,40,48"); });
          g.save(); g.globalAlpha = clamp(q / .06); g.translate(W / 2 + (i % 2 ? 1 : -1) * (1 - e) * 460, y1 + i * l.s * .92); g.scale(1.3 - .3 * e, 1.3 - .3 * e); g.drawImage(p, -W / 2, -l.s * .95); g.restore();
        });
        const y = y1 + (l.l.length - 1) * l.s * .92, e2 = spring(sec - .85); if (e2 > 0) { g.font = bc(74); const w = wide(g, sub, track(74)) + 100; g.save(); g.translate(W / 2, y + 100); g.scale(e2, 1); plate(g, 0, 0, w, 104, redBar(g, -w / 2, w)); plate(g, -w / 2 - 15, 0, 11, 104, "#fff"); plate(g, w / 2 + 15, 0, 11, 104, "#fff"); text(g, sub, 0, 26, bc, 74, "#fff"); g.restore(); }
        const q3 = sec - 1.75 * U, e3 = spring(q3), ch = d.sum == null ? 180 : 480, cy = Math.min(1786 - ch, Math.max(1230, y + 210)); if (q3 > 0) {
          g.save(); g.globalAlpha = clamp(q3 / .08); g.translate(W / 2, cy + ch / 2 + (1 - e3) * 260); g.scale(1.14 - .14 * e3, 1.14 - .14 * e3); g.translate(-W / 2, -cy - ch / 2); pane(60, cy, 960, ch, 34, "rgba(30,3,6,.55)");
          g.drawImage(pic("sum", 960 + PAD * 2, ch + PAD * 2, function (c) { edge(c, 960, ch, 34, "255,60,60", "#ff6b6b"); const a = t[d.kind === "w" ? "nw" : "ns"].replace("{n}", d.total).replace(/^1 members/, "1 member"), z = fit(c, a, mo, 42, 880); text(c, a, PAD + 480, PAD + (d.sum == null ? 104 : 84), mo, z, "#fff"); if (d.sum != null) text(c, up(t.sum), PAD + 480, PAD + 164, bc, 62, LT); }), 60 - PAD, cy - PAD);
          if (d.sum != null) { const q = (q3 - .1) / 1.25, v = d.sum * roll(q), pop = q > 1 ? 1 + .06 * Math.exp(-(q - 1) * 9) : 1; g.save(); g.translate(W / 2, cy + 410); g.scale(pop, pop); const z = fit(g, d.sum.toFixed(1) + unit, bc, 320, 860); g.font = bc(z); const f = g.createLinearGradient(0, -z * .72, 0, 0); f.addColorStop(0, "#fff"); f.addColorStop(.5, "#fff"); f.addColorStop(.53, "#c9c9d0"); f.addColorStop(1, "#fff"); text(g, v.toFixed(1) + unit, 0, 0, bc, z, f, "center", "255,40,48"); g.restore(); }
          sweep(60, cy, 960, ch, 34, (q3 - .1) / .8, .35); g.restore();
        }
        ticker(time); flash(sec);
      },
      t10: function (s, u, time) { shake(u * U - .1, 11); arena("red", time, u, kick(u)); frost(); brand(); list(s, u, time); ticker(time); },
      tease: function (s, u, time) {
        const sec = u * U; arena("red", time, u, u / 2 * (.5 + .5 * Math.abs(Math.sin(u * 9))), { fast: true, hot: u / 2 }); const z = 1 + u * .13, j = u * u * 6, f = Math.floor(time * 60); g.save(); g.translate(W / 2 + (rnd(f) - .5) * j, 960 + (rnd(f + 40) - .5) * j); g.scale(z, z);
        const k = spring(sec + LAND); g.save(); g.scale(2.2 - 1.2 * k, 2.2 - 1.2 * k); text(g, "TOP", 0, -80, bc, 420, "#fff", "center", "255,40,48"); g.restore();
        [3, 2, 1].forEach(function (p, i) { const q = sec - .25 - i * .25, e = spring(q); if (q <= 0) return; putMetal(metalText("t" + p, String(p), bc, 460, p, 18), -270 + i * 265, 300, 2.4 - 1.4 * e, (q - .1) / .5); }); g.restore(); flash(sec);
      },
      p3: function (s, u, time) { const q = u * U; shake(q - .058, 15); arena(3, time, u, kick(u), { hot: Math.exp(-q * 2) }); frost(); brand(); burst(q - .05, W / 2, 760, 90, CONF[3], 1); burst(q - .05, 40, 1250, 45, CONF[3], 2, .8); burst(q - .05, W - 40, 1250, 45, CONF[3], 3, .8); winner(s, u, 3); ticker(time); flash(q, "255,217,176"); },
      p2: function (s, u, time) { const q = u * U; shake(q - .058, 18); arena(2, time, u, kick(u), { hot: Math.exp(-q * 2) }); frost(); brand(); burst(q - .05, W / 2, 760, 110, CONF[2], 4); burst(q - .05, 40, 1250, 55, CONF[2], 5, .9); burst(q - .05, W - 40, 1250, 55, CONF[2], 6, .9); winner(s, u, 2); ticker(time); flash(q); },
      roll: function (s, u, time) {
        const f = u / 2, j = 3 + f * 18, i = Math.floor(time * 60); g.save(); g.translate((rnd(i) - .5) * j, (rnd(i + 70) - .5) * j); arena("dim", time, u, f * (.4 + .6 * Math.abs(Math.sin(u * 9))), { fast: true, hot: f }); g.globalAlpha = .55 * (1 - f); g.fillStyle = "#000"; g.fillRect(-60, -60, W + 120, H + 120); g.globalAlpha = 1;
        const e = spring(u * U + .04); g.save(); g.translate(W / 2, 900); g.scale(1.5 - .5 * e + f * .08, 1.5 - .5 * e + f * .08); text(g, up(t.who), 0, -120, bc, 210, "#fff"); const s1 = up(t.no1), z = fit(g, s1, bc, 330, 940); putMetal(metalText("no1", s1, bc, z, 1, 16), 0, 130, 1, (u * 1.2) % 1); g.restore();
        for (let k = 0; k < 10; k++) { const on = u * 5 > k; plate(g, 162 + k * 84, 1160, 66, 84, on ? (k % 2 ? "#fff" : RED) : "rgba(255,255,255,.12)", .25); } g.restore(); flash(u * U, "237,28,36");
      },
      p1: function (s, u, time) {
        const q = u * U; shake(q - .058, 23); shake(q - 4 * U, 9); arena(1, time, u, kick(u), { hot: Math.exp(-q * 1.2) }); frost(); brand(); burst(q - .05, W / 2, 700, 130, CONF[1], 7, 1.1); burst(q - 2 * U, 250, 620, 80, CONF[1], 10, .8); burst(q - 4 * U, 830, 620, 90, CONF[1], 11, .9); burst(q - .05, 30, 1300, 65, CONF[1], 8); burst(q - .05, W - 30, 1300, 65, CONF[1], 9); rain(q - 1.2, 60, CONF[1]);
        winner(s, u, 1); rain(q - 2.4, 12, CONF[1]); ticker(time); flash(q, "255,240,168");
      },
      end: function (s, u, time) {
        const sec = u * U, b = u < 2 ? kick(u) : Math.exp(-(u - 2) * 1.6); shake(sec - 2 * U, 12); arena("red", time, u, b); frost(); logo(W / 2, 300, 430, 1.9 - .9 * spring(sec + LAND));
        const h = up(t.end), z = fit(g, h, bc, 210, 960); const e = spring(sec - .15); g.save(); g.translate(W / 2, 630); g.scale(1.5 - .5 * e, 1.5 - .5 * e); g.globalAlpha = clamp((sec - .15) / .08); text(g, h, 0, 0, bc, z, "#fff", "center", "255,40,48"); g.font = bc(58); text(g, cut(g, title + " · " + up(d.month), 960, track(58)), 0, 76, bc, 58, "#ffc9cb"); g.restore(); g.globalAlpha = 1;
        const by = [2, 1, 3].map(function (p) { return d.rows.filter(function (r) { return r.pos === p; }); }).filter(function (m) { return m.length; }), px = (W - by.length * 327 + 9) / 2;   // the podium
        burst(sec - 2 * U, W / 2, 900, 120, CONF[1], 12); rain(sec, 60, CONF[1]);   // behind the podium, so nothing covers the numbers
        by.forEach(function (m, i) {
          const p = m[0].pos, kg = m.length === 1 && m[0].diff != null, hh = p === 1 ? 580 : p === 2 ? 480 : 400, q = sec - .3 - (p === 1 ? .5 : p === 2 ? .25 : 0) * U, e = spring(q), x = px + i * 327, y = 1640 - hh * e, w = 318; if (q <= 0) return;
          const c = pic("pod" + p, w, 760, function (c) { box(c, 0, 0, w, 800, 22); c.save(); c.clip(); const l = c.createLinearGradient(0, 0, w, 90); [0, .12, .3, .46, .54, .72, .88, 1].forEach(function (a, j) { l.addColorStop(a, METAL[p][[2, 1, 0, 1, 2, 1, 0, 2][j]]); }); c.fillStyle = l; c.fillRect(0, 0, w, 800); const f = c.createLinearGradient(0, 0, 0, hh); f.addColorStop(0, "rgba(255,255,255,.35)"); f.addColorStop(.08, "rgba(255,255,255,0)"); f.addColorStop(1, "rgba(0,0,0,.42)"); c.fillStyle = f; c.fillRect(0, 0, w, 800); c.fillStyle = "rgba(255,255,255,.75)"; c.fillRect(0, 0, w, 5); c.restore(); text(c, String(p), w / 2 - 6, p === 1 ? 226 : 196, bc, p === 1 ? 270 : 220, "#160b02"); const y1 = p === 1 ? 336 : 292; if (kg) text(c, lost(m[0]), w / 2, y1, bc, fit(c, lost(m[0]), bc, 98, 290), "#160b02"); text(c, amount(m[0].pct) + "%", w / 2, y1 + (kg ? 88 : 0), bc, 98, "#160b02"); });
          g.drawImage(c, 0, 0, w, 1640 - y, x, y, w, 1640 - y); sweep(x, y, w, 1640 - y, 22, (sec - 1.6 - i * .12) / .7, .6);
          const a = clamp((q - .2) / .15); if (a <= 0) return; g.globalAlpha = a; const cx = x + w / 2, ns = m.slice(0, 3); let yy = y - 26;
          if (ns.length === 1) { const wd = m[0].name.split(" "), l = wd.length > 1 && m[0].name.length > 9 ? [wd.slice(0, Math.ceil(wd.length / 2)).join(" "), wd.slice(Math.ceil(wd.length / 2)).join(" ")] : [m[0].name], zz = Math.min.apply(null, l.map(function (n) { return fit(g, n, mo, 50, 300, 24); })); l.reverse().forEach(function (n) { text(g, n, cx, yy, mo, zz, "#fff"); yy -= zz * 1.1; }); }
          else { ns.slice().reverse().forEach(function (r) { const zz = fit(g, r.name, mo, 38, 300, 22); text(g, r.name, cx, yy, mo, zz, "#fff"); yy -= 46; }); }
          if (p === 1) crown(cx + 4, yy - 62, .72 * spring(q - .2), 0); g.globalAlpha = 1;
        });
        g.fillStyle = "#060304"; g.fillRect(-60, 1640, W + 120, 340); g.fillStyle = "#fff"; g.fillRect(-60, 1640, W / 2 + 60, 8); g.fillStyle = RED; g.fillRect(W / 2, 1640, W / 2 + 60, 8); text(g, tag, W / 2, 1756, bc, fit(g, tag, bc, 90, 980), "#fff"); text(g, foot, W / 2, 1822, mo, 32, "rgba(255,255,255,.75)");
      }
    };
    const p = plan(d), last = p[p.length - 1], CUTS = { t10: 1, tease: 1, end: 1 }, WIPE = .2;   // these scenes come in with the diagonal wipe
    return { len: last.b, plan: p, draw: function (time) {
      const i = Math.max(0, p.findIndex(function (x) { return time < x.b; })) , s = time >= last.b ? last : p[i], nx = p[p.indexOf(s) + 1]; if (picsOf !== s) { drop(); picsOf = s; }
      const here = time - s.a; g.save(); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.textBaseline = "alphabetic"; g.textAlign = "left"; g.imageSmoothingQuality = "high"; g.fillStyle = "#050304"; g.fillRect(0, 0, W, H);
      g.save(); scene[s.k](s, Math.min(s.len, here / U), time); g.restore(); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
      if (CUTS[s.k] && here < WIPE) wipe(here / WIPE); else if (nx && CUTS[nx.k] && s.b - time < WIPE) wipe(-(s.b - time) / WIPE);
      g.restore();
    } };
  }

  const load = function (src) { return new Promise(function (ok, no) { if (window.WDTMux) return ok(); const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); };
  function packets(buf) {   // cut the .aac file into its frames (each starts with a 7 byte header)
    const b = new Uint8Array(buf), l = []; let i = 0;
    while (i + 7 < b.length && b[i] === 0xff) { const n = (b[i + 3] & 3) << 11 | b[i + 4] << 3 | b[i + 5] >> 5; l.push(b.subarray(i + (b[i + 1] & 1 ? 7 : 9), i + n)); i += n; }
    return l;
  }
  const sum = function (rows) { return rows.length && rows.every(function (r) { return r.diff != null; }) ? rows.reduce(function (t, r) { return t + Math.abs(r.diff); }, 0) : null; };
  function data(o) { return { lang: o.lang, title: o.title, month: o.month, kind: o.kind, rows: o.rows, total: o.rows.length, sum: sum(o.rows), brand: o.brand, tag: o.tag, foot: o.foot }; }

  function make(o) {
    if (typeof VideoEncoder === "undefined") return Promise.reject(new Error("old"));
    const cv = o.canvas, g = cv.getContext("2d", { alpha: false });
    return Promise.all([load("../vendor/mediabunny-mp4.js"), fetch("sound/ranking.aac").then(function (r) { if (!r.ok) throw new Error("net"); return r.arrayBuffer(); }), document.fonts ? Promise.all(FONTS.map(function (f) { return document.fonts.load(f); })).catch(function () {}) : 0]).then(async function (r) {
      const M = window.WDTMux, snd = packets(r[1]); let k = 1, rate = 8e6, code = "avc1.64002a";   // H.264 High, level 4.2: 1080 x 1920 at 60
      if (!await M.canEncodeVideo("avc", { width: W, height: H, bitrate: rate, fullCodecString: code })) { k = 2 / 3; rate = 5e6; code = "avc1.640020"; if (!await M.canEncodeVideo("avc", { width: W * k, height: H * k, bitrate: rate, fullCodecString: code })) throw new Error("old"); }   // weaker phones: 720 x 1280
      cv.width = W * k; cv.height = H * k; g.setTransform(k, 0, 0, k, 0, 0);
      const p = painter(g, data(o), o.images || {}), out_ = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: "in-memory" }), target: new M.BufferTarget() });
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
      } catch (e) { try { await out_.cancel(); } catch (x) {} throw e; }
      if (o.progress) o.progress(1);
      return new Blob([out_.target.buffer], { type: "video/mp4" });
    });
  }
  return { make: make, rank: rank, spring: spring, plan: plan, CUT: CUT, FR: FR, FPS: FPS, metal: metal, METAL: METAL, painter: painter, data: data, FONTS: FONTS, W: W, H: H };
})();
if (typeof module === "object") module.exports = window.WDTVideo;   // for the Remotion project in /leaderboard-video
