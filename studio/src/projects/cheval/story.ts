// "The Palace a Postman Built" — Ferdinand Cheval, Palais idéal (1879-1912 + today).
// One continuous storybook road (no hard cuts): village road stone-trip -> dream ghost
// palace -> pocket insert -> riverbank -> vegetable-garden first wall -> mail route /
// wheelbarrow / seasons -> neighbours -> lantern-lit giants -> Alice dawn -> carved
// inscription -> mayor refusal -> his own tomb -> monument visitors -> sunset reveal.
//
// Camera law (Ustad Ji + quiet-mill SKILL.md): ALWAYS moving, a new named move every
// 1.5-3.5 s, never the same move twice in a row, foreground parallax in ~1/3 of shots,
// bold angles (ground-level ECU, top-down insert, crane, orbit, over-shoulder), at
// least two inserts. 29 keys here vs 16 in backwards/story.ts; key spacing is
// 0.025-0.045 of the film (1.5-2.7 s at 60 s), and camAt() interpolates with
// smootherstep so the camera never sits still between keys either.
//
// CAPTION SAFE AREA: word captions sit centred at ~75.5 % of frame height and own
// roughly the bottom 25 % band (y 0.70-1.00 with platform UI). Every key below is
// composed so Cheval's FACE (and any readable prop: pocket stone, carved numbers)
// lands in the upper ~65 % of frame: look targets (ly) sit at or below chest height
// on close shots, which pushes the face up-frame, away from the captions. The only
// deliberate exceptions are the two inserts (stone ECU u=0, pocket u=0.14) where
// the face is out of frame by design and the SUBJECT is centred above the band.
import * as THREE from "three";
import { assertScene, checkCaptionClear } from "./framing";
export const FPS = 30;
// Initial value per COORDINATION.md; coordinator adjusts to the measured soundtrack.
export const TOTAL = 1784; // measured soundtrack 59.455s x 30 (voice agent)
export const DURATION = TOTAL / FPS;

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** piecewise-linear keyframe track over film fraction 0..1, smootherstep between keys */
export const track = (keys: [number, number][], u: number): number => {
  if (u <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (u <= keys[i][0]) {
      const [u0, v0] = keys[i - 1], [u1, v1] = keys[i];
      return lerp(v0, v1, glide((u - u0) / (u1 - u0)));
    }
  }
  return keys[keys.length - 1][1];
};

/**
 * World layout aligned to environment.ts SET_X (lane z=0, buildings z~-9, palace
 * centre x=26 z=-8.5, facade toward the lane). Cheval builds standing at the
 * palace front (x~20), not at its centre. Camera offsets are relative to
 * chevalX, so if the coordinator rescales the set, only chevalX keys move.
 */
export const LANDMARKS = {
  roadTrip: -52,     // hero stone on the lane (environment SET_X / dyn.heroStone)
  village: -47.5,    // pocket insert, village street
  riverbank: -9,     // stone field + bridge at -6
  homeGarden: 8.5,   // cottage (7) + vegetable garden — passed on the way to the site
  palaceFront: 20,   // where Cheval stands to build (palace centre 26, z = -8.5)
  palace: 26,        // Palais idéal centre, facade toward the lane (+z)
  inscription: 22.5, // carved-numbers wall, palace front
  mayorHall: 42,     // mairie steps (Cheval stands ~40, below them)
  tomb: 54.5,        // cemetery, his own tomb (Cheval stands ~52.5)
  monument: 20,      // today: visitors at the palace front
} as const;

/**
 * Cheval's x along the road. He faces +x and travels +x, except the mail-route
 * collecting run (u 0.37, back along the road with the wheelbarrow) and the final
 * return to the palace (monument / callback). Flat segments are real pauses:
 * stone-trip stare, pocket wonder, Alice grief (near-still), inscription hold,
 * refusal stand-off, old man at his tomb.
 */
export const chevalX = (u: number) => track([
  [0.000, -55.0],  // walking the village lane, mailbag on
  [0.018, -52.0],  // TRIP on the hero stone
  [0.062, -52.0],  // PAUSE: staring down at it (hook hold)
  [0.090, -51.2],  // dream beat: barely drifting, eyes up at the ghost palace
  [0.125, -50.6],
  [0.140, -47.5],  // village street: stone into the pocket
  [0.175, -47.3],  // PAUSE: hand in pocket, wonder
  [0.210, -11.0],  // next day: riverbank (fast flow travel, dissolve window)
  [0.255, -7.8],   // gathering, stone to stranger stone, toward the bridge
  [0.290, 19.5],   // palace site: first wall (passes cottage + garden en route)
  [0.330, 20.5],   // masonry, trowel work at the wall
  [0.370, 2.0],    // mail route: back along the lane, pockets/baskets/wheelbarrow
  [0.405, 12.0],   // hauling stones home, seasons turning
  [0.440, 20.0],   // palace rising, seasons orbit centre
  [0.460, 20.8],   // neighbours watching
  [0.540, 21.5],   // lantern light, cementing giants
  [0.605, 21.8],   // magazines -> swans / temples / animals
  [0.630, 20.2],   // ALICE: slows almost to a stop, steps back from the wall
  [0.670, 20.4],   // grief near-pause while the palace keeps rising behind him
  [0.710, 22.5],   // at the inscription wall, chisel in hand
  [0.745, 22.5],   // HOLD: carved numbers (camera pulls back, he does not move)
  [0.790, 40.0],   // mairie steps: asks to be buried in his palace
  [0.825, 39.6],   // refusal stand-off, barely moving
  [0.860, 52.5],   // cemetery: building his own tomb, old Cheval
  [0.895, 52.2],   // PAUSE at the finished tomb
  [0.920, 20.0],   // today: back at the palace front, visitors (dissolve window)
  [0.955, 19.0],   // drifting through the visitors toward the facade
  [1.000, 17.5],   // callback: small figure before the full palace, sunset
], u);

export type CamKey = { u: number; dx: number; dy: number; dz: number; lx: number; ly: number; lz: number; fov: number; roll: number };
// HERO-SIZE CAMERA (fix 2026-12-11, Ustad Ji: characters were tiny / camera far
// too distant). Camera offset from Cheval (dx, dy, dz; dz toward viewer) + look
// offset (lx, ly, lz; lz<0 aims past him at palace/mayor/inscription behind).
// Cheval's card is ~2.0 units tall, head ~0.55. At fov 35-41 the frame height
// at distance d is ~0.63-0.75*d, so:
//   close  d 3.5-4.5  -> body 60-85 % of frame height (upper-body, face big)
//   medium d 4.7-5.8  -> body 45-60 % (full body, face clearly readable)
//   med-wide d 6.1-7.4 -> body 33-43 % (palace/seasons context, still hero)
//   TRUE WIDE only twice: dream reveal u=0.070 and final sunset u=1.000
//   (d ~8.3 / ~9.8, body ~27-30 %, foreground-left and findable, never a dot).
// Because offsets are relative to chevalX(u), hero size is guaranteed by
// construction in every beat, including the fast travel runs. dz stays
// 2.4-5.6 (wides 7.0/7.5) and dx is side-offset for 3/4 views, so the lens
// rides the open lane (z>0) and foreground passes at the frame edges, never
// parked in the centre. Look ly 0.85-1.35 keeps the face (y~1.65) in the
// upper ~65 % of frame, clear of the caption band; only the stone/pocket/
// trowel/magazine inserts aim at hands/props by design. Interpolated with
// smootherstep: one continuous travelling move, no cuts, a new named move
// every key (1.5-2.7 s). roll |.| <= 0.05 rad, alternating sign.
export const CAMS: CamKey[] = [
  // --- hook: the stone (0.00) --- ROUND-2 QA: pulled back + look lowered so the
  // whole head (top y~0.15, head ~17%) and feet (y~0.73) sit in frame, face clear
  // of the caption band; low tracking still reads the trip, no ground ECU crop.
  { u: 0.000, dx: -2.0, dy: 1.30, dz: 4.0, lx: 0.1, ly: 0.92, lz: 0, fov: 38, roll: -0.04 }, // R3 LOW TRACKING hook: dy/ly raised, ground slab shrinks, hero y0.25-0.82, head whole
  { u: 0.035, dx: -2.1, dy: 1.45, dz: 4.2, lx: 0.0, ly: 1.02, lz: 0, fov: 38, roll: 0.04 },  // R3 orbit UP to stumbling face, hero y0.29-0.83, head 16% whole
  // --- dream palace ghost (0.07) --- ROUND-2 QA: was ~24% body (eyeballed ~15%);
  // closer + narrower fov = ~31% fg-left (heroX~0.36), look past him so the ghost
  // palace (scene agent: close behind him) owns the upper-right of frame.
  { u: 0.070, dx: -3.4, dy: 2.30, dz: 7.6, lx: 1.2, ly: 2.05, lz: -1.8, fov: 45, roll: 0 },  // R3 CRANE-UP ghost reveal: hero 26% (1.68 body), ghost x0.23-0.97 y0.14-0.61 skyline, BOULANGERIE x0.34-0.94 whole
  { u: 0.105, dx: -2.9, dy: 2.10, dz: 5.7, lx: 0.7, ly: 1.45, lz: -1.3, fov: 41, roll: -0.03 }, // R3 OVER-SHOULDER push: hero 37%, BOULANGERIE x0.13-0.94 y0.10-0.25 whole
  // --- stone in pocket (0.14) --- ROUND-2 QA: true MACRO insert, not a medium.
  // Lens 1.7 from the torso, aimed at pocket height (ly 0.60): hand/stone/pocket
  // land centre-upper (x~0.52, y~0.30), torso fills frame, head exits top by
  // design (insert exception), cobble gone. Push-in/out either side is continuous.
  { u: 0.140, dx: -0.7, dy: 1.30, dz: 2.9, lx: 0.25, ly: 0.92, lz: 0, fov: 38, roll: 0.04 }, // R3 pocket insert pulled back (dz1.65 blank slab): agent2 insert scale 0.60, panel ~56% frame, hand/stone/pocket + head whole
  { u: 0.175, dx: -2.9, dy: 1.70, dz: 4.9, lx: 0.2, ly: 1.14, lz: -0.6, fov: 39, roll: -0.02 }, // R4 wonder pull-back (key unchanged): 32 KM board x0.43-0.78 y0.16-0.31 h0.15 whole at f312, x0.46-0.86 y0.09-0.27 at f285; f249-265 board is cropped top/right by the pocket insert (not the sign beat) and whole from f274, safe from f284. The "E TOURNE" crop at f312 was TEXT overflow inside a whole board (env signTex), not this key — see SIGN_TEXT below
  // --- riverbank stones (0.21) --- ROUND-2 QA: closer + lower (dy 2.0->1.15) =
  // ~47% hero, horizon raised so the empty cobble slab shrinks; CHAMPS sign whole.
  { u: 0.210, dx: 0.9, dy: 2.60, dz: 5.4, lx: -0.7, ly: 1.15, lz: -0.8, fov: 44, roll: 0.03 }, // R3 HIGH ORBIT: dy1.15 grazing -> 2.6 so river surface reads (strip y0.49-0.60 left), CHAMPS x0.13-0.67 whole, clear of head
  { u: 0.250, dx: -3.0, dy: 1.90, dz: 5.5, lx: 0.6, ly: 1.0, lz: -0.4, fov: 41, roll: -0.04 },  // R4 DOLLY (key unchanged — no camera variant fixes the occlusion, 36-54% at f449 for dy1.2-3.2/dx-4.5..-1.5/dz4.2-6.8): old LA RIVIERE board x0.46-0.73 y0.25-0.34 h0.09 was whole in frame but 48% occluded by scene.tsx riverbank bridge+reeds (sign plane z-5.14 ~= bridge z-5.2, reeds z-2.4 in front). With the R4 sign geometry in SIGN_BOX (1.9x0.92 at y3.0): x0.43-0.75 y0.15-0.26 h0.105, occlusion <=2.5%, clear of head
  // --- masonry / first wall (0.29) ---
  { u: 0.290, dx: -2.8, dy: 1.35, dz: 4.2, lx: 0.6, ly: 0.95, lz: -0.8, fov: 39, roll: 0.02 }, // PUSH-IN medium on first wall, Cheval + wall both large
  { u: 0.325, dx: 1.6, dy: 1.15, dz: 3.0, lx: 0.2, ly: 1.05, lz: 0, fov: 34, roll: -0.03 },   // side ECU insert: trowel, wet cement, stone pressed home, face still in frame top
  // --- mail route, wheelbarrow, seasons (0.37) ---
  { u: 0.370, dx: -3.0, dy: 0.75, dz: 4.0, lx: 0.3, ly: 0.90, lz: 0, fov: 41, roll: 0.04 },   // LOW TRACKING beside wheelbarrow, road posts whipping past edges
  { u: 0.405, dx: 3.2, dy: 2.60, dz: 4.6, lx: 0.0, ly: 1.00, lz: -1.0, fov: 43, roll: 0 },     // CRANE + orbit start, med-wide: seasons turning, palace growing behind him
  { u: 0.435, dx: -3.8, dy: 3.20, dz: 5.0, lx: 0.3, ly: 1.00, lz: -1.0, fov: 44, roll: -0.02 }, // TIME-LAPSE ORBIT med-wide: palace taller, Cheval still ~36% of frame
  // --- garden walls, neighbours (0.46) ---
  { u: 0.460, dx: 2.4, dy: 1.60, dz: 4.2, lx: -1.5, ly: 1.10, lz: -2.4, fov: 38, roll: 0.03 }, // Cheval big fg-right, neighbours over the fence behind-left in same shot
  { u: 0.500, dx: -3.4, dy: 1.70, dz: 4.4, lx: 0.5, ly: 0.95, lz: -0.8, fov: 41, roll: -0.03 }, // LATERAL TRACK medium along fence: palings parallax at edges, towers behind
  // --- lantern giants (0.54) ---
  { u: 0.540, dx: -2.4, dy: 0.85, dz: 3.6, lx: 0.7, ly: 1.25, lz: -1.2, fov: 38, roll: 0.02 }, // LOW HERO night close: lantern glow fg edge, giants tower behind big Cheval
  { u: 0.575, dx: 3.0, dy: 2.20, dz: 4.2, lx: -0.4, ly: 1.05, lz: -1.0, fov: 40, roll: -0.04 }, // night ORBIT medium past swans + temple fronts
  { u: 0.605, dx: -1.5, dy: 2.90, dz: 2.8, lx: 0.3, ly: 0.85, lz: 0, fov: 35, roll: 0.03 },   // TOP-DOWN insert: magazine page -> carved animal, Cheval's torso/hands large
  // --- Alice loss, palace rising (0.63) ---
  { u: 0.630, dx: -2.5, dy: 1.55, dz: 3.7, lx: 0.5, ly: 1.10, lz: 0, fov: 36, roll: 0 },       // SLOW DOLLY close, dawn grief: face large, empty space beside him; roll 0 = stillness
  { u: 0.670, dx: 3.6, dy: 3.20, dz: 5.0, lx: -0.3, ly: 1.20, lz: -1.5, fov: 43, roll: -0.02 }, // CRANE UP med-wide: palace still rising behind, Cheval ~38%
  // --- inscription numbers (0.71) ---
  { u: 0.710, dx: -1.6, dy: 1.50, dz: 3.1, lx: 0.6, ly: 1.35, lz: -1.2, fov: 34, roll: 0.02 }, // ECU: Cheval big left, chisel + carved numbers behind-right above captions
  { u: 0.745, dx: -3.8, dy: 2.20, dz: 5.6, lx: 0.8, ly: 1.30, lz: -1.8, fov: 43, roll: -0.02 }, // PULL-BACK med-wide: numbers -> facade, Cheval still ~38% before his work
  // --- burial refused, mayor (0.79) ---
  { u: 0.790, dx: -2.2, dy: 1.50, dz: 4.4, lx: 1.4, ly: 1.20, lz: -2.2, fov: 39, roll: -0.05 }, // TWO-SHOT dutch: Cheval big fg-left below, mayor on hall steps behind-right
  { u: 0.825, dx: -2.0, dy: 1.55, dz: 3.3, lx: 0.0, ly: 1.18, lz: 0, fov: 35, roll: 0.03 },   // PUSH-IN reaction CLOSE: refusal lands, face upper third
  // --- tomb, old Cheval (0.86) ---
  { u: 0.860, dx: -3.6, dy: 3.00, dz: 5.2, lx: 0.8, ly: 1.00, lz: -1.5, fov: 43, roll: 0 },     // CRANE med-wide over cemetery: old Cheval + miniature palace-tomb large
  { u: 0.895, dx: 2.8, dy: 0.90, dz: 4.0, lx: -0.4, ly: 1.00, lz: -0.8, fov: 40, roll: -0.03 }, // LOW ORBIT medium around tomb, gravestones parallax at edges, dusk
  // --- monument today, visitors (0.92) ---
  { u: 0.920, dx: -3.4, dy: 2.40, dz: 5.4, lx: 1.0, ly: 1.30, lz: -2.0, fov: 43, roll: 0.02 }, // med-wide: Cheval + visitors large fg, protected palace behind
  { u: 0.955, dx: -2.6, dy: 1.80, dz: 4.0, lx: 1.2, ly: 1.60, lz: -2.0, fov: 40, roll: -0.02 }, // OVER-SHOULDER medium: visitors/Cheval big, gaze tilts up the facade
  // --- callback final wide sunset (0.97-1.00) ---
  { u: 1.000, dx: -5.0, dy: 3.60, dz: 7.5, lx: 3.0, ly: 1.80, lz: -3.0, fov: 45, roll: 0 },     // FINAL SUNSET CRANE, TRUE WIDE 2/2: whole palace, Cheval ~27% fg-left, long shadows
];

export const camAt = (u: number) => {
  let i = 1;
  while (i < CAMS.length - 1 && u > CAMS[i].u) i++;
  const a = CAMS[i - 1], b = CAMS[i];
  const k = glide((u - a.u) / (b.u - a.u));
  return {
    dx: lerp(a.dx, b.dx, k), dy: lerp(a.dy, b.dy, k), dz: lerp(a.dz, b.dz, k),
    lx: lerp(a.lx, b.lx, k), ly: lerp(a.ly, b.ly, k), lz: lerp(a.lz, b.lz, k),
    fov: lerp(a.fov, b.fov, k), roll: lerp(a.roll, b.roll, k),
  };
};

/**
 * ROUND-4 framing gate. R3 gate checked sign BOARD proxies only at CAMS keys,
 * so it passed while the R3 sheet showed two unreadable signs:
 *  - 32 KM f312: board whole (x42.8-77.6% y16.1-30.9%) but text read
 *    "E TOURNE" — environment.ts signTex() fits fitText() on the JOINED
 *    string's greedy wrap (["32 KM DE","TOURNEE"] at ~91px on the 512px
 *    canvas), then draws the ORIGINAL lines at that size; "DE TOURNEE"
 *    (~596px) overflows the canvas and both ends crop. No camera key can
 *    fix text that is missing from the texture.
 *  - LA RIVIERE f449 (u=0.2517, AFTER the u=0.25 key): board whole
 *    (x46.1-73.1% y25.3-34.3%) but 48% occluded — scene.tsx riverbank
 *    bridge silhouette (world x-4.9 z-5.2, segments to y2.27) sits in the
 *    sign plane (z-5.14) and its reeds/cattails (z~-2.4) stand in front.
 *    Env bridge (x-6 z-11.2) occludes 0%. Camera variants at f449
 *    (dy1.2-3.2, dx-4.5..-1.5, dz4.2-6.8, lx-0.2..1.4) all stay 36-54%
 *    occluded, so this is sign geometry, not a camera key.
 * R4 gate therefore adds, on top of every R3 key check (unchanged, incl.
 * BOULANGERIE/CHAMPS):
 *  - interpolated sign-beat stops at real evidence frames (KM f300/f312,
 *    RIVIERE f430/f449/f465) with hero/head/caption + readable checks;
 *  - a raycast occlusion assert (<=5% of the sign face) against a proxy
 *    copy of scene.tsx buildRiverbank bridge+reeds;
 *  - a signTex text-fit simulation asserting every drawn line fits the
 *    512px canvas at the size fitText() would pick;
 *  - LA RIVIERE minHeight exception 0.08 removed: the R4 board is
 *    h>=10.3% at every beat stop, so the default 10% readable rule applies.
 * PENDING coordinator edits in environment.ts (gate encodes the REQUIRED
 * geometry/text below; the render still crops until these land, and
 * SIGN_BOX/SIGN_TEXT must be re-synced if the coordinator chooses other
 * values):
 *  1. sign(root, ["32 KM", "DE TOURNEE"], 1.5, 0.95, -45.0, 2.62, -3.4, ...)
 *     -> lines ["32 KM DE", "TOURNEE"] (board/post unchanged; drawn lines
 *     then equal fitText's wrap, ~420/449px on the 512px canvas, whole).
 *  2. signPost(root, ["LA RIVIERE"], 1.65, 0.8, -3.6, -5.2, "#1f4a5e", "#d8f2f7")
 *     -> cyl(root, 0.07, 0.09, 3.3, "#5d4028", -3.6, 0, -5.2, 8);
 *        sign(root, ["LA RIVIERE"], 1.9, 0.92, -3.6, 3.0, -5.14, "#1f4a5e", "#d8f2f7");
 *     (board above bridge balls/reeds: occlusion <=2.5% f430-465, was 48%).
 * Stops after u=0.25 are not gated here yet (other beats' owners extend
 * STOP_READS); extending is one entry per stop.
 */
const proxy = (x: number, y: number, z: number, w: number, h: number, d = 0.1) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
  m.position.set(x, y, z);
  return m;
};
// sign boards: [cx, cy, cz, w, h] from environment.ts (fitText boards);
// RIVIERE is the R4 required geometry above, pending the env edit.
const SIGN_BOX = {
  BOULANGERIE: [-47, 3.95, -6.58, 3.4, 1.3],
  KM32: [-45.0, 2.62, -3.4, 1.5, 0.95],
  CHAMPS: [-13.2, 3.0, -4.4, 2.0, 1.05],
  RIVIERE: [-3.6, 3.0, -5.14, 1.9, 0.92],
} as const;
type SignRead = { name: string; box: readonly number[]; occlude?: boolean };
const STOP_READS: Record<number, SignRead[]> = {
  0.07: [{ name: "BOULANGERIE sign", box: SIGN_BOX.BOULANGERIE }],
  0.105: [{ name: "BOULANGERIE sign", box: SIGN_BOX.BOULANGERIE }],
  0.175: [{ name: "32 KM sign", box: SIGN_BOX.KM32 }],
  0.21: [{ name: "CHAMPS DE LAVANDE sign", box: SIGN_BOX.CHAMPS }],
  0.25: [{ name: "LA RIVIERE sign", box: SIGN_BOX.RIVIERE, occlude: true }],
};
// Interpolated poses at the frames the R3 sheet actually showed (u=frame/TOTAL,
// camAt pose, not the nearest key): KM pull-back mid + beat, RIVIERE entry,
// the f449 evidence frame, and late beat before the sign exits left (f469).
const SIGN_BEAT_STOPS: { frame: number; read: SignRead }[] = [
  { frame: 300, read: { name: "32 KM sign", box: SIGN_BOX.KM32 } },
  { frame: 312, read: { name: "32 KM sign", box: SIGN_BOX.KM32 } },
  { frame: 430, read: { name: "LA RIVIERE sign", box: SIGN_BOX.RIVIERE, occlude: true } },
  { frame: 449, read: { name: "LA RIVIERE sign", box: SIGN_BOX.RIVIERE, occlude: true } },
  { frame: 465, read: { name: "LA RIVIERE sign", box: SIGN_BOX.RIVIERE, occlude: true } },
];

/** Drawn sign lines (R4 required text; see pending env edit 1 above). */
const SIGN_TEXT: Record<string, string[]> = {
  KM32: ["32 KM DE", "TOURNÉE"],
  RIVIERE: ["LA RIVIÈRE"],
};
// Serif-bold glyph advance widths (em fractions, Liberation Serif Bold as a
// Georgia stand-in; the assert keeps a 40px canvas margin, far wider than
// the Georgia/Liberation metric gap for these caps lines).
const GLYPH_EM: Record<string, number> = {
  " ": 0.25, "2": 0.5, "3": 0.5, A: 0.722, D: 0.722, E: 0.667, I: 0.389,
  K: 0.778, L: 0.667, M: 0.944, N: 0.722, O: 0.778, R: 0.722, T: 0.667,
  U: 0.722, V: 0.722, "È": 0.667, "É": 0.667,
};
const textWidthPx = (s: string, px: number) =>
  [...s].reduce((sum, ch) => sum + (GLYPH_EM[ch] ?? 0.72), 0) * px;
/**
 * Replays environment.ts signTex()+framing.ts fitText(): fitText sizes the
 * JOINED string's greedy wrap to 82% x 70% of the 512px canvas, signTex
 * then draws the ORIGINAL lines centred at that size. Assert every drawn
 * line fits inside the canvas inner border — the exact check whose absence
 * let "DE TOURNEE" crop to "E TOURNE" inside a whole board.
 */
const assertSignText = () => {
  for (const [key, lines] of Object.entries(SIGN_TEXT)) {
    const box = SIGN_BOX[key as keyof typeof SIGN_BOX];
    const canvasW = 512;
    const canvasH = Math.max(96, Math.round((512 * box[4]) / box[3]));
    const maxW = canvasW * 0.82, maxH = canvasH * 0.7;
    let fittedPx = 0;
    for (let px = 130; px >= 6 && !fittedPx; px--) {
      const wrapped: string[] = [];
      let cur = "";
      for (const word of lines.join(" ").split(/\s+/).filter(Boolean)) {
        const next = cur ? `${cur} ${word}` : word;
        if (textWidthPx(next, px) <= maxW) { cur = next; continue; }
        if (!cur) { cur = word; wrapped.push("\0overflow"); continue; }
        wrapped.push(cur);
        cur = word;
      }
      if (cur) wrapped.push(cur);
      if (wrapped.length <= lines.length && wrapped.length * px * 1.15 <= maxH) fittedPx = px;
    }
    if (!fittedPx) throw new Error(`Sign ${key} text ${JSON.stringify(lines)}: fitText finds no size on a ${canvasW}x${canvasH} canvas`);
    for (const line of lines) {
      const w = textWidthPx(line, fittedPx);
      if (w > canvasW - 40) {
        throw new Error(
          `Sign ${key} line "${line}" is ${w.toFixed(0)}px wide at fitText's ${fittedPx}px on a ${canvasW}px canvas ` +
          `(inner border ${canvasW - 40}px): text crops inside the board. Re-break the lines so the drawn lines ` +
          `match fitText's wrap of the joined string, or widen the board.`);
      }
    }
  }
};

/** Proxy copy of scene.tsx buildRiverbank occluders (bridge silhouette + reeds). */
const seeded01 = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
let occluderCache: THREE.Group | null = null;
const riverbankOccluders = () => {
  if (occluderCache) return occluderCache;
  const g = new THREE.Group();
  g.position.set(-9.5, 0, 0); // scene.tsx riverbank group
  const solid = (p: THREE.Object3D, geo: THREE.BufferGeometry, x: number, y: number, z: number, name: string) => {
    const m = new THREE.Mesh(geo);
    m.position.set(x, y, z);
    m.name = name;
    p.add(m);
    return m;
  };
  const bridge = new THREE.Group();
  bridge.position.set(4.6, 0, -5.2);
  bridge.rotation.y = -0.35;
  g.add(bridge);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * Math.PI * 0.85;
    const seg = solid(bridge, new THREE.BoxGeometry(0.95, 0.34, 1.1),
      Math.sin(a) * 3.1, 0.55 + Math.cos(a) * 1.55, 0, "riverbankBridgeSeg");
    seg.rotation.z = -a * 0.8;
    solid(bridge, new THREE.SphereGeometry(0.14, 8, 8),
      Math.sin(a) * 3.1, 1.05 + Math.cos(a) * 1.55, 0.5, "riverbankBridgeBall");
  }
  for (const sx of [-2.9, 2.9])
    solid(bridge, new THREE.BoxGeometry(0.7, 1.6, 1.2), sx, 0.4, 0, "riverbankBridgePier");
  for (let i = 0; i < 26; i++) {
    const x = -7.8 + seeded01(i + 90) * 15.6;
    if (Math.abs(x + 1.5) < 1.1) continue;
    const z = -2.15 - seeded01(i + 15) * 0.5;
    solid(g, new THREE.ConeGeometry(0.09, 1.0 + seeded01(i + 5) * 0.8, 6), x, 0.65, z, "reed");
    solid(g, new THREE.CylinderGeometry(0.055, 0.07, 0.34, 6), x, 1.25 + seeded01(i + 5) * 0.8, z, "cattail");
  }
  g.updateMatrixWorld(true);
  occluderCache = g;
  return g;
};
/** A readable sign must also be VISIBLE: raycast a grid over its face. */
const assertSignUnoccluded = (cam: THREE.PerspectiveCamera, read: SignRead, label: string) => {
  const [cx, cy, cz, w, h] = read.box;
  const rc = new THREE.Raycaster();
  const hits = new Map<string, number>();
  let occluded = 0, total = 0;
  for (let i = 0; i <= 24; i++) for (let j = 0; j <= 12; j++) {
    const p = new THREE.Vector3(cx - w / 2 + (w * i) / 24, cy - h / 2 + (h * j) / 12, cz + 0.05);
    rc.set(cam.position, p.clone().sub(cam.position).normalize());
    rc.far = cam.position.distanceTo(p) - 0.03;
    const hit = rc.intersectObjects(riverbankOccluders().children, true);
    total++;
    if (hit.length) { occluded++; hits.set(hit[0].object.name, (hits.get(hit[0].object.name) ?? 0) + 1); }
  }
  const pct = occluded / total;
  if (pct > 0.05) {
    const by = [...hits.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${v}`).join(" ");
    throw new Error(
      `Shot ${label}: ${read.name} is ${(pct * 100).toFixed(1)}% occluded (${occluded}/${total} face rays, ${by}), ` +
      `max 5%. Move/raise the sign clear of the riverbank bridge+reeds; camera keys cannot fix a sign in the bridge plane.`);
  }
};

type CamPose = { dx: number; dy: number; dz: number; lx: number; ly: number; lz: number; fov: number; roll: number };
const checkStop = (u: number, pose: CamPose, reads: SignRead[], insert: boolean, label: string) => {
  const px = chevalX(u);
  const cam = new THREE.PerspectiveCamera(pose.fov, 9 / 16, 0.1, 200);
  cam.position.set(px + pose.dx, pose.dy, pose.dz);
  cam.lookAt(px + pose.lx, pose.ly, pose.lz);
  cam.rotation.z += pose.roll;
  cam.updateMatrixWorld(true);
  const hero = proxy(px, 0.84, 0, 0.5, 1.68, 0.3);
  const head = proxy(px, 1.44, 0, 0.46, 0.48, 0.3);
  assertScene(label, {
    camera: cam,
    items: [
      ...(insert ? [] : [{ name: "hero", obj: hero, role: "must-fit" as const }]),
      { name: "heroHead", obj: head, role: "head" as const },
    ],
    read: [
      ...reads.map((r) => ({ name: r.name, obj: proxy(r.box[0], r.box[1], r.box[2], r.box[3], r.box[4]) })),
      ...(insert
        ? [{ name: "pocket+stone", obj: proxy(px + 0.13, 0.85, 0.55, 0.55, 0.47, 0.15), minHeight: 0.12 }]
        : []),
    ],
  });
  const caption = checkCaptionClear(cam, [{ name: "heroFace", obj: head }]);
  if (caption.length) throw new Error(`Shot ${label} fails the stage check:\n  - ${caption.join("\n  - ")}`);
  for (const r of reads) if (r.occlude) assertSignUnoccluded(cam, r, label);
  return cam;
};
export const assertCameraStops = () => {
  assertSignText();
  for (const key of CAMS.filter((c) => c.u <= 0.25)) {
    const cam = checkStop(key.u, key, STOP_READS[key.u] ?? [], key.u === 0.14, `cheval u=${key.u}`);
    if (key.u === 0.07) {
      const px = chevalX(key.u);
      assertScene("cheval u=0.07 ghost palace", {
        camera: cam,
        items: [{ name: "ghostPalace", obj: proxy(px + 4.0, 6.2, -7.0, 5.6, 3.4, 0.8), role: "must-fit" }],
        safe: { left: 0.0, right: 0.0, top: -0.03, bottom: 0.3 }, // agent2 ghost at px+7.6 z=-12.2 skyline: whole width in frame, spire tip may touch top
      });
    }
  }
  for (const stop of SIGN_BEAT_STOPS) {
    const u = stop.frame / TOTAL;
    checkStop(u, camAt(u), [stop.read], false, `cheval f${stop.frame} u=${u.toFixed(4)}`);
  }
};
assertCameraStops();

/**
 * Sky / mood by fraction: 1879 dawn -> dream violet -> morning -> riverbank teal-day
 * -> golden garden -> LANTERN NIGHT (deep indigo, u 0.54-0.60: coordinator must drop
 * sun/hemi intensity there, lantern is the key light) -> Alice dawn grief (pale
 * rose-grey) -> clear day -> overcast refusal -> tomb dusk mauve -> monument daylight
 * -> sunset finale. Interpolate in scene.tsx exactly like backwards (lerp colours).
 */
export const SKY: [number, string][] = [
  [0.00, "#f2c99b"], // dawn 1879, village road
  [0.07, "#d9a7c7"], // dream: violet-pink ghost light
  [0.14, "#bfe0f2"], // morning, pocket
  [0.21, "#a8d8e8"], // riverbank teal-day
  [0.29, "#bfe3f0"], // garden day
  [0.37, "#a8d4f0"], // mail-route blue, seasons
  [0.46, "#f2d8ae"], // golden garden, neighbours
  [0.54, "#2b3358"], // LANTERN NIGHT indigo
  [0.60, "#3a4066"], // night lifting, magazines
  [0.63, "#e8b8b0"], // Alice dawn grief, pale rose
  [0.67, "#d9c8c0"], // grief grey-rose, palace rising
  [0.71, "#cfe3f2"], // clear day, inscription
  [0.79, "#b8c4cc"], // overcast, mayor refusal
  [0.86, "#c9a0a8"], // tomb dusk mauve
  [0.92, "#bfe0f2"], // monument daylight, today
  [0.97, "#f7c489"], // sunset approaching
  [1.00, "#f49a6b"], // sunset finale
];
