// Eratosthenes — 2D flat props/accessories (Ustad Ji reference, 2026-12-12).
// Same look as char2d-core: flat saturated ShapeGeometry cards in the local XY
// plane (front = +Z), har shape par MOTI near-black outline (flatShape ka
// scaled ink copy), simple bold silhouettes jo wide shot mein bhi parhe jayein.
//
// Origin = GRIP POINT: woh jagah jahan haath pakarta hai. Caller prop group ko
// seedha hand/limb-end group par attach kar de; rotation caller ke zimme hai.
// Sizes ~0.35-0.55 m (character ~3.5 head-heights ke hisaab se), sirf
// spearShield ka neza grip se ~1.1 m oopar jata hai. Har kind ke exact
// bounding size neeche makeProp ke comment mein likhe hain.
// Detail layering: base card z=0, details z=+0.016 ke steps par (har detail ki
// apni ink outline us se 0.012 peeche rehti hai, base fill se takrati nahi).
import * as THREE from "three";
import { flatShape, flatCircle, flatRect, roundedTrap, circleShape, INK2D } from "./char2d-core";

// ------------------------------------------------------------- palette
// paint.ts ke ancient-Mediterranean albedos se milte hue on-screen targets.
const PAPYRUS = "#f2dfae";
const PAPYRUS_D = "#dcbd7e";
const WOOD = "#8a5a33";
const WOOD_D = "#5f3d22";
const TERRA = "#c45a34";
const TERRA_D = "#9c3f22";
const LAPIS = "#2c5cb4";
const TEAL = "#159aa8";
const GOLD = "#eab53e";
const GOLD_D = "#c78f24";
const BRONZE = "#b08d4f";
const RED = "#c93a3a";
const CREAM = "#f7ecd2";
const ROPE = "#c9a35f";
const LEAF = "#3a9e52";
const OL = 0.014; // prop outline thickness (moti, reference jaisi)
const DZ = 0.016; // detail z step

type Pt = [number, number];

/** Polygon shape from points (tapered shafts, blades, qalam...). */
function poly(pts: Pt[]): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}

/** Flat ring (annulus) centred on origin — handles, astrolabe rings, rope loop. */
function ring(rx: number, ry: number, thick: number): THREE.Shape {
  const s = circleShape(rx, ry);
  const hole = new THREE.Path();
  hole.absellipse(0, 0, Math.max(0.005, rx - thick), Math.max(0.005, ry - thick), 0, Math.PI * 2, true, 0);
  s.holes.push(hole);
  return s;
}

/** Half-ring band (bucket/basket handle, pot ear) — arc from a0..a1 radians. */
function arcBand(r: number, thick: number, a0: number, a1: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(0, 0, r, a0, a1, false);
  s.absarc(0, 0, r - thick, a1, a0, true);
  s.closePath();
  return s;
}

/** Writing lines on papyrus: chhoti ink dashes, outline-free. */
function scriptLines(g: THREE.Group, x: number, yTop: number, w: number, rows: number, z: number) {
  for (let i = 0; i < rows; i++) {
    const y = yTop - i * 0.045;
    const lw = w * (i % 3 === 2 ? 0.62 : 0.92);
    flatRect(g, i === 0 ? RED : "#4a3421", lw, 0.016, x - (w - lw) / 2, y, z, 0, 0);
  }
}

// ------------------------------------------------------------------ kinds
// scroll: horizontal rolled papyrus, grip = centre (tie band par haath).
function scroll(g: THREE.Group) {
  flatRect(g, PAPYRUS, 0.42, 0.15, 0, 0, 0, 0, OL); // sheet body
  for (const s of [-1, 1]) { // rolled ends
    flatCircle(g, PAPYRUS_D, 0.062, 0.088, s * 0.21, 0, DZ, OL);
    flatCircle(g, CREAM, 0.034, 0.052, s * 0.21, 0, DZ * 2, 0.008);
    flatCircle(g, WOOD_D, 0.014, 0.02, s * 0.21, 0, DZ * 3, 0); // dowel core
  }
  scriptLines(g, 0, 0.035, 0.26, 2, DZ);
  flatRect(g, RED, 0.045, 0.17, 0, 0, DZ * 2, 0, 0.008); // tie band = grip
  flatCircle(g, GOLD, 0.026, 0.026, 0, 0, DZ * 3, 0.008); // seal
}

// tablet: papyrus sheet on wooden board + qalam, grip = bottom-centre edge.
function tablet(g: THREE.Group) {
  flatRect(g, WOOD, 0.38, 0.46, -0.03, 0.25, 0, 0, OL); // board
  flatRect(g, PAPYRUS, 0.33, 0.41, -0.03, 0.25, DZ, 0, 0.01); // sheet
  scriptLines(g, -0.03, 0.42, 0.24, 6, DZ * 2);
  flatCircle(g, RED, 0.028, 0.028, 0.075, 0.1, DZ * 2, 0.007); // wax seal
  // qalam: tapered reed pen diagonal, nib neeche-left, grip ke paas se guzarta
  const q = flatShape(g, poly([[-0.012, -0.19], [0.012, -0.19], [0.007, 0.16], [0, 0.21], [-0.007, 0.16]]),
    WOOD_D, { outline: 0.009, z: DZ * 3 });
  q.position.set(0.17, 0.22, DZ * 3); q.rotation.z = -0.5;
  const nib = flatShape(g, poly([[-0.011, 0], [0.011, 0], [0, -0.05]]), INK2D, { outline: 0, z: DZ * 4 });
  nib.position.set(0.17 - Math.sin(0.5) * -0.19 * -1, 0.22 - Math.cos(0.5) * 0.19, DZ * 4);
  nib.rotation.z = -0.5;
  flatRect(g, GOLD, 0.03, 0.035, 0.17 + Math.sin(0.5) * 0.13, 0.22 + Math.cos(0.5) * 0.13, DZ * 4, -0.5, 0.006);
}

// scrollBundle: teen scrolls fan mein, grip = neeche bandhi hui jagah.
function scrollBundle(g: THREE.Group) {
  const specs: [number, string, number][] = [[-0.3, PAPYRUS_D, 0.4], [0.3, "#e6cd92", 0.4], [0, PAPYRUS, 0.46]];
  for (const [rot, col, len] of specs) {
    const sub = new THREE.Group();
    sub.rotation.z = rot;
    g.add(sub);
    flatRect(sub, col, 0.11, len, 0, len / 2 + 0.02, 0, 0, OL);
    flatCircle(sub, CREAM, 0.055, 0.032, 0, len + 0.02, DZ, 0.009); // roll top
    flatCircle(sub, WOOD_D, 0.016, 0.012, 0, len + 0.02, DZ * 2, 0);
    flatRect(sub, RED, 0.115, 0.035, 0, len * 0.62, DZ, 0, 0); // band
  }
  flatRect(g, WOOD_D, 0.17, 0.07, 0, 0.045, DZ * 2, 0, 0.01); // binding = grip
  flatCircle(g, GOLD, 0.024, 0.024, 0, 0.045, DZ * 3, 0.007);
}

// staff: charwaha lathi, oopar crook, rassi lapeti + latka loop; grip = origin.
function staff(g: THREE.Group) {
  const shaft = flatShape(g, poly([[-0.021, -0.16], [0.021, -0.16], [0.017, 0.28], [-0.017, 0.28]]),
    WOOD, { outline: OL, z: 0 });
  shaft.name = "staffShaft";
  const crook = flatShape(g, arcBand(0.078, 0.036, -0.4, Math.PI * 1.05), WOOD, { outline: OL, z: 0 });
  crook.position.set(0.078, 0.28, 0);
  flatCircle(g, WOOD_D, 0.026, 0.026, 0, -0.16, DZ, 0.008); // butt cap
  for (let i = 0; i < 4; i++) // rassi wraps grip ke oopar
    flatRect(g, ROPE, 0.055, 0.024, 0, 0.05 + i * 0.045, DZ, i % 2 ? 0.35 : -0.35, 0.006);
  const loop = flatShape(g, ring(0.055, 0.085, 0.02), ROPE, { outline: 0.008, z: DZ });
  loop.position.set(0.075, 0.1, DZ); loop.rotation.z = 0.25; // latki rassi
  flatCircle(g, RED, 0.02, 0.032, 0.1, -0.005, DZ * 2, 0.007); // tassel
}

// pot: mitti ka ghara/amphora, grip = gardan (neck) par haath.
function pot(g: THREE.Group) {
  for (const s of [-1, 1]) { // kaan (handles) body ke peeche se jhankte
    const ear = flatShape(g, arcBand(0.085, 0.03, s > 0 ? -1.25 : Math.PI - 1.9, s > 0 ? 1.25 : Math.PI + 1.9),
      TERRA_D, { outline: 0.01, z: -DZ });
    ear.position.set(s * 0.13, -0.1, -DZ);
  }
  const body = new THREE.Shape(); // belly silhouette, rim oopar, base neeche
  body.moveTo(-0.075, 0.07);
  body.lineTo(0.075, 0.07);
  body.quadraticCurveTo(0.07, 0.0, 0.1, -0.05);
  body.bezierCurveTo(0.19, -0.12, 0.185, -0.3, 0.1, -0.37);
  body.quadraticCurveTo(0.05, -0.4, -0.05, -0.4);
  body.quadraticCurveTo(-0.1, -0.37, -0.1, -0.37);
  body.bezierCurveTo(-0.185, -0.3, -0.19, -0.12, -0.1, -0.05);
  body.quadraticCurveTo(-0.07, 0.0, -0.075, 0.07);
  flatShape(g, body, TERRA, { outline: OL, z: 0 });
  flatRect(g, TERRA_D, 0.17, 0.045, 0, 0.075, DZ, 0, 0.009); // rim lip
  flatCircle(g, "#5a2c18", 0.062, 0.018, 0, 0.082, DZ * 2, 0); // munh (dark opening)
  flatRect(g, TEAL, 0.3, 0.04, 0, -0.17, DZ, 0, 0); // painted band
  flatRect(g, CREAM, 0.26, 0.022, 0, -0.235, DZ, 0, 0);
  for (let i = -2; i <= 2; i++) // band par zigzag dots
    flatCircle(g, GOLD, 0.016, 0.016, i * 0.055, -0.17, DZ * 2, 0);
  flatCircle(g, "#e08a5a", 0.035, 0.09, -0.1, -0.2, DZ, 0); // highlight
}

// basket: phalon ki tokri, grip = handle ka sab se oopar wala point.
function basket(g: THREE.Group) {
  const handle = flatShape(g, arcBand(0.19, 0.032, 0, Math.PI), WOOD_D, { outline: 0.01, z: -DZ });
  handle.position.set(0, -0.21, -DZ); // apex = origin (grip)
  const fruit: [number, number, number, string][] = [
    [-0.15, -0.2, 0.055, RED], [-0.05, -0.16, 0.06, "#f28c28"], [0.06, -0.17, 0.058, "#e8b93e"],
    [0.16, -0.2, 0.052, LEAF], [0.0, -0.22, 0.055, "#d94f70"],
  ];
  for (const [x, y, r, c] of fruit) {
    flatCircle(g, c, r, r * 0.95, x, y, 0, 0.011);
    flatCircle(g, "#ffffff", r * 0.28, r * 0.2, x - r * 0.35, y + r * 0.4, DZ, 0);
  }
  for (let i = 0; i < 6; i++) // angoor ka guchha side par
    flatCircle(g, "#7a4fa3", 0.026, 0.026, 0.19 + (i % 2) * 0.04 - 0.02, -0.16 - Math.floor(i / 2) * 0.042, DZ, 0.007);
  const leaf = flatShape(g, poly([[0, 0], [0.07, 0.035], [0.1, 0.0], [0.04, -0.03]]), LEAF, { outline: 0.008, z: DZ });
  leaf.position.set(-0.06, -0.1, DZ); leaf.rotation.z = 0.4;
  const tub = flatShape(g, roundedTrap(0.46, 0.32, 0.26, 0.05), "#b9824e", { outline: OL, z: DZ * 2 });
  tub.position.set(0, -0.35, DZ * 2);
  for (let i = 0; i < 3; i++) // bunai (weave) horizontal bands
    flatRect(g, i % 2 ? "#9c6a38" : ROPE, 0.44 - i * 0.045, 0.032, 0, -0.27 - i * 0.075, DZ * 3, 0, 0);
  for (let i = -3; i <= 3; i++) // vertical stakes
    flatRect(g, WOOD_D, 0.018, 0.22, i * 0.058, -0.35, DZ * 3, i * 0.06, 0);
  flatRect(g, WOOD_D, 0.48, 0.04, 0, -0.225, DZ * 4, 0, 0.008); // rim
}

// stick: naapne wali lakdi (gnomon stick), grip = neeche wala teesra hissa.
function stick(g: THREE.Group) {
  flatShape(g, poly([[-0.026, -0.11], [0.026, -0.11], [0.02, 0.33], [-0.02, 0.33]]), WOOD, { outline: OL, z: 0 });
  flatShape(g, poly([[-0.026, -0.11], [0.026, -0.11], [0, -0.165]]), WOOD_D, { outline: 0.009, z: 0 }); // nok
  flatRect(g, GOLD, 0.062, 0.045, 0, 0.34, DZ, 0, 0.009); // flat top cap (saaya yahin se)
  for (let i = 0; i < 5; i++) // naap ke nishan: baari baari laal/safed patti
    flatRect(g, i % 2 ? CREAM : RED, 0.052, 0.03, 0, 0.255 - i * 0.075, DZ, 0, 0);
  flatRect(g, ROPE, 0.06, 0.05, 0, 0, DZ, 0, 0.007); // grip wrap
}

// spearShield: dhaaal saamne, neza side par grip se ~1.1 m oopar. Grip = neze ki shaft.
function spearShield(g: THREE.Group) {
  // neza peeche-wali layer par, shield uske saamne overlap karta hai
  flatShape(g, poly([[0.225, -0.34], [0.262, -0.34], [0.256, 0.88], [0.231, 0.88]]), WOOD_D, { outline: 0.011, z: -DZ });
  const blade = flatShape(g, poly([[0.243, 1.1], [0.285, 0.95], [0.262, 0.86], [0.225, 0.86], [0.202, 0.95]]),
    "#cfd8e3", { outline: OL, z: -DZ });
  blade.name = "spearBlade";
  flatRect(g, GOLD, 0.055, 0.04, 0.243, 0.86, 0, 0, 0.007); // socket collar
  flatRect(g, RED, 0.05, 0.09, 0.243, 0.74, 0, 0.12, 0.007); // tassel band
  flatCircle(g, BRONZE, 0.028, 0.028, 0.243, -0.36, 0, 0.008); // butt spike ball
  // dhaaal: gol, lapis + bronze rim + beech ka boss + sooraj ki kirnein
  flatCircle(g, BRONZE, 0.26, 0.27, -0.06, -0.02, 0, OL);
  flatCircle(g, LAPIS, 0.215, 0.225, -0.06, -0.02, DZ, 0.01);
  flatCircle(g, TEAL, 0.15, 0.158, -0.06, -0.02, DZ * 2, 0.008);
  for (let i = 0; i < 8; i++) { // kirnein (rays) boss ke gird
    const a = (i / 8) * Math.PI * 2;
    flatRect(g, GOLD, 0.028, 0.085, -0.06 + Math.cos(a) * 0.115, -0.02 + Math.sin(a) * 0.12, DZ * 3, a - Math.PI / 2, 0);
  }
  flatCircle(g, GOLD, 0.062, 0.062, -0.06, -0.02, DZ * 4, 0.01); // boss
  flatCircle(g, "#fff3c4", 0.022, 0.022, -0.085, 0.005, DZ * 5, 0);
  for (let i = 0; i < 10; i++) { // rim rivets
    const a = (i / 10) * Math.PI * 2 + 0.31;
    flatCircle(g, GOLD_D, 0.014, 0.014, -0.06 + Math.cos(a) * 0.237, -0.02 + Math.sin(a) * 0.247, DZ, 0);
  }
}

// jarShoulder: kandhe par uthaya bada ghara, grip = base ke neeche haath ki jagah.
function jarShoulder(g: THREE.Group) {
  for (const s of [-1, 1]) {
    const ear = flatShape(g, arcBand(0.075, 0.028, s > 0 ? -1.2 : Math.PI - 1.94, s > 0 ? 1.2 : Math.PI + 1.94),
      TEAL, { outline: 0.01, z: -DZ });
    ear.position.set(s * 0.105, 0.36, -DZ);
  }
  const body = new THREE.Shape();
  body.moveTo(-0.065, 0.47);
  body.lineTo(0.065, 0.47);
  body.quadraticCurveTo(0.06, 0.38, 0.12, 0.32);
  body.bezierCurveTo(0.21, 0.24, 0.2, 0.06, 0.11, 0.02);
  body.quadraticCurveTo(0.05, -0.005, -0.05, -0.005);
  body.quadraticCurveTo(-0.11, 0.02, -0.11, 0.02);
  body.bezierCurveTo(-0.2, 0.06, -0.21, 0.24, -0.12, 0.32);
  body.quadraticCurveTo(-0.06, 0.38, -0.065, 0.47);
  flatShape(g, body, "#2e8f9e", { outline: OL, z: 0 }); // glazed teal
  flatRect(g, LAPIS, 0.155, 0.045, 0, 0.48, DZ, 0, 0.009); // rim
  flatCircle(g, "#0d4a5c", 0.055, 0.016, 0, 0.487, DZ * 2, 0); // paani
  flatRect(g, CREAM, 0.34, 0.038, 0, 0.2, DZ, 0, 0); // painted bands
  flatRect(g, GOLD, 0.36, 0.026, 0, 0.145, DZ, 0, 0);
  for (let i = -2; i <= 2; i++)
    flatCircle(g, LAPIS, 0.017, 0.017, i * 0.06, 0.2, DZ * 2, 0);
  flatCircle(g, "#7fd4e0", 0.04, 0.11, -0.11, 0.18, DZ, 0); // glaze shine
}

// sack: sikkon ki theli, grip = bandhi gardan, sunehre sikke munh se girte hue.
function sack(g: THREE.Group) {
  const body = new THREE.Shape(); // phula hua bora, gardan oopar tang
  body.moveTo(-0.045, 0.02);
  body.bezierCurveTo(-0.16, -0.04, -0.21, -0.16, -0.19, -0.28);
  body.bezierCurveTo(-0.17, -0.38, -0.08, -0.42, 0, -0.42);
  body.bezierCurveTo(0.08, -0.42, 0.17, -0.38, 0.19, -0.28);
  body.bezierCurveTo(0.21, -0.16, 0.16, -0.04, 0.045, 0.02);
  body.closePath();
  flatShape(g, body, "#a97c50", { outline: OL, z: 0 });
  const knot = flatShape(g, poly([[-0.05, 0.0], [-0.085, 0.08], [-0.02, 0.06], [0.0, 0.095],
    [0.03, 0.06], [0.085, 0.08], [0.05, 0.0]]), "#8f653c", { outline: 0.011, z: DZ });
  knot.name = "sackKnot";
  flatRect(g, RED, 0.13, 0.04, 0, 0.0, DZ * 2, 0, 0.008); // rassi band = grip
  flatCircle(g, GOLD, 0.075, 0.075, 0, -0.24, DZ, 0.01); // bada sikka stamp
  flatCircle(g, GOLD_D, 0.052, 0.052, 0, -0.24, DZ * 2, 0);
  flatCircle(g, GOLD, 0.03, 0.03, 0, -0.24, DZ * 3, 0);
  const coins: [number, number, number][] = [[0.13, 0.06, 0.032], [0.19, -0.03, 0.028], [0.16, -0.14, 0.024], [-0.12, 0.05, 0.026]];
  for (const [x, y, r] of coins) { // girte sikke
    flatCircle(g, GOLD, r, r, x, y, DZ * 2, 0.008);
    flatCircle(g, "#fff3c4", r * 0.35, r * 0.35, x - r * 0.3, y + r * 0.3, DZ * 3, 0);
  }
  flatRect(g, "#8f653c", 0.09, 0.07, -0.11, -0.36, DZ, 0.25, 0); // patch
}

// bucket: lakdi ki balti, grip = handle ka apex, andar paani jhalakta.
function bucket(g: THREE.Group) {
  const handle = flatShape(g, arcBand(0.17, 0.03, 0, Math.PI), WOOD_D, { outline: 0.01, z: -DZ });
  handle.position.set(0, -0.18, -DZ); // apex = origin (grip)
  const tub = flatShape(g, roundedTrap(0.38, 0.29, 0.3, 0.04), WOOD, { outline: OL, z: 0 });
  tub.position.set(0, -0.34, 0);
  for (let i = -2; i <= 2; i++) // takhte (planks)
    flatRect(g, i % 2 ? "#7a4e2a" : "#96683c", 0.062, 0.27, i * 0.068, -0.34, DZ, i * 0.05, 0);
  flatCircle(g, TEAL, 0.165, 0.038, 0, -0.195, DZ * 2, 0.009); // paani ki satah
  flatCircle(g, "#aee6f2", 0.07, 0.014, -0.04, -0.19, DZ * 3, 0);
  for (const y of [-0.26, -0.44]) // lohe ke band
    flatRect(g, "#4a4a55", y === -0.26 ? 0.375 : 0.325, 0.035, 0, y, DZ * 2, 0, 0);
  for (const s of [-1, 1]) // handle ke kaan
    flatCircle(g, "#4a4a55", 0.026, 0.026, s * 0.17, -0.2, DZ * 3, 0.007);
}

// astrolabe: peetal ka aala, grip = oopar wala latkane ka chhalla.
function astrolabe(g: THREE.Group) {
  const hang = flatShape(g, ring(0.045, 0.055, 0.018), BRONZE, { outline: 0.009, z: 0 });
  hang.position.set(0, -0.045, 0); // chhalla ka oopar = origin (grip)
  flatShape(g, poly([[-0.035, -0.16], [0.035, -0.16], [0.012, -0.085], [-0.012, -0.085]]),
    BRONZE, { outline: 0.009, z: 0 }); // throne (takht)
  const cy = -0.315; // disc centre
  flatCircle(g, BRONZE, 0.19, 0.19, 0, cy, 0, OL); // outer plate
  flatCircle(g, CREAM, 0.16, 0.16, 0, cy, DZ, 0.009); // face
  const r1 = flatShape(g, ring(0.135, 0.135, 0.014), GOLD_D, { outline: 0, z: DZ * 2 });
  r1.position.set(0, cy, DZ * 2);
  const r2 = flatShape(g, ring(0.095, 0.095, 0.012), LAPIS, { outline: 0, z: DZ * 2 });
  r2.position.set(0, cy, DZ * 2);
  const r3 = flatShape(g, ring(0.055, 0.055, 0.011), TEAL, { outline: 0, z: DZ * 2 });
  r3.position.set(0, cy, DZ * 2);
  for (let i = 0; i < 12; i++) { // degree ticks rim par
    const a = (i / 12) * Math.PI * 2;
    flatRect(g, INK2D, 0.012, i % 3 === 0 ? 0.045 : 0.026,
      Math.cos(a) * 0.144, cy + Math.sin(a) * 0.144, DZ * 2, a - Math.PI / 2, 0);
  }
  const stars: [number, number][] = [[-0.09, 0.06], [0.07, 0.1], [0.11, -0.05], [-0.05, -0.11], [0.02, 0.03]];
  for (const [x, y] of stars) flatCircle(g, GOLD_D, 0.013, 0.013, x, cy + y, DZ * 3, 0);
  const bar = flatRect(g, WOOD_D, 0.34, 0.032, 0, cy, DZ * 4, 0.6, 0.008); // alidade
  bar.name = "alidade";
  for (const s of [-1, 1]) // nishana bandhne ke suraakh wale sire
    flatCircle(g, GOLD, 0.024, 0.024, s * Math.cos(0.6) * 0.155, cy + s * Math.sin(0.6) * 0.155, DZ * 5, 0.007);
  flatCircle(g, RED, 0.028, 0.028, 0, cy, DZ * 6, 0.008); // centre pin
}

// ------------------------------------------------------------------- main
const BUILDERS: Record<string, (g: THREE.Group) => void> = {
  scroll, tablet, scrollBundle, staff, pot, basket, stick,
  spearShield, jarShoulder, sack, bucket, astrolabe,
};

/**
 * Flat 2D prop bana kar do. Origin = grip point (haath wahan pakarta hai),
 * front = +Z. Approx bounding sizes (W x H, outline samet):
 * scroll .57x.20, tablet .53x.49, scrollBundle .40x.54, staff .21x.57,
 * pot .45x.52, basket .50x.48, stick .08x.55, spearShield .63x1.51
 * (neza grip se 1.11 oopar, .40 neeche), jarShoulder .39x.53,
 * sack .43x.54, bucket .41x.50, astrolabe .41x.54.
 * Unknown kind par wazeh error throw hota hai (guard).
 */
export function makeProp(kind: string): THREE.Group {
  const build = BUILDERS[kind];
  if (!build) {
    throw new Error(
      `makeProp: unknown prop kind "${kind}". Valid kinds: ${Object.keys(BUILDERS).join(", ")}`,
    );
  }
  const g = new THREE.Group();
  g.name = `prop-${kind}`;
  build(g);
  return g;
}
