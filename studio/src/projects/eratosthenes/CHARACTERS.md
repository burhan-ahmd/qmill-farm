# Eratosthenes cast — Ustad Ji ki cast.ts (LOCKED style)

Characters wohi hain jo Ustad Ji ne bheje thay (doosre AI agent se
banaye hue, 146-line behtar version): `cast.ts` + `toon.ts`, toon.ts
construction, 600×1000 design space. Design/costumes bilkul waisay hi
rakhe gaye hain, kuch nahi badla gaya.

Style lock ki poori tafseel: `CHARACTER_STYLE_LOCK.md` (is folder mein)
aur studio-level note `studio/CHARACTER_STYLE_LOCK.md`. Jab bhi naye
characters banein isi style mein banein, aur zyada detail ke saath.

## Files

- `cast.ts` — 12 characters ki asal drawing (CAST + NAMES export).
  Har ek unique costume/accessories/expression: Eratosthenes (laurel,
  safed daarhi, scroll), Scribe Boy (tablet+qalam), Librarian (jamni
  dress, scrolls), Camel Driver (pagri, daarhi, staff), Well Keeper
  (ghara), Bazaar Woman (scarf, phal tokri), Philosopher (safed baal,
  chashma, measuring staff), Guard (nemes, neza+dhaal), Water Woman
  (sar par ghara), Merchant (pagri, sikke ki theli), Syene Child
  (baalti), Astronomer (sitara robe, astrolabe staff).
- `toon.ts` — bridge se copy, cast.ts ki dependency (Pen, bodyFront,
  headBlob, blobPts, mix/shade/mul).
- `characters3d.ts` — cast ko 3D duniya mein canvas-texture cards bana
  kar rakhta hai: moti cutout side-shade, quantized texture cache,
  har character ki unique animated activity (blink/expression/wave/
  nod/sway/hop/pull), camera-turn residual se facing/look.
  API: `buildCast() -> { root, hero, scribe, update(frame,u,walking) }`,
  hero/scribe root se bahar (scene position karta hai).
- `CharacterSheet.tsx` — saare 12 characters ek frame mein naam +
  activity ke saath, asal CAST draw se, Ustad Ji approval ke liye.
  Composition: `EratosthenesSheet` (1920×1680 still).

## Camera / framing

Scene body ko lagged/smoothed yaw se camera ki taraf ghumata hai,
residual angle `applyTurn()` se facing/look mein jata hai — chehra
camera ke saath turn hota hai, flat feel nahi, peeth kabhi camera ki
taraf nahi. Wide-angle city establishing har station par (camera.ts),
positions phaili hui taake koi doosre ke peeche na chhupe.
