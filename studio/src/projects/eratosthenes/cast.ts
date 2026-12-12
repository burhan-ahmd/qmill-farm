// ALL Eratosthenes characters in ONE file (toon.ts style, same construction as the king). Needs only toon.ts beside it.
// Each export draws a front view in the 600x1000 design space:  draw: (p) => CAST.librarian(p, { expr: "smile", blink })
import { Pen, bodyFront, headBlob, blobPts, mix, shade, mul } from "./toon";
import type { FrontOpts, Outfit } from "./toon";
type P2 = [number, number];
const BU = { adult: { a: 118, torso: 1.1, legs: 1.4, tw: 0.8 }, stout: { a: 118, torso: 1.15, legs: 1.32, tw: 0.92 }, kid: { a: 112, torso: 0.85, legs: 1.0, tw: 0.72 } };
/** accessory bone: which animated body part a drawing group is parented to (see make) */
export type Bone = "head" | "torso" | "handR" | "handL" | "hands";
export type Ctx = { p: Pen; cx: number; u: number; W: number; HH: number; hc: number; chin: number; crown: number; torsoBot: number; Ta: number; light: number; ow: number;
  H: ReturnType<typeof headBlob>; hp: P2[]; tp: P2[]; hR: P2; hL: P2; handR: number; bone: (b: Bone, fn: () => void) => void };
const SKIN = "#ffe2c2", TAN = "#c99067";
const box = (p: Pen, x0: number, y0: number, x1: number, y1: number, f: string, ol: number) => p.poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], f, ol);
const star = (p: Pen, x: number, y: number, r: number, col: string) => { const pts: P2[] = []; for (let k = 0; k < 10; k++) { const rr = k % 2 ? r * 0.45 : r, b = ((k * 36 - 90) * Math.PI) / 180; pts.push([x + rr * Math.cos(b), y + rr * Math.sin(b)]); } p.poly(pts, col, 0); };
const topCap = (c: Ctx, cut: number, s: number) => c.hp.filter(([, y]) => y < cut).map(([x, y]) => [300 + (x - 300) * s, c.hc + (y - c.hc) * s] as P2);
const capDraw = (c: Ctx, pts: P2[], col: string, ol = c.ow * 0.85) => { c.p.shadedFill(pts, col, mul(col, [0.62, 0.62, 0.7]), c.light, c.H.a, 0.35); c.p.poly(pts, null, ol); };
const puffs = (c: Ctx, col: string, n: number, r: number, from = 195, to = 345, k = 1.0) => { for (let i = 0; i < n; i++) { const a = ((from + ((to - from) * i) / (n - 1)) * Math.PI) / 180; c.p.ell(300 + c.H.a * k * Math.cos(a), c.hc + c.H.b * k * Math.sin(a), r, r, col, c.ow * 0.7); } };
const beard = (c: Ctx, col: string, len = 1, wid = 1) => {
  const { p, u, hc } = c, wk = wid * c.H.a / (50 * u), b: P2[] = ([[-40, 30], [-43, 44], [-32, 60], [-12, 72], [0, 76], [12, 72], [32, 60], [43, 44], [40, 30], [22, 35], [0, 33], [-22, 35]] as P2[]).map(([x, y]) => [300 + x * wk * u, hc + (30 + (y - 30) * len) * u]);
  p.gradFill(b, col, shade(col, 0.82), c.light); p.poly(b, null, c.ow * 0.85);
};
const hands = (c: Ctx) => { c.p.dot(c.hR[0], c.hR[1], c.handR); c.p.dot(c.hL[0], c.hL[1], c.handR); };
const jar = (c: Ctx, x: number, y: number, s: number, col: string) => {
  const { p, u } = c; p.poly([[x - 9 * s * u, y - 40 * s * u], [x + 9 * s * u, y - 40 * s * u], [x + 12 * s * u, y - 28 * s * u], [x - 12 * s * u, y - 28 * s * u]], mix(col, "#ffffff", 0.1), 2 * u);
  p.ell(x, y - 41 * s * u, 11 * s * u, 4 * s * u, shade(col, 0.7), 2 * u); p.ell(x, y - 8 * s * u, 30 * s * u, 34 * s * u, col, 2.4 * u);
  p.stroke([[x - 28 * s * u, y - 12 * s * u], [x + 28 * s * u, y - 12 * s * u]], 2 * u, shade(col, 0.7)); p.ell(x - 10 * s * u, y - 20 * s * u, 7 * s * u, 10 * s * u, "rgba(255,230,200,0.35)", 0);
};
// Accessory parenting: ctx anchors/shapes are built in bodyFront's own pre-rotation frame (bob, bend squash,
// fat widths, neck yaw/pitch head shift all baked into chin/hc/cx/Ta/W/hp/tp/hR/hL, mirroring toon.ts formulas),
// then each drawing group is drawn under the SAME Pen rotation bodyFront uses for that body part:
//   pre            -> head bone (hair/hood/nemes behind the head)
//   post (default) -> torso bone (upper-body rotation about the hips: tilt + sway + bend lean)
//   bone("head")   -> head rotation about the neck base (tilt/sway/bend + headTilt + neckPitch), plus the
//                     neckYaw/bend head-centre shift, so caps/beards/laurel/turban/jar-on-head track the skull
//   bone("handR"/"handL"/"hands") -> torso rotation composed with a clamped forearm-angle delta about the
//                     animated hand point(s), so held props follow walk swing / carry / reach / wave and tilt
//                     a little with the forearm (level while carrying). hR/hL are the exact animated hand points.
// At rest (no rig opts) every transform is the identity and every anchor equals the approved static design.
const make = (o: Outfit, seed: number, pre?: (c: Ctx) => void, post?: (c: Ctx) => void, ex: FrontOpts = {}) => (p: Pen, opts: FrontOpts = {}) => {
  const O: FrontOpts = { ...ex, ...opts };
  const B = BU[o.build ?? "adult"], facing = O.facing ?? 0, light = O.light ?? (-120 * Math.PI) / 180;
  const mode = O.mode ?? "march", phase = O.phase ?? 0, two = Math.PI * 2, rad = (d: number) => (d * Math.PI) / 180;
  const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
  const lerp2 = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const rotPt = (q: P2, a: number, c: P2): P2 => [c[0] + (q[0] - c[0]) * Math.cos(a) - (q[1] - c[1]) * Math.sin(a), c[1] + (q[0] - c[0]) * Math.sin(a) + (q[1] - c[1]) * Math.cos(a)];
  // rig amounts, clamped exactly as bodyFront clamps them
  const fatK = clamp(O.fat ?? 0, 0, 1), carryK = clamp(O.carry ?? 0, 0, 1), reachK = clamp(O.reach ?? 0, -1, 1);
  const yaw = clamp(O.neckYaw ?? 0, -1, 1), pitch = clamp(O.neckPitch ?? 0, -45, 45), bendK = clamp(O.bend ?? 0, -60, 60);
  const swingK = clamp(O.armSwing ?? 1, 0, 2.5);
  const bendSin = Math.sin(rad(bendK)), viewerK = 1 + 0.07 * bendSin;
  const H0 = headBlob(seed, B.a * (1 + 0.1 * fatK) * viewerK, facing);
  const baseB = H0.b / ((1 + 0.1 * fatK) * viewerK);
  const Hbody = { ...H0, b: baseB * (1 + 0.04 * fatK) * viewerK };
  const W = 2 * Hbody.a, HH = 2 * baseB, u = (2 * B.a) / 100;
  const tall = (1 + B.torso + B.legs) * HH, sole = 975;
  const bob = mode === "march" ? 0.025 * tall * Math.cos(2 * two * phase) : mode === "stroll" ? 0.015 * tall * Math.cos(2 * two * phase) : 0;
  const torsoBot = mode === "sit" ? sole - 0.2 * HH : sole - B.legs * HH + bob;
  const hipY = torsoBot - 0.12 * HH;
  const squash = Math.cos(rad(bendK)), cx0 = 300 - bendSin * 20 * u;
  const chin = hipY + (torsoBot - B.torso * HH - hipY) * squash;
  const hcBody = chin - Hbody.b * (0.35 + 0.65 * squash), crownBody = hcBody - Hbody.b;
  const sway = mode === "march" ? 1.6 * Math.sin(two * phase) : mode === "stroll" ? 1.0 * Math.sin(two * phase) : 0;
  const A = (O.tilt ?? 0) + sway + bendK * 0.16;
  const T = { a: (((B.tw / 2) * W) / 1.06) * (1 + 0.38 * fatK) * viewerK, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6,
    egg: (o.build === "stout" ? 0.17 : 0.12) + 0.12 * fatK, asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = cx0 + 3 * u * facing, tcy = torsoBot - T.b;
  // arms: same shoulder/elbow/hand solving as bodyFront, so hR/hL land on the drawn hands in every pose
  const sh = (side: number): P2 => [tcx + side * 0.85 * T.a, chin + 0.12 * HH];
  const hang = (side: number, fwd: number): [P2, P2, P2] => {
    const S = sh(side), f = clamp(fwd, -1.6, 1.6), fp = Math.max(0, f), fm = Math.max(0, -f);
    const exx = tcx + side * (1.12 * T.a + 4 * u) + side * 3 * u * fm - side * 2 * u * fp;
    const hx = exx + side * 3 * u - side * 15 * u * fp + side * 6 * u * fm;
    return [S, [exx, S[1] + 0.48 * HH - 8 * u * fp + 2 * u * fm], [hx, chin + 1.04 * HH - Math.abs(f) * 10 * u - 7 * u * fp]];
  };
  const carryArm = (side: number): [P2, P2, P2] => [sh(side), [tcx + side * (1.08 * T.a + 9 * u), chin + 0.68 * HH],
    [tcx + side * (15 - 7 * carryK) * u, chin + (0.9 - 0.2 * carryK) * HH]];
  const reachArm = (): [P2, P2, P2] => reachK >= 0
    ? [sh(1), [tcx + 1.18 * T.a + 16 * u, chin + 0.3 * HH], [tcx + 1.4 * T.a + 42 * u, chin + 0.02 * HH]]
    : [sh(1), [tcx + 0.92 * T.a + 6 * u, chin + 0.64 * HH], [tcx - 0.25 * T.a, chin + 0.78 * HH]];
  const blendArm = (a: [P2, P2, P2], b: [P2, P2, P2], t: number): [P2, P2, P2] => [a[0], lerp2(a[1], b[1], t), lerp2(a[2], b[2], t)];
  const sw = (mode === "march" || mode === "stroll" ? Math.sin(two * phase) : 0) * swingK;
  let armL: [P2, P2, P2], armR: [P2, P2, P2];
  if (mode === "sit") {
    armL = [sh(-1), [tcx - (1.1 * T.a + 6 * u), sh(-1)[1] + 0.4 * HH], [tcx - (1.2 * T.a + 10 * u), torsoBot + 0.04 * HH]];
    armR = [sh(1), [tcx + (1.1 * T.a + 6 * u), sh(1)[1] + 0.4 * HH], [tcx + (1.2 * T.a + 10 * u), torsoBot + 0.04 * HH]];
  } else if (mode === "fall") {
    armL = [sh(-1), [tcx - (1.15 * T.a + 12 * u), sh(-1)[1] - 0.25 * HH], [tcx - (1.3 * T.a + 24 * u), sh(-1)[1] - 0.68 * HH]];
    armR = [sh(1), [tcx + (1.15 * T.a + 12 * u), sh(1)[1] - 0.25 * HH], [tcx + (1.3 * T.a + 24 * u), sh(1)[1] - 0.68 * HH]];
  } else if (carryK > 0) {
    armL = blendArm(hang(-1, -sw), carryArm(-1), carryK);
    armR = blendArm(hang(1, sw), carryArm(1), carryK);
  } else {
    armL = O.prop === "shako" ? hang(-1, 0) : hang(-1, -sw);
    if (reachK !== 0) armR = blendArm(hang(1, sw), reachArm(), Math.abs(reachK));
    else if (o.rifle && (mode === "march" || mode === "stand" || mode === "stroll")) {
      const G = lerp2([cx0 + 47 * u, torsoBot + 0.12 * HH], [cx0 + 64 * u, crownBody - 0.32 * HH], 0.1);
      armR = [sh(1), [tcx + 1.12 * T.a + 5 * u, sh(1)[1] + 0.45 * HH], G];
    } else if (O.wave !== undefined) {
      const S = sh(1);
      armR = [S, [tcx + 1.1 * T.a + 10 * u + 3 * u * O.wave, S[1] - 0.22 * HH], [tcx + 1.18 * T.a + 16 * u + 12 * u * O.wave, S[1] - 0.6 * HH]];
    } else if (O.prop === "icecream") {
      const S = sh(1);
      armR = [S, [tcx + 1.05 * T.a + 4 * u, S[1] + 0.45 * HH], [tcx + 0.5 * T.a, S[1] + 0.4 * HH]];
    } else if (Array.isArray(O.prop)) {
      const S = sh(1), k = clamp(O.prop[1], 0, 1);
      armR = [S, lerp2([tcx + 1.1 * T.a + 10 * u, S[1] - 0.15 * HH], [tcx + 1.2 * T.a + 10 * u, S[1] + 0.3 * HH], k),
        lerp2([tcx + 1.15 * T.a + 14 * u, S[1] - 0.55 * HH], [tcx + 1.45 * T.a + 22 * u, S[1] + 0.35 * HH], k)];
    } else armR = hang(1, sw);
  }
  // head local frame: callbacks draw around x=300, so the head bone also carries the (headCx-300) centre shift
  const pitchSin = Math.sin(rad(pitch));
  const neckBase: P2 = [cx0, chin + 0.08 * HH];
  const Ah = A + (O.headTilt ?? 0) + pitch * 0.3;
  const headCx = cx0 + yaw * 9 * u, hc = hcBody + pitchSin * 0.13 * HH;
  const H = { ...Hbody, a: Hbody.a * (1 - 0.07 * Math.abs(yaw)),
    b: Hbody.b * (1 - 0.1 * Math.max(0, pitchSin) + 0.03 * Math.max(0, -pitchSin)), asym: Hbody.asym + 0.1 * yaw };
  const crown = hc - H.b;
  const torsoRot: number[] | null = A ? [rad(A), cx0, hipY] : null;
  const [cpx, cpy] = rotPt(neckBase, rad(A), [cx0, hipY]), dxh = headCx - 300;
  const headRot: number[] = [rad(Ah), neckBase[0], neckBase[1],
    cpx - neckBase[0] + Math.cos(rad(Ah)) * dxh, cpy - neckBase[1] + Math.sin(rad(Ah)) * dxh];
  // held-prop tilt: forearm direction change vs the rest hang, damped + clamped, level while carrying
  const foreDelta = (side: number, arm: [P2, P2, P2]) => {
    const rest = hang(side, 0), v0: P2 = [rest[2][0] - rest[1][0], rest[2][1] - rest[1][1]], v1: P2 = [arm[2][0] - arm[1][0], arm[2][1] - arm[1][1]];
    return clamp(0.6 * Math.atan2(v0[0] * v1[1] - v0[1] * v1[0], v0[0] * v1[0] + v0[1] * v1[1]), -0.55, 0.55) * (1 - carryK);
  };
  const handRot = (pivot: P2, delta: number): number[] => {
    const up = A ? rotPt(pivot, rad(A), [cx0, hipY]) : pivot;
    return [rad(A) + delta, pivot[0], pivot[1], up[0] - pivot[0], up[1] - pivot[1]];
  };
  const dR = foreDelta(1, armR), dL = foreDelta(-1, armL);
  const rots: Record<Bone, number[] | null> = { head: headRot, torso: torsoRot,
    handR: handRot(armR[2], dR), handL: handRot(armL[2], dL),
    hands: handRot([(armR[2][0] + armL[2][0]) / 2, (armR[2][1] + armL[2][1]) / 2], (dR + dL) / 2) };
  const bone = (b: Bone, fn: () => void) => { const prev = p.rot; p.rot = rots[b]; fn(); p.rot = prev; };
  const c: Ctx = { p, cx: tcx, u, W, HH, hc, chin, crown, torsoBot, Ta: T.a, light, ow: 5 * u, H,
    hp: blobPts(300, hc, H), tp: blobPts(tcx, tcy, T), hR: armR[2], hL: armL[2], handR: 5.5 * u * (1 + 0.25 * fatK), bone };
  p.rot = null; p.ell(300, 972, 112, 13, "rgba(36,23,38,0.2)", 0);
  p.rot = headRot; pre?.(c); p.rot = null;
  bodyFront(p, o, { ...O, seed, light });
  p.rot = torsoRot;
  if (!o.dress) p.clip(c.tp, () => { const fc = shade(o.jacket, 0.78);
    p.stroke([[tcx - 0.4 * c.Ta, chin + 0.45 * HH], [tcx - 0.3 * c.Ta, chin + 0.7 * HH], [tcx - 0.36 * c.Ta, torsoBot - 0.04 * HH]], 1.6 * u, fc);
    p.stroke([[tcx + 0.3 * c.Ta, chin + 0.5 * HH], [tcx + 0.38 * c.Ta, chin + 0.72 * HH], [tcx + 0.3 * c.Ta, torsoBot - 0.05 * HH]], 1.6 * u, fc); });
  post?.(c); p.rot = null;
};

export const CAST = {
  eratosthenes: make({ jacket: "#2f5fb0", pants: "#6a5a8a", boots: "#8a5a2a", moustache: "#f3f0ea", hat: "laurel", skin: SKIN }, 3,
    (c) => { for (const s of [-1, 1]) for (let k = 0; k < 3; k++) c.p.ell(300 + s * c.H.a * 0.98, c.hc - 0.2 * c.HH + k * 0.17 * c.HH, 19 * c.u, 19 * c.u, "#f4f1ea", c.ow * 0.7); },
    (c) => { const { p, u } = c;
      p.clip(c.tp, () => p.band([[c.cx - 0.8 * c.Ta, c.chin + 0.12 * c.HH], [c.cx + 0.8 * c.Ta, c.torsoBot - 0.2 * c.HH]], "#f0c040", 0.1 * c.HH, 1.6 * u));
      p.clip(c.tp, () => p.band([[c.cx - c.W, c.torsoBot - 0.05 * c.HH], [c.cx + c.W, c.torsoBot - 0.05 * c.HH]], "#f0c040", 0.07 * c.HH, 1.4 * u));
      c.bone("head", () => { beard(c, "#ffffff", 1.0, 1.0);
      for (let a = 195; a <= 345; a += 15) { const r = (a * Math.PI) / 180, x = 300 + c.H.a * 1.0 * Math.cos(r), y = c.hc + c.H.b * 1.0 * Math.sin(r); p.ell(x, y, 11 * u, 4.6 * u, "#4f9a3c", 1.6 * u, 0, 360, a + 90); if (a % 45 === 0) p.ell(x, y - 4 * u, 4 * u, 4 * u, "#f0c040", 1.4 * u); } });
      const [hx, hy] = c.hR; c.bone("handR", () => { p.poly([[hx - 78 * u, hy - 10 * u], [hx + 6 * u, hy - 10 * u], [hx + 6 * u, hy + 12 * u], [hx - 78 * u, hy + 12 * u]], "#f6ecd0", 2.2 * u);
      for (const x of [hx - 78 * u, hx + 6 * u]) p.ell(x, hy + 1 * u, 5 * u, 11 * u, "#e8d4a0", 2 * u);
      p.stroke([[hx - 60 * u, hy - 2 * u], [hx - 8 * u, hy - 2 * u]], 1.6 * u, "#a0784a"); p.stroke([[hx - 60 * u, hy + 5 * u], [hx - 20 * u, hy + 5 * u]], 1.6 * u, "#a0784a"); }); hands(c); }, { expr: "smile_closed" }),

  scribeBoy: make({ jacket: "#d9b070", pants: "#8a5a3a", boots: "#5a3b2a", build: "kid", skin: SKIN }, 5,
    (c) => puffs(c, "#2a2330", 9, 26 * c.u * 0.8, 175, 365, 1.0),
    (c) => { const { p, u } = c, cap = topCap(c, c.crown + 0.2 * c.HH, 1.03); c.bone("head", () => capDraw(c, cap, "#2a2330"));
      const [hx, hy] = c.hR; c.bone("hands", () => { box(p, c.cx - 62 * u, hy - 120 * u, c.cx + 40 * u, hy - 10 * u, "#9a6a3a", 2.6 * u); box(p, c.cx - 52 * u, hy - 110 * u, c.cx + 30 * u, hy - 20 * u, "#f3e6c4", 1.6 * u);
      for (let k = 0; k < 4; k++) p.stroke([[c.cx - 44 * u, hy - 98 * u + k * 18 * u], [c.cx + 22 * u, hy - 98 * u + k * 18 * u]], 2.2 * u, k % 2 ? "#a0784a" : "#c0353a"); });
      c.bone("handR", () => p.band([[hx + 4 * u, hy + 6 * u], [hx + 30 * u, hy - 120 * u]], "#c0353a", 4 * u, 1.4 * u, "round")); hands(c); }, { expr: "grin" }),

  librarian: make({ jacket: "#8a5ac8", pants: "#3b3f52", boots: "#2a2330", dress: "#6e3fa8", hat: "band", skin: SKIN }, 7,
    (c) => c.p.ell(300, c.hc + 0.45 * c.HH, c.H.a * 1.14, c.H.b * 1.55, "#3a2a3a", c.ow),
    (c) => { const { p, u } = c, cap = topCap(c, c.crown + 0.24 * c.HH, 1.03); c.bone("head", () => { capDraw(c, cap, "#3a2a3a");
      p.stroke([[300, c.crown - 2 * u], [300 - 14 * u, c.crown + 0.2 * c.HH]], 1.6 * u, "#241726");
      p.clip(c.hp, () => p.band([[300 - c.H.a, c.crown + 0.3 * c.HH], [300 + c.H.a, c.crown + 0.3 * c.HH]], "#f0c040", 7 * u, 1.4 * u)); });
      p.band([[c.cx - 0.55 * c.W, c.torsoBot + 0.52 * c.HH], [c.cx + 0.55 * c.W, c.torsoBot + 0.52 * c.HH]], "#f0c040", 0.07 * c.HH, 1.6 * u);
      p.ell(c.cx, c.chin + 0.3 * c.HH, 6 * u, 6 * u, "#2fb5a8", 1.8 * u);
      const [hx, hy] = c.hR; c.bone("handR", () => { for (const [dx, a] of [[-6, -20], [4, 0], [14, 18]]) p.ell(hx + dx * u, hy - 28 * u, 7 * u, 40 * u, "#f6ecd0", 2 * u, 0, 360, a); });
      hands(c); }, { expr: "smile" }),

  camelDriver: make({ jacket: "#6b4a30", pants: "#4a3426", boots: "#3a2a22", moustache: "#2a1d18", hat: "turban", skin: TAN }, 9, undefined,
    (c) => { const { p, u } = c; c.bone("head", () => { beard(c, "#2a2022", 1.15, 1.05);
      const cap = topCap(c, c.crown + 0.4 * c.HH, 1.1); capDraw(c, cap, "#f1e3c0");
      p.clip(cap, () => { p.band([[300 - c.W, c.crown + 0.24 * c.HH], [300 + c.W, c.crown + 0.24 * c.HH]], "#c0353a", 0.1 * c.HH, 1.4 * u); for (let k = 0; k < 3; k++) p.stroke([[300 - c.W * 0.5, c.crown + (0.05 + k * 0.05) * c.HH], [300 + c.W * 0.5, c.crown + (0.1 + k * 0.05) * c.HH]], 1.5 * u, "#c9b88a"); });
      p.poly(cap, null, c.ow * 0.85); });
      p.clip(c.tp, () => { for (let k = -3; k <= 3; k++) p.poly([[c.cx + k * 22 * u - 8 * u, c.torsoBot - 0.07 * c.HH], [c.cx + k * 22 * u, c.torsoBot - 0.07 * c.HH - 10 * u], [c.cx + k * 22 * u + 8 * u, c.torsoBot - 0.07 * c.HH], [c.cx + k * 22 * u, c.torsoBot - 0.07 * c.HH + 10 * u]], "#f0c040", 1.4 * u); });
      p.band([[c.cx - 0.8 * c.Ta, c.torsoBot - 0.25 * c.HH], [c.cx + 0.8 * c.Ta, c.torsoBot - 0.25 * c.HH]], "#c0353a", 0.08 * c.HH, 1.6 * u);
      const [hx, hy] = c.hR; c.bone("handR", () => { p.band([[hx + 6 * u, hy + 20 * u], [hx + 6 * u, hy - 250 * u]], "#d9b070", 5 * u, 1.5 * u, "round");
      p.stroke([[hx + 6 * u, hy - 250 * u], [hx + 36 * u, hy - 262 * u], [hx + 40 * u, hy - 232 * u], [hx + 22 * u, hy - 226 * u]], 5 * u, "#d9b070"); }); hands(c); }, { expr: "stern" }),

  wellKeeper: make({ jacket: "#ece6d6", pants: "#5a7a8a", boots: "#6a4a2a", moustache: "#3a2a22", skin: "#f5c9a0" }, 11,
    (c) => { for (const s of [-1, 1]) for (let k = 0; k < 3; k++) c.p.ell(300 + s * c.H.a * 0.97, c.hc - 0.3 * c.HH + k * 0.2 * c.HH, 20 * c.u, 20 * c.u, "#f4f1ea", c.ow * 0.7); },
    (c) => { const { p, u } = c;
      p.clip(c.tp, () => { p.band([[c.cx - 0.85 * c.Ta, c.chin + 0.05 * c.HH], [c.cx + 0.85 * c.Ta, c.torsoBot - 0.1 * c.HH]], "#2f9aa8", 0.13 * c.HH, 1.6 * u); p.band([[c.cx - 0.9 * c.Ta, c.torsoBot - 0.2 * c.HH], [c.cx + 0.9 * c.Ta, c.torsoBot - 0.2 * c.HH]], "#e8c45a", 0.05 * c.HH, 1.4 * u); });
      p.ell(c.cx - 0.3 * c.Ta, c.chin + 0.3 * c.HH, 6 * u, 8 * u, "#4fd0e0", 1.8 * u);
      c.bone("handR", () => jar(c, c.hR[0] + 8 * u, c.hR[1] + 30 * u, 1.2, "#c46a3a")); hands(c); }, { expr: "neutral" }),

  bazaarWoman: make({ jacket: "#e0903a", pants: "#3b3f52", boots: "#4a3426", dress: "#2f8a5f", hat: "scarf", skin: SKIN }, 13,
    (c) => c.p.ell(300, c.hc - 0.95 * c.H.b, 22 * c.u, 22 * c.u, "#2a2330", c.ow * 0.8),
    (c) => { const { p, u } = c, cap = topCap(c, c.crown + 0.3 * c.HH, 1.06); c.bone("head", () => { capDraw(c, cap, "#e0793a");
      p.clip(cap, () => p.band([[300 - c.W, c.crown + 0.2 * c.HH], [300 + c.W, c.crown + 0.2 * c.HH]], "#f0c040", 7 * u, 1.4 * u)); p.poly(cap, null, c.ow * 0.85);
      p.ell(300 + 16 * u, c.crown - 8 * u, 9 * u, 9 * u, "#f08ab0", 2 * u); p.ell(300 + 16 * u, c.crown - 8 * u, 3 * u, 3 * u, "#f0c040", 0); });
      const y0 = c.torsoBot + 0.18 * c.HH; p.poly([[c.cx - 48 * u, y0], [c.cx + 48 * u, y0], [c.cx + 40 * u, y0 + 74 * u], [c.cx - 40 * u, y0 + 74 * u]], "#9a6a3a", 2.8 * u);
      for (let k = 0; k < 4; k++) p.stroke([[c.cx - 44 * u + k * 2 * u, y0 + 22 * u + k * 15 * u], [c.cx + 44 * u - k * 2 * u, y0 + 22 * u + k * 15 * u]], 1.5 * u, "#6a4624");
      for (const [dx, col] of [[-30, "#d23b3b"], [-12, "#f0a030"], [8, "#d23b3b"], [26, "#7a4bd0"], [-2, "#7ac04a"]] as const) p.ell(c.cx + dx * u, y0 - 2 * u, 12 * u, 11 * u, col, 2 * u);
      hands(c); }, { expr: "grin" }),

  philosopher: make({ jacket: "#c9c2b0", pants: "#8a7a60", boots: "#6a4a2a", build: "kid", skin: SKIN }, 15,
    (c) => puffs(c, "#f4f1ea", 11, 19 * c.u, 150, 390, 1.02),
    (c) => { const { p, u } = c; c.bone("head", () => { beard(c, "#f4f1ea", 0.55, 0.9);
      for (const s of [-1, 1]) { p.ell(300 + s * 13 * c.H.a / 50, c.hc, 11 * u, 11 * u, null, 2.2 * u); } p.stroke([[300 - 2 * u, c.hc], [300 + 2 * u, c.hc]], 2 * u); });
      const x = c.hR[0] + 6 * u; c.bone("handR", () => { p.band([[x, c.hR[1] + 24 * u], [x, c.hR[1] - 300 * u]], "#f4efe6", 6 * u, 1.6 * u, "round");
      for (let k = 0; k < 9; k++) p.stroke([[x - 3 * u, c.hR[1] - 8 * u - k * 32 * u], [x + 3 * u, c.hR[1] - 20 * u - k * 32 * u]], 3 * u, "#c0353a"); }); hands(c); }, { expr: "neutral" }),

  guard: make({ jacket: "#d9a35a", pants: "#3b3f52", boots: "#6a4a2a", dress: "#f6f1df", hat: "nemes", skin: TAN }, 17,
    (c) => { const { p, u } = c; for (const s of [-1, 1]) { const x = 300 + s * (c.H.a + 2 * u);
      p.poly([[x - 15 * u, c.hc - 14 * u], [x + 15 * u, c.hc - 14 * u], [x + 19 * u, c.chin + 0.5 * c.HH], [x - 19 * u, c.chin + 0.5 * c.HH]], "#e8b83a", c.ow * 0.8);
      p.clip([[x - 15 * u, c.hc - 14 * u], [x + 15 * u, c.hc - 14 * u], [x + 19 * u, c.chin + 0.5 * c.HH], [x - 19 * u, c.chin + 0.5 * c.HH]], () => { for (let k = 0; k < 7; k++) p.stroke([[x - 24 * u, c.hc + k * 24 * u], [x + 24 * u, c.hc + k * 24 * u]], 7 * u, "#2f5fb0"); }); } },
    (c) => { const { p, u } = c, cap = topCap(c, c.crown + 0.36 * c.HH, 1.06); c.bone("head", () => { capDraw(c, cap, "#e8b83a");
      p.clip(cap, () => { for (let k = 0; k < 4; k++) p.stroke([[300 - c.W, c.crown + (0.02 + k * 0.08) * c.HH], [300 + c.W, c.crown + (0.02 + k * 0.08) * c.HH]], 6 * u, "#2f5fb0"); }); p.poly(cap, null, c.ow * 0.85);
      for (const dx of [-10, 0, 10]) p.poly([[300 + (dx - 5) * u, c.crown + 4 * u], [300 + dx * u, c.crown - 22 * u], [300 + (dx + 5) * u, c.crown + 4 * u]], "#d23b3b", 1.8 * u); });
      p.ell(c.cx, c.chin + 0.06 * c.HH, 0.4 * c.W, 0.2 * c.HH, "#f0c040", c.ow * 0.8, 0, 180); p.ell(c.cx, c.chin + 0.06 * c.HH, 0.26 * c.W, 0.12 * c.HH, "#2f5fb0", 2 * u, 0, 180);
      p.band([[c.cx - 0.5 * c.W, c.torsoBot + 0.5 * c.HH], [c.cx + 0.5 * c.W, c.torsoBot + 0.5 * c.HH]], "#2f5fb0", 0.05 * c.HH, 1.4 * u);
      const [hx, hy] = c.hR; c.bone("handR", () => { p.band([[hx - 8 * u, hy + 20 * u], [hx + 20 * u, hy - 330 * u]], "#8a5a34", 5 * u, 1.5 * u, "round"); p.poly([[hx + 14 * u, hy - 322 * u], [hx + 26 * u, hy - 322 * u], [hx + 20 * u, hy - 368 * u]], "#c9ccd2", 2 * u); });
      const sx = c.hL[0] - 12 * u, sy = c.hL[1] - 10 * u; c.bone("handL", () => { p.ell(sx, sy, 50 * u, 54 * u, "#2f5fb0", 4 * u); p.ell(sx, sy, 32 * u, 35 * u, "#f0c040", 2.4 * u); p.ell(sx, sy, 10 * u, 10 * u, "#d23b3b", 2 * u); }); hands(c); }, { expr: "stern" }),

  waterWoman: make({ jacket: "#b8403a", pants: "#3b3f52", boots: "#2a2330", dress: "#a8372f", hat: "band", skin: "#f5c9a0" }, 19,
    (c) => { const { p, u } = c; p.ell(300, c.hc + 0.1 * c.HH, c.H.a * 1.08, c.H.b * 1.12, "#2a2330", c.ow); for (let k = 0; k < 5; k++) p.ell(300 + c.H.a * 0.95 + k * 2 * u, c.hc + 0.4 * c.HH + k * 0.2 * c.HH, 14 * u, 17 * u, "#2a2330", c.ow * 0.7); },
    (c) => { const { p, u } = c, cap = topCap(c, c.crown + 0.26 * c.HH, 1.03); c.bone("head", () => { capDraw(c, cap, "#2a2330");
      p.clip(c.hp, () => { p.band([[300 - c.H.a, c.crown + 0.28 * c.HH], [300 + c.H.a, c.crown + 0.28 * c.HH]], "#2f8a6f", 8 * u, 1.4 * u); p.stroke([[300 - c.H.a, c.crown + 0.28 * c.HH], [300 + c.H.a, c.crown + 0.28 * c.HH]], 2 * u, "#f0c040"); });
      jar(c, 300, c.crown - 10 * u, 0.9, "#2f9aa8"); });
      p.poly([[c.cx - 34 * u, c.torsoBot + 0.12 * c.HH], [c.cx + 34 * u, c.torsoBot + 0.12 * c.HH], [c.cx + 44 * u, c.torsoBot + 0.5 * c.HH], [c.cx - 44 * u, c.torsoBot + 0.5 * c.HH]], "#f3e6c4", 2.4 * u);
      p.ell(c.cx, c.chin + 0.45 * c.HH, 7 * u, 9 * u, "#4fd0e0", 1.8 * u); hands(c); }, { expr: "smile_closed" }),

  merchant: make({ jacket: "#7a2a3f", pants: "#3b2a4a", boots: "#c9962b", moustache: "#2a1d18", build: "stout", hat: "cap2", skin: "#f5c9a0" }, 21, undefined,
    (c) => { const { p, u } = c, cap = topCap(c, c.crown + 0.38 * c.HH, 1.04); c.bone("head", () => { capDraw(c, cap, "#2f7a55");
      p.clip(cap, () => p.band([[300 - c.W, c.crown + 0.26 * c.HH], [300 + c.W, c.crown + 0.26 * c.HH]], "#f0c040", 8 * u, 1.4 * u)); p.poly(cap, null, c.ow * 0.85); p.ell(300, c.crown + 0.26 * c.HH, 6 * u, 6 * u, "#d23b3b", 1.8 * u); });
      for (let a = 20; a <= 160; a += 14) { const r = (a * Math.PI) / 180; p.ell(c.cx + 0.42 * c.W * Math.cos(r), c.chin + 0.1 * c.HH + 0.16 * c.HH * Math.sin(r), 7 * u, 7 * u, "#f0c040", 1.6 * u); }
      const [hx, hy] = c.hR; c.bone("handR", () => { p.ell(hx - 4 * u, hy + 20 * u, 36 * u, 44 * u, "#9a6a3a", 2.8 * u); p.ell(hx - 4 * u, hy + 24 * u, 17 * u, 17 * u, "#f0c040", 2.2 * u);
      for (const [dx, dy] of [[26, -4], [34, 18], [-30, -8]]) p.ell(hx + dx * u, hy + dy * u, 8 * u, 8 * u, "#f0c040", 1.8 * u); }); hands(c); }, { expr: "grin" }),

  syeneChild: make({ jacket: "#f4efe6", pants: "#c0392b", boots: "#5a3b2a", build: "kid", hat: "cap2", skin: TAN }, 23, undefined,
    (c) => { const { p, u } = c, cap = topCap(c, c.crown + 0.4 * c.HH, 1.04); c.bone("head", () => { capDraw(c, cap, "#2b2a3a"); p.poly(cap, null, c.ow * 0.85); p.ell(300, c.crown - 4 * u, 6 * u, 6 * u, "#d23b3b", 1.8 * u); });
      p.band([[c.cx - 0.7 * c.Ta, c.chin + 0.04 * c.HH], [c.cx + 0.7 * c.Ta, c.chin + 0.04 * c.HH]], "#c0353a", 0.1 * c.HH, 1.6 * u);
      const x = c.cx, y = c.hR[1] - 6 * u; c.bone("hands", () => { box(p, x - 44 * u, y - 10 * u, x + 44 * u, y + 66 * u, "#9a6a3a", 2.8 * u); p.ell(x, y - 10 * u, 44 * u, 12 * u, "#4fb8f0", 2.4 * u);
      for (const dy of [14, 44]) p.stroke([[x - 44 * u, y + dy * u], [x + 44 * u, y + dy * u]], 4 * u, "#6a4624"); }); hands(c); }, { expr: "smile" }),

  astronomer: make({ jacket: "#233a7a", pants: "#4a3a7a", boots: "#2a2330", moustache: "#cfcad8", hat: "hood", skin: SKIN }, 25,
    (c) => c.p.ell(300, c.hc + 0.1 * c.HH, c.H.a * 1.2, c.H.b * 1.22, "#eee9f7", c.ow),
    (c) => { const { p, u } = c; c.bone("head", () => beard(c, "#d8d4e4", 0.6, 0.9));
      p.clip(c.tp, () => { for (const [x, y, r] of [[-0.5, 0.2, 7], [0.4, 0.35, 9], [-0.2, 0.55, 6], [0.5, 0.7, 7], [-0.6, 0.8, 8], [0.05, 0.9, 6]] as const) star(p, c.cx + x * c.Ta, c.chin + y * c.HH, r * u, "#f0c040"); });
      p.poly([[300 - c.H.a * 1.1, c.hc - 5 * u], [300 - c.H.a * 1.0, c.hc + 0.3 * c.HH]], null, 0); p.ell(c.cx, c.chin + 0.12 * c.HH, 0.38 * c.W, 0.09 * c.HH, "#7a4bd0", c.ow * 0.7);
      const x = c.hR[0] + 10 * u; c.bone("handR", () => { p.band([[x, c.hR[1] + 22 * u], [x, c.hR[1] - 300 * u]], "#d9a82e", 5 * u, 1.5 * u, "round");
      p.ell(x, c.hR[1] - 340 * u, 40 * u, 40 * u, "#f0c040", 4 * u); p.ell(x, c.hR[1] - 340 * u, 27 * u, 27 * u, "#233a7a", 2.4 * u); star(p, x, c.hR[1] - 340 * u, 14 * u, "#f0c040"); }); hands(c); }, { expr: "neutral" }),
};
export const NAMES: Record<keyof typeof CAST, string> = { eratosthenes: "Eratosthenes", scribeBoy: "Scribe Boy", librarian: "Librarian", camelDriver: "Camel Driver", wellKeeper: "Well Keeper",
  bazaarWoman: "Bazaar Woman", philosopher: "Philosopher", guard: "Guard", waterWoman: "Water Woman", merchant: "Merchant", syeneChild: "Syene Child", astronomer: "Astronomer" };
