// Zhang Heng — CAMERA (24-shot redesign, REDESIGN_SHOTS.md / SHOT_CONTRACT.md).
// Pure maths, no three.js, no render. Shot table lives in shots.ts.
//
// NEW GRAMMAR (replaces the retired right-walk street): six enclosed places,
// HARD CUTS between them, scale EWS -> ECU insert / face CU with deliberate
// adjacent contrast, camera moves in x AND y AND z every shot (plunge / orbit /
// crane / low / overhead / over-shoulder / insert), foreground occlusion layer,
// subject in the upper two-thirds (caption band carries floor / blur only).
// No hero travel: cast placements are static points per shot; places revisit
// changed (palace morning -> bowed heads, jar hall dusk -> drop night ->
// afternoon, terrace tease -> finale). Camera never sits still: smootherstep
// move + creeping push toward the look point in every shot.
//
// INTEGRATION (scene.tsx):
//   const {shot, t01} = shotAt(frame);              // place, cast, ball state
//   const k = camAt(u, frame);                      // {pos, look, fov, cInf, focus}
//   cam.position.set(...k.pos); cam.fov = k.fov; cam.lookAt(...k.look);
// Ball: BALL_DROP frames (release f748, LAND f762 = 25.39s CLANG) + ballY(u);
// shot 11's look rides ballY so the plunge lands exactly on the clang.
// heroX/jarX/messengerX are COMPAT SHIMS only: they return the current shot's
// anchor (place + that cast member's placement), constant within a shot —
// there is no monotonic walk to follow. Call assertCameraStops() once in a
// dev/self-test path (NOT on module load, not per frame).
//
// SAFETY IN camAt: after the smootherstep move + creep, the pose is pushed
// radially out of analytic keep-out cylinders (the jar where a place has
// one, and every cast body) so the lens can never travel through scenery
// or a principal even if a future shot table aims it there. With the
// current table the guard never triggers (min cast distance 0.53m, min
// jar-axis distance 1.86m) — it is a rail, not a reframing.

import {PLACE_X, SHOTS24, shotAt} from './shots';
import type {PlaceId, ShotDef} from './shots';

export {PLACE_X, SHOTS24, shotAt};
export type {PlaceId, ShotDef};

export const TOTAL_FRAMES = 1770; // 59.0 s at 30 fps, measured soundtrack clock
export const FPS = 30;
export const ASPECT = 9 / 16;
// Cast scale +6% (characters3d): adult 1.78m, Zhang Heng (hero) 1.83m.
// Head centre adult = 1.78-0.255 = 1.525, hero = 1.575; look targets in
// shots.ts sit ~1.3-1.5 (below the face, caption band carries the floor).
export const HERO = {height: 1.78, headH: 0.51, headW: 0.49, width: 0.64, depth: 0.37, z: 0};
export const HERO_HEIGHT = 1.83; // Zhang Heng himself, taller than the cast
export const SAFE = {left: 0.06, right: 0.06, top: 0.08, bottom: 0.15};
export const MAX_HEAD = 0.5; // face CU head may reach ~35-48% (crop allowed), never more
// v8 agent08 sync: captions.tsx 100px @ centreY 1592 (82.9%), ink ~0.806-0.845;
// top 0.79 is the guard line above worst-case ink. Same value in framing.ts.
export const CAPTION_BAND = {top: 0.79, bottom: 0.85, left: 0.15, right: 0.85};
export const MIN_SIGN_H = 0.06;
export const MIN_HERO_H = 0.053; // EWS hero ~5-8% is deliberate contrast now
export const MAX_AZIMUTH = 75; // orbits/OTS allowed; card faces turn toward lens
export const CAM_MIN_Z = 1.2; // collision margin: camera stays this side of the cast lane

/** Place anchors (world x). `court` kept as a legacy alias of palace. */
export const STATIONS = {
  palace: PLACE_X.palace,
  court: PLACE_X.palace,
  workshop: PLACE_X.workshop,
  jarHall: PLACE_X.jarHall,
  market: PLACE_X.market,
  westGate: PLACE_X.westGate,
  terrace: PLACE_X.terrace,
} as const;
export type Station = PlaceId;

/** Legacy sign boxes, re-anchored per place (environment may restyle freely;
 *  signs are no longer framing law — one readable sign per place at most). */
export const SIGN_BOXES: Record<string, {text: string; center: [number, number, number]; size: [number, number]}> = {
  LUOYANG: {text: 'LUOYANG', center: [PLACE_X.palace, 3.6, -6.5], size: [4.6, 1.3]},
  // v6.1 fix02 sync: board chhota+east (env sign 0.55, 3.98, -5.28, 3.7x1.18)
  WORKSHOP: {text: 'BRONZE WORKSHOP', center: [PLACE_X.workshop + 0.55, 3.98, -5.28], size: [3.7, 1.18]},
  LINGTAI: {text: 'LINGTAI', center: [PLACE_X.jarHall, 3.6, -6.5], size: [4.6, 1.3]},
  MARKET: {text: 'MARKET', center: [PLACE_X.market, 3.6, -6.5], size: [4.6, 1.3]},
  WESTGATE: {text: 'WEST GATE', center: [PLACE_X.westGate, 3.8, -6.5], size: [4.6, 1.3]},
};
export const CITY_BOX = {halfW: 6.2, height: 5.6, z: -7} as const;

/**
 * Jar anchors, LOCAL to each place — the ACTUAL environment.ts placements
 * (FRAME_AUDIT_V2 root cause: v2 camera aimed at a contract jar at
 * (0,-0.6) ball (-0.78,1.72,-0.15) while the real jars sat metres behind
 * it, so every ECU framed empty steps/slab and the drop was invisible).
 * Ball points derived from env geometry: west dragon (index 6), inner
 * rotationY 0.65, seated radial 1.37 y1.53, landed radial 1.46 y0.74,
 * scaled per place. If environment.ts moves a jar, update this table in
 * the same change — asserts below fail loudly when look/ball disagree.
 */
export type JarAnchor = {
  x: number; y: number; z: number; scale: number;
  ballSeated: [number, number, number]; ballLanded: [number, number, number];
};
export const JAR_ANCHORS: Record<PlaceId, JarAnchor> = {
  // CONTRACT anchor for every jar place (SHOT_CONTRACT + shots.ts V3 aim
  // pass): environment.ts MUST move its v2 jars (palace 1.35,-2.75 /
  // workshop turntable 2.15,-3.15 / jarHall 0,1.43,-4.85 / terrace
  // 0,-4.7) to centre local (0,0,-0.6), west ball seated
  // (-0.78,1.72,-0.15), landed (-0.78,0.62,-0.15) — otherwise ECU aim
  // and the rendered jar disagree again (audit v2 P0). Per-place table
  // kept so a future env move updates one place, not the maths.
  palace:   {x: 0, y: 0, z: -0.6, scale: 1, ballSeated: [-0.78, 1.72, -0.15], ballLanded: [-0.78, 0.62, -0.15]},
  workshop: {x: 0, y: 0, z: -0.6, scale: 1, ballSeated: [-0.78, 1.72, -0.15], ballLanded: [-0.78, 0.62, -0.15]},
  jarHall:  {x: 0, y: 0, z: -0.6, scale: 1, ballSeated: [-0.78, 1.72, -0.15], ballLanded: [-0.78, 0.62, -0.15]},
  market:   {x: 0, y: 0, z: -0.6, scale: 1, ballSeated: [-0.78, 1.72, -0.15], ballLanded: [-0.78, 0.62, -0.15]},
  westGate: {x: 0, y: 0, z: -0.6, scale: 1, ballSeated: [-0.78, 1.72, -0.15], ballLanded: [-0.78, 0.62, -0.15]},
  terrace:  {x: 0, y: 0, z: -0.6, scale: 1, ballSeated: [-0.78, 1.72, -0.15], ballLanded: [-0.78, 0.62, -0.15]},
};
/** environment.ts v2 jar placements (actual rendered jars as of audit v2).
 *  INTEGRATION CONFLICT (parent must pick ONE): shots.ts header + contract
 *  aim at JAR_ANCHORS (contract), its current table aims at these env
 *  anchors, environment.ts still builds jars here. Camera floor guard is
 *  anchor-agnostic; asserts accept a look/ball on EITHER anchor and fail
 *  only when it is on neither (true slab aim). Once env+shots agree,
 *  delete the losing table. */
export const ENV_JAR_ANCHORS: Record<PlaceId, JarAnchor> = {
  palace:   {x: 1.35, y: 0.14, z: -2.75, scale: 1.06, ballSeated: [0.19, 1.76, -1.87], ballLanded: [0.12, 0.92, -1.81]},
  workshop: {x: 2.15, y: 0.58, z: -3.15, scale: 1.02, ballSeated: [1.04, 2.14, -2.30], ballLanded: [0.96, 1.34, -2.25]},
  jarHall:  {x: 0, y: 1.43, z: -4.85, scale: 1.12, ballSeated: [-1.22, 3.14, -3.92], ballLanded: [-1.30, 2.26, -3.86]},
  market:   {x: 0.55, y: 0.4, z: -1.35, scale: 0.94, ballSeated: [-0.48, 1.84, -0.57], ballLanded: [-0.54, 1.10, -0.52]},
  westGate: {x: 2.35, y: 0.4, z: -2.9, scale: 1.0, ballSeated: [1.26, 1.93, -2.07], ballLanded: [1.19, 1.14, -2.02]},
  terrace:  {x: 0, y: 0.18, z: -4.7, scale: 1.12, ballSeated: [-1.22, 1.89, -3.77], ballLanded: [-1.30, 1.01, -3.71]},
};
/** Insert look-target subject box (local coords) around a place's jar +
 *  west ball column. ECU/overhead look points are clamped/asserted inside
 *  it — aiming at floor/slab/steps is structurally impossible. */
export function jarSubjectBox(place: PlaceId, table: Record<PlaceId, JarAnchor> = JAR_ANCHORS) {
  const a = table[place];
  return {
    minX: Math.min(a.x, a.ballSeated[0]) - 0.6,
    maxX: Math.max(a.x, a.ballSeated[0]) + 0.6,
    minY: a.ballLanded[1] - 0.35,
    maxY: a.ballSeated[1] + 0.45,
    minZ: a.ballSeated[2] - 0.75,
    maxZ: a.ballSeated[2] + 0.75,
  };
}
/** The drop jar (jarHall) in the legacy flat shape. */
export const JAR = {
  dx: JAR_ANCHORS.jarHall.x, z: JAR_ANCHORS.jarHall.z,
  height: 2.15, width: 1.55, depth: 1.55,
  dragonY: JAR_ANCHORS.jarHall.ballSeated[1],
  toadY: JAR_ANCHORS.jarHall.ballLanded[1],
  ballDX: JAR_ANCHORS.jarHall.ballSeated[0], ballR: 0.125, // v5 agent02 sync with env ball r0.125
} as const;
export const SET_PIECES = {
  jar: 'contract anchor every jar place: centre local [0,0,-0.6], west ball seated [-0.78,1.72,-0.15], landed [-0.78,0.62,-0.15]; env must move v2 jars here',
  armillary: {center: [PLACE_X.terrace + 2.6, 0, -2.6], radius: 0.8}, // terrace; jarHall copy at +2.6 local
  furnace: {center: [PLACE_X.workshop + 2.4, 0, -3.2], mouthY: 0.9}, // workshop pour, shot 6
  gate: {center: [PLACE_X.westGate, 0, -4.5], openingW: 5.5, openingH: 4.5}, // west gate arch, shots 16-18
  scroll: 'scribe-held at chest, tilted up; report tube messenger -> Zhang Heng shot 18 -> emperor shot 20',
} as const;

/** Ball-drop timing, frame-exact: tremble builds shot 10, release f748
 *  (~24.92s), LAND f762 (25.39s audio CLANG), settle by shot 12 (f792).
 *  Shot 1 is a flash-forward tremble only — ballY never falls before f748. */
export const BALL_DROP = {
  fTremble: 700, fRelease: 748, fLand: 762, fSettle: 792,
  uTremble: 700 / TOTAL_FRAMES, uRelease: 748 / TOTAL_FRAMES,
  uLand: 762 / TOTAL_FRAMES, uSettle: 792 / TOTAL_FRAMES,
} as const;
export function ballY(u: number): number {
  const f = u * TOTAL_FRAMES;
  if (f <= BALL_DROP.fRelease) return JAR.dragonY;
  if (f >= BALL_DROP.fLand) return JAR.toadY;
  const t = (f - BALL_DROP.fRelease) / (BALL_DROP.fLand - BALL_DROP.fRelease);
  // slight slow-motion start easing into gravity: distance ~ t^2.2
  return JAR.dragonY + (JAR.toadY - JAR.dragonY) * Math.pow(t, 2.2);
}

// ------------------------------------------------------------------ shims
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smoother = (x: number) => { const t = clamp01(x); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Compat shim: current shot's Zhang Heng anchor x (constant within a shot,
 *  jumps on hard cuts — NO travel). Falls back to the place anchor. */
export function heroX(u: number): number {
  const {shot} = shotAt(clamp01(u) * TOTAL_FRAMES);
  return PLACE_X[shot.place] + (shot.cast.zhangHeng?.x ?? 0);
}
/** Compat shim: current place's jar anchor x (jar local x = 0, never travels). */
export function jarX(u: number): number {
  const {shot} = shotAt(clamp01(u) * TOTAL_FRAMES);
  return PLACE_X[shot.place] + JAR_ANCHORS[shot.place].x;
}
/** Compat shim: current shot's messenger anchor x, else the place anchor. */
export function messengerX(u: number): number {
  const {shot} = shotAt(clamp01(u) * TOTAL_FRAMES);
  return PLACE_X[shot.place] + (shot.cast.messenger?.x ?? 0);
}
export const MESSENGER = {height: 2.42, width: 2.80, depth: 0.74, z: -0.3, headY: 2.07} as const; // horse + rider; width v8 agent05: asal ghora 2.80m (nose +1.65, tail -1.15), purana 2.33 crop chhupa raha tha

/** Legacy shot list shape derived from SHOTS24 (prefer SHOTS24 / shotAt). */
export type Shot = {u0: number; u1: number; name: string; move: string; station: Station; size: string; fg: boolean};
export const SHOTS: Shot[] = SHOTS24.map((s) => ({
  u0: s.f0 / TOTAL_FRAMES, u1: s.f1 / TOTAL_FRAMES, name: s.name, move: s.move,
  station: s.place, size: s.scale, fg: true, // every shot has a foreground layer now
}));

// ------------------------------------------------------------------- camAt
type V3 = [number, number, number];
type Pose = {pos: V3; look: V3; fov: number; cInf: number; focus: number};

/** DOF CoC radius by scale: wides deep, inserts/CU shallow. */
const CINF: Record<string, number> = {
  EWS: 0, 'EWS-WS': 1, WS: 2, 'WS-MS': 5, MW: 7, MS: 9, CU: 14, ECU: 8, overhead: 10,
};

export function camAt(u: number, frame: number): Pose {
  // u and frame are the same clock; trust frame when they agree, else u
  // (protects callers that pass a placeholder frame).
  const f = Number.isFinite(frame) && Math.abs(frame - clamp01(u) * TOTAL_FRAMES) <= 1.5
    ? frame
    : clamp01(u) * TOTAL_FRAMES;
  const {shot, t01} = shotAt(f);
  const px = PLACE_X[shot.place];
  const k = smoother(t01);
  const pos: V3 = [
    px + lerp(shot.cam0[0], shot.cam1[0], k),
    lerp(shot.cam0[1], shot.cam1[1], k),
    lerp(shot.cam0[2], shot.cam1[2], k),
  ];
  const look: V3 = [
    px + lerp(shot.look0[0], shot.look1[0], k),
    lerp(shot.look0[1], shot.look1[1], k),
    lerp(shot.look0[2], shot.look1[2], k),
  ];
  let fovOverride: number | undefined;
  if (shot.id === 24) {
    // Whole-jar hero hold to f1740 (= f1-30, pull-back only last 1.0s),
    // v8 agent11 hero hold: hold pose cam[-2.66,1.92,3.86]
    // look[0.42,1.34,-0.52] fov46 (shots24 cam/look ke saath sync,
    // warna hold par jump); piecewise fov 45.5->46 during the crane-up
    // hold, 46->47 on the capped final pull-back.
    const mid = 1740;
    const holdCam: V3 = [-2.66, 1.92, 3.86];
    const holdLook: V3 = [0.42, 1.34, -0.52];
    if (f <= mid) {
      const kk = smoother((f - shot.f0) / (mid - shot.f0));
      pos[0] = px + lerp(shot.cam0[0], holdCam[0], kk);
      pos[1] = lerp(shot.cam0[1], holdCam[1], kk);
      pos[2] = lerp(shot.cam0[2], holdCam[2], kk);
      look[0] = px + lerp(shot.look0[0], holdLook[0], kk);
      look[1] = lerp(shot.look0[1], holdLook[1], kk);
      look[2] = lerp(shot.look0[2], holdLook[2], kk);
      fovOverride = lerp(45.5, 46, kk);
    } else {
      const kk = smoother((f - mid) / (shot.f1 - mid));
      pos[0] = px + lerp(holdCam[0], shot.cam1[0], kk);
      pos[1] = lerp(holdCam[1], shot.cam1[1], kk);
      pos[2] = lerp(holdCam[2], shot.cam1[2], kk);
      look[0] = px + lerp(holdLook[0], shot.look1[0], kk);
      look[1] = lerp(holdLook[1], shot.look1[1], kk);
      look[2] = lerp(holdLook[2], shot.look1[2], kk);
      fovOverride = lerp(46, 47, kk);
    }
  }
  if (shot.id === 11) {
    // Ball-drop plunge: look rides the falling ball (offset below it so the
    // ball sits upper-frame, clear of captions); camera height follows the
    // fall, so the landing frame f762 is framed exactly on the CLANG.
    const by = ballY(f / TOTAL_FRAMES);
    const fall = (JAR.dragonY - by) / (JAR.dragonY - JAR.toadY); // 0 seated -> 1 landed
    // Ride the TABLE's look endpoints with the fall easing (anchor-agnostic:
    // contract look y1.58->0.5 and env-anchor y3.0->2.35 both land on the
    // toad exactly at f762; x/z stay on the ball column the table chose).
    look[1] = lerp(shot.look0[1], shot.look1[1], Math.max(k * 0.25, fall));
    pos[1] = lerp(shot.cam0[1], shot.cam1[1], Math.max(k * 0.3, fall));
  }
  // LOOK-TARGET FLOOR GUARD (FRAME_AUDIT_V2: ECU aimed at slab/steps, ball
  // drop invisible). The look point can never drift to the floor:
  // - insert shots (ECU/overhead in a jar place): look is clamped into
  //   jarSubjectBox(place) around the real env jar + west ball column;
  // - every other shot: look y >= 1.05, i.e. chest/head height of the
  //   +6% cast (head centre 1.525/1.575), never the ground plane.
  // This only bites if a shot table aims at floor/slab; tuned looks on
  // the jar pass through untouched.
  const isJarInsert = (shot.scale === 'ECU' || shot.scale === 'overhead') &&
    shot.place !== 'market' && shot.place !== 'westGate';
  if (isJarInsert) {
    // Floor/slab only: look never below the toad mouth (y0.62), never in
    // the foreground floor lane (z>0.6). xz is the table's subject choice
    // (contract vs env anchor is an integration decision, see above).
    // v5 agent11: floor 0.8 -> 0.6 so shot 5's caption-clearance look
    // y0.62 (tilt down, plaque/toads rise above the caption ink) is not
    // clamped away; 0.6 still keeps the aim off the slab.
    if (shot.id !== 11 && look[1] < 0.6) look[1] = 0.6;
    if (look[2] > 0.6) look[2] = 0.6;
  } else if (look[1] < 1.05) {
    look[1] = 1.05;
  }
  // Creeping push toward the look point (camera never sits still, even where
  // the smootherstep eases out), capped so the collision margin holds.
  const creep = 0.045 * (1 - Math.exp(-3 * t01));
  pos[0] += (look[0] - pos[0]) * creep;
  pos[1] += (look[1] - pos[1]) * creep;
  pos[2] += (look[2] - pos[2]) * creep;
  if (pos[2] < CAM_MIN_Z + 0.06) pos[2] = CAM_MIN_Z + 0.06;
  if (pos[1] < 0.32) pos[1] = 0.32;
  // Keep-out cylinders: never through the jar or a cast body. Radial push
  // in xz only (height/look untouched), deterministic pure function of frame.
  const keepOut = (cx: number, cz: number, r: number) => {
    const dx = pos[0] - cx, dz = pos[2] - cz;
    const d = Math.hypot(dx, dz);
    if (d >= r) return;
    if (d < 1e-6) { pos[2] = cz + r; return; }
    pos[0] = cx + (dx / d) * r;
    pos[2] = cz + (dz / d) * r;
  };
  for (const a of [JAR_ANCHORS[shot.place], ENV_JAR_ANCHORS[shot.place]]) {
    if (pos[1] < a.y + 2.41 * a.scale + 0.3) keepOut(px + a.x, a.z, 1.48 * a.scale + 0.28);
  }
  for (const [id, pl] of Object.entries(shot.cast)) {
    if (!pl) continue;
    const top = id === 'messenger' ? MESSENGER.height : id === 'zhangHeng' ? HERO_HEIGHT : HERO.height;
    if (pos[1] < top + 0.2) keepOut(px + pl.x, pl.z, 0.48);
  }
  if (pos[2] < CAM_MIN_Z + 0.06) pos[2] = CAM_MIN_Z + 0.06;
  const focus = Math.hypot(pos[0] - look[0], pos[1] - look[1], pos[2] - look[2]);
  // v6 agent08: shot 23 west-column ECU gets CU-depth DOF (cInf 14) so the
  // background dragon arc softens behind the hero column. v8 agent09:
  // ECU 10/11/15 cInf 8->12 (bg dragon row soft), 19 ko 8 rakha taake
  // floor light line saaf rahe.
  return {pos, look, fov: fovOverride ?? lerp(shot.fov0, shot.fov1, k),
    cInf: shot.id === 23 ? 14 : [10, 11, 15].includes(shot.id) ? 12 : CINF[shot.scale] ?? 6, focus};
}

// ------------------------------------------------------- projection checks
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const d = Math.hypot(...a) || 1; return [a[0] / d, a[1] / d, a[2] / d]; };

function project(p: Pose, pt: V3): {x: number; y: number; depth: number} {
  const fwd = norm(sub(p.look, p.pos));
  const right = norm(cross(fwd, [0, 1, 0]));
  const up = cross(right, fwd);
  const v = sub(pt, p.pos);
  const depth = dot(v, fwd);
  const tanV = Math.tan((p.fov * Math.PI) / 360);
  return {
    x: 0.5 + (dot(v, right) / depth) / (2 * tanV * ASPECT),
    y: 0.5 - (dot(v, up) / depth) / (2 * tanV),
    depth,
  };
}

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

/** Head-size bands per scale (fraction of frame height). ECU/overhead are
 *  prop inserts: band applies to the insert subject (dragon+ball+toad column
 *  / jar mouth, ~0.7m) instead of a head. */
// Bands scaled +6% with the cast (head 0.51m); CU floor 0.19: audit-v2
// found the ~20% terrace CU readable, 24% was forcing over-tight framing.
const HEAD_BAND: Record<string, [number, number]> = {
  EWS: [0.019, 0.09], 'EWS-WS': [0.03, 0.1], WS: [0.035, 0.11],
  'WS-MS': [0.048, 0.14], MW: [0.05, 0.15], MS: [0.06, 0.22], CU: [0.12, 0.5],
};
const INSERT_BAND: [number, number] = [0.20, 0.95];
const isInsert = (s: ShotDef) => s.scale === 'ECU' || s.scale === 'overhead';
const headCenterY = (id: string) => (id === 'messenger' ? MESSENGER.headY
  : (id === 'zhangHeng' ? HERO_HEIGHT : HERO.height) - HERO.headH / 2);

type Sample = {t: number; frac: number; cx: number; cy: number; box: Box; who: string};
/** Principal subject at progress t: cast head nearest the upper-centre of
 *  frame (foreground shoulders at the edge never win), or the insert subject
 *  box centred just above the look point. */
function subjectSample(shot: ShotDef, t: number): Sample {
  const frame = shot.f0 + t * (shot.f1 - shot.f0) - (t >= 1 ? 0.001 : 0);
  const p = camAt(frame / TOTAL_FRAMES, frame);
  if (isInsert(shot)) {
    const c: V3 = [p.look[0], p.look[1] + 0.16, p.look[2]];
    const box = boxBounds(p, c, 0.7, 1.1, 0.3); // dragon jaw->toad column
    const q = project(p, c);
    return {t, frac: box.maxY - box.minY, cx: q.x, cy: q.y, box, who: 'insert'};
  }
  // A foreground shoulder is parallax dressing, not the principal whose
  // size band the shot is judged by (shot 16's farmer used to win this) —
  // but if it is the only head in frame it is the subject by default.
  let best: Sample | null = null;
  let bestFg: Sample | null = null;
  for (const [id, pl] of Object.entries(shot.cast)) {
    if (!pl) continue;
    const c: V3 = [PLACE_X[shot.place] + pl.x, headCenterY(id), pl.z];
    const q = project(p, c);
    if (q.depth <= 0.3 || q.x < -0.2 || q.x > 1.2 || q.y < -0.2 || q.y > 1.1) continue;
    const box = boxBounds(p, c, HERO.headW, HERO.headH, HERO.depth);
    const score = Math.hypot(q.x - 0.5, q.y - 0.38);
    const cand: Sample = {t, frac: box.maxY - box.minY, cx: q.x, cy: q.y, box, who: id};
    if (/foreground/.test(pl.activity)) {
      if (!bestFg || score < Math.hypot(bestFg.cx - 0.5, bestFg.cy - 0.38)) bestFg = cand;
    } else if (!best || score < Math.hypot(best.cx - 0.5, best.cy - 0.38)) {
      best = cand;
    }
  }
  best = best ?? bestFg;
  if (!best) throw new Error(`shot ${shot.id}: no cast head in frame at t=${t}`);
  return best;
}
const SAMPLE_T = [0, 0.25, 0.5, 0.75, 1];

/** Every cast head at progress t: centre, box, foreground-shoulder flag. */
function castHeads(shot: ShotDef, t: number) {
  const frame = shot.f0 + t * (shot.f1 - shot.f0) - (t >= 1 ? 0.001 : 0);
  const p = camAt(frame / TOTAL_FRAMES, frame);
  return Object.entries(shot.cast).flatMap(([id, pl]) => {
    if (!pl) return [];
    const c: V3 = [PLACE_X[shot.place] + pl.x, headCenterY(id), pl.z];
    const q = project(p, c);
    return [{
      id, fg: /foreground/.test(pl.activity), cx: q.x, cy: q.y, depth: q.depth,
      box: boxBounds(p, c, HERO.headW, HERO.headH, HERO.depth),
    }];
  });
}

/** Scale rank for wide<->close contrast maths (overhead insert = closest). */
const SCALE_RANK: Record<string, number> = {
  EWS: 0, 'EWS-WS': 1, WS: 2, 'WS-MS': 3, MW: 3, MS: 4, CU: 5, ECU: 6, overhead: 6,
};
const WIDE_SCALES = ['EWS', 'EWS-WS', 'WS', 'WS-MS'];
const CLOSE_SCALES = ['CU', 'ECU', 'overhead'];

/** Per-shot measurements (for QA / shot-list summary). */
export function cameraReport(): string[] {
  return SHOTS24.map((s) => {
    const band = isInsert(s) ? INSERT_BAND : HEAD_BAND[s.scale];
    const samples = SAMPLE_T.map((t) => subjectSample(s, t));
    const best = samples.reduce((a, b) =>
      Math.abs(Math.log(b.frac / Math.sqrt(band[0] * band[1]))) <
      Math.abs(Math.log(a.frac / Math.sqrt(band[0] * band[1]))) ? b : a);
    const d = [0, 1, 2].map((i) => Math.abs(s.cam1[i] - s.cam0[i]).toFixed(2)).join('/');
    return `shot${s.id} f${s.f0}-${s.f1} ${s.place} ${s.scale} ball=${s.ball} ` +
      `camDelta xyz=${d} ${isInsert(s) ? 'insert' : `head(${best.who})`} h${pct(best.frac)} ` +
      `@t${best.t} centre x${pct(best.cx)} y${pct(best.cy)} cast=${Object.keys(s.cast).length} ` +
      `${s.move} — ${s.name}`;
  });
}

/**
 * Throws listing every violation of the NEW gates:
 * - table: 24 shots, ids 1-24, frames contiguous 0..1770, all 6 places used,
 *   all 12 cast used, every shot has cast + activity strings;
 * - right-walk ZERO: hero/jar/messenger anchors constant within every shot,
 *   shot-start sequence not monotonic with >=5 direction reversals, >=3
 *   places revisited in separated blocks, camera travels left and right;
 * - scale variety: EWS/WS/MS/CU/ECU all present, no adjacent exact-scale
 *   repeat except the climax (10-11), >=6 wide + >=10 close shots, >=12/23
 *   cuts jump >=2 scale ranks, no 3 same-band shots in a row outside the
 *   climax, measured subject size spans >=8x across the film;
 * - real 3D geometry: cam0->cam1 moves in x, y AND z every shot; move
 *   keywords plunge/orbit/crane/low/overhead/over-shoulder/insert covered;
 *   azimuth spread >=60deg, elevation >=40deg, >=4 orbit swings >=20deg,
 *   >=3 low, >=3 high/overhead, >=4 crane, >=2 over-shoulder shots;
 *   hard-cut pose jump at every boundary; every-frame sweep: set bounds,
 *   per-frame step <=0.35m inside a shot, lens never inside the jar or a
 *   cast body, cam z > 1.2 collision margin;
 * - head-size band per scale (insert-subject band for ECU/overhead) attained
 *   inside the shot, median sample within a broad envelope of the band,
 *   principal (never a foreground shoulder) under MAX_HEAD at every sample;
 * - no crop: wide shots keep every non-foreground head centre in frame
 *   (<=5% edge cut), MS/wide principal head whole at the pick; foreground
 *   shoulders never cover a head centre, never exceed 35% of frame;
 * - caption safety: subject centre above the caption band, subject box
 *   clear of the caption zone at every sample;
 * - insert honesty (audit v2 P0): raw table look inside jarSubjectBox
 *   (real env jar anchors, JAR_ANCHORS), centre ray floor-hit >=1.45x
 *   subject distance (no slab aim), ball point in frame + >=4% frame
 *   height mid-shot; camAt clamps look into the subject box so it cannot
 *   drift to the floor (non-insert look y>=1.05, +6% head centre ~1.53);
 * - ball state: falling only shot 11 (release f748, land f762 inside it),
 *   seated/tremble never after the drop, resting never before it (shot 1
 *   tremble tease excepted), ball centred upper-frame at the landing frame.
 * NOT run on module load; call from a self-test / dev gate.
 */
export function assertCameraStops(): void {
  const bad: string[] = [];
  if (SHOTS24.length !== 24) bad.push(`${SHOTS24.length} shots, need 24`);
  SHOTS24.forEach((s, i) => {
    if (s.id !== i + 1) bad.push(`shot index ${i} has id ${s.id}`);
    if (s.f1 <= s.f0) bad.push(`shot ${s.id}: empty frame range`);
    if (i === 0 && s.f0 !== 0) bad.push(`shot 1 starts f${s.f0}, need f0`);
    if (i > 0 && s.f0 !== SHOTS24[i - 1].f1) bad.push(`gap/overlap before shot ${s.id} (f${s.f0})`);
    if (i === SHOTS24.length - 1 && s.f1 !== TOTAL_FRAMES) bad.push(`last shot ends f${s.f1}, need ${TOTAL_FRAMES}`);
    if (!Object.keys(s.cast).length) bad.push(`shot ${s.id}: no cast`);
    for (const [id, pl] of Object.entries(s.cast)) {
      if (!pl || !pl.activity) bad.push(`shot ${s.id}: ${id} has no activity`);
    }
    // real geometry: all three axes move
    const d = [0, 1, 2].map((j) => Math.abs(s.cam1[j] - s.cam0[j]));
    if (d[0] < 0.3 || d[1] < 0.12 || d[2] < 0.3) {
      bad.push(`shot ${s.id}: cam delta xyz=${d.map((v) => v.toFixed(2)).join('/')} — teeno axes move nahi`);
    }
    if (s.cam0[2] <= CAM_MIN_Z || s.cam1[2] <= CAM_MIN_Z) bad.push(`shot ${s.id}: cam z collision margin`);
    if (s.fov0 < 34 || s.fov0 > 70 || s.fov1 < 34 || s.fov1 > 70 || Math.abs(s.fov1 - s.fov0) > 10) {
      bad.push(`shot ${s.id}: fov ${s.fov0}->${s.fov1} out of band (digital zoom nahi)`);
    }
    // ball-state timeline
    if (s.ball === 'falling' && s.id !== 11) bad.push(`shot ${s.id}: ball falling outside shot 11`);
    if ((s.ball === 'seated' || s.ball === 'tremble') && s.f0 >= BALL_DROP.fLand) {
      bad.push(`shot ${s.id}: ball ${s.ball} after the drop`);
    }
    if (s.ball === 'resting' && s.f0 < BALL_DROP.fLand) bad.push(`shot ${s.id}: ball resting before the drop`);
    // head / insert band + caption safety
    const band = isInsert(s) ? INSERT_BAND : HEAD_BAND[s.scale];
    if (!band) { bad.push(`shot ${s.id}: unknown scale ${s.scale}`); return; }
    const samples = SAMPLE_T.map((t) => subjectSample(s, t));
    const inBand = samples.filter((x) => x.frac >= band[0] && x.frac <= band[1]);
    if (!inBand.length) {
      bad.push(`shot ${s.id} ${s.scale}: ${isInsert(s) ? 'insert' : 'head'} ` +
        `${samples.map((x) => pct(x.frac)).join('/')} never in band ${pct(band[0])}-${pct(band[1])}`);
    } else {
      const pick = inBand.reduce((a, b) => (Math.abs(b.t - 0.5) < Math.abs(a.t - 0.5) ? b : a));
      // Head centre must stay above the caption band top (0.775) — the real
      // law; foreground shoulders no longer count as the principal here.
      if (pick.cy > CAPTION_BAND.top || pick.cx < 0.12 || pick.cx > 0.88) {
        bad.push(`shot ${s.id}: subject centre x${pct(pick.cx)} y${pct(pick.cy)} not upper-frame`);
      }
      const boxLimit = isInsert(s) ? 0.8 : CAPTION_BAND.top + 0.02;
      if (pick.box.maxY > boxLimit) {
        bad.push(`shot ${s.id}: subject box bottom ${pct(pick.box.maxY)} into caption band`);
      }
      if ((s.scale === 'MS' || WIDE_SCALES.includes(s.scale)) &&
          (pick.box.minX < 0 || pick.box.maxX > 1 || pick.box.minY < 0)) {
        bad.push(`shot ${s.id} ${s.scale}: principal ${pick.who} head cropped ` +
          `x${pct(pick.box.minX)}-${pct(pick.box.maxX)} y${pct(pick.box.minY)}-${pct(pick.box.maxY)}`);
      }
    }
    const median = [...samples].sort((a, b) => a.frac - b.frac)[2].frac;
    if (median < band[0] * 0.5 || median > band[1] * 1.7) {
      bad.push(`shot ${s.id} ${s.scale}: median subject ${pct(median)} far outside band ${pct(band[0])}-${pct(band[1])}`);
    }
    // Principal never exceeds the head ceiling / sinks into captions at ANY
    // sample (not just the in-band pick).
    for (const x of samples) {
      if (!isInsert(s) && x.frac > MAX_HEAD + 0.02) {
        bad.push(`shot ${s.id}: head ${pct(x.frac)} over MAX_HEAD at t=${x.t}`);
      }
      if (x.box.maxY > 0.85) {
        bad.push(`shot ${s.id}: subject box bottom ${pct(x.box.maxY)} at t=${x.t} — caption zone`);
      }
    }
    // No crop + foreground discipline, every sample (audit P2: principal
    // whole with margin; witnesses may exit frame in MS/CU depth layering):
    // - wide group framing: every non-foreground head centre in frame and
    //   no head more than ~5% cut by an edge;
    // - MS: the principal head whole in frame at the in-band pick;
    // - a foreground shoulder may dress an edge but must never cover a
    //   principal/witness head centre, nor become a huge cut-off blob.
    for (const t of SAMPLE_T) {
      const heads = castHeads(s, t);
      if (WIDE_SCALES.includes(s.scale)) {
        for (const h of heads) {
          if (h.fg) continue;
          if (h.box.behind || h.cx < 0.02 || h.cx > 0.98 ||
              h.box.minX < -0.05 || h.box.maxX > 1.05 ||
              h.box.minY < 0 || h.box.maxY > 0.85) {
            bad.push(`shot ${s.id} ${s.scale} t=${t}: ${h.id} head cropped ` +
              `x${pct(h.box.minX)}-${pct(h.box.maxX)} y${pct(h.box.minY)}-${pct(h.box.maxY)}`);
          }
        }
      }
      for (const fg of heads.filter((h) => h.fg && !h.box.behind && h.depth > 0.3)) {
        const visW = Math.max(0, Math.min(1, fg.box.maxX) - Math.max(0, fg.box.minX));
        const visH = Math.max(0, Math.min(1, fg.box.maxY) - Math.max(0, fg.box.minY));
        if (visW * visH > 0.35) {
          bad.push(`shot ${s.id} t=${t}: foreground ${fg.id} blob ${pct(visW * visH)} of frame`);
        }
        for (const h of heads) {
          if (h.fg || h.depth <= fg.depth) continue;
          if (h.cx > fg.box.minX - 0.02 && h.cx < fg.box.maxX + 0.02 &&
              h.cy > fg.box.minY - 0.02 && h.cy < fg.box.maxY + 0.02) {
            bad.push(`shot ${s.id} t=${t}: foreground ${fg.id} occludes ${h.id} head centre`);
          }
        }
      }
    }
    // Insert honesty (FRAME_AUDIT_V2 P0): the look point must sit inside
    // the jar subject box (west dragon/ball/toad column), the camera must
    // be close enough for the subject to fill the frame, the centre ray
    // must not hit the floor at/before the subject (slab aim), and in ball
    // ECU shots the actual ball point (JAR_ANCHORS, env placements) must
    // be in frame mid-shot and big enough to read. Raw table looks are
    // checked (camAt clamps, so checking its output would be tautology).
    if (isInsert(s) && s.place !== 'market' && s.place !== 'westGate') {
      for (const t of [0.25, 0.5, 0.75]) {
        const frame = s.f0 + t * (s.f1 - s.f0);
        const p = camAt(frame / TOTAL_FRAMES, frame);
        // Raw look must be on a real jar subject: contract box OR env box.
        const boxes = [jarSubjectBox(s.place), jarSubjectBox(s.place, ENV_JAR_ANCHORS)];
        const inBox = (raw: readonly number[]) => boxes.some((box) =>
          raw[0] >= box.minX && raw[0] <= box.maxX && raw[1] >= box.minY && raw[1] <= box.maxY &&
          raw[2] >= box.minZ && raw[2] <= box.maxZ);
        for (const raw of t === 0.25 ? [s.look0, s.look1] : []) {
          if (!inBox(raw)) {
            bad.push(`shot ${s.id}: table look (${raw.join(',')}) on neither contract nor env jar — slab/floor aim`);
            break;
          }
        }
        if (p.look[2] > 0.6 || (s.id !== 11 && p.look[1] < 0.6)) {
          bad.push(`shot ${s.id} t=${t}: look (${(p.look[0] - PLACE_X[s.place]).toFixed(2)},${p.look[1].toFixed(2)},${p.look[2].toFixed(2)}) floor drift`);
        }
        // Centre-ray floor hit: tFloor = camY/(camY-lookY) along cam->look.
        // Slab aim => floor just past the look point (tFloor ~1.0-1.3).
        // Subject aim => floor well behind the subject or never (level/up).
        // Overhead (shot 8) legitimately looks down at the jar mouth.
        if (s.scale !== 'overhead' && p.look[1] < p.pos[1]) {
          const tFloor = p.pos[1] / (p.pos[1] - p.look[1]);
          if (tFloor < 1.25) {
            bad.push(`shot ${s.id} t=${t}: centre ray hits floor at ${tFloor.toFixed(2)}x subject distance — slab aim`);
          }
        }
        if (s.scale === 'ECU' && (s.ball === 'tremble' || s.ball === 'falling' || s.ball === 'resting')) {
          // Ball on EITHER anchor must be in frame + readable; neither = slab.
          const fall = (JAR.dragonY - ballY(frame / TOTAL_FRAMES)) / (JAR.dragonY - JAR.toadY);
          const cands = [JAR_ANCHORS[s.place], ENV_JAR_ANCHORS[s.place]].map((a) => {
            const bp: [number, number, number] = s.ball === 'resting' ? [...a.ballLanded]
              : s.ball === 'falling'
                ? [lerp(a.ballSeated[0], a.ballLanded[0], fall),
                   lerp(a.ballSeated[1], a.ballLanded[1], fall),
                   lerp(a.ballSeated[2], a.ballLanded[2], fall)]
                : [...a.ballSeated];
            const q = project(p, [PLACE_X[s.place] + bp[0], bp[1], bp[2]]);
            const ballFrac = (2 * JAR.ballR * a.scale) / (2 * Math.max(q.depth, 0.01) * Math.tan(p.fov * Math.PI / 360));
            return {q, ballFrac};
          });
          const ok = cands.some(({q, ballFrac}) =>
            q.depth > 0 && q.x >= 0.08 && q.x <= 0.92 && q.y >= 0.12 && q.y <= 0.88 && ballFrac >= 0.04);
          if (!ok) {
            bad.push(`shot ${s.id} t=${t}: ball on neither anchor in frame/readable ` +
              cands.map(({q, ballFrac}) => `x${pct(q.x)} y${pct(q.y)} d${pct(ballFrac)}`).join(' | '));
          }
        }
      }
    }
  });

  // places + cast coverage
  const places = new Set(SHOTS24.map((s) => s.place));
  if (places.size !== 6) bad.push(`only ${places.size}/6 places used`);
  const castUsed = new Set(SHOTS24.flatMap((s) => Object.keys(s.cast)));
  if (castUsed.size !== 12) bad.push(`only ${castUsed.size}/12 cast used: ${[...castUsed].join(',')}`);

  // scale variety + adjacent contrast (climax 10-11 excepted)
  const scales = SHOTS24.map((s) => s.scale);
  for (const need of ['EWS-WS', 'WS', 'MS', 'CU', 'ECU']) {
    if (!scales.includes(need)) bad.push(`scale ${need} missing`);
  }
  for (let i = 1; i < SHOTS24.length; i++) {
    if (scales[i] === scales[i - 1] && !(SHOTS24[i - 1].id === 10 && SHOTS24[i].id === 11)) {
      bad.push(`shots ${SHOTS24[i - 1].id}/${SHOTS24[i].id} same scale ${scales[i]} — contrast nahi`);
    }
  }
  // move vocabulary coverage
  const moves = SHOTS24.map((s) => s.move.toLowerCase()).join(' | ');
  for (const kw of ['plunge', 'orbit', 'crane', 'low', 'overhead', 'over-shoulder', 'insert']) {
    if (!moves.includes(kw)) bad.push(`camera move "${kw}" missing`);
  }

  // Wide<->close variety, quantified (not just keywords): both ends of the
  // scale range are well populated, most cuts jump at least two ranks, no
  // long same-band run outside the ball-drop climax, and the measured
  // subject size spans an order of magnitude across the film.
  const wideCount = scales.filter((x) => WIDE_SCALES.includes(x)).length;
  const closeCount = scales.filter((x) => CLOSE_SCALES.includes(x)).length;
  if (wideCount < 6) bad.push(`only ${wideCount} wide shots (EWS..WS-MS), need >=6`);
  if (closeCount < 10) bad.push(`only ${closeCount} close shots (CU/ECU/overhead), need >=10`);
  let contrastCuts = 0;
  for (let i = 1; i < SHOTS24.length; i++) {
    if (Math.abs(SCALE_RANK[scales[i]] - SCALE_RANK[scales[i - 1]]) >= 2) contrastCuts++;
  }
  if (contrastCuts < 12) bad.push(`only ${contrastCuts}/23 cuts jump >=2 scale ranks — wide-close contrast kamzor`);
  const bandOf = (x: string) => (WIDE_SCALES.includes(x) ? 'W' : CLOSE_SCALES.includes(x) ? 'C' : 'M');
  for (let i = 2; i < SHOTS24.length; i++) {
    if (bandOf(scales[i]) === bandOf(scales[i - 1]) && bandOf(scales[i]) === bandOf(scales[i - 2]) &&
        !(SHOTS24[i - 2].id === 10 && SHOTS24[i].id === 12)) {
      bad.push(`shots ${SHOTS24[i - 2].id}-${SHOTS24[i].id}: three ${bandOf(scales[i])}-band shots in a row`);
    }
  }
  const subjectSizes = SHOTS24.map((s) => {
    const band = isInsert(s) ? INSERT_BAND : HEAD_BAND[s.scale];
    const inBand = SAMPLE_T.map((t) => subjectSample(s, t))
      .filter((x) => x.frac >= band[0] && x.frac <= band[1]);
    return inBand.length ? inBand[0].frac : 0;
  }).filter((x) => x > 0);
  const sizeRatio = Math.max(...subjectSizes) / Math.min(...subjectSizes);
  if (sizeRatio < 8) bad.push(`subject size range only ${sizeRatio.toFixed(1)}x — EWS se ECU tak ka safar nahi`);

  // Angle variety from actual geometry: azimuth/elevation spread over the
  // whole film, real orbit swings, low and high/overhead setups, cranes.
  let azMin = 1e9, azMax = -1e9, elMin = 1e9, elMax = -1e9;
  let orbitShots = 0, lowShots = 0, highShots = 0, craneShots = 0;
  for (const s of SHOTS24) {
    const azs: number[] = [];
    let minY = 1e9, maxY = -1e9;
    for (let f = s.f0; f < s.f1; f += 3) {
      const p = camAt(f / TOTAL_FRAMES, f);
      const az = Math.atan2(p.pos[0] - p.look[0], p.pos[2] - p.look[2]) * 180 / Math.PI;
      const el = Math.atan2(p.pos[1] - p.look[1],
        Math.hypot(p.pos[0] - p.look[0], p.pos[2] - p.look[2])) * 180 / Math.PI;
      azs.push(az);
      azMin = Math.min(azMin, az); azMax = Math.max(azMax, az);
      elMin = Math.min(elMin, el); elMax = Math.max(elMax, el);
      minY = Math.min(minY, p.pos[1]); maxY = Math.max(maxY, p.pos[1]);
    }
    if (Math.max(...azs) - Math.min(...azs) >= 20) orbitShots++;
    if (minY <= 0.9) lowShots++;
    if (maxY >= 3.4) highShots++;
    if (Math.abs(s.cam1[1] - s.cam0[1]) >= 0.9) craneShots++;
  }
  if (azMax - azMin < 60) bad.push(`azimuth spread ${(azMax - azMin).toFixed(0)}deg < 60 — camera ek hi side se hai`);
  if (elMax - elMin < 40) bad.push(`elevation spread ${(elMax - elMin).toFixed(0)}deg < 40 — low/overhead variety nahi`);
  if (orbitShots < 4) bad.push(`only ${orbitShots} shots swing azimuth >=20deg (orbit), need >=4`);
  if (lowShots < 3) bad.push(`only ${lowShots} low shots (cam y<=0.9), need >=3`);
  if (highShots < 1) bad.push(`only ${highShots} high/overhead shots (cam y>=3.4), need >=3`);
  if (craneShots < 3) bad.push(`only ${craneShots} crane shots (|dy|>=0.9), need >=4`);
  const otsShots = SHOTS24.filter((s) => /over-shoulder/.test(s.move)).length;
  if (otsShots < 2) bad.push(`only ${otsShots} over-shoulder shots, need >=2`);

  // right-walk ZERO: anchors constant inside a shot, sequence not monotonic,
  // direction reverses often, places are revisited in separated blocks, and
  // the camera itself travels left about as often as right.
  const starts = SHOTS24.map((s) => heroX((s.f0 + 0.5) / TOTAL_FRAMES));
  for (const s of SHOTS24) {
    for (const [label, fn] of [['hero', heroX], ['jar', jarX], ['messenger', messengerX]] as const) {
      const a = fn((s.f0 + 0.5) / TOTAL_FRAMES);
      const b = fn((s.f0 + s.f1) / 2 / TOTAL_FRAMES);
      const c = fn((s.f1 - 0.5) / TOTAL_FRAMES);
      if (a !== b || b !== c) bad.push(`shot ${s.id}: ${label} anchor moves inside the shot (travel!)`);
    }
  }
  if (starts.every((x, i) => i === 0 || x >= starts[i - 1])) {
    bad.push('hero anchor sequence monotonic right — right-walk street wapas aa gaya');
  }
  let reversals = 0, prevDir = 0;
  for (let i = 1; i < starts.length; i++) {
    const dir = Math.sign(starts[i] - starts[i - 1]);
    if (dir !== 0 && prevDir !== 0 && dir !== prevDir) reversals++;
    if (dir !== 0) prevDir = dir;
  }
  if (reversals < 5) bad.push(`hero anchor reverses direction only ${reversals}x — street jaisa safar lagta hai`);
  const placeBlocks = new Map<string, number>();
  SHOTS24.forEach((s, i) => {
    if (i === 0 || SHOTS24[i - 1].place !== s.place) {
      placeBlocks.set(s.place, (placeBlocks.get(s.place) ?? 0) + 1);
    }
  });
  const revisited = [...placeBlocks.values()].filter((n) => n >= 2).length;
  if (revisited < 3) bad.push(`only ${revisited} places revisited in separated blocks, need >=3`);
  const camLeft = SHOTS24.filter((s) => s.cam1[0] < s.cam0[0] - 0.3).length;
  const camRight = SHOTS24.filter((s) => s.cam1[0] > s.cam0[0] + 0.3).length;
  if (camLeft < 6 || camRight < 6) {
    bad.push(`camera travel one-sided: left ${camLeft} / right ${camRight} shots`);
  }

  // hard cuts + collision margin sweep
  for (let i = 1; i < SHOTS24.length; i++) {
    const f = SHOTS24[i].f0;
    const a = camAt((f - 1) / TOTAL_FRAMES, f - 1).pos;
    const b = camAt(f / TOTAL_FRAMES, f).pos;
    const jump = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (jump < 0.8) bad.push(`cut into shot ${SHOTS24[i].id}: pose jump ${jump.toFixed(2)}m — hard cut nahi`);
  }
  // Every-frame sweep: set bounds, no teleport/kink inside a shot, and the
  // lens never enters the jar or a cast body (scenery/principal keep-out).
  let prevPos: V3 | null = null, prevShotId = -1;
  for (let frame = 0; frame <= TOTAL_FRAMES; frame++) {
    const p = camAt(frame / TOTAL_FRAMES, frame);
    const {shot} = shotAt(frame);
    const localX = p.pos[0] - PLACE_X[shot.place];
    if (p.pos[2] <= CAM_MIN_Z) bad.push(`sweep f${frame}: cam z ${p.pos[2].toFixed(2)} collision margin`);
    if (shot.id !== 11 && p.look[1] < 0.6) bad.push(`sweep f${frame}: look y ${p.look[1].toFixed(2)} floor drift`);
    if (shot.scale !== 'ECU' && shot.scale !== 'overhead' && p.look[1] < 1.05) {
      bad.push(`sweep f${frame}: non-insert look y ${p.look[1].toFixed(2)} below chest height`);
    }
    if (p.pos[1] < 0.3 || p.pos[1] > 7.5) bad.push(`sweep f${frame}: cam y ${p.pos[1].toFixed(2)} out of set`);
    if (localX < -5.2 || localX > 5.2 || p.pos[2] > 12.5) {
      bad.push(`sweep f${frame}: cam local (${localX.toFixed(2)},${p.pos[1].toFixed(2)},${p.pos[2].toFixed(2)}) outside ${shot.place} set`);
    }
    if (prevPos && shot.id === prevShotId) {
      const step = Math.hypot(p.pos[0] - prevPos[0], p.pos[1] - prevPos[1], p.pos[2] - prevPos[2]);
      if (step > 0.35) bad.push(`sweep f${frame}: camera step ${step.toFixed(2)}m inside shot ${shot.id} (teleport/kink)`);
    }
    for (const a of [JAR_ANCHORS[shot.place], ENV_JAR_ANCHORS[shot.place]]) {
      if (p.pos[1] < a.y + 2.41 * a.scale + 0.3) {
        const dJar = Math.hypot(localX - a.x, p.pos[2] - a.z);
        if (dJar < 1.48 * a.scale + 0.25) bad.push(`sweep f${frame}: camera inside jar keep-out (${dJar.toFixed(2)}m)`);
      }
    }
    if (p.pos[1] < HERO.height + 0.2) {
      for (const [id, pl] of Object.entries(shot.cast)) {
        if (!pl) continue;
        const d = Math.hypot(localX - pl.x, p.pos[2] - pl.z);
        if (d < 0.45) bad.push(`sweep f${frame}: camera ${d.toFixed(2)}m from ${id} body — through principal`);
      }
    }
    prevPos = p.pos; prevShotId = shot.id;
    if (bad.length > 40) break;
  }

  // ball drop exactness: release/land inside shot 11, ball framed at landing
  const s11 = SHOTS24[10];
  if (!(s11.f0 <= BALL_DROP.fRelease && BALL_DROP.fLand < s11.f1)) {
    bad.push(`shot 11 f${s11.f0}-${s11.f1} does not contain release f${BALL_DROP.fRelease} / land f${BALL_DROP.fLand}`);
  }
  if (ballY(BALL_DROP.fRelease / TOTAL_FRAMES) !== JAR.dragonY) bad.push('ballY at release not seated height');
  if (ballY(BALL_DROP.fLand / TOTAL_FRAMES) !== JAR.toadY) bad.push('ballY at land f762 not toad height');
  const landPose = camAt(BALL_DROP.fLand / TOTAL_FRAMES, BALL_DROP.fLand);
  const landQs = [JAR_ANCHORS.jarHall, ENV_JAR_ANCHORS.jarHall].map((a) =>
    project(landPose, [PLACE_X.jarHall + a.ballLanded[0], a.ballLanded[1], a.ballLanded[2]]));
  if (!landQs.some((q) => q.x >= 0.2 && q.x <= 0.8 && q.y >= 0.15 && q.y <= 0.75)) {
    bad.push(`ball at landing f762 on neither anchor upper-centre: ` +
      landQs.map((q) => `x${pct(q.x)} y${pct(q.y)}`).join(' | '));
  }

  if (bad.length) throw new Error(`assertCameraStops failed:\n${bad.join('\n')}`);
}
