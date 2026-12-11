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
  const V = "#b678e8", P = "#f2a7d8", L = "#e6c8ff", D = "#7d4fc9";
  solid(g, new THREE.BoxGeometry(7.6, 2.6, 2.2), V, 0, 1.3, 0, 0.62);            // main hall
  solid(g, new THREE.BoxGeometry(6.0, 1.7, 2.0), P, 0, 3.4, -0.1, 0.62);         // upper tier
  for (const dx of [-3.4, -1.7, 0, 1.7, 3.4])                                    // colonnade
    solid(g, new THREE.CylinderGeometry(0.30, 0.38, 2.9, 10), L, dx, 1.45, 1.25, 0.7);
  for (const dx of [-3.1, 3.1]) {                                                // spire towers
    solid(g, new THREE.CylinderGeometry(0.62, 0.85, 4.6, 12), V, dx, 2.3, 0, 0.66);
    solid(g, new THREE.ConeGeometry(0.95, 2.1, 12), D, dx, 5.6, 0, 0.72);
    solid(g, new THREE.SphereGeometry(0.22, 10, 8), "#ffe9a8", dx, 6.85, 0, 0.95, false);
  }
  const dome = solid(g, new THREE.SphereGeometry(1.55, 18, 12), P, 0, 4.9, -0.1, 0.66);
  dome.scale.y = 0.85;
  solid(g, new THREE.ConeGeometry(0.42, 1.7, 10), D, 0, 6.7, -0.1, 0.72);       // central spire
  solid(g, new THREE.SphereGeometry(0.26, 10, 8), "#ffe9a8", 0, 7.75, -0.1, 0.95, false);
  for (const dx of [-1.55, 1.55]) {                                              // giant guardians
    solid(g, new THREE.CylinderGeometry(0.34, 0.52, 2.6, 10), D, dx, 1.3, 1.15, 0.7);
    solid(g, new THREE.SphereGeometry(0.42, 12, 10), P, dx, 2.95, 1.15, 0.75);
    solid(g, new THREE.ConeGeometry(0.30, 0.9, 8), L, dx, 3.65, 1.15, 0.75);
    for (const s of [-1, 1]) { const arm = solid(g, new THREE.CylinderGeometry(0.13, 0.16, 1.5, 8),
      D, dx + s * 0.55, 1.9, 1.15, 0.7); arm.rotation.z = s * 0.7; }
  }
  for (let i = 0; i < 7; i++)                                                    // lit dream windows
    solid(g, new THREE.BoxGeometry(0.34, 0.55, 0.1), "#ffe9a8", -2.7 + i * 0.9, 1.55, 1.16, 0.95, false);
  const glow = solid(g, new THREE.SphereGeometry(4.6, 20, 14), "#d98ae8", 0, 3.4, -1.2, 0.16, false);
  glow.scale.set(1.15, 0.95, 0.45);
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 22; i++) { const sp = solid(g, new THREE.OctahedronGeometry(0.09 + seeded(i) * 0.09),
    i % 2 ? "#ffe9a8" : "#f2c8ff", -4.4 + seeded(i + 40) * 8.8, 0.4 + seeded(i + 80) * 7.2,
    0.8 + seeded(i + 120) * 1.6, 0.95, false); sparks.push(sp); }
  g.visible = false;
  return { g, sparks, mats: fadeMats(g) };
}

function buildPocketInsert(root: THREE.Group) {
  const g = new THREE.Group(); root.add(g);
  // macro coat torso panel + pocket, centred on hero torso (camera macro beat)
  const panel = solid(g, new THREE.BoxGeometry(1.55, 1.5, 0.34), "#27407c", 0, 0, 0);
  panel.rotation.x = -0.12;
  solid(g, new THREE.BoxGeometry(0.16, 1.5, 0.06), "#1b2c58", -0.55, 0, 0.19, 1, false); // placket
  for (let i = 0; i < 3; i++) solid(g, new THREE.CylinderGeometry(0.075, 0.075, 0.05, 12),
    "#e8b34a", -0.55, 0.48 - i * 0.42, 0.23, 1, false).rotation.x = Math.PI / 2;        // brass buttons
  const strap = solid(g, new THREE.BoxGeometry(0.24, 1.9, 0.07), "#7a4a26", 0.28, 0.05, 0.2, 1, false);
  strap.rotation.z = 0.55;                                                              // mailbag strap
  solid(g, new THREE.BoxGeometry(0.92, 0.78, 0.16), "#2f4c92", 0.08, -0.28, 0.22);      // pocket body
  const flap = solid(g, new THREE.BoxGeometry(0.98, 0.30, 0.10), "#1f3568", 0.08, 0.16, 0.30);
  flap.rotation.x = -0.35;                                                               // pocket flap, open
  solid(g, new THREE.BoxGeometry(0.84, 0.10, 0.05), "#0e1830", 0.08, 0.02, 0.31, 1, false); // pocket mouth
  for (let i = 0; i < 6; i++) solid(g, new THREE.BoxGeometry(0.09, 0.025, 0.02), "#f2d492",
    -0.28 + i * 0.145, -0.60, 0.31, 1, false);                                           // stitching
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
  const stone = solid(hand, new THREE.DodecahedronGeometry(0.19, 0), "#b9c8bd", -0.02, -0.10, 0.12);
  stone.scale.set(1, 1.2, 0.85);
  const spiral = solid(hand, new THREE.TorusGeometry(0.085, 0.032, 8, 20), "#7d9b8a", -0.02, -0.08, 0.27, 1, false);
  const glow = solid(hand, new THREE.SphereGeometry(0.42, 16, 12), "#ffd98a", -0.02, -0.08, 0.10, 0.30, false);
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) sparks.push(solid(hand, new THREE.OctahedronGeometry(0.035 + seeded(i + 7) * 0.04),
    "#ffe9a8", -0.02 + Math.cos(i * 2.4) * 0.34, -0.08 + Math.sin(i * 2.4) * 0.30, 0.22, 0.95, false));
  g.visible = false;
  return { g, hand, stone, spiral, glow, sparks, mats: fadeMats(g) };
}

function buildRiverbank(root: THREE.Group) {
  const g = new THREE.Group(); g.position.set(-9.5, 0, 0); root.add(g);
  // near river band behind hero (env river at z=-11.2 never enters frame)
  const water = solid(g, new THREE.BoxGeometry(17, 0.14, 3.4), "#3f9ec4", 0, 0.10, -3.6, 0.92, false);
  solid(g, new THREE.BoxGeometry(17, 0.30, 0.7), "#c9b183", 0, 0.06, -1.75, 1, false);   // sandy bank lip
  solid(g, new THREE.BoxGeometry(17, 0.42, 0.8), "#8fae6a", 0, 0.10, -5.55, 1, false);   // far grass bank
  const lines: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) lines.push(solid(g, new THREE.BoxGeometry(0.7 + seeded(i) * 0.9, 0.045, 0.09),
    i % 3 ? "#bfeaf7" : "#ffffff", -7.6 + seeded(i + 30) * 15.2, 0.20, -4.9 + seeded(i + 60) * 2.6, 0.85, false));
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
  stoneAt(-3.4, -2.1, 1.25, 0, "#a8b8a4"); stoneAt(-2.1, -2.7, 0.95, 1, "#b9a88f");
  stoneAt(1.9, -2.3, 1.15, 2, "#9db3a8"); stoneAt(3.3, -2.9, 0.9, 3, "#b9c8bd");
  stoneAt(-5.2, -3.0, 1.0, 4, "#a89bb0"); stoneAt(5.4, -2.4, 1.05, 5, "#a8b8a4");
  stoneAt(-1.2, 1.9, 0.55, 6, "#b9a88f"); stoneAt(2.6, 2.2, 0.5, 7, "#9db3a8");          // fg depth layer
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
  // dream ghost palace (ROUND 2): env ghost at z=-17 was invisible; scene
  // ghost now towers ~7.5 units behind hero, violet-pink, u 0.055-0.125 only.
  d.dreamGhost.visible = false;
  const ghostK = smooth((u - 0.055) / 0.018) * (1 - smooth((u - 0.112) / 0.016));
  const gh = built.ghost;
  gh.g.visible = ghostK > 0.01;
  if (gh.g.visible) {
    setFade(gh.mats, ghostK);
    const s = 0.82 + 0.18 * ghostK + Math.sin(t * 1.6) * 0.012;   // breathing dream
    gh.g.scale.set(s, s, s);
    gh.g.position.set(px + 3.3, 0.15 + Math.sin(t * 0.9) * 0.14, -7.5);
    gh.g.rotation.y = -0.10 + Math.sin(t * 0.5) * 0.03;
    gh.sparks.forEach((sp, i) => { sp.rotation.y = t * (1.5 + seeded(i));
      const p = 0.7 + 0.5 * Math.sin(t * 4 + i * 1.7); sp.scale.setScalar(p); });
  }
  // pocket insert (ROUND 2) u 0.13-0.175: macro coat pocket on hero torso,
  // hand lowers the glowing stone in, sparkles, then withdraws empty.
  const pk = built.pocket;
  const pkK = smooth((u - 0.128) / 0.010) * (1 - smooth((u - 0.166) / 0.010));
  pk.g.visible = pkK > 0.01;
  if (pk.g.visible) {
    setFade(pk.mats, pkK);
    pk.g.position.set(px + 0.08, 1.02 + Math.sin(t * 2.2) * 0.015, 0.42);
    pk.g.rotation.y = -0.18; pk.g.rotation.x = 0.10;
    const drop = smooth((u - 0.136) / 0.020);                      // stone descends
    const lift = smooth((u - 0.158) / 0.010);                      // hand leaves, stone stays
    pk.hand.position.set(0.10 - drop * 0.04, 0.78 - drop * 0.72 + lift * 0.55, 0.34 - drop * 0.10);
    pk.hand.rotation.z = -0.25 + drop * 0.35 - lift * 0.2;
    const stoneIn = drop > 0.92;
    pk.stone.visible = !stoneIn || lift < 0.05;                    // swallowed by pocket mouth
    pk.spiral.visible = pk.stone.visible; pk.glow.visible = pk.stone.visible;
    pk.stone.rotation.y = t * 1.2; pk.stone.rotation.x = Math.sin(t * 2) * 0.2;
    pk.glow.scale.setScalar(1 + 0.25 * Math.sin(t * 6));
    pk.sparks.forEach((sp, i) => { sp.visible = pk.stone.visible;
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
    rb.water.position.y = 0.10 + Math.sin(t * 2.4) * 0.015;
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
  const crownCol = new THREE.Color("#4c7a3d").lerp(new THREE.Color("#c98a3a"),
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
