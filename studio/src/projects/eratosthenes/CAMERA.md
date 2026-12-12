# Eratosthenes — CAMERA / FRAMING (Agent 5/6 wide-city pass, 2026-12-12)

File: `camera.ts` only (pure maths, no three.js import, nothing runs on load).
`TOTAL_FRAMES = 1770` (58.99 s @ 30 fps, soundtrack master clock); timing in `u`.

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
`SHOTS` = 24 shots, contiguous 0→1, no cuts. `assertCameraStops()` is the
dev/self-test gate (scene.tsx calls it once before first frame); it throws
listing every violation. `cameraReport()` returns the per-stop table below.

## Wide-city pass (Ustad Ji: camera wide, poori city, face camera ki taraf)
- **Har station par WIDE city establishing:** library u0, plaza/bazaar u0.210,
  caravan u0.460, Syene u0.635 (+ wide farewell u0.800), globe finale
  u0.960/1.000. FOV 63 (was 44–46), dz 11.8–12.6 (was 6.8–7.6), dy 3.9 crane.
  Gate: station core `CITY_BOX` (x=station±6.2, y0–5.6, z=−7) whole in frame
  at every `city` stop — measured x 0.1–101.8%, y 24–50%. Palms/banner poles
  beyond ±6.2 bleed off-edge as foreground framing.
- **Characters wide mein chhotay lekin pehchane jayein:** hero 10.8–11.5% of
  frame height at wides (~210 px, head ~67 px), cast activities readable;
  then dolly/orbit push-in to full-body close hero 41–45%, head 13–15%
  (≤30% rule, sweep max 15.7%). MS activity stops hero ~29–31%, MW sign
  reveals ~18–23%. No face-only CU, feet/head never cropped.
- **Face camera ki taraf, natural front turn:** camera near-frontal at every
  stop (azimuth 4–20°), orbits swing dx sign across neighbouring stops so
  the scene.tsx billboard yaw turns faces smoothly toward the lens during
  moves. Gate: azimuth ≤42° at stops AND every swept frame (measured ≤20°).
- **Cinematic moves, bina cut:** wide→close dolly push-in orbit, close→wide
  pull-back/crane sign reveals, lateral/arc tracking, low ground orbit,
  top-down crane, over-shoulder rack focus — 25 unique named moves, travel
  35–40 f smootherstep, creeping hold 0.20%/f, flow coverage 100%.
- **Foreground pass-by (4 fly-throughs + opening columns):** plaza columns/
  palms, desert palms/dunes, Syene rocks/palms, globe milestones; fg props
  z≈+3.4 slide past the lens, midground cast, background city (3 layers).
- **Activity character move ke dauran frame se bahar / bohat chhota nahi:**
  assert gate now sweeps EVERY 2nd frame (holds + travels): hero uncropped
  (x3–97%, y5–87%), hero height ≥10.5%, head ≤30%, face clear of captions,
  azimuth ≤42°. Measured every frame: hero x17.7–71.3%, y21.4–71.4%,
  min height 10.8%, max head 15.7%, FOV 46–63.
- **Signs poore parhe jayein:** each sign asserted whole in frame (2% margin)
  + readable at its reveal beat — BIBLIOTHEKE h7.1% (u0.125), 7.2° h9.8%
  (u0.250 insert), ALEXANDRIA h6.7% (u0.330), 5000 STADIA h6.6% (u0.545),
  SYENE h8.1% (u0.755), 252,000 STADIA w38.7%/h4.3% finale (u0.960, long
  board rule: ≥35% width + ≥4% height). `MIN_SIGN_H` 7.5%→6.0% (115 px
  board at 1920) because wide-city FOV shrinks boards; width rule added.
- **cInf bands unchanged:** CU 15–16, MS 10–12, MW 6, W 0 (wides sharp so
  city + activities read; closes DOF-blur the far background).

## Reference language studied
`~/workspace/github/quiet-mill-docs/` holds no reference stills (README:
frames not redistributed; measured numbers only) — studied SKILL.md
(camera variety, continuous flow, framing) + references_STYLE_BIBLE.md
(measured camera). Applied: town→crowd→face chains in one unbroken flow
(wide city → medium activity → close face), named moves never repeated,
foreground pass-by in ~1/3 of travels, low camera heights for closes vs
crane-high wides, hero object from changing angles (obelisk low, well
top-down, globe three-quarter orbit), smootherstep glides + creeping holds,
≤2 same-size shots in a row, signs/destination fully readable at ending.

## heroX(u) — ruk-ruk ke station walk (unchanged)
Pauses: library −1.2→0.2, plaza 15.2–16.2, stadia 31.4–32.2, well
47.4–48.2, globe 63.4–63.8. Journeys tracked with fg parallax.

## Sign boxes — ENVIRONMENT, build exactly (plane facing +z)
| Sign | Centre [x,y,z] | Size w×h | Readable-beat stop |
|---|---|---|---|
| BIBLIOTHEKE | [0, 3.2, −6.5] | 3.6 × 0.9 | u=0.125 pull-back reveal |
| ALEXANDRIA | [16, 3.2, −6.5] | 3.4 × 0.85 | u=0.330 pull-back reveal |
| 7.2° | [15.85, 1.45, −3.1] | 1.5 × 0.78 | u=0.250 shadow insert |
| 5000 STADIA | [32, 2.9, −6.0] | 3.0 × 0.8 | u=0.545 pull-back reveal |
| SYENE | [48, 3.2, −6.5] | 2.0 × 0.8 | u=0.755 over-shoulder |
| 252,000 STADIA | [60.1, 1.95, −4.3] | 4.4 × 0.85 | u=0.960 finale wide |

## Set pieces camera looks at (unchanged)
Obelisk [17.6,0,−2.4] h6.2, shadow tip [16.9,0,0.9]; well [49.4,0,−0.9]
r1.15 rim0.55 water0.32; globe [65.8,2.0,−2.8] r1.75; scroll hero-held
≈[heroX+0.15,1.05,0.35]. Depth: fg z≈+3.4, hero lane z=0, mid z=−1..−3,
city/signs z=−6..−14. Wide camera dz≈12.4 sits behind fg layer — keep fg
props low (h≤0.55) so they frame the bottom edge, never cover cast faces.

## Shot list (stop = arrival framing; move = travel into next stop)
| u | f | Size | FOV | Az | Hero %h | Head %h | City x% | Sign | Shot |
|---|---|---|---|---|---|---|---|---|---|
| 0.000 | 0 | W | 63 | 4° | 11.0 | 3.5 | 0.1–96.8 | — | WIDE establishing: whole library city, cast at work |
| 0.045 | 80 | CU | 46 | 18° | 44.4 | 13.3 | -148.0–118.6 | — | Hero reads the Syene letter, full-body close |
| 0.085 | 150 | MS | 50 | 18° | 30.6 | 9.6 | -115.2–99.5 | — | Over-shoulder scroll insert: well with no shadow |
| 0.125 | 221 | MW | 53 | 14° | 22.6 | 7.5 | -7.2–162.8 | BIBLIOTHEKE x44.0%-92.2% y22.9%-30.0% h7.2% | Pull-back sign reveal: BIBLIOTHEKE, he decides |
| 0.165 | 292 | MS | 51 | 19° | 29.1 | 8.8 | 56.4–178.2 | — | Tracking arrival toward plaza, stalls ahead |
| 0.210 | 372 | W | 63 | 4° | 11.0 | 3.5 | 0.2–97.2 | — | WIDE establishing: obelisk plaza and bazaar whole |
| 0.250 | 443 | MS | 50 | 16° | 30.9 | 9.1 | -111.6–97.9 | 7.2° x7.0%-39.6% y29.1%-39.0% h9.8% | INSERT shadow angle: stick, shadow tip, 7.2 sign |
| 0.290 | 513 | CU | 46 | 19° | 45.2 | 14.0 | -5.1–245.0 | — | Low orbit: he measures 7.2 degrees, reaction |
| 0.330 | 584 | MW | 53 | 14° | 22.4 | 7.5 | -57.9–112.7 | ALEXANDRIA x12.5%-58.3% y22.6%-29.4% h6.7% | Pull-back sign reveal: ALEXANDRIA, he sets off |
| 0.375 | 664 | MS | 51 | 19° | 29.1 | 8.7 | 79.1–191.7 | — | Caravan tracking, palms whip past lens |
| 0.420 | 743 | CU | 46 | 20° | 44.9 | 13.9 | 94.8–502.0 | — | Low tracking beside camel train |
| 0.460 | 814 | W | 63 | 4° | 11.0 | 3.5 | 0.4–97.5 | — | WIDE establishing: caravan camp, tents, camels whole |
| 0.500 | 885 | CU | 46 | 18° | 43.8 | 13.6 | -166.4–115.0 | — | Counting paces into the scroll, close orbit |
| 0.545 | 965 | MW | 53 | 14° | 22.5 | 7.6 | -2.7–169.5 | 5000 STADIA x50.3%-91.9% y25.0%-31.6% h6.6% | Pull-back sign reveal: 5000 STADIA over road |
| 0.590 | 1044 | MS | 51 | 19° | 29.1 | 8.8 | 55.5–176.5 | — | Pass-by rocks and palms into Syene |
| 0.635 | 1124 | W | 63 | 4° | 11.0 | 3.5 | 0.4–97.5 | — | WIDE establishing: Syene town and well whole |
| 0.675 | 1195 | MS | 52 | 16° | 23.1 | 11.0 | -200.3–100.8 | — | INSERT top-down well: sun disc in the water |
| 0.715 | 1266 | CU | 46 | 18° | 44.3 | 13.9 | -143.6–102.7 | — | Low hero leaning over well, no shadow |
| 0.755 | 1336 | MS | 50 | 18° | 30.4 | 9.6 | -13.9–197.3 | SYENE x58.5%-91.7% y12.4%-20.5% h8.1% | Over-shoulder: reflection aks, SYENE sign behind |
| 0.800 | 1416 | W | 63 | 5° | 11.5 | 3.7 | 0.5–101.3 | — | WIDE farewell: Syene whole, idea complete |
| 0.840 | 1487 | MS | 51 | 19° | 29.0 | 8.7 | 118.2–489.8 | — | Thinking walk, scroll in hand, tracking |
| 0.880 | 1558 | CU | 47 | 14° | 41.4 | 14.6 | -150.0–139.4 | — | INSERT scroll hisaab: 7.2, fifty times, answer |
| 0.920 | 1628 | MW | 56 | 16° | 18.2 | 5.7 | -53.4–87.1 | — | Hero beside globe, rack hero-to-Earth |
| 0.960 | 1699 | W | 63 | 5° | 10.8 | 3.4 | 5.1–101.0 | 252,000 STADIA x2.1%-40.8% y41.3%-45.6% h4.3% | Finale WIDE: whole globe city, 252,000 STADIA sign |
| 1.000 | 1770 | W | 63 | 5° | 11.0 | 3.5 | 4.9–101.8 | — | Hold wide, creeping push on globe and hero |

Gate result 2026-12-12: `assertCameraStops()` PASS (stops + city + signs +
azimuth + full-film sweep), `tsc --noEmit` PASS. No frame render / push done
(per task). Captions: face above y=0.70 at every stop and swept frame.
