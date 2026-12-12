# Eratosthenes — ENVIRONMENT (Agent 3/6)

`environment.ts` is self-contained (imports only `three`; no dependency on other
agents' files). API:

```ts
buildEnvironment(): {
  root: THREE.Group;
  update: (frame: number, u: number) => void; // pure fn of (frame,u), chunk-safe
  meshCount: number;
  signs: THREE.Object3D[];      // every sign board, named "sign:<TEXT>"
  inventory: string[];          // "propName xN" audit of the dictionary
}
export const STATION_X = { library: 0, plaza: 16, caravan: 32, syene: 48, globe: 64 };
export const PROP_NAMES: string[]; // 41 prop types
```

One continuous painted-3D ancient set, camera travels +x, character lane z=0,
sets behind the lane (z<0), LOW recognisable foreground z≈+3.4 (h≤0.55, gaps at
every station centre — no blob in the lens lane, verified by audit: 0 tall fg
offenders). Between stations: continuous sand ground, paved road + curbs, green
Nile bank + animated river (z≈−17) with reeds and feluccas, palms, milestones,
lamp posts. Far layer: saturated gradient sky dome with sun glow, clouds, birds,
hazy hills, Pharos lighthouse (x=−10.5), pyramids (x=24/38/47).

Look (STYLE_BIBLE world sections): hand-painted canvas textures from a
deterministic seeded rng (sand, paving, stone, mudbrick, hieroglyphs, awning
stripes, papyrus script, mosaic sun, Nile water, globe continents, library
facade niches, wood), thin ink edge lines on hero geometry (217 line objects),
two-tone warm-lit/cool-shade shader patch on every world material, saturated
palette, 3 depth layers per station, mosaic/paving plaza discs so no blank slab
sits under any beat. Headless (no DOM canvas) the same painters run on a pixel
fallback (signs via a 3×5 pixel font), so the build test exercises real code.

## Stations (12+ props each, all unique)

| x | station | dressing |
|---|---|---|
| 0 | Library of Alexandria courtyard | facade wall w/ painted scroll niches, pediment + sun, colonnade (centre gap for sign), entablature, 4 scroll shelves (144 instanced scrolls), ladder, armillary, 2 reading tables, papyrus bundles, codex stacks, amphorae, braziers, banners, sphinxes, potted plants, steps |
| 16 | Obelisk + shadow-stick plaza | hieroglyph obelisk (gold pyramidion), gnomon dial (mosaic disc, shadow wedge, draw-on angle arc, hour ticks, "7.2°" sign), 3 bazaar stalls (striped awnings, fruit piles), crates, barrels, sacks, amphorae, banners, palms, plaza wall |
| 32 | Desert caravan | 3 modelled camels (hump, blanket, saddle packs, bridle/bell, animated heads), dunes, palms, distance milestones, 2 tents, campfire + pot tripod, crates/sacks/barrel/amphora, dry bushes, rocks, track dashes |
| 48 | Syene well | stone well (animated water + sun reflection spot, windlass/rope/bucket), vertical noon sun rays + sun disc overhead, temple pylon, mudbrick houses, palms, amphorae, crates, reeds, rocks, banners |
| 64 | Giant Earth globe finale | tilted globe (painted continents, equator, meridian ring, axis), Alexandria/Syene markers, draw-on arc, centre angle wedge + lines, columns, armillary, reading table, braziers, banners, sphinxes, faint stars (fade in u>0.7) |

## Camera sign/set boxes (CAMERA.md — verified in headless test)

| item | centre | size |
|---|---|---|
| LIBRARY OF ALEXANDRIA sign | [0, 3.2, −6.5] | 3.6×0.9 |
| ALEXANDRIA sign | [16, 3.2, −6.5] | 3.4×0.85 |
| 5000 STADIA sign | [32, 2.9, −6.0] | 3.0×0.8 |
| SYENE sign | [48, 3.2, −6.5] | 2.0×0.8 |
| 7.2° sign (extra) | [15.85, 1.45, −3.1] | 1.5×0.78 |
| 252,000 STADIA sign (extra) | [60.1, 1.95, −4.3] | 4.4×0.85 |
| obelisk | [17.6, 0, −2.4] | h 6.17 (bbox-verified) |
| well | [49.4, 0, −0.9] | ring r 1.15 (pad r 1.58) |
| globe sphere | [65.8, 2.0, −2.8] | r 1.75 (ring/axis extend slightly beyond) |

All signs English. Sign text is fitText-fitted inside the fixed board (largest
measured px that fits, board geometry never shrinks; unfittable text throws).
Signs sit centred on their station so they read fully in-frame or not at all.

## Prop dictionary guard

Every prop is placed via `place(name, …)` against the `PROPS` dictionary; an
unknown name throws `environment: unknown prop "<name>" — known props: …`.
Audit (headless run): 41 prop types, **0 unused**, counts in `inventory`.

## update(frame, u) — all absolute values, seek-safe

Nile texture flow, well-water shimmer + sun-spot pulse, banner flags in wind,
palm crown sway, camel head bob/look-around, flame flicker (braziers/campfire/
lighthouse), cloud drift, birds crossing, armillary rotation, globe rotation
(u-driven), shadow angle arc draw-on (u 0.14–0.27) + shadow wedge deepening,
globe arc draw-on (u 0.76–0.91), Syene sun-ray pulse (strongest mid-film),
finale stars fade-in (u 0.70–0.92).

## Headless proof (node + tsx, no DOM)

- Build: **no throw**, 1,739 meshes, ~338k triangles incl. 459 instances,
  217 ink-line objects. `tsc --strict` on the file: PASS.
- `update()` exercised at 6 (frame,u) points incl. backwards seek: no throw.
- Foreground audit: 0 tall offenders at z>2.6.
- Note: headless build ≈23 s is the pixel-fallback texture painter; in the
  browser (render) canvas painting is fast. Build once and reuse `root`;
  call `update(frame, u)` per frame.
