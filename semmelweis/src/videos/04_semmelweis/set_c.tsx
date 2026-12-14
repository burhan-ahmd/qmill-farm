// SET C — Semmelweis, Vienna 1847 (agent 6/24): (1) Autopsy Room door + Chlorinated-Lime basin
// station (HERO SET), (2) Lecture Hall with mortality blackboard 18.3% -> 2.2%.
// Spec: environment/v2/set-C-autopsy-basin-lecture.md (panels C1/C2). Style follows piggly
// set.tsx: flat toon + ink trim, canvas-painted diegetic text, cached materials, offsets >=0.01,
// never coplanar. STANDALONE on purpose: imports only react + three (own toon ramp), so the
// integrator can drop this file into the story folder unchanged. NO characters (cast agents own
// them), NO gore: autopsy interior is never shown — frosted glass, soft skeleton silhouette,
// covered shapes and charts only.
//
// LOCAL COORDINATES (both sets): origin = floor centre, +z toward camera, back wall z=-1.7,
// floor runs z=-1.7..+2.9, x=-3.9..+3.9, wall top y=5.6 (vault ribs land on it). Character height ~1.7, door 2.95 tall.
// Geography LOCKED (spec): autopsy door LEFT, basin centre-foreground, maternity-ward arrow
// points left / exit path runs rightward past the basin. Basin = white enamel + green band +
// milky water (same basin reappears at ward entrance; modern steel echo in finale).
//
// USAGE:
//   <AutopsyBasinSet f={frame} wash={0..1} doorOpen={0..1} position rotation scale />
//   <LectureHallSet  f={frame} chart={0..1} />   // chart drives bar draw-on + % reveal
//   <HeroBasin f wash sign />                    // reusable basin station alone
//   <LectureBlackboard chart />                  // reusable board alone
//   <SetC which="autopsy" | "lecture" ... />     // switch wrapper (default export)
// f = frame @30fps: ripples/bubbles/candle/lamp/dust animate deterministically from f.
// wash = basin emphasis (shaft + water glow + ripple amplitude) for Semmelweis's order beat.
// doorOpen rotates the autopsy door on its left hinge (frosted glow only, interior stays dark).
import React from 'react';
import * as THREE from 'three';

export type V3 = [number, number, number];
export type SetCProps = {
  f?: number;                 // frame @30fps (animation clock)
  wash?: number;              // 0..1 basin emphasis
  chart?: number;             // 0..1 blackboard bars draw-on
  doorOpen?: number;          // 0..1 autopsy door swing
  position?: V3; rotation?: V3; scale?: number | V3;
};
/** staging / camera anchors in local set coordinates */
export const SET_C_ANCHORS = {
  autopsyDoor: [-2.55, 1.5, -1.55] as V3, basin: [0.15, 0.95, 0.95] as V3,
  basinWater: [0.15, 1.06, 0.95] as V3, washSign: [2.45, 3.72, -1.55] as V3,
  maternitySign: [0.05, 4.08, -1.55] as V3, studentPathY: 0,
  blackboard: [0, 3.22, -1.6] as V3, professorDesk: [-0.55, 1.05, -0.85] as V3,
  skeleton: [1.85, 1.35, -0.8] as V3, lectureBenchesZ: [0.55, 1.55, 2.45],
};

// ---------- frame math ----------
const cl01 = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => { t = cl01(t); return t * t * (3 - 2 * t); };
const seg01 = (t: number, a: number, b: number) => ease((t - a) / Math.max(0.001, b - a));

// ---------- shared geometry + cached materials (piggly pattern; keys fold in drawn state) ----------
const BOX = new THREE.BoxGeometry(1, 1, 1), PLANE = new THREE.PlaneGeometry(1, 1),
  CYL = new THREE.CylinderGeometry(1, 1, 1, 16), CYLT = new THREE.CylinderGeometry(0.62, 1, 1, 18),
  SPH = new THREE.SphereGeometry(1, 14, 10), CIRC = new THREE.CircleGeometry(1, 28),
  CONE = new THREE.CylinderGeometry(0.4, 1, 1, 18, 1, true), TORUS = new THREE.TorusGeometry(1, 0.14, 8, 28),
  RING = new THREE.TorusGeometry(1, 0.035, 6, 40),
  ARC = new THREE.TorusGeometry(1, 0.035, 6, 40, Math.PI); // top half only (vault/arch ribs)
const INK = '#241726', SERIF = 'Georgia, "Times New Roman", serif',
  SANS = '"Archivo Black", Impact, sans-serif';
const ramp = (() => { const d = new Uint8Array([90, 150, 205, 255]);
  const t = new THREE.DataTexture(d, 4, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true; return t; })();
const matCache = new Map<string, THREE.Material>();
const col = (c: string) => { const k = `col:${c}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshToonMaterial({color: c, gradientMap: ramp}));
  return matCache.get(k)!; };
const basic = (c: string) => { const k = `bas:${c}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshBasicMaterial({color: c})); return matCache.get(k)!; };
/** canvas-texture material, cached by `key` — callers MUST fold any drawn state into the key */
const painted = (key: string, w: number, h: number, paint: (g: CanvasRenderingContext2D) => void,
  o: {rep?: [number, number]; basic?: boolean; alpha?: boolean; ds?: boolean} = {}) => {
  if (!matCache.has(key)) {
    if (typeof document === 'undefined') matCache.set(key, col('#c9b48e'));
    else { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      if (o.rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.rep[0], o.rep[1]); }
      matCache.set(key, o.basic
        ? new THREE.MeshBasicMaterial({map: t, transparent: !!o.alpha, alphaTest: o.alpha ? 0.06 : 0, side: THREE.DoubleSide})
        : new THREE.MeshToonMaterial({gradientMap: ramp, map: t, side: o.ds ? THREE.DoubleSide : THREE.FrontSide})); }
  }
  return matCache.get(key)!;
};
const rng = (seed: number) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const speckle = (g: CanvasRenderingContext2D, w: number, h: number, n: number, seed: number,
  rgba: string, rMax = 3) => { const r = rng(seed); g.fillStyle = rgba;
  for (let i = 0; i < n; i++) { g.beginPath(); g.arc(r() * w, r() * h, 0.6 + r() * rMax, 0, 7); g.fill(); } };
const fitFont = (g: CanvasRenderingContext2D, text: string, weight: string, family: string,
  start: number, maxW: number) => { let fs = start; g.font = `${weight} ${fs}px ${family}`;
  while (g.measureText(text).width > maxW && fs > 8) { fs *= 0.94; g.font = `${weight} ${fs}px ${family}`; } return fs; };
/** framed diegetic sign face: lines = [text, weight, colour?, family?] */
const plaque = (lines: [string, number, string?, string?][], bg: string, border: string, w = 1024, h = 512) => {
  const key = `plq:${bg}:${border}:${w}x${h}:${lines.map((l) => l.join('/')).join('|')}`;
  return painted(key, w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const bw = Math.min(w, h) * 0.055; g.lineWidth = bw; g.strokeStyle = border;
    g.strokeRect(bw / 2, bw / 2, w - bw, h - bw);
    g.lineWidth = bw * 0.32; g.strokeRect(bw * 1.55, bw * 1.55, w - bw * 3.1, h - bw * 3.1);
    g.fillStyle = border;
    for (const [x, y] of [[bw * 2.1, bw * 2.1], [w - bw * 2.1, bw * 2.1], [bw * 2.1, h - bw * 2.1], [w - bw * 2.1, h - bw * 2.1]]) {
      g.beginPath(); g.arc(x, y, bw * 0.38, 0, 7); g.fill(); }
    const tot = lines.reduce((a, l) => a + l[1], 0); let y = h * 0.09; const H = h * 0.82;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [t, wt, c, fam] of lines) { const lh = (H * wt) / tot;
      fitFont(g, t, fam === SERIF ? '700' : '900', fam ?? SANS, lh * 0.88, w * 0.84);
      g.fillStyle = c ?? INK; g.fillText(t, w / 2, y + lh / 2 + 2); y += lh; }
  });
};

// ---------- tiny builders (flat toon + ink backing/trim, offsets >= 0.01, never coplanar) ----------
const Bx: React.FC<{m: THREE.Material; p: V3; s: V3; r?: V3; sh?: boolean}> = ({m, p, s, r, sh = true}) =>
  <mesh geometry={BOX} material={m} position={p} scale={s} rotation={r} castShadow={sh} receiveShadow />;
const Pl: React.FC<{m: THREE.Material; p: V3; s: [number, number]; r?: V3}> = ({m, p, s, r}) =>
  <mesh geometry={PLANE} material={m} position={p} scale={[s[0], s[1], 1]} rotation={r} receiveShadow />;
const Cy: React.FC<{m: THREE.Material; p: V3; s: V3; r?: V3; tap?: boolean; sh?: boolean}> = ({m, p, s, r, tap, sh = true}) =>
  <mesh geometry={tap ? CYLT : CYL} material={m} position={p} scale={s} rotation={r} castShadow={sh} receiveShadow />;
const Sp: React.FC<{m: THREE.Material; p: V3; s: V3; sh?: boolean}> = ({m, p, s, sh = true}) =>
  <mesh geometry={SPH} material={m} position={p} scale={s} castShadow={sh} receiveShadow />;
const Tor: React.FC<{m: THREE.Material; p: V3; s: V3; r?: V3; ring?: boolean; arc?: boolean}> = ({m, p, s, r, ring, arc}) =>
  <mesh geometry={arc ? ARC : ring ? RING : TORUS} material={m} position={p} scale={s} rotation={r} castShadow />;
const Tb: React.FC<{a: V3; b: V3; r?: number; m: THREE.Material}> = ({a, b, r = 0.014, m}) => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return <mesh geometry={CYL} material={m} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]}
    quaternion={q} scale={[r, len, r]} castShadow />;
};
/** framed sign: ink backing board + printed face offset in front (local +z) */
const Sg: React.FC<{mat: THREE.Material; p: V3; ry?: number; w: number; h: number; tilt?: number}> =
  ({mat, p, ry = 0, w, h, tilt = 0}) => (
  <group position={p} rotation={[tilt, ry, 0]}>
    <Bx m={col(INK)} p={[0, 0, -0.025]} s={[w + 0.07, h + 0.07, 0.035]} sh={false} />
    <Pl m={mat} p={[0, 0, 0.005]} s={[w, h]} />
  </group>
);
const Book: React.FC<{p: V3; s: V3; c: string; title?: string; r?: V3; flat?: boolean}> =
  ({p, s, c, title, r, flat}) => (
  <group position={p} rotation={r}>
    <Bx m={col(c)} p={[0, 0, 0]} s={s} />
    <Bx m={col('#f4ecd6')} p={[s[0] * 0.06, 0, 0.012]} s={[s[0] * 0.86, s[1] * 0.9, s[2] * 0.92]} sh={false} />
    {title && <Pl m={plaque([[title, 1, '#f6e7b4', SERIF]], c, '#c9a24a', 512, 192)}
      p={[0, 0, s[2] / 2 + 0.012]} s={[s[0] * 0.94, Math.min(s[1] * 0.5, s[0] * 0.36)]} />}
    {flat && <Bx m={col('#c9a24a')} p={[0, s[1] / 2 + 0.006, 0]} s={[s[0] * 0.7, 0.012, s[2] * 0.7]} sh={false} />}
  </group>
);

// ---------- painted surfaces ----------
const wallMat = painted('c:wall', 1024, 640, (g) => {
  g.fillStyle = '#cfd4c2'; g.fillRect(0, 0, 1024, 640);
  const r = rng(11);
  for (let y = 0; y < 640; y += 80) for (let x = -128; x < 1024; x += 256) {
    const ox = x + ((y / 80) % 2) * 128;
    g.fillStyle = ['#d3d8c6', '#c8cfba', '#ccd2bd', '#c2cab2'][Math.floor(r() * 4)];
    g.fillRect(ox + 2, y + 2, 252, 76); }
  g.strokeStyle = 'rgba(90,100,80,.5)'; g.lineWidth = 3;
  for (let y = 0; y <= 640; y += 80) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  speckle(g, 1024, 640, 1400, 12, 'rgba(80,90,70,.20)', 2.4);
  speckle(g, 1024, 640, 500, 13, 'rgba(255,252,240,.35)', 2);
  const gr = g.createLinearGradient(0, 480, 0, 640);   // grime rising from the wainscot line
  gr.addColorStop(0, 'rgba(70,80,60,0)'); gr.addColorStop(1, 'rgba(70,80,60,.30)');
  g.fillStyle = gr; g.fillRect(0, 480, 1024, 160);
}, {rep: [2, 1]});
const stoneFloorMat = painted('c:stonefloor', 1024, 640, (g) => {
  g.fillStyle = '#8d8574'; g.fillRect(0, 0, 1024, 640);
  const r = rng(21);
  for (let y = 0; y < 640; y += 128) for (let x = -128; x < 1024; x += 256) {
    const ox = x + ((y / 128) % 2) * 128;
    g.fillStyle = ['#968d7a', '#867d6a', '#9c937e', '#7e7663'][Math.floor(r() * 4)];
    g.fillRect(ox + 3, y + 3, 250, 122);
    g.fillStyle = 'rgba(255,250,235,.13)'; g.fillRect(ox + 3, y + 3, 250, 12); }
  g.strokeStyle = 'rgba(45,40,32,.65)'; g.lineWidth = 5;
  for (let y = 0; y <= 640; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  speckle(g, 1024, 640, 1600, 22, 'rgba(50,45,36,.25)', 2.6);
}, {rep: [2, 1.4]});
const woodFloorMat = painted('c:woodfloor', 1024, 640, (g) => {
  g.fillStyle = '#7a5636'; g.fillRect(0, 0, 1024, 640);
  const r = rng(31);
  for (let y = 0; y < 640; y += 64) {
    g.fillStyle = ['#835f3c', '#744f30', '#8a6540', '#6e4a2c'][Math.floor(r() * 4)];
    g.fillRect(0, y + 2, 1024, 60);
    g.strokeStyle = 'rgba(60,36,18,.45)'; g.lineWidth = 2;
    for (let i = 0; i < 7; i++) { const gy = y + 8 + r() * 48; g.beginPath(); g.moveTo(0, gy);
      g.bezierCurveTo(300, gy + (r() - 0.5) * 8, 700, gy + (r() - 0.5) * 8, 1024, gy); g.stroke(); }
    g.fillStyle = 'rgba(40,24,12,.8)'; g.fillRect(r() * 900, y, 5, 64); }
  speckle(g, 1024, 640, 500, 32, 'rgba(45,28,14,.22)', 2);
}, {rep: [2, 1.4]});
const oakMat = painted('c:oak', 512, 512, (g) => {
  g.fillStyle = '#6e4a2c'; g.fillRect(0, 0, 512, 512);
  const r = rng(41);
  for (let x = 0; x < 512; x += 86) {
    g.fillStyle = ['#75502f', '#684628', '#7d5734'][Math.floor(r() * 3)]; g.fillRect(x + 2, 0, 82, 512);
    g.strokeStyle = 'rgba(42,26,12,.5)'; g.lineWidth = 2;
    for (let i = 0; i < 6; i++) { const gx = x + 8 + r() * 70; g.beginPath(); g.moveTo(gx, 0);
      g.bezierCurveTo(gx + (r() - 0.5) * 10, 170, gx + (r() - 0.5) * 10, 340, gx, 512); g.stroke(); }
    g.fillStyle = 'rgba(30,18,8,.85)'; g.fillRect(x, 0, 4, 512); }
  speckle(g, 512, 512, 300, 42, 'rgba(35,20,10,.25)', 2);
});
/** frosted autopsy-door glass: warm dim glow + SOFT skeleton silhouette (educational, no gore) */
const frostMat = painted('c:frost', 384, 512, (g) => {
  const gr = g.createRadialGradient(192, 220, 30, 192, 256, 340);
  gr.addColorStop(0, '#f2dfae'); gr.addColorStop(0.55, '#dfc491'); gr.addColorStop(1, '#b99a68');
  g.fillStyle = gr; g.fillRect(0, 0, 384, 512);
  g.strokeStyle = 'rgba(96,76,50,.55)'; g.fillStyle = 'rgba(96,76,50,.55)'; g.lineCap = 'round';
  g.lineWidth = 9; g.beginPath(); g.arc(192, 118, 40, 0, 7); g.stroke();          // skull
  g.beginPath(); g.arc(176, 112, 8, 0, 7); g.arc(208, 112, 8, 0, 7); g.fill();     // eye sockets
  g.lineWidth = 8; g.beginPath(); g.moveTo(192, 158); g.lineTo(192, 330); g.stroke(); // spine
  for (let i = 0; i < 5; i++) { const y = 185 + i * 30, wdt = 78 - i * 8; g.lineWidth = 7;
    g.beginPath(); g.arc(192, y - 26, wdt, 0.25, Math.PI - 0.25); g.stroke(); }    // ribcage arcs
  g.lineWidth = 8;
  g.beginPath(); g.moveTo(192, 330); g.lineTo(150, 452); g.moveTo(192, 330); g.lineTo(234, 452); g.stroke();
  g.beginPath(); g.moveTo(192, 195); g.lineTo(112, 300); g.moveTo(192, 195); g.lineTo(272, 300); g.stroke();
  speckle(g, 384, 512, 900, 51, 'rgba(255,246,220,.5)', 2.2);                       // frost grain
  speckle(g, 384, 512, 350, 52, 'rgba(120,95,60,.30)', 2);
}, {basic: true});
const chartMat = (kind: 'anatomy' | 'lungs') => painted(`c:chart:${kind}`, 512, 640, (g) => {
  g.fillStyle = '#f4ecd6'; g.fillRect(0, 0, 512, 640);
  g.lineWidth = 8; g.strokeStyle = INK; g.strokeRect(6, 6, 500, 628);
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
  fitFont(g, kind === 'anatomy' ? 'ANATOMY' : 'LUNGS', '900', SANS, 64, 430);
  g.fillText(kind === 'anatomy' ? 'ANATOMY' : 'LUNGS', 256, 62);
  g.fillStyle = '#b2391f'; for (const x of [36, 476]) { g.beginPath(); g.arc(x, 34, 13, 0, 7); g.fill(); }
  g.lineCap = 'round';
  if (kind === 'anatomy') {
    g.strokeStyle = '#7a2e22'; g.lineWidth = 7;
    g.beginPath(); g.arc(256, 185, 52, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(256, 237); g.lineTo(256, 470); g.stroke();
    for (let i = 0; i < 5; i++) { const y = 275 + i * 38, wdt = 105 - i * 11;
      g.beginPath(); g.arc(256, y - 34, wdt, 0.2, Math.PI - 0.2); g.stroke(); }
    g.fillStyle = '#c65a4a'; g.beginPath(); g.ellipse(256, 345, 30, 38, 0, 0, 7); g.fill();
    g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
    g.strokeStyle = '#7a2e22'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(256, 470); g.lineTo(205, 585); g.moveTo(256, 470); g.lineTo(307, 585); g.stroke();
  } else {
    g.strokeStyle = '#7a2e22'; g.lineWidth = 9;
    g.beginPath(); g.moveTo(256, 140); g.lineTo(256, 250); g.stroke();
    g.beginPath(); g.moveTo(256, 250); g.lineTo(180, 320); g.moveTo(256, 250); g.lineTo(332, 320); g.stroke();
    for (const s of [-1, 1]) { g.fillStyle = s < 0 ? '#d98a7e' : '#cf7a6e';
      g.beginPath(); g.moveTo(256 + s * 26, 300);
      g.bezierCurveTo(256 + s * 150, 300, 256 + s * 168, 470, 256 + s * 120, 545);
      g.bezierCurveTo(256 + s * 80, 585, 256 + s * 30, 560, 256 + s * 26, 470);
      g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 5; g.stroke();
      g.strokeStyle = 'rgba(122,46,34,.6)'; g.lineWidth = 4;
      for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(256 + s * 40, 360 + i * 55);
        g.lineTo(256 + s * (120 - i * 14), 400 + i * 55); g.stroke(); } }
  }
  g.fillStyle = '#9a917c'; for (let i = 0; i < 3; i++) g.fillRect(96, 598 - 0, 320 - i * 70, 0); // (kept flat)
  speckle(g, 512, 640, 260, 61, 'rgba(140,120,85,.28)', 2);
});
const tallyMat = (title: string, seed: number) => painted(`c:tally:${title}`, 384, 480, (g) => {
  g.fillStyle = '#f6efdb'; g.fillRect(0, 0, 384, 480);
  g.lineWidth = 7; g.strokeStyle = INK; g.strokeRect(5, 5, 374, 470);
  g.fillStyle = '#b2391f'; g.beginPath(); g.arc(192, 30, 14, 0, 7); g.fill();
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
  fitFont(g, title, '900', SANS, 58, 320); g.fillText(title, 192, 88);
  const r = rng(seed); g.strokeStyle = '#4a4038'; g.lineWidth = 6; g.lineCap = 'round';
  for (let row = 0; row < 4; row++) { const y = 160 + row * 78; let x = 52;
    const groups = 2 + Math.floor(r() * 2);
    for (let gr2 = 0; gr2 < groups; gr2++) {
      for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x + i * 20, y); g.lineTo(x + i * 20 - 4, y + 48); g.stroke(); }
      g.strokeStyle = '#b2391f'; g.beginPath(); g.moveTo(x - 8, y + 44); g.lineTo(x + 72, y + 4); g.stroke();
      g.strokeStyle = '#4a4038'; x += 108; } }
});
const towelMat = painted('c:towel', 256, 384, (g) => {
  g.fillStyle = '#f2f0e6'; g.fillRect(0, 0, 256, 384);
  g.fillStyle = '#2e6a4a'; g.fillRect(0, 300, 256, 20); g.fillRect(0, 336, 256, 12);
  g.strokeStyle = 'rgba(120,125,115,.55)'; g.lineWidth = 4;
  for (const x of [64, 128, 192]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 384); g.stroke(); }
  const r = rng(71); g.fillStyle = 'rgba(150,170,165,.35)';
  for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(r() * 256, 200 + r() * 170, 22 + r() * 30, 14 + r() * 20, 0, 0, 7); g.fill(); }
}, {ds: true});
const shelfBooksMat = (seed: number) => painted(`c:shelfbooks:${seed}`, 640, 768, (g) => {
  g.fillStyle = '#4a3421'; g.fillRect(0, 0, 640, 768);
  const cols = ['#7a2e2e', '#2e4a5a', '#3a5a3a', '#8a6a2a', '#5a3a6a', '#a85a2a', '#2e6a6a', '#6a2e4a', '#c9b48e'];
  const r = rng(seed);
  for (let row = 0; row < 3; row++) { const base = 246 + row * 256; let x = 18;
    while (x < 590) { const w = 30 + r() * 34, h = 165 + r() * 55;
      g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(x, base - h, w, h);
      g.lineWidth = 4; g.strokeStyle = INK; g.strokeRect(x, base - h, w, h);
      g.fillStyle = 'rgba(233,215,154,.9)'; g.fillRect(x + 4, base - h + 16, w - 8, 9);
      g.fillRect(x + 4, base - 34, w - 8, 7);
      if (r() < 0.12) { g.save(); g.translate(x + w / 2, base); g.rotate(0.16);
        g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(-w / 2, -h * 0.9, w, h * 0.9); g.restore(); }
      x += w + 5; }
    g.fillStyle = '#6e4a2c'; g.fillRect(0, base, 640, 22);
    g.fillStyle = 'rgba(255,235,200,.25)'; g.fillRect(0, base, 640, 5); }
});
const windowMat = (seed: number) => painted(`c:window:${seed}`, 448, 896, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 896);
  gr.addColorStop(0, '#cfe0e2'); gr.addColorStop(0.6, '#e6e2cc'); gr.addColorStop(1, '#d8cdb2');
  g.fillStyle = gr; g.fillRect(0, 0, 448, 896);
  // Vienna rooftops + church spire glimpse (lower glass)
  g.fillStyle = '#8a94a0';
  g.beginPath(); g.moveTo(0, 896); g.lineTo(0, 700); g.lineTo(120, 640); g.lineTo(240, 700);
  g.lineTo(330, 655); g.lineTo(448, 715); g.lineTo(448, 896); g.closePath(); g.fill();
  g.fillStyle = '#6e7a88'; g.beginPath(); g.moveTo(300, 660); g.lineTo(330, 470); g.lineTo(360, 660); g.closePath(); g.fill();
  g.fillRect(322, 640, 16, 90);
  g.fillStyle = 'rgba(255,240,200,.75)';
  const r = rng(seed); for (let i = 0; i < 26; i++) g.fillRect(20 + r() * 400, 700 + r() * 160, 12, 16);
  // blinds: upper half slats with light gaps
  for (let y = 8; y < 470; y += 34) { g.fillStyle = '#e8dfc4'; g.fillRect(10, y, 428, 24);
    g.fillStyle = 'rgba(120,105,75,.55)'; g.fillRect(10, y + 24, 428, 5);
    g.fillStyle = 'rgba(255,252,240,.8)'; g.fillRect(10, y, 428, 5); }
  g.strokeStyle = 'rgba(90,80,60,.7)'; g.lineWidth = 4;
  for (const x of [70, 378]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 500); g.stroke(); }
  speckle(g, 448, 896, 500, seed + 1, 'rgba(255,252,240,.4)', 2);
}, {basic: true});
const pageMat = (title?: string) => painted(`c:page:${title ?? 'plain'}`, 512, 384, (g) => {
  g.fillStyle = '#fbf3e0'; g.fillRect(0, 0, 512, 384);
  g.strokeStyle = 'rgba(90,80,60,.6)'; g.lineWidth = 4; g.beginPath(); g.moveTo(256, 8); g.lineTo(256, 376); g.stroke();
  if (title) { g.fillStyle = '#b2391f'; g.textAlign = 'center'; g.textBaseline = 'middle';
    fitFont(g, title, '900', SANS, 62, 440); g.fillText(title, 256, 66); }
  g.fillStyle = '#a39a82';
  for (const x0 of [36, 292]) for (let i = 0; i < 7; i++)
    g.fillRect(x0, (title ? 130 : 56) + i * 34, 184 - ((i * 37) % 60), 10);
}, {ds: true});

// ---------- shared shell: plaster wall, green wainscot, vault ribs, floor ----------
const Shell: React.FC<{floor: 'stone' | 'wood'; arches?: boolean}> = ({floor, arches}) => {
  const green = col('#33523f'), greenD = col('#27402f'), stone = col('#a99e86'), stoneD = col('#8d8271');
  return (<group>
    <Pl m={wallMat} p={[0, 2.8, -1.72]} s={[7.9, 5.6]} />
    <Bx m={green} p={[0, 0.6, -1.66]} s={[7.9, 1.2, 0.07]} sh={false} />
    <Bx m={greenD} p={[0, 1.23, -1.63]} s={[7.9, 0.07, 0.1]} sh={false} />
    {[-3.3, -2.2, -1.1, 0, 1.1, 2.2, 3.3].map((x) =>
      <Bx key={x} m={greenD} p={[x, 0.6, -1.615]} s={[0.86, 0.92, 0.025]} sh={false} />)}
    <Pl m={floor === 'stone' ? stoneFloorMat : woodFloorMat} p={[0, 0, 0.6]} s={[7.9, 4.7]} r={[-Math.PI / 2, 0, 0]} />
    {floor === 'stone' && <Pl m={col('#b3a98f')} p={[0.2, 0.008, 0.1]} s={[5.6, 1.15]} r={[-Math.PI / 2, 0, 0]} />}
    {/* barrel-vault ribs receding over the room */}
    {[-1.55, -0.55, 0.55, 1.7].map((z, i) => (
      <Tor key={z} arc m={i % 2 ? stoneD : stone} p={[0, 4.05, z]} s={[3.95, 1.55, 1]} />))}
    <Bx m={stoneD} p={[0, 4.72, -1.68]} s={[7.9, 0.14, 0.12]} sh={false} />
    {arches && [2.95, 3.55].map((x, i) => (<group key={x} position={[x, 0, -1.6 + i * 0.02]}>
      <Bx m={stone} p={[-0.42, 1.55, 0]} s={[0.2, 3.1, 0.14]} />
      <Bx m={stone} p={[0.42, 1.55, 0]} s={[0.2, 3.1, 0.14]} />
      <Tor arc m={stone} p={[0, 3.1, 0]} s={[0.42, 0.42, 1]} />
      <Pl m={basic('#3d4442')} p={[0, 1.8, -0.05]} s={[0.66, 3.5]} />
    </group>))}
    {/* soft foreground arch edges (parallax frame for push-in) */}
    <Bx m={col('#4c554e')} p={[-3.85, 2.6, 2.75]} s={[0.5, 5.2, 0.4]} sh={false} />
    <Bx m={col('#4c554e')} p={[3.85, 2.6, 2.75]} s={[0.5, 5.2, 0.4]} sh={false} />
    <Tor arc m={col('#4c554e')} p={[0, 4.35, 2.75]} s={[3.85, 1.5, 1]} />
  </group>);
};
/** dust motes drifting in a light shaft (deterministic from f) */
const Dust: React.FC<{f: number; cx: number; cy: number; cz: number; n?: number; spread?: number}> =
  ({f, cx, cy, cz, n = 26, spread = 1}) => (<group>
    {Array.from({length: n}, (_, i) => { const r = rng(900 + i * 17);
      const x0 = (r() - 0.5) * 2 * spread, y0 = (r() - 0.5) * 1.7, z0 = (r() - 0.5) * 0.8;
      const drift = ((f * 0.006 + r()) % 1);
      return <Sp key={i} m={basic('#fff6da')} sh={false}
        p={[cx + x0 + Math.sin(f * 0.03 + i * 2.4) * 0.05, cy + y0 - drift * 0.55, cz + z0]}
        s={[0.012, 0.012, 0.012]} />; })}
  </group>);

// ---------- HERO BASIN STATION (locked design: white enamel, green band, milky lime water) ----------
const waterMat = painted('c:limewater', 640, 640, (g) => {
  const gr = g.createRadialGradient(270, 250, 40, 320, 320, 330);
  gr.addColorStop(0, '#f4f8e8'); gr.addColorStop(0.55, '#dde8cc'); gr.addColorStop(1, '#b9cba6');
  g.fillStyle = gr; g.fillRect(0, 0, 640, 640);
  g.strokeStyle = 'rgba(255,255,250,.75)'; g.lineWidth = 7;                    // ripple rings
  for (const r of [70, 130, 195, 262]) { g.beginPath(); g.arc(320, 320, r, 0, 7); g.stroke(); }
  g.strokeStyle = 'rgba(140,165,125,.5)'; g.lineWidth = 4;
  for (const r of [100, 163, 228, 295]) { g.beginPath(); g.arc(320, 320, r, 0, 7); g.stroke(); }
  const r = rng(81);                                                            // suspended bubbles
  for (let i = 0; i < 130; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 295;
    const x = 320 + Math.cos(a) * d, y = 320 + Math.sin(a) * d, rad = 3 + r() * 11;
    g.fillStyle = 'rgba(255,255,252,.85)'; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    g.strokeStyle = 'rgba(150,175,140,.65)'; g.lineWidth = 2; g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.55)';                                        // shaft highlight
  g.beginPath(); g.ellipse(235, 215, 150, 62, -0.6, 0, 7); g.fill();
}, {basic: true});
const shaftMat = new THREE.MeshBasicMaterial({color: '#dfeaf2', transparent: true,
  opacity: 0.07, depthWrite: false, side: THREE.DoubleSide});
const NailBrush: React.FC<{p: V3; ry?: number; label?: boolean}> = ({p, ry = 0, label}) => (
  <group position={p} rotation={[0, ry, 0]}>
    <Bx m={col('#8a5a34')} p={[0, 0.035, 0]} s={[0.34, 0.07, 0.11]} />
    {Array.from({length: 9}, (_, i) =>
      <Bx key={i} m={col('#e8dcc0')} p={[-0.14 + i * 0.035, -0.015, 0]} s={[0.02, 0.05, 0.09]} sh={false} />)}
    {label && <Pl m={plaque([['brush', 1, '#f6e7b4', SERIF]], '#6e4a2c', '#f6e7b4', 384, 128)}
      p={[0, 0.04, 0.062]} s={[0.3, 0.075]} />}
  </group>
);
const FoldedTowels: React.FC<{p: V3; n?: number}> = ({p, n = 3}) => (<group position={p}>
  {Array.from({length: n}, (_, i) => <group key={i} position={[0, i * 0.085, 0]} rotation={[0, (i - 1) * 0.09, 0]}>
    <Bx m={col('#f2f0e6')} p={[0, 0.04, 0]} s={[0.46, 0.08, 0.34]} />
    <Bx m={col('#2e6a4a')} p={[0, 0.082, 0.1]} s={[0.47, 0.012, 0.05]} sh={false} />
  </group>)}
</group>);
/** The thesis object. Local origin = floor under basin centre; rim y=1.04, ~1.7 wide. */
export const HeroBasin: React.FC<{f?: number; wash?: number; sign?: boolean; position?: V3;
  rotation?: V3; scale?: number | V3}> = ({f = 0, wash = 0, sign = true, position, rotation, scale}) => {
  const enamel = col('#f6f3e8'), green = col('#2e6a4a'), iron = col('#2e2a33'), wood = col('#6e4a2c');
  const pulse = 0.5 + 0.5 * Math.sin(f * 0.14);
  shaftMat.opacity = 0.07 + 0.13 * cl01(wash) + 0.02 * pulse;
  return (<group position={position} rotation={rotation} scale={scale}>
    {/* wet splash ring on the floor */}
    <mesh geometry={CIRC} material={col('#4e5648')} position={[0, 0.012, 0.05]}
      rotation={[-Math.PI / 2, 0, 0]} scale={[1.18, 0.86, 1]} receiveShadow />
    <mesh geometry={CIRC} material={col('#66705c')} position={[0.1, 0.02, 0.12]}
      rotation={[-Math.PI / 2, 0, 0]} scale={[0.92, 0.64, 1]} receiveShadow />
    {Array.from({length: 22}, (_, i) => { const r = rng(300 + i * 13), a = r() * 6.28, d = 0.75 + r() * 0.5;
      return <Sp key={i} m={basic('#e6efe0')} sh={false}
        p={[Math.cos(a) * d, 0.025, 0.05 + Math.sin(a) * d * 0.72]} s={[0.022, 0.008, 0.022]} />; })}
    {/* iron tripod stand + cross ring + lower shelf */}
    {[[-0.58, 0.34], [0.58, 0.34], [0, -0.52]].map(([x, z], i) => <group key={i}>
      <Tb a={[x * 0.72, 0.78, z * 0.72]} b={[x, 0.03, z]} r={0.032} m={iron} />
      <Cy m={iron} p={[x, 0.025, z]} s={[0.11, 0.05, 0.11]} /></group>)}
    <Tor ring m={iron} p={[0, 0.34, 0]} s={[0.62, 0.62, 1]} r={[Math.PI / 2, 0, 0]} />
    <Bx m={wood} p={[0, 0.3, 0]} s={[1.05, 0.05, 0.72]} />
    <FoldedTowels p={[-0.26, 0.33, 0]} />
    <NailBrush p={[0.3, 0.36, 0.08]} ry={0.4} />
    {/* enamel bowl: sphere body, green band, ink rim, milky water, foam edge */}
    <Sp m={enamel} p={[0, 1.0, 0]} s={[0.86, 0.44, 0.64]} />
    <Tor m={green} p={[0, 0.9, 0]} s={[0.8, 0.6, 1]} r={[Math.PI / 2, 0, 0]} />
    <Tor m={col(INK)} p={[0, 1.045, 0]} s={[0.855, 0.635, 1]} r={[Math.PI / 2, 0, 0]} />
    <mesh geometry={CIRC} material={waterMat} position={[0, 1.055, 0]}
      rotation={[-Math.PI / 2, 0, 0]} scale={[0.8, 0.585, 1]} />
    {Array.from({length: 30}, (_, i) => { const a = (i / 30) * Math.PI * 2;
      const bob = Math.sin(f * 0.16 + i * 1.7) * 0.006 * (0.5 + wash);
      return <Sp key={i} m={basic('#ffffff')} sh={false}
        p={[Math.cos(a) * 0.79, 1.07 + bob, Math.sin(a) * 0.575]}
        s={[0.045, 0.032, 0.045]} />; })}
    {/* animated ripple rings (amplitude grows with wash) */}
    {[0, 1, 2].map((i) => { const t = ((f * 0.012 + i / 3) % 1);
      const s = 0.16 + t * 0.58;
      return <Tor key={i} ring m={basic('#ffffff')} p={[0, 1.062 + i * 0.004, 0]}
        s={[s, s * 0.73, 1]} r={[Math.PI / 2, 0, 0]} />; })}
    {Array.from({length: 16}, (_, i) => { const r = rng(500 + i * 29), a = r() * 6.28, d = 0.15 + r() * 0.55;
      return <Sp key={i} m={basic('#ffffff')} sh={false}
        p={[Math.cos(a) * d, 1.07 + Math.sin(f * 0.2 + i * 2.1) * 0.008, Math.sin(a) * d * 0.72]}
        s={[0.028, 0.02, 0.028]} />; })}
    <NailBrush p={[0.52, 1.1, 0.42]} ry={-0.35} label />
    {/* cold corridor shaft onto the water (brightest object = thesis) */}
    <Pl m={shaftMat} p={[0.5, 2.05, -0.25]} s={[1.35, 2.7]} r={[0.32, -0.18, -0.42]} />
    <Dust f={f} cx={0.25} cy={1.9} cz={0} n={20} spread={0.75} />
    {sign && <group position={[0, 0, -0.88]}>
      {[-0.85, 0.85].map((x) => <Cy key={x} m={iron} p={[x, 1.05, 0]} s={[0.035, 2.1, 0.035]} />)}
      <Sg mat={plaque([['WASH HANDS HERE', 1.25, INK, SERIF], ['Chlorinated Lime Solution', 0.72, '#2e6a4a', SERIF],
        ['Before entering the ward — I. Semmelweis', 0.5, '#5a5040', SERIF]], '#f6efdb', '#2e6a4a', 1400, 700)}
        p={[0, 2.25, 0.04]} w={2.15} h={1.05} />
    </group>}
  </group>);
};
/** lime sack (foreground) with stencil + scoop */
const LimeSack: React.FC<{p: V3; ry?: number}> = ({p, ry = 0}) => (
  <group position={p} rotation={[0, ry, 0]}>
    <Bx m={col('#c9b48e')} p={[0, 0.34, 0]} s={[0.78, 0.68, 0.55]} />
    <Bx m={col('#b8a27c')} p={[0, 0.7, 0]} s={[0.7, 0.09, 0.48]} />
    <mesh geometry={CIRC} material={basic('#f6f8ec')} position={[0, 0.755, 0]}
      rotation={[-Math.PI / 2, 0, 0]} scale={[0.3, 0.2, 1]} />
    <Sp m={basic('#ffffff')} p={[0.05, 0.76, 0.02]} s={[0.2, 0.05, 0.14]} sh={false} />
    <Pl m={plaque([['CHLORINATED', 1, INK], ['LIME · Chlorkalk', 0.72, '#5a5040', SERIF]],
      '#e8dcc0', INK, 768, 448)} p={[0, 0.36, 0.285]} s={[0.68, 0.4]} />
    <group position={[0.42, 0.78, 0.18]} rotation={[0, 0.5, -0.5]}>
      <Tb a={[0, 0, 0]} b={[0.34, 0.1, 0]} r={0.02} m={col('#8a5a34')} />
      <Sp m={col('#a8a098')} p={[-0.05, 0, 0]} s={[0.13, 0.06, 0.13]} />
      <Sp m={basic('#ffffff')} p={[-0.05, 0.035, 0]} s={[0.1, 0.035, 0.1]} sh={false} />
    </group>
  </group>
);
/** enamel LIME WATER jug on a stool */
const LimeJug: React.FC<{p: V3; ry?: number}> = ({p, ry = 0}) => (
  <group position={p} rotation={[0, ry, 0]}>
    <Bx m={col('#6e4a2c')} p={[0, 0.46, 0]} s={[0.62, 0.06, 0.5]} />
    {[[-0.25, -0.19], [0.25, -0.19], [-0.25, 0.19], [0.25, 0.19]].map(([x, z], i) =>
      <Tb key={i} a={[x * 0.85, 0.44, z * 0.85]} b={[x, 0.02, z]} r={0.028} m={col('#5a3c22')} />)}
    <Cy m={col('#f6f3e8')} p={[0, 0.78, 0]} s={[0.27, 0.58, 0.27]} tap />
    <Cy m={col('#2e6a4a')} p={[0, 0.58, 0]} s={[0.285, 0.07, 0.285]} sh={false} />
    <Cy m={col('#e8e2d2')} p={[0, 1.1, 0]} s={[0.17, 0.09, 0.17]} />
    <Tor m={col('#2e2a33')} p={[0.3, 0.85, 0]} s={[0.15, 0.19, 1]} r={[0, 0, -0.35]} />
    <Cy m={col('#f6f3e8')} p={[-0.3, 1.02, 0]} s={[0.07, 0.22, 0.07]} r={[0, 0, 0.85]} tap />
    <Pl m={plaque([['LIME', 1, INK], ['WATER', 1, '#2e6a4a']], '#f6efdb', '#2e6a4a', 384, 384)}
      p={[0, 0.8, 0.245]} s={[0.34, 0.34]} />
  </group>
);
/** lime bucket with wrung cloth (foreground right) */
const LimeBucket: React.FC<{p: V3}> = ({p}) => (
  <group position={p}>
    <Cy m={col('#7d8a94')} p={[0, 0.34, 0]} s={[0.4, 0.68, 0.4]} tap r={[Math.PI, 0, 0]} />
    <Tor m={col(INK)} p={[0, 0.68, 0]} s={[0.4, 0.4, 1]} r={[Math.PI / 2, 0, 0]} />
    <mesh geometry={CIRC} material={basic('#eef2e2')} position={[0, 0.66, 0]}
      rotation={[-Math.PI / 2, 0, 0]} scale={[0.36, 0.36, 1]} />
    <Tor m={col('#2e2a33')} p={[0, 0.72, 0]} s={[0.38, 0.42, 1]} />
    <Bx m={col('#f2f0e6')} p={[0.12, 0.72, 0.3]} s={[0.3, 0.42, 0.07]} r={[0.25, 0.2, 0.1]} />
    <Bx m={col('#2e6a4a')} p={[0.12, 0.56, 0.36]} s={[0.3, 0.05, 0.02]} r={[0.25, 0.2, 0.1]} sh={false} />
    <Pl m={plaque([['lime', 1, '#f6efdb', SERIF]], '#5d6a72', '#f6efdb', 384, 192)}
      p={[0, 0.34, 0.345]} s={[0.42, 0.21]} />
  </group>
);

// ---------- SET C1: AUTOPSY DOOR + BASIN STATION ----------
const Bottle: React.FC<{p: V3; c: string; label: string; h?: number}> = ({p, c, label, h = 0.42}) => (
  <group position={p}>
    <Cy m={col(c)} p={[0, h / 2, 0]} s={[0.11, h, 0.11]} />
    <Cy m={col(c)} p={[0, h + 0.05, 0]} s={[0.11, 0.12, 0.11]} tap />
    <Cy m={col(c)} p={[0, h + 0.15, 0]} s={[0.045, 0.1, 0.045]} />
    <Cy m={col('#c9a86a')} p={[0, h + 0.22, 0]} s={[0.04, 0.06, 0.04]} sh={false} />
    <Bx m={basic('rgba(255,255,255,1)')} p={[-0.055, h / 2, 0.085]} s={[0.03, h * 0.7, 0.012]} sh={false} />
    <Pl m={plaque([[label, 1, INK, SERIF]], '#f6efdb', INK, 320, 160)} p={[0, h * 0.48, 0.112]} s={[0.17, 0.085]} />
  </group>
);
const HangingCoat: React.FC<{p: V3; c: string; apron?: boolean}> = ({p, c, apron}) => (
  <group position={p}>
    <Tor ring m={col('#2e2a33')} p={[0, 0.02, 0]} s={[0.045, 0.045, 1]} />
    <Bx m={col(c)} p={[0, -0.42, 0]} s={[0.42, 0.78, 0.13]} />
    <Bx m={col(c)} p={[-0.28, -0.45, 0]} s={[0.13, 0.66, 0.11]} r={[0, 0, 0.1]} />
    <Bx m={col(c)} p={[0.28, -0.45, 0]} s={[0.13, 0.66, 0.11]} r={[0, 0, -0.1]} />
    {apron ? <>
      <Bx m={col('#f0e8d2')} p={[0, -0.38, 0.085]} s={[0.34, 0.62, 0.03]} sh={false} />
      <Bx m={col('#e2d6ba')} p={[0.08, -0.55, 0.105]} s={[0.15, 0.16, 0.02]} sh={false} />
      <Tb a={[-0.14, -0.08, 0.06]} b={[0, 0.02, 0.02]} r={0.014} m={col('#e2d6ba')} />
      <Tb a={[0.14, -0.08, 0.06]} b={[0, 0.02, 0.02]} r={0.014} m={col('#e2d6ba')} />
      {Array.from({length: 8}, (_, i) => { const r = rng(700 + i * 7);
        return <Sp key={i} m={col('#b9cba6')} sh={false}
          p={[(r() - 0.5) * 0.26, -0.2 - r() * 0.45, 0.105]} s={[0.016, 0.016, 0.006]} />; })}
    </> : [0, 1, 2].map((i) =>
      <Sp key={i} m={col('#c9a24a')} p={[0.07, -0.25 - i * 0.2, 0.075]} s={[0.026, 0.026, 0.014]} sh={false} />)}
  </group>
);
export const AutopsyBasinSet: React.FC<SetCProps> = ({f = 0, wash = 0, doorOpen = 0, position, rotation, scale}) => {
  const stone = col('#a99e86'), stoneD = col('#8d8271'), iron = col('#2e2a33'), brass = col('#c9a24a');
  const flicker = 0.9 + 0.1 * Math.sin(f * 0.7) * Math.sin(f * 0.23 + 1.3);
  return (<group position={position} rotation={rotation} scale={scale}>
    <Shell floor="stone" arches />
    {/* ===== autopsy door, left third: stone surround + lintel + worn step ===== */}
    <Bx m={basic('#241f1c')} p={[-2.55, 1.5, -1.685]} s={[1.62, 3.05, 0.04]} sh={false} />
    {[-3.42, -1.68].map((x) => <group key={x}>
      {Array.from({length: 6}, (_, i) =>
        <Bx key={i} m={i % 2 ? stone : stoneD} p={[x, 0.28 + i * 0.52, -1.6]} s={[0.3, 0.5, 0.16]} />)}
    </group>)}
    <Bx m={stone} p={[-2.55, 3.32, -1.6]} s={[2.05, 0.42, 0.18]} />
    <Pl m={plaque([['· PATHOLOGICAL ANATOMY ·', 1, '#3d362a', SERIF]], '#b3a98f', '#6e6450', 1400, 256)}
      p={[-2.55, 3.32, -1.5]} s={[1.95, 0.36]} />
    {[-3.48, -1.62].map((x) => <Sp key={x} m={stoneD} p={[x, 3.32, -1.48]} s={[0.07, 0.07, 0.05]} sh={false} />)}
    <Bx m={stoneD} p={[-2.55, 0.07, -1.28]} s={[1.9, 0.14, 0.62]} />
    <mesh geometry={CIRC} material={col('#7e7663')} position={[-2.55, 0.145, -1.28]}
      rotation={[-Math.PI / 2, 0, 0]} scale={[0.55, 0.2, 1]} receiveShadow />
    <group position={[-1.5, 0, -1.05]}>   {/* boot scraper */}
      <Bx m={iron} p={[0, 0.03, 0]} s={[0.34, 0.06, 0.16]} />
      <Bx m={iron} p={[0, 0.13, 0]} s={[0.3, 0.05, 0.04]} r={[0.3, 0, 0]} />
    </group>
    {/* door leaf on its left hinge (interior = darkness + frost glow only, never shown) */}
    <group position={[-3.3, 0, -1.56]} rotation={[0, -cl01(doorOpen) * 0.8, 0]}>
      <Bx m={oakMat} p={[0.75, 1.52, 0]} s={[1.5, 3.0, 0.09]} />
      <Bx m={col('#5a3c22')} p={[0.75, 1.52, -0.055]} s={[1.42, 2.92, 0.02]} sh={false} />
      {/* frosted arched window + iron bars + soft skeleton silhouette */}
      <Bx m={col(INK)} p={[0.75, 2.42, 0.045]} s={[0.78, 1.02, 0.03]} sh={false} />
      <Pl m={frostMat} p={[0.75, 2.42, 0.065]} s={[0.68, 0.92]} />
      <mesh geometry={CIRC} material={frostMat} position={[0.75, 2.88, 0.065]} scale={[0.34, 0.34, 1]} />
      <Tor arc m={col(INK)} p={[0.75, 2.88, 0.075]} s={[0.36, 0.36, 1]} />
      {[0.52, 0.75, 0.98].map((x) => <Cy key={x} m={iron} p={[x, 2.55, 0.085]} s={[0.018, 1.25, 0.018]} sh={false} />)}
      {[2.2, 2.62].map((y) => <Cy key={y} m={iron} p={[0.75, y, 0.085]} s={[0.016, 0.72, 0.016]} r={[0, 0, Math.PI / 2]} sh={false} />)}
      {/* recessed panels with bevel highlight */}
      {[[0.42, 1.55], [1.08, 1.55], [0.42, 0.72], [1.08, 0.72]].map(([x, y], i) => <group key={i}>
        <Bx m={col('#5f4026')} p={[x, y, 0.05]} s={[0.52, 0.68, 0.025]} sh={false} />
        <Bx m={col('#8a6540')} p={[x, y + 0.32, 0.058]} s={[0.52, 0.035, 0.012]} sh={false} />
        <Bx m={col('#8a6540')} p={[x - 0.245, y, 0.058]} s={[0.03, 0.68, 0.012]} sh={false} />
      </group>)}
      {/* strap hinges + studs, ring handle, keyhole, kick plate */}
      {[2.72, 1.52, 0.42].map((y) => <group key={y}>
        <Bx m={iron} p={[0.34, y, 0.065]} s={[0.68, 0.11, 0.03]} sh={false} />
        {[0.08, 0.34, 0.6].map((x) => <Sp key={x} m={brass} p={[x, y, 0.085]} s={[0.028, 0.028, 0.018]} sh={false} />)}
      </group>)}
      <Sp m={brass} p={[1.32, 1.62, 0.075]} s={[0.055, 0.055, 0.035]} sh={false} />
      <Tor m={iron} p={[1.32, 1.44, 0.1]} s={[0.11, 0.13, 1]} />
      <Bx m={brass} p={[1.32, 1.18, 0.06]} s={[0.07, 0.14, 0.025]} sh={false} />
      <Cy m={iron} p={[1.32, 1.2, 0.08]} s={[0.02, 0.03, 0.02]} r={[Math.PI / 2, 0, 0]} sh={false} />
      <Bx m={iron} p={[0.75, 0.16, 0.055]} s={[1.42, 0.26, 0.025]} sh={false} />
      {[0.15, 0.55, 0.95, 1.35].map((x) =>
        <Sp key={x} m={brass} p={[x, 0.16, 0.075]} s={[0.024, 0.024, 0.014]} sh={false} />)}
      <Sg mat={plaque([['AUTOPSY ROOM', 1.15, '#f6e7b4', SERIF], ['Students Only', 0.7, '#e8c9a8', SERIF]],
        '#6e2430', '#c9a24a', 1024, 448)} p={[0.75, 1.95, 0.09]} w={1.05} h={0.46} />
    </group>
    {/* ===== direction signs: the geography / thesis route ===== */}
    <Sg mat={plaque([['← MATERNITY WARD', 1, '#f6e7b4']], '#234639', '#c9a24a', 1280, 320)}
      p={[0.05, 4.08, -1.58]} w={1.85} h={0.46} />
    <Sg mat={plaque([['AUTOPSY ROOM →', 1, '#f6e7b4']], '#6e2430', '#c9a24a', 1280, 320)}
      p={[0.05, 3.56, -1.58]} w={1.85} h={0.46} />
    {/* ===== hero instruction board, right wall (largest text on the set) ===== */}
    <Sg mat={plaque([['WASH HANDS HERE', 1.3, INK, SERIF], ['Chlorinated Lime Solution', 0.75, '#2e6a4a', SERIF],
      ['Before entering the ward — I. Semmelweis', 0.52, '#5a5040', SERIF]], '#f6efdb', '#2e6a4a', 1400, 700)}
      p={[2.45, 3.72, -1.58]} w={2.2} h={1.1} />
    {/* anatomical charts + Kolletschka chalkboard (foreshadow, keep readable) */}
    <Sg mat={chartMat('anatomy')} p={[-0.62, 2.62, -1.6]} w={0.78} h={0.98} tilt={0.012} />
    <Sg mat={chartMat('lungs')} p={[0.28, 2.62, -1.6]} w={0.78} h={0.98} tilt={-0.01} />
    <Sg mat={plaque([['9 AM — Dissection', 1, '#f4f1e6', SERIF], ['Dr. Kolletschka', 0.9, '#e9b64a', SERIF]],
      '#2d4036', '#8a5a30', 1024, 448)} p={[-0.17, 1.82, -1.6]} w={1.15} h={0.5} />
    {/* wall lamp (warm counterpoint to the cold shaft) */}
    <group position={[-1.28, 2.72, -1.55]}>
      <Tb a={[0, 0.12, 0]} b={[0, 0.12, 0.24]} r={0.018} m={brass} />
      <mesh geometry={CONE} material={col('#b8862e')} position={[0, 0.1, 0.27]} scale={[0.17, 0.2, 0.17]} castShadow />
      <Sp m={basic('#ffe9a8')} p={[0, 0.02, 0.27]} s={[0.05 * flicker, 0.06 * flicker, 0.05]} sh={false} />
      <mesh geometry={CIRC} material={basic('#ffdf9e')} position={[0, 0.02, 0.24]} scale={0.2 * flicker} />
    </group>
    {/* coat-hook rail: slate coat, cream apron, burgundy coat */}
    <Bx m={col('#5a3c22')} p={[1.05, 2.06, -1.6]} s={[1.5, 0.09, 0.07]} sh={false} />
    {[0.5, 1.05, 1.6].map((x) => <Tor ring m={iron} key={x} p={[x, 1.99, -1.54]} s={[0.045, 0.045, 1]} />)}
    <HangingCoat p={[0.5, 1.98, -1.52]} c="#4a5568" />
    <HangingCoat p={[1.05, 1.98, -1.5]} c="#8a7a5a" apron />
    <HangingCoat p={[1.6, 1.98, -1.52]} c="#6e2430" />
    {/* jars shelf: CHLOR. / CAMPH. / SPIRIT / LAUDAN. */}
    <Bx m={col('#5a3c22')} p={[2.6, 2.62, -1.42]} s={[1.95, 0.07, 0.42]} />
    {[1.85, 3.35].map((x) => <Tb key={x} a={[x, 2.58, -1.6]} b={[x, 2.34, -1.3]} r={0.025} m={iron} />)}
    <Bottle p={[1.95, 2.66, -1.42]} c="#3a7a52" label="CHLOR." h={0.46} />
    <Bottle p={[2.38, 2.66, -1.42]} c="#a86a2e" label="CAMPH." h={0.4} />
    <Bottle p={[2.81, 2.66, -1.42]} c="#5a7aa8" label="SPIRIT" h={0.48} />
    <Bottle p={[3.24, 2.66, -1.42]} c="#b87a84" label="LAUDAN." h={0.42} />
    {/* towel rail + clean towels */}
    <Cy m={iron} p={[2.6, 2.28, -1.48]} s={[0.022, 1.8, 0.022]} r={[0, 0, Math.PI / 2]} />
    {[2.02, 2.6, 3.18].map((x, i) => <group key={x} position={[x, 2.28, -1.46]} rotation={[0, (i - 1) * 0.05, 0]}>
      <Pl m={towelMat} p={[0, -0.34, 0.02]} s={[0.46, 0.68]} />
      <Pl m={towelMat} p={[0, -0.3, -0.045]} s={[0.46, 0.6]} r={[0, Math.PI, 0]} />
      <Cy m={col('#f2f0e6')} p={[0, 0, -0.01]} s={[0.045, 0.46, 0.045]} r={[0, 0, Math.PI / 2]} sh={false} />
    </group>)}
    <Sg mat={plaque([['clean towels', 1, '#2e6a4a', SERIF]], '#f6efdb', '#2e6a4a', 640, 192)}
      p={[2.6, 1.42, -1.6]} w={0.85} h={0.26} />
    {/* bench: discarded gloves + ANATOMY book */}
    <group position={[2.6, 0, -1.15]}>
      <Bx m={oakMat} p={[0, 0.52, 0]} s={[1.9, 0.09, 0.48]} />
      {[[-0.82, -0.16], [0.82, -0.16], [-0.82, 0.16], [0.82, 0.16]].map(([x, z], i) =>
        <Bx key={i} m={col('#5a3c22')} p={[x, 0.25, z]} s={[0.09, 0.5, 0.09]} />)}
      {[-0.45, -0.12].map((x, i) => <group key={x} position={[x, 0.585, 0.02]} rotation={[0, i ? 0.7 : -0.4, 0]}>
        <Sp m={col('#e8dcc0')} p={[0, 0, 0]} s={[0.11, 0.025, 0.15]} sh={false} />
        {[-0.06, -0.02, 0.02, 0.06].map((dx) =>
          <Bx key={dx} m={col('#e8dcc0')} p={[dx, 0, 0.19]} s={[0.03, 0.02, 0.1]} sh={false} />)}
      </group>)}
      <Book p={[0.55, 0.65, 0]} s={[0.52, 0.16, 0.38]} c="#6e2430" title="ANATOMY" r={[0, -0.18, 0]} flat />
    </group>
    {/* ===== HERO basin foreground centre + foreground parallax dressing ===== */}
    {/* fix5: original HeroBasin removed - duplicate wash-stand overlapped WashStation (garbled double text) */}
    <LimeSack p={[-1.85, 0, 1.75]} ry={0.18} />
    <LimeJug p={[-1.55, 0, 0.35]} ry={0.3} />
    <LimeBucket p={[1.95, 0, 1.8]} />
    <FoldedTowels p={[2.15, 0.02, 0.55]} n={2} />
  </group>);
};

// ---------- LECTURE BLACKBOARD (hero graphic; bars draw on with `chart` 0..1) ----------
// Canvas 1480x920 maps onto board 3.7 x 2.3. Bar rows are drawn as 3D boxes over chalk
// outlines so the plunge 18.3% -> 2.2% can animate in sync with the voiceover.
const BOARD_W = 3.7, BOARD_H = 2.3, BCW = 1480, BCH = 920;
const bx2x = (cx: number) => (cx / BCW - 0.5) * BOARD_W;
const by2y = (cy: number) => (0.5 - cy / BCH) * BOARD_H;
const BARS = [
  {year: '1846', pct: '18.3%', v: 18.3, c: '#e8483a', cy: 262},
  {year: '1847', pct: '15.8%', v: 15.8, c: '#f2992a', cy: 402},
  {year: 'Jun', pct: '2.2%', v: 2.2, c: '#3fae5a', cy: 542},
  {year: 'Jul', pct: '1.2%', v: 1.2, c: '#2e8a4a', cy: 682},
];
const BAR_X0 = 600, BAR_MAXW = 520, BAR_H = 66;
const boardMat = painted('c:blackboard', BCW, BCH, (g) => {
  g.fillStyle = '#22332b'; g.fillRect(0, 0, BCW, BCH);
  const r = rng(91);                                                            // chalk smudges
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(240,245,235,${0.03 + r() * 0.06})`;
    g.beginPath(); g.ellipse(r() * BCW, r() * BCH, 90 + r() * 220, 26 + r() * 60, (r() - 0.5) * 0.7, 0, 7); g.fill(); }
  speckle(g, BCW, BCH, 1500, 92, 'rgba(255,255,250,.16)', 2);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f4f1e6';
  fitFont(g, 'CHILD-BED FEVER DEATHS', '700', SERIF, 86, 1320);
  g.fillText('CHILD-BED FEVER DEATHS', BCW / 2, 88);
  g.fillRect(180, 152, BCW - 360, 6);
  // chalk anatomy figure (left) + rose heart + label + summary
  g.strokeStyle = '#f4f1e6'; g.lineCap = 'round'; g.lineWidth = 9;
  g.beginPath(); g.arc(300, 272, 58, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(300, 330); g.lineTo(300, 575); g.stroke();
  for (let i = 0; i < 5; i++) { const y = 388 + i * 42, wdt = 112 - i * 12;
    g.beginPath(); g.arc(300, y - 40, wdt, 0.2, Math.PI - 0.2); g.stroke(); }
  g.fillStyle = '#e88a7e'; g.beginPath(); g.ellipse(300, 462, 32, 42, 0, 0, 7); g.fill();
  g.strokeStyle = '#f4f1e6'; g.lineWidth = 9;
  g.beginPath(); g.moveTo(300, 575); g.lineTo(244, 700); g.moveTo(300, 575); g.lineTo(356, 700); g.stroke();
  g.beginPath(); g.moveTo(300, 390); g.lineTo(204, 520); g.moveTo(300, 390); g.lineTo(396, 520); g.stroke();
  g.fillStyle = '#cfd8cc'; g.font = `italic 700 44px ${SERIF}`; g.fillText('anatomy', 300, 742);
  g.fillStyle = '#f4f1e6'; fitFont(g, '18.3% → 2.2%', '900', SANS, 58, 430);
  g.fillText('18.3% → 2.2%', 300, 822); // summary under the figure, clear of the bars
  // year labels + empty chalk bar outlines (fills are 3D, animated)
  g.textAlign = 'right';
  for (const b of BARS) { g.fillStyle = '#f4f1e6'; fitFont(g, b.year, '900', SANS, 62, 150);
    g.fillText(b.year, BAR_X0 - 26, b.cy);
    g.strokeStyle = 'rgba(244,241,230,.75)'; g.lineWidth = 5;
    g.strokeRect(BAR_X0, b.cy - BAR_H / 2, BAR_MAXW, BAR_H); }
  // gold divider + washing line
  g.fillStyle = '#e9b64a'; g.fillRect(BAR_X0, 762, BAR_MAXW + 300, 7);
  g.textAlign = 'center'; fitFont(g, 'WASHING BEGINS', '900', SANS, 76, 820);
  g.fillText('WASHING BEGINS', BAR_X0 + (BAR_MAXW + 300) / 2, 818);
  fitFont(g, 'MAY 1847', '900', SANS, 76, 820);
  g.fillText('MAY 1847', BAR_X0 + (BAR_MAXW + 300) / 2, 878 - 6);
});
export const LectureBlackboard: React.FC<{chart?: number; position?: V3; rotation?: V3; scale?: number | V3}> =
  ({chart = 1, position, rotation, scale}) => (
  <group position={position} rotation={rotation} scale={scale}>
    <Bx m={col('#5a3c22')} p={[0, 0, -0.045]} s={[BOARD_W + 0.22, BOARD_H + 0.22, 0.07]} />
    <Bx m={col('#8a5a30')} p={[0, BOARD_H / 2 + 0.08, -0.02]} s={[BOARD_W + 0.3, 0.1, 0.1]} sh={false} />
    <Pl m={boardMat} p={[0, 0, 0.005]} s={[BOARD_W, BOARD_H]} />
    {BARS.map((b, i) => { const t = seg01(chart, i * 0.17, i * 0.17 + 0.36);
      const wdt = Math.max(0.001, (b.v / 18.3) * (BAR_MAXW / BCW) * BOARD_W * t);
      const reveal = seg01(chart, i * 0.17 + 0.3, i * 0.17 + 0.48);
      return <group key={b.year}>
        <Bx m={col(b.c)} p={[bx2x(BAR_X0) + wdt / 2, by2y(b.cy), 0.028]}
          s={[wdt, (BAR_H / BCH) * BOARD_H * 0.92, 0.03]} sh={false} />
        <Bx m={basic('#ffffff')} p={[bx2x(BAR_X0) + wdt / 2, by2y(b.cy) + 0.045, 0.046]}
          s={[wdt * 0.96, 0.028, 0.008]} sh={false} />
        {reveal > 0.02 && <Pl m={plaque([[b.pct, 1, b.c]], '#22332b', '#22332b', 512, 256)}
          p={[bx2x(BAR_X0 + BAR_MAXW + 150), by2y(b.cy), 0.03]}
          s={[0.62 * reveal, 0.31 * reveal]} />}
      </group>; })}
    {/* chalk tray + sticks + eraser */}
    <Bx m={col('#6e4a2c')} p={[0, -BOARD_H / 2 - 0.14, 0.09]} s={[BOARD_W * 0.8, 0.05, 0.2]} />
    {[-0.9, -0.72, 0.55].map((x, i) =>
      <Cy key={x} m={basic('#ffffff')} p={[x, -BOARD_H / 2 - 0.1, 0.1]} s={[0.018, 0.17, 0.018]}
        r={[0, 0, Math.PI / 2 + (i - 1) * 0.15]} sh={false} />)}
    <group position={[1.05, -BOARD_H / 2 - 0.09, 0.1]} rotation={[0, 0.3, 0]}>
      <Bx m={col('#8a5a34')} p={[0, 0.03, 0]} s={[0.3, 0.06, 0.11]} />
      <Bx m={col('#4a4038')} p={[0, -0.005, 0]} s={[0.3, 0.03, 0.11]} sh={false} />
    </group>
  </group>
);
// ---------- SET C2: LECTURE HALL ----------
const ArchedWindow: React.FC<{p: V3; seed: number}> = ({p, seed}) => (
  <group position={p}>
    <Bx m={col('#8d8271')} p={[0, 0, -0.04]} s={[1.06, 2.75, 0.1]} sh={false} />
    <Pl m={windowMat(seed)} p={[0, -0.08, 0.02]} s={[0.92, 2.55]} />
    <mesh geometry={CIRC} material={basic('#e6e2cc')} position={[0, 1.2, 0.015]} scale={[0.46, 0.46, 1]} />
    <Tor arc m={col('#5a4a38')} p={[0, 1.2, 0.05]} s={[0.48, 0.48, 1]} />
    <Bx m={col('#5a4a38')} p={[0, -0.08, 0.045]} s={[0.05, 2.55, 0.03]} sh={false} />
    {[-0.85, 0.05, 0.85].map((y) => <Bx key={y} m={col('#5a4a38')} p={[0, y, 0.045]} s={[0.92, 0.045, 0.03]} sh={false} />)}
    <Bx m={col('#a99e86')} p={[0, -1.45, 0.08]} s={[1.2, 0.09, 0.3]} />
    {/* plant on the sill */}
    <group position={[0.22, -1.4, 0.12]}>
      <Cy m={col('#a85a3a')} p={[0, 0.1, 0]} s={[0.15, 0.2, 0.15]} tap r={[Math.PI, 0, 0]} />
      {[-0.35, -0.15, 0.05, 0.25, 0.45].map((a, i) =>
        <Tb key={i} a={[0, 0.2, 0]} b={[Math.sin(a) * 0.22, 0.44 - Math.abs(a) * 0.12, 0]} r={0.016} m={col('#3a7a4a')} />)}
      {[-0.14, -0.05, 0.05, 0.15].map((x, i) =>
        <Sp key={i} m={col('#4a9a5a')} p={[x, 0.42 + (i % 2) * 0.05, 0]} s={[0.055, 0.055, 0.04]} sh={false} />)}
    </group>
  </group>
);
const Bookshelf: React.FC<{p: V3; seed: number}> = ({p, seed}) => (
  <group position={p}>
    <Bx m={col('#4a3421')} p={[0, 0, -0.05]} s={[1.24, 1.85, 0.14]} />
    <Pl m={shelfBooksMat(seed)} p={[0, 0, 0.03]} s={[1.14, 1.75]} />
    <Bx m={col('#6e4a2c')} p={[0, 0.96, 0]} s={[1.32, 0.09, 0.24]} sh={false} />
    <Bx m={col('#6e4a2c')} p={[0, -0.96, 0]} s={[1.32, 0.09, 0.24]} sh={false} />
  </group>
);
/** friendly educational skeleton model on a stand (teaching prop, no gore) */
const SkeletonModel: React.FC<{p: V3; ry?: number}> = ({p, ry = 0}) => {
  const bone = col('#f0ead6'), dark = col('#3a3428'), iron = col('#2e2a33');
  return (<group position={p} rotation={[0, ry, 0]}>
    <Cy m={iron} p={[0, 0.04, 0]} s={[0.34, 0.07, 0.34]} />
    <Cy m={iron} p={[0, 0.75, -0.14]} s={[0.028, 1.5, 0.028]} />
    <Tb a={[0, 1.48, -0.14]} b={[0, 1.62, -0.02]} r={0.02} m={iron} />
    {/* skull */}
    <Sp m={bone} p={[0, 1.86, 0]} s={[0.19, 0.22, 0.18]} />
    <Bx m={bone} p={[0, 1.66, 0.05]} s={[0.2, 0.13, 0.16]} />
    {[-0.07, 0.07].map((x) => <Sp key={x} m={dark} p={[x, 1.9, 0.155]} s={[0.042, 0.05, 0.03]} sh={false} />)}
    <Cy m={dark} p={[0, 1.8, 0.17]} s={[0.028, 0.05, 0.02]} r={[Math.PI / 2, 0, 0]} sh={false} />
    {[-0.06, -0.02, 0.02, 0.06].map((x) =>
      <Bx key={x} m={dark} p={[x, 1.63, 0.135]} s={[0.012, 0.07, 0.01]} sh={false} />)}
    {/* spine + ribcage + pelvis */}
    <Tb a={[0, 1.62, -0.02]} b={[0, 0.98, -0.02]} r={0.032} m={bone} />
    {[1.5, 1.38, 1.26, 1.15, 1.05].map((y, i) =>
      <Tor key={y} ring m={bone} p={[0, y, 0.01]} s={[0.3 - i * 0.028, 0.17 - i * 0.012, 1]} r={[Math.PI / 2.25, 0, 0]} />)}
    <Tor ring m={bone} p={[0, 0.94, 0]} s={[0.24, 0.15, 1]} r={[Math.PI / 2.3, 0, 0]} />
    {/* arms + legs with joint balls + finger bones */}
    {[-1, 1].map((s) => <group key={s}>
      <Tb a={[s * 0.3, 1.52, 0]} b={[s * 0.44, 1.18, 0.04]} r={0.032} m={bone} />
      <Sp m={bone} p={[s * 0.44, 1.18, 0.04]} s={[0.05, 0.05, 0.05]} sh={false} />
      <Tb a={[s * 0.44, 1.18, 0.04]} b={[s * 0.4, 0.86, 0.1]} r={0.026} m={bone} />
      {[-0.045, -0.015, 0.015, 0.045].map((dx) =>
        <Tb key={dx} a={[s * 0.4 + dx, 0.86, 0.1]} b={[s * 0.4 + dx * 1.4, 0.74, 0.13]} r={0.01} m={bone} />)}
      <Tb a={[s * 0.14, 0.92, 0]} b={[s * 0.18, 0.52, 0.02]} r={0.04} m={bone} />
      <Sp m={bone} p={[s * 0.18, 0.52, 0.02]} s={[0.055, 0.055, 0.055]} sh={false} />
      <Tb a={[s * 0.18, 0.52, 0.02]} b={[s * 0.17, 0.16, 0.02]} r={0.03} m={bone} />
      <Bx m={bone} p={[s * 0.17, 0.1, 0.09]} s={[0.09, 0.04, 0.24]} sh={false} />
    </group>)}
  </group>);
};
const Microscope: React.FC<{p: V3; ry?: number}> = ({p, ry = 0}) => {
  const brass = col('#c9a24a'), iron = col('#2e2a33');
  return (<group position={p} rotation={[0, ry, 0]}>
    <Bx m={iron} p={[0, 0.03, 0]} s={[0.3, 0.06, 0.38]} />
    <Cy m={brass} p={[0, 0.24, -0.12]} s={[0.035, 0.42, 0.035]} />
    <group position={[0, 0.42, -0.05]} rotation={[0.5, 0, 0]}>
      <Cy m={brass} p={[0, 0.16, 0]} s={[0.055, 0.44, 0.055]} />
      <Cy m={iron} p={[0, 0.42, 0]} s={[0.04, 0.1, 0.04]} />
      <Cy m={brass} p={[0, -0.1, 0]} s={[0.035, 0.1, 0.035]} tap />
    </group>
    <Bx m={iron} p={[0, 0.2, 0.08]} s={[0.3, 0.035, 0.3]} />
    <Bx m={col('#f4ecd6')} p={[0, 0.225, 0.08]} s={[0.16, 0.012, 0.1]} sh={false} />
    <mesh geometry={CIRC} material={basic('#cfe0e8')} position={[0, 0.1, 0.08]} rotation={[-0.7, 0, 0]} scale={0.09} />
    <Cy m={brass} p={[0.14, 0.38, -0.12]} s={[0.05, 0.04, 0.05]} r={[0, 0, Math.PI / 2]} sh={false} />
  </group>);
};
const InkwellQuill: React.FC<{p: V3; s?: number}> = ({p, s = 1}) => (
  <group position={p} scale={s}>
    <Cy m={col('#2c3438')} p={[0, 0.06, 0]} s={[0.075, 0.12, 0.075]} />
    <Cy m={col('#c9a24a')} p={[0, 0.13, 0]} s={[0.05, 0.025, 0.05]} sh={false} />
    <Tb a={[0.01, 0.12, 0]} b={[0.3, 0.42, -0.06]} r={0.011} m={col('#f4ecd6')} />
    <Sp m={col('#fbf3e0')} p={[0.26, 0.38, -0.05]} s={[0.07, 0.17, 0.02]} sh={false} />
  </group>
);
const BenchRow: React.FC<{z: number; topY: number; w: number; seats: number[]; seed: number}> =
  ({z, topY, w, seats}) => (
  <group position={[0, 0, z]}>
    <Bx m={oakMat} p={[0, topY, 0]} s={[w, 0.09, 0.72]} />
    <Bx m={col('#5a3c22')} p={[0, topY - 0.34, 0.3]} s={[w, 0.6, 0.07]} />
    <Bx m={col('#8a6540')} p={[0, topY - 0.12, 0.345]} s={[w, 0.05, 0.03]} sh={false} />
    {[-w / 2 + 0.25, w / 2 - 0.25].map((x) =>
      <Bx key={x} m={col('#4a3421')} p={[x, (topY - 0.05) / 2, -0.1]} s={[0.14, topY - 0.05, 0.5]} />)}
    {seats.map((x, i) => <group key={x} position={[x, topY + 0.05, 0.02]}>
      <Pl m={pageMat()} p={[0, 0.012, 0]} s={[0.56, 0.4]} r={[-Math.PI / 2 + 0.06, 0, (i - 1.5) * 0.07]} />
      <Tb a={[0.18, 0.03, 0.14]} b={[0.42, 0.05, -0.05]} r={0.014} m={col('#e9b64a')} />
      <Cy m={col('#2c3438')} p={[-0.42, 0.055, -0.12]} s={[0.055, 0.11, 0.055]} />
      <Cy m={col('#c9a24a')} p={[-0.42, 0.12, -0.12]} s={[0.038, 0.02, 0.038]} sh={false} />
    </group>)}
    <Book p={[-w / 2 + 0.42, topY + 0.13, -0.05]} s={[0.5, 0.17, 0.36]} c="#2e4a5a" title="NOTES" r={[0, 0.15, 0]} flat />
    <Book p={[w / 2 - 0.42, topY + 0.13, -0.05]} s={[0.5, 0.17, 0.36]} c="#7a2e2e" title="NOTES" r={[0, -0.12, 0]} flat />
  </group>
);

const stripeMat = new THREE.MeshBasicMaterial({color: '#fff2cf', transparent: true,
  opacity: 0.07, depthWrite: false, side: THREE.DoubleSide});
export const LectureHallSet: React.FC<SetCProps> = ({f = 0, chart = 1, position, rotation, scale}) => {
  const brass = col('#c9a24a'), iron = col('#2e2a33');
  const flame = 0.9 + 0.14 * Math.sin(f * 0.9) * Math.sin(f * 0.31 + 0.7);
  stripeMat.opacity = 0.085 + 0.02 * Math.sin(f * 0.008);   // blinds light slowly breathing
  return (<group position={position} rotation={rotation} scale={scale}>
    <Shell floor="wood" />
    {/* tall arched windows + bookshelves flanking the board */}
    <ArchedWindow p={[-3.05, 3.05, -1.62]} seed={101} />
    <ArchedWindow p={[3.05, 3.05, -1.62]} seed={202} />
    <Bookshelf p={[-3.05, 0.98, -1.5]} seed={303} />
    <Bookshelf p={[3.05, 0.98, -1.5]} seed={404} />
    {/* hero blackboard centre-top: 18.3% -> 15.8% -> 2.2% -> 1.2%, WASHING BEGINS MAY 1847 */}
    <LectureBlackboard chart={chart} position={[0, 3.22, -1.6]} />
    {/* pinned tally notes + cards flanking the board */}
    <Sg mat={tallyMat('NOTE', 505)} p={[-2.18, 3.62, -1.62]} w={0.56} h={0.7} tilt={0.015} />
    <Sg mat={plaque([['Kolletschka', 1, INK, SERIF]], '#f6efdb', INK, 640, 256)}
      p={[-2.18, 2.98, -1.62]} w={0.62} h={0.26} />
    <Sp m={col('#b2391f')} p={[-2.18, 3.16, -1.56]} s={[0.035, 0.035, 0.02]} sh={false} />
    <Sg mat={tallyMat('1847', 606)} p={[2.18, 3.62, -1.62]} w={0.56} h={0.7} tilt={-0.015} />
    <Sg mat={plaque([['May 1847', 1, '#2e6a4a', SERIF]], '#f6efdb', '#2e6a4a', 640, 256)}
      p={[2.18, 2.98, -1.62]} w={0.62} h={0.26} />
    <Sp m={col('#b2391f')} p={[2.18, 3.16, -1.56]} s={[0.035, 0.035, 0.02]} sh={false} />
    {/* professor desk: ledgers 1847/1846, open ledger, inkwell+quill, candle, bell, scroll */}
    <group position={[-0.55, 0, -0.85]}>
      <Bx m={oakMat} p={[0, 1.02, 0]} s={[2.3, 0.1, 0.85]} />
      <Bx m={col('#5a3c22')} p={[0, 0.52, 0.32]} s={[2.15, 0.92, 0.08]} />
      {[-0.72, 0, 0.72].map((x) => <group key={x}>
        <Bx m={col('#6e4a2c')} p={[x, 0.55, 0.375]} s={[0.58, 0.68, 0.03]} sh={false} />
        <Sp m={brass} p={[x, 0.55, 0.4]} s={[0.035, 0.035, 0.02]} sh={false} /></group>)}
      {[-1.02, 1.02].map((x) => <Bx key={x} m={col('#4a3421')} p={[x, 0.5, -0.1]} s={[0.16, 1.0, 0.6]} />)}
      <Book p={[-0.82, 1.16, -0.08]} s={[0.56, 0.17, 0.42]} c="#6e2430" title="1846" r={[0, 0.1, 0]} flat />
      <Book p={[-0.8, 1.33, -0.08]} s={[0.52, 0.16, 0.4]} c="#2e5a4a" title="1847" r={[0, -0.07, 0]} flat />
      <Pl m={pageMat()} p={[0.12, 1.09, 0.05]} s={[0.72, 0.5]} r={[-Math.PI / 2 + 0.05, 0, 0.08]} />
      <InkwellQuill p={[0.62, 1.07, -0.18]} />
      <group position={[0.92, 1.07, 0.18]}>   {/* candle */}
        <Cy m={brass} p={[0, 0.025, 0]} s={[0.1, 0.05, 0.1]} />
        <Cy m={col('#f6efdb')} p={[0, 0.17, 0]} s={[0.045, 0.26, 0.045]} />
        <Sp m={basic('#ffb84a')} p={[0, 0.36, 0]} s={[0.032 * flame, 0.065 * flame, 0.032]} sh={false} />
        <mesh geometry={CIRC} material={basic('#ffdf9e')} position={[0, 0.36, -0.02]} scale={0.14 * flame} />
      </group>
      <group position={[-0.25, 1.07, 0.28]}>  {/* brass desk bell */}
        <Sp m={brass} p={[0, 0.05, 0]} s={[0.1, 0.075, 0.1]} />
        <Cy m={iron} p={[0, 0.135, 0]} s={[0.018, 0.05, 0.018]} sh={false} />
      </group>
      <group position={[1.02, 1.07, -0.22]} rotation={[0, 0, 0.12]}>  {/* rolled chart scroll */}
        <Cy m={col('#f0e6cc')} p={[0, 0.3, 0]} s={[0.07, 0.62, 0.07]} />
        <Tor ring m={col('#b2391f')} p={[0, 0.3, 0]} s={[0.075, 0.075, 1]} r={[Math.PI / 2, 0, 0]} />
      </group>
    </group>
    {/* skeleton model right of desk + microscope on the back bench */}
    <SkeletonModel p={[1.85, 0, -0.8]} ry={-0.18} />
    {/* tiered benches: back -> mid -> foreground (parallax) */}
    <BenchRow z={0.42} topY={1.0} w={5.7} seats={[-2.05, -0.7, 0.7, 2.05]} seed={1} />
    <Microscope p={[0, 1.05, 0.32]} ry={0.25} />
    <BenchRow z={1.38} topY={0.9} w={6.3} seats={[-2.25, -0.75, 0.75, 2.25]} seed={2} />
    <group position={[0, 0, 2.42]}>
      <Bx m={oakMat} p={[0, 0.8, 0]} s={[7.3, 0.11, 0.95]} />
      <Bx m={col('#5a3c22')} p={[0, 0.42, 0.4]} s={[7.3, 0.68, 0.08]} />
      <Book p={[-2.45, 0.98, 0.05]} s={[1.15, 0.26, 0.8]} c="#6e2430" title="OBSTETRICS" r={[0, 0.12, 0]} flat />
      <Book p={[2.45, 0.98, 0.05]} s={[1.15, 0.26, 0.8]} c="#2e5a4a" title="ANATOMY" r={[0, -0.1, 0]} flat />
      <Pl m={pageMat('18.3% → 2.2%')} p={[0, 0.88, 0.18]} s={[1.35, 0.95]} r={[-Math.PI / 2 + 0.1, 0, 0]} />
      <InkwellQuill p={[1.15, 0.86, 0.28]} s={1.25} />
      {/* low shoulder silhouettes L/R: foreground parallax only, not characters */}
      {[-2.9, 2.9].map((x) => <Sp key={x} m={col('#33302e')} p={[x, 0.44, 0.8]} s={[0.85, 0.5, 0.5]} sh={false} />)}
    </group>
    {/* blinds light stripes raking across the room + dust */}
    {[-1.7, -0.55, 0.6, 1.75].map((x, i) =>
      <Pl key={x} m={stripeMat} p={[x, 2.5 - i * 0.12, -0.35]} s={[0.62, 4.6]} r={[0, 0, 0.52]} />)}
    <Dust f={f} cx={0} cy={2.6} cz={-0.4} n={30} spread={2.6} />
  </group>);
};
/** Set C switch wrapper — `which` picks the room; all other props pass through. */
export const SetC: React.FC<SetCProps & {which?: 'autopsy' | 'lecture'}> =
  ({which = 'autopsy', ...rest}) =>
    which === 'lecture' ? <LectureHallSet {...rest} /> : <AutopsyBasinSet {...rest} />;
export default SetC;
