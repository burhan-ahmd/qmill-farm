# ERATOSTHENES — rig detail / accessory attachment spec

Character-detail agent deliverable. **No code edited.** Approved design
(`cast.ts:41-50`, seed 3) is unchanged; everything below is (a) how each
existing accessory must stick to its bone under the new rig opts
(`bend, neckYaw, neckPitch, carry, reach, fat, armSwing, stride, phase, mode`),
(b) exact detach risks in the current code, (c) pose recipes, (d) extra
detail that only *adds* to the approved design, (e) QA extremes.

> Snapshot note: `toon.ts` was being edited by other agents while this was
> written (2026-12-12 ~07:26 UTC). Line refs are to that snapshot:
> `FrontOpts` `toon.ts:435-462`, `bodyFront` `toon.ts:469-683`. The opts
> `bend/neckYaw/neckPitch/carry/reach/fat/armSwing/stride` are already
> consumed inside `bodyFront`; **`cast.ts` does not consume any of them yet**
> — that gap is the whole problem below.

## 0. Approved design constants (do not change)

Adult build, seed 3. `a=118, W=236, u=2.36, HH≈222, Ta≈89`,
`torsoBot≈664, chin≈420, hc≈309, crown≈198, hipY≈637`,
rest hands `hR≈[416,651], hL≈[184,651]` (design units, 600×1000, soles 975).

- Jacket `#2f5fb0`, pants `#6a5a8a`, boots `#8a5a2a`, skin `#ffe2c2`,
  moustache `#f3f0ea`, `expr:"smile_closed"` (`cast.ts:41,50`).
- White side-hair puffs ×3/side `#f4f1ea` (`cast.ts:42`), white beard
  `#ffffff` (`cast.ts:46`, shape `cast.ts:15-18`), green laurel + gold
  berries (`cast.ts:47`), gold diagonal sash + gold hem band (`cast.ts:44-45`),
  cream scroll `#f6ecd0` gripped at its **right** end by the right hand,
  sheet extending 78u left across the belly (`cast.ts:48-50`).

## 1. Bone map — every accessory, its bone, pivot, layer

| Accessory (source) | Bone | Anchor / pivot (design space, rest) | Layer | Must inherit |
|---|---|---|---|---|
| Side-hair puffs ×6 (`cast.ts:42`) | **head** | centres `300±0.98·H.a`, `hc−0.2HH+k·0.17HH`, r=19u | **behind** head (pre) | head centre/radii incl. bob, `A+headTilt+pitch·0.45` roll, neckYaw centre shift + far-side compression, fat head widening |
| Laurel leaves ×11 + berries ×3 (`cast.ts:47`) | **head** | leaf centres on head ellipse `(300+H.a·cosθ, hc+H.b·sinθ)`, θ=195°…345° step 15°, leaf 11u×4.6u rot θ+90°, berry at θ≡0 mod 45, y−4u | front, over crown | same as hair, **plus** ellipse radii must be the posed `Hh.a/Hh.b` (fat ×1.10, yaw ×(1−0.07\|yaw\|), pitch b-scale) and centre `(headCx, hcEff)` |
| Beard (`cast.ts:15-18,46`) | **head (jaw)** | top edge `hc+30u…35u`, half-width 43u, tip `hc+76u`; pivot = top-centre `[300, hc+32u]` | front, over chin/jaw, **under** mouth (mouth at `hc+20u`) | head transform; centre x = `headCx + yaw·6u`, width ×`(1−0.10\|yaw\|)·(1+0.10·fat)` |
| Moustache (`toon.ts:322-323` via `o.moustache`) | head | `mx±1.5u…15u`, `cy+12.5u…15u` | front (in `faceFront`) | already correct — drawn inside head `p.rot` (`toon.ts:669-681`); beard must never rise over it |
| Eyes/brows/mouth (`faceFront`) | head | face centre `headCx+yaw·12u`, `hcEff+sin(pitch)·0.17HH` | front | already correct |
| Gold diagonal sash (`cast.ts:44`) | **torso (chest→waist)** | band `[cx−0.8Ta, chin+0.12HH]→[cx+0.8Ta, torsoBot−0.2HH]`, w=0.1HH, clipped to torso blob `tp` | front of jacket, under beard tip & scroll | torso transform: bob, roll `A=tilt+sway+bend·0.5` about `[cx0,hipY]`, bend squash (chin), fat `Ta×(1+0.38·fat)·viewerK`, `cx0` hip shift |
| Gold hem band (`cast.ts:45`) | **torso (waist/hip)** | horizontal band at `torsoBot−0.05HH`, w=0.07HH, clipped to `tp` | front of jacket | same as sash |
| Jacket fold lines (`cast.ts:34-36`, all non-dress) | torso | clipped to `tp` | front of jacket, under sash | same as sash |
| Jacket buttons (`toon.ts:630-634`) | torso | `tcx+2u·facing`, `chin+0.12HH+i·0.2HH` | front | already correct (inside torso `p.rot`) |
| Scroll sheet + end rolls + script lines (`cast.ts:48-50`) | **handR (grip)** — or handL after grip transfer, §5 | grip point = hand centre, 6u from sheet's right edge, vertically centred (`hy−10u…hy+12u`); sheet 84u×22u | front of torso/sash/arm; grip dot **over** sheet | posed hand position (hang/carry/reach/wave + bob + roll `A` + fat `Ta`), wrist angle = forearm direction (elbow→hand) |
| Hand dots (`cast.ts:19,50` `hands(c)`) | handR / handL | rest `hR/hL` | front | **delete from cast** — `bodyFront` already draws both hands at posed positions (`toon.ts:600`); cast copy is a duplicate that floats (risk R4) |
| Boots/feet, pant legs (`toon.ts:525-539`) | ankle / hip→knee→shin | foot heel `[fx−3u·side, fy]`, toe `[fx+13u·side, fy+toeDy]` | behind torso | already posed; knee IK §4 |
| Ground shadow (`cast.ts:32`) | root | ell `[300,972]` 112×13 | behind everything | root only; x should follow `cx0` under bend; **excluded from white border** (§7) |

There are **no ears and no nose** in the approved front design (hair puffs
cover the ear line; `faceFront` draws no nose). Do not add either without a
new sheet approval — the lock says more detail, not a new face.

## 2. Exact detach risks in current code

Root cause, one sentence: **`cast.ts:25-38` (`make`) computes the accessory
context `Ctx` once from static rest geometry and draws `pre`/`post` with
`p.rot = null`, while `bodyFront` poses the body** — bob
(`toon.ts:484-486`), torso roll `A` about `[cx0,hipY]` (`toon.ts:542-544`),
bend squash + hip shift (`toon.ts:488-490`), fat scaling
(`toon.ts:479-480,546`), head roll/yaw/pitch (`toon.ts:663-681`), and arm
poses hang/carry/reach/wave (`toon.ts:553-599`). Every accessory in §1
except moustache/face/buttons is therefore detached in *any* non-rest pose.
Magnitudes below are design units at rest proportions.

- **R1 — Walk bob slides everything.** `stroll` bob amplitude
  `0.015·tall ≈ 11.7`, `march ≈ 19.4` (`toon.ts:484`). Head, torso and hands
  move ±12–19 vertically; hair, laurel, beard, sash, hem, scroll do not.
  Beard top (`hc+30u≈380`) vs mouth (`hc+20u`): bob down ⇒ beard covers
  mouth+moustache; bob up ⇒ ~12–19 gap under the jaw, beard floating on the
  chest. Sash/hem are clipped to the *static* `c.tp` (`cast.ts:44-45`) so
  the torso slides out from under its own sash and the clip shears the band
  ends. This is already live today: hero runs `mode:"stroll"`,
  `phase=(frame%36)/36` (`characters3d.ts` eratosthenes case).
- **R2 — Head tilt / torso tilt already detach the head set.** Current hero
  opts `headTilt=±4.5°`, `tilt=1.6°` plus stroll sway 1.0°: head rolls about
  the neck base (`toon.ts:667-669`), crown moves ≈17 sideways; torso roll
  moves the head centre ≈15. Laurel, beard and hair stay axis-aligned at
  rest ⇒ visible slide of the whole head set against the skull, worst at the
  laurel ends (θ=195°/345°) and beard tip.
- **R3 — Scroll is glued to the rest hand, not the posed hand.** Cast grip
  `hR=[cx+1.12Ta+7u, chin+1.04HH]` (`cast.ts:31`) equals the posed hang hand
  only at `fwd=0`, no bob, no roll, `fat=0` (cf. `hang`, `toon.ts:553-559`).
  Walk swing moves the real hand up to ≈15u in / 6u out in x and
  `10u·|fwd|+7u·fwd⁺` up in y (≈40 x / 40 y at `armSwing=1`); `wave`
  (`toon.ts:587-589`) raises the hand to `sh−0.6HH` (≈330 above the scroll);
  `reach=+1` puts it at `[tcx+1.4Ta+42u, chin+0.02HH]` (`toon.ts:566`),
  ≈110 right and ≈230 up from the scroll; `carry` brings both hands to
  centre chest/waist (`toon.ts:561-563,578-580`) while the scroll stays at
  the hip. In all four the scroll floats and the grip is empty.
- **R4 — Duplicate floating hands.** `hands(c)` (`cast.ts:19,50`) redraws
  both hand dots at rest `hR/hL` after `bodyFront` already drew posed hands
  (`toon.ts:600`). Any pose ⇒ four hands, two of them floating; also ignores
  fat hand radius `5.5u·(1+0.25·fat)` (`toon.ts:493`).
- **R5 — Bend leaves accessories behind and rolls them.** `bend` squashes
  chin/head toward the hips (`toon.ts:489-490`: at `bend=45`, chin drops
  ≈55, `hc` drops ≈75), shifts hips `cx0=300−sin(bend)·20u`
  (`toon.ts:488`), scales the upper body `viewerK=1+0.07·sin(bend)`, and
  adds roll `A += bend·0.5` (`toon.ts:543`) — i.e. a 45° bow also rolls the
  upper body 22.5° sideways in front view. Static beard/laurel/sash/scroll
  end up on the forehead/belly/air respectively. **Verify visually** that
  `bend·0.5` roll reads as a bow and not as falling sideways; if it reads
  wrong, cap the roll contribution at ≈10° (`bend·0.25`) — integrator's
  call, but accessories must follow whatever `A` is.
- **R6 — Neck yaw/pitch move the skull under static hair/beard/laurel.**
  Yaw shifts head centre `+yaw·9u`, foreshortens `Hh.a×(1−0.07|yaw|)`, face
  shifts a further `yaw·12u` (`toon.ts:670-681`); pitch moves `hcEff` by
  `sin(pitch)·0.13HH` (≈±13 at 25°), face by `0.17HH`, and rolls the head
  `pitch·0.45` (`toon.ts:668`). Static laurel leaves (centred exactly on the
  rest ellipse, `cast.ts:47`) float off the narrowed/shifted skull on one
  side and bury into it on the other; beard stays centred while the face
  turns ⇒ beard reads as a bib, not a jaw. Pitch-up also draws a neck
  (`toon.ts:664-666`) that the static beard then covers/fights.
- **R7 — Fat buries/shortens accessories.** `fat` widens head
  `a×(1+0.10·fat)` and torso `Ta×(1+0.38·fat)·viewerK`, egg `+0.12·fat`
  (`toon.ts:479,546-547`), but cast `Ctx` is fat-blind: at `fat=0.55` the
  real torso is ≈25 wider per side than the sash/hem clip `c.tp` (bands end
  inside the jacket), hair puffs at `0.98·H.a` are swallowed by the
  `1.055·H.a` skull, laurel leaf centres sink inside the outline (only tips
  show), beard (43u half-width) is narrower than the jaw, and the real right
  hand sits ≈28 right of the scroll grip.
- **R8 — `hat:"laurel"` is a silent no-op with a side effect.** `hatOn`
  (`toon.ts:351-422`) has no `laurel` case, so nothing draws — intended,
  laurel is cast-drawn — but `brim` evaluates true
  (`toon.ts:678`: hat set and not hair/bonnet/cap), raising brows from 20u
  to 17u (`toon.ts:316`). Keep or fix deliberately; don't let a future
  `hatOn` cleanup change the approved brow line unnoticed.
- **R9 — Texture cache will freeze the new opts.** `textureFor` cache key
  (`characters3d.ts:70-76`) quantizes only
  `expr/mode/phase/look/blink/tilt/headTilt/wave/facing`. Poses differing
  only in `bend/neckYaw/neckPitch/carry/reach/fat/armSwing/stride` will
  reuse a stale texture — accessories will *appear* detached/frozen even
  after cast is fixed. Integrator must add the new opts to the key
  (suggested steps: bend 3°, neckYaw 0.125, neckPitch 3°, carry 0.125,
  reach 0.125, fat 0.125, armSwing 0.25, stride 0.25).

## 3. Integration contract (what cast needs from bodyFront)

Do **not** re-derive pose math in `cast.ts` — it will drift. `bodyFront`
should return (or write into an out-param) the posed anchors, and `make`
passes them to `pre`/`post` as an extended `Ctx`. Minimum anchor set:

```ts
type RigAnchors = {
  u: number; HH: number; ow: number; light: number;
  hipY: number; cx0: number;                 // root / bend hip shift
  torso: { tcx: number; chin: number; torsoBot: number; Ta: number; tp: P2[]; rot: number[] | null }; // rot = [rad(A), cx0, hipY]
  head:  { cx: number; hc: number; chin: number; crown: number; a: number; b: number; hp: P2[];
           yaw: number; pitch: number; rot: number[] | null }; // cx=headCx, hc=hcEff, a/b=Hh, rot as toon.ts:669
  armR: { sh: P2; el: P2; hand: P2; front: boolean };
  armL: { sh: P2; el: P2; hand: P2; front: boolean };
  handR: number;                              // posed hand radius (fat)
};
```

Draw-order / transform rules for Eratosthenes `pre`/`post`:

1. `pre` (hair puffs): set `p.rot = head.rot`, draw at
   `(head.cx ± 0.98·head.a·(side compression), head.hc − 0.2HH + k·0.17HH)`,
   far-side puff radius ×`(1−0.18·max(0,−yaw·side))`, near-side ×1.0.
   Reset `p.rot=null` after. (Puffs stay behind the skull: `pre` runs before
   `bodyFront`.)
2. `post` torso group (sash, hem, folds): `p.rot = torso.rot`, clip to
   **posed** `torso.tp`, band endpoints from posed `tcx/chin/torsoBot/Ta`.
3. `post` head group (beard, then laurel): `p.rot = head.rot`; beard centre
   `head.cx + yaw·6u`, top `head.hc + 30u·(b-scale)`, width factor
   `(1−0.10|yaw|)(1+0.10·fat)`; laurel leaf centres on
   `(head.cx + head.a·cosθ, head.hc + head.b·sinθ)`.
4. `post` scroll group: no `p.rot` (anchors already in design space);
   translate sheet so grip = posed hand, rotate sheet about the grip by the
   wrist angle (§5). Draw grip dot last, radius `anchors.handR`.
   Remove `hands(c)` entirely (R4).
5. Ground shadow: centre x = `cx0`, drawn first, excluded from border.

Acceptance: at rest opts (`mode:"stand"`, all new opts 0) the result must be
pixel-identical to the approved sheet pose.

## 4. Walk cycle + knee bend (hero)

Phase convention (`toon.ts:528-538`): left leg lifts `phase∈(0,0.5)` peaking
0.25, right leg peaking 0.75; both feet planted at phase 0 / 0.5; bob lowest
at contact, 2 bobs/cycle. Arm swing is correctly counter-phase: right arm
forward while left leg forward (`hang(1,+sw)` vs `hang(−1,−sw)`,
`toon.ts:570,582,598`).

- **Knee flaw to fix/verify:** `leg2` uses `l1=l2=0.53·rest`
  (`toon.ts:496`), total leg 1.06× hip→ankle distance, so the IK knee bows
  outward `h≈0.175·rest≈57` **even at contact** — permanent bow-legs, and
  the swing push `+side·up·0.1` (`toon.ts:502`) adds more. Target per lock:
  contact knee offset ≤8 (nearly straight, 0–10°), swing-through peak
  30–45 outward+down (40–70° flex read in front view), i.e. `l1=l2≈0.505·rest`
  with the outward pole scaled by `up/L` instead of constant. Foot pitch
  `toeDy` (`toon.ts:536`) already gives toe-up→plant; keep.
- Hero walk recipe (scroll in right hand, damped swing on the scroll arm):

```ts
{ mode: "stroll", phase: (frame % 36) / 36, stride: 0.85, armSwing: 0.45,
  bend: 4, fat: 0.55, neckYaw: residual /* camera, §6 */, neckPitch: 4,
  headTilt: -sway * 0.6 /* counter-roll, head stable */, look: 0.3 }
```

  `armSwing` is global; the scroll arm must swing less than the free arm or
  the scroll seesaws. Either pass `armSwing:0.45` globally (free arm also
  damped — acceptable for an elder scholar) or, better, integrator damps
  the grip arm inside `bodyFront` when `carry>0`/prop grip: grip-arm
  `fwd ×0.3`. Scroll sheet angle during walk: wrist angle clamped ±8°,
  lagging the hand by ~2 frames of phase (sheet stays near-horizontal —
  he is carrying it level, §5).
- Carry-walk (both hands, §5): `armSwing:0` (carry overrides swing anyway
  via blend `toon.ts:580`), `stride:0.6`, `bend:7`, smaller steps, more knee
  flex — weight read. Bob stays; scroll+both hands bob **with** the torso
  anchors, zero relative motion at grips.

## 5. Carry the scroll properly

Approved rest: one-hand grip at the sheet's right end, sheet across the
belly, left hand free at the hip (left hand is ≈49 from the sheet's left
end — it is *not* a two-hand hold today). Three sanctioned grips:

1. **Rest / present (approved):** `carry:0, reach:0, mode:"stand"`.
   Grip = handR, sheet angle 0°, grip dot over sheet. Sheet left end must
   clear the sash diagonal visually (it crosses it — sheet is front layer,
   fine).
2. **Read / two-hand carry:** `carry:0.65, bend:14, neckPitch:18,
   neckYaw:0.15, fat:0.55, mode:"stand"` (or stroll variant §4).
   Sheet centred on `tcx`, top edge at `chin+0.62HH`, angle = mean wrist
   angle clamped ±6°. **Hands must land under the sheet at its quarter
   points** `tcx±34u`, `sheetY+14u` (fingers under, grip dots over the
   bottom edge). Current `carryArm` hands meet at `tcx±(15−7·carry)u`
   (`toon.ts:563`) — only ±10u at carry 0.65, a centre cluster under an
   84u sheet. Integrator: widen carry hand separation for wide props
   (target ±34u at carry≥0.5) or accept centre-cluster only for
   `carry≤0.35` (lifting, not reading). Elbows out at
   `tcx±(1.08Ta+9u)` (`toon.ts:562`) is correct for this read.
   Blend `carry 0→0.65` over ≥12 frames; sheet grip point lerps
   handR→centre, left hand arrives at left quarter point — no pop, sheet
   never leaves the right grip during the blend.
3. **Measure / point at sky:** the right arm must point, so the scroll
   **transfers to handL** (mirror sheet: grip 6u from left edge, sheet
   extending right across belly) — matches the hero activity already
   choreographed in `char2d-anim.ts` (scroll arm left, pointing arm right).
   Recipe: `reach:0.85+0.1·sin(sweep), bend:−6, neckPitch:−16,
   neckYaw:0.35, headTilt:−4, fat:0.55, mode:"stand"`, `look:0.8`.
   Transfer rule: swap grip when `reach` crosses 0.3 rising / 0.15 falling
   (hysteresis), during a 6-frame dip of both hands to waist height so the
   swap reads as a hand-off, not a teleport. Alternative if transfer is
   rejected on the sheet: keep scroll in handR and point *with* it
   (`reach:0.7`, sheet rotated −35° about grip like a presenting staff) —
   simpler, no transfer, but he then points with the scroll, not a finger.
   **Sheet approval needed for whichever is chosen.**
- **Wave:** `wave` drives the right arm (`toon.ts:587-589`) ⇒ same conflict
  as reach. Hero waves only with scroll transferred to handL
  (`wave:sin(t·2)`, `carry:0, bend:2, neckYaw:0.3`), or not at all —
  greeting-point via `reach:0.75+0.15·sin(t·2)` is the safer hero gesture.
  Never `wave` + scroll-in-right-hand (R3).
- Wrist angle definition (all grips): `atan2(hand.y−el.y, hand.x−el.x)`
  mapped so hang pose = 0°, clamped ±40° for reach, ±8° walk, ±6° carry.
  Sheet rotates about the grip point only; end rolls and script lines are
  children of the sheet transform.

## 6. Bend + neck-turn recipes

```ts
// bow / inspect the shadow on the ground
{ mode:"stand", bend:32, neckPitch:14, neckYaw:0.2, carry:0.35, fat:0.55, headTilt:3 }
// deep bend (QA / picking up) — knees must flex too, see below
{ mode:"stand", bend:45, neckPitch:8, carry:0.5, fat:0.55 }
// neck-turn acting (torso still, head leads; camera residual adds on top)
{ mode:"stand", neckYaw:0.7, neckPitch:-6, look:0.6, facing:1, headTilt:4, fat:0.55 }
{ mode:"stand", neckYaw:-0.7, neckPitch:10, look:-0.6, facing:-1, headTilt:-4, fat:0.55 }
```

- Bend currently flexes no knees (legs straight, hips shift back
  `toon.ts:488,531`). Lock requires waist+hip+knees. Integrator spec:
  hip drop `0.16·HH·sin(bend)` (cap at bend 45), feet widen `+8u·sin(bend)`,
  knee pole outward `+26·sin(bend)` — accessories then follow anchors as
  in §3; beard tip must clear the scroll top edge at bend 45 + carry 0.5
  (beard tip `hc+76u` vs sheet top `chin+0.62HH`: check on sheet, shorten
  carry height to `carry:0.4` if they touch).
- Neck-turn: `facing` sign follows `neckYaw` when `|neckYaw|>0.35`, else
  camera residual; `look ≈ 0.8·neckYaw`. Hair/beard/laurel follow §3.3 —
  far-side hair puff compresses, beard shifts `yaw·6u`, laurel ellipse uses
  `Hh.a`. Face features alone sliding is a FAIL (lock).
- Camera face-turn: neck leads, torso lags — drive `neckYaw` from residual
  angle first (±0.55 max acting), `tilt/facing` follow at 0.4× with lag;
  residual face angle stays inside ±40°, back never to camera.

## 7. Fat 3D volume + white border

- **Fat:** propose hero default `fat:0.55` (elder scholar belly/cheeks;
  torso `Ta≈89→114`, head a +5.5%, limbs +30%, hands +14%). `fat:0` remains
  the approved-sheet proportions, so **0.55 needs sheet re-approval** —
  silhouette changes, design doesn't. Cheek volume: head b only +4%·fat
  (`toon.ts:480`); beard width factor `(1+0.10·fat)` (§3.3) keeps the jaw
  covered. Shading crescents already scale with the blobs; sash/hem/scroll
  follow anchors. Volume must not squash away under bend: `viewerK` growth
  (+7% at bend 90, +5% at 45) compensates the squash — verify belly still
  reads at bend 45.
- **White border: does not exist yet** in `cast.ts`/`toon.ts`. Spec:
  continuous white silhouette border **10 design units** (≈4.2u, inside
  RIG_QA's 8–14) outside the ink outline, around hair, laurel, beard, body
  **and scroll**, excluding the ground shadow. Implementation that cannot
  detach: render the character to an offscreen canvas, stamp its silhouette
  in white at 16 offsets on a 10-unit circle, then draw the character over
  it — border is derived from the final posed pixels, so it follows every
  pose/accessory automatically. (Per-shape white under-strokes in cast
  would double-draw at overlaps and break at the scroll/torso junction —
  do not do it that way.)
- **Padding/clip:** canvas/card are exactly 600×1000
  (`characters3d.ts` `textureFor`, `cardGeo`). Rest silhouette extremes:
  hair puff edge x≈461, scroll right edge x≈430, crown/laurel top y≈187 —
  horizontal/top padding is ample. **Bottom is not:** soles 975 + foot
  stroke ≈984, shadow to 985 ⇒ only ≈15 to the canvas edge; a 10-unit
  border + ink half-width clips at the feet. Reach pose hand x≈524 +
  scroll/border ≈545 still fits. Required: pad the design space
  (e.g. canvas 640×1040, translate +20/+20, card geometry adjusted to
  match) or shift soles up ≥14 — integrator's choice, but border must be
  fully visible at feet in every pose, including bend (head lowers, feet
  don't) and walk toe-off.

## 8. Detail enhancements (additive only, code-ready)

All snippets assume the §3 anchors (`c.head`, `c.torso`, `c.armR`, `c.u`,
`c.HH`) and the §3 `p.rot` groups. Colours are shades of existing palette;
nothing recolours or reshapes the approved design. Each needs sheet
approval as part of the "more detail" pass.

Beard strands + laurel veins (head group, after beard/laurel base):

```ts
// beard strand strokes, clipped inside the beard shape b (cast.ts:15-18 pts, posed)
p.clip(b, () => { for (const dx of [-26, -13, 0, 13, 26])
  p.stroke([[cx + dx * u, hc + 40 * u], [cx + dx * 0.8 * u, hc + 62 * u], [cx + dx * 0.45 * u, hc + 74 * u]], 1.5 * u, "#d8d4e4"); });
// laurel leaf centre vein + berry highlight (inside the cast.ts:47 loop, posed ellipse)
p.stroke([[x - 8 * u * Math.cos(r + Math.PI / 2), y - 8 * u * Math.sin(r + Math.PI / 2)],
          [x + 8 * u * Math.cos(r + Math.PI / 2), y + 8 * u * Math.sin(r + Math.PI / 2)]], 1.2 * u, "#35702a");
if (a % 45 === 0) p.dot(x - 1.2 * u, y - 5.2 * u, 1.3 * u, "#fff3c4");
// hair puff inner curl (pre, per puff centre px,py)
p.arc(px, py, 9 * u, 9 * u, 200, 480, 1.6 * u, "#d8d4e4");
```

Sash tassels + hem diamonds (torso group, posed `tcx/chin/torsoBot/Ta`):

```ts
// tassel fringe at sash hip end (lower-right end of cast.ts:44 band)
for (let k = 0; k < 4; k++) { const tx = tcx + (0.62 + k * 0.09) * Ta;
  p.stroke([[tx, torsoBot - 0.24 * HH], [tx - 2 * u, torsoBot - 0.1 * HH]], 2 * u, "#c9962b"); }
// hem diamond row inside cast.ts:45 band
for (let k = -3; k <= 3; k++) { const x = tcx + k * 22 * u, y = torsoBot - 0.05 * HH;
  p.poly([[x - 6 * u, y], [x, y - 7 * u], [x + 6 * u, y], [x, y + 7 * u]], "#2f5fb0", 1.2 * u); }
// jacket collar V above sash (chest bone)
p.band([[tcx - 0.34 * Ta, chin + 0.02 * HH], [tcx, chin + 0.3 * HH]], "#f0c040", 4 * u, 1.2 * u);
p.band([[tcx + 0.34 * Ta, chin + 0.02 * HH], [tcx, chin + 0.3 * HH]], "#f0c040", 4 * u, 1.2 * u);
```

Scroll storytelling detail (sheet-local coords, grip at origin, sheet
`x∈[−78u,+6u]`, `y∈[−10u,+12u]`; rotate/translate with sheet):

```ts
// gold finial caps on both roller ends + red wax seal near grip
for (const x of [-78 * u, 6 * u]) { p.dot(x, -13 * u, 3.4 * u, "#f0c040"); p.dot(x, 15 * u, 3.4 * u, "#f0c040"); }
p.ell(-14 * u, 6 * u, 4.5 * u, 4.5 * u, "#c0353a", 1.4 * u);
// measuring diagram on the sheet: sun dot, stick, shadow line, arc — his experiment
p.dot(-64 * u, -4 * u, 3 * u, "#f0a030");
p.stroke([[-52 * u, 8 * u], [-52 * u, -4 * u]], 2 * u, "#7a4a2a");            // stick
p.stroke([[-52 * u, 8 * u], [-38 * u, 8 * u]], 2 * u, "#a0784a");            // shadow
p.arc(-52 * u, 8 * u, 14 * u, 12 * u, 270, 360, 1.4 * u, "#c0353a");         // angle arc
// extra script lines left of diagram + red initial
p.stroke([[-34 * u, -4 * u], [-10 * u, -4 * u]], 1.6 * u, "#a0784a");
p.dot(-34 * u, 4 * u, 2.2 * u, "#c0353a");
```

Wrist cuffs (forearm bone, draw before scroll grip dot; jacket shade +
gold trim, centred on elbow→hand at 82%):

```ts
for (const a of [c.armR, c.armL]) { const [ex, ey] = a.el, [hx, hy] = a.hand;
  const cxp = ex + (hx - ex) * 0.82, cyp = ey + (hy - ey) * 0.82;
  p.ell(cxp, cyp, 6.5 * u, 6.5 * u, "#24509a", 1.6 * u); }
```

Optional, sheet-approval-gated: bushy white brows to match moustache/beard
(needs an `Outfit.browCol` in `toon.ts`, default ink; hero `#f3f0ea`,
taper widths 6.5u/3u). This changes the face read — do not ship unapproved.

## 9. QA extremes to test (hero-specific)

Render sheet/test poses at each; PASS = no visible gap/slide at any anchor
(grip gap ≤2, beard-top offset from rest relation ≤4, laurel leaf centres on
posed head ellipse ±3, border 10±2 continuous, nothing clipped).

| # | Pose opts | Check |
|---|---|---|
| Q1 | rest `stand`, all 0 | pixel-match approved sheet; border present, feet not clipped |
| Q2 | `stroll, phase 0 / .25 / .5 / .75, stride .85, armSwing .45, fat .55` | knee straight at contact (0/.5), flexed peak (.25/.75); scroll grip zero relative motion; beard never covers mouth; sash follows torso |
| Q3 | `march, phase .25, stride 1.4, armSwing 1.2` | extreme swing: scroll angle clamp ±8°, no grip gap, border intact at toe-off |
| Q4 | `bend 30 / 45 / 60, carry .5, neckPitch 8` | hair/laurel/beard/sash/scroll all follow; knees flex; beard tip clears scroll; roll read = bow, not fall (R5) |
| Q5 | `bend −20, neckPitch −20, reach .85` | look-up: neck visible, beard swings with jaw, laurel stays on crown, scroll (handL) grip locked |
| Q6 | `neckYaw ±1, neckPitch ±25, headTilt ±25` (separately + combined) | far hair puff compresses, beard shifts with face, no laurel float/bury either side |
| Q7 | `carry 0→.65` blend frames + `carry 1` | hands land quarter points ±34u; sheet never leaves right grip mid-blend; elbows out |
| Q8 | `reach −1 / +1`, `wave ±1` (scroll in handL) | grip transfer hysteresis, no teleport; border padding at reach +1 (hand x≈524) |
| Q9 | `fat 0 / .55 / 1` × Q2/Q4 | sash/hem reach torso edges, hair/laurel not buried, beard covers jaw, belly volume survives bend squash |
| Q10 | camera residual sweep `neckYaw −.55→.55` with torso lag | head leads, torso follows, face inside ±40°, accessories turn with head — no feature-only slide |
| Q11 | cache: same pose, vary only `bend` (then only `fat`, only `carry`) | texture actually updates (R9) |

Fail rule per `RIG_QA.md`: any FAIL ⇒ fix rig, re-QA same frame; sheet
approval (incl. fat 0.55, scroll-transfer choice, §8 details) before render;
render on 20 machines.
