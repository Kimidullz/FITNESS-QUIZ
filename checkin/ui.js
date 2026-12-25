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
    count(sec);
  }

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
  return { segs: segs, count: count, enter: enter };
})();
