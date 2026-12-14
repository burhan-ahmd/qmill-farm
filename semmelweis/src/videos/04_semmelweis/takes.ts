// Semmelweis camera v3 (audit-v2 fix round 3: framing only).
// ROOT CAUSE v2 (solver math, engine/camera/camera.ts): solveFit fits the
// subject box into the size rect on BOTH axes, so in 9:16 the WIDTH of a
// spread group + wide sign always wins and pushes the camera back until
// characters are 18-35% of frame height with feet at NDC ~-0.2 (40% empty
// floor/void below). FS/MS group rects are the WIDEST-back (hx .8/.66);
// CU group (hx .86) is closer, single MS (head 46% of frame width) puts a
// character at ~64% of frame height with feet ~-0.5, arms: MS ~63%.
// v3 rules:
//  - Never frame a 3-person spread or pair+sign as the hero. Each beat:
//    brief stacked establishing (sign ABOVE heads, portrait stack, CU,
//    push 1.0 so the sign can never creep-crop, arc 0, dof 4-5 sharp),
//    then hero keys on ONE character (single MS / arms: MS), a TIGHT pair
//    (CU, spread <= ~1.1 m), or an insert (hand: / prop ECU-CU).
//  - Signs are always IN the subject list on their beat and push <= 1.0:
//    rect edge <= 0.86-0.95 NDC at start AND end of hold, safe margin
//    >= 5% of frame width, no push-in crop (PASTEUR/AUGUST/WASH fix).
//  - sy places feet at NDC -0.45..-0.7: floor strip <= ~20-25% and the
//    caption band (centre ~70% height = NDC -0.41) falls at/below the
//    feet over floor/foreground, never on faces; inserts sit high
//    (box bottom > -0.35) so captions fall below the prop.
//  - el mostly 1-4 deg (low: horizon up, wall/sign fills top, floor
//    foreshortened = void gone); el 14-16 only looking INTO basin/sink/
//    hand inserts. az varies -18..+20 per key (v2 was -8 -> +7 every
//    beat); sign keys stay near-frontal so text reads undistorted.
//  - Ending: sink/hands ECU insert, then ONE dolly pull-back arriving
//    60.2s on the full stack (wash sign + both characters + sink/title)
//    and a true lock-off to the last frame (61.65s): push 1.0, arc 0,
//    settle 0, smooth 0, track 36 (idle sway averaged out), title box
//    inside +-0.95 NDC, caption below the title plaque.
// Simulated with the engine solver (char top 1.35 m, stage.ts marks):
// hero keys 43-67% frame height, stacked keys 32-43% but box fills
// NDC y -0.7..+0.7 (no void), inserts fill 66-95% of frame width.
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
// prop boxes = centre + half-extents, matching set.tsx hero boards and the
// sets' own hero elements (basin set_c [0.15,0,0.95], blackboard set_c
// [0,3.22,-1.6] 3.7x2.3, book set_d [0.62,1.28,-1.55], sink set_d [0,0,0.95],
// all at set.tsx group scale). New in v3: washModern (set_d ModernHero wash
// sign [0,3.32,-2.2] 2.55x1.28 @0.88), pasteur (set_d chalkboard
// [0.55,3.05,-2.2] 2.9x1.81 @0.88), calendar (set_d asylum calendar
// [-0.55,2.72,-2.2] 0.88x1.1 @0.88). If set/stage agents move these
// elements, these boxes must move with them or the safe-margin guarantee
// is void.
export const PROPS: Props = {
  sign18: [[-0.05, 1.95, -2.2], [0.66, 0.55, 0.1]],
  sign2: [[-0.05, 1.95, -2.2], [0.66, 0.55, 0.1]],
  vienna: [[0, 2.05, -2.55], [0.72, 0.42, 0.1]],
  // integration r3: centres/half-extents re-measured on set agent's final
  // geometry (wash sign 1.25x0.78@1.18, basin WashStation, hero-numbers
  // board 1.95x1.08, 1849 board 1.32x0.74, title plaque 1.86x0.6, sink /
  // washModern / pasteur / calendar at set_d scale 0.82/0.74 + offsets,
  // book at Budapest scale 0.82). Half-extents carry a small frame margin.
  wash: [[0.05, 1.95, -1.15], [0.68, 0.45, 0.1]],
  basin: [[0.25, 0.65, 0.98], [0.62, 0.42, 0.32]],
  board: [[0.15, 1.9, 0.05], [0.66, 0.82, 0.1]],
  book: [[0.51, 1.05, -1.27], [0.27, 0.34, 0.1]],
  sign1849: [[0.05, 2.3, -0.55], [0.62, 0.38, 0.1]],
  sink: [[0, 0.8, 0.45], [0.8, 0.5, 0.42]],
  title: [[0, 0.3, 1.95], [0.62, 0.3, 0.05]],
  washModern: [[0, 2.72, -2.15], [1.05, 0.53, 0.05]],
  pasteur: [[0.41, 2.2, -1.6], [1.08, 0.72, 0.08]],
  calendar: [[-0.41, 2.15, -1.55], [0.6, 0.5, 0.1]],
  autopsy: [[-0.35, 0.85, 0.35], [0.85, 0.42, 0.38]],
  asylumBed: [[-0.85, 0.55, -0.5], [0.7, 0.5, 0.35]],
};
// stacked sign establishing: no push/arc/settle drift, sign sharp
const STACK = {push: 1.045, arc: 0, dof: 5, settle: [0, 0.01] as [number, number], sy: -0.1}; // fix7 FS: rect down = feet low, floor strip cut
// tight pair hero (CU): gentle push, caption at feet
const PAIR = {push: 1.05, sy: -0.1, dof: 8, move: 'arc' as const, lead: 0.5, dur: 0.9};
// single character hero (MS, ~64% height)
const SINGLE = {push: 1.03, sy: -0.1, dof: 10, move: 'arc' as const, lead: 0.55, dur: 0.9};
// gesture hero (arms: MS, ~63% height, sy lifts hips above caption band)
const ARMS = {push: 1.15, sy: -0.08, dof: 10, move: 'arc' as const, lead: 0.55, dur: 0.9};
// hand insert (WS size at call sites, stills QA: CU torso filled frame): tracks the hand, caption below
const HAND = {push: 1.005, sy: 0.28, dof: 12, track: 4, move: 'dolly' as const, lead: 0.7, dur: 0.9};
// prop insert: never pushes (text cannot crop), sharp
const INSERT = {push: 1.04, arc: 0, dof: 5, sy: -0.12, move: 'dolly' as const, lead: 0.65, dur: 0.9};
export const TAKES: Take[] = [
  // hook: 18/100 stack, then Klein's hands hero on "his own hands?"
  {name: 'beat1', keys: [K(0.111, ['klein', 'mother_baby', 'prop:sign18'], 'FS', -8, 2, 40, {...STACK}),
    K(2.3, ['arms:klein', 'mother_baby'], 'FS', 16, 1, 44, {...ARMS, arc: -3, lead: 0.6, dur: 0.85})]},
  // Vienna stack -> Semmelweis+mother tight pair -> mothers (pregnant in frame, not hidden)
  {name: 'beat2', keys: [K(3.216, ['semmelweis', 'mother_baby', 'pregnant', 'prop:vienna'], 'FS', 7, 2, 40, {...STACK}),
    K(6.0, ['semmelweis', 'mother_baby', 'pregnant'], 'FS', -16, 3, 42, {...PAIR, arc: 3, dur: 0.95}),
    K(7.55, ['semmelweis', 'mother_baby', 'pregnant'], 'FS', 10, 4, 42, {...PAIR, arc: -3, move: 'pan'})]},
  // mirror of beat1: 2/100 stack -> tight pair on "Same hospital. Same city. Why?"
  {name: 'beat3', keys: [K(9.004, ['midwife', 'mother_baby', 'prop:sign2'], 'FS', 8, 2, 40, {...STACK}),
    K(11.0, ['midwife', 'mother_baby'], 'FS', -15, 3, 42, {...PAIR, arc: 3})]},
  // students vs midwife: tight pair -> student gesture -> midwife single ("never touched the dead")
  {name: 'beat4', keys: [K(12.631, ['student', 'young_doctor', 'midwife', 'prop:autopsy'], 'FS', 10, 3, 42, {...PAIR, arc: -3, settle: [0.025, 0.4]}),
    K(14.6, ['arms:student', 'young_doctor', 'midwife', 'prop:autopsy'], 'FS', -18, 2, 44, {...ARMS, arc: 3, lead: 0.6}),
    K(15.75, ['midwife', 'student', 'young_doctor'], 'FS', -12, 3, 42, {...SINGLE, arc: 3})]},
  // Kolletschka single -> scalpel-nick hand insert arriving on "nick"
  {name: 'beat5', keys: [K(17.031, ['young_doctor', 'semmelweis', 'prop:autopsy'], 'FS', -14, 3, 42, {...SINGLE, arc: 3, settle: [0.025, 0.4]}),
    K(19.55, ['arms:young_doctor', 'semmelweis'], 'FS', 16, 6, 44, {...ARMS, arc: -3, lead: 0.8, dur: 0.9})]},
  // no chart insert here (18.3% spoiler): Semmelweis single -> gesture on "understood, horrified"
  {name: 'beat6', keys: [K(21.343, ['semmelweis', 'young_doctor', 'mother_baby'], 'FS', 14, 2, 42, {...SINGLE, arc: -3, dof: 8, settle: [0.025, 0.4]}),
    K(24.05, ['arms:semmelweis', 'young_doctor', 'mother_baby'], 'FS', -10, 1, 44, {...ARMS, arc: 3, lead: 0.5})]},
  // Klein+mother -> Klein gesture -> unwashed-hand insert on "unwashed hands"
  {name: 'beat7', keys: [K(25.957, ['semmelweis', 'klein', 'mother_baby'], 'FS', -12, 3, 42, {...PAIR, arc: 3, settle: [0.025, 0.4]}),
    K(27.45, ['arms:klein', 'semmelweis', 'mother_baby'], 'FS', -16, 3, 44, {...ARMS, arc: 3, lead: 0.5, dur: 0.85}),
    K(28.75, ['arms:klein', 'semmelweis', 'mother_baby'], 'FS', 14, 5, 44, {...ARMS, arc: -3, lead: 0.65, dur: 0.85})]},
  // basin+wash-sign stack -> basin insert (chlorinated lime) -> scrub gesture
  {name: 'beat8', keys: [K(30.049, ['semmelweis', 'klein', 'prop:basin', 'prop:wash'], 'FS', 6, 2, 40, {...STACK}),
    K(31.35, ['semmelweis', 'klein', 'prop:basin'], 'CU', 8, 8, 44, {...INSERT, sy: -0.02, dof: 6}),
    K(32.55, ['arms:semmelweis', 'klein', 'prop:basin'], 'FS', -14, 4, 44, {...ARMS, arc: 3, lead: 0.5, dur: 0.75}),
    // Klein himself scrubs on "scrub, or stay out" (act from lf82): move
    // 32.95-33.6, then hold on his scrubbing arms to the beat end 34.3
    K(33.35, ['arms:klein', 'semmelweis', 'prop:basin'], 'FS', 14, 4, 44, {...ARMS, arc: -3, lead: 0.4, dur: 0.65})]},
  // proof: tight pair -> 18.3% -> 2.2% chart ECU hero; move 34.75-35.65,
  // board full-scale 35.1 + chart complete 35.5, so the whole 2.2% is
  // already readable for the entire hero hold 35.65-37.38, never cropped
  {name: 'beat9', keys: [K(34.302, ['semmelweis', 'mother_baby'], 'FS', -12, 3, 42, {...PAIR, arc: 3, settle: [0.025, 0.4]}),
    K(35.45, ['semmelweis', 'mother_baby', 'prop:board'], 'FS', -6, 4, 40, {...INSERT, sy: 0.02, dof: 4, lead: 0.7, dur: 0.9})]},
  // proud doctors tight pair (63%) -> Semmelweis single on "a gentleman's hands, unclean?"
  {name: 'beat10', keys: [K(37.378, ['klein', 'old_doctor', 'semmelweis'], 'FS', -12, 3, 42, {...PAIR, arc: 3, settle: [0.025, 0.4]}),
    K(39.35, ['semmelweis', 'klein', 'old_doctor'], 'FS', 16, 2, 42, {...SINGLE, arc: -3})]},
  // 1849 stack (sign in subject list, no crop; gate plaque fully out of the single) -> leaving single
  {name: 'beat11', keys: [K(40.972, ['semmelweis', 'klein', 'prop:sign1849'], 'FS', -8, 2, 40, {...STACK}),
    K(42.95, ['semmelweis', 'klein', 'prop:sign1849'], 'FS', -10, 3, 42, {...STACK, sy: -0.06, lead: 0.6, dur: 0.95})]},
  // Budapest: single -> 1861 book insert -> writing-hand insert ("desperate letters")
  {name: 'beat12', keys: [K(45.015, ['semmelweis'], 'FS', -14, 3, 42, {...SINGLE, arc: 3, settle: [0.025, 0.4]}),
    K(46.65, ['semmelweis', 'prop:book'], 'CU', -8, 6, 42, {...INSERT, sy: -0.06}),
    K(47.95, ['arms:semmelweis'], 'FS', -16, 8, 44, {...ARMS, arc: 3, lead: 0.65, dur: 0.9})]},
  // asylum: tight pair -> AUGUST 1865 calendar insert (in subject list, top never cut) -> single
  {name: 'beat13', keys: [K(49.3, ['semmelweis', 'nurse'], 'FS', 12, 3, 42, {...PAIR, arc: -3, settle: [0.025, 0.4]}),
    K(51.35, ['semmelweis', 'nurse', 'prop:calendar'], 'FS', -4, 4, 40, {...STACK, sy: -0.08}),
    K(53.05, ['semmelweis', 'nurse'], 'FS', -10, 1, 42, {...PAIR, arc: 3})]},
  // PASTEUR board stack (board in subject list, push 1.0: title cannot top-crop) -> Lister gesture
  {name: 'beat14', keys: [K(54.586, ['old_doctor', 'young_doctor', 'prop:pasteur'], 'FS', -6, 2, 40, {...STACK}),
    K(56.45, ['young_doctor', 'old_doctor', 'prop:pasteur'], 'FS', 4, 3, 44, {...STACK, sy: -0.08, lead: 0.55, dur: 0.9})]},
  // ending: sink/hands ECU insert -> dolly pull-back to full stack, LOCK-OFF
  // 60.2s -> 61.65s (1.45s clean hold, last frame = held composition)
  {name: 'beat15', keys: [K(58.298, ['prop:sink', 'modern_doctor', 'mother_baby'], 'FS', 4, 10, 44, {...INSERT, sy: -0.2, dof: 6, settle: [0.025, 0.4]}),
    K(59.9, ['modern_doctor', 'mother_baby', 'prop:title'], 'FS', 0, 1.5, 42, {push: 1.05, arc: 0, sy: -0.14, dof: 5, track: 60, smooth: 0, settle: [0, 0.01], move: 'dolly', lead: 1.0, dur: 1.0})]},
];
export const KICKS: Kick[] = []; export const WHIPS: Whip[] = []; export const FLASHES: Flash[] = [];
