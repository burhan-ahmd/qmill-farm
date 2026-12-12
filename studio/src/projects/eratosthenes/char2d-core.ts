// Eratosthenes — 2D flat character core (Ustad Ji reference, 2026-12-12).
// Reference look (7 screenshots): a 2D cartoon figure living inside the 3D world —
// bara gol safed chehra with a MOTI near-black outline, tiny simple eyes, thick
// brows, small mouth, flat saturated costume torso (neon vest / red shirt / pale
// blue shirt), and patli kaali stick arms/legs ending in rounded tips / small feet.
// Everything here is a flat ShapeGeometry card in the character's local XY plane
// (front = +Z); the rig/costume tasks pose and yaw these groups in the 3D set.
//
// Colour pipeline (checked against paint.ts / lights.ts / Eratosthenes.tsx):
// post chain is ink -> DOF -> bloom (threshold 1.0) -> NEUTRAL tone map (a
// fullscreen ToneMappingEffect) -> grade (mid saturation 1.04-1.12 + gentle
// S-curve). Because the tone map is a fullscreen effect, material.toneMapped
// alone does NOT bypass it — every pixel passes Neutral + grade. So flat colours
// are treated as ON-SCREEN targets and pre-inverted through lights.ts untone()
// (same trick the sky/clouds use), with a small 0.94 pre-desaturation so the
// grade's saturation nudge lands on the reference colour instead of overshooting
// into neon, and a 0.97 channel clamp so a white face / neon vest can never
// cross the bloom threshold and glow. toneMapped:false is still set so the
// material stays correct if renderer tone mapping is ever switched on.
//
// Ink: scene.tsx protectInk() puts the whole cast subtree on layer NOINK, and
// MeshBasicMaterial is excluded from the world ink pass anyway — these cards
// carry their OWN painted outline (scaled ink copy behind, z-0.012), exactly
// like the reference, and never get a second world-ink line.
//
// Deterministic, no canvas/document, no randomness: runs headless under tsx.
// Layering convention inside a character group (local z, front = +):
//   limbs z=-0.03..-0.015 (behind torso), torso z=0, torso details z=+0.012..,
//   head/face z=+0.02, face features +0.012 above the face card, hair/hat above
//   that. flatShape's own outline always sits 0.012 behind its fill.
import * as THREE from "three";
import { untone } from "./lights";

/** Reference outline ink: near-black plum, darker than the old 3D cast ink. */
export const INK2D = "#17121c";
/** Face white: a hair off pure white so untone()+clamp never blooms. */
export const FACE_WHITE = "#fbfaf6";

export type FlatOpts = {
  /** outline thickness in metres (extra radius around the shape); 0 = none. Default 0.018. */
  outline?: number;
  /** local z of the fill (outline goes to z-0.012). Default 0. */
  z?: number;
  /** 0..1; <1 makes the card transparent + depthWrite off. Default 1. */
  opacity?: number;
};

// ---------------------------------------------------------------- materials
const matCache = new Map<string, THREE.MeshBasicMaterial>();
/**
 * Flat unlit material whose hex is the ON-SCREEN target colour (see header).
 * Cached/shared by colour+opacity — clone() before mutating one instance.
 */
export function flatMat(color: string, opacity = 1): THREE.MeshBasicMaterial {
  const key = color + "|" + opacity;
  let m = matCache.get(key);
  if (m) return m;
  // 0.94 pre-desaturation (grade adds 1.04-1.12 back) in sRGB channel space.
  let target: string = color;
  const hex = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (hex) {
    const n = parseInt(hex[1], 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const mix = (c: number) => Math.round(luma + (c - luma) * 0.94);
    target = "#" + [mix(r), mix(g), mix(b)].map((c) => c.toString(16).padStart(2, "0")).join("");
  }
  const col = untone(target);
  const peak = Math.max(col.r, col.g, col.b);
  if (peak > 0.97) col.multiplyScalar(0.97 / peak); // stay under bloom thr 1.0
  m = new THREE.MeshBasicMaterial({
    color: col,
    toneMapped: false,
    side: THREE.DoubleSide, // orbit behind a character must not make him vanish
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity >= 1,
  });
  m.shadowSide = THREE.DoubleSide;
  matCache.set(key, m);
  return m;
}

// ------------------------------------------------------------------- shapes
/** Ellipse centred on origin. */
export function circleShape(rx: number, ry: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absellipse(0, 0, rx, ry, 0, Math.PI * 2, false, 0);
  return s;
}

/** Rounded rectangle centred on origin. */
export function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const x = w / 2, y = h / 2, rr = Math.max(0, Math.min(r, x, y));
  const s = new THREE.Shape();
  s.moveTo(-x + rr, -y);
  s.lineTo(x - rr, -y); s.quadraticCurveTo(x, -y, x, -y + rr);
  s.lineTo(x, y - rr); s.quadraticCurveTo(x, y, x - rr, y);
  s.lineTo(-x + rr, y); s.quadraticCurveTo(-x, y, -x, y - rr);
  s.lineTo(-x, -y + rr); s.quadraticCurveTo(-x, -y, -x + rr, -y);
  return s;
}

/**
 * Trapezoid centred on origin: width wTop at +h/2, wBot at -h/2, rounded
 * corners r. This is the reference torso silhouette (narrow shoulders,
 * wider rounded hem) when wBot > wTop.
 */
export function roundedTrap(wTop: number, wBot: number, h: number, r: number): THREE.Shape {
  const xt = wTop / 2, xb = wBot / 2, y = h / 2;
  const rr = Math.max(0, Math.min(r, xt, xb, y));
  const s = new THREE.Shape();
  s.moveTo(-xt + rr, y);
  s.lineTo(xt - rr, y); s.quadraticCurveTo(xt, y, xt + (xb - xt) * (rr / h), y - rr);
  s.lineTo(xb, -y + rr); s.quadraticCurveTo(xb, -y, xb - rr, -y);
  s.lineTo(-xb + rr, -y); s.quadraticCurveTo(-xb, -y, -xb, -y + rr);
  s.lineTo(-xt - (xb - xt) * (rr / h), y - rr); s.quadraticCurveTo(-xt, y, -xt + rr, y);
  return s;
}

type Pt = [number, number];
/** Smooth closed blob through points (Catmull-Rom -> cubic beziers). Hair masses, cheeks, droplets. */
export function blobShape(points: Pt[]): THREE.Shape {
  const n = points.length;
  const s = new THREE.Shape();
  if (n < 3) { // degenerate: fall back to a small circle at the centroid
    const cx = points.reduce((a, p) => a + p[0], 0) / Math.max(1, n);
    const cy = points.reduce((a, p) => a + p[1], 0) / Math.max(1, n);
    s.absellipse(cx, cy, 0.01, 0.01, 0, Math.PI * 2, false, 0);
    return s;
  }
  s.moveTo(points[0][0], points[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n], p1 = points[i];
    const p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
    s.bezierCurveTo(
      p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
      p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6,
      p2[0], p2[1],
    );
  }
  s.closePath();
  return s;
}

/** Sample an open Catmull-Rom spline through points (for arcLine ribbons). */
function sampleSpline(points: Pt[], per = 8): Pt[] {
  if (points.length < 3) return points.slice();
  const out: Pt[] = [];
  const ext = [points[0], ...points, points[points.length - 1]];
  for (let i = 1; i < ext.length - 2; i++) {
    const [p0, p1, p2, p3] = [ext[i - 1], ext[i], ext[i + 1], ext[i + 2]];
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      const cr = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

// --------------------------------------------------------------- flat cards
/**
 * One flat card: ShapeGeometry fill + moti kaali outline as a scaled copy of
 * the same geometry behind it (z-0.012, scaled about the shape's bbox centre
 * per-axis so the border stays ~uniform even on long thin shapes).
 * Geometry keeps the shape's own coordinates; position the returned mesh.
 * castShadow on fill + outline (the sun throws the character's flat shadow;
 * pair with lights.ts contactShadow blob for grounding).
 */
export function flatShape(
  parent: THREE.Object3D, shape: THREE.Shape, color: string, opts: FlatOpts = {},
): THREE.Mesh {
  const outline = opts.outline ?? 0.018;
  const opacity = opts.opacity ?? 1;
  const geo = new THREE.ShapeGeometry(shape, 28);
  const mesh = new THREE.Mesh(geo, flatMat(color, opacity));
  mesh.name = "flat2d";
  mesh.position.z = opts.z ?? 0;
  mesh.castShadow = true;
  if (outline > 0) {
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const cx = (bb.min.x + bb.max.x) / 2, cy = (bb.min.y + bb.max.y) / 2;
    const hw = Math.max(0.004, (bb.max.x - bb.min.x) / 2);
    const hh = Math.max(0.004, (bb.max.y - bb.min.y) / 2);
    const sx = 1 + outline / hw, sy = 1 + outline / hh;
    const ink = new THREE.Mesh(geo, flatMat(INK2D, opacity));
    ink.name = "ink2d";
    ink.scale.set(sx, sy, 1);
    ink.position.set(cx * (1 - sx), cy * (1 - sy), -0.012);
    ink.castShadow = true;
    mesh.add(ink);
  }
  parent.add(mesh);
  return mesh;
}

/** Flat ellipse card at (x,y,z). outline in metres, 0 = none. */
export function flatCircle(
  parent: THREE.Object3D, color: string, rx: number, ry: number,
  x: number, y: number, z: number, outline = 0.018,
): THREE.Mesh {
  const m = flatShape(parent, circleShape(rx, ry), color, { outline, z });
  m.position.x = x; m.position.y = y;
  return m;
}

/** Flat rounded-rect card at (x,y,z), optional rotZ (radians) + outline. */
export function flatRect(
  parent: THREE.Object3D, color: string, w: number, h: number,
  x: number, y: number, z: number, rotZ = 0, outline = 0.018,
): THREE.Mesh {
  const r = Math.min(w, h) * 0.22;
  const m = flatShape(parent, roundedRectShape(w, h, Math.min(r, 0.02)), color, { outline, z });
  m.position.x = x; m.position.y = y; m.rotation.z = rotZ;
  return m;
}

/** Outline-free stripe (vest reflective bands, sash, belt line, teeth lines). */
export function flatStripe(
  parent: THREE.Object3D, color: string, w: number, h: number,
  x: number, y: number, z: number, rotZ = 0,
): THREE.Mesh {
  return flatRect(parent, color, w, h, x, y, z, rotZ, 0);
}

/**
 * Thick flat line through points (brows, mouth arcs, closed eyes, fold lines):
 * a ribbon shape offset ±width/2 from a smoothed spline, round caps at both
 * ends, all in the local XY plane at z. Returns a Group at origin — position /
 * rotate the group, points are local.
 */
export function arcLine(
  parent: THREE.Object3D, color: string, width: number, points: Pt[], z = 0,
): THREE.Group {
  const g = new THREE.Group();
  g.name = "arc2d";
  g.position.z = z;
  const pts = sampleSpline(points);
  const hw = width / 2;
  const left: Pt[] = [], right: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    left.push([pts[i][0] - dy * hw, pts[i][1] + dx * hw]);
    right.push([pts[i][0] + dy * hw, pts[i][1] - dx * hw]);
  }
  const ribbon = new THREE.Shape();
  ribbon.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < left.length; i++) ribbon.lineTo(left[i][0], left[i][1]);
  for (let i = right.length - 1; i >= 0; i--) ribbon.lineTo(right[i][0], right[i][1]);
  ribbon.closePath();
  flatShape(g, ribbon, color, { outline: 0 });
  for (const p of [pts[0], pts[pts.length - 1]]) {
    flatCircle(g, color, hw, hw, p[0], p[1], 0, 0); // round caps
  }
  parent.add(g);
  return g;
}

// --------------------------------------------------------------------- face
export type EyeKind = "dot" | "oval" | "happy" | "worried" | "stern" | "sleepy";
export type BrowKind = "flat" | "angry" | "raised" | "sad";
export type MouthKind = "smile" | "flat" | "grin" | "o" | "smirk" | "wavy";
export type FaceSpec = {
  headR: number;
  eye: EyeKind;
  brow: BrowKind;
  mouth: MouthKind;
  /** cheek blush colour; omit for none */
  cheek?: string;
  freckles?: boolean;
  sweat?: boolean;
  /** face fill; default FACE_WHITE (reference). */
  skin?: string;
};
export type FaceRig = {
  /** the white head card (outline included) */
  head: THREE.Mesh;
  /** [left, right] eye groups, pivot at each eye centre — scaleY to blink */
  eyes: THREE.Object3D[];
  /** [left, right] brow groups, pivot at each brow centre */
  brows: THREE.Object3D[];
  /** mouth group, pivot at mouth centre — scale/offset for talk shapes */
  mouth: THREE.Object3D;
};

/**
 * Bara gol safed chehra + simple features, centred on parent's origin
 * (parent = head group; caller positions it and adds hair/hat at z > +0.03).
 * Proportions from the reference: eyes small and upper-middle, brows thick
 * and close above them, mouth small and low, outline ~7.5% of headR.
 * Feature z: cheeks +0.012, eyes/brows/mouth +0.024 above the face card.
 */
export function makeFace(parent: THREE.Object3D, spec: FaceSpec): FaceRig {
  const R = spec.headR;
  const head = flatCircle(parent, spec.skin ?? FACE_WHITE, R, R * 0.94, 0, 0, 0, R * 0.075);
  head.name = "head2d";
  const FZ = 0.024; // feature plane

  if (spec.cheek) {
    for (const s of [-1, 1]) {
      const c = flatShape(parent, circleShape(R * 0.17, R * 0.105), spec.cheek,
        { outline: 0, z: 0.012, opacity: 0.55 });
      c.position.x = s * R * 0.56; c.position.y = -R * 0.2;
    }
  }
  if (spec.freckles) {
    const spots: Pt[] = [[-0.42, -0.1], [-0.3, -0.16], [-0.18, -0.09],
      [0.18, -0.09], [0.3, -0.16], [0.42, -0.1]];
    for (const [fx, fy] of spots) {
      const d = flatShape(parent, circleShape(R * 0.022, R * 0.022), INK2D,
        { outline: 0, z: 0.014, opacity: 0.5 });
      d.position.x = fx * R; d.position.y = fy * R;
    }
  }

  // ---- eyes: one pivot group per eye so blink = eyes[i].scale.y
  const eyes: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.name = s < 0 ? "eyeL" : "eyeR";
    eye.position.set(s * R * 0.34, R * 0.06, FZ);
    parent.add(eye);
    switch (spec.eye) {
      case "dot":
        flatCircle(eye, INK2D, R * 0.05, R * 0.072, 0, 0, 0, 0);
        break;
      case "oval": // big white oval, ink rim, centred pupil (surprise / hero)
        flatCircle(eye, "#ffffff", R * 0.155, R * 0.19, 0, 0, 0, R * 0.04);
        flatCircle(eye, INK2D, R * 0.052, R * 0.062, -s * R * 0.015, -R * 0.01, 0.012, 0);
        flatCircle(eye, "#ffffff", R * 0.018, R * 0.018, -s * R * 0.03, R * 0.025, 0.02, 0);
        break;
      case "worried": // white oval, tiny pupil glancing up-in (reference driver)
        flatCircle(eye, "#ffffff", R * 0.14, R * 0.165, 0, 0, 0, R * 0.038);
        flatCircle(eye, INK2D, R * 0.03, R * 0.036, -s * R * 0.03, R * 0.045, 0.012, 0);
        break;
      case "happy": // closed ∩ arcs
        arcLine(eye, INK2D, R * 0.065,
          [[-R * 0.13, -R * 0.03], [-R * 0.06, R * 0.06], [0, R * 0.085],
           [R * 0.06, R * 0.06], [R * 0.13, -R * 0.03]]);
        break;
      case "stern": { // slanted ink wedge under the angry brow (reference officer)
        const wedge = blobShape([[-R * 0.12, R * 0.045], [R * 0.1, R * 0.075],
          [R * 0.12, -R * 0.02], [0, -R * 0.075], [-R * 0.11, -R * 0.045]]);
        const m = flatShape(eye, wedge, INK2D, { outline: 0 });
        m.rotation.z = s * 0.16; // inner edge drops toward the nose
        flatCircle(eye, "#ffffff", R * 0.02, R * 0.02, s * R * 0.04, R * 0.02, 0.012, 0);
        break;
      }
      case "sleepy": // shallow ∪ + one lash tick
        arcLine(eye, INK2D, R * 0.055,
          [[-R * 0.12, R * 0.035], [-R * 0.05, -R * 0.03], [R * 0.05, -R * 0.03], [R * 0.12, R * 0.035]]);
        arcLine(eye, INK2D, R * 0.04,
          [[s * R * 0.11, R * 0.03], [s * R * 0.16, R * 0.075]]);
        break;
    }
    eyes.push(eye);
  }

  // ---- brows: thick arcs, pivot at centre; shape carries the emotion
  const brows: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const brow = new THREE.Group();
    brow.name = s < 0 ? "browL" : "browR";
    const raised = spec.brow === "raised" ? R * 0.09 : 0;
    brow.position.set(s * R * 0.34, R * 0.34 + raised, FZ);
    parent.add(brow);
    const w = R * 0.19; // half-length
    let pts: Pt[];
    switch (spec.brow) {
      case "angry": // inner end low, outer end high
        pts = [[-s * w, -R * 0.075], [0, -R * 0.005], [s * w, R * 0.075]]; break;
      case "sad": // inner end high
        pts = [[-s * w, R * 0.08], [0, R * 0.02], [s * w, -R * 0.045]]; break;
      case "raised":
        pts = [[-w, -R * 0.02], [-w * 0.4, R * 0.055], [w * 0.4, R * 0.055], [w, -R * 0.02]]; break;
      default: // flat: near-straight, slight arch (reference default)
        pts = [[-w, -R * 0.012], [0, R * 0.03], [w, -R * 0.012]];
    }
    arcLine(brow, INK2D, R * 0.085, pts);
    brows.push(brow);
  }

  // ---- mouth: pivot group at mouth centre
  const mouth = new THREE.Group();
  mouth.name = "mouth";
  mouth.position.set(0, -R * 0.4, FZ);
  parent.add(mouth);
  switch (spec.mouth) {
    case "smile":
      arcLine(mouth, INK2D, R * 0.06,
        [[-R * 0.17, R * 0.045], [-R * 0.08, -R * 0.045], [0, -R * 0.065],
         [R * 0.08, -R * 0.045], [R * 0.17, R * 0.045]]);
      break;
    case "flat": // tiny straight mouth, ends droop a touch (reference officer)
      arcLine(mouth, INK2D, R * 0.055,
        [[-R * 0.11, -R * 0.018], [0, R * 0.012], [R * 0.11, -R * 0.018]]);
      break;
    case "grin": { // wide white teeth grin with ink rim + tooth lines
      const w = R * 0.3, d = R * 0.21;
      const pts: Pt[] = [];
      for (let i = 0; i <= 12; i++) {
        const a = Math.PI + (i / 12) * Math.PI;
        pts.push([Math.cos(a) * w, Math.sin(a) * d + d * 0.35]);
      }
      const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
      shape.closePath();
      flatShape(mouth, shape, "#ffffff", { outline: R * 0.045 });
      for (const fx of [-0.5, 0, 0.5]) {
        const x = fx * w;
        const depth = d * Math.sqrt(Math.max(0, 1 - fx * fx));
        flatStripe(mouth, INK2D, R * 0.02, depth * 0.92, x, d * 0.35 - depth / 2, 0.012);
      }
      break;
    }
    case "o":
      flatCircle(mouth, INK2D, R * 0.07, R * 0.09, 0, 0, 0, R * 0.03);
      break;
    case "smirk":
      arcLine(mouth, INK2D, R * 0.055,
        [[-R * 0.16, -R * 0.01], [-R * 0.04, -R * 0.055], [R * 0.1, -R * 0.02], [R * 0.18, R * 0.06]]);
      break;
    case "wavy": { // worried ~ mouth (reference driver)
      const pts: Pt[] = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        pts.push([(t - 0.5) * R * 0.34, Math.sin(t * Math.PI * 3) * R * 0.038]);
      }
      arcLine(mouth, INK2D, R * 0.052, pts);
      break;
    }
  }

  if (spec.sweat) {
    // blue droplet, upper viewer-left of the face, tip up
    const drop = blobShape([[0, R * 0.16], [R * 0.085, -R * 0.02], [R * 0.07, -R * 0.13],
      [0, -R * 0.17], [-R * 0.07, -R * 0.13], [-R * 0.085, -R * 0.02]]);
    const m = flatShape(parent, drop, "#7fd4f2", { outline: R * 0.032, z: FZ + 0.012 });
    m.position.x = -R * 0.58; m.position.y = R * 0.52; m.rotation.z = 0.18;
    flatCircle(parent, "#ffffff", R * 0.025, R * 0.04, -R * 0.61, R * 0.46, FZ + 0.024, 0);
  }

  return { head, eyes, brows, mouth };
}

// -------------------------------------------------------------------- limbs
export type LimbRig = {
  /** pivot at the shoulder/hip; rotate joint.rotation.z to swing the limb */
  joint: THREE.Group;
  /** group at the far tip (hand/foot); attach shoes, props, or a second
   *  stickLimb(end, ...) for an elbow/knee chain */
  end: THREE.Group;
  mesh: THREE.Mesh;
};

/**
 * Patli kaali stick limb hanging straight DOWN from the joint pivot
 * (reference arms/legs). Stadium-shaped card, width across, len long,
 * rounded shoulder blob at the pivot so rotation never opens a gap, small
 * rounded hand/ankle blob at the end. Ink coloured, no extra outline.
 * Caller sets joint.position (shoulder/hip, z behind torso) and rotation.z.
 */
export function stickLimb(parent: THREE.Object3D, len: number, width: number): LimbRig {
  const joint = new THREE.Group();
  joint.name = "limb2d";
  parent.add(joint);
  const hw = width / 2;
  // stadium: straight sides + semicircular ends, top cap centred on pivot
  const s = new THREE.Shape();
  s.absarc(0, 0, hw, Math.PI, 0, true);            // top cap (over the pivot)
  s.lineTo(hw, -len);
  s.absarc(0, -len, hw, 0, Math.PI, true);         // bottom cap
  s.lineTo(-hw, 0);
  s.closePath();
  const mesh = flatShape(joint, s, INK2D, { outline: 0 });
  mesh.name = "stick2d";
  flatCircle(joint, INK2D, hw * 1.18, hw * 1.18, 0, 0, 0.004, 0); // shoulder/hip blob
  const end = new THREE.Group();
  end.name = "limbEnd2d";
  end.position.set(0, -len, 0);
  joint.add(end);
  flatCircle(end, INK2D, hw * 1.05, hw * 1.05, 0, 0, 0.004, 0); // hand / ankle
  return { joint, end, mesh };
}
