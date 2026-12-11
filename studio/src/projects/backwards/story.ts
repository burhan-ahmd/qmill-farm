// "The Man Who Walked Backwards" — Plennie Wingo, 1931-32.
// One continuous road journey (no hard cuts): Texas cafe -> children -> mirror glasses ->
// towns -> police -> postcards/shoes -> Atlantic ship -> Europe -> Istanbul gate ->
// home across America -> old Plennie at 81 -> sunset payoff. Camera travels with him,
// a new angle every 2.5-4 s (push, orbit, crane, low boots insert, pull-back reveal).
export const FPS = 30;
// Set from the measured soundtrack duration (voice + tail). words.ts covers 0..TOTAL.
export const TOTAL = 1738; // ceil(57.408s soundtrack x 30) + 15 tail frames
export const DURATION = TOTAL / FPS;

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** piecewise-linear keyframe track over film fraction 0..1, smootherstep between keys */
export const track = (keys: [number, number][], u: number): number => {
  if (u <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (u <= keys[i][0]) {
      const [u0, v0] = keys[i - 1], [u1, v1] = keys[i];
      return lerp(v0, v1, glide((u - u0) / (u1 - u0)));
    }
  }
  return keys[keys.length - 1][1];
};

/** Plennie's x along the road (he faces -x, travels +x: backwards). Pauses at the gate. */
export const plennieX = (u: number) => track([
  [0.0, -40], [0.07, -36.5], [0.15, -31], [0.23, -24], [0.33, -13], [0.42, -2],
  [0.50, 8], [0.57, 18], [0.64, 29], [0.71, 39], [0.77, 46.5], [0.81, 47.5],
  [0.87, 57], [0.93, 66], [1.0, 74],
], u);

export type CamKey = { u: number; dx: number; dy: number; dz: number; lx: number; ly: number; fov: number; roll: number };
// camera offset from Plennie + look offset; interpolated with smootherstep (continuous flow, no cuts)
export const CAMS: CamKey[] = [
  { u: 0.00, dx: -3.4, dy: 1.7, dz: 6.4, lx: 0, ly: 1.25, fov: 40, roll: -0.03 },  // hook: face-on, he backs toward us-right
  { u: 0.06, dx: -7.5, dy: 3.4, dz: 11, lx: 1, ly: 1.2, fov: 44, roll: 0 },       // pull-back reveal: cafe + road
  { u: 0.13, dx: 3.8, dy: 1.5, dz: 7.5, lx: -1, ly: 1.1, fov: 40, roll: 0.03 },   // orbit to children side
  { u: 0.20, dx: -2.6, dy: 1.9, dz: 4.6, lx: -0.2, ly: 1.55, fov: 36, roll: -0.04 }, // mirror-glasses close-up
  { u: 0.26, dx: 1.8, dy: 0.55, dz: 5.2, lx: 0, ly: 0.45, fov: 38, roll: 0.03 },  // low boots insert
  { u: 0.33, dx: -6.5, dy: 2.6, dz: 10.5, lx: 1.5, ly: 1.2, fov: 44, roll: 0 },   // town wide, crowd
  { u: 0.40, dx: 4.6, dy: 1.6, dz: 7.2, lx: 0, ly: 1.25, fov: 40, roll: -0.035 }, // police reaction angle
  { u: 0.47, dx: -4.2, dy: 2.2, dz: 8.0, lx: 0.5, ly: 1.1, fov: 41, roll: 0.03 }, // postcard stall track
  { u: 0.54, dx: 2.4, dy: 0.7, dz: 5.6, lx: 0, ly: 0.5, fov: 38, roll: -0.03 },   // shoe-pile low pass
  { u: 0.60, dx: -7, dy: 4.2, dz: 10.5, lx: 1.5, ly: 1.5, fov: 44, roll: 0 },         // crane up: ship + ocean
  { u: 0.67, dx: 5.5, dy: 2.4, dz: 9.5, lx: -1, ly: 1.3, fov: 42, roll: 0.035 },   // Europe rooftops / windmill
  { u: 0.74, dx: -5.2, dy: 1.3, dz: 9.0, lx: 1.5, ly: 1.8, fov: 42, roll: -0.03 }, // low hero: Istanbul gate
  { u: 0.80, dx: -3.0, dy: 1.8, dz: 5.4, lx: 0, ly: 1.4, fov: 37, roll: 0.04 },    // stopped: face reaction
  { u: 0.86, dx: 6.8, dy: 3.0, dz: 11, lx: -1, ly: 1.2, fov: 44, roll: 0 },       // home / America wide
  { u: 0.92, dx: -4.6, dy: 1.6, dz: 7.6, lx: 0, ly: 1.25, fov: 40, roll: -0.03 },  // old Plennie golden
  { u: 1.00, dx: -6.5, dy: 3.2, dz: 10.5, lx: 1.5, ly: 1.3, fov: 44, roll: 0 },      // sunset pull-back payoff hold
];

export const camAt = (u: number) => {
  let i = 1;
  while (i < CAMS.length - 1 && u > CAMS[i].u) i++;
  const a = CAMS[i - 1], b = CAMS[i];
  const k = glide((u - a.u) / (b.u - a.u));
  return {
    dx: lerp(a.dx, b.dx, k), dy: lerp(a.dy, b.dy, k), dz: lerp(a.dz, b.dz, k),
    lx: lerp(a.lx, b.lx, k), ly: lerp(a.ly, b.ly, k),
    fov: lerp(a.fov, b.fov, k), roll: lerp(a.roll, b.roll, k),
  };
};

/** sky / mood by fraction: dawn Texas -> day -> sea light -> golden Europe -> dusk Istanbul -> sunset */
export const SKY: [number, string][] = [
  [0, "#f6d9b8"], [0.12, "#bfe0f2"], [0.45, "#a8d4f0"], [0.60, "#bfe6f2"],
  [0.70, "#f2d8ae"], [0.78, "#e8b48f"], [0.86, "#cfe3f2"], [0.93, "#f7c489"], [1, "#f49a6b"],
];
