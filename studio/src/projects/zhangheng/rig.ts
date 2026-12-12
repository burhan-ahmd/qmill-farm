// rig.ts — Zhang Heng walk + acting pose library (copied/adapted from eratosthenes/rig.ts).
// NO WHITE BORDER in this project; poses only, ink outline is outermost edge.
//
// Every function is PURE and DETERMINISTIC: same inputs -> same pose, no
// Date/Math.random/state. Safe to call per frame in a Remotion render and
// safe to cache/quantize. Reuse in future videos by copying this file next
// to toon.ts (it only imports the FrontOpts type).
//
// ---------------------------------------------------------------------------
// USAGE
// ---------------------------------------------------------------------------
//   import { activityPose, walkPose, lerpPose } from "./rig";
//
//   // per character, per frame (t = seconds, frame = frame number):
//   const pose = activityPose("zhangHeng", frame / 30, frame, walking);
//   CAST.zhangHeng(new Pen(g), pose);        // pose IS a FrontOpts (+extras)
//   card.position.y = pose.bobY;             // metres, +up
//   card.rotation.z = pose.swayZ;            // radians, weight-shift roll
//
//   // blend any two poses (walk -> wave, idle -> bend, ...):
//   const p = lerpPose(walkPose(phase), wavePose(t), easeInOut(k));
//
// INTEGRATION NOTES
//   * Texture cache: characters3d.ts textureFor() must add the new fields
//     (bend/neckYaw/neckPitch/carry/reach/fat/armSwing/stride) to its cache
//     key, quantized (e.g. step 0.05), or poses will look frozen/steppy.
//   * cast.ts props (scroll/tablet/jar/rope) are drawn at fixed hand spots;
//     carry/reach move the bodyFront arms only until props follow the hands.
//   * `wave` is OMITTED when the arm is down: toon.ts raises the arm for any
//     wave !== undefined (wave: 0 still raises it). Never default it to 0.
//
// ---------------------------------------------------------------------------
// SHARED OPT CONTRACT (RigOpts = FrontOpts + the fields below)
// ---------------------------------------------------------------------------
// Existing FrontOpts fields keep their toon.ts meaning:
//   phase 0..1 walk cycle (footfalls at 0 and 0.5)   mode march/stroll/stand
//   tilt / headTilt  degrees of roll (body / head)   wave -1..1 raised arm
//   facing -1|0|1    look -1..1 (eyes)              expr, blink 0..1 lid
// New rig fields (all normalized, renderer maps them to design units):
//   bend      -0.4..1  torso pitch: 0 upright, 1 deep forward bend,
//                      negative = lean back against a load (pull/lift).
//   neckYaw   -1..1    head turn left..right. facing/look are derived from
//                      it so the face turns with the camera-facing rig.
//   neckPitch -1..1    head nod: -1 looking up, +1 looking down.
//   carry     0..1     both arms cradle a load at the chest (0 = hanging).
//   reach     0..1     dominant (right) arm reaches forward/up
//                      (0 = hanging, 1 = full reach / point).
//   fat       0..1     belly/torso fullness. Default 0.35 in every pose;
//                      override after the call for a stouter/thinner cast.
//   armSwing  -1..1    INSTANTANEOUS counter-swing: +1 right arm forward /
//                      left arm back, -1 the reverse, 0 neutral. walkPose
//                      syncs it to phase (= sin(2*pi*phase) * amplitude,
//                      matching bodyFront's internal `sw`). A renderer that
//                      honours armSwing should use it INSTEAD of deriving
//                      swing from phase, so carry can damp it.
//   stride    0..1.5  leg stride amplitude multiplier (1 = normal step);
//                      phase carries the timing, stride the size.
// Plus, on every returned Pose:
//   bobY   metres of vertical body offset (+up, crouch is negative),
//          sized for the characters3d card (idle ~0.006, walk ~0.03,
//          hop peak ~0.085).
//   swayZ  radians of whole-card roll (weight shift), ~0.01 idle,
//          ~0.03 walk, up to ~0.05 balancing/pulling.
//
// TIME BASES: `t` arguments are SECONDS. `phase` arguments are CYCLES 0..1.
// activityPose takes both t (seconds, activity clock) and frame (blink +
// walk phase, so feet stay locked to the frame grid like characters3d).
import type { FrontOpts } from "./toon";

/** FrontOpts plus the shared rig fields documented in the header. */
export type RigOpts = FrontOpts & {
  bend?: number;
  neckYaw?: number;
  neckPitch?: number;
  carry?: number;
  reach?: number;
  fat?: number;
  armSwing?: number;
  stride?: number;
};

/** A complete pose: pass straight to CAST[id](pen, pose) / bodyFront, then
 *  apply bobY/swayZ to the card transform. All numeric fields are always
 *  present (except `wave`, omitted = arm down) so poses blend cleanly. */
export type Pose = RigOpts & { bobY: number; swayZ: number };

export const DEFAULT_FAT = 0.35;

// ---------------------------------------------------------------------------
// Easing / math helpers (all pure, all clamp their inputs)
// ---------------------------------------------------------------------------
export const clamp = (x: number, a: number, b: number) =>
  Math.max(a, Math.min(b, x));
export const clamp01 = (x: number) => clamp(x, 0, 1);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const frac = (x: number) => x - Math.floor(x);

/** smoothstep between edges a..b */
export const smoothstep = (a: number, b: number, x: number) => {
  const k = clamp01((x - a) / (b - a || 1));
  return k * k * (3 - 2 * k);
};
export const easeInOut = (k: number) => smoothstep(0, 1, k);
export const easeOut = (k: number) => 1 - (1 - clamp01(k)) ** 3;
export const easeIn = (k: number) => clamp01(k) ** 3;
/** overshoot-and-settle, for hops/landings (k 0..1, peaks ~1.1) */
export const easeOutBack = (k: number) => {
  const u = clamp01(k) - 1;
  return 1 + 2.2 * u * u * u + 1.2 * u * u;
};
/** shaped sine: derivative 0 at the extremes, so motion HOLDS at each end
 *  and passes quickly through the middle (cartoon timing). Range -1..1. */
export const holdSine = (x: number) => {
  const v = Math.sin(x);
  return 1.5 * v - 0.5 * v * v * v;
};
/** 0..1 work cycle with a hold at both ends: anticipation -> effort -> hold */
export const cycle01 = (x: number) => 0.5 + 0.5 * holdSine(x);

const TAU = Math.PI * 2;
/** deterministic per-seed phase offset in radians */
const seedPhase = (seed: number) => frac(seed * 0.6180339887) * TAU;

/** Deterministic blink lid amount 0..1 (0 open, 1 shut) for a frame.
 *  Period/offset vary by seed so a cast never blinks in sync. */
export function blinkAt(frame: number, seed = 0): number {
  const period = 79 + (Math.abs(Math.floor(seed)) % 5) * 13; // 79..131 frames
  const p = frac(frame / period + frac(seed * 0.37));
  const shut = 5 / period; // ~5 frames of lid travel
  return p < shut ? Math.sin((p / shut) * Math.PI) : 0;
}

// ---------------------------------------------------------------------------
// Pose construction
// ---------------------------------------------------------------------------
type PartialPose = Partial<Pose>;

/** Fill defaults, derive facing/look from neckYaw, clamp every field to the
 *  contract ranges. Single choke point so no pose can leave the contract. */
function finalize(p: PartialPose): Pose {
  const neckYaw = clamp(p.neckYaw ?? 0, -1, 1);
  const pose: Pose = {
    phase: frac(p.phase ?? 0),
    mode: p.mode ?? "stand",
    expr: p.expr ?? "neutral",
    blink: clamp01(typeof p.blink === "number" ? p.blink : p.blink ? 1 : 0),
    tilt: clamp(p.tilt ?? 0, -14, 14),
    headTilt: clamp(p.headTilt ?? 0, -16, 16),
    facing: p.facing ?? (neckYaw > 0.35 ? 1 : neckYaw < -0.35 ? -1 : 0),
    look: clamp(p.look ?? neckYaw, -1, 1),
    bend: clamp(p.bend ?? 0, -0.4, 1),
    neckYaw,
    neckPitch: clamp(p.neckPitch ?? 0, -1, 1),
    carry: clamp01(p.carry ?? 0),
    reach: clamp01(p.reach ?? 0),
    fat: clamp01(p.fat ?? DEFAULT_FAT),
    armSwing: clamp(p.armSwing ?? 0, -1, 1),
    stride: clamp(p.stride ?? 0, 0, 1.5),
    bobY: clamp(p.bobY ?? 0, -0.06, 0.12),
    swayZ: clamp(p.swayZ ?? 0, -0.08, 0.08),
  };
  if (p.wave !== undefined) pose.wave = clamp(p.wave, -1, 1);
  if (p.lift !== undefined) pose.lift = p.lift;
  return pose;
}

/** Blend two poses. Numeric fields lerp (phase takes the shortest way
 *  round the cycle); discrete fields (mode/expr/facing) switch at k=0.5.
 *  `wave` blends from/to 0 but stays present if either side raises the arm,
 *  so the arm lowers smoothly instead of snapping down. */
export function lerpPose(a: Pose, b: Pose, k: number): Pose {
  const u = clamp01(k);
  const n = (x: number | undefined, y: number | undefined, d = 0) =>
    lerp(x ?? d, y ?? d, u);
  let dPhase = frac((b.phase ?? 0) - (a.phase ?? 0) + 0.5) - 0.5;
  if (dPhase === -0.5) dPhase = 0.5;
  const out: PartialPose = {
    phase: frac((a.phase ?? 0) + dPhase * u),
    mode: u < 0.5 ? a.mode : b.mode,
    expr: u < 0.5 ? a.expr : b.expr,
    facing: u < 0.5 ? a.facing : b.facing,
    blink: n(a.blink as number, b.blink as number),
    tilt: n(a.tilt, b.tilt),
    headTilt: n(a.headTilt, b.headTilt),
    look: n(a.look, b.look),
    bend: n(a.bend, b.bend),
    neckYaw: n(a.neckYaw, b.neckYaw),
    neckPitch: n(a.neckPitch, b.neckPitch),
    carry: n(a.carry, b.carry),
    reach: n(a.reach, b.reach),
    fat: n(a.fat, b.fat, DEFAULT_FAT),
    armSwing: n(a.armSwing, b.armSwing),
    stride: n(a.stride, b.stride),
    bobY: n(a.bobY, b.bobY),
    swayZ: n(a.swayZ, b.swayZ),
  };
  if (a.wave !== undefined || b.wave !== undefined)
    out.wave = n(a.wave, b.wave);
  if (a.lift !== undefined || b.lift !== undefined)
    out.lift = n(a.lift, b.lift, 60);
  return finalize(out);
}

// ---------------------------------------------------------------------------
// Locomotion
// ---------------------------------------------------------------------------
/** Walk cycle. phase = cycles 0..1 (footfalls at 0 / 0.5, body lowest at
 *  contact, highest at passing 0.25 / 0.75). speed ~0.5 stroll, 1 normal,
 *  1.6 brisk: scales stride, arm counter-swing, forward lean and bob.
 *  The caller advances phase (e.g. phase = frame / 36 for a hero stroll). */
export function walkPose(phase: number, speed = 1): Pose {
  const s = clamp(speed, 0.2, 2);
  const ph = frac(phase);
  const swing = Math.sin(TAU * ph);
  const stride = clamp(0.5 + 0.5 * s, 0.3, 1.45);
  return finalize({
    phase: ph,
    mode: s < 0.85 ? "stroll" : "march",
    expr: "neutral",
    bend: 0.04 + 0.06 * s, // slight forward drive, more when hurrying
    neckYaw: -0.12 * swing, // head counter-rotates against the shoulders
    neckPitch: 0.05,
    carry: 0,
    reach: 0.08,
    armSwing: swing * clamp(0.4 + 0.38 * s, 0, 1),
    stride,
    lift: 24 + 36 * stride, // bodyFront foot lift, design units
    tilt: 1.2 * swing,
    headTilt: -1.5 * swing,
    bobY: 0.02 * s * (0.5 - 0.5 * Math.cos(2 * TAU * ph)),
    swayZ: 0.03 * swing, // weight over the stance foot
  });
}

/** Stiff, upright march-in-place / parade step: high knees, big counter-
 *  swing, chin up, almost no roll. phase = cycles 0..1. */
export function marchPose(phase: number): Pose {
  const ph = frac(phase);
  const swing = Math.sin(TAU * ph);
  return finalize({
    phase: ph,
    mode: "march",
    expr: "stern",
    bend: 0.02,
    neckYaw: -0.08 * swing,
    neckPitch: -0.12, // chin up
    reach: 0.12,
    armSwing: swing * 0.95,
    stride: 1.15,
    lift: 78,
    tilt: 0.6 * swing,
    headTilt: -0.8 * swing,
    bobY: 0.028 * Math.abs(Math.cos(TAU * ph)),
    swayZ: 0.012 * swing,
  });
}

/** Standing idle with life: breathing bob, slow weight shift, wandering
 *  gaze. seed desyncs a cast. t = seconds. */
export function idlePose(t: number, seed = 0): Pose {
  const ph = seedPhase(seed);
  const breathe = Math.sin(t * 1.7 + ph);
  const wander =
    0.45 * Math.sin(t * 0.37 + ph * 2.1) + 0.2 * Math.sin(t * 0.91 + ph);
  return finalize({
    mode: "stand",
    expr: "neutral",
    blink: blinkAt(Math.round(t * 30), seed),
    bend: 0.03 + 0.015 * breathe,
    neckYaw: wander,
    neckPitch: 0.08 * Math.sin(t * 0.53 + ph * 1.3),
    reach: 0.05,
    armSwing: 0.06 * Math.sin(t * 1.3 + ph),
    stride: 0.12, // feet planted, slight stance width
    tilt: 0.8 * Math.sin(t * 0.45 + ph),
    headTilt: 1.6 * Math.sin(t * 0.58 + ph * 1.7),
    bobY: 0.006 + 0.006 * breathe,
    swayZ: 0.012 * Math.sin(t * 0.45 + ph),
  });
}

// ---------------------------------------------------------------------------
// Acting primitives (t = seconds unless noted)
// ---------------------------------------------------------------------------
/** Forward bend by amount 0..1 (0 upright, 1 deep stoop to the ground).
 *  Head follows the hands down; arms reach toward the work. t adds breath. */
export function bendPose(amount: number, t = 0): Pose {
  const a = easeInOut(amount);
  return finalize({
    mode: "stand",
    expr: a > 0.75 ? "pained" : "neutral",
    bend: a,
    neckPitch: 0.65 * a,
    neckYaw: 0.1 * Math.sin(t * 0.8),
    carry: 0.25 * a,
    reach: 0.75 * a,
    armSwing: 0.05 * Math.sin(t * 1.7),
    stride: 0.35 + 0.3 * a, // widen stance as the load comes forward
    tilt: 1.5 * a * Math.sin(t * 0.6),
    headTilt: 2 * a,
    bobY: -0.04 * a + 0.004 * Math.sin(t * 1.7),
    swayZ: 0.015 * a * Math.sin(t * 0.6),
  });
}

/** Cradling a load at the chest by amount 0..1. Arms are occupied, so
 *  armSwing is damped out; body leans back slightly under the weight and
 *  the gaze drops to the load. Blend with walkPose to carry while walking. */
export function carryPose(amount: number, t = 0): Pose {
  const a = clamp01(amount);
  const sway = Math.sin(t * 1.1);
  return finalize({
    mode: "stand",
    expr: a > 0.8 ? "pained" : "smile_closed",
    bend: 0.14 * a,
    neckPitch: 0.3 * a + 0.05 * Math.sin(t * 0.9),
    neckYaw: 0.15 * Math.sin(t * 0.5),
    carry: a,
    reach: 0.2 * a,
    armSwing: (1 - a) * 0.08 * Math.sin(t * 1.4),
    stride: 0.3,
    tilt: 1.6 * sway * a,
    headTilt: -1.6 * sway * a, // head stays level over the load
    bobY: -0.012 * a + 0.005 * Math.sin(t * 2.2),
    swayZ: 0.02 * sway * a,
  });
}

/** Turn the head: yaw -1..1 left..right, pitch -1 up .. +1 down.
 *  facing/look derive from yaw; shoulders follow a little. */
export function neckTurnPose(yaw: number, pitch = 0): Pose {
  const y = clamp(yaw, -1, 1);
  const p = clamp(pitch, -1, 1);
  return finalize({
    mode: "stand",
    expr: "neutral",
    bend: 0.05 + 0.12 * Math.max(0, p),
    neckYaw: y,
    neckPitch: p,
    reach: 0.05,
    stride: 0.15,
    tilt: 1.8 * y,
    headTilt: 4 * y, // roll into the turn, reads as curiosity
    bobY: 0.004 - 0.006 * Math.max(0, p),
    swayZ: 0.01 * y,
  });
}

/** Friendly raised-arm wave / beckon, with a happy bounce. */
export function wavePose(t: number): Pose {
  const w = holdSine(t * 6.5);
  const bounce = Math.abs(Math.sin(t * 3.25));
  return finalize({
    mode: "stand",
    expr: bounce > 0.7 ? "laugh" : "grin",
    wave: w,
    bend: -0.03,
    neckYaw: 0.35 + 0.15 * w, // look toward the waving hand / customer
    neckPitch: -0.1,
    reach: 0.85,
    armSwing: 0.15 * w,
    stride: 0.25,
    tilt: -2 - 1.5 * w,
    headTilt: 3 + 2 * w,
    bobY: 0.02 * bounce,
    swayZ: -0.025 - 0.015 * w,
  });
}

/** Hauling a rope/load: reach forward (anticipation), lean back and heave
 *  with a hold + strain tremble, release, repeat (~2.4 s cycle). */
export function pullPose(t: number): Pose {
  const haul = cycle01(t * (TAU / 2.4)); // 0 reaching, 1 heaved back
  const strain = smoothstep(0.7, 1, haul);
  const tremble = strain * Math.sin(t * 31) * 0.006;
  return finalize({
    mode: "stand",
    expr: strain > 0.4 ? "stern" : "neutral",
    bend: lerp(0.55, -0.32, haul), // fold forward -> lean back on the rope
    neckPitch: lerp(0.35, -0.25, haul),
    neckYaw: 0.1 * Math.sin(t * 1.3),
    carry: lerp(0.1, 0.45, haul), // hands come into the chest on the heave
    reach: lerp(0.95, 0.25, haul),
    armSwing: lerp(0.5, -0.4, haul),
    stride: 0.85, // braced stance
    tilt: lerp(2, -3, haul),
    headTilt: lerp(3, -4, haul),
    bobY: lerp(0.01, -0.025, haul) + tremble,
    swayZ: lerp(0.01, -0.04, haul) + tremble,
  });
}

/** Lift a heavy jar: deep crouch and grip, rise with the load into a carry,
 *  hold with tremble, set it back down (~3.2 s cycle). */
export function liftPose(t: number): Pose {
  const up = cycle01(t * (TAU / 3.2)); // 0 crouched at the jar, 1 standing
  const strain = smoothstep(0.55, 0.85, up) * (1 - smoothstep(0.95, 1, up));
  const tremble = smoothstep(0.8, 1, up) * Math.sin(t * 27) * 0.005;
  return finalize({
    mode: "stand",
    expr: up > 0.92 ? "relief" : strain > 0.3 ? "pained" : "neutral",
    bend: lerp(0.85, 0.1, up),
    neckPitch: lerp(0.7, 0.15, up),
    carry: lerp(0.3, 0.9, up),
    reach: lerp(0.85, 0.3, up),
    armSwing: lerp(0.3, -0.1, up),
    stride: lerp(0.8, 0.4, up),
    tilt: lerp(3, -1.5, up),
    headTilt: lerp(4, -2, up),
    bobY: lerp(-0.045, 0.012, up) + tremble,
    swayZ: lerp(0.03, -0.015, up) + tremble,
  });
}

/** Writing on a tablet/scroll: stooped, gaze down, pen hand sweeps line by
 *  line with small letter-teeth jitter and a nod at each line end. */
export function writePose(t: number): Pose {
  const stroke = cycle01(t * 4.6); // one written line, hold at each end
  const teeth = Math.sin(t * 18);
  return finalize({
    mode: "stand",
    expr: "smile_closed",
    bend: 0.38 + 0.05 * stroke,
    neckPitch: 0.68,
    neckYaw: lerp(-0.25, 0.35, stroke), // eyes follow the pen across
    carry: 0.55, // tablet arm
    reach: 0.45 + 0.18 * stroke + 0.03 * teeth, // pen arm travels
    armSwing: 0.1 * Math.sin(t * 4.6) + 0.03 * teeth,
    stride: 0.25,
    tilt: 1.5 + stroke,
    headTilt: lerp(-3, 3.5, stroke) + 0.5 * teeth,
    bobY: -0.01 + 0.008 * Math.abs(Math.sin(t * 4.6)),
    swayZ: 0.012 * Math.sin(t * 2.3),
  });
}

/** Counting coins: dip into the purse, lift each coin to eye level, nod it
 *  into the count, happy bounce. Beat ~1.4 s. */
export function countPose(t: number): Pose {
  const beat = cycle01(t * 4.4); // 0 hand in purse, 1 coin held up
  const nod = Math.abs(Math.sin(t * 4.4));
  return finalize({
    mode: "stand",
    expr: beat > 0.6 ? "grin" : "smile",
    bend: lerp(0.42, 0.12, beat),
    neckPitch: lerp(0.65, -0.05, beat), // purse -> coin at eye level
    neckYaw: 0.2 * beat,
    carry: 0.6, // purse arm presents the takings
    reach: lerp(0.3, 0.8, beat),
    armSwing: lerp(-0.25, 0.35, beat),
    stride: 0.3,
    tilt: lerp(2, -2, beat),
    headTilt: lerp(4, -3, beat) + 1.5 * nod,
    bobY: 0.018 * nod,
    swayZ: 0.02 * Math.sin(t * 2.2),
  });
}

/** Balancing a jar on the head while stepping carefully: small steps, arms
 *  correcting, torso sways but the head stays level (counter-roll). */
export function balancePose(t: number): Pose {
  const stepPhase = frac(t * 0.55);
  const sway = Math.sin(t * 2.2);
  const correct = holdSine(t * 1.7);
  return finalize({
    phase: stepPhase,
    mode: "stroll",
    expr: "smile_closed",
    bend: 0.04,
    neckYaw: 0.3 * Math.sin(t * 0.8), // watch the path, check the jar
    neckPitch: -0.08,
    carry: 0.2,
    reach: 0.55 + 0.2 * correct, // free arm out for balance
    wave: 0.45 * correct, // raised hand steadies the jar, correcting
    armSwing: 0.35 * Math.sin(TAU * stepPhase),
    stride: 0.55, // short careful steps
    lift: 34,
    tilt: 3.2 * sway,
    headTilt: -3.2 * sway, // counter-roll: jar stays level
    bobY: 0.014 * (0.5 - 0.5 * Math.cos(2 * TAU * stepPhase)),
    swayZ: 0.045 * sway,
  });
}

/** Child hop: crouch (anticipation) -> stretched in the air -> land.
 *  ~0.9 s cycle. Blend with walkPose (stride kept) for a hopping walk. */
export function hopPose(t: number): Pose {
  const s = Math.sin(t * (TAU / 0.9));
  const air = s > 0 ? holdSine(t * (TAU / 0.9)) : 0;
  const crouch = Math.max(0, -s);
  return finalize({
    mode: "stand",
    expr: air > 0.4 ? "laugh" : "grin",
    bend: 0.5 * crouch - 0.1 * air, // fold down, stretch up
    neckPitch: 0.4 * crouch - 0.3 * air,
    neckYaw: 0.2 * Math.sin(t * 3.5),
    carry: 0.35,
    reach: 0.3 + 0.6 * air, // arms fly up in the air
    wave: air > 0.05 ? 0.6 * air : undefined,
    armSwing: 0.5 * Math.sin(t * (TAU / 0.9) - 0.6),
    stride: 0.6, // legs tuck (renderer reads stride + bobY)
    tilt: 3 * Math.sin(t * 3.5) * Math.max(air, crouch),
    headTilt: -4 * air + 3 * crouch,
    bobY: 0.085 * air - 0.035 * crouch,
    swayZ: 0.03 * Math.sin(t * 3.5),
  });
}

/** Pointing at the sky / a landmark: full reach, gaze up the arm, slow
 *  sweep as if tracing stars or a shadow line, tiptoe stretch. */
export function pointPose(t: number): Pose {
  const sweep = holdSine(t * 1.4);
  return finalize({
    mode: "stand",
    expr: "smile",
    bend: -0.08, // chest open, leaning back into the gesture
    neckYaw: 0.55 + 0.3 * sweep,
    neckPitch: -0.55 + 0.15 * Math.cos(t * 1.4),
    carry: 0.15,
    reach: 1,
    armSwing: 0.3 + 0.2 * sweep,
    stride: 0.45, // wide planted stance
    tilt: -2.5 + 1.5 * sweep,
    headTilt: -4 + 2 * sweep,
    bobY: 0.022 + 0.008 * Math.sin(t * 2.8), // tiptoe
    swayZ: -0.02 + 0.012 * sweep,
  });
}

// ---------------------------------------------------------------------------
// Per-character activities
// ---------------------------------------------------------------------------
export type ActivityId =
  | "zhangHeng" | "emperor" | "courtOfficial" | "bronzeFounder"
  | "apprenticeBoy" | "scribeWoman" | "guard" | "marketWoman"
  | "teaSeller" | "messenger" | "farmerWitness" | "servantGirl";

export const ACTIVITY_IDS: ActivityId[] = [
  "zhangHeng", "emperor", "courtOfficial", "bronzeFounder", "apprenticeBoy",
  "scribeWoman", "guard", "marketWoman", "teaSeller", "messenger",
  "farmerWitness", "servantGirl",
];

/** blink/idle seed + walk speed + cycle offset per character (desync). */
const CAST_RIG: Record<ActivityId, { seed: number; speed: number; off: number; fat: number }> = {
  zhangHeng: { seed: 31, speed: 0.8, off: 0.0, fat: 0.3 },
  emperor: { seed: 23, speed: 0.6, off: 0.7, fat: 0.45 },
  courtOfficial: { seed: 47, speed: 0.65, off: 1.9, fat: 0.85 },
  bronzeFounder: { seed: 53, speed: 0.7, off: 3.1, fat: 0.55 },
  apprenticeBoy: { seed: 11, speed: 1.15, off: 4.3, fat: 0.18 },
  scribeWoman: { seed: 59, speed: 0.7, off: 0.4, fat: 0.65 },
  guard: { seed: 61, speed: 1.05, off: 1.2, fat: 0.45 },
  marketWoman: { seed: 67, speed: 0.9, off: 5.0, fat: 0.55 },
  teaSeller: { seed: 41, speed: 0.55, off: 3.8, fat: 0.22 },
  messenger: { seed: 71, speed: 1.5, off: 0.2, fat: 0.55 },
  farmerWitness: { seed: 73, speed: 0.85, off: 4.9, fat: 0.52 },
  servantGirl: { seed: 79, speed: 1.1, off: 2.6, fat: 0.15 },
};

const hashId = (id: string) => {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 997;
};

/** Standing signature activity per character (full body: bend/carry/reach/
 *  neck/arms/legs all move; nobody is a frozen card with a nodding head). */
function standingActivity(id: ActivityId, t: number): Pose {
  switch (id) {
    case "zhangHeng": {
      // present jar (carry, proud) <-> bend & listen to the jar, then point direction
      const cyc = cycle01(t * 0.6);
      const present = carryPose(0.75, t); present.expr = "earnest"; present.neckPitch = 0.15;
      const listen = bendPose(0.55, t); listen.carry = 0.6; listen.neckYaw = 0.55; listen.neckPitch = 0.55; listen.expr = "earnest";
      return lerpPose(present, listen, cyc);
    }
    case "emperor": {
      // solemn tablet carry, curious neck turns; never smiles
      const p = carryPose(0.8, t); p.expr = "solemn"; p.bend = 0.05;
      p.neckYaw = 0.65 * holdSine(t * 0.9); p.neckPitch = 0.1 + 0.15 * Math.sin(t * 0.7);
      p.facing = p.neckYaw > 0.35 ? 1 : p.neckYaw < -0.35 ? -1 : 0; p.look = clamp(p.neckYaw, -1, 1);
      return p;
    }
    case "courtOfficial": {
      // belly laugh + point, fan in other hand; head thrown back at laugh peak
      const laugh = cycle01(t * 1.6);
      const p = pointPose(t); p.expr = laugh > 0.45 ? "laugh" : "grin";
      p.bend = lerp(0.18, -0.22, laugh); p.neckPitch = lerp(0.2, -0.5, laugh);
      p.carry = 0.25; p.bobY = 0.02 * Math.abs(Math.sin(t * 3.2)); p.stride = 0.5;
      return p;
    }
    case "bronzeFounder": {
      // hammer/tongs work cycle: wind-up lean back -> strike bend, focused
      const strike = cycle01(t * 1.1);
      const p = pullPose(t * 0.9); p.expr = "focused"; p.stride = 0.85;
      p.bend = lerp(-0.15, 0.5, strike); p.neckPitch = lerp(-0.1, 0.45, strike); p.reach = lerp(0.9, 0.45, strike);
      return p;
    }
    case "apprenticeBoy": {
      // bellows push (both hands, whole-body bend) / charcoal basket carry bounce
      const push = cycle01(t * 1.3);
      const p = bendPose(lerp(0.15, 0.7, push), t);
      p.carry = 0.7; p.expr = push > 0.7 ? "pained" : "grin"; p.stride = 0.7;
      p.bobY = -0.02 * push + 0.01 * Math.abs(Math.sin(t * 2.6));
      return p;
    }
    case "scribeWoman": {
      // write on bamboo slips, glance up to listen
      const listen = smoothstep(0.78, 0.95, cycle01(t * 0.5));
      const write = writePose(t); write.expr = "smile_closed"; write.carry = 0.55;
      const up = neckTurnPose(0.4, -0.3); up.carry = 0.55; up.expr = "earnest"; up.bend = 0.1;
      return lerpPose(write, up, listen);
    }
    case "guard": {
      // march in place, halt + scan (halberd planted, shield steady)
      const cyc = frac(t / 8);
      const halt = smoothstep(0.58, 0.68, cyc) * (1 - smoothstep(0.92, 1, cyc));
      const march = marchPose(t * 0.8);
      const scan = neckTurnPose(0.85 * holdSine(t * 1.4), 0.05);
      scan.expr = "stern"; scan.reach = 0.2; scan.stride = 0.5;
      return lerpPose(march, scan, halt);
    }
    case "marketWoman": {
      // present silk bolt + beckon customers, gaze sweeping crowd
      const p = wavePose(t); p.carry = 0.65; p.expr = "grin";
      p.neckYaw = 0.55 * holdSine(t * 1.0);
      p.facing = p.neckYaw > 0.35 ? 1 : p.neckYaw < -0.35 ? -1 : 0; p.look = clamp(p.neckYaw, -1, 1);
      p.stride = 0.4; p.phase = frac(t * 0.5);
      return p;
    }
    case "teaSeller": {
      // permanent stoop, pour cycle: bowed head watching stream, tray steady
      const pour = cycle01(t * 0.8);
      const p = bendPose(0.42 + 0.12 * pour, t);
      p.expr = "smile_closed"; p.carry = 0.35; p.reach = lerp(0.55, 0.85, pour);
      p.neckPitch = 0.55; p.neckYaw = -0.3; p.stride = 0.35;
      return p;
    }
    case "messenger": {
      // stagger-stop exhaustion <-> bow + present report tube
      const bow = cycle01(t * 0.55);
      const stagger = bendPose(0.65, t); stagger.expr = "nervous"; stagger.carry = 0.7;
      stagger.tilt = 4 * Math.sin(t * 1.8); stagger.bobY = -0.03 + 0.012 * Math.sin(t * 3.6);
      const present = bendPose(0.45, t); present.carry = 0.95; present.expr = "earnest"; present.neckPitch = 0.5;
      return lerpPose(stagger, present, bow);
    }
    case "farmerWitness": {
      // point at trembling ground, tremor shake, bend to touch earth
      const touch = smoothstep(0.7, 0.9, cycle01(t * 0.45));
      const point = pointPose(t); point.expr = "alarmed"; point.neckPitch = 0.45; point.bend = 0.25;
      point.tilt = 1.2 * Math.sin(t * 17); point.bobY = 0.008 * Math.sin(t * 23); // tremor
      const bend = bendPose(0.8, t); bend.expr = "alarmed"; bend.carry = 0.3;
      return lerpPose(point, bend, touch);
    }
    case "servantGirl": {
      // careful toad carry, startled hop + point when ball drops
      const startle = smoothstep(0.75, 0.92, cycle01(t * 0.5));
      const carry = carryPose(0.85, t); carry.expr = "earnest"; carry.neckPitch = 0.35;
      const hop = hopPose(t); hop.carry = 0.6; hop.expr = "shock";
      return lerpPose(carry, hop, startle);
    }
  }
}

/**
 * Full-motion activity pose for one of the 12 cast ids (unknown ids fall
 * back to a seeded idle/walk, so future casts work before they get a
 * signature activity).
 *
 *   id       cast id, e.g. "eratosthenes"
 *   t        seconds (activity clock; offset per character internally)
 *   frame    frame number (blink + walk phase stay frame-locked)
 *   walking  true: legs walk at the character's own speed while the upper
 *            body keeps its signature activity (scroll/tablet/jar carried,
 *            rope pulled, jar balanced, child hops along). Feet never
 *            freeze under a moving torso.
 */
export function activityPose(
  id: string,
  t: number,
  frame: number,
  walking: boolean,
): Pose {
  const spec = (CAST_RIG as Record<string, typeof CAST_RIG[ActivityId]>)[id];
  const seed = spec?.seed ?? hashId(id);
  const tt = t + (spec?.off ?? frac(seed * 0.37) * 6);
  const act = spec ? standingActivity(id as ActivityId, tt) : idlePose(tt, seed);
  // micro idle overlay: even during a held beat (listening, thinking) the
  // breath/sway/gaze keep moving — nobody freezes mid-activity
  let pose = lerpPose(act, idlePose(tt, seed), 0.12);
  pose.phase = act.phase; pose.mode = act.mode; pose.expr = act.expr;
  pose.stride = act.stride; pose.lift = act.lift;
  pose = finalize(pose);
  if (walking) {
    const speed = spec?.speed ?? 0.9;
    // walk phase from the frame grid: ~36 frames/cycle at speed 1
    const walk = id === "guard"
      ? marchPose(frame / 33)
      : id === "messenger"
        ? marchPose(frame / 24)
        : walkPose(frame / (36 / speed), speed);
    // legs/phase/bob from the walk, signature upper body from the activity
    pose = lerpPose(act, walk, 0.55);
    pose.mode = walk.mode;
    pose.expr = act.expr; // keep the activity face, not the walk's neutral
    pose.phase = walk.phase;
    pose.stride = walk.stride;
    pose.lift = walk.lift;
    pose.carry = Math.max(act.carry ?? 0, (pose.carry ?? 0) * 0.9);
    pose.reach = Math.max((act.reach ?? 0) * 0.85, pose.reach ?? 0);
    // occupied arms don't swing: damp counter-swing by the load
    pose.armSwing = (walk.armSwing ?? 0) * (1 - 0.75 * (pose.carry ?? 0));
    pose.bobY = (walk.bobY ?? 0) + Math.max(0, act.bobY) * 0.5;
    if (id === "servantGirl")
      pose.bobY = (walk.bobY ?? 0) + Math.max(0, hopPose(tt).bobY) * 0.55;
    if (id === "messenger") pose.stride = 0.7; // travelling steps, still careful
    if (id === "messenger") { pose.bend = 0.3; pose.carry = Math.max(pose.carry ?? 0, 0.7); } // exhausted run-in, tube clutched
    pose = finalize(pose);
  }
  pose.blink = blinkAt(frame, seed);
  pose.fat = spec?.fat ?? DEFAULT_FAT; // per-character fat volume (rig-details)
  return pose;
}
