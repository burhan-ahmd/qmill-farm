// AGENT 3 (ENVIRONMENT/SCENE) — Ferdinand Cheval, Palais idéal, Hauterives 1879–1912.
// One continuous storybook set the camera travels along +x (lane at z=0, buildings z≈-9):
// French village (café, bakery, post office, church) -> sunflower/lavender/wheat fields ->
// riverbank of strange sculpted stones + arched bridge -> Cheval's cottage + vegetable
// garden -> the PALACE, which GROWS in 5 cumulative stage groups (dyn.palaceStages,
// coordinator reveals/scales them by u; see ENVIRONMENT.md + PALACE_REVEAL) -> mairie
// (burial refused) -> cemetery with Cheval's tomb -> monument dressing at the palace front
// (dyn.monument, hidden until "today"). VISUAL FIX 2026-12-11: camera travels z +6..+19, so NOTHING tall/large
// lives between lens and lane - foreground is a LOW ground layer (z +3.5, height <=0.55:
// broken low fences with sightline gaps, tiny ground flowers/grass), trees/lamps all
// behind the lane (z<0), branches shrunk+raised to y~7.5. Depth bands: dark fg meadow /
// lane / sandy forecourt / hazy 2nd house row z~-20 / hazy hills z~-40..-62.
// Deterministic: seeded rng only, no per-frame randomness, no animation in here — every
// moving/glowing thing is handed to the coordinator through `dyn`.
// TEMPLATE LOOK (2026-12-11 redirect, SKILL preflight): the bridge look files are copied
// INTO this folder and used, not improvised — paint.ts (HD painted textures), build.ts
// (Batch/house/kitClone, two-tone lam() materials), props.ts (code-built kit), shade.ts
// (two-tone warm-lit/cool-shade on EVERY world material), lights.ts (per-place presets),
// world.ts (sky dome + preset rig, adapted from bridge/world.ts). Ink pass + DOF live in
// Cheval.tsx. Signs use fitText from ./framing (text never hangs off its board; geometry
// is fixed, never the text shrunk). Foreground rule: nothing recognisable-less within
// ~2 m of the travelling lens — fg is low fences/flowers only (stone piles lane-side), no branches,
// no balls; trees/lamps behind the lane.
import * as THREE from "three";
import { makeKit } from "./props";
import {
  grassHD, cobbleHD, waterNear, roofHD, facadeHD, stoneHD, planksHD, bed, ctex, rep, rng,
} from "./paint";
import { Batch, house as buildHouse } from "./build";
import { twoTone } from "./shade";
import { makeSkyDome, applyLightPreset, contactShadow, NOINK } from "./world";
import type { LightName } from "./world";
import { fitText, assertScene, checkReadable } from "./framing";

const INK = "#2a1e2e";
const TRIM = "#453228"; // ink-brown edge trim (no ink post pass in Cheval - trim is painted geometry)
/** darken a hex colour (side walls / roof undersides read as shaded planes, not flat fronts) */
const shade = (hex: string, f: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * f));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
};
type V3 = [number, number, number];

/** set map: x centres of every zone (lane z=0, camera travels -x -> +x) */
export const SET_X = {
  villageStart: -62, cafe: -55, bakery: -47, postOffice: -39, church: -30.5,
  fields: -21, riverbank: -9, bridge: -6, chevalHome: 7, garden: 8.5,
  palace: 26, palaceZ: -8.5, mairie: 42, cemetery: 52, tomb: 54.5, villageEnd: 62,
} as const;

/** suggested palace growth windows (film fraction u); stages are CUMULATIVE — once a
 *  stage is revealed it stays. Coordinator: visible = u >= from; grow scale.y 0.15->1
 *  across [from, full] (stage origin is at palace ground, so it rises out of the earth). */
export const PALACE_REVEAL = [
  { stage: 0, from: 0.29, full: 0.345, what: "foundation platform, string lines, first low wall + niche" },
  { stage: 1, from: 0.37, full: 0.46, what: "outer walls: arched gallery, columns, carved faces, shell/fossil pebble skin" },
  { stage: 2, from: 0.505, full: 0.56, what: "three stone giants + swan staircase (lantern-light beat)" },
  { stage: 3, from: 0.56, full: 0.63, what: "temples, minaret + domes, stone palms, elephant/stag/pelican/flamingo" },
  { stage: 4, from: 0.63, full: 0.71, what: "full palace: upper gallery, grotto, fountain, pinnacles; inscription wall (dyn.inscription — keep hidden until u≈0.705, then reveal for the numbers beat)" },
] as const;

export type LanternRef = {
  group: THREE.Group;
  /** translucent halo sphere — coordinator sets glowMat.opacity (0 day, ~0.35 night) + scale pulse */
  glow: THREE.Mesh; glowMat: THREE.MeshBasicMaterial;
  /** bulb material — coordinator sets emissiveIntensity / color for lantern light */
  bulbMat: THREE.MeshLambertMaterial;
  x: number; z: number;
};
export type BirdRef = { group: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh; phase: number };

export type EnvDyn = {
  /** 5 cumulative palace stage groups, origin at palace ground centre (26, 0, -8.5).
   *  All start visible=false. Reveal per PALACE_REVEAL; scale.y grows upward. */
  palaceStages: THREE.Group[];
  palace: THREE.Group;
  /** inscription wall inside stage 4 ("10,000 DAYS / 93,000 HOURS") — hide until u≈0.705 */
  inscription: THREE.Group;
  /** translucent dream-palace silhouette above the lane (u≈0.07 ghost beat), starts hidden */
  dreamGhost: THREE.Group;
  /** present-day dressing at palace front: rope barrier, plaque, benches, kiosk. Starts hidden; show u>=0.92 */
  monument: THREE.Group;
  /** Cheval's tomb inside the cemetery. Starts hidden; reveal u≈0.86 (cemetery itself always visible) */
  tomb: THREE.Group;
  lanterns: LanternRef[];
  clouds: THREE.Group[];
  sunDisc: THREE.Mesh;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  /** river surface texture — coordinator scrolls offset.x slowly for flowing water */
  waterTex: THREE.Texture;
  river: THREE.Mesh;
  fountainJet: THREE.Mesh;
  fountainWater: THREE.Mesh;
  clockHour: THREE.Group; clockMinute: THREE.Group;
  weathervane: THREE.Group;
  flags: THREE.Group[];
  birds: BirdRef[];
  /** the strange stone that trips Cheval, on the lane at x=-52 — highlight ring for the hook */
  heroStone: THREE.Group; heroStoneRing: THREE.Mesh;
  /** plane-tree crowns with OWN materials — coordinator tints them for seasons passing (u≈0.37) */
  crowns: THREE.Mesh[];
  /** sunflower heads (sway rotation.z gently) */
  sunflowerHeads: THREE.Group[];
  meshCount: number; instancedCount: number;
  /** template sky dome (world.ts) — already in root; preset drives its colours */
  skyDome: THREE.Mesh;
  /** per-place light preset (lights.ts/world.ts): two-tone uniforms + sky + sun/hemi
   *  values + fog. scene.tsx: call dyn.setLightPreset(presetForU(u)) on beat change
   *  (exported from ./world) and assign the returned fog to scene.fog. Sun position
   *  animation in scene.tsx is untouched. */
  setLightPreset: (name: LightName) => THREE.Fog;
  /** readable sign boards for checkReadable/assertScene wiring (framing.ts) */
  signs: THREE.Object3D[];
};

// ---------- cached materials / geometries (chunk-render performance) ----------
const M: Record<string, THREE.MeshLambertMaterial> = {};
const mat = (c: string) => (M[c] ??= twoTone(new THREE.MeshLambertMaterial({ color: new THREE.Color(c) })));
const TM: Record<string, THREE.MeshLambertMaterial> = {};
const texMat = (key: string, make: () => THREE.Texture) =>
  (TM[key] ??= twoTone(new THREE.MeshLambertMaterial({ map: make() })));
const GEO: Record<string, THREE.BufferGeometry> = {};
const geo = (key: string, make: () => THREE.BufferGeometry) => (GEO[key] ??= make());
const r2 = (n: number) => Math.round(n * 50) / 50;

const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  o.castShadow = true; o.receiveShadow = true;
  return o;
};
const add = <T extends THREE.Object3D>(p: THREE.Object3D, o: T): T => { p.add(o); return o; };
/** box, y = base */
const box = (p: THREE.Object3D, w: number, h: number, d: number, c: string, x: number, y: number, z: number, ry = 0) =>
  add(p, mesh(geo(`b${r2(w)},${r2(h)},${r2(d)}`, () => new THREE.BoxGeometry(w, h, d)), mat(c), x, y + h / 2, z, 0, ry, 0));
/** cylinder, y = base, r0 bottom r1 top */
const cyl = (p: THREE.Object3D, r0: number, r1: number, h: number, c: string, x: number, y: number, z: number, seg = 12) =>
  add(p, mesh(geo(`c${r2(r0)},${r2(r1)},${r2(h)},${seg}`, () => new THREE.CylinderGeometry(r1, r0, h, seg)), mat(c), x, y + h / 2, z));
/** sphere, y = centre */
const ball = (p: THREE.Object3D, r: number, c: string, x: number, y: number, z: number, sy = 1, sx = 1, sz = 1) => {
  const o = add(p, mesh(geo(`s${r2(r)}`, () => new THREE.SphereGeometry(r, 16, 12)), mat(c), x, y, z));
  o.scale.set(sx, sy, sz); return o;
};
const cone = (p: THREE.Object3D, r: number, h: number, c: string, x: number, y: number, z: number, seg = 14) =>
  add(p, mesh(geo(`k${r2(r)},${r2(h)},${seg}`, () => new THREE.ConeGeometry(r, h, seg)), mat(c), x, y + h / 2, z));
const torus = (p: THREE.Object3D, r: number, t: number, c: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2) =>
  add(p, mesh(geo(`t${r2(r)},${r2(t)},${r2(arc)}`, () => new THREE.TorusGeometry(r, t, 8, 22, arc)), mat(c), x, y, z, rx, ry, rz));
/** tube between two points (branches, rails, ropes, bicycle frame, swan necks) */
const tube = (p: THREE.Object3D, a: V3, b: V3, r: number, c: string) => {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const o = mesh(geo(`u${r2(r)},${r2(len)}`, () => new THREE.CylinderGeometry(r, r, len, 7)), mat(c));
  o.position.copy(va).add(vb).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
  return add(p, o);
};
const grp = (p: THREE.Object3D, x = 0, y = 0, z = 0, ry = 0) => {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g); return g;
};
/** gable prism roof: ridge along x, base y=0 */
const prism = (p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, ry = 0) => {
  const g = geo(`p${r2(w)},${r2(h)},${r2(d)}`, () => {
    const hw = w / 2, hd = d / 2;
    const A: V3 = [-hw, 0, -hd], B: V3 = [hw, 0, -hd], C: V3 = [hw, 0, hd], D: V3 = [-hw, 0, hd];
    const E: V3 = [-hw, h, 0], F: V3 = [hw, h, 0];
    const quads: V3[][] = [[D, C, F, E], [B, A, E, F]];
    const tris: V3[] = [];
    quads.forEach(([a, b, c, dd]) => tris.push(a, b, c, a, c, dd));
    tris.push(A, D, E, C, B, F);
    const pos = new Float32Array(tris.flat());
    const uv = new Float32Array(tris.flatMap((v) => [(v[0] + hw) / 2.2, (v[1] + v[2]) / 2.2]));
    const bg = new THREE.BufferGeometry();
    bg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    bg.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    bg.computeVertexNormals();
    return bg;
  });
  return add(p, mesh(g, m, x, y, z, 0, ry, 0));
};

type Inst = { x: number; y: number; z: number; s?: number; sy?: number; ry?: number; rz?: number; c?: string };
let instancedTotal = 0;
const instanced = (p: THREE.Object3D, g: THREE.BufferGeometry, c: string, list: Inst[]) => {
  const im = new THREE.InstancedMesh(g, twoTone(new THREE.MeshLambertMaterial({ color: new THREE.Color(c) })), list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  list.forEach((t, i) => {
    e.set(0, t.ry ?? 0, t.rz ?? 0); q.setFromEuler(e);
    v.set(t.x, t.y, t.z); sc.set(t.s ?? 1, t.sy ?? t.s ?? 1, t.s ?? 1);
    m4.compose(v, q, sc); im.setMatrixAt(i, m4);
    if (t.c) im.setColorAt(i, new THREE.Color(t.c));
  });
  im.receiveShadow = true; im.castShadow = false;
  instancedTotal += list.length;
  return add(p, im);
};

// ---------- custom painted textures (palace pebble skin etc.) ----------
/** Cheval's signature skin: hundreds of river pebbles, shells, spirals + fossil dots in mortar */
const pebbleTex = (key: string, base: string, cols: string[]) => ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 46; i++) { // mortar blotches
    g.fillStyle = `rgba(${r() > 0.5 ? "255,246,225" : "70,58,44"},.10)`;
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 24 + r() * 60, 14 + r() * 34, r() * 3, 0, 7); g.fill();
  }
  for (let i = 0; i < 620; i++) { // embedded pebbles
    const x = r() * 512, y = r() * 512, rad = 5 + r() * 13;
    g.fillStyle = cols[Math.floor(r() * cols.length) % cols.length];
    g.strokeStyle = "rgba(62,50,38,.55)"; g.lineWidth = 1.6;
    g.beginPath(); g.ellipse(x, y, rad, rad * (0.62 + r() * 0.4), r() * 3, 0, 7); g.fill(); g.stroke();
    g.fillStyle = "rgba(255,255,255,.28)";
    g.beginPath(); g.ellipse(x - rad * 0.3, y - rad * 0.3, rad * 0.34, rad * 0.2, -0.6, 0, 7); g.fill();
  }
  for (let i = 0; i < 26; i++) { // shells: fan arcs
    const x = r() * 512, y = r() * 512, rad = 9 + r() * 10;
    g.fillStyle = "#f2e3c8"; g.strokeStyle = "rgba(120,90,60,.8)"; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(x, y); g.arc(x, y, rad, Math.PI * 1.05, Math.PI * 1.95); g.closePath(); g.fill(); g.stroke();
    for (let k = 0; k < 5; k++) {
      const a = Math.PI * (1.12 + k * 0.19);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); g.stroke();
    }
  }
  for (let i = 0; i < 18; i++) { // ammonite spirals
    const x = r() * 512, y = r() * 512;
    g.strokeStyle = "rgba(96,72,50,.9)"; g.lineWidth = 2.4; g.beginPath();
    for (let a = 0; a < Math.PI * 5; a += 0.35) {
      const rad = 1.5 + a * 1.15, px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      a === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
    }
    g.stroke();
  }
  for (let i = 0; i < 90; i++) { // fossil dots / sparkle grit
    g.fillStyle = r() > 0.5 ? "rgba(255,250,235,.75)" : "rgba(80,64,48,.6)";
    g.beginPath(); g.arc(r() * 512, r() * 512, 1.6 + r() * 2.2, 0, 7); g.fill();
  }
});
const PEBBLE_COLS = ["#c9b18c", "#b7a27e", "#d8c39c", "#a8a29a", "#c4a189", "#9db3a8", "#e2d3ae"];
const pebbleMat = (rx = 3, ry = 2) =>
  texMat(`pebble${rx},${ry}`, () => rep(pebbleTex("chevalPebble", "#8d7c62", PEBBLE_COLS), rx, ry));
const pebbleWarmMat = (rx = 2, ry = 2) =>
  texMat(`pebbleW${rx},${ry}`, () => rep(pebbleTex("chevalPebbleWarm", "#97805f",
    ["#d9b98a", "#c8a878", "#e5cfa4", "#b98d68", "#c9b18c", "#a8a29a"]), rx, ry));
const stoneMat = (rx = 3, ry = 2) => texMat(`stone${rx},${ry}`, () => rep(stoneHD("chevalStone"), rx, ry));
const plankMat = (rx = 2, ry = 2) => texMat(`plank${rx},${ry}`, () => rep(planksHD(), rx, ry));
const roofMat = (c: string) => texMat(`roof${c}`, () => rep(roofHD(c), 3, 2));
const bedMat = () => texMat("riverbed", () => rep(bed(), 8, 3));

// ---------- signs (backwards pattern: fitText measures real glyphs, text never overflows) ----------
const signTex = (lines: string[], bg: string, fg: string, w: number, h: number) => {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const g = cv.getContext("2d")!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = INK; g.lineWidth = Math.max(6, w * 0.028); g.strokeRect(9, 9, w - 18, h - 18);
  g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(20, 20, w - 40, h - 40);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
  const fitted = fitText(g, lines.join(" "), w * 0.82, h * 0.7,
    { font: "900 {px}px Georgia, serif", maxLines: lines.length, startPx: 130 });
  g.font = `900 ${fitted.px}px Georgia, serif`;
  lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * fitted.px * 1.14));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
};
const SIGNS: THREE.Object3D[] = [];
const sign = (p: THREE.Object3D, lines: string[], w: number, h: number, x: number, y: number, z: number,
  bg = "#f4e8c8", fg: string = INK, ry = 0) => {
  const g = grp(p, x, y, z, ry);
  SIGNS.push(g);
  const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.09),
    [mat("#6d4a2e"), mat("#6d4a2e"), mat("#6d4a2e"), mat("#6d4a2e"),
     new THREE.MeshBasicMaterial({ map: signTex(lines, bg, fg, 512, Math.max(96, Math.round(512 * h / w))) }), // unlit sign face: text stays readable (bridge pattern)
     mat("#6d4a2e")]);
  board.castShadow = true; g.add(board);
  const backing = box(g, w + 0.16, h + 0.16, 0.05, TRIM, 0, -(h + 0.16) / 2, -0.055); // ink silhouette edge
  backing.castShadow = false;
  return g;
};
const signPost = (p: THREE.Object3D, lines: string[], w: number, h: number, x: number, z: number, bg?: string, fg?: string, ry = 0) => {
  cyl(p, 0.07, 0.09, 2.5, "#5d4028", x, 0, z, 8);
  return sign(p, lines, w, h, x, 2.15, z + 0.06, bg, fg, ry);
};

// ---------- registries filled during build, handed out via dyn ----------
let LANTERNS: LanternRef[] = [];
let CROWNS: THREE.Mesh[] = [];
let SUNFLOWERS: THREE.Group[] = [];
let FLAGS: THREE.Group[] = [];

const SC = "#c9b18c", SC2 = "#b7a27e", SC3 = "#d8c39c", SC_D = "#8d7c62";
const WOOD = "#8a5f3a", WOOD_D = "#5d4028", IRON = "#33363e";

/** arched opening frame: two jambs + half-torus arch + keystone; dark inset optional */
const arch = (p: THREE.Object3D, w: number, h: number, x: number, y: number, z: number,
  c = SC, inset?: string, depth = 0.34) => {
  const g = grp(p, x, y, z);
  box(g, 0.3, h, depth, c, -w / 2, 0, 0); box(g, 0.3, h, depth, c, w / 2, 0, 0);
  torus(g, w / 2, 0.17, c, 0, h, 0, 0, 0, 0, Math.PI);
  box(g, 0.34, 0.52, depth + 0.08, SC3, 0, h + w / 2 - 0.3, 0); // keystone
  if (inset) {
    const inner = box(g, w - 0.1, h + w / 2 - 0.15, 0.08, inset, 0, 0, -depth / 2);
    inner.castShadow = false;
  }
  return g;
};
/** classical column: plinth, fluted-look shaft (rings), capital */
const column = (p: THREE.Object3D, h: number, r: number, x: number, y: number, z: number, c = SC3) => {
  const g = grp(p, x, y, z);
  box(g, r * 2.7, r * 0.9, r * 2.7, SC2, 0, 0, 0);
  cyl(g, r * 1.15, r * 1.3, r * 0.8, c, 0, r * 0.9, 0, 12);
  cyl(g, r * 0.92, r, h - r * 2.6, c, 0, r * 1.7, 0, 14);
  for (let i = 1; i <= 2; i++) torus(g, r * 1.02, r * 0.12, SC2, 0, r * 1.7 + (h - r * 2.6) * i / 3, 0, Math.PI / 2);
  cyl(g, r * 1.35, r * 0.95, r * 0.9, c, 0, h - r * 0.9, 0, 12);
  box(g, r * 2.7, r * 0.55, r * 2.7, SC2, 0, h - r * 0.55, 0);
  return g;
};
/** carved stone face relief (palace niches, giants' medallions, tomb) — every face differs by seed */
const carvedFace = (p: THREE.Object3D, x: number, y: number, z: number, s: number, seed: number, c = SC3) => {
  const r = rng(seed), g = grp(p, x, y, z);
  const disc = cyl(g, 0.52 * s, 0.52 * s, 0.14 * s, SC2, 0, -0.52 * s, -0.05, 20);
  disc.rotation.x = Math.PI / 2;
  ball(g, 0.4 * s, c, 0, 0, 0.1 * s, 1.18, 0.88, 0.62);                       // head
  const nose = cone(g, 0.1 * s, 0.42 * s, c, 0, -0.22 * s, 0.42 * s, 8); nose.rotation.x = 1.25;
  ball(g, 0.075 * s, SC_D, -0.16 * s, 0.14 * s, 0.4 * s, 0.8);                // eyes
  ball(g, 0.075 * s, SC_D, 0.16 * s, 0.14 * s, 0.4 * s, 0.8);
  const browL = box(g, 0.24 * s, 0.06 * s, 0.08 * s, SC2, -0.16 * s, 0.27 * s, 0.4 * s); browL.rotation.z = 0.16 + r() * 0.2;
  const browR = box(g, 0.24 * s, 0.06 * s, 0.08 * s, SC2, 0.16 * s, 0.27 * s, 0.4 * s); browR.rotation.z = -0.16 - r() * 0.2;
  torus(g, 0.15 * s, 0.045 * s, SC_D, 0, -0.3 * s, 0.4 * s, 0, 0, Math.PI + (r() - 0.5) * 0.5, Math.PI * 0.8); // mouth
  for (let i = 0; i < 5; i++) { // hair / laurel curls
    const a = Math.PI * (0.1 + i * 0.2);
    ball(g, 0.13 * s, i % 2 ? SC2 : "#9db3a8", Math.cos(a) * 0.42 * s, Math.sin(a) * 0.48 * s + 0.08 * s, 0.18 * s);
  }
  if (seed % 3 === 0) ball(g, 0.2 * s, SC2, 0, -0.52 * s, 0.3 * s, 1.25, 1, 0.6); // beard
  return g;
};
/** vine: wandering stem tube + leaf blobs + occasional grapes/flowers */
const vine = (p: THREE.Object3D, x: number, y: number, z: number, h: number, seed: number, grapes = false) => {
  const r = rng(seed), g = grp(p, x, y, z);
  let px = 0;
  for (let i = 0; i < 5; i++) {
    const nx = px + (r() - 0.5) * 0.7;
    tube(g, [px, i * h / 5, 0], [nx, (i + 1) * h / 5, 0.06], 0.035, "#5d6d3a");
    for (let k = 0; k < 2; k++)
      ball(g, 0.17 + r() * 0.13, ["#4c7a3d", "#5d8f47", "#6da354"][k % 3],
        nx + (r() - 0.5) * 0.55, (i + r()) * h / 5, 0.14 + r() * 0.12, 0.75);
    if (grapes && i % 2 === 1) for (let k = 0; k < 5; k++)
      ball(g, 0.06, "#6a3a72", nx + 0.24 + (r() - 0.5) * 0.14, i * h / 5 + 0.2 - k * 0.1, 0.3);
    px = nx;
  }
  return g;
};

// ---------- trees (each species its own silhouette) ----------
const planeTree = (p: THREE.Object3D, x: number, z: number, s = 1, seed = 1) => {
  const r = rng(seed), g = grp(p, x, 0, z);
  const trunk = cyl(g, 0.17 * s, 0.27 * s, 3.15 * s, "#8a7a64", 0, 0, 0, 10);
  trunk.rotation.z = (r() - 0.5) * 0.08;
  for (let i = 0; i < 5; i++) { // pollarded knobbly branches, crown lifted clear of signs/faces
    const a = i / 5 * Math.PI * 2 + r();
    tube(g, [0, 2.95 * s, 0], [Math.cos(a) * 0.92 * s, (3.95 + r() * 0.4) * s, Math.sin(a) * 0.92 * s], 0.085 * s, "#7a6a54");
    ball(g, 0.13 * s, "#7a6a54", Math.cos(a) * 0.92 * s, (4.0 + r() * 0.4) * s, Math.sin(a) * 0.92 * s);
  }
  ball(g, 1.12 * s, "#33582e", 0, 4.62 * s, 0, 0.42).castShadow = false; // dark under-crown = ink separation
  const crownMat = twoTone(new THREE.MeshLambertMaterial({ color: new THREE.Color("#55853f") }));
  const crown = add(g, mesh(geo(`s${r2(1.28 * s)}`, () => new THREE.SphereGeometry(1.28 * s, 16, 12)), crownMat, 0, 5.08 * s, 0));
  crown.scale.y = 0.74; CROWNS.push(crown);
  ball(g, 0.72 * s, "#639a49", 0.95 * s, 4.62 * s, 0.3 * s, 0.78);
  ball(g, 0.64 * s, "#44703a", -0.92 * s, 4.78 * s, -0.25 * s, 0.78);
  ball(g, 0.52 * s, "#74a852", 0.25 * s, 5.78 * s, -0.4 * s, 0.72);
  return g;
};
const cypress = (p: THREE.Object3D, x: number, z: number, s = 1) => {
  const g = grp(p, x, 0, z);
  cyl(g, 0.09 * s, 0.13 * s, 0.7 * s, WOOD_D, 0, 0, 0, 8);
  cone(g, 0.62 * s, 3.6 * s, "#2f5d3a", 0, 0.5 * s, 0, 12);
  cone(g, 0.44 * s, 2.6 * s, "#386b44", 0, 1.7 * s, 0, 12);
  ball(g, 0.16 * s, "#2f5d3a", 0, 4.35 * s, 0, 1.5);
  return g;
};
const pineTree = (p: THREE.Object3D, x: number, z: number, s = 1) => {
  const g = grp(p, x, 0, z);
  const t = cyl(g, 0.16 * s, 0.26 * s, 3.1 * s, "#7a4a30", 0, 0, 0, 9); t.rotation.z = 0.07;
  ball(g, 1.45 * s, "#375f2e", 0.25 * s, 4.05 * s, 0, 0.32, 1.25, 1.05); // umbrella canopy
  ball(g, 0.95 * s, "#44703a", -0.75 * s, 3.75 * s, 0.45 * s, 0.34);
  ball(g, 0.85 * s, "#55853f", 1.05 * s, 3.8 * s, -0.45 * s, 0.34);
  return g;
};
const willow = (p: THREE.Object3D, x: number, z: number, s = 1) => {
  const g = grp(p, x, 0, z);
  const t = cyl(g, 0.24 * s, 0.36 * s, 2.7 * s, "#6d4a2e", 0, 0, 0, 10); t.rotation.z = 0.16;
  ball(g, 1.28 * s, "#6da354", 0.45 * s, 4.05 * s, 0, 0.7);
  const r = rng(99);
  for (let i = 0; i < 14; i++) { // drooping curtain strands
    const a = i / 14 * Math.PI * 2;
    tube(g, [0.45 * s + Math.cos(a) * 1.05 * s, 4.3 * s, Math.sin(a) * 1.05 * s],
      [0.45 * s + Math.cos(a) * 1.32 * s, (1.5 + r() * 0.7) * s, Math.sin(a) * 1.32 * s], 0.055 * s,
      i % 2 ? "#8fcc5f" : "#6da354");
  }
  return g;
};
const fruitTree = (p: THREE.Object3D, x: number, z: number, fruit: string, s = 1, seed = 3) => {
  const r = rng(seed), g = grp(p, x, 0, z);
  cyl(g, 0.11 * s, 0.17 * s, 1.9 * s, "#6d4a2e", 0, 0, 0, 9);
  ball(g, 0.9 * s, "#44703a", 0, 2.85 * s, 0, 0.88);
  ball(g, 0.62 * s, "#55853f", 0.65 * s, 2.45 * s, 0.25 * s, 0.82);
  ball(g, 0.56 * s, "#375f2e", -0.6 * s, 2.55 * s, -0.2 * s, 0.82);
  for (let i = 0; i < 16; i++) {
    const a = r() * Math.PI * 2, b = r() * Math.PI - Math.PI / 2;
    ball(g, 0.085 * s, fruit, Math.cos(a) * Math.cos(b) * 0.92 * s, 2.85 * s + Math.sin(b) * 0.8 * s, Math.sin(a) * Math.cos(b) * 0.92 * s);
  }
  return g;
};
/** stone palm (palace sculpture) or living palm, same builder */
const palm = (p: THREE.Object3D, x: number, y: number, z: number, s: number, c: string, leaf: string) => {
  const g = grp(p, x, y, z);
  let px = 0;
  for (let i = 0; i < 5; i++) { // curved segmented trunk
    cyl(g, 0.17 * s, 0.2 * s, 0.85 * s, c, px, i * 0.8 * s, 0, 10);
    torus(g, 0.2 * s, 0.045 * s, SC2, px, (i + 1) * 0.8 * s, 0, Math.PI / 2);
    px += 0.14 * s;
  }
  for (let i = 0; i < 9; i++) { // fronds
    const a = i / 9 * Math.PI * 2;
    const tip: V3 = [px + Math.cos(a) * 1.9 * s, 4.55 * s, Math.sin(a) * 1.9 * s];
    tube(g, [px, 4.15 * s, 0], [(px + tip[0]) / 2, 5.05 * s, tip[2] / 2], 0.06 * s, leaf);
    tube(g, [(px + tip[0]) / 2, 5.05 * s, tip[2] / 2], tip, 0.045 * s, leaf);
    ball(g, 0.3 * s, leaf, tip[0] * 0.92, tip[1] + 0.08 * s, tip[2] * 0.92, 0.4, 1.6, 0.7);
  }
  ball(g, 0.17 * s, "#c8a13a", px - 0.2 * s, 3.95 * s, 0.15 * s);
  ball(g, 0.15 * s, "#b98d2e", px + 0.22 * s, 3.9 * s, -0.12 * s);
  return g;
};

// ---------- street furniture / clutter ----------
const lampPost = (p: THREE.Object3D, x: number, z: number, h = 3.4) => {
  const g = grp(p, x, 0, z);
  cyl(g, 0.2, 0.3, 0.4, IRON, 0, 0, 0, 10);
  cyl(g, 0.05, 0.08, h - 0.7, IRON, 0, 0.35, 0, 8);
  torus(g, 0.11, 0.035, IRON, 0, h * 0.45, 0, Math.PI / 2);
  torus(g, 0.1, 0.03, IRON, 0, h - 0.78, 0, Math.PI / 2);
  box(g, 0.44, 0.07, 0.44, IRON, 0, h - 0.72, 0);
  const bulbMat = new THREE.MeshLambertMaterial({ color: new THREE.Color("#ffe9b0"), emissive: new THREE.Color("#ffb84a"), emissiveIntensity: 0.12 });
  const bulb = add(g, mesh(geo("lampbulb", () => new THREE.BoxGeometry(0.34, 0.46, 0.34)), bulbMat, 0, h - 0.42, 0));
  bulb.castShadow = false;
  for (const [dx, dz] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]] as const)
    box(g, 0.05, 0.52, 0.05, IRON, dx, h - 0.68, dz);
  const cap = cone(g, 0.4, 0.34, IRON, 0, h - 0.16, 0, 4); cap.rotation.y = Math.PI / 4;
  ball(g, 0.06, "#c8a13a", 0, h + 0.24, 0);
  const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffcf7a"), transparent: true, opacity: 0, depthWrite: false });
  const glow = add(g, mesh(geo("lampglow", () => new THREE.SphereGeometry(0.85, 14, 10)), glowMat, 0, h - 0.42, 0));
  glow.castShadow = false; glow.receiveShadow = false;
  LANTERNS.push({ group: g, glow, glowMat, bulbMat, x, z });
  return g;
};
/** hand lantern on a garden post / hanging — Cheval's night-work light */
const handLantern = (p: THREE.Object3D, x: number, y: number, z: number, post = true) => {
  const g = grp(p, x, y, z);
  if (post) { cyl(g, 0.05, 0.07, 1.5, WOOD_D, 0, -1.5, 0, 8); tube(g, [0, -0.05, 0], [0.34, 0.12, 0], 0.035, WOOD_D); }
  const hx = post ? 0.38 : 0;
  torus(g, 0.09, 0.025, IRON, hx, 0.02, 0);
  cone(g, 0.2, 0.18, IRON, hx, -0.22, 0, 10);
  const bulbMat = new THREE.MeshLambertMaterial({ color: new THREE.Color("#ffe9b0"), emissive: new THREE.Color("#ffb84a"), emissiveIntensity: 0.15 });
  add(g, mesh(geo("handbulb", () => new THREE.CylinderGeometry(0.13, 0.15, 0.3, 10)), bulbMat, hx, -0.38, 0)).castShadow = false;
  cyl(g, 0.17, 0.19, 0.07, IRON, hx, -0.57, 0, 10);
  const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffcf7a"), transparent: true, opacity: 0, depthWrite: false });
  const glow = add(g, mesh(geo("handglow", () => new THREE.SphereGeometry(0.7, 14, 10)), glowMat, hx, -0.38, 0));
  glow.castShadow = false; glow.receiveShadow = false;
  LANTERNS.push({ group: g, glow, glowMat, bulbMat, x: x + hx, z });
  return g;
};
const barrel = (p: THREE.Object3D, x: number, z: number, c = "#8a5f3a", s = 1) => {
  const g = grp(p, x, 0, z);
  cyl(g, 0.3 * s, 0.3 * s, 0.85 * s, c, 0, 0, 0, 14);
  ball(g, 0.34 * s, c, 0, 0.42 * s, 0, 1.1, 1, 1);
  for (const y of [0.14, 0.42, 0.7]) torus(g, 0.325 * s, 0.03 * s, IRON, 0, y * s, 0, Math.PI / 2);
  cyl(g, 0.28 * s, 0.28 * s, 0.05 * s, "#a8724a", 0, 0.85 * s, 0, 14);
  return g;
};
const crate = (p: THREE.Object3D, x: number, y: number, z: number, ry: number, fill?: string) => {
  const g = grp(p, x, y, z, ry);
  const body = add(g, mesh(geo("crate", () => new THREE.BoxGeometry(0.72, 0.46, 0.52)), plankMat(1, 1), 0, 0.23, 0));
  body.castShadow = true;
  for (const dx of [-0.33, 0.33]) box(g, 0.07, 0.5, 0.56, WOOD_D, dx, 0, 0);
  if (fill) { const r = rng(x * 10 + z); for (let i = 0; i < 7; i++) ball(g, 0.11, fill, -0.24 + r() * 0.48, 0.5, -0.15 + r() * 0.3); }
  return g;
};
const sack = (p: THREE.Object3D, x: number, z: number, c = "#c8b18a", stones = true) => {
  const g = grp(p, x, 0, z);
  ball(g, 0.42, c, 0, 0.34, 0, 0.92, 1, 0.9);
  cyl(g, 0.2, 0.3, 0.3, c, 0, 0.62, 0, 10);
  torus(g, 0.21, 0.04, "#8a6a4a", 0, 0.78, 0, Math.PI / 2);
  if (stones) { const r = rng(x * 7); for (let i = 0; i < 6; i++) ball(g, 0.1 + r() * 0.06, [SC, SC2, SC3][i % 3], (r() - 0.5) * 0.3, 0.92, (r() - 0.5) * 0.3, 0.75); }
  return g;
};
const basket = (p: THREE.Object3D, x: number, y: number, z: number, fill = true) => {
  const g = grp(p, x, y, z);
  cyl(g, 0.3, 0.42, 0.44, "#b98d52", 0, 0, 0, 14);
  for (const yy of [0.1, 0.26, 0.42]) torus(g, 0.33 + yy * 0.22, 0.032, "#9a7440", 0, yy, 0, Math.PI / 2);
  torus(g, 0.34, 0.04, "#8a6535", 0, 0.44, 0, 0, 0, 0, Math.PI);
  if (fill) { const r = rng(x * 13 + z * 3); for (let i = 0; i < 9; i++) ball(g, 0.1 + r() * 0.07, [SC, SC2, SC3, "#9db3a8"][i % 4], (r() - 0.5) * 0.5, 0.46 + r() * 0.12, (r() - 0.5) * 0.5, 0.72); }
  return g;
};
/** graded pile of collected stones */
const stonePile = (p: THREE.Object3D, x: number, z: number, s = 1, seed = 5) => {
  const r = rng(seed), g = grp(p, x, 0, z), list: Inst[] = [];
  for (let i = 0; i < 42; i++) {
    const a = r() * Math.PI * 2, rad = Math.sqrt(r()) * 0.85 * s;
    list.push({
      x: Math.cos(a) * rad, y: (0.85 * s - rad) * 0.42 + 0.09, z: Math.sin(a) * rad,
      s: (0.13 + r() * 0.17) * s, sy: (0.1 + r() * 0.11) * s, ry: r() * 3,
      c: [SC, SC2, SC3, "#9db3a8", "#c4a189"][i % 5],
    });
  }
  instanced(g, geo("pileStone", () => new THREE.SphereGeometry(1, 9, 7)), "#ffffff", list);
  ball(g, 0.3 * s, SC3, 0, 0.52 * s, 0, 0.8); // crowning stone
  return g;
};
const wheelbarrow = (p: THREE.Object3D, x: number, z: number, ry: number, load = true) => {
  const g = grp(p, x, 0, z, ry);
  const tray = box(g, 1.35, 0.34, 0.78, "#6d7a52", 0, 0.52, 0); tray.rotation.z = -0.06;
  box(g, 1.42, 0.08, 0.84, "#7d8a5e", 0, 0.86, 0);
  const wheel = torus(g, 0.3, 0.07, IRON, 0.82, 0.3, 0, 0, Math.PI / 2);
  for (let i = 0; i < 3; i++) { const sp = box(g, 0.05, 0.56, 0.05, WOOD_D, 0.82, 0.02, 0); sp.rotation.x = i * Math.PI / 3; }
  tube(g, [0.6, 0.55, 0.3], [-1.05, 0.72, 0.42], 0.045, WOOD);
  tube(g, [0.6, 0.55, -0.3], [-1.05, 0.72, -0.42], 0.045, WOOD);
  box(g, 0.08, 0.5, 0.08, WOOD_D, -0.62, 0, 0.3); box(g, 0.08, 0.5, 0.08, WOOD_D, -0.62, 0, -0.3);
  if (load) { const r = rng(41); for (let i = 0; i < 11; i++) ball(g, 0.13 + r() * 0.1, [SC, SC2, SC3][i % 3], -0.45 + r() * 0.95, 0.94 + r() * 0.14, (r() - 0.5) * 0.5, 0.75); }
  return g;
};
const bicycle = (p: THREE.Object3D, x: number, z: number, ry: number) => {
  const g = grp(p, x, 0, z, ry), c = "#2e4a5e";
  for (const dx of [-0.62, 0.62]) {
    torus(g, 0.42, 0.035, IRON, dx, 0.42, 0);
    for (let i = 0; i < 3; i++) { const sp = box(g, 0.03, 0.8, 0.03, "#9aa2ac", dx, 0.02, 0); sp.rotation.z = i * Math.PI / 3; }
    ball(g, 0.06, IRON, dx, 0.42, 0);
  }
  tube(g, [-0.62, 0.42, 0], [-0.12, 1.02, 0], 0.035, c);
  tube(g, [-0.12, 1.02, 0], [0.5, 0.98, 0], 0.035, c);
  tube(g, [0.5, 0.98, 0], [0.62, 0.42, 0], 0.035, c);
  tube(g, [-0.05, 0.45, 0], [0.5, 0.98, 0], 0.032, c);
  tube(g, [-0.62, 0.42, 0], [-0.05, 0.45, 0], 0.03, c);
  box(g, 0.34, 0.07, 0.2, "#5d3a24", -0.16, 1.06, 0); // saddle
  tube(g, [0.5, 0.98, 0], [0.44, 1.18, 0], 0.03, IRON);
  tube(g, [0.44, 1.18, -0.3], [0.44, 1.18, 0.3], 0.028, IRON); // handlebar
  ball(g, 0.05, "#c8a13a", 0.44, 1.2, 0.16); // bell
  basket(g, 0.78, 0.72, 0, false);
  box(g, 0.5, 0.05, 0.34, IRON, -0.66, 0.86, 0); // rear rack
  return g;
};
const bench = (p: THREE.Object3D, x: number, z: number, ry = 0) => {
  const g = grp(p, x, 0, z, ry);
  for (let i = 0; i < 3; i++) box(g, 1.9, 0.07, 0.16, WOOD, 0, 0.46, -0.2 + i * 0.2);
  for (let i = 0; i < 2; i++) { const b = box(g, 1.9, 0.15, 0.06, WOOD, 0, 0.72 + i * 0.26, -0.34 - i * 0.05); b.rotation.x = -0.16; }
  for (const dx of [-0.8, 0.8]) {
    box(g, 0.09, 0.46, 0.55, IRON, dx, 0, 0);
    const back = box(g, 0.09, 0.75, 0.09, IRON, dx, 0.46, -0.36); back.rotation.x = -0.16;
  }
  return g;
};
const picketFence = (p: THREE.Object3D, x0: number, x1: number, z: number, c = "#f2ead8", h = 1) => {
  const list: Inst[] = [];
  for (let x = x0; x <= x1; x += 0.42) list.push({ x, y: 0.42 * h, z, sy: h, ry: Math.sin(x * 7.3) * 0.03, c });
  instanced(p, geo("picket", () => new THREE.BoxGeometry(0.11, 0.84, 0.05)), "#ffffff", list);
  const tips: Inst[] = list.map((t) => ({ ...t, y: 0.92 * h }));
  instanced(p, geo("picketTip", () => new THREE.ConeGeometry(0.085, 0.18, 4)), "#ffffff", tips);
  box(p, x1 - x0, 0.09 * h, 0.05, shade(c, 0.82), (x0 + x1) / 2, 0.58 * h, z - 0.05).castShadow = false;
  box(p, x1 - x0, 0.09 * h, 0.05, shade(c, 0.82), (x0 + x1) / 2, 0.24 * h, z - 0.05).castShadow = false;
};
const railFence = (p: THREE.Object3D, x0: number, x1: number, z: number, h = 1) => {
  for (let x = x0; x <= x1; x += 2.2) box(p, 0.14, 0.95 * h, 0.14, WOOD_D, x, 0, z);
  box(p, x1 - x0, 0.1, 0.06, WOOD, (x0 + x1) / 2, 0.78 * h, z).castShadow = false;
  box(p, x1 - x0, 0.1, 0.06, shade(WOOD, 0.85), (x0 + x1) / 2, 0.42 * h, z).castShadow = false;
};
const sunflower = (p: THREE.Object3D, x: number, z: number, s = 1, seed = 1) => {
  const r = rng(seed), g = grp(p, x, 0, z);
  const stem = cyl(g, 0.035 * s, 0.05 * s, 1.9 * s, "#4c7a3d", 0, 0, 0, 7);
  stem.rotation.z = (r() - 0.5) * 0.14;
  for (let i = 0; i < 2; i++) ball(g, 0.24 * s, "#5d8f47", (i % 2 ? 0.26 : -0.26) * s, (0.6 + i * 0.45) * s, 0, 0.35, 1.5, 0.8);
  const head = grp(g, 0, 2.0 * s, 0.05);
  const disc = cyl(head, 0.3 * s, 0.3 * s, 0.1 * s, "#6d4a1e", 0, -0.05 * s, 0, 18); disc.rotation.x = Math.PI / 2;
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    const petal = ball(head, 0.15 * s, i % 2 ? "#f2b83a" : "#f7cd45", Math.cos(a) * 0.42 * s, Math.sin(a) * 0.42 * s, -0.02, 0.55, 1.5, 0.4);
    petal.rotation.z = a;
  }
  const face = cyl(head, 0.22 * s, 0.22 * s, 0.06 * s, "#8a5f24", 0, -0.03 * s, 0.06, 16); face.rotation.x = Math.PI / 2;
  SUNFLOWERS.push(head);
  return g;
};

// ---------- French village architecture ----------
type HouseOpts = {
  x: number; z: number; w: number; h: number; d: number; wall: string; roofC: string;
  shutter: string; ry?: number; dormers?: number; chimney?: boolean; vineSeed?: number;
  stoneBase?: boolean;
};
const frenchHouse = (p: THREE.Object3D, o: HouseOpts) => {
  const g = grp(p, o.x, 0, o.z, o.ry ?? 0);
  // painted facade ONLY on the front (+z); side/back walls are plain shaded planes so
  // the house reads as a 3D volume from the oblique travelling camera, not a flat card
  const sideMat = mat(shade(o.wall, 0.76)), backMat = mat(shade(o.wall, 0.64));
  const body = add(g, mesh(geo(`hb${r2(o.w)},${r2(o.h)},${r2(o.d)}`, () => new THREE.BoxGeometry(o.w, o.h, o.d)),
    [sideMat, sideMat, backMat, backMat,
     texMat(`fac${o.wall}${o.shutter}${o.w}x${o.h}`,
       () => facadeHD(`ch${o.wall}${o.shutter}${o.w}x${o.h}`, o.w, o.h, { wall: o.wall, shutter: o.shutter, door: true })),
     backMat] as unknown as THREE.Material,
    0, o.h / 2, 0));
  body.castShadow = true;
  for (const sx of [-1, 1]) { // ink corner boards + real side windows (frame proud of wall)
    box(g, 0.17, o.h, 0.17, TRIM, sx * o.w / 2, 0, o.d / 2).castShadow = false;
    box(g, 0.12, 1.12, 0.86, o.shutter, sx * (o.w / 2 + 0.03), o.h * 0.46, 0).castShadow = false;
    box(g, 0.14, 0.9, 0.62, "#8fb8cc", sx * (o.w / 2 + 0.05), o.h * 0.46 + 0.11, 0).castShadow = false;
    box(g, 0.16, 0.09, 0.95, TRIM, sx * (o.w / 2 + 0.04), o.h * 0.46 - 0.09, 0).castShadow = false;
  }
  box(g, o.w + 0.98, 0.16, o.d + 0.98, shade(o.roofC, 0.55), 0, o.h - 0.2, 0).castShadow = false; // dark eave slab = roof thickness/shadow line
  if (o.stoneBase !== false) {
    const base = add(g, mesh(geo(`hbase${r2(o.w)},${r2(o.d)}`, () => new THREE.BoxGeometry(o.w + 0.16, 0.85, o.d + 0.16)),
      stoneMat(3, 1), 0, 0.42, 0));
    base.castShadow = true;
  }
  prism(g, o.w + 0.85, o.h * 0.46, o.d + 0.85, roofMat(o.roofC), 0, o.h - 0.04, 0);
  const ridge = cyl(g, 0.13, 0.13, o.w + 0.7, o.roofC, 0, o.h + o.h * 0.46 - 0.1, 0, 10);
  ridge.rotation.z = Math.PI / 2;
  for (const sx of [-1, 1]) ball(g, 0.17, o.roofC, sx * (o.w / 2 + 0.36), o.h + o.h * 0.46 - 0.1, 0); // ridge finials
  if (o.chimney !== false) {
    box(g, 0.62, 1.5, 0.62, "#b98d72", o.w * 0.27, o.h + o.h * 0.2, 0);
    box(g, 0.8, 0.16, 0.8, SC2, o.w * 0.27, o.h + o.h * 0.2 + 1.5, 0);
    cyl(g, 0.14, 0.18, 0.42, "#a85a3d", o.w * 0.27 - 0.16, o.h + o.h * 0.2 + 1.66, 0, 10);
    cyl(g, 0.14, 0.18, 0.42, "#a85a3d", o.w * 0.27 + 0.16, o.h + o.h * 0.2 + 1.66, 0, 10);
  }
  const nd = o.dormers ?? 2;
  for (let i = 0; i < nd; i++) { // dormer windows poking through the roof slope
    const dx = nd === 1 ? 0 : -o.w * 0.27 + i * o.w * 0.54;
    const dy = o.h + o.h * 0.1, dz = o.d * 0.31;
    box(g, 0.78, 1.0, 0.6, o.wall, dx, dy, dz);
    box(g, 0.52, 0.68, 0.07, "#7fb8d8", dx, dy + 0.14, dz + 0.32);
    prism(g, 1.0, 0.42, 0.82, roofMat(o.roofC), dx, dy + 1.0, dz);
  }
  // 3D ground-floor dressing over the painted facade: step, flower boxes, wall lantern
  box(g, 1.5, 0.18, 0.7, SC2, 0, 0, o.d / 2 + 0.32);
  box(g, 1.25, 0.16, 0.5, SC3, 0, 0.18, o.d / 2 + 0.24);
  const r = rng(o.x * 3 + 17);
  for (const dx of [-o.w * 0.3, o.w * 0.3]) {
    box(g, 1.15, 0.26, 0.34, "#7a4a2c", dx, 1.28, o.d / 2 + 0.2);
    for (let i = 0; i < 4; i++)
      ball(g, 0.12, ["#e0536a", "#f2cd45", "#e88bb0", "#ffffff"][i % 4], dx - 0.36 + i * 0.24, 1.62 + r() * 0.08, o.d / 2 + 0.22, 0.85);
    ball(g, 0.3, "#4c7a3d", dx, 1.5, o.d / 2 + 0.16, 0.55, 1.7, 0.8);
  }
  if (o.vineSeed) vine(g, -o.w / 2 + 0.35, 0, o.d / 2 + 0.14, o.h * 0.92, o.vineSeed, o.vineSeed % 2 === 0);
  return g;
};
/** striped shop awning on iron brackets */
const awning = (p: THREE.Object3D, x: number, y: number, z: number, w: number, c1: string, c2 = "#f7efda") => {
  const g = grp(p, x, y, z);
  const n = Math.max(5, Math.round(w / 0.55));
  for (let i = 0; i < n; i++) {
    const s = box(g, w / n, 0.07, 1.75, i % 2 ? c2 : c1, -w / 2 + (i + 0.5) * w / n, 0, 0);
    s.rotation.x = 0.34; s.position.y = 0.28;
    ball(g, 0.14, i % 2 ? c2 : c1, -w / 2 + (i + 0.5) * w / n, -0.02, 0.82, 0.7, 1.9, 0.5); // scalloped edge
  }
  for (const dx of [-w / 2 + 0.15, w / 2 - 0.15]) tube(g, [dx, -0.55, -0.75], [dx, 0.05, 0.8], 0.035, IRON);
  return g;
};
const shopWindow = (p: THREE.Object3D, x: number, z: number, w: number, frame: string) => {
  const g = grp(p, x, 0, z);
  box(g, w + 0.44, 2.32, 0.08, TRIM, 0, 0.47, -0.05).castShadow = false; // ink outline
  box(g, w + 0.24, 2.15, 0.14, frame, 0, 0.55, 0);
  const glass = box(g, w, 1.9, 0.08, "#6fa8c4", 0, 0.68, 0.05); glass.castShadow = false;
  for (let i = 1; i < 4; i++) box(g, 0.07, 1.9, 0.1, frame, -w / 2 + i * w / 4, 0.68, 0.07);
  box(g, w, 0.07, 0.1, frame, 0, 1.6, 0.07);
  box(g, w + 0.4, 0.16, 0.3, SC3, 0, 0.4, 0.08);
  return g;
};
const tricolore = (p: THREE.Object3D, x: number, y: number, z: number, s = 1) => {
  const g = grp(p, x, y, z);
  cyl(g, 0.035 * s, 0.05 * s, 3.4 * s, "#e8e2d2", 0, -3.4 * s, 0, 8);
  ball(g, 0.09 * s, "#c8a13a", 0, 0.08 * s, 0);
  const flag = grp(g, 0, -0.15 * s, 0);
  ["#2e4a8a", "#f7f3e8", "#c0392b"].forEach((c, i) => {
    const stripe = box(flag, 0.5 * s, 1.0 * s, 0.035, c, (0.28 + i * 0.5) * s, -1.0 * s, 0);
    stripe.castShadow = false;
  });
  FLAGS.push(flag);
  return g;
};

// ---------- palace sculpture builders (all stone, Cheval's hand) ----------
const giant = (p: THREE.Object3D, x: number, y: number, z: number, kind: "caesar" | "archimedes" | "vercingetorix") => {
  const g = grp(p, x, y, z), c = kind === "caesar" ? SC3 : kind === "archimedes" ? "#cfc4ae" : "#c4a189";
  box(g, 1.5, 0.5, 1.1, SC2, 0, 0, 0);                       // plinth
  box(g, 1.25, 0.34, 0.95, c, 0, 0.5, 0);
  for (const sx of [-1, 1]) {                                 // legs + sandalled feet
    cyl(g, 0.21, 0.27, 1.55, c, sx * 0.3, 0.84, 0, 11);
    box(g, 0.34, 0.16, 0.62, c, sx * 0.3, 0.84, 0.16);
    torus(g, 0.24, 0.05, SC2, sx * 0.3, 1.15, 0, Math.PI / 2);
  }
  const skirt = cyl(g, 0.62, 0.78, 0.85, c, 0, 2.3, 0, 14); skirt.scale.z = 0.78;  // tunic skirt
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; box(g, 0.16, 0.8, 0.07, SC2, Math.cos(a) * 0.66, 2.32, Math.sin(a) * 0.52, -a); }
  const torso = cyl(g, 0.52, 0.64, 1.35, c, 0, 3.1, 0, 14); torso.scale.z = 0.76;
  ball(g, 0.55, c, 0, 4.32, 0, 0.62, 1.25, 0.8);              // shoulders/chest
  torus(g, 0.56, 0.09, SC2, 0, 3.18, 0, Math.PI / 2);         // belt
  ball(g, 0.17, "#c8a13a", 0, 3.95, 0.46, 1, 1, 0.45);       // chest medallion
  // arms: pose differs per giant
  const armPose: Record<string, [V3, V3]> = {
    caesar: [[-0.72, 4.3, 0], [-1.15, 3.1, 0.25]],            // left down holding scroll (added below)
    archimedes: [[-0.72, 4.3, 0], [-1.3, 4.9, 0.3]],         // left raised to the heavens
    vercingetorix: [[-0.72, 4.3, 0], [-1.05, 3.3, 0.45]],    // left forward, shield
  };
  const [la, lb] = armPose[kind];
  tube(g, la, lb, 0.19, c); ball(g, 0.21, c, lb[0], lb[1], lb[2]);
  const ra: V3 = [0.72, 4.3, 0];
  const rb: V3 = kind === "vercingetorix" ? [1.25, 5.15, 0.2] : kind === "archimedes" ? [1.2, 3.5, 0.55] : [1.28, 4.55, 0.35];
  tube(g, ra, rb, 0.19, c); ball(g, 0.21, c, rb[0], rb[1], rb[2]);
  ball(g, 0.3, c, -0.72, 4.38, 0); ball(g, 0.3, c, 0.72, 4.38, 0); // shoulder balls
  // head + identity
  ball(g, 0.42, c, 0, 5.05, 0, 1.16, 0.9, 0.92);
  const nose = cone(g, 0.11, 0.44, c, 0, 4.82, 0.44, 8); nose.rotation.x = 1.25;
  ball(g, 0.08, SC_D, -0.17, 5.18, 0.38, 0.8); ball(g, 0.08, SC_D, 0.17, 5.18, 0.38, 0.8);
  torus(g, 0.16, 0.05, SC_D, 0, 4.68, 0.4, 0, 0, Math.PI, Math.PI * 0.85);
  if (kind === "caesar") {
    for (let i = 0; i < 9; i++) { const a = Math.PI * (0.08 + i * 0.105); ball(g, 0.12, "#9db3a8", Math.cos(a) * 0.44, 5.18 + Math.sin(a) * 0.42, 0.12, 0.7, 1.4, 0.6); } // laurel
    const scroll = cyl(g, 0.13, 0.13, 0.85, "#f2e3c8", lb[0], lb[1] - 0.42, lb[2] + 0.1, 10); scroll.rotation.z = 0.3;
    const sash = box(g, 0.34, 1.7, 0.1, "#a85a4a", 0.05, 3.15, 0.44); sash.rotation.z = 0.62; // toga sash
  } else if (kind === "archimedes") {
    ball(g, 0.34, "#e8e2d2", 0, 4.52, 0.3, 1.35, 0.95, 0.62);  // great white beard
    ball(g, 0.4, "#e8e2d2", 0, 5.42, -0.1, 0.62, 1, 0.95);     // white hair cap
    torus(g, 0.3, 0.045, "#c8a13a", rb[0], rb[1] + 0.28, rb[2] + 0.1, 0.5); // armillary ring
    ball(g, 0.13, "#7fb8d8", rb[0], rb[1] + 0.28, rb[2] + 0.1);
    const robe = cyl(g, 0.66, 0.8, 1.1, "#b8c4c9", 0, 2.2, 0, 14); robe.scale.z = 0.8;
  } else {
    cone(g, 0.46, 0.62, "#8a93a5", 0, 5.32, 0, 14);            // winged helmet
    for (const sx of [-1, 1]) { const wing = ball(g, 0.34, "#d8c39c", sx * 0.55, 5.62, -0.05, 1.5, 0.35, 0.8); wing.rotation.z = sx * -0.5; }
    ball(g, 0.3, "#a86a3a", 0, 4.6, 0.32, 1.15, 0.9, 0.55);    // moustache beard
    const shield = cyl(g, 0.62, 0.62, 0.12, "#a85a3d", lb[0] - 0.1, lb[1] - 0.62, lb[2] + 0.28, 18);
    shield.rotation.x = Math.PI / 2;
    ball(g, 0.18, "#c8a13a", lb[0] - 0.1, lb[1], lb[2] + 0.38, 1, 1, 0.5);
    tube(g, rb, [rb[0] + 0.35, rb[1] + 1.15, rb[2]], 0.05, "#c9ced6"); // raised sword
    box(g, 0.42, 0.09, 0.09, "#c8a13a", rb[0] + 0.08, rb[1] + 0.12, rb[2]);
  }
  return g;
};
const swan = (p: THREE.Object3D, x: number, y: number, z: number, s: number, flip = 1) => {
  const g = grp(p, x, y, z), c = "#f0e8d8";
  ball(g, 0.62 * s, c, 0, 0.55 * s, 0, 0.78, 1.35, 0.85);                    // body
  const tail = cone(g, 0.3 * s, 0.85 * s, c, -0.85 * s * flip, 0.72 * s, 0, 10);
  tail.rotation.z = flip * 1.15;
  for (const sz of [-1, 1]) {                                                // folded wings w/ feather arcs
    const wing = ball(g, 0.5 * s, "#e2d6bc", -0.08 * s, 0.78 * s, sz * 0.42 * s, 0.62, 1.35, 0.42);
    wing.rotation.x = sz * 0.25;
    for (let i = 0; i < 3; i++) torus(g, (0.3 - i * 0.07) * s, 0.035 * s, SC2, (-0.1 - i * 0.14) * s, 0.82 * s, sz * 0.62 * s, 0, 0, 0.4, Math.PI * 0.9);
  }
  let px = 0.72 * s * flip, py = 0.72 * s;                                   // S-neck, segmented
  for (let i = 0; i < 6; i++) {
    const nx = px + Math.sin(i * 0.85) * 0.16 * s * flip, ny = py + 0.3 * s;
    tube(g, [px, py, 0], [nx, ny, 0], 0.14 * s, c);
    px = nx; py = ny;
  }
  ball(g, 0.24 * s, c, px + 0.1 * s * flip, py + 0.08 * s, 0, 0.9, 1.25, 0.85); // head
  const beak = cone(g, 0.11 * s, 0.42 * s, "#e8873a", px + 0.34 * s * flip, py - 0.12 * s, 0, 8);
  beak.rotation.z = flip * -1.9;
  ball(g, 0.05 * s, INK, px + 0.2 * s * flip, py + 0.16 * s, 0.17 * s);
  ball(g, 0.05 * s, INK, px + 0.2 * s * flip, py + 0.16 * s, -0.17 * s);
  ball(g, 0.09 * s, INK, px + 0.3 * s * flip, py + 0.1 * s, 0, 0.8);        // black knob
  return g;
};
const elephant = (p: THREE.Object3D, x: number, y: number, z: number, s: number) => {
  const g = grp(p, x, y, z), c = "#b8b4ac";
  ball(g, 0.95 * s, c, 0, 1.55 * s, 0, 0.92, 1.3, 0.95);
  ball(g, 0.62 * s, c, 1.15 * s, 1.85 * s, 0, 1.05, 0.95, 0.9);             // head
  for (const sz of [-1, 1]) { const ear = ball(g, 0.52 * s, "#a8a49c", 0.85 * s, 1.95 * s, sz * 0.52 * s, 1.15, 0.9, 0.28); ear.rotation.x = sz * 0.35; }
  let px = 1.68 * s, py = 1.75 * s;                                          // trunk curling down+up
  for (let i = 0; i < 6; i++) {
    const nx = px + (i < 4 ? 0.16 : -0.1) * s, ny = py - (i < 4 ? 0.34 : -0.16) * s;
    tube(g, [px, py, 0], [nx, ny, 0], (0.17 - i * 0.016) * s, c); px = nx; py = ny;
  }
  for (const sz of [-1, 1]) { const tusk = cone(g, 0.07 * s, 0.85 * s, "#f7efda", 1.62 * s, 0.95 * s, sz * 0.3 * s, 8); tusk.rotation.z = -0.85; }
  ball(g, 0.07 * s, INK, 1.42 * s, 2.05 * s, 0.5 * s); ball(g, 0.07 * s, INK, 1.42 * s, 2.05 * s, -0.5 * s);
  for (const [lx, lz] of [[0.72, 0.48], [0.72, -0.48], [-0.78, 0.48], [-0.78, -0.48]] as const) {
    cyl(g, 0.24 * s, 0.29 * s, 1.25 * s, c, lx * s, 0, lz * s, 11);
    for (let i = 0; i < 3; i++) ball(g, 0.07 * s, "#f2e3c8", (lx + 0.24) * s, 0.09 * s, (lz - 0.14 + i * 0.14) * s);
  }
  tube(g, [-1.22 * s, 1.95 * s, 0], [-1.45 * s, 0.95 * s, 0], 0.06 * s, c);  // tail
  ball(g, 0.13 * s, "#8a8680", -1.45 * s, 0.85 * s, 0, 1.4);
  box(g, 1.15 * s, 0.16 * s, 1.25 * s, "#a8433a", -0.05 * s, 2.32 * s, 0);   // howdah blanket
  box(g, 0.85 * s, 0.5 * s, 0.9 * s, "#c8a13a", -0.05 * s, 2.48 * s, 0);
  cone(g, 0.62 * s, 0.55 * s, "#7a3b5e", -0.05 * s, 2.98 * s, 0, 4);
  return g;
};
const stag = (p: THREE.Object3D, x: number, y: number, z: number, s: number) => {
  const g = grp(p, x, y, z), c = "#c4a189";
  ball(g, 0.72 * s, c, 0, 1.5 * s, 0, 0.85, 1.35, 0.78);
  ball(g, 0.4 * s, "#e8dcc8", 0.1 * s, 1.32 * s, 0, 0.8, 1.3, 0.72);
  tube(g, [0.8 * s, 1.7 * s, 0], [1.22 * s, 2.5 * s, 0], 0.21 * s, c);       // neck
  ball(g, 0.34 * s, c, 1.38 * s, 2.66 * s, 0, 0.95, 1.3, 0.8);
  const muzzle = cone(g, 0.16 * s, 0.5 * s, "#a87a5a", 1.78 * s, 2.42 * s, 0, 9); muzzle.rotation.z = -1.35;
  ball(g, 0.07 * s, INK, 1.95 * s, 2.58 * s, 0);
  ball(g, 0.06 * s, INK, 1.5 * s, 2.78 * s, 0.24 * s); ball(g, 0.06 * s, INK, 1.5 * s, 2.78 * s, -0.24 * s);
  for (const sz of [-1, 1]) {
    const ear = ball(g, 0.2 * s, c, 1.18 * s, 2.82 * s, sz * 0.36 * s, 0.6, 1.3, 0.5); ear.rotation.x = sz * 0.7;
    tube(g, [1.3 * s, 2.95 * s, sz * 0.14 * s], [0.95 * s, 3.85 * s, sz * 0.4 * s], 0.055 * s, "#8a6a4a"); // antler beam
    for (let i = 0; i < 4; i++)
      tube(g, [(1.22 - i * 0.09) * s, (3.15 + i * 0.22) * s, sz * (0.2 + i * 0.06) * s],
        [(1.5 - i * 0.1) * s, (3.55 + i * 0.22) * s, sz * (0.34 + i * 0.08) * s], 0.038 * s, "#9a7a52");
  }
  for (const [lx, lz] of [[0.62, 0.3], [0.62, -0.3], [-0.68, 0.3], [-0.68, -0.3]] as const) {
    cyl(g, 0.11 * s, 0.15 * s, 1.25 * s, c, lx * s, 0, lz * s, 9);
    box(g, 0.2 * s, 0.12 * s, 0.16 * s, "#5d4028", (lx + 0.04) * s, 0, lz * s);
  }
  const tail = cone(g, 0.14 * s, 0.5 * s, "#e8dcc8", -1.0 * s, 1.55 * s, 0, 8); tail.rotation.z = 0.7;
  return g;
};
const pelican = (p: THREE.Object3D, x: number, y: number, z: number, s: number) => {
  const g = grp(p, x, y, z), c = "#f2ead8";
  ball(g, 0.5 * s, c, 0, 0.72 * s, 0, 0.85, 1.3, 0.85);
  const tail = cone(g, 0.24 * s, 0.7 * s, "#d8cdb2", -0.72 * s, 0.82 * s, 0, 9); tail.rotation.z = 1.2;
  for (const sz of [-1, 1]) ball(g, 0.42 * s, "#e2d6bc", -0.05 * s, 0.92 * s, sz * 0.36 * s, 0.6, 1.3, 0.4);
  tube(g, [0.5 * s, 0.9 * s, 0], [0.78 * s, 1.55 * s, 0], 0.15 * s, c);
  ball(g, 0.26 * s, c, 0.88 * s, 1.68 * s, 0, 0.95, 1.2, 0.85);
  const bill = cone(g, 0.13 * s, 1.05 * s, "#e8a33a", 1.45 * s, 1.28 * s, 0, 9); bill.rotation.z = -1.95;
  ball(g, 0.3 * s, "#f2c98a", 1.12 * s, 1.18 * s, 0, 1.25, 1.1, 0.7);        // throat pouch
  ball(g, 0.055 * s, INK, 0.98 * s, 1.78 * s, 0.2 * s); ball(g, 0.055 * s, INK, 0.98 * s, 1.78 * s, -0.2 * s);
  for (const sz of [-1, 1]) { cyl(g, 0.045 * s, 0.045 * s, 0.5 * s, "#e8873a", 0.05 * s, 0, sz * 0.18 * s, 7); box(g, 0.34 * s, 0.05 * s, 0.2 * s, "#e8873a", 0.14 * s, 0, sz * 0.18 * s); }
  return g;
};
const flamingo = (p: THREE.Object3D, x: number, y: number, z: number, s: number) => {
  const g = grp(p, x, y, z), c = "#f2a8b8";
  ball(g, 0.46 * s, c, 0, 1.35 * s, 0, 0.82, 1.35, 0.8);
  const tail = cone(g, 0.22 * s, 0.65 * s, "#e8879a", -0.66 * s, 1.5 * s, 0, 9); tail.rotation.z = 1.25;
  for (const sz of [-1, 1]) ball(g, 0.38 * s, "#e88ba0", -0.04 * s, 1.5 * s, sz * 0.32 * s, 0.58, 1.3, 0.38);
  let px = 0.55 * s, py = 1.45 * s;
  for (let i = 0; i < 5; i++) { const nx = px + Math.sin(i * 0.9) * 0.18 * s, ny = py + 0.3 * s; tube(g, [px, py, 0], [nx, ny, 0], 0.09 * s, c); px = nx; py = ny; }
  ball(g, 0.19 * s, c, px + 0.08 * s, py + 0.05 * s, 0, 0.9, 1.25, 0.8);
  const beak = cone(g, 0.09 * s, 0.45 * s, "#f7efda", px + 0.34 * s, py - 0.2 * s, 0, 8); beak.rotation.z = -2.2;
  ball(g, 0.07 * s, INK, px + 0.44 * s, py - 0.34 * s, 0);
  cyl(g, 0.04 * s, 0.04 * s, 1.15 * s, "#d86a7e", 0.08 * s, 0, 0.14 * s, 7);  // standing leg
  tube(g, [-0.05 * s, 1.05 * s, -0.16 * s], [-0.3 * s, 0.55 * s, -0.16 * s], 0.04 * s, "#d86a7e"); // tucked leg
  box(g, 0.3 * s, 0.05 * s, 0.18 * s, "#d86a7e", 0.16 * s, 0, 0.14 * s);
  return g;
};
const octopus = (p: THREE.Object3D, x: number, y: number, z: number, s: number) => {
  const g = grp(p, x, y, z), c = "#b87a8a";
  ball(g, 0.55 * s, c, 0, 0.85 * s, 0, 1.15, 0.95, 0.95);
  ball(g, 0.09 * s, INK, 0.3 * s, 0.95 * s, 0.42 * s); ball(g, 0.09 * s, INK, 0.3 * s, 0.95 * s, -0.42 * s);
  torus(g, 0.16 * s, 0.045 * s, "#8a5566", 0.48 * s, 0.62 * s, 0, 0, Math.PI / 2, Math.PI, Math.PI * 0.85);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    tube(g, [Math.cos(a) * 0.4 * s, 0.42 * s, Math.sin(a) * 0.4 * s],
      [Math.cos(a + 0.5) * 0.95 * s, 0.1 * s, Math.sin(a + 0.5) * 0.95 * s], 0.13 * s, c);
    ball(g, 0.14 * s, "#c98d9c", Math.cos(a + 0.5) * 0.98 * s, 0.12 * s, Math.sin(a + 0.5) * 0.98 * s);
  }
  return g;
};

// ---------- THE SET ----------
export function buildEnvironment(): { root: THREE.Group; dyn: EnvDyn } {
  LANTERNS = []; CROWNS = []; SUNFLOWERS = []; FLAGS = []; SIGNS.length = 0; instancedTotal = 0;
  const root = new THREE.Group();
  const kit = makeKit();
  for (const o of Object.values(kit)) o.traverse((c) => {
    const m = (c as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined;
    if (m && m.isMeshLambertMaterial && !m.userData.twoTone) { twoTone(m); m.userData.twoTone = true; }
  });
  const propAt = (name: string, x: number, z: number, h: number, yaw = 0, y = 0) => {
    const src = kit[name];
    if (!src) throw new Error(`propAt: unknown kit prop "${name}" (kit has: ${Object.keys(kit).sort().join(", ")})`);
    const o = src.clone(true);
    const bb = new THREE.Box3().setFromObject(o);
    const s = h / Math.max(0.001, bb.max.y - bb.min.y);
    o.scale.setScalar(s); o.position.set(x, y - bb.min.y * s, z); o.rotation.y = yaw;
    o.traverse((c) => { c.castShadow = true; c.receiveShadow = true; });
    root.add(o); return o;
  };
  const R = rng(1879);

  // ===== ground, lane, sidewalks =====
  const ground = add(root, mesh(new THREE.PlaneGeometry(185, 105),
    texMat("groundGrass", () => rep(grassHD(), 46, 26)), 0, -0.03, -16, -Math.PI / 2));
  ground.castShadow = false;
  const lane = add(root, mesh(new THREE.BoxGeometry(168, 0.09, 4.7),
    texMat("laneCobble", () => rep(cobbleHD(), 42, 1.2)), 0, 0.03, 0));
  lane.castShadow = false;
  // ROUND 3 (agent 1/6) GROUND SLAB: f0 bottom ~25% was the plain #c9b18c verge
  // strip (168 m untextured box) washed orange by the dawn grade. Kerb + verge +
  // meadow + forecourt now carry the template HD textures (cobble/grass) so no
  // blank slab >8% of frame can form at the low travelling lens; transverse sett
  // bands across the fg verge (below, instanced) break the last long lines.
  for (const sz of [-1, 1]) { // stone kerbs + cobbled verge strips (textured, not plain)
    const kerb = add(root, mesh(geo("kerb168", () => new THREE.BoxGeometry(168, 0.14, 0.34)),
      texMat("kerbStone", () => rep(stoneHD("chevalStone"), 84, 0.2)), 0, 0.07, sz * 2.52));
    kerb.castShadow = false;
    const verge = add(root, mesh(geo("verge168", () => new THREE.BoxGeometry(168, 0.05, 1.1)),
      twoTone(new THREE.MeshLambertMaterial({ // muted tint, not orange slab (agent5 note)
        map: rep(cobbleHD(), 42, 0.28), color: new THREE.Color("#d9cdb4") })), 0, 0.025, sz * 3.25));
    verge.castShadow = false;
  }
  // worn cart-wheel ruts down the lane
  for (const dz of [-0.85, 0.85]) box(root, 168, 0.02, 0.3, "#a8916e", 0, 0.085, dz).castShadow = false;
  // DEPTH BANDS (fg darker/richer -> bg hazier, so the eye reads z layers, not one lime plane)
  const fgMeadow = add(root, mesh(geo("meadow172", () => new THREE.BoxGeometry(172, 0.05, 5.6)),
    texMat("fgMeadowGrass", () => rep(grassHD(), 43, 1.4)), 0, 0.015, 5.9));
  fgMeadow.castShadow = false; // textured fg strip z 3.1..8.7 (was plain #4e8438 slab)
  for (let i = 0; i < 21; i++) { // mowing stripes = ground perspective, grass-textured + tinted
    const stripe = add(root, mesh(geo("mowStripe", () => new THREE.BoxGeometry(3.9, 0.055, 5.6)),
      twoTone(new THREE.MeshLambertMaterial({
        map: rep(grassHD(), 1, 1.4), color: new THREE.Color(i % 2 ? "#b9d69a" : "#8fb873") })),
      -80 + i * 8, 0.02, 5.9));
    stripe.castShadow = false;
  }
  const forecourt = add(root, mesh(geo("forecourt172", () => new THREE.BoxGeometry(172, 0.04, 3.1)),
    texMat("forecourtCobble", () => rep(cobbleHD(), 43, 0.8)), 0, 0.01, -6.55));
  forecourt.castShadow = false; // cobbled strip before buildings (was plain #c3ab82)
  box(root, 172, 0.035, 0.32, "#8a7350", 0, -0.005, -5.05).castShadow = false; // ink-dark edge of forecourt
  const farBand = box(root, 182, 0.04, 9, "#8fae76", 0, -0.012, -17.5); farBand.castShadow = false; // hazy far field
  box(root, 182, 0.035, 10, "#a4ba8c", 0, -0.014, -26).castShadow = false;
  for (const px of [-55, -47, -39, -30, -19, -6, 7, 42, 54]) { // transverse paths lane->doors (leading lines in z)
    box(root, 2.35, 0.045, 8.2, "#8a7350", px, -0.006, -3.4).castShadow = false;
    box(root, 1.95, 0.055, 8.2, "#bfa67e", px, -0.004, -3.4).castShadow = false;
  }

  // ===== background: THREE mountain depth layers (QA f449: flat triangles banned) =====
  // L1 near ridge z~-31: dark saturated rounded hills + instanced pine texture on slopes.
  // L2 mid peaks z~-44: warm-lit cone + cool-shade shoulder cone offset +x (two-tone ridge).
  // L3 far ridge z~-66: palest blue peaks + snow caps. Haze ellipsoids between layers.
  const hillPines: Inst[] = [];
  for (let i = 0; i < 13; i++) {
    const hx = -78 + i * 13 + R() * 4, hr = 6.5 + R() * 3, hz = -31 - R() * 3;
    const hill = ball(root, hr, i % 2 ? "#5d8f57" : "#527f52", hx, -hr * 0.18, hz, 0.42, 1.25, 0.55);
    hill.castShadow = false; hill.receiveShadow = false;
    for (let k = 0; k < 16; k++) { // pine texture following the slope, darker than hill
      const px = hx + (R() - 0.5) * hr * 1.7, t = Math.max(0, 1 - Math.abs(px - hx) / (hr * 1.25));
      hillPines.push({ x: px, y: 0.4 + t * hr * 0.34 + R() * 0.5, z: hz + 2.6 + R() * 1.6,
        s: 0.8 + R() * 0.6, sy: 1.4 + R() * 0.9, c: ["#33573a", "#3d6642", "#2c4f36"][k % 3] });
    }
  }
  const hillCols = ["#84a86e", "#6d9a86", "#93b078", "#5f8f7c"]; // warm lit / cool shade pairs
  for (let i = 0; i < 15; i++) {
    const hx = -82 + i * 11.5 + R() * 5, hh = 6 + R() * 4.5, hr = 9 + R() * 6, hz = -43 - R() * 9;
    const hill = cone(root, hr, hh, hillCols[i % 4], hx, -0.4, hz, 12);
    hill.castShadow = false; hill.receiveShadow = false; hill.scale.z = 0.55; hill.rotation.y = R() * 0.7;
    const shadeSide = cone(root, hr * 0.62, hh * 0.82, shade(hillCols[i % 4], 0.62), hx + hr * 0.42, -0.4, hz + 1.2, 10);
    shadeSide.castShadow = false; shadeSide.receiveShadow = false; shadeSide.scale.z = 0.5; // cool-shade shoulder = ridge facet
    const spur = cone(root, hr * 0.45, hh * 0.5, shade(hillCols[i % 4], 1.18), hx - hr * 0.55, -0.4, hz + 2, 7);
    spur.castShadow = false; spur.receiveShadow = false; spur.scale.z = 0.5; // warm-lit spur, breaks the triangle silhouette
    for (let k = 0; k < 10; k++) hillPines.push({ x: hx + (R() - 0.5) * hr * 1.1, y: 1.2 + R() * hh * 0.45, z: hz + hr * 0.28, s: 0.9 + R() * 0.7, sy: 1.3 + R() * 0.8, c: ["#33573a", "#3d6642", "#2c4f36"][k % 3] }); // R4 L2 pine texture
  }
  instanced(root, geo("hillPine", () => new THREE.ConeGeometry(0.55, 1.6, 7)), "#ffffff", hillPines);
  for (let i = 0; i < 9; i++) { // far ridge, palest blue layer + snow caps against the sky
    const hx = -84 + i * 20 + R() * 7, hh = 10.5 + R() * 5, hr = 15 + R() * 8, hz = -65 - R() * 8;
    const ridge = cone(root, hr, hh, i % 2 ? "#a9bfd2" : "#9db2c6", hx, -0.5, hz, 8);
    ridge.castShadow = false; ridge.receiveShadow = false; ridge.scale.z = 0.5; ridge.rotation.y = R() * 0.6;
    const snow = cone(root, hr * 0.34, hh * 0.3, "#f4f8fc", hx, hh * 0.68, hz, 8);
    snow.castShadow = false; snow.receiveShadow = false; snow.scale.z = 0.5; snow.rotation.y = ridge.rotation.y;
  }
  for (const [hy, hz, op] of [[3.2, -36, 0.20], [5.2, -52, 0.26]] as const) { // aerial haze bands between layers
    const haze = ball(root, 10, "#dfeaf2", 0, hy, hz, 0.16, 9, 0.22);
    haze.castShadow = false; haze.receiveShadow = false; haze.layers.set(NOINK);
    (haze as THREE.Mesh).material = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#dfeaf2"), transparent: true, opacity: op, depthWrite: false });
  }
  // second house row (z~-20, muted/hazy) so gaps between front houses show depth, not empty grass
  const backRow: [number, number, number][] = [
    [-64, 7, 6.4], [-51, 6.2, 5.4], [-38.5, 7.4, 7.2], [-25.5, 6.4, 5.8], [-13, 7, 6.6],
    [1.5, 6.2, 5.6], [38.5, 7.2, 6.8], [50.5, 6.4, 5.9], [63.5, 7.4, 6.5],
  ];
  { // second house row from the TEMPLATE builder (build.house: facadeHD + plinth/cornice/
    // sills/door hood relief, two-tone lam materials), merged in one Batch
    const bb = new Batch();
    backRow.forEach(([hx, hw, hh], i) =>
      buildHouse(bb, hx, -20.5 - (i % 3) * 1.6, 0, hw, 5, hh, i, 0));
    bb.build(root, false); // also attaches build.ts ground dressing (ROUND3: its fg
    // props + pigeons were moved lane-side z<0 in build.ts, out of the lens lane)
  }
  const patchCols = ["#e8c96a", "#9a7fc4", "#8fbf6a", "#d9a84a", "#7fb856", "#c9d97a"];
  for (let i = 0; i < 14; i++) { // cultivated patchwork fields on the far slope
    const px = -78 + i * 12 + R() * 4;
    const patch = box(root, 9 + R() * 5, 0.12, 7 + R() * 4, patchCols[i % 6], px, 0.02, -27 - R() * 7, (R() - 0.5) * 0.22);
    patch.castShadow = false;
    for (let k = 0; k < 5; k++) box(root, 8.6, 0.05, 0.3, patchCols[(i + 2) % 6], px, 0.1, -29.5 - k * 1.1 + R()).castShadow = false;
  }
  for (let i = 0; i < 7; i++) { // distant hamlet silhouettes on the hill
    const hx = -58 + i * 4.6 + R() * 2;
    box(root, 2.6, 1.9, 2.2, ["#e8dcc2", "#dfc9a8", "#e5d3b8"][i % 3], hx, 2.6 + R(), -36 - R() * 3);
    prism(root, 3.1, 1.2, 2.7, roofMat("#b2604a"), hx, 4.5 + R() * 0.4, -36 - R() * 3);
  }
  propAt("windmill", 49, -29, 10.5, 0.4);
  cypress(root, -66, -18, 1.5); cypress(root, 64, -17, 1.4); pineTree(root, -70, -14, 1.3); pineTree(root, 68, -15, 1.25);

  // clouds (puffy storybook, coordinator drifts them), sun disc, birds
  const clouds: THREE.Group[] = [];
  const cloudAt = (x: number, y: number, z: number, s: number) => {
    const g = grp(root, x, y, z);
    ball(g, 1.7 * s, "#ffffff", 0, 0, 0, 0.52);
    ball(g, 1.15 * s, "#ffffff", 1.5 * s, -0.12 * s, 0.2, 0.5);
    ball(g, 1.05 * s, "#eef4fb", -1.5 * s, -0.18 * s, -0.1, 0.48);
    ball(g, 0.85 * s, "#ffffff", 0.55 * s, 0.42 * s, -0.3, 0.55);
    ball(g, 1.05 * s, "#b9cadd", -0.35 * s, -0.48 * s, 0.25, 0.38); // shaded underside
    g.traverse((o) => { o.castShadow = false; o.receiveShadow = false; o.layers.set(NOINK); });
    clouds.push(g); return g;
  };
  for (let i = 0; i < 15; i++) cloudAt(-78 + i * 11 + R() * 6, 14.5 + R() * 6.5, -34 - R() * 16, 0.9 + R() * 1.15);
  const sunDisc = ball(root, 2.5, "#ffd98a", 58, 16, -58);
  sunDisc.castShadow = false; sunDisc.receiveShadow = false;
  (sunDisc as THREE.Mesh).material = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffdf9a") });
  sunDisc.layers.set(NOINK);
  const sunHalo = ball(root, 3.6, "#ffe9b8", 58, 16, -58.6);
  sunHalo.layers.set(NOINK);
  sunHalo.castShadow = false; sunHalo.receiveShadow = false;
  (sunHalo as THREE.Mesh).material = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#ffe2a0"), transparent: true, opacity: 0.35, depthWrite: false });
  const birds: BirdRef[] = [];
  for (let i = 0; i < 7; i++) {
    const g = grp(root, -50 + i * 15 + R() * 6, 11.5 + R() * 3.5, -24 - R() * 8);
    ball(g, 0.16, "#3a3f52", 0, 0, 0, 0.85, 1.7, 0.9);
    const wingL = box(g, 0.62, 0.045, 0.24, "#4a5068", -0.34, 0.05, 0);
    const wingR = box(g, 0.62, 0.045, 0.24, "#4a5068", 0.34, 0.05, 0);
    const beak = cone(g, 0.05, 0.2, "#e8a33a", 0.36, 0, 0, 7); beak.rotation.z = -Math.PI / 2;
    g.traverse((o) => { o.castShadow = false; });
    birds.push({ group: g, wingL, wingR, phase: i * 1.37 });
  }

  // ===== VILLAGE WEST: café, bakery, houses (x -62..-42) =====
  signPost(root, ["HAUTERIVES"], 3.1, 1.05, -61.5, -3.4, "#2e4a5e", "#f7e8c8");
  signPost(root, ["1879"], 1.7, 0.85, -59.6, -3.4, "#f4e8c8", "#7a3b2e");
  // CAFÉ DE LA PLACE
  frenchHouse(root, { x: -55, z: -9.5, w: 8, h: 5.6, d: 5.4, wall: "#f0dcae", roofC: "#b2604a", shutter: "#7a3b2e", dormers: 3, vineSeed: 21 });
  sign(root, ["CAFÉ", "DE LA PLACE"], 3.6, 1.3, -55, 4.15, -6.68, "#7a3b2e", "#f7e8c8"); // ROUND3: was w4.9 y4.55, wider than frame at that depth
  awning(root, -55, 3.15, -6.15, 6.6, "#a8433a");
  shopWindow(root, -57.1, -6.72, 2.7, "#5d3a24"); shopWindow(root, -52.9, -6.72, 2.7, "#5d3a24");
  for (const [tx, tz] of [[-57.6, -4.6], [-54.6, -4.35], [-51.8, -4.65]] as const) { // café tables + chairs + cups
    cyl(root, 0.05, 0.07, 0.72, IRON, tx, 0, tz, 8);
    cyl(root, 0.55, 0.55, 0.06, "#f7efda", tx, 0.72, tz, 18);
    cyl(root, 0.09, 0.07, 0.11, "#ffffff", tx + 0.22, 0.78, tz + 0.12, 10);
    cyl(root, 0.09, 0.07, 0.11, "#a8433a", tx - 0.2, 0.78, tz - 0.14, 10);
    for (const a of [0.5, 2.6, 4.4]) {
      const cx = tx + Math.cos(a) * 0.95, cz = tz + Math.sin(a) * 0.95;
      box(root, 0.46, 0.07, 0.44, WOOD, cx, 0.45, cz, -a);
      box(root, 0.46, 0.55, 0.06, WOOD, cx + Math.cos(a) * 0.24, 0.52, cz + Math.sin(a) * 0.24, -a + Math.PI / 2);
      box(root, 0.07, 0.45, 0.07, WOOD_D, cx - 0.17, 0, cz - 0.17); box(root, 0.07, 0.45, 0.07, WOOD_D, cx + 0.17, 0, cz + 0.17);
    }
  }
  const parasol = grp(root, -54.6, 0, -4.35); // striped parasol over middle table
  cyl(parasol, 0.04, 0.04, 2.5, WOOD_D, 0, 0.7, 0, 8);
  for (let i = 0; i < 8; i++) { const seg = cone(parasol, 1.55, 0.62, i % 2 ? "#f7efda" : "#a8433a", 0, 2.75, 0, 3); seg.rotation.y = i * Math.PI / 4; }
  sign(root, ["MENU", "SOUPE · VIN"], 1.35, 1.15, -50.9, 1.15, -5.3, "#2e3a34", "#f7e8c8", -0.35); // chalk menu board
  barrel(root, -59.3, -6.1); barrel(root, -59.3, -5.2, "#7a4f33", 0.85); crate(root, -50.6, 0, -6.2, 0.3, "#7fb856");
  // BOULANGERIE
  frenchHouse(root, { x: -47, z: -9.3, w: 7.2, h: 5.1, d: 5.2, wall: "#f2c9a8", roofC: "#98604c", shutter: "#3f6d5a", dormers: 2, vineSeed: 22 });
  sign(root, ["BOULANGERIE"], 3.4, 1.3, -47, 3.95, -6.58, "#3f5a3a", "#f7e8c8"); // ROUND3: was w5.2 y4.25 (frameW~4.3m at depth, cropped); h0.92->1.3 so u=0.07 wide reads >=10% frame height (assertCameraStops gate), w3.4 stays whole in f90-f187
  awning(root, -47, 3.0, -6.05, 5.8, "#3f7a52");
  shopWindow(root, -47, -6.62, 4.6, "#3f5a3a");
  for (let i = 0; i < 6; i++) { // bread loaves + croissants in the window
    const lx = -48.9 + i * 0.76;
    ball(root, 0.3, "#d9a84a", lx, 1.28, -6.35, 0.72, 1.35, 0.85);
    for (let k = 0; k < 3; k++) box(root, 0.2, 0.035, 0.05, "#b98d3a", lx - 0.14 + k * 0.14, 1.5, -6.14).rotation.z = 0.5;
    torus(root, 0.16, 0.075, "#c98d3d", lx + 0.1, 0.92, -6.3, Math.PI / 2.4, 0, 0, Math.PI * 1.25);
  }
  for (const dx of [-2.9, 2.9]) { // wheat sheaves flanking the door
    cyl(root, 0.16, 0.24, 0.9, "#d9b96a", -47 + dx, 0, -6.15, 9);
    for (let i = 0; i < 7; i++) tube(root, [-47 + dx, 0.85, -6.15], [-47 + dx + Math.cos(i) * 0.34, 1.85, -6.15 + Math.sin(i) * 0.3], 0.028, "#e8c96a");
    torus(root, 0.2, 0.045, "#a8433a", -47 + dx, 0.62, -6.15, Math.PI / 2);
  }
  sack(root, -43.9, -6.0, "#e8dcc2", false); sack(root, -43.2, -6.4, "#dcc9a4", false); // flour sacks
  // village houses row (every one different: colour, roof, shutters, height)
  const villageHouses: HouseOpts[] = [
    { x: -62.5, z: -10, w: 5.6, h: 4.6, d: 5, wall: "#e8d3a8", roofC: "#7a4a3a", shutter: "#4a5a6a", dormers: 1 },
    { x: -42.2, z: -9.6, w: 5.2, h: 6.1, d: 5, wall: "#cfe0d8", roofC: "#4a6d5a", shutter: "#2e4a5e", dormers: 2, vineSeed: 23 },
    { x: -35.6, z: -9.8, w: 5.8, h: 4.9, d: 5.2, wall: "#f2d8c2", roofC: "#b05a3d", shutter: "#6a3a52", dormers: 2 },
    { x: -26.2, z: -10.2, w: 5.4, h: 5.7, d: 5, wall: "#d8e2f2", roofC: "#4a5a7a", shutter: "#7a3b2e", dormers: 2, vineSeed: 24 },
    { x: -19.5, z: -11, w: 6.2, h: 4.4, d: 5.4, wall: "#efe0b8", roofC: "#8c6a3a", shutter: "#3f6d5a", dormers: 1 },
    { x: 14.8, z: -10.4, w: 5.6, h: 5.3, d: 5, wall: "#e8c8d8", roofC: "#6a3a52", shutter: "#4a3a6a", dormers: 2, vineSeed: 25 },
    { x: 36.8, z: -10.6, w: 5.8, h: 4.8, d: 5.2, wall: "#dfe8c8", roofC: "#5d6d3a", shutter: "#7a4a2c", dormers: 2 },
    { x: 47.5, z: -10.2, w: 5.4, h: 5.9, d: 5, wall: "#f0dcb0", roofC: "#b2604a", shutter: "#2e5a6a", dormers: 2, vineSeed: 26 },
    { x: 59.5, z: -10, w: 6, h: 4.7, d: 5.2, wall: "#e2d8ee", roofC: "#5a4a72", shutter: "#3f5a3a", dormers: 1 },
  ];
  villageHouses.forEach((h) => frenchHouse(root, h));
  // washing lines between houses, shirts + sheets (village life)
  const washing = (x0: number, x1: number, z: number, y: number, seed: number) => {
    const r = rng(seed);
    tube(root, [x0, y, z], [(x0 + x1) / 2, y - 0.35, z], 0.02, "#e8e2d2");
    tube(root, [(x0 + x1) / 2, y - 0.35, z], [x1, y, z], 0.02, "#e8e2d2");
    const cols = ["#ffffff", "#a8c8e8", "#f2b8c8", "#f7e8c8", "#b8d8a8"];
    for (let i = 0; i < 5; i++) {
      const cx = x0 + (i + 0.5) * (x1 - x0) / 5, cy = y - 0.3 + Math.abs(i - 2) * 0.09;
      const cloth = box(root, 0.72, 0.85 + r() * 0.3, 0.035, cols[i % 5], cx, cy - 1.05, z);
      cloth.castShadow = false; cloth.rotation.y = (r() - 0.5) * 0.35;
      if (i % 2 === 0) { box(root, 0.3, 0.42, 0.035, cols[i % 5], cx - 0.5, cy - 0.72, z); box(root, 0.3, 0.42, 0.035, cols[i % 5], cx + 0.5, cy - 0.72, z); }
    }
  };
  washing(-44.6, -39.8, -6.9, 4.6, 31); washing(-24.2, -19.8, -7.4, 4.9, 32); washing(34.6, 39, -7.6, 4.4, 33);
  // village well with bucket + crank
  const well = grp(root, -44.8, 0, -4.7);
  cyl(well, 0.85, 0.95, 0.95, SC2, 0, 0, 0, 16);
  const wellTop = cyl(well, 0.78, 0.78, 0.1, "#2e4a5e", 0, 0.88, 0, 16); wellTop.castShadow = false;
  for (const dx of [-0.95, 0.95]) box(well, 0.14, 2.3, 0.14, WOOD_D, dx, 0, 0);
  prism(well, 2.5, 0.75, 1.7, roofMat("#98604c"), 0, 2.3, 0);
  const crank = cyl(well, 0.09, 0.09, 2.0, WOOD, 0, 1.95, 0, 9); crank.rotation.z = Math.PI / 2;
  tube(well, [0, 1.95, 0], [0, 1.25, 0], 0.025, "#8a6a4a");
  cyl(well, 0.2, 0.16, 0.34, "#7a8a92", 0, 0.92, 0, 12);
  torus(well, 0.19, 0.03, IRON, 0, 1.28, 0, 0, 0, 0, Math.PI);
  // market stalls + hay cart + chickens
  propAt("stall-red", -58.6, -4.9, 2.7, 0.12); propAt("stall-green", -40.9, -4.8, 2.7, -0.1);
  propAt("cart", -33.2, -4.6, 1.55, 0.5);
  ball(root, 0.85, "#e8c96a", -33.2, 1.35, -4.6, 0.8, 1.25, 0.95); // hay load
  const chicken = (x: number, z: number, c: string, ry: number) => {
    const g = grp(root, x, 0, z, ry);
    ball(g, 0.24, c, 0, 0.32, 0, 0.9, 1.25, 0.9);
    ball(g, 0.14, c, 0.3, 0.52, 0);
    const beak = cone(g, 0.06, 0.18, "#e8a33a", 0.48, 0.44, 0, 7); beak.rotation.z = -1.4;
    ball(g, 0.09, "#c0392b", 0.3, 0.68, 0, 1.25, 0.8, 0.45); // comb
    const tail = cone(g, 0.16, 0.45, c, -0.34, 0.48, 0, 8); tail.rotation.z = 0.85;
    for (const dz of [-0.09, 0.09]) cyl(g, 0.02, 0.02, 0.22, "#e8a33a", 0.02, 0, dz, 6);
    return g;
  };
  chicken(-45.9, -3.7, "#ffffff", 0.6); chicken(-45.2, -4.15, "#c98d5a", -0.8); chicken(-46.6, -4.3, "#8a5f3a", 2.4);
  chicken(12.6, -3.9, "#ffffff", 1.2); chicken(13.3, -4.4, "#d9a84a", -1.9);
  const cat = grp(root, -41.2, 1.02, -6.55, 0.7); // cat asleep on a wall
  ball(cat, 0.3, "#e8873a", 0, 0.1, 0, 0.62, 1.35, 0.9);
  ball(cat, 0.17, "#e8873a", 0.36, 0.18, 0.05);
  cone(cat, 0.07, 0.16, "#e8873a", 0.3, 0.32, 0.12, 6); cone(cat, 0.07, 0.16, "#e8873a", 0.3, 0.32, -0.06, 6);
  tube(cat, [-0.38, 0.08, 0], [-0.62, 0.3, 0.22], 0.045, "#d9762e");
  box(root, 1.6, 1.02, 0.4, SC2, -41.2, 0, -6.55);

  // ===== POST OFFICE (x -39) — Cheval's workplace =====
  frenchHouse(root, { x: -39, z: -9.6, w: 7.6, h: 5.9, d: 5.4, wall: "#e8dcc2", roofC: "#3f5a72", shutter: "#3d5a96", dormers: 3 });
  sign(root, ["LA POSTE"], 4.6, 1.3, -39, 4.75, -6.82, "#2e4a8a", "#f7cd45");
  awning(root, -39, 3.25, -6.25, 6.2, "#2e4a8a");
  shopWindow(root, -41.2, -6.82, 2.9, "#2e4a8a"); shopWindow(root, -36.8, -6.82, 2.9, "#2e4a8a");
  const postBox = grp(root, -35.1, 0, -5.6); // iconic yellow French post box
  cyl(postBox, 0.34, 0.38, 1.25, "#f2b83a", 0, 0, 0, 16);
  ball(postBox, 0.36, "#f2b83a", 0, 1.27, 0, 0.55);
  box(postBox, 0.44, 0.09, 0.06, INK, 0, 1.02, 0.36);
  sign(postBox, ["POSTES"], 0.62, 0.3, 0, 0.72, 0.37, "#2e4a8a", "#f7cd45");
  bicycle(root, -42.9, -5.9, 0.25);
  sack(root, -36.2, -6.15, "#a8b89a", false); sack(root, -35.5, -6.5, "#98a88a", false); // mail sacks
  crate(root, -42.2, 0, -6.3, -0.2, "#f2e3c8"); crate(root, -42.2, 0.48, -6.3, 0.15);
  // QA f312: was x-43.6 cropped "32/E TO" at pocket-pause (hero -47.3, cam dx-1.8 dz3.2).
  // Tall post, board y3.0 x-45.0 w1.8 z-3.4: fully inside that frame, text above hero head.
  cyl(root, 0.07, 0.09, 3.2, "#5d4028", -45.0, 0, -3.46, 8);
  ball(root, 0.1, "#c8a13a", -45.0, 3.3, -3.46);
  // ROUND3: was w1.8 y3.0, top cropped at f312 (centre y~0.03 of frame)
  sign(root, ["32 KM DE", "TOURNÉE"], 1.5, 0.95, -45.0, 2.62, -3.4, "#f4e8c8", "#2e4a8a");

  // ===== CHURCH (x -30.5): spire, clock, rose window, buttresses =====
  const church = grp(root, -30.5, 0, -11.5);
  const nave = add(church, mesh(geo("nave", () => new THREE.BoxGeometry(9.5, 6.4, 6)), stoneMat(4, 3), 0, 3.2, 0));
  nave.castShadow = true;
  box(church, 10.6, 0.28, 7.1, "#3f3648", 0, 6.12, 0).castShadow = false; // dark eave = roof thickness
  prism(church, 10.4, 3.4, 6.9, roofMat("#5a4a5e"), 0, 6.35, 0);
  const apse = cyl(church, 2.6, 2.6, 5.2, SC, 5.6, 0, 0, 16); apse.scale.z = 0.9;
  cone(church, 2.9, 2.4, "#5a4a5e", 5.6, 5.2, 0, 16);
  const tower = add(church, mesh(geo("tower", () => new THREE.BoxGeometry(3.4, 11.5, 3.4)), stoneMat(2, 5), -5.4, 5.75, 0.6));
  tower.castShadow = true;
  for (const [dx, dz] of [[-1.7, -1.1], [1.7, -1.1], [-1.7, 2.3], [1.7, 2.3]] as const)
    cone(church, 0.34, 1.5, SC3, -5.4 + dx, 11.5, dz, 8); // corner pinnacles
  box(church, 3.85, 0.38, 3.85, SC_D, -5.4, 11.12, 0.6).castShadow = false; // tower cornice shadow line
  cone(church, 2.75, 5.6, "#3f4a5e", -5.4, 11.5, 0.6, 4).rotation.y = Math.PI / 4; // spire
  ball(church, 0.24, "#c8a13a", -5.4, 17.35, 0.6);
  box(church, 0.09, 0.95, 0.09, "#c8a13a", -5.4, 17.5, 0.6);
  box(church, 0.62, 0.09, 0.09, "#c8a13a", -5.4, 17.95, 0.6); // cross
  arch(church, 1.5, 2.9, -5.4, 8.2, 2.32, SC3, "#2e3a4a", 0.2); // belfry opening
  ball(church, 0.42, "#c8a13a", -5.4, 9.55, 2.42, 1.15, 0.9, 0.9); // bell
  // clock face (canvas) + 3D hands handed to coordinator
  const clockTex = ctex("churchClock", 256, 256, (g) => {
    g.fillStyle = "#f7efda"; g.beginPath(); g.arc(128, 128, 122, 0, 7); g.fill();
    g.strokeStyle = INK; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 116, 0, 7); g.stroke();
    g.fillStyle = INK; g.font = "900 34px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle";
    const numerals = ["XII", "III", "VI", "IX"];
    numerals.forEach((n, i) => { const a = i * Math.PI / 2 - Math.PI / 2; g.fillText(n, 128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84); });
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.arc(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104, 5, 0, 7); g.fill(); }
  });
  const clockFace = add(church, mesh(geo("clockdisc", () => new THREE.CylinderGeometry(1.18, 1.18, 0.14, 28)),
    twoTone(new THREE.MeshLambertMaterial({ map: clockTex })), -5.4, 6.6, 2.36, Math.PI / 2));
  clockFace.castShadow = false;
  torus(church, 1.22, 0.1, SC3, -5.4, 6.6, 2.42);
  const clockHour = grp(church, -5.4, 6.6, 2.5);
  box(clockHour, 0.13, 0.68, 0.05, INK, 0, 0, 0).position.y = 0.3;
  const clockMinute = grp(church, -5.4, 6.6, 2.54);
  box(clockMinute, 0.09, 0.98, 0.05, INK, 0, 0, 0).position.y = 0.44;
  ball(church, 0.11, "#c8a13a", -5.4, 6.6, 2.56);
  // rose window: coloured glass disc + stone tracery spokes
  const roseTex = ctex("roseWindow", 256, 256, (g, r) => {
    const cols = ["#c0392b", "#2e4a8a", "#f2b83a", "#3f7a52", "#7a3b72", "#e8873a"];
    for (let i = 0; i < 12; i++) {
      g.fillStyle = cols[i % 6]; g.beginPath(); g.moveTo(128, 128);
      g.arc(128, 128, 124, i * Math.PI / 6, (i + 1) * Math.PI / 6); g.closePath(); g.fill();
    }
    g.fillStyle = "#f7cd45"; g.beginPath(); g.arc(128, 128, 42, 0, 7); g.fill();
    g.strokeStyle = "#3a3244"; g.lineWidth = 7;
    for (const rad of [124, 86, 42]) { g.beginPath(); g.arc(128, 128, rad, 0, 7); g.stroke(); }
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a) * 124, 128 + Math.sin(a) * 124); g.stroke(); }
    void r;
  });
  const rose = add(church, mesh(geo("rosedisc", () => new THREE.CylinderGeometry(1.45, 1.45, 0.12, 28)),
    twoTone(new THREE.MeshLambertMaterial({ map: roseTex, emissive: new THREE.Color("#664422"), emissiveIntensity: 0.35 })),
    0.6, 4.7, 3.04, Math.PI / 2));
  rose.castShadow = false;
  torus(church, 1.5, 0.13, SC3, 0.6, 4.7, 3.08);
  const glassCols = ["#7fb8d8", "#c98bb8", "#f2cd7a", "#8fc9a8"];
  for (let i = 0; i < 4; i++) { // tall stained lancet windows + buttresses between
    const wx = -3.4 + i * 2.65;
    arch(church, 1.05, 2.9, wx, 1.15, 3.02, SC3, glassCols[i], 0.16);
    box(church, 0.09, 3.1, 0.08, SC3, wx, 1.15, 3.12);
    if (i < 3) {
      const bx = wx + 1.32;
      box(church, 0.62, 4.6, 0.85, SC2, bx, 0, 3.25);
      const slope = box(church, 0.62, 1.5, 0.85, SC3, bx, 4.6, 3.1); slope.rotation.x = 0.62;
    }
  }
  arch(church, 1.9, 3.1, -5.4, 0, 2.34, SC3, "#4a3220", 0.3); // west door
  box(church, 2.6, 0.22, 1.0, SC2, -5.4, 0, 2.85);
  box(church, 2.2, 0.22, 0.75, SC3, -5.4, 0.22, 2.72);
  cypress(root, -37.6, -7.2, 1.25); cypress(root, -23.4, -7.4, 1.15);
  picketFence(root, -37.2, -24.4, -6.1, "#e8e2d2");
  signPost(root, ["ÉGLISE"], 2.0, 0.85, -34.9, -4.6, "#f4e8c8", "#4a3a5e");
  bench(root, -28.2, -4.9, 0.15); bench(root, -33.4, -4.9, -0.1);

  // ===== FIELDS (x -24..-14): sunflowers, lavender rows, wheat, scarecrow =====
  const fieldSoil = box(root, 13, 0.1, 11, "#8a6a48", -19.5, 0, -11.5); fieldSoil.castShadow = false;
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 7; i++)
      sunflower(root, -24.6 + i * 1.55 + (row % 2) * 0.7, -7.6 - row * 1.7, 0.92 + R() * 0.3, 100 + row * 7 + i);
  const lavender: Inst[] = [];
  for (let row = 0; row < 5; row++)
    for (let i = 0; i < 15; i++)
      lavender.push({
        x: -16.2 + row * 1.05, y: 0.36, z: -6.4 - i * 0.92, s: 0.42, sy: 0.34,
        c: ["#8a6fc4", "#9a7fd4", "#7a5fb4", "#a88ad8"][(i + row) % 4],
      });
  instanced(root, geo("lavMound", () => new THREE.SphereGeometry(1, 10, 8)), "#ffffff", lavender);
  const lavBase: Inst[] = lavender.map((t) => ({ x: t.x, y: 0.14, z: t.z, s: 0.46, sy: 0.2, c: "#6d7a52" }));
  instanced(root, geo("lavBase", () => new THREE.SphereGeometry(1, 9, 7)), "#ffffff", lavBase);
  const wheat: Inst[] = [];
  for (let i = 0; i < 260; i++)
    wheat.push({
      x: -25.5 + R() * 4.6, y: 0.55, z: -15.5 - R() * 5.5, s: 0.16, sy: 1.05 + R() * 0.4,
      rz: (R() - 0.5) * 0.22, c: ["#e8c96a", "#d9b96a", "#f2d98a"][i % 3],
    });
  instanced(root, geo("wheatStalk", () => new THREE.ConeGeometry(0.32, 1.15, 6)), "#ffffff", wheat);
  for (const [hx, hz] of [[-23.8, -17.5], [-21.4, -19.2], [-24.9, -20.4]] as const) { // haystacks
    cone(root, 1.25, 2.3, "#e0bc62", hx, 0, hz, 13);
    cyl(root, 0.05, 0.07, 2.9, WOOD_D, hx, 0, hz, 7);
    torus(root, 0.95, 0.06, "#c8a13a", hx, 0.75, hz, Math.PI / 2);
  }
  const scarecrow = grp(root, -20.6, 0, -9.2, 0.3);
  cyl(scarecrow, 0.06, 0.08, 2.5, WOOD_D, 0, 0, 0, 8);
  tube(scarecrow, [-1.0, 1.95, 0], [1.0, 2.1, 0], 0.05, WOOD_D);
  box(scarecrow, 0.78, 1.0, 0.3, "#7a8a9a", 0, 1.15, 0);           // patched shirt
  box(scarecrow, 0.3, 0.3, 0.34, "#c0392b", 0.2, 1.35, 0);
  box(scarecrow, 0.62, 0.95, 0.28, "#5d6d7a", 0, 0.25, 0);        // trousers
  ball(scarecrow, 0.3, "#e8d9a8", 0, 2.5, 0, 1.05);                // sack head
  ball(scarecrow, 0.05, INK, -0.11, 2.58, 0.27); ball(scarecrow, 0.05, INK, 0.11, 2.58, 0.27);
  torus(scarecrow, 0.13, 0.03, INK, 0, 2.38, 0.27, 0, 0, Math.PI, Math.PI * 0.8);
  cyl(scarecrow, 0.52, 0.56, 0.07, "#d9b96a", 0, 2.78, 0, 16);    // straw hat
  cone(scarecrow, 0.32, 0.34, "#e8c96a", 0, 2.84, 0, 14);
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++)
    tube(scarecrow, [sx * 0.95, 2.0, 0], [sx * (1.1 + R() * 0.2), 1.72 - R() * 0.2, (R() - 0.5) * 0.3], 0.022, "#e8c96a");
  ball(scarecrow, 0.14, "#3a3f52", 0.72, 2.28, 0.1, 0.9, 1.4, 0.9); // crow on his arm, unimpressed
  cone(scarecrow, 0.05, 0.18, "#e8a33a", 0.94, 2.24, 0.1, 7).rotation.z = -1.4;
  railFence(root, -26, -13.4, -5.6);
  cyl(root, 0.07, 0.09, 3.5, "#5d4028", -13.2, 0, -4.46, 8);
  ball(root, 0.1, "#c8a13a", -13.2, 3.6, -4.46);
  // ROUND3: was signPost w2.5 y2.15, board behind hero's head at f374; now w2.0 y3.0, whole + above head
  sign(root, ["CHAMPS", "DE LAVANDE"], 2.0, 1.05, -13.2, 3.0, -4.4, "#4a3a6a", "#e8dcf7");

  // ===== RIVERBANK (x -13..1): river, arched bridge, strange sculpted stones =====
  const riverTex = rep(waterNear(), 5, 2.2); // HD water marks (paint.ts), scrolled by scene
  const river = add(root, mesh(new THREE.PlaneGeometry(21, 9.5),
    twoTone(new THREE.MeshLambertMaterial({ map: riverTex, color: new THREE.Color("#7fc4d8") })), -6, 0.07, -11.2, -Math.PI / 2));
  river.castShadow = false;
  const riverBed = add(root, mesh(new THREE.PlaneGeometry(22.5, 11.5), bedMat(), -6, 0.015, -11.2, -Math.PI / 2));
  riverBed.castShadow = false;
  for (const bz of [-6.1, -16.3]) { // grassy banks sloping to the water
    const bank = box(root, 21.5, 0.5, 1.7, "#7fae5a", -6, -0.06, bz);
    bank.rotation.x = bz < -11 ? -0.32 : 0.32; bank.castShadow = false;
  }
  const foam: Inst[] = [];
  for (let i = 0; i < 46; i++)
    foam.push({ x: -15.5 + R() * 19, y: 0.11, z: -7.6 - R() * 7.2, s: 0.22 + R() * 0.5, sy: 0.035, ry: R() * 3, c: "#eaf6ff" });
  instanced(root, geo("foam", () => new THREE.SphereGeometry(1, 10, 6)), "#ffffff", foam);
  for (let i = 0; i < 7; i++) propAt("lily_large", -14 + R() * 16, -8 - R() * 6, 0.75 + R() * 0.5, R() * 3, 0.1);
  const reeds: Inst[] = [];
  for (let i = 0; i < 170; i++) {
    const near = i % 2 === 0;
    reeds.push({
      x: -15.8 + R() * 19.6, y: 0.62, z: near ? -6.55 - R() * 0.8 : -15.6 + R() * 0.8,
      s: 0.09, sy: 1.15 + R() * 0.65, rz: (R() - 0.5) * 0.3,
      c: ["#5d9a4a", "#6da354", "#4c8a42"][i % 3],
    });
  }
  instanced(root, geo("reed", () => new THREE.ConeGeometry(0.3, 1.25, 6)), "#ffffff", reeds);
  const cattails: Inst[] = [];
  for (let i = 0; i < 42; i++)
    cattails.push({ x: -15.4 + R() * 18.8, y: 1.28, z: i % 2 ? -6.8 - R() * 0.5 : -15.4 + R() * 0.5, s: 0.075, sy: 0.42, c: "#7a4a2c" });
  instanced(root, geo("cattail", () => new THREE.CylinderGeometry(1, 1, 1, 7)), "#ffffff", cattails);
  willow(root, -12.8, -6.9, 1.25); willow(root, 1.8, -15.6, 1.05); pineTree(root, -15.6, -16.8, 1.15);
  propAt("canoe", -1.6, -8.6, 0.85, 0.7, 0.12);
  // arched stone bridge over the river at x=-6 (crosses in z, parapets + lamps)
  const bridge = grp(root, -6, 0, -11.2);
  for (let i = 0; i < 11; i++) { // deck segments following the arch curve
    const t = i / 10, bz = -5.4 + t * 10.8, by = Math.sin(t * Math.PI) * 1.55;
    const seg = box(bridge, 3.1, 0.42, 1.18, SC, 0, by, bz);
    seg.rotation.x = Math.cos(t * Math.PI) * 0.42;
    for (const sx of [-1, 1]) {
      const par = box(bridge, 0.3, 0.72, 1.18, SC2, sx * 1.42, by + 0.4, bz);
      par.rotation.x = Math.cos(t * Math.PI) * 0.42;
      if (i % 2 === 0) ball(bridge, 0.17, SC3, sx * 1.42, by + 1.2, bz);
    }
  }
  for (const sx of [-1, 1]) { // arch rings visible from the lane + piers in the water
    torus(bridge, 3.4, 0.34, SC2, sx * 1.56, -0.5, 0, 0, Math.PI / 2, 0, Math.PI);
    box(bridge, 0.5, 2.0, 1.6, SC2, sx * 1.56, -1.1, -3.9);
    box(bridge, 0.5, 2.0, 1.6, SC2, sx * 1.56, -1.1, 3.9);
  }
  carvedFace(bridge, 1.78, 2.05, 0, 0.85, 77); // river-god face on the keystone
  handLantern(root, -7.9, 2.6, -6.6); handLantern(root, -4.1, 2.6, -6.6);
  // QA f449: was x-3.4 w2.5 z-4.7, cropped + hero-occluded at low-dolly (hero ~-8.3,
  // cam dx-2.6 dz3.8). Now x-2.8 w1.9 z-5.2: fully in frame, clear of hero projection.
  cyl(root, 0.07, 0.09, 3.3, "#5d4028", -3.6, 0, -5.2, 8); sign(root, ["LA RIVIÈRE"], 1.9, 0.92, -3.6, 3.0, -5.14, "#1f4a5e", "#d8f2f7"); // R4 raised above bridge occlusion (was 48% hidden f449)
  // stepping stones + duck family
  for (let i = 0; i < 6; i++) ball(root, 0.55 - i * 0.03, [SC, SC2, SC3][i % 3], -11.5 + i * 0.4, 0.12, -7.4 - i * 1.35, 0.42, 1.2, 1);
  const duck = (x: number, z: number, s: number, c: string) => {
    const g = grp(root, x, 0.14, z, R() * 3);
    ball(g, 0.3 * s, c, 0, 0.16 * s, 0, 0.82, 1.3, 0.9);
    ball(g, 0.17 * s, c === "#ffffff" ? "#ffffff" : "#3f7a52", 0.36 * s, 0.42 * s, 0);
    const bill = box(g, 0.3 * s, 0.07 * s, 0.2 * s, "#e8a33a", 0.58 * s, 0.36 * s, 0); bill.castShadow = false;
    const tail = cone(g, 0.15 * s, 0.4 * s, c, -0.42 * s, 0.3 * s, 0, 8); tail.rotation.z = 1.0;
    torus(g, 0.42 * s, 0.03, "#d8f2f7", 0, -0.04, 0, Math.PI / 2).castShadow = false; // ripple ring
    return g;
  };
  duck(-9.6, -9.8, 1, "#ffffff"); duck(-8.9, -10.5, 0.55, "#f2d98a"); duck(-9.3, -11.2, 0.5, "#f2d98a");
  duck(-2.8, -12.8, 1, "#c9b8a8"); duck(-3.6, -13.4, 0.52, "#f2d98a");

  // --- the strange sculpted stones of the riverbank (each one unique) ---
  const strange: ((g: THREE.Group) => void)[] = [
    (g) => { ball(g, 0.52, SC3, 0, 0.5, 0, 1.05); torus(g, 0.34, 0.13, SC2, 0, 0.52, 0.42); torus(g, 0.2, 0.1, SC, 0, 0.52, 0.5); ball(g, 0.11, SC_D, 0, 0.52, 0.56); }, // ammonite shell
    (g) => { ball(g, 0.5, SC, 0, 0.62, 0, 1.25, 0.85, 0.8); ball(g, 0.09, SC_D, -0.16, 0.82, 0.38); ball(g, 0.09, SC_D, 0.16, 0.82, 0.38); cone(g, 0.1, 0.4, SC2, 0, 0.42, 0.42, 8).rotation.x = 1.2; torus(g, 0.16, 0.05, SC_D, 0, 0.3, 0.4, 0, 0, Math.PI, Math.PI * 0.8); }, // face stone
    (g) => { cyl(g, 0.2, 0.3, 0.65, SC3, 0, 0, 0, 11); ball(g, 0.58, "#c4a189", 0, 0.78, 0, 0.55); for (let i = 0; i < 7; i++) ball(g, 0.09, "#f2e3c8", Math.cos(i * 2.4) * 0.38, 1.02, Math.sin(i * 2.4) * 0.38, 0.5); }, // mushroom
    (g) => { for (let i = 0; i < 5; i++) { const b = box(g, 0.72 - i * 0.1, 0.3, 0.6 - i * 0.07, i % 2 ? SC : SC3, 0, i * 0.3, 0); b.rotation.y = i * 0.42; } }, // twisted tower
    (g) => { torus(g, 0.55, 0.2, SC2, 0, 0.62, 0, 0, 0, 0, Math.PI); box(g, 0.36, 0.5, 0.36, SC, -0.55, 0, 0); box(g, 0.36, 0.5, 0.36, SC, 0.55, 0, 0); ball(g, 0.16, SC3, 0, 1.3, 0); }, // arch stone
    (g) => { ball(g, 0.48, "#e8dcc2", 0, 0.62, 0, 1.35, 0.9, 0.9); torus(g, 0.4, 0.05, "#c4a189", 0, 0.72, 0, Math.PI / 2.3); torus(g, 0.34, 0.045, "#9db3a8", 0, 0.42, 0, Math.PI / 1.8); }, // egg with bands
    (g) => { ball(g, 0.55, SC, 0, 0.42, 0, 0.72, 1.3, 0.95); cone(g, 0.3, 0.8, SC2, -0.72, 0.3, 0, 9).rotation.z = 1.9; ball(g, 0.3, SC3, 0.72, 0.62, 0); cone(g, 0.1, 0.42, "#e8a33a", 1.05, 0.4, 0, 8).rotation.z = -1.9; ball(g, 0.06, INK, 0.82, 0.74, 0.22); }, // sleeping bird
    (g) => { for (let i = 0; i < 4; i++) ball(g, 0.42 - i * 0.07, [SC, SC3, SC2, SC3][i], i * 0.14, 0.3 + i * 0.42, 0, 0.82); ball(g, 0.13, "#9db3a8", 0.45, 1.95, 0); }, // balancing stack
    (g) => { cyl(g, 0.34, 0.44, 1.05, SC2, 0, 0, 0, 9); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; ball(g, 0.13, SC3, Math.cos(a) * 0.4, 0.3 + (i % 3) * 0.32, Math.sin(a) * 0.4); } cone(g, 0.3, 0.55, SC, 0, 1.05, 0, 9); }, // warty pillar
    (g) => { ball(g, 0.6, "#b8c4c9", 0, 0.4, 0, 0.66, 1.45, 0.95); for (let i = 0; i < 5; i++) torus(g, 0.16, 0.05, "#8fa8b3", -0.55 + i * 0.28, 0.72, 0.3, 0.4); ball(g, 0.08, INK, 0.72, 0.55, 0.3); cone(g, 0.22, 0.6, "#a8b8c0", -0.95, 0.35, 0, 8).rotation.z = 1.7; }, // fish stone
    (g) => { torus(g, 0.46, 0.17, SC3, 0, 0.58, 0, 0, 0.4); ball(g, 0.2, "#9db3a8", 0, 0.58, 0); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; ball(g, 0.09, SC2, Math.cos(a) * 0.46, 0.58 + Math.sin(a) * 0.46, 0.14); } }, // ring / wheel
    (g) => { ball(g, 0.5, SC, 0, 0.55, 0, 1.1, 0.9, 0.85); cone(g, 0.14, 0.55, SC3, -0.3, 1.05, 0, 8).rotation.z = 0.35; cone(g, 0.14, 0.55, SC3, 0.3, 1.05, 0, 8).rotation.z = -0.35; ball(g, 0.08, SC_D, -0.17, 0.68, 0.4); ball(g, 0.08, SC_D, 0.17, 0.68, 0.4); ball(g, 0.12, "#c98d8d", 0, 0.42, 0.44, 0.8, 1.2, 0.7); }, // horned beast head
    (g) => { for (let i = 0; i < 3; i++) { const t = torus(g, 0.4 - i * 0.1, 0.12, [SC2, SC, SC3][i], 0, 0.24 + i * 0.3, 0, Math.PI / 2); t.scale.z = 0.8; } ball(g, 0.17, "#c4a189", 0, 1.08, 0, 1.2); }, // coiled snake
    (g) => { box(g, 0.85, 0.55, 0.6, SC2, 0, 0, 0); ball(g, 0.34, SC3, 0, 0.78, 0, 0.85); for (let i = 0; i < 5; i++) ball(g, 0.1, "#f2e3c8", -0.3 + i * 0.15, 0.34, 0.32, 0.7); cone(g, 0.16, 0.5, SC, 0, 1.05, 0, 8); }, // temple-in-miniature
  ];
  const strangeSpots: [number, number, number][] = [
    [-13.8, -5.7, 0.85], [-11.4, -5.5, 0.95], [-9.7, -5.0, 1.25], [-8.1, -5.55, 0.9],
    [-3.9, -5.1, 1.1], [-2.2, -5.55, 0.95], [-0.4, -5.05, 1.2], [1.4, -5.5, 0.9],
    [-14.9, -4.8, 0.65], [-6.9, -4.5, 0.85], [-1.3, -4.4, 0.8], [2.6, -5.15, 1.0],
    [-14.6, -5.6, 0.85], [3.9, -5.6, 0.9],
  ];
  strangeSpots.forEach(([sx, sz, ss], i) => {
    const g = grp(root, sx, 0, sz, R() * 1.2 - 0.6);
    g.scale.setScalar(ss);
    strange[i % strange.length](g);
    ball(root, 0.5 * ss, "#a8916e", sx, 0.04, sz, 0.22, 1.5, 1.2).castShadow = false; // sandy bed
  });
  // THE hero stone on the lane (hook beat) + highlight ring for coordinator.
  // ROUND 3 (agent 1/6) THE TAN BLOB: this stone WAS the f62/f90/f150/f187 fg
  // blob — r0.34 (0.78 m wide) at z+0.9, i.e. 3.5 m from the low lens where the
  // 9:16 frame is only ~1.3 m wide, so it filled ~45% of frame width as a
  // cropped tan ball + peach satellite. Now a recognisable trip stone at his
  // feet: r0.17 (0.37 m wide, ~22% of frame at f62), z+0.35 on the walking
  // line, spiral ammonite face toward camera, pebble satellites kept small.
  const heroStone = grp(root, -52, 0.06, 0.35, 0.5);
  ball(heroStone, 0.17, SC3, 0, 0.14, 0, 0.92, 1.15, 0.9);
  torus(heroStone, 0.1, 0.045, SC2, 0.03, 0.16, 0.14);
  torus(heroStone, 0.055, 0.032, "#9db3a8", 0.03, 0.16, 0.17);
  ball(heroStone, 0.035, SC_D, 0.03, 0.16, 0.19);
  ball(heroStone, 0.045, "#c4a189", -0.14, 0.22, 0.09); ball(heroStone, 0.035, "#f2e3c8", 0.16, 0.08, 0.11);
  ball(root, 0.09, SC2, -52.32, 0.1, 0.55, 0.7); ball(root, 0.07, "#9db3a8", -51.7, 0.09, 0.18, 0.7);
  const heroStoneRing = torus(root, 0.34, 0.03, "#ffd98a", -52, 0.12, 0.35, Math.PI / 2);
  (heroStoneRing as THREE.Mesh).material = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#ffd98a"), transparent: true, opacity: 0.0, depthWrite: false });
  heroStoneRing.castShadow = false;

  // ===== lane dressing the whole way: plane trees, lamps, signposts, gardens =====
  // trees/lamps ALL behind the lane (z<0): a z+4.6 tree or z+3.15 lamp sits on the lens
  const treeSpots = [-60, -50.5, -44.5, -34.5, -27.5, -16.5, 3.5, 12.5, 19, 34.5, 37.8, 49.5, 57];
  treeSpots.forEach((tx, i) => planeTree(root, tx, i % 2 ? -5.15 : -4.3, 0.88 + (i % 4) * 0.07, 200 + i));
  [-58, -49, -41, -32.5, -24, -15, -1, 5.5, 16.5, 22, 30, 37.5, 45, 51, 58.5].forEach((lx, i) =>
    lampPost(root, lx, i % 2 ? -4.05 : -3.2));
  const fingerPost = (x: number, z: number, arms: [string, number][]) => {
    const g = grp(root, x, 0, z);
    cyl(g, 0.07, 0.1, 3.0, WOOD_D, 0, 0, 0, 8);
    ball(g, 0.11, "#c8a13a", 0, 3.08, 0);
    arms.forEach(([label, dir], i) => {
      // QA f312 blank brown slab: dir<0 arms were ry=PI, showing the unpainted board back
      // to camera. All arms now face +z (readable, fitText); the cone tip shows direction.
      sign(g, [label], 1.55, 0.42, dir * 0.82, 2.68 - i * 0.52, 0.05, "#f4e8c8", INK, 0); // ROUND3: arm w1.85->1.55, spread 4.4->3.6m
      cone(g, 0.16, 0.42, WOOD_D, dir * 1.78, 2.48 - i * 0.52, 0.05, 4).rotation.z = dir * -Math.PI / 2;
    });
    return g;
  };
  fingerPost(-38.2, -3.6, [["POSTE", -1], ["RIVIÈRE", 1], ["ÉGLISE", -1]]); // ROUND3: was -41.5, arms cropped right at f312; now whole-out of pocket frame, by the post office
  fingerPost(2.2, -3.6, [["RIVIÈRE", -1], ["JARDIN", 1], ["PALAIS", 1]]);
  fingerPost(38.6, -3.6, [["PALAIS", -1], ["MAIRIE", 1], ["CIMETIÈRE", 1]]);
  // cottage gardens in front of village houses: hedges, roses, fences, birdbath
  const hedgeRow = (x0: number, x1: number, z: number) => {
    const list: Inst[] = [];
    for (let x = x0; x <= x1; x += 0.85)
      list.push({ x, y: 0.42, z, s: 0.52, sy: 0.46, c: ["#4c7a3d", "#5d8f47", "#3f6d34"][Math.floor(x * 3) % 3 < 0 ? 0 : Math.floor(Math.abs(x * 3)) % 3] });
    instanced(root, geo("hedge", () => new THREE.SphereGeometry(1, 10, 8)), "#ffffff", list);
  };
  hedgeRow(-65, -59.5, -6.3); hedgeRow(-36.5, -33.2, -6.4); hedgeRow(-28.6, -24, -6.6);
  hedgeRow(12.2, 17.4, -6.7); hedgeRow(34.2, 39.4, -6.8); hedgeRow(56.6, 62.2, -6.5);
  const roseBush = (x: number, z: number, c: string) => {
    ball(root, 0.55, "#4c7a3d", x, 0.5, z, 0.9);
    ball(root, 0.42, "#5d8f47", x + 0.4, 0.38, z + 0.15, 0.85);
    const r = rng(x * 5);
    for (let i = 0; i < 8; i++) ball(root, 0.095, c, x + (r() - 0.5) * 1.0, 0.35 + r() * 0.55, z + 0.3 + r() * 0.25);
  };
  roseBush(-58.8, -6.2, "#e0536a"); roseBush(-45.2, -6.1, "#f2e3c8"); roseBush(-37.4, -6.3, "#e88bb0");
  roseBush(15.9, -6.5, "#c0392b"); roseBush(38.1, -6.6, "#f2b83a"); roseBush(58.2, -6.3, "#e0536a");
  picketFence(root, -65.5, -59.8, -5.7); picketFence(root, 12.4, 17.2, -5.9, "#f2d8c2");
  picketFence(root, 56.8, 62.4, -5.8, "#e8e2d2");
  const birdbath = grp(root, -24.8, 0, -5.2);
  cyl(birdbath, 0.14, 0.3, 0.85, SC2, 0, 0, 0, 12);
  cyl(birdbath, 0.58, 0.34, 0.22, SC3, 0, 0.85, 0, 16);
  cyl(birdbath, 0.5, 0.5, 0.05, "#7fb8d8", 0, 1.02, 0, 16).castShadow = false;
  ball(birdbath, 0.13, "#7a9ab8", 0.42, 1.18, 0.1, 0.9, 1.3, 0.9);
  cone(birdbath, 0.045, 0.16, "#e8a33a", 0.62, 1.12, 0.1, 7).rotation.z = -1.4;

  // ===== FOREGROUND (ROUND 3, agent 1/6): NO fence lines in the lens lane.
  // Audited vs story.ts CAMS u0-0.25: picket/rail fences at z3.55/3.65 sat
  // 1.0-1.4 m from the travelling lens (dz 3.6-4.1 in the hero beats) and
  // BEHIND it in the pocket macro (dz1.65) — cropped picket tops, never a
  // recognisable fence. Fg depth now = textured kerb/verge/meadow bands +
  // transverse sett bands + tiny flower/grass dots on the verge edge
  // (z2.6-3.0, h<=0.28, always in front of the lens, recognisable as ground
  // dressing, no prop >0.3 m tall within 2 m of the lens path). =====
  const settBands: Inst[] = [];
  for (let x = -66; x <= 66; x += 2.2) // transverse bands break the verge slab (f0)
    settBands.push({ x, y: 0.055, z: 3.25, s: 1, sy: 1, c: Math.floor(x / 2.2) % 2 ? "#a8916e" : "#8a7350" });
  instanced(root, geo("settBand", () => new THREE.BoxGeometry(0.32, 0.03, 1.14)), "#ffffff", settBands);
  const fgFlowers: Inst[] = [], fgGrass: Inst[] = [], poppies: Inst[] = [];
  for (let i = 0; i < 160; i++) { // tiny ground-level flower dots on the verge edge
    const fx = -67 + R() * 134, fz = 2.62 + R() * 0.38;
    fgFlowers.push({ x: fx, y: 0.09 + R() * 0.06, z: fz, s: 0.035 + R() * 0.03, sy: 0.03 + R() * 0.025, c: ["#e0536a", "#f2cd45", "#ffffff", "#e88bb0", "#9a63c4"][i % 5] });
    if (i % 6 === 0) poppies.push({ x: fx + 0.4, y: 0.15, z: fz - 0.18, s: 0.055, sy: 0.04, c: "#d93a2e" });
  }
  for (let i = 0; i < 140; i++)
    fgGrass.push({ x: -67 + R() * 134, y: 0.1, z: 2.6 + R() * 0.42, s: 0.06, sy: 0.16 + R() * 0.12, rz: (R() - 0.5) * 0.4, c: ["#3f7a2e", "#4c8a36", "#356b28"][i % 3] });
  instanced(root, geo("fgFlower", () => new THREE.SphereGeometry(1, 8, 6)), "#ffffff", fgFlowers);
  instanced(root, geo("poppy", () => new THREE.SphereGeometry(1, 9, 7)), "#ffffff", poppies);
  instanced(root, geo("fgGrass", () => new THREE.ConeGeometry(0.34, 1.0, 6)), "#ffffff", fgGrass);
  const bgFlowers: Inst[] = [];
  for (let i = 0; i < 220; i++)
    bgFlowers.push({ x: -67 + R() * 134, y: 0.15, z: -3.9 - R() * 1.6, s: 0.05 + R() * 0.04, sy: 0.045, c: ["#f2cd45", "#ffffff", "#e88bb0", "#e0536a"][i % 4] });
  instanced(root, geo("bgFlower", () => new THREE.SphereGeometry(1, 8, 6)), "#ffffff", bgFlowers);
  // NO overhanging foreground branches: at z +5.4 they sat on/behind the travelling
  // lens (dz 2.4-5.6) and read as giant green balls. Foreground depth now comes from
  // the low fences, flower drifts, grass tufts and stone piles below — all recognisable,
  // all under 0.55 m, none covering the lane sightline.
  // Stone piles lane-side z-3.35 (>=5.7 m from lens, recognisable graded stones).
  // ROUND 3 recheck u0-0.25: no env prop >0.3 m tall within 2 m of the lens path;
  // fg = kerb/verge/meadow texture bands + sett bands + verge-edge dots (above).
  stonePile(root, -52.8, -3.35, 0.52, 401); stonePile(root, 2.9, -3.35, 0.58, 402);
  stonePile(root, 31.5, -3.35, 0.55, 403); stonePile(root, 48.5, -3.35, 0.5, 404);
  basket(root, -20.5, 0, -3.45); basket(root, 17.8, 0, -3.45); sack(root, 44.5, -3.5);

  // ===== CHEVAL'S COTTAGE + VEGETABLE GARDEN (x 3..15) =====
  frenchHouse(root, { x: 7, z: -10.6, w: 6.4, h: 4.5, d: 5, wall: "#e5d3ae", roofC: "#9a5a3d", shutter: "#5d7a4a", dormers: 1, vineSeed: 41 });
  sign(root, ["MAISON", "CHEVAL"], 2.5, 1.25, 4.6, 2.9, -8.02, "#f4e8c8", "#5d4028");
  handLantern(root, 9.9, 2.75, -7.9);
  // lean-to wood store + log pile + rain barrel + dog kennel
  const leanTo = grp(root, 11.3, 0, -9.6);
  for (const dx of [-1.1, 1.1]) box(leanTo, 0.13, 2.2, 0.13, WOOD_D, dx, 0, 1.0);
  const leanRoof = box(leanTo, 2.9, 0.1, 2.3, "#8c4a3a", 0, 2.25, 0.1); leanRoof.rotation.x = 0.24;
  for (let row = 0; row < 4; row++) for (let i = 0; i < 6 - (row > 2 ? 2 : 0); i++) {
    const log = cyl(leanTo, 0.17, 0.17, 1.15, row % 2 ? "#a8724a" : "#8a5f3a", -0.95 + i * 0.38 + (row % 2) * 0.18, 0.17 + row * 0.33, 0.25, 10);
    log.rotation.x = Math.PI / 2;
    const end = cyl(leanTo, 0.15, 0.15, 0.04, "#e8d3a8", -0.95 + i * 0.38 + (row % 2) * 0.18, 0.17 + row * 0.33, 0.84, 10);
    end.rotation.x = Math.PI / 2;
  }
  barrel(root, 3.9, -7.7, "#6d7a8a");
  cyl(root, 0.3, 0.3, 0.05, "#7fb8d8", 3.9, 0.88, -7.7, 14).castShadow = false;
  const kennel = grp(root, 12.9, 0, -7.3, -0.3);
  box(kennel, 1.15, 0.85, 1.0, "#a8724a", 0, 0, 0);
  prism(kennel, 1.4, 0.5, 1.25, roofMat("#7a3b2e"), 0, 0.85, 0);
  arch(kennel, 0.52, 0.42, 0, 0.06, 0.52, WOOD_D, "#2e2018", 0.1);
  ball(kennel, 0.2, "#c98d5a", 0.05, 0.24, 0.62, 0.85, 1.3, 0.9); // dog's head poking out
  ball(kennel, 0.13, "#c98d5a", 0.32, 0.36, 0.66);
  cone(kennel, 0.07, 0.22, "#a8724a", 0.26, 0.46, 0.76, 7); cone(kennel, 0.07, 0.22, "#a8724a", 0.26, 0.46, 0.56, 7);
  cyl(kennel, 0.2, 0.13, 0.13, "#c0392b", 0.85, 0, 0.55, 12);      // food bowl
  // vegetable garden beds (the palace rises right behind them)
  const bedSoil = (x: number, z: number, w: number, d: number) => {
    box(root, w, 0.3, d, "#5d4630", x, 0, z).castShadow = false;
    box(root, w + 0.24, 0.34, 0.14, WOOD, x, 0, z - d / 2);
    box(root, w + 0.24, 0.34, 0.14, WOOD, x, 0, z + d / 2);
    box(root, 0.14, 0.34, d, WOOD, x - w / 2, 0, z);
    box(root, 0.14, 0.34, d, WOOD, x + w / 2, 0, z);
  };
  bedSoil(5.2, -5.6, 4.6, 1.7); bedSoil(11.2, -5.6, 4.6, 1.7);
  bedSoil(5.2, -3.55, 4.6, 1.5); bedSoil(11.2, -3.55, 4.6, 1.5);
  const cabbages: Inst[] = [], lettuces: Inst[] = [], carrotTops: Inst[] = [], pumpkins: Inst[] = [];
  for (let i = 0; i < 8; i++) {
    cabbages.push({ x: 3.4 + i * 0.52, y: 0.48, z: -5.95, s: 0.27, sy: 0.22, c: i % 2 ? "#7fb856" : "#8fcc6a" });
    cabbages.push({ x: 3.65 + i * 0.52, y: 0.48, z: -5.25, s: 0.25, sy: 0.2, c: "#6da354" });
    lettuces.push({ x: 9.4 + i * 0.52, y: 0.46, z: -5.9, s: 0.24, sy: 0.18, c: "#a8d86a" });
    lettuces.push({ x: 9.65 + i * 0.52, y: 0.46, z: -5.28, s: 0.22, sy: 0.17, c: "#b8e07a" });
  }
  for (let i = 0; i < 22; i++) {
    carrotTops.push({ x: 3.3 + i * 0.19, y: 0.52, z: -3.8, s: 0.09, sy: 0.42, rz: (R() - 0.5) * 0.5, c: "#5d9a4a" });
    carrotTops.push({ x: 3.3 + i * 0.19, y: 0.52, z: -3.32, s: 0.09, sy: 0.38, rz: (R() - 0.5) * 0.5, c: "#6da354" });
  }
  for (let i = 0; i < 7; i++)
    pumpkins.push({ x: 9.6 + i * 0.58, y: 0.5, z: -3.55 + (i % 2) * 0.35 - 0.17, s: 0.3 + (i % 3) * 0.05, sy: 0.24, c: i % 2 ? "#e8873a" : "#d9762e" });
  instanced(root, geo("cabbage", () => new THREE.SphereGeometry(1, 11, 9)), "#ffffff", cabbages);
  instanced(root, geo("lettuce", () => new THREE.SphereGeometry(1, 10, 8)), "#ffffff", lettuces);
  instanced(root, geo("carrotTop", () => new THREE.ConeGeometry(0.32, 1.0, 6)), "#ffffff", carrotTops);
  instanced(root, geo("pumpkin", () => new THREE.SphereGeometry(1, 12, 10)), "#ffffff", pumpkins);
  pumpkins.forEach((pk) => cyl(root, 0.035, 0.05, 0.16, "#5d7a3a", pk.x, pk.y + 0.2, pk.z, 7));
  // tomato stakes + bean teepees + sunflowers along the garden fence
  for (let i = 0; i < 5; i++) {
    const tx = 13.9, tz = -6.6 + i * 0.85;
    cyl(root, 0.035, 0.045, 1.9, WOOD, tx, 0, tz, 7);
    ball(root, 0.42, "#4c8a42", tx, 1.25, tz, 1.15, 0.9, 0.9);
    for (let k = 0; k < 6; k++) ball(root, 0.085, "#d93a2e", tx + (R() - 0.5) * 0.6, 0.85 + R() * 0.85, tz + 0.3 + R() * 0.15);
  }
  for (const [tx, tz] of [[2.6, -6.9], [8.2, -6.9]] as const) {
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      tube(root, [tx + Math.cos(a) * 0.62, 0, tz + Math.sin(a) * 0.62], [tx, 2.35, tz], 0.035, WOOD);
    }
    ball(root, 0.55, "#5d9a4a", tx, 1.15, tz, 1.3, 0.95, 0.95);
    for (let k = 0; k < 7; k++) ball(root, 0.07, "#f2e3c8", tx + (R() - 0.5) * 0.85, 0.7 + R() * 1.1, tz + 0.42);
  }
  sunflower(root, 2.9, -4.6, 1.05, 501); sunflower(root, 13.6, -4.5, 1.1, 502); sunflower(root, 8.2, -2.75, 0.9, 503);
  fruitTree(root, 1.9, -8.6, "#d93a2e", 1.05, 61); fruitTree(root, 14.6, -8.8, "#f2b83a", 0.95, 62);
  // tools, wheelbarrow, stone stores — the building yard
  const toolRack = grp(root, 10.6, 0, -7.85, 0.12);
  box(toolRack, 1.7, 0.09, 0.09, WOOD_D, 0, 1.32, 0);
  const tool = (dx: number, kind: string) => {
    const t = grp(toolRack, dx, 0, 0.16); t.rotation.x = -0.18;
    cyl(t, 0.035, 0.04, 1.45, WOOD, 0, 0, 0, 7);
    if (kind === "shovel") { const blade = ball(t, 0.17, "#8a93a5", 0, -0.05, 0.02, 1.35, 0.95, 0.3); blade.position.y = 0.12; }
    if (kind === "rake") { box(t, 0.55, 0.06, 0.06, WOOD_D, 0, 0.02, 0); for (let i = 0; i < 7; i++) box(t, 0.035, 0.16, 0.035, IRON, -0.24 + i * 0.08, -0.12, 0); }
    if (kind === "fork") for (let i = 0; i < 4; i++) box(t, 0.04, 0.34, 0.04, "#9aa2ac", -0.13 + i * 0.09, -0.3, 0);
    if (kind === "hoe") box(t, 0.34, 0.2, 0.05, "#8a93a5", 0.1, 0.0, 0.06);
  };
  tool(-0.6, "shovel"); tool(-0.2, "rake"); tool(0.2, "fork"); tool(0.6, "hoe");
  const wateringCan = grp(root, 6.9, 0, -4.55, 0.8);
  cyl(wateringCan, 0.26, 0.3, 0.42, "#5d8a72", 0, 0, 0, 14);
  tube(wateringCan, [0.22, 0.14, 0], [0.72, 0.5, 0], 0.05, "#5d8a72");
  cone(wateringCan, 0.13, 0.18, "#4c7a62", 0.78, 0.48, 0, 10).rotation.z = -0.9;
  torus(wateringCan, 0.24, 0.035, "#4c7a62", -0.12, 0.48, 0, 0, 0, 0.5, Math.PI * 0.95);
  wheelbarrow(root, 8.35, -4.75, -0.45);
  wheelbarrow(root, 15.9, -5.4, 0.9, false);
  basket(root, 5.6, 0, -7.15); basket(root, 6.45, 0, -7.4); basket(root, 12.2, 0, -6.6);
  sack(root, 4.7, -7.2); sack(root, 13.1, -6.15, "#b8a888");
  stonePile(root, 3.4, -6.7, 1.15, 601); stonePile(root, 14.9, -6.9, 1.3, 602); stonePile(root, 8.2, -7.5, 0.9, 603);
  const mortarTub = grp(root, 16.8, 0, -4.9);
  cyl(mortarTub, 0.52, 0.42, 0.44, "#6d7a8a", 0, 0, 0, 15);
  cyl(mortarTub, 0.47, 0.47, 0.07, "#c9c2b2", 0, 0.4, 0, 15).castShadow = false; // wet cement
  const trowel = grp(mortarTub, 0.3, 0.5, 0.15, 0.7);
  box(trowel, 0.34, 0.035, 0.2, "#b8bec6", 0, 0, 0);
  tube(trowel, [-0.05, 0.02, 0], [-0.05, 0.14, 0], 0.03, IRON);
  cyl(trowel, 0.045, 0.045, 0.3, WOOD, -0.2, 0.12, 0, 8).rotation.z = Math.PI / 2;
  const ladder = grp(root, 17.6, 0, -6.3, -0.25); // builder's ladder leaning toward the palace
  for (const dx of [-0.3, 0.3]) { const rail = box(ladder, 0.09, 4.6, 0.07, WOOD, dx, 0, 0); rail.rotation.x = -0.22; rail.position.z = -0.5; }
  for (let i = 0; i < 9; i++) {
    const rung = cyl(ladder, 0.04, 0.04, 0.6, WOOD_D, 0, 0.45 + i * 0.48, -0.1 - i * 0.105, 8);
    rung.rotation.z = Math.PI / 2;
  }
  picketFence(root, 2.2, 15.6, -2.45, "#e8dcc2");
  signPost(root, ["JARDIN", "DE CHEVAL"], 2.4, 1.3, 8.2, -3.15, "#3f5a3a", "#f7e8c8");
  handLantern(root, 16.2, 2.3, -4.2); handLantern(root, 3.1, 2.3, -3.4);

  // dream-ghost palace silhouette (u≈0.07: the dream he told nobody) — starts hidden
  const dreamGhost = grp(root, -45.5, 6.4, -17);
  const ghostMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#cfe4f7"), transparent: true, opacity: 0.4, depthWrite: false });
  const ghostPart = (g: THREE.BufferGeometry, x: number, y: number, z: number) => {
    const o = add(dreamGhost, mesh(g, ghostMat, x, y, z));
    o.castShadow = false; o.receiveShadow = false; return o;
  };
  ghostPart(new THREE.BoxGeometry(9.5, 3.6, 2.4), 0, 1.8, 0);
  ghostPart(new THREE.BoxGeometry(7.5, 2.2, 2.2), 0, 4.7, 0);
  for (const dx of [-4.4, -2.2, 0, 2.2, 4.4]) ghostPart(new THREE.CylinderGeometry(0.42, 0.5, 3.8, 10), dx, 1.9, 1.35);
  for (const dx of [-3.6, 3.6]) {
    ghostPart(new THREE.CylinderGeometry(0.65, 0.8, 5.6, 12), dx, 2.8, 0);
    ghostPart(new THREE.ConeGeometry(0.95, 2.0, 12), dx, 6.6, 0);
  }
  ghostPart(new THREE.SphereGeometry(1.7, 16, 12), 0, 6.6, 0).scale.y = 0.85;
  ghostPart(new THREE.ConeGeometry(0.5, 1.6, 10), 0, 8.5, 0);
  for (const dx of [-1.8, 1.8]) ghostPart(new THREE.CylinderGeometry(0.3, 0.42, 4.6, 10), dx, 7.6, -0.4);
  dreamGhost.visible = false;

  // ===== THE PALACE (x 18..34, centre 26, z -8.5) — grows in 5 cumulative stages =====
  const palace = grp(root, SET_X.palace, 0, SET_X.palaceZ);
  const palaceStages: THREE.Group[] = [];
  const stage = (i: number) => {
    const g = grp(palace, 0, 0, 0);
    g.name = `palaceStage${i}`;
    g.visible = false; // coordinator reveals per PALACE_REVEAL
    palaceStages.push(g);
    return g;
  };
  // gravel forecourt + path (always there: it is Cheval's garden plot)
  const court = box(palace, 19.5, 0.07, 6.4, "#d8c8a4", 0, 0, 6.6); court.castShadow = false;
  const path = box(palace, 3.4, 0.09, 7.5, "#cbb18c", 0, 0, 9.6);
  path.castShadow = false;
  for (let i = 0; i < 9; i++) ball(palace, 0.42, [SC, SC2, SC3][i % 3], (i % 2 ? 0.75 : -0.75), 0.1, 6.6 + i * 0.78, 0.32, 1.25, 0.95).castShadow = false;

  // ---- STAGE 0: foundation, string lines, first wall ----
  const s0 = stage(0);
  const platform = add(s0, mesh(geo("palPlatform", () => new THREE.BoxGeometry(17.6, 0.85, 8.6)), stoneMat(6, 1), 0, 0.42, 0.4));
  platform.castShadow = true;
  box(s0, 18.4, 0.34, 9.3, SC2, 0, 0, 0.4);
  for (let i = 0; i < 26; i++) // outline stones marking the footprint
    ball(s0, 0.24 + R() * 0.14, [SC, SC2, SC3][i % 3], -8.4 + i * 0.67, 0.98, 4.55, 0.75);
  const firstWall = add(s0, mesh(geo("firstWall", () => new THREE.BoxGeometry(5.6, 1.9, 0.85)), pebbleMat(3, 1.4), -4.6, 1.8, 3.3));
  firstWall.castShadow = true;
  for (let i = 0; i < 9; i++) ball(s0, 0.21, [SC3, SC, "#9db3a8"][i % 3], -7.1 + i * 0.62, 2.86, 3.3, 0.8); // uneven top course, still growing
  arch(s0, 1.15, 1.25, -4.6, 0.85, 3.78, SC3, "#4a3a2c", 0.22); // first niche
  carvedFace(s0, -4.6, 1.62, 3.86, 0.62, 901);
  for (const [sx, sz] of [[-8.2, 4.3], [8.2, 4.3], [-8.2, -3.4], [8.2, -3.4], [0, 4.3]] as const) {
    cyl(s0, 0.045, 0.06, 1.7, WOOD_D, sx, 0.85, sz, 7); // builder's stakes
    ball(s0, 0.09, "#c0392b", sx, 2.6, sz);
  }
  tube(s0, [-8.2, 2.45, 4.3], [8.2, 2.45, 4.3], 0.018, "#f2e3c8"); // string lines
  tube(s0, [-8.2, 2.45, 4.3], [-8.2, 2.45, -3.4], 0.018, "#f2e3c8");
  tube(s0, [8.2, 2.45, 4.3], [8.2, 2.45, -3.4], 0.018, "#f2e3c8");
  stonePile(s0, 6.4, 5.6, 1.25, 701); stonePile(s0, -7.6, 5.9, 1.0, 702);
  basket(s0, 2.8, 0.85, 4.9); basket(s0, 3.7, 0.85, 5.3); sack(s0, 5.1, 5.2);
  const s0tub = grp(s0, -1.6, 0.85, 5.0);
  cyl(s0tub, 0.5, 0.4, 0.42, "#6d7a8a", 0, 0, 0, 15);
  cyl(s0tub, 0.45, 0.45, 0.07, "#c9c2b2", 0, 0.38, 0, 15).castShadow = false;
  sign(s0, ["1879", "PREMIÈRE PIERRE"], 2.6, 1.35, -8.9, 1.7, 5.6, "#f4e8c8", "#7a3b2e", 0.3);

  // ---- STAGE 1: outer walls, arched gallery, columns, carved faces ----
  const s1 = stage(1);
  const facadeWall = add(s1, mesh(geo("palFacade", () => new THREE.BoxGeometry(16.4, 4.7, 1.15)), pebbleMat(7, 2.6), 0, 3.2, 2.75));
  facadeWall.castShadow = true;
  for (const sx of [-1, 1]) { // side return walls
    const side = add(s1, mesh(geo("palSide", () => new THREE.BoxGeometry(1.15, 4.7, 7.6)), pebbleWarmMat(3.4, 2.6), sx * 7.65, 3.2, -0.6));
    side.castShadow = true;
    for (let i = 0; i < 3; i++) arch(s1, 1.0, 1.9, sx * 8.28, 1.5, -2.6 + i * 2.3, SC3, "#3a2e3e", 0.18).rotation.y = sx * Math.PI / 2;
  }
  const backWall = add(s1, mesh(geo("palBack", () => new THREE.BoxGeometry(16.4, 5.6, 1.1)), pebbleWarmMat(7, 3), 0, 3.65, -3.9));
  backWall.castShadow = true;
  box(s1, 17.1, 0.5, 1.7, SC3, 0, 5.55, 2.75);            // cornice
  box(s1, 17.1, 0.34, 8.9, SC2, 0, 5.8, -0.55);           // terrace slab the giants stand on
  for (let i = 0; i < 30; i++) ball(s1, 0.17, i % 2 ? SC3 : "#9db3a8", -8.1 + i * 0.56, 5.42, 3.62, 0.85); // cornice pebble row
  for (let i = 0; i < 7; i++) { // arched gallery: 7 arches, columns between, faces above
    const ax = -6.9 + i * 2.3;
    if (i === 3) arch(s1, 1.85, 3.3, ax, 0.85, 3.42, SC3, "#2e2438", 0.4); // grand central entrance
    else arch(s1, 1.35, 2.55, ax, 0.85, 3.42, SC3, i % 2 ? "#3a2e3e" : "#2e3a4a", 0.34);
    if (i < 6) column(s1, 3.9, 0.27, ax + 1.15, 0.85, 3.62);
    carvedFace(s1, ax, 4.72, 3.44, 0.72, 910 + i * 3);
    ball(s1, 0.14, "#c8a13a", ax, 5.38, 3.5);
  }
  column(s1, 4.4, 0.32, -8.05, 0.85, 3.62); column(s1, 4.4, 0.32, 8.05, 0.85, 3.62);
  const shellDots: Inst[] = []; // 3D shells/fossils studding the facade skin
  for (let i = 0; i < 240; i++)
    shellDots.push({
      x: -7.9 + R() * 15.8, y: 1.0 + R() * 4.3, z: 3.36, s: 0.07 + R() * 0.09, sy: 0.055 + R() * 0.06,
      c: ["#f2e3c8", "#e8c9b8", "#9db3a8", "#c4a189", "#ffffff"][i % 5],
    });
  instanced(s1, geo("shellDot", () => new THREE.SphereGeometry(1, 8, 6)), "#ffffff", shellDots);
  vine(s1, -7.7, 0.85, 3.55, 4.6, 801, true); vine(s1, 7.55, 0.85, 3.55, 4.2, 802);
  vine(s1, -2.35, 0.85, 3.55, 3.4, 803); vine(s1, 2.5, 0.85, 3.55, 3.7, 804, true);
  handLantern(s1, -3.45, 3.1, 4.35); handLantern(s1, 3.45, 3.1, 4.35); // night-work lanterns on the facade

  // ---- STAGE 2: three giants + swan staircase ----
  const s2 = stage(2);
  const giantL = giant(s2, -5.1, 6.14, 1.55, "vercingetorix"); giantL.scale.setScalar(0.82);
  const giantC = giant(s2, 0, 6.14, 1.75, "caesar"); giantC.scale.setScalar(0.92);
  const giantR = giant(s2, 5.1, 6.14, 1.55, "archimedes"); giantR.scale.setScalar(0.82);
  for (const gx of [-5.1, 0, 5.1]) { // name plaques under the giants
    box(s2, 1.9, 0.62, 0.22, SC2, gx, 5.5, 3.35);
  }
  sign(s2, ["VERCINGÉTORIX"], 2.2, 0.55, -5.1, 5.82, 3.5, "#e8dcc2", "#5d4028");
  sign(s2, ["CÉSAR"], 1.7, 0.55, 0, 5.82, 3.5, "#e8dcc2", "#7a3b2e");
  sign(s2, ["ARCHIMÈDE"], 2.0, 0.55, 5.1, 5.82, 3.5, "#e8dcc2", "#2e4a5e");
  // grand staircase to the entrance, swans guarding its foot
  for (let i = 0; i < 8; i++)
    box(s2, 3.6 - i * 0.06, 0.24, 0.62, i % 2 ? SC3 : SC, 0, i * 0.24, 7.6 - i * 0.56);
  box(s2, 3.9, 0.3, 1.5, SC2, 0, 1.86, 3.55); // landing
  const balusters: Inst[] = [];
  for (let i = 0; i < 16; i++) {
    const t = i / 15, bz = 7.7 - t * 4.0, by = 0.35 + t * 1.85;
    balusters.push({ x: -1.86, y: by, z: bz, s: 0.11, sy: 0.62, c: "#d8c39c" });
    balusters.push({ x: 1.86, y: by, z: bz, s: 0.11, sy: 0.62, c: "#d8c39c" });
  }
  instanced(s2, geo("baluster", () => new THREE.CylinderGeometry(0.62, 1, 1, 9)), "#ffffff", balusters);
  tube(s2, [-1.86, 1.15, 7.85], [-1.86, 3.0, 3.6], 0.09, SC3);
  tube(s2, [1.86, 1.15, 7.85], [1.86, 3.0, 3.6], 0.09, SC3);
  ball(s2, 0.24, SC3, -1.86, 1.3, 7.9); ball(s2, 0.24, SC3, 1.86, 1.3, 7.9);
  box(s2, 0.55, 0.85, 0.55, SC2, -2.75, 0, 7.7); box(s2, 0.55, 0.85, 0.55, SC2, 2.75, 0, 7.7);
  swan(s2, -2.75, 0.85, 7.7, 1.18, -1);
  swan(s2, 2.75, 0.85, 7.7, 1.18, 1);
  sign(s2, ["LES CYGNES"], 2.0, 0.55, 0, 0.62, 8.35, "#e8dcc2", "#4a5a6a");

  // ---- STAGE 3: temples, minaret + domes, stone palms, animals ----
  const s3 = stage(3);
  // Hindu temple (tiered shikhara) back-left
  const temple = grp(s3, -5.9, 6.14, -2.2);
  const templeBase = add(temple, mesh(geo("templeBase", () => new THREE.BoxGeometry(3.1, 1.7, 2.7)), pebbleWarmMat(2.4, 1.4), 0, 0.85, 0));
  templeBase.castShadow = true;
  arch(temple, 0.95, 1.15, 0, 0.1, 1.4, SC3, "#3a2438", 0.24);
  carvedFace(temple, -1.05, 1.05, 1.42, 0.5, 951); carvedFace(temple, 1.05, 1.05, 1.42, 0.5, 952);
  for (let i = 0; i < 5; i++) {
    const tw = 2.9 - i * 0.46;
    const tier = add(temple, mesh(geo(`tier${i}`, () => new THREE.BoxGeometry(tw, 0.62, tw * 0.88)), pebbleMat(2, 0.7), 0, 2.0 + i * 0.62, 0));
    tier.castShadow = true;
    for (const sx of [-1, 1]) ball(temple, 0.16, "#c8a13a", sx * tw / 2, 2.32 + i * 0.62, tw * 0.44);
    if (i % 2 === 0) carvedFace(temple, 0, 2.02 + i * 0.62, tw * 0.44 + 0.06, 0.42 - i * 0.045, 960 + i);
  }
  cone(temple, 0.52, 1.05, "#a85a3d", 0, 5.1, 0, 12);
  ball(temple, 0.2, "#c8a13a", 0, 6.35, 0);
  cyl(temple, 0.035, 0.035, 0.85, "#c8a13a", 0, 6.45, 0, 7);
  // mosque dome + minaret back-centre-right
  const mosque = grp(s3, 2.6, 6.14, -2.5);
  const mosqueBase = add(mosque, mesh(geo("mosqueBase", () => new THREE.BoxGeometry(3.4, 1.9, 2.9)), pebbleMat(2.6, 1.5), 0, 0.95, 0));
  mosqueBase.castShadow = true;
  for (let i = 0; i < 3; i++) arch(mosque, 0.8, 1.25, -1.1 + i * 1.1, 0.15, 1.5, SC3, "#2e4a5e", 0.2);
  cyl(mosque, 1.42, 1.55, 0.55, SC3, 0, 1.9, 0, 18);
  const dome = ball(mosque, 1.5, "#4a8a80", 0, 2.75, 0, 0.92); dome.scale.z = 0.95;
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; ball(mosque, 0.13, "#c8a13a", Math.cos(a) * 1.48, 2.5, Math.sin(a) * 1.4); }
  cyl(mosque, 0.09, 0.13, 0.8, "#c8a13a", 0, 3.95, 0, 9);
  torus(mosque, 0.3, 0.07, "#c8a13a", 0, 5.0, 0, 0, 0, 0.6, Math.PI * 1.45); // crescent finial
  const minaret = grp(s3, 5.15, 6.14, -2.9);
  cyl(minaret, 0.52, 0.68, 1.1, SC2, 0, 0, 0, 12);
  cyl(minaret, 0.34, 0.46, 3.9, SC3, 0, 1.1, 0, 14);
  for (let i = 0; i < 4; i++) torus(minaret, 0.42 - i * 0.03, 0.06, SC2, 0, 1.7 + i * 0.95, 0, Math.PI / 2);
  cyl(minaret, 0.72, 0.5, 0.34, SC3, 0, 5.0, 0, 14);            // balcony
  const balc: Inst[] = [];
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; balc.push({ x: Math.cos(a) * 0.66, y: 5.55, z: Math.sin(a) * 0.66, s: 0.055, sy: 0.42, c: "#d8c39c" }); }
  instanced(minaret, geo("minBalc", () => new THREE.CylinderGeometry(0.7, 1, 1, 7)), "#ffffff", balc);
  cyl(minaret, 0.4, 0.46, 0.95, SC3, 0, 5.34, 0, 12);
  cone(minaret, 0.62, 1.7, "#3f7a72", 0, 6.29, 0, 14);
  ball(minaret, 0.14, "#c8a13a", 0, 8.15, 0);
  // Swiss chalet back-right (Cheval copied everything he saw in magazines)
  const chalet = grp(s3, 7.0, 6.14, -1.4, -0.18);
  box(chalet, 2.5, 1.75, 2.1, "#a8724a", 0, 0, 0);
  for (const dx of [-0.65, 0.65]) { box(chalet, 0.55, 0.7, 0.08, "#7fb8d8", dx, 0.75, 1.07); box(chalet, 0.75, 0.2, 0.24, "#7a3b2e", dx, 0.5, 1.12); }
  box(chalet, 2.9, 0.14, 0.75, WOOD_D, 0, 1.32, 1.3);           // balcony
  for (let i = 0; i < 9; i++) box(chalet, 0.06, 0.5, 0.06, WOOD_D, -1.32 + i * 0.33, 1.46, 1.62);
  prism(chalet, 3.4, 1.25, 3.0, roofMat("#6d4a2e"), 0, 1.75, 0);
  ball(chalet, 0.13, "#c8a13a", 0, 3.12, 0);
  // stone palms flanking the terrace + animals
  palm(s3, -7.55, 6.14, 0.9, 0.92, SC2, "#7a9a6a");
  palm(s3, 7.55, 6.14, 0.9, 0.92, SC2, "#7a9a6a");
  palm(s3, -3.3, 6.14, -3.1, 0.72, SC2, "#8aaa72");
  const ele = elephant(s3, -6.9, 0, 5.9, 0.88); ele.rotation.y = 0.35;
  const stg = stag(s3, 7.1, 0, 6.1, 0.82); stg.rotation.y = Math.PI - 0.3;
  pelican(s3, -3.15, 6.14, 2.6, 0.95);
  flamingo(s3, 3.3, 6.14, 2.75, 0.9);
  octopus(s3, -7.35, 6.14, 2.9, 0.8);
  const bear = grp(s3, 7.45, 6.14, 3.0, -0.5); // stone bear rearing at the corner
  ball(bear, 0.52, "#a88a72", 0, 0.85, 0, 1.3, 0.92, 0.85);
  ball(bear, 0.34, "#b89a7e", 0, 1.78, 0.08);
  ball(bear, 0.13, "#a88a72", -0.26, 2.08, 0); ball(bear, 0.13, "#a88a72", 0.26, 2.08, 0);
  ball(bear, 0.17, "#c9b18c", 0, 1.66, 0.34, 0.85, 1, 0.8);
  ball(bear, 0.06, INK, -0.13, 1.9, 0.32); ball(bear, 0.06, INK, 0.13, 1.9, 0.32);
  tube(bear, [-0.45, 1.35, 0.1], [-0.85, 1.95, 0.35], 0.16, "#a88a72");
  tube(bear, [0.45, 1.35, 0.1], [0.85, 1.95, 0.35], 0.16, "#a88a72");
  for (const sx of [-1, 1]) cyl(bear, 0.2, 0.24, 0.62, "#a88a72", sx * 0.3, 0, 0, 10);
  sign(s3, ["TEMPLES", "DU MONDE"], 2.5, 1.15, -5.9, 5.35, 3.55, "#e8dcc2", "#6a2f3a");

  // ---- STAGE 4: full palace — gallery, inscription, grotto, fountain, pinnacles ----
  const s4 = stage(4);
  const gallery = add(s4, mesh(geo("palGallery", () => new THREE.BoxGeometry(13.5, 2.5, 1.0)), pebbleMat(6, 1.6), 0, 7.4, -3.35));
  gallery.castShadow = true;
  for (let i = 0; i < 9; i++) {
    const ax = -5.9 + i * 1.48;
    arch(s4, 0.92, 1.5, ax, 6.5, -2.8, SC3, i % 2 ? "#3a2e3e" : "#2e4a5e", 0.2);
    if (i < 8) column(s4, 2.1, 0.17, ax + 0.74, 6.5, -2.72);
  }
  box(s4, 14.1, 0.42, 1.5, SC3, 0, 8.65, -3.35);
  for (let i = 0; i < 12; i++) { // pinnacles + finials along the skyline
    const px = -7.7 + i * 1.4;
    cyl(s4, 0.13, 0.2, 0.85, SC3, px, 6.14, 3.35, 9);
    cone(s4, 0.24, 0.72, i % 2 ? "#a85a3d" : "#4a8a80", px, 6.99, 3.35, 9);
    ball(s4, 0.1, "#c8a13a", px, 7.82, 3.35);
  }
  for (const sx of [-1, 1]) { // corner turrets with onion domes
    cyl(s4, 0.85, 1.0, 3.1, SC, sx * 8.0, 6.14, 2.9, 14);
    for (let i = 0; i < 3; i++) torus(s4, 0.94 - i * 0.05, 0.07, SC2, sx * 8.0, 6.9 + i * 0.85, 2.9, Math.PI / 2);
    arch(s4, 0.62, 1.05, sx * 8.0, 7.6, 3.82, SC3, "#2e3a4a", 0.16);
    ball(s4, 0.92, "#7a3b5e", sx * 8.0, 9.75, 2.9, 1.12);
    cone(s4, 0.34, 0.95, "#7a3b5e", sx * 8.0, 10.55, 2.9, 11);
    ball(s4, 0.14, "#c8a13a", sx * 8.0, 11.62, 2.9);
  }
  // cherubs / winged figures on the cornice
  for (const cx of [-6.4, -2.55, 2.55, 6.4]) {
    const ch = grp(s4, cx, 6.14, 3.3);
    ball(ch, 0.3, SC3, 0, 0.52, 0, 1.25, 0.85, 0.8);
    ball(ch, 0.24, SC3, 0, 1.12, 0.02);
    for (let i = 0; i < 5; i++) ball(ch, 0.1, SC2, Math.cos(i * 1.3) * 0.2, 1.3 + Math.sin(i * 1.3) * 0.08, 0);
    for (const sx of [-1, 1]) {
      const wing = ball(ch, 0.42, "#e8dcc2", sx * 0.48, 0.85, -0.16, 1.45, 0.42, 0.75);
      wing.rotation.z = sx * -0.55;
      tube(ch, [sx * 0.24, 0.78, 0.08], [sx * 0.52, 0.42, 0.3], 0.09, SC3);
    }
    cone(ch, 0.2, 0.5, "#c8a13a", 0, 0.06, 0.22, 9).rotation.x = 0.5; // little trumpet
  }
  // THE inscription wall (dyn.inscription — coordinator reveals at the numbers beat)
  const inscription = grp(s4, 0, 9.35, -2.78);
  const inscWall = add(inscription, mesh(geo("inscWall", () => new THREE.BoxGeometry(7.6, 2.15, 0.55)), pebbleWarmMat(3.6, 1.2), 0, 0, -0.3));
  inscWall.castShadow = true;
  sign(inscription, ["10,000 DAYS", "93,000 HOURS"], 6.9, 1.85, 0, 0, 0.02, "#e8dcc2", "#4a3220");
  for (const sx of [-1, 1]) {
    carvedFace(inscription, sx * 4.25, 0.1, -0.05, 0.78, sx < 0 ? 971 : 972);
    column(inscription, 2.3, 0.19, sx * 3.95, -1.15, 0.05);
  }
  box(inscription, 8.6, 0.36, 0.95, SC3, 0, 1.08, -0.25);
  for (let i = 0; i < 13; i++) ball(inscription, 0.13, i % 2 ? "#c8a13a" : "#9db3a8", -3.9 + i * 0.65, 1.42, -0.25);
  sign(s4, ["PALAIS IDÉAL"], 4.4, 1.05, 0, 5.05, 3.62, "#7a3b2e", "#f7e8c8");
  sign(s4, ["1879 — 1912"], 3.0, 0.8, 0, 4.28, 3.62, "#e8dcc2", "#4a3220");
  // grotto (left, ground): dark cave mouth, stalactites, crystal sparkle
  const grotto = grp(s4, -6.2, 0, 4.35);
  const grottoRock = add(grotto, mesh(geo("grottoRock", () => new THREE.BoxGeometry(3.6, 3.3, 1.3)), pebbleMat(2, 1.8), 0, 1.65, -0.4));
  grottoRock.castShadow = true;
  arch(grotto, 1.7, 2.15, 0, 0.05, 0.32, SC2, "#17121f", 0.5);
  for (let i = 0; i < 7; i++)
    cone(grotto, 0.13 + (i % 3) * 0.04, 0.55 + (i % 4) * 0.16, "#cfc4ae", -0.72 + i * 0.24, 2.15 - (0.55 + (i % 4) * 0.16), 0.42, 8).rotation.x = Math.PI;
  for (let i = 0; i < 6; i++) ball(grotto, 0.07, ["#a8d8f2", "#f2c9e8", "#c9f2d8"][i % 3], -0.6 + i * 0.24, 0.35 + (i % 3) * 0.3, 0.48);
  ball(grotto, 0.5, SC2, -1.7, 0.3, 0.55, 0.8); ball(grotto, 0.42, SC, 1.75, 0.26, 0.5, 0.8);
  sign(grotto, ["LA GROTTE"], 1.9, 0.55, 0, 3.55, 0.35, "#2e2438", "#d8c9f2");
  vine(s4, -4.15, 0.2, 4.6, 3.6, 851, true); vine(s4, 4.3, 0.2, 4.6, 3.9, 852);
  // fountain (right, forecourt): tiered basin, jet + water disc for coordinator
  const fountain = grp(s4, 6.6, 0, 7.3);
  cyl(fountain, 1.35, 1.5, 0.62, SC2, 0, 0, 0, 20);
  torus(fountain, 1.38, 0.13, SC3, 0, 0.64, 0, Math.PI / 2);
  const fountainWater = cyl(fountain, 1.24, 1.24, 0.07, "#6fc3e8", 0, 0.52, 0, 20);
  fountainWater.castShadow = false;
  column(fountain, 1.5, 0.2, 0, 0.45, 0);
  cyl(fountain, 0.72, 0.4, 0.3, SC3, 0, 1.95, 0, 16);
  cyl(fountain, 0.62, 0.62, 0.05, "#8fd0f2", 0, 2.22, 0, 16).castShadow = false;
  ball(fountain, 0.2, SC3, 0, 2.55, 0);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; ball(fountain, 0.1, "#9db3a8", Math.cos(a) * 1.42, 0.78, Math.sin(a) * 1.42); }
  const fountainJet = cone(fountain, 0.3, 1.15, "#bfe8fa", 0, 2.6, 0, 12);
  (fountainJet as THREE.Mesh).material = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#bfe8fa"), transparent: true, opacity: 0.55, depthWrite: false });
  fountainJet.castShadow = false;
  for (let i = 0; i < 6; i++) { // arcing side jets
    const a = i / 6 * Math.PI * 2;
    tube(fountain, [0, 2.45, 0], [Math.cos(a) * 0.85, 1.15, Math.sin(a) * 0.85], 0.035, "#bfe8fa").castShadow = false;
  }
  swan(s4, -4.9, 0, 7.6, 0.85, 1); swan(s4, 4.6, 0, 8.6, 0.75, -1); // forecourt swans
  roseBushPalace(s4);
  function roseBushPalace(parent: THREE.Object3D) {
    for (const [rx, rz, rc] of [[-8.6, 5.2, "#e0536a"], [8.6, 5.2, "#f2e3c8"], [-8.6, 8.6, "#f2b83a"], [8.8, 9.4, "#e88bb0"]] as const) {
      ball(parent, 0.62, "#4c7a3d", rx, 0.52, rz, 0.9);
      const r = rng(rx * 9);
      for (let i = 0; i < 9; i++) ball(parent, 0.1, rc, rx + (r() - 0.5) * 1.1, 0.4 + r() * 0.6, rz + 0.32 + r() * 0.25);
    }
  }
  handLantern(s4, -2.1, 3.3, 4.6); handLantern(s4, 2.1, 3.3, 4.6);
  // weathervane crowning the gallery (coordinator spins it slowly)
  const weathervane = grp(s4, 0, 11.05, -2.9);
  cyl(weathervane, 0.04, 0.06, 1.15, IRON, 0, -1.15, 0, 8);
  const vaneArrow = grp(weathervane, 0, 0, 0);
  tube(vaneArrow, [-0.75, 0, 0], [0.75, 0, 0], 0.035, "#c8a13a");
  cone(vaneArrow, 0.16, 0.5, "#c8a13a", 0.92, -0.16, 0, 4).rotation.z = -Math.PI / 2;
  ball(vaneArrow, 0.2, "#a8433a", -0.62, 0.16, 0, 1.15, 1.3, 0.55); // cockerel body
  ball(vaneArrow, 0.12, "#a8433a", -0.38, 0.38, 0);
  ball(vaneArrow, 0.09, "#c0392b", -0.38, 0.54, 0, 1.2, 0.8, 0.45);
  cone(vaneArrow, 0.16, 0.5, "#7a3b2e", -0.92, 0.18, 0, 7).rotation.z = 0.85;
  for (const [lx, lz, ch] of [[0.55, 0, "E"], [-0.55, 0, "O"], [0, 0.55, "S"], [0, -0.55, "N"]] as const)
    sign(weathervane, [ch], 0.34, 0.34, lx, -0.42, lz, "#c8a13a", INK, lz !== 0 ? Math.PI / 2 : 0);

  // ===== MAIRIE (x 42) — where the village refuses his burial =====
  frenchHouse(root, { x: 42, z: -10.2, w: 9.2, h: 6.2, d: 5.6, wall: "#efe4c8", roofC: "#4a4a5e", shutter: "#3d5a96", dormers: 3, stoneBase: true });
  sign(root, ["MAIRIE"], 4.2, 1.3, 42, 5.15, -7.32, "#2e4a8a", "#f7efda");
  const portico = grp(root, 42, 0, -6.55);
  box(portico, 5.6, 0.35, 1.9, SC2, 0, 0, 0.35);
  box(portico, 5.0, 0.32, 1.5, SC3, 0, 0.35, 0.2);
  for (const dx of [-2.35, -0.8, 0.8, 2.35]) column(portico, 3.6, 0.26, dx, 0.67, 0.75);
  box(portico, 5.9, 0.5, 1.7, SC3, 0, 4.27, 0.55);
  prism(portico, 6.3, 1.05, 2.0, stoneMat(3, 1), 0, 4.77, 0.55);
  carvedFace(portico, 0, 5.15, 1.32, 0.62, 981);
  arch(portico, 1.7, 2.7, 0, 0.67, -0.72, SC3, "#3a2c1e", 0.3);
  tricolore(root, 39.2, 7.6, -6.9, 1.05);
  tricolore(root, 44.8, 7.6, -6.9, 1.05);
  const notice = grp(root, 38.3, 0, -6.2, 0.22); // village notice board
  box(notice, 0.12, 1.9, 0.12, WOOD_D, -0.75, 0, 0); box(notice, 0.12, 1.9, 0.12, WOOD_D, 0.75, 0, 0);
  box(notice, 1.85, 1.25, 0.1, "#5d4a36", 0, 0.85, 0);
  for (let i = 0; i < 6; i++) {
    const paper = box(notice, 0.42, 0.55, 0.03, i % 2 ? "#f7efda" : "#f2e3c8", -0.58 + (i % 3) * 0.58, 0.98 + Math.floor(i / 3) * 0.62, 0.07);
    paper.rotation.z = (i % 3 - 1) * 0.06; paper.castShadow = false;
  }
  prism(notice, 2.15, 0.42, 0.55, roofMat("#7a4a3a"), 0, 2.12, 0);
  bench(root, 39.6, -5.3, 0.1); bench(root, 44.6, -5.3, -0.12);
  signPost(root, ["MAIRIE", "DE HAUTERIVES"], 2.7, 1.35, 36.9, -4.5, "#2e4a8a", "#f7efda");
  propAt("stall-bench", 46.3, -5.2, 0.95, 0.3);
  crate(root, 46.9, 0, -6.1, 0.4, "#d93a2e"); barrel(root, 37.6, -6.3);

  // ===== CEMETERY + CHEVAL'S TOMB (x 52..58) =====
  const cemetery = grp(root, 54, 0, -9.5);
  const cemGround = box(cemetery, 13.5, 0.08, 8.6, "#b8ac8e", 0, 0, 0); cemGround.castShadow = false;
  box(cemetery, 2.2, 0.1, 8.6, "#cbb18c", -1.5, 0, 0).castShadow = false;
  const ironPosts: Inst[] = [], ironSpikes: Inst[] = [];
  const fenceRun = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 0.42);
    for (let i = 0; i <= n; i++) {
      const fx = x0 + (x1 - x0) * i / n, fz = z0 + (z1 - z0) * i / n;
      ironPosts.push({ x: fx, y: 0.62, z: fz, s: 0.045, sy: 1.24, c: "#33363e" });
      ironSpikes.push({ x: fx, y: 1.36, z: fz, s: 0.085, sy: 0.26, c: "#454a54" });
    }
    tube(cemetery, [x0, 1.12, z0], [x1, 1.12, z1], 0.04, IRON);
    tube(cemetery, [x0, 0.42, z0], [x1, 0.42, z1], 0.035, IRON);
  };
  fenceRun(-6.6, 4.2, -2.9, 4.2); fenceRun(-0.1, 4.2, 6.6, 4.2); // front, gate gap at path
  fenceRun(-6.6, -4.2, 6.6, -4.2); fenceRun(-6.6, -4.2, -6.6, 4.2); fenceRun(6.6, -4.2, 6.6, 4.2);
  instanced(cemetery, geo("ironPost", () => new THREE.CylinderGeometry(1, 1, 1, 7)), "#ffffff", ironPosts);
  instanced(cemetery, geo("ironSpike", () => new THREE.ConeGeometry(1, 1, 7)), "#ffffff", ironSpikes);
  for (const dx of [-2.75, -0.25]) { // gate pillars + open iron gates
    box(cemetery, 0.55, 1.95, 0.55, SC2, dx, 0, 4.2);
    ball(cemetery, 0.3, SC3, dx, 2.12, 4.2);
    const gate = grp(cemetery, dx, 0, 4.2, dx < -1 ? -0.85 : 0.85);
    for (let i = 0; i < 5; i++) cyl(gate, 0.035, 0.035, 1.35, IRON, (dx < -1 ? 1 : -1) * (0.22 + i * 0.24), 0.12, 0, 7);
    tube(gate, [0, 1.32, 0], [(dx < -1 ? 1 : -1) * 1.25, 1.32, 0], 0.04, IRON);
    tube(gate, [0, 0.4, 0], [(dx < -1 ? 1 : -1) * 1.25, 0.4, 0], 0.035, IRON);
  }
  arch(cemetery, 2.5, 2.5, -1.5, 1.95, 4.2, SC3, undefined, 0.34);
  sign(cemetery, ["CIMETIÈRE"], 2.7, 0.75, -1.5, 4.85, 4.42, "#3a3f4a", "#e8e2d2");
  cypress(cemetery, -5.9, -3.4, 1.35); cypress(cemetery, 5.9, -3.4, 1.25);
  cypress(cemetery, -5.9, 3.3, 1.1); cypress(cemetery, 6.0, 3.2, 1.15); cypress(cemetery, 3.4, -3.6, 0.95);
  const tombstone = (x: number, z: number, kind: number, seed: number) => {
    const r = rng(seed), g = grp(cemetery, x, 0, z, (r() - 0.5) * 0.16);
    const c = ["#c9c2b2", "#b8b0a0", "#d4cbb6", "#a8a294"][kind % 4];
    box(g, 1.0, 0.22, 1.7, "#9a927e", 0, 0, 0.35);              // grave slab
    if (kind % 4 === 0) { box(g, 0.72, 1.05, 0.16, c, 0, 0.1, -0.42); cyl(g, 0.36, 0.36, 0.16, c, 0, 1.15, -0.42, 14).rotation.x = Math.PI / 2; }
    else if (kind % 4 === 1) { box(g, 0.2, 1.35, 0.16, c, 0, 0.1, -0.42); box(g, 0.78, 0.2, 0.16, c, 0, 0.95, -0.42); }
    else if (kind % 4 === 2) { box(g, 0.62, 0.4, 0.5, c, 0, 0.1, -0.42); cone(g, 0.3, 1.35, c, 0, 0.5, -0.42, 4).rotation.y = Math.PI / 4; ball(g, 0.1, c, 0, 1.95, -0.42); }
    else { const slab = box(g, 0.8, 1.25, 0.15, c, 0, 0.08, -0.42); slab.rotation.x = -0.07; carvedFace(g, 0, 1.02, -0.3, 0.34, seed); }
    for (let i = 0; i < 3; i++) ball(g, 0.08, ["#e0536a", "#ffffff", "#f2cd45"][i % 3], (r() - 0.5) * 0.7, 0.3, 0.55 + r() * 0.6);
    return g;
  };
  const graveSpots: [number, number][] = [
    [-5.2, -2.2], [-3.6, -2.4], [-5.2, 0.4], [-3.6, 0.2], [-5.2, 2.7], [-3.7, 2.8],
    [2.6, -2.5], [4.3, -2.3], [5.7, -0.6], [2.7, 0.6], [4.4, 0.8], [2.8, 2.9], [4.5, 3.0], [-0.2, -3.2],
  ];
  graveSpots.forEach(([gx, gz], i) => tombstone(gx, gz, i, 1000 + i * 7));
  const oldOak = grp(cemetery, -4.6, 0, -3.5); // gnarled cemetery oak
  const oakTrunk = cyl(oldOak, 0.42, 0.62, 2.9, "#5d4630", 0, 0, 0, 11); oakTrunk.rotation.z = 0.1;
  tube(oldOak, [0.2, 2.7, 0], [1.7, 4.1, 0.4], 0.2, "#5d4630");
  tube(oldOak, [0.1, 2.85, 0], [-1.5, 4.3, -0.3], 0.18, "#5d4630");
  tube(oldOak, [0.15, 3.0, 0], [0.5, 4.8, -0.7], 0.15, "#6d543a");
  ball(oldOak, 1.65, "#4c6d3a", 0.3, 5.1, 0, 0.8);
  ball(oldOak, 1.15, "#5d7f47", 1.75, 4.5, 0.45, 0.78);
  ball(oldOak, 1.05, "#3f5f34", -1.45, 4.7, -0.35, 0.78);
  // CHEVAL'S TOMB — a miniature palace, built over 8 more years. Starts hidden.
  const tomb = grp(cemetery, 0.5, 0, 1.1);
  const tombBase = add(tomb, mesh(geo("tombBase", () => new THREE.BoxGeometry(3.3, 2.5, 2.6)), pebbleMat(2.6, 1.8), 0, 1.25, 0));
  tombBase.castShadow = true;
  box(tomb, 3.7, 0.34, 3.0, SC2, 0, 0, 0);
  box(tomb, 3.6, 0.36, 2.9, SC3, 0, 2.5, 0);
  arch(tomb, 1.15, 1.7, 0, 0.3, 1.34, SC3, "#241c2c", 0.3);
  carvedFace(tomb, -1.15, 1.85, 1.38, 0.55, 1101); carvedFace(tomb, 1.15, 1.85, 1.38, 0.55, 1102);
  column(tomb, 2.4, 0.19, -1.55, 0.3, 1.42); column(tomb, 2.4, 0.19, 1.55, 0.3, 1.42);
  sign(tomb, ["FERDINAND", "CHEVAL"], 2.15, 0.95, 0, 2.15, 1.46, "#e8dcc2", "#4a3220");
  const tombDome = ball(tomb, 1.05, "#4a8a80", -0.75, 3.35, -0.3, 0.95);
  void tombDome;
  cyl(tomb, 0.09, 0.13, 0.7, "#c8a13a", -0.75, 4.15, -0.3, 9);
  ball(tomb, 0.15, "#c8a13a", -0.75, 4.95, -0.3);
  const tombMinaret = grp(tomb, 1.25, 2.86, -0.55);
  cyl(tombMinaret, 0.24, 0.32, 2.2, SC3, 0, 0, 0, 12);
  cyl(tombMinaret, 0.46, 0.34, 0.24, SC2, 0, 2.2, 0, 12);
  cone(tombMinaret, 0.42, 1.15, "#3f7a72", 0, 2.44, 0, 12);
  ball(tombMinaret, 0.1, "#c8a13a", 0, 3.7, 0);
  palm(tomb, -1.95, 0, 1.15, 0.52, SC2, "#7a9a6a");
  swan(tomb, 2.0, 0.1, 1.3, 0.62, -1);
  for (let i = 0; i < 9; i++) ball(tomb, 0.09, ["#e0536a", "#ffffff", "#f2cd45"][i % 3], -1.2 + i * 0.3, 0.42, 1.72);
  handLantern(tomb, -1.85, 1.65, 1.55);
  tomb.visible = false; // coordinator reveals u≈0.86

  // ===== MONUMENT TODAY (palace front) — starts hidden, show u>=0.92 =====
  const monument = grp(root, SET_X.palace, 0, -0.55);
  const visitorsPatch = box(monument, 17.5, 0.06, 2.6, "#e2d4ae", 0, 0, 0.6); visitorsPatch.castShadow = false;
  for (let i = 0; i <= 10; i++) { // rope barrier: brass posts + sagging red rope
    const px = -8.25 + i * 1.65;
    cyl(monument, 0.16, 0.2, 0.12, "#8a6a2e", px, 0, 0, 12);
    cyl(monument, 0.04, 0.04, 0.95, "#c8a13a", px, 0.1, 0, 9);
    ball(monument, 0.09, "#c8a13a", px, 1.12, 0);
    if (i < 10) {
      tube(monument, [px, 1.02, 0], [px + 0.825, 0.78, 0], 0.045, "#a83a3a");
      tube(monument, [px + 0.825, 0.78, 0], [px + 1.65, 1.02, 0], 0.045, "#a83a3a");
    }
  }
  const plaque = grp(monument, -4.6, 0, 1.15, 0.18); // lectern plaque
  box(plaque, 0.14, 1.05, 0.14, IRON, -0.55, 0, 0); box(plaque, 0.14, 1.05, 0.14, IRON, 0.55, 0, 0);
  const plaqueBoard = sign(plaque, ["PALAIS IDÉAL", "MONUMENT HISTORIQUE"], 2.5, 1.15, 0, 1.32, 0.05, "#2e3a4a", "#f7e8c8");
  plaqueBoard.rotation.x = -0.42;
  sign(monument, ["PALAIS IDÉAL", "1879 — 1912"], 3.6, 1.5, 4.9, 1.85, 1.2, "#7a3b2e", "#f7e8c8");
  cyl(monument, 0.08, 0.1, 1.9, WOOD_D, 3.9, 0, 1.05, 8); cyl(monument, 0.08, 0.1, 1.9, WOOD_D, 5.9, 0, 1.05, 8);
  bench(monument, -1.6, 1.5, 0.06); bench(monument, 1.7, 1.55, -0.05); bench(monument, 7.6, 1.4, 0.2);
  const kiosk = grp(monument, -8.9, 0, 1.7, 0.35); // ticket kiosk
  box(kiosk, 1.9, 2.3, 1.6, "#e8dcc2", 0, 0, 0);
  shopWindow(kiosk, 0, 0.84, 1.3, "#7a3b2e");
  prism(kiosk, 2.5, 0.85, 2.2, roofMat("#7a3b2e"), 0, 2.3, 0);
  sign(kiosk, ["BILLETS"], 1.7, 0.6, 0, 2.02, 0.88, "#7a3b2e", "#f7e8c8");
  tricolore(monument, 8.7, 5.6, 0.9, 1.25);
  for (const [fx, fz] of [[-7.2, 1.9], [-2.9, 2.0], [3.1, 2.05], [6.4, 1.95]] as const) {
    cyl(monument, 0.34, 0.26, 0.5, "#a85a3d", fx, 0, fz, 12); // terracotta planters
    ball(monument, 0.42, "#4c7a3d", fx, 0.72, fz, 0.85);
    const r = rng(fx * 11);
    for (let i = 0; i < 8; i++) ball(monument, 0.08, ["#e0536a", "#f2cd45", "#ffffff"][i % 3], fx + (r() - 0.5) * 0.65, 0.85 + r() * 0.3, fz + 0.25);
  }
  monument.visible = false;

  // ===== lights + sky (template rig: lights.ts presets via world.ts) =====
  const sky = makeSkyDome();
  root.add(sky.mesh);
  const sun = new THREE.DirectionalLight("#fff1d8", 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.camera.left = -24; sun.shadow.camera.right = 24;
  sun.shadow.camera.top = 24; sun.shadow.camera.bottom = -24;
  sun.shadow.camera.far = 110; sun.shadow.bias = -0.0004;
  root.add(sun); root.add(sun.target);
  const hemi = new THREE.HemisphereLight("#cfe6f7", "#8a9a6a", 0.95);
  root.add(hemi);
  // contact shadows under the hero-scale props the camera passes closest
  for (const [cx, cz, cr] of [[-52, 0, 0.9], [-44.8, -4.7, 1.3], [8.35, -4.75, 1.2],
    [26, -3.2, 4.5], [42, -4.2, 3.2], [54.5, -6, 2.2]] as const)
    root.add(contactShadow(cx, cz, cr));
  const setLightPreset = (name: LightName) => applyLightPreset(name, sun, hemi, sky).fog;
  setLightPreset("day"); // default; scene.tsx switches per beat (presetForU in world.ts)

  // chunk-render perf: tiny dressing does not cast shadows (halves shadow-pass draw calls)
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m as THREE.InstancedMesh).isInstancedMesh && m.geometry) {
      m.geometry.computeBoundingSphere();
      const rad = (m.geometry.boundingSphere?.radius ?? 1) * Math.max(m.scale.x, m.scale.y, m.scale.z);
      if (rad < 0.34) m.castShadow = false;
    }
  });
  let meshCount = 0;
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshCount++; });

  return {
    root,
    dyn: {
      palaceStages, palace, inscription, dreamGhost, monument, tomb,
      lanterns: LANTERNS, clouds, sunDisc: sunDisc as THREE.Mesh, sun, hemi,
      waterTex: riverTex, river: river as THREE.Mesh,
      fountainJet: fountainJet as THREE.Mesh, fountainWater: fountainWater as THREE.Mesh,
      clockHour, clockMinute, weathervane: vaneArrow, flags: FLAGS, birds,
      heroStone, heroStoneRing: heroStoneRing as THREE.Mesh,
      crowns: CROWNS, sunflowerHeads: SUNFLOWERS,
      meshCount, instancedCount: instancedTotal,
      skyDome: sky.mesh, setLightPreset, signs: SIGNS.slice(),
    },
  };
}

/** every unique named element type built into the set (detail inventory; count = .length) */
export const ENVIRONMENT_INVENTORY: string[] = [
  // ground / sky / backdrop
  "grass ground", "cobble lane", "stone kerbs", "dirt verges", "cart-wheel ruts",
  "layered hills", "patchwork field patches", "distant hill hamlet", "windmill",
  "puffy clouds", "sun disc + halo", "flapping birds", "sky dome (world.ts 5-stop shader)",
  // village
  "HAUTERIVES sign", "1879 sign", "café building", "CAFÉ DE LA PLACE sign", "striped café awning",
  "café shop windows", "café tables", "café chairs", "coffee cups", "striped parasol",
  "chalk menu board", "wine barrels", "produce crates", "bakery building", "BOULANGERIE sign",
  "bakery awning", "bread loaves", "croissants", "wheat sheaves", "flour sacks",
  "9 unique village houses (colour/roof/shutters/dormers)", "dormer windows", "chimneys with pots",
  "ridge finials", "stone house bases", "flower boxes", "washing lines with shirts/sheets",
  "village well with crank + bucket", "market stalls", "hay cart", "chickens", "cat on wall",
  "post office", "LA POSTE sign", "yellow post box", "bicycle with basket + bell", "mail sacks",
  "32 KM DE TOURNÉE sign", "church nave", "church apse", "bell tower", "spire + cross",
  "corner pinnacles", "belfry + bell", "clock face with moving hands", "rose window",
  "stained lancet windows", "buttresses", "west door + steps", "ÉGLISE sign",
  "plane trees (pollarded)", "cypress trees", "umbrella pines", "lamp posts with glow halos",
  "finger signposts", "hedge rows", "rose bushes", "picket fences", "rail fences", "birdbath",
  // fields
  "sunflower rows (swaying heads)", "lavender rows", "wheat field", "haystacks", "scarecrow",
  "crow on scarecrow", "CHAMPS DE LAVANDE sign",
  // riverbank
  "river with scrolling water texture", "riverbed", "grass banks", "foam flecks", "lily pads",
  "reeds", "cattails", "willow trees", "canoe", "arched stone bridge", "bridge parapets",
  "river-god keystone face", "bridge lanterns", "LA RIVIÈRE sign", "stepping stones",
  "duck family with ripple rings", "14 unique strange sculpted stones", "hero stone + highlight ring",
  // Cheval's home + garden
  "Cheval cottage", "MAISON CHEVAL sign", "lean-to log store", "rain barrel", "dog kennel + dog",
  "vegetable beds", "cabbages", "lettuces", "carrot tops", "pumpkins", "tomato stakes",
  "bean teepees", "garden sunflowers", "apple tree", "pear tree", "tool rack (shovel/rake/fork/hoe)",
  "watering can", "wheelbarrows (loaded + empty)", "stone baskets", "stone sacks", "graded stone piles",
  "mortar tub + trowel", "builder's ladder", "JARDIN DE CHEVAL sign", "hand lanterns",
  "dream-ghost palace silhouette",
  // palace stage 0-1
  "gravel forecourt + stone path", "foundation platform", "footprint outline stones",
  "first pebble wall", "first niche + carved face", "builder's stakes", "string lines",
  "PREMIÈRE PIERRE sign", "pebble/shell/fossil facade skin (painted)", "arched gallery (7 arches)",
  "grand central entrance", "classical columns", "carved face medallions", "cornice pebble row",
  "side return walls with arches", "3D shell/fossil studs (instanced)", "climbing vines with grapes",
  "facade night lanterns",
  // palace stage 2
  "Vercingetorix giant (winged helmet, shield, sword)", "Caesar giant (laurel, scroll, sash)",
  "Archimedes giant (white beard, armillary sphere)", "giant name plaques", "grand staircase",
  "balustrade + handrails", "two guardian swans", "LES CYGNES sign",
  // palace stage 3
  "Hindu temple (tiered shikhara)", "mosque dome + crescent", "minaret with balcony",
  "Swiss chalet with balcony", "stone palm trees", "elephant with howdah", "stag with antlers",
  "pelican", "flamingo", "octopus", "rearing stone bear", "TEMPLES DU MONDE sign",
  // palace stage 4
  "upper arched gallery", "skyline pinnacles + finials", "corner turrets with onion domes",
  "winged cherubs with trumpets", "inscription wall 10,000 DAYS / 93,000 HOURS",
  "PALAIS IDÉAL sign", "1879—1912 sign", "grotto with stalactites + crystals", "LA GROTTE sign",
  "tiered fountain + animated jet", "forecourt swans", "palace rose bushes", "weathervane cockerel",
  // mairie / cemetery / monument
  "mairie building", "MAIRIE sign", "columned portico + pediment", "tricolore flags",
  "notice board with papers", "benches", "cemetery iron fence + spikes", "cemetery gates",
  "CIMETIÈRE arch sign", "14 varied tombstones (rounded/cross/obelisk/carved)",
  "grave flowers", "gnarled cemetery oak", "Cheval's tomb (miniature palace)",
  "FERDINAND CHEVAL sign", "tomb dome + minaret", "rope barrier with brass posts",
  "MONUMENT HISTORIQUE plaque", "ticket kiosk (BILLETS)", "terracotta planters",
  "visitors gravel patch",
  // foreground parallax
  "foreground picket/rail fences", "foreground flower drifts", "poppies", "grass tufts",
  "lane-side stone piles", "foreground baskets + sacks",
];

/** Physical-truth gate (framing.ts): every sign board must be readable + inside safe
 *  area from the given camera. QA/scene wiring: call per sign beat, e.g.
 *  assertSignsReadable("inscription", cam, dyn.signs) — fix geometry, never shrink text. */
export const assertSignsReadable = (shot: string, camera: THREE.Camera, signs: THREE.Object3D[]) => {
  const problems = checkReadable(camera, signs.map((obj, i) => ({ name: `sign${i}`, obj })));
  if (problems.length) assertScene(shot, { camera, read: signs.map((obj, i) => ({ name: `sign${i}`, obj })) });
};
