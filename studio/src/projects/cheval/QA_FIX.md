# Cheval — QA FIX: 15 s cloud test clip plan + quality gate

Date: 2026-12-11 ~21:20 PKT (Agent 3/6, QA redirect). **GOLDEN RULE 1: local
render/stills NAHI — cloud only.** No local stills/render were started by this
agent; `out/cheval/sheet3-fix.jpg` (rejected version) is evidence only, no new
local frames were made. This file is plan + checks only — no code edits, no
push, no dispatch (parent dispatches).

Film facts: composition `Cheval`, TOTAL = 1784 f @ 30 fps = 59.5 s, 1080×1920
(`story.ts`, `Root.tsx`). Soundtrack 59.455 s, captions absolute-frame based
(`captions.tsx` `cardAt(f)`, `Cheval.tsx` `<Audio>` from frame 0, world
`u = f / TOTAL`).

---

## 1. The 15 s test clip — what it is

**Frames 0–449 (450 f = exactly 15.0 s, u 0.000–0.252).** This is not a
montage: it is the real opening of the film, so camera flow, captions and
sound are tested exactly as they will ship. It contains the hook + 3 shots:

| # | Shot | Frames | u | Time | Narration in shot | What it must prove |
|---|---|---|---|---|---|---|
| 1 | **HOOK — stone trip** (ground ECU → whip-orbit to face) | 0–124 | 0.000–0.070 | 0.0–4.1 s | "One stone tripped a postman. Then he spent thirty-three years building a palace." | Stone + postman readable in ONE picture in first 3 s; hero body 60–85 % frame height on the face beat, head ≤30 %; caption clear of face/stone; no fence/ball/tree centre-frame |
| 2 | **Dream ghost palace** (crane-up true wide → over-shoulder) | 125–249 | 0.070–0.140 | 4.2–8.3 s | "Ferdinand Cheval had dreamed of a palace, but told nobody, fearing ridicule." | Only true wide in the clip: Cheval ~27–30 % fg-left, findable, never a dot; ghost palace distinct from day (violet dream light), towering behind; sky not a blank slab >8 % |
| 3 | **Pocket insert** (top-down macro → push to wonder face) | 250–374 | 0.140–0.210 | 8.3–12.5 s | "Fifteen years later, his foot struck a stone so strange he carried it home in his pocket." | Insert: hand + stone + pocket large, DOF cInf ~12, caption off the prop; face beat close (d≈3.7 m), expression change lands 0–3 f before its word |
| 4 | **Riverbank arrival** (orbit medium, opening of shot) | 375–449 | 0.210–0.252 | 12.5–15.0 s | "Next day he returned. The riverbank was full of stones…" | Place ≠ road set: river, bridge, ≥20 varied sculpted stones, ≥3 depth layers, ≥6 props; Cheval full-body ~45–60 %; fg rocks edge-only, recognisable, ≤35 % frame |

Note: frame 449 cuts mid-phrase ("…full of stones," ends 15.41 s). That is
fine for a test clip (it is not shown to the user as a finished piece). If
parent prefers a sentence-complete clip, use **510 f (17.0 s, u≤0.286)** —
ends after "…he would do the masonry." and also covers the low-dolly
riverbank beat (u 0.250). Recommendation: **450 f** (true 15 s, cheaper,
all four compositions above are already covered).

What this clip does NOT prove (do not claim it does): palace growth stages,
lantern night + bloom, inscription legibility, mayor two-shot, tomb,
monument visitors, sunset finale, chunk-boundary continuity across the full
film. Those stay gated on the full render's keyframes (§5) — or parent may
order a second 15 s cloud clip later; that is parent's call, not assumed here.

### Composition / props per shot (verify on keyframes, §5)
- Shot 1: hero stone (fg, recognisable, not a coloured ball), mailbag, lane
  cobbles with perspective, café/bakery fronts behind with ink outlines,
  signs readable or fully out — never half-cropped.
- Shot 2: ghost palace silhouette + spires, village roofs mid-layer, hazy
  hills/sky gradient bg, Cheval fg-left with contact shadow.
- Shot 3: coat/pocket/stone macro, torso fills frame, bg soft (DOF), no
  caption collision with hand/stone.
- Shot 4: river + arched bridge, strange stones (each different), reeds/
  willow, ducks if in frame, Cheval gathering pose mid-frame.

### Captions + sound slice — how
Zero slice code. Everything is absolute-frame driven, so a shorter
composition renders the identical first 450 frames:
- Captions: `cardAt(f)` — same words, same frames ("One" 0.30 s …
  "stones," 15.03 s).
- Sound: `<Audio src={staticFile("cheval/soundtrack.mp3")}>` plays from
  frame 0; a 450 f composition simply stops at 15.0 s. No trim, no re-mix.
- World/camera: `u = f / TOTAL` (TOTAL stays 1784) — **do not** change
  TOTAL for the test, or every beat retimes.

### The one code change parent must arrange (not done here)
`coldframe.yml` has **no frame-range input** (inputs: composition, chunks,
min-frames-per-chunk, props, output-name, entry-point). So the test needs a
second registered composition, e.g. in `Root.tsx` next to `Cheval`:

```tsx
<Composition id="ChevalTest15" component={Cheval} durationInFrames={450}
  fps={30} width={1080} height={1920} />
```

Same component, only `durationInFrames` differs. Remove/keep after the gate
(parent's call; keeping it costs nothing but a stale id).

---

## 2. Cloud dispatch — exact steps (PARENT runs these; this agent does not)

Preconditions: all fix agents settled + committed state pushed (push exactly
per `RENDER.md`: `studio/src/Root.tsx`, `studio/src/projects/cheval/` all
files incl. this QA_FIX.md + `ChevalTest15`, `studio/public/cheval/
soundtrack.mp3.b64`). Local checks in §4 green (or failures consciously
accepted by parent).

```bash
# 1. push (parent, via connector) — then verify main has ChevalTest15 + soundtrack.mp3
#    (cheval-dispatch.yml decodes soundtrack.mp3.b64 -> soundtrack.mp3 on push of the .b64;
#     if the .b64 did not change, confirm soundtrack.mp3 already exists on main —
#     check-assets in the workflow will fail loudly if it does not)
# 2. dispatch the TEST clip only (10 machines x 45 f; min-frames 20 allows up to 22 chunks):
gh workflow run coldframe.yml --repo burhan-ahmd/qmill-farm --ref main \
  -f composition=ChevalTest15 -f chunks=10 -f min-frames-per-chunk=20 \
  -f output-name=cheval-test15.mp4
# 3. watch + download (MP4 is published as a Release asset render-<run_id>,
#    and as a run artifact):
gh run list --repo burhan-ahmd/qmill-farm --workflow coldframe.yml --limit 3
gh run watch <run_id> --repo burhan-ahmd/qmill-farm
gh run download <run_id> --repo burhan-ahmd/qmill-farm --name <artifact> --dir out/cloud
#    or: https://github.com/burhan-ahmd/qmill-farm/releases/tag/render-<run_id>
```

Do NOT dispatch `composition=Cheval` (full 1784 f) until §5 gate passes on
the test clip. After the full render: ffprobe frames = 1784, then wipe per
privacy rule (`RENDER.md`).

---

## 3. Rejected stills → new rules → what the test clip must verify

Evidence: `out/cheval/sheet3-fix.jpg` (7 panels, rejected version) +
`VISUAL_AUDIT.md` ranked table. Each defect mapped to the rule it broke and
the test-clip keyframe that now verifies the fix:

| Rejected defect (sheet3-fix) | Rule broken | Verify in test clip |
|---|---|---|
| Giant purple/pink/red balls bottom-centre ("stone", "Next", "thirty-two" panels) — fg flower balls r 0.10–0.18 at z 3.5–6.1, 1.5–3 m from lens = 14–28 % of frame height | Framing: nothing huge/blob-like <~2 m from lens; fg prop recognisable or gone, ≤35 % frame, edge-only (SKILL Framing; audit #3) | f18, f62, f375, f445: no unrecognisable ball anywhere; fg = low ground detail / edge rocks only |
| White picket fence wall across lower third, continuous x −66…+66 at z +4.55 ("stone", "thirty-two", "palace." panels) | Foreground discipline: fg in ~1/3 of shots, 10–25 % of ONE edge, never centre/face; rails cross legs not torsos | f18, f125, f250, f375: sightline to Cheval/stone/pocket open; any fence fragment low, broken, edge-only |
| Green-ball tree crowns covering 30–50 % of frame, hanging into top-centre ("cemented", "palace.", "stone" panels) — plane trees z +4.6, crown Ø ~3.4 m; branches z 6.1 | Same fg rule + "fg bush cut by frame edge reads as a green ball" (SKILL Readability traps; audit #3) | f62, f125, f187: crowns smaller/higher/behind lane, signs + faces uncovered; top-of-frame branch, if any, small + edge |
| Cheval ~5–10 % of frame height, lost behind fence/trees; head 3–10 % | Hero size: close d 3.5–4.5 m body 60–85 %, MS 45–65 %, wide 18–30 % only; head ≤30 % (audit #1) | f62 (close), f312 (close), f375 (MS), f125 (wide ~30 %): measure body/head % on keyframes |
| Flat illustration read: no black contour on buildings/palace/trees, deep-focus sharp everywhere, lantern glow = translucent sphere | Post chain is the look: InkPass 5.1→3.3 px → DOF → bloom (thr 1.0) → NEUTRAL → grade, MSAA 4; cards on NOINK (audit #2) | f62, f187, f375: ink 3–5 px on world, NONE eating character cards; bg soft on close/MS (cInf 10–12), wide near-sharp |
| Every building/palace face same value, hemi wash, no contact shadows, feet float on bright lane | Two-tone lighting: warm lit / cool shade, per-place preset, cast + contact shadow (audit #4, #6; Rules rule 1/6) | f18, f62, f375: lit vs shade planes separate, contact blob under Cheval, side walls darker than fronts |
| Flat single-colour sky >25 % of frame, white-ball clouds, fog washing palace at 15–25 m | Sky/fog depth: 5-stop gradient, fog = horizon colour 25→300 m day; no blank slab >8 % (audit #5, #7) | f125, f187: gradient sky, hazy hills/2nd row behind roofs, no blank band >8 % |
| Bottom half = stripes: saturated lime fg band 20–35 % + cobble band ~15 % + fence | Blank slab ≤8 %, empty floor ≤25 % of wide; ≥3 depth layers + ≥6 props in wides (audit #7, #8; Rules rule 6) | f125, f375: fg/mid/bg layers read with parallax between first/mid/last keyframes of the shot; ground broken by path/props/shadow |
| Signs half-cropped / behind trees ("…RIE", "JARDIN DE C…", "10,000 D…") | Physical truth: `fitText` every painted text, `checkReadable` ≥10 % frame height for must-read text, never cropped — fix geometry, not text (audit #9) | f62, f187: every visible sign fully inside safe area (6 % L/R, 8 % top, 15 % bottom) or fully out of frame |
| Washed sky + garish fg saturation at once; never measured | Colour gate: `check_look.py` median saturation ≥0.25 (ref median 0.520); fix in light preset, never grade (audit #10) | §5: run check_look on downloaded test MP4 |

---

## 4. Local checks (allowed: no render) — results

Edits settled before checks: mtime poll 21:19–21:24 PKT, last cheval/ edit
`scene.tsx` 21:22:37 PKT, settled (no change ≥120 s) at 21:24:44 PKT.
Template look files had landed in `cheval/` during the wait (build.ts,
cast.ts, cardshade.ts, toon.ts, shade.ts, lights.ts, paint.ts, props.ts,
world.ts) and `environment.ts` materials were twoTone()-wrapped.

Run 2026-12-11 ~21:25 PKT, from `studio/`, all exit 0:

| Check | Command | Result |
|---|---|---|
| Typecheck | `npx tsc --noEmit` | **PASS** — zero errors, whole project |
| Assets | `node scripts/check-assets.mjs` | **PASS** — smoke-15s.wav 4.3 MB + LilitaOne-Regular.ttf 28 kB + 4 staticFile() references all present |
| Flow maths | `npx tsx scripts/flow_selftest.ts` | **PASS** — 9/9 (arrivals exact, max step 8.45 m of 228.2 m total, speed jump 9.9 %, hold creep 0.244 %/f) |
| Framing maths | `npx tsx scripts/framing_selftest.ts` | **PASS** — all (safe area, head ≤30 %, fg blob, facing ≤35°, aim ≤6°, held, readable, fitText) |
| Scene wiring | `python3 scripts/check_scene.py src/projects/cheval` | **PASS with notes** — 18 files; "Could not find a SHOTS array, so shot coverage was not checked" (cheval uses CAMS keys, so assertScene-per-shot is NOT proven by this gate); environment.ts 2 raw fillText (lines 254, 1106) with fitText present — verify decoration-only. `environment.ts` does wire sign boards into assertScene/checkReadable (line ~2052) |
| Look bands | `python3 scripts/check_look.py <mp4>` | **NOT RUN — needs rendered MP4** (cloud test clip, §5). Gate: median saturation ≥0.25 |
| Per-frame QA | `python3 scripts/short_qa.py <mp4> <outdir>` | **NOT RUN — needs rendered MP4** (§5) |


Check inventory (where / inputs / can it run without a render):
- `cd studio && npx tsc --noEmit` — typecheck, no inputs. **Runs locally.**
  (package.json script: `typecheck`.)
- `node scripts/check-assets.mjs` — every `staticFile("…")` literal under
  `src/` exists under `public/` + smoke wav + caption font. **Runs locally.**
  Note: needs `public/cheval/soundtrack.mp3` present (decoded from .b64);
  it is present in this tree.
- `npx tsx scripts/flow_selftest.ts` — camera-flow maths self-test (imports
  `src/videos/bridge/flow`). **Runs locally**, no render. (Header comment
  path `templates/scripts/…` is stale; real path is `scripts/`.)
- `npx tsx scripts/framing_selftest.ts` — safe-area/physical-truth maths
  (imports `src/videos/bridge/framing`, needs `three`). **Runs locally.**
  These two are also the coldframe workflow's pre-render craft gate.
- `python3 scripts/check_scene.py src/projects/cheval` — assertScene +
  fitText wiring scan. **Runs locally** (pure source scan). Caveat: cheval
  has no `SHOTS` array (it has CAMS keys), so shot-coverage degrades to a
  warning — a pass here does NOT prove checkShot was ever called on a real
  shot (audit #9). `--selftest` flag points at a non-existent
  `templates/scripts/framing_selftest.ts` path; run the tsx self-test
  directly instead.
- `python3 scripts/check_look.py <mp4|still> [--sheet out.jpg] [--frames 12]`
  — saturation/luminance/dark-share vs reference bands; **needs a rendered
  MP4 or stills + numpy/Pillow/ffmpeg. Cannot run pre-render** (and local
  stills are banned). Run it on the downloaded cloud test clip (§5).
  Gate: median saturation ≥0.25 fail / <0.38 warn; luminance median warn
  >0.74; dark share warn <0.02.
- `python3 scripts/short_qa.py <mp4> <outdir> [shots.json]` — per-frame
  luma/sat/motion, black/white/frozen/pop, loudness, contact sheets.
  **Needs rendered MP4.** Run on test clip + full render (§5).

---

## 5. Quality gate on the downloaded test clip (all must pass before full render)

### 5.1 Keyframe extraction (from the cloud MP4 — this is not a local render)
```bash
mkdir -p out/cheval-test15/keys
for f in 0 18 62 124 125 187 249 250 312 374 375 412 449; do
  ffmpeg -v error -y -i out/cloud/cheval-test15.mp4 \
    -vf "select='eq(n\,$f)'" -vsync vfr out/cheval-test15/keys/f$(printf %03d $f).png
done
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames:format=duration \
  -of default out/cloud/cheval-test15.mp4   # expect 1080x1920, 30/1, 450 frames, 15.0 s, AAC 48 kHz
python3 scripts/check_look.py out/cloud/cheval-test15.mp4 --sheet out/cheval-test15/look.jpg
python3 scripts/short_qa.py out/cloud/cheval-test15.mp4 out/cheval-test15/qa
```
Keyframe meaning: f0 first frame · f18 hook trip · f62 hook face/promise ·
f124 last hook frame · f125 dream wide first · f187 dream mid · f249 dream
last · f250 pocket insert first · f312 pocket/face mid · f374 pocket last ·
f375 riverbank first · f412 riverbank mid · f449 last frame. (First/mid/last
of every shot, per framing law.)

### 5.2 Checklist per keyframe (yes/no; any "no" = fix + re-test affected shot)
- [ ] **6 rules / set dressing:** ≥3 depth layers; ≥6 props in wides, ≥12
      across the place; no blank slab >8 %; empty floor ≤25 % of wide;
      character never against one flat wall.
- [ ] **Framing:** safe area 6 % L/R, 8 % top, 15 % bottom; head ≤30 %
      frame height; feet/sign/bubble never cropped; fg prop recognisable,
      edge-only, ≤35 % frame, nothing blob-like <2 m from lens; body %
      matches shot size (close 60–85 / MS 45–65 / wide 18–30).
- [ ] **Physical truth (checkShot first/mid/last):** must-fit items inside
      safe area; facing ≤35° off what he watches; aim ≤6°; held stone in
      hand, not floating; must-read text ≥10 % frame height, `fitText`,
      fully in frame.
- [ ] **Flow:** camera never static ≥4 f; holds creep 0.15–0.35 %/f;
      travel eased, no jump/sawtooth; arrival 0–3 f before the naming
      word; no move repeated back-to-back; roll ~3.5–5° where authored.
- [ ] **Lighting/look:** per-place preset visible (dawn hook ≠ violet dream
      ≠ morning pocket ≠ teal riverbank); two-tone lit/shade separation;
      cast + contact shadows; ink on world only, cards clean; DOF soft bg
      on close/MS, near-sharp wide; no bloom except emissives.
- [ ] **Captions/sound:** word captions in sync (<2 f drift), Lilita One
      look exact, caption covers no face/prop/sign; voice above music;
      SFX on trip/pocket/riverbank moves; no frozen character >0.5 s,
      expression changes land on their words.
- [ ] **Measured:** check_look median saturation **≥0.25**; short_qa zero
      black/white/frozen/unplanned-pop frames; loudness −16 LUFS /
      −2.2 dBTP / 48 kHz stereo.

### 5.3 Scoring (QA.md §4.8)
Score each /10: lighting, shadows, blur/DOF, framing, zoom, camera variety,
captions, gags/wonder, 3D depth, character uniqueness, environment detail.
**Anything <8 = fix + re-render affected shots** (cloud test again if the
fix touches hook/dream/pocket/riverbank; full-render keyframes re-gated
either way). Only when all ≥8 and §5.2 is all-yes does parent dispatch the
full `Cheval` 1784 f render, then re-run §5.1–5.3 on it (all 24 mandatory
stills, QA.md §4.7, incl. palace stages, night, inscription, finale).

---

## 6. Blockers / open items for parent

1. **`ChevalTest15` composition does not exist yet** (verified: no match in
   `src/`). Parent/code agent must add the 450 f registration in `Root.tsx`
   (§1) before dispatch — coldframe has no frame-range input, so without it
   the only dispatchable render is the full 1784 f film.
2. **check_scene pass is vacuous for shot coverage** (no SHOTS array; CAMS
   keys instead). Physical-truth proof therefore rests on the §5 keyframe
   checklist (checkShot claims eyeballed first/mid/last), not on this gate.
   If parent wants the gate to bite, a CAMS→assertScene wiring script is a
   separate code task.
3. **Test clip scope:** frames 0–449 prove hook/dream/pocket/riverbank only.
   Palace growth, night bloom, inscription, mayor, tomb, monument, finale
   remain unproven until full-render keyframes (§5.3) — do not present the
   test clip to Ustad Ji as proof of the whole film.
4. **Soundtrack on main:** confirm `studio/public/cheval/soundtrack.mp3`
   exists on the pushed branch (it exists in this tree; cheval-dispatch
   only re-decodes when the .b64 changes). check-assets in the workflow
   fails the run before any render machine starts if it is missing.
5. No other blockers: typecheck/assets/flow/framing all green at settle
   time. If any fix agent edits after 21:24:44 PKT, re-run §4 checks
   before dispatch (they take <15 s total).

