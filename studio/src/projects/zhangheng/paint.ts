// Zhang Heng — paint: Eastern-Han Luoyang palette, two-tone painted material,
// seeded hand-painted canvas textures, per-station colour grade (gradeAt).
// Adapted from eratosthenes/paint.ts (same API shape: PALETTE, PAINT_LIGHT,
// paintedMaterial, rng, canvasTexture, repTex, jit, *Tex, STATIONS,
// StationName, BLEND, stationWeights, Grade, gradeAt) so the scene agent can
// reuse the Eratosthenes integration pattern 1:1. Differences: Han palette
// (loess / rammed earth / grey tile / vermilion rationed / aged bronze),
// Han texture set, station names palace/workshop/jarHall/market/gate, and
// canvasTexture is headless-safe (deterministic DataTexture fallback when
// there is no DOM, so node/tsx build tests exercise the real code path).
// Saturation discipline carried over from the Eratosthenes render lesson:
// albedos are earthy/muted, saturation lives only in vermilion, banners,
// furnace fire and polished bronze; shade side is lifted neutral in
// lights.ts presets, grade only nudges. Post chain (integration):
// ink -> lens DOF -> bloom (thr 1.0) -> NEUTRAL tone map -> grade.
import * as THREE from "three";

// ---------------------------------------------------------------- palette
/** On-screen target albedos (ENVIRONMENT_A §2.5 + ENVIRONMENT_B §0.1 lock). */
export const PALETTE = {
  skyAzure: "#7fa8c8", // pale luminous morning, never saturated cartoon blue
  skyHorizon: "#cfe3ec",
  loess: "#c8a165", // packed yellow earth
  loessPale: "#d9c7a7", // hemp / worn path
  rammedEarth: "#b08d5f", // hangtu walls, platform sides
  whitewash: "#e8dfce", // warm off-white hall walls, never pure white
  roofGrey: "#6e7276", // Han grey tile
  roofGreyPale: "#8a8f8c",
  stoneGrey: "#9a958a", // courtyard slabs, steps, plinths
  vermilion: "#b03a2e", // ACCENT ONLY: pillars, sign boards, gate, seals (<=~5% frame)
  vermilionDeep: "#8c2f24",
  timberDark: "#4a3828", // beams, workshop posts (soot range)
  timber: "#6e4a2f", // aged timber brown
  bronzeAged: "#7a6a3f", // jar body, patina family
  bronzeFresh: "#b07d3c", // dragon heads, balls, toad backs
  bronzeBright: "#e3b96a", // polished highlights / balls
  verdigris: "#5e8a7a", // patina flecks in recesses
  indigo: "#2e4057", // banner fields, cloth
  hemp: "#d9c7a7",
  millet: "#e3b341",
  clay: "#9c6b4f", // furnace, moulds, crucibles
  charcoal: "#24211f",
  ash: "#cfc8bb",
  goldAccent: "#c9a44c", // plaque characters, finials — sparing
  jade: "#6f8f7a", // celadon accent, pine shadow green family
  pineGreen: "#3d6b4a",
  skinWarm: "#cc8b58", // character skin base (cast agent may reuse)
  inkPlum: "#241726", // character ink (house)
} as const;

// ------------------------------------------------------- shared light state
// lights.ts writes these uniforms every update(u); every paintedMaterial
// shares the SAME uniform objects, so one write relights the whole scene.
export const PAINT_LIGHT = {
  /** sun/moon/lantern key direction (world, toward the light); lights.ts writes
   *  it every update — same vector as directional light 0, exported so env
   *  two-tone materials can sync to the shot preset (see ENV_TWOTONE). */
  uSunDir: { value: new THREE.Vector3(-0.5, 0.82, 0.42).normalize() },
  uLitCol: { value: new THREE.Vector3(1.38, 1.33, 1.26) },
  uShadeCol: { value: new THREE.Vector3(0.47, 0.49, 0.55) },
  uShadeLift: { value: new THREE.Vector3(0.06, 0.061, 0.068) },
  uLambert: { value: 0.32 },
  uSideK: { value: 0.86 },
  uTerm: { value: 0.18 },
  uSat: { value: 0.94 }, // earthy albedos need less trimming than Eratosthenes
};

// Capture real shadow-map visibility inside three's own light loop
// (directional light 0 = the sun). Same proven patch as eratosthenes/paint.ts
// against three 0.176; falls back to plain Lambert if the chunk changes.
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
  /** shade-lift strength for this material (default 1; 0.5 dark props, 1.4 pale walls) */
  liftK?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  flatShading?: boolean;
};

/**
 * Two-tone warm-lit / cool-shade material for BOTH characters and world.
 * Requires the directional sun from lights.ts makeLights() (light index 0).
 * NOTE: environment.ts deliberately does NOT import this (self-contained,
 * imports only three, like eratosthenes/environment.ts) — it carries its own
 * equivalent two-tone patch. Characters should use paintedMaterial so cast
 * and set share the station blend.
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
  if (!LFB_OK) return m;
  const liftK = opts.liftK ?? 1;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, PAINT_LIGHT);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", DECL + `\n#define LIFT_K ${liftK.toFixed(3)}`)
      .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + TWO_TONE);
  };
  m.customProgramCacheKey = () => "zhangPainted_" + liftK.toFixed(3);
  return m;
}

// ------------------------------------------------------------ seeded canvas
/** Deterministic RNG (mulberry32). Same seed -> same texture on every machine. */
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

const texCache = new Map<string, THREE.Texture>();
/**
 * Cached hand-painted canvas texture. Headless (no DOM) returns a
 * deterministic noise DataTexture of the same size instead of throwing —
 * build tests and chunk preflight must not need a browser. The painted
 * detail only exists in the real render, exactly like environment.ts's
 * pixel fallback signs.
 */
export function canvasTexture(
  key: string,
  w: number,
  h: number,
  seed: number,
  draw: (g: CanvasRenderingContext2D, r: () => number) => void,
): THREE.Texture {
  let t = texCache.get(key);
  if (!t) {
    const doc = (globalThis as { document?: Document }).document;
    if (doc?.createElement) {
      const cv = doc.createElement("canvas");
      cv.width = w;
      cv.height = h;
      draw(cv.getContext("2d")!, rng(seed));
      t = new THREE.CanvasTexture(cv);
    } else {
      const r = rng(seed);
      const data = new Uint8Array(w * h * 4);
      for (let i = 0; i < w * h; i++) {
        const v = 150 + Math.floor(r() * 70);
        data[i * 4] = v; data[i * 4 + 1] = Math.floor(v * 0.88);
        data[i * 4 + 2] = Math.floor(v * 0.72); data[i * 4 + 3] = 255;
      }
      t = new THREE.DataTexture(data, w, h);
      t.flipY = true;
    }
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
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
const INK = "rgba(36,26,34,0.85)";
const _jc = new THREE.Color();
const _hsl = { h: 0, s: 0, l: 0 };
/** per-tile colour jitter (lightness/hue/saturation) -> css hex */
export function jit(r: () => number, hex: string, dv = 0.09, dh = 4, ds = 0.12): string {
  _jc.set(hex).getHSL(_hsl);
  const k = (a: number) => 1 + (r() * 2 - 1) * a;
  _jc.setHSL((_hsl.h + ((r() * 2 - 1) * dh) / 360 + 1) % 1, Math.min(1, _hsl.s * k(ds)), Math.min(0.96, _hsl.l * k(dv)));
  return "#" + _jc.getHexString();
}
/** loose painterly blotches over a base — kills the flat-slab read */
function blotch(g: CanvasRenderingContext2D, r: () => number, w: number, h: number, cols: string[], n = 60) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = pick(r, cols);
    g.beginPath();
    g.ellipse(r() * w, r() * h, 24 + r() * 70, 14 + r() * 44, r() * 3, 0, 7);
    g.fill();
  }
}

// ---------------------------------------------------------- Han texture set
/** packed loess earth: 3 tones, traffic polish, grit, straw flecks */
export const loessTex = (seed = 11) =>
  canvasTexture("loess" + seed, 512, 512, seed, (g, r) => {
    g.fillStyle = PALETTE.loess;
    g.fillRect(0, 0, 512, 512);
    blotch(g, r, 512, 512, ["rgba(217,199,167,.4)", "rgba(176,141,95,.38)", "rgba(232,214,178,.34)", "rgba(140,110,72,.3)"], 80);
    g.lineCap = "round";
    for (let i = 0; i < 46; i++) { // cart-rut / foot scuffs
      const y = r() * 512;
      g.strokeStyle = pick(r, ["rgba(122,94,58,.35)", "rgba(240,224,186,.4)"]);
      g.lineWidth = 2 + r() * 3;
      g.beginPath(); g.moveTo(-10, y);
      g.bezierCurveTo(150, y - 10 - r() * 14, 360, y + 10 + r() * 12, 522, y - 4); g.stroke();
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = pick(r, ["rgba(90,68,40,.5)", "rgba(246,232,196,.65)", "rgba(70,54,34,.45)"]);
      g.fillRect(r() * 512, r() * 512, 2.4, 2);
    }
    for (let i = 0; i < 90; i++) { // straw flecks
      g.strokeStyle = "rgba(227,179,65,.55)"; g.lineWidth = 1.6;
      const x = r() * 512, y = r() * 512;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8 + r() * 14, y + (r() - 0.5) * 6); g.stroke();
    }
  });

/** rammed earth (hangtu): horizontal compaction bands + weather streaks */
export const rammedEarthTex = (seed = 23) =>
  canvasTexture("rammed" + seed, 512, 512, seed, (g, r) => {
    g.fillStyle = PALETTE.rammedEarth;
    g.fillRect(0, 0, 512, 512);
    for (let band = 0; band < 8; band++) {
      g.fillStyle = jit(r, band % 2 ? "#b89468" : "#a9855a", 0.06, 3, 0.1);
      g.fillRect(0, band * 64, 512, 60);
      g.fillStyle = "rgba(74,56,36,.55)";
      g.fillRect(0, band * 64 + 60, 512, 4);
      g.fillStyle = "rgba(255,240,210,.14)";
      g.fillRect(0, band * 64, 512, 5);
      for (let k = 0; k < 26; k++) {
        g.fillStyle = pick(r, ["rgba(90,68,42,.35)", "rgba(230,208,168,.3)"]);
        g.fillRect(r() * 512, band * 64 + 8 + r() * 46, 4 + r() * 9, 3);
      }
    }
    blotch(g, r, 512, 512, ["rgba(120,92,58,.22)", "rgba(238,220,182,.18)"], 34);
    for (let i = 0; i < 14; i++) { // rain streaks
      const x = r() * 512;
      g.fillStyle = "rgba(80,62,40,.18)";
      g.fillRect(x, r() * 160, 3 + r() * 5, 120 + r() * 260);
    }
  });

/** grey Han roof tile: pan + half-round cover columns, dust in grooves */
export const roofTileTex = (seed = 37) =>
  canvasTexture("rooftile" + seed, 512, 512, seed, (g, r) => {
    g.fillStyle = "#4c5054";
    g.fillRect(0, 0, 512, 512);
    for (let col = 0; col < 8; col++) {
      const x = col * 64;
      // flat pan tile
      g.fillStyle = jit(r, "#7d8280", 0.07, 2, 0.08);
      g.fillRect(x + 2, 0, 34, 512);
      // half-round cover tile with cylindrical shading
      const gr = g.createLinearGradient(x + 36, 0, x + 64, 0);
      gr.addColorStop(0, "#565b5e"); gr.addColorStop(0.42, jit(r, "#92978f", 0.05, 2, 0.06));
      gr.addColorStop(1, "#43484c");
      g.fillStyle = gr;
      g.fillRect(x + 36, 0, 28, 512);
      g.fillStyle = "rgba(30,32,36,.6)";
      g.fillRect(x, 0, 3, 512);
    }
    for (let row = 0; row < 6; row++) { // tile course joints + dust
      g.fillStyle = "rgba(34,36,40,.5)";
      g.fillRect(0, row * 86 + 82, 512, 4);
      g.fillStyle = "rgba(216,204,178,.16)";
      g.fillRect(0, row * 86 + 74, 512, 8);
    }
    blotch(g, r, 512, 512, ["rgba(200,192,168,.14)", "rgba(70,84,66,.16)", "rgba(150,150,144,.16)"], 40);
    for (let i = 0; i < 10; i++) { // replaced tiles, a shade lighter
      g.fillStyle = "rgba(178,182,172,.5)";
      g.fillRect(Math.floor(r() * 8) * 64 + 4, Math.floor(r() * 6) * 86 + 6, 30, 72);
    }
  });

/** warm whitewash: rain streaks, dust splash at base, hairline cracks, patch */
export const whitewashTex = (seed = 41) =>
  canvasTexture("whitewash" + seed, 512, 512, seed, (g, r) => {
    g.fillStyle = PALETTE.whitewash;
    g.fillRect(0, 0, 512, 512);
    blotch(g, r, 512, 512, ["rgba(222,208,182,.42)", "rgba(250,244,228,.4)", "rgba(206,190,160,.34)"], 56);
    g.fillStyle = "rgba(214,198,166,.55)"; // patched rectangle
    g.fillRect(70 + r() * 260, 90 + r() * 200, 92, 70);
    g.strokeStyle = "rgba(150,132,102,.5)"; g.lineWidth = 2;
    g.strokeRect(70, 90, 92, 70);
    for (let i = 0; i < 18; i++) {
      const x = r() * 512;
      g.fillStyle = "rgba(150,132,104,.16)";
      g.fillRect(x, 0, 3 + r() * 6, 90 + r() * 240);
    }
    const gr = g.createLinearGradient(0, 400, 0, 512); // dust splash
    gr.addColorStop(0, "rgba(160,132,92,0)"); gr.addColorStop(1, "rgba(160,132,92,.5)");
    g.fillStyle = gr; g.fillRect(0, 400, 512, 112);
    g.strokeStyle = "rgba(120,104,80,.55)"; g.lineWidth = 1.4; g.lineCap = "round";
    for (let i = 0; i < 7; i++) { // hairline cracks
      let x = r() * 512, y = r() * 300;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 36; y += 22 + r() * 30; g.lineTo(x, y); }
      g.stroke();
    }
  });

/** dark timber planks with grain direction (soot option via seed-dark base) */
export const timberTex = (seed = 53) =>
  canvasTexture("timber" + seed, 256, 256, seed, (g, r) => {
    g.fillStyle = "#5a4230";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = jit(r, ["#6e4a2f", "#63452c", "#775234", "#59402a"][i % 4], 0.07, 3, 0.1);
      g.fillRect(0, i * 64, 256, 60);
      g.fillStyle = "rgba(30,20,14,.7)";
      g.fillRect(0, i * 64 + 60, 256, 4);
      g.lineCap = "round";
      for (let k = 0; k < 7; k++) {
        g.strokeStyle = pick(r, ["rgba(46,32,20,.55)", "rgba(150,112,74,.4)"]);
        g.lineWidth = 1.6 + r() * 1.6;
        const y = i * 64 + 8 + r() * 46;
        g.beginPath(); g.moveTo(-6, y);
        g.bezierCurveTo(80, y + (r() - 0.5) * 8, 176, y + (r() - 0.5) * 8, 262, y); g.stroke();
      }
      // knot
      const kx = 30 + r() * 196, ky = i * 64 + 16 + r() * 32;
      g.strokeStyle = "rgba(40,26,16,.8)"; g.lineWidth = 2;
      g.beginPath(); g.ellipse(kx, ky, 7, 4.6, 0.2, 0, 7); g.stroke();
      g.beginPath(); g.ellipse(kx, ky, 3.4, 2.2, 0.2, 0, 7); g.stroke();
    }
  });

/** aged bronze: brown-green patina, verdigris flecks, polished wear streaks */
export const bronzeTex = (seed = 67) =>
  canvasTexture("bronze" + seed, 512, 512, seed, (g, r) => {
    g.fillStyle = PALETTE.bronzeAged;
    g.fillRect(0, 0, 512, 512);
    blotch(g, r, 512, 512, ["rgba(94,138,122,.34)", "rgba(176,125,60,.36)", "rgba(88,72,40,.4)", "rgba(227,185,106,.22)"], 90);
    for (let i = 0; i < 420; i++) {
      g.fillStyle = pick(r, ["rgba(94,138,122,.6)", "rgba(60,48,28,.55)", "rgba(240,205,130,.5)"]);
      g.beginPath(); g.arc(r() * 512, r() * 512, 1 + r() * 3.4, 0, 7); g.fill();
    }
    g.lineCap = "round";
    for (let i = 0; i < 22; i++) { // hand-polish streaks
      g.strokeStyle = "rgba(240,205,130,.28)"; g.lineWidth = 3 + r() * 5;
      const y = r() * 512;
      g.beginPath(); g.moveTo(r() * 200, y); g.lineTo(300 + r() * 212, y + (r() - 0.5) * 30); g.stroke();
    }
  });

/** woven silk/hemp cloth with weave direction + soft fold shading */
export const silkTex = (seed = 71) =>
  canvasTexture("silk" + seed, 256, 256, seed, (g, r) => {
    g.fillStyle = "#e6d9bc";
    g.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 4) {
      g.fillStyle = x % 8 ? "rgba(190,168,128,.28)" : "rgba(255,250,234,.3)";
      g.fillRect(x, 0, 2, 256);
    }
    for (let y = 0; y < 256; y += 4) {
      g.fillStyle = "rgba(170,148,110,.14)";
      g.fillRect(0, y, 256, 1.6);
    }
    blotch(g, r, 256, 256, ["rgba(214,196,158,.3)", "rgba(250,242,220,.3)"], 26);
  });

/** bamboo slips: pale strips, cord holes, brushed ink columns (abstract) */
export const bambooTex = (seed = 83) =>
  canvasTexture("bamboo" + seed, 512, 384, seed, (g, r) => {
    g.fillStyle = "#c9b183";
    g.fillRect(0, 0, 512, 384);
    for (let i = 0; i < 16; i++) {
      const x = i * 32;
      g.fillStyle = jit(r, i % 2 ? "#d8c096" : "#cdb488", 0.05, 3, 0.08);
      g.fillRect(x + 1.5, 0, 29, 384);
      g.fillStyle = "rgba(90,70,40,.55)";
      g.fillRect(x, 0, 2.4, 384);
      // brushed character-like stroke clusters (texture scale, not a sign)
      for (let row = 0; row < 7; row++) {
        const cy = 30 + row * 50;
        g.strokeStyle = "rgba(40,32,28,.82)"; g.lineCap = "round";
        for (let sLine = 0; sLine < 3; sLine++) {
          g.lineWidth = 3.2 - sLine * 0.6;
          g.beginPath();
          g.moveTo(x + 7 + r() * 5, cy + sLine * 9);
          g.lineTo(x + 20 + r() * 6, cy + sLine * 9 + (r() - 0.5) * 4);
          g.stroke();
        }
        g.lineWidth = 2.6;
        g.beginPath(); g.moveTo(x + 15, cy - 4); g.lineTo(x + 14 + (r() - 0.5) * 6, cy + 24); g.stroke();
      }
    }
    for (const cy of [52, 330]) { // binding cords
      g.fillStyle = "rgba(122,58,42,.85)";
      g.fillRect(0, cy, 512, 6);
    }
  });

/** stone slabs: varied tone, ink seams, worn centre, chisel speckle */
export const stoneSlabTex = (seed = 97) =>
  canvasTexture("stoneslab" + seed, 512, 512, seed, (g, r) => {
    g.fillStyle = "#6f6a60";
    g.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) {
      const x = col * 172 + (row % 2) * 52 - 26, y = row * 128;
      g.fillStyle = jit(r, PALETTE.stoneGrey, 0.08, 2, 0.1);
      g.beginPath();
      g.moveTo(x + 7, y + 9); g.lineTo(x + 164, y + 5); g.lineTo(x + 168, y + 120); g.lineTo(x + 10, y + 124);
      g.closePath(); g.fill();
      g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
      g.fillStyle = "rgba(255,252,240,.13)";
      g.fillRect(x + 10, y + 9, 152, 9);
      for (let k = 0; k < 22; k++) {
        g.fillStyle = pick(r, ["rgba(90,86,76,.4)", "rgba(232,226,210,.35)"]);
        g.fillRect(x + 12 + r() * 148, y + 14 + r() * 100, 3.4, 2.4);
      }
    }
    blotch(g, r, 512, 512, ["rgba(176,160,128,.2)", "rgba(104,110,92,.16)"], 30);
  });

/** painted star map on plaster: dot constellations, vermilion ecliptic band */
export const starMapTex = (seed = 103) =>
  canvasTexture("starmap" + seed, 512, 384, seed, (g, r) => {
    g.fillStyle = "#e2d6ba";
    g.fillRect(0, 0, 512, 384);
    blotch(g, r, 512, 384, ["rgba(206,188,150,.4)", "rgba(244,236,214,.4)", "rgba(170,150,112,.3)"], 40);
    g.strokeStyle = "rgba(176,58,46,.75)"; g.lineWidth = 13; g.lineCap = "round";
    g.beginPath(); g.moveTo(-10, 300);
    g.bezierCurveTo(150, 190, 340, 150, 522, 60); g.stroke();
    g.strokeStyle = "rgba(46,64,87,.55)"; g.lineWidth = 2.4;
    for (let ring = 0; ring < 3; ring++) {
      g.beginPath(); g.arc(256, 192, 66 + ring * 52, 0, 7); g.stroke();
    }
    for (let c = 0; c < 11; c++) { // constellations: dots + thin lines
      let x = 36 + r() * 440, y = 30 + r() * 324;
      const pts: [number, number][] = [[x, y]];
      for (let k = 0; k < 4; k++) { x += (r() - 0.42) * 74; y += (r() - 0.5) * 54; pts.push([x, y]); }
      g.strokeStyle = "rgba(52,48,64,.6)"; g.lineWidth = 1.8;
      g.beginPath(); pts.forEach(([px, py], i) => (i === 0 ? g.moveTo(px, py) : g.lineTo(px, py))); g.stroke();
      for (const [px, py] of pts) {
        g.fillStyle = "#2e3448";
        g.beginPath(); g.arc(px, py, 3.6 + r() * 2.6, 0, 7); g.fill();
        g.fillStyle = "rgba(255,250,230,.85)";
        g.beginPath(); g.arc(px - 1.2, py - 1.2, 1.4, 0, 7); g.fill();
      }
    }
    g.fillStyle = "rgba(176,58,46,.9)"; // seal stamp
    g.fillRect(452, 316, 38, 38);
    g.fillStyle = "rgba(255,244,220,.9)";
    g.fillRect(460, 324, 9, 9); g.fillRect(474, 324, 9, 9); g.fillRect(467, 338, 9, 9);
  });

// ------------------------------------------------- places, moments, grade
// REDESIGN (SHOT_CONTRACT + REDESIGN_SHOTS + REDESIGN_PLACES): six separate
// places, 24 hard-cut shots, each place at its own time of day. Light/grade
// are a pure function of FRAME (u only derives the frame when the caller does
// not pass one), so a hard cut changes the light instantly at the boundary
// frame and the blend is smooth (smoothstep t01) inside the shot. No
// cross-shot blending ever: shot N's last frame and shot N+1's first frame
// are different moments on purpose.
// This schedule mirrors REDESIGN_SHOTS.md frames; scene may pass the real
// shotAt(frame) result ({id, place, f0, f1}) to gradeAt/lights.update and
// then the shot's own f0/f1/place win — only the id->moment map is read
// from here, so boundary tweaks in shots.ts cannot desync the light.

export type PlaceId = "palace" | "workshop" | "jarHall" | "market" | "westGate" | "terrace";
/** world x anchor per place (SHOT_CONTRACT; same values shots.ts exports) */
export const PLACE_X: Record<PlaceId, number> = {
  palace: 0, workshop: 16, jarHall: 32, market: 48, westGate: 64, terrace: 80,
};
/** 59.00 s at 30 fps (beats.ts TOTAL) — frame derivation from u */
export const FRAME_COUNT = 1770;

/** one lighting moment: a place at a time of day (lights.ts LIGHTS + GRADES) */
export type MomentId =
  | "palaceMorning" | "palaceLater"
  | "workshopForge"
  | "jarDusk" | "jarLanternNight" | "jarAfternoon"
  | "marketMorning" | "westGateDawn" | "terraceNight";

/** default moment per place (fallback when a shot id is unknown) */
export const PLACE_MOMENT: Record<PlaceId, MomentId> = {
  palace: "palaceMorning", workshop: "workshopForge", jarHall: "jarLanternNight",
  market: "marketMorning", westGate: "westGateDawn", terrace: "terraceNight",
};

/** numeric drift inside a shot, lerped drift0 -> drift1 by smooth t01.
 *  az/el in degrees added; *K are multipliers; star is added to starK. */
export type LightDrift = Partial<{
  az: number; el: number; hemiK: number; sunK: number;
  litK: number; shadeK: number; star: number; glowK: number;
}>;

export type ShotLightDef = {
  id: number; f0: number; f1: number; place: PlaceId;
  from: MomentId; to: MomentId;
  drift0?: LightDrift; drift1?: LightDrift;
};

/** 24 shots (REDESIGN_SHOTS.md table). Consecutive same-moment shots chain
 *  their drift so the sun keeps moving across cuts inside one moment;
 *  jarHall shots 11-12 (the drop) have from===to and zero drift — the
 *  light must NOT change while the ball falls. */
export const SHOT_LIGHTS: ShotLightDef[] = [
  { id: 1, f0: 0, f1: 51, place: "terrace", from: "terraceNight", to: "terraceNight", drift0: { star: -0.15 }, drift1: { star: 0 } },
  { id: 2, f0: 51, f1: 132, place: "palace", from: "palaceMorning", to: "palaceMorning", drift0: { el: -3, hemiK: 0.94 }, drift1: { el: 0, hemiK: 1 } },
  { id: 3, f0: 132, f1: 192, place: "palace", from: "palaceMorning", to: "palaceMorning", drift0: { el: 0 }, drift1: { el: 2 } },
  { id: 4, f0: 192, f1: 249, place: "palace", from: "palaceMorning", to: "palaceMorning", drift0: { el: 2 }, drift1: { el: 3.5 } },
  { id: 5, f0: 249, f1: 327, place: "palace", from: "palaceMorning", to: "palaceMorning", drift0: { el: 3.5 }, drift1: { el: 5, hemiK: 1.05 } },
  { id: 6, f0: 327, f1: 396, place: "workshop", from: "workshopForge", to: "workshopForge", drift0: { litK: 0.94 }, drift1: { litK: 1.02 } },
  { id: 7, f0: 396, f1: 477, place: "workshop", from: "workshopForge", to: "workshopForge", drift0: { litK: 1.02 }, drift1: { litK: 1.06 } },
  { id: 8, f0: 477, f1: 561, place: "workshop", from: "workshopForge", to: "workshopForge", drift0: { litK: 1.06, shadeK: 1 }, drift1: { litK: 0.98, shadeK: 0.88 } },
  { id: 9, f0: 561, f1: 639, place: "jarHall", from: "jarDusk", to: "jarDusk", drift0: { el: 2, star: -0.1 }, drift1: { el: -2.5, star: 0.08, hemiK: 0.92 } },
  { id: 10, f0: 639, f1: 738, place: "jarHall", from: "jarDusk", to: "jarLanternNight", drift0: { el: -2.5 }, drift1: {} },
  { id: 11, f0: 738, f1: 792, place: "jarHall", from: "jarLanternNight", to: "jarLanternNight" },
  { id: 12, f0: 792, f1: 873, place: "jarHall", from: "jarLanternNight", to: "jarLanternNight" },
  { id: 13, f0: 873, f1: 948, place: "market", from: "marketMorning", to: "marketMorning", drift0: { el: -2 }, drift1: { el: 0 } },
  { id: 14, f0: 948, f1: 1032, place: "market", from: "marketMorning", to: "marketMorning", drift0: { el: 0 }, drift1: { el: 2.5, hemiK: 1.04 } },
  { id: 15, f0: 1032, f1: 1131, place: "jarHall", from: "jarAfternoon", to: "jarAfternoon", drift0: { el: 2 }, drift1: { el: 0 } },
  { id: 16, f0: 1131, f1: 1206, place: "westGate", from: "westGateDawn", to: "westGateDawn", drift0: { el: -2, star: 0.12 }, drift1: { el: 0, star: 0 } },
  { id: 17, f0: 1206, f1: 1287, place: "westGate", from: "westGateDawn", to: "westGateDawn", drift0: { el: 0 }, drift1: { el: 2 } },
  { id: 18, f0: 1287, f1: 1365, place: "westGate", from: "westGateDawn", to: "westGateDawn", drift0: { el: 2 }, drift1: { el: 4, hemiK: 1.08, glowK: 0.9 } },
  { id: 19, f0: 1365, f1: 1428, place: "jarHall", from: "jarAfternoon", to: "jarAfternoon", drift0: { el: -3, az: -4 }, drift1: { el: -5, az: -7, litK: 1.03 } },
  { id: 20, f0: 1428, f1: 1491, place: "palace", from: "palaceLater", to: "palaceLater", drift0: { hemiK: 0.97 }, drift1: { hemiK: 1.02 } },
  { id: 21, f0: 1491, f1: 1560, place: "terrace", from: "terraceNight", to: "terraceNight", drift0: { star: -0.08 }, drift1: { star: 0 } },
  { id: 22, f0: 1560, f1: 1617, place: "terrace", from: "terraceNight", to: "terraceNight" },
  { id: 23, f0: 1617, f1: 1686, place: "terrace", from: "terraceNight", to: "terraceNight", drift0: { glowK: 1 }, drift1: { glowK: 1.15 } },
  { id: 24, f0: 1686, f1: 1770, place: "terrace", from: "terraceNight", to: "terraceNight", drift0: { star: 0, hemiK: 1 }, drift1: { star: 0.1, hemiK: 0.94 } },
];

/** structural subset of shots.ts ShotDef — pass shotAt(frame).shot directly */
export type ShotLike = { id: number; place: PlaceId; f0: number; f1: number };

export type LightSchedule = {
  shotId: number; place: PlaceId; from: MomentId; to: MomentId;
  /** smoothstepped position inside the shot, 0 at its first frame */
  t01: number; rawT: number;
  drift0: LightDrift; drift1: LightDrift;
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth01 = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };

/** frame (+ optional real shot from shotAt) -> which moments to blend.
 *  Pure/deterministic; hard cut = the boundary frame already belongs to
 *  the next shot (f0 inclusive), so light changes exactly on the cut. */
export function lightScheduleAt(frame: number, shot?: ShotLike): LightSchedule {
  const f = Math.min(FRAME_COUNT, Math.max(0, frame));
  const def = shot
    ? SHOT_LIGHTS.find((s) => s.id === shot.id)
    : SHOT_LIGHTS.find((s) => f >= s.f0 && f < s.f1) ?? SHOT_LIGHTS[SHOT_LIGHTS.length - 1];
  const f0 = shot ? shot.f0 : def ? def.f0 : 0;
  const f1 = shot ? shot.f1 : def ? def.f1 : FRAME_COUNT;
  const place = shot ? shot.place : def ? def.place : "terrace";
  const rawT = clamp01((f - f0) / Math.max(1, f1 - f0));
  return {
    shotId: shot ? shot.id : def ? def.id : SHOT_LIGHTS.length,
    place,
    from: def ? def.from : PLACE_MOMENT[place],
    to: def ? def.to : PLACE_MOMENT[place],
    t01: smooth01(rawT), rawT,
    drift0: def?.drift0 ?? {}, drift1: def?.drift1 ?? {},
  };
}

/** callers pass (u), (u, frame), (u, frame, shot) or (u, place, shot) —
 *  scene.tsx uses the last form; all resolve to the same schedule */
export type FrameOrPlaceOrShot = number | PlaceId | ShotLike;
export function lightScheduleAtU(u: number, a?: FrameOrPlaceOrShot, shot?: ShotLike): LightSchedule {
  const shotObj = shot ?? (a && typeof a === "object" ? a : undefined);
  const frame = typeof a === "number" ? a : Math.round(clamp01(u) * FRAME_COUNT);
  const sched = lightScheduleAt(frame, shotObj);
  // place-only call (no shot): honour the place's default moment
  if (typeof a === "string" && !shotObj && sched.place !== a) {
    return { ...sched, place: a, from: PLACE_MOMENT[a], to: PLACE_MOMENT[a], drift0: {}, drift1: {} };
  }
  return sched;
}

// ------------------------------------------- env two-tone sync (shared)
// environment.ts carries its own twoTone patch with FIXED sun/warm/cool
// uniforms (REDESIGN_PLACES §5.3: at night props would stay morning-lit).
// lights.ts writes these shared uniform objects every update from the shot
// preset; environment only has to import ENV_TWOTONE and Object.assign it
// into its shader uniforms instead of its local shadeUniforms — one line,
// no API change. Until then characters (paintedMaterial) are already synced
// via PAINT_LIGHT + directional light 0, and env Lambert props still get
// the per-place sun/hemi/practical from the rig.
export const ENV_TWOTONE = {
  uSunDir: PAINT_LIGHT.uSunDir,
  uWarm: { value: new THREE.Color(1.15, 1.05, 0.9) },
  uCool: { value: new THREE.Color(0.64, 0.7, 0.92) },
};

// ------------------------------------------------- legacy station blend
// Kept for API compatibility (old callers / debug): u-centres are now only
// approximate — the shot schedule above is the source of truth.
export const STATIONS = [
  { name: "palace", u: 0.08 },
  { name: "workshop", u: 0.27 },
  { name: "jarHall", u: 0.46 },
  { name: "market", u: 0.65 },
  { name: "westGate", u: 0.88 },
  { name: "terrace", u: 0.97 },
] as const;
export type StationName = PlaceId;
export const BLEND = 0.035;

/** blend weights over STATIONS at timeline u (legacy; sums to 1) */
export function stationWeights(u: number): number[] {
  const w = STATIONS.map(() => 0);
  const x = clamp01(u);
  for (let i = 0; i < STATIONS.length - 1; i++) {
    const b = (STATIONS[i].u + STATIONS[i + 1].u) / 2;
    if (x < b - BLEND) { w[i] = 1; return w; }
    if (x < b + BLEND) {
      const s = smooth01((x - (b - BLEND)) / (2 * BLEND));
      w[i] = 1 - s; w[i + 1] = s;
      return w;
    }
  }
  w[STATIONS.length - 1] = 1;
  return w;
}

// ------------------------------------------------------------------ grade
export type Grade = {
  sat: [number, number, number];
  saturation: [number, number, number]; // alias of sat
  ky: number[];
  tintS: [number, number];
  tintM: [number, number];
  tintH: [number, number];
  vig: [number, number];
  vignette: [number, number]; // alias of vig
  amount: number;
};

// Grade philosophy (Eratosthenes lesson): gentle S + modest sat trim only.
// Dark moments (forge / lantern night / terrace) lift blacks+mids so faces
// read; the grade changes on the hard cut with the light, blends only
// inside a shot whose moment itself changes (shot 10 dusk -> lantern).
type GradeCore = Omit<Grade, "saturation" | "vignette">;
const GRADES: Record<MomentId, GradeCore> = {
  palaceMorning: { // cool ceremony, shafts warm
    sat: [0.92, 1.0, 1.02], ky: [0.01, 0.11, 0.29, 0.6, 0.835, 0.945, 1],
    tintS: [0.002, 0.002], tintM: [0, 0], tintH: [0.002, 0.002], vig: [0.14, 0.44], amount: 1,
  },
  palaceLater: { // flatter, humbler — less contrast, less sat
    sat: [0.92, 0.98, 1.0], ky: [0.016, 0.125, 0.305, 0.605, 0.84, 0.95, 1],
    tintS: [0.003, 0.001], tintM: [0, 0], tintH: [0.001, 0.001], vig: [0.12, 0.46], amount: 1,
  },
  workshopForge: { // darkest set: lifted blacks, warm shadows, fire sat
    sat: [0.9, 1.0, 1.03], ky: [0.03, 0.145, 0.325, 0.615, 0.845, 0.95, 1],
    tintS: [0.01, -0.004], tintM: [0.002, -0.001], tintH: [-0.002, 0.003], vig: [0.2, 0.4], amount: 1,
  },
  jarDusk: { // blue hour falling, ember highlights
    sat: [0.92, 1.0, 1.02], ky: [0.022, 0.135, 0.315, 0.61, 0.84, 0.95, 1],
    tintS: [0.002, 0.006], tintM: [0, 0.001], tintH: [0.003, 0.001], vig: [0.15, 0.43], amount: 1,
  },
  jarLanternNight: { // lantern pools on blue dark; faces lifted, drop holds
    sat: [0.92, 1.01, 1.03], ky: [0.032, 0.15, 0.33, 0.62, 0.845, 0.95, 1],
    tintS: [-0.002, 0.008], tintM: [0.001, 0.001], tintH: [0.004, 0.0], vig: [0.18, 0.41], amount: 1,
  },
  jarAfternoon: { // bright still proof light, flattest grade
    sat: [0.92, 0.98, 1.0], ky: [0.01, 0.12, 0.31, 0.62, 0.85, 0.95, 1],
    tintS: [0.004, 0.0], tintM: [0, 0], tintH: [0.0, 0.001], vig: [0.09, 0.5], amount: 1,
  },
  marketMorning: { // clear next-morning calm
    sat: [0.92, 1.0, 1.02], ky: [0.01, 0.115, 0.3, 0.615, 0.85, 0.95, 1],
    tintS: [0.004, 0.0], tintM: [0, 0], tintH: [0.0, 0.001], vig: [0.1, 0.48], amount: 1,
  },
  westGateDawn: { // rose horizon, blue shade, lifted foreground
    sat: [0.94, 1.02, 1.04], ky: [0.026, 0.14, 0.325, 0.62, 0.845, 0.95, 1],
    tintS: [0.004, 0.004], tintM: [0.001, 0.0], tintH: [0.004, 0.0], vig: [0.13, 0.44], amount: 1,
  },
  terraceNight: { // deep blue, stars; blacks lifted so jar/faces read
    sat: [0.9, 0.98, 1.0], ky: [0.036, 0.155, 0.335, 0.625, 0.85, 0.955, 1],
    tintS: [-0.004, 0.01], tintM: [-0.001, 0.002], tintH: [0.0, 0.002], vig: [0.16, 0.42], amount: 1,
  },
};

const lerpN = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp2 = (a: [number, number], b: [number, number], t: number): [number, number] =>
  [lerpN(a[0], b[0], t), lerpN(a[1], b[1], t)];
const lerp3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] =>
  [lerpN(a[0], b[0], t), lerpN(a[1], b[1], t), lerpN(a[2], b[2], t)];

/** grade for one moment (no blending) */
export function gradeForMoment(m: MomentId): Grade {
  const g = GRADES[m];
  const sat: [number, number, number] = [...g.sat];
  const vig: [number, number] = [...g.vig];
  return {
    sat, saturation: sat, ky: [...g.ky],
    tintS: [...g.tintS], tintM: [...g.tintM], tintH: [...g.tintH],
    vig, vignette: vig, amount: g.amount,
  };
}

/** shot grade at u — pass frame and/or shotAt(frame).shot when available;
 *  hard cut changes grade with the light, blend only inside the shot. */
export function gradeAt(u: number, frame?: FrameOrPlaceOrShot, shot?: ShotLike): Grade {
  const s = lightScheduleAtU(u, frame, shot);
  if (s.from === s.to || s.t01 === 0) return gradeForMoment(s.from);
  if (s.t01 === 1) return gradeForMoment(s.to);
  const a = GRADES[s.from], b = GRADES[s.to], t = s.t01;
  const sat = lerp3(a.sat, b.sat, t);
  const vig = lerp2(a.vig, b.vig, t);
  return {
    sat, saturation: sat,
    ky: a.ky.map((k, i) => lerpN(k, b.ky[i], t)),
    tintS: lerp2(a.tintS, b.tintS, t), tintM: lerp2(a.tintM, b.tintM, t),
    tintH: lerp2(a.tintH, b.tintH, t),
    vig, vignette: vig, amount: lerpN(a.amount, b.amount, t),
  };
}
