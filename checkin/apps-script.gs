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
 */
const ADMIN_PIN = "ganti-pin-ini";   // CHANGE THIS (Kimi's admin PIN: sees everyone, manages the team)
const ADMIN_NAME = "Kimi";

const TABS = {
  Coaches: ["name", "pin", "role", "active", "created"],
  Clients: ["key", "name", "coach", "start", "sex", "age", "height", "goal", "goalWeight", "kcal", "protein", "water", "steps", "active", "created", "note", "phone", "end"],
  Daily: ["ts", "key", "date", "shakes", "breakfast", "lunch", "dinner", "snacks", "water", "steps", "workout", "workoutNote", "sleep", "energy", "hunger", "notes"],
  Weekly: ["ts", "key", "date", "weight", "height", "age", "waist", "hip", "chest", "arm", "thigh", "bodyfat", "muscle", "visceral", "photo", "wins", "struggles", "rating", "coachNote", "nsv"]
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
}

function doGet() { return out_({ ok: true, app: "wdt-checkin" }); }

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: "bad request" }); }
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
    if (a === "me") return { ok: true, client: publicClient_(c), daily: rows_("Daily", c.key), weekly: rows_("Weekly", c.key) };
    if (a === "daily") { upsert_("Daily", c.key, r.data); return { ok: true }; }
    if (a === "weekly") {
      const d = Object.assign({}, r.data);
      delete d.coachNote;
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
    return { ok: true, me: me, coaches: coaches, clients: clients, daily: table_("Daily").filter(pick), weekly: table_("Weekly").filter(pick) };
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
  return String(v).replace(/^[=+\-@]/, "'$&").slice(0, 1500);   // no formulas from the web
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
