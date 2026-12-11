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

export type CamKey = { u: number; dx: number; dy: number; dz: number; lx: number; ly: number; fov: number; roll: number };
// Camera offset from Cheval (dx, dy, dz; dz toward viewer) + look offset (lx, ly).
// Interpolated with smootherstep: one continuous travelling move, no cuts.
// dz >= 3.1 everywhere except inserts, so the head stays <= ~30 % of frame height
// (framing.ts MAX_HEAD_HEIGHT); close keys use fov 33-38 (long-lens compression,
// shallow-depth feel), wides fov 43-46. roll is radians, |roll| <= 0.06 (~3.5 deg
// dutch, inside the skill's 4-5 deg limit), alternating sign so it never reads static.
export const CAMS: CamKey[] = [
  // --- hook: the stone (0.00) ---
  { u: 0.000, dx: -1.6, dy: 0.32, dz: 3.1, lx: 0.2, ly: 0.18, fov: 36, roll: -0.05 }, // GROUND-LEVEL ECU insert: strange stone huge in fg, boot + mailbag swing in above it; face out of frame on purpose
  { u: 0.035, dx: -2.8, dy: 1.50, dz: 4.8, lx: 0.0, ly: 1.30, fov: 38, roll: 0.06 },  // whip-orbit UP from the stone to his stumbling face (reaction lands on "tripped")
  // --- dream palace ghost (0.07) ---
  { u: 0.070, dx: -6.0, dy: 5.20, dz: 10.5, lx: 3.0, ly: 2.20, fov: 44, roll: 0 },     // CRANE-UP reveal: tiny Cheval, translucent ghost palace towering ahead-right
  { u: 0.105, dx: -2.2, dy: 1.90, dz: 2.9, lx: 4.0, ly: 1.90, fov: 36, roll: -0.03 },  // OVER-SHOULDER push: his silhouette edge-left, ghost spires fill the frame he is staring at
  // --- stone in pocket (0.14) ---
  { u: 0.140, dx: -1.4, dy: 2.60, dz: 3.0, lx: 0.1, ly: 0.85, fov: 34, roll: 0.04 },   // TOP-DOWN insert: hand sliding the stone into the coat pocket, mailbag letters at frame edge
  { u: 0.175, dx: -2.4, dy: 1.65, dz: 4.2, lx: 0.0, ly: 1.40, fov: 35, roll: -0.02 },  // rack/push from pocket up to the wonder face, held in upper third
  // --- riverbank stones (0.21) ---
  { u: 0.210, dx: 5.5, dy: 2.20, dz: 8.5, lx: -0.5, ly: 0.90, fov: 43, roll: 0.03 },    // ORBIT wide: river behind, sculpted stones scattered to the horizon
  { u: 0.250, dx: -3.2, dy: 0.55, dz: 5.0, lx: 0.8, ly: 0.55, fov: 40, roll: -0.04 },   // LOW DOLLY through the stones: foreground rocks slide past the lens (parallax), Cheval gathering mid-frame
  // --- masonry / first wall (0.29) ---
  { u: 0.290, dx: -3.6, dy: 1.40, dz: 6.2, lx: 1.2, ly: 1.00, fov: 39, roll: 0.02 },    // PUSH-IN on the first wall going up in the vegetable garden, cabbages in fg
  { u: 0.325, dx: 1.8, dy: 1.15, dz: 3.4, lx: 0.4, ly: 0.95, fov: 34, roll: -0.03 },    // side ECU insert: trowel, wet cement, stone pressed home (hands above caption band)
  // --- mail route, wheelbarrow, seasons (0.37) ---
  { u: 0.370, dx: -4.8, dy: 0.70, dz: 7.0, lx: 0.5, ly: 0.80, fov: 42, roll: 0.04 },    // LOW TRACKING beside the wheelbarrow, wheel + stones big in fg, road posts whipping past
  { u: 0.405, dx: 6.5, dy: 4.60, dz: 10.0, lx: 0.0, ly: 1.60, fov: 44, roll: 0 },       // CRANE + orbit start: seasons begin turning around the growing palace
  { u: 0.435, dx: -7.0, dy: 6.50, dz: 9.0, lx: 0.5, ly: 1.20, fov: 45, roll: -0.02 },   // TIME-LAPSE ORBIT, high three-quarter: palace visibly taller, snow/leaves cycling
  // --- garden walls, neighbours (0.46) ---
  { u: 0.460, dx: 4.2, dy: 1.60, dz: 6.8, lx: -1.2, ly: 1.35, fov: 38, roll: 0.03 },    // RACK to neighbours over the fence (fg heads soft), Cheval + wall sharp behind
  { u: 0.500, dx: -5.5, dy: 1.80, dz: 8.8, lx: 1.0, ly: 1.50, fov: 42, roll: -0.03 },   // LATERAL TRACK along the fence: palings parallax past, walls + towers rising behind
  // --- lantern giants (0.54) ---
  { u: 0.540, dx: -3.0, dy: 1.20, dz: 5.4, lx: 1.8, ly: 2.00, fov: 37, roll: 0.02 },    // LOW HERO night: lantern glow fg-left, cement giants tower over tiny Cheval
  { u: 0.575, dx: 4.6, dy: 2.60, dz: 7.4, lx: -0.8, ly: 1.70, fov: 41, roll: -0.04 },   // night ORBIT past swans + temple fronts, lantern light raking the stonework
  { u: 0.605, dx: -2.0, dy: 3.00, dz: 4.6, lx: 0.6, ly: 0.90, fov: 36, roll: 0.03 },    // TOP-DOWN insert: delivered magazine page -> the carved animal copied from it
  // --- Alice loss, palace rising (0.63) ---
  { u: 0.630, dx: -3.4, dy: 1.55, dz: 5.6, lx: 0.9, ly: 1.35, fov: 36, roll: 0 },       // SLOW DOLLY, dawn grief: Cheval composed left, deliberate empty space beside him; roll 0 = stillness
  { u: 0.670, dx: 5.8, dy: 4.80, dz: 9.5, lx: -0.5, ly: 2.00, fov: 43, roll: -0.02 },   // CRANE UP away from grief: palace still rising, towers against pale dawn
  // --- inscription numbers (0.71) ---
  { u: 0.710, dx: -1.8, dy: 1.50, dz: 3.3, lx: 0.7, ly: 1.45, fov: 33, roll: 0.02 },    // ECU insert: chisel finishing "93,000" — carved numbers readable, centred ABOVE captions
  { u: 0.745, dx: -6.2, dy: 2.80, dz: 10.0, lx: 1.0, ly: 1.80, fov: 43, roll: -0.02 },  // PULL-BACK reveal: numbers -> whole facade, Cheval small before 33 years of work
  // --- burial refused, mayor (0.79) ---
  { u: 0.790, dx: 3.8, dy: 1.70, dz: 6.4, lx: -0.6, ly: 1.35, fov: 38, roll: -0.05 },   // TWO-SHOT dutch angle: mayor high on the hall steps, Cheval below looking up
  { u: 0.825, dx: -2.6, dy: 1.60, dz: 4.4, lx: 0.0, ly: 1.45, fov: 35, roll: 0.03 },    // PUSH-IN reaction: refusal lands, face upper third, hall door closing behind
  // --- tomb, old Cheval (0.86) ---
  { u: 0.860, dx: -6.8, dy: 5.40, dz: 10.5, lx: 1.5, ly: 1.40, fov: 44, roll: 0 },       // CRANE over the cemetery: old Cheval + his miniature palace-tomb among plain graves
  { u: 0.895, dx: 4.8, dy: 0.90, dz: 7.6, lx: -0.5, ly: 1.10, fov: 41, roll: -0.03 },   // LOW ORBIT around the tomb, gravestones parallaxing in fg, dusk light
  // --- monument today, visitors (0.92) ---
  { u: 0.920, dx: 7.5, dy: 3.40, dz: 12.0, lx: -1.5, ly: 1.90, fov: 45, roll: 0.02 },   // PULL-BACK: visitor silhouettes fg, protected palace revealed in full daylight
  { u: 0.955, dx: -4.4, dy: 1.90, dz: 7.2, lx: 1.8, ly: 2.00, fov: 40, roll: -0.02 },   // OVER-SHOULDER of visitors looking UP the facade (camera tilts with their gaze)
  // --- callback final wide sunset (0.97-1.00) ---
  { u: 1.000, dx: -9.0, dy: 7.00, dz: 15.0, lx: 4.5, ly: 2.40, fov: 46, roll: 0 },       // FINAL SUNSET CRANE REVEAL: whole Palais idéal, tiny postman, long shadows; held payoff
];

export const camAt = (u: number) => {
  let i = 1;
  while (i < CAMS.length - 1 && u > CAMS[i].u) i++;
  const a = CAMS[i - 1], b = CAMS[i];
  const k = glide((u - a.u) / (b.u - a.u));
  return {
    dx: lerp(a.dx, b.dx, k), dy: lerp(a.dy, b.dy, k), dz: lerp(a.dz, b.dz, k),
    lx: lerp(a.lx, b.lx, k), ly: lerp(a.ly, b.ly, k),
    fov: lerp(a.fov, b.fov, k), roll: lerp(a.roll, b.roll, k),
  };
};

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
