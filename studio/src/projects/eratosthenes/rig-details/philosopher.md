# Philosopher — rig detail (approved design unchanged, more detail)

Scope: `CAST.philosopher` in `cast.ts` (seed 15) on the shared `bodyFront`
rig in `toon.ts`, under `CHARACTER_STYLE_LOCK.md` (full human rig, bone-
attached accessories, fat volume, white little border, face-turn with
camera). This file is the per-character contract: bone map, detach risks,
pose params, integration snippets, QA extremes. It does **not** redesign
him. Sheet approval still gates any render; render is 20 machines.

## 1. Approved design — locked, do not change

| Item | Locked value (cast.ts) |
|---|---|
| Build / seed | `build:"kid"`, seed `15` — short old man: `a=112, torso=0.85, legs=1.0, tw=0.72`. Do **not** "fix" to adult/stout; his shortness is the silhouette. Fat volume comes from the `fat` param (§7), not a build swap. |
| Colours | jacket `#c9c2b0` (pale stone), pants `#8a7a60`, boots `#6a4a2a`, skin `SKIN #ffe2c2`. No hat, no dress, no sash/belt, no moustache. |
| Hair | White puffs `#f4f1ea`: `puffs(c, "#f4f1ea", 11, 19u, 150, 390, 1.02)` — 11 scallops r=19u on the head ellipse ×1.02, 150°→390° (sides + crown + low right), drawn in `pre` (behind head). |
| Beard | `beard(c, "#f4f1ea", 0.55, 0.9)` — short/wide white beard, gradFill + ink 0.85·ow, drawn in `post` (over torso). |
| Glasses | Two ink circles r=11u at `300±13u, hc`, stroke 2.2u, bridge `300±2u` at `hc`. Exactly over the `faceFront` eyes (ex=13u, ey=hc) **only** at facing=0, yaw=0, pitch=0, fat=0, bend=0. |
| Prop | Measuring pole in right hand: vertical band `#f4efe6`, w=6u, rim=1.6u, round cap, from `hR+[6u,+24u]` to `hR+[6u,-300u]`; 9 red ticks `#c0353a`, 3u stroke, diagonal `[-3u,-8u-32ku]→[+3u,-20u-32ku]`, k=0..8. |
| Expression | `expr:"neutral"` (lid eyes, dash mouth). Blink/look may animate; expression identity stays neutral/thinking. |
| Hands | `hands(c)` ink dots r=5.5u at `hR/hL`, drawn last in `post` (over pole = grip read). |

Rest geometry (600×1000, soles 975, u=W/100=2.24, HH≈216.5):
`crown≈358, hc≈466, chin≈575, hipY≈733, torsoBot≈759, Ta≈76`,
`hR≈[401,800], hL≈[199,800]`, pole x≈414, top y≈128, butt y≈853
(122 units clear of the sole — it is a *carried measuring staff*, not a
ground-planted staff; do not lengthen it to reach the ground),
puff crown top y≈313, puff side reach x≈457, beard tip y≈590
(≈16 below chin), beard half-width ≈87 (head a=112).
Pole is the tallest element (top 128, well above crown 358) and the
rightmost (x≈414+rim) — it, not the head, sets top/right padding and
white-border extent.

More-detail additions allowed (same design, finer read — §8): puff inner
curl arcs + per-puff shade crescent, beard strand strokes, glasses temple
arms + nose pads + lens glint, pole end caps + grip wrap + tick numerals/
dots, jacket fold lines already in `make()` stay. No new colours, no new
accessory, no costume change.

## 2. Bone map (philosopher instance of the shared rig)

Parent → child; every accessory inherits its bone transform, never drawn
in raw canvas coordinates (style lock). Pivots in design units at rest.

```
root (sole 975, ground shadow)
└─ hips        pivot [cx0, hipY≈733]        tilt+sway+bend*0.5 rotate here (A)
   ├─ hipL/R   [cx0∓(15+6·fat)u, hipY] → thigh → knee (leg2 IK) → shin
   │           → ankle [fx, 971-up] → foot/shoe (footStroke, pitch in swing)
   └─ waist/spine (bend squash: chin/hc lower, cx0 shifts -sin(bend)·20u)
      └─ chest/torso blob (Ta≈76·(1+0.38fat)·viewerK, egg 0.12+0.12fat)
         ├─ shoulderL/R [tcx±0.85·Ta, chin+0.12HH]
         │   → upper arm → elbow → forearm → wrist/hand (handR=5.5u·(1+0.25fat))
         │   ├─ handR ── GRIP ── measuring pole (grip 24u above butt, 300u below top)
         │   └─ handL ── free (counter-swing / think gesture; no prop)
         └─ neck  pivot neckBase=[cx0, chin+0.08HH]  (headTilt + pitch·0.45 roll here)
            └─ head  centre [headCx=cx0+yaw·9u, hcEff=hc+sin(pitch)·0.13HH]
               ├─ hair puffs ×11   (anchor: head ellipse ×1.02, behind head blob)
               ├─ beard            (anchor: jaw, top edge hc+30u, tip hc+55u)
               ├─ glasses          (anchor: eye line hc, centres ±13u, r=11u)
               └─ face             (eyes ±13u about fx, brows hc-20u, mouth hc+20u)
```

Bone rules specific to him:

- **Head children move as one rigid set** under neck yaw/pitch/tilt,
  waist bend, walk bob and sway — puffs, beard, glasses, face. Relative
  offsets (glasses↔eyes, beard↔mouth, puffs↔crown) are invariant; only
  the §6 foreshortening terms may change them, and they must change for
  glasses/beard/puffs *together with* the face, by the same yaw/pitch.
- **Pole is a hand child with damped rotation** (§5): grip point is
  locked to handR; pole angle follows gravity, not forearm angle.
- **Costume** (jacket blob, fold lines, buttons) is chest/waist child;
  beard tip overlaps jacket top in bend/pitch — beard stays *in front*
  (post layer), never sinks behind the torso ink ring.
- **Draw order to preserve**: puffs (pre, behind head) → legs → arms
  behind torso → torso → head blob → face → beard → glasses → pole →
  hand dots. Pole in front of right arm/torso edge, behind hand dot.
  If pole moves into the rig draw, keep exactly this sandwich.

## 3. Detach risks — current cast.ts vs rig (ranked, all must be fixed)

Root cause: `make()` in cast.ts builds `Ctx` from **static** rest
geometry (`torsoBot=975-legs·HH`, no bob, `p.rot=null` for pre/post),
while `bodyFront` moves the head/hands with bob, sway, tilt, bend,
neckYaw/Pitch, fat, carry/reach, arm swing. Every philosopher accessory
is therefore anchored to where the body *was*, not where it *is*.

1. **CRITICAL — bend**: bend=28° lowers `hc` by ≈27 units and shifts
   `cx0` by −sin(28°)·20u ≈ −21 units; bend=40° lowers hc
   ≈53, bend=60° ≈114. Puffs/beard/glasses stay at rest → whole hair/
   beard/glasses set floats a quarter-to-half head above the face.
   Bend-think (§6) is unusable until head accessories take the head
   transform.
2. **CRITICAL — neck yaw/pitch**: rig moves face to
   `headCx+yaw·12u`, `hcEff+sin(pitch)·0.17HH` and foreshortens head
   (a·(1−0.07|yaw|), W·(1−0.1|yaw|)); glasses/beard/puffs do not move.
   yaw=0.55 already puts eyes ≈15 units from lens centres (lens r=25);
   pitch=20° drops features ≈13 units below the glasses. Glasses detach
   first, beard second.
3. **HIGH — facing**: even static, `faceFront` slides eyes to
   `300+7u·facing±13u` and mouth to `300+8u·facing`; glasses/beard stay
   centred on 300. facing=±1 ⇒ lenses 7u≈16 units off the eyes. Any 3/4
   camera shot breaks the glasses today.
4. **HIGH — pole grip / double hand**: rig right hand swings
   (`hang(1,sw)`: hand pulls in 15u·fp, rises 10–17u) and bobs; cast
   pole + `hands(c)` dot stay at static `hR`. Result: pole floats beside
   the arm and **two** right-hand dots (rig dot at swung hand, cast dot
   at grip). Same on the left at smaller amplitude.
5. **HIGH — walk bob/sway**: stroll bob ±9.3, march ±15.4 units;
   sway 1.0°/1.6° about hips moves head ≈5–7 units laterally. Head
   accessories and pole do not bob → visible swimming against face/grip
   every step, worst at contact (phase 0/0.5, bob lowest).
6. **MEDIUM — fat**: fat=1 grows head a×1.10, torso Ta×1.38, limbs
   ×1.5–1.55, hand ×1.25, eye spacing via W; cast puffs (×1.02 of rest
   ellipse), beard width, glasses ±13u, pole x at rest hR all stay →
   puffs swallowed by the bigger head, lenses inside the eyes, grip
   inside the wider torso/arm. Fat must scale the accessory anchors
   with the same fatK (§7).
7. **MEDIUM — carry/reach/wave conflict**: `carry>0` brings both hands
   to waist/chest, `reach≠0`/`wave` moves the right hand up/out — pole
   stays vertical at rest hR, detached in mid-air. For philosopher
   these params are **forbidden while pole is held** (§5/§6); if a shot
   needs reach/wave, pole must be planted/leaning in the scene first
   (separate prop state), never silently detached.
8. **MEDIUM — knee at contact**: `leg2` segments are 0.53+0.53=1.06×rest
   length ⇒ IK knee sits ≈41 units outward even planted/standing.
   Reads bow-legged, violates lock ("contact par taang taqreeban
   seedhi"). Philosopher slow walk needs contact knee offset ≤12 units:
   segment sum ≈1.01–1.02×rest (0.505–0.51 each) *or* hip height raised
   so planted leg is near-straight; swing flex then comes from lift.
   Shared-rig change — verify against whole cast sheet, not him alone.
9. **LOW — white-on-white**: puffs/beard/pole are near-white `#f4f1ea/
   #f4efe6`; white border (§7) against them reads only via the ink
   outline. Border must follow puff scallops and pole, not a smooth
   hull, or scallops merge into the border and hair read is lost.
10. **LOW — beard/mouth**: mouth at hc+20u, beard top inner edge
    ≈hc+33u — 13u gap at rest. Pitch-down foreshortening must not close
    it (mouth swallowed by beard) nor open it (chin skin strip).

Fix direction (integrator): `bodyFront` (or a shared `rigAnchors(opts,
outfit, seed)`) returns the solved anchors — head centre/rotation/
foreshorten, eye line, jaw, handR/handL world points, hipY, cx0 — and
`make()` passes them in `Ctx`; pre/post draw under `p.rot` = head
transform (puffs/beard/glasses) and pole under grip transform. Do not
re-derive bob/bend/yaw maths inside cast.ts; single source in toon.ts.

## 4. Slow walk (his gait: old, careful, thinking while walking)

- `mode:"stroll"`, phase advance slow: full cycle ≈1.6–2.0 s
  (phase += dt/1.8), `stride:0.55–0.7`, `lift:38–48`
  (swing lift = lift·0.55·stride ≈ 12–18 units — feet skim, no march
  bounce). `armSwing` global is the wrong knob (it damps both arms);
  required per-arm: **right arm locked to grip** (`hang(1, 0)` fwd=0,
  elbow soft), **left arm counter-swing at 0.4–0.5×** (`hang(-1,-sw·0.45)`).
  Until per-arm swing exists, `armSwing:0.35` + pole parented to the
  actual hand is the acceptable fallback — grip never breaks either way.
- Knee: swing-through flex clearly visible (knee pushes out/forward with
  lift, `leg2` pole term), contact near-straight per risk 8. Ankle/foot
  pitch toe-up→plant already in rig; keep amplitude small at this lift
  (no clown toe). Planted foot must not slide in world space — front
  view: fx excursion is only ±6u·stride; check against ground shadow.
- Bob: stroll ±9.3 is too bouncy for him at slow phase; target effective
  bob ±4–6 (stride-scaled bob or lift-linked), head stabilised: neck
  pitch counter ±2° against bob so glasses line stays level, puffs/
  beard ride the head exactly (no lag — style lock: no accessory lag).
- Lean: `tilt:1.5–3` forward + bend 4–8 constant (old-man stoop),
  sway from rig. Pole stays world-vertical ±2° pendulum, butt clear of
  ground, ticks readable — pole must not stab the ground each step.
- Blink slow (lid 0→1→0 over ~0.18 s every 3–5 s), `look` toward travel/
  shadow side ±0.4. Expression neutral.

## 5. Carry pole (one-hand staff carry — the only carry for him)

- Grip: handR centre on pole axis at 24u above butt / 300u below top;
  hand dot drawn **over** pole, grip wrap band under dot (§8). Gap
  tolerance: 0 — dot centre within 1u of pole axis every frame.
- Pole angle: world-vertical + damped lag:
  `poleDeg = clamp(0.12·bend + 2·sin(2π·phase), -4, 6)` — never rigid to
  forearm/bend. Reason: 300u lever above grip; rigid bend=28° would
  sweep the top ≈300u·sin28° ≈ 315 units and clip canvas/border.
  Butt (24u lever) may swing ±10 units; top stays near x≈414.
- Elbow: soft bend, forearm near-vertical, upper arm hanging — the
  `hang(1,0)` pose. Shoulder must not shrug as pole bobs; bob is taken
  at knees/hips, grip height follows hand (pole bobs with him, ±bob).
- `carry` param: **do not use** for the pole (it is a two-hand waist/
  chest carry; hands meet at centre, pole would cross face/beard and
  ticks hide). Two-hand measuring pose, if ever needed, is a new
  approved pose: left hand joins pole at +90u above right grip, pole
  still vertical — not `carry:1`.
- Measuring beat (plant-and-read): bend 20–30 + neckPitch 15–25 looking
  down the pole, pole butt lowered toward ground by bend/hand drop
  only (length unchanged), left hand free pointing at tick/shadow.
  Top must stay in frame with border (§7 padding).

## 6. Bend-think & neck turn (acting poses)

Bend-think (studying shadow / ground mark):
`{ mode:"stand", bend:22, neckPitch:16, headTilt:7, facing:0, look:0.2,
blink:0.15, expr:"neutral", fat:0.35 }` — bend from waist+hips (rig
squash + A=bend·0.5), knees soft (stand with slight knee flex, not
locked), arms hang, right grip kept, pole damped per §5, beard tip
overlaps jacket, glasses stay on eye line as head pitches. Hold with
micro-motion: bend ±1.5° breathing at ~0.25 Hz, blink, look flick
between two ticks. Forbidden: whole-sprite tilt instead of bend;
headTilt >12 (comic); mouth hidden by beard.

Neck turn (look along street / up at sun):
`neckYaw:±0.35–0.6` max for him (glasses foreshorten badly beyond),
`facing` same sign as yaw, `look:±0.5–0.8` leading the turn (eyes first,
head follows, torso lag via tilt ±2). Look-up: `neckPitch:-14–-22`,
bend −4–0, beard lifts off chest, neck wedge (rig, pitch<−2) must be
covered at sides by beard/puffs — check no skin trapezoid gap.
Turn mechanics for accessories (same yaw terms as face):
lens centres `fx±13u·(1−0.1|yaw|)`, far lens r×(1−0.18|yaw|), bridge
shifts with fx, temple arm on far side shortens/hides into puff;
beard centre shifts `+6u·yaw`, width ×(1−0.08|yaw|); puff ring centre
shifts `+4u·yaw`, far-side puffs compress toward head ellipse, near-side
puffs keep r=19u. Peeth kabhi camera ki taraf nahi — yaw clamp ±0.6
keeps readable 3/4 band.

## 7. Fat volume & white little border

Fat: default sheet/rest `fat:0` (approved proportions). In-scene volume
`fat:0.3–0.45` recommended (belly/chest/cheek roundness, thicker limbs)
— he stays short; do not exceed 0.6 (kid build + fat 1 = ball, glasses/
beard anchors and pole clearance collapse, right hand/pole buried in
torso Ta×1.38). Accessory scaling with fatK, mandatory:
puff ring ellipse a×(1+0.1fat), puff r×(1+0.05fat); beard width
×(1+0.12fat), length unchanged; glasses centres ±13u·(1+0.1fat) to track
eye spacing, r×(1+0.05fat); grip/pole x follows solved handR (never
rest hR); hand dot r=5.5u·(1+0.25fat) matching rig handR — one dot only.
Shading: two-tone crescent moves with bend/yaw (light fixed in world);
pale jacket `#c9c2b0` needs the lavender-grey shade side to read volume
against pale puffs/beard — do not flatten.

White border: continuous little border outside ink, **2.5–3.5u**
(≈6–8 units) even thickness, around the *union* silhouette: puff
scallops, beard, body, feet, **and full pole** (top y≈128−border,
right x≈421+border). Excludes ground shadow ellipse. Implementation:
silhouette pass (offscreen alpha dilation / multi-offset stamp of the
character alpha tinted white) under the colour pass — not per-shape
strokes (internal borders between puffs/beard/pole and body are bugs).
Padding: design space must keep border unclipped at extremes — pole top
128 and puff top 313 are safe; check bend+reach-free poses and walk
sway for right-edge pole + border, and sole 975 + foot + border at
bottom (only 25 units spare — border 8 + foot stroke fits, shadow may
clip, border may not).

## 8. Detail additions (same design, finer — implement inside anchors)

- Puffs: inner curl arc per puff (ink 1.4u, 120° arc offset toward
  crown), shade crescent on light-away side (`shade("#f4f1ea",0.82)`),
  seeded r variation ±1.5u — count/positions/colour unchanged.
- Beard: 5 strand strokes following beard taper (1.3u, shade 0.8),
  moustache gap kept clear under mouth.
- Glasses: temple arms from lens outer edge back into side puffs
  (2u ink, hidden endpoint), nose pads (2 small ticks on bridge),
  lens glint (white arc, upper-left quadrant, 1.6u, alpha 0.5) —
  glint fixed to lens, moves with head.
- Pole: end caps (ink-rimmed ellipses at top/butt), grip wrap (dark
  `#8a7a60` band 14u tall centred on grip, under hand dot), tick
  numerals as 1–3 dot groups beside every 3rd tick (no text at this
  scale), faint vertical grain stroke offset +2u from axis.
- Jacket: keep fold lines; add 2 buttons visible below beard tip
  (rig buttons already; ensure beard does not cover all four).

## 9. Snippets (integration contract — proposed, not yet in code)

```ts
// toon.ts: single source of solved anchors (bodyFront uses it internally)
export type RigAnchors = {
  cx0: number; hipY: number; chin: number; hc: number; headCx: number;
  headRot: number[] | null;      // p.rot for head children (puffs/beard/glasses)
  eyeY: number; eyeDx: number;   // glasses centres = [headCx+yaw*12u ± eyeDx, eyeY]
  jaw: P2; handR: P2; handL: P2; // world/design points, post bob/bend/swing
  u: number; HH: number; fatK: number; yaw: number; pitch: number;
};
export const rigAnchors = (o: Outfit, opts: FrontOpts): RigAnchors => { /* … */ };
```

```ts
// cast.ts make(): Ctx gains anchors; pre/post draw in bone space
const A = rigAnchors(o, { ...ex, ...opts, seed, light });
const c: Ctx = { /* …rest fields from A…, hR: A.handR, hL: A.handL, A };
p.rot = A.headRot; pre?.(c); p.rot = null;          // puffs behind head, on head bone
bodyFront(p, o, { ...ex, ...opts, seed, light });
p.rot = A.headRot; /* beard + glasses in post, head space */ p.rot = null;
/* pole in grip space, damped angle; hand dot last, over pole */
```

```ts
// philosopher post (head-space beard/glasses, grip-space pole)
const g = A.headCx + A.yaw * 12 * u;                 // glasses centre x
for (const s of [-1, 1]) {
  const r = 11 * u * (1 + 0.05 * A.fatK) * (s === -Math.sign(A.yaw) ? 1 - 0.18 * Math.abs(A.yaw) : 1);
  p.ell(g + s * A.eyeDx, A.eyeY, r, 11 * u, null, 2.2 * u);
}
const poleDeg = clamp(0.12 * bend + 2 * Math.sin(2 * Math.PI * phase), -4, 6);
// pole drawn rotated poleDeg about grip A.handR; ticks in pole space.
```

```ts
// pose presets (call sites)
const PHIL_WALK  = { mode: "stroll", stride: 0.62, lift: 42, tilt: 2, bend: 6,  fat: 0.35, expr: "neutral" } as const;
const PHIL_THINK = { mode: "stand",  bend: 22, neckPitch: 16, headTilt: 7, look: 0.2, fat: 0.35, expr: "neutral" } as const;
const PHIL_SUN   = { mode: "stand",  bend: -2, neckPitch: -18, neckYaw: 0.45, facing: 1, look: 0.7, fat: 0.35 } as const;
// never with pole held: carry>0, reach!=0, wave!=undefined
```

## 10. QA extremes (all must pass; render sheet + these poses for approval)

| # | Pose | Pass criteria |
|---|---|---|
| 1 | Rest stand, fat 0, facing 0 | Matches approved sheet exactly; glasses centred on eyes; one hand dot per hand; border even, pole included. |
| 2 | Slow walk phase 0 / 0.25 / 0.5 / 0.75 (PHIL_WALK) | Grip gap 0; left counter-swing only; contact knee near-straight (offset ≤12), swing knee flex visible; no foot slide vs shadow; puffs/beard/glasses ride bob, no swimming; pole vertical ±4°, butt clear of ground. |
| 3 | Bend-think 22° + pitch 16; extreme bend 40 + pitch 30 | Head set follows head (no float); beard over jacket, mouth visible; pole top in frame + border; knees soft. |
| 4 | Neck yaw ±0.6, facing ±1, look ±0.8; pitch −22 (sun) | Lenses on eyes (centre error <2u), far lens compressed, temple into puff; beard shifted with jaw; no back-of-head; neck wedge covered. |
| 5 | headTilt ±12 + tilt ±8 combined | Puffs/beard/glasses rotate as one set about neckBase; no shear between glasses and eyes. |
| 6 | Fat 0.45 (scene) and fat 1 (extreme) | Volume round, not ball at 0.45; puffs still outside head silhouette; lenses track eyes; pole clear of torso; single hand dots sized to rig. |
| 7 | Forbidden-param guard: carry 1 / reach ±1 / wave | Either blocked for philosopher or pole visibly planted in scene — never detached/floating, never crossing face. |
| 8 | Border extremes: walk sway + pole, bend 40, yaw 0.6 | Border continuous 2.5–3.5u, follows scallops + pole, no internal borders, no canvas clipping (top pole, right pole, bottom sole). |
| 9 | Blink 1 + look extremes, expr neutral | Lids close inside lenses; pupils (look) stay inside lens circles. |
| 10 | Light from opposite side (`light` flipped) | Shade crescent + thick-outline side flip on head/torso/puffs/beard together; white hair still reads against border via ink. |

Fail = bug, not style (style lock): any gap/float/lag between puffs,
beard, glasses and head, or between hand and pole, at any frame above.
