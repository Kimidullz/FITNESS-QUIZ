# WDT Check-in (client app + coach page)

Private app for WDT coaching clients. Not linked from the site, `noindex`.

- Client app: `/checkin/?k=CLIENTCODE` (BM default, `&lang=en` for English). Clients tap "Add to Home Screen" so it works like an app. Daily check-in (shake, meals, water, steps, workout, sleep, energy, hunger, note), weekly check-in (weight, height, age, waist, hips, chest, arm, thigh, optional InBody, progress photo, wins/struggles), progress graphs, 30-day waist guarantee tracker. Works offline: saves queue on the phone and send when back online.
- Coach page: `/checkin/coach/`. Kimi's admin PIN sees every client and manages the team (Team coach button: add a coach, get their 6-digit PIN, deactivate, new PIN). Each team coach's PIN only shows their own clients. Coaches add clients, copy the client link / WhatsApp message, see graphs, the daily log per week, weekly check-ins with photo links, an auto call summary, and write a coach note the client sees.
- Data: a Google Sheet + Apps Script (`apps-script.gs`, setup steps at the top). Paste the Web app URL into `config.js`. While `config.js` is empty the app runs in demo mode (data stays in the browser; client code DEMO2026, PINs Kimi 1234, Zara 1111, Mel 2222).
