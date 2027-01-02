/**
 * TPFM Weight Loss Leaderboard app (used to be called WDT Check-in): backend (Google Sheet + Apps Script). Paste ALL of this once.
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
 * GROUP CHALLENGE: one link for a whole WhatsApp group. Members fill in their own name, weight and measurements
 * (they land in the tabs Clients and Weekly) and see a leaderboard ranked by % lost this intake or month. Coaches make groups on the coach page.
 *
 * BACKUP, WARNINGS, DELETE: every night all tabs are copied to a new file in the Drive folder "WDT Check-in Backup (private)" (last 14 days kept).
 * If the app or the backup fails, the owner of this Sheet gets an email. A member can ask to have their data deleted; an admin deletes it on the coach page.
 *
 * COACH SHEET: a second file, "WDT Check-in Coach", shows coaches the rankings and check-ins of the group members. Anyone with its link can look. Never share this Sheet
 * (this one has everyone's PIN and the members' private codes).
 *
 * Client data stays in this Sheet (tabs Clients, Daily, Weekly, Groups) and photos in a private Drive folder.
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
const NEW_API = "https://ghthlkyoowjmwfcxwqgv.supabase.co/functions/v1/checkin";   // the app's address on Supabase (see supabase/README.md). Until moveNow has run, everything still runs on this Sheet

const TABS = {
  Coaches: ["name", "pin", "role", "active", "created"],
  Clients: ["key", "name", "coach", "start", "sex", "age", "height", "goal", "goalWeight", "kcal", "protein", "water", "steps", "active", "created", "note", "phone", "end", "group", "under", "wipe", "startWeight", "startMonth"],
  Daily: ["ts", "key", "date", "shakes", "breakfast", "lunch", "dinner", "snacks", "water", "steps", "workout", "workoutNote", "sleep", "energy", "hunger", "notes", "weight"],
  Weekly: ["ts", "key", "date", "weight", "height", "age", "waist", "hip", "chest", "arm", "thigh", "bodyfat", "muscle", "visceral", "photo", "wins", "struggles", "rating", "coachNote", "nsv", "lang", "aiDraft", "name", "group", "thighL", "thighR"],
  Meals: ["ts", "key", "date", "text", "kcal", "protein", "items", "tip", "by"],
  Groups: ["code", "name", "coach", "start", "every", "show", "active", "created", "days"]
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
  backupFolder_();
  const timers = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  if (timers.indexOf("draftReplies") < 0) ScriptApp.newTrigger("draftReplies").timeBased().everyMinutes(5).create();
  if (timers.indexOf("dailyBackup") < 0) ScriptApp.newTrigger("dailyBackup").timeBased().everyDays(1).atHour(3).inTimezone("Asia/Kuala_Lumpur").create();
}

// Google answers about 30 requests at the same moment. A whole group opens the app together, so every request has to be short:
// inside one request each tab is read from the Sheet once (TABLES), and nobody waits long in the saving queue. The phone tries again by itself.
let TABLES = null;
const READS = ["me", "board", "groupInfo", "enter", "list", "groupBoard", "allBoard"];
function doGet() { return out_({ ok: true, app: "wdt-checkin" }); }

function doPost(e) {
  if (moved_()) return ContentService.createTextOutput(passOn_(e)).setMimeType(ContentService.MimeType.JSON);   // a phone that still has the old address
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: "bad request" }); }
  if (req.action === "photos") {   // reading 2 photos from Drive can take a few seconds: no lock needed, nothing is written
    try { return out_(photos_(req)); } catch (err) { failed_("photos", err); return out_({ ok: false, error: "photo" }); }
  }
  if (req.action === "meal") {   // coach pastes a mealform: slow AI call first, then a short lock to save
    try { return out_(meal_(req)); } catch (err) { failed_("meal", err); return out_({ ok: false, error: String(err && err.message || err) }); }
  }
  if (req.action === "readSteps") {   // slow AI call: no lock needed, nothing is written
    try { return out_(readSteps_(req)); } catch (err) { failed_("readSteps", err); return out_({ ok: false, error: "read" }); }
  }
  if (READS.indexOf(req.action) >= 0) {   // only reading: no queue, so a whole group can open the app at the same time
    TABLES = {};
    try { return out_(route_(req)); } catch (err) { failed_(req.action, err); return out_({ ok: false, error: crowd_(err) ? "busy" : String(err && err.message || err) }); }
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) { console.log(req.action + ": many people are saving, the phone tries again"); return out_({ ok: false, error: "busy" }); }
  if (moved_()) { lock.releaseLock(); return ContentService.createTextOutput(passOn_(e)).setMimeType(ContentService.MimeType.JSON); }   // moved while this phone stood in line
  try {
    if (req.action === "join" || (req.action === "weekly" && req.round)) TABLES = {};
    const res = out_(route_(req));
    if (req.action !== "daily") PropertiesService.getScriptProperties().setProperty("boardsDay", "");   // leaderboard tabs get redrawn by the 5-minute timer
    SpreadsheetApp.flush();   // only say "saved" when it really is in the Sheet
    return res;
  } catch (err) {
    failed_(req.action, err);
    return out_({ ok: false, error: crowd_(err) ? "busy" : String(err && err.message || err) });
  } finally {
    try { SpreadsheetApp.flush(); } catch (err) { console.log("flush: " + err); } finally { lock.releaseLock(); }   // the next person in line must see this number
  }
}

// Google turned the script away from the Sheet because too many phones are reading it right now. Not a fault: the answer is "busy" and the phone asks again.
function crowd_(err) { return /too many simultaneous|too many times in a short time/i.test(String(err && err.message || err)); }

function route_(r) {
  const a = r.action;
  // ---- group link (needs the group code) ----
  if (a === "groupInfo") {
    const g = findGroup_(r.g);
    if (!g) return { ok: false, error: "nogroup" };
    return { ok: true, group: { code: g.code, name: g.name, every: g.every, days: WDTBoard.cleanDays(g.days), show: g.show }, coaches: coachNames_(), season: WDTBoard.season(g, today_()) };
  }
  if (a === "join") return join_(r);
  if (a === "enter") return enter_(r);
  // ---- client actions (need the client's secret key) ----
  if (["me", "daily", "weekly", "board", "wipeAsk", "startWeight"].indexOf(a) >= 0) {
    const c = findClient_(r.key);
    if (!c || String(c.active) === "no") return { ok: false, error: "nokey" };
    if (a === "me") return { ok: true, client: publicClient_(c), daily: rows_("Daily", c.key), weekly: rows_("Weekly", c.key).map(function (w) { delete w.aiDraft; return w; }), smart: !!apiKey_(), board: boardFor_(c) };
    if (a === "board" && r.all) return c.group && findGroup_(c.group) ? { ok: true, all: WDTBoard.allView(WDTBoard.all(fulls_(month_(r.month), true)), c.key) } : { ok: false, error: "nogroup" };
    if (a === "board") return { ok: true, board: boardFor_(c, r.month) };
    if (a === "startWeight") { const s = startWeight_(r.data); if (!s) return { ok: false, error: "weight" }; ["startWeight", "startMonth"].forEach(function (k) { sheet_("Clients").getRange(c._row, TABS.Clients.indexOf(k) + 1).setValue(s[k]); }); return { ok: true }; }
    if (a === "wipeAsk") return wipeAsk_(c, !!r.on);
    if (a === "daily") { upsert_("Daily", c.key, r.data); return { ok: true }; }
    if (a === "weekly" && r.round) { saveRound_(c, r.data, r.lang); return { ok: true }; }
    if (a === "weekly") {
      const d = Object.assign({}, r.data);
      delete d.coachNote;
      d.aiDraft = "";   // a changed check-in gets a fresh reply draft
      d.lang = r.lang === "en" ? "en" : "bm";
      if (r.photo) d.photo = savePhoto_(c, d.date, r.photo);
      else delete d.photo;
      d.name = c.name; thigh_(d);
      upsert_("Weekly", c.key, d);
      return { ok: true, photo: d.photo || "" };
    }
  }
  // ---- coach actions (need a PIN) ----
  const me = coachFor_(r.pin);
  if (!me) return { ok: false, error: "pin" };
  const admin = me.role === "admin";
  // group members who joined by the group link belong to no single coach: every coach PIN sees them. Personal clients stay with their coach.
  const mine = function (c) { return c && (admin || String(c.coach) === me.name || (!!c.group && !c.coach)); };
  if (a === "list") {
    const clients = table_("Clients").filter(mine);
    const keys = {}; clients.forEach(function (c) { keys[c.key] = 1; });
    const pick = function (row) { return keys[row.key]; };
    const coaches = table_("Coaches").map(function (c) { return admin ? c : { name: c.name, role: c.role, active: c.active }; });
    return { ok: true, me: me, coaches: coaches, clients: clients, groups: groups_(), daily: table_("Daily").filter(pick), weekly: table_("Weekly").filter(pick), meals: table_("Meals").filter(pick), smart: !!apiKey_() };
  }
  if (a === "fill") {   // a coach puts someone in a group, or fills in weights for a client who finds the app hard (Kimi, 1 Jan 2027)
    const l = (Array.isArray(r.rounds) ? r.rounds : []).slice(0, 80), s0 = (r.data || {}).start0;
    if (l.some(function (x) { const w = parseFloat(x.weight); return !(w >= 25 && w <= 300); }) || (s0 && !startWeight_(s0))) return { ok: false, error: "weight" };
    if (l.some(function (x) { return !/^\d{4}-\d{2}-\d{2}$/.test(String(x.date)) || x.date > today_(); })) return { ok: false, error: "bad date" };
    if (r.key && !mine(findClient_(r.key))) return { ok: false, error: "nokey" };
    const j = r.key ? { ok: true, key: r.key } : join_({ g: r.g, data: r.data, rid: r.rid }); if (!j.ok) return j;
    const c = findClient_(j.key); l.forEach(function (x) { saveRound_(c, x, r.lang, true); });
    if (r.key && s0) { const o = startWeight_(s0); Object.keys(o).forEach(function (k) { sheet_("Clients").getRange(c._row, TABS.Clients.indexOf(k) + 1).setValue(o[k]); }); changed_("Clients"); }
    return { ok: true, key: c.key };
  }
  if (a === "addClient") {
    const d = r.data || {};
    if (!admin || !d.coach) d.coach = me.name;
    const key = newKey_();
    appendObj_("Clients", Object.assign({}, d, { key: key, active: "yes", created: new Date() }));
    return { ok: true, key: key };
  }
  if (a === "editClient") {
    const c = findClient_(r.key), d = r.data || {};
    const onlyGroup = c && c.group && Object.keys(d).join() === "group";   // any coach may take someone out of a group
    if (!mine(c) && !onlyGroup) return { ok: false, error: "nokey" };
    const sh = sheet_("Clients"), head = TABS.Clients;
    if (!admin) delete d.coach;
    Object.keys(d).forEach(function (k) {
      const col = head.indexOf(k);
      if (col >= 0 && ["key", "created", "wipe"].indexOf(k) < 0) sh.getRange(c._row, col + 1).setValue((k === "start" || k === "end") && d[k] ? "'" + String(d[k]).slice(0, 10) : k === "phone" ? (d[k] ? "'" + phone_(d[k]) : "") : clean_(d[k]));
    });
    return { ok: true };
  }
  if (a === "note") {
    if (!mine(findClient_(r.key))) return { ok: false, error: "nokey" };
    upsert_("Weekly", String(r.key).toUpperCase(), { date: r.date, coachNote: r.note });
    return { ok: true };
  }
  // ---- group challenge ----
  if (a === "addGroup") {
    const d = groupData_(r.data);
    if (!d.name) return { ok: false, error: "name" };
    const used = {}; groups_().forEach(function (g) { used[g.code] = 1; });
    let code; do { code = randCode_(7); } while (used[code]);
    appendObj_("Groups", Object.assign({ start: today_(), every: 5, show: "kg" }, d, { coach: me.name, code: code, active: "yes", created: new Date() }));
    return { ok: true, code: code };
  }
  if (a === "allBoard") return { ok: true, all: WDTBoard.all(fulls_(month_(r.month), true)) };
  if (a === "editGroup" || a === "groupBoard") {
    const g = groups_().filter(function (x) { return x.code === String(r.g || "").toUpperCase(); })[0];
    if (!g) return { ok: false, error: "nogroup" };
    if (a === "groupBoard") return { ok: true, full: WDTBoard.compute({ group: g, today: today_(), month: month_(r.month), clients: table_("Clients"), weekly: table_("Weekly") }) };
    if (!admin && (r.data || {}).active != null) return { ok: false, error: "admin" };   // closing a group is only for Kimi (1 Jan 2027)
    const d = groupData_(r.data), sh = sheet_("Groups");
    if (d.name && d.name !== g.name) { const tab = SpreadsheetApp.getActive().getSheetByName(tabName_(g.name)), clash = SpreadsheetApp.getActive().getSheetByName(tabName_(d.name)); if (tab && !clash) tab.setName(tabName_(d.name)); }
    Object.keys(d).forEach(function (k) { if (d[k] !== "" || k === "days") sh.getRange(g._row, TABS.Groups.indexOf(k) + 1).setValue(d[k] && (k === "start" || k === "days") ? "'" + d[k] : clean_(d[k])); });
    return { ok: true };
  }
  // ---- team (admin only) ----
  if (!admin) return { ok: false, error: "admin" };
  if (a === "wipe") {
    const c = findClient_(r.key);
    return c ? wipe_(c) : { ok: false, error: "nokey" };
  }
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
  let p = String(v || "").replace(/\D/g, "").replace(/^00/, "").slice(0, 15);
  if (p.charAt(0) === "0") p = "6" + p; else if (/^1\d{8,9}$/.test(p)) p = "60" + p;
  return p;
}
function newPin_() {
  const used = {}; table_("Coaches").forEach(function (c) { used[String(c.pin)] = 1; });
  let p;
  do { p = String(100000 + parseInt(Utilities.getUuid().slice(0, 8), 16) % 900000); } while (used[p] || p === ADMIN_PIN);
  return p;
}

// ================= GROUP CHALLENGE =================
function today_() { return Utilities.formatDate(new Date(), "Asia/Kuala_Lumpur", "yyyy-MM-dd"); }
function month_(m) { return /^\d{4}-(0[1-9]|1[0-2])(-[1-9])?$/.test(String(m || "")) ? String(m) : undefined; }   // "2027-01", or "2027-01-2" for intake 2
function groups_() { return SpreadsheetApp.getActive().getSheetByName("Groups") ? table_("Groups") : []; }
function findGroup_(code) {
  const k = String(code || "").toUpperCase().trim();
  return k.length < 6 ? null : groups_().filter(function (g) { return g.code === k && String(g.active) !== "no"; })[0] || null;
}
function groupData_(raw) {
  const r = raw || {}, d = {};
  if (r.name != null) d.name = String(r.name).trim().slice(0, 40);
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(r.start || ""))) d.start = r.start;
  if (r.every != null) d.every = Math.max(2, Math.min(15, Math.round(Number(r.every)) || 5));
  if (r.days != null) d.days = WDTBoard.cleanDays(r.days);
  if (r.show != null) d.show = r.show === "pct" ? "pct" : "kg";
  if (r.active != null) d.active = r.active === "no" ? "no" : "yes";
  return d;
}
// the leaderboard one member may see (null = not in a group)
function boardFor_(c, month) {
  const g = c.group ? findGroup_(c.group) : null;
  if (!g) return null;
  const v = WDTBoard.view(WDTBoard.compute({ group: g, today: today_(), month: month_(month), clients: table_("Clients"), weekly: table_("Weekly") }), c.key);
  v.many = groups_().filter(function (x) { return String(x.active) !== "no"; }).length > 1;   // more than one group: show the "all groups" ranking too
  return v;
}
// left and right thigh (Kimi, 2 Jan 2027). "thigh" is their average: one number for the ranking, the body and check-ins from before
const SIDES = ["thighL", "thighR"];
function thigh_(d) {
  const v = SIDES.map(function (k) { return parseFloat(d[k]); }).filter(function (n) { return isFinite(n); });
  if (v.length) d.thigh = Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length * 10) / 10;
}
// a challenge check-in goes into the Weekly tab, so the graphs and body shape use it too
function saveRound_(c, raw, lang, some) {
  const key = c.key, g = groups_().filter(function (x) { return x.code === c.group; })[0];
  const d = { date: String((raw || {}).date || "") }, ok = function (v, lo, hi) { const n = parseFloat(v); return n >= lo && n <= hi ? n : ""; };
  if (d.date > today_()) throw new Error("bad date");
  d.weight = ok(raw.weight, 25, 300);
  if (d.weight === "") throw new Error("weight");
  const two = SIDES.some(function (k) { return k in raw; });
  WDTBoard.PARTS.concat(SIDES.filter(function (k) { return k in raw; })).forEach(function (k) { if (!some || k in raw || (k === "thigh" && two)) d[k] = ok(raw[k], 10, 250); });
  thigh_(d);   // some = measurements that aren't sent stay as they are
  if (!rows_("Weekly", key).some(function (w) { return w.date === d.date; })) { d.aiDraft = "-"; d.lang = lang === "en" ? "en" : "bm"; }   // "-" = no reply draft needed
  d.name = c.name; d.group = g ? g.name : "";   // so the Weekly tab is easy to read
  upsert_("Weekly", key, d);
}
// a member's weight from the day they started the program, and that month (Kimi, 25 Dec: some have been here for years). The month is text, or Sheets makes it a date.
function startWeight_(raw) {
  const r = raw || {}, w = parseFloat(r.weight), m = String(r.month || "");
  return w >= 25 && w <= 300 ? { startWeight: w, startMonth: /^\d{4}-(0[1-9]|1[0-2])$/.test(m) && m <= today_().slice(0, 7) ? "'" + m : "" } : null;
}
// someone fills in the group form: new person = new row in Clients; someone who already has the app keeps their own code
// names for "Coach you siapa?" on the join form: Kimi + the active team, without the shared login ("Semua coach")
function coachNames_() {
  return [ADMIN_NAME].concat(table_("Coaches").filter(function (c) { return c.name && String(c.active) !== "no" && !/^(semua|all)\b/i.test(c.name); }).map(function (c) { return String(c.name); }));
}
function join_(r) {
  const g = findGroup_(r.g);
  if (!g) return { ok: false, error: "nogroup" };
  if (r.week && !(parseFloat(r.week.weight) >= 25 && parseFloat(r.week.weight) <= 300)) return { ok: false, error: "weight" };
  let key;
  if (r.key) {
    const c = findClient_(r.key);
    if (!c || String(c.active) === "no") return { ok: false, error: "nokey" };
    key = c.key;
    if (c.group !== g.code) { sheet_("Clients").getRange(c._row, TABS.Clients.indexOf("group") + 1).setValue(g.code); changed_("Clients"); }
  } else {
    const cache = CacheService.getScriptCache(), n = Number(cache.get("joins") || 0), rid = /^[a-z0-9]{20,40}$/.test(String(r.rid || "")) ? "join-" + r.rid : "";
    key = rid && cache.get(rid);
    if (key && findClient_(key)) {   // the same phone asks again because our first answer never reached it: same person, same code, no second row
      if (r.week) saveRound_(findClient_(key), r.week, r.lang);
      return { ok: true, key: key };
    }
    if (n >= 300) return { ok: false, error: "busy" };   // stops someone from flooding the Sheet. 4 groups of 50 can join on one Zoom
    const d = r.data || {}, name = String(d.name || "").trim().slice(0, 60), phone = phone_(d.phone), all = table_("Clients");
    if (name.length < 2) return { ok: false, error: "name" };
    if (phone.length < 9) return { ok: false, error: "phone" };
    if (all.some(function (c) { return c.phone && phone_(c.phone) === phone; })) return { ok: false, error: "dup" };   // they open their app with enter_
    if (all.filter(function (c) { return c.group === g.code; }).length >= 150) return { ok: false, error: "full" };
    cache.put("joins", String(n + 1), 600);
    key = newKey_();
    const h = parseFloat(d.height);
    appendObj_("Clients", Object.assign({ key: key, name: name, coach: "", sex: d.sex === "m" ? "m" : "f", height: h > 100 && h < 230 ? h : "", phone: phone, group: g.code, under: String(d.under || "").trim().slice(0, 40), active: "yes", created: new Date() }, startWeight_(d.start0)));
    if (rid) cache.put(rid, key, 3600);
  }
  if (r.week) saveRound_(findClient_(key), r.week, r.lang);
  return { ok: true, key: key };
}

// a group member opens their app on another phone with the phone number they joined with (Kimi, 1 Jan 2027).
// Someone with a coach of their own or body photos needs the code: a phone number is no secret.
function enter_(r) {
  const cache = CacheService.getScriptCache(), n = Number(cache.get("phoneFails") || 0), p = phone_(r.phone);
  if (n >= 100) return { ok: false, error: "limit" };   // too many wrong numbers: pause, stops trying out numbers
  const c = p.length < 9 ? null : table_("Clients").filter(function (x) { return x.phone && phone_(x.phone) === p && String(x.active) !== "no"; })[0];
  if (!c) { cache.put("phoneFails", String(n + 1), 600); return { ok: false, error: "nophone" }; }
  return c.coach || rows_("Weekly", c.key).some(function (w) { return w.photo; }) ? { ok: false, error: "own" } : { ok: true, key: c.key };
}

// ---------- leaderboard tabs in this Sheet: one per group + "Semua Group" (everyone together). Drawn by the timer, don't type in them ----------
const ALL_TAB = "Semua Group";
function tabName_(name) { return TABS[name] || name === ALL_TAB ? name + " (group)" : name; }
function fulls_(period, whole) {   // whole = count the month, not the intake: fair when groups have different days
  const clients = table_("Clients"), weekly = table_("Weekly");
  return groups_().filter(function (g) { return String(g.active) !== "no"; }).map(function (g) { return WDTBoard.compute({ group: g, today: today_(), month: typeof period === "function" ? period(g) : period, whole: whole, clients: clients, weekly: weekly }); });
}
// the Sheet for coaches: made once, redrawn together with the tabs here. Anyone with the link can look, nobody else can edit (Kimi, 24 Dec).
function coachBookId_() {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty("coachBook");
  if (id) { try { if (!DriveApp.getFileById(id).isTrashed()) return id; } catch (e) {} }
  const b = SpreadsheetApp.create("WDT Check-in Coach");
  b.setSpreadsheetTimeZone(SpreadsheetApp.getActive().getSpreadsheetTimeZone());
  props.setProperty("coachBook", b.getId());
  DriveApp.getFileById(b.getId()).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return b.getId();
}
// WhatsApp numbers show only if the coach Sheet is shared with named people only. Open to anyone with the link = no numbers.
function coachPhones_() {
  try { return DriveApp.getFileById(coachBookId_()).getSharingAccess() === DriveApp.Access.PRIVATE ? "yes" : "no"; } catch (e) { return "no"; }
}
function refreshBoards_() {
  const props = PropertiesService.getScriptProperties(), day = today_(), phones = coachPhones_();
  if (props.getProperty("coachPhones") !== phones) { props.setProperty("coachPhones", phones); props.setProperty("boardsDay", ""); }   // the sharing changed: redraw now
  if (props.getProperty("boardsDay") === day) return;   // nothing new since last time
  props.setProperty("boardsDay", day);
  const ss = SpreadsheetApp.getActive(), prev = WDTBoard.monthBefore(day.slice(0, 7)), now = fulls_();
  if (!now.length) return;
  const old = fulls_(function (g) { return WDTBoard.season(g, day).before; }), wide = 15, blank = function (l) { while (l.length < wide) l.push(""); return l; };
  const HEAD = ["No", "Nama", "Turun berat %", "Berat mula (kg)", "Berat sekarang (kg)", "Beza (kg)", "Turun ukuran %", "Beza 5 ukuran (cm)", "Check-in", "Isi terakhir", "WhatsApp", "Group", "Coach", "Berat asal program (kg)", "Jumlah turun naik (kg)"];
  const label = function (s) { return (s.part ? "Season " + s.part + ", " : "") + "bulan " + s.month; };
  const block = function (title, members, boards) {
    const pos = {}; boards.w.forEach(function (x) { pos[x.key] = x.pos; });
    const l = members.slice().sort(function (a, b) { return (pos[a.key] || 9999) - (pos[b.key] || 9999) || (b.w ? b.w.pct : -999) - (a.w ? a.w.pct : -999); });
    return [blank([title]), HEAD.slice()].concat(l.map(function (m) {
      return [pos[m.key] || "", clean_(m.name), m.w ? m.w.pct / 100 : "", m.w ? m.w.from : m.last ? m.last.weight : "", m.w ? m.w.to : "", m.w ? m.w.diff : "", m.s ? m.s.pct / 100 : "", m.s ? m.s.diff : "", m.count + " / " + m.done.length, m.last ? "Day " + m.last.day : "", m.phone ? "'" + m.phone : "", clean_(m.group || ""), clean_(m.under || ""), m.t ? m.t.from : "", m.t ? m.t.diff : ""];
    }), [blank([""])]);
  };
  const drawn = [];
  const draw = function (name, rows, index, book) {
    if (!book) drawn.push([name, rows, index]);
    const at = book || ss, sh = at.getSheetByName(name) || at.insertSheet(name, index);
    sh.clear();
    sh.getRange(1, 1, rows.length, wide).setValues(rows);
    sh.getRange(1, 3, rows.length, 1).setNumberFormat("0.0%"); sh.getRange(1, 7, rows.length, 1).setNumberFormat("0.0%");
    rows.forEach(function (r, i) { if (r[0] === "No" || (r[0] && r[1] === "")) sh.getRange(i + 1, 1, 1, wide).setFontWeight("bold"); });
    if (book) { sh.setColumnWidth(1, 45); sh.setColumnWidth(2, 170); }
  };
  const note = "Keluar sendiri, update dalam 5 minit. Jangan taip kat sini.";
  const A = WDTBoard.all(fulls_(undefined, true)), B = WDTBoard.all(fulls_(prev, true));
  const sum = [blank(["Purata setiap group, bulan " + day.slice(0, 7)]), blank(["", "Group", "Turun berat %", "Turun ukuran %", "Ahli"])].concat(A.groups.map(function (g, i) { return blank([i + 1, clean_(g.name), g.avgW == null ? "" : g.avgW / 100, g.avgS == null ? "" : String(g.avgS) + "%", g.total]); }), [blank([""])]);
  draw(ALL_TAB, [blank([note])].concat(sum, block("Semua group, bulan " + day.slice(0, 7), A.members, A.boards), block("Bulan lepas, " + prev, B.members, B.boards)), 0);
  now.forEach(function (f, i) { draw(tabName_(f.group.name), [blank([note])].concat(block(f.group.name + ", " + label(f.season), f.members, f.boards), block("Sebelum ni, " + label(old[i].season), old[i].members, old[i].boards)), i + 1); });
  try {
    const book = SpreadsheetApp.openById(coachBookId_()), tel = HEAD.indexOf("WhatsApp"), keep = {};
    drawn.forEach(function (d) { keep[d[0]] = 1; draw(d[0], phones === "yes" ? d[1] : d[1].map(function (r) { const x = r.slice(); x[tel] = ""; return x; }), d[2], book); });
    keep[LOG_TAB] = 1; drawLog_(book, now, drawn.length);
    book.getSheets().forEach(function (sh) { if (!keep[sh.getName()]) book.deleteSheet(sh); });   // the empty first tab, and groups that were renamed or closed
  } catch (e) { props.setProperty("boardsDay", ""); throw new Error("coach Sheet: " + (e && e.message || e)); }
}
// every check-in of the group members, newest first
const LOG_TAB = "Semua check-in";
function drawLog_(book, now, index) {
  const who = {}, cols = ["weight"].concat(WDTBoard.PARTS, SIDES);
  now.forEach(function (f) { f.members.forEach(function (m) { who[m.key] = { m: m, g: f.group }; }); });
  const rows = table_("Weekly").filter(function (w) { return who[w.key]; }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }).slice(0, 3000).map(function (w) {
    const x = who[w.key];
    return ["'" + w.date, "Day " + WDTBoard.dayOf(w.date, x.g), clean_(x.m.name), clean_(x.g.name), clean_(x.m.under || "")].concat(cols.map(function (k) { return w[k]; }));
  });
  const all = [["Tarikh", "Day", "Nama", "Group", "Coach", "Berat (kg)", "Pinggang", "Pinggul", "Dada", "Lengan", "Peha (purata)", "Peha kiri", "Peha kanan"]].concat(rows), sh = book.getSheetByName(LOG_TAB) || book.insertSheet(LOG_TAB, index);
  sh.clear();
  sh.getRange(1, 1, all.length, all[0].length).setValues(all);
  sh.getRange(1, 1, 1, all[0].length).setFontWeight("bold");
  sh.setFrozenRows(1); sh.setColumnWidth(3, 170); sh.setColumnWidth(4, 150);
}

// >>> board.js (exactly the same code as checkin/board.js)
/* TPFM group challenge: rounds + ranking. Used by the app AND pasted as-is inside apps-script.gs (keep both the same).
   A group has its own weigh-in days with 1 or more intakes a month (Kimi, 25 Dec), or checks in on Day 1, 5, 10, 15, 20, 25 and 30. Every month it starts again.
   Ranking = % lost from the first Day of the intake (or month) to the member's latest check-in, so big and small bodies compete fairly.
   The first Day and the last Day are a must (Kimi, 1 Jan 2027): without the first one nobody is ranked, and once the last Day is here only those who filled it in stay. */
var WDTBoard = (function () {
  var PARTS = ["waist", "hip", "chest", "arm", "thigh"];
  function p2(n) { return (n < 10 ? "0" : "") + n; }
  function utc(s) { var p = String(s).slice(0, 10).split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function iso(ms) { var d = new Date(ms); return d.getUTCFullYear() + "-" + p2(d.getUTCMonth() + 1) + "-" + p2(d.getUTCDate()); }
  function add(s, n) { return iso(utc(s) + n * 864e5); }
  function gap(a, b) { return Math.round((utc(b) - utc(a)) / 864e5); }
  function num(v) { if (v === "" || v === null || v === undefined) return null; var n = parseFloat(v); return isNaN(n) ? null : n; }
  function r1(v) { return Math.round(v * 10) / 10; }

  // group.days = "3,7,11,15|18,22,26,30": the weigh-in days of each intake. Anything that can't work gives null, and the group uses `every` instead.
  function plan(days) {
    var last = 0, l = String(days || "").split("|").map(function (p) {
      return p.split(",").map(function (x) { return parseInt(x, 10); }).filter(function (d, i, a) { return d >= 1 && d <= 31 && a.indexOf(d) === i; }).sort(function (a, b) { return a - b; });
    }).filter(function (p) { return p.length; });
    var ok = l.length > 0 && l.every(function (p) { var fine = p.length > 1 && p[0] > last; last = p[p.length - 1]; return fine; });
    return ok ? l : null;
  }
  // one number only, "3": Day 1 falls on the 3rd, so Day 1, 5, 10... are the 3rd, 7th, 12th... (Kimi, 31 Dec: GenZ)
  function first(days) { var m = /^\s*(\d+)\s*$/.exec(days === null || days === undefined ? "" : days); return m && +m[1] >= 1 && +m[1] <= 20 ? +m[1] : 1; }
  function cleanDays(days) { var p = plan(days), f = first(days); return p ? p.map(function (x) { return x.join(","); }).join("|") : f > 1 ? String(f) : ""; }
  // the check-in days of one month: [{ day, at, part }]. day = the Day number people see, at = the day of the month, part = intake 1, 2... or 0. A day the month doesn't have (31 in April) moves to its last day.
  function marks(g, month) {
    var n = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate(), p = plan(g.days), f = first(g.days) - 1, l = [];
    if (p) p.forEach(function (ds, i) { ds.forEach(function (d) { d = Math.min(d, n); if (!l.length || l[l.length - 1].day < d) l.push({ day: d, at: d, part: i + 1 }); }); });
    else for (var e = Math.max(2, Math.min(15, num(g.every) || 5)), d = 1; d + f <= n; d = d < e ? e : d + e) l.push({ day: d, at: d + f, part: 0 });
    return l;
  }
  // which check-in day a date belongs to: every 5 -> 1, 5, 10, 15, 20, 25, 30. g = the group
  function dayOf(date, g) {
    var d = +String(date).slice(8, 10), l = marks(g, String(date)).filter(function (x, i) { return !i || x.at <= d; });
    return l[l.length - 1].day;
  }
  function monthBefore(m) { return iso(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1, 0)).slice(0, 7); }
  // the check-in rounds of one period: "2027-01" = that whole month, "2027-01-2" = its intake 2. Default: the one running at `today`.
  function season(group, today, period) {
    var gs = String(group.start || today).slice(0, 10), now = gs > today ? gs : today, p = plan(group.days);
    var m = (period || now).slice(0, 7), head = m + "-", end = iso(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)), part = p && period ? +period.slice(8) : 0;
    var l = marks(group, m).map(function (x, i, a) { return { from: head + p2(x.at), to: a[i + 1] ? head + p2(a[i + 1].at - 1) : end, day: x.day, part: x.part }; });
    if (p && (!period || part > p.length)) { part = 1; l.forEach(function (x) { if (x.from <= now) part = x.part; }); }
    var after = l.filter(function (x) { return x.part > part; })[0];
    if (part) l = l.filter(function (x) { return x.part === part; });
    var open = l.length ? l[0].from : end, start = gs > open ? gs : open;
    if (l.length) end = l[l.length - 1].to;
    // key = this period, before = the one before it, prev = was the group running then, prevM = and last month, next = first day of the next intake this month
    var out = { month: m, part: part, key: part ? m + "-" + part : m, before: part > 1 ? m + "-" + (part - 1) : monthBefore(m) + (part ? "-" + p.length : ""), start: start, end: end, rounds: [], cur: -1,
      prev: gs < (part > 1 ? open : head + "01"), prevM: gs < head + "01", next: part && after ? after.day : 0 };
    if (start > end) return out;
    l.forEach(function (x) { if (x.to >= start) out.rounds.push({ from: x.from > start ? x.from : start, to: x.to, day: x.day }); });   // a check-in is open until the next one starts
    out.rounds.forEach(function (r, i) { if (today >= r.from) out.cur = i; });
    out.over = today > end;
    return out;
  }
  // every season or month a group has had so far, newest first: ["2027-03-1", "2027-02-2", ...]. whole = months only, for all groups together
  function periods(group, today, whole) {
    var s = season(group, today, whole ? season(group, today).month : undefined), l = [s.key], go = function () { return whole ? s.prevM : s.prev; };
    if (whole) l = [s.month];
    while (group.start && go() && l.length < 120) { var k = whole ? monthBefore(s.month) : s.before; s = season(group, today, k); l.push(k); }
    return l;
  }
  // the Days someone still has to fill in to be ranked: the first one, and the last one once it's here. dates = their own check-ins
  function missed(se, dates) {
    var r = se.rounds, z = r.length - 1, l = [], has = function (x) { return dates.some(function (d) { return d >= x.from && d <= x.to; }); };
    if (se.cur >= 0 && !has(r[0])) l.push(r[0].day);
    if (z > 0 && se.cur >= z && !has(r[z])) l.push(r[z].day);
    return l;
  }
  // the whole program: the weight a member started with (their own answer, else their first check-in) against their latest one. Never starts again.
  function total(c, weekly) {
    var l = weekly.filter(function (w) { return num(w.weight) > 0; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }), z = l[l.length - 1], own = num(c.startWeight) > 0;
    if (!z || (!own && l.length < 2)) return null;
    var from = own ? num(c.startWeight) : num(l[0].weight), to = num(z.weight);
    return { own: own, from: from, since: own ? String(c.startMonth || "") : l[0].date, to: to, date: z.date, diff: r1(to - from), pct: (from - to) / from * 100 };
  }

  // every member with their numbers. For coaches and the server only: this has real names and kg.
  function compute(o) {
    var g = o.group, se = season(g, o.today, o.month || (o.whole && plan(g.days) ? String(o.today).slice(0, 7) : undefined));   // whole = the month, not the intake (all groups together)
    var members = o.clients.filter(function (c) { return String(c.group || "") === String(g.code) && String(c.active) !== "no" && !c.wipe; });   // wipe = asked us to delete their data: out of the ranking at once
    var rows = {}, ever = {};
    o.weekly.forEach(function (w) { (ever[w.key] = ever[w.key] || []).push(w); if (w.date >= se.start && w.date <= se.end) (rows[w.key] = rows[w.key] || []).push(w); });
    var inRound = function (d) { for (var i = se.rounds.length - 1; i >= 0; i--) if (d >= se.rounds[i].from) return i; return -1; };
    var list = members.map(function (c, i) {
      var ws = (rows[c.key] || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
      var wt = ws.filter(function (w) { return num(w.weight) > 0; });
      var sz = ws.filter(function (w) { return PARTS.every(function (k) { return num(w[k]) > 0; }); });
      var done = se.rounds.map(function () { return false; });
      wt.forEach(function (w) { var r = inRound(w.date); if (r >= 0) done[r] = true; });
      var m = { key: c.key, name: c.name, coach: c.coach, under: c.under || c.coach || "", phone: c.phone, group: g.name, no: i + 1, done: done, count: done.filter(Boolean).length, w: null, s: null, t: total(c, ever[c.key] || []), why: "", fast: false };
      var span = function (l) { return l.length > 1 && inRound(l[0].date) !== inRound(l[l.length - 1].date); };
      if (span(wt)) {
        var a = num(wt[0].weight), b = num(wt[wt.length - 1].weight), days = gap(wt[0].date, wt[wt.length - 1].date);
        m.w = { from: a, to: b, diff: r1(b - a), pct: (a - b) / a * 100 };
        m.fast = m.w.pct / (days / 7) > 2 && m.w.pct > 1.5;   // more than ~2% a week: the coach should look at it
      }
      if (span(sz)) {
        var sum = function (w) { return PARTS.reduce(function (t, k) { return t + num(w[k]); }, 0); };
        var x = sum(sz[0]), z = sum(sz[sz.length - 1]);
        m.s = { from: r1(x), to: r1(z), diff: r1(z - x), pct: (x - z) / x * 100 };
      }
      var dates = function (l) { return l.map(function (w) { return w.date; }); };
      m.miss = { w: missed(se, dates(wt)), s: missed(se, dates(sz)) };
      m.last = wt.length ? { date: wt[wt.length - 1].date, weight: num(wt[wt.length - 1].weight), day: dayOf(wt[wt.length - 1].date, g) } : null;
      // no weight-loss race for someone who should gain, or who is already light for their height
      var hs = ws.map(function (w) { return num(w.height); }).filter(function (v) { return v; });
      var h = num(c.height) || hs.pop();
      if (/naik|gain|tambah/i.test(c.goal || "")) m.why = "gain";
      else if (h > 100 && m.last && m.last.weight / Math.pow(h / 100, 2) < 18.5) m.why = "low";
      return m;
    });
    shorten(list);
    return { group: g, season: se, members: list, boards: { w: rank(list, "w"), s: rank(list, "s") }, filled: se.cur >= 0 ? list.filter(function (m) { return m.done[se.cur]; }).length : 0 };
  }
  // people going down, best first. Same % = same place.
  function rank(list, k) {
    var l = list.filter(function (m) { return !m.why && m[k] && !m.miss[k].length && r1(m[k].pct) > 0; }).sort(function (a, b) { return b[k].pct - a[k].pct || b.count - a.count || a.no - b.no; });
    var pos = 0, prev = null;
    return l.map(function (m, i) { var v = r1(m[k].pct); if (v !== prev) { pos = i + 1; prev = v; } return { key: m.key, pos: pos, pct: v }; });
  }
  // short real names for the board: first name, or two words for names like "Siti Aminah" / "Nur Iman". Same name twice = add an initial.
  var PRE = /^(nur|nurul|noor|nor|siti|muhammad|muhamad|mohamad|mohammad|mohd|muhd|ahmad|abdul|wan|nik|tengku|kak|abang|puan|encik|sharifah|syed)$/i;
  function shorten(list) {
    var words = function (m) { return String(m.name || "").replace(/\(.*?\)/g, " ").trim().split(/\s+/); };
    var used = {};
    list.forEach(function (m) { var w = words(m), n = PRE.test(w[0]) && w[1] ? 2 : 1; m.short = w.slice(0, n).join(" ").slice(0, 18); m._r = w.slice(n).filter(function (x) { return !/^(bin|binti|bt|b\.?|a\/l|a\/p)$/i.test(x); })[0]; var k = m.short.toLowerCase(); used[k] = (used[k] || 0) + 1; });
    list.forEach(function (m) { if (used[m.short.toLowerCase()] > 1 && m._r) m.short += " " + m._r.charAt(0).toUpperCase() + "."; delete m._r; });
  }

  // every group together, for coaches only: who lost the most overall, and the average per group
  function all(fulls) {
    var ms = [], groups = fulls.map(function (f) {
      f.members.forEach(function (m) { m.pctOnly = f.group.show === "pct"; m.no = ms.length + 1; ms.push(m); });
      var l = f.members.filter(function (m) { return !m.why && m.w && !m.miss.w.length; }), z = f.members.filter(function (m) { return !m.why && m.s && !m.miss.s.length; });
      var avg = function (a, k) { return a.length ? r1(a.reduce(function (t, m) { return t + m[k].pct; }, 0) / a.length) : null; };
      return { code: f.group.code, name: f.group.name, total: f.members.length, filled: f.filled, avgW: avg(l, "w"), avgS: avg(z, "s") };
    });
    groups.sort(function (a, c) { return (c.avgW === null ? -99 : c.avgW) - (a.avgW === null ? -99 : a.avgW); });
    return { groups: groups, members: ms, boards: { w: rank(ms, "w"), s: rank(ms, "s") } };
  }

  // what a member may see (Kimi, 23 Dec): short real name, weight and %. Never anyone's key, phone, height or single tape measurements.
  // group.show = "pct" hides everyone's weight and cm, only % is left.
  function view(full, meKey) {
    var g = full.group, by = {};
    full.members.forEach(function (m) { by[m.key] = m; });
    var me = by[meKey];
    var board = function (k) {
      var l = full.boards[k], mine = null, rows = [];
      l.forEach(function (r, i) {
        var m = by[r.key], x = { pos: r.pos, name: m.short, pct: r.pct, count: m.count, me: r.key === meKey };
        if (g.show !== "pct" || x.me) { x.diff = m[k].diff; if (k === "w") { x.from = m.w.from; x.to = m.w.to; } }
        if (x.me) mine = x;
        if (i < 20) rows.push(x);
      });
      return { rows: rows, mine: mine, ranked: l.length };
    };
    return { group: { code: g.code, name: g.name, show: g.show === "pct" ? "pct" : "kg", every: num(g.every) || 5, days: cleanDays(g.days), start: String(g.start || "").slice(0, 10) }, season: full.season, total: full.members.length, filled: full.filled,
      me: me ? { done: me.done, why: me.why, w: me.w, s: me.s, miss: me.miss } : null, boards: { w: board("w"), s: board("s") } };
  }
  // the same combined ranking as members see it (Kimi, 23 Dec: customers may see it too)
  function allView(a, meKey) {
    var by = {}; a.members.forEach(function (m) { by[m.key] = m; });
    var board = function (k) {
      var mine = null, rows = [];
      a.boards[k].forEach(function (r, i) {
        var m = by[r.key], x = { pos: r.pos, name: m.short, group: m.group, pct: r.pct, me: r.key === meKey };
        if (!m.pctOnly || x.me) { x.diff = m[k].diff; if (k === "w") { x.from = m.w.from; x.to = m.w.to; } }
        if (x.me) mine = x;
        if (i < 20) rows.push(x);
      });
      return { rows: rows, mine: mine, ranked: a.boards[k].length };
    };
    var me = by[meKey];
    return { groups: a.groups.map(function (g) { return { name: g.name, avgW: g.avgW, avgS: g.avgS }; }), me: me ? { why: me.why, w: me.w, s: me.s, miss: me.miss } : null, boards: { w: board("w"), s: board("s") } };
  }
  return { PARTS: PARTS, plan: plan, first: first, cleanDays: cleanDays, monthBefore: monthBefore, periods: periods, dayOf: dayOf, missed: missed, total: total, season: season, compute: compute, view: view, all: all, allView: allView };
})();
// <<< board.js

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
function cells_(name) {
  if (TABLES && TABLES[name]) return TABLES[name];
  const sh = sheet_(name), n = sh.getLastRow() - 1, v = n < 1 ? [] : sh.getRange(2, 1, n, TABS[name].length).getValues();
  if (TABLES) TABLES[name] = v;
  return v;
}
function changed_(name) { if (TABLES) delete TABLES[name]; }   // after writing: read that tab again
function table_(name) {
  const head = TABS[name];
  return cells_(name).map(function (row, i) {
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
  ["key", "name", "coach", "start", "sex", "age", "height", "goal", "goalWeight", "kcal", "protein", "water", "steps", "group", "wipe", "startWeight", "startMonth"].forEach(function (k) { o[k] = c[k]; });
  return o;
}
function appendObj_(name, obj) {
  sheet_(name).appendRow(TABS[name].map(function (h) {
    if ((h === "date" || h === "start" || h === "end") && obj[h]) return "'" + String(obj[h]).slice(0, 10);   // keep dates as text
    if (h === "days") return obj[h] ? "'" + obj[h] : "";
    if (h === "phone") return obj[h] ? "'" + phone_(obj[h]) : "";
    return clean_(obj[h]);
  }));
  changed_(name);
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
  changed_(name);
}
function randCode_(n) {
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";   // 31 letters. From Google's secure random numbers: a member's code opens their page, so nobody may work out the next one
  let k = "";
  while (k.length < n) { const h = Utilities.getUuid().replace(/-/g, ""); for (let i = 0; i < 12 && k.length < n; i += 2) { const v = parseInt(h.substr(i, 2), 16); if (v < 248) k += abc.charAt(v % 31); } }
  return k;
}
function newKey_() {
  const used = {};
  table_("Clients").forEach(function (c) { used[c.key] = 1; });
  let k;
  do { k = randCode_(8); } while (used[k]);
  return k;
}
function folder_(prop, name) {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty(prop);
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const f = DriveApp.createFolder(name);
  props.setProperty(prop, f.getId());
  return f;
}
function photoFolder_() { return folder_("photoFolder", "WDT Check-in Photos (private)"); }
function backupFolder_() { return folder_("backupFolder", "WDT Check-in Backup (private)"); }
function savePhoto_(c, date, dataUrl) {
  const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(String(dataUrl));
  if (!m || m[2].length > 4000000) return "";
  const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), "image/" + m[1], c.name + " " + date + "." + (m[1] === "jpeg" ? "jpg" : m[1]));
  const file = photoFolder_().createFile(blob);
  return file.getUrl();
}

// ================= BACKUP =================
const BACKUP_NAME = "WDT Check-in backup ", BACKUP_DAYS = 14;
// Runs every night at about 3 am (timer made by setup). You can also pick "dailyBackup" at the top and click Run.
function dailyBackup() {
  try { backup_(); } catch (e) { alert_("backup", "The nightly backup of the Google Sheet failed.", e); throw e; }
}
// A new file with a copy of every data tab. We open the copy again and compare it with the Sheet, so a broken backup is noticed the same night.
function backup_() {
  if (moved_()) pull_();
  const ss = SpreadsheetApp.getActive(), names = Object.keys(TABS).filter(function (n) { return ss.getSheetByName(n); });
  const copy = SpreadsheetApp.create(BACKUP_NAME + today_()), id = copy.getId(), was = {}, first = copy.getSheets()[0];
  DriveApp.getFileById(id).moveTo(backupFolder_());
  copy.setSpreadsheetTimeZone(ss.getSpreadsheetTimeZone());   // or the times in the copy would shift
  const lock = LockService.getScriptLock();
  lock.waitLock(60000);   // nobody saves while we copy
  try {
    names.forEach(function (n) {
      const sh = ss.getSheetByName(n);
      sh.copyTo(copy).setName(n);
      was[n] = JSON.stringify(sh.getDataRange().getValues());
    });
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  copy.deleteSheet(first);
  SpreadsheetApp.flush();
  const again = SpreadsheetApp.openById(id);
  names.forEach(function (n) { if (JSON.stringify(again.getSheetByName(n).getDataRange().getValues()) !== was[n]) throw new Error("the copy of the tab " + n + " is not the same"); });
  PropertiesService.getScriptProperties().setProperty("lastBackup", String(Date.now()));
  const files = backupFolder_().getFiles(), old = Date.now() - BACKUP_DAYS * 864e5;
  while (files.hasNext()) { const f = files.next(); if (f.getName().indexOf(BACKUP_NAME) === 0 && f.getDateCreated().getTime() < old) f.setTrashed(true); }
}

// ================= WARNING EMAILS =================
// They go to the owner of this Sheet. Another address: Script Properties > ALERT_EMAIL.
function mail_(subject, text) {
  try {
    const to = PropertiesService.getScriptProperties().getProperty("ALERT_EMAIL") || SpreadsheetApp.getActive().getOwner().getEmail();
    MailApp.sendEmail(to, "TPFM Leaderboard: " + subject, text + "\n\nSheet: " + SpreadsheetApp.getActive().getUrl());
    return true;
  } catch (e) { console.log("Email: " + e); return false; }
}
// at most one email per problem every 6 hours
function alert_(kind, text, err) {
  console.log(kind + ": " + text + " " + (err || ""));
  const cache = CacheService.getScriptCache();
  if (cache.get("alert-" + kind)) return;
  cache.put("alert-" + kind, "1", 21600);   // before the email goes out: ten errors in the same second are still one email
  if (!mail_("something is wrong", text + (err ? "\n\nError: " + String(err && err.message || err).slice(0, 300) : "") + "\n\nSend this email to Claude in your project to get it fixed.")) cache.remove("alert-" + kind);
}
// An error while someone used the app. Google sometimes has a hiccup, so the email goes out at the second error within an hour. Wrong numbers typed by a member are not errors.
function failed_(action, err) {
  try {
    const msg = String(err && err.message || err);
    if (/^(bad date|weight)$/.test(msg)) return;
    console.log(action + ": " + msg);
    if (crowd_(err)) return;   // the phone tries again by itself, nothing for the coach to do
    const cache = CacheService.getScriptCache(), n = Number(cache.get("failed") || 0) + 1;
    cache.put("failed", String(n), 3600);
    if (n >= 2) alert_("app", "People using the app got an error (" + n + " times in the last hour).", String(action).slice(0, 20) + ": " + msg);
  } catch (e) { console.log("failed_: " + e); }
}
// Once an hour: is the website up, does it point to this script, and does the script answer from outside? Two bad checks in a row (5 minutes apart) = email, and one more when it works again.
const SITE = "https://kimidullz.github.io/FITNESS-QUIZ/checkin/";
function selfCheck_() {
  const cache = CacheService.getScriptCache(), props = PropertiesService.getScriptProperties();
  if (cache.get("checked")) return;
  let bad = "";
  try {
    const get = function (u, o) { const r = UrlFetchApp.fetch(u, Object.assign({ muteHttpExceptions: true }, o)); if (r.getResponseCode() !== 200) throw new Error("code " + r.getResponseCode() + " from " + u.split("?")[0]); return r.getContentText(); };
    if (get(SITE + "?check=" + Date.now()).indexOf("TPFM Weight Loss Leaderboard") < 0) throw new Error("the website shows the wrong page");
    const api = /CHECKIN_API = "(https:\/\/[^"]+)"/.exec(get(SITE + "config.js?check=" + Date.now()));
    if (!api) throw new Error("the website is not connected to the app's data");
    const g = groups_().filter(function (x) { return String(x.active) !== "no"; })[0];
    const r = JSON.parse(get(api[1], { method: "post", contentType: "text/plain", payload: JSON.stringify({ action: "groupInfo", g: g ? g.code : "" }) }));
    if (g ? !r.ok : r.error !== "nogroup") throw new Error("the app answered: " + String(r.error).slice(0, 100));
  } catch (e) { bad = String(e && e.message || e).slice(0, 300); }
  const n = Number(props.getProperty("checkFails") || 0);
  if (bad) {
    props.setProperty("checkFails", String(n + 1));
    if (n + 1 >= 2) alert_("site", "The app does not open for your members right now.", bad);
    return;
  }
  cache.put("checked", "1", 3300);
  if (n) props.setProperty("checkFails", "0");
  if (n >= 2) { cache.remove("alert-site"); mail_("working again", "The app opens again for your members. You don't need to do anything."); }
  const last = Number(props.getProperty("lastBackup") || 0);
  if (last && Date.now() - last > 3 * 864e5) alert_("backup", "There has been no backup of the Google Sheet for 3 days. Open Apps Script, pick the function setup and click Run.");
}

// ================= DELETE MY DATA =================
// The member asks (or changes their mind) in the app. They leave the ranking at once; an admin does the real delete on the coach page.
function wipeAsk_(c, on) {
  sheet_("Clients").getRange(c._row, TABS.Clients.indexOf("wipe") + 1).setValue(on ? "'" + today_() : "");
  const cache = CacheService.getScriptCache(), k = "wipe-" + c.key;
  if (on && !c.wipe && !cache.get(k) && mail_("a member wants their data deleted", clean_(c.name) + " asked in the app to have their data deleted.\n\nTo do it: open the coach page, tap their name under \"Minta padam data\", then \"Padam semua data\".\n" + SITE + "coach/")) cache.put(k, "1", 21600);
  return { ok: true, wipe: on ? today_() : "" };
}
// Deletes every row and photo of one person. Client row last, so it can be done again if it stops halfway.
function wipe_(c) {
  const folder = photoFolder_().getId();
  let left = 0;
  rows_("Weekly", c.key).forEach(function (w) {
    const m = /\/d\/([\w-]+)/.exec(String(w.photo || ""));
    if (!m) return;
    try { const f = DriveApp.getFileById(m[1]), p = f.getParents(); if (p.hasNext() && p.next().getId() === folder) f.setTrashed(true); else left++; } catch (e) { left++; }
  });
  ["Daily", "Weekly", "Meals", "Clients"].forEach(function (name) {
    const sh = sheet_(name);
    rows_(name, c.key).map(function (r) { return r._row; }).sort(function (a, b) { return b - a; }).forEach(function (n) { sh.deleteRow(n); });
  });
  return { ok: true, left: left };   // left = photos we could not find in the photo folder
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

// Runs every 5 minutes (timer made by setup). First redraws the group leaderboard tabs if something changed. Then writes a reply draft for each new weekly check-in.
// The coach reads it on the coach page, edits if needed and taps Send. Clients never see a draft.
function draftReplies() {
  if (moved_()) { try { pull_(); } catch (e) { alert_("copy", "The Google Sheet could not get the newest numbers from the app. The app itself may still work fine.", e); } }
  try { refreshBoards_(); } catch (e) { failed_("leaderboard tabs", e); }
  try { selfCheck_(); } catch (e) { failed_("self check", e); }
  if (moved_()) { try { newApi_({ action: "drafts" }); } catch (e) { console.log("drafts: " + e); } return; }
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
      ? "Write in polite, formal but simple Malaysian Malay (BM). Call the client \"anda\" (never you, awak, aku, kau). The coach is \"saya\". Use full words: \"sudah\", \"tidak\", \"ini\", \"sahaja\", never \"dah\", \"tak\", \"ni\", \"je\". English gym/food words Malaysians already use are fine (workout, steps, protein, shake). Do not use the pattern \"bukan X, tapi Y\"."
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

// ================= MOVED TO SUPABASE =================
// After the move the app saves in a real database (supabase/README.md) and this Sheet is its copy: new numbers every 5 minutes, the coach Sheet, the nightly backup
// and the warning emails keep working from here. Don't type in the tabs then: the next copy writes over it.
// The order: 1. put the address in NEW_API and deploy  2. run copyTest (nothing changes for anyone)  3. run moveNow  4. put the new address in config.js.
// Way back: old address in config.js first, then run moveBack.
function moved_() { return !!NEW_API && PropertiesService.getScriptProperties().getProperty("moved") === "yes"; }
function newApi_(o) {   // the secret word between this script and the new server is made here and never shown
  const props = PropertiesService.getScriptProperties();
  let token = props.getProperty("newToken");
  if (!token) { token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ""); props.setProperty("newToken", token); }
  const res = UrlFetchApp.fetch(NEW_API, { method: "post", contentType: "text/plain", payload: JSON.stringify(Object.assign({ token: token }, o)), muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error("code " + res.getResponseCode() + " from the new server");
  return JSON.parse(res.getContentText());
}
function passOn_(e) {
  try { return UrlFetchApp.fetch(NEW_API, { method: "post", contentType: "text/plain", payload: e.postData.contents }).getContentText(); } catch (err) { console.log("passOn: " + err); return JSON.stringify({ ok: false, error: "busy" }); }
}
const AS_TEXT = ["key", "date", "start", "end", "days", "phone", "pin", "startMonth", "group", "code", "wipe"];
// the newest numbers from the app into the tabs here
function pull_() {
  const props = PropertiesService.getScriptProperties(), r = newApi_({ action: "pull", rev: Number(props.getProperty("rev") || 0), seen: Number(props.getProperty("seen") || 0) });
  if (!r.ok) throw new Error("the new server said " + r.error);
  if (r.tables) {
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      Object.keys(TABS).forEach(function (name) {
        const sh = sheet_(name), head = TABS[name], had = sh.getLastRow() - 1, rows = r.tables[name].map(function (o) {
          return head.map(function (h) { const v = o[h]; return v === null || v === undefined || v === "" ? "" : h === "ts" || h === "created" ? new Date(v) : AS_TEXT.indexOf(h) >= 0 ? "'" + v : clean_(v); });
        });
        if (rows.length) sh.getRange(2, 1, rows.length, head.length).setValues(rows);
        if (had > rows.length) sh.getRange(2 + rows.length, 1, had - rows.length, head.length).clearContent();
      });
      SpreadsheetApp.flush();
    } finally { lock.releaseLock(); }
    props.setProperty("rev", String(r.rev)); props.setProperty("boardsDay", "");
  }
  r.events.forEach(function (e) {
    if (e.kind === "wipe") mail_("a member wants their data deleted", e.text + " asked in the app to have their data deleted.\n\nTo do it: open the coach page, tap their name under \"Minta padam data\", then \"Padam semua data\".\n" + SITE + "coach/");
    else alert_("app", "People using the app got an error.", e.text);
    props.setProperty("seen", String(e.id));
  });
}
// copy every row across, read it back and compare. live = false: only a test
function copy_(live) {
  if (moved_()) throw new Error("already moved");
  if (!newApi_({ action: "pair" }).ok) throw new Error("the new server does not know this script");
  const tables = {}; let photos = 0;
  Object.keys(TABS).forEach(function (n) { tables[n] = SpreadsheetApp.getActive().getSheetByName(n) ? table_(n).filter(function (r) { return r.key || r.code || r.name; }) : []; });
  tables.Weekly.forEach(function (w) { if (w.photo) photos++; });
  Object.keys(TABS).forEach(function (n) { tables[n].forEach(function (r) { ["ts", "created"].forEach(function (h) { if (r[h]) { const d = new Date(r[h]); r[h] = isNaN(d) ? "" : d.toISOString(); } }); }); });   // the old tabs hold these as text
  const send = function (l) { const r = newApi_({ action: "import", tables: tables, adminPin: ADMIN_PIN, live: l }); if (!r.ok) throw new Error("the new server said " + r.error); };
  send(false);
  const back = newApi_({ action: "pull", rev: -1, seen: 9e15 }).tables, bad = [];
  const say = function (h, v) { return v === null || v === undefined || v === "" ? "" : h === "ts" || h === "created" ? String(new Date(v).getTime()) : String(v); };
  let cells = 0;
  Object.keys(TABS).forEach(function (n) {
    if (back[n].length !== tables[n].length) bad.push(n + ": " + tables[n].length + " rows here, " + back[n].length + " there");
    tables[n].forEach(function (r, i) { TABS[n].forEach(function (h) { cells++; if (say(h, r[h]) !== say(h, (back[n][i] || {})[h])) bad.push(n + " row " + r._row + " " + h); }); });
  });
  const text = Object.keys(TABS).map(function (n) { return n + " " + tables[n].length; }).join(", ") + ". Cells compared: " + cells + ", different: " + bad.length + ". Photos in Drive: " + photos + ". Smart help key: " + (apiKey_() ? "yes" : "no") + "." + (bad.length ? "\n" + bad.slice(0, 30).join("\n") : "");
  console.log(text);
  if (bad.length) throw new Error("not the same: " + text);
  if (live) send(true);
  return text;
}
function copyTest() { return copy_(false); }
function moveNow() {   // nobody can save here while this runs. The phones wait and ask again, and from then on this script passes everything on
  const lock = LockService.getScriptLock(), props = PropertiesService.getScriptProperties();
  lock.waitLock(30000);
  try { copy_(true); props.setProperty("rev", "0"); props.setProperty("moved", "yes"); } finally { lock.releaseLock(); }
}
function moveBack() { if (moved_()) pull_(); PropertiesService.getScriptProperties().setProperty("moved", ""); }
