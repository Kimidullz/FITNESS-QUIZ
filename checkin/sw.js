// TPFM Weight Loss Leaderboard: works offline. Network first, cached copy when there is no signal.
const CACHE = "wdtci-v41";
const SHELL = ["./", "index.html", "app.css", "board.js", "lib.js", "group.js", "ui.js", "vendor/motion.js", "privasi.html", "config.js", "body-female.webp", "body-male.webp", "icon-192.png", "icon-512.png", "logo.png", "manifest.webmanifest"];
self.addEventListener("install", function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL.map(function (u) { return new Request(u, { cache: "reload" }); })); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || (u.origin !== location.origin && u.hostname.indexOf("fonts.g") !== 0)) return;
  // the 3D body is big and only changes with a release: once on the phone, it is read from the phone
  if (u.pathname.indexOf("/viewer/") > 0 && e.request.mode !== "navigate") {
    e.respondWith(caches.open(CACHE).then(function (c) { return c.match(e.request).then(function (hit) { return hit || fetch(e.request).then(function (r) { if (r.ok) c.put(e.request, r.clone()); return r; }); }); }));
    return;
  }
  // GitHub lets a phone keep files for 10 minutes. After a release that would mix old and new files, so always ask if there is a newer one.
  const own = u.origin === location.origin;
  e.respondWith(fetch(e.request, own ? { cache: "no-cache" } : undefined).then(function (r) {
    if (r.ok || r.type === "opaque") { const copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); }
    return r;
  }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
});
