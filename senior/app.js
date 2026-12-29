// Senior Eat Clean Challenge: one page for members (?g=CODE) and coaches (?g=CODE&c=CODE). The rules are in core.js.
(function () {
  const Q = new URLSearchParams(location.search), DEMO = Q.has("demo") || !window.SENIOR_API, S = Senior, $ = function (id) { return document.getElementById(id); };
  const G = DEMO ? "DEMO" : String(Q.get("g") || "").toUpperCase(), C = DEMO ? (Q.get("as") === "coach" ? "coach" : "") : Q.get("c") || "", KEY = "senior-" + G;
  const T = {
    ms: { lang: "EN", demo: "Contoh sahaja. Semua nama di sini rekaan.", pre: "Pre", d3: "Day 3", fin: "Final", day: "Day {n}", mid: "Tengah", am: "Pagi {d}", s_now: "Hari ini", bat: "Batch {d}", all: "Semua", or: "atau", bPick: "Pilih batch anda", bPickP: "Setiap batch berlangsung 6 hari. Pilih tarikh batch anda bermula.", bDays: "Timbang: {l}", bStarts: "Batch bermula pada {l}. Setiap batch berlangsung 6 hari.",
      loading: "Sebentar...", nolink: "Link ini tidak lengkap. Sila buka semula link daripada coach anda.", neterr: "Tiada sambungan internet. Sila cuba lagi.", again: "Cuba lagi",
      jT: "Masuk cabaran", jP: "Masukkan nombor telefon anda.", tel: "Nombor telefon", go: "Teruskan", cT: "Masukkan kod anda", cP: "Nombor ini sudah didaftarkan. Kod 6 angka anda ada pada skrin selepas anda masuk kali pertama.", cL: "Kod 6 angka", cNo: "Tiada kod? Sila tanya coach anda.", cMine: "Kod anda", cKeep: "Simpan kod ini. Anda perlukannya jika bertukar telefon. Jangan kongsi dengan orang lain.", newp: "Orang lain, daftar baru", nm: "Nama anda", nmPh: "Contoh: Aminah Yusof", co: "Coach anda", coPh: "Nama penuh coach", join: "Masuk", joinW: "Masuk dan simpan berat",
      see: "Nama dan berat anda boleh dilihat oleh semua yang ada link ini. Nombor telefon anda hanya dilihat oleh coach.", back: "Kembali",
      wT: "Berat {s} anda", wHow: "Timbang pada waktu pagi, sebelum sarapan.", wLate: "Isi berat anda pada pagi {d}.", wNone: "Tiada berat Pre? Sila beritahu coach anda.", save: "Simpan", saving: "Menyimpan...", sure: "{a} kg berbeza {d} kg daripada berat sebelum ini. Jika betul, tekan Simpan sekali lagi.",
      care: "Makan dan minum air seperti dalam pelan. Jika pening atau tidak sihat, sila berhenti dan beritahu coach anda.",
      saved: "Berat {s} sudah disimpan: {a} kg", next: "Seterusnya: {s}, pagi {d}.", soon: "Batch anda bermula pada pagi {d}. Pada pagi itu, timbang berat sebelum sarapan dan isi di sini.", in: "Anda sudah masuk {b}, {n}.", fix: "Betulkan berat", notme: "Bukan {n}?",
      down: "turun", up: "naik", same: "Berat anda sama seperti Pre.", place: "Tempat ke-{p} dalam batch", overT: "Batch anda sudah tamat", overNo: "Cabaran ini sudah tamat.",
      rT: "Kedudukan", rF: "Kedudukan akhir", rBy: "Ikut % berat yang turun", you: "Anda", rNone: "Kedudukan keluar selepas berat Day 3 diisi.", cnt: "{n} orang sudah masuk", only: "Belum Final", onlyO: "Tanpa Final", diff: "Hasil setiap orang berbeza.",
      e_phone: "Sila semak nombor telefon anda.", e_code: "Kod atau nombor telefon tidak betul. Sila cuba lagi.", e_wait: "Terlalu banyak kod yang salah. Sila cuba lagi selepas 10 minit.", e_dup: "Anda sudah masuk. Sila tekan Kembali dan masukkan kod anda.", e_name: "Sila isi nama anda.", e_coach: "Sila isi nama coach anda.", e_weight: "Sila isi berat dalam kg, contohnya 72.5.", e_closed: "Masa untuk berat ini sudah tamat. Sila beritahu coach anda.", e_full: "Cabaran sudah penuh. Sila beritahu coach anda.", e_off: "Sila hubungi coach anda untuk masuk semula.", e_over: "Batch ini sudah tamat. Sila pilih batch lain.", e_batch: "Sila pilih batch anda.", e_nome: "Sila masukkan nombor telefon anda semula.", e_x: "Belum berjaya. Sila cuba lagi.",
      bT: "Untuk coach", bTot: "dah isi", bAll: "Semua ahli ({n})", bNoMiss: "Semua dah isi berat hari ini.", bToday: "Belum isi berat ({n})", bDone: "Dah isi ({n})", bEdit: "Ubah", bWa: "WhatsApp", bInv: "Salin jemputan", bRem: "Salin peringatan", bCopied: "Dah disalin. Tampal dalam group.", bAdd: "Tambah orang", bAddHow: "Untuk yang tak ada telefon sendiri. Nombor telefon boleh dikosongkan.", bOut: "Keluarkan dari cabaran", bOutSure: "Tekan sekali lagi untuk keluarkan {n}", bIn: "Masukkan semula", bGone: "Dikeluarkan ({n})", bNm: "Nama", bCo: "Coach", bNone: "Belum ada orang masuk. Salin jemputan dan hantar dalam group.", bEmpty: "Belum",
      inv: "SENIOR EAT CLEAN CHALLENGE TPFM\n\nTimbang berat 3 kali sahaja, pada waktu pagi:\nPre (Day 1), Day 3 dan Final (Day 6)\n\nPilih satu batch:\n{b}\n\nMasuk dan isi berat anda di sini:\n{l}", rem: "Peringatan Senior Eat Clean Challenge\n\nMasa untuk timbang:\n{b}\n\nTimbang pada waktu pagi sebelum sarapan, kemudian isi berat anda di sini:\n{l}", one: "Hi {n}, berat {s} anda untuk Senior Eat Clean Challenge belum diisi. Boleh isi di sini:\n{l}\n\nJika diminta, kod anda: {c}", bCode: "Kod", bDup: "Orang ini dah masuk." },
    en: { lang: "BM", demo: "Sample only. Every name here is made up.", pre: "Pre", d3: "Day 3", fin: "Final", day: "Day {n}", mid: "Midway", am: "Morning, {d}", s_now: "Today", bat: "Batch {d}", all: "All", or: "or", bPick: "Choose your batch", bPickP: "Each batch runs for 6 days. Choose the date your batch starts.", bDays: "Weigh-ins: {l}", bStarts: "Batches start on {l}. Each batch runs for 6 days.",
      loading: "One moment...", nolink: "This link is not complete. Please open the link from your coach again.", neterr: "No internet connection. Please try again.", again: "Try again",
      jT: "Join the challenge", jP: "Enter your phone number.", tel: "Phone number", go: "Continue", cT: "Enter your code", cP: "This number has already joined. Your 6-number code is on the screen you saw after joining.", cL: "6-number code", cNo: "No code? Please ask your coach.", cMine: "Your code", cKeep: "Keep this code. You need it if you change phones. Do not share it with anyone.", newp: "Someone else, join as new", nm: "Your name", nmPh: "Example: Aminah Yusof", co: "Your coach", coPh: "Coach's full name", join: "Join", joinW: "Join and save weight",
      see: "Everyone with this link can see your name and weight. Only coaches can see your phone number.", back: "Back",
      wT: "Your {s} weight", wHow: "Weigh in the morning, before breakfast.", wLate: "Enter your weight from the morning of {d}.", wNone: "No Pre weight? Please tell your coach.", save: "Save", saving: "Saving...", sure: "{a} kg is {d} kg away from your last weight. If it is right, tap Save again.",
      care: "Eat and drink water as in your plan. If you feel dizzy or unwell, please stop and tell your coach.",
      saved: "{s} weight saved: {a} kg", next: "Next: {s}, on the morning of {d}.", soon: "Your batch starts on the morning of {d}. That morning, weigh yourself before breakfast and enter it here.", in: "You are in {b}, {n}.", fix: "Correct the weight", notme: "Not {n}?",
      down: "lost", up: "gained", same: "Your weight is the same as Pre.", place: "Place {p} in your batch", overT: "Your batch has ended", overNo: "This challenge has ended.",
      rT: "Ranking", rF: "Final ranking", rBy: "By % of weight lost", you: "You", rNone: "The ranking appears after the Day 3 weights are in.", cnt: "{n} people have joined", only: "No Final yet", onlyO: "No Final", diff: "Results differ for everyone.",
      e_phone: "Please check your phone number.", e_code: "The code or phone number is not right. Please try again.", e_wait: "Too many wrong codes. Please try again in 10 minutes.", e_dup: "You have already joined. Please tap Back and enter your code.", e_name: "Please enter your name.", e_coach: "Please enter your coach's name.", e_weight: "Please enter your weight in kg, for example 72.5.", e_closed: "The time for this weight has passed. Please tell your coach.", e_full: "The challenge is full. Please tell your coach.", e_off: "Please contact your coach to join again.", e_over: "This batch has ended. Please choose another one.", e_batch: "Please choose your batch.", e_nome: "Please enter your phone number again.", e_x: "That did not work. Please try again.",
      bT: "For coaches", bTot: "filled in", bAll: "All members ({n})", bNoMiss: "Everyone has filled in today's weight.", bToday: "Weight not in yet ({n})", bDone: "Filled in ({n})", bEdit: "Edit", bWa: "WhatsApp", bInv: "Copy invite", bRem: "Copy reminder", bCopied: "Copied. Paste it in the group.", bAdd: "Add someone", bAddHow: "For people without their own phone. The phone number can stay empty.", bOut: "Take out of the challenge", bOutSure: "Tap again to take out {n}", bIn: "Put back in", bGone: "Taken out ({n})", bNm: "Name", bCo: "Coach", bNone: "Nobody has joined yet. Copy the invite and send it in the group.", bEmpty: "Not yet",
      inv: "TPFM SENIOR EAT CLEAN CHALLENGE\n\nWeigh yourself only 3 times, in the morning:\nPre (Day 1), Day 3 and Final (Day 6)\n\nChoose one batch:\n{b}\n\nJoin and enter your weight here:\n{l}", rem: "Senior Eat Clean Challenge reminder\n\nTime to weigh in:\n{b}\n\nWeigh yourself in the morning before breakfast, then enter your weight here:\n{l}", one: "Hi {n}, your {s} weight for the Senior Eat Clean Challenge is not in yet. You can enter it here:\n{l}\n\nIf the page asks, your code is: {c}", bCode: "Code", bDup: "This person has already joined." }
  };
  let L = Q.get("lang") === "en" || (!Q.get("lang") && get("senior-lang") === "en") ? "en" : "ms", D = null, id = "", step = { at: "phone" }, fixing = false, openId = "", note = "", showCode = false, pick = null;   // pick = the batch whose ranking is shown, 0 = all
  function get(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function put(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }
  const t = function (k, o) { let s = T[L][k] || k; Object.keys(o || {}).forEach(function (x) { s = s.split("{" + x + "}").join(o[x]); }); return s; };
  const esc = function (s) { return String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  const n1 = function (v) { return Number(v).toFixed(1); }, sign = function (v) { return (v < 0 ? "\u2212" : v > 0 ? "+" : "") + n1(Math.abs(v)); };
  const svg = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };   // Lucide
  const TICK = svg('<path d="M20 6 9 17l-5-5"/>'), ARROW = "&#8594;";
  const errText = function (e) { return T[L]["e_" + e] || t("e_x"); };
  const long = function (s) { return fmt(s, { day: "numeric", month: "long", year: "numeric" }); };
  function fmt(s, o) { return new Intl.DateTimeFormat(L === "en" ? "en-GB" : "ms-MY", Object.assign({ timeZone: "UTC" }, o)).format(new Date(String(s).slice(0, 10) + "T00:00:00Z")).replace(/ /g, "\u00a0"); }
  const bt = function (b) { return D.batches[b - 1]; };
  const on = function (b, k, brief) {   // the date of a weigh-in in that batch, for example "4 Januari"
    const n = S.STAGES.filter(function (s) { return s.k === k; })[0].day;
    return fmt(new Date(Date.parse(bt(b).start + "T00:00:00Z") + (n - 1) * 864e5).toISOString(), { day: "numeric", month: brief ? "short" : "long" });
  };
  const bn = function (b, brief) { return t("bat", { d: on(b, "pre", brief) }); };   // "Batch 4 Januari"
  const dates = function (b) { return S.STAGES.map(function (s) { return on(b, s.k, true); }).join(", "); };
  const left = function () { return D.batches.filter(function (x) { return x.day <= S.END; }); };   // batches that are not over
  const view = function () { const v = pick === null ? (D.me ? D.me.batch : 0) : pick; return D.batches.length < 2 ? 1 : v; };
  const link = function () { return location.origin + location.pathname + "?g=" + G + (L === "en" ? "&lang=en" : ""); };

  // ---------- asking the script. Google takes about 30 requests at once, so a busy answer is asked again. Every request here is safe to repeat ----------
  function api(r) {
    r.g = G; if (C) r.c = C; if (id) r.k = id;
    if (DEMO) return Promise.resolve(JSON.parse(JSON.stringify(demo(r))));
    const waits = [1500, 3000, 5000, 8000, 12000]; let turn = 0;
    const go = function () {
      return fetch(window.SENIOR_API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(r) }).then(function (x) { return x.json(); })
        .then(function (x) { if (x.error === "busy" || x.error === "server") throw x; return x; })
        .catch(function (e) { if (turn >= waits.length || !navigator.onLine) return { ok: false, error: e && e.error ? e.error : "net" }; return new Promise(function (ok) { setTimeout(ok, waits[turn++] * (.5 + Math.random())); }).then(go); });
    };
    return go();
  }
  function load() {
    return api({ action: "view" }).then(function (r) {
      if (!r.ok) { if (!D) stop(r.error === "nolink" ? t("nolink") : t("neterr"), r.error !== "nolink"); return; }
      take(r); if (id && !r.me) { id = ""; put(KEY, ""); } draw();
    });
  }
  function take(r) { D = r; }
  function stop(text, again) { $("mine").innerHTML = '<div class="card"><p>' + esc(text) + "</p>" + (again ? '<button type="button" class="btn" data-do="again">' + t("again") + "</button>" : "") + "</div>"; }

  // ---------- drawing ----------
  function draw() {
    document.documentElement.lang = L; $("lang").textContent = t("lang"); $("lang").setAttribute("aria-label", L === "en" ? "BM, Bahasa Melayu" : "EN, English");
    $("demo").hidden = !DEMO; $("demo").textContent = t("demo");
    if (!D) return;
    const me = D.me, b = me ? me.batch : C ? view() : step.at === "join" ? step.batch : D.batches.length < 2 ? 1 : 0, day = b ? bt(b).day : 0, now = b ? S.open(day) : "";
    document.title = D.title; document.querySelector("h1").textContent = D.title;
    $("days").innerHTML = S.STAGES.map(function (s) { const ok = me && me[s.k] !== ""; return '<li class="' + (s.k === now ? "now" : ok ? "done" : "") + '">' + t("day", { n: s.day }) + (ok ? TICK : "") + "<small>" + t(s.k === "d3" ? "mid" : s.k) + "</small>" + (b ? "<small>" + (s.k === now && day === s.day ? t("s_now") : t("am", { d: on(b, s.k, true) })) + "</small>" : "") + "</li>"; }).join("");
    $("mine").innerHTML = me ? mine(me) : C ? "" : !left().length ? '<div class="card"><p>' + t("overNo") + "</p></div>" : joining();
    $("board").innerHTML = board(); if (C && D.boss) boss();
  }
  const kgBox = function (i, v, label) { return '<div class="kg"><input id="' + i + '" inputmode="decimal" autocomplete="off" maxlength="6" value="' + esc(v) + '"' + (label ? ' aria-label="' + esc(label) + '"' : "") + "><span>kg</span></div>"; };
  const three = function (c) { return String(c).replace(/^(\d{3})/, "$1\u00a0"); };   // 482 913
  const secret = function () { return Array.from(crypto.getRandomValues(new Uint8Array(10)), function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); };   // this person's secret id. Asking again with the same one never makes a second person
  function joining() {
    const b = '<p class="err" id="err" role="alert"></p>', l = left(), day = step.batch ? bt(step.batch).day : 0, w = day >= 1;
    if (step.at === "phone") return '<form class="card" data-form="phone"><h2>' + t("jT") + "</h2>" + "<p>" + t("bStarts", { l: l.map(function (x) { return on(x.b, "pre", true); }).join(", ").replace(/, ([^,]*)$/, " " + t("or") + " $1") }) + "</p>" + '<label for="ph">' + t("tel") + '</label><input id="ph" type="tel" inputmode="tel" autocomplete="tel" placeholder="012-345 6789" value="' + esc(step.phone || "") + '">' + b + '<button class="btn">' + t("go") + "</button></form>";
    if (step.at === "code") return '<form class="card" data-form="code"><h2>' + t("cT") + "</h2><p>" + t("cP") + '</p><label for="cd">' + t("cL") + '</label><input id="cd" class="code" inputmode="numeric" autocomplete="off" maxlength="7">' + b + '<button class="btn">' + t("go") + '</button><p class="sm mut">' + t("cNo") + '</p><button type="button" class="btn quiet" data-do="new">' + t("newp") + '</button><button type="button" class="link" data-do="phone">' + t("back") + "</button></form>";
    if (step.at === "batch") return '<div class="card"><h2>' + t("bPick") + "</h2><p>" + t("bPickP") + "</p>" + l.map(function (x) { return '<button type="button" class="btn quiet bat" data-do="batch" data-b="' + x.b + '">' + bn(x.b) + "<small>" + t("bDays", { l: dates(x.b) }) + "</small></button>"; }).join("") + '<button type="button" class="link" data-do="phone">' + t("back") + "</button></div>";
    return '<form class="card" data-form="join"><h2>' + bn(step.batch) + "</h2>" + (w ? "" : "<p>" + t("soon", { d: long(bt(step.batch).start) }) + "</p>") + '<label for="nm">' + t("nm") + '</label><input id="nm" autocomplete="name" maxlength="60" placeholder="' + t("nmPh") + '"><label for="co">' + t("co") + '</label><input id="co" autocomplete="off" maxlength="40" placeholder="' + t("coPh") + '">' +
      (w ? '<label for="kg">' + t("wT", { s: t("pre") }) + "</label>" + kgBox("kg", "") + '<p class="sm mut">' + (day > 2 ? t("wLate", { d: on(step.batch, "pre") }) + " " + t("wNone") : t("wHow")) + "</p>" : "") + b + '<button class="btn">' + t(w ? "joinW" : "join") + '</button><p class="sm mut">' + t("see") + '</p><button type="button" class="link" data-do="' + (l.length > 1 ? "new" : "phone") + '">' + t("back") + "</button></form>";
  }
  function mine(me) {
    const b = me.batch, day = bt(b).day, todo = S.todo(me, day), now = S.open(day), r = S.result(me), k = todo || (fixing && S.may(me, now, day) ? now : ""), pos = S.only(D.board, b).filter(function (x) { return x.me; })[0];
    const notme = '<button type="button" class="link" data-do="notme">' + esc(t("notme", { n: me.name })) + "</button>";
    if (k) return '<form class="card" data-form="save" data-k="' + k + '"><h2>' + t("wT", { s: t(k) }) + '</h2><p class="mut">' + (k === "pre" && day > 2 ? t("wLate", { d: on(b, "pre") }) + " " + t("wNone") : t("wHow")) + "</p>" + kgBox("kg", me[k], t("wT", { s: t(k) })) + '<p class="err" id="err" role="alert"></p><button class="btn">' + t("save") + '</button><p class="sm mut">' + t("care") + "</p>" + notme + "</form>";
    let h = '<div class="card">';
    if (day > S.END) h += "<h3>" + t("overT") + "</h3>";
    if (r) h += (day <= S.END ? '<div class="savedline">' + TICK + "<span>" + t("saved", { s: t(r.at), a: n1(r.to) }) + "</span></div>" : "") + (r.kg ? '<div class="res"><b class="' + (r.kg < 0 ? "good" : "") + '">' + sign(r.kg) + " <i>kg</i></b><em>" + sign(-r.pct) + "%</em>" + (pos ? "<em>" + t("place", { p: pos.pos }) + "</em>" : "") + '</div>' : "") + '<div class="row btw"><span class="mut">' + (r.kg ? n1(r.from) + " " + ARROW + " " + n1(r.to) + " kg" : t("same")) + "</span>" + (showCode ? "" : '<button type="button" class="link" data-do="code">' + t("cMine") + "</button>") + "</div>";
    else if (me.pre !== "") h += '<div class="savedline">' + TICK + "<span>" + t("saved", { s: t("pre"), a: n1(me.pre) }) + "</span></div>";
    else h += '<div class="savedline">' + TICK + "<span>" + esc(t("in", { n: me.name, b: bn(b) })) + "</span></div>";
    const nx = S.STAGES.filter(function (s) { return s.day > day; })[0];
    if (day < 1) h += "<p>" + t("soon", { d: long(bt(b).start) }) + "</p>"; else if (nx) h += "<p>" + t("next", { s: t(nx.k), d: on(b, nx.k) }) + "</p>";
    if (!r || showCode) h += '<div class="mycode"><b>' + t("cMine") + ": <span>" + three(me.code) + '</span></b><p class="sm mut">' + t("cKeep") + "</p></div>";
    return h + '<div class="row" style="gap:18px">' + (S.may(me, now, day) ? '<button type="button" class="link" data-do="fix">' + t("fix") + "</button>" : "") + notme + "</div></div>";
  }
  function board() {
    const v = view(), l = S.only(D.board, v), end = v ? bt(v).day > S.END : !left().length, fin = l.some(function (x) { return x.at === "fin"; }), top = l.slice(0, 10), mine = l.filter(function (x) { return x.me && l.indexOf(x) > 9; })[0], pair = l.filter(function (x) { return x.pos === 2 || x.pos === 3; }).length === 2;
    const li = function (x) {
      return '<li class="rk' + (x.pos < 4 ? " g" + x.pos : "") + (pair && (x.pos === 2 || x.pos === 3) ? " half" : "") + (x.me ? " me" : "") + '"><b class="pos">' + x.pos + '</b><div class="nm"><b>' + esc(x.name) + (x.me ? ' <span class="tag">' + t("you") + "</span>" : "") + "</b><small>" + n1(x.from) + " " + ARROW + " " + n1(x.to) + " kg</small>" + (v ? "" : "<small>" + bn(x.batch, true) + "</small>") + (x.at === "d3" && (fin || bt(x.batch).day >= 6) ? "<small>" + t(bt(x.batch).day > S.END ? "onlyO" : "only") + "</small>" : "") + '</div><div class="pc"><b>' + sign(x.kg) + " kg</b><small>" + sign(-x.pct) + "%</small></div></li>";
    };
    return '<div class="head"><h2>' + t(end ? "rF" : "rT") + '</h2><span class="mut sm">' + t("cnt", { n: v ? bt(v).total : D.total }) + "</span></div>" + (C ? "" : seg()) + (l.length ? '<p class="mut sm">' + t("rBy") + '</p><ol class="rks">' + top.map(li).join("") + (mine ? '<li class="gap" aria-hidden="true">...</li>' + li(mine) : "") + '</ol><p class="mut sm">' + t("diff") + "</p>" : '<div class="card"><p>' + t("rNone") + "</p></div>");
  }

  function seg() {
    if (D.batches.length < 2) return ""; const v = view();
    return '<div class="seg" role="group" aria-label="Batch">' + [{ b: 0 }].concat(D.batches).map(function (x) { return '<button type="button" data-do="pick" data-b="' + x.b + '" aria-pressed="' + (x.b === v) + '"><span>' + (x.b ? on(x.b, "pre", true) : t("all")) + "</span></button>"; }).join("") + "</div>";
  }

  // ---------- coaches ----------
  const stageNow = function (b) { const l = S.STAGES.filter(function (s) { return bt(b).day >= s.day; }); return l.length ? l[l.length - 1].k : "pre"; };
  const run = function (b) { return bt(b).day >= 1 && bt(b).day <= S.END; };
  const due = function (p) { return run(p.batch) && p[stageNow(p.batch)] === ""; };
  const shown = function () { const v = view(); return D.batches.filter(function (x) { return !v || x.b === v; }); };
  function fields(p) {
    return '<label for="f_name">' + t("bNm") + '</label><input id="f_name" maxlength="60" value="' + esc(p.name) + '"><label for="f_coach">' + t("bCo") + '</label><input id="f_coach" maxlength="40" value="' + esc(p.coach) + '"><label for="f_phone">' + t("tel") + '</label><input id="f_phone" inputmode="tel" value="' + esc(p.phone) + '"><label for="f_batch">Batch</label><select id="f_batch">' + D.batches.map(function (x) { return '<option value="' + x.b + '"' + (x.b === p.batch ? " selected" : "") + ">" + bn(x.b) + "</option>"; }).join("") + '</select><div class="three">' +
      S.STAGES.map(function (s) { return '<div><label for="f_' + s.k + '">' + t(s.k) + ' (kg)</label><input id="f_' + s.k + '" inputmode="decimal" value="' + esc(p[s.k]) + '"></div>'; }).join("") + '</div><p class="err" id="ferr" role="alert"></p><button class="btn">' + t("save") + "</button>";
  }
  function person(p) {
    if (openId === p.id) return '<li><form data-form="edit" data-id="' + p.id + '">' + fields(p) + '<button type="button" class="btn quiet" data-do="out" data-id="' + p.id + '">' + t("bOut") + '</button><button type="button" class="link" data-do="close">' + t("back") + "</button></form></li>";
    const miss = due(p), msg = t("one", { n: p.name, s: t(stageNow(p.batch)), l: link(), c: three(S.code(p)) });
    return '<li><div class="top"><div><b>' + esc(p.name) + '</b><div class="mut sm">Coach ' + esc(p.coach.replace(/^coach\s+/i, "")) + ", " + bn(p.batch, true) + "<br>" + t("bCode") + " " + three(S.code(p)) + "</div></div>" + (miss && p.phone ? '<a class="pill" target="_blank" rel="noopener" href="https://wa.me/' + esc(p.phone) + "?text=" + encodeURIComponent(msg) + '">' + t("bWa") + "</a>" : "") + '<button type="button" class="pill" data-do="edit" data-id="' + p.id + '" aria-label="' + esc(t("bEdit") + " " + p.name) + '">' + t("bEdit") + '</button></div><div class="nums">' +
      S.STAGES.map(function (s) { return p[s.k] === "" ? '<span class="miss"><small>' + t(s.k) + "</small>" + t("bEmpty") + "</span>" : "<span><small>" + t(s.k) + "</small>" + n1(p[s.k]) + "</span>"; }).join("") + "</div></li>";
  }
  function boss() {
    const sh = shown(), here = D.people.filter(function (p) { return sh.some(function (x) { return x.b === p.batch; }); }), inn = here.filter(function (p) { return !p.off; }), off = here.filter(function (p) { return p.off; }), miss = inn.filter(due), going = sh.some(function (x) { return run(x.b); }), rest = inn.filter(function (p) { return !due(p); });
    const list = function (l) { return '<ul class="ppl">' + l.map(person).join("") + "</ul>"; }, total = sh.reduce(function (n, x) { return n + x.total; }, 0);
    $("boss").innerHTML = '<div class="card"><h2>' + t("bT") + "</h2>" + seg() + '<div class="tiles">' + S.STAGES.map(function (s) { return "<div><b>" + sh.reduce(function (n, x) { return n + x.done[s.k]; }, 0) + " / " + total + "</b>" + t(s.k) + " " + t("bTot") + "</div>"; }).join("") + '</div><div class="row"><button type="button" class="pill" data-do="inv">' + t("bInv") + "</button>" + (sh.some(function (x) { return S.open(x.day); }) ? '<button type="button" class="pill" data-do="rem">' + t("bRem") + "</button>" : "") + '</div><p class="good" role="status">' + esc(note) + "</p>" +
      (openId === "+" ? '<form data-form="add"><h3>' + t("bAdd") + '</h3><p class="mut sm">' + t("bAddHow") + "</p>" + fields({ name: "", coach: "", phone: "", batch: view() || (left()[0] || bt(1)).b, pre: "", d3: "", fin: "" }) + '<button type="button" class="link" data-do="close">' + t("back") + "</button></form>" : '<button type="button" class="btn quiet" data-do="add">' + t("bAdd") + "</button>") + "</div>";
    $("board").innerHTML += (going && inn.length ? '<div class="card"><h3>' + (miss.length ? t("bToday", { n: miss.length }) : t("bNoMiss")) + "</h3>" + list(miss) + "</div>" : "") +
      '<div class="card">' + (inn.length ? "<h3>" + t(going && miss.length ? "bDone" : "bAll", { n: rest.length }) + "</h3>" + list(rest) : "<p>" + t("bNone") + "</p>") +
      (off.length ? "<details><summary>" + t("bGone", { n: off.length }) + '</summary><ul class="ppl">' + off.map(function (p) { return '<li><div class="top"><div><b>' + esc(p.name) + '</b></div><button type="button" class="pill" data-do="in" data-id="' + p.id + '">' + t("bIn") + "</button></div></li>"; }).join("") + "</ul></details>" : "") + "</div>";
  }
  function copy(text) {
    const done = function () { note = t("bCopied"); draw(); };
    const old = function () { const a = document.createElement("textarea"); a.value = text; document.body.appendChild(a); a.select(); document.execCommand("copy"); a.remove(); done(); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, old); else old();
  }

  // ---------- taps ----------
  const val = function (i) { const e = $(i); return e ? e.value.trim() : ""; };
  function send(form, body, ok) {
    const b = form && form.querySelector(".btn"), er = form && form.querySelector(".err"), was = b && b.textContent;
    if (b) { if (b.disabled) return; b.disabled = true; b.textContent = t("saving"); } if (er) er.textContent = "";
    api(body).then(function (r) {
      if (b) { b.disabled = false; b.textContent = was; }
      if (!r.ok) { if (r.error === "nome" && !C) { id = ""; put(KEY, ""); step = { at: "phone" }; delete D.me; draw(); } const x = (er && er.isConnected ? er : $("err")); if (x) x.textContent = r.error === "net" ? t("neterr") : C && r.error === "dup" ? t("bDup") : errText(r.error); return; }
      ok(r);
    });
  }
  function fresh() { const l = left(); step.at = l.length > 1 ? "batch" : "join"; step.batch = l.length === 1 ? l[0].b : 0; step.rid = secret(); }   // someone new: which batch, then the name
  let asked = "", addId = "";
  document.addEventListener("submit", function (e) {
    e.preventDefault(); const f = e.target, k = f.dataset.form, err = function (x) { f.querySelector(".err").textContent = x; };
    if (k === "phone") {
      step.phone = val("ph"); if (S.phone(step.phone).length < 10) return err(t("e_phone"));
      return send(f, { action: "find", phone: step.phone }, function (r) { step.people = r.people; if (r.known) step.at = "code"; else fresh(); draw(); if (r.known) $("cd").focus({ preventScroll: true }); });
    }
    if (k === "code") {
      const c = val("cd").replace(/\D/g, ""); if (c.length !== 6) return err(t("e_code"));
      return send(f, { action: "enter", phone: step.phone, code: c }, function (r) { id = r.me.id; put(KEY, id); step = { at: "phone" }; take(r); draw(); scrollTo(0, 0); });
    }
    if (k === "join") {
      const d = { name: val("nm"), coach: val("co"), phone: step.phone, batch: step.batch, pre: val("kg") }, day = bt(step.batch).day;
      if (d.name.length < 2) return err(t("e_name")); if (!d.coach) return err(t("e_coach")); if (d.pre && S.kg(d.pre) === null) return err(t("e_weight")); if (!d.pre && day >= 1 && day <= 2) return err(t("e_weight"));
      return send(f, { action: "join", data: d, rid: step.rid }, function (r) { if (!r.me) return; id = r.me.id; put(KEY, id); step = { at: "phone" }; take(r); draw(); scrollTo(0, 0); });
    }
    if (k === "save") {
      const w = S.kg(val("kg")), s = f.dataset.k, last = s === "fin" ? D.me.d3 || D.me.pre : s === "d3" ? D.me.pre : "";
      if (w === null) return err(t("e_weight"));
      if (last && Math.abs(w - last) >= 4 && asked !== s + w) { asked = s + w; return err(t("sure", { a: n1(w), d: n1(Math.abs(w - last)) })); }   // a slip of the finger, like 27 for 72
      return send(f, { action: "save", stage: s, weight: w }, function (r) { fixing = false; take(r); draw(); });
    }
    const d = {}; ["name", "coach", "phone", "batch", "pre", "d3", "fin"].forEach(function (x) { d[x] = val("f_" + x); });
    if (S.STAGES.some(function (x) { return d[x.k] && S.kg(d[x.k]) === null; })) return err(t("e_weight"));
    if (k === "edit") return send(f, { action: "edit", id: f.dataset.id, data: d }, function (r) { openId = ""; take(r); draw(); });
    if (k === "add") return send(f, { action: "join", data: d, rid: addId }, function (r) { openId = ""; take(r); draw(); });
  });
  document.addEventListener("click", function (e) {
    const b = e.target.closest("[data-do]"); if (!b) return; const a = b.dataset.do;
    if (a === "again") { stop(t("loading")); load(); }
    else if (a === "code") { showCode = true; draw(); }
    else if (a === "new") { fresh(); draw(); }
    else if (a === "batch") { step.batch = +b.dataset.b; step.at = "join"; draw(); $("nm").focus({ preventScroll: true }); }
    else if (a === "pick") { pick = +b.dataset.b; draw(); document.querySelector('.seg [data-b="' + pick + '"]').focus({ preventScroll: true }); }
    else if (a === "phone") { step.at = "phone"; draw(); }
    else if (a === "notme") { id = ""; put(KEY, ""); delete D.me; D.board.forEach(function (x) { delete x.me; }); step = { at: "phone" }; fixing = false; showCode = false; pick = null; draw(); }
    else if (a === "fix") { fixing = true; draw(); $("kg").focus(); }
    else if (a === "edit") { openId = b.dataset.id; draw(); $("f_name").focus(); }
    else if (a === "add") { openId = "+"; addId = secret(); draw(); $("f_name").focus(); }
    else if (a === "close") { openId = ""; draw(); }
    else if (a === "inv") copy(t("inv", { l: link(), b: (left().length ? left() : D.batches).map(function (x) { return bn(x.b) + ": " + dates(x.b); }).join("\n") }));
    else if (a === "rem") copy(t("rem", { l: link(), b: shown().filter(function (x) { return S.open(x.day); }).map(function (x) { return bn(x.b) + ": " + t(S.open(x.day)); }).join("\n") }));
    else if (a === "in") send(null, { action: "edit", id: b.dataset.id, data: { off: false } }, function (r) { take(r); draw(); });
    else if (a === "out") {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = t("bOutSure", { n: D.people.filter(function (p) { return p.id === b.dataset.id; })[0].name }); return; }
      send(b.closest("form"), { action: "edit", id: b.dataset.id, data: { off: true } }, function (r) { openId = ""; take(r); draw(); });
    }
  });
  $("lang").addEventListener("click", function () { L = L === "en" ? "ms" : "en"; put("senior-lang", L); note = ""; draw(); });
  document.addEventListener("visibilitychange", function () {   // back on the page: newest ranking and the right day, unless someone is typing
    const e = document.activeElement; if (!document.hidden && D && !openId && !(e && e.tagName === "INPUT") && step.at === "phone" && ![].some.call(document.querySelectorAll("#mine input"), function (x) { return x.value !== x.defaultValue; })) load();
  });

  // ---------- made-up people, kept only while the page is open: ?demo=1&day=3&as=new|member|coach ----------
  let db = null; const made = function (i) { return ("a" + ("0" + i.toString(16)).slice(-2)).padEnd(20, "0"); };
  function demo(r) {
    const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10), day = Q.has("day") ? parseInt(Q.get("day"), 10) : 6;   // the Day of the first batch; the others start 2 and 4 days later
    if (!db) {
      const back = new Date(Date.parse(today + "T00:00:00Z") - (day - 1) * 864e5).toISOString().slice(0, 10), P = [["Rohana Contoh", 78.4, 77.0, 75.9], ["Zainal Contoh", 91.2, 89.9, 88.7], ["Siti Aminah Contoh", 69.5, 68.8, 68.0], ["Kamariah Contoh", 74.0, 73.2, 72.6], ["Osman Contoh", 84.6, 83.9, 83.3], ["Latifah Contoh", 66.3, 65.9, 65.5], ["Halim Contoh", 95.1, 94.6, 94.0], ["Noraini Contoh", 71.8, 71.5, 71.1], ["Salmah Contoh", 80.2, 80.0, 79.6], ["Rahman Contoh", 88.0, 87.8, ""], ["Faridah Contoh", 63.4, 63.3, ""], ["Yusof Contoh", 79.9, "", ""], ["Mariam Contoh", 72.7, 72.9, ""]];
      const B = [1, 1, 1, 1, 2, 1, 2, 3, 1, 2, 3, 1, 1], plus = function (n) { return new Date(Date.parse(back + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10); };
      db = { title: "Senior Eat Clean Challenge", starts: [back, plus(2), plus(4)], code: "DEMO", coach: "coach", people: P.map(function (x, i) { const n = day - 2 * (B[i] - 1); return { id: made(i), batch: B[i], name: x[0], coach: ["Lina Contoh", "Badrul Contoh"][i % 2], phone: "6012000" + (1000 + i), pre: n >= 1 && (n > 1 || i % 3) ? x[1] : "", d3: n > 3 || (n === 3 && i % 3) ? x[2] : "", fin: n > 6 || (n === 6 && i % 4) ? x[3] : "", off: "" }; }) };
      if (S.open(day)) { const m = db.people[3]; m[S.open(day)] = Q.get("filled") ? P[3][1 + (day > 2) + (day > 5)] : ""; if (day === 2 && !Q.get("filled")) m.pre = ""; }
    }
    return S.route(db, r, today, function () { return made(db.people.length); }).res;
  }

  id = DEMO ? (Q.has("as") && Q.get("as") !== "member" ? "" : "a0300000000000000000") : get(KEY);
  draw(); if (!G) return stop(t("nolink")); stop(t("loading")); load();
})();
