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
