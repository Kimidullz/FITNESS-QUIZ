/* WDT Check-in: group challenge on the member's phone. Join form (?g=GROUPCODE), check-in every few days, leaderboard. */
(function () {
  const W = window.WDT, B = window.WDTBoard, esc = W.esc;
  const T = {
    ms: {
      waist: "Pinggang", hip: "Pinggul", chest: "Dada", arm: "Lengan", thigh: "Peha", yes: "Dah isi",
      jP: "Timbang pada {n} setiap bulan. Ranking ikut peratus, jadi badan besar atau kecil sama adil.", jStart: "Mula {d}. Isi nama dulu, berat you isi masa tu.",
      name: "Nama", nameP: "Dalam ranking, nama pendek je yang keluar.", under: "Coach you siapa?", underPick: "Pilih coach you", underOther: "Coach lain", underNo: "Tak pasti", underPh: "Nama coach you", eUnder: "Pilih coach you.", phone: "Nombor WhatsApp", phoneP: "Coach je nampak.", sex: "Jantina", f: "Perempuan", m: "Lelaki", height: "Tinggi (cm)",
      weight: "Berat hari ni (kg)", size: "Tambah ukuran badan", opt: "tak wajib", sizeP: "Dalam cm. Pinggang: ukur paras pusat. Pinggul: bahagian paling besar. Tak ada ukuran pun boleh hantar. Isi semua 5 kalau nak masuk ranking ukuran.", tip: "Timbang waktu pagi, sebelum makan. Guna penimbang yang sama setiap kali.",
      agreekg: "Saya 18 tahun ke atas. Saya setuju ahli semua group coaching WDT nampak nama pendek, berat, jumlah ukuran dan % saya.", agreepct: "Saya 18 tahun ke atas. Saya setuju ahli semua group coaching WDT nampak nama pendek dan % saya.", priv: "Apa yang kami simpan, dan macam mana nak padam", preg: "Mengandung atau baru bersalin? Tanya coach dulu sebelum join.",
      join: "Hantar", joinWait: "Tengah hantar…", have: "Dah ada app ni? Masuk guna kod you", code: "Kod 8 huruf", go: "Masuk", as: "Sambung sebagai {n}", asNo: "Bukan {n}? Isi form kat bawah.",
      eName: "Isi nama you.", ePhone: "Semak nombor telefon you.", eSex: "Pilih jantina.", eHeight: "Semak tinggi you, dalam cm.", eWeight: "Semak berat you, dalam kg.", eSize: "Semak ukuran {p}, dalam cm.", eAgree: "Tekan kotak setuju dulu.",
      dup: "Nombor ni dah ada dalam app. Buka link lama you, atau minta coach hantar semula.", nogroup: "Link group ni tak jalan. Minta link baru dari coach.", nokey: "Kod tak jumpa. Semak balik, atau tanya coach.", busy: "Ramai tengah isi sekarang. Cuba lagi 10 minit lagi.", full: "Group ni dah penuh. Tanya coach.", net: "Takde internet. Cuba lagi sekejap.",
      inH: "You dah masuk.", inP: "Kod you: {k}. Screenshot ni, senang kalau tukar telefon.",
      next: "Seterusnya: Day {d}, {n}", inD: "{n} hari lagi", in1: "esok", final: "Yang terakhir bulan ni", starts: "Mula {d}",
      fillH: "Isi Day {d}", fillP: "Isi sebelum Day {d}. Seminit je.", fillE: "Isi sebelum bulan ni habis. Seminit je.", fillL: "Hari ni hari akhir. Seminit je.", doneH: "Dah isi Day {d}", edit: "Salah nombor? Betulkan", save: "Simpan", sure: "Betul, simpan", diff: "{p} beza banyak dari check-in lepas ({a} jadi {b}). Kalau betul, tekan sekali lagi.", wt: "Berat",
      rank: "Ranking", bw: "Berat", bs: "Ukuran", now: "Bulan ni", prev: "Bulan lepas", mineG: "Group ni", allG: "Semua group", avgG: "Purata setiap group", you: "you", nth: "You nombor {a} daripada {b}", cm5: "jumlah 5 ukuran",
      soon: "Ranking keluar lepas check-in kedua, mulai Day {d}.", empty: "Belum ada nombor untuk ranking ni.", emptyS: "Belum ada lagi. Isi semua 5 ukuran, dua check-in.",
      meNone: "Isi dua check-in bulan ni untuk masuk ranking.", meNoneS: "Isi semua 5 ukuran dalam dua check-in untuk masuk ranking ukuran.", meUp: "Bulan ni belum turun lagi. You je nampak ni. Ikut plan coach, check-in seterusnya kita tengok balik.", meOut: "Ranking ni kira turun je, jadi you tak disenaraikan. Nombor you tetap masuk, dan coach tengok macam biasa.",
      foot: "Kira dari check-in pertama setiap bulan. Yang belum turun tak keluar dalam senarai.", safe: "Jangan skip makan untuk kejar ranking. Yang turun perlahan lagi senang kekal.", part: "{a} daripada {b} orang dah isi Day {d}", dayAdd: "Isi Day {d}", dayFix: "Tukar nombor Day {d}", missH: "Isi Day {d}", missP: "Ada nombor masa tu? Tekan sini, atau tekan Day kat atas.", and: " dan ", oldH: "Isi Day yang dah lepas", oldP: "Pilih bulan dan Day, lepas tu isi. Ulang untuk setiap Day yang you ada. Tak ingat tepat? Pilih yang paling dekat.", oldM: "Bulan", oldD: "Day berapa", oldW: "Berat masa tu (kg)", eDate: "Pilih Day dulu.", oldOk: "Dah simpan untuk {d}. Ada lagi? Pilih Day lain.", oldHas: "Day ni dah ada nombor. Simpan akan tukar nombor tu.", oldL: "Yang dah ada", closed: "Cabaran group ni dah tutup. Graf you masih ada dalam tab Progress."
    },
    en: {
      waist: "Waist", hip: "Hips", chest: "Chest", arm: "Arm", thigh: "Thigh", yes: "Done",
      jP: "Weigh in on {n} of every month. The ranking uses percentages, so it's fair for every body size.", jStart: "Starts {d}. Add your name now, and your weight on that day.",
      name: "Name", nameP: "Only your short name shows in the ranking.", under: "Who is your coach?", underPick: "Choose your coach", underOther: "Another coach", underNo: "Not sure", underPh: "Your coach's name", eUnder: "Choose your coach.", phone: "WhatsApp number", phoneP: "Only your coach sees this.", sex: "Sex", f: "Female", m: "Male", height: "Height (cm)",
      weight: "Weight today (kg)", size: "Add body measurements", opt: "optional", sizeP: "In cm. Waist: at your belly button. Hips: the widest part. You can send without these. Fill in all 5 if you want to join the size ranking.", tip: "Weigh in the morning, before you eat. Use the same scale every time.",
      agreekg: "I'm 18 or older. I agree that members of all WDT coaching groups can see my short name, weight, total measurements and %.", agreepct: "I'm 18 or older. I agree that members of all WDT coaching groups can see my short name and %.", priv: "What we keep, and how to delete it", preg: "Pregnant or just had a baby? Ask your coach before you join.",
      join: "Send", joinWait: "Sending…", have: "Already have this app? Use your code", code: "8-letter code", go: "Enter", as: "Continue as {n}", asNo: "Not {n}? Fill in the form below.",
      eName: "Fill in your name.", ePhone: "Check your phone number.", eSex: "Choose your sex.", eHeight: "Check your height, in cm.", eWeight: "Check your weight, in kg.", eSize: "Check your {p} measurement, in cm.", eAgree: "Tick the box to agree first.",
      dup: "This number is already in the app. Open your old link, or ask your coach to send it again.", nogroup: "This group link doesn't work. Ask your coach for a new one.", nokey: "Code not found. Check it, or ask your coach.", busy: "A lot of people are joining right now. Try again in 10 minutes.", full: "This group is full. Ask your coach.", net: "No internet. Try again in a minute.",
      inH: "You're in.", inP: "Your code: {k}. Take a screenshot, it helps if you change phones.",
      next: "Next: Day {d}, {n}", inD: "in {n} days", in1: "tomorrow", final: "The last one this month", starts: "Starts {d}",
      fillH: "Fill in Day {d}", fillP: "Fill it in before Day {d}. It takes a minute.", fillE: "Fill it in before the month ends. It takes a minute.", fillL: "Today is the last day. It takes a minute.", doneH: "Day {d} is done", edit: "Wrong number? Fix it", save: "Save", sure: "It's right, save", diff: "{p} is very different from last time ({a} to {b}). If it's right, tap again.", wt: "Weight",
      rank: "Ranking", bw: "Weight", bs: "Size", now: "This month", prev: "Last month", mineG: "This group", allG: "All groups", avgG: "Average per group", you: "you", nth: "You're number {a} of {b}", cm5: "5 measurements added up",
      soon: "The ranking starts after the second check-in, from Day {d}.", empty: "No numbers for this ranking yet.", emptyS: "Nothing yet. It needs all 5 measurements in two check-ins.",
      meNone: "Fill in two check-ins this month to join the ranking.", meNoneS: "Fill in all 5 measurements in two check-ins to join the size ranking.", meUp: "No drop yet this month. Only you see this. Follow your coach's plan and look again at the next check-in.", meOut: "This ranking only counts people losing weight, so you're not listed. Your numbers are still saved, and your coach sees them as usual.",
      foot: "Counted from each person's first check-in of the month. Anyone not down yet isn't listed.", safe: "Don't skip meals to climb the ranking. Slow loss is easier to keep.", part: "{a} of {b} people have done Day {d}", dayAdd: "Fill in Day {d}", dayFix: "Change the Day {d} number", missH: "Fill in Day {d}", missP: "Got your numbers from then? Tap here, or tap a Day above.", and: " and ", oldH: "Fill in past days", oldP: "Choose the month and the Day, then fill it in. Repeat for each Day you have. Not sure of the exact day? Choose the closest one.", oldM: "Month", oldD: "Which Day", oldW: "Weight that day (kg)", eDate: "Choose the Day first.", oldOk: "Saved for {d}. Got more? Choose another Day.", oldHas: "This Day already has numbers. Saving will replace them.", oldL: "Already saved", closed: "This group challenge has closed. Your graphs are still in the Progress tab."
    }
  };
  const $ = function (id) { return document.getElementById(id); };
  let ctx = null;   // { lang(), key(), data(), send(body, el), open(key) } from index.html
  const t = function (k, v) { let s = T[ctx.lang()][k]; if (v) Object.keys(v).forEach(function (x) { s = s.split("{" + x + "}").join(v[x]); }); return s; };
  const every = function () { return (info && info.group.every) || (ctx.data() && ctx.data().board && ctx.data().board.group.every) || 5; };
  const fmt = function (d) { return W.dayFmt(d, every(), ctx.lang()); };   // "Day 20 (Dis)": Kimi wants days, not dates
  const dayList = function (n) { const l = B.season({ start: "2027-01-01", every: n }, "2027-01-01").rounds.map(function (r) { return r.day; }), z = l.pop(); return "Day " + l.join(", ") + (ctx.lang() === "en" ? " and " : " dan ") + z; };
  const val = function (id) { return W.num(String($(id).value).replace(",", ".")); };
  const minus = function (v, dp) { return (v < 0 ? "−" : v > 0 ? "+" : "") + Math.abs(v).toFixed(dp == null ? 1 : dp); };

  function numFields(p, old) {   // weight + 5 optional measurements (folded), shared by the join form, the check-in and old numbers
    return '<label class="f" for="' + p + 'weight">' + t(old ? "oldW" : "weight") + '</label><input id="' + p + 'weight" inputmode="decimal" autocomplete="off">' +
      (old ? "" : '<p class="sm mut" style="margin:8px 0 0">' + t("tip") + "</p>") +
      '<details class="szs" id="' + p + 'sizes"><summary>' + t("size") + ' <span class="mut">(' + t("opt") + ')</span></summary><p class="sm mut" style="margin:8px 0 0">' + t("sizeP") + '</p><div class="grid2">' +
      B.PARTS.map(function (k) { return '<div><label class="f" for="' + p + k + '">' + t(k) + '</label><input id="' + p + k + '" inputmode="decimal" autocomplete="off"></div>'; }).join("") + "</div></details>";
  }
  function openSizes(p) { if (B.PARTS.some(function (k) { return $(p + k).value.trim() !== ""; })) $(p + "sizes").open = true; }   // never hide numbers that are filled in
  function readNums(p) {   // -> { d } or { err, id }
    const d = { weight: val(p + "weight") };
    if (d.weight == null || d.weight < 25 || d.weight > 300) return { err: t("eWeight"), id: p + "weight" };
    for (let i = 0; i < B.PARTS.length; i++) {
      const k = B.PARTS[i], v = val(p + k);
      if (v == null && $(p + k).value.trim() === "") { d[k] = ""; continue; }
      if (v == null || v < 10 || v > 250) { $(p + "sizes").open = true; return { err: t("eSize", { p: t(k).toLowerCase() }), id: p + k }; }
      d[k] = v;
    }
    return { d: d };
  }

  // ---------- join (group link) ----------
  let info = null, mineC = null, sexV = "";
  const OTHER = "*";   // "another coach": they type the name
  function join(code) {
    const saved = localStorage.getItem(W.K.key);
    const ask = [W.api({ action: "groupInfo", g: code })];
    if (saved) ask.push(W.api({ action: "me", key: saved }).catch(function () { return null; }));
    $("join").innerHTML = '<div class="empty">…</div>';
    return Promise.all(ask).then(function (r) {
      if (r[1] && r[1].ok && r[1].client.group && r[1].client.group === String(code).toUpperCase()) return ctx.open(r[1].client.key);   // already a member on this phone
      if (!r[0] || !r[0].ok) { $("join").innerHTML = '<div class="card" style="margin-top:28px"><p>' + t("nogroup") + "</p></div>"; return; }
      info = r[0]; mineC = r[1] && r[1].ok ? r[1].client : null; renderJoin();
    }).catch(function () { $("join").innerHTML = '<div class="card" style="margin-top:28px"><p>' + t("net") + "</p></div>"; });
  }
  function renderJoin() {
    if (!info) return;
    const g = info.group, open = info.season.cur >= 0, keep = {};
    $("join").querySelectorAll("input,select").forEach(function (i) { keep[i.id] = i.type === "checkbox" ? i.checked : i.value; });
    const n1 = mineC ? String(mineC.name).replace(/\s*\(.*\)$/, "") : "";
    $("join").innerHTML = '<div class="card" style="margin-top:14px"><h2>' + esc(g.name) + '</h2><p class="sm mut" style="margin:6px 0 0">' + t("jP", { n: dayList(g.every) }) + "</p>" +
      (mineC ? '<button class="btn y" type="button" id="jAs">' + esc(t("as", { n: n1 })) + '</button><p class="sm mut" style="margin:8px 0 0">' + esc(t("asNo", { n: n1 })) + "</p>" : "") + "</div>" +
      '<form id="jForm" class="card" autocomplete="off" novalidate><label class="f" for="jName" style="margin-top:0">' + t("name") + '</label><input id="jName" maxlength="60" autocomplete="name"><div class="ftxt">' + t("nameP") + "</div>" +
      (info.coaches ? '<label class="f" for="jUnder">' + t("under") + '</label><select id="jUnder"><option value="">' + t("underPick") + "</option>" + info.coaches.map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + "</option>"; }).join("") + '<option value="' + OTHER + '">' + t("underOther") + '</option><option value="?">' + t("underNo") + '</option></select><input id="jUnderT" class="hide" maxlength="40" autocomplete="off" style="margin-top:8px" placeholder="' + esc(t("underPh")) + '" aria-label="' + esc(t("underPh")) + '">' : "") +
      '<label class="f" for="jPhone">' + t("phone") + '</label><input id="jPhone" inputmode="tel" autocomplete="tel" placeholder="012-345 6789"><div class="ftxt">' + t("phoneP") + "</div>" +
      '<div class="grid2"><div><label class="f">' + t("sex") + '</label><div class="gseg" id="jSex"><button type="button" data-v="f">' + t("f") + '</button><button type="button" data-v="m">' + t("m") + '</button></div></div><div><label class="f" for="jHeight">' + t("height") + '</label><input id="jHeight" inputmode="decimal" placeholder="160"></div></div>' +
      (open ? numFields("j_") : '<div class="note">' + t("jStart", { d: fmt(info.season.start) }) + "</div>") +
      '<label class="agree"><input type="checkbox" id="jAgree"><span>' + t(g.show === "pct" ? "agreepct" : "agreekg") + '</span></label><p class="sm" style="margin:8px 0 0"><a href="privasi.html?lang=' + ctx.lang() + W.demoQ + '" target="_blank" rel="noopener">' + t("priv") + '</a></p><p class="sm mut" style="margin:8px 0 0">' + t("preg") + "</p>" +
      '<button class="btn" type="submit" id="jBtn">' + t("join") + '</button><div class="saved bad" id="jErr"></div></form>' +
      (mineC ? "" : '<details class="card"><summary style="cursor:pointer;font-weight:700">' + t("have") + '</summary><label class="f" for="jCode">' + t("code") + '</label><input id="jCode" maxlength="12" autocapitalize="characters" autocomplete="off" style="text-transform:uppercase;letter-spacing:3px;font-weight:800"><button class="btn ghost" type="button" id="jCodeBtn">' + t("go") + '</button><div class="saved bad" id="jCodeErr"></div></details>');
    Object.keys(keep).forEach(function (id) { const e = $(id); if (e) { if (e.type === "checkbox") e.checked = keep[id]; else e.value = keep[id]; } });
    if (open) openSizes("j_");
    const paint = function () { $("jSex").querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.dataset.v === sexV); }); }; paint();
    $("jSex").onclick = function (e) { const b = e.target.closest("button"); if (b) { sexV = b.dataset.v; paint(); } };
    const other = function () { $("jUnderT").classList.toggle("hide", $("jUnder").value !== OTHER); };
    if ($("jUnder")) { other(); $("jUnder").onchange = function () { other(); if (this.value === OTHER) $("jUnderT").focus(); }; }
    const byKey = function (k, btn, err) {
      btn.disabled = true;
      W.api({ action: "join", g: g.code, key: k }).then(function (r) { btn.disabled = false; if (r && r.ok) ctx.open(r.key); else if (err) err.textContent = t(T.ms[r && r.error] ? r.error : "net"); }).catch(function () { btn.disabled = false; if (err) err.textContent = t("net"); });
    };
    if ($("jAs")) $("jAs").onclick = function () { byKey(mineC.key, this, $("jErr")); };
    if ($("jCodeBtn")) $("jCodeBtn").onclick = function () { const c = $("jCode").value.toUpperCase().replace(/[^A-Z0-9]/g, ""); if (c.length >= 6) byKey(c, this, $("jCodeErr")); };
    $("jForm").onsubmit = function (e) {
      e.preventDefault();
      const bad = function (m, id) { $("jErr").textContent = m; if (id) { $(id).focus(); } };
      const name = $("jName").value.trim(), phone = $("jPhone").value.replace(/\D/g, ""), h = val("jHeight");
      if (name.length < 2) return bad(t("eName"), "jName");
      const u = $("jUnder") ? $("jUnder").value : "?", under = u === OTHER ? $("jUnderT").value.trim() : u;
      if (!under) return bad(t("eUnder"), u === OTHER ? "jUnderT" : "jUnder");
      if (phone.length < 9 || phone.length > 14) return bad(t("ePhone"), "jPhone");
      if (!sexV) return bad(t("eSex"));
      if (h == null || h < 120 || h > 220) return bad(t("eHeight"), "jHeight");
      const body = { action: "join", g: g.code, lang: ctx.lang(), data: { name: name, phone: phone, sex: sexV, height: h, under: under === "?" ? "" : under } };
      if (open) { const n = readNums("j_"); if (n.err) return bad(n.err, n.id); body.week = Object.assign({ date: W.iso() }, n.d); }
      if (!$("jAgree").checked) return bad(t("eAgree"));
      $("jErr").textContent = ""; $("jBtn").disabled = true; $("jBtn").textContent = t("joinWait");
      W.api(body).then(function (r) {
        if (r && r.ok) return ctx.open(r.key, true);
        $("jBtn").disabled = false; $("jBtn").textContent = t("join"); bad(t({ name: "eName", phone: "ePhone", weight: "eWeight" }[r && r.error] || (T.ms[r && r.error] ? r.error : "net")));
      }).catch(function () { $("jBtn").disabled = false; $("jBtn").textContent = t("join"); bad(t("net")); });
    };
  }

  // ---------- ranking tab ----------
  let kind = "w", month = "", old = null, scope = "g", allB = {}, fresh = false, editing = false, sure = "";
  function monthBefore(m) { const d = W.parse(m + "-01"); d.setMonth(d.getMonth() - 1); return W.iso(d).slice(0, 7); }
  function refresh() {
    return W.api({ action: "board", key: ctx.key() }).then(function (r) { if (r && r.ok) { ctx.data().board = r.board; ctx.save(); if (typing()) renderList(); else render(); allB = {}; if (scope === "a") loadAll(); } }).catch(function () {});
  }
  function typing() { return Array.prototype.some.call(document.querySelectorAll("#rForm input,#oForm input"), function (i) { return i.value !== "" && i.value !== i.defaultValue && !(i.dataset.v0 === i.value); }) || !!($("oOut") && $("oOut").textContent); }
  function loadPrev() {
    const b = ctx.data().board, m = monthBefore(b.season.month);
    return W.api({ action: "board", key: ctx.key(), month: m }).then(function (r) { if (r && r.ok) { old = r.board; renderList(); } }).catch(function () {});
  }
  function loadAll() {
    const want = month;
    return W.api({ action: "board", all: true, key: ctx.key(), month: want === "prev" ? monthBefore(ctx.data().board.season.month) : undefined }).then(function (r) { if (r && r.ok && r.all) { allB[want] = r.all; renderList(); } }).catch(function () {});
  }
  function roundRow() {   // my saved check-in inside the current round
    const se = ctx.data().board.season, r = se.rounds[se.cur];
    if (!r) return null;
    return ctx.data().weekly.filter(function (w) { return w.date >= r.from && w.date <= r.to && W.num(w.weight) != null; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).pop() || null;
  }
  function status() {   // for Home: this round's day, done or not, the next day
    const b = ctx.data().board, se = b && b.season, r = se && se.rounds[se.cur], nx = se && se.rounds[se.cur + 1];
    return r && W.iso() <= r.to ? { day: r.day, done: !!roundRow(), next: nx ? nx.day : 0 } : null;
  }
  function render() {
    const d = ctx.data(), box = $("rankBox"); if (!d || !box) return;
    const b = d.board;
    if (!b) { box.innerHTML = b === null ? '<div class="card" style="margin-top:14px"><p style="margin:0">' + t("closed") + "</p></div>" : '<div class="empty">…</div>'; return; }
    const se = b.season, cur = se.rounds[se.cur], n = se.rounds.length, today = W.iso(), mine = roundRow(), nx = se.rounds[se.cur + 1], left = nx ? W.daysBetween(today, nx.from) : 0;
    const has = function (r) { return d.weekly.some(function (w) { return w.date >= r.from && w.date <= r.to && W.num(w.weight) != null; }); };
    const miss = se.rounds.filter(function (r, i) { return i < se.cur && !has(r); });   // days this month without a number
    if (!month) month = se.cur <= 0 && se.prev && !mine ? "prev" : se.cur <= 0 && se.prev ? "prev" : "now";
    if (month === "prev" && !old) loadPrev();
    let h = "";
    if (fresh) h += '<div class="card win"><h3 style="margin:0">' + t("inH") + '</h3><p class="sm" style="margin:4px 0 0">' + esc(t("inP", { k: ctx.key() })) + "</p></div>";
    // where we are this month
    h += '<div class="card" style="margin-top:14px"><h2>' + esc(b.group.name) + '</h2><div class="rounds">' + se.rounds.map(function (r, i) {
      const past = i < se.cur, dn = i === se.cur ? !!mine : past && has(r), c = (dn ? "on" : past ? "miss" : "") + (i === se.cur ? " cur" : ""), in_ = "<i></i>" + (n <= 11 ? "<s>" + r.day + "</s>" : "");
      return past ? '<button type="button" class="' + c + '" data-old="' + r.day + '" aria-label="' + esc(t(dn ? "dayFix" : "dayAdd", { d: r.day })) + '">' + in_ + "</button>" : '<span class="' + c + '">' + in_ + "</span>";
    }).join("") + "</div>" +
      '<div class="wkrow sm"><b>' + (se.cur < 0 ? t("starts", { d: fmt(se.start) }) : "Day " + cur.day) + '</b><span class="mut">' + (nx && cur ? t("next", { d: nx.day, n: left === 1 ? t("in1") : t("inD", { n: left }) }) : cur ? t("final") : "") + "</span></div>" +
      (miss.length ? '<button type="button" class="missb" data-old="' + miss[0].day + '"><b>' + t("missH", { d: miss.length > 1 ? miss.slice(0, -1).map(function (r) { return r.day; }).join(", ") + t("and") + miss[miss.length - 1].day : miss[0].day }) + "</b><span>" + t("missP") + "</span></button>" : "") + "</div>";
    // check-in form
    if (cur && today <= cur.to) {
      if (mine && !editing) h += '<div class="card"><div class="wkrow"><b>' + t("doneH", { d: cur.day }) + '</b><button type="button" class="pill" id="rEdit">' + t("edit") + '</button></div><div class="sm mut" style="margin-top:4px">' + esc(mine.weight) + " kg</div></div>";
      else h += '<form class="card hi" id="rForm" autocomplete="off" novalidate><h3 style="margin-bottom:2px">' + t("fillH", { d: cur.day }) + '</h3><p class="sm mut" style="margin:0">' + (cur.to === today ? t("fillL") : nx ? t("fillP", { d: nx.day }) : t("fillE")) + "</p>" + numFields("r_") + '<button class="btn" type="submit" id="rBtn">' + t("save") + '</button><div class="saved" id="rOut"></div></form>';
    }
    h += '<details class="card" id="oldBox"' + (oldOpen ? " open" : "") + '><summary style="cursor:pointer;font-weight:700">' + t("oldH") + '</summary><p class="sm mut" style="margin:8px 0 0">' + t("oldP") + '</p><form id="oForm" autocomplete="off" novalidate><label class="f" for="oMonth">' + t("oldM") + '</label><select id="oMonth"></select><label class="f">' + t("oldD") + '</label><div class="days" id="oDays"></div><div class="ftxt" id="oHas"></div>' + numFields("o_", true) + '<button class="btn ghost" type="submit" id="oBtn">' + t("save") + '</button><div class="saved" id="oOut">' + esc(oldMsg) + '</div></form><div class="chips" id="oList"></div></details>';
    h += '<div id="rankList"></div>';
    box.innerHTML = h;
    if ($("rEdit")) $("rEdit").onclick = function () { editing = true; render(); };
    if ($("rForm")) bindForm(mine);
    bindOld();
    box.querySelectorAll("[data-old]").forEach(function (x) { x.onclick = function () { openDay(+x.dataset.old); }; });
    renderList();
  }
  function bindForm(mine) {
    const ws = ctx.data().weekly.filter(function (w) { return !mine || w.date !== mine.date; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    const last = {}; ["weight"].concat(B.PARTS).forEach(function (k) { ws.forEach(function (w) { if (W.num(w[k]) != null) last[k] = W.num(w[k]); }); });
    ["weight"].concat(B.PARTS).forEach(function (k) { if (mine && mine[k] != null) { $("r_" + k).value = mine[k]; $("r_" + k).dataset.v0 = String(mine[k]); } if (last[k]) $("r_" + k).placeholder = last[k]; });
    if (B.PARTS.some(function (k) { return last[k]; })) $("r_sizes").open = true; else openSizes("r_");   // people who measure see the boxes straight away
    $("rForm").onsubmit = function (e) {
      e.preventDefault();
      const out = $("rOut"), r = readNums("r_"); out.className = "saved bad";
      if (r.err) { out.textContent = r.err; $(r.id).focus(); return; }
      const odd = ["weight"].concat(B.PARTS).filter(function (k) { return r.d[k] && last[k] && Math.abs(r.d[k] - last[k]) / last[k] > (k === "weight" ? 0.05 : 0.1); })[0];
      const sig = JSON.stringify(r.d);
      if (odd && sure !== sig) { sure = sig; out.textContent = t("diff", { p: odd === "weight" ? t("wt") : t(odd), a: last[odd], b: r.d[odd] }); $("rBtn").textContent = t("sure"); return; }
      sure = ""; $("rBtn").disabled = true; out.className = "saved";
      ctx.send({ action: "weekly", round: true, key: ctx.key(), lang: ctx.lang(), data: Object.assign({ date: mine ? mine.date : W.iso() }, r.d) }, out).then(function () { editing = false; month = "now"; render(); return refresh(); });
    };
  }
  // numbers from before they joined: any past date, saved like a normal check-in
  let oldOpen = false, oldMsg = "", oldM = "", oldD = 0, paintOld = null;
  function openDay(day) {   // a tap on Day 1, 5, 10 at the top opens the form for that day
    oldM = W.iso().slice(0, 7); oldD = day; oldOpen = true;
    $("oldBox").open = true; $("oMonth").value = oldM; paintOld(true);
    $("oldBox").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    $("o_weight").focus({ preventScroll: true });
  }
  function bindOld() {
    const ws = function () { return ctx.data().weekly.filter(function (w) { return W.num(w.weight) != null; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }); };
    const l = ws().slice(0, 12);
    $("oList").innerHTML = l.length ? '<span class="sm mut" style="width:100%">' + t("oldL") + "</span>" + l.map(function (w) { return '<span class="chip">' + fmt(w.date) + " · " + esc(w.weight) + " kg</span>"; }).join("") : "";
    $("oldBox").ontoggle = function () { oldOpen = this.open; };
    // months: this one (Days before the current check-in) and the 5 before it
    const today = W.iso(), se = ctx.data().board.season, ms = [];
    const daysOf = function (m) { return B.season({ start: m + "-01", every: every() }, today, m).rounds.filter(function (r) { return m < today.slice(0, 7) ? true : r.to < today && !(se.rounds[se.cur] && se.rounds[se.cur].day === r.day); }); };
    for (let i = 0, m = today.slice(0, 7); i < 6; i++, m = monthBefore(m)) if (daysOf(m).length) ms.push(m);
    if (ms.indexOf(oldM) < 0) { oldM = ms[0]; oldD = 0; }
    $("oMonth").innerHTML = ms.map(function (m) { return '<option value="' + m + '"' + (m === oldM ? " selected" : "") + ">" + esc(W.month(m, ctx.lang())) + " " + m.slice(0, 4) + "</option>"; }).join("");
    const round = function () { return daysOf(oldM).filter(function (r) { return r.day === oldD; })[0]; };
    const saved = function (r) { return r && ws().filter(function (x) { return x.date >= r.from && x.date <= r.to; })[0]; };
    const paint = function (fill) {
      $("oDays").innerHTML = daysOf(oldM).map(function (r) { return '<button type="button" data-d="' + r.day + '" class="' + (r.day === oldD ? "on" : saved(r) ? "has" : "") + '">Day ' + r.day + "</button>"; }).join("");
      if (!fill) return;
      const w = saved(round());
      $("oHas").textContent = w ? t("oldHas") : ""; $("oOut").textContent = "";
      ["weight"].concat(B.PARTS).forEach(function (k) { $("o_" + k).value = w && w[k] != null ? w[k] : ""; });
      openSizes("o_");
    };
    paint(false); paintOld = paint;
    $("oMonth").onchange = function () { oldM = this.value; oldD = 0; paint(true); };
    $("oDays").onclick = function (e) { const b = e.target.closest("button"); if (b) { oldD = +b.dataset.d; paint(true); } };
    $("oForm").onsubmit = function (e) {
      e.preventDefault();
      const out = $("oOut"), rd = round(); out.className = "saved bad";
      if (!rd) { out.textContent = t("eDate"); return; }
      const w = saved(rd), date = w ? w.date : rd.from;
      const r = readNums("o_"); if (r.err) { out.textContent = r.err; $(r.id).focus(); return; }
      $("oBtn").disabled = true; out.className = "saved";
      ctx.send({ action: "weekly", round: true, key: ctx.key(), lang: ctx.lang(), data: Object.assign({ date: date }, r.d) }, out).then(function () { oldOpen = true; oldMsg = t("oldOk", { d: fmt(date) }); oldD = 0; render(); oldMsg = ""; return refresh(); });
    };
  }
  function rowHtml(x, k) {
    return '<li class="rk' + (x.me ? " me" : "") + (x.pos <= 3 ? " t3" : "") + '"><b class="pos">' + x.pos + '</b><div class="nm"><b>' + esc(x.name) + (x.me ? ' <span class="tagme">' + t("you") + "</span>" : "") + "</b>" + (x.group ? "<small>" + esc(x.group) + "</small>" : "") + (x.from != null ? "<small>" + x.from + " → " + x.to + " kg</small>" : x.diff != null ? "<small>" + t("cm5") + "</small>" : "") + '</div><div class="pc"><b>−' + x.pct.toFixed(1) + "%</b>" + (x.diff != null ? "<small>" + minus(x.diff) + (k === "w" ? " kg" : " cm") + "</small>" : "") + "</div></li>";
  }
  function renderList() {
    const cur = ctx.data().board, all = scope === "a", b = all ? allB[month] : month === "prev" ? old : cur, el = $("rankList"); if (!el) return;
    const seg = function (id, opts, on) { return '<div class="gseg" id="' + id + '">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '" class="' + (o[0] === on ? "on" : "") + '">' + o[1] + "</button>"; }).join("") + "</div>"; };
    let h = '<div class="card"><div class="wkrow" style="align-items:center"><h2>' + t("rank") + "</h2>" + (cur.season.prev ? '<div class="mini">' + seg("rMonth", [["now", t("now")], ["prev", t("prev")]], month) + "</div>" : "") + "</div>" + (cur.many ? '<div style="margin-top:12px">' + seg("rScope", [["g", t("mineG")], ["a", t("allG")]], scope) + "</div>" : "") + '<div style="margin-top:' + (cur.many ? 6 : 12) + 'px">' + seg("rKind", [["w", t("bw")], ["s", t("bs")]], kind) + "</div>";
    if (!b) h += '<div class="empty">…</div></div>';
    else {
      const bd = b.boards[kind], me = b.me || {}, mv = me[kind];
      if (bd.rows.length) {
        h += '<ol class="rks">' + bd.rows.map(function (x) { return rowHtml(x, kind); }).join("") + (bd.mine && !bd.rows.some(function (x) { return x.me; }) ? '<li class="gapdots" aria-hidden="true">···</li>' + rowHtml(bd.mine, kind) : "") + "</ol>";
      } else h += '<div class="empty">' + (month === "now" && cur.season.cur <= 0 && cur.season.rounds[1] ? t("soon", { d: cur.season.rounds[1].day }) : t(kind === "w" ? "empty" : "emptyS")) + "</div>";
      const note = bd.mine ? t("nth", { a: bd.mine.pos, b: bd.ranked }) : me.why ? t("meOut") : mv ? t("meUp") : bd.rows.length ? t(kind === "w" ? "meNone" : "meNoneS") : "";
      if (note) h += '<div class="note">' + (bd.mine ? "<b>" + esc(note) + "</b>" : esc(note)) + "</div>";
      if (all && b.groups.some(function (g) { return g.avgW != null; })) h += '<div class="sm" style="margin-top:14px"><b>' + t("avgG") + "</b></div>" + b.groups.map(function (g) { const v = g[kind === "w" ? "avgW" : "avgS"]; return '<div class="wkrow sm" style="padding:6px 0;border-top:1px solid var(--line);margin-top:4px"><span>' + esc(g.name) + "</span><b>" + (v == null ? "–" : minus(-v) + "%") + "</b></div>"; }).join("");
      if (!all && month === "now" && b.season.cur >= 0) h += '<p class="sm mut" style="margin:10px 0 0">' + t("part", { a: b.filled, b: b.total, d: b.season.rounds[b.season.cur].day }) + "</p>";
      h += '<p class="sm mut" style="margin:6px 0 0">' + t("foot") + " " + t("safe") + "</p></div>";
    }
    el.innerHTML = h;
    $("rKind").onclick = function (e) { const x = e.target.closest("button"); if (x) { kind = x.dataset.v; renderList(); } };
    if ($("rMonth")) $("rMonth").onclick = function (e) { const x = e.target.closest("button"); if (x) { month = x.dataset.v; if (month === "prev" && !old) loadPrev(); if (scope === "a" && !allB[month]) loadAll(); renderList(); } };
    if ($("rScope")) $("rScope").onclick = function (e) { const x = e.target.closest("button"); if (x) { scope = x.dataset.v; if (scope === "a" && !allB[month]) loadAll(); renderList(); } };
  }
  window.WDTGroup = { init: function (c) { ctx = c; }, join: join, renderJoin: renderJoin, render: render, refresh: refresh, status: status, joined: function () { fresh = true; } };
})();
