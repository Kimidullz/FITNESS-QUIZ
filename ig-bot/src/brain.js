// Asks Claude what to do with a comment or a DM. Returns a decision object.
import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT } from "./prompt.js";

const DECISION_SCHEMA = {
  type: "object",
  properties: {
    action: { type: "string", enum: ["dm1", "send", "hold", "skip"] },
    keyword: { type: "string" },
    messages: { type: "array", items: { type: "string" } },
    handoff: { type: "boolean" },
    stage: { type: "string" },
    note: { type: "string" },
  },
  required: ["action", "keyword", "messages", "handoff", "stage", "note"],
  additionalProperties: false,
};

const HOLD = (note) => ({ action: "hold", keyword: "", messages: [], handoff: false, stage: "", note });

export async function decide(env, task) {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  let res;
  try {
    res = await client.beta.messages.create({
      model: env.CLAUDE_MODEL || "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: {
        effort: env.CLAUDE_EFFORT || "low",
        format: { type: "json_schema", schema: DECISION_SCHEMA },
      },
      system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: task }],
    });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return HOLD("Claude rate limit, try later");
    if (err instanceof Anthropic.AuthenticationError) return HOLD("Claude API key is wrong or has no credit");
    if (err instanceof Anthropic.APIError) return HOLD(`Claude error ${err.status ?? ""}: ${err.message}`);
    throw err;
  }
  if (res.stop_reason !== "end_turn") return HOLD(`Claude stopped: ${res.stop_reason}`);
  const text = res.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  let out;
  try {
    out = JSON.parse(text);
  } catch {
    return HOLD("Claude answer was not valid JSON");
  }
  out.messages = (out.messages || []).filter((m) => typeof m === "string" && m.trim()).slice(0, 2);
  if ((out.action === "send" || out.action === "dm1") && out.messages.length === 0) return HOLD("Claude gave no message");
  return out;
}

const fmtDate = () =>
  new Date().toLocaleString("en-GB", { timeZone: "Asia/Kuala_Lumpur", dateStyle: "full", timeStyle: "short" });

export function commentTask({ username, text }) {
  return `TASK: COMMENT
Today (Malaysia time): ${fmtDate()}
Commenter: @${username}
Comment: ${JSON.stringify(text)}`;
}

export function replyTask({ lead, history }) {
  const lines = history.map((m) => `${m.fromKimi ? "KIMI" : "LEAD"}: ${m.text || "[no text: photo, voice note or sticker]"}`);
  return `TASK: REPLY
Today (Malaysia time): ${fmtDate()}
Lead: @${lead.username} (commented ${lead.keyword} on ${lead.since})
Chat so far, oldest first:
${lines.join("\n")}

Decide the next step.`;
}
