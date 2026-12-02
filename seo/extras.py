"""Run after polish.py (no API). Safe to run twice.

Adds to every guide page: a free meal plan box (filled by lead.js, asks name/WhatsApp/email + consent
before the PDF) and the lead.js script, which also shows the year-end sale price next to RM259 until 31 Dec 2026.
"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from build import BASE  # noqa: E402
from polish import ROOT, SECTIONS  # noqa: E402

MARK = "<!--lead-->"
BOX = '<div data-wdt-box></div>'


def extra(p):
    html = p.read_text()
    if MARK in html:
        return False
    if '<p class="fine">' in html:
        html = html.replace('<p class="fine">', BOX + '<p class="fine">', 1)
    elif "</main>" in html:
        html = html.replace("</main>", BOX + "</main>", 1)
    html = html.replace("</body>", f'<script src="{BASE}lead.js" defer></script>{MARK}</body>', 1)
    p.write_text(html)
    return True


def main():
    n = 0
    for sec in SECTIONS:
        for p in sorted((ROOT / sec).rglob("index.html")) if (ROOT / sec).exists() else []:
            n += extra(p)
    print(f"extras: {n} pages")


if __name__ == "__main__":
    main()
