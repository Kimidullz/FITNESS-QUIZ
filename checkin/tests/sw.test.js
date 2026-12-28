// A release while someone has the app open. The server says "keep files for 10 minutes", like GitHub Pages.
// Checks that the phone gets only new files at the next open, never a mix, and that the app still opens without internet.
const fs = require("fs"), path = require("path"), http = require("http"), assert = require("assert"), { chromium } = require("playwright");
const DIR = path.join(__dirname, ".."), TYPE = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".webmanifest": "application/manifest+json" };
let release = 1;
const server = http.createServer(function (q, r) {
  const u = new URL(q.url, "http://x"), f = path.join(DIR, u.pathname.endsWith("/") ? u.pathname + "index.html" : u.pathname), ext = path.extname(f);
  if (!f.startsWith(DIR) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  let b = fs.readFileSync(f);
  if (ext === ".js" || ext === ".html" || ext === ".css") {   // every file knows its release
    b = b.toString();
    if (f.endsWith("sw.js")) b = b.replace(/wdtci-v\d+/, "wdtci-test" + release);
    else b += ext === ".html" ? "<!-- release " + release + " -->" : "\n/* release " + release + " */";
  }
  r.writeHead(200, { "Content-Type": TYPE[ext] || "application/octet-stream", "Cache-Control": f.endsWith("sw.js") ? "no-store" : "max-age=600" }); r.end(b);
});
const FILES = ["index.html", "lib.js", "group.js", "ui.js", "board.js", "app.css"];

server.listen(0, "127.0.0.1", async function () {
  const b = await chromium.launch(); let code = 0;
  try {
    const c = await b.newContext(), p = await c.newPage(), url = "http://127.0.0.1:" + server.address().port + "/?demo=1&k=LINDA234";
    const seen = function () { return p.evaluate(async function (files) { const o = {}; for (const f of files) o[f] = (/release (\d+)/.exec(await (await fetch(f)).text()) || [])[1]; return o; }, FILES); };
    const saved = function (n) { return p.evaluate(async function (a) { const s = await caches.open("wdtci-test" + a[0]), o = {}; for (const f of a[1]) { const r = await s.match(f); o[f] = r && (/release (\d+)/.exec(await r.text()) || [])[1]; } return o; }, [n, FILES]); };
    const only = function (o, n, what) { FILES.forEach(function (f) { assert.strictEqual(o[f], String(n), what + ": " + f + " is from release " + o[f] + ", not " + n); }); };
    await p.goto(url); await p.waitForFunction(function () { return navigator.serviceWorker.controller; }); await p.reload(); only(await seen(), 1, "first open");
    release = 2;
    await p.reload(); only(await seen(), 2, "right after a release");
    for (let i = 0; i < 50 && await p.evaluate(async function () { return (await caches.keys()).join(); }) !== "wdtci-test2"; i++) await p.waitForTimeout(200);
    only(await saved(2), 2, "kept on the phone");
    await c.setOffline(true); server.closeAllConnections(); await p.reload(); assert(await p.locator("#app, main, body").first().innerText().then(function (t) { return t.length > 50; }), "no app without internet"); only(await seen(), 2, "without internet");
    console.log("a release while the app is open: ok");
  } catch (e) { console.error(e); code = 1; }
  await b.close(); server.close(); process.exit(code);
});
