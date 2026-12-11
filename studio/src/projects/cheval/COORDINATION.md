# Cheval — coordinator contract (6 agents, no file overlap)
Topic LOCKED: Ferdinand Cheval, French postman, Palais idéal. Start 20:50 PKT 2026-12-11.
Ustad Ji bar: real true story, curiosity EVERY sentence, extremely detailed visuals,
every character extremely unique/detailed with NO similarity, fully unique environment,
best camera moments, repo detail instructions followed properly.

## LOCKED narration (voice agent records exactly this; story agent audits, does not rewrite)
One stone tripped a postman. Then he spent thirty-three years building a palace.
Ferdinand Cheval had dreamed of a palace, but told nobody, fearing ridicule.
Fifteen years later, his foot struck a stone so strange he carried it home in his pocket.
Next day he returned. The riverbank was full of stones, each stranger than the last.
If nature had sculpted them, Cheval decided, he would do the masonry.
So every day, after walking thirty-two kilometres delivering mail, he carried stones home: pockets, baskets, then a wheelbarrow.
In his vegetable garden, walls began to grow. Neighbours wondered: what was he building?
By lantern light he cemented giants, swans, temples and animals copied from magazines he delivered.
His daughter Alice died at fifteen. Still, stone by stone, the palace kept rising.
After ten thousand days and ninety-three thousand hours, he carved those numbers into its wall.
He asked to be buried inside his palace. The village refused.
So Cheval spent eight more years building his own tomb.
Today France protects his palace as a national monument.
Everyone else saw a stone in the road. Cheval saw the first stone of a palace.

## Beats (fraction u of film)
0.00 hook stone trip | 0.07 dream palace ghost | 0.14 stone in pocket | 0.21 riverbank stones
0.29 masonry/first wall | 0.37 mail route pockets-baskets-wheelbarrow, seasons pass
0.46 garden walls, neighbours | 0.54 lantern giants/swans/temples/animals
0.63 Alice loss, palace rising | 0.71 inscription numbers | 0.79 burial refused (mayor)
0.86 tomb, old Cheval | 0.92 monument today, visitors | 0.97 callback final wide sunset

## File ownership (ONLY your files)
1 story: SCRIPT.md, SHOT_PLAN.md
2 characters: characters.ts (+ CHARACTERS.md)
3 environment: environment.ts (+ ENVIRONMENT.md)
4 camera: story.ts, flow.ts, framing.ts (copy/adapt from backwards), CAMERA.md
5 voice: words.ts, captions.tsx, word-timings.json, ../../public/cheval/* soundtrack files
6 QA: QA.md (repo detail checklist + backwards critique + gate criteria)
Coordinator: scene.tsx, Cheval.tsx, Root.tsx registration, integration, stills, fixes.

## Interfaces
- story.ts exports FPS, TOTAL (initial 1800, coordinator adjusts to soundtrack), DURATION,
  clamp01, smooth, glide, lerp, track, chevalX(u), camAt(u), SKY.
- characters.ts exports CAST (unique specs), makeChar(), poseChar(mesh, spec) compatible
  with backwards CharSpec shape {outfit, expr, mode, side, phase, wave?, seed?, scale?}
  plus character id for accessory overlays. Document exact API in CHARACTERS.md.
- environment.ts exports buildEnvironment(): { root: THREE.Group, dyn: {...} } with
  palace stage groups + named refs coordinator animates by u. Document API in ENVIRONMENT.md.
  Palace must GROW in stages by u (coordinator toggles/scales dyn.palaceStages).
- Deterministic pure function of frame. 1080x1920, 30fps. Captions fredlorz locked style.

## Timing log (PKT 2026-12-11)
- 20:50 task start (Ustad Ji order)
- ~20:51 topic locked (Cheval), contract written, 6 agents spawned parallel
- phases to fill: story / characters / environment / camera / voice / QA / integration / test
