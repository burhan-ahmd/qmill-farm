# RIG QA — Checklist (locked rig, Ustad Ji feedback 2026-12-12)

Reference: `CHARACTER_STYLE_LOCK.md` (isi folder mein), khaas taur par
"FULL HUMAN RIG — LOCKED" section. Ye checklist do jagah lazmi chalti
hai: **(A) character sheet** approval se pehle, aur **(B) video frames**
render ke baad / preview clips par. Koi bhi FAIL item ho to sheet
approve nahi hoti aur video final nahi hota — pehle rig fix, phir
dobara QA.

## Numeric pose extremes — test values

Har character ko sheet par aur/ya test poses mein in extremes par
rakh kar check karo. Ye woh hadd hain jin par attachment aur volume
tootna sab se zyada mumkin hai; normal acting in ke andar rehti hai.

| Joint / pose | Test extremes |
|---|---|
| Head tilt (side) | −25° aur +25° |
| Neck yaw (sar daayein/baayein) | −35° aur +35° (torso fixed) |
| Neck pitch | −20° (upar) aur +25° (neeche) |
| Waist bend (aage jhukna) | 30° normal, 45° deep, 60° extreme test |
| Waist twist | −25° aur +25° |
| Shoulder swing (walk) | −35° (peeche) se +35° (aage) |
| Shoulder raise (ishara/uthana) | 0° se 150° tak |
| Elbow bend | 10° (taqreeban seedha) se 130° (poora bend/carry) |
| Wrist bend | −30° se +30° (grip qaim rahe) |
| Hip swing (walk) | −30° (peeche) se +30° (aage) |
| Knee bend | 0–10° contact par, 40–70° swing-through, 90° deep bend/uthana test |
| Ankle | −25° toe-off se +20° heel-strike/dorsiflex |
| Whole-body lean (walk) | 5–10° forward; carry mein wazan se door 5–8° |
| Walk bob | body height ka ~2–3% upar-neeche, 2 bob per full cycle |
| Walk phase samples | 0.00, 0.25, 0.50, 0.75 (contact, passing, contact, passing) |
| Camera residual angle | chehra hamesha ±40° ke andar camera se; peeth kabhi nahi |
| White border | 600×1000 design space mein ~8–14 px, har taraf barabar |
| Border padding | silhouette + border ke gird kam az kam border-width jitni khaali jagah canvas/card edge se |

## A. Character sheet QA (approval se pehle)

Sheet = saare characters ek hi frame mein, naam + activity pose ke
saath. Har character par ye check karo:

- [ ] **Unique hai**: costume, accessories, expression, qad, skin tone,
      baal/daarhi/topi — kisi doosre character se similarity nahi.
- [ ] **Fat 3D volume**: pait/chest/gaal gol aur bhare hue, two-tone
      shading volume parhaye; patla flat card nahi lagta.
- [ ] **White little border**: poori silhouette + accessories + prop ke
      gird continuous, barabar motaai (~8–14 px design space), kahin
      toota ya clip nahi.
- [ ] **Accessories attached**: baal/topi/daarhi sar par sahi anchor
      par, prop haath ke grip mein, sash/belt/collar body par — koi
      floating ya shift nahi.
- [ ] **Activity pose parha jata hai**: pose se saaf samajh aaye
      character kya kar raha hai; frozen khada nahi.
- [ ] **Joints nazar aate hain**: neck, waist, shoulder, elbow, wrist,
      hip, knee, ankle — bend wali jagah asal pivot par hai.
- [ ] **Extreme pose test**: har character ko upar wali table ke
      extremes (head tilt ±25°, waist bend 45°, elbow 130°, knee 70°)
      par rakh kar dekho — accessory detach, limb alag, ya volume
      distort ho to FAIL.
- [ ] **Koi chhupa nahi**: sheet mein har character poora nazar aaye,
      koi doosre ke peeche aadha ghayab nahi.
- [ ] **Sheet Ustad Ji ko bheji gayi** aur approval mila — approval se
      pehle city/video render shuru nahi hota.

## B. Video frame QA (preview clips + final render)

Har shot ke kam az kam teen frames nikalo — start, middle, end — aur
walk/bend/carry wale shots mein action ke extreme frames alag se
(walk phase 0.00/0.25/0.50/0.75, sab se gehra bend, carry ka lift
moment, neck-turn ka end). Har frame par:

### Accessory attachment

- [ ] Extreme head tilt (±25°) aur neck yaw (±35°) par baal, topi/
      pagdi, daarhi sar ke saath hain — gap, phislan ya lag nahi.
- [ ] Deep waist bend (45–60°) par topi/daarhi/sash/belt body ke saath
      jhuke hain, hawa mein alag nahi taire.
- [ ] Walk ke har phase (0.00/0.25/0.50/0.75) par accessories bob ke
      saath chalte hain, sar se alag bounce nahi karte.
- [ ] Prop har frame mein grip par hai; haath aur prop ke darmiyan
      gap kabhi nazar nahi aata.

### Walk cycle

- [ ] Leg swing opposite phase mein hai (ek aage, ek peeche).
- [ ] **Knee bend saaf dikhta hai** swing-through mein (40–70°);
      taang seedhi lakdi ki tarah nahi ghoomti; contact par knee
      taqreeban seedha (0–10°).
- [ ] Ankle roll hai: heel-strike (+20°) se toe-off (−25°) tak;
      zameen par rakha paon phisalta nahi (no foot slide).
- [ ] Arm swing taangon ke opposite phase mein (±35°), elbow mein
      halka bend; carry mein arm swing ruka hua aur haath prop par.
- [ ] Bob (2 per cycle, ~2–3% height) aur halka forward lean (5–10°)
      hai; sar stable hai, jhatke nahi khata.

### Acting: bend / carry / neck-turn

- [ ] Bend waist + hip se hai, poora sprite tilt nahi; sar/baazu
      saath aage, ghutne halke bend.
- [ ] **Carry mein dono haath prop par hain** (do-haath carry) ya ek
      haath grip par lock hai (ek-haath); elbows bend, wrists prop ke
      neeche/side par, body wazan se door halka lean (5–8°).
- [ ] Lift moment par knee bend (70–90° test hadd ke andar) aur waist
      bend saath hain; prop haath mein phisalta nahi.
- [ ] **Neck-turn alag parha jata hai**: sar ±35° tak ghoomta hai
      jabke torso ruka ya halka peeche hai; baal/topi/daarhi sar ke
      saath turn hote hain, chehre ke features akele slide nahi karte.

### Volume, border, camera

- [ ] **Fat volume distort nahi hota**: bend/squash/turn mein pait,
      chest, gaal ki golai qaim; character khinch kar patla nahi hota.
- [ ] **White border clip nahi hota**: har frame mein poora border
      nazar aata hai, canvas/card/frame edge se kata hua nahi — baazu
      upar (shoulder 150°), deep bend aur walk swing mein bhi.
- [ ] Border motaai har taraf barabar hai; accessories/prop ke gird
      bhi continuous hai, kahin ghayab nahi.
- [ ] **Camera face-turn**: camera move par neck/head pehle, torso lag
      se follow; chehra ±40° residual band ke andar, peeth kabhi
      camera ki taraf nahi; flat-card feel kisi frame mein nahi.
- [ ] Shading/volume turn ke saath move karta hai — sirf features
      slide nahi hote.

### Composition

- [ ] **Koi character doosre ke peeche nahi chhupta** kisi frame mein;
      hero lane saaf, sab ki activity parhi jati hai.
- [ ] Wide establishing mein poori city capture hoti hai; wide↔close
      moves bina cut ke flow karte hain.
- [ ] Captions chehron par nahi aate; signs/props frame edge par
      be-wajah kate hue nahi (wide shot mein parhe jayein).

## Pass / fail rule

- Ek bhi checkbox FAIL = woh shot/character fix hoga, phir usi frame
  par dobara QA. "Qareeb qareeb theek hai" pass nahi hai.
- Sheet QA pass + Ustad Ji approval ke baghair render nahi.
- Final render hamesha **20 machines** (chunks=20) par; kam machines
  par render QA pass nahi mana jata.
- QA result report mein likho: kaun se frames check hue, kaun se
  extremes test hue, kya FAIL mila aur kya fix hua.
