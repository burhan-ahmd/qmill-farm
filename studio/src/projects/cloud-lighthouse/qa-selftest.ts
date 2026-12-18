// Strict gates: timings, shots coverage/variety, captions, signs, places.
import { LINES, TOTAL } from "./beats";
import { CARDS } from "./words";
import { SHOTS } from "./scene";
let problems = 0;
const fail = (m: string) => { problems++; console.log("FAIL", m); };
if (TOTAL !== 1770) fail("TOTAL != 1770");
if (LINES.length !== 17) fail("lines != 17");
if (LINES[0].start > 0.5) fail("hook starts late");
for (let i = 1; i < LINES.length; i++) if (LINES[i].start < LINES[i - 1].end) fail(`line overlap ${i}`);
if (LINES[16].end > 58.6) fail("voice ends too late");
if (CARDS.length !== 140) fail(`cards ${CARDS.length} != 140`);
for (let i = 1; i < CARDS.length; i++) if (CARDS[i].a < CARDS[i - 1].a) fail("card order");
if (SHOTS.length !== 24) fail("shots != 24");
if (SHOTS[0].a !== 0 || SHOTS[23].b !== TOTAL) fail("shot coverage");
for (let i = 1; i < SHOTS.length; i++) if (SHOTS[i].a !== SHOTS[i - 1].b) fail(`shot gap ${i}`);
const places = new Set(SHOTS.map((s) => s.place));
if (places.size < 4) fail("places < 4");
let samePlaceRun = 1, maxRun = 1;
for (let i = 1; i < SHOTS.length; i++) { samePlaceRun = SHOTS[i].place === SHOTS[i - 1].place ? samePlaceRun + 1 : 1; maxRun = Math.max(maxRun, samePlaceRun); }
if (maxRun > 3) fail(`same place run ${maxRun}`);
const scales = new Set(SHOTS.map((s) => s.scale.split(" ")[0]));
if (scales.size < 5) fail("scale variety low");
for (const s of SHOTS) {
  const d = Math.hypot(s.camB[0] - s.camA[0], s.camB[1] - s.camA[1], s.camB[2] - s.camA[2]);
  if (d < 0.55) fail(`camera move too small shot ${s.a}`);
}
console.log(problems === 0 ? `STRICT QA 0 problems, ALL PASS (24 shots, ${places.size} places, ${scales.size} scales, 140 cards)` : `${problems} problems`);
if (problems) process.exit(1);
