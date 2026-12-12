# CHARACTER STYLE — LOCKED (Ustad Ji, 2026-12-12)

Ye style Ustad Ji ne khud lock kiya hai. Reference woh cast files hain jo
Ustad Ji ne bheji theen (doosre AI agent se banayi hui):
`eratosthenes_cast` (146-line behtar version, is project mein `cast.ts`)
aur `chars` (137-line purana version). Jab bhi naye characters banein,
**isi style mein banein, lekin AUR ZYADA DETAIL ke saath** — style kabhi
generic/flat ki taraf wapas na jaye.

## Construction (toon.ts style)

- Har character canvas par draw hota hai, **600×1000 design space** mein
  (soles y=975), `toon.ts` ki construction se: `Pen`, `bodyFront`,
  `headBlob`, `blobPts`. Draw API:
  `CAST.librarian(p, { expr: "smile", blink, facing, look, headTilt, tilt, wave, phase, mode })`
- **Gol bean sar**: superellipse head (H/W ~0.94, pointed crown, fuller
  jaw, chin taper, seeded side bulge) — har character ka sar seed se
  halka alag.
- **Moti ink outline**: plum ink (`#241726`), thick-thin ring jo light
  se door wali taraf moti hoti hai.
- **Painted two-tone shading**: shadedFill/gradFill se soft crescent,
  lit side saaf, far side lavender-grey shade — flat rang nahi, volume
  mehsoos ho.
- **Flat costume lekin volume ke saath**: bean torso / dress blob,
  sash/belt/buttons/trim, kapdon ki fold lines, ground contact shadow.
  Duniya mein card ke peeche dark silhouette side-shade (moti cutout)
  taake kagaz-flat feel na ho.
- **Stick limbs**: patli kaali baazu/taangein, ink-dot haath, chhotay
  jootay — lekin costume/accessories poori detail mein.

## Har character unique — lazmi

- Unique **costume + accessories + expression + qad + skin tone + baal/
  daarhi/topi** — koi do characters ek jaisay nahi, koi similarity nahi.
- Unique **activity** jo screen par saaf parhe aur animated ho (likhna,
  rassi kheenchna, ghara uthana, sikke ginna, haath hilana, uchhalna…).
  Koi character frozen khada nahi; blink, sway, bob, reaction sab ho.
- Props haath mein asal jagah par hon (scroll, qalam, neza, astrolabe,
  tokri, ghara, sikke ki theli…).

## Camera ke saath front/face turn (flat feel khatam)

- Character duniya mein oriented hota hai; camera move kare to body
  **lagged/smoothed yaw** se camera ki taraf ghoomta hai (poora billboard
  nahi — wahi flat-card feel deta tha), har character ka halka apna 3/4
  offset hota hai.
- Bacha hua residual angle draw options mein jata hai: `facing` (-1/0/1),
  `look`, `headTilt` — chehra camera ki taraf turn hota mehsoos ho.
- **Peeth kabhi camera ki taraf nahi**; residual hamesha parhne layak
  3/4 band mein rehta hai. Camera bulandi par front plane halka pitch
  bhi karta hai.
- **Wide angle** establishing har station par: poori city capture ho,
  phir cinematic wide→close / close→wide moves, bina cut ke flow.
- **Koi character doosre ke peeche na chhupe**: positions phaili hui,
  hero lane saaf, foreground walay hero stops se x mein door.

## Workflow

1. Pehle **saare characters ek sheet par, ek hi frame mein**, naam aur
   activity pose ke saath Ustad Ji ko dikhao.
2. Ustad Ji approve karein, tabhi characters city/video mein use hon.
3. Render hamesha **20 machines** par (chunks=20), kam nahi.

## Aage ke liye

Jab bhi naye characters banein: **isi locked style mein, lekin aur
zyada detail ke saath** — zyada costume layers, zyada accessories,
zyada expression variety, zyada activity detail. Ye file aur `cast.ts`
is style ki reference hain; studio-level note:
`studio/CHARACTER_STYLE_LOCK.md`.

## FULL HUMAN RIG — LOCKED (Ustad Ji feedback, 2026-12-12)

Ye rig **har video ke liye reusable** hai: ek hi shared skeleton/rig
system, har character us par apni unique costume, qad, motaapa (fat
volume), chehra aur accessories pehenta hai. Nayi video mein rig dobara
scratch se nahi banta aur purani flat-card harkat par wapas nahi jata;
har dafa **aur zyada detail** add hoti hai (costume layers, accessories,
expression, activity) — rig ki quality kabhi kam nahi hoti.

### Bone hierarchy — poora insani rig

Har character ke ye joints lazmi hon, sab asal pivot se ghoomein
(whole-sprite rotate/scale acting nahi hai):

- **Root/hips → waist (spine) → chest → neck → head**
- **Shoulder → upper arm → elbow → forearm → wrist → hand**
  (dono taraf, alag alag)
- **Hip → thigh → knee → shin → ankle → foot/shoe**
  (dono taraf, alag alag)

Har limb segment apne parent joint se juda rahe: elbow bend ho to
forearm+hand saath chalein, knee bend ho to shin+foot saath chalein,
waist bend ho to chest, sar aur baazu sab saath jhukein. Koi joint
"drawn-on" nahi — bend screen par saaf parha jaye.

### Accessories bone-attached — kabhi detach nahi

- **Baal, topi/pagdi, daarhi, kaan, naak** — head bone ke child hain;
  head tilt, neck turn, bend aur walk bob mein bilkul sar ke saath
  chalein, apni jagah se phislein nahi, peeche lag nahi karein.
- **Props (scroll, ghara, tokri, neza, qalam, theli…)** — hand/wrist
  bone ke child hain, grip point par lock. Haath jahan jaye prop wahan;
  do-haath carry mein dono haath prop par chipke rahein.
- **Costume hisse** (sash, belt, collar, sleeves, skirt/hem) — apne
  body bone (waist/chest/shoulder/hip) se attached; bend/twist mein
  body ke saath move hon, hawa mein alag na tairen.
- Attachment pivot har accessory ka apna anchor point hai (topi ka
  pivot sar ke crown par, daarhi ka pivot jabde par, prop ka pivot
  grip par) — rotation hamesha usi pivot ke gird ho.
- Koi accessory screen/world coordinates mein alag se draw nahi hota;
  sab transform parent bone se inherit karte hain. Extreme pose mein
  bhi gap, overlap-shift ya floating nazar aaye to woh bug hai, style
  nahi.

### Walk cycle — asal chaal

- **Leg swing**: dono taangein opposite phase mein aage-peeche swing
  karein; **knee bend** swing-through mein saaf dikhe (taang seedhi
  lakdi ki tarah nahi ghoomti), contact par taang taqreeban seedhi.
- **Ankle/foot**: heel-strike se toe-off tak foot roll kare; zameen par
  rakha paon phislay nahi (foot slide nahi).
- **Arm swing**: baazu taangon ke opposite phase mein swing karein,
  elbow mein halka natural bend; carry karte hue arm swing ruk jata
  hai aur haath prop par rehte hain.
- **Bob + lean**: har step par body halka upar-neeche bob kare
  (do bob per full cycle), chalne ki direction mein halka forward
  lean, waist/chest mein halki counter-rotation, sar stable rahe
  (neck bob ko absorb kare, sar jhatke na khaye).

### Acting — bend, carry, neck-turn

- **Bend**: jhukna waist + hip dono se ho (sirf poora character tilt
  nahi); sar aur baazu gravity ke saath aage aayein, ghutne halke bend
  hon, accessories sar/body ke saath jhukein.
- **Carry**: wazan mehsoos ho — elbows bend, wrists prop ke neeche/
  side par grip mein, body wazan se door halka lean, qadmon mein
  ehtiyaat (chhota step, zyada knee bend). Haath prop se kabhi alag
  na hon, prop haath mein phislay nahi.
- **Neck-turn**: sar neck joint se alag ghoome — yaw (daayein/baayein),
  pitch (upar/neeche) aur tilt — jabke torso apni jagah rahe ya halka
  peeche follow kare. Baal/topi/daarhi sar ke saath turn hon.
- Har activity (likhna, uthana, kheenchna, ginna, ishara) inhi joints
  se bane; frozen pose ya sirf bob/sway activity nahi hai.

### Fat 3D volume — mota, gol, asal jism

- Character **fat/rounded 3D volume** rakhe: pait, chest, gaal aur
  costume mein golai aur mass mehsoos ho, patla flat card nahi.
- Two-tone painted shading volume ko parhaye: lit side, shaded
  crescent, side-shade; bend/turn mein shading body ke saath move ho.
- Squash/bend mein volume preserve ho — character khinch kar patla ya
  distort na ho, sar aur pait ki golai har pose mein qaim rahe.

### White little border

- Poori silhouette ke gird **chhota sa safed (white) border** lazmi hai:
  ink outline ke bahar, har taraf barabar motaai, accessories aur
  haath mein pakde prop ke gird bhi continuous.
- Border pose ke saath chale, kahin toote nahi, aur canvas/card ke
  kinare se **clip na ho** — character ke gird hamesha itni padding ho
  ke border poora nazar aaye, extreme pose (baazu upar, bend, walk
  swing) mein bhi.

### Camera ke saath face-turn — flat feel bilkul nahi

- Camera move kare to **neck/head pehle turn kare, torso halka lag se
  follow kare**; chehra hamesha parhne layak 3/4 band mein rahe,
  peeth kabhi camera ki taraf nahi.
- Turn ke saath accessories, shading aur fat volume bhi turn mehsoos
  karayein — sirf chehre ke features slide karna kaafi nahi; character
  kagaz ka flat cutout kabhi na lage.

### Workflow lock (dobara confirm)

1. Pehle **saare characters ek sheet par, ek hi frame mein** Ustad Ji
   ko dikhao — naam aur activity pose ke saath.
2. Ustad Ji sheet approve karein, tabhi characters city/video mein
   use hon; approval se pehle render nahi.
3. Render hamesha **20 machines** par (chunks=20), kam nahi.
4. Rig reusable hai: agli video mein yahi rig, naye unique characters,
   **aur zyada detail** ke saath.
