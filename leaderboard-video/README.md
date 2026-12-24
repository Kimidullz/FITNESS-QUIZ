# TPFM ranking video (Remotion)

A sports-show ranking video, 1080 x 1920 at 60 frames a second, from a JSON list. Built on [remotion-dev/template-tailwind](https://github.com/remotion-dev/template-tailwind).

```
npm install
npm start          # preview in the browser
npm run build      # makes out/leaderboard.mp4 from data/hybrid-coaching-a.json
npm test           # ranking rules, lint and types
```

For another group, copy the file in `data/` and pass it: `npx remotion render Leaderboard out/group-b.mp4 --props=data/group-b.json`. Only put made-up names in this folder: the repository is public. Real groups are made on the coach page.

- **List:** `name`, `percentLost`, `kgLost`, and `group` if you want it shown. The order doesn't matter. The list is checked, sorted by % lost and numbered before anything is drawn: two people at 7 means the next one is 9. People who show the same % (one decimal) share a place. A missing name or a wrong number stops the render with a message that names the person.
- **Optional in `campaign`:** `language` (`ms` or `en`) and `measure` (`weight` or `size`).
- **Where the look lives:** `checkin/coach/video.js` draws every picture on a canvas, because the coach page makes the same video on the coach's phone, where Remotion can't run. This project gives it the time, the list, the fonts and the music.
- **Landing:** stiffness 220, damping 14, cards 3 frames apart. A test compares it with Remotion's own `spring()`.
- **Music:** `public/audio/hype-beat.mp3` is our own beat plus CC0 sounds (`checkin/coach/sound/SOURCES.md`). It holds one piece per scene, so a small group can skip scenes and the hits still land. Another file in `audioTrack` plays from start to end instead.
- **Remotion licence:** free for people and companies of up to 3; bigger companies need a paid licence (remotion.dev/license).
