// Putting the app on an Android phone. Google builds the app from the manifest's address, so both pages need a real file there
// (the coach page had none: "This app cannot be installed"). Members on Android come back in by the key the phone kept.
const fs = require("fs"), path = require("path"), http = require("http"), assert = require("assert"), { chromium } = require("playwright");
const DIR = path.join(__dirname, ".."), TYPE = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const server = http.createServer(function (q, r) {
  const u = new URL(q.url, "http://x"), f = path.join(DIR, u.pathname.endsWith("/") ? u.pathname + "index.html" : u.pathname);
  if (!f.startsWith(DIR) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "Content-Type": TYPE[path.extname(f)] || "application/octet-stream" }); r.end(fs.readFileSync(f));
});
const AND = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36";
const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

server.listen(0, "127.0.0.1", async function () {
  const b = await chromium.launch(), root = "http://127.0.0.1:" + server.address().port + "/"; let code = 0;
  const open = async function (ua, url) {
    const c = await b.newContext({ userAgent: ua, viewport: { width: 390, height: 844 } }), p = await c.newPage();
    await p.goto(root + url);
    return { c: c, p: p, man: async function () { return (await c.newCDPSession(p)).send("Page.getAppManifest"); } };
  };
  const good = async function (o, file, start) {
    const m = await o.man(), d = JSON.parse(m.data);
    assert.strictEqual(m.url, root + file); assert.deepStrictEqual(m.errors, []);
    assert.strictEqual(new URL(d.start_url, m.url).href, root + start); assert.strictEqual(d.display, "standalone");
    for (const s of ["192x192", "512x512"]) { const i = d.icons.find(function (x) { return x.sizes === s; }); assert(i && (await o.p.request.get(new URL(i.src, m.url).href)).ok(), file + ": no " + s + " icon"); }
  };
  try {
    await good(await open(AND, "coach/?demo=1"), "coach/manifest.webmanifest", "coach/");
    const a = await open(AND, "?demo=1&k=LINDA234"), inApp = function () { return a.p.locator("#tabs").waitFor({ state: "visible", timeout: 10000 }); };
    await inApp(); await good(a, "manifest.webmanifest", "");
    await a.p.goto(root + "?demo=1"); await inApp();   // the icon opens without a key in the address
    assert(/k=LINDA234/.test(a.p.url()), "the key is not in the address any more");
    const i = await open(IOS, "?demo=1&k=LINDA234"); await i.p.locator("#tabs").waitFor({ state: "visible" });
    assert(/k=LINDA234/.test(JSON.parse((await i.man()).data).start_url), "iPhone: the icon must carry the key, an app there has its own memory");
    console.log("put the app on a phone: ok");
  } catch (e) { console.error(e); code = 1; }
  await b.close(); server.close(); process.exit(code);
});
