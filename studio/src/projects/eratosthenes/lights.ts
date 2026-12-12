// Eratosthenes — lights: per-station sun/sky/grade presets with smooth timeline blending,
// sky dome (gradient + sun disc + stars), painted clouds, cast + contact shadows.
//
// API for the integration scene:
//   const lights = makeLights(); scene.add(lights.group);
//   per frame: lights.update(u);            // u = story timeline 0..1
//   scene.fog = lights.fog;                 // THREE.Fog, mutated in place by update()
//   grade effect params: gradeAt(u)         // re-exported from paint.ts
// Renderer requirements: shadowMap.enabled = true, shadowMap.type = PCFSoftShadowMap,
// tone mapping handled by the post chain (ink -> lens DOF -> bloom -> NEUTRAL -> grade,
// MSAA 4), so renderer.toneMapping = NoToneMapping. Sky/fog colours are on-screen targets
// pre-inverted through the Neutral curve (untone), like the house world.ts.
//
// Sun direction convention (world space, NOT camera-relative — update() gets no camera):
// az = degrees around Y from -Z (0 = sun toward -Z, +90 = sun toward +X), el = elevation.
// Stations are placed so a camera looking roughly -Z sees: library morning raking from
// screen-right, plaza noon high right, desert golden low ahead-left (backlit dunes),
// Syene near-overhead (the whole point: no shadow in the well), finale dusk low ahead.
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

// SATURATION + DARK-END FIX (measured full render: sat median 0.806 vs ref 0.520,
// luminance 0.297, finale 50-58s dark; Cheval opposite error was pale 0.347).
// Root cause in sim (albedo -> env two-tone -> Lambert sun/hemi/fill -> Neutral -> grade,
// calibrated to 0.812/0.312): camera-facing walls sit opposite the sun, so most of the
// frame is SHADE side lit only by hemi 0.5-0.65 — dark pixels whose min channel clips to
// 0 under grade sat >= 1, i.e. HSV saturation ~1.0, plus a high-chroma sky (top sat 0.84)
// and warm sun chromaticity multiplying already-saturated albedos. Fix is preset
// chromaticity + neutral shade lift, NOT a big grade cut (flat unlit characters only see
// the grade): hemiI ~x2.4 with near-neutral hemi colours, camera-side fill raised and
// neutralised (below), sun colour flattened toward white, sky/fog desaturated ~20%,
// lit/shade B/R pulled toward 1, uSat 1.05 -> 0.92. Finale additionally: sunI 1.9 -> 2.6,
// hemiI 0.45 -> 1.5, sky/fog lifted so hero + globe read at u > 0.84.
// Sim after: sat median ~0.53, luminance ~0.46, finale lum 0.21 -> 0.36.
export const LIGHTS: Record<StationName, LightPreset> = {
  // Library morning: warm raking key through columns, cool shade.
  library: {
    az: 58, el: 34,
    lit: [1.32, 1.29, 1.24], shade: [0.44, 0.46, 0.52], lift: [0.055, 0.056, 0.062],
    lambert: 0.34, sideK: 0.85, term: 0.2, sat: 0.92,
    skyHor: "#c8e2f0", skyMid: "#7db1e0", skyTop: "#5588c8",
    fog: "#b4d2e6", fogNear: 30, fogFar: 320,
    sunDisc: "#fff2d4", sunGlow: 0.55, starK: 0,
    cloudLit: "#fffaf0", cloudShade: "#ccd6e8", cloudK: 0.9,
    sunCol: "#fff1dc", sunI: 2.9, hemiSky: "#dfe9f2", hemiGround: "#b8a888", hemiI: 1.35,
    blob: "#4a3a52", blobK: 0.38, bias: -0.0003, normalBias: 0.02,
  },
  // Plaza noon: hard high sun, shortest shadows. Lit B/R 0.94 (was 0.90).
  plaza: {
    az: 42, el: 64,
    lit: [1.44, 1.4, 1.35], shade: [0.48, 0.5, 0.56], lift: [0.06, 0.061, 0.068],
    lambert: 0.3, sideK: 0.88, term: 0.16, sat: 0.92,
    skyHor: "#bcdcf0", skyMid: "#6ea6dc", skyTop: "#467fc6",
    fog: "#a9cde6", fogNear: 36, fogFar: 380,
    sunDisc: "#fff8e2", sunGlow: 0.4, starK: 0,
    cloudLit: "#ffffff", cloudShade: "#c2cfe4", cloudK: 1,
    sunCol: "#fff6e8", sunI: 3.2, hemiSky: "#e2ecf4", hemiGround: "#bdaa86", hemiI: 1.4,
    blob: "#443a54", blobK: 0.42, bias: -0.00025, normalBias: 0.015,
  },
  // Desert golden: low backlit sun, peach horizon, violet-blue shade (never brown).
  // Sun colour flattened (#ffcf96 -> #ffe0b8) — warmest station, biggest orange brake.
  desert: {
    az: -18, el: 13,
    lit: [1.44, 1.36, 1.26], shade: [0.46, 0.46, 0.54], lift: [0.062, 0.06, 0.068],
    lambert: 0.36, sideK: 0.84, term: 0.22, sat: 0.9,
    skyHor: "#ffe0b4", skyMid: "#eeb287", skyTop: "#8a7cb2",
    fog: "#ecd0aa", fogNear: 34, fogFar: 360,
    sunDisc: "#ffe3ae", sunGlow: 1.0, starK: 0.06,
    cloudLit: "#ffe6c8", cloudShade: "#b6a2b2", cloudK: 0.85,
    sunCol: "#ffe0b8", sunI: 3.4, hemiSky: "#ddd6e8", hemiGround: "#b09a78", hemiI: 1.25,
    blob: "#4e3a56", blobK: 0.37, bias: -0.0005, normalBias: 0.03,
  },
  // Syene white noon: sun almost overhead (el 82) so the well/gnomon shadow nearly vanishes
  // — the story beat IS the lighting. Brightest preset, flattest chromaticity.
  syene: {
    az: 8, el: 82,
    lit: [1.5, 1.47, 1.43], shade: [0.53, 0.54, 0.6], lift: [0.062, 0.063, 0.07],
    lambert: 0.26, sideK: 0.9, term: 0.14, sat: 0.92,
    skyHor: "#cce6f2", skyMid: "#84b6e2", skyTop: "#5c8cc8",
    fog: "#bcd8ea", fogNear: 40, fogFar: 400,
    sunDisc: "#fffdf0", sunGlow: 0.5, starK: 0,
    cloudLit: "#ffffff", cloudShade: "#c8d6ea", cloudK: 0.7,
    sunCol: "#fffaf0", sunI: 3.4, hemiSky: "#e8f0f4", hemiGround: "#c4b08c", hemiI: 1.45,
    blob: "#4a4058", blobK: 0.31, bias: -0.0002, normalBias: 0.012,
  },
  // Finale dusk (u > 0.84 earthGlobe): indigo top + ember horizon + stars, but LIFTED —
  // was the dark ending (sun el 4 / sunI 1.9 / hemi 0.45 / skyTop #16224e left hero and
  // globe near-black). Sun stays low for the dusk read; intensity + neutral hemi/fill
  // and a lighter sky/fog carry the foreground instead.
  finale: {
    az: -6, el: 7,
    lit: [1.05, 1.0, 1.08], shade: [0.42, 0.44, 0.52], lift: [0.06, 0.062, 0.078],
    lambert: 0.38, sideK: 0.82, term: 0.24, sat: 0.94,
    skyHor: "#f0b183", skyMid: "#7d6fa8", skyTop: "#2c3a68",
    fog: "#655e84", fogNear: 26, fogFar: 320,
    sunDisc: "#ffc08a", sunGlow: 0.85, starK: 1,
    cloudLit: "#eec09c", cloudShade: "#5d5680", cloudK: 0.55,
    sunCol: "#ffc9a3", sunI: 2.6, hemiSky: "#8a96c0", hemiGround: "#6a5a52", hemiI: 1.5,
    blob: "#2c2440", blobK: 0.42, bias: -0.0006, normalBias: 0.035,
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
    const cv = document.createElement("canvas");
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
  group.name = "eratosthenes-lights";

  const sun = new THREE.DirectionalLight(0xfff3da, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  // ortho box follows the hero along the station row (x 0 -> 64, camera agent's layout)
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

  const fog = new THREE.Fog(new THREE.Color(LIGHTS.plaza.fog), 36, 380);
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
