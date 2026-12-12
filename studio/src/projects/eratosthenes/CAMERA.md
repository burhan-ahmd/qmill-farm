# Eratosthenes — CAMERA / FRAMING (Agent 4/6)

File: `camera.ts` only (pure maths, no three.js import, nothing runs on load).
Assumed `TOTAL_FRAMES = 1740` (58 s @ 30 fps); all timing is in `u` (0–1),
so retiming to the soundtrack needs no camera changes.

## API (coordinator / scene.tsx)
```ts
import {heroX, camAt, SHOTS, assertCameraStops, TOTAL_FRAMES} from './camera';
const u = frame / TOTAL_FRAMES;
const hero = heroX(u);              // hero world x, z = 0 lane, feet y = 0
const k = camAt(u, frame);
cam.position.set(...k.pos); cam.fov = k.fov; cam.lookAt(...k.look);
fx.lens.cInf = k.cInf;              // DOF strength (bands below)
fx.lens.focusDistance = k.focus;    // rack focus already baked in
```
`SHOTS` = 24 shots `{u0,u1,name,move,station}`, contiguous 0→1, no cuts.
`SHOTS[i].move` is the named travel the audience sees during shot i (after
its creeping hold, into stop i+1). `assertCameraStops()` is a dev/self-test
gate only — call it once before render, never per frame; it throws listing
every violation. `cameraReport()` returns the per-stop projection table.

## How the demand is met
- **Har shot mein movement, wide→close→wide:** 25 stops alternate
  true-wide / med-wide / medium / full-body-close (hero 23–32% → 40–52% →
  57–62% of frame height at stops, creeping closer during holds). No two same-size stops in a row except the final
  wide→wide settle. "Close" is full-body close on purpose: feet/head/sign
  are never cropped at any stop, so there are no face-only CUs.
- **Flow ≥60%:** one unbroken flow, 100% of screen time, same place never
  cut; place changes are travelled (hero walks, camera tracks) — no
  dissolves needed, stations are one continuous set x=0→64.
- **Travel 18–60 f:** every shot is 70–78 f = creeping-push hold
  (38–43 f @ 0.25%/f, SKILL band 0.15–0.35) + smootherstep travel
  (31–35 f). Camera is literally always moving.
- **Named move kabhi do baar same nahi:** 25 unique move names, asserted.
  Dolly push/pull, orbit, crane up/down, lateral/arc/low tracking,
  rack focus (face→scroll, shadow→face, aks→face, hero→globe), top-down,
  over-shoulder, low ground-level.
- **≥2 fly-through/pass-by (3):** library columns (u 0→0.045), desert palms
  (0.33→0.375), Syene rocks/palms (0.545→0.59). Environment: put fg columns
  at x≈−2.6/+2.2, z≈+2.8 (camera passes between them); palms/rocks at
  z≈+2.5..+3.5 along x=18–30 and x=40–47, spaced so they streak past the
  lens edges, never centre-frame over the hero.
- **≥2 inserts (3):** shadow angle (u=0.25, dolly along the shadow line),
  top-down well sun-aks (u=0.675), scroll hisaab 7.2×50 (u=0.88). Hero stays
  fully in frame beside each insert subject.
- **Dramatic angles:** low ground (0.21, 0.42, 0.715), top-down well
  (0.675) + high scroll (0.88), over-shoulder (0.085, 0.755).
- **Head ≤30%, safe 6/8/15%, captions:** asserted at EVERY stop by
  projection (hero box 0.60×1.68×0.35, head 0.46×0.48 @ y1.20–1.68 — character
  agent match these dims or warn camera). Worst head at a stop = 20.5% (scroll insert);
  face y-band never enters the caption band (y 0.70–0.85, x 0.22–0.78);
  feet ≤84% frame height. A full-film sweep (every 3rd frame, holds +
  travels included) also stays inside safe area: hero x 6.0–83.6%,
  y 11.8–84.0%, face bottom ≤57.6% — no crop mid-move either.
- **cInf bands:** CU 15–16, MS 10–12, med-wide 6, true wide 0 (asserted).
  Background is far by design (signs z=−6..−6.5, set to z≈−14) so DOF reads:
  at CU/MS focus ≈4 m vs bg depth ≈10.5 m ⇒ CoC ≈0.62·cInf ≈ 7–10 px blur
  on signs/buildings while hero+insert stay sharp. `focus` racks with the
  move (insert stops focus at 0.8–0.9× look distance, globe at 1.25×).

## heroX(u) — ruk-ruk ke station walk
Pauses (flat): library −1.2→0.2 (u 0–0.125, small steps), plaza 15.2–16.2
(0.21–0.33), 5000-stadia 31.4–32.2 (0.46–0.545), well 47.4–48.2
(0.635–0.80), globe 63.4–63.8 (0.88–1.0). Journeys (camera tracks, fg
parallax): 0.125–0.21 →x15, 0.33–0.46 →x31, 0.545–0.635 →x47,
0.80–0.88 →x63. Smootherstep easing at every knot.

## Sign boxes — ENVIRONMENT AGENT, build exactly (plane facing +z)
| Sign | Centre [x,y,z] | Size w×h | Readable-beat stop |
|---|---|---|---|
| BIBLIOTHEKE | [0, 3.2, −6.5] | 3.6 × 0.9 | u=0.000 library wide |
| ALEXANDRIA | [16, 3.2, −6.5] | 3.4 × 0.85 | u=0.330 plaza crane wide |
| 5000 STADIA | [32, 2.9, −6.0] | 3.0 × 0.8 | u=0.460 desert arrival |
| SYENE | [48, 3.2, −6.5] | 2.0 × 0.8 | u=0.635 well crane-down |

Signs are asserted fully inside safe area + ≥7.5% frame height at their
readable-beat stop (hero safe/head/caption asserted at all 25 stops). A sign
cannot be readable from another station 16–64 units away; do not move signs
closer to "help" — z=−6.5 is what makes the DOF separate. Keep the sight
line to each sign clear at its beat (no column/palm crossing x=station±1.8,
y 2.7–3.7, z>−6.5 in that window).

## Set pieces camera looks at (environment, exact)
- Obelisk centre [17.6, 0, −2.4], height 6.2; noon shadow falls toward
  +z/+x, shadow tip ≈ [16.9, 0, 0.9] (insert u=0.25 looks there; hero at
  x≈15.6 frame-left). Measuring stick/gnomon at the tip.
- Well centre [49.4, 0, −0.9], radius 1.15, rim y=0.55, water y=0.32 with
  sun-disc reflection (top-down u=0.675, over-shoulder u=0.755).
- Globe centre [65.8, 2.0, −2.8], radius 1.75 (hero x≈63.5 frame-left,
  globe frame-right, finale u=0.96–1.0).
- Scroll hero-held at chest ≈ [heroX+0.15, 1.05, 0.35], 0.85×0.55, tilted
  up 25° so figures read at u=0.085 and u=0.88.
- Depth layers every shot (SKILL): fg pass-by props z≈+2.5..+3.5 (above),
  hero lane z=0, mid props z=−1..−3 (obelisk/well/globe/camels), signs and
  buildings z=−6..−14. No flat wall behind hero at any stop.

## Shot list (stop = arrival framing; move = travel into next stop)
| u | f | Size | Hero %h | Head %h | Station | Shot / move out |
|---|---|---|---|---|---|---|
| 0.000 | 0 | MW | 28 | 9 | library | Library wide, BIBLIOTHEKE → orbit-in |
| 0.045 | 78 | CU | 61 | 18 | library | Reads Syene letter → over-shoulder rack |
| 0.085 | 148 | MS | 52 | 17 | library | Scroll insert → pull-back reveal |
| 0.125 | 218 | MW | 32 | 10 | library | Decides → lateral track, column parallax |
| 0.165 | 287 | MS | 43 | 13 | plaza | Tracking arrival → low ground dolly |
| 0.210 | 365 | CU | 59 | 19 | plaza | Low hero under obelisk → shadow-line dolly |
| 0.250 | 435 | MS | 46 | 14 | plaza | INSERT shadow angle → orbit rack to face |
| 0.290 | 505 | CU | 62 | 19 | plaza | Measures 7.2° → crane-up true wide |
| 0.330 | 574 | W | 27 | 9 | plaza | ALEXANDRIA wide → palm pass-by track |
| 0.375 | 653 | MS | 42 | 12 | desert | Caravan track → low camel tracking |
| 0.420 | 731 | CU | 59 | 19 | desert | Low beside camels → crane-down to sign |
| 0.460 | 800 | MW | 32 | 10 | desert | 5000 STADIA → tight counting orbit |
| 0.500 | 870 | CU | 62 | 19 | desert | Counting paces → desert pull-back |
| 0.545 | 948 | W | 26 | 9 | desert | True wide → rock/palm pass-by |
| 0.590 | 1027 | MS | 43 | 13 | Syene | Pass-by arrival → crane-down to well |
| 0.635 | 1105 | MW | 30 | 10 | Syene | Well + SYENE sign → top-down crane orbit |
| 0.675 | 1175 | MS | 32 | 16 | Syene | INSERT top-down aks → low push-in |
| 0.715 | 1244 | CU | 59 | 19 | Syene | No shadow, low → over-shoulder rack |
| 0.755 | 1314 | MS | 51 | 17 | Syene | Aks→face → crane-up pull-back |
| 0.800 | 1392 | W | 26 | 9 | Syene | Syene wide → arc thinking track |
| 0.840 | 1462 | MS | 42 | 13 | globe | Thinking walk → high scroll push |
| 0.880 | 1531 | CU | 57 | 21 | globe | INSERT hisaab → globe orbit rack |
| 0.920 | 1601 | MS | 40 | 12 | globe | Hero+globe → crane-up final reveal |
| 0.960 | 1670 | W | 23 | 8 | globe | Finale wide → creeping push hold |
| 1.000 | 1740 | W | 24 | 8 | globe | Hold wide, end |

Hero %h / head %h are projected box heights at the stop (cameraReport()).
Full x/y bounds per stop are in `cameraReport()` output; assert gate is
`assertCameraStops()`.

## Notes for coordinator
- No roll in the API (return shape fixed); dutch angles intentionally unused.
- If final TOTAL differs, keep u and re-check travel frames stay 18–60
  (at 1500–2100 f they are 27–42 f — still in band).
- Captions: face is above y=0.70 at every stop, so the fixed 75.5% caption
  position is safe for the whole film; no per-shot caption moves needed.
