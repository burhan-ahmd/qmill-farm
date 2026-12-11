# VISUAL AUDIT — Cheval vs quiet-mill repo look (Agent 1/6, read-only)

Date: 2026-12-11 ~21:16–21:25 PKT. Sources: quiet-mill `INSTRUCTIONS.md` + `SKILL.md`
(GitHub connector, burhan-ahmd/quiet-mill), bridge template
`studio/src/videos/bridge/` (Bridge.tsx, world.ts, toon.ts, cast.ts, cardshade.ts,
ink.ts, lensblur.ts, grade.ts, lights.ts, shade.ts, paint.ts, story.ts), cheval
`scene.tsx / characters.ts / environment.ts / story.ts / Cheval.tsx`, and the rejected
stills `studio/out/cheval/sheet3-fix.jpg` (viewed).

**Baseline note:** numbers below describe the REJECTED version (the one in
sheet3-fix.jpg). During this audit (~21:17–21:18 PKT) parallel fix agents already
landed a hero-size camera in `scene.tsx`/`story.ts` and the full post chain in
`Cheval.tsx` — rows 1–2 are therefore "verify", not "do". Everything else was still
untouched at audit time (`environment.ts`, `characters.ts` unchanged since build).

**Bridge stills:** attempted `node scripts/bridge-stills.mjs out/bridge-audit/bridge_
60,660,1450,1700 0.5 BridgeShort`. Failed twice: (1) `ENOSPC` — /tmp is 512 MB, 99%
full, bundle copies public/ (67 MB); (2) with `REMOTION_TMP` on workspace, headless
Chromium cannot create a WebGL context in this VM (`GL_VENDOR = Disabled`,
BindToCurrentSequence failed) despite `gl:"angle"`. No bridge stills exist locally;
bridge numbers below are from code + SKILL.md measured values, cheval numbers from
code + sheet3-fix.jpg. Re-render bridge stills in cloud / on a GPU machine if a
side-by-side sheet is wanted.

## The repo look in one paragraph (SKILL.md "Final look values" + "Look targets")

2D bean-head cards (600×1000 design, SU=0.00216 → 1.30×2.16 m card, ~1.91 m visible
body, ~0.48 m head, 3.5 head-heights) in a real 3D world: two-tone lit/shade world
materials (warm lit `[1.58,1.5,1.33]`, cool shade `[0.30,0.29,0.36]`, day az75/el48,
camera-relative sun frozen per shot), 5-stop gradient sky + fog = horizon colour
(25→300 m day), black world ink 5.1 px @6 m → 3.3 px @90 m (1080×1920), thin-lens DOF
cInf 10–16 px on CU/MS (~1/3 of screen time), bloom only on HDR emissives (thr 1.0),
NEUTRAL tone map + grade, MSAA 4. Camera: flows between subjects, holds creep
0.15–0.35 %/f, head ≤30 % of frame height, safe area 6 % L/R, 8 % top, 15 % bottom,
≥3 depth layers + ≥6 props in wides, no blank surface >8 % of frame, foreground
props in ~1/3 of shots at 0.3–0.5× focus distance covering 10–25 % of ONE frame
edge, never a face; a cut-off foreground prop ≤35 % of frame and must be
recognisable or gone. Props <~2 m from lens = "huge cut-off blobs"; a foreground
bush cut by the frame edge "reads as a green ball" (SKILL.md gotchas — verbatim the
Cheval failure).

## Differences table (ranked by visual impact)

| # | Bridge / repo rule (numbers) | Cheval rejected version (numbers) | Fix |
|---|---|---|---|
| 1 | **Hero size.** Bridge CU d≈2.5–3.5 m fov 34–38 → body 85–104 % frame height, head 21–26 %; MS d≈4–6 m → body ~45–65 %, head 12–16 %; only establishing wides d≈9–13 m fov 44 → body 18–26 %. Prefer MS + full-body wides; head ≤30 %. | `scene.tsx` ANCH path ignored story CAMS: camera–Cheval distance 6.2–20.4 m (median ~13 m), fov clamped `Math.max(40, k.fov)` killing authored 33–38 close lenses. Body = 12–40 % of frame height (most beats 14–23 %), head 3–10 %. In sheet3-fix Cheval is ~5–10 % tall, unreadable, often lost behind fence/trees. | Ride story CAMS offsets relative to chevalX: d 3.5–5.8 m close/MS (body 45–85 %), 6–7.5 m med-wide, true wide only dream + finale. Use authored fov (no floor). **[Landed during audit — verify in stills]** |
| 2 | **Post chain is the look.** InkPass → lens pre → lens main (DOF cInf 15–16 hook/CU, 12–14 CU, 10–12 MS, 7 park, 5 golden, 0 wides; maxCoC 24, nearScale 1.2) → bloom (thr 1.0, int 0.5, 6 levels, r 0.6) → NEUTRAL → grade; MSAA 4, antialias off. Ink #030303, 5.1→3.3 px, creases ×0.8 from 35°, depth jumps from 1 %; cards on NOINK layer. | `Cheval.tsx` (25 lines): plain ThreeCanvas, antialias true, **no ink, no DOF, no bloom, no tone map, no grade**. Result: everything deep-focus sharp, no black contour on any building/palace/tree — reads flat illustration, not "2D in 3D". Lantern glow = translucent sphere, no bloom. | Port Bridge.tsx Inner 1:1; DOF focus = Cheval, cInf 5–12 by beat; NOINK-protect cards/sky/clouds. **[Landed during audit — verify ink doesn't eat cards, DOF focus plane]** |
| 3 | **Foreground discipline.** FOREGROUND list: 3 entries in whole bridge film, each time-boxed to one shot, 0.3–0.5× focus distance, 10–25 % of one edge, never centre/face. Sight-line culler in build/world removes anything blocking a camera ray. | Permanent foreground wall the whole 134 m set: picket/rail fences at z=+4.55/+4.7 continuous x −66…+66 (0.84–1.01 m tall), 340 flower balls r 0.10–0.18 + 114 poppies + 300 grass cones at z 3.5–6.7, 7 branch groups at z 6.1 with leaf balls r 0.72–1.22, plane trees at z +4.6 every ~13 m with crown r 1.7·s (Ø ~3.4 m). With camera at z 6–19.5 these sat 1.5–7 m from lens: flower ball Ø = 14–28 % of frame height at 1.5–3 m; tree crown Ø = 49–81 % at 5.5–9 m. Sheet3-fix: giant purple/pink balls bottom-centre, white fence across lower third, green ball trees covering 30–50 % of several frames. | Delete/gap the continuous fence (keep short edge fragments in ~1/3 of beats), shrink fg flowers to r ≤0.05 or move to z ≤+2.5 (behind new camera dz 2.4–5.6… check per beat), remove z +4.6 trees + z 6.1 branches from camera lane or push to x-edges, add sight-line check vs new camera path. Foreground must be recognisable, edge-only, ≤35 % frame. |
| 4 | **Two-tone lighting.** Every world material `twoTone()` (shade.ts): albedo × mix(shade, lit, sunTerm), soft terminator, cool shade, warm lit, uSat 1.08 day; sun camera-relative az75/el48 frozen per shot; hemi 0.55; shadow map 4096 fitted per shot; fill 0.35. Light presets day/golden/interior/night/lamp with matching sky/fog/grade. | Plain `MeshLambertMaterial` everywhere (environment mat()/texMat(), characters), one world-fixed sun (intensity 2.6→2.0, position lerps only at sunset), hemi 0.95 washing everything flat, shadow 2048 over fixed 48×48 m box (~2.3 cm/texel → soft/absent contact shadows), no fill, no per-place preset (night = sun ×0.45 + hemi tweak). Faces of buildings/palace all same value → no modelling, "flat backdrop" read. | Apply twoTone() to env materials (or at minimum mat()/texMat()/instanced), drive TONE/CHAR uniforms from LIGHTS presets by beat (day/golden/night-lamp), camera-relative sun az/el per beat, hemi ≤0.55, shadow camera fitted to ~24 m around Cheval at 4096. |
| 5 | **Sky + fog depth.** 5-stop elevation gradient sky shader (day #b8d0ec horizon → #3373cc top), fog = horizon colour 25→300 m (~15 % blue haze past 60 m), HDR sun disc + halo sprites (bloom), HD painted clouds (1024×512, lit/mid/shade palette) on NOINK. | `scene.background` = one flat SKY colour; fog = same colour 36→110 m (too short: palace/buildings at 15–25 m already washing, yet no aerial perspective gradient); clouds = Lambert sphere clusters (white balls, sheet3-fix top corners); sun = Lambert ball r2.5 + halo ball at z −58. Flat sky often >25 % of frame (blank-slab rule: ≤8 %). | Port sky shader + LOOK palettes, fog near/far per preset (day 25/300, golden 50/380, night 18/210), cloudHD billboards, HDR sun sprite. Keep cheval SKY mood stops as preset selector, not as background colour. |
| 6 | **Character card shading + contact shadow.** cardshade.ts: cards lit by scene light (charTint, charShade 0.86, head/body gradient, golden inner rim), NOINK layer, tight multiply contact blob ~0.5 core under feet + sun-direction tail; real card shadows golden/interior. Cast billboards face camera (yaw), drawing res tiers by distance. | Plain Lambert card, alphaTest 0.5, DoubleSide, castShadow true, **no contact blob, no card tint/gradient, no NOINK, no billboarding** (rotation.y only 0/π when walking) — at oblique ANCH angles cards foreshorten to slivers; feet float on bright lane (sheet3-fix). Canvas fixed 480×800 (0.8× design) vs bridge tiers up to full res for CU — soft faces when camera finally gets close. | cardShade material + NOINK + contact blob per actor; yaw cards toward camera (clamp ±35°); raise canvas to 600×1000 (or distance tiers) now that d≈3.5 m. |
| 7 | **Texture resolution / blank slabs.** HD paint: grassHD/cobbleHD/stoneHD/facadeHD 2048², roofHD/planksHD 1024²; no flat surface >8 % frame, empty floor ≤25 % of wide. | Non-HD paint: grass/cobble/stone/roof/facade 512², ground plane 185×105 m with grass rep 30×17 (each tile ~6 m), lane box 168×4.7 m. Sheet3-fix: saturated flat green foreground band ~20–35 % of frame, cobble lane band ~15 % — two blank slabs + fence = bottom half of frame is stripes. | Swap to HD variants, smaller repeat (tile ~2–3 m), desaturate grass toward bridge palette, break ground band with path/rug/props/shadow; lower camera dy so ground band shrinks (row 1 helps). |
| 8 | **Depth layers that read.** ≥3 layers/shot with parallax: fg slides past, mid turns, bg barely moves; ≥2 fly-through/pass-by; hero object from changing angles; camera travels THROUGH set (flows 18–60 f, stops ≥20 f, creep 0.15–0.35 %/f, roll 4–5°). | Layers exist on paper (fg fence / lane / buildings z −9) but camera 10–20 m away + fov ≥40 + deep focus compresses them into flat stripes; ANCH interpolation = slow lateral drift, look target on scenery not Cheval, roll ×0.6 (≤2°). No rack focus (no DOF), no pass-by (fg is a wall, not objects passing). | New offset camera (row 1) + DOF (row 2) restores parallax automatically IF fg becomes sparse edge objects (row 3); keep roll as authored (~3.5°), ensure ≥2 pass-bys (lamp/tree at edge) and palace seen low/3-4/high across beats. |
| 9 | **Framing enforcement.** checkShot on first/middle/last frame of every shot + every flow stop; framing/flow self-tests in CI; fix failing shots before render. | cheval/framing.ts exists (SAFE 6/6/8/15 %, MAX_HEAD 0.30, MAX_FG_AREA 0.35, caption band) but **nothing calls checkShot/assertScene** in scene.tsx/Cheval.tsx — the tiny-hero + fence-blocked shots shipped to preview unchecked. | Wire a framing check over CAMS keys (hero bbox + fg blockers) as a script/self-test; gate stills on it. |
| 10 | **Colour / saturation gate.** check_look.py: median saturation ≥0.25 (ref median 0.520), luminance median ~0.372–0.57; fix saturation in light preset, never grade. Day sky top #5e93d9-ish, lit chroma C* p90 ~55, no crushed blacks (p5 ~0.23). | No grade + hemi wash + flat sky colours (#bfe0f2 etc. much paler than bridge day) + saturated raw Lambert greens/purples → simultaneously washed sky and garish fg balls. Never measured. | After rows 2/4/5, run check_look.py on a test clip; tune preset sat (uSat) not grade. |

## Ranked fix order (visual impact per effort)

1. Camera hero-size (row 1) — **landed during audit, verify**: body 45–85 % in
   close/MS beats, head ≤30 %, face above caption band, no fence/tree centre-frame.
2. Post chain ink+DOF+bloom+grade (row 2) — **landed during audit, verify**: ink
   3–5 px on palace/buildings/trees, none on cards; bg soft on MS/CU (cInf 10–12),
   wides near-sharp (5–6); lantern bloom at night only.
3. Foreground purge (row 3): continuous fence → sparse edge fragments; fg flower
   balls r 0.10–0.18 → ≤0.05 or out of lane; z +4.6 trees / z 6.1 branches out of
   camera path. This is the single biggest remaining "green ball / purple ball" fix.
4. Two-tone materials + LIGHTS presets + fitted shadows (row 4).
5. Sky shader + fog ranges + HD clouds (row 5).
6. Card shading, contact blobs, billboard yaw, 600×1000 canvas (row 6).
7. HD textures + ground-band break-up (row 7).
8. Framing-check gate + check_look.py measurement (rows 9–10) before cloud render.

## What was already right (don't touch)

Story/script/voice/captions (per brief). Character design system (600×1000 cards,
unique cast, accessories), palace growth stages, set density (12+ props/place),
story CAMS intent (29 keys, named moves, caption-safe look targets) — the authored
camera was fine; scene.tsx just didn't use it. Cheval framing.ts constants match
SKILL.md exactly; they only need wiring.
