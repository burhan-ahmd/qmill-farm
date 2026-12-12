// char2d-bg.ts — BACKGROUND CAST costumes (2D flat style, Task 3/6)
//
// Reference style (1000844945_0_q64p.jpg .. 1000844939_6_s6py.jpg):
// bara gol safed chehra, moti kaali outline, flat rang-biranga costume
// torso (trapezoid / A-line), stick limbs (core sambhalta hai). Pehchan
// sirf headwear + rang + ek accessory se hoti hai — is liye har BG
// character ka pagri/scarf/helmet/cap, libaas ka rang aur nishan
// (rope coil, droplet, coin pouch, star...) bilkul alag rakha hai.
//
// Core API (char2d-core.ts, asal signatures):
//   flatShape(parent, shape, color, { outline?, z?, opacity? }) -> Mesh
//   flatCircle(parent, color, rx, ry, x, y, z, outline?)        -> Mesh
//   flatRect(parent, color, w, h, x, y, z, rotZ?, outline?)     -> Mesh
//   roundedTrap(wTop, wBot, h, r) / circleShape(rx, ry)         -> Shape (centred)
//   INK2D                                                       -> ink colour
//
// Coordinate contract:
//   torso origin = torso centre, w = torso width, h = torso height
//   (kandhe +h/2, hem -h/2). head origin = chehre ka centre; headR
//   alag se nahi milta, reference proportion se R ~= 0.58*w mana hai
//   (char2d-main.ts wali hi convention, taake poori cast ek scale par
//   rahe). Face features (core makeFace): brows +0.34R, aankhen
//   +0.06R, munh -0.40R — is liye har band/fringe +0.52R se oopar
//   rukta hai, daarhi ka kinara -0.52R se neeche, moonchh ke pankh
//   munh ke konon ke bahar. Peeche wale baal/scarf/veil z < 0 (face
//   disc ke peeche), aage ki cheezein z >= +0.036 (features +0.024
//   se oopar), torso details z = +0.012 ke steps mein.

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
const WHITE_ROBE = "#f6f1e4";
const HAIR_BLACK = "#241a14";
const BEARD_GREY = "#c9c2b2";

// ---------------------------------------------------------------- helpers
type Pt = [number, number];

function poly(pts: Pt[]): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}

/** Centred shape ko parent mein daalo (x/y/rot sirf centred shapes ke liye). */
function put(
  parent: THREE.Group,
  shape: THREE.Shape,
  color: string,
  z: number,
  x = 0,
  y = 0,
  rot = 0,
  outline = 0.016,
): THREE.Mesh {
  const m = flatShape(parent, shape, color, { outline, z });
  m.position.x = x;
  m.position.y = y;
  m.rotation.z = rot;
  return m;
}

/** Ellipse disc; outline 0 = sirf rang ka nishan (dot, shine, coin). */
function disc(
  parent: THREE.Group,
  color: string,
  rx: number,
  ry: number,
  x: number,
  y: number,
  z: number,
  outline = 0.014,
): THREE.Mesh {
  return flatCircle(parent, color, rx, ry, x, y, z, outline);
}

/** Patli patti / lakeer; outline 0 default taake chhoti detail moti na ho. */
function bar(
  parent: THREE.Group,
  color: string,
  bw: number,
  bh: number,
  x: number,
  y: number,
  z: number,
  rot = 0,
  outline = 0,
): THREE.Mesh {
  return flatRect(parent, color, bw, bh, x, y, z, rot, outline);
}

/** Pointed leaf / pankh, centred, tip +Y ki taraf (moonchh, lat, crest). */
function leaf(len: number, wid: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, len / 2);
  s.quadraticCurveTo(wid / 2, len * 0.12, 0, -len / 2);
  s.quadraticCurveTo(-wid / 2, len * 0.12, 0, len / 2);
  return s;
}

/** Aadha gumbad (cap / helmet dome), centred, flat kinara neeche. */
function dome(rx: number, ry: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absellipse(0, 0, rx, ry, 0, Math.PI, false, 0);
  s.closePath();
  return s;
}

/** Paani ki boond, centred, nok oopar. */
function droplet(r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, r * 1.25);
  s.quadraticCurveTo(r * 0.85, r * 0.1, r * 0.72, -r * 0.45);
  s.quadraticCurveTo(r * 0.55, -r * 1.05, 0, -r * 1.05);
  s.quadraticCurveTo(-r * 0.55, -r * 1.05, -r * 0.72, -r * 0.45);
  s.quadraticCurveTo(-r * 0.85, r * 0.1, 0, r * 1.25);
  return s;
}

/** Diagonal sash jo torso silhouette ke andar kata hua lage. */
function sashPoly(halfW: number, yTop: number, thick: number, slope: number): THREE.Shape {
  // slope: daayein jaate hue y kitna girta hai (per unit x)
  return poly([
    [-halfW, yTop + slope * halfW],
    [halfW, yTop - slope * halfW],
    [halfW, yTop - slope * halfW - thick],
    [-halfW, yTop + slope * halfW - thick],
  ]);
}

/** Moonchh ke do pankh — munh (half-width ~0.17R) ke konon ke bahar. */
function moustache(head: THREE.Group, R: number, color: string, len: number, wid: number) {
  for (const s of [-1, 1] as const) {
    put(head, leaf(len, wid), color, 0.04, s * R * 0.36, -R * 0.3, s * -1.32, R * 0.03);
  }
}

// ================================================================ CAMEL DRIVER
// Caravan: cream pagri + laal band + latka hua kinara, bhoora lamba
// robe, chhoti kaali daarhi, seene par rassi ka guccha (rope coil).
export const camelDriverCostume: CostumeFn = (torso, head, w, h) => {
  const R = w * 0.58;
  const OUT = w * 0.034; // moti outline, torso scale ke hisaab se

  // ---- torso: patla lamba bhoora robe (sab se seedha silhouette)
  put(torso, roundedTrap(w * 0.8, w * 0.96, h, w * 0.13), "#7a5230", 0, 0, 0, 0, OUT);
  // robe ki fold lakeerein
  bar(torso, "#5d3d22", w * 0.045, h * 0.6, -w * 0.28, -h * 0.15, 0.012, 0.05);
  bar(torso, "#5d3d22", w * 0.045, h * 0.52, w * 0.3, -h * 0.19, 0.012, -0.04);
  // gale ka V: narangi trim dono taraf, andar cream
  put(torso, poly([[-w * 0.19, h * 0.5], [w * 0.19, h * 0.5], [0, h * 0.14]]), CREAM, 0.024, 0, 0, 0, 0);
  bar(torso, "#e08a2c", w * 0.07, h * 0.4, -w * 0.1, h * 0.32, 0.036, 0.46);
  bar(torso, "#e08a2c", w * 0.07, h * 0.4, w * 0.1, h * 0.32, 0.036, -0.46);
  // laal kamar-band + gaanth
  bar(torso, "#c23b2e", w * 0.92, h * 0.1, 0, -h * 0.06, 0.024, 0, w * 0.014);
  disc(torso, "#a02c22", w * 0.075, w * 0.075, w * 0.3, -h * 0.06, 0.036, w * 0.012);
  bar(torso, "#c23b2e", w * 0.06, h * 0.16, w * 0.34, -h * 0.17, 0.03, 0.18);
  // rassi ka guccha (rope coil) baayein seene par — pehchan ka nishan
  disc(torso, "#d9b878", w * 0.17, w * 0.17, -w * 0.27, h * 0.22, 0.036, w * 0.016);
  disc(torso, "#b8934f", w * 0.115, w * 0.115, -w * 0.27, h * 0.22, 0.048, 0);
  disc(torso, "#7a5230", w * 0.06, w * 0.06, -w * 0.27, h * 0.22, 0.06, 0);
  // hem par narangi patti + kaale naksh
  bar(torso, "#e08a2c", w * 0.94, h * 0.065, 0, -h * 0.445, 0.024);
  for (const fx of [-0.32, -0.11, 0.11, 0.32]) {
    disc(torso, INK2D, w * 0.026, w * 0.026, w * fx, -h * 0.445, 0.036, 0);
  }
  // kandha caps (aasteen ke gole)
  disc(torso, "#68452a", w * 0.15, w * 0.17, -w * 0.41, h * 0.4, 0.012, w * 0.016);
  disc(torso, "#68452a", w * 0.15, w * 0.17, w * 0.41, h * 0.4, 0.012, w * 0.016);

  // ---- chhoti daarhi: jabde ke gird patli patti, munh se neeche dip
  const beard = new THREE.Shape();
  beard.moveTo(-R * 0.9, -R * 0.22);
  beard.quadraticCurveTo(-R * 0.5, -R * 0.66, 0, -R * 0.6);
  beard.quadraticCurveTo(R * 0.5, -R * 0.66, R * 0.9, -R * 0.22);
  beard.quadraticCurveTo(R * 0.98, -R * 0.85, R * 0.55, -R * 1.12);
  beard.quadraticCurveTo(0, -R * 1.3, -R * 0.55, -R * 1.12);
  beard.quadraticCurveTo(-R * 0.98, -R * 0.85, -R * 0.9, -R * 0.22);
  put(head, beard, HAIR_BLACK, 0.036, 0, 0, 0, R * 0.045);

  // ---- pagri: bara cream gumbad + lapet ki lakeerein + laal band
  disc(head, "#f0e0c0", R * 1.04, R * 0.62, 0, R * 0.78, 0.04, R * 0.055);
  disc(head, "#e6d2a8", R * 0.78, R * 0.44, -R * 0.1, R * 0.98, 0.052, 0);
  bar(head, "#cbb483", R * 1.5, R * 0.07, 0, R * 0.86, 0.06, 0.1);
  bar(head, "#cbb483", R * 1.25, R * 0.07, R * 0.05, R * 1.08, 0.06, -0.08);
  // laal band pagri ke neeche, brows (+0.34R) se oopar
  bar(head, "#c23b2e", R * 1.86, R * 0.2, 0, R * 0.56, 0.064, 0, R * 0.035);
  disc(head, GOLD, R * 0.09, R * 0.09, 0, R * 0.56, 0.076, R * 0.025);
  // pagri ka latka kinara daayein gaal ke bahar
  put(
    head,
    poly([[R * 0.82, R * 0.62], [R * 1.14, R * 0.58], [R * 1.08, -R * 0.35], [R * 0.86, -R * 0.2]]),
    "#f0e0c0",
    0.03,
    0,
    0,
    0,
    R * 0.04,
  );
  bar(head, "#c23b2e", R * 0.24, R * 0.09, R * 0.98, -R * 0.26, 0.042, -0.06);
};

// ================================================================ WELL KEEPER
// Syene kunwaan: ganja sar (chamak + side guchhe), bari moonchh,
// safed libaas + teal sash, sab se chaura / bara badan.
export const wellKeeperCostume: CostumeFn = (torso, head, w, h) => {
  const R = w * 0.58;
  const OUT = w * 0.034;
  const TEAL = "#1f7a8a";

  // ---- torso: sab se chaura safed libaas, gol pait wala silhouette
  put(torso, roundedTrap(w * 1.02, w * 1.24, h, w * 0.2), WHITE_ROBE, 0, 0, 0, 0, OUT);
  // pait ki golai ki lakeer (halki teal-grey crescent)
  disc(torso, "#d8e2dd", w * 0.4, w * 0.34, 0, -h * 0.18, 0.012, 0);
  disc(torso, WHITE_ROBE, w * 0.4, w * 0.34, 0, -h * 0.13, 0.018, 0);
  // gale ka gehra V, teal kinari
  put(torso, poly([[-w * 0.24, h * 0.5], [w * 0.24, h * 0.5], [0, h * 0.02]]), "#e8b98a", 0.024, 0, 0, 0, 0);
  bar(torso, TEAL, w * 0.08, h * 0.52, -w * 0.125, h * 0.26, 0.036, 0.44);
  bar(torso, TEAL, w * 0.08, h * 0.52, w * 0.125, h * 0.26, 0.036, -0.44);
  // teal diagonal sash (daayein kandhe se baayein kamar — camel se ulta)
  put(torso, sashPoly(w * 0.56, h * 0.24, h * 0.16, -0.5), TEAL, 0.03, 0, 0, 0, w * 0.014);
  put(torso, sashPoly(w * 0.56, h * 0.24, h * 0.045, -0.5), "#2a9db3", 0.042, 0, 0, 0, 0);
  // paani ki boond ka nishan sash par
  put(torso, droplet(w * 0.085), "#bfeaf2", 0.054, -w * 0.34, h * 0.02, 0, w * 0.012);
  // teal kamar-band pait ke neeche + gaanth beech mein
  bar(torso, TEAL, w * 1.14, h * 0.09, 0, -h * 0.3, 0.024, 0, w * 0.014);
  disc(torso, "#175e6b", w * 0.08, w * 0.08, 0, -h * 0.3, 0.036, w * 0.012);
  // hem ki teal patti + safed naksh
  bar(torso, TEAL, w * 1.18, h * 0.06, 0, -h * 0.45, 0.024);
  for (const fx of [-0.42, -0.21, 0, 0.21, 0.42]) {
    disc(torso, WHITE_ROBE, w * 0.027, w * 0.027, w * fx, -h * 0.45, 0.036, 0);
  }
  // bare kandhe (sleeveless): jild ke gole caps
  disc(torso, "#e8b98a", w * 0.16, w * 0.18, -w * 0.52, h * 0.4, 0.012, w * 0.016);
  disc(torso, "#e8b98a", w * 0.16, w * 0.18, w * 0.52, h * 0.4, 0.012, w * 0.016);

  // ---- ganja sar: oopar chamak, kaanon ke oopar safed guchhe
  disc(head, "#eaf6fb", R * 0.34, R * 0.16, -R * 0.34, R * 0.72, 0.036, 0);
  for (const s of [-1, 1] as const) {
    disc(head, "#e8e2d2", R * 0.24, R * 0.3, s * R * 0.96, R * 0.3, 0.036, R * 0.04);
    disc(head, "#e8e2d2", R * 0.2, R * 0.24, s * R * 1.0, -R * 0.08, 0.036, R * 0.04);
  }
  // bari moonchh — is character ki sab se bari pehchan
  moustache(head, R, HAIR_BLACK, R * 0.78, R * 0.3);
};

// ================================================================ BAZAAR WOMAN
// Bazaar wali aurat: narangi scarf + ooncha bun, sunehri baaliyan,
// sabz A-line libaas narangi sash aur naksh-daar hem ke saath.
export const bazaarCostume: CostumeFn = (torso, head, w, h) => {
  const R = w * 0.58;
  const OUT = w * 0.034;
  const GREEN = "#1f7a6b";
  const ORANGE = "#e08a2c";

  // ---- torso: sabz A-line (tang kandhe, chaura hem)
  put(torso, roundedTrap(w * 0.78, w * 1.2, h, w * 0.16), GREEN, 0, 0, 0, 0, OUT);
  // gale ka gol kataav narangi kinari ke saath
  disc(torso, ORANGE, w * 0.21, w * 0.15, 0, h * 0.5, 0.024, 0);
  disc(torso, "#f0c8a0", w * 0.16, w * 0.11, 0, h * 0.5, 0.036, 0);
  // narangi diagonal sash + sunehra brooch
  put(torso, sashPoly(w * 0.5, h * 0.25, h * 0.15, 0.52), ORANGE, 0.03, 0, 0, 0, w * 0.014);
  disc(torso, GOLD, w * 0.085, w * 0.085, w * 0.32, h * 0.03, 0.048, w * 0.014);
  disc(torso, "#c23b2e", w * 0.045, w * 0.045, w * 0.32, h * 0.03, 0.06, 0);
  // kamar ki patli sunehri dori + latkan
  bar(torso, GOLD, w * 0.98, h * 0.035, 0, -h * 0.14, 0.036);
  disc(torso, GOLD, w * 0.04, w * 0.055, 0, -h * 0.2, 0.048, w * 0.01);
  // hem: narangi patti par sabz heere (diamonds)
  bar(torso, ORANGE, w * 1.14, h * 0.11, 0, -h * 0.425, 0.024, 0, w * 0.012);
  for (const fx of [-0.44, -0.27, -0.09, 0.09, 0.27, 0.44]) {
    put(
      torso,
      poly([[0, w * 0.045], [w * 0.035, 0], [0, -w * 0.045], [-w * 0.035, 0]]),
      GREEN,
      0.036,
      w * fx,
      -h * 0.425,
      0,
      0,
    );
  }
  // phule hue aasteen caps (puff sleeves)
  disc(torso, "#268a78", w * 0.19, w * 0.2, -w * 0.44, h * 0.4, 0.012, w * 0.016);
  disc(torso, "#268a78", w * 0.19, w * 0.2, w * 0.44, h * 0.4, 0.012, w * 0.016);
  bar(torso, ORANGE, w * 0.2, h * 0.035, -w * 0.44, h * 0.28, 0.024);
  bar(torso, ORANGE, w * 0.2, h * 0.035, w * 0.44, h * 0.28, 0.024);

  // ---- scarf: chehre ke peeche narangi halo + ooncha bun
  disc(head, ORANGE, R * 1.12, R * 1.06, 0, R * 0.08, -0.024, R * 0.05);
  disc(head, HAIR_BLACK, R * 0.42, R * 0.42, R * 0.52, R * 1.12, 0.036, R * 0.045);
  bar(head, GOLD, R * 0.5, R * 0.09, R * 0.52, R * 0.86, 0.048, 0.25);
  // maathe par scarf ki patti (brows se oopar) + sunehri kinari
  const band = new THREE.Shape();
  band.absellipse(0, 0, R * 1.02, R * 0.98, Math.PI * 0.18, Math.PI * 0.82, false, 0);
  band.absellipse(0, 0, R * 0.9, R * 0.86, Math.PI * 0.82, Math.PI * 0.18, true, 0);
  band.closePath();
  put(head, band, ORANGE, 0.04, 0, R * 0.02, 0, R * 0.035);
  disc(head, GOLD, R * 0.07, R * 0.07, 0, R * 0.92, 0.052, R * 0.02);
  // sunehri baaliyan gaalon ke bahar
  for (const s of [-1, 1] as const) {
    disc(head, GOLD, R * 0.11, R * 0.14, s * R * 1.06, -R * 0.34, 0.04, R * 0.03);
    disc(head, ORANGE, R * 0.05, R * 0.07, s * R * 1.06, -R * 0.34, 0.052, 0);
  }
};

// ================================================================ PHILOSOPHER
// Budha Greek: safed fringe (ganja beech, kinare guchhe), chakor
// daarhi, cream robe, bhoora sash, kamar par lakdi ki takhti.
export const philosopherCostume: CostumeFn = (torso, head, w, h) => {
  const R = w * 0.58;
  const OUT = w * 0.034;
  const BROWN = "#8a5a34";

  // ---- torso: cream robe, saada trapezoid
  put(torso, roundedTrap(w * 0.84, w * 1.04, h, w * 0.14), "#efe4cc", 0, 0, 0, 0, OUT);
  // fold lakeerein (halki bhoori)
  bar(torso, "#d3c29c", w * 0.045, h * 0.58, -w * 0.3, -h * 0.16, 0.012, 0.04);
  bar(torso, "#d3c29c", w * 0.045, h * 0.5, w * 0.32, -h * 0.2, 0.012, -0.04);
  bar(torso, "#d3c29c", w * 0.04, h * 0.42, -w * 0.05, -h * 0.24, 0.012, 0.02);
  // ek kandhe se lapeta hua bhoora sash (himaton drape)
  put(torso, sashPoly(w * 0.48, h * 0.28, h * 0.2, 0.62), BROWN, 0.024, 0, 0, 0, w * 0.014);
  put(torso, sashPoly(w * 0.48, h * 0.28, h * 0.055, 0.62), "#a8743f", 0.036, 0, 0, 0, 0);
  // gale ki bhoori kinari
  bar(torso, BROWN, w * 0.44, h * 0.045, 0, h * 0.465, 0.036);
  // kamar-band + lakdi ki takhti (tablet) daayein taraf latki
  bar(torso, BROWN, w * 1.0, h * 0.07, 0, -h * 0.18, 0.03, 0, w * 0.012);
  bar(torso, "#c9a35f", w * 0.3, h * 0.24, w * 0.36, -h * 0.34, 0.042, -0.08, w * 0.016);
  bar(torso, "#8a6a3a", w * 0.22, h * 0.03, w * 0.36, -h * 0.28, 0.054, -0.08);
  bar(torso, "#8a6a3a", w * 0.22, h * 0.03, w * 0.36, -h * 0.35, 0.054, -0.08);
  bar(torso, "#8a6a3a", w * 0.15, h * 0.03, w * 0.33, -h * 0.42, 0.054, -0.08);
  // hem ki bhoori patti
  bar(torso, BROWN, w * 1.0, h * 0.055, 0, -h * 0.45, 0.024);
  // aasteen caps cream se gehre
  disc(torso, "#e2d3ae", w * 0.16, w * 0.18, -w * 0.44, h * 0.4, 0.012, w * 0.016);
  disc(torso, "#e2d3ae", w * 0.16, w * 0.18, w * 0.44, h * 0.4, 0.012, w * 0.016);

  // ---- chakor daarhi: seedha kata hua neeche ka kinara, munh saaf
  put(
    head,
    roundedTrap(R * 1.5, R * 1.28, R * 0.95, R * 0.16),
    BEARD_GREY,
    0.036,
    0,
    -R * 1.02,
    0,
    R * 0.045,
  );
  // daarhi ki khari lakeerein
  for (const fx of [-0.42, -0.14, 0.14, 0.42]) {
    bar(head, "#a89f8a", R * 0.06, R * 0.68, R * fx, -R * 1.08, 0.048);
  }
  moustache(head, R, BEARD_GREY, R * 0.55, R * 0.22);

  // ---- safed fringe: sar ke kinaron par guchhon ki qataar, beech ganja
  for (const s of [-1, 1] as const) {
    for (let i = 0; i < 4; i++) {
      const a = Math.PI * (0.5 - s * (0.3 + i * 0.16));
      disc(
        head,
        i % 2 === 0 ? "#e8e2d2" : BEARD_GREY,
        R * 0.21,
        R * 0.21,
        Math.cos(a) * R * 0.98,
        Math.sin(a) * R * 0.94,
        0.04,
        R * 0.035,
      );
    }
  }
};

// ================================================================ GUARD
// Misri pehredaar: sunehra helmet/circlet + neele-sunehre side flap,
// khula seena (flat jild), chaura sunehra collar, safed tehband,
// neela sash — sab se ooncha / seedha silhouette.
export const guardCostume: CostumeFn = (torso, head, w, h) => {
  const R = w * 0.58;
  const OUT = w * 0.034;
  const BLUE = "#274a8f";
  const SKIN = "#e0a068";

  // ---- torso oopar: khula seena (flat jild), chaure kandhe
  put(torso, roundedTrap(w * 0.96, w * 0.88, h * 0.56, w * 0.16), SKIN, 0, 0, h * 0.22, 0, OUT);
  // seene ki lakeerein (halki bhoori)
  bar(torso, "#c47f4a", w * 0.04, h * 0.3, 0, h * 0.24, 0.012);
  bar(torso, "#c47f4a", w * 0.3, h * 0.035, -w * 0.22, h * 0.34, 0.012, 0.12);
  bar(torso, "#c47f4a", w * 0.3, h * 0.035, w * 0.22, h * 0.34, 0.012, -0.12);
  // chaura sunehra collar (usekh) — teen qataarein
  disc(torso, GOLD, w * 0.34, w * 0.22, 0, h * 0.47, 0.024, w * 0.016);
  disc(torso, BLUE, w * 0.27, w * 0.17, 0, h * 0.47, 0.036, 0);
  disc(torso, GOLD, w * 0.2, w * 0.125, 0, h * 0.47, 0.048, 0);
  disc(torso, SKIN, w * 0.14, w * 0.09, 0, h * 0.485, 0.06, 0);
  // neela diagonal sash seene par
  put(torso, sashPoly(w * 0.47, h * 0.23, h * 0.15, 0.55), BLUE, 0.03, 0, 0, 0, w * 0.014);
  put(torso, sashPoly(w * 0.47, h * 0.23, h * 0.045, 0.55), GOLD, 0.042, 0, 0, 0, 0);
  // kandhon par sunehre caps (epaulettes)
  disc(torso, GOLD, w * 0.17, w * 0.13, -w * 0.47, h * 0.44, 0.024, w * 0.016);
  disc(torso, GOLD, w * 0.17, w * 0.13, w * 0.47, h * 0.44, 0.024, w * 0.016);

  // ---- neeche: safed tehband (skirt), sunehra kamar-band, pleats
  put(torso, roundedTrap(w * 0.88, w * 0.98, h * 0.48, w * 0.1), WHITE_ROBE, 0.006, 0, -h * 0.26, 0, OUT);
  bar(torso, GOLD, w * 0.92, h * 0.09, 0, -h * 0.045, 0.03, 0, w * 0.014);
  disc(torso, BLUE, w * 0.07, w * 0.07, 0, -h * 0.045, 0.042, w * 0.012);
  for (const fx of [-0.34, -0.17, 0, 0.17, 0.34]) {
    bar(torso, "#d9cfb2", w * 0.04, h * 0.32, w * fx, -h * 0.3, 0.018, fx * 0.25);
  }
  bar(torso, BLUE, w * 0.96, h * 0.05, 0, -h * 0.465, 0.024);

  // ---- helmet: sunehra gumbad + circlet band + lapis nageena
  put(head, dome(R * 1.06, R * 0.78), GOLD, 0.04, 0, R * 0.52, 0, R * 0.05);
  bar(head, GOLD_DARK, R * 1.3, R * 0.08, 0, R * 0.98, 0.052, 0.06);
  bar(head, GOLD, R * 2.06, R * 0.22, 0, R * 0.55, 0.056, 0, R * 0.04);
  disc(head, BLUE, R * 0.13, R * 0.13, 0, R * 0.55, 0.068, R * 0.03);
  disc(head, "#7fb2e8", R * 0.05, R * 0.05, -R * 0.04, R * 0.6, 0.08, 0);
  // neele-sunehre side flap (nemes) gaalon ke bahar, kandhon tak
  for (const s of [-1, 1] as const) {
    put(
      head,
      poly([
        [s * R * 0.78, R * 0.55],
        [s * R * 1.16, R * 0.5],
        [s * R * 1.1, -R * 0.85],
        [s * R * 0.8, -R * 0.7],
      ]),
      BLUE,
      0.03,
      0,
      0,
      0,
      R * 0.04,
    );
    bar(head, GOLD, R * 0.3, R * 0.09, s * R * 0.97, R * 0.12, 0.042, s * 0.04);
    bar(head, GOLD, R * 0.28, R * 0.09, s * R * 0.96, -R * 0.3, 0.042, s * 0.04);
    bar(head, GOLD, R * 0.26, R * 0.09, s * R * 0.95, -R * 0.68, 0.042, s * 0.04);
  }
};

// ================================================================ WATER WOMAN
// Paani wali aurat: kaali choti (braid) kandhe par, laal libaas,
// cream kinari, sabz kamar-band, seene par boond ka nishan.
export const waterCostume: CostumeFn = (torso, head, w, h) => {
  const R = w * 0.58;
  const OUT = w * 0.034;
  const RED = "#b5493a";
  const GREEN_D = "#33573f";

  // ---- torso: laal A-line libaas
  put(torso, roundedTrap(w * 0.8, w * 1.12, h, w * 0.15), RED, 0, 0, 0, 0, OUT);
  // fold lakeerein gehri laal
  bar(torso, "#93382c", w * 0.045, h * 0.55, -w * 0.3, -h * 0.18, 0.012, 0.06);
  bar(torso, "#93382c", w * 0.045, h * 0.48, w * 0.33, -h * 0.21, 0.012, -0.05);
  // gale ka V cream kinari ke saath
  put(torso, poly([[-w * 0.2, h * 0.5], [w * 0.2, h * 0.5], [0, h * 0.16]]), "#f0c8a0", 0.024, 0, 0, 0, 0);
  bar(torso, CREAM, w * 0.065, h * 0.38, -w * 0.105, h * 0.33, 0.036, 0.46);
  bar(torso, CREAM, w * 0.065, h * 0.38, w * 0.105, h * 0.33, 0.036, -0.46);
  // boond ka nishan seene par (paani wali pehchan)
  put(torso, droplet(w * 0.1), "#7fd4f2", 0.048, 0, h * 0.02, 0, w * 0.014);
  disc(torso, "#ffffff", w * 0.028, w * 0.04, -w * 0.03, h * 0.0, 0.06, 0);
  // sabz kamar-band + gaanth baayein taraf
  bar(torso, GREEN_D, w * 1.0, h * 0.085, 0, -h * 0.16, 0.024, 0, w * 0.014);
  disc(torso, "#27452f", w * 0.07, w * 0.07, -w * 0.34, -h * 0.16, 0.036, w * 0.012);
  bar(torso, GREEN_D, w * 0.055, h * 0.15, -w * 0.38, -h * 0.26, 0.03, -0.15);
  // hem: cream patti par laal boondein
  bar(torso, CREAM, w * 1.08, h * 0.09, 0, -h * 0.44, 0.024, 0, w * 0.012);
  for (const fx of [-0.4, -0.2, 0, 0.2, 0.4]) {
    put(torso, droplet(w * 0.038), RED, 0.036, w * fx, -h * 0.44, 0, 0);
  }
  // chhote aasteen caps
  disc(torso, "#a03e30", w * 0.15, w * 0.16, -w * 0.42, h * 0.4, 0.012, w * 0.016);
  disc(torso, "#a03e30", w * 0.15, w * 0.16, w * 0.42, h * 0.4, 0.012, w * 0.016);

  // ---- baal: kaala cap maathe ke oopar + baayein lat
  put(head, dome(R * 1.04, R * 0.92), HAIR_BLACK, 0.04, 0, R * 0.34, 0, R * 0.045);
  disc(head, "#3a2c22", R * 0.5, R * 0.3, -R * 0.3, R * 0.86, 0.052, 0);
  put(
    head,
    poly([[-R * 1.02, R * 0.45], [-R * 0.78, R * 0.5], [-R * 0.82, -R * 0.55], [-R * 1.04, -R * 0.4]]),
    HAIR_BLACK,
    0.036,
    0,
    0,
    0,
    R * 0.04,
  );
  // choti (braid): daayein taraf gundhe hue gole kandhe tak, laal dori
  for (let i = 0; i < 5; i++) {
    const bx = R * (0.94 - i * 0.045) + (i % 2 === 0 ? R * 0.05 : -R * 0.05);
    const by = R * (0.28 - i * 0.42);
    disc(head, i % 2 === 0 ? HAIR_BLACK : "#33261c", R * 0.2, R * 0.24, bx, by, 0.048, R * 0.035);
  }
  bar(head, "#c23b2e", R * 0.3, R * 0.1, R * 0.78, -R * 1.62, 0.06, 0.1, R * 0.025);
  put(head, leaf(R * 0.42, R * 0.2), HAIR_BLACK, 0.048, R * 0.76, -R * 1.88, Math.PI, R * 0.03);
  // sunehri chhoti baali baayein kaan par
  disc(head, GOLD, R * 0.08, R * 0.1, -R * 1.02, -R * 0.42, 0.048, R * 0.025);
};

// ================================================================ MERCHANT
// Mota saudagar: sabz pagri + nageena, bari moonchh, maroon robe,
// aage nikla bara pait, kamar par sikkay wali thaili (coin pouch).
export const merchantCostume: CostumeFn = (torso, head, w, h) => {
  const R = w * 0.58;
  const OUT = w * 0.034;
  const MAROON = "#7a2e3a";
  const GREEN_P = "#2f6b4f";

  // ---- torso: maroon robe, chaura silhouette
  put(torso, roundedTrap(w * 0.94, w * 1.18, h, w * 0.18), MAROON, 0, 0, 0, 0, OUT);
  // bara pait: aage nikla gol hissa (halka maroon, moti outline)
  disc(torso, "#8c3846", w * 0.42, w * 0.38, 0, -h * 0.14, 0.024, OUT);
  disc(torso, "#9c4452", w * 0.2, w * 0.14, -w * 0.14, -h * 0.02, 0.036, 0);
  // gale ka V sunehri kinari, pait ke oopar seene par
  put(torso, poly([[-w * 0.22, h * 0.5], [w * 0.22, h * 0.5], [0, h * 0.2]]), CREAM, 0.03, 0, 0, 0, 0);
  bar(torso, GOLD, w * 0.07, h * 0.34, -w * 0.115, h * 0.35, 0.042, 0.48);
  bar(torso, GOLD, w * 0.07, h * 0.34, w * 0.115, h * 0.35, 0.042, -0.48);
  // sunehre button pait ke gird
  for (const fy of [0.14, 0.02, -0.1]) {
    disc(torso, GOLD, w * 0.038, w * 0.038, w * 0.3, h * fy, 0.048, w * 0.01);
    disc(torso, GOLD, w * 0.038, w * 0.038, -w * 0.3, h * fy, 0.048, w * 0.01);
  }
  // kamar-band pait ke neeche
  bar(torso, "#3a2a1e", w * 1.12, h * 0.08, 0, -h * 0.36, 0.036, 0, w * 0.014);
  disc(torso, GOLD, w * 0.075, w * 0.06, 0, -h * 0.36, 0.048, w * 0.012);
  // sikkay wali thaili daayein kamar par + girte sikkay
  const pouch = new THREE.Shape();
  pouch.moveTo(-w * 0.1, w * 0.1);
  pouch.quadraticCurveTo(0, w * 0.16, w * 0.1, w * 0.1);
  pouch.quadraticCurveTo(w * 0.17, -w * 0.08, w * 0.08, -w * 0.17);
  pouch.quadraticCurveTo(0, -w * 0.22, -w * 0.08, -w * 0.17);
  pouch.quadraticCurveTo(-w * 0.17, -w * 0.08, -w * 0.1, w * 0.1);
  put(torso, pouch, "#a8743f", 0.048, w * 0.42, -h * 0.34, 0.08, w * 0.016);
  bar(torso, "#7a5230", w * 0.2, h * 0.035, w * 0.42, -h * 0.27, 0.06, 0.08);
  disc(torso, GOLD, w * 0.045, w * 0.045, w * 0.36, -h * 0.18, 0.06, w * 0.01);
  disc(torso, GOLD, w * 0.038, w * 0.038, w * 0.47, -h * 0.21, 0.06, w * 0.01);
  // hem sunehri patti
  bar(torso, GOLD, w * 1.14, h * 0.055, 0, -h * 0.455, 0.024);
  // aasteen caps gehre maroon
  disc(torso, "#66262f", w * 0.17, w * 0.19, -w * 0.49, h * 0.4, 0.012, w * 0.016);
  disc(torso, "#66262f", w * 0.17, w * 0.19, w * 0.49, h * 0.4, 0.012, w * 0.016);

  // ---- moonchh ghani, pagri se pehle taake band oopar rahe
  moustache(head, R, "#3a2a1e", R * 0.7, R * 0.28);

  // ---- sabz pagri: chhoti tang lapet + sunehra nageena + lat
  disc(head, GREEN_P, R * 0.92, R * 0.52, 0, R * 0.72, 0.04, R * 0.05);
  disc(head, "#3a8262", R * 0.64, R * 0.36, R * 0.08, R * 0.9, 0.052, 0);
  bar(head, "#24573f", R * 1.45, R * 0.07, 0, R * 0.74, 0.06, -0.09);
  bar(head, GOLD, R * 1.7, R * 0.13, 0, R * 0.52, 0.064, 0, R * 0.03);
  disc(head, "#c23b2e", R * 0.11, R * 0.13, 0, R * 0.52, 0.076, R * 0.03);
  disc(head, "#ffffff", R * 0.035, R * 0.045, -R * 0.04, R * 0.57, 0.088, 0);
  // pagri ka kinara baayein gaal ke bahar (camel se ulta taraf)
  put(
    head,
    poly([[-R * 0.78, R * 0.6], [-R * 1.08, R * 0.54], [-R * 1.02, -R * 0.28], [-R * 0.8, -R * 0.14]]),
    GREEN_P,
    0.03,
    0,
    0,
    0,
    R * 0.04,
  );
};

// ================================================================ CHILD
// Syene bacha: kaali topi + chhajja (brim), safed chhota tunic,
// laal sash aur kinari, seene par laal sitara, neeche laal shorts.
export const childCostume: CostumeFn = (torso, head, w, h) => {
  const R = w * 0.58;
  const OUT = w * 0.034;
  const RED = "#c23b2e";

  // ---- torso: safed chhota tunic (hem oopar, taangein khuli)
  put(torso, roundedTrap(w * 0.84, w * 0.98, h * 0.74, w * 0.13), WHITE_ROBE, 0, 0, h * 0.13, 0, OUT);
  // gale ki laal gol kinari
  disc(torso, RED, w * 0.2, w * 0.13, 0, h * 0.5, 0.024, 0);
  disc(torso, "#f0c8a0", w * 0.15, w * 0.095, 0, h * 0.5, 0.036, 0);
  // laal diagonal sash
  put(torso, sashPoly(w * 0.46, h * 0.27, h * 0.13, 0.55), RED, 0.03, 0, 0, 0, w * 0.014);
  // seene par laal sitara (bachay ki pehchan)
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i / 10) * Math.PI * 2;
    const rr = i % 2 === 0 ? w * 0.13 : w * 0.055;
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) star.moveTo(px, py);
    else star.lineTo(px, py);
  }
  star.closePath();
  put(torso, star, RED, 0.048, -w * 0.26, h * 0.3, 0.15, w * 0.012);
  // chhoti jeb daayein taraf
  bar(torso, "#e8dfc8", w * 0.2, h * 0.13, w * 0.27, -h * 0.02, 0.03, 0, w * 0.012);
  bar(torso, RED, w * 0.2, h * 0.03, w * 0.27, h * 0.035, 0.042);
  // tunic hem laal patti
  bar(torso, RED, w * 0.96, h * 0.06, 0, -h * 0.21, 0.024, 0, w * 0.012);
  // chhote aasteen caps laal kinari ke saath
  disc(torso, WHITE_ROBE, w * 0.15, w * 0.16, -w * 0.44, h * 0.4, 0.012, w * 0.016);
  disc(torso, WHITE_ROBE, w * 0.15, w * 0.16, w * 0.44, h * 0.4, 0.012, w * 0.016);
  bar(torso, RED, w * 0.18, h * 0.035, -w * 0.44, h * 0.29, 0.024);
  bar(torso, RED, w * 0.18, h * 0.035, w * 0.44, h * 0.29, 0.024);

  // ---- laal shorts tunic ke neeche (do taangon wale hisse)
  put(torso, roundedTrap(w * 0.9, w * 0.92, h * 0.24, w * 0.08), RED, 0.006, 0, -h * 0.37, 0, OUT);
  bar(torso, WHITE_ROBE, w * 0.045, h * 0.2, 0, -h * 0.4, 0.018);
  bar(torso, "#a02c22", w * 0.9, h * 0.04, 0, -h * 0.47, 0.018);

  // ---- kaali topi: gumbad + aage chhajja (brim) + laal button
  // baalon ke chhote guchhe topi ke neeche dono taraf
  for (const s of [-1, 1] as const) {
    disc(head, HAIR_BLACK, R * 0.2, R * 0.26, s * R * 0.92, R * 0.28, 0.036, R * 0.035);
  }
  put(head, dome(R * 1.02, R * 0.72), "#17121c", 0.044, 0, R * 0.5, -0.04, R * 0.045);
  disc(head, "#332b3d", R * 0.52, R * 0.28, -R * 0.28, R * 0.88, 0.056, 0);
  // chhajja maathe ke oopar, brows (+0.34R) ko nahi dhakta
  disc(head, "#17121c", R * 1.12, R * 0.17, R * 0.06, R * 0.52, 0.06, R * 0.04);
  bar(head, RED, R * 1.9, R * 0.07, R * 0.06, R * 0.44, 0.072);
  disc(head, RED, R * 0.11, R * 0.09, -R * 0.04, R * 1.22, 0.06, R * 0.03);
  // topi par chhota safed sitara
  put(head, circleShape(R * 0.09, R * 0.09), "#ffffff", 0.068, R * 0.42, R * 0.82, 0, 0);
};
