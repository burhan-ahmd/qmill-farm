// Eratosthenes cast — 2D FLAT characters in a 3D world (Ustad Ji reference
// screenshots 2026-12-12, @RicksClips3000 style): bara gol safed chehra, moti
// kaali outline, simple aankhein/bhanwein/munh, flat rang-biranga costume
// torso, patli kaali stick baazu/taangein, topi/pagri/helmet accessories.
// Har character UNIQUE costume + accessories + expression + qad + activity.
// Duniya asal 3D detailed hai (environment.ts), camera wide<->close moves;
// scene har character ko camera ki taraf yaw (billboard) karta hai taake flat
// card hamesha saaf parhe, reference ki tarah.
// API wahi purani: buildCast() -> { root, hero, scribe, update(frame,u,walking) }
// hero/scribe root se bahar hain (scene position karta hai), baqi root mein
// apne station par. Origin pairon ke neeche, ground y=0, munh +Z.
import * as THREE from "three";
import { makeFace, stickLimb, flatCircle } from "./char2d-core";
import { heroCostume, scribeCostume, librarianCostume, astronomerCostume, type CostumeFn } from "./char2d-main";
import {
  camelDriverCostume, wellKeeperCostume, bazaarCostume, philosopherCostume,
  guardCostume, waterCostume, merchantCostume, childCostume,
} from "./char2d-bg";
import { makeProp } from "./char2d-props";
import { pose2D, type Rig2D } from "./char2d-anim";

export const INK = "#17121c";
export const STATIONS = { library: 0, obeliskPlaza: 16, desertCaravan: 32, syeneWell: 48, earthGlobe: 64 } as const;

type Face = Parameters<typeof makeFace>[1];
type Spec = {
  id: string; seed: number; x: number; z: number; yaw: number;
  height: number; headScale: number; stoop: number; walkAmp: number;
  costume: CostumeFn; prop: string; propHand: "L" | "R" | "head";
  face: Omit<Face, "headR">;
  react: [number, number]; reactType: string;
};

// Qad, sar ka size, expression, costume, accessory, prop — sab alag.
const CAST: Spec[] = [
  { id: "eratosthenes", seed: 11, x: 0, z: 0, yaw: 0, height: 1.68, headScale: 1.0, stoop: 0.14, walkAmp: 0.85,
    costume: heroCostume, prop: "scroll", propHand: "L",
    face: { eye: "oval", brow: "raised", mouth: "smile", cheek: "#f2a488" },
    react: [0, 0], reactType: "wave" },
  { id: "scribe", seed: 23, x: 0.95, z: 0.15, yaw: 0, height: 1.3, headScale: 1.12, stoop: 0.03, walkAmp: 1.15,
    costume: scribeCostume, prop: "tablet", propHand: "L",
    face: { eye: "dot", brow: "raised", mouth: "grin", cheek: "#f28a6a", freckles: true },
    react: [0, 0], reactType: "clap" },
  { id: "librarian", seed: 37, x: -1.15, z: 1.0, yaw: 0.35, height: 1.79, headScale: 0.94, stoop: 0.02, walkAmp: 0.8,
    costume: librarianCostume, prop: "scrollBundle", propHand: "L",
    face: { eye: "oval", brow: "flat", mouth: "smile", cheek: "#f2a0a0" },
    react: [0.02, 0.16], reactType: "nod" },
  { id: "camelDriver", seed: 41, x: 32.9, z: 1.0, yaw: -0.3, height: 1.87, headScale: 0.92, stoop: 0.06, walkAmp: 0.9,
    costume: camelDriverCostume, prop: "staff", propHand: "R",
    face: { eye: "stern", brow: "angry", mouth: "flat" },
    react: [0.46, 0.6], reactType: "raiseProp" },
  { id: "wellKeeper", seed: 53, x: 48.9, z: 1.1, yaw: -0.35, height: 1.72, headScale: 1.06, stoop: 0.04, walkAmp: 0.85,
    costume: wellKeeperCostume, prop: "pot", propHand: "L",
    face: { eye: "dot", brow: "flat", mouth: "grin", cheek: "#e08a5a" },
    react: [0.66, 0.8], reactType: "pointDown" },
  { id: "bazaarWoman", seed: 67, x: 14.5, z: 1.5, yaw: 0.4, height: 1.62, headScale: 1.04, stoop: 0.02, walkAmp: 0.8,
    costume: bazaarCostume, prop: "basket", propHand: "L",
    face: { eye: "happy", brow: "raised", mouth: "grin", cheek: "#f28a7a" },
    react: [0.24, 0.38], reactType: "wave" },
  { id: "philosopher", seed: 71, x: 1.7, z: 0.55, yaw: -0.45, height: 1.58, headScale: 1.0, stoop: 0.24, walkAmp: 0.7,
    costume: philosopherCostume, prop: "stick", propHand: "L",
    face: { eye: "sleepy", brow: "flat", mouth: "flat" },
    react: [0.05, 0.18], reactType: "bow" },
  { id: "guard", seed: 83, x: 17.9, z: 0.7, yaw: -0.25, height: 1.82, headScale: 0.95, stoop: 0.0, walkAmp: 0.85,
    costume: guardCostume, prop: "spearShield", propHand: "R",
    face: { eye: "stern", brow: "angry", mouth: "flat" },
    react: [0.26, 0.4], reactType: "salute" },
  { id: "waterWoman", seed: 97, x: 16.3, z: 2.1, yaw: 0.15, height: 1.66, headScale: 0.98, stoop: 0.05, walkAmp: 0.85,
    costume: waterCostume, prop: "jarShoulder", propHand: "head",
    face: { eye: "oval", brow: "sad", mouth: "smirk", cheek: "#e89a7a", sweat: true },
    react: [0.3, 0.44], reactType: "nod" },
  { id: "merchant", seed: 103, x: 30.3, z: 1.8, yaw: 0.45, height: 1.57, headScale: 1.08, stoop: 0.03, walkAmp: 0.75,
    costume: merchantCostume, prop: "sack", propHand: "L",
    face: { eye: "happy", brow: "raised", mouth: "grin", cheek: "#f2a488" },
    react: [0.5, 0.64], reactType: "clap" },
  { id: "syeneChild", seed: 113, x: 46.8, z: 1.9, yaw: 0.3, height: 1.16, headScale: 1.18, stoop: 0.0, walkAmp: 1.2,
    costume: childCostume, prop: "bucket", propHand: "L",
    face: { eye: "dot", brow: "raised", mouth: "o", cheek: "#e08a5a", freckles: true },
    react: [0.68, 0.82], reactType: "hop" },
  { id: "astronomer", seed: 127, x: 64.9, z: 1.2, yaw: -0.4, height: 1.55, headScale: 1.0, stoop: 0.1, walkAmp: 0.7,
    costume: astronomerCostume, prop: "astrolabe", propHand: "L",
    face: { eye: "worried", brow: "sad", mouth: "wavy", cheek: "#f2b0a0" },
    react: [0.84, 1.0], reactType: "pointUp" },
];

function buildCharacter(s: Spec): Rig2D {
  const H = s.height;
  const headR = 0.185 * H * s.headScale;      // bara gol sar, reference jaisa
  const torsoW = headR / 0.58;                // costume convention headR=0.58w
  const torsoH = 0.34 * H;
  const hipY = 0.30 * H;
  const torsoTop = hipY + torsoH;
  const headCentreY = H - headR * 0.94;

  const group = new THREE.Group();
  group.name = s.id;
  group.position.set(s.x, 0, s.z);
  group.rotation.y = s.yaw;

  // contact shadow blob (ground par, character ke saath billboard hota hai)
  const shadow = flatCircle(group, "#140d18", torsoW * 0.62, torsoW * 0.2, 0, 0.015, -0.04, 0);
  shadow.rotation.x = -Math.PI / 2;
  shadow.material = (shadow.material as THREE.MeshBasicMaterial).clone();
  (shadow.material as THREE.MeshBasicMaterial).transparent = true;
  (shadow.material as THREE.MeshBasicMaterial).opacity = 0.32;
  (shadow.material as THREE.MeshBasicMaterial).depthWrite = false;
  shadow.castShadow = false;

  const body = new THREE.Group();
  group.add(body);

  // taangein: patli kaali sticks, ghutna chain
  const mkLeg = (side: 1 | -1) => {
    const thigh = stickLimb(body, hipY * 0.52, 0.038);
    thigh.joint.position.set(side * torsoW * 0.2, hipY, -0.025);
    const shin = stickLimb(thigh.end, hipY * 0.48, 0.034);
    // paon: chhota kaala flat shoe aage ki taraf
    flatCircle(shin.end, "#17121c", 0.075, 0.032, 0.035, 0.01, 0.01, 0);
    return { joint: thigh.joint, end: shin.joint };
  };
  const legL = mkLeg(-1), legR = mkLeg(1);

  // torso costume (flat)
  const torso = new THREE.Group();
  torso.position.set(0, hipY + torsoH / 2, 0);
  body.add(torso);

  // baazu: patli kaali sticks, kohni chain, torso ke peeche z
  const mkArm = (side: 1 | -1) => {
    const up = stickLimb(body, 0.2 * H, 0.036);
    up.joint.position.set(side * torsoW * 0.47, torsoTop - 0.07, -0.03);
    const fore = stickLimb(up.end, 0.18 * H, 0.032);
    return { joint: up.joint, end: fore.joint, hand: fore.end };
  };
  const armL = mkArm(-1), armR = mkArm(1);

  // sar: neck pivot (anim) + andar face-centre group (costume/face)
  const head = new THREE.Group();
  head.position.set(0, torsoTop - 0.04, 0.02);
  body.add(head);
  const faceGroup = new THREE.Group();
  faceGroup.position.y = headCentreY - (torsoTop - 0.04);
  head.add(faceGroup);
  const face = makeFace(faceGroup, { headR, ...s.face });

  // costume torso+head dono par (head group = face centre)
  s.costume(torso, faceGroup, torsoW, torsoH);

  // prop haath mein / sar par
  const prop = makeProp(s.prop);
  if (s.propHand === "head") {
    prop.position.set(0.06, headR * 0.92, 0.02);
    faceGroup.add(prop);
  } else {
    const hand = s.propHand === "L" ? armL.hand : armR.hand;
    prop.position.set(0, -0.02, 0.045);
    hand.add(prop);
  }

  return {
    group, body, head,
    armL: { joint: armL.joint, end: armL.end },
    armR: { joint: armR.joint, end: armR.end },
    legL, legR,
    eyes: face.eyes, shadow, spec: s,
  };
}

export type Cast3D = {
  root: THREE.Group;
  hero: THREE.Group;
  scribe: THREE.Group;
  update: (frame: number, u: number, walking: boolean) => void;
};

/** Full 2D flat cast. hero/scribe root se bahar (scene position karta hai). */
export function buildCast(): Cast3D {
  const root = new THREE.Group();
  root.name = "eratosthenesCast2D";
  const rigs = CAST.map(buildCharacter);
  for (const rig of rigs.slice(2)) root.add(rig.group);
  const update = (frame: number, u: number, walking: boolean) => {
    for (const rig of rigs) pose2D(rig, frame, u, walking);
  };
  update(0, 0, false);
  return { root, hero: rigs[0].group, scribe: rigs[1].group, update };
}
