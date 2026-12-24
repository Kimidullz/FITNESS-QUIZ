# Rules for this video project

These rules cover the broadcast cut: `src/RankingVideo.tsx`, `src/scenes`, `src/components`, `src/three`, `src/lib`.
(`src/Leaderboard.tsx` is the version coaches make on their phones. It shares its drawing, `checkin/coach/video.js`, with the coach page.)

## Motion
- Zero CSS `@keyframes`. Zero CSS transitions. Zero `Math.random()` or clocks: use `random(seed)` and `noise2D`.
- Every movement comes from `useCurrentFrame()`, with the spring in `src/lib/motion.ts` (`damping: 12, stiffness: 220, mass: 0.7`) or `Easing.bezier(0.16, 1, 0.3, 1)`.
- Hits land on the beat. The music is 120 beats a minute, so one beat is 30 frames. Beat positions live in `src/timeline.ts`.
- Shakes, grid pulses and spotlight flares read the bass from `useBass()`. Don't fake them with a sine.
- High-speed slams get `<Trail>` or `<CameraMotionBlur>` from `@remotion/motion-blur`, only for the frames that are fast.
- Never more than 3 full-screen flashes in one second (photosensitive viewers).

## Look
- Zero blurry white `text-shadow` glows. Depth comes from metal gradients, bevels, real reflections and contact shadows.
- Zero flat opaque rectangles. Panels are dark glass (`rgba(16, 16, 22, 0.85)`) with a glowing 1px edge on top.
- Colours only from `BRAND` in `src/data/rankingData.ts`: crimson `#E11D2A`, obsidian `#09090D`, championship gold `#F5B700`, plus the bronze and silver ramps.
- Type: Barlow Condensed Black 900 for numbers and titles, Plus Jakarta Sans for labels.
- The kg is the biggest number next to every name. Many viewers are older and must read it on a phone.

## Words and data
- Names, kg, %, dates and every word on screen live in `src/data/rankingData.ts`. Never type them into a scene.
- Every text exists in English and in formal BM ("anda"). No emoji, exclamation marks or em dashes.
- "Results differ for everyone" stays on screen in the ticker.
- Only made-up names. This repository is public.

## Before you hand it over
- `npm test` and `npx remotion compositions` must both pass.
- Look at a still from every scene, in both languages.
