# 3D body for the check-in card

Preview: `/checkin/viewer/` (add `?s=m` for the man, `?lang=en` for English). Example numbers only.

| File | What it is |
|---|---|
| `assets/base_male.glb`, `assets/base_female.glb` | The clothed starting models: long-sleeve top, full-length pants, sneakers, plain head, hands. Nothing under the clothes |
| `make_base_models.py` | How those two were made: MPFB (MakeHuman for Blender) plus its free clothes. Only needed to make new ones |
| `process_avatars.py` | Blender script that turns the two base models into the avatars. Run `npm run avatars`, or `blender --background --python process_avatars.py`. Tested on Blender 5.3 |
| `avatar_female.glb`, `avatar_male.glb` | One charcoal figure + 5 tape rings, 5 shape keys each (`morph_dada`, `morph_lengan`, `morph_pinggang`, `morph_pinggul`, `morph_peha`), Draco compressed |
| `src/BodyProgressViewer.tsx` | The React Three Fiber component |
| `src/embed.tsx` | Puts it on a plain JavaScript page: `WDTBody.mount(el, props)` gives `update(props)` and `unmount()` |
| `body-viewer.js`, `draco/` | Built files that the page loads. `npm install && npm run build` makes them again |

The change is drawn `SHAPE_GAIN` (3) times bigger than the tape so it can be seen on a phone; above that it eases off (`shapeKey()`, copied as `bigger()` in `../lib.js` for the flat drawing). The labels show the real cm. Before that, a shape key at 1.0 takes exactly 12 / 6 / 18 / 15 / 10 cm off chest / arm / waist / hips / thigh. The numbers live in `FULL_LOSS_CM` (Python) and `DEFAULT_MAX_LOSS` (TypeScript); change both together. A zone with no measurement hides its ring and label; one listed in `estimated` still shapes the body.

Used by `W.bodyCard` in `../lib.js` (client Progress page and coach client page). It is the first card in Progress, so it loads when that tab opens: about 0.8 MB the first time, then from the phone's cache (`sw.js`). After a build, raise `body-viewer.js?v=` in `../lib.js`. If the phone can't show 3D, is on data saver or the files don't load, the drawn body stays.

Any other clothed A-pose model works too: save it over `assets/base_male.glb` or `assets/base_female.glb` (metres, feet on the floor, facing the front) and run `process_avatars.py` again. The script finds the armpits, arms and legs by itself.

Figures and clothes come from the MakeHuman community: body, `male_casualsuit02` and `shoes05` by the MakeHuman team and `toigo_wool_pants` by Margaret Toigo are CC0. `janexx_old_female_sweater` by janexx is marked CC0 in its file and CC-BY on the MakeHuman site, so janexx is credited here. All were resized and recoloured.
