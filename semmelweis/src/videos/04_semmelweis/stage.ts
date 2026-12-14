// Semmelweis staging v3 (audit-v2 fix round 3: STAGE/ACTIVITY only).
// v2 kept the right marks but froze them: one act swap at lf75, same expr all
// beat, gaze:'cam' for everyone, and two dead men back on stage (Kolletschka
// at the basin beat8, Semmelweis with Pasteur/Lister beat14). v3 acts every
// verb the narration says, with the rig's existing act vocabulary:
//   dissect  = write/count, head down over the basin ends, sweat (b4, b5)
//   scalpel nick = write -> inspect own hand 'shock' -> stagger + sink (b5)
//   scrub/wash   = count (alternating open-hand taps, head down) at the
//                  basin/sink ends, gaze on the water (b3, b8, b15)
//   guard door   = Semmelweis point/cross at the basin lane, Klein walks in,
//                  is stopped, then scrubs or stays out (b8)
//   letters      = seated at the Budapest desk (sit, hands at desk-top over
//                  the writing page), write -> present book -> write 'rage'
//   asylum fall  = tiredWalk in, slump, collapse (y sink) toward the bed,
//                  nurse walks in and reaches to catch him (b13)
//   fever/death  = sweat + tired/slump + staggered sit/y-sink collapse, one
//                  (mother_baby first, pregnant second, b2)
// Nobody stands behind the basin/sink: autopsy beats play in a front row
// flanking the basin ends (basin x -0.56..0.80, z 0.32..1.20 after set.tsx
// scale 0.8), pregnant (purple) is front-right in b2, never behind mother.
// Eyelines go to the scene partner / hands / basin / board / page / sink;
// nobody gazes at camera. Expr changes ride seq() cross-fades (fade 8-12)
// with a mid-beat reaction, never one mask held 3-6 s. Position paths are
// linear in x/z (walk view auto-flips to side while crossing, front when
// stopped); small drifts pin view:'front' so a slow step cannot flip a face
// to profile or, moving -z, to the back of the head. Spacing >= 0.6 m
// everywhere (logic gate needs ~0.4). Marks stay compact for 9:16 and inside
// each beat's set; hero boards stay centre-back, clear of heads.
import {shotAt, type V3} from '../../engine/core/clock';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number};
type Who = PersonP['who'];
type Acts = Parameters<typeof seq>[1];
type Key = [number, number, number, number];   // [local frame, x, y, z]
const SEED: Partial<Record<Who, number>> = {semmelweis: 3.1, klein: 7.7, young_doctor: 5.3, old_doctor: 9.2,
  student: 2.4, midwife: 4.6, nurse: 6.1, mother_baby: 8.8, pregnant: 11.3, modern_doctor: 13.7};
const cl01 = (t: number) => Math.min(1, Math.max(0, t));
/** position path: x/z linear (constant walk speed), y smooth-stepped (collapse/settle) */
function pathAt(keys: Key[], lf: number): V3 {
  if (lf <= keys[0][0]) return [keys[0][1], keys[0][2], keys[0][3]];
  for (let i = 1; i < keys.length; i++) if (lf <= keys[i][0]) {
    const [a, x0, y0, z0] = keys[i - 1], [b, x1, y1, z1] = keys[i], u = cl01((lf - a) / Math.max(1, b - a));
    return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * (u * u * (3 - 2 * u)), z0 + (z1 - z0) * u];
  }
  const k = keys[keys.length - 1]; return [k[1], k[2], k[3]];
}
const BASIN: V3 = [0.12, 0.85, 0.76];          // hero basin centre (set_c x0.8)
const BOARD: V3 = [0, 2.2, -1.4];              // lecture blackboard (set_c x0.85)

export function stage(f: number): Stage {
  const s = shotAt(f), lf = s.lf, P: PersonP[] = [];
  const add = (who: Who, keys: Key[], list: Acts, o: Partial<PersonP> = {}, fade = 8) =>
    P.push({who, p: pathAt(keys, lf), seed: SEED[who], view: 'front', ...seq(lf, list, fade), ...o});
  const at = (x: number, z: number): Key[] => [[0, x, 0, z]];

  switch (s.name) {
    case 'beat1':   // hook: Klein delivers/points, mother recoils from his hands
      add('klein', at(-0.48, -0.75),
        [[0, 'talk', 'proud'], [24, 'point', 'proud'], [45, 'inspect', 'proud'], [68, 'inspect', 'smug'], [84, 'cross', 'smirk']],
        {gaze: lf < 45 ? [0.48, 1.0, -0.8] : [-0.35, 0.75, -0.6]});   // mother, then his own hands
      add('mother_baby', [[0, 0.48, 0, -0.8], [55, 0.58, 0, -0.68], [93, 0.58, 0, -0.68]],
        [[0, 'idle', 'worried'], [30, 'present', 'worried'], [58, 'slump', 'sad']],
        {gaze: [-0.48, 1.0, -0.75]});
      break;
    case 'beat2':   // Vienna 1847: mothers burn and die, one after another; purple front-right, unhidden
      add('semmelweis', [[0, -0.62, 0, -0.85], [130, -0.55, 0, -0.72], [174, -0.55, 0, -0.72]],
        [[0, 'think', 'worried'], [35, 'inspect', 'worried'], [70, 'count', 'sad'], [100, 'think', 'sad'], [130, 'slump', 'sad'], [152, 'think', 'worried']],
        {gaze: lf < 130 ? [0.02, 0.9, -1.05] : [0.6, 0.9, -0.8]});   // watched: mother, then pregnant
      add('mother_baby', [[0, 0.02, 0, -1.05], [120, 0.02, 0, -1.05], [150, -0.06, -0.16, -0.98], [174, -0.06, -0.16, -0.98]],
        [[0, 'idle', 'worried'], [28, 'present', 'worried'], [55, 'slump', 'sad'], [88, 'tired', 'tired'], [128, 'slump', 'closed']],
        {gaze: [-0.72, 1.0, -1.25], sweat: lf >= 55, sit: lf >= 120}, 12);   // sit+sink = collapsed, FLOOR-gate legal
      add('pregnant', [[0, 0.6, 0, -0.8], [140, 0.58, 0, -0.8], [168, 0.54, -0.12, -0.75], [174, 0.54, -0.12, -0.75]],
        [[0, 'idle', 'worried'], [40, 'present', 'worried'], [85, 'slump', 'sad'], [135, 'tired', 'closed']],
        {gaze: [-0.72, 1.0, -1.25], sweat: lf >= 100, sit: lf >= 135}, 12);
      break;
    case 'beat3':   // midwives next door: hands washed/care given, mother alive and glad (eyes open: grin)
      add('midwife', at(-0.48, -0.75),
        [[0, 'wash', 'happy'], [30, 'present', 'happy'], [58, 'wash', 'happy'], [90, 'present', 'happy']],
        {gaze: lf < 30 || (lf >= 58 && lf < 90) ? [-0.35, 0.75, -0.55] : [0.48, 1.0, -0.8]});
      add('mother_baby', [[0, 0.48, 0, -0.8], [54, 0.42, 0, -0.72], [108, 0.48, 0, -0.8]],
        [[0, 'idle', 'happy'], [30, 'present', 'happy'], [62, 'idle', 'happy'], [90, 'present', 'happy']],
        {gaze: [-0.48, 1.0, -0.75]});
      break;
    case 'beat4':   // students straight from dissecting corpses; midwife never touched the dead
      add('student', [[0, -1.15, 0, -0.4], [30, -0.78, 0, 0.9], [95, -0.78, 0, 0.9], [118, -0.88, 0, 1.0], [132, -0.88, 0, 1.0]],
        [[0, 'walk', 'tired'], [30, 'count', 'tired'], [64, 'write', 'tired'], [92, 'count', 'neutral']],
        {view: lf < 30 ? 'auto' : 'front', pace: 1.2, sweat: lf >= 30 && lf < 95, gaze: [-0.4, 0.9, 0.35]});
      add('young_doctor', at(0.05, 0.7),
        [[0, 'inspect', 'neutral'], [40, 'write', 'neutral'], [75, 'inspect', 'surprised'], [100, 'cross', 'worried']],
        {gaze: lf < 75 ? [-0.4, 0.9, 0.35] : [-0.95, 0.9, 0.85]});   // dissecting at the table, then at the student
      add('midwife', [[0, 0.72, 0, 0.95], [85, 0.72, 0, 0.95], [110, 0.8, 0, 1.0], [132, 0.8, 0, 1.0]],   // fix7: clear of table, steps back
        [[0, 'cross', 'neutral'], [30, 'lookSide', 'neutral'], [55, 'cross', 'neutral'], [88, 'cross', 'proud'], [108, 'shrug', 'neutral']],
        {gaze: [-0.4, 0.9, 0.35]});   // steps away from the dissectors on 'never touched the dead'
      break;
    case 'beat5':   // Kolletschka: dissect -> scalpel nick -> shock at his hand -> collapse; Semmelweis reaches
      add('young_doctor', [[0, -0.72, 0, 0.85], [88, -0.72, 0, 0.85], [104, -0.85, -0.05, 0.9], [128, -0.85, -0.2, 0.9], [130, -0.85, -0.2, 0.9]],
        [[0, 'write', 'neutral'], [38, 'count', 'tired'], [76, 'write', 'tired'], [88, 'inspect', 'shock'], [104, 'slump', 'sad'], [118, 'slump', 'sad']],
        {sweat: lf >= 88 && lf < 112, sit: lf >= 94, gaze: lf < 88 ? [-0.4, 0.9, 0.35] : [-0.6, 0.8, 0.9]}, 10);
      add('semmelweis', [[0, 0.62, 0, 0.85], [88, 0.62, 0, 0.85], [112, 0.3, 0, 0.95], [130, 0.3, 0, 0.95]],
        [[0, 'think', 'worried'], [40, 'inspect', 'worried'], [80, 'think', 'worried'], [92, 'reach', 'shock'], [110, 'slump', 'sad']],
        {gaze: [-0.72, 0.9, 0.85]});
      break;
    case 'beat6':   // same ruin as the mothers: count, compare, horrified at his own hands, ashamed
      add('young_doctor', at(-0.88, 1.35), [[0, 'slump', 'closed'], [70, 'slump', 'closed']], {sit: true, gaze: [-0.2, 0.8, 1.6]});
      add('mother_baby', at(0.68, 1.45), [[0, 'slump', 'closed'], [70, 'tired', 'closed']], {sit: true, sweat: true, gaze: [-0.2, 0.9, 1.6]});
      add('semmelweis', [[0, -0.02, 0, 1.95], [90, 0.02, 0, 2.05], [138, 0.02, 0, 2.05]],
        [[0, 'count', 'worried'], [40, 'think', 'worried'], [68, 'inspect', 'surprised'], [86, 'inspect', 'shock'], [104, 'slump', 'sad'], [122, 'think', 'sad']],
        {sweat: lf >= 86 && lf < 124, gaze: lf < 40 ? [-0.88, 0.8, 1.15] : lf < 68 ? [0.72, 0.8, 1.2] : [-0.05, 0.75, 1.7]});
      break;
    case 'beat7':   // invisible particles on proud unwashed hands: Semmelweis accuses, Klein admires his hands
      add('semmelweis', at(-0.62, 0.9),
        [[0, 'point', 'angry'], [35, 'talk', 'angry'], [70, 'point', 'rage'], [100, 'cross', 'angry']],
        {gaze: [0.75, 0.9, 0.85]});
      add('mother_baby', [[0, 0, 0, 1.05], [70, 0, 0, 1.05], [95, 0.08, 0, 1.1], [123, 0.08, 0, 1.1]],
        [[0, 'idle', 'worried'], [40, 'present', 'worried'], [75, 'slump', 'sad'], [102, 'tired', 'sad']],
        {gaze: lf < 70 ? [0.75, 0.9, 0.85] : [-0.75, 1.0, 0.85]});
      add('klein', at(0.62, 0.9),
        [[0, 'inspect', 'proud'], [45, 'reach', 'smug'], [75, 'inspect', 'smirk'], [100, 'cross', 'proud']],
        {gaze: lf < 100 ? [0.75, 0.75, 0.9] : [-0.75, 1.0, 0.85]});   // his own unwashed hands, then Semmelweis
      break;
    case 'beat8':   // guarded basin: Klein (alive) walks in, is stopped, scrubs or stays out. NO Kolletschka.
      add('semmelweis', at(-0.62, 0.95),   // stills QA: body inside stack frame
        [[0, 'point', 'angry'], [30, 'cross', 'angry'], [62, 'point', 'angry'], [92, 'present', 'proud'], [112, 'cross', 'proud']],
        {gaze: lf < 92 ? [0.3, 0.9, 1.15] : BASIN});
      add('klein', [[0, 1.3, 0, 0.4], [42, 0.3, 0, 1.15], [128, 0.3, 0, 1.15]],
        [[0, 'walk', 'proud'], [42, 'cross', 'smirk'], [68, 'cross', 'angry'], [82, 'wash', 'angry'], [105, 'wash', 'neutral']],
        {view: lf < 42 ? 'auto' : 'front', pace: 1.15, sweat: lf >= 82 && lf < 118,
         gaze: lf < 82 ? [-0.72, 1.0, 0.95] : [0.15, 0.8, 1.0]});   // stopped at the lane, then scrubbing over the bowl
      break;
    case 'beat9':   // deaths crashed 18 -> 2: proof presented at the board, mother celebrates
      add('semmelweis', at(-0.55, 1.55),   // stills QA r2: ahead of bench row
        [[0, 'present', 'happy'], [22, 'count', 'happy'], [48, 'present', 'happy'], [72, 'eureka', 'happy']],
        {gaze: lf < 48 ? BOARD : [0.62, 1.0, 1.5]});
      add('mother_baby', at(0.55, 1.5),
        [[0, 'present', 'happy'], [30, 'cheer', 'happy'], [58, 'present', 'happy']],
        {gaze: [-0.62, 1.05, 1.55]});
      break;
    case 'beat10':  // proud doctors hear an insult: mocking laughter vs the proof, Semmelweis sinks
      add('klein', at(-0.55, 0.6),
        [[0, 'cross', 'smirk'], [25, 'laugh', 'smirk'], [60, 'talk', 'smug'], [88, 'laugh', 'smirk']],
        {gaze: [0.68, 0.95, 0.55]});
      add('old_doctor', [[0, 0.02, 0, 0.3], [60, -0.05, 0, 0.35], [108, -0.05, 0, 0.35]],
        [[0, 'laugh', 'smirk'], [35, 'cross', 'proud'], [65, 'laugh', 'smirk'], [90, 'cross', 'smug']],
        {gaze: [0.68, 0.95, 0.55]});
      add('semmelweis', [[0, 0.6, 0, 0.6], [62, 0.6, 0, 0.6], [90, 0.68, 0, 0.65], [108, 0.68, 0, 0.65]],
        [[0, 'present', 'worried'], [28, 'talk', 'worried'], [55, 'inspect', 'sad'], [85, 'slump', 'sad']],
        {gaze: lf < 55 ? [-0.3, 1.0, 0.4] : [0.78, 0.75, 0.65]});
      break;
    case 'beat11':  // mocked, contract dies: Semmelweis carries his things out past Klein
      add('semmelweis', [[0, -0.3, 0, 2.2], [95, -0.72, 0, 2.65], [121, -0.72, 0, 2.65]],
        [[0, 'carry', 'sad'], [45, 'tiredWalk', 'sad'], [95, 'slump', 'sad']],
        {view: lf < 95 ? 'auto' : 'front', pace: 0.9, basket: true, gaze: [-1.7, 0.8, 3.4]});
      add('klein', at(0.55, 2.3),
        [[0, 'laugh', 'smirk'], [30, 'talk', 'smug'], [55, 'laugh', 'smirk'], [85, 'cross', 'proud']],
        {gaze: [-0.7, 0.95, 2.8]});
      break;
    case 'beat12':  // Budapest: seated at the desk writing; presents the 1861 book, then furious letters
      // desk top y~0.81, front edge z~-0.64, page centre [-0.11,0.86,-0.94] (set_d x0.88);
      // sit + y0.14 puts write hands at desk-top over the page, torso/head clear above the desk.
      add('semmelweis', [[0, -0.32, 0.14, -0.72]],
        [[0, 'write', 'angry'], [34, 'present', 'proud'], [58, 'write', 'angry'], [82, 'write', 'rage'], [108, 'slump', 'tired']],
        {sit: true, sweat: lf >= 82 && lf < 112, gaze: lf >= 34 && lf < 58 ? [0.55, 1.15, -1.35] : [-0.15, 0.85, -0.9]});
      break;
    case 'beat13':  // asylum: he staggers, falls toward the bed, dies; nurse rushes in to catch him
      add('semmelweis', [[0, 0.35, 0, 0.55], [45, -0.2, 0, 0.3], [95, -0.62, 0, 0.05], [130, -0.78, -0.2, -0.18], [158, -0.78, -0.2, -0.18]],
        [[0, 'tiredWalk', 'sad'], [45, 'slump', 'sad'], [75, 'tired', 'tired'], [105, 'slump', 'closed'], [130, 'slump', 'closed']],
        {view: lf < 45 ? 'auto' : 'front', pace: 0.8, sweat: lf < 100, sit: lf >= 95, gaze: [0.3, 0.9, 0.2]}, 12);
      add('nurse', [[0, 0.72, 0, 0.1], [62, 0.72, 0, 0.1], [100, -0.05, 0, 0.18], [158, -0.05, 0, 0.18]],
        [[0, 'idle', 'worried'], [35, 'present', 'worried'], [62, 'walk', 'worried'], [102, 'reach', 'sad'], [128, 'slump', 'sad']],
        {view: lf >= 62 && lf < 100 ? 'auto' : 'front', pace: 1.3, gaze: [-0.65, 0.8, 0.2]});
      break;
    case 'beat14':  // Pasteur + Lister prove him right. NO Semmelweis (dead since beat13).
      add('old_doctor', at(-0.55, 0.85),
        [[0, 'inspect', 'surprised'], [30, 'count', 'neutral'], [55, 'inspect', 'happy'], [80, 'eureka', 'happy']],
        {gaze: [0, 1.05, -0.5]});   // microscope between them
      add('young_doctor', at(0.55, 0.85),
        [[0, 'write', 'neutral'], [35, 'inspect', 'surprised'], [62, 'present', 'happy'], [88, 'cheer', 'happy']],
        {gaze: lf < 62 ? [0, 1.05, -0.5] : [-0.55, 1.05, 0.55]});
      break;
    case 'beat15':  // modern hero: both actually wash at the sink, then present the lesson and hold
      // fix5: both BEHIND the sink counter (z~0) so stream/HeroHands/splash are
      // in front of their torsos and the wash act reads; then step forward to
      // flank the low title plaque, bodies fully visible above/beside it.
      add('modern_doctor', [[0, -0.62, 0, 1.0], [48, -0.62, 0, 1.0], [64, -0.74, 0, 1.3], [101, -0.74, 0, 1.3]],
        [[0, 'wash', 'happy'], [30, 'wash', 'happy'], [48, 'inspect', 'happy'], [64, 'present', 'happy'], [82, 'present', 'happy']],
        {gaze: lf < 48 ? [0, 0.9, 0.46] : [0, 1.1, 4]});
      add('mother_baby', [[0, 0.62, 0, 1.0], [52, 0.62, 0, 1.0], [68, 0.74, 0, 1.3], [101, 0.74, 0, 1.3]],
        [[0, 'wash', 'happy'], [34, 'wash', 'happy'], [52, 'inspect', 'happy'], [68, 'present', 'happy'], [84, 'present', 'happy']],
        {gaze: lf < 52 ? [0, 0.9, 0.46] : [0, 1.1, 4]});
      break;
    default: break;
  }
  return {people: P, carts: [], extra: [], cars: [], meters: [], things: {}, clock: f / 30, nStoryCars: 0};
}
