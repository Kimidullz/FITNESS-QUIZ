/* WDT coach page: group challenge. Make a group, get one link for the WhatsApp group, see everyone's numbers, share the leaderboard. */
window.WDTGroups = function (ctx) {
  const W = window.WDT, B = window.WDTBoard, esc = W.esc, $ = ctx.$;
  const T = {
    ms: {
      h: "Group coaching", allH: "Semua group bersama", allP: "Ahli pun nampak yang ni, dengan nama pendek. Ada juga dalam Google Sheet, tab Semua Group.", avg: "Purata setiap group", thG: "Group", top: "Paling banyak turun", noAll: "Ranking keluar bila ahli dah isi 2 check-in.", p: "Satu link untuk satu group WhatsApp. Ahli isi sendiri, ranking kira sendiri ikut % setiap bulan.", none: "Belum ada group. Buat satu kat bawah.", members: "{n} ahli", closed: "tutup", newH: "Buat group baru",
      name: "Nama group", namePh: "Contoh: Hybrid Coaching E", start: "Kira mula dari bulan", startP: "Nombor lama ahli dari bulan ni ke atas masuk ranking.", every: "Check-in setiap", days: "{n} hari", show: "Ahli lain nampak", showkg: "Berat dan %", showpct: "% je", make: "Buat group, dapatkan link", save: "Simpan", saved: "Dah simpan", err: "Tak dapat simpan. Cuba lagi.", old: "Sheet script belum update. Paste script baru dulu.",
      back: "‹ Semua group", backC: "‹ Semua klien", link: "Link untuk group WhatsApp", invite: "Mesej jemputan", remind: "Mesej peringatan", copy: "Salin", copied: "Dah salin", wa: "WhatsApp", settings: "Tukar setting group", close: "Tutup group ni", open: "Buka semula",
      round: "Day {d}", starts: "Mula {d}", over: "Bulan ni dah habis", filled: "{a} daripada {b} dah isi", missH: "Belum isi Day {d} ({n})", allIn: "Semua dah isi.", now: "Bulan ni", prev: "Bulan lepas",
      tblH: "Semua ahli (coach je nampak)", thName: "Ahli", thU: "Coach", noU: "Belum pilih", thW: "Berat", thS: "5 ukuran", thR: "Isi", thF: "", fast: "Turun laju, semak nombor atau tanya dia", low: "Berat dah rendah, tak masuk ranking", gain: "Program naik berat, tak masuk ranking", remove: "Keluarkan", sure: "Betul?", noM: "Belum ada ahli. Hantar link dalam group WhatsApp.",
      share: "Gambar ranking untuk group", kw: "Berat", ks: "Ukuran", send: "Kongsi", dl: "Simpan gambar", noRank: "Ranking keluar bila ahli dah isi 2 check-in.",
      mInvite: "Hai semua, ini link {g}.\n\n1. Tekan: {l}\n2. Isi nama dan berat anda. Seminit sahaja. Ukuran badan tidak wajib.\n3. Pada {n}, tekan link yang sama dan isi nombor baharu.\n\nRanking dikira mengikut % turun sehingga hujung bulan. Ahli semua group boleh melihat nama pendek{s} anda. Ada nombor untuk Day yang sudah lepas? Tekan Day itu dalam app dan isi.",
      mS: ", berat dan %", mP: " dan %", mRemind: "Hai semua, tiba masa untuk check-in Day {a}. Sila isi sebelum {d}:\n{l}\n\nTimbang pada waktu pagi, sebelum makan. Seminit sahaja.", mEnd: "bulan ini tamat", mOne: "Hai {n}, check-in Day {d} {g} anda belum diterima. Sila tekan link ini, seminit sahaja:\n{l}"
    },
    en: {
      h: "Group coaching", allH: "All groups together", allP: "Members see this too, with short names. It's also in the Google Sheet, tab Semua Group.", avg: "Average per group", thG: "Group", top: "Lost the most", noAll: "The ranking shows up once members have done 2 check-ins.", p: "One link for one WhatsApp group. Members fill it in themselves, and the ranking works out the % each month.", none: "No groups yet. Make one below.", members: "{n} members", closed: "closed", newH: "Make a new group",
      name: "Group name", namePh: "Example: Hybrid Coaching E", start: "Count from month", startP: "Members' older numbers from this month on count in the ranking.", every: "Check in every", days: "{n} days", show: "Other members see", showkg: "Weight and %", showpct: "% only", make: "Make the group, get the link", save: "Save", saved: "Saved", err: "Couldn't save. Try again.", old: "The Sheet script isn't updated yet. Paste the new script first.",
      back: "‹ All groups", backC: "‹ All clients", link: "Link for the WhatsApp group", invite: "Invite message", remind: "Reminder message", copy: "Copy", copied: "Copied", wa: "WhatsApp", settings: "Change group settings", close: "Close this group", open: "Open it again",
      round: "Day {d}", starts: "Starts {d}", over: "This month is finished", filled: "{a} of {b} done", missH: "Day {d} not filled in yet ({n})", allIn: "Everyone has filled it in.", now: "This month", prev: "Last month",
      tblH: "All members (coaches only)", thName: "Member", thU: "Coach", noU: "Not chosen", thW: "Weight", thS: "5 sizes", thR: "Done", thF: "", fast: "Dropping fast, check the number or ask them", low: "Weight is already low, not ranked", gain: "Weight gain program, not ranked", remove: "Remove", sure: "Sure?", noM: "No members yet. Send the link in the WhatsApp group.",
      share: "Ranking picture for the group", kw: "Weight", ks: "Size", send: "Share", dl: "Save image", noRank: "The ranking shows up once members have done 2 check-ins.",
      mInvite: "Hi everyone, here's the link for {g}.\n\n1. Tap: {l}\n2. Fill in your own name and weight. It takes a minute. Body measurements are optional.\n3. On {n}, tap the same link and add your new numbers.\n\nThe ranking goes by % lost, counted until the end of the month. Members of all groups see your short name{s}. Got numbers for a Day that has passed? Tap that Day in the app and fill it in.",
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
  function seg(id, opts, on) { return '<div class="gseg" id="' + id + '">' + opts.map(function (o) { return '<button type="button" data-v="' + esc(o[0]) + '" class="' + (String(o[0]) === String(on) ? "on" : "") + '">' + esc(o[1]) + "</button>"; }).join("") + "</div>"; }
  function onSeg(id, fn) { $(id).onclick = function (e) { const b = e.target.closest("button"); if (!b) return; this.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); }); fn(b.dataset.v); }; }

  function months(on) {   // 5 months back to 2 ahead, always from Day 1
    const l = []; for (let i = -5; i <= 2; i++) { const d = W.parse(W.iso().slice(0, 7) + "-01"); d.setMonth(d.getMonth() + i); l.push(W.iso(d)); }
    if (l.indexOf(on) < 0) l.push(on);
    return l.sort().map(function (d) { return '<option value="' + esc(d) + '"' + (d === on ? " selected" : "") + ">" + esc(W.month(d, L()) + " " + d.slice(0, 4)) + (d.slice(8) === "01" ? "" : " · Day " + (+d.slice(8))) + "</option>"; }).join("");
  }
  function dayList(n, l) { const a = B.season({ start: "2027-01-01", every: n }, "2027-01-01").rounds.map(function (r) { return r.day; }), z = a.pop(); return "Day " + a.join(", ") + (l === "en" ? " and " : " dan ") + z; }
  function fields(g) {
    f = { every: String(g ? g.every : 5), show: g ? g.show : "kg" };
    const ev = ["3", "5", "7", "10"]; if (ev.indexOf(f.every) < 0) ev.push(f.every);
    return '<label class="f" for="gName">' + t("name") + '</label><input id="gName" maxlength="40" required placeholder="' + esc(t("namePh")) + '" value="' + esc(g ? g.name : "") + '">' +
      '<label class="f" for="gStart">' + t("start") + '</label><select id="gStart">' + months(g ? String(g.start).slice(0, 10) : W.iso().slice(0, 7) + "-01") + '</select><div class="ftxt">' + t("startP") + "</div>" +
      '<label class="f">' + t("every") + "</label>" + seg("gEvery", ev.map(function (n) { return [n, t("days", { n: n })]; }), f.every) +
      '<label class="f">' + t("show") + "</label>" + seg("gShow", [["kg", t("showkg")], ["pct", t("showpct")]], f.show);
  }
  function bindFields() { onSeg("gEvery", function (v) { f.every = v; }); onSeg("gShow", function (v) { f.show = v; }); }
  function values() { return { name: $("gName").value.trim(), start: $("gStart").value, every: +f.every, show: f.show }; }

  function prevMonth() { const d = W.parse(W.iso().slice(0, 7) + "-01"); d.setMonth(d.getMonth() - 1); return W.iso(d).slice(0, 7); }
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
      const l = a.boards[allK].slice(0, 20);
      h += l.length ? '<ol class="rks">' + l.map(function (x) { const m = by[x.key], v = m[allK]; return '<li class="rk' + (x.pos <= 3 ? " t3" : "") + '"><b class="pos">' + x.pos + '</b><div class="nm"><b>' + esc(m.name) + "</b><small>" + esc(m.group) + '</small></div><div class="pc"><b>−' + x.pct.toFixed(1) + "%</b><small>" + sg(v.diff, allK === "w" ? " kg" : " cm") + "</small></div></li>"; }).join("") + "</ol>" : '<div class="empty">' + t("noAll") + "</div>";
    }
    el.innerHTML = h;
    onSeg("aMonth", function (v) { allM = v; paintAll(); if (!allB[v]) loadAll(); });
    if ($("aKind")) onSeg("aKind", function (v) { allK = v; paintAll(); });
  }

  // ---------- list of groups ----------
  function list() {
    cur = null;
    const n = function (g) { return ctx.db().clients.filter(function (c) { return c.group === g.code && String(c.active) !== "no"; }).length; };
    $("grpBox").innerHTML = '<button class="pill back" type="button" id="gBack">' + t("backC") + '</button><div class="card" style="max-width:640px"><h2>' + t("h") + '</h2><p class="sm mut">' + t("p") + "</p>" +
      (groups().length ? groups().map(function (g) { return '<div class="row-act"><div><b>' + esc(g.name) + '</b>' + (String(g.active) === "no" ? ' <span class="tag r">' + t("closed") + "</span>" : "") + '<div class="why">' + t("members", { n: n(g) }) + '</div></div><button class="pill" type="button" data-g="' + esc(g.code) + '">' + ctx.t("openC") + "</button></div>"; }).join("") : '<div class="empty">' + t("none") + "</div>") + "</div>" +
      (groups().length ? '<div class="card" id="gAll" style="max-width:640px"></div>' : "") +
      '<form class="card" id="gForm" autocomplete="off" style="max-width:640px"><h3>' + t("newH") + "</h3>" + fields(null) + '<button class="btn" type="submit" id="gMake">' + t("make") + '</button><div class="saved" id="gOut"></div></form>';
    $("gBack").onclick = ctx.home;
    $("grpBox").querySelectorAll("[data-g]").forEach(function (b) { b.onclick = function () { openG(b.dataset.g); }; });
    bindFields();
    $("gForm").onsubmit = function (e) {
      e.preventDefault(); $("gMake").disabled = true; $("gOut").textContent = "";
      const fail = function (m) { $("gMake").disabled = false; $("gOut").textContent = m; };
      W.api({ action: "addGroup", pin: ctx.pin(), data: values() }).then(function (r) {
        if (!r || !r.ok) return fail(t(r && (r.error === "admin" || r.error === "unknown action" || /setup/.test(r.error)) ? "old" : "err"));
        return ctx.reload().then(function () { openG(r.code); });
      }).catch(function () { fail(t("err")); });
    };
    ctx.show("grpView");
    allB = {}; paintAll(); loadAll();
  }

  // ---------- one group ----------
  function openG(code) {
    cur = groups().filter(function (g) { return g.code === code; })[0]; if (!cur) return list();
    full = {}; month = "now"; msgL = L(); msgK = "invite"; render(); ctx.show("grpView"); fetchB();
  }
  function fetchB() {
    const c = cur, want = month, body = { action: "groupBoard", pin: ctx.pin(), g: c.code };
    if (want === "prev") body.month = prevMonth();
    return W.api(body).then(function (r) { if (r && r.ok && cur === c) { full[want] = r.full; if (month === want) render(); } }).catch(function () {});
  }
  function msg() {
    const v = { g: cur.name, l: link(msgL), n: dayList(cur.every, msgL), s: t(cur.show === "pct" ? "mP" : "mS", null, msgL) };
    if (msgK === "remind" && full.now && full.now.season.cur >= 0) { const s = full.now.season, r = s.rounds[s.cur]; nx = s.rounds[s.cur + 1]; v.a = r.day; v.d = nx ? "Day " + nx.day : t("mEnd", null, msgL); return t("mRemind", v, msgL); }
    return t("mInvite", v, msgL);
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
    const rd = s && s.cur >= 0 ? s.rounds[s.cur] : null;
    let h = '<button class="pill back" type="button" id="gBack">' + t("back") + '</button><div class="card"><div class="wkrow" style="align-items:center"><h2>' + esc(cur.name) + "</h2>" + (off ? '<span class="tag r">' + t("closed") + "</span>" : "") + "</div>";
    h += '<p class="sm mut" style="margin:6px 0 0">' + (s && month === "now" ? (s.cur < 0 ? t("starts", { d: W.dayFmt(s.start, cur.every, L()) }) : t("round", { d: rd.day }) + " · " + t("filled", { a: b.filled, b: b.members.length })) : "") + "</p>";
    h += '<h3 style="margin-top:16px">' + t("link") + '</h3><div class="linkbox">' + esc(link(msgL)) + '</div><div style="margin-top:10px;display:grid;gap:6px">' + seg("gMsgK", [["invite", t("invite")], ["remind", t("remind")]], msgK) + seg("gMsgL", [["ms", "BM"], ["en", "English"]], msgL) + '</div><div class="prep" id="gMsg"></div><div class="grid2"><button class="btn y" type="button" id="gCopy">' + t("copy") + '</button><a class="btn" style="text-align:center;text-decoration:none" id="gWa" target="_blank" rel="noopener">' + t("wa") + "</a></div>" +
      '<details id="gSet" style="margin-top:16px"><summary style="cursor:pointer;font-weight:700">' + t("settings") + '</summary><form id="gEdit" autocomplete="off">' + fields(cur) + '<div class="grid2"><button class="btn ghost" type="button" id="gClose">' + t(off ? "open" : "close") + '</button><button class="btn" type="submit">' + t("save") + '</button></div><div class="saved" id="gOut"></div></form></details></div>';
    const tog = '<div class="mini" style="max-width:240px">' + seg("gMonth", [["now", t("now")], ["prev", t("prev")]], month) + "</div>";
    if (!b) h += '<div class="card">' + tog + '<div class="empty">…</div></div>';
    else {
      const miss = month === "now" && s.cur >= 0 && !off ? b.members.filter(function (m) { return !m.done[s.cur]; }) : null;
      if (miss && b.members.length) h += '<div class="card"><h3>' + (miss.length ? t("missH", { n: miss.length, d: rd.day }) : t("allIn")) + "</h3>" + miss.map(function (m) { return '<div class="row-act"><div><b>' + esc(m.name) + "</b></div>" + ctx.waBtn(m, t("mOne", { n: m.short, g: cur.name, d: rd.day, l: base("?k=" + m.key) })) + "</div>"; }).join("") + "</div>";
      const pos = {}; b.boards.w.forEach(function (x) { pos[x.key] = x.pos; });
      const rows = b.members.slice().sort(function (x, y) { return (pos[x.key] || 999) - (pos[y.key] || 999) || (y.w ? y.w.pct : -99) - (x.w ? x.w.pct : -99); }).map(function (m) {
        const cell = function (v, u) { return v ? "<b>" + sg(-v.pct, "%") + '</b><div class="mut">' + v.from + " → " + v.to + "</div>" + sg(v.diff, u) : "–"; };
        const flag = m.fast ? t("fast") : m.why ? t(m.why) : "";
        return '<tr><td class="disp" style="color:var(--yel)">' + (pos[m.key] || "") + '</td><td><a href="#" data-c="' + esc(m.key) + '">' + esc(m.name) + "</a>" + (flag ? '<div style="color:' + (m.fast ? "#ff8a8a" : "var(--mut)") + '">' + flag + "</div>" : "") + "</td><td>" + (m.w ? cell(m.w, " kg") : m.last ? m.last.weight + " kg" : "–") + "</td><td>" + underSel(m) + "</td><td>" + cell(m.s, " cm") + "</td><td>" + m.count + "/" + s.rounds.length + '</td><td><button class="pill" type="button" data-rm="' + esc(m.key) + '">' + t("remove") + "</button></td></tr>";
      }).join("");
      h += '<div class="card"><div class="wkrow" style="align-items:center;margin-bottom:8px"><h3 style="margin:0">' + t("tblH") + "</h3>" + tog + "</div>" + (rows ? '<div class="scroll"><table class="t nw"><tr><th></th><th>' + [t("thName"), t("thW"), t("thU"), t("thS"), t("thR"), t("thF")].join("</th><th>") + "</th></tr>" + rows + "</table></div>" : '<div class="empty">' + t("noM") + "</div>") + "</div>";
      h += '<div class="card" style="max-width:560px"><h3>' + t("share") + "</h3>" + (b.boards.w.length || b.boards.s.length ? seg("gImg", [["w", t("kw")], ["s", t("ks")]], imgK) + '<canvas id="gCv" width="1080" height="1350" style="width:100%;border-radius:12px;margin-top:12px;border:1px solid #333"></canvas><div class="grid2"><button class="btn y" type="button" id="gShare">' + t("send") + '</button><button class="btn ghost" type="button" id="gDl">' + t("dl") + "</button></div>" : '<div class="empty">' + t("noRank") + "</div>") + "</div>";
    }
    $("grpBox").innerHTML = h;
    $("gBack").onclick = list;
    paintMsg();
    onSeg("gMsgK", function (v) { msgK = v; paintMsg(); }); onSeg("gMsgL", function (v) { msgL = v; document.querySelector("#grpBox .linkbox").textContent = link(msgL); paintMsg(); if ($("gCv")) draw(); });
    $("gCopy").onclick = function () { const x = this; navigator.clipboard.writeText(msg()).then(function () { x.textContent = t("copied"); setTimeout(function () { x.textContent = t("copy"); }, 1500); }); };
    bindFields();
    const save = function (d) { return W.api({ action: "editGroup", pin: ctx.pin(), g: cur.code, data: d }).then(function (r) { if (!r || !r.ok) throw 0; return ctx.reload(); }).then(function () { document.activeElement.blur(); openG(cur.code); }).catch(function () { $("gOut").textContent = t("err"); }); };
    $("gEdit").onsubmit = function (e) { e.preventDefault(); save(values()); };
    $("gClose").onclick = function () { save({ active: off ? "yes" : "no" }); };
    onSeg("gMonth", function (v) { month = v; render(); if (!full[v]) fetchB(); });
    $("grpBox").querySelectorAll("[data-c]").forEach(function (a) { a.onclick = function (e) { e.preventDefault(); ctx.openClient(a.dataset.c); }; });
    $("grpBox").querySelectorAll("[data-u]").forEach(function (x) { x.onchange = function () {
      x.disabled = true; x.classList.remove("bad");
      W.api({ action: "editClient", pin: ctx.pin(), key: x.dataset.u, data: { under: x.value } }).then(function (r) { if (!r || !r.ok) throw 0; x.disabled = false; Object.keys(full).forEach(function (k) { full[k] && full[k].members.forEach(function (m) { if (m.key === x.dataset.u) m.under = x.value; }); }); }).catch(function () { x.disabled = false; x.classList.add("bad"); });
    }; });
    $("grpBox").querySelectorAll("[data-rm]").forEach(function (x) { x.onclick = function () {
      if (x.dataset.ok !== "1") { x.dataset.ok = "1"; x.textContent = t("sure"); setTimeout(function () { x.dataset.ok = ""; x.textContent = t("remove"); }, 4000); return; }
      x.disabled = true; W.api({ action: "editClient", pin: ctx.pin(), key: x.dataset.rm, data: { group: "" } }).then(ctx.reload).then(function () { full = {}; fetchB(); });
    }; });
    if ($("gCv")) {
      onSeg("gImg", function (v) { imgK = v; draw(); });
      const name = function () { return "WDT-ranking-" + b.season.month + ".png"; };
      $("gDl").onclick = function () { const a = document.createElement("a"); a.download = name(); a.href = $("gCv").toDataURL("image/png"); a.click(); };
      $("gShare").onclick = function () { $("gCv").toBlob(function (bl) { const fl = new File([bl], name(), { type: "image/png" }); if (navigator.canShare && navigator.canShare({ files: [fl] })) navigator.share({ files: [fl] }).catch(function () {}); else $("gDl").click(); }, "image/png"); };
      (document.fonts ? Promise.all([document.fonts.load("italic 80px Anton"), document.fonts.load("700 40px Manrope"), document.fonts.load("800 40px Manrope")]) : Promise.resolve()).then(draw, draw);
    }
  }

  // ---------- leaderboard picture (1080x1350) ----------
  function draw() {
    const cv = $("gCv"), b = full[month]; if (!cv || !b) return;
    const l = msgL, en = l === "en", g = cv.getContext("2d"), an = function (s) { return "italic 400 " + s + "px Anton, Impact, sans-serif"; }, mn = function (s, w) { return (w || 700) + " " + s + "px Manrope, Arial, sans-serif"; };
    const cut = function (s, max) { s = String(s); if (g.measureText(s).width <= max) return s; while (s && g.measureText(s + "…").width > max) s = s.slice(0, -1); return s + "…"; };
    g.textAlign = "left"; g.fillStyle = "#0b0b0b"; g.fillRect(0, 0, 1080, 1350);
    g.save(); g.translate(1080, 0); g.rotate(Math.PI / 4.2); g.fillStyle = "#FFD200"; g.fillRect(-40, 60, 520, 34); g.fillStyle = "#E30613"; g.fillRect(-40, 104, 520, 34); g.restore();
    g.fillStyle = "#fff"; g.font = an(46); g.fillText("WDT", 70, 100);
    g.font = an(84); g.fillStyle = "#fff"; g.fillText(cut(cur.name.toUpperCase(), 860), 66, 210);
    const mon = W.parse(b.season.month + "-01").toLocaleDateString(en ? "en-GB" : "ms-MY", { month: "long", year: "numeric" });
    g.font = an(42); g.fillStyle = "#FFD200"; g.fillText(((imgK === "w" ? (en ? "Weight, % lost" : "Berat, % turun") : (en ? "Size, % lost" : "Ukuran, % turun")) + " · " + mon).toUpperCase(), 70, 276);
    const by = {}; b.members.forEach(function (m) { by[m.key] = m; });
    const top = b.boards[imgK].slice(0, 10), rh = 90, y0 = 318;
    top.forEach(function (x, i) {
      const y = y0 + i * (rh + 4), m = by[x.key], v = m[imgK], hi = x.pos <= 3;
      g.fillStyle = hi ? "#221d05" : "#161616"; ctx.roundRect(g, 60, y, 960, rh, 18); g.fill();
      if (hi) { g.strokeStyle = "#FFD200"; g.lineWidth = 2; g.stroke(); }
      g.textAlign = "center"; g.fillStyle = hi ? "#FFD200" : "#9a9a9a"; g.font = an(hi ? 54 : 42); g.fillText(x.pos, 118, y + (hi ? 65 : 60));
      const kg = cur.show !== "pct";
      g.textAlign = "left"; g.fillStyle = "#fff"; g.font = mn(36, 800); g.fillText(cut(m.short, 440), 180, y + (kg ? 45 : 58));
      if (kg) { g.fillStyle = "#a8a8a8"; g.font = mn(24, 600); g.fillText(imgK === "w" ? v.from + " → " + v.to + " kg" : (en ? "5 measurements added up" : "jumlah 5 ukuran"), 180, y + 76); }
      g.textAlign = "right"; g.fillStyle = hi ? "#FFD200" : "#fff"; g.font = mn(42, 800); g.fillText("−" + x.pct.toFixed(1) + "%", 990, y + (kg ? 48 : 60));
      if (kg) { g.fillStyle = "#a8a8a8"; g.font = mn(24, 600); g.fillText(sg(v.diff, imgK === "w" ? " kg" : " cm"), 990, y + 78); }
    });
    g.textAlign = "left";
    if (!top.length) { g.fillStyle = "#9a9a9a"; g.font = mn(34); g.fillText(en ? "No numbers for this ranking yet." : "Belum ada nombor untuk ranking ni.", 70, 400); }
    g.fillStyle = "#9a9a9a"; g.font = mn(24, 600); g.fillText(en ? "Counted from the first check-in of the month. Results differ for everyone." : "Kira dari check-in pertama bulan ni. Hasil setiap orang berbeza.", 70, 1290);
    g.font = mn(26); g.fillText("#WEDOTRANSFORMATIONS", 70, 1326); g.textAlign = "right"; g.fillText(cur.name, 1010, 1326); g.textAlign = "left";
  }
  return { open: list, relang: function () { if (cur) { msgL = L(); render(); } else list(); } };
};
