// Code-built 3D props: no downloaded models, no asset files. loadKit() in world.ts returns makeKit(), so build.ts
// prop()/kitClone() place these exactly as they placed the old .glb models (base at y = 0, scaled to a height h).
// Trees, bushes, hedges and banners are NOT here: build.ts already draws those as cartoon vegetation / painted cloth.
// To add a prop for a new video: write a function that returns a THREE.Group, add it to the kit below, then
// place it with prop(b, kit, "<name>", x, y, z, height, yaw). Keep shapes chunky and rounded, flat storybook colours.
import * as THREE from "three";
import type { Kit } from "./build";

const mat = (color: string) => new THREE.MeshLambertMaterial({ color: new THREE.Color(color) });
const M: Record<string, THREE.MeshLambertMaterial> = {};
const m = (color: string) => (M[color] ??= mat(color));

type G = THREE.BufferGeometry;
const mesh = (g: G, color: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  const o = new THREE.Mesh(g, m(color));
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  return o;
};
const box = (w: number, h: number, d: number, color: string, x: number, y: number, z: number, ry = 0) =>
  mesh(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, 0, ry, 0);
const cyl = (r0: number, r1: number, h: number, color: string, x: number, y: number, z: number, seg = 14) =>
  mesh(new THREE.CylinderGeometry(r1, r0, h, seg), color, x, y + h / 2, z);
const ball = (r: number, color: string, x: number, y: number, z: number, sy = 1) => {
  const o = mesh(new THREE.SphereGeometry(r, 16, 12), color, x, y, z);
  o.scale.y = sy;
  return o;
};
const group = (...parts: THREE.Object3D[]) => { const g = new THREE.Group(); parts.forEach((p) => g.add(p)); return g; };

const WOOD = "#a8724a", WOOD_D = "#7a4f33", WOOD_L = "#c99a6a", STONE = "#b7b4ad", IRON = "#4a4a52", CREAM = "#efe2c2";

/** flower: stem, round bloom, a few petals */
const flower = (petal: string) => {
  const g = group(cyl(0.025, 0.025, 0.4, "#4f9a3c", 0, 0, 0, 6), ball(0.075, "#f3c94a", 0, 0.42, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.add(ball(0.085, petal, Math.cos(a) * 0.115, 0.42, Math.sin(a) * 0.115, 0.55));
  }
  g.add(mesh(new THREE.ConeGeometry(0.1, 0.14, 6), "#58a843", 0.08, 0.12, 0, 0, 0, -0.9));
  return g;
};
/** grass tuft: a fan of blades */
const grass = (n: number, h: number) => {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, lean = 0.25 + (i % 3) * 0.12;
    const blade = mesh(new THREE.ConeGeometry(0.04, h * (0.7 + (i % 4) * 0.1), 5), i % 2 ? "#6d9455" : "#7a9a5c", Math.cos(a) * 0.07, (h * 0.8) / 2, Math.sin(a) * 0.07); // ROUND4 olive, thinner
    blade.rotation.set(Math.sin(a) * lean, 0, -Math.cos(a) * lean);
    g.add(blade);
  }
  return g;
};
const lily = () => group(
  mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 20), "#4f9a3c", 0, 0.025, 0),
  ball(0.12, "#f4a6c0", 0.1, 0.1, 0.05, 0.7), ball(0.1, "#f8c8d8", -0.05, 0.12, 0.1, 0.7),
);
/** street lantern on a post */
const lantern = () => group(
  cyl(0.09, 0.12, 0.25, IRON, 0, 0, 0, 10), cyl(0.05, 0.05, 2.1, IRON, 0, 0.25, 0, 8),
  box(0.36, 0.06, 0.36, IRON, 0, 2.3, 0), box(0.28, 0.34, 0.28, "#ffe39a", 0, 2.36, 0),
  mesh(new THREE.ConeGeometry(0.27, 0.22, 4), IRON, 0, 2.82, 0, 0, Math.PI / 4, 0), ball(0.04, IRON, 0, 2.97, 0),
);
const wheel = (x: number, z: number, r: number) => {
  const w = new THREE.Group();
  w.add(mesh(new THREE.TorusGeometry(r, r * 0.16, 8, 20), WOOD_D));
  for (let i = 0; i < 4; i++) w.add(mesh(new THREE.BoxGeometry(r * 1.8, r * 0.1, r * 0.1), WOOD_D, 0, 0, 0, 0, 0, (i / 4) * Math.PI));
  w.position.set(x, r, z);
  return w;
};
/** hand cart with two wheels, a crate and two handles */
const cart = () => group(
  box(1.5, 0.12, 0.9, WOOD, 0, 0.55, 0), box(1.5, 0.35, 0.08, WOOD_L, 0, 0.67, 0.43), box(1.5, 0.35, 0.08, WOOD_L, 0, 0.67, -0.43),
  box(0.08, 0.35, 0.9, WOOD_L, 0.71, 0.67, 0), box(0.08, 0.35, 0.9, WOOD_L, -0.71, 0.67, 0),
  wheel(0, 0.52, 0.5), wheel(0, -0.52, 0.5),
  box(1.2, 0.05, 0.06, WOOD_D, 1.3, 0.62, 0.3), box(1.2, 0.05, 0.06, WOOD_D, 1.3, 0.62, -0.3),
  box(0.4, 0.3, 0.4, "#c8a064", -0.3, 0.67, 0.1), ball(0.17, "#d9573f", 0.35, 0.75, -0.1), ball(0.17, "#e8b13a", 0.1, 0.75, -0.25),
);
/** market stall: four posts, striped awning, counter with goods */
const stall = (awning: string) => {
  const g = group(
    box(0.1, 2.3, 0.1, WOOD_D, -0.9, 0, -0.55), box(0.1, 2.3, 0.1, WOOD_D, 0.9, 0, -0.55),
    box(0.1, 1.9, 0.1, WOOD_D, -0.9, 0, 0.55), box(0.1, 1.9, 0.1, WOOD_D, 0.9, 0, 0.55),
    box(1.9, 0.9, 0.7, WOOD, 0, 0, 0.45), box(2.0, 0.08, 0.8, WOOD_L, 0, 0.9, 0.45), box(1.9, 1.6, 0.06, WOOD, 0, 0.3, -0.6),
  );
  for (let i = 0; i < 6; i++) {
    const s = box(0.34, 0.07, 1.5, i % 2 ? CREAM : awning, -0.85 + i * 0.34, 0, 0);
    s.position.set(-0.85 + i * 0.34, 2.15, 0); s.rotation.x = 0.28;
    g.add(s);
  }
  g.add(ball(0.13, "#d9573f", -0.5, 1.07, 0.45), ball(0.13, "#e8b13a", -0.2, 1.07, 0.5), ball(0.13, "#7fb856", 0.15, 1.07, 0.45), box(0.3, 0.2, 0.3, "#c8a064", 0.6, 0.98, 0.45));
  return g;
};
const bench = () => group(
  box(1.6, 0.1, 0.45, WOOD, 0, 0.42, 0), box(1.6, 0.35, 0.08, WOOD_L, 0, 0.55, -0.22),
  box(0.1, 0.42, 0.4, WOOD_D, -0.65, 0, 0), box(0.1, 0.42, 0.4, WOOD_D, 0.65, 0, 0),
);
/** stone windmill: tapered tower, conical roof, four sails */
const windmill = () => {
  const g = group(
    mesh(new THREE.CylinderGeometry(0.55, 0.9, 1.6, 16), "#e9dcc0", 0, 0.8, 0), mesh(new THREE.CylinderGeometry(0.52, 0.55, 0.12, 16), STONE, 0, 1.55, 0),
    mesh(new THREE.ConeGeometry(0.72, 0.8, 16), "#b8553a", 0, 2.0, 0), box(0.28, 0.5, 0.06, WOOD_D, 0, 0, 0.88),
  );
  const hub = new THREE.Group();
  hub.position.set(0, 1.55, 0.62);
  hub.add(ball(0.1, IRON, 0, 0, 0));
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i / 4) * Math.PI * 2 + 0.4;
    arm.add(box(0.08, 1.5, 0.05, WOOD_D, 0, 0, 0), box(0.4, 1.0, 0.03, CREAM, 0.22, 0.45, 0.02));
    hub.add(arm);
  }
  g.add(hub);
  return g;
};
/** dugout canoe: a stretched, hollowed half-capsule with two seats */
const canoe = () => {
  const hull = mesh(new THREE.SphereGeometry(0.5, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), "#a8724a");
  hull.scale.set(1, 0.5, 3.2);
  hull.rotation.z = Math.PI; hull.position.y = 0.25;
  return group(hull, box(0.8, 0.05, 0.12, WOOD_D, 0, 0.18, 0.45), box(0.8, 0.05, 0.12, WOOD_D, 0, 0.18, -0.45));
};

// ---- ROUND 2 set-dressing props (agent 5/6): solid chunky 3D, template-kit look ----
// Every builder sits on y=0 so prop()/propAt() height-scaling works unchanged.
const barrel = () => {
  const g = group(cyl(0.3, 0.34, 0.78, WOOD, 0, 0, 0, 14), cyl(0.27, 0.27, 0.05, WOOD_L, 0, 0.78, 0, 14));
  for (const y of [0.14, 0.42, 0.68]) g.add(mesh(new THREE.TorusGeometry(0.335, 0.028, 6, 20), IRON, 0, y, 0, Math.PI / 2));
  return g;
};
const crate = (fill: string) => {
  const g = group(box(0.62, 0.42, 0.62, "#c8a064", 0, 0, 0));
  for (const s of [-1, 1]) {
    g.add(box(0.66, 0.09, 0.05, WOOD_D, 0, 0.3, s * 0.31), box(0.66, 0.09, 0.05, WOOD_D, 0, 0.05, s * 0.31));
    g.add(box(0.05, 0.09, 0.66, WOOD_D, s * 0.31, 0.3, 0), box(0.05, 0.09, 0.66, WOOD_D, s * 0.31, 0.05, 0));
  }
  for (let i = 0; i < 5; i++) g.add(ball(0.13, fill, -0.18 + (i % 3) * 0.18, 0.46, i < 3 ? -0.12 : 0.14));
  return g;
};
const sack = (c: string) => group(ball(0.34, c, 0, 0.3, 0, 0.92), cyl(0.13, 0.2, 0.2, c, 0, 0.55, 0, 10),
  mesh(new THREE.TorusGeometry(0.15, 0.035, 6, 14), WOOD_D, 0, 0.62, 0, Math.PI / 2));
const bucket = () => group(cyl(0.2, 0.27, 0.42, "#7a8894", 0, 0, 0, 14),
  mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 14), "#5d7a8c", 0, 0.4, 0),
  mesh(new THREE.TorusGeometry(0.26, 0.025, 6, 18, Math.PI), IRON, 0, 0.44, 0));
const churn = () => group(cyl(0.24, 0.3, 0.62, "#b9c2c9", 0, 0, 0, 14), cyl(0.16, 0.22, 0.18, "#9aa7b1", 0, 0.62, 0, 12),
  ball(0.07, IRON, 0, 0.86, 0));
const flowerpot = (bloom: string) => {
  const g = group(cyl(0.2, 0.3, 0.42, "#b8553a", 0, 0, 0, 12), cyl(0.32, 0.32, 0.09, "#c96a4a", 0, 0.42, 0, 12),
    ball(0.3, "#4f9a3c", 0, 0.66, 0, 0.72));
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; g.add(ball(0.085, bloom, Math.cos(a) * 0.24, 0.78 + (i % 2) * 0.1, Math.sin(a) * 0.24)); }
  return g;
};
const wateringCan = () => {
  const g = group(cyl(0.24, 0.28, 0.44, "#5b8a6a", 0, 0, 0, 14), cyl(0.1, 0.1, 0.1, "#4a7557", 0, 0.44, 0, 10));
  const spout = cyl(0.045, 0.07, 0.55, "#5b8a6a", 0.34, 0.12, 0, 8); spout.rotation.z = -0.85; g.add(spout);
  g.add(mesh(new THREE.ConeGeometry(0.11, 0.14, 10), "#4a7557", 0.56, 0.34, 0, 0, 0, -0.85));
  g.add(mesh(new THREE.TorusGeometry(0.2, 0.03, 6, 16, Math.PI), "#4a7557", -0.1, 0.46, 0, 0, 0, 0.5));
  return g;
};
const broom = () => {
  const g = new THREE.Group();
  const stick = cyl(0.03, 0.03, 1.35, WOOD, 0, 0.35, 0, 8); stick.rotation.z = 0.22; g.add(stick);
  g.add(mesh(new THREE.ConeGeometry(0.17, 0.5, 10), "#d9b96a", -0.16, 0.22, 0, 0, 0, 0.22));
  g.add(mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 12), "#a8433a", -0.1, 0.42, 0, Math.PI / 2, 0, 0.22));
  return g;
};
const stool = () => group(cyl(0.3, 0.3, 0.08, WOOD_L, 0, 0.46, 0, 14),
  cyl(0.045, 0.045, 0.46, WOOD_D, -0.19, 0, -0.19, 8), cyl(0.045, 0.045, 0.46, WOOD_D, 0.19, 0, -0.19, 8),
  cyl(0.045, 0.045, 0.46, WOOD_D, -0.19, 0, 0.19, 8), cyl(0.045, 0.045, 0.46, WOOD_D, 0.19, 0, 0.19, 8));
const basket = (fill: string) => {
  const g = group(cyl(0.26, 0.36, 0.4, "#c99a5a", 0, 0, 0, 12),
    mesh(new THREE.TorusGeometry(0.37, 0.04, 6, 18), WOOD_D, 0, 0.4, 0, Math.PI / 2),
    mesh(new THREE.TorusGeometry(0.3, 0.03, 6, 16, Math.PI), WOOD_D, 0, 0.42, 0));
  for (let i = 0; i < 4; i++) g.add(ball(0.12, fill, -0.14 + (i % 2) * 0.28, 0.44, i < 2 ? -0.12 : 0.13));
  return g;
};
const stonePile = () => {
  const g = new THREE.Group(), cols = [STONE, "#a8a49c", "#c4a189", "#9db3a8"];
  const spots: [number, number, number, number][] = [[0, 0.13, 0, 0.26], [-0.3, 0.11, 0.12, 0.21], [0.32, 0.12, -0.09, 0.23],
    [0.07, 0.11, 0.32, 0.19], [-0.12, 0.31, -0.03, 0.2], [0.18, 0.29, 0.14, 0.17], [0.02, 0.44, 0.04, 0.16]]; // ROUND4 flattened
  spots.forEach(([x, y, z, r], i) => g.add(ball(r, cols[i % 4], x, y, z, 0.6)));
  return g;
};
const logPile = () => {
  const g = new THREE.Group();
  const log = (x: number, y: number, z: number) => {
    const l = cyl(0.15, 0.15, 1.05, "#8a5f3a", x, y, z, 10); l.rotation.z = Math.PI / 2; g.add(l);
    for (const s of [-1, 1]) { const cap = cyl(0.13, 0.13, 0.03, "#e8cfa4", x + s * 0.53, y + 0.15, z, 10); cap.rotation.z = Math.PI / 2; g.add(cap); }
  };
  log(0, 0, -0.17); log(0, 0, 0.17); log(0, 0.26, 0);
  return g;
};
const hayBale = () => {
  const g = new THREE.Group();
  const b = cyl(0.48, 0.48, 0.8, "#e0bc62", 0, 0, 0, 16); b.rotation.x = Math.PI / 2; b.position.y = 0.48; g.add(b);
  for (const z of [-0.26, 0, 0.26]) g.add(mesh(new THREE.TorusGeometry(0.49, 0.03, 6, 22), "#c9a24e", 0, 0.48, z));
  return g;
};
/** woven door mat / market rug: thick striped slab, never a flat card */
const rug = (a: string, bcol: string) => {
  const g = group(box(1.7, 0.05, 1.05, a, 0, 0, 0));
  for (let i = 0; i < 5; i++) g.add(box(0.18, 0.065, 1.05, i % 2 ? bcol : CREAM, -0.64 + i * 0.32, 0, 0));
  g.add(box(1.7, 0.07, 0.12, bcol, 0, 0, -0.47), box(1.7, 0.07, 0.12, bcol, 0, 0, 0.47));
  return g;
};
/** rain puddle with a stone rim and a pale sky glint */
const puddle = () => {
  const g = group(mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.045, 20), "#6d8aa0", 0, 0.023, 0),
    mesh(new THREE.CylinderGeometry(0.4, 0.44, 0.055, 18), "#9db8cc", -0.08, 0.028, 0.05));
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; g.add(ball(0.065 + (i % 3) * 0.018, i % 2 ? STONE : "#a8a49c", Math.cos(a) * 0.68, 0.04, Math.sin(a) * 0.68, 0.45)); } // ROUND4 rim calmer
  return g;
};
const leafPile = () => { // ROUND3: flattened/shrunk — wide tan leaf blobs read as fg blob near lens
  const g = new THREE.Group(), cols = ["#b98a5e", "#c09a68", "#a87f56", "#9c7a54"]; // ROUND4 muted tan (was saturated orange)
  for (let i = 0; i < 7; i++) { const a = i * 2.4; g.add(ball(0.115 - (i % 3) * 0.025, cols[i % 4], Math.cos(a) * 0.15, 0.04 + (i % 3) * 0.028, Math.sin(a) * 0.15, 0.38)); }
  g.add(ball(0.13, "#b98a5e", 0, 0.09, 0, 0.4));
  return g;
};
/** low broken fence fragment (foreground-edge dressing, recognisable, <0.6 m) */
const fenceLow = () => {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) g.add(box(0.11, 0.52 - (i % 2) * 0.09, 0.05, i % 2 ? "#e8dcc2" : "#dfd0ae", -0.72 + i * 0.36, 0, 0));
  g.add(box(1.7, 0.09, 0.04, WOOD_L, 0, 0.3, -0.045), box(1.7, 0.09, 0.04, WOOD_L, 0, 0.1, -0.045));
  return g;
};
/** solid pigeon, head/tail/wings modelled so it reads at any distance (not a ball) */
const pigeon = (body: string, neck: string) => {
  const g = group(ball(0.17, body, 0, 0.2, 0, 0.92), ball(0.095, neck, 0.17, 0.36, 0),
    mesh(new THREE.ConeGeometry(0.035, 0.11, 8), "#e8a13a", 0.29, 0.35, 0, 0, 0, -Math.PI / 2),
    box(0.26, 0.035, 0.15, body, -0.24, 0.26, 0));
  g.children[3].rotation.z = 0.42;
  for (const s of [-1, 1]) {
    const w = ball(0.15, body, -0.03, 0.24, s * 0.13, 0.62); w.scale.x = 1.35; w.scale.z = 0.4; g.add(w);
    g.add(cyl(0.016, 0.016, 0.13, "#c96a5a", 0.04, 0, s * 0.06, 6), box(0.11, 0.025, 0.06, "#c96a5a", 0.07, 0, s * 0.06));
    g.add(ball(0.022, "#221f2e", 0.22, 0.4, s * 0.07));
  }
  return g;
};
/** muted background villager silhouette (solid 3D, desaturated so the cast stays hero) */
const villager = (coat: string, skirt: boolean, hat: string) => {
  const g = new THREE.Group();
  if (skirt) g.add(mesh(new THREE.CylinderGeometry(0.19, 0.42, 0.95, 12), coat, 0, 0.475, 0));
  else for (const s of [-1, 1]) g.add(cyl(0.09, 0.11, 0.8, "#5a5148", s * 0.13, 0, 0, 8));
  g.add(cyl(0.21, 0.27, 0.62, coat, 0, skirt ? 0.9 : 0.78, 0, 12));
  for (const s of [-1, 1]) { const arm = cyl(0.06, 0.075, 0.58, coat, s * 0.3, 0.82, 0, 8); arm.rotation.z = s * 0.18; g.add(arm); }
  g.add(ball(0.19, "#d9b48f", 0, 1.68, 0, 1.08));
  g.add(cyl(0.3, 0.32, 0.05, hat, 0, 1.8, 0, 14), cyl(0.17, 0.19, 0.2, hat, 0, 1.84, 0, 12));
  g.add(box(0.3, 0.36, 0.16, "#8a7350", 0.42, 0.62, 0.05)); // shopping basket block
  return g;
};

const BUILDERS: Record<string, () => THREE.Object3D> = {
  flower_redA: () => flower("#e0533f"), flower_yellowA: () => flower("#f2cd45"), flower_purpleA: () => flower("#9a63c4"),
  grass_large: () => grass(7, 0.42), grass: () => grass(5, 0.3), // ROUND4: was 11x0.7 / 7x0.45 saturated spike fans
  lily_large: lily, lantern, cart,
  "stall-red": () => stall("#c8553d"), "stall-green": () => stall("#5b9a59"), "stall-bench": bench, windmill, canoe,
  barrel, "crate-apples": () => crate("#d9573f"), "crate-bread": () => crate("#e0aa62"),
  "sack-grain": () => sack("#c9b18c"), "sack-flour": () => sack("#e8dcc2"), bucket, churn,
  "flowerpot-red": () => flowerpot("#e0533f"), "flowerpot-pink": () => flowerpot("#e88bb0"),
  "watering-can": wateringCan, broom, stool, "basket-stone": () => basket("#a8a49c"),
  "basket-apple": () => basket("#d9573f"), "stone-pile": stonePile, "log-pile": logPile,
  "hay-bale": hayBale, "rug-red": () => rug("#a8433a", "#7a3b2e"), "rug-blue": () => rug("#3f5a72", "#2e4a5e"),
  puddle, "leaf-pile": leafPile, "fence-low": fenceLow,
  "pigeon-grey": () => pigeon("#8d99ae", "#5d7a8c"), "pigeon-white": () => pigeon("#e8e2d2", "#b9c2c9"),
  "pigeon-brown": () => pigeon("#a87a5a", "#7a5a44"),
  "villager-woman": () => villager("#7a6a7e", true, "#5a5148"),
  "villager-man": () => villager("#5d6a72", false, "#4a4238"),
  "villager-elder": () => villager("#6a7256", true, "#8a7350"),
};

/** the prop kit, built once (synchronous; wrapped in a Promise by loadKit so callers stay the same) */
export const makeKit = (): Kit => Object.fromEntries(Object.entries(BUILDERS).map(([n, f]) => [n, f()]));
