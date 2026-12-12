# Eratosthenes — SCRIPT (Agent 1/6, story+voice)
Title: **One Stick. One Question. The Whole Earth.**
ALL ENGLISH: script, voiceover, captions and the closing lesson are English throughout.
TRUE ancient story (~240 BC): Eratosthenes measured Earth's circumference with a
shadow-stick, a well report and a paced road — no satellites. Deadpan narrator,
curiosity in every sentence, every line opens the next question.
Format law: references_story_format.md (Shape B question story with a named hero;
hook <14 words as a question in the first 3 s; reversal = the curving Earth /
one-fiftieth angle, payoff multiply-by-fifty at u≈0.77; closing echoes the hook).

## Shared layout (all agents)
Stations on x: 0 = Alexandria Library courtyard · 16 = obelisk/shadow-stick plaza,
Alexandria · 32 = desert caravan route (camels, pacing the distance) ·
48 = Syene well (sun straight overhead, reflection in the water) ·
64 = giant Earth globe finale (arc/angle). Hero travels 0 → 16 → 32 → 48 → 64.

## Narration (LOCKED, 150 words, verbatim in beats.ts)
1. [x=0]  How do you measure the whole Earth with one stick?
2. [x=0]  In 240 BC, Eratosthenes ran Alexandria's great library.
3. [x=0]  One scroll described a well in Syene.
4. [x=0]  At summer noon, sunlight fell straight to its water.
5. [x=0]  No shadow anywhere. But how could that be?
6. [x=16] So he planted a stick in Alexandria, and waited.
7. [x=16] At that same noon, his stick cast a shadow.
8. [x=16] Same sun, same moment. Why different shadows?
9. [x=16] Unless the Earth itself was curving beneath him.
10. [x=16] His shadow measured one fiftieth of a full circle.
11. [x=32] Then the missing piece was distance.
12. [x=32] Men paced the road to Syene, counting steps.
13. [x=32] Five thousand stadia, about eight hundred kilometres.
14. [x=48] At Syene's well, the sun stared back from the water.
15. [x=64] So one fiftieth of Earth equalled that road.
16. [x=64] Multiply by fifty: forty thousand kilometres around.
17. [x=64] Satellites later agreed.
18. [x=64] The biggest answers often hide in small things, noticed carefully.  ← little lesson, after the answer
19. [x=64] One stick. One question. The whole Earth.  ← closing, echoes hook line 1

Hook: line 1 (10 words, question, strongest words "one stick" at the end, 0.30–2.56 s).
But/therefore chain: well with no shadow → BUT Alexandria stick has one → THEREFORE
Earth curves → angle is 1/50 of a circle → THEREFORE only distance is missing →
paced road 5,000 stadia → THEREFORE ×50 = ~40,000 km → lesson → hook echo.
Named people/places ≤4: Eratosthenes, Alexandria, Syene (+ Earth).

## Facts (standard account, Cleomedes/Strobo tradition)
- Eratosthenes of Cyrene (c. 276–194 BC), chief librarian at Alexandria; measurement
  c. 240 BC. Report: at Syene (modern Aswan) at summer-solstice noon the sun stood
  overhead — vertical objects cast no shadow, sun reflected in a deep well.
- At Alexandria the same noon a vertical gnomon cast a shadow of about 7.2° =
  1/50 of a full circle.
- Alexandria–Syene distance taken as 5,000 stadia (paced/surveyed; bematists),
  so circumference = 250,000 stadia ≈ 39,000–46,000 km depending on the stadion;
  with the commonly used ~160 m stadion ≈ 40,000 km — close to the modern
  40,075 km. Script says "about eight hundred kilometres" / "forty thousand
  kilometres" / "satellites later agreed" (no false precision claimed).
- Simplifications for 60 s (visuals may show, narration does not claim): same-
  meridian geometry, solstice timing, Eratosthenes travelling the stations himself.

## Voice + sound (delivered)
- Kokoro `bm_george` (en-gb), sentence-by-sentence synthesis, each sentence trimmed
  and measured; emotional pacing via per-line speed (wonder/lesson/closing slower)
  and pauses (longest before the reversal and the lesson). Voice starts at 0.30 s.
- Rich station SFX under the voice (ducked): library hush + papyrus rustle + quill
  scratches; plaza bazaar murmur + distant clinks + stick-plant stone taps; desert
  wind swells + camel bells + sand footsteps; Syene well water drips with echo;
  finale soft high wind, star sparkles, warm bell at the multiply and the closing.
  Sparse lyre-style plucks (D dorian) + low drone as music bed.
- Mix: `public/eratosthenes/soundtrack.mp3` (+ `.b64`), 58.99 s, 48 kHz stereo,
  measured −16.0 LUFS integrated / −2.5 dBTP. TOTAL = 1770 frames at 30 fps.
- Captions: house style (Lilita One 176 px, #fbf7ef, 13 px #17161d outline,
  centreY 1450, 5-frame pop, delayRender font) in captions.tsx + words.ts
  (150 cards, gap-free 0..1770; widest card "Eratosthenes" 982 px, fits).
