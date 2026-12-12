# Astronomer — Rig Detail (character-detail agent)

Approved design **unchanged**: seed 25, adult build, deep-blue star robe
(`jacket #233a7a`, pants `#4a3a7a`, boots `#2a2330`), pale hood/veil
(`#eee9f7`), grey moustache `#cfcad8` + beard `#d8d4e4` (len 0.6, wid 0.9),
purple collar `#7a4bd0`, six gold stars `#f0c040` clipped to torso, gold
astrolabe staff (`#d9a82e`) in right hand with ring disc (outer `#f0c040`
r=40u, inner `#233a7a` r=27u, gold star r=14u), `expr: "neutral"`.
Everything below is attachment/detail only — no redesign, no recolour,
no proportion change at rest pose.

Sources read: `cast.ts` astronomer (lines 136–142) + `make/beard/star/
hands` helpers, `toon.ts` (`bodyFront`, `FrontOpts`, `headBlob`, `Pen`),
`CHARACTER_STYLE_LOCK.md` (FULL HUMAN RIG), `RIG_QA.md` extremes.
Note: `FrontOpts` already declares `bend/neckYaw/neckPitch/carry/reach/
fat/armSwing/stride`, but `bodyFront` does not consume them yet, and
`cast.ts make()` draws `pre`/`post` in static design coordinates with
`p.rot = null`. So today **every** astronomer accessory is screen-fixed
while the body/head move under it. That is the core fix list below.

## Rest geometry (seed 25, design units, 600×1000, soles y=975)

Computed from `headBlob(25, 118)`: W=236, u=2.36, HH≈222.5, Ta≈89.1,
crown≈196, hc≈308, chin≈419, torsoBot≈664, hipY≈637.
hR≈(416, 650), hL≈(184, 650). Hood ellipse centre (300, 330),
rx≈142, ry≈136 → x 158–442, y 194–466. Collar centre (300, 446),
rx≈90, ry≈20. Beard tip y≈444 (just below chin, over collar top).
Staff x≈440, band y 702 → −58; **disc centre y≈−152, disc top y≈−247**,
disc right edge x≈534.

⚠️ **Canvas clip (critical, pre-existing):** the astrolabe disc sits
247 units above the 600×1000 canvas top, so in the `characters3d.ts`
600×1000 texture it is cut off (the character sheet already compensates
with scale 0.8 + dy 86 for astronomer). Approved design must not shrink;
fix by padding, not by shortening the staff: render astronomer into a
taller card (e.g. design y-offset +280, height 1280, soles still mapped
to ground) or give the shared card top headroom ≥ 280 units. White
border (below) needs a further ~14 units beyond disc top.

## Bone map

Shared skeleton (root/hips → waist → chest → neck → head; shoulder →
upper arm → elbow → forearm → wrist → hand ×2; hip → thigh → knee →
shin → ankle → foot ×2). Astronomer attachments:

| Part | Parent bone | Anchor / pivot (rest, design units) | Notes |
|---|---|---|---|
| Hood/veil back ellipse | head | centre (300,330) rel. head centre (300,308): offset (0, +22) ≈ (0, +0.10·HH); rx=1.20·H.a, ry=1.22·H.b | Drawn in `pre` (behind head). Must inherit head transform incl. neck pitch/yaw/tilt + bend; veil bottom (y≈466) overlaps collar — keep draw order hood → head → beard → collar so pitch-up never opens a neck gap |
| Hood front rim (detail add) | head | arc over crown, same ellipse scaled 1.20/1.22, front edge at hc−5u…hc+0.3·HH on both sides | Current code has a dead 2-point `poly(..., null, 0)` (no-op) where a rim was intended. Add thin `#eee9f7` rim band + ink edge + 3 fold strokes down each side of the face — detail only, same silhouette |
| Beard | head (jaw) | `beard(c,"#d8d4e4",0.6,0.9)`, pivot at jaw (300, hc+30u≈379), tip y≈444 | Child of head; add 3 strand strokes + slight gravity lag ≤3° on bend/walk (secondary, never detach at jaw line) |
| Moustache | head (face) | outfit `moustache #cfcad8`, drawn by `faceFront` | Already head-attached via face; keep above beard top edge in all pitch poses |
| Star robe stars ×6 | chest/torso | clipped to `tp`; positions (x·Ta, chin+y·HH): (−0.5,0.20,7u) (0.4,0.35,9u) (−0.2,0.55,6u) (0.5,0.70,7u) (−0.6,0.80,8u) (0.05,0.90,6u) | Must clip to the **posed** torso blob (bend/fat/twist), not static `tp`. Detail add: tiny 4-point sparkle + dot between stars, same gold, inside same clip |
| Purple collar | chest | ellipse (300, chin+0.12·HH≈446), rx=0.38·W≈90, ry=0.09·HH≈20 | Chest child; beard tip overlaps its top centre — collar drawn after beard. Detail: gold crescent clasp at centre front (matches astrolabe), 2 fold ticks |
| Astrolabe staff | right wrist/hand | grip at hR (416,650); shaft from grip+22u (butt) to grip−300u, disc centre grip−340u, all at x = grip+10u today | See grip fix below. Disc is rigid child of shaft; add detail: 8 tick marks on ring, 2 inner orbit rings, hanging plumb dot — all in disc local space |
| Sleeves/cuffs (detail add) | upper arm / forearm | wide robe sleeve following arm segments, cuff at wrist | Robe reads better with volume; cuff must not cover grip fingers/dot |
| Boots | ankle/foot | outfit boots `#2a2330` | Foot roll heel→toe per lock |

## Detach risks (current code, ranked)

1. **Disc clipped off-canvas** (above): top −247; white border impossible
   until card padded. Also disc right edge 534 + border 14 = 548 < 600 OK;
   hood left 158 OK; staff butt 702 OK.
2. **Grip gap:** staff shaft x = hR.x + 10u; hand dot r=5.5u, shaft
   half-width incl. rim = 4u → edges at hR.x+5.5u vs hR.x+6u: a ~0.5u
   (≈1.2px) visible gap — the staff floats beside the hand, held by
   nothing. Fix: shaft through grip point (offset ≤2u), hand dot drawn
   **over** shaft, plus 2 finger arcs wrapping shaft. Grip lock is
   non-negotiable per style lock.
3. **Static `pre`/`post`:** hood, beard, stars, collar, staff all drawn
   at rest coordinates with `p.rot=null` after `bodyFront`. Any
   `tilt/headTilt/phase/facing/bend/neckPitch` moves head/body but not
   accessories → hood slides off crown, beard floats, stars stay while
   torso sways, staff ignores hand swing/bob. All must move into bone
   local space (snippets below).
4. **Hood vs neck pitch-up:** hood is one back ellipse; pitching head up
   (−20°) rotates face/beard up but static hood stays → forehead/veil
   gap at crown, veil bottom digs into collar. Hood must pitch with
   head around neck base (300, chin≈419), veil tail lagging ≤4°.
5. **Beard vs collar on bend:** beard (head) and collar (chest) separate
   when neck pitches down over chart while chest bends less; keep beard
   tip overlapping collar by ≥8u at bend 45° + neckPitch +25°, else a
   skin/robe gap opens at throat.
6. **Stars clip mismatch under fat/bend:** stars clip to static `tp`
   from `make()`; if `fat` widens torso in `bodyFront`, clip and body
   disagree (stars cut early / robe edge unstarred). Single source:
   posed torso blob returned by rig, used for fill, clip, ink ring.
7. **Walk:** right hand swings (hang ±sw) and body bobs, staff static →
   grip separates every step; staff butt (y≈702 at rest) must not stab
   ground plane when bob lowers body ~2.5% (≈21u) — butt clears soles
   (975) easily, but if staff planted (walk-with-staff, below) tip
   contact must be phase-locked, no slide.
8. **Facing/yaw:** `facing` shifts cx by 3u and head asym, but hood/
   beard/staff x are fixed at 300/hR → asymmetric slide. Hood centre x
   must follow head centre; staff stays in right hand on both facings
   (never mirror to left hand — approved silhouette).
9. **White border:** none exists yet. Border must wrap hood + disc +
   staff + robe as one silhouette, 8–14px design space, continuous in
   the concavities (between staff and hood, under disc, beard/collar
   notch). Implement as silhouette dilation pass over final alpha
   (draw character to offscreen, stamp offset copies in white behind),
   not per-shape strokes (those double up inside silhouette).

## Pose parameters

Defaults = approved rest. Ranges per `RIG_QA.md`; astronomer acting:

| Pose | Params | Attachment checks |
|---|---|---|
| Idle star-watch (sheet/activity) | `mode:"stand"`, `neckPitch:-14`, `neckYaw:±10` slow, `look:±0.5`, `headTilt:-5`, blink normal, `expr:"neutral"`→`"relief"` on react | Hood pitches with head, veil tail settles on collar; beard lifts off collar ≤ overlap rule; disc still fully in padded card |
| **Neck pitch up at stars (hero)** | `neckPitch:-20` (QA extreme), `bend:-4` (slight back-arch), chest follows −6°, `look` up (needs `lookY:-1` — `look` is horizontal only today; add `lookY` or reuse pitch to slide eyes up 3u), right `reach:0.4` raising staff/disc toward sky | No crown/veil gap; moustache/beard stay on jaw; collar stays on chest (throat skin wedge ≤6u, covered by beard); staff rotates about grip, disc does not detach from shaft |
| **Bend over chart** | `bend:35` normal / `45` deep, hips back, knees 20–30°, `neckPitch:+18` (total gaze down), left arm down to chart edge, right hand keeps staff grip with shaft planted vertical (butt on ground beside right foot), `expr:"neutral"`, blink slow | Waist+hip bend (not sprite tilt); hood/beard/collar/stars all follow; beard tip may touch chart — no clip through chart plane; staff vertical in world while body bends (grip slides along shaft ≤30u, fingers stay wrapped — grip point moves, hand never leaves shaft) |
| **Walk (staff as walking staff)** | `mode:"march"/"stroll"`, `phase` 0/0.25/0.5/0.75, `stride:0.85` (elderly, careful), right `armSwing:0.15` (staff arm near-still), left arm swing opposite legs ±30°, elbow bend 15–25°, bob 2–3%, lean 5°, `neckPitch:-6` (glancing up between steps) | Staff tip plants at right-foot contact (phase 0.5), lifts/swings through passing; no foot slide; hood/beard bob **with** head (no independent bounce); disc sway ≤3° lag, ring ticks rigid |
| **Carry astrolabe (two-hand)** | `carry:0.85` (hands together at chest), staff diagonal ~35° across body, left hand grips shaft 90u above right hand, disc up-left clear of hood, `bend:6`, elbows out, lean away from weight 5° | Both hands on shaft at all times (two grip locks); disc clear of hood silhouette by ≥10u (border concavity readable); stars/collar not covered by shaft crossing — shaft drawn over robe, under beard |
| Point/teach | `reach:1` right arm up-out, staff raised, `neckYaw:+20` toward disc, `expr:"smile"` | Shoulder 120–150° test; sleeve cuff follows forearm; disc + border inside padded card top |

Fat volume: astronomer is adult build (tw 0.8) — robe must still read
fat/rounded per lock: `fat:0.35` recommended test value (wider torso/
dress blob, thicker limbs/hands, slightly wider head) **provided** rest
silhouette on sheet still matches approved design (hood rx, collar,
star layout scale with Ta). Volume preserved in bend (no pinch at
waist); two-tone shading crescent moves with posed torso/head; hood
gets its own shaded crescent (currently flat `#eee9f7` fill — add
`shadedFill` with `mul(col,[0.86,0.86,0.92])` shadow, same base colour).

## Snippets (proposed rig wiring, design unchanged)

```ts
// cast.ts make(): accessories draw in bone space, not static coords.
// Rig returns posed anchors from bodyFront: head (pivot=neck base),
// chest, torsoPts (posed), handR/handL + wrist angle.
const c = rigCtx(p, o, opts);           // replaces static Ctx geometry
// hood/veil — head child, behind head:
withBone(p, c.head, () => {             // translate/rotate about neck base
  p.ell(0, -0.10*HH + 22, H.a*1.2, H.b*1.22, "#eee9f7", ow); // local coords
  hoodRimAndFolds(p, H, u);             // detail: rim band + fold strokes
});
bodyFront(p, o, { ...ex, ...opts, seed, light });  // head/face/moustache
withBone(p, c.head, () => beardLocal(p, "#d8d4e4", 0.6, 0.9));
withBone(p, c.chest, () => {
  p.clip(c.torsoPts, () => starsAndSparkles(p, Ta, HH, u)); // posed clip
  collarWithCrescentClasp(p, W, HH, u);
});
// staff — right-hand child, grip lock (fixes 0.5u float gap):
withBone(p, c.handR, () => {            // origin = grip, rot = wrist/shaft angle
  p.band([[0, 22*u], [0, -300*u]], "#d9a82e", 5*u, 1.5*u, "round");
  astrolabeDisc(p, 0, -340*u, u);       // rings r40u/27u, star r14u, ticks
  p.dot(0, 0, 5.5*u); fingerArcs(p, u); // hand OVER shaft = grip reads
});
```

```ts
// activity opts (characters3d astronomer case)
opts.neckPitch = -14 + 6*Math.sin(TAU*t);   // star-watch, peaks -20
opts.lookY = -0.8;                          // new: gaze up with pitch
opts.bend = -4*Math.max(0, Math.sin(TAU*t));
opts.fat = 0.35;                            // robe volume, sheet-checked
// walk variant: opts.mode="stroll"; opts.stride=0.85;
//   opts.armSwingR=0.15 (per-arm swing; right arm holds staff)
// carry variant: opts.carry=0.85; staffAngle=35deg; leftGrip=+90u on shaft
```

```ts
// white border: silhouette pass after full character draw
drawWithWhiteBorder(g, 11, (gg) => CAST.astronomer(new Pen(gg), opts));
// stamp alpha silhouette in white at 16 offsets radius 11 (design units)
// behind colour pass; card padded +280 top so disc+border never clip.
```

## QA extremes (astronomer-specific, from RIG_QA table)

- [ ] Head tilt ±25°, neck yaw ±35°, neck pitch −20°/+25° (torso fixed):
      hood, beard, moustache move as one with head; no crown gap, no
      veil/collar intersection flicker, beard tip overlaps collar ≥8u.
- [ ] Waist bend 30°/45°/60° + neckPitch +25° (chart): stars stay
      clipped inside posed robe, collar on chest, staff grip locked,
      beard does not clip chart, fat volume not pinched.
- [ ] Bend −10° + neckPitch −20° + reach 1 (sky point): disc + white
      border fully inside padded card; sleeve/cuff attached; throat
      wedge covered.
- [ ] Walk phases 0.00/0.25/0.50/0.75, stride 0.85 & 1.0: opposite
      leg swing, knee 40–70° swing-through, ankle roll, left arm
      counter-swing, right staff arm near-still, staff tip plant at
      contact with no slide, hood/beard/disc bob with body only.
- [ ] Carry 0→1 sweep + lift: both grips never leave shaft; disc–hood
      clearance ≥10u; lean-away 5–8°; elbow ≤130°, wrist ±30° grip held.
- [ ] Shoulder raise 150°, elbow 10°/130°, knee 90° deep-bend test:
      no limb/accessory separation, border continuous in concavities
      (staff–hood, under-disc, beard–collar).
- [ ] Fat 0 / 0.35 / 0.6 sheet comparison: approved silhouette kept at
      chosen value; stars/collar/hood scale with torso; shading volume
      reads in bend and yaw (not flat card, face in ±40° residual).
- [ ] Border 8–14px even all round incl. disc, staff butt, hood;
      padding ≥ border width to every card edge in every pose above.
- [ ] Facing −1/0/+1 + camera residual ±40°: hood centred on head,
      staff remains right-hand, face readable, back never to camera.
