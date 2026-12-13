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
//   holdL/R   0..1    per-side carry; explicit hold beats reach/wave on that
//                      side, carry alone is overridden per-side by reach/wave
//                      (arm priority bug fix — both arms always render).
//   reachL    -1..1   left reach (mirror of reach). waveL: left wave.
//   propTiltL/R deg   held-prop wrist roll (hammer/pour/hoe/brush).
//   shake     0..1    tremor (card jitter in characters3d).
//   stance    0..1    standing weight-shift stepping; default 0.55 standing,
//                      ~0 only for bow/hold beats. NOBODY idles frozen.
//   swing     -1..1   instantaneous counter-swing (= armSwing, renderer field).
//   founderTool / apprenticeProp / teaStream / hoeRest: cast prop states.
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
    tilt: clamp(p.tilt ?? 0, -16, 16),
    headTilt: clamp(p.headTilt ?? 0, -19, 19),
    facing: p.facing ?? (neckYaw > 0.35 ? 1 : neckYaw < -0.35 ? -1 : 0),
    look: clamp(p.look ?? neckYaw, -1, 1),
    bend: clamp(p.bend ?? 0, -0.4, 1),
    neckYaw,
    neckPitch: clamp(p.neckPitch ?? 0, -1, 1),
    carry: clamp01(p.carry ?? 0),
    reach: clamp(p.reach ?? 0, -1, 1), // - = across body
    fat: clamp01(p.fat ?? DEFAULT_FAT),
    armSwing: clamp(p.armSwing ?? p.swing ?? 0, -1, 1),
    stride: clamp(p.stride ?? 0, 0, 1.5),
    bobY: clamp(p.bobY ?? 0, -0.075, 0.13),
    swayZ: clamp(p.swayZ ?? 0, -0.095, 0.095),
    reachL: clamp(p.reachL ?? 0, -1, 1),
    propTiltL: clamp(p.propTiltL ?? 0, -75, 75),
    propTiltR: clamp(p.propTiltR ?? 0, -75, 75),
    shake: clamp01(p.shake ?? 0),
    // no-idle default: standing poses step in place unless a pose opts out (bow)
    stance: clamp01(p.stance ?? ((p.mode ?? "stand") === "stand" ? 0.55 : 0)),
    swing: clamp(p.swing ?? p.armSwing ?? 0, -1, 1),
  };
  if (p.wave !== undefined) pose.wave = clamp(p.wave, -1, 1);
  if (p.waveL !== undefined) pose.waveL = clamp(p.waveL, -1, 1);
  if (p.holdL !== undefined) pose.holdL = clamp01(p.holdL);
  if (p.holdR !== undefined) pose.holdR = clamp01(p.holdR);
  if (p.lift !== undefined) pose.lift = p.lift;
  if (p.founderTool !== undefined) pose.founderTool = p.founderTool;
  if (p.apprenticeProp !== undefined) pose.apprenticeProp = p.apprenticeProp;
  if (p.teaStream !== undefined) pose.teaStream = clamp01(p.teaStream);
  if (p.hoeRest !== undefined) pose.hoeRest = clamp01(p.hoeRest);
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
    reachL: n(a.reachL, b.reachL),
    propTiltL: n(a.propTiltL, b.propTiltL),
    propTiltR: n(a.propTiltR, b.propTiltR),
    shake: n(a.shake, b.shake),
    stance: n(a.stance, b.stance),
    swing: n(a.swing ?? a.armSwing, b.swing ?? b.armSwing),
  };
  if (a.wave !== undefined || b.wave !== undefined)
    out.wave = n(a.wave, b.wave);
  if (a.waveL !== undefined || b.waveL !== undefined)
    out.waveL = n(a.waveL, b.waveL);
  // explicit holds blend from effective hold (hold ?? carry) so a hold pose can
  // blend into a carry pose without the arm snapping; neither explicit => stay
  // undefined so carry+reach/wave per-side override keeps working after blends
  if (a.holdL !== undefined || b.holdL !== undefined)
    out.holdL = n(a.holdL ?? a.carry, b.holdL ?? b.carry);
  if (a.holdR !== undefined || b.holdR !== undefined)
    out.holdR = n(a.holdR ?? a.carry, b.holdR ?? b.carry);
  out.founderTool = u < 0.5 ? a.founderTool : b.founderTool;
  out.apprenticeProp = u < 0.5 ? a.apprenticeProp : b.apprenticeProp;
  if (a.teaStream !== undefined || b.teaStream !== undefined)
    out.teaStream = n(a.teaStream, b.teaStream, 1);
  if (a.hoeRest !== undefined || b.hoeRest !== undefined)
    out.hoeRest = n(a.hoeRest, b.hoeRest, 1);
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
  const stride = clamp(0.6 + 0.5 * s, 0.45, 1.45);
  const stroll = s < 0.85;
  return finalize({
    phase: ph,
    mode: stroll ? "stroll" : "march",
    expr: "neutral",
    bend: 0.06 + 0.09 * s + 0.035 * Math.sin(2 * TAU * ph), // forward drive, pulsing per step
    neckYaw: -0.22 * swing, // head counter-rotates against the shoulders
    neckPitch: 0.06 + 0.06 * Math.sin(2 * TAU * ph),
    carry: 0,
    reach: 0.1,
    // big counter-swing; swing (instantaneous) mirrors it for the renderer
    armSwing: swing * clamp(0.55 + 0.45 * s, 0, 1.25),
    swing: swing * clamp(0.55 + 0.45 * s, 0, 1.25),
    stride,
    // renderer halves stroll lift (x0.55) vs march (x1.25): compensate so the
    // knee bend reads at hero-stroll speed too, not just on the march
    lift: stroll ? 52 + 44 * stride : 34 + 30 * stride,
    tilt: 2.2 * swing,
    headTilt: -2.6 * swing,
    bobY: 0.032 * s * (0.5 - 0.5 * Math.cos(2 * TAU * ph)),
    swayZ: 0.045 * swing, // weight over the stance foot
    stance: 0,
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
    bend: 0.03 + 0.025 * Math.sin(2 * TAU * ph),
    neckYaw: -0.16 * swing,
    neckPitch: -0.16, // chin up
    reach: 0.14,
    armSwing: swing * 1.2,
    swing: swing * 1.2,
    stride: 1.28,
    lift: 86, // high knees
    tilt: 1.2 * swing,
    headTilt: -1.6 * swing,
    bobY: 0.04 * Math.abs(Math.cos(TAU * ph)),
    swayZ: 0.02 * swing,
    stance: 0,
  });
}

/** Standing idle with life: breathing bob, slow weight shift, wandering
 *  gaze. seed desyncs a cast. t = seconds. */
export function idlePose(t: number, seed = 0): Pose {
  const ph = seedPhase(seed);
  const breathe = Math.sin(t * 1.7 + ph);
  const wander =
    0.6 * Math.sin(t * 0.37 + ph * 2.1) + 0.3 * Math.sin(t * 0.91 + ph);
  const step = Math.sin(t * 2.1 + ph);
  return finalize({
    mode: "stand",
    expr: "neutral",
    blink: blinkAt(Math.round(t * 30), seed),
    phase: frac(t * 0.42 + ph),
    stance: 0.7, // weight-shift stepping: idle is never frozen
    bend: 0.05 + 0.04 * breathe,
    neckYaw: wander,
    neckPitch: 0.18 * Math.sin(t * 0.53 + ph * 1.3),
    reach: 0.14 + 0.12 * Math.sin(t * 1.1 + ph),
    reachL: 0.1 + 0.12 * Math.sin(t * 1.1 + ph + Math.PI),
    armSwing: 0.2 * step,
    swing: 0.2 * step,
    stride: 0.75,
    tilt: 1.7 * Math.sin(t * 0.45 + ph),
    headTilt: 3 * Math.sin(t * 0.58 + ph * 1.7),
    bobY: 0.01 + 0.01 * breathe + 0.006 * Math.abs(step),
    swayZ: 0.026 * Math.sin(t * 0.45 + ph),
  });
}

// ---------------------------------------------------------------------------
// Acting primitives (t = seconds unless noted)
// ---------------------------------------------------------------------------
/** Forward bend by amount 0..1 (0 upright, 1 deep stoop to the ground).
 *  Head follows the hands down; arms reach toward the work. t adds breath. */
export function bendPose(amount: number, t = 0): Pose {
  const a = Math.max(0.84, easeInOut(amount));
  const work = Math.sin(t * 1.9); // repeated reach-and-pull inside the stoop
  return finalize({
    mode: "stand",
    expr: a > 0.75 ? "pained" : "neutral",
    phase: frac(t * 0.45),
    stance: 0.65,
    bend: a + 0.05 * work * a + 0.02 * Math.sin(t * 1.7),
    neckPitch: 0.82 * a + 0.1 * work,
    neckYaw: 0.3 * Math.sin(t * 0.9),
    carry: 0.2 * a,
    reach: 0.85 * a + 0.16 * work,
    reachL: 0.55 * a - 0.12 * work,
    armSwing: 0.12 * Math.sin(t * 1.7),
    stride: 0.5 + 0.45 * a, // widen stance as the load comes forward
    tilt: 2.4 * a * Math.sin(t * 0.7),
    headTilt: 3 * a + 1.5 * Math.sin(t * 0.9),
    bobY: -0.05 * a + 0.009 * Math.sin(t * 1.9),
    swayZ: 0.026 * a * Math.sin(t * 0.7),
    shake: 0.12 * a,
  });
}

/** Cradling a load at the chest by amount 0..1. Arms are occupied, so
 *  armSwing is damped out; body leans back slightly under the weight and
 *  the gaze drops to the load. Blend with walkPose to carry while walking. */
export function carryPose(amount: number, t = 0): Pose {
  const a = clamp01(amount);
  const sway = Math.sin(t * 1.25);
  const heave = Math.sin(t * 2.6); // load rises/falls with each step-shift
  return finalize({
    mode: "stand",
    expr: a > 0.8 ? "pained" : "smile_closed",
    phase: frac(t * 0.45),
    stance: 0.65,
    bend: 0.18 * a + 0.05 * heave,
    neckPitch: 0.35 * a + 0.14 * Math.sin(t * 0.9), // load -> path -> load
    neckYaw: 0.35 * Math.sin(t * 0.7),
    carry: a,
    reach: 0.25 * a,
    armSwing: (1 - a) * 0.14 * Math.sin(t * 1.4),
    stride: 0.7,
    tilt: 2.7 * sway * Math.max(a, 0.4),
    headTilt: -2.7 * sway * Math.max(a, 0.4), // head stays level over the load
    bobY: -0.018 * a + 0.011 * heave,
    swayZ: 0.036 * sway * Math.max(a, 0.4),
    shake: 0.14 * a,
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
    stance: 0.6,
    bend: 0.06 + 0.2 * Math.max(0, p) - 0.08 * Math.max(0, -p),
    neckYaw: y,
    neckPitch: p,
    reach: 0.5 * Math.max(0, y) + 0.08, // arm gestures toward the look
    reachL: 0.5 * Math.max(0, -y) + 0.08,
    stride: 0.7,
    tilt: 3.2 * y,
    headTilt: 6 * y, // roll into the turn, reads as curiosity
    bobY: 0.009 - 0.012 * Math.max(0, p) + 0.006 * Math.max(0, -p),
    swayZ: 0.022 * y,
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
    phase: frac(t * 0.5),
    stance: 0.65,
    bend: -0.06 + 0.04 * Math.sin(t * 3.25),
    neckYaw: 0.5 + 0.2 * w, // look toward the waving hand / customer
    neckPitch: -0.18,
    reach: 0.9,
    armSwing: 0.22 * w,
    stride: 0.65,
    tilt: -3 - 2.2 * w,
    headTilt: 4.5 + 3 * w,
    bobY: 0.036 * bounce,
    swayZ: -0.04 - 0.02 * w,
  });
}

/** Hauling a rope/load: reach forward (anticipation), lean back and heave
 *  with a hold + strain tremble, release, repeat (~2.4 s cycle). */
export function pullPose(t: number): Pose {
  const haul = cycle01(t * (TAU / 2.4)); // 0 reaching, 1 heaved back
  const strain = smoothstep(0.7, 1, haul);
  const tremble = strain * Math.sin(t * 31) * 0.008;
  return finalize({
    mode: "stand",
    expr: strain > 0.4 ? "stern" : "neutral",
    phase: frac(t * 0.45),
    stance: 0.85,
    bend: lerp(0.72, -0.38, haul), // fold forward -> lean back on the rope
    neckPitch: lerp(0.5, -0.42, haul),
    neckYaw: 0.16 * Math.sin(t * 1.3),
    carry: lerp(0.1, 0.5, haul), // hands come into the chest on the heave
    reach: lerp(1, 0.18, haul),
    reachL: lerp(0.8, 0.3, haul),
    armSwing: lerp(0.65, -0.55, haul),
    stride: 1.05, // braced stance
    tilt: lerp(3, -4.5, haul),
    headTilt: lerp(4.5, -5.5, haul),
    bobY: lerp(0.018, -0.04, haul) + tremble,
    swayZ: lerp(0.018, -0.06, haul) + tremble,
    shake: 0.45 * strain,
  });
}

/** Lift a heavy jar: deep crouch and grip, rise with the load into a carry,
 *  hold with tremble, set it back down (~3.2 s cycle). */
export function liftPose(t: number): Pose {
  const up = cycle01(t * (TAU / 3.2)); // 0 crouched at the jar, 1 standing
  const strain = smoothstep(0.55, 0.85, up) * (1 - smoothstep(0.95, 1, up));
  const tremble = smoothstep(0.8, 1, up) * Math.sin(t * 27) * 0.007;
  return finalize({
    mode: "stand",
    expr: up > 0.92 ? "relief" : strain > 0.3 ? "pained" : "neutral",
    phase: frac(t * 0.45),
    stance: 0.7,
    bend: lerp(0.98, 0.02, up),
    neckPitch: lerp(0.88, 0.02, up),
    neckYaw: 0.18 * Math.sin(t * 1.1),
    carry: lerp(0.25, 0.98, up),
    reach: lerp(0.95, 0.3, up),
    reachL: lerp(0.8, 0.25, up),
    armSwing: lerp(0.4, -0.15, up),
    stride: lerp(1, 0.55, up),
    tilt: lerp(4.5, -2.2, up),
    headTilt: lerp(5.5, -3, up),
    bobY: lerp(-0.058, 0.02, up) + tremble,
    swayZ: lerp(0.045, -0.022, up) + tremble,
    shake: 0.35 * strain + 0.1,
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
    phase: frac(t * 0.45),
    stance: 0.55,
    bend: 0.42 + 0.12 * stroke + 0.03 * teeth, // leans further along the line
    neckPitch: 0.82 + 0.08 * Math.sin(t * 2.3),
    neckYaw: lerp(-0.42, 0.58, stroke), // eyes follow the pen across
    holdL: 0.68, // slips arm (explicit hold; right arm stays free to write)
    reach: 0.32 + 0.5 * stroke + 0.05 * teeth, // pen arm travels the full line
    propTiltR: 24 * Math.max(0, Math.sin(t * 4.6)) ** 2 - 8, // brush flick/dip
    armSwing: 0.18 * Math.sin(t * 4.6) + 0.05 * teeth,
    stride: 0.72,
    tilt: 2 + 2.2 * stroke,
    headTilt: lerp(-4.5, 5.5, stroke) + 0.8 * teeth,
    bobY: -0.015 + 0.015 * Math.abs(Math.sin(t * 4.6)),
    swayZ: 0.02 * Math.sin(t * 2.3),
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
    phase: frac(t * 0.45),
    stance: 0.6,
    bend: lerp(0.58, 0.02, beat),
    neckPitch: lerp(0.82, -0.28, beat), // purse -> coin at eye level
    neckYaw: 0.32 * beat + 0.1 * Math.sin(t * 2.2),
    holdL: 0.7, // purse/bolt arm presents the takings
    reach: lerp(0.22, 0.98, beat),
    propTiltR: lerp(-18, 22, beat),
    armSwing: lerp(-0.35, 0.45, beat),
    stride: 0.72,
    tilt: lerp(3, -3, beat),
    headTilt: lerp(5.5, -4.5, beat) + 2 * nod,
    bobY: 0.032 * nod,
    swayZ: 0.03 * Math.sin(t * 2.2),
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
    stance: 0,
    bend: 0.05 + 0.04 * Math.sin(t * 2.2),
    neckYaw: 0.45 * Math.sin(t * 0.8), // watch the path, check the jar
    neckPitch: -0.12 + 0.18 * Math.sin(t * 1.1),
    holdL: 0.6, // one hand steadies the load
    reach: 0.35 + 0.25 * correct,
    wave: 0.7 * correct, // raised free hand corrects the balance
    armSwing: 0.5 * Math.sin(TAU * stepPhase),
    swing: 0.5 * Math.sin(TAU * stepPhase),
    stride: 0.88, // careful but clearly stepping
    lift: 66,
    tilt: 4.6 * sway,
    headTilt: -4.6 * sway, // counter-roll: jar stays level
    bobY: 0.026 * (0.5 - 0.5 * Math.cos(2 * TAU * stepPhase)),
    swayZ: 0.062 * sway,
    shake: 0.1,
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
    phase: frac(t * 0.55),
    stance: 0.65,
    bend: 0.68 * crouch - 0.2 * air, // fold down, stretch up
    neckPitch: 0.55 * crouch - 0.45 * air,
    neckYaw: 0.3 * Math.sin(t * 3.5),
    carry: 0.35,
    reach: 0.3 + 0.7 * air, // arms fly up in the air
    reachL: 0.25 + 0.6 * air,
    wave: air > 0.05 ? 0.85 * air : undefined,
    armSwing: 0.65 * Math.sin(t * (TAU / 0.9) - 0.6),
    stride: 0.88, // legs tuck (renderer reads stride + bobY)
    tilt: 4.5 * Math.sin(t * 3.5) * Math.max(air, crouch),
    headTilt: -6 * air + 4.5 * crouch,
    bobY: 0.108 * air - 0.052 * crouch,
    swayZ: 0.045 * Math.sin(t * 3.5),
  });
}

/** Pointing at the sky / a landmark: full reach, gaze up the arm, slow
 *  sweep as if tracing stars or a shadow line, tiptoe stretch. */
export function pointPose(t: number): Pose {
  const sweep = holdSine(t * 1.4);
  return finalize({
    mode: "stand",
    expr: "smile",
    phase: frac(t * 0.45),
    stance: 0.65,
    bend: -0.18 + 0.05 * Math.sin(t * 2.8), // chest open, leaning back into it
    neckYaw: 0.68 + 0.34 * sweep,
    neckPitch: -0.78 + 0.2 * Math.cos(t * 1.4),
    holdL: 0.4, // prop stays in the left hand while the right points
    reach: 1,
    propTiltR: 18 * sweep,
    armSwing: 0.4 + 0.28 * sweep,
    stride: 0.88, // wide planted stance, still stepping
    tilt: -3.8 + 2.4 * sweep,
    headTilt: -6 + 3 * sweep,
    bobY: 0.034 + 0.012 * Math.sin(t * 2.8), // tiptoe stretch
    swayZ: -0.032 + 0.018 * sweep,
  });
}

// ---------------------------------------------------------------------------
// Redesign poses (REDESIGN_ACTIVITIES.md §3) — anticipation -> action -> hold
// -> recover, micro-motion (shake/breath/stance) inside every held beat.
// Per-arm fields throughout: one hand holds the prop, the other works.
// ---------------------------------------------------------------------------
/** keyframe track over cycle phase 0..1 (wraps): kf(p, [[0,v],[0.4,v],[1,v]]) */
const kf = (p: number, pts: [number, number][]): number => {
  const x = frac(p);
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, v0] = pts[i], [x1, v1] = pts[i + 1];
    if (x >= x0 && x <= x1) return lerp(v0, v1, easeInOut((x - x0) / ((x1 - x0) || 1)));
  }
  return pts[pts.length - 1][1];
};

/** Bronze founder hammering: wind-up -> strike -> recover, 0.9 s cycle,
 *  pattern light/light/heavy. Tongs holdL, hammer reachR + propTiltR. */
export function hammerPose(t: number, power = 1): Pose {
  const cyc = Math.floor(t / 1.05), p = frac(t / 1.05);
  const heavy = cyc % 3 === 2 ? 1.4 : 1;
  const k = power * heavy;
  const inspect = cyc % 4 === 3 && p > 0.55; // turn workpiece with tongs, check it
  return finalize({
    mode: "stand", expr: p > 0.35 && p < 0.55 && heavy > 1 ? "pained" : "focused",
    phase: frac(t * 0.55), stance: 0.85,
    bend: kf(p, [[0, 0.28], [0.28, -0.40], [0.42, -0.40], [0.52, 1.0 * k], [0.66, 1.0 * k], [0.82, 0.42], [1, 0.28]]),
    neckPitch: kf(p, [[0, 0.4], [0.35, -0.38], [0.48, 0.78], [1, 0.4]]),
    neckYaw: inspect ? -0.55 : -0.28 + 0.16 * Math.sin(t * 2),
    holdL: inspect ? 0.88 : 0.55, reach: kf(p, [[0, 0.75], [0.35, 1], [0.48, 0.32], [1, 0.75]]),
    propTiltR: kf(p, [[0, -28], [0.28, -64], [0.42, -64], [0.52, 60 * k], [0.66, 60 * k], [0.82, -8], [1, -28]]),
    propTiltL: inspect ? 32 * Math.sin(t * 9) : 7 * Math.sin(t * 3),
    shake: p > 0.44 && p < 0.56 ? 0.8 * k : 0.12,
    stride: 0.98, tilt: kf(p, [[0, 1.5], [0.35, -3.5], [0.48, 5], [1, 1.5]]),
    headTilt: -3 + 3 * Math.sin(t * 2.2),
    bobY: kf(p, [[0, 0], [0.35, 0.038], [0.48, -0.052], [0.7, 0.01], [1, 0]]),
    swayZ: kf(p, [[0, 0.016], [0.48, 0.072], [1, 0.016]]),
    founderTool: "hammer",
  });
}

/** Founder pouring molten bronze: both hands on crucible, 4 s cycle,
 *  held pour with weight tremor (max held beat ~1.8 s). */
export function pourPose(t: number): Pose {
  const p = frac(t / 4);
  const tilt = kf(p, [[0, -18], [0.25, 48], [0.7, 68], [0.9, 6], [1, -18]]);
  const pour = kf(p, [[0, 0], [0.25, 1], [0.7, 1], [0.9, 0], [1, 0]]);
  return finalize({
    mode: "stand", expr: p > 0.82 ? "relief" : "focused",
    phase: frac(t * 0.4), stance: 0.72,
    bend: kf(p, [[0, 0.12], [0.25, 0.68], [0.7, 0.78], [0.9, 0.72], [1, 0.12]]),
    neckPitch: kf(p, [[0, 0.32], [0.25, 0.72], [0.7, 0.78], [1, 0.32]]),
    neckYaw: 0.38 * Math.sin(t * 0.8), // crucible lip -> mould -> back
    holdL: 0.80 + 0.15 * pour, holdR: 0.62 + 0.18 * pour,
    propTiltL: tilt, propTiltR: tilt,
    shake: p > 0.25 && p < 0.7 ? 0.38 : 0.14,
    stride: 0.92, tilt: 2.5 * Math.sin(t * 1.1), headTilt: -2.5 * Math.sin(t * 1.1),
    bobY: -0.022 + (p > 0.25 && p < 0.7 ? 0.004 * Math.sin(t * 7) : 0.009 * Math.sin(t * 2)),
    swayZ: 0.026 * Math.sin(t * 1.1),
    founderTool: "crucible",
  });
}
export const pourMoltenPose = pourPose;

/** Apprentice on the bellows: whole-body pump, 1.1 s cycle, basket down.
 *  Every 5th cycle he wipes his brow / glances at the basket. */
export function bellowsPose(t: number): Pose {
  const cyc = Math.floor(t / 1.1), p = frac(t / 1.1);
  const push = kf(p, [[0, 0], [0.45, 1], [0.8, 0.05], [1, 0]]);
  const wipe = cyc % 5 === 4 && p > 0.45 && p < 0.85;
  const base: PartialPose = {
    mode: "stand", expr: push > 0.8 ? "pained" : "grin",
    phase: frac(t * 0.7), stance: 0.92,
    bend: lerp(0.02, 0.95, push), neckPitch: lerp(-0.42, 0.85, push),
    neckYaw: wipe ? 0.58 : 0.24 * Math.sin(t * 1.6),
    holdL: 0.78, holdR: 0.78, propTiltL: -32 * push, propTiltR: -32 * push,
    shake: 0.5 * push, stride: 1.02,
    tilt: 3.2 * Math.sin(t * 2.8), headTilt: -3.5 * push + 1.5 * Math.sin(t * 2.8),
    bobY: -0.058 * push + 0.016 * Math.abs(Math.sin(t * 2.8)),
    swayZ: 0.034 * Math.sin(t * 2.8),
    apprenticeProp: "none",
  };
  if (wipe) { delete base.holdR; base.reach = -0.88; base.propTiltR = -48; base.expr = "relief"; }
  return finalize(base);
}

/** Farmer hoeing: raise -> chop -> drag -> rest-and-listen, 1.6 s cycle. */
export function hoePose(t: number): Pose {
  const cyc = Math.floor(t / 1.6), p = frac(t / 1.6);
  const rest = p > 0.84;
  return finalize({
    mode: "stand", expr: rest ? "alarmed" : p > 0.4 && p < 0.6 ? "pained" : "focused",
    phase: frac(t * 0.5), stance: rest ? 0.45 : 0.92,
    bend: kf(p, [[0, 0.38], [0.4, -0.28], [0.52, 1], [0.7, 0.78], [0.85, 0.42], [1, 0.38]]),
    neckPitch: kf(p, [[0, 0.4], [0.4, -0.38], [0.52, 0.88], [0.85, 0.38], [1, 0.4]]),
    neckYaw: rest ? 0.72 * holdSine(t * 2.4) : 0.16 * Math.sin(t * 1.4), // listening for tremor
    holdL: 0.52, reach: kf(p, [[0, 0.65], [0.4, 0.98], [0.52, 0.4], [0.85, 0.58], [1, 0.65]]),
    propTiltR: kf(p, [[0, -34], [0.4, -74], [0.52, 50], [0.7, 18], [0.85, -12], [1, -34]]),
    propTiltL: kf(p, [[0, -16], [0.4, -48], [0.52, 28], [1, -16]]),
    shake: p > 0.48 && p < 0.6 ? 0.8 : 0.12,
    stride: 1, tilt: kf(p, [[0, 1.5], [0.4, -4], [0.52, 5.5], [1, 1.5]]),
    headTilt: 3 * Math.sin(t * 1.8),
    bobY: kf(p, [[0, 0], [0.4, 0.042], [0.52, -0.058], [0.85, -0.016], [1, 0]]) + (cyc % 3 === 2 && rest ? 0.01 * Math.sin(t * 3) : 0),
    swayZ: kf(p, [[0, 0.016], [0.52, 0.075], [1, 0.016]]),
    hoeRest: rest ? 0.45 : 0,
  });
}

/** Messenger gallop (run, not march): lean, tube clutched holdR, left arm
 *  pumps, airborne bob. phase = cycles (18 frames @30fps in activityPose). */
export function gallopPose(phase: number, speed = 1.5): Pose {
  const ph = frac(phase), swing = Math.sin(TAU * ph);
  return finalize({
    phase: ph, mode: "march", expr: "nervous",
    bend: 0.44 + 0.09 * Math.sin(2 * TAU * ph), // torso surges with each stride
    neckPitch: -0.4 + 0.12 * Math.sin(2 * TAU * ph),
    neckYaw: -0.2 * swing,
    holdR: 0.78, reachL: 0.35 + 0.68 * swing, // only the free arm pumps, full travel
    propTiltR: 12 * swing, // report tube bounces in the clutch
    swing: swing * 0.78, armSwing: swing * 0.78,
    stride: clamp(1.05 + 0.3 * speed, 0, 1.5), lift: 64,
    shake: 0.32, stance: 0,
    tilt: 4.6 * swing, headTilt: -4.6 * swing,
    bobY: 0.072 * (0.5 - 0.5 * Math.cos(2 * TAU * ph)) + 0.016, // airborne phase
    swayZ: 0.068 * swing,
  });
}

/** Bow by envelope amount 0..1 (depth per character; emperor only nods).
 *  The one planted beat: stance ~0.1, but breath keeps it alive. */
export function bowPose(amount: number, t = 0, depth = 0.75): Pose {
  const a = easeInOut(amount);
  const breathe = 0.038 * Math.sin(t * 1.6) * a;
  return finalize({
    mode: "stand", expr: a > 0.4 ? "earnest" : "neutral",
    phase: frac(t * 0.35), stance: 0.24, // planted beat, but feet still shift
    bend: depth * a + breathe,
    neckPitch: Math.max(0, 0.78 * a - 0.18 * (1 - a)) + 0.07 * Math.sin(t * 1.6),
    neckYaw: 0.16 * Math.sin(t * 0.7),
    holdL: 0.85, holdR: 0.85, shake: 0.12 * a,
    stride: 0.58, tilt: 2.2 * Math.sin(t * 0.9), headTilt: 2.8 * Math.sin(t * 0.9),
    bobY: -0.042 * a + 0.008 * Math.sin(t * 1.6),
    swayZ: 0.017 * Math.sin(t * 0.9),
  });
}

/** Shock reaction to the clang: snap -> hold (blink suppressed, breath held)
 *  -> recover. pulse 1 at impact decaying to 0; dir = jar side (+1 right). */
export function shockPose(pulse: number, t = 0, dir = 1, hop = 0.05): Pose {
  const p = clamp01(pulse);
  const base: PartialPose = {
    mode: "stand", expr: p > 0.3 ? "shock" : "alarmed", blink: 0,
    phase: frac(t * 0.5), stance: 0.32,
    bend: -0.34 * p + 0.06, neckYaw: 0.98 * dir * p, neckPitch: 0.5 * p,
    holdL: 0.75, shake: 0.92 * p, stride: 0.72,
    tilt: -4.8 * p * dir + 1.2 * Math.sin(t * 19) * p, headTilt: 6.5 * p * dir,
    bobY: hop * p + 0.006 * Math.sin(t * 23) * p,
    swayZ: 0.058 * p * dir,
  };
  if (dir >= 0) base.reach = 0.98 * p; else base.reachL = 0.98 * p; // point at the jar
  return finalize(base);
}

/** Court official: point + taunt -> belly laugh -> fan himself, 2.2 s.
 *  Fan holdL, point reachR — both arms render. */
export function laughPointPose(t: number, power = 1): Pose {
  const p = frac(t / 2.2);
  const laugh = kf(p, [[0, 0], [0.3, 0.15], [0.42, 1], [0.78, 1], [0.9, 0.4], [1, 0]]);
  const heave = Math.abs(Math.sin(t * 11));
  return finalize({
    mode: "stand", expr: laugh > 0.40 ? "laugh" : "grin",
    phase: frac(t * 0.45), stance: 0.68,
    bend: lerp(0.38, -0.38, laugh) * power + 0.07 * Math.sin(t * 5.5) * laugh,
    neckPitch: lerp(0.32, -0.95, laugh) + 0.12 * Math.sin(t * 11) * laugh,
    neckYaw: kf(p, [[0, 0.68], [0.4, 0.6], [0.75, -0.38], [1, 0.68]]) + (p > 0.8 ? 0.35 * Math.sin(t * 7) : 0),
    holdL: lerp(0.42, 0.8, laugh), // fan, then clutching his belly
    reach: lerp(1, 0.42, laugh) * power, // point -> slap belly
    propTiltL: laugh > 0.4 ? 14 * Math.sin(t * 6) : 30 * Math.sin(t * 11), // fan flutter
    propTiltR: 16 * Math.sin(t * 5.5) * laugh,
    shake: 0.58 * laugh, stride: 0.88,
    tilt: -4 * laugh + 2.4 * Math.sin(t * 3.2), headTilt: -6.5 * laugh + 3 * Math.sin(t * 3.2),
    bobY: 0.045 * laugh * heave + 0.012 * Math.sin(t * 2),
    swayZ: 0.048 * Math.sin(t * 3.2),
  });
}

/** Tea seller: tray holdL level, teapot reachR pours (stream on), then
 *  checks the customer; every other cycle beckons with a wave instead. */
export function teaPourPose(t: number): Pose {
  const cyc = Math.floor(t / 3.2), p = frac(t / 3.2);
  const pour = kf(p, [[0, 0], [0.15, 1], [0.55, 1], [0.72, 0], [1, 0]]);
  const beckon = cyc % 2 === 1 && p > 0.74;
  const base: PartialPose = {
    mode: "stand", expr: beckon ? "laugh" : p > 0.55 && p < 0.74 ? "grin" : "smile_closed",
    phase: frac(t * 0.4), stance: 0.56,
    bend: 0.3 + 0.28 * pour, // permanent stoop + pour lean
    neckPitch: lerp(0.28, 0.78, pour), neckYaw: lerp(0.68, -0.5, pour),
    holdL: 0.72, reach: lerp(0.45, 0.92, pour),
    propTiltR: 60 * pour, teaStream: pour,
    shake: 0.1, stride: 0.72,
    tilt: 2.4 * Math.sin(t * 1.3), headTilt: -2.4 * Math.sin(t * 1.3), // tray stays level
    bobY: -0.014 + 0.01 * Math.sin(t * 2.1) + (beckon ? 0.03 * Math.abs(Math.sin(t * 6)) : 0),
    swayZ: 0.026 * Math.sin(t * 1.3),
  };
  if (beckon) { delete base.reach; base.wave = holdSine(t * 7); base.bend = 0.22; base.neckYaw = 0.62; }
  return finalize(base);
}

/** Market woman: silk bolt holdL, right arm presents / beckons / counts. */
export function presentPose(t: number): Pose {
  const cyc = Math.floor(t / 2.6), p = frac(t / 2.6);
  if (p > 0.72 && cyc % 2 === 1) { // coin-count beat, bolt still on left arm
    const c = countPose(t);
    c.holdL = 0.76; c.stance = 0.62; c.phase = frac(t * 0.45);
    return finalize(c);
  }
  const beckon = p > 0.4 && p <= 0.72;
  const base: PartialPose = {
    mode: "stand", expr: beckon ? "laugh" : "grin",
    phase: frac(t * 0.45), stance: 0.62,
    bend: beckon ? -0.12 : 0.16 + 0.09 * Math.sin(t * 2.4),
    neckPitch: beckon ? -0.22 : 0.18,
    neckYaw: 0.78 * holdSine(t * 1.5), // sweeping the crowd
    holdL: 0.76, reach: -0.68, // presenting the bolt across her body
    propTiltL: 12 * Math.sin(t * 2.4),
    stride: 0.78, tilt: 3.2 * Math.sin(t * 2.4), headTilt: beckon ? 6 : 3.2 * Math.sin(t * 2.4),
    bobY: 0.028 * Math.abs(Math.sin(t * 4.8)),
    swayZ: 0.04 * Math.sin(t * 2.4),
  };
  if (beckon) { delete base.reach; base.wave = holdSine(t * 6); }
  return finalize(base);
}
export const beckonPresentPose = presentPose;

/** Guard: march 5 s (halberd grip holdR, shield arm swings), halt + scan 3 s. */
export function marchScanPose(t: number): Pose {
  const cyc = frac(t / 8);
  const halt = smoothstep(0.6, 0.68, cyc) * (1 - smoothstep(0.94, 1, cyc));
  const march = marchPose(t * 0.8);
  march.holdR = 0.6; march.propTiltR = 6 * Math.sin(TAU * frac(t * 0.8)); // halberd bobs, stays near-vertical
  march.reachL = 0.48 * Math.sin(TAU * frac(t * 0.8));
  const scan = finalize({
    mode: "stand", expr: "stern", phase: frac(t * 0.4), stance: 0.66,
    bend: 0.04 + 0.04 * Math.sin(t * 1.5), neckYaw: 0.96 * holdSine(t * 1.5), neckPitch: 0.08,
    holdR: 0.68, reachL: 0.42, stride: 0.82,
    tilt: 2 * Math.sin(t * 1.5), headTilt: 3.4 * holdSine(t * 1.5),
    bobY: 0.01 * Math.sin(t * 2), swayZ: 0.02 * Math.sin(t * 1.5),
  });
  return lerpPose(march, scan, halt);
}

/** Scribe: slips holdL, brush reachR with ink-dip flicks; glance-up to
 *  listen every ~4.8 s, brush hovering. */
export function writeBrushPose(t: number): Pose {
  const glance = smoothstep(0.8, 0.88, frac(t / 4.8)) * (1 - smoothstep(0.96, 1, frac(t / 4.8)));
  const w = writePose(t);
  w.propTiltR = 32 * Math.max(0, Math.sin(t * 4.6)) ** 3 - 6; // dip at line ends
  w.stance = 0.56; w.phase = frac(t * 0.4);
  const up = finalize({
    mode: "stand", expr: "earnest", phase: frac(t * 0.4), stance: 0.56,
    bend: 0.02, neckYaw: 0.68, neckPitch: -0.48,
    holdL: 0.68, reach: 0.68, propTiltR: -24, stride: 0.68,
    tilt: 2.6, headTilt: 5, bobY: 0.014 * Math.sin(t * 2), swayZ: 0.02 * Math.sin(t * 1.4),
  });
  return lerpPose(w, up, glance);
}

/** Zhang Heng: present jar -> listen (ear to jar) -> point direction, ~5 s.
 *  Jar holdL while pointing; both hands present/listen. */
export function presentListenPose(t: number): Pose {
  const p = frac(t / 5);
  // present: jar cradled left, right arm sweeps the audience (never a static hold)
  const present = carryPose(0.85, t);
  present.expr = "earnest"; present.stance = 0.62; present.phase = frac(t * 0.4);
  present.stride = 0.78; present.holdL = 0.68;
  present.reach = 0.45 + 0.42 * Math.sin(t * 1.7);
  present.bend = 0.14 + 0.1 * Math.sin(t * 1.7 + 0.8);
  present.neckYaw = 0.55 * Math.sin(t * 0.85);
  present.neckPitch = 0.12 + 0.16 * Math.sin(t * 1.7);
  present.propTiltR = 16 * Math.sin(t * 1.7);
  const listen = finalize({
    mode: "stand", expr: "earnest", phase: frac(t * 0.4), stance: 0.56,
    bend: 0.7 + 0.07 * Math.sin(t * 1.9), neckYaw: 0.72 + 0.13 * Math.sin(t * 1.35),
    neckPitch: 0.68 + 0.09 * Math.sin(t * 1.9 + 0.6),
    holdL: 0.66, holdR: 0.66, shake: 0.1, stride: 0.72,
    tilt: 3.2 + 1.9 * Math.sin(t * 1.35), headTilt: 7.5 + 2.4 * Math.sin(t * 1.35),
    bobY: -0.032 + 0.011 * Math.sin(t * 1.9), swayZ: 0.028 * Math.sin(t * 1.35),
  });
  const point = pointPose(t);
  point.holdL = 0.66; point.expr = "earnest"; point.stance = 0.66; point.phase = frac(t * 0.4);
  if (p < 0.38) return lerpPose(present, listen, smoothstep(0.3, 0.38, p));
  if (p < 0.72) return lerpPose(listen, point, smoothstep(0.64, 0.72, p));
  return lerpPose(point, present, smoothstep(0.92, 1, p));
}

/** Emperor: tablet hold both, slow solemn scan, occasional one-hand gesture
 *  (tablet stays holdL), weight shift but no steps. Never smiles. */
export function solemnScanPose(t: number): Pose {
  const gesture = smoothstep(0.72, 0.82, frac(t / 7)) * (1 - smoothstep(0.94, 1, frac(t / 7)));
  const base: PartialPose = {
    mode: "stand", expr: "solemn", phase: frac(t * 0.3), stance: 0.46,
    bend: 0.06 + 0.045 * Math.sin(t * 0.9) + 0.03 * Math.sin(t * 1.9) + 0.1 * gesture,
    neckYaw: 0.88 * holdSine(t * 0.9) + 0.08 * Math.sin(t * 1.7), neckPitch: 0.12 + 0.24 * Math.sin(t * 0.7) + 0.1 * Math.sin(t * 1.9),
    holdL: 0.85, holdR: 0.85, stride: 0.58,
    tilt: 1.5 * Math.sin(t * 0.45), headTilt: 2.2 * Math.sin(t * 0.45),
    bobY: 0.01 * Math.sin(t * 1.7), swayZ: 0.016 * Math.sin(t * 0.45),
  };
  if (gesture > 0.5) { delete base.holdR; base.reach = 0.88 * gesture; base.propTiltR = 14 * gesture; }
  return finalize(base);
}

/** Careful jar/toad carry-walk: small steps, load level, eyes on load/path. */
export function carryJarWalkPose(t: number, strideK = 0.7): Pose {
  const w = walkPose(frac(t * 0.72), 0.62);
  const sway = Math.sin(TAU * frac(t * 0.72));
  const stride = clamp(strideK * 1.38, 0.6, 1.28); // callers' relative sizes kept, knees now read
  return finalize({
    ...w, expr: "earnest", bend: 0.18 + 0.05 * Math.sin(2 * TAU * frac(t * 0.72)),
    neckPitch: 0.36 + 0.12 * Math.sin(t * 0.9), neckYaw: 0.58 * Math.sin(t * 0.9),
    holdL: 0.9, holdR: 0.9, reach: 0, reachL: 0,
    swing: (w.swing ?? 0) * 0.2, armSwing: (w.armSwing ?? 0) * 0.2,
    stride, lift: 38 + 36 * stride, stance: 0,
    tilt: 3.5 * sway, headTilt: -3.5 * sway, // counter-roll: load stays level
    bobY: (w.bobY ?? 0) * 1.2 + 0.006, swayZ: 0.056 * sway,
    shake: 0.08,
  });
}

/** Messenger arrival stagger: bent double, hands on knees, gasping. */
export function staggerPose(t: number): Pose {
  const gasp = Math.sin(t * 3.6);
  return finalize({
    mode: "stand", expr: "nervous", phase: frac(t * 0.5), stance: 0.56,
    bend: 0.8 + 0.1 * gasp, neckPitch: 0.62 + 0.17 * gasp,
    neckYaw: 0.32 * Math.sin(t * 1.8),
    holdL: 0.78, holdR: 0.78, shake: 0.48, stride: 0.88,
    tilt: 5.6 * Math.sin(t * 1.8), headTilt: 4.6 * Math.sin(t * 1.8),
    bobY: -0.042 + 0.02 * gasp, swayZ: 0.046 * Math.sin(t * 1.8),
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

/** Standing signature activity per character — full-body work cycles from
 *  REDESIGN_ACTIVITIES.md §5. Nobody idles: every pose moves bend/arms/neck
 *  plus stance stepping or a stepping mode. */
function standingActivity(id: ActivityId, t: number): Pose {
  switch (id) {
    case "zhangHeng": return presentListenPose(t);
    case "emperor": return solemnScanPose(t);
    case "courtOfficial": return laughPointPose(t);
    case "bronzeFounder": {
      // 2 hammer cycles (1.8 s) : 1 pour cycle (4 s), blended tool switch
      const p = frac(t / 5.8) * 5.8;
      if (p < 1.8) return lerpPose(hammerPose(t), pourPose(t - 1.8), smoothstep(1.55, 1.8, p));
      return lerpPose(pourPose(t - 1.8), hammerPose(t), smoothstep(5.55, 5.8, p));
    }
    case "apprenticeBoy": {
      // ~9 s loop: bellows -> lift basket -> shuttle -> set down -> bellows
      const p = frac(t / 9) * 9;
      if (p < 5.5) return lerpPose(bellowsPose(t), liftPose(t), smoothstep(5.2, 5.5, p));
      if (p < 6.4) { const l = liftPose(t); l.apprenticeProp = "basket"; return l; }
      if (p < 8.2) {
        const w = carryJarWalkPose(t, 0.85);
        w.expr = "grin"; w.apprenticeProp = "basket"; w.neckPitch = 0.1;
        return w;
      }
      const down = bendPose(0.96, t);
      down.holdL = 0.8; down.holdR = 0.8; down.stance = 0.7; down.apprenticeProp = "basket"; down.expr = "relief";
      return lerpPose(down, bellowsPose(t), smoothstep(8.7, 9, p));
    }
    case "scribeWoman": return writeBrushPose(t);
    case "guard": return marchScanPose(t);
    case "marketWoman": return presentPose(t);
    case "teaSeller": return teaPourPose(t);
    case "messenger": {
      // stagger -> bow+present tube -> point west, ~7 s
      const p = frac(t / 7);
      const bow = bowPose(0.9, t, 0.9); bow.expr = "earnest";
      const point = pointPose(t); point.holdL = 0.76; point.expr = "earnest"; point.stance = 0.66; point.phase = frac(t * 0.4);
      if (p < 0.34) return lerpPose(staggerPose(t), bow, smoothstep(0.26, 0.34, p));
      if (p < 0.68) return lerpPose(bow, point, smoothstep(0.6, 0.68, p));
      return lerpPose(point, staggerPose(t), smoothstep(0.92, 1, p));
    }
    case "farmerWitness": {
      // hoe work, then rest on hoe + point at trembling ground
      const p = frac(t / 9.6) * 9.6;
      if (p < 7) return hoePose(t);
      const point = finalize({
        mode: "stand", expr: "alarmed", phase: frac(t * 0.4), stance: 0.58,
        bend: 0.46, neckYaw: -0.68, neckPitch: 0.62,
        holdR: 0.62, reachL: 1, hoeRest: 1, shake: 0.38, stride: 0.84,
        tilt: 3.2 * Math.sin(t * 2), headTilt: 4.5,
        bobY: 0.014 * Math.sin(t * 17), swayZ: 0.034 * Math.sin(t * 2),
      });
      return lerpPose(point, hoePose(t), smoothstep(9.2, 9.6, p));
    }
    case "servantGirl": {
      // careful toad balance, occasional startled hop + recover grin
      const p = frac(t / 4.5);
      const bal = balancePose(t);
      bal.phase = frac(t * 0.55); bal.holdL = 0.66; bal.expr = "earnest"; bal.neckPitch = 0.42;
      const hop = hopPose(t); hop.holdL = 0.66; hop.holdR = 0.66; hop.expr = "shock"; hop.shake = 0.52;
      const k = smoothstep(0.78, 0.86, p) * (1 - smoothstep(0.94, 1, p));
      return lerpPose(bal, hop, k);
    }
  }
}

export type ActivityOpts = {
  walking?: boolean;
  running?: boolean;
  /** ball-clang pulse 0..1: witnesses shock-react, then return to work */
  drop?: number;
  /** story fraction 0..1 (finale bow when no explicit activity) */
  u?: number;
  /** shot activity string override (shots.ts cast activity); unknown or
   *  idle/stand/still strings fall back to the signature activity — a
   *  character is never left idle. */
  activity?: string;
};

const BOW_DEPTH: Record<string, number> = {
  messenger: 0.9, courtOfficial: 0.75, farmerWitness: 0.6, zhangHeng: 0.5, emperor: 0.18,
};
const SHOCK_DIR: Record<string, number> = { guard: -1, farmerWitness: -1 };
const SHOCK_HOP: Record<string, number> = { servantGirl: 0.09, guard: 0.02, emperor: 0.01 };


/** Zhang Heng per-shot gestures: the hero never just stands holding the jar.
 *  Each shot activity string gets its own silhouette (hover / present-sweep /
 *  grip-tug / unveil-fling / inspect-trace / count-dragons / vigil cycle /
 *  eye-dart / shoulder-turn / quiet-scan / hand-on-jar / star-trace /
 *  scroll-cross / receive-tube / point-west / ear-listen), all with stance
 *  stepping, bend + neck travel and a working free arm. `a` is the activity
 *  string normalized to lowercase letters. Returns null to fall through to
 *  the generic mapping (bow/shock/gallop beats stay generic). */
function heroGesturePose(a: string, t: number, frame: number): Pose | null {
  const has = (...keys: string[]) => keys.some((k) => a.includes(k));
  const base = { mode: "stand" as const, expr: "earnest" as const, phase: frac(t * 0.45) };
  if (has("certain", "west", "direction")) { // point WEST with the left arm, jar clutched right
    const pt = pointPose(t);
    return finalize({ ...pt, expr: "earnest", stance: 0.7, stride: 0.95,
      neckYaw: -0.88 + 0.12 * Math.sin(t * 2.2), neckPitch: 0.18,
      holdL: undefined, holdR: 0.72, reach: 0, reachL: 0.9 + 0.1 * Math.sin(t * 2.2), propTiltL: 16 * Math.sin(t * 2.2),
      bend: 0.16 + 0.06 * Math.sin(t * 2.2), tilt: 3.6, headTilt: 5,
      bobY: 0.02 + 0.012 * Math.abs(Math.sin(t * 4.4)), swayZ: 0.04, shake: 0.14 });
  }
  if (has("inspect", "peer", "study", "mould", "mold", "jaw")) { // trace the rim, cock head, straighten + nod
    const peer = has("peer"), study = has("study", "jaw");
    const straighten = smoothstep(0.78, 0.86, frac(t / (study ? 2.6 : 3.6))) * (1 - smoothstep(0.94, 1, frac(t / (study ? 2.6 : 3.6))));
    const trace = Math.sin(t * 1.9);
    return finalize({ ...base, expr: "focused", stance: 0.62,
      bend: lerp((peer ? 0.8 : 0.62) + 0.14 * trace, 0.12, straighten),
      neckYaw: lerp(0.62 * Math.sin(t * 1.25), 0.3, straighten),
      neckPitch: lerp(0.78 + 0.1 * Math.cos(t * 1.9), -0.12, straighten),
      holdL: 0.6, reach: lerp((peer ? 0.5 : 0.64) + (peer ? 0.2 : 0.36) * trace, 0.5, straighten),
      propTiltR: 28 * Math.cos(t * 1.9), shake: 0.1, stride: 0.82,
      tilt: 3 * Math.sin(t * 1.25), headTilt: (peer ? 10 : 7.5) * Math.sin(t * 1.25),
      bobY: lerp(-0.034 + 0.01 * trace, 0.016, straighten), swayZ: 0.03 * Math.sin(t * 1.25) });
  }
  if (has("countdragon", "dragons", "count")) { // finger taps dragon to dragon round the rim
    const sweep = holdSine(t * 1.05), tap = Math.max(0, Math.sin(t * 5.2));
    return finalize({ ...base, expr: "focused", stance: 0.62,
      bend: 0.48 + 0.15 * tap + 0.05 * Math.sin(t * 2.1), neckYaw: 0.85 * sweep,
      neckPitch: 0.55 + 0.16 * tap, holdL: 0.62, reach: 0.82 + 0.18 * sweep,
      propTiltR: 26 * tap ** 3 - 6, shake: 0.08, stride: 0.82,
      tilt: 2.8 * sweep, headTilt: 5 * sweep + 2 * tap,
      bobY: -0.02 + 0.016 * tap, swayZ: 0.032 * sweep });
  }
  if (has("hoverhand", "hover")) { // hand hovers/trembles over the covered jar, glances to court
    const cyc = kf(frac(t / 2.6), [[0, 0], [0.45, 1], [0.72, 1], [1, 0]]);
    return finalize({ ...base, stance: 0.6,
      bend: lerp(0.22, 0.62, cyc), neckPitch: lerp(0.05, 0.72, cyc),
      neckYaw: lerp(0.62, -0.2, cyc) + 0.1 * Math.sin(t * 2.6),
      holdL: 0.58, reach: lerp(0.5, 0.98, cyc), propTiltR: 20 * Math.sin(t * 3.4) * cyc,
      shake: 0.22 * cyc, stride: 0.8,
      tilt: 2.6 * Math.sin(t * 1.3), headTilt: 4.5 * Math.sin(t * 1.3),
      bobY: lerp(0.012, -0.03, cyc) + 0.006 * Math.sin(t * 5), swayZ: 0.028 * Math.sin(t * 1.3) });
  }
  if (has("grip")) { // grips the cloth with both hands and tugs it side to side
    const tug = Math.sin(t * 2.3);
    return finalize({ ...base, stance: 0.72,
      bend: 0.42 + 0.16 * Math.abs(tug), neckPitch: 0.5 + 0.14 * tug,
      neckYaw: 0.4 * tug, holdL: 0.78 + 0.18 * tug, holdR: 0.78 - 0.18 * tug,
      propTiltL: 24 * tug, propTiltR: -24 * tug, shake: 0.32, stride: 0.92,
      tilt: 4.6 * tug, headTilt: -3.5 * tug,
      bobY: -0.026 + 0.014 * Math.abs(tug), swayZ: 0.05 * tug });
  }
  if (has("unveil", "whip")) { // one-shot fling synced to cloth keys f249-284
    const p = Math.max(0, Math.min(1, (frame - 249) / 35));
    const fling = kf(p, [[0, 0], [0.2, 0.08], [0.55, 1], [0.8, 0.94], [1, 0.88]]);
    return finalize({ ...base, stance: 0.76,
      bend: lerp(0.74, -0.32, fling), neckPitch: lerp(0.7, -0.62, fling),
      neckYaw: lerp(-0.25, 0.68, fling), holdL: 0.55,
      reach: lerp(0.55, 1, fling), propTiltR: kf(p, [[0, -30], [0.2, -72], [0.55, 64], [0.8, 30], [1, 18]]),
      shake: 0.18, stride: 0.96,
      tilt: lerp(3.5, -4.5, fling), headTilt: lerp(5, -6.5, fling),
      bobY: lerp(-0.045, 0.042, fling), swayZ: lerp(0.04, -0.05, fling) });
  }
  if (has("stargaze", "stars")) { // traces stars with the pointing arm, tiptoe
    const sweep = holdSine(t * 0.95);
    return finalize({ ...base, expr: "relief", stance: 0.68,
      bend: -0.26 + 0.05 * Math.sin(t * 1.9), neckYaw: 0.78 * sweep,
      neckPitch: -0.85 + 0.16 * Math.cos(t * 0.95), holdL: 0.48, reach: 0.92 + 0.08 * sweep,
      propTiltR: 22 * sweep, stride: 0.92,
      tilt: -4 + 2.6 * sweep, headTilt: -6.5 + 3.2 * sweep,
      bobY: 0.038 + 0.013 * Math.sin(t * 1.9), swayZ: -0.036 + 0.02 * sweep });
  }
  if (has("handonjar", "handrests", "withdraw", "calm")) { // press -> lift -> withdraw, relief
    const p = frac(t / 3 + (has("withdraw") ? 0.45 : has("rests") ? 0.18 : 0));
    const amp = has("rests") ? 0.55 : 1; // resting hand lifts only halfway
    const lift = amp * kf(p, [[0, 0], [0.4, 0.1], [0.62, 1], [0.85, 0.85], [1, 0]]);
    return finalize({ ...base, expr: lift > 0.5 ? "relief" : "earnest", stance: 0.6,
      bend: lerp(0.44, -0.16, lift), neckPitch: lerp(0.62, -0.38, lift),
      neckYaw: lerp(-0.2, 0.55, lift), holdL: 0.52,
      reach: lerp(0.55, 1, lift), propTiltR: 42 * lift,
      shake: 0.2 * (1 - lift), stride: 0.8,
      tilt: lerp(3, -3.4, lift), headTilt: lerp(4.5, -5, lift),
      bobY: lerp(-0.028, 0.03, lift), swayZ: lerp(0.03, -0.036, lift) });
  }
  if (has("scroll", "cross")) { // crosses with scroll clutched left, right arm pumps/gestures
    const w = walkPose(frame / 34, 0.82);
    const swing = Math.sin(TAU * frac(frame / 34));
    return finalize({ ...w, expr: "earnest", stance: 0,
      bend: 0.14 + 0.04 * Math.sin(2 * TAU * frac(frame / 34)),
      neckYaw: 0.42 - 0.2 * swing, neckPitch: 0.1,
      holdL: 0.82, reach: 0.12, swing: swing * 1.05, armSwing: swing * 1.05,
      propTiltL: 8 * swing, shake: 0.06 });
  }
  if (has("receive", "accept")) { // both hands out -> take tube -> pull to chest, nod
    const p = frac(t / 3);
    const take = kf(p, [[0, 0], [0.35, 0.15], [0.58, 1], [0.85, 1], [1, 0]]);
    return finalize({ ...base, stance: 0.58,
      bend: kf(p, [[0, 0.3], [0.35, 0.38], [0.58, 0.52], [0.85, 0.1], [1, 0.3]]),
      neckPitch: kf(p, [[0, 0.2], [0.58, 0.66], [0.85, -0.1], [1, 0.2]]),
      neckYaw: 0.4 * Math.sin(t * 1.2), carry: lerp(0.08, 0.92, take),
      reach: lerp(0.98, 0.2, take), reachL: lerp(0.9, 0.2, take),
      propTiltR: 18 * (1 - take), stride: 0.8,
      tilt: 2.6 * Math.sin(t * 1.2), headTilt: 4 * Math.sin(t * 1.2),
      bobY: kf(p, [[0, 0.008], [0.58, -0.034], [0.85, 0.02], [1, 0.008]]),
      swayZ: 0.03 * Math.sin(t * 1.2) });
  }
  if (has("present")) { // present-sweep: cradle -> sweep arm to court -> point at jar
    const p = frac(t / 3.2);
    const gest = has("gesture"); // open explaining arm vs cradling the covered jar
    const sweep = kf(p, [[0, 0], [0.32, 1], [0.58, 1], [0.8, 0.25], [1, 0]]);
    return finalize({ ...base, stance: 0.64,
      bend: kf(p, [[0, 0.24], [0.32, -0.14], [0.58, -0.08], [0.8, 0.42], [1, 0.24]]),
      neckYaw: kf(p, [[0, -0.15], [0.32, 0.72], [0.58, 0.55], [0.8, -0.3], [1, -0.15]]),
      neckPitch: kf(p, [[0, 0.3], [0.32, -0.28], [0.8, 0.62], [1, 0.3]]),
      carry: lerp(gest ? 0.45 : 0.88, gest ? 0.12 : 0.32, sweep), holdL: gest ? 0.42 : 0.7,
      reach: lerp(0.3, 1, sweep), reachL: gest ? 0.55 * sweep : 0, propTiltR: (gest ? 38 : 22) * sweep, stride: 0.84,
      tilt: lerp(2, -3.8, sweep), headTilt: lerp(3, -5, sweep),
      bobY: kf(p, [[0, -0.01], [0.32, 0.03], [0.8, -0.026], [1, -0.01]]),
      swayZ: lerp(0.02, -0.042, sweep) });
  }
  if (has("listen", "ear")) { // ear to the jar, free hand cupped to the other ear
    const nod = Math.sin(t * 1.9);
    return finalize({ ...base, stance: 0.58,
      bend: 0.74 + 0.07 * nod, neckYaw: 0.78 + 0.1 * Math.sin(t * 1.3),
      neckPitch: 0.72 + 0.1 * nod, holdL: 0.64, reach: -0.72,
      propTiltR: -26, shake: 0.12, stride: 0.78,
      tilt: 3.8 + 1.8 * Math.sin(t * 1.3), headTilt: 8.5 + 2.2 * Math.sin(t * 1.3),
      bobY: -0.038 + 0.012 * nod, swayZ: 0.032 * Math.sin(t * 1.3) });
  }
  if (has("vigil", "standbyjar", "stand")) { // vigil cycle: hand on jar -> listen -> scan horizon
    const p = frac(t / 4.6);
    const hand = finalize({ ...base, stance: 0.58, bend: 0.46 + 0.07 * Math.sin(t * 1.9),
      neckYaw: -0.3 + 0.22 * Math.sin(t * 1.2), neckPitch: 0.66 + 0.1 * Math.sin(t * 1.9),
      holdL: 0.58, reach: 0.62 + 0.14 * Math.sin(t * 1.9), stride: 0.78,
      tilt: 3 + 1.6 * Math.sin(t * 1.2), headTilt: 4.5 + 2 * Math.sin(t * 1.2),
      bobY: -0.028 + 0.01 * Math.sin(t * 1.9), swayZ: 0.028 + 0.014 * Math.sin(t * 1.2), shake: 0.14 });
    const scan = finalize({ ...base, stance: 0.66, bend: -0.1 + 0.06 * Math.sin(t * 1.7),
      neckYaw: 0.85 * holdSine(t * 1.1), neckPitch: -0.24 + 0.14 * Math.sin(t * 1.7),
      holdL: 0.58, reach: 0.78 + 0.16 * Math.sin(t * 1.1), propTiltR: 20 * Math.sin(t * 1.1), stride: 0.88,
      tilt: -3 + 1.8 * Math.sin(t * 1.1), headTilt: -4.5 + 2.4 * Math.sin(t * 1.1),
      bobY: 0.026 + 0.01 * Math.sin(t * 1.7), swayZ: -0.034 + 0.016 * Math.sin(t * 1.1) });
    if (p < 0.42) return lerpPose(hand, heroGesturePose("listen", t, frame)!, smoothstep(0.32, 0.42, p));
    if (p < 0.74) return lerpPose(heroGesturePose("listen", t, frame)!, scan, smoothstep(0.64, 0.74, p));
    return lerpPose(scan, hand, smoothstep(0.9, 1, p));
  }
  if (has("eyes")) { // ECU: gaze darts jar -> court -> west, head follows big
    return finalize({ ...base, stance: 0.52,
      bend: 0.14 + 0.08 * Math.sin(t * 2.3),
      neckYaw: clamp(0.85 * holdSine(t * 1.8) + 0.22 * Math.sin(t * 4.6), -1, 1),
      neckPitch: 0.42 * Math.sin(t * 2.3),
      holdL: 0.52, reach: 0.4 + 0.3 * Math.sin(t * 1.8), shake: 0.1, stride: 0.74,
      tilt: 2.8 * Math.sin(t * 1.8), headTilt: 6.5 * Math.sin(t * 1.8),
      bobY: 0.012 * Math.sin(t * 2.3), swayZ: 0.032 * Math.sin(t * 1.8) });
  }
  if (has("quiet")) { // arms folded, slow scan with listening nods (not frozen)
    const nod = Math.abs(Math.sin(t * 1.6));
    return finalize({ ...base, stance: 0.6,
      bend: 0.1 + 0.15 * nod, neckYaw: 0.82 * holdSine(t * 0.8),
      neckPitch: 0.42 * nod - 0.08, holdL: 0.74 + 0.14 * Math.sin(t * 1.6), holdR: 0.74 - 0.14 * Math.sin(t * 1.6), stride: 0.8,
      tilt: 2.6 * Math.sin(t * 0.8), headTilt: 4.2 * Math.sin(t * 0.8),
      bobY: 0.014 * nod, swayZ: 0.03 * Math.sin(t * 0.8) });
  }
  if (has("still", "shoulder", "watch", "hover")) { // foreground shoulder: turns to the action, low gesture
    const turn = kf(frac(t / 3.4), [[0, 0], [0.4, 1], [0.72, 1], [1, 0]]);
    return finalize({ ...base, stance: 0.56,
      bend: lerp(0.2, 0.02, turn), neckYaw: lerp(-0.25, 0.88, turn),
      neckPitch: lerp(0.34, -0.06, turn), holdL: 0.48,
      reach: lerp(0.28, 0.8, turn), propTiltR: 18 * turn, stride: 0.76,
      tilt: lerp(3.2, -2.4, turn), headTilt: lerp(4.5, -3.5, turn),
      bobY: lerp(-0.012, 0.02, turn) + 0.006 * Math.sin(t * 1.9),
      swayZ: lerp(0.032, -0.028, turn) });
  }
  return null;
}

/** Map a shot activity string to a pose. Returns null for signature/default. */
function poseForActivity(id: string, activity: string, t: number, frame: number, drop: number): Pose | null {
  const a = activity.toLowerCase().replace(/[^a-z]/g, "");
  if (!a || a === "signature" || a === "default" || a === "activity") return null;
  const has = (...keys: string[]) => keys.some((k) => a.includes(k));
  if (id === "zhangHeng") { const h = heroGesturePose(a, t, frame); if (h) return h; }
  if (has("gallop", "ride", "horse", "run")) return gallopPose(frame / 18);
  if (has("sceptical", "skeptical", "brow")) { // official leans in, fan half-open, not laughing yet
    const p = laughPointPose(t, 0.35); p.expr = "stern"; p.bend = 0.42 + 0.08 * Math.sin(t * 1.8);
    p.neckYaw = 0.72; p.neckPitch = 0.34; p.reach = 0.78; p.stance = 0.62; p.stride = 0.84;
    p.propTiltL = 18 * Math.sin(t * 5); return finalize(p);
  }
  if (has("freeze")) { // servant freezes with tray: held, trembling, not hopping
    const b = balancePose(t); b.phase = frac(t * 0.55); b.holdL = 0.65; b.holdR = 0.65;
    b.stance = 0.24; b.shake = 0.55; b.expr = "shock"; b.neckPitch = 0.5; b.wave = undefined; b.reach = 0;
    b.neckYaw = 0.5 * Math.sin(t * 2.2); b.stride = 0.66; b.bend = 0.22 + 0.06 * Math.sin(t * 3.1);
    return finalize(b);
  }
  if (has("dragons", "countdragon")) { // finger counting dragons round the rim
    const p = pointPose(t); p.holdL = 0.62; p.expr = "focused"; p.stance = 0.62; p.phase = frac(t * 0.4);
    p.neckYaw = 0.88 * holdSine(t * 1.05); p.neckPitch = 0.55 + 0.16 * Math.max(0, Math.sin(t * 5.2));
    p.reach = 0.9; p.bend = 0.5; p.stride = 0.84;
    p.propTiltR = 26 * Math.max(0, Math.sin(t * 5.2)) ** 3 - 6; p.bobY = -0.02 + 0.016 * Math.abs(Math.sin(t * 5.2));
    return finalize(p);
  }
  if (has("silk", "bolt")) return presentPose(t);
  if (has("shield")) { // farmer shields eyes, watching the road, hoe on shoulder
    return finalize({ mode: "stand", expr: "alarmed", phase: frac(t * 0.4), stance: 0.62, bend: 0.1 + 0.07 * Math.sin(t * 1.4),
      neckYaw: 0.85 * holdSine(t * 0.9), neckPitch: -0.32, holdR: 0.62, reachL: -0.78, hoeRest: 1,
      stride: 0.82, tilt: 2.6 * Math.sin(t * 1.2), headTilt: 3.5, bobY: 0.012 * Math.sin(t * 2), swayZ: 0.024 * Math.sin(t * 1.2) });
  }
  if (has("tongs", "seatdragon", "placeball")) { // careful two-hand placement work
    return finalize({ mode: "stand", expr: "focused", phase: frac(t * 0.45), stance: 0.72,
      bend: 0.62 + 0.14 * Math.sin(t * 1.8), neckPitch: 0.78, neckYaw: 0.42 * Math.sin(t * 1.1),
      holdL: 0.62, reach: 0.82 + 0.18 * Math.sin(t * 1.8), propTiltR: 26 * Math.sin(t * 1.8),
      shake: 0.2, stride: 0.88, tilt: 3.2 * Math.sin(t * 1.4), headTilt: 3.5,
      bobY: -0.026 + 0.01 * Math.sin(t * 2.2), swayZ: 0.026 * Math.sin(t * 1.4),
      founderTool: "hammer", apprenticeProp: "none" });
  }
  if (has("setdown", "lantern")) { const l = liftPose(t); l.expr = "smile_closed"; l.stance = 0.66; return finalize(l); }
  if (has("stargaze", "stars")) {
    const p = pointPose(t); p.neckPitch = -0.82; p.bend = -0.22; p.expr = "relief"; p.stance = 0.66; p.stride = 0.9; return finalize(p);
  }
  if (has("handonjar", "handrests", "withdraw", "calm")) {
    const liftK = kf(frac(t / 3), [[0, 0], [0.4, 0.1], [0.62, 1], [0.85, 0.85], [1, 0]]);
    return finalize({ mode: "stand", expr: "relief", phase: frac(t * 0.35), stance: 0.6,
      bend: lerp(0.44, -0.14, liftK), neckYaw: lerp(-0.2, 0.55, liftK), neckPitch: lerp(0.6, -0.36, liftK),
      holdL: 0.55, reach: lerp(0.55, 1, liftK), propTiltR: 40 * liftK,
      stride: 0.8, tilt: lerp(3, -3.2, liftK), headTilt: lerp(4.5, -5, liftK),
      bobY: lerp(-0.028, 0.028, liftK), swayZ: lerp(0.03, -0.034, liftK), shake: 0.18 * (1 - liftK) });
  }
  if (has("grip")) { // gripping cloth/spear, micro-tremble
    const p = id === "guard" ? marchScanPose(t) : presentListenPose(t);
    p.shake = Math.max(p.shake ?? 0, 0.48); p.holdR = 0.72;
    p.bend = (p.bend ?? 0) + 0.09 * Math.sin(t * 2.4); p.stance = Math.max(p.stance ?? 0, 0.6);
    p.tilt = (p.tilt ?? 0) + 2.4 * Math.sin(t * 2.4); return finalize(p);
  }
  if (has("snap", "turntoward")) return shockPose(Math.max(drop, 0.55), t, SHOCK_DIR[id] ?? 1, SHOCK_HOP[id] ?? 0.04);
  if (has("unveil", "whip")) {
    const p = pointPose(t); p.holdL = 0.5; p.expr = "earnest";
    p.bend = 0.3 + 0.45 * Math.sin(t * 1.6); p.neckPitch = 0.2 - 0.55 * Math.sin(t * 1.6);
    p.propTiltR = 52 * Math.sin(t * 3.2); p.stance = 0.7; p.stride = 0.92; p.phase = frac(t * 0.45);
    p.bobY = 0.02 + 0.03 * Math.sin(t * 1.6); return finalize(p);
  }
  if (has("rise")) { const p = solemnScanPose(t); p.bend = -0.14 + 0.05 * Math.sin(t * 1.4);
    p.neckPitch = -0.34; p.expr = "solemn"; p.stance = 0.52; p.stride = 0.72;
    p.reach = 0.72; delete p.holdR; p.bobY = 0.028 + 0.01 * Math.sin(t * 1.4); return finalize(p); }
  if (has("kneel")) { const b = bowPose(0.92, t, BOW_DEPTH[id] ?? 0.85); b.expr = "earnest"; b.bobY = (b.bobY ?? 0) - 0.34; b.stride = 0.25; b.stance = 0.08; return b; }
  if (has("shock", "startle", "react", "freeze", "clang")) {
    const pulse = drop > 0.02 ? drop : Math.exp(-2.6 * frac(t / 1.7));
    return shockPose(pulse, t, SHOCK_DIR[id] ?? 1, SHOCK_HOP[id] ?? 0.05);
  }
  if (has("laughpoint", "laugh", "chuckle", "grin")) {
    if (id === "teaSeller") { const p = teaPourPose(t); p.expr = "laugh"; return p; }
    if (id === "marketWoman") { const p = presentPose(t); p.expr = "laugh"; return p; }
    return laughPointPose(t);
  }
  if (has("teapour", "tea")) return teaPourPose(t);
  if (has("pourmolten", "molten", "crucible")) return pourPose(t);
  if (has("hammer", "forge", "strike")) return hammerPose(t);
  if (has("bellows")) return bellowsPose(t);
  if (has("hoe", "farm", "dig")) return hoePose(t);
  if (has("marchscan", "patrol", "march")) return marchScanPose(t);
  if (has("hop")) { const h = hopPose(t); if (id === "servantGirl") { h.holdL = 0.62; h.holdR = 0.62; h.expr = "shock"; h.shake = 0.45; } return finalize(h); }
  if (has("unroll", "drawline")) { // unrolls the scroll, draws the west line
    const draw = cycle01(t * 2.2);
    return finalize({ mode: "stand", expr: "focused", phase: frac(t * 0.45), stance: 0.62,
      bend: 0.4 + 0.12 * draw, neckPitch: 0.7, neckYaw: lerp(-0.5, 0.6, draw),
      holdL: 0.74, reach: 0.38 + 0.58 * draw, propTiltR: 24 * Math.sin(t * 4.4),
      stride: 0.82, tilt: 2.6 * Math.sin(t * 2.2), headTilt: lerp(-4, 5, draw),
      bobY: -0.018 + 0.014 * Math.abs(Math.sin(t * 4.4)), swayZ: 0.026 * Math.sin(t * 2.2) });
  }
  if (has("brushstops", "stopwriting", "lookup")) { // brush halted mid-air, head up listening
    return finalize({ mode: "stand", expr: "alarmed", phase: frac(t * 0.4), stance: 0.58,
      bend: 0.08 + 0.06 * Math.sin(t * 1.7), neckPitch: -0.5, neckYaw: 0.78 * holdSine(t * 1.2),
      holdL: 0.7, reach: 0.74, propTiltR: -28, shake: 0.22, stride: 0.74,
      tilt: 2.6 * Math.sin(t * 1.2), headTilt: 5 * Math.sin(t * 1.2),
      bobY: 0.016 + 0.008 * Math.sin(t * 1.7), swayZ: 0.026 * Math.sin(t * 1.2) });
  }
  if (has("writebrush", "write", "record", "note", "brush")) {
    if (has("close")) { // scribe closes record, slips raised
      return finalize({ mode: "stand", expr: "relief", phase: frac(t * 0.4), stance: 0.58, bend: -0.16,
        neckYaw: 0.5 * Math.sin(t * 1.2), neckPitch: -0.3, holdL: 0.82, holdR: 0.82, stride: 0.74,
        tilt: 2.6 * Math.sin(t * 1.4), headTilt: 3.5, bobY: 0.026 * Math.abs(Math.sin(t * 2.4)), swayZ: 0.028 * Math.sin(t * 1.4) });
    }
    return writeBrushPose(t);
  }
  if (has("solemn", "throne", "court")) return solemnScanPose(t);
  if (has("scan")) return id === "emperor" ? solemnScanPose(t) : marchScanPose(t);
  if (has("count", "coin")) { const c = countPose(t); c.holdL = 0.76; c.stance = 0.62; c.phase = frac(t * 0.45); return finalize(c); }
  if (has("stagger", "exhaust", "gasp")) return staggerPose(t);
  if (has("bow")) { const b = bowPose(0.82 + 0.18 * Math.sin(t * 1.1), t, BOW_DEPTH[id] ?? 0.65); if (id === "emperor") b.expr = "relief"; return b; }
  if (has("receive", "report", "accept")) {
    const take = kf(frac(t / 3), [[0, 0], [0.35, 0.15], [0.58, 1], [0.85, 1], [1, 0]]);
    return finalize({ mode: "stand", expr: "earnest", phase: frac(t * 0.4), stance: 0.56,
      bend: kf(frac(t / 3), [[0, 0.34], [0.58, 0.56], [0.85, 0.14], [1, 0.34]]),
      neckPitch: kf(frac(t / 3), [[0, 0.24], [0.58, 0.7], [0.85, -0.08], [1, 0.24]]),
      neckYaw: 0.42 * Math.sin(t * 1.1), carry: lerp(0.1, 0.94, take),
      reach: lerp(0.98, 0.2, take), reachL: lerp(0.9, 0.2, take), stride: 0.8,
      tilt: 2.6 * Math.sin(t * 1.1), headTilt: 4 * Math.sin(t * 1.1),
      bobY: kf(frac(t / 3), [[0, 0.01], [0.58, -0.036], [0.85, 0.022], [1, 0.01]]),
      swayZ: 0.03 * Math.sin(t * 1.1) });
  }
  if (has("carryjarwalk", "carrywalk", "walk", "cross", "stride", "travel", "shuttle", "basket")) {
    if (id === "scribeWoman") { // slips clutched, watching the jar
      const w = walkPose(frame / 34, 0.72);
      return finalize({ ...w, expr: "earnest", bend: 0.16, neckYaw: 0.58 + 0.2 * Math.sin(t * 1.3), neckPitch: 0.24,
        holdL: 0.82, holdR: 0.82, swing: (w.swing ?? 0) * 0.18, armSwing: (w.armSwing ?? 0) * 0.18, stance: 0,
        bobY: (w.bobY ?? 0) * 1.15 + 0.005, shake: 0.07 });
    }
    const w = carryJarWalkPose(t, id === "servantGirl" ? 0.55 : 0.7);
    if (id === "apprenticeBoy") { w.apprenticeProp = "basket"; w.expr = "grin"; }
    return w;
  }
  if (has("balance", "tray", "carry")) {
    if (id === "servantGirl" || id === "zhangHeng") {
      const b = balancePose(t); b.phase = frac(t * 0.55); b.holdL = 0.6; b.neckPitch = 0.3;
      return finalize(b);
    }
    const c = carryPose(0.85, t); c.stance = 0.66; c.phase = frac(t * 0.45); return finalize(c);
  }
  if (has("beckon", "present", "sell", "market", "wave", "fan")) {
    if (id === "marketWoman") return presentPose(t);
    if (id === "teaSeller") return teaPourPose(t);
    if (id === "zhangHeng") return presentListenPose(t);
    if (id === "messenger") { const b = bowPose(0.9 + 0.1 * Math.sin(t * 1.6), t, 0.95); b.expr = "earnest"; return b; }
    if (id === "courtOfficial") return laughPointPose(t, 0.7);
    return presentPose(t);
  }
  if (has("point", "direction", "west")) {
    if (id === "farmerWitness") {
      return finalize({ mode: "stand", expr: "alarmed", phase: frac(t * 0.4), stance: 0.58, bend: 0.46,
        neckYaw: -0.68, neckPitch: 0.62, holdR: 0.62, reachL: 1, hoeRest: 1, shake: 0.38, stride: 0.84,
        tilt: 3.2 * Math.sin(t * 2), headTilt: 4.5, bobY: 0.014 * Math.sin(t * 17), swayZ: 0.034 * Math.sin(t * 2) });
    }
    const p = pointPose(t); p.holdL = 0.66; p.stance = 0.66; p.phase = frac(t * 0.4);
    if (id === "zhangHeng" || id === "messenger") p.expr = "earnest";
    return finalize(p);
  }
  if (has("pour")) return id === "teaSeller" ? teaPourPose(t) : pourPose(t);
  if (has("stepback")) { // steps back from the jar, hands up, watching
    return finalize({ mode: "stand", expr: "alarmed", phase: frac(t * 0.5), stance: 0.84,
      bend: -0.16 + 0.08 * Math.sin(t * 2.1), neckYaw: 0.66 * holdSine(t * 1.3), neckPitch: 0.42,
      holdL: 0.5, reach: 0.68 + 0.2 * Math.sin(t * 2.1), reachL: 0.55, shake: 0.3, stride: 0.98,
      tilt: 3.4 * Math.sin(t * 1.3), headTilt: 5 * Math.sin(t * 1.3),
      bobY: 0.024 * Math.abs(Math.sin(t * 4.2)), swayZ: 0.042 * Math.sin(t * 1.3),
      founderTool: id === "bronzeFounder" ? "hammer" : undefined,
      apprenticeProp: id === "apprenticeBoy" ? "none" : undefined });
  }
  if (has("listen", "inspect", "study", "watch", "hover", "peer", "vigil", "witness", "sober", "quiet", "presentlisten")) {
    // watching is still work: each character watches from inside their
    // signature activity (guard scans, scribe writes, farmer rests on hoe)
    if (id === "scribeWoman") return writeBrushPose(t);
    if (id === "guard") return marchScanPose(t);
    if (id === "emperor") return solemnScanPose(t);
    if (id === "courtOfficial") { const p = laughPointPose(t, 0.45); p.expr = "neutral"; p.bend = 0.36; p.neckYaw = 0.66; return finalize(p); }
    if (id === "farmerWitness") {
      return finalize({ mode: "stand", expr: "alarmed", phase: frac(t * 0.4), stance: 0.58, bend: 0.42,
        neckYaw: -0.64, neckPitch: 0.58, holdR: 0.62, reachL: 0.96, hoeRest: 1, shake: 0.32, stride: 0.84,
        tilt: 3.2 * Math.sin(t * 2), headTilt: 4.5, bobY: 0.014 * Math.sin(t * 15), swayZ: 0.032 * Math.sin(t * 2) });
    }
    if (id === "servantGirl") { const b = balancePose(t); b.phase = frac(t * 0.55); b.holdL = 0.66; b.neckPitch = 0.42; return finalize(b); }
    if (id === "bronzeFounder") return hammerPose(t);
    if (id === "apprenticeBoy") return bellowsPose(t);
    if (id === "marketWoman") return presentPose(t);
    if (id === "teaSeller") return teaPourPose(t);
    if (id === "messenger") return staggerPose(t);
    return presentListenPose(t);
  }
  // idle / stand / still / quiet / calm / unknown: signature activity.
  // Rule one: koi idle khara nahi.
  return null;
}

/**
 * Full-motion activity pose for one of the 12 cast ids (unknown ids fall
 * back to a seeded walk/stance cycle, never a frozen idle).
 *
 *   id       cast id
 *   t        seconds (activity clock; offset per character internally)
 *   frame    frame number (blink + walk/stance phase stay frame-locked)
 *   walking  legacy boolean, or ActivityOpts {walking, running, drop, u,
 *            activity} — shot activity override is primary when given.
 */
export function activityPose(
  id: string,
  t: number,
  frame: number,
  walking: boolean | ActivityOpts = false,
): Pose {
  const opts: ActivityOpts = typeof walking === "boolean" ? { walking } : walking;
  const spec = (CAST_RIG as Record<string, typeof CAST_RIG[ActivityId]>)[id];
  const seed = spec?.seed ?? hashId(id);
  const tt = t + (spec?.off ?? frac(seed * 0.37) * 6);
  const drop = clamp01(opts.drop ?? 0);

  let pose: Pose;
  const override = opts.activity ? poseForActivity(id, opts.activity, tt, frame, drop) : null;
  if (override) pose = override;
  else if (opts.running && id === "messenger") pose = gallopPose(frame / 18);
  else if (spec) pose = standingActivity(id as ActivityId, tt);
  else { // unknown cast: stance-stepping signature substitute, never idle
    const p = presentPose(tt); p.expr = "neutral"; pose = p;
  }

  // travelling: legs walk at the character's speed, signature upper body
  // (holds/reach/wave/propTilt) stays — feet never freeze under a torso.
  const locomoting = pose.mode === "march" || pose.mode === "stroll";
  if (opts.walking && !locomoting) {
    if (id === "zhangHeng" || id === "servantGirl") pose = carryJarWalkPose(tt, id === "servantGirl" ? 0.55 : 0.7);
    else {
      const speed = spec?.speed ?? 0.9;
      const walk = id === "guard" ? marchPose(frame / 33) : walkPose(frame / (36 / speed), speed);
      const holdAmt = Math.max(pose.holdL ?? pose.carry ?? 0, pose.holdR ?? pose.carry ?? 0);
      pose = finalize({
        ...pose, mode: walk.mode, phase: walk.phase, stride: walk.stride, lift: walk.lift,
        swing: (walk.swing ?? 0) * (1 - 0.8 * holdAmt),
        armSwing: (walk.armSwing ?? 0) * (1 - 0.8 * holdAmt),
        stance: 0, bobY: (walk.bobY ?? 0) * 1.15 + Math.max(0, pose.bobY) * 0.5,
        swayZ: walk.swayZ * 1.1,
      });
    }
  }
  if (opts.running && id !== "messenger" && !locomoting) pose = gallopPose(frame / 18);

  // clang shock overlay: witnesses snap, hold, then return to their work
  const actNorm = (opts.activity ?? "").toLowerCase();
  if (drop > 0.02 && !/shock|gallop|bow|kneel/.test(actNorm)) {
    const k = drop * (id === "emperor" ? 0.3 : id === "servantGirl" || id === "guard" || id === "scribeWoman" || id === "zhangHeng" ? 0.88 : 0.5);
    pose = lerpPose(pose, shockPose(drop, tt, SHOCK_DIR[id] ?? 1, SHOCK_HOP[id] ?? 0.05), k);
  }

  // finale bow only when the shot gave no explicit activity (visibility is
  // characters3d's job: hidden cast never renders an off-screen bow)
  if (!opts.activity && (opts.u ?? 0) > 0.848 && id in BOW_DEPTH) {
    const k = smoothstep(0.848, 0.9, opts.u ?? 0) * 0.85;
    pose = lerpPose(pose, bowPose(0.9, tt, BOW_DEPTH[id]), k);
  }

  // micro-life overlay: breath + gaze drift inside held beats (not idlePose
  // as primary — the signature activity above is always the driver)
  const ph = seedPhase(seed);
  pose = finalize({
    ...pose,
    bobY: pose.bobY + 0.0065 * Math.sin(tt * 1.7 + ph),
    swayZ: pose.swayZ + 0.009 * Math.sin(tt * 0.9 + ph),
    neckYaw: clamp((pose.neckYaw ?? 0) + 0.075 * Math.sin(tt * 0.6 + ph * 2), -1, 1),
    neckPitch: clamp((pose.neckPitch ?? 0) + 0.045 * Math.sin(tt * 0.85 + ph), -1, 1),
    tilt: (pose.tilt ?? 0) + 0.9 * Math.sin(tt * 0.65 + ph),
    headTilt: (pose.headTilt ?? 0) + 1.4 * Math.sin(tt * 0.8 + ph * 1.7),
  });
  // stance stepping phase frame-locked so chunk machines agree exactly
  if (pose.mode === "stand" && (pose.stance ?? 0) > 0.03)
    pose.phase = frac(frame / 33 + (spec?.off ?? 0) * 0.13); // ~0.9 s stance-step cycle
  pose.blink = (pose.shake ?? 0) > 0.45 || pose.expr === "shock" ? 0 : blinkAt(frame, seed);
  pose.fat = spec?.fat ?? DEFAULT_FAT;
  return pose;
}
