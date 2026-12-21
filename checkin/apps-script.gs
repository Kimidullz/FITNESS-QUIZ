/**
 * WDT Check-in app: backend (Google Sheet + Apps Script). Paste ALL of this once.
 *
 * SETUP (about 5 minutes, only once):
 * 1. Make a NEW Google Sheet, name it "WDT Check-in".
 * 2. Extensions > Apps Script. Delete what is there, paste ALL of this file, click Save.
 * 3. Change ADMIN_PIN below to your own secret PIN. With it you see ALL clients and can add team coaches
 *    (each coach gets their own PIN and only sees their own clients). Save.
 * 4. At the top, pick the function "setup" and click Run. Allow the permissions (Sheets + Drive for photos).
 * 5. Deploy > New deployment > type "Web app". Execute as: Me. Who has access: Anyone. Deploy.
 * 6. Copy the Web app URL (ends with /exec) and send it to Claude (or paste it in checkin/config.js).
 *
 * Client data stays in this Sheet (tabs Clients, Daily, Weekly) and photos in a private Drive folder.
 * Clients only see their own data (each has a secret code). Coaches only see their own clients (own PIN).
 * Later changes: Deploy > Manage deployments > pencil > Version: New version > Deploy (link stays the same).
 *
 * SMART HELP (optional, uses your Claude API key; clients never see the word Claude or AI):
 *  - client snaps a screenshot of their step counter, the app fills in the steps
 *  - after a weekly check-in, a short personal reply is drafted for the coach to read, edit and send
 *  - coaches paste a client's daily mealform, it estimates calories + protein (coach page only, clients never see it)
 * To turn it on: Project Settings (gear icon) > Script Properties > Add script property
 *   Property: ANTHROPIC_API_KEY   Value: your key from console.anthropic.com (top up credit there first).
 * Then run "setup" once more (it adds a 5-minute timer that writes the reply drafts).
 * Never paste the key into this file or the website. Without the key everything else still works.
 */
const ADMIN_PIN = "ganti-pin-ini";   // CHANGE THIS (Kimi's admin PIN: sees everyone, manages the team)
const ADMIN_NAME = "Kimi";
const CLAUDE_MODEL = "claude-opus-5-5";   // cheaper option: "claude-haiku-5-5"
// What "shake" means in a mealform (used for the calorie estimate). Change it if your recipe is different.
const SHAKE_INFO = "A 'shake' = Herbalife Formula 1, 2 scoops with 250 ml low-fat milk (~210 kcal, ~18 g protein). With water instead of milk: ~90 kcal, ~9 g protein. Protein drink mix (PDM) or protein powder adds ~5 g protein per scoop. Aloe, tea (Teamix) and fibre drinks are ~0-15 kcal.";
const COACH_STYLE = "Warm, short, practical. Like a coach texting on WhatsApp.";   // how the reply drafts should sound

const TABS = {
  Coaches: ["name", "pin", "role", "active", "created"],
  Clients: ["key", "name", "coach", "start", "sex", "age", "height", "goal", "goalWeight", "kcal", "protein", "water", "steps", "active", "created", "note", "phone", "end"],
  Daily: ["ts", "key", "date", "shakes", "breakfast", "lunch", "dinner", "snacks", "water", "steps", "workout", "workoutNote", "sleep", "energy", "hunger", "notes", "weight"],
  Weekly: ["ts", "key", "date", "weight", "height", "age", "waist", "hip", "chest", "arm", "thigh", "bodyfat", "muscle", "visceral", "photo", "wins", "struggles", "rating", "coachNote", "nsv", "lang", "aiDraft"],
  Meals: ["ts", "key", "date", "text", "kcal", "protein", "items", "tip", "by"]
};

function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(TABS).forEach(function (name) {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, TABS[name].length).setValues([TABS[name]]).setFontWeight("bold");
    sh.setFrozenRows(1);
  });
  const s1 = ss.getSheetByName("Sheet1");
  if (s1 && s1.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s1);
  photoFolder_();
  const hasTimer = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === "draftReplies"; });
  if (!hasTimer) ScriptApp.newTrigger("draftReplies").timeBased().everyMinutes(5).create();
}

function doGet() { return out_({ ok: true, app: "wdt-checkin" }); }

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: "bad request" }); }
  if (req.action === "photos") {   // reading 2 photos from Drive can take a few seconds: no lock needed, nothing is written
    try { return out_(photos_(req)); } catch (err) { return out_({ ok: false, error: "photo" }); }
  }
  if (req.action === "meal") {   // coach pastes a mealform: slow AI call first, then a short lock to save
    try { return out_(meal_(req)); } catch (err) { return out_({ ok: false, error: String(err && err.message || err) }); }
  }
  if (req.action === "readSteps") {   // slow AI call: no lock needed, nothing is written
    try { return out_(readSteps_(req)); } catch (err) { return out_({ ok: false, error: "read" }); }
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    return out_(route_(req));
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function route_(r) {
  const a = r.action;
  // ---- client actions (need the client's secret key) ----
  if (["me", "daily", "weekly"].indexOf(a) >= 0) {
    const c = findClient_(r.key);
    if (!c || String(c.active) === "no") return { ok: false, error: "nokey" };
    if (a === "me") return { ok: true, client: publicClient_(c), daily: rows_("Daily", c.key), weekly: rows_("Weekly", c.key).map(function (w) { delete w.aiDraft; return w; }), smart: !!apiKey_() };
    if (a === "daily") { upsert_("Daily", c.key, r.data); return { ok: true }; }
    if (a === "weekly") {
      const d = Object.assign({}, r.data);
      delete d.coachNote;
      d.aiDraft = "";   // a changed check-in gets a fresh reply draft
      d.lang = r.lang === "en" ? "en" : "bm";
      if (r.photo) d.photo = savePhoto_(c, d.date, r.photo);
      else delete d.photo;
      upsert_("Weekly", c.key, d);
      return { ok: true, photo: d.photo || "" };
    }
  }
  // ---- coach actions (need a PIN) ----
  const me = coachFor_(r.pin);
  if (!me) return { ok: false, error: "pin" };
  const admin = me.role === "admin";
  const mine = function (c) { return c && (admin || String(c.coach) === me.name); };
  if (a === "list") {
    const clients = table_("Clients").filter(mine);
    const keys = {}; clients.forEach(function (c) { keys[c.key] = 1; });
    const pick = function (row) { return keys[row.key]; };
    const coaches = table_("Coaches").map(function (c) { return admin ? c : { name: c.name, role: c.role, active: c.active }; });
    return { ok: true, me: me, coaches: coaches, clients: clients, daily: table_("Daily").filter(pick), weekly: table_("Weekly").filter(pick), meals: table_("Meals").filter(pick), smart: !!apiKey_() };
  }
  if (a === "addClient") {
    const d = r.data || {};
    if (!admin || !d.coach) d.coach = me.name;
    const key = newKey_();
    appendObj_("Clients", Object.assign({}, d, { key: key, active: "yes", created: new Date() }));
    return { ok: true, key: key };
  }
  if (a === "editClient") {
    const c = findClient_(r.key);
    if (!mine(c)) return { ok: false, error: "nokey" };
    const sh = sheet_("Clients"), head = TABS.Clients;
    const d = r.data || {};
    if (!admin) delete d.coach;
    Object.keys(d).forEach(function (k) {
      const col = head.indexOf(k);
      if (col >= 0 && k !== "key" && k !== "created") sh.getRange(c._row, col + 1).setValue((k === "start" || k === "end") && d[k] ? "'" + String(d[k]).slice(0, 10) : k === "phone" ? (d[k] ? "'" + phone_(d[k]) : "") : clean_(d[k]));
    });
    return { ok: true };
  }
  if (a === "note") {
    if (!mine(findClient_(r.key))) return { ok: false, error: "nokey" };
    upsert_("Weekly", String(r.key).toUpperCase(), { date: r.date, coachNote: r.note });
    return { ok: true };
  }
  // ---- team (admin only) ----
  if (!admin) return { ok: false, error: "admin" };
  if (a === "addCoach") {
    const name = String((r.data || {}).name || "").trim().slice(0, 40);
    if (!name) return { ok: false, error: "name" };
    if (table_("Coaches").some(function (c) { return String(c.name).toLowerCase() === name.toLowerCase(); }) || name.toLowerCase() === ADMIN_NAME.toLowerCase()) return { ok: false, error: "exists" };
    const pin = newPin_();
    appendObj_("Coaches", { name: name, pin: "'" + pin, role: (r.data || {}).role === "admin" ? "admin" : "coach", active: "yes", created: new Date() });
    return { ok: true, pin: pin };
  }
  if (a === "editCoach") {
    const c = table_("Coaches").filter(function (x) { return x.name === r.name; })[0];
    if (!c) return { ok: false, error: "nocoach" };
    const sh = sheet_("Coaches"), d = r.data || {};
    if (d.active) sh.getRange(c._row, 4).setValue(d.active === "no" ? "no" : "yes");
    if (d.role) sh.getRange(c._row, 3).setValue(d.role === "admin" ? "admin" : "coach");
    if (d.newPin) { const pin = newPin_(); sh.getRange(c._row, 2).setValue("'" + pin); return { ok: true, pin: pin }; }
    return { ok: true };
  }
  return { ok: false, error: "unknown action" };
}

function coachFor_(pin) {
  pin = String(pin || "").trim();
  if (!pin) return null;
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get("pinFails") || 0);
  if (fails >= 40) return null;   // too many wrong PINs in 10 minutes: pause (stops guessing)
  if (pin === ADMIN_PIN) return { name: ADMIN_NAME, role: "admin" };
  const c = table_("Coaches").filter(function (x) { return String(x.pin) === pin && String(x.active) !== "no"; })[0];
  if (!c) { cache.put("pinFails", String(fails + 1), 600); return null; }
  return { name: String(c.name), role: c.role === "admin" ? "admin" : "coach" };
}
function phone_(v) {   // Malaysian numbers: 012-345 6789 -> 60123456789
  let p = String(v || "").replace(/\D/g, "").slice(0, 15);
  if (p.charAt(0) === "0") p = "6" + p;
  return p;
}
function newPin_() {
  const used = {}; table_("Coaches").forEach(function (c) { used[String(c.pin)] = 1; });
  let p;
  do { p = String(Math.floor(100000 + Math.random() * 900000)); } while (used[p] || p === ADMIN_PIN);
  return p;
}

// ---------- helpers ----------
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function sheet_(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error("Run setup first");
  return sh;
}
function clean_(v) {
  if (v === null || v === undefined) return "";
  if (typeof v === "number" || typeof v === "boolean") return v;
  return String(v).replace(/^[=+\-@]/, "'$&").slice(0, 5000);   // no formulas from the web
}
function fmtDate_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, "Asia/Kuala_Lumpur", "yyyy-MM-dd");
  return String(v || "");
}
function table_(name) {
  const sh = sheet_(name), head = TABS[name];
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, head.length).getValues().map(function (row, i) {
    const o = { _row: i + 2 };
    head.forEach(function (h, j) {
      let v = row[j];
      if (h === "date" || h === "start" || h === "end") v = fmtDate_(v);
      else if (v instanceof Date) v = v.toISOString();
      o[h] = v;
    });
    return o;
  });
}
function rows_(name, key) { return table_(name).filter(function (r) { return r.key === key; }); }
function findClient_(key) {
  if (!key || String(key).length < 6) return null;
  const k = String(key).toUpperCase().trim();
  return table_("Clients").filter(function (c) { return String(c.key).toUpperCase() === k; })[0] || null;
}
function publicClient_(c) {
  const o = {};
  ["key", "name", "coach", "start", "sex", "age", "height", "goal", "goalWeight", "kcal", "protein", "water", "steps"].forEach(function (k) { o[k] = c[k]; });
  return o;
}
function appendObj_(name, obj) {
  sheet_(name).appendRow(TABS[name].map(function (h) {
    if ((h === "date" || h === "start" || h === "end") && obj[h]) return "'" + String(obj[h]).slice(0, 10);   // keep dates as text
    if (h === "phone") return obj[h] ? "'" + phone_(obj[h]) : "";
    return clean_(obj[h]);
  }));
}
function upsert_(name, key, data) {
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(String(data.date || ""))) throw new Error("bad date");
  const sh = sheet_(name), head = TABS[name];
  const found = table_(name).filter(function (r) { return r.key === key && r.date === data.date; })[0];
  const obj = Object.assign({}, data, { key: key, ts: new Date() });
  if (!found) { appendObj_(name, obj); return; }
  head.forEach(function (h, j) {
    if (h in obj && h !== "key") sh.getRange(found._row, j + 1).setValue(h === "date" ? "'" + obj.date : clean_(obj[h]));
  });
}
function newKey_() {
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const used = {};
  table_("Clients").forEach(function (c) { used[c.key] = 1; });
  let k;
  do { k = ""; for (let i = 0; i < 8; i++) k += abc.charAt(Math.floor(Math.random() * abc.length)); } while (used[k]);
  return k;
}
function photoFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("photoFolder");
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const f = DriveApp.createFolder("WDT Check-in Photos (private)");
  props.setProperty("photoFolder", f.getId());
  return f;
}
function savePhoto_(c, date, dataUrl) {
  const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(String(dataUrl));
  if (!m || m[2].length > 4000000) return "";
  const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), "image/" + m[1], c.name + " " + date + "." + (m[1] === "jpeg" ? "jpg" : m[1]));
  const file = photoFolder_().createFile(blob);
  return file.getUrl();
}

// ================= SMART HELP (Claude API) =================
function apiKey_() { return PropertiesService.getScriptProperties().getProperty("ANTHROPIC_API_KEY") || ""; }

// One Claude call that must answer as JSON matching `schema`. Returns the parsed object, or null on any problem.
function claude_(system, content, schema, maxTokens) {
  const key = apiKey_();
  if (!key) return null;
  const body = {
    model: CLAUDE_MODEL,
    max_tokens: maxTokens || 4000,
    system: system,
    messages: [{ role: "user", content: content }],
    output_config: { effort: "low", format: { type: "json_schema", schema: schema } }
  };
  const headers = { "x-api-key": key, "anthropic-version": "2026-10-21" };
  if (CLAUDE_MODEL.indexOf("haiku") < 0) {   // if a safety check declines, let Anthropic retry on a fallback model
    body.fallbacks = "default";
    headers["anthropic-beta"] = "server-side-fallback-2026-07-01";
  }
  const res = UrlFetchApp.fetch("https://api.anthropic.com/v1/messages", {
    method: "post", contentType: "application/json", headers: headers, payload: JSON.stringify(body), muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) { console.log("Claude error " + res.getResponseCode() + ": " + res.getContentText().slice(0, 500)); return null; }
  const j = JSON.parse(res.getContentText());
  if (j.stop_reason === "refusal" || j.stop_reason === "max_tokens") { console.log("Claude stopped: " + j.stop_reason); return null; }
  const text = (j.content || []).filter(function (b) { return b.type === "text"; }).map(function (b) { return b.text; }).join("");
  try { return JSON.parse(text); } catch (e) { return null; }
}

// Client sends a screenshot of their phone's step counter; we return the number (screenshot is not saved).
function readSteps_(r) {
  const c = findClient_(r.key);
  if (!c || String(c.active) === "no") return { ok: false, error: "nokey" };
  if (!apiKey_()) return { ok: false, error: "off" };
  const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(String(r.photo || ""));
  if (!m || m[2].length > 3000000) return { ok: false, error: "photo" };
  const cache = CacheService.getScriptCache(), ck = "steps-" + c.key;   // max 12 reads per client per 6 hours
  const used = +(cache.get(ck) || 0);
  if (used >= 12) return { ok: false, error: "limit" };
  cache.put(ck, String(used + 1), 21600);
  const out = claude_(
    "You read step counts from phone screenshots (Apple Health, Google Fit, Samsung Health, Huawei Health, Mi Fitness, smartwatch apps and similar). " +
    "Find the total steps for the day the screenshot is about (usually today, the biggest number labelled steps / langkah). " +
    "If there is no clear step count, set found to false and steps to 0. Never guess.",
    [
      { type: "image", source: { type: "base64", media_type: "image/" + m[1], data: m[2] } },
      { type: "text", text: "How many steps does this screenshot show for the day?" }
    ],
    { type: "object", properties: { found: { type: "boolean" }, steps: { type: "integer" } }, required: ["found", "steps"], additionalProperties: false },
    3000
  );
  if (!out) return { ok: false, error: "read" };
  if (!out.found || !(out.steps > 0) || out.steps > 100000) return { ok: false, error: "nosteps" };
  return { ok: true, steps: Math.round(out.steps) };
}

// Runs every 5 minutes (timer made by setup). Writes a reply draft for each new weekly check-in.
// The coach reads it on the coach page, edits if needed and taps Send. Clients never see a draft.
function draftReplies() {
  if (!apiKey_()) return;
  const since = Utilities.formatDate(new Date(Date.now() - 10 * 864e5), "Asia/Kuala_Lumpur", "yyyy-MM-dd");
  const todo = table_("Weekly").filter(function (w) { return w.date >= since && !w.aiDraft && !w.coachNote; }).slice(0, 8);
  if (!todo.length) return;
  const clients = table_("Clients"), daily = table_("Daily"), weekly = table_("Weekly");
  const col = TABS.Weekly.indexOf("aiDraft") + 1, sh = sheet_("Weekly");
  todo.forEach(function (w) {
    const c = clients.filter(function (x) { return x.key === w.key; })[0];
    if (!c) return;
    const draft = replyFor_(c, w, daily.filter(function (d) { return d.key === c.key; }), weekly.filter(function (x) { return x.key === c.key; }));
    sh.getRange(w._row, col).setValue(draft ? clean_(draft) : "-");   // "-" = could not draft, coach writes their own
  });
}

function replyFor_(c, w, daily, weekly) {
  const pick = function (o, keys) { const r = {}; keys.forEach(function (k) { if (o[k] !== "" && o[k] != null) r[k] = o[k]; }); return r; };
  const from = Utilities.formatDate(new Date(new Date(w.date).getTime() - 7 * 864e5), "Asia/Kuala_Lumpur", "yyyy-MM-dd");
  const week = daily.filter(function (d) { return d.date > from && d.date <= w.date; })
    .map(function (d) { return pick(d, ["date", "shakes", "water", "steps", "workout", "sleep", "energy", "hunger", "notes"]); });
  const past = weekly.filter(function (x) { return x.date <= w.date; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).slice(-4)
    .map(function (x) { return pick(x, ["date", "weight", "waist", "hip", "bodyfat", "rating", "wins", "struggles", "nsv"]); });
  const info = {
    firstName: String(c.name).split(" ")[0],
    goal: c.goal, goalWeight: c.goalWeight, startDate: c.start,
    dailyTargets: pick(c, ["kcal", "protein", "water", "steps"]),
    checkInsThisWeek: week.length, minimumPerWeek: 3,
    dailyLogsThisWeek: week, lastWeeklyCheckIns: past
  };
  const bm = w.lang !== "en";
  const system =
    "You draft a short WhatsApp-style reply from a fitness coach to their client, after the client's weekly check-in. " +
    "The coach will read and edit it before sending, and it is sent in the coach's name. Style: " + COACH_STYLE + "\n" +
    "Write 3 to 5 short sentences: (1) one specific thing that went well, with a real number from the data; " +
    "(2) what changed this week in plain words (weight, waist, or habits); (3) one clear thing to focus on next week; (4) a short line of encouragement. " +
    "If they gained, stay kind and calm, point to the habit to fix, no blame. Fewer than 3 daily check-ins: gently ask for at least 3 next week. " +
    "Rules: no emoji, no exclamation marks, no em dashes, no hashtags. Use ~ on estimates. No medical advice, no promises of kg by a date, no spot reduction, no detox, no product or brand names. " +
    "Never invent numbers that are not in the data. Use the client's first name once. Do not sign off with a name.\n" +
    (bm
      ? "Write in natural spoken Malaysian Malay (BM), the way Malaysians text. Call the client \"you\" (never awak, aku, kau, anda). The coach is \"saya\". English gym/food words Malaysians already use are fine (workout, steps, protein, shake). Use \"tapi\" not \"namun\", \"mula\" not \"bermula\". Do not use the pattern \"bukan X, tapi Y\"."
      : "Write in simple, plain English for Malaysian readers. Short words, short sentences.");
  const out = claude_(system, [{ type: "text", text: "Client data (JSON):\n" + JSON.stringify(info) }],
    { type: "object", properties: { reply: { type: "string" } }, required: ["reply"], additionalProperties: false }, 4000);
  return out && out.reply ? String(out.reply).replace(/\s*[\u2014\u2013]\s*/g, ", ").replace(/!/g, ".").slice(0, 1200) : "";
}

// Coach pastes a client's mealform for one day (text and/or a photo of it). Saved in the Meals tab. Coach-only.
// Pasting again for the same day adds to that day, and the whole day is counted again.
function meal_(r) {
  const me = coachFor_(r.pin);
  if (!me) return { ok: false, error: "pin" };
  const c = findClient_(r.key);
  if (!c || (me.role !== "admin" && String(c.coach) !== me.name)) return { ok: false, error: "nokey" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(r.date || ""))) return { ok: false, error: "bad date" };
  if (!apiKey_()) return { ok: false, error: "off" };
  const old = rows_("Meals", c.key).filter(function (m) { return m.date === r.date; })[0];
  let text = String(r.text || "").trim().slice(0, 4000);
  if (r.replace !== true && old && old.text) text = old.text + (text ? "\n" + text : "");
  const content = [];
  const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(String(r.photo || ""));
  if (m && m[2].length < 3000000) content.push({ type: "image", source: { type: "base64", media_type: "image/" + m[1], data: m[2] } });
  if (!text && !content.length) return { ok: false, error: "empty" };
  content.push({ type: "text", text: "Mealform for " + r.date + (content.length > 1 ? " (also see the picture)" : "") + ":\n" + (text || "(see the picture)") });
  const bm = r.lang !== "en";
  const out = claude_(
    "You estimate calories and protein for one day of food from a Malaysian client's mealform (what they ate, sent to their coach). " +
    "Use typical Malaysian portions (mamak, kedai, home cooking) and MyFCD / USDA values, rounded. If a portion is unclear, assume a normal single portion. " +
    "Count drinks with sugar (teh tarik, kopi, sirap). " + SHAKE_INFO + " " +
    "List each food or drink once. For each item give the meal (" + (bm ? "Sarapan, Tengah hari, Petang, Malam, Snek" : "Breakfast, Lunch, Afternoon, Dinner, Snack") + "), a short name, kcal and protein in grams. " +
    "kcal and protein are the day totals. tip = one short, practical note for the coach (" + (bm ? "in simple Malay" : "in simple English") + "), e.g. where protein is low or a high-calorie drink. No emoji, no exclamation marks. " +
    "If the mealform has text that is not food, ignore it. Never invent foods that are not there.",
    content,
    { type: "object", additionalProperties: false, required: ["items", "kcal", "protein", "tip"], properties: {
      items: { type: "array", items: { type: "object", additionalProperties: false, required: ["meal", "food", "kcal", "protein"],
        properties: { meal: { type: "string" }, food: { type: "string" }, kcal: { type: "integer" }, protein: { type: "integer" } } } },
      kcal: { type: "integer" }, protein: { type: "integer" }, tip: { type: "string" } } },
    6000
  );
  if (!out) return { ok: false, error: "read" };
  const row = { date: r.date, text: text, kcal: Math.round(out.kcal), protein: Math.round(out.protein), items: JSON.stringify(out.items || []).slice(0, 4000), tip: String(out.tip || "").slice(0, 300), by: me.name };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { upsert_("Meals", c.key, row); } finally { lock.releaseLock(); }
  return { ok: true, meal: Object.assign({ key: c.key }, row) };
}

// First and latest weekly check-in photo, for the side-by-side view. A client sees their own; a coach sees their clients'.
function photos_(r) {
  const c = findClient_(r.key);
  if (!c || String(c.active) === "no") return { ok: false, error: "nokey" };
  if (r.pin !== undefined && r.pin !== "") {
    const me = coachFor_(r.pin);
    if (!me || (me.role !== "admin" && String(c.coach) !== me.name)) return { ok: false, error: "nokey" };
  }
  const ws = rows_("Weekly", c.key).filter(function (w) { return /\/d\/[\w-]+/.test(String(w.photo || "")); })
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  const pick = function (w) {
    try {
      const id = /\/d\/([\w-]+)/.exec(String(w.photo))[1];
      const b = DriveApp.getFileById(id).getBlob();
      return { date: w.date, weight: w.weight, waist: w.waist, img: "data:" + b.getContentType() + ";base64," + Utilities.base64Encode(b.getBytes()) };
    } catch (e) { return null; }
  };
  if (!ws.length) return { ok: true, first: null, last: null, list: [] };
  // r.a / r.b = the two check-in dates to compare (default: first vs latest)
  const at = function (d) { return ws.filter(function (w) { return String(w.date) === String(d); })[0]; };
  const a = (r.a && at(r.a)) || ws[0], b = (r.b && at(r.b)) || ws[ws.length - 1];
  return { ok: true, list: ws.map(function (w) { return { date: w.date, weight: w.weight, waist: w.waist }; }), first: pick(a), last: a === b ? null : pick(b) };
}
