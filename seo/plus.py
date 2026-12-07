"""7 Dec 2026: adds the "max" extras from seo/generate11.py plus to every built guide page, BM and its EN twin:
  - "Ringkasnya / In short" 3-point box under the intro
  - 7-day checklist (tick boxes, saved in the browser) + coach tip, just before the coach box
No API. Idempotent (marker <!--plus-->). Run after build9.py, before polish.py.
"""
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import polish  # noqa: E402
from build import E  # noqa: E402

SEO = pathlib.Path(__file__).resolve().parent
ROOT = SEO.parent
MARK = "<!--plus-->"
PAGE_DIR = {"exercises": "senaman"}
CSS = ("<style>.plus-sum{border-left:4px solid var(--yellow,#FFD200);background:rgba(255,210,0,.08);border-radius:10px;padding:12px 16px;margin:16px 0}"
       ".plus-sum b{display:block;text-transform:uppercase;letter-spacing:.04em;font-size:13px;margin-bottom:4px}.plus-sum ul{margin:0;padding-left:20px}"
       ".plus-days{list-style:none;padding:0;margin:8px 0 6px}.plus-days li{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid rgba(128,128,128,.25)}"
       ".plus-days input{width:22px;height:22px;flex:none;margin-top:1px;accent-color:#E30613}.plus-days s{opacity:.6}.plus-days .d{font-weight:800;flex:none;min-width:58px}"
       ".plus-n{font-size:14px;opacity:.8}.plus-tip{display:flex;gap:12px;align-items:flex-start;border:1px solid rgba(128,128,128,.35);border-radius:12px;padding:14px;margin:18px 0}"
       ".plus-tip img{width:52px;height:52px;border-radius:50%;object-fit:cover;object-position:top;flex:none}.plus-tip p{margin:0}</style>")
JS = ("<script>(()=>{const k='wdt7:'+location.pathname,s=JSON.parse(localStorage.getItem(k)||'[]'),"
      "c=[...document.querySelectorAll('.plus-days input')],n=document.querySelector('.plus-n');"
      "const up=()=>{const d=c.filter(x=>x.checked).length;n.textContent=n.dataset.t.replace('%D',d)};"
      "c.forEach((x,i)=>{x.checked=!!s[i];x.onchange=()=>{localStorage.setItem(k,JSON.stringify(c.map(y=>y.checked)));up()}});up()})()</script>")
T = {
    "ms": dict(sum="Ringkasnya", days="Cabaran 7 hari", day="Hari", n="%D / 7 hari siap. Tanda bila dah buat, kami simpan dalam phone anda.",
               tipby="Tip dari"),
    "en": dict(sum="In short", days="7-day challenge", day="Day", n="%D / 7 days done. Tick each day, we keep it on your phone.",
               tipby="Tip from"),
}


def coach(d):
    return ("Coach Zara", "img/zara.jpg") if d == "wanita" else ("Coach Kimi", "img/kimi.jpg")


def blocks(x, lang, d):
    t, k = T[lang], ("ms" if lang == "ms" else "en")
    name, img = coach(d)
    top = f'<div class="plus-sum"><b>{t["sum"]}</b><ul>{"".join(f"<li>{E(s)}</li>" for s in x["sum_" + k][:3])}</ul></div>'
    days = "".join(f'<li><input type="checkbox" aria-label="{t["day"]} {i + 1}"><span class="d">{t["day"]} {i + 1}</span><span>{E(s)}</span></li>'
                   for i, s in enumerate(x["days_" + k][:7]))
    base = polish.BASE
    bottom = (f'<h2>{t["days"]}</h2><ul class="plus-days">{days}</ul><p class="plus-n" data-t="{E(t["n"])}"></p>'
              f'<div class="plus-tip"><img src="{base}{img}" alt="{name}" width="52" height="52" loading="lazy"><p><b>{t["tipby"]} {name}:</b> {E(x["tip_" + k])}</p></div>')
    return top, bottom


def apply(path, x, lang, d):
    f = ROOT / path / "index.html"
    if not f.exists():
        return 0
    h = f.read_text()
    if MARK in h or 'class="lead"' not in h or '<div class="box">' not in h:
        return 0
    top, bottom = blocks(x, lang, d)
    i = h.index('class="lead"'); j = h.index("</p>", i) + 4
    h = h[:j] + top + h[j:]
    b = h.index('<div class="box">')
    h = h[:b] + bottom + h[b:]
    h = h.replace("</head>", CSS + "</head>", 1).replace("</body>", JS + MARK + "</body>", 1)
    f.write_text(h)
    return 1


def main():
    n = 0
    for src in sorted((SEO / "plus").glob("*")) if (SEO / "plus").is_dir() else []:
        d = src.name
        pd = PAGE_DIR.get(d, d)
        for p in sorted(src.glob("*.json")):
            x = json.loads(p.read_text())
            rel = f"{pd}/{p.stem}"
            n += apply(rel, x, "ms", d)
            tw = polish.twin(rel)
            if tw:
                n += apply(tw, x, "en", d)
    print("plus:", n, "pages")


if __name__ == "__main__":
    main()
