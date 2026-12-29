# The app's server on Supabase

Kimi, 29 Dec 2026: about 200 people will use the app, so it moves from Google Sheets to a real database. The phones and the coach page don't change: the new server answers the same questions the same way (`tests/supabase.test.js` asks both and compares).

| File | What it is |
|---|---|
| `schema.sql` | The database: tables in their own schema `wdt`, and the functions `wdt_*`. Run all of it in the SQL editor. Running it again keeps the data. |
| `index.ts` | The server function `checkin` (Supabase Edge Function, "Verify JWT" off). Same actions as `../apps-script.gs`. |
| `board.mjs` | Exactly `../board.js` plus one export line. After a change: `{ cat ../board.js; echo 'export default WDTBoard;'; } > board.mjs` |

**Who can read what.** Row level security is on without any policy, the schema is not exposed, and `anon` / `authenticated` may not call the functions. Only the server function gets in, with the key Supabase gives it. There are no keys, PINs or addresses with a password in this repository.

**What stays on Google.** The Google script keeps running as the copy: every 5 minutes it takes the newest numbers into the Sheet, redraws the ranking tabs and the coach Sheet, makes the nightly backup (the free Supabase plan has none), sends the warning emails and checks once an hour that the app answers. Don't type in the Sheet's tabs after the move: the next copy writes over it. These regular questions also keep a free project awake (it is paused after about a week without any).

## Setting up
1. New project in Singapore (`ap-southeast-1`). Run `schema.sql`.
2. Make a private Storage bucket called `photos`.
3. Deploy the function `checkin`, "Verify JWT" off. The live function is one line that points at a fixed commit of this file, so what runs is always what is here:
   `import "https://raw.githubusercontent.com/kimidullz/fitness-quiz/<commit>/checkin/supabase/index.ts";`
4. Optional: the secret `ANTHROPIC_API_KEY` (Edge Functions > Secrets) turns on "Smart help". Kimi pastes it.

## Moving
1. Put the function's address in `NEW_API` in the live Google script and deploy a new version. Nothing changes yet.
2. Run `copyTest`: copies every row, reads it back and compares every cell. Nobody notices.
3. Run `moveNow`: the same once more while nobody can save, then the Google script passes every question on to the new server. Phones that still have the old address keep working.
4. Put the address in `../config.js`, update `privasi.html` ("where it is kept"), raise the cache name in `sw.js`.

**Way back:** put the Google address back in `config.js` (`git show e43af566:checkin/config.js`), wait until the phones have it, then run `moveBack` (takes the last numbers into the Sheet first).

## Checking
`checkin/tests/supabase.sh` (about a minute; needs Postgres 16, fetches PostgREST and Deno). It uses made-up people on this computer only:
- old script and new server give the same answers to about 500 questions, before and after changes
- copy, compare, move, copy back, emails, way back
- 60, 200 and 400 phones at the same second join, open, save and see the ranking, with half a year of check-ins each. This computer is not Supabase: it proves nobody is turned away by our own code, not how fast the real one is.
