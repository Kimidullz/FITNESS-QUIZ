// End-to-end test of the webhook flow with Instagram and Claude mocked out. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import worker from "../src/index.js";

function kv() {
  const m = new Map();
  return {
    m,
    get: async (k) => (m.has(k) ? m.get(k).v : null),
    put: async (k, v, o = {}) => m.set(k, { v, meta: o.metadata }),
    list: async ({ prefix }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).sort().map((k) => ({ name: k, metadata: m.get(k).meta })) }),
  };
}

function setup({ claude }) {
  const calls = [];
  const DM1 = "Hi! Kimi sini. Thanks komen CARDIO 🙏\nSebelum saya bagi panduan, nak tanya sikit\nYou buat cardio sebab nak turun berat, nak fit, atau sebab lain?";
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ host: u.host, path: u.pathname, method: init.method || "GET", body, params: Object.fromEntries(u.searchParams) });
    const json = (o) => new Response(JSON.stringify(o), { status: 200, headers: { "content-type": "application/json" } });
    if (u.host === "api.anthropic.com") {
      const task = body.messages[0].content;
      const out = claude(task);
      return json({ id: "msg_1", type: "message", role: "assistant", model: body.model, stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(out) }], usage: { input_tokens: 1, output_tokens: 1 } });
    }
    if (u.pathname.endsWith("/conversations")) {
      return json({ data: [{ messages: { data: [
        { id: "mid_lead_2", from: { id: "lead1" }, message: "nak turun berat", created_time: new Date().toISOString() },
        { id: "mid_bot_1", from: { id: "kimi" }, message: DM1, created_time: new Date().toISOString() },
      ] } }] });
    }
    return json({ id: "ok", message_id: "m" });
  };
  const env = { BOT_KV: kv(), APP_SECRET: "sec", WEBHOOK_VERIFY_TOKEN: "vt", IG_USER_ID: "kimi", IG_USERNAME: "coachkimii_", IG_ACCESS_TOKEN: "tok",
    ANTHROPIC_API_KEY: "sk-test", DM1_MODE: "live", REPLY_MODE: "live", REPLY_DELAY_MS: "0", LOG_KEY: "k" };
  return { env, calls, DM1 };
}

async function post(env, payload, secret = "sec") {
  const raw = JSON.stringify(payload);
  const sig = "sha256=" + createHmac("sha256", secret).update(raw).digest("hex");
  const waits = [];
  const res = await worker.fetch(new Request("https://bot.test/webhook", { method: "POST", body: raw, headers: { "x-hub-signature-256": sig } }), env, { waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);
  return res;
}

const comment = (id, user, text) => ({ entry: [{ id: "kimi", changes: [{ field: "comments", value: { id, text, from: { id: user, username: user } } }] }] });
const dm = (mid, user, text) => ({ entry: [{ id: "kimi", messaging: [{ sender: { id: user }, recipient: { id: "kimi" }, message: { mid, text } }] }] });

test("webhook verification", async () => {
  const { env } = setup({ claude: () => ({}) });
  const ok = await worker.fetch(new Request("https://bot.test/webhook?hub.mode=subscribe&hub.verify_token=vt&hub.challenge=123"), env, {});
  assert.equal(await ok.text(), "123");
  const bad = await worker.fetch(new Request("https://bot.test/webhook?hub.mode=subscribe&hub.verify_token=no&hub.challenge=123"), env, {});
  assert.equal(bad.status, 403);
});

test("bad signature is rejected", async () => {
  const { env, calls } = setup({ claude: () => ({}) });
  const res = await post(env, comment("c1", "lead1", "cardio"), "wrong");
  assert.equal(res.status, 401);
  assert.equal(calls.length, 0);
});

test("keyword comment -> one private DM 1 + Done! reply, sent once", async () => {
  const { env, calls, DM1 } = setup({ claude: () => ({ action: "dm1", keyword: "CARDIO", messages: [DM1], handoff: false, stage: "DM1", note: "" }) });
  await post(env, comment("c1", "lead1", "Cardio 🔥"));
  await post(env, comment("c1", "lead1", "Cardio 🔥")); // Meta retry: must not DM twice
  const claudeReq = calls.find((c) => c.host === "api.anthropic.com").body;
  assert.equal(claudeReq.model, "claude-opus-5-5");
  assert.equal(claudeReq.fallbacks, "default");
  assert.equal(claudeReq.output_config.format.type, "json_schema");
  const sends = calls.filter((c) => c.path === "/v25.0/kimi/messages");
  assert.equal(sends.length, 1);
  assert.deepEqual(sends[0].body.recipient, { comment_id: "c1" });
  assert.equal(sends[0].body.message.text, DM1);
  const done = calls.filter((c) => c.path === "/v25.0/c1/replies");
  assert.equal(done.length, 1);
  assert.equal(done[0].params.message, "Done!");
  assert.ok(await env.BOT_KV.get("lead:lead1"));
});

test("own comments and non-keyword comments get no DM", async () => {
  const { env, calls } = setup({ claude: () => ({ action: "skip", keyword: "", messages: [], handoff: false, stage: "", note: "praise" }) });
  await post(env, comment("c2", "kimi", "Done!"));
  await post(env, comment("c3", "fan", "😍😍"));
  assert.equal(calls.filter((c) => c.host !== "api.anthropic.com").length, 0);
});

test("lead reply -> next step sent; unknown people are ignored", async () => {
  const { env, calls, DM1 } = setup({ claude: (task) => task.startsWith("TASK: COMMENT")
    ? { action: "dm1", keyword: "CARDIO", messages: [DM1], handoff: false, stage: "DM1", note: "" }
    : { action: "send", keyword: "CARDIO", messages: ["Okay faham 👍\nSekarang berat & tinggi you berapa? Target nak capai apa?"], handoff: false, stage: "DM2", note: "" } });
  await post(env, comment("c1", "lead1", "cardio"));
  await post(env, dm("mid_x", "stranger", "hi"));
  await post(env, dm("mid_lead_2", "lead1", "nak turun berat"));
  const dms = calls.filter((c) => c.path === "/v25.0/kimi/messages" && c.body.recipient.id);
  assert.equal(dms.length, 1);
  assert.equal(dms[0].body.recipient.id, "lead1");
  const lead = JSON.parse(await env.BOT_KV.get("lead:lead1"));
  assert.equal(lead.stage, "DM2");
});

test("hold sends nothing and shows in the log", async () => {
  const { env, calls, DM1 } = setup({ claude: (task) => task.startsWith("TASK: COMMENT")
    ? { action: "dm1", keyword: "CARDIO", messages: [DM1], handoff: false, stage: "DM1", note: "" }
    : { action: "hold", keyword: "", messages: [], handoff: false, stage: "", note: "has diabetes" } });
  await post(env, comment("c1", "lead1", "cardio"));
  await post(env, dm("mid_lead_2", "lead1", "nak turun berat"));
  assert.equal(calls.filter((c) => c.path === "/v25.0/kimi/messages" && c.body.recipient.id).length, 0);
  const page = await (await worker.fetch(new Request("https://bot.test/log?key=k"), env, {})).text();
  assert.match(page, /has diabetes/);
  assert.equal((await worker.fetch(new Request("https://bot.test/log?key=nope"), env, {})).status, 403);
});
