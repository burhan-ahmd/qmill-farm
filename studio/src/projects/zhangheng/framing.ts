// Zhang Heng — framing checks for a vertical short (adapted from eratosthenes/framing.ts,
// same API; jar/drop helpers appended at the end).
// Framing checks for a vertical short: safe area, head size, cut-off foreground blobs.
// Pure three.js maths, no rendering. Run it per shot, on the first, middle and last frame, BEFORE rendering stills:
//
//   import {checkShot} from './framing';
//   const problems = checkShot(camera, [
//     {name: 'hero',   obj: heroGroup,  role: 'must-fit'},   // whole body + props must sit inside the safe area
//     {name: 'heroHead', obj: heroHead, role: 'head'},       // head height <= 30 % of the frame
//     {name: 'pillar', obj: pillar,     role: 'foreground'}, // may be cut by the edge, but not a huge blob
//   ]);
//   if (problems.length) throw new Error(problems.join('\n'));
//
// y is measured from the TOP of the frame (0 = top, 1 = bottom), x from the left.
import * as THREE from 'three';

/** Fractions of the frame that must stay free: platform UI at the bottom, captions, rounded screen corners. */
export const SAFE = {left: 0.06, right: 0.06, top: 0.08, bottom: 0.15};
/**
 * Caption band (v5 agent11 sync with captions.tsx / camera.ts): word captions
 * are 112 px centred at centreY 1568 = 81.7 % of frame height, real ink
 * ~y 0.791-0.834, widest word x 0.155-0.845. top 0.775 is the guard line
 * ~30 px above worst-case ink (rise + pop included): faces and readable
 * props must end above it. checkCaptionClear() enforces it on stills.
 */
export const CAPTION_BAND = {top: 0.775, bottom: 0.845, left: 0.15, right: 0.85};
export const MAX_HEAD_HEIGHT = 0.3; // fraction of frame height (one-shot reaction gags may use 0.4 via Item.maxHead)
export const MIN_HEAD_HEIGHT = 0.015; // below this a declared head is unreadable, not 'wide-shot atmosphere'
export const MAX_FOREGROUND_AREA = 0.25; // fraction of frame area for a cut-off foreground prop

export type Bounds = {minX: number; maxX: number; minY: number; maxY: number; behind: boolean};
export type Role = 'must-fit' | 'head' | 'foreground';
export type Item = {name: string; obj: THREE.Object3D; role: Role; maxHead?: number; minHead?: number};

const _box = new THREE.Box3();
const _v = new THREE.Vector3();

/** Screen-space bounds of an object's world bounding box, as fractions of the frame. */
export function screenBounds(obj: THREE.Object3D, camera: THREE.Camera): Bounds | null {
  camera.updateMatrixWorld(true);
  obj.updateWorldMatrix(true, true);
  _box.setFromObject(obj);
  if (_box.isEmpty()) return null;
  const {min, max} = _box;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  let behind = false;
  for (let i = 0; i < 8; i++) {
    _v.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z);
    // camera space: points in front of the camera have negative z
    const zc = _v.clone().applyMatrix4(camera.matrixWorldInverse).z;
    if (zc >= -0.01) {
      behind = true;
      continue;
    }
    _v.project(camera);
    const x = (_v.x + 1) / 2;
    const y = (1 - _v.y) / 2;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  if (!isFinite(minX)) return {minX: 0, maxX: 1, minY: 0, maxY: 1, behind: true};
  return {minX, maxX, minY, maxY, behind};
}

const pct = (n: number) => `${(n * 100).toFixed(1)} %`;

/** Returns a list of human-readable problems for one camera pose. Empty list = the shot passes. */
export function checkShot(camera: THREE.Camera, items: Item[], safe = SAFE): string[] {
  const out: string[] = [];
  for (const it of items) {
    const b = screenBounds(it.obj, camera);
    if (!b) { out.push(`${it.name}: empty or missing object`); continue; }
    const w = b.maxX - b.minX, h = b.maxY - b.minY;
    if (it.role === 'must-fit') {
      if (b.behind) out.push(`${it.name}: part of it is behind the camera`);
      const sides: string[] = [];
      if (b.minX < safe.left) sides.push(`left (${pct(b.minX)} < ${pct(safe.left)})`);
      if (b.maxX > 1 - safe.right) sides.push(`right (${pct(b.maxX)} > ${pct(1 - safe.right)})`);
      if (b.minY < safe.top) sides.push(`top (${pct(b.minY)} < ${pct(safe.top)})`);
      if (b.maxY > 1 - safe.bottom) sides.push(`bottom (${pct(b.maxY)} > ${pct(1 - safe.bottom)})`);
      if (sides.length) out.push(`${it.name}: outside the safe area at ${sides.join(', ')}`);
    } else if (it.role === 'head') {
      const max = it.maxHead ?? MAX_HEAD_HEIGHT;
      const min = it.minHead ?? MIN_HEAD_HEIGHT;
      if (b.behind) out.push(`${it.name}: head is behind the camera`);
      if (h > max) out.push(`${it.name}: head is ${pct(h)} of the frame height, max ${pct(max)}`);
      if (h < min) out.push(`${it.name}: head is ${pct(h)} of the frame height, min ${pct(min)} — too small to read`);
      if (b.minX < 0.02 || b.maxX > 0.98 || b.minY < 0.03 || b.maxY > 0.85)
        out.push(`${it.name}: head cropped/too close to edge x${pct(b.minX)}-${pct(b.maxX)} y${pct(b.minY)}-${pct(b.maxY)} (band x2-98% y3-85%)`);
    } else {
      const cut = b.minX < 0 || b.maxX > 1 || b.minY < 0 || b.maxY > 1;
      const vis = Math.max(0, Math.min(1, b.maxX) - Math.max(0, b.minX)) * Math.max(0, Math.min(1, b.maxY) - Math.max(0, b.minY));
      if (b.behind) out.push(`${it.name}: foreground prop is behind or inside the lens`);
      else if (cut && vis > MAX_FOREGROUND_AREA) out.push(`${it.name}: cut-off foreground blob covering ${pct(vis)} of the frame (${pct(w)} x ${pct(h)})`);
    }
  }
  return out;
}

/** A face or readable prop must not sit behind the word captions. */
export function checkCaptionClear(camera: THREE.Camera, items: {name: string; obj: THREE.Object3D}[]): string[] {
  const out: string[] = [];
  for (const it of items) {
    const b = screenBounds(it.obj, camera);
    if (!b) { out.push(`${it.name}: empty or missing object (caption-clear unchecked is not a pass)`); continue; }
    if (b.behind) { out.push(`${it.name}: behind the camera (caption-clear unchecked is not a pass)`); continue; }
    const inBandY = b.maxY > CAPTION_BAND.top && b.minY < CAPTION_BAND.bottom;
    const inBandX = b.maxX > CAPTION_BAND.left && b.minX < CAPTION_BAND.right;
    if (inBandY && inBandX) {
      out.push(`${it.name}: overlaps the caption band (y ${pct(b.minY)}-${pct(b.maxY)}); ` +
               `raise the look target or pull back so it sits above ${pct(CAPTION_BAND.top)}`);
    }
  }
  return out;
}

/* ===================================================================
 * Physical truth
 *
 * The safe-area check above only looks at what you hand it, so a shot
 * can pass it and still be wrong: a sign cropped because nobody listed
 * it, a painting drawn behind the body that carries it, a crowd facing
 * away from the thing the narrator says they are staring at.
 *
 * These checks make those failures loud. Declare what a shot claims is
 * true, and checkScene throws when the geometry disagrees.
 * =================================================================== */

/** Default facing axis: characters in this template are built looking down +Z. */
export const FORWARD = new THREE.Vector3(0, 0, 1);
export const MAX_FACING_ANGLE = 35;   // degrees off-target before a look reads as "not looking"
export const MAX_AIM_ANGLE = 6;       // a barrel is unforgiving: a few degrees is a visible miss
export const MIN_READABLE_HEIGHT = 0.10; // a prop whose text must be read, as a share of frame height

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _q = new THREE.Quaternion();

/** World position of an object (or of a bare Vector3 target, returned as-is). */
function worldPos(t: THREE.Object3D | THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
  if (t instanceof THREE.Vector3) return out.copy(t);
  t.updateWorldMatrix(true, false);
  return out.setFromMatrixPosition(t.matrixWorld);
}

/** Distance in front of the camera. Larger = further away. */
export function depth(obj: THREE.Object3D | THREE.Vector3, camera: THREE.Camera): number {
  camera.updateMatrixWorld(true);
  worldPos(obj, _a);
  return -_a.applyMatrix4(camera.matrixWorldInverse).z;
}

/**
 * Angle in degrees between where `obj` points and where `target` is.
 * `flat` ignores height, which is what you want for a character turning on
 * the spot; leave it off for a gun, a telescope or a pointing arm.
 */
export function offTarget(
  obj: THREE.Object3D,
  target: THREE.Object3D | THREE.Vector3,
  forward: THREE.Vector3 = FORWARD,
  flat = true,
): number {
  obj.updateWorldMatrix(true, false);
  obj.getWorldQuaternion(_q);
  const f = _a.copy(forward).applyQuaternion(_q);
  const to = worldPos(target, _b).sub(obj.getWorldPosition(new THREE.Vector3()));
  if (flat) { f.y = 0; to.y = 0; }
  if (f.lengthSq() < 1e-9 || to.lengthSq() < 1e-9) return 180;
  return THREE.MathUtils.radToDeg(f.normalize().angleTo(to.normalize()));
}

export type FacingItem = {
  name: string; obj: THREE.Object3D; target: THREE.Object3D | THREE.Vector3;
  forward?: THREE.Vector3; maxAngle?: number; flat?: boolean;
};
export type HeldItem = {
  name: string; prop: THREE.Object3D; hand: THREE.Object3D; body: THREE.Object3D;
  maxGap?: number; clearance?: number;
};
export type ReadItem = {name: string; obj: THREE.Object3D; minHeight?: number; minWidth?: number};

/** Every character who the script says is looking at something must be looking at it. */
export function checkFacing(items: FacingItem[]): string[] {
  const out: string[] = [];
  for (const it of items) {
    const max = it.maxAngle ?? MAX_FACING_ANGLE;
    const a = offTarget(it.obj, it.target, it.forward ?? FORWARD, it.flat ?? true);
    if (a > max) {
      out.push(`${it.name}: facing ${a.toFixed(0)} deg away from what it should be looking at ` +
               `(allowed ${max}). ${a > 120 ? 'It has its back to it.' : 'Turn it with lookAt.'}`);
    }
  }
  return out;
}

/** A gun, a pointing arm or a telescope must line up with what it is aimed at. */
export function checkAim(items: FacingItem[]): string[] {
  return checkFacing(items.map((it) => ({
    ...it,
    maxAngle: it.maxAngle ?? MAX_AIM_ANGLE,
    flat: it.flat ?? false,
  }))).map((m) => m.replace('facing', 'aimed'));
}

/**
 * A carried prop must sit in the hand and in FRONT of the body.
 *
 * The usual bug is a painting or a sign that is positioned at the character
 * but left at the body's own depth, so the torso draws over it and it reads
 * as being inside the character rather than held.
 */
export function checkHeld(camera: THREE.Camera, items: HeldItem[]): string[] {
  const out: string[] = [];
  for (const it of items) {
    const gap = worldPos(it.prop, _a).distanceTo(worldPos(it.hand, _b));
    const max = it.maxGap ?? 0.35;
    if (gap > max) {
      out.push(`${it.name}: ${gap.toFixed(2)} away from the hand (allowed ${max}). ` +
               `Parent it to the hand instead of placing it in world space.`);
    }
    const clear = it.clearance ?? 0.05;
    const dProp = depth(it.prop, camera);
    const dBody = depth(it.body, camera);
    if (dProp > dBody - clear) {
      out.push(`${it.name}: ${(dProp - dBody).toFixed(2)} BEHIND the body in camera space, so the ` +
               `body draws over it. Push it toward the camera until it clears the torso.`);
    }
  }
  return out;
}

/** A prop the viewer is meant to READ must be whole, inside the safe area and big enough. */
export function checkReadable(camera: THREE.Camera, items: ReadItem[], safe = SAFE): string[] {
  const out: string[] = [];
  for (const it of items) {
    const b = screenBounds(it.obj, camera);
    if (!b) { out.push(`${it.name}: empty or missing object`); continue; }
    if (b.behind) { out.push(`${it.name}: must be read, but part of it is behind the camera`); continue; }
    const min = it.minHeight ?? MIN_READABLE_HEIGHT;
    const h = b.maxY - b.minY;
    const cut: string[] = [];
    if (b.minX < safe.left) cut.push('left');
    if (b.maxX > 1 - safe.right) cut.push('right');
    if (b.minY < safe.top) cut.push('top');
    if (b.maxY > 1 - safe.bottom) cut.push('bottom');
    if (cut.length) {
      out.push(`${it.name}: must be read, but it runs past the ${cut.join(' and ')} of the safe area. ` +
               `Pull the camera back or move the prop; do not shrink the text.`);
    }
    if (h < min) {
      out.push(`${it.name}: must be read, but it is only ${pct(h)} of the frame height (min ${pct(min)}).`);
    }
    if (it.minWidth !== undefined && b.maxX - b.minX < it.minWidth) {
      out.push(`${it.name}: must be read, but it is only ${pct(b.maxX - b.minX)} of the frame width (min ${pct(it.minWidth)}).`);
    }
    if (b.maxY > CAPTION_BAND.top && b.minY < CAPTION_BAND.bottom &&
        b.maxX > CAPTION_BAND.left && b.minX < CAPTION_BAND.right) {
      out.push(`${it.name}: must be read, but it overlaps the caption band y${pct(b.minY)}-${pct(b.maxY)}.`);
    }
  }
  return out;
}

export type Scene = {
  camera: THREE.Camera;
  items?: Item[];
  facing?: FacingItem[];
  aim?: FacingItem[];
  held?: HeldItem[];
  read?: ReadItem[];
  safe?: typeof SAFE;
};

/** Every check for one shot. Returns a list of problems; empty means it passes. */
export function checkScene(s: Scene): string[] {
  return [
    ...checkShot(s.camera, s.items ?? [], s.safe ?? SAFE),
    ...checkCaptionClear(s.camera, [
      ...(s.items ?? []).filter((i) => i.role === 'head').map((i) => ({name: i.name, obj: i.obj})),
      ...(s.read ?? []).map((i) => ({name: i.name, obj: i.obj})),
    ]),
    ...checkFacing(s.facing ?? []),
    ...checkAim(s.aim ?? []),
    ...checkHeld(s.camera, s.held ?? []),
    ...checkReadable(s.camera, s.read ?? [], s.safe ?? SAFE),
  ];
}

/** Same, but stops the build. Use this in the shot setup so a bad shot never renders. */
export function assertScene(shot: string | number, s: Scene): void {
  const problems = checkScene(s);
  if (problems.length) {
    throw new Error(`Shot ${shot} fails the stage check:\n  - ${problems.join('\n  - ')}`);
  }
}

/* ------------------------------------------------------------------ *
 * Text that cannot overflow the thing it is printed on.
 * ------------------------------------------------------------------ */

export type FittedText = {px: number; lines: string[]; lineHeight: number};

/**
 * Largest font size at which `text` fits a box, wrapped onto at most `maxLines`.
 *
 * Draw sign, label and document text through this. Choosing a size by eye is
 * what produces "10,000 ROUNDS" running off the end of the sign: it fits the
 * word the author tested and overflows the next one.
 */
export function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxHeight: number,
  opts: {font?: string; startPx?: number; minPx?: number; maxLines?: number; lineGap?: number} = {},
): FittedText {
  const family = opts.font ?? 'bold {px}px sans-serif';
  const minPx = opts.minPx ?? 6;
  const maxLines = opts.maxLines ?? 2;
  const lineGap = opts.lineGap ?? 1.15;
  const words = text.split(/\s+/).filter(Boolean);

  for (let px = Math.floor(opts.startPx ?? maxHeight); px >= minPx; px--) {
    ctx.font = family.replace('{px}', String(px));
    const lines: string[] = [];
    let cur = '';
    let ok = true;
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(next).width <= maxWidth) { cur = next; continue; }
      if (!cur) { ok = false; break; }          // one word is wider than the box
      lines.push(cur);
      cur = w;
    }
    if (cur) lines.push(cur);
    if (!ok || lines.length > maxLines) continue;
    if (lines.length * px * lineGap > maxHeight) continue;
    return {px, lines, lineHeight: px * lineGap};
  }
  return {px: minPx, lines: [text], lineHeight: minPx * lineGap};
}

/**
 * Draw text centred inside a box, shrunk until it fits with a margin.
 * `margin` is a fraction of the box, per side.
 */
export function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number, y: number, w: number, h: number,
  opts: {font?: string; fill?: string; margin?: number; maxLines?: number; lineGap?: number} = {},
): FittedText {
  const m = opts.margin ?? 0.08;
  const bw = w * (1 - 2 * m);
  const bh = h * (1 - 2 * m);
  const fitted = fitText(ctx, text, bw, bh, {
    font: opts.font, maxLines: opts.maxLines, lineGap: opts.lineGap, startPx: bh,
  });
  ctx.font = (opts.font ?? 'bold {px}px sans-serif').replace('{px}', String(fitted.px));
  ctx.fillStyle = opts.fill ?? '#1a1a1a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const total = fitted.lines.length * fitted.lineHeight;
  let ly = y + h / 2 - total / 2 + fitted.lineHeight / 2;
  for (const line of fitted.lines) {
    ctx.fillText(line, x + w / 2, ly);
    ly += fitted.lineHeight;
  }
  return fitted;
}

/* ===================================================================
 * Zhang Heng additions: station anchors + hero-jar drop-path framing.
 * Station x positions are the task/SCRIPT.md lock (palace 0, workshop 16,
 * jar hall 32, market 48, gate road 64). CAMERA.md's different station
 * naming is superseded for environment purposes — see ENVIRONMENT.md.
 * =================================================================== */
export const STATION_ANCHORS = {
  palace: 0, workshop: 16, jarHall: 32, market: 48, gate: 64,
} as const;
export type StationAnchor = keyof typeof STATION_ANCHORS;
/** CAMERA.md action-safe: story-critical inside x 8-92%, y 12-82% of frame. */
export const ACTION_SAFE = {left: 0.08, right: 0.08, top: 0.12, bottom: 0.18};
/** Vessel zone (CAMERA.md §3): body y 45-68%, dragons ~42%, toads ~66%. */
export const JAR_ZONE = {top: 0.38, bottom: 0.72, left: 0.14, right: 0.86};

/**
 * The ball-drop column (dragon mouth -> ball -> toad mouth -> direction
 * plate) must read whole inside action-safe: check the jar group as
 * must-fit with the tighter ACTION_SAFE, plus readable height for the jar.
 */
export function checkJarDrop(camera: THREE.Camera, jar: THREE.Object3D, name = 'bronzeJar'): string[] {
  return [
    ...checkShot(camera, [{name, obj: jar, role: 'must-fit'}], ACTION_SAFE),
    ...checkReadable(camera, [{name: `${name} (drop column)`, obj: jar, minHeight: 0.28}], ACTION_SAFE),
  ];
}

/** Foreground parallax discipline: edge occluders only, never centre-frame. */
export function checkForegroundEdge(camera: THREE.Camera, items: {name: string; obj: THREE.Object3D}[]): string[] {
  const out = checkShot(camera, items.map((it) => ({...it, role: 'foreground' as Role})));
  for (const it of items) {
    const b = screenBounds(it.obj, camera);
    if (!b || b.behind) continue;
    const cx = (b.minX + b.maxX) / 2;
    if (cx > 0.24 && cx < 0.76 && b.maxY > 0.20 && b.minY < 0.85)
      out.push(`${it.name}: foreground occluder sits centre-frame (cx ${pct(cx)}); ` +
               `parallax elements live at the frame edges only, never over a face or the jar.`);
  }
  return out;
}

/* ===================================================================
 * REDESIGN QA GATES G1-G8 (REDESIGN_QA.md) — pure maths, no rendering.
 *
 * runRedesignQA(input) takes plain data (camera poses as a function of
 * frame, declared subjects as analytic AABBs, colliders/signs as boxes)
 * and returns a report object; it never throws and never renders.
 * qaInputFromShots() adapts the SHOT_CONTRACT.md ShotDef shape to that
 * input without importing shots.ts, so this file stays decoupled from
 * whichever agent owns the shot table / camera / environment.
 *
 * Honesty rules:
 * - Every shot is judged at its first, exact-middle and last frame
 *   (checkpoints) for crop / head size / body size / slab / hidden /
 *   sign; head crop+size and face also run on the sampled stride, and
 *   collision + variety sweep every frame. sampleStep can only ADD
 *   samples between checkpoints, never remove a checkpoint.
 * - A gate whose data was not supplied (no colliders, no signs, no
 *   faceYaw) reports status 'skip' with the reason — never a fake PASS.
 *   SKIP is justified only by missing declared data (named in notes);
 *   a checked-and-failed gate is FAIL, and partial coverage (e.g.
 *   colliders for only some places) is SKIP, not PASS.
 * - Approximations are stated in the report notes: characters are AABBs
 *   (card rig), occlusion is segment-vs-AABB (not mesh raycast), the
 *   empty-slab number is a bounds-grid estimate, and the adapter's
 *   camera interpolation is smootherstep unless cameraAtOf is supplied
 *   (pass the real camAt for exact numbers).
 * - Scale reconciliation with REDESIGN_SHOTS.md: EWS principals are
 *   intentionally tiny (5-8%) and CU/ECU heads may crop, so G2/G3 bands
 *   are per-scale; the strict nobody-hidden / witness rules apply to
 *   EWS/WS/MW/MS group framing, not to CU/ECU depth layering where
 *   foreground occlusion is the point.
 * - Intentional exceptions go in shot.allow [{gate, who, why}]; they are
 *   printed in report.allowlisted, never silently swallowed.
 * =================================================================== */

export type V3 = [number, number, number];
export type QACameraPose = {pos: V3; look: V3; fov: number};
export type QACollider = {name: string; min: V3; max: V3; wipe?: boolean; place?: string};
export type QASign = {
  name: string; center: V3; size: [number, number];
  /** Board normal yaw in radians; 0 = facing +z (toward a frontal camera). */
  yaw?: number; hero?: boolean; place?: string; shotIds?: number[];
};
export type QASubjectRole = 'principal' | 'witness' | 'foreground' | 'background';
export type QASubject = {
  id: string; role: QASubjectRole;
  height?: number; width?: number; depth?: number; headH?: number; headW?: number;
  /** Feet-centre world position at a frame. */
  posAt: (frame: number) => V3;
  /** True face yaw in radians (body yaw + applyTurn residual), if known. */
  faceYawAt?: (frame: number) => number | undefined;
};
export type QAAllow = {
  gate: string; who?: string; why: string;
  /** Narrow to one check kind inside the gate (e.g. G4 'feet' but not 'slab',
   *  G5 'head-gap'/'body-overlap' but not 'world'/'occlusion'/'count'). */
  kind?: string;
  /** Documented numeric envelope: the allow only applies while the measured
   *  value stays inside [minValue, maxValue]; worse than documented = FAIL. */
  minValue?: number; maxValue?: number;
};
export type QAShot = {
  id: number; f0: number; f1: number; scale: string;
  name?: string; place?: string;
  cameraAt: (frame: number) => QACameraPose;
  subjects: QASubject[];
  signs?: QASign[];
  /** Extra world AABBs that count as slab coverage (props, FG dressing). Ground never counts. */
  coverBoxes?: {name: string; min: V3; max: V3}[];
  allow?: QAAllow[];
};
export type RedesignQAInput = {
  shots: QAShot[];
  colliders?: QACollider[];
  signs?: QASign[];
  fps?: number; aspect?: number;
  /** Sample stride for framing gates (collision/variety always sweep every frame). */
  sampleStep?: number;
};
export type QAGateStatus = 'pass' | 'fail' | 'skip';
export type QAGateResult = {
  id: string; name: string; status: QAGateStatus;
  problems: string[]; metrics: Record<string, number | string>; notes: string[];
};
export type RedesignQAReport = {
  ok: boolean; shots: number; frames: number;
  gates: QAGateResult[]; lines: string[]; allowlisted: string[];
};

export const QA_THRESHOLDS = {
  collisionMargin: 0.5, cameraFloorY: 0.35, maxCameraStep: 0.6, maxWipeFrames: 12,
  principalHeadBand: {l: 0.05, r: 0.95, t: 0.06, b: 0.78},
  witnessHeadBand: {l: 0.03, r: 0.97, t: 0.04, b: 0.83},
  /** Named-cast body side/top crop band in strict scales (feet may reach the caption zone). */
  bodyCropBand: {l: 0.01, r: 0.99, t: 0.02},
  /** CU/ECU principal head: centre band + minimum visible head width. */
  cuHeadCentre: {l: 0.08, r: 0.92, t: 0.08, b: 0.72}, cuHeadVisibleMin: 0.75,
  /** Principal body-height bands by scale (CU is judged on head height: body may crop).
   *  Transitional labels (EWS-WS, WS-MS) get their own in-between bands, never the looser end. */
  sizeBands: {
    EWS: [0.05, 0.14], 'EWS-WS': [0.08, 0.24], WS: [0.18, 0.32], 'WS-MS': [0.22, 0.45],
    MW: [0.26, 0.40], MS: [0.32, 0.55], CU: [0.16, 0.40], ECU: [0, 1],
  } as Record<string, [number, number]>,
  /** Principal HEAD height min/max by scale (CU band replaces the old loose 20-50%). */
  headBands: {
    EWS: [0.015, 0.06], 'EWS-WS': [0.025, 0.085], WS: [0.035, 0.11], 'WS-MS': [0.045, 0.14],
    MW: [0.05, 0.15], MS: [0.07, 0.20], CU: [0.16, 0.40], ECU: [0, 0.48],
  } as Record<string, [number, number]>,
  witnessHeadBands: {
    EWS: [0.012, 0.07], 'EWS-WS': [0.02, 0.09], WS: [0.03, 0.13], 'WS-MS': [0.04, 0.16],
    MW: [0.04, 0.17], MS: [0.055, 0.22], CU: [0.03, 0.30], ECU: [0, 0.48],
  } as Record<string, [number, number]>,
  witnessMinH: {
    EWS: 0.04, 'EWS-WS': 0.07, WS: 0.11, 'WS-MS': 0.14, MW: 0.15, MS: 0.18, CU: 0, ECU: 0,
  } as Record<string, number>,
  /** Empty-slab maxima, lowered: dressing/FG must cover the ground, not captions. */
  slabMax: {
    EWS: 0.08, 'EWS-WS': 0.08, WS: 0.08, 'WS-MS': 0.10, MW: 0.10, MS: 0.12, CU: 0.12, ECU: 0.20,
  } as Record<string, number>,
  feetBandWS: [0.68, 0.84] as [number, number],
  headGapWidths: 0.45, bodyOverlapMax: 0.18, castWorldOverlapM: 0.10,
  facePrincipalHoldDeg: 35, facePrincipalMaxDeg: 50, faceWitnessMaxDeg: 55, faceNeverDeg: 90,
  faceTurnBeatDeg: 22, faceTurnBeatFrames: 12,
  signHeroMinH: 0.065, signHeroMinW: 0.32, signHeroMaxH: 0.20, signHeroMaxW: 0.85,
  signMaxNormalDeg: 25, signSecondaryMinH: 0.025,
  locoSpeed: 0.35,
} as const;

/**
 * Documented per-shot allowlist (v5 agent06, shot 13 market WS-MS). The
 * global thresholds above are NOT weakened: feetBandWS 0.68-0.84,
 * headGapWidths 0.45 and bodyOverlapMax 0.18 still judge every other shot.
 * Shot 13's v5 framing (low camera, look up at sign/awnings, 5 cast at body
 * h 20-34%) puts principal feet at y 0.929-0.970 by design — slab <8% is
 * mathematically impossible with feet <=0.84 (slab >= 1-feetY ~16%), and the
 * empty-slab grid (3.1-7.3%) stays the real G4 gate. Likewise 5 cast across
 * 9:16 at that size cannot reach 0.45 head-width gaps (7000-sample search,
 * agent06: gaps 0.15-0.40, worst body overlap 20%); heads are
 * depth-staggered and no head centre is occluded — stills f873/f910/f947
 * must confirm no face is actually hidden. Each entry is kind-scoped and
 * envelope-bounded: worse than the documented numbers still FAILS, and
 * every use is printed in report.allowlisted. qaInputFromShots applies this
 * by default (allowByShot overrides); qa-selftest.ts strict layer mirrors
 * the head-gap/body-overlap entries (its feet band already allows 1.02).
 */
export const DOCUMENTED_QA_ALLOWLIST: Record<number, QAAllow[]> = {
  13: [
    {gate: 'G4', kind: 'feet', minValue: 0.90, maxValue: 0.98,
     why: 'v5 agent06 shot13: feet y93-97% by design (low cam, look up); G4 slab grid 3-7% is the real gate'},
    {gate: 'G5', kind: 'head-gap', minValue: 0.10,
     why: 'v5 agent06 shot13: 5 cast across 9:16 at body h20-34%, gaps 0.15-0.40 head-widths (0.45 unreachable); depth-staggered, stills f873/f910/f947 verify no face hidden'},
    {gate: 'G5', kind: 'body-overlap', maxValue: 0.22,
     why: 'v5 agent06 shot13: worst body overlap 20% (marketWoman/scribeWoman) at the compacted 5-cast staging'},
  ],
};

/* ---------------------------------------------------------- pure maths */
const vsub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vdot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vcross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vlen = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const vnorm = (a: V3): V3 => { const l = vlen(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export type QAProjected = {x: number; y: number; depth: number; behind: boolean};
/** Project a world point to frame fractions (y from top). Pure maths, no three.js. */
export function qaProjectPoint(pose: QACameraPose, p: V3, aspect = 9 / 16): QAProjected {
  const fwd = vnorm(vsub(pose.look, pose.pos));
  const hint: V3 = Math.abs(fwd[1]) > 0.95 ? [0, 0, -1] : [0, 1, 0];
  const right = vnorm(vcross(fwd, hint));
  const up = vcross(right, fwd);
  const d = vsub(p, pose.pos);
  const depth = vdot(d, fwd);
  if (depth <= 0.01) return {x: 0.5, y: 0.5, depth, behind: true};
  const tanV = Math.tan((pose.fov * Math.PI) / 360);
  const tanH = tanV * aspect;
  return {
    x: 0.5 + 0.5 * vdot(d, right) / (depth * tanH),
    y: 0.5 - 0.5 * vdot(d, up) / (depth * tanV),
    depth, behind: false,
  };
}

/** Screen bounds of a world AABB (or corner list). behind=true if any corner is at/behind the lens. */
export function qaProjectBox(
  pose: QACameraPose, min: V3, max: V3, aspect = 9 / 16,
): Bounds & {depth: number} {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  let behind = false, depth = Infinity;
  for (let i = 0; i < 8; i++) {
    const c: V3 = [i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]];
    const q = qaProjectPoint(pose, c, aspect);
    if (q.behind) { behind = true; continue; }
    depth = Math.min(depth, q.depth);
    minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x);
    minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y);
  }
  if (!isFinite(minX)) return {minX: 0, maxX: 1, minY: 0, maxY: 1, behind: true, depth: 0};
  return {minX, maxX, minY, maxY, behind, depth};
}

function qaProjectCorners(pose: QACameraPose, corners: V3[], aspect: number): Bounds & {depth: number} {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  let behind = false, depth = Infinity;
  for (const c of corners) {
    const q = qaProjectPoint(pose, c, aspect);
    if (q.behind) { behind = true; continue; }
    depth = Math.min(depth, q.depth);
    minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x);
    minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y);
  }
  if (!isFinite(minX)) return {minX: 0, maxX: 1, minY: 0, maxY: 1, behind: true, depth: 0};
  return {minX, maxX, minY, maxY, behind, depth};
}

/** Segment vs AABB (slab test). Returns entry t in [0,1], or null. Box expanded by margin. */
export function qaSegmentHitsBox(a: V3, b: V3, min: V3, max: V3, margin = 0): number | null {
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 3; i++) {
    const d = b[i] - a[i], lo = min[i] - margin, hi = max[i] + margin;
    if (Math.abs(d) < 1e-9) { if (a[i] < lo || a[i] > hi) return null; continue; }
    let ta = (lo - a[i]) / d, tb = (hi - a[i]) / d;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    if (t0 > t1) return null;
  }
  return t0;
}

const pointBoxDist = (p: V3, min: V3, max: V3) => Math.hypot(
  Math.max(min[0] - p[0], 0, p[0] - max[0]),
  Math.max(min[1] - p[1], 0, p[1] - max[1]),
  Math.max(min[2] - p[2], 0, p[2] - max[2]));
const inBox = (p: V3, min: V3, max: V3, m = 0) =>
  p[0] >= min[0] - m && p[0] <= max[0] + m &&
  p[1] >= min[1] - m && p[1] <= max[1] + m &&
  p[2] >= min[2] - m && p[2] <= max[2] + m;

export type QAScale = 'EWS' | 'WS' | 'MW' | 'MS' | 'CU' | 'ECU';
/** Internal scale key: transitional labels and overhead inserts keep their own bands. */
type QAScaleKey = QAScale | 'EWS-WS' | 'WS-MS';
function qaScaleKey(scale: string): QAScaleKey {
  const s = scale.toUpperCase();
  if (s.includes('ECU') || s.includes('INSERT') || s.includes('OVERHEAD')) return 'ECU';
  if (s.includes('EWS') && s.includes('WS') && s.indexOf('WS') > s.indexOf('EWS') + 2) return 'EWS-WS';
  if (s.includes('WS-MS') || s.includes('WS/MS')) return 'WS-MS';
  if (s.includes('EWS')) return 'EWS';
  if (s.includes('MW')) return 'MW';
  if (s.includes('MS')) return 'MS';
  if (s.includes('CU')) return 'CU';
  return 'WS';
}
export function qaScale(scale: string): QAScale {
  const k = qaScaleKey(scale);
  return k === 'EWS-WS' ? 'EWS' : k === 'WS-MS' ? 'MS' : k;
}
const isStrictKey = (k: QAScaleKey) => k !== 'CU' && k !== 'ECU';

type SubjAt = {
  s: QASubject; pos: V3; bodyMin: V3; bodyMax: V3; headMin: V3; headMax: V3;
  body: Bounds & {depth: number}; head: Bounds & {depth: number};
};
function subjAt(s: QASubject, frame: number, pose: QACameraPose, aspect: number): SubjAt {
  const pos = s.posAt(frame);
  const h = s.height ?? 1.68, w = s.width ?? 0.6, d = s.depth ?? 0.35;
  const hh = s.headH ?? 0.48, hw = s.headW ?? 0.46;
  const bodyMin: V3 = [pos[0] - w / 2, pos[1], pos[2] - d / 2];
  const bodyMax: V3 = [pos[0] + w / 2, pos[1] + h, pos[2] + d / 2];
  const headMin: V3 = [pos[0] - hw / 2, pos[1] + h - hh, pos[2] - d / 2];
  const headMax: V3 = [pos[0] + hw / 2, pos[1] + h, pos[2] + d / 2];
  return {
    s, pos, bodyMin, bodyMax, headMin, headMax,
    body: qaProjectBox(pose, bodyMin, bodyMax, aspect),
    head: qaProjectBox(pose, headMin, headMax, aspect),
  };
}
const bw = (b: Bounds) => b.maxX - b.minX;
const bh = (b: Bounds) => b.maxY - b.minY;
const cxOf = (b: Bounds) => (b.minX + b.maxX) / 2;
const cyOf = (b: Bounds) => (b.minY + b.maxY) / 2;

/** Run gates G1-G8 over declared shots. Returns a report; never throws, never renders. */
export function runRedesignQA(input: RedesignQAInput): RedesignQAReport {
  const T = QA_THRESHOLDS;
  const fps = input.fps ?? 30;
  const aspect = input.aspect ?? 9 / 16;
  const step = Math.max(1, input.sampleStep ?? 5);
  const shots = [...input.shots].sort((a, b) => a.f0 - b.f0);
  const totalFrames = shots.reduce((n, s) => n + Math.max(0, s.f1 - s.f0), 0);
  const allowlisted: string[] = [];

  const gates: QAGateResult[] = [
    {id: 'G1', name: 'collision', status: 'pass', problems: [], metrics: {}, notes: []},
    {id: 'G2', name: 'head crop', status: 'pass', problems: [], metrics: {}, notes: []},
    {id: 'G3', name: 'size', status: 'pass', problems: [], metrics: {}, notes: []},
    {id: 'G4', name: 'empty slab', status: 'pass', problems: [], metrics: {}, notes: []},
    {id: 'G5', name: 'nobody hidden', status: 'pass', problems: [], metrics: {}, notes: []},
    {id: 'G6', name: 'face visible', status: 'pass', problems: [], metrics: {}, notes: []},
    {id: 'G7', name: 'sign readable', status: 'pass', problems: [], metrics: {}, notes: []},
    {id: 'G8', name: 'variety', status: 'pass', problems: [], metrics: {}, notes: []},
  ];
  const G = (id: string) => gates.find((g) => g.id === id)!;
  const seen = new Set<string>();
  const add = (gate: string, shot: QAShot | null, who: string, msg: string,
               dedupeKey?: string, kind?: string, value?: number) => {
    const key = dedupeKey ?? `${gate}|${shot?.id}|${who}|${msg}`;
    if (seen.has(key)) return;
    seen.add(key);
    const allow = shot?.allow?.find((a) => a.gate === gate &&
      (a.who === undefined || a.who === who) &&
      (a.kind === undefined || a.kind === kind) &&
      (a.minValue === undefined || (value !== undefined && value >= a.minValue)) &&
      (a.maxValue === undefined || (value !== undefined && value <= a.maxValue)));
    if (allow) {
      const entry = `shot${shot!.id} ${gate}${kind ? '/' + kind : ''} ${who} (${allow.why})`;
      if (!allowlisted.includes(entry)) allowlisted.push(entry);
      return;
    }
    const g = G(gate);
    if (g.problems.length < 40) g.problems.push(msg);
    else if (g.problems.length === 40) g.problems.push('…further problems capped');
  };

  if (!shots.length) {
    for (const g of gates) { g.status = 'skip'; g.notes.push('no shots declared'); }
    return {ok: false, shots: 0, frames: 0, gates, allowlisted,
      lines: ['QA zhangheng  shots=0 — nothing declared, nothing checked']};
  }

  // Sampled subject geometry per shot, keyed by INDEX (duplicate shot ids
  // must not overwrite each other into a fake pass). Checkpoints are the
  // first, exact-middle and last frame of EVERY shot; the stride only adds.
  type Sample = {frame: number; pose: QACameraPose; subs: SubjAt[]};
  const samplesOf = new Map<number, Sample[]>();
  const checkpointsOf = new Map<number, Sample[]>();
  const midOf = new Map<number, Sample>();
  const finite3 = (v: V3) => v.every((n) => Number.isFinite(n));
  shots.forEach((shot, idx) => {
    if (shot.f1 <= shot.f0)
      add('G2', shot, 'shot', `shot${shot.id}: empty frame range f${shot.f0}-${shot.f1} — nothing to judge, not a pass`);
    const midFrame = Math.floor((shot.f0 + shot.f1 - 1) / 2);
    const checkpointFrames = [...new Set([shot.f0, midFrame, shot.f1 - 1])]
      .filter((f) => f >= shot.f0 && f < shot.f1);
    const frames = new Set<number>(checkpointFrames);
    for (let f = shot.f0; f < shot.f1; f += step) frames.add(f);
    const list = [...frames].filter((f) => f >= shot.f0 && f < shot.f1).sort((a, b) => a - b)
      .map((frame) => {
        const pose = shot.cameraAt(frame);
        if (!finite3(pose.pos) || !finite3(pose.look) || !Number.isFinite(pose.fov) ||
            pose.fov < 24 || pose.fov > 80)
          add('G2', shot, 'camera',
            `shot${shot.id} f=${frame}: invalid camera pose pos=${pose.pos} look=${pose.look} fov=${pose.fov} (fov band 24-80)`,
            `G2pose${idx}`);
        const subs = shot.subjects.map((sub) => subjAt(sub, frame, pose, aspect));
        for (const at of subs) if (!finite3(at.pos))
          add('G2', shot, at.s.id, `shot${shot.id} f=${frame}: ${at.s.id} position is not finite (${at.pos})`,
            `G2nan${idx}${at.s.id}`);
        return {frame, pose, subs};
      });
    samplesOf.set(idx, list);
    checkpointsOf.set(idx, checkpointFrames
      .map((f) => list.find((sm) => sm.frame === f)!).filter(Boolean));
    midOf.set(idx, list.find((sm) => sm.frame === midFrame) ?? list[Math.floor(list.length / 2)]);
  });
  const dupIds = shots.map((s) => s.id).filter((id, i, a) => a.indexOf(id) !== i);
  if (dupIds.length)
    add('G2', null, 'shots', `duplicate shot id(s) ${[...new Set(dupIds)].join(',')} — ids must be unique or reports lie`);
  const collidersFor = (shot: QAShot) =>
    (input.colliders ?? []).filter((c) => c.place === undefined || c.place === shot.place);
  const signsFor = (shot: QAShot) => [
    ...(shot.signs ?? []),
    ...(input.signs ?? []).filter((s) =>
      (s.shotIds ? s.shotIds.includes(shot.id) : s.place === undefined || s.place === shot.place)),
  ];

  /* ------------------------------------------------ G1 collision */
  {
    const g = G('G1');
    const solidColliders = (input.colliders ?? []).filter((c) => !c.wipe);
    const untagged = (input.colliders ?? []).some((c) => c.place === undefined);
    const uncoveredPlaces = [...new Set(shots.map((s) => s.place).filter((pl) =>
      pl !== undefined && !untagged &&
      !(input.colliders ?? []).some((c) => c.place === pl)))];
    if (!input.colliders?.length || !solidColliders.length) {
      g.status = 'skip';
      g.notes.push('no solid colliders supplied — environment must export world AABBs ' +
        '(userData.collide) for this gate to mean anything');
    } else if (uncoveredPlaces.length) {
      g.status = 'skip';
      g.notes.push(`colliders supplied for some places only; no colliders for ${uncoveredPlaces.join(', ')} ` +
        '— partial coverage is SKIP, not PASS');
    } else {
      let minClear = Infinity, minClearWhere = '', maxWipe = 0;
      for (const shot of shots) {
        const cols = collidersFor(shot);
        const wipeCount = new Map<string, number>();
        let prev: V3 | null = null;
        for (let f = shot.f0; f < shot.f1; f++) {
          const pose = shot.cameraAt(f);
          const p = pose.pos;
          if (p[1] < T.cameraFloorY)
            add('G1', shot, 'camera', `shot${shot.id} f=${f}: camera y=${p[1].toFixed(2)} under floor ${T.cameraFloorY}`,
              `G1floor${shot.id}`);
          if (prev) {
            const stepLen = vlen(vsub(p, prev));
            if (stepLen > T.maxCameraStep)
              add('G1', shot, 'camera', `shot${shot.id} f=${f}: camera step ${stepLen.toFixed(2)}m (teleport/kink inside a shot; cuts belong between shots)`,
                `G1step${shot.id}`);
            for (const c of cols) {
              if (qaSegmentHitsBox(prev, p, c.min, c.max, T.collisionMargin) !== null) {
                if (c.wipe) {
                  wipeCount.set(c.name, (wipeCount.get(c.name) ?? 0) + 1);
                  const wb = qaProjectBox(pose, c.min, c.max, aspect);
                  if (!wb.behind && cxOf(wb) > 0.24 && cxOf(wb) < 0.76 &&
                      wb.maxY > 0.20 && wb.minY < 0.85)
                    add('G1', shot, c.name,
                      `shot${shot.id} f=${f}: wipe ${c.name} crosses centre-frame (cx ${pct(cxOf(wb))}) — wipes are edge-only`,
                      `G1wipecentre${shot.id}${c.name}`);
                }
                else add('G1', shot, c.name,
                  `shot${shot.id} f=${f}: camera path inside ${c.name} (+${T.collisionMargin}m margin)`,
                  `G1hit${shot.id}${c.name}`);
              }
            }
          }
          for (const c of cols) {
            const d = pointBoxDist(p, c.min, c.max);
            if (d < minClear) { minClear = d; minClearWhere = `${c.name} shot${shot.id} f=${f}`; }
          }
          // Lens must not sit inside a declared person. Foreground shoulders
          // may be close, but the lens inside their body box is still a clip.
          for (const s of shot.subjects) {
            const at = subjAt(s, f, pose, aspect);
            const margin = s.role === 'foreground' ? 0 : 0.2;
            if (inBox(p, at.bodyMin, at.bodyMax, margin))
              add('G1', shot, s.id, `shot${shot.id} f=${f}: camera inside ${s.id}'s body box (+${margin}m)`,
                `G1body${shot.id}${s.id}`);
          }
          // Camera->look must not pass through solid set dressing (pillar
          // eating the subject) — every frame, not just sampled frames.
          for (const c of cols) {
            if (c.wipe || inBox(pose.look, c.min, c.max, 0.01)) continue;
            const t = qaSegmentHitsBox(p, pose.look, c.min, c.max, 0);
            if (t !== null && t < 0.98)
              add('G1', shot, c.name,
                `shot${shot.id} f=${f}: look ray passes through ${c.name} before the subject`,
                `G1look${shot.id}${c.name}`);
          }
          prev = p;
        }
        for (const [name, n] of wipeCount) {
          maxWipe = Math.max(maxWipe, n);
          if (n > T.maxWipeFrames)
            add('G1', shot, name, `shot${shot.id}: wipe collider ${name} inside margin for ${n} frames (max ${T.maxWipeFrames})`);
        }
      }
      g.metrics.minClearanceM = isFinite(minClear) ? +minClear.toFixed(2) : 'n/a';
      g.metrics.minClearanceWhere = minClearWhere;
      g.metrics.maxWipeFrames = maxWipe;
      g.notes.push('segment-vs-AABB sweep every frame inside shots (path + look ray + body boxes); hard cuts between shots are not swept');
    }
  }

  /* ------------------------------------------------ G2 head crop + head size + body crop */
  {
    const g = G('G2');
    let checked = 0, exempt = 0, bodyChecks = 0, worstMargin = Infinity;
    shots.forEach((shot, idx) => {
      const key = qaScaleKey(shot.scale);
      const checkpointFrames = new Set(checkpointsOf.get(idx)!.map((sm) => sm.frame));
      for (const sm of samplesOf.get(idx)!) {
        const isCheckpoint = checkpointFrames.has(sm.frame);
        for (const at of sm.subs) {
          if (at.s.role !== 'principal' && at.s.role !== 'witness') continue;
          const b = at.head;
          const headH = bh(b);
          const [hLo, hHi] = (at.s.role === 'principal' ? T.headBands : T.witnessHeadBands)[key];
          if (!isStrictKey(key)) {
            // CU/ECU: principal head is the subject — centre band, visible
            // width and head-size band all hard. Witness may layer at the
            // edge, but a centre-in-frame witness head must not be sliced.
            if (at.s.role === 'witness') {
              const centreIn = !b.behind && cxOf(b) >= 0 && cxOf(b) <= 1 && cyOf(b) >= 0 && cyOf(b) <= 1;
              if (!centreIn) { exempt++; continue; }
              checked++;
              const visW = Math.max(0, Math.min(1, b.maxX) - Math.max(0, b.minX));
              if ((bw(b) > 0 && visW / bw(b) < 0.5) || headH > hHi)
                add('G2', shot, at.s.id,
                  `shot${shot.id} f=${sm.frame}: witness ${at.s.id} head sliced/oversized in ${key} ` +
                  `(visible width ${bw(b) ? pct(visW / bw(b)) : '?'}, head h${pct(headH)}, max ${pct(hHi)})`,
                  `G2cuwit${idx}${at.s.id}`);
              continue;
            }
            checked++;
            const visW = Math.max(0, Math.min(1, b.maxX) - Math.max(0, b.minX));
            const c = T.cuHeadCentre;
            if (b.behind || cxOf(b) < c.l || cxOf(b) > c.r || cyOf(b) < c.t || cyOf(b) > c.b ||
                (bw(b) > 0 && visW / bw(b) < T.cuHeadVisibleMin))
              add('G2', shot, at.s.id,
                `shot${shot.id} f=${sm.frame}: ${at.s.id} head centre/visibility fails ${key} rule ` +
                `(cx ${pct(cxOf(b))} cy ${pct(cyOf(b))}, visible width ${bw(b) ? pct(visW / bw(b)) : '?'}, ` +
                `need centre x${pct(c.l)}-${pct(c.r)} y${pct(c.t)}-${pct(c.b)} + >=${pct(T.cuHeadVisibleMin)} width)`,
                `G2cu${idx}${at.s.id}`);
            if (!b.behind && (headH < hLo || headH > hHi))
              add('G2', shot, at.s.id,
                `shot${shot.id} f=${sm.frame}: principal ${at.s.id} head h${pct(headH)} outside ${key} band ${pct(hLo)}-${pct(hHi)}`,
                `G2headsize${idx}${at.s.id}`);
            continue;
          }
          checked++;
          const band = at.s.role === 'principal' ? T.principalHeadBand : T.witnessHeadBand;
          if (b.behind) {
            add('G2', shot, at.s.id, `shot${shot.id} f=${sm.frame}: ${at.s.id} head behind camera`,
              `G2behind${idx}${at.s.id}`);
            continue;
          }
          worstMargin = Math.min(worstMargin, b.minX - band.l, band.r - b.maxX, b.minY - band.t, band.b - b.maxY);
          if (b.minX < band.l || b.maxX > band.r || b.minY < band.t || b.maxY > band.b)
            add('G2', shot, at.s.id,
              `shot${shot.id} f=${sm.frame}: ${at.s.id} head cropped x${pct(b.minX)}-${pct(b.maxX)} ` +
              `y${pct(b.minY)}-${pct(b.maxY)} (${at.s.role} band x${band.l}-${band.r} y${band.t}-${band.b})`,
              `G2crop${idx}${at.s.id}`);
          if (headH < hLo || headH > hHi)
            add('G2', shot, at.s.id,
              `shot${shot.id} f=${sm.frame}: ${at.s.role} ${at.s.id} head h${pct(headH)} outside ${key} band ${pct(hLo)}-${pct(hHi)}`,
              `G2headsize${idx}${at.s.id}`);
          // Body crop at checkpoints: named cast must not be sliced by the
          // side/top edges; principal feet stay in frame outside MS.
          if (isCheckpoint) {
            bodyChecks++;
            const bb = at.body, cb = T.bodyCropBand;
            const feetMax = at.s.role === 'principal' && key !== 'MS' ? 0.98 : 1.0;
            if (bb.behind || bb.minX < cb.l || bb.maxX > cb.r || bb.minY < cb.t || bb.maxY > feetMax)
              add('G2', shot, at.s.id,
                `shot${shot.id} f=${sm.frame}: ${at.s.id} body cropped x${pct(bb.minX)}-${pct(bb.maxX)} ` +
                `y${pct(bb.minY)}-${pct(bb.maxY)} (band x${pct(cb.l)}-${pct(cb.r)}, top>=${pct(cb.t)}, feet<=${pct(feetMax)})`,
                `G2bodycrop${idx}${at.s.id}`);
          }
        }
      }
    });
    if (!checked && !g.problems.length) { g.status = 'skip'; g.notes.push('no principal/witness subjects declared'); }
    g.metrics.headChecks = checked;
    g.metrics.bodyCropChecks = bodyChecks;
    g.metrics.checkpoints = shots.length * 3;
    if (isFinite(worstMargin)) g.metrics.worstBandMargin = pct(worstMargin);
    if (exempt) g.notes.push(`${exempt} witness head checks exempt in CU/ECU (head centre out of frame, depth layering)`);
    g.notes.push('head crop+size on every sample; body crop at first/mid/last checkpoints; ' +
      'head box = top headH of the analytic body AABB (approximation, stated)');
  }

  /* ------------------------------------------------ G3 size bands */
  {
    const g = G('G3');
    let principals = 0, checkpointChecks = 0, ecuUndeclared = 0;
    shots.forEach((shot, idx) => {
      const key = qaScaleKey(shot.scale);
      const [lo, hi] = T.sizeBands[key];
      if (key === 'ECU') {
        // Insert subject is a prop (dragon/ball/toad), not declared cast:
        // say so instead of silently passing the shot's size.
        if (!shot.subjects.some((s) => s.role === 'principal')) ecuUndeclared++;
        return;
      }
      if (!shot.subjects.some((s) => s.role === 'principal'))
        add('G3', shot, 'principal',
          `shot${shot.id} ${key}: no principal declared — a ${key} shot with nobody judged is not a pass`);
      for (const sm of checkpointsOf.get(idx)!) {
        checkpointChecks++;
        const prins = sm.subs.filter((a) => a.s.role === 'principal');
        for (const at of prins) {
          principals++;
          const h = key === 'CU' ? bh(at.head) : bh(at.body);
          if (at.body.behind || h < lo || h > hi)
            add('G3', shot, at.s.id,
              `shot${shot.id} f=${sm.frame} ${key}: principal ${at.s.id} ${key === 'CU' ? 'head' : 'body'} h${pct(h)} ` +
              `outside band ${pct(lo)}-${pct(hi)} (first/mid/last checkpoint)`,
              `G3band${idx}${at.s.id}`);
        }
        const prinH = prins.length ? Math.max(...prins.map((a) => bh(a.body))) : 0;
        for (const at of sm.subs) {
          if (at.s.role === 'background' || at.s.role === 'foreground') continue;
          const h = bh(at.body);
          const centreIn = cxOf(at.body) > 0 && cxOf(at.body) < 1 && cyOf(at.body) > 0 && cyOf(at.body) < 1;
          if (!centreIn || at.body.behind) continue;
          if (at.s.role === 'witness' && h < T.witnessMinH[key])
            add('G3', shot, at.s.id,
              `shot${shot.id} f=${sm.frame} ${key}: witness ${at.s.id} body h${pct(h)} below min ${pct(T.witnessMinH[key])}`,
              `G3witmin${idx}${at.s.id}`);
          if (key !== 'EWS' && key !== 'CU' && h < 0.07)
            add('G3', shot, at.s.id,
              `shot${shot.id} f=${sm.frame} ${key}: named character ${at.s.id} h${pct(h)} — too small to read (min 7% outside EWS)`,
              `G3tiny${idx}${at.s.id}`);
          if (isStrictKey(key) && at.s.role === 'witness' && prinH > 0 && h > prinH * 1.10)
            add('G3', shot, at.s.id,
              `shot${shot.id} f=${sm.frame} ${key}: witness ${at.s.id} h${pct(h)} looms over principal h${pct(prinH)} (max x1.10)`,
              `G3loom${idx}${at.s.id}`);
        }
      }
      // Between checkpoints a crane may cross bands, but never absurdly.
      const checkpointFrames = new Set(checkpointsOf.get(idx)!.map((sm) => sm.frame));
      for (const sm of samplesOf.get(idx)!) {
        if (checkpointFrames.has(sm.frame)) continue;
        for (const at of sm.subs) {
          if (at.s.role !== 'principal' || at.body.behind) continue;
          const h = key === 'CU' ? bh(at.head) : bh(at.body);
          if (h < lo * 0.70 || h > hi * 1.35)
            add('G3', shot, at.s.id,
              `shot${shot.id} f=${sm.frame}: principal ${at.s.id} h${pct(h)} far outside ${key} band ${pct(lo)}-${pct(hi)}`,
              `G3far${idx}${at.s.id}`);
        }
      }
    });
    if (!principals && !g.problems.length) { g.status = 'skip'; g.notes.push('no principal declared in any non-ECU shot'); }
    g.metrics.principalsChecked = principals;
    g.metrics.checkpointChecks = checkpointChecks;
    if (ecuUndeclared)
      g.notes.push(`${ecuUndeclared} ECU/insert shot(s) declare no principal: insert-subject size ` +
        'unchecked here (declare it as a principal subject or gate it via checkJarDrop)');
    g.notes.push('full size bands at first/mid/last checkpoints; between checkpoints within [0.70x lo, 1.35x hi]');
  }

  /* ------------------------------------------------ G4 empty slab */
  {
    const g = G('G4');
    let eligible = 0, maxSlab = 0, maxSlabShot = 0, noCoverShots = 0, ecuSkipped = 0;
    shots.forEach((shot, idx) => {
      const key = qaScaleKey(shot.scale);
      if (key === 'ECU') { ecuSkipped++; return; } // insert: no feet line to judge
      if (!shot.coverBoxes?.length) noCoverShots++;
      for (const sm of checkpointsOf.get(idx)!) {
        const prins = sm.subs.filter((a) => a.s.role === 'principal' && !a.body.behind);
        if (!prins.length) {
          add('G4', shot, 'slab',
            `shot${shot.id} f=${sm.frame} ${key}: no in-frame principal — slab unchecked is not a pass`,
            `G4noprin${idx}`);
          continue;
        }
        eligible++;
        const feetY = Math.max(...prins.map((a) => a.body.maxY));
        const cover: Bounds[] = sm.subs.map((a) => a.body).filter((b) => !b.behind);
        for (const cb of shot.coverBoxes ?? []) {
          const b = qaProjectBox(sm.pose, cb.min, cb.max, aspect);
          if (!b.behind) cover.push(b);
        }
        for (const sign of signsFor(shot)) {
          const b = signBounds(sm.pose, sign, aspect);
          if (!b.behind) cover.push(b);
        }
        let slab = 0; const GX = 54, GY = 96;
        for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) {
          const x = (gx + 0.5) / GX, y = (gy + 0.5) / GY;
          if (y <= feetY) continue;
          if (!cover.some((b) => x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY)) slab++;
        }
        const slabPct = slab / (GX * GY);
        if (slabPct > maxSlab) { maxSlab = slabPct; maxSlabShot = shot.id; }
        if (slabPct > T.slabMax[key])
          add('G4', shot, 'slab',
            `shot${shot.id} f=${sm.frame} ${key}: empty slab ${pct(slabPct)} > ${pct(T.slabMax[key])} (feet y${pct(feetY)}, checkpoint estimate)`,
            `G4slab${idx}`, 'slab', slabPct);
        if ((key === 'WS' || key === 'MW' || key === 'WS-MS') &&
            (feetY < T.feetBandWS[0] || feetY > T.feetBandWS[1]))
          add('G4', shot, 'slab',
            `shot${shot.id} f=${sm.frame} ${key}: principal feet y${pct(feetY)} outside ${pct(T.feetBandWS[0])}-${pct(T.feetBandWS[1])} — ground slab below the story`,
            `G4feet${idx}`, 'feet', feetY);
      }
    });
    if (!eligible && !g.problems.length) { g.status = 'skip'; g.notes.push('no non-ECU shot with a principal'); }
    g.metrics.maxSlab = pct(maxSlab);
    g.metrics.maxSlabShot = maxSlabShot;
    g.metrics.checkpointChecks = eligible;
    if (ecuSkipped) g.notes.push(`${ecuSkipped} ECU/insert shot(s) not slab-judged (no principal feet line)`);
    g.notes.push('54x96 bounds-grid estimate at first/mid/last checkpoints; ground/road never counts as coverage' +
      (noCoverShots ? `; ${noCoverShots} shot(s) supplied no coverBoxes, so their slab is an upper bound (dressing undeclared)` : ''));
  }

  /* ------------------------------------------------ G5 nobody hidden */
  {
    const g = G('G5');
    let pairs = 0, minGap = Infinity, occlusionChecks = 0;
    shots.forEach((shot, idx) => {
      const key = qaScaleKey(shot.scale);
      const strict = isStrictKey(key);
      for (const sm of checkpointsOf.get(idx)!) {
        const cast = sm.subs.filter((a) => a.s.role === 'principal' || a.s.role === 'witness');
        // Count check: every declared head centre must be in frame
        // (witnesses in CU/ECU may layer out of frame — counted in G2 notes).
        for (const at of cast) {
          if (!strict && at.s.role === 'witness') continue;
          if (at.head.behind || cxOf(at.head) < 0 || cxOf(at.head) > 1 || cyOf(at.head) < 0 || cyOf(at.head) > 1)
            add('G5', shot, at.s.id,
              `shot${shot.id} f=${sm.frame}: declared ${at.s.id} has no in-frame head (count check)`,
              `G5count${idx}${at.s.id}`, 'count');
        }
        if (strict) for (let i = 0; i < cast.length; i++) for (let j = i + 1; j < cast.length; j++) {
          const A = cast[i], B = cast[j];
          // World interpenetration: bodies overlapping in x AND z is a
          // collision, however clean it looks in projection.
          const oxW = Math.min(A.bodyMax[0], B.bodyMax[0]) - Math.max(A.bodyMin[0], B.bodyMin[0]);
          const ozW = Math.min(A.bodyMax[2], B.bodyMax[2]) - Math.max(A.bodyMin[2], B.bodyMin[2]);
          if (oxW > T.castWorldOverlapM && ozW > T.castWorldOverlapM)
            add('G5', shot, `${A.s.id}+${B.s.id}`,
              `shot${shot.id} f=${sm.frame}: bodies ${A.s.id}/${B.s.id} interpenetrate in world ` +
              `(x overlap ${oxW.toFixed(2)}m, z overlap ${ozW.toFixed(2)}m, max ${T.castWorldOverlapM}m)`,
              `G5world${idx}${A.s.id}${B.s.id}`, 'world');
          if (A.head.behind || B.head.behind) continue;
          pairs++;
          const yOverlap = Math.min(A.head.maxY, B.head.maxY) - Math.max(A.head.minY, B.head.minY);
          const xGap = Math.max(B.head.minX - A.head.maxX, A.head.minX - B.head.maxX);
          const meanHeadW = (bw(A.head) + bw(B.head)) / 2;
          if (yOverlap > 0 && meanHeadW > 0) {
            minGap = Math.min(minGap, xGap / meanHeadW);
            if (xGap < T.headGapWidths * meanHeadW)
              add('G5', shot, `${A.s.id}+${B.s.id}`,
                `shot${shot.id} f=${sm.frame}: heads ${A.s.id}/${B.s.id} gap ${(xGap / meanHeadW).toFixed(2)} ` +
                `head-widths (min ${T.headGapWidths}) — one hides the other`,
                `G5gap${idx}${A.s.id}${B.s.id}`, 'head-gap', xGap / meanHeadW);
          }
          const ox = Math.max(0, Math.min(A.body.maxX, B.body.maxX) - Math.max(A.body.minX, B.body.minX));
          const oy = Math.max(0, Math.min(A.body.maxY, B.body.maxY) - Math.max(A.body.minY, B.body.minY));
          const smaller = Math.min(bw(A.body) * bh(A.body), bw(B.body) * bh(B.body));
          if (smaller > 0 && (ox * oy) / smaller > T.bodyOverlapMax)
            add('G5', shot, `${A.s.id}+${B.s.id}`,
              `shot${shot.id} f=${sm.frame}: bodies ${A.s.id}/${B.s.id} overlap ${pct((ox * oy) / smaller)} ` +
              `of the smaller (max ${pct(T.bodyOverlapMax)})`,
              `G5body${idx}${A.s.id}${B.s.id}`, 'body-overlap', (ox * oy) / smaller);
        }
        // Occlusion at checkpoints: 5 points on each head vs colliders +
        // other bodies (segment-vs-AABB). Centre point MUST be visible and
        // >=4/5 overall — a face with a pillar through its middle fails
        // even if all four corners peek out. Principals in every scale;
        // witnesses in strict scales.
        const cols = collidersFor(shot).filter((c) => !c.wipe);
        for (const at of cast) {
          if (!strict && at.s.role === 'witness') continue;
          occlusionChecks++;
          let visible = 0, centreVisible = false;
          const points = [[0.5, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]] as const;
          points.forEach(([fx, fy], pi) => {
            const p: V3 = [
              at.headMin[0] + fx * (at.headMax[0] - at.headMin[0]),
              at.headMin[1] + fy * (at.headMax[1] - at.headMin[1]),
              at.pos[2],
            ];
            let blocked = false;
            for (const c of cols) {
              const t = qaSegmentHitsBox(sm.pose.pos, p, c.min, c.max, 0);
              if (t !== null && t < 0.97) { blocked = true; break; }
            }
            if (!blocked) for (const other of sm.subs) {
              if (other.s.id === at.s.id || other.s.role === 'background') continue;
              const t = qaSegmentHitsBox(sm.pose.pos, p, other.bodyMin, other.bodyMax, 0);
              if (t !== null && t < 0.92) { blocked = true; break; }
            }
            if (!blocked) { visible++; if (pi === 0) centreVisible = true; }
          });
          if (visible < 4 || !centreVisible)
            add('G5', shot, at.s.id,
              `shot${shot.id} f=${sm.frame}: ${at.s.id} head occluded (${visible}/5 points visible` +
              `${centreVisible ? '' : ', centre blocked'})`,
              `G5occ${idx}${at.s.id}`, 'occlusion');
        }
      }
    });
    if (!pairs) g.notes.push('no strict-scale shot with 2+ declared cast — pair checks vacuous');
    g.metrics.headPairsChecked = pairs;
    g.metrics.occlusionChecks = occlusionChecks;
    if (isFinite(minGap)) g.metrics.minHeadGapWidths = +minGap.toFixed(2);
    if (!input.colliders?.length && !g.problems.length) {
      // Person-vs-person ran, but set occlusion (pillar/cart/canopy eating
      // a face) is the historical failure and it was NOT checked.
      g.status = 'skip';
      g.notes.push('no colliders supplied: head separation/overlap/person-occlusion checked at ' +
        'checkpoints, but occlusion vs set geometry unchecked — SKIP, not PASS');
    }
  }

  /* ------------------------------------------------ G6 face visible */
  {
    const g = G('G6');
    let yawSubjects = 0, worstPrincipal = 0, beatsOk = 0, beatsTotal = 0;
    const angleAt = (shot: QAShot, s: QASubject, frame: number): number | null => {
      const yaw = s.faceYawAt?.(frame);
      if (yaw === undefined) return null;
      const pose = shot.cameraAt(frame);
      const pos = s.posAt(frame);
      const toCam = Math.atan2(pose.pos[0] - pos[0], pose.pos[2] - pos[2]);
      return Math.abs(Math.atan2(Math.sin(yaw - toCam), Math.cos(yaw - toCam))) * 180 / Math.PI;
    };
    shots.forEach((shot, idx) => {
      const key = qaScaleKey(shot.scale);
      const mid = midOf.get(idx)!;
      for (const sm of samplesOf.get(idx)!) {
        for (const at of sm.subs) {
          if (at.s.role !== 'principal' && at.s.role !== 'witness') continue;
          // Caption band must never cover a principal face (or a witness
          // face in strict group framing).
          if ((at.s.role === 'principal' || isStrictKey(key)) && !at.head.behind &&
              at.head.maxY > CAPTION_BAND.top && at.head.minY < CAPTION_BAND.bottom &&
              at.head.maxX > CAPTION_BAND.left && at.head.minX < CAPTION_BAND.right)
            add('G6', shot, at.s.id,
              `shot${shot.id} f=${sm.frame}: ${at.s.id} face overlaps caption band y${pct(at.head.minY)}-${pct(at.head.maxY)}`,
              `G6cap${shot.id}${at.s.id}`);
          const ang = angleAt(shot, at.s, sm.frame);
          if (ang === null) continue;
          if (at.s.role === 'principal') {
            worstPrincipal = Math.max(worstPrincipal, ang);
            if (ang > T.faceNeverDeg)
              add('G6', shot, at.s.id, `shot${shot.id} f=${sm.frame}: ${at.s.id} face ${ang.toFixed(0)}deg from camera — back of head`,
                `G6back${shot.id}${at.s.id}`);
            else if (ang > T.facePrincipalMaxDeg)
              add('G6', shot, at.s.id, `shot${shot.id} f=${sm.frame}: principal ${at.s.id} face ${ang.toFixed(0)}deg (max ${T.facePrincipalMaxDeg})`,
                `G6max${shot.id}${at.s.id}`);
          } else if (isStrictKey(key) && ang > T.faceWitnessMaxDeg) {
            add('G6', shot, at.s.id, `shot${shot.id} f=${sm.frame}: witness ${at.s.id} face ${ang.toFixed(0)}deg (max ${T.faceWitnessMaxDeg})`,
              `G6wit${shot.id}${at.s.id}`);
          }
        }
      }
      for (const s of shot.subjects) {
        if (s.role !== 'principal') continue;
        const midAng = angleAt(shot, s, mid.frame);
        if (midAng === null) continue;
        yawSubjects++;
        if (midAng > T.facePrincipalHoldDeg)
          add('G6', shot, s.id,
            `shot${shot.id}: principal ${s.id} face ${midAng.toFixed(0)}deg at hold beat (max ${T.facePrincipalHoldDeg})`);
        // Face-turn beat: <=25deg for >=12 consecutive frames in the middle third.
        const len = shot.f1 - shot.f0;
        const a = shot.f0 + Math.floor(len / 3), b = shot.f0 + Math.ceil((2 * len) / 3);
        let run = 0, best = 0;
        for (let f = a; f < b; f++) {
          const ang = angleAt(shot, s, f);
          run = ang !== null && ang <= T.faceTurnBeatDeg ? run + 1 : 0;
          best = Math.max(best, run);
        }
        beatsTotal++;
        if (best >= Math.min(T.faceTurnBeatFrames, b - a)) beatsOk++;
        else add('G6', shot, s.id,
          `shot${shot.id}: ${s.id} has no face-turn beat (best ${best} consecutive frames <=${T.faceTurnBeatDeg}deg in middle third, need ${T.faceTurnBeatFrames})`);
      }
    });
    if (!yawSubjects) {
      if (!g.problems.length) g.status = 'skip';
      g.notes.push('no faceYawAt supplied — face angle unchecked (characters3d must publish ' +
        'body yaw + applyTurn residual per frame); caption-band check still ran');
    }
    g.metrics.principalsWithYaw = yawSubjects;
    if (yawSubjects) {
      g.metrics.worstPrincipalDeg = +worstPrincipal.toFixed(0);
      g.metrics.turnBeats = `${beatsOk}/${beatsTotal}`;
    }
  }

  /* ------------------------------------------------ G7 sign readable */
  {
    const g = G('G7');
    const anySigns = (input.signs?.length ?? 0) + shots.reduce((n, s) => n + (s.signs?.length ?? 0), 0);
    if (!anySigns) {
      g.status = 'skip';
      g.notes.push('no signs supplied — pass real board boxes (env.signs), not phantom SIGN_BOXES');
    } else {
      const heroEvaluated = new Set<string>();
      let minHeroH = Infinity, minHeroW = Infinity, checkpointChecks = 0, yawAssumed = 0;
      const heroKeys: QAScaleKey[] = ['EWS', 'EWS-WS', 'WS', 'WS-MS', 'MW'];
      shots.forEach((shot, idx) => {
        const key = qaScaleKey(shot.scale);
        for (const sm of checkpointsOf.get(idx)!) {
          checkpointChecks++;
          for (const sign of signsFor(shot)) {
            const b = signBounds(sm.pose, sign, aspect);
            const w = bw(b), h = bh(b);
            const intersects = b.maxX > 0 && b.minX < 1 && b.maxY > 0 && b.minY < 1;
            if (sign.hero && heroKeys.includes(key)) {
              heroEvaluated.add(sign.name);
              if (b.behind || !intersects) {
                add('G7', shot, sign.name,
                  `shot${shot.id} f=${sm.frame} ${key}: hero sign ${sign.name} not in frame at checkpoint`,
                  `G7notinframe${idx}${sign.name}`);
                continue;
              }
              minHeroH = Math.min(minHeroH, h); minHeroW = Math.min(minHeroW, w);
              const whole = b.minX >= SAFE.left && b.maxX <= 1 - SAFE.right &&
                            b.minY >= SAFE.top && b.maxY <= 1 - SAFE.bottom;
              if (!whole)
                add('G7', shot, sign.name,
                  `shot${shot.id} f=${sm.frame}: hero sign ${sign.name} not whole in safe area x${pct(b.minX)}-${pct(b.maxX)} y${pct(b.minY)}-${pct(b.maxY)}`,
                  `G7whole${idx}${sign.name}`);
              if (h < T.signHeroMinH || w < T.signHeroMinW)
                add('G7', shot, sign.name,
                  `shot${shot.id} f=${sm.frame}: hero sign ${sign.name} h${pct(h)} w${pct(w)} — need h>=${pct(T.signHeroMinH)} AND w>=${pct(T.signHeroMinW)}`,
                  `G7small${idx}${sign.name}`);
              if (h > T.signHeroMaxH || w > T.signHeroMaxW)
                add('G7', shot, sign.name,
                  `shot${shot.id} f=${sm.frame}: hero sign ${sign.name} h${pct(h)} w${pct(w)} — oversized board (max h${pct(T.signHeroMaxH)} w${pct(T.signHeroMaxW)}), text noise over the story`,
                  `G7big${idx}${sign.name}`);
              if (sign.yaw === undefined) yawAssumed++;
              const yaw = sign.yaw ?? 0;
              const normal: V3 = [Math.sin(yaw), 0, Math.cos(yaw)];
              const toCam = vnorm([sm.pose.pos[0] - sign.center[0], 0, sm.pose.pos[2] - sign.center[2]]);
              const ang = Math.acos(Math.max(-1, Math.min(1, vdot(normal, toCam)))) * 180 / Math.PI;
              if (ang > T.signMaxNormalDeg)
                add('G7', shot, sign.name,
                  `shot${shot.id} f=${sm.frame}: hero sign ${sign.name} normal ${ang.toFixed(0)}deg off camera axis (max ${T.signMaxNormalDeg}) — unreadable at an angle`,
                  `G7angle${idx}${sign.name}`);
              if (b.maxY > CAPTION_BAND.top && b.minY < CAPTION_BAND.bottom &&
                  b.maxX > CAPTION_BAND.left && b.minX < CAPTION_BAND.right)
                add('G7', shot, sign.name,
                  `shot${shot.id} f=${sm.frame}: hero sign ${sign.name} overlaps caption band`,
                  `G7caption${idx}${sign.name}`);
              // Occlusion: centre + corners must reach the lens past set
              // colliders and declared bodies (a sign behind a pillar or a
              // character is not readable however big it is).
              const yawR = sign.yaw ?? 0;
              const right: V3 = [Math.cos(yawR), 0, -Math.sin(yawR)];
              const pts: V3[] = [sign.center];
              for (const sx of [-0.45, 0.45]) for (const sy of [-0.45, 0.45])
                pts.push([
                  sign.center[0] + right[0] * sx * sign.size[0],
                  sign.center[1] + sy * sign.size[1],
                  sign.center[2] + right[2] * sx * sign.size[0],
                ]);
              const cols = collidersFor(shot).filter((c) => !c.wipe);
              let blockedPts = 0;
              for (const pt of pts) {
                let blocked = cols.some((c) => {
                  const t = qaSegmentHitsBox(sm.pose.pos, pt, c.min, c.max, 0);
                  return t !== null && t < 0.97;
                });
                if (!blocked) blocked = sm.subs.some((other) => {
                  if (other.s.role === 'background') return false;
                  const t = qaSegmentHitsBox(sm.pose.pos, pt, other.bodyMin, other.bodyMax, 0);
                  return t !== null && t < 0.95;
                });
                if (blocked) blockedPts++;
              }
              if (blockedPts > 0)
                add('G7', shot, sign.name,
                  `shot${shot.id} f=${sm.frame}: hero sign ${sign.name} occluded (${blockedPts}/5 points blocked by set/cast)`,
                  `G7occ${idx}${sign.name}`);
            } else if (intersects && h >= T.signSecondaryMinH) { // secondary, or hero outside its wide: no half signs
              const whole = !b.behind && b.minX >= SAFE.left && b.maxX <= 1 - SAFE.right &&
                            b.minY >= SAFE.top && b.maxY <= 1 - SAFE.bottom;
              if (!whole)
                add('G7', shot, sign.name,
                  `shot${shot.id} f=${sm.frame}: secondary sign ${sign.name} half-cropped at frame edge (h${pct(h)}) — whole, out, or below ${pct(T.signSecondaryMinH)}`,
                  `G7secondary${idx}${sign.name}`);
            }
          }
        }
      });
      const heroNames = new Set<string>();
      for (const s of input.signs ?? []) if (s.hero) heroNames.add(s.name);
      for (const shot of shots) for (const s of shot.signs ?? []) if (s.hero) heroNames.add(s.name);
      for (const name of heroNames) if (!heroEvaluated.has(name))
        add('G7', null, name, `hero sign ${name} never evaluated in an EWS/WS/MW/MS shot — declare it on the wide`);
      if (isFinite(minHeroH)) {
        g.metrics.minHeroSignH = pct(minHeroH);
        g.metrics.minHeroSignW = pct(minHeroW);
      }
      g.metrics.checkpointChecks = checkpointChecks;
      if (yawAssumed)
        g.notes.push(`${yawAssumed} hero-sign checkpoint(s) had no board yaw: normal angle judged assuming frontal (+z)`);
      if (!input.colliders?.length)
        g.notes.push('no colliders supplied: sign occlusion checked vs declared bodies only, not vs set geometry');
      g.notes.push('judged at first/mid/last checkpoints on supplied board boxes; text overflow stays gated at build (fitText/env painter)');
    }
  }

  /* ------------------------------------------------ G8 variety */
  {
    const g = G('G8');
    let locoFrames = 0, rightFrames = 0, locoSubjectFrames = 0;
    const dirs = new Array(8).fill(0) as number[];
    let toward = 0, away = 0;
    const scaleFrames = new Map<string, number>();
    const familyFrames = new Map<string, number>();
    let movingFrames = 0, camFrames = 0;
    let sideLeft = 0, sideRight = 0;
    const heightBands = {low: 0, eye: 0, high: 0};
    const thirds = [0, 0, 0];
    const fovFrames = new Map<number, number>();

    shots.forEach((shot, idx) => {
      const scale = qaScaleKey(shot.scale);
      scaleFrames.set(scale, (scaleFrames.get(scale) ?? 0) + (shot.f1 - shot.f0));
      // Move family from the actual path, not the label.
      const p0 = shot.cameraAt(shot.f0), p1 = shot.cameraAt(shot.f1 - 1);
      const d0 = vlen(vsub(p0.pos, p0.look)), d1 = vlen(vsub(p1.pos, p1.look));
      const az = (p: QACameraPose) => Math.atan2(p.pos[0] - p.look[0], p.pos[2] - p.look[2]) * 180 / Math.PI;
      let azDelta = Math.abs(az(p1) - az(p0)); if (azDelta > 180) azDelta = 360 - azDelta;
      const dy = p1.pos[1] - p0.pos[1];
      const horiz = Math.hypot(p1.pos[0] - p0.pos[0], p1.pos[2] - p0.pos[2]);
      const family = dy <= -1.2 ? 'plunge' : Math.abs(dy) >= 0.8 ? 'crane'
        : azDelta >= 12 ? 'orbit' : d1 < d0 * 0.85 ? 'push-in' : d1 > d0 * 1.18 ? 'pull-back'
        : horiz >= 0.8 ? 'lateral' : 'creep';
      familyFrames.set(family, (familyFrames.get(family) ?? 0) + (shot.f1 - shot.f0));

      let prevPos: V3 | null = null;
      for (let f = shot.f0; f < shot.f1; f++) {
        const pose = shot.cameraAt(f);
        camFrames++;
        if (prevPos && vlen(vsub(pose.pos, prevPos)) * fps > 0.02) movingFrames++;
        else if (!prevPos) movingFrames++; // first frame of a shot: cut-in, not frozen
        prevPos = pose.pos;
        if (pose.pos[1] < 1.2) heightBands.low++;
        else if (pose.pos[1] <= 2.2) heightBands.eye++;
        else if (pose.pos[1] > 2.8) heightBands.high++;
        const fovKey = Math.round(pose.fov);
        fovFrames.set(fovKey, (fovFrames.get(fovKey) ?? 0) + 1);
        // Right-walk: locomoting subject whose SCREEN velocity is dominantly rightward.
        if (f + 6 < shot.f1) {
          const pose2 = shot.cameraAt(f + 6);
          let locoHere = false, rightHere = false;
          for (const s of shot.subjects) {
            if (s.role !== 'principal' && s.role !== 'witness') continue;
            const a = s.posAt(f), b = s.posAt(f + 6);
            const speed = vlen(vsub(b, a)) / (6 / fps);
            if (speed <= T.locoSpeed) continue;
            const pa = qaProjectPoint(pose, [a[0], a[1] + 1.0, a[2]], aspect);
            const pb = qaProjectPoint(pose2, [b[0], b[1] + 1.0, b[2]], aspect);
            if (pa.behind || pb.behind) continue;
            locoHere = true; locoSubjectFrames++;
            const dx = pb.x - pa.x, dyy = pb.y - pa.y;
            if (dx > 0.001 && Math.abs(dx) > 2 * Math.abs(dyy)) rightHere = true;
            dirs[Math.round(((Math.atan2(-dyy, dx) * 180 / Math.PI) + 360) / 45) % 8]++;
            if (pb.depth < pa.depth * 0.97) toward++;
            else if (pb.depth > pa.depth * 1.03) away++;
          }
          if (locoHere) locoFrames++;
          if (rightHere) rightFrames++;
        }
      }
      const mid = midOf.get(idx)!;
      for (const at of mid.subs) {
        if (at.s.role !== 'principal' || at.body.behind) continue;
        if (mid.pose.pos[0] < at.pos[0]) sideLeft++; else sideRight++;
        const cx = cxOf(at.body);
        thirds[cx < 1 / 3 ? 0 : cx < 2 / 3 ? 1 : 2]++;
      }
    });

    const share = (n: number) => (totalFrames ? n / totalFrames : 0);
    g.metrics.rightWalkFrames = rightFrames;
    g.metrics.rightWalkPctFilm = pct(share(rightFrames));
    g.metrics.locomotionFrames = locoFrames;
    g.metrics.rightWalkPctLoco = locoFrames ? pct(rightFrames / locoFrames) : '0.0 %';
    g.metrics.directionHistogram = dirs.join('/');
    g.metrics.towardAway = `${toward}/${away}`;
    g.metrics.scales = [...scaleFrames].map(([k, v]) => `${k} ${pct(share(v))}`).join(' ');
    g.metrics.moveFamilies = [...familyFrames].map(([k, v]) => `${k} ${pct(share(v))}`).join(' ');
    g.metrics.cameraMoving = camFrames ? pct(movingFrames / camFrames) : 'n/a';
    g.metrics.cameraSideLR = `${sideLeft}/${sideRight}`;
    g.metrics.heightBands = `low ${pct(heightBands.low / Math.max(camFrames, 1))} ` +
      `eye ${pct(heightBands.eye / Math.max(camFrames, 1))} high ${pct(heightBands.high / Math.max(camFrames, 1))}`;
    g.metrics.principalThirds = thirds.join('/');
    const maxFovShare = Math.max(0, ...[...fovFrames.values()].map(share));
    g.metrics.maxSingleFovShare = pct(maxFovShare);

    if (rightFrames > 0)
      add('G8', null, 'right-walk',
        `right-walk ${rightFrames} frames = ${pct(share(rightFrames))} of film, ` +
        `${locoFrames ? pct(rightFrames / locoFrames) : '?'} of locomotion — target 0% ` +
        `(walk toward/away/diagonal/left, or place the camera ahead of the motion)`);
    if (shots.length >= 8) {
      if (scaleFrames.size < 4)
        add('G8', null, 'variety', `only ${scaleFrames.size} shot scales used (${[...scaleFrames.keys()].join(',')}), need >=4`);
      for (const [k, v] of scaleFrames) if (share(v) > 0.45)
        add('G8', null, 'variety', `scale ${k} covers ${pct(share(v))} of runtime (max 45%)`);
      if (familyFrames.size < 4)
        add('G8', null, 'variety', `only ${familyFrames.size} camera-move families (${[...familyFrames.keys()].join(',')}), need >=4`);
      for (const [k, v] of familyFrames) if (share(v) > 0.40)
        add('G8', null, 'variety', `move family ${k} covers ${pct(share(v))} of runtime (max 40%)`);
    }
    if (camFrames && movingFrames / camFrames < 0.90)
      add('G8', null, 'variety', `camera effectively frozen in ${pct(1 - movingFrames / camFrames)} of frames (max 10%)`);
    if (locoSubjectFrames >= 300) {
      const maxDir = Math.max(...dirs) / locoSubjectFrames;
      const usedDirs = dirs.filter((n) => n / locoSubjectFrames >= 0.05).length;
      if (maxDir > 0.35)
        add('G8', null, 'variety', `one screen direction takes ${pct(maxDir)} of locomotion (max 35%)`);
      if (usedDirs < 4)
        add('G8', null, 'variety', `only ${usedDirs} screen directions used >=5% of locomotion (need >=4)`);
    } else {
      g.notes.push(`direction histogram reported only (${locoSubjectFrames} locomotion subject-frames < 300)`);
    }
    if (!locoFrames)
      g.notes.push('no locomotion in declared subject tracks — right-walk 0% is vacuous; ' +
        'supply trackOf/posAt for walking/riding subjects or this gate proves nothing');
    g.notes.push('side/height/thirds/FOV are report metrics (enclosed sets make hard bands false-positive); ' +
      'right-walk, scale/family spread and never-frozen are hard gates');
  }

  for (const g of gates) if (g.status !== 'skip') g.status = g.problems.length ? 'fail' : 'pass';
  const lines = [
    `QA zhangheng  shots=${shots.length} frames=${totalFrames}`,
    ...gates.map((g) => {
      const head = `${g.id} ${g.name}`.padEnd(18);
      const status = g.status.toUpperCase().padEnd(5);
      const detail = g.status === 'fail'
        ? g.problems.slice(0, 3).join(' · ') + (g.problems.length > 3 ? ` · +${g.problems.length - 3} more` : '')
        : g.status === 'skip'
          ? g.notes[0] ?? 'skipped'
          : Object.entries(g.metrics).slice(0, 3).map(([k, v]) => `${k}=${v}`).join(', ');
      return `${head}${status}${detail}`;
    }),
    ...(allowlisted.length ? [`allowlisted: ${allowlisted.join('; ')}`] : []),
  ];
  return {ok: gates.every((g) => g.status !== 'fail'), shots: shots.length, frames: totalFrames,
    gates, lines, allowlisted};
}

function signBounds(pose: QACameraPose, sign: QASign, aspect: number): Bounds & {depth: number} {
  const yaw = sign.yaw ?? 0;
  const right: V3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const [w, h] = sign.size;
  const corners: V3[] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    corners.push([
      sign.center[0] + right[0] * sx * w / 2,
      sign.center[1] + sy * h / 2,
      sign.center[2] + right[2] * sx * w / 2,
    ]);
  }
  return qaProjectCorners(pose, corners, aspect);
}

/** Throw with the failing gates listed. Skips do not throw — read report.lines for those. */
export function assertRedesignQA(input: RedesignQAInput): RedesignQAReport {
  const report = runRedesignQA(input);
  if (!report.ok) throw new Error(`Redesign QA failed:\n${report.lines.join('\n')}`);
  return report;
}

/* ------------------------------------------------ SHOT_CONTRACT adapter */
/** Structural copy of the SHOT_CONTRACT.md ShotDef (no import of shots.ts). */
export type QAShotDefLike = {
  id: number; f0: number; f1: number; place: string; name: string; move: string; scale: string;
  cam0: V3; cam1: V3; look0: V3; look1: V3; fov0: number; fov1: number;
  cast: Record<string, {x: number; z: number; activity: string} | undefined>;
  ball?: string;
};
export const QA_PLACE_X: Record<string, number> = {
  palace: 0, workshop: 16, jarHall: 32, market: 48, westGate: 64, terrace: 80,
};
export type QAAdapterOpts = {
  placeX?: Record<string, number>;
  /** Principal cast ids per shot id. Default: zhangHeng if present, else first cast entry. */
  principals?: Record<number, string[]>;
  foreground?: Record<number, string[]>;
  background?: Record<number, string[]>;
  heights?: Record<string, number>;
  /** Exact camera (e.g. camera.ts camAt). Default: smootherstep cam0->cam1 interpolation. */
  cameraAtOf?: (shot: QAShotDefLike, frame: number) => QACameraPose;
  /** World feet position for a moving subject; return undefined for the static placement. */
  trackOf?: (id: string, shot: QAShotDefLike, frame: number) => V3 | undefined;
  faceYawOf?: (id: string, shot: QAShotDefLike, frame: number) => number | undefined;
  colliders?: QACollider[];
  signs?: QASign[];
  coverBoxesByPlace?: Record<string, {name: string; min: V3; max: V3}[]>;
  allowByShot?: Record<number, QAAllow[]>;
  fps?: number; aspect?: number; sampleStep?: number;
};

/** Adapt SHOTS24-shaped data to runRedesignQA input. Cast x is local to PLACE_X, z is world. */
export function qaInputFromShots(shots: QAShotDefLike[], opts: QAAdapterOpts = {}): RedesignQAInput {
  const placeX = opts.placeX ?? QA_PLACE_X;
  const smoother = (t: number) => { const x = clamp01(t); return x * x * x * (x * (x * 6 - 15) + 10); };
  const lerp3 = (a: V3, b: V3, t: number): V3 =>
    [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  return {
    fps: opts.fps, aspect: opts.aspect, sampleStep: opts.sampleStep,
    colliders: opts.colliders, signs: opts.signs,
    shots: shots.map((shot) => {
      const px = placeX[shot.place] ?? 0;
      const castIds = Object.keys(shot.cast).filter((id) => shot.cast[id]);
      // Declared foreground layer (OTS shoulder / ECU hand) is not a witness:
      // the shot table says so in the activity string, honour it by default.
      const isForeground = (id: string) => {
        const act = shot.cast[id]?.activity ?? '';
        return /foreground|shoulder/.test(act) ||
          (qaScale(shot.scale) === 'ECU' && /hand|eyes-bokeh/.test(act));
      };
      // ECU/overhead inserts have a prop subject, not a person principal:
      // default to none (G3 notes it unchecked) unless caller declares one.
      const principals = opts.principals?.[shot.id] ??
        (qaScaleKey(shot.scale) === 'ECU' ? []
          : castIds.includes('zhangHeng') && !isForeground('zhangHeng')
            ? ['zhangHeng']
            : castIds.filter((id) => !isForeground(id)).slice(0, 1));
      return {
        id: shot.id, f0: shot.f0, f1: shot.f1, scale: shot.scale,
        name: shot.name, place: shot.place,
        // Documented allowlist applies by default (printed in the report,
        // never silent); an explicit allowByShot entry replaces it per shot.
        allow: opts.allowByShot?.[shot.id] ?? DOCUMENTED_QA_ALLOWLIST[shot.id],
        coverBoxes: opts.coverBoxesByPlace?.[shot.place],
        cameraAt: (frame: number) => {
          if (opts.cameraAtOf) return opts.cameraAtOf(shot, frame);
          const t = smoother((frame - shot.f0) / Math.max(1, shot.f1 - shot.f0 - 1));
          return {
            pos: [px + lerp3(shot.cam0, shot.cam1, t)[0], lerp3(shot.cam0, shot.cam1, t)[1], lerp3(shot.cam0, shot.cam1, t)[2]],
            look: [px + lerp3(shot.look0, shot.look1, t)[0], lerp3(shot.look0, shot.look1, t)[1], lerp3(shot.look0, shot.look1, t)[2]],
            fov: shot.fov0 + (shot.fov1 - shot.fov0) * t,
          };
        },
        subjects: castIds.map((id) => {
          const c = shot.cast[id]!;
          const role: QASubjectRole = principals.includes(id) ? 'principal'
            : opts.foreground?.[shot.id]?.includes(id) || isForeground(id) ? 'foreground'
            : opts.background?.[shot.id]?.includes(id) ? 'background' : 'witness';
          return {
            id, role,
            height: opts.heights?.[id] ?? (id === 'messenger' ? 2.3 : 1.68),
            width: id === 'messenger' ? 2.2 : 0.6,
            posAt: (frame: number) => opts.trackOf?.(id, shot, frame) ?? [px + c.x, 0, c.z] as V3,
            faceYawAt: opts.faceYawOf ? (frame: number) => opts.faceYawOf!(id, shot, frame) : undefined,
          };
        }),
      };
    }),
  };
}
