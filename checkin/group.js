/* TPFM Weight Loss Leaderboard: group challenge on the member's phone. Join form (?g=GROUPCODE), check-in every few days, leaderboard. */
(function () {
  const W = window.WDT, B = window.WDTBoard, esc = W.esc;
  const T = {
    ms: {
      waist: "Pinggang", hip: "Pinggul", chest: "Dada", arm: "Lengan", thighL: "Peha kiri", thighR: "Peha kanan", yes: "Sudah diisi",
      jP: "Timbang pada {n} setiap bulan. Ranking dikira mengikut peratus, jadi adil untuk semua saiz badan.", jStart: "Bermula {d}. Isi nama dahulu, dan isi berat anda pada tarikh itu.", jMust: "Day pertama dan Day terakhir wajib diisi untuk menyertai ranking.", jMust_i: "Day pertama dan Day terakhir setiap Season wajib diisi untuk menyertai ranking.",
      name: "Nama", nameP: "Hanya nama pendek dipaparkan dalam ranking.", under: "Siapakah coach anda?", underP: "Tulis nama penuh, bukan singkatan.", underPh: "Contoh: Coach Kimi", eUnder: "Sila tulis nama penuh coach anda, contohnya Coach Kimi. Jangan gunakan singkatan.", phone: "Nombor WhatsApp", phoneP: "Hanya coach boleh melihatnya. Nombor ini juga untuk masuk jika anda menukar telefon.", sex: "Jantina", f: "Perempuan", m: "Lelaki", height: "Tinggi (cm)",
      weight: "Berat hari ini (kg)", size: "Tambah ukuran badan", opt: "tidak wajib", sizeP: "Dalam cm. Pinggang: ukur pada paras pusat. Pinggul dan peha: bahagian paling besar. Anda boleh menghantar tanpa ukuran. Isi semua ukuran jika mahu menyertai ranking ukuran.", tip: "Timbang pada waktu pagi, sebelum makan. Gunakan penimbang yang sama setiap kali.",
      agreekg: "Saya berumur 18 tahun ke atas. Saya bersetuju ahli semua group coaching TPFM dapat melihat nama pendek, berat, jumlah ukuran dan % saya.", agreepct: "Saya berumur 18 tahun ke atas. Saya bersetuju ahli semua group coaching TPFM dapat melihat nama pendek dan % saya.", priv: "Data yang kami simpan dan cara memadamnya", preg: "Mengandung atau baru bersalin? Sila tanya coach anda sebelum menyertai.",
      join: "Hantar", joinWait: "Sedang dihantar…", have: "Sudah ada app ini? Masuk di sini", as: "Teruskan sebagai {n}", asNo: "Bukan {n}? Isi borang di bawah.",
      eName: "Sila isi nama anda.", ePhone: "Sila semak nombor telefon anda.", eSex: "Sila pilih jantina.", eHeight: "Sila semak tinggi anda, dalam cm.", eWeight: "Sila semak berat anda, dalam kg.", eSize: "Sila semak ukuran {p}, dalam cm.", eTwo: "Sila isi kedua-dua peha, kiri dan kanan.", eAgree: "Sila tekan kotak persetujuan dahulu.",
      dup: "Nombor ini sudah ada dalam app. Tekan Masuk di bawah untuk membuka app anda.", nogroup: "Link group ini tidak berfungsi. Sila minta link baharu daripada coach.", nokey: "Kod tidak dijumpai. Sila semak semula atau tanya coach anda.", busy: "Ramai sedang mengisi sekarang. Sila cuba lagi dalam 10 minit.", full: "Group ini sudah penuh. Sila tanya coach anda.", net: "Tiada internet. Sila cuba sebentar lagi.", again: "Cuba lagi",
      inH: "Pendaftaran anda berjaya.", inN: "Seterusnya, timbang pada Day {d}. Day {a} dan Day {z} wajib diisi untuk menyertai ranking.", inP: "Tukar telefon nanti? Buka link group ini dan masuk dengan nombor telefon anda.",
      next: "Seterusnya: Day {d}, {n}", inD: "{n} hari lagi", in1: "esok", final: "Yang terakhir bulan ini", starts: "Bermula {d}",
      fillH: "Isi Day {d}", fillP: "Isi sebelum Day {d}. Seminit sahaja.", fillE: "Isi sebelum bulan ini tamat. Seminit sahaja.", fillL: "Hari ini hari terakhir. Seminit sahaja.", doneH: "Day {d} sudah diisi", waitQ: "Nombor anda disimpan dalam telefon. Ia akan dihantar sendiri.", edit: "Betulkan nombor", save: "Simpan", sure: "Betul, simpan", diff: "{p} jauh berbeza dari check-in lalu ({a} kepada {b}). Jika betul, tekan sekali lagi.", wt: "Berat",
      rank: "Ranking", bw: "Berat", bs: "Ukuran", now: "Bulan ini", prev: "Bulan lalu", mineG: "Group ini", allG: "Semua group", perS: "Pilih Season", perM: "Pilih bulan", by: "Kedudukan mengikut % turun", chg: "Tukar", avgG: "Purata setiap group", you: "anda", nth: "Anda nombor {a} daripada {b}", grats: "Tahniah, {n}", down: "Turun {v} {m}.", cm5: "jumlah ukuran",
      soon: "Ranking dipaparkan selepas check-in kedua, mulai Day {d}.", empty: "Belum ada nombor untuk ranking ini.", emptyZ: "Ranking akhir dipaparkan selepas ahli mengisi Day {z}.", emptyS: "Belum ada lagi. Isi semua ukuran pada Day {a} dan Day {z}.",
      one: "Satu lagi check-in untuk menyertai ranking: Day {d}.", 
      meNone: "Isi Day {a} dan Day {z} untuk menyertai ranking.", need: "Isi Day {d} untuk menyertai ranking. Day {a} dan Day {z} wajib diisi.", must: "Wajib untuk ranking: Day {a} dan Day {z}", fillM: "Wajib untuk ranking.", meNoneS: "Isi semua ukuran pada Day {a} dan Day {z} untuk menyertai ranking ukuran.", meUp: "Bulan ini belum turun lagi. Hanya anda yang melihat mesej ini. Ikut plan coach, dan kita semak semula pada check-in seterusnya.", meOut: "Ranking ini hanya mengira penurunan, jadi anda tidak disenaraikan. Nombor anda tetap direkodkan dan coach menyemaknya seperti biasa.",
      foot: "Kedudukan mengikut % turun, dikira dari Day {a}. Day {a} dan Day {z} wajib diisi. Ahli yang belum turun tidak disenaraikan.", footA: "Semua group dikira sebulan penuh, mengikut % turun. Untuk group anda, Day {a} dan Day {z} wajib diisi. Ahli yang belum turun tidak disenaraikan.", safe: "Jangan skip makan untuk mengejar ranking. Penurunan yang perlahan lebih mudah dikekalkan.", part: "{a} daripada {b} orang sudah mengisi Day {d}", dayAdd: "Isi Day {d}", dayFix: "Tukar nombor Day {d}", missH: "Isi Day {d}", missP: "Ada nombor untuk hari itu? Tekan di sini, atau tekan Day di atas.", and: " dan ", oldH: "Isi Day yang sudah lepas", oldP: "Pilih bulan dan Day, kemudian isi. Ulang untuk setiap Day yang anda ada. Tidak ingat dengan tepat? Pilih yang paling hampir.", oldM: "Bulan", oldD: "Day berapa", oldW: "Berat ketika itu (kg)", eDate: "Pilih Day dahulu.", oldOk: "Sudah disimpan untuk {d}. Ada lagi? Pilih Day lain.", oldHas: "Day ini sudah ada nombor. Simpan akan menukar nombor itu.", oldL: "Yang sudah ada", closed: "Cabaran group ini sudah ditutup. Graf anda masih ada dalam tab Progress.",
      // groups with their own days: two seasons a month (Kimi, 25 Dec), each with its own ranking
      final_i: "Yang terakhir untuk Season {s}", nextS: "Season {s} bermula Day {d}", meUp_i: "Season ini belum turun lagi. Hanya anda yang melihat mesej ini. Ikut plan coach, dan kita semak semula pada check-in seterusnya.",
      own: "Berat asal program", ownH: "Sudah lama dalam program?", ownP: "Isi berat anda semasa mula-mula menyertai program. App akan mengira jumlah penurunan anda dari hari pertama.", ownW: "Berat asal (kg)", ownM: "Bulan mula", ownY: "Tahun", ownPick: "Pilih", eOwn: "Sila semak berat asal anda, dalam kg.", eOwnM: "Sila pilih bulan dan tahun anda mula. Tidak ingat dengan tepat? Pilih yang paling hampir."
    },
    en: {
      waist: "Waist", hip: "Hips", chest: "Chest", arm: "Arm", thighL: "Left thigh", thighR: "Right thigh", yes: "Done",
      jP: "Weigh in on {n} of every month. The ranking uses percentages, so it's fair for every body size.", jStart: "Starts {d}. Add your name now, and your weight on that day.", jMust: "The first Day and the last Day are a must for the ranking.", jMust_i: "The first Day and the last Day of each Season are a must for the ranking.",
      name: "Name", nameP: "Only your short name shows in the ranking.", under: "Who is your coach?", underP: "Type the full name, no short forms.", underPh: "Example: Coach Kimi", eUnder: "Type your coach's full name, for example Coach Kimi. No short forms.", phone: "WhatsApp number", phoneP: "Only your coach sees this. It's also how you get back in if you change phones.", sex: "Sex", f: "Female", m: "Male", height: "Height (cm)",
      weight: "Weight today (kg)", size: "Add body measurements", opt: "optional", sizeP: "In cm. Waist: at your belly button. Hips and thighs: the widest part. You can send without these. Fill in all of them if you want to join the size ranking.", tip: "Weigh in the morning, before you eat. Use the same scale every time.",
      agreekg: "I'm 18 or older. I agree that members of all TPFM coaching groups can see my short name, weight, total measurements and %.", agreepct: "I'm 18 or older. I agree that members of all TPFM coaching groups can see my short name and %.", priv: "What we keep, and how to delete it", preg: "Pregnant or just had a baby? Ask your coach before you join.",
      join: "Send", joinWait: "Sending…", have: "Already have this app? Enter here", as: "Continue as {n}", asNo: "Not {n}? Fill in the form below.",
      eName: "Fill in your name.", ePhone: "Check your phone number.", eSex: "Choose your sex.", eHeight: "Check your height, in cm.", eWeight: "Check your weight, in kg.", eSize: "Check your {p} measurement, in cm.", eTwo: "Fill in both thighs, left and right.", eAgree: "Tick the box to agree first.",
      dup: "This number is already in the app. Tap Enter below to open your app.", nogroup: "This group link doesn't work. Ask your coach for a new one.", nokey: "Code not found. Check it, or ask your coach.", busy: "A lot of people are joining right now. Try again in 10 minutes.", full: "This group is full. Ask your coach.", net: "No internet. Try again in a minute.", again: "Try again",
      inH: "You're in.", inN: "Next, weigh in on Day {d}. Day {a} and Day {z} are a must for the ranking.", inP: "Changing phones later? Open this group link and enter with your phone number.",
      next: "Next: Day {d}, {n}", inD: "in {n} days", in1: "tomorrow", final: "The last one this month", starts: "Starts {d}",
      fillH: "Fill in Day {d}", fillP: "Fill it in before Day {d}. It takes a minute.", fillE: "Fill it in before the month ends. It takes a minute.", fillL: "Today is the last day. It takes a minute.", doneH: "Day {d} is done", waitQ: "Your number is saved on your phone. It will send by itself.", edit: "Wrong number? Fix it", save: "Save", sure: "It's right, save", diff: "{p} is very different from last time ({a} to {b}). If it's right, tap again.", wt: "Weight",
      rank: "Ranking", bw: "Weight", bs: "Size", now: "This month", prev: "Last month", mineG: "This group", allG: "All groups", perS: "Choose a Season", perM: "Choose a month", by: "Places go by % lost", chg: "Change", avgG: "Average per group", you: "you", nth: "You're number {a} of {b}", grats: "Well done, {n}", down: "Down {v} {m}.", cm5: "measurements added up",
      soon: "The ranking starts after the second check-in, from Day {d}.", empty: "No numbers for this ranking yet.", emptyZ: "The final ranking shows once members have done Day {z}.", emptyS: "Nothing yet. It needs all the measurements on Day {a} and Day {z}.",
      one: "One more check-in to join the ranking: Day {d}.", 
      meNone: "Fill in Day {a} and Day {z} to join the ranking.", need: "Fill in Day {d} to join the ranking. Day {a} and Day {z} are a must.", must: "A must for the ranking: Day {a} and Day {z}", fillM: "A must for the ranking.", meNoneS: "Fill in all the measurements on Day {a} and Day {z} to join the size ranking.", meUp: "No drop yet this month. Only you see this. Follow your coach's plan and look again at the next check-in.", meOut: "This ranking only counts people losing weight, so you're not listed. Your numbers are still saved, and your coach sees them as usual.",
      foot: "Ranked by % lost since Day {a}. Day {a} and Day {z} are a must. Anyone not down yet isn't listed.", footA: "All groups are counted over the whole month, by % lost. For your group, Day {a} and Day {z} are a must. Anyone not down yet isn't listed.", safe: "Don't skip meals to climb the ranking. Slow loss is easier to keep.", part: "{a} of {b} people have done Day {d}", dayAdd: "Fill in Day {d}", dayFix: "Change the Day {d} number", missH: "Fill in Day {d}", missP: "Got your numbers from then? Tap here, or tap a Day above.", and: " and ", oldH: "Fill in past days", oldP: "Choose the month and the Day, then fill it in. Repeat for each Day you have. Not sure of the exact day? Choose the closest one.", oldM: "Month", oldD: "Which Day", oldW: "Weight that day (kg)", eDate: "Choose the Day first.", oldOk: "Saved for {d}. Got more? Choose another Day.", oldHas: "This Day already has numbers. Saving will replace them.", oldL: "Already saved", closed: "This group challenge has closed. Your graphs are still in the Progress tab.",
      final_i: "The last one for Season {s}", nextS: "Season {s} starts Day {d}", meUp_i: "No drop yet this season. Only you see this. Follow your coach's plan and look again at the next check-in.",
      own: "Program starting weight", ownH: "Been in the program for a while?", ownP: "Fill in your weight from when you first joined the program. The app works out your total loss since day one.", ownW: "Starting weight (kg)", ownM: "Month you started", ownY: "Year", ownPick: "Choose", eOwn: "Check your starting weight, in kg.", eOwnM: "Choose the month and year you started. Not sure? Choose the closest one."
    }
  };
  const $ = function (id) { return document.getElementById(id); }, UI = window.WDTUI;
  const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';   // Lucide check
  let ctx = null;   // { lang(), key(), data(), send(body, el), open(key) } from index.html
  let perSeason = false;   // true while drawing something that is counted per season
  const t = function (k, v) { let s = T[ctx.lang()][(perSeason && T.ms[k + "_i"]) ? k + "_i" : k]; if (v) Object.keys(v).forEach(function (x) { s = s.split("{" + x + "}").join(v[x]); }); return s; };
  const group = function () { return (info && info.group) || (ctx.data() && ctx.data().board && ctx.data().board.group) || { every: 5 }; };
  const fmt = function (d) { return W.dayFmt(d, group(), ctx.lang()); };   // "Day 20 (Dis)": Kimi wants days, not dates
  const val = function (id) { return W.num(String($(id).value).replace(",", ".")); };
  const minus = function (v, dp) { return (v < 0 ? "−" : v > 0 ? "+" : "") + Math.abs(v).toFixed(dp == null ? 1 : dp); };

  function numFields(p, old) {   // weight + optional measurements (folded), shared by the join form, the check-in and old numbers
    return '<label class="f" for="' + p + 'weight">' + t(old ? "oldW" : "weight") + '</label><input id="' + p + 'weight" inputmode="decimal" autocomplete="off">' +
      (old ? "" : '<p class="sm mut" style="margin:8px 0 0">' + t("tip") + "</p>") +
      '<details class="szs" id="' + p + 'sizes"><summary>' + t("size") + ' <span class="mut">(' + t("opt") + ')</span></summary><p class="sm mut" style="margin:8px 0 0">' + t("sizeP") + '</p><div class="grid2">' +
      W.SIZES.map(function (k) { return '<div><label class="f" for="' + p + k + '">' + t(k) + '</label><input id="' + p + k + '" inputmode="decimal" autocomplete="off"></div>'; }).join("") + "</div></details>";
  }
  // the weight someone started the program with, for members who were here long before the app (join form + Progress)
  function ownFields(p, w, m) {
    const y = +W.iso().slice(0, 4), my = m || "", opt = function (v, l, on) { return '<option value="' + v + '"' + (on ? " selected" : "") + ">" + esc(l) + "</option>"; };
    let ms = opt("", t("ownPick"), !m), ys = ms;
    for (let i = 1; i <= 12; i++) { const v = (i < 10 ? "0" : "") + i; ms += opt(v, W.month("2027-" + v, ctx.lang()), v === my.slice(5, 7)); }
    for (let i = y; i > y - 15; i--) ys += opt(i, i, String(i) === my.slice(0, 4));
    return '<label class="f" for="' + p + 'w">' + t("ownW") + '</label><input id="' + p + 'w" inputmode="decimal" autocomplete="off" value="' + esc(w || "") + '"><div class="grid2"><div><label class="f" for="' + p + 'm">' + t("ownM") + '</label><select id="' + p + 'm">' + ms + '</select></div><div><label class="f" for="' + p + 'y">' + t("ownY") + '</label><select id="' + p + 'y">' + ys + "</select></div></div>";
  }
  function readOwn(p) {   // -> { weight, month }, null = left empty, or { err }
    if (!$(p + "w").value.trim()) return null;
    const w = val(p + "w"), y = $(p + "y").value, m = $(p + "m").value;
    if (w == null || w < 25 || w > 300) return { err: t("eOwn"), id: p + "w" };
    if (!y || !m || y + "-" + m > W.iso().slice(0, 7)) return { err: t("eOwnM"), id: p + (m ? "y" : "m") };
    return { weight: w, month: y + "-" + m };
  }
  function openSizes(p) { if (W.SIZES.some(function (k) { return $(p + k).value.trim() !== ""; })) $(p + "sizes").open = true; }   // never hide numbers that are filled in
  function readNums(p, was) {   // was = what is saved for that Day -> { d } or { err, id }
    const d = { weight: val(p + "weight") };
    if (d.weight == null || d.weight < 25 || d.weight > 300) return { err: t("eWeight"), id: p + "weight" };
    for (let i = 0; i < W.SIZES.length; i++) {
      const k = W.SIZES[i], v = val(p + k);
      if (v == null && $(p + k).value.trim() === "") { d[k] = ""; continue; }
      if (v == null || v < 10 || v > 250) { $(p + "sizes").open = true; return { err: t("eSize", { p: t(k).toLowerCase() }), id: p + k }; }
      d[k] = v;
    }
    if ((d.thighL === "") !== (d.thighR === "")) { $(p + "sizes").open = true; return { err: t("eTwo"), id: p + (d.thighL === "" ? "thighL" : "thighR") }; }   // one side today and both next time would look like a change
    return { d: W.thigh(d, was) };
  }

  // ---------- join (group link) ----------
  let info = null, mineC = null, sexV = "";
  function join(code) {
    const saved = localStorage.getItem(W.K.key);
    const ask = [W.api({ action: "groupInfo", g: code })];
    if (saved) ask.push(W.api({ action: "me", key: saved }).catch(function () { return null; }));
    $("join").innerHTML = '<div class="empty">…</div>';
    return Promise.all(ask).then(function (r) {
      if (r[1] && r[1].ok && r[1].client.group && r[1].client.group === String(code).toUpperCase()) return ctx.open(r[1].client.key);   // already a member on this phone
      if (!r[0] || !r[0].ok) { $("join").innerHTML = '<div class="card" style="margin-top:28px"><p>' + t("nogroup") + "</p></div>"; return; }
      info = r[0]; mineC = r[1] && r[1].ok ? r[1].client : null; renderJoin();
    }).catch(function () { $("join").innerHTML = '<div class="card" style="margin-top:28px"><p>' + t("net") + '</p><button class="btn ghost" type="button" id="jAgain">' + t("again") + "</button></div>"; $("jAgain").onclick = function () { join(code); }; });
  }
  function renderJoin() {
    if (!info) return;
    const g = info.group, open = info.season.cur >= 0, keep = {};
    $("join").querySelectorAll("input,select").forEach(function (i) { keep[i.id] = i.type === "checkbox" ? i.checked : i.value; });
    const n1 = mineC ? String(mineC.name).replace(/\s*\(.*\)$/, "") : "";
    $("join").innerHTML = '<div class="brandbox"><img src="logo.png" alt="T.E.A.M Power Fit Malaysia" width="150" height="85"></div><div class="card" style="margin-top:14px"><h2>' + esc(g.name) + '</h2><p class="sm mut" style="margin:6px 0 0">' + t("jP", { n: W.dayList(g, ctx.lang()) }) + " " + t(B.plan(g.days) ? "jMust_i" : "jMust") + "</p>" +
      (mineC ? '<button class="btn y" type="button" id="jAs">' + esc(t("as", { n: n1 })) + '</button><p class="sm mut" style="margin:8px 0 0">' + esc(t("asNo", { n: n1 })) + "</p>" : "") + "</div>" +
      '<form id="jForm" class="card" autocomplete="off" novalidate><label class="f" for="jName" style="margin-top:0">' + t("name") + '</label><input id="jName" maxlength="60" autocomplete="name"><div class="ftxt">' + t("nameP") + "</div>" +
      '<label class="f" for="jUnder">' + t("under") + '</label><input id="jUnder" maxlength="40" autocomplete="off" autocapitalize="words" placeholder="' + esc(t("underPh")) + '"><div class="ftxt">' + t("underP") + "</div>" +
      '<label class="f" for="jPhone">' + t("phone") + '</label><input id="jPhone" inputmode="tel" autocomplete="tel" placeholder="012-345 6789"><div class="ftxt">' + t("phoneP") + "</div>" +
      '<div class="grid2"><div><label class="f">' + t("sex") + '</label><div class="gseg" id="jSex"><button type="button" data-v="f">' + t("f") + '</button><button type="button" data-v="m">' + t("m") + '</button></div></div><div><label class="f" for="jHeight">' + t("height") + '</label><input id="jHeight" inputmode="decimal" placeholder="160"></div></div>' +
      (open ? numFields("j_") : '<div class="note">' + t("jStart", { d: fmt(info.season.start) }) + "</div>") +
      '<details class="szs" id="j0box"><summary>' + t("ownH") + ' <span class="mut">(' + t("opt") + ')</span></summary><p class="sm mut" style="margin:8px 0 0">' + t("ownP") + "</p>" + ownFields("j0") + "</details>" +
      '<label class="agree"><input type="checkbox" id="jAgree"><span>' + t(g.show === "pct" ? "agreepct" : "agreekg") + '</span></label><p class="sm" style="margin:0"><a class="lk" style="padding-left:0;padding-right:0" href="privasi.html?lang=' + ctx.lang() + W.demoQ + '" target="_blank" rel="noopener">' + t("priv") + '</a></p><p class="sm mut" style="margin:0">' + t("preg") + "</p>" +
      '<button class="btn" type="submit" id="jBtn">' + t("join") + '</button><div class="saved bad" id="jErr"></div></form>' +
      '<details class="card" id="jIn"><summary style="cursor:pointer;font-weight:700">' + t("have") + '</summary><div id="jInBox"></div></details>';
    Object.keys(keep).forEach(function (id) { const e = $(id); if (e) { if (e.type === "checkbox") e.checked = keep[id]; else e.value = keep[id]; } });
    if (open) openSizes("j_");
    if ($("j0w").value) $("j0box").open = true;
    const paint = function () { $("jSex").querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.dataset.v === sexV); }); }; paint();
    $("jSex").onclick = function (e) { const b = e.target.closest("button"); if (b) { sexV = b.dataset.v; paint(); } };
    const byKey = function (k, btn, err) {
      btn.disabled = true;
      W.api({ action: "join", g: g.code, key: k }).then(function (r) { btn.disabled = false; if (r && r.ok) ctx.open(r.key); else if (err) err.textContent = t(T.ms[r && r.error] ? r.error : "net"); }).catch(function () { btn.disabled = false; if (err) err.textContent = t("net"); });
    };
    if ($("jAs")) $("jAs").onclick = function () { byKey(mineC.key, this, $("jErr")); };
    const inF = W.enterBox($("jInBox"), "jCode", ctx.lang(), function (k) { return W.api({ action: "join", g: g.code, key: k }).then(function (r) { if (!r || !r.ok) return r || {}; ctx.open(r.key); }); });
    if (keep.jCodeIn) { $("jIn").open = true; inF.fill(keep.jCodeIn, /[a-z]/i.test(keep.jCodeIn)); }
    $("jForm").onsubmit = function (e) {
      e.preventDefault();
      const bad = function (m, id) { $("jErr").textContent = m; if (id) { $(id).focus(); } };
      const name = $("jName").value.trim(), phone = $("jPhone").value.replace(/\D/g, ""), h = val("jHeight");
      if (name.length < 2) return bad(t("eName"), "jName");
      const under = W.coachFull($("jUnder").value, info.coaches);
      if (!under) return bad(t("eUnder"), "jUnder");
      if (phone.length < 9 || phone.length > 14) return bad(t("ePhone"), "jPhone");
      if (!sexV) return bad(t("eSex"));
      if (h == null || h < 120 || h > 220) return bad(t("eHeight"), "jHeight");
      if (tryId.phone !== phone) tryId = { phone: phone, id: W.newId() };   // asked twice (slow internet), joined once
      const body = { action: "join", g: g.code, rid: tryId.id, lang: ctx.lang(), data: { name: name, phone: phone, sex: sexV, height: h, under: under } };
      if (open) { const n = readNums("j_"); if (n.err) return bad(n.err, n.id); body.week = Object.assign({ date: W.iso() }, n.d); }
      const own = readOwn("j0"); if (own && own.err) { $("j0box").open = true; return bad(own.err, own.id); }
      if (own) body.data.start0 = own;
      if (!$("jAgree").checked) return bad(t("eAgree"));
      $("jErr").textContent = ""; $("jBtn").disabled = true; $("jBtn").textContent = t("joinWait");
      W.api(body).then(function (r) {
        if (r && r.ok) return ctx.open(r.key, true);
        if (r && r.error === "dup") { $("jIn").open = true; inF.fill($("jPhone").value); setTimeout(function () { $("jIn").scrollIntoView({ block: "center" }); }, 60); }   // already a member: the same number opens their app
        $("jBtn").disabled = false; $("jBtn").textContent = t("join"); bad(t({ name: "eName", phone: "ePhone", weight: "eWeight" }[r && r.error] || (T.ms[r && r.error] ? r.error : "net")));
      }).catch(function () { $("jBtn").disabled = false; $("jBtn").textContent = t("join"); bad(t("net")); });
    };
  }

  // ---------- ranking tab ----------
  let kind = "w", month = "" /* now, prev, or an older one: "2027-01-2" or "2027-01" */, picked = "", old = null, scope = "g", allB = {}, fresh = false, editing = false, fillOpen = false, sure = "", justDay = 0, follow = false, lost = false;   // just saved: that Day's bar fills (justDay), and the screen goes to their own row if it moves (follow)
  const monthBefore = B.monthBefore;
  let tryId = {};
  function refresh() {
    return W.api({ action: "board", key: ctx.key() }).then(function (r) { if (r && r.ok) { ctx.data().board = r.board; ctx.save(); soft(); allB = {}; if (scope === "a") { old = null; loadAll(); } else if (isOld()) loadPrev(); else old = null; } }).catch(function () {});
  }
  function soft() { if (typing()) renderList(); else render(); }   // new numbers in the list, without wiping what is being typed
  function typing() { return Array.prototype.some.call(document.querySelectorAll("#rForm input,#oForm input"), function (i) { return i.value !== "" && i.value !== i.defaultValue && !(i.dataset.v0 === i.value); }) || !!($("oOut") && $("oOut").textContent); }
  const noList = function () { lost = true; renderList(); };   // the list couldn't be opened: say so, with a button to try again
  function isOld() { return month === "prev" || month.length > 6; }
  function wanted() { const se = ctx.data().board.season; return month === "prev" ? se.before || monthBefore(se.month) : month; }   // the season or month on the screen, when it isn't the one running now
  function loadPrev() {
    lost = false;
    const m = wanted();
    return W.api({ action: "board", key: ctx.key(), month: m }).then(function (r) { if (!r || !r.ok) throw 0; if (m === wanted()) { old = r.board; renderList(); } }).catch(function () { if (m === wanted()) noList(); });   // a slow answer for one they already left is dropped
  }
  function loadAll() {
    const want = month; lost = false;
    return W.api({ action: "board", all: true, key: ctx.key(), month: want === "prev" ? monthBefore(ctx.data().board.season.month) : want === "now" ? undefined : want }).then(function (r) { if (!r || !r.ok || !r.all) throw 0; allB[want] = r.all; renderList(); }).catch(function () { if (want === month) noList(); });
  }
  function roundRow() {   // my saved check-in inside the current round
    const se = ctx.data().board.season, r = se.rounds[se.cur];
    if (!r) return null;
    return ctx.data().weekly.filter(function (w) { return w.date >= r.from && w.date <= r.to && W.num(w.weight) != null; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).pop() || null;
  }
  function status() {   // for Home: this round's day, done or not, the next day
    const b = ctx.data().board, se = b && b.season, r = se && se.rounds[se.cur], nx = se && se.rounds[se.cur + 1];
    return r && W.iso() <= r.to ? { day: r.day, done: !!roundRow(), next: nx ? nx.day : se.next || 0 } : null;
  }
  function render() {
    const d = ctx.data(), box = $("rankBox"); if (!d || !box) return;
    const b = d.board;
    if (!b) { box.innerHTML = b === null ? '<div class="card" style="margin-top:14px"><p style="margin:0">' + t("closed") + "</p></div>" : '<div class="empty">…</div>'; return; }
    const se = b.season, cur = se.rounds[se.cur], n = se.rounds.length, today = W.iso(), mine = roundRow(), nx = se.rounds[se.cur + 1], left = nx ? W.daysBetween(today, nx.from) : 0;
    perSeason = !!se.part;
    const has = function (r) { return d.weekly.some(function (w) { return w.date >= r.from && w.date <= r.to && W.num(w.weight) != null; }); };
    const miss = se.rounds.filter(function (r, i) { return i < se.cur && !has(r); });   // days this month without a number
    if (picked !== se.key) month = se.cur <= 0 && se.prev ? "prev" : "now";   // the phone first shows its saved copy, so choose again when a new Season comes in, unless they chose themselves
    if (old && (!isOld() || old.season.key !== wanted())) old = null;
    if (isOld() && !old && scope === "g") loadPrev();
    let h = "";
    const next = nx && cur ? t("next", { d: nx.day, n: left === 1 ? t("in1") : t("inD", { n: left }) }) : !cur ? "" : se.next ? t("nextS", { s: se.part + 1, d: se.next }) : t("final", { s: se.part }), done = cur && today <= cur.to && mine && !editing;
    $("rankHi").innerHTML = !fresh ? "" : '<div class="card win"><h3 style="margin:0;font-size:17px">' + t("inH") + "</h3>" + (nx || se.next ? '<p style="margin:6px 0 0;font-size:15.5px">' + esc(t("inN", Object.assign({ d: nx ? nx.day : se.next }, ends(nx ? se : B.season({ start: se.month + "-01", days: group().days }, today, se.month + "-" + (se.part + 1)))))) + "</p>" : "") + '<p class="sm mut" style="margin:6px 0 0">' + esc(t("inP")) + "</p></div>";
    // where we are this month
    h += '<div class="card" style="margin-top:14px"><h2>' + esc(b.group.name) + "</h2>" + (se.part ? '<p class="sm mut" style="margin:2px 0 0">' + esc(W.period(se, ctx.lang()) + " · " + W.seasonDays(b.group.days, se.part, ctx.lang())) + "</p>" : "") + '<div class="rounds">' + se.rounds.map(function (r, i) {
      const past = i < se.cur, dn = i === se.cur ? !!mine : past && has(r), c = (dn ? "on" : past ? "miss" : "") + (i === se.cur ? " cur" : "") + (dn && r.day === justDay ? " just" : ""), in_ = "<i></i>" + (n <= 11 ? "<s>" + (dn && n <= 8 ? CHECK : "") + r.day + "</s>" : ""), at = '" style="--i:' + i + '"';
      return past ? '<button type="button" class="' + c + at + ' data-old="' + r.day + '" aria-label="' + esc(t(dn ? "dayFix" : "dayAdd", { d: r.day })) + '">' + in_ + "</button>" : '<span class="' + c + at + ">" + in_ + "</span>";
    }).join("") + "</div>" +
      (done ? '<div class="wkrow doneline"><b class="dn">' + UI.tick(cur.day === justDay) + t("doneH", { d: cur.day }) + "</b><b>" + esc(mine.weight) + ' kg</b></div><div class="wkrow sm"><span class="mut">' + next + '</span><button type="button" class="fix" id="rEdit">' + t("edit") + "</button></div>" :
        '<div class="wkrow sm"><b>' + (se.cur < 0 ? t("starts", { d: fmt(se.start) }) : "Day " + cur.day) + '</b><span class="mut">' + next + "</span></div>") +
      (n > 1 ? '<p class="sm mut" style="margin:8px 0 0">' + t("must", ends(se)) + "</p>" : "") +
      (W.queue().some(function (q) { return q.key === ctx.key() && q.round; }) ? '<p class="waitq" role="status">' + t("waitQ") + "</p>" : "") +
      (miss.length ? '<button type="button" class="missb" data-old="' + miss[0].day + '"><b>' + t("missH", { d: miss.length > 1 ? miss.slice(0, -1).map(function (r) { return r.day; }).join(", ") + t("and") + miss[miss.length - 1].day : miss[0].day }) + "</b><span>" + t("missP") + "</span></button>" : "");
    // past days: a drawer at the bottom of the same card
    h += '<details class="past" id="oldBox"' + (oldOpen ? " open" : "") + "><summary>" + t("oldH") + '</summary><p class="sm mut" style="margin:0">' + t("oldP") + '</p><form id="oForm" autocomplete="off" novalidate><label class="f" for="oMonth">' + t("oldM") + '</label><select id="oMonth"></select><label class="f">' + t("oldD") + '</label><div class="days" id="oDays"></div><div class="ftxt" id="oHas"></div>' + numFields("o_", true) + '<button class="btn ghost" type="submit" id="oBtn">' + t("save") + '</button><div class="saved" id="oOut">' + (oldMsg ? UI.tick(true) + " " + esc(oldMsg) : "") + '</div></form><div class="chips" id="oList"></div></details></div>';
    // check-in form: one red bar, a tap opens it, so the ranking stays in view
    if (cur && today <= cur.to) {
      if (!mine || editing) h += '<details class="card fill" id="fillBox"' + (editing || fresh || fillOpen ? " open" : "") + '><summary><span><b>' + t("fillH", { d: cur.day }) + "</b><small>" + (n > 1 && (se.cur === 0 || !nx) ? t("fillM") + " " : "") + (cur.to === today ? t("fillL") : nx || se.next ? t("fillP", { d: nx ? nx.day : se.next }) : t("fillE")) + '</small></span></summary><form id="rForm" autocomplete="off" novalidate>' + numFields("r_") + '<button class="btn" type="submit" id="rBtn">' + t("save") + '</button><div class="saved" id="rOut"></div></form></details>';
    }
    h += '<div id="rankList"></div>';
    box.innerHTML = h;
    if ($("rEdit")) $("rEdit").onclick = function () { editing = true; render(); };
    if ($("rForm")) bindForm(mine);
    bindOld();
    perSeason = false;
    box.querySelectorAll("[data-old]").forEach(function (x) { x.onclick = function () { openDay(+x.dataset.old); }; });
    renderList();
  }
  function bindForm(mine) {
    const ws = ctx.data().weekly.filter(function (w) { return !mine || w.date !== mine.date; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    const last = {}; ["weight"].concat(W.SIZES).forEach(function (k) { ws.forEach(function (w) { const v = W.size(w, k); if (v != null) last[k] = v; }); });
    ["weight"].concat(W.SIZES).forEach(function (k) { const own = mine && W.size(mine, k); if (mine && mine[k] != null) { $("r_" + k).value = mine[k]; $("r_" + k).dataset.v0 = String(mine[k]); } if (own || last[k]) $("r_" + k).placeholder = own || last[k]; });
    if (W.SIZES.some(function (k) { return last[k]; })) $("r_sizes").open = true; else openSizes("r_");   // people who measure see the boxes straight away
    $("fillBox").ontoggle = function (e) { if (e.target === this) fillOpen = this.open; };
    $("rForm").onsubmit = function (e) {
      e.preventDefault();
      const out = $("rOut"), r = readNums("r_", mine); out.className = "saved bad";
      if (r.err) { out.textContent = r.err; $(r.id).focus(); return; }
      const odd = ["weight"].concat(W.SIZES).filter(function (k) { return r.d[k] && last[k] && Math.abs(r.d[k] - last[k]) / last[k] > (k === "weight" ? 0.05 : 0.1); })[0];
      const sig = JSON.stringify(r.d);
      if (odd && sure !== sig) { sure = sig; out.textContent = t("diff", { p: odd === "weight" ? t("wt") : t(odd), a: last[odd], b: r.d[odd] }); $("rBtn").textContent = t("sure"); return; }
      sure = ""; $("rBtn").disabled = true; out.className = "saved";
      const day = ctx.data().board.season.rounds[ctx.data().board.season.cur].day;
      ctx.send({ action: "weekly", round: true, key: ctx.key(), lang: ctx.lang(), data: Object.assign({ date: mine ? mine.date : W.iso() }, r.d) }, out).then(function () {
        editing = false; month = "now"; picked = ctx.data().board.season.key; justDay = day; render(); justDay = 0;
        window.scrollTo({ top: 0, behavior: UI.on() ? "smooth" : "auto" });
        // the tick and the Day bar finish first, then the new ranking comes in and the rows change places
        return new Promise(function (ok) { setTimeout(ok, UI.on() ? 1700 : 0); }).then(function () { follow = scrollY < 60; return refresh(); }).then(function () { follow = false; });
      });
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
    // months: this one (Days before the current check-in) and 2 years back
    const today = W.iso(), se = ctx.data().board.season, ms = [];
    const daysOf = function (m) { return B.season({ start: m + "-01", every: group().every, days: group().days }, today, m).rounds.filter(function (r) { return m < today.slice(0, 7) ? true : r.to < today && !(se.rounds[se.cur] && se.rounds[se.cur].day === r.day); }); };
    for (let i = 0, m = today.slice(0, 7); i < 24; i++, m = monthBefore(m)) if (daysOf(m).length) ms.push(m);
    if (ms.indexOf(oldM) < 0) { oldM = ms[0]; oldD = 0; }
    $("oMonth").innerHTML = ms.map(function (m) { return '<option value="' + m + '"' + (m === oldM ? " selected" : "") + ">" + esc(W.month(m, ctx.lang())) + " " + m.slice(0, 4) + "</option>"; }).join("");
    const round = function () { return daysOf(oldM).filter(function (r) { return r.day === oldD; })[0]; };
    const saved = function (r) { return r && ws().filter(function (x) { return x.date >= r.from && x.date <= r.to; })[0]; };
    const paint = function (fill) {
      $("oDays").innerHTML = daysOf(oldM).map(function (r) { return '<button type="button" data-d="' + r.day + '" class="' + (r.day === oldD ? "on" : saved(r) ? "has" : "") + '">Day ' + r.day + "</button>"; }).join("");
      if (!fill) return;
      const w = saved(round());
      $("oHas").textContent = w ? t("oldHas") : ""; $("oOut").textContent = "";
      ["weight"].concat(W.SIZES).forEach(function (k) { const v = w ? W.size(w, k) : null; $("o_" + k).value = w && w[k] != null ? w[k] : ""; $("o_" + k).placeholder = v != null ? v : ""; });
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
      const r = readNums("o_", w); if (r.err) { out.textContent = r.err; $(r.id).focus(); return; }
      $("oBtn").disabled = true; out.className = "saved";
      ctx.send({ action: "weekly", round: true, key: ctx.key(), lang: ctx.lang(), data: Object.assign({ date: date }, r.d) }, out).then(function () { oldOpen = true; oldMsg = t("oldOk", { d: fmt(date) }); justDay = rd.from.slice(0, 7) === W.iso().slice(0, 7) ? rd.day : 0; oldD = 0; render(); oldMsg = ""; justDay = 0; return refresh(); });
    };
  }
  function rowOf(x, k) {
    const l = x.group ? [x.group] : []; if (x.from != null) l.push(x.from + " → " + x.to + " kg"); else if (x.diff != null) l.push(t("cm5"));
    return { pos: x.pos, name: x.name, who: x.name + "|" + (x.group || ""), tag: x.me ? t("you") : "", me: x.me, lines: l, pct: x.pct, small: x.diff != null ? minus(x.diff) + (k === "w" ? " kg" : " cm") : "" };
  }
  // confetti for a member in the Top 10, once for each place they reach
  let cheered = null, swOpen = false;   // swOpen: the folded ranking switches
  function cheer(id, pos, ms) {
    if (pos > 10 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const K = "wdtci-cheer"; if (cheered === null) try { cheered = localStorage.getItem(K) || ""; } catch (e) { cheered = ""; }
    const v = id + ":" + pos; if (cheered.split(",").indexOf(v) >= 0) return;
    cheered = cheered.split(",").slice(-20).concat(v).join(","); try { localStorage.setItem(K, cheered); } catch (e) {}
    const go = function () {
      const col = { 1: ["#F7BE22", "#FFE98A", "#ffffff"], 2: ["#C9CED6", "#ffffff", "#E11D2A"], 3: ["#D98B4A", "#FFCF9E", "#ffffff"] }[pos] || ["#E11D2A", "#ffffff", "#FF5A60"];
      [60, 120].forEach(function (a) { window.confetti({ particleCount: pos <= 3 ? 70 : 35, angle: a, spread: 60, startVelocity: 48, origin: { x: a === 60 ? 0 : 1, y: .75 }, colors: col, disableForReducedMotion: true }); });
    };
    if (ms) return void setTimeout(function () { load(go); }, ms);
    load(go);
  }
  function load(go) {
    if (window.confetti) return go();
    const s = document.createElement("script"); s.src = "vendor/confetti.js"; s.onload = go; document.head.appendChild(s);
  }
  function ends(se) { const r = se.rounds; return { a: r[0].day, z: r[r.length - 1].day }; }   // the two Days nobody can skip
  function oneMore(se) {   // one check-in so far in this season or month: which day puts them in the ranking
    const has = function (r) { return ctx.data().weekly.some(function (w) { return w.date >= r.from && w.date <= r.to && W.num(w.weight) != null; }); };
    if (se.rounds.filter(has).length !== 1) return "";
    const r = se.rounds.filter(function (x, i) { return i >= se.cur && !has(x); })[0];
    return r ? t("one", { d: r.day }) : "";
  }
  function renderList() {
    const cur = ctx.data().board, all = scope === "a", b = all ? allB[month] : !isOld() ? cur : old && old.season.key === wanted() ? old : null, el = $("rankList"); if (!el) return;
    perSeason = !all && !!cur.season.part;   // all groups together is always the whole month
    const seg = function (id, opts, on) { return '<div class="gseg" id="' + id + '">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '" class="' + (o[0] === on ? "on" : "") + '">' + o[1] + "</button>"; }).join("") + "</div>"; };
    const list = function (whole) { return B.periods({ start: group().start, every: group().every, days: group().days }, W.iso(), whole); }, ps = list(all), past = month.length > 6, name = function (k) { return W.period({ part: +k.slice(8), month: k.slice(0, 7) }, ctx.lang()); };   // past = picked from the list of older ones
    const tabs = perSeason ? W.seasonTabs(cur.season, ctx.lang()) : [["now", t("now")], ["prev", t("prev")]];
    if (past) tabs[perSeason ? 0 : 1] = [month, perSeason ? "Season " + month.slice(8) + " (" + W.month(month, ctx.lang(), "short") + ")" : W.month(month, ctx.lang())];   // it takes the place of the last one in the switch
    let h = '<div class="card"><div class="wkrow" style="align-items:center"><h2>' + t("rank") + "</h2>" + ((all && cur.season.part ? cur.season.prevM : cur.season.prev) ? '<div class="mini">' + seg("rMonth", tabs, month) + "</div>" : "") + "</div>" +
      // what the list shows, in words. The other two switches stay folded, so the first name comes sooner (Kimi, 25 Dec)
      '<details class="rsw" id="rSw"' + (swOpen ? " open" : "") + "><summary><span><b>" + t(kind === "w" ? "bw" : "bs") + (cur.many ? " · " + t(all ? "allG" : "mineG") : "") + "</b><small>" + (past ? esc(name(month)) + ". " : "") + t("by") + "</small></span><em>" + t("chg") + '</em></summary><div class="gsegs">' + (cur.many ? seg("rScope", [["g", t("mineG")], ["a", t("allG")]], scope) : "") + seg("rKind", [["w", t("bw")], ["s", t("bs")]], kind) + "</div>" +
      (ps.length > 2 ? '<label class="f" for="rOld">' + t(perSeason ? "perS" : "perM") + '</label><select id="rOld">' + ps.map(function (k, i) { const v = i > 1 ? k : i ? "prev" : "now"; return '<option value="' + v + '"' + (v === month ? " selected" : "") + ">" + esc(name(k)) + "</option>"; }).join("") + "</select>" : "") + "</details>";
    if (!b) h += (lost ? '<div class="empty" role="alert">' + t("net") + '<button class="btn ghost" type="button" id="rAgain">' + t("again") + "</button></div>" : '<div class="empty">…</div>') + "</div>";
    else {
      const bd = b.boards[kind], me = b.me || {}, mv = me[kind], ym = past ? month.slice(0, 7) : month === "prev" ? monthBefore(cur.season.month) : cur.season.month;
      const se = all ? B.season({ start: ym + "-01", every: group().every, days: group().days }, W.iso(), ym) : b.season, az = ends(se), end = se.rounds.length > 1 && se.cur === se.rounds.length - 1;   // end = the last Day is here
      const own = ctx.data().weekly.filter(function (w) { return w.date >= se.start && w.date <= se.end && (kind === "w" ? ["weight"] : B.PARTS).every(function (k) { return W.num(w[k]) != null; }); }).map(function (w) { return w.date; });
      const gone = bd.mine || me.why || !me.miss ? [] : B.missed(se, own), tried = own.length > 0, soonIn = !gone.length && !!(me.miss && me.miss[kind].length);   // from their own numbers on the phone. soonIn = just filled in, the new ranking is on its way
      const why = gone.length && (kind === "w" ? bd.rows.length || tried : tried) && (se.cur > 0 || bd.rows.length) ? t("need", { d: gone.join(t("and") + "Day "), a: az.a, z: az.z }) : month === "now" && kind === "w" && bd.rows.length && !bd.mine && !me.why && !mv && !soonIn ? oneMore(se) : "";
      if (why) h += '<div class="note why">' + esc(why) + "</div>";   // why their name isn't there yet, before the names
      if (bd.rows.length) {
        const top = bd.rows.filter(function (x) { return x.pos <= 10; });
        h += W.ranks(top.map(function (x) { return rowOf(x, kind); }), bd.mine && !top.some(function (x) { return x.me; }) ? rowOf(bd.mine, kind) : null) + "<!--me-->";
      } else h += '<div class="empty">' + (month === "now" && cur.season.cur <= 0 && cur.season.rounds[1] ? t("soon", { d: cur.season.rounds[1].day }) : t(kind === "s" ? "emptyS" : month === "now" && end ? "emptyZ" : "empty", az)) + "</div>";
      if (bd.mine) {   // their own result, right under the list
        const p = bd.mine.pos, k = W.tier(p);
        h = h.replace("<!--me-->", '<div class="grats">' + (k ? '<i class="' + k + '">' + (p <= 3 ? "No. " + p : "Top " + k.slice(1)) + "</i>" : "") + "<div><b>" + esc(t("grats", { n: bd.mine.name })) + "</b><span>" + esc(t("nth", { a: p, b: bd.ranked }) + ". " + t("down", { v: bd.mine.diff != null ? Math.abs(bd.mine.diff).toFixed(1) + (kind === "w" ? " kg" : " cm") : bd.mine.pct.toFixed(1) + "%", m: past ? (ctx.lang() === "en" ? "in " : "dalam ") + name(month) : perSeason ? (ctx.lang() === "en" ? "in" : "dalam") + " Season " + b.season.part : t(month === "prev" ? "prev" : "now").toLowerCase() })) + "</span></div></div>");
      }
      const note = bd.mine || why || soonIn ? "" : me.why ? t("meOut") : mv ? t("meUp") : bd.rows.length ? t(kind === "w" ? "meNone" : "meNoneS", az) : "";
      if (note) h += '<div class="note">' + esc(note) + "</div>";
      if (all && b.groups.some(function (g) { return g.avgW != null; })) h += '<div class="sm" style="margin-top:14px"><b>' + t("avgG") + "</b></div>" + b.groups.map(function (g) { const v = g[kind === "w" ? "avgW" : "avgS"]; return '<div class="wkrow sm" style="padding:6px 0;border-top:1px solid var(--line);margin-top:4px"><span>' + esc(g.name) + "</span><b>" + (v == null ? "–" : minus(-v) + "%") + "</b></div>"; }).join("");
      if (!all && month === "now" && b.season.cur >= 0) h += '<p class="sm mut" style="margin:10px 0 0">' + t("part", { a: b.filled, b: b.total, d: b.season.rounds[b.season.cur].day }) + "</p>";
      h += '<p class="sm mut" style="margin:6px 0 0">' + t(all ? "footA" : "foot", az) + " " + t("safe") + "</p></div>";
    }
    el.innerHTML = h; UI.segs(el); const ms = b ? UI.slide(el, [scope, kind, b.season ? b.season.key || b.season.month : month].join("-"), follow) : 0;
    if (b && !past && b.boards[kind].mine && el.offsetParent) cheer([month === "prev" ? (all ? monthBefore(cur.season.month) : cur.season.before || monthBefore(cur.season.month)) : all ? cur.season.month : cur.season.key || cur.season.month, scope, kind].join("-"), b.boards[kind].mine.pos, ms);
    perSeason = false;
    const go = function (m) { month = m; picked = cur.season.key; if (scope === "a") { if (!allB[m]) loadAll(); } else if (isOld() && !(old && old.season.key === wanted())) loadPrev(); renderList(); };
    if ($("rAgain")) $("rAgain").onclick = function () { (all ? loadAll : loadPrev)(); renderList(); };
    $("rSw").firstElementChild.onclick = function () { swOpen = !this.parentNode.open; };   // at the tap itself: "toggle" comes later, and a new list in between would shut it again
    $("rKind").onclick = function (e) { const x = e.target.closest("button"); if (x) { kind = x.dataset.v; renderList(); } };
    if ($("rMonth")) $("rMonth").onclick = function (e) { const x = e.target.closest("button"); if (x) go(x.dataset.v); };
    if ($("rOld")) $("rOld").onchange = function () { go(this.value); $("rOld").focus(); };
    if ($("rScope")) $("rScope").onclick = function (e) { const x = e.target.closest("button"); if (x) { const m = past ? month.slice(0, 7) : month !== "prev" ? cur.season.month : all || !cur.season.part ? monthBefore(cur.season.month) : cur.season.before.slice(0, 7), l = list(x.dataset.v === "a"), i = l.findIndex(function (k) { return k.slice(0, 7) === m; }); scope = x.dataset.v; go(i < 1 ? "now" : i < 2 ? "prev" : l[i]); } };   // the same month stays open
  }
  window.WDTGroup = { ownFields: ownFields, readOwn: readOwn, text: t, init: function (c) { ctx = c; }, join: join, renderJoin: renderJoin, render: render, refresh: refresh, status: status, joined: function () { fresh = true; }, soft: soft, newDay: function () { month = ""; old = null; allB = {}; editing = false; }, openFill: function () { fillOpen = true; if ($("fillBox")) $("fillBox").open = true; } };
})();
