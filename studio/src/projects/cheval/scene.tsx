// "The Postman Who Built a Palace From One Stone" — Ferdinand Cheval, 1879-1912.
// Coordinator integration of the 6-agent build: characters.ts (16 unique cast),
// environment.ts (201-element Hauterives set, palace grows in 5 stages),
// story.ts (29 camera keys, always moving), captions/voice by Agent 5.
// Deterministic: every pose/value is a pure function of frame (chunk stitching).
import React, { useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame } from "remotion";
import { useThree } from "@react-three/fiber";
import { buildEnvironment, PALACE_REVEAL } from "./environment";
import { makeChar, poseChar } from "./characters";
import type { CharId, PropKind } from "./characters";
import { TOTAL, FPS, clamp01, smooth, lerp, track, chevalX, camAt, SKY } from "./story";
import type { Expr } from "./toon";
import { presetForU } from "./world";

type Actor = { m: THREE.Mesh; id: CharId; x: number; z: number; y?: number;
  from: number; to: number; expr: Expr; prop?: PropKind; side?: boolean; wave?: boolean; bob?: number };

const skyAt = (u: number) => {
  let i = 1;
  while (i < SKY.length - 1 && u > SKY[i][0]) i++;
  const [u0, c0] = SKY[i - 1], [u1, c1] = SKY[i];
  return new THREE.Color(c0).lerp(new THREE.Color(c1), smooth((u - u0) / Math.max(0.0001, u1 - u0)));
};

function buildCast(root: THREE.Group) {
  const cheval = makeChar(); root.add(cheval);
  const actors: Actor[] = [
    // village life, each figure unique (Agent 2 cast) — early beats
    { m: makeChar(), id: "baker", x: -46.2, z: -4.2, from: 0, to: 0.24, expr: "grin", prop: "bread", bob: 1 },
    { m: makeChar(), id: "villageWoman", x: -49.5, z: -3.4, from: 0, to: 0.24, expr: "shock", bob: 2 },
    { m: makeChar(), id: "boy", x: -43.6, z: -2.2, from: 0, to: 0.24, expr: "grin", wave: true, bob: 3 },
    { m: makeChar(), id: "teacher", x: -37.5, z: -4.0, from: 0.10, to: 0.40, expr: "neutral", prop: "book", bob: 4 },
    { m: makeChar(), id: "priest", x: -29.2, z: -4.4, from: 0.24, to: 0.46, expr: "neutral", bob: 5 },
    { m: makeChar(), id: "farmerOld", x: -20.5, z: -3.2, from: 0.30, to: 0.50, expr: "stern", bob: 6 },
    // family at cottage/garden
    { m: makeChar(), id: "claire", x: 6.2, z: -2.6, from: 0.27, to: 0.72, expr: "smile", prop: "basket", wave: true, bob: 7 },
    { m: makeChar(), id: "aliceChild", x: 10.4, z: -1.8, from: 0.37, to: 0.545, expr: "grin", prop: "flower", wave: true, bob: 8 },
    { m: makeChar(), id: "aliceTeen", x: 16.8, z: -2.4, from: 0.545, to: 0.625, expr: "smile", prop: "flower", bob: 9 },
    // neighbours at the garden fence — the "what is he building?" beat
    { m: makeChar(), id: "baker", x: 12.6, z: -3.6, from: 0.445, to: 0.64, expr: "shock", bob: 11 },
    { m: makeChar(), id: "villageWoman", x: 14.6, z: -3.9, from: 0.445, to: 0.64, expr: "stern", bob: 12 },
    { m: makeChar(), id: "farmerOld", x: 16.4, z: -3.6, from: 0.445, to: 0.64, expr: "nervous", bob: 13 },
    { m: makeChar(), id: "teacher", x: 18.2, z: -3.9, from: 0.445, to: 0.64, expr: "shock", prop: "book", bob: 14 },
    { m: makeChar(), id: "boy", x: 11.0, z: -3.2, from: 0.445, to: 0.64, expr: "grin", wave: true, bob: 15 },
    // refusal at the mairie
    { m: makeChar(), id: "mayor", x: 42.6, z: -4.6, y: 0.55, from: 0.76, to: 0.86, expr: "stern", prop: "scroll" },
    { m: makeChar(), id: "priest", x: 44.6, z: -4.8, y: 0.55, from: 0.76, to: 0.86, expr: "neutral", bob: 16 },
    // today: monument visitors, all modern, all different
    { m: makeChar(), id: "visitorCamera", x: 15.6, z: 1.6, from: 0.87, to: 1.01, expr: "grin", prop: "camera", bob: 17 },
    { m: makeChar(), id: "visitorPhone", x: 20.8, z: 2.2, from: 0.87, to: 1.01, expr: "grin", prop: "phone", bob: 18 },
    { m: makeChar(), id: "visitorGirl", x: 24.6, z: 1.4, from: 0.87, to: 1.01, expr: "smile", wave: true, bob: 19 },
  ];
  actors.forEach((a) => root.add(a.m));
  // pigeon running gag: hero stone -> garden -> palace top
  const pig = new THREE.Group();
  const grey = new THREE.MeshLambertMaterial({ color: "#8d99ae" });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), grey);
  body.scale.set(1.25, 0.95, 0.9); body.position.y = 0.18;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10),
    new THREE.MeshLambertMaterial({ color: "#5d7a8c" }));
  head.position.set(0.18, 0.32, 0);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 8),
    new THREE.MeshLambertMaterial({ color: "#e8a13a" }));
  beak.rotation.z = -Math.PI / 2; beak.position.set(0.3, 0.31, 0);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.14), grey);
  tail.position.set(-0.22, 0.24, 0); tail.rotation.z = 0.5;
  pig.add(body, head, beak, tail); root.add(pig);
  return { cheval, actors, pig };
}

const exprAt = (u: number): Expr =>
  u < 0.035 ? "neutral" : u < 0.14 ? "shock" : u < 0.29 ? "grin" : u < 0.52 ? "smile"
    : u < 0.625 ? "stern" : u < 0.685 ? "neutral" : u < 0.80 ? "grin"
    : u < 0.87 ? "shock" : u < 0.92 ? "neutral" : "relief";
const propAt = (u: number): PropKind =>
  u < 0.14 ? "letters" : u < 0.29 ? "stone" : u < 0.37 ? "trowel" : u < 0.46 ? "basket"
    : u < 0.52 ? "trowel" : u < 0.60 ? "lantern" : u < 0.63 ? "magazine"
    : u < 0.76 ? "trowel" : "none";

// --- ROUND 2 scene-level beat props (agent 3/6) ---
// Env dreamGhost sat at (-45.5,6.4,-17) pale-blue: invisible in shot2. Pocket
// insert did not exist. River/bridge sit at z=-11.2: out of the riverbank
// frame. These solid, ink-outlined props live in scene space at hero scale.
type FadeMat = { m: THREE.Material & { opacity: number }; base: number };
const fadeMats = (g: THREE.Group): FadeMat[] => {
  const out: FadeMat[] = []; const seen = new Set<THREE.Material>();
  g.traverse((o) => { const m = (o as THREE.Mesh).material as FadeMat["m"] | undefined;
    if (m && "opacity" in m && !seen.has(m)) { seen.add(m); m.transparent = true; out.push({ m, base: m.opacity }); } });
  return out;
};
const setFade = (list: FadeMat[], k: number) => list.forEach(({ m, base }) => { m.opacity = base * k; });
// solid shape + plum ink silhouette shell (template ink look, not a flat card)
function solid(parent: THREE.Group, geo: THREE.BufferGeometry, color: string,
  x: number, y: number, z: number, opacity = 1, ink = true) {
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({
    color, transparent: opacity < 1, opacity, emissive: new THREE.Color(color), emissiveIntensity: 0.18 }));
  m.position.set(x, y, z); parent.add(m);
  if (ink) { const shell = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      color: "#241726", side: THREE.BackSide, transparent: true, opacity: Math.min(1, opacity + 0.15) }));
    shell.scale.setScalar(1.045); m.add(shell); }
  return m;
}
const seeded = (i: number) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function buildGhostPalace(root: THREE.Group) {
  const g = new THREE.Group(); root.add(g);
  // ROUND 4: WIDE, SHORT skyline (local 9.0 wide x 6.6 tall, depth <=0.8).
  // The round-3 palace (7.6x8.6 at px+7.6, z=-12.2, base y1.35) sat INSIDE/
  // BEHIND the bakery + house-42 roof prisms (ridges y7.41/8.87, roof backs
  // z~-12.3): projection f124 put its dome top at screen y19.3% while the
  // bakery ridge line crosses y~14% there, so dome/tier/windows/hall were
  // depth-occluded and only the pale glow halo + orb peeked over the roofs.
  // This skyline is placed (below) at px+4.0, z=-7.0, base y~4.5, scale
  // 0.62: behind the BOULANGERIE sign plane (z=-6.58, every ghost front
  // face z<=-6.63, so the sign can never be covered) but IN FRONT of the
  // bakery roof slope at skyline heights (slope surface z=-7.0 at y5.62;
  // windows sit at world y~6.3, dome top y~7.7, orb y~8.6). Saturated
  // violet/pink + near-opaque so it reads against peach sky and red roofs,
  // not as a pink cloud. Local +y: hall 0-1.9, tier 1.85-3.25, skyline
  // windows y2.95, dome top 5.17, tower orbs 5.81, central orb top 6.60.
  const V = "#8b3dff", P = "#ff7ac8", L = "#f3e2ff", D = "#5b21b6";
  solid(g, new THREE.BoxGeometry(9.0, 1.9, 0.7), V, 0, 0.95, 0, 0.92);           // main hall
  solid(g, new THREE.BoxGeometry(7.0, 1.4, 0.7), P, 0, 2.55, 0, 0.94);           // upper tier
  solid(g, new THREE.BoxGeometry(7.4, 0.28, 0.8), D, 0, 3.35, 0, 0.95);          // tier roof slab
  for (const dx of [-3.6, -1.8, 0, 1.8, 3.6])                                    // colonnade
    solid(g, new THREE.CylinderGeometry(0.24, 0.30, 2.1, 10), L, dx, 1.05, 0.3, 0.95);
  for (const dx of [-3.9, 3.9]) {                                                // spire towers
    solid(g, new THREE.CylinderGeometry(0.58, 0.66, 3.6, 12), V, dx, 1.8, -0.15, 0.95);
    solid(g, new THREE.ConeGeometry(0.92, 1.7, 12), D, dx, 4.45, -0.15, 0.97);
    solid(g, new THREE.SphereGeometry(0.26, 10, 8), "#ffe9a8", dx, 5.55, 0, 1, false);
    const flag = solid(g, new THREE.BoxGeometry(0.8, 0.32, 0.05), "#ff2e7e",
      dx + (dx < 0 ? -0.45 : 0.45), 5.2, 0, 0.98, false);                        // dream banner
    flag.rotation.z = dx < 0 ? 0.18 : -0.18;
  }
  const dome = solid(g, new THREE.SphereGeometry(1.55, 18, 12), P, 0, 3.85, 0, 0.96);
  dome.scale.y = 0.85;
  solid(g, new THREE.ConeGeometry(0.42, 1.5, 10), D, 0, 5.35, 0, 0.97);         // central spire
  solid(g, new THREE.SphereGeometry(0.30, 10, 8), "#ffe9a8", 0, 6.3, 0, 1, false);
  for (let i = 0; i < 5; i++)                                                    // arched skyline windows
    solid(g, new THREE.BoxGeometry(0.46, 0.9, 0.1), "#fff3b8", -2.2 + i * 1.1, 2.95, 0.42, 1, false);
  for (const dx of [-1.9, 1.9]) {                                                // giant guardians
    solid(g, new THREE.CylinderGeometry(0.30, 0.46, 1.9, 10), D, dx, 0.95, 0.1, 0.9);
    solid(g, new THREE.SphereGeometry(0.38, 12, 10), P, dx, 2.15, 0.1, 0.92);
    solid(g, new THREE.ConeGeometry(0.27, 0.8, 8), L, dx, 2.75, 0.1, 0.92);
    for (const s of [-1, 1]) { const arm = solid(g, new THREE.CylinderGeometry(0.11, 0.14, 1.2, 8),
      D, dx + s * 0.48, 1.35, 0.1, 0.9); arm.rotation.z = s * 0.7; }
  }
  for (let i = 0; i < 7; i++)                                                    // lit dream windows
    solid(g, new THREE.BoxGeometry(0.36, 0.58, 0.1), "#ffe9a8", -2.7 + i * 0.9, 1.15, 0.42, 1, false);
  const glow = solid(g, new THREE.SphereGeometry(3.1, 20, 14), "#e879f9", 0, 4.1, -0.55, 0.16, false);
  glow.scale.set(1.35, 0.72, 0.3);                                               // halo behind the skyline only
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 26; i++) { const sp = solid(g, new THREE.OctahedronGeometry(0.10 + seeded(i) * 0.10),
    i % 2 ? "#ffe9a8" : "#f2c8ff", -4.8 + seeded(i + 40) * 9.6, 2.4 + seeded(i + 80) * 3.9,
    0.1 + seeded(i + 120) * 0.45, 1, false); sparks.push(sp); }                  // sparks in the visible skyline band
  // dream apparition: never frustum-culled, drawn after haze/glows, but
  // depthTest stays ON so sign/roofs/trees still occlude it correctly.
  g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return;
    m.frustumCulled = false; m.renderOrder = 3;
    const mat = m.material as THREE.MeshLambertMaterial;
    if (mat && "emissiveIntensity" in mat) mat.emissiveIntensity = 0.38; });
  g.visible = false;
  return { g, sparks, mats: fadeMats(g) };
}

function buildPocketInsert(root: THREE.Group) {
  const g = new THREE.Group(); root.add(g);
  // ROUND 3: insert group is scaled 0.60 and centred on the camera look
  // target (see placement below) so hand+stone+pocket are in frame from the
  // first insert frame — no dark-blue blank slab. Panel is detail-dense
  // (neckerchief, envelope, watch chain, stitching) so no area reads blank.
  const panel = solid(g, new THREE.BoxGeometry(1.55, 1.5, 0.34), "#2c4a8f", 0, 0, 0);
  panel.rotation.x = -0.12;
  solid(g, new THREE.BoxGeometry(0.55, 1.5, 0.05), "#223a70", -0.50, 0, 0.18, 1, false); // shaded coat half
  solid(g, new THREE.BoxGeometry(0.16, 1.5, 0.06), "#16264c", -0.55, 0, 0.21, 1, false); // placket
  for (let i = 0; i < 3; i++) solid(g, new THREE.CylinderGeometry(0.085, 0.085, 0.05, 12),
    "#f0bc4e", -0.55, 0.48 - i * 0.42, 0.25, 1, false).rotation.x = Math.PI / 2;        // brass buttons
  const scarf = solid(g, new THREE.ConeGeometry(0.34, 0.62, 4), "#d83a2e", -0.42, 0.62, 0.24, 1, false);
  scarf.rotation.z = Math.PI; scarf.rotation.y = Math.PI / 4; scarf.scale.z = 0.35;      // red neckerchief tip
  const env1 = solid(g, new THREE.BoxGeometry(0.52, 0.36, 0.04), "#f7efda", 0.48, 0.52, 0.22, 1, false);
  env1.rotation.z = -0.22;                                                               // letter in breast pocket
  solid(g, new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10), "#d83a2e", 0.60, 0.60, 0.25, 1, false)
    .rotation.x = Math.PI / 2;                                                           // stamp dot
  for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * Math.PI;                       // watch chain arc
    solid(g, new THREE.SphereGeometry(0.035, 8, 6), "#f0bc4e",
      -0.18 + Math.sin(a) * 0.34, 0.30 - Math.cos(a) * 0.16, 0.26, 1, false); }
  const strap = solid(g, new THREE.BoxGeometry(0.24, 1.9, 0.07), "#8a5527", 0.28, 0.05, 0.2, 1, false);
  strap.rotation.z = 0.55;                                                              // mailbag strap
  solid(g, new THREE.BoxGeometry(0.92, 0.78, 0.16), "#3a5da8", 0.08, -0.28, 0.22);      // pocket body
  const flap = solid(g, new THREE.BoxGeometry(0.98, 0.30, 0.10), "#243d73", 0.08, 0.16, 0.30);
  flap.rotation.x = -0.35;                                                               // pocket flap, open
  solid(g, new THREE.BoxGeometry(0.84, 0.12, 0.05), "#0a1428", 0.08, 0.02, 0.31, 1, false); // pocket mouth
  for (let i = 0; i < 6; i++) solid(g, new THREE.BoxGeometry(0.09, 0.03, 0.02), "#f2d492",
    -0.28 + i * 0.145, -0.60, 0.31, 1, false);                                           // stitching, bottom
  for (let i = 0; i < 4; i++) for (const sx of [-0.32, 0.48])                            // stitching, sides
    solid(g, new THREE.BoxGeometry(0.03, 0.09, 0.02), "#f2d492", sx, -0.08 - i * 0.15, 0.31, 1, false);
  solid(g, new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12), "#e8b34a", 0.08, -0.28, 0.32, 1, false)
    .rotation.x = Math.PI / 2;
  // hand gripping the stone (animated as one unit into the pocket)
  const hand = new THREE.Group(); g.add(hand);
  solid(hand, new THREE.SphereGeometry(0.21, 14, 10), "#f2c49b", 0.16, 0.10, 0.02).scale.set(1.15, 0.8, 0.9);
  for (let i = 0; i < 4; i++) { const fg = solid(hand, new THREE.CylinderGeometry(0.045, 0.05, 0.30, 8),
    "#f2c49b", -0.10 + i * 0.085, -0.06, 0.10); fg.rotation.z = 0.5 - i * 0.18; fg.rotation.x = 0.5; }
  const thumb = solid(hand, new THREE.CylinderGeometry(0.05, 0.055, 0.26, 8), "#eab086", 0.30, -0.08, 0.10);
  thumb.rotation.z = -0.8;
  const cuff = solid(hand, new THREE.CylinderGeometry(0.17, 0.19, 0.30, 12), "#27407c", 0.42, 0.30, -0.05);
  cuff.rotation.z = -0.9;                                                                // coat cuff / sleeve
  const stone = solid(hand, new THREE.DodecahedronGeometry(0.23, 0), "#cfe3d2", -0.02, -0.10, 0.12);
  stone.scale.set(1, 1.2, 0.85);
  const spiral = solid(hand, new THREE.TorusGeometry(0.105, 0.04, 8, 20), "#5f8a70", -0.02, -0.08, 0.30, 1, false);
  const glow = solid(hand, new THREE.SphereGeometry(0.27, 16, 12), "#ffd98a", -0.02, -0.08, 0.0, 0.12, false); // R4: was r0.48/op0.34 = 59-74%W beige orb hiding hand+stone+pocket
  (glow.material as THREE.MeshLambertMaterial).depthWrite = false;
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) sparks.push(solid(hand, new THREE.OctahedronGeometry(0.035 + seeded(i + 7) * 0.04),
    "#ffe9a8", -0.02 + Math.cos(i * 2.4) * 0.34, -0.08 + Math.sin(i * 2.4) * 0.30, 0.22, 0.95, false));
  g.visible = false;
  return { g, hand, stone, spiral, glow, sparks, mats: fadeMats(g) };
}

function buildRiverbank(root: THREE.Group) {
  const g = new THREE.Group(); g.position.set(-9.5, 0, 0); root.add(g);
  // near river band behind hero (env river at z=-11.2 never enters frame)
  const water = solid(g, new THREE.BoxGeometry(17, 0.14, 2.7), "#3f9ec4", 0, 0.28, -3.15, 0.94, false); // raised + nearer: reads as a band, not a grazing strip
  solid(g, new THREE.BoxGeometry(17, 0.58, 0.7), "#c9b183", 0, 0.16, -1.78, 1, false);   // vertical-ish sandy bank face
  solid(g, new THREE.BoxGeometry(17, 0.42, 0.8), "#8fae6a", 0, 0.10, -5.55, 1, false);   // far grass bank
  const lines: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) lines.push(solid(g, new THREE.BoxGeometry(0.7 + seeded(i) * 0.9, 0.045, 0.09),
    i % 3 ? "#bfeaf7" : "#ffffff", -7.6 + seeded(i + 30) * 15.2, 0.38, -4.25 + seeded(i + 60) * 2.0, 0.9, false));
  // sculpted strange stones flanking hero, each unique (spiral / face / stack)
  const stones: THREE.Group[] = [];
  const stoneAt = (x: number, z: number, s: number, kind: number, col: string) => {
    const st = new THREE.Group(); st.position.set(x, 0, z); g.add(st); stones.push(st);
    const b = solid(st, new THREE.DodecahedronGeometry(0.55 * s, 0), col, 0, 0.5 * s, 0);
    b.scale.set(1, 1.25, 0.85); b.rotation.y = seeded(kind + 3) * 1.2;
    if (kind % 3 === 0) solid(st, new THREE.TorusGeometry(0.24 * s, 0.07 * s, 8, 22), "#7d9b8a", 0, 0.55 * s, 0.42 * s, 1, false);
    if (kind % 3 === 1) { for (const e of [-0.16, 0.16]) solid(st, new THREE.SphereGeometry(0.07 * s, 8, 8),
        "#241726", e * s, 0.68 * s, 0.45 * s, 1, false);
      solid(st, new THREE.TorusGeometry(0.15 * s, 0.04 * s, 6, 16, Math.PI), "#5d6b60", 0, 0.42 * s, 0.46 * s, 1, false)
        .rotation.z = Math.PI; }
    if (kind % 3 === 2) solid(st, new THREE.DodecahedronGeometry(0.34 * s, 0), "#c4a189", 0.12 * s, 1.25 * s, 0);
    solid(st, new THREE.DodecahedronGeometry(0.22 * s, 0), "#9db3a8", 0.55 * s, 0.18 * s, 0.3 * s);
  };
  stoneAt(-3.4, -1.55, 1.25, 0, "#a8b8a4"); stoneAt(-2.1, -2.15, 0.95, 1, "#b9a88f");
  stoneAt(1.9, -1.7, 1.15, 2, "#9db3a8"); stoneAt(3.3, -2.3, 0.9, 3, "#b9c8bd");
  stoneAt(-5.2, -2.4, 1.0, 4, "#a89bb0"); stoneAt(5.4, -1.9, 1.05, 5, "#a8b8a4");
  stoneAt(-4.8, 2.5, 0.45, 6, "#b9a88f"); stoneAt(5.4, 2.7, 0.45, 7, "#9db3a8");        // fg depth at frame EDGES only (was centre-bottom, hit captions)
  // arched bridge silhouette, back-right of hero
  const bridge = new THREE.Group(); bridge.position.set(4.6, 0, -5.2); bridge.rotation.y = -0.35; g.add(bridge);
  for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * Math.PI * 0.85;
    const seg = solid(bridge, new THREE.BoxGeometry(0.95, 0.34, 1.1), i % 2 ? "#c9b183" : "#b39b6e",
      Math.sin(a) * 3.1, 0.55 + Math.cos(a) * 1.55, 0); seg.rotation.z = -a * 0.8;
    solid(bridge, new THREE.SphereGeometry(0.14, 8, 8), "#e8dcc2", Math.sin(a) * 3.1, 1.05 + Math.cos(a) * 1.55, 0.5, 1, false); }
  for (const sx of [-2.9, 2.9]) solid(bridge, new THREE.BoxGeometry(0.7, 1.6, 1.2), "#a68d5f", sx, 0.4, 0);
  // reeds along the bank, swaying (idle motion)
  const reeds: THREE.Mesh[] = [];
  for (let i = 0; i < 26; i++) { const x = -7.8 + seeded(i + 90) * 15.6;
    if (Math.abs(x + 1.5) < 1.1) continue;                                             // keep hero sightline clear
    const r = solid(g, new THREE.ConeGeometry(0.09, 1.0 + seeded(i + 5) * 0.8, 6),
      i % 4 ? "#4c8a4a" : "#7ab648", x, 0.65, -2.15 - seeded(i + 15) * 0.5);
    solid(g, new THREE.CylinderGeometry(0.055, 0.07, 0.34, 6), "#7a4a26", x, 1.25 + seeded(i + 5) * 0.8,
      -2.15 - seeded(i + 15) * 0.5, 1, false);                                          // cattail head
    reeds.push(r); }
  g.visible = false;
  return { g, water, lines, reeds, mats: fadeMats(g) };
}

export const ChevalWorld: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const built = useMemo(() => {
    const env = buildEnvironment();
    const cast = buildCast(env.root);
    const cloudBase = env.dyn.clouds.map((c) => c.position.x);
    const birdBase = env.dyn.birds.map((b) => b.group.position.clone());
    const ghost = buildGhostPalace(env.root);
    const pocket = buildPocketInsert(env.root);
    const riverbank = buildRiverbank(env.root);
    return { ...env, ...cast, cloudBase, birdBase, ghost, pocket, riverbank };
  }, []);
  const u = clamp01(f / TOTAL);
  const t = f / FPS;
  const d = built.dyn;
  const px = chevalX(u);
  const speed = Math.abs(chevalX(Math.min(1, u + 0.004)) - px);
  const walking = speed > 0.06;
  const phase = px * 0.42;

  // --- Cheval himself: young -> mid -> old, same man aging ---
  const id: CharId = u < 0.37 ? "chevalYoung" : u < 0.79 ? "chevalMid" : "chevalOld";
  poseChar(built.cheval, {
    id, expr: exprAt(u), mode: walking ? "march" : "stand",
    side: walking || u < 0.21, phase, prop: propAt(u), frame: f,
  });
  built.cheval.position.set(px, walking ? Math.abs(Math.sin(phase * Math.PI * 2)) * 0.05 : 0, 0);
  built.cheval.rotation.y = walking && chevalX(Math.min(1, u + 0.01)) < px ? Math.PI : 0;

  // --- supporting cast: bob/sway, never frozen ---
  for (const a of built.actors) {
    const on = u >= a.from && u <= a.to;
    a.m.visible = on;
    if (!on) continue;
    poseChar(a.m, { id: a.id, expr: a.expr, mode: "stand", side: a.side, prop: a.prop,
      wave: a.wave ? Math.sin(t * 5 + (a.bob ?? 0)) : undefined, frame: f });
    a.m.position.set(a.x, (a.y ?? 0) + Math.abs(Math.sin(t * 2.4 + (a.bob ?? 0) * 1.7)) * 0.045, a.z);
    a.m.rotation.z = Math.sin(t * 1.6 + a.x) * 0.015;
  }
  // pigeon: stone -> garden fence -> palace, payoff flutter at the end
  const pigX = track([[0, -51.2], [0.29, 9.5], [0.54, 19.5], [0.92, 26], [1, 26]], u);
  const pigY = u > 0.95 ? 8.6 + Math.sin(t * 3) * 0.3 : Math.abs(Math.sin(t * 5.4)) * 0.1;
  built.pig.position.set(pigX, pigY, u > 0.95 ? -6 : 1.8);
  built.pig.rotation.y = -0.6 + Math.sin(t * 1.3) * 0.3;

  // --- palace growth stages + reveals (voice-aligned fractions) ---
  d.palaceStages.forEach((g, i) => {
    const r = PALACE_REVEAL[i];
    const k = clamp01((u - r.from) / Math.max(0.0001, r.full - r.from));
    g.visible = u >= r.from;
    g.scale.y = 0.15 + 0.85 * smooth(k);
  });
  d.inscription.visible = u >= 0.685;
  d.monument.visible = u >= 0.87;
  const tombK = clamp01((u - 0.826) / 0.05);
  d.tomb.visible = u >= 0.826;
  d.tomb.scale.y = 0.2 + 0.8 * smooth(tombK);
  // dream ghost palace (ROUND 4): projection-proved placement (9:16,
  // camAt/chevalX exact, screen % x/y, y down). Old px+7.6/z-12.2/base1.35
  // put dome top f124 at (61,19) BEHIND the bakery ridge line (y~14 at
  // that x) -> occluded; only glow/orb showed. New: px+4.0, z=-7.0 (behind
  // sign plane -6.58, in front of bakery roof slope above y5.62), scale
  // 0.62, base rises 3.4->4.5 into the crane-up then eases to 4.25 as the
  // camera pushes in. Fade in u0.046-0.062 (f100 K=0.69, was 0.01), out
  // u0.112-0.128. Screen proof (orb / domeTop / skylineWin / spanX /
  // hallBot; sign top y for reference):
  //   f100: orb y-4 (rising, cropped) dome y2 win y13 span 16-89 hallBot
  //         y30, signTop y23 -> skyline already towering over the roofs
  //   f124: orb (53,1) dome y7 win y17 span 17-84 hallBot y31, signTop
  //         y29 -> full palace 30% of frame height, 67% of frame width,
  //         sign in front (z) and below the skyline, never covered
  //   f150: dome y3 win y13 span 16-85 hallBot y28, signTop y25
  //   f187: win y2 tier y1 hallBot y19 span 12-88, signTop y14 -> dome/
  //         spires have exited the top with the push-in tilt (ridge line
  //         itself is at y~-5), but tier+windows+hall still fill the band
  //         above/behind the sign; palace present on the "palace," caption.
  d.dreamGhost.visible = false;
  const ghostK = smooth((u - 0.046) / 0.016) * (1 - smooth((u - 0.112) / 0.016));
  const gh = built.ghost;
  gh.g.visible = ghostK > 0.01;
  if (gh.g.visible) {
    setFade(gh.mats, ghostK);
    const rise = smooth((u - 0.046) / 0.024);                    // materialises upward into the crane
    const push = smooth((u - 0.070) / 0.035);                    // eases down/shrinks vs push-in tilt
    const s = 0.62 * (0.94 + 0.06 * ghostK) * (1 - 0.08 * push) + Math.sin(t * 1.6) * 0.006;
    gh.g.scale.setScalar(s);
    gh.g.position.set(px + 4.0, 4.5 - 1.1 * (1 - rise) - 0.25 * push + Math.sin(t * 0.9) * 0.07, -7.0);
    gh.g.rotation.y = -0.04 + Math.sin(t * 0.5) * 0.02;
    gh.sparks.forEach((sp, i) => { sp.rotation.y = t * (1.5 + seeded(i));
      const p = 0.7 + 0.5 * Math.sin(t * 4 + i * 1.7); sp.scale.setScalar(p); });
  }
  // pocket insert (ROUND 3): was scale1 at (px+0.08,1.02,0.42) with hand
  // starting at local y0.78 — camera (story u0.14: dx-0.55,dy1.45,dz1.65,
  // look ly0.60) sat inside the 1.55x1.5 panel, hand/stone off-frame top,
  // f249-265 a blank dark-blue slab. Now scale 0.60, centred on the look
  // target at (px-0.04,0.70,0.28), hand starts local y0.52: projection
  // f249 stone screen (0.63,0.42), pocket mouth (0.56,0.62); f265 stone at
  // mouth (0.55,0.62); f285 hand withdrawn (0.46,0.54). Hand/stone/pocket
  // visible every insert frame, zero blank frames, no camera change needed.
  // Fade in late/fast (u0.130-0.136) and out early/fast (u0.162-0.170) so
  // the panel never floats as a translucent rectangle at medium distance
  // (the f305 ghost-overlay slab); characters.ts coatPocket covers the beat
  // on the card before/after.
  const pk = built.pocket;
  const pkK = smooth((u - 0.130) / 0.006) * (1 - smooth((u - 0.162) / 0.008));
  pk.g.visible = pkK > 0.01;
  if (pk.g.visible) {
    setFade(pk.mats, pkK);
    pk.g.scale.setScalar(0.60);
    pk.g.position.set(px - 0.04, 0.70 + Math.sin(t * 2.2) * 0.012, 0.28);
    pk.g.rotation.y = -0.14; pk.g.rotation.x = 0.08;
    const drop = smooth((u - 0.131) / 0.014);                      // descent done by u0.145, at camera arrival
    const lift = smooth((u - 0.156) / 0.008);                      // hand leaves, stone stays peeking
    pk.hand.position.set(0.10 - drop * 0.04, 0.52 - drop * 0.50 + lift * 0.40, 0.34 - drop * 0.10);
    pk.hand.rotation.z = -0.25 + drop * 0.35 - lift * 0.2;
    // stone NEVER vanishes: after deposit it stays peeking out of the pocket
    // mouth through the pull-back (QA: "struck" had no subject). As the hand
    // lifts away, the stone/spiral/glow counter-slide down to the mouth.
    pk.stone.visible = true; pk.spiral.visible = true; pk.glow.visible = true;
    pk.stone.position.y = -0.10 - lift * 0.38;
    pk.spiral.position.y = -0.08 - lift * 0.38;
    pk.glow.position.y = -0.08 - lift * 0.38;
    pk.stone.rotation.y = t * 1.2; pk.stone.rotation.x = Math.sin(t * 2) * 0.2;
    pk.glow.scale.setScalar(1 + 0.08 * Math.sin(t * 6)); // R4 pulse was 0.25
    pk.sparks.forEach((sp, i) => { sp.visible = lift < 0.6;
      sp.rotation.y = t * 3 + i; sp.scale.setScalar(0.7 + 0.6 * Math.abs(Math.sin(t * 5 + i * 2.1))); });
  }
  // riverbank (ROUND 2) u ~0.185-0.27: near river band, sculpted stones,
  // bridge and reeds around hero (fixed world x=-9.5, hero passes through).
  const rb = built.riverbank;
  const rbK = smooth((u - 0.188) / 0.014) * (1 - smooth((u - 0.258) / 0.016));
  rb.g.visible = rbK > 0.01;
  if (rb.g.visible) {
    setFade(rb.mats, rbK);
    rb.lines.forEach((ln, i) => { ln.position.x = -7.6 + ((seeded(i + 30) * 15.2 + t * (0.35 + seeded(i) * 0.4)) % 15.2);
      ln.scale.x = 1 + 0.3 * Math.sin(t * 3 + i * 1.9); });
    rb.reeds.forEach((r, i) => { r.rotation.z = Math.sin(t * 1.8 + i * 1.3) * 0.09; });
    rb.water.position.y = 0.28 + Math.sin(t * 2.4) * 0.015;
  }
  // hero stone ring pulse: hook + callback
  const ringK = (u < 0.06 ? 1 - u / 0.06 : 0) + (u > 0.95 ? (u - 0.95) / 0.05 : 0);
  const ringMat = (d.heroStoneRing as THREE.Mesh).material as THREE.MeshBasicMaterial;
  ringMat.transparent = true;
  ringMat.opacity = clamp01(ringK) * (0.45 + 0.35 * Math.sin(t * 6));

  // --- living environment, all pure functions of t ---
  const night = smooth((u - 0.505) / 0.03) * (1 - smooth((u - 0.60) / 0.03));
  for (const l of d.lanterns) {
    l.glowMat.opacity = night * (0.30 + 0.08 * Math.sin(t * 7 + l.x));
    l.bulbMat.emissiveIntensity = 0.12 + night * 1.3;
    const s = 1 + night * 0.25 * Math.sin(t * 5 + l.z);
    l.glow.scale.set(s, s, s);
  }
  d.clouds.forEach((c, i) => { c.position.x = built.cloudBase[i] + Math.sin(t * 0.07 + i * 1.7) * 1.6; });
  if (d.waterTex) d.waterTex.offset.x = (t * 0.03) % 1;
  if (d.fountainJet) { d.fountainJet.scale.y = 0.85 + 0.3 * Math.sin(t * 4.2); d.fountainJet.visible = u >= 0.63; }
  if (d.clockMinute) d.clockMinute.rotation.z = -t * 0.5;
  if (d.clockHour) d.clockHour.rotation.z = -2.1 - t * 0.04;
  if (d.weathervane) d.weathervane.rotation.y = Math.sin(t * 0.7) * 0.8;
  d.flags.forEach((fl, i) => { fl.rotation.y = Math.sin(t * 3.1 + i * 2) * 0.28; });
  d.birds.forEach((b, i) => {
    const base = built.birdBase[i];
    b.group.position.set(base.x + Math.sin(t * 0.22 + b.phase) * 6,
      base.y + Math.sin(t * 0.9 + b.phase) * 0.7, base.z);
    b.wingL.rotation.z = Math.sin(t * 9 + b.phase) * 0.55;
    b.wingR.rotation.z = -Math.sin(t * 9 + b.phase) * 0.55;
  });
  d.sunflowerHeads.forEach((h, i) => { h.rotation.z = Math.sin(t * 1.3 + i) * 0.06; });
  // seasons tint on tree crowns during the mail-route years
  const season = 0.5 + 0.5 * Math.sin(u * Math.PI * 10);
  const crownCol = new THREE.Color("#5c8a4b").lerp(new THREE.Color("#c98a3a"),
    u > 0.37 && u < 0.52 ? season * 0.7 : 0);
  d.crowns.forEach((c) => {
    const m = c.material as THREE.MeshLambertMaterial;
    if (m && m.color) m.color.copy(crownCol);
  });

  // --- per-place lighting preset (template rig): preset owns sky dome, fog,
  // two-tone/char uniforms, sun+hemi colour/intensity. Scene only animates
  // sun position/disc. Grade crossfades in Cheval.tsx around the same beats.
  scene.fog = d.setLightPreset(presetForU(u));
  scene.background = null; // sky dome mesh is the background
  const golden = smooth((u - 0.93) / 0.07);
  d.sun.position.set(px + lerp(14, -22, golden), lerp(24, 7, golden), 16);
  d.sun.target.position.set(px, 0, -2);
  d.sunDisc.position.set(px + lerp(46, 28, golden), lerp(17, 6.5, golden), -58);

  // --- camera: HERO-SIZE offset tracking (fix 2026-12-11) ---
  // The old surveyed ANCH path sat 6-19 units away looking at scenery, so
  // Cheval was tiny and foreground blocked the centre. Camera now rides
  // story.ts CAMS offsets relative to chevalX(u): distance to Cheval is
  // 3.5-5.8 in close/medium beats (body 45-85% of frame height), 6.1-7.4
  // in med-wide context beats (~33-43%), and only the dream reveal (0.070)
  // and final sunset (1.000) open to true wides (~27-30%, still findable).
  // Lens stays on the open lane (z = dz, 2.4-5.6; wides 7.0/7.5) with a side
  // dx for 3/4 depth, look target ON Cheval (lz<0 only to include palace /
  // mayor / inscription behind him), face in the upper ~65% clear of the
  // caption band. A tiny deterministic drift (pure function of t) keeps the
  // lens breathing between keys so it never sits still; amplitude 6cm is
  // far too small to break the hero-size framing. fov/roll used as authored
  // (no fov floor widening the close shots).
  const cam = camera as THREE.PerspectiveCamera;
  const k = camAt(u);
  cam.position.set(
    px + k.dx + Math.sin(t * 0.9) * 0.06,
    k.dy + Math.sin(t * 1.3 + 1.7) * 0.04,
    k.dz,
  );
  cam.fov = k.fov; cam.updateProjectionMatrix();
  cam.lookAt(px + k.lx, k.ly, k.lz);
  cam.rotation.z += k.roll;

  return <primitive object={built.root} dispose={null} />;
};
