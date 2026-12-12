# CHARACTER STYLE — LOCKED (Ustad Ji, 2026-12-12)

Har nayi video ke characters isi locked style mein banein ge, **aur zyada
detail ke saath**. Poori tafseel aur reference implementation:
`src/projects/eratosthenes/CHARACTER_STYLE_LOCK.md` aur
`src/projects/eratosthenes/cast.ts` (+ `toon.ts`).

Khulasa:

- **toon.ts construction**: canvas-drawn, 600×1000 design space,
  `bodyFront`/`headBlob`/`Pen`; draw API
  `CAST.name(p, { expr, blink, facing, look, headTilt, tilt, wave, phase, mode })`.
- **Gol bean sar**, moti plum ink outline (thick-thin), painted two-tone
  shading, flat costume lekin volume/side shade ke saath, stick limbs.
- Har character **unique**: costume + accessories + expression + qad +
  activity sab alag, koi similarity nahi, koi frozen nahi.
- Camera move ke saath **front/face turn** (lagged yaw + residual
  facing/look) — flat 2D feel na ho, peeth kabhi camera ki taraf nahi.
- **Wide angle** city establishing, phir wide↔close cinematic flow;
  koi character doosre ke peeche na chhupe.
- Pehle **character sheet ek frame mein** Ustad Ji se approve, phir
  video; render hamesha **20 machines** par.
- Naye characters = isi style mein, **aur zyada detail** ke saath.

## Rig — locked (Ustad Ji, 2026-12-12)

Poori tafseel: `src/projects/eratosthenes/CHARACTER_STYLE_LOCK.md`
("FULL HUMAN RIG — LOCKED" section) aur QA checklist
`src/projects/eratosthenes/RIG_QA.md`. Har video mein yahi **reusable
rig** chalega, naye unique characters ke saath, aur zyada detail ke
saath:

- **Poora insani rig**: neck, waist, shoulder, elbow, wrist, hip,
  knee, ankle — sab asal pivot joints; whole-sprite tilt acting nahi.
- **Accessories bone-attached, kabhi detach nahi**: baal/topi/daarhi
  head bone se, props hand grip se, costume hisse apne body bone se;
  extreme tilt/bend/walk mein bhi gap ya floating nahi.
- **Walk asal chaal ho**: leg swing + knee bend + ankle roll, opposite
  arm swing, bob aur halka forward lean; foot slide nahi.
- **Acting joints se**: waist+hip bend, wazan wala carry (haath prop
  par lock), torso se alag neck-turn.
- **Fat 3D volume**: gol bhara jism, two-tone shading; bend/turn mein
  distort ya patla nahi hota, flat card feel bilkul nahi.
- **White little border**: silhouette + accessories + prop ke gird
  continuous chhota safed border, kabhi clip nahi.
- **Camera face-turn**: neck/head pehle, torso lag se follow; chehra
  3/4 band mein, peeth kabhi camera ki taraf nahi.
- **Workflow**: pehle character sheet ek frame mein Ustad Ji se
  approve, phir video; render hamesha **20 machines** par; sheet aur
  video frames dono `RIG_QA.md` checklist se pass hon.
