// Zhang Heng — lights: per-place / per-moment sun-sky-grade presets driven
// by the 24-shot schedule (paint.ts SHOT_LIGHTS, REDESIGN_SHOTS/PLACES).
//   const lights = makeLights(); scene.add(lights.group);
//   per frame: lights.update(u, frame, shotAt(frame).shot)  // frame/shot optional
//   scene.fog = lights.fog;  gradeAt(u, frame, shot)
// Hard cut = light changes exactly on the boundary frame (no cross-shot
// blend); inside a shot the preset blends/drifts smoothly (smoothstep t01).
// Moments: palace morning -> later, workshop forge (dark, warm, flicker),
// jarHall dusk -> lantern night (drop: light frozen) -> afternoon,
// market morning, westGate dawn, terrace night (stars/moon).
// Renderer: shadowMap PCFSoft, NoToneMapping (post chain owns tone mapping:
// ink -> lens DOF -> bloom -> NEUTRAL -> grade, MSAA 4). Sky/fog colours are
// on-screen targets pre-inverted through Neutral (untone).
// Sun convention: az = deg around Y from -Z (0 = sun toward -Z, +90 = +X),
// el = elevation. Camera looks roughly -Z into each set, so negative az =
// key from screen-left. At night the "sun" slot is the moon/lantern key —
// paintedMaterial reads directional light 0, so characters relight with
// the moment automatically; ENV_TWOTONE (paint.ts) carries the same
// sunDir/warm/cool for environment's twoTone patch.
// Lights owns sky dome + fog + one practical PointLight (forge/lantern/
// lamp, no shadow); environment.ts deliberately builds no sky.
import * as THREE from "three";
import {
  ENV_TWOTONE, PAINT_LIGHT, PALETTE, PLACE_X, PLACE_MOMENT, lightScheduleAtU, rng,
  type FrameOrPlaceOrShot, type LightDrift, type MomentId, type PlaceId, type ShotLike,
} from "./paint";
export { gradeAt, gradeForMoment, lightScheduleAt, lightScheduleAtU, SHOT_LIGHTS } from "./paint";
export type { FrameOrPlaceOrShot, Grade, LightDrift, LightSchedule, MomentId, PlaceId, ShotLike, ShotLightDef } from "./paint";

type C3 = [number, number, number];
export type LightPreset = {
  az: number; el: number;
  /** two-tone multipliers (linear) for paintedMaterial — chromatically flat on purpose */
  lit: C3; shade: C3; lift: C3; lambert: number; sideK: number; term: number; sat: number;
  /** sky gradient on-screen targets: horizon / mid / top */
  skyHor: string; skyMid: string; skyTop: string;
  fog: string; fogNear: number; fogFar: number;
  sunDisc: string; sunGlow: number; starK: number;
  cloudLit: string; cloudShade: string; cloudK: number;
  /** three.js lights (env Lambert + any unpatched materials) */
  sunCol: string; sunI: number; hemiSky: string; hemiGround: string; hemiI: number;
  fillCol: string; fillI: number;
  /** practical point light (forge/lantern/lamp): local offset from place x */
  practical: { col: string; i: number; dist: number; dx: number; dy: number; dz: number };
  /** deterministic flame/lamp flicker amplitude (0 = frozen, e.g. the drop) */
  flicker: number;
  /** contact-blob colour/strength */
  blob: string; blobK: number;
  bias: number; normalBias: number;
};

// Preset discipline (REDESIGN_PLACES §5.1 + Eratosthenes measured fix):
// interiors get low hemi + far fogNear (no haze inside the room), shade
// stays readable (grade lifts blacks), saturation lives in vermilion /
// bronze / fire. Night keys are dimmer + cooler in lit, deep blue shade.
export const LIGHTS: Record<MomentId, LightPreset> = {
  // Palace hall, morning court: cool shafts from east lattice (screen-left),
  // lantern/brazier warmth as practical, room darker than the old open set.
  palaceMorning: {
    az: -52, el: 34,
    lit: [1.34, 1.3, 1.24], shade: [0.42, 0.45, 0.53], lift: [0.052, 0.054, 0.062],
    lambert: 0.34, sideK: 0.85, term: 0.2, sat: 0.94,
    skyHor: "#cfe3ec", skyMid: "#8fb6cc", skyTop: "#5f8fb4",
    fog: "#b9cdd8", fogNear: 46, fogFar: 340,
    sunDisc: "#fff2d4", sunGlow: 0.5, starK: 0,
    cloudLit: "#fffaf0", cloudShade: "#c4d2e0", cloudK: 0.7,
    sunCol: "#fff1dc", sunI: 2.7, hemiSky: "#dfe9f0", hemiGround: "#b0a07e", hemiI: 0.82,
    fillCol: "#e8ddc8", fillI: 0.34,
    practical: { col: "#ffb066", i: 14, dist: 11, dx: 0, dy: 3.4, dz: -4.5 },
    flicker: 0.02,
    blob: "#423a4e", blobK: 0.42, bias: -0.0003, normalBias: 0.02,
  },
  // Palace revisited (shot 20): later, flatter, humbler — higher sun,
  // lifted shade, less contrast so bowed heads read without drama.
  palaceLater: {
    az: -34, el: 50,
    lit: [1.3, 1.27, 1.22], shade: [0.5, 0.52, 0.58], lift: [0.06, 0.061, 0.068],
    lambert: 0.29, sideK: 0.88, term: 0.16, sat: 0.92,
    skyHor: "#d4e6ee", skyMid: "#94b8cc", skyTop: "#648fb2",
    fog: "#c0d2dc", fogNear: 48, fogFar: 350,
    sunDisc: "#fff4da", sunGlow: 0.44, starK: 0,
    cloudLit: "#fffaf0", cloudShade: "#c8d4e0", cloudK: 0.75,
    sunCol: "#fff3e0", sunI: 2.8, hemiSky: "#e4edf2", hemiGround: "#b6a888", hemiI: 0.98,
    fillCol: "#e2e2da", fillI: 0.4,
    practical: { col: "#ffb066", i: 7, dist: 10, dx: 0, dy: 3.4, dz: -4.5 },
    flicker: 0.015,
    blob: "#463e52", blobK: 0.38, bias: -0.00028, normalBias: 0.018,
  },
  // Bronze workshop: darkest set. Forge is the key — amber lit, deep warm
  // shade, thin cool daylight only from vents/door (fill), strong flicker.
  workshopForge: {
    az: -64, el: 26,
    lit: [1.52, 1.2, 0.84], shade: [0.32, 0.26, 0.24], lift: [0.045, 0.034, 0.026],
    lambert: 0.4, sideK: 0.8, term: 0.26, sat: 0.96,
    skyHor: "#9aa4a4", skyMid: "#5f707c", skyTop: "#3c4c5c",
    fog: "#4c4238", fogNear: 40, fogFar: 220,
    sunDisc: "#ffd9a0", sunGlow: 0.3, starK: 0,
    cloudLit: "#cbbfa8", cloudShade: "#6e6a66", cloudK: 0.35,
    sunCol: "#ffb066", sunI: 1.5, hemiSky: "#8a9296", hemiGround: "#5c4630", hemiI: 0.45,
    fillCol: "#b9c8d4", fillI: 0.22,
    practical: { col: "#ff7a26", i: 42, dist: 13, dx: -4.15, dy: 1.7, dz: -7.4 },
    flicker: 0.09,
    blob: "#2c2230", blobK: 0.52, bias: -0.0004, normalBias: 0.025,
  },
  // Jar hall at dusk (shot 9, into 10): last ember through terrace doors,
  // blue shade rising, first stars. Sun sinking screen-left.
  jarDusk: {
    az: -66, el: 13,
    lit: [1.34, 1.14, 0.94], shade: [0.36, 0.4, 0.52], lift: [0.05, 0.052, 0.066],
    lambert: 0.37, sideK: 0.83, term: 0.23, sat: 0.95,
    skyHor: "#eebd8e", skyMid: "#7e8fb4", skyTop: "#35466e",
    fog: "#8d8ba0", fogNear: 44, fogFar: 320,
    sunDisc: "#ffc98e", sunGlow: 0.9, starK: 0.22,
    cloudLit: "#eec9a2", cloudShade: "#6d7396", cloudK: 0.5,
    sunCol: "#ffc088", sunI: 2.2, hemiSky: "#9fb0cc", hemiGround: "#6e5c46", hemiI: 0.72,
    fillCol: "#aebdd8", fillI: 0.3,
    practical: { col: "#ffa050", i: 10, dist: 11, dx: 0, dy: 3.6, dz: -6.2 },
    flicker: 0.02,
    blob: "#322a44", blobK: 0.46, bias: -0.00045, normalBias: 0.028,
  },
  // Jar hall lantern night (shots 10-12): warm lantern key from above,
  // deep blue shade, stars through the doors. Flicker 0 — the drop plays
  // in frozen light; the wonder is that nothing changes but the ball.
  jarLanternNight: {
    az: -28, el: 42,
    lit: [1.38, 1.14, 0.84], shade: [0.27, 0.31, 0.45], lift: [0.04, 0.045, 0.062],
    lambert: 0.38, sideK: 0.82, term: 0.24, sat: 0.97,
    skyHor: "#5a6a94", skyMid: "#2c3a5e", skyTop: "#141f3c",
    fog: "#2c3650", fogNear: 42, fogFar: 300,
    sunDisc: "#e8eef8", sunGlow: 0.22, starK: 0.85,
    cloudLit: "#8a94b4", cloudShade: "#3c4666", cloudK: 0.18,
    sunCol: "#ffb066", sunI: 1.9, hemiSky: "#5a6c94", hemiGround: "#3c3428", hemiI: 0.5,
    fillCol: "#8aa0c8", fillI: 0.26,
    practical: { col: "#ff9a3c", i: 30, dist: 12, dx: 0, dy: 3.8, dz: -5.6 },
    flicker: 0,
    blob: "#1e1a30", blobK: 0.5, bias: -0.0004, normalBias: 0.025,
  },
  // Jar hall afternoon (shots 15, 19): bright, flat, still proof light —
  // sun swung to screen-right, shade lifted, empty jaw clearly readable.
  jarAfternoon: {
    az: 38, el: 52,
    lit: [1.44, 1.4, 1.33], shade: [0.5, 0.52, 0.57], lift: [0.06, 0.061, 0.068],
    lambert: 0.29, sideK: 0.88, term: 0.16, sat: 0.94,
    skyHor: "#d6eaf2", skyMid: "#8cbad6", skyTop: "#5e8eba",
    fog: "#c4dae4", fogNear: 50, fogFar: 380,
    sunDisc: "#fff6de", sunGlow: 0.44, starK: 0,
    cloudLit: "#ffffff", cloudShade: "#c8d6e4", cloudK: 0.8,
    sunCol: "#fff2da", sunI: 3.1, hemiSky: "#e6eef2", hemiGround: "#bdaa86", hemiI: 1.08,
    fillCol: "#e8e4d4", fillI: 0.42,
    practical: { col: "#ffb066", i: 4, dist: 9, dx: 0, dy: 3.6, dz: -6.2 },
    flicker: 0,
    blob: "#463e56", blobK: 0.36, bias: -0.00026, normalBias: 0.016,
  },
  // Market next morning: clear calm after the night — bright, banners
  // still, steady tea stream; fog far (band chowk, no distance haze).
  marketMorning: {
    az: -46, el: 40,
    lit: [1.42, 1.37, 1.3], shade: [0.46, 0.48, 0.55], lift: [0.058, 0.059, 0.066],
    lambert: 0.32, sideK: 0.86, term: 0.18, sat: 0.95,
    skyHor: "#d2e8f0", skyMid: "#86b4d4", skyTop: "#5686b8",
    fog: "#bfd6e0", fogNear: 52, fogFar: 380,
    sunDisc: "#fff4d8", sunGlow: 0.48, starK: 0,
    cloudLit: "#fffaf0", cloudShade: "#c0d0e2", cloudK: 0.9,
    sunCol: "#fff2dc", sunI: 3.15, hemiSky: "#e2ecf2", hemiGround: "#bdaa86", hemiI: 1.28,
    fillCol: "#d8e2ea", fillI: 0.5,
    practical: { col: "#ffb066", i: 0, dist: 8, dx: 0, dy: 3, dz: -3 },
    flicker: 0,
    blob: "#443a54", blobK: 0.4, bias: -0.00028, normalBias: 0.018,
  },
  // West gate dawn: low rose sun behind the messenger (screen-left),
  // ember horizon, last stars fading, long shadows across the road.
  westGateDawn: {
    az: -72, el: 10,
    lit: [1.38, 1.18, 1.02], shade: [0.4, 0.43, 0.54], lift: [0.056, 0.058, 0.074],
    lambert: 0.38, sideK: 0.82, term: 0.24, sat: 0.97,
    skyHor: "#f4c08c", skyMid: "#8d9fc2", skyTop: "#36466e",
    fog: "#a9a2b2", fogNear: 34, fogFar: 340,
    sunDisc: "#ffd09a", sunGlow: 1.0, starK: 0.3,
    cloudLit: "#f4d2a6", cloudShade: "#767da0", cloudK: 0.6,
    sunCol: "#ffc890", sunI: 2.9, hemiSky: "#aebad2", hemiGround: "#84745e", hemiI: 0.95,
    fillCol: "#b4c2dc", fillI: 0.36,
    practical: { col: "#ffa050", i: 6, dist: 9, dx: 2.4, dy: 2.2, dz: -3 },
    flicker: 0.02,
    blob: "#342c48", blobK: 0.44, bias: -0.0005, normalBias: 0.03,
  },
  // Observatory terrace night (shots 1, 21-24): moon key cool and dim,
  // deep blue sky, starK 1, lamp practicals warm pools, city below in fog.
  terraceNight: {
    az: 42, el: 30,
    lit: [0.98, 1.08, 1.28], shade: [0.23, 0.28, 0.43], lift: [0.036, 0.044, 0.064],
    lambert: 0.36, sideK: 0.83, term: 0.22, sat: 0.92,
    skyHor: "#46587e", skyMid: "#26355a", skyTop: "#101c38",
    fog: "#26324e", fogNear: 36, fogFar: 320,
    sunDisc: "#eef2fa", sunGlow: 0.2, starK: 1,
    cloudLit: "#7e8ab0", cloudShade: "#343f5e", cloudK: 0.15,
    sunCol: "#c8d8f4", sunI: 1.7, hemiSky: "#54668e", hemiGround: "#2e2c34", hemiI: 0.55,
    fillCol: "#ffb066", fillI: 0.2,
    practical: { col: "#ff9a3c", i: 16, dist: 10, dx: 0.5, dy: 1.6, dz: -4.5 },
    flicker: 0.03,
    blob: "#161426", blobK: 0.52, bias: -0.0004, normalBias: 0.025,
  },
};

// ---------------------------------------------------------- tone-map invert
const neutral = (c: number[]) => {
  const x = Math.min(c[0], c[1], c[2]);
  const off = x < 0.08 ? x - 6.25 * x * x : 0.04;
  const v = c.map((k) => k - off);
  const peak = Math.max(v[0], v[1], v[2]);
  const S = 0.76;
  if (peak < S) return v;
  const d = 1 - S;
  const np = 1 - (d * d) / (peak + d - S);
  const g = 1 - 1 / (0.15 * (peak - np) + 1);
  return v.map((k) => (k * np) / peak * (1 - g) + np * g);
};
/** linear value the Neutral tone map turns into the given on-screen colour */
export function untone(target: THREE.ColorRepresentation, out = new THREE.Color()): THREE.Color {
  const t = new THREE.Color(target);
  const tt = [t.r, t.g, t.b].map((k) => Math.min(k, 0.985));
  let c = tt.slice();
  for (let i = 0; i < 60; i++) {
    const y = neutral(c);
    c = c.map((k, j) => Math.max(0, k + (tt[j] - y[j])));
  }
  return out.setRGB(c[0], c[1], c[2]);
}

// ---------------------------------------------------------------- sky dome
const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
}`;
const SKY_FRAG = /* glsl */ `
uniform vec3 uHor; uniform vec3 uMid; uniform vec3 uTop;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uGlow; uniform float uStars;
varying vec3 vDir;
float hash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec3 d = normalize(vDir);
  float e = d.y; // sin(elevation)
  // thin pale horizon band, saturated mid, deep top (the anti-Cheval sky)
  vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.22, e));
  col = mix(col, uTop, smoothstep(0.18, 0.62, e));
  col = mix(col, uHor * 0.92, smoothstep(0.0, -0.25, e)); // below horizon: fog colour family
  float sd = dot(d, normalize(uSunDir));
  // sun disc (HDR > 1 so bloom catches it) + warm halo
  col += uSunCol * uGlow * (pow(max(sd, 0.0), 220.0) * 1.6 + pow(max(sd, 0.0), 18.0) * 0.34);
  col += uSunCol * smoothstep(0.9993, 0.9997, sd) * 2.4;
  // stars: hash cells on the dome, only high + only at finale (uStars)
  if (uStars > 0.003 && e > 0.08) {
    vec3 cell = floor(d * 160.0);
    float h = hash(cell);
    float star = step(0.9975, h) * (0.55 + 0.45 * fract(h * 91.7));
    col += vec3(0.9, 0.94, 1.0) * star * uStars * smoothstep(0.08, 0.4, e) * 1.5;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

// ------------------------------------------------------------ contact shadow
let blobTex: THREE.CanvasTexture | null = null;
function getBlobTex(): THREE.CanvasTexture {
  if (!blobTex) {
    const doc = (globalThis as { document?: Document }).document;
    if (!doc?.createElement) { // headless build test: radial falloff as data
      const data = new Uint8Array(128 * 128 * 4);
      for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
        const d = Math.hypot(x - 64, y - 64) / 62;
        const a = Math.max(0, 1 - d);
        const i = (y * 128 + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = 255;
        data[i + 3] = Math.round(255 * a * a * 0.92);
      }
      blobTex = new THREE.DataTexture(data, 128, 128) as unknown as THREE.CanvasTexture;
      blobTex.needsUpdate = true;
      return blobTex;
    }
    const cv = doc.createElement("canvas");
    cv.width = cv.height = 128;
    const g = cv.getContext("2d")!;
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, "rgba(255,255,255,0.92)");
    gr.addColorStop(0.55, "rgba(255,255,255,0.55)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    blobTex = new THREE.CanvasTexture(cv);
  }
  return blobTex;
}
const liveBlobs: THREE.MeshBasicMaterial[] = [];
/**
 * Soft contact shadow plane (radius rx, rz in metres). Place at y=0.02 under every
 * character/prop; colour+strength follow the station via makeLights().update().
 * The directional sun adds the cast tail on top — blob alone reads as a sticker.
 */
export function contactShadow(rx = 0.55, rz = 0.42): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: getBlobTex(), transparent: true, depthWrite: false,
    color: new THREE.Color("#443a54"), opacity: 0.46,
  });
  liveBlobs.push(mat);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2), mat);
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 1;
  m.name = "contactShadow";
  return m;
}

// ------------------------------------------------------------------- clouds
function makeClouds(): { group: THREE.Group; mats: THREE.MeshBasicMaterial[] } {
  const r = rng(20261212);
  const group = new THREE.Group();
  group.name = "clouds";
  const mats: THREE.MeshBasicMaterial[] = [];
  const litMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 0.96 });
  const shadeMat = new THREE.MeshBasicMaterial({ color: 0xbccdf0, fog: false, transparent: true, opacity: 0.96 });
  mats.push(litMat, shadeMat);
  const puff = new THREE.SphereGeometry(1, 18, 12);
  for (let i = 0; i < 15; i++) {
    const cloud = new THREE.Group();
    const n = 4 + Math.floor(r() * 4);
    const base = 7 + r() * 11;
    for (let j = 0; j < n; j++) {
      const s = base * (0.55 + r() * 0.6);
      const top = new THREE.Mesh(puff, litMat);
      top.scale.set(s * 1.5, s * 0.52, s);
      top.position.set((j - n / 2) * base * 0.95 + (r() - 0.5) * 4, (r() - 0.5) * 2.2, (r() - 0.5) * 5);
      const under = new THREE.Mesh(puff, shadeMat);
      under.scale.set(s * 1.42, s * 0.4, s * 0.94);
      under.position.copy(top.position);
      under.position.y -= s * 0.3;
      cloud.add(under, top);
    }
    const ang = (i / 15) * Math.PI * 2 + r() * 0.5;
    const dist = 190 + r() * 90;
    cloud.position.set(Math.sin(ang) * dist, 46 + r() * 52, -Math.cos(ang) * dist);
    cloud.lookAt(0, cloud.position.y, 0);
    group.add(cloud);
  }
  return { group, mats };
}

// ------------------------------------------------------------------- lights
export type LightsRig = {
  group: THREE.Group;
  /** assign to scene.fog once; update() mutates it in place */
  fog: THREE.Fog;
  /** per frame; frame/shot optional (frame derived from u when omitted).
   *  Pass shotAt(frame).shot so boundaries/place come from shots.ts. */
  update: (u: number, frame?: FrameOrPlaceOrShot, shot?: ShotLike) => void;
  /** current blended preset (mutated by update) — for integration/debug */
  current: LightPreset;
  sunDir: THREE.Vector3;
};

const _ca = new THREE.Color();
const _cb = new THREE.Color();
const blendCol = (a: string, b: string, t: number, out: THREE.Color) =>
  out.copy(_ca.set(a)).lerp(_cb.set(b), t);
const blendC3 = (a: C3, b: C3, t: number): C3 => [
  a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t,
];
const blendNum = (a: number, b: number, t: number) => a + (b - a) * t;
const scaleC3 = (a: C3, k: number): C3 => [a[0] * k, a[1] * k, a[2] * k];

function blendMoments(from: MomentId, to: MomentId, t: number): LightPreset {
  const A = LIGHTS[from];
  if (from === to || t === 0) return { ...A, practical: { ...A.practical } };
  const B = LIGHTS[to];
  if (t === 1) return { ...B, practical: { ...B.practical } };
  const mixHex = (a: string, b: string) => "#" + blendCol(a, b, t, new THREE.Color()).getHexString();
  return {
    az: blendNum(A.az, B.az, t), el: blendNum(A.el, B.el, t),
    lit: blendC3(A.lit, B.lit, t), shade: blendC3(A.shade, B.shade, t), lift: blendC3(A.lift, B.lift, t),
    lambert: blendNum(A.lambert, B.lambert, t), sideK: blendNum(A.sideK, B.sideK, t),
    term: blendNum(A.term, B.term, t), sat: blendNum(A.sat, B.sat, t),
    skyHor: mixHex(A.skyHor, B.skyHor), skyMid: mixHex(A.skyMid, B.skyMid), skyTop: mixHex(A.skyTop, B.skyTop),
    fog: mixHex(A.fog, B.fog), fogNear: blendNum(A.fogNear, B.fogNear, t), fogFar: blendNum(A.fogFar, B.fogFar, t),
    sunDisc: mixHex(A.sunDisc, B.sunDisc), sunGlow: blendNum(A.sunGlow, B.sunGlow, t),
    starK: blendNum(A.starK, B.starK, t),
    cloudLit: mixHex(A.cloudLit, B.cloudLit), cloudShade: mixHex(A.cloudShade, B.cloudShade),
    cloudK: blendNum(A.cloudK, B.cloudK, t),
    sunCol: mixHex(A.sunCol, B.sunCol), sunI: blendNum(A.sunI, B.sunI, t),
    hemiSky: mixHex(A.hemiSky, B.hemiSky), hemiGround: mixHex(A.hemiGround, B.hemiGround),
    hemiI: blendNum(A.hemiI, B.hemiI, t),
    fillCol: mixHex(A.fillCol, B.fillCol), fillI: blendNum(A.fillI, B.fillI, t),
    practical: {
      col: mixHex(A.practical.col, B.practical.col),
      i: blendNum(A.practical.i, B.practical.i, t),
      dist: blendNum(A.practical.dist, B.practical.dist, t),
      dx: blendNum(A.practical.dx, B.practical.dx, t),
      dy: blendNum(A.practical.dy, B.practical.dy, t),
      dz: blendNum(A.practical.dz, B.practical.dz, t),
    },
    flicker: blendNum(A.flicker, B.flicker, t),
    blob: mixHex(A.blob, B.blob), blobK: blendNum(A.blobK, B.blobK, t),
    bias: blendNum(A.bias, B.bias, t), normalBias: blendNum(A.normalBias, B.normalBias, t),
  };
}

const driftAt = (d0: LightDrift, d1: LightDrift, t: number): Required<LightDrift> => {
  const g = (k: keyof LightDrift, def: number) => blendNum(d0[k] ?? def, d1[k] ?? def, t);
  return {
    az: g("az", 0), el: g("el", 0), hemiK: g("hemiK", 1), sunK: g("sunK", 1),
    litK: g("litK", 1), shadeK: g("shadeK", 1), star: g("star", 0), glowK: g("glowK", 1),
  };
};

/** deterministic flame/lamp flicker in [-1, 1], pure function of frame */
export const flickerAt = (frame: number): number =>
  Math.sin(frame * 0.9) * 0.45 + Math.sin(frame * 2.37 + 1.7) * 0.35 + Math.sin(frame * 5.1 + 0.4) * 0.2;

/** blended preset for a frame (shot schedule + drift; flicker NOT applied
 *  here — the rig applies it so presetAt stays a clean moment sample) */
export function presetAt(u: number, frame?: FrameOrPlaceOrShot, shot?: ShotLike): LightPreset {
  const s = lightScheduleAtU(u, frame, shot);
  const p = blendMoments(s.from, s.to, s.t01);
  const d = driftAt(s.drift0, s.drift1, s.t01);
  p.az += d.az; p.el += d.el;
  p.hemiI *= d.hemiK; p.sunI *= d.sunK;
  p.lit = scaleC3(p.lit, d.litK); p.shade = scaleC3(p.shade, d.shadeK);
  p.starK = Math.min(1.15, Math.max(0, p.starK + d.star));
  p.sunGlow *= d.glowK;
  return p;
}

/** preset for a place's default moment (debug / stills) */
export const presetForPlace = (place: PlaceId): LightPreset =>
  ({ ...LIGHTS[PLACE_MOMENT[place]], practical: { ...LIGHTS[PLACE_MOMENT[place]].practical } });

export function makeLights(): LightsRig {
  const group = new THREE.Group();
  group.name = "zhangheng-lights";

  const sun = new THREE.DirectionalLight(0xfff3da, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  // ortho box follows the active place (hard cut = box jumps with the set)
  // so 2048px stays crisp on one enclosed set instead of the whole row.
  sun.shadow.camera.left = -17;
  sun.shadow.camera.right = 17;
  sun.shadow.camera.top = 17;
  sun.shadow.camera.bottom = -17;
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 260;
  sun.shadow.radius = 3;
  group.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(0xe2ecf4, 0xbdaa86, 1.4);
  group.add(hemi);
  // Camera-side fill, colour/strength per moment: cool daylight bounce in
  // the workshop, blue sky fill at night, warm lamp bounce on the terrace.
  // paintedMaterial ignores it (its shade term does this in-shader); this
  // lifts env Lambert camera-facing walls. Position set per place below.
  const fill = new THREE.DirectionalLight(0xcdd8e8, 0.4);
  group.add(fill, fill.target);

  // One practical point light per moment (forge / lanterns / lamps),
  // shadow off (cube shadow too dear), distance-limited. Characters'
  // two-tone shader only reads directional light 0, so their warmth comes
  // from the preset lit/shade; this lights the env set around them.
  const practical = new THREE.PointLight(0xff9a3c, 0, 11, 1.8);
  practical.castShadow = false;
  group.add(practical);

  const skyUniforms = {
    uHor: { value: new THREE.Color() }, uMid: { value: new THREE.Color() },
    uTop: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunCol: { value: new THREE.Color() }, uGlow: { value: 0.4 }, uStars: { value: 0 },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(420, 40, 24),
    new THREE.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms: skyUniforms,
      side: THREE.BackSide, depthWrite: false, fog: false,
    }),
  );
  sky.name = "skyDome";
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  group.add(sky);

  const clouds = makeClouds();
  group.add(clouds.group);

  const fog = new THREE.Fog(new THREE.Color(LIGHTS.terraceNight.fog), 36, 320);
  const sunDir = new THREE.Vector3(0, 1, 0);
  let current = presetAt(0, 0);

  const update = (u: number, frame?: FrameOrPlaceOrShot, shot?: ShotLike) => {
    const f = typeof frame === "number" ? frame : Math.round(Math.min(1, Math.max(0, u)) * 1770);
    const sched = lightScheduleAtU(u, f, shot);
    const p = presetAt(u, f, shot);
    current = p;
    const az = THREE.MathUtils.degToRad(p.az);
    const el = THREE.MathUtils.degToRad(p.el);
    sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    // rig sits on the active place anchor; hard cut moves it with the set
    const cx = PLACE_X[sched.place];
    sun.target.position.set(cx, 0, -3);
    sun.position.copy(sunDir).multiplyScalar(120).add(sun.target.position);
    fill.target.position.set(cx, 1.2, -3);
    fill.position.set(cx - Math.sin(az) * 40, 26, 46);
    sky.position.x = cx;
    clouds.group.position.x = cx;
    const flick = 1 + p.flicker * flickerAt(f);
    sun.color.set(p.sunCol);
    sun.intensity = p.sunI * (p.flicker > 0 ? 1 + (flick - 1) * 0.35 : 1);
    sun.shadow.bias = p.bias;
    sun.shadow.normalBias = p.normalBias;
    hemi.color.set(p.hemiSky);
    hemi.groundColor.set(p.hemiGround);
    hemi.intensity = p.hemiI;
    fill.color.set(p.fillCol);
    fill.intensity = p.fillI;
    practical.color.set(p.practical.col);
    practical.intensity = p.practical.i * flick;
    practical.distance = p.practical.dist;
    practical.position.set(cx + p.practical.dx, p.practical.dy, p.practical.dz);
    practical.visible = p.practical.i > 0.01;

    // two-tone uniforms shared by every paintedMaterial (+ env sync):
    // lit carries a whisper of the flicker so faces breathe with the fire
    const litK = p.flicker > 0 ? 1 + (flick - 1) * 0.5 : 1;
    PAINT_LIGHT.uSunDir.value.copy(sunDir);
    PAINT_LIGHT.uLitCol.value.set(p.lit[0] * litK, p.lit[1] * litK, p.lit[2] * litK);
    PAINT_LIGHT.uShadeCol.value.set(...p.shade);
    PAINT_LIGHT.uShadeLift.value.set(...p.lift);
    PAINT_LIGHT.uLambert.value = p.lambert;
    PAINT_LIGHT.uSideK.value = p.sideK;
    PAINT_LIGHT.uTerm.value = p.term;
    PAINT_LIGHT.uSat.value = p.sat;
    // environment twoTone sync (paint.ts ENV_TWOTONE): warm = lit family,
    // cool = shade family, normalised toward the env shader's old fixed
    // values (warm ~1.15/1.05/0.9, cool ~0.64/0.7/0.92 at palace morning)
    ENV_TWOTONE.uWarm.value.setRGB(
      Math.min(1.6, p.lit[0] * 0.86 * litK),
      Math.min(1.6, p.lit[1] * 0.8 * litK),
      Math.min(1.6, p.lit[2] * 0.74 * litK),
    );
    ENV_TWOTONE.uCool.value.setRGB(
      Math.min(1.3, p.shade[0] * 1.45 + 0.08),
      Math.min(1.3, p.shade[1] * 1.42 + 0.08),
      Math.min(1.3, p.shade[2] * 1.55 + 0.1),
    );

    // sky + fog written as untone(on-screen target); fog colour = horizon family
    untone(p.skyHor, skyUniforms.uHor.value);
    untone(p.skyMid, skyUniforms.uMid.value);
    untone(p.skyTop, skyUniforms.uTop.value);
    untone(p.sunDisc, skyUniforms.uSunCol.value);
    skyUniforms.uSunDir.value.copy(sunDir);
    skyUniforms.uGlow.value = p.sunGlow;
    skyUniforms.uStars.value = p.starK;
    untone(p.fog, fog.color);
    fog.near = p.fogNear;
    fog.far = p.fogFar;

    clouds.mats[0].color.copy(untone(p.cloudLit));
    clouds.mats[1].color.copy(untone(p.cloudShade));
    clouds.mats[0].opacity = clouds.mats[1].opacity = 0.96 * Math.min(1, p.cloudK + 0.15);
    clouds.group.visible = p.cloudK > 0.05;

    for (const b of liveBlobs) {
      b.color.set(p.blob);
      b.opacity = p.blobK;
    }
  };
  update(0, 0);
  return {
    group, fog, update, sunDir,
    get current() { return current; },
  };
}

// palette re-export so integration imports colours from one place
export { PALETTE };
