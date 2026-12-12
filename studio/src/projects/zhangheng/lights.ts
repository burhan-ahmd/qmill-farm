// Zhang Heng — lights: per-station sun/sky/grade presets with smooth timeline
// blending, sky dome (gradient + sun disc + stars), painted clouds, cast +
// contact shadows. Adapted from eratosthenes/lights.ts, SAME API:
//   const lights = makeLights(); scene.add(lights.group);
//   per frame: lights.update(u);  scene.fog = lights.fog;  gradeAt(u)
// Renderer: shadowMap PCFSoft, NoToneMapping (post chain owns tone mapping:
// ink -> lens DOF -> bloom -> NEUTRAL -> grade, MSAA 4). Sky/fog colours are
// on-screen targets pre-inverted through Neutral (untone).
// Sun convention: az = deg around Y from -Z (0 = sun toward -Z, +90 = +X),
// el = elevation. Camera looks roughly -Z at the station row, so:
// palace morning raking from screen-left (ENVIRONMENT_A: sun camera-left),
// workshop lower warm key (furnace glow is a prop practical in environment),
// jarHall near-noon stillness (light must NOT dramatise the ball drop),
// market hard noon, gate low golden west sun behind the messenger + dusk hold.
// Lights owns sky dome + fog; environment.ts deliberately builds no sky.
import * as THREE from "three";
import { PAINT_LIGHT, PALETTE, STATIONS, stationWeights, rng, type StationName } from "./paint";
export { gradeAt, type Grade } from "./paint";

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
  /** three.js lights (for any unpatched Lambert the other agents use) */
  sunCol: string; sunI: number; hemiSky: string; hemiGround: string; hemiI: number;
  /** contact-blob colour/strength */
  blob: string; blobK: number;
  bias: number; normalBias: number;
};

// Preset chromaticity discipline carried from the Eratosthenes measured
// render fix: neutral shade lift (hemi/fill), flattened sun colour,
// desaturated sky/fog — never a deep grade cut (flat characters see only
// the grade). Vermilion/bronze/fire supply the saturation.
export const LIGHTS: Record<StationName, LightPreset> = {
  // Palace court morning: clear, cool ceremony; jar half sun / half eave shade.
  palace: {
    az: -52, el: 36,
    lit: [1.36, 1.32, 1.26], shade: [0.45, 0.47, 0.54], lift: [0.056, 0.057, 0.064],
    lambert: 0.33, sideK: 0.86, term: 0.19, sat: 0.94,
    skyHor: "#cfe3ec", skyMid: "#8fb6cc", skyTop: "#5f8fb4",
    fog: "#bfd4de", fogNear: 34, fogFar: 340,
    sunDisc: "#fff2d4", sunGlow: 0.5, starK: 0,
    cloudLit: "#fffaf0", cloudShade: "#c4d2e0", cloudK: 0.85,
    sunCol: "#fff1dc", sunI: 3.0, hemiSky: "#e2ecf2", hemiGround: "#b8a888", hemiI: 1.35,
    blob: "#463c50", blobK: 0.38, bias: -0.0003, normalBias: 0.02,
  },
  // Bronze workshop: daylight yard + smoky amber shed; furnace practical in env.
  workshop: {
    az: -38, el: 42,
    lit: [1.42, 1.33, 1.2], shade: [0.44, 0.44, 0.5], lift: [0.058, 0.056, 0.06],
    lambert: 0.36, sideK: 0.84, term: 0.21, sat: 0.92,
    skyHor: "#d8e2e2", skyMid: "#93b2c0", skyTop: "#648aa8",
    fog: "#c9c2ae", fogNear: 28, fogFar: 300,
    sunDisc: "#ffeec8", sunGlow: 0.55, starK: 0,
    cloudLit: "#f6ecd8", cloudShade: "#b8b4ac", cloudK: 0.7,
    sunCol: "#ffe6c4", sunI: 2.9, hemiSky: "#dde4e4", hemiGround: "#a8906e", hemiI: 1.3,
    blob: "#40364a", blobK: 0.42, bias: -0.00035, normalBias: 0.022,
  },
  // Jar hall just past noon: brightest, flattest, stillest. Exposure holds
  // through the drop — the wonder is that the light does not change.
  jarHall: {
    az: -14, el: 68,
    lit: [1.46, 1.43, 1.38], shade: [0.5, 0.52, 0.58], lift: [0.062, 0.063, 0.07],
    lambert: 0.28, sideK: 0.89, term: 0.15, sat: 0.94,
    skyHor: "#d2e8f0", skyMid: "#8ab8d4", skyTop: "#5c8cb8",
    fog: "#c2d8e2", fogNear: 38, fogFar: 380,
    sunDisc: "#fff8e2", sunGlow: 0.42, starK: 0,
    cloudLit: "#ffffff", cloudShade: "#c8d6e4", cloudK: 0.75,
    sunCol: "#fff6e8", sunI: 3.3, hemiSky: "#e6eef2", hemiGround: "#c0ac88", hemiI: 1.45,
    blob: "#463e56", blobK: 0.34, bias: -0.00025, normalBias: 0.015,
  },
  // Market early afternoon: hard sun, awning shade bands, glints multiply.
  market: {
    az: -30, el: 54,
    lit: [1.44, 1.39, 1.32], shade: [0.47, 0.49, 0.56], lift: [0.06, 0.061, 0.068],
    lambert: 0.31, sideK: 0.87, term: 0.17, sat: 0.95,
    skyHor: "#cde4ee", skyMid: "#82b2d2", skyTop: "#5484b6",
    fog: "#bcd2de", fogNear: 36, fogFar: 370,
    sunDisc: "#fff4d8", sunGlow: 0.46, starK: 0,
    cloudLit: "#fffaf0", cloudShade: "#c0d0e2", cloudK: 0.9,
    sunCol: "#fff2dc", sunI: 3.25, hemiSky: "#e2ecf2", hemiGround: "#bdaa86", hemiI: 1.4,
    blob: "#443a54", blobK: 0.4, bias: -0.00028, normalBias: 0.018,
  },
  // Gate road golden arrival -> blue-hour finale: low west sun (screen-left,
  // behind messenger), ember horizon, first stars, lifted foreground.
  gate: {
    az: -68, el: 11,
    lit: [1.3, 1.16, 1.06], shade: [0.43, 0.45, 0.55], lift: [0.06, 0.062, 0.078],
    lambert: 0.37, sideK: 0.83, term: 0.23, sat: 0.96,
    skyHor: "#f2bc8a", skyMid: "#93a4c4", skyTop: "#3a4a76",
    fog: "#a8a4b4", fogNear: 30, fogFar: 340,
    sunDisc: "#ffc98e", sunGlow: 0.95, starK: 0.65,
    cloudLit: "#f2cfa4", cloudShade: "#7a7fa0", cloudK: 0.6,
    sunCol: "#ffd2a0", sunI: 3.0, hemiSky: "#aebad2", hemiGround: "#8a7a64", hemiI: 1.45,
    blob: "#342c48", blobK: 0.42, bias: -0.0005, normalBias: 0.03,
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
  update: (u: number) => void;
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

function blendPreset(u: number): LightPreset {
  const w = stationWeights(u);
  const idx = w.map((v, i) => (v > 0 ? i : -1)).filter((i) => i >= 0);
  const A = LIGHTS[STATIONS[idx[0]].name];
  if (idx.length === 1) return { ...A };
  const B = LIGHTS[STATIONS[idx[1]].name];
  const t = w[idx[1]];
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
    blob: mixHex(A.blob, B.blob), blobK: blendNum(A.blobK, B.blobK, t),
    bias: blendNum(A.bias, B.bias, t), normalBias: blendNum(A.normalBias, B.normalBias, t),
  };
}

/** blended preset at u without building the rig (integration/debug) */
export const presetAt = (u: number): LightPreset => blendPreset(u);

export function makeLights(): LightsRig {
  const group = new THREE.Group();
  group.name = "zhangheng-lights";

  const sun = new THREE.DirectionalLight(0xfff3da, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  // ortho box follows the hero along the station row (x 0 palace -> 64 gate)
  // so 2048px stays crisp at every station instead of covering the whole 64 m set.
  sun.shadow.camera.left = -30;
  sun.shadow.camera.right = 30;
  sun.shadow.camera.top = 30;
  sun.shadow.camera.bottom = -30;
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 260;
  sun.shadow.radius = 3;
  group.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(0xe2ecf4, 0xbdaa86, 1.4);
  group.add(hemi);
  // Camera-side fill from opposite the sun: this is the main shade-side lift for the
  // env/character Lambert+Toon materials (paintedMaterial ignores it — its shade term
  // does this job in-shader). Was faint saturated blue 0x8fb0e8 @ 0.35, which left
  // camera-facing walls dark and blue-saturated (measured sat 0.806); now stronger and
  // near-neutral so shade sides lift without adding chroma. Scales with hemiI below.
  const fill = new THREE.DirectionalLight(0xcdd8e8, 0.55);
  fill.position.set(-40, 26, 46);
  group.add(fill);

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

  const fog = new THREE.Fog(new THREE.Color(LIGHTS.palace.fog), 34, 340);
  const sunDir = new THREE.Vector3(0, 1, 0);
  let current = blendPreset(0);

  const update = (u: number) => {
    const p = blendPreset(u);
    current = p;
    const az = THREE.MathUtils.degToRad(p.az);
    const el = THREE.MathUtils.degToRad(p.el);
    sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    // station row x = 0,16,32,48,64 (camera agent); rig travels with the hero
    const w = stationWeights(u);
    const cx = w.reduce((a, v, i) => a + v * i * 16, 0);
    sun.target.position.set(cx, 0, 0);
    sun.position.copy(sunDir).multiplyScalar(120).add(sun.target.position);
    sky.position.x = cx;
    clouds.group.position.x = cx;
    sun.color.set(p.sunCol);
    sun.intensity = p.sunI;
    sun.shadow.bias = p.bias;
    sun.shadow.normalBias = p.normalBias;
    hemi.color.set(p.hemiSky);
    hemi.groundColor.set(p.hemiGround);
    hemi.intensity = p.hemiI;
    fill.intensity = 0.55 * (p.hemiI / 0.6);

    // two-tone uniforms shared by every paintedMaterial
    PAINT_LIGHT.uLitCol.value.set(...p.lit);
    PAINT_LIGHT.uShadeCol.value.set(...p.shade);
    PAINT_LIGHT.uShadeLift.value.set(...p.lift);
    PAINT_LIGHT.uLambert.value = p.lambert;
    PAINT_LIGHT.uSideK.value = p.sideK;
    PAINT_LIGHT.uTerm.value = p.term;
    PAINT_LIGHT.uSat.value = p.sat;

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
  update(0);
  return {
    group, fog, update, sunDir,
    get current() { return current; },
  };
}

// palette re-export so integration imports colours from one place
export { PALETTE };
