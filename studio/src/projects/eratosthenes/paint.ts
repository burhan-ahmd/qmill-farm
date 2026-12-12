// Eratosthenes — paint: saturated ancient-Mediterranean palette, two-tone painted material,
// seeded hand-painted canvas textures, and the per-station colour grade (gradeAt).
//
// Why this file looks the way it does (Cheval post-mortem, QA sat 0.347-0.427 vs ref 0.520;
// then Eratosthenes first full render overshot the OTHER way: sat median 0.806, lum 0.297,
// finale dark). The overshoot was not the grade alone: saturated albedos + high-chroma sky
// + warm sun, with most camera-facing surfaces on the dark shade side where the min
// channel clips to 0 (HSV sat ~1). Correction, in order of leverage:
//   1. Preset chromaticity + neutral shade lift in lights.ts (hemi/fill up ~x2.4 and
//      neutralised, sun/sky flattened) — the main fix, Cheval R4 lesson applied in reverse.
//   2. Albedo chromaticity here: PALETTE desaturated ~18% (HSL s x0.82), uSat 1.06 -> 0.92.
//   3. Grade only nudges DOWN modestly (shadow sat ~0.90, mid 0.96-1.00, high ~1.02) and
//      lifts ky — flat unlit characters see ONLY the grade, so a deep grade cut would
//      pale them while barely touching the shade-clipping that caused 0.806.
// Forward sim calibrated to the measured render predicts sat median ~0.53, lum ~0.46.
// Post chain (integration scene, unchanged house order): ink -> lens DOF -> bloom (thr 1.0)
// -> NEUTRAL tone map -> grade, MSAA 4. Colours below are on-screen targets under Neutral;
// self-lit things (sky/fog) are written through untone() in lights.ts.
import * as THREE from "three";

// ---------------------------------------------------------------- palette
/** On-screen target albedos. Raw HSV saturation in comments; frame-median maths in LIGHTING.md. */
export const PALETTE = {
  skyAzure: "#4383c8", // .66  upper sky / deep water shadow (was #3583d6 .75)
  skyHorizon: "#aed3ea", // .25  only a thin band at the skyline, never a slab
  sandGold: "#d0a55b", // .56  desert / plaza ground in sun (was #dda94e .65)
  sandPale: "#e1cc9d", // .30  paths, Syene well court
  limestone: "#dccca5", // .25  warm temple/library stone (NOT grey-beige)
  marble: "#f2ebdb", // .09  columns, statues — accent area only
  nileTeal: "#228f9b", // .78  river, faience, glazed tile (was #159aa8 .88)
  nileDeep: "#186881", // .81  river troughs
  terracotta: "#b76041", // .65  roofs, pots, brick (was #c45a34 .73)
  lapis: "#3860a8", // .66  painted bands, cloaks, doors (was #2c5cb4 .76)
  palmGreen: "#439557", // .55  palms, papyrus, gardens
  papyrusGreen: "#71a553", // .50
  gold: "#dbaf4d", // .65  finials, trim, sun disc edge
  skinWarm: "#cc8b58", // .57  character skin base
  woodDark: "#745a40", // .45  beams, boats, scroll shelves
  bronze: "#9b896d", // .30  instruments, gnomon
  inkPlum: "#241726", // character ink (house)
} as const;

// ------------------------------------------------------- shared light state
// lights.ts writes these uniforms every update(u); every paintedMaterial shares the SAME
// uniform objects, so one write relights the whole scene (characters + world alike).
export const PAINT_LIGHT = {
  uLitCol: { value: new THREE.Vector3(1.44, 1.4, 1.35) },
  uShadeCol: { value: new THREE.Vector3(0.48, 0.5, 0.56) },
  uShadeLift: { value: new THREE.Vector3(0.06, 0.061, 0.068) },
  uLambert: { value: 0.32 },
  uSideK: { value: 0.86 },
  uTerm: { value: 0.18 },
  uSat: { value: 0.92 }, // albedo saturation around luminance, in-shader (1 = as painted; was 1.06)
};

// Capture real shadow-map visibility inside three's own light loop (directional light 0 =
// the sun, the only shadow caster; three sorts shadow-casting lights first). Same proven
// patch as Cheval's shade.ts — verified against three 0.176 chunk text; if the chunk ever
// changes we fall back to plain Lambert instead of crashing the render.
const LFB = THREE.ShaderChunk.lights_fragment_begin
  .replace(
    "directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]",
    "sunVis = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]",
  )
  .replace("vDirectionalShadowCoord[ i ] ) : 1.0;", "vDirectionalShadowCoord[ i ] ) : 1.0;\n\t\tdirectLight.color *= sunVis;");
const LFB_OK = LFB.includes("directLight.color *= sunVis");

const TWO_TONE = /* glsl */ `
#if NUM_DIR_LIGHTS > 0
{
  vec3 sunV = directionalLights[ 0 ].direction;
  vec3 upV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
  float ndl = max( dot( geometryNormal, sunV ), 0.0 );
  float sunTerm = sunVis * smoothstep( 0.0, uTerm, ndl );
  float skyK = mix( uSideK, 1.0, 0.5 + 0.5 * dot( geometryNormal, upV ) );
  vec3 lit = uLitCol * mix( 1.0, ndl, uLambert );
  vec3 alb = max( mix( vec3( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), diffuseColor.rgb, uSat ), 0.0 );
  reflectedLight.directDiffuse = alb * ( mix( uShadeCol, lit, sunTerm ) * skyK )
    + uShadeLift * LIFT_K * ( 1.0 - sunTerm );
  reflectedLight.indirectDiffuse = vec3( 0.0 );
}
#endif
`;
const DECL =
  "#include <common>\nuniform vec3 uLitCol; uniform vec3 uShadeCol; uniform vec3 uShadeLift;" +
  " uniform float uLambert; uniform float uSideK; uniform float uTerm; uniform float uSat;";

export type PaintedOpts = {
  map?: THREE.Texture | null;
  /** per-material albedo saturation multiplier baked into the colour (default 1) */
  sat?: number;
  /** shade-lift strength for this material (default 1; 0.5 for dark props, 1.4 for pale marble) */
  liftK?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  flatShading?: boolean;
};

/**
 * Two-tone warm-lit / cool-shade toon-ish material for BOTH characters and world.
 * Characters built from real geometry (not cards) get the same sun terminator, cast-shadow
 * darkening and station blend as the set, so nobody floats unlit against a lit background.
 * Requires the directional sun from lights.ts makeLights() in the scene (light index 0).
 */
export function paintedMaterial(color: THREE.ColorRepresentation, opts: PaintedOpts = {}): THREE.MeshLambertMaterial {
  const c = new THREE.Color(color);
  if (opts.sat !== undefined && opts.sat !== 1) {
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    c.setHSL(hsl.h, Math.min(1, hsl.s * opts.sat), hsl.l);
  }
  const m = new THREE.MeshLambertMaterial({
    color: c,
    map: opts.map ?? null,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    flatShading: opts.flatShading ?? false,
  });
  if (!LFB_OK) return m; // plain Lambert fallback; lights.ts still lights it via sun+hemi
  const liftK = opts.liftK ?? 1;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, PAINT_LIGHT);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", DECL + `\n#define LIFT_K ${liftK.toFixed(3)}`)
      .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + TWO_TONE);
  };
  m.customProgramCacheKey = () => "eratPainted_" + liftK.toFixed(3);
  return m;
}

// ------------------------------------------------------------ seeded canvas
/** Deterministic RNG (mulberry32). Same seed -> same texture on every render machine. */
export function rng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const texCache = new Map<string, THREE.CanvasTexture>();
/**
 * Cached hand-painted canvas texture. `draw` receives the 2D context and a seeded RNG.
 * Seams/edges should be painted in as dark tints inside `draw` (house rule: no blank slabs).
 */
export function canvasTexture(
  key: string,
  w: number,
  h: number,
  seed: number,
  draw: (g: CanvasRenderingContext2D, r: () => number) => void,
): THREE.CanvasTexture {
  let t = texCache.get(key);
  if (!t) {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    draw(cv.getContext("2d")!, rng(seed));
    t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    texCache.set(key, t);
  }
  return t;
}
/** clone with its own repeat (shares the image) */
export const repTex = (t: THREE.Texture, x: number, y: number): THREE.Texture => {
  const c = t.clone();
  c.repeat.set(x, y);
  c.needsUpdate = true;
  return c;
};

const pick = <T,>(r: () => number, a: readonly T[]): T => a[Math.floor(r() * a.length) % a.length];
const INK = "rgba(43,32,38,0.85)";
const _jc = new THREE.Color();
const _hsl = { h: 0, s: 0, l: 0 };
/** per-tile colour jitter (lightness/hue/saturation) -> css hex; breaks tiling repetition */
export function jit(r: () => number, hex: string, dv = 0.09, dh = 4, ds = 0.12): string {
  _jc.set(hex).getHSL(_hsl);
  const k = (a: number) => 1 + (r() * 2 - 1) * a;
  _jc.setHSL((_hsl.h + ((r() * 2 - 1) * dh) / 360 + 1) % 1, Math.min(1, _hsl.s * k(ds)), Math.min(0.96, _hsl.l * k(dv)));
  return "#" + _jc.getHexString();
}
/** loose painterly blotches over a base — kills the flat-slab read on any big surface */
function blotch(g: CanvasRenderingContext2D, r: () => number, w: number, h: number, cols: string[], n = 60) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = pick(r, cols);
    g.beginPath();
    g.ellipse(r() * w, r() * h, 24 + r() * 70, 14 + r() * 44, r() * 3, 0, 7);
    g.fill();
  }
}

// ------------------------------------------------------- ancient texture set
/** warm limestone ashlar courses with ink seams (library / temple walls) */
export const limestoneTex = (seed = 11) =>
  canvasTexture("limestone" + seed, 512, 512, seed, (g, r) => {
    g.fillStyle = "#8a744e";
    g.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 6; row++) {
      let x = row % 2 ? -70 : 0;
      while (x < 512) {
        const w = 110 + r() * 80;
        g.fillStyle = jit(r, PALETTE.limestone);
        g.fillRect(x + 3, row * 86 + 3, w - 6, 80);
        g.fillStyle = "rgba(255,250,230,.16)";
        g.fillRect(x + 3, row * 86 + 3, w - 6, 9);
        g.fillStyle = "rgba(90,64,32,.14)";
        for (let k = 0; k < 7; k++) g.fillRect(x + 8 + r() * (w - 18), row * 86 + 12 + r() * 62, 5, 3);
        x += w;
      }
    }
    blotch(g, r, 512, 512, ["rgba(212,164,74,.14)", "rgba(255,244,214,.12)"], 36);
  });

/** white marble with soft blue-grey veins (columns, obelisk, statue) */
export const marbleTex = (seed = 23) =>
  canvasTexture("marble" + seed, 512, 512, seed, (g, r) => {
    g.fillStyle = PALETTE.marble;
    g.fillRect(0, 0, 512, 512);
    blotch(g, r, 512, 512, ["rgba(226,214,188,.35)", "rgba(255,255,250,.4)", "rgba(198,210,226,.22)"], 46);
    g.lineCap = "round";
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = pick(r, ["rgba(140,158,182,.5)", "rgba(170,182,200,.42)", "rgba(120,140,170,.36)"]);
      g.lineWidth = 1 + r() * 2.4;
      let x = r() * 512, y = 0;
      g.beginPath();
      g.moveTo(x, y);
      while (y < 512) {
        y += 34 + r() * 40;
        x += (r() - 0.5) * 56;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  });

/** golden desert sand with wind ripples + sparkle grains */
export const sandTex = (seed = 37) =>
  canvasTexture("sand" + seed, 512, 512, seed, (g, r) => {
    g.fillStyle = PALETTE.sandGold;
    g.fillRect(0, 0, 512, 512);
    blotch(g, r, 512, 512, ["rgba(240,192,92,.4)", "rgba(198,140,52,.34)", "rgba(248,216,140,.36)"], 70);
    g.lineCap = "round";
    for (let i = 0; i < 42; i++) {
      const y = r() * 512;
      g.strokeStyle = pick(r, ["rgba(178,118,40,.4)", "rgba(252,224,150,.5)"]);
      g.lineWidth = 2 + r() * 2;
      g.beginPath();
      g.moveTo(-10, y);
      g.bezierCurveTo(140, y - 14 - r() * 16, 360, y + 12 + r() * 14, 522, y - 6);
      g.stroke();
    }
    for (let i = 0; i < 700; i++) {
      g.fillStyle = pick(r, ["rgba(255,240,190,.8)", "rgba(170,110,36,.55)"]);
      g.fillRect(r() * 512, r() * 512, 2, 2);
    }
  });

/** teal Nile water: layered current strokes + white glints (bloom catches the glints) */
export const nileTex = (seed = 41) =>
  canvasTexture("nile" + seed, 512, 512, seed, (g, r) => {
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, "#1cb3c2");
    gr.addColorStop(0.5, PALETTE.nileTeal);
    gr.addColorStop(1, "#1cb3c2");
    g.fillStyle = gr;
    g.fillRect(0, 0, 512, 512);
    blotch(g, r, 512, 512, ["rgba(13,110,140,.4)", "rgba(64,206,216,.32)"], 44);
    g.lineCap = "round";
    for (let i = 0; i < 110; i++) {
      const x = r() * 512, y = r() * 512, l = 34 + r() * 84;
      g.strokeStyle = pick(r, ["rgba(140,232,238,.55)", "rgba(220,250,252,.5)", "rgba(10,92,124,.45)"]);
      g.lineWidth = 3 + r() * 3.5;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + l / 2, y - 7, x + l, y);
      g.stroke();
    }
    for (let i = 0; i < 60; i++) {
      g.fillStyle = "rgba(255,255,255,.9)";
      g.fillRect(r() * 512, r() * 512, 7 + r() * 9, 2.4);
    }
  });

/** papyrus sheet: fibrous cream with faint horizontal strips + ink ruling */
export const papyrusTex = (seed = 53) =>
  canvasTexture("papyrus" + seed, 512, 384, seed, (g, r) => {
    g.fillStyle = "#ecd9a8";
    g.fillRect(0, 0, 512, 384);
    blotch(g, r, 512, 384, ["rgba(216,182,110,.4)", "rgba(250,238,200,.45)"], 40);
    for (let y = 0; y < 384; y += 26) {
      g.fillStyle = "rgba(160,120,60,.22)";
      g.fillRect(0, y, 512, 2);
    }
    g.lineCap = "round";
    for (let i = 0; i < 320; i++) {
      const x = r() * 512, y = r() * 384;
      g.strokeStyle = pick(r, ["rgba(180,140,76,.35)", "rgba(255,246,216,.5)"]);
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 14 + r() * 26, y + (r() - 0.5) * 4);
      g.stroke();
    }
  });

/** lapis + gold + teal mosaic band (friezes, pool rims, door frames) */
export const mosaicTex = (seed = 67) =>
  canvasTexture("mosaic" + seed, 512, 128, seed, (g, r) => {
    const cols = [PALETTE.lapis, PALETTE.gold, PALETTE.nileTeal, "#f4ecd9", PALETTE.terracotta];
    g.fillStyle = "#3a2c34";
    g.fillRect(0, 0, 512, 128);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 16; x++) {
        g.fillStyle = jit(r, cols[(x + y * 2) % cols.length], 0.07, 3, 0.1);
        g.fillRect(x * 32 + 2, y * 32 + 2, 28, 28);
        g.fillStyle = "rgba(255,255,255,.16)";
        g.fillRect(x * 32 + 2, y * 32 + 2, 28, 5);
      }
  });

/** terracotta roof / brick courses */
export const terracottaTex = (seed = 71) =>
  canvasTexture("terra" + seed, 512, 512, seed, (g, r) => {
    g.fillStyle = "#6e3420";
    g.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 10; row++) {
      let x = row % 2 ? -44 : 0;
      while (x < 512) {
        const w = 74 + r() * 30;
        g.fillStyle = jit(r, PALETTE.terracotta);
        g.strokeStyle = INK;
        g.lineWidth = 2.4;
        g.beginPath();
        g.roundRect(x + 3, row * 52 + 3, w - 6, 46, 7);
        g.fill();
        g.stroke();
        g.fillStyle = "rgba(255,220,190,.18)";
        g.fillRect(x + 7, row * 52 + 6, w - 14, 6);
        x += w;
      }
    }
  });

/** sun-bleached plaster with painted lapis base band baked at the bottom edge */
export const plasterTex = (seed = 83) =>
  canvasTexture("plaster" + seed, 512, 512, seed, (g, r) => {
    g.fillStyle = "#f0dfba";
    g.fillRect(0, 0, 512, 512);
    blotch(g, r, 512, 512, ["rgba(228,196,138,.4)", "rgba(255,248,226,.42)", "rgba(206,168,104,.3)"], 64);
    g.fillStyle = PALETTE.lapis;
    g.fillRect(0, 448, 512, 64);
    g.fillStyle = PALETTE.gold;
    g.fillRect(0, 440, 512, 8);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = jit(r, "#f4ecd9", 0.05, 2, 0.08);
      g.beginPath();
      g.arc(i * 32 + 16, 480, 7, 0, 7);
      g.fill();
    }
  });

// ------------------------------------------------------------- station grade
// Story timeline u in [0,1]. Station centres; lights.ts blends presets across the same
// boundaries so light, sky and grade always move together. Integration may remap u, but
// keep the ORDER: library morning -> plaza noon -> desert golden -> Syene white noon ->
// finale dusk/stars.
export const STATIONS = [
  { name: "library", u: 0.07 },
  { name: "plaza", u: 0.26 },
  { name: "desert", u: 0.47 },
  { name: "syene", u: 0.70 },
  { name: "finale", u: 0.92 },
] as const;
export type StationName = (typeof STATIONS)[number]["name"];
/** half-width of the smooth blend window around each station boundary */
export const BLEND = 0.035;

/** blend weights over STATIONS at timeline u (smoothstep across boundaries, sums to 1) */
export function stationWeights(u: number): number[] {
  const w = STATIONS.map(() => 0);
  const x = Math.min(1, Math.max(0, u));
  for (let i = 0; i < STATIONS.length - 1; i++) {
    const b = (STATIONS[i].u + STATIONS[i + 1].u) / 2;
    if (x < b - BLEND) {
      w[i] = 1;
      return w;
    }
    if (x < b + BLEND) {
      const t = (x - (b - BLEND)) / (2 * BLEND);
      const s = t * t * (3 - 2 * t);
      w[i] = 1 - s;
      w[i + 1] = s;
      return w;
    }
  }
  w[STATIONS.length - 1] = 1;
  return w;
}

export type Grade = {
  /** saturation multipliers: [shadows, mids, highlights] around luma (display-referred).
   *  Field names match bridge GradeParams so integration can feed this straight to GradeEffect. */
  sat: [number, number, number];
  saturation: [number, number, number]; // alias of sat
  /** S-curve strength: ky knots at x = 0,.1,.25,.5,.75,.9,1 (bridge GradeEffect format) */
  ky: number[];
  /** split-tone tints as (Cb, Cr) per zone; small on purpose — no orange/blue cast */
  tintS: [number, number];
  tintM: [number, number];
  tintH: [number, number];
  /** vignette [strength, startRadius] */
  vig: [number, number];
  vignette: [number, number]; // alias of vig
  amount: number;
};

// Grade philosophy after the 0.806 render: the grade is a gentle S + a MODEST sat trim,
// never the main saturation lever — flat unlit characters pass only through here, and at
// mid sat 0.96-1.00 their pink/clothes stay saturated (sim: pink sat ~0.52, lapis ~0.91)
// while shadow sat 0.88-0.92 stops dark shade pixels clipping their min channel to 0.
// Ky lifted vs before (measured lum 0.297 was too dark), vignette eased, finale most of
// all (dark ending). Tints near-zero: warm/cool split is done by the lights, not split-tone.
type GradeCore = Omit<Grade, "saturation" | "vignette">;
const GRADES: Record<StationName, GradeCore> = {
  library: { // morning: soft warm key, deepest vignette of the day stations
    sat: [0.9, 0.98, 1.02], ky: [0.01, 0.11, 0.29, 0.6, 0.835, 0.945, 1],
    tintS: [0.006, 0.0], tintM: [0, 0], tintH: [0.002, 0.002], vig: [0.13, 0.45], amount: 1,
  },
  plaza: { // hard noon: flattest curve
    sat: [0.9, 0.98, 1.02], ky: [0.01, 0.115, 0.3, 0.615, 0.85, 0.95, 1],
    tintS: [0.005, 0.0], tintM: [0, 0], tintH: [0.0, 0.001], vig: [0.09, 0.5], amount: 1,
  },
  desert: { // golden: lowest grade sat — the sun already warms everything (anti-orange)
    sat: [0.88, 0.96, 1.0], ky: [0.01, 0.108, 0.285, 0.595, 0.835, 0.945, 1],
    tintS: [0.008, -0.002], tintM: [0.001, 0.0], tintH: [-0.003, 0.003], vig: [0.12, 0.45], amount: 1,
  },
  syene: { // white noon at the well: brightest, marble must not clip to paper
    sat: [0.9, 0.96, 1.0], ky: [0.01, 0.12, 0.31, 0.62, 0.85, 0.95, 1],
    tintS: [0.004, 0.0], tintM: [0, 0], tintH: [0.0, 0.001], vig: [0.07, 0.52], amount: 1,
  },
  finale: { // dusk + stars: lifted blacks/mids + eased vignette so hero/globe are not dark
    sat: [0.92, 1.0, 1.04], ky: [0.03, 0.14, 0.33, 0.62, 0.845, 0.95, 1],
    tintS: [0.01, -0.002], tintM: [0.001, 0.0], tintH: [-0.001, 0.004], vig: [0.12, 0.45], amount: 1,
  },
};

/** blended grade at timeline u — feed to the post grade effect (last in chain, after NEUTRAL) */
export function gradeAt(u: number): Grade {
  const w = stationWeights(u);
  const acc: Grade = {
    sat: [0, 0, 0], saturation: [0, 0, 0], ky: [0, 0, 0, 0, 0, 0, 0],
    tintS: [0, 0], tintM: [0, 0], tintH: [0, 0], vig: [0, 0], vignette: [0, 0], amount: 0,
  };
  STATIONS.forEach((s, i) => {
    if (w[i] === 0) return;
    const g = GRADES[s.name];
    // exact weighted sum (at most two stations have non-zero weight)
    if (acc.amount === 0) {
      acc.sat = [g.sat[0] * w[i], g.sat[1] * w[i], g.sat[2] * w[i]];
      acc.ky = g.ky.map((k) => k * w[i]);
      acc.tintS = [g.tintS[0] * w[i], g.tintS[1] * w[i]];
      acc.tintM = [g.tintM[0] * w[i], g.tintM[1] * w[i]];
      acc.tintH = [g.tintH[0] * w[i], g.tintH[1] * w[i]];
      acc.vig = [g.vig[0] * w[i], g.vig[1] * w[i]];
    } else {
      acc.sat = [acc.sat[0] + g.sat[0] * w[i], acc.sat[1] + g.sat[1] * w[i], acc.sat[2] + g.sat[2] * w[i]];
      acc.ky = acc.ky.map((k, j) => k + g.ky[j] * w[i]);
      acc.tintS = [acc.tintS[0] + g.tintS[0] * w[i], acc.tintS[1] + g.tintS[1] * w[i]];
      acc.tintM = [acc.tintM[0] + g.tintM[0] * w[i], acc.tintM[1] + g.tintM[1] * w[i]];
      acc.tintH = [acc.tintH[0] + g.tintH[0] * w[i], acc.tintH[1] + g.tintH[1] * w[i]];
      acc.vig = [acc.vig[0] + g.vig[0] * w[i], acc.vig[1] + g.vig[1] * w[i]];
    }
    acc.amount += g.amount * w[i];
  });
  acc.saturation = acc.sat;
  acc.vignette = acc.vig;
  return acc;
}
