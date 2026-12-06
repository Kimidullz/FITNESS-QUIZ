"""2 Dec 2026 (Kimi picked "All 6"): men's office-worker guides, year-end guides, and an accuracy check of every page.

  python seo/generate9.py men    -> seo/lelaki/<slug>.json + seo/hujung-tahun/<slug>.json (BM), then seo/en/men/ + seo/en/year-end/ (EN)
  python seo/generate9.py audit  -> seo/audit/<n>.json: possible wrong numbers, risky claims, broken text (a cheap model reads every page's JSON)
  python seo/generate9.py all    -> both
  python seo/generate9.py newyear -> seo/tahun-baru/ (BM) + seo/en/new-year/ (EN): January reset + CNY season (6 Dec 2026)
Rendered by seo/build8.py (no API).
"""
import json
import os
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from generate import SYSTEM, call  # noqa: E402
from generate2 import S, arr, clean, obj  # noqa: E402
from generate6 import EN_RULE, SCHEMAS  # noqa: E402

SEO = pathlib.Path(__file__).resolve().parent

MEN = [
    ("perut-buncit-lelaki-pejabat", "Perut buncit lelaki kerja pejabat: kenapa jadi dan cara buang yang betul"),
    ("lelaki-30-an-berat-naik", "Lelaki umur 30-an, berat naik setiap tahun: apa yang berubah"),
    ("makan-mamak-malam-turun-berat", "Lepak mamak malam dengan kawan tapi nak turun berat: apa nak order"),
    ("teh-tarik-setiap-hari", "Teh tarik 2-3 gelas sehari: berapa banyak sebenarnya ia tambah pada berat"),
    ("lelaki-tak-suka-salad", "Tak suka salad dan tak nak makan 'makanan diet': cara turun berat lelaki"),
    ("nasi-kandar-dan-perut", "Peminat nasi kandar dan nasi campur: cara order supaya perut tak makin besar"),
    ("kerja-duduk-sakit-belakang", "Kerja duduk lama, perut naik dan sakit belakang: 15 minit sehari yang membantu"),
    ("gym-atau-rumah-lelaki-sibuk", "Gym atau senaman di rumah untuk lelaki sibuk: mana lebih praktikal"),
    ("protein-lelaki-turun-lemak", "Berapa protein lelaki perlu untuk turun lemak dan jaga otot"),
    ("berat-turun-tapi-perut-masih", "Berat dah turun tapi perut masih ada: kenapa dan apa nak buat"),
    ("futsal-badminton-cukup-ke", "Main futsal atau badminton seminggu sekali: cukup ke untuk turun berat"),
    ("tidur-lewat-kerja-awal", "Tidur lewat, bangun awal kerja: kesan pada perut dan selera makan"),
    ("lelaki-bekal-ke-pejabat", "Bekal ke pejabat untuk lelaki: kenyang, tinggi protein, tak perlu masak lama"),
    ("makan-lewat-malam-lelaki", "Selalu lapar dan makan lewat malam lepas kerja: cara ubah tabiat ni"),
    ("skinny-fat-lelaki", "Skinny fat: badan nampak kurus tapi perut lembik dan lemak tinggi"),
    ("ayah-sibuk-turun-berat", "Ayah bekerja, anak kecil, tiada masa: pelan turun berat yang realistik"),
    ("kerja-luar-driver-turun-berat", "Kerja luar, driver atau sales: cara turun berat bila makan di jalan"),
    ("lelaki-40-an-mula-semula", "Umur 40-an dan nak mula jaga badan semula: langkah pertama yang selamat"),
    ("berhenti-merokok-berat-naik", "Berhenti merokok tapi berat naik: kenapa dan cara kawal"),
    ("lingkar-pinggang-lelaki", "Ukur lilitan pinggang lelaki: angka yang perlu diambil perhatian dan kenapa"),
]
YEAR_END = [
    ("parti-hujung-tahun-pejabat", "Parti hujung tahun dan makan-makan pejabat: cara enjoy tanpa rosakkan progress"),
    ("kenduri-kahwin-musim-cuti", "Musim kenduri kahwin bulan Disember: cara jaga makan bila jemputan banyak"),
    ("cuti-sekolah-rutin-lari", "Cuti sekolah dan rutin harian lari: cara kekalkan progress berat badan"),
    ("bercuti-jalan-jalan-turun-berat", "Bercuti dan jalan-jalan hujung tahun: cara jaga berat tanpa rasa terikat"),
    ("azam-tahun-baru-turun-berat", "Azam tahun baru nak turun berat: kenapa selalu gagal dan cara buat kali ini berjaya"),
]
NEW_YEAR = [
    ("reset-januari-lepas-cuti", "Reset badan bulan Januari lepas makan banyak masa cuti: mula dari mana"),
    ("naik-berat-lepas-cuti-hujung-tahun", "Berat naik 2-3 kg lepas cuti hujung tahun: lemak ke air, dan cara turunkan"),
    ("azam-turun-berat-2027-realistik", "Azam turun berat 2027: sasaran realistik untuk 3 bulan pertama"),
    ("minggu-pertama-januari-pelan", "Minggu pertama Januari: pelan 7 hari mudah untuk mula semula"),
    ("detoks-januari-perlu-ke", "Perlu 'detoks' lepas cuti? Apa yang badan anda sebenarnya perlukan"),
    ("balik-kerja-lepas-cuti-rutin", "Balik kerja lepas cuti panjang: cara bina semula rutin makan dan senaman"),
    ("januari-duit-ketat-makan-sihat", "Duit ketat bulan Januari: makan sihat dengan bajet kecil"),
    ("mula-semula-lepas-gagal-tahun-lepas", "Tahun lepas cuba turun berat tapi gagal: apa nak buat lain kali ini"),
    ("berat-turun-30-hari-pertama", "Apa yang berlaku pada badan dalam 30 hari pertama mula jaga makan"),
    ("tabiat-kecil-tahun-baru", "5 tabiat kecil tahun baru yang lebih berkesan daripada diet ketat"),
    ("anak-balik-sekolah-rutin-ibu-bapa", "Anak mula sekolah bulan Januari: cara ibu bapa bekerja jaga makan dan berat"),
    ("berat-tak-turun-minggu-kedua", "Dah 2 minggu jaga makan tapi berat tak turun: kenapa dan apa nak semak"),
    ("tahun-baru-cina-jaga-makan", "Tahun Baru Cina dan rumah terbuka: cara jaga makan tanpa rasa terkongkong"),
    ("kuih-raya-cina-kalori", "Tart nanas, kuih bangkit dan kuih kapit: berapa banyak sebenarnya kalori dalam balang"),
    ("yee-sang-dan-steamboat", "Yee sang, steamboat dan makan besar reunion dinner: pilihan yang lebih ringan"),
    ("limau-mandarin-dan-minuman-manis", "Limau mandarin, air kotak dan minuman manis musim perayaan: apa yang perlu tahu"),
    ("rumah-terbuka-strategi-pinggan", "Strategi pinggan di rumah terbuka: makan sedap tapi tak berlebihan"),
    ("lepas-perayaan-kembali-landasan", "Lepas musim perayaan: cara kembali ke landasan dalam 3 hari"),
    ("ramadan-2027-bersedia-awal", "Ramadan 2027 bermula awal Februari: sediakan badan dari Januari"),
    ("berat-badan-dan-gaji-awal-bulan", "Makan luar banyak bila dapat gaji awal bulan: cara kawal tanpa rasa ketinggalan"),
]
PAGE = obj({"pages": arr(obj({
    "slug": S(), "title": S(description="H1 in BM, the way people search it"),
    "intro": S(description="2 sentences: direct, warm answer first"),
    "sections": arr(obj({"h": S(description="short subheading"), "p": S(description="2-4 sentences, practical")})),
    "action": arr(S(description="small step to do this week")),
    "myth": S(description="one common belief and the truth, 1-2 sentences"),
    "faq": arr(obj({"q": S(), "a": S()}))}))})
AUDIENCE = {
    "lelaki": ("Write BM guide pages for Malaysian WORKING MEN (25-50, office, field, shift or driving jobs, often fathers) who want "
               "to lose belly fat. Coach Kimi writes for them: he went from 84 kg to 70 kg himself. Casual, direct BM, use 'anda', "
               "a bit of humour is fine. Malaysian food and work life (mamak, teh tarik, nasi kandar, futsal, traffic, overtime). "),
    "hujung-tahun": ("Write BM guide pages for busy Malaysian working adults (men and women) about the year-end season in Malaysia "
                     "(December: office parties, kenduri, school holidays, travel, Christmas, new year resolutions). Casual BM, use 'anda'. "),
    "tahun-baru": ("Write BM guide pages for busy Malaysian working adults (men and women, 25-50) starting fresh in January 2027 "
                   "after the year-end holidays, and for the Chinese New Year season (6-7 Feb 2027) and open houses that follow. "
                   "Ramadan 2027 starts around 8 Feb, so keep any Ramadan mention approximate. Casual, warm BM, use 'anda'. "
                   "Malaysian food (kuih raya Cina, yee sang, steamboat, limau mandarin, mamak, nasi campur). "),
}
RULES = ("3-5 sections, 3-5 action steps, 1 myth, 3 FAQ. Realistic: about 0.5-1 kg a week, no crash diets, no spot reduction, "
         "no products or supplements named. Health conditions (diabetes, blood pressure, heart, medicine): keep it general and say to see a doctor.")


SETS = [("lelaki", MEN), ("hujung-tahun", YEAR_END), ("tahun-baru", NEW_YEAR)]
EN_SETS = [("lelaki", "men"), ("hujung-tahun", "year-end"), ("tahun-baru", "new-year")]


def run_bm():
    for sec, topics in SETS:
        out = SEO / sec; out.mkdir(exist_ok=True)
        todo = [t for t in topics if not (out / f"{t[0]}.json").exists()]
        for i in range(0, len(todo), 5):
            batch = todo[i:i + 5]
            prompt = AUDIENCE[sec] + RULES + "\n\n" + "\n".join(f"- slug {s}: {t}" for s, t in batch)
            for d in call(prompt, PAGE)["pages"]:
                if any(d["slug"] == b[0] for b in batch) and clean(d):
                    (out / f"{d['slug']}.json").write_text(json.dumps(d, ensure_ascii=False, indent=1))
            print(f"{sec} bm {min(i + 5, len(todo))}/{len(todo)}", flush=True)


def run_en():
    for sec, en in EN_SETS:
        out = SEO / "en" / en; out.mkdir(parents=True, exist_ok=True)
        todo = [p for p in sorted((SEO / sec).glob("*.json")) if not (out / p.name).exists()]
        for i in range(0, len(todo), 5):
            batch = [json.loads(p.read_text()) for p in todo[i:i + 5]]
            prompt = EN_RULE + " Keep each slug exactly as given.\n\n" + json.dumps(batch, ensure_ascii=False)
            for d in call(prompt, obj({"pages": arr(SCHEMAS["women"])}))["pages"]:
                if any(d["slug"] == b["slug"] for b in batch) and clean(d):
                    (out / f"{d['slug']}.json").write_text(json.dumps(d, ensure_ascii=False, indent=1))
            print(f"{en} en {min(i + 5, len(todo))}/{len(todo)}", flush=True)


# ---------- accuracy check ----------
AUDIT_DIRS = ["data", "data-en", "wanita", "lelaki", "hujung-tahun", "tahun-baru", "exercises", "banding", "makan-luar", "umur-50",
              "en/women", "en/men", "en/year-end", "en/new-year", "en/exercises", "en/compare", "en/eat-out", "en/over-50"]
AUDIT_MODEL = os.environ.get("AUDIT_MODEL", "claude-haiku-5-5")
ISSUES = obj({"issues": arr(obj({
    "file": S(description="the file name exactly as given"),
    "field": S(description="where in the JSON, e.g. intro, faq[1].a, variants[0].kcal"),
    "severity": S(enum=["high", "medium", "low"]),
    "problem": S(description="what is wrong, one sentence, English"),
    "fix": S(description="the corrected text or number, in the page's own language")}))})
AUDIT_PROMPT = """You are checking pages of a Malaysian fitness coaching website (BM and English) before Google sends more people to them.
Report ONLY real problems, not style preferences:
- calorie or macro numbers clearly off (over ~30%) for a typical Malaysian serving, or numbers that contradict each other in the same page (intro vs breakdown sum vs variants vs swap)
- unsafe or untrue health advice, medical claims, promises of results, spot reduction, extreme diets, anything about supplements/products/detox
- wrong facts about religion or medicine stated with certainty
- broken, cut-off, repeated, garbled text, wrong language mixed in, English inside a BM page or the reverse (food names excepted)
Most pages are fine: return an empty list for them. Be strict about calling something high (only clear harm or a big wrong number).

Pages (file name, then JSON):
"""


def audit_call(prompt):
    import anthropic
    client = anthropic.Anthropic()
    msg = client.messages.create(model=AUDIT_MODEL, max_tokens=16000, system=SYSTEM,
                                 messages=[{"role": "user", "content": prompt}],
                                 output_config={"format": {"type": "json_schema", "schema": ISSUES}})
    u = msg.usage
    print(f"  tokens in {u.input_tokens} out {u.output_tokens} ({msg.model})", flush=True)
    return json.loads("".join(b.text for b in msg.content if b.type == "text"))


def run_audit():
    out = SEO / "audit"; out.mkdir(exist_ok=True)
    files = [p for d in AUDIT_DIRS if (SEO / d).is_dir() for p in sorted((SEO / d).glob("*.json"))]
    foods = {f["slug"]: f for f in json.loads((SEO / "foods.json").read_text())["foods"]}
    n = 12
    for i in range(0, len(files), n):
        dest = out / f"{i // n:03d}.json"
        if dest.exists():
            continue
        batch = files[i:i + n]
        parts = []
        for p in batch:
            rel = str(p.relative_to(SEO))
            extra = foods.get(p.stem) if p.parent.name in ("data", "data-en") else None
            head = f"### {rel}" + (f" (site lists: {extra['name']}, {extra['serving']}, {extra['kcal']} kcal)" if extra else "")
            parts.append(head + "\n" + p.read_text())
        try:
            got = audit_call(AUDIT_PROMPT + "\n\n".join(parts))
        except Exception as e:  # keep going; a missing batch is re-tried next run
            global AUDIT_MODEL
            print(f"  batch {i // n} failed ({AUDIT_MODEL}): {e}", flush=True)
            if AUDIT_MODEL != "claude-sonnet-5-5":
                AUDIT_MODEL = "claude-sonnet-5-5"
            continue
        dest.write_text(json.dumps({"files": [str(p.relative_to(SEO)) for p in batch], **got}, ensure_ascii=False, indent=1))
        print(f"audit {min(i + n, len(files))}/{len(files)} ({len(got['issues'])} issues)", flush=True)


if __name__ == "__main__":
    job = sys.argv[1] if len(sys.argv) > 1 else "all"
    if job == "newyear":
        SETS, EN_SETS = SETS[2:], EN_SETS[2:]
        run_bm()
        run_en()
    if job in ("men", "all"):
        run_bm()
        run_en()
    if job in ("audit", "all"):
        run_audit()
