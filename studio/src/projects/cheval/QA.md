# Cheval — QA / Detail Gate (Agent 6)

Film: Ferdinand Cheval, Palais idéal. Contract: `COORDINATION.md` (locked narration,
beats by fraction `u`, file ownership). This file is the gate the coordinator runs
**before** dispatching any full render, and again on the downloaded MP4 before
telling Ustad Ji "done". A red flag in §5 = fix first, render after. No exceptions
for "render is free" — a wasted render costs Ustad Ji's trust, which is the budget
that actually ran out on the last video.

Sources read for this gate (2026-12-11):
- `quiet-mill/INSTRUCTIONS.md` — pipeline law (cloud render, captions, QA, delivery).
- `quiet-mill/SKILL.md` — craft law (story, camera, framing, lighting, look, quality gate).
- `qmill-farm/references/story_format.md` — story engine, hook, beats, pacing numbers.
- `qmill-farm/studio/src/projects/backwards/` — SCRIPT.md, SHOT_PLAN.md, scene.tsx,
  story.ts, captions.tsx, framing.ts, flow.ts (critique evidence in §2).
- `cheval/COORDINATION.md` — locked narration + beat fractions + interfaces.

Authority order when sources disagree: Ustad Ji's bar in COORDINATION.md
(extremely detailed, every character unique with NO similarity, fully unique
environment, best camera, curiosity every sentence) > INSTRUCTIONS.md on
rendering/pipeline > SKILL.md on craft > story_format.md on story shape.
Known tensions, resolved up front so nobody re-litigates them mid-build:

1. **Local stills vs cloud-only.** INSTRUCTIONS §0.1 + SKILL "Pipeline 10" say
   never render/test frames locally; stills (`bridge-stills.mjs`) are a debugging
   tool to ask the user about first. Coordinator: if you render stills locally for
   this gate, that is a deliberate, logged deviation — keep it to the §4.7 still
   list, and the *film* still renders only on the 20-machine farm. Do not let
   "stills looked fine locally" substitute for the cloud test clip + short_qa.
2. **Captions fixed vs per-shot height.** INSTRUCTIONS Step 3 locks the caption
   look/position (centreY 1450); SKILL "Subtitles" additionally requires a
   per-shot `CAPTION_Y` so captions never cover a face/prop. Resolution: look and
   default position stay locked; only the wrapper Y may move per shot, and only
   to clear a face/prop. Any other restyle = red flag.
3. **12–16 places vs one garden.** SKILL/story_format pacing assumes 12–16 places
   per 60 s. Cheval is one life in one village, so "places" = visually distinct
   setups, each with its own light mood and prop inventory: dream-palace ghost,
   road/trip, riverbank, mail route (seasons), garden first wall, lantern night
   building, palace rising (stages), inscription wall, mayor/village refusal,
   tomb building, monument today, final sunset wide. That is ≥12 setups; if two
   adjacent beats share the same set + same light + same camera size, they count
   as one place and the film is short.
4. **Comedy engine vs Alice's death.** SKILL "Make it funny" targets smugness,
   never real victims; story_format says avoid tragedies as the joke. Beat
   u≈0.63 is grief, not a gag: no laugh/shock face, no comic SFX, no crowd
   reaction shot there. Wonder/awe is this film's register; mockery (neighbours,
   mayor) is the only permitted laugh target.

---

## 1. Extracted repo checklist (every rule that applies to this video)

### 1.1 Story / hook / curiosity
- [ ] One open question asked in the first 3 s, answered only at the end; smaller
  questions open every 8–10 s so there is always a reason to wait.
  *(story_format: Story engine)*
- [ ] Shape declared in SCRIPT.md. Cheval = Shape A: protagonist with a want
  (build the dreamed palace / be buried in it) + obstacle (ridicule, poverty of
  means, death, village refusal). *(story_format: Shape A; SKILL Pipeline 1)*
- [ ] Every beat connects by **but / therefore**, never "and then". A beat that
  only adds a fact is cut or folded into the previous beat. *(story_format)*
- [ ] Reversal at ~70% the viewer did not expect but that was set up. Here:
  burial refused (u≈0.79) → he builds his own tomb (u≈0.86). Verify the setup
  (palace as his life's work) is planted before it. *(story_format; SKILL Pipeline 1)*
- [ ] Hook gate: one idea, understandable with zero context, opens an unanswerable
  question, true, does not spoil payoff, strongest word near the end, no
  throat-clearing ("Did you know…"), no topic announcement. 3-second test: a
  stranger hearing only the hook can say what question the film answers.
  Locked hook = "One stone tripped a postman. Then he spent thirty-three years
  building a palace." (13 words, two sentences — audit it, do not rewrite it.)
  *(story_format: The hook; SKILL Pipeline 1)*
- [ ] At most 4 named people/places/countries. Locked narration names: Ferdinand
  Cheval, Alice, France = 3. No new names may creep into signs/captions.
  *(story_format)*
- [ ] Specific beats generic: exact numbers (33 years, 32 km, 15, 10,000 days,
  93,000 hours, 8 more years) are spoken naturally and captioned as digits where
  the canon does so; captions show script spelling, voice says it naturally.
  *(story_format; SKILL Viral story format + Subtitles)*
- [ ] Every key beat has a picture that carries it without the words. If a beat
  cannot be drawn clearly, the beat's staging changes (narration is locked).
  *(story_format)*
- [ ] Ending pays off the question and echoes the first line with new meaning
  ("Everyone else saw a stone in the road. Cheval saw the first stone of a
  palace."), shown as a **held payoff**, never a walk-away. *(story_format;
  SKILL Rules rule 4)*
- [ ] Facts with sources written at the top of SCRIPT.md before building.
  *(SKILL Pipeline 1, Viral story format)*
- [ ] Pacing: ~3.5–3.7 words/s speech (INSTRUCTIONS Step 2 says ~2.4 words/s for
  planning length — measure the actual voice; the soundtrack is the master clock
  either way); new subject every 2–3 s; a gag/wonder beat every 4–6 s; sound on
  almost every move; music under voice. *(story_format Pacing; SKILL Pipeline 2)*
- [ ] At least 3 comedy/wonder kinds if comedy is used (line, visual, sound,
  rule-of-three: pockets → baskets → wheelbarrow is the built-in rule of three —
  stage it as one). Running gag/object payoff at the end (the stone). Deadpan
  narrator, characters react. *(story_format Comedy toolbox; SKILL Make it funny)*

### 1.2 Captions (locked house style — no per-video restyle)
- [ ] Voiceover ⇒ burned-in word-synced captions, one word at a time. No sidecar
  SRT, no "narration-only" exception. Built **before** first full render.
  *(INSTRUCTIONS §0.8, Step 3)*
- [ ] Exact look: Lilita One, 176 px, lineHeight 1, letterSpacing −0.01em,
  nowrap, fill `#fbf7ef`, outline 13 px `#17161d` paintOrder stroke-fill, hard
  shadow `0 10px 0 rgba(23,22,29,0.28)` (no blur), centreY 1450 (75.5%),
  40 px side insets, 5-frame pop (scale 0.90→1.00 + 0.04·sin overshoot, 16 px
  rise). Pixel values scale with height/1920. *(INSTRUCTIONS Step 3 table;
  SKILL Subtitles)*
- [ ] Timing from measured word onsets, never guessed; gap-free table covering
  frame 0 → last frame; repairs only push later (non-monotonic onset → +~50 ms;
  minimum 3 frames per card); worst drift measured and stated (<2 frames ok).
  Caption leads its word by 1 frame. *(INSTRUCTIONS Step 3; SKILL Subtitles)*
- [ ] `<WordCaptions/>` is last child / sibling above the shot stack, outside
  post (no ink/blur/bloom/grade on text). *(INSTRUCTIONS Step 3; SKILL Pipeline 7)*
- [ ] Font committed (`public/fonts/LilitaOne-Regular.ttf` + licence), loaded via
  FontFace behind `delayRender`, `cancelRender` on failure; gated in
  check-assets. *(INSTRUCTIONS Step 3)*
- [ ] Widest word sized from real advances: clears ~150 px each edge at 176 px.
  Cheval long words to measure: "thirty-three", "kilometres", "Neighbours",
  "vegetable", "magazines", "monument". Judge outline on a full-res crop, not a
  thumbnail. *(INSTRUCTIONS Step 3)*
- [ ] Captions never cover a face, key prop (stone, wheelbarrow, inscription),
  sign, or bubble; per-shot `CAPTION_Y` list next to CAMS; checked on a still
  of every punch word. *(SKILL Rules rule 3, Subtitles, Quality gate 4)*

### 1.3 Camera flow / variety
- [ ] Continuous flow is the signature: same place = no cut; chain each
  sentence's subjects into one unbroken move (2–4 stops), built in one 3D space.
  *(SKILL Continuous flow)*
- [ ] Budget: 4–6 flows per 60 s, each 4–10 s; ≥60% of screen time inside a flow;
  hard cuts ≤2 per 60 s (gag/impact only, ~1 per 30–60 s); place/time change =
  3–8 frame dissolve or hidden travel (through doorway/arch/sky). *(SKILL
  Continuous flow; story_format Pacing)*
- [ ] Each stop held 20+ frames with creeping push-in 0.15–0.35%/frame (0.6% on
  punch words); travel between stops 18–60 frames (`checkFlow` warns outside
  18–75), curved path, ease in/out; smootherstep glides 18–40 f; no static hold
  ≥4 f; no sudden big zooms. *(SKILL Continuous flow, Framing, Final look values)*
- [ ] Camera arrives on the subject 0–3 frames **before** the word that names it;
  travel on connecting words/pauses; stops land on nouns/punch words. Rack focus
  (`flowFocus`) sharp on new subject 4 f before settle. *(SKILL Continuous flow)*
- [ ] Named moves, never the same move twice in a row: push-in, pull-back reveal,
  orbit, lateral track with parallax, crane up/down, tilt, rack focus, small
  dutch roll 4–5°. Every move named + every stop given a framing size in the
  shot plan. *(SKILL Camera variety, Pipeline 4)*
- [ ] Foreground props between lens and subject in ~1/3 of shots; ≥2 fly-through
  / pass-by moments (past a pillar/arch, through the palace gateway, over the
  garden wall); ≥2 insert shots (macro stone in pocket, hands cementing,
  inscription carving) + ≥1 dramatic angle (low hero on palace, bird's-eye
  garden). Hero object (palace) seen from changing angles, never always
  straight-on. *(SKILL Camera variety, Set dressing, Rules rule 6)*
- [ ] Impact kicks flip sign per frame, decay ~7 f; no hand-held float.
  *(SKILL Look targets: Camera)*

### 1.4 Framing / safe area / physical truth
- [ ] Safe area: 6% left/right, 8% top, 15% bottom. Everything that matters fully
  inside, except deliberate foreground framing. *(SKILL Framing)*
- [ ] Head ≤30% of frame height (one reaction gag may use 40%). Prefer medium /
  full-body wide. Never cut feet, bubble, or sign. Foreground prop recognisable
  or gone; cut-off prop ≤35% of frame; nothing huge/blob-like within ~2 m of lens.
  *(SKILL Framing, Readability traps)*
- [ ] No more than two shots of the same size in a row (wide/medium/close/insert).
  *(SKILL Framing)*
- [ ] `checkShot` on first/middle/last frame of every shot and every flow stop;
  fix before rendering. *(SKILL Framing; INSTRUCTIONS §1.5)*
- [ ] Physical truth wired FIRST, before shot work: `assertScene` per shot,
  `checkFacing` (≤35° off-target), `checkAim` (≤6°), `checkHeld`,
  `checkReadable` (readable text ≥10% frame height), `fitText` for every painted
  text. Never fix a cropped sign by shrinking text/widening tolerance — fix
  geometry. `check_scene.py` exits 1 if a shot lacks assertScene, painted text
  lacks fitText, or framing.ts is missing. *(SKILL Physical truth, Quality gate 1)*
- [ ] Readability traps: sign faces unlit material (side sun greys them out);
  rails/fences cross legs not torsos (lens ~2.5 m up); foreground bush cut by
  frame edge reads as a green ball; period-correct flags only; golden rim inner
  only, never offset outer copy. *(SKILL Readability traps)*

### 1.5 Set dressing / environment detail
- [ ] 3 depth layers every shot: foreground (pillar, lamp, plant, railing, arch),
  midground (cast + props), background (set pieces, street, people). Never a
  character against one flat wall. *(SKILL Rules rule 6, Set dressing)*
- [ ] ≥12 distinct props visible across each place, ≥6 in any single wide shot;
  20+ props total per 60 s; background life 2–4 extra characters/silhouettes in
  every interior and street, each with idle motion. *(SKILL Rules rule 2,
  Set dressing; story_format Pacing)*
- [ ] Real 3D props with thickness/rounded edges/lit+shadowed faces; flat planes
  only for paper/posters/distant skylines. Signs/pictures have frames with depth.
  *(SKILL Set dressing)*
- [ ] No blank slab: no flat/unlit/single-colour surface >8% of frame; empty
  floor ≤25% of a wide; every wall/floor/table front gets texture/pattern, trim,
  lit edge, contact shadow, gradient. *(SKILL Rules rule 1, Set dressing)*
- [ ] Light with volume: shafts + dust, lamp glow + bloom, cast shadow from every
  prop, contact shadow under every character. *(SKILL Set dressing, Lighting)*
- [ ] One still per shot answered yes/no: 3 layers? 6+ props? blank slab >8%?
  Fix every "no" before full render. *(SKILL Set dressing: Check)*

### 1.6 Lighting per place
- [ ] Every place its own light preset: clear key direction, two-tone shading
  (warm lit / cool shade), cast + contact shadows, matching sky/ceiling. Never
  flat unlit room; never sky/clouds inside a room. *(SKILL Lighting)*
- [ ] Presets needed here: dawn/dream (ghost palace), day (road, riverbank, mail
  route — with season variants), golden (garden building), **night lantern**
  (moonlit blue key ~#5b7fd6, deep blue-violet shade, warm lantern practicals +
  bloom, stars/moon), interior-ish shade (mayor refusal), monument today (bright
  present-day day), sunset final (low sun, peach→pink sky, violet shade, long
  shadows). *(SKILL Lighting: interior/night/sunrise starting values)*
- [ ] DOF consistent: close/medium never fully sharp, wides sharp. cInf at 1080:
  hook/insert CU 15–16, CU 12–14, MS 10–12, wide/aerial 0; focus on eyes of
  front row; DOF on ~1/3 of screen time. *(SKILL Final look values, Look targets)*

### 1.7 Look values (start from bridge, do not invent a generic look)
- [ ] Day: az 75/el 48, lit [1.58,1.5,1.33], shade [.30,.29,.36], lift
  [.05,.06,.11], sky #3e7fd2→#b8d0ec, fog = horizon 25→300 m, uSat 1.08.
  Golden: az 6/el 7 backlit, key →#FFB36B×1.5, violet-blue shade, sky
  #ffc47c→#8a6f8a, peach fog past 50 m, sun disc #ffcf9e + bloom.
  *(SKILL Final look values)*
- [ ] Albedos muted (brick/cream/ochre/terracotta, warm grey-beige stone);
  never lemon, never lavender lit faces. Palace stone must read as hand-laid
  varied stone, not uniform beige boxes. *(SKILL Final look values)*
- [ ] Ink #030303, 5.1 px near → 3.3 px far at 1080×1920, creases ×0.8 from 35°,
  character cards on NOINK layer with own plum ink #241726. Post order:
  ink → lens pre → lens main → bloom (thr 1.0, int .5, 6 levels, radius .6) →
  NEUTRAL tone map → grade, MSAA 4. Grain OFF. Every px param scales /1920.
  *(SKILL Final look values, Pipeline 8, Gotchas)*
- [ ] Characters: bean head h/w ~.94, ~3.5 head-heights, stick limbs ~0.055 head
  width, ink-dot hands, no blush/eye highlights, walk bob 3–7%, lean 1–7°,
  planted stride, blinks 0.5–2.3 s lasting 4 f. *(SKILL Final look values,
  Look targets)* — uniqueness variation happens *inside* this style (§4.1), not
  by breaking proportions.
- [ ] Look measured, not vibes: `check_look.py` median saturation ≥0.25
  (reference median 0.520), luminance median ~0.372; under-saturation fix goes in
  the light preset, never the post grade. Day luma ~.57, non-ink p5 ~.23.
  *(SKILL Quality gate 0, Look targets)*

### 1.8 Reactions / life / sound
- [ ] Nothing frozen >~0.5 s: blinks 2–4 s, head bobs/sways, breathing squash,
  idle hand/foot shift, prop wobbles; background cast own loops. *(SKILL Rules
  rule 5, Reactions)*
- [ ] Reaction face changes 0–3 f before its word (blink hides swap), holds
  8–12 f, never one face for a whole line. At least one unimpressed (mayor) and
  one shock/wonder. Face+SFX pairs: laugh+crowd laugh, shock+gasp/scratch,
  nervous+gulp, dazed+ding, stern held 12 f. *(SKILL Reactions, Make it funny)*
- [ ] No lip-sync, one narrator voice, deadpan; dialogue beat optional ≤2,
  ≤8 words, inside flow rules. Locked narration has no quoted dialogue — do not
  invent any. *(SKILL Reactions, User rules)*
- [ ] Sound: SFX on almost every move/dissolve, music under voice, voice ~20 dB
  above music (mix: music +3 dB, SFX −6 dB, voice unchanged per user rules —
  verify against measured loudness, master −16 LUFS / −2.2 dBTP / 48 kHz stereo).
  Picture time constants locked before sound; timing change = re-run sound.
  *(SKILL Quality gate 5, Pipeline 9, User rules; INSTRUCTIONS Step 5)*

### 1.9 Determinism / build / render procedure
- [ ] Pure function of frame: absolute timing, seeded PRNG only, **no unseeded
  `Math.random()`, no per-frame mutation that accumulates** (chunk machines must
  render identical frames; boundary glitches otherwise). *(INSTRUCTIONS Step 3,
  §6.15; COORDINATION interfaces)*
- [ ] 1080×1920, 30 fps, composition registered in Root.tsx with unique id;
  TOTAL follows soundtrack duration + tail; words table covers 0..TOTAL.
  *(INSTRUCTIONS Steps 2–3)*
- [ ] One folder per project (`src/projects/cheval/`) + `public/cheval/` binaries
  only. Props built in code; typo'd kit name = invisible prop — assertScene must
  catch missing geometry. *(INSTRUCTIONS §1.5, Step 4)*
- [ ] Preflight: look at reference frames/sheets before building; 15 s test clip
  (hook + 2–3 shots, captions + sound) in the cloud first, quality-gate it, fix,
  then extend. Never straight to full render. *(SKILL Preflight, Pipeline 10)*
- [ ] Local gate before push: check-assets, flow/framing self-tests, tsc,
  check_scene (commands §4.8). CI `verify-assets` re-runs them; if it fails, fix
  assets — do not retry the render. *(INSTRUCTIONS Step 7, §0.6)*
- [ ] Commit + push BEFORE dispatch (workflow_dispatch reads default branch at
  dispatch); eyeball `git status` — no secrets/.env/caches. Dispatch to farm
  `burhan-ahmd/qmill-farm`, chunks=20, min-frames-per-chunk=20. Monitor in
  background. *(INSTRUCTIONS Steps 8–10, §6.14)*
- [ ] Download via Release asset (fast path), background, verify ffprobe
  (1080×1920, 30/1, nb_frames == composition length, AAC 48 kHz stereo,
  duration ≈ frames/30). Wipe farm after download — never skip.
  *(INSTRUCTIONS Steps 11–11.5, §5)*
- [ ] Post-render QA mandatory before "done": `short_qa.py` (black/white/frozen/
  pop frames, loudness, sheets), eyeball chunk-boundary keyframes (b−1, b) and
  2–3 contact sheets, report verdict clean. Verify before claiming success.
  *(INSTRUCTIONS §0.3, Step 12)*
- [ ] Thumbnail is designed, not a raw frame (3-layer, judged at small size,
  nothing important in bottom 18%, no burned caption) — only if a thumbnail is
  requested for this video. *(SKILL Thumbnails)*

---

## 2. Backwards video — what must NOT repeat (with evidence)

Ustad Ji's verdict: story weird/weak, visuals not liked, detail work not done.
The code shows why. Each item below is a banned pattern for Cheval.

### 2.1 Characters were one character in different colours
- Every person is the same `bodyFront`/`bodySide` card on the same `BODY_GEO`
  plane; identity = outfit colour fields only (`scene.tsx` CharSpec/poseChar).
  Police pair = same POLICE outfit, one skin tone changed. Officials = same
  OFFICIAL outfit, jacket changed. Children = same KID outfit, jacket/cap
  changed. Crowds = `townsfolk(i)` palette rotation, with indices reused across
  places (`townsfolk(1)` appears in town and again at Istanbul; `i+1`/`i+3`
  ranges overlap), so the "same" person reappears in different countries.
- No per-character silhouette, hair shape, facial hair, glasses, hat shape,
  build, height (except kids' scale 0.62–0.68), posture, or accessory — except
  Plennie's glasses/sign/cane. Expression is fixed per crowd member for the
  whole film (laugh/grin/shock assigned once, never changes on a beat).
- **Cheval ban:** colour-swap casting. See uniqueness test §4.1.

### 2.2 Environment was one road with signs, not places
- Whole film = one straight road x −55…90, one fence, one lantern type, one
  `house()` (box + 4-sided cone roof + chimney) repeated 9 times with wall/roof
  colour swaps, one `tree()` (trunk + 3 spheres), cone hills, 3-sphere clouds.
  Texas / small town / Europe / home are the same street; place identity is
  carried by sign text ("TEXAS 1931", "SMALL TOWN U.S.A.", "EUROPE", "HOME") —
  13 signs vs only 9 `propAt` calls in the entire film.
- Prop counts are far under the repo minimums (≥12/place, ≥6/wide, 20+ total):
  Europe = 2 houses + windmill + sign; mirror-glasses shop = 1 house + sign +
  2 flattened spheres. No interiors, no background-life system beyond the
  beat cast, ground/road are large near-blank slabs.
- One sun + one hemisphere light for the whole film; "per-place lighting" is a
  sky-colour lerp plus a golden lerp after u=0.88. No night, no interior, no
  sunrise preset, no practicals. Composer has **no post chain at all** (no ink
  pass, no DOF, no bloom, no grade) despite SKILL Pipeline 8 / Final look values.
- **Cheval ban:** sign-labelled identical sets; single-light film; missing post.

### 2.3 Camera travelled, but never *arrived* anywhere
- `flow.ts` and `framing.ts` were copied in and then **never used**: no `flow()`,
  `checkFlow`, `checkShot`, `assertScene`, `checkReadable` call exists in
  scene.tsx/story.ts (only `fitText` is used). The craft gate existed on paper.
- Camera = 16 offset keys around Plennie, all looking at `z = −0.6`, interpolated
  smootherstep: a lateral tracking shot with varying distance/height. No flow
  stops on subjects, no rack focus, no fly-through/pass-by, no insert that
  changes subject (boots/shoes are the same tracking shot lower), shot sizes
  repeat wide/medium, roll ≤0.04 rad, FOV 36–44 throughout.
- The "creeping push" is a sawtooth `1 − 0.05·((u·14) % 1)` that resets every
  1/14 of the film — a periodic 5% scale pop, the opposite of a creep.
- Captions fixed at centreY 1450 with no `CAPTION_Y` per shot and no punch-word
  still check, so face/prop collisions were never verified.
- Clouds mutate `position.x += …` per render — not a pure function of frame;
  chunk machines / re-renders can disagree. Determinism rule broken in spirit.
- **Cheval ban:** copied-but-unused craft files; offset-tracking as "flow";
  sawtooth push; accumulating mutation.

### 2.4 Story curiosity died after the hook
- Hook is a valid weird-action line, but beats after it are "and then" list
  material: cafe lost → children → glasses → towns → police → postcards/shoes/
  ship/Europe compressed into one sentence → Istanbul → home → age 81. Stakes
  never rise; nobody's want is blocked in a way that tightens; the Istanbul
  "reversal" resolves by simply continuing elsewhere, so the open question
  ("will he make it?") is never really at risk. Weirdness without curiosity:
  each sentence informs, few sentences make the viewer *need* the next one.
- SHOT_PLAN claims rules compliance ("12+ props per place; captions… faces kept
  upper-frame") that the code does not deliver — plan and build diverged with no
  gate catching it. That is exactly what §4–§5 exist to prevent this time.
- **Cheval ban:** list beats, claim-without-check shot plans. Every claim in
  SCRIPT/SHOT_PLAN/CAMERA/CHARACTERS/ENVIRONMENT docs must point at a §4 test.

---

## 3. Cheval story audit (locked narration — audit only, no rewrite)

Curiosity test per sentence: what question does it open, and is it answered only
later? Coordinator/story agent: SCRIPT.md must contain this table filled; any row
with "opens: nothing" is a staging problem to fix with picture/SFX, since words
are locked.

| # | Sentence (short) | Opens | Pays off |
|---|---|---|---|
| 1 | One stone tripped a postman… 33 years building a palace | How does a trip become a palace? Who? | whole film; callback #14 |
| 2 | Dreamed of a palace, told nobody, fearing ridicule | What palace? Will he ever dare? | ghost visual; neighbours/mayor mockery |
| 3 | Fifteen years later, foot struck a strange stone, pocketed it | Why keep a stone? | riverbank return |
| 4 | Next day he returned; riverbank full of stranger stones | What will he do with them? | masonry decision |
| 5 | If nature sculpted them, he would do the masonry | Can one man actually build it? | first wall |
| 6 | Daily 32 km mail, then carried stones: pockets, baskets, wheelbarrow | How long can a body keep this up? (rule of three) | 10,000 days |
| 7 | Garden walls grew; neighbours wondered what he was building | What *is* it becoming? (viewer + neighbours aligned) | giants/swans/temples |
| 8 | Lantern light: giants, swans, temples, animals from magazines | How far will this go? | palace stages / inscription |
| 9 | Alice died at fifteen. Still, palace kept rising | Will grief stop him? (tone shift — no gag) | rising palace answer |
| 10 | 10,000 days / 93,000 hours carved into wall | Is it finished? What does he want now? | burial request |
| 11 | Asked to be buried inside; village refused | Then where will he rest? (reversal) | tomb |
| 12 | Eight more years building his own tomb | Will he finish before death? | monument today |
| 13 | Today France protects it as national monument | Vindication: who was right? | callback |
| 14 | Everyone saw a stone… Cheval saw the first stone of a palace | Argument/comment; replay hook | held final wide |

Gate: ≥1 open question alive at every second; no sentence staged as pure
illustration of its own words (picture must add the question, e.g. neighbours'
faces at #7, mayor's stern hold at #11); names ≤4 (3 used); reversal #11 at
u≈0.79 with setup planted by #8–#10.

---

## 4. Measurable gate criteria for this video

### 4.1 Character uniqueness test (Ustad Ji: NO similarity)
Cast minimum: Cheval young / Cheval middle / Cheval old (same man, visibly aged
— recognisable by ≥2 constant markers, e.g. nose/moustache/posture, while hair,
beard, stoop, clothes change), Alice, ≥4 distinct neighbours, mayor, ≥2 village
officials/councillors distinct from mayor, ≥4 present-day visitors, plus
background life per §1.5. CHARACTERS.md must list every cast member's spec.

Pass requires ALL of:
1. **Pairwise axis test:** any two distinct characters differ on ≥5 of these 8
   axes: (a) height/build/scale, (b) head/hair shape, (c) hat/headwear type,
   (d) facial hair, (e) glasses/accessory (scarf, apron, satchel, cane, book…),
   (f) outfit silhouette (not just colour: coat length, apron, dress, uniform),
   (g) skin tone + face features, (h) posture/gait/idle motion. Colour-only
   difference = fail. No shared (hat + hair + outfit-silhouette) triple.
2. **Silhouette test:** render cast lineup still, convert to greyscale/silhouette
   mentally or in QA sheet — each named character identifiable without colour.
3. **No palette recycling:** no `townsfolk(i)`-style index reuse across places;
   every background character also passes axis test vs neighbours in same shot.
4. **Accessory overlays** (per COORDINATION character id): Cheval's mail satchel
   + cap on route, lantern in hand at night, trowel/wheelbarrow at wall; Alice
   distinct dress/hair; mayor chain/sash or equivalent authority marker. Held
   items pass `checkHeld`; facing passes `checkFacing` toward what they watch.
5. **Expression life:** each on-screen character changes expression on its beat
   (0–3 f before word, hold 8–12 f) and idles (blink/bob/sway) — no fixed-face
   crowd, nothing frozen >0.5 s. Alice beat: grief register only.

### 4.2 Environment detail count
ENVIRONMENT.md must inventory props per setup; coordinator counts from stills,
not from intentions.
- Each of the ≥12 setups (§0.3): ≥12 distinct props across the place, ≥6 visible
  in any wide, 3 depth layers, background life where street/interior, no blank
  slab >8%, empty floor/ground ≤25% of wide.
- Cheval-specific minimums (distinct, modelled, not sign-text):
  - Riverbank: ≥20 individually varied stones (size/shape/tone/tilt — seeded,
    deterministic), water with movement, reeds/grass tufts, bank slope, trees
    of ≥2 species/shapes, path, distant village silhouette.
  - Mail route: ≥3 house types with different rooflines/windows/doors (no single
    repeated house builder with colour swaps), letter boxes, gate, well/cart/
    stall-type props, season dressing that actually changes (blossom / green /
    autumn / snow) across the pockets→baskets→wheelbarrow progression.
  - Garden/palace: vegetable rows, fence/gate, tool shed or lean-to, cement
    mixer/barrow, buckets, ladder, scaffolding at growth stages, magazine
    pages pinned/held, lantern with visible glow at night.
  - Palace itself: hand-laid stone variation (per-stone tone/size jitter),
    arches, columns, towers/spires, carved giants, swans, temple facade,
    animals — each named feature recognisable in its beat still, not generic
    blobs. Final palace is the hero object: seen from ≥3 angles across film.
- Reuse audit: any builder used >3 times must vary silhouette (roofline, height,
  openings), not only colour. Signs may label, never substitute for, a place.

### 4.3 Palace growth stages
- ≥6 monotonic stages keyed to u: (1) first wall stub u≈0.29, (2) garden walls
  u≈0.46, (3) first tower/giants u≈0.54, (4) temples/swans/animals added,
  (5) full facade by inscription u≈0.71, (6) complete monument u≈0.92.
  Plus tomb as separate build u≈0.86.
- Growth is animated (rise/scale/settle over ≥15 f per stage or stone-by-stone
  additions), never a pop between frames; palace never shrinks, never loses a
  feature once shown; stage visibility is a pure function of u (coordinator
  toggles/scales `dyn.palaceStages` deterministically).
- Each stage still (§4.7) must read as *more palace than the previous stage
  still* at thumbnail size. If two consecutive stage stills look alike, fail.

### 4.4 Camera keys / moments
CAMERA.md must list every key: u/frame, named move, stop subject, framing size,
arrival word. Pass requires:
- ≥18 camera keys/stops across film; ≥4 flows; ≥60% screen time in flow;
  hard cuts ≤2; dissolves 3–8 f at place/time changes only.
- No same named move twice consecutively; no >2 same framing sizes in a row.
- ≥2 fly-through/pass-by (e.g. through palace arch, past lantern/gate);
  ≥2 inserts (stone macro/pocket, hands cementing or carving numbers);
  ≥1 low hero angle on palace; ≥1 crane/pull-back reveal (final wide counts
  only if it also holds the payoff 8–12 f after last word).
- Stops hold ≥20 f with 0.15–0.35%/f creep (0.6% punch); travels 18–75 f;
  arrival 0–3 f before naming word; `checkFlow` zero warnings; `checkShot`
  pass first/mid/last of every shot/stop; head ≤30% (40% once); roll 4–5°
  where used; foreground framing in ~1/3 of shots; DOF per §1.6 table.
- No sawtooth/periodic push resets; no accumulating mutation; camera path is a
  pure function of frame (same frame ⇒ same camera on every chunk machine).

### 4.5 Captions / signs readability
- Caption still on every punch word (palace, stone, thirty-three, wheelbarrow,
  Alice, refused, tomb, monument + each beat's noun): caption inside safe area,
  covers no face/key prop/sign; `CAPTION_Y` honoured; widest word ≥150 px clear
  of each edge; outline judged full-res.
- Every sign/inscription: `fitText` used, unlit sign face, `checkReadable`
  ≥10% frame height for text that must be read (inscription numbers 10,000 /
  93,000 must be legible in their still — digits large, not texture noise),
  fully inside safe area, never cropped, geometry fixed instead of text shrunk.
- No invented names/dates on signs beyond SCRIPT.md sourced facts.

### 4.6 Audio / timing
- Word table gap-free 0..TOTAL, min 3 f/card, drift <2 f stated; TOTAL =
  soundtrack + tail (8–12 f hold after last word minimum, inside TOTAL).
- Master −16 LUFS / −2.2 dBTP / 48 kHz stereo; voice clearly above music;
  SFX on almost every move/dissolve (stone clink, wheelbarrow, trowel, lantern,
  crowd murmur, mayor refusal beat, final swell); no comic SFX on Alice beat.

### 4.7 Mandatory stills (coordinator renders, QA eyeballs)
Frame = `round(u × (TOTAL−1))`; recompute when TOTAL is locked to soundtrack
(frames below assume TOTAL=1800 for planning only). Every still checked for:
3 layers, prop count, blank slab, safe area, caption collision (use punch-word
frame nearest the u), faces/expressions, light mood, uniqueness of cast in frame.

| u | ~frame@1800 | Still | Must prove |
|---|---|---|---|
| 0.01 | 18 | hook trip | stone + postman readable in 1 picture, caption clear of face |
| 0.04 | 72 | hook palace promise | palace teased, not spoiled; strongest-word framing |
| 0.07 | 126 | dream ghost palace | ghost/dream light distinct from day; Cheval young unique |
| 0.14 | 252 | stone in pocket (insert) | macro stone, hand/pocket, DOF, caption off prop |
| 0.21 | 378 | riverbank | ≥20 varied stones, water, layers, Cheval scale vs bank |
| 0.25 | 450 | riverbank wide / return | place ≠ road set; background life or wildlife |
| 0.29 | 522 | first wall / masonry | stage 1 palace, trowel/cement props, garden dressing |
| 0.37 | 666 | mail route pockets | satchel/cap, house variety, season 1 |
| 0.41 | 738 | baskets → wheelbarrow | rule-of-three escalation, season change visible |
| 0.46 | 828 | garden walls + neighbours | stage 2, ≥4 unique neighbours, reaction faces |
| 0.50 | 900 | neighbours closer | uniqueness axis test in one frame; caption vs faces |
| 0.54 | 972 | lantern night building | night preset, lantern glow/bloom, giants/swans visible |
| 0.58 | 1044 | temples/animals detail | carved features recognisable, magazine source shown |
| 0.63 | 1134 | Alice loss | grief register, no gag, palace still rising behind |
| 0.67 | 1206 | palace rising after loss | stage growth vs u0.54 still obvious |
| 0.71 | 1278 | inscription numbers | 10,000 / 93,000 legible, checkReadable, insert framing |
| 0.75 | 1350 | palace facade wide | hero object new angle, ≥6 props, no blank slab |
| 0.79 | 1422 | burial refused (mayor) | mayor unique + authority marker, stern hold, Cheval reaction |
| 0.83 | 1494 | refusal aftermath / decision | but/therefore visual: tomb site chosen |
| 0.86 | 1548 | tomb building, old Cheval | aged Cheval markers, tomb distinct from palace |
| 0.89 | 1602 | old Cheval close | aging + constant markers, head ≤30%, caption clear |
| 0.92 | 1656 | monument today, visitors | present-day light/visitors unique, palace complete |
| 0.95 | 1710 | visitors scale vs palace | palace grandeur, background life, layers |
| 0.97 | 1746 | callback final wide sunset | sunset preset, stone callback, sign/palace readable |
| 0.995 | 1791 | final held frame | payoff hold, nothing cropped, caption/end clean |
| — | b−1, b | every chunk boundary (post-render) | no pop/discontinuity across machines |
| — | per shot | first/mid/last contact sheet | checkShot claims + frozen/life check |

Plus: cast lineup still (all named characters, one frame, for §4.1 tests) and
palace stage strip (6 stage stills side by side, for §4.3 monotonic growth).

### 4.8 Automated gates (all must pass, output pasted in sign-off)
Run from `studio/` unless noted. (QA agent does not run these on repo code;
coordinator runs and reports — see §0.1 tension note.)
```powershell
npx tsc --noEmit                                  # typecheck, zero errors
node scripts/check-assets.mjs                     # every staticFile exists (font, audio)
npx tsx scripts/flow_selftest.ts                  # camera-flow maths
npx tsx scripts/framing_selftest.ts               # safe-area/physical-truth maths
python scripts/check_scene.py src/projects/cheval # assertScene + fitText wiring
# after cloud test clip / final MP4:
python scripts/check_look.py <render.mp4> --sheet # saturation/luminance bands
python scripts/short_qa.py <mp4> <qa-out> <shots.json>  # black/white/frozen/pop, loudness
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames:format=duration -of default <mp4>
```
Expect: 1080×1920, 30/1, nb_frames == TOTAL, AAC 48 kHz stereo,
duration ≈ TOTAL/30, zero black/white/frozen/unplanned-pop frames,
check_look saturation median ≥0.25. Score each category /10 (lighting, shadows,
blur/DOF, framing, zoom, camera variety, captions, gags/wonder, 3D depth,
character uniqueness, environment detail): **anything <8 = fix + re-render
affected shots** (SKILL Quality gate 4, extended with Ustad Ji's two bars).

---

## 5. Red-flag list — do NOT dispatch render if any is visible

Story / curiosity
- [ ] Hook still / first 3 s does not pose the stone→palace question in one picture.
- [ ] Any sentence staged as flat illustration with no open question (§3 row empty).
- [ ] Alice beat has a laugh/shock face, comic SFX, or crowd gag.
- [ ] Ending walks away, or final palace/stone cropped/unreadable, or hold <8 f.

Characters
- [ ] Two characters differ only by colours; shared hat+hair+silhouette triple.
- [ ] Same background person reappears in another place/era (palette recycling).
- [ ] Cheval young/mid/old are identical, or old Cheval is unrecognisable as him.
- [ ] Fixed expression for a whole line; frozen character >0.5 s; no blinks/idle.
- [ ] Held prop floats / not in hand; character faces away from what they watch.

Environment / palace
- [ ] A place is identified mainly by its sign; same house/tree/fence repeated
  with colour swaps; <12 props in a place or <6 in a wide; <3 depth layers.
- [ ] Blank slab >8% of frame; empty ground >25% of wide; flat-card props.
- [ ] Palace pops between stages, shrinks, loses features, or two stage stills
  look the same; giants/swans/temples/animals read as generic blobs.
- [ ] One light for whole film; night beat is just darkened day; no lantern glow;
  sky/clouds inside an interior; missing ink/DOF/bloom/grade post chain.

Camera / framing
- [ ] flow.ts/framing.ts present but unused; no assertScene/checkShot/checkFlow
  evidence; check_scene.py failing or not run.
- [ ] Same move twice in a row; >2 same shot sizes in a row; no fly-through;
  no insert; palace only ever straight-on; static hold ≥4 f; sawtooth push.
- [ ] Head >30% (or >40% gag), feet/sign/bubble cropped, must-fit item outside
  safe area, foreground blob >35% or unrecognisable, prop <2 m from lens.
- [ ] Camera arrives after its naming word; travel <18 f or >75 f; hard cuts >2.

Captions / signs / audio
- [ ] Caption covers face/key prop/sign on any punch-word still; caption restyled
  (font/size/colour/position beyond per-shot Y); word table gaps or <3 f cards.
- [ ] Inscription numbers illegible; sign text cropped, shrunk-to-fit, or greyed
  by lit material; invented names/dates on signs.
- [ ] Voice buried under music; SFX missing on moves; loudness off master spec;
  TOTAL ≠ soundtrack + tail; words table does not cover 0..TOTAL.

Pipeline / determinism
- [ ] Unseeded Math.random or accumulating per-frame mutation anywhere.
- [ ] Typecheck / check-assets / self-tests / check_scene not all green.
- [ ] Dispatch before push; render on private repo; farm not wiped after download;
  "done" claimed before ffprobe + short_qa + boundary frames eyeballed.
- [ ] Shot-plan/doc claims with no §4 test or still behind them (the backwards
  failure mode). If it is claimed, it is counted in a still or it is removed.

---

## 6. Sign-off (coordinator fills before dispatch, QA re-checks stills)

```
TOTAL frames: ____  soundtrack s: ____  worst caption drift (f): ____
Flows: __  hard cuts: __  fly-throughs: __  inserts: __  camera keys: __
Places/setups ≥12 props each: __/12   palace stages: __/6 (+tomb)
Cast lineup uniqueness (axis test): PASS/FAIL   silhouette test: PASS/FAIL
checkShot all shots: PASS/FAIL  checkFlow warnings: __  assertScene wired: Y/N
tsc: __  check-assets: __  flow_selftest: __  framing_selftest: __  check_scene: __
Stills §4.7 eyeballed: __/25 + lineup + stage strip   scores <8: ____________
Red flags §5 present: NONE / list: ____________
Cloud test clip QA (short_qa + check_look): ____________
Decision: DISPATCH / FIX FIRST — ____________
```
