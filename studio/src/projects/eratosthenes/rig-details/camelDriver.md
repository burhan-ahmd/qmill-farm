# camelDriver — rig detail spec

Scope: **only this file**. Approved design in `cast.ts:69-78` is unchanged;
everything below is attachment/pose/detail work *around* that design, per
`CHARACTER_STYLE_LOCK.md` (full human rig, bone-attached accessories, fat
volume, white border, sheet approval before render). No code was changed.

## 0. Approved design — locked, do not redesign

| Item | Locked value (cast.ts) |
|---|---|
| Seed / build | `9`, adult (`a=118, torso=1.1, legs=1.4, tw=0.8`) |
| Skin | `TAN = #c99067` |
| Jacket / pants / boots | `#6b4a30` / `#4a3426` / `#3a2a22` |
| Moustache / beard | `#2a1d18` / `#2a2022`, `beard(c,"#2a2022",1.15,1.05)` |
| Turban | cream `#f1e3c0`, red band `#c0353a`, wrap strokes `#c9b88a`, `topCap(c, crown+0.40·HH, 1.10)` |
| Belt / hem | red band `#c0353a` at `torsoBot−0.25·HH`; gold `#f0c040` diamonds (k=−3..3) at `torsoBot−0.07·HH` |
| Staff | crook staff `#d9b070`, grip at right hand, shaft `hR+(6u,+20u) → hR+(6u,−250u)`, crook to `hR+(40u,−262u)` |
| Expression | default `stern` (lid eyes, brow [3,−2], frown); react `neutral` |
| Activity | "pulling the rope" (CharacterSheet), desert caravan x=34.6, scale 1.11, cycle 120f |

Rest geometry (600×1000 design space, soles y=975; seed 9 ⇒ H.b≈115.2,
W=236, HH≈230.3, u=2.36, ow=11.8):

```
crown (300,169)   hc (300,284)   chin (300,399)   hipY 625   torsoBot 653
shoulderR (376,427)  elbowHangR (409,537)  hR (416,639)  hL (184,639)
turban  x 170..430, top y≈157, lower cut y<261, red band y≈224 (w≈23)
beard   half-width ≈107, top y≈355, tip y≈480 (over chest, above belt y≈595)
staff   shaft x≈430, y 39..686, crook top y≈20, crook right x≈511
leg     hip (±15u,625) → ankle (±22u,966), rest d≈342, l1=l2≈181 (0.53·rest)
```

**Rope is not in the approved drawing.** `cast.ts` draws only the staff;
the rope exists only as the activity label and in the separate `char2d-*`
system (left arm = rope, right arm = staff). Spec below follows that split:
**right hand = staff grip, left hand = rope grip**, rope exits toward the
camel. Adding the rope is a detail addition, not a costume change — it
still needs sheet approval (lock workflow §1–2).

## 1. Current-state audit (why accessories detach today)

These are facts about the current code, ranked by visual damage:

1. **Post accessories are drawn unrotated.** `cast.ts make()` computes its
   own geometry (no bob/bend/fat), calls `bodyFront`, then sets
   `p.rot = null` and draws beard, turban, belt, diamonds, staff, hands in
   fixed design coordinates. `bodyFront` meanwhile rotates the upper body
   about the hips (`tilt`+sway) and the head about the chin
   (`tilt+headTilt`). At the sheet pose `tilt=−4` the head/turban-top
   should move **≈33 units** sideways; at the activity extreme
   `tilt=−5.8` **≈47 units** — the turban and beard stay behind. This is
   already visible as turban/beard sliding off the head. **Fix first.**
2. **`hat:"turban"` is a no-op in toon.ts.** `hatOn` has no turban branch;
   the only effect is `brim=true` lowering brows (17u vs 20u). The real
   turban is the cast.ts post cap — so it inherits bug 1 and never gets
   head rotation, yaw foreshortening, or fat scaling.
3. **Staff grip is static, hand is not.** `hR` matches the hang hand only
   at rest. Walk bob moves the torso ±20 units (march) / ±12 (stroll);
   arm swing moves the hand ±6u in x and −9u·|fwd| in y; tilt/bend move it
   further. The staff shaft stays at x≈430 ⇒ grip visibly slides off the
   hand dot in any walk/pull pose.
4. **`bend`, `neckYaw`, `neckPitch`, `carry`, `reach` are parsed but
   unused** in `bodyFront` (only `bend` affects chin/hc squash and hip
   shift; `carryK/reachK/yaw/pitch` are dead locals). Pulling, carrying
   and neck-turn therefore cannot be expressed today — `activityOpts`
   fakes the pull with `tilt` only, legs stay in stand pose, arms hang.
5. **Fat is half-wired.** `fat` widens the head (W +10% at fat=1) and leg
   width, but torso `T.a` only grows via W, `drawArm` hardcodes
   `5.2u`/hand `5.5u` ignoring `armW/handR`, and cast.ts post geometry
   uses fat=0 W — at fat=1 the head is 260 wide under a 236-wide turban.
6. **Texture cache key omits the new opts.** `characters3d.textureFor`
   keys on expr/mode/phase/look/blink/tilt/headTilt/wave/facing only.
   Adding bend/pull/carry/fat/neckYaw without extending the key returns
   stale textures (pose appears frozen / wrong character pose reused).
7. **No white border exists**, and the canvas is exactly 600×1000 with
   the crook top at y≈20 (ink edge ≈13). A border fits at rest but not
   at pose extremes (see §7). The dark back-silhouette card
   (`scale 1.018/1.008`, z=−0.038) would also peek out beyond a white
   border unevenly unless adjusted.

## 2. Bone map

One shared skeleton (lock §FULL HUMAN RIG). Pivots in rest design units;
every accessory is a child of its bone — nothing drawn in world coords.

| Bone | Parent | Pivot (rest) | DOF / range | Children (attached) |
|---|---|---|---|---|
| root/hips | — | (300, 625) hipY | x shift ±24u, drop 0..55, bob | waist, thighL/R, belt knot |
| waist (spine) | hips | (300, 595) belt line | bend −25..+40° (squash cos), tilt ±12° | chest, red belt, hem diamonds |
| chest | waist | (300, 500) | counter-rot −0.4·waist tilt, breath ±1.5u | jacket folds, shoulderL/R |
| neck | chest | (300, 407) chin+0.08·HH | yaw −1..1, pitch −30..+35°, tilt ±14° | head |
| head | neck | (300, 284) hc | inherits neck; own tilt ±8° | **turban, beard, moustache, face** |
| shoulderL/R | chest | (300∓76, 427) | swing ±35°, raise 0..150° | upper arm, sleeve cuff |
| elbowL/R | upper arm | hang (∓109→409/191, 537) | flex 0..140°, never hyperextend | forearm |
| wristL/R | forearm | hang hL/hR (184/416, 639) | ±25° | hand dot, **rope grip (L), staff grip (R)** |
| hipL/R (thigh) | hips | (300±15u, 625) | swing ±40°, abduct ±20° | thigh, pants |
| kneeL/R | thigh | IK pole, rest ≈(300±93, 795) | flex 0..95° walk, brace §4 | shin |
| ankleL/R | shin | (±22u, 966) | pitch −20..+35° (heel→toe) | foot/boot |

Attachment anchors (local to bone, rotate about these, never slide):

- **Turban**: anchor = crown (300,169) in head space; cap polygon from
  `topCap(...,1.10)` rebuilt from the *posed* head blob (same H, facing,
  fat, yaw foreshorten), then drawn inside the head rotation. Red band
  and wrap strokes clipped to the cap, as today.
- **Beard**: anchor = jaw (300,355); polygon as today (`len 1.15, wid
  1.05`), drawn inside head rotation, after face/moustache (mouth at
  hc+20u≈331 stays above beard top edge ≈355 — keep that gap ≥8u at
  pitch extremes so the frown never sinks into the beard).
- **Staff**: anchor = grip point on shaft at `hR+(6u,0)` in hand space;
  shaft direction is a prop angle, not fixed vertical (see §4–5). Crook
  is rigid with the shaft. Hand dot drawn *over* the shaft at the grip.
- **Rope**: anchor = left hand dot centre; rope is a taut polyline from
  grip to an off-card anchor toward the camel, with a short wrap loop
  (1.5 turns) around the hand so the grip reads even when taut.
- **Belt/diamonds/folds**: clipped to the posed torso blob `tp`, inside
  the waist rotation — same clip trick as today, posed `tp`.

## 3. Detach risks & required fixes

| # | Risk | Trigger | Fix (code-ready in §8) |
|---|---|---|---|
| D1 | Turban/beard lag head by up to 47u | any tilt/headTilt | draw post accessories inside head transform (§8.1) |
| D2 | Staff grip slides off hand ±20u | walk bob, swing, bend | staff drawn from posed wrist anchor (§8.2) |
| D3 | Rope floats / hand not on rope | pull cycle | rope endpoint = posed left wrist, wrap loop (§8.2) |
| D4 | Belt/diamonds shear off torso | bend/tilt/fat | clip to posed `tp`, waist transform (§8.1) |
| D5 | Head outgrows turban | fat>0 | turban/beard built from posed H incl. fat (§8.1) |
| D6 | Mouth/moustache exit beard notch | neckYaw, pitch | face+beard+turban share one head transform; yaw slides all three (§6) |
| D7 | Stale texture, pose frozen | new opts | extend cache key (§8.4) |
| D8 | White border clipped / uneven | crook top, rope exit, back card | padded canvas + silhouette pass (§7, §8.3) |
| D9 | Knee pole bows sideways in brace | pull stance | pole blends outward→toward rope dir (§4) |
| D10 | Elbow reads as curve, not joint | drawArm `curve()` smoothing | two straight segments + elbow dot, like `leg2` (§8.2) |

## 4. Pulling pose — lean back, legs braced, knee bend

New opt `pull: 0..1` (0 = reach/anticipation, 1 = full haul hold) plus
`ropeDir: -1|1` (screen direction of the camel; sheet facing=−1 ⇒
ropeDir=−1, rope exits screen-left, staff planted screen-right).
**Sign warning:** current `activityOpts` uses `tilt −3.2..−5.8` (lean
screen-left). That is only a lean-*back* if the rope anchor is
screen-right. With ropeDir=−1 the haul lean must be **positive** tilt
(top away from rope). Verify on the sheet before locking the sign.

Pose parameters (lerp by eased `pull`, hold at 1 with tremble):

| Param | pull=0 (reach) | pull=1 (haul) | Notes |
|---|---|---|---|
| tilt (waist, deg) | `+2·ropeDir` toward rope | `−9·ropeDir` away | about hips; chest counter +2° |
| bend (deg) | +8 (reach fwd) | −14 (lean back, viewerK≈0.98) | squash keeps feet planted |
| hip shift x | `+6u·ropeDir` | `−18u·ropeDir` | weight away from rope |
| hip drop | 6 | 30 | crouch into the haul |
| front ankle (rope side) | 300+38u·ropeDir | 300+52u·ropeDir | planted, sole y=975, no slide |
| back ankle | 300−30u·ropeDir | 300−34u·ropeDir | planted |
| front knee flex | ≈34° | ≈40° | near-straight brace (rest flex is 38° — see below) |
| back knee flex | ≈45° | ≈61° | deep bend, drives the pull |
| rope arm (L) | shoulder raise 55°, elbow flex 15°, hand fwd-up toward anchor | elbow flex 95°, hand at chest height, close to body | hand-over-hand illusion via wrap loop + rope sag→taut |
| staff arm (R) | elbow flex 25°, staff tip planted ahead | elbow flex 10° (locked brace), staff angle 12° from vertical, tip dug in | staff = third leg of the tripod |
| head | pitch +10° (watch rope), yaw 0.3·ropeDir | pitch −6°, tilt −4°, expr `pained` at peak, else `stern` | beard/turban rigid with head |
| rope | sag 18u catenary | sag 2u, straight, twist ticks visible | tension reads from sag removal |
| tremble | — | ±1.2u at ~7Hz on hips/shoulders, decaying in hold | deterministic: `sin(frame·1.15)·pull³` |

Knee-flex reality check: with l1=l2≈181 and rest hip→ankle d≈342, the
*rest* knee already flexes ≈38° and the IK pole sits ≈58u off the
hip–ankle line (the approved bowed stick-leg look). A truly straight
brace leg (flex <15°) needs d>355, i.e. ankle spread the canvas/hips
cannot reach without hip *rise*. So "front leg straight" is relative:
front flex ≈40° with pole rotated toward the rope direction (knee
points at the camel), back flex ≈61° with pole outward-down. Do not
lengthen l1/l2 to force straightness — that changes approved proportions.
Pole rule: `poleDir = normalize(lerp(outward, ropeDir·(1,0.25), pull·0.7))`
for the front leg; back leg pole stays outward, magnitude from IK `h`.

Cycle timing (120f activity cycle, deterministic): reach 0–30f, haul
30–55f (ease-out), hold+tremble 55–85f, release/re-grip 85–120f
(rope hand slides up the rope — wrap loop travels, grip never opens).

## 5. Walk & carry

**Walk** (`mode:"stroll"`, staff as cane, rope as lead):
- `phase` cycle 40f; stride 0.8, armSwing: left (rope) arm 0.35 —
  rope hand stays forward at waist height holding the lead, rope to
  camel with 10u sag, never swinging through the leg.
- Right arm swing counter-phase to right leg, elbow flex 20–35°;
  staff tip plants on right-foot contact, lifts and swings forward
  during right-leg swing; staff angle ±10° about grip, crook stays up.
  Tip must touch y=975±3 at plant, clear ≥14u at mid-swing.
- Existing `leg2` IK + foot pitch (toeDy) is adequate; add ankle roll
  read: heel dot at contact, toe dot at push-off (boot detail §9).
- Bob ±12u (stroll) absorbed by neck: head counter-bob −0.5·bob so
  turban/beard stay level; beard tip secondary lag ±2° (root rigid).
- Lean: tilt +2° into travel, bend +4°; facing/look toward travel,
  neckYaw toward camera residual (§6).

**Carry** (`carry: 0..1`, load = rope coil / sack at waist→chest):
- `carry` opt exists but is unimplemented — implement as: both elbows
  flex 70° (carry=0, waist) → 105° (carry=1, chest), wrists under the
  load, hands 26u apart, load bottom rests on forearms, never floats
  above hands; shoulders shrug +4u at carry=1.
- Weight: bend −6·carry (lean back against load), hip drop 10·carry,
  stride 0.55, knee flex +12° both legs, step phase 48f, bob halved.
- **Prop conflict rule:** carry uses both hands ⇒ staff cannot be
  gripped. Staff goes diagonal across the back (strap from right
  shoulder to left hip, crook above right shoulder, tip below left
  hip) and rope coil becomes the load itself or hangs from the belt
  knot. Never draw staff in a hand that is also under the load.
- Head pitch +12° looking at load at lift, −4° at chest carry;
  expr `pained` during lift (carry 0.3–0.7), `stern` otherwise.

## 6. Neck turn

Implement `neckYaw −1..1` / `neckPitch` (currently dead) as one head
transform shared by head blob, face, moustache, beard, turban:

- Yaw: head blob `a *= (1 − 0.18·|yaw|)`, face features slide
  `+14u·yaw`, turban cap rebuilt from foreshortened blob (wrap strokes
  compress on the far side), beard `wid *= (1 − 0.12·|yaw|)` and shifts
  `+8u·yaw`; far cheek shade crescent widens. Residual band: |yaw|≤0.75
  in world use (3/4 read, back of head never to camera — lock rule);
  |yaw|=1 only for sheet QA extreme.
- Pitch: rotate head group about neck pivot (300, chin+0.08·HH), not
  the chin. +35° down: beard tip swings toward chest, gap beard-tip→belt
  shrinks from ≈115u to ≈70u (no intersection); turban top moves fwd,
  red band stays parallel to brow line. −30° up: beard lifts off chest,
  throat gap shows skin — add small neck skin wedge (TAN, shaded) under
  chin so head never floats above torso at pitch/tilt extremes.
- Tilt (roll): head tilt ±14° about neck pivot; turban/beard roll with
  it exactly (zero relative rotation — rigid attach, D1/D6).
- Camera turn order (lock): neck/head turn first toward camera residual,
  chest follows with lag (0.35× residual), hips last (0.15×). `facing`
  sign flips only when residual crosses ±0.16 (existing hysteresis in
  `characters3d` — keep, prevents face flicker).

## 7. Fat volume & white border

**Fat:** camelDriver is a sturdy driver, not the merchant's stout build.
Recommend default `fat = 0.45` (range 0.35–0.6), *subject to sheet
re-approval* since it changes silhouette vs the approved fat=0 sheet.
Required wiring so volume reads as mass, not scale:
- torso `T.a *= (1 + 0.30·fat)`, egg 0.12→0.20 (belly), belt/diamonds
  follow posed `tp`; jacket fold lines bow outward around belly.
- head `a *= (1 + 0.10·fat)` (existing), cheeks: shade crescent shift
  0.45→0.38; turban cap scale 1.10→1.10+0.03·fat so it still sits *on*
  the head, beard wid 1.05→1.05+0.08·fat.
- limbs: use `armW/handR/legW` in `drawArm`/`hands()` (currently
  hardcoded); sleeve cuff bands widen with armW; boot footW +15%·fat.
- Volume preservation: bend squash scales y by cos(bend) ⇒ widen torso
  x by `1/sqrt(cos(bend))` capped +8% so he doesn't thin out leaning.
- Shading: gradFill/shadedFill light angle stays world-fixed; crescent
  moves with the posed blob (it does, once accessories use posed blobs).

**White border:** continuous, uniform, outside ink, around silhouette
*including* staff crook and rope wrap; ground shadow excluded.
- Width: **3.5u ≈ 8 design units** (≈1.9 cm at card scale
  SU=0.00216 × spec scale 1.11 — visible but "little"). Ink ow=11.8
  stays inside it.
- Method: silhouette dilation pass (§8.3), not per-shape stroke —
  per-shape strokes would draw white lines *between* beard/chest,
  turban/head, hand/staff (internal borders = bug).
- Padding: crook top ink ≈y13, border ⇒ y≈5 at rest; pull/walk staff
  swing and head tilt extremes exceed the 600×1000 canvas. Pad canvas
  to **672×1072** (offset +36,+36) and update `cardGeo`/SU mapping in
  characters3d accordingly, soles still at local y=0. Rope exiting the
  card is the one allowed border break: rope must either terminate in
  the wrap loop + a short tail inside the card, or be drawn as a world
  line in scene space — a rope clipped mid-card with border around the
  cut end reads as a mistake.
- Back-silhouette card: shrink to scale 1.0 and offset z only, or give
  it the same white silhouette; dark must not peek beyond white.

## 8. Code-ready snippets (proposals — not applied)

### 8.1 Shared posed anchors: post accessories inside bone transforms

The root fix: `make()` must reuse `bodyFront`'s posed geometry instead
of recomputing rest geometry. Minimal version — export anchors from
toon.ts and pass a `post` that receives them:

```ts
// toon.ts — bodyFront returns posed anchors (design units, final canvas space)
export type Anchors = {
  hip: P2; waist: P2; neck: P2; headC: P2; chin: P2; crown: P2;
  H: Blob; hp: P2[]; tp: P2[]; tcx: number; torsoBot: number;
  shL: P2; shR: P2; elL: P2; elR: P2; wrL: P2; wrR: P2;
  kneeL: P2; kneeR: P2; ankL: P2; ankR: P2;
  upperRot: number; headRot: number; // radians, about hip / neck pivots
  u: number; HH: number; W: number;
};
// inside bodyFront: after computing arms/legs/head, return anchors with
// every point already mapped through p.rot-equivalent rotation
// (rotAbout(pt, A, [300, hipY]) for upper body, head pts additionally
//  rotAbout(pt, headTilt+neckPitch, neckPivot)).
```

```ts
// cast.ts — camelDriver post draws in posed space; design unchanged
(c, A) => { const { p, u } = c;
  // torso-attached: clip to POSED tp (belt + diamonds follow bend/fat)
  p.clip(A.tp, () => { /* diamonds + red belt, same offsets from A.torsoBot */ });
  // head-attached: rebuild cap/beard from POSED head blob, rotate about neck
  p.rot = [A.headRot, A.neck[0], A.neck[1]];
  beardAt(p, A, "#2a2022", 1.15, 1.05);            // jaw-anchored, §2
  const cap = topCapFrom(A.hp, A.crown[1] + 0.40 * A.HH, 1.10, A.headC);
  capDraw(...); /* red band + wrap strokes clipped to cap, as today */
  p.rot = null;
  // hand-attached props: §8.2
}
```

### 8.2 Staff + rope from wrist anchors; two-segment arms

```ts
// staff: grip = right wrist; angle from pose (planted brace / cane swing)
const grip = A.wrR, ang = staffAngle(opts);        // rad from vertical
const dir: P2 = [Math.sin(ang), -Math.cos(ang)];
const at = (d: number, side = 0): P2 =>
  [grip[0] + dir[0] * d + side * Math.cos(ang) * u,
   grip[1] + dir[1] * d + side * Math.sin(ang) * u];
p.band([at(-20 * u), at(250 * u)], "#d9b070", 5 * u, 1.5 * u, "round");
p.stroke([at(250 * u), at(262 * u, 30), at(232 * u, 34), at(226 * u, 16)],
         5 * u, "#d9b070");                        // crook, rigid with shaft
p.dot(grip[0], grip[1], handR);                    // hand OVER shaft = grip

// rope: left wrist -> camel anchor, sag by tension, wrap loop at hand
const sag = (1 - pull) * 18 * u + 2 * u;
const mid: P2 = [(A.wrL[0] + ropeEnd[0]) / 2, (A.wrL[1] + ropeEnd[1]) / 2 + sag];
p.line(curve(A.wrL, mid, ropeEnd, 16), "#c9a86a", 4.2 * u); // Pen.line = ink rim
for (let k = 0; k < 2; k++)                        // wrap loop reads as grip
  p.ell(A.wrL[0], A.wrL[1], (7 + k * 3) * u, (5 + k * 2.4) * u, null, 2.2 * u);
p.dot(A.wrL[0], A.wrL[1], handR);

// arms: replace curve() smoothing with jointed segments (elbow must read)
const drawArm = (a: Arm) => {
  p.stroke([a.pts[0], a.pts[1]], armW, armCol);
  p.stroke([a.pts[1], a.pts[2]], armW * 0.92, armCol);
  p.dot(a.pts[1][0], a.pts[1][1], armW / 2, armCol);   // elbow joint
  p.dot(a.pts[2][0], a.pts[2][1], handR);              // wrist/hand, fat-aware
};
```

### 8.3 White border silhouette pass + padded canvas

```ts
// characters3d.textureFor: pad 36 design units each side
const PAD = 36, DW = 600 + 2 * PAD, DH = 1000 + 2 * PAD;
cv.width = DW * k; cv.height = DH * k;
g.setTransform(k, 0, 0, k, PAD * k, PAD * k);
// 1) draw character (WITHOUT ground shadow) to offscreen `src`
// 2) silhouette: sil = white copy via globalCompositeOperation "source-in"
// 3) stamp sil at 16 offsets on circle r = 3.5u·k, then draw src on top
// 4) draw ground shadow last, under/over border but never bordered
const R = 3.5 * 2.36 * k;
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * Math.PI * 2;
  g.drawImage(sil, Math.cos(a) * R, Math.sin(a) * R);
}
g.drawImage(src, 0, 0);
// cardGeo must match: PlaneGeometry(DW*SU, DH*SU), soles (975+PAD) at y=0
```

### 8.4 Cache key + activity wiring

```ts
const key = [id, hiRes ? "H" : "L", opts.expr ?? "", opts.mode ?? "",
  q(opts.phase, 1/24), q(opts.look, 0.25), opts.blink ? "b" : "",
  q(opts.tilt, 1.5), q(opts.headTilt, 1.5), q(opts.wave, 0.25),
  opts.facing ?? 0,
  q(opts.bend, 2), q(opts.neckYaw, 0.1), q(opts.neckPitch, 3),
  q(opts.carry, 0.1), q(opts.reach, 0.1), q(opts.fat, 0.1),
  q(opts.pull, 0.05), opts.ropeDir ?? 0, q(opts.stride, 0.1),
].join("|");
```

```ts
case "camelDriver": {           // replaces tilt-only fake pull
  const cyc = ((frame + s.phase) % s.cycle) / s.cycle;
  const pull = cyc < 0.25 ? easeOut(cyc / 0.25) * 0.15      // reach
    : cyc < 0.46 ? 0.15 + 0.85 * easeOut((cyc - 0.25) / 0.21) // haul
    : cyc < 0.71 ? 1                                          // hold
    : 1 - easeInOut((cyc - 0.71) / 0.29);                     // re-grip
  opts.pull = pull; opts.ropeDir = -1; opts.fat = 0.45;
  opts.mode = "stand"; opts.expr = pull > 0.85 ? "pained" : reacting ? "neutral" : "stern";
  break;
}
```

`FrontOpts` additions: `pull?: number; ropeDir?: -1 | 1;` (bend/neckYaw/
neckPitch/carry/reach/fat already declared — implement them per §4–7).

## 9. Extra detail (same design, more craft — lock: "aur zyada detail")

All inside existing palette/silhouette, all bone-attached & clipped:

- **Turban**: 2 extra wrap fold strokes following cap curvature, stitch
  ticks on red band (every 9u, `#8a2430`), soft shade crescent already
  via capDraw — add fold shadow under band lower edge.
- **Beard**: 5 strand strokes clipped to beard polygon (`#171114`,
  1.4u), following jaw→tip direction; moustache stays above beard notch.
- **Jacket**: existing 2 fold lines + cuff bands at both wrists
  (`#4a3426`, 6u wide, on forearm bone), collar V at neck (shade of
  jacket), belt knot at left hip + two short hanging ends (waist bone,
  swing lag ±3° in walk/pull — root rigid at knot).
- **Hem diamonds**: inner dot `#c0353a` per diamond, stitch line above.
- **Boots**: cuff band + sole line; heel/toe dots for walk roll (§5).
- **Staff**: 3 wood-grain strokes along shaft, grip wrap rings
  (4 rings `#8a6a42` at grip ±8u), crook inner shade stroke.
- **Rope**: twist ticks every 14u along rope (short diagonal strokes,
  darker `#a8843f`), frayed tail 12u past wrap loop.
- **Hands**: keep ink dot (locked style) but fat-aware radius; add
  thumb tick on grip hands only (small dot offset toward prop).

## 10. QA extremes — pass criteria

Render sheet frames at each extreme; measure in design units.
Gap/offset tolerance ≤2u unless stated; border ≥7u continuous, canvas
margin ≥10u (rope exit excepted, §7); feet sole y=975±2 when planted,
zero foot slide between consecutive frames in stance/pull.

| # | Pose | Params | Must verify |
|---|---|---|---|
| Q1 | Rest/sheet | tilt −4, headTilt 2, facing −1, fat 0.45 | turban centred on head (≤2u), beard notch clears mouth, staff grip = hand centre |
| Q2 | Pull reach | pull 0, ropeDir −1 | rope sag ≈20u, front knee ≈34°, staff tip planted |
| Q3 | Pull haul | pull 1 + tremble peak | lean away from rope (sign §4), back knee ≈61°, rope sag ≤3u, expr pained, border intact at crook |
| Q4 | Pull mirror | pull 1, ropeDir +1 | whole pose mirrors, staff/rope hands swap roles cleanly, no turban flip artefact |
| Q5 | Walk contacts | stroll phase 0 / 0.5 | staff tip y=975±3 on R contact, lifted ≥14u mid-swing, rope hand steady, head bob absorbed |
| Q6 | Walk passing | stroll phase 0.25 / 0.75 | swing knee flex visible (≥55°), foot pitch toe-up→pointed, no leg-through-rope |
| Q7 | Carry lift | carry 0.5 | hands under load, staff on back diagonal, knees +12°, no hand-load gap |
| Q8 | Carry chest | carry 1 | elbows ≈105°, load at chest, beard tip clears load ≥6u |
| Q9 | Neck yaw | neckYaw ±0.75, ±1 | turban/beard/face move as one; far wrap compresses; mouth stays in beard notch |
| Q10 | Neck pitch | +35° / −30° | beard–belt gap ≥60u down; neck wedge visible up; turban band ∥ brow |
| Q11 | Bend extremes | bend +40 / −25 with pull 0 | accessories follow squash; torso width preserved (§7); feet planted |
| Q12 | Fat extremes | fat 0 / 0.45 / 1 | turban still sits on head at fat 1; belt/diamonds on torso; arm/hand widths scale |
| Q13 | Border audit | Q3+Q5+Q9 frames, dark bg | white border continuous incl. crook & wrap loop; no internal white lines; shadow unbordered; back card not peeking |
| Q14 | Cache audit | sweep pull 0→1 in 0.05 steps | 21 distinct textures, no stale pose; cache ≤260 entries still holds |

Workflow reminder (lock): updated sheet with pull/walk/carry/neck poses
+ fat 0.45 + white border goes to Ustad Ji for approval **before** any
video render; render on 20 machines only.
