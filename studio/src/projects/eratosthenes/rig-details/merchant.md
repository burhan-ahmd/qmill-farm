# MERCHANT — rig detail spec

Scope: `CAST.merchant` in `cast.ts` (seed 21) on the shared `bodyFront`
rig in `toon.ts`, per `CHARACTER_STYLE_LOCK.md` (FULL HUMAN RIG) and
`RIG_QA.md`. **Approved design is unchanged** — every number below is
either the existing approved geometry or detail added *inside* the
existing silhouette. Anything that would change proportions is flagged
as needing sheet re-approval.

## 1. Approved design (locked, do not redesign)

Outfit: jacket `#7a2a3f`, pants `#3b2a4a`, boots `#c9962b` (gold shoes),
moustache `#2a1d18`, skin `#f5c9a0`, `build: "stout"`, `hat: "cap2"`,
default expr `grin`. Seed 21 head: `a=118, b≈107.2`, `W=236`, `HH≈214.4`,
`u=2.36`, head rot ≈ −2°. Neutral landmarks (600×1000, fat 0, stand):

| Landmark | Value |
|---|---|
| crown / hc / chin | y ≈ 231 / 338 / 445 |
| torsoBot / hipY / soles | y ≈ 692 / 666 / 975 |
| Torso half-width `Ta` | ≈ 102 (torso ≈ 205 wide vs adult ≈ 178) |
| Hands `hL / hR` (hang) | (169, 668) / (431, 668) |
| Cap | head-blob top above `crown+0.38·HH` (y≈313), scaled 1.04, green `#2f7a55`, gold band `#f0c040` 8u wide at `crown+0.26·HH` (y≈287), red gem `#d23b3b` r=6u (≈14) dead centre on the band |
| Moustache | stout variant in `faceFront`: taper from `mx±1.5u, cy+12.5u` to `mx±19u, cy+10.5u`, width 5.5u→1.6u (tips at x≈300±45, y≈363; grin mouth y≈385) |
| Coin necklace | 11 gold coins r=7u (≈16.5) on an arc `cx+0.42W·cos a, chin+0.10HH+0.16HH·sin a`, a=20°…160° step 14°; ends (207,479)/(393,479), bottom coin (300,501) |
| Money bag | ellipse centre `hR+(−4u,+20u)` ≈ (422,716), rx=36u (≈85), ry=44u (≈104), bbox x 337–507, y 612–819, brown `#9a6a3a`; gold coin emblem r=17u (≈40) at centre+(0,+4u) |
| Loose coins | 3 gold coins r=8u (≈19) at `hR+(26,−4)u, +(34,+18)u, +(−30,−8)u` ≈ (493,659), (511,711), (360,650) |
| Hands | ink dots r=5.5u drawn last, on top of bag/coins |

Identity read (must survive every pose): green cap + gold band + red gem,
big dark moustache over grin, 11-coin gold necklace on maroon jacket,
big brown money bag with gold emblem, gold shoes, fattest silhouette in
the cast.

## 2. Current state — what is attached and what is not

`bodyFront` now implements the rig params (`bend`, `neckYaw`,
`neckPitch`, `carry`, `reach`, `fat`, `armSwing`, `stride`, two-bone
arms/legs with elbow/knee dots, head pivot at neck base). **But the
merchant's accessories are not on that rig.** In `cast.ts`, `make()`
computes a static `Ctx` (no bob, no tilt, no bend, no fat, no carry)
and the merchant `post` draws cap/gem/necklace/bag/coins/hands in those
frozen coordinates after `bodyFront`, with `p.rot = null`. Also
`hat: "cap2"` has **no case in `hatOn`** — the cap exists only in the
static post-draw. Consequences, quantified:

| Pose change | Body moves | Accessories | Detach |
|---|---|---|---|
| Walk bob (march/stroll) | torso/head ±18.6 / ±11.2 px | frozen | cap floats/sinks on head, bag leaves hand by up to ~19 px |
| Walk arm swing `hang(±sw)` | hand pulls in up to 15u (≈35 px), rises up to 17u | bag frozen at hang point | bag visibly detached from hand at swing extremes |
| `tilt`/`headTilt` ±25° | head+torso rotate about hip/neck | cap/gem/necklace frozen | cap slides off crown, gem off band centre |
| `bend 45` | chin 445→510, hc 338→423, hips shift −33 px, lean 22.5° | all frozen | cap ~85 px above the moved head; necklace off chest |
| `carry 0.65` | hands meet at ~(275/325, 610) | bag at (422,716) | bag ~110 px from both hands — carry pose impossible today |
| `reach +1` | right hand → (543, chin+4) | bag/coins frozen | counted coin never reaches the hand |
| `fat 0.4` (sheet value) | head a 118→122.7, `Ta` 102→118, hands further out | cap blob, necklace arc, bag anchor at fat-0 geometry | cap too small for head, necklace ends inside chest edge, bag inside the hand line |
| `neckYaw/neckPitch` | face slides (`headCx+yaw·9u`, features `+yaw·12u`, pitch drop `sin·0.17HH`), head foreshortens | cap/gem frozen; moustache OK (inside `faceFront`) | gem no longer over nose line; cap brim line cuts brows unevenly |

Two more integration bugs to fix in the same pass:

- **Units mismatch**: `CharacterSheet.tsx` poses use normalized values
  (merchant `bend: 0.3, neckPitch: 0.9`) but `toon.ts` takes **degrees**
  (`bend` clamp ±60, `neckPitch` clamp ±45). As-is the sheet merchant
  bends 0.3° and nods 0.9° — i.e. not at all. Convert sheet values
  (×60 / ×45) or change the sheet to degrees; §7 uses degrees.
- **`carry` overrides `reach`**: `bodyFront` checks `carryK > 0` first,
  so the sheet's `carry: 0.65, reach: 0.7` silently drops the reach.
  Counting coins needs one hand holding the bag and the other free —
  that combination does not exist yet (§5).

## 3. Bone map

Shared skeleton, merchant-specific anchors. Every accessory is a child
of exactly one bone; rotation about its own anchor; no world-space
drawing.

```
root (ground, soles y=975)
└─ hips (cx0, hipY)                ← bob, waddle shift, bend hip-shift
   ├─ waist/spine (bend squash + lean A = tilt+sway+bend·0.5)
   │  ├─ chest (tcx, chin..torsoBot, blob tp)
   │  │  ├─ necklace  → chest bone, gravity-lag on lower coins (§4)
   │  │  ├─ jacket fold lines → clipped to tp (already, but tp must be the rig tp)
   │  │  ├─ shoulderL/R (tcx ± 0.85·Ta, chin+0.12HH)
   │  │  │  └─ elbowL/R → wristL/R → handL/R (ink dot, r=handR)
   │  │  │     ├─ bag → grip hand (see below), pendulum lag from grip
   │  │  │     └─ counted coin → counting hand, between finger dots
   │  │  └─ neck (neckBase = cx0, chin+0.08HH)
   │  │     └─ head (headCx, hcEff, blob Hh; yaw/pitch/headTilt)
   │  │        ├─ cap → head bone, built from the *rig* head blob hp
   │  │        ├─ gem → cap front centre, shifts with yaw like the face
   │  │        └─ moustache/face → faceFront (already attached)
   ├─ hipL/R (cx0 ± (15+6·fat)u, hipY)
   │  └─ kneeL/R (IK, pole outward) → ankleL/R → foot (gold shoe)
   └─ ground shadow → root (never bobs/tilts with body)
```

Anchor offsets (neutral, fat 0 — scale by rig `u`, `Ta`, `HH`):

- **Cap**: same construction as today (`topCap` on head blob, cut
  `crown+0.38HH`, scale 1.04, gold band at `crown+0.26HH`) but fed the
  rig's `hp/Hh/headCx/hcEff` and drawn inside the head rotation
  (`p.rot = Ah…`), exactly where `hatOn` draws. Best fix: implement
  `cap2` inside `hatOn` with merchant colours passed via outfit, so cap
  inherits head transform for free. Gem centre =
  `(headCx + yaw·14u, crownEff + 0.26HH)`, rx scaled `(1−0.1|yaw|)`.
- **Necklace**: coin i anchor on chest:
  `(tcx + 0.42W·cos a, chin + 0.10HH + 0.16HH·sin a)` using rig
  `tcx/chin` (so it rides bob/bend/carry), plus gravity lag (§4).
  End coins tuck at the collar: keep ends at |x−tcx| ≤ 0.92·Ta so they
  never float off the jacket edge when `fat` widens the torso — i.e.
  arc x-radius = `min(0.42W, 0.92·Ta)`… at fat 0.4, `0.92·Ta ≈ 109 >
  0.42W·1.04 ≈ 103`, so today's 0.42W already satisfies it; just use
  rig W. Draw order: necklace over jacket, under chin/moustache, under
  bag strap/hands.
- **Bag**: grip point = bag top-centre `(bagCx, bagCy − 44u)`. Approved
  neutral: bag centre = `hR + (−4u, +20u)`, i.e. the hand dot sits
  inside the bag's upper third, overlapping the rim — keep that overlap
  (hand drawn over bag) in every pose; gap = bug. When carried
  two-handed: bag centre = midpoint(hands) + `(0, +26u)`, hands at the
  bag's upper sides. When held one-handed for counting: bag centre =
  gripHand + `(side·10u, +30u)` so the mouth tilts toward the counting
  hand. Bag rotates only by pendulum lag (±6° max) about the grip,
  never rigidly with forearm angle.
- **Loose coins**: reclassify — no free-floating coins. Coin A = the
  counted coin, child of counting hand (centre = hand + `(0,−9u)`,
  r=8u, finger dots over its lower edge). Coins B/C = spilling at the
  bag mouth, child of bag, centres on the rim ellipse overlapping it by
  ≥ 40% so silhouette + white border merge (§8). A brief toss beat is
  allowed only with the coin on a visible arc between hand and bag.
- **Moustache**: already correct inside `faceFront` (stout width when
  `build==="stout"`). It must keep sliding with `mx = cx+8u·yawFace`;
  far-side half shortens with |yaw| (foreshorten tip x by
  `(1−0.25|yaw|)` on the far side) so it reads as turning, not sliding.

## 4. Detail additions (inside approved silhouette only)

More detail, same design — all interior linework, no silhouette change:

- **Cap**: 3 panel seams from crown point to band (following blob
  curvature, `shade(#2f7a55,0.7)`, 1.4u), band stitch dashes above/below
  the gold band, gem in a gold setting ring (r=7.5u gold, gem r=6u on
  top) with one white facet dot offset toward light. Seams/gem are
  head-bone children; at yaw ±0.78 the far seam compresses toward gem.
- **Moustache**: 2 strand ticks per half following the taper direction
  (`shade(#2a1d18,1.6)`-ish lighter stroke 1.2u), tips curl up +2u on
  `grin`, +4u on `laugh` (cheek raise), flatten on `stern`.
- **Necklace**: thin chain arc behind coins (`#b8860b`, 2u) connecting
  coin centres, each coin gets inner ring (r=4.5u, `shade(#f0c040,0.75)`)
  + centre dot; bottom coin keeps approved r=7u, pendant read comes
  from an inner star instead of a size change. Gravity: lower 5 coins lag bend/waddle by
  `lag = clamp(bend,0,60)/60 · 10u` downward-forward and sway opposite
  tilt by `−tilt·0.6u/°`, ends fixed at collar — necklace swings as a
  chain, never detaches at ends, never sinks into belly (clamp coin y
  above belly fold line).
- **Bag**: tied-neck bunch inside top edge (3 short strokes + knot dot
  at grip), stitch arc parallel to rim (dashed, `shade(#9a6a3a,0.65)`),
  one patch rectangle lower-left with cross stitches, painted crescent
  shading like torso (`gradFill`/`shadedFill`, lit upper-left), emblem
  coin gets inner ring + 4-point star. Bag squash: on bob landing /
  carry bounce, ry ×0.96, rx ×1.03 (volume preserved), emblem follows.
- **Counted coin**: edge ticks (6 short strokes) + inner ring; glint
  dot when it reaches eye level (the "check" beat).
- **Belly/jacket**: keep the two fold lines, add one horizontal belly
  crease arc under necklace bottom coin when `bend > 15` or breathing;
  buttons already drawn by `bodyFront` — necklace must not cover the
  top button row inconsistently (coins over buttons is fine, z-order
  fixed).

## 5. Fat volume — stout already, do not double-fat

Merchant is already the fat character by build, before `fat`:
`tw 0.92` (torso ≈205 vs adult 178, +15%), `torso 1.15 / legs 1.32`
(shorter legs, lower centre), torso `egg 0.17` (belly taper vs 0.12),
stout moustache. Sheet applies `fat: 0.4` to everyone; at 0.4 merchant
`Ta 102→118`, head a→122.7, egg→0.218, legW 13.7→16.7, armW→14.7 —
still clearly the widest (adult at fat 0.4: Ta≈103). **Recommendation:
merchant `fat: 0.4`, same as cast** — fattest by build, approved
proportions preserved. `fat ≥ 0.6` (Ta≈126, +23% over approved, head
+6%) is a design change → sheet re-approval required. Volume reads via
egg belly + two-tone crescent + cheek-full head blob; in bend, belly
squash must widen (rx up as ry down), never thin out. Note `cast.ts`
`Ctx` ignores fat entirely — anchors must come from the rig (§6) or
fat 0.4 alone detaches cap/bag/necklace.

## 6. Required rig interface (snippet)

`bodyFront` must return its joints; `make()` passes them to `post`.
Until then no accessory can attach. Minimal shape:

```ts
export type RigPose = {
  u: number; W: number; HH: number; Ta: number;
  cx0: number; hipY: number; chin: number; tcx: number; torsoBot: number;
  headCx: number; hcEff: number; crownEff: number; hp: P2[]; // rig head blob
  headRot: number[] | null;          // p.rot for head bone (cap/gem)
  upperRot: number[] | null;         // p.rot for chest bone (necklace)
  handL: P2; handR: P2; elbowL: P2; elbowR: P2;
  kneeL: P2; kneeR: P2; footL: P2; footR: P2;
};
// bodyFront(p, o, opts): RigPose   (return what it already computes)
// make(): const rig = bodyFront(...); post?.(c, rig);
```

Merchant post then draws only from `rig` (neutral output pixel-equal
to today):

```ts
(c, r) => { const { p } = c, u = r.u;
  // necklace — chest bone
  p.rot = r.upperRot;
  for (let a = 20; a <= 160; a += 14) { const t = a * Math.PI / 180;
    const lag = Math.sin(t) ** 2 * c.lagY;              // gravity lag, §4
    p.ell(r.tcx + 0.42 * r.W * Math.cos(t),
          r.chin + 0.10 * r.HH + 0.16 * r.HH * Math.sin(t) + lag,
          7 * u, 7 * u, "#f0c040", 1.6 * u); }
  // bag — grip hand bone (grip = handR neutral / carry midpoint / handL counting)
  const [gx, gy] = c.grip;                              // resolved by pose, §7
  p.ell(gx - 4 * u, gy + 20 * u, 36 * u, 44 * u, "#9a6a3a", 2.8 * u);
  p.ell(gx - 4 * u, gy + 24 * u, 17 * u, 17 * u, "#f0c040", 2.2 * u);
  // cap+gem — head bone (or implement "cap2" in hatOn and delete this)
  p.rot = r.headRot;
  const cap = topCapPts(r.hp, r.crownEff + 0.38 * r.HH, 1.04, r.headCx, r.hcEff);
  capDraw(...); /* band + gem at (r.headCx + yaw*14u, r.crownEff + 0.26*r.HH) */
  p.rot = null;
}
```

Counting also needs the bag hand and counting hand independent.
Smallest rig extension: `grip?: "L" | "R" | "both"` + allow `reach`
(right arm) to compose with a left-arm hold pose instead of `carry`
overriding it. Without it, counting must be faked inside `carry`
(coin offset animated between the two carry hands) — acceptable
fallback, but the dip-into-bag / coin-to-eye read is much weaker.

## 7. Pose params (toon.ts units: bend/neckPitch in degrees)

**Count coins** (signature activity; bag in left hand, right counts —
mirrors the earlier card-rig anim; bag transfers hands, design same).
4-beat loop, `mode:"stand"`, `fat:0.4`, `expr:"grin"`:

| Beat | Params | Read |
|---|---|---|
| 1 Dip | `bend:14, neckPitch:22, neckYaw:0.25, reach:-0.55, look:0.4` | right hand into bag mouth, eyes down at coins, moustache over grin, cap gem over nose line |
| 2 Lift | `bend:6, neckPitch:4, reach:0.35` | coin rises between finger dots, necklace settles |
| 3 Check | `bend:2, neckPitch:-6, headTilt:-6, reach:0.7, expr:"grin"` | coin at eye level (hand y must reach ≈ hc, not chin — current `reach+1` hand is at `chin+0.02HH`, ~100 px too low; raise reach target or accept coin-at-chin), glint dot, nod `neckPitch` +6° pulse per coin |
| 4 Drop + laugh | `bend:8, neckPitch:14, reach:-0.3, expr:"laugh"` | coin drops to bag, belly bounce (squash), moustache tips curl |

Sheet pose corrected to degrees: `{ mode:"stand", bend:18, neckYaw:0.3,
neckPitch:24, carry:0.65, fat:0.4, facing:1, look:0.4 }` (drop the
ignored `reach`, or implement §6 grip and use beat-1 params).

**Carry bag** (two hands, walking): `mode:"stroll", carry:0.45,
armSwing:0, stride:0.6, bend:-6` (lean back against weight),
`neckPitch:8` (watch bag/steps), bag centre = hand-midpoint +26u,
elbows out past belly (carryArm elbow at `1.08Ta+9u` — verify elbow
clears fat-0.4 belly edge `Ta=118`: elbow x≈±149 ✓), steps short,
knee bend up, bag pendulum lag ±5° opposite sway, necklace bounce lag
half a beat behind bob.

**Walk waddle** (no carry, bag in right hand): `mode:"stroll",
stride:0.55, armSwing:0.5` (bag arm ideally 0.15, free arm 0.8 —
needs per-arm swing; global 0.5 is the compromise), external
`tilt: 3.2·sin(2π·phase)` for weight shift (built-in sway is only
1.0° stroll — too subtle for merchant), `headTilt: −0.6·tilt` (head
stable, cap level), hip lateral shift ±6u toward stance foot (needs
`cx0` waddle term), foot lift ≈18u (stroll L·stride), knee IK pole
outward = bow-legged waddle, feet wide (fat spacing), gold shoes
pitch toe-up→plant, bag swings from grip ±6° lagging phase by ~0.08,
necklace coins bounce with lag, belly squash on each contact
(phase 0/0.5). Right knee must stay visible — bag bbox bottom y≈819
vs knee y≈820 at hang: bag will cover right knee at some phases;
shift bag grip +6u outward in walk or accept and check QA frame.

**Bend / pick up coin**: `bend:30` normal, `45` deep, `60` test only;
`neckPitch:20`, `reach:-0.7` (hand to ground coin), knees flex
(leg IK must add knee bend as hips shift back — currently legs only
follow `cx0` shift), cap/gem/moustache ride head, necklace hangs
(gravity lag max, ends at collar), bag plumbs from grip (pendulum to
vertical, not forearm angle), belly widens under squash.

**Neck turn / react**: `neckYaw:±0.78` (≈±35° QA), torso fixed,
`look` follows yaw; cap seams compress far side, gem shifts `yaw·14u`,
moustache far half foreshortens, necklace stays chest-fixed (proves
neck independence). Laugh react: `expr:"laugh", neckPitch:-10,
bend:-8, headTilt:8`, necklace bounce, bag shake ±3°.

## 8. White border

Sheet: silhouette dilation, `BORDER_PX=5` sheet px, alpha threshold
>90 (ground shadow excluded), merchant bounds `[130,150,525,995]` +
45 margin. Risks specific to merchant:

- Loose coin at (511,711) r≈19 → x≈530 **exceeds bounds x1=525**;
  `reach+1` hand x≈543+handR, waddle bag swing and bend lean also
  exceed. Bounds must cover pose extremes: recommend
  `[120, 210, 575, 995]` for merchant sheet cell (cap top y≈227,
  reach hand right edge ≈560, border + padding inside cell).
- Separated loose coins get their own white rings = floating stickers.
  §3 reclassification (coin in fingers / on bag rim, ≥40% overlap)
  makes one continuous border around body+bag+coins.
- Border must wrap cap gem, necklace bottom coin, bag emblem side and
  gold shoes continuously; check no border pinch where bag overlaps
  thigh (concave notch) at waddle extremes.
- In video texture: same dilation baked into alpha with ≥ border-width
  padding on all sides at the *extreme* pose, not neutral.

## 9. QA extremes (merchant checklist, per RIG_QA.md)

Test poses: headTilt ±25°, neckYaw ±0.78, neckPitch −20°/+25°,
bend 30/45/60, carry 0.45 + stroll phases 0/0.25/0.5/0.75, count
beats 1–4, waddle phases 0/0.25/0.5/0.75, reach ±1, fat 0.4.

- [ ] Cap sits on crown at every head extreme: no gap at band line,
      gem centred on band over nose line, brows not cut by band
      (band y≈287 vs brow y≈298 neutral — only ~11 px clearance;
      pitch down must move both together).
- [ ] Moustache tips symmetric at yaw 0, far tip foreshortened at
      yaw ±0.78, never covering grin teeth line.
- [ ] Necklace: 11 coins, ends on jacket at collar in bend/carry/
      waddle; bottom coin never sinks into belly or floats off chest;
      lag reads as chain swing, ends never move.
- [ ] Bag grip: hand dot overlaps bag rim in hang/carry/count/waddle;
      zero gap frames; emblem upright (pendulum ≤6°), squash preserves
      volume.
- [ ] Counted coin in finger dots beats 2–3, glint at check, drop arc
      lands in bag mouth beat 4; no floating coins any frame.
- [ ] Waddle: opposite leg swing, knee bend visible both legs
      (40–70° swing-through read, contact near-straight), no foot
      slide, gold shoe pitch rolls, head/cap stable against body roll,
      right knee not permanently hidden behind bag.
- [ ] Bend 45: cap/necklace/bag all follow, knees flex, feet planted,
      belly widens not thins.
- [ ] Fat 0.4: merchant widest in cast, cap fits bigger head,
      necklace arc on wider chest, elbows clear belly in carry.
- [ ] White border continuous + unclipped at reach+1, bend 60,
      waddle extremes; bounds updated per §8.
- [ ] Neutral stand fat 0 frame matches approved design exactly
      (colours, 11 necklace coins, gem, emblem, bag bbox 337–507×612–819).
