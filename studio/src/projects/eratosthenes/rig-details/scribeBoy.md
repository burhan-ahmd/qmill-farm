# scribeBoy — rig detail (character-detail agent)

Project: `studio/src/projects/eratosthenes/` · Sources read: `cast.ts`
(scribeBoy L52–57, `make` L25–38), `toon.ts` (`FrontOpts` L435–461,
`bodyFront` L469–684), `CHARACTER_STYLE_LOCK.md` (FULL HUMAN RIG section),
`RIG_QA.md` extremes. Line refs are as of 2026-12-12 ~12:27 PKT; `toon.ts` /
`characters3d.ts` were being edited in parallel, `cast.ts` was not.

## 0. Approved design — DO NOT CHANGE, only attach + add detail

- Seed 5, `build:"kid"`, skin `#ffe2c2`, jacket `#d9b070`, pants `#8a5a3a`,
  boots `#5a3b2a`, default expr `grin` (cast.ts:52,57).
- Hair = **9 black puffs** `#2a2330`, r = `20.8u`, centres on the head ellipse
  175°→365° (cast.ts:53, helper L14) **plus a same-colour cap dome**
  `topCap(crown+0.2HH, 1.03)` (cast.ts:54). The cap is hair, not a hat:
  no brim, no second colour, fringe line stays above the brows.
- Prop = **big writing board** `#9a6a3a` frame / `#f3e6c4` parchment,
  4 ruled lines alternating `#c0353a` / `#a0784a`, and a **long red pen**
  `#c0353a` held in the right hand, tip up-right (cast.ts:55–57).
- Board is deliberately oversized and left-shifted; pen is deliberately
  oversized (see §1). Shrinking either to "realistic" breaks the approved
  sheet. All fixes below move the *anchors*, never the design.

## 1. Rest geometry (fat 0, stand, facing 0 — design units, 600×1000)

Kid build (toon.ts:432, cast.ts:6): `a=112, torso=0.85, legs=1.0, tw=0.72`.
Seed 5 head: `H.a=112, H.b≈105.8, W=224, HH≈211.7, u=2.24, ow=11.2`,
head rot ≈ +3.8°, asym ≈ +0.064. Character is only **2.85 heads tall**
(crown y≈372 → soles 975, tall≈603) — big head, short torso, short legs.
Every prop/head move is therefore proportionally huge; see board/face gap.

| Landmark | Rest (x, y) | Notes |
|---|---|---|
| Crown / head centre / chin | (300, 372) / (300, 478) / (300, 583) | mouth y≈522, eyes y≈478, brows y≈433 |
| Neck base (pitch pivot) | (300, 600) | `chin+0.08HH`, toon.ts:668 — *below* chin, inside torso top |
| Shoulders L/R | (235, 609) / (365, 609) | `tcx ± 0.85·Ta`, Ta≈76.1, torso width ≈152 |
| Elbows (hang) L/R | (206, 710) / (394, 710) | upper arm ≈106 long |
| Hands (hang) L/R | (199, 804) / (401, 804) | forearm ≈93; hand dot r=5.5u≈12.3 |
| Hips L/R, hipY | (266, 738) / (334, 738) | waist pivot for bend/tilt |
| Torso bottom | y≈763 | board bottom (781) hangs *below* torso bottom |
| Knees (stand) L/R | (218, 849) / (382, 849) | already ≈39° flex, bowed out (see §3.7) |
| Ankles / toes | (251/349, 966) / ±13u | foot stroke w=7.5u |
| Puff silhouette | x 141–459, top y≈325 | puff r≈46.6, centres on head ellipse |
| Cap dome | cut y≈414, top y≈369 | covers crown, chord across forehead |
| Board outer | x 161–390, y 535–781 (228×246) | centre x≈275 = `cx−11u`; wider than torso, taller than torso |
| Board inner / lines | x 184–367, y 557–759; lines y 584/624/665/705 | line x 201–349 |
| Pen | (410, 817) → (468, 535), len ≈288 (124u) | grip ≈ right hand (dist ≈11.5); tip level with board top |

Critical rest gaps: **mouth→board top ≈12 units only**; chin (583) is already
behind the board; left hand (199,804) is *below* the board bottom edge, not on
it; right hand is 11 right + 22 below the board's bottom-right corner. The
approved pose reads as "board held low in front, pen raised" — the rig must
preserve those relationships while making the grips exact (§5.3).

## 2. Bone map (parent → children, attachment anchors)

```
root (300,975 soles)
└─ hips (cx0, hipY)                ← bend squash + tilt/sway pivot (toon.ts:488,542)
   ├─ thigh L/R → knee → shin → ankle → boot      (leg2 IK, toon.ts:495–505)
   └─ waist/chest (tcx, torsoBot→chin)            ← jacket, fold lines, buttons
      ├─ shoulder L → elbow L → wrist/hand L ──► board bottom-left grip
      ├─ shoulder R → elbow R → wrist/hand R ──► pen grip (12% from butt)
      └─ neck base (cx0, chin+0.08HH)             ← neckPitch/headTilt pivot
         └─ head (headCx, hcEff)                  ← neckYaw slide + foreshorten
            ├─ 9 hair puffs (pre, behind head)    anchor: head ellipse, k=1.0
            ├─ cap dome (post, over crown)        anchor: crown, cut crown+0.2HH
            └─ face (eyes/brows/grin)             anchor: headCx+yaw·12u, hcEff+pitch drop
board group ── anchor: bottom edge between the two grips, rot = upper-body A·0.55
pen ────────── anchor: right-hand grip, rot about grip only
white border ─ anchor: whole silhouette incl. puffs/board/pen, excl. contact shadow
```

Draw order must be: puffs (behind head) → legs → back arm → torso → front
arms → head+face → cap → board → pen → **grip dots last** (fingers over
board edge / pen). Current order violates the last three (§3.2).

## 3. Detach risks — ranked, with line refs

### 3.1 CRITICAL: `cast.ts` Ctx is static; `bodyFront` pose never reaches accessories
`make()` computes `H/W/HH/u/torsoBot/chin/hc/crown/Ta/hp/tp/hR/hL` once from
rest proportions (cast.ts:26–31), draws `pre(c)` with `p.rot=null`, calls
`bodyFront` (which now applies bob/bend/fat/neck/carry/reach), resets
`p.rot=null`, then draws fold lines + `post(c)` at rest coordinates
(cast.ts:32–37). So **every new pose param moves the body but not the puffs,
cap, board, pen, fold lines or hand dots**. Measured detach (fat 0):

| Pose | Body/head moves | Accessory stays | Visible fault |
|---|---|---|---|
| bend 15 / 30 / 45 / 60 | chin +5/+21/+45/+77, hc +8/+30/+65/+112, cx0 −12/−22/−32/−39, upper rot A=bend·0.5 (toon.ts:488–490,542) | board top y=535, cap/puffs at crown 372 | bend 30: face drops ~30 into board, grin hidden; bend 60: hc≈590 *below* board top — whole face behind board, cap floating 105 above head |
| neckPitch +25 (write) / −20 (look up) | face y +15 / −12, hcEff +12 / −9, head rot pitch·0.3 (toon.ts:664–682) | puffs/cap fixed | cap chord slides off forehead / puffs lag behind crown; mouth (522+15=537) crosses board top (535) |
| neckYaw ±1 | headCx ±20, face centre ±47, head a ×0.93, asym +0.1·yaw (toon.ts:671–682) | puffs/cap centred x=300 | hair halo centred on empty space, one side of skull bare, other side double-covered |
| carry 0.55 / 1.0 | hands → (±25, 751) / (±18, 732), elbows out x±102 (toon.ts:560–563) | board bottom 781, hand dots (199/401, 804) | real hands hidden behind board; **two extra ink dots** float at rest hang position (see 3.2) |
| reach −1 (write) / +1 | right hand → (281,749) on board / (501,588) up-right (toon.ts:565–568) | pen fixed (410,817)→(468,535) | pen floats with no hand on it; writing hand empty |
| fat 0.35 (current spec) | head a 112→116, HH 212→222, tall 603→629, crown 372→346, Ta 76→87 (toon.ts:479–480,545) | puffs/board at fat-0 size/pos | puffs sink into bigger skull, board shrinks vs torso, cap cut wrong |
| march/stroll bob | torsoBot/chin/hc ±15.1 / ±9.0 (toon.ts:484) | board/puffs/cap static | board visibly counter-bobs against chest; hair bounces off head twice per cycle |
| tilt/headTilt (sheet: 2°/6°) | upper rot about hipY, head rot about neckBase (toon.ts:542,669–670) | puffs/cap/board unrotated | crown shifts ≈29 units at 8° total — cap/puff halo already off-axis on the sheet pose |

Fix is architectural, not per-accessory: one posed-pose object shared by
`bodyFront` and `cast.ts` (§5.1). Do not patch scribeBoy alone with offsets.

### 3.2 CRITICAL: duplicate hands + board covers the arms
`bodyFront` already draws elbow + hand dots (`drawArm`, toon.ts:599), then
cast.ts:57 `hands(c)` redraws dots at rest `hR/hL`, and the board (post) is
painted **over** the front arms. Any carry/reach/walk pose therefore shows:
arms disappearing behind the board + two orphan dots below it. Fix: delete
`hands(c)` for scribeBoy, draw board *before* grip dots, grip dots at the
posed `handL/handR` on top of board/pen (§5.3).

### 3.3 HIGH: carry and reach cannot combine — left-carry + right-write impossible
Arm selection: `if (carryK > 0) { both carry } else { … reach … }`
(toon.ts:578–582). Writing needs left hand supporting the board **and** right
hand writing with the pen; today choosing carry kills reach and vice versa.
Current activity (characters3d.ts scribeBoy case) uses carry≈0.55 + bend≈12 +
neckPitch≈16, so the pen hand never writes. Fix: asymmetric branch (§5.2).

### 3.4 HIGH: generic carry raises this board into the face
`carryArm` hand y goes 774 (carry 0) → 732 (carry 1) (toon.ts:560–563).
Board is 246 tall; if its bottom follows carry-1 hands, top ≈486 — covering
mouth (522) and nose, grin gone. Even carry 0.55 (hands 751, board top ≈505
if bottom=hands) eats the 12-unit mouth gap. Scribe carry must stay
**0.35–0.6 with board bottom ≈ hands + 8–16u**, i.e. board stays low like the
approved sheet; weight reads from elbow bend + slight bend, not board height.
Enforce `boardTop ≤ mouthY − 8` in code (§5.3), don't rely on param discipline.

### 3.5 HIGH: pen grip is approximate even at rest
Pen band starts (410,817), nearest point to right hand (401,804) is ≈11.5
away — about one hand radius, so it *just* reads as held. Any arm swing
(hang fwd +1 → hand (363,765); fwd −1 → (421,781), toon.ts:552–558) breaks
it completely. Pen must be drawn from the posed grip point, rotating about
the grip (§5.3); never from `c.hR` rest coords.

### 3.6 MEDIUM: hair puffs/cap anchors use rest head blob
`puffs()` centres on `(300, c.hc)` with rest `H.a/H.b` (cast.ts:14);
`topCap()` filters rest `hp` and scales about `(300, c.hc)` (cast.ts:12).
Neither knows `headCx/hcEff/Hh` (yaw foreshorten ×0.93, pitch b ×0.94–1.01,
fat/viewer scale) nor head rotation `Ah`. Puffs are drawn in `pre` (behind
head, correct layer) but with `p.rot=null`; cap in `post` (over face top,
correct layer) also unrotated. Both must be drawn inside the head transform
with posed blob (§5.1/§5.4). Watch the side puffs at 175°/365° (centres
≈(188,487)/(412,487)): at yaw ±1 they must compress toward the turning side,
not stay symmetric.

### 3.7 MEDIUM: kid knee bend — march is too much, stand is already bent
`leg2` segments are 0.53+0.53 of rest length with pole pushed outward
(toon.ts:495–505), so standing knees already flex ≈39° and bow to x=218/382.
Swing: stroll stride 1 → flex ≈75°, knee (184,828); **march stride 1 → flex
≈106°, knee (158,801)** — outside the board's left edge (161), leg swings
*around* the board and the shin crosses the board corner. March stride 1.5+
→ flex 127–162°, knee up at hip height: broken for a kid carrying a board.
RIG_QA wants swing flex 40–70°. Scribe walk = **stroll, stride 0.55–0.8**
(flex ≈60–72°); march only as "hurry" with stride ≤0.6. Current activity
march + stride 0.95 will fail QA. Also board bottom (781) vs swing knee
y≈801–828: knee emerges below board — fine if board is carried (thigh hidden
behind board), wrong if board is static while legs move.

### 3.8 MEDIUM: fat is also a scale-up — cap it for the kid
Fat widens torso (Ta ×(1+0.38f)), head (a ×(1+0.1f), b ×(1+0.04f)), limbs
(legW ×(1+0.55f), armW ×(1+0.5f), handR ×(1+0.25f)) (toon.ts:479–480,493,545)
— but HH grows too, so tall goes 603 (f=0) → 629 (0.35) → 655 (0.6) → 690
(1.0) and crown rises 372→285. At fat 1 the "kid" is adult-height with a
231-wide torso behind a 228-wide board. **Scribe fat = 0.35 (as specced),
hard cap 0.5.** Volume must read in cheeks (head a/b), forearms, thighs and
boot tops since the board hides belly/chest — add cuff/boot detail (§5.4)
rather than more fat. Note `faceFront` stout flag flips at fat>0.5
(toon.ts:682) — another reason to stay ≤0.5 (moustache logic, wider mouth k).

### 3.9 MEDIUM: white border vs contact shadow + border radius
Border is stamped from the character silhouette (characters3d.ts
`BORDER_R=6.5`, 16 stamps, padded canvas PAD_X=90/PAD_TOP=300/PAD_BOT=40) —
padding is ample for scribe extremes (pen tip x≈476, reach+pen x≈575 <
600+90; puff top y≈298 at fat 0.35). Two faults: (a) RIG_QA specifies
8–14 design units; 6.5 is under spec — scribe is hero-adjacent/hiRes, use
**≥8** and re-check alphaTest erosion; (b) cast.ts:32 contact-shadow ellipse
(300,972, rx112) is inside the silhouette, so the stamp will draw a white
halo around the shadow blob under the feet. Exclude the shadow from the
silhouette pass (or drop it — the 3D card casts a real shadow). Border must
stay continuous around puff halo, board corners and pen tip at every pose
in §6; the dark back card (scale 1.018) must not eat it from side angles.

### 3.10 LOW: fold lines / buttons are wasted under the board
Jacket fold strokes (cast.ts:34–36) and torso buttons (toon.ts torso clip)
sit entirely behind the board (x 161–390 vs torso x 224–376). Keep them
(they show at bend/carry extremes when board shifts) but put new detail
where it reads: forearms, shoulders, pants, boots, board, hair (§5.4).

## 4. Pose parameter recipes (scribeBoy)

Defaults for every row unless stated: `fat=0.35, expr="grin", facing=0`.
`phase` only matters in march/stroll; snap grids in characters3d.ts
(bend 1.6, neckPitch 2, carry 0.08, reach 0.1, neckYaw 0.12) — author
values on-grid so textures don't churn.

| Beat | mode | phase | bend | neckYaw | neckPitch | carry | reach | armSwing | stride | tilt/headTilt/look |
|---|---|---|---|---|---|---|---|---|---|---|
| Sheet rest (approved) | stand | — | 0 | 0 | 0 | 0 | 0 | 0 | 0 | tilt 2, headTilt 6, look 0.4 |
| Writing (main activity) | stand | — | 14–20 | −0.3→+0.3 follow pen line | +20–26 down at board | 0.45 (left support) | −0.65…−1.0, oscillate ±0.15 @3× cycle | 0 | 0 | headTilt 3, look −0.3 (down-left→right) |
| Look up at Eratosthenes | stand | — | 4 | +0.45 toward hero | −12…−16 up | 0.5 | −0.2 (pen paused on board) | 0 | 0 | expr smile/laugh, look +0.7 |
| Carry board, walking | stroll | frame/40 | 8–12 | ±0.2 glance board/ahead | +10–16, dip to −4 each 2 steps | 0.55–0.65 both grips | 0 (both hands on board) | 0 (carry kills swing) | 0.65–0.8 | sway from mode; bob ±9 |
| Hurry (short beat only) | march | frame/30 | 10 | 0 | +8 | 0.6 | 0 | 0 | ≤0.6 | knee flex ≤~85°, check board corner |
| Bend: pick up / put down board | stand | — | 30–40 (45 test only) | 0 | +18 (eyes on board) | 0.3→0.65 as grip takes weight | −0.3 | 0 | 0 | knees soften via stride 0 + slight phase 0.25 pose; hips back is automatic (cx0) |
| React laugh (u 0.84–1.0) | stand | — | −4 lean back | +0.3 | −10 | 0.5 | +0.35 pen lifts | 0 | 0 | expr laugh, headTilt −6 |
| Point / show the number | stand | — | 6 | +0.5 | −6 | 0.45 left only | +0.8…+1.0 pen points up-right | 0 | 0 | reach+ hand (501,588); pen tip ≈575 — border/pad check §6 |

Rules: never `armSwing>0` while carrying (hands must stay on board;
residual blend swing at carry<1 is a bug for this character — §5.2 zeroes
it); never `carry>0.65` (board into face, §3.4); neck down→up transitions
ease pitch +24→−14 over ~12 frames with bend following 18→4, head leads,
torso lags (drive bend from same t with phase offset −0.06 cycle).

## 5. Code-ready snippets

### 5.1 Single posed-pose source (the actual fix for §3.1/3.6)
Extract `bodyFront`'s locals into an exported `rigPose(o, opts)` in
`toon.ts`; `bodyFront` consumes it, `cast.ts:make` builds `Ctx` from it.
No duplicated math — duplicated math *will* drift again.

```ts
// toon.ts — fields bodyFront already computes (L474–599, 664–682), exported:
export type RigPose = {
  u: number; W: number; HH: number; cx0: number; hipY: number; torsoBot: number;
  chin: number; hc: number; crown: number; Ta: number; ow: number; handR: number;
  headCx: number; hcEff: number; neckBase: P2; mouthY: number; // hcEff+20u+sin(pitch)*0.17HH
  Hh: Blob; hp: P2[]; tp: P2[];               // posed head/torso contours
  upperRot: number[] | null;                  // [rad(A), cx0, hipY]
  headRot: number[] | null;                   // [rad(Ah), neckBase, dx, dy] (L670)
  shL: P2; shR: P2; elL: P2; elR: P2; handL: P2; handR: P2;
  kneeL: P2; kneeR: P2; ankL: P2; ankR: P2;
};
export const rigPose = (o: Outfit, opts: FrontOpts): RigPose => { /* moved math */ };
```

```ts
// cast.ts make(): Ctx carries the pose; pre/post draw inside its transforms
const pose = rigPose(o, { ...ex, ...opts, seed, light });
const c: Ctx = { p, pose, cx: pose.cx0, u: pose.u, W: pose.W, HH: pose.HH,
  hc: pose.hcEff, chin: pose.chin, crown: pose.crown, torsoBot: pose.torsoBot,
  Ta: pose.Ta, light, ow: pose.ow, H: pose.Hh, hp: pose.hp, tp: pose.tp,
  hR: pose.handR, hL: pose.handL };
p.ell(300, 972, 112, 13, "rgba(36,23,38,0.2)", 0);   // shadow: exclude from border silhouette
p.rot = pose.headRot; pre?.(c);                       // puffs behind head, head-attached
bodyFront(p, o, { ...ex, ...opts, seed, light });     // consumes same rigPose internally
p.rot = pose.upperRot; /* fold lines clipped to pose.tp */ post?.(c);
p.rot = null;
```
Note: `pre` puffs need headRot but must stay *behind* the head blob —
drawing them before `bodyFront` with headRot set achieves both. Cap is in
`post`: draw it with `p.rot = pose.headRot`, then board/pen with
`p.rot = pose.upperRot` (board rotation §5.3), grip dots last, rot null.

### 5.2 Asymmetric arms: left carry + right write (fixes §3.3)
In `bodyFront` arm selection (replacing toon.ts:578–582 branch):

```ts
} else if (carryK > 0 && reachK !== 0) {
  // scribe pattern: left hand supports the prop, right hand works
  arms.push({ pts: carryArm(-1), front: true });
  arms.push({ pts: blendArm(carryArm(1), reachArm(), Math.abs(reachK)), front: true });
} else if (carryK > 0) {
  for (const side of [-1, 1]) arms.push({ pts: carryArm(side), front: true });
  // NOTE: no hang(sw) blend — carried hands must not swing (armSwing ignored)
}
```
`carryArm(-1)` hand at carry 0.45 ≈ (tcx−26, chin+0.81HH) — under the
board's bottom-left, matching the approved support read. For exact grips,
prefer target-IK: solve elbow from shoulder→grip target with segment
lengths 106/93 (scaled by u/2.24), pole out+down — same math as `leg2`
(toon.ts:495–505). Targets from §5.3 board corners.

### 5.3 Board + pen as hand-parented group (fixes §3.2/3.4/3.5)
Preserves approved size/offset/colours; anchors to posed hands + mouth gap.

```ts
// cast.ts scribeBoy post(c) — cap first (headRot), then this (upperRot)
const { p, u, pose } = c;
const bw = 102 * u, bh = 110 * u;                       // approved 228x246 @u=2.24
const gripL = pose.handL, gripR = pose.handR;
const bot = Math.min(Math.max(gripL[1], gripR[1]) + 9 * u, pose.mouthY - 8 + bh);
const cxB = pose.cx0 - 11 * u;                          // approved left shift
const rot = (opts.tilt ?? 0) * 0.4;                     // board lags torso, never free-spins
p.rot = [rad(rot), cxB, bot];                           // pivot: bottom-centre between grips
box(p, cxB - bw / 2 + 2.5 * u, bot - bh + 2.5 * u, cxB + bw / 2 + 2.5 * u, bot + 2.5 * u, "#6a4624", 0); // thickness edge
box(p, cxB - bw / 2, bot - bh, cxB + bw / 2, bot, "#9a6a3a", 2.6 * u);
box(p, cxB - 41 * u, bot - bh + 10 * u, cxB + 41 * u, bot - 10 * u, "#f3e6c4", 1.6 * u);
for (let k = 0; k < 4; k++)
  p.stroke([[cxB - 33 * u, bot - bh + 22 * u + k * 18 * u],
            [cxB + 33 * u, bot - bh + 22 * u + k * 18 * u]], 2.2 * u, k % 2 ? "#a0784a" : "#c0353a");
p.rot = null;
// pen: rotates about the right grip; total length 124u preserved.
// writing (reach<0): tip on current line up-left of grip, butt down-right past board edge.
// raised  (reach>=0): approved rest direction (tip up-right).
const write = (opts.reach ?? 0) < 0;
const dir: P2 = write ? [-0.45, -0.89] : [0.20, -0.98];
const tip: P2 = [gripR[0] + dir[0] * (write ? 46 : 112) * u, gripR[1] + dir[1] * (write ? 46 : 112) * u];
const butt: P2 = [gripR[0] - dir[0] * (write ? 78 : 12) * u, gripR[1] - dir[1] * (write ? 78 : 12) * u];
p.band([butt, tip], "#c0353a", 4 * u, 1.4 * u, "round");
p.dot(tip[0], tip[1], 2.2 * u, "#241726");              // ink-loaded tip
p.dot(gripL[0], gripL[1], pose.handR);                  // grip dots LAST, over board/pen
p.dot(gripR[0], gripR[1], pose.handR);
// hands(c) deleted — bodyFront drawArm + these two dots are the only hands
```
Check at rest (carry 0/reach 0): grips (199/401,804) → bot = 804+20=824?
No — rest hands hang *below* the approved board bottom (781). So rest/sheet
pose must use carry≈0.45 targets (hands ≈751/749 → bot≈771, top≈525, mouth
gap ≈0… too tight) — hence the `mouthY−8` clamp: bot = 522−8+246 = 760,
top 514. Grips then sit 9–11 below board bottom edge = fingers under the
board, exactly the approved read, now exact instead of approximate. Verify
on sheet before locking numbers; adjust `9u`/`8` once, visually.

### 5.4 More detail, same design (all bone-attached)
```ts
// puffs: per-puff two-tone + satellite puffs (inside headRot, pre layer)
for (let i = 0; i < 9; i++) {
  const a = rad(175 + (190 * i) / 8);
  const cxp = pose.headCx + pose.Hh.a * Math.cos(a), cyp = pose.hcEff + pose.Hh.b * Math.sin(a);
  p.ell(cxp, cyp, 20.8 * u, 20.8 * u, "#2a2330", pose.ow * 0.7);
  p.ell(cxp - 6 * u, cyp - 7 * u, 8 * u, 6 * u, "rgba(122,102,150,0.55)", 0); // lit crescent, light side
  if (i < 8) { const a2 = a + rad(190 / 16);
    p.ell(pose.headCx + pose.Hh.a * 1.04 * Math.cos(a2), pose.hcEff + pose.Hh.b * 1.04 * Math.sin(a2),
          11 * u, 11 * u, "#2a2330", pose.ow * 0.55); }                     // satellite puff in the gap
}
// cap: centre parting + stitch arc (inside headRot, post layer, above brows y=hcEff-20u)
p.stroke([[pose.headCx, pose.crown + 2 * u], [pose.headCx - 3 * u, pose.crown + 0.17 * pose.HH]], 1.6 * u, "#17121f");
// board: wood grain (clipped), corner pegs, red margin, glyph ticks on current line
p.clip(boardOuterPts, () => { for (const gy of [6, 104]) p.stroke(
  [[cxB - bw / 2 + 4 * u, bot - bh + gy * u], [cxB + bw / 2 - 4 * u, bot - bh + (gy + 3) * u]], 1.3 * u, "#7a5230"); });
for (const [px, py] of corners) p.dot(px, py, 2.6 * u, "#5a3b2a");
p.stroke([[cxB - 38 * u, bot - bh + 14 * u], [cxB - 38 * u, bot - 14 * u]], 1.6 * u, "#c0353a"); // margin
// glyphs: deterministic ticks up to writing progress t (0..1 along line k)
for (let gI = 0; gI < Math.floor(t * 9); gI++)
  p.stroke([[cxB - 34 * u + gI * 7.5 * u, lineY - 3 * u], [cxB - 31 * u + gI * 7.5 * u, lineY + 2 * u]], 1.8 * u, "#3a2a3a");
// costume where it reads: forearm cuffs + boot tops (posed elbow/wrist/ankle)
p.dot(lerp2(pose.elL, pose.handL, 0.82), 4.6 * u, "#b8894f");  // cuff band L (same R)
p.stroke([[pose.ankL[0] - 7 * u, pose.ankL[1] - 9 * u], [pose.ankL[0] + 7 * u, pose.ankL[1] - 9 * u]], 3.4 * u, "#3f2a1e");
```
No feather on the pen, no hat brim, no beard/moustache, no sash — those
belong to other characters; uniqueness is puffs+cap+board+red pen.

### 5.5 White border (verify, don't reimplement)
Existing stamp approach is right; scribe-specific checks: radius ≥8 design
units (RIG_QA) vs current 6.5; shadow excluded from silhouette (§3.9);
border continuous around puff satellites, board thickness edge, pen butt
below board (writing pose butt y ≈ gripR+69 ≈ 818, x ≈ gripR+79 — inside
pad); alphaTest 0.5 must not erode border on hiRes (k=1.5) or lowRes.

## 6. QA extremes — scribeBoy pass/fail (in addition to RIG_QA.md)

Render sheet + these poses; FAIL = any gap/overlap listed. Measure in
design units on the texture, not by eye alone.

| # | Pose | Pass criteria |
|---|---|---|
| 1 | Rest sheet (tilt 2, headTilt 6, fat 0.35) | Puff halo concentric with skull (≤3 off-axis); cap chord above brows, no forehead gap; mouth→board-top gap 8–16; both grip dots on board/pen, no orphan dots |
| 2 | Writing: bend 20, neckPitch +26, neckYaw ±0.3, carry 0.45, reach −1 | Face/grin fully above board top; pen tip on a ruled line (±4); left grip under board bottom edge; cap follows pitch, no crown gap |
| 3 | Look up: bend 4, neckPitch −16, neckYaw +0.45 | Neck visible, cap/puffs still seated (no slide back); board does not rise with head; grin/laugh readable |
| 4 | Neck yaw ±1 (torso fixed), pitch 0 | Puffs compress to turning side, skull never bare; cap chord endpoints on head contour; face inside head blob |
| 5 | Bend 30 / 45 / 60 (60 = test only) | Board, cap, puffs move with body; at 45 face still above board; at 60 no accessory left at rest position (detach = FAIL even if ugly) |
| 6 | Carry walk stroll stride 0.8, phase 0/.25/.5/.75 | Hands glued to board all phases (gap 0); knee flex 40–75° swing, ≤40 contact; knee never crosses board side edge; bob moves board+hair with chest (no counter-bob); no foot slide read |
| 7 | March stride 0.6 hurry, phase .25 | Knee flex ≤90°, shin clears board corner; if flex >90 or knee x < board left−10, stride comes down |
| 8 | Reach +1 point, pen raised | Pen grip exact; tip+border inside padded canvas (x ≤ 675); border continuous around tip |
| 9 | Fat 0 / 0.35 / 0.5 | Puffs/board scale with head/torso at each fat; at 0.5 board still wider than torso, crown/puff top inside pad; no stout-face flip |
| 10 | Carry 0.65 max + bend 20 + pitch +26 combined | Mouth gap ≥8 still; elbows out, wrists under board; volume preserved (head/board not squashed thin) |
| 11 | White border, poses 2/6/8 | Continuous, even, ≥8 units, around puffs/board/pen; no white halo around ground shadow; not clipped at any edge |

## 7. Integrator checklist (order matters)

1. `rigPose()` extraction (§5.1) — shared, all characters benefit; scribe
   is the worst case (biggest prop + hair) so QA him first.
2. Asymmetric carry+reach branch + no-swing-while-carrying (§5.2).
3. Scribe post rewrite: cap in headRot, board/pen/grips per §5.3,
   delete `hands(c)`.
4. Activity update: writing = §4 row 2 (not carry-only), walk = stroll
   stride 0.65–0.8 (not march 0.95), neck down→up beat added.
5. Border radius ≥8 + shadow exclusion (§3.9/5.5).
6. Sheet re-render with §6 poses → Ustad Ji approval → only then city/video.
   Render 20 machines, per lock. Approved design unchanged throughout.
