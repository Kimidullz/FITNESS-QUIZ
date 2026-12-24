# TPFM ranking video (Remotion)

Two videos, both 1080 x 1920 at 60 frames a second, built on [remotion-dev/template-tailwind](https://github.com/remotion-dev/template-tailwind).

```
npm install
npm run dev            # opens Remotion Studio: pick "Ranking" or "Ranking-BM" and press play
npm run build          # out/ranking-EN.mp4 (npm run build:bm for Bahasa Malaysia)
npm run build:list     # out/leaderboard.mp4 from data/hybrid-coaching-a.json
npm test               # ranking rules, lint and types
```

## Ranking: the 30-second 3D cut

| Time | File in `src/scenes` | What happens |
| --- | --- | --- |
| 0 to 4 s | `Scene1Intro.tsx` | Logo, group name, total kg counter |
| 4 to 10 s | `Scene2Top10.tsx` | Number 10 up to 4, one card on every beat |
| 10 to 25 s | `Scene3Top3Reveal.tsx` | Top 3, 2, 1 countdown, bronze, silver, "who is number 1", champion |
| 25 to 30 s | `Scene4FinalPodium.tsx` | Podium and thank-you |

- **Names, kg, %, date and colours:** only in `src/data/rankingData.ts`. Places are worked out from the %, so equal % share a place. Only put made-up names here: the repository is public. The reveal needs three different people in first, second and third place, so a tie there stops the video with a message.
- **Timing:** `src/timeline.ts`. The music is 120 beats a minute, so one beat is 30 frames and every hit sits on a beat. Move a scene and the music has to move with it (`sound/arena.py` makes the track).
- **3D:** `src/three`, real metal numbers with studio reflections. It needs WebGL. On a computer without a graphics card, add `--gl=swangle`.
- **Rules for changing the look:** `CLAUDE.md`.
- Phones can't run Remotion, so the coach page redraws the same look on a canvas: see the next video. The metal numbers, crown and podium there are the same 3D, from `src/phone/stage.ts`. After a change to that file, run `npm run build:stage`, which writes `checkin/vendor/stage3d.js`.

## Leaderboard: any group from a list

For another group, copy the file in `data/` and pass it: `npx remotion render Leaderboard out/group-b.mp4 --props=data/group-b.json`. Only put made-up names in this folder: the repository is public. Real groups are made on the coach page.

- **List:** `name`, `percentLost`, `kgLost`, and `group` if you want it shown. The order doesn't matter. The list is checked, sorted by % lost and numbered before anything is drawn: two people at 7 means the next one is 9. People who show the same % (one decimal) share a place. A missing name or a wrong number stops the render with a message that names the person.
- **Optional in `campaign`:** `language` (`ms` or `en`) and `measure` (`weight` or `size`).
- **Where the look lives:** `checkin/coach/video.js` draws every picture on a canvas, because the coach page makes the same video on the coach's phone, where Remotion can't run. This project gives it the time, the list, the fonts and the music.
- **Landing:** stiffness 220, damping 14, cards 3 frames apart. A test compares it with Remotion's own `spring()`.
- **Music:** `public/audio/hype-beat.mp3` is our own beat plus CC0 sounds (`checkin/coach/sound/SOURCES.md`). It holds one piece per scene, so a small group can skip scenes and the hits still land. Another file in `audioTrack` plays from start to end instead.
- **Remotion licence:** free for people and companies of up to 3; bigger companies need a paid licence (remotion.dev/license).
