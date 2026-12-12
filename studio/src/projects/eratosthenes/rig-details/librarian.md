# LIBRARIAN — Rig Detail (character-detail agent)

Scope: `CAST.librarian` in `cast.ts` (seed 7), `bodyFront`/`FrontOpts` in
`toon.ts`, `CHARACTER_STYLE_LOCK.md` (FULL HUMAN RIG section) + `RIG_QA.md`
extremes. **Approved design unchanged** — same silhouette, palette, seed,
props. Everything below is attachment/rig correctness plus *more detail
inside the approved shapes* (hair strands, scroll ties/end-caps, hem
pattern, pendant chain), never a redesign.

## 1. Approved design lock (do not change)

| Item | Locked value (cast.ts:59-65) |
|---|---|
| Outfit | jacket `#8a5ac8`, pants `#3b3f52`, boots `#2a2330`, dress `#6e3fa8`, hat `"band"`, skin `#ffe2c2`, build adult, seed 7, expr `smile` |
| Long hair | back ellipse c=(300, hc+0.45·HH), rx=1.14·H.a, ry=1.55·H.b, fill `#3a2a3a`, outline `ow` |
| Hair cap + parting | `topCap(crown+0.24·HH, 1.03)` `#3a2a3a`; parting stroke crown→(300−14u, crown+0.20·HH) `#241726` |
| Gold head band | horizontal band y=crown+0.30·HH, w=7u, `#f0c040`, clipped to head blob |
| Gold hem band | y=torsoBot+0.52·HH, ±0.55·W, w=0.07·HH, `#f0c040` |
| Pendant | teal `#2fb5a8` dot r=6u at (cx, chin+0.30·HH) |
| Scrolls | 3 vertical rolls at right hand: dx −6/4/14u, rotations −20°/0°/18°, rx=7u, ry=40u, `#f6ecd0`, outline 2u |
| Dress (toon.ts) | blob a=0.49·W, egg 0.35, bottom sole−0.35·HH; shoulder blob a=0.37·W jacket colour |

Rest geometry (seed 7, fat=0, bend=0, phase bob=0; design units, u=2.36,
W=236, HH≈230): crown≈171, hc≈286, chin≈401, torsoBot≈653, hipY≈626,
Ta≈89, hair x∈[165,435] y∈[211,567] (ends 0.73·HH below chin, above
torsoBot), dress x∈[184,416] y∈[355,895], shoulders (300±76, 428),
static hands hR≈(416,640) hL≈(184,640), scroll bundle x∈[366,482]
y∈[480,668], hem band y≈773, pendant (300,470), soles y=975.

Detail additions allowed inside these shapes (sheet-approved silhouette
untouched): 3–4 hair strand strokes following the back ellipse + two
front side-locks over the shoulders; gold band studs (5 dots) + centre
teal stone matching pendant; scroll end-caps (top ellipse `#e8d4a0`),
red tie band + 2 text lines per roll; dress fold strokes + diamond hem
pattern *clipped to dress blob*; pendant chain arc to neck; sleeve cuffs
(gold band at wrist, arm-colour stroke end). All must inherit the bone
transforms in §3 — detail drawn in screen coords is a detach bug.

## 2. Current-state audit (as read 2026-12-12; re-verify before coding)

`FrontOpts` already declares `bend, neckYaw, neckPitch, carry, reach, fat,
armSwing, stride` (toon.ts:440-461) and `bodyFront` clamps them, but
integration is partial. Librarian-specific gaps:

1. **cast.ts `make()` computes a static `Ctx`** (no bob, bend, fat, tilt):
   `torsoBot=975−legs·HH`, chin/hc/crown/hR/hL fixed, `cx=300+3u·facing`
   only. `pre`/`post` run with `p.rot=null`. So hair, cap, gold band,
   hem band, pendant, scrolls and the duplicate `hands(c)` dots are all
   drawn in screen coordinates while `bodyFront` moves underneath them.
2. **`hat:"band"` is unhandled in toon.ts** — `hatOn`/`hatBehind` only
   know shako/cap/hair/tophat/bonnet. Side effect: `brim=true`, so brows
   sit at 17u instead of 20u. The visible gold band is cast.ts `post`,
   not a toon hat. Keep it that way (or add a real `"band"` case with
   identical geometry); do not let both draw.
3. **Unused params in bodyFront**: `yaw, pitch, carryK, reachK, swingK`
   are clamped then never used; `armW`/`handR` computed but `drawArm`
   still hardcodes 5.2u/5.5u. `bend` (squash + hip shift + viewerK) and
   `stride` and leg-side `fat` are live; torso/dress/shoulder widths do
   **not** fat-scale yet (`T.a`, dress `D.a`, shoulder `Sw.a` static).
4. **No white border anywhere**: canvas/card is exactly 600×1000
   (characters3d `cardGeo`, `textureFor`), back card is a dark
   silhouette (`#3d2f47`, scale 1.018/1.008) — that is side-shade, not
   the locked white little border.
5. **Texture cache key** (characters3d `textureFor`) does not include
   bend/neckYaw/neckPitch/carry/reach/fat/armSwing/stride — new poses
   would serve stale textures. Must extend (snippet §6.5).
6. Scene activity today: librarian is `mode:"stand"`, headTilt ±3.5°,
   look ±0.7 (characters3d) — head already tilts in bodyFront while
   hair/band/scrolls stay put, i.e. detach is live now, just small.

## 3. Bone map

One shared pose computation must feed both `bodyFront` and cast
`pre`/`post` (snippet §6.1). Pivots in rest design units; every child
inherits parent rotation/translation, nothing drawn in world coords.

```
root (300,975 soles)
└─ hips (cx0, hipY≈626)            ← bob, bend hip-shift −sin(bend)·20u
   ├─ hipL/R (cx0∓(15+6·fat)u, hipY) → knee (IK, leg2) → ankle → foot
   └─ waist (cx0, torsoBot≈653)    ← bend squash pivot = hips; tilt+sway rot A about (300,hipY)
      ├─ dress blob + hem band + fold/hem detail   [waist child, clipped]
      └─ chest (tcx, chin+0.12·HH)  ← shoulder blob, pendant+chain
         ├─ shoulderL/R (tcx∓0.85·Ta, chin+0.12·HH)
         │   → elbow → wrist → handL/R   [sleeve cuff at wrist]
         │   handR → scroll bundle (grip pivot = bundle centre-bottom)
         │   handL → scroll bundle too when carry>0 (both-hands grip)
         └─ neck (300, chin+0.12·HH≈428)  ← neckYaw/neckPitch/headTilt pivot
             └─ head (300, hc≈286)
                 ├─ back hair ellipse (behind dress/arms, §4 R1)
                 ├─ hair cap + parting
                 ├─ gold band (+studs) clipped to head blob
                 └─ face (facing/look/expr/blink, yaw slide)
```

Z-order (must stay): ground shadow → back hair → legs/feet → non-front
arms → dress → hem band/detail (clipped) → shoulder blob → pendant →
front (carry/reach) arms → scroll bundle → hand dots over grip → head →
cap/parting → gold band → face. Scrolls in front of dress, hands over
scrolls; back hair behind dress but its side edges (x 165/435) stay
visible outside dress (184/416) — that framing is the approved look.

## 4. Detach risks (ranked)

- **R1 Long hair vs head/bend/bob (HIGH).** Hair ellipse is static;
  bend=45° moves hc down ≈+88u and chin +66u in bodyFront, march bob
  ±20u, headTilt rotates head about chin. Hair would slide off the
  skull and its bottom (567) would swallow/separate from shoulders.
  Fix: hair is a head-bone child — same `p.rot` as head (Ah about neck
  pivot), centre/radii from posed H (fat/viewerK scaled). Bend also
  pitches hair forward: add lag rotation −0.15·bend about neck so tips
  swing toward viewer (scale ry ×(1+0.04·sin bend)), never detach at top.
- **R2 Gold band + cap vs neck turn (HIGH).** Band clipped to static
  `hp`, cap from static `topCap`. neckYaw ±1 (±35°) / headTilt ±25°
  must rotate cap+band+parting with head; yaw also foreshortens:
  band half-width ×cos(35°·|yaw|)≈0.82 and centre shifts +10u·yaw,
  far end tucks behind hair (clip to posed head blob handles it).
  Parting stroke shifts with yaw (300+8u·yaw) or it reads as a crack.
- **R3 Scrolls vs hand (HIGH).** Bundle anchored to static hR; any
  phase/armSwing/carry/reach/bend/fat moves the real hand. Also
  `hands(c)` redraws both hand dots at static spots → double hands.
  Fix: bundle grip pivot = posed handR (carry: midpoint of both hands,
  §5); delete `hands(c)` for librarian, bodyFront hand dot drawn last
  over grip. Grip tolerance ≤2u at every QA extreme.
- **R4 Hem band floating ends (MEDIUM, pre-existing).** Band half-width
  0.55·W=130u at y≈773, but dress half-width there ≈97u — gold ends
  stick ≈33u into air each side, unclipped. Approved look is a gold
  band *on* the dress: clip band+pattern to posed dress blob (same
  clip pattern as eratosthenes sash). Silhouette unchanged, ends land
  on cloth. Also band must hide in sit/fall (dress not drawn there) —
  today it would float as a gold bar; gate on `dress` boolean.
- **R5 Dress legs / knee poke-through (MEDIUM).** Dress walk lift is
  already ×0.75, feet at ±13u, hem bottom 895, ankle 971 → ~71u shin
  shows: correct. But `leg2` knee pole pushes outward: stroll swing
  knee x≈177/423 (y≈783), march knee x≈150/450 (y≈767), while dress
  edge at that height is ≈203/397. Shin crosses the dress silhouette
  above the hem = leg emerging through dress side. Fix for dress:
  pole forward/down instead of outward, cap |knee.x−300| ≤ dress
  half-width at knee.y − 6u; keep knee flex reading via shin angle +
  foot pitch. Librarian default mode is stroll, never march (§5).
- **R6 Pendant vs chest squash (MEDIUM).** Static (300,470); bend
  squash lowers chest, fat widens it. Anchor pendant+chain to posed
  chest point (tcx, chin+0.30·HH with posed chin), chain arc ends at
  neck pivot. Under neckPitch the pendant stays with chest, not head.
- **R7 Fat volume asymmetry (MEDIUM).** fat widens head (×1.10) and
  legs/arms, but hair rx, cap, band, dress `D.a`, shoulders `Sw.a`,
  scroll grip are static → head outgrows hair, dress stays thin,
  hands miss bundle. Fat must scale the whole stack (§5 fat row).
  Volume preserve: no squash of head/dress under bend beyond the
  existing cos squash; shading crescent moves with blob (gradFill
  already does).
- **R8 White border clip (MEDIUM).** No border exists; adding 8–14u
  dilation: right scroll edge x≈482 (+14=496, fine), hair left 165,
  crown 171 — sides/top fine. Bottom is the pinch: soles 975+14=989,
  only 11u padding to canvas edge < border width (RIG_QA wants padding
  ≥ border). Use border 10u (985, pad 15) or shift design up 4u in
  texture. Ground shadow (cy972 ry13, bottom 985) must be **excluded**
  from silhouette dilation or it gets a white halo and clips. Reach
  +1 / wave hand x≈471, y≈263 — inside. Bend 60° + carry bundle must
  re-check right/bottom extents.
- **R9 Carry both-arms vs dress/hair (LOW).** Carry hands meet at
  waist→chest in front of dress; elbows out must clear hair side
  edges (x165/435) and dress (184/416) or arms clip through hair.
  Elbow x = tcx±(1.15·Ta+10u) minimum, arms `front:true`, bundle
  centre x=tcx, bundle bottom at hand line, tops below pendant at
  carry=1 (bundle top ≈ chin+0.55·HH) so pendant/face never covered.
- **R10 Neck pitch vs hair/band (LOW).** Pitch +25° (look down):
  face features + cap + band translate down/rotate about neck pivot,
  back hair top follows head, hair tips stay (lag −0.3·pitch) —
  rigid whole-hair rotation reads as helmet. Pitch −20°: band must
  not slide into hairline; clip keeps it on skull.

## 5. Pose parameters — librarian values

Ranges are FrontOpts clamps; "librarian" = recommended scene/sheet use.
Priority: carry > reach > wave/prop; carry forces armSwing→0.

| Param | Range | Librarian use |
|---|---|---|
| `bend` | −60..60° | explain nod 0–8; pick scroll from low shelf 30, deep 45; 60 QA only. Hips shift back, head/shoulders squash toward hips, viewerK ×1.035@30° |
| `neckYaw` | −1..1 (=∓35°) | turn to hero/shelf ±0.6 normal, ±1 QA. Face slide + head foreshorten + hair/band follow (R2); torso lag: tilt += 2°·yaw |
| `neckPitch` | −45..45° clamp; QA −20/+25 | read scrolls +18; look up at high shelf −15; pivot neck base, not chin |
| `carry` | 0..1 | **signature pose 0.55** (bundle at waist, both hands grip, elbows out); 1 = chest-high presenting scrolls; 0 = approved one-hand hang (sheet rest pose) |
| `reach` | −1..1 | +0.8 place one scroll on high shelf (right arm up/out, left hand cradles remaining 2 rolls — bundle splits 1+2); −0.5 reach across to shelf left. Ignored while carry>0.05 |
| `fat` | 0..1 | sheet/default **0 = approved proportions**. Scene volume 0.35 only after sheet approval. Scale stack: head ×(1+0.10f) [live], hair rx ×(1+0.10f), dress D.a ×(1+0.22f), Sw.a ×(1+0.18f), Ta ×(1+0.18f), armW ×(1+0.5f), legW ×(1+0.55f) [live], handR ×(1+0.25f), hip/foot x +(6/8f)u [live]. Bundle grip follows hands, roll rx ×(1+0.1f) |
| `armSwing` | 0..2.5 | 0 while carrying (locked); 0.6 free stroll (dress + scrolls = small swing); 1 QA; never >1 in scene |
| `stride` | 0..2.5 | stroll 0.7 carrying (careful steps), 1.0 free; march not used for librarian; 1.5 QA max with R5 knee cap |
| `phase` | 0..1 cycle | stroll period ~48f; samples 0/.25/.5/.75 = contact/passing/contact/passing; bob 0.015·tall≈12u stroll |
| `mode` | march/stroll/stand/sit/fall | stand (explain/carry/reach), stroll (carry-walk between shelves); sit/fall: dress off → hem band hidden (R4), hair/scrolls still attached, QA only |
| `tilt/headTilt` | deg | tilt sway ±1.6 walk (built-in) + scene ±2; headTilt ±3.5 explain, ±25 QA |
| `facing/look` | −1/0/1, −1..1 | camera residual; look leads neckYaw (look = clamp(yaw·1.2)) |

Activity recipes (deterministic, frame-pure):
- **Explain (library station):** stand, carry 0.55, neckYaw 0.5·sin,
  neckPitch 6, headTilt 3.5·sin(2t), look follows yaw, blink normal.
- **Carry-walk:** stroll phase f/48, carry 0.6, stride 0.7,
  armSwing 0, bend 4, neckPitch 10 (watching scrolls), tilt sway auto.
- **Shelf reach:** stand, reach 0.8, neckPitch −15, neckYaw 0.4,
  bend −4, left hand cradle (carry split), tiptoe: lift +6u both feet
  via bob offset, stride 0.
- **Bend pick-up:** stand, bend 38, carry 0→0.55 as she lifts,
  neckPitch 20, knees: dress knee cap R5, hair lag R1.
- **React (u∈[0.02,0.16]):** expr smile_closed, neckYaw toward hero,
  carry 0.7 present bundle, headTilt −4.

## 6. Code-ready snippets

### 6.1 Shared pose geometry (toon.ts — single source of truth)

`bodyFront` and cast `make()` must consume the same numbers; today each
recomputes its own. Extract pure geometry, return posed anchors:

```ts
export type FrontPose = {
  u: number; W: number; HH: number; H: Blob; cx0: number; tcx: number;
  hipY: number; torsoBot: number; chin: number; hc: number; crown: number;
  Ta: number; upperRot: number; headRot: number; neck: P2; dress: boolean;
  dressPts: P2[]; hp: P2[]; tp: P2[];
  shL: P2; shR: P2; elL: P2; elR: P2; handL: P2; handR: P2; fatK: number;
};
export const frontPose = (o: Outfit, opts: FrontOpts): FrontPose => { /* … */ };
```

Move into it: fat/carry/reach/yaw/pitch/bend clamps, H/W/HH/u, bob,
torsoBot/hipY, squash/cx0/chin/hc/crown, T/tp, dress D/dp (fat-scaled
`D.a *= 1+0.22*fatK`, `Sw.a *= 1+0.18*fatK`, `T.a *= 1+0.18*fatK`),
sh/hang/carry/reach arm solving (§6.3), head rotation
`headRot = rad(tilt+sway+headTilt)` about `neck=[300, chin+0.12*HH]`.
`bodyFront` becomes draw-only over `frontPose`; cast `make()` builds
`Ctx` from `frontPose(o,{...ex,...opts,seed,light})` and exposes
`c.pose`. Rest pose (all zeros) must reproduce today's numbers exactly
— that is the regression check for "approved design unchanged".

### 6.2 Librarian pre/post on bones (cast.ts)

```ts
librarian: make({ jacket:"#8a5ac8", pants:"#3b3f52", boots:"#2a2330",
    dress:"#6e3fa8", hat:"band", skin:SKIN }, 7,
  (c) => { // back hair: head-bone child, drawn behind body
    const { p, pose } = c; p.rot = pose.headRotArr; // [Ah, neckX, neckY, dx, dy]
    p.ell(300, c.hc + 0.45*c.HH, c.H.a*1.14, c.H.b*1.55, "#3a2a3a", c.ow);
    for (const s of [-1,1]) // strand detail inside approved ellipse
      p.stroke([[300+s*0.92*c.H.a, c.hc-0.1*c.HH],
                [300+s*1.02*c.H.a, c.hc+0.45*c.HH],
                [300+s*0.88*c.H.a, c.hc+0.95*c.HH]], 1.6*c.u, "#241726");
    p.rot = null;
  },
  (c) => { const { p, u, pose } = c, yaw = pose.yaw; // -1..1
    // cap + parting + gold band: head bone, yaw-foreshortened
    p.rot = pose.headRotArr;
    const cap = topCap(c, c.crown + 0.24*c.HH, 1.03); capDraw(c, cap, "#3a2a3a");
    p.stroke([[300+8*u*yaw, c.crown-2*u],
              [300+(8*yaw-14)*u, c.crown+0.2*c.HH]], 1.6*u, "#241726");
    p.clip(pose.hp, () => p.band(
      [[300+10*u*yaw-c.H.a*(1-0.18*Math.abs(yaw)), c.crown+0.3*c.HH],
       [300+10*u*yaw+c.H.a*(1-0.18*Math.abs(yaw)), c.crown+0.3*c.HH]],
      "#f0c040", 7*u, 1.4*u));
    p.rot = null;
    // hem band: waist/dress child, clipped, hidden when dress off
    if (pose.dress) p.clip(pose.dressPts, () => p.band(
      [[c.cx-0.55*c.W, c.torsoBot+0.52*c.HH],
       [c.cx+0.55*c.W, c.torsoBot+0.52*c.HH]], "#f0c040", 0.07*c.HH, 1.6*u));
    // pendant: chest child
    p.ell(pose.tcx, c.chin+0.3*c.HH, 6*u, 6*u, "#2fb5a8", 1.8*u);
    // scroll bundle: grip = posed hand(s); carry -> both hands
    const g = pose.carryK > 0.05
      ? [(pose.handL[0]+pose.handR[0])/2, (pose.handL[1]+pose.handR[1])/2]
      : pose.handR;
    for (const [dx,a] of [[-6,-20],[4,0],[14,18]] as const) {
      p.ell(g[0]+dx*u, g[1]-28*u, 7*u, 40*u, "#f6ecd0", 2*u, 0, 360, a);
      p.ell(g[0]+dx*u, g[1]-28*u, 7*u, 5*u, "#e8d4a0", 1.6*u, 0, 360, a); // end-cap detail
    }
    p.dot(g[0], g[1], 5.5*u*(1+0.25*pose.fatK)); // hand over grip, once
    if (pose.carryK > 0.05) p.dot(pose.handL[0], pose.handL[1], 5.5*u*(1+0.25*pose.fatK));
  }, { expr:"smile" }),
```

Notes: `pose.hp/dressPts/chin/torsoBot` are posed (bob/bend/fat), so
clips and bands track. `topCap` must read posed `hp/hc`. Reach split
(1 roll in right hand, 2 cradled left) = same loop with per-roll grip
choice when `reachK>0.05`; keep total 3 rolls always.

### 6.3 Carry / reach / armSwing arms (toon.ts, inside frontPose)

```ts
const sw = (mode==="march"||mode==="stroll" ? Math.sin(two*phase) : 0)
         * swingK * (carryK > 0.05 ? 0 : 1);
if (carryK > 0.05) { // both arms front, elbows out, hands together
  const hy = chin + (1.04 - 0.42*carryK)*HH;      // waist -> chest
  for (const side of [-1,1] as const) arms.push({ front:true, pts:[
    sh(side),
    [tcx + side*(1.15*T.a + 10*u), sh(side)[1] + 0.5*HH],   // elbow clears hair/dress
    [tcx + side*10*u, hy]] });                              // hands meet at bundle
} else if (reachK !== 0) { // right arm reach, left hangs/cradles
  const S = sh(1), k = Math.abs(reachK), dir = Math.sign(reachK);
  arms.push({ front:true, pts:[ S,
    [tcx + dir*(1.05*T.a+8*u)*k + (1-k)*(1.12*T.a+4*u), S[1] + (0.48-0.75*k)*HH],
    [tcx + dir*(1.35*T.a+26*u)*k + (1-k)*(1.15*T.a+7*u), chin + (1.04-1.35*k)*HH] ]});
}
const drawArm = (a:Arm) => { p.stroke(curve(...a.pts), armW, armCol);
                             p.dot(a.pts[2][0], a.pts[2][1], handR); };
```

Elbow bend at carry 0.55 ≈ 95–110°, carry 1 ≈ 120–130° (RIG_QA ≤130°).
Shoulder raise at reach +1 ≈ 130–150° — check bundle/border top.

### 6.4 Neck yaw/pitch (toon.ts head section)

```ts
const Ah = A + headTilt, neck: P2 = [300, chin + 0.12*HH];
const [npx,npy] = rotAbout(neck, rad(A), [300,hipY]);
p.rot = [rad(Ah), neck[0], neck[1], npx-neck[0], npy-neck[1]];
// yaw: foreshorten head blob + slide face; pitch: face/cap drop about neck
const Hy: Blob = { ...H, a: H.a*(1-0.16*Math.abs(yaw)),
                  asym: H.asym + 0.10*yaw };
const hp = blobPts(300 + 6*u*yaw, hc + pitch*0.55*u, Hy);
faceFront(p, 300 + 14*u*yaw, hc + pitch*0.8*u, W*(1-0.16*Math.abs(yaw)),
          expr, facing, clamp(look + yaw*0.8,-1,1), lid, brim, skin, o.moustache, false);
```

Cast cap/band/hair use the same `Hy/hp` via pose (R2/R10). Pitch sign:
+ = look down (features lower, crown follows), − = up. Head never
rotates about chin again.

### 6.5 White border + cache key (characters3d textureFor)

Silhouette dilation on the offscreen canvas, shadow excluded by
drawing character without shadow into `src`, dilating its alpha:

```ts
const BORDER = 10; // design units, RIG_QA 8-14; 10 keeps bottom padding >= border
function withWhiteBorder(src: HTMLCanvasElement, k: number) {
  const out = document.createElement("canvas");
  out.width = src.width; out.height = src.height;
  const g = out.getContext("2d")!;
  const sil = document.createElement("canvas"); // white silhouette
  sil.width = src.width; sil.height = src.height;
  const sg = sil.getContext("2d")!;
  sg.drawImage(src,0,0); sg.globalCompositeOperation = "source-in";
  sg.fillStyle = "#ffffff"; sg.fillRect(0,0,sil.width,sil.height);
  for (let i=0;i<24;i++){ const a=i/24*Math.PI*2;
    g.drawImage(sil, Math.cos(a)*BORDER*k, Math.sin(a)*BORDER*k); }
  g.drawImage(src,0,0); return out;
}
```

Requires a `shadow:false` draw option (or draw shadow after border in
texture space). Border follows every pose/prop automatically; back
dark side-shade card stays behind it. Cache key add:
`q(opts.bend,3), q(opts.neckYaw,0.25), q(opts.neckPitch,3),
q(opts.carry,0.1), q(opts.reach,0.25), q(opts.fat,0.1),
q(opts.armSwing,0.25), q(opts.stride,0.25)`.

## 7. QA extremes — librarian test matrix

Sheet + preview frames; any FAIL = fix + re-QA same frame (RIG_QA rule).
Grip gap, hair/band gap measured in design units; border 10u ±2.

| # | Pose | Check |
|---|---|---|
| 1 | rest stand, all zero | pixel-match approved design (geometry §1); border continuous incl. scrolls, bottom padding ≥10 |
| 2 | bend 30 / 45 / 60, carry 0.55 | hair top stays on skull, tips lag not detach; band/cap follow; bundle in both hands; hem band on dress; pendant on chest |
| 3 | neckYaw ±1, headTilt ±25, torso fixed | band foreshortens, far end tucks in clip; parting shifts; hair turns with head; face ≤±40° residual |
| 4 | neckPitch −20 / +25 | pivot at neck; band not in hairline (up) / not over brows (down); pendant unmoved |
| 5 | carry 0 / 0.5 / 1, stand | elbows clear hair+dress; hands meet ≤4u apart on bundle; carry1 bundle top below pendant; elbow ≤130° |
| 6 | stroll phase 0/.25/.5/.75, carry 0.6, stride 0.7, armSwing 0 | opposite leg swing, shin+foot below hem, knee inside dress silhouette (R5), foot pitch heel→toe, bob 2/cycle, bundle grip gap 0, hair bob with head not independent |
| 7 | stroll stride 1.5, armSwing 1, carry 0 | knee cap holds; right hand+scroll swing without hitting dress/hair; border right edge (scroll x≤590) |
| 8 | reach +1 / −1 | shoulder ≤150°; 1 roll in right hand, 2 cradled left, total 3; border top/right not clipped; neckPitch −15 combo |
| 9 | fat 0.5 / 1, bend 45, carry 0.55 | hair/dress/shoulders widen together; head inside hair; hands still meet on bundle; volume round, no pinch at waist |
| 10 | mode sit / fall | hem band hidden; hair, band, scrolls attached; no floating gold bar |
| 11 | bend 60 + neckYaw 1 + carry 1 (worst case) | no gap anywhere; border continuous + unclipped; face readable 3/4, back of head never to camera |

Pass criteria: zero visible gap at hair–skull, band–hair, hand–scroll,
pendant–chest, hem band–dress; knee never outside dress above hem;
white border continuous around hair+dress+scrolls+hands, never clipped
by canvas/card edge; fat volume preserved in bend/turn; approved rest
silhouette unchanged. Render only after sheet approval, 20 machines.
