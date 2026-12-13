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
// - Subject sits in the upper two-thirds: look points are set below faces /
//   props so the caption band (bottom ~15-30%) carries floor / foreground blur.
// - Cast placements are static points per shot (activity animates in place;
//   gallop/crossing activities are cycles at the anchor, not travel between
//   places). A cast member absent from `cast` is hidden that shot.
// - Ball continuity: tremble tease shot 1 (flash-forward, does not fall),
//   seated through shot 10's strain, release f748, LAND f762 (25.39s CLANG)
//   inside shot 11, resting in the toad in every jar shot after that.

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
  {
    id: 1, f0: 0, f1: 51, place: 'terrace', scale: 'ECU', ball: 'tremble',
    name: 'Terrace night: ball trembling in west dragon jaws, armillary + stars behind',
    move: 'overhead spiral plunge insert',
    cam0: [-2.7, 4.7, 3.6], cam1: [-0.2, 2.4, 1.32],
    look0: [-0.6, 1.42, -0.2], look1: [-0.78, 1.44, -0.15],
    fov0: 42, fov1: 38,
    cast: {zhangHeng: {x: -1.85, z: 1.05, activity: 'hover-hand-foreground-shoulder'}},
  },
  // ---- 2-5: palace hall, morning unveiling (match cut ball circle -> moon window).
  {
    id: 2, f0: 51, f1: 132, place: 'palace', scale: 'EWS', ball: 'seated',
    name: 'Palace hall morning: throne deep, officials ranked, covered jar centre',
    move: 'crane descent push through pillars',
    cam0: [0.704, 6.085, 9.232], cam1: [2.005, 4.79, 8.205],
    look0: [-0.272, 3.816, -1.507], look1: [-0.453, 4.021, -1.674],
    fov0: 67, fov1: 68,
    cast: {
      emperor: {x: 0.098, z: -5.152, activity: 'solemn-scan-enthroned'},
      courtOfficial: {x: -2.958, z: -3.36, activity: 'lean-sceptical-fan'},
      zhangHeng: {x: 2.261, z: -0.125, activity: 'present-covered-jar'},
      scribeWoman: {x: 1.6, z: -1.558, activity: 'write-brush'},
      guard: {x: -3.595, z: -1.318, activity: 'march-scan'},
    },
  },
  {
    id: 3, f0: 132, f1: 192, place: 'palace', scale: 'MS', ball: 'seated',
    name: 'Palace side angle: over emperor shoulder, Zhang Heng presenting',
    move: 'over-shoulder (OTS) lateral dolly pillar wipe',
    cam0: [-0.795, 2.058, 5.6], cam1: [0.397, 2.573, 5.2],
    look0: [0.995, 1.9, -0.124], look1: [0.937, 1.781, -0.727],
    fov0: 42, fov1: 48,
    cast: {
      emperor: {x: -1.246, z: 1.079, activity: 'solemn-scan-foreground-shoulder'},
      zhangHeng: {x: 0.05, z: 0.4, activity: 'present-gesture'},
      scribeWoman: {x: 1, z: -0.455, activity: 'write-brush'},
      courtOfficial: {x: 2.442, z: -1.909, activity: 'lean-in-sceptical-fan'},
    },
  },
  {
    id: 4, f0: 192, f1: 249, place: 'palace', scale: 'CU', ball: 'seated',
    name: 'Zhang Heng face CU, hand gripping cloth, official brow behind',
    move: 'slow orbit rack focus face CU',
    cam0: [0.868, 0.506, 1.852], cam1: [3.6, 0.807, 1.375],
    look0: [0.451, 1.254, 0.125], look1: [0.642, 1.381, 0.026],
    fov0: 43, fov1: 39,
    cast: {
      zhangHeng: {x: 0.607, z: 0.362, activity: 'grip-cloth-earnest'},
      courtOfficial: {x: 2.148, z: -2.327, activity: 'raised-brow-react'},
      scribeWoman: {x: 1.661, z: -0.708, activity: 'brush-stops-look-up'},
    },
  },
  {
    id: 5, f0: 249, f1: 327, place: 'palace', scale: 'ECU', ball: 'seated',
    name: 'Cloth whips past lens on "unveiled", dragons + ball revealed low',
    move: 'low angle insert push-in unveil',
    cam0: [2.829, 0.889, 2.992], cam1: [1.751, 0.455, 1.404],
    look0: [-0.174, 1.329, -0.237], look1: [-0.485, 1.391, -0.399],
    fov0: 49, fov1: 46,
    cast: {
      zhangHeng: {x: 0.708, z: 0.521, activity: 'unveil-cloth-whip'},
      emperor: {x: 0.781, z: -3.783, activity: 'rise-react'},
      courtOfficial: {x: -2.068, z: -3.241, activity: 'gasp-react'},
    },
  },
  // ---- 6-8: bronze workshop, forge montage (red cloth -> forge glow match).
  {
    id: 6, f0: 327, f1: 396, place: 'workshop', scale: 'EWS-WS', ball: 'none',
    name: 'Workshop interior: furnace, moulds, smoke rafters, founder pouring',
    move: 'crane down through rafters',
    cam0: [-2.598, 7.2, 10.815], cam1: [2.491, 6.068, 8.205],
    look0: [0.561, 4.018, -0.448], look1: [0.272, 4.459, 0.366],
    fov0: 56, fov1: 64,
    cast: {
      bronzeFounder: {x: 2.584, z: -3.6, activity: 'pour-molten'},
      apprenticeBoy: {x: 2.764, z: -0.764, activity: 'bellows'},
      zhangHeng: {x: -2.03, z: 0.596, activity: 'inspect-dragon-mould'},
      scribeWoman: {x: -1.2, z: -0.368, activity: 'write-brush'},
    },
  },
  {
    id: 7, f0: 396, f1: 477, place: 'workshop', scale: 'ECU', ball: 'seated',
    name: 'Jar rim: dragons pass foreground one by one, ends on toad mouth',
    move: 'orbit arc around rim insert counting dragons',
    cam0: [0.507, 3.027, 3.146], cam1: [-2.766, 3.952, 2.385],
    look0: [0.487, 1.217, -0.729], look1: [-0.569, 1.192, -0.015],
    fov0: 44, fov1: 37,
    cast: {
      bronzeFounder: {x: -1.436, z: -0.409, activity: 'seat-dragon-tongs'},
      apprenticeBoy: {x: 2.029, z: -1.468, activity: 'place-ball-tongs'},
      zhangHeng: {x: 0.91, z: -1.225, activity: 'count-dragons-finger'},
    },
  },
  {
    id: 8, f0: 477, f1: 561, place: 'workshop', scale: 'overhead', ball: 'seated',
    name: 'Above the jar: dark mouth, lid slides like an eclipse',
    move: 'overhead top-down plunge insert',
    cam0: [2.6, 6.237, 2.988], cam1: [1.774, 4.07, 1.647],
    look0: [0.094, 2, -1.161], look1: [0.6, 1.948, -0.356],
    fov0: 45, fov1: 49,
    cast: {
      zhangHeng: {x: -0.726, z: -1.291, activity: 'peer-into-jar'},
      scribeWoman: {x: 0.901, z: -0.161, activity: 'stop-writing-look-up'},
      bronzeFounder: {x: 0.7, z: -1.484, activity: 'step-back-watch'},
      apprenticeBoy: {x: -1.091, z: -2.8, activity: 'step-back-watch'},
    },
  },
  // ---- 9-12: jar hall, dusk install -> lantern night -> the drop (f762 CLANG).
  {
    id: 9, f0: 561, f1: 639, place: 'jarHall', scale: 'WS', ball: 'seated',
    name: 'Jar hall dusk: installed jar, armillary, terrace doors open behind',
    move: 'crane up dolly back reveal',
    cam0: [1.74, 3.393, 6.362], cam1: [0.651, 5.683, 6.801],
    look0: [-0.317, 2.28, -2.176], look1: [0.253, 2.669, -0.687],
    fov0: 53, fov1: 47,
    cast: {
      zhangHeng: {x: 0.85, z: -1.139, activity: 'vigil-watch-jar'},
      scribeWoman: {x: 1.614, z: -0.149, activity: 'write-brush'},
      servantGirl: {x: -1.203, z: 0.772, activity: 'carry-tray-foreground'},
      guard: {x: -1.867, z: -3.184, activity: 'march-scan'},
    },
  },
  {
    id: 10, f0: 639, f1: 738, place: 'jarHall', scale: 'ECU', ball: 'tremble',
    name: 'Lantern night: west jaw + seated ball strains, tray cups still',
    move: 'slow orbit insert rack focus',
    cam0: [-3.4, 0.8, 1.842], cam1: [-1.67, 1.574, 1.3],
    look0: [-0.694, 1.444, 0.114], look1: [-0.835, 1.479, -0.421],
    fov0: 44, fov1: 45,
    cast: {
      guard: {x: 1.302, z: -2.661, activity: 'grip-spear-micro-tremble'},
      servantGirl: {x: 0.9, z: 0.891, activity: 'freeze-tray-still'},
      zhangHeng: {x: 0.255, z: -2.153, activity: 'watch-eyes-bokeh'},
    },
  },
  {
    id: 11, f0: 738, f1: 792, place: 'jarHall', scale: 'ECU', ball: 'falling',
    name: 'THE DROP: release f748, camera plunges with ball, lands f762 CLANG',
    move: 'vertical plunge insert with falling ball',
    cam0: [-0.05, 2.55, 1.95], cam1: [-1.55, 1.05, 1.38],
    look0: [-0.78, 1.56, -0.15], look1: [-0.78, 0.5, -0.15],
    fov0: 40, fov1: 37,
    cast: {
      servantGirl: {x: 1.6, z: 0.3, activity: 'tray-rattle-startle-foreground'},
      zhangHeng: {x: 1.15, z: -1.9, activity: 'watch-eyes-bokeh'},
    },
  },
  {
    id: 12, f0: 792, f1: 873, place: 'jarHall', scale: 'CU', ball: 'resting',
    name: 'Reaction faces in depth, ending Zhang Heng certain, eyes to west dragon',
    move: 'reaction whip-arc CU',
    cam0: [-3.389, 1.127, 1.735], cam1: [0.04, 0.631, 1.3],
    look0: [-0.6, 1.25, -0.1], look1: [1.4, 1.105, -0.166],
    fov0: 40, fov1: 45,
    cast: {
      servantGirl: {x: -2.208, z: 0.163, activity: 'hop-tray-cups-jump'},
      guard: {x: -1.021, z: -1.731, activity: 'head-snap-round'},
      scribeWoman: {x: 1.375, z: -2.172, activity: 'brush-halt-shock'},
      zhangHeng: {x: 1.004, z: -0.084, activity: 'certain-eyes-to-west-dragon'},
    },
  },
  // ---- 13-14: market square, next morning calm -> laughter.
  {
    id: 13, f0: 873, f1: 948, place: 'market', scale: 'EWS', ball: 'none',
    name: 'Market morning: stalls, still banners, steady tea stream, no shaking',
    move: 'high crane descent overhead into square',
    cam0: [-0.63, 6.26, 11.761], cam1: [3.194, 3.406, 9.953],
    look0: [0.626, 3.93, 0.6], look1: [-0.162, 4.728, -3.099],
    fov0: 55, fov1: 61,
    cast: {
      teaSeller: {x: -1.474, z: -2.127, activity: 'tea-pour-steady'},
      marketWoman: {x: 0.22, z: -0.977, activity: 'carry-silk-bolt'},
      zhangHeng: {x: -1.758, z: 0.517, activity: 'cross-with-scroll'},
      scribeWoman: {x: 1.119, z: -0.406, activity: 'cross-write-scroll'},
      courtOfficial: {x: 1.935, z: -3.598, activity: 'watch-sceptical'},
    },
  },
  {
    id: 14, f0: 948, f1: 1032, place: 'market', scale: 'CU', ball: 'none',
    name: 'Official laughs + points, Zhang Heng blurred shoulder foreground',
    move: 'low orbit CU laughing official',
    cam0: [1.55, 1.15, 1.85], cam1: [-0.95, 1.55, 1.5],
    look0: [0.22, 1.22, -0.15], look1: [0.3, 1.26, -0.1],
    fov0: 44, fov1: 41,
    cast: {
      courtOfficial: {x: 0.25, z: -0.15, activity: 'laugh-point-fan'},
      marketWoman: {x: -1.75, z: -1.5, activity: 'grin-laugh'},
      teaSeller: {x: 1.9, z: -1.7, activity: 'chuckle-pour'},
      zhangHeng: {x: -1.35, z: 1.15, activity: 'still-foreground-shoulder'},
    },
  },
  // ---- 15: jar hall afternoon, empty jaw above fallen ball (doubt).
  {
    id: 15, f0: 1032, f1: 1131, place: 'jarHall', scale: 'ECU', ball: 'resting',
    name: 'Afternoon: empty west jaw above, ball in toad below, seven seated bokeh',
    move: 'slow push orbit insert empty jaw',
    cam0: [-1.621, 2.833, 2.123], cam1: [-3.352, 1.922, 1.667],
    look0: [-0.462, 1.374, -0.252], look1: [-0.592, 0.793, 0.004],
    fov0: 47, fov1: 46,
    cast: {
      zhangHeng: {x: 0.758, z: -1.362, activity: 'study-empty-jaw-hover'},
      scribeWoman: {x: 2.191, z: -0.428, activity: 'compare-record-write'},
      guard: {x: -2.498, z: -3.183, activity: 'quiet-watch'},
      servantGirl: {x: -1.435, z: -0.748, activity: 'quiet-tray'},
    },
  },
  // ---- 16-18: west gate road, dawn messenger arrival montage.
  {
    id: 16, f0: 1131, f1: 1206, place: 'westGate', scale: 'EWS', ball: 'none',
    name: 'Dawn road: hooves + dust foreground, messenger gallops to gate',
    move: 'ground-level low crane up reveal',
    cam0: [-4.596, 0.4, 7.347], cam1: [-4.069, 3.219, 10.247],
    look0: [-2.499, 4.4, -0.477], look1: [-2.172, 3.846, 0.148],
    fov0: 67, fov1: 68,
    cast: {
      messenger: {x: 1.42, z: -3.32, activity: 'gallop-horseback'},
      farmerWitness: {x: -2.992, z: 2.985, activity: 'step-off-road-shield-eyes-foreground'},
    },
  },
  {
    id: 17, f0: 1206, f1: 1287, place: 'westGate', scale: 'MS', ball: 'none',
    name: 'Under the arch: riding beside messenger, red report tube bouncing',
    move: 'tracking orbit to front three-quarter',
    cam0: [0.507, 1.39, 7.033], cam1: [2.711, 1.094, 4.686],
    look0: [-0.412, 2.092, 0.362], look1: [-0.371, 2.562, -0.259],
    fov0: 58, fov1: 54,
    cast: {
      messenger: {x: 0.234, z: -0.235, activity: 'gallop-exhausted-report-tube'},
      farmerWitness: {x: -3.222, z: -2.193, activity: 'shield-eyes-watch'},
    },
  },
  {
    id: 18, f0: 1287, f1: 1365, place: 'westGate', scale: 'WS-MS', ball: 'none',
    name: 'Gate square: messenger kneels, tube changes hands, direction line drawn',
    move: 'crane down push through crowd arc',
    cam0: [2.909, 2.927, 5.658], cam1: [3.295, 1.537, 5.277],
    look0: [1.116, 2.19, 0.6], look1: [-0.226, 2.289, -3.174],
    fov0: 58, fov1: 60,
    cast: {
      messenger: {x: -1.048, z: -2.393, activity: 'kneel-present-tube'},
      zhangHeng: {x: 1.337, z: 0.3, activity: 'receive-tube'},
      scribeWoman: {x: 1.486, z: -2.376, activity: 'unroll-scroll-draw-line'},
      courtOfficial: {x: 2.042, z: -3.579, activity: 'sober-watch'},
      farmerWitness: {x: -2.589, z: -2.454, activity: 'witness-watch'},
    },
  },
  // ---- 19: jar hall, light line arrives at the toad (match cut from map line).
  {
    id: 19, f0: 1365, f1: 1428, place: 'jarHall', scale: 'ECU', ball: 'resting',
    name: 'Floor light line travels to the toad holding the ball, rumble under',
    move: 'floor-level low dolly insert',
    cam0: [-3.4, 0.96, 3.308], cam1: [-0.686, 0.458, 1.503],
    look0: [-1.355, 0.513, -0.63], look1: [-0.521, 0.492, -0.236],
    fov0: 46, fov1: 43,
    cast: {
      guard: {x: 0.541, z: -2.892, activity: 'turn-toward-ball'},
      servantGirl: {x: 1.755, z: -0.476, activity: 'turn-tray'},
      zhangHeng: {x: 0.996, z: -0.795, activity: 'hand-rests-near-jar'},
    },
  },
  // ---- 20: palace revisited, flatter light, reversed power.
  {
    id: 20, f0: 1428, f1: 1491, place: 'palace', scale: 'CU', ball: 'none',
    name: 'Palace later: over emperor shoulder, official fan lowers, head bows',
    move: 'over-shoulder (OTS) push CU bow',
    cam0: [-0.082, 1.595, 2.624], cam1: [2.19, 0.87, 1.3],
    look0: [0.169, 1.328, -0.169], look1: [0.322, 0.987, -0.34],
    fov0: 46, fov1: 44,
    cast: {
      emperor: {x: -1.912, z: 1.543, activity: 'receive-tube-lean-forward-foreground'},
      courtOfficial: {x: 0.604, z: 0.231, activity: 'bow-fan-lower'},
      scribeWoman: {x: 1.094, z: -0.993, activity: 'write-record'},
      zhangHeng: {x: -1.376, z: 0.802, activity: 'quiet-watch-foreground-shoulder'},
    },
  },
  // ---- 21-24: terrace night finale (shot 23 rhymes shot 1, ball down).
  {
    id: 21, f0: 1491, f1: 1560, place: 'terrace', scale: 'WS', ball: 'resting',
    name: 'Terrace night: armillary silhouette, stars, city lights below',
    move: 'slow crane up orbit wide',
    cam0: [1.433, 1.538, 4.747], cam1: [0.871, 3.143, 5.115],
    look0: [-1.015, 2.165, -0.248], look1: [-0.81, 1.874, -1.535],
    fov0: 58, fov1: 51,
    cast: {
      zhangHeng: {x: -1.069, z: -0.916, activity: 'stand-by-jar-stargaze'},
      scribeWoman: {x: -0.223, z: -1.747, activity: 'stand-record-closed'},
      guard: {x: -3.06, z: -2.907, activity: 'terrace-door-watch'},
      servantGirl: {x: 1.1, z: 0.714, activity: 'set-down-lantern-foreground'},
    },
  },
  {
    id: 22, f0: 1560, f1: 1617, place: 'terrace', scale: 'CU', ball: 'resting',
    name: 'Zhang Heng face + hand on jar, official bows in background depth',
    move: 'slow orbit CU hand on jar',
    cam0: [1.274, 1.886, 1.98], cam1: [-1.532, 1.461, 1.3],
    look0: [0.737, 0.963, -0.25], look1: [1.157, 1.26, -0.319],
    fov0: 43, fov1: 44,
    cast: {
      zhangHeng: {x: 1, z: -0.114, activity: 'hand-on-jar-calm'},
      courtOfficial: {x: -1.422, z: -2.387, activity: 'bow-background'},
      scribeWoman: {x: 1.756, z: -0.736, activity: 'close-record'},
    },
  },
  {
    id: 23, f0: 1617, f1: 1686, place: 'terrace', scale: 'ECU', ball: 'resting',
    name: 'Match framing shot 1: same dragon, ball now rests in toad, starlight',
    move: 'slow push insert match framing',
    cam0: [-2.2, 3.9, 3.3], cam1: [-0.2, 2.35, 1.34],
    look0: [-0.7, 1.2, -0.15], look1: [-0.78, 0.66, -0.15],
    fov0: 42, fov1: 38,
    cast: {zhangHeng: {x: -1.85, z: 1.0, activity: 'hand-withdraw-foreground'}},
  },
  {
    id: 24, f0: 1686, f1: 1770, place: 'terrace', scale: 'EWS', ball: 'resting',
    name: 'Pull back: terrace, tiny figures, Luoyang lights, west road lantern line',
    move: 'crane pull-back and up EWS finale',
    cam0: [-4.2, 1.011, 6.981], cam1: [-3.82, 4.206, 11.002],
    look0: [-1.429, 3.625, -2.733], look1: [-1.483, 2.467, 0.563],
    fov0: 65, fov1: 68,
    cast: {
      zhangHeng: {x: -1.598, z: -0.162, activity: 'stand-by-jar'},
      scribeWoman: {x: 0.809, z: -1.787, activity: 'stand-record-closed'},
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
