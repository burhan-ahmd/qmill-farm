// Zhang Heng — 12 NEW unique Eastern-Han characters (rig-details/*.md), locked toon style:
// round bean head, thick plum ink, painted two-tone shading, stick limbs, fat volume, full rig.
// NO WHITE BORDER anywhere (explicit project override): ink outline is the outermost edge of
// every silhouette/prop; no halo/dilation pass here or in CharacterSheet.tsx.
// Each export draws front view in 600x1000 design space (soles y=975):
//   CAST.zhangHeng(new Pen(g), { mode: "stand", bend: 18, neckPitch: 20, carry: 0.6 })
// Accessories are bone-attached via make()/bone() (head/torso/handR/handL/hands/legs) — see make below.
// Face clearance (CU expressions): every hairline/cap/hat-band bottom edge sits at <=0.20*HH from the
// crown, above the brow line (~0.285*HH; shock-brow arcs ~0.20*HH), and two-hand props top out below
// the chin at carry=1 — brows/eyes/mouth are never covered by hair, headgear or held props.
// Per-character default fat/expr live in each make() `ex` arg; scene opts override them.
import { Pen, bodyFront, headBlob, blobPts, mix, shade, mul, INK } from "./toon";
import type { FrontOpts, Outfit } from "./toon";
type P2 = [number, number];
/** mirrors toon.ts BUILD exactly (make() anchors must match bodyFront) */
const BU = {
  adult: { a: 118, torso: 1.1, legs: 1.4, tw: 0.8 }, stout: { a: 118, torso: 1.15, legs: 1.32, tw: 0.92 },
  kid: { a: 112, torso: 0.85, legs: 1.0, tw: 0.72 }, tall: { a: 104, torso: 1.18, legs: 1.55, tw: 0.75 },
  youth: { a: 114, torso: 0.98, legs: 1.18, tw: 0.84 }, broad: { a: 125, torso: 1.0, legs: 1.05, tw: 1.18 },
  guardTall: { a: 110, torso: 1.12, legs: 1.62, tw: 0.88 }, farmer: { a: 112, torso: 1.02, legs: 1.28, tw: 0.86 },
  small: { a: 102, torso: 0.8, legs: 0.95, tw: 0.7 },
};
/** accessory bone: which animated body part a drawing group is parented to (see make) */
export type Bone = "head" | "torso" | "handR" | "handL" | "hands" | "legs";
export type Ctx = { p: Pen; cx: number; u: number; W: number; HH: number; hc: number; chin: number; crown: number; torsoBot: number; Ta: number; light: number; ow: number;
  H: ReturnType<typeof headBlob>; hp: P2[]; tp: P2[]; hR: P2; hL: P2; handR: number; bone: (b: Bone, fn: () => void) => void;
  /** solved elbow anchors (wideSleeves bell forearm ke saath, fix09) + outfit skin (hands) */
  eR: P2; eL: P2; skin: string;
  /** two-hand prop anchor: centre only when both hands hold; otherwise follows the holding hand (weighted, smooth) */
  handsPt: P2;
  /** resolved opts (prop states: founderTool/apprenticeProp/teaStream/hoeRest) */
  opts: FrontOpts };
const rotPt2 = (q: P2, a: number, c: P2): P2 => [c[0] + (q[0] - c[0]) * Math.cos(a) - (q[1] - c[1]) * Math.sin(a), c[1] + (q[0] - c[0]) * Math.sin(a) + (q[1] - c[1]) * Math.cos(a)];
const box = (p: Pen, x0: number, y0: number, x1: number, y1: number, f: string, ol: number) => p.poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], f, ol);
const topCap = (c: Ctx, cut: number, s: number) => c.hp.filter(([, y]) => y < cut).map(([x, y]) => [300 + (x - 300) * s, c.hc + (y - c.hc) * s] as P2);
const capDraw = (c: Ctx, pts: P2[], col: string, ol = c.ow * 0.85) => { c.p.shadedFill(pts, col, mul(col, [0.62, 0.62, 0.7]), c.light, c.H.a, 0.35); c.p.poly(pts, null, ol); };
/** skin hands sab se upar (sleeves -> props -> hands): ink rim + skin + thumb.
 *  Pehle INK dot tha — sleeve blob ke centre mein button parha jata tha (fix09). */
const hands = (c: Ctx) => {
  const hs = mul(c.skin, [0.88, 0.78, 0.74]); // v8 agent06: shaded skin, bloom threshold se neeche
  for (const [h, side] of [[c.hL, -1], [c.hR, 1]] as const) {
    c.p.dot(h[0], h[1], c.handR + 1.8 * c.u, INK);
    c.p.dot(h[0], h[1], c.handR * 1.12, hs);
    c.p.dot(h[0] - side * c.handR * 0.8, h[1] - c.handR * 0.3, c.handR * 0.55 + 1.2 * c.u, INK);
    c.p.dot(h[0] - side * c.handR * 0.8, h[1] - c.handR * 0.3, c.handR * 0.55, hs); // thumb
    for (const k of [-0.3, 0.25]) // finger ticks (toon wale cast disc ke neeche dab jate thay)
      c.p.stroke([[h[0] - side * c.handR * 0.15, h[1] + k * c.handR], [h[0] - side * c.handR * 0.95, h[1] + k * c.handR - c.handR * 0.22]], 1.8 * c.u);
  }
};
/** Han cross-collar (jiaoling youren): cream inner V + diagonal lapel + trim, clipped to torso, torso bone. */
const crossCollar = (c: Ctx, inner: string, lapel: string, trim: string) => {
  const { p, u, cx } = c, y0 = c.chin - 0.02 * c.HH, y1 = c.torsoBot - 0.18 * c.HH;
  p.clip(c.tp, () => {
    p.poly([[cx - 0.34 * c.Ta, y0], [cx + 0.34 * c.Ta, y0], [cx, y0 + 0.52 * c.HH]], inner, 2 * u);
    p.band([[cx + 0.62 * c.Ta, y0 + 0.04 * c.HH], [cx - 0.55 * c.Ta, y1]], lapel, 13 * u, 1.6 * u);
    p.band([[cx + 0.62 * c.Ta, y0 + 0.04 * c.HH], [cx - 0.55 * c.Ta, y1]], trim, 3.2 * u, 0);
    p.band([[cx - 0.34 * c.Ta, y0], [cx, y0 + 0.52 * c.HH]], trim, 3.2 * u, 0);
    p.band([[cx + 0.34 * c.Ta, y0], [cx, y0 + 0.52 * c.HH]], trim, 3.2 * u, 0);
  });
};
/** waist sash/belt band + centre buckle/plaque + hanging ends, torso bone. */
const sash = (c: Ctx, col: string, buckle: string, dy = 0.22) => {
  const { p, u, cx } = c, y = c.torsoBot - (dy - 0.06 * (c.opts.bowK ?? 0)) * c.HH;
  p.clip(c.tp, () => p.band([[cx - c.Ta, y], [cx + c.Ta, y]], col, 0.11 * c.HH, 1.8 * u));
  box(p, cx - 11 * u, y - 8 * u, cx + 11 * u, y + 8 * u, buckle, 2 * u);
  p.poly([[cx + 0.55 * c.Ta, y + 4 * u], [cx + 0.72 * c.Ta, y + 4 * u], [cx + 0.68 * c.Ta, y + 0.34 * c.HH], [cx + 0.52 * c.Ta, y + 0.3 * c.HH]], col, 1.8 * u);
  p.poly([[cx + 0.72 * c.Ta, y + 4 * u], [cx + 0.86 * c.Ta, y + 6 * u], [cx + 0.86 * c.Ta, y + 0.26 * c.HH], [cx + 0.7 * c.Ta, y + 0.24 * c.HH]], shade(col, 0.85), 1.8 * u);
};
/** long robe skirt trapezoid over legs (male Han robe), hem band + fold lines, torso bone. */
const robeSkirt = (c: Ctx, col: string, hem: string, len = 0.95) => {
  const { p, u, cx } = c, y0 = c.torsoBot - (0.16 - 0.12 * (c.opts.bowK ?? 0)) * c.HH, y1 = Math.min(940, c.torsoBot + len * c.HH);
  const pts: P2[] = [[cx - 0.82 * c.Ta, y0], [cx + 0.82 * c.Ta, y0], [cx + 1.02 * c.Ta, y1], [cx - 1.02 * c.Ta, y1]];
  p.gradFill(pts, col, mul(col, [0.64, 0.66, 0.74]), c.light); p.poly(pts, null, c.ow * 0.9);
  p.clip(pts, () => {
    p.band([[cx - 1.1 * c.Ta, y1 - 0.09 * c.HH], [cx + 1.1 * c.Ta, y1 - 0.09 * c.HH]], hem, 0.07 * c.HH, 1.4 * u);
    for (const k of [-0.5, -0.18, 0.18, 0.5]) p.stroke([[cx + k * c.Ta, y0 + 0.1 * c.HH], [cx + k * 1.25 * c.Ta, y1 - 0.14 * c.HH]], 1.6 * u, shade(col, 0.72));
  });
};
/** wide Han sleeve bells (v6.1 fix09): pehle har wrist par fixed ellipse blob
 *  tha (official 140x218) jo torso/collar/sash/waist-hinge dhak deta tha.
 *  Ab forearm ke saath bell polygon: elbow anchor se cuff tak, torso frame
 *  mein (anchors solved hain, hand-bone rotation elbow ko detach karti).
 *  Cuff chhota (15/7), haath skin mein cuff ke upar hands() se aata hai. */
const wideSleeves = (c: Ctx, col: string, cuff: string, s = 1) => {
  const { p, u } = c;
  for (const [e, h, side] of [[c.eR, c.hR, 1], [c.eL, c.hL, -1]] as const) {
    const pts: P2[] = [
      [e[0] - side * 4 * u, e[1] - 10 * u],
      [h[0] - side * 26 * s * u, h[1] - 30 * u],
      [h[0] + side * 12 * u, h[1] + 14 * u],
      [h[0] - side * 20 * s * u, h[1] + 24 * u],
      [e[0] + side * 12 * u, e[1] + 16 * u],
    ];
    p.poly(pts, col, c.ow * 0.75);
    for (const k of [0.35, 0.65]) // fold strokes elbow -> cuff
      p.stroke([[e[0] + side * (k * 8 - 2) * u, e[1] + 2 * u],
        [h[0] - side * (26 * s - k * 18) * u, h[1] + 16 * u]], 1.8 * u, shade(col, 0.78));
    p.ell(h[0] - side * 6 * u, h[1] + 3 * u, 10 * s * u, 5.5 * s * u, cuff, 2 * u, 0, 360, side * 14);
  }
};
/** hair cap + centre parting (head bone). */
const hairCap = (c: Ctx, col: string, cut = 0.3) => {
  const cap = topCap(c, c.crown + cut * c.HH, 1.03);
  capDraw(c, cap, col);
  c.p.stroke([[300, c.crown - 2 * c.u], [300 - 10 * c.u, c.crown + cut * c.HH]], 1.6 * c.u, shade(col, 1.6));
};
/** thin jaw beard + pointed chin tuft (head bone); wid/len scale. */
const thinBeard = (c: Ctx, col: string, len = 1, wid = 1) => {
  const { p, u, hc } = c, wk = (wid * c.H.a) / (50 * u);
  const b: P2[] = ([[-38, 26], [-40, 42], [-26, 58], [0, 66], [26, 58], [40, 42], [38, 26], [18, 34], [0, 32], [-18, 34]] as P2[])
    .map(([x, y]) => [300 + x * wk * u, hc + (26 + (y - 26) * len) * u]);
  p.gradFill(b, col, shade(col, 0.8), c.light); p.poly(b, null, c.ow * 0.8);
  for (const dx of [-14, -5, 5, 14]) p.stroke([[300 + dx * wk * u, hc + 40 * u], [300 + dx * 0.6 * wk * u, hc + (40 + 20 * len) * u]], 1.4 * u, mix(col, "#ffffff", 0.25));
};
/** soft cheek flush discs (head bone). */
const cheeks = (c: Ctx, col: string) => { for (const s of [-1, 1]) c.p.ell(300 + s * 0.58 * c.H.a, c.hc + 0.24 * c.HH, 13 * c.u, 8 * c.u, col, 0); };
/** jade pendant on cord from belt side (torso bone). */
const pendant = (c: Ctx, side: number, cord: string, jade: string) => {
  const { p, u } = c, x = c.cx + side * 0.62 * c.Ta, y = c.torsoBot - 0.16 * c.HH;
  p.stroke([[x, y], [x + side * 4 * u, y + 0.3 * c.HH]], 2.4 * u, cord);
  p.ell(x + side * 4 * u, y + 0.36 * c.HH, 8 * u, 10 * u, jade, 2 * u);
  p.ell(x + side * 4 * u, y + 0.36 * c.HH, 3 * u, 4 * u, shade(jade, 0.7), 0);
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
  const fatK = clamp(O.fat ?? 0, 0, 1), carryK = clamp(O.carry ?? 0, 0, 1), reachK = clamp(O.reach ?? 0, -1, 1), reachLK = clamp(O.reachL ?? 0, -1, 1);
  const stanceK = clamp(O.stance ?? 0, 0, 1);
  const holdLK = clamp(O.holdL ?? carryK, 0, 1), holdRK = clamp(O.holdR ?? carryK, 0, 1);
  const yaw = clamp(O.neckYaw ?? 0, -1, 1), pitch = clamp(O.neckPitch ?? 0, -45, 45), bendK = clamp(O.bend ?? 0, -60, 60);
  const swingK = clamp(O.armSwing ?? 1, 0, 2.5);
  // v7 agent07 3a bowK mirror (toon.ts bodyFront lafz-ba-lafz; bowK=0 purana exact)
  const bowK = clamp(O.bowK ?? 0, 0, 1), bendEff = bendK + 32 * bowK;
  const bendSin = Math.sin(rad(bendEff)), viewerK = 1 + (0.07 + 0.06 * bowK) * bendSin;
  const H0 = headBlob(seed, B.a * (1 + 0.1 * fatK) * viewerK, facing);
  const baseB = H0.b / ((1 + 0.1 * fatK) * viewerK);
  const Hbody = { ...H0, b: baseB * (1 + 0.04 * fatK) * viewerK };
  const W = 2 * Hbody.a, HH = 2 * baseB, u = (2 * B.a) / 100;
  const tall = (1 + B.torso + B.legs) * HH, sole = 975;
  const bob = mode === "march" ? 0.025 * tall * Math.cos(2 * two * phase) : mode === "stroll" ? 0.015 * tall * Math.cos(2 * two * phase)
    : mode === "stand" ? stanceK * 0.008 * tall * Math.cos(2 * two * phase) : 0;
  const torsoBot = mode === "sit" ? sole - 0.2 * HH : sole - B.legs * HH + bob;
  const hipY = torsoBot - 0.12 * HH;
  const squash = Math.cos(rad(bendEff)), cx0 = 300 - bendSin * (20 * (1 - bowK) + 4 * bowK) * u;
  const chin = hipY + (torsoBot - B.torso * HH - hipY) * squash;
  const hcBody = chin - Hbody.b * (0.35 + 0.65 * squash), crownBody = hcBody - Hbody.b;
  const sway = mode === "march" ? 1.6 * Math.sin(two * phase) : mode === "stroll" ? 1.0 * Math.sin(two * phase)
    : mode === "stand" ? stanceK * 1.1 * Math.sin(two * phase) : 0;
  const A = (O.tilt ?? 0) + sway + bendK * 0.16 * (1 - bowK); // v7 agent07 3b mirror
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
  const carryArm = (side: number, amt: number): [P2, P2, P2] => [sh(side),
    [tcx + side * (1.08 * T.a + 9 * u), chin + 0.68 * HH],
    [tcx + side * (15 - 7 * amt) * u, chin + (0.9 - 0.2 * amt) * HH]];
  const reachArm = (side: number, val: number): [P2, P2, P2] => val >= 0
    ? [sh(side), [tcx + side * (1.18 * T.a + 16 * u), chin + 0.3 * HH], [tcx + side * (1.4 * T.a + 42 * u), chin + 0.02 * HH]]
    : [sh(side), [tcx + side * (0.92 * T.a + 6 * u), chin + 0.64 * HH], [tcx - side * 0.25 * T.a, chin + 0.78 * HH]];
  const waveArm = (side: number, val: number): [P2, P2, P2] => {
    const S = sh(side);
    return [S, [tcx + side * (1.1 * T.a + 10 * u + 3 * u * val), S[1] - 0.22 * HH],
      [tcx + side * (1.18 * T.a + 16 * u + 12 * u * val), S[1] - 0.6 * HH]];
  };
  const blendArm = (a: [P2, P2, P2], b: [P2, P2, P2], t: number): [P2, P2, P2] => [a[0], lerp2(a[1], b[1], t), lerp2(a[2], b[2], t)];
  const sw = O.swing !== undefined ? clamp(O.swing, -1.6, 1.6)
    : (mode === "march" || mode === "stroll" ? Math.sin(two * phase) : mode === "stand" ? stanceK * 0.35 * Math.sin(two * phase) : 0) * swingK;
  // PER-ARM SOLVE — exact mirror of toon.ts bodyFront (arm priority bug fix):
  // explicit hold{side} > wave{side} (unless full point) > reach{side} > carry-hold > hang.
  const solveArm = (side: -1 | 1): [P2, P2, P2] => {
    const hold = side < 0 ? holdLK : holdRK;
    const holdExplicit = (side < 0 ? O.holdL : O.holdR) !== undefined;
    const rch = side < 0 ? reachLK : reachK;
    const wav = side < 0 ? O.waveL : O.wave;
    const hangArm = hang(side, side < 0 ? -sw : sw);
    if (holdExplicit && hold > 0) return blendArm(hangArm, carryArm(side, hold), hold);
    if (wav !== undefined && Math.abs(rch) < 0.95) return waveArm(side, clamp(wav, -1, 1));
    if (rch !== 0) return blendArm(hangArm, reachArm(side, rch), Math.abs(rch));
    if (side > 0 && o.rifle && (mode === "march" || mode === "stand" || mode === "stroll")) {
      const G = lerp2([cx0 + 47 * u, torsoBot + 0.12 * HH], [cx0 + 64 * u, crownBody - 0.32 * HH], 0.1);
      return [sh(1), [tcx + 1.12 * T.a + 5 * u, sh(1)[1] + 0.45 * HH], G];
    }
    if (side > 0 && O.prop === "icecream") {
      const S = sh(1);
      return [S, [tcx + 1.05 * T.a + 4 * u, S[1] + 0.45 * HH], [tcx + 0.5 * T.a, S[1] + 0.4 * HH]];
    }
    if (side > 0 && Array.isArray(O.prop)) {
      const S = sh(1), k = clamp(O.prop[1], 0, 1);
      return [S, lerp2([tcx + 1.1 * T.a + 10 * u, S[1] - 0.15 * HH], [tcx + 1.2 * T.a + 10 * u, S[1] + 0.3 * HH], k),
        lerp2([tcx + 1.15 * T.a + 14 * u, S[1] - 0.55 * HH], [tcx + 1.45 * T.a + 22 * u, S[1] + 0.35 * HH], k)];
    }
    if (hold > 0) return blendArm(hangArm, carryArm(side, hold), hold);
    if (side < 0 && O.prop === "shako") return hang(-1, 0);
    return hangArm;
  };
  let armL: [P2, P2, P2], armR: [P2, P2, P2];
  if (mode === "sit") {
    armL = [sh(-1), [tcx - (1.1 * T.a + 6 * u), sh(-1)[1] + 0.4 * HH], [tcx - (1.2 * T.a + 10 * u), torsoBot + 0.04 * HH]];
    armR = [sh(1), [tcx + (1.1 * T.a + 6 * u), sh(1)[1] + 0.4 * HH], [tcx + (1.2 * T.a + 10 * u), torsoBot + 0.04 * HH]];
  } else if (mode === "fall") {
    armL = [sh(-1), [tcx - (1.15 * T.a + 12 * u), sh(-1)[1] - 0.25 * HH], [tcx - (1.3 * T.a + 24 * u), sh(-1)[1] - 0.68 * HH]];
    armR = [sh(1), [tcx + (1.15 * T.a + 12 * u), sh(1)[1] - 0.25 * HH], [tcx + (1.3 * T.a + 24 * u), sh(1)[1] - 0.68 * HH]];
  } else {
    armL = solveArm(-1);
    armR = solveArm(1);
  }
  // head local frame: callbacks draw around x=300, so the head bone also carries the (headCx-300) centre shift
  const pitchSin = Math.sin(rad(pitch));
  const neckBase: P2 = [cx0, chin + 0.08 * HH];
  const Ah = A + (O.headTilt ?? 0) + pitch * (0.04 + 0.02 * bowK); // v7 agent07 3b mirror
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
    const holdSide = side < 0 ? holdLK : holdRK;
    const propTilt = clamp((side < 0 ? O.propTiltL : O.propTiltR) ?? 0, -75, 75) * Math.PI / 180;
    // forearm follow, damped while that hand holds level (tray/tablet), + explicit wrist roll
    return clamp(0.6 * Math.atan2(v0[0] * v1[1] - v0[1] * v1[0], v0[0] * v1[0] + v0[1] * v1[1]), -0.55, 0.55) * (1 - holdSide) + propTilt;
  };
  const handRot = (pivot: P2, delta: number): number[] => {
    const up = A ? rotPt(pivot, rad(A), [cx0, hipY]) : pivot;
    return [rad(A) + delta, pivot[0], pivot[1], up[0] - pivot[0], up[1] - pivot[1]];
  };
  const dR = foreDelta(1, armR), dL = foreDelta(-1, armL);
  // two-hand prop anchor: centre only when both hold (>0.4 both => near-centre);
  // one hand holding => prop travels with that hand (bolt on holdL, jar on holdL, tube on holdR)
  const wL = holdLK * holdLK, wR = holdRK * holdRK, wSum = wL + wR;
  const handsPt: P2 = wSum > 0.001
    ? [(armL[2][0] * wL + armR[2][0] * wR) / wSum, (armL[2][1] * wL + armR[2][1] * wR) / wSum]
    : [(armR[2][0] + armL[2][0]) / 2, (armR[2][1] + armL[2][1]) / 2];
  const handsDelta = wSum > 0.001 ? (dL * wL + dR * wR) / wSum : (dR + dL) / 2;
  const rots: Record<Bone, number[] | null> = { head: headRot, torso: torsoRot,
    handR: handRot(armR[2], dR), handL: handRot(armL[2], dL),
    hands: handRot(handsPt, handsDelta),
    legs: null }; // legs are drawn unrotated in bodyFront: leg-attached items (trouser cuffs) stay planted
  const bone = (b: Bone, fn: () => void) => { const prev = p.rot; p.rot = rots[b]; fn(); p.rot = prev; };
  const c: Ctx = { p, cx: tcx, u, W, HH, hc, chin, crown, torsoBot, Ta: T.a, light, ow: 5 * u, H,
    hp: blobPts(300, hc, H), tp: blobPts(tcx, tcy, T), hR: armR[2], hL: armL[2], handR: 5.5 * u * (1 + 0.25 * fatK), bone, handsPt, opts: O,
    eR: armR[1], eL: armL[1], skin: o.skin ?? "#f2c79b" };
  // v7 fix2 B: mounted (rideK) card ka ground shadow ghore ke neeche
  // latakta tha — saddle par shadow nahi.
  p.rot = null; if ((O.rideK ?? 0) <= 0.5) p.ell(300, 972, 112, 13, "rgba(36,23,38,0.2)", 0);
  p.rot = headRot; pre?.(c); p.rot = null;
  bodyFront(p, o, { ...O, seed, light });
  p.rot = torsoRot;
  if (!o.dress) p.clip(c.tp, () => { const fc = shade(o.jacket, 0.78);
    p.stroke([[tcx - 0.4 * c.Ta, chin + 0.45 * HH], [tcx - 0.3 * c.Ta, chin + 0.7 * HH], [tcx - 0.36 * c.Ta, torsoBot - 0.04 * HH]], 1.6 * u, fc);
    p.stroke([[tcx + 0.3 * c.Ta, chin + 0.5 * HH], [tcx + 0.38 * c.Ta, chin + 0.72 * HH], [tcx + 0.3 * c.Ta, torsoBot - 0.05 * HH]], 1.6 * u, fc); });
  post?.(c); p.rot = null;
};
export const CAST = {
  // ZHANG HENG — tall lean hero: indigo cross-collar robe, gold trim, futou cap + topknot + rear
  // wings, thin beard, armillary badge, crimson sash, jade pendant, bronze dragon jar in hands.
  zhangHeng: make({ jacket: "#2b3a7d", pants: "#3c3a4a", boots: "#23202b", build: "tall", skin: "#f2c79b", moustache: "#211d28" }, 31,
    (c) => { const { p, u } = c; for (const s of [-1, 1]) // rear cap wings behind skull
      p.poly([[300 + s * 0.4 * c.H.a, c.crown + 0.1 * c.HH], [300 + s * 0.95 * c.H.a, c.crown + 0.3 * c.HH], [300 + s * 0.9 * c.H.a, c.crown + 0.42 * c.HH], [300 + s * 0.42 * c.H.a, c.crown + 0.26 * c.HH]], "#1c1a22", c.ow * 0.8); },
    (c) => { const { p, u } = c;
      robeSkirt(c, "#2b3a7d", "#d9a441", 1.15); crossCollar(c, "#e9e2cf", "#2b3a7d", "#d9a441");
      sash(c, "#7a2436", "#d9a441"); pendant(c, -1, "#7a2436", "#5f9e7e");
      // armillary badge, left chest (torso bone)
      const bx = c.cx - 0.42 * c.Ta, by = c.chin + 0.52 * c.HH;
      p.ell(bx, by, 13 * u, 13 * u, "#d9a441", 2.2 * u); p.ell(bx, by, 9 * u, 5 * u, null, 1.8 * u, 0, 360, -30);
      p.ell(bx, by, 5 * u, 9 * u, null, 1.8 * u, 0, 360, 25); p.dot(bx, by, 3 * u, "#7a2436");
      wideSleeves(c, "#2b3a7d", "#a98a54");
      c.bone("head", () => { thinBeard(c, "#211d28", 1.05, 0.95); cheeks(c, "rgba(232,163,126,0.35)");
        for (const s of [-1, 1]) p.ell(300 + s * 0.98 * c.H.a, c.hc + 0.08 * c.HH, 6 * u, 9 * u, "#f2c79b", 2 * u); // ears (listen beat)
        hairCap(c, "#1c1a22", 0.2);
        p.band([[300 - 0.72 * c.H.a, c.crown + 0.19 * c.HH], [300 + 0.72 * c.H.a, c.crown + 0.19 * c.HH]], "#d9a441", 3 * u, 0);
        p.ell(300, c.crown + 0.19 * c.HH, 5 * u, 5 * u, "#d9a441", 1.8 * u); p.dot(300, c.crown + 0.19 * c.HH, 2 * u, "#7a2436");
        p.ell(300, c.crown - 8 * u, 11 * u, 9 * u, "#17141c", c.ow * 0.8); // topknot
        p.arc(300, c.crown - 2 * u, 11 * u, 5 * u, 20, 160, 2.4 * u, "#d9a441"); });
      // bronze earthquake jar cradled between hands (hands bone): dragons + balls + toads round rim
      const jx = c.handsPt[0], jy = c.handsPt[1];
      if ((c.opts.carry ?? 0) > 0.62) c.bone("hands", () => {
        p.ell(jx, jy - 6 * u, 34 * u, 38 * u, "#8a6a35", 2.8 * u);
        p.ell(jx - 12 * u, jy - 22 * u, 10 * u, 14 * u, "rgba(201,164,92,0.5)", 0);
        for (const dx of [-24, -8, 8, 24]) { p.ell(jx + dx * u, jy - 44 * u, 6 * u, 5 * u, "#a07c3f", 1.8 * u); p.dot(jx + dx * u, jy - 52 * u, 3.4 * u, "#c9a45c"); }
        p.ell(jx, jy - 42 * u, 30 * u, 7 * u, "#63491f", 2 * u);
        for (const dx of [-26, 0, 26]) { p.ell(jx + dx * u, jy + 30 * u, 9 * u, 7 * u, "#a07c3f", 1.8 * u); p.dot(jx + dx * u - 3 * u, jy + 25 * u, 1.8 * u, "#241726"); p.dot(jx + dx * u + 3 * u, jy + 25 * u, 1.8 * u, "#241726"); }
        for (const dx of [-16, 14]) p.ell(jx + dx * u, jy + 2 * u, 5 * u, 4 * u, "rgba(79,122,106,0.6)", 0); // patina
      });
      hands(c); }, { expr: "earnest", fat: 0.3 }),

  // EMPEROR (young) — crimson/gold robe, mian crown board + bead curtain, dragon roundel, jade
  // belt plaques + pendant, jade tablet in both hands. Solemn-curious, never smiles.
  emperor: make({ jacket: "#a6192e", pants: "#4a1420", boots: "#1d1b22", build: "youth", dress: "#a6192e", skin: "#f5c9a0" }, 23,
    (c) => { const { p, u } = c; for (let k = -4; k <= 4; k++) if (Math.abs(k) > 2) // rear bead strands at silhouette edges
      for (let j = 0; j < 6; j++) p.dot(300 + k * 24 * u, c.crown + (6 + j * 7) * u, 3.6 * u, ["#35a07c", "#c0353a", "#f6f1df"][Math.abs(k + j) % 3]); },
    (c) => { const { p, u } = c;
      crossCollar(c, "#f6ecd7", "#a6192e", "#e8b83a");
      // dragon roundel on chest (torso bone, clipped to torso)
      const rx = c.cx, ry = c.chin + 0.62 * c.HH;
      p.clip(c.tp, () => { p.ell(rx, ry, 26 * u, 26 * u, "#7e1424", 2.2 * u);
        p.arc(rx, ry, 17 * u, 17 * u, -40, 300, 7 * u, "#e8b83a"); p.arc(rx, ry, 10 * u, 10 * u, 140, 460, 5 * u, "#f2d38a");
        p.ell(rx + 16 * u, ry - 15 * u, 8 * u, 6 * u, "#e8b83a", 1.8 * u); p.dot(rx + 18 * u, ry - 17 * u, 2 * u, "#35a07c");
        for (const a of [30, 130, 230]) p.dot(rx + 21 * u * Math.cos(a * Math.PI / 180), ry + 21 * u * Math.sin(a * Math.PI / 180), 3 * u, "#f2d38a"); });
      // jade belt: dark band + alternating plaques + pendant
      const byy = c.torsoBot - 0.2 * c.HH;
      p.band([[c.cx - 0.95 * c.Ta, byy], [c.cx + 0.95 * c.Ta, byy]], "#3a1420", 0.12 * c.HH, 1.8 * u);
      for (let k = -3; k <= 3; k++) box(p, c.cx + k * 15 * u - 6 * u, byy - 6 * u, c.cx + k * 15 * u + 6 * u, byy + 6 * u, k % 2 ? "#9fd8c0" : "#35a07c", 1.6 * u);
      pendant(c, 1, "#c0353a", "#9fd8c0");
      // hem wave band
      p.band([[c.cx - 0.55 * c.W, 872], [c.cx + 0.55 * c.W, 872]], "#e8b83a", 6 * u, 1.4 * u);
      wideSleeves(c, "#a6192e", "#a8742a", 1.15);
      c.bone("head", () => { cheeks(c, "rgba(232,154,122,0.45)"); hairCap(c, "#241a20", 0.2);
        // mian crown board + gold rim + finial + ear covers
        const bw = 1.12 * c.H.a, ty = c.crown - 26 * u;
        p.poly([[300 - bw, ty + 10 * u], [300 + bw, ty + 10 * u], [300 + bw * 0.94, ty - 12 * u], [300 - bw * 0.94, ty - 12 * u]], "#1d1b22", c.ow * 0.85);
        p.stroke([[300 - bw, ty + 10 * u], [300 + bw, ty + 10 * u]], 3.4 * u, "#e8b83a");
        p.ell(300, ty - 16 * u, 6 * u, 6 * u, "#e8b83a", 1.8 * u);
        for (const s of [-1, 1]) { p.ell(300 + s * 1.0 * c.H.a, c.hc + 0.05 * c.HH, 9 * u, 20 * u, "#1d1b22", 2 * u); p.dot(300 + s * 1.0 * c.H.a, c.hc + 0.3 * c.HH, 3.4 * u, "#35a07c"); }
        // bead curtain: 9 strands, ends above eye line
        for (let k = -4; k <= 4; k++) for (let j = 0; j < 6; j++)
          p.dot(300 + k * 0.2 * c.H.a, ty + (16 + j * 6.5) * u, 3.4 * u, (k + j) % 4 === 0 ? "#2f5fb0" : ["#35a07c", "#c0353a", "#f6f1df"][Math.abs(k + j) % 3]);
      });
      // jade tablet (hu) in both hands
      const tx = c.handsPt[0], tyy = c.handsPt[1] + 8 * u; // top stays below chin at carry=1
      c.bone("hands", () => {
        p.poly([[tx - 15 * u, tyy + 34 * u], [tx + 15 * u, tyy + 34 * u], [tx + 12 * u, tyy - 52 * u], [tx, tyy - 64 * u], [tx - 12 * u, tyy - 52 * u]], "#9fd8c0", 2.6 * u);
        p.stroke([[tx + 12 * u, tyy - 52 * u], [tx + 15 * u, tyy + 34 * u]], 3.4 * u, "#35a07c");
        p.stroke([[tx - 10 * u, tyy - 44 * u], [tx + 10 * u, tyy - 44 * u]], 2.6 * u, "#e8b83a");
        for (const dx of [-6, 0, 6]) p.stroke([[tx + dx * u, tyy - 34 * u], [tx + dx * u, tyy + 22 * u]], 1.6 * u, "rgba(53,160,124,0.55)");
      });
      hands(c); }, { expr: "solemn", fat: 0.45 }),

  // COURT OFFICIAL — stout skeptic: plum robe, tall winged hat, bushy moustache, folding fan in
  // left hand, jade plaque + pendant. Signature: laugh + point (reach pose).
  courtOfficial: make({ jacket: "#6b2d5b", pants: "#3a3348", boots: "#1c1822", build: "stout", skin: "#e8b08a", moustache: "#2b211c" }, 47,
    (c) => { const { p, u } = c; for (const s of [-1, 1]) // stiff hat wings behind ears
      p.poly([[300 + s * 0.75 * c.H.a, c.crown + 0.18 * c.HH], [300 + s * 1.55 * c.H.a, c.crown + 0.05 * c.HH], [300 + s * 1.6 * c.H.a, c.crown + 0.34 * c.HH], [300 + s * 0.8 * c.H.a, c.crown + 0.44 * c.HH]], "#17131c", c.ow * 0.8); },
    (c) => { const { p, u } = c;
      robeSkirt(c, "#6b2d5b", "#d9a441", 1.0); crossCollar(c, "#f2e3c6", "#6b2d5b", "#d9a441");
      sash(c, "#2e1f1a", "#3f8f6f"); pendant(c, 1, "#a63a4a", "#3f8f6f");
      wideSleeves(c, "#6b2d5b", "#b08d57", 1.1);
      c.bone("head", () => { cheeks(c, "rgba(217,119,87,0.4)"); p.ell(300, c.hc + 0.12 * c.HH, 9 * u, 8 * u, "#d97757", 1.6 * u); // drinker's nose, clear of laugh mouth
        for (const s of [-1, 1]) p.stroke([[300 + s * 8 * u, c.hc - 0.22 * c.HH - (s < 0 ? 5 * u : 0)], [300 + s * 30 * u, c.hc - 0.26 * c.HH - (s < 0 ? 5 * u : 0)]], 7 * u, "#2b211c"); // bushy brows, one raised
        const cap = topCap(c, c.crown + 0.2 * c.HH, 1.05); capDraw(c, cap, "#17131c"); // above bushy brows
        p.poly([[300 - 34 * u, c.crown + 0.1 * c.HH], [300 + 34 * u, c.crown + 0.1 * c.HH], [300 + 26 * u, c.crown - 34 * u], [300 - 26 * u, c.crown - 34 * u]], "#17131c", c.ow * 0.85); // tall ridged cap
        p.stroke([[300, c.crown - 34 * u], [300, c.crown + 0.1 * c.HH]], 3 * u, "#2c2436");
        p.ell(300, c.crown - 38 * u, 5 * u, 5 * u, "#d9a441", 1.6 * u);
        box(p, 300 - 8 * u, c.crown + 0.04 * c.HH, 300 + 8 * u, c.crown + 0.04 * c.HH + 12 * u, "#3f8f6f", 1.8 * u); });
      // folding fan, left hand (handL bone): paper sector, ribs, calligraphy, red seal, tassel
      const [fx, fy] = c.hL;
      c.bone("handL", () => {
        const pts: P2[] = [[fx, fy]];
        for (let a = -160; a <= -20; a += 10) pts.push([fx + 46 * u * Math.cos(a * Math.PI / 180), fy + 46 * u * Math.sin(a * Math.PI / 180)]);
        p.poly(pts, "#f6e8c8", 2.4 * u);
        for (let a = -150; a <= -30; a += 20) p.stroke([[fx, fy], [fx + 44 * u * Math.cos(a * Math.PI / 180), fy + 44 * u * Math.sin(a * Math.PI / 180)]], 1.8 * u, "#8a5a34");
        for (const [dx, dy] of [[-22, -30], [-6, -36], [12, -32]] as const) p.stroke([[fx + dx * u, fy + dy * u], [fx + (dx + 6) * u, fy + (dy + 8) * u]], 2.6 * u, "#241726");
        box(p, fx + 18 * u, fy - 24 * u, fx + 27 * u, fy - 15 * u, "#b23a3a", 0);
        p.dot(fx, fy, 3.6 * u, "#d9a441");
        p.stroke([[fx, fy], [fx - 4 * u, fy + 26 * u]], 2.4 * u, "#a63a4a"); p.ell(fx - 4 * u, fy + 32 * u, 4 * u, 8 * u, "#a63a4a", 1.4 * u);
      });
      hands(c); }, { expr: "laugh", fat: 0.85 }),

  // BRONZE FOUNDER — broadest man: leather apron, rust head cloth + knot tails, soot cheek, bare
  // forearms (rolled cuffs), hammer right fist, long tongs left fist.
  bronzeFounder: make({ jacket: "#46586b", pants: "#4a4238", boots: "#c9a35f", build: "broad", skin: "#b97a4e", moustache: "#2e211a" }, 53,
    undefined,
    (c) => { const { p, u } = c;
      crossCollar(c, "#c8b28a", "#46586b", "#c8b28a");
      // leather apron: bib + skirt, pocket, scorch, bronze splashes, stitching (torso bone)
      const ax = c.cx, ay0 = c.chin + 0.34 * c.HH, ay1 = Math.min(880, c.torsoBot + 0.85 * c.HH);
      const apron: P2[] = [[ax - 0.52 * c.Ta, ay0], [ax + 0.52 * c.Ta, ay0], [ax + 0.78 * c.Ta, ay1], [ax - 0.78 * c.Ta, ay1]];
      p.gradFill(apron, "#6e4525", "#54331b", c.light); p.poly(apron, null, c.ow * 0.9);
      p.stroke([[ax - 0.4 * c.Ta, ay0], [ax - 0.3 * c.Ta, c.chin + 0.06 * c.HH]], 5 * u, "#54331b");
      p.stroke([[ax + 0.4 * c.Ta, ay0], [ax + 0.3 * c.Ta, c.chin + 0.06 * c.HH]], 5 * u, "#54331b");
      box(p, ax - 20 * u, ay0 + 0.42 * c.HH, ax + 20 * u, ay0 + 0.42 * c.HH + 30 * u, "#5d3a1f", 2 * u);
      for (const dx of [-9, 7]) p.stroke([[ax + dx * u, ay0 + 0.42 * c.HH + 4 * u], [ax + dx * u, ay0 + 0.42 * c.HH - 10 * u]], 3.4 * u, "#4b4f57");
      for (const [dx, dy] of [[-30, 0.68], [24, 0.78], [-8, 0.9]] as const) p.ell(ax + dx * u, ay0 + dy * c.HH, 8 * u, 6 * u, "rgba(61,39,22,0.75)", 0);
      for (const [dx, dy] of [[-38, 0.95], [16, 1.0], [40, 0.88]] as const) p.dot(ax + dx * u, ay0 + dy * c.HH, 2.6 * u, "#c9862f");
      sash(c, "#a8845a", "#6e4525", 0.3);
      // rolled sleeve cuffs at elbows-ish (hand bones, above fists): bare forearm read
      for (const [bone, h, side] of [["handR", c.hR, 1], ["handL", c.hL, -1]] as const)
        c.bone(bone, () => p.ell(h[0] - side * 6 * u, h[1] - 52 * u, 17 * u, 13 * u, "#5b7189", 2.2 * u, 0, 360, side * 20));
      c.bone("head", () => { thinBeard(c, "#3a2a20", 0.55, 1.05);
        p.ell(300 + 0.5 * c.H.a, c.hc + 0.2 * c.HH, 15 * u, 11 * u, "rgba(46,38,34,0.5)", 0); // soot cheek
        p.ell(300 + 0.62 * c.H.a, c.hc + 0.3 * c.HH, 10 * u, 8 * u, "rgba(46,38,34,0.35)", 0);
        const cap = topCap(c, c.crown + 0.2 * c.HH, 1.06); capDraw(c, cap, "#9c3b2e"); // rust head cloth, above brows
        p.band([[300 - 0.8 * c.H.a, c.crown + 0.19 * c.HH], [300 + 0.8 * c.H.a, c.crown + 0.19 * c.HH]], "#7c2c21", 5 * u, 0);
        p.ell(300 - 0.82 * c.H.a, c.crown + 0.19 * c.HH, 9 * u, 9 * u, "#8a3327", 2 * u); // knot, screen-left
        for (const dx of [-6, 5]) p.poly([[300 - 0.82 * c.H.a + dx * u, c.crown + 0.25 * c.HH], [300 - 0.82 * c.H.a + (dx + 9) * u, c.crown + 0.25 * c.HH], [300 - 0.82 * c.H.a + (dx + 4) * u, c.hc + 0.42 * c.HH]], "#8a3327", 1.8 * u); });
      if (c.opts.founderTool === "crucible") {
        // two-hand crucible pour (hands bone; propTiltL/R roll the POT).
        // v5 agent09: stream pot ke saath NAHI ghoomti — gravity world-
        // vertical hai. Bone rotation ka exact total angle (rendered
        // propTilt ~49.6deg plateau + torso lean) counter-rotate karke
        // stream lip ki final jagah se seedha neeche girti hai; pehle
        // stream 67deg sideways apron par behti thi.
        const [gx, gy] = c.handsPt;
        const tiltK = Math.min(1, Math.abs(c.opts.propTiltR ?? 0) / 45);
        c.bone("hands", () => {
          p.poly([[gx - 34 * u, gy - 34 * u], [gx + 34 * u, gy - 34 * u], [gx + 24 * u, gy + 30 * u], [gx - 24 * u, gy + 30 * u]], "#3c3430", 2.8 * u);
          p.ell(gx, gy - 34 * u, 34 * u, 9 * u, "#241c18", 2.2 * u);
          p.ell(gx, gy - 35 * u, 27 * u, 6 * u, "#ff8a2a", 0); // molten surface
          p.ell(gx - 8 * u, gy - 36 * u, 12 * u, 3.4 * u, "#ffd23a", 0);
          p.arc(gx, gy - 34 * u, 31 * u, 7.5 * u, 185, 355, 2.4 * u, "#8a6a4a"); // rim highlight: pot ka munh parha jaye (fix02)
          for (const sd of [-1, 1]) p.band([[gx + sd * 30 * u, gy - 6 * u], [gx + sd * 52 * u, gy + 10 * u]], "#5a4a3a", 6 * u, 1.6 * u, "round"); // handles to fists (hold 0.82/0.82 grip)
          if (tiltK > 0.25) { // molten stream: lip final pos se world-vertical
            const sx2 = gx + 36 * u, sy2 = gy - 30 * u, len = (55 + 115 * tiltK) * u; // fix02: ~0.33m bench mould tak
            const boneRot = p.rot; // [angle, cx, cy, dx, dy] hands bone ka total
            const lip = boneRot ? rotPt2([sx2, sy2], boneRot[0], [boneRot[1], boneRot[2]]) : [sx2, sy2] as P2;
            if (boneRot && boneRot.length > 4) { lip[0] += boneRot[3]; lip[1] += boneRot[4]; }
            p.rot = null; // counter-rotation: stream gravity mein hai, bone mein nahi
            // v6.1 fix02: stream 13u/6u (orange slab par ghayb thi), sparks 5.5u, end splash
            p.stroke([[lip[0], lip[1]], [lip[0] + 8 * u, lip[1] + len]], 13 * u, "#ff8a2a");
            p.stroke([[lip[0], lip[1]], [lip[0] + 8 * u, lip[1] + len]], 6 * u, "#ffd23a");
            for (const [dx, dy] of [[15, 0.55], [5, 0.8], [18, 0.95]] as const) p.dot(lip[0] + dx * u, lip[1] + len * dy, 5.5 * u, "#ffb02a"); // sparks
            p.ell(lip[0] + 8 * u, lip[1] + len, 16 * u, 5 * u, "#ffb02a", 0); // splash pool par
            p.ell(lip[0] + 8 * u, lip[1] + len, 8 * u, 2.6 * u, "#ffd23a", 0);
            p.rot = boneRot;
          }
        });
        hands(c); return;
      }
      // hammer, right fist (handR bone) — v6 agent02: handle lamba
      // (62u->88u) + head 46u->58u wide, still mein silhouette parha jaye
      const [hx, hy] = c.hR;
      c.bone("handR", () => {
        p.band([[hx, hy + 18 * u], [hx + 18 * u, hy - 88 * u]], "#8a5a34", 7 * u, 1.6 * u, "round");
        p.poly([[hx - 12 * u, hy - 104 * u], [hx + 46 * u, hy - 96 * u], [hx + 44 * u, hy - 72 * u], [hx - 10 * u, hy - 78 * u]], "#4b4f57", 2.6 * u);
        p.stroke([[hx + 41 * u, hy - 95 * u], [hx + 41 * u, hy - 74 * u]], 5 * u, "#8b9099");
        p.stroke([[hx - 6 * u, hy - 99 * u], [hx + 38 * u, hy - 92 * u]], 3 * u, "#6a707c");
        // v7 agent10: sparks sirf strike plateau par (rendered propTiltR>=64;
        // light plateau 66.1, transition/recover mein nahi) — contact ka saboot.
        if ((c.opts.propTiltR ?? 0) >= 64)
          for (const [dx, dy] of [[20, -6], [16, 8], [6, 18], [-8, 14], [22, 4]] as const)
            p.stroke([[hx + 40 * u, hy - 88 * u], [hx + (40 + dx) * u, hy + (-88 + dy) * u]], 3 * u, "#ffd23a");
      });
      // tongs, left fist (handL bone): fix02 chhoti (88u->62u) taake hammer
      // se alag parhe — workpiece pakdi hui, do barabar lakeerein nahi.
      const [tx2, ty2] = c.hL;
      c.bone("handL", () => {
        for (const s of [-1, 1]) p.band([[tx2 + s * 4 * u, ty2 + 18 * u], [tx2 - 24 * u + s * 6 * u, ty2 - 62 * u]], "#3c4048", 4.6 * u, 1.4 * u, "round");
        p.dot(tx2 - 14 * u, ty2 - 30 * u, 4 * u, "#6a707c");
        p.stroke([[tx2 - 30 * u, ty2 - 62 * u], [tx2 - 21 * u, ty2 - 74 * u]], 4.4 * u, "#7a4a3a");
        p.stroke([[tx2 - 18 * u, ty2 - 62 * u], [tx2 - 21 * u, ty2 - 74 * u]], 4.4 * u, "#7a4a3a");
      });
      hands(c); }, { expr: "focused", fat: 0.55 }),

  // APPRENTICE BOY — smallest: twin buns + red cord, patched mustard tunic, rope belt, soot cheek,
  // charcoal basket carried in both hands.
  apprenticeBoy: make({ jacket: "#d9a441", pants: "#5a6a72", boots: "#c9a45c", build: "kid", skin: "#f2c894" }, 11,
    undefined,
    (c) => { const { p, u } = c;
      crossCollar(c, "#f3e6c4", "#d9a441", "#8a5a1e");
      // patches with stitch dashes (torso bone)
      for (const [x, y, col] of [[c.cx + 0.32 * c.Ta, c.chin + 0.44 * c.HH, "#7a8a5a"], [c.cx - 0.42 * c.Ta, c.torsoBot - 0.34 * c.HH, "#a8543a"]] as const) {
        box(p, x - 15 * u, y - 13 * u, x + 15 * u, y + 13 * u, col, 2 * u);
        for (let k = -2; k <= 2; k++) { p.stroke([[x + k * 6 * u - 2 * u, y - 9 * u], [x + k * 6 * u + 2 * u, y - 9 * u]], 1.6 * u, "#f3e6c4"); p.stroke([[x + k * 6 * u - 2 * u, y + 9 * u], [x + k * 6 * u + 2 * u, y + 9 * u]], 1.6 * u, "#f3e6c4"); }
      }
      sash(c, "#8a6a42", "#6a4e2e", 0.24);
      for (const [bone, h, side] of [["handR", c.hR, 1], ["handL", c.hL, -1]] as const)
        c.bone(bone, () => p.ell(h[0] - side * 5 * u, h[1] - 46 * u, 14 * u, 11 * u, "#b57f2a", 2 * u, 0, 360, side * 20)); // rolled cuffs
      c.bone("head", () => { cheeks(c, "rgba(224,110,70,0.4)");
        p.ell(300 - 0.52 * c.H.a, c.hc + 0.22 * c.HH, 12 * u, 9 * u, "rgba(43,32,28,0.5)", 0); // soot, left cheek
        hairCap(c, "#1f1a24", 0.2);
        for (const s of [-1, 1]) { // twin buns + red cord + tails
          p.ell(300 + s * 0.78 * c.H.a, c.crown + 0.08 * c.HH, 17 * u, 17 * u, "#1f1a24", c.ow * 0.8);
          p.arc(300 + s * 0.78 * c.H.a, c.crown + 0.08 * c.HH, 17 * u, 17 * u, 200, 340, 3.4 * u, "rgba(110,92,140,0.7)");
          p.arc(300 + s * 0.72 * c.H.a, c.crown + 0.2 * c.HH, 13 * u, 9 * u, 0, 180, 3.6 * u, "#c0353a");
          p.stroke([[300 + s * 0.86 * c.H.a, c.crown + 0.24 * c.HH], [300 + s * 0.98 * c.H.a, c.crown + 0.44 * c.HH]], 3 * u, "#a02a30");
        } });
      // v6 agent04 bellows handle contact: apprenticeProp "none" par
      // haath khaali thay, pump hawa mein parhta tha. Ab lakri ka
      // handle bar dono mutthiyon (hL/hR exact anchors, torso frame)
      // se guzarta hai + neeche bellows top-board ka kinara/straps —
      // env board jahan bhi ho, haath-handle contact still mein hai.
      // Wipe beat (reach -0.88, haath maathe par) par bar ek haath se
      // latka rehta hai, maathe tak nahi khinchta.
      if (c.opts.apprenticeProp === "none" && Math.abs(c.opts.reach ?? 0) < 0.5) {
        const [lx, ly] = c.hL, [rx2, ry2] = c.hR, mx = c.handsPt[0], my = c.handsPt[1];
        for (const s of [-1, 1]) // straps bar se board tak
          p.band([[mx + s * 14 * u, my + 4 * u], [mx + s * 52 * u, my + 58 * u]], "#5e4526", 4.6 * u, 1.4 * u, "round");
        p.ell(mx, my + 66 * u, 62 * u, 13 * u, "#8a6238", 2.6 * u); // top board kinara
        p.ell(mx, my + 62 * u, 62 * u, 8 * u, "#a87c48", 0);
        p.band([[lx - 16 * u, ly + 3 * u], [rx2 + 16 * u, ry2 + 3 * u]], "#7a5230", 8 * u, 1.8 * u, "round"); // handle bar
        p.stroke([[lx - 14 * u, ly], [rx2 + 14 * u, ry2]], 2.4 * u, "#a87c48");
        for (const [gx2, gy2] of [c.hL, c.hR]) p.ell(gx2, gy2 + 2 * u, 9 * u, 7 * u, "#5e4526", 1.8 * u); // grip wraps mutthi par
      } else if (c.opts.apprenticeProp === "none" && (c.opts.reach ?? 0) <= -0.5) {
        const [lx, ly] = c.hL; // wipe: bar sirf baayein mutthi mein
        p.band([[lx - 18 * u, ly + 3 * u], [lx + 34 * u, ly + 14 * u]], "#7a5230", 8 * u, 1.8 * u, "round");
        p.ell(lx, ly + 2 * u, 9 * u, 7 * u, "#5e4526", 1.8 * u);
      }
      // charcoal basket between hands (hands bone): weave, rim, handle, lumps.
      // apprenticeProp "none" = basket set on the ground, hands free for bellows.
      const bx2 = c.handsPt[0], by2 = c.handsPt[1];
      if (c.opts.apprenticeProp !== "none") c.bone("hands", () => {
        p.arc(bx2, by2 - 6 * u, 34 * u, 30 * u, 180, 360, 4.4 * u, "#7a5230");
        p.poly([[bx2 - 38 * u, by2 - 8 * u], [bx2 + 38 * u, by2 - 8 * u], [bx2 + 30 * u, by2 + 40 * u], [bx2 - 30 * u, by2 + 40 * u]], "#9a6a3a", 2.6 * u);
        for (let k = 0; k < 3; k++) p.stroke([[bx2 - 36 * u + k * 3 * u, by2 + (6 + k * 13) * u], [bx2 + 36 * u - k * 3 * u, by2 + (6 + k * 13) * u]], 2.2 * u, "#7a5230");
        for (let k = -2; k <= 2; k++) p.stroke([[bx2 + k * 14 * u, by2 - 8 * u], [bx2 + k * 11 * u, by2 + 40 * u]], 2 * u, "#7a5230");
        p.ell(bx2, by2 - 8 * u, 38 * u, 7 * u, "#6a4624", 2 * u);
        for (const [dx, dy, r] of [[-22, -14, 11], [0, -18, 13], [22, -13, 10], [-10, -10, 9], [12, -9, 8]] as const) {
          p.ell(bx2 + dx * u, by2 + dy * u, r * u, r * 0.8 * u, "#2b2320", 2 * u);
          p.stroke([[bx2 + (dx - 4) * u, by2 + (dy - 3) * u], [bx2 + (dx + 3) * u, by2 + (dy + 2) * u]], 1.8 * u, "#4a3f38");
        }
      });
      hands(c); }, { expr: "grin", fat: 0.18 }),

  // SCRIBE WOMAN — plump records keeper: teal cross-collar robe, high bun + jade hairpin with
  // dangling beads, brush in right hand, bamboo slips in left, mole + blush.
  scribeWoman: make({ jacket: "#1f7a72", pants: "#efe3c2", boots: "#3a2e28", build: "stout", dress: "#1a6b64", skin: "#f6c79b" }, 59,
    (c) => c.p.ell(300, c.hc + 0.3 * c.HH, c.H.a * 1.1, c.H.b * 1.25, "#2b211c", c.ow * 0.85), // hair mass behind
    (c) => { const { p, u } = c;
      crossCollar(c, "#f2e6c8", "#1f7a72", "#e8d9b0");
      sash(c, "#8c3b34", "#e8b84b", 0.34);
      p.band([[c.cx - 0.52 * c.W, 878], [c.cx + 0.52 * c.W, 878]], "#e8d9b0", 7 * u, 1.4 * u); // hem band
      wideSleeves(c, "#1f7a72", "#155e58", 1.05);
      c.bone("head", () => { cheeks(c, "rgba(232,139,125,0.55)"); p.dot(300 - 0.34 * c.H.a, c.hc + 0.14 * c.HH, 2.2 * u, "#3a2a20"); // mole
        hairCap(c, "#2b211c", 0.2);
        p.ell(300, c.crown - 16 * u, 24 * u, 21 * u, "#2b211c", c.ow * 0.85); // high bun
        p.arc(300 - 6 * u, c.crown - 24 * u, 16 * u, 12 * u, 190, 320, 3 * u, "#5a4638");
        p.band([[300 - 34 * u, c.crown - 30 * u], [300 + 34 * u, c.crown - 4 * u]], "#3fa37c", 4.4 * u, 1.4 * u, "round"); // jade hairpin
        p.ell(300 - 36 * u, c.crown - 31 * u, 6 * u, 6 * u, "#e8b84b", 1.8 * u);
        for (let k = 0; k < 3; k++) p.dot(300 + (36 + k * 2) * u, c.crown + (2 + k * 9) * u, 3.2 * u, k % 2 ? "#3fa37c" : "#e8b84b"); });
      // bamboo slips, left hand (handL bone): 5 slips, cords, glyph strokes
      const [sx, sy] = c.hL;
      c.bone("handL", () => {
        // v7 agent10: slips baray (pitch 15u, width 12.5u, kul 72.5u) — EWS mein contact parhe
        for (let k = 0; k < 5; k++) { const x = sx - 36.25 * u + k * 15 * u;
          box(p, x, sy - 64 * u + Math.abs(k - 2) * 3 * u, x + 12.5 * u, sy + 46 * u, "#ddbb7a", 1.8 * u);
          for (let j = 0; j < 4; j++) p.stroke([[x + 3.5 * u, sy - 50 * u + j * 22 * u], [x + 9.5 * u, sy - 43 * u + j * 22 * u]], 2.6 * u, "#241c18"); }
        for (const dy of [-40, 32]) p.stroke([[sx - 38 * u, sy + dy * u], [sx + 38 * u, sy + dy * u]], 3.6 * u, "#8c3b34");
      });
      // brush, right hand (handR bone) — v6 agent04 contact: pehle
      // tip oopar-dahine hawa mein tha. Ab handle oopar-dahine,
      // tip neeche-baayein slips ki surface ki taraf (rig write
      // reach across-body haath ko slips par lata hai; tip offset
      // (-24u,+38u) slips ke andar parta hai, ink blot contact par).
      const [bx3, by3] = c.hR;
      c.bone("handR", () => {
        // v7 agent10: brush lamba (~97u), tip x1.25, blot bara — grip anchor wahi
        p.band([[bx3 - 12 * u, by3 + 26 * u], [bx3 + 24 * u, by3 - 64 * u]], "#c9a35c", 5.4 * u, 1.5 * u, "round");
        for (const t of [0.4, 0.7]) p.dot(bx3 + (-12 + 36 * t) * u, by3 + (26 - 90 * t) * u, 3.4 * u, "#8a6830");
        p.poly([[bx3 - 18 * u, by3 + 20 * u], [bx3 - 3 * u, by3 + 29 * u], [bx3 - 27 * u, by3 + 43 * u]], "#2b211c", 2 * u); // brush tip
        p.dot(bx3 - 25 * u, by3 + 41 * u, 4.6 * u, "#241c18"); // ink contact blot
      });
      hands(c); }, { expr: "smile_closed", fat: 0.65 }),

  // PALACE GUARD — tallest: lamellar armour + red lacing, helmet + red plume, ji-halberd right,
  // rectangular shield left, split armour skirt, shin guards.
  guard: make({ jacket: "#7e1f26", pants: "#3a3f4a", boots: "#241f1c", build: "guardTall", skin: "#d99a68", moustache: "#1d1620" }, 61,
    (c) => { const { p, u } = c; for (const s of [-1, 1]) // helmet neck guard behind jaw
      p.poly([[300 + s * 0.7 * c.H.a, c.hc - 0.1 * c.HH], [300 + s * 1.12 * c.H.a, c.hc + 0.05 * c.HH], [300 + s * 1.08 * c.H.a, c.hc + 0.5 * c.HH], [300 + s * 0.72 * c.H.a, c.hc + 0.42 * c.HH]], "#2e3138", c.ow * 0.8); },
    (c) => { const { p, u } = c;
      crossCollar(c, "#e8dcc0", "#7e1f26", "#e8dcc0");
      // lamellar cuirass: scale rows + red lacing, clipped to torso (torso bone)
      p.clip(c.tp, () => {
        for (let r = 0; r < 6; r++) { const y = c.chin + (0.22 + r * 0.17) * c.HH;
          p.band([[c.cx - c.Ta, y], [c.cx + c.Ta, y]], r % 2 ? "#2b2f36" : "#33373f", 0.15 * c.HH, 1.2 * u);
          for (let k = -4; k <= 4; k++) p.stroke([[c.cx + (k + (r % 2) * 0.5) * 0.22 * c.Ta, y - 0.07 * c.HH], [c.cx + (k + (r % 2) * 0.5) * 0.22 * c.Ta, y + 0.07 * c.HH]], 2 * u, "#23262c");
          p.stroke([[c.cx - c.Ta, y - 0.06 * c.HH], [c.cx + c.Ta, y - 0.06 * c.HH]], 3 * u, "#b3272d"); }
      });
      // shoulder guards: flaring scale rows
      for (const s of [-1, 1]) for (let r = 0; r < 3; r++)
        p.ell(c.cx + s * (0.92 + r * 0.1) * c.Ta, c.chin + (0.2 + r * 0.16) * c.HH, 24 * u, 13 * u, "#2b2f36", 2 * u, 0, 360, s * 18);
      sash(c, "#8f1f24", "#c9973f", 0.18);
      // split armour skirt: two scale panels, knees visible between/below
      for (const s of [-1, 1]) {
        const pts: P2[] = [[c.cx + s * 0.08 * c.Ta, c.torsoBot - 0.05 * c.HH], [c.cx + s * 0.95 * c.Ta, c.torsoBot - 0.05 * c.HH],
          [c.cx + s * 1.05 * c.Ta, c.torsoBot + 0.62 * c.HH], [c.cx + s * 0.2 * c.Ta, c.torsoBot + 0.62 * c.HH]];
        p.gradFill(pts, "#33373f", "#23262c", c.light); p.poly(pts, null, c.ow * 0.85);
        p.clip(pts, () => { for (let r = 0; r < 4; r++) p.stroke([[c.cx - 1.1 * c.Ta, c.torsoBot + (0.1 + r * 0.15) * c.HH], [c.cx + 1.1 * c.Ta, c.torsoBot + (0.1 + r * 0.15) * c.HH]], 3 * u, "#b3272d"); });
      }
      c.bone("head", () => {
        const cap = topCap(c, c.crown + 0.19 * c.HH, 1.08); capDraw(c, cap, "#2e3138"); // helmet dome, above stern brows
        p.band([[300 - 0.85 * c.H.a, c.crown + 0.17 * c.HH], [300 + 0.85 * c.H.a, c.crown + 0.17 * c.HH]], "#c9973f", 6 * u, 1.4 * u);
        for (let k = -3; k <= 3; k++) p.dot(300 + k * 0.22 * c.H.a, c.crown + 0.17 * c.HH, 2.4 * u, "#e8c26a");
        p.poly([[300 - 9 * u, c.crown - 2 * u], [300 + 9 * u, c.crown - 2 * u], [300 + 13 * u, c.crown - 62 * u], [300, c.crown - 74 * u], [300 - 13 * u, c.crown - 62 * u]], "#c22e2e", 2.4 * u); // plume
        p.stroke([[300, c.crown - 6 * u], [300, c.crown - 66 * u]], 3 * u, "#8f1f24");
        box(p, 300 - 11 * u, c.crown - 8 * u, 300 + 11 * u, c.crown + 4 * u, "#c9973f", 2 * u);
        for (const s of [-1, 1]) p.stroke([[300 + s * 0.8 * c.H.a, c.hc + 0.3 * c.HH], [300 + s * 14 * u, c.chin + 0.1 * c.HH]], 2.6 * u, "#b3272d"); // chin cords
      });
      // ji-halberd, right hand (handR bone): shaft, spear tip, side dagger blade, tassel
      const [hx, hy] = c.hR;
      c.bone("handR", () => {
        p.band([[hx + 10 * u, hy + 120 * u], [hx + 26 * u, hy - 210 * u]], "#7a4a28", 6 * u, 1.6 * u, "round");
        p.stroke([[hx + 12 * u, hy + 110 * u], [hx + 27 * u, hy - 200 * u]], 1.8 * u, "#96603a");
        p.poly([[hx + 18 * u, hy - 206 * u], [hx + 34 * u, hy - 206 * u], [hx + 27 * u, hy - 252 * u]], "#c9ccd2", 2.2 * u);
        p.poly([[hx + 24 * u, hy - 196 * u], [hx - 22 * u, hy - 186 * u], [hx - 26 * u, hy - 164 * u], [hx + 22 * u, hy - 168 * u]], "#c9ccd2", 2.2 * u); // dagger-axe blade
        box(p, hx + 16 * u, hy - 172 * u, hx + 34 * u, hy - 150 * u, "#a87b3a", 2 * u);
        p.stroke([[hx + 25 * u, hy - 150 * u], [hx + 20 * u, hy - 112 * u]], 5 * u, "#c22e2e");
        p.ell(hx + 10 * u, hy + 124 * u, 6 * u, 8 * u, "#a87b3a", 1.8 * u);
      });
      // rectangular shield, left forearm (handL bone); seated low so its top edge stays below the jaw
      const [sx, sy0] = c.hL; const sy = sy0 + 18 * u;
      c.bone("handL", () => {
        const pts: P2[] = [[sx - 46 * u, sy - 96 * u], [sx + 30 * u, sy - 96 * u], [sx + 34 * u, sy + 78 * u], [sx - 42 * u, sy + 78 * u]];
        p.gradFill(pts, "#4a2e20", "#382216", c.light); p.poly(pts, null, c.ow * 0.85);
        p.clip(pts, () => { for (let k = -2; k <= 2; k++) p.stroke([[sx + k * 16 * u - 6 * u, sy - 96 * u], [sx + k * 16 * u - 4 * u, sy + 78 * u]], 2 * u, "#382216");
          p.stroke([[sx - 6 * u, sy - 96 * u], [sx - 4 * u, sy + 78 * u]], 6 * u, "#b3272d"); });
        p.poly(pts.map(([x, y]) => [sx - 6 * u + (x - (sx - 6 * u)) * 0.86, sy - 9 * u + (y - (sy - 9 * u)) * 0.9] as P2), null, 4 * u);
        p.ell(sx - 5 * u, sy - 12 * u, 17 * u, 17 * u, null, 3.4 * u); // cream ring motif (ink ring under)
        p.arc(sx - 5 * u, sy - 12 * u, 17 * u, 17 * u, 0, 360, 3 * u, "#e8dcc0");
        p.dot(sx - 12 * u, sy - 18 * u, 3 * u, "#e8dcc0"); p.dot(sx + 2 * u, sy - 18 * u, 3 * u, "#e8dcc0");
        p.ell(sx - 5 * u, sy - 12 * u, 8 * u, 8 * u, "#c9973f", 2 * u);
      });
      hands(c); }, { expr: "stern", fat: 0.45 }),

  // MARKET WOMAN — rose layered robe (3 collar layers), twin buns + plum blossoms + gold pins,
  // jade-teal silk bolt carried in both hands, deep-rose sash bow.
  marketWoman: make({ jacket: "#c94f6d", pants: "#6b3a4a", boots: "#6b3a4a", dress: "#e88ca0", skin: "#ffd9b8" }, 67,
    (c) => c.p.ell(300, c.hc + 0.28 * c.HH, c.H.a * 1.08, c.H.b * 1.2, "#241a20", c.ow * 0.85),
    (c) => { const { p, u } = c;
      // three collar layers: cream -> peach -> rose
      crossCollar(c, "#f7e8c9", "#c94f6d", "#f0c040");
      p.clip(c.tp, () => p.band([[c.cx - 0.3 * c.Ta, c.chin], [c.cx, c.chin + 0.44 * c.HH]], "#f6b48a", 7 * u, 0));
      p.clip(c.tp, () => p.band([[c.cx + 0.3 * c.Ta, c.chin], [c.cx, c.chin + 0.44 * c.HH]], "#f6b48a", 7 * u, 0));
      sash(c, "#8e2f4a", "#3f9a8a", 0.26);
      p.ell(c.cx + 0.55 * c.Ta, c.torsoBot - 0.26 * c.HH, 13 * u, 9 * u, "#8e2f4a", 2 * u, 0, 360, -25); // bow loops
      p.ell(c.cx + 0.82 * c.Ta, c.torsoBot - 0.26 * c.HH, 13 * u, 9 * u, "#8e2f4a", 2 * u, 0, 360, 25);
      p.band([[c.cx - 0.54 * c.W, 884], [c.cx + 0.54 * c.W, 884]], "#f0c040", 5 * u, 1.2 * u);
      wideSleeves(c, "#c94f6d", "#8e3550");
      c.bone("head", () => { cheeks(c, "rgba(242,161,142,0.55)"); hairCap(c, "#241a20", 0.2);
        for (const s of [-1, 1]) { p.ell(300 + s * 0.72 * c.H.a, c.crown + 0.1 * c.HH, 16 * u, 16 * u, "#241a20", c.ow * 0.8);
          p.band([[300 + s * 0.55 * c.H.a, c.crown + 0.16 * c.HH], [300 + s * 0.95 * c.H.a, c.crown - 0.02 * c.HH]], "#c9a227", 3 * u, 1.2 * u, "round"); }
        for (const [dx, dy] of [[-0.72, 0.02], [0.72, 0.02], [0, -0.06]] as const) // plum blossoms
          for (let k = 0; k < 5; k++) { const a = k * 72 * Math.PI / 180;
            p.ell(300 + dx * c.H.a + 6 * u * Math.cos(a), c.crown + dy * c.HH + 6 * u * Math.sin(a), 5.4 * u, 5.4 * u, "#f7a8c4", 1.4 * u); }
        for (const dx of [-0.72, 0.72, 0]) p.dot(300 + dx * c.H.a, c.crown + (dx === 0 ? -0.06 : 0.02) * c.HH, 3 * u, "#f0c040");
      });
      // silk bolt between hands (hands bone): capsule, sheen, folds, end spirals, tie cord
      const bx = c.handsPt[0], by = c.handsPt[1] - 12 * u;
      c.bone("hands", () => {
        p.ell(bx, by, 62 * u, 17 * u, "#7fc8bc", 2.8 * u);
        p.ell(bx - 8 * u, by - 8 * u, 44 * u, 6 * u, "rgba(184,232,220,0.8)", 0);
        for (const dx of [-38, -14, 12, 36]) p.stroke([[bx + dx * u, by - 14 * u], [bx + (dx + 5) * u, by + 14 * u]], 2.2 * u, "#5aa89c");
        for (const s of [-1, 1]) { p.ell(bx + s * 58 * u, by, 9 * u, 15 * u, "#5aa89c", 2.2 * u); p.arc(bx + s * 58 * u, by, 5 * u, 8 * u, 0, 300, 2 * u, "#7fc8bc"); }
        p.band([[bx, by - 18 * u], [bx, by + 18 * u]], "#8e2f4a", 6 * u, 1.4 * u);
        p.stroke([[bx, by + 18 * u], [bx + 8 * u, by + 36 * u]], 3 * u, "#8e2f4a");
      });
      hands(c); }, { expr: "grin", fat: 0.55 }),

  // TEA SELLER — bent old man: white topknot + hairpin, long drooping brows, hemp apron, shoulder
  // towel, coin pouch; tray of 3 cups left hand, celadon teapot pouring right hand. Stoop default.
  teaSeller: make({ jacket: "#7a5230", pants: "#4a3826", boots: "#33241a", dress: "#6e4a2c", skin: "#ecd0b6", moustache: "#f4f1ea" }, 41,
    undefined,
    (c) => { const { p, u } = c;
      crossCollar(c, "#e8dcc0", "#7a5230", "#a67c44");
      // hemp apron + pocket + stain (torso bone)
      const ax = c.cx, ay0 = c.chin + 0.4 * c.HH, ay1 = Math.min(900, c.torsoBot + 0.8 * c.HH);
      const apron: P2[] = [[ax - 0.5 * c.Ta, ay0], [ax + 0.5 * c.Ta, ay0], [ax + 0.72 * c.Ta, ay1], [ax - 0.72 * c.Ta, ay1]];
      p.gradFill(apron, "#c9b18a", "#b89a6e", c.light); p.poly(apron, null, c.ow * 0.85);
      box(p, ax - 18 * u, ay0 + 0.4 * c.HH, ax + 18 * u, ay0 + 0.4 * c.HH + 28 * u, "#b89a6e", 2 * u);
      p.ell(ax + 22 * u, ay0 + 0.72 * c.HH, 10 * u, 7 * u, "rgba(154,122,74,0.6)", 0);
      sash(c, "#b08a4f", "#8a6a38", 0.3);
      // shoulder towel (torso bone) + coin pouch at left waist
      p.poly([[c.cx - 0.95 * c.Ta, c.chin + 0.08 * c.HH], [c.cx - 0.45 * c.Ta, c.chin + 0.02 * c.HH], [c.cx - 0.5 * c.Ta, c.chin + 0.62 * c.HH], [c.cx - 0.98 * c.Ta, c.chin + 0.68 * c.HH]], "#d8cfb8", 2.2 * u);
      p.stroke([[c.cx - 0.97 * c.Ta, c.chin + 0.56 * c.HH], [c.cx - 0.51 * c.Ta, c.chin + 0.5 * c.HH]], 4 * u, "#a85a3a");
      p.ell(c.cx - 0.78 * c.Ta, c.torsoBot - 0.02 * c.HH, 15 * u, 18 * u, "#8a5a3a", 2.2 * u);
      p.dot(c.cx - 0.78 * c.Ta, c.torsoBot - 0.02 * c.HH, 6 * u, "#d9a82e");
      c.bone("head", () => { thinBeard(c, "#f4f1ea", 0.8, 0.8);
        for (const s of [-1, 1]) { const brow: P2[] = [[300 + s * 6 * u, c.hc - 0.22 * c.HH], [300 + s * 34 * u, c.hc - 0.12 * c.HH], [300 + s * 40 * u, c.hc + 0.06 * c.HH]];
          p.stroke(brow, 8.6 * u); p.stroke(brow, 7.2 * u, "#f4f1ea"); } // drooping brows aligned over ink brows (no double brow), ink edge
        hairCap(c, "#f4f1ea", 0.2);
        p.ell(300, c.crown - 12 * u, 15 * u, 13 * u, "#f4f1ea", c.ow * 0.8); // white topknot
        p.band([[300 - 26 * u, c.crown - 18 * u], [300 + 26 * u, c.crown - 8 * u]], "#8a5a34", 4 * u, 1.4 * u, "round");
        p.ell(300 + 28 * u, c.crown - 8 * u, 5 * u, 5 * u, "#6e4525", 1.6 * u); });
      // tray + 3 cups, left hand (handL bone) + steam
      const [tx, ty] = c.hL;
      c.bone("handL", () => {
        p.ell(tx, ty - 8 * u, 48 * u, 9 * u, "#5e3d24", 2.4 * u);
        p.ell(tx, ty - 12 * u, 48 * u, 7 * u, "#7a5230", 1.8 * u);
        for (const dx of [-30, 0, 30]) {
          p.poly([[tx + (dx - 11) * u, ty - 34 * u], [tx + (dx + 11) * u, ty - 34 * u], [tx + (dx + 8) * u, ty - 14 * u], [tx + (dx - 8) * u, ty - 14 * u]], "#f2ead8", 2 * u);
          p.ell(tx + dx * u, ty - 34 * u, 11 * u, 3.6 * u, "#b5762e", 1.6 * u);
          p.stroke([[tx + (dx - 11) * u, ty - 28 * u], [tx + (dx + 11) * u, ty - 28 * u]], 2.4 * u, "#7fa08a");
          p.stroke([[tx + dx * u, ty - 44 * u], [tx + (dx - 5) * u, ty - 56 * u], [tx + (dx + 3) * u, ty - 68 * u]], 3 * u, "rgba(244,241,234,0.55)");
        }
      });
      // celadon teapot pouring toward tray, right hand (handR bone) + tea stream
      const [px, py] = c.hR;
      c.bone("handR", () => {
        p.ell(px - 18 * u, py - 26 * u, 26 * u, 21 * u, "#7fa08a", 2.6 * u);
        p.ell(px - 26 * u, py - 36 * u, 11 * u, 8 * u, "rgba(242,234,216,0.45)", 0);
        p.ell(px - 18 * u, py - 47 * u, 12 * u, 5 * u, "#5e7f6a", 2 * u); p.dot(px - 18 * u, py - 53 * u, 4 * u, "#4a6552");
        p.poly([[px - 40 * u, py - 34 * u], [px - 66 * u, py - 16 * u], [px - 58 * u, py - 8 * u], [px - 36 * u, py - 20 * u]], "#7fa08a", 2.2 * u); // spout
        p.arc(px + 8 * u, py - 28 * u, 14 * u, 16 * u, -80, 90, 5 * u, "#c9a86a"); // bamboo handle
        const stream = Math.max(0, Math.min(1, c.opts.teaStream ?? 1));
        if (stream > 0.03) { // tea stream world-vertical (v5: handR bone rotation counter)
          const boneRot = p.rot;
          const tip = boneRot ? rotPt2([px - 62 * u, py - 12 * u], boneRot[0], [boneRot[1], boneRot[2]]) : [px - 62 * u, py - 12 * u] as P2;
          if (boneRot && boneRot.length > 4) { tip[0] += boneRot[3]; tip[1] += boneRot[4]; }
          p.rot = null;
          p.stroke([[tip[0], tip[1]], [tip[0] - 7 * u * stream, tip[1] + 48 * u * stream]], 5 * u, "#c98a3a");
          p.stroke([[tip[0], tip[1]], [tip[0] - 6 * u * stream, tip[1] + 46 * u * stream]], 2.2 * u, "#e8b96a");
          p.rot = boneRot;
        }
      });
      hands(c); }, { expr: "smile_closed", fat: 0.22, bend: 16, neckPitch: 14 }),

  // MESSENGER — exhausted courier: knotted headscarf + tails, dusty cloak, cross-body satchel,
  // sealed red report tube in both hands, sweat + dust. Signature: stagger / bow + present.
  messenger: make({ jacket: "#8a6a42", pants: "#3c4450", boots: "#4a3220", skin: "#d99a6c" }, 71,
    (c) => { const { p, u } = c; // cloak back drape behind body: TORSO bone (pre defaults to head,
      // which would swing the cloak with every head turn/bow and detach it from the shoulders)
      c.bone("torso", () => {
        p.poly([[c.cx - 1.05 * c.Ta, c.chin], [c.cx + 0.9 * c.Ta, c.chin], [c.cx + 0.8 * c.Ta, c.torsoBot + 0.9 * c.HH], [c.cx - 1.25 * c.Ta, c.torsoBot + 1.05 * c.HH]], "#6b4f30", c.ow * 0.8);
        p.band([[c.cx - 1.18 * c.Ta, c.torsoBot + 0.94 * c.HH], [c.cx + 0.78 * c.Ta, c.torsoBot + 0.82 * c.HH]], "#b89a6e", 7 * u, 1.2 * u); // dust-pale hem
      }); },
    (c) => { const { p, u } = c;
      crossCollar(c, "#9a4038", "#8a6a42", "#c9a86a");
      // cloak patch + rope toggle
      box(p, c.cx + 0.3 * c.Ta, c.chin + 0.62 * c.HH, c.cx + 0.3 * c.Ta + 30 * u, c.chin + 0.62 * c.HH + 28 * u, "#75562f", 2 * u);
      p.stroke([[c.cx - 8 * u, c.chin + 0.18 * c.HH], [c.cx + 10 * u, c.chin + 0.3 * c.HH]], 4 * u, "#c9a86a");
      // satchel strap diagonal + satchel at left hip (torso bone)
      p.band([[c.cx + 0.75 * c.Ta, c.chin + 0.1 * c.HH], [c.cx - 0.85 * c.Ta, c.torsoBot - 0.1 * c.HH]], "#5e4526", 9 * u, 1.6 * u);
      const sx = c.cx - 0.95 * c.Ta, sy = c.torsoBot + 0.12 * c.HH;
      box(p, sx - 30 * u, sy - 26 * u, sx + 30 * u, sy + 30 * u, "#a8895c", 2.6 * u);
      p.poly([[sx - 30 * u, sy - 26 * u], [sx + 30 * u, sy - 26 * u], [sx + 26 * u, sy + 2 * u], [sx - 26 * u, sy + 2 * u]], "#96754a", 2.2 * u);
      box(p, sx - 7 * u, sy - 4 * u, sx + 7 * u, sy + 9 * u, "#c9a227", 1.8 * u);
      sash(c, "#b08d57", "#7a5a34", 0.2);
      c.bone("head", () => { cheeks(c, "rgba(200,163,126,0.4)");
        for (const [dx, dy] of [[-0.62, -0.18], [0.66, -0.05], [0.5, 0.28]] as const) p.ell(300 + dx * c.H.a, c.hc + dy * c.HH, 4 * u, 6 * u, "#cfe8f2", 1.4 * u); // sweat
        p.stroke([[300 - 0.7 * c.H.a, c.hc + 0.3 * c.HH], [300 - 0.25 * c.H.a, c.hc + 0.38 * c.HH]], 5 * u, "rgba(200,163,126,0.55)"); // dust wipe
        const cap = topCap(c, c.crown + 0.2 * c.HH, 1.07); capDraw(c, cap, "#4a5a72"); // headscarf, wrap above brows
        p.band([[300 - 0.82 * c.H.a, c.crown + 0.19 * c.HH], [300 + 0.82 * c.H.a, c.crown + 0.19 * c.HH]], "#7a8aa5", 4 * u, 0);
        p.ell(300 + 0.84 * c.H.a, c.crown + 0.19 * c.HH, 10 * u, 10 * u, "#35445a", 2 * u); // knot, right temple
        for (const dx of [-4, 8]) p.poly([[300 + 0.84 * c.H.a + dx * u, c.crown + 0.25 * c.HH], [300 + 0.84 * c.H.a + (dx + 11) * u, c.crown + 0.25 * c.HH], [300 + 0.84 * c.H.a + (dx + 14) * u, c.hc + 0.55 * c.HH]], "#4a5a72", 1.8 * u); });
      // v6 agent04 kneel legs: toon mein kneel leg pose hai hi nahi
      // (stand legs + card sink = "sunk banda"). Bend (rendered deg,
      // kneel peak 28deg) se driven overlay: pooled cloak skirt
      // standing legs ko dhakta hai, ghutne zameen par, shins peeche
      // flat, boot toes kinaron par. Legs bone (ground-fixed, torso
      // bend se nahi ghoomta). Envelope ke saath skirt neeche pool
      // hota hai, pop nahi.
      // v7 agent05 B: gallop par rideK cloak card legs dhakta hai (asal
      // tangen env 3D rider legs); kneel overlay gallop mein pop-in band.
      const rideK = Math.max(0, Math.min(1, c.opts.rideK ?? 0));
      if (rideK > 0.04) c.bone("legs", () => {
        // v7 fix2 B (f1246): card legs toon.ts mein rideK>0.5 par draw
        // hi nahi hotin, is liye hem ko sole (975) tak le jaana ghore ke
        // pait ke neeche bara panel latka deta. Hem 872->898: hip/thigh
        // roots cloak se dhake, drape belly line se halka neeche khatam,
        // us ke neeche sirf env ki patli 3D rider tangen dikhti hain.
        const topY = c.torsoBot + 0.10 * c.HH, hemY = 872 + 26 * rideK, hw = 1.05 * c.Ta;
        const skirt: P2[] = [[c.cx - 0.82 * c.Ta, topY], [c.cx + 0.82 * c.Ta, topY],
          [c.cx + hw, hemY], [c.cx - hw, hemY]];
        p.gradFill(skirt, "#6b4f30", "#4e3820", c.light); p.poly(skirt, null, c.ow * 0.9);
        p.clip(skirt, () => { // dust hem band + fold lines (kneel cloak jaisi)
          p.band([[c.cx - hw, hemY - 12 * u], [c.cx + hw, hemY - 12 * u]], "#b89a6e", 7 * u, 1.2 * u);
          for (const k of [-0.55, -0.2, 0.2, 0.55])
            p.stroke([[c.cx + k * c.Ta, topY + 12 * u], [c.cx + k * 1.35 * c.Ta, hemY - 18 * u]], 1.8 * u, "#4e3820");
        });
      });
      const kneelK = rideK > 0.04 ? 0
        : Math.max(0, Math.min(1, ((c.opts.bend ?? 0) - 13) / 13));
      if (kneelK > 0.04) c.bone("legs", () => {
        const topY = c.torsoBot + (0.72 - 0.44 * kneelK) * c.HH; // full kneel par bhi satchel/hip dikhe
        const hemY = 962, hw = (0.95 + 0.45 * kneelK) * c.Ta;
        const skirt: P2[] = [[c.cx - 0.82 * c.Ta, topY], [c.cx + 0.82 * c.Ta, topY],
          [c.cx + hw, hemY], [c.cx - hw, hemY]];
        p.gradFill(skirt, "#6b4f30", "#4e3820", c.light); p.poly(skirt, null, c.ow * 0.9);
        p.clip(skirt, () => {
          p.band([[c.cx - hw, hemY - 14 * u], [c.cx + hw, hemY - 14 * u]], "#b89a6e", 8 * u, 1.2 * u); // dust hem
          for (const k of [-0.55, -0.2, 0.2, 0.55])
            p.stroke([[c.cx + k * c.Ta, topY + 12 * u], [c.cx + k * 1.5 * c.Ta, hemY - 20 * u]], 1.8 * u, "#4e3820");
        });
        for (const s of [-1, 1]) { // ghutna + shin flat + boot toe peeche
          // y sole se ~69u oopar: card bobY -0.15 drop ke baad ghutne ground par parte hain
          p.band([[c.cx + s * 0.5 * c.Ta, 910], [c.cx + s * 1.18 * c.Ta, 938]], "#3c4450", 15 * u, 2 * u, "round");
          p.ell(c.cx + s * 0.52 * c.Ta, 906, 30 * u, 21 * u, "#3c4450", 2.4 * u); // knee on ground
          p.ell(c.cx + s * 0.52 * c.Ta, 898, 18 * u, 10 * u, "#55606e", 0);
          p.ell(c.cx + s * 1.24 * c.Ta, 940, 17 * u, 9 * u, "#4a3220", 2 * u, 0, 360, s * -18); // boot toe
        }
      });
      // sealed report tube diagonal between hands (hands bone)
      const tx = c.handsPt[0], ty = c.handsPt[1];
      c.bone("hands", () => {
        p.band([[tx - 52 * u, ty + 30 * u], [tx + 52 * u, ty - 30 * u]], "#b03a2e", 17 * u, 2.2 * u, "round");
        p.stroke([[tx - 48 * u, ty + 22 * u], [tx + 48 * u, ty - 38 * u]], 3 * u, "#d95436");
        for (const s of [-1, 1]) p.ell(tx + s * 52 * u, ty - s * 30 * u, 9 * u, 9 * u, "#2e2a26", 2 * u);
        p.ell(tx, ty, 11 * u, 11 * u, "#d95436", 2.2 * u); // wax seal
        p.stroke([[tx - 5 * u, ty - 5 * u], [tx + 5 * u, ty + 5 * u]], 2.4 * u, "#8a2a1a");
        p.stroke([[tx + 5 * u, ty - 5 * u], [tx - 5 * u, ty + 5 * u]], 2.4 * u, "#8a2a1a");
        box(p, tx + 14 * u, ty + 8 * u, tx + 34 * u, ty + 40 * u, "#efe3c2", 1.8 * u); // paper tag
        p.stroke([[tx + 19 * u, ty + 16 * u], [tx + 29 * u, ty + 16 * u]], 2 * u, "#8a2a1a");
        p.stroke([[tx + 19 * u, ty + 24 * u], [tx + 27 * u, ty + 24 * u]], 2 * u, "#8a2a1a");
      });
      hands(c); }, { expr: "nervous", fat: 0.55 }),

  // FARMER WITNESS — wide conical straw hat + chin cord, hoe over right shoulder, patched moss
  // tunic, rope belt, grey-flecked beard. Signature: point at trembling ground (reach pose).
  farmerWitness: make({ jacket: "#6f7a4a", pants: "#5a4a3a", boots: "#c9a95e", build: "farmer", skin: "#b97a4e", moustache: "#4a3a30" }, 73,
    undefined,
    (c) => { const { p, u } = c;
      crossCollar(c, "#d8cbb0", "#6f7a4a", "#4c5530");
      box(p, c.cx + 0.34 * c.Ta, c.torsoBot - 0.42 * c.HH, c.cx + 0.34 * c.Ta + 30 * u, c.torsoBot - 0.42 * c.HH + 27 * u, "#8a7a52", 2 * u); // hip patch
      sash(c, "#a8844e", "#6e532c", 0.24);
      // rolled trouser cuffs over bare calves (LEGS bone: legs don't rotate with torso bend/tilt)
      c.bone("legs", () => { for (const s of [-1, 1]) { p.ell(300 + s * 20 * u, 848, 21 * u, 13 * u, "#6e5a46", 2.2 * u);
        for (let k = -2; k <= 2; k++) p.stroke([[300 + s * 20 * u + k * 7 * u - 2 * u, 842], [300 + s * 20 * u + k * 7 * u + 2 * u, 842]], 1.6 * u, "#d8c9a0"); } });
      c.bone("head", () => { thinBeard(c, "#4a3a30", 0.75, 1.0);
        for (const s of [-1, 1]) { p.stroke([[300 + s * 0.52 * c.H.a, c.hc + 0.18 * c.HH], [300 + s * 0.36 * c.H.a, c.hc + 0.3 * c.HH]], 2 * u, "rgba(51,38,30,0.6)"); // nasolabial lines, above beard
          p.stroke([[300 + s * 0.5 * c.H.a, c.hc - 0.04 * c.HH], [300 + s * 0.62 * c.H.a, c.hc - 0.08 * c.HH]], 1.8 * u, "rgba(51,38,30,0.55)"); // crow's-feet
          p.stroke([[300 + s * 0.5 * c.H.a, c.hc + 0.03 * c.HH], [300 + s * 0.62 * c.H.a, c.hc + 0.05 * c.HH]], 1.8 * u, "rgba(51,38,30,0.55)"); }
        // conical straw hat: cone + wide brim + weave rings/spokes + chin cord with red bead
        const by = c.crown + 0.16 * c.HH; // brim seated high: bottom edge above brow line, eyes fully clear
        p.ell(300, by, 1.62 * c.H.a, 9 * u, "#c2a052", c.ow * 0.85); // brim
        p.poly([[300 - 1.25 * c.H.a, by - 4 * u], [300 + 1.25 * c.H.a, by - 4 * u], [300, c.crown - 52 * u]], "#d9b96a", c.ow * 0.85);
        for (let k = 1; k <= 4; k++) p.stroke([[300 - 1.25 * c.H.a * (1 - k / 5), by - 4 * u - k * 11 * u], [300 + 1.25 * c.H.a * (1 - k / 5), by - 4 * u - k * 11 * u]], 2.2 * u, "#c4a24e");
        for (const dx of [-0.8, -0.4, 0.4, 0.8]) p.stroke([[300, c.crown - 50 * u], [300 + dx * 1.4 * c.H.a, by - 2 * u]], 1.8 * u, "#a8842f");
        for (const s of [-1, 1]) p.stroke([[300 + s * 1.3 * c.H.a, by + 6 * u], [300 + s * 12 * u, c.chin + 0.12 * c.HH]], 2.6 * u, "#7a4a2e");
        p.dot(300, c.chin + 0.14 * c.HH, 4.4 * u, "#a33b2e"); });
      // hoe: hoeRest 1 = over right shoulder (legacy), 0 = blade working the ground
      // in front (whole drawing rotates about the grip; propTiltR adds the chop swing)
      const [hx, hy] = c.hR;
      const hoeRest = Math.max(0, Math.min(1, c.opts.hoeRest ?? 1));
      const hoeAng = (1 - hoeRest) * 1.32; // ~76deg down toward the earth
      const HP = (dx: number, dy: number): P2 => rotPt2([hx + dx * u, hy + dy * u], hoeAng, [hx, hy]);
      c.bone("handR", () => {
        p.band([HP(-6, 26), HP(44, -196)], "#8a6238", 6.5 * u, 1.6 * u, "round");
        p.stroke([HP(-3, 20), HP(45, -190)], 1.8 * u, "#5e3f22");
        for (let k = 0; k < 3; k++) { const gp = HP(k * 3 - 2, 14 - k * 9); p.dot(gp[0], gp[1], 4.4 * u, "#5a3d24"); } // grip wrap
        p.poly([HP(40, -200), HP(92, -188), HP(96, -158), HP(48, -166)], "#6a6e72", 2.4 * u); // blade
        p.stroke([HP(92, -188), HP(96, -158)], 3.4 * u, "#9aa0a4");
        const ec = HP(74, -164); p.ell(ec[0], ec[1], 10 * u, 7 * u, "#5e4630", 1.6 * u); // earth clump
      });
      hands(c); }, { expr: "alarmed", fat: 0.52 }),

  // SERVANT GIRL — smallest palace servant: double-loop hair, green robe + red sash tails, bronze
  // toad with ball in its mouth cradled in both hands.
  servantGirl: make({ jacket: "#3f8f5f", pants: "#f6ecd0", boots: "#3a2a3a", build: "small", dress: "#3f8f5f", skin: "#ffe0bd" }, 79,
    (c) => { const { p, u } = c; for (const s of [-1, 1]) // side locks behind cheeks
      p.poly([[300 + s * 0.82 * c.H.a, c.hc - 0.25 * c.HH], [300 + s * 1.02 * c.H.a, c.hc - 0.1 * c.HH], [300 + s * 0.95 * c.H.a, c.hc + 0.52 * c.HH], [300 + s * 0.8 * c.H.a, c.hc + 0.4 * c.HH]], "#2b2135", 2 * u); },
    (c) => { const { p, u } = c;
      crossCollar(c, "#f6ecd0", "#3f8f5f", "#f3e6c4");
      sash(c, "#c0353a", "#e8b84b", 0.2);
      p.band([[c.cx - 0.5 * c.W, 892], [c.cx + 0.5 * c.W, 892]], "#2a6b44", 9 * u, 1.4 * u); // hem band
      for (let k = -3; k <= 3; k++) p.poly([[c.cx + k * 24 * u - 6 * u, 892], [c.cx + k * 24 * u, 884], [c.cx + k * 24 * u + 6 * u, 892], [c.cx + k * 24 * u, 900]], "#f3e6c4", 1.2 * u);
      wideSleeves(c, "#3f8f5f", "#b39b5e", 0.9);
      c.bone("head", () => { cheeks(c, "rgba(244,154,138,0.55)"); hairCap(c, "#2b2135", 0.2);
        for (const s of [-1, 1]) { // double-loop buns: true ring, background shows through (no cream fill)
          const lx = 300 + s * 0.74 * c.H.a, ly = c.crown + 0.02 * c.HH, la = s * -16 * Math.PI / 180;
          for (let k = 0; k < 28; k++) { const t = k / 28 * Math.PI * 2, ex = 14 * u * Math.cos(t), ey = 20.5 * u * Math.sin(t);
            p.dot(lx + ex * Math.cos(la) - ey * Math.sin(la), ly + ex * Math.sin(la) + ey * Math.cos(la), 5.4 * u, "#2b2135"); }
          p.ell(lx, ly, 19.2 * u, 25.7 * u, null, 2.2 * u, 0, 360, s * -16);
          p.ell(lx, ly, 8.8 * u, 15.2 * u, null, 2 * u, 0, 360, s * -16);
          p.dot(300 + s * 0.62 * c.H.a, c.crown + 0.24 * c.HH, 4 * u, "#e8b84b");
          p.dot(300 + s * 0.62 * c.H.a, c.crown + 0.24 * c.HH, 1.8 * u, "#c0353a");
        } });
      // bronze toad + ball between hands (hands bone); ball top stays below chin at carry=1
      const tx = c.handsPt[0], ty = c.handsPt[1] + 6 * u;
      c.bone("hands", () => {
        for (const s of [-1, 1]) p.ell(tx + s * 34 * u, ty + 22 * u, 16 * u, 11 * u, "#7a4f22", 2.2 * u, 0, 360, s * 24); // hind legs
        p.ell(tx, ty + 2 * u, 42 * u, 30 * u, "#b07a3a", 2.8 * u); // body
        p.ell(tx - 14 * u, ty - 12 * u, 16 * u, 10 * u, "rgba(224,170,94,0.65)", 0);
        for (const [dx, dy] of [[-28, 8], [26, 14], [8, 22]] as const) p.ell(tx + dx * u, ty + dy * u, 6 * u, 4 * u, "rgba(79,154,138,0.65)", 0); // patina
        p.ell(tx, ty - 16 * u, 20 * u, 10 * u, "#5a3418", 2.2 * u); // open mouth
        p.ell(tx, ty - 12 * u, 11 * u, 4.5 * u, "#a85a4a", 0); // tongue
        for (const s of [-1, 1]) { p.ell(tx + s * 24 * u, ty - 28 * u, 9 * u, 9 * u, "#b07a3a", 2.2 * u);
          p.dot(tx + s * 24 * u, ty - 30 * u, 4 * u, "#241726"); p.dot(tx + s * 24 * u - 1.6 * u, ty - 32 * u, 1.5 * u, "#fff3c4"); }
        for (const s of [-1, 1]) p.ell(tx + s * 30 * u, ty + 28 * u, 11 * u, 6 * u, "#b07a3a", 2 * u); // forefeet
        p.ell(tx, ty - 42 * u, 17 * u, 17 * u, "#c98f45", 2.6 * u); // bronze ball nested in mouth
        p.arc(tx, ty - 42 * u, 17 * u, 17 * u, 30, 150, 3 * u, "#8a5a28");
        p.dot(tx - 6 * u, ty - 50 * u, 3.4 * u, "#ffe9b8");
      });
      hands(c); }, { expr: "earnest", fat: 0.15 }),
};
export const NAMES: Record<keyof typeof CAST, string> = {
  zhangHeng: "Zhang Heng", emperor: "Young Emperor", courtOfficial: "Court Official", bronzeFounder: "Bronze Founder",
  apprenticeBoy: "Apprentice Boy", scribeWoman: "Scribe Woman", guard: "Palace Guard", marketWoman: "Market Woman",
  teaSeller: "Tea Seller", messenger: "Messenger", farmerWitness: "Farmer Witness", servantGirl: "Servant Girl",
};
/** default fat per character (rig-details); scene/rig may override within each spec range. */
export const FAT: Record<keyof typeof CAST, number> = {
  zhangHeng: 0.3, emperor: 0.45, courtOfficial: 0.85, bronzeFounder: 0.55, apprenticeBoy: 0.18, scribeWoman: 0.65,
  guard: 0.45, marketWoman: 0.55, teaSeller: 0.22, messenger: 0.55, farmerWitness: 0.52, servantGirl: 0.15,
};
