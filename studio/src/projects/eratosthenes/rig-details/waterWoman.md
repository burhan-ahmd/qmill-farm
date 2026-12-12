# waterWoman — Rig Detail (head-jar balance)

Scope: `cast.ts` `waterWoman` (seed 19) + `toon.ts` `bodyFront`/`FrontOpts`
+ `CHARACTER_STYLE_LOCK.md` (full human rig, fat volume, white border).
**Approved design unchanged** — ye file sirf attachment, pose limits aur
extra detail define karti hai. Koi colour, silhouette ya accessory change nahi.

## 1. Approved identity — LOCKED, do not redesign

| Part | Locked value (cast.ts) |
|---|---|
| Build / seed / expr | adult (`a=118, torso=1.1, legs=1.4, tw=0.8`), seed `19`, `smile_closed` |
| Skin | `#f5c9a0` |
| Dress / jacket (bodice) | dress `#a8372f`, jacket `#b8403a`, pants `#3b3f52`, boots `#2a2330` |
| Hair mass (pre) | ellipse `(300, hc+0.10·HH)`, `rx=1.08·H.a, ry=1.12·H.b`, `#2a2330`, outline `ow` |
| Braid (pre) | 5 ellipses, `k=0..4`: `x=300+0.95·H.a+2k·u`, `y=hc+0.40·HH+0.20k·HH`, `rx=14u, ry=17u`, `#2a2330`, outline `0.7·ow` — screen-right, tip ≈ `chin+0.70·HH` |
| Hair cap (post) | `topCap(crown+0.26·HH, 1.03)`, `#2a2330` |
| Head band (post) | teal `#2f8a6f`, `8u` band at `crown+0.28·HH`, clipped to `hp`, gold `#f0c040` `2u` centre stroke |
| Jar (post) | `jar(c, 300, crown−10u, 0.9, "#2f9aa8")` — body ellipse `rx=27u, ry≈31u`, bottom ≈ `crown+32` design units (cap ke andar seat overlap), mouth top ≈ `crown−119` units |
| Apron (post) | cream `#f3e6c4` trapezoid `cx±34u @ torsoBot+0.12·HH` → `cx±44u @ torsoBot+0.50·HH`, outline `2.4u` |
| Pendant (post) | teal drop `#4fd0e0`, `7u×9u` at `(cx, chin+0.45·HH)` |
| Hands (post) | ink dots `5.5u` at `hL/hR = cx∓(1.12·Ta+7u), chin+1.04·HH` (sheet pose) |

Design space `600×1000`, soles `y=975`, `u = W/100`, `W=2·H.a`, `HH=2·H.b`
(HH ≈ 222, u ≈ 2.36 for seed 19). Jar top ≈ y 79 — white border ke liye
top padding maujood hai, lekin raised hand / bend mein dobara check lazmi (§8).

## 2. Bone map

```
root (ground, sole y=975)
└─ hips (300, hipY = torsoBot−0.12·HH)          ← bob, lateral sway, walk lean
   ├─ waist/spine → chest (tcx, torsoBot−T.b)   ← bend, counter-rotation
   │  ├─ neck (300, chin) → head (300, hc)      ← neckYaw / neckPitch / headTilt
   │  │  ├─ hairMass, hairCap, headBand         [head child, z: mass behind, cap+band front]
   │  │  ├─ braid[0..4]                         [head child, root behind hair mass, z behind torso]
   │  │  ├─ face (smile_closed, brows, look)    [head child]
   │  │  └─ JAR  ★                              [head child — §3, zero lag]
   │  ├─ shoulderL/R (tcx∓0.85·Ta, chin+0.12·HH)
   │  │  └─ upperArm → elbow → forearm → wrist → hand (ink dot 5.5u)
   │  ├─ bodice (jacket blob) + pendant         [chest child]
   │  └─ apron top edge                         [waist child; hem free, §6]
   ├─ dress skirt blob (a=0.49·W, hem sole−0.35·HH)  [hip child, hem sway §5]
   └─ hipL/R → thigh → knee → shin → ankle → foot (#2a2330)
```

Anchor rules:

- **Jar anchor** = crown seat point `(300, crown)` in head-local space.
  Jar geometry hamesha isi anchor se offset (`crown−10u` call point) — kabhi
  screen/world coordinates se nahi.
- **Braid root anchor** = `(300+0.95·H.a, hc+0.40·HH)` head-local; har
  segment pichhle segment ka child (chain), sirf root head se locked.
  Braid anatomical right hai: `facing=−1` / neckYaw par braid head ke saath
  foreshorten/centre ki taraf aaye — screen-x par chipki na rahe, aur
  mirror par doosri taraf duplicate na bane.
- **Band anchor** = head-local `crown+0.28·HH`, clip hamesha *transformed*
  `hp` se (unrotated `hp` se clip = band sar se phislega, §4).
- **Apron** waist child hai, dress ka hissa nahi: bend mein top edge waist
  ke saath, hem gravity se halka peeche lag (≤4°) — lekin apron kabhi dress
  se alag float na kare, top corners hamesha dress par chipke.
- **Pendant** chest child; bend mein chest ke saath jhuke, alag pendulum
  swing sirf ±3° tak (zyada = detach feel).

## 3. Jar-on-head — MUST follow head exactly ★

Ye is character ka sab se critical attachment hai. Rules:

1. **Same transform, zero lag.** Jar head bone ka rigid child hai: bob,
   sway, tilt, bend, neckYaw foreshorten, neckPitch, headTilt, fat head
   scale — sab bilkul head wala matrix. Koi spring, lag, smoothing ya
   independent counter-rotation jar par **nahi**. Relative jar↔head
   rotation hamesha `0.0°`, centre offset crown axis se ≤ 2 design units.
2. **Jar level rakhna hai to head level rakho.** Balance acting neck se
   hoti hai: `headTilt ≈ −0.85 × (tilt + sway)`, clamp ±6° (§5) — jar ko
   alag se seedha karna detach bug hai, acting nahi.
3. **Seat contact kabhi na toote.** Jar bottom cap ke andar ≈32 units
   overlap karta hai; har frame contact gap = 0. Overlap ke andar ek
   chhota woven head-pad ring (cream `#f3e6c4` / teal stitch, apron+band
   colours se) add kar sakte hain — zyadatar jar ke neeche chhupa, sirf
   kinara dikhe; silhouette change nahi, seat parhna asaan ho jata hai.
4. **Water slosh sirf andar.** Jar shell rigid; slosh sirf mouth ki water
   ellipse tilt (±4°, walk phase se) aur highlight shift se dikhao.
   Kabhi kabhar ek drip jar ki bahar wali deewar par — jar-local, head ke
   saath move kare.
5. **Hand steady — reach limit ka khayal.** Sheet pose mein haath neeche
   hain (approved). Balance walk mein right arm utha kar jar ki taraf
   ishara/thaamne ka pose tabhi jab IK bina stretch ke pahunche: shoulder
   `(tcx+0.85·Ta, chin+0.12·HH)` se jar belly `(300+27u, crown−17u)` tak
   faasla ≈ 289 units hai, jabke maujooda arm lambai (hang pose) ≈ 205–230
   units — **haath jar tak nahi pahunchta**. Is liye: ya arm raised
   balance pose mein jar ke barabar hawa mein rahe (palm up, elbow
   20–40° bend, fingertips band ki bulandi par), ya rig arm lambai
   barhaye to stretch ≤5% aur elbow kabhi poora seedha (lock) na ho.
   Hand dot ko alag se jar par chipkana = detach, mana hai.
   Left (free) arm counter-balance: bahar-neeche, chhota swing (§5).

## 4. Detach risks — current code mein (fix lazmi)

1. **`make()` pre/post `p.rot = null` par draw hote hain** (cast.ts):
   hair mass, braid, cap, band, jar, apron, pendant, hands sab fixed
   `Ctx` coordinates par hain, jabke `bodyFront` andar bob (march
   ±0.025·tall ≈ ±19 units, stroll ≈ ±12), sway `1.6°·sin(2π·phase)`
   hip pivot par, aur headTilt chin pivot par lagata hai. Natija: jar sar
   se phisalta/float karta hai, braid root hair mass se alag hota hai,
   apron dress se shift hota hai. Sheet pose `tilt:2, headTilt:−2` par bhi
   jar ≈ 8–10 units off-seat ho sakta hai.
   **Fix:** `Ctx` ko body transform (bob+sway+bend, hip pivot) aur head
   transform (body + headTilt/neck, chin/neck pivot) expose karo; pre
   (hair/braid) aur post ke head-parts head transform mein, apron/pendant
   body transform mein draw hon. Snippet §7.
2. **`FrontOpts` ke naye fields declare hain, implement nahi:**
   `bend, neckYaw, neckPitch, carry, reach, fat, armSwing, stride`
   `bodyFront` destructure hi nahi karta — ye values dene se kuch nahi
   hota. WaterWoman ke pose params (§5–6) inhi par depend karte hain;
   pehle rig implementation, phir pose tuning.
3. **Dress legs static hain:** `o.dress` branch mein feet hamesha
   `300±12u, sole−4u`, koi phase/knee/ankle nahi; dress hem
   `sole−0.35·HH` thigh+knee ko dhakta hai. Balance walk (§5) is branch
   mein mumkin nahi — dress ke neeche asal two-bone legs chalni chahiyein,
   hem sway/slit se knee+shin parha jaye (§5).
4. **`hat:"band"` `hatOn` mein no-op hai** (sirf shako/cap/hair/tophat/
   bonnet handle hote hain) lekin `brim=true` ho jata hai, is liye brows
   `17u` par aate hain `20u` ki bajaye. Approved face yahi hai — rig
   refactor mein brow height badalna design change hoga; `17u` preserve karo.
5. **Braid z-order:** braid `pre` mein hai, torso/dress us ke upar draw
   hota hai — neeche wale segments dress kinare ke peeche chhupte hain
   (intended, shoulder ke peeche). Head transform lagane par bhi yehi
   z-order rakho; braid ko post mein le jana design badal dega.
6. **Jar `post` mein face ke baad draw hota hai** — cap/band ke upar sahi
   hai, lekin neckPitch down par jar ko forehead/band ko dhakna nahi
   chahiye; pitch limit §6 isi liye chhoti hai.
7. **Facing:** `Ctx.cx = 300+3u·facing` sirf apron/pendant/hands shift
   karta hai, jar/braid/band `300` par fixed hain — facing turn par jar
   sar ke centre se hat jayega. Sab head-parts ek hi head-local frame se.

## 5. Balance walk — small steps, knee, carry

Jar sar par hai: chaal ehtiyaat wali, generic walk se chhoti aur stable.
`mode:"stroll"` base rakho, march kabhi nahi (bob ±19 units jar seat ko
jhatka dega).

| Param | Value | Note |
|---|---|---|
| `stride` | 0.45–0.60 | chhota qadam; foot excursion generic ka aadha |
| Hip swing | ±14–18° | generic ±30° nahi |
| Knee bend | contact 5–12°, swing-through 35–50° | dress hem ke neeche se parha jaye; hem sway phase se ±3°, apron hem lag ≤4° |
| Ankle | heel-strike +12°, toe-off −15° | foot flat zyada dair (double support lamba), foot slide zero |
| Bob | body height ka 1–1.5%, 2/cycle | neck bob absorb kare; jar par jhatka nahi |
| Forward lean | 2–4° | wazan sar par hai, aage jhukna kam |
| Lateral sway (hips) | ±2–3° | wazan transfer dikhe, lekin… |
| Head counter-tilt | `−0.85×(tilt+sway)`, clamp ±6° | sar+jar level (§3.2) |
| `armSwing` | raised arm 0; free arm ±15° max | dono baazu kabhi saath swing nahi |
| Elbow | raised 20–40°, free 15–30° | balance pose §3.5 |
| `look` | aage/neeche raaste par, halka | `smile_closed` + blink qaim |
| Phase samples QA | 0.00 / 0.25 / 0.50 / 0.75 | har phase par jar seat + braid root check |

Carry read: wazan qadmon ki ehtiyaat, level sar, raised balance arm aur
chhote steps se parha jaye — jar ko hilana/dolana carry nahi, girna lagega.

## 6. Bend carefully + neck minimal (jar on head)

Generic RIG_QA extremes (bend 45–60°, neckYaw ±35°, headTilt ±25°) is
character par **jar-on haalat mein lagu nahi** — woh sirf jar-off test hain.

| Joint | Jar-on acting | Jar-on test max | Jar-off QA extreme |
|---|---|---|---|
| Waist bend | 0–18° | 25° (deep careful) | 45°, test 60° |
| Knee (bend ke saath) | 20–40° | 50° | 70–90° |
| Neck yaw | ±12° | ±15° | ±35° |
| Neck pitch | −6° (upar) … +10° (neeche) | +12° | −20° / +25° |
| Head tilt | ±6° | ±8° | ±25° |
| Waist twist | ±10° | ±12° | ±25° |

- Bend waist+hip+knee teeno se (squat-lean), sirf sprite tilt nahi;
  bend ke saath `neckPitch ≈ −0.7×bend` (clamp table ke andar) taake
  sar+jar level rahein; jar world tilt ≤5° har frame.
- Camera face-turn jar-on haalat mein neck se nahi, **torso/hips lagged
  yaw** se karo; residual face angle ±25° band ke andar, peeth kabhi nahi.
- Jar utaarna/rakhna ho to sequence alag hai: rukna → knee bend 50–70° +
  waist 25–30° → dono haath jar par (tab carry grip rules: elbows bend,
  wrists jar ke neeche, haath kabhi alag nahi) → jar zameen/satah par.
  Ye transition sheet par approve hue baghair video mein nahi.

## 7. Fat volume, white border, extra detail

**Fat:** approved adult proportions par `fat ≈ 0.35–0.50` target (param
abhi implement nahi, §4.2). Dress `a` +6–10%, bodice/gaal golai barhe,
apron width dress ke saath scale ho (34u/44u ratio qaim), lekin jar,
braid segment size aur band width fat se **scale nahi** hote (head halka
wider ho to sirf seat anchor head ke saath move kare). Bend/squash mein
volume preserve: squash ≤3%, dress/apron khinch kar patle na hon.
Two-tone shading (`gradFill` dress, `shadedFill` cap/hair) bend/turn ke
saath move kare.

**White border:** silhouette union ke gird 8–14 design units (≈4–6u),
ink outline ke bahar, har taraf barabar — jar mouth, braid tip, apron
hem, raised hand, feet sab shamil. Border per-part nahi: jar↔cap,
braid↔dress, apron↔dress ke darmiyan safed line nahi aani chahiye.
Canvas/card edge se kam az kam border-width padding; sab se ooncha point
jar mouth (≈y 79) aur raised hand — dono par clip check lazmi.

**Extra detail (design change kiye baghair):**

- Braid: har segment par alternating halki shade crescent + 2–3 strand
  strokes; tip par chhota teal/gold tie (band colours) — naya silhouette
  accessory nahi, maujooda braid ki detail hai.
- Band: gold centre stroke ke saath chhote stitch dots; knot braid wali
  taraf halka sa.
- Jar: 2 incised horizontal bands (maujooda `shade(col,0.7)` stroke ki
  tarah), mouth par water ellipse, ek drip, highlight qaim.
- Apron: pocket outline + stitch dashed kinara + hem trim line (cream par
  halki shade), pendant ke liye patli cord chest se.
- Dress hem par patli gold/teal trim line (band/apron palette), bodice
  cuff par wahi trim — palette approved colours ke andar hi rahe.
- Koi naya accessory (earring, doosra prop) sheet re-approval ke baghair nahi.

## 8. Snippets

Pose params (rig fields implement honay ke baad; abhi `bend/neckYaw/fat/
stride/armSwing` no-op hain — §4.2):

```ts
// sheet / activity pose (approved: tilt 2, headTilt −2 — jar head-lock ke saath)
const sheet = { tilt: 2, headTilt: -2, expr: "smile_closed", fat: 0.4 } as const;

// balance walk, phase 0..1 — chhota qadam, sar level, jar rigid
const balanceWalk = (phase: number) => ({
  mode: "stroll", phase, stride: 0.52, armSwing: 0.25,
  tilt: 2.5 * Math.sin(2 * Math.PI * phase),          // hips sway
  headTilt: -0.85 * 2.5 * Math.sin(2 * Math.PI * phase), // clamp ±6
  neckYaw: 0.15 * Math.sin(2 * Math.PI * phase),      // ≈ ±5°-ish, limit ±12°
  neckPitch: 4, look: 0.3, fat: 0.4, expr: "smile_closed",
} as const);

// careful bend, k = 0..1 — jar level, neck compensate kare
const carefulBend = (k: number) => ({
  bend: 20 * k,                       // jar-on max 25 test, acting ≤18–20
  neckPitch: Math.max(-6, -0.7 * 20 * k + 4),
  headTilt: 0, fat: 0.4, expr: "smile_closed",
} as const);
```

Attachment fix ki shakal (`make()`/`Ctx` refactor — jar hamesha head
transform mein, apron body transform mein):

```ts
// Ctx mein do transforms expose karo, bodyFront wale hi pivots:
//   body: rot about (300, hipY)  = tilt + sway + bend, bob offset ke saath
//   head: rot about (300, chin)  = body + headTilt + neckPitch, neckYaw foreshorten
// pre:  hairMass + braid        -> p.rot = c.headRot
// post: cap + band + JAR        -> p.rot = c.headRot   // ★ jar = head, zero lag
// post: apron + pendant         -> p.rot = c.bodyRot
// hands: arm IK ke wrist point se, fixed hL/hR sirf sheet pose ke liye
```

## 9. QA extremes — waterWoman specific

Har test mein: jar↔cap gap = 0, jar-head relative rotation `0.0°`,
braid root hair mass se juda na ho, band sar par chipka, apron top
corners dress par, white border continuous aur clip-free.

- [ ] Sheet pose `tilt:2, headTilt:−2` — jar seat centred, braid poori
      dikhe (dress ke peeche wala hissa intended), apron/pendant aligned.
- [ ] Balance walk phase `0.00/0.25/0.50/0.75` — chhota step, knee
      35–50° swing mein parha jaye, sar+jar level (±6°), foot slide nahi,
      raised arm jar ko chhoone ka jhoota dawa na kare (§3.5).
- [ ] Head tilt `±6°` jar-on, `±25°` jar-off — braid/band/cap sar ke saath.
- [ ] Neck yaw `±12°` jar-on (torso lag se follow), `±35°` jar-off —
      braid foreshorten ho, screen par chipki na rahe; facing `−1` par
      jar centre qaim.
- [ ] Careful bend `18°` acting / `25°` test, knee 40–50° — jar world
      tilt ≤5°, apron hem float nahi, pendant swing ≤3°.
- [ ] Deep bend `45°` sirf jar-off / set-down sequence mein — jar-on
      45° QA FAIL hai, pose hi ghalat hai.
- [ ] `fat 0` vs `0.5` — dress/apron volume barhe, jar/braid size qaim,
      seat anchor sar ke saath.
- [ ] White border: jar mouth (top), braid tip (right), raised hand,
      apron hem, feet — 8–14 units, union silhouette, kahin clip nahi,
      parts ke darmiyan safed line nahi.
- [ ] Blink + `smile_closed` har pose mein; brow height `17u` preserved (§4.4).
- [ ] Koi doosra character peeche na chhupe; sheet approval ke baghair
      render nahi; final render 20 machines (chunks=20).
