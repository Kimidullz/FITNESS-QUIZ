"""7 Dec 2026 (Kimi: "upgrade our free guides to the max", picked the Max pack).

  python seo/generate11.py asas  -> 30 new beginner guides: seo/asas/ (BM) + seo/en/basics/ (EN), rendered by build8.py
  python seo/generate11.py plus  -> seo/plus/<dir>/<slug>.json for every guide: 3-line summary, 7-day checklist, coach tip (BM + EN),
                                    added to the built pages by seo/plus.py (no API)
  python seo/generate11.py all   -> both
"""
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import generate9  # noqa: E402
from generate import call  # noqa: E402
from generate2 import S, arr, obj  # noqa: E402

SEO = pathlib.Path(__file__).resolve().parent
ASAS = [
    ("defisit-kalori-mudah", "Defisit kalori untuk orang biasa: cara paling mudah faham kenapa berat turun"),
    ("portion-guna-tangan", "Ukur portion guna tangan: nasi, lauk, sayur dan minyak tanpa penimbang"),
    ("pinggan-sihat-malaysia", "Pinggan sihat versi Malaysia: separuh sayur, suku nasi, suku lauk"),
    ("cara-baca-label-makanan", "Cara baca label makanan di pasar raya dalam 30 saat"),
    ("gula-tersembunyi-minuman", "Gula tersembunyi dalam minuman kotak, kopi 3-in-1 dan air bandung"),
    ("serat-makanan-malaysia", "Serat: kenapa ia buat anda kenyang lebih lama, dan sumber murah di Malaysia"),
    ("minyak-santan-masakan", "Santan, minyak dan goreng: cara kurangkan dalam masakan Malaysia tanpa hilang rasa"),
    ("berat-naik-turun-harian", "Berat naik turun 1-2 kg setiap hari: kenapa jadi dan kenapa tak perlu risau"),
    ("bmr-tdee-ringkas", "BMR dan TDEE dalam bahasa mudah: berapa tenaga badan anda guna sehari"),
    ("turun-lemak-air-otot", "Turun lemak, turun air atau turun otot: beza dan cara tahu yang mana"),
    ("spot-reduction-mitos", "Boleh ke buang lemak di satu bahagian sahaja? Fakta tentang spot reduction"),
    ("berapa-cepat-turun-berat-selamat", "Berapa cepat turun berat yang selamat, dan kenapa terlalu laju selalunya naik balik"),
    ("protein-murah-malaysia", "Sumber protein murah di Malaysia: telur, tauhu, ikan bilis, ayam dan lain-lain"),
    ("sarapan-tinggi-protein", "Sarapan tinggi protein ala Malaysia yang siap dalam 5 minit"),
    ("makan-malam-ringan", "Idea makan malam ringan tapi kenyang untuk orang bekerja"),
    ("snek-bawah-150-kalori", "Snek bawah 150 kalori yang mudah dapat di Malaysia"),
    ("goreng-air-fryer-rebus", "Goreng, air fryer, bakar atau rebus: beza kalori cara masak"),
    ("garam-kembung-berat-air", "Makanan masin, kembung dan berat air: kenapa timbangan tiba-tiba naik"),
    ("pelajar-universiti-turun-berat", "Pelajar universiti atau duduk asrama: cara turun berat dengan bajet dan kafe kampus"),
    ("kerja-berdiri-lama", "Kerja berdiri lama (retail, F&B, kilang): cara jaga makan dan tenaga sepanjang shift"),
    ("tak-pernah-bersenam-mula", "Tak pernah bersenam langsung: minggu pertama yang selamat dan mudah"),
    ("jalan-kaki-vs-lari", "Jalan kaki atau berlari untuk turun lemak: mana lebih sesuai untuk anda"),
    ("otot-vs-lemak-angkat-berat", "Kenapa latihan kekuatan bantu turun lemak walaupun berat tak banyak berubah"),
    ("ukur-progress-tanpa-penimbang", "Cara ukur progress selain penimbang: pinggang, gambar, baju dan tenaga"),
    ("lapar-emosi-vs-lapar-sebenar", "Lapar emosi atau lapar sebenar: cara bezakan dalam 1 minit"),
    ("makan-perlahan-kenyang", "Makan perlahan dan rasa kenyang: tabiat kecil yang kurangkan kalori"),
    ("kenapa-berat-naik-balik", "Kenapa ramai berat naik balik lepas diet, dan cara elak"),
    ("kekalkan-berat-lepas-target", "Dah capai berat target: cara kekalkan tanpa diet selamanya"),
    ("set-goal-12-minggu", "Cara set sasaran turun berat 12 minggu yang realistik dan boleh diukur"),
    ("makan-ikut-jadual-solat", "Susun waktu makan ikut jadual harian dan waktu solat supaya tak lapar teruk"),
]
AUDIENCE_ASAS = ("Write BM beginner guide pages (the basics of fat loss) for busy Malaysian working adults, men and women, 20-55, "
                 "who are new to this. Explain simply, like to a friend, with Malaysian food and examples. Casual, warm BM, use 'anda'. ")

DIRS = ["tahun-baru", "wanita", "lelaki", "makan-luar", "banding", "exercises", "umur-50", "hujung-tahun", "asas"]
COACH = {"wanita": "Coach Zara (she coaches working women)", "lelaki": "Coach Kimi (went 84 kg to 70 kg, coaches working men)"}
PLUS = obj({"items": arr(obj({
    "slug": S(description="the file slug exactly as given"),
    "sum_ms": arr(S(description="BM: one key point, max 15 words")),
    "sum_en": arr(S(description="English: the same key point")),
    "days_ms": arr(S(description="BM: one small action for that day, max 14 words, practical, Malaysian")),
    "days_en": arr(S(description="English: the same action")),
    "tip_ms": S(description="BM: 2-3 sentences, what the coach sees with real clients on this topic and the one thing that works, first person 'saya'"),
    "tip_en": S(description="English: the same tip"),
}))})
PLUS_RULE = ("For each guide below, write: sum = exactly 3 key points of the guide (a quick summary at the top), days = a 7-day checklist "
             "(exactly 7 items, Day 1 to Day 7, each one small, specific and doable by a busy Malaysian worker, building up through the week), "
             "tip = a short coach tip in the coach's own voice. Coach: {coach}. Rules: no promises of results or kg, no crash diets, "
             "no spot reduction, no products, supplements, detox or brand names, health conditions -> see a doctor. "
             "Malaysian food and life. BM casual with 'anda' (tip uses 'saya' and 'anda'); English simple and warm.\n\n")


def run_asas():
    generate9.AUDIENCE["asas"] = AUDIENCE_ASAS
    generate9.SETS = [("asas", ASAS)]
    generate9.EN_SETS = [("asas", "en/basics")]
    generate9.run_bm()
    generate9.run_en()


def run_plus():
    for d in DIRS:
        src = SEO / d
        if not src.is_dir():
            continue
        out = SEO / "plus" / d
        out.mkdir(parents=True, exist_ok=True)
        todo = [p for p in sorted(src.glob("*.json")) if not (out / p.name).exists()]
        for i in range(0, len(todo), 8):
            batch = todo[i:i + 8]
            body = "\n\n".join(f"### slug {p.stem}\n" + p.read_text()[:2500] for p in batch)
            try:
                res = call(PLUS_RULE.format(coach=COACH.get(d, "Coach Kimi")) + body, PLUS)["items"]
            except Exception as e:  # missing ones are retried on the next run
                print("  batch failed:", e, flush=True)
                continue
            names = {p.stem for p in batch}
            for x in res:
                t = json.dumps(x, ensure_ascii=False).lower()
                if (x["slug"] in names and len(x["sum_ms"]) >= 3 and len(x["days_ms"]) >= 7 and len(x["days_en"]) >= 7
                        and not any(w in t for w in ("herbalife", "detox", "supplement", "suplemen", "jamin", "guarantee"))):
                    (out / f"{x['slug']}.json").write_text(json.dumps(x, ensure_ascii=False, indent=1))
            print(f"plus {d} {min(i + 8, len(todo))}/{len(todo)}", flush=True)


if __name__ == "__main__":
    job = sys.argv[1] if len(sys.argv) > 1 else "all"
    if job in ("asas", "all"):
        run_asas()
    if job in ("plus", "all"):
        run_plus()
