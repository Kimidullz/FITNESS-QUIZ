/* WDT site extras (2 Dec 2026): opt-in lead form + year-end sale price.
   Lead form: asks name, WhatsApp, email + consent before a free PDF opens. Sends type=optin to the leads Sheet
   (Apps Script adds a "Optin" tab, see seo/optin-snippet.gs). Asked once per browser.
   Sale: next to every "RM259", shows RM194 (25% off) for people who start in December. Hides itself from 1 Jan 2027. */
(function(){
  var SHEET = "https://script.google.com/macros/s/AKfycbzVA9DJ61_K5eopg_FUl_XJhPNcfAcYsSWvABGqG0T2RYFm4b5G7RR--fcg7nuKtj8xbQ/exec";
  var BASE = "https://kimidullz.github.io/FITNESS-QUIZ/";
  var SALE_END = Date.UTC(2026, 11, 31, 16, 0, 0);   // 1 Jan 2027 00:00 Malaysia time
  var KEY = "wdt_optin";
  function lang(){ return (document.documentElement.lang || "ms").slice(0,2) === "en" ? "en" : "ms"; }
  var TX = {
    ms: { h:"Pelan makan percuma anda", p:"Isi sikit maklumat, dan PDF terus dibuka. Coach kami boleh bantu kalau anda tersekat.",
      name:"Nama", phone:"No. WhatsApp", email:"Emel", phoneEg:"cth. 012 345 6789", emailEg:"nama@emel.com",
      consent:"Saya setuju Coach Kimi atau Coach Zara hubungi saya melalui WhatsApp atau emel tentang tips dan program. Boleh berhenti bila-bila masa.",
      privacy:"Kami tak kongsi maklumat anda dengan sesiapa.", go:"Buka pelan percuma →", close:"Tutup",
      errName:"Tulis nama anda.", errPhone:"Semak nombor WhatsApp (contoh 012 345 6789).", errEmail:"Semak emel anda.", errConsent:"Tandakan kotak persetujuan dulu.",
      pick:"Pilih kalori harian anda:", notSure:"Tak pasti? Kira kalori saya dulu", boxH:"Pelan makan percuma (PDF)",
      boxP:"Menu 7 hari makanan Malaysia ikut kalori anda. Percuma.", boxBtn:"Dapatkan pelan percuma →",
      sale:"Sale hujung tahun 25% off, untuk yang mula bulan Disember",
      sbH:"Sale hujung tahun: 25% off", sbP:"Program <s>RM259</s> <b>RM194</b> sebulan, supplement termasuk, kalau anda mula bulan Disember.",
      sbDays:"Tinggal %D hari (tamat 31 Disember).", sbLast:"Hari terakhir sale hari ini!" },
    en: { h:"Your free meal plan", p:"Fill in a few details and the PDF opens right away. Our coaches can help if you get stuck.",
      name:"Name", phone:"WhatsApp number", email:"Email", phoneEg:"e.g. 012 345 6789", emailEg:"name@email.com",
      consent:"I agree that Coach Kimi or Coach Zara may contact me on WhatsApp or email about tips and the program. I can stop this any time.",
      privacy:"We never share your details with anyone.", go:"Open my free plan →", close:"Close",
      errName:"Please write your name.", errPhone:"Please check your WhatsApp number (e.g. 012 345 6789).", errEmail:"Please check your email.", errConsent:"Please tick the consent box first.",
      pick:"Pick your daily calories:", notSure:"Not sure? Work out my calories first", boxH:"Free meal plan (PDF)",
      boxP:"A 7-day Malaysian food menu for your calories. Free.", boxBtn:"Get the free plan →",
      sale:"Year-end sale 25% off when you start in December",
      sbH:"Year-end sale: 25% off", sbP:"Program <s>RM259</s> <b>RM194</b> a month, supplements included, when you start in December.",
      sbDays:"%D days left (ends 31 December).", sbLast:"Last day of the sale today!" }
  };
  function t(k){ return TX[lang()][k]; }

  /* ---------- styles ---------- */
  var css = ".wdt-m{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:16px}"+
    ".wdt-sb{display:flex;flex-direction:column;gap:2px;margin:0 0 12px;padding:12px 14px;border-radius:12px;border:2px dashed #FFD200;background:rgba(255,210,0,.1);font-size:15px;line-height:1.4;text-align:left}.wdt-sb b{color:#E30613;text-transform:uppercase;letter-spacing:.02em}.wdt-sb span b{color:inherit;text-transform:none}.wdt-sb small{font-weight:700;opacity:.85}"+
    ".wdt-m[hidden]{display:none}.wdt-c{background:#141416;color:#f4f2ee;border:1px solid #2e2e33;border-radius:14px;max-width:420px;width:100%;padding:22px;font:16px/1.5 Manrope,system-ui,sans-serif;max-height:92vh;overflow:auto;position:relative}"+
    ".wdt-c h3{font:italic 400 26px/1.1 Anton,Impact,sans-serif;text-transform:uppercase;margin:0 0 6px}.wdt-c p{margin:0 0 14px;color:#c9c6c0;font-size:15px}"+
    ".wdt-c label{display:block;font-size:14px;font-weight:600;margin:10px 0 4px}.wdt-c input[type=text],.wdt-c input[type=tel],.wdt-c input[type=email]{width:100%;box-sizing:border-box;padding:12px;border-radius:10px;border:1px solid #3a3a40;background:#1c1c1f;color:#fff;font-size:16px}"+
    ".wdt-c .ck{display:flex;gap:10px;align-items:flex-start;font-weight:400;font-size:14px;color:#c9c6c0;margin-top:14px}.wdt-c .ck input{width:22px;height:22px;flex:none;margin-top:1px;accent-color:#E30613}"+
    ".wdt-c .go{display:block;width:100%;margin-top:16px;padding:14px;border:0;border-radius:12px;background:#E30613;color:#fff;font-weight:700;font-size:17px;cursor:pointer;text-decoration:none;text-align:center;box-sizing:border-box}"+
    ".wdt-c .x{position:absolute;top:10px;right:12px;background:none;border:0;color:#aaa;font-size:26px;cursor:pointer;line-height:1}"+
    ".wdt-c .err{color:#ff8a8a;font-size:14px;min-height:20px;margin-top:8px}.wdt-c .fine{font-size:13px;color:#9a978f;margin:10px 0 0}"+
    ".wdt-c .pk{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;margin-top:8px}.wdt-c .pk a{padding:12px;border:1px solid #3a3a40;border-radius:10px;color:#fff;text-decoration:none;text-align:center;font-weight:700}"+
    ".wdt-c .pk a:hover{border-color:#FFD200}.wdt-c .hp{position:absolute;left:-9999px}"+
    ".wdt-s s{opacity:.7}.wdt-s b.n{color:#FFD200;font-weight:800}.wdt-note{display:block;margin:4px 0 0;font-size:.82em;font-weight:600;color:#FFD200}.box .wdt-s b.n,.box .wdt-note{color:#fff}.box .wdt-note{text-decoration:underline;text-decoration-color:#FFD200}"+
    ".wdt-box{border:1px solid #2e2e33;border-left:4px solid #FFD200;border-radius:12px;padding:16px;margin:22px 0;background:#141416}.wdt-box h2{margin-top:0}"+
    ".wdt-box button{background:#E30613;color:#fff;border:0;border-radius:12px;padding:13px 18px;font-weight:700;font-size:16px;cursor:pointer}";
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  /* ---------- lead form ---------- */
  var m, pending = null;
  function has(){ try { return !!localStorage.getItem(KEY); } catch(e){ return false; } }
  function save(){ try { localStorage.setItem(KEY, String(Date.now())); } catch(e){} }
  function src(){ var q = new URLSearchParams(location.search); return q.get("src") || ""; }
  function pdfLinks(){
    var l = lang(), a = [1200,1500,1800,2000,2300].map(function(k){ return '<a href="'+BASE+'pdf/meal-plan-'+k+'-'+l+'.pdf" target="_blank" rel="noopener">'+k+' kcal</a>'; }).join("");
    return '<p style="margin-top:14px">'+t("pick")+'</p><div class="pk">'+a+'</div><a class="go" style="background:transparent;border:1px solid #3a3a40" href="'+BASE+(l==="en"?"?lang=en":"")+'#kalori">'+t("notSure")+'</a>';
  }
  function build(){
    m = document.createElement("div"); m.className = "wdt-m"; m.hidden = true;
    m.setAttribute("role","dialog"); m.setAttribute("aria-modal","true");
    m.addEventListener("click", function(e){ if(e.target === m) close(); });
    document.addEventListener("keydown", function(e){ if(e.key === "Escape" && !m.hidden) close(); });
    document.body.appendChild(m);
  }
  function close(){ m.hidden = true; pending = null; }
  function open(target, item){
    if(!m) build();
    pending = { href: target, item: item };
    m.innerHTML = '<form class="wdt-c" novalidate><button type="button" class="x" aria-label="'+t("close")+'">×</button>'+
      '<h3>'+t("h")+'</h3><p>'+t("p")+'</p>'+
      '<label for="wdt-n">'+t("name")+'</label><input type="text" id="wdt-n" autocomplete="name" required>'+
      '<label for="wdt-p">'+t("phone")+'</label><input type="tel" id="wdt-p" autocomplete="tel" inputmode="tel" placeholder="'+t("phoneEg")+'" required>'+
      '<label for="wdt-e">'+t("email")+'</label><input type="email" id="wdt-e" autocomplete="email" placeholder="'+t("emailEg")+'" required>'+
      '<input type="text" class="hp" id="wdt-hp" tabindex="-1" autocomplete="off" aria-hidden="true">'+
      '<label class="ck"><input type="checkbox" id="wdt-ok"><span>'+t("consent")+'</span></label>'+
      '<div class="err" id="wdt-err" role="alert"></div><button class="go" type="submit">'+t("go")+'</button><p class="fine">'+t("privacy")+'</p></form>';
    m.hidden = false;
    m.querySelector(".x").onclick = close;
    m.querySelector("form").onsubmit = submit;
    setTimeout(function(){ var n = document.getElementById("wdt-n"); if(n) n.focus(); }, 50);
  }
  function normPhone(v){
    var d = v.replace(/[^\d+]/g, "");
    if(d.indexOf("+") === 0) d = d.slice(1);
    if(/^01\d{7,9}$/.test(d)) d = "6" + d;
    return /^601\d{7,9}$/.test(d) || /^\d{9,14}$/.test(d) && d.indexOf("60") !== 0 ? d : "";
  }
  function submit(e){
    e.preventDefault();
    var g = function(id){ return document.getElementById(id); }, err = g("wdt-err");
    var name = g("wdt-n").value.trim(), phone = normPhone(g("wdt-p").value), email = g("wdt-e").value.trim();
    if(name.length < 2) return err.textContent = t("errName"), g("wdt-n").focus(), false;
    if(!phone) return err.textContent = t("errPhone"), g("wdt-p").focus(), false;
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return err.textContent = t("errEmail"), g("wdt-e").focus(), false;
    if(!g("wdt-ok").checked) return err.textContent = t("errConsent"), false;
    if(!g("wdt-hp").value){
      var p = { type:"optin", name:name.slice(0,80), phone:phone, email:email.slice(0,120), item:(pending && pending.item) || "",
        page:location.pathname, lang:lang(), src:src(), consent:"yes" };
      try { fetch(SHEET + "?" + new URLSearchParams(p), { mode:"no-cors", keepalive:true }).catch(function(){}); } catch(x){}
    }
    save();
    var href = pending && pending.href;
    if(href){ close(); window.open(href, "_blank", "noopener") || (location.href = href); }
    else { m.querySelector("form").innerHTML = '<button type="button" class="x" aria-label="'+t("close")+'">×</button><h3>'+t("h")+'</h3>'+pdfLinks();
      m.querySelector(".x").onclick = close; }
    return false;
  }
  // free PDFs ask first (once per browser)
  document.addEventListener("click", function(e){
    var a = e.target.closest && e.target.closest('a[href*="pdf/meal-plan-"],a[href*="pdf/weight-gain-"],[data-lead]');
    if(!a || (m && m.contains(a))) return;
    var href = a.getAttribute("href");
    if(has()){ if(!href){ e.preventDefault(); open(null, a.getAttribute("data-lead")); m.querySelector("form").innerHTML = '<button type="button" class="x" aria-label="'+t("close")+'">×</button><h3>'+t("h")+'</h3>'+pdfLinks(); m.querySelector(".x").onclick = close; } return; }
    e.preventDefault(); e.stopPropagation();
    open(href ? a.href : null, a.getAttribute("data-lead") || (href || "").split("/").pop());
  }, true);
  // box on guide pages (placeholder <div data-wdt-box> added by seo/extras.py)
  function fillBoxes(){
    document.querySelectorAll("[data-wdt-box]").forEach(function(b){
      if(b.getAttribute("data-l") === lang()) return;
      b.setAttribute("data-l", lang());
      b.className = "wdt-box";
      b.innerHTML = "<h2>"+t("boxH")+"</h2><p>"+t("boxP")+"</p><button type=\"button\" data-lead=\"guide\">"+t("boxBtn")+"</button>";
    });
  }

  /* ---------- year-end sale ---------- */
  var RX = /RM\s?259(?![\d,])/;
  function saleOn(){ return Date.now() < SALE_END; }
  function markSale(root){
    if(!saleOn() || !root) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), nodes = [], n;
    while((n = w.nextNode())){
      var pe = n.parentElement;
      if(!pe || !RX.test(n.nodeValue)) continue;
      if(pe.closest(".wdt-s,script,style,option,textarea,title,select,.wdt-m")) continue;
      nodes.push(n);
    }
    nodes.forEach(function(n){
      var v = n.nodeValue, i = v.search(RX), len = v.match(RX)[0].length;
      var s = document.createElement("span"); s.className = "wdt-s";
      s.innerHTML = "<s>RM259</s> <b class=\"n\">RM194*</b>";
      var f = document.createDocumentFragment();
      f.appendChild(document.createTextNode(v.slice(0, i))); f.appendChild(s); f.appendChild(document.createTextNode(v.slice(i + len)));
      var host = n.parentNode.closest ? n.parentNode : n.parentElement;
      n.parentNode.replaceChild(f, n);
      var blk = s.closest("p,li,dd,td,div,summary") || host;
      if(blk && !blk.querySelector(":scope > .wdt-note")){
        var note = document.createElement("small"); note.className = "wdt-note wdt-s"; note.textContent = "* " + t("sale") + ".";
        blk.appendChild(note);
      }
    });
  }
  // 6 Dec 2026: quiz result gets a small sale box with a day countdown, right above the WhatsApp button
  function saleBanner(){
    var wa = document.getElementById("wa");
    if(!saleOn() || !wa || !wa.parentNode) return;
    var b = document.getElementById("wdt-sb"), l = lang();
    if(b && b.getAttribute("data-l") === l) return;
    if(!b){ b = document.createElement("div"); b.id = "wdt-sb"; b.className = "wdt-s wdt-sb"; wa.parentNode.insertBefore(b, wa); }
    var d = Math.ceil((SALE_END - Date.now()) / 86400000);
    b.setAttribute("data-l", l);
    b.innerHTML = "<b>" + t("sbH") + "</b><span>" + t("sbP") + "</span><small>" + (d <= 1 ? t("sbLast") : t("sbDays").replace("%D", d)) + "</small>";
  }
  function run(){ fillBoxes(); markSale(document.body); saleBanner(); }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
  // the home page rewrites its text when the language changes: mark new text again
  if(saleOn() && window.MutationObserver){
    var busy = false;
    new MutationObserver(function(){ if(busy) return; busy = true; requestAnimationFrame(function(){ fillBoxes(); markSale(document.body); saleBanner(); busy = false; }); })
      .observe(document.body || document.documentElement, { childList:true, subtree:true, characterData:true });
  }
})();
