// Zhang Heng cast construction — copied/adapted from eratosthenes/toon.ts (locked toon style):
// round bean head, thick plum ink, painted two-tone shading, stick limbs, fat volume, full rig opts.
// NO WHITE BORDER anywhere in this project: the plum ink outline is the outermost edge of every
// character/prop (no silhouette dilation / halo pass in cast.ts or CharacterSheet.tsx).
// Construction v2 (characters.md, our own cast): superellipse heads (pointed crown 1.75 / full jaw 2.3, chin taper,
// seeded side bulge + tilt), bean torsos, single-stroke limbs with ink-dot hands, a thick-thin plum outline weighted
// away from the light, soft painted crescents, deadpan lidded eyes, no blush, no catchlights.
// Design space 600 x 1000 units (soles at y = 975); the canvas transform scales it.
export const INK = "#241726";
export const SKIN = "#ffe2c2";
const WHITE = "#ffffff";
const MOUTH = "#5a1e28";
const TONGUE = "#e86e78";
type C3 = [number, number, number];
const SH_SKIN: C3 = [0.96, 0.86, 0.84]; // measured shadow/lit ratio on skin heads
const SH_CLOTH: C3 = [0.64, 0.66, 0.74]; // torsos: lit side -> far side ~0.65
const SH_FELT: C3 = [0.62, 0.62, 0.7];

export type Build = "adult" | "stout" | "kid" | "tall" | "youth" | "broad" | "guardTall" | "farmer" | "small";
export type Outfit = {
  jacket: string; pants: string; boots: string; hat?: string | null; belt?: string | null; buttons?: string; rifle?: boolean;
  sash?: string; sword?: boolean; moustache?: string; skin?: string; head?: number; cap?: string; hair?: string; dress?: string;
  build?: Build;
};
type P2 = [number, number];

const rad = (d: number) => (d * Math.PI) / 180;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const mul = (c: string, m: C3) => {
  const n = parseInt(c.slice(1), 16);
  const ch = (v: number, k: number) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, "0");
  return `#${ch((n >> 16) & 255, m[0])}${ch((n >> 8) & 255, m[1])}${ch(n & 255, m[2])}`;
};
export const shade = (c: string, k: number) => mul(c, [k, k, k]);
export const mix = (a: string, b: string, t: number) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
};
/** deterministic per-character random in [0, 1) */
const rnd = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const rotPts = (pts: P2[], a: number, cx: number, cy: number): P2[] =>
  pts.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);
const rotAbout = (q: P2, a: number, c: P2): P2 => rotPts([q], a, c[0], c[1])[0];
const lerp2 = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** smooth curve from a through (near) k to b, as a polyline */
const curve = (a: P2, k: P2, b: P2, n = 10): P2[] => {
  const c: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2], out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    out.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]);
  }
  return out;
};

export const RIFLEMAN: Outfit = { jacket: "#357650", pants: "#3d4440", boots: INK, hat: "shako", belt: "#f1efe6", buttons: "#d9dde0", rifle: true };
export const OFFICER: Outfit = { ...RIFLEMAN, hat: "shako_tall", buttons: "#e8c45a", sash: "#c0353a", sword: true, moustache: "#4a3020", rifle: false, belt: null, build: "stout" };
export const KID: Outfit = { jacket: "#f08a2c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "cap", cap: "#e2453c", build: "kid" };
export const PARENT: Outfit = { jacket: "#7b5ac9", pants: "#3b3f52", boots: "#5a3b2a", hat: "hair", hair: "#5a3b2a" };
export const SKINS = [SKIN, "#f5c9a0", "#ecd0b6", "#c99067"];

export const soldier = (v = 0, extra: Partial<Outfit> = {}): Outfit => {
  const o: Outfit = { ...RIFLEMAN, skin: SKINS[v % 4] };
  if (v % 4 === 1) o.moustache = "#4a3426";
  if (v % 4 === 3) o.moustache = "#2a201a";
  return { ...o, ...extra };
};

export const townsfolk = (v = 0): Outfit => {
  const coats = ["#3f6fb5", "#8c3b4a", "#5d7a3a", "#b5653f", "#2f5f6a", "#7b5ac9"];
  const o: Outfit = { jacket: coats[v % 6], pants: "#3b3f52", boots: "#4a3426", skin: SKINS[v % 4] };
  return v % 2 ? { ...o, hat: "bonnet", dress: ["#d9a441", "#c25a7a", "#5a8fc2"][v % 3] } : { ...o, hat: "tophat" };
};

export class Pen {
  g: CanvasRenderingContext2D;
  ol = 12;
  /** [angle, cx, cy] rotation about (cx, cy), optional post-translation [.., dx, dy] */
  rot: number[] | null = null;
  constructor(g: CanvasRenderingContext2D) { this.g = g; }
  P(x: number, y: number): P2 {
    if (!this.rot) return [x, y];
    const r = this.rot, a = r[0], cx = r[1], cy = r[2], dx = r.length > 3 ? r[3] : 0, dy = r.length > 4 ? r[4] : 0, c = Math.cos(a), s = Math.sin(a);
    return [cx + (x - cx) * c - (y - cy) * s + dx, cy + (x - cx) * s + (y - cy) * c + dy];
  }
  path(pts: P2[], close: boolean) {
    const g = this.g;
    g.beginPath();
    pts.forEach((p, i) => { const [x, y] = this.P(p[0], p[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    if (close) g.closePath();
  }
  /** filled shape with an ink outline; fill=null draws the outline only */
  poly(pts: P2[], fill: string | null, ol?: number) {
    const g = this.g, w = ol ?? this.ol;
    this.path(pts, true);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke(); }
  }
  ell(cx: number, cy: number, rx: number, ry: number, fill: string | null, ol?: number, a0 = 0, a1 = 360, rot = 0) {
    this.poly(ellPts(cx, cy, rx, ry, a0, a1, rot), fill, ol);
  }
  /** thick round-capped limb with an ink rim (effects, rope) */
  line(pts: P2[], fill: string, w: number, ink = true) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    if (ink) { this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * this.ol * 0.9; g.stroke(); }
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  stroke(pts: P2[], w: number, fill = INK) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w: number, fill = INK) {
    const pts: P2[] = [];
    for (let i = 0; i <= 24; i++) pts.push([cx + rx * Math.cos(rad(a0 + ((a1 - a0) * i) / 24)), cy + ry * Math.sin(rad(a0 + ((a1 - a0) * i) / 24))]);
    this.stroke(pts, w, fill);
  }
  dot(cx: number, cy: number, r: number, fill = INK) {
    const [x, y] = this.P(cx, cy);
    this.g.beginPath(); this.g.arc(x, y, r, 0, Math.PI * 2); this.g.fillStyle = fill; this.g.fill();
  }
  /** draw with a closed shape as clip */
  clip(pts: P2[], fn: () => void) { const g = this.g; g.save(); this.path(pts, true); g.clip(); fn(); g.restore(); }
  /** flat fill + soft crescent on the side away from the light (light = canvas angle the light comes FROM).
   *  Radial ramp centred `shift` R toward the light: flat out to ~0.6 R on the far side, full shadow by ~0.8 R. */
  shadedFill(pts: P2[], base: string, shadow: string, light: number, R: number, shift = 0.45, r0 = 1.05, r1 = 1.25) {
    const g = this.g, n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const [gx, gy] = this.P(cx + Math.cos(light) * shift * R, cy + Math.sin(light) * shift * R);
    const gr = g.createRadialGradient(gx, gy, 0, gx, gy, r1 * R);
    gr.addColorStop(0, base); gr.addColorStop(r0 / r1, base); gr.addColorStop(1, shadow);
    this.path(pts, true); g.fillStyle = gr; g.fill();
  }
  /** broad gradient across a shape along the light: lit edge = base, far edge = shadow (torsos, coats) */
  gradFill(pts: P2[], base: string, shadow: string, light: number, flat = 0.22) {
    const g = this.g, dx = Math.cos(light), dy = Math.sin(light), n = pts.length;
    let cx = 0, cy = 0, lo = Infinity, hi = -Infinity;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; const d = x * dx + y * dy; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    const dc = cx * dx + cy * dy;
    const [ax, ay] = this.P(cx + dx * (hi - dc), cy + dy * (hi - dc)), [bx, by] = this.P(cx + dx * (lo - dc), cy + dy * (lo - dc));
    const gr = g.createLinearGradient(ax, ay, bx, by);
    gr.addColorStop(0, base); gr.addColorStop(flat, base); gr.addColorStop(1, shadow);
    this.path(pts, true); g.fillStyle = gr; g.fill();
  }
  /** thick-thin ink ring: w(θ) = w0 (1 + k cos(θ − thick)), θ from the contour centroid (canvas angles) */
  inkRing(pts: P2[], w0: number, thick: number, k = 0.45, col = INK) {
    const n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const out: P2[] = [], inn: P2[] = [];
    pts.forEach((q, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
      let nx = b[1] - a[1], ny = a[0] - b[0]; // outward normal for clockwise-on-screen contours
      const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const h = 0.5 * w0 * (1 + k * Math.cos(Math.atan2(q[1] - cy, q[0] - cx) - thick));
      out.push([q[0] + nx * h, q[1] + ny * h]); inn.push([q[0] - nx * h, q[1] - ny * h]);
    });
    const g = this.g;
    const trace = (r: P2[]) => { r.forEach(([x0, y0], i) => { const [x, y] = this.P(x0, y0); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); };
    g.beginPath(); trace(out); trace(inn.reverse());
    g.fillStyle = col; g.fill("evenodd");
  }
  /** flat strap with a thin ink rim (cross belts, sash, rifle, handles) */
  band(pts: P2[], fill: string, w: number, rim: number, cap: CanvasLineCap = "butt") {
    const g = this.g; g.lineCap = cap; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * rim; g.stroke();
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
    g.lineCap = "round";
  }
}

const ellPts = (cx: number, cy: number, rx: number, ry: number, a0 = 0, a1 = 360, rot = 0, n = 48): P2[] => {
  const r = rad(rot), pts: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = rad(a0 + ((a1 - a0) * i) / n), x = rx * Math.cos(a), y = ry * Math.sin(a);
    pts.push([cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]);
  }
  return pts;
};

const rrect = (x0: number, y0: number, x1: number, y1: number, r: number, n = 8): P2[] => {
  const pts: P2[] = [];
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]])
    for (let i = 0; i <= n; i++) pts.push([cx + r * Math.cos(rad(a + (90 * i) / n)), cy + r * Math.sin(rad(a + (90 * i) / n))]);
  return pts;
};

/** tapered stroke, thick end at a: brows, moustache halves */
const taper = (p: Pen, a: P2, b: P2, wa: number, wb: number, col = INK) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  p.poly([[a[0] + nx * wa / 2, a[1] + ny * wa / 2], [b[0] + nx * wb / 2, b[1] + ny * wb / 2],
    [b[0] - nx * wb / 2, b[1] - ny * wb / 2], [a[0] - nx * wa / 2, a[1] - ny * wa / 2]], col, 0);
  p.dot(a[0], a[1], wa / 2, col); p.dot(b[0], b[1], wb / 2, col);
};

// ---------------- contours ----------------
export type Blob = { a: number; b: number; nTop: number; nBot: number; egg: number; asym: number; rot: number; noise: number; seed: number };

/** superellipse "bean": separate crown / jaw exponents, egg taper (neg = narrower chin), one-side bulge, soft noise.
 *  Points run right -> down -> left -> up (clockwise on screen). */
export const blobPts = (cx: number, cy: number, B: Blob, n = 72): P2[] => {
  const ph = [rnd(B.seed, 11), rnd(B.seed, 12), rnd(B.seed, 13)].map((v) => v * Math.PI * 2);
  const pts: P2[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = 2 / (s < 0 ? B.nTop : B.nBot);
    let X = Math.sign(c) * Math.abs(c) ** e;
    const Y = Math.sign(s) * Math.abs(s) ** e;
    X *= (1 + B.egg * Y) * (1 + B.asym * Math.sign(X));
    const r = 1 + B.noise * (Math.cos(2 * t + ph[0]) + 0.7 * Math.cos(3 * t + ph[1]) + 0.5 * Math.cos(4 * t + ph[2]));
    const x = B.a * X * r, y = B.b * Y * r;
    pts.push([cx + x * Math.cos(B.rot) - y * Math.sin(B.rot), cy + x * Math.sin(B.rot) + y * Math.cos(B.rot)]);
  }
  return pts;
};

/** measured head: H/W 0.94, slightly pointed crown (1.75), fuller jaw (2.3), chin taper -0.12, 8 % bulge to the facing side */
export const headBlob = (seed: number, a = 118, facing = 0): Blob => ({
  a, b: a * (0.94 + 0.08 * (rnd(seed, 1) - 0.5)),
  nTop: 1.75 + 0.3 * (rnd(seed, 2) - 0.5), nBot: 2.3 + 0.3 * (rnd(seed, 3) - 0.5),
  egg: -0.12 + 0.06 * (rnd(seed, 4) - 0.5),
  asym: (0.06 + 0.04 * rnd(seed, 5)) * (facing || (rnd(seed, 6) < 0.5 ? -1 : 1)),
  rot: rad(8 * (rnd(seed, 7) - 0.5)), noise: 0.008, seed,
});

/** thickest outline direction: away from the light, pulled toward the ground (64 deg measured for upper-left light) */
export const thickAngle = (light: number) => Math.atan2(-Math.sin(light) + 0.8, -Math.cos(light));
const DEF_LIGHT = rad(-120);

// ---------------- faces ----------------
export type Expr = "neutral" | "stern" | "grin" | "laugh" | "whistle" | "nervous" | "shock" | "relief" | "relief_open" | "dazed"
  | "pained" | "smile" | "smile_closed" | "lick" | "solemn" | "alarmed" | "focused" | "earnest";
type EyeK = "dot" | "small" | "lid" | "slit" | "happy" | "dash" | "squeeze" | "shock" | "shockHalf" | "spiral";
type MouthK = "dash" | "frown" | "smirk" | "smile" | "smileWide" | "grin" | "laugh" | "o" | "O" | "wave" | "teeth" | "lick";
/** eyes [back, front], brows [inner, outer] offsets in u (+ = down), mouth kind */
const FACE: Record<Expr, { eye: [EyeK, EyeK]; brow: [number, number]; mouth: MouthK }> = {
  neutral: { eye: ["lid", "lid"], brow: [0, -1], mouth: "dash" },
  stern: { eye: ["lid", "lid"], brow: [3, -2], mouth: "frown" },
  grin: { eye: ["happy", "happy"], brow: [-3, -3], mouth: "grin" },
  laugh: { eye: ["squeeze", "squeeze"], brow: [-4, -4], mouth: "laugh" },
  whistle: { eye: ["dash", "dash"], brow: [-2, -4], mouth: "o" },
  nervous: { eye: ["small", "small"], brow: [-3, 2], mouth: "wave" },
  shock: { eye: ["shock", "shock"], brow: [-7, -6], mouth: "O" },
  relief: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "smileWide" },
  relief_open: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "grin" },
  dazed: { eye: ["spiral", "spiral"], brow: [-3, 2], mouth: "wave" },
  pained: { eye: ["squeeze", "lid"], brow: [-3, 2], mouth: "teeth" },
  smile: { eye: ["dot", "dot"], brow: [0, -1], mouth: "smirk" },
  smile_closed: { eye: ["happy", "happy"], brow: [0, -1], mouth: "smile" },
  lick: { eye: ["dot", "dot"], brow: [0, -1], mouth: "lick" },
  solemn: { eye: ["lid", "lid"], brow: [-4, -2], mouth: "dash" }, // young emperor: curious, never smiles
  alarmed: { eye: ["shock", "shock"], brow: [-7, -4], mouth: "o" }, // farmer witness
  focused: { eye: ["slit", "slit"], brow: [3, 1], mouth: "dash" }, // bronze founder at work
  earnest: { eye: ["dot", "dot"], brow: [-4, 1], mouth: "smile" }, // telling / listening
};
const halfLid = (k: EyeK): EyeK => (k === "dot" || k === "small" ? "lid" : k === "lid" ? "slit" : k === "shock" ? "shockHalf" : k);
const eyeKind = (k: EyeK, lid: number): EyeK =>
  lid >= 1 && k !== "happy" && k !== "squeeze" && k !== "spiral" ? "dash" : lid > 0 ? halfLid(k) : k;
const lidOf = (b: boolean | number | undefined) => (b === true ? 1 : Number(b) || 0);

const eye = (p: Pen, kind: EyeK, x: number, ey: number, u: number, side: number, look: number, skin: string) => {
  const lx = x + look * 3 * u, lw = 3.8 * u;
  switch (kind) {
    case "dot": p.ell(lx, ey, 3.8 * u, 5.5 * u, INK, 0); break;
    case "small": p.ell(lx, ey, 3 * u, 4.4 * u, INK, 0); break;
    case "lid": p.ell(lx, ey - u, 7 * u, 6 * u, INK, 0, 0, 180); p.stroke([[x - 9 * u, ey - u], [x + 9 * u, ey - u]], lw); break;
    case "slit": p.ell(lx, ey, 7 * u, 2.6 * u, INK, 0, 0, 180); p.stroke([[x - 9 * u, ey], [x + 9 * u, ey]], lw); break;
    case "happy": p.arc(x, ey + 3 * u, 8 * u, 6 * u, 200, 340, lw); break;
    case "dash": p.stroke([[x - 8.5 * u, ey], [x + 8.5 * u, ey]], lw); break;
    case "squeeze": p.stroke([[x + 6 * u * side, ey - 5 * u], [x - 6 * u * side, ey], [x + 6 * u * side, ey + 5 * u]], lw); break;
    case "shock": case "shockHalf":
      p.ell(x, ey, 11 * u, 11 * u, WHITE, 2.6 * u); p.dot(lx - side * 1.5 * u, ey + 1.5 * u, 3 * u);
      if (kind === "shockHalf") { p.ell(x, ey, 11 * u, 11 * u, skin, 0, 180, 360); p.stroke([[x - 11 * u, ey], [x + 11 * u, ey]], 2.6 * u); }
      break;
    default: {
      const s: P2[] = [];
      for (let t = 1; t < 15; t++) s.push([x + Math.cos(t * 0.9) * t * 0.55 * u, ey + Math.sin(t * 0.9) * t * 0.55 * u]);
      p.stroke(s, 2.4 * u);
    }
  }
};

/** open "D" mouth with a white teeth band (+ tongue) */
const dmouth = (p: Pen, mx: number, y: number, rx: number, ry: number, u: number, tongue = false) => {
  p.ell(mx, y, rx, ry, MOUTH, 0, 0, 180);
  p.clip([[mx - rx, y], [mx + rx, y], [mx + rx, y + 3 * u], [mx - rx, y + 3 * u]], () => p.ell(mx, y, rx, ry, WHITE, 0, 0, 180));
  if (tongue) p.ell(mx + 2 * u, y + 0.62 * ry, 0.4 * rx, 0.28 * ry, TONGUE, 0);
  p.ell(mx, y, rx, ry, null, 3 * u, 0, 180);
};

const mouth = (p: Pen, kind: MouthK, mx: number, my: number, u: number, k = 1) => {
  const mw = 4 * u;
  switch (kind) {
    case "dash": p.stroke([[mx - 5.5 * u * k, my], [mx + 5.5 * u * k, my - 0.8 * u]], mw); break;
    case "frown": p.arc(mx, my + 3 * u, 6.5 * u * k, 3.5 * u, 200, 340, mw); break;
    case "smirk": p.arc(mx + u, my - 3 * u, 7 * u * k, 4 * u, 10, 150, mw); break;
    case "smile": p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); break;
    case "smileWide": p.arc(mx, my - 4 * u, 11 * u * k, 6 * u, 15, 165, mw); break;
    case "grin": dmouth(p, mx, my - u, 12 * u * k, 8 * u, u); break;
    case "laugh": dmouth(p, mx, my, 16 * u * k, 11 * u, u, true); break;
    case "o": p.ell(mx + 4 * u, my, 3.5 * u, 4 * u, MOUTH, 2.8 * u); break;
    case "O": p.ell(mx, my + 2 * u, 9 * u * k, 11 * u, MOUTH, 3.2 * u); break;
    case "wave": { const s: P2[] = []; for (let i = 0; i <= 12; i++) s.push([mx - 9 * u * k + i * 1.5 * u * k, my + 1.5 * u * Math.sin(i * 1.3)]); p.stroke(s, 3 * u); break; }
    case "teeth":
      p.poly([[mx - 12 * u * k, my - 4 * u], [mx + 12 * u * k, my - 4 * u], [mx + 11 * u * k, my + 4 * u], [mx - 11 * u * k, my + 4 * u]], WHITE, 3 * u);
      for (const j of [-1, 0, 1]) p.stroke([[mx + j * 6 * u * k, my - 4 * u], [mx + j * 6 * u * k, my + 4 * u]], 1.5 * u);
      break;
    case "lick": p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); p.ell(mx + 6 * u * k, my + 3 * u, 3.6 * u, 4.6 * u, TONGUE, 2.4 * u); break;
  }
};

/** face v2 (front / 3-4). u = 1 % of the head path width W. Eyes 26u apart on the centre line, brows 20u up, mouth 20u
 *  down, everything slid toward the facing side. No blush, no catchlights. */
const faceFront = (p: Pen, cx: number, cy: number, W: number, expr: Expr, facing: number, look: number, lid: number, brim: boolean,
  skin: string, moustache?: string, stout = false, yaw = 0, pitchSin = 0) => {
  const u = W / 100, F = FACE[expr], fx = cx + 7 * u * facing, turn = clamp(yaw, -1, 1), at = Math.abs(turn);
  const near = Math.sign(turn || facing || 1);
  const ex = (F.eye[0] === "shock" ? 12 : 13) * u, ey = cy;
  const vK = clamp(1 - 0.25 * pitchSin, 0.72, 1.18); // pitch foreshortens the face vertically
  for (const side of [-1, 1]) {
    // turning: far eye compresses toward the nose line and shrinks, near eye stays wide
    const comp = side === near ? 1 - 0.16 * at : 1 - 0.58 * at;
    const x = fx + turn * 4 * u + side * ex * comp;
    const kind = eyeKind(F.eye[(Math.abs(facing) > 0.25 ? side === Math.sign(facing) : side > 0) ? 1 : 0], lid);
    eye(p, kind, x, ey, u * (side === near ? 1 : 1 - 0.28 * at), side, look, skin);
    const [dI, dO] = F.brow, by = ey - (brim ? 17 : 20) * u * vK, bw = 8.5 * u * comp;
    if (kind === "shock" || kind === "shockHalf") p.arc(x, by - 6 * u, 9 * u * comp, 3 * u, 200, 340, 4 * u);
    else taper(p, [x - side * bw, by + dI * u], [x + side * bw, by + dO * u], 5 * u, 2.5 * u);
  }
  if (at > 0.3) { // nose bridge + tip swings out on the turning side
    const nx = fx + turn * 17 * u;
    p.stroke([[nx - turn * 3 * u, cy + 3 * u], [nx, cy + 9 * u * vK], [nx - turn * 4.5 * u, cy + 11.5 * u * vK]], 2.8 * u);
  }
  const mx = cx + 8 * u * facing + turn * 5 * u, my = cy + 20 * u * vK;
  mouth(p, F.mouth, mx, my, u, 1 - 0.3 * at);
  if (moustache) for (const s of [-1, 1]) {
    const lenK = s === near ? 1 + 0.05 * at : 1 - 0.48 * at;
    taper(p, [mx + s * 1.5 * u, cy + 12.5 * u * vK],
      [mx + s * (stout ? 19 : 15) * u * lenK, cy + (stout ? 10.5 : 15) * u * vK], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
  }
  if (expr === "nervous") p.ell(cx + 40 * u * (facing || 1), cy - 22 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};

/** profile face (facing screen-right): one eye, brow, nose tick, mouth near the front edge; no skin bump nose, no ear */
const faceSide = (p: Pen, hx: number, hy: number, W: number, expr: Expr, lid: number, brim: boolean, skin: string, moustache?: string, stout = false, turn = 0) => {
  const u = W / 100, F = FACE[expr], ex = hx + (27 - 13 * clamp(turn, 0, 1)) * u, ey = hy;
  const kind = eyeKind(F.eye[1], lid);
  eye(p, kind, ex, ey, u, 1, 0.6, skin);
  if (turn > 0.4) eye(p, kind, ex - 23 * u * turn, ey, u * 0.8, -1, 0.6, skin); // far eye appears turning to camera
  const by = ey - (brim ? 17 : 20) * u, [dI, dO] = F.brow;
  if (kind === "shock" || kind === "shockHalf") p.arc(ex, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u);
  else taper(p, [ex + 8 * u, by + dI * u], [ex - 7 * u, by - u + dO * u], 5 * u, 2.5 * u);
  const noseK = 1 - 0.35 * clamp(turn, 0, 1);
  p.stroke([[hx + 44 * u * noseK, hy + 4 * u], [hx + 47.5 * u * noseK, hy + 9 * u], [hx + 43 * u * noseK, hy + 10 * u]], 3 * u);
  mouth(p, F.mouth, hx + (33 - 10 * clamp(turn, 0, 1)) * u, hy + 21 * u, u, 0.62);
  if (moustache) taper(p, [hx + 41 * u, hy + 13.5 * u], [hx + 25 * u, hy + (stout ? 11.5 : 16) * u], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
  if (expr === "nervous") p.ell(hx - 30 * u, hy - 24 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};

// ---------------- hats ----------------
const BONNET = "#e9cf8f", BONNET_BRIM = "#d6b46a";
/** parts of a hat that sit behind the head (bonnet) */
const hatBehind = (p: Pen, o: Outfit, H: Blob, cx: number, hc: number, light: number, thick: number, ow: number, side: boolean, yaw = 0) => {
  if (o.hat !== "bonnet") return;
  const bb = blobPts(cx + yaw * 8 * (H.a / 50) - (side ? 12 : 0) * (H.a / 50), hc - 0.07 * 2 * H.b, { ...H, a: H.a * 1.17, b: H.b * 1.13, asym: 0, egg: 0.04, seed: H.seed + 3 });
  p.shadedFill(bb, BONNET, mul(BONNET, SH_CLOTH), light, H.a * 1.17);
  p.inkRing(bb, ow * 0.85, thick);
};

const hatOn = (p: Pen, o: Outfit, hp: P2[], H: Blob, cx: number, hc: number, light: number, seed: number, facing: number, side: boolean, yaw = 0) => {
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, crown = hc - H.b, ow = 0.85 * 5 * u;
  const a = H.rot + rad(4 * (rnd(seed, 20) - 0.5)); // tilt with the head, +-2 deg extra
  const R = (pts: P2[]) => rotPts(pts, a, cx, hc);
  const sag = (yb: number, wb: number): P2[] => {
    const base: P2[] = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; base.push([cx + wb * (2 * t - 1), yb + 3 * u * (1 - (2 * t - 1) ** 2)]); }
    return base;
  };
  if (o.hat === "shako" || o.hat === "shako_tall") {
    const tall = o.hat === "shako_tall", yb = crown + 0.25 * HH, ht = (tall ? 0.66 : 0.56) * HH, wb = 46 * u, wt = 52 * u;
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, "#3a3d47", "#24262d", light, wt, 0.4);
    if (tall) p.clip(body, () => p.band(R([[cx - wt - 5 * u, yb - ht + 0.07 * HH], [cx + wt + 5 * u, yb - ht + 0.07 * HH]]), "#e8c45a", 0.06 * HH, 1.5 * u));
    p.poly(body, null, ow);
    const deg = (a * 180) / Math.PI;
    if (side) {
      p.poly(R([[cx + 36 * u, yb - 1 * u], [cx + 60 * u, yb + 8 * u], [cx + 34 * u, yb + 6 * u]]), "#16171b", 2.5 * u);
      const [tx, ty] = R([[cx + 24 * u, yb - ht - 6 * u]])[0];
      p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u);
    } else {
      const [px, py] = R([[cx + (3 * facing + 11 * yaw) * u, yb + 3 * u]])[0];
      p.ell(px, py, 34 * u * (1 - 0.14 * Math.abs(yaw)), 0.045 * HH, "#16171b", 2.5 * u, 0, 180, deg); // peak follows the turn
      const [bx, by] = R([[cx, yb - 0.45 * ht]])[0];
      p.ell(bx, by, 7 * u, 6 * u, tall ? "#e8c45a" : "#c9ccd2", 2 * u, 0, 360, deg); // badge plate
      p.arc(bx, by, 3.5 * u, 2.8 * u, 200, 500, 1.6 * u);
      const [tx, ty] = R([[cx, yb - ht - 6 * u]])[0];
      p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u); // green tuft
    }
  } else if (o.hat === "cap" || o.hat === "hair") {
    const cut = crown + (o.hat === "cap" ? 0.3 : 0.42) * HH;
    const keep = (x: number, y: number) => y < cut || (side && o.hat === "hair" && x < cx - 6 * u && y < hc + 0.42 * H.b);
    // start the arc at the first kept point after a dropped one, so the kept run is contiguous and the cut closes it
    const n = hp.length, startIdx = Math.max(0, hp.findIndex(([x, y], i) => keep(x, y) && !keep(hp[(i + n - 1) % n][0], hp[(i + n - 1) % n][1])));
    const arc = [...hp.slice(startIdx), ...hp.slice(0, startIdx)].filter(([x, y]) => keep(x, y))
      .map(([x, y]) => [cx + (x - cx) * 1.03, hc + (y - hc) * 1.03] as P2);
    if (arc.length < 3) return;
    if (o.hat === "hair") { // scalloped lower edge
      const [x0, y0] = arc[arc.length - 1], [x1, y1] = arc[0];
      for (let i = 1; i < 6; i++) arc.push([x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6 + (i % 2 ? 4 * u : 0)]);
    }
    const col = o.hat === "cap" ? o.cap! : o.hair!;
    p.shadedFill(arc, col, mul(col, SH_FELT), light, H.a, 0.35);
    p.poly(arc, null, ow);
    if (o.hat === "hair") {
      const s = side ? -1 : facing || 1;
      p.stroke([[cx + s * 10 * u, cut - 30 * u], [cx + s * 2 * u, cut - 12 * u]], 1.2 * u);
    }
    if (o.hat === "cap") {
      const deg = (a * 180) / Math.PI;
      if (side) p.poly(R([[cx + 40 * u, cut - 2 * u], [cx + 74 * u, cut + 4 * u], [cx + 40 * u, cut + 6 * u]]), shade(col, 0.8), ow);
      else {
        const s = clamp(facing + yaw, -1, 1) || (rnd(seed, 21) < 0.5 ? -1 : 1),
          [px, py] = R([[cx + s * 11 * u, cut - 4 * u]])[0];
        p.ell(px, py, 29 * u * (1 - 0.16 * Math.abs(s)), 0.03 * HH, shade(col, 0.8), ow, 0, 180, deg); // peak above the brows, swings with yaw
      }
    }
  } else if (o.hat === "tophat") {
    const yb = crown + 0.22 * HH, ht = 0.8 * HH, wb = 0.31 * W, wt = 0.33 * W, col = "#2e2a36";
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, col, mul(col, SH_FELT), light, wt, 0.4);
    p.clip(body, () => p.band(R([[cx - wt - 4 * u, yb - 0.13 * HH], [cx + wt + 4 * u, yb - 0.13 * HH]]), shade(o.jacket, 0.9), 0.14 * HH, 0.8 * u));
    p.poly(body, null, ow);
    const [bx, by] = R([[cx + yaw * 7 * u, yb + 1 * u]])[0];
    p.ell(bx, by, 0.45 * W * (1 - 0.08 * Math.abs(yaw)), 0.05 * HH, "#1d1b22", ow, 0, 360, (a * 180) / Math.PI);
  } else if (o.hat === "bonnet") {
    const [bx, by] = R([[cx + (side ? 6 * u : yaw * 8 * u), crown + 0.16 * HH]])[0];
    p.arc(bx, by, 0.5 * W, 0.2 * HH, 200, 340, 7 * u, BONNET_BRIM);
    p.arc(bx, by, 0.5 * W + 3.5 * u, 0.2 * HH + 3.5 * u, 200, 340, 1.2 * u);
    const cy = hc + H.b * 0.98;
    p.stroke([[cx - 14 * u, cy - 4 * u], [cx, cy + 2 * u], [cx + 14 * u, cy - 4 * u]], 2 * u, BONNET_BRIM);
  }
};

// ---------------- bodies ----------------
export type Arms = [P2[], P2[]];
/** held prop; for the hammer the number is the strike 0 (raised) .. 1 (struck) */
export type Prop = null | "icecream" | "shako" | ["hammer", number];

const BUILD: Record<Build, { a: number; torso: number; legs: number; tw: number }> = {
  adult: { a: 118, torso: 1.1, legs: 1.4, tw: 0.8 },
  stout: { a: 118, torso: 1.15, legs: 1.32, tw: 0.92 },
  kid: { a: 112, torso: 0.85, legs: 1.0, tw: 0.72 },
  // Zhang Heng cast builds (rig-details): tall lean hero, young emperor, broad founder,
  // tallest guard, shorter farmer, small servant girl. cast.ts BU mirrors these exactly.
  tall: { a: 104, torso: 1.18, legs: 1.55, tw: 0.75 },
  youth: { a: 114, torso: 0.98, legs: 1.18, tw: 0.84 },
  broad: { a: 125, torso: 1.0, legs: 1.05, tw: 1.18 },
  guardTall: { a: 110, torso: 1.12, legs: 1.62, tw: 0.88 },
  farmer: { a: 112, torso: 1.02, legs: 1.28, tw: 0.86 },
  small: { a: 102, torso: 0.8, legs: 0.95, tw: 0.7 },
};

export type FrontOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stroll" | "stand" | "sit" | "fall"; look?: number; blink?: boolean | number; lift?: number;
  prop?: Prop; tilt?: number; headTilt?: number; wave?: number;
  /** canvas angle the key light comes FROM (painted crescent + thick outline side) */
  light?: number; facing?: -1 | 0 | 1; seed?: number;
  /** waist bend in degrees (+ = bow/lean forward, - = lean back); combined with tilt. Rotates the upper body about
   *  the hips, squashes it toward the hips (head/shoulders lower), shifts the hips back and scales the upper body
   *  slightly toward the viewer. Default 0. */
  bend?: number;
  /** bow-only extra forward pitch 0..1 (v6.1 fix09): render squash/head-drop
   *  gehra karta hai baghair global bend badle (front card par bend sirf
   *  squash+roll tha, bow side-lean parhta tha). cast.ts make() mirror. */
  bowK?: number;
  /** messenger gallop 0..1 (v7 agent05 B): cast cloak overlay card ki
   *  standing legs dhakta hai, asal tangen 3D rider legs hain (env). */
  rideK?: number;
  /** neck turn -1..1 (sign = screen direction the face turns to): face features slide, head blob foreshortens and
   *  its asymmetry/look follow. Default 0. */
  neckYaw?: number;
  /** neck pitch in degrees (+ = look down / chin tuck, - = look up); head pivots at the neck base, not the chin.
   *  Default 0. */
  neckPitch?: number;
  /** carry 0..1: BOTH arms bend forward, elbows out, hands together at waist (low) rising to chest (1).
   *  Shortcut for holdL=holdR=carry. An explicit reach/wave on one side overrides ONLY that side's
   *  carry-derived hold (the other arm keeps holding) — carry+reach/wave/write/point all render. */
  carry?: number;
  /** per-side carry 0..1 (elbow out, hand at waist->chest). Explicit hold{side} wins over
   *  reach/wave on that side; unset sides fall back to `carry`. */
  holdL?: number; holdR?: number;
  /** right-arm reach -1..1: + reaches out/up to screen-right, - reaches across the body. Default 0. */
  reach?: number;
  /** left-arm reach -1..1, mirror of `reach`: + out/up to screen-left, - across the body. Default 0. */
  reachL?: number;
  /** left raised-arm wave -1..1; omitted = arm down (same rule as `wave`). */
  waveL?: number;
  /** held-prop wrist roll in degrees, added to the hand bone's forearm delta (cast.ts):
   *  hammer strike, crucible/tea pour, hoe swing, brush dip read from this. */
  propTiltL?: number; propTiltR?: number;
  /** tremor amplitude 0..1 (quake/shock/strain). Applied by the card renderer
   *  (characters3d) as deterministic tilt/bob jitter, not drawn into the texture. */
  shake?: number;
  /** standing weight-shift stepping 0..1: even in mode "stand" the feet alternately
   *  lift in small steps (phase-driven). 0 = planted (bow/hold beats only). */
  stance?: number;
  /** instantaneous arm counter-swing -1..1 (+ right arm forward). When present it is
   *  used INSTEAD of deriving swing from phase, so carry can damp it (rig.ts). */
  swing?: number;
  /** fat 0..1: wider torso/dress, slightly wider head, thicker limbs/hands. Default 0 = locked cast proportions. */
  fat?: number;
  /** walk arm-swing multiplier (1 = default swing, 0 = arms still). Default 1. Ignored when `swing` is set. */
  armSwing?: number;
  /** walk stride multiplier (1 = default lift/foot excursion/knee flex). Default 1. */
  stride?: number;
  /** cast.ts prop states, switched by activity: founder hammer vs two-hand crucible pour. */
  founderTool?: "hammer" | "crucible";
  /** apprentice basket in hands vs set down (bellows work). */
  apprenticeProp?: "basket" | "none";
  /** teapot stream 0..1 (0 = no stream, 1 = full pour). Default 1 (legacy sheet). */
  teaStream?: number;
  /** hoe 1 = resting on shoulder (legacy drawing), 0 = working the ground. Default 1. */
  hoeRest?: number;
};

const footStroke = (p: Pen, a: P2, b: P2, w: number, col: string) => {
  if (col !== INK) p.stroke([a, b], w + 3, INK);
  p.stroke([a, b], w, col);
};

/** Tapered, volume-shaded limb through joint points (same anchors, fatter read):
 *  upper segment thick, forearm/shin thinner, a lit ridge offset toward the light
 *  and a shadow ridge away from it, so stick limbs stop reading as flat wire. */
const limb = (p: Pen, pts: P2[], w: number, col: string, light: number, taperK = 0.82) => {
  const dx = Math.cos(light), dy = Math.sin(light);
  const off = (k: number): P2[] => pts.map(([x, y]) => [x + dx * w * k, y + dy * w * k] as P2);
  const seg = (a: P2[], wa: number, wb: number, c: string) => {
    for (let i = 0; i + 1 < a.length; i++) {
      const t = a.length > 2 ? i / (a.length - 2) : 0;
      p.stroke([a[i], a[i + 1]], wa + (wb - wa) * t, c);
    }
    for (let i = 1; i + 1 < a.length; i++) p.dot(a[i][0], a[i][1], (wa + (wb - wa) * (i / (a.length - 1))) / 2, c);
  };
  seg(off(-0.16), w * 0.92, w * taperK * 0.92, shade(col, 0.8)); // shadow underside
  seg(pts, w, w * taperK, col);
  seg(off(0.27), w * 0.3, w * 0.24, mix(col, WHITE, 0.24)); // lit ridge
};

export const bodyFront = (p: Pen, o: Outfit, opts: FrontOpts) => {
  const { phase = 0, expr = "neutral", mode = "march", look = 0, blink = false, lift = 60, prop = null, tilt = 0, headTilt = 0, wave, waveL,
    light = DEF_LIGHT, facing = 0, seed = 1, bend = 0, neckYaw = 0, neckPitch = 0, carry = 0, reach = 0, reachL = 0, fat = 0,
    armSwing = 1, stride = 1, stance = 0, swing, holdL, holdR, propTiltR = 0 } = opts;
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
  const fatK = clamp(fat, 0, 1), carryK = clamp(carry, 0, 1), reachK = clamp(reach, -1, 1), reachLK = clamp(reachL, -1, 1);
  const stanceK = clamp(stance, 0, 1);
  // per-side holds: explicit hold{side} wins; unset side falls back to carry (shortcut)
  const holdLK = clamp(holdL ?? carryK, 0, 1), holdRK = clamp(holdR ?? carryK, 0, 1);
  const yaw = clamp(neckYaw, -1, 1), pitch = clamp(neckPitch, -45, 45), bendK = clamp(bend, -60, 60);
  const swingK = clamp(armSwing, 0, 2.5), strideK = clamp(stride, 0, 2.5);
  // bend: forward bow brings the upper body toward the viewer (slightly larger); lean-back shrinks it
  // v7 agent07 3a: bow par effective pitch +26deg (squash official 0.567),
  // viewer 0.07->0.13 (kandhay viewer ki taraf), cx shift bow par 20u->4u
  // (side-lean khatam, bowK=0 purana exact). cast.ts make() MIRROR lafz-ba-lafz.
  const bowK = clamp(opts.bowK ?? 0, 0, 1), bendEff = bendK + 32 * bowK;
  const bendSin = Math.sin(rad(bendEff)), viewerK = 1 + (0.07 + 0.06 * bowK) * bendSin;
  const H0 = headBlob(seed, Bd.a * (1 + 0.1 * fatK) * viewerK, facing);
  const baseB = H0.b / ((1 + 0.1 * fatK) * viewerK); // unfatted head half-height: body proportions never grow with fat
  const H: Blob = { ...H0, b: baseB * (1 + 0.04 * fatK) * viewerK };
  const W = 2 * H.a, HH = 2 * baseB, u = (2 * Bd.a) / 100;
  const tall = (1 + Bd.torso + Bd.legs) * HH, sole = 975;
  // body bob 5 % (march) / 3 % (stroll) of the height, lowest at contact (phase 0 and 0.5)
  const bob = mode === "march" ? 0.025 * tall * Math.cos(2 * two * phase) : mode === "stroll" ? 0.015 * tall * Math.cos(2 * two * phase)
    : mode === "stand" ? stanceK * 0.008 * tall * Math.cos(2 * two * phase) : 0; // stance stepping bob, nobody frozen
  const torsoBot = mode === "sit" ? sole - 0.2 * HH : sole - Bd.legs * HH + bob;
  const hipY = torsoBot - 0.12 * HH;
  // waist bend: upper body squashes toward the hip pivot (head/shoulders lower), hips shift back against the lean
  const squash = Math.cos(rad(bendEff)), cx0 = 300 - bendSin * (20 * (1 - bowK) + 4 * bowK) * u;
  const chin = hipY + (torsoBot - Bd.torso * HH - hipY) * squash;
  const hc = chin - H.b * (0.35 + 0.65 * squash), crown = hc - H.b;
  const thick = thickAngle(light), ow = 5 * u;
  const legCol = mix(o.pants, INK, 0.55), armCol = mix(o.jacket, INK, 0.5), footCol = o.boots;
  const legW = 5.8 * u * (1 + 0.55 * fatK), armW = 5.2 * u * (1 + 0.5 * fatK), handR = 5.5 * u * (1 + 0.25 * fatK),
    footW = 7.5 * u * (1 + 0.18 * fatK);
  /** two-bone leg hip->knee->ankle. IK knee pole: nearly straight in stance; in swing the pole
   *  rotates from outward to DOWN-and-slightly-in (knee flexes forward toward the viewer, shin
   *  folds back under the thigh) instead of bowing out sideways like a broken leg.
   *  flex 0..1 (swing amount), depth -1 back .. +1 front (shading + draw order). */
  const leg2 = (hip: P2, ank: P2, side: number, flex: number, depth = 0) => {
    const rest = Math.hypot(7 * u, sole - 4 * u - hipY), l1 = rest * 0.53, l2 = rest * 0.53;
    const dx = ank[0] - hip[0], dy = ank[1] - hip[1], d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.01);
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const ux = dx / (Math.hypot(dx, dy) || 1), uy = dy / (Math.hypot(dx, dy) || 1);
    let px = -uy, py = ux; if (px * side < 0) { px = -px; py = -py; }
    const f = clamp(flex, 0, 1);
    // pole direction blends outward-perp -> down/in as the knee flexes
    let qx = px * (1 - 0.8 * f) - side * 0.3 * f, qy = py * (1 - 0.8 * f) + 0.95 * f;
    const ql = Math.hypot(qx, qy) || 1; qx /= ql; qy /= ql;
    const pole = Math.min(h * (0.1 + 0.58 * f), 36 * u);
    const knee: P2 = [
      clamp(hip[0] + a * ux + pole * qx, Math.min(hip[0], ank[0]) - 17 * u, Math.max(hip[0], ank[0]) + 17 * u),
      clamp(hip[1] + a * uy + pole * qy, hip[1] + 12 * u, Math.max(hip[1] + 14 * u, ank[1] - 7 * u)),
    ];
    const col = mix(o.pants, INK, 0.56 - 0.13 * depth); // front leg lighter, back leg in shade
    limb(p, [hip, knee, ank], legW * (1 + 0.07 * depth), col, light, 0.8);
    return knee;
  };
  // ---- legs + feet (not rotated; feet stay planted while the hips shift with bend) ----
  p.rot = null;
  // v7 fix2 B (f1246): rideK (gallop) par card ki standing legs/feet
  // draw hi nahi — pehle cloak hem (cast y872) ke neeche sole (975) tak
  // shins/joote ghore ke pait ke neeche latakte thay. Asal tangen env
  // ki 3D rider legs hain; card par sirf cloak drape rehta hai.
  const rideK = clamp(opts.rideK ?? 0, 0, 1);
  if (rideK > 0.5) {
    // mounted: no card legs/feet (cloak hem in cast.ts covers the hip line)
  } else if (mode === "sit") {
    for (const side of [-1, 1]) {
      const h: P2 = [cx0 + side * 15 * u, hipY], k: P2 = [300 + side * 36 * u, hipY + 0.2 * HH], f: P2 = [300 + side * 44 * u, sole - 8 * u];
      limb(p, [h, k, f], legW, legCol, light, 0.8);
      footStroke(p, [f[0] - side * 2 * u, f[1]], [f[0] + side * 12 * u, f[1] - 5 * u], footW, footCol);
    }
  } else if (mode === "fall") {
    const legs: [P2, P2, P2][] = [
      [[cx0 - 15 * u, hipY], [300 - 46 * u, hipY + 0.5 * HH], [300 - 70 * u, hipY + 0.72 * HH]],
      [[cx0 + 15 * u, hipY], [300 + 50 * u, hipY + 0.45 * HH], [300 + 76 * u, hipY + 0.22 * HH]],
    ];
    legs.forEach(([h, k, f], i) => {
      limb(p, [h, k, f], legW, legCol, light, 0.8);
      footStroke(p, f, [f[0] + (i ? 14 : -14) * u, f[1] + (i ? -6 : 4) * u], footW, footCol);
    });
  } else {
    // walk cycle (march/stroll; stand = stride 0): swing foot lifts, knee flexes, foot pitches toe-up -> pointed -> plant.
    // Dress characters step too: thighs hide under the skirt, shins/feet show below the hem.
    // stance: standing weight-shift steps (small alternating foot lifts) so workers' feet never freeze
    const L = (mode === "march" ? lift * 1.25 * strideK : mode === "stroll" ? lift * 0.55 * strideK
      : mode === "stand" ? stanceK * 34 * Math.max(0.45, strideK) : 0) * (o.dress ? 0.75 : 1);
    const excursionK = mode === "stand" ? Math.max(strideK, stanceK) : strideK;
    // Gait (per leg, cyc 0 = toe-off, 0.5 = heel strike): swing foot travels BACK (splayed)
    // -> FRONT (toward centre/viewer) while lifted, stance foot travels front -> back planted.
    // (The old excursion sign ran the swing front->back: a moonwalk.) Foot pitch is continuous
    // all cycle: pointed at toe-off, dorsiflexed toe-up for swing clearance, heel-strike toe-up,
    // flat mid-stance, heel rises into the next toe-off. Back leg drawn first.
    type LegDraw = { side: number; hip: P2; ank: P2; flex: number; depth: number; toe: P2; heel: P2; fw: number };
    const draws: LegDraw[] = [];
    for (const [side, ph] of [[-1, 0], [1, 0.5]] as const) {
      const cyc = (((phase + ph) % 1) + 1) % 1, th = two * cyc, sn = Math.sin(th), cs = Math.cos(th);
      const swing = cyc < 0.5, s = swing ? cyc * 2 : (cyc - 0.5) * 2;
      // lift profile: brisk toe-off rise, peak just before mid-swing, gentle descent to contact
      const liftP = swing ? Math.max(0, Math.sin(Math.PI * s) * (1 + 0.2 * Math.cos(Math.PI * s))) / 1.05 : 0;
      const up = L * liftP;
      const depth = -cs * clamp(excursionK, 0, 1.2); // +1 foot front (contact), -1 foot back (toe-off)
      const pelvisDrop = 2.4 * u * clamp(L / 55, 0, 1) * (swing ? Math.sin(Math.PI * s) : 0); // swing-side hip drops
      const hip: P2 = [cx0 + side * (15 + 6 * fatK) * u, hipY + pelvisDrop];
      const fx = 300 + side * ((o.dress ? 13 : 22) + 8 * fatK) * u
        + side * cs * (o.dress ? 4.5 : 7.5) * u * excursionK * (L ? 1 : 0);
      const heelLift = 6 * u * Math.max(0, cs) ** 3 * clamp(excursionK, 0, 1.2) * (L ? 1 : 0);
      const fy = sole - 4 * u - up - heelLift;
      const flex = swing
        ? clamp(L / 52, 0, 1) * Math.sin(Math.PI * Math.pow(s, 0.85)) // knee folds early, extends before strike
        : 0.16 * Math.sin(Math.PI * Math.min(1, s * 1.35)) * clamp(L / 52, 0, 1); // loading-response give
      const pitchK = clamp(excursionK, 0, 1.2) * (L ? 1 : 0);
      const toeDy = (6.5 * cs - 3 * Math.max(0, sn)) * u * pitchK + (pitchK ? 0 : 0.5 * u);
      const footScale = (1 + 0.15 * depth) * (1 + 0.1 * fatK); // front foot nearer = bigger
      draws.push({ side, hip, ank: [fx, fy], flex, depth,
        heel: [fx - side * 3 * u * footScale, fy],
        toe: [fx + side * 13 * u * footScale, fy + toeDy * footScale],
        fw: footW * (0.93 + 0.12 * depth) });
    }
    draws.sort((a, b) => a.depth - b.depth);
    for (const d of draws) {
      leg2(d.hip, d.ank, d.side, d.flex, d.depth);
      footStroke(p, d.heel, d.toe, d.fw, d.depth < -0.35 && footCol !== INK ? shade(footCol, 0.82) : footCol);
      if (footCol !== INK) p.stroke([lerp2(d.heel, d.toe, 0.55), lerp2(d.heel, d.toe, 0.92)], d.fw * 0.34, mix(footCol, WHITE, 0.4)); // toe shine
    }
  }
  // ---- upper body: rotates about the hips (tilt + bend lean + a small weight-shift sway on every step) ----
  const sway = mode === "march" ? 1.6 * Math.sin(two * phase) : mode === "stroll" ? 1.0 * Math.sin(two * phase)
    : mode === "stand" ? stanceK * 1.1 * Math.sin(two * phase) : 0;
  const A = tilt + sway + bendK * 0.16 * (1 - bowK); // v7 agent07 3b: bow mein bend-roll band (mirror cast)
  p.rot = A ? [rad(A), cx0, hipY] : null;
  const dress = !!o.dress && mode !== "sit" && mode !== "fall";
  const T: Blob = { a: (((Bd.tw / 2) * W) / 1.06) * (1 + 0.38 * fatK) * viewerK, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6,
    egg: (o.build === "stout" ? 0.17 : 0.12) + 0.12 * fatK, asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = cx0 + 3 * u * facing, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const sh = (side: number): P2 => [tcx + side * 0.85 * T.a, chin + 0.12 * HH];
  /** two-bone hanging/swinging arm shoulder->elbow->wrist. fwd>0 swings toward the viewer (hand pulls in + up,
   *  elbow flexes), fwd<0 swings back (hand splays out). fwd=0 is exactly the old hang pose. Arms swing opposite
   *  the same-side leg (callers pass -sw left / +sw right). */
  const hang = (side: number, fwd: number): [P2, P2, P2] => {
    const S = sh(side), f = clamp(fwd, -1.6, 1.6), fp = Math.max(0, f), fm = Math.max(0, -f);
    const ex = tcx + side * (1.12 * T.a + 4 * u) + side * 3 * u * fm - side * 2 * u * fp;
    const hx = ex + side * 3 * u - side * 15 * u * fp + side * 6 * u * fm;
    return [S, [ex, S[1] + 0.48 * HH - 8 * u * fp + 2 * u * fm],
      [hx, chin + 1.04 * HH - Math.abs(f) * 10 * u - 7 * u * fp]];
  };
  /** carry pose for one side: elbow out/down, forearm forward, hand meeting its pair at waist->chest */
  const carryArm = (side: number, amt: number): [P2, P2, P2] => [sh(side),
    [tcx + side * (1.08 * T.a + 9 * u), chin + 0.68 * HH],
    [tcx + side * (15 - 7 * amt) * u, chin + (0.9 - 0.2 * amt) * HH]];
  /** reach target for one side: + out/up toward that side, - across the body */
  const reachArm = (side: number, val: number): [P2, P2, P2] => val >= 0
    ? [sh(side), [tcx + side * (1.18 * T.a + 16 * u), chin + 0.3 * HH], [tcx + side * (1.4 * T.a + 42 * u), chin + 0.02 * HH]]
    : [sh(side), [tcx + side * (0.92 * T.a + 6 * u), chin + 0.64 * HH], [tcx - side * 0.25 * T.a, chin + 0.78 * HH]];
  /** raised wave/beckon arm for one side */
  const waveArm = (side: number, val: number): [P2, P2, P2] => {
    const S = sh(side);
    return [S, [tcx + side * (1.1 * T.a + 10 * u + 3 * u * val), S[1] - 0.22 * HH],
      [tcx + side * (1.18 * T.a + 16 * u + 12 * u * val), S[1] - 0.6 * HH]];
  };
  const blendArm = (a: [P2, P2, P2], b: [P2, P2, P2], t: number): [P2, P2, P2] =>
    [a[0], lerp2(a[1], b[1], t), lerp2(a[2], b[2], t)];
  // instantaneous swing (rig) wins over phase-derived swing, so carry damping is real
  const sw = swing !== undefined ? clamp(swing, -1.6, 1.6)
    : (mode === "march" || mode === "stroll" ? Math.sin(two * phase) : mode === "stand" ? stanceK * 0.35 * Math.sin(two * phase) : 0) * swingK;
  // rifle at the order: butt by the right hip, held by the hanging right hand, muzzle past the crown
  const R0: P2 = [cx0 + 47 * u, torsoBot + 0.12 * HH], R1: P2 = [cx0 + 64 * u, crown - 0.32 * HH];
  const rifle = !!o.rifle && holdRK === 0 && reachK === 0 && wave === undefined && (mode === "march" || mode === "stand" || mode === "stroll");
  type Arm = { pts: [P2, P2, P2]; front: boolean; side: number; kind: "hang" | "carry" | "reach" | "wave" | "prop"; fwd: number };
  const arms: Arm[] = [];
  if (mode === "sit") for (const side of [-1, 1]) arms.push({ pts: [sh(side), [tcx + side * (1.1 * T.a + 6 * u), sh(side)[1] + 0.4 * HH], [tcx + side * (1.2 * T.a + 10 * u), torsoBot + 0.04 * HH]], front: false, side, kind: "hang", fwd: 0 });
  else if (mode === "fall") for (const side of [-1, 1]) arms.push({ pts: [sh(side), [tcx + side * (1.15 * T.a + 12 * u), sh(side)[1] - 0.25 * HH], [tcx + side * (1.3 * T.a + 24 * u), sh(side)[1] - 0.68 * HH]], front: false, side, kind: "hang", fwd: 0 });
  else {
    // PER-ARM SOLVE (arm priority bug fix): each arm independently.
    // explicit hold{side} > wave{side} (unless full point reach>=0.95) > reach{side}
    // > carry-derived hold > hang/swing. So carry+reach, carry+wave, holdL+write,
    // holdL+point, tray-holdL+teaPour-reachR all render BOTH arms.
    const solveArm = (side: -1 | 1): Arm => {
      const hold = side < 0 ? holdLK : holdRK;
      const holdExplicit = (side < 0 ? holdL : holdR) !== undefined;
      const rch = side < 0 ? reachLK : reachK;
      const wav = side < 0 ? waveL : wave;
      const fwd = side < 0 ? -sw : sw, hangArm = hang(side, fwd);
      if (holdExplicit && hold > 0)
        return { pts: blendArm(hangArm, carryArm(side, hold), hold), front: hold > 0.05, side, kind: "carry", fwd };
      if (wav !== undefined && Math.abs(rch) < 0.95)
        return { pts: waveArm(side, clamp(wav, -1, 1)), front: true, side, kind: "wave", fwd };
      if (rch !== 0)
        return { pts: blendArm(hangArm, reachArm(side, rch), Math.abs(rch)), front: true, side, kind: "reach", fwd };
      if (side > 0 && rifle) {
        const G = lerp2(R0, R1, 0.1);
        return { pts: [sh(1), [tcx + 1.12 * T.a + 5 * u, sh(1)[1] + 0.45 * HH], G], front: false, side, kind: "prop", fwd };
      }
      if (side > 0 && prop === "icecream") {
        const S = sh(1);
        return { pts: [S, [tcx + 1.05 * T.a + 4 * u, S[1] + 0.45 * HH], [tcx + 0.5 * T.a, S[1] + 0.4 * HH]], front: true, side, kind: "prop", fwd };
      }
      if (side > 0 && Array.isArray(prop)) {
        const S = sh(1), k = clamp(prop[1], 0, 1);
        const E = lerp2([tcx + 1.1 * T.a + 10 * u, S[1] - 0.15 * HH], [tcx + 1.2 * T.a + 10 * u, S[1] + 0.3 * HH], k);
        const Hd = lerp2([tcx + 1.15 * T.a + 14 * u, S[1] - 0.55 * HH], [tcx + 1.45 * T.a + 22 * u, S[1] + 0.35 * HH], k);
        return { pts: [S, E, Hd], front: true, side, kind: "prop", fwd };
      }
      if (hold > 0) // carry-derived hold (no explicit action on this side)
        return { pts: blendArm(hangArm, carryArm(side, hold), hold), front: hold > 0.05, side, kind: "carry", fwd };
      if (side < 0 && prop === "shako") return { pts: hang(-1, 0), front: false, side, kind: "prop", fwd: 0 };
      // forward-swinging arm passes IN FRONT of the torso edge; back arm stays behind in shade
      return { pts: hangArm, front: fwd > 0.45, side, kind: "hang", fwd };
    };
    arms.push(solveArm(-1), solveArm(1));
  }
  // v6.1 fix09: haath skin hai, kala dot nahi — ink rim + skin fill.
  const handSkin = mul(skin, [0.88, 0.78, 0.74]); // v8 agent06: shaded skin (cast hands() mirror)
  const drawHand = (hx: number, hy: number) => {
    p.dot(hx, hy, handR + 1.6 * u, INK); p.dot(hx, hy, handR, handSkin);
  };
  const drawArm = (a: Arm) => {
    const depth = a.kind === "hang" ? clamp(a.fwd, -1, 1) : a.front ? 0.55 : 0;
    const col = mix(o.jacket, INK, 0.5 - 0.14 * depth);
    limb(p, a.pts, armW * (1.18 + 0.1 * fatK) * (1 + 0.05 * depth), col, light, 0.78);
    const [hx, hy] = a.pts[2], [ex, ey] = a.pts[1];
    if (a.front && a.kind !== "wave") { // sleeve cuff bell at the wrist, square to the forearm
      const ang = (Math.atan2(hy - ey, hx - ex) * 180) / Math.PI;
      p.ell(hx - (hx - ex) * 0.14, hy - (hy - ey) * 0.14, armW * (a.kind === "carry" ? 1.55 : 1.1), armW * 0.8, shade(o.jacket, 0.92), 2 * u, 0, 360, ang);
    }
    drawHand(hx, hy);
    // thumb bump: toward the body's centre when carrying/reaching, inward when hanging
    const tx = a.kind === "carry" ? -a.side * handR * 0.85 : -a.side * handR * 0.55;
    p.dot(hx + tx, hy - handR * 0.35, handR * 0.52 + 1.2 * u, INK);
    p.dot(hx + tx, hy - handR * 0.35, handR * 0.52, handSkin);
    if (a.kind === "carry") // finger ticks curling over the load's near edge
      for (const k of [-0.45, 0.05, 0.55])
        p.stroke([[hx - a.side * handR * 0.2, hy + k * handR], [hx - a.side * handR * 1.05, hy + k * handR - handR * 0.28]], 2.1 * u);
  };
  // behind the body: rifle, sword, arms
  if (rifle) {
    p.band([R0, R1], "#7a4b2a", 5 * u, 1.5 * u, "round");
    p.band([lerp2(R0, R1, 0.6), R1], "#8d949c", 2.4 * u, 1.2 * u, "round");
  }
  if (o.sword && mode !== "sit") {
    const s0: P2 = [tcx - 0.75 * T.a, torsoBot - 0.2 * HH];
    const swingA = 25 + (mode === "march" || mode === "stroll" ? 7 * Math.sin(two * phase - 0.7) * strideK : 0);
    const tip: P2 = [s0[0] - Math.sin(rad(swingA)) * 0.8 * HH, s0[1] + Math.cos(rad(swingA)) * 0.8 * HH];
    p.band([s0, tip], "#c9ccd2", 3 * u, 1.2 * u, "round");
    p.dot(s0[0], s0[1], 4.5 * u, "#e8c45a"); // pommel stays pinned at the hip
  }
  for (const a of arms) if (!a.front) drawArm(a);
  // torso / dress: shaded fill -> clothing clipped to it -> thick-thin ink ring
  // painted volume inside the existing silhouette (anchors unchanged): far-side shade band,
  // lit belly/chest swell, waist fold creases when bending or fat, chest shadow under the chin.
  const volume = (pts: P2[], cx: number, cy: number, a: number, b: number) => {
    const dx = Math.cos(light);
    p.clip(pts, () => {
      p.ell(cx - dx * a * 0.92, cy + b * 0.08, a * 0.72, b * 1.02, "rgba(36,23,38,0.17)", 0);
      p.ell(cx + dx * a * 0.42, cy - b * 0.18, a * 0.5, b * 0.62, `rgba(255,255,255,${(0.06 + 0.07 * fatK).toFixed(3)})`, 0);
      p.ell(cx, chin + 0.1 * HH, a * 0.62, 0.16 * HH, `rgba(36,23,38,${(0.1 + 0.14 * Math.max(0, bendSin)).toFixed(3)})`, 0);
      const fold = clamp(Math.abs(bendK) / 45, 0, 1) * 0.55 + fatK * 0.45;
      if (fold > 0.18) for (const [fy, fa] of [[0.3, 0.42], [0.42, 0.28]] as const) {
        const y = torsoBot - fy * HH, pts2: P2[] = [];
        for (let i = 0; i <= 10; i++) { const t = i / 10; pts2.push([cx + a * 0.78 * (2 * t - 1), y + 5 * u * (1 - (2 * t - 1) ** 2) * (bendK >= 0 ? 1 : -1)]); }
        p.stroke(pts2, 2 * u, `rgba(36,23,38,${(fa * fold).toFixed(3)})`);
      }
    });
  };
  if (dress) {
    const D: Blob = { a: 0.5 * W * 0.98 * (1 + 0.3 * fatK) * viewerK, b: 0.5 * ((sole - 0.35 * HH) - (chin - 0.2 * HH)), nTop: 2.0, nBot: 3.0, egg: 0.35 + 0.1 * fatK, asym: 0.03 * facing, rot: 0, noise: 0.006, seed: seed + 9 };
    const dp = blobPts(cx0, sole - 0.35 * HH - D.b, D);
    p.gradFill(dp, o.dress!, mul(o.dress!, SH_CLOTH), light);
    volume(dp, cx0, sole - 0.35 * HH - D.b, D.a, D.b);
    p.clip(dp, () => { // skirt fold lines + hem shade, swaying against the stride
      const swayX = (mode === "march" || mode === "stroll" ? 7 * u * Math.sin(two * phase) * strideK : 0);
      for (const k of [-0.55, -0.2, 0.18, 0.55])
        p.stroke([[cx0 + k * D.a * 0.6, chin + 0.75 * HH], [cx0 + k * D.a + swayX, sole - 0.42 * HH]], 1.7 * u, "rgba(36,23,38,0.22)");
      p.ell(cx0 + swayX * 0.5, sole - 0.34 * HH, D.a * 0.95, 0.09 * HH, "rgba(36,23,38,0.16)", 0);
    });
    p.inkRing(dp, ow, thick);
    const Sw: Blob = { a: 0.37 * W * (1 + 0.3 * fatK) * viewerK, b: 0.3 * HH, nTop: 2.2, nBot: 2.4, egg: 0.1, asym: 0, rot: 0, noise: 0.006, seed: seed + 8 };
    const sp = blobPts(cx0, chin + 0.12 * HH, Sw);
    p.gradFill(sp, o.jacket, mul(o.jacket, SH_CLOTH), light);
    p.inkRing(sp, ow * 0.9, thick);
  } else {
    p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
    volume(tp, tcx, tcy, T.a, T.b);
    p.clip(tp, () => {
      if (o.belt) {
        for (const s of [-1, 1]) p.band([[tcx - s * 0.75 * T.a, chin - 0.05 * HH], [tcx + s * 0.8 * T.a, torsoBot - 0.1 * HH]], o.belt!, 5.5 * u, 1.8 * u);
        const xc = tcx + 0.025 * T.a, yc = chin - 0.05 * HH + (torsoBot - 0.1 * HH - (chin - 0.05 * HH)) * (0.75 / 1.55);
        p.poly([[xc - 3.5 * u, yc - 3.5 * u], [xc + 3.5 * u, yc - 3.5 * u], [xc + 3.5 * u, yc + 3.5 * u], [xc - 3.5 * u, yc + 3.5 * u]], "#d9dde0", 1.5 * u);
      }
      if (o.sash) p.band([[tcx - 1.3 * T.a, torsoBot - 0.32 * HH], [tcx + 1.3 * T.a, torsoBot - 0.32 * HH]], o.sash, 0.13 * HH, 1.8 * u);
      for (let i = 0; i < 4; i++) {
        const y = chin + 0.12 * HH + i * 0.2 * HH;
        if (o.sash && Math.abs(y - (torsoBot - 0.32 * HH)) < 0.08 * HH) continue;
        p.dot(tcx + 2 * u * facing, y, 2.2 * u + 0.8 * u, INK); p.dot(tcx + 2 * u * facing, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7));
      }
    });
    if (o.sash) { const s = facing || 1; p.poly([[tcx + s * 0.55 * T.a, torsoBot - 0.3 * HH], [tcx + s * 0.75 * T.a, torsoBot + 0.05 * HH], [tcx + s * 0.45 * T.a, torsoBot + 0.02 * HH]], o.sash, 1.6 * u); }
    p.inkRing(tp, ow, thick);
  }
  // in front of the body: hands holding props
  for (const a of arms) if (a.front) {
    drawArm(a);
    const [hx, hy] = a.pts[2];
    if (a === arms[1] && prop === "icecream" && holdRK === 0 && reachK === 0 && wave === undefined) {
      p.poly([[hx - 8 * u, hy - 12 * u], [hx + 8 * u, hy - 12 * u], [hx, hy + 7 * u]], "#e0a35a", 1.8 * u);
      p.ell(hx, hy - 19 * u, 11 * u, 10 * u, "#f7c6d9", 2.2 * u);
      drawHand(hx, hy);
    } else if (a === arms[1] && Array.isArray(prop) && holdRK === 0 && reachK === 0 && wave === undefined) {
      const ang = rad(-70 + 105 * clamp(prop[1], 0, 1) + clamp(propTiltR, -75, 75));
      const Rh = (pts: P2[]) => rotPts(pts, ang, hx, hy);
      p.band(Rh([[hx, hy + 12 * u], [hx, hy - 44 * u]]), "#8a5a34", 5 * u, 1.5 * u, "round");
      p.poly(Rh([[hx - 12 * u, hy - 58 * u], [hx + 20 * u, hy - 58 * u], [hx + 20 * u, hy - 42 * u], [hx - 12 * u, hy - 42 * u]]), "#7d848c", 2.2 * u);
      drawHand(hx, hy);
    }
  }
  if (prop === "shako" && holdLK === 0 && reachLK === 0 && waveL === undefined) { // carried by the left hand
    const [hx, hy] = arms[0].pts[2];
    p.poly([[hx - 14 * u, hy + 3 * u], [hx + 14 * u, hy + 3 * u], [hx + 16 * u, hy + 30 * u], [hx - 16 * u, hy + 30 * u]], "#3a3d47", 2.2 * u);
    p.ell(hx, hy + 31 * u, 3.5 * u, 3.5 * u, "#2b7a4b", 1.5 * u);
    drawHand(hx, hy);
  }
  // ---- head: pivots at the neck base (below the chin, inside the torso top); neckYaw turns the face,
  // neckPitch nods it (features drop/tuck or lift, blob foreshortens), headTilt rolls it ----
  const pitchSin = Math.sin(rad(pitch));
  const headCx = cx0 + yaw * 9 * u, hcEff = hc + pitchSin * 0.13 * HH;
  const Hh: Blob = { ...H, a: H.a * (1 - 0.07 * Math.abs(yaw)),
    b: H.b * (1 - 0.1 * Math.max(0, pitchSin) + 0.03 * Math.max(0, -pitchSin)), asym: H.asym + 0.1 * yaw };
  // neck always present (head pivots on it): trapezoid from collar to jaw, shifting with
  // yaw/bend, throat shadow deepening as the chin tucks. Drawn in torso rotation; the skull
  // (head rotation, below) covers its top, cast collars/beards cover its foot.
  {
    const nw = (10.5 + 4 * fatK) * u, topX = headCx + bendSin * 5 * u, topY = hcEff + Hh.b * 0.62;
    const neckPts: P2[] = [[cx0 - nw * 1.3, chin + 0.13 * HH], [cx0 + nw * 1.3, chin + 0.13 * HH],
      [topX + nw * 0.82, topY], [topX - nw * 0.82, topY]];
    p.poly(neckPts, mul(skin, SH_SKIN), 0);
    p.stroke([neckPts[0], neckPts[3]], ow * 0.5); p.stroke([neckPts[1], neckPts[2]], ow * 0.5);
    p.ell(topX, topY + 0.05 * HH, nw * 0.95, 0.07 * HH,
      `rgba(36,23,38,${(0.14 + 0.22 * Math.max(0, pitchSin) + 0.1 * Math.max(0, bendSin)).toFixed(3)})`, 0);
    const ldx = Math.cos(light);
    p.stroke([[topX - ldx * nw * 0.55, topY + 0.04 * HH], [cx0 - ldx * nw * 0.8, chin + 0.22 * HH]], 2.4 * u, "rgba(36,23,38,0.28)");
  }
  const neckBase: P2 = [cx0, chin + 0.08 * HH];
  const Ah = A + headTilt + pitch * (0.04 + 0.02 * bowK), [cpx, cpy] = rotAbout(neckBase, rad(A), [cx0, hipY]); // v7 agent07 3b: neckPitch in-plane roll nahi, face-drop hai (mirror cast)
  p.rot = Ah || A ? [rad(Ah), neckBase[0], neckBase[1], cpx - neckBase[0], cpy - neckBase[1]] : null;
  hatBehind(p, o, Hh, headCx, hcEff, light, thick, ow, false, yaw);
  const hp = blobPts(headCx, hcEff, Hh);
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, Hh.a);
  p.clip(hp, () => { // skull volume: far-side shade, lit cheek swell, jaw shadow
    const dx = Math.cos(light);
    p.ell(headCx - dx * Hh.a * 0.95, hcEff + Hh.b * 0.1, Hh.a * 0.66, Hh.b * 0.95, "rgba(36,23,38,0.13)", 0);
    p.ell(headCx + dx * Hh.a * 0.4 + yaw * 8 * u, hcEff + Hh.b * 0.32, Hh.a * (0.42 + 0.14 * fatK), Hh.b * 0.4,
      `rgba(255,255,255,${(0.06 + 0.06 * fatK).toFixed(3)})`, 0);
    p.ell(headCx, hcEff + Hh.b * 0.98, Hh.a * 0.72, Hh.b * 0.3,
      `rgba(36,23,38,${(0.1 + 0.14 * Math.max(0, pitchSin)).toFixed(3)})`, 0);
  });
  p.inkRing(hp, ow, thick);
  if (Math.abs(yaw) > 0.35) // trailing inner-ear arc inside the silhouette as the face turns
    p.arc(headCx - Math.sign(yaw) * (Hh.a - 7 * u), hcEff + 5 * u, 5 * u, 9 * u, 90, 270, 2.2 * u);
  hatOn(p, o, hp, Hh, headCx, hcEff, light, seed, facing, false, yaw);
  const brim = !!o.hat && o.hat !== "hair" && o.hat !== "bonnet" && o.hat !== "cap";
  const yawFace = clamp(facing + yaw, -1, 1);
  faceFront(p, headCx + yaw * 12 * u, hcEff + pitchSin * (0.17 + 0.23 * bowK) * HH, W * (1 - 0.1 * Math.abs(yaw)), expr, yawFace,
    clamp(look + yaw * 0.7, -1, 1), lid, brim, skin, o.moustache, o.build === "stout" || fatK > 0.5, yaw, pitchSin);
  p.rot = null;
};

export type SideOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stand" | "swing" | "push"; blink?: boolean | number; stomp?: number; pose?: number;
  /** step length as a multiple of 0.8 m (370 units): matches 1.6 m/s at 2 steps/s; scale by the view's foreshortening */
  stride?: number; light?: number; seed?: number;
  /** push mode: where the hands land at pose 1, in final canvas units (e.g. the swing kid's back) */
  hand?: [number, number];
  /** waist bend degrees (+ forward); march/stand only (push/swing keep their own lean) */
  bend?: number;
  /** carry 0..1: both arms forward, elbows bent, hands together waist->chest; march/stand */
  carry?: number;
  /** fat 0..1: wider torso/head, thicker limbs. Default 0. */
  fat?: number;
  /** neck pitch degrees (+ chin down, - look up); head pivots at the neck base */
  neckPitch?: number;
  /** turn toward camera 0..1: face features slide back, far eye appears (face turns to lens) */
  neckYaw?: number;
};

/** two-bone leg, knee bending forward (+x) */
const ik = (hip: P2, ank: P2, l1: number, l2: number): P2 => {
  const dx = ank[0] - hip[0], dy = ank[1] - hip[1], d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.01);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = Math.atan2(dy, dx) - A;
  return [hip[0] + l1 * Math.cos(k), hip[1] + l1 * Math.sin(k)];
};

/** hip height of the seated kid in `swing` mode (design units); swingKid seats the torso bottom on the plank */
const SWING_HIP = 733;

/** side view facing screen-right; march footfalls land at phase 0 (near foot) and 0.5 (far foot), like the front view.
 *  The stance foot is planted: it slides back at exactly the walking speed while the hip rises and falls over it. */
export const bodySide = (p: Pen, o: Outfit, opts: SideOpts) => {
  const { phase = 0, expr = "neutral", mode = "march", blink = false, stomp = 1, pose = 0, stride = 1, light = DEF_LIGHT, seed = 1,
    bend = 0, carry = 0, fat = 0, neckPitch = 0, neckYaw = 0 } = opts;
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
  const fatK = clamp(fat, 0, 1), carryK = clamp(carry, 0, 1), pitchSin = Math.sin(rad(clamp(neckPitch, -45, 45)));
  const H: Blob = { ...headBlob(seed, Bd.a * (1 + 0.08 * fatK), 1), asym: 0.12, rot: rad(3 + 3 * (rnd(seed, 7) - 0.5)) };
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975, ankY = sole - 4 * u;
  const thick = thickAngle(light), ow = 5 * u;
  const legLen = (Bd.legs + 0.12) * HH - 4 * u, l1 = legLen / 2, l2 = legLen / 2;
  const nearCol = mix(o.pants, INK, 0.55), farCol = mix(o.pants, INK, 0.75), footCol = o.boots;
  type LegS = { ank: P2; pitch: number; near: boolean };
  const legs: LegS[] = [];
  let hipY = ankY - legLen * 0.995, lean = 0, nearFwd = 0;
  if (mode === "march") {
    const S = 370 * stride, liftH = Math.max(22, 40 + 70 * (stomp - 1));
    const st = (ph: number) => {
      const c = (((phase + ph) % 1) + 1) % 1;
      // stance: planted, heel-strike toe-up -> flat -> heel rises, toe-off pointed (pitch continuous)
      if (c < 0.5) { const s = c / 0.5; return { x: S / 2 - S * s, h: 12 * u * s ** 4, stance: true, s,
        pitch: rad(-16 * (1 - s) ** 2 + 30 * s ** 3) }; }
      const s = (c - 0.5) / 0.5; // swing: cycloid, foot leaves/lands at zero ground speed; point -> dorsiflex -> heel strike
      return { x: -S / 2 + S * s - (S / Math.PI) * Math.sin(2 * Math.PI * s),
        h: liftH * Math.sin(Math.PI * s) + 12 * u * (1 - s) ** 3, stance: false, s,
        pitch: rad(30 * (1 - s) ** 4 + 26 * Math.sin(Math.PI * s) * (1 - 1.7 * s) - 16 * s ** 4) };
    };
    const nL = st(0), fL = st(0.5), stance = nL.stance ? nL : fL;
    const Leff = legLen * (1 - 0.035 * Math.sin(Math.PI * stance.s));
    hipY = ankY - Math.sqrt(Math.max(1, Leff * Leff - stance.x * stance.x));
    for (const [L, near] of [[fL, false], [nL, true]] as const)
      legs.push({ ank: [300 + L.x, ankY - L.h], pitch: L.pitch, near });
    lean = 4 + 3 * Math.cos(2 * two * phase); // 7 deg at contact, 1 deg at passing
    nearFwd = nL.x / (S / 2);
  } else if (mode === "push") {
    hipY = ankY - 0.87 * legLen;
    legs.push({ ank: [300 - 0.5 * legLen, ankY], pitch: rad(-8), near: false }, { ank: [300 + 0.32 * legLen, ankY], pitch: 0, near: true });
    lean = 14 * pose;
  } else if (mode === "swing") {
    hipY = SWING_HIP;
    const a = rad(60 * pose);
    for (const [dx, near] of [[-6, false], [0, true]] as const) {
      const knee: P2 = [300 + l1 * 0.98 + dx * u, hipY + 6 * u];
      legs.push({ ank: [knee[0] + l2 * Math.sin(a), knee[1] + l2 * Math.cos(a)], pitch: -a * 0.5, near });
    }
  } else {
    legs.push({ ank: [300 - 4 * u, ankY], pitch: 0, near: false }, { ank: [300 + 4 * u, ankY], pitch: 0, near: true });
  }
  if (mode === "march" || mode === "stand") lean += clamp(bend, -20, 55);
  const torsoBot = hipY + 0.12 * HH, chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hip: P2 = [300, hipY];
  p.rot = null;
  for (const L of legs) {
    const knee = mode === "swing" ? ([300 + l1 * 0.98 + (L.near ? 0 : -6 * u), hipY + 6 * u] as P2) : ik(hip, L.ank, l1, l2);
    const hp0: P2 = [300 + (L.near ? 0 : -5 * u), hipY];
    limb(p, [hp0, knee, L.ank], 5.8 * u * (1 + 0.55 * fatK), L.near ? nearCol : farCol, light, 0.8);
    const c = Math.cos(L.pitch), s = Math.sin(L.pitch);
    footStroke(p, [L.ank[0] - 3 * u * c, L.ank[1] - 3 * u * s], [L.ank[0] + 13 * u * c, L.ank[1] + 13 * u * s + 0.5 * u],
      7.5 * u * (1 + 0.18 * fatK), L.near ? footCol : footCol === INK ? INK : shade(footCol, 0.82));
  }
  // ---- upper body leans about the hip ----
  p.rot = lean ? [rad(lean), 300, hipY] : null;
  const T: Blob = { a: (o.build === "stout" ? 0.36 : 0.31) * W * (1 + 0.35 * fatK), b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.5, egg: 0.1 + 0.1 * fatK, asym: 0.06,
    rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 2 * u, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const armCol = mix(o.jacket, INK, 0.5), farArm = mix(o.jacket, INK, 0.68);
  const S: P2 = [tcx + 0.05 * T.a, chin + 0.14 * HH], aLen = 0.95 * HH;
  const swingArm = (ang: number): [P2, P2, P2] => {
    // elbow always flexes FORWARD: forearm hangs nearer vertical when the arm swings back,
    // folds up when it swings forward (never hyperextends backward)
    const e: P2 = [S[0] + Math.sin(ang) * aLen * 0.5, S[1] + Math.cos(ang) * aLen * 0.5],
      a2 = ang + rad(15 + 17 * Math.max(0, Math.sin(ang)));
    return [S, e, [e[0] + Math.sin(a2) * aLen * 0.5, e[1] + Math.cos(a2) * aLen * 0.5]];
  };
  const carryArmS = (farSide: boolean): [P2, P2, P2] => {
    const hx = S[0] + 0.8 * HH - (farSide ? 7 * u : 0), hy = chin + (1.02 - 0.24 * carryK) * HH - (farSide ? 4 * u : 0);
    return [S, [(S[0] + hx) / 2 - 0.16 * HH, (S[1] + hy) / 2 + 0.22 * HH], [hx, hy]];
  };
  const blendS = (a: [P2, P2, P2], b: [P2, P2, P2], t: number): [P2, P2, P2] =>
    [a[0], lerp2(a[1], b[1], t), lerp2(a[2], b[2], t)];
  const rifle = !!o.rifle && (mode === "march" || mode === "stand");
  const B0: P2 = [tcx + 0.72 * T.a, chin + 0.58 * HH], B1: P2 = [tcx - 0.95 * T.a - 22 * u, crown - 0.4 * HH];
  let near: [P2, P2, P2], far: [P2, P2, P2] | null;
  if (mode === "swing") { near = [S, [S[0] + 12 * u, S[1] - 0.16 * HH], [300 + 6 * u, chin - 0.3 * HH]]; far = [S, [S[0] + 8 * u, S[1] - 0.18 * HH], [300 + 2 * u, chin - 0.36 * HH]]; }
  else if (mode === "push") {
    const reach = 0.55 * HH + 0.45 * HH * pose;
    let hN: P2 = [S[0] + reach, S[1] + 0.06 * HH];
    if (opts.hand) {
      // target is in final canvas units; the arm is drawn inside the lean rotation, so undo it
      const th = -rad(lean), dx = opts.hand[0] - 300, dy = opts.hand[1] - hipY;
      const tg: P2 = [300 + dx * Math.cos(th) - dy * Math.sin(th), hipY + dx * Math.sin(th) + dy * Math.cos(th)];
      hN = [hN[0] + (tg[0] - hN[0]) * pose, hN[1] + (tg[1] - hN[1]) * pose];
    }
    near = [S, [(S[0] + hN[0]) / 2, (S[1] + hN[1]) / 2 + 0.06 * HH], hN];
    far = [S, [(S[0] + hN[0]) / 2 - 4 * u, (S[1] + hN[1]) / 2 - 0.02 * HH], [hN[0] - 6 * u, hN[1] - 0.08 * HH]];
  } else if (rifle) { near = [S, [S[0] - 4 * u, S[1] + 0.42 * HH], B0]; far = mode === "march" ? swingArm(rad(30) * nearFwd) : swingArm(0); }
  else {
    near = swingArm(rad(-30) * nearFwd); far = mode === "march" ? swingArm(rad(30) * nearFwd) : swingArm(rad(6));
    if (carryK > 0) { near = blendS(near, carryArmS(false), carryK); far = blendS(far, carryArmS(true), carryK); }
  }
  const armWS = 5.2 * u * (1 + 0.5 * fatK), handRS = 5.5 * u * (1 + 0.25 * fatK);
  if (far) { limb(p, curve(far[0], far[1], far[2], 6), armWS, farArm, light, 0.8); p.dot(far[2][0], far[2][1], handRS); }
  if (o.dress && mode !== "swing") { // side skirt over the thighs, hem swaying against the stride
    const hemY = sole - 0.5 * HH, swayX = mode === "march" ? 8 * u * Math.sin(two * phase) * stride : 0;
    const skirt: P2[] = [[tcx - 0.82 * T.a, chin + 0.52 * HH], [tcx + 0.9 * T.a, chin + 0.52 * HH],
      [tcx + 1.18 * T.a + swayX, hemY], [tcx - 1.1 * T.a + swayX, hemY]];
    p.gradFill(skirt, o.dress, mul(o.dress, SH_CLOTH), light);
    p.clip(skirt, () => {
      for (const k of [-0.5, -0.15, 0.25, 0.6])
        p.stroke([[tcx + k * T.a * 0.7, chin + 0.62 * HH], [tcx + k * T.a * 1.25 + swayX, hemY - 0.06 * HH]], 1.7 * u, "rgba(36,23,38,0.22)");
      p.ell(tcx + swayX * 0.5, hemY, T.a * 1.2, 0.08 * HH, "rgba(36,23,38,0.16)", 0);
    });
    p.poly(skirt, null, ow * 0.9);
  }
  p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
  p.clip(tp, () => { // torso volume: far shade, lit chest/belly swell, waist fold on bend
    const dx = Math.cos(light);
    p.ell(tcx - dx * T.a * 0.95, tcy + T.b * 0.1, T.a * 0.7, T.b, "rgba(36,23,38,0.17)", 0);
    p.ell(tcx + dx * T.a * 0.45, tcy - T.b * 0.15, T.a * 0.48, T.b * 0.6, `rgba(255,255,255,${(0.06 + 0.07 * fatK).toFixed(3)})`, 0);
    if (Math.abs(bend) > 8) p.stroke([[tcx - 0.7 * T.a, torsoBot - 0.3 * HH], [tcx + 0.75 * T.a, torsoBot - 0.24 * HH]],
      2 * u, `rgba(36,23,38,${(0.3 * clamp(Math.abs(bend) / 45, 0, 1)).toFixed(3)})`);
  });
  p.clip(tp, () => {
    if (o.belt) p.band([[tcx - 0.65 * T.a, chin - 0.05 * HH], [tcx + 0.75 * T.a, torsoBot - 0.1 * HH]], o.belt!, 5.5 * u, 1.8 * u);
    if (o.sash) p.band([[tcx - 1.3 * T.a, torsoBot - 0.32 * HH], [tcx + 1.3 * T.a, torsoBot - 0.32 * HH]], o.sash, 0.13 * HH, 1.8 * u);
    if (!o.dress) for (let i = 0; i < 3; i++) { const y = chin + 0.16 * HH + i * 0.24 * HH; p.dot(tcx + 0.8 * T.a, y, 3 * u, INK); p.dot(tcx + 0.8 * T.a, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7)); }
  });
  p.inkRing(tp, ow, thick);
  if (rifle) {
    p.band([B0, B1], "#7a4b2a", 5 * u, 1.5 * u, "round");
    p.band([lerp2(B0, B1, 0.6), B1], "#8d949c", 2.4 * u, 1.2 * u, "round");
  }
  limb(p, curve(near[0], near[1], near[2], 6), armWS * 1.12, armCol, light, 0.78);
  if (carryK > 0.05 && (mode === "march" || mode === "stand")) { // cuff + thumb on the carrying hand
    const [hx, hy] = near[2];
    p.ell(hx - 8 * u, hy - 3 * u, armWS * 1.0, armWS * 0.62, shade(o.jacket, 0.92), 2 * u, 0, 360, -18);
    p.dot(hx, hy, handRS); p.dot(hx + handRS * 0.8, hy - handRS * 0.4, handRS * 0.5);
  } else p.dot(near[2][0], near[2][1], handRS);
  // ---- head: neck trapezoid to the jaw, pitch pivots at its base, yaw turns face to camera ----
  const hx = 300 + 4 * u + pitchSin * 9 * u + clamp(neckYaw, 0, 1) * 5 * u, hcEff = hc + pitchSin * 0.12 * HH;
  const Hh: Blob = { ...H, b: H.b * (1 - 0.09 * Math.max(0, pitchSin) + 0.03 * Math.max(0, -pitchSin)) };
  {
    const nw = (10 + 4 * fatK) * u;
    const neckPts: P2[] = [[300 - nw * 1.25, chin + 0.13 * HH], [300 + nw * 1.4, chin + 0.13 * HH],
      [hx + nw * 0.7, hcEff + Hh.b * 0.6], [hx - nw * 0.85, hcEff + Hh.b * 0.6]];
    p.poly(neckPts, mul(skin, SH_SKIN), 0);
    p.stroke([neckPts[0], neckPts[3]], ow * 0.5); p.stroke([neckPts[1], neckPts[2]], ow * 0.5);
    p.ell(hx + nw * 0.3, hcEff + Hh.b * 0.68, nw * 0.9, 0.06 * HH,
      `rgba(36,23,38,${(0.14 + 0.2 * Math.max(0, pitchSin)).toFixed(3)})`, 0);
  }
  hatBehind(p, o, Hh, hx, hcEff, light, thick, ow, true, clamp(neckYaw, 0, 1));
  const hp = blobPts(hx, hcEff, Hh);
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, Hh.a);
  p.clip(hp, () => {
    const dx = Math.cos(light);
    p.ell(hx - dx * Hh.a * 0.95, hcEff + Hh.b * 0.1, Hh.a * 0.64, Hh.b * 0.95, "rgba(36,23,38,0.13)", 0);
    p.ell(hx + dx * Hh.a * 0.42, hcEff + Hh.b * 0.3, Hh.a * (0.4 + 0.14 * fatK), Hh.b * 0.38,
      `rgba(255,255,255,${(0.06 + 0.06 * fatK).toFixed(3)})`, 0);
  });
  p.inkRing(hp, ow, thick);
  hatOn(p, o, hp, Hh, hx, hcEff, light, seed, 1, true, clamp(neckYaw, 0, 1));
  const brim = !!o.hat && o.hat !== "hair" && o.hat !== "bonnet" && o.hat !== "cap";
  faceSide(p, hx, hcEff + pitchSin * 0.1 * HH, W, expr, lid, brim, skin, o.moustache, o.build === "stout" || fatK > 0.5, clamp(neckYaw, 0, 1));
  p.rot = null;
};

/** rope + seat + seated kid on a 700 x 2300 canvas; the pivot is design (350, 20); kid drawn at 0.92 scale */
export const swingKid = (p: Pen, o: Outfit, kick: number, expr: Expr, light = DEF_LIGHT, blink: number = 0) => {
  const rope = 1830, k = 1.1, HH = 2 * headBlob(5, BUILD[o.build ?? "adult"].a, 1).b;
  // two ropes from the pivot to the ends of a wide plank, the kid framed between them: a single rope behind the kid
  // ended at the cap and read as a hanging. Far rope behind the kid, near rope drawn over (clear of the face).
  const seat = rope + 18, x0 = 150, x1 = 550;
  p.line([[350, 20], [x0 + 16, seat + 4]], "#a07a4c", 10);
  p.poly(rrect(x0, seat, x1, seat + 36, 10), "#b5653f", 9);
  const g = p.g;
  g.save();
  g.translate(350 - 300 * k, rope + 18 - (SWING_HIP + 0.12 * HH) * k);
  g.scale(k, k);
  bodySide(new Pen(g), o, { expr, mode: "swing", pose: kick, light, seed: 5, blink });
  g.restore();
  p.line([[350, 20], [x1 - 16, seat + 4]], "#a07a4c", 10);
};

// ---------------- effects ----------------
export const fxNote = (p: Pen, kind: number, col = "#1f2a44") => {
  p.ell(70, 200, 46, 34, col, 8, 0, 360, -20);
  p.stroke([[110, 190], [110, 40]], 14);
  if (kind === 0) p.poly([[110, 40], [170, 70], [170, 110], [110, 82]], col, 8);
  else {
    p.ell(150, 170, 40, 30, col, 8, 0, 360, -20);
    p.stroke([[186, 160], [186, 20]], 14);
    p.poly([[110, 40], [186, 20], [186, 50], [110, 70]], col, 8);
  }
};

/** spark / impact star on a 500 x 500 canvas; t in 0..1 */
export const fxBurst = (p: Pen, t: number, col = "#fff3b0", rays = 10, r0 = 40, r1 = 230) => {
  const c = 250, e = 1 - (1 - t) ** 3;
  for (let i = 0; i < rays; i++) {
    const a = rad((i * 360) / rays + 7 * (i % 2)), ra = r0 + (r1 - r0) * e * (0.75 + 0.25 * (i % 2));
    p.poly([[c + r0 * 0.5 * Math.cos(a + 0.18), c + r0 * 0.5 * Math.sin(a + 0.18)], [c + ra * Math.cos(a), c + ra * Math.sin(a)],
      [c + r0 * 0.5 * Math.cos(a - 0.18), c + r0 * 0.5 * Math.sin(a - 0.18)]], col, Math.max(3, 8 * (1 - t)));
  }
  if (t < 0.5) p.ell(c, c, r0 * (1.4 - t), r0 * (1.4 - t), WHITE, 8);
};

/** water splash crown on an 800 x 800 canvas; t in 0..1 */
export const fxSplash = (p: Pen, t: number) => {
  const c = 400, size = 800, rise = Math.sin(Math.min(1, t * 1.3) * Math.PI);
  const blue = "#bfe8ff", deep = "#6cc0f0";
  if (rise > 0.02) {
    const pts: P2[] = [];
    for (let i = 0; i < 19; i++) {
      const h = (i % 2 ? 260 : 130) * rise * (0.7 + 0.3 * Math.sin(i * 1.7));
      pts.push([c - 330 + (660 * i) / 18, size - 120 - h]);
    }
    p.poly([...pts, [c + 330, size - 90], [c - 330, size - 90]], blue, 10);
    p.ell(c, size - 100, 360, 46, deep, 10);
  }
  for (let i = 0; i < 8; i++) {
    const a = rad(200 + i * 18), d = 120 + 380 * t, y = size - 160 + d * Math.sin(a) + 520 * t * t, r = 26 * (1 - t) + 6;
    if (t > 0.08 && y < size - 40) p.ell(c + d * Math.cos(a), y, r, r * 1.25, blue, 7);
  }
};

/** dust puff on a 300 x 300 canvas; t in 0..1 */
export const fxPuff = (p: Pen, t: number) => {
  for (let i = 0; i < 5; i++) {
    const a = rad(160 + i * 55), d = 40 + 70 * t, r = (34 + 20 * (i % 2)) * (1 - 0.6 * t);
    p.ell(150 + d * Math.cos(a), 180 + d * 0.45 * Math.sin(a), r, r * 0.8, `rgba(238,225,205,${(1 - t).toFixed(3)})`, 0);
  }
};

/** circling stars on a 420 x 210 canvas */
export const fxStars = (p: Pen, t: number) => {
  for (let i = 0; i < 4; i++) {
    const a = t * Math.PI * 2 + (i * Math.PI) / 2, x = 210 + 150 * Math.cos(a), y = 110 + 40 * Math.sin(a), pts: P2[] = [];
    for (let k = 0; k < 10; k++) { const r = k % 2 ? 14 : 34, b = rad(k * 36 - 90); pts.push([x + r * Math.cos(b), y + r * Math.sin(b)]); }
    p.poly(pts, "#ffd84a", 6);
  }
};

/** three jittering strain ticks on a 300 x 300 canvas */
export const fxCreak = (p: Pen, t: number) => {
  const j = 6 * Math.sin(t * 40);
  for (const a of [-30, 0, 30]) {
    const b = rad(a - 90);
    p.stroke([[150 + 70 * Math.cos(b) + j, 230 + 70 * Math.sin(b)], [150 + 100 * Math.cos(b) + 10 + j, 230 + 100 * Math.sin(b)],
      [150 + 130 * Math.cos(b) + j, 230 + 130 * Math.sin(b)]], 10);
  }
};

/** flat water ring (drawn top-down) on a 600 x 600 canvas; t in 0..1 */
export const fxRing = (p: Pen, t: number) => {
  // thin light water rings (white crest, pale blue trailing rings), thinning as they spread
  const g = p.g;
  for (let k = 0; k < 3; k++) {
    const u = t - k * 0.22;
    if (u <= 0 || u >= 1) continue;
    g.beginPath(); g.ellipse(300, 300, 60 + 230 * u, 60 + 230 * u, 0, 0, Math.PI * 2);
    g.strokeStyle = k === 0 ? "#f6fcff" : "#cfe8fa"; g.lineWidth = 9 * (1 - u) + 3; g.stroke();
  }
};

/** text-free sign on a 700 x 520 canvas: "no marching in step on the bridge". A bridge (deck + arch + piers), four
 *  identical pairs of marching legs in the same stride (in step), a bold red X over all of it. */
export const fxSign = (p: Pen) => {
  const g = p.g, RED = "#d42f2f";
  p.poly(rrect(14, 14, 686, 506, 40), "#f6ecd2", 0);
  p.poly(rrect(14, 14, 686, 506, 40), null, 14);
  // bridge: deck, stone arch underneath, two piers
  p.poly(rrect(70, 352, 630, 384, 8), "#8a5a3a", 9);
  g.beginPath(); g.moveTo(112, 470); g.quadraticCurveTo(350, 300, 588, 470);
  g.strokeStyle = INK; g.lineWidth = 16; g.lineCap = "round"; g.stroke();
  for (const x of [88, 612]) p.poly(rrect(x - 16, 384, x + 16, 470, 4), "#8a5a3a", 9);
  // four identical soldiers' legs mid-stride: same leg forward on every one = in step
  for (const x of [150, 278, 406, 534]) {
    p.poly(rrect(x - 30, 150, x + 30, 214, 14), "#357650", 9);                  // coat hem
    p.stroke([[x - 8, 210], [x + 34, 262], [x + 46, 338]], 15, INK);           // front leg
    p.stroke([[x + 6, 210], [x - 12, 274], [x - 36, 336]], 15, INK);           // back leg
    p.poly(rrect(x + 30, 330, x + 74, 350, 9), INK, 0);                          // boots point forward
    p.poly(rrect(x - 52, 328, x - 8, 348, 9), INK, 0);
  }
  // big red X
  for (const [a, b] of [[[96, 70], [604, 452]], [[604, 70], [96, 452]]] as [[number, number], [number, number]][]) {
    p.stroke([a, b], 58, "#ffffff");
    p.stroke([a, b], 42, RED);
  }
};

/** soft cartoon cloud on a 600 x 300 canvas */
export const fxCloud = (p: Pen, seed: number) => {
  const blobs: [number, number, number][] = [[150, 190, 80], [250, 150, 105], [360, 160, 95], [450, 195, 70], [300, 210, 90]];
  for (const [x, y, r] of blobs) p.ell(x + ((seed * 37) % 20) - 10, y, r, r * 0.8, "#ffffff", 0);
  p.ell(300, 235, 230, 40, "#ffffff", 0);
};

/** cast shadow on a 128 x 256 canvas: dark soft contact pool at the feet (y 205) and a softer tail that runs up the
 *  canvas = away from the sun, fading with distance; multiply colour (sRGB-encoded linear ratio), white = no change */
export const fxShadow = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 256);
  g.save(); g.filter = "blur(9px)";
  const lg = g.createLinearGradient(0, 205, 0, 22);
  lg.addColorStop(0, mix(col, WHITE, 0.08)); lg.addColorStop(0.55, mix(col, WHITE, 0.3)); lg.addColorStop(1, mix(col, WHITE, 0.85));
  g.fillStyle = lg;
  g.beginPath(); g.moveTo(40, 205); g.bezierCurveTo(36, 120, 46, 50, 64, 30); g.bezierCurveTo(82, 50, 92, 120, 88, 205); g.closePath(); g.fill();
  g.fillStyle = col; g.beginPath(); g.ellipse(64, 205, 30, 17, 0, 0, Math.PI * 2); g.fill();
  g.restore();
};

/** tight contact shadow right under the feet on a 128 x 128 canvas: dark core, short fall-off (multiply colour) */
export const fxContact = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.32, 0.02], [0.5, 0.22], [0.66, 0.58], [0.82, 0.88], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};

/** floating wooden plank, side-on, on a 320 x 110 canvas */
export const fxPlank = (p: Pen) => {
  p.poly(rrect(14, 30, 306, 78, 10), "#a8744a", 9);
  p.line([[40, 46], [150, 44], [270, 50]], "#7d5234", 4);
  p.line([[60, 62], [200, 64], [284, 60]], "#7d5234", 4);
  p.dot(36, 54, 5, INK); p.dot(284, 54, 5, INK);
};

/** floating marching drum (no text) on a 260 x 240 canvas: white shell, red hoops, ink zig-zag cord */
export const fxDrum = (p: Pen) => {
  p.poly(rrect(40, 70, 220, 190, 16), "#f1ece0", 9);
  p.poly(rrect(32, 58, 228, 86, 12), "#c9373a", 8);
  p.poly(rrect(32, 176, 228, 204, 12), "#c9373a", 8);
  p.line([[52, 88], [82, 172], [112, 88], [142, 172], [172, 88], [202, 172]], INK, 6);
  p.ell(130, 58, 98, 18, "#f7f3ea", 8);
};

/** soft ground contact blob on a 128 x 128 canvas, multiply colour (sRGB-encoded linear ratio) in the centre */
export const fxBlob = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  // soft contact shadow: flat core, then a long smooth (roughly gaussian) fall-off to white = no change
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.5, 0.04], [0.64, 0.18], [0.76, 0.42], [0.87, 0.72], [0.95, 0.92], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};
