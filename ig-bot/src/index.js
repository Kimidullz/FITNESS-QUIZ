// Coach Kimi's Instagram comment-to-DM bot (Cloudflare Worker).
// Meta sends comments and DMs here (webhook). Claude decides what to say, using the rules in prompt.js.
import { decide, commentTask, replyTask } from "./brain.js";
import { privateReply, sendDM, replyToComment, getChat, refreshToken } from "./ig.js";

const DAY = 86400;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/webhook" && request.method === "GET") {
      const ok = url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === env.WEBHOOK_VERIFY_TOKEN;
      return ok ? new Response(url.searchParams.get("hub.challenge")) : new Response("forbidden", { status: 403 });
    }

    if (url.pathname === "/webhook" && request.method === "POST") {
      const raw = await request.text();
      const secrets = [env.APP_SECRET, env.INSTAGRAM_APP_SECRET].filter(Boolean);
      if (!(await validSignature(raw, request.headers.get("x-hub-signature-256"), secrets))) {
        return new Response("bad signature", { status: 401 });
      }
      ctx.waitUntil(processWebhook(JSON.parse(raw), env).catch((e) => log(env, { type: "error", note: String(e) })));
      return new Response("ok");
    }

    if (url.pathname === "/log") {
      if (!env.LOG_KEY || url.searchParams.get("key") !== env.LOG_KEY) return new Response("forbidden", { status: 403 });
      return logPage(env);
    }

    if (url.pathname === "/privacy") {
      return html(`<h1>Privacy policy</h1><p>This app replies to comments and messages sent to the Instagram account @coachkimii_.
        It reads the comment or message text and the sender's username only to reply, and keeps a short log for 14 days.
        Message text is processed by Anthropic's Claude API to write the reply. Nothing is sold or shared for ads.</p>`);
    }
    if (url.pathname === "/data-deletion") {
      return html(`<h1>Data deletion</h1><p>To delete your data, send a DM to @coachkimii_ on Instagram saying "DELETE".
        Logs are removed automatically after 14 days.</p>`);
    }

    return new Response("Coach Kimi IG bot is running.");
  },

  // Cron: keep the Instagram token alive.
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(refreshToken(env).then((r) => log(env, { type: "token", note: r })).catch((e) => log(env, { type: "error", note: String(e) })));
  },
};

async function processWebhook(body, env) {
  for (const entry of body.entry || []) {
    for (const change of entry.changes || []) {
      if (change.field === "comments") await handleComment(env, change.value);
      if (change.field === "messages") await handleMessage(env, change.value);
    }
    for (const m of entry.messaging || []) await handleMessage(env, m);
  }
}

// ---------- Comments -> DM 1 ----------
async function handleComment(env, c) {
  if (!c?.id || !c.text) return;
  if (await seen(env, `c:${c.id}`)) return;
  const username = c.from?.username || "";
  const fromId = c.from?.id || "";
  if (fromId === env.IG_USER_ID || username.toLowerCase() === (env.IG_USERNAME || "").toLowerCase()) return;
  if (mode(env.DM1_MODE) === "off") return;

  if (await env.BOT_KV.get(`lead:${fromId}`)) {
    return log(env, { type: "comment", user: username, text: c.text, action: "skip", note: "already in DM flow" });
  }

  const d = await decide(env, commentTask({ username, text: c.text }));
  if (d.action !== "dm1") {
    return log(env, { type: "comment", user: username, text: c.text, action: d.action, note: d.note });
  }
  const dm = d.messages.join("\n\n");
  if (mode(env.DM1_MODE) === "draft") {
    return log(env, { type: "comment", user: username, text: c.text, action: "draft", sent: dm, note: d.note });
  }

  await privateReply(env, c.id, dm);
  await replyToComment(env, c.id, env.PUBLIC_REPLY || "Done!").catch((e) => log(env, { type: "error", user: username, note: `Done! reply failed: ${e}` }));
  await saveLead(env, fromId, { username, keyword: d.keyword, since: new Date().toISOString().slice(0, 10), botTexts: [dm], stage: "DM1", paused: false });
  await log(env, { type: "comment", user: username, text: c.text, action: "DM1 sent", sent: dm, note: d.keyword });
}

// ---------- Lead replies -> next step ----------
async function handleMessage(env, m) {
  const msg = m?.message;
  if (!msg?.mid || msg.is_echo || msg.is_deleted) return;
  const userId = m.sender?.id;
  if (!userId || userId === env.IG_USER_ID) return;

  const lead = await getLead(env, userId);
  if (!lead) return; // not a bot lead: Kimi handles it
  if (await seen(env, `m:${msg.mid}`)) return;
  if (lead.paused) return log(env, { type: "reply", user: lead.username, text: msg.text, action: "skip", note: `paused: ${lead.paused}` });
  if (mode(env.REPLY_MODE) === "off") return;

  // Wait a little so we answer after they finish typing several bubbles.
  await sleep(Number(env.REPLY_DELAY_MS || 8000));
  const history = await getChat(env, userId);
  const last = history[history.length - 1];
  if (!last || last.fromKimi || last.id !== msg.mid) return; // a newer message will trigger its own run, or Kimi already replied

  // Kimi typed something himself? Then the bot steps back for this lead.
  const sinceTime = lead.since;
  const manual = history.find((h) => h.fromKimi && h.time?.slice(0, 10) >= sinceTime && !lead.botTexts.some((t) => same(t, h.text)));
  if (manual) {
    lead.paused = "Kimi replied himself";
    await saveLead(env, userId, lead);
    return log(env, { type: "reply", user: lead.username, text: msg.text, action: "skip", note: "Kimi replied himself, bot stopped for this lead" });
  }

  const d = await decide(env, replyTask({ lead, history }));
  if (d.action !== "send") {
    lead.stage = `HELD: ${d.note}`;
    await saveLead(env, userId, lead);
    return log(env, { type: "reply", user: lead.username, text: msg.text, action: "HOLD", note: d.note });
  }
  if (mode(env.REPLY_MODE) === "draft") {
    return log(env, { type: "reply", user: lead.username, text: msg.text, action: "draft", sent: d.messages.join("\n---\n"), note: d.stage });
  }

  for (const text of d.messages) {
    await sendDM(env, userId, text);
    lead.botTexts.push(text);
  }
  lead.botTexts = lead.botTexts.slice(-15);
  lead.stage = d.stage;
  if (d.handoff) lead.paused = "WhatsApp number given";
  await saveLead(env, userId, lead);
  await log(env, { type: "reply", user: lead.username, text: msg.text, action: d.handoff ? "SENT + NUMBER" : "sent", sent: d.messages.join("\n---\n"), note: d.stage });
}

// ---------- helpers ----------
const mode = (v) => (["live", "draft", "off"].includes(v) ? v : "draft");
const same = (a, b) => (a || "").replace(/\s+/g, " ").trim() === (b || "").replace(/\s+/g, " ").trim();

async function seen(env, key) {
  if (await env.BOT_KV.get(`seen:${key}`)) return true;
  await env.BOT_KV.put(`seen:${key}`, "1", { expirationTtl: 30 * DAY });
  return false;
}

const getLead = async (env, id) => JSON.parse((await env.BOT_KV.get(`lead:${id}`)) || "null");
const saveLead = (env, id, lead) => env.BOT_KV.put(`lead:${id}`, JSON.stringify(lead), { expirationTtl: 90 * DAY });

async function log(env, entry) {
  const now = Date.now();
  const key = `log:${String(9e15 - now).padStart(16, "0")}:${Math.random().toString(36).slice(2, 6)}`; // newest first
  await env.BOT_KV.put(key, "", { expirationTtl: 14 * DAY, metadata: { ...entry, at: now } });
}

async function logPage(env) {
  const { keys } = await env.BOT_KV.list({ prefix: "log:", limit: 200 });
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const rows = keys
    .map(({ metadata: e = {} }) => {
      const t = new Date(e.at).toLocaleString("en-GB", { timeZone: "Asia/Kuala_Lumpur", dateStyle: "short", timeStyle: "short" });
      const hot = /HOLD|NUMBER|error/i.test(`${e.action} ${e.type}`) ? ' class="hot"' : "";
      return `<tr${hot}><td>${t}</td><td>${esc(e.type)}</td><td>@${esc(e.user)}</td><td>${esc(e.text)}</td><td>${esc(e.action)}</td><td><pre>${esc(e.sent)}</pre></td><td>${esc(e.note)}</td></tr>`;
    })
    .join("");
  return html(`<h1>IG bot log (last 14 days)</h1><p>Red rows need Kimi.</p>
    <table><tr><th>Time</th><th>Type</th><th>Who</th><th>They wrote</th><th>Action</th><th>Bot sent</th><th>Note</th></tr>${rows}</table>`);
}

function html(body) {
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Coach Kimi bot</title>
    <style>body{font-family:system-ui,sans-serif;margin:16px}table{border-collapse:collapse;font-size:13px}td,th{border:1px solid #ddd;padding:6px;vertical-align:top;text-align:left}pre{white-space:pre-wrap;margin:0;font-family:inherit}tr.hot{background:#ffe5e5}</style>${body}`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

async function validSignature(raw, header, secrets) {
  if (!header?.startsWith("sha256=") || secrets.length === 0) return false;
  const given = header.slice(7);
  for (const secret of secrets) {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw));
    const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
    if (hex.length !== given.length) continue;
    const enc = new TextEncoder();
    const equal = crypto.subtle.timingSafeEqual ? crypto.subtle.timingSafeEqual(enc.encode(hex), enc.encode(given)) : hex === given;
    if (equal) return true;
  }
  return false;
}
