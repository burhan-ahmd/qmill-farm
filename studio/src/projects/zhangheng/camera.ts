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

import {PLACE_X, SHOTS24, shotAt} from './shots';
import type {PlaceId, ShotDef} from './shots';

export {PLACE_X, SHOTS24, shotAt};
export type {PlaceId, ShotDef};

export const TOTAL_FRAMES = 1770; // 59.0 s at 30 fps, measured soundtrack clock
export const FPS = 30;
export const ASPECT = 9 / 16;
export const HERO = {height: 1.68, headH: 0.48, headW: 0.46, width: 0.6, depth: 0.35, z: 0};
export const SAFE = {left: 0.06, right: 0.06, top: 0.08, bottom: 0.15};
export const MAX_HEAD = 0.48; // face CU head may reach 35-45% (crop allowed), never more
export const CAPTION_BAND = {top: 0.7, bottom: 0.85, left: 0.22, right: 0.78};
export const MIN_SIGN_H = 0.06;
export const MIN_HERO_H = 0.05; // EWS hero ~5-8% is deliberate contrast now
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
  WORKSHOP: {text: 'BRONZE WORKSHOP', center: [PLACE_X.workshop, 3.6, -6.5], size: [5.2, 1.3]},
  LINGTAI: {text: 'LINGTAI', center: [PLACE_X.jarHall, 3.6, -6.5], size: [4.6, 1.3]},
  MARKET: {text: 'MARKET', center: [PLACE_X.market, 3.6, -6.5], size: [4.6, 1.3]},
  WESTGATE: {text: 'WEST GATE', center: [PLACE_X.westGate, 3.8, -6.5], size: [4.6, 1.3]},
};
export const CITY_BOX = {halfW: 6.2, height: 5.6, z: -7} as const;

/**
 * Jar geometry, LOCAL to each place that has one (palace / workshop / jarHall /
 * terrace): jar centre local x = 0, z = -0.6, 2.15 tall incl. plinth. The WEST
 * dragon's ball is the one that drops: seated (-0.78, 1.72, -0.15), resting in
 * the west toad (-0.78, 0.62, -0.15). World x = PLACE_X[place] + local x.
 */
export const JAR = {
  dx: 0, z: -0.6, height: 2.15, width: 1.55, depth: 1.55,
  dragonY: 1.72, // ball seated in the west dragon's jaws
  toadY: 0.62, // ball resting in the west toad's mouth
  ballDX: -0.78, ballR: 0.11, // ball local x = ballDX, z = JAR.z + 0.45
} as const;
export const SET_PIECES = {
  jar: 'per place: centre local [0, 0, -0.6], plinth top y=0.35, body to y=2.15; west dragon jaw local [-0.78, 1.72, -0.15], west toad mouth [-0.78, 0.62, -0.15]',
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
  return PLACE_X[shot.place] + JAR.dx;
}
/** Compat shim: current shot's messenger anchor x, else the place anchor. */
export function messengerX(u: number): number {
  const {shot} = shotAt(clamp01(u) * TOTAL_FRAMES);
  return PLACE_X[shot.place] + (shot.cast.messenger?.x ?? 0);
}
export const MESSENGER = {height: 2.3, width: 2.2, depth: 0.7, z: -0.3, headY: 1.95} as const; // horse + rider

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
  EWS: 0, 'EWS-WS': 1, WS: 2, 'WS-MS': 5, MS: 9, CU: 14, ECU: 16, overhead: 16,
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
  if (shot.id === 11) {
    // Ball-drop plunge: look rides the falling ball (offset below it so the
    // ball sits upper-frame, clear of captions); camera height follows the
    // fall, so the landing frame f762 is framed exactly on the CLANG.
    const by = ballY(f / TOTAL_FRAMES);
    const fall = (JAR.dragonY - by) / (JAR.dragonY - JAR.toadY); // 0 seated -> 1 landed
    look[1] = by - 0.14;
    pos[1] = lerp(shot.cam0[1], shot.cam1[1], Math.max(k * 0.3, fall));
  }
  // Creeping push toward the look point (camera never sits still, even where
  // the smootherstep eases out), capped so the collision margin holds.
  const creep = 0.045 * (1 - Math.exp(-3 * t01));
  pos[0] += (look[0] - pos[0]) * creep;
  pos[1] += (look[1] - pos[1]) * creep;
  pos[2] += (look[2] - pos[2]) * creep;
  if (pos[2] < CAM_MIN_Z + 0.06) pos[2] = CAM_MIN_Z + 0.06;
  if (pos[1] < 0.32) pos[1] = 0.32;
  const focus = Math.hypot(pos[0] - look[0], pos[1] - look[1], pos[2] - look[2]);
  return {pos, look, fov: lerp(shot.fov0, shot.fov1, k), cInf: CINF[shot.scale] ?? 6, focus};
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
const HEAD_BAND: Record<string, [number, number]> = {
  EWS: [0.018, 0.045], 'EWS-WS': [0.028, 0.07], WS: [0.04, 0.085],
  'WS-MS': [0.045, 0.12], MS: [0.08, 0.19], CU: [0.24, 0.48],
};
const INSERT_BAND: [number, number] = [0.34, 0.95];
const isInsert = (s: ShotDef) => s.scale === 'ECU' || s.scale === 'overhead';
const headCenterY = (id: string) => (id === 'messenger' ? MESSENGER.headY : HERO.height - HERO.headH / 2);

type Sample = {t: number; frac: number; cx: number; cy: number; box: Box; who: string};
/** Principal subject at progress t: cast head nearest the upper-centre of
 *  frame (foreground shoulders at the edge never win), or the insert subject
 *  box centred just above the look point. */
function subjectSample(shot: ShotDef, t: number): Sample {
  const frame = shot.f0 + t * (shot.f1 - shot.f0) - (t >= 1 ? 0.001 : 0);
  const p = camAt(frame / TOTAL_FRAMES, frame);
  if (isInsert(shot)) {
    const c: V3 = [p.look[0], p.look[1] + 0.16, p.look[2]];
    const box = boxBounds(p, c, 0.7, 0.7, 0.3);
    const q = project(p, c);
    return {t, frac: box.maxY - box.minY, cx: q.x, cy: q.y, box, who: 'insert'};
  }
  let best: Sample | null = null;
  for (const [id, pl] of Object.entries(shot.cast)) {
    if (!pl) continue;
    const c: V3 = [PLACE_X[shot.place] + pl.x, headCenterY(id), pl.z];
    const q = project(p, c);
    if (q.depth <= 0.3 || q.x < -0.2 || q.x > 1.2 || q.y < -0.2 || q.y > 1.1) continue;
    const box = boxBounds(p, c, HERO.headW, HERO.headH, HERO.depth);
    const score = Math.hypot(q.x - 0.5, q.y - 0.38);
    if (!best || score < Math.hypot(best.cx - 0.5, best.cy - 0.38)) {
      best = {t, frac: box.maxY - box.minY, cx: q.x, cy: q.y, box, who: id};
    }
  }
  if (!best) throw new Error(`shot ${shot.id}: no cast head in frame at t=${t}`);
  return best;
}
const SAMPLE_T = [0, 0.25, 0.5, 0.75, 1];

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
 * - right-walk ZERO: hero anchor constant within every shot and the shot-start
 *   sequence is not monotonic (places revisit; nobody travels between places);
 * - scale variety: EWS/WS/MS/CU/ECU all present, no adjacent exact-scale repeat
 *   except the ball-drop climax (shots 10-11);
 * - real 3D geometry: cam0->cam1 moves in x, y AND z every shot; move keywords
 *   plunge/orbit/crane/low/overhead/over-shoulder/insert all covered; hard-cut
 *   pose jump at every boundary; cam z > 1.2 collision margin every frame;
 * - head-size band per scale (insert-subject band for ECU/overhead) attained
 *   inside the shot, median sample within a broad envelope of the band;
 * - caption safety: subject centre in the upper frame, head/insert box clear
 *   of the caption band at the in-band sample;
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
    if (d[0] < 0.3 || d[1] < 0.22 || d[2] < 0.3) {
      bad.push(`shot ${s.id}: cam delta xyz=${d.map((v) => v.toFixed(2)).join('/')} — teeno axes move nahi`);
    }
    if (s.cam0[2] <= CAM_MIN_Z || s.cam1[2] <= CAM_MIN_Z) bad.push(`shot ${s.id}: cam z collision margin`);
    if (s.fov0 < 34 || s.fov0 > 70 || s.fov1 < 34 || s.fov1 > 70 || Math.abs(s.fov1 - s.fov0) > 8) {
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
      if (pick.cy > 0.62 || pick.cx < 0.12 || pick.cx > 0.88) {
        bad.push(`shot ${s.id}: subject centre x${pct(pick.cx)} y${pct(pick.cy)} not upper-frame`);
      }
      const boxLimit = isInsert(s) ? 0.8 : CAPTION_BAND.top + 0.02;
      if (pick.box.maxY > boxLimit) {
        bad.push(`shot ${s.id}: subject box bottom ${pct(pick.box.maxY)} into caption band`);
      }
    }
    const median = [...samples].sort((a, b) => a.frac - b.frac)[2].frac;
    if (median < band[0] * 0.5 || median > band[1] * 1.7) {
      bad.push(`shot ${s.id} ${s.scale}: median subject ${pct(median)} far outside band ${pct(band[0])}-${pct(band[1])}`);
    }
  });

  // places + cast coverage
  const places = new Set(SHOTS24.map((s) => s.place));
  if (places.size !== 6) bad.push(`only ${places.size}/6 places used`);
  const castUsed = new Set(SHOTS24.flatMap((s) => Object.keys(s.cast)));
  if (castUsed.size !== 12) bad.push(`only ${castUsed.size}/12 cast used: ${[...castUsed].join(',')}`);

  // scale variety + adjacent contrast (climax 10-11 excepted)
  const scales = SHOTS24.map((s) => s.scale);
  for (const need of ['EWS', 'WS', 'MS', 'CU', 'ECU']) {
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

  // right-walk ZERO: anchor constant inside a shot, sequence not monotonic
  const starts = SHOTS24.map((s) => heroX((s.f0 + 0.5) / TOTAL_FRAMES));
  for (const s of SHOTS24) {
    const a = heroX((s.f0 + 0.5) / TOTAL_FRAMES);
    const b = heroX((s.f0 + s.f1) / 2 / TOTAL_FRAMES);
    const c = heroX((s.f1 - 0.5) / TOTAL_FRAMES);
    if (a !== b || b !== c) bad.push(`shot ${s.id}: hero anchor moves inside the shot (travel!)`);
  }
  if (starts.every((x, i) => i === 0 || x >= starts[i - 1])) {
    bad.push('hero anchor sequence monotonic right — right-walk street wapas aa gaya');
  }

  // hard cuts + collision margin sweep
  for (let i = 1; i < SHOTS24.length; i++) {
    const f = SHOTS24[i].f0;
    const a = camAt((f - 1) / TOTAL_FRAMES, f - 1).pos;
    const b = camAt(f / TOTAL_FRAMES, f).pos;
    const jump = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (jump < 0.8) bad.push(`cut into shot ${SHOTS24[i].id}: pose jump ${jump.toFixed(2)}m — hard cut nahi`);
  }
  for (let frame = 0; frame <= TOTAL_FRAMES; frame += 2) {
    const p = camAt(frame / TOTAL_FRAMES, frame);
    if (p.pos[2] <= CAM_MIN_Z) bad.push(`sweep f${frame}: cam z ${p.pos[2].toFixed(2)} collision margin`);
    if (p.pos[1] < 0.3 || p.pos[1] > 7.5) bad.push(`sweep f${frame}: cam y ${p.pos[1].toFixed(2)} out of set`);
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
  const ballQ = project(landPose, [PLACE_X.jarHall + JAR.ballDX, JAR.toadY, JAR.z + 0.45]);
  if (ballQ.x < 0.2 || ballQ.x > 0.8 || ballQ.y < 0.15 || ballQ.y > 0.68) {
    bad.push(`ball at landing f762 x${pct(ballQ.x)} y${pct(ballQ.y)} not upper-centre`);
  }

  if (bad.length) throw new Error(`assertCameraStops failed:\n${bad.join('\n')}`);
}
