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
export type Pose = RigOpts & { bobY: number; swayZ: number;
  /** internal: 0..1 held-beat amount — activityPose micro-life overlay
   *  is damped x(1-0.65*holdK) inside holds (v5 agent10 §1), then the
   *  field is stripped before return so renderers never see it. */
  holdK?: number };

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

/** keyframe track over SHOT-LOCAL frames (no wrap, ends clamp): shared
 *  adjacent values = plateau/hold. v5 agent10 §1 beat contract. */
export const kff = (lf: number, pts: [number, number][]): number => {
  if (lf <= pts[0][0]) return pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, v0] = pts[i], [x1, v1] = pts[i + 1];
    if (lf >= x0 && lf <= x1) return lerp(v0, v1, easeInOut((lf - x0) / ((x1 - x0) || 1)));
  }
  return pts[pts.length - 1][1];
};

/** Shot-local beat clock (v5 agent10 §1, priority 1). characters3d
 *  activityPose ko sirf global frame deta hai, shot nahi — is liye
 *  shot boundaries yahan mirror hain (shots.ts SHOTS24 f0/f1; agar
 *  shots retime hon to ye table bhi update karo). Beat poses
 *  anticipation -> action -> HOLD -> recover shot ke andar design
 *  hain; global-cycle poses (bellows env-sync, hammer, gallop) is
 *  clock ko nahi chhoote. */
export const SHOT_BOUNDS: [number, number][] = [
  [0, 51], [51, 132], [132, 192], [192, 249], [249, 327], [327, 396],
  [396, 477], [477, 561], [561, 639], [639, 738], [738, 792], [792, 873],
  [873, 948], [948, 1032], [1032, 1131], [1131, 1206], [1206, 1287],
  [1287, 1365], [1365, 1428], [1428, 1491], [1491, 1560], [1560, 1617],
  [1617, 1686], [1686, 1770],
];
export type ShotLocal = { shotId: number; lf: number; dur: number; p: number };
export function shotLocalAt(frame: number): ShotLocal {
  for (let i = 0; i < SHOT_BOUNDS.length; i++) {
    const [f0, f1] = SHOT_BOUNDS[i];
    if (frame >= f0 && frame < f1)
      return { shotId: i + 1, lf: frame - f0, dur: f1 - f0, p: (frame - f0) / (f1 - f0) };
  }
  const last = SHOT_BOUNDS[SHOT_BOUNDS.length - 1];
  return { shotId: 24, lf: Math.max(0, frame - last[0]), dur: last[1] - last[0], p: 1 };
}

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
    // lower bound -0.30: kneel exception (v5 agent10 §4) — pehle -0.075
    // clamp kneel drop ko micro-overlay finalize mein kha jata tha
    bobY: clamp(p.bobY ?? 0, -0.3, 0.13),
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
  if (p.holdK !== undefined) pose.holdK = clamp01(p.holdK);
  if (p.bowK !== undefined) pose.bowK = clamp01(p.bowK); // fix09 bow channel
  if (p.rideK !== undefined) pose.rideK = clamp01(p.rideK); // v7 agent05 B ride channel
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
  if (a.holdK !== undefined || b.holdK !== undefined)
    out.holdK = n(a.holdK, b.holdK);
  if (a.bowK !== undefined || b.bowK !== undefined)
    out.bowK = n(a.bowK, b.bowK);
  if (a.rideK !== undefined || b.rideK !== undefined)
    out.rideK = n(a.rideK, b.rideK);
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
  // v5 agent10 §7: stride 1.42, lift 96, bend 0.10, bob 0.055 — march
  // silhouette bara; free-arm delta marchScanPose reachL deta hai
  const ph = frac(phase);
  const swing = Math.sin(TAU * ph);
  return finalize({
    phase: ph,
    mode: "march",
    expr: "stern",
    bend: 0.16 + 0.05 * Math.sin(2 * TAU * ph),
    neckYaw: -0.2 * swing,
    neckPitch: -0.30, // chin up
    reach: 0.14,
    armSwing: swing * 1.2,
    swing: swing * 1.2,
    stride: 1.5,
    lift: 108, // high knees
    tilt: 3.0 * swing,
    headTilt: -2.6 * swing,
    bobY: 0.068 * Math.abs(Math.cos(TAU * ph)),
    swayZ: 0.045 * swing,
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
  // v5 agent09 §4a: pure sine ki jagah 2.4s heave beat plateau ke saath;
  // explicit holdL=holdR=carry + reach 0 — pehle reach 0.25a right arm
  // ko carry se override kar ke load ek-haath bana deta tha
  const a = clamp01(amount);
  const k = a / 0.85; // table a=0.85 par hai
  const p = frac(t / 2.4);
  const heave = kff(p * 72, [[0, 0], [13, 0], [27, 1], [42, 1], [59, 0], [72, 0]]);
  const carry = lerp(0.78, 0.96, heave) * Math.min(1, k);
  return finalize({
    mode: "stand",
    expr: a > 0.8 ? "pained" : "smile_closed",
    phase: frac(t * 0.45),
    stance: 0.45,
    bend: lerp(0.1, 0.34, heave) * k,
    neckPitch: lerp(0.22, 0.58, heave), // gaze load par girti hai heave par
    neckYaw: 0.2 * Math.sin(t * 0.7),
    carry,
    holdL: carry, holdR: carry,
    reach: 0, reachL: 0,
    armSwing: 0,
    stride: 0.78,
    tilt: lerp(0, 4.5, heave),
    headTilt: lerp(0, -4.5, heave), // head stays level over the load
    bobY: lerp(-0.008, -0.042, heave),
    swayZ: 0.03 * Math.sin(t * 1.25),
    shake: lerp(0.06, 0.28, heave),
    holdK: heave,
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

/** Writing on a tablet/scroll: stooped, gaze down, brush across-body
 *  slips par contact. v7 agent10 §4: 78f shot-local beat (dip hold ->
 *  line travel -> contact hold lf36-47 -> dip return -> hover lf62-78,
 *  lf60 pop khatam), facing 0 (flip khatam), reach cap -0.86 (clamp
 *  saturation khatam), stance/stride planted, swing 0 (jhooti amplitude). */
export function writePose(t: number): Pose {
  const lf = frac(t / 2.6) * 78; // signature cycle 2.6s; shot-local caller lf/30 deta hai
  const teeth = lf >= 9 && lf <= 36 ? 3 * Math.sin(TAU * (lf - 9) / 6) : 0; // letter-teeth
  const contact = lf >= 36 && lf <= 47 ? Math.sin(TAU * (lf - 36) / 11) : 0;
  const hover = lf >= 62 ? Math.sin(TAU * (lf - 62) / 24) : 0;
  return finalize({
    mode: "stand", facing: 0,
    expr: "smile_closed",
    phase: frac(t * 0.45),
    stance: 0.22, stride: 0.50, shake: 0.04, swing: 0, armSwing: 0,
    bend: kff(lf, [[0, 0.32], [9, 0.32], [20, 0.52], [36, 0.82], [47, 0.82], [54, 0.50], [62, 0.40], [78, 0.40]]),
    neckPitch: kff(lf, [[0, 0.58], [9, 0.58], [20, 0.76], [36, 0.98], [47, 0.98], [54, 0.72], [62, 0.66], [78, 0.66]]),
    neckYaw: kff(lf, [[0, -0.58], [9, -0.58], [20, -0.05], [36, 0.72], [47, 0.72], [54, -0.20], [62, -0.48], [78, -0.48]])
      + 0.05 * contact + 0.06 * hover,
    holdL: kff(lf, [[0, 0.64], [9, 0.64], [20, 0.70], [36, 0.90], [47, 0.90], [54, 0.72], [62, 0.70], [78, 0.70]]),
    reach: kff(lf, [[0, -0.38], [9, -0.38], [20, -0.64], [36, -0.86], [47, -0.86], [54, -0.58], [62, -0.46], [78, -0.46]]),
    propTiltR: kff(lf, [[0, -20], [9, -20], [20, 2], [36, 42], [47, 42], [54, -32], [62, -22], [78, -22]])
      + teeth + 2 * contact + 3 * Math.sin(TAU * Math.max(0, lf - 62) / 16) * (lf >= 62 ? 1 : 0),
    tilt: kff(lf, [[0, -2], [9, -2], [36, 6], [47, 6], [62, 0], [78, 0]]),
    headTilt: kff(lf, [[0, -6], [9, -6], [36, 9], [47, 9], [62, -2], [78, -2]]),
    bobY: kff(lf, [[0, -0.010], [9, -0.010], [20, -0.024], [36, -0.050], [47, -0.050], [54, -0.020], [62, -0.016], [78, -0.016]])
      + 0.004 * hover,
    swayZ: 0.014 * Math.sin(t * 2.3),
    holdK: kff(lf, [[0, 0], [36, 0], [40, 1], [47, 1], [52, 0], [78, 0]]),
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
  // v5 agent09 §4c: correction tempo 3.7s -> 2.6s, wave 0.85, holdL
  // 0.72 (fist toad ke neeche), bend correction mein jhukta hai
  const stepPhase = frac(t * 0.55);
  const sway = Math.sin(t * 2.2);
  const correct = holdSine(t * 2.4);
  return finalize({
    phase: stepPhase,
    mode: "stroll",
    expr: "smile_closed",
    stance: 0,
    bend: 0.12 + 0.08 * Math.abs(correct),
    neckYaw: 0.45 * Math.sin(t * 0.8), // watch the path, check the jar
    neckPitch: 0.42,
    holdL: 0.72, // one hand steadies the load
    reach: 0.4 + 0.3 * correct,
    wave: 0.85 * correct, // raised free hand corrects the balance
    armSwing: 0.5 * Math.sin(TAU * stepPhase),
    swing: 0.5 * Math.sin(TAU * stepPhase),
    stride: 0.96, // careful but clearly stepping
    lift: 66,
    tilt: 5.5 * sway,
    headTilt: -5.5 * sway, // counter-roll: jar stays level
    bobY: 0.026 * (0.5 - 0.5 * Math.cos(2 * TAU * stepPhase)),
    swayZ: 0.072 * sway,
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

/** Bronze founder hammering: wind-up -> strike -> recover, 1.20 s cycle
 *  (36f), pattern light/light/heavy. Tongs holdL, hammer reachR.
 *  v7 agent10 §2: wind-up/strike hold 7.9f each, extremes clamp se andar
 *  (rendered propTilt -63.7/66.1/73.2, cast clamp +-75 se neeche),
 *  inspect branch delete, stance/stride planted, facing 0. */
export function hammerPose(t: number, power = 1): Pose {
  const cyc = Math.floor(t / 1.2), p = frac(t / 1.2);
  const heavy = cyc % 3 === 2;
  const strikeBend = (heavy ? 0.98 : 0.90) * Math.min(1, power);
  const strikeTilt = heavy ? 62 : 56;
  // key phases: 0, 0.24 wind-up, 0.46 wind-up hold, 0.54 strike,
  // 0.76 strike hold, 0.88 recover, 1 — sab channels ek hi keys par
  return finalize({
    mode: "stand", facing: 0,
    expr: p >= 0.52 && p <= 0.80 && heavy ? "pained" : "focused",
    phase: frac(t * 0.55), stance: 0.24, stride: 0.58,
    bend: kf(p, [[0, 0.28], [0.24, -0.38], [0.46, -0.38], [0.52, strikeBend], [0.80, strikeBend], [0.90, 0.40], [1, 0.28]]),
    neckPitch: kf(p, [[0, 0.40], [0.24, -0.42], [0.46, -0.42], [0.52, 0.82], [0.80, 0.82], [0.90, 0.52], [1, 0.40]]),
    neckYaw: -0.30, // gaze workpiece par locked, wander nahi
    holdL: kf(p, [[0, 0.76], [0.24, 0.74], [0.46, 0.74], [0.52, 0.84], [0.80, 0.84], [0.90, 0.78], [1, 0.76]]), // tongs press strike par
    reach: kf(p, [[0, 0.70], [0.24, 1.0], [0.46, 1.0], [0.52, 0.18], [0.80, 0.18], [0.90, 0.58], [1, 0.70]]),
    propTiltR: kf(p, [[0, -22], [0.24, -62], [0.46, -62], [0.52, strikeTilt], [0.80, strikeTilt], [0.90, -4], [1, -22]]),
    propTiltL: 4 * Math.sin(t * 3),
    shake: p >= 0.52 && p < 0.52 + 2 / 36 ? 0.85 : p >= 0.52 && p <= 0.80 ? 0.18 : 0.06, // impact ring pehle 2f
    tilt: kf(p, [[0, 1.2], [0.24, -4], [0.46, -4], [0.52, 7], [0.80, 7], [0.90, 2.2], [1, 1.2]]),
    headTilt: -2 + 2 * Math.sin(t * 2.2),
    bobY: kf(p, [[0, 0], [0.24, 0.034], [0.46, 0.034], [0.52, -0.058], [0.80, -0.058], [0.90, -0.008], [1, 0]]),
    swayZ: kf(p, [[0, 0.016], [0.46, 0.016], [0.52, 0.048], [0.80, 0.048], [1, 0.016]]),
    holdK: kf(p, [[0, 0], [0.24, 0], [0.28, 1], [0.46, 1], [0.48, 0], [0.56, 1], [0.80, 1], [0.84, 0], [1, 0]]),
    founderTool: "hammer",
  });
}

/** Founder pouring molten bronze: both hands on crucible, 4 s cycle,
 *  held pour with plateau secondary. v7 agent10 §3: plateau par 18f
 *  period secondary (propTilt 42+-2.5, bend/neck/hold/bob chhota saans),
 *  stance/stride planted. Shot 6 ke liye pourBeatPose (shot-local). */
export function pourPose(t: number): Pose {
  const p = frac(t / 4);
  const plateau = p > 0.22 && p < 0.72;
  const s = plateau ? Math.sin(TAU * (t - 0.88) / 0.6) : 0; // 18f period
  const tilt = kf(p, [[0, -14], [0.22, 42], [0.72, 42], [0.88, -6], [1, -14]]) + 2.5 * s;
  const hold = kf(p, [[0, 0.7], [0.22, 0.82], [0.72, 0.82], [0.88, 0.72], [1, 0.7]]) + 0.02 * s;
  return finalize({
    mode: "stand", facing: 0, expr: p > 0.82 ? "relief" : "focused",
    phase: frac(t * 0.4), stance: 0.24, stride: 0.58,
    bend: kf(p, [[0, 0.14], [0.22, 0.74], [0.72, 0.74], [0.88, 0.3], [1, 0.14]]) + 0.035 * s,
    neckPitch: kf(p, [[0, 0.3], [0.22, 0.8], [0.72, 0.8], [0.88, 0.45], [1, 0.3]]) + 0.04 * s,
    neckYaw: kf(p, [[0, 0], [0.22, 0.22], [0.72, 0.22], [0.88, 0], [1, 0]]) + 0.06 * s,
    holdL: hold, holdR: hold,
    propTiltL: tilt, propTiltR: tilt,
    shake: plateau ? 0.16 : 0.12,
    tilt: 2.5 * Math.sin(t * 1.1), headTilt: -2.5 * Math.sin(t * 1.1),
    bobY: kf(p, [[0, 0], [0.22, -0.028], [0.72, -0.028], [0.88, -0.008], [1, 0]]) + 0.006 * s,
    swayZ: plateau ? 0.018 * s : 0.026 * Math.sin(t * 1.1),
    holdK: plateau ? 1 : 0,
    founderTool: "crucible",
  });
}
export const pourMoltenPose = pourPose;

/** Shot 6 pour beat (69f, v7 agent10 §3): anticipation lf0-20 ->
 *  plateau lf24-50 (18f secondary) -> recover lf58-69, relief lf60 se.
 *  Stream cast tiltK se khud shuru/full/patli/band hoti hai. */
export function pourBeatPose(local: ShotLocal, t: number): Pose {
  const lf = local.lf;
  const env = smoothstep(22, 27, lf) * (1 - smoothstep(43, 48, lf)); // secondary pop-free, mid par +1
  const s = Math.sin(TAU * (lf - 30) / 18) * env;
  const tilt = kff(lf, [[0, -12], [8, 14], [18, 42], [22, 48], [48, 48], [56, 30], [69, 2]]) + 2.5 * s;
  const hold = kff(lf, [[0, 0.70], [10, 0.78], [22, 0.88], [48, 0.88], [58, 0.78], [69, 0.72]]) + 0.02 * s;
  return finalize({
    mode: "stand", facing: 0, expr: lf >= 60 ? "relief" : "focused",
    phase: frac(t * 0.4), stance: 0.24, stride: 0.58,
    bend: kff(lf, [[0, 0.18], [8, 0.46], [18, 0.78], [22, 0.84], [48, 0.84], [56, 0.58], [69, 0.30]]) + 0.035 * s,
    neckPitch: kff(lf, [[0, 0.34], [10, 0.58], [22, 0.90], [48, 0.90], [58, 0.66], [69, 0.42]]) + 0.04 * s,
    neckYaw: kff(lf, [[0, 0.02], [10, 0.12], [22, 0.22], [48, 0.22], [58, 0.14], [69, 0.05]]) + 0.06 * s,
    holdL: hold, holdR: hold,
    propTiltL: tilt, propTiltR: tilt,
    shake: lf >= 22 && lf <= 48 ? 0.20 : 0.12,
    tilt: 2.5 * Math.sin(t * 1.1), headTilt: -2.5 * Math.sin(t * 1.1),
    bobY: kff(lf, [[0, 0], [10, -0.014], [22, -0.042], [48, -0.042], [58, -0.018], [69, -0.004]]) + 0.006 * s,
    swayZ: 0.026 * s + 0.01 * Math.sin(t * 1.1),
    holdK: lf >= 22 && lf <= 48 ? 1 : 0,
    founderTool: "crucible",
  });
}

/** Apprentice on the bellows: whole-body pump, 1.1 s cycle, basket down.
 *  Every 5th cycle he wipes his brow / glances at the basket. */
export function bellowsPose(t: number): Pose {
  // v5 agent09 §3: cycle 1.25s, push plateau p.38-.62 (0.30s) +
  // release plateau; KEY haath travel karte hain hold 0.88->0.34
  // (pull-back chest par, push handle tak extended). Env bellows
  // board sync (pose side): push phase = frac((frame/30+4.3)/1.25)
  // yani t yahan tt=frame/30+off(4.3) hai — env integrator isi
  // phase se rotation.z=-0.16+0.20*push chalaye, sin(t*2.6) nahi.
  const cyc = Math.floor(t / 1.25), p = frac(t / 1.25);
  const push = kf(p, [[0, 0], [0.14, 0], [0.38, 1], [0.62, 1], [0.86, 0], [1, 0]]);
  const wipe = cyc % 5 === 4 && p > 0.88; // release plateau mein, push par kabhi nahi
  const hold = lerp(0.88, 0.3, push); // v6: push par haath handle par aur neeche/chaura (cast handle bar dono mutthiyon se guzarta hai)
  const base: PartialPose = {
    mode: "stand", expr: push > 0.8 ? "pained" : "grin",
    phase: frac(t * 0.7), stance: 0.4,
    bend: lerp(-0.06, 1.0, push), neckPitch: lerp(-0.5, 0.9, push),
    neckYaw: wipe ? 0.58 : 0.18, // gaze furnace/bellows par, wander nahi
    holdL: hold, holdR: hold,
    propTiltL: lerp(18, -38, push), propTiltR: lerp(18, -38, push),
    shake: 0.3 * push, stride: 0.8,
    tilt: 1.6 * Math.sin(TAU * p), headTilt: -3.5 * push + 1.5 * Math.sin(TAU * p),
    bobY: lerp(0.02, -0.062, push),
    swayZ: 0.034 * Math.sin(TAU * p),
    holdK: push,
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
export function gallopPose(phase: number, settle = 1): Pose {
  // v6 agent07 P0.3/P0.4: rider par TEEN bob stack thay (scene seat
  // 16f lagged, rig bobY 16f unlagged, toon march internal bob 8f
  // double-frequency) + lateral roll — chipka sticker. Ab: bobY
  // CONSTANT (seat bob hi wahid vertical motion hai), mode "stand"
  // stance 0 (toon march bob band, pair pedal nahi karte), bend/
  // neckPitch single-frequency, swing/sway/tilt/shake chhotay, aur
  // settle (shot17 ghora 1->0.35) rider ko bhi milta hai taake
  // dono aik saath rukein. Cycle 16f (env legs + seat sync).
  const ph = frac(phase), swing = Math.sin(TAU * ph);
  const st = clamp(settle, 0.12, 1); // v7 agent05 E settle floor
  return finalize({
    phase: ph, mode: "stand", expr: "nervous",
    bend: 0.42 + 0.07 * st * Math.sin(TAU * ph - 2.4), // v7 agent05 C: bend surge seat peak frac0.63 ke saath
    neckPitch: -0.35 + 0.1 * st * Math.sin(TAU * ph - 2.9),
    neckYaw: -0.1 * st * swing,
    holdR: 0.78, reachL: 0.35 + 0.28 * st * swing, // tube clutch + reins arm halka pump
    propTiltR: 8 * st * swing, // report tube bounces in the clutch
    swing: swing * 0.16 * st, armSwing: swing * 0.16 * st,
    stride: 0, lift: 14, rideK: 1, // v7 agent05 B: card legs cloak se dhaki, asal 3D tangen
    shake: 0.12 * st, stance: 0,
    tilt: 1.2 * st * swing, headTilt: -1.2 * st * swing,
    bobY: 0.008, // constant — vertical motion sirf scene seat bob se
    swayZ: 0.012 * st * swing,
  });
}
/** Horse settle mirror (environment messengerHorseSettleAt + scene
 *  seat copy): shot17 f1206-1287 gallop 1->0.12 (v7 agent05 E,
 *  gallop-in-place khatam). Teeno copies ek saath badlo. */
export const gallopSettleAt = (frame: number): number =>
  frame < 1206 ? 1 : 1 - 0.88 * smoothstep(1206, 1287, frame);

/** Bow by envelope amount 0..1 (depth per character; emperor only nods).
 *  The one planted beat: stance ~0.1, but breath keeps it alive. */
export type BowStyle = "generic" | "official" | "emperor" | "zhang" | "kneel";
export function bowPose(amount: number, t = 0, depth = 0.75, style: BowStyle = "generic"): Pose {
  // v5 agent10 §4: bow oscillation nahi WAQIA hai — amount shot-local
  // envelope se aata hai (poseForActivity), yahan depth/style table:
  // official bend0.92 fan lower, emperor sirf sar (0.28/0.42), zhang
  // jawab-bow 0.55, kneel bobY kul -0.23 (card drop ~-0.26, floor clamp)
  const a = easeInOut(amount);
  const breathe = 0.02 * Math.sin(t * 1.6) * a;
  const neckPeak = style === "emperor" ? 0.42 : clamp(depth * 1.05, 0.42, 0.92);
  const base: PartialPose = {
    mode: "stand", expr: a > 0.4 ? "earnest" : "neutral",
    phase: frac(t * 0.35),
    // v6 agent04 kneel: stance 0 = pair planted (stance-stepping
    // ghutno par nahi hota), asal ghutna/shin cast.ts messenger
    // overlay banata hai (bend se driven pooled cloak + knees).
    // v7 agent07 3d: pair planted, stance/stride kam
    stance: style === "kneel" ? 0 : clamp(0.18 - 0.14 * depth, 0.04, 0.12),
    bend: depth * a + breathe,
    neckPitch: Math.max(0, neckPeak * a - 0.18 * (1 - a)) + 0.04 * Math.sin(t * 1.6),
    neckYaw: 0.1 * Math.sin(t * 0.7) * (1 - 0.7 * a),
    // v7 agent07 3c: dono haath centre-low, envelope ke saath jurein
    holdL: lerp(0.55, 0.92, a), holdR: lerp(0.55, 0.92, a), shake: 0.03 * a,
    stride: style === "kneel" ? 0.2 : 0.35,
    // v7 agent07 3b: roll khatam — tilt/headTilt sirf halki saans
    tilt: 0.35 * Math.sin(t * 0.9) * (1 - 0.6 * a),
    headTilt: 0.6 * Math.sin(t * 0.9) * (1 - 0.5 * a),
    bobY: style === "kneel" ? -0.15 * a + 0.004 * Math.sin(t * 1.6) // v6: -0.23 sink soles dhansata tha; overlay knees ground par, drop kam
      : -0.075 * depth * a + 0.006 * Math.sin(t * 1.6),
    swayZ: 0.004 * Math.sin(t * 0.9),
    holdK: a,
    // v6.1 fix09 bowK render channel (toon/cast bendEff +20deg). Emperor
    // sirf nod hai is liye 0.25, kneel 0.5 (fix09 §4: sar cloak/zameen
    // mein na ghuse), baqi full.
    bowK: a * (style === "emperor" ? 0.25 : style === "kneel" ? 0.5 : 1),
  };
  if (style === "official") { // v7 agent07 3c: dono haath centre-low, fan sector pait ki taraf gira
    base.holdL = lerp(0.62, 0.80, a); base.holdR = lerp(0.62, 0.80, a);
    base.propTiltL = lerp(38, -34, a);
  } else if (style === "zhang") { // symmetric yi-li, asymmetric reach khatam
    base.holdL = lerp(0.55, 0.84, a); base.holdR = lerp(0.55, 0.84, a);
    base.reach = 0;
  } else if (style === "kneel") {
    base.holdL = 0.92; base.holdR = 0.92; base.shake = 0.06; // tube pesh
  } else if (style === "emperor") {
    base.holdL = lerp(0.70, 0.85, a); base.holdR = lerp(0.70, 0.85, a);
  }
  return finalize(base);
}

/** Shot-local bow envelope: anticipation -> bow -> HOLD >=0.7s -> recover. */
export const bowEnvelope = (local: ShotLocal, delayF = 0): number =>
  // v6.1 fix09: peak jaldi, hold shot ke aakhir tak (cut bow ke andar;
  // pehle recover shot mein khatam ho jata tha, aakhri frame seedha tha)
  kff(local.lf - delayF, [[0, 0], [0.10 * local.dur, 0], [0.34 * local.dur, 1],
    [0.92 * local.dur, 1], [local.dur, 0.85]]);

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
 *  Fan holdL, point reachR. v7 agent10 §5 caps: bend base -0.32,
 *  neckPitch -0.84, bobY 0.038, shake laugh*0.16, stance 0.28, facing 0. */
export function laughPointPose(t: number, power = 1): Pose {
  const p = frac(t / 2.2);
  const laugh = kf(p, [[0, 0], [0.3, 0.15], [0.42, 1], [0.78, 1], [0.9, 0.4], [1, 0]]);
  const heave = Math.abs(Math.sin(t * TAU * 2.2));
  return finalize({
    mode: "stand", facing: 0, expr: laugh > 0.4 ? "laugh" : "grin",
    phase: frac(t * 0.45), stance: 0.28, stride: 0.62, swing: 0, armSwing: 0,
    bend: lerp(0.40, -0.32, laugh) * power + 0.06 * Math.sin(t * TAU * 2.2) * laugh,
    neckPitch: lerp(0.34, -0.84, laugh) + 0.07 * Math.sin(t * TAU * 2.2) * laugh,
    neckYaw: kf(p, [[0, 0.72], [0.4, 0.62], [0.75, 0.24], [1, 0.72]]),
    holdL: lerp(0.38, 0.86, laugh), // fan, then clutching his belly
    reach: lerp(0.84, 0.18, laugh) * power, // point -> slap belly
    propTiltL: laugh > 0.4 ? -16 + 8 * Math.sin(t * TAU * 3) : 40,
    propTiltR: 12 * Math.max(0, Math.sin(t * TAU * 2.2)) * laugh, // belly slap heave par
    shake: 0.16 * laugh,
    tilt: -4.5 * laugh + 1.2 * Math.sin(t * 3.2), headTilt: -7 * laugh + 1.8 * Math.sin(t * 3.2),
    bobY: lerp(-0.008, 0.038, laugh) + 0.014 * laugh * (heave - 0.5),
    swayZ: 0.036 * Math.sin(t * TAU * 2.2) * laugh,
    holdK: laugh,
  });
}

/** Shot 14 principal laugh (84f, v7 agent10 §5): taunt lf0-14 ->
 *  crouch 14-21 -> throw 21-34 -> hold 34-64 (shot-local heave, peaks
 *  lf37.5/51.5) -> recover 64-80 -> settle. facing 0, clamp se andar. */
export function laughBeatPose(local: ShotLocal, t: number): Pose {
  const lf = local.lf;
  const h = Math.sin(TAU * (lf - 31.5) / 14); // shot-local heave, mid lf42 par h=-1 extreme
  const hAmp = smoothstep(34, 38, lf) * (lf <= 64 ? 1 : Math.max(0, 1 - (lf - 64) / 6)); // pop-free ramp + recover decay
  const inHold = lf >= 34 && lf <= 64;
  const fanAmp = lerp(14, 6, smoothstep(76, 84, lf));
  return finalize({
    mode: "stand", facing: 0, expr: lf >= 26 && lf < 68 ? "laugh" : "grin",
    phase: frac(t * 0.45), stance: 0.28, stride: 0.62, swing: 0, armSwing: 0,
    bend: kff(lf, [[0, 0.40], [14, 0.40], [21, 0.54], [34, -0.34], [64, -0.34], [72, -0.05], [80, 0.10], [84, 0.10]])
      + 0.05 * h * hAmp,
    neckPitch: kff(lf, [[0, 0.34], [14, 0.34], [21, 0.50], [34, -0.86], [64, -0.86], [72, -0.35], [80, -0.08], [84, -0.08]])
      + 0.07 * h * hAmp,
    neckYaw: kff(lf, [[0, 0.72], [14, 0.72], [21, 0.62], [34, 0.24], [64, 0.24], [72, 0.42], [80, 0.54], [84, 0.54]])
      + 0.05 * h * hAmp,
    holdL: kff(lf, [[0, 0.38], [14, 0.38], [21, 0.48], [34, 0.86], [64, 0.86], [72, 0.68], [80, 0.56], [84, 0.56]]),
    reach: kff(lf, [[0, 0.84], [14, 0.84], [21, 0.76], [34, 0.30], [64, 0.30], [72, 0.34], [80, 0.44], [84, 0.44]])
      + 0.14 * Math.max(0, -h) * hAmp, // belly slap extreme ke saath
    propTiltL: kff(lf, [[0, 40], [14, 40], [21, 28], [34, -16], [64, -16], [72, 2], [80, 0], [84, 0]])
      + (inHold ? 8 * Math.sin(TAU * (lf - 34) / 10)
        : lf > 64 ? fanAmp * Math.sin(TAU * (lf - 64) / 12) : 0),
    propTiltR: 16 * Math.max(0, -h) * hAmp,
    shake: kff(lf, [[0, 0.04], [14, 0.04], [21, 0.10], [34, 0.16], [64, 0.16], [72, 0.08], [80, 0.05], [84, 0.05]]),
    tilt: kff(lf, [[0, 0], [14, 0], [21, 1], [34, -6], [64, -6], [72, -2], [80, 0], [84, 0]]) + 1.2 * h * hAmp,
    headTilt: kff(lf, [[0, 0], [14, 0], [21, 2], [34, -9], [64, -9], [72, -3], [80, 0], [84, 0]]) + 1.8 * h * hAmp,
    bobY: kff(lf, [[0, -0.008], [14, -0.008], [21, -0.030], [34, 0.042], [64, 0.042], [72, 0.018], [80, 0.008], [84, 0.008]])
      + 0.014 * h * hAmp,
    swayZ: 0.036 * h * hAmp,
    holdK: kff(lf, [[0, 1], [14, 1], [21, 0], [34, 1], [64, 1], [72, 0], [84, 0]]),
  });
}

/** Sceptical official: laugh envelope NAHI — shak ka beat sukoon hai.
 *  Fan slow open-close 1.6s, point hold, expr stern (agent10 §3). */
export function scepticalPose(t: number, local?: ShotLocal, browSnap = false): Pose {
  const fan = 21 + 13 * Math.sin(t * TAU / 1.6); // 8..34
  const snap = browSnap && local
    ? kff(local.lf, [[0, 0], [8, 0], [18, 1], [38, 1], [52, 0.4], [99, 0.4]]) : 0;
  return finalize({
    mode: "stand", expr: "stern",
    phase: frac(t * 0.4), stance: 0.4,
    bend: 0.48 - 0.18 * snap + 0.03 * Math.sin(t * 1.8),
    neckYaw: 0.8, neckPitch: 0.34 - 0.29 * snap,
    holdL: 0.4, reach: 0.86,
    propTiltL: fan, stride: 0.8,
    tilt: 2 * Math.sin(t * 1.4), headTilt: 3 * Math.sin(t * 1.4),
    bobY: -0.02 + 0.006 * Math.sin(t * 1.8),
    swayZ: 0.018 * Math.sin(t * 1.4),
    holdK: 0.7,
  });
}

/** Tea seller: tray holdL level, teapot reachR pours (stream on), then
 *  checks the customer; every other cycle beckons with a wave instead. */
export function teaPourPose(t: number, beckonOk = true): Pose {
  // v5 agent10 §5: stream tilt ke PEECHE (propTiltR>35 par hi behti
  // hai), tray haath counter-balance (holdL/propTiltL travel), reach
  // cap 0.86, beckon delete-pop ki jagah 8f lerpPose crossfade
  const cyc = Math.floor(t / 3.2), p = frac(t / 3.2);
  const pour = kf(p, [[0, 0], [0.15, 1], [0.55, 1], [0.72, 0], [1, 0]]);
  const tiltR = lerp(-12, 58, pour);
  const pourPosePart = finalize({
    mode: "stand", expr: p > 0.55 && p < 0.74 ? "grin" : "smile_closed",
    phase: frac(t * 0.4), stance: 0.42,
    bend: lerp(0.22, 0.64, pour),
    neckPitch: lerp(0.3, 0.88, pour), neckYaw: lerp(0.72, -0.62, pour),
    holdL: lerp(0.66, 0.82, pour), reach: lerp(0.38, 0.86, pour),
    propTiltL: lerp(0, -10, pour), // tray counter-balance
    propTiltR: tiltR,
    teaStream: smoothstep(35, 50, tiltR), // chaaye jhukne ke baad behti hai
    shake: 0.08, stride: 0.66,
    tilt: 3 * pour * Math.sin(t * 1.3), headTilt: -3 * pour * Math.sin(t * 1.3),
    bobY: lerp(-0.008, -0.04, pour) + 0.006 * Math.sin(t * 2.1),
    swayZ: 0.026 * Math.sin(t * 1.3),
    holdK: pour,
  });
  if (!beckonOk || cyc % 2 === 0) return pourPosePart;
  const beckonPose = finalize({
    mode: "stand", expr: "laugh", phase: frac(t * 0.4), stance: 0.45,
    bend: -0.18, neckPitch: -0.1, neckYaw: 0.78,
    holdL: 0.82, wave: 0.88 * holdSine(t * TAU * 1.1),
    propTiltL: -10, teaStream: 0, shake: 0.08, stride: 0.66,
    tilt: -2.4, headTilt: 4,
    bobY: 0.03 + 0.02 * Math.abs(Math.sin(t * 6)),
    swayZ: -0.03,
  });
  const k = smoothstep(0.72, 0.72 + 8 / 96, p) * (1 - smoothstep(0.97, 1, p));
  const out = lerpPose(pourPosePart, beckonPose, k);
  if (k < 0.02) delete out.wave;
  return out;
}

/** Shot-local tea beat (agent10 §5 table, 78f). background=true shot14:
 *  pour hold barqarar, beckon nahi (laugh principal hai). */
export function teaBeatPose(local: ShotLocal, t: number, background = false): Pose {
  if (background) { const lf = local.lf, osc = Math.sin(TAU * (lf - 42) / 48 + Math.PI / 2); return finalize({
    mode: "stand", expr: "grin", phase: frac(t * 0.4), stance: 0.42,
    bend: 0.72 + 0.03 * osc, neckPitch: 0.88, neckYaw: -0.62,
    holdL: 0.82, reach: 0.92, propTiltL: -10 + 6 * Math.sin(t * 1.6),
    propTiltR: 64, teaStream: 1, shake: 0.08, stride: 0.66,
    tilt: 3 * osc, headTilt: -3 * osc,
    bobY: -0.04 + 0.008 * Math.sin(t * 2.1), swayZ: 0.026 * Math.sin(t * 1.3),
    holdK: 1,
  }); }
  const lf = local.lf;
  const tiltR = kff(lf, [[0, -12], [10, -12], [24, 66], [52, 66], [64, 6], [78, 0], [99, 0]]);
  return finalize({
    mode: "stand", expr: lf >= 64 ? "grin" : "smile_closed",
    phase: frac(t * 0.4), stance: 0.42,
    bend: kff(lf, [[0, 0.22], [10, 0.22], [24, 0.78], [52, 0.78], [64, 0.34], [78, 0.28], [99, 0.28]]),
    neckPitch: kff(lf, [[0, 0.3], [24, 0.95], [52, 0.95], [64, 0.45], [78, 0.2], [99, 0.2]]),
    neckYaw: kff(lf, [[0, 0.72], [24, -0.72], [52, -0.72], [64, 0.3], [78, 0.78], [99, 0.78]]),
    holdL: kff(lf, [[0, 0.66], [24, 0.88], [52, 0.88], [64, 0.74], [78, 0.7], [99, 0.7]]),
    reach: kff(lf, [[0, 0.38], [10, 0.58], [24, 0.94], [52, 0.94], [64, 0.55], [78, 0.5], [99, 0.5]]),
    propTiltL: kff(lf, [[0, 0], [24, -10], [52, -10], [64, -4], [78, 0], [99, 0]]),
    propTiltR: tiltR,
    // stream band tilt seedha honay se pehle, shuru tilt>35 ke baad
    teaStream: lf < 52 ? smoothstep(35, 50, tiltR) : kff(lf, [[52, 1], [56, 0], [99, 0]]),
    shake: 0.08, stride: 0.66,
    tilt: 3 * Math.sin(t * 1.3), headTilt: -3 * Math.sin(t * 1.3),
    bobY: kff(lf, [[0, -0.008], [24, -0.052], [52, -0.052], [78, -0.01], [99, -0.01]]),
    swayZ: 0.026 * Math.sin(t * 1.3),
    holdK: kff(lf, [[0, 0], [24, 0], [28, 1], [52, 1], [56, 0], [68, 1], [99, 1]]),
  });
}

/** Market woman: silk bolt holdL, right arm presents / beckons / counts. */
export function presentPose(t: number): Pose {
  // v5 agent10 §6: presenting arm hi hero hai. v6 agent04: reach
  // NEGATIVE (-0.86) khaali haath ko pait ke saamne cross karta tha,
  // bolt holdL par cradle rehta tha — present parhta hi nahi tha.
  // Ab reach POSITIVE outward sweep 0.25->0.92 (haath bolt se bahar
  // audience ki taraf pesh karta hai), holdL bolt uthata hai.
  // beckon/count 8f lerpPose crossfade. Cycle 2.6s signature.
  const cyc = Math.floor(t / 2.6), p = frac(t / 2.6);
  const sweep = kf(p, [[0, 0], [0.23, 1], [0.46, 1], [0.62, 0.4], [1, 0]]);
  const present = finalize({
    mode: "stand", expr: "grin",
    phase: frac(t * 0.45), stance: 0.5,
    bend: lerp(0.16, -0.18, sweep),
    neckPitch: lerp(0.18, -0.22, sweep),
    neckYaw: lerp(-0.75, 0.85, sweep),
    holdL: lerp(0.58, 0.88, sweep), reach: lerp(0.25, 0.92, sweep),
    propTiltL: lerp(-16, 18, sweep),
    stride: 0.84, tilt: 4 * sweep * Math.sin(t * 2.4), headTilt: 4 * sweep,
    bobY: lerp(0.005, 0.045, sweep),
    swayZ: 0.04 * Math.sin(t * 2.4),
    holdK: kf(p, [[0, 0], [0.23, 0], [0.28, 1], [0.46, 1], [0.52, 0], [1, 0]]),
  });
  const beckonPose = finalize({
    mode: "stand", expr: "laugh", phase: frac(t * 0.45), stance: 0.5,
    bend: -0.22, neckPitch: -0.22, neckYaw: 0.85,
    holdL: 0.88, wave: 0.88 * holdSine(t * TAU * 1.1), propTiltL: 18,
    stride: 0.84, tilt: -3, headTilt: 6,
    bobY: 0.05 + 0.02 * Math.abs(Math.sin(t * 6)), swayZ: -0.04,
  });
  const kBeckon = smoothstep(0.46, 0.46 + 8 / 78, p) * (1 - smoothstep(0.7, 0.74, p));
  let pose = lerpPose(present, beckonPose, kBeckon);
  if (kBeckon < 0.02) delete pose.wave; // wave:0 bhi arm utha deta hai toon mein
  if (cyc % 2 === 1) { // coin-count beat, bolt still on left arm
    const c = countPose(t);
    c.holdL = 0.88; c.stance = 0.5; c.phase = frac(t * 0.45);
    pose = lerpPose(pose, finalize(c), smoothstep(0.72, 0.72 + 8 / 78, p));
  }
  return pose;
}

/** Shot-local market present (agent10 §6): shot13 sweep+hold+beckon;
 *  background=true shot14 present hold amp x0.6 (laugh se muqabla nahi). */
export function presentBeatPose(local: ShotLocal, t: number, background = false): Pose {
  if (background) return finalize({
    mode: "stand", expr: "grin", phase: frac(t * 0.45), stance: 0.45,
    bend: -0.20 + 0.04 * Math.sin(t * 2), neckPitch: -0.13,
    neckYaw: 0.5 + 0.2 * Math.sin(t * 1.2),
    holdL: 0.88, reach: 0.68, wave: 0.62 * holdSine(TAU * (local.lf - 42) / 27.3 + Math.PI / 2), // shot-lock, mid par +0.62
    propTiltL: 22, stride: 0.8,
    tilt: 2.4 * Math.sin(t * 2), headTilt: 3.6,
    bobY: 0.040 + 0.014 * Math.abs(Math.sin(t * 4.8)),
    swayZ: 0.028 * Math.sin(t * 2), holdK: 0.6,
  });
  const lf = local.lf;
  const present = finalize({
    mode: "stand", expr: "grin", phase: frac(t * 0.45), stance: 0.5,
    bend: kff(lf, [[0, 0.16], [18, -0.30], [44, -0.30], [99, -0.30]]),
    neckPitch: kff(lf, [[0, 0.18], [18, -0.38], [99, -0.38]]),
    neckYaw: kff(lf, [[0, -0.75], [18, 0.85], [44, 0.85], [99, 0.85]]),
    holdL: kff(lf, [[0, 0.58], [18, 0.94], [44, 0.94], [99, 0.94]]),
    reach: kff(lf, [[0, 0.25], [18, 0.98], [44, 0.98], [99, 0.98]]), // v6 outward present (agent04)
    propTiltL: kff(lf, [[0, -16], [18, 30], [44, 30], [99, 30]]),
    stride: 0.84, tilt: 3 * Math.sin(t * 2.4), headTilt: 7,
    bobY: kff(lf, [[0, 0.005], [18, 0.058], [44, 0.058], [99, 0.058]]),
    swayZ: 0.04 * Math.sin(t * 2.4),
    holdK: kff(lf, [[0, 0], [18, 0], [22, 1], [44, 1], [50, 0], [99, 0]]),
  });
  const beckonPose = finalize({
    mode: "stand", expr: "laugh", phase: frac(t * 0.45), stance: 0.5,
    bend: -0.22, neckPitch: -0.22, neckYaw: 0.85,
    holdL: 0.88, wave: 0.88 * holdSine(TAU * (lf - 52) / 27.3 + Math.PI / 2), propTiltL: 18,
    stride: 0.84, tilt: -3, headTilt: 6,
    bobY: 0.05 + 0.02 * Math.abs(Math.sin(t * 6)), swayZ: -0.04,
  });
  const kB = smoothstep(44, 52, lf); // 8f crossfade, present hold mid tak
  const out = lerpPose(present, beckonPose, kB);
  if (kB < 0.02) delete out.wave;
  return out;
}
export const beckonPresentPose = presentPose;

/** Guard: march 5 s (halberd grip holdR, shield arm swings), halt + scan 3 s. */
export function marchScanPose(t: number): Pose {
  // v5 agent10 §7: phase rate 1.05 cycle/s (2.1 qadam/s), free arm
  // reachL 0.82 sin (march ka sab se bara silhouette delta; pehle
  // 0.48 + holdR dono arms lock kar dete thay), halberd holdR 0.68
  const cyc = frac(t / 8);
  const halt = smoothstep(0.6, 0.68, cyc) * (1 - smoothstep(0.94, 1, cyc));
  const march = marchPose(t * 1.05);
  march.holdR = 0.68; march.propTiltR = 10 * Math.sin(TAU * frac(t * 1.05));
  march.reachL = 0.82 * Math.sin(TAU * frac(t * 1.05));
  march.shake = 0.05;
  const scan = finalize({
    mode: "stand", expr: "stern", phase: frac(t * 0.4), stance: 0.5,
    bend: 0.06 + 0.03 * Math.sin(t * 1.5), neckYaw: 0.92 * holdSine(t * 1.5), neckPitch: 0.08,
    holdR: 0.68, reachL: 0.62, stride: 0.82,
    tilt: 2 * Math.sin(t * 1.5), headTilt: 3.4 * holdSine(t * 1.5),
    bobY: 0.01 * Math.sin(t * 2), swayZ: 0.02 * Math.sin(t * 1.5),
    holdK: 0.6,
  });
  return lerpPose(march, scan, halt);
}

/** Shot-local guard beat (agent10 §7): shot9 march->halt->scan-left
 *  hold; shot21 scan-right hold -> march (duty par wapas). Dono shots
 *  ka beat alag aur saaf; 8s global cycle misalignment khatam. */
export function marchBeatPose(local: ShotLocal, t: number): Pose {
  const lf = local.lf;
  const ph = local.lf * 1.05 / 30 + (local.shotId === 21 ? 0.9175 : 0.76); // shot-lock: dono mids par phase 0.125
  const march = marchPose(ph);
  march.holdR = 0.68; march.propTiltR = 16 * Math.sin(TAU * frac(ph));
  march.reachL = 0.92 * Math.sin(TAU * frac(ph));
  march.shake = 0.05;
  const scanAt = (yaw: number) => finalize({
    mode: "stand", expr: "stern", phase: frac(t * 0.4), stance: 0.5,
    bend: 0.06, neckYaw: yaw, neckPitch: 0.08,
    holdR: 0.68, reachL: 0.62, stride: 0.55,
    tilt: 1.6 * Math.sign(yaw), headTilt: 3 * Math.sign(yaw),
    bobY: 0.006 * Math.sin(t * 2), swayZ: 0.016 * Math.sign(yaw),
    holdK: 1,
  });
  if (local.shotId === 21) { // scan-right hold 0-20 -> march 20-end
    return lerpPose(scanAt(0.92), march, smoothstep(16, 26, lf));
  }
  // shot 9 (aur generic): march -> halt anticipation -> scan-left hold
  const haltK = smoothstep(42, 52, lf);
  const scan = scanAt(kff(lf, [[52, -0.3], [60, -0.92], [99, -0.92]]));
  return lerpPose(march, scan, haltK);
}

/** Scribe: slips holdL, brush reachR with ink-dip flicks; glance-up to
 *  listen every ~4.8 s, brush hovering. */
export function writeBrushPose(t: number, local?: ShotLocal): Pose {
  // v5 agent10 §2: shot mein glance periodic NAHI — line beat shot-
  // local (writePose 60f beat local frame se), glance sirf designated
  // brush-halt beat (poseForActivity). Signature mein glance rehta hai.
  if (local) {
    // v7 agent10 §4: 78f beat shot-local seedha (hover lf62-78 table ke
    // andar hai; purana lf60 reach pop khatam)
    const w = writePose((local.lf + 2.5) / 30);
    w.phase = frac(t * 0.4);
    return finalize(w);
  }
  const glance = smoothstep(0.8, 0.88, frac(t / 4.8)) * (1 - smoothstep(0.96, 1, frac(t / 4.8)));
  const w = writePose(t);
  w.phase = frac(t * 0.4);
  const up = finalize({
    mode: "stand", facing: 0, expr: "alarmed", phase: frac(t * 0.4), stance: 0.42,
    bend: 0.08, neckYaw: 0.85, neckPitch: -0.55,
    holdL: 0.7, reach: 0.62, propTiltR: -30, stride: 0.62,
    tilt: 2.6, headTilt: 5, bobY: 0.02 + 0.006 * Math.sin(t * 2), swayZ: 0.02 * Math.sin(t * 1.4),
    holdK: 1,
  });
  return lerpPose(w, up, glance);
}

/** Zhang Heng: present jar -> listen (ear to jar) -> point direction, ~5 s.
 *  Jar holdL while pointing; both hands present/listen. */
export function presentListenPose(t: number): Pose {
  const p = frac(t / 5);
  // present: jar cradled left, right arm sweeps the audience (never a static hold)
  const present = carryPose(0.85, t);
  present.expr = "earnest"; present.stance = 0.45; present.phase = frac(t * 0.4);
  present.stride = 0.78; present.holdL = 0.68;
  delete present.holdR; // explicit hold reach ko override karta hai (v5 carry fix)
  present.reach = 0.44 + 0.42 * Math.sin(t * 1.7); // cap 0.86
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
export function carryJarWalkPose(t: number, strideK = 0.82, grip = 0.86): Pose {
  // v5 agent09 §4b: load haath-se-haath shift per step, bend step-
  // locked dip, neckYaw wander aadha, counter-roll bara, bob x1.35.
  // grip: default 0.86; apprentice basket 0.80 (fists rim par).
  const phase = frac(t * 0.72);
  const w = walkPose(phase, 0.62);
  const sway = Math.sin(TAU * phase);
  const stride = clamp(strideK * 1.38, 0.6, 1.42);
  return finalize({
    ...w, expr: "earnest",
    bend: 0.2 + 0.1 * cycle01(2 * phase * TAU),
    neckPitch: 0.48 + 0.08 * Math.sin(2 * TAU * phase), // eyes on load/path
    neckYaw: 0.28 * Math.sin(t * 0.9),
    holdL: grip + 0.05 * sway, holdR: grip - 0.05 * sway, reach: 0, reachL: 0,
    swing: (w.swing ?? 0) * 0.2, armSwing: (w.armSwing ?? 0) * 0.2,
    stride, lift: 38 + 36 * stride, stance: 0,
    tilt: 4.5 * sway, headTilt: -4.5 * sway, // counter-roll: load stays level
    bobY: (w.bobY ?? 0) * 1.35 + 0.006, swayZ: 0.07 * sway,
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
        const w = carryJarWalkPose(t, 0.85, 0.8);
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
      const bow = bowPose(0.9, t, 0.88, "kneel"); bow.expr = "earnest";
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
      bal.phase = frac(t * 0.55); bal.holdL = 0.72; bal.expr = "earnest"; bal.neckPitch = 0.42;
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
  messenger: 0.88, courtOfficial: 0.98, farmerWitness: 0.6, zhangHeng: 0.55, emperor: 0.28,
};
const bowStyleFor = (id: string): BowStyle =>
  id === "courtOfficial" ? "official" : id === "emperor" ? "emperor"
  : id === "zhangHeng" ? "zhang" : "generic";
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
  const local = shotLocalAt(frame);
  if (has("bow")) { // v5 agent10 §4: bow-watch asal bow hai, shoulder-turn nahi;
    // official se 10f peeche shuru — jawab mein jhukna parhay
    const b = bowPose(bowEnvelope(local, 6), t, 0.82, "zhang"); // fix09: jawab-bow gehra
    b.phase = frac(t * 0.4);
    return b;
  }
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
  if (has("calm")) { // v5 agent03/10: hand-on-jar calm HOLD (shots 22/23/24)
    // press hold -> halki lift -> settle; aakhri hissa saakin (breath sirf,
    // micro-overlay holdK se damped). QA amplitude ke liye bend/reach
    // delta rakha hai — bilkul frozen pose gate fail karta.
    const lf = local.lf, dur = local.dur;
    const lift = kff(lf, [[0, 0], [0.35 * dur, 0], [0.62 * dur, 1], [0.8 * dur, 1], [dur, 0.55]]);
    return finalize({ ...base, expr: lift > 0.5 ? "relief" : "earnest", stance: 0.32,
      bend: lerp(0.44, 0.26, lift), neckPitch: lerp(0.62, 0.3, lift),
      neckYaw: lerp(-0.2, 0.35, lift), holdL: 0.52,
      reach: lerp(0.58, 0.8, lift), propTiltR: lerp(4, 22, lift),
      shake: 0.08 * (1 - lift), stride: 0.72,
      tilt: lerp(3, -1.5, lift), headTilt: lerp(4.5, -2, lift),
      bobY: lerp(-0.028, -0.004, lift), swayZ: lerp(0.026, -0.012, lift),
      holdK: kff(lf, [[0, 1], [0.35 * dur, 1], [0.45 * dur, 0], [0.66 * dur, 1], [dur, 1]]) });
  }
  if (has("handonjar", "handrests", "withdraw")) { // press -> lift -> withdraw, relief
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
  if (has("present")) { // present-sweep shot-local (v5 agent10 §6, shot2 81f):
    // cradle 0-10 -> sweep 10-32 -> sweep hold 32-49 (center 40.5=mid) -> point jar 49-66 -> hold
    const lf = local.lf;
    const gest = has("gesture");
    return finalize({ ...base, stance: 0.45,
      bend: kff(lf, [[0, 0.34], [10, 0.34], [32, -0.34], [49, -0.34], [66, 0.48], [99, 0.48]]),
      neckYaw: kff(lf, [[0, -0.55], [10, -0.55], [32, 0.85], [49, 0.85], [66, -0.3], [99, -0.3]]),
      neckPitch: kff(lf, [[0, 0.48], [10, 0.48], [32, -0.48], [49, -0.48], [66, 0.72], [99, 0.72]]),
      carry: kff(lf, [[0, gest ? 0.45 : 0.88], [10, gest ? 0.45 : 0.88], [32, 0.25], [99, 0.25]]),
      holdL: gest ? 0.42 : 0.72,
      reach: kff(lf, [[0, 0.22], [10, 0.22], [32, 0.96], [99, 0.96]]),
      reachL: gest ? kff(lf, [[0, 0], [32, 0.55], [66, 0.2], [99, 0.2]]) : 0,
      propTiltR: kff(lf, [[0, 0], [32, 48], [49, 48], [66, 12], [99, 12]]),
      stride: 0.84,
      tilt: kff(lf, [[0, 2], [32, -3.8], [66, 3], [99, 3]]),
      headTilt: kff(lf, [[0, 3], [32, -5], [66, 4.5], [99, 4.5]]),
      bobY: kff(lf, [[0, -0.01], [32, 0.050], [49, 0.050], [66, -0.026], [99, -0.026]]),
      swayZ: kff(lf, [[0, 0.02], [32, -0.042], [66, 0.03], [99, 0.03]]),
      holdK: kff(lf, [[0, 0], [32, 0], [36, 1], [49, 1], [54, 0], [70, 1], [99, 1]]) });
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
  const local = shotLocalAt(frame); // v5 shot-local beat clock
  if (id === "zhangHeng") { const h = heroGesturePose(a, t, frame); if (h) return h; }
  if (has("gallop", "ride", "horse", "run")) return gallopPose(frame / 16, gallopSettleAt(frame)); // 16f sync + settle (v6 agent07)
  if (has("brushhalt", "brushstops", "stopwriting")) {
    // v5 dead-routing fix: brush-halt-shock pehle shock branch mein
    // girta tha. Ab: glance hold (brush hawa mein) -> shock snap -> hold.
    const glance = finalize({ mode: "stand", facing: 0, expr: "alarmed", phase: frac(t * 0.4), stance: 0.42,
      bend: 0.08, neckPitch: -0.55, neckYaw: 0.85, holdL: 0.7, reach: 0.62,
      propTiltR: -30, shake: 0.22, stride: 0.62, tilt: 2.6, headTilt: 5,
      bobY: 0.02, swayZ: 0.02, holdK: 1 });
    const write = writeBrushPose(t, local);
    const haltK = smoothstep(10, 20, local.lf);
    const shockK = has("shock")
      ? smoothstep(38, 46, local.lf) * (1 - 0.7 * smoothstep(68, 80, local.lf)) : 0;
    const held = lerpPose(write, glance, haltK);
    const out = shockK > 0 ? lerpPose(held, shockPose(0.85, t, 1, 0.04), shockK) : held;
    out.facing = 0; // v7 agent10: halt poora shot facing flip nahi
    return finalize(out);
  }
  if (has("sceptical", "skeptical", "brow")) {
    // v5: alag sceptical pose (laugh envelope reuse nahi); brow = snap beat
    return scepticalPose(t, local, has("brow") && !has("sceptical", "skeptical"));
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
  if (has("silk", "bolt")) return id === "marketWoman"
    ? presentBeatPose(local, t, local.shotId === 14) : presentPose(t);
  if (has("shield")) { // farmer shields eyes, watching the road, hoe on shoulder
    return finalize({ mode: "stand", expr: "alarmed", phase: frac(t * 0.4), stance: 0.62, bend: 0.1 + 0.07 * Math.sin(t * 1.4),
      neckYaw: 0.85 * holdSine(t * 0.9), neckPitch: -0.32, holdR: 0.62, reachL: -0.78, hoeRest: 1,
      stride: 0.82, tilt: 2.6 * Math.sin(t * 1.2), headTilt: 3.5, bobY: 0.012 * Math.sin(t * 2), swayZ: 0.024 * Math.sin(t * 1.2) });
  }
  // v6 agent02/04: shot7/8 founder ka kaam HAMMER hai. v7 agent10 §2:
  // shot7 lf0 strike-hold beech (heavy teesra strike lf68-76), shot8
  // recover se shuru (wind-up lf15-23, heavy lf26-34) — phase alag.
  if (id === "bronzeFounder" && (local.shotId === 7 || local.shotId === 8)
    && has("tongs", "seatdragon", "placeball", "hammer", "forge", "strike"))
    return hammerPose(local.lf / 30 + (local.shotId === 7 ? 1.84 : 1.79));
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
  if (has("kneel")) {
    // v5 agent10 §4: kneel envelope shot-local, hold >=30f, uthna shot
    // ke aakhir mein nahi (agla shot cut); bobY kul -0.23 pose ke andar
    // (pehle finalize ke baad -0.34 = sink, phir overlay clamp kha jata tha)
    const amt = kff(local.lf, [[0, 0], [0.14 * local.dur, 0], [0.42 * local.dur, 1], [local.dur, 1]]);
    const b = bowPose(amt, t, 0.88, "kneel"); b.expr = "earnest"; b.phase = frac(t * 0.4);
    return b;
  }
  if (has("shock", "startle", "react", "freeze", "clang")) {
    const pulse = drop > 0.02 ? drop : Math.exp(-2.6 * frac(t / 1.7));
    return shockPose(pulse, t, SHOCK_DIR[id] ?? 1, SHOCK_HOP[id] ?? 0.05);
  }
  if (has("laughpoint", "laugh", "chuckle", "grin")) {
    // v5: market grin-laugh = present hold background (jism laugh nahi,
    // expr grin), tea chuckle-pour = pour hold background; official
    // shot14 ek hi laugh beat shot ke andar
    if (id === "teaSeller") { const p = teaBeatPose(local, t, true); p.expr = "grin"; return p; }
    if (id === "marketWoman") return presentBeatPose(local, t, true);
    if (id === "courtOfficial" && local.shotId === 14) return laughBeatPose(local, t);
    return laughPointPose(t);
  }
  if (has("teapour", "tea")) return id === "teaSeller" && (local.shotId === 13 || local.shotId === 14)
    ? teaBeatPose(local, t, local.shotId === 14) : teaPourPose(t);
  if (has("pourmolten", "molten", "crucible")) {
    // v7 agent10 §3: shot6 shot-local beat (anticipation/plateau/recover)
    return local.shotId === 6 ? pourBeatPose(local, t) : pourPose(t);
  }
  if (has("hammer", "forge", "strike"))
    return (local.shotId === 7 || local.shotId === 8)
      ? hammerPose(local.lf / 30 + (local.shotId === 7 ? 1.84 : 1.79)) // v7 agent10 alag phase
      : hammerPose(t, has("watch") ? 0.55 : 1); // watch = halki thapki, full strike nahi
  if (has("bellows")) return bellowsPose(t);
  if (has("hoe", "farm", "dig")) return hoePose(t);
  if (has("marchscan", "patrol", "march")) return id === "guard" && (local.shotId === 9 || local.shotId === 21)
    ? marchBeatPose(local, t) : marchScanPose(t);
  if (has("hop")) { const h = hopPose(t); if (id === "servantGirl") { h.holdL = 0.62; h.holdR = 0.62; h.expr = "shock"; h.shake = 0.45; } return finalize(h); }
  if (has("unroll", "drawline")) { // unrolls the scroll, draws the west line
    const draw = cycle01(t * 2.2);
    return finalize({ mode: "stand", expr: "focused", phase: frac(t * 0.45), stance: 0.62,
      bend: 0.4 + 0.12 * draw, neckPitch: 0.7, neckYaw: lerp(-0.5, 0.6, draw),
      holdL: 0.74, reach: 0.38 + 0.58 * draw, propTiltR: 24 * Math.sin(t * 4.4),
      stride: 0.82, tilt: 2.6 * Math.sin(t * 2.2), headTilt: lerp(-4, 5, draw),
      bobY: -0.018 + 0.014 * Math.abs(Math.sin(t * 4.4)), swayZ: 0.026 * Math.sin(t * 2.2) });
  }
  if (has("lookup")) { // brush halted mid-air, head up listening (glance values)
    return finalize({ mode: "stand", expr: "alarmed", phase: frac(t * 0.4), stance: 0.42,
      bend: 0.08, neckPitch: -0.55, neckYaw: 0.85,
      holdL: 0.7, reach: 0.62, propTiltR: -30, shake: 0.22, stride: 0.62,
      tilt: 2.6, headTilt: 5, bobY: 0.02, swayZ: 0.02, holdK: 1 });
  }
  if (has("cross") && has("write", "scroll") && id === "scribeWoman") {
    // v5 dead-routing fix: cross-write-scroll asal walk hai (pehle
    // write branch jeet-ta tha, khari likhti "cross" kehlati thi)
    const w = walkPose(frame / 30, 0.8);
    const sweep = cycle01(t * 3.2);
    return finalize({ ...w, expr: "earnest", stance: 0, stride: 0.95,
      bend: 0.34 + 0.14 * sweep, neckPitch: 0.72, neckYaw: lerp(-0.5, 0.6, sweep),
      holdL: 0.78, reach: lerp(0.3, 0.62, sweep), propTiltR: lerp(-14, 20, sweep),
      swing: (w.swing ?? 0) * 0.25, armSwing: (w.armSwing ?? 0) * 0.25,
      bobY: (w.bobY ?? 0) * 1.1, shake: 0.06 });
  }
  if (has("writebrush", "write", "record", "note", "brush")) {
    if (has("close")) { // scribe closes record, slips raised
      return finalize({ mode: "stand", expr: "relief", phase: frac(t * 0.4), stance: 0.58, bend: -0.16,
        neckYaw: 0.5 * Math.sin(t * 1.2), neckPitch: -0.3, holdL: 0.82, holdR: 0.82, stride: 0.74,
        tilt: 2.6 * Math.sin(t * 1.4), headTilt: 3.5, bobY: 0.026 * Math.abs(Math.sin(t * 2.4)), swayZ: 0.028 * Math.sin(t * 1.4) });
    }
    return writeBrushPose(t, local); // shot-local line beat
  }
  if (has("solemn", "throne", "court")) return solemnScanPose(t);
  if (has("scan")) return id === "emperor" ? solemnScanPose(t) : marchScanPose(t);
  if (has("count", "coin")) { const c = countPose(t); c.holdL = 0.76; c.stance = 0.62; c.phase = frac(t * 0.45); return finalize(c); }
  if (has("stagger", "exhaust", "gasp")) return staggerPose(t);
  if (has("bow")) {
    // v5: generic sine-bow khatam — shot-local envelope, hold >=0.7s
    const b = bowPose(bowEnvelope(local), t, BOW_DEPTH[id] ?? 0.65, bowStyleFor(id));
    if (id === "emperor") b.expr = "relief";
    b.phase = frac(t * 0.4);
    return b;
  }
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
    const w = carryJarWalkPose(t, id === "servantGirl" ? 0.68 : id === "apprenticeBoy" ? 0.85 : 0.82,
      id === "apprenticeBoy" ? 0.8 : 0.86);
    if (id === "apprenticeBoy") { w.apprenticeProp = "basket"; w.expr = "grin"; }
    return w;
  }
  if (has("balance", "tray", "carry")) {
    if (id === "servantGirl" || id === "zhangHeng") {
      const b = balancePose(t); b.phase = frac(t * 0.55); b.holdL = 0.72; b.neckPitch = 0.42;
      return finalize(b);
    }
    const c = carryPose(0.85, t); c.phase = frac(t * 0.45); return finalize(c);
  }
  if (has("beckon", "present", "sell", "market", "wave", "fan")) {
    if (id === "marketWoman") return presentBeatPose(local, t, local.shotId === 14);
    if (id === "teaSeller") return teaBeatPose(local, t, local.shotId === 14);
    if (id === "zhangHeng") return presentListenPose(t);
    if (id === "messenger") { const b = bowPose(bowEnvelope(local), t, 0.88, "kneel"); b.expr = "earnest"; return b; }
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
    if (id === "scribeWoman") return writeBrushPose(t, local);
    if (id === "guard") return (local.shotId === 9 || local.shotId === 21) ? marchBeatPose(local, t) : marchScanPose(t);
    if (id === "emperor") return solemnScanPose(t);
    if (id === "courtOfficial") return scepticalPose(t, local);
    if (id === "farmerWitness") {
      return finalize({ mode: "stand", expr: "alarmed", phase: frac(t * 0.4), stance: 0.58, bend: 0.42,
        neckYaw: -0.64, neckPitch: 0.58, holdR: 0.62, reachL: 0.96, hoeRest: 1, shake: 0.32, stride: 0.84,
        tilt: 3.2 * Math.sin(t * 2), headTilt: 4.5, bobY: 0.014 * Math.sin(t * 15), swayZ: 0.032 * Math.sin(t * 2) });
    }
    if (id === "servantGirl") { const b = balancePose(t); b.phase = frac(t * 0.55); b.holdL = 0.72; b.neckPitch = 0.42; return finalize(b); }
    if (id === "bronzeFounder") return hammerPose(t);
    if (id === "apprenticeBoy") return bellowsPose(t);
    if (id === "marketWoman") return presentBeatPose(local, t, local.shotId === 14);
    if (id === "teaSeller") return teaBeatPose(local, t, local.shotId === 14);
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
  else if (opts.running && id === "messenger") pose = gallopPose(frame / 16, gallopSettleAt(frame));
  else if (spec) pose = standingActivity(id as ActivityId, tt);
  else { // unknown cast: stance-stepping signature substitute, never idle
    const p = presentPose(tt); p.expr = "neutral"; pose = p;
  }

  // travelling: legs walk at the character's speed, signature upper body
  // (holds/reach/wave/propTilt) stays — feet never freeze under a torso.
  const locomoting = pose.mode === "march" || pose.mode === "stroll";
  if (opts.walking && !locomoting) {
    if (id === "zhangHeng" || id === "servantGirl") pose = carryJarWalkPose(tt, id === "servantGirl" ? 0.68 : 0.82);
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
  if (opts.running && id !== "messenger" && !locomoting) pose = gallopPose(frame / 16, gallopSettleAt(frame));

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
    pose = lerpPose(pose, bowPose(0.9, tt, BOW_DEPTH[id], bowStyleFor(id)), k);
  }

  // micro-life overlay: breath + gaze drift inside held beats (not idlePose
  // as primary — the signature activity above is always the driver).
  // v5 agent10 §1: hold window mein overlay x0.35 damped (holdK=1 par)
  // taake held beat drift na kare; sirf breath bache.
  const ph = seedPhase(seed);
  // v6 agent07: gallop par micro-life bob/sway/tilt seat bob par
  // stack hota tha — rider ke liye overlay quarter kar do.
  const damp = (1 - 0.65 * clamp01(pose.holdK ?? 0))
    * (/gallop|ride|horse/i.test(actNorm) || opts.running ? 0.25 : 1);
  pose = finalize({
    ...pose,
    bobY: pose.bobY + 0.0065 * damp * Math.sin(tt * 1.7 + ph),
    swayZ: pose.swayZ + 0.009 * damp * Math.sin(tt * 0.9 + ph),
    neckYaw: clamp((pose.neckYaw ?? 0) + 0.075 * damp * Math.sin(tt * 0.6 + ph * 2), -1, 1),
    neckPitch: clamp((pose.neckPitch ?? 0) + 0.045 * damp * Math.sin(tt * 0.85 + ph), -1, 1),
    tilt: (pose.tilt ?? 0) + 0.9 * damp * Math.sin(tt * 0.65 + ph),
    headTilt: (pose.headTilt ?? 0) + 1.4 * damp * Math.sin(tt * 0.8 + ph * 1.7),
  });
  delete pose.holdK; // internal field renderer tak nahi jata
  // v6 agent04 bend attenuation: torso roll = tilt + sway +
  // bendK*0.16 (toon.ts + cast.ts MIRROR — ek ko badlo to
  // accessories body se detach honge). Bend 1.0 (bendK 32deg) ka
  // roll sirf 5.1deg tha, har kaam "khara halka jhuka" parhta tha.
  // Yahan tilt mein bend-proportional roll jodte hain: +2.6deg rig
  // tilt per bend 1.0 (rendered x1.15 = +3.0deg) => effective
  // coefficient 0.16 -> ~0.25, dono mirrors exact rehte hain kyunke
  // tilt dono ko aik jaisa milta hai. Sign-reverse bhi tez hota hai
  // (hammer wind-up bend -0.4 peeche, strike +0.92 aage).
  pose.tilt = clamp((pose.tilt ?? 0) + (pose.bend ?? 0) * (pose.bowK ? 0 : 2.6), -14, 14); // v7 agent07 3b: bow par bend-roll bilkul band
  // stance stepping phase frame-locked so chunk machines agree exactly
  if (pose.mode === "stand" && (pose.stance ?? 0) > 0.03)
    pose.phase = frac(frame / 33 + (spec?.off ?? 0) * 0.13); // ~0.9 s stance-step cycle
  pose.blink = (pose.shake ?? 0) > 0.45 || pose.expr === "shock" ? 0 : blinkAt(frame, seed);
  pose.fat = spec?.fat ?? DEFAULT_FAT;
  return pose;
}
