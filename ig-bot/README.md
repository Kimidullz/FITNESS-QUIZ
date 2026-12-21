# Coach Kimi IG bot

Free Instagram comment-to-DM bot for @coachkimii_, using Meta's official API (no Chrome, no ban risk) and Claude to write the replies.

## What it does

1. Someone comments a keyword (CARDIO, PLAN, KALORI...) on a reel.
2. Claude checks the comment. If it's a keyword, the bot sends **DM 1** (thanks + one question, no link) and posts **"Done!"** under the comment.
   Real questions are held for Kimi. Praise and emoji are skipped.
3. When the lead replies, Claude reads the whole chat and sends the next step of Kimi's ladder (DM 2 to DM 6, free guide, ask for WhatsApp).
4. It **holds** anything risky for Kimi: health problems, Singapore, sellers, unclear questions, angry people. Kimi sees those as unread chats in IG and as red rows in the log.
5. When a lead gives a WhatsApp number, the bot says thanks and stops. Kimi takes over.
6. If Kimi types in a chat himself, the bot stops for that lead.

The rules and scripts are in `src/prompt.js`. Change that file to change what the bot says.

## Modes (Cloudflare > Worker > Settings > Variables)

| Variable | `live` | `draft` | `off` |
| --- | --- | --- | --- |
| `DM1_MODE` | sends DM 1 + Done! | only writes it in the log | ignores comments |
| `REPLY_MODE` | sends the next step | only writes it in the log | ignores replies |

Start: `DM1_MODE=live`, `REPLY_MODE=draft`. Switch replies to `live` after checking the log for a day.

Log: `https://<worker>.workers.dev/log?key=<LOG_KEY>` (last 14 days, red rows need Kimi).

## Costs

- Cloudflare Workers + KV: free plan (100,000 requests and 1,000 KV writes a day; each comment or reply uses about 3 writes).
- Meta API: free.
- Claude API: about USD 0.02 per comment or reply with `claude-opus-5-5` at low effort, so USD 100 covers roughly 5,000.

## Meta's limits

- Only **one** automatic DM per comment, within 7 days of the comment.
- After the lead replies, the bot can answer for 24 hours after their last message.
- Only Instagram. Facebook comments on a personal profile can't be automated.

## Setup

Secrets (Worker > Settings > Variables and Secrets, type **Secret**):

| Name | Where it comes from |
| --- | --- |
| `ANTHROPIC_API_KEY` | console.anthropic.com > API Keys |
| `IG_ACCESS_TOKEN` | Meta app > Instagram API > API setup with Unified login > Generate access tokens (system-user token, never expires) |
| `IG_USER_ID` | The Instagram professional account ID shown next to the account on the same page |
| `APP_SECRET` | Meta app > App settings > Basic > App secret |
| `INSTAGRAM_APP_SECRET` | Only for Instagram Login apps; leave unset |
| `WEBHOOK_VERIFY_TOKEN` | Any random word, pasted again in Meta's webhook settings |
| `LOG_KEY` | Any random word, used to open the log page |

1. Cloudflare: create a KV namespace `ig-bot` and put its ID in `wrangler.toml`.
2. Cloudflare: Workers & Pages > Create > Import a repository > this repo, root directory `ig-bot`. It deploys on every push. Until this PR is merged, set Settings > Builds > Production branch to `claude/project-thread-nouxx4` (main has no `ig-bot` folder yet).
3. Meta app (developers.facebook.com, type Business, use case "Manage messaging and content on Instagram"):
   - Add @coachkimii_ under Generate access tokens and accept the tester invite in the IG app (Settings > Apps and websites > Tester invites).
   - Webhook callback `https://<worker>.workers.dev/webhook`, verify token = `WEBHOOK_VERIFY_TOKEN`, subscribe to `comments` and `messages`.
   - Privacy policy URL `https://<worker>.workers.dev/privacy`, data deletion URL `https://<worker>.workers.dev/data-deletion`, then **Publish** (real webhooks only arrive when the app is Live).
4. Comment a keyword from another IG account and check the log.

The app "Coach Kimi DM Bot" (business portfolio "Coach Kimi") uses Unified login, so `GRAPH_HOST=graph.facebook.com`. For an older Instagram Login app set `GRAPH_HOST=graph.instagram.com`; the weekly cron then refreshes its 60-day token.

## Test

`npm install && npm test` runs the webhook flow with Instagram and Claude mocked.
