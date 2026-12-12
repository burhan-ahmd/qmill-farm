# Eratosthenes — Lighting / DOF / Ink / Paint (Agent 5/6)

Files: `lights.ts`, `paint.ts` (this doc). Nothing else touched. No push, no render.
`tsc --strict` on both files: **OK** (three 0.176 types, skipLibCheck).

## API (integration contract)

```ts
import { makeLights, gradeAt, contactShadow } from "./lights";
import { paintedMaterial, PALETTE, limestoneTex, marbleTex, sandTex, nileTex,
         papyrusTex, mosaicTex, terracottaTex, plasterTex, canvasTexture, rng } from "./paint";

const lights = makeLights();
scene.add(lights.group);
scene.fog = lights.fog;          // mutated in place by update()
lights.update(u);                // per frame, u = clamp01(frame/TOTAL), pure function of u
gradeAt(u);                      // bridge GradeParams shape {ky, sat, tintS/M/H, vig} + amount
                                 // (+ saturation/vignette aliases) — feed GradeEffect directly
```

Renderer: `shadowMap.enabled = true`, `PCFSoftShadowMap`, `toneMapping = NoToneMapping`
(post chain owns it). Post order unchanged house law: **ink → lens DOF (pre+main) → bloom
(thr 1.0, int .5, radius .6) → NEUTRAL → grade, MSAA 4**, captions outside/above.
Sky/fog/cloud colours are on-screen targets pre-inverted through Neutral (`untone()` in
lights.ts), so what is written here is what lands on screen.

`makeLights().group` contains: sun DirectionalLight (only shadow caster, 2048 map, ±30 m
ortho box that **travels with the hero** along station row x=0→64), hemisphere + faint cool
fill (for any unpatched Lambert other agents use), sky dome shader (gradient + HDR sun disc
for bloom + hash stars at finale), 15 seeded two-tone cloud clusters. `update(u)` also writes
the shared two-tone uniforms every `paintedMaterial` reads, and recolours all live
`contactShadow()` blobs. Deterministic: no Math.random, no accumulated state.

## Stations (u centres match camera agent's shot table; blend ±0.035 smoothstep)

| station | u | sun az/el | mood |
|---|---|---|---|
| library | 0.07 | 58° / 34° | morning rake through columns, azure sky |
| plaza | 0.26 | 42° / 64° | hard noon, deepest azure `#1f66c4` top |
| desert | 0.47 | −18° / 13° | golden backlit, peach horizon, violet shade |
| syene | 0.70 | 8° / **82°** | white noon — near-overhead sun, well shadow vanishes (the beat IS the light) |
| finale | 0.92 | −6° / 4° | indigo dusk, ember horizon, stars fade in |

az: degrees around Y from −Z (+90 = sun toward +X), world space (update gets no camera).

## Why Cheval was pale, and the fix (saturation hisaab)

Cheval QA: saturation 0.347–0.427 vs ref 0.520, weak DOF, orange cast. Root causes found in
its own files: muted albedos (stone "−35% saturation"), near-white sky horizon `#b8d0ec`
over a large frame area, extreme shade/lift chromaticity (shade B/R 2.2, lift B/R 4.0 →
deep-blue shadows), golden lit B/R 0.68 → orange crush, grade mid-sat only ~1.05.

Fix, in order of leverage:
1. **Saturation in albedo + sky** (`PALETTE` in paint.ts): azure `#3583d6`, golden sand
   `#dda94e`, teal Nile `#159aa8`, terracotta `#c45a34`, lapis `#2c5cb4`, palm `#3a9e52`,
   warm limestone `#e2cf9f` (never grey-beige). Marble `#f4ecd9` stays pale but must stay
   ≤ ~10% of frame area — env agent: accents (teal/lapis/terracotta/gold/green) ≥ 25% of
   any wide, or the median sinks again no matter what the grade does.
2. **Chromatically flat multipliers**: lit B/R 0.88–0.92 by day (desert 0.79, the one warm
   station), shade B/R ≈ 1.3, lift small/near-neutral. No orange cast, no blue-shadow blowout.
3. **Grade only nudges**: mid sat 1.04 (Syene) – 1.12 (finale), shadow sat ≈ 1.0 (raising it
   re-saturates the cool shade side — Cheval round-4 lesson), tints near-zero. Forward sim
   showed grade sat 1.2+ clips accent hues to neon; saturation must not come from the grade.

Forward simulation (albedo → linear → two-tone lit/shade 72/28 → Neutral → grade; realistic
frame mix: sky 16%, limestone 20%, marble 10%, sand 14%, accents 30%, wood/bronze 10%):

| station | sim mean sat | after ~18% ink/white/caption dilution |
|---|---|---|
| library | 0.605 | ≈ 0.50 |
| plaza | 0.602 | ≈ 0.49 |
| desert | 0.604 | ≈ 0.50 |
| syene | 0.576 | ≈ 0.47 (white noon, intended brightest/flattest) |
| finale | 0.616 | ≈ 0.51 |

Predicted on-screen median ≈ **0.49–0.52** (ref 0.520), vs Cheval 0.347–0.427. Caveat: this
is a composition-weighted estimate, not a render measurement — first test clip must be
measured with short_qa and the two knobs are (a) accent area share, (b) grade mid-sat ±0.04.
Do NOT fix a pale test by raising grade sat past ~1.16; add accent area instead.

## DOF recommendation (inside camera agent's asserted bands)

Camera bands: CU cInf 15–16, MS 10–12, med-wide 6, true wide 0 (px @1080, maxCoC 24,
nearScale 1.2). Cheval's DOF read weak because cInf sat low in band AND backgrounds were
close. Here bg is far by design (signs z≈−6.5, set z≈−14; CU/MS focus ≈4 m, bg ≈10.5 m ⇒
CoC ≈ 0.62·cInf). Recommendation: **run the TOP of each band — CU 16, MS 12, med-wide 6,
wide 0** ⇒ bg blur ≈ 10 px (CU) / 7.5 px (MS) at 1080w: clearly visible separation, hero and
inserts sharp. Foreground pass-bys (z≈+3, depth ≈1.5 m vs focus 4 m) hit
cInf·|1−4/1.5|·1.2 ≈ 2.0·cInf, clamped at maxCoC 24 — strong fg blur, as wanted.
Focus on hero eyes/insert per camera agent's rack; never focus the background sign.
If a CU still reads sharp in test stills, the lever is focus distance (closer focus ⇒ more
bg CoC), not breaking the cInf band.

## Ink notes (for integration; ink pass itself is house bridge code)

World ink ~3 px @1080, near-black; characters on NOINK layer with own plum `#241726` hulls
(per INTEGRATION.md). Sky dome/clouds/blobs are unlit/transparent — `noInkFallback` on the
lights group is correct; the dome must never take ink (no horizon line). Painted textures
bake dark seams in (limestone/mosaic/terracotta) so ink + texture seams agree instead of
doubling.

## paintedMaterial

Two-tone warm-lit/cool-shade Lambert patch (real shadow-map visibility captured in three's
light loop; falls back to plain Lambert if the three chunk ever changes). Same material for
characters and world so nobody floats unlit. Options: `map`, `sat`, `liftK` (0.5 dark props,
1.4 pale marble), `emissive` (finale lamps: emissiveIntensity > 1 to pass bloom thr 1.0).
Textures are seeded/cached canvas paintings: limestone, marble, sand, Nile, papyrus, mosaic,
terracotta, plaster — all with blotch/seam work so no surface is a blank slab > 8% of frame.

## Open items for coordinator

- Station x assumed 0/16/32/48/64 from CAMERA.md ("stations x=0→64"); if env spacing
  differs, one-line fix in lights.ts `cx` reduce.
- Finale practicals (lamps/braziers) are env/cast's to place; make them emissive > 1.
- Measure saturation + DOF on first test clip before full render (see hisaab caveat).
