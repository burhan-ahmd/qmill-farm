// Zhang Heng — 24-shot redesign table (REDESIGN_SHOTS.md + SHOT_CONTRACT.md).
// Pure data, deterministic: frame -> shot is a pure function, hard cuts at every
// boundary, no hero travelling between places (the right-walk street is dead).
//
// COORDINATES (all agents build to this):
// - Six enclosed places at world anchors PLACE_X. cam/look/cast `x` are LOCAL
//   offsets from PLACE_X[place]; `z` is world z (camera side is +z, back wall
//   / throne / horizon toward -z, floor y=0, feet y=0).
// - The jar (where a place has one) sits at local (0, z=-0.6), 2.15 tall incl.
//   plinth. West dragon ball seated at local (-0.78, 1.72, -0.15); west toad
//   mouth at (-0.78, 0.62, -0.15). The jar never travels: palace = presentation
//   copy, workshop = under construction, jarHall/terrace = one installation
//   seen inside and outside. Market + westGate have no jar.
// - Camera poses are real 3D geometry: cam0 -> cam1 moves in x AND y AND z in
//   every shot (plunge / orbit / crane / low / overhead / OTS / insert), and
//   cam z stays > 1.2 (collision margin from the cast lane / foreground set).
// - Ball continuity: tremble tease shot 1 (flash-forward, does not fall),
//   seated through shot 10's strain, release f748, LAND f762 (25.39s CLANG)
//   inside shot 11, resting in the toad in every jar shot after that.
//
// V5 INTEGRATION (shots table only; v5-reports agent01/02/03/05/06/07/11/12/13,
// resolved decisions applied verbatim where a report gave exact values):
// - Scale relabels are honest: shot 1 ECU->MS (agent01), shot 16 EWS-WS->WS
//   (agent07), shot 22 MS->CU and shot 24 WS-MS->MS (agent03). Shot 5 emperor
//   removed (face was 0/5 clear behind the jar, agent01).
// - Jar ECUs (7/8/10/11, agent02) orbit to the WEST dragon azimuth so the
//   west head/ball/toad column separates from its neighbours; cast moves to
//   the east flank so faces are not behind the dragon ring. Shot 11 look/fov
//   and the f748 release / f762 LAND timing are unchanged.
// - Front-arc staging in palace shots 2-4 (cast in front of / flanking the
//   jar, never behind the dragon ring); workshop shot 6 founder/scribe move
//   out of the ring, apprentice stays at the bellows lane.
// - Ending trio clustered (agent03): Zhang at (0.98,-0.25) for 22/23/24, low
//   west camera looking east/up so dragon heads depth-stack and the terrace
//   slab drops below frame; shot 24 holds the hero ECU and pulls back only
//   in the last second (the hold pose itself lives in camera.ts and must be
//   re-pointed to agent03's values by the camera integrator).
// - Sign/caption fixes that live in environment.ts / captions.tsx / scene.tsx
//   (agent05/11) are NOT in this table; look-y shifts for shots 15/18/19 are.

import type {CastId} from './characters3d';

export type PlaceId = 'palace' | 'workshop' | 'jarHall' | 'market' | 'westGate' | 'terrace';

export const PLACE_X: Record<PlaceId, number> = {
  palace: 0,
  workshop: 16,
  jarHall: 32,
  market: 48,
  westGate: 64,
  terrace: 80,
};

export type BallState = 'seated' | 'tremble' | 'falling' | 'resting' | 'none';

export type ShotDef = {
  id: number;
  f0: number;
  f1: number;
  place: PlaceId;
  name: string;
  move: string;
  scale: string;
  cam0: [number, number, number];
  cam1: [number, number, number];
  look0: [number, number, number];
  look1: [number, number, number];
  fov0: number;
  fov1: number;
  cast: Partial<Record<CastId, {x: number; z: number; activity: string}>>;
  ball: BallState;
};

export const SHOTS24: ShotDef[] = [
  // ---- 1: terrace night, flash-forward tease. Ball trembles, does NOT fall.
  // MS (not ECU): trembling west ball left, Zhang Heng face right, jar between.
  {
    id: 1, f0: 0, f1: 51, place: 'terrace', scale: 'MS', ball: 'tremble',
    name: 'Terrace night MS: trembling west ball left, Zhang Heng face right, jar between',
    move: 'low orbit push-in insert',
    cam0: [-2.25, 2.38, 4.90], cam1: [-1.90, 2.18, 4.55],
    look0: [0.42, 1.30, -0.45], look1: [0.38, 1.27, -0.42],
    fov0: 52, fov1: 53,
    cast: {zhangHeng: {x: 0.72, z: 0.72, activity: 'point-west-dragon'}},
  },
  // ---- 2-5: palace hall, morning unveiling. Front-arc staging: cast in
  // front of / flanking the jar so no face sits behind the dragon ring.
  {
    id: 2, f0: 51, f1: 132, place: 'palace', scale: 'WS', ball: 'seated',
    name: 'Palace hall morning: covered jar centre, ranked court tight around it',
    move: 'crane descent push through pillars',
    cam0: [0.05, 1.90, 7.70], cam1: [-0.35, 1.70, 7.35],
    look0: [0.06, 1.76, -1.02], look1: [0.02, 1.72, -0.98],
    fov0: 55, fov1: 57,
    cast: {
      emperor: {x: 0.00, z: -5.55, activity: 'solemn-scan-enthroned'},
      courtOfficial: {x: -0.74, z: 0.52, activity: 'lean-sceptical-fan'},
      zhangHeng: {x: 1.32, z: 0.42, activity: 'present-jar-cloth-aside'},
      scribeWoman: {x: -1.98, z: -1.55, activity: 'write-brush'},
    },
  },
  {
    id: 3, f0: 132, f1: 192, place: 'palace', scale: 'MS', ball: 'seated',
    name: 'Palace front arc: official + scribe west, Zhang Heng presenting east',
    move: 'over-shoulder (OTS) lateral dolly pillar wipe',
    cam0: [-0.41, 1.62, 6.15], cam1: [-0.75, 1.82, 5.80],
    look0: [0.16, 1.70, -0.75], look1: [0.16, 1.67, -0.75],
    fov0: 57, fov1: 58,
    cast: {
      zhangHeng: {x: 0.88, z: 1.04, activity: 'present-gesture'},
      scribeWoman: {x: -1.52, z: -1.88, activity: 'write-brush'},
      courtOfficial: {x: -0.54, z: 0.62, activity: 'lean-in-sceptical-fan'},
    },
  },
  {
    id: 4, f0: 192, f1: 249, place: 'palace', scale: 'MW', ball: 'seated',
    name: 'Zhang Heng + official flank the jar, faces clear both sides',
    move: 'slow orbit rack focus flank faces',
    cam0: [-0.75, 1.50, 6.95], cam1: [-0.10, 1.75, 6.60],
    look0: [0.08, 1.64, -0.60], look1: [0.08, 1.60, -0.60],
    fov0: 52, fov1: 53,
    cast: {
      zhangHeng: {x: 1.14, z: 0.45, activity: 'grip-cloth-earnest'},
      courtOfficial: {x: -1.28, z: -0.85, activity: 'raised-brow-react'},
    },
  },
  {
    id: 5, f0: 249, f1: 327, place: 'palace', scale: 'ECU', ball: 'seated',
    name: 'Unveil ECU: west dragon + ball + toad column left, jar body centre',
    move: 'eye-level insert push-in unveil',
    cam0: [-1.70, 2.10, 4.40], cam1: [-1.20, 1.85, 3.95],
    look0: [-0.30, 1.10, -0.42], look1: [-0.32, 1.06, -0.40],
    fov0: 49, fov1: 47,
    cast: {
      zhangHeng: {x: 1.45, z: -0.60, activity: 'unveil-cloth-whip'},
    },
  },
  // ---- 6-8: bronze workshop, forge montage. Shot 6 cast out of the dragon
  // ring; 7/8 orbit to the west-dragon azimuth, cast on the east flank.
  {
    id: 6, f0: 327, f1: 396, place: 'workshop', scale: 'WS', ball: 'none',
    name: 'Workshop interior: furnace, moulds, founder pouring, Zhang inspecting',
    move: 'crane down through rafters',
    cam0: [-1.25, 3.45, 6.8], cam1: [-0.05, 2.30, 5.8],
    look0: [0.05, 1.75, -1.09], look1: [0.05, 1.68, -0.94],
    fov0: 58, fov1: 54,
    cast: {
      bronzeFounder: {x: 1.40, z: -0.80, activity: 'pour-molten'},
      apprenticeBoy: {x: -0.25, z: -4.85, activity: 'bellows'},
      zhangHeng: {x: -1.38, z: -1.77, activity: 'inspect-dragon-mould'},
    },
  },
  {
    id: 7, f0: 396, f1: 477, place: 'workshop', scale: 'ECU', ball: 'seated',
    name: 'Workshop ECU: orbit to west dragon + ball + toad column',
    move: 'west orbit arc insert to dragon column',
    cam0: [-0.95, 3.30, 5.95], cam1: [-4.25, 2.90, 4.25],
    look0: [-0.25, 1.25, -0.05], look1: [-0.70, 1.15, -0.12],
    fov0: 44, fov1: 42,
    cast: {
      bronzeFounder: {x: 1.55, z: -1.35, activity: 'seat-dragon-tongs'},
    },
  },
  {
    id: 8, f0: 477, f1: 561, place: 'workshop', scale: 'overhead', ball: 'seated',
    name: 'Overhead ECU: west dragon/ball/toad column, Zhang at east rim',
    move: 'overhead orbit plunge insert',
    cam0: [-2.65, 4.95, 4.60], cam1: [-4.00, 4.45, 3.60],
    look0: [-0.35, 1.55, -0.25], look1: [-0.55, 1.50, -0.28],
    fov0: 44, fov1: 42,
    cast: {
      zhangHeng: {x: 1.35, z: -1.50, activity: 'peer-into-jar'},
    },
  },
  // ---- 9-12: jar hall, dusk install -> lantern night -> the drop (f762 CLANG).
  // Guard clear frame-left in 9/12; Zhang on the east flank in 10/11 so his
  // face is not behind the west column.
  {
    id: 9, f0: 561, f1: 639, place: 'jarHall', scale: 'WS-MS', ball: 'seated',
    name: 'Jar hall dusk: installed jar, Zhang + scribe + servant + guard tight',
    move: 'crane down push-in reveal',
    cam0: [-1.30, 2.65, 6.92], cam1: [0.55, 1.41, 6.60],
    look0: [-0.01, 1.96, -0.90], look1: [-0.03, 1.85, -0.84],
    fov0: 58, fov1: 55,
    cast: {
      zhangHeng: {x: 1.48, z: -0.45, activity: 'vigil-watch-jar'},
      scribeWoman: {x: 0.35, z: -0.10, activity: 'write-brush'},
      servantGirl: {x: -0.45, z: -0.05, activity: 'carry-tray'},
      guard: {x: -1.45, z: -0.85, activity: 'march-scan'},
    },
  },
  {
    id: 10, f0: 639, f1: 738, place: 'jarHall', scale: 'ECU', ball: 'tremble',
    name: 'Lantern night ECU: west jaw + seated ball strain centre, toad below',
    move: 'slow orbit insert rack focus',
    cam0: [-3.45, 3.00, 4.65], cam1: [-4.40, 2.60, 3.80],
    look0: [-0.62, 1.22, -0.12], look1: [-0.70, 1.20, -0.14],
    fov0: 42, fov1: 40,
    cast: {
      zhangHeng: {x: 1.75, z: -1.40, activity: 'watch-eyes'},
    },
  },
  {
    id: 11, f0: 738, f1: 792, place: 'jarHall', scale: 'ECU', ball: 'falling',
    name: 'THE DROP: release f748, camera plunges with ball, lands f762 CLANG',
    move: 'vertical plunge insert with falling ball',
    cam0: [-5.00, 2.45, 3.95], cam1: [-3.85, 1.10, 2.95],
    look0: [-0.78, 1.22, -0.15], look1: [-0.78, 0.60, -0.15],
    fov0: 42, fov1: 40,
    cast: {
      zhangHeng: {x: 1.55, z: -1.35, activity: 'watch-eyes'},
    },
  },
  {
    id: 12, f0: 792, f1: 873, place: 'jarHall', scale: 'MS', ball: 'resting',
    name: 'Reaction faces in depth, guard clear left, ending Zhang certain',
    move: 'reaction whip-arc push-in',
    cam0: [-0.45, 1.90, 5.77], cam1: [0.39, 1.61, 5.44],
    look0: [0.02, 1.60, -0.85], look1: [0.08, 1.57, -0.79],
    fov0: 56, fov1: 53.5,
    cast: {
      guard: {x: -1.42, z: -1.45, activity: 'head-snap-round'},
      scribeWoman: {x: 1.38, z: -1.25, activity: 'brush-halt-shock'},
      zhangHeng: {x: 0.05, z: 0.35, activity: 'certain-eyes-to-west-dragon'},
    },
  },
  // ---- 13-14: market square, next morning calm -> laughter. 13 low push-in
  // with the cast compacted forward; 14 CU with witnesses restaged close and
  // the orbit swing halved so neither witness exits frame.
  {
    id: 13, f0: 873, f1: 948, place: 'market', scale: 'WS-MS', ball: 'none',
    name: 'Market morning: stalls, still banners, steady tea stream, no shaking',
    move: 'low push-in orbit market square',
    cam0: [0.06, 0.98, 4.38], cam1: [-0.34, 0.76, 3.94],
    look0: [0.00, 3.12, -1.75], look1: [-0.04, 2.92, -1.70],
    fov0: 68.5, fov1: 67.5,
    cast: {
      teaSeller: {x: -1.62, z: -2.50, activity: 'tea-pour-steady'},
      marketWoman: {x: 1.52, z: -2.20, activity: 'carry-silk-bolt'},
      zhangHeng: {x: -0.60, z: -0.82, activity: 'cross-with-scroll'},
      scribeWoman: {x: 0.48, z: -0.78, activity: 'cross-write-scroll'},
      courtOfficial: {x: -0.02, z: -2.70, activity: 'watch-sceptical'},
    },
  },
  {
    id: 14, f0: 948, f1: 1032, place: 'market', scale: 'CU', ball: 'none',
    name: 'Official laughs + points, market witnesses close behind',
    move: 'low orbit CU laughing official',
    cam0: [1.45, 0.88, 2.9], cam1: [-0.95, 1.55, 2.3],
    look0: [0.08, 1.51, -0.65], look1: [0.08, 1.53, -0.65],
    fov0: 44, fov1: 40,
    cast: {
      courtOfficial: {x: 0.12, z: -0.6, activity: 'laugh-point-fan'},
      marketWoman: {x: -0.60, z: -1.55, activity: 'grin-laugh'},
      teaSeller: {x: 0.85, z: -1.55, activity: 'chuckle-pour'},
    },
  },
  // ---- 15: jar hall afternoon, empty jaw above fallen ball (doubt).
  // Zhang on the east flank; look lowered so the sign exits top of frame.
  {
    id: 15, f0: 1032, f1: 1131, place: 'jarHall', scale: 'ECU', ball: 'resting',
    name: 'Afternoon ECU: empty west jaw above, ball in toad below, one column',
    move: 'slow push orbit insert empty jaw',
    cam0: [1.00, 2.75, 4.85], cam1: [-2.05, 1.95, 3.90],
    look0: [0.25, 0.93, -0.26], look1: [-0.12, 0.88, -0.25],
    fov0: 49.5, fov1: 48,
    cast: {
      zhangHeng: {x: 1.42, z: -0.55, activity: 'study-empty-jaw-hover'},
    },
  },
  // ---- 16-18: west gate road, dawn messenger arrival montage.
  // 16 WS (not EWS): camera follows the horse track, whole WEST GATE board
  // in frame; 17 horse-fit MS at fov 50; 18 tight handover WS-MS.
  {
    id: 16, f0: 1131, f1: 1206, place: 'westGate', scale: 'EWS-WS', ball: 'none',
    name: 'Dawn road: WEST GATE sign whole in frame, messenger gallops to gate',
    move: 'ground-level low crane up reveal',
    cam0: [-2.35, 0.55, 7.6], cam1: [-0.35, 1.45, 6.2],
    look0: [-0.55, 3.45, -2.3], look1: [-0.15, 2.80, -1.85],
    fov0: 61, fov1: 59,
    cast: {
      messenger: {x: -0.09, z: -1.50, activity: 'gallop-horseback'},
      farmerWitness: {x: 1.25, z: -1.90, activity: 'step-off-road-shield-eyes'},
    },
  },
  {
    id: 17, f0: 1206, f1: 1287, place: 'westGate', scale: 'MS', ball: 'none',
    name: 'Under the arch: riding beside messenger, red report tube bouncing',
    move: 'tracking orbit to front three-quarter',
    cam0: [-0.54, 1.78, 5.03], cam1: [1.29, 1.63, 4.71],
    look0: [0.11, 1.79, -0.75], look1: [0.09, 1.61, -1.04],
    fov0: 50, fov1: 50,
    cast: {
      messenger: {x: -0.45, z: -1.78, activity: 'gallop-exhausted-report-tube'},
    },
  },
  {
    id: 18, f0: 1287, f1: 1365, place: 'westGate', scale: 'WS-MS', ball: 'none',
    name: 'Gate square: messenger kneels, tube changes hands, direction line drawn',
    move: 'crane down push through crowd arc',
    cam0: [1.70, 2.30, 4.70], cam1: [0.00, 1.48, 3.78],
    look0: [0.17, 1.49, -0.95], look1: [0.17, 1.39, -0.90],
    fov0: 62, fov1: 58,
    cast: {
      messenger: {x: -0.55, z: -1.45, activity: 'kneel-present-tube'},
      zhangHeng: {x: 0.44, z: -1.34, activity: 'receive-tube'},
      scribeWoman: {x: 1.52, z: -2.46, activity: 'unroll-scroll-draw-line'},
    },
  },
  // ---- 19: jar hall, light line arrives at the toad (match cut from map line).
  // Look lowered to y0.80 so toad/plaque sit above the caption ink.
  {
    id: 19, f0: 1365, f1: 1428, place: 'jarHall', scale: 'ECU', ball: 'resting',
    name: 'Floor light line ECU: line travels to toad + ball centre, no steps',
    move: 'floor-level low dolly insert',
    cam0: [-4.15, 0.90, 2.40], cam1: [-3.77, 1.09, 1.98],
    look0: [-0.32, 0.80, -0.16], look1: [-0.23, 0.80, -0.14],
    fov0: 46, fov1: 44,
    cast: {
      zhangHeng: {x: 1.20, z: -0.15, activity: 'hand-rests-near-jar'},
    },
  },
  // ---- 20: palace revisited, flatter light, reversed power. Official CU
  // centre, Zhang beside him; both foreground, nobody behind the jar.
  {
    id: 20, f0: 1428, f1: 1491, place: 'palace', scale: 'CU', ball: 'none',
    name: 'Palace later: official fan lowers + head bows, Zhang watches beside',
    move: 'over-shoulder (OTS) push CU bow',
    cam0: [-2.30, 0.35, 3.95], cam1: [0.65, 1.00, 4.27],
    look0: [-0.15, 1.05, -0.58], look1: [-0.20, 1.27, -0.55],
    fov0: 50, fov1: 47,
    cast: {
      courtOfficial: {x: 0.15, z: 0.70, activity: 'bow-fan-lower'},
      zhangHeng: {x: -0.65, z: 0.60, activity: 'quiet-watch'},
    },
  },
  // ---- 21-24: terrace night finale — hero sequence, never tiny.
  // 21 tight WS-MS group around jar, guard clear left, scribe inside right.
  {
    id: 21, f0: 1491, f1: 1560, place: 'terrace', scale: 'WS-MS', ball: 'resting',
    name: 'Terrace night: jar + group large, armillary + stars behind',
    move: 'slow crane down orbit wide',
    cam0: [0.18, 2.15, 6.25], cam1: [-0.18, 1.90, 5.85],
    look0: [-0.02, 1.60, -0.80], look1: [-0.02, 1.54, -0.75],
    fov0: 58, fov1: 54,
    cast: {
      zhangHeng: {x: 1.05, z: 0.10, activity: 'stand-by-jar-stargaze'},
      scribeWoman: {x: 0.20, z: -0.45, activity: 'stand-record-closed'},
      guard: {x: -1.25, z: -0.45, activity: 'terrace-door-watch'},
    },
  },
  // 22 CU: Zhang face + hand on jar, jar shoulder/dragons soft at left.
  {
    id: 22, f0: 1560, f1: 1617, place: 'terrace', scale: 'CU', ball: 'resting',
    name: 'Zhang Heng face CU + hand on jar, jar shoulder/dragons left soft',
    move: 'slow orbit CU hand on jar',
    cam0: [-1.75, 1.55, 3.05], cam1: [-1.30, 1.32, 2.60],
    look0: [0.58, 1.36, -0.32], look1: [0.64, 1.40, -0.32],
    fov0: 45, fov1: 43,
    cast: {
      zhangHeng: {x: 0.98, z: -0.25, activity: 'hand-on-jar-calm'},
    },
  },
  // 23 hero ECU trio: west jaw + ball in toad left, jar centre, face right.
  {
    id: 23, f0: 1617, f1: 1686, place: 'terrace', scale: 'ECU', ball: 'resting',
    name: 'Hero ECU: west jaw + ball in toad left, jar centre, Zhang face right',
    move: 'slow push insert hero trio',
    cam0: [-3.85, 1.10, 2.45], cam1: [-3.55, 0.80, 1.75],
    look0: [0.30, 1.16, -0.42], look1: [0.40, 1.22, -0.45],
    fov0: 44, fov1: 42,
    cast: {zhangHeng: {x: 0.98, z: -0.25, activity: 'hand-on-jar-calm'}},
  },
  // 24 MS hero hold: ECU trio held, crane pull-back only in the last second
  // (hold pose in camera.ts must match agent03: cam [-2.95,0.62,2.30],
  // look [0.42,1.24,-0.45], fov 43 at f1740).
  {
    id: 24, f0: 1686, f1: 1770, place: 'terrace', scale: 'MS', ball: 'resting',
    name: 'Hero ECU hold jar+ball+face, crane pull-back last second only',
    move: 'crane pull-back and up CU finale',
    cam0: [-2.70, 0.50, 2.60], cam1: [-3.15, 1.45, 3.60],
    look0: [0.36, 1.20, -0.42], look1: [0.44, 1.32, -0.50],
    fov0: 44, fov1: 46,
    cast: {
      zhangHeng: {x: 0.98, z: -0.25, activity: 'stand-by-jar'},
    },
  },
];

/** Frame -> shot + progress inside the shot. Hard cuts: t01 resets at each
 *  boundary. Frames clamp to [0, 1770]; frame 1770 reports shot 24, t01 = 1. */
export function shotAt(frame: number): {shot: ShotDef; t01: number} {
  const f = Math.max(0, Math.min(1770, frame));
  for (const shot of SHOTS24) {
    if (f < shot.f1 || shot.id === 24) {
      return {shot, t01: Math.max(0, Math.min(1, (f - shot.f0) / (shot.f1 - shot.f0)))};
    }
  }
  const shot = SHOTS24[SHOTS24.length - 1];
  return {shot, t01: 1};
}
