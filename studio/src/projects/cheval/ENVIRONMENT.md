# Cheval — ENVIRONMENT (Agent 3)

`environment.ts` exports `buildEnvironment(): { root: THREE.Group, dyn: EnvDyn }`,
plus `SET_X`, `PALACE_REVEAL`, `ENVIRONMENT_INVENTORY`, types `EnvDyn / LanternRef / BirdRef`.
One continuous storybook set, camera travels **+x** along the cobble lane (**z = 0**,
buildings z ≈ −9, foreground parallax z ≈ +4…+6.5, hills/clouds z ≈ −27…−58).
Deterministic (seeded rng only), nothing animates itself — coordinator drives `dyn`.
Signs use `fitText` from `./framing`; sign faces are unlit (readable at night beats).

## Template look (2026-12-11 redirect — bridge files copied into this folder)
- `paint.ts` / `lights.ts` / `shade.ts` / `props.ts`: verbatim copies. `build.ts`: verbatim
  except `D0 = 0` (Cheval ground plane; bridge bank height was 6). `world.ts`: adapted —
  bridge `world.ts` is bridge-story posing (cast/story/ink) and cannot copy verbatim; the
  look machinery (5-stop sky shader, `untone`, preset rig, NOINK) is ported 1:1.
- **Two-tone everywhere**: every world material (env factories, instanced, kit props,
  clock/rose, river) goes through `shade.twoTone` — warm lit / cool shade from
  `lights.ts` presets. Only emissive lantern bulbs, sign faces, glow/ghost stay plain.
- **HD painted textures**: `grassHD/cobbleHD/facadeHD/roofHD/stoneHD/planksHD/waterNear`.
- **Template builders**: second house row (z≈−20) is `build.house` merged via `Batch`
  (facadeHD + plinth/cornice/sills/door-hood relief); kit props from `props.ts`.
- **Sky**: `world.makeSkyDome()` in root (NOINK, renderOrder −1) — scene.background is
  now behind the dome. **scene.tsx must call `dyn.setLightPreset(presetForU(u))`**
  (from `./world`) on beat change and assign its returned fog to `scene.fog`, else the
  sky/shade stay on the default `day` preset through the lamp-night and golden beats.
  Windows: golden <0.14, day <0.29, golden <0.37, day <0.505, **lamp** <0.62 (lantern
  night), golden <0.70 (Alice dawn), day <0.826, golden <0.92 (tomb dusk), day <0.965,
  golden to end. Sun position/intensity animation in scene.tsx is untouched (preset
  sets colour/shadow bias + two-tone uniforms; scene overwrites intensity per frame —
  if that fights the preset, drop the intensity line and let the preset own it).
- **Foreground trap removed**: overhanging fg branches deleted (z+5.4 sat on the lens);
  fg is low (<0.55 m) broken fences with sightline gaps, flower drifts, grass tufts,
  stone piles. Trees/lamps all behind the lane (z<0).
- **Physical truth**: `dyn.signs[]` collects every sign board;
  `assertSignsReadable(shot, camera, dyn.signs)` (environment.ts) runs
  `checkReadable`/`assertScene` from framing.ts. Fix geometry, never shrink text.
- Clouds/sun disc/halo + contact shadows are on the NOINK layer (3). **201 unique named element types**
(`ENVIRONMENT_INVENTORY.length`, listed in code), 5,270 meshes of which the repeated
dressing is instanced (3,257 instances: fences, flowers, grass, lavender, wheat, reeds,
shell studs, balusters, iron cemetery fence…), ≈1.14M triangles incl. instances,
2,118 shadow casters (tiny dressing auto-excluded from the shadow pass).
Hidden groups (palace stages pre-reveal, ghost, monument, tomb) are not drawn.
Materials + geometries are cached/shared. Build time ≈0.9 s (node stub test).

## Set map (x centres; also `SET_X`)

| x | zone | beats |
|---|---|---|
| −62…−50 | village west: HAUTERIVES sign, **hero stone on lane x=−52**, Café de la Place (tables/chairs/parasol/menu), market stall | 0.00 hook, 0.07 dream |
| −47 | Boulangerie (bread window, wheat sheaves, flour sacks) | |
| −44.8 | village well, finger signpost, chickens, cat on wall | |
| −42…−35 | unique houses row, **La Poste** (yellow post box, bicycle, mail sacks, "32 KM DE TOURNÉE") | 0.37 mail route |
| −30.5 | **church**: spire+cross, bell, clock (moving hands), rose window, stained lancets, buttresses | |
| −26…−14 | fields: sunflower rows, lavender rows, wheat + haystacks, scarecrow + crow | seasons |
| −13…+2 | **riverbank**: river, arched bridge (x=−6), willows, reeds/cattails, ducks, canoe, **14 unique strange sculpted stones** along z≈−5 | 0.14 pocket, 0.21 riverbank |
| +2…+16 | **Cheval's cottage + vegetable garden** (cabbages/lettuces/carrots/pumpkins/tomatoes/beans, tools, wheelbarrows, baskets/sacks/stone piles, mortar tub, ladder, kennel+dog, log store) | 0.29 first wall, 0.46 neighbours |
| **+18…+34** | **PALACE** (centre x=26, z=−8.5, facade front z≈−5, forecourt to z≈0) — grows in 5 stages, below | 0.29→0.71 |
| +36…+47 | houses, **Mairie** (portico, tricolores, notice board) | 0.79 burial refused |
| +47…+61 | **cemetery** (iron fence/gates, 14 varied tombstones, cypresses, old oak) + **Cheval's tomb** (hidden, x≈54.5, z≈−8.4) | 0.86 tomb |
| palace front | **monument dressing** (hidden): rope barrier, plaque, benches, ticket kiosk, planters, tricolore at z≈−0.55 | 0.92 today, 0.97 final wide |

Whole way: plane trees (pollarded), lamp posts, picket/rail fences, hedges, rose bushes,
washing lines, finger signposts; foreground fences/flower drifts/poppies/grass tufts/
stone piles for parallax (no fg branches — lens trap, see template notes); background hills, patchwork fields,
distant hamlet, windmill, clouds, sun disc, birds.

## Palace growth (`dyn.palaceStages[0..4]`, cumulative, origin at palace ground)

All stages start `visible=false`. Reveal per `PALACE_REVEAL` (exported):
`visible = u >= from`, grow `scale.y` 0.15→1 across `[from, full]` (origin at ground,
so each stage rises out of the earth). Once revealed a stage **stays**.

| stage | u from→full | what appears |
|---|---|---|
| 0 | 0.29 → 0.345 | foundation platform, footprint outline stones, string lines + stakes, first pebble wall + niche + carved face, stone piles/baskets/sacks, mortar tub, "1879 PREMIÈRE PIERRE" sign |
| 1 | 0.37 → 0.46 | outer walls: pebble/shell/fossil skin, 7-arch gallery + grand entrance, columns, 7 carved-face medallions, cornice, side walls, 240 instanced 3D shell studs, grape vines, facade lanterns |
| 2 | 0.505 → 0.56 | **three giants** on the terrace (Vercingetorix: winged helmet/shield/sword; Caesar: laurel/scroll/sash; Archimedes: white beard/armillary sphere) + name plaques, grand staircase with balustrade, **two guardian swans**, "LES CYGNES" |
| 3 | 0.56 → 0.63 | Hindu temple (tiered shikhara), mosque dome + crescent, minaret with balcony, Swiss chalet, stone palms, **elephant / stag / pelican / flamingo / octopus / stone bear**, "TEMPLES DU MONDE" |
| 4 | 0.63 → 0.71 | full palace: upper gallery, skyline pinnacles, corner turrets with onion domes, winged cherubs, grotto + stalactites, tiered fountain, forecourt swans, "PALAIS IDÉAL / 1879—1912", weathervane, **inscription wall** |

`dyn.inscription` (inside stage 4): keep `visible=false` until **u≈0.705**, then reveal
for the numbers beat ("10,000 DAYS / 93,000 HOURS", flanked by carved faces + columns).

## dyn API (exact)

```ts
dyn.palaceStages: THREE.Group[5]   // cumulative, start hidden, scale.y grows upward
dyn.palace: THREE.Group            // palace root at (26, 0, -8.5)
dyn.inscription: THREE.Group       // inside stage 4; hide until u≈0.705
dyn.dreamGhost: THREE.Group        // translucent dream palace above lane x=-45.5,y=6.4; hidden; fade/scale at u≈0.07 (materials are MeshBasicMaterial transparent, traverse to set opacity)
dyn.monument: THREE.Group         // rope barrier/plaque/kiosk/benches at palace front; hidden; show u>=0.92
dyn.tomb: THREE.Group              // Cheval's tomb in cemetery; hidden; reveal u≈0.86 (grow scale.y like palace)
dyn.lanterns: LanternRef[25]       // {group, glow, glowMat, bulbMat, x, z} — night: glowMat.opacity≈0.35 + glow.scale pulse, bulbMat.emissiveIntensity≈1.2; day: 0 / 0.12
dyn.clouds: THREE.Group[15]        // drift x slowly (wrap or sin offset; do not accumulate per chunk — derive from t)
dyn.sunDisc: THREE.Mesh            // reposition/tint with sky mood (backwards pattern)
dyn.sun: THREE.DirectionalLight    // shadow camera ±24, follows subject
dyn.hemi: THREE.HemisphereLight
dyn.waterTex: THREE.Texture       // river flow: offset.x = (t*0.03)%1 (pure function of t!)
dyn.river: THREE.Mesh
dyn.fountainJet: THREE.Mesh        // pulse scale.y / opacity (stage 4)
dyn.fountainWater: THREE.Mesh
dyn.clockHour / dyn.clockMinute: THREE.Group  // rotation.z = -angle (church clock)
dyn.weathervane: THREE.Group       // rotation.y slow spin (stage 4)
dyn.flags: THREE.Group[3]          // tricolores: rotation.y/z flutter
dyn.birds: BirdRef[7]              // {group, wingL, wingR, phase}: wingL.rotation.z = sin(t*9+phase)*0.55, wingR mirrored; drift group
dyn.heroStone: THREE.Group         // the tripping stone, lane x=-52, z=0.9
dyn.heroStoneRing: THREE.Mesh      // highlight ring; material transparent, opacity 0 default — pulse at hook / final callback
dyn.crowns: THREE.Mesh[13]         // plane-tree crowns, OWN materials — tint color for seasons passing (green→amber→bare tint)
dyn.sunflowerHeads: THREE.Group[31]// sway rotation.z = sin(t*1.3+i)*0.06
dyn.meshCount / dyn.instancedCount // 5270 / 3257 at build
```

Notes for coordinator:
- Lantern beat (u≈0.54): palace facade/hand lanterns are in `dyn.lanterns` with x/z —
  filter `x > 16` for palace/garden lanterns, or just light all 25 at dusk.
- Seasons (u≈0.37): tint `dyn.crowns` + sky; sunflower/lavender fields sit x −26…−14.
- Alice beat (u≈0.63): palace stage 4 is rising; cemetery (x≈54) is far right if a
  cutaway is wanted, tomb still hidden then.
- Final wide (u≈0.97): palace full + monument visible + hero-stone ring pulse ties
  the callback; sun disc low right.
- Determinism: every animated value must be a pure function of frame/t (chunk stitching);
  environment itself holds no per-frame state. Build once with `useMemo`.

## Detail inventory (counted)

**201 unique element types** — full list in `ENVIRONMENT_INVENTORY` (environment.ts).
By zone: backdrop/sky 13 · village (café/bakery/post/church/houses/street) 58 ·
fields 7 · riverbank 17 · home+garden 29 · palace stages 0–1: 19 · stage 2: 8 ·
stage 3: 13 · stage 4: 13 · mairie/cemetery/monument 19 · foreground parallax 5.
Repeated instances on top: 3,257 instanced + hundreds of placed copies (houses ×14 all
different, tombstones ×14, strange stones ×14 unique, carved faces ~25 all seed-varied,
sunflowers ×31, lanterns ×25, plane trees ×13…).

## Verification

- `npx tsc --noEmit` — **clean, whole project** (framing.ts from Agent 4 already present,
  `fitText` import resolves; no other-agent errors to report at check time).
- Runtime smoke test (tsx + canvas stub): build ≈0.87 s, stages/ghost/monument/tomb
  start hidden, lanterns 25, clouds 15, birds 7, crowns 13, sunflower heads 31,
  flags 3, inventory 201, meshes 5,270, instanced 3,257, ≈1.14M tris.
- Not rendered to stills here (coordinator integration owns stills/QA gate).
