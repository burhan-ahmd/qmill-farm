// AGENT 3/6 — ANCIENT ENVIRONMENT. Eratosthenes: the man who measured the Earth.
// One continuous painted-3D set the camera travels along +x (character lane z=0,
// sets behind the lane z<0, LOW recognisable foreground z≈+3.4 h<=0.55 so nothing
// unrecognisable ever sits in the lens lane):
//   x=0  Alexandria Library courtyard (columns, scroll shelves, papyrus, armillary,
//        sign BIBLIOTHEKE)
//   x=16 obelisk + shadow-stick plaza (gnomon, ground shadow, angle arc, bazaar,
//        sign ALEXANDRIA)
//   x=32 desert caravan (3D camels, dunes, palms, distance markers, 5000 STADIA)
//   x=48 Syene well (water reflection, sun straight overhead + rays, SYENE)
//   x=64 giant Earth globe finale (Alexandria–Syene arc, angle lines, faint stars)
// Between stations: continuous ground, paved road, Nile bank behind the sets.
// Look (STYLE_BIBLE world sections): hand-painted canvas textures (deterministic
// seeded rng — chunk machines must agree), thin ink lines on geometry, saturated
// sky, warm key / cool shade two-tone on every world material, rich sets
// (12+ props/station, 3 depth layers: low fg / lane+sets / Nile+hills+sky),
// no blank slab, signs fully readable in-frame or out of it (fitText-style fit,
// board geometry fixed, text never hangs off the board).
// Self-contained: imports only "three". API:
//   buildEnvironment(): { root, update(frame, u), meshCount, signs, inventory }
// update() is a pure function of (frame, u) — absolute values, never accumulated,
// so any chunk machine renders the same frame identically.
// Every prop is placed through the PROPS dictionary via place(); an unknown name
// throws a loud error listing the known names (never a silent missing prop).
import * as THREE from "three";

export const STATION_X = {
  library: 0, plaza: 16, caravan: 32, syene: 48, globe: 64,
} as const;

const INK = "#2a1e2e";
type V3 = [number, number, number];

// ---------- deterministic rng ----------
const rngOf = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// ---------- tiny painter: canvas in browser, pixel fallback headless ----------
// Same drawing code paints both, so the headless build test exercises the real
// texture painters (sign text uses a 3x5 pixel font only in the fallback).
type G = {
  fillStyle: string; strokeStyle: string; lineWidth: number;
  font: string; textAlign: string; textBaseline: string;
  fillRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void; moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void; closePath(): void;
  arc(x: number, y: number, r: number, a0: number, a1: number): void;
  ellipse(x: number, y: number, rx: number, ry: number, rot: number, a0: number, a1: number): void;
  fill(): void; stroke(): void;
  fillText(t: string, x: number, y: number): void;
  measureText(t: string): { width: number };
};
const FONT3x5: Record<string, string[]> = {
  A: ["010", "101", "111", "101", "101"], B: ["110", "101", "110", "101", "110"],
  C: ["011", "100", "100", "100", "011"], D: ["110", "101", "101", "101", "110"],
  E: ["111", "100", "110", "100", "111"], G: ["011", "100", "101", "101", "011"],
  H: ["101", "101", "111", "101", "101"], I: ["111", "010", "010", "010", "111"],
  K: ["101", "110", "100", "110", "101"], L: ["100", "100", "100", "100", "111"],
  N: ["101", "111", "111", "101", "101"], O: ["010", "101", "101", "101", "010"],
  R: ["110", "101", "110", "101", "101"], S: ["011", "100", "010", "001", "110"],
  T: ["111", "010", "010", "010", "010"], X: ["101", "101", "010", "101", "101"],
  Y: ["101", "101", "010", "010", "010"], "0": ["111", "101", "101", "101", "111"],
  "2": ["110", "001", "010", "100", "111"], "5": ["111", "100", "110", "001", "110"],
  "7": ["111", "001", "010", "010", "010"], ",": ["000", "000", "000", "010", "100"],
  ".": ["000", "000", "000", "000", "010"], "°": ["010", "101", "010", "000", "000"],
  " ": ["000", "000", "000", "000", "000"],
};
const parseCol = (c: string): [number, number, number, number] => {
  if (c.startsWith("#")) {
    const n = parseInt(c.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
  }
  const m = c.match(/[\d.]+/g) ?? ["0", "0", "0", "1"];
  return [+m[0], +m[1], +m[2], Math.round(255 * (m[3] === undefined ? 1 : +m[3]))];
};
class Pix implements G {
  fillStyle = "#000"; strokeStyle = "#000"; lineWidth = 1;
  font = "16px sans-serif"; textAlign = "left"; textBaseline = "alphabetic";
  data: Uint8Array; private path: [number, number][][] = []; private cur: [number, number][] = [];
  constructor(public w: number, public h: number) { this.data = new Uint8Array(w * h * 4); }
  private px(x: number, y: number, c: string) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const [r, g, b, a] = parseCol(c), i = (y * this.w + x) * 4, t = a / 255;
    this.data[i] = r * t + this.data[i] * (1 - t);
    this.data[i + 1] = g * t + this.data[i + 1] * (1 - t);
    this.data[i + 2] = b * t + this.data[i + 2] * (1 - t);
    this.data[i + 3] = Math.max(this.data[i + 3], a);
  }
  fillRect(x: number, y: number, w: number, h: number) {
    for (let j = Math.floor(y); j < y + h; j++) for (let i = Math.floor(x); i < x + w; i++) this.px(i, j, this.fillStyle);
  }
  beginPath() { this.path = []; this.cur = []; }
  moveTo(x: number, y: number) { if (this.cur.length) this.path.push(this.cur); this.cur = [[x, y]]; }
  lineTo(x: number, y: number) { this.cur.push([x, y]); }
  closePath() { if (this.cur.length) this.cur.push(this.cur[0]); }
  arc(x: number, y: number, r: number, a0: number, a1: number) { this.ellipse(x, y, r, r, 0, a0, a1); }
  ellipse(x: number, y: number, rx: number, ry: number, rot: number, a0: number, a1: number) {
    const n = 28;
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      const ex = Math.cos(a) * rx, ey = Math.sin(a) * ry;
      const px = x + ex * Math.cos(rot) - ey * Math.sin(rot);
      const py = y + ex * Math.sin(rot) + ey * Math.cos(rot);
      if (i === 0 && this.cur.length === 0) this.moveTo(px, py); else this.lineTo(px, py);
    }
  }
  private polys(): [number, number][][] {
    const all = this.cur.length ? [...this.path, this.cur] : this.path;
    return all.filter((p) => p.length > 1);
  }
  fill() {
    for (const poly of this.polys()) {
      const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
      const x0 = Math.max(0, Math.floor(Math.min(...xs))), x1 = Math.min(this.w - 1, Math.ceil(Math.max(...xs)));
      const y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(this.h - 1, Math.ceil(Math.max(...ys)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        let inside = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
          const [xi, yi] = poly[i], [xj, yj] = poly[j];
          if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (inside) this.px(x, y, this.fillStyle);
      }
    }
  }
  stroke() {
    const r = Math.max(0.5, this.lineWidth / 2);
    for (const poly of this.polys()) for (let i = 1; i < poly.length; i++) {
      const [ax, ay] = poly[i - 1], [bx, by] = poly[i];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
      for (let s = 0; s <= steps; s++) {
        const cx = ax + ((bx - ax) * s) / steps, cy = ay + ((by - ay) * s) / steps;
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++)
          if (dx * dx + dy * dy <= r * r + 0.5) this.px(cx + dx, cy + dy, this.strokeStyle);
      }
    }
  }
  private fontPx() { const m = this.font.match(/(\d+(?:\.\d+)?)px/); return m ? +m[1] : 16; }
  measureText(t: string) { return { width: t.length * this.fontPx() * 0.8 }; }
  fillText(t: string, x: number, y: number) {
    const cell = this.fontPx() / 5, w = t.length * 4 * cell - cell;
    let cx = this.textAlign === "center" ? x - w / 2 : x;
    const top = this.textBaseline === "middle" ? y - this.fontPx() / 2 : y - this.fontPx();
    for (const ch of t.toUpperCase()) {
      const glyph = FONT3x5[ch] ?? FONT3x5[" "];
      glyph.forEach((row, ry) => row.split("").forEach((bit, rx) => {
        if (bit === "1") this.fillRect(cx + rx * cell, top + ry * cell, cell, cell);
      }));
      cx += 4 * cell;
    }
  }
}
const texCache = new Map<string, THREE.Texture>();
function paintTex(key: string, w: number, h: number, draw: (g: G, r: () => number) => void): THREE.Texture {
  const hit = texCache.get(key);
  if (hit) return hit;
  const r = rngOf([...key].reduce((s, c) => s * 31 + c.charCodeAt(0), 7));
  let tex: THREE.Texture;
  const doc = (globalThis as { document?: Document }).document;
  if (doc?.createElement) {
    const cv = doc.createElement("canvas"); cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d");
    if (!ctx) throw new Error(`environment: 2d canvas context unavailable for texture "${key}"`);
    draw(ctx as unknown as G, r);
    tex = new THREE.CanvasTexture(cv);
  } else {
    const pix = new Pix(w, h);
    draw(pix, r);
    tex = new THREE.DataTexture(pix.data, w, h);
    tex.flipY = true;
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  texCache.set(key, tex);
  return tex;
}
/** fitText-style fit: largest px whose measured lines fit the box; throws if a
 *  single word cannot fit even at minPx (fix the board geometry, never clip). */
function fitText(g: G, text: string, maxW: number, maxH: number, maxLines = 2) {
  const words = text.split(/\s+/).filter(Boolean);
  for (let px = Math.floor(maxH); px >= 10; px -= 2) {
    g.font = `bold ${px}px Georgia, 'Times New Roman', serif`;
    const lines: string[] = []; let cur = ""; let ok = true;
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (g.measureText(next).width <= maxW) { cur = next; continue; }
      if (!cur) { ok = false; break; }
      lines.push(cur); cur = w;
    }
    if (cur) lines.push(cur);
    if (ok && lines.length <= maxLines && lines.length * px * 1.15 <= maxH)
      return { px, lines, lineHeight: px * 1.15 };
  }
  throw new Error(`environment: sign text "${text}" does not fit its board (${maxW}x${maxH}px) — widen the board`);
}

// ---------- painted texture library ----------
const blotch = (g: G, r: () => number, w: number, h: number, cols: string[], n: number, sMin: number, sMax: number) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[Math.floor(r() * cols.length) % cols.length];
    g.beginPath();
    g.ellipse(r() * w, r() * h, sMin + r() * (sMax - sMin), (sMin + r() * (sMax - sMin)) * 0.55, r() * 3, 0, 7);
    g.fill();
  }
};
const inkStroke = (g: G, pts: [number, number][], wdt = 2.5, col = "rgba(42,30,46,.55)") => {
  g.strokeStyle = col; g.lineWidth = wdt; g.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
  g.stroke();
};
const TEX = {
  sand: () => paintTex("sand", 512, 512, (g, r) => {
    g.fillStyle = "#e8b96a"; g.fillRect(0, 0, 512, 512);
    blotch(g, r, 512, 512, ["rgba(255,220,150,.35)", "rgba(196,138,62,.30)", "rgba(240,190,110,.4)"], 90, 18, 70);
    for (let i = 0; i < 26; i++) { // wind ripples
      const y = r() * 512; inkStroke(g, [[r() * 200, y], [200 + r() * 150, y - 6 + r() * 12], [380 + r() * 132, y]], 2, "rgba(160,105,45,.35)");
    }
    blotch(g, r, 512, 512, ["rgba(120,80,40,.5)", "rgba(255,240,200,.6)"], 260, 1.5, 4);
  }),
  paving: () => paintTex("paving", 512, 512, (g, r) => {
    g.fillStyle = "#c99a5e"; g.fillRect(0, 0, 512, 512);
    const cols = ["#e6c188", "#dbb276", "#eed09c", "#d2a468", "#e2b57e"];
    for (let row = 0; row < 6; row++) for (let col = 0; col < 4; col++) {
      const x = col * 128 + (row % 2) * 40 - 20, y = row * 86;
      g.fillStyle = cols[Math.floor(r() * cols.length) % cols.length];
      g.beginPath();
      g.moveTo(x + 6, y + 8); g.lineTo(x + 118, y + 4); g.lineTo(x + 124, y + 78); g.lineTo(x + 10, y + 82);
      g.closePath(); g.fill();
      g.strokeStyle = "rgba(42,30,46,.6)"; g.lineWidth = 4; g.stroke();
      blotch(g, r, 1, 1, ["rgba(255,255,255,.12)"], 0, 1, 2);
      g.fillStyle = "rgba(255,246,220,.18)";
      g.beginPath(); g.ellipse(x + 40 + r() * 40, y + 26, 26, 10, -0.3, 0, 7); g.fill();
    }
  }),
  stone: () => paintTex("stone", 512, 512, (g, r) => {
    g.fillStyle = "#e3c491"; g.fillRect(0, 0, 512, 512);
    blotch(g, r, 512, 512, ["rgba(255,238,196,.4)", "rgba(178,134,78,.32)", "rgba(214,178,120,.4)"], 70, 16, 64);
    for (let row = 0; row < 5; row++) {
      const y = row * 103;
      inkStroke(g, [[0, y], [512, y + 3]], 4, "rgba(42,30,46,.5)");
      for (let col = 0; col < 3; col++) {
        const x = col * 171 + (row % 2) * 80;
        inkStroke(g, [[x, y], [x + 3, y + 103]], 4, "rgba(42,30,46,.5)");
      }
    }
    blotch(g, r, 512, 512, ["rgba(110,80,45,.45)"], 160, 1.5, 4);
  }),
  mudbrick: () => paintTex("mudbrick", 512, 512, (g, r) => {
    g.fillStyle = "#c98d54"; g.fillRect(0, 0, 512, 512);
    const cols = ["#d69c60", "#bd8048", "#e0aa6c", "#c9905a"];
    for (let row = 0; row < 9; row++) for (let col = 0; col < 5; col++) {
      const x = col * 104 + (row % 2) * 52 - 26, y = row * 57;
      g.fillStyle = cols[Math.floor(r() * cols.length) % cols.length];
      g.fillRect(x + 3, y + 3, 98, 51);
      g.strokeStyle = "rgba(70,45,25,.55)"; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x + 3, y + 3); g.lineTo(x + 101, y + 3); g.lineTo(x + 101, y + 54); g.lineTo(x + 3, y + 54); g.closePath(); g.stroke();
    }
    blotch(g, r, 512, 512, ["rgba(255,220,170,.25)", "rgba(120,75,40,.25)"], 50, 12, 44);
  }),
  hiero: () => paintTex("hiero", 256, 512, (g, r) => {
    g.fillStyle = "#e8c88f"; g.fillRect(0, 0, 256, 512);
    blotch(g, r, 256, 512, ["rgba(255,240,205,.4)", "rgba(180,135,80,.3)"], 40, 12, 46);
    const cols = ["#1d6f8e", "#c33f2e", "#e0a11c", "#2e7d4f", "#274690"];
    for (let row = 0; row < 9; row++) for (let col = 0; col < 3; col++) {
      const x = 42 + col * 86, y = 34 + row * 54, c = cols[Math.floor(r() * cols.length) % cols.length];
      g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 4;
      const kind = Math.floor(r() * 5);
      g.beginPath();
      if (kind === 0) { g.arc(x, y, 13, 0, 7); g.stroke(); g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
      else if (kind === 1) { g.moveTo(x - 15, y + 10); g.lineTo(x, y - 14); g.lineTo(x + 15, y + 10); g.closePath(); g.stroke(); }
      else if (kind === 2) { g.ellipse(x, y, 17, 8, 0, 0, 7); g.stroke(); g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill(); }
      else if (kind === 3) { g.moveTo(x - 14, y); g.lineTo(x - 5, y - 9); g.lineTo(x + 4, y); g.lineTo(x + 14, y - 9); g.stroke(); g.beginPath(); g.moveTo(x - 14, y + 10); g.lineTo(x - 5, y + 1); g.lineTo(x + 4, y + 10); g.lineTo(x + 14, y + 1); g.stroke(); }
      else { g.moveTo(x, y - 15); g.lineTo(x, y + 14); g.moveTo(x - 11, y - 4); g.lineTo(x + 11, y - 4); g.stroke(); g.beginPath(); g.arc(x, y - 15, 6, 0, 7); g.stroke(); }
    }
    inkStroke(g, [[14, 0], [14, 512]], 5, "rgba(42,30,46,.65)");
    inkStroke(g, [[242, 0], [242, 512]], 5, "rgba(42,30,46,.65)");
  }),
  awning: (a: string, b: string) => paintTex(`awn-${a}-${b}`, 256, 256, (g, r) => {
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(i * 32, 0, 32, 256); }
    blotch(g, r, 256, 256, ["rgba(255,255,255,.14)", "rgba(60,30,20,.12)"], 40, 10, 38);
    for (let i = 0; i <= 8; i++) inkStroke(g, [[i * 32, 0], [i * 32, 256]], 2.5, "rgba(42,30,46,.4)");
  }),
  papyrus: () => paintTex("papyrus", 256, 256, (g, r) => {
    g.fillStyle = "#f0dcae"; g.fillRect(0, 0, 256, 256);
    blotch(g, r, 256, 256, ["rgba(255,248,225,.5)", "rgba(198,160,100,.35)"], 40, 10, 40);
    for (let row = 0; row < 10; row++) { // ink script lines
      let x = 22; const y = 26 + row * 23;
      while (x < 210) { const w = 8 + r() * 22; inkStroke(g, [[x, y], [x + w, y - 2 + r() * 4]], 3, "rgba(60,42,30,.75)"); x += w + 9; }
    }
  }),
  mosaic: () => paintTex("mosaic", 512, 512, (g, r) => {
    g.fillStyle = "#e9d3a2"; g.fillRect(0, 0, 512, 512);
    const rings: [number, string][] = [[246, "#274690"], [224, "#e0a11c"], [196, "#1d8e7a"], [120, "#c33f2e"], [64, "#e0a11c"]];
    for (const [rad, c] of rings) { g.fillStyle = c; g.beginPath(); g.arc(256, 256, rad, 0, 7); g.fill(); }
    g.fillStyle = "#f4e3b8"; g.beginPath(); g.arc(256, 256, 176, 0, 7); g.fill();
    for (let i = 0; i < 16; i++) { // sun rays
      const a = (i / 16) * Math.PI * 2;
      inkStroke(g, [[256 + Math.cos(a) * 70, 256 + Math.sin(a) * 70], [256 + Math.cos(a) * 168, 256 + Math.sin(a) * 168]], 9, i % 2 ? "#e0a11c" : "#c33f2e");
    }
    g.fillStyle = "#f7c948"; g.beginPath(); g.arc(256, 256, 56, 0, 7); g.fill();
    g.strokeStyle = "rgba(42,30,46,.7)"; g.lineWidth = 5; g.beginPath(); g.arc(256, 256, 56, 0, 7); g.stroke();
    blotch(g, r, 512, 512, ["rgba(255,255,255,.12)", "rgba(90,60,30,.12)"], 120, 3, 9);
  }),
  water: () => paintTex("nile", 512, 256, (g, r) => {
    g.fillStyle = "#1288a8"; g.fillRect(0, 0, 512, 256);
    blotch(g, r, 512, 256, ["rgba(20,170,200,.5)", "rgba(10,90,140,.45)", "rgba(90,220,225,.35)"], 70, 16, 60);
    for (let i = 0; i < 60; i++) {
      const x = r() * 512, y = r() * 256, w = 22 + r() * 60;
      inkStroke(g, [[x, y], [x + w / 2, y - 4], [x + w, y]], 3.5, r() > 0.4 ? "rgba(220,250,255,.75)" : "rgba(10,70,110,.5)");
    }
  }),
  globe: () => paintTex("globe", 1024, 512, (g, r) => {
    g.fillStyle = "#1668b4"; g.fillRect(0, 0, 1024, 512);
    blotch(g, r, 1024, 512, ["rgba(40,150,220,.45)", "rgba(10,70,150,.4)"], 90, 24, 90);
    // stylised ancient world: Africa + Europe + Asia blobs, painted ink coast
    const land = (pts: [number, number][], c: string) => {
      g.fillStyle = c; g.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
      g.closePath(); g.fill();
      g.strokeStyle = "rgba(42,30,46,.75)"; g.lineWidth = 5; g.stroke();
    };
    land([[430, 210], [520, 195], [575, 235], [560, 320], [515, 415], [475, 445], [450, 370], [425, 290]], "#e8b96a"); // Africa
    land([[430, 200], [470, 130], [545, 105], [600, 130], [575, 185], [520, 198], [465, 205]], "#7ab648"); // Europe
    land([[590, 120], [720, 85], [860, 110], [900, 180], [800, 215], [700, 260], [640, 200], [600, 165]], "#d9a44e"); // Asia
    land([[640, 215], [690, 260], [665, 330], [630, 275]], "#7ab648"); // India
    land([[120, 140], [260, 110], [320, 180], [270, 260], [200, 300], [150, 225]], "#7ab648"); // Americas hint
    land([[230, 300], [300, 320], [285, 420], [240, 400]], "#d9a44e");
    blotch(g, r, 1024, 512, ["rgba(255,240,200,.25)", "rgba(90,140,60,.3)"], 90, 8, 30);
    for (let i = 0; i < 7; i++) inkStroke(g, [[0, 64 + i * 64], [1024, 64 + i * 64]], 2, "rgba(255,255,255,.28)"); // lat lines
    for (let i = 0; i < 12; i++) inkStroke(g, [[i * 86, 0], [i * 86, 512]], 2, "rgba(255,255,255,.22)");
  }),
  facade: () => paintTex("facade", 512, 512, (g, r) => {
    g.fillStyle = "#eccd97"; g.fillRect(0, 0, 512, 512);
    blotch(g, r, 512, 512, ["rgba(255,242,210,.45)", "rgba(190,145,85,.3)"], 60, 16, 60);
    for (let i = 0; i < 4; i++) { // arched niches with scroll dots
      const x = 64 + i * 128;
      g.fillStyle = "#8a5a34"; g.beginPath();
      g.moveTo(x - 34, 430); g.lineTo(x - 34, 190); g.ellipse(x, 190, 34, 44, 0, Math.PI, 0); g.lineTo(x + 34, 430);
      g.closePath(); g.fill();
      g.strokeStyle = "rgba(42,30,46,.7)"; g.lineWidth = 5; g.stroke();
      for (let s = 0; s < 14; s++) {
        g.fillStyle = ["#f0dcae", "#e3c491", "#d9b878"][s % 3];
        g.beginPath(); g.arc(x - 20 + (s % 4) * 14, 250 + Math.floor(s / 4) * 42, 6.5, 0, 7); g.fill();
        g.strokeStyle = "rgba(90,60,30,.8)"; g.lineWidth = 2; g.stroke();
      }
    }
    inkStroke(g, [[0, 96], [512, 96]], 7, "#c33f2e");
    inkStroke(g, [[0, 116], [512, 116]], 4, "#1d6f8e");
  }),
  wood: () => paintTex("wood", 256, 256, (g, r) => {
    g.fillStyle = "#9a683c"; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5; i++) {
      g.fillStyle = ["#a87444", "#8f5f34", "#b07c48"][i % 3];
      g.fillRect(0, i * 52, 256, 48);
      inkStroke(g, [[0, i * 52], [256, i * 52]], 4, "rgba(42,30,46,.55)");
      for (let k = 0; k < 4; k++) inkStroke(g, [[r() * 120, i * 52 + 12 + r() * 28], [140 + r() * 116, i * 52 + 12 + r() * 28]], 2, "rgba(70,45,22,.5)");
    }
  }),
};

// ---------- two-tone warm-lit / cool-shade materials ----------
const SUN_DIR = new THREE.Vector3(0.45, 0.85, 0.55).normalize();
const shadeUniforms = {
  uSunDir: { value: SUN_DIR },
  uWarm: { value: new THREE.Color(1.14, 1.04, 0.88) },
  uCool: { value: new THREE.Color(0.62, 0.68, 0.92) },
};
function twoTone<T extends THREE.MeshLambertMaterial>(m: T): T {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shadeUniforms);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vNw;")
      .replace("#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>
         vec3 nrm = normal;
         #ifdef USE_INSTANCING
           nrm = mat3(instanceMatrix) * nrm;
         #endif
         vNw = normalize(mat3(modelMatrix) * nrm);`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>",
        "#include <common>\nvarying vec3 vNw;\nuniform vec3 uSunDir;\nuniform vec3 uWarm;\nuniform vec3 uCool;")
      .replace("#include <color_fragment>",
        `#include <color_fragment>
         float ndl = dot(normalize(vNw), uSunDir) * 0.5 + 0.5;
         diffuseColor.rgb *= mix(uCool, uWarm, smoothstep(0.18, 0.92, ndl));`);
  };
  m.customProgramCacheKey = () => "eratosthenes-two-tone";
  return m;
}
const MAT = new Map<string, THREE.MeshLambertMaterial>();
const mat = (c: string) => {
  let m = MAT.get(c);
  if (!m) { m = twoTone(new THREE.MeshLambertMaterial({ color: new THREE.Color(c) })); MAT.set(c, m); }
  return m;
};
const TMAT = new Map<string, THREE.MeshLambertMaterial>();
const texMat = (key: string, tex: THREE.Texture, rx = 1, ry = 1) => {
  const k = `${key}|${rx}|${ry}`;
  let m = TMAT.get(k);
  if (!m) {
    const t = rx === 1 && ry === 1 ? tex : tex.clone();
    if (t !== tex) { t.repeat.set(rx, ry); t.needsUpdate = true; }
    m = twoTone(new THREE.MeshLambertMaterial({ map: t }));
    TMAT.set(k, m);
  }
  return m;
};
const basic = (c: string, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(c), transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });

// ---------- geometry helpers (cached, ink-edged) ----------
const GEO = new Map<string, THREE.BufferGeometry>();
const geo = (key: string, make: () => THREE.BufferGeometry) => {
  let g = GEO.get(key);
  if (!g) { g = make(); GEO.set(key, g); }
  return g;
};
const r2 = (n: number) => Math.round(n * 40) / 40;
const inkMat = new THREE.LineBasicMaterial({ color: new THREE.Color(INK), transparent: true, opacity: 0.55 });
function mesh(parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material,
  x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, ink = false): THREE.Mesh {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  o.castShadow = true; o.receiveShadow = true;
  if (ink) {
    const e = new THREE.LineSegments(
      geo(`e:${g.uuid}`, () => new THREE.EdgesGeometry(g, 24)), inkMat);
    e.raycast = () => undefined;
    o.add(e);
  }
  parent.add(o);
  return o;
}
/** box, y = base */
const box = (p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material | string,
  x: number, y: number, z: number, ry = 0, ink = false) =>
  mesh(p, geo(`b${r2(w)},${r2(h)},${r2(d)}`, () => new THREE.BoxGeometry(w, h, d)),
    typeof m === "string" ? mat(m) : m, x, y + h / 2, z, 0, ry, 0, ink);
/** cylinder, y = base, r0 bottom r1 top */
const cyl = (p: THREE.Object3D, r0: number, r1: number, h: number, m: THREE.Material | string,
  x: number, y: number, z: number, seg = 14, ink = false) =>
  mesh(p, geo(`c${r2(r0)},${r2(r1)},${r2(h)},${seg}`, () => new THREE.CylinderGeometry(r1, r0, h, seg)),
    typeof m === "string" ? mat(m) : m, x, y + h / 2, z, 0, 0, 0, ink);
/** sphere, y = centre */
const ball = (p: THREE.Object3D, r: number, m: THREE.Material | string,
  x: number, y: number, z: number, sy = 1, sx = 1, sz = 1) => {
  const o = mesh(p, geo(`s${r2(r)}`, () => new THREE.SphereGeometry(r, 18, 13)),
    typeof m === "string" ? mat(m) : m, x, y, z);
  o.scale.set(sx, sy, sz);
  return o;
};
const cone = (p: THREE.Object3D, r: number, h: number, m: THREE.Material | string,
  x: number, y: number, z: number, seg = 14, ink = false) =>
  mesh(p, geo(`k${r2(r)},${r2(h)},${seg}`, () => new THREE.ConeGeometry(r, h, seg)),
    typeof m === "string" ? mat(m) : m, x, y + h / 2, z, 0, 0, 0, ink);
const torus = (p: THREE.Object3D, r: number, t: number, m: THREE.Material | string,
  x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2) =>
  mesh(p, geo(`t${r2(r)},${r2(t)},${r2(arc)}`, () => new THREE.TorusGeometry(r, t, 8, 28, arc)),
    typeof m === "string" ? mat(m) : m, x, y, z, rx, ry, rz);
/** tube between two points */
const tube = (p: THREE.Object3D, a: V3, b: V3, r: number, m: THREE.Material | string) => {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const o = mesh(p, geo(`u${r2(r)},${r2(len)}`, () => new THREE.CylinderGeometry(r, r, len, 8)),
    typeof m === "string" ? mat(m) : m);
  o.position.copy(va).add(vb).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
  return o;
};
const grp = (p: THREE.Object3D, x = 0, y = 0, z = 0, ry = 0) => {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g); return g;
};
type Inst = { x: number; y: number; z: number; s?: number; sy?: number; ry?: number; rz?: number; c?: string };
function instanced(p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, list: Inst[]) {
  const im = new THREE.InstancedMesh(g, m, list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(),
    v = new THREE.Vector3(), sc = new THREE.Vector3();
  list.forEach((t, i) => {
    e.set(0, t.ry ?? 0, t.rz ?? 0); q.setFromEuler(e);
    v.set(t.x, t.y, t.z); sc.set(t.s ?? 1, t.sy ?? t.s ?? 1, t.s ?? 1);
    m4.compose(v, q, sc); im.setMatrixAt(i, m4);
    if (t.c) im.setColorAt(i, new THREE.Color(t.c));
  });
  im.receiveShadow = true; im.castShadow = false;
  p.add(im);
  return im;
}

// ---------- signs: fitText board, frame never smaller than text ----------
const signs: THREE.Object3D[] = [];
function sign(parent: THREE.Object3D, text: string, x: number, y: number, z: number,
  w: number, h: number, opts: { bg?: string; fg?: string; trim?: string; posts?: boolean } = {}) {
  const bg = opts.bg ?? "#274690", fg = opts.fg ?? "#fdf3d8", trim = opts.trim ?? "#e0a11c";
  const g = grp(parent, x, y, z);
  const cw = 640, ch = Math.max(96, Math.round((640 * h) / w));
  const tex = paintTex(`sign:${text}:${bg}`, cw, ch, (c) => {
    c.fillStyle = bg; c.fillRect(0, 0, cw, ch);
    c.strokeStyle = trim; c.lineWidth = 14;
    c.beginPath(); c.moveTo(12, 12); c.lineTo(cw - 12, 12); c.lineTo(cw - 12, ch - 12); c.lineTo(12, ch - 12); c.closePath(); c.stroke();
    c.strokeStyle = "rgba(42,30,46,.8)"; c.lineWidth = 4;
    c.beginPath(); c.moveTo(26, 26); c.lineTo(cw - 26, 26); c.lineTo(cw - 26, ch - 26); c.lineTo(26, ch - 26); c.closePath(); c.stroke();
    const fitted = fitText(c, text, cw - 90, ch - 64, 1);
    c.font = `bold ${fitted.px}px Georgia, 'Times New Roman', serif`;
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillStyle = "rgba(20,14,30,.85)";
    c.fillText(fitted.lines[0], cw / 2 + 3, ch / 2 + 4);
    c.fillStyle = fg;
    c.fillText(fitted.lines[0], cw / 2, ch / 2);
  });
  box(g, w + 0.22, h + 0.22, 0.14, trim, 0, -h / 2 - 0.11, -0.05, 0, true);
  const face = mesh(g, geo(`pl${r2(w)},${r2(h)}`, () => new THREE.PlaneGeometry(w, h)),
    new THREE.MeshBasicMaterial({ map: tex }), 0, 0, 0.03);
  face.castShadow = false;
  if (opts.posts) {
    cyl(g, 0.07, 0.07, y - h / 2, "#6e4a2a", -w / 2 + 0.3, -y, -0.1, 8);
    cyl(g, 0.07, 0.07, y - h / 2, "#6e4a2a", w / 2 - 0.3, -y, -0.1, 8);
  }
  g.name = `sign:${text}`;
  signs.push(g);
  return g;
}

// ---------- animation registries (update() drives these, absolute values) ----------
type Anim = {
  flags: { g: THREE.Group; phase: number }[];
  palmCrowns: { g: THREE.Group; phase: number }[];
  camelHeads: { g: THREE.Group; phase: number }[];
  clouds: { g: THREE.Group; x: number; phase: number }[];
  birds: { g: THREE.Group; off: number; y: number }[];
  armillary: THREE.Group | null;
  globe: THREE.Group | null;
  globeArc: THREE.Object3D[];
  shadowArc: THREE.Object3D[];
  shadowWedge: THREE.Mesh | null;
  sunRays: THREE.Mesh[];
  wellWater: THREE.Mesh | null;
  wellSunSpot: THREE.Mesh | null;
  nileTex: THREE.Texture | null;
  starMat: THREE.PointsMaterial | null;
  flames: { g: THREE.Group; phase: number }[];
};
const newAnim = (): Anim => ({
  flags: [], palmCrowns: [], camelHeads: [], clouds: [], birds: [],
  armillary: null, globe: null, globeArc: [], shadowArc: [],
  shadowWedge: null, sunRays: [], wellWater: null, wellSunSpot: null,
  nileTex: null, starMat: null, flames: [],
});

// ---------- prop dictionary (guarded lookup — unknown name throws) ----------
type Opts = { ry?: number; s?: number; c?: string; seed?: number };
type Builder = (A: Anim, p: THREE.Object3D, x: number, z: number, o: Opts) => THREE.Group;
const usage = new Map<string, number>();

const PROPS: Record<string, Builder> = {
  column: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1;
    box(g, 0.85 * s, 0.28 * s, 0.85 * s, texMat("stone", TEX.stone()), 0, 0, 0, 0, true);
    cyl(g, 0.34 * s, 0.28 * s, 3.9 * s, texMat("stone", TEX.stone(), 2, 3), 0, 0.28 * s, 0, 16);
    torus(g, 0.33 * s, 0.07 * s, "#c33f2e", 0, 4.05 * s, 0, Math.PI / 2);
    box(g, 0.9 * s, 0.3 * s, 0.9 * s, "#e0a11c", 0, 4.18 * s, 0, 0, true);
    return g;
  },
  scrollShelf: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 11);
    const wood = texMat("wood", TEX.wood());
    box(g, 2.2, 3.1, 0.16, wood, 0, 0, -0.34, 0, true);
    for (const sx of [-1.04, 1.04]) box(g, 0.14, 3.1, 0.8, wood, sx, 0, 0);
    box(g, 2.3, 0.16, 0.9, "#c33f2e", 0, 3.1, 0, 0, true);
    const scrolls: Inst[] = [];
    const cols = ["#f0dcae", "#e8cf9e", "#f6e8c4", "#dfc084"];
    for (let shelf = 0; shelf < 4; shelf++) {
      box(g, 2.1, 0.1, 0.78, wood, 0, 0.32 + shelf * 0.72, 0);
      for (let i = 0; i < 9; i++)
        scrolls.push({ x: -0.88 + i * 0.22, y: 0.62 + shelf * 0.72, z: -0.08 + r() * 0.22,
          s: 0.85 + r() * 0.3, c: cols[Math.floor(r() * 4) % 4] });
    }
    const im = instanced(g, geo("scroll", () => new THREE.CylinderGeometry(0.085, 0.085, 0.62, 10)),
      twoTone(new THREE.MeshLambertMaterial({ color: new THREE.Color("#ffffff") })), scrolls);
    im.rotation.x = Math.PI / 2;
    return g;
  },
  papyrusBundle: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 23);
    cyl(g, 0.34, 0.26, 0.75, "#b5672e", 0, 0, 0, 12, true);
    torus(g, 0.33, 0.045, "#7a4a22", 0, 0.72, 0, Math.PI / 2);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const sc = cyl(g, 0.055, 0.055, 1.15 + r() * 0.35, texMat("papyrus", TEX.papyrus()),
        Math.cos(a) * 0.16, 0.55, Math.sin(a) * 0.16, 8);
      sc.rotation.set(Math.sin(a) * 0.22, 0, Math.cos(a) * 0.22);
      torus(g, 0.06, 0.02, "#c33f2e", Math.cos(a) * 0.2, 1.15, Math.sin(a) * 0.2, Math.PI / 2);
    }
    return g;
  },
  armillary: (A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1;
    cyl(g, 0.5 * s, 0.62 * s, 0.9 * s, texMat("stone", TEX.stone()), 0, 0, 0, 12, true);
    const rings = grp(g, 0, 1.75 * s, 0);
    ball(rings, 0.3 * s, texMat("globe", TEX.globe()), 0, 0, 0);
    torus(rings, 0.72 * s, 0.045 * s, "#e0a11c", 0, 0, 0, Math.PI / 2);
    torus(rings, 0.72 * s, 0.045 * s, "#c98a1c", 0, 0, 0, 0, 0, 0.5);
    torus(rings, 0.72 * s, 0.045 * s, "#1d6f8e", 0, 0, 0, 0.9, 0.4, 0);
    tube(rings, [0, -0.95 * s, 0], [0, 0.95 * s, 0], 0.035 * s, "#8a5a1c");
    ball(rings, 0.09 * s, "#f7c948", 0, 1.0 * s, 0);
    A.armillary = rings;
    return g;
  },
  readingTable: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0);
    const wood = texMat("wood", TEX.wood());
    box(g, 2.0, 0.14, 1.0, wood, 0, 0.82, 0, 0, true);
    for (const [lx, lz] of [[-0.88, -0.38], [0.88, -0.38], [-0.88, 0.38], [0.88, 0.38]] as const)
      box(g, 0.13, 0.82, 0.13, wood, lx, 0, lz);
    const sheet = box(g, 1.25, 0.04, 0.78, texMat("papyrus", TEX.papyrus()), -0.15, 0.96, 0, 0.12);
    sheet.rotation.z = 0.03;
    cyl(g, 0.07, 0.07, 0.85, "#f0dcae", 0.72, 0.96, 0.18, 10).rotation.z = Math.PI / 2;
    cyl(g, 0.11, 0.08, 0.2, "#274690", 0.55, 0.96, -0.3, 10); // ink pot
    box(g, 1.7, 0.12, 0.42, wood, 0, 0.45, 0.85, 0, true); // bench
    for (const lx of [-0.72, 0.72]) box(g, 0.12, 0.45, 0.36, wood, lx, 0, 0.85);
    return g;
  },
  amphora: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1, c = o.c ?? "#c96a35";
    ball(g, 0.42 * s, c, 0, 0.55 * s, 0, 1.25);
    cyl(g, 0.16 * s, 0.22 * s, 0.42 * s, c, 0, 0.95 * s, 0, 12);
    torus(g, 0.23 * s, 0.05 * s, "#8a4520", 0, 1.38 * s, 0, Math.PI / 2);
    torus(g, 0.43 * s, 0.035 * s, "#274690", 0, 0.72 * s, 0, Math.PI / 2);
    tube(g, [-0.2 * s, 1.25 * s, 0], [-0.46 * s, 0.85 * s, 0], 0.05 * s, c);
    tube(g, [0.2 * s, 1.25 * s, 0], [0.46 * s, 0.85 * s, 0], 0.05 * s, c);
    cyl(g, 0.2 * s, 0.26 * s, 0.12 * s, "#8a4520", 0, 0, 0, 12);
    return g;
  },
  brazier: (A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1;
    cyl(g, 0.16 * s, 0.3 * s, 0.95 * s, "#5a4632", 0, 0, 0, 10);
    cyl(g, 0.52 * s, 0.3 * s, 0.34 * s, "#8a5a2e", 0, 0.95 * s, 0, 14, true);
    const flame = grp(g, 0, 1.3 * s, 0);
    cone(flame, 0.3 * s, 0.75 * s, basic("#f07818", 0.9), 0, 0, 0, 10).castShadow = false;
    cone(flame, 0.18 * s, 0.55 * s, basic("#f7c948", 0.95), 0.06 * s, 0.08 * s, 0, 10).castShadow = false;
    A.flames.push({ g: flame, phase: (o.seed ?? 1) * 1.7 });
    return g;
  },
  bannerPole: (A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1, c = o.c ?? "#c33f2e";
    cyl(g, 0.07 * s, 0.09 * s, 4.6 * s, "#6e4a2a", 0, 0, 0, 9);
    ball(g, 0.13 * s, "#e0a11c", 0, 4.72 * s, 0);
    const flag = grp(g, 0, 4.45 * s, 0);
    const cloth = mesh(flag, geo("flag", () => new THREE.PlaneGeometry(1.5, 0.85, 6, 1)),
      twoTone(new THREE.MeshLambertMaterial({ color: new THREE.Color(c), side: THREE.DoubleSide })),
      0.78 * s, -0.45 * s, 0);
    cloth.scale.set(s, s, s);
    const sun = mesh(flag, geo("flagSun", () => new THREE.CircleGeometry(0.24, 18)),
      basic("#f7c948"), 0.78 * s, -0.45 * s, 0.02);
    sun.scale.set(s, s, s); sun.castShadow = false;
    A.flags.push({ g: flag, phase: (o.seed ?? 1) * 2.3 });
    return g;
  },
  palm: (A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1, r = rngOf(o.seed ?? 7);
    const lean = (r() - 0.5) * 0.16;
    let px = 0, py = 0;
    for (let i = 0; i < 5; i++) {
      const seg = cyl(g, (0.24 - i * 0.025) * s, (0.215 - i * 0.025) * s, 0.95 * s,
        i % 2 ? "#8a6238" : "#9a703f", px, py, 0, 10);
      seg.rotation.z = lean;
      px += Math.sin(-lean) * 0.9 * s; py += 0.9 * s;
    }
    const crown = grp(g, px, py + 0.15 * s, 0);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + r() * 0.3;
      const frond = grp(crown, 0, 0, 0, a);
      const leaf = cone(frond, 0.3 * s, 2.5 * s, i % 2 ? "#2e8e4f" : "#37a85c", 1.15 * s, 0.32 * s, 0, 7);
      leaf.rotation.z = -Math.PI / 2 + 0.42;
      leaf.scale.set(1, 1, 0.28);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ball(crown, 0.14 * s, "#e08a1c", Math.cos(a) * 0.3 * s, -0.22 * s, Math.sin(a) * 0.3 * s);
    }
    A.palmCrowns.push({ g: crown, phase: (o.seed ?? 1) * 1.31 });
    return g;
  },
  sphinx: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1;
    const stone = texMat("stone", TEX.stone(), 2, 1);
    box(g, 1.5 * s, 0.35 * s, 2.6 * s, stone, 0, 0, 0, 0, true);
    ball(g, 0.62 * s, stone, 0, 0.85 * s, -0.45 * s, 0.95, 1, 1.7);
    for (const sx of [-0.42, 0.42]) box(g, 0.34 * s, 0.4 * s, 1.5 * s, stone, sx * s, 0.35 * s, 0.75 * s, 0, true);
    ball(g, 0.44 * s, "#e8c88f", 0, 1.85 * s, 0.55 * s, 1.15);
    cone(g, 0.62 * s, 1.0 * s, "#274690", 0, 1.55 * s, 0.42 * s, 12).rotation.x = 0.35; // nemes headdress
    torus(g, 0.46 * s, 0.07 * s, "#e0a11c", 0, 2.12 * s, 0.55 * s, Math.PI / 2.4);
    ball(g, 0.07 * s, INK, -0.16 * s, 1.92 * s, 0.95 * s);
    ball(g, 0.07 * s, INK, 0.16 * s, 1.92 * s, 0.95 * s);
    return g;
  },
  ladder: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0);
    const wood = texMat("wood", TEX.wood());
    for (const sx of [-0.34, 0.34]) {
      const rail = box(g, 0.1, 3.6, 0.1, wood, sx, 0, 0);
      rail.rotation.x = -0.22; rail.position.z = 0.38;
    }
    for (let i = 0; i < 8; i++)
      cyl(g, 0.045, 0.045, 0.68, wood, 0, 0.4 + i * 0.42, 0.78 - i * 0.093, 8).rotation.z = Math.PI / 2;
    return g;
  },
  codexStack: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 5);
    const cols = ["#c33f2e", "#274690", "#1d8e7a", "#7a3a8e", "#e0a11c"];
    let y = 0;
    for (let i = 0; i < 5; i++) {
      const h = 0.16 + r() * 0.08;
      box(g, 0.85 - i * 0.05, h, 0.62 - i * 0.03, cols[i % 5], (r() - 0.5) * 0.1, y, (r() - 0.5) * 0.08, (r() - 0.5) * 0.5, true);
      box(g, 0.78 - i * 0.05, h * 0.6, 0.56 - i * 0.03, "#f0dcae", 0.05, y + h * 0.2, 0, (r() - 0.5) * 0.5);
      y += h + 0.015;
    }
    return g;
  },
  pottedPlant: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1;
    cyl(g, 0.3 * s, 0.42 * s, 0.6 * s, "#b5672e", 0, 0, 0, 12, true);
    torus(g, 0.42 * s, 0.06 * s, "#8a4520", 0, 0.6 * s, 0, Math.PI / 2);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const leaf = cone(g, 0.16 * s, 1.1 * s, i % 2 ? "#2e8e4f" : "#37a85c",
        Math.cos(a) * 0.22 * s, 0.55 * s, Math.sin(a) * 0.22 * s, 6);
      leaf.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55);
      leaf.scale.z = 0.4;
    }
    ball(g, 0.13 * s, "#e84a7a", 0.18 * s, 1.35 * s, 0.1 * s);
    ball(g, 0.11 * s, "#f7c948", -0.2 * s, 1.22 * s, -0.08 * s);
    return g;
  },
  lampPost: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0);
    cyl(g, 0.09, 0.13, 3.1, "#4a3a30", 0, 0, 0, 9);
    cyl(g, 0.34, 0.2, 0.16, "#e0a11c", 0, 3.1, 0, 10);
    ball(g, 0.24, basic("#ffe9a8"), 0, 3.45, 0).castShadow = false;
    cone(g, 0.42, 0.4, "#274690", 0, 3.62, 0, 10, true);
    return g;
  },
  obelisk: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0);
    if (o.s) g.scale.setScalar(o.s); // authored height 8.6 -> s=0.72 gives h=6.2
    box(g, 1.9, 0.55, 1.9, texMat("stone", TEX.stone()), 0, 0, 0, 0, true);
    box(g, 1.45, 0.45, 1.45, "#d9b878", 0, 0.55, 0, 0, true);
    const shaft = mesh(g, geo("obeliskShaft", () => new THREE.CylinderGeometry(0.42, 0.68, 6.4, 4)),
      texMat("hiero", TEX.hiero(), 1, 2), 0, 1.0 + 3.2, 0, 0, Math.PI / 4, 0, true);
    shaft.scale.set(1, 1, 1);
    cone(g, 0.62, 0.85, "#f7c948", 0, 7.4, 0, 4, true).rotation.y = Math.PI / 4;
    ball(g, 0.16, "#f7c948", 0, 8.42, 0);
    return g;
  },
  gnomonDial: (A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0);
    cyl(g, 1.85, 1.95, 0.22, texMat("mosaic", TEX.mosaic()), 0, 0, 0, 36, true);
    cyl(g, 0.09, 0.13, 2.3, "#6e4a2a", 0, 0.22, 0, 10); // the shadow stick
    ball(g, 0.17, "#f7c948", 0, 2.62, 0);
    // ground shadow: dark wedge pointing away from noon sun, on the dial
    const wedgeGeo = geo("shadowWedge", () => {
      const s = new THREE.Shape();
      s.moveTo(0, 0); s.lineTo(1.72, -0.34); s.lineTo(1.72, 0.34); s.closePath();
      return new THREE.ShapeGeometry(s);
    });
    const wedge = mesh(g, wedgeGeo, basic("#3a2c50", 0.55), 0, 0.245, 0, -Math.PI / 2, 0, 0.5);
    wedge.castShadow = false;
    A.shadowWedge = wedge;
    // angle arc: segments revealed draw-on by update() (u window)
    A.shadowArc = [];
    for (let i = 0; i < 18; i++) {
      const a = 0.5 + (i / 17) * 0.85;
      const seg = box(g, 0.3, 0.07, 0.13, i % 3 === 0 ? "#c33f2e" : "#e0a11c",
        Math.cos(a) * 1.38, 0.24, -Math.sin(a) * 1.38, -a);
      seg.castShadow = false;
      A.shadowArc.push(seg);
    }
    for (let i = 0; i < 12; i++) { // hour ticks
      const a = (i / 12) * Math.PI * 2;
      box(g, 0.09, 0.06, 0.34, "#274690", Math.cos(a) * 1.66, 0.23, Math.sin(a) * 1.66, -a + Math.PI / 2);
    }
    return g;
  },
  marketStall: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 3);
    const a = o.c ?? "#c33f2e";
    const wood = texMat("wood", TEX.wood());
    box(g, 2.5, 0.95, 1.25, wood, 0, 0, 0, 0, true);
    box(g, 2.65, 0.12, 1.4, "#e8cf9e", 0, 0.95, 0, 0, true);
    for (const [lx, lz] of [[-1.18, -0.55], [1.18, -0.55], [-1.18, 0.55], [1.18, 0.55]] as const)
      cyl(g, 0.06, 0.06, 2.6, "#6e4a2a", lx, 0, lz, 8);
    const roof = box(g, 2.95, 0.1, 1.85, texMat(`awn-${a}`, TEX.awning(a, "#fdf3d8")), 0, 2.62, 0, 0, true);
    roof.rotation.x = 0.16;
    for (let i = 0; i < 5; i++) // scalloped awning edge
      ball(g, 0.17, a, -1.2 + i * 0.6, 2.52, 0.88, 0.7);
    const goods = ["#f07818", "#e84a7a", "#7ab648", "#f7c948", "#8e44ad"];
    for (let pile = 0; pile < 3; pile++) {
      const gx = -0.8 + pile * 0.8;
      box(g, 0.68, 0.22, 0.68, wood, gx, 1.07, 0.1, (r() - 0.5) * 0.3, true);
      for (let i = 0; i < 7; i++)
        ball(g, 0.13, goods[(pile + i) % 5], gx - 0.2 + (i % 3) * 0.2, 1.36 + Math.floor(i / 3) * 0.16, 0.1 + ((i * 7) % 3 - 1) * 0.16);
    }
    cyl(g, 0.3, 0.24, 0.55, "#b5672e", -1.05, 0, 0.95, 10);
    ball(g, 0.3, "#f7c948", -1.05, 0.62, 0.95, 0.55); // grain heap
    return g;
  },
  crateStack: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 9);
    const wood = texMat("wood", TEX.wood());
    box(g, 0.95, 0.8, 0.95, wood, 0, 0, 0, 0.1, true);
    box(g, 0.8, 0.68, 0.8, wood, 0.08, 0.8, -0.05, -0.22, true);
    box(g, 0.7, 0.6, 0.7, wood, 0.95, 0, 0.25, 0.4, true);
    for (let i = 0; i < 5; i++)
      ball(g, 0.14, ["#f07818", "#e84a7a", "#7ab648"][i % 3], -0.25 + r() * 0.6, 1.58, -0.25 + r() * 0.45);
    return g;
  },
  barrel: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1;
    cyl(g, 0.42 * s, 0.42 * s, 1.05 * s, texMat("wood", TEX.wood(), 3, 1), 0, 0, 0, 14, true);
    ball(g, 0.46 * s, texMat("wood", TEX.wood(), 3, 1), 0, 0.52 * s, 0, 1.05);
    torus(g, 0.45 * s, 0.04 * s, "#4a3a30", 0, 0.85 * s, 0, Math.PI / 2);
    torus(g, 0.45 * s, 0.04 * s, "#4a3a30", 0, 0.2 * s, 0, Math.PI / 2);
    return g;
  },
  sackPile: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 4);
    const cols = ["#d9b878", "#c9a45e", "#e3c491"];
    for (let i = 0; i < 4; i++) {
      const sx = (i % 2) * 0.75 - 0.35, sz = Math.floor(i / 2) * 0.65 - 0.3;
      ball(g, 0.48, cols[i % 3], sx, 0.42, sz, 0.92, 1, 0.9);
      cone(g, 0.2, 0.34, cols[(i + 1) % 3], sx, 0.78, sz, 9);
      torus(g, 0.2, 0.035, "#8a5a2e", sx, 0.82, sz, Math.PI / 2);
    }
    ball(g, 0.46, cols[1], 0.05 + r() * 0.1, 1.18, 0, 0.9);
    cone(g, 0.19, 0.32, cols[0], 0.08, 1.52, 0, 9);
    return g;
  },
  camel: (A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1;
    const hide = o.c ?? "#c98d4e", dark = "#a8743a";
    ball(g, 0.85 * s, hide, 0, 1.85 * s, 0, 0.92, 1.45, 0.82); // body
    ball(g, 0.55 * s, hide, -0.05 * s, 2.55 * s, 0, 1.05, 1.0, 0.8); // hump
    const blanket = box(g, 1.15 * s, 0.14 * s, 1.25 * s,
      texMat("awn-#c33f2e", TEX.awning("#c33f2e", "#e0a11c")), -0.05 * s, 2.78 * s, 0, 0, true);
    blanket.rotation.z = 0.04;
    for (const sz of [-0.72, 0.72]) { // saddle packs
      box(g, 0.72 * s, 0.85 * s, 0.34 * s, texMat("wood", TEX.wood()), -0.05 * s, 1.95 * s, sz * s, 0, true);
      cyl(g, 0.16 * s, 0.16 * s, 0.7 * s, "#f0dcae", -0.05 * s, 2.85 * s, sz * s, 9).rotation.z = Math.PI / 2;
    }
    for (const [lx, lz] of [[-0.78, -0.34], [-0.78, 0.34], [0.78, -0.34], [0.78, 0.34]] as const) {
      tube(g, [lx * s, 1.55 * s, lz * s], [(lx + (lx > 0 ? 0.12 : -0.1)) * s, 0.85 * s, lz * s], 0.17 * s, hide);
      tube(g, [(lx + (lx > 0 ? 0.12 : -0.1)) * s, 0.85 * s, lz * s], [(lx + (lx > 0 ? 0.02 : -0.02)) * s, 0.12 * s, lz * s], 0.12 * s, dark);
      ball(g, 0.17 * s, dark, (lx + (lx > 0 ? 0.06 : 0.02)) * s, 0.1 * s, lz * s, 0.55, 1.25, 1);
    }
    tube(g, [-1.25 * s, 2.05 * s, 0], [-1.55 * s, 1.25 * s, 0], 0.09 * s, dark); // tail
    ball(g, 0.16 * s, "#6e4a2a", -1.58 * s, 1.12 * s, 0, 1.4);
    const head = grp(g, 1.12 * s, 2.3 * s, 0); // animated head+neck
    tube(head, [0, -0.25 * s, 0], [0.42 * s, 0.72 * s, 0], 0.24 * s, hide);
    ball(head, 0.34 * s, hide, 0.62 * s, 0.92 * s, 0, 0.9, 1.35, 0.82);
    ball(head, 0.22 * s, "#e3b878", 1.02 * s, 0.8 * s, 0, 0.8, 1.3, 0.85); // muzzle
    ball(head, 0.07 * s, INK, 0.72 * s, 1.04 * s, 0.26 * s);
    ball(head, 0.07 * s, INK, 0.72 * s, 1.04 * s, -0.26 * s);
    cone(head, 0.11 * s, 0.3 * s, dark, 0.4 * s, 1.18 * s, 0.2 * s, 7).rotation.x = 0.4;
    cone(head, 0.11 * s, 0.3 * s, dark, 0.4 * s, 1.18 * s, -0.2 * s, 7).rotation.x = -0.4;
    torus(head, 0.3 * s, 0.045 * s, "#c33f2e", 0.34 * s, 0.52 * s, 0, 0, 0, -0.6); // bridle band
    ball(head, 0.09 * s, "#e0a11c", 0.95 * s, 0.62 * s, 0.2 * s); // bell
    A.camelHeads.push({ g: head, phase: (o.seed ?? 1) * 1.93 });
    return g;
  },
  dune: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1;
    const d = cone(g, 3.4 * s, 1.7 * s, texMat("sand", TEX.sand(), 3, 1), 0, -0.15, 0, 20);
    d.scale.set(1.5, 1, 0.75);
    const crest = torus(g, 2.2 * s, 0.14 * s, "#f4d28a", 0, 1.28 * s, 0, Math.PI / 2, 0, 0.4, Math.PI * 0.9);
    crest.scale.set(1.4, 0.8, 0.5);
    return g;
  },
  milestone: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1;
    cyl(g, 0.34 * s, 0.42 * s, 1.7 * s, texMat("hiero", TEX.hiero()), 0, 0, 0, 12, true);
    ball(g, 0.36 * s, "#e0a11c", 0, 1.78 * s, 0, 0.75);
    box(g, 1.0 * s, 0.24 * s, 1.0 * s, texMat("stone", TEX.stone()), 0, 0, 0, 0.3, true);
    return g;
  },
  tent: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0);
    const cloth = texMat("awn-#274690", TEX.awning(o.c ?? "#274690", "#fdf3d8"));
    const left = box(g, 3.0, 0.1, 2.2, cloth, 0, 1.45, -0.85, 0, true); left.rotation.x = 0.72;
    const right = box(g, 3.0, 0.1, 2.2, cloth, 0, 1.45, 0.85, 0, true); right.rotation.x = -0.72;
    const back = mesh(g, geo("tentTri", () => {
      const s = new THREE.Shape();
      s.moveTo(-1.5, 0); s.lineTo(1.5, 0); s.lineTo(0, 2.15); s.closePath();
      return new THREE.ShapeGeometry(s);
    }), twoTone(new THREE.MeshLambertMaterial({ color: new THREE.Color("#e8cf9e"), side: THREE.DoubleSide })),
      -1.48, 0, 0, 0, Math.PI / 2, 0);
    back.castShadow = true;
    cyl(g, 0.06, 0.06, 2.5, "#6e4a2a", 1.45, 0, 0, 8);
    ball(g, 0.11, "#e0a11c", 1.45, 2.58, 0);
    box(g, 1.1, 0.08, 0.8, "#c33f2e", 1.15, 0.02, 0.55, 0.3); // rug
    return g;
  },
  campfire: (A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 6);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      ball(g, 0.2 + r() * 0.1, "#8a7a68", Math.cos(a) * 0.72, 0.14, Math.sin(a) * 0.72, 0.75);
    }
    for (let i = 0; i < 4; i++)
      tube(g, [-0.45, 0.12, (i - 1.5) * 0.18], [0.45, 0.2, (1.5 - i) * 0.18], 0.09, "#6e4a2a");
    const flame = grp(g, 0, 0.2, 0);
    cone(flame, 0.42, 1.05, basic("#f07818", 0.92), 0, 0, 0, 10).castShadow = false;
    cone(flame, 0.26, 0.8, basic("#f7c948", 0.95), 0.08, 0.1, 0.05, 10).castShadow = false;
    cone(flame, 0.14, 0.52, basic("#fff3c4", 0.97), -0.05, 0.18, -0.04, 9).castShadow = false;
    A.flames.push({ g: flame, phase: (o.seed ?? 1) * 2.9 });
    cyl(g, 0.3, 0.36, 0.5, "#4a3a30", 0.95, 0.55, 0, 11, true); // pot on tripod
    tube(g, [0.55, 0, -0.4], [0.95, 1.15, 0], 0.045, "#5a4632");
    tube(g, [0.55, 0, 0.4], [0.95, 1.15, 0], 0.045, "#5a4632");
    tube(g, [1.4, 0, 0], [0.95, 1.15, 0], 0.045, "#5a4632");
    return g;
  },
  well: (A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0);
    if (o.s) g.scale.setScalar(o.s); // authored ring r=1.42 -> s=0.81 gives r=1.15
    cyl(g, 1.75, 1.95, 0.3, texMat("paving", TEX.paving(), 3, 1), 0, 0, 0, 28, true);
    cyl(g, 1.28, 1.42, 1.05, texMat("stone", TEX.stone(), 4, 1), 0, 0.28, 0, 24, true);
    torus(g, 1.3, 0.14, "#d9b878", 0, 1.36, 0, Math.PI / 2);
    const water = mesh(g, geo("wellWater", () => new THREE.CircleGeometry(1.16, 28)),
      new THREE.MeshBasicMaterial({ map: TEX.water(), color: new THREE.Color("#bfefff") }),
      0, 1.18, 0, -Math.PI / 2);
    water.castShadow = false;
    A.wellWater = water;
    const spot = mesh(g, geo("sunSpot", () => new THREE.CircleGeometry(0.52, 24)),
      basic("#fff7c4", 0.92), 0, 1.21, 0, -Math.PI / 2);
    spot.castShadow = false;
    A.wellSunSpot = spot;
    for (const sx of [-1.55, 1.55]) cyl(g, 0.1, 0.12, 2.9, "#6e4a2a", sx, 0, 0, 9);
    cyl(g, 0.13, 0.13, 3.3, texMat("wood", TEX.wood()), 0, 2.72, 0, 10).rotation.z = Math.PI / 2;
    tube(g, [0.45, 2.72, 0], [0.45, 1.62, 0], 0.03, "#8a6a42"); // rope
    cyl(g, 0.3, 0.22, 0.48, "#b5672e", 0.45, 1.14, 0, 12, true); // bucket
    torus(g, 0.3, 0.035, "#6e4a2a", 0.45, 1.62, 0, 0, 0, 0, Math.PI);
    ball(g, 0.26, basic("#9fe4f5", 0.9), 0.45, 1.6, 0, 0.35).castShadow = false;
    return g;
  },
  sunRays: (A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0);
    A.sunRays = [];
    const rayMat = () => new THREE.MeshBasicMaterial({
      color: new THREE.Color("#ffdf6b"), transparent: true, opacity: 0.2,
      depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    const main = mesh(g, geo("rayCone", () => new THREE.CylinderGeometry(0.55, 1.5, 17, 20, 1, true)),
      rayMat(), 0, 9.6, 0);
    main.castShadow = false; main.receiveShadow = false;
    A.sunRays.push(main);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const ray = mesh(g, geo("raySliver", () => new THREE.CylinderGeometry(0.05, 0.22, 16, 6, 1, true)),
        rayMat(), Math.cos(a) * 1.9, 9.4, Math.sin(a) * 1.9);
      ray.rotation.z = Math.cos(a) * 0.1; ray.rotation.x = -Math.sin(a) * 0.1;
      ray.castShadow = false; ray.receiveShadow = false;
      A.sunRays.push(ray);
    }
    const disc = mesh(g, geo("sunDisc", () => new THREE.CircleGeometry(1.7, 32)),
      basic("#fff0a0"), 0, 18.6, -1.5);
    disc.castShadow = false;
    const halo = mesh(g, geo("sunHalo", () => new THREE.CircleGeometry(2.7, 32)),
      basic("#ffdf6b", 0.32), 0, 18.6, -1.7);
    halo.castShadow = false;
    return g;
  },
  felucca: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1;
    const hull = ball(g, 1.0 * s, texMat("wood", TEX.wood(), 2, 1), 0, 0.32 * s, 0, 0.42, 2.3, 0.62);
    hull.rotation.z = 0.03;
    box(g, 3.6 * s, 0.16 * s, 0.95 * s, "#e8cf9e", 0, 0.62 * s, 0, 0, true);
    cone(g, 0.3 * s, 0.9 * s, "#c33f2e", 2.25 * s, 0.55 * s, 0, 8).rotation.z = -1.1;
    cyl(g, 0.06 * s, 0.08 * s, 3.6 * s, "#6e4a2a", -0.2 * s, 0.6 * s, 0, 8);
    const sail = mesh(g, geo("sail", () => {
      const sh = new THREE.Shape();
      sh.moveTo(0, 0); sh.lineTo(2.5, 0.5); sh.lineTo(0.25, 3.3); sh.closePath();
      return new THREE.ShapeGeometry(sh);
    }), twoTone(new THREE.MeshLambertMaterial({ color: new THREE.Color("#fdf3d8"), side: THREE.DoubleSide })),
      -0.15 * s, 0.85 * s, 0);
    sail.scale.set(s, s, s);
    tube(g, [-0.2 * s, 4.1 * s, 0], [2.3 * s, 1.15 * s, 0], 0.035 * s, "#6e4a2a");
    box(g, 0.8 * s, 0.6 * s, 0.7 * s, texMat("wood", TEX.wood()), -1.3 * s, 0.7 * s, 0, 0.2, true);
    ball(g, 0.34 * s, "#b5672e", -0.75 * s, 1.0 * s, 0.2 * s, 1.1);
    return g;
  },
  mudHouse: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1;
    box(g, 3.4 * s, 2.9 * s, 2.8 * s, texMat("mudbrick", TEX.mudbrick(), 2, 2), 0, 0, 0, 0, true);
    box(g, 3.7 * s, 0.32 * s, 3.1 * s, "#a8743a", 0, 2.9 * s, 0, 0, true);
    box(g, 1.5 * s, 1.1 * s, 1.4 * s, texMat("mudbrick", TEX.mudbrick()), -0.7 * s, 3.22 * s, -0.3 * s, 0, true);
    box(g, 0.85 * s, 1.8 * s, 0.14 * s, "#5a3a22", 0.55 * s, 0, 1.42 * s, 0, true); // door
    ball(g, 0.07 * s, "#e0a11c", 0.82 * s, 0.95 * s, 1.52 * s);
    for (const wx of [-1.05, 1.25]) {
      box(g, 0.62 * s, 0.78 * s, 0.12 * s, "#274690", wx * s, 1.75 * s, 1.42 * s, 0, true);
      box(g, 0.78 * s, 0.12 * s, 0.2 * s, "#e0a11c", wx * s, 2.53 * s, 1.44 * s);
    }
    for (let i = 0; i < 4; i++) cyl(g, 0.06 * s, 0.06 * s, 0.7 * s, "#6e4a2a", (-1.3 + i * 0.85) * s, 3.22 * s, 1.35 * s, 7).rotation.x = Math.PI / 2;
    return g;
  },
  pylon: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1;
    for (const sx of [-1.55, 1.55]) {
      const tower = mesh(g, geo("pylonTower", () => new THREE.CylinderGeometry(0.95, 1.35, 5.2, 4)),
        texMat("hiero", TEX.hiero(), 1, 2), sx * s, 2.6 * s, 0, 0, Math.PI / 4, 0, true);
      tower.scale.set(s, s, s * 0.72);
      box(g, 1.7 * s, 0.34 * s, 1.35 * s, "#c33f2e", sx * s, 5.2 * s, 0, 0, true);
    }
    box(g, 1.9 * s, 0.75 * s, 1.15 * s, texMat("stone", TEX.stone()), 0, 4.35 * s, 0, 0, true);
    ball(g, 0.42 * s, "#f7c948", 0, 5.45 * s, 0.2 * s, 0.9); // sun disc over gate
    tube(g, [-0.95 * s, 5.4 * s, 0.2 * s], [-0.4 * s, 5.45 * s, 0.2 * s], 0.09 * s, "#1d6f8e");
    tube(g, [0.95 * s, 5.4 * s, 0.2 * s], [0.4 * s, 5.45 * s, 0.2 * s], 0.09 * s, "#1d6f8e");
    return g;
  },
  giantGlobe: (A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0);
    if (o.s) g.scale.setScalar(o.s);
    cyl(g, 3.1, 3.6, 0.55, texMat("mosaic", TEX.mosaic()), 0, 0, 0, 36, true);
    cyl(g, 1.15, 1.7, 0.95, texMat("stone", TEX.stone(), 3, 1), 0, 0.55, 0, 20, true);
    torus(g, 1.35, 0.14, "#e0a11c", 0, 1.5, 0, Math.PI / 2);
    const globe = grp(g, 0, 4.06, 0); // s=0.493 -> centre y=2.0, r=1.75 (camera box)
    globe.rotation.z = 0.41; // axial tilt
    const spin = grp(globe, 0, 0, 0);
    ball(spin, 3.55, texMat("globe", TEX.globe()), 0, 0, 0);
    torus(spin, 3.62, 0.05, "#fdf3d8", 0, 0, 0, Math.PI / 2); // equator
    // Alexandria + Syene markers and the measured arc between them (draw-on)
    const R = 3.62;
    const pt = (latDeg: number, lonDeg: number): V3 => {
      const lat = (latDeg * Math.PI) / 180, lon = (lonDeg * Math.PI) / 180;
      return [R * Math.cos(lat) * Math.sin(lon), R * Math.sin(lat), R * Math.cos(lat) * Math.cos(lon)];
    };
    const alex = pt(31.2, 8), syene = pt(24.1, 10);
    ball(spin, 0.17, "#f7c948", ...alex);
    ball(spin, 0.17, "#e84a7a", ...syene);
    A.globeArc = [];
    const arcMat = basic("#ffd94a");
    for (let i = 0; i < 16; i++) {
      const t0 = i / 16, t1 = (i + 1) / 16;
      const lerp = (t: number): V3 => {
        const v = new THREE.Vector3(
          alex[0] + (syene[0] - alex[0]) * t,
          alex[1] + (syene[1] - alex[1]) * t + Math.sin(t * Math.PI) * 0.35,
          alex[2] + (syene[2] - alex[2]) * t).normalize().multiplyScalar(R + 0.06);
        return [v.x, v.y, v.z];
      };
      const seg = tube(spin, lerp(t0), lerp(t1), 0.055, arcMat);
      seg.castShadow = false;
      A.globeArc.push(seg);
    }
    // angle lines from Earth's centre to both cities (the 7.2 degree wedge)
    const wedgeMat = basic("#ffdf6b", 0.35);
    const wedge = mesh(spin, geo("angleWedge", () => {
      const s = new THREE.Shape();
      s.moveTo(0, 0); s.lineTo(alex[0], alex[1]); s.lineTo(syene[0], syene[1]); s.closePath();
      return new THREE.ShapeGeometry(s);
    }), wedgeMat, 0, 0, Math.max(alex[2], syene[2]) - 0.4);
    wedge.castShadow = false;
    tube(spin, [0, 0, 0], alex, 0.04, basic("#fdf3d8"));
    tube(spin, [0, 0, 0], syene, 0.04, basic("#fdf3d8"));
    ball(spin, 0.22, "#f07818", 0, 0, 0); // centre
    torus(globe, 3.95, 0.09, "#e0a11c", 0, 0, 0, 0, 0, 0); // meridian ring
    tube(globe, [0, -3.9, 0], [0, 3.9, 0], 0.07, "#8a5a1c"); // axis (scaled: stays above ground)
    ball(globe, 0.2, "#f7c948", 0, 4.05, 0);
    A.globe = spin;
    return g;
  },
  steps: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1;
    for (let i = 0; i < 4; i++)
      box(g, (4.6 - i * 0.7) * s, 0.34 * s, (2.6 - i * 0.45) * s,
        texMat("paving", TEX.paving(), 3, 1), 0, i * 0.34 * s, -i * 0.22 * s, 0, true);
    return g;
  },
  reedClump: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1, r = rngOf(o.seed ?? 8);
    for (let i = 0; i < 9; i++) {
      const a = r() * Math.PI * 2, d = r() * 0.3 * s;
      const h = (0.85 + r() * 0.6) * s;
      const blade = cone(g, 0.05 * s, h, i % 2 ? "#2e8e4f" : "#4fae4a",
        Math.cos(a) * d, 0, Math.sin(a) * d, 5);
      blade.rotation.set((r() - 0.5) * 0.35, 0, (r() - 0.5) * 0.35);
      if (i % 3 === 0) cyl(g, 0.055 * s, 0.055 * s, 0.3 * s, "#7a4a22",
        Math.cos(a) * d, h - 0.1 * s, Math.sin(a) * d, 7);
    }
    return g;
  },
  rockCluster: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1, r = rngOf(o.seed ?? 12);
    const cols = ["#a89278", "#96805f", "#b8a284"];
    for (let i = 0; i < 5; i++)
      ball(g, (0.24 + r() * 0.3) * s, cols[i % 3],
        (r() - 0.5) * 1.1 * s, 0.16 * s, (r() - 0.5) * 0.8 * s, 0.68, 1.15, 0.9);
    return g;
  },
  grassTuft: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1, r = rngOf(o.seed ?? 14);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + r() * 0.4;
      const blade = cone(g, 0.07 * s, (0.42 + r() * 0.25) * s, i % 2 ? "#3f9e4d" : "#57b84a",
        Math.cos(a) * 0.14 * s, 0, Math.sin(a) * 0.14 * s, 5);
      blade.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
    }
    return g;
  },
  flowerDrift: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1, r = rngOf(o.seed ?? 16);
    ball(g, 0.55 * s, "#3f9e4d", 0, 0.14 * s, 0, 0.42, 1.5, 1);
    const cols = ["#e84a7a", "#f7c948", "#f07818", "#fdf3d8"];
    for (let i = 0; i < 10; i++)
      ball(g, 0.09 * s, cols[i % 4], (r() - 0.5) * 1.4 * s, (0.3 + r() * 0.14) * s, (r() - 0.5) * 0.8 * s);
    return g;
  },
  dryBush: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1, r = rngOf(o.seed ?? 18);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + r() * 0.5;
      tube(g, [0, 0.05, 0], [Math.cos(a) * 0.55 * s, (0.5 + r() * 0.4) * s, Math.sin(a) * 0.55 * s], 0.035 * s, "#8a6a3a");
      ball(g, 0.13 * s, i % 2 ? "#b8a24a" : "#9a8a3a", Math.cos(a) * 0.55 * s, (0.55 + r() * 0.4) * s, Math.sin(a) * 0.55 * s, 0.8);
    }
    return g;
  },
  cloud: (A, p, x, z, o) => {
    const g = grp(p, x, o.s ? o.s * 10 : 15, z, o.ry ?? 0);
    const s = (o.s ?? 1) * 1.6;
    const cm = basic("#ffffff", 0.94);
    ball(g, 1.1 * s, cm, 0, 0, 0, 0.55, 1.5, 0.8).castShadow = false;
    ball(g, 0.8 * s, cm, 1.2 * s, 0.18 * s, 0, 0.6, 1.2, 0.8).castShadow = false;
    ball(g, 0.7 * s, cm, -1.25 * s, 0.1 * s, 0, 0.55, 1.15, 0.8).castShadow = false;
    ball(g, 0.6 * s, basic("#ffe3c4", 0.9), 0.3 * s, -0.32 * s, 0.1, 0.5, 1.6, 0.8).castShadow = false;
    A.clouds.push({ g, x, phase: (o.seed ?? 1) * 1.13 });
    return g;
  },
  pyramid: (_A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? Math.PI / 4), s = o.s ?? 1;
    cone(g, 6.5 * s, 6.2 * s, texMat("stone", TEX.stone(), 4, 2), 0, 0, 0, 4, true);
    cone(g, 1.05 * s, 1.0 * s, "#f7c948", 0, 5.2 * s, 0, 4, true);
    return g;
  },
  lighthouse: (A, p, x, z, o) => {
    const g = grp(p, x, 0, z, o.ry ?? 0), s = o.s ?? 1;
    box(g, 3.4 * s, 1.2 * s, 3.4 * s, texMat("stone", TEX.stone()), 0, 0, 0, 0, true);
    cyl(g, 1.25 * s, 1.55 * s, 4.6 * s, texMat("stone", TEX.stone(), 3, 2), 0, 1.2 * s, 0, 8, true);
    cyl(g, 0.95 * s, 1.15 * s, 3.4 * s, "#fdf3d8", 0, 5.8 * s, 0, 8, true);
    cyl(g, 0.72 * s, 0.88 * s, 2.6 * s, "#c33f2e", 0, 9.2 * s, 0, 12, true);
    const flame = grp(g, 0, 11.9 * s, 0);
    cone(flame, 0.55 * s, 1.5 * s, basic("#f07818", 0.92), 0, 0, 0, 10).castShadow = false;
    cone(flame, 0.34 * s, 1.1 * s, basic("#f7c948", 0.95), 0, 0.15 * s, 0, 10).castShadow = false;
    A.flames.push({ g: flame, phase: 4.2 });
    for (let i = 0; i < 5; i++)
      box(g, 0.4 * s, 0.62 * s, 0.12 * s, "#274690", 0, (2.4 + i * 1.7) * s, (1.42 - i * 0.14) * s, 0, true);
    return g;
  },
  bird: (A, p, x, z, o) => {
    const g = grp(p, x, 9 + (o.seed ?? 1), z, o.ry ?? 0);
    ball(g, 0.22, "#fdf3d8", 0, 0, 0, 0.85, 1.5, 0.9).castShadow = false;
    ball(g, 0.15, "#fdf3d8", 0.34, 0.1, 0).castShadow = false;
    cone(g, 0.07, 0.28, "#f07818", 0.55, 0.08, 0, 7).rotation.z = -Math.PI / 2;
    for (const sz of [-1, 1]) {
      const wing = cone(g, 0.34, 1.05, "#e8e2d2", -0.05, 0.12, sz * 0.55, 6);
      wing.rotation.x = sz * 1.25; wing.scale.z = 0.25; wing.castShadow = false;
    }
    A.birds.push({ g, off: (o.seed ?? 1) * 17, y: 9 + (o.seed ?? 1) });
    return g;
  },
};
export const PROP_NAMES = Object.keys(PROPS).sort();

function place(A: Anim, parent: THREE.Object3D, name: string, x: number, z: number, o: Opts = {}): THREE.Group {
  const builder = PROPS[name];
  if (!builder)
    throw new Error(`environment: unknown prop "${name}" — known props: ${PROP_NAMES.join(", ")}`);
  usage.set(name, (usage.get(name) ?? 0) + 1);
  const g = builder(A, parent, x, z, o);
  g.name = `prop:${name}`;
  return g;
}

// ---------- the world ----------
export function buildEnvironment(): {
  root: THREE.Group;
  update: (frame: number, u: number) => void;
  meshCount: number;
  signs: THREE.Object3D[];
  inventory: string[];
} {
  usage.clear();
  signs.length = 0;
  const A = newAnim();
  const root = new THREE.Group();
  root.name = "eratosthenes-environment";
  const r = rngOf(20261212);

  // --- sky: saturated gradient dome + sun glow (shader, unlit) ---
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(150, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color("#1668d8") },
        mid: { value: new THREE.Color("#3fa8e8") },
        horizon: { value: new THREE.Color("#ffd9a0") },
        sunDir: { value: SUN_DIR },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying vec3 vDir; uniform vec3 top; uniform vec3 mid;
        uniform vec3 horizon; uniform vec3 sunDir;
        void main(){ float h = clamp(vDir.y, -0.08, 1.0);
          vec3 c = mix(horizon, mid, smoothstep(0.0, 0.24, h));
          c = mix(c, top, smoothstep(0.2, 0.72, h));
          float s = max(dot(normalize(vDir), sunDir), 0.0);
          c += vec3(1.0, 0.82, 0.45) * (pow(s, 90.0) * 0.85 + pow(s, 7.0) * 0.22);
          gl_FragColor = vec4(c, 1.0); }`,
    }));
  sky.position.set(32, 0, -20);
  sky.renderOrder = -10;
  sky.castShadow = false; sky.receiveShadow = false;
  root.add(sky);

  // --- continuous ground / road / Nile bank (camera travels x -10..76) ---
  const ground = mesh(root, geo("ground", () => new THREE.PlaneGeometry(110, 64)),
    texMat("sand", TEX.sand(), 16, 9), 32, -0.02, -12, -Math.PI / 2);
  ground.castShadow = false;
  const road = box(root, 96, 0.09, 3.6, texMat("paving", TEX.paving(), 30, 1.2), 32, 0, 0);
  road.castShadow = false;
  for (const cz of [-1.95, 1.95]) { // road curbs
    const curb = box(root, 96, 0.16, 0.3, texMat("stone", TEX.stone(), 24, 1), 32, 0, cz);
    curb.castShadow = false;
  }
  // green Nile bank + river behind the sets
  const bank = box(root, 110, 0.12, 3.4, "#4fae4a", 32, 0, -12.6); bank.castShadow = false;
  const nileTex = TEX.water().clone();
  nileTex.repeat.set(14, 1); nileTex.needsUpdate = true;
  A.nileTex = nileTex;
  const nile = mesh(root, geo("nile", () => new THREE.PlaneGeometry(110, 5.6)),
    new THREE.MeshBasicMaterial({ map: nileTex }), 32, 0.06, -17.2, -Math.PI / 2);
  nile.castShadow = false;
  const farBank = box(root, 110, 0.5, 3.0, "#7ab648", 32, 0, -21.4); farBank.castShadow = false;

  // station plaza discs (mosaic / paving) — no blank slab under any beat
  for (const sx of [0, 16, 48, 64]) {
    const disc = cyl(root, 5.6, 5.8, 0.14, sx === 64 || sx === 0
      ? texMat("mosaic", TEX.mosaic()) : texMat("paving", TEX.paving(), 4, 4), sx, 0.02, -3.4, 36);
    disc.castShadow = false;
  }
  const caravanPad = cyl(root, 6.2, 6.5, 0.12, texMat("sand", TEX.sand(), 4, 4), 32, 0.02, -3.2, 36);
  caravanPad.castShadow = false;

  // distant layer: hills, dune ridge, pyramids, Pharos lighthouse, clouds, birds
  for (let i = 0; i < 7; i++) {
    const hill = ball(root, 9 + r() * 7, i % 2 ? "#5a6ab0" : "#6a7ab8",
      -14 + i * 15 + r() * 4, -2.5, -38 - r() * 10, 0.42, 1.5, 0.7);
    hill.castShadow = false;
  }
  place(A, root, "lighthouse", -10.5, -24, { s: 1.15 });
  place(A, root, "pyramid", 38, -31, { s: 1.25 });
  place(A, root, "pyramid", 47, -34, { s: 0.9 });
  place(A, root, "pyramid", 24, -33, { s: 0.7 });
  for (let i = 0; i < 6; i++)
    place(A, root, "cloud", -8 + i * 15 + r() * 5, -34 - r() * 8, { s: 1.1 + r() * 0.5, seed: i + 1 });
  for (let i = 0; i < 3; i++)
    place(A, root, "bird", i * 9, -14 - i * 3, { seed: i + 1 });

  // faint stars over the finale (fade in with u)
  {
    const n = 260, pos = new Float32Array(n * 3), sr = rngOf(99);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = 64 + (sr() - 0.5) * 46;
      pos[i * 3 + 1] = 9 + sr() * 20;
      pos[i * 3 + 2] = -16 - sr() * 22;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    A.starMat = new THREE.PointsMaterial({
      color: new THREE.Color("#ffffff"), size: 0.16, transparent: true, opacity: 0, depthWrite: false,
    });
    const stars = new THREE.Points(g, A.starMat);
    stars.castShadow = false;
    root.add(stars);
  }

  // reeds along the Nile + scattered dressing (instanced, deterministic)
  {
    const reeds: Inst[] = [];
    for (let x = -14; x < 80; x += 0.85)
      if (r() > 0.3) reeds.push({ x: x + r() * 0.5, y: 0.45, z: -14.35 + (r() - 0.5) * 0.5,
        s: 0.8 + r() * 0.7, ry: r() * 3, c: ["#2e8e4f", "#4fae4a", "#37a85c"][Math.floor(r() * 3) % 3] });
    instanced(root, geo("reedBlade", () => new THREE.ConeGeometry(0.09, 1.1, 5)),
      twoTone(new THREE.MeshLambertMaterial({ color: new THREE.Color("#ffffff") })), reeds);
    const stones: Inst[] = [];
    for (let i = 0; i < 240; i++)
      stones.push({ x: -12 + r() * 90, y: 0.06, z: -10.5 + r() * 8.4,
        s: 0.5 + r() * 1.1, ry: r() * 3, c: ["#c9a45e", "#b8a284", "#d9b878"][Math.floor(r() * 3) % 3] });
    instanced(root, geo("pebble", () => new THREE.SphereGeometry(0.14, 8, 6)),
      twoTone(new THREE.MeshLambertMaterial({ color: new THREE.Color("#ffffff") })), stones);
  }

  // LOW recognisable foreground (z +3.4, h<=0.55, gaps at every station centre
  // so the lens lane stays clear) + palms/milestones/lamps behind the lane
  for (let x = -9; x < 76; x += 2.6) {
    const nearStation = [0, 16, 32, 48, 64].some((sx) => Math.abs(x - sx) < 2.2);
    if (nearStation) continue;
    const kind = Math.floor(r() * 4);
    const fx = x + (r() - 0.5) * 1.2;
    if (kind === 0) place(A, root, "grassTuft", fx, 3.4 + r() * 0.5, { s: 0.9, seed: Math.floor(x) + 40 });
    else if (kind === 1) place(A, root, "flowerDrift", fx, 3.5 + r() * 0.5, { s: 0.75, seed: Math.floor(x) + 60 });
    else if (kind === 2) place(A, root, "rockCluster", fx, 3.45 + r() * 0.5, { s: 0.62, seed: Math.floor(x) + 80 });
    else place(A, root, "reedClump", fx, 3.5 + r() * 0.5, { s: 0.5, seed: Math.floor(x) + 100 });
  }
  for (const [px, pz, ps] of [[-7.5, -5.5, 1.05], [8.5, -6, 1.15], [24.5, -5.8, 1.0],
    [40.5, -6.2, 1.1], [56.5, -5.6, 1.05], [72, -6, 1.15], [-13, -8, 1.2], [79, -8.5, 1.2]] as const)
    place(A, root, "palm", px, pz, { s: ps, seed: Math.floor(px) + 30 });
  for (const mx of [8, 24, 40, 56]) place(A, root, "milestone", mx, -2.75, { s: 0.9, seed: mx });
  for (const lx of [-6, 10, 22, 42, 58, 70]) place(A, root, "lampPost", lx, -2.8, { seed: lx });
  place(A, root, "felucca", 6, -17.4, { s: 1.05, ry: 0.06 });
  place(A, root, "felucca", 52, -17.8, { s: 0.9, ry: -0.08 });

  // ================= x=0 LIBRARY OF ALEXANDRIA courtyard =================
  {
    const g = grp(root, 0, 0, 0);
    // back wall with painted scroll niches + entablature + pediment
    box(g, 13.5, 6.4, 0.7, texMat("facade", TEX.facade(), 2, 1), 0, 0, -9.6, 0, true);
    box(g, 14.1, 0.65, 1.1, "#c33f2e", 0, 6.4, -9.6, 0, true);
    const ped = mesh(g, geo("pediment", () => {
      const s = new THREE.Shape();
      s.moveTo(-5.6, 0); s.lineTo(5.6, 0); s.lineTo(0, 2.1); s.closePath();
      const eg = new THREE.ExtrudeGeometry(s, { depth: 0.8, bevelEnabled: false });
      return eg;
    }), texMat("stone", TEX.stone(), 3, 1), 0, 7.05, -10.0, 0, 0, 0, true);
    ped.castShadow = true;
    ball(g, 0.62, "#f7c948", 0, 7.85, -9.05, 1, 1, 0.35); // pediment sun
    for (const sx of [-6.4, 6.4]) { // side wings
      box(g, 0.7, 5.2, 5.4, texMat("stone", TEX.stone(), 2, 2), sx, 0, -7.2, 0, true);
      box(g, 1.0, 0.5, 5.8, "#1d6f8e", sx, 5.2, -7.2, 0, true);
    }
    for (const cx of [-5.5, -3.3, 3.3, 5.5]) place(A, g, "column", cx, -5.6, { s: 1.18 }); // centre gap: sign box stays clear
    box(g, 13.2, 0.55, 1.15, texMat("stone", TEX.stone(), 4, 1), 0, 5.32, -5.6, 0, true);
    box(g, 13.2, 0.3, 1.3, "#e0a11c", 0, 5.87, -5.6, 0, true);
    sign(g, "LIBRARY OF ALEXANDRIA", 0, 3.2, -6.5, 3.6, 0.9, { bg: "#274690", posts: true }); // CAMERA.md box [0,3.2,-6.5] 3.6x0.9
    place(A, g, "scrollShelf", -4.6, -8.55, { seed: 21 });
    place(A, g, "scrollShelf", -2.15, -8.55, { seed: 22 });
    place(A, g, "scrollShelf", 2.15, -8.55, { seed: 23 });
    place(A, g, "scrollShelf", 4.6, -8.55, { seed: 24 });
    place(A, g, "ladder", 3.35, -8.1, { ry: 0.15 });
    place(A, g, "armillary", 3.4, -3.6, { s: 1.25 });
    place(A, g, "readingTable", -3.3, -3.7, { ry: 0.12 });
    place(A, g, "readingTable", 0.2, -4.15, { ry: -0.08 });
    place(A, g, "papyrusBundle", -5.3, -3.4, { seed: 31 });
    place(A, g, "papyrusBundle", 5.4, -4.3, { seed: 32 });
    place(A, g, "codexStack", -1.7, -3.1, { ry: 0.4, seed: 33 });
    place(A, g, "codexStack", 4.9, -2.9, { ry: -0.3, seed: 34 });
    place(A, g, "amphora", -6.0, -4.6, { s: 1.1, c: "#274690" });
    place(A, g, "amphora", 6.05, -3.3, { s: 0.95 });
    place(A, g, "brazier", -2.6, -2.7, { seed: 35 });
    place(A, g, "brazier", 2.5, -2.7, { seed: 36 });
    place(A, g, "bannerPole", -6.3, -2.9, { c: "#274690", seed: 37 });
    place(A, g, "bannerPole", 6.3, -2.9, { c: "#c33f2e", seed: 38 });
    place(A, g, "sphinx", -5.9, -6.9, { s: 0.95 });
    place(A, g, "sphinx", 5.9, -6.9, { s: 0.95 });
    place(A, g, "pottedPlant", -4.4, -2.75, { seed: 39 });
    place(A, g, "pottedPlant", 4.35, -4.9, { s: 1.15, seed: 40 });
    place(A, g, "steps", 0, -2.2, { s: 0.9 });
  }

  // ================= x=16 obelisk + shadow-stick plaza / bazaar =================
  {
    const g = grp(root, 16, 0, 0);
    place(A, g, "obelisk", 1.6, -2.4, { s: 0.72 }); // CAMERA.md [17.6,0,-2.4] h6.2
    place(A, g, "gnomonDial", -2.1, -3.8, {});
    sign(g, "ALEXANDRIA", 0, 3.2, -6.5, 3.4, 0.85, { bg: "#c33f2e", posts: true }); // CAMERA.md [16,3.2,-6.5] 3.4x0.85
    sign(g, "7.2°", -0.15, 1.45, -3.1, 1.5, 0.78, { bg: "#fdf3d8", fg: "#274690", trim: "#c33f2e", posts: true });
    place(A, g, "marketStall", -6.1, -5.2, { ry: 0.28, c: "#1d8e7a", seed: 41 });
    place(A, g, "marketStall", 5.9, -5.4, { ry: -0.3, c: "#e0a11c", seed: 42 });
    place(A, g, "marketStall", 3.4, -8.3, { ry: 0.1, c: "#7a3a8e", seed: 43 });
    place(A, g, "crateStack", -5.0, -3.2, { seed: 44 });
    place(A, g, "crateStack", 6.6, -3.6, { ry: 0.7, seed: 45 });
    place(A, g, "barrel", -6.7, -3.5, {});
    place(A, g, "barrel", -6.05, -2.85, { s: 0.85 });
    place(A, g, "sackPile", 4.9, -3.1, { seed: 46 });
    place(A, g, "amphora", -2.7, -7.0, { s: 1.05, c: "#1d8e7a" });
    place(A, g, "amphora", -3.45, -7.4, { s: 0.85 });
    place(A, g, "bannerPole", -6.5, -7.8, { c: "#e0a11c", seed: 47 });
    place(A, g, "bannerPole", 6.8, -7.6, { c: "#1d8e7a", seed: 48 });
    place(A, g, "palm", -7.6, -8.6, { s: 1.1, seed: 49 });
    place(A, g, "palm", 7.7, -8.8, { s: 1.0, seed: 50 });
    place(A, g, "brazier", -0.9, -2.75, { seed: 51 });
    place(A, g, "pottedPlant", 2.9, -6.6, { seed: 52 });
    // low plaza wall behind, painted stone — depth layer, not a blank slab
    box(g, 15.5, 1.5, 0.55, texMat("stone", TEX.stone(), 6, 1), 0, 0, -10.2, 0, true);
    box(g, 15.5, 0.3, 0.8, "#c33f2e", 0, 1.5, -10.2, 0, true);
    for (let i = 0; i < 6; i++) ball(g, 0.3, "#e0a11c", -6.5 + i * 2.6, 2.05, -10.2);
  }

  // ================= x=32 desert caravan =================
  {
    const g = grp(root, 32, 0, 0);
    sign(g, "5000 STADIA", 0, 2.9, -6.0, 3.0, 0.8, { bg: "#8a4a1c", posts: true }); // CAMERA.md [32,2.9,-6.0] 3.0x0.8
    place(A, g, "camel", -3.4, -4.6, { ry: 0.32, s: 1.08, seed: 61 });
    place(A, g, "camel", 2.4, -6.9, { ry: -0.18, s: 1.0, c: "#b87f42", seed: 62 });
    place(A, g, "camel", 4.3, -4.4, { ry: 2.75, s: 0.92, c: "#d9a45e", seed: 63 });
    place(A, g, "dune", -6.8, -9.6, { s: 1.25, ry: 0.4 });
    place(A, g, "dune", 6.9, -10.0, { s: 1.45, ry: -0.3 });
    place(A, g, "dune", 0.5, -12.2, { s: 1.7, ry: 0.15 });
    place(A, g, "palm", -6.2, -6.8, { s: 1.12, seed: 64 });
    place(A, g, "palm", 6.4, -7.2, { s: 1.02, seed: 65 });
    place(A, g, "milestone", -1.9, -2.8, { s: 1.25, seed: 66 });
    place(A, g, "milestone", 2.6, -2.85, { s: 1.1, seed: 67 });
    place(A, g, "tent", -5.6, -8.2, { ry: 0.35, c: "#c33f2e" });
    place(A, g, "tent", 5.8, -8.6, { ry: -0.3, c: "#274690" });
    place(A, g, "campfire", 1.8, -3.6, { seed: 68 });
    place(A, g, "crateStack", -2.2, -7.6, { seed: 69 });
    place(A, g, "sackPile", 3.3, -7.4, { seed: 70 });
    place(A, g, "barrel", -4.6, -3.1, { s: 0.95 });
    place(A, g, "amphora", 5.6, -3.2, { s: 1.0, c: "#8a4a1c" });
    place(A, g, "papyrusBundle", -0.7, -3.3, { seed: 71 });
    place(A, g, "dryBush", -7.4, -4.2, { s: 1.1, seed: 72 });
    place(A, g, "dryBush", 7.5, -4.8, { seed: 73 });
    place(A, g, "rockCluster", -6.9, -2.9, { s: 0.95, seed: 74 });
    place(A, g, "rockCluster", 7.1, -3.0, { s: 0.85, seed: 75 });
    place(A, g, "bannerPole", 0.2, -9.3, { c: "#e0a11c", s: 0.92, seed: 76 });
    // caravan track dashes curving through the sand
    for (let i = 0; i < 14; i++) {
      const tx = -7 + i * 1.05, tz = -2.35 + Math.sin(i * 0.55) * 0.4;
      const dash = box(g, 0.55, 0.05, 0.2, "#b8834a", tx, 0.1, tz, Math.cos(i * 0.55) * 0.4);
      dash.castShadow = false;
    }
  }

  // ================= x=48 Syene well =================
  {
    const g = grp(root, 48, 0, 0);
    place(A, g, "well", 1.4, -0.9, { s: 0.81 }); // CAMERA.md [49.4,0,-0.9] r1.15
    place(A, g, "sunRays", 1.4, -0.9, {}); // rays land in the well
    sign(g, "SYENE", 0, 3.2, -6.5, 2.0, 0.8, { bg: "#1d6f8e", posts: true }); // CAMERA.md [48,3.2,-6.5] 2.0x0.8
    place(A, g, "pylon", 4.6, -8.6, { s: 0.92 });
    place(A, g, "mudHouse", -6.3, -8.4, { ry: 0.16, s: 1.02 });
    place(A, g, "mudHouse", 7.1, -7.0, { ry: -0.35, s: 0.88 });
    place(A, g, "palm", -3.4, -7.6, { s: 1.18, seed: 81 });
    place(A, g, "palm", 3.2, -6.9, { s: 1.05, seed: 82 });
    place(A, g, "palm", -7.7, -5.2, { s: 0.98, seed: 83 });
    place(A, g, "amphora", -2.3, -3.3, { s: 1.1, c: "#1d6f8e" });
    place(A, g, "amphora", 2.35, -3.5, { s: 0.95 });
    place(A, g, "amphora", 3.0, -4.3, { s: 0.8, c: "#e0a11c" });
    place(A, g, "crateStack", -5.1, -4.0, { seed: 84 });
    place(A, g, "sackPile", 5.6, -4.2, { seed: 85 });
    place(A, g, "barrel", -4.2, -3.1, { s: 0.9 });
    place(A, g, "reedClump", -6.8, -3.2, { s: 1.15, seed: 86 });
    place(A, g, "reedClump", 6.7, -3.4, { s: 1.05, seed: 87 });
    place(A, g, "rockCluster", -7.5, -6.6, { s: 1.15, seed: 88 });
    place(A, g, "rockCluster", 7.8, -5.6, { s: 1.0, seed: 89 });
    place(A, g, "bannerPole", -2.9, -8.9, { c: "#1d6f8e", seed: 90 });
    place(A, g, "brazier", 2.1, -6.2, { seed: 91 });
    place(A, g, "grassTuft", -5.9, -2.95, { s: 1.2, seed: 92 });
    place(A, g, "flowerDrift", 4.6, -3.0, { s: 0.95, seed: 93 });
    place(A, g, "steps", -3.9, -2.7, { s: 0.8 });
  }

  // ================= x=64 giant Earth globe finale =================
  {
    const g = grp(root, 64, 0, 0);
    place(A, g, "giantGlobe", 1.8, -2.8, { s: 0.493 }); // CAMERA.md centre [65.8,2.0,-2.8] r1.75
    sign(g, "252,000 STADIA", -3.9, 1.95, -4.3, 4.4, 0.85, { bg: "#274690", posts: true });
    place(A, g, "column", -6.1, -5.4, { s: 1.05 });
    place(A, g, "column", 6.1, -5.4, { s: 1.05 });
    place(A, g, "column", -7.3, -8.4, { s: 0.8 });
    place(A, g, "column", 7.3, -8.4, { s: 0.8 });
    place(A, g, "armillary", -5.6, -3.1, { s: 0.95 });
    place(A, g, "readingTable", 4.8, -3.7, { ry: -0.18 });
    place(A, g, "papyrusBundle", -3.4, -3.1, { seed: 101 });
    place(A, g, "codexStack", 3.5, -3.05, { ry: 0.5, seed: 102 });
    place(A, g, "brazier", -2.7, -2.85, { s: 1.1, seed: 103 });
    place(A, g, "brazier", 2.7, -2.85, { s: 1.1, seed: 104 });
    place(A, g, "bannerPole", -6.6, -3.2, { c: "#274690", seed: 105 });
    place(A, g, "bannerPole", 6.6, -3.2, { c: "#e0a11c", seed: 106 });
    place(A, g, "sphinx", -5.6, -7.6, { s: 0.85 });
    place(A, g, "sphinx", 5.6, -7.6, { s: 0.85 });
    place(A, g, "pottedPlant", -4.1, -5.1, { seed: 107 });
    place(A, g, "pottedPlant", 4.1, -5.1, { seed: 108 });
    place(A, g, "steps", -1.6, -5.2, { s: 0.95 });
    place(A, g, "palm", -8.1, -6.4, { s: 1.05, seed: 109 });
    place(A, g, "palm", 8.1, -6.4, { s: 1.05, seed: 110 });
    // broken architrave behind the globe — depth, not a slab
    box(g, 15.8, 0.55, 0.9, texMat("stone", TEX.stone(), 5, 1), 0, 5.15, -8.6, 0, true);
    box(g, 15.8, 0.28, 1.05, "#274690", 0, 5.7, -8.6, 0, true);
  }

  // ---------- update: pure function of (frame, u) ----------
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
  function update(frame: number, u: number): void {
    const t = frame / 30;
    if (A.nileTex) A.nileTex.offset.x = (frame * 0.0016) % 1; // water shimmer/flow
    if (A.wellWater) {
      const m = A.wellWater.material as THREE.MeshBasicMaterial;
      const shimmer = 0.86 + 0.14 * Math.sin(t * 3.1);
      m.color.setRGB(0.62 * shimmer + 0.3, 0.88 * shimmer + 0.1, 1.0);
    }
    if (A.wellSunSpot) {
      const s = 1 + 0.16 * Math.sin(t * 4.3);
      A.wellSunSpot.scale.set(s, s, 1);
      (A.wellSunSpot.material as THREE.MeshBasicMaterial).opacity = 0.8 + 0.18 * Math.sin(t * 5.7);
    }
    for (const f of A.flags) { // banner cloth in the wind
      f.g.rotation.y = Math.sin(t * 2.2 + f.phase) * 0.34;
      f.g.rotation.z = Math.sin(t * 3.1 + f.phase * 1.7) * 0.07;
    }
    for (const c of A.palmCrowns) { // palm crowns sway
      c.g.rotation.z = Math.sin(t * 1.15 + c.phase) * 0.045;
      c.g.rotation.x = Math.cos(t * 0.9 + c.phase) * 0.035;
    }
    for (const h of A.camelHeads) { // camel heads bob + look around
      h.g.rotation.z = Math.sin(t * 0.85 + h.phase) * 0.09;
      h.g.rotation.y = Math.sin(t * 0.42 + h.phase * 2.1) * 0.3;
      h.g.position.y += 0; // position stays authored; rotation only (chunk-safe)
    }
    for (const f of A.flames) {
      const s = 1 + 0.14 * Math.sin(t * 9 + f.phase) + 0.06 * Math.sin(t * 23 + f.phase * 3);
      f.g.scale.set(2 - s > 0 ? 1 / Math.sqrt(s) : 1, s, 1 / Math.sqrt(s));
      f.g.rotation.z = Math.sin(t * 6.5 + f.phase) * 0.08;
    }
    for (const c of A.clouds) c.g.position.x = c.x + Math.sin(t * 0.05 + c.phase) * 1.6;
    for (const b of A.birds) {
      b.g.position.x = -14 + ((frame * 0.055 + b.off) % 96);
      b.g.position.y = b.y + Math.sin(t * 1.6 + b.off) * 0.5;
      b.g.rotation.z = Math.sin(t * 7 + b.off) * 0.16; // wing-beat rock
    }
    if (A.armillary) A.armillary.rotation.y = t * 0.35;
    if (A.globe) A.globe.rotation.y = -0.5 + u * 1.15 + Math.sin(t * 0.22) * 0.05;
    // shadow angle arc draws on during the plaza beat, globe arc in the finale
    const shadowP = clamp01((u - 0.14) / 0.13);
    A.shadowArc.forEach((seg, i) => { seg.visible = i < shadowP * A.shadowArc.length; });
    if (A.shadowWedge)
      (A.shadowWedge.material as THREE.MeshBasicMaterial).opacity =
        0.32 + 0.3 * shadowP + 0.05 * Math.sin(t * 2.4);
    const globeP = clamp01((u - 0.76) / 0.15);
    A.globeArc.forEach((seg, i) => { seg.visible = i < globeP * A.globeArc.length; });
    A.sunRays.forEach((ray, i) => { // noon rays over Syene pulse, strongest mid-film
      const m = ray.material as THREE.MeshBasicMaterial;
      const noon = 0.55 + 0.45 * Math.sin(clamp01((u - 0.5) / 0.3) * Math.PI);
      m.opacity = (i === 0 ? 0.17 : 0.26) * noon * (1 + 0.22 * Math.sin(t * 2.8 + i * 1.3));
      const s = 1 + 0.05 * Math.sin(t * 2.1 + i);
      ray.scale.set(s, 1, s);
    });
    if (A.starMat) A.starMat.opacity = 0.75 * clamp01((u - 0.7) / 0.22);
  }
  update(0, 0);

  let meshCount = 0;
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshCount++; });
  const inventory = PROP_NAMES.map((n) => `${n} x${usage.get(n) ?? 0}`);
  return { root, update, meshCount, signs: [...signs], inventory };
}
export const ENVIRONMENT_INVENTORY = PROP_NAMES;
