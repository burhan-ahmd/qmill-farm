# Cheval cast (Agent 2 — characters)

16 characters in `characters.ts`. Design rule from Ustad Ji: **no two characters may look
alike** — every figure differs in silhouette proportions (`scaleX`/`scaleY`), head seed,
skin tone, hair/beard shape, hat, outfit palette AND a stack of accessory overlays drawn
on the card canvas after the bridge body. The only deliberate similarities are the same
person at different ages (Cheval ×3, Alice ×2 — shared seed + signature item).

## Uniqueness table

| id | who | qad/build (scaleX×scaleY) | chehra/baal | kapray (rang) | pehchan (signature) |
|---|---|---|---|---|---|
| `chevalYoung` | Cheval, 43 | lean 0.96×1.00 | full dark beard, peaked cap | navy uniform, brass buttons, red neckerchief | leather mail satchel, letters peeking out, watch chain |
| `chevalMid` | Cheval, building years | 0.98×0.98, stoop 3° | same beard, grey-streaked | faded blue-grey uniform + canvas apron | same satchel (now stones), apron pocket trowel, patches |
| `chevalOld` | Cheval, 80s | shortest man 0.92×0.90, stoop 11° | long white beard to chest, wrinkles | brown-grey coat, burgundy scarf | crook cane, white beard, deep stoop |
| `claire` | wife | 1.02×0.94 | low bun + gold pin, long side hair | plum bell dress, cream apron | apron pocket, house keys at waist, brooch |
| `aliceChild` | daughter ~8 | kid build 0.94×0.92 | twin pigtail braids, freckles | coral dress | yellow bows, smallest figure |
| `aliceTeen` | daughter 15 | slim 0.86×0.84 | one long braid over shoulder | cornflower-blue dress | red ribbon on braid, brooch |
| `baker` | M. Fabre, baker | **widest** stout 1.14×0.94 | handlebar moustache | all white + red neckerchief | puffed toque, flour-dusted apron/cheek |
| `villageWoman` | Mme Roux | **tallest woman, pencil-thin** 0.80×1.10 | straw bonnet, rust ribbon bow | green dress, rust patterned shawl | shawl fringe triangle, market basket of bread |
| `farmerOld` | Père Besson | 0.94×0.92, stoop 9° | short white stubble beard, wrinkles | ochre patched jacket, flat cap | patch squares, knobbly cane, tan weathered skin |
| `boy` | Petit Luc ~10 | kid build 0.96×0.98 | freckles, red cap **backwards** | orange top, blue shorts, bare knees | school satchel, backwards cap peak |
| `mayor` | the Mayor | **tallest man** 0.84×1.12 | thin moustache, gold round glasses | near-black suit, top hat, shirt+tie | blue-white-red sash + rosette, medal, refusal scroll in hand |
| `priest` | Curé Martin | 0.92×1.06 | **bald** dome + grey fringe, square glasses | black cassock, white clerical collar | gold cross on chain, bald shine |
| `teacher` | Mlle Perrin | upright 0.90×1.04 | tight high bun, pencil through it, pince-nez on cord | teal dress, deep-brown skin | burgundy book at chest |
| `visitorCamera` | tourist today | 1.04×1.00 | big afro | mustard puffer (quilt lines), jeans cuffs | camera on chest strap, coral backpack |
| `visitorPhone` | teen tourist | slim 0.88×1.02 | white cap forwards | teal hoodie (pocket+drawstrings), black joggers | phone held high (palace on screen), red headphones |
| `visitorGirl` | young tourist | 0.90×0.96 | high ponytail | pink jacket, lavender skirt | tote bag printed with the palace |

Groups exported: `CAST_ORDER` (all 16), `NEIGHBOURS` (baker…teacher), `VISITORS` (3 modern).

## API for the coordinator (scene.tsx)

```ts
import { CAST, CAST_ORDER, NEIGHBOURS, VISITORS, makeChar, poseChar, specFor, drawChar }
  from "./characters";
import type { CharId, CharSpec, PropKind } from "./characters";
```

- `makeChar(): THREE.Mesh` — blank card, origin at the soles, same card scale as
  backwards (600×1000 design, `SU = 0.00216`, ≈1.30×2.16 world units before scaling).
  Position/rotate it like backwards crowd cards; call `poseChar` every frame.
- `poseChar(mesh, spec)` — deterministic in the spec; phase quantized to 24 steps,
  textures cached. Applies the character's own `scaleX/scaleY` silhouette × `spec.scale`.
- `specFor(id, overrides)` — shorthand builder.
- `drawChar(pen, spec)` — pure canvas draw (body + overlays) for stills/contact sheets.
- `CAST[id]` — full entry: `outfit, seed, scaleX, scaleY, stoop, defaultExpr,
  accessories, detail, signature, silhouette` (use `signature`/`silhouette` for shot notes).

### CharSpec (backwards-compatible shape + `id`)

Only `id` is required; everything else defaults from the cast entry.

```ts
type CharSpec = {
  id: CharId;
  outfit?: Outfit;                 // default CAST[id].outfit
  expr?: Expr;                     // default CAST[id].defaultExpr (bridge face library)
  mode?: "march" | "stand" | "stroll";   // default "stand"
  side?: boolean;                  // profile view facing screen-right
  phase?: number;                  // walk cycle 0..1
  wave?: number;                   // front view raised-arm wave
  seed?: number;                   // default CAST[id].seed (head shape)
  scale?: number;                  // multiplies silhouette scaleX/scaleY
  prop?: PropKind;                 // staged hand prop, see below
  blink?: boolean | number;        // explicit lid
  frame?: number;                  // OR pass frame -> auto blink ~every 3.2 s, offset per character
  look?: number; facing?: -1 | 0 | 1;
  tilt?: number;                   // front stoop override (default CAST[id].stoop)
  headTilt?: number; stride?: number; light?: number;
};
```

### Hand props (`prop`) for beat dressing

`"lantern"` (glowing, night building) · `"trowel"` (cement dollop) · `"magazine"`
(open, temple + swan pictures) · `"basket"` (stones) · `"stone"` (the strange swirled
stone) · `"letters"` · `"bread"` · `"book"` · `"phone"` · `"camera"` · `"scroll"` ·
`"flower"` · `"none"`. Drawn at the right hand, front and side.

## Example integration

```ts
const cheval = makeChar(); cheval.position.set(x, 0, z); root.add(cheval);
// mail route, side march with the stone in hand:
poseChar(cheval, { id: "chevalYoung", side: true, mode: "march", phase: t * 2, prop: "stone", frame });
// lantern night, front:
poseChar(cheval, specFor("chevalMid", { expr: "stern", prop: "lantern", frame }));
// neighbours at the fence (each already unique; just place + stagger phase/expr):
const crowd = NEIGHBOURS.map((id, i) => {
  const m = makeChar(); m.position.set(-6 + i * 2, 0, 3); root.add(m);
  return { m, id };
});
crowd.forEach(({ m, id }, i) =>
  poseChar(m, { id, expr: i % 2 ? "shock" : "stern", phase: i * 0.37, frame }));
// mayor refuses (scroll is his signature accessory, no prop needed):
poseChar(mayor, { id: "mayor", expr: "stern", frame });
// today:
VISITORS.forEach((id, i) => poseChar(visitorMeshes[i], { id, expr: "grin", wave: Math.sin(t * 6 + i), frame }));
```

## Staging notes / caveats

- **Aging continuity:** swap `chevalYoung → chevalMid → chevalOld` (and
  `aliceChild → aliceTeen`) at beat boundaries; same seed/satchel/braid keeps identity.
- **Stoop:** front view uses body tilt; side view, `chevalOld`/`farmerOld` standing
  automatically use the bridge "push" lean into the cane. Marching elders walk upright-ish
  (bridge march lean) — prefer `stand`/`stroll` front or stand side for the tomb beat.
- **Cane/scroll/phone-up** are anchored to a standing hand position; they read best in
  `stand`/`stroll`, slightly loose in fast `march` (acceptable cartoon licence).
- **Dresses in side view:** bridge `bodySide` has no dress, so a side skirt panel is
  overlaid automatically for dress outfits.
- **Blink:** pass `frame` and forget it; pass `blink` only to force a held lid on a beat.
- Verified: own-file `tsc --strict` clean; front+side contact sheet eyeballed
  (all 16 recognisable, overlays aligned). Full-project `tsc` currently fails only in
  another agent's in-progress `environment.ts`, not in this file.

## Visual fix 2026-12-11 (characters too small/flat)
- Card scale `SU 0.00216 -> 0.0027`: adult body sole->crown **~2.10 world units**
  (was ~1.68), card 2.70 tall, feet-at-origin and API unchanged. Every `scaleX` +0.08.
- Overlay ink thickened ~1.55x; garment layer (wide torso/skirt panel, per-character
  pattern, thick sleeves/legs, big boots/hands); big-face expression layer (sclera
  eyes, unique nose/brow/ears/cheeks/iris per character — Cheval x3 and Alice x2 share
  nose/brow/iris), glasses enlarged and drawn over the face; signature/staged props
  scaled 1.28-1.45x; texture 720x1200. Deterministic, no render-time randomness.
