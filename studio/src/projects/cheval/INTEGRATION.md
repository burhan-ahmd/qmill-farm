# Cheval integration notes (Agent 5/6, post chain — 2026-12-11 21:16 PKT fix)

## Done in Cheval.tsx (only file changed, plus this note)
Bridge post chain ported 1:1 (Bridge.tsx Inner pattern): InkPass (defaults:
5.1px@6m → 3.3px@90m, near-black) → LensBlur pre+main (maxCoC 24,
nearScale 1.2) → Bloom (emissive-only, threshold 1.0, MIP pinned to 1920) +
NEUTRAL tone mapping + grade, EffectComposer MSAA4, `antialias:false`,
`toneMappingExposure:1.0`. No grain (bridge default off). Audio, WordCaptions,
TOTAL untouched.

- DOF focus: view-axis distance to Cheval chest plane `(chevalX(u), 1.25, 0)`,
  set in `useFrame(priority 0)` (runs after ChevalWorld poses camera, before
  composer priority 1; first frame of a chunk included). cInf track by u:
  10 hook / 8 dream / 12 pocket / 9 river / 10 wall / 7 seasons / 10
  neighbours / 12 lantern night / 8 Alice / 12 inscription ECU / 6 pull-back /
  9 mayor / 8 tomb / 6 monument / 5 final. Smootherstepped, deterministic.
- Grade by SKY time of day, ±0.02u crossfades (no cuts to hide pops):
  golden 0→.13, day →.46, golden →.525, **lamp** lantern night →.62,
  golden Alice dawn →.70, day →.85, golden tomb dusk →.91, day monument
  →.965, golden sunset. Amount 1 (GRADE_STRENGTH all 1).

## Ink / character risk + mitigation (important)
`noInkFallback` alone does **not** protect Cheval's cards: `makeChar` is
MeshLambertMaterial `alphaTest:0.5`, depthWrite true, no customDepthMaterial
(bridge cast.ts sets `layers.set(NOINK)` + customDepthMaterial at build).
Unprotected, ink draws a ~5px band inside every silhouette.
Mitigation in Cheval.tsx `protectCards(scene)` every frame: noInkFallback +
alphaTest>0 → NOINK (the cards; only alpha-tested material in project) + any
MeshBasicMaterial → NOINK (sun disc, glows, ghost, ring, fountain) +
cast==receive==false & worldY>9 → NOINK (cloud puffs, sun/halo; spire/towers
receive, so safe). Cards keep shadows (shadow map tests main-camera layers,
InkPass enables NOINK there) and ink mask main-depth test stops world lines
painting over them.
**Proper fix for owning agents (then heuristics can go):** characters.ts
makeChar → `m.layers.set(NOINK)` (+ customDepthMaterial cut-out like bridge
cast.ts); environment.ts → clouds/sunDisc/sunHalo `layers.set(NOINK)`.
Side effect to accept: any future alpha-tested env card (foliage/sign) also
loses ink — usually desired for cards.

## For coordinator / camera+scene agents (actor scale/z)
- Focus plane is Cheval at **z=0**. If scene moves him in z (suggested below),
  update `hero.set(chevalX(u), 1.25, 0)` z in Cheval.tsx or he goes soft.
- Card is ~2.16 world units tall at z=0; camera anchors sit 6–19.5m away, so
  he reads tiny on wides. Suggest: Cheval z +1.5…+2.5 toward camera on
  close/mid beats (and/or card scale 1.15–1.3), supporting cast from
  z −3…−4.6 up to −1.5…−2.5 (neighbours/mayor currently behind focus plane,
  will take DOF blur + read small). Visitors z +1.4…+2.2 already good fg.
- Tone mapping changed ACES(default)→NEUTRAL + grade: colours will shift
  brighter/less desaturated vs rejected preview. Re-check stills before
  render; if highlights blow (sun 2.6 / hemi 0.95), first knob is
  toneMappingExposure or grade amount in Cheval.tsx, not scene lights.
- Perf: same stack as bridge cloud render (extra world normal render +
  full-res ink mask + 16/96-tap lens + bloom MIP + MSAA4 @1080×1920). Sane
  for 20-chunk farm; no grain.
