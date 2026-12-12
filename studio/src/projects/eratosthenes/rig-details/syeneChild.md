# syeneChild — rig detail (Syene Child, bucket hop)

Scope: sirf ye character. Approved design **unchanged** — seed, rang,
costume, bucket, cap sab wahi jo sheet par approve hue. Ye file sirf
rig/attach/pose detail add karti hai taake harkat mein kuch detach na ho.
Reference: `cast.ts` (`syeneChild`, `make`, `topCap`, `capDraw`, `hands`),
`toon.ts` (`bodyFront`, `FrontOpts`, `headBlob`), `CHARACTER_STYLE_LOCK.md`
(FULL HUMAN RIG), `RIG_QA.md` (numeric extremes).

## 1. Approved design — frozen (badalna nahi)

| Cheez | Value (cast.ts) |
|---|---|
| Build / seed | `build:"kid"`, seed `23` → `a=112, torso=0.85, legs=1.0, tw=0.72` |
| Rang | jacket `#f4efe6`, pants `#c0392b`, boots `#5a3b2a`, skin TAN `#c99067` |
| Expression (default) | `smile` (dot eyes + smirk); react par `laugh` theek hai |
| Cap | `topCap(crown+0.40·HH, s=1.04)`, fill `#2b2a3a`, outline `ow·0.85`, laal button `#d23b3b` r=`6u` at `(300, crown−4u)` |
| Neck band / scarf | band `#c0353a`, `chin+0.04·HH`, width `0.10·HH`, x `cx±0.70·Ta` |
| Bucket | box `#9a6a3a` outline `2.8u`, x `cx±44u`, y `hR.y−16u … hR.y+60u`; paani ellipse `#4fb8f0` rx`44u` ry`12u` top par; do strap lines `#6a4624` w`4u` at `+14u,+44u` |
| Haath | ink dot r`5.5u` dono taraf, bucket ke side kinaron par grip |

Note: outfit mein `hat:"cap2"` hai lekin `toon.ts hatOn()` mein `cap2` ki
koi branch nahi (sirf shako/cap/hair/tophat/bonnet) — yani cap **sirf**
`cast.ts post()` se banti hai. Rig mein cap ko hat-system par mat chhoro;
neeche wala head-bone attach hi asal fix hai.

### Rest-pose coordinates (600×1000 design space, facing=0, phase=0)

`u=2.24`, `HH≈216.8`, `W=224`, `Ta≈76.1`, `ow=11.2`.

| Point | (x, y) |
|---|---|
| crown / head centre / chin | (300, 357) / (300, 465) / (300, 574) |
| cap cut line | y ≈ 444, button (300, 348) |
| shoulders L/R | (235, 600) / (365, 600) |
| elbows (hang) L/R | (206, 704) / (394, 704) |
| hands L/R (= bucket grips) | (199, 799) / (401, 799) |
| scarf band centre y | ≈ 583 |
| hips (leg pivots) L/R | (266, 732) / (334, 732); hipY ≈ 732 |
| torsoBot | y ≈ 758 |
| bucket box | x 201…399, y 764…934 (width 197, height 170) |
| paani ellipse centre | (300, 764), top y ≈ 737 |
| feet L/R, soles | (251, 966) / (349, 966), sole y=975 |

Bucket torso (width ≈152) se **chaudi** hai aur ghutnon se neeche
(y 934) tak jati hai — ye approved silhouette hai, isay chhota mat karo.
Isi liye carry mein bucket hi front silhouette hai; pait/legs us ke
peeche hain, sirf paon neeche nazar aate hain. Knee bend parhne ke liye
bucket ko carry-height par rakho (neeche §5) warna taangein chhup jati
hain — ye is character ka sab se bara readability risk hai.

## 2. Bone map

```
root (soles, ground y=975)
└─ hips            pivot (300, 732)
   ├─ waist/spine  pivot (300, 732)  → bend yahin se
   │  └─ chest     pivot (300, ~640)
   │     ├─ neck   pivot (300, 574+0.10·HH≈596)   ← neck base, chin nahi
   │     │  └─ head  centre (300,465)
   │     │     ├─ cap (topCap blob + button)   [head child]
   │     │     └─ face (eyes/brows/mouth)      [head child]
   │     ├─ scarf band                          [chest child]
   │     ├─ shoulderL (235,600) → elbowL → wristL → handL ─┐
   │     ├─ shoulderR (365,600) → elbowR → wristR → handR ─┤ grip anchors
   │     └─ carryRoot (300, ~764) → bucket + paani + straps┘
   ├─ hipL (266,732) → kneeL → ankleL → footL
   └─ hipR (334,732) → kneeR → ankleR → footR
```

- **Cap = head child.** Cap blob head blob se banta hai (`topCap` hp
  filter), is liye cap ka transform head ka transform hai: neck
  yaw/pitch/tilt, bend, bob — sab inherit. Cap ka apna koi lag/sway
  nahi (kapra hai, topi phisalti nahi). Button bhi usi transform mein.
- **Bucket = carryRoot child, kisi ek haath ka child NAHI.** Do-haath
  carry mein bucket chest/waist se latki hai (carryRoot), aur dono
  haath bucket ke grip anchors par IK se chipke hain. Agar bucket ek
  haath ki child ho to doosra haath har sway par detach hoga.
  Grip anchors bucket-local: `(−44u, +16u)` aur `(+44u, +16u)`
  bucket top-centre se (rest par haath y=799, bucket top y=764 →
  +35 design units ≈ +16u). Haath dot ka centre anchor par, dot
  bucket kinare ko straddle kare (rest par centre kinare se ~2 units
  bahar, r=12.3 — ye grip parha jata hai, isay andar mat dhakelo).
- **Paani = bucket child lekin counter-tilt.** Paani ki satah gravity
  se level rehti hai: `waterTilt = −0.6 × bucketTilt` (poora −1.0
  robotic lagta hai, 0 chipka hua). Ellipse bucket rim ke andar clip.
- **Scarf = chest child.** Neck pitch par sar scarf ke oopar ghoomta
  hai; scarf sar ke saath nahi uthta. Gap rokne ke liye neck pivot
  chin se neeche (neck base) rakho aur head blob ka jaw scarf band ko
  halka overlap kare har pitch par.
- **Splash = world/bucket-rim effect, kisi bone ka child nahi.**
  Droplets rim se nikal kar gravity se girte hain; cap/sar par parent
  karne se splash sar ke saath ghoomega — ghalat.

## 3. Detach risks — current code mein (evidence ke saath)

Ye sab aaj ke code mein asal hain, hypothetical nahi:

1. **`post()` bina rotation ke draw hota hai (sab se bara risk).**
   `cast.ts make()`: `p.rot = null` ke baad `pre/post` chalte hain,
   jabke `bodyFront` apna `tilt+sway` (hips pivot) aur
   `headTilt` (chin pivot) khud lagata hai. Cap, scarf, bucket aur
   dono haath-dots **static coordinates** par hain. Natija:
   - `headTilt=4°` (current hop pose) par sar ghoomta hai, cap nahi —
     cap top chin se ~217 units oopar hai, 4° ≈ **15 units** ka shift;
     25° extreme par ≈ 90 units — cap sar se alag tairti nazar ayegi.
   - `tilt`/sway par torso jhukta hai, bucket/scarf seedhe rehte hain.
   - March/stroll bob (march ±15.5 units, stroll ±9.3) par body
     upar-neeche hoti hai, bucket/haath nahi — grip har step par
     ~15 units khulta-band hota hai.
2. **Do joray haath.** `bodyFront` apne arms hang/swing se draw karta
   hai (haath dot samet), aur `post()` mein `hands(c)` static dots
   dobara lagata hai. Rest par dono taqreeban milte hain; swing/wave/
   phase par asal baazu kahin aur, bucket par nakli dot kahin aur —
   chaar haath parhe jate hain. Carry pose mein `bodyFront` ke arms
   ko grip anchors par IK karna lazmi hai, aur `hands(c)` sirf tab
   jab wohi anchors hon (ek hi dot per haath).
3. **`bend/carry/fat/neckYaw/neckPitch/reach/armSwing/stride`
   `FrontOpts` mein declared hain lekin `bodyFront` unhein
   destructure hi nahi karta** — aaj ye params dene se kuch nahi hota
   (silent no-op). Pose table §5 inhi params par hai; integrator ko
   pehle inhein `bodyFront` mein wire karna hai, warna QA poses
   kagaz par pass aur screen par frozen hongi.
4. **Facing shift aadha hai.** `cx = 300+3u·facing` bucket/scarf/haath
   ko shift karta hai lekin head centre hamesha x=300 hai aur cap
   `topCap` bhi 300-centred hai. `facing=±1` par bucket sar se ~7
   units off-axis — chhota lekin neck-turn ke saath mil kar cap/bucket
   alag-alag simt parhe jate hain. Head, cap, chest, carryRoot sab
   ek hi facing offset share karein.
5. **Texture cache key naye params nahi rakhti** (`characters3d.ts`
   `textureFor` key: expr/mode/phase/look/blink/tilt/headTilt/wave/
   facing). `bend/carry/neckPitch/fat` wire karte waqt key mein add
   na kiye to purani texture reuse hogi aur pose "nahi chala" lagega.
6. **Hop abhi sirf card bob hai** (`characters3d.ts`: `bobY` +
   `headTilt`, `mode:"stand"`) — ghutne seedhe, bucket static.
   `char2d-anim.ts` wala hop pose (ek baazu bucket, doosra oopar)
   is approved design se **match nahi karta** (yahan bucket do haath
   se front mein hai) — woh pose verbatim import mat karo; §5 ka hop
   do-haath grip qaim rakhta hai.
7. **White border abhi hai hi nahi.** Peeche sirf dark silhouette
   card hai (scale 1.018/1.008). Scaled-copy se border banana ghalat
   hoga (motai har taraf barabar nahi hogi, bucket kinaron par patla).
   §7 ka alpha-dilation tareeqa lazmi hai.

## 4. Fat kid volume — approved silhouette ke andar

Kid build sab se patla hai (`tw=0.72` adult ke 0.80 ke muqable) aur
bucket pait dhak leti hai, is liye volume in cheezon se parha jaye —
silhouette badle baghair:

- `fat` param (wire hone par) is character ke liye **0.35–0.45**:
  torso `Ta` +6–8% (76→81), head `a` +2–3% (112→115), limb width
  5.2u→6.0u, haath dot r 5.5u→6.2u, torso egg 0.12→0.16 (neeche
  golai). Is se zyada (fat>0.6) bucket grips andar dhans jate hain
  aur character merchant (stout) se milne lagta hai — uniqueness khatam.
- Gaal: skin shadedFill crescent pehle se hai; cap ke neeche jaw par
  halki doosri crescent (shadow ratio SH_SKIN) se gol gaal parha jaye,
  blush nahi (style lock: no blush).
- Jacket `#f4efe6` safed hai — volume sirf shading se ayega: gradFill
  far-side lavender-grey crescent bucket ke oopar wale hisse par saaf
  rakho, fold lines (make() ki do strokes) bucket ke peeche chhupti
  hain is liye chest par ek chhoti fold/crease line scarf ke neeche
  add karo (detail, rang wahi shade(jacket,0.78)).
- Squash (hop crouch) mein volume preserve: `squashY 0.90` ke saath
  `squashX 1.06` — sirf Y dabane se bacha patla ho jata hai.
- Sheet par fat silhouette halka badlega to **dobara approval** lazmi
  hai (workflow lock); rang/costume/bucket bilkul wahi rahenge.

Extra detail (silhouette/rang same, sirf andar ki detail — style lock
"aur zyada detail"): cap par ek stitch arc (cut line se 6u oopar,
`shade(#2b2a3a,1.6)` patli line), bucket par 3 vertical plank seams
(`#6a4624`, 1.5u, strap lines ke darmiyan), strap par 2 nail dots,
paani par ek safed highlight arc (rim ke andar, counter-tilt ke saath).
Handle **add mat karo** — approved bucket bina handle ke hai, grip
side kinaron par hai.

## 5. Pose params (FrontOpts + do extra: `bucketTilt`, `splash`)

Angles degrees, `neckPitch` + = neeche, − = oopar (FrontOpts convention).
`carry` 0..1 (0.5 ≈ bucket rest height). Har pose mein cap=head child,
haath=grip anchors, `armSwing=0` jab carry>0.2.

| Pose | Params |
|---|---|
| **Idle hold** | `mode:"stand", carry:0.5, bend:2, neckPitch:4 (bucket ki taraf halka), expr:"smile", blink` normal; bucketTilt sway ±2° slow, paani counter-tilt |
| **Hop** (activity) | cycle ~0.9s: crouch `bend:22, knee:75°, squashY:0.90/squashX:1.06, carry:0.42, neckPitch:10`; airborne `bend:-4, knee:65° tuck (ek taang zyada), squashY:1.05, carry:0.58, neckPitch:-6, expr:"laugh"`; land `bend:18, knee:50°, splash:0.4` (chhota chheenta). Bucket lag: bucketTilt crouch mein +3°, hawa mein −4°, haath grip par qaim |
| **Run** (bucket ke saath) | `mode:"march", phase` cycle, `lift:70, stride:1.25, carry:0.55, armSwing:0, bend:8 (aage lean), neckPitch:-2`; knee swing-through 55–75°, contact 5–15°; bob chhota (carry weight) — march bob ka ~60%; bucketTilt ±5° step ke opposite phase, paani slosh counter-tilt + rim par halki lehar |
| **Bend + splash** (kuen/bucket mein jhukna) | `bend:38 (deep 45), knee:35–45°, neckPitch:+18 (paani mein dekhe), carry:0.35 (bucket neeche aage), expr:"smile"`; uthte waqt `bend:38→6` tez, `splash:1` rim se crown + droplets, `neckPitch:-8`, `expr:"laugh"`, cap sar ke saath (koi lag nahi), scarf chest par |
| **Carry walk** (wazan) | `mode:"stroll", stride:0.8 (chhota qadam), carry:0.6, bend:-4 (wazan se peeche lean), knee swing 40–55°, armSwing:0, neckPitch:6`; elbows bahar-neeche, forearms andar grip tak; har qadam bucket halka dip (carryRoot y +4 units contact par) |
| **Neck up — sooraj dekhna** (Syene noon) | `neckPitch:-18 (acting), -20 extreme test; headTilt:3, look:0, bend:-3, carry:0.5, expr:"smile_closed"` (aankhein sikudi, dhoop) ya react par `laugh`; torso ruka rahe, sirf neck ghoome; cap button sar ke saath oopar jaye, scarf jagah par, chin-scarf gap na khule |

Knee bend parhne ka rule (front view): current leg code knee ko
side par dhakelta hai (`side·(1.5u + up·0.16)`) — ye splay hai, bend
nahi. Rig mein knee offset **aage** (viewer ki taraf = screen par
neeche-bahar halka + foot lift ke saath) aur shin chhoti parhe:
swing mein foot lift `up` ke saath knee y oopar, ankle peeche tuck.
Hop/run mein dono ghutne ek saath bend hon (hop) ya opposite phase
(run); seedhi lakdi taang = FAIL (RIG_QA).

Elbow: carry mein elbow shoulder se bahar aur neeche
(rest elbow (206/394, 704) theek hai), forearm andar-oopar grip tak —
elbow bend ~70–90° carry par, hop airborne mein 50°, bend-splash
mein 30–45° (baazu seedhe bucket tak). Wrist grip par lock, ±15° se
zyada wrist bend nahi warna dot kinare se phisalta parha jayega.

## 6. Snippets (integrator ke liye — proposed, abhi code mein nahi)

```ts
// (a) Pose presets — FrontOpts wire hone ke baad. bucketTilt/splash
//     cast post() ke extra hain, FrontOpts mein add karne honge.
export const SYENE_POSES = {
  idle:  { mode:"stand", carry:0.5,  bend:2,  neckPitch:4,  expr:"smile" },
  hopCrouch: { mode:"stand", carry:0.42, bend:22, neckPitch:10, expr:"smile" },
  hopAir:    { mode:"stand", carry:0.58, bend:-4, neckPitch:-6, expr:"laugh" },
  run:   { mode:"march", carry:0.55, bend:8,  neckPitch:-2, lift:70, stride:1.25, armSwing:0 },
  bendSplash: { mode:"stand", carry:0.35, bend:38, neckPitch:18, expr:"smile" },
  carryWalk:  { mode:"stroll", carry:0.6, bend:-4, neckPitch:6, stride:0.8, armSwing:0 },
  sunUp: { mode:"stand", carry:0.5, bend:-3, neckPitch:-18, headTilt:3, expr:"smile_closed" },
} as const; // sab mein fat:0.4
```

```ts
// (b) Attach fix ka usool cast.ts make() mein: post() ko ek hi
//     p.rot=null par mat chalao — har accessory apne bone ka rot le.
//     headRot/upperRot bodyFront ke andar wale A/Ah hi hain; unhein
//     bahar expose karna hoga (return ya shared rig object).
p.rot = headRot;   // [rad(Ah+bend), 300, neckBaseY, dx, dy]
drawCap(c);        // topCap blob + button — sar ke saath
p.rot = upperRot;  // hips pivot, tilt+bend
drawScarf(c);      // chest child
p.rot = carryRot;  // carryRoot pivot (300, bucketTopY), bucketTilt
drawBucket(c);     // box + straps; paani counter-tilt alag se
p.rot = null;
// haath dots: bodyFront ke IK arms hi grip anchors par khatam hon;
// alag hands(c) static dots carry pose mein band.
```

```ts
// (c) Grip anchors + paani counter-tilt (bucket-local, u units)
const GRIP_L: P2 = [-44, 16], GRIP_R: P2 = [44, 16]; // ×u, top-centre se
const waterTilt = -0.6 * bucketTilt;                 // degrees
// arms: shoulder→elbow (bahar-neeche) → grip anchor, two-bone IK;
// bucket transform pehle tay ho, haath us ke baad solve hon.
```

```ts
// (d) White border: final alpha silhouette ko dilate karo, scaled
//     copy nahi. Border 10 design units (RIG_QA 8–14), ink ke bahar.
//     Tareeqa: character ko offscreen par draw karo, alpha ko
//     10-unit radius se phaila kar safed silhouette peeche rakho,
//     phir asal character oopar. Bucket/cap/haath sab ek hi
//     silhouette mein hon — border continuous rahe, andar ke
//     khaali hisso (baazu-bucket gap) mein border ghus kar band na kare
//     to radius gap ke aadhe se chhota rakho.
const BORDER = 10; // design units, 600×1000 space
```

## 7. White border — is character ke numbers

- Motai **10 design units** (8–14 range ke beech), poori silhouette
  par: cap button, bucket kinare, haath dots, paon — sab ke gird
  continuous, barabar.
- Padding check (rest): silhouette x 188…412 (sar) / bucket 201…399,
  top y 342 (button 348 − r6), sole y 975. Border ke saath
  x 178…422, top 332, bottom 985 — 600×1000 canvas ke andar araam se.
  Ground shadow ellipse (300,972, rx112) border ke **bahar** hai —
  shadow ko silhouette mein shamil mat karo warna border zameen par
  safed patti ban jayega.
- Extreme poses mein clip check: hop airborne (poora character oopar,
  bucket tilt) aur bend 45° (sar/bucket aage-neeche) par bhi border
  canvas kinare se ≥ border-width door rahe; card texture par
  `alphaTest` border ko kaate nahi (border alpha=1 rakho).

## 8. QA extremes — syeneChild specific

RIG_QA ki general table ke oopar ye frames lazmi check hon
(sheet + preview dono par). Ek FAIL = fix, phir wohi frame dobara.

- [ ] **Cap attach**: headTilt ±25°, neckPitch −20° (sooraj) / +25°
      (bucket mein), bend 45° — cap sar par chipki, button saath,
      kahin gap/phislan nahi. (Aaj ka code yahan FAIL hai, §3.1.)
- [ ] **Bucket do-haath grip**: hop crouch/air/land, run phase
      0.00/0.25/0.50/0.75, carryWalk — dono haath grip anchors par,
      ek bhi frame mein gap nahi, chaar haath nahi parhe jate.
- [ ] **Knee bend**: hop crouch dono ghutne 70–90°, airborne tuck
      60–80°, run swing 55–75° / contact 5–15°, bend-splash 35–45°.
      Bucket ke peeche ghutne chhupe hon to carry height oopar karo,
      knee bend ghayab = FAIL.
- [ ] **Bend splash**: bend 38–45° par cap/scarf/bucket body ke saath,
      paani level-ish (counter-tilt), splash rim se nikle sar se nahi,
      uthne par droplets gravity se giren.
- [ ] **Neck up sun**: neckPitch −18° par torso ruka, cap saath,
      chin-scarf gap band, aankhein sikudi (smile_closed), bucket
      grip qaim — sar alag, jism alag parha jaye.
- [ ] **Fat volume**: fat 0.4 par gaal/pait gol, squash mein volume
      preserve (squashX saath), merchant se similarity nahi.
- [ ] **White border**: 10 units barabar har taraf, bucket/cap/paon
      samet continuous, hop/bend extremes par clip nahi, shadow
      border se bahar.
- [ ] **Params asal chalte hain**: bend/carry/neckPitch/fat badalne
      se screen par farq aaye (silent no-op nahi) aur texture cache
      key unhein rakhti ho.
