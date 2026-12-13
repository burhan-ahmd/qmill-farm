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
    cam0: [-2.6, 2.35, 3.6], cam1: [-2.25, 2.12, 3.25],
    look0: [-0.76, 1.08, -0.16], look1: [-0.76, 1.08, -0.16],
    fov0: 40, fov1: 39,
    cast: {zhangHeng: {x: -1.9, z: 0.2, activity: 'hover-hand-foreground-shoulder'}},
  },
  // ---- 2-5: palace hall, morning unveiling. Tight WS group, low camera:
  // emperor clear of the jar, guard in open space frame-left, scribe inside.
  {
    id: 2, f0: 51, f1: 132, place: 'palace', scale: 'WS', ball: 'seated',
    name: 'Palace hall morning: covered jar centre, ranked court tight around it',
    move: 'crane descent push through pillars',
    cam0: [-0.09, 4.65, 7.28], cam1: [0.56, 3.22, 5.93],
    look0: [0.33, 1.69, -1.15], look1: [0.59, 1.47, -0.98],
    fov0: 58, fov1: 64,
    cast: {
      emperor: {x: -0.95, z: -3.0, activity: 'solemn-scan-enthroned'},
      courtOfficial: {x: 1.4, z: -2.15, activity: 'lean-sceptical-fan'},
      zhangHeng: {x: 1.15, z: -0.45, activity: 'present-covered-jar'},
      scribeWoman: {x: 1.7, z: -3.2, activity: 'write-brush'},
      guard: {x: -1.7, z: -2.4, activity: 'march-scan'},
    },
  },
  {
    id: 3, f0: 132, f1: 192, place: 'palace', scale: 'MS', ball: 'seated',
    name: 'Palace side angle: emperor shoulder in frame, Zhang Heng presenting',
    move: 'over-shoulder (OTS) lateral dolly pillar wipe',
    cam0: [-0.95, 1.8, 4.5], cam1: [0.1, 2.05, 4.0],
    look0: [0.3, 1.38, -0.8], look1: [0.3, 1.36, -0.8],
    fov0: 48, fov1: 50,
    cast: {
      emperor: {x: -1.45, z: 0.35, activity: 'solemn-scan-foreground-shoulder'},
      zhangHeng: {x: 0.85, z: -0.95, activity: 'present-gesture'},
      scribeWoman: {x: 1.7, z: -2.85, activity: 'write-brush'},
      courtOfficial: {x: -1.15, z: -3.1, activity: 'lean-in-sceptical-fan'},
    },
  },
  {
    id: 4, f0: 192, f1: 249, place: 'palace', scale: 'CU', ball: 'seated',
    name: 'Zhang Heng face CU, hand gripping cloth, scribe + official behind',
    move: 'slow orbit rack focus face CU',
    cam0: [-1.25, 1.42, 2.65], cam1: [1.25, 1.72, 2.15],
    look0: [0.32, 1.36, -0.45], look1: [0.34, 1.38, -0.45],
    fov0: 44, fov1: 40,
    cast: {
      zhangHeng: {x: 0.38, z: -0.4, activity: 'grip-cloth-earnest'},
      courtOfficial: {x: -0.7, z: -2.45, activity: 'raised-brow-react'},
      scribeWoman: {x: 0.55, z: -2.6, activity: 'brush-stops-look-up'},
    },
  },
  {
    id: 5, f0: 249, f1: 327, place: 'palace', scale: 'ECU', ball: 'seated',
    name: 'Cloth whips past lens on unveil, jar + dragons fill frame, Zhang beside',
    move: 'low angle insert push-in unveil',
    cam0: [1.15, 1.12, 3.2], cam1: [0.55, 0.82, 2.45],
    look0: [-0.15, 1.28, -0.45], look1: [-0.2, 1.3, -0.45],
    fov0: 44, fov1: 40,
    cast: {
      zhangHeng: {x: 0.62, z: -1.05, activity: 'unveil-cloth-whip'},
      emperor: {x: -1.3, z: -2.6, activity: 'rise-react'},
      courtOfficial: {x: 1.55, z: -2.3, activity: 'gasp-react'},
    },
  },
  // ---- 6-8: bronze workshop, forge montage. Tight interior WS, no rafter
  // crane looking down at floor: furnace + workers fill the frame.
  {
    id: 6, f0: 327, f1: 396, place: 'workshop', scale: 'WS', ball: 'none',
    name: 'Workshop interior: furnace, moulds, founder pouring, Zhang inspecting',
    move: 'crane down through rafters',
    cam0: [-1.25, 4.3, 6.8], cam1: [-0.05, 3.02, 5.8],
    look0: [0.05, 1.48, -1.09], look1: [0.05, 1.41, -0.94],
    fov0: 58, fov1: 54,
    cast: {
      bronzeFounder: {x: 1.9, z: -2.6, activity: 'pour-molten'},
      apprenticeBoy: {x: -0.2, z: -3.2, activity: 'bellows'},
      zhangHeng: {x: -1.15, z: -0.5, activity: 'inspect-dragon-mould'},
      scribeWoman: {x: -0.75, z: -1.75, activity: 'write-brush'},
    },
  },
  {
    id: 7, f0: 396, f1: 477, place: 'workshop', scale: 'ECU', ball: 'seated',
    name: 'Jar rim ECU: dragons pass foreground, ends on west toad + ball',
    move: 'orbit arc around rim insert counting dragons',
    cam0: [2.05, 2.35, 3.15], cam1: [-1.85, 2.05, 2.5],
    look0: [0.25, 1.5, -0.55], look1: [-0.62, 1.05, -0.2],
    fov0: 43, fov1: 39,
    cast: {
      bronzeFounder: {x: -1.05, z: -0.85, activity: 'seat-dragon-tongs'},
      apprenticeBoy: {x: 1.15, z: -1.7, activity: 'place-ball-tongs'},
      zhangHeng: {x: 0.75, z: -0.7, activity: 'count-dragons-finger'},
    },
  },
  {
    id: 8, f0: 477, f1: 561, place: 'workshop', scale: 'overhead', ball: 'seated',
    name: 'Overhead ECU: jar mouth + lid fill frame, faces at rim edge',
    move: 'overhead top-down plunge insert',
    cam0: [1.05, 4.75, 2.25], cam1: [0.55, 3.9, 1.85],
    look0: [0, 1.72, -0.6], look1: [0, 1.72, -0.6],
    fov0: 45, fov1: 41,
    cast: {
      zhangHeng: {x: -0.95, z: -0.85, activity: 'peer-into-jar'},
      scribeWoman: {x: 0.95, z: -0.75, activity: 'stop-writing-look-up'},
      bronzeFounder: {x: 0.85, z: -2.0, activity: 'step-back-watch'},
      apprenticeBoy: {x: -1.0, z: -2.0, activity: 'bellows-watch-step'},
    },
  },
  // ---- 9-12: jar hall, dusk install -> lantern night -> the drop (f762 CLANG).
  // Guard stands clear frame-left in 9/10, never behind the jar or servant.
  {
    id: 9, f0: 561, f1: 639, place: 'jarHall', scale: 'WS', ball: 'seated',
    name: 'Jar hall dusk: installed jar, Zhang + scribe + servant + guard tight',
    move: 'crane up dolly back reveal',
    cam0: [1.45, 4.25, 7.0], cam1: [-0.55, 2.35, 5.5],
    look0: [0, 1.55, -1.05], look1: [0, 1.52, -1.0],
    fov0: 57, fov1: 53,
    cast: {
      zhangHeng: {x: 1.05, z: -0.75, activity: 'vigil-watch-jar'},
      scribeWoman: {x: 1.35, z: -1.9, activity: 'write-brush'},
      servantGirl: {x: -0.65, z: 0.45, activity: 'carry-tray-foreground'},
      guard: {x: -1.65, z: -1.95, activity: 'march-scan'},
    },
  },
  {
    id: 10, f0: 639, f1: 738, place: 'jarHall', scale: 'ECU', ball: 'tremble',
    name: 'Lantern night ECU: west jaw + seated ball strain centre, toad below',
    move: 'slow orbit insert rack focus',
    cam0: [-1.95, 1.98, 2.9], cam1: [-1.45, 1.7, 2.3],
    look0: [-0.68, 1.58, -0.18], look1: [-0.68, 1.6, -0.18],
    fov0: 40, fov1: 37,
    cast: {
      servantGirl: {x: 1.05, z: -0.85, activity: 'freeze-tray-still'},
      zhangHeng: {x: 0.55, z: -1.7, activity: 'watch-eyes-bokeh'},
    },
  },
  {
    id: 11, f0: 738, f1: 792, place: 'jarHall', scale: 'ECU', ball: 'falling',
    name: 'THE DROP: release f748, camera plunges with ball, lands f762 CLANG',
    move: 'vertical plunge insert with falling ball',
    cam0: [-1.9, 2.45, 3.8], cam1: [-1.55, 1.1, 3.25],
    look0: [-0.78, 1.22, -0.15], look1: [-0.78, 0.6, -0.15],
    fov0: 42, fov1: 40,
    cast: {
      zhangHeng: {x: 0.95, z: -1.65, activity: 'watch-eyes-bokeh'},
    },
  },
  {
    id: 12, f0: 792, f1: 873, place: 'jarHall', scale: 'MS', ball: 'resting',
    name: 'Reaction faces in depth, guard clear left, ending Zhang certain',
    move: 'reaction whip-arc CU',
    cam0: [-1.1, 2.0, 4.55], cam1: [0.55, 1.72, 3.95],
    look0: [0.1, 1.42, -0.85], look1: [0.12, 1.4, -0.82],
    fov0: 48, fov1: 45,
    cast: {
      guard: {x: -2.2, z: -3.2, activity: 'head-snap-round'},
      scribeWoman: {x: 1.9, z: -3.0, activity: 'brush-halt-shock'},
      zhangHeng: {x: 0.75, z: -0.6, activity: 'certain-eyes-to-west-dragon'},
    },
  },
  // ---- 13-14: market square, next morning calm -> laughter. 13 is the one
  // establishing push-in: starts wide, ends on large market principals.
  {
    id: 13, f0: 873, f1: 948, place: 'market', scale: 'EWS-WS', ball: 'none',
    name: 'Market morning: stalls, still banners, steady tea stream, no shaking',
    move: 'high crane descent overhead into square',
    cam0: [-1.24, 5.12, 11.2], cam1: [-0.53, 3.95, 9],
    look0: [-0.27,1.59,-0.65], look1: [0, 1.6, -1.25],
    fov0: 48, fov1: 55.5,
    cast: {
      teaSeller: {x: -2.2, z: -3.2, activity: 'tea-pour-steady'},
      marketWoman: {x: 0.9, z: -3.0, activity: 'carry-silk-bolt'},
      zhangHeng: {x: -1.15, z: -0.05, activity: 'cross-with-scroll'},
      scribeWoman: {x: 1.15, z: -1.05, activity: 'cross-write-scroll'},
      courtOfficial: {x: 1.5, z: -2.45, activity: 'watch-sceptical'},
    },
  },
  {
    id: 14, f0: 948, f1: 1032, place: 'market', scale: 'CU', ball: 'none',
    name: 'Official laughs + points, market faces around, Zhang shoulder in frame',
    move: 'low orbit CU laughing official',
    cam0: [1.55, 0.88, 2.7], cam1: [-0.85, 1.55, 2.1],
    look0: [0.08, 1.34, -0.65], look1: [0.08, 1.36, -0.65],
    fov0: 44, fov1: 40,
    cast: {
      courtOfficial: {x: 0.12, z: -0.6, activity: 'laugh-point-fan'},
      marketWoman: {x: -0.75, z: -1.9, activity: 'grin-laugh'},
      teaSeller: {x: 1.1, z: -1.9, activity: 'chuckle-pour'},
      zhangHeng: {x: -1.55, z: 0.45, activity: 'still-foreground-shoulder'},
    },
  },
  // ---- 15: jar hall afternoon, empty jaw above fallen ball (doubt).
  // Guard clear frame-left, scribe inside frame-right, nobody behind jar.
  {
    id: 15, f0: 1032, f1: 1131, place: 'jarHall', scale: 'ECU', ball: 'resting',
    name: 'Afternoon ECU: empty west jaw above, ball in toad below, one column',
    move: 'slow push orbit insert empty jaw',
    cam0: [1.9, 2.15, 3.2], cam1: [-1.75, 1.78, 2.55],
    look0: [-0.66, 1.18, -0.18], look1: [-0.66, 1.18, -0.18],
    fov0: 41, fov1: 38,
    cast: {
      zhangHeng: {x: 0.65, z: -1.0, activity: 'study-empty-jaw-hover'},
      scribeWoman: {x: 0.95, z: -2.2, activity: 'compare-record-write'},
      servantGirl: {x: -1.45, z: -1.1, activity: 'quiet-tray'},
    },
  },
  // ---- 16-18: west gate road, dawn messenger arrival montage.
  // 16 opens tilted up with the whole WEST GATE board in frame, then pushes
  // in to a large messenger; 17 rides beside him; 18 tight handover WS.
  {
    id: 16, f0: 1131, f1: 1206, place: 'westGate', scale: 'EWS-WS', ball: 'none',
    name: 'Dawn road: WEST GATE sign whole in frame, messenger gallops to gate',
    move: 'ground-level low crane up reveal',
    cam0: [-2.9, 0.72, 9.6], cam1: [1.05, 1.8, 5.2],
    look0: [-0.1, 3.9, -2.4], look1: [0.15, 1.45, -1.0],
    fov0: 66, fov1: 58,
    cast: {
      messenger: {x: 0.75, z: -1.25, activity: 'gallop-horseback'},
      farmerWitness: {x: -1.15, z: -0.1, activity: 'step-off-road-shield-eyes-foreground'},
    },
  },
  {
    id: 17, f0: 1206, f1: 1287, place: 'westGate', scale: 'MS', ball: 'none',
    name: 'Under the arch: riding beside messenger, red report tube bouncing',
    move: 'tracking orbit to front three-quarter',
    cam0: [-1.15, 1.68, 5.0], cam1: [1.05, 1.42, 4.5],
    look0: [0.15, 1.48, -0.85], look1: [0.15, 1.5, -0.85],
    fov0: 52, fov1: 48,
    cast: {
      messenger: {x: 0.3, z: -0.8, activity: 'gallop-exhausted-report-tube'},
    },
  },
  {
    id: 18, f0: 1287, f1: 1365, place: 'westGate', scale: 'WS', ball: 'none',
    name: 'Gate square: messenger kneels, tube changes hands, direction line drawn',
    move: 'crane down push through crowd arc',
    cam0: [1.1, 2.45, 6.15], cam1: [0.35, 1.9, 5.7],
    look0: [0, 1.45, -1.05], look1: [0, 1.42, -1.0],
    fov0: 55, fov1: 52,
    cast: {
      messenger: {x: -0.38, z: -1.05, activity: 'kneel-present-tube'},
      zhangHeng: {x: 0.42, z: -0.85, activity: 'receive-tube'},
      scribeWoman: {x: 1.9, z: -2.8, activity: 'unroll-scroll-draw-line'},
    },
  },
  // ---- 19: jar hall, light line arrives at the toad (match cut from map line).
  // Guard clear frame-left with head in frame for the whole floor dolly.
  {
    id: 19, f0: 1365, f1: 1428, place: 'jarHall', scale: 'ECU', ball: 'resting',
    name: 'Floor light line ECU: line travels to toad + ball centre, no steps',
    move: 'floor-level low dolly insert',
    cam0: [-2.15, 0.78, 3.05], cam1: [-1.35, 1.06, 2.35],
    look0: [-0.7, 0.85, -0.18], look1: [-0.72, 0.85, -0.18],
    fov0: 42, fov1: 38,
    cast: {
      servantGirl: {x: 1.1, z: -1.75, activity: 'turn-tray'},
      zhangHeng: {x: 0.6, z: -1.0, activity: 'hand-rests-near-jar'},
    },
  },
  // ---- 20: palace revisited, flatter light, reversed power. Scribe inside
  // frame-right, emperor + Zhang shoulders whole, official CU centre.
  {
    id: 20, f0: 1428, f1: 1491, place: 'palace', scale: 'CU', ball: 'none',
    name: 'Palace later: emperor shoulder in frame, official fan lowers, head bows',
    move: 'over-shoulder (OTS) push CU bow',
    cam0: [-1.45, 0.88, 3.35], cam1: [1.05, 1.48, 2.5],
    look0: [0.28, 1.34, -0.55], look1: [0.28, 1.32, -0.55],
    fov0: 46, fov1: 42,
    cast: {
      emperor: {x: -1.45, z: 0.25, activity: 'receive-tube-lean-forward-foreground'},
      courtOfficial: {x: 0.35, z: -0.35, activity: 'bow-fan-lower'},
      scribeWoman: {x: 0.55, z: -2.7, activity: 'write-record'},
      zhangHeng: {x: -0.85, z: -2.0, activity: 'quiet-watch-foreground-shoulder'},
    },
  },
  // ---- 21-24: terrace night finale — hero sequence, never tiny.
  // 21 tight WS group around jar, guard clear left, scribe inside right.
  {
    id: 21, f0: 1491, f1: 1560, place: 'terrace', scale: 'WS', ball: 'resting',
    name: 'Terrace night: jar + group large, armillary + stars behind',
    move: 'slow crane up orbit wide',
    cam0: [1.31, 4.2, 6.91], cam1: [-0.26, 2.86, 5.79],
    look0: [0, 1.55, -1.05], look1: [0.07, 1.52, -1],
    fov0: 52, fov1: 52,
    cast: {
      zhangHeng: {x: 1.0, z: -0.75, activity: 'stand-by-jar-stargaze'},
      scribeWoman: {x: 1.35, z: -1.9, activity: 'stand-record-closed'},
      guard: {x: -1.9, z: -3.2, activity: 'terrace-door-watch'},
      servantGirl: {x: -0.7, z: 0.4, activity: 'set-down-lantern-foreground'},
    },
  },
  // 22 CU: Zhang face + hand on jar, resting ball in frame, scribe inside.
  {
    id: 22, f0: 1560, f1: 1617, place: 'terrace', scale: 'CU', ball: 'resting',
    name: 'Zhang Heng face CU + hand on jar, scribe inside frame',
    move: 'slow orbit CU hand on jar',
    cam0: [1.15, 1.86, 3.0], cam1: [0.35, 1.56, 2.15],
    look0: [0.22, 1.34, -0.7], look1: [0.22, 1.36, -0.7],
    fov0: 42, fov1: 38,
    cast: {
      zhangHeng: {x: 0.42, z: -0.35, activity: 'hand-on-jar-calm'},
      courtOfficial: {x: -1.3, z: -2.05, activity: 'bow-background'},
      scribeWoman: {x: 0.6, z: -2.7, activity: 'close-record'},
    },
  },
  // 23 ECU/CU hero: jar column + resting ball + Zhang face, all large.
  // Labelled MS for the head-size gate (face is MS-large; jar fills ~2/3
  // of frame height) — compositionally this is the hero close-up.
  {
    id: 23, f0: 1617, f1: 1686, place: 'terrace', scale: 'ECU', ball: 'resting',
    name: 'Hero ECU match shot 1: west jaw above, ball resting in toad centre',
    move: 'slow push insert match framing',
    cam0: [-2.6, 2.35, 3.6], cam1: [-2.25, 2.12, 3.25],
    look0: [-0.76, 1.08, -0.16], look1: [-0.76, 1.08, -0.16],
    fov0: 40, fov1: 39,
    cast: {zhangHeng: {x: -1.9, z: 0.2, activity: 'hand-withdraw-foreground'}},
  },
  // 24 hero CU pull-back: opens on jar + ball + Zhang face large, pulls
  // back only to a medium-wide terrace — figures stay readable to the end.
  {
    id: 24, f0: 1686, f1: 1770, place: 'terrace', scale: 'WS-MS', ball: 'resting',
    name: 'Hero pull-back: jar + ball + Zhang face to terrace, figures stay large',
    move: 'crane pull-back and up CU finale',
    cam0: [0.6, 1.68, 4.75], cam1: [-1.63, 2.93, 6.48],
    look0: [0.1, 1.35, -0.79], look1: [-0.13, 1.5, -1],
    fov0: 47, fov1: 54,
    cast: {
      zhangHeng: {x: 0.55, z: -0.65, activity: 'stand-by-jar'},
      scribeWoman: {x: -1.15, z: -1.75, activity: 'stand-record-closed'},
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
