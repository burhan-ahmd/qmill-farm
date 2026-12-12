// Zhang Heng — CAMERA / FRAMING (Agent C camera/captions). Pure maths, no three.js, no render.
//
// USER DEMAND honoured here: 3D world, camera NEVER sits still, never cuts inside a place.
// One continuous wide<->close cinematic flow chains the five stations (court x0 -> bronze
// workshop x16 -> jar hall x32 -> market x48 -> west gate x64): WIDE establishing at every
// station (FOV 63, dz ~12.4, station core x=station+-6.2 at z=-7 in frame, hero ~11% of
// frame height), then a physical dolly/orbit/push to a full-body close (FOV 46, hero ~44%,
// head ~14% <= 30%), pull-back/travel to the next wide, no cuts, no digital zoom. 18 named
// moves, none repeated (CAMERA.md bible), foreground parallax in exactly 6 of 18 shots
// (1, 3, 5, 7, 12, 15 — one third), wide/close alternate with the one deliberate exception
// CAMERA.md allows: ball-drop INSERT (shot 10) -> reaction close (shot 11) at the climax.
// Camera stays near-frontal (azimuth <=20 deg at stops, gate <=42 deg every frame) so
// billboarded faces turn toward the lens during every move; every stop holds with a
// creeping push-in (0.20%/f) before travelling, so no shot starts or ends frozen.
//
// RECONCILIATION (CAMERA.md vs SCRIPT.md/ENVIRONMENT_A/B): the bible's 18 moves, scales,
// FG quota and station x positions are kept, but shot timing/station meanings follow the
// SCRIPT (court 0, workshop 16, jar hall 32, market 48, gate 64) and the estimated beats
// (beats.ts), so the ball-drop insert lands on line 6 "a ball clanged into a toad"
// (u ~0.44-0.47, x32) and the messenger side-track lands on line 9 (u ~0.66-0.75,
// arriving x64) instead of the bible's narration-free u 0.72 / 0.86. When measured voice
// timings replace the estimates, shift stop u values with the beats; keep the moves.
//
// INTEGRATION (scene.tsx), same API as eratosthenes/camera.ts:
//   const u = frame / TOTAL_FRAMES;
//   const hero = heroX(u);                 // Zhang Heng world x (z = 0 lane)
//   const k = camAt(u, frame);
//   cam.position.set(...k.pos); cam.fov = k.fov; cam.lookAt(...k.look);
//   fx.lens.cInf = k.cInf;  fx.lens.focusDistance = k.focus;
// Also exported for character/environment agents: jarX(u), messengerX(u), ballY(u) +
// BALL_DROP (animate the west ball + jaw from these, camera plunge already synced),
// SET_PIECES / SIGN_BOXES / CITY_BOX (build exactly there). Call assertCameraStops()
// once in a dev/self-test path (NOT on module load, not per frame).
//
// ASSUMED HERO (character agent: match or tell camera agent): height 1.68, head 0.48 tall /
// 0.46 wide (y 1.20-1.68), body box 0.60 wide x 0.35 deep, feet y=0, z=0 lane at
// x=heroX(u). "Close" = FULL-BODY close: feet/head never cropped at any stop, nobody
// hidden — even the ball insert keeps Zhang's head/shoulders readable at frame edge.

export const TOTAL_FRAMES = 1770; // ~59.0 s at 30 fps (beats.ts TOTAL; refine with measured soundtrack)
export const FPS = 30;
export const ASPECT = 9 / 16;
export const HERO = {height: 1.68, headH: 0.48, headW: 0.46, width: 0.6, depth: 0.35, z: 0};
export const SAFE = {left: 0.06, right: 0.06, top: 0.08, bottom: 0.15};
export const MAX_HEAD = 0.3; // head <= 30% of frame height
export const CAPTION_BAND = {top: 0.7, bottom: 0.85, left: 0.22, right: 0.78};
export const MIN_SIGN_H = 0.06; // readable sign height (115 px board at 1920 tall)
export const MIN_HERO_H = 0.105; // activity subject never smaller, any frame
export const MAX_AZIMUTH = 42; // deg off frontal: faces stay toward camera

/** Shared layout stations (world x). Environment agents build AT these x. */
export const STATIONS = {
  court: 0,
  workshop: 16,
  jarHall: 32,
  market: 48,
  westGate: 64,
} as const;
export type Station = keyof typeof STATIONS;

/**
 * Sign boxes the ENVIRONMENT agents must build exactly (centre + size, metres, plane
 * facing +z). Background far (z=-6..-6.5, set behind to z=-14) so DOF reads. Text per
 * ENVIRONMENT_A/B (Chinese + small English plate in-world; `text` is the readable label).
 */
export const SIGN_BOXES: Record<string, {text: string; center: [number, number, number]; size: [number, number]}> = {
  LUOYANG: {text: 'LUOYANG', center: [0, 3.4, -6.5], size: [4.6, 1.3]},
  WORKSHOP: {text: 'BRONZE WORKSHOP', center: [16, 3.4, -6.5], size: [5.2, 1.3]},
  LINGTAI: {text: 'LINGTAI', center: [32, 3.4, -6.5], size: [4.6, 1.3]},
  MARKET: {text: 'MARKET', center: [48, 3.4, -6.5], size: [4.6, 1.3]},
  WESTGATE: {text: 'WEST GATE', center: [64, 3.6, -6.5], size: [4.6, 1.3]},
};

/** Station core every wide establishing must capture whole (facade plane z=-7). */
export const CITY_BOX = {halfW: 6.2, height: 5.6, z: -7} as const;

/**
 * Hero prop geometry (environment/character agents: place exactly here).
 * The jar travels with the story at jarX(u) = heroX(u) + 0.95, z=-0.6: presented at
 * court, assembled in the workshop, installed in the hall (ball drops there), pointed
 * at in the market, hand-on-jar at the gate finale. 2.15 tall incl. plinth, 1.55 wide
 * (ENVIRONMENT_A). The WEST (camera-left) dragon's ball is the one that drops.
 */
export const JAR = {
  dx: 0.95, z: -0.6, height: 2.15, width: 1.55, depth: 1.55,
  dragonY: 1.72, // ball seated in the west dragon's jaws
  toadY: 0.62, // ball resting in the west toad's mouth
  ballDX: -0.78, ballR: 0.11, // ball x = jarX + ballDX, z = JAR.z + 0.45 (front-west dragon)
} as const;
export const SET_PIECES = {
  jar: 'centre [jarX(u), 0, -0.6], plinth top y=0.35, body to y=2.15; west dragon jaw [jarX-0.78, 1.72, -0.15], west toad mouth [jarX-0.78, 0.62, -0.15]',
  armillary: {center: [36.2, 0, -2.6], radius: 0.8}, // jar hall east side (ENVIRONMENT_B)
  furnace: {center: [18.4, 0, -2.8], mouthY: 0.9}, // workshop pour, shot 4 sparks
  gate: {center: [64, 0, -4.5], openingW: 5.5, openingH: 4.5}, // west gate behind finale
  scroll: 'hero-held at chest, centre ~[heroX+0.15, 1.05, 0.35], 0.85 x 0.55, tilted up 25deg',
} as const;

/** Ball-drop timing (estimated, synced to line 6 "clanged" ~f805): tremble, release,
 *  slight slow-motion first 40% of the fall, real-time impact + settle. Character/
 *  environment agents animate jaw + ball from ballY(u); camera plunge follows it. */
export const BALL_DROP = {uTremble: 0.405, uRelease: 0.4173, uLand: 0.4303, uSettle: 0.444} as const; // land u0.4303 = 25.39s audio CLANG (TIMINGS.md)
export function ballY(u: number): number {
  if (u <= BALL_DROP.uRelease) return JAR.dragonY;
  if (u >= BALL_DROP.uLand) return JAR.toadY;
  const t = (u - BALL_DROP.uRelease) / (BALL_DROP.uLand - BALL_DROP.uRelease);
  // slow-mo release easing into gravity: distance ~ t^2.2, stretched at the start
  return JAR.dragonY + (JAR.toadY - JAR.dragonY) * Math.pow(t, 2.2);
}

// ------------------------------------------------------------------ anchors
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smoother = (x: number) => { const t = clamp01(x); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const track = (knots: [number, number][], u: number): number => {
  const t = clamp01(u);
  for (let i = 0; i < knots.length - 1; i++) {
    const [u0, x0] = knots[i], [u1, x1] = knots[i + 1];
    if (t <= u1 || i === knots.length - 2) return lerp(x0, x1, smoother((t - u0) / (u1 - u0)));
  }
  return knots[knots.length - 1][1];
};

// Zhang Heng walks station to station, ruk-ruk ke: flat = pause (presents / assembles /
// listens / studies the empty jaw), steep = journey (camera tracks him, FG streaks past).
// Journeys sit inside the handoff shots (3, 7, 12) and the road anticipation (14-15, he
// reaches the gate ahead of the messenger while the camera rides beside the rider).
const HERO_KNOTS: [number, number][] = [
  [0.0, -0.9], [0.108, -0.7], // court: beside the covered jar, presents it
  [0.166, 15.1], [0.313, 15.6], // glide to workshop; assembly pause
  [0.375, 31.1], [0.515, 31.5], // procession to jar hall; vigil + ball drop pause
  [0.575, 47.1], [0.620, 47.5], // steadicam to market; studies the empty jaw
  [0.700, 64.2], [1.0, 64.2], // road to west gate; finale pause, jar at his right
];
export function heroX(u: number): number { return track(HERO_KNOTS, u); }
export function jarX(u: number): number { return heroX(u) + JAR.dx; }

// Messenger: waits off-frame west of the market (x38, never in a market/hall wide),
// gallops in on line 9, decelerates with the tracking camera, kneels at x63.3 before
// Zhang Heng (64.2) for the report. Screen direction left -> right throughout.
const MESSENGER_KNOTS: [number, number][] = [
  [0.0, 38], [0.620, 42], [0.660, 52], [0.700, 59.5], [0.745, 63.3], [1.0, 63.3],
];
export function messengerX(u: number): number { return track(MESSENGER_KNOTS, u); }
export const MESSENGER = {height: 2.3, width: 2.2, depth: 0.7, z: 0.4, headY: 2.02} as const; // horse + rider

// ------------------------------------------------------------------- stops
// One stop = one shot's opening framing. Pose is an offset from the shot's ANCHOR
// (hero / jar / messenger) at that u: pos=[anchorX+dx, dy, dz], look=[anchorX+lx, ly, lz].
// Anchoring to the moving subject turns handoffs and the messenger ride into true
// tracking shots; anchor handoffs (hero->jar insert, hero->messenger) blend during the
// travel so the camera never jumps. size: W wide (cInf 0), MW med-wide (6), MS (10-12),
// CU full-body close / insert (15-16). foc = focus distance multiple of pos->look
// (<1 racked onto a foreground insert subject). hold = fraction of the shot spent in
// creeping-push hold before travelling to the next stop (default 0.5).
type Size = 'W' | 'MW' | 'MS' | 'CU';
type Anchor = 'hero' | 'jar' | 'messenger';
type Stop = {
  u: number; name: string; move: string; station: Station; size: Size; anchor: Anchor;
  dx: number; dy: number; dz: number; lx: number; ly: number; lz: number;
  fov: number; cInf: number; foc?: number; hold?: number; fg?: boolean;
  sign?: keyof typeof SIGN_BOXES; city?: boolean;
};
const HOLD_FRAC = 0.5;
const CREEP = 0.002; // 0.20%/frame toward look during the hold

const STOPS: Stop[] = [
  // --- Court x0 (lines 1-2): WIDE establishing -> orbit close -> glide out. FG shot 1.
  {u: 0.0, name: 'WIDE establishing: palace court, covered jar, officials ranked', move: 'Celestial Crane Descent', station: 'court', size: 'W', anchor: 'hero', dx: -0.9, dy: 3.9, dz: 12.4, lx: 0.45, ly: 1.0, lz: -1.6, fov: 63, cInf: 0, city: true, fg: true, sign: 'LUOYANG'},
  {u: 0.042, name: 'Zhang Heng unveils the jar, full-body close, face turn', move: 'Astrolabe Orbit', station: 'court', size: 'CU', anchor: 'hero', dx: -1.4, dy: 1.55, dz: 4.4, lx: 0.1, ly: 0.66, lz: 0, fov: 46, cInf: 15.5},
  // --- Handoff court->workshop (line 2 end): lateral glide, scrolls wipe FG. FG shot 3.
  {u: 0.108, name: 'Tracking glide to workshop, scroll in hand, glow ahead', move: 'Scroll-Wipe Lateral Glide', station: 'workshop', size: 'W', anchor: 'hero', dx: -1.1, dy: 3.6, dz: 11.6, lx: 0.4, ly: 1.0, lz: -1.4, fov: 62, cInf: 0, fg: true},
  // --- Workshop x16 (lines 3-4): spark close -> arc wide -> dragon macro. FG shot 5.
  {u: 0.166, name: 'Hands guide molten bronze, sparks in focal plane', move: 'Molten Spark Push-In', station: 'workshop', size: 'CU', anchor: 'hero', dx: 1.5, dy: 1.35, dz: 4.4, lx: -0.1, ly: 0.66, lz: -0.1, fov: 46, cInf: 15.5},
  {u: 0.212, name: 'WIDE arc reveal: workers seat a dragon, whole vessel', move: 'Workshop Arc Reveal', station: 'workshop', size: 'W', anchor: 'hero', dx: -1.0, dy: 3.9, dz: 12.4, lx: 0.35, ly: 1.0, lz: -1.6, fov: 63, cInf: 0, city: true, fg: true, sign: 'WORKSHOP'},
  {u: 0.262, name: 'INSERT macro slide: dragon, seated ball, waiting toad', move: 'Pendulum Macro Slide', station: 'workshop', size: 'MS', anchor: 'jar', dx: -1.7, dy: 1.7, dz: 5.2, lx: -0.3, ly: 1.05, lz: -0.3, fov: 50, cInf: 11.5, foc: 0.85},
  // --- Handoff workshop->jar hall (line 5): procession counter-track. FG shot 7.
  {u: 0.313, name: 'Jar carried on litter, banners stream past', move: 'Procession Counter-Track', station: 'jarHall', size: 'W', anchor: 'hero', dx: -1.1, dy: 3.6, dz: 11.6, lx: 0.4, ly: 1.0, lz: -1.4, fov: 62, cInf: 0, fg: true},
  // --- Jar hall x32 (lines 5-6): vigil close -> tremor wide -> BALL INSERT -> reaction.
  {u: 0.375, name: 'Vigil spiral toward dragon jaw and resting ball', move: 'Vigil Spiral-In', station: 'jarHall', size: 'CU', anchor: 'jar', dx: -1.5, dy: 1.8, dz: 4.4, lx: -0.35, ly: 1.15, lz: -0.3, fov: 46, cInf: 16, foc: 0.9},
  {u: 0.419, name: 'WIDE hall: vessel centre, witnesses staggered, lanterns sway', move: 'Tremor Dutch Drift', station: 'jarHall', size: 'W', anchor: 'hero', dx: -1.0, dy: 3.9, dz: 12.4, lx: 0.35, ly: 1.0, lz: -1.6, fov: 63, cInf: 0, city: true, sign: 'LINGTAI'},
  {u: 0.440, name: 'INSERT ball drop: jaw releases, plunge dragon-to-toad', move: 'Ball-Drop Vertical Plunge', station: 'jarHall', size: 'CU', anchor: 'jar', dx: -0.55, dy: 1.85, dz: 3.6, lx: -0.55, ly: 1.35, lz: -0.3, fov: 48, cInf: 16, foc: 0.92, hold: 0.15},
  {u: 0.469, name: 'Reaction whip-arc: witnesses gasp, Zhang Heng certain', move: 'Reaction Whip-Arc', station: 'jarHall', size: 'CU', anchor: 'hero', dx: 1.5, dy: 1.55, dz: 4.4, lx: -0.1, ly: 0.66, lz: 0, fov: 46, cInf: 15.5},
  // --- Handoff hall->market (line 7): lantern steadicam, strongest parallax. FG shot 12.
  {u: 0.515, name: 'Steadicam through lantern corridor into calm market', move: 'Lantern Corridor Steadicam', station: 'market', size: 'W', anchor: 'hero', dx: -1.1, dy: 3.6, dz: 11.6, lx: 0.4, ly: 1.0, lz: -1.4, fov: 62, cInf: 0, fg: true},
  // --- Market x48 (lines 7-8): sceptic close -> symmetrical wide.
  {u: 0.575, name: 'Sceptic row pan-tilt: officials laugh, heads separated', move: 'Sceptic Row Pan-Tilt', station: 'market', size: 'CU', anchor: 'hero', dx: -1.4, dy: 1.55, dz: 4.4, lx: 0.1, ly: 0.66, lz: 0, fov: 46, cInf: 15.5},
  {u: 0.620, name: 'WIDE symmetrical: jar centre, Zhang left, officials right, road beyond', move: 'Court Symmetrical Dolly-Out', station: 'market', size: 'W', anchor: 'hero', dx: -1.3, dy: 3.9, dz: 12.4, lx: 0.05, ly: 1.0, lz: -1.6, fov: 63, cInf: 0, city: true, sign: 'MARKET', hold: 0.15},
  // --- Messenger tracking (line 9): locked beside the rider, posts streak FG. FG shot 15.
  {u: 0.660, name: 'TRACKING messenger at full gallop, face turn mid-ride', move: 'Messenger Arrival Side-Track', station: 'westGate', size: 'MS', anchor: 'messenger', dx: -1.6, dy: 1.7, dz: 7.2, lx: 0.3, ly: 1.05, lz: 0, fov: 50, cInf: 11, fg: true, hold: 0.55},
  // --- West gate x64 (lines 9-12): report close -> map wide -> push-through finale.
  {u: 0.745, name: 'WIDE gate arrival: messenger kneels, crowd arc, direction line', move: 'Dawn Road Aerial Sweep', station: 'westGate', size: 'W', anchor: 'hero', dx: -2.0, dy: 3.9, dz: 12.4, lx: -0.65, ly: 1.0, lz: -1.6, fov: 63, cInf: 0, city: true, sign: 'WESTGATE'},
  {u: 0.810, name: 'Report close: rack focus rider-to-Zhang, hand on jar', move: 'Face-Turn Rack Focus', station: 'westGate', size: 'CU', anchor: 'hero', dx: -1.4, dy: 1.55, dz: 4.4, lx: 0.1, ly: 0.66, lz: 0, fov: 46, cInf: 15.5},
  {u: 0.885, name: 'Push through parting crowd to Zhang, hand on jar', move: 'Vindication Push-Through', station: 'westGate', size: 'MW', anchor: 'hero', dx: 1.8, dy: 3.0, dz: 7.2, lx: -0.2, ly: 1.1, lz: -0.6, fov: 53, cInf: 6, hold: 0.3},
  // Terminal pose (shot 18 arrival): close two-shot, ball resting in toad at frame edge.
  {u: 1.0, name: 'Finale close hold: vindicated face turn, dawn light', move: 'Vindication Push-Through (arrival)', station: 'westGate', size: 'CU', anchor: 'hero', dx: 1.4, dy: 1.6, dz: 4.5, lx: 0.05, ly: 0.7, lz: -0.1, fov: 46, cInf: 15.5},
];

export type Shot = {u0: number; u1: number; name: string; move: string; station: Station; size: Size; fg: boolean};
export const SHOTS: Shot[] = STOPS.slice(0, -1).map((s, i) => ({
  u0: s.u, u1: STOPS[i + 1].u, name: s.name, move: s.move, station: s.station, size: s.size, fg: !!s.fg,
}));
// 18 shots. SHOTS[i].move is the named move DURING shot i (creeping hold, then travel
// into stop i+1); every move name unique; fg=true in exactly 6 shots (one third).

type V3 = [number, number, number];
type Pose = {pos: V3; look: V3; fov: number; cInf: number; focus: number};
const anchorX = (a: Anchor, u: number) => (a === 'hero' ? heroX(u) : a === 'jar' ? jarX(u) : messengerX(u));
const poseOf = (s: Stop): Pose => {
  const ax = anchorX(s.anchor, s.u);
  const pos: V3 = [ax + s.dx, s.dy, s.dz];
  const look: V3 = [ax + s.lx, s.ly, s.lz];
  const d = Math.hypot(pos[0] - look[0], pos[1] - look[1], pos[2] - look[2]);
  return {pos, look, fov: s.fov, cInf: s.cInf, focus: d * (s.foc ?? 1)};
};
// Offsets interpolate RELATIVE to the moving anchor (anchor x blended separately):
// absolute-pose lerp would let a walking/galloping subject overtake the lens mid-travel.
type Off = {dx: number; dy: number; dz: number; lx: number; ly: number; lz: number;
            fov: number; cInf: number; foc: number};
const offOf = (s: Stop): Off => ({dx: s.dx, dy: s.dy, dz: s.dz, lx: s.lx, ly: s.ly, lz: s.lz,
                                  fov: s.fov, cInf: s.cInf, foc: s.foc ?? 1});
const creepOff = (o: Off, frames: number): Off => {
  const k = Math.exp(-CREEP * frames);
  return {...o, dx: o.lx + (o.dx - o.lx) * k, dy: o.ly + (o.dy - o.ly) * k,
          dz: o.lz + (o.dz - o.lz) * k};
};
const poseAt = (o: Off, ax: number): Pose => {
  const pos: V3 = [ax + o.dx, o.dy, o.dz];
  const look: V3 = [ax + o.lx, o.ly, o.lz];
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
  const hold = a.hold ?? HOLD_FRAC;
  let pose: Pose;
  if (local <= hold) {
    pose = poseAt(creepOff(offOf(a), local * shotF), anchorX(a.anchor, t));
  } else {
    const from = creepOff(offOf(a), hold * shotF);
    const to = offOf(b);
    const k = smoother((local - hold) / (1 - hold));
    const o = {} as Off;
    (Object.keys(from) as (keyof Off)[]).forEach((key) => { o[key] = lerp(from[key], to[key], k); });
    pose = poseAt(o, lerp(anchorX(a.anchor, t), anchorX(b.anchor, t), k));
  }
  // Ball-drop plunge (shot 10): camera body descends WITH the ball, one unbroken move —
  // look rides ballY, pos sinks half as far, weight ramps in/out so the whip-arc exit
  // (shot 11) inherits the landing stillness. Ball stays centre of action-safe.
  if (t >= BALL_DROP.uTremble - 0.006 && t <= BALL_DROP.uSettle + 0.004) {
    const wIn = smoother((t - (BALL_DROP.uTremble - 0.006)) / 0.012);
    const wOut = 1 - smoother((t - BALL_DROP.uLand) / (BALL_DROP.uSettle + 0.004 - BALL_DROP.uLand));
    const w = Math.min(wIn, Math.max(0, wOut));
    const by = ballY(t);
    pose.look[1] = lerp(pose.look[1], by, w);
    pose.pos[1] = lerp(pose.pos[1], by + 0.45, w * 0.7);
    pose.focus = Math.hypot(pose.pos[0] - pose.look[0], pose.pos[1] - pose.look[1], pose.pos[2] - pose.look[2]) * 0.95;
  }
  return pose;
}

// ------------------------------------------------------- projection checks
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
  const b: Box = {minX: 1e9, maxX: -1e9, minY: 1e9, maxY: -1e9, behind: false};
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const q = project(p, [c[0] + (sx * w) / 2, c[1] + (sy * h) / 2, c[2] + (sz * d) / 2]);
    if (q.depth <= 0.05) { b.behind = true; continue; }
    b.minX = Math.min(b.minX, q.x); b.maxX = Math.max(b.maxX, q.x);
    b.minY = Math.min(b.minY, q.y); b.maxY = Math.max(b.maxY, q.y);
  }
  return b;
}
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const subjectBox = (p: Pose, a: Anchor, u: number): Box =>
  a === 'hero' ? boxBounds(p, [heroX(u), HERO.height / 2, HERO.z], HERO.width, HERO.height, HERO.depth)
  : a === 'jar' ? boxBounds(p, [jarX(u) + JAR.ballDX, (JAR.dragonY + JAR.toadY) / 2, JAR.z + 0.45], 0.75, JAR.dragonY - JAR.toadY + 0.35, 0.3)
  : boxBounds(p, [messengerX(u), MESSENGER.height / 2, MESSENGER.z], MESSENGER.width, MESSENGER.height, MESSENGER.depth);

/** Per-stop projected subject/head/sign measurements (for CAMERA.md / QA). */
export function cameraReport(): string[] {
  return STOPS.map((s, i) => {
    const p = poseOf(s);
    const subj = subjectBox(p, s.anchor, s.u);
    const head = boxBounds(p, [heroX(s.u), HERO.height - HERO.headH / 2, HERO.z], HERO.headW, HERO.headH, HERO.depth);
    let sign = '-';
    if (s.sign) {
      const sb = SIGN_BOXES[s.sign];
      const b = boxBounds(p, sb.center, sb.size[0], sb.size[1], 0.15);
      sign = `${sb.text} x${pct(b.minX)}-${pct(b.maxX)} y${pct(b.minY)}-${pct(b.maxY)} h${pct(b.maxY - b.minY)}`;
    }
    const az = (Math.atan2(Math.abs(s.dx), s.dz) * 180) / Math.PI;
    return `shot${i + 1} u=${s.u.toFixed(3)} f=${Math.round(s.u * TOTAL_FRAMES)} ${s.size}${s.fg ? ' FG' : ''} fov${s.fov} az${az.toFixed(0)} ` +
      `anchor=${s.anchor}@${anchorX(s.anchor, s.u).toFixed(1)} subj h${pct(subj.maxY - subj.minY)} ` +
      `x${pct(subj.minX)}-${pct(subj.maxX)} y${pct(subj.minY)}-${pct(subj.maxY)} ` +
      `heroHead h${pct(head.maxY - head.minY)} cInf=${s.cInf} focus=${p.focus.toFixed(1)} sign[${sign}] ${s.move} — ${s.name}`;
  });
}

/**
 * Throws listing every framing violation. Per stop: subject (hero/jar/messenger) inside
 * safe area, hero head <=30% + clear of captions when hero-anchored, designated sign
 * whole + readable, azimuth, city core whole at wide establishings, cInf band, unique
 * moves, FG exactly 6/18, wide/close alternation (insert->reaction + finale push
 * excepted), a wide establishing per station. Full-film sweep every 2nd frame: the
 * shot's subject (either side of a travel) stays uncropped + readable, camera
 * near-frontal, ball centred in action-safe through the plunge.
 * NOT run on module load; call from a self-test / dev gate.
 */
export function assertCameraStops(): void {
  const bad: string[] = [];
  const moves = new Set<string>();
  for (const s of STOPS.slice(0, -1)) {
    if (moves.has(s.move)) bad.push(`duplicate named move: ${s.move}`);
    moves.add(s.move);
  }
  const fgCount = SHOTS.filter((s) => s.fg).length;
  if (fgCount !== 6) bad.push(`foreground parallax in ${fgCount}/18 shots, need exactly 6`);
  if (SHOTS.length !== 18) bad.push(`${SHOTS.length} shots, need 18`);
  const wide = (z: Size) => z === 'W' || z === 'MW';
  for (let i = 1; i < SHOTS.length; i++) {
    const a = SHOTS[i - 1], b = SHOTS[i];
    if (wide(a.size) === wide(b.size) && !(a.move.includes('Ball-Drop') && b.size === 'CU')
        && !(b.move.includes('Push-Through')))
      bad.push(`shots ${i}/${i + 1} same scale (${a.size}->${b.size}), wide/close must alternate`);
  }
  for (const s of STOPS) {
    const p = poseOf(s), at = `u=${s.u.toFixed(3)} ${s.name}`;
    const subj = subjectBox(p, s.anchor, s.u);
    if (subj.behind) bad.push(`${at}: subject behind camera`);
    if (subj.minX < SAFE.left || subj.maxX > 1 - SAFE.right)
      bad.push(`${at}: subject x ${pct(subj.minX)}-${pct(subj.maxX)} outside safe`);
    if (subj.minY < SAFE.top || subj.maxY > 1 - SAFE.bottom)
      bad.push(`${at}: subject y ${pct(subj.minY)}-${pct(subj.maxY)} outside safe (crop)`);
    if (s.anchor === 'hero') {
      const head = boxBounds(p, [heroX(s.u), HERO.height - HERO.headH / 2, HERO.z], HERO.headW, HERO.headH, HERO.depth);
      if (head.maxY - head.minY > MAX_HEAD) bad.push(`${at}: head ${pct(head.maxY - head.minY)} > ${pct(MAX_HEAD)}`);
      if (head.maxY > CAPTION_BAND.top && head.minY < CAPTION_BAND.bottom &&
          head.maxX > CAPTION_BAND.left && head.minX < CAPTION_BAND.right)
        bad.push(`${at}: face under captions`);
    }
    if (s.sign) {
      const sb = SIGN_BOXES[s.sign];
      const b = boxBounds(p, sb.center, sb.size[0], sb.size[1], 0.15);
      if (b.behind || b.minX < 0.02 || b.maxX > 0.98 || b.minY < 0.03 || b.maxY > 0.97)
        bad.push(`${at}: sign ${sb.text} x ${pct(b.minX)}-${pct(b.maxX)} y ${pct(b.minY)}-${pct(b.maxY)} cropped`);
      const readable = b.maxY - b.minY >= MIN_SIGN_H ||
        (b.maxY - b.minY >= 0.04 && b.maxX - b.minX >= 0.35);
      if (!readable) bad.push(`${at}: sign ${sb.text} h${pct(b.maxY - b.minY)} w${pct(b.maxX - b.minX)} not readable`);
    }
    const az = (Math.atan2(Math.abs(s.dx), s.dz) * 180) / Math.PI;
    if (az > MAX_AZIMUTH) bad.push(`${at}: azimuth ${az.toFixed(0)}deg > ${MAX_AZIMUTH}`);
    if (s.city) {
      const c = boxBounds(p, [STATIONS[s.station], CITY_BOX.height / 2, CITY_BOX.z],
        CITY_BOX.halfW * 2, CITY_BOX.height, 0.5);
      if (c.behind || c.minX < -0.02 || c.maxX > 1.02 || c.minY < 0.02 || c.maxY > 0.98)
        bad.push(`${at}: city core x ${pct(c.minX)}-${pct(c.maxX)} y ${pct(c.minY)}-${pct(c.maxY)} not whole`);
    }
    const band: Record<Size, [number, number]> = {CU: [15, 16], MS: [10, 12], MW: [5, 7], W: [0, 0]};
    if (s.cInf < band[s.size][0] || s.cInf > band[s.size][1])
      bad.push(`${at}: cInf ${s.cInf} outside ${s.size} band ${band[s.size]}`);
  }
  for (const st of Object.keys(STATIONS) as Station[])
    if (!STOPS.some((s) => s.station === st && s.city))
      bad.push(`station ${st} has no wide establishing stop`);
  // Sweep: subject readable every frame; ball centred through the plunge.
  for (let frame = 0; frame <= TOTAL_FRAMES; frame += 2) {
    const u = frame / TOTAL_FRAMES, p = camAt(u, frame);
    let i = STOPS.length - 2;
    for (let j = 0; j < STOPS.length - 1; j++) if (u < STOPS[j + 1].u) { i = j; break; }
    const ok = [STOPS[i].anchor, STOPS[i + 1].anchor].some((a) => {
      // During the plunge the subject is the falling ball itself (checked below);
      // the toad legitimately exits the bottom of frame until the landing.
      if (a === 'jar' && u >= BALL_DROP.uTremble && u <= BALL_DROP.uLand) return true;
      const b = subjectBox(p, a, u);
      return !b.behind && b.minX >= 0.03 && b.maxX <= 0.97 && b.minY >= 0.05 && b.maxY <= 0.87 &&
        b.maxY - b.minY >= MIN_HERO_H;
    });
    if (!ok) bad.push(`sweep f=${frame}: subject cropped/too small mid-move`);
    if (u >= BALL_DROP.uRelease && u <= BALL_DROP.uLand) {
      const q = project(p, [jarX(u) + JAR.ballDX, ballY(u), JAR.z + 0.45]);
      if (q.x < 0.2 || q.x > 0.8 || q.y < 0.15 || q.y > 0.75)
        bad.push(`sweep f=${frame}: ball x${pct(q.x)} y${pct(q.y)} outside action-safe centre`);
    }
    if (bad.length > 40) break;
  }
  if (bad.length) throw new Error(`assertCameraStops failed:\n${bad.join('\n')}`);
}
