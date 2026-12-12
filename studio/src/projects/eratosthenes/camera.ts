// Eratosthenes — CAMERA / FRAMING (Agent 4/6). Pure maths, no three.js, no render.
//
// USER DEMAND honoured here: 3D world, so the camera NEVER sits still and
// never cuts inside a place. One continuous flow chains every subject
// (library -> obelisk plaza -> desert caravan -> Syene well -> Earth globe):
// wide -> close -> wide -> close, a differently-named move into every stop,
// >=2 fly-through/pass-by moments, >=2 inserts, dramatic angles (low ground,
// top-down well, over-shoulder). Flow coverage = 100% of screen time
// (SKILL.md asks >=60%); travel between stops is 18-60 f; every stop holds
// with a creeping push-in (0.25%/f, SKILL band 0.15-0.35%/f).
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
export const MIN_SIGN_H = 0.075; // readable sign height, fraction of frame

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
};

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
};
const HOLD_FRAC = 0.55; // of each shot: creeping-push hold, then travel
const CREEP = 0.0025; // 0.25%/frame toward look during the hold

const STOPS: Stop[] = [
  // --- Library, x=0: wide -> close -> over-shoulder -> pull-back reveal
  {u: 0.0, name: 'Library wide, hero small among scrolls', move: 'crane-down dolly push through columns (fly-through 1)', station: 'library', size: 'MW', dx: -1.6, dy: 3.0, dz: 7.2, lx: 0.0, ly: 1.2, lz: -0.8, fov: 44, cInf: 6, sign: 'BIBLIOTHEKE'},
  {u: 0.045, name: 'Hero reads the Syene letter, full-body close', move: 'orbit-in to hero face and scroll', station: 'library', size: 'CU', dx: -1.7, dy: 1.45, dz: 3.95, lx: 0.1, ly: 0.72, lz: 0, fov: 37, cInf: 15.5},
  {u: 0.085, name: 'Over-shoulder scroll insert: well with no shadow', move: 'over-shoulder rack focus face-to-scroll', station: 'library', size: 'MS', dx: -2.3, dy: 2.15, dz: 4.10, lx: 0.35, ly: 0.91, lz: -0.1, fov: 39, cInf: 11, foc: 0.82},
  {u: 0.125, name: 'Pull-back: he decides, library opens around him', move: 'pull-back reveal rising past shelves', station: 'library', size: 'MW', dx: 3.2, dy: 2.7, dz: 6.0, lx: -0.5, ly: 1.1, lz: -0.8, fov: 43, cInf: 6},
  // --- Obelisk plaza, x=16: track in, low hero, shadow insert, orbit, crane wide
  {u: 0.165, name: 'Tracking arrival at plaza, ALEXANDRIA sign', move: 'lateral track with column parallax', station: 'obeliskPlaza', size: 'MS', dx: -2.6, dy: 1.9, dz: 4.80, lx: 0.7, ly: 1.01, lz: -0.6, fov: 41, cInf: 11},
  {u: 0.21, name: 'Low ground hero under the obelisk', move: 'low ground-level dolly push', station: 'obeliskPlaza', size: 'CU', dx: -1.9, dy: 0.55, dz: 3.95, lx: 0.25, ly: 0.89, lz: -0.2, fov: 38, cInf: 15.5},
  {u: 0.25, name: 'INSERT shadow angle: stick, shadow tip, hero', move: 'dolly slide along the shadow line', station: 'obeliskPlaza', size: 'MS', dx: -2.0, dy: 1.35, dz: 4.90, lx: 0.3, ly: 0.56, lz: 0.3, fov: 40, cInf: 11.5, foc: 0.8},
  {u: 0.29, name: 'Orbit: he measures 7.2 degrees, reaction', move: 'orbit around hero, rack shadow-to-face', station: 'obeliskPlaza', size: 'CU', dx: 1.8, dy: 1.5, dz: 3.85, lx: -0.1, ly: 0.72, lz: 0, fov: 37, cInf: 16},
  {u: 0.33, name: 'Crane wide plaza, sign readable, he sets off', move: 'crane-up pull-back to true wide', station: 'obeliskPlaza', size: 'W', dx: -1.8, dy: 3.4, dz: 7.4, lx: -0.6, ly: 1.25, lz: -1.0, fov: 45, cInf: 0, sign: 'ALEXANDRIA'},
  // --- Desert caravan, x=32: pass-by, low track, sign, counting close, wide
  {u: 0.375, name: 'Caravan tracking, palms whip past lens', move: 'tracking pass-by palms and dunes (fly-through 2)', station: 'desertCaravan', size: 'MS', dx: -2.7, dy: 1.8, dz: 4.90, lx: 0.6, ly: 0.96, lz: -0.5, fov: 41, cInf: 11},
  {u: 0.42, name: 'Low tracking beside camel train', move: 'low tracking dolly against caravan', station: 'desertCaravan', size: 'CU', dx: 2.0, dy: 0.7, dz: 3.95, lx: -0.2, ly: 0.76, lz: -0.1, fov: 38, cInf: 15},
  {u: 0.46, name: 'Arrival: 5000 STADIA sign over the road', move: 'crane-down settle onto sign and hero', station: 'desertCaravan', size: 'MW', dx: -1.5, dy: 2.9, dz: 6.6, lx: -0.4, ly: 1.15, lz: -0.8, fov: 43, cInf: 6, sign: 'STADIA5000'},
  {u: 0.5, name: 'Counting paces into the scroll, close orbit', move: 'tight orbit counting-steps close', station: 'desertCaravan', size: 'CU', dx: -1.6, dy: 1.8, dz: 3.85, lx: 0.15, ly: 0.72, lz: 0, fov: 37, cInf: 15.5},
  {u: 0.545, name: 'Desert true wide: one man, huge distance', move: 'pull-back reveal desert scale', station: 'desertCaravan', size: 'W', dx: 4.0, dy: 3.2, dz: 7.0, lx: -0.8, ly: 1.15, lz: -1.0, fov: 45, cInf: 0},
  // --- Syene well, x=48: pass-by arrival, sign wide, top-down insert, low, over-shoulder
  {u: 0.59, name: 'Pass-by rocks and palms into Syene', move: 'pass-by tracking rocks foreground (fly-through 3)', station: 'syeneWell', size: 'MS', dx: -2.6, dy: 1.85, dz: 4.80, lx: 0.7, ly: 0.96, lz: -0.5, fov: 41, cInf: 11},
  {u: 0.635, name: 'Well and SYENE sign, crane-down wide', move: 'crane-down from rooftops to well', station: 'syeneWell', size: 'MW', dx: -1.6, dy: 3.0, dz: 6.8, lx: 0.05, ly: 1.1, lz: -0.9, fov: 44, cInf: 6, sign: 'SYENE'},
  {u: 0.675, name: 'INSERT top-down well: sun disc in the water', move: 'top-down crane orbit over the well mouth', station: 'syeneWell', size: 'MS', dx: -1.4, dy: 5.6, dz: 3.80, lx: 1.0, ly: 0.06, lz: -0.7, fov: 42, cInf: 11, foc: 0.9},
  {u: 0.715, name: 'Low hero leaning over well, no shadow', move: 'low push-in under noon sun', station: 'syeneWell', size: 'CU', dx: -1.8, dy: 0.6, dz: 4.05, lx: 0.3, ly: 0.76, lz: -0.2, fov: 38, cInf: 16},
  {u: 0.755, name: 'Over-shoulder: reflection aks to his face', move: 'over-shoulder rack focus aks-to-face', station: 'syeneWell', size: 'MS', dx: 2.4, dy: 2.2, dz: 4.10, lx: 0.2, ly: 0.86, lz: -0.3, fov: 39, cInf: 11.5, foc: 0.85},
  {u: 0.8, name: 'Pull-back Syene wide: idea complete', move: 'crane-up pull-back leaving the well', station: 'syeneWell', size: 'W', dx: -3.9, dy: 3.5, dz: 6.9, lx: 0.9, ly: 1.2, lz: -1.0, fov: 45, cInf: 0},
  // --- Earth globe, x=64: thinking track, scroll hisaab insert, globe orbit, finale
  {u: 0.84, name: 'Thinking walk, scroll in hand, tracking', move: 'arc tracking walk-and-think', station: 'earthGlobe', size: 'MS', dx: 2.7, dy: 1.8, dz: 4.80, lx: -0.5, ly: 0.96, lz: -0.4, fov: 41, cInf: 11},
  {u: 0.88, name: 'INSERT scroll hisaab: 7.2, fifty times, answer', move: 'high-angle dolly push onto scroll figures', station: 'earthGlobe', size: 'CU', dx: -1.2, dy: 2.5, dz: 3.95, lx: 0.1, ly: 0.69, lz: 0.1, fov: 38, cInf: 15.5, foc: 0.85},
  {u: 0.92, name: 'Hero beside globe, rack hero-to-Earth', move: 'orbit globe, rack focus hero-to-globe', station: 'earthGlobe', size: 'MS', dx: -2.8, dy: 2.0, dz: 5.00, lx: 0.9, ly: 1.01, lz: -0.9, fov: 42, cInf: 11, foc: 1.25},
  {u: 0.96, name: 'Finale true wide: man who measured Earth', move: 'crane-up pull-back final reveal', station: 'earthGlobe', size: 'W', dx: -4.4, dy: 3.8, dz: 7.6, lx: 1.2, ly: 1.35, lz: -1.2, fov: 46, cInf: 0},
  {u: 1.0, name: 'Hold wide, creeping push on globe and hero', move: 'creeping push hold finale', station: 'earthGlobe', size: 'W', dx: -4.2, dy: 3.6, dz: 7.3, lx: 1.15, ly: 1.32, lz: -1.15, fov: 46, cInf: 0},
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
    return `u=${s.u.toFixed(3)} f=${Math.round(s.u * TOTAL_FRAMES)} ${s.size} heroX=${hx.toFixed(1)} ` +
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
      if (b.behind || b.minX < SAFE.left || b.maxX > 1 - SAFE.right || b.minY < SAFE.top || b.maxY > 1 - SAFE.bottom)
        bad.push(`${at}: sign ${sb.text} x ${pct(b.minX)}-${pct(b.maxX)} y ${pct(b.minY)}-${pct(b.maxY)} cropped/outside safe area`);
      if (b.maxY - b.minY < MIN_SIGN_H)
        bad.push(`${at}: sign ${sb.text} height ${pct(b.maxY - b.minY)} < readable ${pct(MIN_SIGN_H)}`);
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
  if (bad.length) throw new Error(`assertCameraStops failed:\n${bad.join('\n')}`);
}
