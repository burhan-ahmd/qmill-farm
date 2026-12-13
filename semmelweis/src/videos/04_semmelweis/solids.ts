// Semmelweis solids v2 (audit fix): local to the single origin stage.
// v1 listed a back wall per 30 m zone at z=-4.2, which matched none of the
// sets (ward back wall z=-11, autopsy/lecture z=-1.7, set_d rooms z=-2.3,
// exterior facade z=0), so CAMIN/OCCL/PS checks were checking empty space.
// Only the ward walls are listed: SOLIDS is a union across all beats, and
// every other set's back wall/facade is behind its own subjects (it can
// never occlude them or contain the camera, which always stays at z>2), but
// as a union solid it false-flags cast/hero boards in deeper sets (ward
// tally boards at z=-2.75 sit behind the set_c/set_d wall planes; ward cast
// at z=-1.35 sits inside the exterior facade box). Low furniture/props are
// likewise excluded: cast marks stand clear of them by staging, and
// including them would false-flag foreground dressing (basin, benches, sink
// counter) as occluders.
type Box = [number, number, number, number, number, number, string];
export const SOLIDS: Box[] = [
  // ward (set_b): back wall + side walls, room x -3.6..3.6, z -11..3.2
  [-3.6, 3.6, 0, 3.9, -11.12, -10.95, 'ward back wall'],
  [-3.7, -3.55, 0, 3.9, -11, 3.2, 'ward wall W'],
  [3.55, 3.7, 0, 3.9, -11, 3.2, 'ward wall E'],
];
export const LOGIC_SOLIDS: Box[] = SOLIDS.filter((b) => b[2] < 1.0);
export const GATE_WAIVERS: {key: string; kind: string; why: string}[] = [];
