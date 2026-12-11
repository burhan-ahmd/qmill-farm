// The 3D world for "The Man Who Walked Backwards": one long storybook road through
// 1931 Texas, small towns, an Atlantic pier + ship, Europe rooftops, an Istanbul gate,
// home, and a sunset coast. Flat cartoon cast (bridge toon.ts drawings on cards) in a
// real 3D set built from code props (bridge props.ts kit + local builders). Deterministic:
// every pose is a pure function of the frame, so 20 chunk machines stitch seamlessly.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame } from "remotion";
import { useThree } from "@react-three/fiber";
import { Pen, bodyFront, bodySide, townsfolk, KID, Outfit, Expr } from "../../videos/bridge/toon";
import { makeKit } from "../../videos/bridge/props";
import { grass, cobble, water, roof as roofTex, facade } from "../../videos/bridge/paint";
import { TOTAL, FPS, clamp01, smooth, lerp, plennieX, camAt, SKY } from "./story";
import { fitText } from "./framing";

const INK = "#241726";
const M: Record<string, THREE.MeshLambertMaterial> = {};
const mat = (c: string) => (M[c] ??= new THREE.MeshLambertMaterial({ color: new THREE.Color(c) }));
const mesh = (g: THREE.BufferGeometry, c: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  const o = new THREE.Mesh(g, mat(c));
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  o.castShadow = true; o.receiveShadow = true;
  return o;
};
const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, ry = 0) =>
  mesh(new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z, 0, ry, 0);
const cyl = (r0: number, r1: number, h: number, c: string, x: number, y: number, z: number, seg = 14) =>
  mesh(new THREE.CylinderGeometry(r1, r0, h, seg), c, x, y + h / 2, z);
const ball = (r: number, c: string, x: number, y: number, z: number, sy = 1) => {
  const o = mesh(new THREE.SphereGeometry(r, 18, 14), c, x, y, z); o.scale.y = sy; return o;
};
const cone = (r: number, h: number, c: string, x: number, y: number, z: number, seg = 18) =>
  mesh(new THREE.ConeGeometry(r, h, seg), c, x, y + h / 2, z);
const grp = (...p: THREE.Object3D[]) => { const g = new THREE.Group(); p.forEach((o) => g.add(o)); return g; };
const rng = (seed: number) => { let s = seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; };

// ---------- painted sign / poster cards ----------
const signTex = (lines: string[], bg: string, fg: string, w = 512, h = 256) => {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const g = cv.getContext("2d")!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = INK; g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
  // fitted, never typed: fitText measures the real glyphs so no sign text hangs off its board
  const fitted = fitText(g, lines.join(" "), w * 0.84, h * 0.72,
    { font: "900 {px}px Georgia, serif", maxLines: lines.length, startPx: 120 });
  const size = fitted.px;
  g.font = `900 ${size}px Georgia, serif`;
  lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.12));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
};
const sign = (lines: string[], w: number, h: number, x: number, y: number, z: number, bg = "#f4e8c8", fg = INK, ry = 0) => {
  const g = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.09),
    [mat("#7a4f33"), mat("#7a4f33"), mat("#7a4f33"), mat("#7a4f33"),
     new THREE.MeshLambertMaterial({ map: signTex(lines, bg, fg, 512, Math.round(512 * h / w)) }), mat("#7a4f33")]);
  board.castShadow = true;
  g.add(board); g.position.set(x, y, z); g.rotation.y = ry;
  return g;
};

// ---------- character cards (bridge toon drawings) ----------
const SU = 0.00216;
const BODY_GEO = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const texCache = new Map<string, THREE.CanvasTexture>();
const charTex = (key: string, draw: (p: Pen) => void) => {
  let t = texCache.get(key);
  if (!t) {
    const cv = document.createElement("canvas"); cv.width = 480; cv.height = 800;
    const g = cv.getContext("2d")!; g.setTransform(0.8, 0, 0, 0.8, 0, 0);
    draw(new Pen(g));
    t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    texCache.set(key, t);
  }
  return t;
};
type CharSpec = {
  outfit: Outfit; expr: Expr; mode: "march" | "stand" | "stroll"; side: boolean;
  phase: number; wave?: number; seed?: number; scale?: number;
};
const makeChar = () => {
  const m = new THREE.Mesh(BODY_GEO, new THREE.MeshLambertMaterial({ alphaTest: 0.5, side: THREE.DoubleSide, transparent: false }));
  m.castShadow = true; m.receiveShadow = false;
  return m;
};
const poseChar = (m: THREE.Mesh, s: CharSpec) => {
  const ph = Math.round(((s.phase % 1) + 1) % 1 * 24) / 24;
  const key = `${s.side ? "S" : "F"}|${JSON.stringify(s.outfit)}|${s.expr}|${s.mode}|${ph}|${s.wave ?? ""}|${s.seed ?? 1}`;
  (m.material as THREE.MeshLambertMaterial).map = charTex(key, (p) =>
    s.side
      ? bodySide(p, s.outfit, { phase: ph, expr: s.expr, mode: s.mode === "march" ? "march" : "stand", seed: s.seed ?? 1, stride: 0.85 })
      : bodyFront(p, s.outfit, { phase: ph, expr: s.expr, mode: s.mode, seed: s.seed ?? 1, wave: s.wave }));
  (m.material as THREE.MeshLambertMaterial).needsUpdate = true;
  m.scale.setScalar(s.scale ?? 1);
};

// ---------- set builders ----------
const house = (x: number, z: number, w: number, h: number, d: number, wall: string, roofC: string, ry = 0) => {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
    new THREE.MeshLambertMaterial({ map: facade(`bw${wall}`, w, h, { wall, shutter: "#4a5a6a", door: true }) }));
  body.position.y = h / 2; body.castShadow = true; body.receiveShadow = true;
  const roofM = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 0.35, h * 0.52, 4),
    new THREE.MeshLambertMaterial({ map: roofTex(roofC) }));
  roofM.position.y = h + h * 0.26; roofM.rotation.y = Math.PI / 4;
  roofM.scale.set(w / Math.hypot(w, d) * 1.42, 1, d / Math.hypot(w, d) * 1.42);
  roofM.castShadow = true;
  g.add(body, roofM, box(0.5, 1.1, 0.5, "#9a6a52", w * 0.28, h + h * 0.3, 0));
  g.position.set(x, 0, z); g.rotation.y = ry;
  return g;
};
const tree = (x: number, z: number, s = 1, c = "#4c7a3d") => grp(
  cyl(0.14 * s, 0.2 * s, 1.6 * s, "#6d4a2e", x, 0, z, 8),
  ball(1.05 * s, c, x, 2.3 * s, z), ball(0.75 * s, "#5d8f47", x + 0.65 * s, 1.85 * s, z + 0.2),
  ball(0.65 * s, "#3f6d34", x - 0.6 * s, 1.95 * s, z - 0.15),
);
const cloud = (x: number, y: number, z: number, s = 1) => {
  const g = grp(ball(1.6 * s, "#ffffff", 0, 0, 0, 0.55), ball(1.1 * s, "#ffffff", 1.4 * s, -0.1, 0, 0.5),
    ball(1.0 * s, "#f2f6fb", -1.4 * s, -0.15, 0, 0.5));
  g.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
  g.position.set(x, y, z);
  return g;
};

type Dyn = {
  plennie: THREE.Mesh; glasses: THREE.Group; backSign: THREE.Group; cane: THREE.Mesh;
  crowd: { m: THREE.Mesh; spec: CharSpec; x: number; z: number; bob: number }[];
  pigeon: THREE.Group; ship: THREE.Group; windmillBlades: THREE.Object3D | null;
  cards: THREE.Mesh[]; sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight;
  sunDisc: THREE.Mesh; clouds: THREE.Group[];
};

const PLENNIE: Outfit = { jacket: "#2e3d5c", pants: "#4a4238", boots: "#2a2018", hat: "tophat", belt: "#e8e2d2", skin: "#f5c9a0" };
const PLENNIE_OLD: Outfit = { ...PLENNIE, jacket: "#5c4a3a", hat: "hair", hair: "#e8e4da" };
const POLICE: Outfit = { jacket: "#24304f", pants: "#24304f", boots: INK, hat: "cap", cap: "#24304f", belt: "#d9dde0", skin: "#ecd0b6" };
const OFFICIAL: Outfit = { jacket: "#6a2f3a", pants: "#3b3f52", boots: INK, hat: "tophat", belt: "#e8c45a", moustache: "#2a201a", skin: "#c99067" };

function buildWorld(): { root: THREE.Group; dyn: Dyn } {
  const root = new THREE.Group();
  const kit = makeKit();
  const propAt = (name: string, x: number, z: number, h: number, yaw = 0, y = 0) => {
    const o = kit[name].clone(true);
    const bb = new THREE.Box3().setFromObject(o);
    const s = h / Math.max(0.001, bb.max.y - bb.min.y);
    o.scale.setScalar(s); o.position.set(x, y - bb.min.y * s, z); o.rotation.y = yaw;
    o.traverse((c) => { c.castShadow = true; c.receiveShadow = true; });
    root.add(o); return o;
  };

  // ground + road (the whole journey is one road, x -55..90)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(190, 90),
    new THREE.MeshLambertMaterial({ map: (() => { const t = grass(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(28, 14); return t; })() }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(18, -0.02, -8); ground.receiveShadow = true;
  root.add(ground);
  const road = new THREE.Mesh(new THREE.BoxGeometry(175, 0.08, 4.6),
    new THREE.MeshLambertMaterial({ map: (() => { const t = cobble(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 1.4); return t; })() }));
  road.position.set(18, 0.02, 0); road.receiveShadow = true;
  root.add(road);
  for (let x = -62; x < 96; x += 3.2) root.add(box(1.5, 0.03, 0.22, "#f4ecd8", x, 0.07, 0));
  for (let x = -60; x < 96; x += 4) { // fence posts + rails, foreground parallax layer
    root.add(box(0.13, 0.68, 0.13, "#8a6a4a", x, 0, 3.9));
    if (x < 92) root.add(box(4, 0.09, 0.07, "#a07a52", x + 2, 0.56, 3.9));
  }
  // background hills + mountains + clouds
  const r0 = rng(7);
  for (let i = 0; i < 16; i++) {
    const x = -70 + i * 11 + r0() * 5;
    root.add(cone(7 + r0() * 6, 6 + r0() * 7, i % 2 ? "#7fa06a" : "#6d9160", x, 0, -34 - r0() * 10, 7));
  }
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 14; i++) { const c = cloud(-65 + i * 12 + r0() * 6, 13 + r0() * 6, -30 - r0() * 14, 1 + r0()); clouds.push(c); root.add(c); }
  const sunDisc = ball(2.2, "#ffd98a", 60, 15, -55); sunDisc.castShadow = false;
  (sunDisc.material as THREE.MeshLambertMaterial).emissive = new THREE.Color("#ffbe5a");
  root.add(sunDisc);

  // ---- TEXAS: cafe (closed) + main street ----
  root.add(house(-38, -8.5, 7, 4.6, 5, "#e8d3a8", "#b05a3d"));
  root.add(sign(["PLENNIE'S", "CAFE"], 4.6, 1.7, -38, 5.6, -5.8, "#7a3b2e", "#f7e8c8"));
  root.add(sign(["CLOSED"], 2.2, 0.95, -38, 2.2, -5.85, "#f4e8c8", "#a03024"));
  const awning = box(6.4, 0.14, 1.7, "#a8433a", -38, 3.15, -5.2); awning.rotation.x = 0.32; root.add(awning);
  root.add(house(-47, -9.5, 5.5, 5.6, 5, "#d9b98a", "#7a4a3a"), house(-29.5, -9, 5, 4.2, 4.6, "#c8d4c2", "#5d6d5a"),
    house(-21, -9.5, 5.5, 6, 5, "#e3c8b0", "#8c4a3a"));
  root.add(sign(["TEXAS", "1931"], 2.6, 1.5, -27.5, 2.6, -3.2));
  root.add(cyl(0.09, 0.11, 2.6, "#6d4a2e", -27.5, 0, -3.35, 8));
  propAt("cart", -33.5, -3.6, 1.5, 0.4); propAt("stall-bench", -41.5, -3.4, 0.9);
  propAt("lantern", -34, 3.1, 3.1); propAt("lantern", -44, 3.1, 3.1);

  // ---- mirror-glasses shop corner ----
  root.add(house(-17.5, -8.5, 6, 5, 5, "#b8cfe0", "#3f5a72"));
  root.add(sign(["MIRROR", "GLASSES"], 3.6, 1.5, -17.5, 5.9, -5.8, "#24304f", "#ffe9a8"));
  const spec1 = ball(0.42, "#cfe8f5", -19.2, 3.4, -5.7, 1); spec1.scale.z = 0.18; root.add(spec1);
  const spec2 = ball(0.42, "#cfe8f5", -15.8, 3.4, -5.7, 1); spec2.scale.z = 0.18; root.add(spec2);
  root.add(box(2.6, 0.12, 0.1, "#24304f", -17.5, 3.75, -5.7));

  // ---- small towns row ----
  const townCols: [string, string][] = [["#f0dcae", "#a8503c"], ["#cfe0d8", "#4a6d5a"], ["#f2c9b8", "#8c4a3a"], ["#d8e2f2", "#4a5a7a"], ["#efe0b8", "#7a5a2e"]];
  [-11, -4.5, 2.5, 9.5].forEach((x, i) => {
    root.add(house(x, -9 - (i % 2), 5.6, 4.6 + (i % 3), 5, townCols[i][0], townCols[i][1]));
  });
  root.add(sign(["SMALL TOWN", "U.S.A."], 3.2, 1.4, -8, 2.7, -3.3));
  root.add(cyl(0.09, 0.11, 2.7, "#6d4a2e", -8, 0, -3.45, 8));
  propAt("stall-red", 5.5, -3.8, 2.6); propAt("stall-green", -6.5, -3.8, 2.6);
  propAt("lantern", -2, 3.1, 3.1); propAt("lantern", 12, 3.1, 3.1);
  // postcard stall + shoe pile
  root.add(sign(["POSTCARDS", "5¢"], 2.4, 1.25, 13.5, 3.1, -3.6, "#f7e8c8", "#7a3b2e"));
  for (let i = 0; i < 13; i++) { // thirteen worn-out shoe pairs along the road
    const x = 10.5 + i * 0.85, z = 2.75 + (i % 2) * 0.35;
    root.add(box(0.42, 0.16, 0.18, i % 2 ? "#4a3426" : "#2e2620", x, 0.05, z, i * 0.7),
      box(0.42, 0.16, 0.18, i % 2 ? "#5a4230" : "#3a2e24", x + 0.3, 0.05, z + 0.22, i * 0.7 + 0.4));
  }

  // ---- Atlantic: pier, ocean, ship ----
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(34, 26),
    new THREE.MeshLambertMaterial({ map: (() => { const t = water(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 5); return t; })() }));
  ocean.rotation.x = -Math.PI / 2; ocean.position.set(27, 0.06, -17); ocean.receiveShadow = true;
  root.add(ocean);
  for (let i = 0; i < 10; i++) root.add(cyl(0.16, 0.18, 1.4, "#6d4a2e", 14 + i * 2.8, -0.5, -4.6, 8));
  root.add(box(30, 0.22, 1.6, "#a07a52", 27, 0.75, -4.6));
  const ship = new THREE.Group();
  const hull = box(13, 2.2, 3.2, "#33424f", 0, 0, 0); hull.scale.x = 1;
  ship.add(hull, box(11, 1.6, 2.8, "#f2ead8", -0.4, 2.2, 0), box(7, 1.4, 2.4, "#e8dcc2", -0.8, 3.8, 0));
  [-2.6, 0.6].forEach((x) => { ship.add(cyl(0.55, 0.65, 3.4, "#a8433a", x, 5.0, 0, 14)); ship.add(cyl(0.58, 0.58, 0.7, INK, x, 7.8, 0, 14)); });
  ship.add(cyl(0.09, 0.12, 7.5, "#6d4a2e", 4.6, 3.4, 0, 8), cone(1.5, 2.6, "#f7efda", 4.6, 8.2, 0, 4));
  for (let i = 0; i < 8; i++) ship.add(ball(0.3, "#ffd98a", -4.8 + i * 1.35, 3.0, 1.45));
  ship.position.set(27, 0.5, -13.5); ship.rotation.y = 0.16;
  root.add(ship);
  root.add(sign(["ATLANTIC", "OCEAN"], 3.4, 1.5, 19, 2.8, -3.4, "#1f4a5e", "#d8f2f7"));
  root.add(cyl(0.09, 0.11, 2.8, "#6d4a2e", 19, 0, -3.55, 8));

  // ---- Europe: rooftops + windmill ----
  [35, 41].forEach((x, i) => root.add(house(x, -9.5, 5.4, 5.4 + i, 5, i ? "#e8c8d8" : "#f0dcb0", i ? "#6a3a52" : "#a8503c")));
  const wm = propAt("windmill", 38.5, -13, 9.5, 0.3);
  let windmillBlades: THREE.Object3D | null = null;
  wm.traverse((o) => { if (!windmillBlades && o.children.length >= 4 && o !== wm) windmillBlades = o; });
  root.add(sign(["EUROPE"], 2.8, 1.15, 33.5, 2.7, -3.3, "#f4e8c8", "#4a3a6a"));
  root.add(cyl(0.09, 0.11, 2.7, "#6d4a2e", 33.5, 0, -3.45, 8));

  // ---- Istanbul: gate, domes, minarets ----
  const ist = new THREE.Group();
  ist.add(box(1.6, 7.5, 1.6, "#d8b98a", -3.4, 0, 0), box(1.6, 7.5, 1.6, "#d8b98a", 3.4, 0, 0),
    box(8.6, 1.7, 1.8, "#c8a878", 0, 7.5, 0), cone(1.5, 2.2, "#3f7a72", -3.4, 9.2, 0), cone(1.5, 2.2, "#3f7a72", 3.4, 9.2, 0));
  ist.add(ball(2.6, "#4a8a80", 0, 9.6, -3.5, 0.82), cyl(0.5, 0.7, 1.4, "#d8b98a", 0, 11.4, -3.5, 10),
    cone(0.75, 1.8, "#3f7a72", 0, 12.7, -3.5));
  [-7.5, 7.5].forEach((x) => {
    ist.add(cyl(0.42, 0.55, 11, "#e8d3a8", x, 0, -2.5, 12), cyl(0.85, 0.85, 0.5, "#c8a878", x, 8.6, -2.5, 12),
      cone(0.8, 2.6, "#3f7a72", x, 11, -2.5));
  });
  ist.add(house(-6.5, -6, 4.6, 4, 4.4, "#f0dcb0", "#a86a3a"), house(6.5, -6, 4.6, 4.4, 4.4, "#e8c8a8", "#8c5a3a"));
  ist.position.set(50.5, 0, -6.5);
  root.add(ist);
  root.add(sign(["ISTANBUL"], 4.4, 1.35, 50.5, 8.35, -5.45, "#f7e8c8", "#6a2f3a"));
  propAt("lantern", 44.5, 3.1, 3.1); propAt("lantern", 56.5, 3.1, 3.1);

  // ---- Home / America + sunset coast ----
  root.add(house(61, -9, 6.4, 5, 5.2, "#f4ead2", "#7a4a3a"), house(69, -10, 5.4, 4.4, 5, "#d8e4ee", "#4a5a72"),
    house(55.5, -10.5, 5, 4.2, 4.6, "#e8d8b8", "#8c6a3a"));
  root.add(sign(["HOME"], 2.6, 1.2, 61, 6.1, -6.2, "#2e4a72", "#f7e8c8"));
  const flag = sign(["★"], 1.7, 1.05, 58.2, 4.6, -4.2, "#b03a3a", "#ffffff");
  root.add(flag, cyl(0.06, 0.08, 5.4, "#8a8a92", 57.3, 0, -4.2, 8));
  root.add(sign(["8,000 MILES", "BACKWARDS"], 4.8, 1.9, 79, 3.4, -4.6, "#f7e8c8", "#7a3b2e"));
  root.add(cyl(0.11, 0.13, 3.4, "#6d4a2e", 77.6, 0, -4.75, 8), cyl(0.11, 0.13, 3.4, "#6d4a2e", 80.4, 0, -4.75, 8));
  const sea2 = new THREE.Mesh(new THREE.PlaneGeometry(36, 22),
    new THREE.MeshLambertMaterial({ map: (() => { const t = water(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 4); return t; })() }));
  sea2.rotation.x = -Math.PI / 2; sea2.position.set(80, 0.05, -18); sea2.receiveShadow = true;
  root.add(sea2);

  // trees / flowers / grass dressing along the whole road (deterministic)
  const r1 = rng(31);
  for (let x = -56; x < 92; x += 5.5) {
    if (Math.abs(x - 27) > 13 && Math.abs(x - 50) > 8) root.add(tree(x + r1() * 2.4, -6.5 - r1() * 3, 0.85 + r1() * 0.6));
    if (r1() > 0.45) propAt(r1() > 0.5 ? "flower_redA" : "flower_yellowA", x + r1() * 3, 2.9 + r1() * 0.8, 0.55);
    if (r1() > 0.4) propAt("grass_large", x + r1() * 3.5, -3.1 - r1(), 0.7);
  }

  // ---- cast ----
  const crowd: Dyn["crowd"] = [];
  const addPerson = (spec: CharSpec, x: number, z: number, bob = 0) => {
    const m = makeChar(); m.position.set(x, 0, z); root.add(m);
    crowd.push({ m, spec, x, z, bob });
    return m;
  };
  // children at the cafe (the laugh / the idea)
  addPerson({ outfit: KID, expr: "laugh", mode: "stand", side: false, phase: 0.1, wave: 0.6, seed: 3, scale: 0.68 }, -34.6, -2.6, 1);
  addPerson({ outfit: { ...KID, jacket: "#3f9a6a", cap: "#f2cd45" }, expr: "grin", mode: "stand", side: false, phase: 0.4, seed: 5, scale: 0.62 }, -33.4, -2.2, 2);
  addPerson({ outfit: { ...KID, jacket: "#c25a7a", cap: "#3f6fb5" }, expr: "shock", mode: "stand", side: false, phase: 0.7, seed: 7, scale: 0.66 }, -35.8, -2.1, 3);
  // townsfolk crowds (feed him, follow him, laugh)
  const townSpots: [number, number][] = [[-12.5, -3], [-10.8, -2.4], [-5.5, -3.1], [-3.8, -2.5], [1.2, -3], [3.2, -2.4], [8.2, -3.1], [11.8, -2.6], [15.5, -3]];
  townSpots.forEach(([x, z], i) => addPerson({
    outfit: townsfolk(i), expr: i % 3 === 0 ? "laugh" : i % 3 === 1 ? "grin" : "shock",
    mode: "stand", side: false, phase: i * 0.17, wave: i % 2 ? 0.5 : undefined, seed: i + 2,
  }, x, z, i + 1));
  // police (arrest him, repeatedly, very seriously)
  addPerson({ outfit: POLICE, expr: "stern", mode: "stand", side: false, phase: 0.2, seed: 4 }, 0.4, -2.2, 0);
  addPerson({ outfit: { ...POLICE, skin: "#c99067" }, expr: "stern", mode: "stand", side: false, phase: 0.55, wave: 0.9, seed: 6 }, 6.8, -2.3, 0);
  // Europe onlookers + Istanbul officials
  [[34.5, -3], [37.5, -2.5], [42.5, -3]].forEach(([x, z], i) => addPerson({
    outfit: townsfolk(i + 3), expr: "grin", mode: "stand", side: false, phase: i * 0.3, wave: 0.6, seed: i + 8,
  }, x, z, i + 4));
  addPerson({ outfit: OFFICIAL, expr: "stern", mode: "stand", side: false, phase: 0.15, seed: 9 }, 48.2, -2.4, 0);
  addPerson({ outfit: { ...OFFICIAL, jacket: "#24304f" }, expr: "stern", mode: "stand", side: false, phase: 0.5, wave: 0.85, seed: 11 }, 49.6, -2.1, 0);
  addPerson({ outfit: townsfolk(1), expr: "shock", mode: "stand", side: false, phase: 0.8, seed: 12 }, 53.5, -2.8, 5);
  // home welcome
  [[59.5, -3], [62.8, -2.6], [66, -3.1]].forEach(([x, z], i) => addPerson({
    outfit: townsfolk(i + 1), expr: "laugh", mode: "stand", side: false, phase: i * 0.25, wave: 0.7, seed: i + 14,
  }, x, z, i + 7));

  // Plennie + mirror glasses + back sign + cane
  const plennie = makeChar(); root.add(plennie);
  const glasses = new THREE.Group();
  [-0.11, 0.11].forEach((dx) => {
    const lens = ball(0.075, "#bfe3f2", dx, 0, 0); lens.scale.z = 0.35;
    (lens.material as THREE.MeshLambertMaterial).emissive = new THREE.Color("#9fd4ee");
    glasses.add(lens);
  });
  glasses.add(box(0.4, 0.035, 0.03, INK, 0, 0.07, -0.02));
  root.add(glasses);
  const backSign = sign(["WALKING BACKWARDS", "AROUND THE WORLD"], 1.18, 0.62, 0, 0, 0, "#f7efda", INK);
  root.add(backSign);
  const cane = cyl(0.03, 0.035, 1.15, "#8a6a3a", 0, 0, 0, 8); root.add(cane);
  // fluttering postcards
  const cards: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const c = box(0.42, 0.3, 0.02, i % 2 ? "#f7efda" : "#f2d8a8", 0, 0, 0);
    cards.push(c); root.add(c);
  }
  // pigeon running gag
  const pigeon = grp(ball(0.17, "#8a93a5", 0, 0.2, 0, 0.9), ball(0.11, "#5d7a8a", 0.17, 0.38, 0),
    cone(0.05, 0.16, "#e8a33a", 0.32, 0.3, 0, 8), box(0.3, 0.04, 0.16, "#6d7688", -0.24, 0.26, 0));
  (pigeon.children[2] as THREE.Mesh).rotation.z = -Math.PI / 2;
  root.add(pigeon);

  // lights
  const sun = new THREE.DirectionalLight("#fff1d8", 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -22; sun.shadow.camera.right = 22;
  sun.shadow.camera.top = 22; sun.shadow.camera.bottom = -22;
  sun.shadow.camera.far = 90; sun.shadow.bias = -0.0004;
  root.add(sun); root.add(sun.target);
  const hemi = new THREE.HemisphereLight("#cfe6f7", "#8a9a6a", 0.95);
  root.add(hemi);

  return { root, dyn: { plennie, glasses, backSign, cane, crowd, pigeon, ship, windmillBlades, cards, sun, hemi, sunDisc, clouds } };
}

const skyAt = (u: number) => {
  let i = 1;
  while (i < SKY.length - 1 && u > SKY[i][0]) i++;
  const [u0, c0] = SKY[i - 1], [u1, c1] = SKY[i];
  return new THREE.Color(c0).lerp(new THREE.Color(c1), smooth((u - u0) / (u1 - u0)));
};
const exprAt = (u: number): Expr =>
  u < 0.10 ? "neutral" : u < 0.20 ? "grin" : u < 0.38 ? "smile" : u < 0.46 ? "nervous"
    : u < 0.72 ? "grin" : u < 0.82 ? "shock" : u < 0.92 ? "relief" : "grin";

export const BackwardsWorld: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const built = useMemo(buildWorld, []);
  const u = clamp01(f / TOTAL);
  const t = f / FPS;
  const px = plennieX(u);
  const old = u > 0.885;
  const walking = u < 0.775 || u > 0.815;
  const phase = px * 0.42;
  const bob = walking ? Math.abs(Math.sin(phase * Math.PI * 2)) * 0.055 : 0;
  const d = built.dyn;

  poseChar(d.plennie, {
    outfit: old ? PLENNIE_OLD : PLENNIE, expr: exprAt(u),
    mode: walking ? "march" : "stand", side: true, phase, seed: 2, scale: old ? 0.97 : 1,
  });
  d.plennie.position.set(px, bob, 0);
  d.plennie.scale.x = -(old ? 0.97 : 1); // faces -x, travels +x: backwards
  d.plennie.rotation.z = walking ? Math.sin(phase * Math.PI * 2) * 0.02 : 0;
  // mirror glasses ride the head (head centre ~1.72 m, facing -x)
  d.glasses.position.set(px - 0.2, 1.58 + bob, 0.2);
  d.glasses.rotation.y = -0.25;
  d.glasses.visible = u > 0.185;
  // the famous back sign
  d.backSign.position.set(px + 0.28, 1.02 + bob, 0.26);
  d.backSign.rotation.z = Math.sin(t * 2.1) * 0.045;
  d.backSign.visible = u > 0.23 && u < 0.90;
  // cane taps behind him
  d.cane.position.set(px + 0.55, 0.62 + bob, 0.28);
  d.cane.rotation.z = 0.5 + Math.sin(phase * Math.PI * 2) * 0.16;
  d.cane.visible = u > 0.23;
  // crowd life: bob, sway, never frozen
  for (const c of d.crowd) {
    poseChar(c.m, { ...c.spec, phase: c.spec.phase + (c.bob ? t * 0.14 : 0) });
    c.m.position.y = c.bob ? Math.abs(Math.sin(t * 2.6 + c.bob * 1.7)) * 0.07 : Math.sin(t * 1.4 + c.x) * 0.015;
    c.m.rotation.z = Math.sin(t * 1.8 + c.x * 2) * 0.018;
  }
  // postcards flutter when he sells them
  d.cards.forEach((c, i) => {
    const on = u > 0.455 && u < 0.58;
    c.visible = on;
    if (on) {
      const a = t * (1.6 + i * 0.23) + i * 1.9;
      c.position.set(px + Math.sin(a) * 1.15, 1.5 + Math.sin(a * 1.7) * 0.55, 0.7 + Math.cos(a) * 0.5);
      c.rotation.set(a * 1.3, a, a * 0.7);
    }
  });
  // pigeon: hops along near him, payoff flutter at the end
  const pigU = u > 0.93 ? px - 2.2 + (u - 0.93) * 60 : px - 2.6 + Math.sin(u * 40) * 0.4;
  d.pigeon.position.set(pigU, u > 0.93 ? (u - 0.93) * 26 : Math.abs(Math.sin(t * 5.2)) * 0.12, 1.9);
  d.pigeon.rotation.y = -0.5;
  // ship bobbing, windmill turning, clouds drifting
  d.ship.position.y = 0.5 + Math.sin(t * 0.8) * 0.14;
  d.ship.rotation.z = Math.sin(t * 0.62) * 0.018;
  if (d.windmillBlades) d.windmillBlades.rotation.z = t * 0.55;
  d.clouds.forEach((c, i) => { c.position.x += Math.sin(t * 0.05 + i) * 0.0022; });

  // sky, fog, sun follow the journey
  const sky = skyAt(u);
  scene.background = sky;
  scene.fog = new THREE.Fog(sky, 34, 105);
  const golden = smooth((u - 0.88) / 0.12);
  d.sun.position.set(px + lerp(14, -20, golden), lerp(24, 7, golden), 16);
  d.sun.target.position.set(px, 0, -2);
  d.sun.color.set("#fff1d8").lerp(new THREE.Color("#ffb070"), golden);
  d.sun.intensity = lerp(2.6, 2.1, golden);
  d.hemi.intensity = lerp(0.95, 0.72, golden);
  d.sunDisc.position.set(px + lerp(46, 26, golden), lerp(17, 6.5, golden), -58);

  // camera: continuous travel, always moving
  const cam = camera as THREE.PerspectiveCamera;
  const k = camAt(u);
  const push = 1 - 0.05 * smooth((u * 14) % 1); // gentle creeping push inside every move
  cam.position.set(px + k.dx * push, k.dy, k.dz * push);
  cam.fov = k.fov; cam.updateProjectionMatrix();
  cam.lookAt(px + k.lx, k.ly, -0.6);
  cam.rotation.z += k.roll;

  return <primitive object={built.root} dispose={null} />;
};
