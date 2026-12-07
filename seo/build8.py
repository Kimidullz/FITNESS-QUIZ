"""2 Dec 2026: renders the men's guides (/lelaki/, /en/men/) and year-end guides (/hujung-tahun/, /en/year-end/)
from seo/generate9.py. No API. Run after build7.py, before polish.py.
"""
import json
import pathlib
import sys
import urllib.parse

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import build2  # noqa: E402
import build4  # noqa: E402
from build import BASE, E  # noqa: E402

SEO, ROOT = build2.SEO, build2.ROOT
KIMI, ZARA = build2.COACH["m"][1], build2.COACH["f"][1]
INCL_MS = ("Program coaching dari RM259 sebulan: coaching 1-1 dengan coach, pelan makan dan senaman ikut badan anda, "
           "semakan progress setiap minggu, dan supplement, semua termasuk. Bayar sekali untuk 1 bulan, tiada kontrak.")
INCL_EN = ("Coaching program from RM259 a month: 1-to-1 coaching, a meal and workout plan for your body, weekly progress "
           "check-ins, and supplements, all included. One payment for 1 month, no contract.")
SECS = {
    "lelaki": dict(en="en/men", ms_name="Turun perut untuk lelaki bekerja", en_name="Belly fat loss for working men",
                   ms_lead="Kerja, lepak mamak, tiada masa ke gym dan perut makin ke depan? Coach Kimi pernah 84 kg. Mula di sini.",
                   en_lead="Work, mamak nights, no time for the gym and a growing belly? Coach Kimi was 84 kg once. Start here.",
                   desc="Panduan turun perut untuk lelaki bekerja: mamak, teh tarik, nasi kandar, kerja duduk, umur 30-an dan 40-an."),
    "hujung-tahun": dict(en="en/year-end", ms_name="Jaga berat musim hujung tahun", en_name="Staying on track over the year-end season",
                   ms_lead="Parti pejabat, kenduri, cuti sekolah dan percutian. Cara enjoy Disember tanpa mula semula dari kosong.",
                   en_lead="Office parties, weddings, school holidays and travel. How to enjoy December without starting over.",
                   desc="Panduan hujung tahun: parti pejabat, kenduri kahwin, cuti sekolah, bercuti dan azam tahun baru."),
    "tahun-baru": dict(en="en/new-year", ms_name="Reset tahun baru 2027", en_name="New Year reset 2027",
                   ms_lead="Lepas cuti, berat naik sikit dan rutin hilang? Mula semula di sini, termasuk tips Tahun Baru Cina dan rumah terbuka.",
                   en_lead="Gained a little over the holidays and lost your routine? Restart here, with tips for Chinese New Year and open houses too.",
                   desc="Panduan reset tahun baru 2027: turun berat lepas cuti, pelan 7 hari Januari, Tahun Baru Cina, rumah terbuka, bersedia untuk Ramadan."),
    "asas": dict(en="en/basics", ms_name="Asas turun berat", en_name="Weight loss basics",
                   ms_lead="Baru nak mula? Semua asas dalam bahasa mudah: kalori, portion, protein, senaman pertama dan cara kekalkan berat.",
                   en_lead="Just starting? All the basics in plain words: calories, portions, protein, your first workouts and how to keep the weight off.",
                   desc="Asas turun berat untuk orang Malaysia: defisit kalori, portion guna tangan, pinggan sihat, protein murah, senaman pertama."),
}
BOX = {  # (BM h, BM p, EN h, EN p) for the coach box of the non-men sections
    "asas": ("Faham asas, tapi nak pelan ikut badan anda?", "Coach kami tukar asas ni jadi pelan harian ikut badan, makanan dan jadual anda, dan semak progress anda setiap minggu.",
             "Know the basics, but want a plan for your body?", "Our coaches turn these basics into a daily plan for your body, food and schedule, and check your progress every week."),
    "hujung-tahun": ("Nak coach teman sepanjang cuti?", "Coach kami susun pelan ikut majlis dan jadual anda. Disember sesuai untuk mula, bukan alasan untuk tunggu.",
                     "Want help through the holidays?", "Our coaches plan around your events, so December is a good month to start, not a reason to wait."),
    "tahun-baru": ("Nak mula tahun baru dengan coach?", "Coach kami bantu anda reset lepas cuti dengan pelan ikut badan dan jadual anda, dan semak progress setiap minggu. Tak perlu tunggu Isnin.",
                   "Want to start the new year with a coach?", "Our coaches help you reset after the holidays with a plan for your body and schedule, and check your progress every week. No need to wait for Monday."),
}


def load(d0):
    return [json.loads(p.read_text()) for p in sorted(d0.glob("*.json"))] if d0.exists() else []


def faqs(d):
    return "".join(f'<details><summary>{E(q["q"])}</summary><p>{E(q["a"])}</p></details>' for q in d["faq"])


def box(sec, topic, lang):
    men = sec == "lelaki"
    if lang == "en":
        msg = urllib.parse.quote(f"Hi Coach {'Kimi' if men else ''}, I read your guide \"{topic}\". I'd like to ask about losing weight.".replace("Coach ,", "Coach,"))
        wa = (f'<a class="btn y" href="https://wa.me/{KIMI}?text={msg}" target="_blank" rel="noopener">WhatsApp Coach Kimi →</a>' if men else
              f'<a class="btn y" href="https://wa.me/{KIMI}?text={msg}" target="_blank" rel="noopener">WhatsApp Coach Kimi (men) →</a>'
              f'<a class="btn y" href="https://wa.me/{ZARA}?text={msg}" target="_blank" rel="noopener">WhatsApp Coach Zara (women) →</a>')
        h, p = ("Want a coach who has been there?", "Coach Kimi went from 84 kg to 70 kg while working full time. He coaches men to lose the belly without giving up nasi or mamak.") if men else BOX[sec][2:]
        return f"""<div class="box"><h2>{h}</h2><p>{p}</p>{wa}
<a class="btn w2" href="{BASE}kuiz/?src={sec}&amp;lang=en">Take the 2-minute quiz first</a><p class="price">{INCL_EN}</p></div>"""
    msg = urllib.parse.quote(f"Hi Coach, saya baca panduan \"{topic}\". Saya nak tanya pasal turun berat.")
    wa = (f'<a class="btn y" href="https://wa.me/{KIMI}?text={msg}" target="_blank" rel="noopener">WhatsApp Coach Kimi →</a>' if men else
          f'<a class="btn y" href="https://wa.me/{KIMI}?text={msg}" target="_blank" rel="noopener">WhatsApp Coach Kimi (lelaki) →</a>'
          f'<a class="btn y" href="https://wa.me/{ZARA}?text={msg}" target="_blank" rel="noopener">WhatsApp Coach Zara (wanita) →</a>')
    h, p = ("Nak coach yang pernah lalu benda sama?", "Coach Kimi turun dari 84 kg ke 70 kg sambil kerja sepenuh masa. Dia bantu lelaki buang perut tanpa tinggal nasi atau mamak.") if men else BOX[sec][:2]
    return f"""<div class="box"><h2>{h}</h2><p>{p}</p>{wa}
<a class="btn w2" href="{BASE}kuiz/?src={sec}">Jawab kuiz 2 minit dulu</a><p class="price">{INCL_MS}</p></div>"""


def en_map8():
    m = {}
    for sec, c in SECS.items():
        m[sec] = c["en"]
        for d in load(SEO / c["en"]):
            m[f"{sec}/{d['slug']}"] = f"{c['en']}/{d['slug_en']}"
    return m


def main():
    urls = []
    for sec, c in SECS.items():
        bm = load(SEO / sec)
        en = {d["slug"]: d for d in load(SEO / c["en"])}
        if not bm:
            continue
        for k, d in enumerate(bm):
            others = [x for x in bm if x["slug"] != d["slug"]]
            rel = (others[k:] + others[:k])[:5]
            t = en.get(d["slug"])
            ms_path, en_path = f"{sec}/{d['slug']}/", (f"{c['en']}/{t['slug_en']}/" if t else None)
            alt = {"ms": ms_path, "en": en_path} if t else None
            build2.write(ms_path.rstrip("/"), build2.head(f"{d['title']} | Coach Kimi & Coach Zara", d["intro"][:155], ms_path, "ms",
                build4.faq_ld(d), alt) + f"""<main class="w">
<p class="crumb"><a href="../">{E(c['ms_name'])}</a></p><h1>{E(d['title'])}</h1>
{f'<p class="lang">Read in English: <a href="{BASE}{en_path}">English version</a></p>' if t else ''}<p class="lead">{E(d['intro'])}</p>
{''.join(f'<h2>{E(s["h"])}</h2><p>{E(s["p"])}</p>' for s in d['sections'])}
<h2>Cuba minggu ini</h2><ul class="tips">{''.join(f'<li>{E(a)}</li>' for a in d['action'])}</ul>
<div class="card"><b>Mitos:</b> {E(d['myth'])}</div>
{box(sec, d['title'], 'ms')}
<h2>Soalan lazim</h2>{faqs(d)}
<h2>Baca juga</h2><div class="rel">{''.join(f'<a href="{BASE}{sec}/{x["slug"]}/">{E(x["title"])}</a>' for x in rel)}</div>
<p class="fine">Panduan am sahaja, bukan nasihat perubatan. Ada masalah kesihatan atau ambil ubat: bincang dengan doktor dulu.</p></main>""" + build2.foot())
            urls.append(ms_path)
            if not t:
                continue
            rel_en = "".join(f'<a href="{BASE}{c["en"]}/{en[x["slug"]]["slug_en"]}/">{E(en[x["slug"]]["title"])}</a>' for x in rel if x["slug"] in en)
            build2.write(en_path.rstrip("/"), build2.head(f"{t['title']} | Coach Kimi & Coach Zara", t["intro"][:155], en_path, "en",
                build4.faq_ld(t), alt) + f"""<main class="w">
<p class="crumb"><a href="../">{E(c['en_name'])}</a></p><h1>{E(t['title'])}</h1><p class="lead">{E(t['intro'])}</p>
<p class="lang">Read in Malay: <a href="{BASE}{ms_path}">versi Bahasa Melayu</a></p>
{''.join(f'<h2>{E(s["h"])}</h2><p>{E(s["p"])}</p>' for s in t['sections'])}
<h2>Try this week</h2><ul class="tips">{''.join(f'<li>{E(a)}</li>' for a in t['action'])}</ul>
<div class="card"><b>Myth:</b> {E(t['myth'])}</div>
{box(sec, t['title'], 'en')}
<h2>FAQ</h2>{faqs(t)}
<h2>Read next</h2><div class="rel">{rel_en}</div>
<p class="fine">{build4.FINE}</p></main>""" + build2.foot("en"))
            urls.append(en_path)
        alt = {"ms": f"{sec}/", "en": f"{c['en']}/"} if en else None
        build2.write(sec, build2.head(f"{c['ms_name']} | Coach Kimi & Coach Zara", c["desc"], f"{sec}/", "ms", "", alt) + f"""<main class="w">
<p class="crumb"><a href="{BASE}">Coach Kimi &amp; Coach Zara</a> › {E(c['ms_name'])}</p><h1>{E(c['ms_name'])}</h1>
{f'<p class="lang">Read in English: <a href="{BASE}{c["en"]}/">English version</a></p>' if en else ''}<p class="lead">{E(c['ms_lead'])}</p>
<div class="list">{''.join(f'<a href="{x["slug"]}/"><span>{E(x["title"])}</span><b>→</b></a>' for x in bm)}</div>
{box(sec, c['ms_name'], 'ms')}</main>""" + build2.foot())
        urls.append(f"{sec}/")
        if en:
            build2.write(c["en"], build2.head(f"{c['en_name']} | Coach Kimi & Coach Zara", c["en_lead"][:155], f"{c['en']}/", "en", "", alt) + f"""<main class="w">
<p class="crumb"><a href="{BASE}?lang=en">Coach Kimi &amp; Coach Zara</a> › {E(c['en_name'])}</p><h1>{E(c['en_name'])}</h1>
<p class="lead">{E(c['en_lead'])}</p><p class="lang">Read in Malay: <a href="{BASE}{sec}/">versi Bahasa Melayu</a></p>
<div class="list">{''.join(f'<a href="{x["slug_en"]}/"><span>{E(x["title"])}</span><b>→</b></a>' for x in en.values())}</div>
{box(sec, c['en_name'], 'en')}</main>""" + build2.foot("en"))
            urls.append(f"{c['en']}/")
    sm = ROOT / "sitemap.xml"
    if sm.exists() and urls:
        s = sm.read_text()
        add = "".join(f"<url><loc>{BASE}{u}</loc></url>\n" for u in urls if f"<loc>{BASE}{u}</loc>" not in s)
        if add:
            sm.write_text(s.replace("</urlset>", add + "</urlset>"))
    print(f"build8: {len(urls)} pages")


if __name__ == "__main__":
    main()
