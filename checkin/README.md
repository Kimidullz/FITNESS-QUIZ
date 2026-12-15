# WDT Check-in (client app + coach page)

Private app for WDT coaching clients. Not linked from the site, `noindex`.

- Rules (Kimi, 16 Dec grill): daily check-in minimum 3x a week (20 seconds: shake, water, steps, workout, sleep; meals optional because clients still send the mealform in the WhatsApp group, which is also the shake proof for the guarantee). Coaches chase by hand: the coach page shows a "Belum isi" list (no daily check-in for 3+ days, or weekly check-in 8+ days old) with a one-tap WhatsApp reminder. Weekly progress card image with a "kalau konsisten" forecast (own pace from last 3-4 weekly check-ins, needs 2+, capped 1 kg/week, labelled as an estimate).
- Coach extras (Kimi picked 2, 3, 4, 6 on 16 Dec): Renewal call list (program end date within 14 days, quick 1-4 month buttons on the client form), Perlu perhatian list (weight up 2 weeks in a row, weekly rating 2 or less, average sleep under 6h, hunger 4+, energy 2 or less over the last 7 days), non-scale wins chips in the weekly check-in, and a team dashboard per coach on the Team page (active clients, % filled 3x last week, average waist and weight change, counts of not-filled / attention / renewal).
- Client app: `/checkin/?k=CLIENTCODE` (BM default, `&lang=en` for English). Clients tap "Add to Home Screen" so it works like an app. Daily check-in (shake, meals, water, steps, workout, sleep, energy, hunger, note), weekly check-in (weight, height, age, waist, hips, chest, arm, thigh, optional InBody, progress photo, wins/struggles), progress graphs, 30-day waist guarantee tracker. Works offline: saves queue on the phone and send when back online.
- Coach page: `/checkin/coach/`. Kimi's admin PIN sees every client and manages the team (Team coach button: add a coach, get their 6-digit PIN, deactivate, new PIN). Each team coach's PIN only shows their own clients. Coaches add clients, copy the client link / WhatsApp message, see graphs, the daily log per week, weekly check-ins with photo links, an auto call summary, and write a coach note the client sees.
- Data: a Google Sheet + Apps Script (`apps-script.gs`, setup steps at the top). Paste the Web app URL into `config.js`. While `config.js` is empty the app runs in demo mode (data stays in the browser; client code DEMO2026, PINs Kimi 1234, Zara 1111, Mel 2222).

## Smart help (Claude API, optional)

Clients never see the words Claude or AI. Everything runs inside the Sheet script.

- **Steps from a screenshot:** the daily form has "Isi langkah dari screenshot". The client picks a screenshot of their step counter, the script asks Claude for the number and fills the steps box. The screenshot is not saved. Max 12 reads per client per 6 hours.
- **Reply draft after a weekly check-in:** a 5-minute timer writes a short reply (BM or EN, matching the client's app language) from the week's numbers. It shows in the coach's "Balasan untuk semak" list. The coach reads, edits and taps "Hantar ke klien"; only then the client sees it as the coach note.
- **Small win:** when a client reaches 3 daily check-ins in a week, and after each weekly check-in, the app shows a short "done" card. No AI needed.

Turn on: Apps Script > Project Settings > Script Properties > `ANTHROPIC_API_KEY` = your key from console.anthropic.com (add credit first), then run `setup` again. Model is `CLAUDE_MODEL` at the top of the script (`claude-opus-5-5`; `claude-haiku-5-5` is much cheaper). The reply's tone is `COACH_STYLE`. Without the key the screenshot button hides and no drafts are made.
