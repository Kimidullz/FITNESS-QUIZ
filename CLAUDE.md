# Design and working rules: TPFM Weight Loss Leaderboard (`checkin/`)

These rules are for the check-in app in `checkin/`. Other folders have their own look (`leaderboard-video/` has its own CLAUDE.md).

## Design tokens
They live at the top of `checkin/app.css`. Use the variable, never a new hex value.

| What | Variable | Value |
|---|---|---|
| Canvas | `--bg` | `#0B0B0E` |
| Card surface | `--card` | `#141419` |
| Elevated well | `--card2` | `#1A1A22` |
| Border | `--line` | `1px solid rgba(255,255,255,0.08)` |
| Pill track | `--track` | `#181820` (on = white pill, dark text) |
| Brand crimson | `--red` | `#E11D2A` |
| Progress emerald | `--ok` | `#22C55E` (wells: inner glow `rgba(34,197,94,.08)`, green 1px border) |
| Champion gold | `--gold` | `#F5B700` (number 1 card `linear-gradient(135deg, #F5B700, #D99B00)`, 3D tape rings) |

- **Barlow Condensed ExtraBold Italic**: only brand headers (HYBRID COACHING A, RANKING) and hero numbers.
- **Inter**: everything else (buttons, labels, forms, BM and English copy).
- Numbers use `tabular-nums`. Kg is the biggest number on a card, because older members read it first.
- Gold is only for number 1 and the 3D body. Silver and bronze are only for places 2 and 3.
- Icons are Lucide, as inline SVG. No Unicode triangles, no emoji.
- Controls: pill switches 36px high (`.gseg`), touch area at least 44px.
- The Top 3 must show without scrolling on a 390 x 844 phone.
- Ranking: one switch before the first name (Season or month). The other choices stay folded under "Tukar" / "Change". Every older Season or month is in a list there too (Kimi, 1 Jan 2027). Kg and % are both shown, because places go by %.
- Progress: the kg result (this month, since the start) stays at the top of the body card, seen without scrolling.
- One meaning per colour, in boxes and graphs: green = the change we want, light grey = not yet. Red is for buttons, the brand and "what's gone" on the body, never for a weight line.
- Small text is at least 13px (tags 12px) and uses `--mut` (`#C4C4CD`), nothing fainter.
- The body picture with something gone only shows after a real drop on the tape.
- Someone new sees, in this order: the next weigh-in Day, how to put the app on the phone, then the ranking.
- Numbers on one screen must add up. Season rows get a "between seasons" row when weight changed in between.

## How it is built
- Plain HTML, CSS and JavaScript on GitHub Pages. No build step for the app, so React packages can't be loaded into it directly.
- Movement: `checkin/ui.js` with Motion (`vendor/motion.js`, the plain version of framer-motion). Everything stops with "reduce motion". Movement only shows something that happened: saved (tick, Day bar), a graph drawing, a changed place in the ranking. No loops, no moving backgrounds, no intros (older members, slower phones).
- 3D body: `checkin/viewer/` is React Three Fiber, drei and three. `npm install`, `npm run check` (types), `npm run build`. After a build, raise `body-viewer.js?v=` in `checkin/lib.js`.
- `W.bodyCard` in `checkin/lib.js` is the body card for members and coaches. Phones without WebGL, or with data saver on, keep the flat drawing.
- Raise the cache name in `checkin/sw.js` with every release.
- Install on Android: the member page and the coach page each need a real manifest file (`manifest.webmanifest`, `coach/manifest.webmanifest`), never a made-up `data:` address there. iPhones get the key in the icon's address instead. Check: `checkin/tests/install.test.js`.
- Google answers about 30 requests at the same moment, and a group is 20 to 50 people. `W.api` in `checkin/lib.js` asks again by itself (only for requests that are safe to repeat), and one request in `checkin/apps-script.gs` reads each tab once. `checkin/tests/script.test.js` checks 50 and 120 phones at once.
- The app's server is Supabase (Kimi, 29 Dec 2026, about 200 people): `checkin/supabase/` (README there). The Google script is the copy and the way back. A change to an action in `checkin/apps-script.gs` goes into `checkin/supabase/index.ts` too until the Google script is only the copy. Check: `checkin/tests/supabase.sh`. After a change to `board.js`, remake `supabase/board.mjs`.
- Before every release: `cd checkin/tests && npm ci && npm test` (all screens, BM and English). Never skip a failing check, fix the screen.

## Rules
- Every text exists in BM (`ms`) and English (`en`). Members' BM is formal with "anda". Coaches' BM is casual.
- Group members see Day numbers, never dates. A group's Day 1 can fall on another day of the month: `days` = "3" means Day 1 is the 3rd, Day 5 the 7th (GenZ; Kimi, 31 Dec 2026).
- The body follows the tape, drawn **3 times bigger** so older clients see it on a phone (Kimi, 25 Dec 2026). The cm and kg shown are always the real ones, and the card must keep the line that says the picture is enlarged. No measurement = no ring and no change in shape. The figures stay fully clothed.
- 3D body: slate `#3E3E4A`, what is gone in red `#EF4444` with an amber `#FFC53D` line, 40° to start (the button says "Serong" / "Angled"), never turns by itself. Labels at least 14px.
- The first Day and the last Day are a must to be ranked, in the group and in all groups together, by weight and by size (Kimi, 1 Jan 2027). The ranking starts at the second check-in; from the last Day on, only those who did it are in. All groups = the whole month, so a group's Season 1 Day 1 and Season 2 last Day.
- Ranking maths lives in `checkin/board.js` and is copied in `checkin/apps-script.gs`. Look changes never touch them. Check: `node checkin/board.test.js`.
- Group members open their app on another phone with their phone number (`enter`; Kimi, 1 Jan 2027). Someone with a coach of their own or with progress photos still needs the 8-letter code: a phone number is no secret inside a WhatsApp group.
- Only Kimi (admin) can close a group, with two taps, and the server refuses it from a coach (1 Jan 2027).
- Coaches put in clients who find the app hard (`coach/fill.js`, action `fill`; Kimi, 1 Jan 2027): name, phone number and the weight of every Day, and "Isi berat" later. Such a client has no coach of their own in the data, so the phone number alone lets them in. Only the numbers a coach changed are sent. Coaches share one PIN, so they type their own name ("Nama coach") and the phone remembers it.
- Measurements: waist, hips, chest, arm, left thigh and right thigh (`W.SIZES`; Kimi, 2 Jan 2027). `thighL` and `thighR` are filled in together. `thigh` is their average, worked out by the phone and the server: the ranking and the body use only that, and check-ins from before keep their one number. Members and coaches have the same boxes.
- Coach page, one group: red is only "Masukkan client" (at the top and above the members), white is "Isi berat + ukuran" and sending, the rest is quiet; kg lost is green. From 1201px wide the member list uses the whole PC screen, and no button may be cut off (Kimi, 1 Jan 2027).
- Codes and PINs in the scripts come from `Utilities.getUuid`, never from `Math.random`.
- This repository is public: made-up names only, no PINs, keys or phone numbers.

## Senior Eat Clean Challenge (`senior/`)
- Its own page, Google Sheet and script. **Not part of the check-in app** (Kimi, 28 Dec 2026): nothing in `checkin/` links to it or reads it.
- 2, 4 and 6 January 2027 are three **batches**, the dates each one starts (Kimi, 29 Dec). Every batch weighs in on Day 1 (Pre), Day 3 and Day 6 (Final). A member picks a batch when joining and sees that batch's ranking first. This page shows the dates too, unlike the app. Places go by % lost, kg is the biggest number. Same look and language rules as above.
- Rules and ranking are in `senior/core.js`, copied as-is at the end of `senior/apps-script.gs`. Check: `node senior/test.js`. After a change raise `?v=` in `senior/index.html`.
- Members get back in on another phone with their phone number only. Kimi chose this over a private code (29 Dec): simpler for seniors.
- Members open `?g=CODE`, coaches `?g=CODE&c=CODE`. The real codes are only in the Sheet, never here. Demo: `?demo=1&day=3&as=new|member|coach`.
