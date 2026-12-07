"""6 Dec 2026: PRIVATE year-end sale scripts for the call co-pilot (BM + EN).

  python seo/generate10.py  -> private-out/sale.json  (NOT committed: uploaded as an Actions artifact,
                               then encrypted by plans-relay.yml, because it is a private sales script)

sale.json = {"objections": [...16], "followups": [{"who", "msgs": [...]}...6]}
"""
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from generate2 import S, arr, obj  # noqa: E402
from generate5 import ROOT, SYSTEM as BASE_SYSTEM  # noqa: E402
import generate5  # noqa: E402

OUT = ROOT / "private-out" / "sale.json"

SALE = """
YEAR-END SALE (real, ends 31 Dec 2026 23:59 Malaysia time, no extension):
- 25% off the MONTHLY programs, only for people who START in December: Starter RM259 -> RM194, Basic RM459 -> RM344,
  Advance RM859 -> RM644, Premium RM1,259 -> RM944. Always show both: "asalnya RM259, sale RM194".
- NOT on the 4-month transformation RM3,259 (already discounted from about RM6,000).
- If they want to start in January or later: normal price. Do NOT offer a deposit to lock the sale price for a later start.
- Deposit: only when they hesitate on paying the full investment today. They choose the amount ("berapa you selesa, biasanya RM50-RM150"),
  balance before the start date. Never push a deposit first.
- In the close say "investment" or "program", never "bayaran/payment" or "pakej/package".
- Program benefit: transformation challenge, prize pool USD3,000 for the top 12 (clear target + recognition, not just money).
- Honest urgency only: the date is real. No fake "last 3 slots", no guilt, no pressure on someone who says no twice.
- Respect festive season: December has kenduri, cuti sekolah, Christmas, travel; coaches plan around events, so starting in December is fine.
"""
SYSTEM = BASE_SYSTEM.split("Payment: RM50 deposit")[0].replace("normally RM5,000+", "normally about RM6,000") + SALE + """
Rules:
- Results differ person to person: never promise kg, a date or a result. No medical claims; health conditions -> check with their doctor first.
- WhatsApp messages: short (2-4 lines), one question at the end, no price lists, at most one emoji.
- Never use the words gemuk, jamin, guarantee."""

TXT = obj({"ms": S(), "en": S()})
OBJ_SCHEMA = obj({"objections": arr(obj({
    "tag": TXT,  # what the lead says
    "why": TXT,  # coach note: what is usually behind it
    "say": arr(TXT),
    "wa": TXT,   # the same answer as a short WhatsApp message
    "next": TXT,  # follow-up line 2-3 days later if no reply
}))})
FU_SCHEMA = obj({"followups": arr(obj({
    "who": TXT,
    "msgs": arr(obj({"when": TXT, "text": TXT})),
}))})

OBJECTIONS = [
    "Nak tunggu Januari / tahun baru baru mula",
    "Disember banyak kenduri, cuti, makan-makan: tak sesuai mula sekarang",
    "Gaji belum masuk / duit ketat hujung tahun, nak belanja cuti sekolah",
    "Nak tanya suami / isteri dulu",
    "Nak fikir dulu",
    "Sale ni betul ke, atau setiap bulan pun ada sale?",
    "Mahal juga walaupun dah sale",
    "Boleh tak lock harga sale tapi mula Januari?",
    "Pernah cuba diet / program lain, tak jadi",
    "Supplement tu perlu ke? Boleh ambil coaching je?",
    "Takut tak boleh ikut sebab sibuk kerja hujung tahun",
    "Nak buat sendiri dulu guna meal plan percuma",
    "Nak mula lepas Tahun Baru Cina / lepas Ramadan",
    "Kawan / family kata semua program ni MLM",
    "Boleh bagi diskaun lagi? Ambil 4 bulan dapat sale juga?",
    "Dah balik kampung / bercuti, nanti balik baru discuss",
]
FOLLOWUPS = [
    ("Cold quiz lead: did the quiz, never replied to the coach", "8, 15, 22, 28, 31 Dec, then 2 Jan (sale over, warm, no price)"),
    ("Ghosted after the call (seemed keen, then silent)", "1 day after call, 4 days, 10 Dec-ish, 28 Dec, 31 Dec, 3 Jan"),
    ("Said 'nak fikir dulu' or 'tanya suami/isteri' at the end of the call", "same evening, 2 days, 5 days, 29 Dec, 31 Dec morning"),
    ("Budget tight: wanted it but money is the issue", "2 days, a payday message around 25 Dec, 30 Dec, 31 Dec, 5 Jan (Pelan Digital RM79 or free meal plan)"),
    ("Past client whose program ended (renewal / comeback)", "now, 7 days, 20 Dec, 30 Dec (renewal: rejoining clients get their usual 25-50% comeback discount, T&C, do not stack it with the sale)"),
    ("Said they will start in January (no sale, keep warm)", "now (confirm, no sale lock), 20 Dec, 28 Dec (last chance if they change their mind), 2 Jan, 6 Jan"),
]


def ok_obj(d):
    t = json.dumps(d, ensure_ascii=False).lower()
    return len(d["say"]) >= 2 and not any(w in t for w in ("gemuk", "jamin", "guarantee"))


def run():
    generate5.SYSTEM = SYSTEM  # generate5.call reads its module SYSTEM
    OUT.parent.mkdir(parents=True, exist_ok=True)
    have = json.loads(OUT.read_text()) if OUT.exists() else {}
    if len(have.get("objections", [])) < 12:
        objs = []
        for i in range(0, len(OBJECTIONS), 8):
            batch = OBJECTIONS[i:i + 8]
            prompt = ("Write the coach's answer for each of these year-end sale objections, in this order, one item each. "
                      "tag = the objection in the lead's own words. Use the Universal Objection flow: acknowledge, clarify "
                      "(one question to find the real reason), solve, confirm, continue to the close. Every text has ms and en.\n\n"
                      + "\n".join(f"- {o}" for o in batch))
            for attempt in range(2):
                try:
                    objs += [d for d in generate5.call(prompt, OBJ_SCHEMA)["objections"] if ok_obj(d)]
                    break
                except Exception as e:
                    print("  retry:", e, flush=True)
            print(f"objections {len(objs)}", flush=True)
        have["objections"] = objs
        OUT.write_text(json.dumps(have, ensure_ascii=False, separators=(",", ":")))
    if len(have.get("followups", [])) < 5:
        prompt = ("Write a WhatsApp follow-up sequence for each lead type below for the December 2026 year-end sale. "
                  "when = the day to send it (e.g. '15 Dis' / '15 Dec', or 'Hari ke-2' / 'Day 2'). Each sequence 5-6 messages, "
                  "each a different angle (a useful tip, a client story without kg promises, a question, the sale date, a soft last "
                  "message that leaves the door open). Use [nama] for their name and [coach] for the coach's name. "
                  "Every text has ms and en.\n\n" + "\n".join(f"- {w} (send on: {d})" for w, d in FOLLOWUPS))
        for attempt in range(2):
            try:
                have["followups"] = generate5.call(prompt, FU_SCHEMA)["followups"]
                break
            except Exception as e:
                print("  retry:", e, flush=True)
        OUT.write_text(json.dumps(have, ensure_ascii=False, separators=(",", ":")))
    print("objections", len(have.get("objections", [])), "followup sets", len(have.get("followups", [])), flush=True)


if __name__ == "__main__":
    run()
