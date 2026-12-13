// Semmelweis camera v2 (audit fix). v1 used MS->MCU on two of three cast
// members with a ~1.5-2.5 m spread: in 9:16 the width fit pushed the camera
// far back (subjects ~15% of frame height, third character sliced at the
// edge, bottom half empty gradient). v2: compact marks (stage.ts), EVERY
// cast member in the subject list, hero board/basin/blackboard/sink as prop
// subjects so they are guaranteed in frame, FS (feet in frame) opening key
// then a CU/MCU emphasis key, lower fov (background signs bigger), dof
// override on sign beats so hero text stays sharp, sy lifts subjects so the
// caption band sits over floor/foreground, not feet.
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
// prop boxes = centre + half-extents, matching set.tsx hero boards and the
// sets' own hero elements (basin set_c [0.15,0,0.95], blackboard set_c
// [0,3.22,-1.6] 3.7x2.3, book set_d [0.62,1.28,-1.55], sink set_d [0,0,0.95])
export const PROPS: Props = {
  sign18: [[-0.05, 2.0, -2.75], [0.78, 0.48, 0.1]],
  sign2: [[-0.05, 2.0, -2.75], [0.78, 0.48, 0.1]],
  vienna: [[-0.05, 2.35, -3.1], [1.0, 0.55, 0.1]],
  wash: [[0.05, 2.05, -1.25], [0.82, 0.52, 0.1]],
  basin: [[0.12, 0.84, 0.76], [0.69, 0.44, 0.44]],
  board: [[0, 2.25, -1.36], [1.25, 0.72, 0.1]],
  book: [[0.55, 1.19, -1.36], [0.26, 0.4, 0.13]],
  sign1849: [[0, 2.85, 0.18], [0.8, 0.43, 0.1]],
  sink: [[0, 1.01, 0.84], [0.92, 0.7, 0.44]],
  title: [[0, 0.39, 1.8], [1.45, 0.59, 0.05]],
};
const F = {push: 1.03, arc: 3, sy: 0.12, dof: 5};
const C = {push: 1.03, arc: -3, sy: 0.16, dof: 8, move: 'arc' as const, lead: 0.5, dur: 1.2};
export const TAKES: Take[] = [
  {name: 'beat1', keys: [K(0.111, ['klein', 'mother_baby', 'prop:sign18'], 'FS', -8, 5, 44, F),
    K(1.676, ['klein', 'mother_baby'], 'CU', 7, 4, 42, C)]},
  {name: 'beat2', keys: [K(3.216, ['semmelweis', 'mother_baby', 'pregnant', 'prop:vienna'], 'FS', -8, 5, 44, F),
    K(6.256, ['semmelweis', 'mother_baby', 'pregnant'], 'CU', 7, 4, 42, C)]},
  {name: 'beat3', keys: [K(9.004, ['midwife', 'mother_baby', 'prop:sign2'], 'FS', -8, 5, 44, F),
    K(10.856, ['midwife', 'mother_baby'], 'CU', 7, 4, 42, C)]},
  {name: 'beat4', keys: [K(12.631, ['student', 'young_doctor', 'midwife'], 'FS', -8, 5, 44, F),
    K(14.909, ['student', 'midwife'], 'CU', 7, 4, 42, C)]},
  {name: 'beat5', keys: [K(17.031, ['young_doctor', 'semmelweis'], 'FS', -8, 5, 44, F),
    K(19.260, ['young_doctor', 'semmelweis'], 'CU', 7, 4, 42, C)]},
  {name: 'beat6', keys: [K(21.343, ['semmelweis', 'prop:board'], 'FS', -8, 5, 44, F),
    K(23.738, ['semmelweis'], 'MCU', 7, 4, 42, {...C, sy: -0.05})]},
  {name: 'beat7', keys: [K(25.957, ['klein', 'mother_baby', 'semmelweis'], 'FS', -8, 5, 44, F),
    K(28.065, ['klein', 'mother_baby', 'semmelweis'], 'CU', 7, 4, 42, C)]},
  {name: 'beat8', keys: [K(30.049, ['semmelweis', 'young_doctor', 'prop:wash'], 'FS', -8, 5, 44, F),
    K(32.246, ['semmelweis', 'young_doctor', 'prop:basin'], 'CU', 7, 6, 42, C)]},
  {name: 'beat9', keys: [K(34.302, ['semmelweis', 'mother_baby', 'prop:board'], 'FS', -8, 5, 44, F),
    K(35.851, ['semmelweis', 'mother_baby'], 'CU', 7, 4, 42, C)]},
  {name: 'beat10', keys: [K(37.378, ['klein', 'old_doctor', 'semmelweis'], 'FS', -8, 5, 44, F),
    K(39.212, ['klein', 'semmelweis'], 'CU', 7, 4, 42, C)]},
  {name: 'beat11', keys: [K(40.972, ['semmelweis', 'klein', 'prop:sign1849'], 'FS', -8, 5, 44, F),
    K(43.053, ['semmelweis', 'klein'], 'CU', 7, 4, 42, C)]},
  {name: 'beat12', keys: [K(45.015, ['semmelweis', 'prop:book'], 'FS', -8, 5, 44, F),
    K(47.229, ['semmelweis'], 'MCU', 7, 4, 42, {...C, sy: -0.05})]},
  {name: 'beat13', keys: [K(49.3, ['semmelweis', 'nurse'], 'FS', -8, 5, 44, F),
    K(51.953, ['semmelweis', 'nurse'], 'CU', 7, 4, 42, C)]},
  {name: 'beat14', keys: [K(54.586, ['old_doctor', 'young_doctor', 'semmelweis'], 'FS', -8, 5, 44, F),
    K(56.485, ['old_doctor', 'young_doctor'], 'CU', 7, 4, 42, C)]},
  {name: 'beat15', keys: [K(58.298, ['modern_doctor', 'mother_baby', 'prop:sink'], 'FS', -6, 7, 44, {...F, sy: 0.08}),
    K(59.999, ['modern_doctor', 'mother_baby', 'prop:title'], 'CU', 5, 6, 42, {...C, sy: 0.1, move: 'pullpush', bump: 0.15})]},
];
export const KICKS: Kick[] = []; export const WHIPS: Whip[] = []; export const FLASHES: Flash[] = [];
