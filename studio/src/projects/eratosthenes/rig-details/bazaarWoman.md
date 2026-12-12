# bazaarWoman — rig detail spec

Approved design **unchanged**: seed 13, adult build, skin `#ffe2c2`, orange
jacket/shawl `#e0903a`, green dress `#2f8a5f`, orange scarf `#e0793a` with gold
band, dark bun `#2a2330`, pink flower `#f08ab0`/`#f0c040`, brown fruit basket
`#9a6a3a` with red/orange/purple/green fruit, `expr:"grin"`. Everything below
adds rig attachment + detail *inside* those shapes/palette; no silhouette,
colour or proportion change without a new sheet approval (CHARACTER_STYLE_LOCK).

Sources read: `cast.ts` (`bazaarWoman`, `make`, `Ctx`, `hands`, `topCap`,
`capDraw`), `toon.ts` (`Pen`, `headBlob`, `bodyFront`, `FrontOpts`, `hatOn`,
`faceFront`), `CHARACTER_STYLE_LOCK.md` (full human rig section).
Note: `toon.ts` was being edited live during this check; `bend/carry/reach/
fat/neckYaw/neckPitch/armSwing/stride` are now implemented in `bodyFront`,
but `cast.ts:make()` has **not** caught up — that gap is the main risk below.

## Rest geometry (design space 600×1000, fat=0, stand, facing=0)

Seed 13 ⇒ `H.a=118, H.b≈115.0, W=236, HH≈230.1, u=2.36`, `Ta≈89.1`.

| Landmark | Rest position |
|---|---|
| crown / head centre `hc` / chin | y ≈ 170 / 285 / 400 |
| neck base (head pivot in toon) | (300, chin+0.08·HH ≈ 418) |
| shoulders `sh(±1)` | (300±75.7, 427) |
| shawl blob centre / radii | (300, 427), a≈87.3, b≈69.0 |
| hang elbow / hand | (300±109.2, 538) / (300±116.3, 639) |
| hip pivot `hipY` / torsoBot | y ≈ 625 / 653 |
| dress blob | a≈115.6, top y≈354, hem y≈894 (sole−0.35·HH) |
| leg hips / ankles / soles | (300±35.4, 625) / (300±30.7, ≈966) / 975 |
| bun (pre) | centre (300, hc−0.95·H.b ≈ 175.5), r=22u≈51.9, top y≈123.6 |
| scarf cap (post) | `topCap(crown+0.30·HH≈238.8, scale 1.06)`, gold band y≈215.8, w=7u |
| flower (post) | centre (337.8, 150.9), r=9u≈21.2, gold centre r=3u |
| basket (post) | top y0=torsoBot+0.18·HH≈694.3, half-w 48u≈113.3 → bottom y≈869.0, half-w 40u≈94.4 |
| fruit (post) | 5 ellipses r≈12u×11u at y≈689.6, dx = −30,−12,+8,+26,−2 u |
| hands (post, `hands(c)`) | dots r=5.5u at (183.7/416.3, 639.1) — **beside/above basket corners, not gripping** |

## Bone map (parent → child, pivot, what rides on it)

```
root (300,975 ground)
└─ hips (300,625)            leg hips ±15u; dress hem must stay anchored here
   ├─ thigh→knee(IK)→shin→ankle→foot   ×2, pole outward, dress hides thigh
   └─ waist/spine (300,653 torsoBot)   bend squash + A=tilt+sway+bend·0.5 rot about hipY
      ├─ dress blob (chest/waist)      hem trim, fold lines (clipped to dp)
      ├─ basket anchor (waist, front)  basket body, weave, fruit pile, grips
      ├─ chest/shawl (300,427)         shawl trim, scarf tails/knot (new detail)
      │  ├─ shoulder L/R (300±75.7,427)
      │  │  └─ upper arm → elbow → forearm → wrist → hand dot
      │  │        L hand: basket side-grip (support)   R hand: wave / offer-fruit
      │  └─ neck base (300,418)
      │     └─ head (300,285)  yaw/pitch/headTilt about neck base
      │        ├─ bun (back-top, pre/head-behind layer)
      │        ├─ scarf cap + gold band (head-front layer)
      │        └─ flower (scarf surface, front-right)
      └─ (counter-rotation) basket rim stays near-level under bend
```

Draw order must stay: bun (behind head) → legs → arms-behind → dress →
shawl → arms-front → basket → fruit → grip hands over rim → head → scarf →
flower → face is inside `bodyFront`, so scarf/flower in `post` correctly sit
over the forehead; bun in `pre` correctly sits behind. Do not move bun to
post (it would cover the scarf) or flower to pre (head would swallow it).

## Detach risks — current code, ranked

1. **`cast.ts:make()` ignores every rig parameter.** It recomputes geometry
   with no bob/bend/fat/neck/carry/reach, sets `p.rot=null`, then runs
   `pre` (bun) and `post` (scarf, flower, basket, fruit, hands) in raw
   design coordinates. `bodyFront` meanwhile bobs (march ±20.1, stroll
   ±12.1), sways, squashes, shifts `cx0`, grows with fat and turns the head.
   Result: bun/scarf/flower/basket/hands float while the body moves under
   them. This is the #1 fix: `Ctx` must carry the *same* transforms
   `bodyFront` used (see snippet 1).
2. **Bend:** at `bend=30`, toon crown moves 170→≈210, chin 400→430,
   `cx0` shifts −23.6, head scales ×1.035, upper body rotates A=15° about
   hipY. Static scarf/flower/bun would sit ≈40 units above the head.
   Worse, the dress is inside that rotation: hem point (300,894) rotates to
   x≈230 — **70 units sideways from her unrotated feet**. Bend is a
   screen-plane lean + squash fake, not a forward bow. For her: cap
   `|bend| ≤ 18` for offer, sign toward the customer, and counter-anchor
   the dress hem (snippet 3) or the skirt detaches from ankles.
3. **Neck:** `neckYaw=1` shifts head centre +9u (21.2) and face a further
   +12u, foreshortens head a×0.93; `neckPitch=30` drops head centre
   +0.13·HH·sin30≈+15.0, face +19.6, adds pitch·0.45=13.5° roll about neck
   base. Static bun/scarf/flower detach by those amounts. Also
   `hat:"scarf"` has **no case in `hatOn`** (only shako/cap/hair/tophat/
   bonnet) — the scarf exists only as the cast post-cap; its only toon-side
   effect is `brim=true`, lowering brows to 17u. All scarf motion must come
   from the cast layer inheriting the head transform.
4. **Carry hands miss the basket.** Generic `carryArm` hands land at
   chin+(0.9→0.7)·HH ≈ y 607→561, x≈300±(15→8)u — i.e. **87–133 units above
   the basket top (694)** and near centre, while approved hands rest at
   (±116, 639), just outside the basket's top corners (±113, 694). Neither
   grips. She needs a basket-specific grip pose (snippet 2), not raw
   `carry`. Precedence in toon is carry > reach > wave, so "carry + offer"
   and "carry + wave" are impossible with stock params — offer/wave need
   the custom one-hand-support pose below.
5. **Wave elbow pop + short upper arm.** Wave is right-arm only, switched
   instantly (`wave!==undefined`, no blend from hang). Wave joints: elbow
   (421.6+3u·wave, 376.8), hand (442.8+12u·wave, 289.4). Upper arm length
   ≈68 vs hang ≈116 (forearm ≈90 vs ≈101) — reads as foreshortening only
   if eased in; a hard switch pops the elbow 161 units up. Blend
   hang→wave over ≥0.15s. Wave hand must clear head edge (x≈418) and
   flower (337.8,150.9): at wave=−1 hand x≈414.5 — grazes the head/scarf
   silhouette; keep wave ∈ [−0.7, 1] for her. Left arm keeps hang/swing;
   if the basket is carried, wave is forbidden (both hands on basket) —
   wave only with basket set down / on a stall, or left hand supporting.
6. **Walk + dress + basket.** Dress lift is ×0.75 (march up≈56.3, stroll
   ≈24.8 at lift=60), feet at ±13u pulled in/out ±6u·stride, knee IK pole
   outward — thighs/knees hide under the dress (legs drawn first), shins
   show below hem y≈894. But the dress blob has no hem swing, fold phase
   or slit, and the basket (post, static) covers the dress centre down to
   y≈869, leaving a 25-unit hem strip: walking reads mostly from feet +
   bob. Add hem sway/folds phase-locked to `phase` (snippet 3) and let the
   basket bob at ≈0.6× body bob with a 1–2 frame lag (weight), grips
   locked to rim. Feet must not cross the hem silhouette edge or slide:
   stance foot x is fixed in design space, so world-space foot slide is
   the scene's job — flag if she translates while `phase` runs.
7. **Fat.** `fat` grows head a×(1+0.1f), dress a×(1+0.3f) on top of the
   wider W (fat=1: dress a≈165 vs basket half-w 113 — basket sinks inside
   the dress silhouette), shawl a≈125, armW 12.3→18.4, legW 13.7→21.2,
   handR 13.0→16.2, hip/foot x widen. Cast bun/scarf/flower/basket/hands
   use unfat `u`: scarf cap (≈125 wide) ends up *inside* the fat head
   (a≈129.8), flower/bun sink, post hand dots (r=13.0) double-draw inside
   toon's fatter hand. Fix: scale all cast accessories by the same fat
   factors and skip `hands(c)` when toon already drew the hand (or draw
   grip fingers only). Recommended acting default **fat≈0.45** (fuller
   bazaar-woman volume per lock, still reads as approved sheet); fat=0
   must reproduce the approved sheet exactly.
8. **White border: does not exist yet.** No halo in `Pen`/`toon`/`cast`
   (WHITE is only eyes/teeth). Needs a silhouette pass (snippet 4):
   ≈2.5–3u (6–7 units) white outside the ink, continuous around bun,
   flower, wave hand, basket+fruit and feet. Design-space extremes are
   safe (wave hand max x≈471+13+7=491<600; reach hand 523.9+13+7≈544;
   bun top 123.6−7≈117; sole 975+foot+7≈989<1000) — clipping risk is the
   scene card crop, so card padding ≥ border+ink at every pose extreme.
   Dilation will bridge gaps <2×border (arm↔head in wave, fruit↔rim):
   acceptable if uniform, check it doesn't fill the basket handle gap or
   merge flower into bun into one blob.

## Pose parameters (her acting set)

| Pose | Params | Notes |
|---|---|---|
| Sheet / stand | `mode:"stand", fat:0 (sheet) / 0.45 (acting), expr:"grin"` | approved reference; basket at y0, hands at corners |
| Wave greet | `wave: sin(t)·0.85−0.1` eased in, `neckYaw:0.4, headTilt:−4, armSwing:0` | basket down or L-support; R elbow stays out, forearm oscillates; grin/laugh |
| Carry walk | `mode:"stroll", stride:0.8, armSwing:0` + basket-grip pose, `bend:6` | small steps (weight), basket raised ≈0.30·HH from y0, elbows bent ≈90°, bob lag on basket |
| Bend offer fruit | `bend:16 (toward customer), reach:0.8, neckPitch:14, neckYaw:0.5 toward customer, expr:"grin"` | L hand supports basket rim, R hand holds **one** fruit (taken from pile: pile shows 4 + gap), basket counter-rotates −0.7·A so rim stays level, fruit pile shifts 3u downhill |
| Look at customer | `neckYaw:±0.8, neckPitch:6, look:±0.7, facing:sign` | scarf/flower follow head; bun shifts −0.4× yaw (back of head), flower +1× yaw |
| Set down / pick up | `bend:0→18→0, carry-grip→release at bottom` | knees soften (stride 0, lift 0), basket y follows hands, no hand/basket separation mid-move |

Reach reference: `reach=1` hand (523.9, 404.4), elbow (442.9, 468.8);
`reach=−1` (across body) hand (277.7, 579.3) — use +reach for offer,
−reach only for picking fruit from the pile before offering.

## Detail additions (inside approved shapes only)

- **Scarf cap:** 3 fold strokes clipped to cap (shade `#e0793a`×0.78),
  gold band gets a dot row (r=1.2u, every 9u) clipped to band; small knot
  ellipse at flower base (same orange, ink rim) so flower reads pinned,
  not floating; two short scarf tails over the shawl from the knot side
  (chest bone, lag sway ±2° vs walk phase) — tails are the only new
  silhouette; keep ≤0.35·HH long, inside shawl width, re-approve on sheet.
- **Bun:** 2–3 hair swirl arcs (shade `#2a2330`→`#4a3a4a` stroke 1.6u)
  inside r=22u, plus a gold hair-pin dot echoing the band. Bun scales
  with head fat/yaw foreshorten, centre offset −0.4·yaw·9u.
- **Flower:** keep r=9u pink disc; add 5 petal arcs (shade pink ×0.82)
  inside the disc + keep gold centre. Petals rotate with head, never
  counter-rotate to stay upright.
- **Basket:** vertical weave strokes (every 11u, `#6a4624`, clipped to
  basket poly, following taper), thick rim band at top (6u, shade ×0.85)
  that the grip hands overlap, two side handle arcs at (±48u, y0+4u)
  where hands actually grip. Existing 4 horizontal strokes stay.
- **Fruit:** stem tick + leaf ellipse (green `#4a9a3a`) on red/orange
  fruit, small white highlight dot (r=2.2u, alpha 0.5) upper-left of each;
  offered fruit is a copy of the red one with leaf, drawn in R hand,
  pile loses that fruit. Fruit jostle: ±1.5u y, phase-offset per fruit,
  only while walking; never leave the rim ellipse.
- **Dress/shawl:** hem trim band (gold, 5u, clipped to dress blob at
  hem−0.06·HH), 3 fold strokes clipped to dress following sway, shawl
  edge trim stroke. All clipped so silhouette is untouched.
- **Hands:** grip = hand dot over rim + 2 finger arcs under rim; offer
  hand = dot under fruit, thumb arc on fruit side. No bare double dots.

## Snippets (illustrative — implement in cast/toon, not applied here)

```ts
// 1) Ctx must inherit bodyFront's transforms. Extend make()/Ctx:
export type Ctx = { /* …existing… */
  bob: number; cx0: number; A: number; hipY: number;      // upper-body rot
  headRot: number[] | null; headCx: number; hcEff: number; // neck pivot transform
  yaw: number; pitch: number; fatK: number; bendK: number;
  handL: P2; handR: P2; // actual wrist points from bodyFront arms[]
};
// pre (bun):  p.rot = c.headRot; draw bun at headCx − 0.4*yaw*9u, hcEff − 0.95*H.b*(fat/yaw scale)
// post (scarf/flower): p.rot = c.headRot; cap from hp of (headCx,hcEff,Hh), flower offset +yaw*9u
// post (basket): p.rot = [rad(c.A*0.3), cx0, hipY]  // mostly level, slight follow
// then p.rot = null. Never draw accessories in raw coords when opts ≠ stand/fat0.
```

```ts
// 2) Basket grip pose (replaces generic carry for her): hands on side handles,
// basket raised when walking. Grip points are basket-local, hands solve to them.
const grip = (side: number, liftK: number): [P2, P2, P2] => {
  const y0 = torsoBot + 0.18 * HH - liftK * 0.30 * HH;      // carry raise
  const hand: P2 = [cx0 + side * 47 * u, y0 + 6 * u];       // on the rim/handle
  const elbow: P2 = [tcx + side * (1.16 * T.a + 8 * u), chin + 0.62 * HH];
  return [sh(side), elbow, hand]; // front:true, drawn over dress, under basket rim band
};
// offer: left = grip(-1, 0.4); right = reachArm() with fruit at hand point.
```

```ts
// 3) Dress hem anchor + sway: build dp, then pull lower points back toward
// feet and add phase sway so hem swings opposite the stepping foot.
const dp = blobPts(cx0, sole - 0.35 * HH - D.b, D).map(([x, y]) => {
  const k = clamp((y - hipY) / (sole - 0.35 * HH - hipY), 0, 1); // 0 waist → 1 hem
  const swayX = Math.sin(two * phase) * 6 * u * k;               // hem lag
  return [x + swayX - (x - 300) * 0.0, y] as P2; // + counter-rot: rotate lower pts by −A*k about hip
});
```

```ts
// 4) White border: render character to offscreen, dilate alpha silhouette.
// r ≈ 2.8u. Composite white silhouette at 16 offsets (or shadowBlur trick
// with source-in), then character on top. Border must include basket/fruit/
// flower/wave hand; pad card ≥ r + ink at pose extremes.
for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2;
  g.drawImage(silhouetteWhite, Math.cos(a) * r, Math.sin(a) * r); }
g.drawImage(character, 0, 0);
```

## QA extremes (all must pass; gap = visible separation in design units)

- [ ] Sheet regression: stand/fat0/no opts = approved design pixel-close;
      fat 0.45 sheet re-approved before acting use.
- [ ] Neck: yaw ±1, pitch −30/+30, headTilt ±12, combined yaw+pitch —
      scarf cap edge gap to head <2, flower stays on cap, bun crescent
      still behind scarf, brows not swallowed by gold band.
- [ ] Bend: ±18 offer, +30 stress — scarf/flower/bun track crown, dress
      hem stays over feet (hem centre within ±18 of ankle midpoint),
      basket rim within 6° of level, fruit stays in rim, L grip unbroken.
- [ ] Wave: wave −0.7…1 eased from hang — no elbow pop (joint speed
      continuous), hand clears head/flower by ≥6, border continuous
      around hand, left hand/basket undisturbed.
- [ ] Carry walk: stroll phase 0/.25/.5/.75, stride 0.8 & 1.2 — grips
      locked to handles (hand-to-grip distance 0 every frame), basket bob
      lags body, hem sway opposite step, feet emerge under hem, no foot
      slide, fruit jostle inside rim.
- [ ] Offer: reach 0→0.8→1 with bend 16 — offered fruit in R hand whole
      move, pile shows 4 fruit + gap (no duplicate), neckPitch looks at
      fruit then customer, return path reverses cleanly.
- [ ] Fat: 0 / 0.45 / 1 — scarf still outside head silhouette, basket
      outside dress, single hand dot per hand, flower/bun not sunk.
- [ ] Border: every pose above — white ring continuous, even width,
      no card-edge clipping (bun top, wave/reach hand, soles), gaps
      (arm↔head, handle) not filled into blobs.
- [ ] Facing ±1 + camera turn: face/scarf/flower turn together, bun
      counter-shifts, back never to camera, basket stays front.
