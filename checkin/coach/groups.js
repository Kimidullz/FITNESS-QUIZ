/* TPFM coach page: group challenge. Make a group, get one link for the WhatsApp group, see everyone's numbers, share the leaderboard. */
window.WDTGroups = function (ctx) {
  const W = window.WDT, B = window.WDTBoard, esc = W.esc, $ = ctx.$;
  const T = {
    ms: {
      h: "Group coaching", allH: "Semua group bersama", allP: "Ahli pun nampak yang ni, dengan nama pendek. Ada juga dalam Google Sheet, tab Semua Group.", avg: "Purata setiap group", thG: "Group", top: "Paling banyak turun", noAll: "Ranking keluar bila ahli dah isi 2 check-in.", p: "Satu link untuk satu group WhatsApp. Ahli isi sendiri, ranking kira sendiri ikut % setiap bulan.", none: "Belum ada group. Buat satu kat bawah.", members: "{n} ahli", closed: "tutup", newH: "Buat group baru",
      name: "Nama group", namePh: "Contoh: Hybrid Coaching E", start: "Kira mula dari bulan", startP: "Nombor lama ahli dari bulan ni ke atas masuk ranking.", every: "Check-in setiap", days: "{n} hari", own: "Hari sendiri", ownP: "Tulis hari bulan, contoh 3, 7, 11, 15. Setiap Season ada ranking sendiri. Season 2 boleh kosong.", eDays: "Semak hari timbang. Kena ada 2 hari ke atas, dan Season 2 mula lepas Season 1 habis.", thT: "Dari mula", show: "Ahli lain nampak", showkg: "Berat dan %", showpct: "% je", make: "Buat group, dapatkan link", save: "Simpan", saved: "Dah simpan", err: "Tak dapat simpan. Cuba lagi.", old: "Sheet script belum update. Paste script baru dulu.",
      chNew: "Buat cabaran 6 hari", chP: "Cabaran pendek atas group sedia ada, dengan link sendiri. Timbang 3 kali: Day 1 (Pre), Day 3 dan Day 6 (Final). Ahli kekal dalam group Hybrid diorang.", chName: "Nama cabaran", chStart: "Day 1 bila?", chStartP: "Day 3 dan Day 6 kira sendiri dari sini.", chMake: "Buat cabaran, dapatkan link", chTag: "cabaran", chLink: "Link untuk group WhatsApp cabaran", chSet: "Tukar nama atau tarikh", chClose: "Tutup cabaran ni", chOver: "Cabaran dah tamat", chAdd: "Tambah ahli sedia ada", chAddP: "Tanda nama, lepas tu tekan Tambah. Cabaran terus keluar dalam app diorang, tak payah isi borang.", chFind: "Cari nama", chBtn: "Tambah {n} orang", chNo: "Tak jumpa nama tu.", chAll: "Semua ahli dah masuk cabaran ni.", chFull: "Cabaran dah penuh, 150 orang.", chNone: "Belum ada orang. Hantar link, atau tambah ahli kat bawah.", chDays: "Day 1 = {d}", chOut: "Keluar cabaran",
      mInvC: "Hai semua, ini link {g}.\n\n1. Tekan: {l}\n2. Sudah guna app ini? Tekan nama anda, atau masuk dengan kod anda. Belum? Isi nama anda. Seminit sahaja.\n3. Timbang 3 kali, waktu pagi sebelum makan: {n}. Isi berat anda pada hari yang sama.\n\nRanking dikira mengikut % turun dari Pre hingga Final. Ahli lain boleh melihat nama pendek{s} anda. Ahli Hybrid kekal dalam group masing-masing.", mEndC: "cabaran tamat",
      back: "‹ Semua group", backC: "‹ Semua klien", link: "Link untuk group WhatsApp", invite: "Mesej jemputan", remind: "Mesej peringatan", copy: "Salin", copied: "Dah salin", wa: "WhatsApp", settings: "Tukar setting group", close: "Tutup group ni", open: "Buka semula",
      round: "Day {d}", starts: "Mula {d}", over: "Bulan ni dah habis", filled: "{a} daripada {b} dah isi", missH: "Belum isi Day {d} ({n})", allIn: "Semua dah isi.", now: "Bulan ni", prev: "Bulan lepas",
      tblH: "Semua ahli (coach je nampak)", thName: "Ahli", thU: "Coach", noU: "Belum pilih", thW: "Berat", thS: "5 ukuran", thR: "Isi", thF: "", fast: "Turun laju, semak nombor atau tanya dia", low: "Berat dah rendah, tak masuk ranking", gain: "Program naik berat, tak masuk ranking", remove: "Keluarkan", sure: "Betul?", noM: "Belum ada ahli. Hantar link dalam group WhatsApp.",
      share: "Gambar ranking untuk group", vid: "Video ranking untuk group", vidAll: "Video semua group", vAll: "Semua group", vP: "Kira dari Top 10 sampai nombor 1, siap dengan muzik dan sorakan. Tunjuk nama pendek, % dan jumlah turun je, bukan berat sebenar.", vMake: "Buat video", vBusy: "Tengah buat video, {p}%. Jangan tutup skrin ni.", vSend: "Kongsi video", vDl: "Simpan video", vAgain: "Buat sekali lagi", vOld: "Phone ni belum boleh buat video. Update phone, atau buka page ni guna Chrome kat laptop.", vErr: "Video tak jadi. Cuba sekali lagi.", kw: "Berat", ks: "Ukuran", send: "Kongsi", dl: "Simpan gambar", noRank: "Ranking keluar bila ahli dah isi 2 check-in.",
      mInvite: "Hai semua, ini link {g}.\n\n1. Tekan: {l}\n2. Isi nama dan berat anda. Seminit sahaja. Ukuran badan tidak wajib.\n3. Pada {n}, tekan link yang sama dan isi nombor baharu.\n\nRanking dikira mengikut % turun sehingga hujung {e}. Ahli semua group boleh melihat nama pendek{s} anda. Ada nombor untuk Day yang sudah lepas? Tekan Day itu dalam app dan isi.",
      mS: ", berat dan %", mP: " dan %", mRemind: "Hai semua, tiba masa untuk check-in Day {a}. Sila isi sebelum {d}:\n{l}\n\nTimbang pada waktu pagi, sebelum makan. Seminit sahaja.", mEnd: "bulan ini tamat", mOne: "Hai {n}, check-in Day {d} {g} anda belum diterima. Sila tekan link ini, seminit sahaja:\n{l}"
    },
    en: {
      h: "Group coaching", allH: "All groups together", allP: "Members see this too, with short names. It's also in the Google Sheet, tab Semua Group.", avg: "Average per group", thG: "Group", top: "Lost the most", noAll: "The ranking shows up once members have done 2 check-ins.", p: "One link for one WhatsApp group. Members fill it in themselves, and the ranking works out the % each month.", none: "No groups yet. Make one below.", members: "{n} members", closed: "closed", newH: "Make a new group",
      name: "Group name", namePh: "Example: Hybrid Coaching E", start: "Count from month", startP: "Members' older numbers from this month on count in the ranking.", every: "Check in every", days: "{n} days", own: "Own days", ownP: "Type days of the month, for example 3, 7, 11, 15. Each season gets its own ranking. Season 2 can stay empty.", eDays: "Check the weigh-in days. Each season needs at least 2 days, and Season 2 starts after Season 1 ends.", thT: "Since start", show: "Other members see", showkg: "Weight and %", showpct: "% only", make: "Make the group, get the link", save: "Save", saved: "Saved", err: "Couldn't save. Try again.", old: "The Sheet script isn't updated yet. Paste the new script first.",
      chNew: "Make a 6-day challenge", chP: "A short challenge on top of the groups you have, with its own link. 3 weigh-ins: Day 1 (Pre), Day 3 and Day 6 (Final). Members stay in their Hybrid group.", chName: "Challenge name", chStart: "When is Day 1?", chStartP: "Day 3 and Day 6 are counted from here.", chMake: "Make the challenge, get the link", chTag: "challenge", chLink: "Link for the challenge WhatsApp group", chSet: "Change the name or date", chClose: "Close this challenge", chOver: "The challenge has finished", chAdd: "Add existing members", chAddP: "Tick the names, then tap Add. The challenge shows up in their app straight away, no form to fill in.", chFind: "Find a name", chBtn: "Add {n} people", chNo: "No one with that name.", chAll: "Everyone is already in this challenge.", chFull: "The challenge is full, 150 people.", chNone: "Nobody yet. Send the link, or add members below.", chDays: "Day 1 = {d}", chOut: "Take out",
      mInvC: "Hi everyone, here's the link for {g}.\n\n1. Tap: {l}\n2. Already use this app? Tap your name, or enter with your code. New? Fill in your name. It takes a minute.\n3. Weigh in 3 times, in the morning before you eat: {n}. Fill in your weight on the same day.\n\nThe ranking goes by % lost, from Pre to Final. Other members see your short name{s}. Hybrid members stay in their own group.", mEndC: "the challenge ends",
      back: "‹ All groups", backC: "‹ All clients", link: "Link for the WhatsApp group", invite: "Invite message", remind: "Reminder message", copy: "Copy", copied: "Copied", wa: "WhatsApp", settings: "Change group settings", close: "Close this group", open: "Open it again",
      round: "Day {d}", starts: "Starts {d}", over: "This month is finished", filled: "{a} of {b} done", missH: "Day {d} not filled in yet ({n})", allIn: "Everyone has filled it in.", now: "This month", prev: "Last month",
      tblH: "All members (coaches only)", thName: "Member", thU: "Coach", noU: "Not chosen", thW: "Weight", thS: "5 sizes", thR: "Done", thF: "", fast: "Dropping fast, check the number or ask them", low: "Weight is already low, not ranked", gain: "Weight gain program, not ranked", remove: "Remove", sure: "Sure?", noM: "No members yet. Send the link in the WhatsApp group.",
      share: "Ranking picture for the group", vid: "Ranking video for the group", vidAll: "Video for all groups", vAll: "All groups", vP: "Counts down from the Top 10 to number 1, with music and cheering. It shows short names, % and how much each person lost, not their actual weight.", vMake: "Make the video", vBusy: "Making the video, {p}%. Keep this screen open.", vSend: "Share video", vDl: "Save video", vAgain: "Make it again", vOld: "This phone can't make videos yet. Update the phone, or open this page in Chrome on a laptop.", vErr: "The video didn't work. Try again.", kw: "Weight", ks: "Size", send: "Share", dl: "Save image", noRank: "The ranking shows up once members have done 2 check-ins.",
      mInvite: "Hi everyone, here's the link for {g}.\n\n1. Tap: {l}\n2. Fill in your own name and weight. It takes a minute. Body measurements are optional.\n3. On {n}, tap the same link and add your new numbers.\n\nThe ranking goes by % lost, counted until the end of the {e}. Members of all groups see your short name{s}. Got numbers for a Day that has passed? Tap that Day in the app and fill it in.",
      mS: ", weight and %", mP: " and % only", mRemind: "Hi everyone, time for the Day {a} check-in. Fill it in before {d}:\n{l}\n\nWeigh in the morning, before you eat. It takes a minute.", mEnd: "the month ends", mOne: "Hi {n}, your {g} Day {d} check-in isn't in yet. Tap this link, it takes a minute:\n{l}"
    }
  };
  const L = function () { return ctx.lang(); };
  const t = function (k, v, l) { let s = T[l || L()][k]; if (v) Object.keys(v).forEach(function (x) { s = s.split("{" + x + "}").join(v[x]); }); return s; };
  const sg = function (v, u) { return (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1) + (u || ""); };
  let allB = {}, allM = "now", allK = "w", cur = null, full = {}, month = "now", msgL = null, msgK = "invite", imgK = "w", f = {};
  function base(p) { return location.origin + location.pathname.replace(/coach\/[^/]*$/, "") + p + W.demoQ; }
  function link(l) { return base("?g=" + cur.code) + (l === "en" ? "&lang=en" : ""); }
  function groups() { return ctx.db().groups || []; }
  const isC = B.isCh, inG = function (c, g) { return isC(g) ? B.inCh(c, g.code) : c.group === g.code; };
  const dmy = function (d) { return W.parse(d).toLocaleDateString(L() === "en" ? "en-GB" : "ms-MY", { day: "numeric", month: "long", year: "numeric" }); };
  function seg(id, opts, on) { return '<div class="gseg" id="' + id + '">' + opts.map(function (o) { return '<button type="button" data-v="' + esc(o[0]) + '" class="' + (String(o[0]) === String(on) ? "on" : "") + '">' + esc(o[1]) + "</button>"; }).join("") + "</div>"; }
  function onSeg(id, fn) { $(id).onclick = function (e) { const b = e.target.closest("button"); if (!b) return; this.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); }); fn(b.dataset.v); }; }

  function months(on) {   // 5 months back to 2 ahead, always from Day 1
    const l = []; for (let i = -5; i <= 2; i++) { const d = W.parse(W.iso().slice(0, 7) + "-01"); d.setMonth(d.getMonth() + i); l.push(W.iso(d)); }
    if (l.indexOf(on) < 0) l.push(on);
    return l.sort().map(function (d) { return '<option value="' + esc(d) + '"' + (d === on ? " selected" : "") + ">" + esc(W.month(d, L()) + " " + d.slice(0, 4)) + (d.slice(8) === "01" ? "" : " · Day " + (+d.slice(8))) + "</option>"; }).join("");
  }
  function fields(g) {
    const p = g && B.plan(g.days);
    f = { every: p ? "own" : String(g ? g.every : 5), show: g ? g.show : "kg" };
    const ev = ["3", "5", "7", "10"]; if (!p && ev.indexOf(f.every) < 0) ev.push(f.every);
    return '<label class="f" for="gName">' + t("name") + '</label><input id="gName" maxlength="40" required placeholder="' + esc(t("namePh")) + '" value="' + esc(g ? g.name : "") + '">' +
      '<label class="f" for="gStart">' + t("start") + '</label><select id="gStart">' + months(g ? String(g.start).slice(0, 10) : W.iso().slice(0, 7) + "-01") + '</select><div class="ftxt">' + t("startP") + "</div>" +
      '<label class="f">' + t("every") + "</label>" + seg("gEvery", ev.map(function (n) { return [n, t("days", { n: n })]; }).concat([["own", t("own")]]), f.every) +
      '<div id="gDays"' + (p ? "" : ' class="hide"') + '><p class="sm mut" style="margin:8px 0 0">' + t("ownP") + "</p>" + [0, 1].map(function (i) { return '<label class="f" for="gDay' + i + '">Season ' + (i + 1) + '</label><input id="gDay' + i + '" autocomplete="off" value="' + (p && p[i] ? p[i].join(", ") : "") + '">'; }).join("") + "</div>" +
      '<label class="f">' + t("show") + "</label>" + seg("gShow", [["kg", t("showkg")], ["pct", t("showpct")]], f.show);
  }
  // the 6-day challenge: only a name, the date of Day 1 and what members see
  function chFields(g, id) {
    return '<label class="f" for="' + id + 'N">' + t("chName") + '</label><input id="' + id + 'N" maxlength="40" required value="' + esc(g ? g.name : "Senior Eat Clean Challenge") + '">' +
      '<label class="f" for="' + id + 'S">' + t("chStart") + '</label><input id="' + id + 'S" type="date" required value="' + esc(g ? String(g.start).slice(0, 10) : nextFirst()) + '"><div class="ftxt">' + t("chStartP") + "</div>" +
      '<label class="f">' + t("show") + "</label>" + seg(id + "W", [["kg", t("showkg")], ["pct", t("showpct")]], g ? g.show : "kg");
  }
  function nextFirst() { const d = W.parse(W.iso().slice(0, 7) + "-01"); d.setMonth(d.getMonth() + 1); return W.iso(d); }
  function chValues(id) { const n = $(id + "N").value.trim(), s = $(id + "S").value; return n && s ? { name: n, start: s, show: $(id + "W").querySelector(".on").dataset.v } : null; }
  function bindFields() { onSeg("gEvery", function (v) { f.every = v; $("gDays").classList.toggle("hide", v !== "own"); }); onSeg("gShow", function (v) { f.show = v; }); }
  function values() {   // null = the weigh-in days don't work
    const v = { name: $("gName").value.trim(), start: $("gStart").value, show: f.show, days: "" };
    if (f.every !== "own") { v.every = +f.every; return v; }
    v.days = B.cleanDays([$("gDay0").value, $("gDay1").value].map(function (x) { return x.replace(/[^\d]+/g, ","); }).join("|"));
    return v.days ? v : null;
  }

  function prevMonth() { return B.monthBefore(W.iso().slice(0, 7)); }
  // ---------- everyone together ----------
  function loadAll() {
    const want = allM; if (!groups().length) return;
    W.api({ action: "allBoard", pin: ctx.pin(), month: want === "prev" ? prevMonth() : undefined }).then(function (r) { if (r && r.ok) { allB[want] = r.all; paintAll(); } }).catch(function () {});
  }
  function paintAll() {
    const el = $("gAll"); if (!el) return;
    const a = allB[allM], pc = function (v) { return v == null ? "–" : sg(-v, "%"); };
    let h = '<div class="wkrow" style="align-items:center"><h2>' + t("allH") + '</h2><div class="mini" style="min-width:200px">' + seg("aMonth", [["now", t("now")], ["prev", t("prev")]], allM) + '</div></div><p class="sm mut">' + t("allP") + "</p>";
    if (!a) h += '<div class="empty">…</div>';
    else {
      const by = {}; a.members.forEach(function (m) { by[m.key] = m; });
      h += "<h3>" + t("avg") + '</h3><table class="t"><tr><th>' + [t("thG"), t("thW"), t("thS")].join("</th><th>") + "</th></tr>" + a.groups.map(function (g) { return "<tr><td>" + esc(g.name) + "</td><td><b>" + pc(g.avgW) + "</b></td><td>" + pc(g.avgS) + "</td></tr>"; }).join("") + "</table>" +
        '<h3 style="margin-top:18px">' + t("top") + "</h3>" + seg("aKind", [["w", t("kw")], ["s", t("ks")]], allK);
      const l = a.boards[allK].filter(function (x) { return x.pos <= 10; });
      h += l.length ? W.ranks(l.map(function (x) { const m = by[x.key]; return { pos: x.pos, name: m.name, lines: [m.group], pct: x.pct, small: sg(m[allK].diff, allK === "w" ? " kg" : " cm") }; })) : '<div class="empty">' + t("noAll") + "</div>";
      if (l.length) h += '<h3 style="margin-top:20px">' + t("vidAll") + '</h3><div id="aVid"></div>';
    }
    el.innerHTML = h;
    onSeg("aMonth", function (v) { allM = v; paintAll(); if (!allB[v]) loadAll(); });
    if ($("aKind")) onSeg("aKind", function (v) { allK = v; paintAll(); });
    if ($("aVid")) videoBox($("aVid"), function (l) {
      const by = {}; a.members.forEach(function (m) { by[m.key] = m; });
      return { title: t("vAll", null, l), kind: allK, m: allM === "prev" ? prevMonth() : W.iso().slice(0, 7), rows: a.boards[allK].map(function (x) { const m = by[x.key]; return { pos: x.pos, name: m.short, group: m.group, pct: x.pct, diff: m.pctOnly ? null : m[allK].diff }; }) };
    });
  }

  // ---------- leaderboard video (video.js draws it, on this phone) ----------
  let vidRun = 0;
  const img = function (src) { const i = new Image(); i.src = src; return i.decode().then(function () { return i; }).catch(function () { return null; }); };
  // get(lang) gives the rows. With langOf/onKind the card starts from the group's own language and weight/size choice.
  function videoBox(el, get, langOf, onKind) {
    let l = langOf ? langOf() : L(), url = "";
    const id = "v" + (++vidRun), kinds = onKind ? seg(id + "K", [["w", t("kw")], ["s", t("ks")]], imgK) : "";
    el.innerHTML = '<p class="sm mut" style="margin:0 0 10px">' + t("vP") + '</p><div style="display:grid;gap:6px">' + kinds + seg(id + "L", [["ms", "BM"], ["en", "English"]], l) + '</div><div class="vbox"></div><button class="btn y" type="button" data-v="make">' + t("vMake") + '</button><div class="saved" aria-live="polite"></div>';
    const box = el.querySelector(".vbox"), btn = el.querySelector(".btn"), say = el.querySelector(".saved");
    const clear = function () { if (url) URL.revokeObjectURL(url); url = ""; box.innerHTML = ""; btn.textContent = t("vMake"); btn.className = "btn y"; say.textContent = ""; };
    onSeg(id + "L", function (v) { l = v; clear(); });
    if (onKind) onSeg(id + "K", function (v) { onKind(v); clear(); });
    btn.onclick = function () {
      const d = get(l), lang = l; clear(); if (!d.rows.length) { say.textContent = t("noRank"); return; }
      let lock = null, poster = ""; if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (x) { lock = x; }).catch(function () {});   // keep the screen on
      el.querySelectorAll("button").forEach(function (b) { b.disabled = true; });
      box.innerHTML = '<canvas width="1080" height="1920"></canvas><div class="bar"><i style="width:0"></i></div>'; say.textContent = t("vBusy", { p: 0 });
      const bar = box.querySelector("i"); let month = W.parse(d.m + "-01").toLocaleDateString(lang === "en" ? "en-GB" : "ms-MY", { month: "long", year: "numeric" });
      if (d.part) month = "Season " + d.part + ", " + month;
      Promise.all([img("../logo.png"), img("../icon-512.png")]).then(function (im) {
        return window.WDTVideo.make({ canvas: box.querySelector("canvas"), lang: lang, title: d.title, month: month, kind: d.kind, rows: d.rows, images: { logo: im[0], icon: im[1] }, stopped: function () { return !el.isConnected; }, first: function (u) { poster = u; }, progress: function (p) { const n = Math.round(p * 100); bar.style.width = n + "%"; say.textContent = t("vBusy", { p: n }); } });
      }).then(function (blob) {
        const name = "TPFM-" + d.title.replace(/[^\w]+/g, "-") + "-" + (d.key || d.m) + ".mp4", file = new File([blob], name, { type: "video/mp4" }), can = navigator.canShare && navigator.canShare({ files: [file] });
        url = URL.createObjectURL(blob); say.textContent = "";
        box.innerHTML = '<video controls playsinline preload="auto"></video><div class="' + (can ? "grid2" : "") + '">' + (can ? '<button class="btn y" type="button">' + t("vSend") + "</button>" : "") + '<a class="btn ghost" style="text-align:center;text-decoration:none">' + t("vDl") + "</a></div>";
        const a = box.querySelector("a"); const v = box.querySelector("video"); if (poster) v.poster = poster; v.src = url; a.href = url; a.download = name;
        if (can) box.querySelector("button").onclick = function () { navigator.share({ files: [file] }).catch(function () {}); };
        btn.textContent = t("vAgain"); btn.className = "btn ghost";
      }).catch(function (e) { box.innerHTML = ""; say.textContent = t(e && e.message === "old" ? "vOld" : "vErr"); })
        .then(function () { if (lock) lock.release().catch(function () {}); el.querySelectorAll("button").forEach(function (b) { b.disabled = false; }); });
    };
  }

  // ---------- list of groups ----------
  function list() {
    cur = null;
    const n = function (g) { return ctx.db().clients.filter(function (c) { return inG(c, g) && String(c.active) !== "no"; }).length; };
    $("grpBox").innerHTML = '<button class="pill back" type="button" id="gBack">' + t("backC") + '</button><div class="card" style="max-width:640px"><h2>' + t("h") + '</h2><p class="sm mut">' + t("p") + "</p>" +
      (groups().length ? groups().map(function (g) { return '<button class="grow" type="button" data-g="' + esc(g.code) + '"><span><b>' + esc(g.name) + '</b>' + (String(g.active) === "no" ? ' <span class="tag r">' + t("closed") + "</span>" : "") + '<small>' + (isC(g) ? t("chTag") + " · " + t("chDays", { d: dmy(g.start) }) + " · " : "") + t("members", { n: n(g) }) + '</small></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>'; }).join("") : '<div class="empty">' + t("none") + "</div>") + "</div>" +
      (groups().length ? '<div class="card" id="gAll" style="max-width:640px"></div>' : "") +
      '<details class="card" id="cNew" style="max-width:640px"><summary style="cursor:pointer;font-weight:700">' + t("chNew") + '</summary><p class="sm mut" style="margin:8px 0 0">' + t("chP") + '</p><form id="cForm" autocomplete="off">' + chFields(null, "c") + '<button class="btn" type="submit" id="cMake">' + t("chMake") + '</button><div class="saved" id="cOut"></div></form></details>' +
      '<form class="card" id="gForm" autocomplete="off" style="max-width:640px"><h3>' + t("newH") + "</h3>" + fields(null) + '<button class="btn" type="submit" id="gMake">' + t("make") + '</button><div class="saved" id="gOut"></div></form>';
    $("gBack").onclick = ctx.home;
    $("grpBox").querySelectorAll("[data-g]").forEach(function (b) { b.onclick = function () { openG(b.dataset.g); }; });
    bindFields(); onSeg("cW", function () {});
    const make = function (v, btn, out) {
      $(btn).disabled = true; $(out).textContent = "";
      const fail = function (m) { $(btn).disabled = false; $(out).textContent = m; };
      W.api({ action: "addGroup", pin: ctx.pin(), data: v }).then(function (r) {
        if (!r || !r.ok) return fail(t(r && (r.error === "admin" || r.error === "unknown action" || /setup/.test(r.error)) ? "old" : "err"));
        return ctx.reload().then(function () { openG(r.code); });
      }).catch(function () { fail(t("err")); });
    };
    $("gForm").onsubmit = function (e) { e.preventDefault(); const v = values(); if (v) make(v, "gMake", "gOut"); else $("gOut").textContent = t("eDays"); };
    $("cForm").onsubmit = function (e) { e.preventDefault(); const v = chValues("c"); if (v) make(Object.assign(v, { kind: "challenge", days: "1,3,6" }), "cMake", "cOut"); };
    ctx.show("grpView");
    allB = {}; paintAll(); loadAll();
  }

  // ---------- put members of the groups in a challenge ----------
  let picked = {};
  function addBox() {
    const el = $("cAdd"); if (!el) return;
    const all = ctx.db().clients.filter(function (c) { return String(c.active) !== "no" && !inG(c, cur); }), name = {}, nth = {}; groups().forEach(function (g, i) { name[g.code] = g.name; nth[g.code] = i; });
    const head = '<summary style="cursor:pointer;font-weight:700">' + t("chAdd") + '</summary><p class="sm mut" style="margin:8px 0 0">';
    if (!all.length) { el.innerHTML = head + t("chAll") + "</p>"; return; }
    el.innerHTML = head + t("chAddP") + '</p><label class="f" for="cFind">' + t("chFind") + '</label><input id="cFind" type="search" autocomplete="off"><div class="pick" id="cList" role="group" aria-label="' + t("chAdd") + '" tabindex="0"></div><button class="btn" type="button" id="cGo"></button><div class="saved" id="cSay"></div>';
    const n = function () { const k = Object.keys(picked).length; $("cGo").disabled = !k; $("cGo").textContent = t("chBtn", { n: k }); };
    const paint = function () {
      const q = $("cFind").value.trim().toLowerCase(), l = all.filter(function (c) { return !q || String(c.name).toLowerCase().indexOf(q) >= 0; }).sort(function (a, b) { return (a.group in nth ? nth[a.group] : 99) - (b.group in nth ? nth[b.group] : 99) || String(a.name).localeCompare(String(b.name)); });
      $("cList").innerHTML = l.length ? l.map(function (c) { return '<label><input type="checkbox" value="' + esc(c.key) + '"' + (picked[c.key] ? " checked" : "") + "><span><b>" + esc(c.name) + "</b><small>" + esc(name[c.group] || (c.coach ? "Coach " + c.coach : "")) + "</small></span></label>"; }).join("") : '<div class="empty">' + t("chNo") + "</div>";
    };
    paint(); n(); $("cFind").oninput = paint;
    $("cList").onchange = function (e) { if (e.target.checked) picked[e.target.value] = 1; else delete picked[e.target.value]; n(); };
    $("cGo").onclick = function () { const b = this, was = picked; b.disabled = true; picked = {}; member(Object.keys(was), true).catch(function (e) { picked = was; b.disabled = false; $("cSay").textContent = t(e && e.message === "full" ? "chFull" : "err"); }); };
  }
  function member(keys, on) { return W.api({ action: "challenge", pin: ctx.pin(), g: cur.code, keys: keys, on: on }).then(function (r) { if (!r || !r.ok) throw new Error(r && r.error); return ctx.reload(); }).then(function () { full = {}; return fetchB(); }); }

  // ---------- one group ----------
  function openG(code) {
    cur = groups().filter(function (g) { return g.code === code; })[0]; if (!cur) return list();
    full = {}; month = "now"; msgL = L(); msgK = "invite"; picked = {}; render(); ctx.show("grpView"); fetchB();
  }
  function fetchB() {
    const c = cur, want = month, body = { action: "groupBoard", pin: ctx.pin(), g: c.code };
    if (want === "prev") body.month = B.season(c, W.iso()).before;
    return W.api(body).then(function (r) { if (r && r.ok && cur === c) { full[want] = r.full; if (month === want) render(); } }).catch(function () {});
  }
  function msg() {
    const C = isC(cur), v = { g: cur.name, l: link(msgL), n: W.dayList(cur, msgL), e: B.plan(cur.days) ? "Season" : msgL === "en" ? "month" : "bulan", s: t(cur.show === "pct" ? "mP" : "mS", null, msgL) };
    if (msgK === "remind" && full.now && full.now.season.cur >= 0) { const s = full.now.season, r = s.rounds[s.cur]; nx = s.rounds[s.cur + 1]; v.a = W.dayName(r); v.d = nx || s.next ? "Day " + (nx ? W.dayName(nx) : s.next) : t(C ? "mEndC" : "mEnd", null, msgL); return t("mRemind", v, msgL); }
    return t(C ? "mInvC" : "mInvite", v, msgL);
  }
  // which coach a member is under: they type it when they join, any coach can fix it here
  function underSel(m) {
    const l = ["Kimi"].concat(ctx.db().coaches.filter(function (c) { return String(c.active) !== "no" && !/^(semua|all)\b/i.test(c.name); }).map(function (c) { return c.name; })).map(function (n) { return W.coachFull(n) || n; }), u = W.coachFull(m.under) || m.under || "";
    ((full[month] && full[month].members) || []).forEach(function (x) { const n = W.coachFull(x.under); if (n && l.indexOf(n) < 0) l.push(n); });   // coaches the members typed
    if (u && l.indexOf(u) < 0) l.push(u);
    return '<select class="und" data-u="' + esc(m.key) + '" aria-label="' + t("thU") + " " + esc(m.name) + '"><option value="">' + t("noU") + "</option>" + l.map(function (n) { return '<option value="' + esc(n) + '"' + (n === u ? " selected" : "") + ">" + esc(n) + "</option>"; }).join("") + "</select>";
  }
  function paintMsg() { $("gMsg").textContent = msg(); $("gWa").href = "https://wa.me/?text=" + encodeURIComponent(msg()); }
  function render() {
    const b = full[month], s = b && b.season, off = String(cur.active) === "no", focus = document.activeElement && document.activeElement.closest("#gSet");
    if (focus) return;   // don't redraw while the coach is typing in the settings
    const C = isC(cur), rd = s && s.cur >= 0 ? s.rounds[s.cur] : null;
    let h = '<button class="pill back" type="button" id="gBack">' + t("back") + '</button><div class="card"><div class="wkrow" style="align-items:center"><h2>' + esc(cur.name) + "</h2>" + (off ? '<span class="tag r">' + t("closed") + "</span>" : "") + "</div>";
    h += '<p class="sm mut" style="margin:6px 0 0">' + (C ? t("chDays", { d: dmy(cur.start) }) + (s && s.cur >= 0 ? " · " + (s.over ? t("chOver") : t("round", { d: W.dayName(rd) }) + " · " + t("filled", { a: b.filled, b: b.members.length })) : "") : s && month === "now" ? (s.part ? W.period(s, L()) + " · " : "") + (s.cur < 0 ? t("starts", { d: W.dayFmt(s.start, cur, L()) }) : t("round", { d: rd.day }) + " · " + t("filled", { a: b.filled, b: b.members.length })) : "") + "</p>";
    h += '<h3 style="margin-top:16px">' + t(C ? "chLink" : "link") + '</h3><div class="linkbox">' + esc(link(msgL)) + '</div><div class="msgs">' + seg("gMsgK", [["invite", t("invite")], ["remind", t("remind")]], msgK) + seg("gMsgL", [["ms", "BM"], ["en", "English"]], msgL) + '</div><div class="prep" id="gMsg"></div><div class="grid2"><button class="btn y" type="button" id="gCopy">' + t("copy") + '</button><a class="btn" style="text-align:center;text-decoration:none" id="gWa" target="_blank" rel="noopener">' + t("wa") + "</a></div>" +
      '<details id="gSet" style="margin-top:16px"><summary style="cursor:pointer;font-weight:700">' + t(C ? "chSet" : "settings") + '</summary><form id="gEdit" autocomplete="off">' + (C ? chFields(cur, "c") : fields(cur)) + '<div class="grid2"><button class="btn ghost" type="button" id="gClose">' + t(off ? "open" : C ? "chClose" : "close") + '</button><button class="btn" type="submit">' + t("save") + '</button></div><div class="saved" id="gOut"></div></form></details></div>';
    const own = !!B.plan(cur.days), tog = C ? "" : '<div class="mini" style="max-width:240px">' + seg("gMonth", own ? W.seasonTabs(B.season(cur, W.iso()), L()) : [["now", t("now")], ["prev", t("prev")]], month) + "</div>";
    if (!b) h += '<div class="card">' + tog + '<div class="empty">…</div></div>';
    else {
      const miss = month === "now" && s.cur >= 0 && !off && !(C && s.over) ? b.members.filter(function (m) { return !m.done[s.cur]; }) : null;
      if (miss && b.members.length) h += '<div class="card"><h3>' + (miss.length ? t("missH", { n: miss.length, d: W.dayName(rd) }) : t("allIn")) + "</h3>" + miss.map(function (m) { return '<div class="row-act"><div><b>' + esc(m.name) + "</b></div>" + ctx.waBtn(m, t("mOne", { n: m.short, g: cur.name, d: W.dayName(rd), l: base("?k=" + m.key) })) + "</div>"; }).join("") + "</div>";
      const pos = {}; b.boards.w.forEach(function (x) { pos[x.key] = x.pos; });
      const rows = b.members.slice().sort(function (x, y) { return (pos[x.key] || 999) - (pos[y.key] || 999) || (y.w ? y.w.pct : -99) - (x.w ? x.w.pct : -99); }).map(function (m) {
        const cell = function (v, u) { return v ? '<b style="font-size:17px;white-space:nowrap">' + sg(v.diff, u) + "</b><div>" + v.from + " → " + v.to + "</div>" + sg(-v.pct, "%") : "–"; };
        const flag = m.fast ? t("fast") : m.why ? t(m.why) : "";
        return '<tr><td class="disp c-p" style="color:var(--yel)">' + (pos[m.key] || "") + '</td><td class="c-n"><a href="#" data-c="' + esc(m.key) + '">' + esc(m.name) + "</a>" + (flag ? '<div style="color:' + (m.fast ? "#ff8a8a" : "var(--mut)") + '">' + flag + "</div>" : "") + '</td><td class="c-w">' + (m.w ? cell(m.w, " kg") : m.last ? m.last.weight + " kg" : "–") + '</td><td class="c-u">' + underSel(m) + '</td><td class="c-s" data-l="' + t("thS") + '">' + cell(m.s, " cm") + '</td><td class="c-t" data-l="' + t("thT") + '">' + (m.t ? cell(m.t, " kg") : "–") + '</td><td class="c-c" data-l="' + t("thR") + '">' + m.count + "/" + s.rounds.length + '</td><td class="c-a"><button class="pill po" type="button" data-po="' + esc(m.key) + '">' + ctx.t("poster") + '</button> <button class="pill" type="button" data-rm="' + esc(m.key) + '">' + t(C ? "chOut" : "remove") + "</button></td></tr>";
      }).join("");
      if (C && !off) h += '<details class="card" id="cAdd" style="max-width:640px"' + (b.members.length ? "" : " open") + "></details>";
      h += '<div class="card"><div class="wkrow" style="align-items:center;margin-bottom:8px"><h3 style="margin:0">' + t("tblH") + "</h3>" + tog + "</div>" + (rows ? '<div class="scroll"><table class="t nw mt"><tr><th></th><th>' + [t("thName"), t("thW"), t("thU"), t("thS"), t("thT"), t("thR"), t("thF")].join("</th><th>") + "</th></tr>" + rows + "</table></div>" : '<div class="empty">' + t(C ? "chNone" : "noM") + "</div>") + "</div>";
      h += '<div class="card" style="max-width:560px"><h3>' + t("share") + "</h3>" + (b.boards.w.length || b.boards.s.length ? seg("gImg", [["w", t("kw")], ["s", t("ks")]], imgK) + '<canvas id="gCv" width="1080" height="1350" style="width:100%;border-radius:12px;margin-top:12px;border:1px solid #333"></canvas><div class="grid2"><button class="btn y" type="button" id="gShare">' + t("send") + '</button><button class="btn ghost" type="button" id="gDl">' + t("dl") + "</button></div>" : '<div class="empty">' + t("noRank") + "</div>") + "</div>";
      if (b.boards.w.length || b.boards.s.length) h += '<div class="card" style="max-width:560px"><h3>' + t("vid") + '</h3><div id="gVid"></div></div>';
    }
    $("grpBox").innerHTML = h;
    $("gBack").onclick = list;
    paintMsg();
    onSeg("gMsgK", function (v) { msgK = v; paintMsg(); }); onSeg("gMsgL", function (v) { msgL = v; document.querySelector("#grpBox .linkbox").textContent = link(msgL); paintMsg(); if ($("gCv")) draw(); });
    $("gCopy").onclick = function () { const x = this; navigator.clipboard.writeText(msg()).then(function () { x.textContent = t("copied"); setTimeout(function () { x.textContent = t("copy"); }, 1500); }); };
    if (C) { onSeg("cW", function () {}); addBox(); } else bindFields();
    const save = function (d) { return W.api({ action: "editGroup", pin: ctx.pin(), g: cur.code, data: d }).then(function (r) { if (!r || !r.ok) throw 0; return ctx.reload(); }).then(function () { document.activeElement.blur(); openG(cur.code); }).catch(function () { $("gOut").textContent = t("err"); }); };
    $("gEdit").onsubmit = function (e) { e.preventDefault(); const v = C ? chValues("c") : values(); if (v) save(v); else $("gOut").textContent = t("eDays"); };
    $("gClose").onclick = function () { save({ active: off ? "yes" : "no" }); };
    if ($("gMonth")) onSeg("gMonth", function (v) { month = v; render(); if (!full[v]) fetchB(); });
    $("grpBox").querySelectorAll("[data-c]").forEach(function (a) { a.onclick = function (e) { e.preventDefault(); ctx.openClient(a.dataset.c); }; });
    $("grpBox").querySelectorAll("[data-po]").forEach(function (x) { x.onclick = function () { ctx.poster(x.dataset.po, function () { ctx.show("grpView"); }); }; });
    $("grpBox").querySelectorAll("[data-u]").forEach(function (x) { x.onchange = function () {
      x.disabled = true; x.classList.remove("bad");
      W.api({ action: "editClient", pin: ctx.pin(), key: x.dataset.u, data: { under: x.value } }).then(function (r) { if (!r || !r.ok) throw 0; x.disabled = false; Object.keys(full).forEach(function (k) { full[k] && full[k].members.forEach(function (m) { if (m.key === x.dataset.u) m.under = x.value; }); }); }).catch(function () { x.disabled = false; x.classList.add("bad"); });
    }; });
    $("grpBox").querySelectorAll("[data-rm]").forEach(function (x) { x.onclick = function () {
      if (x.dataset.ok !== "1") { x.dataset.ok = "1"; x.textContent = t("sure"); setTimeout(function () { x.dataset.ok = ""; x.textContent = t(C ? "chOut" : "remove"); }, 4000); return; }
      x.disabled = true; if (C) return void member([x.dataset.rm], false).catch(function () { x.disabled = false; x.textContent = t("err"); });
      W.api({ action: "editClient", pin: ctx.pin(), key: x.dataset.rm, data: { group: "" } }).then(ctx.reload).then(function () { full = {}; fetchB(); });
    }; });
    if ($("gVid")) videoBox($("gVid"), function () {
      const by = {}; b.members.forEach(function (m) { by[m.key] = m; });
      return { title: cur.name, kind: imgK, m: b.season.month, part: b.season.part, key: b.season.key, rows: b.boards[imgK].map(function (x) { const m = by[x.key]; return { pos: x.pos, name: m.short, pct: x.pct, diff: cur.show === "pct" ? null : m[imgK].diff }; }) };
    }, function () { return msgL; }, function (v) { imgK = v; draw(); $("gImg").querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x.dataset.v === v); }); });
    if ($("gCv")) {
      onSeg("gImg", function (v) { imgK = v; draw(); });
      const name = function () { return "TPFM-ranking-" + (b.season.key || b.season.month) + ".png"; };
      $("gDl").onclick = function () { const a = document.createElement("a"); a.download = name(); a.href = $("gCv").toDataURL("image/png"); a.click(); };
      $("gShare").onclick = function () { $("gCv").toBlob(function (bl) { const fl = new File([bl], name(), { type: "image/png" }); if (navigator.canShare && navigator.canShare({ files: [fl] })) navigator.share({ files: [fl] }).catch(function () {}); else $("gDl").click(); }, "image/png"); };
      (document.fonts ? Promise.all([document.fonts.load("italic 80px Anton"), document.fonts.load('italic 800 40px "Barlow Condensed"'), document.fonts.load("700 40px Inter"), document.fonts.load("800 40px Inter"), ctx.logoReady]) : ctx.logoReady).then(draw, draw);
    }
  }

  // ---------- leaderboard picture (1080x1350, taller when places are shared) ----------
  function draw() {
    const cv = $("gCv"), b = full[month]; if (!cv || !b) return;
    const l = msgL, en = l === "en", g = cv.getContext("2d"), an = function (s) { return "italic 400 " + s + "px Anton, Impact, sans-serif"; }, mn = function (s, w) { return (w || 700) + " " + s + "px Inter, Arial, sans-serif"; };
    const cut = function (s, max) { s = String(s); if (g.measureText(s).width <= max) return s; while (s && g.measureText(s + "…").width > max) s = s.slice(0, -1); return s + "…"; };
    const top = b.boards[imgK].filter(function (x) { return x.pos <= 10; });
    // room for the rows: gold 140, silver and bronze 100, Top 10 72
    const H = Math.max(1350, 308 + top.reduce(function (a, x) { return a + (x.pos === 1 ? 150 : x.pos <= 3 ? 110 : 79); }, 0) + 105);
    cv.height = H; g.textAlign = "left"; g.fillStyle = "#0b0b0b"; g.fillRect(0, 0, 1080, H);
    g.save(); g.translate(1080, 0); g.rotate(Math.PI / 4.2); g.fillStyle = "#fff"; g.fillRect(-40, 60, 520, 34); g.fillStyle = "#ED1C24"; g.fillRect(-40, 104, 520, 34); g.restore();
    ctx.brand(g, 44, 72);
    let ts = 84; do g.font = an(ts); while (g.measureText(cur.name.toUpperCase()).width > 860 && (ts -= 4) > 56);   // a long name gets smaller before it gets cut
    g.fillStyle = "#fff"; g.fillText(cut(cur.name.toUpperCase(), 860), 66, 210);
    const mon = isC(cur) ? "Day 1 – Day 6" : W.period(b.season, l), it = b.season.part;
    g.font = an(42); g.fillStyle = "#FF5A60"; g.fillText(((imgK === "w" ? (en ? "Weight, % lost" : "Berat, % turun") : (en ? "Size, % lost" : "Ukuran, % turun")) + " · " + mon).toUpperCase(), 70, 276);
    const by = {}; b.members.forEach(function (m) { by[m.key] = m; });
    const kg = cur.show !== "pct", bc = function (z) { return 'italic 800 ' + z + 'px "Barlow Condensed", Inter, sans-serif'; }, dk = "#141008";
    let y = 308;
    top.forEach(function (x) {
      const m = by[x.key], v = m[imgK], p = x.pos, medal = p <= 3, one = p === 1, rh = one ? 140 : medal ? 100 : 72, name = m.short.toUpperCase();
      const w = 960, X = 60, my = y + rh / 2, pct = "−" + x.pct.toFixed(1) + "%", sub = imgK === "w" ? v.from + " → " + v.to + " kg" : (en ? "5 measurements added up" : "jumlah 5 ukuran"), dif = sg(v.diff, imgK === "w" ? " kg" : " cm");
      ctx.roundRect(g, X, y, w, rh, 16); g.fillStyle = medal ? window.WDTVideo.metal(g, p, X, y, w, rh) : "#241315"; g.fill();
      if (medal) {
        const z = one ? 1 : .72; g.textAlign = "center"; g.fillStyle = dk; g.font = an(118 * z); g.fillText(p, 126, my + 48 * z);
        g.textAlign = "left"; g.font = an(62 * z); g.fillText(cut(name, 480), 206, my + (kg ? 4 : 24) * z); if (kg) { g.font = mn(one ? 34 : 29, 700); g.fillText(sub, 206, my + (one ? 50 : 38)); }
        g.textAlign = "right"; g.font = an((kg ? 74 : 66) * z); g.fillText(kg ? dif : pct, 990, my + (kg ? 8 : 24) * z); if (kg) { g.font = mn(one ? 37 : 31, 800); g.fillText(pct, 990, my + (one ? 53 : 39)); }
      } else {
        g.save(); g.clip(); g.fillStyle = "#ED1C24"; g.beginPath(); g.moveTo(60, y); g.lineTo(182, y); g.lineTo(158, y + rh); g.lineTo(60, y + rh); g.fill(); g.restore();
        g.textAlign = "center"; g.fillStyle = "#fff"; g.font = an(44); g.fillText(p, 113, my + 17); g.textAlign = "left"; g.font = bc(42); g.fillText(cut(name, 290), 206, my + 14);
        if (kg && imgK === "w") { g.fillStyle = "#d6d6d6"; g.font = mn(26, 600); g.fillText(sub, 498, my + 11); }
        g.textAlign = "right"; if (kg) { g.fillStyle = "#fff"; g.font = bc(58); g.fillText(dif, 884, my + 20); }
        g.fillStyle = kg ? "#ffc9cb" : "#fff"; g.font = bc(kg ? 40 : 46); g.fillText(pct, 996, my + (kg ? 14 : 16));
      }
      y += rh + (medal ? 10 : 7);
    });
    g.textAlign = "left";
    if (!top.length) { g.fillStyle = "#9a9a9a"; g.font = mn(34); g.fillText(en ? "No numbers for this ranking yet." : "Belum ada nombor untuk ranking ini.", 70, 400); }
    g.fillStyle = "#9a9a9a"; g.font = mn(24, 600); g.fillText(en ? "Counted from the first check-in of the " + (isC(cur) ? "challenge" : it ? "season" : "month") + ". Results differ for everyone." : "Dikira dari check-in pertama " + (isC(cur) ? "cabaran" : it ? "Season" : "bulan") + " ini. Hasil setiap orang berbeza.", 70, H - 60);
    g.font = mn(26); g.fillText("#TEAMPOWERFITMALAYSIA", 70, H - 24); g.textAlign = "right"; g.fillText(cur.name, 1010, H - 24); g.textAlign = "left";
  }
  return { open: list, refresh: function () { if (cur) { cur = groups().filter(function (g) { return g.code === cur.code; })[0]; if (!cur) return list(); full = {}; fetchB(); } else list(); }, relang: function () { if (cur) { msgL = L(); render(); } else list(); } };
};
