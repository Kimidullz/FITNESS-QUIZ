# 3D body for the check-in card

Preview: `/checkin/viewer/` (add `?s=m` for the man, `?lang=en` for English). Example numbers only.

| File | What it is |
|---|---|
| `generate_avatars.py` | Blender script that makes both `.glb` files. Run `npm run avatars`, or `blender --background --python generate_avatars.py`. Tested on Blender 5.3 |
| `avatar_female.glb`, `avatar_male.glb` | Body + 5 tape rings, 5 shape keys each (`morph_dada`, `morph_lengan`, `morph_pinggang`, `morph_pinggul`, `morph_peha`), Draco compressed |
| `src/BodyProgressViewer.tsx` | The React Three Fiber component |
| `src/embed.tsx` | Puts it on a plain JavaScript page: `WDTBody.mount(el, props)` gives `update(props)` and `unmount()` |
| `body-viewer.js`, `draco/` | Built files that the page loads. `npm install && npm run build` makes them again |

True to the tape: a shape key at 1.0 takes exactly 12 / 6 / 18 / 15 / 10 cm off chest / arm / waist / hips / thigh. The numbers live in `FULL_LOSS_CM` (Python) and `DEFAULT_MAX_LOSS` (TypeScript); change both together. A zone with no measurement hides its ring and label; one listed in `estimated` still shapes the body.

Used by `W.bodyCard` in `../lib.js` (client Progress page and coach client page). It loads when the card comes on screen, about 0.6 MB the first time, then from the phone's cache. If the phone can't show 3D, is on data saver or the files don't load, the drawn body stays.

The base bodies come from MakeHuman, CC0 1.0 (no copyright, free for commercial use).
