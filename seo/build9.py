"""7 Dec 2026: one hub for every free guide: /panduan/ (BM) and /en/guides/ (EN), grouped by topic, with a search box.
Reads the titles from the built pages, so it always matches what is on the site. No API. Run after build8.py, before polish.py.
"""
import html
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import build2  # noqa: E402
from build import BASE, E  # noqa: E402

ROOT = build2.ROOT
# (BM dir, EN dir, BM name, EN name)
GROUPS = [
    ("asas", "en/basics", "Asas turun berat (mula di sini)", "Weight loss basics (start here)"),
    ("tahun-baru", "en/new-year", "Reset tahun baru 2027", "New Year reset 2027"),
    ("wanita", "en/women", "Wanita bekerja: turun lemak", "Working women: fat loss"),
    ("lelaki", "en/men", "Lelaki bekerja: turun perut", "Working men: belly fat"),
    ("makan-luar", "en/eat-out", "Makan luar: apa nak order", "Eating out: what to order"),
    ("banding", "en/compare", "Banding makanan", "Food comparisons"),
    ("senaman", "en/exercises", "Senaman", "Exercises"),
    ("umur-50", "en/over-50", "Umur 50 ke atas", "Age 50+"),
    ("hujung-tahun", "en/year-end", "Musim hujung tahun", "Year-end season"),
]
TOOLS_MS = [("kalori/", "Kalori makanan Malaysia (340+ makanan)"), ("semak/", "Semak makan semalam"), ("workout/", "Workout 7 hari di rumah"),
            ("ramadan/", "Panduan Ramadan"), ("./#kalori", "Kalkulator kalori + meal plan percuma")]
TOOLS_EN = [("calories/", "Malaysian food calories (340+ foods)"), ("en/food-check/", "Check what you ate yesterday"), ("en/workout/", "7-day home workout"),
            ("en/ramadan/", "Ramadan guide"), ("./?lang=en#kalori", "Calorie calculator + free meal plan")]
H1 = re.compile(r"<h1[^>]*>(.*?)</h1>", re.S)


def pages(d):
    out = []
    base = ROOT / d
    if not base.is_dir():
        return out
    for p in sorted(base.iterdir()):
        f = p / "index.html"
        if p.is_dir() and f.exists():
            m = H1.search(f.read_text())
            if m:
                out.append((f"{d}/{p.name}/", html.unescape(re.sub("<[^>]+>", "", m.group(1))).strip()))
    return out


CSS = """<style>
.hub-s{width:100%;box-sizing:border-box;padding:14px 16px;font-size:17px;border-radius:12px;border:2px solid var(--yellow,#FFD200);background:#111;color:#fff;margin:6px 0 4px}
.hub-n{font-size:14px;opacity:.75;margin:0 0 14px}.hub-g h2 .c{font-size:14px;opacity:.6;font-style:normal;margin-left:6px}
.hub-chips{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 18px}.hub-chips a{padding:8px 12px;border-radius:99px;border:1px solid #444;color:inherit;text-decoration:none;font-weight:700;font-size:14px}
.hub-g details>summary{cursor:pointer}
</style>"""
JS = """<script>(()=>{const s=document.getElementById('hub-s'),n=document.getElementById('hub-n'),T=n.dataset;
const norm=x=>x.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'');
s.addEventListener('input',()=>{const q=norm(s.value.trim()).split(/\\s+/).filter(Boolean);let c=0;
document.querySelectorAll('.hub-g').forEach(g=>{let k=0;g.querySelectorAll('.list a').forEach(a=>{const ok=q.every(w=>norm(a.textContent).includes(w));a.hidden=!ok;if(ok)k++});
g.hidden=!k;if(q.length&&k)g.querySelector('details').open=true;c+=k});
n.textContent=q.length?T.found.replace('%N',c):T.all});})()</script>"""


def section(lang, groups, tools):
    total = sum(len(x[2]) for x in groups)
    if lang == "en":
        h1, lead = "All free guides", f"{total} free guides from Coach Kimi and Coach Zara, plus free tools. Search or pick a topic."
        ph, found, allt, toolh = "Search: nasi lemak, belly, knee pain, office…", "%N guides found", f"{total} guides", "Free tools"
        box = ('<div class="box"><h2>Want a plan made for you?</h2><p>The guides are free. If you want a coach to plan around your body, food and schedule, '
               f'take the 2-minute quiz.</p><a class="btn y" href="{BASE}kuiz/?src=guides&amp;lang=en">Take the 2-minute quiz →</a>'
               '<p class="price">Coaching program from RM259 a month: 1-to-1 coaching, a meal and workout plan for your body, weekly check-ins, '
               'and supplements, all included.</p></div>')
    else:
        h1, lead = "Semua panduan percuma", f"{total} panduan percuma dari Coach Kimi dan Coach Zara, dan tools percuma. Cari atau pilih topik."
        ph, found, allt, toolh = "Cari: nasi lemak, perut, lutut sakit, pejabat…", "%N panduan dijumpai", f"{total} panduan", "Tools percuma"
        box = ('<div class="box"><h2>Nak pelan ikut badan anda?</h2><p>Panduan ni percuma. Kalau nak coach susun pelan ikut badan, makanan dan jadual anda, '
               f'jawab kuiz 2 minit.</p><a class="btn y" href="{BASE}kuiz/?src=panduan">Jawab kuiz 2 minit →</a>'
               '<p class="price">Program coaching dari RM259 sebulan: coaching 1-1, pelan makan dan senaman ikut badan anda, semakan progress '
               'setiap minggu, dan supplement, semua termasuk.</p></div>')
    chips = "".join(f'<a href="#g-{i}">{E(name)}</a>' for i, (name, _, _) in enumerate(groups))
    gs = "".join(
        f'<section class="hub-g" id="g-{i}"><details{" open" if i < 2 else ""}><summary><h2 style="display:inline">{E(name)}<i class="c">{len(items)}</i></h2></summary>'
        f'<p><a href="{BASE}{d}/">{"See the section page" if lang == "en" else "Buka halaman bahagian"} →</a></p>'
        f'<div class="list">{"".join(f"<a href=\"{BASE}{u}\"><span>{E(t)}</span><b>→</b></a>" for u, t in items)}</div></details></section>'
        for i, (name, d, items) in enumerate(groups))
    tl = "".join(f'<a href="{BASE}{u.lstrip("./") if not u.startswith("./") else u[2:]}"><span>{E(t)}</span><b>→</b></a>' for u, t in tools)
    return f"""<main class="w"><h1>{h1}</h1><p class="lead">{E(lead)}</p>
<input id="hub-s" class="hub-s" type="search" placeholder="{E(ph)}" aria-label="{E(ph)}" autocomplete="off">
<p id="hub-n" class="hub-n" data-found="{E(found)}" data-all="{E(allt)}">{E(allt)}</p>
<div class="hub-chips">{chips}</div>{gs}
<h2>{toolh}</h2><div class="list">{tl}</div>{box}</main>{JS}"""


def main():
    ms = [(m, d, pages(d)) for d, _, m, _ in GROUPS]
    en = [(n, d, pages(d)) for _, d, _, n in GROUPS]
    ms, en = [g for g in ms if g[2]], [g for g in en if g[2]]
    alt = {"ms": "panduan/", "en": "en/guides/"}
    build2.write("panduan", build2.head("Semua panduan percuma | Coach Kimi & Coach Zara",
                 "Semua panduan percuma turun berat untuk orang Malaysia: wanita dan lelaki bekerja, makan luar, banding makanan, senaman, umur 50+, tahun baru.",
                 "panduan/", "ms", CSS, alt) + section("ms", ms, TOOLS_MS) + build2.foot())
    build2.write("en/guides", build2.head("All free guides | Coach Kimi & Coach Zara",
                 "Every free weight-loss guide for Malaysians: working women and men, eating out, food comparisons, exercises, age 50+, New Year reset.",
                 "en/guides/", "en", CSS, alt) + section("en", en, TOOLS_EN) + build2.foot("en"))
    sm = ROOT / "sitemap.xml"
    if sm.exists():
        s = sm.read_text()
        add = "".join(f"<url><loc>{BASE}{u}</loc></url>\n" for u in ("panduan/", "en/guides/") if f"<loc>{BASE}{u}</loc>" not in s)
        if add:
            sm.write_text(s.replace("</urlset>", add + "</urlset>"))
    print("build9: hub", sum(len(g[2]) for g in ms), "BM,", sum(len(g[2]) for g in en), "EN")


if __name__ == "__main__":
    main()
