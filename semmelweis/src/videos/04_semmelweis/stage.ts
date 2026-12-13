// Semmelweis staging v2 (audit fix): ONE stage at the origin for every beat.
// v1 placed each beat in its own zone (x = beat*30) and set.tsx re-derived the
// beat from people[0].p[0]/30 with floor() — the first character's negative x
// offset made that beat-1, so the set rendered 30 m behind the camera and
// ~50 s played on a flat gradient. Now cast marks are local to the set that
// set.tsx swaps in per beat (hard cuts between beats), compact (spacing
// >= 0.45 m for the logic gate, spread <= ~1.4 m) so subjects frame large in
// 9:16, and every named character is a camera subject in takes.ts (no
// edge-cut third character parked outside the subject list).
import {shotAt, type V3} from '../../engine/core/clock';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number};
// [who, x, z, act, expr, act2] — marks are inside each beat's set, flanking
// its hero element (tally board / basin / blackboard / sink), never in front
// of the hero text. Character height ~1.15 m; sets are built ~1.7 m scale.
const CAST: any = [
  // beat1 doctors' ward, 18/100 board centre-back
  [['klein', -0.58, -1.35, 'reach', 'proud', 'point'], ['mother_baby', 0.42, -1.2, 'idle', 'worried', 'idle']],
  // beat2 doctors' ward, VIENNA 1847 board centre-back
  [['semmelweis', -0.62, -1.35, 'inspect', 'worried', 'think'], ['mother_baby', 0.18, -1.15, 'slump', 'sad', 'slump'], ['pregnant', 0.85, -1.95, 'idle', 'worried', 'idle']],
  // beat3 midwives' ward, 2/100 board centre-back (mirror of beat1)
  [['midwife', -0.58, -1.35, 'present', 'happy', 'present'], ['mother_baby', 0.42, -1.2, 'idle', 'happy', 'idle']],
  // beat4 autopsy door + basin foreground: students vs midwife
  [['student', -0.82, 0.6, 'inspect', 'tired', 'idle'], ['young_doctor', 0.02, -0.35, 'inspect', 'neutral', 'idle'], ['midwife', 0.88, 0.6, 'cross', 'neutral', 'cross']],
  // beat5 autopsy room: Kolletschka (young_doctor) + Semmelweis, basin foreground
  [['young_doctor', -0.78, 0.55, 'inspect', 'surprised', 'slump'], ['semmelweis', 0.88, 0.45, 'think', 'worried', 'think']],
  // beat6 lecture hall, blackboard 18.3% -> 2.2% behind
  [['semmelweis', -0.4, 0.25, 'think', 'worried', 'slump']],
  // beat7 autopsy room: unwashed hands (klein) + mother + Semmelweis pointing
  [['klein', -0.85, 0.55, 'reach', 'proud', 'reach'], ['mother_baby', 0.05, -0.35, 'idle', 'worried', 'idle'], ['semmelweis', 0.92, 0.55, 'point', 'angry', 'point']],
  // beat8 basin hero centre foreground, WASH HANDS board centre-back
  [['semmelweis', -0.82, 0.55, 'point', 'proud', 'present'], ['young_doctor', 0.92, 0.45, 'inspect', 'surprised', 'cross']],
  // beat9 lecture hall: proof — Semmelweis + mother, blackboard behind
  [['semmelweis', -0.62, 0.25, 'present', 'happy', 'present'], ['mother_baby', 0.45, 0.1, 'idle', 'happy', 'idle']],
  // beat10 professor's office: proud doctors vs Semmelweis, desk behind
  [['klein', -0.68, 0.35, 'laugh', 'smirk', 'cross'], ['old_doctor', -0.05, 0.05, 'laugh', 'smirk', 'laugh'], ['semmelweis', 0.62, 0.35, 'slump', 'sad', 'slump']],
  // beat11 hospital exterior, 1849 board on facade: leaving Vienna
  [['semmelweis', -0.55, 2.7, 'carry', 'sad', 'carry'], ['klein', 0.5, 2.45, 'cross', 'proud', 'cross']],
  // beat12 Budapest study: writing, 1861 book on desk behind
  [['semmelweis', -0.48, 0.05, 'write', 'angry', 'write']],
  // beat13 asylum room: Semmelweis + nurse, bed/calendar behind
  [['semmelweis', -0.42, 0.25, 'slump', 'sad', 'slump'], ['nurse', 0.48, 0.05, 'idle', 'sad', 'idle']],
  // beat14 Pasteur lab: Pasteur (old_doctor) + Lister (young_doctor), bench/microscope behind
  [['old_doctor', -0.68, 0.35, 'inspect', 'surprised', 'eureka'], ['young_doctor', 0.68, 0.35, 'eureka', 'happy', 'present'], ['semmelweis', 0.0, -0.05, 'present', 'happy', 'present']],
  // beat15 modern hero: doctor + mother+baby flanking sink/tap/hands, title band foreground
  [['modern_doctor', -0.8, 1.6, 'reach', 'happy', 'present'], ['mother_baby', 0.8, 1.6, 'idle', 'happy', 'idle']],
];
export function stage(f: number): Stage {
  const s = shotAt(f);
  const bi = Math.min(14, Math.max(0, parseInt(s.name.replace('beat', '')) - 1));
  const people: PersonP[] = CAST[bi].map((c: any, i: number) => ({
    who: c[0], p: [c[1], 0, c[2]] as V3, seed: 3 + i * 2.7,
    ...seq(s.lf, [[0, c[3], c[4]], [75, c[5], c[4]]]),
    gaze: 'cam' as const,
  }));
  return {people, carts: [], extra: [], cars: [], meters: [], things: {}, clock: f / 30, nStoryCars: 0};
}
