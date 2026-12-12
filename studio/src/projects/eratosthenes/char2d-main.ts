// char2d-main.ts — HERO + MAIN CAST costumes (2D flat style, Task 2/6)
//
// Reference style (1000844945_0_q64p.jpg .. 1000844939_6_s6py.jpg):
// bara gol safed chehra, moti kaali outline, flat costume torso
// (trapezoid / A-line silhouette), stick limbs (core sambhalta hai),
// pehchan cap / accessories / hair silhouette se. Har costume bilkul
// unique flat shapes — koi shared torso template nahi.
//
// Core API (char2d-core, parallel ban raha hai) — assumed signatures:
//   flatShape(parent, shape: THREE.Shape, color, z)      -> Object3D (ink outline ke saath)
//   flatCircle(parent, radius, color, x, y, z)           -> Object3D
//   flatRect(parent, w, h, color, x, y, z, rotation?)    -> Object3D
//   roundedTrap(topW, bottomW, height, radius)           -> THREE.Shape (centred)
//   circleShape(radius)                                  -> THREE.Shape (centred)
//   INK2D                                                -> ink colour
//
// Coordinate contract:
//   torso group origin = torso centre, w = torso width, h = torso height.
//   head  group origin = chehre ka centre. Head radius alag se nahi milta,
//   is liye reference proportions se headR ~= 0.58 * w mana gaya hai
//   (sar torso se thoda chauda). Baal/daarhi isi R ke hisaab se hain.
//   Z-order: peeche wale baal/veil z < 0 (face disc ke peeche), fringe /
//   band / daarhi z > 0 lekin geometry aisi ke face features dhakein nahi:
//   fringe brows se oopar rukta hai, daarhi ka oopari kinara munh se
//   neeche hai (munh daarhi ke oopar saaf dikhta hai), side strands
//   gaalon ke bahar rehte hain.

import * as THREE from "three";
import {
  flatShape,
  flatCircle,
  flatRect,
  roundedTrap,
  circleShape,
  INK2D,
} from "./char2d-core";

export type CostumeFn = (
  torso: THREE.Group,
  head: THREE.Group,
  w: number,
  h: number,
) => void;

// ---------------------------------------------------------------- palette
const GOLD = "#f2b234";
const GOLD_DARK = "#c9821e";
const CREAM = "#fff3d6";
const BEARD_WHITE = "#f7f2e4";
const BEARD_SHADE = "#ddd3ba";

// ---------------------------------------------------------------- helpers
type Pt = [number, number];

function poly(pts: Pt[]): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}

/** Shape ko parent mein daalo; x/y/rot sirf centred shapes ke liye. */
function put(
  parent: THREE.Group,
  shape: THREE.Shape,
  color: string | number,
  z: number,
  x = 0,
  y = 0,
  rot = 0,
): THREE.Object3D {
  const m = flatShape(parent, shape, String(color), { z }) as THREE.Object3D;
  if (x !== 0 || y !== 0) m.position.set(x, y, z);
  if (rot !== 0) m.rotation.z = rot;
  return m;
}

function disc(
  parent: THREE.Group,
  r: number,
  color: string | number,
  x: number,
  y: number,
  z: number,
): THREE.Object3D {
  const m = flatCircle(parent, String(color), r, r, x, y, z) as THREE.Object3D;
  m.position.set(x, y, z);
  return m;
}

function bar(
  parent: THREE.Group,
  bw: number,
  bh: number,
  color: string | number,
  x: number,
  y: number,
  z: number,
  rot = 0,
): THREE.Object3D {
  const m = flatRect(parent, String(color), bw, bh, x, y, z, rot) as THREE.Object3D;
  m.position.set(x, y, z);
  m.rotation.z = rot;
  return m;
}

/** 4-point sparkle star, centred, radius r. */
function sparkle(r: number): THREE.Shape {
  const q = r * 0.22;
  return poly([
    [0, r], [q, q], [r, 0], [q, -q],
    [0, -r], [-q, -q], [-r, 0], [-q, q],
  ]);
}

/** Pointed leaf, centred, tip +Y ki taraf, lambai len. */
function leaf(len: number, wid: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, len / 2);
  s.quadraticCurveTo(wid / 2, len * 0.12, 0, -len / 2);
  s.quadraticCurveTo(-wid / 2, len * 0.12, 0, len / 2);
  return s;
}

/** Crescent moon, centred, radius r, khula hissa daayein taraf. */
function crescent(r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(0, 0, r, Math.PI * 0.42, Math.PI * 1.58, false);
  s.absarc(r * 0.52, 0, r * 0.82, Math.PI * 1.45, Math.PI * 0.55, true);
  s.closePath();
  return s;
}

/** Diagonal sash jo torso silhouette ke andar kata hua lage (parallelogram). */
function sashPoly(
  w: number,
  h: number,
  yTop: number,
  thick: number,
  slope: number,
): THREE.Shape {
  // slope: daayein jaate hue y kitna girta hai (per unit x)
  const xl = -w * 0.42;
  const xr = w * 0.42;
  const yl = yTop + slope * (w * 0.42);
  const yr = yTop - slope * (w * 0.42);
  return poly([
    [xl, yl],
    [xr, yr],
    [xr, yr - thick],
    [xl, yl - thick],
  ]);
}

// ================================================================ HERO
// Eratosthenes: safed lambi daarhi, neela robe, sunehri trim + sash,
// laurel wreath, ganja sar + safed side-baal.
export const heroCostume: CostumeFn = (torso, head, w, h) => {
  const R = w * 0.58; // head radius (reference proportion)
  const z = w * 0.02;

  // ---- torso: chauda trapezoid robe, gehra neela
  put(torso, roundedTrap(w * 0.8, w * 1.04, h, w * 0.14), "#2456c8", 0);
  // robe ki fold lines (gehra neela, patli)
  bar(torso, w * 0.045, h * 0.62, "#1a3f96", -w * 0.3, -h * 0.14, z, 0.06);
  bar(torso, w * 0.045, h * 0.55, "#1a3f96", w * 0.33, -h * 0.18, z, -0.05);
  bar(torso, w * 0.04, h * 0.4, "#1a3f96", w * 0.08, -h * 0.26, z, 0.03);

  // ---- gale ka V: cream inner tunic + sunehri trim dono taraf
  put(
    torso,
    poly([
      [-w * 0.2, h * 0.5],
      [w * 0.2, h * 0.5],
      [0, h * 0.08],
    ]),
    CREAM,
    z * 2,
  );
  bar(torso, w * 0.07, h * 0.46, GOLD, -w * 0.105, h * 0.29, z * 3, 0.42);
  bar(torso, w * 0.07, h * 0.46, GOLD, w * 0.105, h * 0.29, z * 3, -0.42);

  // ---- sunehra diagonal sash (baayein kandhe se daayein kamar tak)
  put(torso, sashPoly(w, h, h * 0.18, h * 0.16, 0.5), GOLD, z * 4);
  put(torso, sashPoly(w, h, h * 0.18, h * 0.045, 0.5), GOLD_DARK, z * 5);
  // sash par gol brooch (daayein taraf, daarhi se bahar)
  disc(torso, w * 0.085, GOLD_DARK, w * 0.34, -h * 0.04, z * 6);
  disc(torso, w * 0.05, "#12a5a0", w * 0.34, -h * 0.04, z * 7);

  // ---- hem ki sunehri patti + chhote naksh
  bar(torso, w * 0.98, h * 0.07, GOLD, 0, -h * 0.44, z * 2);
  for (const fx of [-0.36, -0.18, 0, 0.18, 0.36]) {
    disc(torso, w * 0.028, "#2456c8", w * fx, -h * 0.44, z * 3);
  }
  // kandhon par robe ke flap (sleeve caps)
  disc(torso, w * 0.16, "#1d47a8", -w * 0.42, h * 0.4, z);
  disc(torso, w * 0.16, "#1d47a8", w * 0.42, h * 0.4, z);

  // ---- daarhi: lambi nok-daar, lehardaar kinare.
  // Oopari kinara munh (takreeban -0.35R) se neeche -0.55R par dip karta
  // hai, gaalon ke paas -0.18R tak oopar — munh hamesha saaf dikhega.
  const beard = new THREE.Shape();
  beard.moveTo(-R * 0.92, -R * 0.18);
  beard.quadraticCurveTo(-R * 0.55, -R * 0.62, 0, -R * 0.56); // munh ke neeche dip
  beard.quadraticCurveTo(R * 0.55, -R * 0.62, R * 0.92, -R * 0.18);
  beard.quadraticCurveTo(R * 1.02, -R * 0.75, R * 0.78, -R * 1.05);
  beard.quadraticCurveTo(R * 0.95, -R * 1.35, R * 0.55, -R * 1.55);
  beard.quadraticCurveTo(R * 0.62, -R * 1.85, 0, -R * 2.15); // nok
  beard.quadraticCurveTo(-R * 0.62, -R * 1.85, -R * 0.55, -R * 1.55);
  beard.quadraticCurveTo(-R * 0.95, -R * 1.35, -R * 0.78, -R * 1.05);
  beard.quadraticCurveTo(-R * 1.02, -R * 0.75, -R * 0.92, -R * 0.18);
  put(head, beard, BEARD_WHITE, z * 2);
  // daarhi ki laton ki lakeerein (halki grey, munh se door)
  bar(head, R * 0.07, R * 0.85, BEARD_SHADE, -R * 0.38, -R * 1.25, z * 3, 0.1);
  bar(head, R * 0.07, R * 1.0, BEARD_SHADE, R * 0.05, -R * 1.35, z * 3, -0.04);
  bar(head, R * 0.07, R * 0.8, BEARD_SHADE, R * 0.45, -R * 1.2, z * 3, -0.12);
  // moonchh ke do pankh — munh ke konon ke bahar, munh dhakta nahi
  put(head, leaf(R * 0.52, R * 0.2), BEARD_WHITE, z * 3, -R * 0.34, -R * 0.44, 1.25);
  put(head, leaf(R * 0.52, R * 0.2), BEARD_WHITE, z * 3, R * 0.34, -R * 0.44, -1.25);

  // ---- safed side-baal (ganja sar, kaanon ke oopar guchhe)
  disc(head, R * 0.3, BEARD_WHITE, -R * 0.94, R * 0.42, z);
  disc(head, R * 0.26, BEARD_WHITE, -R * 0.98, R * 0.05, z);
  disc(head, R * 0.3, BEARD_WHITE, R * 0.94, R * 0.42, z);
  disc(head, R * 0.26, BEARD_WHITE, R * 0.98, R * 0.05, z);

  // ---- laurel wreath: dono taraf patton ki qataar, beech ganja sar khula
  const leafLen = R * 0.52;
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (0.5 - side * (0.16 + i * 0.17)); // oopar se side tak
      const lx = Math.cos(a) * R * 1.04;
      const ly = Math.sin(a) * R * 1.04;
      put(
        head,
        leaf(leafLen, leafLen * 0.42),
        i % 2 === 0 ? "#3f9e4d" : "#2f7d3c",
        z * 4,
        lx,
        ly,
        a - Math.PI / 2 + side * 0.55,
      );
    }
    // sunehri beriyan patton ke beech
    disc(head, R * 0.075, GOLD, side * R * 0.78, R * 0.82, z * 5);
    disc(head, R * 0.075, GOLD, side * R * 1.02, R * 0.38, z * 5);
  }
};

// ================================================================ SCRIBE
// Larka: kaale curls (guchha silhouette), peela tunic, laal sash,
// chhota satchel — hero se bilkul alag pehchan.
export const scribeCostume: CostumeFn = (torso, head, w, h) => {
  const R = w * 0.58;
  const z = w * 0.02;

  // ---- torso: peela tunic, halka trapezoid (hero se seedha/saada)
  put(torso, roundedTrap(w * 0.86, w * 0.98, h, w * 0.12), "#f7c948", 0);
  // kandha caps laal kinari ke saath
  disc(torso, w * 0.17, "#e8a91c", -w * 0.43, h * 0.38, z);
  disc(torso, w * 0.17, "#e8a91c", w * 0.43, h * 0.38, z);
  bar(torso, w * 0.3, h * 0.05, "#d93a2b", -w * 0.43, h * 0.27, z * 2, 0.15);
  bar(torso, w * 0.3, h * 0.05, "#d93a2b", w * 0.43, h * 0.27, z * 2, -0.15);

  // ---- gale ka chhota V, cream
  put(
    torso,
    poly([
      [-w * 0.15, h * 0.5],
      [w * 0.15, h * 0.5],
      [0, h * 0.22],
    ]),
    CREAM,
    z * 2,
  );

  // ---- laal diagonal sash (hero ke ulta rukh: daayein kandha -> baayein kamar)
  put(torso, sashPoly(w, h, h * 0.02, h * 0.15, -0.5), "#d93a2b", z * 3);
  put(torso, sashPoly(w, h, h * 0.02, h * 0.04, -0.5), "#a8231a", z * 4);
  // sash ki gaanth baayein kamar par
  disc(torso, w * 0.09, "#a8231a", -w * 0.38, -h * 0.27, z * 5);
  put(torso, leaf(h * 0.22, w * 0.1), "#d93a2b", z * 4, -w * 0.44, -h * 0.4, 0.35);

  // ---- bhoora kamar-band + hem ki laal patti
  bar(torso, w * 0.94, h * 0.09, "#8a5a2b", 0, -h * 0.3, z * 2);
  disc(torso, w * 0.07, GOLD, 0, -h * 0.3, z * 3);
  bar(torso, w * 0.96, h * 0.06, "#d93a2b", 0, -h * 0.45, z * 2);

  // ---- satchel: daayein koolhe par chhota bhoora thaila + dhakkan
  put(
    torso,
    roundedTrap(w * 0.3, w * 0.34, h * 0.3, w * 0.06),
    "#a06a35",
    z * 4,
    w * 0.32,
    -h * 0.34,
  );
  bar(torso, w * 0.32, h * 0.07, "#7c4f22", w * 0.32, -h * 0.22, z * 5);
  disc(torso, w * 0.04, GOLD, w * 0.32, -h * 0.27, z * 6);

  // ---- kaale curls: gol guchhon ki qataar, fringe brows se oopar
  const curl = "#26202b";
  const curls: Array<[number, number, number]> = [
    // [x/R, y/R, r/R]
    [-0.82, 0.52, 0.3],
    [-0.55, 0.78, 0.34],
    [-0.18, 0.92, 0.36],
    [0.22, 0.92, 0.35],
    [0.58, 0.76, 0.33],
    [0.84, 0.48, 0.29],
    [-0.95, 0.12, 0.26],
    [0.96, 0.1, 0.25],
    [-0.38, 0.66, 0.28],
    [0.4, 0.64, 0.27],
    [0.02, 0.72, 0.3],
  ];
  for (const [cx, cy, cr] of curls) {
    disc(head, R * cr, curl, R * cx, R * cy, z * 2);
  }
  // curls par halki chamak ke chhote gole
  disc(head, R * 0.09, "#4a4157", -R * 0.2, R * 1.02, z * 3);
  disc(head, R * 0.08, "#4a4157", R * 0.55, R * 0.86, z * 3);
  disc(head, R * 0.08, "#4a4157", -R * 0.62, R * 0.82, z * 3);
  // ek shararti cowlick curl sab se oopar
  disc(head, R * 0.17, curl, R * 0.3, R * 1.22, z * 2);
  disc(head, R * 0.1, curl, R * 0.46, R * 1.3, z * 2);
};

// ================================================================ LIBRARIAN
// Aurat: lambay baal peeche tak + sunehri band, jamni robe,
// sunehra kamar-sash, teal jewel.
export const librarianCostume: CostumeFn = (torso, head, w, h) => {
  const R = w * 0.58;
  const z = w * 0.02;
  const HAIR = "#3a2430";
  const HAIR_LIT = "#5c3a4a";

  // ---- torso: jamni A-line robe (neeche khoob phaila hua)
  put(torso, roundedTrap(w * 0.72, w * 1.12, h, w * 0.16), "#7b3fa0", 0);
  // beech ka halka jamni panel
  put(
    torso,
    poly([
      [-w * 0.16, h * 0.5],
      [w * 0.16, h * 0.5],
      [w * 0.3, -h * 0.5],
      [-w * 0.3, -h * 0.5],
    ]),
    "#9a63c4",
    z,
  );
  // panel ki sunehri kinariyan
  bar(torso, w * 0.05, h * 0.98, GOLD, -w * 0.23, 0, z * 2, -0.14);
  bar(torso, w * 0.05, h * 0.98, GOLD, w * 0.23, 0, z * 2, 0.14);
  // kandha caps gehre jamni
  disc(torso, w * 0.15, "#5e2c80", -w * 0.4, h * 0.4, z);
  disc(torso, w * 0.15, "#5e2c80", w * 0.4, h * 0.4, z);

  // ---- gale ki sunehri kinari + teal jewel pendant
  bar(torso, w * 0.44, h * 0.06, GOLD, 0, h * 0.46, z * 3);
  disc(torso, w * 0.09, GOLD, 0, h * 0.3, z * 4);
  disc(torso, w * 0.055, "#12a5a0", 0, h * 0.3, z * 5);

  // ---- sunehra kamar-sash + latakta hua sira
  bar(torso, w * 0.88, h * 0.1, GOLD, 0, -h * 0.08, z * 3);
  bar(torso, w * 0.88, h * 0.03, GOLD_DARK, 0, -h * 0.045, z * 4);
  put(torso, leaf(h * 0.3, w * 0.12), GOLD, z * 3, w * 0.3, -h * 0.28, -0.12);

  // ---- hem par sunehre gole naksh
  for (const fx of [-0.44, -0.3, -0.15, 0, 0.15, 0.3, 0.44]) {
    disc(torso, w * 0.035, GOLD, w * fx, -h * 0.42, z * 2);
  }

  // ---- lambay baal: peeche wala bada mass (face ke peeche, z < 0),
  // kandhon se neeche torso ke kinaron tak latka hua
  const backHair = new THREE.Shape();
  backHair.moveTo(-R * 1.08, R * 0.55);
  backHair.quadraticCurveTo(-R * 1.18, -R * 0.6, -R * 1.0, -R * 1.7);
  backHair.quadraticCurveTo(-R * 0.7, -R * 1.45, -R * 0.45, -R * 1.75);
  backHair.quadraticCurveTo(-R * 0.15, -R * 1.5, R * 0.15, -R * 1.78);
  backHair.quadraticCurveTo(R * 0.45, -R * 1.48, R * 0.72, -R * 1.72);
  backHair.quadraticCurveTo(R * 1.0, -R * 1.45, R * 1.02, -R * 0.6);
  backHair.quadraticCurveTo(R * 1.16, R * 0.5, R * 0.72, R * 0.98);
  backHair.quadraticCurveTo(0, R * 1.32, -R * 0.72, R * 0.98);
  backHair.quadraticCurveTo(-R * 1.02, R * 0.85, -R * 1.08, R * 0.55);
  put(head, backHair, HAIR, -z * 3);

  // ---- saamne wali lattein: gaalon ke bahar, chehra khula
  for (const side of [-1, 1] as const) {
    const strand = new THREE.Shape();
    strand.moveTo(side * R * 0.78, R * 0.72);
    strand.quadraticCurveTo(side * R * 1.12, R * 0.1, side * R * 1.02, -R * 0.85);
    strand.quadraticCurveTo(side * R * 0.98, -R * 1.3, side * R * 0.82, -R * 1.5);
    strand.quadraticCurveTo(side * R * 0.72, -R * 0.9, side * R * 0.74, -R * 0.2);
    strand.quadraticCurveTo(side * R * 0.72, R * 0.4, side * R * 0.78, R * 0.72);
    put(head, strand, HAIR, z * 2);
    // lat par chamak ki lakeer
    bar(head, R * 0.07, R * 1.15, HAIR_LIT, side * R * 0.9, -R * 0.45, z * 3, side * 0.05);
    // sunehra jhumka lat ke bahar jhaankta hua
    disc(head, R * 0.09, GOLD, side * R * 1.1, -R * 0.42, z * 3);
    disc(head, R * 0.055, GOLD_DARK, side * R * 1.1, -R * 0.58, z * 3);
  }

  // ---- oopar ke baal: maathe ke oopar cap, beech ki maang khuli
  const cap = new THREE.Shape();
  cap.moveTo(-R * 0.98, R * 0.42);
  cap.quadraticCurveTo(-R * 0.95, R * 1.15, 0, R * 1.18);
  cap.quadraticCurveTo(R * 0.95, R * 1.15, R * 0.98, R * 0.42);
  cap.quadraticCurveTo(R * 0.55, R * 0.78, 0, R * 0.74); // hairline, brows se oopar
  cap.quadraticCurveTo(-R * 0.55, R * 0.78, -R * 0.98, R * 0.42);
  put(head, cap, HAIR, z * 2);
  bar(head, R * 0.06, R * 0.4, HAIR_LIT, -R * 0.45, R * 0.95, z * 3, 0.5);
  bar(head, R * 0.06, R * 0.4, HAIR_LIT, R * 0.45, R * 0.95, z * 3, -0.5);

  // ---- sunehri band: maathe ke oopar qaus + beech mein teal jewel
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.18 + i * 0.107); // 32°..148°
    bar(
      head,
      R * 0.3,
      R * 0.11,
      GOLD,
      Math.cos(a) * R * 0.97,
      Math.sin(a) * R * 0.97,
      z * 4,
      a - Math.PI / 2,
    );
  }
  disc(head, R * 0.13, GOLD, 0, R * 0.97, z * 5);
  disc(head, R * 0.08, "#12a5a0", 0, R * 0.97, z * 6);
};

// ================================================================ ASTRONOMER
// Boorhi aurat: safed veil + jooda (bun), gehra neela sitara robe,
// chaand-sitare naksh, jamni sash.
export const astronomerCostume: CostumeFn = (torso, head, w, h) => {
  const R = w * 0.58;
  const z = w * 0.02;
  const NAVY = "#1b2a6b";
  const NAVY_LIT = "#2c3f8f";
  const VEIL = "#f2ecdf";
  const VEIL_SHADE = "#d8cdb2";

  // ---- torso: ghanti-numa (bell) gehra neela robe
  const robe = new THREE.Shape();
  robe.moveTo(-w * 0.36, h * 0.5);
  robe.quadraticCurveTo(-w * 0.5, h * 0.05, -w * 0.56, -h * 0.42);
  robe.quadraticCurveTo(-w * 0.56, -h * 0.5, -w * 0.44, -h * 0.5);
  robe.lineTo(w * 0.44, -h * 0.5);
  robe.quadraticCurveTo(w * 0.56, -h * 0.5, w * 0.56, -h * 0.42);
  robe.quadraticCurveTo(w * 0.5, h * 0.05, w * 0.36, h * 0.5);
  robe.quadraticCurveTo(0, h * 0.42, -w * 0.36, h * 0.5);
  put(torso, robe, NAVY, 0);
  // kandha caps halke neele
  disc(torso, w * 0.15, NAVY_LIT, -w * 0.4, h * 0.38, z);
  disc(torso, w * 0.15, NAVY_LIT, w * 0.4, h * 0.38, z);

  // ---- jamni diagonal sash (scribe se ulta, hero jaisa rukh lekin jamni)
  put(torso, sashPoly(w, h, h * 0.16, h * 0.14, 0.5), "#6d3b9e", z * 2);
  put(torso, sashPoly(w, h, h * 0.16, h * 0.035, 0.5), "#4e2875", z * 3);
  // sash par sunehra chaand pin
  put(torso, crescent(w * 0.09), GOLD, z * 4, -w * 0.32, h * 0.22, 0.5);

  // ---- sitare + chaand naksh robe par (sash ke oopar-neeche bikhre)
  const stars: Array<[number, number, number, number, string]> = [
    // [x/w, y/h, r/w, rot, rang]
    [-0.3, 0.36, 0.07, 0.2, GOLD],
    [0.26, 0.4, 0.055, -0.3, CREAM],
    [0.05, 0.34, 0.045, 0.5, GOLD],
    [-0.38, -0.05, 0.06, -0.2, CREAM],
    [0.38, -0.18, 0.07, 0.35, GOLD],
    [-0.18, -0.28, 0.08, 0.1, GOLD],
    [0.16, -0.36, 0.055, -0.45, CREAM],
    [-0.42, -0.38, 0.05, 0.3, GOLD],
    [0.44, 0.08, 0.045, 0, CREAM],
  ];
  for (const [sx, sy, sr, srot, scol] of stars) {
    put(torso, sparkle(w * sr), scol, z * 4, w * sx, h * sy, srot);
  }
  put(torso, crescent(w * 0.11), GOLD, z * 4, w * 0.3, -h * 0.02, -0.4);
  // burj (constellation) ke nuqte + jodti lakeerein, neeche baayein
  const dots: Array<[number, number]> = [
    [-0.34, -0.14],
    [-0.2, -0.2],
    [-0.08, -0.13],
    [0.02, -0.22],
  ];
  for (let i = 0; i < dots.length - 1; i++) {
    const [x1, y1] = dots[i];
    const [x2, y2] = dots[i + 1];
    const mx = ((x1 + x2) / 2) * w;
    const my = ((y1 + y2) / 2) * h;
    const len = Math.hypot((x2 - x1) * w, (y2 - y1) * h);
    const ang = Math.atan2((y2 - y1) * h, (x2 - x1) * w);
    bar(torso, len, w * 0.018, "#8fa3e8", mx, my, z * 3, ang);
  }
  for (const [dx, dy] of dots) {
    disc(torso, w * 0.028, CREAM, w * dx, h * dy, z * 4);
  }
  // hem ki chaandi patti
  bar(torso, w * 1.02, h * 0.05, "#c9d2f2", 0, -h * 0.46, z * 2);

  // ---- veil peeche: safed odhni sar ke peeche kandhon tak (z < 0)
  const veilBack = new THREE.Shape();
  veilBack.moveTo(-R * 1.12, R * 0.5);
  veilBack.quadraticCurveTo(-R * 1.24, -R * 0.7, -R * 1.05, -R * 1.55);
  veilBack.quadraticCurveTo(-R * 0.55, -R * 1.32, 0, -R * 1.58);
  veilBack.quadraticCurveTo(R * 0.55, -R * 1.32, R * 1.05, -R * 1.55);
  veilBack.quadraticCurveTo(R * 1.24, -R * 0.7, R * 1.12, R * 0.5);
  veilBack.quadraticCurveTo(R * 0.8, R * 1.2, 0, R * 1.26);
  veilBack.quadraticCurveTo(-R * 0.8, R * 1.2, -R * 1.12, R * 0.5);
  put(head, veilBack, VEIL, -z * 3);

  // ---- veil ke saamne wale kinare: gaalon ke bahar latke hue
  for (const side of [-1, 1] as const) {
    const drape = new THREE.Shape();
    drape.moveTo(side * R * 0.8, R * 0.78);
    drape.quadraticCurveTo(side * R * 1.16, R * 0.05, side * R * 1.06, -R * 1.0);
    drape.quadraticCurveTo(side * R * 1.0, -R * 1.42, side * R * 0.8, -R * 1.3);
    drape.quadraticCurveTo(side * R * 0.74, -R * 0.6, side * R * 0.76, R * 0.1);
    drape.quadraticCurveTo(side * R * 0.76, R * 0.55, side * R * 0.8, R * 0.78);
    put(head, drape, VEIL, z * 2);
    // odhni ki teh (fold) lakeer + kinari ki jamni patti
    bar(head, R * 0.06, R * 1.5, VEIL_SHADE, side * R * 0.95, -R * 0.35, z * 3, side * 0.04);
    bar(head, R * 0.09, R * 1.7, "#6d3b9e", side * R * 0.8, -R * 0.32, z * 3, side * 0.02);
  }

  // ---- oopar veil cap: maathe ke oopar, hairline brows se oopar
  const cap = new THREE.Shape();
  cap.moveTo(-R * 1.02, R * 0.38);
  cap.quadraticCurveTo(-R * 1.0, R * 1.22, 0, R * 1.26);
  cap.quadraticCurveTo(R * 1.0, R * 1.22, R * 1.02, R * 0.38);
  cap.quadraticCurveTo(R * 0.6, R * 0.82, 0, R * 0.8);
  cap.quadraticCurveTo(-R * 0.6, R * 0.82, -R * 1.02, R * 0.38);
  put(head, cap, VEIL, z * 2);
  // cap ki teh lakeerein
  bar(head, R * 0.06, R * 0.42, VEIL_SHADE, -R * 0.5, R * 1.0, z * 3, 0.55);
  bar(head, R * 0.06, R * 0.42, VEIL_SHADE, R * 0.5, R * 1.0, z * 3, -0.55);

  // ---- jooda (bun): oopar daayein taraf safed-gre guchha + sunehra pin
  put(head, circleShape(R * 0.34, R * 0.34), "#e6ddc9", z * 3, R * 0.52, R * 1.22);
  bar(head, R * 0.5, R * 0.07, VEIL_SHADE, R * 0.52, R * 1.22, z * 4, 0.5);
  put(head, sparkle(R * 0.16), GOLD, z * 5, R * 0.72, R * 1.38, 0.3);

  // ---- maathe ki indigo patti + beech mein chhota sunehra sitara
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.2 + i * 0.1); // 36°..144°
    bar(
      head,
      R * 0.3,
      R * 0.12,
      NAVY,
      Math.cos(a) * R * 0.98,
      Math.sin(a) * R * 0.98,
      z * 4,
      a - Math.PI / 2,
    );
  }
  put(head, sparkle(R * 0.15), GOLD, z * 5, 0, R * 0.98, 0);

  // ink rang ka istemal: veil ke neeche kinare par patli lakeer
  bar(head, R * 1.5, R * 0.045, INK2D, 0, -R * 1.52, -z * 2);
};
