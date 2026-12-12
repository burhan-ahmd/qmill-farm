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
