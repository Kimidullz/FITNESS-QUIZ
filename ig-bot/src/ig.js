// Small wrapper around Meta's official Instagram API.

async function getToken(env) {
  return (await env.BOT_KV.get("ig_token")) || env.IG_ACCESS_TOKEN;
}

function base(env) {
  return `https://${env.GRAPH_HOST || "graph.instagram.com"}/${env.GRAPH_VERSION || "v25.0"}`;
}

async function graph(env, path, { method = "GET", params = {}, body } = {}) {
  const url = new URL(`${base(env)}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("access_token", await getToken(env));
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) throw new Error(`Instagram API ${path}: ${JSON.stringify(json.error || json)}`);
  return json;
}

// One private DM to the person who wrote a comment (Meta allows 1 per comment, within 7 days).
export const privateReply = (env, commentId, text) =>
  graph(env, `${env.IG_USER_ID}/messages`, { method: "POST", body: { recipient: { comment_id: commentId }, message: { text } } });

// Normal DM inside the 24-hour window after the lead's last message.
export const sendDM = (env, userId, text) =>
  graph(env, `${env.IG_USER_ID}/messages`, { method: "POST", body: { recipient: { id: userId }, message: { text } } });

// Public reply under the comment, e.g. "Done!".
export const replyToComment = (env, commentId, text) =>
  graph(env, `${commentId}/replies`, { method: "POST", params: { message: text } });

// Last messages with one person, oldest first: [{id, text, fromKimi, time}]
export async function getChat(env, userId) {
  const json = await graph(env, `${env.IG_USER_ID}/conversations`, {
    params: { platform: "instagram", user_id: userId, fields: "messages.limit(20){id,from,message,created_time}" },
  });
  const msgs = json.data?.[0]?.messages?.data || [];
  return msgs
    .map((m) => ({ id: m.id, text: m.message || "", fromKimi: m.from?.id !== userId, time: m.created_time }))
    .reverse();
}

// Instagram Login tokens last 60 days; refresh them weekly (cron).
export async function refreshToken(env) {
  if ((env.GRAPH_HOST || "graph.instagram.com") !== "graph.instagram.com") return "skipped (not an Instagram Login token)";
  const url = new URL("https://graph.instagram.com/refresh_access_token");
  url.searchParams.set("grant_type", "ig_refresh_token");
  url.searchParams.set("access_token", await getToken(env));
  const json = await (await fetch(url)).json();
  if (!json.access_token) throw new Error(`Token refresh failed: ${JSON.stringify(json.error || json)}`);
  await env.BOT_KV.put("ig_token", json.access_token);
  return "refreshed";
}
