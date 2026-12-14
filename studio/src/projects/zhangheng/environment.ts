// Zhang Heng / The Ball That Felt an Earthquake — ANCIENT LUOYANG PLACES.
// Six enclosed, separately-toggleable sets (REDESIGN_PLACES.md), dollhouse
// cutaway on the camera (+z) side: side return walls run to z=+3.5, a lintel
// frames the top, floors end at the walls. NO global ground slab / road /
// plaza pads — every place owns its floor; the road exists only at the gate.
//   x=0  palace hall interior (dais, pillars, lattice, rug)  LUOYANG PALACE
//   x=16 bronze workshop interior (furnace, bellows, jar)    BRONZE WORKSHOP
//   x=32 jar hall interior (platform, star map, THE drop)    LINGTAI · JAR HALL
//   x=48 market square (shops on 3 sides, arch, stalls)      EAST MARKET
//   x=64 west gate road (wall, passage, millet, map board)   WEST GATE
//   x=80 observatory terrace, night (parapet, armillary,
//        gnomon, jar copy, city lights below)                LINGTAI
// Tall FG occluders (pillars/rafters/awnings/arch/rings, named "fg:*") sit
// at |x|>=4.8, z<=3.3 — outside the camera safe volume
// (x -2.6..2.4, y 0.9..4.3, z +3.4..13). colliders[] exports world AABBs
// for walls/lintels/FG/large furniture so QA can sweep the camera.
// Jars (palace/workshop/jarHall/terrace; market+gate have none per shots
// contract) all sit at the CONTRACT anchor local (0,0,-0.6) scale 1, west
// ball seated (-0.78,1.72,-0.15) / landed (-0.78,0.62,-0.15).
// Ball state is a pure function of FRAME, identical on every jar copy:
// tremble shot 1 (f0-51) + pre-release (f738-747), seated otherwise,
// release f748, land f762 (CLANG), resting after. Signs pair Chinese
// (large) with English; deterministic seeded textures; no white border.
// API: buildEnvironment(scene?, helpers?) -> { root, update(frame,u),
//   setPlace(place|null), colliders, meshCount, signs, inventory, jars,
//   stationGroups, placeGroups, dropStateAt(u) }
import * as THREE from "three";

export const STATION_X = {
  palace: 0, workshop: 16, jarHall: 32, market: 48, gate: 64, terrace: 80,
} as const;
export type StationKey = keyof typeof STATION_X;
/** Place ids per SHOT_CONTRACT.md (westGate = legacy station key "gate"). */
export type PlaceId = "palace" | "workshop" | "jarHall" | "market" | "westGate" | "terrace";
export const PLACE_X: Record<PlaceId, number> = {
  palace: 0, workshop: 16, jarHall: 32, market: 48, westGate: 64, terrace: 80,
};

/** Frame timeline (1770f @30fps). Ball: tremble in shot 1, seated through
 *  the palace/workshop story, release f748, land f762 = audio CLANG,
 *  resting in market/gate/terrace finale. Every jar copy syncs. */
export const BALL_TREMBLE_END = 51; // shot 1: f0-51, ball trembles, never falls
export const BALL_PRE_RELEASE = 738; // shot 11 begins: strain/tremble builds
export const BALL_RELEASE_FRAME = 748; // 24.92s jaw opens
export const BALL_LAND_FRAME = 762; // 25.39s CLANG, ball in toad mouth
export type BallState = "tremble" | "seated" | "falling" | "resting";
export function ballStateAtFrame(frame: number): { state: BallState; p: number; tremble: number } {
  if (frame <= BALL_TREMBLE_END) return { state: "tremble", p: 0, tremble: 1 };
  if (frame >= 639 && frame < BALL_PRE_RELEASE) return { state: "tremble", p: 0, tremble: 0.25 + 0.75 * (frame - 639) / (BALL_PRE_RELEASE - 639) };
  if (frame < BALL_PRE_RELEASE) return { state: "seated", p: 0, tremble: 0 };
  if (frame < BALL_RELEASE_FRAME)
    return { state: "tremble", p: 0, tremble: (frame - BALL_PRE_RELEASE) / (BALL_RELEASE_FRAME - BALL_PRE_RELEASE) };
  if (frame < BALL_LAND_FRAME)
    return { state: "falling", p: (frame - BALL_RELEASE_FRAME) / (BALL_LAND_FRAME - BALL_RELEASE_FRAME), tremble: 0 };
  return { state: "resting", p: 1, tremble: 0 };
}
/** u-timeline constants kept for compat (frame/1770 equivalents). */
export const DROP = {
  coldOpenStart: 0, coldOpenEnd: BALL_TREMBLE_END / 1770,
  tremorStart: BALL_PRE_RELEASE / 1770,
  dropStart: BALL_RELEASE_FRAME / 1770, dropEnd: BALL_LAND_FRAME / 1770,
  mapStart: 1287 / 1770, mapEnd: 1400 / 1770, // gate map line draws (shot 18)
  gateDoorsStart: 1131 / 1770, gateDoorsEnd: 1287 / 1770, // messenger arrival
} as const;
/** Compass order around the jar, angle from +z (south, toward camera) to +x. */
export const DIRECTIONS = [
  { zh: "南", en: "SOUTH", short: "S" }, { zh: "東南", en: "SOUTHEAST", short: "SE" },
  { zh: "東", en: "EAST", short: "E" }, { zh: "東北", en: "NORTHEAST", short: "NE" },
  { zh: "北", en: "NORTH", short: "N" }, { zh: "西北", en: "NORTHWEST", short: "NW" },
  { zh: "西", en: "WEST", short: "W" }, { zh: "西南", en: "SOUTHWEST", short: "SW" },
] as const;
/** Index into DIRECTIONS of the dragon whose ball drops (west, toward Longxi). */
export const DROP_DIRECTION_INDEX = 6;

const INK = "#2a1e2e";
type V3 = [number, number, number];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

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
// texture painters (sign English uses a 3x5 pixel font only in the fallback;
// Chinese characters paint for real on canvas, as stroke blocks headless).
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
  E: ["111", "100", "110", "100", "111"], F: ["111", "100", "110", "100", "100"],
  G: ["011", "100", "101", "101", "011"], H: ["101", "101", "111", "101", "101"],
  I: ["111", "010", "010", "010", "111"], J: ["011", "001", "001", "101", "010"],
  K: ["101", "110", "100", "110", "101"], L: ["100", "100", "100", "100", "111"],
  M: ["101", "111", "111", "101", "101"], N: ["101", "111", "111", "101", "101"],
  O: ["010", "101", "101", "101", "010"], P: ["110", "101", "110", "100", "100"],
  Q: ["010", "101", "101", "110", "011"], R: ["110", "101", "110", "101", "101"],
  S: ["011", "100", "010", "001", "110"], T: ["111", "010", "010", "010", "010"],
  U: ["101", "101", "101", "101", "111"], V: ["101", "101", "101", "101", "010"],
  W: ["101", "101", "111", "111", "101"], X: ["101", "101", "010", "101", "101"],
  Y: ["101", "101", "010", "010", "010"], Z: ["111", "001", "010", "100", "111"],
  "0": ["111", "101", "101", "101", "111"], "1": ["010", "110", "010", "010", "111"],
  "2": ["110", "001", "010", "100", "111"], "3": ["110", "001", "010", "001", "110"],
  "4": ["101", "101", "111", "001", "001"], "5": ["111", "100", "110", "001", "110"],
  "6": ["011", "100", "110", "101", "010"], "7": ["111", "001", "010", "010", "010"],
  "8": ["010", "101", "010", "101", "010"], "9": ["010", "101", "011", "001", "110"],
  ",": ["000", "000", "000", "010", "100"], ".": ["000", "000", "000", "000", "010"],
  "·": ["000", "000", "010", "000", "000"], "-": ["000", "000", "111", "000", "000"],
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
  measureText(t: string) {
    // CJK glyphs measure full-width; latin at 0.8em (pixel-font advance)
    let w = 0;
    for (const ch of t) w += (ch.charCodeAt(0) > 0x2e7f ? 1.05 : 0.8) * this.fontPx();
    return { width: w };
  }
  fillText(t: string, x: number, y: number) {
    const cell = this.fontPx() / 5;
    const w = this.measureText(t).width;
    let cx = this.textAlign === "center" ? x - w / 2 : x;
    const top = this.textBaseline === "middle" ? y - this.fontPx() / 2 : y - this.fontPx();
    for (const ch of t.toUpperCase()) {
      if (ch.charCodeAt(0) > 0x2e7f) {
        // headless CJK placeholder: clerical-style stroke block (real glyphs
        // paint on canvas in the render; English label carries readability)
        const s = this.fontPx() * 0.92;
        this.fillRect(cx + s * 0.08, top + s * 0.12, s * 0.84, s * 0.13);
        this.fillRect(cx + s * 0.44, top + s * 0.05, s * 0.13, s * 0.9);
        this.fillRect(cx + s * 0.14, top + s * 0.5, s * 0.72, s * 0.12);
        this.fillRect(cx + s * 0.18, top + s * 0.86, s * 0.64, s * 0.12);
        cx += 1.05 * this.fontPx();
        continue;
      }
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
/** fitText-style fit: largest px whose measured line fits; throws if a word
 *  cannot fit even at minPx (fix the board geometry, never clip text). */
function fitText(g: G, text: string, maxW: number, maxH: number) {
  for (let px = Math.floor(maxH); px >= 10; px -= 2) {
    g.font = `bold ${px}px "Noto Serif CJK SC", "Noto Sans CJK SC", Georgia, serif`;
    if (g.measureText(text).width <= maxW) return { px };
  }
  throw new Error(`environment: sign text "${text}" does not fit its board (${maxW}x${maxH}px) — widen the board`);
}

// ---------- painted texture library (Han set) ----------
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
  loess: () => paintTex("loess", 512, 512, (g, r) => {
    g.fillStyle = "#c8a165"; g.fillRect(0, 0, 512, 512);
    blotch(g, r, 512, 512, ["rgba(217,199,167,.24)", "rgba(176,141,95,.22)", "rgba(232,214,178,.2)"], 64, 18, 72);
    for (let i = 0; i < 30; i++) {
      const y = r() * 512;
      inkStroke(g, [[-8, y], [170 + r() * 120, y - 8 + r() * 16], [520, y - 4]], 2.4, "rgba(122,94,58,.18)");
    }
    blotch(g, r, 512, 512, ["rgba(90,68,40,.5)", "rgba(246,232,196,.6)"], 320, 1.4, 3.6);
  }),
  paving: () => paintTex("paving", 512, 512, (g, r) => {
    g.fillStyle = "#6f6a60"; g.fillRect(0, 0, 512, 512);
    const cols = ["#a39c8e", "#98917f", "#ada48f", "#8f8878", "#a89f8b"];
    for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) {
      const x = col * 172 + (row % 2) * 52 - 26, y = row * 128;
      g.fillStyle = cols[Math.floor(r() * cols.length) % cols.length];
      g.beginPath();
      g.moveTo(x + 7, y + 9); g.lineTo(x + 164, y + 5); g.lineTo(x + 168, y + 120); g.lineTo(x + 10, y + 124);
      g.closePath(); g.fill();
      g.strokeStyle = "rgba(52,44,40,.38)"; g.lineWidth = 3; g.stroke();
      g.fillStyle = "rgba(255,252,240,.13)"; g.fillRect(x + 10, y + 9, 152, 9);
      blotch(g, r, 1, 1, ["rgba(255,255,255,.1)"], 0, 1, 2);
      for (let k = 0; k < 16; k++) {
        g.fillStyle = r() > 0.5 ? "rgba(90,86,76,.4)" : "rgba(232,226,210,.35)";
        g.fillRect(x + 14 + r() * 144, y + 16 + r() * 96, 3.4, 2.4);
      }
    }
  }),
  rammed: () => paintTex("rammed", 512, 512, (g, r) => {
    g.fillStyle = "#bb9a6c"; g.fillRect(0, 0, 512, 512);
    const cols = ["#c2a273", "#b89468", "#c8aa7c", "#b08d5f"];
    for (let band = 0; band < 8; band++) {
      g.fillStyle = cols[band % 4]; g.fillRect(0, band * 64, 512, 60);
      g.fillStyle = "rgba(90,70,44,.32)"; g.fillRect(0, band * 64 + 60, 512, 4);
      g.fillStyle = "rgba(255,240,210,.14)"; g.fillRect(0, band * 64, 512, 5);
      for (let k = 0; k < 22; k++) {
        g.fillStyle = r() > 0.5 ? "rgba(90,68,42,.35)" : "rgba(230,208,168,.3)";
        g.fillRect(r() * 512, band * 64 + 8 + r() * 46, 4 + r() * 9, 3);
      }
    }
    blotch(g, r, 512, 512, ["rgba(120,92,58,.2)", "rgba(238,220,182,.16)"], 30, 20, 66);
  }),
  whitewash: () => paintTex("whitewash", 512, 512, (g, r) => {
    g.fillStyle = "#e8dfce"; g.fillRect(0, 0, 512, 512);
    blotch(g, r, 512, 512, ["rgba(222,208,182,.42)", "rgba(250,244,228,.4)", "rgba(206,190,160,.32)"], 54, 20, 72);
    g.fillStyle = "rgba(214,198,166,.55)"; g.fillRect(84, 110, 96, 72);
    g.strokeStyle = "rgba(150,132,102,.5)"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(84, 110); g.lineTo(180, 110); g.lineTo(180, 182); g.lineTo(84, 182); g.closePath(); g.stroke();
    for (let i = 0; i < 16; i++) {
      g.fillStyle = "rgba(150,132,104,.16)";
      g.fillRect(r() * 512, 0, 3 + r() * 6, 90 + r() * 230);
    }
    g.fillStyle = "rgba(160,132,92,.34)"; g.fillRect(0, 452, 512, 60);
  }),
  roofTile: () => paintTex("rooftile", 512, 512, (g, r) => {
    g.fillStyle = "#4c5054"; g.fillRect(0, 0, 512, 512);
    for (let col = 0; col < 8; col++) {
      const x = col * 64;
      g.fillStyle = ["#7d8280", "#757a78", "#848986"][col % 3];
      g.fillRect(x + 2, 0, 34, 512); // pan tile
      g.fillStyle = "#565b5e"; g.fillRect(x + 36, 0, 9, 512); // cover tile shade
      g.fillStyle = "#92978f"; g.fillRect(x + 45, 0, 11, 512); // cover tile crest
      g.fillStyle = "#43484c"; g.fillRect(x + 56, 0, 8, 512);
      g.fillStyle = "rgba(30,32,36,.6)"; g.fillRect(x, 0, 3, 512);
    }
    for (let row = 0; row < 6; row++) {
      g.fillStyle = "rgba(34,36,40,.5)"; g.fillRect(0, row * 86 + 82, 512, 4);
      g.fillStyle = "rgba(216,204,178,.15)"; g.fillRect(0, row * 86 + 73, 512, 9);
    }
    blotch(g, r, 512, 512, ["rgba(200,192,168,.13)", "rgba(70,84,66,.15)"], 36, 16, 58);
    for (let i = 0; i < 9; i++) {
      g.fillStyle = "rgba(178,182,172,.45)";
      g.fillRect(Math.floor(r() * 8) * 64 + 4, Math.floor(r() * 6) * 86 + 6, 30, 72);
    }
  }),
  timber: () => paintTex("timber", 256, 256, (g, r) => {
    g.fillStyle = "#5a4230"; g.fillRect(0, 0, 256, 256);
    const cols = ["#6e4a2f", "#63452c", "#775234", "#59402a"];
    for (let i = 0; i < 4; i++) {
      g.fillStyle = cols[i % 4]; g.fillRect(0, i * 64, 256, 60);
      g.fillStyle = "rgba(30,20,14,.7)"; g.fillRect(0, i * 64 + 60, 256, 4);
      for (let k = 0; k < 6; k++) {
        const y = i * 64 + 9 + r() * 44;
        inkStroke(g, [[-6, y], [90, y + (r() - 0.5) * 8], [262, y]], 2, r() > 0.5 ? "rgba(46,32,20,.55)" : "rgba(150,112,74,.4)");
      }
      g.strokeStyle = "rgba(40,26,16,.8)"; g.lineWidth = 2;
      g.beginPath(); g.ellipse(34 + r() * 188, i * 64 + 18 + r() * 28, 7, 4.6, 0.2, 0, 7); g.stroke();
    }
  }),
  bronze: () => paintTex("bronze", 512, 512, (g, r) => {
    g.fillStyle = "#7a6a3f"; g.fillRect(0, 0, 512, 512);
    blotch(g, r, 512, 512, ["rgba(94,138,122,.34)", "rgba(176,125,60,.36)", "rgba(88,72,40,.4)", "rgba(227,185,106,.2)"], 86, 16, 64);
    for (let i = 0; i < 300; i++) {
      g.fillStyle = ["rgba(94,138,122,.6)", "rgba(60,48,28,.55)", "rgba(240,205,130,.5)"][Math.floor(r() * 3) % 3];
      g.beginPath(); g.arc(r() * 512, r() * 512, 1 + r() * 3.2, 0, 7); g.fill();
    }
    for (let i = 0; i < 18; i++) {
      const y = r() * 512;
      inkStroke(g, [[r() * 180, y], [320 + r() * 192, y + (r() - 0.5) * 26]], 4, "rgba(240,205,130,.26)");
    }
  }),
  silk: () => paintTex("silk", 256, 256, (g, r) => {
    g.fillStyle = "#e6d9bc"; g.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 4) {
      g.fillStyle = x % 8 ? "rgba(190,168,128,.28)" : "rgba(255,250,234,.3)";
      g.fillRect(x, 0, 2, 256);
    }
    for (let y = 0; y < 256; y += 4) { g.fillStyle = "rgba(170,148,110,.14)"; g.fillRect(0, y, 256, 1.6); }
    blotch(g, r, 256, 256, ["rgba(214,196,158,.3)", "rgba(250,242,220,.3)"], 22, 14, 48);
  }),
  bamboo: () => paintTex("bamboo", 512, 384, (g, r) => {
    g.fillStyle = "#c9b183"; g.fillRect(0, 0, 512, 384);
    for (let i = 0; i < 16; i++) {
      const x = i * 32;
      g.fillStyle = i % 2 ? "#d8c096" : "#cdb488"; g.fillRect(x + 1.5, 0, 29, 384);
      g.fillStyle = "rgba(90,70,40,.55)"; g.fillRect(x, 0, 2.4, 384);
      for (let row = 0; row < 7; row++) {
        const cy = 30 + row * 50;
        for (let sLine = 0; sLine < 3; sLine++)
          inkStroke(g, [[x + 7 + r() * 5, cy + sLine * 9], [x + 20 + r() * 6, cy + sLine * 9 + (r() - 0.5) * 4]], 3, "rgba(40,32,28,.82)");
        inkStroke(g, [[x + 15, cy - 4], [x + 14 + (r() - 0.5) * 6, cy + 24]], 2.6, "rgba(40,32,28,.82)");
      }
    }
    for (const cy of [52, 330]) { g.fillStyle = "rgba(122,58,42,.85)"; g.fillRect(0, cy, 512, 6); }
  }),
  starMap: () => paintTex("starmap", 512, 384, (g, r) => {
    g.fillStyle = "#e2d6ba"; g.fillRect(0, 0, 512, 384);
    blotch(g, r, 512, 384, ["rgba(206,188,150,.4)", "rgba(244,236,214,.4)"], 36, 18, 62);
    inkStroke(g, [[-10, 304], [150, 196], [340, 150], [522, 58]], 13, "rgba(176,58,46,.72)");
    g.strokeStyle = "rgba(46,64,87,.55)"; g.lineWidth = 2.4;
    for (let ring = 0; ring < 3; ring++) { g.beginPath(); g.arc(256, 192, 66 + ring * 52, 0, 7); g.stroke(); }
    for (let c = 0; c < 11; c++) {
      let x = 36 + r() * 440, y = 30 + r() * 324;
      const pts: [number, number][] = [[x, y]];
      for (let k = 0; k < 4; k++) { x += (r() - 0.42) * 74; y += (r() - 0.5) * 54; pts.push([x, y]); }
      inkStroke(g, pts, 1.8, "rgba(52,48,64,.6)");
      for (const [px, py] of pts) {
        g.fillStyle = "#2e3448"; g.beginPath(); g.arc(px, py, 3.6 + r() * 2.6, 0, 7); g.fill();
        g.fillStyle = "rgba(255,250,230,.85)"; g.beginPath(); g.arc(px - 1.2, py - 1.2, 1.4, 0, 7); g.fill();
      }
    }
    g.fillStyle = "rgba(176,58,46,.9)"; g.fillRect(452, 316, 38, 38);
    g.fillStyle = "rgba(255,244,220,.9)";
    g.fillRect(460, 324, 9, 9); g.fillRect(474, 324, 9, 9); g.fillRect(467, 338, 9, 9);
  }),
  design: () => paintTex("design", 512, 512, (g, r) => {
    // Zhang Heng's plan: circle, 8 dragon marks, 8 toad marks, direction
    // characters, side profile sketch, red seal (ENVIRONMENT_A §5.3.2)
    g.fillStyle = "#eadfc2"; g.fillRect(0, 0, 512, 512);
    blotch(g, r, 512, 512, ["rgba(216,198,158,.36)", "rgba(250,242,220,.36)"], 30, 18, 60);
    g.strokeStyle = "#3a3230"; g.lineWidth = 5;
    g.beginPath(); g.arc(256, 252, 168, 0, 7); g.stroke();
    g.lineWidth = 2.4;
    g.beginPath(); g.arc(256, 252, 118, 0, 7); g.stroke();
    g.beginPath(); g.arc(256, 252, 62, 0, 7); g.stroke();
    g.textAlign = "center"; g.textBaseline = "middle";
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const dx = Math.cos(a), dy = Math.sin(a);
      inkStroke(g, [[256 + dx * 62, 252 + dy * 62], [256 + dx * 168, 252 + dy * 168]], 2.2, "rgba(58,50,48,.65)");
      // dragon mark (head wedge + ball dot) on outer ring
      g.fillStyle = "#8c5a24";
      g.beginPath(); g.arc(256 + dx * 146, 252 + dy * 146, 15, 0, 7); g.fill();
      g.fillStyle = "#e3b96a";
      g.beginPath(); g.arc(256 + dx * 122, 252 + dy * 122, 8, 0, 7); g.fill();
      // toad mark (dome) inside
      g.fillStyle = "#6f7a4a";
      g.beginPath(); g.ellipse(256 + dx * 92, 252 + dy * 92, 14, 10, a, 0, 7); g.fill();
      g.fillStyle = "#2e2a28";
      g.font = `bold 30px "Noto Serif CJK SC", serif`;
      g.fillText(DIRECTIONS[i].zh, 256 + dx * 196, 252 + dy * 196);
    }
    g.fillStyle = "#2e2a28";
    g.font = `bold 44px "Noto Serif CJK SC", serif`;
    g.fillText("八方", 256, 60);
    g.font = "bold 25px Georgia, serif";
    g.fillText("EIGHT DIRECTIONS", 256, 472);
    g.fillStyle = "rgba(176,58,46,.92)"; g.fillRect(438, 420, 44, 44);
    g.fillStyle = "rgba(255,244,220,.92)";
    g.fillRect(447, 429, 10, 10); g.fillRect(463, 429, 10, 10); g.fillRect(455, 445, 10, 10);
  }),
  map: () => paintTex("finalemap", 640, 480, (g, r) => {
    // Finale schematic map (not to scale): Luoyang east, quake west, road line
    g.fillStyle = "#e6d8b8"; g.fillRect(0, 0, 640, 480);
    blotch(g, r, 640, 480, ["rgba(206,186,146,.4)", "rgba(246,238,216,.38)", "rgba(170,180,150,.3)"], 44, 22, 76);
    // mountain ranges west
    for (let i = 0; i < 16; i++) {
      const x = 24 + r() * 210, y = 60 + r() * 350, s = 26 + r() * 40;
      g.fillStyle = ["#7a8aa0", "#67788e", "#8a9ab0"][i % 3];
      g.beginPath(); g.moveTo(x - s, y + s * 0.7); g.lineTo(x, y - s); g.lineTo(x + s, y + s * 0.7); g.closePath(); g.fill();
      g.fillStyle = "rgba(255,252,244,.85)";
      g.beginPath(); g.moveTo(x - s * 0.28, y - s * 0.52); g.lineTo(x, y - s); g.lineTo(x + s * 0.28, y - s * 0.52); g.closePath(); g.fill();
    }
    // river
    inkStroke(g, [[640, 120], [470, 190], [350, 300], [210, 430]], 13, "rgba(94,138,160,.75)");
    inkStroke(g, [[640, 120], [470, 190], [350, 300], [210, 430]], 5, "rgba(160,200,220,.8)");
    // fields patchwork east
    for (let i = 0; i < 22; i++) {
      g.fillStyle = ["rgba(196,178,96,.5)", "rgba(150,168,104,.5)", "rgba(220,196,130,.5)"][i % 3];
      g.fillRect(400 + r() * 220, 40 + r() * 380, 34 + r() * 52, 24 + r() * 36);
    }
    // Luoyang city wall square + gate
    g.strokeStyle = "#6e4a2f"; g.lineWidth = 7;
    g.beginPath(); g.moveTo(486, 176); g.lineTo(596, 176); g.lineTo(596, 300); g.lineTo(486, 300); g.closePath(); g.stroke();
    g.fillStyle = "#b03a2e"; g.fillRect(528, 158, 26, 22);
    g.fillStyle = "#2e2a28"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `bold 40px "Noto Serif CJK SC", serif`;
    g.fillText("洛陽", 541, 238);
    g.font = "bold 27px Georgia, serif";
    g.fillText("LUOYANG", 541, 272);
    // quake mark west
    g.strokeStyle = "#b03a2e"; g.lineWidth = 6;
    for (const rr of [20, 36, 54]) { g.beginPath(); g.arc(132, 238, rr, 0, 7); g.stroke(); }
    g.fillStyle = "#b03a2e"; g.beginPath(); g.arc(132, 238, 9, 0, 7); g.fill();
    g.fillStyle = "#2e2a28";
    g.font = "bold 25px Georgia, serif";
    g.fillText("EARTHQUAKE", 132, 322);
    g.font = "bold 22px Georgia, serif";
    g.fillText("ABOUT 400 MILES WEST", 320, 448);
    g.fillStyle = "rgba(176,58,46,.92)"; g.fillRect(576, 408, 40, 40);
    g.fillStyle = "rgba(255,244,220,.92)";
    g.fillRect(584, 416, 9, 9); g.fillRect(599, 416, 9, 9); g.fillRect(591, 431, 9, 9);
  }),
  awning: (c1: string, c2: string) => paintTex(`awning:${c1}:${c2}`, 256, 256, (g, r) => {
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c1 : c2; g.fillRect(i * 32, 0, 32, 256); }
    blotch(g, r, 256, 256, ["rgba(120,96,64,.2)", "rgba(255,250,236,.18)"], 26, 14, 46);
    g.fillStyle = "rgba(90,70,44,.5)"; g.fillRect(0, 238, 256, 18); // frayed hem shadow
    for (let i = 0; i < 24; i++) { g.fillStyle = "rgba(90,70,44,.65)"; g.fillRect(r() * 256, 248, 2.4, 8); }
  }),
  lattice: () => paintTex("lattice", 256, 256, (g) => {
    g.fillStyle = "#f0e2c0"; g.fillRect(0, 0, 256, 256); // silk backing glow
    g.fillStyle = "#4a3828";
    for (let i = 0; i <= 4; i++) { g.fillRect(i * 64 - 5, 0, 10, 256); g.fillRect(0, i * 64 - 5, 256, 10); }
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      g.beginPath();
      g.moveTo(x * 64 + 32, y * 64 + 10); g.lineTo(x * 64 + 54, y * 64 + 32);
      g.lineTo(x * 64 + 32, y * 64 + 54); g.lineTo(x * 64 + 10, y * 64 + 32);
      g.closePath();
      g.strokeStyle = "#5a4632"; g.lineWidth = 6; g.stroke();
    }
  }),
  bannerHan: () => paintTex("bannerhan", 256, 512, (g, r) => {
    g.fillStyle = "#2e4057"; g.fillRect(0, 0, 256, 512);
    blotch(g, r, 256, 512, ["rgba(70,96,128,.4)", "rgba(30,42,60,.4)"], 30, 18, 58);
    g.strokeStyle = "#b03a2e"; g.lineWidth = 16;
    g.beginPath(); g.moveTo(10, 10); g.lineTo(246, 10); g.lineTo(246, 502); g.lineTo(10, 502); g.closePath(); g.stroke();
    g.fillStyle = "#e8c87a"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `bold 150px "Noto Serif CJK SC", serif`;
    g.fillText("漢", 128, 196);
    g.beginPath(); g.arc(128, 372, 52, 0, 7); g.fill(); // sun disc
    g.fillStyle = "#2e4057";
    g.beginPath(); g.arc(128, 372, 38, 0, 7); g.fill();
    g.fillStyle = "#e8c87a";
    g.font = "bold 40px Georgia, serif";
    g.fillText("HAN", 128, 462);
  }),
};

// ---------- two-tone warm-lit / cool-shade materials (env-local patch) ----------
const SUN_DIR = new THREE.Vector3(-0.5, 0.82, 0.42).normalize(); // morning, camera-left
const shadeUniforms = {
  uSunDir: { value: SUN_DIR },
  uWarm: { value: new THREE.Color(1.15, 1.05, 0.9) },
  uCool: { value: new THREE.Color(0.74, 0.79, 0.98) }, // lifted shade: interiors/corridors stay readable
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
  m.customProgramCacheKey = () => "zhangheng-two-tone";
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
const basic = (c: string, opacity = 1, k = 1) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });

// ---------- geometry helpers (cached, ink-edged) ----------
const GEO = new Map<string, THREE.BufferGeometry>();
const geo = (key: string, make: () => THREE.BufferGeometry) => {
  let g = GEO.get(key);
  if (!g) { g = make(); GEO.set(key, g); }
  return g;
};
const r2 = (n: number) => Math.round(n * 40) / 40;
const inkMat = new THREE.LineBasicMaterial({ color: new THREE.Color(INK), transparent: true, opacity: 0.5 });
function mesh(parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material,
  x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, ink = false): THREE.Mesh {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  o.castShadow = true; o.receiveShadow = true;
  if (ink) {
    g.computeBoundingSphere();
    if ((g.boundingSphere?.radius ?? 0) < 0.42) { parent.add(o); return o; }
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
  x: number, y: number, z: number, seg = 11, ink = false) =>
  mesh(p, geo(`c${r2(r0)},${r2(r1)},${r2(h)},${seg}`, () => new THREE.CylinderGeometry(r1, r0, h, seg)),
    typeof m === "string" ? mat(m) : m, x, y + h / 2, z, 0, 0, 0, ink);
/** sphere, y = centre */
const ball = (p: THREE.Object3D, r: number, m: THREE.Material | string,
  x: number, y: number, z: number, sy = 1, sx = 1, sz = 1) => {
  const o = mesh(p, geo(`s${r2(r)}`, () => new THREE.SphereGeometry(r, 11, 8)),
    typeof m === "string" ? mat(m) : m, x, y, z);
  o.scale.set(sx, sy, sz);
  return o;
};
const cone = (p: THREE.Object3D, r: number, h: number, m: THREE.Material | string,
  x: number, y: number, z: number, seg = 9, ink = false) =>
  mesh(p, geo(`k${r2(r)},${r2(h)},${seg}`, () => new THREE.ConeGeometry(r, h, seg)),
    typeof m === "string" ? mat(m) : m, x, y + h / 2, z, 0, 0, 0, ink);
const torus = (p: THREE.Object3D, r: number, t: number, m: THREE.Material | string,
  x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2) =>
  mesh(p, geo(`t${r2(r)},${r2(t)},${r2(arc)}`, () => new THREE.TorusGeometry(r, t, 6, 20, arc)),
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
type Inst = { x: number; y: number; z: number; s?: number; sy?: number; ry?: number; rz?: number; rx?: number; c?: string };
function instanced(p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, list: Inst[]) {
  const im = new THREE.InstancedMesh(g, m, list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(),
    v = new THREE.Vector3(), sc = new THREE.Vector3();
  list.forEach((t, i) => {
    e.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0); q.setFromEuler(e);
    v.set(t.x, t.y, t.z); sc.set(t.s ?? 1, t.sy ?? t.s ?? 1, t.s ?? 1);
    m4.compose(v, q, sc); im.setMatrixAt(i, m4);
    if (t.c) im.setColorAt(i, new THREE.Color(t.c));
  });
  im.receiveShadow = true; im.castShadow = false;
  p.add(im);
  return im;
}
/** Han tiled roof: two sloped tile planes + ridge + tile-end row + rafter tails.
 *  Origin at eave centre height y; w along x, d depth, rise to ridge. */
function tiledRoof(p: THREE.Object3D, w: number, d: number, rise: number, y: number, z: number,
  opts: { ridge?: string; tileEnds?: boolean } = {}) {
  const g = grp(p, 0, y, z);
  const tile = texMat("rooftile", TEX.roofTile(), Math.max(2, Math.round(w / 1.6)), 2);
  const slopeLen = Math.hypot(d / 2, rise);
  const ang = Math.atan2(rise, d / 2);
  for (const side of [1, -1]) {
    const plane = box(g, w, 0.14, slopeLen + 0.3, tile, 0, rise / 2 - 0.07, side * d / 4, 0, true);
    plane.rotation.x = side * ang;
    // eave board + rafter tails under the front eave
    box(g, w, 0.16, 0.18, "#4a3828", 0, -0.14, side * (d / 2 + 0.12));
    if (side === 1) {
      const tails: Inst[] = [];
      for (let x = -w / 2 + 0.35; x < w / 2; x += 0.62)
        tails.push({ x, y: -0.2, z: d / 2 + 0.02, rx: Math.PI / 2 - 0.35 });
      instanced(g, geo("rafterTail", () => new THREE.CylinderGeometry(0.045, 0.045, 0.55, 7)),
        mat("#5a4632"), tails);
      if (opts.tileEnds !== false) {
        const ends: Inst[] = [];
        for (let x = -w / 2 + 0.3; x < w / 2; x += 0.6)
          ends.push({ x, y: 0.02, z: d / 2 + 0.22, rx: Math.PI / 2 });
        instanced(g, geo("wadang", () => new THREE.CylinderGeometry(0.13, 0.13, 0.07, 12)),
          mat("#7d8280"), ends);
      }
    }
  }
  // ridge beam + end ornaments (simple chiwen, Han-sparse) + crest wave
  box(g, w * 0.92, 0.26, 0.4, opts.ridge ?? "#5a5e63", 0, rise + 0.02, 0, 0, true);
  for (const sx of [-1, 1]) {
    const orn = cone(g, 0.22, 0.62, "#5a5e63", sx * w * 0.46, rise + 0.2, 0, 8, true);
    orn.rotation.z = -sx * 0.5;
    ball(g, 0.13, "#8a8f8c", sx * w * 0.46, rise + 0.62, 0);
  }
  const crest: Inst[] = [];
  for (let x = -w * 0.4; x <= w * 0.4; x += 0.55) crest.push({ x, y: rise + 0.34, z: 0 });
  instanced(g, geo("ridgeTile", () => new THREE.CylinderGeometry(0.11, 0.11, 0.34, 9)),
    mat("#6e7276"), crest);
  return g;
}
/** bracket cluster (chunky Han dougong): capital block + cross arms */
function bracket(p: THREE.Object3D, x: number, y: number, z: number, s = 1) {
  const g = grp(p, x, y, z);
  box(g, 0.52 * s, 0.2 * s, 0.52 * s, "#8c3a2a", 0, 0, 0, 0, true);
  box(g, 1.05 * s, 0.18 * s, 0.34 * s, "#7a3326", 0, 0.2 * s, 0);
  box(g, 0.8 * s, 0.18 * s, 0.95 * s, "#7a3326", 0, 0.38 * s, 0.08 * s);
  return g;
}

// ---------- signs: Chinese (large) + English label, fitText board ----------
// Board geometry is fixed by the caller; text shrinks to fit or throws.
// Named "sign:<ENGLISH>" (eratosthenes convention) with userData {zh,en}.
const signs: THREE.Object3D[] = [];
function sign(parent: THREE.Object3D, zh: string, en: string, x: number, y: number, z: number,
  w: number, h: number, opts: { bg?: string; fg?: string; trim?: string; posts?: boolean; ry?: number; vertical?: boolean } = {}) {
  const bg = opts.bg ?? "#3a2c22", fg = opts.fg ?? "#f2e3bc", trim = opts.trim ?? "#c9a44c";
  const g = grp(parent, x, y, z, opts.ry ?? 0);
  // canvas resolution follows board geometry: widening a board enlarges the
  // lettering itself (readability fix is geometry, never text shrink)
  const cw = Math.min(1536, Math.max(768, Math.round(300 * w)));
  const ch = Math.max(128, Math.round((cw * h) / w));
  const tex = paintTex(`sign:${zh}:${en}:${bg}:${cw}x${ch}`, cw, ch, (c) => {
    c.fillStyle = bg; c.fillRect(0, 0, cw, ch);
    // wood grain streaks
    c.fillStyle = "rgba(0,0,0,.14)";
    for (let i = 0; i < 7; i++) c.fillRect(0, (ch / 7) * i + 4, cw, 3);
    c.strokeStyle = trim; c.lineWidth = 13;
    c.beginPath(); c.moveTo(11, 11); c.lineTo(cw - 11, 11); c.lineTo(cw - 11, ch - 11); c.lineTo(11, ch - 11); c.closePath(); c.stroke();
    c.strokeStyle = "rgba(20,14,18,.75)"; c.lineWidth = 4;
    c.beginPath(); c.moveTo(25, 25); c.lineTo(cw - 25, 25); c.lineTo(cw - 25, ch - 25); c.lineTo(25, ch - 25); c.closePath(); c.stroke();
    c.textAlign = "center"; c.textBaseline = "middle";
    const zhH = en ? ch * 0.56 : ch * 0.72;
    const zhFit = fitText(c, zh, cw - 84, zhH);
    c.font = `bold ${zhFit.px}px "Noto Serif CJK SC", "Noto Sans CJK SC", serif`;
    c.fillStyle = "rgba(12,8,10,.85)";
    c.fillText(zh, cw / 2 + 3, (en ? ch * 0.34 : ch / 2) + 4);
    c.fillStyle = fg;
    c.fillText(zh, cw / 2, en ? ch * 0.34 : ch / 2);
    if (en) {
      const enFit = fitText(c, en, cw - 84, ch * 0.3);
      c.font = `bold ${enFit.px}px Georgia, 'Times New Roman', serif`;
      c.fillStyle = "rgba(12,8,10,.85)";
      c.fillText(en, cw / 2 + 2, ch * 0.76 + 3);
      c.fillStyle = opts.fg ? fg : "#e8d9ae";
      c.fillText(en, cw / 2, ch * 0.76);
    }
  });
  box(g, w + 0.2, h + 0.2, 0.13, trim, 0, -h / 2 - 0.1, -0.05, 0, true);
  box(g, w + 0.34, 0.09, 0.18, trim, 0, -h / 2 - 0.19, -0.03, 0, true); // bottom rail
  const face = mesh(g, geo(`pl${r2(w)},${r2(h)}`, () => new THREE.PlaneGeometry(w, h)),
    new THREE.MeshBasicMaterial({ map: tex }), 0, 0, 0.03);
  face.castShadow = false;
  // hanging cords / studs
  for (const sx of [-1, 1]) ball(g, 0.045, "#c9a44c", sx * (w / 2 - 0.12), h / 2 - 0.02, 0.05);
  if (opts.posts) {
    const postH = Math.max(0.2, y - h / 2);
    cyl(g, 0.07, 0.08, postH, "#5a4632", -w / 2 + 0.3, -y, -0.12, 8);
    cyl(g, 0.07, 0.08, postH, "#5a4632", w / 2 - 0.3, -y, -0.12, 8);
  }
  g.name = `sign:${en || zh}`;
  g.userData = { zh, en, w, h };
  signs.push(g);
  return g;
}

// ---------- animation registries (update() drives these, absolute values) ----------
export type JarHandle = {
  group: THREE.Group;
  station: StationKey | "prop";
  /** balls[i] world-ish local pos is driven by update; index = DIRECTIONS */
  balls: THREE.Mesh[];
  jaws: THREE.Group[];
  toads: THREE.Group[];
  dragons: THREE.Group[];
  lid: THREE.Group;
  turntable: THREE.Group | null;
  /** drop progress 0 seated .. 1 landed in toad, at timeline u */
  dropAt: (u: number) => number;
};
type Anim = {
  flags: { g: THREE.Group; phase: number; amp: number }[];
  lanterns: { g: THREE.Group; phase: number }[];
  pineCrowns: { g: THREE.Group; phase: number }[];
  clouds: { g: THREE.Group; x: number; phase: number }[];
  birds: { g: THREE.Group; off: number; y: number }[];
  flames: { g: THREE.Group; phase: number }[];
  smoke: { g: THREE.Group; phase: number; h: number }[];
  steam: { g: THREE.Group; phase: number }[];
  armillary: THREE.Group | null;
  bellows: THREE.Group | null;
  lampChain: THREE.Group | null;
  ripples: { g: THREE.Group; kind: "bowl" | "trough" | "water" }[];
  countingRods: THREE.Group | null;
  mirrors: { g: THREE.Group; phase: number }[];
  garlic: { g: THREE.Group; phase: number }[];
  mapLine: THREE.Object3D[];
  mapPulse: THREE.Mesh | null;
  gateDoors: { l: THREE.Group; r: THREE.Group } | null;
  dustMotes: THREE.Points | null;
  catTail: THREE.Group | null;
  waterMats: THREE.MeshBasicMaterial[];
  practicals: { light: THREE.PointLight; base: number; phase: number; flicker: number }[];
  unveilCloth: THREE.Group | null;
  floorLine: THREE.Object3D[];
  floorHalo: THREE.Object3D[];
  floorHead: THREE.Mesh | null;
  floorOrigin: THREE.Mesh | null;
  floorCurve: THREE.CatmullRomCurve3 | null;
  horse: THREE.Group | null;
  horseBody: THREE.Group | null;
  horseNeck: THREE.Group | null;
  horseTail: THREE.Group | null;
  horseLegs: THREE.Group[];
  horseKnees: THREE.Group[];
  horseHooves: THREE.Mesh[];
  riderLegs: THREE.Group[];
  about400Sign: THREE.Object3D | null;
  mapBoard: THREE.Object3D | null;
  eastMarketSign: THREE.Object3D | null;
};
const newAnim = (): Anim => ({
  flags: [], lanterns: [], pineCrowns: [], clouds: [], birds: [], flames: [],
  smoke: [], steam: [], armillary: null, bellows: null, lampChain: null,
  ripples: [], countingRods: null, mirrors: [], garlic: [], mapLine: [],
  mapPulse: null, gateDoors: null, dustMotes: null, catTail: null, waterMats: [], practicals: [],
  unveilCloth: null, floorLine: [], floorHalo: [], floorHead: null, floorOrigin: null,
  floorCurve: null, horse: null, horseBody: null,
  horseNeck: null, horseTail: null, horseLegs: [], horseKnees: [], horseHooves: [], riderLegs: [],
  about400Sign: null, mapBoard: null, eastMarketSign: null,
});


// ---------- v3 round2 hero props: cloth / floor-light / horse ----------
const UNVEIL_PROFILE: [number, number][] = [
  [1.18, 0.14], [1.17, 0.45], [1.14, 0.85], [1.12, 1.25], [1.11, 1.60],
  [1.10, 1.92], [1.00, 2.14], [0.74, 2.32], [0.40, 2.44], [0.001, 2.50],
];
function buildUnveilCloth(parent: THREE.Object3D): THREE.Group {
  const g = grp(parent, 0, 1.25, -0.6);
  g.name = "prop:unveilCloth";
  const drape = grp(g, 0, -1.25, 0);
  const lathe = new THREE.LatheGeometry(UNVEIL_PROFILE.map(([x, y]) => new THREE.Vector2(x, y)), 36);
  const pos = lathe.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.01) { const k = 1 + 0.02 * Math.sin(Math.atan2(x, z) * 9 + y * 2.2);
      pos.setX(i, x * k); pos.setZ(i, z * k); }
  }
  lathe.computeVertexNormals();
  mesh(drape, lathe, twoTone(new THREE.MeshLambertMaterial({ color: new THREE.Color("#9e2b25"), flatShading: true })));
  const lining = mesh(drape, lathe, twoTone(new THREE.MeshLambertMaterial({ color: new THREE.Color("#5e1f2e"), side: THREE.BackSide, flatShading: true })));
  lining.scale.setScalar(0.99);
  torus(drape, 1.18, 0.04, mat("#c9a44c"), 0, 0.16, 0, Math.PI / 2);
  torus(drape, 1.145, 0.025, mat("#c9a44c"), 0, 0.85, 0, Math.PI / 2);
  torus(drape, 1.105, 0.025, mat("#c9a44c"), 0, 1.92, 0, Math.PI / 2);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2, sn = Math.sin(a), cs = Math.cos(a);
    tube(drape, [sn * 1.2, 0.18, cs * 1.2], [sn * 1.13, 1.9, cs * 1.13], 0.018, "#6e2129");
  }
  ball(drape, 0.09, mat("#c9a44c"), 0, 2.52, 0);
  const tab = box(drape, 0.34, 0.5, 0.06, "#7a1f24", -0.85, 1.05, 0.25, 0, true);
  tab.rotation.z = -0.18;
  torus(drape, 0.09, 0.02, mat("#c9a44c"), -0.95, 1.3, 0.25);
  return g;
}
export function unveilClothAt(frame: number) {
  const K: number[][] = [
    [51, 1.78, 0.98, -1.25, 0.06, 0.35, -0.28, 0.18, 0.57, 0.18],
    [248, 1.78, 0.98, -1.25, 0.06, 0.35, -0.28, 0.18, 0.57, 0.18],
    [249, 1.80, 1.00, -1.26, 0.06, 0.36, -0.30, 0.18, 0.57, 0.18],
    [258, 2.12, 1.30, -1.38, 0.02, 0.45, -0.58, 0.16, 0.51, 0.16],
    [266, 2.58, 1.62, -1.52, -0.04, 0.55, -0.88, 0.14, 0.44, 0.14],
    [274, 3.18, 1.90, -1.66, -0.08, 0.65, -1.15, 0.11, 0.36, 0.11],
    [280, 3.75, 2.04, -1.76, -0.10, 0.70, -1.30, 0.09, 0.30, 0.09],
  ];
  const f = Math.max(51, Math.min(280, frame));
  let i = 0;
  while (i < K.length - 2 && f > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1];
  const t = smooth(a[0], b[0], f);
  const L = (j: number) => a[j] + (b[j] - a[j]) * t;
  let x = L(1), rz = L(6);
  if (frame >= 192 && frame < 249) { const tug = Math.sin((frame / 30) * 2.3); x += 0.015 * tug; rz += 0.01 * tug; }
  else if (frame < 192) rz += 0.004 * Math.sin((frame / 30) * 1.7);
  return { visible: frame >= 51 && frame < 280,
    pos: [x, L(2), L(3)] as [number, number, number],
    rot: [L(4), L(5), rz] as [number, number, number],
    scale: [L(7), L(8), L(9)] as [number, number, number] };
}
// floor-light: west ball/toad mouth se nikalti roshni, floor par
// west-southwest dissolve (shot 19). v7 agent06: origin ball hai,
// tail khaali floor nahi — draw ball se shuru, gradient origin par
// tez, tail par ghulta hua. Soft palette v6.1 fix08 wali hi hai.
function buildFloorLight(A: Anim, parent: THREE.Object3D) {
  const pts: [number, number, number][] = [
    [-0.84, 0.54, -0.12], // origin: ball ke neeche-front, mouth lip ko chhoota
    [-0.88, 0.38, -0.08], // toad base front edge se neeche utarta
    [-0.95, 0.18, -0.05], [-1.18, 0.09, 0.08], [-1.45, 0.04, 0.24],
    [-1.85, 0.03, 0.47], [-2.25, 0.03, 0.70], // tail: floor par dissolve
  ];
  const segs = 24;
  const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
  A.floorCurve = curve;
  for (let i = 0; i < segs; i++) {
    const u = i / (segs - 1); // 0 origin (ball) -> 1 tail (floor)
    const a = curve.getPoint(i / segs), b = curve.getPoint((i + 1) / segs);
    const tailFade = 1 - 0.70 * smooth(0.75, 1, u); // aakhri chauthai ghulti hai
    const haloMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#e8a84e"), transparent: true,
      opacity: (0.20 - 0.15 * u) * tailFade, depthWrite: false });
    const halo = tube(parent, [a.x, a.y, a.z], [b.x, b.y, b.z],
      0.062 - 0.026 * u, haloMat);
    halo.castShadow = false; halo.receiveShadow = false;
    halo.renderOrder = 3; halo.visible = false;
    halo.userData.baseOpacity = haloMat.opacity;
    A.floorHalo.push(halo);
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#f2c063").multiplyScalar(1.12),
      transparent: true, opacity: (0.90 - 0.72 * u) * tailFade,
      depthWrite: false });
    const seg = tube(parent, [a.x, a.y, a.z], [b.x, b.y, b.z],
      0.016 - 0.008 * u, coreMat);
    seg.castShadow = false; seg.receiveShadow = false;
    seg.renderOrder = 4; seg.visible = false;
    seg.userData.baseOpacity = coreMat.opacity;
    A.floorLine.push(seg);
  }
  // origin glow: ball ke neeche halka garam nuqta — pehla read yahi hai
  const origin = ball(parent, 0.09,
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#f6cf7d").multiplyScalar(1.18),
      transparent: true, opacity: 0, depthWrite: false }),
    pts[0][0], pts[0][1], pts[0][2]);
  origin.scale.set(1, 0.7, 1);
  origin.castShadow = false; origin.receiveShadow = false;
  origin.renderOrder = 3; origin.visible = false;
  A.floorOrigin = origin;
  const head = ball(parent, 0.045,
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#f6cf7d").multiplyScalar(1.18),
      transparent: true, opacity: 0.95, depthWrite: false }),
    pts[0][0], pts[0][1], pts[0][2]);
  head.castShadow = false; head.receiveShadow = false;
  head.renderOrder = 5; head.visible = false;
  A.floorHead = head;
}
// messenger horse (gate lane, shots 16-17 gallop track, 18 waits)
function buildHorse(A: Anim, parent: THREE.Object3D) {
  const g = grp(parent, -2.6, 0, -1.0);
  g.name = "prop:messengerHorse";
  const coat = "#6e4a30", dark = "#3e2a1c";
  // v6 agent07 P1: spine subgroup pivots at barrel centre so the gallop
  // pitch/roll flexes the body without swinging the saddle off the rider
  // seat; legs stay on the root group. v6.1 fix06: body y1.21 (was 1.18),
  // barrel lamba/chapta, chest hump khatam + rump, saddle top phir bhi
  // 1.72 (1.21+0.39+0.12) — rider seat sync nahi tootta.
  const body = grp(g, 0, 1.21, 0);
  ball(body, 0.52, coat, 0, 0, 0, 0.70, 1.70, 0.70); // barrel L1.77 H0.73 W0.73
  ball(body, 0.30, coat, 0.68, 0.01, 0, 0.95, 1.05, 0.68); // chest, barrel se neeche
  ball(body, 0.32, coat, -0.68, 0.03, 0, 0.95, 1.05, 0.68); // rump
  // neck/head subgroup (pivot 0.78,1.35 world) for counter-pitch lag
  const neckG = grp(body, 0.78, 0.14, 0);
  tube(neckG, [-0.08, -0.10, 0], [0.40, 0.42, 0], 0.15, coat); // neck, base chest mein dhansa
  const head = ball(neckG, 0.20, coat, 0.52, 0.48, 0, 1.05, 1.25, 0.72); // diagonal head
  head.rotation.z = -0.38;
  const muzzle = ball(neckG, 0.11, "#8a6544", 0.74, 0.36, 0, 0.95, 1.15, 0.75);
  muzzle.rotation.z = -0.38; // nose tip x~1.65, neeche (camel snout khatam)
  for (const sz of [-0.08, 0.08]) cone(neckG, 0.045, 0.22, dark, 0.38, 0.62, sz, 7); // ears
  for (let i=0;i<6;i++){const t=i/5; ball(neckG,0.085,dark,-0.10+0.44*t,0.22+0.38*t,0,1.15,0.85,0.42);} // mane chapta
  ball(neckG, 0.032, "#14100c", 0.56, 0.54, 0.135); // eye
  ball(neckG, 0.03, "#2a1c12", 0.82, 0.32, 0.06); // nostril
  torus(neckG, 0.135, 0.018, dark, 0.66, 0.38, 0, 0, Math.PI/2, -0.38); // bridle head angle par
  tube(neckG, [0.68, 0.40, 0.1], [-0.53, 0.33, 0.22], 0.018, dark); // rein
  // tail subgroup (pivot -0.82,1.32 world) for lagged swing
  const tailG = grp(body, -0.82, 0.11, 0);
  tube(tailG, [0, 0, 0], [-0.18, -0.34, 0], 0.065, dark);
  tube(tailG, [-0.18, -0.34, 0], [-0.28, -0.72, 0], 0.05, dark); // latka hua tail, stick nahi
  box(body, 0.09, 0.72, 0.66, dark, -0.02, -0.37, 0, 0, true); // girth
  box(body, 0.62, 0.1, 0.62, "#9e2b25", -0.02, 0.31, 0, 0, true); // saddle cloth
  box(body, 0.44, 0.12, 0.4, "#4a3428", -0.02, 0.39, 0, 0, true); // saddle, top y1.72
  // v7 agent05 A: asal 3D rider tangen (body child, pitch/roll saddle ke
  // saath sync; body-local coords, world = local + 1.21 y). Thigh barrel
  // side par aage-neeche, shin stirrup tak. Card ki standing legs cast.ts
  // rideK cloak se chhupi hain (spec B, doosri files — yahan nahi).
  A.riderLegs = [];
  for (const sz of [1, -1]) {
    // v7 fix2 B (f1246 crop): thigh r0.105 moti neeli tube parh rahi thi.
    // Patli tang (thigh r0.058, shin r0.044), garam dusty-brown rang
    // (cloak/jacket palette, neela #3c4450 khatam), barrel ke qareeb
    // chipki hui (hip z±0.24, ankle z±0.35; pehle ankle ±0.43 bahar latka tha).
    const pants = sz > 0 ? "#6e5a46" : "#584636";
    const legG = grp(body, -0.04, 0.47, sz * 0.24);      // hip, saddle side (world y1.68)
    tube(legG, [0, 0, 0], [0.30, -0.47, sz * 0.09], 0.058, pants);   // thigh -> knee (0.26,1.21,±0.33)
    ball(legG, 0.056, pants, 0.30, -0.47, sz * 0.09);                // knee cap
    tube(legG, [0.30, -0.47, sz * 0.09], [0.07, -0.88, sz * 0.11], 0.044, pants); // shin -> ankle (0.03,0.80,±0.35)
    box(legG, 0.20, 0.07, 0.09, "#4a3220", 0.09, -0.92, sz * 0.11);  // boot, toe aage (base y0.76)
    tube(body, [0.02, 0.42, sz * 0.29], [0.05, -0.40, sz * 0.35], 0.015, "#3e2a1c"); // stirrup strap
    box(body, 0.15, 0.03, 0.11, "#2a1c12", 0.05, -0.44, sz * 0.35);  // stirrup tread boot ke neeche
    A.riderLegs.push(legG);
  }
  A.horseBody = body; A.horseNeck = neckG; A.horseTail = tailG;
  // order i: 0 front-near, 1 front-far, 2 hind-near, 3 hind-far (agent08)
  // v6.1 fix06: pivot bahar, thigh/shoulder mass, cannon coat (safed stick
  // khatam, sirf sock); leg length 1.02 / knee -0.54 unchanged (hoof plant).
  for (const [lx, lz] of [[0.66, 0.23], [0.66, -0.23], [-0.66, 0.23], [-0.66, -0.23]] as const) {
    const leg = grp(g, lx, 1.02, lz);
    cyl(leg, 0.13, 0.10, 0.58, lz < 0 ? "#543824" : coat, 0, -0.58, 0, 9); // upper mota (v7 agent05)
    if (lx > 0) ball(leg, 0.20, lz < 0 ? "#543824" : coat, 0, -0.18, 0, 1.45, 0.85, 0.62); // shoulder mass
    else ball(leg, 0.22, lz < 0 ? "#543824" : coat, -0.03, -0.16, 0, 1.50, 0.95, 0.65); // haunch mass
    const knee = grp(leg, 0, -0.54, 0); // carpus (front) / hock (hind) pivot
    cyl(knee, 0.075, 0.062, 0.48, lz > 0 ? coat : "#543824", 0.03, -0.48, 0, 8); // cannon mota (v7)
    ball(knee, 0.07, lz > 0 ? coat : "#543824", 0.03, -0.44, 0); // fetlock joint (v7)
    cyl(knee, 0.070, 0.066, 0.12, "#e8dfce", 0.03, -0.48, 0, 8); // sock chhota (v7, was h0.18)
    const hoof = box(knee, 0.19, 0.08, 0.13, dark, 0.06, -0.48, 0); // hoof, pitch anim mein
    A.horseHooves.push(hoof);
    A.horseLegs.push(leg);
    A.horseKnees.push(knee);
  }
  g.visible = false;
  A.horse = g;
  return g;
}
/** Gallop settle envelope (v7 agent05 E): shot17 arrival damps to 0.12
 *  by f1287 (gallop-in-place khatam). scene.tsx seat + rig.ts
 *  gallopSettleAt copies MUST use this same floor (sync list). */
export function messengerHorseSettleAt(frame: number) {
  return frame < 1206 ? 1 : 1 - 0.88 * smooth(1206, 1287, frame);
}
export function messengerHorseAt(frame: number) {
  if (frame < 1131 || frame >= 1287) return { visible: false, x: -1.9, z: -1.8, y: 0, ry: 0 };
  // v7 agent05 C: bob phase seedha — footfalls FN0.64 FF0.73 HN0.91
  // HF0.00, suspension frac 0.31-0.64, support 0.64-0.31. Peak suspension
  // frac 0.47, trough support frac 0.97; range -0.028..+0.034 taake hoof
  // stance mein plant ho, swing mein clearance mile. scene.tsx seat copy
  // sync hai: seat peak frac 0.47 + 2.5f lag, amp 0.042.
  const y = (-0.028 + 0.062 * Math.pow(0.5 - 0.5 * Math.cos(2 * Math.PI * (frame / 16 - 0.47)), 1.3))
    * (0.4 + 0.6 * messengerHorseSettleAt(frame));
  // ramped track shift: nose away from right edge, no pop at the 1206 cut.
  // scene.tsx inline track copy MUST add the identical shift (sync list).
  const shift = smooth(1176, 1236, frame);
  let x: number, z: number;
  if (frame < 1206) { const t = smooth(1131, 1206, frame);
    x = -1.90 + 1.85 * t; z = -1.80 + 0.25 * t;
  } else { const t = smooth(1206, 1287, frame);
    x = -0.05 + 0.05 * t; z = -1.60 - 0.05 * t; // forward drift, not backwards
  }
  return { visible: true, x: x - 0.50 * shift, z: z - 0.80 * shift, y, ry: 0 };
}

// ---------- HERO: the bronze jar (Houfeng Didong Yi reconstruction) ----------
// Built once per station with state changes only (ENVIRONMENT_A §6):
// octagonal plinth + direction plates, revolved wine-jar body with bands +
// 8 ribs, domed lid + finial + ring handles, EXACTLY 8 dragons (gol head,
// capped stub horns, drooping whiskers, ball held clear in the mouth) over
// EXACTLY 8 toads (bara kaala mouth oval, gol dome). Dragon/rib/toad/plate
// share one radial line at each compass point. Drop path vertical & clear.
// Jar group is rotated so the WEST dragon faces front-left toward camera.
export const JAR_ROTATION_Y = Math.PI / 6; // west dragon -> front-left, contract angle
/** CONTRACT anchor (shots.ts/camera.ts): every jar place centre local
 *  (0,0,-0.6) scale 1; west ball seated (-0.78,1.72,-0.15), landed
 *  (-0.78,0.62,-0.15). Jar geometry below is built to these numbers:
 *  ball radial 0.9007 at JAR_ROTATION_Y gives offset (-0.78,+0.45). */
export const JAR_ANCHOR_LOCAL = { x: 0, y: 0, z: -0.6, scale: 1 } as const;
export const JAR_BALL_RADIAL = 0.9007;
export const JAR_BALL_SEATED_Y = 1.72;
export const JAR_BALL_LANDED_Y = 0.62;
const BRONZE_BODY = () => texMat("bronze", TEX.bronze(), 3, 1.4);
type JarPalette = "legacy" | "background" | "hero";
// v7 agent02: ek curved tapered neck — pipe segments + collar khatam.
// Centreline jar shoulder ke ANDAR se shuru (P0/P1 body profile ke
// neeche: y1.40 r≈0.48, y1.50 r≈0.43) taake sweep lathe ko intersect
// kare = flush cast joint. Cross-section elliptical: rx tangential
// (base chaura relief), rn normal depth (base chapta, sar par gol).
const NECK_PTS: V3[] = [
  [0, 1.40, 0.16], [0, 1.50, 0.32], [0, 1.62, 0.45],
  [0, 1.76, 0.56], [0, 1.88, 0.67], [0, 1.925, 0.78], // end skull ke andar
];
const NECK_RX: [number, number][] = [ // [t, tangential half-width]
  [0, 0.118], [0.18, 0.112], [0.38, 0.098], [0.58, 0.084],
  [0.78, 0.072], [0.92, 0.064], [1, 0.068], // sar par halka throat swell
];
const NECK_RN: [number, number][] = [ // [t, normal half-depth]
  [0, 0.104], [0.18, 0.096], [0.38, 0.086], [0.58, 0.078],
  [0.78, 0.071], [0.92, 0.066], [1, 0.070],
];
const neckR = (tab: [number, number][], t: number) => {
  for (let i = 1; i < tab.length; i++)
    if (t <= tab[i][0]) {
      const [t0, r0] = tab[i - 1], [t1, r1] = tab[i];
      const k = (t - t0) / (t1 - t0);
      return r0 + (r1 - r0) * k * k * (3 - 2 * k); // smoothstep, koi ledge nahi
    }
  return tab[tab.length - 1][1];
};
function dragonNeckGeo(k: number) { // k=1 hero/legacy, 0.76 background
  return geo(`dragonNeck:${k}`, () => {
    const curve = new THREE.CatmullRomCurve3(
      NECK_PTS.map((p) => new THREE.Vector3(...p)), false, "catmullrom", 0.5);
    const SEG = 24, RAD = 14, pos: number[] = [], idx: number[] = [];
    const B = new THREE.Vector3(1, 0, 0); // curve planar hai (x=0)
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG, P = curve.getPointAt(t), T = curve.getTangentAt(t);
      const N = new THREE.Vector3().crossVectors(B, T).normalize();
      const rx = neckR(NECK_RX, t) * k, rn = neckR(NECK_RN, t) * k;
      for (let j = 0; j < RAD; j++) {
        const a = (j / RAD) * Math.PI * 2;
        pos.push(
          P.x + Math.cos(a) * rx,
          P.y + N.y * Math.sin(a) * rn,
          P.z + N.z * Math.sin(a) * rn);
      }
    }
    for (let i = 0; i < SEG; i++)
      for (let j = 0; j < RAD; j++) {
        const a = i * RAD + j, b = i * RAD + (j + 1) % RAD;
        idx.push(a, b, a + RAD, b, b + RAD, a + RAD);
      }
    // end caps (mini dragon rows mein base jar ke andar buried nahi hai)
    const c0 = pos.length / 3; pos.push(...NECK_PTS[0]);
    const c1 = pos.length / 3; pos.push(...NECK_PTS[NECK_PTS.length - 1]);
    for (let j = 0; j < RAD; j++) {
      idx.push(c0, (j + 1) % RAD, j);
      const a = SEG * RAD + j, b = SEG * RAD + (j + 1) % RAD;
      idx.push(c1, a, b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  });
}
function buildDragon(parent: THREE.Object3D, angle: number, seed: number, low = false,
  palette: JarPalette = "legacy") {
  // local frame: +z = outward radial, origin at jar centre axis, y absolute
  // palette: finished jar only — WEST (i=6) hero pops, other 7 dark patina;
  // legacy = clay/assembly/mini rows keep the old palette.
  // v7 agent01+02 reconcile: gol toad-language sar — ZERO cone (horn =
  // capped tube, fang = gol knob), chhoti snout, ball munh ke beech saaf
  // (snout bottom y-0.074 / chin top y-0.185, ball centre y-0.16 z+0.121
  // r0.125), gardan agent02 ki ek curved tapered sweep + shoulder mound
  // (pipe/kink/collar-flange khatam; agent01 ke overlapping neck ellipsoids
  // sweep se badle, dorsal knobs sweep ki back surface par repositioned,
  // throat pouch sweep ke hisaab se chhota + sirf hero/legacy), nostrils
  // delete, v8 agent09 bg declutter: palette aur gehri, bg head scale
  // 0.72, neck k0.76 (hero column bilkul untouched).
  // Contract unchanged: 8 dragons, ball radial 0.9007, seated y1.72,
  // head grp(0,1.88,0.78), jaw pivot grp(head,0,-0.07,0.02), drop i=6.
  void seed;
  const g = grp(parent, 0, 0, 0, angle);
  const fresh = palette === "hero" ? "#c98f3e" : palette === "background" ? "#4a331e" : "#b07d3c";
  const bright = palette === "hero" ? "#e8bc66" : palette === "background" ? "#7d5c2e" : "#d9a854";
  const snout = palette === "hero" ? "#d9a854" : palette === "background" ? "#63482a" : "#c99a4e";
  const dark = palette === "hero" ? "#241708" : palette === "background" ? "#2a1c0e" : "#4a3a22";
  // shoulder mound: vertical teardrop relief, arch-shoulder gap bharta hai.
  // ball() args (p,r,m,x,y,z,sy,sx,sz): extents x±0.10, y1.34..1.74, z0.23..0.43
  const nk = palette === "background" ? 0.76 : 1;
  ball(g, 0.20, fresh, 0, 1.54, 0.33, 1.0, 0.50 * nk, 0.50);
  mesh(g, dragonNeckGeo(nk), mat(fresh));
  // throat pouch: chin tak bright continuity, sweep se halka aage
  // (front z0.70 < drop path back edge 0.776); bg par nahi (declutter)
  if (palette !== "background")
    ball(g, 0.075, bright, 0, 1.78, 0.62, 1.10, 0.65, 1.05);
  // dorsal knobs: gol, sweep ki back surface mein aadhe embedded
  // (spike nahi); low/bg par skip
  if (!low) {
    ball(g, 0.042, fresh, 0, 1.70, 0.42);
    ball(g, 0.040, fresh, 0, 1.80, 0.515);
    ball(g, 0.034, fresh, 0, 1.93, 0.635);
  }
  // head group: origin contract wohi, halka jhukao ball/toad ki taraf
  const head = grp(g, 0, 1.88, 0.78);
  head.rotation.x = 0.06;
  if (palette === "background") head.scale.setScalar(0.72); // bg heads smaller (v8 agent09)
  ball(head, 0.164, fresh, 0, 0.058, -0.018, 0.97, 1.03, 1.09); // gol skull
  ball(head, 0.108, bright, 0, 0.128, 0.078, 0.46, 1.30, 0.80); // brow ridge
  ball(head, 0.104, snout, 0, 0.002, 0.142, 0.73, 0.94, 0.94); // chhoti snout
  ball(head, 0.052, snout, 0, 0.072, 0.162, 0.78, 0.92, 1.05); // nose bridge bump
  ball(head, 0.105, dark, 0, -0.105, 0.070, 0.80, 1.12, 0.95); // dark mouth, ball ke peeche rim
  for (const sx of [-1, 1]) {
    ball(head, 0.095, fresh, sx * 0.102, -0.018, 0.040, 0.94, 0.80, 1.06); // cheek/jowl
    ball(head, 0.056, fresh, sx * 0.104, 0.148, 0.052, 0.92); // eye bump (toad language)
    ball(head, 0.047, bright, sx * 0.112, 0.158, 0.082); // eyeball
    ball(head, 0.026, "#120c06", sx * 0.124, 0.166, 0.112); // pupil, aage-bahar
    // horn: mota chhota capped tube peeche leta hua — cone bilkul nahi
    if (!low) ball(head, 0.05, bright, sx * 0.088, 0.172, -0.032, 0.85, 0.80, 1.10);
    tube(head, [sx * 0.088, 0.175, -0.035], [sx * 0.108, 0.212, -0.128], 0.035, bright);
    ball(head, 0.036, bright, sx * 0.108, 0.212, -0.128); // gol horn cap
    if (palette !== "background") {
      // whisker: 2-segment drooping curve, capped (seedhi stick nahi)
      tube(head, [sx * 0.072, -0.012, 0.195], [sx * 0.152, -0.018, 0.222], 0.016, bright);
      tube(head, [sx * 0.152, -0.018, 0.222], [sx * 0.202, -0.068, 0.188], 0.013, bright);
      ball(head, 0.015, bright, sx * 0.202, -0.068, 0.188);
    }
    // gol tooth knob snout ke neeche ball ke kinare par (fang cone delete)
    if (!low) ball(head, 0.025, "#e8dcc0", sx * 0.054, -0.070, 0.200, 1.30, 0.80, 0.80);
  }
  // lower jaw (pivots open at drop); chin cup ball ke NEECHE, ball aage nikla
  const jaw = grp(head, 0, -0.07, 0.02);
  for (const sx of [-1, 1]) {
    if (!low) ball(jaw, 0.04, fresh, sx * 0.085, -0.02, 0.015); // jaw joint
    tube(jaw, [sx * 0.085, -0.01, 0.01], [sx * 0.082, -0.145, 0.085], 0.034, fresh);
  }
  ball(jaw, 0.10, fresh, 0, -0.165, 0.105, 0.50, 0.98, 1.02); // gol chin cup
  return { group: g, head, jaw, mouth: new THREE.Vector3(0, JAR_BALL_SEATED_Y, JAR_BALL_RADIAL) };
}
function buildToad(parent: THREE.Object3D, angle: number, seed: number, low = false,
  palette: JarPalette = "legacy") {
  // v7 agent08: gol saaf toad — ek smooth dome, bara kaala mouth oval,
  // gehri lip rim (ball-yellow NAHI, warna ring ball mein ghul jati
  // thi), 2 eye dome, 2 gol foot. Head sphere/thigh/leg/toe/wart/
  // spine sab delete (hero 29 -> 10 mesh, bg 17 -> 8). Mouth centre
  // world y0.62 / radial ~0.905 = landed ball centre (f762 contract
  // untouched); mouth width 0.313 > ball 0.250, dono taraf kaala
  // crescent dikhega. seed unused (wart randomness khatam).
  void seed;
  const g = grp(parent, 0, 0, 0, angle);
  const fresh = palette === "hero" ? "#b98a44" : palette === "background" ? "#644824" : "#a87a3a";
  const bright = palette === "background" ? "#7d5c2e" : "#c99a4e";
  const dark = palette === "hero" ? "#1a1208" : "#2e2416";
  const base = cyl(g, 0.20, 0.21, 0.06, "#8a8578", 0, 0.32, 0.80, 20, false); // chhota gol base, tray nahi
  base.name = "toadBase";
  const body = grp(g, 0, 0.39, 0.76); // mouth z+0.145 -> radial 0.905
  if (palette === "background") body.scale.setScalar(0.80); // bg toads smaller (v8 agent09)
  // smooth sphere (helper ball() 11x8 facet ECU mein kone dikhata hai)
  const sb = (r: number, m: string, x: number, y: number, z: number,
    sy = 1, sx = 1, sz = 1) => {
    const o = mesh(body, geo(`toadS${r}`, () => new THREE.SphereGeometry(r, 24, 18)),
      mat(m), x, y, z);
    o.scale.set(sx, sy, sz);
    return o;
  };
  sb(0.22, fresh, 0, 0.11, -0.02, 0.82, 1.0, 1.08); // ek gol dome: w0.44 h0.36, top y0.68
  // bara mouth: dark oval ball se chaura (hero w0.313 vs ball 0.250)
  const mouthR = palette === "hero" ? 0.145 : palette === "background" ? 0.130 : 0.135;
  const mouth = sb(mouthR, dark, 0, 0.23, 0.145, palette === "hero" ? 0.78 : 0.74, 1.08, 0.55);
  mouth.rotation.x = -0.5;
  const lipTube = palette === "hero" ? 0.026 : palette === "background" ? 0.022 : 0.024;
  const lipC = palette === "hero" ? "#7a5226" : palette === "background" ? "#4a3418" : "#8a6530";
  const lip = mesh(body,
    geo(`toadLip${mouthR}`, () => new THREE.TorusGeometry(mouthR + 0.003, lipTube, 12, 36)),
    mat(lipC), 0, 0.23, 0.14, Math.PI / 2 - 0.5);
  lip.scale.set(1.06, 0.80, 1);
  for (const sx of [-1, 1]) {
    sb(0.048, bright, sx * 0.14, 0.295, 0.0); // eye dome, mouth ke side-upar
    if (!low) sb(0.019, "#1c1410", sx * 0.14, 0.325, 0.03); // pupil sirf hero/full
    sb(0.07, fresh, sx * 0.14, 0.02, 0.16, 0.45, 1, 1.3); // gol foot bump, toe/leg nahi
  }
  return g;
}
export type JarState = "finished" | "assembly" | "clayModel";
export function buildBronzeJar(opts: {
  state?: JarState; scale?: number; fittedDragons?: number; detail?: "hero" | "low";
} = {}): JarHandle {
  const low = opts.detail === "low" || opts.state === "clayModel";
  const state = opts.state ?? "finished";
  const s = opts.scale ?? 1;
  const fitted = opts.fittedDragons ?? 8;
  const root = new THREE.Group();
  root.name = "bronzeJar";
  const inner = grp(root, 0, 0, 0, JAR_ROTATION_Y);
  inner.scale.setScalar(s);
  const clay = state === "clayModel";
  const bodyMat = clay ? mat("#c4a582") : BRONZE_BODY();
  const trimMat = clay ? mat("#b08d64") : mat("#8a5f2c");
  // octagonal plinth, two tiers (stone below, lacquered timber above)
  cyl(inner, 0.86, 0.92, 0.18, texMat("paving", TEX.paving(), 3, 1), 0, 0, 0, 8, true);
  cyl(inner, 0.76, 0.8, 0.15, clay ? mat("#a98a68") : mat("#4a3428"), 0, 0.18, 0, 8, true);
  torus(inner, 0.78, 0.028, clay ? trimMat : mat("#c9a44c"), 0, 0.335, 0, Math.PI / 2);
  // direction plates on plinth faces (dragon/toad/plate radial alignment)
  DIRECTIONS.forEach((d, i) => {
    const a = (i / 8) * Math.PI * 2;
    const plate = grp(inner, Math.sin(a) * 0.7, 0.255, Math.cos(a) * 0.7, a);
    box(plate, 0.24, 0.11, 0.035, clay ? trimMat : mat("#3a2c22"), 0, -0.055, 0, 0, true);
    const tex = paintTex(`dirplate:${d.en}`, 256, 128, (c) => {
      c.fillStyle = "#3a2c22"; c.fillRect(0, 0, 256, 128);
      c.strokeStyle = "#c9a44c"; c.lineWidth = 6;
      c.beginPath(); c.moveTo(6, 6); c.lineTo(250, 6); c.lineTo(250, 122); c.lineTo(6, 122); c.closePath(); c.stroke();
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillStyle = "#f2e3bc";
      c.font = `bold 52px "Noto Serif CJK SC", serif`;
      c.fillText(d.zh, 128, 42);
      c.font = "bold 30px Georgia, serif";
      c.fillText(d.en, 128, 94);
    });
    const face = mesh(plate, geo("dirplateFace", () => new THREE.PlaneGeometry(0.22, 0.10)),
      new THREE.MeshBasicMaterial({ map: tex }), 0, 0, 0.025);
    face.castShadow = false;
    plate.name = `direction:${d.en}`;
  });
  // revolved jar body profile (wine-jar: flat base, swelling belly, shoulder,
  // short neck, rolled lip) — LatheGeometry, glass-smooth silhouette
  const profile: [number, number][] = [
    [0.001, 0.33], [0.3, 0.33], [0.35, 0.38], [0.45, 0.55], [0.53, 0.82],
    [0.56, 1.05], [0.53, 1.28], [0.46, 1.46], [0.36, 1.58], [0.32, 1.66],
    [0.31, 1.74], [0.34, 1.78], [0.34, 1.82], [0.3, 1.84],
  ];
  const lathe = new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)), 28);
  const body = mesh(inner, lathe, bodyMat, 0, 0, 0, 0, 0, 0, false);
  body.name = "jarBody";
  // surface bands: base wave band, belly relief band, shoulder polished ring
  torus(inner, 0.4, 0.032, trimMat, 0, 0.48, 0, Math.PI / 2);
  torus(inner, 0.57, 0.028, trimMat, 0, 1.05, 0, Math.PI / 2);
  torus(inner, 0.48, 0.022, clay ? trimMat : mat("#c99a4e"), 0, 1.42, 0, Math.PI / 2);
  // belly band relief: cloud-scroll bumps around
  const relief: Inst[] = [];
  for (let i = 0; i < 8; i++) { // v7 agent02: 12 -> 8, half-step offset (columns ke peeche nahi)
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    relief.push({ x: Math.sin(a) * 0.565, y: 1.05, z: Math.cos(a) * 0.565, s: 0.7 });
  }
  instanced(inner, geo("reliefBump", () => new THREE.SphereGeometry(0.032, 9, 7)),
    clay ? trimMat : mat("#7d5527"), relief);
  // 8 vertical ribs aligned with dragons/toads
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rib = grp(inner, 0, 0, 0, a);
    tube(rib, [0, 0.52, 0.43], [0, 0.92, 0.56], 0.010, trimMat);
    tube(rib, [0, 0.92, 0.56], [0, 1.24, 0.525], 0.010, trimMat); // v7: mound se takraye nahi
  }
  // domed lid + seam + finial + ring handles
  const lid = grp(inner, 0, 1.84, 0);
  const domeProfile: [number, number][] = [
    [0.33, 0], [0.33, 0.03], [0.29, 0.1], [0.22, 0.15], [0.12, 0.19], [0.04, 0.21], [0.001, 0.22],
  ];
  mesh(lid, new THREE.LatheGeometry(domeProfile.map(([x, y]) => new THREE.Vector2(x, y)), 24), bodyMat);
  torus(lid, 0.33, 0.028, trimMat, 0, 0.02, 0, Math.PI / 2); // rolled rim / seam
  torus(lid, 0.27, 0.02, trimMat, 0, 0.09, 0, Math.PI / 2); // cloud-scroll ring
  cyl(lid, 0.045, 0.06, 0.06, trimMat, 0, 0.2, 0, 10);
  ball(lid, 0.055, clay ? trimMat : mat("#e3b96a"), 0, 0.29, 0); // finial chhota (fix01, jar top ~2.19)
  const coil = torus(lid, 0.07, 0.018, clay ? trimMat : mat("#b07d3c"), 0, 0.24, 0, Math.PI / 2, 0, 0, Math.PI * 1.6);
  coil.rotation.z = 0.6;
  // v7 agent02: ring handles columns (east/west) se hata kar azimuth
  // 112.5/292.5 deg (columns ke beech) — west hero neck arch saaf.
  // Lid grp rotate NA karo (update rotation overwrite karta hai).
  for (const a of [Math.PI * 5 / 8, Math.PI * 13 / 8]) {
    ball(lid, 0.045, trimMat, Math.sin(a) * 0.32, 0.08, Math.cos(a) * 0.32);
    torus(lid, 0.08, 0.02, trimMat, Math.sin(a) * 0.35, -0.02, Math.cos(a) * 0.35, 0, a);
  }
  // 8 dragons + 8 balls + 8 toads
  const balls: THREE.Mesh[] = [];
  const jaws: THREE.Group[] = [];
  const toads: THREE.Group[] = [];
  const dragons: THREE.Group[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    // hero pop ONLY on the finished jar's WEST column (i=6); clay/assembly
    // keep the legacy palette so a half-built WEST dragon is not pre-hero.
    const palette: JarPalette = state !== "finished" ? "legacy" : i === 6 ? "hero" : "background";
    // v6 agent01 B: finished jar's 7 background columns get the low detail
    // tier (no whisker-2/teeth/nostrils/studs/scale-arcs/warts/toe-splay);
    // WEST hero keeps full detail. Clay/assembly legacy unaffected.
    toads.push(buildToad(inner, a, 500 + i * 17, low || palette === "background", palette));
    if (i < fitted) {
      const d = buildDragon(inner, a, 900 + i * 31, low || palette === "background", palette);
      dragons.push(d.group);
      jaws.push(d.jaw);
      // WEST ball r0.125 — camera.ts JAR.ballR must sync to 0.125 (gate size).
      // WEST ball unlit #ffd166 so it glows through lantern night; the
      // other 7 shrink to r0.078 #77572c (v8 agent09); clay/assembly unchanged.
      const b = ball(inner, palette === "background" ? 0.078 : 0.125,
        clay ? mat("#d8c096") : palette === "hero" ? basic("#ffd166")
          : palette === "background" ? mat("#77572c") : mat("#eec27a"),
        Math.sin(a) * JAR_BALL_RADIAL, JAR_BALL_SEATED_Y, Math.cos(a) * JAR_BALL_RADIAL);
      b.name = `ball:${DIRECTIONS[i].en}`;
      balls.push(b);
    } else {
      // assembly state: empty socket waiting for its dragon head
      // (v7 agent02: fitted base jaisi mound silhouette, pipe-socket nahi)
      const socket = grp(inner, 0, 0, 0, a);
      ball(socket, 0.20, trimMat, 0, 1.54, 0.33, 1.0, 0.50, 0.50);
      ball(socket, 0.07, mat("#3a2c1c"), 0, 1.60, 0.40, 1, 0.85, 0.55); // dimple
      dragons.push(socket);
      jaws.push(grp(socket, 0, 0, 0));
      const b = ball(inner, 0.125, mat("#eec27a"),
        Math.sin(a) * JAR_BALL_RADIAL, JAR_BALL_SEATED_Y, Math.cos(a) * JAR_BALL_RADIAL);
      b.visible = false; b.name = `ball:${DIRECTIONS[i].en}:unfitted`;
      balls.push(b);
    }
  }
  // instrument name plate on plinth front (south face, rotated with jar)
  const namePlate = sign(inner, "候風地動儀", "EARTHQUAKE DETECTOR", 0, 0.15, 0.86, 0.72, 0.26,
    { bg: "#3a2c22", trim: "#c9a44c" });
  namePlate.name = "sign:EARTHQUAKE DETECTOR (jar plate)";
  const handle: JarHandle = {
    group: root, station: "prop", balls, jaws, toads, dragons, lid,
    turntable: null,
    dropAt: () => 0,
  };
  root.userData.jar = handle;
  return handle;
}
/** Position a jar's west ball + jaw. p: 0 seated .. 1 landed in toad.
 *  Tremble jitters the seated ball in the jaw (shot 1 / pre-release);
 *  fall is gravity-eased, lands EXACTLY at p=1 (f762), then a small
 *  settle bounce decays over ~14f. Ball ends VISIBLE in the toad mouth. */
function setJarDrop(jar: JarHandle, p: number, tremble = 0, frame = 0) {
  const i = DROP_DIRECTION_INDEX;
  const a = (i / 8) * Math.PI * 2;
  const seatedY = JAR_BALL_SEATED_Y, landedY = JAR_BALL_LANDED_Y; // contract 1.72 -> 0.62
  const fall = p <= 0 ? 0 : p >= 1 ? 1 : p * p; // gravity ease-in
  let y = seatedY + (landedY - seatedY) * fall;
  if (p >= 1 && frame > BALL_LAND_FRAME && frame < BALL_LAND_FRAME + 14) {
    const k = (frame - BALL_LAND_FRAME) / 14;
    y += Math.sin(k * Math.PI) * 0.03 * (1 - k); // settle bounce after CLANG
  }
  const b = jar.balls[i];
  const radial = JAR_BALL_RADIAL; // vertical drop: x/z identical seated and landed
  // tremble: deterministic micro-jitter, tangential + vertical, jaw strains
  const tang = Math.sin(frame * 2.7) * 0.014 * tremble;
  y += Math.abs(Math.sin(frame * 3.9)) * 0.009 * tremble;
  b.position.set(
    Math.sin(a) * radial + Math.cos(a) * tang, y,
    Math.cos(a) * radial - Math.sin(a) * tang);
  b.visible = true;
  jar.jaws[i].rotation.x =
    0.34 * smooth(0, 0.18, p) * (p >= 1 ? 0.55 : 1) +
    Math.sin(frame * 3.1) * 0.02 * tremble;
}

// ---------- prop dictionary (guarded lookup — unknown name throws) ----------
type Opts = { ry?: number; s?: number; c?: string; seed?: number; y?: number };
type Builder = (A: Anim, p: THREE.Object3D, x: number, z: number, o: Opts) => THREE.Group;
const usage = new Map<string, number>();

const PROPS: Record<string, Builder> = {
  vermilionPillar: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1;
    cyl(g, 0.42 * s, 0.46 * s, 0.3 * s, texMat("paving", TEX.paving()), 0, 0, 0, 14, true); // drum plinth
    torus(g, 0.4 * s, 0.06 * s, "#8a8578", 0, 0.3 * s, 0, Math.PI / 2); // lotus ring
    cyl(g, 0.27 * s, 0.24 * s, 4.3 * s, o.c ?? "#a63a2a", 0, 0.3 * s, 0, 16);
    cyl(g, 0.275 * s, 0.27 * s, 0.7 * s, "#c14a32", 0, 1.15 * s, 0, 16); // hand-height polish band
    bracket(g, 0, 4.6 * s, 0, s);
    return g;
  },
  courtBanner: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1;
    cyl(g, 0.09 * s, 0.12 * s, 5.5 * s, "#4a3828", 0, 0, 0, 10);
    cyl(g, 0.34 * s, 0.42 * s, 0.4 * s, "#8a8578", 0, 0, 0, 10, true);
    ball(g, 0.14 * s, "#c9a44c", 0, 5.62 * s, 0);
    const bar = cyl(g, 0.045 * s, 0.045 * s, 1.32 * s, "#4a3828", 0, 5.32 * s, 0, 8); // v7 agent04: crop margin
    bar.rotation.z = Math.PI / 2;
    const flag = grp(g, 0, 5.3 * s, 0);
    const cloth = mesh(flag, geo("courtBannerCloth", () => new THREE.PlaneGeometry(1.15, 2.6, 1, 6)),
      twoTone(new THREE.MeshLambertMaterial({ map: TEX.bannerHan(), side: THREE.DoubleSide })),
      0, -1.34 * s, 0);
    cloth.scale.set(s, s, s);
    for (let i = 0; i < 7; i++) // tassel fringe
      cone(flag, 0.035 * s, 0.24 * s, "#c9a44c", (-0.48 + i * 0.16) * s, -2.82 * s, 0, 6).rotation.x = Math.PI;
    A.flags.push({ g: flag, phase: (o.seed ?? 1) * 2.1, amp: 0.1 });
    return g;
  },
  hangingLantern: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 3.4, z, o.ry ?? 0), s = o.s ?? 1;
    const sway = grp(g, 0, 0, 0);
    cyl(sway, 0.016 * s, 0.016 * s, 0.55 * s, "#3a2c22", 0, -0.55 * s, 0, 6); // cord
    cyl(sway, 0.3 * s, 0.34 * s, 0.09 * s, "#8c2f24", 0, -0.64 * s, 0, 6, true);
    const body = cyl(sway, 0.34 * s, 0.3 * s, 0.62 * s,
      texMat("silk", TEX.silk()), 0, -1.26 * s, 0, 6);
    body.material = twoTone(new THREE.MeshLambertMaterial({
      map: TEX.silk(), emissive: new THREE.Color("#8a5a28"), emissiveIntensity: 0.35 }));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      box(sway, 0.045 * s, 0.62 * s, 0.045 * s, "#8c2f24",
        Math.sin(a) * 0.33 * s, -1.26 * s, Math.cos(a) * 0.33 * s, a);
    }
    cyl(sway, 0.32 * s, 0.27 * s, 0.09 * s, "#8c2f24", 0, -1.35 * s, 0, 6, true);
    cone(sway, 0.07 * s, 0.34 * s, "#b03a2e", 0, -1.72 * s, 0, 8).rotation.x = Math.PI; // tassel
    A.lanterns.push({ g: sway, phase: (o.seed ?? 1) * 1.7 });
    return g;
  },
  presentationTable: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const wood = texMat("timber", TEX.timber());
    box(g, 2.1, 0.13, 1.05, "#3a2a20", 0, 0.62, 0, 0, true);
    for (const [lx, lz] of [[-0.92, -0.4], [0.92, -0.4], [-0.92, 0.4], [0.92, 0.4]] as const)
      box(g, 0.13, 0.62, 0.13, wood, lx, 0, lz);
    box(g, 1.85, 0.09, 0.09, wood, 0, 0.16, 0.4);
    // unrolled silk design drawing (matches hero jar layout)
    const sheet = mesh(g, geo("designSheet", () => new THREE.PlaneGeometry(1.05, 1.05)),
      new THREE.MeshBasicMaterial({ map: TEX.design() }), -0.42, 0.765, 0, -Math.PI / 2, 0, 0.1);
    sheet.castShadow = false;
    cyl(g, 0.045, 0.045, 1.1, "#6e4a2f", -0.98, 0.72, 0, 8).rotation.x = Math.PI / 2; // scroll rod
    // bamboo-slip bundle + brush + ink stone + spare ball in dish (foreshadow)
    const slips = box(g, 0.52, 0.09, 0.36, texMat("bamboo", TEX.bamboo()), 0.62, 0.75, -0.22, 0.25, true);
    slips.rotation.z = 0.04;
    tube(g, [0.45, 0.82, 0.28], [0.85, 0.84, 0.18], 0.025, "#8a6238");
    cone(g, 0.035, 0.14, "#2e2a28", 0.88, 0.8, 0.17, 7).rotation.z = 1.25;
    cyl(g, 0.13, 0.15, 0.07, "#3a3a40", 0.28, 0.75, 0.32, 12, true);
    ball(g, 0.09, "#14161c", 0.28, 0.83, 0.32, 0.35); // glossy ink pool
    cyl(g, 0.16, 0.11, 0.07, "#8a5f2c", 0.82, 0.75, -0.34, 14, true);
    ball(g, 0.068, "#eec27a", 0.82, 0.85, -0.34); // spare polished ball
    return g;
  },
  floorMats: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0.02, z, o.ry ?? 0), r = rngOf(o.seed ?? 5);
    for (let row = 0; row < 2; row++) for (let i = 0; i < 3; i++) {
      const mx = (row ? 1 : -1) * (1.6 + i * 0.15), mz = -i * 1.55;
      const m = grp(g, mx, 0, mz, (r() - 0.5) * 0.14 + (i === 1 && row === 0 ? 0.22 : 0));
      box(m, 1.05, 0.05, 1.3, texMat("silk", TEX.silk(), 2, 2), 0, 0, 0, 0, true);
      box(m, 1.13, 0.035, 1.38, "#2e4057", 0, -0.012, 0);
      const cushion = ball(m, 0.3, i % 2 ? "#7a3a34" : "#44586e", 0, 0.1, -0.32, 0.42, 1.25, 0.85);
      cushion.rotation.y = (r() - 0.5) * 0.4;
      box(m, 0.62, 0.16, 0.18, "#5a4632", 0.1, 0.05, 0.42, 0.1, true); // armrest
    }
    return g;
  },
  incenseBurner: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1;
    cyl(g, 0.55 * s, 0.62 * s, 0.1 * s, "#8a8578", 0, 0, 0, 16, true);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      tube(g, [Math.sin(a) * 0.34 * s, 0.08 * s, Math.cos(a) * 0.34 * s],
        [Math.sin(a) * 0.42 * s, 0.52 * s, Math.cos(a) * 0.42 * s], 0.055 * s, "#7a6a3f");
    }
    ball(g, 0.46 * s, texMat("bronze", TEX.bronze()), 0, 0.72 * s, 0, 0.78);
    torus(g, 0.4 * s, 0.045 * s, "#8a5f2c", 0, 0.98 * s, 0, Math.PI / 2);
    cone(g, 0.34 * s, 0.34 * s, "#6f5c34", 0, 1.0 * s, 0, 14, true); // pierced lid
    ball(g, 0.07 * s, "#c99a4e", 0, 1.4 * s, 0);
    const smoke = grp(g, 0, 1.42 * s, 0);
    for (let i = 0; i < 5; i++) {
      const puff = ball(smoke, (0.07 + i * 0.035) * s, basic("#e8e4da", 0.34 - i * 0.045),
        Math.sin(i * 1.4) * 0.06 * s, i * 0.3 * s, 0, 1.25);
      puff.castShadow = false;
    }
    A.smoke.push({ g: smoke, phase: (o.seed ?? 1) * 1.3, h: 1.5 * s });
    return g;
  },
  dingVessel: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1;
    box(g, 1.15 * s, 0.22 * s, 1.15 * s, texMat("paving", TEX.paving()), 0, 0, 0, 0, true);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      cyl(g, 0.07 * s, 0.09 * s, 0.5 * s, "#6f5c34", Math.sin(a) * 0.38 * s, 0.22 * s, Math.cos(a) * 0.38 * s, 9);
    }
    ball(g, 0.58 * s, texMat("bronze", TEX.bronze(), 2, 1), 0, 0.95 * s, 0, 0.82);
    torus(g, 0.52 * s, 0.05 * s, "#8a5f2c", 0, 1.32 * s, 0, Math.PI / 2);
    const relief: Inst[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      relief.push({ x: Math.sin(a) * 0.59 * s, y: 0.98 * s, z: Math.cos(a) * 0.59 * s, s: s });
    }
    instanced(g, geo("dingRelief", () => new THREE.SphereGeometry(0.06, 8, 6)), mat("#9a6c34"), relief);
    for (const sx of [-1, 1]) {
      tube(g, [sx * 0.42 * s, 1.3 * s, 0], [sx * 0.42 * s, 1.72 * s, 0], 0.045 * s, "#8a5f2c");
      tube(g, [sx * 0.42 * s, 1.72 * s, 0], [sx * 0.18 * s, 1.72 * s, 0], 0.045 * s, "#8a5f2c");
    }
    return g;
  },
  halberdRack: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const wood = texMat("timber", TEX.timber());
    box(g, 1.7, 0.14, 0.4, wood, 0, 0, 0, 0, true);
    box(g, 1.7, 0.12, 0.14, wood, 0, 1.15, -0.1);
    for (const sx of [-0.78, 0.78]) box(g, 0.12, 1.3, 0.34, wood, sx, 0, 0);
    for (let i = 0; i < 5; i++) {
      const hx = -0.62 + i * 0.31;
      const h = grp(g, hx, 0.12, 0.02, 0);
      h.rotation.z = i === 3 ? 0.035 : (i - 2) * 0.006; // one leaning off true
      cyl(h, 0.032, 0.038, 2.5, "#6e4a2f", 0, 0, 0, 8);
      const blade = cone(h, 0.09, 0.52, "#c8ccd2", 0, 2.5, 0, 4, true);
      blade.scale.z = 0.28;
      const hook = cone(h, 0.07, 0.34, "#a8adb4", 0.14, 2.28, 0, 4);
      hook.rotation.z = -1.15; hook.scale.z = 0.3;
      cone(h, 0.055, 0.3, "#b03a2e", 0, 2.05, 0, 7).rotation.x = Math.PI; // tassel
    }
    return g;
  },
  stoneLantern: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1;
    const stone = texMat("paving", TEX.paving());
    box(g, 0.62 * s, 0.18 * s, 0.62 * s, stone, 0, 0, 0, 0, true);
    cyl(g, 0.14 * s, 0.17 * s, 0.85 * s, stone, 0, 0.18 * s, 0, 10);
    box(g, 0.55 * s, 0.14 * s, 0.55 * s, stone, 0, 1.03 * s, 0, 0, true);
    box(g, 0.46 * s, 0.44 * s, 0.46 * s, stone, 0, 1.17 * s, 0, 0, true);
    ball(g, 0.13 * s, "#3a3630", 0, 1.39 * s, 0.2 * s, 1, 1, 0.45); // round opening
    cone(g, 0.52 * s, 0.34 * s, "#6e7276", 0, 1.61 * s, 0, 4, true).rotation.y = Math.PI / 4;
    ball(g, 0.09 * s, stone, 0, 2.02 * s, 0);
    ball(g, 0.16 * s, "#5e7a52", 0.2 * s, 0.2 * s, 0.22 * s, 0.5); // moss
    return g;
  },
  pineTree: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1, r = rngOf(o.seed ?? 9);
    if (o.c !== "ground") {
      cyl(g, 0.85 * s, 0.95 * s, 0.55 * s, texMat("paving", TEX.paving(), 2, 1), 0, 0, 0, 10, true);
      torus(g, 0.88 * s, 0.05 * s, "#8a8578", 0, 0.55 * s, 0, Math.PI / 2);
    }
    const baseY = o.c === "ground" ? 0 : 0.5 * s;
    // gnarled leaning trunk in segments
    let px = 0, py = baseY;
    for (let i = 0; i < 4; i++) {
      const nx = px + (0.16 - i * 0.05) * s, ny = py + 0.62 * s;
      tube(g, [px, py, 0], [nx, ny, (r() - 0.5) * 0.14 * s], (0.17 - i * 0.03) * s, "#5a4632");
      px = nx; py = ny;
    }
    const crown = grp(g, px, py, 0);
    const pads: [number, number, number, number][] = [
      [0, 0.55, 0, 1.05], [-0.85, 0.18, 0.15, 0.8], [0.8, 0.3, -0.2, 0.85],
      [-0.45, 0.85, -0.3, 0.68], [0.5, 0.95, 0.25, 0.62], [0.05, 1.3, 0, 0.55],
    ];
    pads.forEach(([cx, cy, cz, cs], i) => {
      tube(crown, [0, 0, 0], [cx * s, cy * s, cz * s], 0.05 * s, "#5a4632");
      const pad = ball(crown, 0.62 * s * cs, i % 2 ? "#3d6b4a" : "#2f5c3e",
        cx * s, cy * s + 0.12 * s, cz * s, 0.42, 1.35, 1.1);
      pad.rotation.y = r() * 3;
      ball(crown, 0.4 * s * cs, "#4a7d54", cx * s + 0.18 * s, cy * s + 0.3 * s, cz * s, 0.4, 1.2, 1);
    });
    A.pineCrowns.push({ g: crown, phase: (o.seed ?? 1) * 1.19 });
    return g;
  },
  armillary: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1;
    box(g, 1.5 * s, 0.18 * s, 1.5 * s, texMat("paving", TEX.paving()), 0, 0, 0, 0, true);
    // compass cross incised on table + direction characters via small plates
    box(g, 1.3 * s, 0.03 * s, 0.09 * s, "#6e4a2f", 0, 0.18 * s, 0);
    box(g, 0.09 * s, 0.03 * s, 1.3 * s, "#6e4a2f", 0, 0.18 * s, 0);
    // mountain/cloud-scroll stand
    cone(g, 0.42 * s, 0.75 * s, "#6f5c34", 0, 0.18 * s, 0, 9, true);
    ball(g, 0.3 * s, "#7a6a3f", -0.28 * s, 0.42 * s, 0.1 * s, 0.8);
    ball(g, 0.26 * s, "#7a6a3f", 0.3 * s, 0.38 * s, -0.08 * s, 0.8);
    const sway = grp(g, 0, 1.62 * s, 0); // flags sway this, tilt survives
    const rings = grp(sway, 0, 0, 0);
    rings.rotation.z = 0.61; // polar axis tilt ~35deg (Luoyang latitude)
    const bronze = "#a87a3a", bright = "#d9a854";
    ball(rings, 0.14 * s, "#44586e", 0, 0, 0); // earth centre
    torus(rings, 0.78 * s, 0.035 * s, bronze, 0, 0, 0, Math.PI / 2); // horizon
    torus(rings, 0.74 * s, 0.032 * s, bright, 0, 0, 0); // meridian
    torus(rings, 0.7 * s, 0.03 * s, bronze, 0, 0, 0, Math.PI / 2 - 0.42, 0.3); // equator
    torus(rings, 0.66 * s, 0.028 * s, "#8c5a24", 0, 0, 0, Math.PI / 2 - 0.84, -0.2); // ecliptic ~24deg
    torus(rings, 0.6 * s, 0.024 * s, bronze, 0, 0, 0, 0.5, 0.9);
    tube(rings, [0, -0.95 * s, 0], [0, 0.95 * s, 0], 0.028 * s, "#6f5c34"); // polar axis
    cyl(rings, 0.045 * s, 0.055 * s, 0.5 * s, bright, 0, 0.55 * s, 0, 9); // sighting tube
    // degree ticks on meridian ring
    const ticks: Inst[] = [];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      ticks.push({ x: Math.cos(a) * 0.74 * s, y: Math.sin(a) * 0.74 * s, z: 0, s: s, rz: a });
    }
    instanced(rings, geo("degreeTick", () => new THREE.BoxGeometry(0.09, 0.025, 0.05)), mat("#e8d9ae"), ticks);
    if (o.c === "hero") A.armillary = rings;
    else A.flags.push({ g: sway, phase: (o.seed ?? 3) * 1.1, amp: 0.05 });
    return g;
  },
  waterClock: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1;
    const wood = texMat("timber", TEX.timber());
    box(g, 0.95 * s, 0.12 * s, 0.7 * s, wood, 0, 0, 0, 0, true);
    for (const sx of [-0.4, 0.4]) box(g, 0.11 * s, 1.5 * s, 0.11 * s, wood, sx * s, 0.12 * s, -0.24 * s);
    box(g, 0.95 * s, 0.1 * s, 0.5 * s, wood, 0, 1.5 * s, -0.1 * s);
    const bronze = texMat("bronze", TEX.bronze());
    cyl(g, 0.3 * s, 0.24 * s, 0.55 * s, bronze, -0.22 * s, 1.0 * s, 0, 14, true); // upper vessel
    cyl(g, 0.26 * s, 0.2 * s, 0.5 * s, bronze, 0.24 * s, 0.42 * s, 0.05 * s, 14, true); // receiver
    const waterMat = basic("#7fb8c8", 0.9);
    const surf = cyl(g, 0.22 * s, 0.22 * s, 0.03 * s, waterMat, 0.24 * s, 0.88 * s, 0.05 * s, 16);
    surf.castShadow = false;
    A.waterMats.push(waterMat);
    cyl(g, 0.022 * s, 0.022 * s, 0.85 * s, "#c9a44c", 0.24 * s, 0.85 * s, 0.05 * s, 7); // float rod
    for (let i = 0; i < 5; i++) box(g, 0.09 * s, 0.018 * s, 0.03 * s, "#3a2c22", 0.24 * s, (1.05 + i * 0.13) * s, 0.09 * s);
    const drip = cyl(g, 0.012 * s, 0.012 * s, 0.34 * s, basic("#a8d4e2", 0.75), 0.02 * s, 0.92 * s, 0.02 * s, 6);
    drip.castShadow = false;
    const ripple = grp(g, 0.24 * s, 0.92 * s, 0.05 * s);
    for (let i = 0; i < 3; i++) {
      const ring = torus(ripple, (0.06 + i * 0.05) * s, 0.008 * s, basic("#dff2f8", 0.0), 0, 0, 0, Math.PI / 2);
      ring.castShadow = false;
    }
    A.ripples.push({ g: ripple, kind: "bowl" });
    return g;
  },
  scrollShelf: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 11);
    const wood = texMat("timber", TEX.timber());
    box(g, 2.2, 3.0, 0.16, wood, 0, 0, -0.36, 0, true);
    for (const sx of [-1.04, 1.04]) box(g, 0.14, 3.0, 0.82, wood, sx, 0, 0);
    box(g, 2.34, 0.16, 0.94, "#8c3a2a", 0, 3.0, 0, 0, true);
    const scrolls: Inst[] = [];
    const cols = ["#e6d9bc", "#d9c7a7", "#efe2c4", "#cdb488"];
    for (let shelf = 0; shelf < 4; shelf++) {
      box(g, 2.1, 0.1, 0.8, wood, 0, 0.3 + shelf * 0.7, 0);
      for (let i = 0; i < 9; i++)
        scrolls.push({ x: -0.88 + i * 0.22, y: 0.6 + shelf * 0.7, z: -0.06 + r() * 0.2,
          s: 0.85 + r() * 0.3, c: cols[Math.floor(r() * 4) % 4], rx: Math.PI / 2 });
      // title tag hanging on shelf edge
      box(g, 0.16, 0.3, 0.03, "#e8dfce", -0.7 + shelf * 0.45, 0.42 + shelf * 0.7, 0.42, 0, true);
      box(g, 0.1, 0.05, 0.035, "#b03a2e", -0.7 + shelf * 0.45, 0.42 + shelf * 0.7, 0.43);
    }
    instanced(g, geo("scrollRoll", () => new THREE.CylinderGeometry(0.085, 0.085, 0.62, 10)),
      twoTone(new THREE.MeshLambertMaterial({ color: new THREE.Color("#ffffff") })), scrolls);
    // bamboo bundles standing in lower shelf
    for (let i = 0; i < 4; i++)
      box(g, 0.34, 0.5, 0.3, texMat("bamboo", TEX.bamboo()), -0.75 + i * 0.5, 0.4, 0.18, (r() - 0.5) * 0.2, true);
    return g;
  },
  craneStand: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1;
    ball(g, 0.34 * s, "#6f7a5e", 0, 0.16 * s, 0, 0.55, 1, 1.25); // tortoise
    ball(g, 0.11 * s, "#7d8a6a", 0, 0.2 * s, 0.42 * s);
    for (const [lx, lz] of [[-0.24, 0.24], [0.24, 0.24], [-0.24, -0.28], [0.24, -0.28]] as const)
      ball(g, 0.09 * s, "#5e6b52", lx * s, 0.06 * s, lz * s, 0.6);
    tube(g, [0, 0.3 * s, 0], [0.05 * s, 1.05 * s, 0.05 * s], 0.035 * s, "#a87a3a"); // crane legs/neck
    tube(g, [0.05 * s, 1.05 * s, 0.05 * s], [0.22 * s, 1.34 * s, 0.16 * s], 0.03 * s, "#a87a3a");
    ball(g, 0.17 * s, "#c99a4e", 0, 1.02 * s, -0.02 * s, 0.85, 0.9, 1.3); // crane body
    const wing = cone(g, 0.16 * s, 0.55 * s, "#8a5f2c", -0.05 * s, 0.95 * s, -0.3 * s, 7);
    wing.rotation.x = 1.15; wing.scale.z = 0.35;
    ball(g, 0.075 * s, "#d9a854", 0.26 * s, 1.38 * s, 0.18 * s);
    cone(g, 0.03 * s, 0.22 * s, "#6f5c34", 0.26 * s, 1.36 * s, 0.34 * s, 6).rotation.x = Math.PI / 2;
    cyl(g, 0.2 * s, 0.13 * s, 0.07 * s, "#8a5f2c", 0.3 * s, 1.46 * s, 0.2 * s, 12, true); // dish
    ball(g, 0.05 * s, basic("#f7c948", 0.95), 0.3 * s, 1.56 * s, 0.2 * s, 1.5).castShadow = false;
    return g;
  },
  canopyStand: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const lean = grp(g, 0, 0, 0);
    lean.rotation.z = 0.16;
    cyl(lean, 0.04, 0.05, 3.1, "#6e4a2f", 0, 0, 0, 8);
    cone(lean, 0.3, 1.5, "#a63a2a", 0, 1.45, 0, 12, true); // bundled silk canopy
    torus(lean, 0.2, 0.035, "#c9a44c", 0, 1.7, 0, Math.PI / 2);
    torus(lean, 0.12, 0.03, "#c9a44c", 0, 2.35, 0, Math.PI / 2);
    ball(lean, 0.09, "#c9a44c", 0, 3.18, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      cone(lean, 0.04, 0.3, "#e8c87a", Math.sin(a) * 0.24, 1.28, Math.cos(a) * 0.24, 6).rotation.x = Math.PI;
    }
    return g;
  },
  steps: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1;
    const stone = texMat("paving", TEX.paving(), 2, 1);
    for (let i = 0; i < 5; i++)
      box(g, 2.4 * s, 0.22 * s, 0.52 * s, stone, 0, i * 0.22 * s, -i * 0.46 * s, 0, i === 4);
    for (const sx of [-1, 1]) { // cheek walls with cloud-scroll bumps
      const cheek = box(g, 0.3 * s, 0.9 * s, 2.5 * s, stone, sx * 1.32 * s, 0, -0.95 * s, 0, true);
      cheek.rotation.x = -0.18;
      ball(g, 0.16 * s, "#9a958a", sx * 1.32 * s, 0.62 * s, 0.18 * s, 0.8);
    }
    return g;
  },
  furnace: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1;
    cyl(g, 1.05 * s, 1.18 * s, 0.35 * s, texMat("paving", TEX.paving(), 2, 1), 0, 0, 0, 14, true);
    ball(g, 0.95 * s, "#8a5f47", 0, 0.95 * s, 0, 1.02, 1, 1); // domed clay body
    ball(g, 0.8 * s, "#77503c", 0, 1.35 * s, 0, 0.8);
    // clay bands break the flat-sphere silhouette (banded dome, not blob)
    torus(g, 0.93 * s, 0.035 * s, "#6e4a38", 0, 0.55 * s, 0, Math.PI / 2);
    torus(g, 0.88 * s, 0.035 * s, "#6e4a38", 0, 1.05 * s, 0, Math.PI / 2);
    torus(g, 0.78 * s, 0.035 * s, "#6e4a38", 0, 1.50 * s, 0, Math.PI / 2);
    // heat-discoloured rings around mouth: black lip, rust, ash (recessed)
    torus(g, 0.42 * s, 0.09 * s, "#cfc8bb", 0, 0.95 * s, 0.80 * s);
    torus(g, 0.36 * s, 0.08 * s, "#a84e2e", 0, 0.95 * s, 0.84 * s);
    torus(g, 0.3 * s, 0.07 * s, "#2a201c", 0, 0.95 * s, 0.87 * s);
    // flat dark mouth disc + inner glow disc (a dark ball would swallow
    // the recessed fire on depth test)
    mesh(g, geo(`mouthDisc${r2(0.34 * s)}`, () => new THREE.CircleGeometry(0.34 * s, 20)),
      basic("#140c0a"), 0, 0.95 * s, 0.82 * s).castShadow = false;
    mesh(g, geo(`mouthGlow${r2(0.20 * s)}`, () => new THREE.CircleGeometry(0.20 * s, 20)),
      basic("#c94f1e", 1, 1.35), 0, 0.95 * s, 0.83 * s).castShadow = false;
    // fire small + recessed behind the ring front plane, HDR core: only
    // mid/core cross the bloom threshold 1.0 -> hot centre + soft halo
    const fire = grp(g, 0, 0.68 * s, 0.84 * s);
    cone(fire, 0.15 * s, 0.44 * s, basic("#c94f1e", 0.90, 1.35), 0, 0, 0, 10).castShadow = false;
    cone(fire, 0.115 * s, 0.36 * s, basic("#f08a2e", 0.92, 1.6), 0.05 * s, 0.05 * s, 0.03 * s, 10).castShadow = false;
    cone(fire, 0.06 * s, 0.26 * s, basic("#ffd98a", 0.95, 2.2), -0.03 * s, 0.08 * s, 0.05 * s, 9).castShadow = false;
    for (let i = 0; i < 7; i++) // coals
      ball(fire, 0.04 * s, i % 2 ? basic("#f07818", 0.95) : mat("#2a201c"),
        (Math.sin(i * 2.4) * 0.18) * s, 0.02 * s, 0.05 * s, 0.7).castShadow = false;
    A.flames.push({ g: fire, phase: (o.seed ?? 2) * 1.9 });
    // crucible silhouette inside mouth
    cyl(g, 0.16 * s, 0.11 * s, 0.3 * s, "#4a3428", 0.30 * s, 0.78 * s, 0.90 * s, 10, true);
    ball(g, 0.10 * s, basic("#ffd98a", 0.95, 1.8), 0.30 * s, 1.09 * s, 0.90 * s, 0.4).castShadow = false;
    // chimney vent + smoke
    cyl(g, 0.2 * s, 0.26 * s, 1.15 * s, "#7a4e38", -0.25 * s, 1.75 * s, -0.2 * s, 11, true);
    torus(g, 0.22 * s, 0.045 * s, "#5a4632", -0.25 * s, 2.9 * s, -0.2 * s, Math.PI / 2);
    const smoke = grp(g, -0.25 * s, 2.95 * s, -0.2 * s);
    for (let i = 0; i < 6; i++) {
      const puff = ball(smoke, (0.16 + i * 0.09) * s, basic("#b8bcc0", 0.3 - i * 0.035),
        i * 0.22 * s, i * 0.42 * s, 0, 0.85);
      puff.castShadow = false;
    }
    A.smoke.push({ g: smoke, phase: (o.seed ?? 2) * 0.9, h: 2.6 * s });
    // ash drift + blackened ground ring
    const ash = cyl(g, 1.15 * s, 1.25 * s, 0.05 * s, "#4a4038", 0, 0.01, 0.4 * s, 18);
    ash.castShadow = false;
    ball(g, 0.4 * s, "#cfc8bb", 0.85 * s, 0.05 * s, 0.95 * s, 0.32);
    return g;
  },
  bellows: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const wood = texMat("timber", TEX.timber());
    // v6.1 fix02: heights kam — top board kamar par, chin par nahi
    // (boy ka torso/baazu board ke peeche ghayb nahi hoga).
    box(g, 1.5, 0.14, 0.85, wood, 0, 0.30, 0, 0, true);
    for (const [lx, lz] of [[-0.62, -0.32], [0.62, -0.32], [-0.62, 0.32], [0.62, 0.32]] as const)
      box(g, 0.12, 0.30, 0.12, wood, lx, 0, lz);
    const moving = grp(g, -0.72, 0.46, 0);
    box(moving, 1.42, 0.13, 0.8, wood, 0.71, 0.22, 0, 0, true); // top board
    box(moving, 0.55, 0.09, 0.12, wood, 1.62, 0.26, 0); // handle
    const cloth = box(g, 1.34, 0.26, 0.72, "#8a7a5e", 0, 0.42, 0); // flexing sides
    cloth.name = "bellowsCloth";
    tube(g, [-0.72, 0.46, 0], [-1.35, 0.56, 0], 0.07, "#6f5c34"); // nozzle to furnace
    cone(g, 0.1, 0.3, "#4a3428", -1.42, 0.44, 0, 9).rotation.z = Math.PI / 2;
    A.bellows = moving;
    return g;
  },
  designBoard: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const wood = texMat("timber", TEX.timber());
    for (const sx of [-0.85, 0.85]) {
      const leg = box(g, 0.13, 2.3, 0.13, wood, sx, 0, -0.18);
      leg.rotation.x = 0.14;
      box(g, 0.13, 0.9, 0.13, wood, sx, 0, 0.42);
    }
    box(g, 2.05, 2.05, 0.1, wood, 0, 0.62, 0, 0, true);
    const face = mesh(g, geo("designFace", () => new THREE.PlaneGeometry(1.9, 1.9)),
      new THREE.MeshBasicMaterial({ map: TEX.design() }), 0, 1.65, 0.065);
    face.castShadow = false;
    for (const [px, py] of [[-0.88, 2.5], [0.88, 2.5], [-0.88, 0.8], [0.88, 0.8]] as const)
      ball(g, 0.045, "#c9a44c", px, py, 0.09); // bronze pins
    return g;
  },
  dragonHeadsRow: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const wood = texMat("timber", TEX.timber());
    box(g, 3.1, 0.13, 0.85, wood, 0, 0.78, 0, 0, true);
    for (const [lx, lz] of [[-1.4, -0.32], [1.4, -0.32], [-1.4, 0.32], [1.4, 0.32]] as const)
      box(g, 0.13, 0.78, 0.13, wood, lx, 0, lz);
    box(g, 3.1, 0.1, 0.7, wood, 0, 0.22, 0);
    // 4 finished dragon heads (mini jar-dragon heads on stands) + clay models
    for (let i = 0; i < 4; i++) {
      const hx = -1.18 + i * 0.78;
      cyl(g, 0.13, 0.16, 0.16, "#5a4632", hx, 0.91, 0, 10);
      const mini = grp(g, hx, 0.18, 0, 0);
      mini.scale.setScalar(0.52);
      const d = buildDragon(mini, 0, 1400 + i * 13, true);
      d.group.position.y = 0.35;
      ball(mini, 0.068, "#eec27a", 0, 1.91, 1.34);
    }
    for (let i = 0; i < 4; i++) { // clay head models on lower shelf
      const hx = -1.18 + i * 0.78;
      ball(g, 0.16, "#c4a582", hx, 0.42, 0, 0.9, 1, 1.2);
      ball(g, 0.045, "#b08d64", hx - 0.09, 0.60, -0.10, 0.85, 0.80, 1.25); // v7: cone -> gol knob
      ball(g, 0.045, "#b08d64", hx + 0.09, 0.60, -0.10, 0.85, 0.80, 1.25);
    }
    return g;
  },
  toadsRow: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const wood = texMat("timber", TEX.timber());
    box(g, 3.1, 0.13, 0.85, wood, 0, 0.62, 0, 0, true);
    for (const [lx, lz] of [[-1.4, -0.32], [1.4, -0.32], [-1.4, 0.32], [1.4, 0.32]] as const)
      box(g, 0.13, 0.62, 0.13, wood, lx, 0, lz);
    for (let i = 0; i < 4; i++) {
      const holder = grp(g, -1.18 + i * 0.78, 0.42, -1.34, 0);
      holder.scale.setScalar(0.92);
      buildToad(holder, 0, 1700 + i * 19, true);
      if (i === 3) holder.rotation.x = 0.5; // one tilted, hollow underside hinted
    }
    // spare balls in a dish at bench end
    cyl(g, 0.22, 0.15, 0.09, "#8a5f2c", 1.32, 0.75, 0.18, 13, true);
    ball(g, 0.068, "#eec27a", 1.26, 0.86, 0.14);
    ball(g, 0.068, "#eec27a", 1.4, 0.86, 0.24);
    ball(g, 0.068, "#eec27a", 1.33, 0.97, 0.19);
    return g;
  },
  ingotStack: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 3);
    const rows = [5, 4, 3, 2];
    rows.forEach((n, row) => {
      for (let i = 0; i < n; i++) {
        const ing = box(g, 0.44, 0.13, 0.24, row % 2 ? "#b07d3c" : "#a87a3a",
          (i - (n - 1) / 2) * 0.47, row * 0.14, (r() - 0.5) * 0.05, (r() - 0.5) * 0.16, true);
        ing.rotation.z = (r() - 0.5) * 0.05;
        box(g, 0.3, 0.045, 0.15, "#d9a854", (i - (n - 1) / 2) * 0.47, row * 0.14 + 0.13, 0);
      }
    });
    const loose = box(g, 0.44, 0.13, 0.24, "#b07d3c", 0.95, 0, 0.42, 0.7, true);
    loose.rotation.z = 0.06;
    box(g, 0.2, 0.03, 0.05, "#e8d9ae", 0.95, 0.13, 0.42, 0.7); // file-test mark
    return g;
  },
  crucibles: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const states: [number, string, string][] = [
      [-0.55, "#7a4e38", "#f08a2e"], [0, "#8a6a52", "#b07d3c"], [0.55, "#c4a582", "#c4a582"],
    ];
    states.forEach(([cx, clayC, fillC], i) => {
      cyl(g, 0.17, 0.23, 0.42, clayC, cx, 0, (i - 1) * 0.14, 12, true);
      torus(g, 0.22, 0.035, clayC, cx, 0.42, (i - 1) * 0.14, Math.PI / 2);
      ball(g, 0.18, i === 0 ? basic(fillC, 0.95) : mat(fillC), cx, 0.44, (i - 1) * 0.14, 0.32)
        .castShadow = i !== 0;
      for (let k = 0; k < 4; k++)
        ball(g, 0.028, "#5a4632", cx + Math.sin(k * 1.7) * 0.19, 0.14 + k * 0.07, (i - 1) * 0.14 + Math.cos(k * 1.7) * 0.19);
    });
    tube(g, [0.75, 0.05, 0.3], [1.35, 0.5, 0.42], 0.028, "#4a4038"); // long tongs
    tube(g, [0.78, 0.05, 0.2], [1.38, 0.44, 0.3], 0.028, "#4a4038");
    torus(g, 0.16, 0.025, "#6f5c34", -0.95, 0.18, 0.3, Math.PI / 2); // lifting ring
    return g;
  },
  mouldRack: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 7);
    for (const sx of [-1.25, 1.25]) {
      cyl(g, 0.05, 0.06, 1.7, "#a8905e", sx, 0, -0.3, 8);
      cyl(g, 0.05, 0.06, 1.7, "#a8905e", sx, 0, 0.34, 8);
    }
    for (let shelf = 0; shelf < 3; shelf++) {
      const y = 0.35 + shelf * 0.55;
      const pole = cyl(g, 0.04, 0.04, 2.7, "#b89a68", 0, y, -0.3, 8);
      pole.rotation.z = Math.PI / 2;
      const pole2 = cyl(g, 0.04, 0.04, 2.7, "#b89a68", 0, y, 0.34, 8);
      pole2.rotation.z = Math.PI / 2;
      for (let i = 0; i < 5; i++) {
        const mx = -1.05 + i * 0.53;
        const mould = ball(g, 0.21, ["#c4a582", "#b89468", "#d0b28c"][Math.floor(r() * 3) % 3],
          mx, y + 0.13, 0.02, 0.62, 1.1, 1.25);
        mould.rotation.y = (r() - 0.5) * 0.7;
        ball(g, 0.12, "#8a6a4a", mx, y + 0.22, 0.05, 0.5, 1, 1.2); // negative curve
      }
    }
    // shard pile
    for (let i = 0; i < 8; i++) {
      const shard = box(g, 0.24 + r() * 0.16, 0.05, 0.2, "#b89468",
        1.55 + (r() - 0.5) * 0.5, i * 0.035, 0.35 + (r() - 0.5) * 0.4, r() * 3, true);
      shard.rotation.set((r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5);
    }
    return g;
  },
  charcoalStore: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 13);
    for (const [lx, lz] of [[-1.3, 0.55], [1.3, 0.55], [-1.3, -0.55], [1.3, -0.55]] as const)
      cyl(g, 0.055, 0.065, lz > 0 ? 2.15 : 2.6, "#a8905e", lx, 0, lz, 8);
    const roof = box(g, 3.1, 0.12, 1.7, texMat("rooftile", TEX.roofTile(), 3, 1), 0, 2.42, 0, 0, true);
    roof.rotation.x = 0.24;
    const lumps: Inst[] = [];
    for (let i = 0; i < 90; i++)
      lumps.push({ x: (r() - 0.5) * 2.2, y: 0.1 + r() * 0.55 * (1 - Math.abs(r() - 0.5)), z: (r() - 0.5) * 0.9,
        s: 0.7 + r() * 0.9, ry: r() * 3, c: ["#24211f", "#35302c", "#17150f"][Math.floor(r() * 3) % 3] });
    instanced(g, geo("charcoalLump", () => new THREE.DodecahedronGeometry(0.11)), mat("#ffffff"), lumps);
    for (const bx of [-1.05, 1.05]) { // baskets heaped
      cyl(g, 0.34, 0.44, 0.5, "#a8905e", bx, 0, 0.72, 12, true);
      torus(g, 0.44, 0.035, "#8a6f42", bx, 0.5, 0.72, Math.PI / 2);
      for (let i = 0; i < 9; i++)
        ball(g, 0.09, "#24211f", bx + (r() - 0.5) * 0.55, 0.56 + r() * 0.12, 0.72 + (r() - 0.5) * 0.55, 0.8);
    }
    const sack = ball(g, 0.42, "#7a6a52", 0.55, 0.3, 0.78, 0.85, 1, 0.9);
    sack.rotation.z = 0.2;
    tube(g, [-0.5, 0.05, 0.95], [-0.28, 0.85, 0.8], 0.03, "#8a6238"); // shovel handle
    box(g, 0.24, 0.3, 0.04, "#6e7276", -0.54, 0, 0.98, 0.3, true);
    const dust = cyl(g, 1.6, 1.7, 0.04, "#35302c", 0, 0.01, 0.55, 18);
    dust.castShadow = false;
    return g;
  },
  handCart: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const wood = texMat("timber", TEX.timber());
    box(g, 1.9, 0.13, 1.1, wood, 0, 0.78, 0, 0, true);
    for (const sz of [-0.52, 0.52]) box(g, 1.9, 0.42, 0.08, wood, 0, 0.91, sz);
    for (const sx of [-0.92, 0.92]) box(g, 0.08, 0.42, 1.1, wood, sx, 0.91, 0);
    for (const sz of [-0.66, 0.66]) { // spoked wheels
      const wheel = grp(g, -0.15, 0.68, sz);
      torus(wheel, 0.66, 0.055, "#5a4632", 0, 0, 0);
      torus(wheel, 0.68, 0.028, "#4a4038", 0, 0, 0); // iron tyre
      cyl(wheel, 0.13, 0.13, 0.16, "#6e4a2f", 0, -0.08, 0, 10).rotation.x = Math.PI / 2;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        tube(wheel, [0, 0, 0], [Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0], 0.032, "#7a5a38");
      }
    }
    tube(g, [0.85, 0.82, -0.4], [1.85, 0.25, -0.46], 0.045, wood as unknown as string);
    tube(g, [0.85, 0.82, 0.4], [1.85, 0.25, 0.46], 0.045, "#6e4a2f");
    box(g, 0.3, 0.34, 0.3, "#8a8578", -0.82, 0, 0.66, 0.4, true); // wheel chock stone
    const loadC = o.c ?? "#24211f";
    for (let i = 0; i < 12; i++)
      ball(g, 0.17, loadC, -0.7 + (i % 4) * 0.45, 1.32 + Math.floor(i / 8) * 0.24, -0.28 + (Math.floor(i / 4) % 2) * 0.52, 0.8);
    return g;
  },
  toolRack: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const wood = texMat("timber", TEX.timber());
    box(g, 2.0, 2.1, 0.12, wood, 0, 0, -0.14, 0, true);
    box(g, 2.1, 0.14, 0.3, "#8c3a2a", 0, 2.1, -0.05, 0, true);
    const tools: [number, string][] = [[-0.8, "hammer"], [-0.45, "tongs"], [-0.1, "file"], [0.25, "chisel"], [0.6, "saw"], [0.88, "caliper"]];
    tools.forEach(([tx, kind], i) => {
      const ty = 1.55 - (i % 2) * 0.12;
      if (kind === "hammer") {
        tube(g, [tx, ty, 0.02], [tx, ty - 0.72, 0.05], 0.032, "#8a6238");
        box(g, 0.3, 0.15, 0.15, "#5a5e63", tx, ty - 0.08, 0.03, 0, true);
      } else if (kind === "tongs") {
        tube(g, [tx - 0.06, ty, 0.02], [tx + 0.05, ty - 0.8, 0.06], 0.024, "#4a4038");
        tube(g, [tx + 0.06, ty, 0.02], [tx - 0.05, ty - 0.8, 0.06], 0.024, "#4a4038");
      } else if (kind === "saw") {
        const blade = box(g, 0.62, 0.17, 0.03, "#a8adb4", tx, ty - 0.5, 0.04, 0, true);
        blade.rotation.z = -0.25;
        box(g, 0.14, 0.3, 0.07, "#6e4a2f", tx - 0.36, ty - 0.62, 0.04, 0, true);
      } else if (kind === "caliper") {
        tube(g, [tx, ty, 0.03], [tx - 0.2, ty - 0.68, 0.06], 0.022, "#a87a3a");
        tube(g, [tx, ty, 0.03], [tx + 0.2, ty - 0.68, 0.06], 0.022, "#a87a3a");
        ball(g, 0.045, "#c99a4e", tx, ty + 0.03, 0.04);
      } else {
        tube(g, [tx, ty, 0.02], [tx, ty - 0.55, 0.05], 0.028, "#8a6238");
        cone(g, 0.04, 0.3, "#8a8f94", tx, ty - 0.88, 0.05, 7).rotation.x = Math.PI;
      }
      ball(g, 0.03, "#c9a44c", tx, ty + 0.1, 0.0); // peg
    });
    // measuring cord with knots + straightedge on lower rail
    box(g, 1.8, 0.09, 0.22, wood, 0, 0.42, 0.02);
    for (let i = 0; i < 9; i++) ball(g, 0.032, "#b03a2e", -0.72 + i * 0.18, 0.56, 0.08);
    box(g, 1.1, 0.05, 0.12, "#c9b183", 0.25, 0.52, 0.1, 0.08, true);
    return g;
  },
  quenchTrough: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const wood = texMat("timber", TEX.timber());
    box(g, 1.9, 0.62, 0.85, wood, 0, 0.08, 0, 0, true);
    box(g, 2.0, 0.12, 0.95, "#4a3828", 0, 0.66, 0, 0, true);
    const waterMat = basic("#6fa8b8", 0.92);
    const surf = box(g, 1.72, 0.04, 0.68, waterMat, 0, 0.72, 0);
    surf.castShadow = false;
    A.waterMats.push(waterMat);
    const ripple = grp(g, -0.4, 0.77, 0);
    for (let i = 0; i < 3; i++) {
      const ring = torus(ripple, 0.08 + i * 0.07, 0.009, basic("#e4f4f8", 0), 0, 0, 0, Math.PI / 2);
      ring.castShadow = false; ring.scale.set(1.5, 1, 1);
    }
    A.ripples.push({ g: ripple, kind: "trough" });
    tube(g, [0.7, 0.78, 0.3], [1.15, 1.05, 0.42], 0.025, "#8a6238"); // ladle
    cyl(g, 0.11, 0.08, 0.09, "#a87a3a", 0.68, 0.72, 0.3, 10, true);
    const steam = grp(g, 0.35, 0.82, -0.1);
    for (let i = 0; i < 4; i++) {
      const puff = ball(steam, 0.1 + i * 0.05, basic("#eef2f2", 0.32 - i * 0.05),
        Math.sin(i * 1.6) * 0.08, i * 0.26, 0, 1.3);
      puff.castShadow = false;
    }
    A.steam.push({ g: steam, phase: (o.seed ?? 4) * 1.4 });
    const wet = cyl(g, 1.25, 1.35, 0.035, "#6a563e", 0, 0.01, 0.2, 16);
    wet.castShadow = false;
    return g;
  },
  grindingStone: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    box(g, 1.15, 0.34, 0.8, texMat("paving", TEX.paving()), 0, 0, 0, 0, true);
    const slab = box(g, 1.0, 0.12, 0.66, "#8a8d90", 0, 0.34, 0, 0.06, true);
    slab.rotation.z = 0.03;
    ball(g, 0.3, "#7d8280", 0, 0.48, 0, 0.22, 1.3, 0.9); // slurry sheen
    const mini = grp(g, 0.28, -0.62, 0.1, -0.5);
    mini.scale.setScalar(0.42);
    buildDragon(mini, 0, 2100, true); // half-polished dragon head
    cyl(g, 0.14, 0.1, 0.1, "#6f7a6a", -0.42, 0.46, 0.22, 11, true); // slurry bowl
    ball(g, 0.11, "#9aa48e", -0.42, 0.57, 0.22, 0.35);
    box(g, 0.4, 0.05, 0.3, "#7d8a72", -0.35, 0.46, -0.24, 0.4); // stained cloth
    return g;
  },
  workbench: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 17);
    const wood = texMat("timber", TEX.timber());
    box(g, 2.5, 0.16, 1.1, wood, 0, 0.82, 0, 0, true);
    for (const [lx, lz] of [[-1.12, -0.42], [1.12, -0.42], [-1.12, 0.42], [1.12, 0.42]] as const)
      box(g, 0.16, 0.82, 0.16, wood, lx, 0, lz);
    box(g, 2.3, 0.1, 0.9, wood, 0, 0.18, 0);
    // scarred top: filings glitter + tools + clamp + mallets
    const filings: Inst[] = [];
    for (let i = 0; i < 60; i++)
      filings.push({ x: (r() - 0.5) * 2.2, y: 0.995, z: (r() - 0.5) * 0.9, s: 0.6 + r() * 0.7, ry: r() * 3 });
    instanced(g, geo("filing", () => new THREE.BoxGeometry(0.035, 0.012, 0.012)), mat("#e3b96a"), filings);
    tube(g, [-0.8, 1.02, 0.25], [-0.25, 1.04, 0.1], 0.03, "#8a6238");
    cyl(g, 0.09, 0.09, 0.24, "#5a4632", -0.88, 0.98, 0.28, 10).rotation.z = Math.PI / 2; // mallet
    tube(g, [0.35, 1.02, -0.3], [0.85, 1.03, -0.18], 0.022, "#4a4038"); // file
    box(g, 0.34, 0.3, 0.3, wood, 0.95, 0.98, 0.28, 0.2, true); // wood+rope clamp
    torus(g, 0.2, 0.03, "#a8905e", 0.95, 1.16, 0.28, Math.PI / 2, 0, 0.2);
    box(g, 0.52, 0.08, 0.36, texMat("bamboo", TEX.bamboo()), -0.15, 0.98, -0.32, -0.15, true);
    cyl(g, 0.1, 0.08, 0.16, "#3a3a40", 0.55, 0.98, 0.34, 10);
    return g;
  },
  hoistFrame: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    for (const sx of [-1, 1]) {
      tube(g, [sx * 1.25, 0, -0.55], [sx * 0.18, 3.3, 0], 0.075, "#5a4632");
      tube(g, [sx * 1.25, 0, 0.55], [sx * 0.18, 3.3, 0], 0.075, "#5a4632");
      tube(g, [sx * 0.95, 0.85, -0.42], [sx * 0.95, 0.85, 0.42], 0.04, "#6e4a2f");
    }
    const beam = cyl(g, 0.07, 0.07, 0.9, "#5a4632", 0, 3.3, 0, 9);
    beam.rotation.z = Math.PI / 2;
    torus(g, 0.16, 0.045, "#6f5c34", 0, 3.18, 0, 0, Math.PI / 2); // pulley
    tube(g, [0, 3.18, 0], [0, 2.15, 0], 0.028, "#a8905e"); // rope
    tube(g, [0, 3.18, 0], [1.15, 1.15, 0.3], 0.024, "#a8905e");
    ball(g, 0.3, "#8a8578", 1.22, 0.95, 0.32, 1.1); // counterweight stone
    const hook = torus(g, 0.13, 0.032, "#a87a3a", 0, 2.02, 0, 0, 0, 0.4, Math.PI * 1.45);
    hook.rotation.z = 2.4;
    return g;
  },
  castingPit: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0.02, z, o.ry ?? 0), r = rngOf(o.seed ?? 21);
    box(g, 1.6, 0.1, 1.1, "#40342a", 0, 0, 0, 0, true); // dark casting sand (fix02 chhota/dark)
    box(g, 0.85, 0.16, 0.62, "#6e4a2f", -0.25, 0.08, 0, 0.08, true); // mould frame half-buried
    box(g, 0.65, 0.05, 0.42, "#6a563e", -0.25, 0.24, 0, 0.08);
    inkStroke; // (texture helper referenced for tree-shaking parity)
    const ribbon = box(g, 1.15, 0.035, 0.13, "#c99a4e", 0.35, 0.1, 0.28, -0.35); // bronze spill
    ribbon.rotation.z = 0.02;
    const drops: Inst[] = [];
    for (let i = 0; i < 36; i++)
      drops.push({ x: (r() - 0.5) * 1.4, y: 0.12, z: (r() - 0.5) * 0.9, s: 0.5 + r() * 0.9 });
    instanced(g, geo("bronzeDrop", () => new THREE.SphereGeometry(0.035, 8, 6)), mat("#d9a854"), drops);
    for (const sx of [-0.74, 0.74]) box(g, 0.12, 0.22, 1.1, "#6e4a2f", sx, 0, 0);
    return g;
  },
  waterJars: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const cols = ["#8a6a52", "#7d6248"];
    [-0.42, 0.42].forEach((cx, i) => {
      ball(g, 0.42, cols[i], cx, 0.48, 0, 1.15, 1, 1);
      cyl(g, 0.2, 0.27, 0.34, cols[i], cx, 0.86, 0, 13, true);
      torus(g, 0.26, 0.04, "#6a563e", cx, 1.2, 0, Math.PI / 2);
      ball(g, 0.2, "#5e8a9a", cx, 1.18, 0, 0.3);
      cyl(g, 0.09, 0.07, 0.08, "#a8905e", cx + 0.3, 1.05, 0.18, 9); // ladle cup
      tube(g, [cx + 0.3, 1.1, 0.18], [cx + 0.52, 1.32, 0.26], 0.02, "#8a6238");
    });
    ball(g, 0.16, "#c9b183", 0, 0.14, 0.52, 0.75, 1, 1.25); // drinking gourd
    cyl(g, 0.05, 0.07, 0.16, "#b89a68", 0, 0.28, 0.42, 8);
    const wet = cyl(g, 0.95, 1.05, 0.035, "#7a6448", 0, 0.01, 0.15, 16);
    wet.castShadow = false;
    return g;
  },
  ladder: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1;
    const lean = grp(g, 0, 0, 0);
    lean.rotation.x = -0.22;
    for (const sx of [-0.28, 0.28]) cyl(lean, 0.045 * s, 0.05 * s, 3.4 * s, "#a8905e", sx * s, 0, 0, 8);
    for (let i = 0; i < 9; i++) {
      const rung = cyl(lean, 0.035 * s, 0.035 * s, 0.56 * s, "#b89a68", 0, (0.35 + i * 0.36) * s, 0, 8);
      rung.rotation.z = Math.PI / 2;
      torus(lean, 0.055 * s, 0.018 * s, "#8a6f42", -0.28 * s, (0.35 + i * 0.36) * s, 0, Math.PI / 2);
    }
    return g;
  },
  cat: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    ball(g, 0.3, "#8a7a68", 0, 0.16, 0, 0.62, 1.15, 1); // curled asleep
    ball(g, 0.16, "#97866e", 0.26, 0.2, 0.12, 0.9);
    for (const sx of [-1, 1]) cone(g, 0.055, 0.13, "#8a7a68", 0.26 + sx * 0.09, 0.34, 0.1, 6);
    ball(g, 0.05, "#c9a0a0", 0.4, 0.18, 0.16, 0.7);
    const tail = grp(g, -0.3, 0.14, -0.1);
    tube(tail, [0, 0, 0], [-0.3, 0.03, -0.18], 0.04, "#7d6c5a");
    tube(tail, [-0.3, 0.03, -0.18], [-0.42, 0.16, -0.05], 0.035, "#7d6c5a");
    A.catTail = tail;
    return g;
  },
  deskSet: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const wood = texMat("timber", TEX.timber());
    box(g, 2.6, 0.14, 1.05, "#3a2a20", 0, 0.66, 0, 0, true);
    for (const [lx, lz] of [[-1.18, -0.4], [1.18, -0.4], [-1.18, 0.4], [1.18, 0.4]] as const)
      box(g, 0.14, 0.66, 0.14, wood, lx, 0, lz);
    const chart = mesh(g, geo("starChartSheet", () => new THREE.PlaneGeometry(1.25, 0.92)),
      new THREE.MeshBasicMaterial({ map: TEX.starMap() }), -0.45, 0.745, 0, -Math.PI / 2, 0, 0.06);
    chart.castShadow = false;
    cyl(g, 0.035, 0.035, 0.95, "#8a5f2c", 0.24, 0.76, 0, 8).rotation.x = Math.PI / 2; // bronze ruler weight
    box(g, 0.66, 0.09, 0.44, texMat("bamboo", TEX.bamboo()), 0.78, 0.74, -0.18, -0.18, true);
    tube(g, [0.55, 0.82, 0.3], [0.95, 0.84, 0.2], 0.024, "#8a6238");
    cone(g, 0.033, 0.13, "#2e2a28", 0.98, 0.8, 0.19, 7).rotation.z = 1.25;
    cyl(g, 0.12, 0.14, 0.07, "#3a3a40", 0.3, 0.74, 0.34, 11, true);
    // counting board + rods (two jump at tremor — animated as group)
    box(g, 0.72, 0.05, 0.52, "#c9b183", -1.0, 0.74, 0.22, 0.1, true);
    const rods = grp(g, -1.0, 0.79, 0.22);
    rods.rotation.y = 0.1;
    for (let i = 0; i < 14; i++) {
      const rod = box(rods, 0.028, 0.028, 0.2, i % 3 ? "#d8c096" : "#b03a2e",
        -0.28 + (i % 7) * 0.09, 0, -0.12 + Math.floor(i / 7) * 0.24);
      rod.rotation.y = (i % 4) * 0.12;
    }
    return g;
  },
  countingRods: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0.8, z, o.ry ?? 0);
    for (let i = 0; i < 6; i++)
      box(g, 0.03, 0.03, 0.22, "#d8c096", -0.2 + i * 0.08, 0, (i % 2) * 0.1 - 0.05);
    A.countingRods = g;
    return g;
  },
  oilLamp: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1;
    cyl(g, 0.3 * s, 0.38 * s, 0.12 * s, "#6f5c34", 0, 0, 0, 13, true);
    cyl(g, 0.045 * s, 0.06 * s, 1.55 * s, "#8a5f2c", 0, 0.12 * s, 0, 9);
    ball(g, 0.09 * s, "#c99a4e", 0, 0.95 * s, 0);
    const chain = grp(g, 0, 1.78 * s, 0);
    for (let i = 0; i < 5; i++) torus(chain, 0.035 * s, 0.011 * s, "#6f5c34", 0, -i * 0.07 * s, 0, 0, i % 2 ? Math.PI / 2 : 0);
    cone(chain, 0.3 * s, 0.24 * s, "#4a3a28", 0, -0.52 * s, 0, 13, true); // soot shade
    cyl(chain, 0.2 * s, 0.13 * s, 0.11 * s, "#8a5f2c", 0, -0.68 * s, 0, 12, true); // oil dish
    const flame = grp(chain, 0, -0.56 * s, 0);
    cone(flame, 0.055 * s, 0.2 * s, basic("#f08a2e", 0.95), 0, 0, 0, 8).castShadow = false;
    cone(flame, 0.03 * s, 0.13 * s, basic("#ffd98a", 0.98), 0.015 * s, 0.03 * s, 0, 8).castShadow = false;
    A.flames.push({ g: flame, phase: (o.seed ?? 6) * 2.2 });
    if (o.c === "hero" || !A.lampChain) A.lampChain = chain;
    return g;
  },
  waterBowl: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      tube(g, [Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3], [Math.sin(a) * 0.24, 0.62, Math.cos(a) * 0.24], 0.035, "#5a4632");
    }
    torus(g, 0.27, 0.03, "#6e4a2f", 0, 0.6, 0, Math.PI / 2);
    cyl(g, 0.42, 0.26, 0.2, "#8a8d90", 0, 0.6, 0, 16, true); // grey pottery bowl
    const waterMat = basic("#8fc0cc", 0.94);
    const surf = cyl(g, 0.38, 0.38, 0.025, waterMat, 0, 0.79, 0, 20);
    surf.castShadow = false;
    A.waterMats.push(waterMat);
    const ripple = grp(g, 0, 0.815, 0);
    for (let i = 0; i < 4; i++) {
      const ring = torus(ripple, 0.07 + i * 0.075, 0.008, basic("#eaf6fa", 0), 0, 0, 0, Math.PI / 2);
      ring.castShadow = false;
    }
    A.ripples.push({ g: ripple, kind: "bowl" });
    return g;
  },
  mirrorStand: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    box(g, 0.55, 0.09, 0.4, "#4a3428", 0, 0, 0, 0, true);
    tube(g, [-0.18, 0.09, -0.08], [-0.1, 0.62, -0.04], 0.03, "#6f5c34");
    tube(g, [0.18, 0.09, -0.08], [0.1, 0.62, -0.04], 0.03, "#6f5c34");
    const disc = cyl(g, 0.34, 0.34, 0.045, "#d9c28a", 0, 0.62, 0, 24, true);
    disc.rotation.x = Math.PI / 2 - 0.18;
    const face = ball(g, 0.27, basic("#f4ead0", 0.9), 0, 0.97, 0.045, 1, 1, 0.16);
    face.castShadow = false;
    torus(g, 0.34, 0.028, "#8a5f2c", 0, 0.97, 0.02, 0.18);
    ball(g, 0.06, "#8a5f2c", 0, 0.97, -0.05); // back knob
    return g;
  },
  ewerSet: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const wood = texMat("timber", TEX.timber());
    box(g, 0.95, 0.1, 0.6, wood, 0, 0.52, 0, 0, true);
    for (const [lx, lz] of [[-0.4, -0.22], [0.4, -0.22], [-0.4, 0.22], [0.4, 0.22]] as const)
      box(g, 0.1, 0.52, 0.1, wood, lx, 0, lz);
    ball(g, 0.24, "#7d8a72", -0.18, 0.82, 0, 1.1);
    cyl(g, 0.09, 0.13, 0.26, "#7d8a72", -0.18, 1.02, 0, 11, true);
    tube(g, [-0.36, 0.95, 0], [-0.52, 1.12, 0], 0.035, "#6f7a62"); // spout
    torus(g, 0.13, 0.028, "#6f7a62", 0.04, 0.95, 0, 0, 0, 0.3, Math.PI); // handle
    for (const cx of [0.24, 0.42]) {
      cyl(g, 0.085, 0.055, 0.11, "#8a9a82", cx, 0.62, 0.12 - cx * 0.3, 11, true);
      ball(g, 0.07, "#5a4632", cx, 0.74, 0.12 - cx * 0.3, 0.3);
    }
    return g;
  },
  hempMat: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0.03, z, o.ry ?? 0), s = o.s ?? 1;
    box(g, 2.2 * s, 0.045, 1.5 * s, texMat("silk", TEX.silk(), 3, 2), 0, 0, 0, 0, true);
    box(g, 2.3 * s, 0.03, 1.6 * s, "#2e4057", 0, -0.015, 0);
    const curl = box(g, 0.42 * s, 0.04, 0.42 * s, texMat("silk", TEX.silk()), 0.95 * s, 0.06, 0.58 * s, 0.4);
    curl.rotation.set(-0.5, 0.4, 0.25);
    return g;
  },
  gnomon: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    box(g, 1.1, 0.22, 2.4, texMat("paving", TEX.paving()), 0, 0, 0.5, 0, true); // shadow scale
    for (let i = 0; i < 7; i++) box(g, 0.8, 0.03, 0.05, "#4a4038", 0, 0.22, -0.3 + i * 0.32);
    box(g, 0.42, 2.3, 0.42, texMat("paving", TEX.paving(), 1, 2), 0, 0.22, -0.55, 0, true);
    cone(g, 0.16, 0.42, "#c99a4e", 0, 2.52, -0.55, 4, true).rotation.y = Math.PI / 4; // bronze tip
    const shadow = box(g, 0.34, 0.025, 1.7, basic("#3a3648", 0.42), 0.08, 0.235, 0.45);
    shadow.castShadow = false; shadow.rotation.y = 0.06;
    return g;
  },
  marketStall: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 31);
    const c1 = o.c ?? "#d9c7a7";
    for (const [lx, lz, lh] of [[-1.25, 0.75, 2.35], [1.25, 0.75, 2.5], [-1.25, -0.75, 2.75], [1.25, -0.75, 2.9]] as const)
      cyl(g, 0.05, 0.06, lh, "#a8905e", lx, 0, lz, 8);
    const awning = box(g, 3.0, 0.07, 2.0,
      texMat(`awning${c1}`, TEX.awning(c1, "#e8dfce"), 2, 1), 0, 2.62, 0, 0, true);
    awning.rotation.x = 0.21;
    awning.rotation.z = (r() - 0.5) * 0.05;
    const wood = texMat("timber", TEX.timber());
    box(g, 2.6, 0.13, 1.15, wood, 0, 0.84, 0.18, 0, true); // counter ~0.9m
    for (const [lx, lz] of [[-1.18, -0.28], [1.18, -0.28], [-1.18, 0.62], [1.18, 0.62]] as const)
      box(g, 0.12, 0.84, 0.12, wood, lx, 0, lz);
    box(g, 2.4, 0.09, 0.9, wood, 0, 0.2, 0.15);
    A.flags.push({ g: awning as unknown as THREE.Group, phase: (o.seed ?? 1) * 1.53, amp: 0.012 });
    return g;
  },
  grainStall: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 37);
    const grains: [number, string, string][] = [[-0.85, "#e3b341", "#8a7a52"], [0, "#e8dcc0", "#7d6c4e"], [0.85, "#6a563e", "#6b5e4a"]];
    grains.forEach(([cx, grainC, sackC]) => {
      const sack = ball(g, 0.44, sackC, cx, 0.42, 0, 1.02, 1, 0.92);
      sack.rotation.y = r() * 3;
      torus(g, 0.34, 0.05, "#5e5240", cx, 0.82, 0, Math.PI / 2);
      ball(g, 0.32, grainC, cx, 0.86, 0, 0.42); // heaped grain
      for (let i = 0; i < 12; i++)
        ball(g, 0.028, grainC, cx + (r() - 0.5) * 0.45, 0.98 + r() * 0.05, (r() - 0.5) * 0.45, 0.7);
    });
    box(g, 0.52, 0.34, 0.52, texMat("timber", TEX.timber()), 0.15, 0.95, 0.62, 0.15, true); // dou measure
    torus(g, 0.3, 0.028, "#4a4038", 0.15, 1.18, 0.62, Math.PI / 2, 0, 0.15);
    tube(g, [-0.35, 1.0, 0.55], [-0.05, 1.22, 0.5], 0.028, "#8a6238"); // scoop
    cyl(g, 0.11, 0.08, 0.09, "#a8905e", -0.42, 0.96, 0.56, 10, true);
    ball(g, 0.09, "#e3b341", -0.42, 1.06, 0.56, 0.5);
    return g;
  },
  steelyard: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0.95, z, o.ry ?? 0);
    cyl(g, 0.035, 0.045, 0.55, "#6e4a2f", 0, 0, 0, 8);
    const beam = grp(g, 0, 0.58, 0);
    const bar = cyl(beam, 0.022, 0.022, 1.25, "#8a6238", 0.12, 0, 0, 8);
    bar.rotation.z = Math.PI / 2;
    for (let i = 0; i < 7; i++) ball(beam, 0.016, "#3a2c22", -0.3 + i * 0.14, 0.028, 0);
    tube(beam, [-0.48, 0, 0], [-0.48, -0.34, 0], 0.012, "#a8905e");
    cyl(beam, 0.17, 0.12, 0.07, "#a87a3a", -0.48, -0.42, 0, 12, true); // pan
    ball(beam, 0.13, "#e3b341", -0.48, -0.34, 0, 0.5);
    tube(beam, [0.42, 0, 0], [0.42, -0.3, 0], 0.012, "#a8905e");
    cyl(beam, 0.07, 0.09, 0.16, "#6f5c34", 0.42, -0.46, 0, 10, true); // bronze weight
    A.mirrors.push({ g: beam, phase: (o.seed ?? 8) * 1.31 });
    return g;
  },
  clothBolts: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const wood = texMat("timber", TEX.timber());
    box(g, 2.4, 0.12, 0.7, wood, 0, 0.78, 0, 0, true);
    for (const sx of [-1.05, 1.05]) box(g, 0.12, 1.9, 0.6, wood, sx, 0, 0);
    box(g, 2.4, 0.1, 0.6, wood, 0, 1.82, 0);
    const cols = ["#2e4057", "#8c4a3a", "#d9c7a7", "#5e6b5a", "#c9a44c", "#7a3a4e"];
    cols.forEach((c, i) => {
      const bx = -0.95 + i * 0.38;
      const bolt = cyl(g, 0.14, 0.14, 1.55, c, bx, 0.9, 0.08, 12, true);
      bolt.rotation.z = 0.1;
      torus(g, 0.145, 0.022, "#e8dfce", bx - 0.08, 1.55, 0.08, Math.PI / 2);
      const roll = cyl(g, 0.11, 0.11, 0.62, cols[(i + 2) % 6], bx, 1.92, 0, 11);
      roll.rotation.x = Math.PI / 2;
    });
    const drape = grp(g, 0.72, 1.78, 0.38);
    const cloth = mesh(drape, geo("drapeCloth", () => new THREE.PlaneGeometry(0.62, 1.05, 1, 5)),
      twoTone(new THREE.MeshLambertMaterial({ color: new THREE.Color("#2e4057"), side: THREE.DoubleSide })),
      0, -0.52, 0);
    cloth.rotation.x = 0.08;
    A.flags.push({ g: drape, phase: (o.seed ?? 9) * 1.7, amp: 0.09 });
    return g;
  },
  potteryStack: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 41);
    const cols = ["#8a8d90", "#7d7a72", "#98917f", "#6f7a72"];
    for (let i = 0; i < 5; i++) { // stacked jars
      const cx = -0.85 + (i % 3) * 0.55, cy = Math.floor(i / 3) * 0.62;
      ball(g, 0.3, cols[i % 4], cx, 0.34 + cy, (r() - 0.5) * 0.16, 1.12);
      cyl(g, 0.14, 0.19, 0.24, cols[i % 4], cx, 0.62 + cy, 0, 11, true);
      torus(g, 0.18, 0.03, "#5e5a52", cx, 0.86 + cy, 0, Math.PI / 2);
    }
    for (let stack = 0; stack < 3; stack++) // bowl stacks, one bowl ticking at edge
      for (let i = 0; i < 5; i++) {
        const bowl = cyl(g, 0.2 - i * 0.008, 0.11, 0.11, cols[(stack + i) % 4],
          0.55 + stack * 0.46, 0.05 + i * 0.085, 0.28 - stack * 0.24, 13, i === 4);
        if (stack === 2 && i === 4) bowl.position.x += 0.035;
      }
    for (let i = 0; i < 6; i++) { // roof tiles for sale, leaning
      const tile = box(g, 0.34, 0.62, 0.06, "#6e7276", -0.95 + i * 0.16, 0.02, 0.62, 0.1, true);
      tile.rotation.x = -0.42;
    }
    for (let i = 0; i < 10; i++) // straw packing
      tube(g, [(r() - 0.5) * 1.8, 0.04, 0.5 + r() * 0.3], [(r() - 0.5) * 1.8, 0.07, 0.75 + r() * 0.2], 0.014, "#d8b878");
    return g;
  },
  metalWare: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const wood = texMat("timber", TEX.timber());
    box(g, 2.4, 0.12, 0.85, wood, 0, 0.82, 0.1, 0, true);
    for (const sx of [-1.1, 1.1]) box(g, 0.12, 2.2, 0.12, wood, sx, 0, -0.25);
    const beam = cyl(g, 0.045, 0.045, 2.4, "#6e4a2f", 0, 2.16, -0.25, 8);
    beam.rotation.z = Math.PI / 2;
    for (let i = 0; i < 4; i++) { // hung mirrors sway (tremor beat)
      const mx = -0.85 + i * 0.55;
      const hang = grp(g, mx, 2.16, -0.22);
      tube(hang, [0, 0, 0], [0, -0.42, 0], 0.012, "#a8905e");
      const disc = cyl(hang, 0.19, 0.19, 0.035, "#d9c28a", 0, -0.62, 0, 18, true);
      disc.rotation.x = Math.PI / 2;
      ball(hang, 0.145, basic("#f6ecd2", 0.9), 0, -0.62, 0.025, 1, 1, 0.18).castShadow = false;
      A.mirrors.push({ g: hang, phase: i * 1.37 + (o.seed ?? 1) });
    }
    for (let i = 0; i < 5; i++) { // knives + ploughshares on counter
      const kx = -0.9 + i * 0.42;
      const blade = box(g, 0.34, 0.07, 0.025, "#c8ccd2", kx, 0.95, 0.28, (i - 2) * 0.14, true);
      blade.rotation.z = 0.05;
      box(g, 0.16, 0.055, 0.05, "#5a4632", kx - 0.24, 0.95, 0.28, (i - 2) * 0.14);
    }
    for (let i = 0; i < 3; i++) {
      const share = cone(g, 0.17, 0.44, "#6e7276", 0.55 + i * 0.34, 0.94, -0.08, 4, true);
      share.rotation.set(Math.PI / 2, 0, 0.4); share.scale.z = 0.32;
    }
    cyl(g, 0.16, 0.2, 0.3, "#8a5f2c", -1.0, 0.94, -0.12, 11, true); // lamp stand base
    return g;
  },
  wineJars: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 43);
    [[-0.75, 0, 1.05], [0, 0.18, 1.2], [0.78, -0.05, 0.95], [0.35, 0.72, 0.8]].forEach(([cx, cz, s]) => {
      ball(g, 0.46 * s, "#5e5248", cx, 0.5 * s, cz, 1.12);
      cyl(g, 0.22 * s, 0.3 * s, 0.3 * s, "#5e5248", cx, 0.92 * s, cz, 13, true);
      cyl(g, 0.27 * s, 0.27 * s, 0.1 * s, "#b03a2e", cx, 1.2 * s, cz, 13, true); // vermilion seal cloth
      torus(g, 0.27 * s, 0.03 * s, "#8a6f42", cx, 1.16 * s, cz, Math.PI / 2);
      box(g, 0.2 * s, 0.3 * s, 0.03, "#e8dfce", cx, 0.72 * s, cz + 0.46 * s, (r() - 0.5) * 0.2, true); // tag
    });
    tube(g, [1.05, 0.7, 0.55], [1.4, 1.0, 0.66], 0.025, "#8a6238");
    cyl(g, 0.11, 0.08, 0.09, "#a87a3a", 1.02, 0.64, 0.54, 10, true);
    for (let i = 0; i < 3; i++) cyl(g, 0.085, 0.055, 0.11, "#7d8a72", -1.15 + i * 0.24, 0.02, 0.72, 10, true);
    return g;
  },
  vegStall: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 47);
    const greens = ["#5e8a4a", "#6fa054", "#4a7a42", "#8ab86a"];
    for (let b = 0; b < 4; b++) {
      const bx = -0.95 + b * 0.63;
      cyl(g, 0.3, 0.22, 0.34, "#a8905e", bx, 0.55, 0.1, 12, true);
      torus(g, 0.3, 0.03, "#8a6f42", bx, 0.89, 0.1, Math.PI / 2);
      for (let i = 0; i < 8; i++)
        ball(g, 0.1 + r() * 0.05, greens[Math.floor(r() * 4) % 4],
          bx + (r() - 0.5) * 0.36, 0.95 + r() * 0.14, 0.1 + (r() - 0.5) * 0.36, 0.8);
    }
    for (let i = 0; i < 5; i++) { // gourds
      ball(g, 0.15, "#c9b183", -0.8 + i * 0.4, 0.16, 0.68, 0.9, 1, 1.3);
      ball(g, 0.09, "#b89a68", -0.8 + i * 0.4, 0.34, 0.6, 0.9);
    }
    for (let sIdx = 0; sIdx < 3; sIdx++) { // garlic strings (normal breeze sway)
      const hang = grp(g, -0.7 + sIdx * 0.7, 2.05, 0.42);
      tube(hang, [0, 0, 0], [0, -0.95, 0], 0.014, "#a8905e");
      for (let i = 0; i < 6; i++) {
        ball(hang, 0.07, "#efe6d2", (i % 2 ? 0.07 : -0.07), -0.16 - i * 0.14, 0, 1.15);
        cone(hang, 0.03, 0.1, "#d8cbaa", (i % 2 ? 0.07 : -0.07), -0.05 - i * 0.14, 0, 6);
      }
      A.garlic.push({ g: hang, phase: sIdx * 1.9 + (o.seed ?? 1) });
    }
    for (let i = 0; i < 4; i++) // dried herb bundles
      cone(g, 0.11, 0.42, "#7d8a5e", 0.95, 1.15 - i * 0.05, -0.3 + i * 0.2, 8).rotation.x = Math.PI;
    return g;
  },
  foodStall: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const wood = texMat("timber", TEX.timber());
    box(g, 1.7, 0.13, 0.95, wood, 0, 0.8, 0.1, 0, true);
    for (const [lx, lz] of [[-0.75, -0.28], [0.75, -0.28], [-0.75, 0.48], [0.75, 0.48]] as const)
      box(g, 0.12, 0.8, 0.12, wood, lx, 0, lz);
    cyl(g, 0.34, 0.38, 0.3, "#7d6a52", -0.45, 0.93, 0.05, 13, true); // chopping block
    const cleaver = box(g, 0.3, 0.18, 0.03, "#c8ccd2", -0.4, 1.24, 0.08, 0.3, true);
    cleaver.rotation.z = 0.35;
    box(g, 0.18, 0.05, 0.05, "#5a4632", -0.58, 1.32, 0.08, 0.3);
    for (let i = 0; i < 3; i++) { // steamer baskets stacked
      cyl(g, 0.36, 0.33, 0.2, "#c9b183", 0.42, 0.93 + i * 0.21, 0.02, 15, true);
      torus(g, 0.355, 0.025, "#a8905e", 0.42, 1.12 + i * 0.21, 0.02, Math.PI / 2);
    }
    cone(g, 0.34, 0.2, "#b89a68", 0.42, 1.56, 0.02, 15, true);
    const steam = grp(g, 0.42, 1.78, 0.02);
    for (let i = 0; i < 5; i++) {
      const puff = ball(steam, 0.11 + i * 0.055, basic("#f2f4f2", 0.34 - i * 0.05),
        Math.sin(i * 1.5) * 0.09 + i * 0.05, i * 0.27, 0, 1.3);
      puff.castShadow = false;
    }
    A.steam.push({ g: steam, phase: (o.seed ?? 5) * 1.2 });
    for (let i = 0; i < 3; i++) { // hanging cured meat
      const mx = -0.65 + i * 0.42;
      tube(g, [mx, 2.0, -0.32], [mx, 1.72, -0.32], 0.013, "#a8905e");
      const meat = ball(g, 0.15, "#9a4a3c", mx, 1.5, -0.32, 1.45, 0.85, 0.7);
      meat.rotation.z = 0.12;
      ball(g, 0.1, "#b86a52", mx + 0.05, 1.42, -0.28, 1.3, 0.7, 0.6);
    }
    return g;
  },
  oxCart: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const wood = texMat("timber", TEX.timber());
    box(g, 2.7, 0.15, 1.5, wood, 0, 1.02, 0, 0, true);
    for (const sz of [-0.72, 0.72]) {
      box(g, 2.7, 0.55, 0.08, texMat("bamboo", TEX.bamboo(), 3, 1), 0, 1.17, sz);
      for (let i = 0; i < 6; i++) box(g, 0.09, 0.62, 0.1, wood, -1.25 + i * 0.5, 1.14, sz);
    }
    for (const sz of [-0.86, 0.86]) {
      const wheel = grp(g, -0.25, 0.78, sz);
      torus(wheel, 0.76, 0.065, "#5a4632", 0, 0, 0);
      torus(wheel, 0.79, 0.03, "#4a4038", 0, 0, 0);
      cyl(wheel, 0.16, 0.16, 0.2, "#6e4a2f", 0, -0.1, 0, 11).rotation.x = Math.PI / 2;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        tube(wheel, [0, 0, 0], [Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0], 0.036, "#7a5a38");
      }
    }
    tube(g, [1.3, 1.05, -0.5], [2.6, 0.18, -0.58], 0.055, "#6e4a2f"); // shafts down
    tube(g, [1.3, 1.05, 0.5], [2.6, 0.18, 0.58], 0.055, "#6e4a2f");
    tube(g, [2.55, 0.2, -0.58], [2.55, 0.2, 0.58], 0.045, "#6e4a2f");
    // firewood load
    const logs: Inst[] = [];
    const r = rngOf(o.seed ?? 53);
    for (let i = 0; i < 26; i++)
      logs.push({ x: -1.05 + (i % 7) * 0.34, y: 1.32 + Math.floor(i / 14) * 0.3, z: -0.42 + (Math.floor(i / 7) % 2) * 0.8,
        s: 0.9 + r() * 0.25, rx: Math.PI / 2, c: ["#7a5a38", "#8a6a44", "#6a4e30"][i % 3] });
    instanced(g, geo("firewoodLog", () => new THREE.CylinderGeometry(0.11, 0.12, 1.15, 9)), mat("#ffffff"), logs);
    tube(g, [-1.2, 1.75, -0.6], [1.2, 1.8, 0.6], 0.025, "#a8905e"); // rope lashing
    tube(g, [-1.2, 1.8, 0.6], [1.2, 1.75, -0.6], 0.025, "#a8905e");
    // dog territory under cart: bone + overturned bowl + shade patch
    const shade = cyl(g, 1.5, 1.6, 0.03, "#8a7358", 0, 0.015, 0, 16);
    shade.castShadow = false;
    tube(g, [0.5, 0.07, 0.95], [0.82, 0.07, 1.05], 0.035, "#e8dfce");
    ball(g, 0.06, "#e8dfce", 0.48, 0.08, 0.93); ball(g, 0.06, "#e8dfce", 0.84, 0.08, 1.07);
    cyl(g, 0.16, 0.2, 0.11, "#8a8d90", 1.15, 0.02, 0.9, 12, true).rotation.z = 0.5;
    return g;
  },
  barrow: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const wood = texMat("timber", TEX.timber());
    box(g, 1.6, 0.11, 0.95, wood, 0, 0.72, 0, 0, true);
    const wheel = grp(g, 0.55, 0.42, 0);
    torus(wheel, 0.4, 0.05, "#5a4632", 0, 0, 0);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      tube(wheel, [0, 0, 0], [Math.cos(a) * 0.37, Math.sin(a) * 0.37, 0], 0.03, "#7a5a38");
    }
    for (const sz of [-0.42, 0.42]) {
      tube(g, [-0.75, 0.72, sz], [-1.45, 0.95, sz * 1.12], 0.04, "#6e4a2f"); // handles
      box(g, 0.1, 0.62, 0.1, wood, -0.62, 0.08, sz);
      box(g, 1.6, 0.4, 0.07, texMat("bamboo", TEX.bamboo(), 2, 1), 0, 0.83, sz * 1.12);
    }
    ball(g, 0.42, "#8a7a52", -0.35, 1.05, 0, 0.9, 1.15, 1); // sacks
    ball(g, 0.38, "#7d6c4e", 0.42, 1.02, 0.08, 0.88, 1.1, 0.95);
    torus(g, 0.3, 0.035, "#5e5240", -0.35, 1.38, 0, Math.PI / 2);
    return g;
  },
  coinTray: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0.92, z, o.ry ?? 0), r = rngOf(o.seed ?? 59);
    cyl(g, 0.3, 0.24, 0.07, "#6e4a2f", 0, 0, 0, 14, true);
    const coins: Inst[] = [];
    for (let i = 0; i < 34; i++)
      coins.push({ x: (r() - 0.5) * 0.42, y: 0.085 + r() * 0.05, z: (r() - 0.5) * 0.42,
        s: 0.85 + r() * 0.3, ry: r() * 3 });
    instanced(g, geo("wuzhuCoin", () => new THREE.CylinderGeometry(0.045, 0.045, 0.012, 12)),
      mat("#c99a4e"), coins);
    // coin string draped over tray edge (square-hole coins on cord)
    for (let i = 0; i < 9; i++) {
      const cx = 0.3 + i * 0.045, cy = 0.06 - Math.sin(i * 0.55) * 0.16;
      const coin = cyl(g, 0.045, 0.045, 0.012, "#d9a854", cx, cy, 0.14, 12);
      coin.rotation.x = Math.PI / 2 - 0.3;
      box(g, 0.028, 0.028, 0.02, "#4a3428", cx, cy + 0.006, 0.145); // square hole read
    }
    return g;
  },
  waterStation: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    ball(g, 0.62, "#5e5248", 0, 0.66, 0, 1.12);
    cyl(g, 0.34, 0.44, 0.36, "#5e5248", 0, 1.22, 0, 15, true);
    torus(g, 0.4, 0.045, "#4a4038", 0, 1.58, 0, Math.PI / 2);
    const waterMat = basic("#7fb8c8", 0.94);
    const surf = cyl(g, 0.36, 0.36, 0.03, waterMat, 0, 1.56, 0, 18);
    surf.castShadow = false;
    A.waterMats.push(waterMat);
    const ripple = grp(g, 0.08, 1.585, 0.05);
    for (let i = 0; i < 3; i++) {
      const ring = torus(ripple, 0.07 + i * 0.07, 0.008, basic("#eaf6fa", 0), 0, 0, 0, Math.PI / 2);
      ring.castShadow = false;
    }
    A.ripples.push({ g: ripple, kind: "water" });
    tube(g, [0.36, 1.55, 0.2], [0.72, 1.05, 0.42], 0.014, "#a8905e"); // dipper cord
    cyl(g, 0.13, 0.1, 0.11, "#a8905e", 0.74, 0.95, 0.44, 11, true);
    const wet = cyl(g, 1.05, 1.18, 0.04, "#6a563e", 0, 0.015, 0.25, 18);
    wet.castShadow = false;
    ball(g, 0.4, "#8fc0cc", 0.55, 0.045, 0.75, 0.12, 1.3, 0.9).castShadow = false; // spilled sheen
    return g;
  },
  noticeBoard: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 61);
    const wood = texMat("timber", TEX.timber());
    for (const sx of [-0.95, 0.95]) box(g, 0.14, 2.5, 0.14, wood, sx, 0, -0.12);
    box(g, 2.25, 1.65, 0.1, wood, 0, 0.72, 0, 0, true);
    const roof = box(g, 2.5, 0.1, 0.62, texMat("rooftile", TEX.roofTile(), 2, 1), 0, 2.42, 0.05, 0, true);
    roof.rotation.x = 0.18;
    // posted notices: cream sheets, ink columns, vermilion seals, curled corner
    for (let i = 0; i < 6; i++) {
      const nx = -0.78 + (i % 3) * 0.72, ny = 1.62 - Math.floor(i / 3) * 0.72;
      const sheet = box(g, 0.58, 0.62, 0.025, i === 0 ? "#efe2c4" : "#e6d9bc", nx, ny - 0.31, 0.07, (r() - 0.5) * 0.07, true);
      sheet.rotation.z = (r() - 0.5) * 0.05;
      for (let col = 0; col < 3; col++)
        box(g, 0.035, 0.42, 0.012, "#3a3630", nx - 0.16 + col * 0.105, ny - 0.28, 0.09);
      box(g, 0.11, 0.11, 0.014, "#b03a2e", nx + 0.17, ny - 0.52, 0.09);
    }
    const curl = box(g, 0.2, 0.2, 0.02, "#efe2c4", 0.92, 0.78, 0.12, 0.4);
    curl.rotation.set(-0.6, 0.3, 0.2);
    return g;
  },
  birdcages: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 2.5, z, o.ry ?? 0);
    for (let c = 0; c < 2; c++) {
      const hang = grp(g, (c - 0.5) * 0.95, 0, c * 0.22);
      tube(hang, [0, 0, 0], [0, -0.34, 0], 0.013, "#8a6f42");
      cyl(hang, 0.3, 0.34, 0.07, "#a8905e", 0, -1.06, 0, 14, true);
      cone(hang, 0.32, 0.3, "#b89a68", 0, -0.52, 0, 14, true);
      const bars: Inst[] = [];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        bars.push({ x: Math.sin(a) * 0.31, y: -0.8, z: Math.cos(a) * 0.31 });
      }
      instanced(hang, geo("cageBar", () => new THREE.CylinderGeometry(0.011, 0.011, 0.56, 5)),
        mat("#c9b183"), bars);
      torus(hang, 0.315, 0.018, "#a8905e", 0, -0.8, 0, Math.PI / 2);
      // songbird inside
      const bird = grp(hang, 0.05, -0.88, 0);
      ball(bird, 0.09, c ? "#7d9ab8" : "#c9a44c", 0, 0.09, 0, 1, 0.9, 1.25);
      ball(bird, 0.06, c ? "#5e7a9a" : "#a87a3a", 0, 0.19, 0.07);
      cone(bird, 0.025, 0.09, "#4a4038", 0, 0.18, 0.16, 6).rotation.x = Math.PI / 2;
      const tail = cone(bird, 0.045, 0.2, "#5a4632", 0, 0.08, -0.16, 6);
      tail.rotation.x = -1.1; tail.scale.z = 0.4;
      tube(hang, [-0.24, -0.9, 0], [0.24, -0.9, 0], 0.018, "#8a6f42"); // perch
      A.garlic.push({ g: hang, phase: c * 2.3 + (o.seed ?? 2) });
    }
    return g;
  },
  carryingPoles: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    for (let sIdx = 0; sIdx < 2; sIdx++) {
      const set = grp(g, sIdx * 0.85 - 0.4, 0, sIdx * 0.4, sIdx * 0.7);
      const pole = cyl(set, 0.035, 0.035, 2.3, "#b89a68", 0, 0.62, 0, 8);
      pole.rotation.z = Math.PI / 2 - 0.09;
      ball(set, 0.09, "#a8905e", 0, 0.64, 0, 0.7, 1.6, 1); // shoulder polish pad
      for (const sx of [-1, 1]) {
        tube(set, [sx * 1.05, 0.68 + sx * 0.1, 0], [sx * 1.05, 0.34, 0], 0.014, "#8a6f42");
        cyl(set, 0.34, 0.25, 0.36, "#a8905e", sx * 1.05, 0, 0, 12, true);
        torus(set, 0.34, 0.03, "#8a6f42", sx * 1.05, 0.36, 0, Math.PI / 2);
        ball(set, 0.27, sIdx ? "#e3b341" : "#6fa054", sx * 1.05, 0.4, 0, 0.45);
      }
      box(set, 0.14, 0.62, 0.14, "#6e4a2f", -0.15, 0, 0.3); // resting stand
    }
    return g;
  },
  hatStall: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    box(g, 1.9, 0.11, 0.9, texMat("timber", TEX.timber()), 0, 0.72, 0, 0, true);
    for (const [lx, lz] of [[-0.85, -0.34], [0.85, -0.34], [-0.85, 0.34], [0.85, 0.34]] as const)
      box(g, 0.11, 0.72, 0.11, "#6e4a2f", lx, 0, lz);
    for (let stack = 0; stack < 3; stack++)
      for (let i = 0; i < 4; i++)
        cone(g, 0.34 - i * 0.015, 0.2, ["#d8b878", "#c9a86a", "#e3c88a"][stack],
          -0.62 + stack * 0.6, 0.83 + i * 0.11, 0.05, 14, i === 3);
    for (let i = 0; i < 4; i++) { // folded oil-paper umbrellas leaning
      const umb = grp(g, 0.78, 0, 0.42 + i * 0.13, i * 0.2);
      umb.rotation.z = 0.32;
      cyl(umb, 0.022, 0.022, 1.25, "#6e4a2f", 0, 0, 0, 7);
      cone(umb, 0.11, 0.85, ["#c9a86a", "#a8b89a", "#c98a6a", "#d8cbaa"][i], 0, 0.42, 0, 10, true);
    }
    for (let i = 0; i < 5; i++) // straw sandals row
      box(g, 0.13, 0.035, 0.34, "#d8b878", -0.75 + i * 0.3, 0.02, 0.68, (i - 2) * 0.14, true);
    return g;
  },
  milestone: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1;
    box(g, 0.85 * s, 0.24 * s, 0.6 * s, texMat("paving", TEX.paving()), 0, 0, 0, 0, true);
    const stele = box(g, 0.62 * s, 1.5 * s, 0.3 * s, texMat("paving", TEX.paving(), 1, 2), 0, 0.24 * s, 0, 0, true);
    stele.rotation.z = 0.02;
    ball(g, 0.31 * s, "#9a958a", 0, 1.74 * s, 0, 0.55, 1, 0.5);
    ball(g, 0.14 * s, "#6f7a5e", -0.22 * s, 0.5 * s, 0.16 * s, 0.6); // lichen
    ball(g, 0.1 * s, "#7d8a6a", 0.2 * s, 1.25 * s, 0.16 * s, 0.6);
    return g;
  },
  relayPennant: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1;
    cyl(g, 0.07 * s, 0.1 * s, 4.4 * s, "#5a4632", 0, 0, 0, 9);
    cyl(g, 0.36 * s, 0.44 * s, 0.36 * s, "#8a8578", 0, 0, 0, 10, true);
    ball(g, 0.12 * s, "#c9a44c", 0, 4.52 * s, 0);
    const flag = grp(g, 0, 4.32 * s, 0);
    const tex = paintTex("pennant:yi", 384, 256, (c) => {
      c.fillStyle = "#2e4057"; c.fillRect(0, 0, 384, 256);
      c.strokeStyle = "#e8dfce"; c.lineWidth = 10;
      c.beginPath(); c.moveTo(8, 8); c.lineTo(376, 8); c.lineTo(376, 248); c.lineTo(8, 248); c.closePath(); c.stroke();
      c.fillStyle = "#f2e9d2"; c.textAlign = "center"; c.textBaseline = "middle";
      c.font = `bold 150px "Noto Serif CJK SC", serif`;
      c.fillText("驛", 150, 128);
      c.font = "bold 44px Georgia, serif";
      c.fillText("RELAY", 282, 128);
    });
    const cloth = mesh(flag, geo("pennantCloth", () => new THREE.PlaneGeometry(1.65, 1.1, 6, 1)),
      twoTone(new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide })),
      0.85 * s, -0.58 * s, 0);
    cloth.scale.set(s, s, s);
    A.flags.push({ g: flag, phase: (o.seed ?? 3) * 2.6, amp: 0.42 });
    return g;
  },
  horseTrough: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    box(g, 2.2, 0.58, 0.8, texMat("paving", TEX.paving(), 2, 1), 0, 0.06, 0, 0, true);
    box(g, 2.3, 0.12, 0.9, "#8a8578", 0, 0.6, 0, 0, true);
    const waterMat = basic("#7fb8c8", 0.94);
    const surf = box(g, 2.0, 0.04, 0.62, waterMat, 0, 0.68, 0);
    surf.castShadow = false;
    A.waterMats.push(waterMat);
    const ripple = grp(g, -0.55, 0.72, 0);
    for (let i = 0; i < 3; i++) {
      const ring = torus(ripple, 0.08 + i * 0.07, 0.008, basic("#eaf6fa", 0), 0, 0, 0, Math.PI / 2);
      ring.castShadow = false; ring.scale.set(1.6, 1, 1);
    }
    A.ripples.push({ g: ripple, kind: "trough" });
    for (const sx of [-1.25, 1.25]) cyl(g, 0.06, 0.07, 1.25, "#5a4632", sx, 0, -0.62, 8);
    const rail = cyl(g, 0.045, 0.045, 2.6, "#6e4a2f", 0, 1.18, -0.62, 8);
    rail.rotation.z = Math.PI / 2;
    for (let i = 0; i < 3; i++) // rope halters on rail
      torus(g, 0.17, 0.025, "#a8905e", -0.8 + i * 0.8, 0.98, -0.6, 0.15);
    const wet = cyl(g, 1.5, 1.62, 0.035, "#7a6448", 0, 0.015, 0.3, 16);
    wet.castShadow = false;
    return g;
  },
  guardPost: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    for (const [lx, lz] of [[-1.15, 0.6], [1.15, 0.6], [-1.15, -0.6], [1.15, -0.6]] as const)
      cyl(g, 0.07, 0.08, 2.5, "#5a4632", lx, 0, lz, 9);
    tiledRoof(g, 3.0, 2.0, 0.62, 2.5, 0);
    box(g, 2.5, 1.5, 0.14, texMat("rammed", TEX.rammed(), 2, 1), 0, 0, -0.68, 0, true);
    // spear rack + shields
    box(g, 1.15, 0.12, 0.34, texMat("timber", TEX.timber()), -0.62, 0, 0.28, 0, true);
    for (let i = 0; i < 4; i++) {
      const sx = -1.05 + i * 0.29;
      cyl(g, 0.03, 0.035, 2.35, "#6e4a2f", sx, 0.1, 0.3, 8);
      cone(g, 0.07, 0.42, "#c8ccd2", sx, 2.45, 0.3, 4, true).scale.z = 0.3;
      cone(g, 0.05, 0.26, "#b03a2e", sx, 2.12, 0.3, 7).rotation.x = Math.PI;
    }
    for (let i = 0; i < 2; i++) {
      const shield = box(g, 0.55, 0.85, 0.07, i ? "#7a3a34" : "#44586e", 0.42 + i * 0.62, 0.06, 0.42, (i - 0.5) * 0.16, true);
      shield.rotation.x = -0.16;
      ball(g, 0.09, "#c9a44c", 0.42 + i * 0.62, 0.52, 0.48, 1, 1, 0.5);
    }
    // vermilion drum on stand + bench + brazier
    cyl(g, 0.42, 0.42, 0.52, "#a63a2a", 0.95, 0.62, -0.25, 16, true).rotation.x = Math.PI / 2;
    for (const sx of [0.68, 1.22]) box(g, 0.1, 0.62, 0.4, "#5a4632", sx, 0, -0.25);
    ball(g, 0.36, "#e8dfce", 0.95, 0.88, 0.03, 1, 1, 0.22);
    box(g, 1.5, 0.11, 0.42, texMat("timber", TEX.timber()), -0.35, 0.44, -0.35, 0, true);
    const brazier = grp(g, 1.35, 0, 0.55);
    cyl(brazier, 0.16, 0.3, 0.72, "#5a4632", 0, 0, 0, 10);
    cyl(brazier, 0.42, 0.26, 0.28, "#8a5a2e", 0, 0.72, 0, 13, true);
    const flame = grp(brazier, 0, 1.0, 0);
    cone(flame, 0.24, 0.58, basic("#f07818", 0.92), 0, 0, 0, 10).castShadow = false;
    cone(flame, 0.14, 0.42, basic("#f7c948", 0.95), 0.04, 0.06, 0, 9).castShadow = false;
    A.flames.push({ g: flame, phase: (o.seed ?? 7) * 1.8 });
    return g;
  },
  scarecrow: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    cyl(g, 0.045, 0.055, 2.15, "#8a6238", 0, 0, 0, 8);
    const arms = cyl(g, 0.035, 0.035, 1.65, "#a8905e", 0, 1.72, 0, 8);
    arms.rotation.z = Math.PI / 2 - 0.08;
    const cloak = grp(g, 0, 1.78, 0);
    const cloth = cone(cloak, 0.52, 1.25, "#9a8a68", 0, -1.22, 0, 11, true);
    cloth.rotation.x = Math.PI;
    cloth.scale.z = 0.62;
    for (const sx of [-1, 1]) {
      const sleeve = cone(cloak, 0.16, 0.78, "#8a7a5c", sx * 0.62, -0.34, 0, 8);
      sleeve.rotation.z = sx * 1.25;
      for (let i = 0; i < 4; i++)
        tube(cloak, [sx * 0.92, -0.12, 0], [sx * (1.02 + i * 0.03), -0.34 - i * 0.04, (i - 1.5) * 0.05], 0.014, "#d8b878");
    }
    cone(g, 0.34, 0.24, "#d8b878", 0, 1.98, 0, 13, true); // straw hat
    ball(g, 0.16, "#c9b183", 0, 1.9, 0, 0.95);
    A.flags.push({ g: cloak, phase: (o.seed ?? 11) * 1.4, amp: 0.07 });
    return g;
  },
  farmerHut: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1;
    box(g, 2.9 * s, 1.95 * s, 2.2 * s, texMat("rammed", TEX.rammed(), 2, 1), 0, 0, 0, 0, true);
    const thatch = cone(g, 2.35 * s, 1.35 * s, "#b89a5e", 0, 1.95 * s, 0, 4, true);
    thatch.rotation.y = Math.PI / 4;
    thatch.scale.set(1.18, 1, 0.92);
    box(g, 0.78 * s, 1.5 * s, 0.1, "#4a3828", -0.55 * s, 0, 1.12 * s, 0, true); // door
    box(g, 0.72 * s, 0.72 * s, 0.09, texMat("lattice", TEX.lattice()), 0.72 * s, 1.0 * s, 1.12 * s, 0, true);
    // haystack + firewood pile
    cone(g, 0.85 * s, 1.6 * s, "#d8b878", 2.15 * s, 0, 0.5 * s, 13, true);
    ball(g, 0.55 * s, "#e3c88a", 2.15 * s, 0.55 * s, 0.5 * s, 0.8);
    const logs: Inst[] = [];
    for (let i = 0; i < 14; i++)
      logs.push({ x: (-2.0 + (i % 5) * 0.26) * s, y: (0.14 + Math.floor(i / 5) * 0.24) * s, z: 0.85 * s, s, rx: Math.PI / 2 });
    instanced(g, geo("hutLog", () => new THREE.CylinderGeometry(0.1, 0.11, 0.95, 8)), mat("#7a5a38"), logs);
    const smoke = grp(g, 0.5 * s, 3.15 * s, 0);
    for (let i = 0; i < 5; i++) {
      const puff = ball(smoke, (0.13 + i * 0.07) * s, basic("#d8dcda", 0.32 - i * 0.045),
        i * 0.1 * s, i * 0.4 * s, 0, 1.15);
      puff.castShadow = false;
    }
    A.smoke.push({ g: smoke, phase: (o.seed ?? 12) * 1.1, h: 2.0 * s });
    return g;
  },
  brokenWheel: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const wheel = grp(g, 0, 0.34, 0);
    wheel.rotation.set(0.5, 0.3, 0.85);
    torus(wheel, 0.62, 0.055, "#6a563e", 0, 0, 0);
    torus(wheel, 0.65, 0.026, "#7a4a34", 0, 0, 0); // rusted iron tyre
    cyl(wheel, 0.14, 0.14, 0.18, "#5a4632", 0, -0.09, 0, 10).rotation.x = Math.PI / 2;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      if (i === 3) continue; // missing spoke
      tube(wheel, [0, 0, 0], [Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0], 0.032, "#7a5a38");
    }
    tube(g, [0.55, 0.1, 0.35], [1.45, 0.16, 0.62], 0.055, "#5a4632"); // discarded axle
    ball(g, 0.3, "#b08d5f", 0, 0.02, 0.1, 0.4, 1.5, 1.1); // half-buried earth
    return g;
  },
  beaconTower: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1;
    const tower = cyl(g, 1.5 * s, 2.0 * s, 5.2 * s, texMat("rammed", TEX.rammed(), 3, 3), 0, 0, 0, 4, true);
    tower.rotation.y = Math.PI / 4;
    box(g, 2.7 * s, 0.4 * s, 2.7 * s, "#8a8578", 0, 5.2 * s, 0, 0, true);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      box(g, 0.4 * s, 0.62 * s, 0.4 * s, "#9a8a72", Math.sin(a) * 1.12 * s, 5.6 * s, Math.cos(a) * 1.12 * s, a, true);
    }
    cyl(g, 0.62 * s, 0.42 * s, 0.85 * s, "#6e5638", 0, 5.6 * s, 0, 11, true); // unlit beacon basket
    torus(g, 0.6 * s, 0.05 * s, "#5a4632", 0, 6.45 * s, 0, Math.PI / 2);
    for (let i = 0; i < 6; i++) // ladder rungs up the face
      box(g, 0.55 * s, 0.07 * s, 0.09, "#6e4a2f", 0, (0.7 + i * 0.78) * s, (1.62 - i * 0.09) * s);
    box(g, 0.72 * s, 1.25 * s, 0.12, "#3a2c22", 0, 0, 1.72 * s, 0, true);
    return g;
  },
  deadTree: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1;
    tube(g, [0, 0, 0], [0.22 * s, 1.7 * s, 0], 0.19 * s, "#6a5a4a");
    tube(g, [0.22 * s, 1.7 * s, 0], [0.05 * s, 3.1 * s, 0.1 * s], 0.12 * s, "#756452");
    const branches: [V3, V3][] = [
      [[0.18, 2.2, 0], [-0.95, 3.15, 0.25]], [[0.12, 2.65, 0.05], [1.05, 3.5, -0.2]],
      [[0.05, 3.1, 0.1], [-0.35, 4.15, 0.3]], [[-0.45, 2.75, 0.15], [-1.25, 3.7, 0.45]],
      [[0.6, 3.1, -0.08], [1.35, 4.0, -0.35]],
    ];
    branches.forEach(([a, b]) =>
      tube(g, [a[0] * s, a[1] * s, a[2] * s], [b[0] * s, b[1] * s, b[2] * s], 0.055 * s, "#6a5a4a"));
    // magpie nest
    ball(g, 0.3 * s, "#7a6448", -0.55 * s, 3.05 * s, 0.22 * s, 0.62);
    torus(g, 0.26 * s, 0.05 * s, "#8a7350", -0.55 * s, 3.22 * s, 0.22 * s, Math.PI / 2);
    ball(g, 0.12 * s, "#2e3440", -0.5 * s, 3.34 * s, 0.24 * s, 0.9); // magpie
    ball(g, 0.08 * s, "#e8e8e2", -0.44 * s, 3.3 * s, 0.3 * s, 0.8);
    return g;
  },
  roadTree: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1, r = rngOf(o.seed ?? 67);
    cyl(g, 0.2 * s, 0.3 * s, 1.9 * s, "#6a5138", 0, 0, 0, 11, true);
    ball(g, 0.34 * s, "#7a5e40", 0, 1.95 * s, 0, 0.85); // pollard knob
    const crown = grp(g, 0, 2.05 * s, 0);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + r() * 0.4;
      tube(crown, [0, 0, 0], [Math.cos(a) * 0.85 * s, (0.75 + r() * 0.4) * s, Math.sin(a) * 0.85 * s], 0.05 * s, "#6a5138");
      const leaf = ball(crown, (0.62 + r() * 0.24) * s, i % 2 ? "#5e8a4a" : "#4a7a42",
        Math.cos(a) * 1.0 * s, (1.05 + r() * 0.45) * s, Math.sin(a) * 1.0 * s, 0.82);
      leaf.rotation.y = r() * 3;
    }
    ball(crown, 0.85 * s, "#679652", 0, 1.55 * s, 0, 0.85);
    A.pineCrowns.push({ g: crown, phase: (o.seed ?? 1) * 0.97 });
    return g;
  },
  cloud: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 13, z, o.ry ?? 0), s = o.s ?? 1, r = rngOf(o.seed ?? 71);
    for (let i = 0; i < 6; i++) {
      const puff = ball(g, (1.1 + r() * 0.9) * s, basic(i % 2 ? "#ffffff" : "#e6edf2", 0.92),
        (i - 2.5) * 1.25 * s, (r() - 0.5) * 0.7 * s, (r() - 0.5) * 1.1 * s, 0.52, 1.45, 1);
      puff.castShadow = false; puff.receiveShadow = false;
    }
    A.clouds.push({ g, x, phase: (o.seed ?? 1) * 1.73 });
    return g;
  },
  bird: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 10, z, o.ry ?? 0);
    ball(g, 0.16, "#3a4250", 0, 0, 0, 0.85, 1.5, 0.9);
    ball(g, 0.1, "#4a5464", 0.24, 0.06, 0);
    cone(g, 0.04, 0.18, "#c9a44c", 0.4, 0.04, 0, 6).rotation.z = -Math.PI / 2;
    for (const sz of [-1, 1]) {
      const wing = cone(g, 0.2, 0.85, "#4a5464", -0.02, 0.1, sz * 0.42, 6);
      wing.rotation.x = sz * 1.2; wing.scale.z = 0.22; wing.castShadow = false;
    }
    A.birds.push({ g, off: (o.seed ?? 1) * 19, y: o.y ?? 10 });
    return g;
  },
  grassTuft: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1, r = rngOf(o.seed ?? 73);
    const blades: Inst[] = [];
    for (let i = 0; i < 26; i++)
      blades.push({ x: (r() - 0.5) * 0.8 * s, y: 0.2 * s, z: (r() - 0.5) * 0.8 * s,
        s: s * (0.7 + r() * 0.7), ry: r() * 3, rz: (r() - 0.5) * 0.55,
        c: ["#6fa054", "#5e8a4a", "#8ab86a", "#c9b878"][Math.floor(r() * 4) % 4] });
    instanced(g, geo("grassBlade", () => new THREE.ConeGeometry(0.045, 0.46, 5)), mat("#ffffff"), blades);
    return g;
  },
  rockCluster: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1, r = rngOf(o.seed ?? 79);
    for (let i = 0; i < 5; i++) {
      const rock = ball(g, (0.2 + r() * 0.22) * s, ["#9a958a", "#8a8578", "#a89f8b"][i % 3],
        (r() - 0.5) * 0.9 * s, 0.12 * s, (r() - 0.5) * 0.7 * s, 0.68, 1.2, 1);
      rock.rotation.y = r() * 3;
    }
    ball(g, 0.14 * s, "#6f7a5e", 0.3 * s, 0.2 * s, 0.18 * s, 0.5); // moss cap
    return g;
  },
  milletPatch: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), r = rngOf(o.seed ?? 83);
    const stalks: Inst[] = [];
    for (let i = 0; i < 130; i++)
      stalks.push({ x: (r() - 0.5) * 5.6, y: 0.62, z: (r() - 0.5) * 3.4,
        s: 0.8 + r() * 0.55, ry: r() * 3, rz: (r() - 0.5) * 0.16,
        c: ["#c9b878", "#b8a86a", "#a8b86a"][Math.floor(r() * 3) % 3] });
    instanced(g, geo("milletStalk", () => new THREE.CylinderGeometry(0.016, 0.026, 1.3, 5)), mat("#ffffff"), stalks);
    const heads: Inst[] = stalks.slice(0, 90).map((t) => ({
      x: t.x, y: 1.32 * (t.s ?? 1), z: t.z, s: t.s, ry: t.ry, rz: 0.35,
      c: ["#e3b341", "#d8a838", "#c99830"][Math.floor(r() * 3) % 3],
    }));
    instanced(g, geo("milletHead", () => new THREE.ConeGeometry(0.07, 0.34, 7)), mat("#ffffff"), heads);
    return g;
  },
  brazier: (A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0), s = o.s ?? 1;
    cyl(g, 0.17 * s, 0.32 * s, 0.95 * s, "#5a4632", 0, 0, 0, 10);
    cyl(g, 0.54 * s, 0.32 * s, 0.34 * s, "#8a5a2e", 0, 0.95 * s, 0, 14, true);
    const flame = grp(g, 0, 1.3 * s, 0);
    cone(flame, 0.3 * s, 0.72 * s, basic("#f07818", 0.9), 0, 0, 0, 10).castShadow = false;
    cone(flame, 0.18 * s, 0.52 * s, basic("#f7c948", 0.95), 0.06 * s, 0.08 * s, 0, 10).castShadow = false;
    A.flames.push({ g: flame, phase: (o.seed ?? 1) * 1.7 });
    return g;
  },
  clayJarModel: (_A, p, x, z, o) => {
    const g = grp(p, x, o.y ?? 0, z, o.ry ?? 0);
    const jar = buildBronzeJar({ state: "clayModel", scale: 0.34 });
    jar.group.position.y = 0;
    g.add(jar.group);
    torus(g, 0.42, 0.014, "#b03a2e", 0, 0.42, 0, Math.PI / 2); // string line, 8 divisions
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ball(g, 0.025, "#b03a2e", Math.sin(a) * 0.42, 0.42, Math.cos(a) * 0.42);
    }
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
export type EnvironmentHelpers = {
  /** called with each sign group after build (scene QA / framing checks) */
  onSign?: (sign: THREE.Object3D) => void;
};
export type BuiltEnvironment = {
  root: THREE.Group;
  update: (frame: number, u: number) => void;
  /** show only this place's set (null = all); accepts PlaceId or StationKey */
  setPlace: (place: PlaceId | StationKey | null) => void;
  /** world-space AABBs: side/back walls, lintels, ceilings, parapets,
   *  FG occluders, arch pillars, jar/armillary — for camera sweep QA */
  colliders: THREE.Box3[];
  meshCount: number;
  signs: THREE.Object3D[];
  inventory: string[];
  jars: JarHandle[];
  stationGroups: Record<StationKey, THREE.Group>;
  placeGroups: Record<PlaceId, THREE.Group>;
  /** west-ball drop progress per jar station at u (0 seated, 1 in toad);
   *  identical on every copy — state is a pure function of frame */
  dropStateAt: (u: number) => Record<StationKey, number>;
};
export function buildEnvironment(
  scene?: THREE.Scene | THREE.Group | null,
  helpers: EnvironmentHelpers = {},
): BuiltEnvironment {
  usage.clear();
  signs.length = 0;
  const A = newAnim();
  const root = new THREE.Group();
  root.name = "zhangheng-environment";
  const r = rngOf(20261212);
  const jars: JarHandle[] = [];
  const addJar = (parent: THREE.Object3D, station: StationKey, x: number, y: number, z: number,
    opts: { state?: JarState; scale?: number; fittedDragons?: number; ry?: number } = {}) => {
    const jar = buildBronzeJar(opts);
    jar.station = station;
    jar.group.position.set(x, y, z);
    if (opts.ry) jar.group.rotation.y = opts.ry;
    jar.group.name = `bronzeJar:${station}`;
    parent.add(jar.group);
    jars.push(jar);
    return jar;
  };

  // ===== enclosed-set helpers (no global slab; each place owns its floor) =====
  const colliders: THREE.Box3[] = [];
  /** world AABB collider; cx/cy/cz = local centre, w/h/d = size */
  const addCollider = (key: StationKey, cx: number, cy: number, cz: number,
    w: number, h: number, d: number) => {
    const x = STATION_X[key] + cx;
    colliders.push(new THREE.Box3(
      new THREE.Vector3(x - w / 2, cy - h / 2, cz - d / 2),
      new THREE.Vector3(x + w / 2, cy + h / 2, cz + d / 2)));
  };
  /** per-place floor: top at topY, ends at the walls (never a global slab) */
  // soft (palace/jarHall, agent03): no centre blue medallion/unlit ring in
  // the caption band — small slate side pair, desaturated thin bands, sparse
  // diamonds with a motif-free centre lane, narrower south steps.
  // medX (workshop, agent11): shift the (non-soft) medallion out of the ECU lane.
  const floorSlab = (g: THREE.Group, w: number, d: number, cz: number,
    material: THREE.Material, topY = 0, soft = false, medX = 0) => {
    const f = box(g, w, 0.16, d, material, 0, topY - 0.16, cz, 0, true);
    f.castShadow = false;
    // south floor edge + two steps down toward camera (dollhouse threshold)
    const stepW = soft ? 6.5 : Math.min(w, 9), stepRep = soft ? 4 : 6;
    box(g, stepW, 0.09, soft ? 0.38 : 0.55, texMat("paving", TEX.paving(), stepRep, 1),
      0, topY - 0.09, cz + d / 2 + (soft ? 0.19 : 0.27));
    box(g, stepW, 0.09, soft ? 0.34 : 0.5, texMat("paving", TEX.paving(), stepRep, 1),
      0, topY - 0.18, cz + d / 2 + (soft ? 0.50 : 0.72));
    // dressed threshold: flush inlay bands + diamond tiles + medallion(s)
    // across the south slab (flat, h<0.06 — fills foreground, occludes nothing)
    const tz = cz + d / 2 - 0.55, tw = soft ? 7.0 : Math.min(w - 1.2, 12.5);
    const bandCols: [number, string][] = soft
      ? [[0, "#9a7d68"], [0.34, "#7d868c"]]
      : [[0, "#8c4a3a"], [0.34, "#44586e"]];
    for (const [dz, col] of bandCols) {
      const band = box(g, tw, soft ? 0.014 : 0.035, soft ? 0.09 : 0.2, col, 0, topY + 0.005, tz - dz);
      band.castShadow = false;
    }
    const diamonds: Inst[] = [];
    for (let x = -tw / 2 + 0.45; x < tw / 2; x += soft ? 1.35 : 0.9) {
      if (soft && Math.abs(x) < 1.4) continue; // centre motif gap
      diamonds.push({ x, y: topY + 0.045, z: tz - 0.17, ry: Math.PI / 4,
        c: (soft ? ["#b3a284", "#cfc4ab", "#93a07e"]
          : ["#c9a44c", "#e8dfce", "#7d8a5e"])[Math.abs(Math.round(x * 2)) % 3] });
    }
    const dia = instanced(g, geo(soft ? "thresholdDiamondSoft" : "thresholdDiamond",
      () => new THREE.BoxGeometry(soft ? 0.15 : 0.3, 0.03, soft ? 0.15 : 0.3)),
      mat("#ffffff"), diamonds);
    dia.castShadow = false;
    if (soft) {
      for (const sx of [-1, 1]) {
        const med = cyl(g, 0.30, 0.30, 0.03, "#55606a", sx * 2.6, topY + 0.01, tz - 1.05, 20);
        med.castShadow = false;
        const ring = torus(g, 0.22, 0.018, "#a98f5f", sx * 2.6, topY + 0.045, tz - 1.05, Math.PI / 2);
        ring.castShadow = false;
      }
    } else {
      const med = cyl(g, 0.62, 0.62, 0.04, "#2e4057", medX, topY + 0.01, tz - 1.05, 24);
      med.castShadow = false;
      const medRing = torus(g, 0.48, 0.03, basic("#e8c87a", 0.95), medX, topY + 0.06, tz - 1.05, Math.PI / 2);
      medRing.castShadow = false;
    }
    return f;
  };
  const glowWindow = (g: THREE.Group, x: number, y: number, z: number,
    w: number, h: number, ry: number, tint = "#ffe9b8") => {
    const frame = box(g, w + 0.18, h + 0.18, 0.12, "#4a3828", 0, -h / 2 - 0.09, 0);
    const wg = grp(g, x, y, z, ry);
    wg.add(frame); frame.position.set(0, -h / 2 - 0.09, -0.04);
    const pane = mesh(wg, geo(`pl${r2(w)},${r2(h)}`, () => new THREE.PlaneGeometry(w, h)),
      new THREE.MeshBasicMaterial({ map: TEX.lattice(), color: new THREE.Color(tint) }), 0, 0, 0.03);
    pane.castShadow = false;
    return wg;
  };
  /** side return wall: segments [zSouth,zNorth][], skirting, timber posts,
   *  glow lattice windows, optional threshold door (dark passage + ajar leaf
   *  + blade of light) and headers over gaps. Runs to z=+3.5 (camera side). */
  const sideWall = (g: THREE.Group, key: StationKey, side: -1 | 1, wallX: number,
    h: number, material: THREE.Material, opts: {
      segments: [number, number][]; windows?: number[]; windowY?: number;
      windowH?: number; glow?: string;
      door?: { z: number; w?: number; leaf?: boolean };
      headers?: { z0: number; z1: number; y0: number }[];
    }) => {
    const x = side * wallX;
    for (const [zS, zN] of opts.segments) {
      const len = zS - zN, cz = (zS + zN) / 2;
      box(g, 0.5, h, len, material, x, 0, cz, 0, true);
      box(g, 0.14, 0.38, len, "#6e5138", x - side * 0.3, 0, cz); // skirting/dado
      box(g, 0.62, 0.3, len, "#4a3828", x, h - 0.3, cz); // wall plate beam
      for (let pz = zS - 0.4; pz > zN + 0.2; pz -= 2.9)
        box(g, 0.2, h - 0.3, 0.2, "#5a4632", x - side * 0.32, 0, pz);
      addCollider(key, x, h / 2, cz, 0.5, h, len);
    }
    for (const wz of opts.windows ?? [])
      glowWindow(g, x - side * 0.27, opts.windowY ?? 3.1, wz, 1.5,
        opts.windowH ?? 2.2, side < 0 ? Math.PI / 2 : -Math.PI / 2, opts.glow);
    for (const hd of opts.headers ?? []) {
      box(g, 0.5, h - hd.y0, Math.abs(hd.z0 - hd.z1), material,
        x, hd.y0, (hd.z0 + hd.z1) / 2, 0, true);
      addCollider(key, x, (h + hd.y0) / 2, (hd.z0 + hd.z1) / 2,
        0.5, h - hd.y0, Math.abs(hd.z0 - hd.z1));
    }
    if (opts.door) {
      const dz = opts.door.z, dw = opts.door.w ?? 1.8;
      box(g, 0.56, h - 2.7, dw + 0.3, material, x, 2.7, dz, 0, true); // header
      box(g, 0.24, 2.85, 0.24, "#4a3828", x, 0, dz - dw / 2);
      box(g, 0.24, 2.85, 0.24, "#4a3828", x, 0, dz + dw / 2);
      addCollider(key, x, (h + 2.7) / 2, dz, 0.56, h - 2.7, dw + 0.3);
      if (opts.door.leaf !== false) {
        // dark passage behind the wall + ajar leaf + light blade at its end
        box(g, 1.7, 2.7, dw, "#6e5138", x + side * 1.05, 0, dz); // warm corridor walls
        box(g, 1.66, 0.06, dw * 0.72, basic("#f0c98a", 0.9), x + side * 1.05, 0.02, dz)
          .castShadow = false; // lit corridor floor strip
        box(g, 0.08, 1.5, dw * 0.8, texMat("whitewash", TEX.whitewash()),
          x + side * 1.82, 0.75, dz); // pale end wall catches the light
        const blade = mesh(g, geo("doorBlade", () => new THREE.PlaneGeometry(dw * 0.82, 2.45)),
          basic(opts.glow ?? "#ffe9b8", 0.95), x + side * 1.86, 1.25, dz,
          0, side < 0 ? Math.PI / 2 : -Math.PI / 2);
        blade.castShadow = false;
        const leaf = box(g, 0.1, 2.6, dw * 0.52, "#5a2e24",
          x - side * 0.18, 0, dz - dw * 0.28, side * 0.7, true);
        leaf.rotation.y = side * 0.7;
      }
    }
  };
  /** ceiling: dark panel + cross/longitudinal beams (never sky through it);
   *  optional smoke hole [x0,x1,zSouth,zNorth]. South part stays open. */
  const ceiling = (g: THREE.Group, key: StationKey, w: number,
    zSouth: number, zNorth: number, y: number,
    opts: { hole?: [number, number, number, number]; panel?: THREE.Material } = {}) => {
    const panel = opts.panel ?? texMat("timber", TEX.timber(), 6, 4);
    const cz = (zSouth + zNorth) / 2, d = zSouth - zNorth;
    const slab = (cx: number, cw: number, pz: number, pd: number) => {
      if (cw <= 0.05 || pd <= 0.05) return;
      const m = box(g, cw, 0.12, pd, panel, cx, y, pz);
      m.castShadow = false;
    };
    if (opts.hole) {
      const [hx0, hx1, hzS, hzN] = opts.hole;
      slab((-w / 2 + hx0) / 2, hx0 + w / 2, cz, d);
      slab((hx1 + w / 2) / 2, w / 2 - hx1, cz, d);
      slab((hx0 + hx1) / 2, hx1 - hx0, (zSouth + hzS) / 2, zSouth - hzS);
      slab((hx0 + hx1) / 2, hx1 - hx0, (hzN + zNorth) / 2, hzN - zNorth);
      // smoke-hole kerb
      box(g, hx1 - hx0 + 0.3, 0.22, 0.18, "#3e2f22", (hx0 + hx1) / 2, y - 0.05, hzS);
      box(g, hx1 - hx0 + 0.3, 0.22, 0.18, "#3e2f22", (hx0 + hx1) / 2, y - 0.05, hzN);
    } else slab(0, w, cz, d);
    for (let bz = zSouth - 0.5; bz > zNorth; bz -= 1.7)
      box(g, w, 0.28, 0.24, "#4a3828", 0, y - 0.28, bz, 0, true); // rafters
    for (const bx of [-w / 4, w / 4])
      box(g, 0.26, 0.34, d, "#3e2f22", bx, y - 0.34, cz);
    addCollider(key, 0, y + 0.06, cz, w, 0.5, d);
  };
  /** south lintel: dollhouse frame top + edge posts (FG pillars, |x|>=4.8) */
  const southLintel = (g: THREE.Group, key: StationKey, w: number, y: number,
    z = 3.3, h = 0.6, colour = "#5a3428") => {
    box(g, w, h, 0.5, colour, 0, y, z, 0, true);
    box(g, w, 0.14, 0.62, "#c9a44c", 0, y + h, z); // gilt trim line
    for (const sx of [-1, 1]) {
      const px = sx * (w / 2 - 0.35);
      cyl(g, 0.3, 0.34, 0.32, "#8a8578", px, 0, z, 12, true);
      cyl(g, 0.2, 0.23, y - 0.32, colour, px, 0.32, z, 13);
      bracket(g, px, y - 0.55, z, 0.9);
      addCollider(key, px, y / 2, z, 0.55, y, 0.55);
    }
    addCollider(key, 0, y + h / 2, z, w, h, 0.5);
  };
  const lightShaft = (g: THREE.Group, x: number, y: number, z: number,
    w = 1.7, len = 6.4, opacity = 0.12) => {
    const shaft = mesh(g, geo("lightShaft", () => new THREE.PlaneGeometry(w, len)),
      new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffe9b8"), transparent: true,
        opacity, depthWrite: false, side: THREE.DoubleSide }),
      x, y, z, 0.62, 0.12, 0);
    shaft.castShadow = false; shaft.receiveShadow = false; shaft.renderOrder = 3;
    return shaft;
  };
  /** fake glow pool / awning shade / AO decal on a floor */
  const floorDecal = (g: THREE.Group, x: number, z: number, rx: number, rz: number,
    colour: string, alpha: number, y = 0.025) => {
    const m = mesh(g, geo("decalDisc", () => new THREE.CircleGeometry(1, 24)),
      basic(colour, alpha), x, y, z, -Math.PI / 2);
    m.scale.set(rx, rz, 1);
    m.castShadow = false; m.receiveShadow = false; m.renderOrder = 2;
    return m;
  };
  /** lantern/banner string across a square (bottom edge y>=3.4) */
  const lanternString = (g: THREE.Group, z: number, y: number, seed: number,
    x0 = -7.4, x1 = 7.4, n = 9) => {
    const r = rngOf(seed);
    let prev: V3 = [x0, y, z];
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const px = x0 + (x1 - x0) * t;
      const py = y - Math.sin(t * Math.PI) * 0.55;
      tube(g, prev, [px, py, z], 0.016, "#3a2c22");
      if (i < n) {
        const cols = ["#c14a32", "#e8c87a", "#44586e", "#7d8a5e"];
        const lamp = ball(g, 0.16, basic(cols[Math.floor(r() * 4) % 4], 0.96), px, py - 0.24, z, 1.15);
        lamp.castShadow = false;
        cyl(g, 0.05, 0.05, 0.07, "#8c2f24", px, py - 0.1, z, 7);
        cone(g, 0.045, 0.18, "#b03a2e", px, py - 0.58, z, 6).rotation.x = Math.PI;
      }
      prev = [px, py, z];
    }
  };
  /** deterministic floor dressing inside one set (lane + jar ring kept clear) */
  const scatterFloor = (g: THREE.Group, seed: number, w: number,
    zSouth: number, zNorth: number, n = 80, y = 0.05) => {
    const r = rngOf(seed);
    const stones: Inst[] = [], shards: Inst[] = [];
    for (let i = 0; i < n; i++) {
      const x = (r() - 0.5) * (w - 1), z = zNorth + r() * (zSouth - zNorth);
      if (Math.abs(x) < 2.5 && z > -2.2) continue; // acting lane
      if (Math.hypot(x, z + 0.6) < 1.9) continue; // contract jar clear ring (0,-0.6)
      if (i % 3) stones.push({ x, y, z, s: 0.4 + r() * 0.9, ry: r() * 3,
        c: ["#b8a284", "#9a958a", "#c9b896"][Math.floor(r() * 3) % 3] });
      else shards.push({ x, y: y - 0.01, z, s: 0.55 + r() * 0.8, ry: r() * 3,
        rz: (r() - 0.5) * 0.4, c: ["#6e7276", "#7d8280", "#8a8f8c"][i % 3] });
    }
    instanced(g, geo("pebble", () => new THREE.SphereGeometry(0.14, 8, 6)), mat("#ffffff"), stones);
    instanced(g, geo("tileShard", () => new THREE.BoxGeometry(0.3, 0.045, 0.22)), mat("#ffffff"), shards);
  };
  /** low FG dressing at the frame edges only (|x|>=4.8, z<=3.3, h<=0.55) */
  const lowFg = (g: THREE.Group, seed: number, soft = false) => {
    const r = rngOf(seed);
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
      const x = sx * (4.9 + r() * 1.9), z = 3.0 + r() * 0.3;
      if ((i + (sx > 0 ? 1 : 0)) % 2)
        place(A, g, "grassTuft", x, z, { s: 0.85, seed: seed + i * 7 + (sx > 0 ? 3 : 0) });
      else place(A, g, "rockCluster", x, z, { s: 0.55, seed: seed + i * 11 + (sx > 0 ? 5 : 0) });
    }
    // inner foreground dressing (h<=0.5, z<=3.3): low rocks/grass at |x|~3.4
    // plus flat stepping stones — centre slab filled, faces never covered
    for (const sx of [-1, 1]) {
      place(A, g, sx < 0 ? "rockCluster" : "grassTuft", sx * 3.45, 3.18,
        { s: 0.6, seed: seed + (sx < 0 ? 31 : 37) });
      place(A, g, sx < 0 ? "grassTuft" : "rockCluster", sx * 4.15, 2.85,
        { s: 0.55, seed: seed + (sx < 0 ? 41 : 43) });
      const step = cyl(g, soft ? 0.27 : 0.42, soft ? 0.32 : 0.48, 0.09,
        texMat("paving", TEX.paving()), sx * 1.85, soft ? 0.03 : 0.08, 3.05, 9, true);
      step.scale.z = 0.72; step.castShadow = false;
    }
    if (!soft) { // soft sets: no centre disc in the caption band (agent03)
      const centreStep = cyl(g, 0.5, 0.56, 0.09, texMat("paving", TEX.paving()), 0, 0.08, 3.2, 9, true);
      centreStep.scale.z = 0.7; centreStep.castShadow = false;
    }
  };
  /** scoped far layer for outdoor sets: roofline houses behind the set;
   *  dark=true adds lit windows (terrace city below / night market edge) */
  const backdropHouses = (g: THREE.Group, seed: number, zBase: number,
    yBase = 0, n = 7, spread = 16, dark = false) => {
    const r = rngOf(seed);
    const windows: Inst[] = [];
    for (let i = 0; i < n; i++) {
      const hx = -spread / 2 + (i / Math.max(1, n - 1)) * spread + (r() - 0.5) * 1.6;
      const hz = zBase - (i % 3) * 2.4 - r() * 1.4;
      const hw = 3.2 + r() * 2.4, hh = 2.1 + r() * 1.8;
      const house = grp(g, hx, yBase - (dark ? (i % 3) * 1.1 : 0), hz, (r() - 0.5) * 0.2);
      box(house, hw, hh, 2.2, dark ? "#3a4258" : i % 2 ? "#d8cbb2" : "#c9b896", 0, 0, 0);
      tiledRoof(house, hw + 0.7, 2.9, 0.8 + r() * 0.5, hh, 0, { tileEnds: false });
      house.traverse((o) => { o.castShadow = false; });
      if (dark) for (let k = 0; k < 5; k++)
        windows.push({ x: hx + (r() - 0.5) * hw * 0.75,
          y: yBase - (i % 3) * 1.1 + 0.5 + r() * (hh - 0.9), z: hz + 1.16, s: 0.8 + r() * 0.7 });
    }
    if (windows.length) {
      const im = instanced(g, geo("litWindow", () => new THREE.BoxGeometry(0.3, 0.42, 0.05)),
        basic("#ffd98a", 0.95), windows);
      im.castShadow = false;
    }
  };
  /** clouds + birds scoped to one outdoor set (hidden with it indoors) */
  const skyProps = (g: THREE.Group, seed: number) => {
    const r = rngOf(seed);
    for (let i = 0; i < 4; i++)
      place(A, g, "cloud", -11 + i * 7 + r() * 3, -34 - r() * 8,
        { s: 1.1 + r() * 0.55, seed: seed + i, y: 13.5 + r() * 4.5 });
    for (let i = 0; i < 3; i++)
      place(A, g, "bird", -8 + i * 7, -15 - i * 3, { seed: seed + 20 + i, y: 9 + i * 0.9 });
  };
  /** warm practical point light (env materials only; no shadows) */
  const practical = (g: THREE.Group, x: number, y: number, z: number,
    colour: string, base: number, flicker = 0, phase = 0) => {
    const light = new THREE.PointLight(new THREE.Color(colour), base, 14, 2);
    light.position.set(x, y, z);
    g.add(light);
    A.practicals.push({ light, base, phase, flicker });
    return light;
  };

  const stationGroups = {} as Record<StationKey, THREE.Group>;
  const station = (key: StationKey) => {
    const g = grp(root, STATION_X[key], 0, 0);
    g.name = `station:${key}`;
    stationGroups[key] = g;
    return g;
  };
  /** tall foreground edge occluder (parallax) — named fg:*, off-centre only */
  const fg = (parent: THREE.Object3D, name: string, obj: THREE.Group) => {
    obj.name = `fg:${name}`;
    // FG occluders live at |x|>=4.8, z<=3.3 (outside camera safe volume)
    colliders.push(new THREE.Box3(
      new THREE.Vector3(parent.position.x + obj.position.x - 0.65, 0, obj.position.z - 0.65),
      new THREE.Vector3(parent.position.x + obj.position.x + 0.65, 5.2, obj.position.z + 0.65)));
    return obj;
  };

  // ================= x=0 PALACE HALL INTERIOR =================
  {
    const g = station("palace");
    // enclosed hall: own floor to the walls, side returns, ceiling, lintel
    floorSlab(g, 15, 15, -4, texMat("paving", TEX.paving(), 7, 7), 0.14, true);
    box(g, 6.7, 0.045, 4.7, "#46525e", 0, 0.14, -3.9, 0, true); // muted court rug border (agent03)
    box(g, 6.5, 0.05, 4.5, texMat("silk", TEX.silk(), 4, 3), 0, 0.145, -3.9);
    sideWall(g, "palace", -1, 7.25, 6.2, texMat("whitewash", TEX.whitewash(), 5, 2),
      { segments: [[3.5, -11.5]], windows: [-3, -7], windowY: 3.4 });
    sideWall(g, "palace", 1, 7.25, 6.2, texMat("whitewash", TEX.whitewash(), 5, 2),
      { segments: [[3.5, -0.1], [-1.9, -11.5]], windows: [-3, -7], windowY: 3.4,
        door: { z: -1 } }); // east threshold door (transition)
    ceiling(g, "palace", 15, -2, -11.5, 6.05,
      { panel: texMat("bamboo", TEX.bamboo(), 7, 4) });
    southLintel(g, "palace", 15, 4.9);
    // two pillar rows + longitudinal beams (interior colonnade)
    for (const px of [-5.2, 5.2]) {
      for (const pz of [-2, -5])
        place(A, g, "vermilionPillar", px, pz, { s: 0.95, y: 0.14 });
      box(g, 0.5, 0.48, 9.5, "#7a3326", px, 5.35, -4.6, 0, true);
      addCollider("palace", px, 2.7, -2, 0.7, 5.4, 0.7);
      addCollider("palace", px, 2.7, -5, 0.7, 5.4, 0.7);
    }
    // scroll shelves against side walls (ex-wings, now inside)
    place(A, g, "scrollShelf", -6.65, -6.6, { seed: 20, ry: Math.PI / 2, y: 0.14 });
    place(A, g, "scrollShelf", 6.65, -6.6, { seed: 22, ry: -Math.PI / 2, y: 0.14 });
    place(A, g, "incenseBurner", 3.4, -4.6, { seed: 36, y: 0.14 });
    lightShaft(g, 5.6, 3.2, -3.2, 1.9, 6.8, 0.1); // east lattice shafts
    lightShaft(g, 5.6, 3.2, -7.2, 1.9, 6.8, 0.09);
    floorDecal(g, 0, -0.6, 1.35, 1.35, "#3a342c", 0.16, 0.2); // jar AO pool, warm (agent03)
    practical(g, 0, 3.6, -3.5, "#ffd9a0", 26, 0.05, 1.3);
    scatterFloor(g, 301, 14.4, 3.2, -11.2, 60, 0.19);
    lowFg(g, 302, true);
    // raised platform (rammed earth + stone facing) + steps
    box(g, 15.5, 1.1, 6.4, texMat("rammed", TEX.rammed(), 6, 1), 0, 0, -8.6, 0, true);
    box(g, 15.9, 0.22, 6.8, texMat("paving", TEX.paving(), 7, 3), 0, 1.1, -8.6, 0, true);
    place(A, g, "steps", 0, -4.35, { s: 1.05 });
    place(A, g, "steps", -5.6, -4.9, { s: 0.62 });
    place(A, g, "steps", 5.6, -4.9, { s: 0.62 });
    // hall: recessed whitewashed wall, doors, lattice, vermilion pillars
    box(g, 14.6, 5.6, 0.7, texMat("whitewash", TEX.whitewash(), 4, 2), 0, 1.32, -10.9, 0, true);
    // centre double doors (open, dark interior, bronze studs + ring handles)
    box(g, 3.1, 4.1, 0.3, "#241a14", 0, 1.32, -10.48);
    for (const sx of [-1, 1]) {
      const door = box(g, 1.42, 4.0, 0.14, "#5a2e24", sx * 1.62, 1.32, -10.2, sx * -0.62, true);
      door.rotation.y = sx * -0.62;
      const studs: Inst[] = [];
      for (let row = 0; row < 6; row++) for (let col = 0; col < 4; col++)
        studs.push({ x: sx * 1.62 + (col - 1.5) * 0.3, y: 1.85 + row * 0.58, z: -10.05 + Math.abs(col - 1.5) * 0.1 });
      instanced(g, geo("doorStud", () => new THREE.SphereGeometry(0.045, 8, 6)), mat("#c99a4e"), studs);
      torus(g, 0.17, 0.032, "#a87a3a", sx * 0.42, 3.15, -10.28);
    }
    for (const lx of [-4.9, 4.9]) { // lattice windows, one slightly open
      box(g, 2.5, 3.1, 0.22, "#3a2c22", lx, 2.1, -10.5, 0, true);
      const lat = box(g, 2.3, 2.9, 0.1, texMat("lattice", TEX.lattice(), 2, 2), lx, 2.2, -10.36);
      if (lx > 0) { lat.rotation.y = -0.22; lat.position.x += 0.18; }
    }
    for (const px of [-6.2, -3.1, 0, 3.1, 6.2])
      place(A, g, "vermilionPillar", px, -8.15, { s: 1.0, y: 1.32 });
    // beams with painted diamond band
    box(g, 14.8, 0.55, 0.6, "#7a3326", 0, 6.55, -8.15, 0, true);
    const diamonds: Inst[] = [];
    for (let i = 0; i < 18; i++)
      diamonds.push({ x: -6.8 + i * 0.8, y: 6.83, z: -7.83, s: 1, rz: Math.PI / 4,
        c: ["#c9a44c", "#44586e", "#e8dfce"][i % 3] });
    instanced(g, geo("beamDiamond", () => new THREE.BoxGeometry(0.3, 0.3, 0.05)), mat("#ffffff"), diamonds);
    tiledRoof(g, 16.4, 6.6, 2.15, 7.1, -9.4);
    sign(g, "洛陽宮", "LUOYANG PALACE", 0, 5.3, -7.7, 3.2, 1.1, { bg: "#3a2c22" });
    // hero jar at CONTRACT anchor (0,0,-0.6) scale 1 + presentation dressing
    addJar(g, "palace", JAR_ANCHOR_LOCAL.x, JAR_ANCHOR_LOCAL.y, JAR_ANCHOR_LOCAL.z, { scale: 1 });
    A.unveilCloth = buildUnveilCloth(g);
    addCollider("palace", 0, 1.07, -0.6, 2.0, 2.15, 2.0);
// v3 removed cropped secondary board: sign(g, "張衡", "ZHANG HENG · 132 CE", 3.15, 0.9, -1.55, 2.35, 0.74, { posts: true, ry: -0.18 });
// v3 removed cropped secondary board: sign(g, "朝會", "IMPERIAL AUDIENCE", 4.7, 2.5, -4.5, 3.2, 0.92, { posts: true, ry: -0.14 });
    place(A, g, "presentationTable", -2.15, -2.5, { ry: 0.14, y: 0.14 });
    place(A, g, "presentationTable", 1.82, -1.3, { ry: 0.1, y: 0.14 });
    place(A, g, "floorMats", 3.7, -0.7, { seed: 5, y: 0.2 }); // off the jar anchor
    place(A, g, "courtBanner", -5.9, -3.1, { seed: 37, y: 0.14 });
    place(A, g, "courtBanner", 6.1, -3.2, { seed: 38, y: 0.14 });
    for (let i = 0; i < 4; i++)
      place(A, g, "hangingLantern", [-3.4, 3.4, -3.4, 3.4][i], [-2, -2, -5.5, -5.5][i],
        { y: 5.95, seed: 41 + i });
    place(A, g, "incenseBurner", -3.4, -4.6, { seed: 35 });
    place(A, g, "dingVessel", 4.35, -5.6, { s: 1.05 });
    place(A, g, "halberdRack", -6.55, -5.4, { ry: Math.PI / 2, y: 0.14 });
    place(A, g, "stoneLantern", -1.85, -3.9, {});
    place(A, g, "stoneLantern", 1.95, -3.95, {});
    place(A, g, "armillary", -5.2, -7.3, { s: 0.82, y: 1.32, seed: 43 });
    place(A, g, "waterClock", 5.5, -7.5, { s: 0.95, y: 1.32, ry: -0.2 });
    place(A, g, "craneStand", -2.35, -9.3, { y: 1.32 });
    place(A, g, "craneStand", 2.35, -9.3, { y: 1.32, ry: Math.PI });
    place(A, g, "canopyStand", -3.7, -10.0, { ry: -0.4, y: 1.32 });
    place(A, g, "brazier", -3.1, -2.85, { seed: 45 });
    place(A, g, "brazier", 3.35, -2.9, { seed: 46 });
    // drainage grate + fallen leaves detail
    box(g, 2.6, 0.06, 0.5, "#5a5e63", -2.8, 0.16, -1.6, 0.05, true);
    for (let i = 0; i < 5; i++) box(g, 0.09, 0.075, 0.44, "#3a3e42", -3.8 + i * 0.5, 0.16, -1.6, 0.05);
    // foreground parallax: banner edge BL, lantern TL, pine branch BR
    fg(g, "palaceBannerEdge", place(A, g, "courtBanner", -5.4, 3.15, { s: 1.12, seed: 91 }));
    fg(g, "palaceLantern", place(A, g, "hangingLantern", -4.9, 3.3, { y: 4.6, s: 1.35, seed: 92 }));
    fg(g, "palacePine", place(A, g, "pineTree", 5.6, 3.2, { s: 0.92, seed: 93, c: "ground" }));
    fg(g, "palaceStoneLanternCap", place(A, g, "stoneLantern", 5.0, 3.3, { s: 0.8 }));
  }

  // ================= x=16 BRONZE WORKSHOP INTERIOR =================
  {
    const g = station("workshop");
    // enclosed foundry: loess floor to the walls, side returns, low beamed
    // ceiling with smoke hole over the furnace, low south lintel
    floorSlab(g, 14.5, 14, -3.5, texMat("loess", TEX.loess(), 11, 11), 0, false, 2.6); // grain chhota (fix02), medallion out of ECU lane
    sideWall(g, "workshop", -1, 7.0, 4.9, texMat("rammed", TEX.rammed(), 5, 2),
      { segments: [[3.5, -10.5]], windows: [-3.2, -6.8], windowY: 3.45, windowH: 1.7, glow: "#fff0c4" });
    sideWall(g, "workshop", 1, 7.0, 4.9, texMat("rammed", TEX.rammed(), 5, 2),
      { segments: [[3.5, -1.1], [-2.9, -10.5]], windows: [-5.2, -8.2], windowY: 3.45,
        windowH: 1.7, glow: "#fff0c4", door: { z: -2, w: 1.8 } }); // big east door
    ceiling(g, "workshop", 14.5, -1, -10.5, 4.55,
      { hole: [-5.7, -2.1, -6.1, -9.3],
        panel: texMat("bamboo", TEX.bamboo(), 7, 4) }); // pale reed ceiling, not dark timber
    southLintel(g, "workshop", 14.5, 4.8, 3.3, 0.45, "#3e2f22");
    // soot-darkened upper back wall + furnace glow pool + fire practical
    const soot = box(g, 13.4, 1.15, 0.06, basic("#241a12", 0.16), 0, 3.75, -9.46); // light soot only
    soot.castShadow = false;
    floorDecal(g, -3.15, -2.35, 1.55, 1.25, "#f08a2e", 0.13); // light pool under furnace (fix02)
    floorDecal(g, 0, -0.6, 1.7, 1.7, "#3a2c1c", 0.3); // jar AO (contract anchor)
    practical(g, -3.15, 1.0, -2.35, "#ff9a3c", 26, 0.35, 0.6); // furnace fire (fix02)
    practical(g, 1.6, 3.2, -1.6, "#ffd9a0", 24, 0.08, 2.1); // jar work light (anchor)
    practical(g, -1.5, 3.4, -1.2, "#ffe9b8", 22, 0.05, 3.4); // south fill over slab
    lightShaft(g, 5.9, 2.2, -2, 1.9, 5.2, 0.16); // east door daylight blade
    lightShaft(g, -5.9, 2.6, -5, 1.7, 5.6, 0.13); // west window shaft
    // pale plaster patches + light floor mat lift the room's base value
    for (const [px, pz, ry] of [[-6.68, -4.6, Math.PI / 2], [6.68, -6.4, -Math.PI / 2]] as const) {
      const patch = box(g, 3.4, 2.3, 0.08, texMat("whitewash", TEX.whitewash(), 2, 1), px, 0.55, pz, ry);
      patch.castShadow = false;
    }
    // v6.1 fix02: mat bara + dark bamboo (orange slab toro) + south spill decals
    box(g, 5.4, 0.03, 3.9, "#5e4030", 0, 0.01, -0.25).castShadow = false; // mat border
    box(g, 5.15, 0.035, 3.65, texMat("bamboo", TEX.bamboo(), 5, 3), 0, 0.025, -0.25).castShadow = false;
    floorDecal(g, -1.5, 1.35, 1.15, 0.6, "#4a3826", 0.32, 0.065);
    floorDecal(g, 1.6, 1.5, 1.25, 0.65, "#4a3826", 0.28, 0.065);
    scatterFloor(g, 303, 13.8, 3.2, -10.2, 90);
    lowFg(g, 304);
    // open-front foundry shed: posts, beams, tiled roof, back/side walls
    box(g, 13.5, 4.4, 0.6, texMat("rammed", TEX.rammed(), 5, 2), 0, 0, -9.8, 0, true);
    // smoke vents high in back wall
    for (const vx of [-3.4, 3.4]) {
      box(g, 1.3, 0.9, 0.2, "#2e241c", vx, 3.3, -9.45, 0, true);
      box(g, 1.14, 0.74, 0.1, texMat("lattice", TEX.lattice()), vx, 3.38, -9.36);
    }
    // whitewashed drawing patch (one clean surface)
    box(g, 2.6, 2.0, 0.1, texMat("whitewash", TEX.whitewash()), 3.9, 1.5, -9.44);
    for (const px of [-6.1, -3.85, 3.85, 6.1]) {
      cyl(g, 0.42, 0.48, 0.34, "#8a8578", px, 0, -5.6, 12, true);
      cyl(g, 0.24, 0.27, 4.15, "#4a3828", px, 0.34, -5.6, 13);
      box(g, 0.62, 0.3, 0.62, "#3e2f22", px, 4.49, -5.6, 0, true);
    }
    box(g, 13.6, 0.5, 0.55, "#3e2f22", 0, 4.75, -5.6, 0, true);
    tiledRoof(g, 15.2, 7.4, 1.95, 5.25, -7.9);
    // beam plaque (agent04): hung in front of the main beam (z-5.6) so it
    // reads whole through the shot6 crane, instead of a small back-wall board
    // v6.1 fix02: sign chhota + east (shot7 crop khatam, left edge -1.30).
    // QA literal: HERO_SIGNS workshop center [16.55, 3.98, -5.28] size [3.7, 1.18];
    // camera SIGN_BOXES.WORKSHOP center [PLACE_X.workshop+0.55, 3.98, -5.28] size [3.7, 1.18].
    sign(g, "青銅作坊", "BRONZE WORKSHOP", 0.55, 3.98, -5.28, 3.7, 1.18, { bg: "#4a2a20", fg: "#f6e7c2" });
    tube(g, [-0.95, 4.62, -5.35], [-0.95, 4.92, -5.5], 0.028, "#3e2f22"); // hanger rods to beam
    tube(g, [2.05, 4.62, -5.35], [2.05, 4.92, -5.5], 0.028, "#3e2f22");
    // v6.1 fix02: furnace nozzle ke paas, bellows boy (-1.28,0.08) ke
    // peeche-west (handle world ~(-1.15,-0.36) haathon ke saamne, board
    // torso ke saamne nahi), castingPit foreground se background dressing.
    place(A, g, "furnace", -3.15, -2.75, { s: 0.92, ry: 0.18, seed: 51 });
    place(A, g, "bellows", -1.83, -0.95, { ry: -0.72 });
    place(A, g, "castingPit", -3.35, -4.75, { ry: 0.3, seed: 52 });
    { // forge bench (1.30,0.12): mould + anvil ek workstation, founder ke
      // saamne (fix02) — pour target glowing pool, hammer target workpiece.
      const bench = grp(g, 1.30, 0, 0.12, 0.10);
      bench.name = "prop:anvil";
      const wood = texMat("timber", TEX.timber());
      for (const [lx, lz] of [[-0.42, -0.24], [0.42, -0.24], [-0.42, 0.24], [0.42, 0.24]] as const)
        box(bench, 0.12, 0.72, 0.12, wood, lx, 0, lz);
      box(bench, 0.98, 0.10, 0.62, "#4a3828", 0, 0.72, 0, 0, true); // top y0.82 dark wood
      box(bench, 0.34, 0.06, 0.34, "#2e2620", -0.24, 0.82, 0); // mould cavity west half
      const pool = ball(bench, 0.11, basic("#ff8a2a", 0.95, 1.8), -0.24, 0.87, 0, 0.35);
      pool.castShadow = false; // glowing pool = pour target, world ~(1.06,0.87,0.14)
      box(bench, 0.42, 0.18, 0.28, "#3a3e42", 0.24, 0.82, 0, 0, true); // anvil east half, top y1.00
      ball(bench, 0.10, "#d98a3c", 0.20, 1.06, 0); // garam workpiece = hammer target
      box(bench, 0.15, 0.08, 0.11, "#d98a3c", 0.34, 1.00, 0, 0, true); // workpiece snout
    }
    place(A, g, "crucibles", -5.6, -5.15, { ry: 0.3 });
    // hero jar at CONTRACT anchor (0,0,-0.6) scale 1 on a flush assembly
    // turntable (disc top y0.05, jar base y0 seated in its recess; the
    // turntable no longer rotates — ECU aim is locked to the anchor)
    const turntable = grp(g, JAR_ANCHOR_LOCAL.x, 0, JAR_ANCHOR_LOCAL.z);
    cyl(turntable, 1.25, 1.35, 0.1, texMat("paving", TEX.paving(), 3, 1), 0, -0.05, 0, 20); // v7 agent04: ink ellipse hatao
    cyl(turntable, 1.08, 1.15, 0.08, texMat("timber", TEX.timber()), 0, -0.03, 0, 20);
    for (let i = 0; i < 8; i++) { // chalk direction marks on turntable edge
      const a = (i / 8) * Math.PI * 2;
      box(turntable, 0.09, 0.03, 0.26, "#e8dfce", Math.sin(a) * 1.02, 0.05, Math.cos(a) * 1.02, a);
    }
    const jar = addJar(turntable, "workshop", 0, 0, 0, { scale: 1 });
    jar.turntable = turntable;
    addCollider("workshop", 0, 1.07, -0.6, 2.0, 2.15, 2.0);
        place(A, g, "designBoard", 2.75, -8.85, { ry: -0.06 });
    place(A, g, "workbench", 4.9, -4.6, { ry: -0.16, seed: 53 });
    place(A, g, "clayJarModel", 4.15, -4.35, { y: 1.0, ry: 0.5 });
    place(A, g, "dragonHeadsRow", 5.35, -7.15, { ry: -0.1 });
// v3 removed cropped secondary board: sign(g, "龍首", "DRAGON HEADS", 5.2, 2.4, -7.75, 2.45, 0.8, { ry: -0.1 });
    place(A, g, "toadsRow", 1.15, -8.35, { ry: 0.06 });
    place(A, g, "ingotStack", -0.7, -8.5, { seed: 54 });
    place(A, g, "charcoalStore", -6.35, -3.6, { ry: 0.35, seed: 55 });
    place(A, g, "handCart", -4.6, -1.55, { ry: 0.5, seed: 56 });
    place(A, g, "mouldRack", -6.25, -6.9, { ry: Math.PI / 2, seed: 57 });
    place(A, g, "toolRack", 6.45, -5.5, { ry: -Math.PI / 2 });
    place(A, g, "quenchTrough", 6.15, -2.7, { ry: -0.24, seed: 58 });
    place(A, g, "grindingStone", 4.35, -2.35, { ry: -0.3 });
    place(A, g, "waterJars", -0.55, -6.6, { ry: 0.2 });
    place(A, g, "ladder", 6.5, -7.9, { ry: -0.5, s: 0.95 });
    place(A, g, "cat", -4.35, -5.9, { ry: 0.8 });
        place(A, g, "hangingLantern", -3.1, -2.2, { y: 4.4, s: 0.95, seed: 160 });
    place(A, g, "hangingLantern", 3.6, -2.2, { y: 4.4, s: 0.95, seed: 161 });
    // roof-tile repair stack + straw hat on pole + apron peg (human presence)
    for (let i = 0; i < 6; i++)
      box(g, 0.62, 0.09, 0.48, "#6e7276", -6.6, i * 0.1, -5.6, (i % 2) * 0.14, i === 5);
    cyl(g, 0.04, 0.05, 1.9, "#a8905e", 6.6, 0, -4.3, 8);
    cone(g, 0.36, 0.22, "#d8b878", 6.6, 1.82, -4.3, 13, true);
    box(g, 0.52, 0.85, 0.06, "#5e6b5a", 6.53, 0.75, -4.22, 0.15, true);
    // foreground parallax: hanging tongs TL, mould stack BR, charcoal basket BL
    const fgTools = grp(g, -5.7, 0, 3.2);
    cyl(fgTools, 0.06, 0.07, 4.6, "#3e2f22", 0, 0, 0, 9);
    const fgBeam = cyl(fgTools, 0.055, 0.055, 2.2, "#3e2f22", 0.7, 4.45, 0, 8);
    fgBeam.rotation.z = Math.PI / 2;
    tube(fgTools, [0.55, 4.45, 0], [0.42, 3.5, 0.08], 0.03, "#35302c");
    tube(fgTools, [0.72, 4.45, 0], [0.85, 3.5, -0.05], 0.03, "#35302c");
    torus(fgTools, 0.17, 0.035, "#4a4038", 1.35, 3.75, 0, 0, 0.3);
    tube(fgTools, [1.35, 4.45, 0], [1.35, 3.95, 0], 0.022, "#35302c");
    fg(g, "workshopTongs", fgTools);
    fg(g, "workshopMouldStack", place(A, g, "mouldRack", 5.7, 3.25, { ry: -0.35, seed: 94 }));
    fg(g, "workshopCharcoal", place(A, g, "charcoalStore", -6.2, 3.4, { ry: 0.5, seed: 95 })); // out of shot7 orbit (f476 roof blob, agent11)
    fg(g, "workshopLantern", place(A, g, "hangingLantern", 5.1, 3.25, { y: 4.4, s: 1.2, seed: 96 }));
  }

  // ================= x=32 JAR HALL INTERIOR =================
  {
    const g = station("jarHall");
    // enclosed hall: south floor to the walls, side returns (east lattice
    // glow section + west ajar doors kept), beamed ceiling, south lintel
    floorSlab(g, 15, 6.6, 0.2, texMat("paving", TEX.paving(), 10, 4), 0, true); // soft + finer tiles (agent03/11)
    sideWall(g, "jarHall", -1, 7.45, 6.2, texMat("rammed", TEX.rammed(), 5, 2),
      { segments: [[3.5, -7.85], [-10.75, -11.5]], windows: [-3], windowY: 3.6,
        door: { z: -9.3, w: 2.9, leaf: false } }); // west doors below
    sideWall(g, "jarHall", 1, 7.45, 6.2, texMat("rammed", TEX.rammed(), 5, 2),
      { segments: [[3.5, -6.4], [-10.9, -11.5]], windows: [-3], windowY: 3.6,
        headers: [{ z0: -6.4, z1: -10.9, y0: 4.65 }] }); // east lattice section
    ceiling(g, "jarHall", 15.4, -4, -11.5, 6.35,
      { panel: texMat("bamboo", TEX.bamboo(), 7, 4) });
    southLintel(g, "jarHall", 15, 5.2);
    for (const px of [-6.4, 6.4]) { // side pillars close the room
      place(A, g, "vermilionPillar", px, -4.5, { s: 0.94, y: 1.05 });
      addCollider("jarHall", px, 3.4, -4.5, 0.7, 4.8, 0.7);
    }
    floorDecal(g, 0, -0.6, 1.4, 1.4, "#3a342c", 0.13, 0.03); // jar AO, warm not blue-violet (agent03)
    practical(g, 0, 3.6, -1.8, "#ffe2b0", 24, 0.04, 0.9); // over anchor jar
    scatterFloor(g, 305, 14.4, 3.2, -2.8, 40);
    lowFg(g, 306, true);
    // raised observatory platform + balustrade + steps
    box(g, 15.4, 0.85, 8.6, texMat("rammed", TEX.rammed(), 7, 1), 0, 0, -7.4, 0, true);
    box(g, 15.7, 0.2, 9.0, texMat("paving", TEX.paving(), 8, 4), 0, 0.85, -7.4, 0, true);
    place(A, g, "steps", 0, -2.55, { s: 0.82, y: 0.02 });
    for (const bx of [-7.0, -5.2, -3.8, 3.8, 5.2, 7.0]) {
      box(g, 0.24, 0.85, 0.24, "#9a958a", bx, 1.05, -3.35, 0, true);
      ball(g, 0.17, "#a89f8b", bx, 2.02, -3.35);
    }
    box(g, 3.6, 0.14, 0.2, "#8a8578", -5.4, 1.78, -3.35);
    box(g, 3.6, 0.14, 0.2, "#8a8578", 5.4, 1.78, -3.35);
    // hall: thick north wall (star map), west doors ajar, east lattice,
    // south colonnade of 6 vermilion pillars, deep-eave tiled roof
    box(g, 15.2, 5.4, 0.85, texMat("rammed", TEX.rammed(), 6, 2), 0, 1.05, -11.2, 0, true);
    box(g, 15.2, 2.2, 0.2, texMat("whitewash", TEX.whitewash(), 5, 1), 0, 4.25, -10.72);
    const starMap = mesh(g, geo("starMapWall", () => new THREE.PlaneGeometry(5.6, 3.4)),
      new THREE.MeshBasicMaterial({ map: TEX.starMap() }), -2.6, 4.35, -10.6);
    starMap.castShadow = false;
    box(g, 5.85, 3.65, 0.12, "#5a4632", -2.6, 2.55, -10.68, 0, true);
    for (const px of [-6.4, -3.85, -1.3, 1.3, 3.85, 6.4])
      place(A, g, "vermilionPillar", px, -6.9, { s: 0.94, y: 1.05 });
    box(g, 15.0, 0.52, 0.58, "#7a3326", 0, 6.0, -6.9, 0, true);
    tiledRoof(g, 16.8, 7.6, 2.3, 6.55, -9.0);
    // rafters + reed matting under roof (visible ceiling, never black void)
    for (let i = 0; i < 11; i++)
      box(g, 0.16, 0.16, 4.6, "#4a3828", -6.5 + i * 1.3, 6.28, -8.6);
    box(g, 14.6, 0.08, 4.4, texMat("bamboo", TEX.bamboo(), 6, 2), 0, 6.42, -8.7);
    // east lattice screens glowing
    for (let i = 0; i < 3; i++) {
      box(g, 0.18, 3.6, 1.7, "#4a3828", 7.45, 1.05, -10.2 + i * 1.85, 0, true);
      const lat = box(g, 0.09, 3.35, 1.5, texMat("lattice", TEX.lattice(), 1, 2), 7.38, 1.18, -10.2 + i * 1.85);
      lat.material = twoTone(new THREE.MeshLambertMaterial({
        map: TEX.lattice(), emissive: new THREE.Color("#8a6a34"), emissiveIntensity: 0.32 }));
    }
    // west double doors, one leaf ajar (blade of daylight + gnomon beyond)
    box(g, 0.2, 3.9, 2.9, "#241a14", -7.45, 1.05, -9.3);
    const doorL = box(g, 0.14, 3.8, 1.38, "#5a2e24", -7.3, 1.05, -10.05, 0, true);
    doorL.rotation.y = 0.5;
    box(g, 0.14, 3.8, 1.38, "#5a2e24", -7.42, 1.05, -8.55, 0, true);
    sign(g, "靈臺", "LINGTAI · JAR HALL", 0, 5.5, -6.45, 4.2, 1.0, { bg: "#3a2c22" });
    // HERO jar at CONTRACT anchor (0,0,-0.6) scale 1, south floor before the
    // platform (flush plinth discs, clear ring around)
    cyl(g, 1.3, 1.4, 0.1, texMat("paving", TEX.paving(), 4, 1), 0, -0.05, -0.6, 28); // v7 agent04: ink/worn ellipse hatao
    cyl(g, 1.02, 1.1, 0.08, texMat("paving", TEX.paving(), 3, 1), 0, -0.03, -0.6, 28);
    addJar(g, "jarHall", JAR_ANCHOR_LOCAL.x, JAR_ANCHOR_LOCAL.y, JAR_ANCHOR_LOCAL.z, { scale: 1 });
    buildFloorLight(A, g);
    addCollider("jarHall", 0, 1.07, -0.6, 2.0, 2.15, 2.0);
// v3 removed cropped secondary board: sign(g, "候風", "HOUFENG · AWAITING THE QI", 2.95, 2.05, -3.55, 3.05, 0.8, { posts: true, ry: -0.22 });
    // armillary east by lattice light + work zone north + instruments
    place(A, g, "armillary", 4.7, -5.6, { s: 1.18, y: 1.05, c: "hero", seed: 61 });
    place(A, g, "deskSet", -3.9, -9.55, { ry: 0.05, y: 1.05 });
    place(A, g, "countingRods", -4.9, -9.3, { y: 1.86, ry: 0.1 });
    place(A, g, "scrollShelf", 1.8, -10.35, { seed: 62, y: 1.05 });
    place(A, g, "waterClock", -6.5, -9.9, { y: 1.05, ry: 0.3 });
    place(A, g, "waterBowl", -1.85, -3.55, { y: 1.05 });
    place(A, g, "oilLamp", -2.35, -8.7, { y: 1.05, seed: 63, c: "hero" });
    place(A, g, "mirrorStand", -1.55, -9.7, { y: 1.05, ry: 0.35 });
    place(A, g, "ewerSet", 3.1, -9.75, { y: 1.05, ry: -0.15 });
    place(A, g, "hempMat", -3.9, -8.35, { y: 1.08, ry: 0.04 });
    place(A, g, "ladder", 6.85, -9.9, { y: 1.05, ry: -0.35, s: 0.9 });
    place(A, g, "pineTree", -6.3, -4.6, { s: 0.72, seed: 64, y: 1.05 }); // potted pine, platform corner (gnomon -> terrace)
    place(A, g, "brazier", 3.2, -3.6, { y: 1.05, s: 0.85, seed: 65 });
    for (let i = 0; i < 4; i++)
      place(A, g, "hangingLantern", [-5.2, -2.65, 2.65, 5.2][i], -6.55, { y: 5.95, s: 0.9, seed: 66 + i });
    // light shafts through colonnade + dust motes (atmosphere prop)
    for (let i = 0; i < 4; i++) {
      const shaft = mesh(g, geo("lightShaft", () => new THREE.PlaneGeometry(1.7, 6.4)),
        new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffe9b8"), transparent: true,
          opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }),
        -4.6 + i * 3.05, 3.9, -7.6, 0.62, 0.12, 0);
      shaft.castShadow = false; shaft.receiveShadow = false; shaft.renderOrder = 3;
    }
    {
      const n = 220, pos = new Float32Array(n * 3), mr = rngOf(777);
      for (let i = 0; i < n; i++) {
        pos[i * 3] = (mr() - 0.5) * 12;
        pos[i * 3 + 1] = 1.4 + mr() * 4.6;
        pos[i * 3 + 2] = -10.2 + mr() * 5.6;
      }
      const geoPts = new THREE.BufferGeometry();
      geoPts.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const motes = new THREE.Points(geoPts, new THREE.PointsMaterial({
        color: new THREE.Color("#ffe9b8"), size: 0.045, transparent: true, opacity: 0.65, depthWrite: false }));
      motes.castShadow = false;
      g.add(motes);
      A.dustMotes = motes;
    }
    // foreground parallax: pillar edge, lamp chain, lattice edge
    fg(g, "jarHallPillar", place(A, g, "vermilionPillar", -5.35, 3.15, { s: 1.08 }));
    fg(g, "jarHallLamp", place(A, g, "oilLamp", 5.15, 3.3, { seed: 97 }));
    fg(g, "jarHallScrollRack", place(A, g, "scrollShelf", 5.9, 3.25, { ry: -0.5, seed: 98 }));
  }

  // ================= x=48 MARKET SQUARE (enclosed chowk) =================
  {
    const g = station("market");
    // own paving to the shop fronts + cross drains (no global slab/road)
    floorSlab(g, 16, 14.5, -3.75, texMat("paving", TEX.paving(), 8, 7), 0, false, 2.6); // v8 agent03: medallion centre lane se bahar (blue oval khatam)
    for (const [dw, dd, dx, dz] of [[15.4, 0.42, 0, -2.2], [0.42, 13.8, 3.2, -3.75]] as const) {
      const drain = box(g, dw, 0.05, dd, "#5a4a38", dx, 0.005, dz);
      drain.castShadow = false;
    }
    floorDecal(g, 0, -0.6, 1.6, 1.6, "#3a3648", 0.18); // square centre wear (no jar here)
    for (const ax of [-5.6, -1.4, 3.1, 6.9]) // awning shade stripes
      floorDecal(g, ax, -3.1, 1.9, 1.1, "#2e2a3a", 0.3);
    // side return shops close the square east/west (fronts face centre)
    const returns: { side: -1 | 1; z: number; zh: string; en: string; c: string }[] = [
      { side: -1, z: -3, zh: "茶", en: "TEA", c: "#7d8a5e" },
      { side: -1, z: -7, zh: "書", en: "BOOKS", c: "#44586e" },
      { side: 1, z: -3, zh: "鞋", en: "SHOES", c: "#a85a3c" },
      { side: 1, z: -7, zh: "藥草", en: "HERBS", c: "#5e6b5a" },
    ];
    for (const shop of returns) {
      const sg = grp(g, shop.side * 7.6, 0, shop.z, shop.side < 0 ? Math.PI / 2 : -Math.PI / 2);
      box(sg, 3.9, 3.7, 0.6, texMat("whitewash", TEX.whitewash(), 2, 2), 0, 0, -1.5, 0, true);
      box(sg, 3.5, 3.0, 0.25, "#2a2019", 0, 0.35, -1.16);
      for (const px of [-1.8, 1.8]) cyl(sg, 0.13, 0.15, 3.7, "#6e4a2f", px, 0, 0.55, 10);
      box(sg, 4.0, 0.34, 0.4, "#5a4632", 0, 3.6, 0.55, 0, true);
      const awn = box(sg, 4.1, 0.08, 1.9,
        texMat(`awning:${shop.c}:#e8dfce`, TEX.awning(shop.c, "#e8dfce"), 2, 1),
        0, 3.05, 0.75, 0, true);
      awn.rotation.x = 0.38;
      tiledRoof(sg, 4.7, 3.6, 1.0, 3.94, -0.55);
      box(sg, 3.6, 0.13, 0.95, texMat("timber", TEX.timber()), 0, 0.86, 0.15, 0, true);
      box(sg, 3.9, 0.34, 1.7, texMat("paving", TEX.paving(), 3, 1), 0, 0, 0.35, 0, true);
      sign(sg, shop.zh, shop.en, 0, 3.35, 0.85, 2.05, 0.78, { bg: "#3a2c22" });
      addCollider("market", shop.side * 7.6, 1.85, shop.z, 2.6, 3.7, 4.0);
    }
    // south entrance arch (FG frame): pillars at |x|=4.8, beam + sign above
    // the camera corridor, tiled cap — EAST MARKET readable in every wide
    for (const sx of [-1, 1]) {
      place(A, g, "vermilionPillar", sx * 4.8, 3.3, { s: 0.92 });
      addCollider("market", sx * 4.8, 2.5, 3.3, 0.7, 5.0, 0.7);
    }
    box(g, 11.2, 0.52, 0.55, "#7a3326", 0, 4.62, 3.3, 0, true);
    tiledRoof(g, 11.8, 1.7, 0.62, 5.14, 3.3);
    // v6.1 fix07: board in FRONT of the north-shop ridges (z-8.6 sat
    // inside ridge depth z-8.85..-8.45; ridge/crest/ornaments ate
    // "EAST M" in f873/910/947 despite y6.05). Height/size unchanged.
    // QA literal: HERO_SIGNS market centre [48, 6.05, -8.2] size [5.5, 1.2];
    // camera SIGN_BOXES.MARKET legacy — sync NA karo (fix07).
    A.eastMarketSign = sign(g, "東市", "EAST MARKET", 0, 6.05, -8.2, 5.5, 1.2, { bg: "#8c2f24", fg: "#f2e3bc" });
    tube(A.eastMarketSign, [-1.9, -0.30, -0.12], [-1.9, -1.00, -0.65], 0.045, "#5a4632"); // strut to cloth-shop ridge
    tube(A.eastMarketSign, [1.9, -0.30, -0.12], [1.9, -1.00, -0.65], 0.045, "#5a4632"); // strut to ironware ridge
    sign(g, "市", "MARKET", -4.8, 3.4, 3.72, 1.15, 0.72, { bg: "#3a2c22" });
    addCollider("market", 0, 4.88, 3.3, 11.2, 0.55, 0.55);
    lanternString(g, -1, 4.15, 401);
    lanternString(g, -5, 4.3, 402);
    backdropHouses(g, 403, -14.5, 0, 7, 17); // roofline behind north shops
    skyProps(g, 404);
    scatterFloor(g, 405, 15.4, 3.2, -10.6, 90);
    lowFg(g, 406);
    // north permanent shops: timber fronts, tiled roofs, sign boards, counters
    const shops: { x: number; zh: string; en: string; c: string; h: number }[] = [
      { x: -6.3, zh: "酒", en: "WINE", c: "#8c4a3a", h: 3.6 },
      { x: -2.15, zh: "布帛", en: "CLOTH & SILK", c: "#2e4057", h: 4.1 },
      { x: 2.0, zh: "鐵器", en: "IRONWARE", c: "#5a5e63", h: 3.8 },
      { x: 6.15, zh: "藥", en: "MEDICINE", c: "#5e6b5a", h: 4.3 },
    ];
    shops.forEach((shop, i) => {
      const sg = grp(g, shop.x, 0, -8.1, (i - 1.5) * 0.045);
      box(sg, 3.9, shop.h, 0.6, i % 2 ? texMat("whitewash", TEX.whitewash(), 2, 2)
        : texMat("rammed", TEX.rammed(), 2, 2), 0, 0, -1.5, 0, true);
      box(sg, 3.5, shop.h - 0.7, 0.25, "#2a2019", 0, 0.35, -1.16); // dark interior
      for (const px of [-1.8, 1.8]) cyl(sg, 0.13, 0.15, shop.h, "#6e4a2f", px, 0, 0.55, 10);
      box(sg, 4.0, 0.34, 0.4, "#5a4632", 0, shop.h - 0.1, 0.55, 0, true);
      tiledRoof(sg, 4.7, 3.6, 1.05, shop.h + 0.24, -0.55);
      if (i === 1 || i === 3) { // second storey lattice + drying cloth
        box(sg, 3.4, 1.7, 0.5, texMat("whitewash", TEX.whitewash(), 2, 1), 0, shop.h + 0.9, -1.45, 0, true);
        box(sg, 1.5, 1.15, 0.12, texMat("lattice", TEX.lattice()), -0.7, shop.h + 1.15, -1.16);
        const dry = mesh(sg, geo("dryingCloth", () => new THREE.PlaneGeometry(1.15, 1.35, 1, 4)),
          twoTone(new THREE.MeshLambertMaterial({ color: new THREE.Color(i === 1 ? "#8c4a3a" : "#44586e"),
            side: THREE.DoubleSide })), 1.05, shop.h + 1.55, -1.05);
        A.flags.push({ g: dry as unknown as THREE.Group, phase: i * 1.9, amp: 0.08 });
      }
      // removable plank shutters stacked open + counter
      for (let sIdx = 0; sIdx < 4; sIdx++)
        box(sg, 0.42, shop.h - 0.9, 0.07, texMat("timber", TEX.timber()), -1.95 + sIdx * 0.13, 0.35, -0.95 + sIdx * 0.09, 0.12);
      box(sg, 3.6, 0.13, 0.95, texMat("timber", TEX.timber()), 0, 0.86, 0.15, 0, true);
      sign(sg, shop.zh, shop.en, 0.9, shop.h - 0.85, 0.85, 2.0, 0.78, { bg: "#3a2c22", ry: -0.08 });
      box(sg, 3.9, 0.34, 1.7, texMat("paving", TEX.paving(), 3, 1), 0, 0, 0.35, 0, true); // veranda platform
    });
    // roof repair storytelling on wine shop: stacked tiles + ladder + basket
    for (let i = 0; i < 5; i++) box(g, 0.58, 0.09, 0.44, "#7d8280", -7.6, 4.05 + i * 0.1, -8.3, i * 0.1, i === 4);
    place(A, g, "ladder", -4.85, -6.9, { ry: 0.25, s: 0.92 });
    // shop goods
    place(A, g, "wineJars", -6.3, -6.55, { ry: 0.08, seed: 71 });
    place(A, g, "clothBolts", -2.15, -6.7, { seed: 72 });
    place(A, g, "metalWare", 2.0, -6.75, { seed: 73 });
    place(A, g, "vegStall", 6.15, -6.55, { seed: 74 });
    // south temporary stalls (varied awnings, no two alike)
    const stalls: { x: number; zh: string; en: string; c: string }[] = [
      { x: -5.6, zh: "糧", en: "GRAIN", c: "#c9a44c" },
      { x: -1.4, zh: "陶器", en: "POTTERY", c: "#a85a3c" },
      { x: 3.1, zh: "食", en: "COOKED FOOD", c: "#7d8a5e" },
      { x: 6.9, zh: "帽", en: "HATS & SANDALS", c: "#44586e" },
    ];
    stalls.forEach((stall, i) => {
      const sg = place(A, g, "marketStall", stall.x, -3.55 - (i % 2) * 0.5,
        { ry: (i - 1.5) * 0.09, c: stall.c, seed: 75 + i });
      sign(sg, stall.zh, stall.en, 0.8, 2.05, 0.95, 1.95, 0.74, { bg: "#3a2c22", ry: -0.1 });
    });
    place(A, g, "grainStall", -5.6, -3.15, { seed: 79 });
    place(A, g, "steelyard", -4.55, -2.75, { y: 0.98, ry: -0.3, seed: 80 });
    place(A, g, "potteryStack", -1.4, -3.35, { seed: 81 });
    place(A, g, "foodStall", 3.1, -3.75, { seed: 82 });
    place(A, g, "hatStall", 6.9, -3.85, { seed: 83 });
    place(A, g, "coinTray", -6.35, -2.6, { y: 0.98, seed: 84 });
    place(A, g, "coinTray", 1.35, -6.15, { y: 1.02, seed: 85 });
    // NO jar in market (shots contract: cast occupies the anchor lane;
    // officials laugh at the absent jar) — low coin crates dress the side
    box(g, 1.1, 0.42, 0.8, texMat("timber", TEX.timber()), -3.3, 0, -1.5, 0.2, true);
    box(g, 0.9, 0.34, 0.7, texMat("timber", TEX.timber()), -3.25, 0.42, -1.5, -0.12, true);
    // street life + furniture
    place(A, g, "oxCart", -7.3, -1.5, { ry: 0.55, seed: 86 });
    place(A, g, "barrow", 5.2, -0.9, { ry: -0.65 });
    place(A, g, "waterStation", 6.85, -4.9, { seed: 87 });
    place(A, g, "noticeBoard", 6.95, -6.7, { ry: -0.9, seed: 88 });
    place(A, g, "birdcages", -0.4, -6.35, { y: 3.6, seed: 89 });
    place(A, g, "carryingPoles", -3.6, -1.15, { ry: 0.4 });
    place(A, g, "carryingPoles", 6.7, -1.7, { ry: -0.8 });
    for (const bx of [-8.3, -3.9, 4.4, 8.6]) { // bollards + tethering posts
      cyl(g, 0.17, 0.21, 0.72, "#8a8578", bx, 0, -2.35, 11, true);
      ball(g, 0.17, "#9a958a", bx, 0.78, -2.35, 0.75);
      cyl(g, 0.06, 0.07, 1.05, "#6e4a2f", bx + 0.55, 0, -2.5, 8);
      torus(g, 0.11, 0.022, "#4a4038", bx + 0.55, 0.92, -2.42);
    }
    // cross-alley depth cue: wellhead + laundry between shops (far left)
    const alley = grp(g, -6.95, 0, -5.1, 0.3);
    cyl(alley, 0.55, 0.62, 0.75, texMat("paving", TEX.paving()), 0, 0, 0, 13, true);
    ball(alley, 0.42, "#5e8a9a", 0, 0.72, 0, 0.25);
    tube(alley, [-0.8, 2.5, -0.4], [0.9, 2.65, -0.4], 0.018, "#a8905e");
    for (let i = 0; i < 3; i++) {
      const laundry = mesh(alley, geo("laundryCloth", () => new THREE.PlaneGeometry(0.55, 0.85, 1, 3)),
        twoTone(new THREE.MeshLambertMaterial({ color: new THREE.Color(["#d9c7a7", "#8c4a3a", "#44586e"][i]),
          side: THREE.DoubleSide })), -0.45 + i * 0.55, 2.08, -0.4);
      A.flags.push({ g: laundry as unknown as THREE.Group, phase: i * 2.2, amp: 0.12 });
    }
    // drum tower, north-east corner of the square (still — nobody knows)
    const drumTower = grp(g, 6.9, 0, -10.9);
    box(drumTower, 3.2, 5.6, 3.0, texMat("rammed", TEX.rammed(), 2, 3), 0, 0, 0, 0, true);
    box(drumTower, 3.9, 2.1, 3.7, "#e0d4ba", 0, 5.6, 0, 0, true);
    cyl(drumTower, 0.85, 0.85, 0.95, "#a63a2a", 0, 6.15, 1.45, 18, true).rotation.x = Math.PI / 2;
    ball(drumTower, 0.78, "#e8dfce", 0, 6.62, 1.95, 1, 1, 0.2);
    tiledRoof(drumTower, 4.8, 4.5, 1.3, 7.7, 0);
    drumTower.traverse((o) => { o.castShadow = false; });
    addCollider("market", 6.9, 3.8, -10.9, 3.4, 7.6, 3.2);
    // foreground parallax: cart wheel/firewood L, garlic top, awning pole R
    fg(g, "marketOxCart", place(A, g, "oxCart", -5.9, 3.25, { ry: 1.15, seed: 99 }));
    fg(g, "marketGarlic", place(A, g, "vegStall", 5.5, 3.25, { ry: -0.4, seed: 100 }));
    fg(g, "marketStallEdge", place(A, g, "marketStall", 6.3, 3.3, { ry: -0.55, c: "#44586e", seed: 101 }));
    fg(g, "marketBirdcage", place(A, g, "birdcages", -5.1, 3.25, { y: 3.9, seed: 102 }));
    fg(g, "marketAwningBack", place(A, g, "marketStall", -6.4, 3.25, { ry: Math.PI - 0.3, c: "#a85a3c", seed: 113 }));
  }

  // ================= x=64 WEST GATE ROAD =================
  {
    const g = station("gate");
    // road strip through the gate + millet fields either side (no slab):
    // the road is the story here, fields fill everything beside it
    const roadStrip = box(g, 3.7, 0.14, 13.6, texMat("paving", TEX.paving(), 1.4, 7),
      0, -0.05, -2.8, 0, true); // z +4 .. -9.6, into the passage
    roadStrip.castShadow = false;
    const roadWest = box(g, 2.6, 0.12, 6.6, texMat("paving", TEX.paving(), 1, 4),
      0, -0.06, -12.9); // narrowing beyond the gate
    roadWest.castShadow = false;
    for (const sx of [-1, 1]) {
      const field = box(g, 6.8, 0.12, 12.4, sx < 0
        ? texMat("loess", TEX.loess(), 4, 6) : mat("#a8a86e"),
        sx * 5.85, -0.14, -2.4);
      field.castShadow = false;
      const drain = box(g, 0.42, 0.1, 9.2, "#6a563e", sx * 2.12, -0.02, -0.6);
      drain.castShadow = false;
      box(g, 0.22, 0.16, 9.2, texMat("paving", TEX.paving(), 1, 8), sx * 2.42, -0.02, -0.6);
    }
    for (const [mx, mz, ms] of [[-5.2, -1.8, 1.15], [5.4, -2.0, 1.1],
      [-8.4, -5.9, 1.2], [8.6, -5.7, 1.15], [-5.6, 1.6, 1.0], [6.0, 1.4, 1.05]] as const)
      place(A, g, "milletPatch", mx, mz, { s: ms, ry: mx * 0.06, seed: 420 + Math.floor(mx * 3 + mz) });
    floorDecal(g, -1.65, -3.4, 2.0, 1.6, "#3a3648", 0.24, 0.1); // map board AO
    practical(g, -1.65, 2.6, -2.6, "#ffd9a0", 16, 0.05, 1.7); // map board glow
    skyProps(g, 430);
    scatterFloor(g, 431, 17, 3.4, -8.6, 70);
    lowFg(g, 432);
    // massive rammed-earth city wall (battered, compaction bands) with gate gap
    for (const sx of [-1, 1]) {
      const wallSeg = box(g, 11.5, 7.6, 2.6, texMat("rammed", TEX.rammed(), 6, 4),
        sx * 8.35, 0, -9.6, 0, true);
      wallSeg.rotation.z = sx * -0.012;
      box(g, 11.7, 0.55, 3.1, texMat("paving", TEX.paving(), 8, 2), sx * 8.35, 7.6, -9.6, 0, true);
      // parapet + drainage spouts + patched sections
      for (let i = 0; i < 7; i++)
        box(g, 0.85, 0.72, 0.5, "#a9855a", sx * (3.6 + i * 1.55), 8.15, -8.35, 0, true);
      for (let i = 0; i < 3; i++)
        cyl(g, 0.11, 0.13, 0.75, "#8a8578", sx * (4.6 + i * 3.4), 6.7, -8.15, 9).rotation.x = 1.15;
      box(g, 2.3, 2.8, 0.16, "#bb9a6c", sx * 6.4, 1.6, -8.22);
      // flanking watch turret
      const turret = grp(g, sx * 13.6, 0, -9.4);
      cyl(turret, 1.65, 1.95, 8.6, texMat("rammed", TEX.rammed(), 3, 4), 0, 0, 0, 12, true);
      box(turret, 3.3, 1.9, 3.3, "#e0d4ba", 0, 8.6, 0, 0, true);
      tiledRoof(turret, 4.2, 4.2, 1.25, 10.5, 0);
    }
    // gate opening: lintel, iron-studded doors (swing wider at arrival)
    box(g, 6.4, 1.5, 2.9, texMat("rammed", TEX.rammed(), 3, 1), 0, 5.9, -9.6, 0, true);
    box(g, 5.6, 0.62, 0.7, "#5a3428", 0, 5.55, -8.55, 0, true);
    box(g, 5.4, 5.6, 0.4, "#241a14", 0, 0, -10.55); // dark passage
    const doorL = grp(g, -2.55, 0, -8.7);
    const doorR = grp(g, 2.55, 0, -8.7);
    for (const [door, sx] of [[doorL, 1], [doorR, -1]] as const) {
      box(door, 2.5, 5.45, 0.22, "#6e3a2a", sx * 1.25, 0, 0, 0, true);
      for (let band = 0; band < 4; band++)
        box(door, 2.54, 0.3, 0.08, "#3a3630", sx * 1.25, 0.55 + band * 1.45, 0.15);
      const studs: Inst[] = [];
      for (let row = 0; row < 7; row++) for (let col = 0; col < 5; col++)
        studs.push({ x: sx * (0.35 + col * 0.48), y: 0.55 + row * 0.72, z: 0.16 });
      instanced(door, geo("gateStud", () => new THREE.SphereGeometry(0.065, 8, 6)), mat("#4a4038"), studs);
      torus(door, 0.3, 0.045, "#35302c", sx * 2.05, 2.55, 0.22);
      ball(door, 0.11, "#35302c", sx * 2.05, 2.88, 0.16);
    }
    A.gateDoors = { l: doorL, r: doorR };
    // gate tower above (two-storey, vermilion pillars, lattice, tiled hip roof)
    box(g, 7.6, 0.5, 4.6, texMat("paving", TEX.paving(), 4, 2), 0, 7.35, -9.6, 0, true);
    box(g, 6.8, 2.9, 0.55, texMat("whitewash", TEX.whitewash(), 3, 1), 0, 7.85, -11.35, 0, true);
    for (const px of [-3.1, -1.55, 0, 1.55, 3.1])
      place(A, g, "vermilionPillar", px, -8.15, { s: 0.68, y: 7.85 });
    box(g, 7.2, 0.42, 0.5, "#7a3326", 0, 10.95, -8.15, 0, true);
    for (const lx of [-2.3, 2.3])
      box(g, 1.7, 1.9, 0.12, texMat("lattice", TEX.lattice(), 1, 1), lx, 8.35, -11.02);
    tiledRoof(g, 8.6, 5.6, 1.85, 11.4, -9.7);
    // WEST GATE hero sign: full readable geometry (5.3x1.5 board, lettering
    // scaled UP with the board), hung forward of the pillars under the beam,
    // vermilion/cream contrast + flanking lanterns — complete in wide shots
    box(g, 5.9, 0.22, 0.3, "#5a3428", 0, 10.78, -7.62, 0, true); // hanger beam
    for (const sx of [-2.35, 2.35])
      tube(g, [sx, 10.78, -7.62], [sx, 10.62, -7.55], 0.035, "#c9a44c"); // gilt hangers
    sign(g, "雍門", "WEST GATE", 0, 9.85, -7.5, 5.3, 1.5,
      { bg: "#8c2f24", fg: "#f6e7c2", trim: "#e8c87a" });
    place(A, g, "hangingLantern", -3.55, -7.55, { y: 10.75, s: 1.15, seed: 170 });
    place(A, g, "hangingLantern", 3.55, -7.55, { y: 10.75, s: 1.15, seed: 171 });
    // dry ditch + stone causeway bridge with reeds
    const ditch = box(g, 17, 0.32, 2.3, "#6a563e", 0, -0.18, -5.9);
    ditch.castShadow = false;
    for (let i = 0; i < 7; i++)
      box(g, 2.9, 0.18, 0.62, texMat("paving", TEX.paving(), 2, 1), 0, 0.12, -7.15 + i * 0.44, (i % 2 - 0.5) * 0.03, i === 3);
    for (const sx of [-1.62, 1.62]) box(g, 0.28, 0.52, 3.1, "#9a958a", sx, 0.18, -5.85, 0, true);
    const reeds: Inst[] = [];
    for (let i = 0; i < 70; i++) {
      const rx = (r() - 0.5) * 16;
      if (Math.abs(rx) < 2.1) continue;
      reeds.push({ x: rx, y: 0.32, z: -5.9 + (r() - 0.5) * 1.9, s: 0.7 + r() * 0.8,
        ry: r() * 3, rz: (r() - 0.5) * 0.3, c: ["#6f8f5a", "#7d9a62", "#a8b878"][i % 3] });
    }
    instanced(g, geo("ditchReed", () => new THREE.ConeGeometry(0.05, 0.85, 5)), mat("#ffffff"), reeds);
    // gate-side dressing
    place(A, g, "guardPost", -4.9, -6.9, { ry: 0.22, seed: 103 });
// v3 removed cropped secondary board: sign(g, "門候", "GATE GUARD", -4.9, 3.4, -6.15, 2.25, 0.78, { ry: 0.22 });
    place(A, g, "horseTrough", 4.6, -6.6, { ry: -0.18 });
    buildHorse(A, g);
    place(A, g, "relayPennant", 4.75, -5.15, { seed: 104 }); // whole-out of shot16 (agent10)
    place(A, g, "noticeBoard", -3.55, -7.55, { ry: 0.12, s: 0.92, seed: 105 });
    place(A, g, "milestone", -3.3, -2.7, { s: 1.18, ry: 0.14 });
// v3 removed cropped secondary board: sign(g, "洛陽三十里", "LUOYANG · 30 LI", -3.3, 1.4, -2.42, 2.25, 0.74, { ry: 0.14 });
    // finale: schematic map board with draw-on direction line (NO jar at the
    // gate per shots contract — messenger gallops through the anchor lane);
    // low relay crates dress the east roadside instead
    box(g, 1.15, 0.5, 0.85, texMat("timber", TEX.timber()), 3.1, 0, -2.6, -0.15, true);
    box(g, 0.9, 0.4, 0.7, texMat("timber", TEX.timber()), 3.05, 0.5, -2.6, 0.1, true);
    const mapBoard = grp(g, -1.65, 0, -3.55, 0.16);
    A.mapBoard = mapBoard; // v8 agent04: shots16-17 hide, shot18 reveal
    for (const sx of [-1.55, 1.55]) {
      const leg = box(mapBoard, 0.15, 2.9, 0.15, texMat("timber", TEX.timber()), sx, 0, -0.3);
      leg.rotation.x = 0.16;
      box(mapBoard, 0.15, 1.1, 0.15, "#6e4a2f", sx, 0, 0.5);
    }
    box(mapBoard, 3.6, 2.75, 0.12, texMat("timber", TEX.timber()), 0, 0.72, 0, 0, true);
    const mapFace = mesh(mapBoard, geo("finaleMapFace", () => new THREE.PlaneGeometry(3.42, 2.57)),
      new THREE.MeshBasicMaterial({ map: TEX.map() }), 0, 2.1, 0.075);
    mapFace.castShadow = false;
    // direction line segments Luoyang (right) -> quake (left/west), draw-on by u
    const lineMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#b03a2e") });
    for (let i = 0; i < 26; i++) {
      const t0 = i / 26, t1 = (i + 1) / 26;
      const x0 = 1.22 - t0 * 2.44, x1 = 1.22 - t1 * 2.44;
      const y0 = 2.1 + Math.sin(t0 * Math.PI) * 0.34, y1 = 2.1 + Math.sin(t1 * Math.PI) * 0.34;
      const seg = tube(mapBoard, [x0, y0, 0.11], [x1, y1, 0.11], 0.028, lineMat);
      seg.castShadow = false;
      seg.visible = false;
      A.mapLine.push(seg);
    }
    const pulse = torus(mapBoard, 0.22, 0.03, basic("#b03a2e", 0.85), -1.22, 2.1, 0.12);
    pulse.castShadow = false;
    A.mapPulse = pulse;
    // secondary board: hidden for shot17 only (f1206-1287, cropped there);
    // whole + readable in shots 16/18 — toggled in update() by frame.
    // v6 agent10: x -0.5 -> -0.20 so shot18 last frame keeps it whole.
    A.about400Sign = sign(g, "四百里", "ABOUT 400 MILES WEST", -0.20, 3.78, -3.4, 2.4, 0.64, { posts: true, ry: 0.16 }); // v8 agent04: y3.02->3.78, rider sar se oopar poora readable
    // road west: fields, relay station, hut, scarecrow, ditch, trees, mountains
    place(A, g, "milletPatch", -7.6, -3.4, { ry: 0.15, seed: 106 });
    place(A, g, "milletPatch", 8.2, -3.2, { ry: -0.1, seed: 107 });
    place(A, g, "scarecrow", -6.4, -2.2, { ry: 0.4, seed: 108 });
    place(A, g, "farmerHut", -9.2, -7.0, { ry: 0.42, s: 0.95, seed: 109 });
    place(A, g, "brokenWheel", -5.15, -1.35, { ry: 0.7 });
    place(A, g, "deadTree", 7.15, -5.3, { s: 1.05, ry: 0.4 });
    for (const [tx, tz, ts] of [[-9.5, -5.6, 1.0], [11.5, -4.6, 0.92], [-12.5, -4.2, 1.08]] as const)
      place(A, g, "roadTree", tx, tz, { s: ts, seed: Math.floor(tx) + 140 });
    // irrigation ditch + sluice + bucket
    const irr = box(g, 7.5, 0.16, 0.85, "#5e7a72", -8.6, 0.02, -1.15, 0.1);
    irr.castShadow = false;
    const irrWater = box(g, 7.3, 0.05, 0.62, basic("#8fc0cc", 0.92), -8.6, 0.12, -1.15, 0.1);
    irrWater.castShadow = false;
    box(g, 0.7, 0.75, 1.0, texMat("timber", TEX.timber()), -5.6, 0, -1.35, 0.1, true);
    cyl(g, 0.17, 0.13, 0.26, "#8a6a4a", -5.15, 0.55, -0.75, 10, true);
    tube(g, [-5.6, 0.95, -1.1], [-5.15, 0.82, -0.75], 0.016, "#a8905e");
    // relay station compound mid-distance (north side)
    const relay = grp(g, 8.7, 0, -7.7, -0.34); // east side, inside the set
    box(relay, 5.6, 2.1, 0.5, texMat("rammed", TEX.rammed(), 3, 1), 0, 0, -2.0, 0, true);
    box(relay, 0.5, 2.1, 4.4, texMat("rammed", TEX.rammed(), 2, 1), -2.8, 0, 0, 0, true);
    box(relay, 0.5, 2.1, 4.4, texMat("rammed", TEX.rammed(), 2, 1), 2.8, 0, 0, 0, true);
    box(relay, 4.6, 2.5, 0.5, texMat("whitewash", TEX.whitewash(), 2, 1), 0, 0, -1.55, 0, true);
    tiledRoof(relay, 5.6, 3.4, 1.0, 2.5, -1.2);
    sign(relay, "驛站", "RELAY STATION", 0, 2.9, 2.15, 2.85, 0.86, { posts: true });
    cone(relay, 0.8, 1.45, "#d8b878", 1.85, 0, 0.7, 12, true); // haystack
    place(A, relay, "relayPennant", -2.35, 1.9, { s: 0.78, seed: 110 });
    // layered mountain ranges + pass notch + beacon tower (the west)
    const mtnCols = ["#8a9ab0", "#7a8aa0", "#67788e", "#5a6c84"];
    for (let layer = 0; layer < 3; layer++) {
      for (let i = 0; i < 7; i++) {
        const mx = -34 + i * 11 + layer * 4 + r() * 3;
        if (layer === 2 && i === 3) continue; // pass notch where road disappears
        const mh = 7.5 + layer * 3.4 + r() * 3.5;
        const mtn = cone(g, 6.5 + r() * 3.5, mh, mtnCols[Math.min(3, layer + (i % 2))],
          mx, -0.4, -34 - layer * 9 - r() * 4, 7, true);
        mtn.scale.z = 0.62;
        mtn.castShadow = false; mtn.receiveShadow = false;
        const cap = cone(g, (6.5) * 0.3, mh * 0.3, "#eef0ea", mx, mh * 0.68, -34 - layer * 9, 7);
        cap.scale.z = 0.62; cap.castShadow = false;
      }
    }
    place(A, g, "beaconTower", -19.5, -27, { s: 1.25, ry: 0.2 });
    // terraced foothill bands
    for (let i = 0; i < 4; i++) {
      const terr = box(g, 15 - i * 2.4, 0.55, 2.2, i % 2 ? "#8a9a72" : "#9aa87e",
        -17.5, i * 0.55, -19.5 - i * 1.9, 0.08, true);
      terr.castShadow = false;
    }
    // foreground parallax: milestone edge, tree trunk, millet heads, trough
    fg(g, "gateMilestone", place(A, g, "milestone", -5.15, 3.3, { s: 1.3, ry: 0.3 }));
    fg(g, "gateTree", place(A, g, "roadTree", 5.65, 3.25, { s: 1.18, seed: 111 }));
    fg(g, "gateMillet", place(A, g, "milletPatch", 5.1, 3.25, { ry: 0.3, seed: 112 }));
    fg(g, "gateTrough", place(A, g, "horseTrough", -5.1, 3.25, { ry: 0.45 }));
  }

  // ================= x=80 OBSERVATORY TERRACE (night, new set) =================
  {
    const g = station("terrace");
    // stone-slab rooftop: parapet on 3 sides, low south parapet segments
    // (centre open for camera), jar installation copy,
    // armillary + gnomon, city lights + west road lanterns below, stars
    floorSlab(g, 15, 14.5, -3.75, texMat("paving", TEX.paving(), 11, 11), 0, true); // v7 agent04: tile 0.455x0.330m (was 7,7 dev-tiles)
    // parapets with tile coping
    const parapet = (cx: number, cz: number, w: number, d: number, h: number) => {
      box(g, w, h, d, texMat("rammed", TEX.rammed(), Math.max(2, Math.round(w / 2)), 1),
        cx, 0, cz, 0, true);
      box(g, w === 0.55 ? 0.85 : w + 0.25, 0.16, d === 0.55 ? 0.85 : d + 0.25,
        texMat("rooftile", TEX.roofTile(), Math.max(2, Math.round(w / 1.6)), 1),
        cx, h, cz);
      addCollider("terrace", cx, h / 2, cz, w, h, d);
    };
    parapet(0, -10.8, 15, 0.55, 1.05); // north
    parapet(-7.2, -3.75, 0.55, 14.5, 1.05); // west
    parapet(7.2, -3.75, 0.55, 14.5, 1.05); // east
    parapet(-4.9, 3.4, 5.2, 0.55, 0.55); // south-west segment (FG edge)
    parapet(4.9, 3.4, 5.2, 0.55, 0.55); // south-east segment
    for (const [px, pz] of [[-7.2, -10.8], [7.2, -10.8], [-7.2, 3.4], [7.2, 3.4]] as const) {
      box(g, 0.7, 1.35, 0.7, "#8a8578", px, 0, pz, 0, true);
      ball(g, 0.3, "#9a958a", px, 1.5, pz, 0.8);
    }
    // v7 agent04: star rings DELETE — offset wire-ellipse slab par
    // hula-hoop parhti thi; grounding plinth + AO + lantern avenue se hai.
    // jar at CONTRACT anchor (0,0,-0.6) scale 1 on flush circular plinth
    // (lantern avenue now frames the anchor)
    cyl(g, 1.3, 1.4, 0.1, texMat("paving", TEX.paving(), 4, 1), 0, -0.05, -0.6, 28); // v7: ink ellipse hatao
    addJar(g, "terrace", JAR_ANCHOR_LOCAL.x, JAR_ANCHOR_LOCAL.y, JAR_ANCHOR_LOCAL.z, { scale: 1 });
    addCollider("terrace", 0, 1.07, -0.6, 2.0, 2.15, 2.0);
    floorDecal(g, 0, -0.6, 1.35, 1.35, "#2e2620", 0.18, 0.03); // AO warm halka (fix04)
    // instruments: armillary hero, gnomon (moved from jar hall), sighting tube
    place(A, g, "armillary", 3.2, -6.7, { s: 1.3, seed: 501 });
    addCollider("terrace", 3.2, 1.4, -6.7, 2.2, 2.8, 2.2);
    place(A, g, "gnomon", -3.4, -6.9, { ry: 0.2 });
    addCollider("terrace", -3.4, 1.3, -7.3, 1.2, 2.6, 2.6);
    const sight = grp(g, -1.6, 0, -9.7, 0.15); // Han sighting tube to the sky
    cyl(sight, 0.34, 0.42, 0.5, "#8a8578", 0, 0, 0, 12, true);
    cyl(sight, 0.09, 0.11, 1.05, "#6f5c34", 0, 0.5, 0, 10);
    const tubeMesh = cyl(sight, 0.085, 0.105, 2.3, "#a87a3a", 0, 1.35, -0.55, 12, true);
    tubeMesh.rotation.x = 0.72;
    torus(sight, 0.13, 0.025, "#c99a4e", 0, 2.12, -1.28, 0.72);
    ball(sight, 0.06, basic("#f2e3bc", 0.95), 0, 2.16, -1.32).castShadow = false;
    // corner shed (threshold): scroll shelves inside, lamp glow, ajar door
    const shed = grp(g, -6.0, 0, -9.55);
    box(shed, 3.2, 2.9, 0.45, texMat("rammed", TEX.rammed(), 2, 2), 0, 0, -1.35, 0, true);
    box(shed, 0.45, 2.9, 3.1, texMat("rammed", TEX.rammed(), 2, 2), -1.45, 0, 0, 0, true);
    box(shed, 0.45, 2.9, 3.1, texMat("rammed", TEX.rammed(), 2, 2), 1.45, 0, 0, 0, true);
    box(shed, 1.05, 2.9, 0.4, texMat("whitewash", TEX.whitewash(), 1, 2), -1.1, 0, 1.45, 0, true);
    box(shed, 1.05, 2.9, 0.4, texMat("whitewash", TEX.whitewash(), 1, 2), 1.1, 0, 1.45, 0, true);
    box(shed, 3.3, 0.65, 0.42, texMat("whitewash", TEX.whitewash(), 2, 1), 0, 2.25, 1.45, 0, true);
    const shedGlow = mesh(shed, geo("shedGlow", () => new THREE.PlaneGeometry(1.05, 2.2)),
      basic("#ffca7a", 0.9), 0, 1.12, 1.2);
    shedGlow.castShadow = false;
    const shedDoor = box(shed, 0.09, 2.2, 0.95, "#5a2e24", 0.62, 0, 1.72, 0, true);
    shedDoor.rotation.y = -0.75;
    tiledRoof(shed, 4.1, 3.9, 0.95, 2.9, 0);
    place(A, shed, "scrollShelf", -0.75, -0.85, { seed: 502 }).scale.setScalar(0.8);
    place(A, shed, "oilLamp", 0.85, 0.5, { seed: 503 });
    // v6.1 fix11: board north parapet ke saamne, bara + posts (shot22/1
    // sign sliver khatam). QA literal: HERO_SIGNS terrace center
    // [78.0, 4.45, -10.5] size [3.6, 1.15]. (v8 agent02: y3.6->4.45, guard plume/spear se oopar)
    sign(g, "靈臺", "LINGTAI · OBSERVATORY", -2.0, 4.45, -10.5, 3.6, 1.15, { bg: "#2e3448", posts: true });
    addCollider("terrace", -6.0, 1.6, -9.55, 3.4, 3.2, 3.4);
    // star map board against north parapet + desk/charts + water clock
    const mapBoard = grp(g, 5.9, 0, -10.25, -0.12);
    box(mapBoard, 2.5, 1.9, 0.12, "#5a4632", 0, 0.55, 0, 0, true);
    const mapFace = mesh(mapBoard, geo("terraceStarMap", () => new THREE.PlaneGeometry(2.3, 1.7)),
      new THREE.MeshBasicMaterial({ map: TEX.starMap() }), 0, 1.5, 0.075);
    mapFace.castShadow = false;
    for (const sx of [-1.05, 1.05]) box(mapBoard, 0.13, 0.6, 0.13, "#6e4a2f", sx, 0, 0.25);
    place(A, g, "deskSet", -4.6, -4.2, { ry: 0.25, seed: 504 });
    place(A, g, "waterClock", 5.7, -8.5, { ry: -0.3, seed: 505 });
    place(A, g, "waterBowl", 1.95, -3.15, { seed: 506 }); // stars reflected
    place(A, g, "brazier", -5.8, -2.6, { seed: 507 });
    place(A, g, "pineTree", 6.35, -9.55, { s: 0.95, seed: 508 });
    place(A, g, "courtBanner", 6.55, -5.4, { s: 0.8, seed: 509 }); // v7 agent04: ending crop margin (position same)
    place(A, g, "stoneLantern", -6.6, 2.6, { seed: 510 });
    place(A, g, "stoneLantern", 6.6, 2.6, { seed: 511 });
    for (const [lx, lz, ls] of [[-4.5, -3, 512], [4.5, -3, 513], [0.6, -8.9, 514]] as const) {
      place(A, g, "oilLamp", lx, lz, { seed: ls });
      floorDecal(g, lx, lz, 1.5, 1.5, "#f0a84e", 0.3);
    }
    place(A, g, "hangingLantern", -4.35, -7.9, { y: 3.6, seed: 515 });
    practical(g, 0, 3.0, -1.6, "#ffca7a", 30, 0.12, 0.4); // lamp pool over anchor jar
    practical(g, -6.0, 1.8, -8.6, "#ffb45e", 16, 0.18, 2.4); // shed glow
    // city below: dark roof ridges + lit windows, west road lantern line
    backdropHouses(g, 520, -15.5, -3.4, 8, 24, true);
    backdropHouses(g, 521, -22, -5.6, 7, 30, true);
    const roadLights: Inst[] = [];
    for (let i = 0; i < 14; i++)
      roadLights.push({ x: -3.5 - i * 1.55, y: -2.6 - i * 0.32, z: -14.5 - i * 1.35,
        s: 1 - i * 0.045 });
    const rl = instanced(g, geo("roadLantern", () => new THREE.SphereGeometry(0.17, 9, 7)),
      basic("#ffd98a", 0.96), roadLights);
    rl.castShadow = false;
    // stars + moon (scoped to terrace; sky dome/fog stay with lights.ts)
    {
      const n = 420, pos = new Float32Array(n * 3), sr = rngOf(999);
      for (let i = 0; i < n; i++) {
        pos[i * 3] = (sr() - 0.5) * 76;
        pos[i * 3 + 1] = 7 + sr() * 30;
        pos[i * 3 + 2] = -26 - sr() * 30;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
        color: new THREE.Color("#f4f0e2"), size: 0.14, transparent: true,
        opacity: 0.92, depthWrite: false }));
      stars.castShadow = false;
      g.add(stars);
      const moon = ball(g, 1.55, basic("#eef0e4", 0.98), -15, 19.5, -52, 1, 1, 0.18);
      moon.castShadow = false;
      const halo = ball(g, 2.5, basic("#cdd8f0", 0.22), -15, 19.5, -52.6, 1, 1, 0.12);
      halo.castShadow = false;
    }
    skyProps(g, 530); // night clouds drift over the terrace
    scatterFloor(g, 531, 14.4, 3.1, -10.4, 45);
    lowFg(g, 532, true); // soft (fix04: centre disc delete)
    // ending hero framing: warm lantern avenue leads the eye
    // from the south slab to the anchor jar (x0,z-0.6); props flank the acting
    // lane (|x|>=2.5) or lie flat, so finale figures stay unobstructed
    for (const [lx, lz, ls] of [[-2.7, -2.3, 550], [2.7, -2.3, 551],
      [-3.5, 0.7, 552], [3.5, 0.7, 553]] as const) {
      place(A, g, "stoneLantern", lx, lz, { s: 0.72, seed: ls });
      floorDecal(g, lx, lz, 1.35, 1.35, "#f0a84e", 0.34);
      ball(g, 0.14, basic("#ffd98a", 0.97), lx, 1.0, lz + 0.16, 1, 1, 0.5).castShadow = false;
    }
    // v6.1 fix04: brick path slabs + gilt studs DELETE (caption band square)
    place(A, g, "hangingLantern", -4.6, 2.9, { y: 4.3, s: 1.2, seed: 560 }); // top-corner frame
    place(A, g, "hangingLantern", 4.6, 2.9, { y: 4.3, s: 1.2, seed: 561 });
    practical(g, 0, 2.6, -2.4, "#ffca7a", 20, 0.1, 1.1); // hero pool over path/jar
    // FG occluders: sighting rings BR, lamp BL, pine edge — all |x|>=4.8
    const fgRings = grp(g, 5.7, 0, 3.15);
    cyl(fgRings, 0.3, 0.38, 0.4, "#8a8578", 0, 0, 0, 12, true);
    cyl(fgRings, 0.07, 0.09, 1.5, "#6f5c34", 0, 0.4, 0, 9);
    const ringSway = grp(fgRings, 0, 2.35, 0);
    const ringGrp = grp(ringSway, 0, 0, 0);
    ringGrp.rotation.z = 0.5;
    torus(ringGrp, 0.72, 0.04, "#a87a3a", 0, 0, 0, Math.PI / 2);
    torus(ringGrp, 0.64, 0.035, "#d9a854", 0, 0, 0);
    torus(ringGrp, 0.55, 0.03, "#8a5f2c", 0, 0, 0, 0.6, 0.8);
    ball(ringGrp, 0.11, "#44586e", 0, 0, 0);
    A.flags.push({ g: ringSway, phase: 5.3, amp: 0.045 });
    fg(g, "terraceRings", fgRings);
    fg(g, "terraceLamp", place(A, g, "oilLamp", -5.2, 3.25, { seed: 540 }));
    fg(g, "terracePine", place(A, g, "pineTree", -6.1, 3.2, { s: 0.85, seed: 541, c: "ground" }));
  }

  // ---------- ball state by frame (pure; every jar copy syncs) ----------
  const dropStateAt = (u: number): Record<StationKey, number> => {
    const p = ballStateAtFrame(clamp01(u) * 1770).p;
    return { palace: p, workshop: p, jarHall: p, market: p, gate: p, terrace: p };
  };
  jars.forEach((jar) => {
    jar.dropAt = (u: number) => dropStateAt(u)[jar.station as StationKey] ?? 0;
  });

  // ---------- update: pure function of (frame, u), absolute values ----------
  function update(frame: number, u: number): void {
    const t = frame / 30;
    void u; // frame is the master clock; u kept for API compat
    const ball = ballStateAtFrame(frame);
    // tremor envelope around the drop (world trembles, camera never)
    const tremor = smooth(700, BALL_RELEASE_FRAME, frame) *
      (1 - smooth(BALL_LAND_FRAME, BALL_LAND_FRAME + 48, frame));
    for (const f of A.flags) {
      f.g.rotation.y = Math.sin(t * 2.1 + f.phase) * f.amp;
      f.g.rotation.z = Math.sin(t * 3.0 + f.phase * 1.7) * f.amp * 0.35;
    }
    for (const l of A.lanterns) {
      l.g.rotation.z = Math.sin(t * 1.6 + l.phase) * (0.055 + tremor * 0.05);
      l.g.rotation.x = Math.cos(t * 1.25 + l.phase) * 0.04;
    }
    for (const c of A.pineCrowns) {
      c.g.rotation.z = Math.sin(t * 1.1 + c.phase) * 0.04;
      c.g.rotation.x = Math.cos(t * 0.85 + c.phase) * 0.03;
    }
    for (const f of A.flames) {
      const s = 1 + 0.15 * Math.sin(t * 9 + f.phase) + 0.07 * Math.sin(t * 23 + f.phase * 3);
      f.g.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
      f.g.rotation.z = Math.sin(t * 6.5 + f.phase) * 0.09;
    }
    for (const sm of A.smoke) {
      sm.g.rotation.z = Math.sin(t * 0.55 + sm.phase) * 0.07;
      sm.g.position.x += 0; // authored position; sway only (chunk-safe)
      sm.g.scale.y = 1 + 0.06 * Math.sin(t * 0.8 + sm.phase * 2);
    }
    for (const st of A.steam) {
      st.g.rotation.z = Math.sin(t * 1.3 + st.phase) * 0.12;
      st.g.scale.y = 1 + 0.1 * Math.sin(t * 1.7 + st.phase);
    }
    for (const c of A.clouds) c.g.position.x = c.x + Math.sin(t * 0.045 + c.phase) * 1.8;
    for (const b of A.birds) {
      b.g.position.x = -14 + ((frame * 0.05 + b.off) % 28); // local to its set
      b.g.position.y = b.y + Math.sin(t * 1.5 + b.off) * 0.55;
      b.g.rotation.z = Math.sin(t * 7 + b.off) * 0.17;
      b.g.rotation.y = 0.12 * Math.sin(t * 0.6 + b.off);
    }
    if (A.armillary) {
      // hand-turned a few degrees in jar-hall beat, settles with overshoot wobble
      const turn = smooth(561, 700, frame); // jar-hall beat, before the drop
      A.armillary.rotation.y = turn * 0.55 + Math.sin(t * 2.4) * 0.012 * (1 - turn * 0.6);
    }
    if (A.bellows) {
      // v5 agent09: pose-synced pump, phase frac((frame/30+4.3)/1.25)
      const work = smooth(327, 345, frame) * (1 - smooth(543, 561, frame)); // pumps shots 6-8 (agent02)
      const bp = ((frame / 30 + 4.3) / 1.25) % 1;
      const push = bp < 0.14 ? 0 : bp < 0.38 ? (bp - 0.14) / 0.24 : bp < 0.62 ? 1 : bp < 0.86 ? 1 - (bp - 0.62) / 0.24 : 0;
      A.bellows.rotation.z = -0.16 + 0.20 * push * work - 0.04 * (1 - work);
    }
    if (A.lampChain)
      A.lampChain.rotation.z = Math.sin(t * 1.4) * 0.02 + tremor * Math.sin(t * 7.5) * 0.055; // 2-3deg sway beat
    if (A.countingRods)
      A.countingRods.position.y = 1.86 + tremor * Math.abs(Math.sin(t * 18)) * 0.012; // rods jump 1mm
    for (const m of A.mirrors)
      m.g.rotation.z = Math.sin(t * 1.8 + m.phase) * (0.03 + tremor * 0.045);
    for (const gh of A.garlic)
      gh.g.rotation.z = Math.sin(t * 2.3 + gh.phase) * 0.09; // breeze > tremor, by design
    for (const rp of A.ripples) {
      const amp = rp.kind === "bowl" ? tremor : tremor * 0.8 + 0.12;
      rp.g.children.forEach((ring, i) => {
        const ph = (t * 0.85 + i / 3) % 1;
        const s = 0.55 + ph * 1.15;
        ring.scale.set(s * (rp.kind === "trough" ? 1.5 : 1), s, s);
        ((ring as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity =
          amp * 0.75 * (1 - ph);
      });
    }
    A.waterMats.forEach((m, i) => {
      const shimmer = 0.9 + 0.1 * Math.sin(t * 2.7 + i * 1.9);
      m.color.setRGB(0.45 * shimmer + 0.12, 0.66 * shimmer + 0.08, 0.76);
    });
    if (A.dustMotes) {
      A.dustMotes.position.y = Math.sin(t * 0.32) * 0.14;
      A.dustMotes.position.x = Math.sin(t * 0.21) * 0.2;
      (A.dustMotes.material as THREE.PointsMaterial).opacity = 0.5 + tremor * 0.3;
    }
    if (A.catTail) A.catTail.rotation.y = Math.sin(t * 1.9) * 0.16;
    // hero jars: ball state by FRAME, identical on every copy (terrace
    // shot-1 tremble -> seated -> f748 release -> f762 land -> resting)
    if (A.unveilCloth) {
      const c = unveilClothAt(frame);
      A.unveilCloth.visible = c.visible;
      A.unveilCloth.position.set(c.pos[0], c.pos[1], c.pos[2]);
      A.unveilCloth.rotation.set(c.rot[0], c.rot[1], c.rot[2]);
      A.unveilCloth.scale.set(c.scale[0], c.scale[1], c.scale[2]);
    }
    { // floor-light: ball/toad origin se draw f1365-1405, hold, off f1428
      // (v7 agent06: origin wazeh, soft gradient, tail dissolve)
      const draw = smooth(1365, 1405, frame);
      const on = frame >= 1365 && frame < 1428;
      const holdDecay = 1 - 0.30 * smooth(1413, 1427, frame);
      const paint = (list: THREE.Object3D[]) => list.forEach((seg, i) => {
        const reveal = Math.max(0, Math.min(1, draw * list.length - i));
        seg.visible = on && reveal > 0;
        ((seg as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity =
          (seg.userData.baseOpacity as number) * holdDecay * (0.35 + 0.65 * reveal);
      });
      paint(A.floorHalo); paint(A.floorLine);
      if (A.floorOrigin) {
        A.floorOrigin.visible = on;
        // pehle ball garam hota hai (f1365-1375), phir lakeer nikalti hai;
        // hold mein halka sa baqi, f1427 tak thanda
        (A.floorOrigin.material as THREE.MeshBasicMaterial).opacity =
          0.35 * smooth(1365, 1375, frame) * (1 - 0.45 * smooth(1405, 1427, frame));
      }
      if (A.floorHead && A.floorCurve) {
        A.floorHead.visible = on;
        const hp = Math.min(1, draw);
        const p = A.floorCurve.getPoint(hp);
        A.floorHead.position.set(p.x, p.y, p.z);
        const settle = smooth(1405, 1420, frame);
        const hs = (1 - 0.45 * hp)
          * (1 + 0.12 * Math.sin(t * 3.2) * smooth(1405, 1413, frame))
          * (1 - 0.40 * settle);
        A.floorHead.scale.set(hs, hs, hs);
        (A.floorHead.material as THREE.MeshBasicMaterial).opacity =
          0.95 * (0.25 + 0.75 * smooth(1365, 1378, frame))
          * (1 - 0.70 * hp) * (1 - 0.55 * settle);
      }
    }
    if (A.about400Sign) // shot17 (f1206-1287) only: board would crop (agent05)
      A.about400Sign.visible = !(frame >= 1206 && frame < 1287);
    if (A.mapBoard) // shots16-17: board aadha crop + horse ke peeche tha (v8 agent04)
      A.mapBoard.visible = !(frame >= 1131 && frame < 1287); // shot18 line-draw par reveal
    if (A.eastMarketSign) // shot14 CU (f948-1032): raised board half-crops (agent10)
      A.eastMarketSign.visible = !(frame >= 948 && frame < 1032);
    if (A.horse) {
      const h = messengerHorseAt(frame);
      A.horse.visible = h.visible;
      A.horse.position.set(h.x, h.y, h.z);
      A.horse.rotation.y = h.ry;
      const gallop = frame >= 1131 && frame < 1287;
      // v6 agent07 P1 keyframed transverse gallop, 16f cycle (scene/rig MUST
      // sync 16f + settle). v7 agent05 C: u=frame/16+LAND, u=0 landing =>
      // footfall frac FN0.64 FF0.73 HN0.91 HF0.00, suspension frac
      // 0.31-0.64, support 0.64-0.31. Stance u[0,0.31] linear planted
      // sweep; knee/hock fold peaks mid-swing u0.48. Amp ramps with track
      // speed; v7 agent05 E: cut se pehle zyada taper (1188-1206, -45%)
      // taake shot16 end par gallop-in-place / peeche sarakna na lage.
      const settle = messengerHorseSettleAt(frame);
      const ampF = gallop
        ? (0.45 + 0.55 * smooth(1131, 1168, frame)) * (1 - 0.45 * smooth(1188, 1206, frame))
        : 0;
      const LAND = [0.36, 0.27, 0.09, 0.0]; // FN FF HN HF landing offsets
      // v7 agent05 D: stance sweep +-0.92, amp front 0.40 / hind 0.46,
      // front knee stance mein seedha + swing fold gehra, hind hock angle.
      const LEG_K: [number, number][] = [[0, 0.92], [0.31, -0.92], [0.45, -0.50], [0.62, 0], [0.82, 0.70], [1, 0.92]];
      const KNEE_F: [number, number][] = [[0, -0.04], [0.12, 0.03], [0.31, -0.12], [0.48, -1.05], [0.68, -0.85], [0.88, -0.16], [1, -0.04]];
      const KNEE_H: [number, number][] = [[0, 0.10], [0.15, 0.17], [0.31, 0.26], [0.48, 0.92], [0.68, 0.72], [0.88, 0.20], [1, 0.10]];
      const kf = (keys: [number, number][], u: number, linearFirst = false) => {
        let i = 0;
        while (i < keys.length - 2 && u > keys[i + 1][0]) i++;
        const [u0, v0] = keys[i], [u1, v1] = keys[i + 1];
        let t = u1 > u0 ? (u - u0) / (u1 - u0) : 0;
        if (!(linearFirst && i === 0)) t = t * t * (3 - 2 * t); // smooth swing
        return v0 + (v1 - v0) * t;
      };
      A.horseLegs.forEach((leg, i) => {
        const knee = A.horseKnees[i];
        const hoof = A.horseHooves[i];
        if (!gallop) {
          leg.rotation.z = 0; if (knee) knee.rotation.z = 0;
          if (hoof) hoof.rotation.z = 0;
          return;
        }
        const u = ((frame / 16 + LAND[i]) % 1 + 1) % 1; // u=0 landing
        leg.rotation.z = kf(LEG_K, u, true) * (i < 2 ? 0.40 : 0.46) * ampF * settle;
        if (knee) knee.rotation.z = kf(i < 2 ? KNEE_F : KNEE_H, u) * ampF * settle;
        // v7 agent05 secondary: hoof pitch compensation (stance toe flat,
        // swing pointed) — leg+knee angle ka 60% ulta
        if (hoof) hoof.rotation.z =
          Math.max(-0.5, Math.min(0.5, -(leg.rotation.z + (knee?.rotation.z ?? 0)))) * 0.6;
      });
      // spine flex/extend + lead roll, neck counter-pitch (2f lag), tail (3f)
      // v7 agent05 C: pitch nose-up hind-support (frac ~0.95) par, phase
      // -0.70 (purana -0.55 support mein ulta peak deta tha).
      if (A.horseBody) {
        A.horseBody.rotation.z = gallop ? 0.045 * Math.sin(2 * Math.PI * (frame / 16 - 0.70)) * settle : 0;
        A.horseBody.rotation.x = gallop ? 0.018 * Math.sin(2 * Math.PI * frame / 16 + 0.4) * settle : 0;
      }
      if (A.horseNeck)
        A.horseNeck.rotation.z = gallop ? 0.030 * Math.sin(2 * Math.PI * ((frame - 2) / 16 - 0.70)) * settle : 0;
      if (A.horseTail)
        A.horseTail.rotation.y = gallop ? 0.12 * Math.sin(2 * Math.PI * (frame - 3) / 16) * settle : 0;
      // v7 agent05 A: rider tangen seat se lagged halka swing
      A.riderLegs.forEach((l) => {
        l.rotation.z = gallop ? 0.05 * Math.sin(2 * Math.PI * (frame / 16 - 0.47)) * settle : 0;
      });
    }
    for (const jar of jars) {
      setJarDrop(jar, ball.p, ball.tremble, frame);
      // lid slide: workshop jar only, ajar f477 -> closed eclipse f552
      if (jar.station === "workshop") {
        const open = frame < 477 || frame >= 561 ? 0
          : frame < 500 ? 1 : 1 - smooth(500, 552, frame);
        jar.lid.position.set(0.44 * open, 1.84 + 0.18 * open, 0.10 * open);
        jar.lid.rotation.set(0, 0.24 * open, -0.12 * open);
      } else {
        jar.lid.position.set(0, 1.84, 0);
        jar.lid.rotation.set(0, 0, 0);
      }
      if (jar.turntable)
        jar.turntable.rotation.y = 0; // anchor lock: ECU aim/ball coords never move
    }
    // practicals: furnace flicker syncs with bellows phase (sin t*2.6)
    for (const pr of A.practicals) {
      const bellowsPush = Math.max(0, Math.sin(t * 2.6 - 0.6));
      pr.light.intensity = pr.base * (1 + pr.flicker *
        (0.55 * bellowsPush + 0.3 * Math.sin(t * 11 + pr.phase) +
         0.15 * Math.sin(t * 23 + pr.phase * 3) - 0.35));
    }
    // finale map line draws on + quake pulse; gate doors swing for messenger
    const mapP = smooth(1287, 1400, frame); // direction line, shot 18
    A.mapLine.forEach((seg, i) => { seg.visible = i < mapP * A.mapLine.length; });
    if (A.mapPulse) {
      const pulse = 1 + 0.22 * Math.sin(t * 3.4) * mapP;
      A.mapPulse.scale.set(pulse, pulse, 1);
      (A.mapPulse.material as THREE.MeshBasicMaterial).opacity = 0.25 + 0.6 * mapP;
    }
    if (A.gateDoors) {
      const open = 0.16 + smooth(1131, 1287, frame) * 0.62; // messenger arrival
      A.gateDoors.l.rotation.y = -open;
      A.gateDoors.r.rotation.y = open;
    }
  }
  update(0, 0);

  // visibility: only the active place renders (null = all, for QA stills)
  const placeGroups: Record<PlaceId, THREE.Group> = {
    palace: stationGroups.palace, workshop: stationGroups.workshop,
    jarHall: stationGroups.jarHall, market: stationGroups.market,
    westGate: stationGroups.gate, terrace: stationGroups.terrace,
  };
  const setPlace = (place: PlaceId | StationKey | null): void => {
    const key: StationKey | null = place === null ? null
      : place === "westGate" ? "gate" : place;
    (Object.keys(stationGroups) as StationKey[]).forEach((k) => {
      stationGroups[k].visible = key === null || k === key;
    });
  };

  let meshCount = 0;
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshCount++; });
  const inventory = PROP_NAMES.map((n) => `${n} x${usage.get(n) ?? 0}`);
  if (helpers.onSign) signs.forEach((s) => helpers.onSign!(s));
  if (scene) scene.add(root);
  return {
    root, update, setPlace, colliders, meshCount, signs: [...signs], inventory,
    jars, stationGroups, placeGroups, dropStateAt,
  };
}
export const ENVIRONMENT_INVENTORY = PROP_NAMES;
