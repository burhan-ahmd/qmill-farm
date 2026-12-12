# Well Keeper (`wellKeeper`) — rig detail

Scope: attachment / acting detail for the approved Well Keeper only.
Sources read: `cast.ts` (`CAST.wellKeeper`, `jar`, `make`), `toon.ts`
(`bodyFront`, `faceFront`/`faceSide`, `FrontOpts`), `CHARACTER_STYLE_LOCK.md`
(FULL HUMAN RIG section), `RIG_QA.md` (numeric extremes).
**Approved design is unchanged** — same palette, costume, hair, moustache,
sash, pendant, jar, proportions and neutral sheet pose. Everything below is
rig wiring + detail *inside* the existing shapes, never a redesign.

## 0. Approved design (locked — do not alter)

| Item | Locked value (`cast.ts`) |
|---|---|
| Seed / build | seed `11`, `adult` (`a=118, torso=1.1, legs=1.4, tw=0.8`) |
| Palette | jacket `#ece6d6`, pants `#5a7a8a`, boots `#6a4a2a`, moustache `#3a2a22`, skin `#f5c9a0` |
| Expression (sheet) | `neutral` (lidded eyes, dash mouth) |
| Side hair | white `#f4f1ea`, 3 puffs/side, `r=20u`, centres `x=300±0.97·H.a`, `y=hc−0.30·HH+k·0.20·HH` (k=0..2), ink `0.7·ow`; drawn in `pre` (behind head). Bald crown — no top hair, no hat |
| Moustache | `faceFront` taper, non-stout: `[mx±1.5u, hc+12.5u] → [mx±15u, hc+15u]`, widths `4.5u→1.6u`, `#3a2a22` |
| Sash | teal `#2f9aa8` diagonal band, width `0.13·HH`, rim `1.6u`, from `[cx−0.85·Ta, chin+0.05·HH]` to `[cx+0.85·Ta, torsoBot−0.10·HH]`, clipped to torso blob `tp` |
| Waist band | gold `#e8c45a`, width `0.05·HH`, rim `1.4u`, horizontal at `torsoBot−0.20·HH`, `±0.9·Ta`, clipped to `tp` |
| Pendant | teardrop `#4fd0e0`, `6u×8u`, rim `1.8u`, at `[cx−0.30·Ta, chin+0.30·HH]` (sits on the sash's upper edge) |
| Jar | terracotta `#c46a3a`, `jar(c, hR.x+8u, hR.y+30u, s=1.2)`: neck trapezoid, dark rim ellipse, body ellipse `30s·u × 34s·u`, incised band at `y−12s·u`, warm highlight `rgba(255,230,200,0.35)`. No handles — grip is under/side of body |
| Hands | ink dots `r=5.5u` at `hL/hR`, drawn last (`hands(c)`) |

Neutral design-space geometry (600×1000, soles y=975; `u=W/100=2.36`,
`W=236`, `HH≈224.7`, `ow=5u≈11.8`, `Ta≈89.1`):

```
crown ≈188.7   hc (head centre) ≈301.0   chin ≈413.3
torsoBot ≈660.5   hipY = torsoBot−0.12·HH ≈633.5
shoulders ≈(224.3, 440.3) / (375.7, 440.3)     elbows (hang) ≈(190.8, 548.1) / (409.2, 548.1)
wrists hL/hR ≈(183.7, 647.0) / (416.3, 647.0)
side-hair centres x≈185.5 / 414.5, y≈233.6 / 278.5 / 323.5, r≈47.2
jar anchor ≈(435.1, 717.8); body centre ≈(435.1, 695.1), rx≈85.0, ry≈96.3
jar extremes: top ≈590.4, bottom ≈791.4, right ≈520.1
sash endpoints ≈(224.3, 424.6) → (375.7, 638.0), width ≈29.2
pendant ≈(273.3, 480.7);  gold waist band y≈615.5
```

The jar is big: ≈170 wide × ≈201 tall (≈0.76·HH wide). Every carry/lift
rule below is sized for that — it is a two-hand, hands-under load, not a
one-hand prop. In the approved sheet pose the right hand dot (416, 647)
falls *inside* the jar's upper-left silhouette; that reads as "hand at the
jar" on the sheet, but it is **not** a carry grip and must not be reused
as one (see §4).

## 1. Current-state gaps (verified in code — fix wiring, not design)

1. **`bend/neckYaw/neckPitch/carry/reach/fat/armSwing/stride` are declared
   in `FrontOpts` but not consumed**: `bodyFront` destructures only
   `phase, expr, mode, look, blink, lift, prop, tilt, headTilt, wave, light,
   facing, seed`. Passing the new params today is a silent no-op.
2. **`pre`/`post` accessories are in absolute design coordinates**:
   `make()` sets `p.rot = null` before `pre` and again after `bodyFront`,
   and `Ctx` (`hc, chin, torsoBot, Ta, hR, hL, hp, tp`) is computed with no
   bob, sway, tilt, bend or neck transform. So side hair, sash, waist band,
   pendant and jar **do not follow** even the already-working `tilt`,
   `headTilt`, `wave`, `phase` bob/sway. March bob alone is
   `0.025·tall ≈ ±19.7` units (stroll ≈ ±11.8) — hair/sash/jar would lag
   the body by that much every step. This is the #1 detach bug for this
   character.
3. **No white border exists yet** in `cast.ts`/`toon.ts` (ink ring only).
4. **Legs cannot squat**: front legs are a fixed hip→knee→ankle curve with
   knee offset `side·(1.5u + up·0.16)` from walk lift only. A lift needs
   hip drop + knee flex with feet planted (§4).
5. Moustache is the one correctly-attached accessory today: it is drawn
   inside `faceFront` under the head rotation in `bodyFront`. Keep it that
   way; neck work must move face + moustache + side hair as one head unit.

## 2. Bone map (parent → child, pivot, what hangs off it)

All pivots in neutral design coordinates; every child inherits its parent
transform (rotation about the listed pivot). Nothing is drawn in raw
screen/world coordinates.

| Bone | Parent | Pivot (neutral) | Children / attached detail |
|---|---|---|---|
| `root` | — | (300, 975) ground | whole character, ground shadow (shadow excluded from white border) |
| `hips` | root | (300, 633.5) `hipY` | leg L/R, waist; bob + squat drop applied here |
| `waist` (spine) | hips | (300, ≈615) gold-band line | chest; `bend` rotates here + hip hinge together |
| `chest` | waist | (300, ≈500) | torso blob `tp`, **sash, gold waist band, pendant**, shoulders, neck |
| `neck` | chest | (300, chin+0.05·HH ≈424) neck base — **not** the chin | head; `neckYaw/neckPitch/headTilt` pivot here |
| `head` | neck | (300, 301) `hc` | head blob, face, **moustache, side-hair puffs (both sides)**, blink/look |
| `shoulder.L/R` | chest | (224.3, 440.3) / (375.7, 440.3) | upper arm; shoulder point moves out with `fat` |
| `elbow.L/R` | shoulder | hang ≈(190.8, 548.1) / (409.2, 548.1) | forearm; carry/reach/wave bend here |
| `wrist.L/R` → `hand.L/R` | elbow | hang `hL/hR` (183.7, 647) / (416.3, 647) | ink-dot hand `r=5.5u` (+fat); **jar grip points** |
| `hip.L/R` | hips | (300±15u, 633.5) ≈(264.6, 633.5)/(335.4, 633.5) | thigh |
| `knee.L/R` | hip | mid-leg, flexes forward/out in squat & swing | shin; knee bend must read (§5) |
| `ankle.L/R` → `foot.L/R` | knee | (300±22u, ≈965.6) | boot stroke; heel-strike→toe-off roll, no slide |

Attachment anchors (local, so they survive every pose):

- **Side hair**: each puff centre stored relative to `head`:
  `(±0.97·H.a, −0.30·HH + k·0.20·HH)` from `hc`, `r=20u`. Drawn behind the
  head blob (current `pre` order) but inside the head transform.
- **Moustache**: stays inside `faceFront` coordinates relative to mouth
  centre `mx`; never re-drawn in `post`.
- **Sash / gold band**: defined in chest space by the `Ta/HH` fractions in
  §0, clipped to the **posed** torso blob (same blob `bodyFront` fills,
  after bend/fat), so the diagonal ends always die exactly at the torso
  ink ring.
- **Pendant**: chest-space point `(−0.30·Ta, chin+0.30·HH)`; it must keep
  overlapping the sash's upper edge by the same amount in bend/fat —
  derive it from the sash line, don't hard-code pixels.
- **Jar**: grip-anchored, §4. Sheet/idle anchor = `hR + (8u, 30u)` exactly
  as approved; carry anchor = midpoint of the two wrist targets.

## 3. Detach risks (ranked, Well-Keeper-specific)

1. **Hair/sash/jar vs bob+sway+tilt (exists today)** — §1.2. Fix: `make()`
   must hand `pre/post` the same posed transforms `bodyFront` uses
   (bob, sway `1.6°/1.0°`, `tilt`, then `bend`, neck). Acceptance: at
   `phase=0.25, mode="march"` hair puffs sit on the head edge with zero
   relative shift vs neutral.
2. **Side hair vs neckYaw** — symmetric puffs at `±0.97·H.a` will read as a
   floating wig if both stay full-size while the face turns. Rule: yaw
   foreshortens the head blob; far-side puffs shrink toward the head edge
   and slide behind it (scale ≈ `1−0.45·|neckYaw|`, centre pulled in by
   `0.10·H.a·|neckYaw|`), near-side puffs keep `r=20u` and move with the
   cheek line. Puffs never cross the face, never detach from the head ink
   ring — overlap with the ring is what sells attachment. White hair
   `#f4f1ea` against the white border (§7): the `0.7·ow≈8.3` ink rim is
   the separator; border goes outside ink only, never over it.
3. **Moustache vs neckYaw/neckPitch** — front taper is two symmetric
   halves; as `|neckYaw|→1` the far half must shorten (toward the
   `faceSide` single taper `[hx+41u, hc+13.5u]→[hx+25u, hc+16u]`) and the
   near half keeps length, both staying glued under the nose/mouth line
   (`hc+12.5u`). Pitch down (`neckPitch>0`) carries moustache + mouth
   together; it must not slide up over the nose tick or down over the
   chin. If `fat` is implemented via the stout flag, moustache would jump
   to `19u` wide / `5.5u` thick — **forbidden**: keep non-stout moustache
   geometry at every `fat` value.
4. **Sash vs bend/fat/twist** — sash is clipped to `tp`; if the clip blob
   is the unposed torso while the fill is posed (or vice versa) the teal
   diagonal will spill past the ink ring or end short with jacket showing.
   One posed `tp` must feed fill, fold lines, sash, gold band and ink
   ring. With `fat`, `Ta` grows: sash endpoints `±0.85·Ta`, band `±0.9·Ta`
   and pendant `−0.30·Ta` must all use the *fattened* `Ta`, and sash width
   stays `0.13·HH` (do not scale width with fat — design change).
5. **Jar vs hands (carry)** — generic `carry` ("hands together") would put
   both dots at jar centre, hidden behind/inside the body ellipse. Well
   Keeper needs spread hands-under targets (§4) and z-order:
   far arm → jar → near arm → both hand dots over the jar's lower curve.
   A hand dot fully hidden by the jar = FAIL; a dot floating off the jar
   silhouette = FAIL.
6. **Jar vs bend during lift** — if jar follows hands before grip, it
   floats off the ground; if it stays world-locked after grip, hands slide
   up its body. Grip moment is a hard switch (§4 timeline).
7. **Pendant vs sash in deep bend** — pendant is unclipped; at `bend≥45`
   chest rotation can carry it off the sash edge onto bare jacket. Keep
   pendant in chest space (it then rotates with the sash) and check the
   overlap at bend 45/60.
8. **White border clipping** — jar right edge ≈520 + ink + border 14 ≈ 546
   (safe in 600), hair left ≈138 − 14 ≈ 124 (safe), hair top ≈186 − 14,
   soles 975 + border ≈ 989 (safe, tight). Deep bend + carry swings the
   jar/head forward-down: re-check padding in posed extremes, scale/centre
   the whole rig if needed — never let the border touch the card edge.

## 4. Lift + carry (the signature action — hands under, knees + waist)

Acting beats (params in §6). Jar starts on the ground beside the well /
at his feet; he bends, grips under it, lifts with legs, carries at waist.

**Grip geometry (carry, `carry=1` = chest height, `0` = low waist):**

- Jar centre on body centreline `cx`, body-ellipse centre at
  `chin + (0.95 − 0.35·carry)·HH` approx. (low carry ≈ waist, high carry
  just below pendant; jar top must stay below chin at `carry=1`:
  top = centre −0.47·HH… verify in QA, lower the range if it touches the
  moustache).
- Wrist targets under the jar's bottom curve, spread apart:
  `wrist.L/R = jarCentre + (∓0.42·rx, +0.88·ry)` with `rx=85, ry=96.3`
  → ≈(∓35.7, +84.7) from body-ellipse centre, on the lower curve
  (ellipse edge there is at +87.3). Hand dots sit **on** the lower
  curve, half over the terracotta, half below it — palms under, fingers
  curled up the sides (dot + short finger ticks up the jar wall are the
  allowed extra detail; same ink).
- Elbows out and down: elbow ≈ shoulder + `(±(0.55·Ta+18u), 0.42·HH)`,
  forearm rising inward to the wrist. Elbow bend ≈90–120° at carry.
  Upper arms clear the sash ends; forearms cross *in front of* the gold
  waist band (band partially occluded by jar/forearms is correct).
- Jar tilt while carried: ≤±2° sway lag against bob, pivoting at the
  grip midpoint; hands and jar move as one rigid unit — relative slip
  0 units. No sloshing redesign; optional 1–2 droplet ticks at the rim
  on the lift/set-down frames only, `#4fd0e0` (pendant colour family).

**Lift timeline (normalised t, ease in/out, no pops):**

| t | Pose |
|---|---|
| 0.00 | stand beside jar, `bend=0, carry=0, reach=0`, `neckPitch=+10` looking down at jar, `expr="neutral"` |
| 0.25 | bend in: `bend=38`, knees flex ≈55°, hips drop ≈0.16·HH and shift back ≈10u, feet planted flat, arms reach down-forward (`reach≈0.55` right, left mirrored), hands approach jar sides, jar still ground-locked |
| 0.40 | **grip**: hands slide under bottom curve to the §4 wrist targets (relative to jar), `bend=45` max working, knees ≈70°, `expr="pained"` brief, `neckPitch=+18` |
| 0.65 | drive up with legs: knees 70°→15°, hips rise, `bend 45→12`, jar leaves ground locked to hands, `carry 0→0.45`; jar bottom clears knees |
| 0.85 | settle: `bend=4` (slight counter-lean back −2..+4 against load), `carry=0.55`, knees ≈10° soft, `expr="neutral"`, `neckPitch=0`, one small bob settle |
| 1.00 | carry-walk ready (§5) |

Set-down is the exact reverse; hands stay under until jar bottom touches
ground, then release outward — never drop the last centimetres.
Knee rule throughout: bend is **waist + hip hinge + knee flex together**
(style lock) — whole-sprite tilt alone = FAIL; heels stay down until
knees pass ≈80° (QA extreme only, working lift ≤70°).

## 5. Walk, neck, fat

**Walk (empty-handed):** `mode="stroll"` default (he is a keeper, not
marching), `phase` continuous, `armSwing=1`, `stride=0.9–1.0`, forward
lean 5–8°, bob 2/cycle, arms opposite legs, elbow soft bend. Side hair
and sash ride the bob exactly (no independent bounce); head stabilised —
neck absorbs ≈60% of bob so the moustache line doesn't jitter.

**Walk (carrying):** `mode="stroll"`, `armSwing=0` (hands locked under
jar — any arm swing = FAIL), `stride=0.55–0.75` (short careful steps),
knee flex +10° vs empty at swing-through, bob halved, lean back
counter to load ≈3–5° (`bend≈−3` or tilt), jar+ hands rigid unit with
≤2° lag tilt. Feet: no slide; contact knee 0–10°.

**Neck:** `neckYaw −1..1` ↔ ∓35° QA extreme (working ±0.7), `neckPitch`
degrees `−20` (up) … `+25` (down), pivot at neck base (≈424), torso
follows with lag ≈25% of yaw after head leads (camera face-turn rule:
face stays in ±40° residual, back never to camera). Hair, moustache,
face, blink, look all in head space. Typical: look down at jar
`neckPitch=+15..20, look` down; greet Eratosthenes `neckYaw=±0.6,
neckPitch=−5`; check well depth `neckPitch=+25` extreme.

**Fat:** `fat=0` is the approved sheet silhouette — sheet/approval frames
stay `fat=0`. In-scene volume may use `fat=0.15–0.30` (rounded belly
under the cream jacket, cheeks fuller) **only** if it propagates to:
torso `Ta`, shoulder/elbow x, sash/band/pendant anchors, head width
(hair puff x follows `H.a`), limb/hand thickness. Palette, sash width,
moustache size, jar size unchanged. `fat=1` is a QA extreme only, never
an acting value for him (he must not read as the stout merchant).
Volume preserved in bend: squash along spine, belly/cheek roundness
kept, no thinning when `bend` + `fat` combine.

## 6. Pose parameter sheet

Ranges per `FrontOpts` docs + `RIG_QA.md`. "WK working" = values this
character actually acts in; extremes are QA-only.

| Param | Range | WK working | Notes |
|---|---|---|---|
| `mode` | march/stroll/stand/sit/fall | `stand`, `stroll`; `march` only if hurrying empty | never sit/fall |
| `phase` | 0..1 cycle | continuous; sample 0/.25/.5/.75 | contact at 0 & 0.5 |
| `bend` | deg, + bow fwd | 0 idle, 38–45 lift grip, 4 carry settle, −3 carry-walk counter-lean | QA 30/45/60 |
| `neckYaw` | −1..1 | ±0.7 max acting | QA ±1 (≈35°) |
| `neckPitch` | deg + down | +15..20 at jar, −5 greet, 0 carry | QA −20/+25 |
| `carry` | 0..1 | 0.45–0.6 carried; 0 = low/grip | hands-under targets §4, overrides reach/wave |
| `reach` | −1..1 right arm | +0.55 reaching down to jar, 0 otherwise | left arm mirrors during lift; carry overrides |
| `fat` | 0..1 | 0 sheet, 0.15–0.30 in-scene | QA 1; moustache/sash-width frozen |
| `armSwing` | multiplier | 1 empty, **0 carrying** | QA 0 and 1.3 |
| `stride` | multiplier | 0.9–1.0 empty, 0.55–0.75 carrying | QA 1.3 empty |
| `expr` | Expr | `neutral` default, `pained` lift instant, `smile_closed` greeting beat only | sheet stays neutral |
| `facing/look/blink` | −1/0/1, −1..1, bool/0..1 | facing toward camera residual; look at jar/hands when lifting | blink normal cadence, suppressed at grip frame |
| `tilt/headTilt/wave` | deg/deg/−1..1 | tilt = whole-body lean only; headTilt ±8 acting; wave 0 (hands busy) | QA headTilt ±25 |

## 7. White little border

- Continuous white border **outside** the plum ink ring, `8–14` design
  units (target ≈10, i.e. ≈4.2u), uniform on all sides, around the union
  silhouette: side-hair puffs, head, torso, arms, legs/boots **and the
  jar** (jar ink is thin `2–2.4u` — border outside that, jar highlight/
  band inside untouched).
- Ground shadow ellipse is **not** part of the silhouette (no border
  around the shadow).
- Implementation: render character (+jar) to offscreen, build silhouette
  (`source-in` white), draw dilated (multi-offset stamp or blur+threshold)
  behind the character; or stroke every contour with `ink + 2·border`
  white first. Either way: no gaps at hair↔head, hand↔jar, arm↔torso
  junctions; no border lines *inside* the silhouette between overlapping
  parts (hair puffs merge into one bordered mass with head).
- Padding: silhouette + border + ≥border-width clear to card edge in
  every posed extreme (§3.8 numbers at neutral). If bend+carry pushes
  the jar past the safe box, translate/scale the whole rig — border is
  never clipped or thinned on one side.
- White-on-white check: hair `#f4f1ea` and jacket `#ece6d6` against the
  white border must still read via their ink rims on a light background
  and via the border on a dark background. Both backgrounds in QA.

## 8. Extra detail allowed (inside approved shapes only)

More detail, same design — add only these kinds of marks, same palette:

- Side hair: 1–2 short ink strand arcs per puff following puff curvature;
  tiny shadow crescent on the far-side puffs (existing two-tone language).
- Moustache: keep taper; optional single highlight stroke `shade(#3a2a22)`
  lighter along the top edge — no size change.
- Sash: two stitch lines parallel to sash edges (`shade(#2f9aa8,0.75)`,
  clipped with sash), small knot fold tick where pendant overlaps.
- Gold band: centre buckle tick / rope twist ticks, clipped with band.
- Jacket: existing fold lines stay; add cuff ticks at wrists in carry
  (sleeve ends where forearm meets jar), collar V tick under chin.
- Jar: second incised band below the existing one, rim inner ellipse
  darker (water line `#2f9aa8` at low alpha inside rim when full),
  finger ticks over lower curve in carry (§4), droplet ticks on
  lift/set-down only.
- Boots/pants: boot top band line, knee crease tick when knees flex >40°.

No new accessories, no hat, no beard, no colour swaps, no jar handles.

## 9. Snippets

Caller-side poses (valid once §1 wiring lands; today the new params are
no-ops — see §1.1):

```ts
// sheet / idle (approved pose, fat 0)
CAST.wellKeeper(p, { mode: "stand", expr: "neutral", bend: 0, carry: 0, fat: 0 });

// empty stroll to the well
CAST.wellKeeper(p, { mode: "stroll", phase, armSwing: 1, stride: 0.95,
                     neckPitch: 12, look: 0.4 });            // eyes on the jar

// grip moment (deepest working bend, hands under jar)
CAST.wellKeeper(p, { mode: "stand", bend: 45, carry: 0, reach: 0.55,
                     neckPitch: 18, expr: "pained", fat: 0.2 });

// carrying, walking carefully (arm swing locked off)
CAST.wellKeeper(p, { mode: "stroll", phase, carry: 0.55, bend: -3,
                     armSwing: 0, stride: 0.65, neckYaw: 0.3, fat: 0.2 });

// greeting beat, jar set down
CAST.wellKeeper(p, { mode: "stand", neckYaw: -0.6, neckPitch: -5,
                     expr: "smile_closed", blink });
```

Attachment wiring the implementer must provide (shape of the fix —
accessories drawn in bone space, same transforms as `bodyFront`):

```ts
// in make(): compute posed transforms ONCE, share with bodyFront + pre/post
//   hipsT  = translate(bob + squatDrop)            // phase/mode/bend
//   chestT = hipsT ∘ rotate(bend + tilt + sway, waistPivot)
//   headT  = chestT ∘ rotate(neckPitch/headTilt, neckBase) ∘ yaw(neckYaw)
// pre  (behind body): side hair in headT space, far-puff foreshorten by |neckYaw|
// bodyFront(...):     torso/arms/legs/head+face+moustache, posed tp returned
// post (in front):    sash+band clipped to posed tp, pendant in chestT space,
//                     jar anchored to wrist targets, hand dots last
const jarAnchor = carry > 0
  ? midpoint(wristL, wristR) + [0, -0.88 * jarRy]  // jarCentre = body-ellipse centre   // hands under bottom curve
  : [hR[0] + 8 * u, hR[1] + 30 * u];                 // approved sheet anchor
```

## 10. QA extremes (Well Keeper pass/fail)

Run on sheet + action frames; any FAIL = fix rig, re-QA same frame
(`RIG_QA.md` rule). Check light **and** dark backgrounds (border/hair).

| # | Pose | Must hold |
|---|---|---|
| 1 | Neutral stand, `fat=0` | Pixel-match approved design (§0); border ≈10 uniform, unclipped |
| 2 | `phase` 0/.25/.5/.75, stroll empty, `armSwing=1, stride=1` | Hair/sash/jar ride bob with 0 relative shift; arms opposite legs; knee flex reads at swing-through; no foot slide |
| 3 | Same phases carrying (`carry=0.55, armSwing=0, stride=0.65`) | Hands glued under jar every phase; jar tilt ≤2°; dots half-over jar curve; sash/band occlusion correct |
| 4 | Lift t=0.25/0.40/0.65/0.85 (§4) | Knees+waist bend together, feet planted, jar ground-locked before grip and hand-locked after; no hand slide on jar; moustache/hair follow head down |
| 5 | `bend=60` (QA extreme), `carry=0` | Sash/band still clipped exactly to torso; pendant still on sash edge; hair puffs on head; border unclipped at jar/head extremes |
| 6 | `neckYaw=±1`, torso fixed; `neckPitch=−20/+25` | Far hair puff foreshortened, near puff attached; moustache halves asymmetric but glued under nose; face in ±40° residual |
| 7 | `headTilt=±25` | Hair + moustache rotate as one head unit, no lag/gap at puff↔head ring |
| 8 | `carry=1` + `neckPitch=25` | Jar top clear of chin/moustache; elbows out, forearms in front of gold band; pendant visible or cleanly occluded by jar rim, not half-clipped by it |
| 9 | `fat=0.3` carry-walk; `fat=1` stand (QA only) | Sash endpoints/pendant/hair follow widened body; sash width + moustache size unchanged; belly round in bend, no thinning |
| 10 | `reach=1` / `reach=−1`, `armSwing=1.3`, `stride=1.3` (empty) | Right arm + hand dot stay connected at shoulder/elbow/wrist; jar (idle anchor) does not follow a reaching hand unless gripped |
| 11 | Set-down reverse + release | Jar touches ground before hands leave; no drop, no jar tilt snap |
| 12 | Border stress: bend 45 + carry 0.55 + phase 0.25 | Border continuous around hair/head/arms/jar/boots, uniform, ≥border-width padding to card edge, no interior border lines, shadow unbordered |
