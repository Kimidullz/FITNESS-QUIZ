// Senior Eat Clean Challenge: one page for members (?g=CODE) and coaches (?g=CODE&c=CODE). The rules are in core.js.
(function () {
  const Q = new URLSearchParams(location.search), DEMO = Q.has("demo") || !window.SENIOR_API, S = Senior, $ = function (id) { return document.getElementById(id); };
  const G = DEMO ? "DEMO" : String(Q.get("g") || "").toUpperCase(), C = DEMO ? (Q.get("as") === "coach" ? "coach" : "") : Q.get("c") || "", KEY = "senior-" + G;
  const T = {
    ms: { lang: "EN", demo: "Contoh sahaja. Semua nama di sini rekaan.", pre: "Pre", d3: "Day 3", fin: "Final", am: "Pagi {d}", s_now: "Hari ini",
      loading: "Sebentar...", nolink: "Link ini tidak lengkap. Sila buka semula link daripada coach anda.", neterr: "Tiada sambungan internet. Sila cuba lagi.", again: "Cuba lagi",
      jT: "Masuk cabaran", jP: "Masukkan nombor telefon anda.", tel: "Nombor telefon", go: "Teruskan", who: "Siapa anda?", newp: "Orang lain, daftar baru", nm: "Nama anda", nmPh: "Contoh: Aminah Yusof", co: "Coach anda", coPh: "Nama penuh coach", join: "Masuk", joinW: "Masuk dan simpan berat",
      see: "Nama dan berat anda boleh dilihat oleh semua yang ada link ini. Nombor telefon anda hanya dilihat oleh coach.", back: "Kembali",
      wT: "Berat {s} anda", wHow: "Timbang pada waktu pagi, sebelum sarapan.", wLate: "Isi berat anda pada pagi {d}.", wNone: "Tiada berat Pre? Sila beritahu coach anda.", save: "Simpan", saving: "Menyimpan...", sure: "{a} kg berbeza {d} kg daripada berat sebelum ini. Jika betul, tekan Simpan sekali lagi.",
      care: "Makan dan minum air seperti dalam pelan. Jika pening atau tidak sihat, sila berhenti dan beritahu coach anda.",
      saved: "Berat {s} sudah disimpan: {a} kg", next: "Seterusnya: {s}, pagi {d}.", soon: "Cabaran bermula pada pagi {d}. Pada pagi itu, timbang berat sebelum sarapan dan isi di sini.", in: "Anda sudah masuk, {n}.", fix: "Betulkan berat", notme: "Bukan {n}?",
      down: "turun", up: "naik", same: "Berat anda sama seperti Pre.", place: "Tempat ke-{p}", overT: "Cabaran sudah tamat", overNo: "Cabaran ini sudah tamat.",
      rT: "Kedudukan", rF: "Kedudukan akhir", rBy: "Ikut % berat yang turun", you: "Anda", rNone: "Kedudukan keluar selepas berat Day 3 diisi.", cnt: "{n} orang sudah masuk", only: "Belum Final", onlyO: "Tanpa Final", diff: "Hasil setiap orang berbeza.",
      e_phone: "Sila semak nombor telefon anda.", e_name: "Sila isi nama anda.", e_coach: "Sila isi nama coach anda.", e_weight: "Sila isi berat dalam kg, contohnya 72.5.", e_closed: "Masa untuk berat ini sudah tamat. Sila beritahu coach anda.", e_full: "Cabaran sudah penuh. Sila beritahu coach anda.", e_off: "Sila hubungi coach anda untuk masuk semula.", e_over: "Cabaran ini sudah tamat.", e_nome: "Sila masukkan nombor telefon anda semula.", e_x: "Belum berjaya. Sila cuba lagi.",
      bT: "Untuk coach", bTot: "dah isi", bMiss: "Belum isi {s} ({n})", bAll: "Semua ahli ({n})", bNoMiss: "Semua dah isi {s}.", bEdit: "Ubah", bWa: "WhatsApp", bInv: "Salin jemputan", bRem: "Salin peringatan", bCopied: "Dah disalin. Tampal dalam group.", bAdd: "Tambah orang", bAddHow: "Untuk yang tak ada telefon sendiri. Nombor telefon boleh dikosongkan.", bOut: "Keluarkan dari cabaran", bOutSure: "Tekan sekali lagi untuk keluarkan {n}", bIn: "Masukkan semula", bGone: "Dikeluarkan ({n})", bNm: "Nama", bCo: "Coach", bNone: "Belum ada orang masuk. Salin jemputan dan hantar dalam group.", bEmpty: "Belum",
      inv: "SENIOR EAT CLEAN CHALLENGE TPFM\n\nTimbang berat 3 kali sahaja:\nPre: pagi {d1}\nDay 3: pagi {d2}\nFinal: pagi {d3}\n\nMasuk dan isi berat anda di sini:\n{l}", rem: "Peringatan Senior Eat Clean Challenge\n\nHari ini hari timbang {s}. Timbang sebelum sarapan, kemudian isi berat anda di sini:\n{l}", one: "Hi {n}, berat {s} anda untuk Senior Eat Clean Challenge belum diisi. Boleh isi di sini:\n{l}" },
    en: { lang: "BM", demo: "Sample only. Every name here is made up.", pre: "Pre", d3: "Day 3", fin: "Final", am: "Morning, {d}", s_now: "Today",
      loading: "One moment...", nolink: "This link is not complete. Please open the link from your coach again.", neterr: "No internet connection. Please try again.", again: "Try again",
      jT: "Join the challenge", jP: "Enter your phone number.", tel: "Phone number", go: "Continue", who: "Who are you?", newp: "Someone else, join as new", nm: "Your name", nmPh: "Example: Aminah Yusof", co: "Your coach", coPh: "Coach's full name", join: "Join", joinW: "Join and save weight",
      see: "Everyone with this link can see your name and weight. Only coaches can see your phone number.", back: "Back",
      wT: "Your {s} weight", wHow: "Weigh in the morning, before breakfast.", wLate: "Enter your weight from the morning of {d}.", wNone: "No Pre weight? Please tell your coach.", save: "Save", saving: "Saving...", sure: "{a} kg is {d} kg away from your last weight. If it is right, tap Save again.",
      care: "Eat and drink water as in your plan. If you feel dizzy or unwell, please stop and tell your coach.",
      saved: "{s} weight saved: {a} kg", next: "Next: {s}, on the morning of {d}.", soon: "The challenge starts on the morning of {d}. That morning, weigh yourself before breakfast and enter it here.", in: "You are in, {n}.", fix: "Correct the weight", notme: "Not {n}?",
      down: "lost", up: "gained", same: "Your weight is the same as Pre.", place: "Place {p}", overT: "The challenge has ended", overNo: "This challenge has ended.",
      rT: "Ranking", rF: "Final ranking", rBy: "By % of weight lost", you: "You", rNone: "The ranking appears after the Day 3 weights are in.", cnt: "{n} people have joined", only: "No Final yet", onlyO: "No Final", diff: "Results differ for everyone.",
      e_phone: "Please check your phone number.", e_name: "Please enter your name.", e_coach: "Please enter your coach's name.", e_weight: "Please enter your weight in kg, for example 72.5.", e_closed: "The time for this weight has passed. Please tell your coach.", e_full: "The challenge is full. Please tell your coach.", e_off: "Please contact your coach to join again.", e_over: "This challenge has ended.", e_nome: "Please enter your phone number again.", e_x: "That did not work. Please try again.",
      bT: "For coaches", bTot: "filled in", bMiss: "No {s} yet ({n})", bAll: "All members ({n})", bNoMiss: "Everyone has filled in {s}.", bEdit: "Edit", bWa: "WhatsApp", bInv: "Copy invite", bRem: "Copy reminder", bCopied: "Copied. Paste it in the group.", bAdd: "Add someone", bAddHow: "For people without their own phone. The phone number can stay empty.", bOut: "Take out of the challenge", bOutSure: "Tap again to take out {n}", bIn: "Put back in", bGone: "Taken out ({n})", bNm: "Name", bCo: "Coach", bNone: "Nobody has joined yet. Copy the invite and send it in the group.", bEmpty: "Not yet",
      inv: "TPFM SENIOR EAT CLEAN CHALLENGE\n\nWeigh yourself only 3 times:\nPre: morning of {d1}\nDay 3: morning of {d2}\nFinal: morning of {d3}\n\nJoin and enter your weight here:\n{l}", rem: "Senior Eat Clean Challenge reminder\n\nToday is the {s} weigh-in. Weigh yourself before breakfast, then enter your weight here:\n{l}", one: "Hi {n}, your {s} weight for the Senior Eat Clean Challenge is not in yet. You can enter it here:\n{l}" }
  };
  let L = Q.get("lang") === "en" || (!Q.get("lang") && get("senior-lang") === "en") ? "en" : "ms", D = null, id = "", step = { at: "phone" }, fixing = false, openId = "", note = "";
  function get(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function put(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }
  const t = function (k, o) { let s = T[L][k] || k; Object.keys(o || {}).forEach(function (x) { s = s.split("{" + x + "}").join(o[x]); }); return s; };
  const esc = function (s) { return String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  const n1 = function (v) { return Number(v).toFixed(1); }, sign = function (v) { return (v < 0 ? "\u2212" : v > 0 ? "+" : "") + n1(Math.abs(v)); };
  const svg = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };   // Lucide
  const TICK = svg('<path d="M20 6 9 17l-5-5"/>'), ARROW = "&#8594;";
  const errText = function (e) { return T[L]["e_" + e] || t("e_x"); };
  const date = function (s) { return new Intl.DateTimeFormat(L === "en" ? "en-GB" : "ms-MY", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(s + "T00:00:00Z")).replace(/ /g, "\u00a0"); };
  const on = function (k, brief) {   // the date of a weigh-in, for example "4 Januari"
    const n = S.STAGES.filter(function (s) { return s.k === k; })[0].day, d = new Date(Date.parse(D.start + "T00:00:00Z") + (n - 1) * 864e5);
    return new Intl.DateTimeFormat(L === "en" ? "en-GB" : "ms-MY", { day: "numeric", month: brief ? "short" : "long", timeZone: "UTC" }).format(d).replace(/ /g, "\u00a0");
  };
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
    const me = D.me, now = S.open(D.day);
    document.title = D.title; document.querySelector("h1").textContent = D.title;
    $("days").innerHTML = S.STAGES.map(function (s) { const ok = me && me[s.k] !== ""; return '<li class="' + (s.k === now ? "now" : ok ? "done" : "") + '">' + t(s.k) + (ok ? TICK : "") + "<small>" + (s.k === now && D.day === s.day ? t("s_now") : t("am", { d: on(s.k, true) })) + "</small></li>"; }).join("");
    $("mine").innerHTML = me ? mine(me) : C ? "" : D.day > S.END ? '<div class="card"><p>' + t("overNo") + "</p></div>" : joining();
    $("board").innerHTML = board(); if (C && D.boss) boss();
  }
  const kgBox = function (i, v, label) { return '<div class="kg"><input id="' + i + '" inputmode="decimal" autocomplete="off" maxlength="6" value="' + esc(v) + '"' + (label ? ' aria-label="' + esc(label) + '"' : "") + "><span>kg</span></div>"; };
  function joining() {
    const b = '<p class="err" id="err" role="alert"></p>', w = D.day >= 1;
    if (step.at === "phone") return '<form class="card" data-form="phone"><h2>' + t("jT") + "</h2>" + (D.day < 1 ? "<p>" + t("soon", { d: date(D.start) }) + "</p>" : "") + '<label for="ph">' + t("tel") + '</label><input id="ph" type="tel" inputmode="tel" autocomplete="tel" placeholder="012-345 6789" value="' + esc(step.phone || "") + '">' + b + '<button class="btn">' + t("go") + "</button></form>";
    if (step.at === "who") return '<div class="card"><h2>' + t("who") + "</h2>" + step.people.map(function (p) { return '<button type="button" class="btn" data-do="iam" data-id="' + esc(p.id) + '">' + esc(p.name) + "</button>"; }).join("") + '<button type="button" class="btn quiet" data-do="new">' + t("newp") + '</button><button type="button" class="link" data-do="phone">' + t("back") + "</button></div>";
    return '<form class="card" data-form="join"><h2>' + t("jT") + '</h2><label for="nm">' + t("nm") + '</label><input id="nm" autocomplete="name" maxlength="60" placeholder="' + t("nmPh") + '"><label for="co">' + t("co") + '</label><input id="co" autocomplete="off" maxlength="40" placeholder="' + t("coPh") + '">' +
      (w ? '<label for="kg">' + t("wT", { s: t("pre") }) + "</label>" + kgBox("kg", "") + '<p class="sm mut">' + (D.day > 2 ? t("wLate", { d: on("pre") }) + " " + t("wNone") : t("wHow")) + "</p>" : "") + b + '<button class="btn">' + t(w ? "joinW" : "join") + '</button><p class="sm mut">' + t("see") + '</p><button type="button" class="link" data-do="phone">' + t("back") + "</button></form>";
  }
  function mine(me) {
    const day = D.day, todo = S.todo(me, day), now = S.open(day), r = S.result(me), k = todo || (fixing && S.may(me, now, day) ? now : ""), pos = D.board.filter(function (x) { return x.me; })[0];
    const notme = '<button type="button" class="link" data-do="notme">' + esc(t("notme", { n: me.name })) + "</button>";
    if (k) return '<form class="card" data-form="save" data-k="' + k + '"><h2>' + t("wT", { s: t(k) }) + '</h2><p class="mut">' + (k === "pre" && day > 2 ? t("wLate", { d: on("pre") }) + " " + t("wNone") : t("wHow")) + "</p>" + kgBox("kg", me[k], t("wT", { s: t(k) })) + '<p class="err" id="err" role="alert"></p><button class="btn">' + t("save") + '</button><p class="sm mut">' + t("care") + "</p>" + notme + "</form>";
    let h = '<div class="card">';
    if (day > S.END) h += "<h3>" + t("overT") + "</h3>";
    if (r) h += (day <= S.END ? '<div class="savedline">' + TICK + "<span>" + t("saved", { s: t(r.at), a: n1(r.to) }) + "</span></div>" : "") + (r.kg ? '<div class="res"><b class="' + (r.kg < 0 ? "good" : "") + '">' + sign(r.kg) + " <i>kg</i></b><em>" + sign(-r.pct) + "%</em>" + (pos ? "<em>" + t("place", { p: pos.pos }) + "</em>" : "") + '</div><p class="mut">' + n1(r.from) + " " + ARROW + " " + n1(r.to) + " kg</p>" : "<p>" + t("same") + "</p>");
    else if (me.pre !== "") h += '<div class="savedline">' + TICK + "<span>" + t("saved", { s: t("pre"), a: n1(me.pre) }) + "</span></div>";
    else h += '<div class="savedline">' + TICK + "<span>" + esc(t("in", { n: me.name })) + "</span></div>";
    const nx = S.STAGES.filter(function (s) { return s.day > day; })[0];
    if (day < 1) h += "<p>" + t("soon", { d: date(D.start) }) + "</p>"; else if (nx) h += "<p>" + t("next", { s: t(nx.k), d: on(nx.k) }) + "</p>";
    return h + '<div class="row" style="gap:18px">' + (S.may(me, now, day) ? '<button type="button" class="link" data-do="fix">' + t("fix") + "</button>" : "") + notme + "</div></div>";
  }
  function board() {
    const l = D.board, top = l.slice(0, 10), mine = l.filter(function (x) { return x.me && l.indexOf(x) > 9; })[0], pair = l.filter(function (x) { return x.pos === 2 || x.pos === 3; }).length === 2;
    const li = function (x) {
      return '<li class="rk' + (x.pos < 4 ? " g" + x.pos : "") + (pair && (x.pos === 2 || x.pos === 3) ? " half" : "") + (x.me ? " me" : "") + '"><b class="pos">' + x.pos + '</b><div class="nm"><b>' + esc(x.name) + (x.me ? ' <span class="tag">' + t("you") + "</span>" : "") + "</b><small>" + n1(x.from) + " " + ARROW + " " + n1(x.to) + " kg</small>" + (S.open(D.day) !== "d3" && x.at === "d3" ? "<small>" + t(D.day > S.END ? "onlyO" : "only") + "</small>" : "") + '</div><div class="pc"><b>' + sign(x.kg) + " kg</b><small>" + sign(-x.pct) + "%</small></div></li>";
    };
    return '<div class="head"><h2>' + t(D.day > S.END ? "rF" : "rT") + '</h2><span class="mut sm">' + t("cnt", { n: D.total }) + "</span></div>" + (l.length ? '<p class="mut sm">' + t("rBy") + '</p><ol class="rks">' + top.map(li).join("") + (mine ? '<li class="gap" aria-hidden="true">...</li>' + li(mine) : "") + '</ol><p class="mut sm">' + t("diff") + "</p>" : '<div class="card"><p>' + t("rNone") + "</p></div>");
  }

  // ---------- coaches ----------
  const stageNow = function () { const l = S.STAGES.filter(function (s) { return D.day >= s.day; }); return l.length ? l[l.length - 1].k : "pre"; };
  function fields(p) {
    return '<label for="f_name">' + t("bNm") + '</label><input id="f_name" maxlength="60" value="' + esc(p.name) + '"><label for="f_coach">' + t("bCo") + '</label><input id="f_coach" maxlength="40" value="' + esc(p.coach) + '"><label for="f_phone">' + t("tel") + '</label><input id="f_phone" inputmode="tel" value="' + esc(p.phone) + '"><div class="three">' +
      S.STAGES.map(function (s) { return '<div><label for="f_' + s.k + '">' + t(s.k) + ' (kg)</label><input id="f_' + s.k + '" inputmode="decimal" value="' + esc(p[s.k]) + '"></div>'; }).join("") + '</div><p class="err" id="ferr" role="alert"></p><button class="btn">' + t("save") + "</button>";
  }
  function person(p, k) {
    if (openId === p.id) return '<li><form data-form="edit" data-id="' + p.id + '">' + fields(p) + '<button type="button" class="btn quiet" data-do="out" data-id="' + p.id + '">' + t("bOut") + '</button><button type="button" class="link" data-do="close">' + t("back") + "</button></form></li>";
    const miss = p[k] === "" && D.day >= 1 && D.day <= S.END, msg = t("one", { n: p.name, s: t(k), l: link() });
    return '<li><div class="top"><div><b>' + esc(p.name) + '</b><div class="mut sm">Coach ' + esc(p.coach.replace(/^coach\s+/i, "")) + "</div></div>" + (miss && p.phone ? '<a class="pill" target="_blank" rel="noopener" href="https://wa.me/' + esc(p.phone) + "?text=" + encodeURIComponent(msg) + '">' + t("bWa") + "</a>" : "") + '<button type="button" class="pill" data-do="edit" data-id="' + p.id + '" aria-label="' + esc(t("bEdit") + " " + p.name) + '">' + t("bEdit") + '</button></div><div class="nums">' +
      S.STAGES.map(function (s) { return p[s.k] === "" ? '<span class="miss"><small>' + t(s.k) + "</small>" + t("bEmpty") + "</span>" : "<span><small>" + t(s.k) + "</small>" + n1(p[s.k]) + "</span>"; }).join("") + "</div></li>";
  }
  function boss() {
    const on = D.people.filter(function (p) { return !p.off; }), off = D.people.filter(function (p) { return p.off; }), k = stageNow(), miss = on.filter(function (p) { return p[k] === ""; }), run = D.day >= 1 && D.day <= S.END, rest = run ? on.filter(function (p) { return p[k] !== ""; }) : on;
    const list = function (l) { return '<ul class="ppl">' + l.map(function (p) { return person(p, k); }).join("") + "</ul>"; };
    $("boss").innerHTML = '<div class="card"><h2>' + t("bT") + '</h2><div class="tiles">' + S.STAGES.map(function (s) { return "<div><b>" + D.done[s.k] + " / " + D.total + "</b>" + t(s.k) + " " + t("bTot") + "</div>"; }).join("") + '</div><div class="row"><button type="button" class="pill" data-do="inv">' + t("bInv") + "</button>" + (run ? '<button type="button" class="pill" data-do="rem">' + t("bRem") + "</button>" : "") + '</div><p class="good" role="status">' + esc(note) + "</p>" +
      (openId === "+" ? '<form data-form="add"><h3>' + t("bAdd") + '</h3><p class="mut sm">' + t("bAddHow") + "</p>" + fields({ name: "", coach: "", phone: "", pre: "", d3: "", fin: "" }) + '<button type="button" class="link" data-do="close">' + t("back") + "</button></form>" : '<button type="button" class="btn quiet" data-do="add">' + t("bAdd") + "</button>") + "</div>";
    $("board").innerHTML += (run && on.length ? '<div class="card"><h3>' + (miss.length ? t("bMiss", { s: t(k), n: miss.length }) : t("bNoMiss", { s: t(k) })) + "</h3>" + list(miss) + "</div>" : "") +
      '<div class="card">' + (on.length ? "<h3>" + (run ? t(k) + " " + t("bTot") + " (" + rest.length + ")" : t("bAll", { n: on.length })) + "</h3>" + list(rest) : "<p>" + t("bNone") + "</p>") +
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
      if (!r.ok) { if (r.error === "nome" && !C) { id = ""; put(KEY, ""); step = { at: "phone" }; delete D.me; draw(); } const x = (er && er.isConnected ? er : $("err")); if (x) x.textContent = r.error === "net" ? t("neterr") : errText(r.error); return; }
      ok(r);
    });
  }
  function enter(who) { id = who; put(KEY, id); step = { at: "phone" }; return load(); }
  let asked = "";
  document.addEventListener("submit", function (e) {
    e.preventDefault(); const f = e.target, k = f.dataset.form, err = function (x) { f.querySelector(".err").textContent = x; };
    if (k === "phone") {
      step.phone = val("ph"); if (S.phone(step.phone).length < 10) return err(t("e_phone"));
      return send(f, { action: "find", phone: step.phone }, function (r) { step.people = r.people; step.at = r.people.length ? "who" : "join"; draw(); });
    }
    if (k === "join") {
      const d = { name: val("nm"), coach: val("co"), phone: step.phone, pre: val("kg") };
      if (d.name.length < 2) return err(t("e_name")); if (!d.coach) return err(t("e_coach")); if (d.pre && S.kg(d.pre) === null) return err(t("e_weight")); if (!d.pre && D.day >= 1 && D.day <= 2) return err(t("e_weight"));
      return send(f, { action: "join", data: d }, function (r) { if (!r.me) return; id = r.me.id; put(KEY, id); step = { at: "phone" }; take(r); draw(); scrollTo(0, 0); });
    }
    if (k === "save") {
      const w = S.kg(val("kg")), s = f.dataset.k, last = s === "fin" ? D.me.d3 || D.me.pre : s === "d3" ? D.me.pre : "";
      if (w === null) return err(t("e_weight"));
      if (last && Math.abs(w - last) >= 4 && asked !== s + w) { asked = s + w; return err(t("sure", { a: n1(w), d: n1(Math.abs(w - last)) })); }   // a slip of the finger, like 27 for 72
      return send(f, { action: "save", stage: s, weight: w }, function (r) { fixing = false; take(r); draw(); });
    }
    const d = {}; ["name", "coach", "phone", "pre", "d3", "fin"].forEach(function (x) { d[x] = val("f_" + x); });
    if (S.STAGES.some(function (x) { return d[x.k] && S.kg(d[x.k]) === null; })) return err(t("e_weight"));
    if (k === "edit") return send(f, { action: "edit", id: f.dataset.id, data: d }, function (r) { openId = ""; take(r); draw(); });
    if (k === "add") return send(f, { action: "join", data: { name: d.name, coach: d.coach, phone: d.phone, pre: d.pre, d3: d.d3, fin: d.fin } }, function (r) { openId = ""; take(r); draw(); });
  });
  document.addEventListener("click", function (e) {
    const b = e.target.closest("[data-do]"); if (!b) return; const a = b.dataset.do;
    if (a === "again") { stop(t("loading")); load(); }
    else if (a === "iam") { b.disabled = true; enter(b.dataset.id); }
    else if (a === "new") { step.at = "join"; draw(); }
    else if (a === "phone") { step.at = "phone"; draw(); }
    else if (a === "notme") { id = ""; put(KEY, ""); delete D.me; D.board.forEach(function (x) { delete x.me; }); step = { at: "phone" }; fixing = false; draw(); }
    else if (a === "fix") { fixing = true; draw(); $("kg").focus(); }
    else if (a === "edit") { openId = b.dataset.id; draw(); $("f_name").focus(); }
    else if (a === "add") { openId = "+"; draw(); $("f_name").focus(); }
    else if (a === "close") { openId = ""; draw(); }
    else if (a === "inv") copy(t("inv", { l: link(), d1: on("pre"), d2: on("d3"), d3: on("fin") }));
    else if (a === "rem") copy(t("rem", { s: t(stageNow()), l: link() }));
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
  let db = null;
  function demo(r) {
    const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10), day = Q.has("day") ? parseInt(Q.get("day"), 10) : 5;
    if (!db) {
      const back = new Date(Date.parse(today + "T00:00:00Z") - (day - 1) * 864e5).toISOString().slice(0, 10), P = [["Rohana Contoh", 78.4, 77.0, 75.9], ["Zainal Contoh", 91.2, 89.9, 88.7], ["Siti Aminah Contoh", 69.5, 68.8, 68.0], ["Kamariah Contoh", 74.0, 73.2, 72.6], ["Osman Contoh", 84.6, 83.9, 83.3], ["Latifah Contoh", 66.3, 65.9, 65.5], ["Halim Contoh", 95.1, 94.6, 94.0], ["Noraini Contoh", 71.8, 71.5, 71.1], ["Salmah Contoh", 80.2, 80.0, 79.6], ["Rahman Contoh", 88.0, 87.8, ""], ["Faridah Contoh", 63.4, 63.3, ""], ["Yusof Contoh", 79.9, "", ""], ["Mariam Contoh", 72.7, 72.9, ""]];
      db = { title: "Senior Eat Clean Challenge", start: back, code: "DEMO", coach: "coach", people: P.map(function (x, i) { return { id: "p" + i, name: x[0], coach: ["Lina Contoh", "Badrul Contoh"][i % 2], phone: "6012000" + (1000 + i), pre: day >= 1 && (day > 1 || i % 3) ? x[1] : "", d3: day > 3 || (day === 3 && i % 3) ? x[2] : "", fin: day > 5 || (day === 5 && i % 4) ? x[3] : "", off: "" }; }) };
      if (day <= S.END && day >= 1) { const m = db.people[3]; m[S.open(day)] = Q.get("filled") ? P[3][1 + (day > 2) + (day > 4)] : ""; if (day === 2 && !Q.get("filled")) m.pre = ""; }
    }
    return S.route(db, r, today, function () { return "n" + db.people.length; }).res;
  }

  id = DEMO ? (Q.has("as") && Q.get("as") !== "member" ? "" : "p3") : get(KEY);
  draw(); if (!G) return stop(t("nolink")); stop(t("loading")); load();
})();
