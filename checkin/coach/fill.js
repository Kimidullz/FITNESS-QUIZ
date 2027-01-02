/* Coach page: put a client in a group, or fill in weights for someone who finds the app hard (Kimi, 1 Jan 2027). The client then gets in with their phone number. */
window.WDTFill = function (ctx) {
  const W = window.WDT, B = window.WDTBoard, esc = W.esc, $ = ctx.$;
  const T = {
    ms: {
      newH: "Masukkan client", back: "‹ Balik ke group", name: "Nama", phone: "Nombor telefon", phoneP: "Client masuk app guna nombor ni. Setiap orang kena ada nombor sendiri.", sex: "Jantina", f: "Perempuan", m: "Lelaki", height: "Tinggi (cm)", opt: "tak wajib", coach: "Nama coach", coachPh: "Contoh: Coach Kimi", coachP: "Taip nama penuh you. Lepas ni nama you dah siap ada.",
      wH: "Berat dan ukuran setiap Day", wP: "Isi yang ada je. Yang lain boleh tambah kemudian.", per: "Season", perM: "Bulan", wait: "Belum sampai", soon: "{s} mula Day {d}. Nak isi berat lama, tukar {p} kat atas.", kg: "Berat Day {d} (kg)", size: "Ukuran badan, cm", waist: "Pinggang", hip: "Pinggul", chest: "Dada", arm: "Lengan", thighL: "Peha kiri", thighR: "Peha kanan",
      ownH: "Dah lama dalam program?", ownP: "Isi berat masa dia mula program. App kira jumlah turun dari hari pertama.", ownW: "Berat asal (kg)", ownM: "Bulan mula", ownY: "Tahun", pick: "Pilih",
      agreekg: "Client ni 18 tahun ke atas, dan dia setuju ahli semua group nampak nama pendek, berat, jumlah ukuran dan % dia.", agreepct: "Client ni 18 tahun ke atas, dan dia setuju ahli semua group nampak nama pendek dan % dia.",
      add: "Masukkan dalam group", save: "Simpan", saved: "Dah simpan.", nothing: "Belum ada nombor baru untuk disimpan.",
      eName: "Isi nama client.", ePhone: "Semak nombor telefon.", eSex: "Pilih jantina.", eHeight: "Semak tinggi, dalam cm.", eCoach: "Isi nama penuh coach.", eAgree: "Tanya client dulu, lepas tu tekan kotak setuju.", eW: "Semak berat Day {d}, dalam kg.", eNoW: "Isi berat Day {d} sekali dengan ukuran.", eS: "Semak ukuran {p} Day {d}, dalam cm.", eTwo: "Isi peha kiri dan kanan untuk Day {d}.", eOwn: "Semak berat asal, dalam kg.", eOwnM: "Pilih bulan dan tahun mula.",
      dup: "Nombor ni dah ada dalam app{n}. Cari nama dia dalam senarai ahli, lepas tu tekan Isi berat + ukuran.", busy: "Ramai tengah daftar. Cuba lagi dalam 10 minit.", full: "Group ni dah cukup 150 orang.", nogroup: "Group ni dah tutup.", nokey: "Client ni tak dijumpai.", err: "Tak dapat simpan. Cuba lagi.",
      doneH: "{n} dah masuk {g}", doneP: "Hantar link ni pada dia. Tekan je, terus nampak progress dia. Kat phone lain, dia buka link group dan masuk guna nombor telefon.", send: "Hantar guna WhatsApp", more: "Masukkan seorang lagi",
      msg: "Hai {n}, anda sudah didaftarkan dalam {g}. Berat anda diisi oleh coach.\n\nTekan link ini untuk melihat progress anda:\n{l}\n\nJika menggunakan telefon lain, buka link ini, tekan \"Sudah ada app ini? Masuk di sini\" dan isi nombor telefon anda:\n{o}"
    },
    en: {
      newH: "Add a client", back: "‹ Back to the group", name: "Name", phone: "Phone number", phoneP: "The client gets into the app with this number. Everyone needs their own number.", sex: "Sex", f: "Female", m: "Male", height: "Height (cm)", opt: "optional", coach: "Coach's name", coachPh: "Example: Coach Kimi", coachP: "Type your full name. Next time it's already there.",
      wH: "Weight and measurements on each Day", wP: "Fill in the ones you have. You can add the rest later.", per: "Season", perM: "Month", wait: "Not yet", soon: "{s} starts on Day {d}. For older weights, change the {p} above.", kg: "Weight on Day {d} (kg)", size: "Body measurements, cm", waist: "Waist", hip: "Hips", chest: "Chest", arm: "Arm", thighL: "Left thigh", thighR: "Right thigh",
      ownH: "Been in the program for a while?", ownP: "Fill in their weight from when they started. The app works out the total loss since day one.", ownW: "Starting weight (kg)", ownM: "Month they started", ownY: "Year", pick: "Choose",
      agreekg: "This client is 18 or older, and agrees that members of all groups can see their short name, weight, total measurements and %.", agreepct: "This client is 18 or older, and agrees that members of all groups can see their short name and %.",
      add: "Add to the group", save: "Save", saved: "Saved.", nothing: "There are no new numbers to save yet.",
      eName: "Fill in the client's name.", ePhone: "Check the phone number.", eSex: "Choose their sex.", eHeight: "Check the height, in cm.", eCoach: "Fill in the coach's full name.", eAgree: "Ask the client first, then tick the box.", eW: "Check the weight for Day {d}, in kg.", eNoW: "Fill in the weight for Day {d} together with the measurements.", eS: "Check the {p} measurement for Day {d}, in cm.", eTwo: "Fill in both thighs for Day {d}, left and right.", eOwn: "Check the starting weight, in kg.", eOwnM: "Choose the month and year they started.",
      dup: "This number is already in the app{n}. Find their name in the member list, then tap Fill in weight + sizes.", busy: "Many people are joining right now. Try again in 10 minutes.", full: "This group already has 150 people.", nogroup: "This group is closed.", nokey: "This client wasn't found.", err: "Couldn't save. Try again.",
      doneH: "{n} is in {g}", doneP: "Send them this link. One tap and they see their progress. On another phone, they open the group link and enter with their phone number.", send: "Send on WhatsApp", more: "Add another client",
      msg: "Hi {n}, you've been added to {g}. Your coach fills in your weight.\n\nTap this link to see your progress:\n{l}\n\nOn another phone, open this link, tap \"Already have this app? Enter here\" and fill in your phone number:\n{o}"
    }
  };
  const L = function () { return ctx.lang(); }, t = function (k, v, l) { let s = T[l || L()][k]; if (v) Object.keys(v).forEach(function (x) { s = s.split("{" + x + "}").join(v[x]); }); return s; };
  const num = function (v) { return W.num(String(v == null ? "" : v).replace(",", ".")); }, KEYS = ["weight"].concat(W.SIZES);
  let g = null, key = null, period = "", draft = {}, sex = "", rid = "", changed = false, made = null, ml = "ms";   // draft = what is typed, per Day: changing the Season keeps it

  const person = function () { return key && ctx.db().clients.filter(function (c) { return c.key === key; })[0]; };
  function early() { const d = W.parse(W.iso().slice(0, 7) + "-01"); d.setMonth(d.getMonth() - 5); const e = W.iso(d), s = String(g.start).slice(0, 10); return Object.assign({}, g, { start: s < e ? s : e }); }   // older weights can go in too, for their own graph
  function saved(r) { return key ? ctx.db().weekly.filter(function (w) { return w.key === key && w.date >= r.from && w.date <= r.to && num(w.weight) != null; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).pop() : null; }
  function rec(r) { const w = saved(r), v = {}; KEYS.forEach(function (k) { const n = w ? num(w[k]) : null; v[k] = n == null ? "" : String(n); }); return { day: r.day, date: w ? w.date : r.from, row: w, was: v, v: Object.assign({}, v) }; }

  function open(group, k) { g = group; key = k; draft = {}; sex = ""; rid = W.newId(); changed = false; made = null; period = B.season(early(), W.iso()).key; ctx.show("fillView"); render(); }
  function days() {
    const se = B.season(early(), W.iso(), period), today = W.iso();
    $("fDays").innerHTML = (se.cur < 0 ? '<div class="note">' + esc(t("soon", { s: W.period(se, L()), d: se.rounds[0].day, p: t(se.part ? "per" : "perM") })) + "</div>" : "") + se.rounds.map(function (r, i) {
      if (r.from > today) return '<div class="fday off"><b>Day ' + r.day + '</b><span class="mut">' + t("wait") + "</span></div>";
      const d = draft[r.from] || rec(r), has = i === se.cur || W.SIZES.some(function (k) { return d.v[k] !== "" || (d.row && W.size(d.row, k) != null); }), inp = function (k, label) { return '<input id="f_' + k + i + '" data-f="' + r.from + '" data-k="' + k + '" inputmode="decimal" autocomplete="off" aria-label="' + esc(label) + '" placeholder="' + esc((k !== "weight" && d.row && W.size(d.row, k)) || "") + '" value="' + esc(d.v[k]) + '">'; };
      return '<div class="fday"><b>Day ' + r.day + "</b>" + inp("weight", t("kg", { d: r.day })) + '<span class="mut">kg</span><details class="szs"' + (has ? " open" : "") + "><summary>" + t("size") + ' <span class="mut">(' + t("opt") + ')</span></summary><div class="grid2">' + W.SIZES.map(function (k) { return '<div><label class="f" for="f_' + k + i + '">' + t(k) + "</label>" + inp(k, t(k) + ", Day " + r.day) + "</div>"; }).join("") + "</div></details></div>";
    }).join("");
    $("fDays").oninput = function (e) { const x = e.target, f = x.dataset.f; if (!f) return; if (!draft[f]) draft[f] = Object.assign(rec(se.rounds.filter(function (r) { return r.from === f; })[0]), { period: period }); draft[f].v[x.dataset.k] = x.value.trim(); $("fOut").textContent = ""; };
  }
  function coaches() { const l = ["Kimi"].concat(ctx.db().coaches.filter(function (c) { return String(c.active) !== "no" && !/^(semua|all)\b/i.test(c.name); }).map(function (c) { return c.name; }), ctx.db().clients.map(function (c) { return c.under; })).map(function (n) { return W.coachFull(n); }); return l.filter(function (n, i) { return n && l.indexOf(n) === i; }); }
  const ME = "wdtci-coach-name";   // every coach uses the same PIN, so this phone remembers who is typing
  function mine() { let n = ""; try { n = localStorage.getItem(ME) || ""; } catch (e) { /* private window */ } const me = ctx.db().me.name; return n || (/^(semua|all)\b/i.test(me) ? "" : W.coachFull(me)); }
  function ownFields(c) {
    const m = String((c && c.startMonth) || ""), y = +W.iso().slice(0, 4), o = function (v, l, on) { return '<option value="' + v + '"' + (on ? " selected" : "") + ">" + esc(l) + "</option>"; }; let ms = o("", t("pick")), ys = ms;
    for (let i = 1; i <= 12; i++) { const v = (i < 10 ? "0" : "") + i; ms += o(v, W.month("2027-" + v, L()), v === m.slice(5, 7)); }
    for (let i = y; i > y - 15; i--) ys += o(i, i, String(i) === m.slice(0, 4));
    return '<details class="szs"' + (c && c.startWeight ? " open" : "") + ' id="fOwn"><summary>' + t("ownH") + ' <span class="mut">(' + t("opt") + ')</span></summary><p class="sm mut" style="margin:8px 0 0">' + t("ownP") + '</p><label class="f" for="fOw">' + t("ownW") + '</label><input id="fOw" inputmode="decimal" autocomplete="off" value="' + esc((c && c.startWeight) || "") + '"><div class="grid2"><div><label class="f" for="fOm">' + t("ownM") + '</label><select id="fOm">' + ms + '</select></div><div><label class="f" for="fOy">' + t("ownY") + '</label><select id="fOy">' + ys + "</select></div></div></details>";
  }
  function render() {
    const c = person(), keep = {}, e = early(), ps = B.periods(e, W.iso()), part = !!B.season(e, W.iso()).part;
    if (made) return done();
    ["fName", "fPhone", "fHeight", "fCoach", "fAgree", "fOw", "fOm", "fOy"].forEach(function (id) { const x = $(id); if (x && relanging) keep[id] = x.type === "checkbox" ? x.checked : x.value; });
    $("fillBox").innerHTML = '<button class="pill back" type="button" id="fBack">' + t("back") + '</button><form class="card" id="fForm" autocomplete="off" novalidate style="max-width:560px"><h2>' + esc(c ? c.name : t("newH")) + '</h2><p class="sm mut" style="margin:2px 0 0">' + esc(g.name) + "</p>" +
      (c ? "" : '<label class="f" for="fName">' + t("name") + '</label><input id="fName" maxlength="60" autocapitalize="words"><label class="f" for="fPhone">' + t("phone") + '</label><input id="fPhone" inputmode="tel" placeholder="012-345 6789"><div class="ftxt">' + t("phoneP") + "</div>" +
        '<div class="grid2"><div><label class="f">' + t("sex") + '</label><div class="gseg" id="fSex"><button type="button" data-v="f">' + t("f") + '</button><button type="button" data-v="m">' + t("m") + '</button></div></div><div><label class="f" for="fHeight">' + t("height") + '</label><input id="fHeight" inputmode="decimal" placeholder="160"></div></div>' +
        '<label class="f" for="fCoach">' + t("coach") + '</label><input id="fCoach" maxlength="40" list="fCoachL" autocomplete="off" autocapitalize="words" placeholder="' + esc(t("coachPh")) + '" value="' + esc(mine()) + '"><datalist id="fCoachL">' + coaches().map(function (n) { return '<option value="' + esc(n) + '"></option>'; }).join("") + '</datalist><div class="ftxt">' + t("coachP") + "</div>") +
      '<h3 style="margin-top:20px">' + t("wH") + '</h3><p class="sm mut" style="margin:2px 0 0">' + t("wP") + '</p><label class="f" for="fPer">' + t(part ? "per" : "perM") + '</label><select id="fPer">' + ps.map(function (k) { return '<option value="' + k + '"' + (k === period ? " selected" : "") + ">" + esc(W.period({ part: +k.slice(8), month: k.slice(0, 7) }, L())) + "</option>"; }).join("") + '</select><div id="fDays" style="margin-top:14px"></div>' + ownFields(c) +
      (c ? "" : '<label class="agree"><input type="checkbox" id="fAgree"><span>' + t(g.show === "pct" ? "agreepct" : "agreekg") + "</span></label>") +
      '<button class="btn" type="submit" id="fBtn">' + t(c ? "save" : "add") + '</button><div class="saved" id="fOut" role="status"></div></form>';
    Object.keys(keep).forEach(function (id) { const x = $(id); if (!x) return; if (x.type === "checkbox") x.checked = keep[id]; else x.value = keep[id]; }); if ($("fOw").value) $("fOwn").open = true;
    days();
    $("fPer").onchange = function () { period = this.value; days(); };
    $("fBack").onclick = function () { ctx.back(changed); };
    const paint = function () { $("fSex").querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.dataset.v === sex); b.setAttribute("aria-pressed", b.dataset.v === sex); }); };
    if ($("fSex")) { paint(); $("fSex").onclick = function (ev) { const b = ev.target.closest("button"); if (b) { sex = b.dataset.v; paint(); } }; }
    $("fForm").onsubmit = function (ev) { ev.preventDefault(); send(); };
  }
  let relanging = false;
  function bad(text, id) { const o = $("fOut"); o.classList.add("bad"); o.textContent = text; const x = id && $(id); if (x) { const d = x.closest("details"); if (d) d.open = true; x.focus(); } return null; }
  function field(from, k) { const x = $("fDays").querySelector('[data-f="' + from + '"][data-k="' + k + '"]'); return x && x.id; }
  function rounds() {   // only the Days with a new number. null = something is wrong, and it says what
    const out = [];
    for (const from of Object.keys(draft).sort()) {
      const d = draft[from], diff = KEYS.filter(function (k) { return d.v[k] !== d.was[k]; }); if (!diff.length) continue;
      const wrong = function (text, k) { if (d.period !== period) { period = d.period; $("fPer").value = period; days(); } return bad(text, field(from, k)); }, w = num(d.v.weight);
      if (d.v.weight === "") return wrong(t(d.was.weight ? "eW" : "eNoW", { d: d.day }), "weight");
      if (w == null || w < 25 || w > 300) return wrong(t("eW", { d: d.day }), "weight");
      const o = { date: d.date, weight: w };
      for (const k of W.SIZES) if (diff.indexOf(k) >= 0) { const n = num(d.v[k]); if (d.v[k] !== "" && (n == null || n < 10 || n > 250)) return wrong(t("eS", { p: t(k).toLowerCase(), d: d.day }), k); o[k] = d.v[k] === "" ? "" : n; }
      if (diff.indexOf("thighL") >= 0 || diff.indexOf("thighR") >= 0) {
        if ((d.v.thighL === "") !== (d.v.thighR === "")) return wrong(t("eTwo", { d: d.day }), d.v.thighL === "" ? "thighL" : "thighR");
        ["thighL", "thighR"].forEach(function (k) { o[k] = d.v[k] === "" ? "" : num(d.v[k]); }); W.thigh(o, d.row);
      }
      out.push(o);
    }
    return out;
  }
  function send() {
    const c = person(), data = {}; $("fOut").textContent = ""; $("fOut").classList.remove("bad");
    if (!c) {
      data.name = $("fName").value.trim(); data.phone = $("fPhone").value.trim(); data.sex = sex; data.height = num($("fHeight").value); data.under = W.coachFull($("fCoach").value, ctx.db().coaches.map(function (x) { return x.name; }));
      if (data.name.length < 2) return bad(t("eName"), "fName");
      const n = data.phone.replace(/\D/g, "").length; if (n < 9 || n > 15) return bad(t("ePhone"), "fPhone");
      if (!sex) return bad(t("eSex"));
      if (!(data.height > 100 && data.height < 230)) return bad(t("eHeight"), "fHeight");
      if (!data.under) return bad(t("eCoach"), "fCoach");
    }
    const l = rounds(); if (!l) return;
    if ($("fOw").value.trim()) {
      const w = num($("fOw").value), m = $("fOy").value + "-" + $("fOm").value;
      if (w == null || w < 25 || w > 300) return bad(t("eOwn"), "fOw");
      if (m.length !== 7 || m > W.iso().slice(0, 7)) return bad(t("eOwnM"), $("fOm").value ? "fOy" : "fOm");
      if (!c || num(c.startWeight) !== w || String(c.startMonth || "") !== m) data.start0 = { weight: w, month: m };
    }
    if (c && !l.length && !data.start0) return bad(t("nothing"));
    if (!c && !$("fAgree").checked) return bad(t("eAgree"), "fAgree");
    $("fBtn").disabled = true;
    const body = { action: "fill", pin: ctx.pin(), rounds: l, data: data, lang: L() }; if (c) body.key = c.key; else { body.g = g.code; body.rid = rid; }
    return W.api(body).then(function (r) {
      if (!r || !r.ok) throw r && r.error;
      changed = true; if (!c) { try { localStorage.setItem(ME, data.under); } catch (e) { /* private window */ } made = { key: r.key, name: data.name, phone: data.phone }; }
      return ctx.reload().then(function () { draft = {}; if (made) { ml = L(); render(); window.scrollTo(0, 0); } else { render(); $("fOut").textContent = t("saved"); } });
    }).catch(function (e) {
      if ($("fBtn")) $("fBtn").disabled = false;
      if (e === "dup") { const d = function (v) { return String(v || "").replace(/\D/g, "").replace(/^(00)?6?0?/, ""); }, x = ctx.db().clients.filter(function (y) { return y.phone && d(y.phone) === d(data.phone); })[0], gr = x && (ctx.db().groups || []).filter(function (y) { return y.code === x.group; })[0]; return bad(t("dup", { n: x ? " (" + x.name + (gr ? ", " + gr.name : "") + ")" : "" }), "fPhone"); }
      bad(t(typeof e === "string" && { name: "eName", phone: "ePhone", busy: "busy", full: "full", nogroup: "nogroup", nokey: "nokey" }[e] || "err"));
    });
  }
  function done() {   // the client is in: send them their link
    const first = made.name.replace(/\(.*?\)/g, " ").trim(), msg = function () { return t("msg", { n: first, g: g.name, l: ctx.base("?k=" + made.key), o: ctx.base("?g=" + g.code) }, ml); };
    $("fillBox").innerHTML = '<button class="pill back" type="button" id="fBack">' + t("back") + '</button><div class="card" style="max-width:560px"><h2>' + esc(t("doneH", { n: made.name, g: g.name })) + '</h2><p class="sm mut" style="margin:6px 0 12px">' + t("doneP") + '</p><div class="gseg" id="fMl"><button type="button" data-v="ms">BM</button><button type="button" data-v="en">English</button></div><div class="prep" id="fMsg"></div><a class="btn" style="text-align:center;text-decoration:none" id="fWa" target="_blank" rel="noopener">' + t("send") + '</a><button class="btn ghost" type="button" id="fMore">' + t("more") + "</button></div>";
    const paint = function () { $("fMsg").textContent = msg(); $("fWa").href = ctx.waLink(made, msg()); $("fMl").querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.dataset.v === ml); }); }; paint();
    $("fMl").onclick = function (e) { const b = e.target.closest("button"); if (b) { ml = b.dataset.v; paint(); } };
    $("fBack").onclick = function () { ctx.back(true); };
    $("fMore").onclick = function () { open(g, null); changed = true; };
  }
  return { open: open, relang: function () { relanging = true; render(); relanging = false; } };
};
