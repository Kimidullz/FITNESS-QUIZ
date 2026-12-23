# 3D body for the check-in card

Preview: `/checkin/viewer/` (add `?s=m` for the man, `?lang=en` for English). Example numbers only. Not linked from the live app yet.

| File | What it is |
|---|---|
| `generate_avatars.py` | Blender script that makes both `.glb` files. Run `npm run avatars`, or `blender --background --python generate_avatars.py`. Tested on Blender 5.3 |
| `avatar_female.glb`, `avatar_male.glb` | Dressed woman (tudung, loose long top, long pants) and man (loose T-shirt, long pants), tape lines on waist and arm. 5 shape keys each (`morph_dada`, `morph_lengan`, `morph_pinggang`, `morph_pinggul`, `morph_peha`). Drafts, not Draco compressed yet |
| `src/BodyProgressViewer.tsx` | The React Three Fiber component |
| `src/embed.tsx` | Puts it on a plain JavaScript page: `WDTBody.mount(el, props)` gives `update(props)` and `unmount()` |
| `body-viewer.js`, `draco/` | Built files that the page loads. `npm install && npm run build` makes them again |

True to the tape: shape keys go from a heavy body (0) to a slim one (1), and the viewer turns the client's own cm and height into a place between them. The script prints the tape numbers of both ends; they live in `MODEL_CM` in `BodyProgressViewer.tsx`, so update that after changing a body. A zone with no measurement hides its label and follows the others.

First visit downloads about 0.9 MB. Load it only when the member opens the Progress page.

The base bodies come from MakeHuman, CC0 1.0 (no copyright, free for commercial use).
