// Zhang Heng — lights: per-place / per-moment sun-sky-grade presets driven
// by the 24-shot schedule (paint.ts SHOT_LIGHTS, REDESIGN_SHOTS/PLACES).
//   const lights = makeLights(); scene.add(lights.group);
//   per frame: lights.update(u, frame, shotAt(frame).shot)  // frame/shot optional
//   scene.fog = lights.fog;  gradeAt(u, frame, shot)
// Hard cut = light changes exactly on the boundary frame (no cross-shot
// blend); inside a shot the preset blends/drifts smoothly (smoothstep t01).
// Moments: palace morning -> later, workshop forge (warm, flicker),
// jarHall dusk -> lantern night (drop: light frozen) -> afternoon,
// market morning, westGate dawn, terrace night (stars/moon).
// v3 bright-cinematic pass (v2 mean luminance 0.268, workshop/corridor
// murky): the key moves to a front-side 3/4 position in most moments
// (|az| > 90 = sun on the camera side of the set, entering the open
// dollhouse side) so faces are modelled, not shade-side silhouettes;
// dusk/dawn/terrace keep a back-side key for the visible disc/rim and
// get their face exposure from a raised shade floor instead. Shade
// floors, lift, hemi, camera fill, practicals and sky/fog all rise;
// lit barely moves and saturation ticks up, so contrast compresses
// from ~3.5:1 to ~2.2:1 without washing out. Shadow intensity < 1
// (three r176 LightShadow.intensity) is the bounce cheat: roofs and
// corridor walls leak a controlled fraction of the key, which lifts
// interiors and — via paintedMaterial's captured sunVis — characters
// standing in cast shadow. A low ambient + opposite rim directional
// (env Lambert only; painted chars read directional 0) finish the
// separation. Night stays blue and readable, never black.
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
  /** env-only bounce floor (AmbientLight, fillCol) + opposite rim key */
  ambI: number; rimI: number;
  /** cast-shadow strength 0..1 — <1 leaks key as bounce (interiors) */
  shadowK: number;
  /** practical point light (forge/lantern/lamp): local offset from place x */
  practical: { col: string; i: number; dist: number; dx: number; dy: number; dz: number };
  /** deterministic flame/lamp flicker amplitude (0 = frozen, e.g. the drop) */
  flicker: number;
  /** contact-blob colour/strength */
  blob: string; blobK: number;
  bias: number; normalBias: number;
};

// Preset discipline (REDESIGN_PLACES §5.1 + Eratosthenes measured fix,
// v3 brightened): far fogNear (no haze inside the room), shade floor
// high enough that a face in cast shadow still reads, saturation
// lives in vermilion / bronze / fire. Night lit stays cooler, shade
// stays blue — but lifted, so the hero ending is readable.
export const LIGHTS: Record<MomentId, LightPreset> = {
  // Palace hall, morning court: front-left 3/4 key through the open
  // side (faces modelled), brazier warmth as practical, corridor
  // walls lifted by shadow-leak bounce + hemi/fill.
  palaceMorning: {
    az: -104, el: 36,
    lit: [1.36, 1.32, 1.26], shade: [0.58, 0.6, 0.66], lift: [0.075, 0.076, 0.084],
    lambert: 0.27, sideK: 0.94, term: 0.14, sat: 0.97,
    skyHor: "#d8eaf2", skyMid: "#9fc3d8", skyTop: "#6d9cbc",
    fog: "#c7d9e2", fogNear: 58, fogFar: 360,
    sunDisc: "#fff2d4", sunGlow: 0.5, starK: 0,
    cloudLit: "#fffaf0", cloudShade: "#c4d2e0", cloudK: 0.7,
    sunCol: "#fff1dc", sunI: 3.0, hemiSky: "#e6eff4", hemiGround: "#bdaa86", hemiI: 1.15,
    fillCol: "#e8ddc8", fillI: 0.78, ambI: 0.30, rimI: 0.55, shadowK: 0.44,
    practical: { col: "#ffb066", i: 20, dist: 13, dx: 0, dy: 3.4, dz: -4.5 },
    flicker: 0.02,
    blob: "#4a4258", blobK: 0.36, bias: -0.0003, normalBias: 0.02,
  },
  // Palace revisited (shot 20): later, flatter, humbler — higher sun,
  // lifted shade, less contrast so bowed heads read without drama.
  palaceLater: {
    az: -98, el: 48,
    lit: [1.32, 1.29, 1.24], shade: [0.62, 0.64, 0.69], lift: [0.08, 0.081, 0.088],
    lambert: 0.25, sideK: 0.95, term: 0.13, sat: 0.95,
    skyHor: "#dcecf4", skyMid: "#a2c2d6", skyTop: "#729cba",
    fog: "#cbdae4", fogNear: 60, fogFar: 370,
    sunDisc: "#fff4da", sunGlow: 0.44, starK: 0,
    cloudLit: "#fffaf0", cloudShade: "#c8d4e0", cloudK: 0.75,
    sunCol: "#fff3e0", sunI: 3.0, hemiSky: "#eaf1f5", hemiGround: "#c2b28e", hemiI: 1.25,
    fillCol: "#e8e8e0", fillI: 0.78, ambI: 0.30, rimI: 0.5, shadowK: 0.46,
    practical: { col: "#ffb066", i: 10, dist: 11, dx: 0, dy: 3.4, dz: -4.5 },
    flicker: 0.015,
    blob: "#4e465c", blobK: 0.34, bias: -0.00028, normalBias: 0.018,
  },
  // Bronze workshop: forge warmth stays the identity, but the room is
  // no longer the darkest set — front-left warm key (forge bounce),
  // cool daylight fill from the door side, strong practical pool,
  // gentle flicker so faces breathe without strobing.
  workshopForge: {
    az: -108, el: 30,
    lit: [1.40, 1.23, 1.00], shade: [0.58, 0.54, 0.52], lift: [0.075, 0.07, 0.065],
    lambert: 0.3, sideK: 0.92, term: 0.15, sat: 1.0,
    skyHor: "#b6beb8", skyMid: "#7d8f96", skyTop: "#526672",
    fog: "#7d6c58", fogNear: 56, fogFar: 260,
    sunDisc: "#ffd9a0", sunGlow: 0.3, starK: 0,
    cloudLit: "#d8cbb2", cloudShade: "#8a847c", cloudK: 0.45,
    sunCol: "#ffc79a", sunI: 2.85, hemiSky: "#a8b2b2", hemiGround: "#7a5c3e", hemiI: 1.25,
    fillCol: "#c3d2dc", fillI: 0.85, ambI: 0.32, rimI: 1.05, shadowK: 0.36,
    practical: { col: "#ff8a3c", i: 22, dist: 11, dx: -3.05, dy: 1.05, dz: -3.0 },
    flicker: 0.04,
    blob: "#382c3a", blobK: 0.4, bias: -0.0004, normalBias: 0.025,
  },
  // Jar hall at dusk (shot 9, into 10): last ember through terrace
  // doors — back-left key kept so the disc/halo stays in frame;
  // faces carry on the raised blue shade floor + fill. First stars.
  jarDusk: {
    az: -62, el: 15,
    lit: [1.4, 1.22, 1.02], shade: [0.54, 0.56, 0.66], lift: [0.07, 0.072, 0.086],
    lambert: 0.3, sideK: 0.93, term: 0.15, sat: 0.98,
    skyHor: "#f2cd9e", skyMid: "#93a5c4", skyTop: "#465a84",
    fog: "#a8a4b4", fogNear: 56, fogFar: 350,
    sunDisc: "#ffc98e", sunGlow: 0.95, starK: 0.25,
    cloudLit: "#f2d2aa", cloudShade: "#848ab0", cloudK: 0.55,
    sunCol: "#ffc088", sunI: 2.55, hemiSky: "#b2c0d8", hemiGround: "#847052", hemiI: 0.95,
    fillCol: "#bccce2", fillI: 0.68, ambI: 0.30, rimI: 1.00, shadowK: 0.55,
    practical: { col: "#ffa050", i: 22, dist: 13, dx: 1.6, dy: 3.4, dz: 0.6 },
    flicker: 0.02,
    blob: "#3c3450", blobK: 0.4, bias: -0.00045, normalBias: 0.028,
  },
  // Jar hall lantern night (shots 10-12): warm lantern key from
  // front-left above (hanging lanterns camera-side), blue shade
  // lifted so the drop reads on faces, stars through the doors.
  // Flicker 0 — the drop plays in frozen light; the wonder is that
  // nothing changes but the ball.
  jarLanternNight: {
    az: -100, el: 44,
    lit: [1.44, 1.22, 0.94], shade: [0.52, 0.54, 0.66], lift: [0.066, 0.07, 0.088],
    lambert: 0.3, sideK: 0.93, term: 0.14, sat: 1.0,
    skyHor: "#7282a8", skyMid: "#42527a", skyTop: "#223254",
    fog: "#4c5872", fogNear: 56, fogFar: 330,
    sunDisc: "#e8eef8", sunGlow: 0.26, starK: 0.9,
    cloudLit: "#9aa4c2", cloudShade: "#525e80", cloudK: 0.24,
    sunCol: "#ffb877", sunI: 2.75, hemiSky: "#7286ac", hemiGround: "#574a38", hemiI: 1.00,
    fillCol: "#9db2d4", fillI: 0.75, ambI: 0.34, rimI: 1.15, shadowK: 0.55,
    practical: { col: "#ff9a3c", i: 26, dist: 15, dx: 2.2, dy: 2.4, dz: 1.6 },
    flicker: 0,
    blob: "#2a2440", blobK: 0.4, bias: -0.0004, normalBias: 0.025,
  },
  // Jar hall afternoon (shots 15, 19): bright, flat, still proof
  // light — front-right key (side switch preserved), shade lifted,
  // empty jaw clearly readable.
  jarAfternoon: {
    az: 104, el: 50,
    lit: [1.46, 1.42, 1.35], shade: [0.62, 0.64, 0.68], lift: [0.078, 0.079, 0.086],
    lambert: 0.25, sideK: 0.95, term: 0.13, sat: 0.96,
    skyHor: "#dceef6", skyMid: "#98c2dc", skyTop: "#6896c0",
    fog: "#cde0ea", fogNear: 62, fogFar: 390,
    sunDisc: "#fff6de", sunGlow: 0.44, starK: 0,
    cloudLit: "#ffffff", cloudShade: "#c8d6e4", cloudK: 0.8,
    sunCol: "#fff2da", sunI: 3.25, hemiSky: "#ecf2f5", hemiGround: "#c6b48e", hemiI: 1.22,
    fillCol: "#ece8d8", fillI: 0.6, ambI: 0.2, rimI: 0.75, shadowK: 0.62,
    practical: { col: "#ffb066", i: 6, dist: 10, dx: 0, dy: 3.6, dz: -6.2 },
    flicker: 0,
    blob: "#4e465c", blobK: 0.32, bias: -0.00026, normalBias: 0.016,
  },
  // Market next morning: clear calm after the night — brightest
  // exterior, front-left key, banners still, steady tea stream;
  // fog far (band chowk, no distance haze).
  marketMorning: {
    az: -106, el: 42,
    lit: [1.44, 1.39, 1.32], shade: [0.6, 0.62, 0.68], lift: [0.076, 0.077, 0.084],
    lambert: 0.27, sideK: 0.94, term: 0.14, sat: 0.98,
    skyHor: "#d9edf4", skyMid: "#92bcd9", skyTop: "#608ebd",
    fog: "#c9dde7", fogNear: 62, fogFar: 390,
    sunDisc: "#fff4d8", sunGlow: 0.48, starK: 0,
    cloudLit: "#fffaf0", cloudShade: "#c0d0e2", cloudK: 0.9,
    sunCol: "#fff2dc", sunI: 3.3, hemiSky: "#e8f0f4", hemiGround: "#c6b48e", hemiI: 1.4,
    fillCol: "#dce6ee", fillI: 0.66, ambI: 0.2, rimI: 0.55, shadowK: 0.68,
    practical: { col: "#ffb066", i: 0, dist: 8, dx: 0, dy: 3, dz: -3 },
    flicker: 0,
    blob: "#4c425c", blobK: 0.34, bias: -0.00028, normalBias: 0.018,
  },
  // West gate dawn: low rose sun behind the messenger (screen-left,
  // disc in frame), ember horizon, last stars fading, long shadows
  // across the road — face exposure from shade floor + fill/rim.
  westGateDawn: {
    az: -68, el: 13,
    lit: [1.44, 1.26, 1.1], shade: [0.56, 0.58, 0.68], lift: [0.074, 0.076, 0.09],
    lambert: 0.3, sideK: 0.93, term: 0.15, sat: 1.0,
    skyHor: "#f8cf9e", skyMid: "#9dadd0", skyTop: "#465a84",
    fog: "#bdb4bc", fogNear: 48, fogFar: 360,
    sunDisc: "#ffd09a", sunGlow: 1.05, starK: 0.3,
    cloudLit: "#f8dab2", cloudShade: "#8a90b2", cloudK: 0.65,
    sunCol: "#ffc890", sunI: 3.1, hemiSky: "#c0cadf", hemiGround: "#968468", hemiI: 1.15,
    fillCol: "#c2cfe4", fillI: 0.84, ambI: 0.34, rimI: 0.75, shadowK: 0.58,
    practical: { col: "#ffa050", i: 10, dist: 11, dx: 2.4, dy: 2.2, dz: -3 },
    flicker: 0.02,
    blob: "#403856", blobK: 0.38, bias: -0.0005, normalBias: 0.03,
  },
  // Observatory terrace night (shots 1, 21-24) — hero ending: moon
  // key back-right for rim + visible disc, blue-hour sky (readable,
  // not black), starK 1, warm lamp practical + warm camera fill so
  // faces glow against the blue, city below in lifted fog.
  terraceNight: {
    az: 56, el: 34,
    lit: [1.08, 1.18, 1.38], shade: [0.48, 0.54, 0.7], lift: [0.06, 0.068, 0.09],
    lambert: 0.29, sideK: 0.93, term: 0.14, sat: 0.96,
    skyHor: "#5f739e", skyMid: "#384c74", skyTop: "#1a2a4c",
    fog: "#425273", fogNear: 50, fogFar: 350,
    sunDisc: "#f2f5fc", sunGlow: 0.34, starK: 1,
    cloudLit: "#9aa8c8", cloudShade: "#4a5878", cloudK: 0.26,
    sunCol: "#d2e0f6", sunI: 2.80, hemiSky: "#6a7ea6", hemiGround: "#453f3a", hemiI: 1.05,
    fillCol: "#ffb877", fillI: 0.72, ambI: 0.30, rimI: 1.25, shadowK: 0.56,
    practical: { col: "#ff9a3c", i: 32, dist: 14, dx: -1.8, dy: 1.6, dz: -4.5 },
    flicker: 0.025,
    blob: "#221e38", blobK: 0.4, bias: -0.0004, normalBias: 0.025,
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
  col = mix(col, uHor * 1.02, smoothstep(0.0, -0.25, e)); // below horizon: fog colour family, never a dark band
  float sd = dot(d, normalize(uSunDir));
  // sun disc (HDR > 1 so bloom catches it) + warm halo
  col += uSunCol * uGlow * (pow(max(sd, 0.0), 220.0) * 1.6 + pow(max(sd, 0.0), 18.0) * 0.34);
  col += uSunCol * smoothstep(0.9993, 0.9997, sd) * 2.4;
  // stars: hash cells on the dome, only high + only at finale (uStars)
  if (uStars > 0.003 && e > 0.08) {
    vec3 cell = floor(d * 160.0);
    float h = hash(cell);
    float star = step(0.9975, h) * (0.55 + 0.45 * fract(h * 91.7));
    col += vec3(0.9, 0.94, 1.0) * star * uStars * smoothstep(0.08, 0.4, e) * 1.9;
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
    ambI: blendNum(A.ambI, B.ambI, t), rimI: blendNum(A.rimI, B.rimI, t),
    shadowK: blendNum(A.shadowK, B.shadowK, t),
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
  sun.shadow.radius = 4;
  group.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(0xe2ecf4, 0xbdaa86, 1.4);
  group.add(hemi);
  // Bounce floor for env Lambert (painted chars zero indirectDiffuse,
  // so their floor is the preset shade/lift instead). Keeps corridor
  // walls and night props readable without flattening the key.
  const amb = new THREE.AmbientLight(0xe8ddc8, 0.22);
  group.add(amb);
  // Opposite rim/back directional (env only, added after the sun so
  // paintedMaterial's directionalLights[0] stays the key): separates
  // props/rooflines from the backdrop, warm at night, cool by day.
  const rim = new THREE.DirectionalLight(0xfff3da, 0.55);
  group.add(rim, rim.target);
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
  const practical = new THREE.PointLight(0xff9a3c, 0, 11, 1.55);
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
    // rim from behind/above the set, opposite the key azimuth
    rim.target.position.set(cx, 1.4, -3);
    rim.position.set(cx - Math.sin(az) * 55, 34, -3 + Math.cos(az) * 55);
    sky.position.x = cx;
    clouds.group.position.x = cx;
    const flick = 1 + p.flicker * flickerAt(f);
    sun.color.set(p.sunCol);
    sun.intensity = p.sunI * (p.flicker > 0 ? 1 + (flick - 1) * 0.35 : 1);
    sun.shadow.bias = p.bias;
    sun.shadow.normalBias = p.normalBias;
    // <1 = controlled key leak through roofs/walls (bounce); also
    // lifts paintedMaterial's captured sunVis in cast shadow.
    sun.shadow.intensity = p.shadowK;
    hemi.color.set(p.hemiSky);
    hemi.groundColor.set(p.hemiGround);
    hemi.intensity = p.hemiI;
    fill.color.set(p.fillCol);
    fill.intensity = p.fillI;
    amb.color.set(p.fillCol);
    amb.intensity = p.ambI;
    rim.color.set(p.sunCol);
    rim.intensity = p.rimI;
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
      Math.min(1.6, p.lit[0] * 0.9 * litK),
      Math.min(1.6, p.lit[1] * 0.84 * litK),
      Math.min(1.6, p.lit[2] * 0.78 * litK),
    );
    // cool factor trimmed vs v2: shade floors rose, so 1.28x keeps
    // env modelling contrast while still lifting night/interior walls
    ENV_TWOTONE.uCool.value.setRGB(
      Math.min(1.3, p.shade[0] * 1.28 + 0.06),
      Math.min(1.3, p.shade[1] * 1.26 + 0.06),
      Math.min(1.3, p.shade[2] * 1.34 + 0.07),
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
