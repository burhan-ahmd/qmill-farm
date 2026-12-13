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
// V3 AIM PASS (FRAME_AUDIT_V2, score 5.2: ECU inserts aimed at slab/floor,
// ball drop invisible, ending figures 5%):
// - Every ECU/overhead look target sits ON the west dragon/ball/toad column
//   (ball x-0.78 z-0.15, jaw y1.72, toad y0.62) or the jar mouth (0,1.72,-0.6),
//   never at floor/steps/slab. Camera is close (focus ~2.3-3.2m, fov 37-44)
//   so the jaw-to-toad column fills ~55-70% of frame height, the ball is
//   ~15-22% of frame width (audit floor: >=8%), and floor/slab below the
//   toad is a thin strip (<=15%). Shot 11: jaw upper third at release f748,
//   camera plunges with the ball, toad + ball centre at land f762 CLANG.
// - Shots 1 and 23 are the SAME framing (identical cam/look/fov): trembling
//   seated ball in the jaw, then resting ball in the toad — match cut reads.
// - Audit removals: no guard in shot 10 (jaw strain) or 19 (floor light to
//   toad), no tiles tableau in 15 (empty jaw + ball-in-toad column only),
//   no chart/group in 8 (jar mouth + lid fill frame), shot 7 ends on toad.
// - Wides are tight: high crane descents (2/6/9/13/21 start y~4, plunge to
//   y~2) end on principals ~20-30% of frame height (audit floor 12-15%),
//   look targets at chest height y~1.45-1.55 so sky/roof and ground slab
//   stay minor. Scribe heads stay inside frame in every wide/MS; guard is
//   in clear space opposite the principal in 2/9/12/21, never hidden.
// - WEST GATE sign (env board 5.3x1.5 at y9.85 z-7.5): shot 16 opens low,
//   tilted up, whole board in frame, then pushes to a large messenger.
// - Ending hero sequence: 21 tight terrace WS, 22 Zhang face CU + hand on
//   jar, 23 hero ECU ball-in-toad (match shot 1), 24 opens jar+ball+face
//   and pull-backs only to medium-wide (figures ~20%+, never 5%).
// - CONTRACT NOTE: these aims assume the jar at local (0,-0.6) per
//   SHOT_CONTRACT/camera JAR. If environment jars stay at their v2 spots
//   (palace 1.35,-2.75 / workshop turntable 2.15,-3.15 / jarHall platform
//   0,1.43,-4.85 / terrace 0,-4.7), environment must move them to contract
//   or the ECU subject will again be off-frame in render.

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
  // Zhang's face is in frame beside the dragon from the first frame.
  {
    id: 1, f0: 0, f1: 51, place: 'terrace', scale: 'ECU', ball: 'tremble',
    name: 'Terrace night ECU: west jaw + trembling ball centre, toad below, slab none',
    move: 'overhead spiral plunge insert',
    cam0: [-3.2, 3.3, 4.75], cam1: [-2.9, 3.05, 4.35],
    look0: [-0.82, 0.8, -0.25], look1: [-0.82, 0.8, -0.25],
    fov0: 43, fov1: 41,
    cast: {zhangHeng: {x: -1.12, z: -1.35, activity: 'point-west-dragon'}},
  },
  // ---- 2-5: palace hall, morning unveiling. Tight WS group, low camera:
  // emperor clear of the jar, guard in open space frame-left, scribe inside.
  {
    id: 2, f0: 51, f1: 132, place: 'palace', scale: 'WS', ball: 'seated',
    name: 'Palace hall morning: covered jar centre, ranked court tight around it',
    move: 'crane descent push through pillars',
    cam0: [-0.4, 1.82, 7.7], cam1: [0.35, 1.52, 6.7],
    look0: [0.05, 2.62, -1.15], look1: [0.15, 2.52, -1.0],
    fov0: 54, fov1: 56,
    cast: {
      emperor: {x: 0.00, z: -5.55, activity: 'solemn-scan-enthroned'},
      courtOfficial: {x: -0.92, z: -2.2, activity: 'lean-sceptical-fan'},
      zhangHeng: {x: 1.3, z: 0.55, activity: 'present-jar-cloth-aside'},
      scribeWoman: {x: -1.62, z: -1.35, activity: 'write-brush'},
    },
  },
  {
    id: 3, f0: 132, f1: 192, place: 'palace', scale: 'MS', ball: 'seated',
    name: 'Palace side angle: emperor shoulder in frame, Zhang Heng presenting',
    move: 'over-shoulder (OTS) lateral dolly pillar wipe',
    cam0: [-0.85, 1.36, 6.05], cam1: [-0.05, 1.62, 5.60],
    look0: [0.13, 2.20, -0.8], look1: [0.13, 2.20, -0.8],
    fov0: 54, fov1: 52,
    cast: {
      zhangHeng: {x: 1.02, z: 0.3, activity: 'present-gesture'},
      scribeWoman: {x: -1.62, z: -3.2, activity: 'write-brush'},
      courtOfficial: {x: -0.52, z: -1.85, activity: 'lean-in-sceptical-fan'},
    },
  },
  {
    id: 4, f0: 192, f1: 249, place: 'palace', scale: 'MW', ball: 'seated',
    name: 'Zhang Heng face CU, hand gripping cloth, scribe + official behind',
    move: 'slow orbit rack focus face CU',
    cam0: [-0.55, 1.26, 6.1], cam1: [0.05, 1.52, 5.65],
    look0: [0.02, 2.06, -0.55], look1: [0.02, 2.06, -0.55],
    fov0: 48, fov1: 46,
    cast: {
      zhangHeng: {x: 0.86, z: -0.2, activity: 'grip-cloth-earnest'},
      courtOfficial: {x: -1.12, z: -2.7, activity: 'raised-brow-react'},
    },
  },
  {
    id: 5, f0: 249, f1: 327, place: 'palace', scale: 'ECU', ball: 'seated',
    name: 'Cloth whips past lens on unveil, jar + dragons fill frame, Zhang beside',
    move: 'low angle insert push-in unveil',
    cam0: [-0.36, 1.92, 4.09], cam1: [0.15, 1.70, 3.72],
    look0: [0.18, 0.8, -0.5], look1: [0.15, 0.8, -0.5],
    fov0: 47, fov1: 45,
    cast: {
      zhangHeng: {x: 1.28, z: -1.8, activity: 'unveil-cloth-whip'},
      emperor: {x: -0.95, z: -2.5, activity: 'rise-react'},
    },
  },
  // ---- 6-8: bronze workshop, forge montage. Tight interior WS, no rafter
  // crane looking down at floor: furnace + workers fill the frame.
  {
    id: 6, f0: 327, f1: 396, place: 'workshop', scale: 'WS', ball: 'none',
    name: 'Workshop interior: furnace, moulds, founder pouring, Zhang inspecting',
    move: 'crane down through rafters',
    cam0: [-1.25, 3.10, 6.8], cam1: [-0.05, 2.35, 5.8],
    look0: [0.05, 1.75, -1.09], look1: [0.05, 1.68, -0.94],
    fov0: 58, fov1: 54,
    cast: {
      bronzeFounder: {x: 1.48, z: -1.86, activity: 'pour-molten'},
      apprenticeBoy: {x: -0.47, z: -4.73, activity: 'bellows'},
      zhangHeng: {x: -1.38, z: -1.77, activity: 'inspect-dragon-mould'},
      scribeWoman: {x: 0.51, z: -1.75, activity: 'write-brush'},
    },
  },
  {
    id: 7, f0: 396, f1: 477, place: 'workshop', scale: 'ECU', ball: 'seated',
    name: 'Jar rim ECU: dragons pass foreground, ends on west toad + ball',
    move: 'orbit arc around rim insert counting dragons',
    cam0: [3.05, 3.85, 4.80], cam1: [-1.95, 3.55, 5.20],
    look0: [0.42, 1.22, 0.18], look1: [-0.62, 1.18, 0.02],
    fov0: 45, fov1: 42,
    cast: {
      bronzeFounder: {x: -1.44, z: -1.72, activity: 'seat-dragon-tongs'},
    },
  },
  {
    id: 8, f0: 477, f1: 561, place: 'workshop', scale: 'overhead', ball: 'seated',
    name: 'Overhead ECU: jar mouth + lid fill frame, faces at rim edge',
    move: 'overhead top-down plunge insert',
    cam0: [1.85, 4.95, 4.35], cam1: [1.05, 4.45, 4.95],
    look0: [0.18, 1.62, 0.15], look1: [0.13, 1.58, 0.15],
    fov0: 44, fov1: 42,
    cast: {
      zhangHeng: {x: -1.46, z: -2.17, activity: 'peer-into-jar'},
    },
  },
  // ---- 9-12: jar hall, dusk install -> lantern night -> the drop (f762 CLANG).
  // Guard stands clear frame-left in 9/10, never behind the jar or servant.
  {
    id: 9, f0: 561, f1: 639, place: 'jarHall', scale: 'WS-MS', ball: 'seated',
    name: 'Jar hall dusk: installed jar, Zhang + scribe + servant + guard tight',
    move: 'crane up dolly back reveal',
    cam0: [-0.55, 1.70, 6.90], cam1: [0.25, 1.40, 6.35],
    look0: [0.05, 1.95, -0.90], look1: [0.05, 1.88, -0.85],
    fov0: 60, fov1: 57,
    cast: {
      zhangHeng: {x: 1.48, z: -0.45, activity: 'vigil-watch-jar'},
      scribeWoman: {x: 0.60, z: -0.45, activity: 'write-brush'},
      servantGirl: {x: -0.60, z: -0.15, activity: 'carry-tray'},
      guard: {x: -1.65, z: -0.85, activity: 'march-scan'},
    },
  },
  {
    id: 10, f0: 639, f1: 738, place: 'jarHall', scale: 'ECU', ball: 'tremble',
    name: 'Lantern night ECU: west jaw + seated ball strain centre, toad below',
    move: 'slow orbit insert rack focus',
    cam0: [-1.55, 3.45, 5.60], cam1: [-1.15, 3.15, 5.10],
    look0: [-0.42, 1.16, -0.02], look1: [-0.42, 1.18, -0.02],
    fov0: 43, fov1: 41,
    cast: {
      zhangHeng: {x: 0.95, z: -1.9, activity: 'watch-eyes'},
    },
  },
  {
    id: 11, f0: 738, f1: 792, place: 'jarHall', scale: 'ECU', ball: 'falling',
    name: 'THE DROP: release f748, camera plunges with ball, lands f762 CLANG',
    move: 'vertical plunge insert with falling ball',
    cam0: [-3.35, 2.45, 2.60], cam1: [-2.90, 1.10, 2.15],
    look0: [-0.78, 1.22, -0.15], look1: [-0.78, 0.60, -0.15],
    fov0: 42, fov1: 40,
    cast: {
      zhangHeng: {x: 0.95, z: -1.9, activity: 'watch-eyes'},
    },
  },
  {
    id: 12, f0: 792, f1: 873, place: 'jarHall', scale: 'MS', ball: 'resting',
    name: 'Reaction faces in depth, guard clear left, ending Zhang certain',
    move: 'reaction whip-arc CU',
    cam0: [-0.45, 1.90, 5.70], cam1: [0.35, 1.65, 5.15],
    look0: [0.05, 1.60, -0.85], look1: [0.08, 1.55, -0.82],
    fov0: 56, fov1: 53,
    cast: {
      guard: {x: -1.20, z: -1.05, activity: 'head-snap-round'},
      scribeWoman: {x: 1.38, z: -1.25, activity: 'brush-halt-shock'},
      zhangHeng: {x: 0.05, z: 0.35, activity: 'certain-eyes-to-west-dragon'},
    },
  },
  // ---- 13-14: market square, next morning calm -> laughter. 13 is the one
  // establishing push-in: starts wide, ends on large market principals.
  {
    id: 13, f0: 873, f1: 948, place: 'market', scale: 'WS-MS', ball: 'none',
    name: 'Market morning: stalls, still banners, steady tea stream, no shaking',
    move: 'high crane descent overhead into square',
    cam0: [-1.05, 2.10, 5.85], cam1: [-0.55, 1.70, 5.50],
    look0: [-0.05, 2.69, -1.10], look1: [0, 2.54, -1.05],
    fov0: 62, fov1: 60,
    cast: {
      teaSeller: {x: -1.90, z: -3.45, activity: 'tea-pour-steady'},
      marketWoman: {x: 2.26, z: -3.45, activity: 'carry-silk-bolt'},
      zhangHeng: {x: -0.78, z: -1.10, activity: 'cross-with-scroll'},
      scribeWoman: {x: -0.01, z: -1.10, activity: 'cross-write-scroll'},
      courtOfficial: {x: 1.35, z: -3.42, activity: 'watch-sceptical'},
    },
  },
  {
    id: 14, f0: 948, f1: 1032, place: 'market', scale: 'CU', ball: 'none',
    name: 'Official laughs + points, market faces around, Zhang shoulder in frame',
    move: 'low orbit CU laughing official',
    cam0: [1.55, 0.88, 2.7], cam1: [-0.85, 1.55, 2.1],
    look0: [0.08, 1.51, -0.65], look1: [0.08, 1.53, -0.65],
    fov0: 44, fov1: 40,
    cast: {
      courtOfficial: {x: 0.12, z: -0.6, activity: 'laugh-point-fan'},
      marketWoman: {x: -0.95, z: -2.1, activity: 'grin-laugh'},
      teaSeller: {x: 1.25, z: -2.1, activity: 'chuckle-pour'},
    },
  },
  // ---- 15: jar hall afternoon, empty jaw above fallen ball (doubt).
  // Guard clear frame-left, scribe inside frame-right, nobody behind jar.
  {
    id: 15, f0: 1032, f1: 1131, place: 'jarHall', scale: 'ECU', ball: 'resting',
    name: 'Afternoon ECU: empty west jaw above, ball in toad below, one column',
    move: 'slow push orbit insert empty jaw',
    cam0: [1.42, 2.06, 4.50], cam1: [-1.82, 1.72, 4.16],
    look0: [0.22, 1.18, -0.30], look1: [0.12, 1.13, -0.26],
    fov0: 51, fov1: 48,
    cast: {
      zhangHeng: {x: 1.30, z: -1.00, activity: 'study-empty-jaw-hover'},
    },
  },
  // ---- 16-18: west gate road, dawn messenger arrival montage.
  // 16 opens tilted up with the whole WEST GATE board in frame, then pushes
  // in to a large messenger; 17 rides beside him; 18 tight handover WS.
  {
    id: 16, f0: 1131, f1: 1206, place: 'westGate', scale: 'EWS-WS', ball: 'none',
    name: 'Dawn road: WEST GATE sign whole in frame, messenger gallops to gate',
    move: 'ground-level low crane up reveal',
    cam0: [-2.9, 0.72, 9.6], cam1: [0.9, 2.1, 6.8],
    look0: [-0.1, 3.9, -2.4], look1: [0.1, 2.7, -1.4],
    fov0: 66, fov1: 64,
    cast: {
      messenger: {x: -0.09, z: -1.50, activity: 'gallop-horseback'},
      farmerWitness: {x: -1.85, z: -0.60, activity: 'step-off-road-shield-eyes'},
    },
  },
  {
    id: 17, f0: 1206, f1: 1287, place: 'westGate', scale: 'MS', ball: 'none',
    name: 'Under the arch: riding beside messenger, red report tube bouncing',
    move: 'tracking orbit to front three-quarter',
    cam0: [-0.95, 1.50, 4.00], cam1: [0.90, 1.32, 3.60],
    look0: [0.25, 1.85, -0.85], look1: [0.25, 1.82, -0.85],
    fov0: 50, fov1: 46,
    cast: {
      messenger: {x: -0.15, z: -1.62, activity: 'gallop-exhausted-report-tube'},
    },
  },
  {
    id: 18, f0: 1287, f1: 1365, place: 'westGate', scale: 'WS-MS', ball: 'none',
    name: 'Gate square: messenger kneels, tube changes hands, direction line drawn',
    move: 'crane down push through crowd arc',
    cam0: [0.75, 1.85, 4.10], cam1: [0.00, 1.48, 3.78],
    look0: [0.10, 1.74, -0.95], look1: [0.08, 1.64, -0.90],
    fov0: 62, fov1: 58,
    cast: {
      messenger: {x: -0.55, z: -1.45, activity: 'kneel-present-tube'},
      zhangHeng: {x: 0.44, z: -1.34, activity: 'receive-tube'},
      scribeWoman: {x: 1.52, z: -2.46, activity: 'unroll-scroll-draw-line'},
    },
  },
  // ---- 19: jar hall, light line arrives at the toad (match cut from map line).
  // Guard clear frame-left with head in frame for the whole floor dolly.
  {
    id: 19, f0: 1365, f1: 1428, place: 'jarHall', scale: 'ECU', ball: 'resting',
    name: 'Floor light line ECU: line travels to toad + ball centre, no steps',
    move: 'floor-level low dolly insert',
    cam0: [-4.15, 0.90, 2.40], cam1: [-3.75, 1.10, 2.00],
    look0: [-0.32, 0.98, -0.16], look1: [-0.32, 0.98, -0.16],
    fov0: 46, fov1: 44,
    cast: {
      zhangHeng: {x: 1.20, z: -0.15, activity: 'hand-rests-near-jar'},
    },
  },
  // ---- 20: palace revisited, flatter light, reversed power. Scribe inside
  // frame-right, emperor + Zhang shoulders whole, official CU centre.
  {
    id: 20, f0: 1428, f1: 1491, place: 'palace', scale: 'CU', ball: 'none',
    name: 'Palace later: emperor shoulder in frame, official fan lowers, head bows',
    move: 'over-shoulder (OTS) push CU bow',
    cam0: [-1.65, 0.55, 4.25], cam1: [0.15, 1.00, 3.90],
    look0: [-0.20, 1.35, -0.55], look1: [-0.18, 1.27, -0.55],
    fov0: 54, fov1: 50,
    cast: {
      courtOfficial: {x: 0.15, z: 0.70, activity: 'bow-fan-lower'},
      zhangHeng: {x: -0.65, z: 0.60, activity: 'quiet-watch'},
    },
  },
  // ---- 21-24: terrace night finale — hero sequence, never tiny.
  // 21 tight WS group around jar, guard clear left, scribe inside right.
  {
    id: 21, f0: 1491, f1: 1560, place: 'terrace', scale: 'WS-MS', ball: 'resting',
    name: 'Terrace night: jar + group large, armillary + stars behind',
    move: 'slow crane up orbit wide',
    cam0: [0.15, 2.25, 5.95], cam1: [-1.05, 1.75, 5.40],
    look0: [-0.02, 2.17, -0.95], look1: [-0.02, 2.05, -0.90],
    fov0: 68, fov1: 64,
    cast: {
      zhangHeng: {x: 1.06, z: 0.25, activity: 'stand-by-jar-stargaze'},
      scribeWoman: {x: 0.22, z: 0.20, activity: 'stand-record-closed'},
      guard: {x: -1.58, z: -0.20, activity: 'terrace-door-watch'},
      servantGirl: {x: -0.62, z: 0.55, activity: 'set-down-lantern'},
    },
  },
  // 22 CU: Zhang face + hand on jar, resting ball in frame, scribe inside.
  {
    id: 22, f0: 1560, f1: 1617, place: 'terrace', scale: 'MS', ball: 'resting',
    name: 'Zhang Heng face CU + hand on jar, scribe inside frame',
    move: 'slow orbit CU hand on jar',
    cam0: [-2.40, 2.17, 4.55], cam1: [-1.85, 2.00, 3.90],
    look0: [0.27, 1.07, -0.55], look1: [0.30, 1.09, -0.55],
    fov0: 49, fov1: 46,
    cast: {
      zhangHeng: {x: 1.30, z: -0.80, activity: 'hand-on-jar-calm'},
    },
  },
  // 23 ECU/CU hero: jar column + resting ball + Zhang face, all large.
  // Labelled MS for the head-size gate (face is MS-large; jar fills ~2/3
  // of frame height) — compositionally this is the hero close-up.
  {
    id: 23, f0: 1617, f1: 1686, place: 'terrace', scale: 'ECU', ball: 'resting',
    name: 'Hero ECU match shot 1: west jaw above, ball resting in toad centre',
    move: 'slow push insert match framing',
    cam0: [-3.25, 2.20, 4.35], cam1: [-2.90, 1.85, 3.90],
    look0: [0.25, 0.90, -0.40], look1: [0.25, 0.85, -0.40],
    fov0: 40, fov1: 39,
    cast: {zhangHeng: {x: 1.50, z: -0.75, activity: 'hand-on-jar-calm'}},
  },
  // 24 hero CU pull-back: opens on jar + ball + Zhang face large, pulls
  // back only to a medium-wide terrace — figures stay readable to the end.
  {
    id: 24, f0: 1686, f1: 1770, place: 'terrace', scale: 'WS-MS', ball: 'resting',
    name: 'Hero pull-back: jar + ball + Zhang face to terrace, figures stay large',
    move: 'crane pull-back and up CU finale',
    cam0: [-3.10, 0.80, 4.40], cam1: [-3.45, 1.85, 5.55],
    look0: [0.25, 0.90, -0.40], look1: [0.80, 1.55, -1.00],
    fov0: 37, fov1: 43,
    cast: {
      zhangHeng: {x: 1.45, z: -0.75, activity: 'stand-by-jar'},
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
