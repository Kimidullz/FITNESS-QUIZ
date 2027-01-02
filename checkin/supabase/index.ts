// TPFM Weight Loss Leaderboard: the server function on Supabase. Same questions and answers as apps-script.gs, so the phones don't notice the move.
// The database is schema.sql. Ranking maths is board.mjs (exactly checkin/board.js). How it all fits: README.md.
// Secrets come from Supabase itself (Edge Functions > Secrets), never from this file: this repository is public.
import WDTBoard from "./board.mjs";

const env = (k: string) => Deno.env.get(k) || "";
const URL_ = env("SUPABASE_URL"), SECRET = env("SUPABASE_SERVICE_ROLE_KEY") || JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}").default || "";
const HEAD: Record<string, string> = SECRET.startsWith("sb_") ? { apikey: SECRET } : { apikey: SECRET, Authorization: "Bearer " + SECRET };
const REST = env("WDT_REST_URL") || URL_ + "/rest/v1", STORE = URL_ + "/storage/v1/object";
const MODEL = "claude-opus-5-5";
const SHAKE_INFO = "A 'shake' = Herbalife Formula 1, 2 scoops with 250 ml low-fat milk (~210 kcal, ~18 g protein). With water instead of milk: ~90 kcal, ~9 g protein. Protein drink mix (PDM) or protein powder adds ~5 g protein per scoop. Aloe, tea (Teamix) and fibre drinks are ~0-15 kcal.";
const COACH_STYLE = "Warm, short, practical. Like a coach texting on WhatsApp.";

// deno-lint-ignore no-explicit-any
type Any = any;
class Say extends Error {}    // an answer for the phone, not a fault
const NUM: Record<string, string[]> = {
  daily: ["shakes", "water", "steps", "sleep", "energy", "hunger", "weight"],
  weekly: ["weight", "height", "age", "waist", "hip", "chest", "arm", "thigh", "thighL", "thighR", "bodyfat", "muscle", "visceral", "rating"],
  meals: ["kcal", "protein"], clients: ["height", "startWeight"], groups: ["every"], coaches: [],
};
const DATES = ["start", "end"];
// what goes in: "" = nothing, numbers as numbers, text not longer than 5000
function clean(table: string, raw: Any) {
  const o: Any = {};
  Object.keys(raw || {}).forEach((k) => {
    let v = raw[k];
    if (v === "" || v === undefined || v === null) v = null;
    else if (NUM[table].includes(k)) { v = typeof v === "number" ? v : parseFloat(String(v).replace(",", ".")); if (!isFinite(v) || Math.abs(v) > 1e6) v = null; }
    else if (DATES.includes(k)) v = String(v).slice(0, 10);
    else v = String(v).replaceAll("\u0000", "").slice(0, 5000);
    o[k] = v;
  });
  return o;
}
// what a person can really weigh, eat, walk or measure. The phone and the coach page check the same limits first and say which one is wrong
const FAIR: Record<string, [number, number]> = { weight: [25, 300], startWeight: [25, 300], goalWeight: [25, 300], height: [100, 230], age: [10, 110], waist: [10, 250], hip: [10, 250], chest: [10, 250], arm: [10, 250], thigh: [10, 250], thighL: [10, 250], thighR: [10, 250], bodyfat: [1, 80], muscle: [1, 150], visceral: [0, 60], rating: [1, 5],
  shakes: [0, 10], water: [0, 15], steps: [0, 100000], sleep: [0, 24], energy: [1, 5], hunger: [1, 5], kcal: [500, 6000], protein: [10, 400] };
const numb = (v: Any) => typeof v === "number" ? v : parseFloat(String(v).replace(",", "."));
const unfair = (d: Any) => Object.keys(FAIR).filter((k) => d[k] !== "" && d[k] != null && !(numb(d[k]) >= FAIR[k][0] && numb(d[k]) <= FAIR[k][1]));
// what comes out: the phones expect "" for empty, like the Sheet gave
function plain(v: Any): Any {
  if (Array.isArray(v)) return v.map(plain);
  if (v && typeof v === "object") { const o: Any = {}; for (const k in v) o[k] = v[k] === null ? "" : v[k]; return o; }
  return v;
}

async function rpc(name: string, args: Any = {}, raw = false): Promise<Any> {
  let r: Response;
  try { r = await fetch(REST + "/rpc/" + name, { method: "POST", headers: { ...HEAD, "Content-Type": "application/json" }, body: JSON.stringify(args), signal: AbortSignal.timeout(20000) }); } catch { throw new Say("busy"); }
  if (r.ok) return raw ? await r.text() : r.status === 204 ? null : await r.json();
  const e = await r.json().catch(() => ({})), code = String(e.code || r.status);
  // the database is full, restarting or slow: the phone hears "busy" and asks again by itself
  if (/^(PGRST00\d|53\d\d\d|57\d\d\d|08\d\d\d|40\d\d\d|55P03|429|502|503|504)$/.test(code)) { console.log(name + ": busy " + code); throw new Say("busy"); }
  if (/^2200[78]$/.test(code)) throw new Say("bad date");
  if (code === "23503") throw new Say("nokey");   // deleted in the meantime
  throw new Error(name + " " + code + ": " + String(e.message || "").slice(0, 200));
}

const today = () => new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);   // Malaysia
const month = (m: Any) => /^\d{4}-(0[1-9]|1[0-2])(-[1-9])?$/.test(String(m || "")) ? String(m) : undefined;
const isDate = (d: Any) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ""));
const real = (d: Any) => { const t = isDate(d) ? Date.parse(d + "T00:00:00Z") : NaN; return !isNaN(t) && new Date(t).toISOString().slice(0, 10) === d; };   // 31 February is not a day
const day = (d: Any) => { if (!real(d)) throw new Say("bad date"); return String(d); };
const past = (d: Any) => { if (day(d) > today() || d < "2000") throw new Say("bad date"); return String(d); };   // a check-in is never in the future
const smart = () => !!env("ANTHROPIC_API_KEY");
function code(n: number) {   // secure random: a member's code opens their page. 31 letters, none that look alike
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; let k = "";
  while (k.length < n) for (const v of crypto.getRandomValues(new Uint8Array(16))) if (v < 248 && k.length < n) k += abc[v % 31];
  return k;
}
const newPin = () => { let v; do v = crypto.getRandomValues(new Uint32Array(1))[0]; while (v >= 4294800000); return String(100000 + v % 900000); };
function phone(v: Any) { let p = String(v || "").replace(/\D/g, "").replace(/^00/, "").slice(0, 15); if (p[0] === "0") p = "6" + p; else if (/^1\d{8,9}$/.test(p)) p = "60" + p; return p; }   // 012-345 6789, 12-345 6789, +60 12-345 6789 -> 60123456789
async function add(table: string, make: () => [string, Any]) {   // a new random code; taken already = another one
  for (let i = 0; i < 6; i++) { const [id, d] = make(), r = await rpc("wdt_add", { p_table: table, p_id: id, p_data: clean(table, d) }); if (r) return { id, d }; }
  throw new Error("no free code for " + table);
}

// all clients with everything they filled in: { clients, groups, coaches, parts: [text] }. Tables come with the column names only once: { c: [names], r: [[values]] }
async function everyClient(ask: Any) {
  const l = await rpc("wdt_everyone", ask), at = l.clients.c.indexOf("key"), keys = l.clients.r.map((r: Any[]) => r[at]), parts: string[] = [];
  for (let i = 0; i < keys.length; i += 100) parts.push(await rpc("wdt_part", { p_keys: keys.slice(i, i + 100) }, true));
  return { ...l, parts };
}
async function everybody(ask: Any) {   // the same as rows
  const { parts, ...l } = await everyClient(ask), rows = (t: Any) => t.r.map((v: Any[]) => { const o: Any = {}; t.c.forEach((c: string, i: number) => o[c] = v[i]); return o; });
  l.clients = rows(l.clients); ["daily", "weekly", "meals"].forEach((k) => l[k] = []);
  for (const t of parts) { const p = JSON.parse(t); for (const k in p) for (const x of rows(p[k])) l[k].push(x); }
  return l;
}

// ---------- rankings ----------
const boards = async (g: string | null, m?: string) => plainBoards(await rpc("wdt_boards", { p_code: g, p_today: today(), p_month: m ? m.slice(0, 7) : null }));
const plainBoards = (b: Any) => ({ groups: plain(b.groups), clients: plain(b.clients), weekly: b.weekly.map((l: Any[]) => { const o: Any = {}; ROW.forEach((k, i) => o[k] = l[i] === null ? "" : l[i]); return o; }) });
const ROW = ["key", "date", "weight", "height", "waist", "hip", "chest", "arm", "thigh"];
function everyone(b: Any, m?: string) {   // whole month, not the intake: fair when groups have different days
  return WDTBoard.all(b.groups.map((g: Any) => WDTBoard.compute({ group: g, today: today(), month: m, whole: true, clients: b.clients, weekly: b.weekly })));
}
function boardFor(me: Any, m?: string) {   // the ranking one member may see (null = not in a group)
  if (!me.board) return null;
  const b = plainBoards(me.board), v: Any = WDTBoard.view(WDTBoard.compute({ group: b.groups[0], today: today(), month: m, clients: b.clients, weekly: b.weekly }), me.client.key);
  v.many = me.many;
  return v;
}

// all groups together is the big one: worked out once, then the same answer for everybody who asks in the next 5 seconds
const kept = new Map<string, { at: number; all: Promise<Any> }>();
function everyoneKept(m?: string) {
  const k = m || "", had = kept.get(k);
  if (had && Date.now() - had.at < 5000) return had.all;
  const all = boards(null, m).then((b) => everyone(b, m));
  kept.forEach((v, x) => { if (Date.now() - v.at >= 5000) kept.delete(x); }); kept.set(k, { at: Date.now(), all }); all.catch(() => kept.delete(k));
  return all;
}

// ---------- check-ins ----------
// left and right thigh (Kimi, 2 Jan 2027). "thigh" is their average: one number for the ranking, the body and check-ins from before. A phone with the older app sends only "thigh", and the two sides stay as they are
const SIDES = ["thighL", "thighR"];
function thigh(d: Any) {
  const v = SIDES.map((k) => numb(d[k])).filter((n) => isFinite(n));
  if (v.length) d.thigh = Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10;
}
function round(raw: Any) {
  const r = raw || {}, d: Any = {}, ok = (v: Any, lo: number, hi: number) => { const n = parseFloat(v); return n >= lo && n <= hi ? n : ""; };
  const date = past(r.date);
  d.weight = ok(r.weight, 25, 300);
  if (d.weight === "") throw new Say("weight");
  WDTBoard.PARTS.concat(SIDES.filter((k) => k in r)).forEach((k: string) => d[k] = ok(r[k], 10, 250));
  thigh(d);
  return { date, d };
}
async function saveRound(key: string, name: string, group: string, raw: Any, lang: Any) {
  const { date, d } = round(raw);
  await rpc("wdt_save", { p_table: "weekly", p_key: key, p_date: date, p_data: clean("weekly", { ...d, name, group }), p_new: { aiDraft: "-", lang: lang === "en" ? "en" : "bm" } });
}
function startWeight(raw: Any) {
  const r = raw || {}, w = parseFloat(r.weight), m = String(r.month || "");
  return w >= 25 && w <= 300 ? { startWeight: w, startMonth: /^\d{4}-(0[1-9]|1[0-2])$/.test(m) && m <= today().slice(0, 7) ? m : "" } : null;
}
async function client(key: Any) {   // null = no such code, or closed
  if (!key || String(key).length < 6) return null;
  const c = plain(await rpc("wdt_client", { p_key: String(key) }));
  return c && c.active !== "no" ? c : null;
}

async function join(r: Any) {
  const f = await rpc("wdt_group", { p_code: String(r.g || "") });
  if (!f) throw new Say("nogroup");
  const g = f.group;
  if (r.week && !(parseFloat(r.week.weight) >= 25 && parseFloat(r.week.weight) <= 300)) throw new Say("weight");
  if (r.week) round(r.week);   // wrong numbers: say so before making a new member
  if (r.key) {
    const c = await client(r.key);
    if (!c) throw new Say("nokey");
    if (c.group !== g.code) await rpc("wdt_set", { p_table: "clients", p_id: c.key, p_data: { group: g.code } });
    if (r.week) await saveRound(c.key, c.name, g.name, r.week, r.lang);
    return { ok: true, key: c.key };
  }
  const a = await newMember(g, r);
  if (r.week) await saveRound(a.key, a.name, g.name, r.week, r.lang);
  return { ok: true, key: a.key };
}
async function newMember(g: Any, r: Any) {   // by the group link, or put in by a coach
  const d = r.data || {}, name = String(d.name || "").trim().slice(0, 60), ph = phone(d.phone), h = parseFloat(d.height);
  if (name.length < 2) throw new Say("name");
  if (ph.length < 9) throw new Say("phone");
  const rid = /^[a-z0-9]{20,40}$/.test(String(r.rid || "")) ? r.rid : null;
  const row = clean("clients", { name, sex: d.sex === "m" ? "m" : "f", height: h > 100 && h < 230 ? h : "", phone: ph, under: String(d.under || "").trim().slice(0, 40), active: "yes", ...startWeight(d.start0) });
  for (let i = 0; i < 6; i++) {
    const a = await rpc("wdt_join", { p_group: g.code, p_rid: rid, p_key: code(8), p_client: row });
    if (a.error === "again") continue;
    if (a.error) throw new Say(a.error);
    return { key: a.key, name };
  }
  throw new Error("no free code");
}
// a coach puts someone in a group, or fills in weights for a client who finds the app hard (Kimi, 1 Jan 2027). No coach of their own, so they get in with their phone number like everyone else.
async function fill(me: Any, r: Any) {
  const raw = (Array.isArray(r.rounds) ? r.rounds : []).slice(0, 80), rounds = raw.map((x: Any) => { const o = round(x); WDTBoard.PARTS.forEach((k: string) => { if (!(k in x) && !(k === "thigh" && SIDES.some((s) => s in x))) delete o.d[k]; }); return o; });   // all numbers are checked before anything is saved. Measurements that aren't sent stay as they are
  const s0 = (r.data || {}).start0, own = s0 ? startWeight(s0) : null;
  if (s0 && !own) throw new Say("weight");
  let c: Any;
  if (r.key) {
    c = plain(await rpc("wdt_client", { p_key: String(r.key) }));
    if (!mine(me, c)) throw new Say("nokey");
    if (own) await rpc("wdt_set", { p_table: "clients", p_id: c.key, p_data: clean("clients", own) });
  } else {
    const f = await rpc("wdt_group", { p_code: String(r.g || "") });
    if (!f) throw new Say("nogroup");
    c = { ...await newMember(f.group, r), groupName: f.group.name };
  }
  for (const x of rounds) await rpc("wdt_save", { p_table: "weekly", p_key: c.key, p_date: x.date, p_data: clean("weekly", { ...x.d, name: c.name, group: c.groupName || "" }), p_new: { aiDraft: "-", lang: r.lang === "en" ? "en" : "bm" } });
  return { ok: true, key: c.key };
}

// ---------- photos: a private folder per member, only opened by this function ----------
const PHOTO = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;
async function savePhoto(key: string, date: string, data: Any) {
  const m = PHOTO.exec(String(data));
  if (!m || m[2].length > 4000000) return "";
  const path = key + "/" + date + "-" + code(6) + "." + m[1], bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
  const r = await fetch(STORE + "/photos/" + path, { method: "POST", headers: { ...HEAD, "Content-Type": "image/" + m[1] }, body: bytes });
  if (!r.ok) throw new Error("photo " + r.status);
  return path;
}
async function openPhoto(path: string) {
  const r = await fetch(STORE + "/photos/" + path, { headers: HEAD });
  if (!r.ok) return null;
  const b = new Uint8Array(await r.arrayBuffer()); let s = "";
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return "data:image/" + path.split(".").pop() + ";base64," + btoa(s);
}
async function dropPhotos(key: string) {
  const l = await fetch(STORE + "/list/photos", { method: "POST", headers: { ...HEAD, "Content-Type": "application/json" }, body: JSON.stringify({ prefix: key + "/", limit: 1000 }) });
  if (!l.ok) throw new Error("photo list " + l.status);
  const files = (await l.json()).map((f: Any) => key + "/" + f.name);
  if (!files.length) return;
  const d = await fetch(STORE + "/photos", { method: "DELETE", headers: { ...HEAD, "Content-Type": "application/json" }, body: JSON.stringify({ prefixes: files }) });
  if (!d.ok) throw new Error("photo delete " + d.status);
}
async function photos(r: Any) {   // first and latest check-in photo, or the two dates asked for
  const c = await client(r.key);
  if (!c) throw new Say("nokey");
  if (r.pin !== undefined && r.pin !== "") { const me = await rpc("wdt_coach", { p_pin: String(r.pin) }); if (!me || !mine(me, c)) throw new Say("nokey"); }
  const ws = plain(await rpc("wdt_of", { p_table: "weekly", p_key: c.key })).filter((w: Any) => String(w.photo).startsWith(c.key + "/")).sort((a: Any, b: Any) => a.date < b.date ? -1 : 1);
  if (!ws.length) return { ok: true, first: null, last: null, list: [] };
  const at = (d: Any) => ws.find((w: Any) => w.date === String(d)), a = at(r.a) || ws[0], b = at(r.b) || ws[ws.length - 1];
  const pick = async (w: Any) => { const img = await openPhoto(w.photo).catch(() => null); return img && { date: w.date, weight: w.weight, waist: w.waist, img }; };
  const [first, last] = await Promise.all([pick(a), a === b ? null : pick(b)]);
  return { ok: true, list: ws.map((w: Any) => ({ date: w.date, weight: w.weight, waist: w.waist })), first, last };
}

// ---------- coaches ----------
// a client form with something wrong: say what, save nothing
async function checkClient(d: Any, had?: Any) {
  ["start", "end"].forEach((k) => { if (d[k] && !real(d[k])) throw new Say("check " + k); });
  const start = "start" in d ? d.start : had?.start, end = "end" in d ? d.end : had?.end;
  if (("start" in d || "end" in d) && start && end && end < start) throw new Say("check end");
  const odd = unfair(d).find((k) => !had || String(d[k]) !== String(had[k]));
  if (odd) throw new Say("check " + odd);
  if (d.phone && (d.phone.length < 9)) throw new Say("check phone");
  if (had && d.phone && d.phone !== had.phone && await rpc("wdt_taken", { p_table: "clients", p_value: d.phone, p_not: had.key })) throw new Say("dup");   // a new client: wdt_client_new looks, so the same form sent again gets its client back
  if (d.group && d.group !== had?.group && !await rpc("wdt_group", { p_code: String(d.group) })) throw new Say("nogroup");
}
// group members who joined by the group link belong to no single coach: every coach PIN sees them. Personal clients stay with their coach.
const mine = (me: Any, c: Any) => !!c && (me.role === "admin" || c.coach === me.name || (!!c.group && !c.coach));
function groupData(raw: Any) {
  const r = raw || {}, d: Any = {};
  if (r.name != null) d.name = String(r.name).trim().slice(0, 40);
  if (real(r.start)) d.start = r.start;
  if (r.every != null) d.every = Math.max(2, Math.min(15, Math.round(Number(r.every)) || 5));
  if (r.days != null) d.days = WDTBoard.cleanDays(r.days);
  if (r.show != null) d.show = r.show === "pct" ? "pct" : "kg";
  if (r.active != null) d.active = r.active === "no" ? "no" : "yes";
  return d;
}
const PUBLIC = ["key", "name", "coach", "start", "sex", "age", "height", "goal", "goalWeight", "kcal", "protein", "water", "steps", "group", "wipe", "startWeight", "startMonth"];

async function route(r: Any): Promise<Any> {
  const a = r.action;
  if (a === "groupInfo") {
    const f = await rpc("wdt_group", { p_code: String(r.g || "") });
    if (!f) throw new Say("nogroup");
    const g = plain(f.group);
    return { ok: true, group: { code: g.code, name: g.name, every: g.every, days: WDTBoard.cleanDays(g.days), show: g.show }, coaches: [ADMIN, ...f.coaches], season: WDTBoard.season(g, today()) };
  }
  if (a === "join") return await join(r);
  if (a === "enter") { const e = await rpc("wdt_phone", { p_phone: phone(r.phone) }); if (e.error) throw new Say(e.error); return { ok: true, key: e.key }; }   // the phone number instead of the code
  if (a === "photos") return await photos(r);
  // ---- members: need their own secret code ----
  if (a === "me" || a === "board") {
    if (a === "board" && r.all) {
      const c = await client(r.key); if (!c) throw new Say("nokey");
      const all = await everyoneKept(month(r.month)); if (!all.groups.some((g: Any) => g.code === c.group)) throw new Say("nogroup");
      return { ok: true, all: WDTBoard.allView(all, c.key) };
    }
    const m = month(r.month), me = String(r.key || "").length < 6 ? null : await rpc("wdt_me", { p_key: String(r.key), p_today: today(), p_month: m ? m.slice(0, 7) : null, p_all: a === "me" });
    if (!me) throw new Say("nokey");
    if (a === "board") return { ok: true, board: boardFor(me, m) };
    const c = plain(me.client), o: Any = {}; PUBLIC.forEach((k) => o[k] = c[k]);
    return { ok: true, client: o, daily: plain(me.daily), weekly: plain(me.weekly), smart: smart(), board: boardFor(me) };
  }
  if (["daily", "weekly", "wipeAsk", "startWeight", "readSteps"].includes(a)) {
    const c = await client(r.key);
    if (!c) throw new Say("nokey");
    if (a === "readSteps") return await readSteps(c, r);
    if (a === "startWeight") { const s = startWeight(r.data); if (!s) throw new Say("weight"); await rpc("wdt_set", { p_table: "clients", p_id: c.key, p_data: clean("clients", s) }); return { ok: true }; }
    if (a === "wipeAsk") {   // they leave the ranking at once; an admin does the real delete on the coach page
      const on = !!r.on;
      await rpc("wdt_set", { p_table: "clients", p_id: c.key, p_data: { wipe: on ? today() : null } });
      if (on && !c.wipe && await rpc("wdt_hit", { p_kind: "wipe-" + c.key, p_max: 1, p_time: "6 hours" })) await rpc("wdt_event", { p_kind: "wipe", p_text: c.name });
      return { ok: true, wipe: on ? today() : "" };
    }
    if (a === "weekly" && r.round) { await saveRound(c.key, c.name, c.groupName || "", r.data, r.lang); return { ok: true }; }
    const date = past((r.data || {}).date), d = { ...r.data };
    if (a === "weekly" && !(numb(d.weight) >= 25 && numb(d.weight) <= 300)) throw new Say("weight");
    unfair(d).forEach((k) => d[k] = "");
    if (a === "weekly") thigh(d);
    if (a === "daily") { await rpc("wdt_save", { p_table: "daily", p_key: c.key, p_date: date, p_data: clean("daily", d), p_new: {} }); return { ok: true }; }
    delete d.coachNote; delete d.photo;
    d.aiDraft = "";   // a changed check-in gets a fresh reply draft
    d.lang = r.lang === "en" ? "en" : "bm"; d.name = c.name;
    if (r.photo) d.photo = await savePhoto(c.key, date, r.photo);
    await rpc("wdt_save", { p_table: "weekly", p_key: c.key, p_date: date, p_data: clean("weekly", d), p_new: {} });
    return { ok: true, photo: d.photo || "" };
  }
  // ---- the Google copy ----
  if (a === "pair") return { ok: await rpc("wdt_pair", { p_token: String(r.token || "") }) };
  if (a === "import") return await rpc("wdt_import", { p_token: String(r.token || ""), p_tables: Object.fromEntries(Object.entries(r.tables || {}).map(([k, l]) => [k.toLowerCase(), (l as Any[]).map((x) => ({ ...clean(k.toLowerCase(), x), ...(x.created ? { created: x.created } : {}), ...(x.ts ? { ts: x.ts } : {}) }))])), p_admin_name: ADMIN, p_admin_pin: String(r.adminPin || ""), p_live: r.live === true }) || { ok: false, error: "token" };
  if (a === "drafts") { if (await rpc("wdt_copy", { p_token: String(r.token || ""), p_rev: 0, p_seen: 9e15 }) === null) throw new Say("token"); return { ok: true, made: await drafts() }; }
  // ---- coaches: need a PIN ----
  const me = await rpc("wdt_coach", { p_pin: String(r.pin || "") });
  if (!me) throw new Say("pin");
  const admin = me.role === "admin";
  if (a === "meal") return await meal(me, r);
  if (a === "list") {
    const head = { ok: true, me, smart: smart() }, ask = { p_name: me.name, p_admin: admin };
    if (r.packed) { const { parts, ...l } = await everyClient(ask); return JSON.stringify({ ...head, ...l }).slice(0, -1) + ',"parts":[' + parts.join(",") + "]}"; }   // straight through: with many members this is megabytes
    const l = await everybody(ask), o: Any = head;   // a coach page from before 30 Dec 2026
    for (const k in l) o[k] = plain(l[k]);
    return o;
  }
  if (a === "fill") return await fill(me, r);
  if (a === "addClient") {
    const d = { ...r.data, active: "yes", phone: phone((r.data || {}).phone) };
    if (!admin || !d.coach) d.coach = me.name;
    if (!String(d.name || "").trim()) throw new Say("name");
    ["key", "wipe"].forEach((k) => delete d[k]);
    await checkClient(d);
    const rid = /^[a-z0-9]{20,40}$/.test(String(r.rid || "")) ? r.rid : null;
    for (let i = 0; i < 6; i++) {   // the same rid = the same form, sent twice on slow internet: still one client
      const n = await rpc("wdt_client_new", { p_rid: rid, p_key: code(8), p_client: clean("clients", d) });
      if (n.error === "again") continue;
      if (n.error) throw new Say(n.error);
      return { ok: true, key: n.key };
    }
    throw new Error("no free code");
  }
  if (a === "editClient") {
    const c = plain(await rpc("wdt_client", { p_key: String(r.key || "") })), d = { ...r.data };
    const onlyGroup = c && c.group && Object.keys(d).join() === "group";   // any coach may take someone out of a group
    if (!c || (!mine(me, c) && !onlyGroup)) throw new Say("nokey");
    if (!admin) delete d.coach;
    delete d.wipe;
    if ("name" in d && !String(d.name).trim()) delete d.name;
    if ("active" in d) d.active = d.active === "no" ? "no" : "yes";
    if ("phone" in d) d.phone = phone(d.phone);
    await checkClient(d, c);
    await rpc("wdt_set", { p_table: "clients", p_id: c.key, p_data: clean("clients", d) });
    return { ok: true };
  }
  if (a === "note") {
    const c = plain(await rpc("wdt_client", { p_key: String(r.key || "") }));
    if (!mine(me, c)) throw new Say("nokey");
    if (!(await rpc("wdt_of", { p_table: "weekly", p_key: c.key })).some((w: Any) => w.date === r.date)) throw new Say("nocheck");   // a note belongs to a check-in
    await rpc("wdt_save", { p_table: "weekly", p_key: c.key, p_date: day(r.date), p_data: clean("weekly", { coachNote: r.note }), p_new: {} });
    return { ok: true };
  }
  if (a === "addGroup") {
    const d = groupData(r.data);
    if (!d.name) throw new Say("name");
    if (await rpc("wdt_taken", { p_table: "groups", p_value: d.name, p_not: "" })) throw new Say("exists");
    return { ok: true, code: (await add("groups", () => [code(7), { start: today(), every: 5, show: "kg", ...d, coach: me.name, active: "yes" }])).id };
  }
  if (a === "allBoard") { const m = month(r.month); return { ok: true, all: everyone(await boards(null, m), m) }; }
  if (a === "groupBoard") {
    const m = month(r.month), b = await boards(String(r.g || ""), m);
    if (!b.groups.length) throw new Say("nogroup");
    return { ok: true, full: WDTBoard.compute({ group: b.groups[0], today: today(), month: m, clients: b.clients, weekly: b.weekly }) };
  }
  if (a === "editGroup") {
    if (!admin && (r.data || {}).active != null) throw new Say("admin");   // closing a group is only for Kimi (1 Jan 2027)
    const d = groupData(r.data);
    Object.keys(d).forEach((k) => { if (d[k] === "" && k !== "days") delete d[k]; });
    if (d.name && await rpc("wdt_taken", { p_table: "groups", p_value: d.name, p_not: String(r.g || "").toUpperCase() })) throw new Say("exists");
    if (!await rpc("wdt_set", { p_table: "groups", p_id: String(r.g || "").toUpperCase(), p_data: clean("groups", d) })) throw new Say("nogroup");
    return { ok: true };
  }
  // ---- team: admin only ----
  if (!admin) throw new Say("admin");
  if (a === "wipe") {   // photos first, so it can be done again if it stops halfway
    const c = await rpc("wdt_client", { p_key: String(r.key || "") });
    if (!c) throw new Say("nokey");
    const had = (await rpc("wdt_of", { p_table: "weekly", p_key: c.key })).filter((w: Any) => w.photo);
    if (had.length) await dropPhotos(c.key);
    await rpc("wdt_wipe", { p_key: c.key });
    return { ok: true, left: had.filter((w: Any) => !w.photo.startsWith(c.key + "/")).length };   // left = old photos still in Google Drive
  }
  if (a === "addCoach") {
    const name = String((r.data || {}).name || "").trim().slice(0, 40);
    if (!name) throw new Say("name");
    if (await rpc("wdt_taken", { p_table: "coaches", p_value: name, p_not: "" }) || name.toLowerCase() === ADMIN.toLowerCase()) throw new Say("exists");
    return { ok: true, pin: (await add("coaches", () => [name, { pin: newPin(), role: (r.data || {}).role === "admin" ? "admin" : "coach", active: "yes" }])).d.pin };
  }
  if (a === "editCoach") {
    const d = r.data || {}, o: Any = {};
    if (d.active) o.active = d.active === "no" ? "no" : "yes";
    if (d.role) o.role = d.role === "admin" ? "admin" : "coach";
    if (d.newPin) o.pin = newPin();
    if (!await rpc("wdt_set", { p_table: "coaches", p_id: String(r.name || ""), p_data: o })) throw new Say("nocoach");
    return d.newPin ? { ok: true, pin: o.pin } : { ok: true };
  }
  throw new Say("unknown action");
}
const ADMIN = "Kimi";

// ================= SMART HELP (Claude API). Off until the secret ANTHROPIC_API_KEY is set =================
async function claude(system: string, content: Any, schema: Any, max: number) {   // the answer as JSON, or null on any problem
  const res = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", signal: AbortSignal.timeout(100000),
    headers: { "Content-Type": "application/json", "x-api-key": env("ANTHROPIC_API_KEY"), "anthropic-version": "2026-10-21", "anthropic-beta": "server-side-fallback-2026-07-01" },
    body: JSON.stringify({ model: MODEL, max_tokens: max, system, fallbacks: "default", messages: [{ role: "user", content }], output_config: { effort: "low", format: { type: "json_schema", schema } } }) });
  if (!res.ok) { console.log("Claude error " + res.status + ": " + (await res.text()).slice(0, 500)); return null; }
  const j = await res.json();
  if (j.stop_reason === "refusal" || j.stop_reason === "max_tokens") { console.log("Claude stopped: " + j.stop_reason); return null; }
  try { return JSON.parse((j.content || []).filter((b: Any) => b.type === "text").map((b: Any) => b.text).join("")); } catch { return null; }
}
const picture = (m: RegExpExecArray) => ({ type: "image", source: { type: "base64", media_type: "image/" + m[1], data: m[2] } });

async function readSteps(c: Any, r: Any) {   // the number of steps in a phone screenshot. The picture is not kept
  if (!smart()) throw new Say("off");
  const m = PHOTO.exec(String(r.photo || ""));
  if (!m || m[2].length > 3000000) throw new Say("photo");
  if (!await rpc("wdt_hit", { p_kind: "steps-" + c.key, p_max: 12, p_time: "6 hours" })) throw new Say("limit");
  const o = await claude("You read step counts from phone screenshots (Apple Health, Google Fit, Samsung Health, Huawei Health, Mi Fitness, smartwatch apps and similar). " +
    "Find the total steps for the day the screenshot is about (usually today, the biggest number labelled steps / langkah). If there is no clear step count, set found to false and steps to 0. Never guess.",
    [picture(m), { type: "text", text: "How many steps does this screenshot show for the day?" }],
    { type: "object", properties: { found: { type: "boolean" }, steps: { type: "integer" } }, required: ["found", "steps"], additionalProperties: false }, 3000);
  if (!o) throw new Say("read");
  if (!o.found || !(o.steps > 0) || o.steps > 100000) throw new Say("nosteps");
  return { ok: true, steps: Math.round(o.steps) };
}

async function meal(me: Any, r: Any) {   // a coach pastes a mealform: calories and protein for that day. Pasting again adds to the day
  const c = plain(await rpc("wdt_client", { p_key: String(r.key || "") }));
  if (!c || (me.role !== "admin" && c.coach !== me.name)) throw new Say("nokey");
  const date = past(r.date);
  if (!smart()) throw new Say("off");
  const old = (await rpc("wdt_of", { p_table: "meals", p_key: c.key })).find((x: Any) => x.date === date);
  let text = String(r.text || "").trim().slice(0, 4000);
  if (r.replace !== true && old && old.text) text = old.text + (text ? "\n" + text : "");
  const content: Any[] = [], m = PHOTO.exec(String(r.photo || "")), bm = r.lang !== "en";
  if (m && m[2].length < 3000000) content.push(picture(m));
  if (!text && !content.length) throw new Say("empty");
  content.push({ type: "text", text: "Mealform for " + date + (content.length ? " (also see the picture)" : "") + ":\n" + (text || "(see the picture)") });
  const o = await claude("You estimate calories and protein for one day of food from a Malaysian client's mealform (what they ate, sent to their coach). " +
    "Use typical Malaysian portions (mamak, kedai, home cooking) and MyFCD / USDA values, rounded. If a portion is unclear, assume a normal single portion. Count drinks with sugar (teh tarik, kopi, sirap). " + SHAKE_INFO + " " +
    "List each food or drink once. For each item give the meal (" + (bm ? "Sarapan, Tengah hari, Petang, Malam, Snek" : "Breakfast, Lunch, Afternoon, Dinner, Snack") + "), a short name, kcal and protein in grams. " +
    "kcal and protein are the day totals. tip = one short, practical note for the coach (" + (bm ? "in simple Malay" : "in simple English") + "), e.g. where protein is low or a high-calorie drink. No emoji, no exclamation marks. If the mealform has text that is not food, ignore it. Never invent foods that are not there.",
    content, { type: "object", additionalProperties: false, required: ["items", "kcal", "protein", "tip"], properties: {
      items: { type: "array", items: { type: "object", additionalProperties: false, required: ["meal", "food", "kcal", "protein"], properties: { meal: { type: "string" }, food: { type: "string" }, kcal: { type: "integer" }, protein: { type: "integer" } } } },
      kcal: { type: "integer" }, protein: { type: "integer" }, tip: { type: "string" } } }, 6000);
  if (!o) throw new Say("read");
  const row = { text, kcal: Math.round(o.kcal), protein: Math.round(o.protein), items: JSON.stringify(o.items || []).slice(0, 4000), tip: String(o.tip || "").slice(0, 300), by: me.name };
  await rpc("wdt_save", { p_table: "meals", p_key: c.key, p_date: date, p_data: clean("meals", row), p_new: {} });
  return { ok: true, meal: { key: c.key, date, ...row } };
}

// a reply draft for each new weekly check-in of a personal client. The coach reads, edits and sends it; clients never see a draft. Asked for every 5 minutes by the Google script
async function drafts() {
  if (!smart()) return 0;
  const l = await everybody({ p_name: "", p_admin: true }), ago = (d: string, n: number) => new Date(Date.parse(d) - n * 864e5).toISOString().slice(0, 10), since = ago(today(), 10);
  const todo = l.weekly.filter((w: Any) => w.date >= since && !w.aiDraft && !w.coachNote).slice(0, 5);
  const pick = (o: Any, keys: string[]) => Object.fromEntries(keys.filter((k) => o[k] !== "" && o[k] != null).map((k) => [k, o[k]]));
  for (const w of todo) {
    const c = l.clients.find((x: Any) => x.key === w.key), bm = w.lang !== "en", from = ago(w.date, 7);
    const week = l.daily.filter((d: Any) => d.key === c.key && d.date > from && d.date <= w.date).map((d: Any) => pick(d, ["date", "shakes", "water", "steps", "workout", "sleep", "energy", "hunger", "notes"]));
    const past = l.weekly.filter((x: Any) => x.key === c.key && x.date <= w.date).sort((a: Any, b: Any) => a.date < b.date ? -1 : 1).slice(-4).map((x: Any) => pick(x, ["date", "weight", "waist", "hip", "bodyfat", "rating", "wins", "struggles", "nsv"]));
    const info = { firstName: c.name.split(" ")[0], goal: c.goal, goalWeight: c.goalWeight, startDate: c.start, dailyTargets: pick(c, ["kcal", "protein", "water", "steps"]), checkInsThisWeek: week.length, minimumPerWeek: 3, dailyLogsThisWeek: week, lastWeeklyCheckIns: past };
    const o = await claude("You draft a short WhatsApp-style reply from a fitness coach to their client, after the client's weekly check-in. The coach will read and edit it before sending, and it is sent in the coach's name. Style: " + COACH_STYLE + "\n" +
      "Write 3 to 5 short sentences: (1) one specific thing that went well, with a real number from the data; (2) what changed this week in plain words (weight, waist, or habits); (3) one clear thing to focus on next week; (4) a short line of encouragement. " +
      "If they gained, stay kind and calm, point to the habit to fix, no blame. Fewer than 3 daily check-ins: gently ask for at least 3 next week. " +
      "Rules: no emoji, no exclamation marks, no em dashes, no hashtags. Use ~ on estimates. No medical advice, no promises of kg by a date, no spot reduction, no detox, no product or brand names. Never invent numbers that are not in the data. Use the client's first name once. Do not sign off with a name.\n" +
      (bm ? "Write in polite, formal but simple Malaysian Malay (BM). Call the client \"anda\" (never you, awak, aku, kau). The coach is \"saya\". Use full words: \"sudah\", \"tidak\", \"ini\", \"sahaja\", never \"dah\", \"tak\", \"ni\", \"je\". English gym/food words Malaysians already use are fine (workout, steps, protein, shake). Do not use the pattern \"bukan X, tapi Y\"."
        : "Write in simple, plain English for Malaysian readers. Short words, short sentences."),
      [{ type: "text", text: "Client data (JSON):\n" + JSON.stringify(info) }], { type: "object", properties: { reply: { type: "string" } }, required: ["reply"], additionalProperties: false }, 4000).catch(() => null);
    const reply = o && o.reply ? String(o.reply).replace(/\s*[\u2014\u2013]\s*/g, ", ").replace(/!/g, ".").slice(0, 1200) : "-";   // "-" = could not draft, the coach writes their own
    await rpc("wdt_save", { p_table: "weekly", p_key: w.key, p_date: w.date, p_data: { aiDraft: reply }, p_new: {} });
  }
  return todo.length;
}

// ---------- the door ----------
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (o: Any) => new Response(typeof o === "string" ? o : JSON.stringify(o), { headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return out({ ok: true, app: "wdt-checkin" });
  let r: Any;
  try { const t = await req.text(); if (t.length > 6e6) return out({ ok: false, error: "photo" }); r = JSON.parse(t); if (!r || typeof r !== "object") throw 0; } catch { return out({ ok: false, error: "bad request" }); }
  try {
    if (r.action === "pull") { const t = await rpc("wdt_copy", { p_token: String(r.token || ""), p_rev: Number(r.rev) || 0, p_seen: Number(r.seen) || 0 }, true); return out(t === "null" ? { ok: false, error: "token" } : t); }   // straight through: this one is big
    return out(await route(r));
  } catch (e) {
    if (e instanceof Say) return out({ ok: false, error: e.message });
    console.error(String(r.action).slice(0, 20) + ": " + e);
    await rpc("wdt_event", { p_kind: "app", p_text: String(r.action).slice(0, 20) + ": " + String((e as Error).message || e).slice(0, 300) }).catch(() => 0);
    return out({ ok: false, error: r.action === "photos" ? "photo" : "server" });
  }
}
if (!env("WDT_TEST")) Deno.serve(handle);
