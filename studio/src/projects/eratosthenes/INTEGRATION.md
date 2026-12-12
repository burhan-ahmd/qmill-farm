# Eratosthenes integration notes (Agent 6/6 — integration prep/QA)

Files owned here: `Eratosthenes.tsx` (composer + post chain), `scene.tsx`
(world assembly), this note. `Root.tsx` is NOT touched — coordinator
registers (exact lines below). No push, no render from this agent.

## Root.tsx registration (coordinator: paste exactly)

Import, with the other project imports:

```tsx
import { Eratosthenes, ERATOSTHENES_FRAMES } from "./projects/eratosthenes/Eratosthenes";
```

Composition, inside the `>>> PROJECT REGISTRATIONS <<<` block:

```tsx
<Composition id="Eratosthenes" component={Eratosthenes} durationInFrames={ERATOSTHENES_FRAMES} fps={30} width={1080} height={1920} />
```

Optional cloud quality-gate test comp (first 450 frames = 15 s hook,
Cheval precedent; only if coordinator wants the gate before full render):

```tsx
<Composition id="EratosthenesTest15" component={Eratosthenes} durationInFrames={450} fps={30} width={1080} height={1920} />
```

`ERATOSTHENES_FRAMES = TOTAL` from `beats.ts`. If `beats.ts` FPS is not 30,
change `fps={30}` above to match — everything else assumes 30 fps.

## API contract consumed (parallel agents — please match)

| Module | Imported here | Expected shape |
|---|---|---|
| `beats.ts` | `TOTAL` | total frames (number). `FPS/BEATS/STATIONS` not needed by integration. |
| `captions.tsx` | `WordCaptions` | React component, no props, reads frame itself (fredlorz canon). |
| `words.ts` | — | only via captions (`CARDS`, `cardAt`); table must cover frame 0..TOTAL-1 gap-free. |
| `characters3d.ts` | `buildCast()` | `{ root, hero, scribe, update(frame, u, walking) }`; hero/scribe are Object3D with origin at feet, ground y=0, and are NOT
  inside `root` — scene adds them explicitly (verified characters3d). |
| `environment.ts` | `buildEnvironment()` | `{ root, update(frame, u) }`. |
| `camera.ts` | `heroX(u)`, `camAt(u, frame)`, `assertCameraStops()` | `camAt -> { pos, look, fov, cInf, focus }`. `SHOTS` not needed by integration. |
| `lights.ts` | `makeLights()`, `gradeAt(u)` | `makeLights() -> { group, update(u) }`. |

Shape tolerance built in (so a detail cannot break integration):
- `camAt.pos/look`: `THREE.Vector3` (preferred), `[x,y,z]`, or `{x,y,z}`.
- `camAt.focus`: view-axis distance in metres (preferred), or a world
  point in any of the three shapes above (distance is then measured).
- `camAt.cInf`: CoC radius px at infinity; clamped 0..24. Repo bands:
  CU 15–16, MS 10–12, true wide 0.
- `gradeAt(u)`: a bridge `GRADES` key
  (`"day"|"golden"|"interior"|"night"|"lamp"`), a `GradeParams`, a
  crossfade `{a,b,t}` / `[a,b,t]` of keys-or-params, or a wrapper
  `{params|grade|preset|key, amount}`. Unknown shape falls back to
  `GRADES.day` instead of crashing a render chunk.
- `assertCameraStops()`: may throw, or return a non-empty error array
  (integration re-throws it). Called once at world build, before frame 1.

## Ownership rules (avoid double-driving)

- **Position**: `scene.tsx` owns `hero.position.x/z` (= `heroX(u)`, z=0)
  and `scribe.position.x/z` (= `heroX(u) - dir*1.15`, z=+0.55, trailing
  behind travel direction, offset toward camera). `cast.update` runs
  AFTER placement and owns pose/facing/expression/bob (y) — it must not
  reset hero/scribe x/z. Facing/rotation is entirely cast's.
- **Walking**: derived in scene from heroX central difference
  (±2 frames); `walking = |dx| > 0.0035` units/frame (~0.1 unit/s).
  If heroX scale differs wildly, this threshold is the one knob.
- **Camera**: `scene.tsx` poses it exactly from `camAt` — no added drift,
  so assertCameraStops framing maths matches what renders. `fov` applied
  + `updateProjectionMatrix`, `updateMatrixWorld` after lookAt (Cheval
  round-3 DOF lesson).
- **u convention**: `u = clamp01(frame / TOTAL)` everywhere in
  integration (Cheval precedent), passed identically to cast/env/lights;
  camera also receives the raw frame. Coordinator: confirm all agents
  use the same u (vs `frame/(TOTAL-1)`) — 1-frame difference at finale.
- **Sky/fog/background**: lights owns sky dome + fog; scene assigns
  `lights.fog` to `scene.fog` once (rig mutates it in place).
- **Determinism**: integration is a pure function of frame (no
  Math.random, no accumulated state). All `update()`s must be too —
  chunk machines must render identical frames (golden rule).

## NOINK / ink classification (important)

3D characters carry their own ink hulls, so the world InkPass must never
see them — otherwise it draws a second ~5 px band inside every
silhouette, creases across faces, and inks the hull shell itself.
`scene.tsx protectInk()` runs every frame (idempotent; catches objects
revealed/added late by an update):

- **Whole cast subtree -> layer NOINK.** InkPass enables NOINK on the
  main camera, so cast still renders and casts shadows, is excluded from
  the ink normal/depth render, and the ink mask's main-depth test stops
  world lines painting over characters.
- **Environment keeps world ink**, minus: `noInkFallback` (depthWrite
  false glows/haze, sprites/points/lines, customDepthMaterial cut-outs,
  alpha-tested basic cards), any `alphaTest > 0` material, any
  `MeshBasicMaterial` (unlit = sky disc/glow/card, never world geometry),
  and shadowless meshes at world y > 10 (clouds/sun/halo).
  Accepted side effect (Cheval precedent): a future alpha-tested or
  unlit env card loses ink, never visibility. If environment deliberately
  wants ink on an unlit/alpha-tested mesh, it must say so here first.
- Lights group gets `noInkFallback` only.

## Post chain (Eratosthenes.tsx, Cheval/Bridge 1:1)

InkPass (bridge defaults) -> LensBlur pre+main (`maxCoC 24`,
`nearScale 1.2`; `cInf`/`focus` from `camAt` via `scene.tsx dofAt`) ->
Bloom (emissive-only, threshold 1.0, MIP pinned to 1920) + NEUTRAL tone
mapping + GradeEffect (`gradeAt(u)`), EffectComposer MSAA 4,
`antialias:false`, `toneMappingExposure:1.0`, shadows on, camera
near 0.2 / far 900 (lights sky dome r=420; initial fov 42, overridden per frame by camAt).
Fx updates in `useFrame` priority 0 (after world poses camera, before
composer priority 1) — first chunk frame included.
Audio: `staticFile("eratosthenes/soundtrack.mp3")` — file must exist at
`studio/public/eratosthenes/soundtrack.mp3` and its duration must match
TOTAL/30 s. `WordCaptions` is a sibling AFTER the canvas (rule 8:
captions above everything, never inked/blurred/graded).

## Coordinator QA checklist before dispatch

1. All parallel modules present with the shapes above; then
   `cd studio && npx tsc --noEmit` must be clean.
2. `node scripts/check-assets.mjs` (soundtrack + caption font gated).
3. Register in Root.tsx (lines above); confirm composition id
   `Eratosthenes`, 1080x1920, fps matches beats FPS.
4. assertCameraStops passes at build (it runs on first world build).
5. Cloud smoke/test comp before full 20-chunk render (INSTRUCTIONS
   Step 9); never render locally. Wipe farm after download (Step 11.5).
