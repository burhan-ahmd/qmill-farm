# Cheval — CAMERA (Agent 4)

Files: `story.ts` (FPS/TOTAL/DURATION, clamp01/smooth/glide/lerp/track, `chevalX(u)`,
`camAt(u)`, `CAMS`, `SKY`, `LANDMARKS`), `flow.ts` + `framing.ts` copied from
backwards and adapted (see below).

**29 camera keys** (backwards had 16). Key spacing 0.025–0.045 of film ≈ **1.5–2.7 s
at 60 s**, inside Ustad Ji's 1.5–3.5 s move rule; `camAt` smootherstep-interpolates
every offset, so the camera is literally always moving, and no two consecutive moves
are the same type (SKILL.md camera-variety law). Sizes alternate ECU insert / close /
medium / wide — never two of the same size in a row. Foreground parallax props are
called for in ~1/3 of keys (stones, fence palings, lantern, gravestones, visitors);
environment agent/coordinator must place those fg objects near the camera path
(camera sits at `chevalX+dx, dy, dz`, looking at `chevalX+lx, ly, ~-0.6`).

## Caption safe area (bottom 25 %)
Word captions centre at ~75.5 % frame height; band y 0.70–1.00 is treated as owned.
Every key keeps Cheval's face in the upper ~65 %: on close keys `ly` is at/below
chest (1.30–1.45) so the face rides up-frame; readable props (pocket stone u=0.14,
carved numbers u=0.71) are centred above the band. Only exceptions, by design:
u=0.000 stone ECU and u=0.140 pocket insert — face out of frame, subject is the
stone/hand. `framing.ts` gained `CAPTION_BAND` + `checkCaptionClear(camera, items)`
— run it on the head + inscription/pocket props on stills. Head size: dz ≥ 3.1 and
close fov 33–38 keep head ≤ ~30 % frame height (framing `MAX_HEAD_HEIGHT`).

## Camera moments (u = arrival pose; move happens travelling into it)
| u | Shot / move | Why it's the best moment for the beat |
|---|---|---|
| 0.000 | Ground-level ECU insert, stone huge fg, boot/mailbag swing in | Hook is the stone, not the man — mystery first, face withheld |
| 0.035 | Whip-orbit up stone→face | Reaction lands on "tripped"; scale jump stone→postman |
| 0.070 | Crane-up reveal, ghost palace | Dream made visible: tiny man, impossible palace |
| 0.105 | Over-shoulder push at ghost spires | We see what he sees; ridicule fear = he's alone with it |
| 0.140 | Top-down pocket insert | The decision, in one hand movement; letters at edge = postman |
| 0.175 | Rack/push pocket→wonder face | Curiosity hook: what is he planning? |
| 0.210 | Riverbank orbit wide | "Each stranger than the last" — stones to the horizon |
| 0.250 | Low dolly through stones, fg parallax | Camera discovers stones with him, rock by rock |
| 0.290 | Push-in first wall, cabbages fg | Palace starts absurdly small in a vegetable garden |
| 0.325 | Side ECU trowel/cement insert | Masonry answer to nature's sculpture, hands only |
| 0.370 | Low wheelbarrow tracking, posts whipping past | 32 km/day felt as speed + weight, wheel big in fg |
| 0.405 | Crane + orbit start, seasons turn | Time itself starts moving around the palace |
| 0.435 | High time-lapse orbit, palace taller | 33 years compressed into one circling move |
| 0.460 | Rack to neighbours over fence | Their question ("what is he building?") is the shot |
| 0.500 | Lateral fence track, palings parallax | Walls rising behind a garden fence — depth in one move |
| 0.540 | Low hero lantern night, giants tower | Night labour; lantern fg, giants dwarf their maker |
| 0.575 | Night orbit swans/temples | Magazine wonders revealed by raking lantern light |
| 0.605 | Top-down magazine→carved animal insert | Source and copy in one frame; how he learned the world |
| 0.630 | Slow dawn dolly, empty space beside him, roll 0 | Alice: stillness + void in composition = grief, no melodrama |
| 0.670 | Crane up, palace still rising at dawn | "Still, stone by stone" — camera rises with the palace |
| 0.710 | ECU carved numbers, chisel finishing | 10,000 days / 93,000 hours readable above captions |
| 0.745 | Pull-back numbers→whole facade | Numbers become 33 years of building in one reveal |
| 0.790 | Dutch two-shot, mayor high on steps | Power geometry: village above, postman below |
| 0.825 | Push-in refusal reaction, door closing | Refusal lands on the face, not the mayor |
| 0.860 | Cemetery crane, miniature palace-tomb | His answer: a palace among plain graves |
| 0.895 | Low tomb orbit, gravestones parallax, dusk | Old Cheval circling his last building |
| 0.920 | Pull-back, visitor silhouettes fg | Today: the ridiculed palace is protected, crowded |
| 0.955 | Over-shoulder visitors looking up facade | We join the visitors; gaze tilts camera up the stonework |
| 1.000 | Sunset crane reveal, full palace, tiny postman | Callback payoff held: first stone → whole Palais idéal |

## chevalX map (aligned to environment.ts `SET_X` — verified against Agent 3's file)
Hero stone x=-52 (lane) → pocket village -47.5 → riverbank -9/bridge -6 → cottage
7 / garden 8.5 (passed en route) → **palace front x≈20** (palace centre 26,
z=-8.5, facade toward lane; Cheval builds standing at the front, inscription wall
≈22.5) → mairie 42 (Cheval ~40 on the steps below) → tomb 54.5 (Cheval ~52.5) →
monument/final back at palace front 20→17.5. Pauses (flat chevalX): trip stare
0.018–0.062, pocket wonder 0.140–0.175, Alice near-still 0.630–0.670, inscription
hold 0.710–0.745, refusal 0.790–0.825, tomb 0.860–0.895. Mail-route run reverses
direction at u=0.37 (collecting stones back along the lane) so the wheelbarrow
track has real travel. Place-to-place travels are long (set is spread -62..+62),
so the dissolve windows below are REQUIRED, not optional.

## SKY mood track
Dawn 1879 peach → dream violet-pink (0.07) → morning/riverbank teal-day → golden
garden (0.46) → **lantern night indigo (0.54–0.60)** → Alice dawn grief rose-grey
(0.63–0.67) → clear day inscription → overcast refusal (0.79) → tomb dusk mauve
(0.86) → monument daylight (0.92) → sunset finale orange (1.00).

## Coordinator notes (scene.tsx integration)
- Same rig as backwards/scene.tsx: `const px = chevalX(u); const k = camAt(u);`
  `cam.position.set(px + k.dx*push, k.dy, k.dz*push); cam.fov = k.fov;`
  `cam.lookAt(px + k.lx, k.ly, -0.6); cam.rotation.z += k.roll;`
  Keep the backwards creeping `push = 1 - 0.05*smooth((u*14)%1)` — with 29 keys it
  still adds life inside each move; do not add a second push on top.
- Look target is `px+lx, ly` — lx/ly already encode subject offsets (ghost palace
  lx=+3/+4, inscription lx=+0.7, Alice lx=+0.9 for the empty-space composition).
  Do not re-centre on Cheval or the compositions break.
- **Night window u 0.54–0.60:** SKY goes indigo but sun/hemi must also drop
  (suggest sun intensity ×0.25, hemi ×0.4, lantern point-light as key) or the
  "night" will read as blue day. Alice dawn 0.63: warm sun low, low intensity.
- Place/time jumps hidden in travel (chevalX moves fast here by design — the set
  is spread out): pocket→riverbank (0.175–0.21, +36), riverbank→palace site
  (0.255–0.29, +27, passes cottage/garden), inscription→mairie (0.745–0.79, +17.5)
  and tomb→monument (0.895–0.92, -32, time jump to today). Use a 3–8 f dissolve
  or pass-behind (fence/wall/visitor) in each window per SKILL.md; alternatively
  let the camera fly the lane (foreground parallax layer z≈+4..+6 will streak
  past — that reads as the 32 km mail route, which is story-true).
- Look-at z: camAt has no lz (interface). Lane beats look at z≈-0.6 like
  backwards; palace beats (0.29–0.745, 0.92–1.00) should look deeper, z≈-3 to -5,
  or the facade (z=-8.5) will sit high/behind Cheval. Lerp look-z by u in
  scene.tsx; lx already points at palace/inscription/ghost offsets.
- Palace growth stages should sync to camera: first wall by 0.29, visibly taller
  through the seasons orbit 0.405–0.46, giants/swans by 0.54–0.605, full facade
  by inscription pull-back 0.745, complete for monument/final 0.92–1.00.
- `flow.ts` is copied/adapted (hook example rewritten for stone→face→ghost) but
  the main camera is `camAt`; only reach for `flow()` if a beat needs chained
  subjects. `framing.ts` is verbatim backwards + `CAPTION_BAND`/`checkCaptionClear`.
- TOTAL=1800 initial per COORDINATION.md; all timing is in u fractions, so
  adjusting TOTAL to the soundtrack needs no camera changes. If final duration
  differs a lot from 60 s, key spacing in seconds scales with it (29 keys over
  50–70 s = 1.0–3.2 s spacing, still in rule).
