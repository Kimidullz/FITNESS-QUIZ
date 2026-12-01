"""Ninth batch (1 Dec 2026): PRIVATE full call script per lead type for the call co-pilot.

  python seo/generate9.py  -> private-out/script.json  (NOT committed: uploaded as an Actions artifact,
                              then encrypted by plans-relay.yml, because it is a private sales script)

Key: "<path>|<zone 0-2>|<weakest side 0-2>|<sex m/f/x>"  (gain: sex x only)  -> 36 lead types.
Each key gets all 10 co-pilot steps written for THAT lead (lines to say + a coach tip), 6 likely objections
with replies, and a coach note. Budget stays on the step-8 pitch card (generate5), so this script is budget-free.
"""
import json
import os
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from generate2 import S, arr, obj  # noqa: E402
from generate5 import SIDES, ZONES  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "private-out" / "script.json"
MODEL = os.environ.get("CONTENT_MODEL", "claude-opus-5-5")

SYSTEM = """You write PRIVATE sales-call scripts for Coach Kimi and Coach Zara (Malaysian husband-and-wife online fitness coaches, WeDoTransformations, Herbalife distributors). Only the coach sees these lines; the coach says them to a lead on a 30-minute phone call after the lead did the "Kenapa Berat Tak Turun?" quiz or the free body assessment. Kimi usually calls men; Zara calls women (her niche: working women who struggle with fat loss).
Voice (ms): Malaysian rojak the way Kimi talks on calls: "I" and "you", short sentences, BM with natural English words (plan, coach, check-in, goal, result, okay, side). Example: "Dari apa you cerita tadi, side you yang paling lemah ialah makan. Tu bukan sebab you malas." en: the same lines in simple, warm Malaysian English. Lines must sound spoken, not written: one idea per line, max ~30 words.

THE CALL (the co-pilot's 10 steps, in this order):
1 Warm open and frame (0-2 min): small talk, agenda, decision-maker question (do they decide alone or with husband/wife), YES or NO both okay at the end.
2 Goal and history (2-6 min): why book now, what would change, what they tried and why it didn't last, roughly how much they spent; go 3 levels deeper ("Kenapa tu penting?", "Dah berapa lama?", "Kalau 6 bulan lagi sama?").
3 A normal day (6-11 min): wake time, first meal, sweet drinks, sleep, stress 1-10, eating out and spend per day.
4 Pain and urgency (11-13 min): "6 bulan lagi masih sama, apa jadi?", now or later, "Kenapa?".
5 Vision (13-15 min): 3 months from now at the goal, what changes at work / home / family. Coach stays quiet, mirrors their words.
6 The triangle (15-19 min): Nutrition, Workout, Mindset & Method, visceral fat in the middle; why one side collapsing collapses all; name THEIR weakest side.
7 Commitment 1-10 (19-20 min): "Kenapa 7, bukan 4?", "Apa perlu jadi untuk jadi 10?" (money, time, spouse comes out here, handle before any price).
8 The program (20-25 min): start with their weakest side, using their exact words; meal plan (Pinggan Sihat Malaysia, normal food, eating out), 20-minute home workouts, weekly check-in + group, nutrition support (shake for busy mornings, not medicine or magic), the transformation challenge (USD3,000 prize pool for the 12 best transformations; sell it as a clear target and recognition in front of the team, not as money). Small yes after each part.
9 Recommend and close (25-28 min): lead with the 4-month transformation program for big goals: "Biasanya total untuk program ni lebih RM6,000, tapi sebab you start hari ni, total dia RM3,259" (about RM27 a day), then SHUT UP. Hesitate -> "Selain tu, ada apa-apa lagi yang halang?". Money -> "Nak I tunjuk pilihan bulanan?": Premium RM1,259, Advance RM859, Basic RM459, floor Starter RM259. YES or NO. Not a YES -> fixed day and time for the next call, never "nanti you inform I".
10 After YES, lock it in (28-30 min): assumptive close "Best! So untuk investment ni, you prefer QR atau transfer? Sementara you buat tu, I terus key-in details you dalam sistem." Collect full name, email for the app, delivery address, height, weight, waist today, health issues / medication. Weekly check-in + 15-minute review call in the last week, no auto-renew. Buddy question (who would do this with you).
Close words: say "investment" and "program"; NEVER say bayaran, payment, pakej, package or harga in steps 9-10. Deposit ONLY if they hesitate on the full investment, and they choose the amount: "Berapa deposit you selesa? Biasanya RM50 sampai RM150, terpulang pada you", balance before the start date. Never offer a deposit first.
The program: 1-1 + group coaching, meal plan with normal Malaysian food, 20-minute home workouts, weekly check-in. Coaching is the SAME in every package; packages differ only in nutrition support (Herbalife). Starter RM259 = 1x Formula 1 shake for 1 month; Basic RM459 = 2x F1; Advance RM859 = 2x F1 + Tea Mix + Aloe up to 2 months; Premium RM1,259 adds F3 + Fibre; 4-month RM3,259.
Rules:
- Results differ person to person: never promise kg, a date or a result. No medical claims; health conditions, pregnancy, medication -> check with their doctor first.
- Never claim the shake itself makes you lose or gain weight; the system (plan + coach + consistency) gives the result.
- Weight gain leads: goal is healthy weight from muscle; shake = extra meal between meals with milk; do NOT push Tea Mix (caffeine blunts appetite); BMI under 16 -> doctor first, don't sell; never say "gemuk" or "kurus kering".
- Never talk about income, the business or recruiting on a client call. If THEY ask "boleh buat duit?": short honest answer, separate Zoom later, back to the call.
- If asked "MLM?": honest yes, Herbalife is direct selling, but they join as a coaching client, no selling targets.
- Never shame. Women: privacy, no comments on looks, busy working life, guilt about not having time for themselves. Men: ego-safe, numbers like waist, energy, body fat.
- Kimi's own story (only in Kimi's voice, men): 84 kg in school, skinny fat after the lockdown, now 70 kg and 19% body fat.
- Always "dalam team kami" and "result setiap orang berbeza" when you mention results."""

BI = obj({"ms": S(), "en": S()})
STEP = obj({"n": {"type": "integer"}, "lines": arr(BI), "tip": BI})
SCHEMA = obj({"items": arr(obj({
    "key": S(),
    "note": BI,                                      # 2-line coach note: who this lead is and the one thing that wins them
    "steps": arr(STEP),                              # exactly 10, n = 1..10
    "objections": arr(obj({"tag": BI, "lines": arr(BI)})),  # exactly 6
}))})

SEX = {"m": "a man (Coach Kimi calls)", "f": "a woman (Coach Zara calls, working woman)", "x": "sex not known (keep it neutral)"}


def combos():
    out = []
    for z in range(3):
        for s in range(3):
            for x in "mfx":
                out.append((f"loss|{z}|{s}|{x}", "loss", z, s, x))
            out.append((f"gain|{z}|{s}|x", "gain", z, s, "x"))
    return out


def call(prompt, schema):
    import anthropic
    client = anthropic.Anthropic()
    with client.beta.messages.stream(
        model=MODEL, max_tokens=64000, system=SYSTEM,
        messages=[{"role": "user", "content": prompt}],
        thinking={"type": "adaptive"},
        output_config={"effort": os.environ.get("CONTENT_EFFORT", "medium"),
                       "format": {"type": "json_schema", "schema": schema}},
        betas=["server-side-fallback-2026-07-01"], fallbacks="default",
    ) as stream:
        msg = stream.get_final_message()
    u = msg.usage
    print(f"  tokens in {u.input_tokens} out {u.output_tokens} ({msg.model})", flush=True)
    if msg.stop_reason in ("refusal", "max_tokens"):
        raise RuntimeError("stopped: " + msg.stop_reason)
    return json.loads("".join(b.text for b in msg.content if b.type == "text"))


BANNED_CLOSE = ("bayaran", "payment", "pakej", "package", "harga")


def ok(d):
    t = json.dumps(d, ensure_ascii=False).lower()
    if len(d["steps"]) < 10 or len(d["objections"]) < 5 or "gemuk" in t or "jamin" in t or "guarantee" in t:
        return False
    close = json.dumps([s for s in d["steps"] if s["n"] in (9, 10)], ensure_ascii=False).lower()
    return not any(w in close for w in BANNED_CLOSE)


def run():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    have = json.loads(OUT.read_text()) if OUT.exists() else {}
    todo = [c for c in combos() if c[0] not in have]
    print(len(todo), "of", len(combos()), "to write", flush=True)
    for i in range(0, len(todo), 2):
        batch = todo[i:i + 2]
        lines = "\n".join(f"- key {k}: {'FAT LOSS' if p == 'loss' else 'WEIGHT GAIN (healthy weight from muscle)'} lead; {SEX[x]}; "
                          f"quiz zone {ZONES[z]}; weakest side {SIDES[s]}" for k, p, z, s, x in batch)
        prompt = ("For each key write the FULL 10-step call script for this exact lead type. steps: exactly 10, n 1..10 in order; "
                  "each step 3-5 lines the coach says (questions the coach asks for steps 1-7, written for this lead's zone, "
                  "weakest side and sex; use ___ where the lead's own words go) and a tip (1 line: what to listen for or the "
                  "mistake to avoid with THIS lead). Steps 6 and 8 must name and lead with this lead's weakest side. "
                  "objections: exactly 6 this lead is most likely to say (tag = their words; lines = 2-3 replies ending "
                  "back at the close, YES or NO both okay). note: who this lead is and the one thing that wins them. "
                  "Make different lead types really different, not the same script with one word changed. Every text has ms and en.\n\n" + lines)
        res = []
        for attempt in range(2):
            try:
                res = call(prompt, SCHEMA)["items"]
                break
            except Exception as e:  # one retry per batch
                print("  retry:", e, flush=True)
        for d in res:
            if any(d["key"] == b[0] for b in batch) and ok(d):
                steps = sorted(d["steps"], key=lambda s: s["n"])[:10]
                have[d["key"]] = {"n": d["note"], "s": [{"l": s["lines"][:5], "t": s["tip"]} for s in steps],
                                  "o": [{"t": o["tag"], "l": o["lines"][:3]} for o in d["objections"][:6]]}
            elif any(d["key"] == b[0] for b in batch):
                print("  rejected", d["key"], flush=True)
        OUT.write_text(json.dumps(have, ensure_ascii=False, separators=(",", ":")))
        print(f"done {len(have)}", flush=True)


if __name__ == "__main__":
    run()
