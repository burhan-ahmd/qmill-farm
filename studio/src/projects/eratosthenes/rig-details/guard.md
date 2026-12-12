# GUARD — rig detail (character-detail agent)

Project: `eratosthenes/` · Sources read: `cast.ts` (`CAST.guard`, seed 17),
`toon.ts` (`bodyFront`, `FrontOpts`, `Pen`, `headBlob`), `CHARACTER_STYLE_LOCK.md`
(full human rig + fat volume + white border locks), `RIG_QA.md` extremes.
**Approved design unchanged** — everything below is attachment, motion and
additive detail only. No colour, silhouette, prop or expression redesign.

## 1. Approved design — locked reference (do not change)

| Part | Locked value (cast.ts) |
|---|---|
| Build / seed / skin / expr | `adult`, seed `17`, skin TAN `#c99067`, `stern` (lidded eyes, brow inner +3u, frown) |
| Jacket (shoulder/chest blob) | `#d9a35a` |
| Dress/kilt blob | `#f6f1df` (this is what makes him read as kilted guard, not trousers) |
| Pants / boots | `#3b3f52` / `#6a4a2a` (pants mostly hidden under kilt; boots visible) |
| Nemes flaps (pre, behind head) | gold `#e8b83a`, 7 blue `#2f5fb0` stripes (7u stroke), trapezoid widening downward |
| Nemes cap (post) | gold `#e8b83a`, 4 blue stripes, cut at `crown + 0.36·HH`, scale 1.06 |
| Crest | 3 red `#d23b3b` triangles at dx −10/0/+10u, tips `crown − 22u` |
| Collar | gold half-ellipse rx `0.40·W`, ry `0.20·HH` + inner blue rx `0.26·W`, ry `0.12·HH`, centre `chin + 0.06·HH` |
| Waist band | blue band at `torsoBot + 0.50·HH`, width `0.05·HH`, x = cx ± `0.50·W` |
| Spear (right hand) | shaft `#8a5a34` 5u band, butt `hR+(−8u,+20u)`, top `hR+(+20u,−330u)`, steel head `#c9ccd2` triangle to `hR+(+20u,−368u)` |
| Shield (left hand) | concentric ellipses at `hL+(−12u,−10u)`: blue rx50u/ry54u, gold rx32u/ry35u, red boss r10u |
| Hands | ink dots r `5.5u` at `hR`/`hL`, redrawn last (over props) |

Measured geometry (seed 17, adult a=118): `W=236, HH≈213.7, u=2.36, ow≈11.8`,
`crown≈227, hc≈334, chin≈441, torsoBot≈676, hipY≈650, Ta≈89.1`,
`hR≈(416,663), hL≈(184,663)`, shoulders ≈(300±76, 467), elbows ≈(300±109, 569),
flap centres x=300±123, flap y 301→548, collar centre (300,454) rx≈94,
shield centre ≈(155,639) spanning x 37→273, y 512→767,
spear butt ≈(397,710), shaft top ≈(463,−116), **tip ≈(463,−205)**,
shaft ≈829 units, tilted ≈4.6° from vertical (top leaning screen-right).
Kilt hem y≈900, soles y=975 — only ≈75 units of shin/boot show at stand.

## 2. Current construction — detach risks found (fix in rig, not by redesign)

These are real in the code as read; each one is a FAIL under the style lock
("accessories bone-attached, kabhi detach nahi") once the guard actually moves.

1. **Pre/post accessories do not inherit any body transform.** In `cast.ts`
   `make()`, `p.rot = null` is set before `pre(c)` and again after
   `bodyFront(...)` before `post(c)`. So nemes flaps (pre) and cap, crest,
   collar, waist band, spear, shield, hand dots (post) are drawn in static
   design coordinates, while `bodyFront` rotates the torso/head for
   `tilt`/sway and `headTilt`. Any tilt, bend, salute or scan shears the
   cap/crest/flaps off the head and the collar/band off the chest.
2. **March bob does not reach the accessories.** `bodyFront` adds
   `bob = 0.025·tall·cos(4π·phase)` to `torsoBot` (tall≈748 → **±18.7 units,
   37 units peak-to-peak**, bigger than the 11.8u ink outline). The `Ctx`
   built in `make()` has no bob term, so cap/flaps/collar/props/hands stay
   put while head and torso bounce — visible slide every step.
3. **Hands are static, arms are not.** `c.hR/c.hL` are fixed hang positions,
   but `bodyFront` swings the arms with `hang(side, ∓sw)`: hand x shifts up
   to ∓6u·|fwd|·… and hand y rises `9u·|fwd|` (≈21 units). Spear grip,
   shield and the redrawn hand dots stay at the static point → grip gap,
   plus a second (arm-end) hand dot away from the prop = double hands
   mid-march.
4. **Shield grip reads wrong.** The left hand dot is drawn *after* the
   shield at `hL`, which lies inside the blue disc (centre offset only
   −12u,−10u), so it reads as a black dot painted on the shield face, not
   a hand gripping behind the boss/strap.
5. **No march legs at all.** Because `o.dress` is set, `bodyFront` takes the
   dress branch: two static shin stubs at x=300±12u, feet planted, phase
   ignored. Knee lift, leg swing, ankle roll and foot plant cannot happen;
   torso bobs over planted feet and the hem/leg join stretches. This is
   the single biggest gap vs. the locked walk cycle.
6. **`hat: "nemes"` is not implemented in `toon.ts`.** `hatOn`/`hatBehind`
   handle shako/cap/hair/tophat/bonnet only — the whole nemes is cast
   pre/post drawing (risk 1). Side effect to keep: `brim` evaluates true,
   so brows sit at 17u (not 20u) — preserve that brow height in the rig.
7. **New `FrontOpts` are declared but not implemented.** `bend`, `neckYaw`,
   `neckPitch`, `carry`, `reach`, `fat`, `armSwing`, `stride` exist in the
   type (toon.ts) but `bodyFront` never destructures them — passing them
   today is a silent no-op. Snippets in §6 are the implementation spec for
   the shared rig; do not claim these poses work until they land, and the
   texture-cache key must include every new option actually used.
8. **Spear tip is outside the 600×1000 card.** Tip y≈−205 (before ink and
   white border). On a plain 600×1000 canvas/texture the spear head is
   clipped off entirely. Fix by expanding bounds (§7), never by shortening
   the approved spear.
9. **No white border exists yet.** Only the plum ink ring + ground shadow.
   Border must be added as a silhouette-union pass (§7); the ground shadow
   ellipse must NOT get a border.

## 3. Bone map (design space 600×1000, soles y=975, facing viewer)

```
root (300,975 ground)
└─ hips (300,650)            bob ±18.7 march, weight-shift sway, counter-rotation
   ├─ waist (300,622)        bend pivot #1 (with hips), waist band + kilt top
   │  └─ chest (300,520)     counter-rotation vs hips, collar, shoulder blob
   │     ├─ neck (300,455)   yaw ±35°, pitch −20°/+25°, tilt ±25° — scan pivot
   │     │  └─ head (300,334)  bean blob seed 17, face, stern expr
   │     │     ├─ nemesCap    pivot crown (300,227) — cap + 4 stripes
   │     │     ├─ crest       pivot crown centre, 3 red triangles
   │     │     ├─ flapL/flapR pivot top-inner edge (≈300∓104,301),
   │     │     │                secondary sway ±3–5° lagged behind head
   │     │     └─ ears/face features (slide with neckYaw, §5.3)
   │     ├─ shoulderR (376,467) → elbowR (409,569) → wristR/handR (416,663)
   │     │     └─ spear        grip pivot = handR, shaft axis 4.6° off vertical
   │     └─ shoulderL (224,467) → elbowL (191,569) → wristL/handL (184,663)
   │           └─ shield       grip pivot behind boss (155,639), forearm strap
   ├─ hipR (335,650) → kneeR → ankleR (352,966) → toeR   (under kilt, shin emerges)
   ├─ hipL (265,650) → kneeL → ankleL (248,966) → toeL
   └─ kiltHem (300,900)        hem sway/lift lagged behind hips, front slit opens in march
```

Attachment rules per part:

- **Cap + crest**: rigid child of head bone, pivot at crown. Zero lag,
  zero slide; stripes clipped to cap shape *after* transform.
- **Flaps**: child of head bone for position, own small rotation about the
  top-inner pivot for secondary motion only (lag 60–100 ms, ±3–5°, damped).
  Flap inner edge must always overlap head blob by ≥10 units; bottom tips
  (y≈548) must stay clear of collar outer edge or overlap it cleanly —
  never a see-through gap between flap, jaw and collar in any pose.
- **Collar**: child of **chest**, not head. In neck scan/bow the chin and
  flap tips move over the collar; collar itself only follows chest/bend.
  Collar top edge must stay tucked under chin/flaps (overlap ≥8 units).
- **Waist band + kilt**: child of waist/hips. Band follows bend; hem is a
  lagged child of hips (sway opposite the step, lift on knee-raise side).
- **Spear**: child of handR/wristR, grip point on shaft at hand centre,
  shaft angle = wrist angle + locked 4.6° rest offset. Hand dot + finger
  wraps drawn over shaft. Butt rest (397,710) overlaps the kilt front
  (drawn over it) — in bend/salute it must swing clear without clipping
  through kilt or boot (§8).
- **Shield**: child of forearmL/wristL. Grip/strap behind boss; forearm
  enters shield from its right edge; NO hand dot on the shield face —
  fingers curl over the inner (right) rim only, or hand fully hidden
  behind disc with wrist visible entering. Shield plane tilts with wrist
  (±10° brace in march, more in salute tuck).
- **Boots**: child of ankle/foot bone, heel-strike → toe-off roll.

## 4. Fat volume (guard-specific)

Guard is `adult` (tw 0.80, egg 0.12), not `stout` — keep approved stand
silhouette. Fat comes from volume shading + the `fat` rig parameter, not
from redesigning proportions:

- Default `fat ≈ 0.35` for guard (broad chest under collar, filled cheeks,
  kilt belly curve). Mapping: chest/kilt blob `a` +0–14%, head `a` +0–3%
  only (nemes fit must scale with head, flap x = head edge +2u always),
  limb stroke 5.2u→6.4u, hand dot 5.5u→6.6u, collar rx scales with chest
  (not head), shoulder pivots move out with chest so arms never sink into
  the torso, spear/shield grip offsets recomputed from hand bones — never
  hard-coded constants.
- Two-tone shading must move with bend/scan: lit side stays toward light,
  shaded crescent on far side of chest, kilt, flaps and shield. Flap
  stripes get the same crescent (clip stripe strokes inside flap, shade
  overlay after stripes, ink outline last).
- Squash in bend/march contact: volume preserved — chest widens slightly
  as it lowers, head/collar never scale non-uniformly, spear/shield rigid.

## 5. Pose parameters

Angles in degrees; `phase` 0..1 per full two-step cycle. Extremes from
`RIG_QA.md`; normal acting stays inside them.

### 5.1 March (patrol / march-in-place) — knee lift + arm behaviour

Both hands are occupied, so this is **not** a free arm-swing walk:
counter-swing is carried by shoulder roll + waist counter-rotation, arms
stay locked to props. `armSwing` for guard = shoulder-roll amount only.

| Param | Guard value | Notes |
|---|---|---|
| `mode` | `"march"` | legs must leave the dress-branch stubs (§2.5) |
| `phase` | continuous, footfalls at 0 / 0.5 | sample QA at 0, .25, .5, .75 |
| `lift` | 34–42 (foot rises ≈42–52 units) | current activity uses 26 → too timid for a guard; knee must read under kilt |
| `stride` | 0.9–1.1 | foot x excursion ±(10–16) units front view |
| hip swing | ±28° | opposite phase L/R |
| knee bend | 0–10° contact, **45–65° swing-through** | knee point pushes out/down-front; shin + boot emerge below hem, hem lifts 6–12 units on swing side |
| ankle | +20° heel-strike → −25° toe-off | planted foot does not slide; boot roll visible below hem |
| bob | ±2–3% height (existing ±18.7 ok) | **must** apply to whole bone tree incl. props (§2.2) |
| lean | 5–8° forward | chest leads, head stable (neck absorbs bob) |
| waist counter-rotation | ±6–8° vs hips | spear shoulder back when right leg forward, etc. |
| spear arm | elbow 15–25° flex, wrist neutral | spear stays near-vertical, tip sway ≤±3°, grip gap = 0 |
| shield arm | elbow 35–50° flex, braced | shield bobs with chest, tilt ±5°, never swings free |
| flaps | secondary sway ±3° | lag behind bob, tips never hit collar |
| expr | `stern`, blink normal | scan glances optional (§5.3) mid-march |

Front-view knee read: thigh hidden by kilt is fine **only if** shin angle,
boot lift/roll and hem lift together sell the step. If knee bend is not
readable at phase .25/.75, add a front kilt slit that opens on the swing
side (additive detail, stand silhouette unchanged) — do not shorten kilt.

### 5.2 Bend + spear salute

Free-hand salute is impossible without dropping a prop — salute is a
**spear salute**: present spear + bow. Shield tucks, nothing detaches.

| Param | Salute (hold) | Deep-bend test |
|---|---|---|
| `bend` (waist+hip) | 18–25° | 45°, extreme 60° |
| knees | soft 10–15° | 20–30° (60° test: up to 90° allowed) |
| `neckPitch` | +15–20° (head bows with torso, eyes down) | +25° max |
| spear arm | elbow flexes 60–80°, hand rises to chest height, shaft brought to vertical (4.6°→0°), tip up, butt clear of ground/kilt | grip locked, shaft follows wrist |
| shield arm | elbow 70–90°, shield pulled in to belly, tilt 15° | shield stays on forearm, no belly clip-through |
| flaps/cap/crest | follow head exactly; flap tips swing forward with lag, no collar gap | same, overlap checks §8 |
| collar/band/kilt | follow chest/waist; hem swings back slightly | band never floats off kilt |
| timing | raise 0.35 s → hold 0.6 s → recover 0.4 s, ease in/out | — |

### 5.3 Neck scan turn (pehra — looking left/right)

| Param | Value |
|---|---|
| `neckYaw` | −1..1 → head yaw ∓35° max (sign = screen direction face turns) |
| `look` | leads yaw by ~15% (eyes move first), clamp −1..1 |
| torso follow | chest yaw 20–30% of head yaw, lagged; hips still |
| head blob | foreshorten: far side narrows, asym/face slide toward turn; near flap wider + more frontal, far flap narrower and partly behind jaw |
| cap/crest | turn with head; crest stays on head centreline (shifts with yaw, never screen-centred) |
| flaps | follow head + lag sway ±4° on direction change |
| collar | stays with chest — chin/flap sweep over it, overlap ≥8 units at ±35° |
| `neckPitch` | −10° (scan horizon) to +10°; combined yaw+pitch allowed |
| timing | turn 0.45 s, hold 0.5–0.9 s, return; stern expr throughout, blink at turn start |

Current `facing`/`look` only slides face features — scan needs the head
blob + nemes transform above, otherwise flaps stay frontal while the face
slides inside them (flat-card tell).

### 5.4 Carry — spear + shield grips (all poses)

- `carry` (two-hands-together) is **not** used for guard; each prop has its
  own one-hand grip. Do not let generic carry override spear/shield arms.
- Spear grip: hand centre on shaft axis; finger wraps = 3 short arcs over
  shaft + thumb tick (additive detail); wrist bend −15..+15° in march,
  ±30° hard limit; shaft never rotates inside the fist except via wrist.
- Shield grip: strap + boss behind disc; forearm angle = shield tilt;
  elbow flex carries the weight (shield arm more bent than spear arm);
  body leans 2–4° away from shield side when marching (weight read).
- `reach` (right arm) may drive the salute raise only; it must move the
  spear with the hand (grip pivot), never stretch the arm to a fixed prop.

## 6. Implementation snippets (spec for shared rig — not current behaviour)

```ts
// Guard pose = shared FrontOpts + guard locks. bend/neckYaw/neckPitch/fat/
// armSwing/stride must be implemented in bodyFront (currently no-ops, §2.7)
// and added to the texture-cache key, or poses will silently not render.
type GuardPose = FrontOpts & {
  mode: "march" | "stand";
  fat: number;        // guard default 0.35, range 0..0.6
  salute: number;     // 0..1 spear-salute blend (drives bend+elbow+shaft)
  scan: number;       // -1..1 → neckYaw, look leads
};

// Attachment: every accessory drawn inside its bone transform.
// p.rot is the existing mechanism — pre/post must receive bone transforms
// instead of p.rot = null, and Ctx must include bob + bend + neck terms.
const bone = {
  head:  { pivot: [300, 455], rot: neckTilt },          // cap, crest, flaps, face
  chest: { pivot: [300, 622], rot: bend + counterRot }, // collar, shoulders
  waist: { pivot: [300, 650], rot: bend * 0.6 },        // band, kilt
  handR: () => armFK("R"),  // spear grip pivot = returned hand point
  foreL: () => armFK("L"),  // shield strap pivot
};

// Grip lock (assert in dev/QA builds): prop grip == hand bone, every frame.
assert(dist(spearGripPoint, handR) < 0.5);   // design units
assert(dist(shieldStrapPoint, wristL) < 0.5);

// March: legs leave the dress branch; kilt hem is a lagged hips child.
const swing = Math.sin(2 * Math.PI * phase);          // R leg fwd at +1
kneeFlexR = 8 + 52 * Math.max(0, Math.sin(2 * Math.PI * (phase + 0.08)));
footLiftR = lift * 1.25 * Math.max(0, Math.sin(2 * Math.PI * phase));
hemLiftR  = 0.22 * footLiftR;                          // hem follows swing side
shoulderRoll = 6 * swing * armSwing;                   // arms stay on props
```

Additive detail (approved design + more detail, all bone-attached):
collar bead rows (dots along both collar arcs), flap bottom gold trim
line, crest feather separation strokes, spear shaft wood-grain line +
2 binding wraps under the head + butt cap, shield rim rivets on the gold
ring + boss highlight, kilt front pleat lines + belt buckle at band
centre, boot strap lines, gold upper-arm band on spear arm, wrist wrap
on shield arm. None of these change silhouette or palette.

## 7. White little border + bounds

- Border: **10 ± 2 design units** (≈8–14 per RIG_QA), pure white, outside
  the plum ink, continuous around the *union* silhouette: nemes flaps,
  cap, crest, collar, kilt, boots, **spear shaft + head, shield disc**.
  No border between overlapping parts (flap vs head, hand vs shaft,
  shield vs kilt) and none around the ground shadow.
- Implementation: render guard (without shadow) to offscreen, dilate alpha
  by border width, fill white, draw behind the colour pass. Per-shape
  white strokes are not acceptable (they seam at overlaps and double up
  on stripes).
- Bounds: stand silhouette ≈ x 37→477 (shield left edge → spear tip x +
  ink), y −205→975. With border + padding ≥ border width, card/design
  bounds must be at least **x 15→500, y −230→1000** (width 485, height
  1230) with sole anchor preserved — i.e. taller card or scaled/offset
  placement. Salute (spear vertical, hand at chest) and scan/bend must
  be re-measured; border clip at any extreme = FAIL. Never shorten spear
  or shrink shield to fit the old 600×1000 box.

## 8. QA extremes — guard checklist

Frames: march phase 0/.25/.5/.75, salute peak, deep bend 45° and 60°,
scan −35°/+35° (torso fixed), head tilt ±25°, neck pitch −20°/+25°,
elbow 130° (shield tuck), knee 70° swing test. Every frame:

- [ ] Cap, crest, both flaps glued to head: no gap, slide or lag;
      flap–head overlap ≥10u, flap/collar and chin/collar overlap ≥8u.
- [ ] Collar on chest, band on kilt, hem on hips through bend + bob —
      nothing floats, nothing shears (regression test for §2.1/§2.2).
- [ ] Spear grip gap = 0, single hand on shaft, finger wraps over shaft;
      butt clears kilt/boot/ground in march, salute and 60° bend.
- [ ] Shield on forearm strap; no hand dot on shield face; wrist visibly
      enters behind disc; shield never clips belly/kilt through.
- [ ] March: legs opposite phase, knee 45–65° swing / 0–10° contact
      readable below hem, ankle roll, planted foot no slide, bob reaches
      cap/flaps/props (no accessory bounce separate from body).
- [ ] Arms: no free swing, no double hands; shoulder roll + counter-
      rotation carry the counter-swing; elbows stay bent under load.
- [ ] Scan: head+neme turns, torso lags, crest on centreline, far flap
      foreshortened; face does not slide inside a frontal nemes.
- [ ] Fat volume holds in bend/squash/scan: chest, cheeks, kilt round;
      shading crescent moves with body; no thin-card frame.
- [ ] White border continuous, even, unclipped around spear tip, shield,
      crest and boots at every extreme; no border on ground shadow.
- [ ] Stern expression + brow height (17u brim rule) preserved; blink
      does not move cap/flaps.
- [ ] Sheet approval before city/video use; render chunks=20 (style lock).

## 9. Integrator notes

- Fix order: (1) bone transforms for pre/post + bob in `Ctx`, (2) real
  legs under kilt for march, (3) hand-bone grip lock for spear/shield,
  (4) implement `bend/neckYaw/neckPitch/fat/armSwing/stride` in
  `bodyFront` + cache keys, (5) expanded bounds + white-border pass,
  (6) additive detail §6. Guard is the test case for all six; other cast
  members inherit the same rig fixes.
- Until (1)–(4) land, guard activity must stay near-stand (small look/
  sway only): march, salute and scan will visibly detach accessories
  with the current static pre/post drawing.
