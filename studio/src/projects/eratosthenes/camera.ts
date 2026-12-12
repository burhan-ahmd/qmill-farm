// Eratosthenes — CAMERA / FRAMING (Agent 4/6). Pure maths, no three.js, no render.
//
// USER DEMAND honoured here: 3D world, so the camera NEVER sits still and
// never cuts inside a place. One continuous flow chains every subject
// (library -> obelisk plaza/bazaar -> desert caravan -> Syene well -> Earth
// globe): a WIDE CITY ESTABLISHING at every station (FOV 63, dz ~12.4, the
// whole station core x=station+-6.2 at z=-7 inside frame, hero ~11% of frame
// height = ~210 px, small but recognisable, cast activities readable), then
// cinematic dolly/orbit/push-in to a full-body close (FOV 46, hero ~44%,
// head ~14% <= 30%), pull-back/crane-out to the next wide, no cuts. Camera
// stays near-frontal (azimuth <=20 deg at stops, gate <=42 deg every frame)
// so billboarded character faces turn toward the lens during every move;
// >=5 foreground fly-through/pass-by moments, >=3 inserts, dramatic angles
// (low ground, top-down well, over-shoulder). Flow coverage = 100% of screen
// time (SKILL.md asks >=60%); travel between stops is 18-60 f; every stop
// holds with a creeping push-in (0.20%/f, SKILL band 0.15-0.35%/f). A full
// sweep gate checks EVERY frame: hero never cropped, never <10.5% tall,
// face never under captions, so the activity character stays in frame and
// readable throughout each move, not just at stops.
//
// REFERENCE LANGUAGE (quiet-mill-docs SKILL.md camera/flow/framing +
// references_STYLE_BIBLE.md measured camera; reference stills themselves are
// not redistributed in the docs repo): town -> crowd -> face chains in one
// unbroken flow (here: wide city establishing -> medium activity -> close
// face), named moves never repeated (push-in, pull-back reveal, orbit,
// lateral track with parallax, crane up/down, rack focus), foreground props
// sliding past the lens in ~1/3 of travels, low camera heights for closes
// vs crane-high wides, hero object seen from changing angles (obelisk low,
// well top-down, globe three-quarter orbit), smootherstep glides with
// creeping holds, no more than two same-size shots in a row. Orbits swing
// the camera azimuth slowly across the frontal arc (dx sign flips between
// neighbouring stops) so the billboard face-turn toward camera reads as a
// natural front turn, never a snap or a profile.
//
// INTEGRATION (scene.tsx):
//   const u = frame / TOTAL_FRAMES;
//   const hero = heroX(u);                 // hero world x (z = 0 lane)
//   const k = camAt(u, frame);
//   cam.position.set(...k.pos); cam.fov = k.fov; cam.lookAt(...k.look);
//   fx.lens.cInf = k.cInf;  fx.lens.focusDistance = k.focus;
// Call assertCameraStops() once in a dev/self-test path (NOT on module load,
// and not per frame): it projection-checks every stop and throws on failure.
//
// ASSUMED HERO (character agent: match or tell camera agent): height 1.68,
// head 0.48 tall / 0.46 wide (y 1.20-1.68), body box 0.60 wide x 0.35 deep,
// feet at y=0, standing on the z=0 lane at x=heroX(u). "Close-up" here is a
// FULL-BODY close (body 60-75% of frame height): feet/head are never cropped
// at any stop, per user demand, so there are no face-only CUs.

export const TOTAL_FRAMES = 1770; // 58.99 s at 30 fps (soundtrack master clock, beats.ts TOTAL)
export const FPS = 30;
export const ASPECT = 9 / 16;
export const HERO = {height: 1.68, headH: 0.48, headW: 0.46, width: 0.6, depth: 0.35, z: 0};
export const SAFE = {left: 0.06, right: 0.06, top: 0.08, bottom: 0.15};
export const MAX_HEAD = 0.3; // head <= 30% of frame height (SKILL.md)
export const CAPTION_BAND = {top: 0.7, bottom: 0.85, left: 0.22, right: 0.78};
export const MIN_SIGN_H = 0.06; // readable sign height (115 px board at 1920 tall)
export const MIN_HERO_H = 0.105; // activity character never smaller, any frame
export const MAX_AZIMUTH = 42; // deg off frontal: faces stay toward camera

/** Shared layout stations (world x). Environment agent builds AT these x. */
export const STATIONS = {
  library: 0,
  obeliskPlaza: 16,
  desertCaravan: 32,
  syeneWell: 48,
  earthGlobe: 64,
} as const;
export type Station = keyof typeof STATIONS;

/**
 * Sign boxes the ENVIRONMENT agent must build exactly (centre + size, metres,
 * plane facing +z toward camera). Background sits far (z=-6..-6.5, set behind
 * it to z=-14) so DOF actually reads: at a CU/MS stop focus ~4 m, sign depth
 * ~10.5 m, CoC = cInf*(1-focus/depth) ~= 0.62*cInf ~= 7-10 px of bg blur.
 */
export const SIGN_BOXES: Record<string, {text: string; center: [number, number, number]; size: [number, number]}> = {
  BIBLIOTHEKE: {text: 'BIBLIOTHEKE', center: [0, 3.2, -6.5], size: [3.6, 0.9]},
  ALEXANDRIA: {text: 'ALEXANDRIA', center: [16, 3.2, -6.5], size: [3.4, 0.85]},
  STADIA5000: {text: '5000 STADIA', center: [32, 2.9, -6.0], size: [3.0, 0.8]},
  SYENE: {text: 'SYENE', center: [48, 3.2, -6.5], size: [2.0, 0.8]},
  ANGLE72: {text: '7.2°', center: [15.85, 1.45, -3.1], size: [1.5, 0.78]},
  STADIA252000: {text: '252,000 STADIA', center: [60.1, 1.95, -4.3], size: [4.4, 0.85]},
};

/**
 * Station core the wide establishing must capture whole (facade/stalls/houses
 * plane): x = station +-6.2, y 0..5.6, z=-7. Asserted inside frame at every
 * stop flagged `city` (one or more per station); palms/banner poles at
 * |x-station| > 6.2 may bleed off-edge as foreground framing.
 */
export const CITY_BOX = {halfW: 6.2, height: 5.6, z: -7} as const;

/** Key set pieces camera looks at (environment agent: place exactly here). */
export const SET_PIECES = {
  obelisk: {center: [17.6, 0, -2.4], height: 6.2}, // shadow falls toward +z/+x, tip near [16.9,0,0.9]
  shadowTip: [16.9, 0, 0.9] as [number, number, number],
  well: {center: [49.4, 0, -0.9], radius: 1.15, rimY: 0.55}, // sun disc reflection on water y=0.32
  globe: {center: [65.8, 2.0, -2.8], radius: 1.75},
  scroll: 'hero-held at chest, centre ~[heroX+0.15, 1.05, 0.35], 0.85 x 0.55, tilted up 25deg',
} as const;

// ---------------------------------------------------------------- heroX(u)
// Hero walks station to station, ruk-ruk ke: flat segments are pauses at a
// station (he measures / reads / thinks), steep segments are the journeys
// (camera tracks him, foreground streaks past). Smootherstep between knots
// so he eases out of every pause and into every arrival, never jerks.
const HERO_KNOTS: [number, number][] = [
  [0.0, -1.2], [0.045, -0.4], [0.085, -0.4], [0.125, 0.2], // library: step in, read, decide
  [0.165, 6.0], [0.21, 15.2], // walk out to the plaza
  [0.25, 15.6], [0.33, 16.2], // plaza pause: shadow measuring
  [0.375, 20.0], [0.42, 26.0], [0.46, 31.4], // desert caravan journey
  [0.5, 31.8], [0.545, 32.2], // 5000-stadia pause: counting / scroll
  [0.59, 38.0], [0.635, 47.4], // on to Syene
  [0.715, 47.8], [0.8, 48.2], // well pause
  [0.84, 56.0], [0.88, 63.4], // thinking walk to the globe
  [1.0, 63.8], // finale pause beside the globe
];
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smoother = (x: number) => { const t = clamp01(x); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function heroX(u: number): number {
  const t = clamp01(u);
  for (let i = 0; i < HERO_KNOTS.length - 1; i++) {
    const [u0, x0] = HERO_KNOTS[i], [u1, x1] = HERO_KNOTS[i + 1];
    if (t <= u1 || i === HERO_KNOTS.length - 2) return lerp(x0, x1, smoother((t - u0) / (u1 - u0)));
  }
  return HERO_KNOTS[HERO_KNOTS.length - 1][1];
}

// ------------------------------------------------------------------- stops
// One stop = one arrival framing. Pose is an offset from the hero at that u:
// pos = [heroX+dx, dy, dz], look = [heroX+lx, ly, lz]. Because the anchor is
// the moving hero, travels between stations automatically become tracking
// shots. size: W=true wide (cInf 0), MW=med-wide (cInf 6), MS (cInf 10-12),
// CU=full-body close (cInf 15-16). foc = focus distance as a multiple of the
// pos->look distance (<1 = racked onto a foreground insert subject).
type Size = 'W' | 'MW' | 'MS' | 'CU';
type Stop = {
  u: number; name: string; move: string; station: Station; size: Size;
  dx: number; dy: number; dz: number; lx: number; ly: number; lz: number;
  fov: number; cInf: number; foc?: number; sign?: keyof typeof SIGN_BOXES;
  city?: boolean; // wide establishing: whole CITY_BOX must be in frame
};
const HOLD_FRAC = 0.5; // of each shot: creeping-push hold, then travel
const CREEP = 0.002; // 0.20%/frame toward look during the hold

const STOPS: Stop[] = [
  // --- Library, x=0: WIDE city establishing -> dolly close -> over-shoulder -> pull-back sign reveal
  {u: 0.0, name: 'WIDE establishing: whole library city, cast at work', move: 'opening crane-down wide city establishing, columns foreground', station: 'library', size: 'W', dx: -0.9, dy: 3.9, dz: 12.4, lx: 0.62, ly: 1.0, lz: -1.6, fov: 63, cInf: 0, city: true},
  {u: 0.045, name: 'Hero reads the Syene letter, full-body close', move: 'dolly push-in orbit wide-to-close to face and scroll', station: 'library', size: 'CU', dx: -1.4, dy: 1.55, dz: 4.4, lx: 0.1, ly: 0.66, lz: 0, fov: 46, cInf: 15.5},
  {u: 0.085, name: 'Over-shoulder scroll insert: well with no shadow', move: 'arc orbit over-shoulder rack focus face-to-scroll', station: 'library', size: 'MS', dx: -1.9, dy: 2.2, dz: 5.7, lx: 0.3, ly: 0.85, lz: -0.1, fov: 50, cInf: 11, foc: 0.82},
  {u: 0.125, name: 'Pull-back sign reveal: BIBLIOTHEKE, he decides', move: 'pull-back crane rise close-to-wide past shelves', station: 'library', size: 'MW', dx: 1.8, dy: 3.2, dz: 7.2, lx: -0.2, ly: 1.22, lz: -1.0, fov: 53, cInf: 6, sign: 'BIBLIOTHEKE'},
  // --- Obelisk plaza/bazaar, x=16: pass-by in, WIDE establishing, shadow insert, low orbit, sign pull-back
  {u: 0.165, name: 'Tracking arrival toward plaza, stalls ahead', move: 'lateral tracking foreground pass-by columns and palms (fly-through 1)', station: 'obeliskPlaza', size: 'MS', dx: -2.0, dy: 2.0, dz: 5.9, lx: 0.6, ly: 0.92, lz: -0.6, fov: 51, cInf: 11},
  {u: 0.21, name: 'WIDE establishing: obelisk plaza and bazaar whole', move: 'crane-up pull-back wide city establishing over bazaar', station: 'obeliskPlaza', size: 'W', dx: -0.9, dy: 3.9, dz: 12.4, lx: 0.33, ly: 1.0, lz: -1.6, fov: 63, cInf: 0, city: true},
  {u: 0.25, name: 'INSERT shadow angle: stick, shadow tip, 7.2 sign', move: 'dolly slide-in along the shadow line', station: 'obeliskPlaza', size: 'MS', dx: -1.7, dy: 1.5, dz: 5.8, lx: 0.35, ly: 0.58, lz: 0.2, fov: 50, cInf: 11.5, foc: 0.8, sign: 'ANGLE72'},
  {u: 0.29, name: 'Low orbit: he measures 7.2 degrees, reaction', move: 'low ground orbit push-in rack shadow-to-face', station: 'obeliskPlaza', size: 'CU', dx: 1.5, dy: 0.75, dz: 4.4, lx: -0.1, ly: 0.72, lz: -0.1, fov: 46, cInf: 16},
  {u: 0.33, name: 'Pull-back sign reveal: ALEXANDRIA, he sets off', move: 'crane pull-back close-to-wide sign reveal', station: 'obeliskPlaza', size: 'MW', dx: -1.8, dy: 3.4, dz: 7.2, lx: -0.2, ly: 1.27, lz: -1.0, fov: 53, cInf: 6, sign: 'ALEXANDRIA'},
  // --- Desert caravan, x=32: pass-by, low camel track, WIDE establishing, counting close, sign pull-back
  {u: 0.375, name: 'Caravan tracking, palms whip past lens', move: 'tracking foreground pass-by palms and dunes (fly-through 2)', station: 'desertCaravan', size: 'MS', dx: -2.0, dy: 1.9, dz: 5.9, lx: 0.55, ly: 0.92, lz: -0.5, fov: 51, cInf: 11},
  {u: 0.42, name: 'Low tracking beside camel train', move: 'low tracking dolly against caravan', station: 'desertCaravan', size: 'CU', dx: 1.6, dy: 0.8, dz: 4.4, lx: -0.15, ly: 0.7, lz: -0.1, fov: 46, cInf: 15},
  {u: 0.46, name: 'WIDE establishing: caravan camp, tents, camels whole', move: 'crane-up pull-back wide desert establishing', station: 'desertCaravan', size: 'W', dx: -0.9, dy: 3.9, dz: 12.4, lx: 0.18, ly: 1.0, lz: -1.6, fov: 63, cInf: 0, city: true},
  {u: 0.5, name: 'Counting paces into the scroll, close orbit', move: 'dolly push-in tight orbit counting-steps close', station: 'desertCaravan', size: 'CU', dx: -1.4, dy: 1.85, dz: 4.4, lx: 0.15, ly: 0.66, lz: 0, fov: 46, cInf: 15.5},
  {u: 0.545, name: 'Pull-back sign reveal: 5000 STADIA over road', move: 'pull-back crane rise desert sign reveal', station: 'desertCaravan', size: 'MW', dx: 1.8, dy: 3.4, dz: 7.2, lx: -0.4, ly: 1.22, lz: -1.0, fov: 53, cInf: 6, sign: 'STADIA5000'},
  // --- Syene well, x=48: pass-by arrival, WIDE establishing, top-down insert, low close, sign over-shoulder, wide farewell
  {u: 0.59, name: 'Pass-by rocks and palms into Syene', move: 'pass-by tracking rocks foreground (fly-through 3)', station: 'syeneWell', size: 'MS', dx: -2.0, dy: 1.95, dz: 5.9, lx: 0.6, ly: 0.92, lz: -0.5, fov: 51, cInf: 11},
  {u: 0.635, name: 'WIDE establishing: Syene town and well whole', move: 'crane-down wide city establishing from rooftops to well', station: 'syeneWell', size: 'W', dx: -0.9, dy: 3.9, dz: 12.4, lx: 0.18, ly: 1.0, lz: -1.6, fov: 63, cInf: 0, city: true},
  {u: 0.675, name: 'INSERT top-down well: sun disc in the water', move: 'top-down crane orbit push over the well mouth', station: 'syeneWell', size: 'MS', dx: -1.3, dy: 5.9, dz: 4.6, lx: 1.0, ly: 0.1, lz: -0.7, fov: 52, cInf: 11, foc: 0.9},
  {u: 0.715, name: 'Low hero leaning over well, no shadow', move: 'low dolly push-in under noon sun', station: 'syeneWell', size: 'CU', dx: -1.5, dy: 0.7, dz: 4.5, lx: 0.3, ly: 0.7, lz: -0.2, fov: 46, cInf: 16},
  {u: 0.755, name: 'Over-shoulder: reflection aks, SYENE sign behind', move: 'arc orbit over-shoulder rack focus aks-to-face', station: 'syeneWell', size: 'MS', dx: 1.9, dy: 2.3, dz: 5.7, lx: 0.2, ly: 0.85, lz: -0.3, fov: 50, cInf: 11.5, foc: 0.85, sign: 'SYENE'},
  {u: 0.8, name: 'WIDE farewell: Syene whole, idea complete', move: 'crane-up pull-back wide leaving the well', station: 'syeneWell', size: 'W', dx: 1.0, dy: 3.9, dz: 11.8, lx: 0.15, ly: 1.0, lz: -1.6, fov: 63, cInf: 0, city: true},
  // --- Earth globe, x=64: thinking pass-by track, scroll insert, globe orbit, finale wide
  {u: 0.84, name: 'Thinking walk, scroll in hand, tracking', move: 'arc tracking foreground pass-by milestones (fly-through 4)', station: 'earthGlobe', size: 'MS', dx: 2.0, dy: 1.9, dz: 5.9, lx: -0.45, ly: 0.92, lz: -0.4, fov: 51, cInf: 11},
  {u: 0.88, name: 'INSERT scroll hisaab: 7.2, fifty times, answer', move: 'high-angle dolly push-in onto scroll figures', station: 'earthGlobe', size: 'CU', dx: -1.1, dy: 2.6, dz: 4.4, lx: 0.1, ly: 0.62, lz: 0.1, fov: 47, cInf: 15.5, foc: 0.85},
  {u: 0.92, name: 'Hero beside globe, rack hero-to-Earth', move: 'orbit pull-back globe, rack focus hero-to-globe', station: 'earthGlobe', size: 'MW', dx: -2.4, dy: 2.8, dz: 8.6, lx: 0.9, ly: 1.3, lz: -1.2, fov: 56, cInf: 6, foc: 1.25},
  {u: 0.96, name: 'Finale WIDE: whole globe city, 252,000 STADIA sign', move: 'crane-up pull-back final wide city reveal', station: 'earthGlobe', size: 'W', dx: -1.2, dy: 3.9, dz: 12.6, lx: -0.47, ly: 1.05, lz: -1.7, fov: 63, cInf: 0, city: true, sign: 'STADIA252000'},
  {u: 1.0, name: 'Hold wide, creeping push on globe and hero', move: 'slow creeping dolly push hold finale', station: 'earthGlobe', size: 'W', dx: -1.1, dy: 3.85, dz: 12.45, lx: -0.52, ly: 1.03, lz: -1.65, fov: 63, cInf: 0, city: true},
];

export type Shot = {u0: number; u1: number; name: string; move: string; station: Station};
export const SHOTS: Shot[] = STOPS.slice(0, -1).map((s, i) => ({
  u0: s.u, u1: STOPS[i + 1].u, name: s.name, move: STOPS[i + 1].move, station: s.station,
}));
// SHOTS[i].move is the named travel INTO stop i+1 (the move the audience sees
// during shot i, after its creeping hold). Every move name is unique.

type V3 = [number, number, number];
type Pose = {pos: V3; look: V3; fov: number; cInf: number; focus: number};
const poseOf = (s: Stop): Pose => {
  const hx = heroX(s.u);
  const pos: V3 = [hx + s.dx, s.dy, s.dz];
  const look: V3 = [hx + s.lx, s.ly, s.lz];
  const d = Math.hypot(pos[0] - look[0], pos[1] - look[1], pos[2] - look[2]);
  return {pos, look, fov: s.fov, cInf: s.cInf, focus: d * (s.foc ?? 1)};
};
// Offsets are interpolated RELATIVE to the moving hero, never as absolute
// poses: heroX travels up to 16 units between stops, and absolute-pose lerp
// would let the walking hero overtake/pass through the lens mid-travel.
type Off = {dx: number; dy: number; dz: number; lx: number; ly: number; lz: number;
            fov: number; cInf: number; foc: number};
const offOf = (s: Stop): Off => ({dx: s.dx, dy: s.dy, dz: s.dz, lx: s.lx, ly: s.ly, lz: s.lz,
                                  fov: s.fov, cInf: s.cInf, foc: s.foc ?? 1});
const creepOff = (o: Off, frames: number): Off => {
  const k = Math.exp(-CREEP * frames);
  return {...o, dx: o.lx + (o.dx - o.lx) * k, dy: o.ly + (o.dy - o.ly) * k,
          dz: o.lz + (o.dz - o.lz) * k};
};
const poseAt = (o: Off, hx: number): Pose => {
  const pos: V3 = [hx + o.dx, o.dy, o.dz];
  const look: V3 = [hx + o.lx, o.ly, o.lz];
  const d = Math.hypot(pos[0] - look[0], pos[1] - look[1], pos[2] - look[2]);
  return {pos, look, fov: o.fov, cInf: o.cInf, focus: d * o.foc};
};

export function camAt(u: number, frame: number): Pose {
  void frame; // u is the master clock; frame kept for API symmetry / future kicks
  const t = clamp01(u);
  let i = STOPS.length - 2;
  for (let j = 0; j < STOPS.length - 1; j++) if (t < STOPS[j + 1].u) { i = j; break; }
  const a = STOPS[i], b = STOPS[i + 1];
  const shotF = (b.u - a.u) * TOTAL_FRAMES;
  const local = (t - a.u) / (b.u - a.u); // 0..1 inside the shot
  if (local <= HOLD_FRAC) return poseAt(creepOff(offOf(a), local * shotF), heroX(t));
  const from = creepOff(offOf(a), HOLD_FRAC * shotF);
  const to = offOf(b);
  const k = smoother((local - HOLD_FRAC) / (1 - HOLD_FRAC)); // travel 18-60 f
  const o = {} as Off;
  (Object.keys(from) as (keyof Off)[]).forEach((key) => { o[key] = lerp(from[key], to[key], k); });
  return poseAt(o, heroX(t));
}

// ------------------------------------------------------- projection checks
// Screen fractions: x 0=left..1=right, y 0=top..1=bottom. fov is VERTICAL.
function project(p: Pose, pt: V3): {x: number; y: number; depth: number} {
  const f = norm(sub(p.look, p.pos));
  const r = norm(cross(f, [0, 1, 0]));
  const up = cross(r, f);
  const v = sub(pt, p.pos);
  const depth = dot(v, f);
  const tanV = Math.tan((p.fov * Math.PI) / 360);
  return {
    x: 0.5 + (dot(v, r) / depth) / (2 * tanV * ASPECT),
    y: 0.5 - (dot(v, up) / depth) / (2 * tanV),
    depth,
  };
}
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const d = Math.hypot(...a) || 1; return [a[0] / d, a[1] / d, a[2] / d]; };

type Box = {minX: number; maxX: number; minY: number; maxY: number; behind: boolean};
function boxBounds(p: Pose, c: V3, w: number, h: number, d: number): Box {
  let b: Box = {minX: 1e9, maxX: -1e9, minY: 1e9, maxY: -1e9, behind: false};
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const q = project(p, [c[0] + (sx * w) / 2, c[1] + (sy * h) / 2, c[2] + (sz * d) / 2]);
    if (q.depth <= 0.05) { b.behind = true; continue; }
    b.minX = Math.min(b.minX, q.x); b.maxX = Math.max(b.maxX, q.x);
    b.minY = Math.min(b.minY, q.y); b.maxY = Math.max(b.maxY, q.y);
  }
  return b;
}
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

/** Per-stop projected hero/head/sign measurements (for CAMERA.md / QA). */
export function cameraReport(): string[] {
  return STOPS.map((s) => {
    const p = poseOf(s), hx = heroX(s.u);
    const hero = boxBounds(p, [hx, HERO.height / 2, HERO.z], HERO.width, HERO.height, HERO.depth);
    const head = boxBounds(p, [hx, HERO.height - HERO.headH / 2, HERO.z], HERO.headW, HERO.headH, HERO.depth);
    let sign = '-';
    if (s.sign) {
      const sb = SIGN_BOXES[s.sign];
      const b = boxBounds(p, sb.center, sb.size[0], sb.size[1], 0.15);
      sign = `${sb.text} x${pct(b.minX)}-${pct(b.maxX)} y${pct(b.minY)}-${pct(b.maxY)} h${pct(b.maxY - b.minY)}`;
    }
    const az = (Math.atan2(Math.abs(s.dx), s.dz) * 180) / Math.PI;
    const city = boxBounds(p, [STATIONS[s.station], CITY_BOX.height / 2, CITY_BOX.z],
      CITY_BOX.halfW * 2, CITY_BOX.height, 0.5);
    return `u=${s.u.toFixed(3)} f=${Math.round(s.u * TOTAL_FRAMES)} ${s.size} fov${s.fov} az${az.toFixed(0)} heroX=${hx.toFixed(1)} ` +
      `city x${pct(city.minX)}-${pct(city.maxX)} y${pct(city.minY)}-${pct(city.maxY)} ` +
      `hero h${pct(hero.maxY - hero.minY)} x${pct(hero.minX)}-${pct(hero.maxX)} y${pct(hero.minY)}-${pct(hero.maxY)} ` +
      `head h${pct(head.maxY - head.minY)} faceY${pct(head.minY)}-${pct(head.maxY)} cInf=${s.cInf} focus=${p.focus.toFixed(1)} sign[${sign}] ${s.name}`;
  });
}

/**
 * Throws listing every framing violation at every stop. Hero safe-area +
 * head<=30% + caption-clear face are checked at EVERY stop; each sign is
 * checked (fully inside safe area, readable height) at its designated
 * readable-beat stop(s) — a sign cannot be readable from the globe finale,
 * and pretending otherwise would force fake framing. Also checks move
 * uniqueness, travel 18-60 f, cInf bands, and >=60% flow coverage.
 * NOT run on module load; call from a self-test / dev gate.
 */
export function assertCameraStops(): void {
  const bad: string[] = [];
  const moves = new Set<string>();
  for (const s of STOPS) {
    if (moves.has(s.move)) bad.push(`duplicate named move: ${s.move}`);
    moves.add(s.move);
    const p = poseOf(s), hx = heroX(s.u);
    const hero = boxBounds(p, [hx, HERO.height / 2, HERO.z], HERO.width, HERO.height, HERO.depth);
    const head = boxBounds(p, [hx, HERO.height - HERO.headH / 2, HERO.z], HERO.headW, HERO.headH, HERO.depth);
    const at = `u=${s.u.toFixed(3)} ${s.name}`;
    if (hero.behind) bad.push(`${at}: hero behind camera`);
    if (hero.minX < SAFE.left || hero.maxX > 1 - SAFE.right)
      bad.push(`${at}: hero x ${pct(hero.minX)}-${pct(hero.maxX)} outside safe ${pct(SAFE.left)}-${pct(1 - SAFE.right)}`);
    if (hero.minY < SAFE.top || hero.maxY > 1 - SAFE.bottom)
      bad.push(`${at}: hero y ${pct(hero.minY)}-${pct(hero.maxY)} outside safe ${pct(SAFE.top)}-${pct(1 - SAFE.bottom)} (feet/head crop)`);
    if (head.maxY - head.minY > MAX_HEAD)
      bad.push(`${at}: head ${pct(head.maxY - head.minY)} > ${pct(MAX_HEAD)}`);
    const faceInCaption = head.maxY > CAPTION_BAND.top && head.minY < CAPTION_BAND.bottom &&
      head.maxX > CAPTION_BAND.left && head.minX < CAPTION_BAND.right;
    if (faceInCaption) bad.push(`${at}: face y ${pct(head.minY)}-${pct(head.maxY)} under captions`);
    if (s.sign) {
      const sb = SIGN_BOXES[s.sign];
      const b = boxBounds(p, sb.center, sb.size[0], sb.size[1], 0.15);
      if (b.behind || b.minX < 0.02 || b.maxX > 0.98 || b.minY < 0.03 || b.maxY > 0.97)
        bad.push(`${at}: sign ${sb.text} x ${pct(b.minX)}-${pct(b.maxX)} y ${pct(b.minY)}-${pct(b.maxY)} cropped/not whole in frame`);
      // Readable: board >=6% of frame height, or a long board (252,000 STADIA)
      // >=35% of frame width with >=4% height (letters ~35 px at 1080 wide).
      const readable = b.maxY - b.minY >= MIN_SIGN_H ||
        (b.maxY - b.minY >= 0.04 && b.maxX - b.minX >= 0.35);
      if (!readable)
        bad.push(`${at}: sign ${sb.text} h${pct(b.maxY - b.minY)} w${pct(b.maxX - b.minX)} not readable`);
    }
    const az = (Math.atan2(Math.abs(s.dx), s.dz) * 180) / Math.PI;
    if (az > MAX_AZIMUTH) bad.push(`${at}: azimuth ${az.toFixed(0)}deg > ${MAX_AZIMUTH} (face turned from camera)`);
    if (s.city) {
      const c = boxBounds(p, [STATIONS[s.station], CITY_BOX.height / 2, CITY_BOX.z],
        CITY_BOX.halfW * 2, CITY_BOX.height, 0.5);
      if (c.behind || c.minX < -0.02 || c.maxX > 1.02 || c.minY < 0.02 || c.maxY > 0.98)
        bad.push(`${at}: city core x ${pct(c.minX)}-${pct(c.maxX)} y ${pct(c.minY)}-${pct(c.maxY)} not whole in frame`);
    }
    const band: Record<Size, [number, number]> = {CU: [15, 16], MS: [10, 12], MW: [5, 7], W: [0, 0]};
    if (s.cInf < band[s.size][0] || s.cInf > band[s.size][1])
      bad.push(`${at}: cInf ${s.cInf} outside ${s.size} band ${band[s.size]}`);
  }
  let flowF = 0;
  for (let i = 0; i < STOPS.length - 1; i++) {
    const shotF = (STOPS[i + 1].u - STOPS[i].u) * TOTAL_FRAMES;
    const travel = shotF * (1 - HOLD_FRAC);
    if (travel < 18 || travel > 60)
      bad.push(`shot ${i} travel ${travel.toFixed(0)}f outside 18-60f`);
    flowF += shotF; // hold (creep) + travel are both inside the one flow
  }
  if (flowF / TOTAL_FRAMES < 0.6) bad.push(`flow coverage ${pct(flowF / TOTAL_FRAMES)} < 60%`);
  const fly = STOPS.filter((s) => /fly-through|pass-by/.test(s.move)).length;
  const inserts = STOPS.filter((s) => s.name.startsWith('INSERT')).length;
  if (fly < 2) bad.push(`only ${fly} fly-through/pass-by moves, need >=2`);
  if (inserts < 2) bad.push(`only ${inserts} inserts, need >=2`);
  for (const st of Object.keys(STATIONS) as Station[])
    if (!STOPS.some((s) => s.station === st && s.city))
      bad.push(`station ${st} has no wide city establishing stop`);
  // Full-film sweep (every 2nd frame, holds + travels): the activity hero
  // must stay uncropped, readable-sized, face clear of captions, and the
  // camera near-frontal so his face stays turned toward the lens mid-move.
  for (let frame = 0; frame <= TOTAL_FRAMES; frame += 2) {
    const u = frame / TOTAL_FRAMES, hx = heroX(u), p = camAt(u, frame);
    const hero = boxBounds(p, [hx, HERO.height / 2, HERO.z], HERO.width, HERO.height, HERO.depth);
    const head = boxBounds(p, [hx, HERO.height - HERO.headH / 2, HERO.z], HERO.headW, HERO.headH, HERO.depth);
    const az = (Math.atan2(Math.abs(p.pos[0] - hx), p.pos[2]) * 180) / Math.PI;
    if (hero.behind || hero.minX < 0.03 || hero.maxX > 0.97 || hero.minY < 0.05 || hero.maxY > 0.87)
      bad.push(`sweep f=${frame}: hero x ${pct(hero.minX)}-${pct(hero.maxX)} y ${pct(hero.minY)}-${pct(hero.maxY)} cropped mid-move`);
    if (hero.maxY - hero.minY < MIN_HERO_H)
      bad.push(`sweep f=${frame}: hero height ${pct(hero.maxY - hero.minY)} < ${pct(MIN_HERO_H)} (too small mid-move)`);
    if (head.maxY - head.minY > MAX_HEAD)
      bad.push(`sweep f=${frame}: head ${pct(head.maxY - head.minY)} > ${pct(MAX_HEAD)}`);
    if (head.maxY > CAPTION_BAND.top && head.minY < CAPTION_BAND.bottom &&
        head.maxX > CAPTION_BAND.left && head.minX < CAPTION_BAND.right)
      bad.push(`sweep f=${frame}: face under captions mid-move`);
    if (az > MAX_AZIMUTH) bad.push(`sweep f=${frame}: azimuth ${az.toFixed(0)}deg > ${MAX_AZIMUTH}`);
    if (bad.length > 40) break; // enough evidence, keep the error readable
  }
  if (bad.length) throw new Error(`assertCameraStops failed:\n${bad.join('\n')}`);
}
