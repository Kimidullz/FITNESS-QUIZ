/* TPFM Weight Loss Leaderboard: movement. Springs come from Motion (github.com/motiondivision/motion, MIT), the plain JavaScript side of framer-motion.
   vendor/motion.js = npm "motion" 12, only { animate, spring }: esbuild --bundle --minify --format=iife --global-name=Motion --target=es2020
   Nothing here touches numbers or saving: without Motion, or with "reduce motion" on, every screen simply appears finished. */
window.WDTUI = (function () {
  const on = function () { return window.Motion && !matchMedia("(prefers-reduced-motion: reduce)").matches; };
  const go = function (el, to, stiffness, damping) { return window.Motion.animate(el, to, { type: window.Motion.spring, stiffness: stiffness || 380, damping: damping || 34 }); };

  // the white pill slides from the choice that was on to the one just tapped. The screen is redrawn on every tap, so the last place is kept per control
  const last = {};
  function segs(root) {
    root.querySelectorAll(".gseg").forEach(function (g) {
      const b = g.querySelector("button.on"), was = last[g.id]; if (!b) return;
      last[g.id] = b.dataset.v; if (!on() || !was || was === b.dataset.v || !b.offsetWidth) return;
      const a = Array.prototype.filter.call(g.children, function (x) { return x.dataset.v === was; })[0]; if (!a) return;
      const pill = document.createElement("i"); pill.className = "thumb"; pill.style.cssText = "left:" + b.offsetLeft + "px;width:" + b.offsetWidth + "px"; g.classList.add("moving"); g.prepend(pill);
      const end = function () { pill.remove(); g.classList.remove("moving"); };
      go(pill, { transform: ["translateX(" + (a.offsetLeft - b.offsetLeft) + "px) scaleX(" + a.offsetWidth / b.offsetWidth + ")", "translateX(0px) scaleX(1)"] }, 480, 36).then(end, end);
    });
  }

  // numbers marked data-count run up to their value
  function count(root) {
    if (!on()) return;
    root.querySelectorAll("[data-count]").forEach(function (el) {
      const full = el.dataset.count = el.dataset.count || el.innerHTML, m = full.match(/\d+(\.\d+)?/); if (!m || !+m[0]) return;
      const dp = (m[1] || ".").length - 1, t0 = performance.now(), D = 750;
      const step = function (now) {
        if (!el.isConnected) return; const q = Math.min(1, Math.max(0, now - t0) / D), v = m[0] * (1 - Math.pow(1 - q, 4));
        el.innerHTML = q < 1 ? full.replace(m[0], v.toFixed(dp)) : full; if (q < 1) requestAnimationFrame(step);
      };
      step(t0);
    });
  }

  // a tab opens: it rises a little, the check-in bar fills, the numbers run up
  function enter(sec) {
    if (!on()) return;
    const clean = function () { sec.style.transform = sec.style.opacity = ""; };
    go(sec, { opacity: [0, 1], transform: ["translateY(14px)", "translateY(0px)"] }).then(clean, clean);
    sec.classList.add("go"); setTimeout(function () { sec.classList.remove("go"); }, 1400);
    count(sec); graphs(sec);
  }

  // a weight graph draws itself from the first weigh-in to the newest one, once it is in view. lib.js marks the parts: .ln the line, .pt points and
  // their numbers, .late what comes after the line (the fill, the forecast). When it ends the graph is exactly as it was drawn
  let io = null;
  function drawn(svg) {
    const D = 1100, lines = Array.prototype.slice.call(svg.querySelectorAll(".ln")), box = lines.map(function (l) { return l.getBBox(); });
    const x0 = Math.min.apply(null, box.map(function (b) { return b.x; })), w = Math.max.apply(null, box.map(function (b) { return b.x + b.width; })) - x0 || 1, at = function (x) { return Math.min(1, Math.max(0, (x - x0) / w)) * D; }, all = [];
    const add = function (el, frames, delay, ms) { const a = el.animate(frames, { delay: delay, duration: ms, fill: "backwards", easing: "linear" }); a.pause(); all.push(a); };
    const show = function (el, delay, ms) { add(el, [{ opacity: 0 }, { opacity: getComputedStyle(el).opacity }], delay, ms); };
    lines.forEach(function (l, i) {
      const ms = Math.max(60, box[i].width / w * D), n = l.getTotalLength(), d = n + " " + (n + 12);
      if (l.hasAttribute("stroke-dasharray")) show(l, at(box[i].x), ms); else add(l, [{ strokeDasharray: d, strokeDashoffset: n + 4 }, { strokeDasharray: d, strokeDashoffset: 0 }], at(box[i].x), ms);
    });
    svg.querySelectorAll(".pt").forEach(function (p) { show(p, at(+(p.getAttribute("cx") || p.getAttribute("x"))), 220); });
    svg.querySelectorAll(".late").forEach(function (p) { show(p, D * .8, 500); });
    return all;
  }
  function graphs(root) {
    if (io) io.disconnect(); io = null;
    if (!on() || !window.IntersectionObserver || !Element.prototype.animate) return;
    const wait = new Map();
    io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting || !wait.has(e.target)) return; wait.get(e.target).forEach(function (a) { a.play(); }); wait.delete(e.target); this.unobserve(e.target); }, this); }, { threshold: .5 });
    root.querySelectorAll("svg.chart").forEach(function (s) { if (!s.querySelector(".ln") || !s.getClientRects().length) return; wait.set(s, drawn(s)); io.observe(s); });
  }

  // the ranking: whoever changed place since this phone last showed the list slides from the old place to the new one.
  // follow: right after saving, bring the member's own row into view first. Returns how long it takes, so the confetti can wait
  const SEEN = "wdtci-order";
  function slide(root, id, follow) {
    const rows = Array.prototype.slice.call(root.querySelectorAll(".rk[data-who]")), now = rows.map(function (r) { return r.dataset.who; });
    if (!rows.length || !root.offsetParent) return 0;
    let seen = {}; try { seen = JSON.parse(localStorage.getItem(SEEN)) || {}; } catch (e) {}
    const was = seen[id]; delete seen[id];
    const keep = {}; Object.keys(seen).slice(-11).forEach(function (k) { keep[k] = seen[k]; }); keep[id] = now; try { localStorage.setItem(SEEN, JSON.stringify(keep)); } catch (e) {}
    if (!on() || !was || was.join("\n") === now.join("\n")) return 0;
    const spot = rows.map(function (r) { return { x: r.offsetLeft, y: r.offsetTop }; }), end = rows[rows.length - 1], below = { x: end.offsetLeft, y: end.offsetTop + end.offsetHeight };
    const mine = rows.filter(function (r, i) { return r.classList.contains("me") && was.indexOf(now[i]) !== i; })[0], far = follow && mine && mine.getBoundingClientRect().bottom > innerHeight - 100, wait = far ? 550 : 0;
    if (far) mine.scrollIntoView({ block: "center", behavior: "smooth" });
    rows.forEach(function (r, i) {
      r.style.animation = "none";
      const j = was.indexOf(now[i]); if (j === i) return;
      const from = spot[j] || below, up = j < 0 || j > i; r.style.zIndex = up ? 2 : 1;
      const clean = function () { r.style.transform = r.style.zIndex = ""; };
      const start = r.style.transform = "translate(" + (from.x - spot[i].x) + "px," + (from.y - spot[i].y) + "px)";
      setTimeout(function () { go(r, { transform: [start, "translate(0px,0px)"] }, 70, 15).then(clean, clean); }, wait);
    });
    return wait + 900;
  }

  // green tick for something that is saved: draw = it draws itself
  function tick(draw) { return '<svg class="tk' + (draw ? " draw" : "") + '" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m7.6 12.4 3 3 5.8-6"/></svg>'; }

  // every fold (<details>) opens and closes like a drawer
  document.addEventListener("click", function (e) {
    const s = e.target.closest && e.target.closest("summary"), d = s && s.parentElement; if (!d || d.tagName !== "DETAILS" || !on()) return;
    e.preventDefault(); if (d.dataset.busy) return; d.dataset.busy = 1;
    const from = d.offsetHeight, shut = d.open; let to;
    if (shut) { d.open = false; to = d.offsetHeight; d.open = true; d.classList.add("shutting"); } else { d.open = true; to = d.offsetHeight; }
    d.style.overflow = "hidden";
    const end = function () { if (shut) d.open = false; d.classList.remove("shutting"); d.style.height = d.style.overflow = ""; delete d.dataset.busy; };
    go(d, { height: [from + "px", to + "px"] }, 360, 36).then(end, end);
  });
  return { segs: segs, count: count, enter: enter, slide: slide, tick: tick, on: on };
})();
