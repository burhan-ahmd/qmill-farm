// SET A — Semmelweis (Vienna 1847): A1 hospital street exterior + A2 corridor arcade / staircase.
// Source spec: environment/v2/set-A-exterior-corridor.md (58 + 56 detail items, locked palette).
// Conventions copied from 03_piggly/set.tsx + solids.ts: shared unit geometries, cached toon/basic/
// canvas-painted materials (cache key folds in drawn state), tiny Bx/Pl/Cy/Sp/Tb builders, framed
// signs (ink backing + face offset >=0.02, never coplanar), deterministic frame-driven motion from `f`,
// solids as [x0,x1,y0,y1,z0,z1,name] with genuine openings left open.
// Self-contained on purpose: no engine imports (own toon ramp identical to engine LOOK_RAMP), so the
// coordinator can drop this file anywhere in the tree. Characters are NOT built here (cast agents own
// them); hero signs sit in the upper 2/3, caption band (floor/feet) stays clear.
//
// LOCAL COORDINATES (metres, character ~1.7 m, ground y=0):
//   Exterior: facade front plane z=0, door centre x=0, street/camera toward +z, cornice y=9.6, roof ~12.4.
//             Gate gap in fence x -1.1..1.1 at z=3.2. Suggested cam [0,2.4,17.5] -> [0,4.8,0].
//   Corridor: runs toward -z, camera at +z. Right wall (doors/basin) inner face x=3.0, left arcade
//             columns x=-3.0, vault crown y=5.0, staircase z=-15.5..-19.5, landing window z=-21.
//             Basin hero station at [2.15,0,-5.5]. Suggested cam [0.4,2.0,6.5] -> [0.6,1.9,-8].
import React from 'react';
import * as THREE from 'three';

export type V3 = [number, number, number];
/** piggly solids.ts format: [x0, x1, y0, y1, z0, z1, name], local to each set's origin above */
export type SetASolid = [number, number, number, number, number, number, string];
export interface SetAProps {
  /** frame number (30 fps identity timeline); drives smoke, pigeons, sign swing, basin ripples, dust */
  f?: number;
  position?: V3;
  rotation?: V3;
  scale?: number | V3;
  /** 'lite' drops pigeons/smoke/dust/foreground cobble bumps for far/background use */
  detail?: 'full' | 'lite';
}
export interface SetACombinedProps extends SetAProps { variant: 'exterior' | 'corridor' }

// ---------- frame math (deterministic, stateless — piggly set.tsx style) ----------
const loop = (f: number, period: number, phase = 0) => ((f / period + phase) % 1 + 1) % 1;
// seeded rng for texture speckle / clutter scatter (never Math.random: frames must be reproducible)
const rng = (seed: number) => { let s = seed % 2147483647; if (s <= 0) s += 2147483646;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

// ---------- shared geometry + cached materials ----------
const BOX = new THREE.BoxGeometry(1, 1, 1), PLANE = new THREE.PlaneGeometry(1, 1),
  CYL = new THREE.CylinderGeometry(1, 1, 1, 14), CYLT = new THREE.CylinderGeometry(0.62, 1, 1, 16),
  SPH = new THREE.SphereGeometry(1, 14, 10), CIRC = new THREE.CircleGeometry(1, 24),
  ARCH = new THREE.CircleGeometry(1, 24, 0, Math.PI),               // upper semicircle, flat side down
  CONE = new THREE.CylinderGeometry(0.06, 1, 1, 18),                // near-point cone (spire, lamp caps)
  CONEO = new THREE.CylinderGeometry(0.42, 1, 1, 18, 1, true),      // open shade cone
  TORUS = new THREE.TorusGeometry(1, 0.16, 8, 24),
  TORUSH = new THREE.TorusGeometry(1, 0.055, 8, 32, Math.PI);       // half-torus arch rib
const RAMP = (() => { // identical stops to engine LOOK_RAMP so toon shading matches the rest of the film
  const d = new Uint8Array([74, 76, 102, 255, 128, 128, 150, 255, 198, 196, 204, 255,
    240, 238, 238, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 5, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
})();
const INK = '#241726', SERIF = 'Georgia, "Times New Roman", serif',
  SANS = '"Archivo Black", Impact, sans-serif';
// locked palette (ENVIRONMENT-BOARD / set-A spec)
const PAL = { limeStone: '#C9B99A', plaster: '#E8E0CC', green: '#3F5A4C', oak: '#4A3320',
  enamel: '#F2EFE6', linen: '#EDE6D6', limeWater: '#DDE8D8', brass: '#B08D3E', oxblood: '#6E1F1F' };
const matCache = new Map<string, THREE.Material>();
const col = (c: string, gloss = 0) => { const k = `col:${c}:${gloss}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshToonMaterial({gradientMap: RAMP, color: c}));
  return matCache.get(k)!; };
const basic = (c: string) => { const k = `bas:${c}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshBasicMaterial({color: c}));
  return matCache.get(k)!; };
const ghost = (c: string, opacity: number) => { const k = `gho:${c}:${opacity}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshBasicMaterial(
    {color: c, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide}));
  return matCache.get(k)!; };
const colDS = (c: string) => { const k = `ds:${c}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshToonMaterial(
    {gradientMap: RAMP, color: c, side: THREE.DoubleSide}));
  return matCache.get(k)!; };
/** canvas-texture material, cached by `key` — callers MUST fold drawn state into the key (piggly rule) */
const painted = (key: string, w: number, h: number, paint: (g: CanvasRenderingContext2D) => void,
  o: {rep?: [number, number]; basic?: boolean; alpha?: boolean; ds?: boolean} = {}) => {
  if (!matCache.has(key)) {
    if (typeof document === 'undefined') matCache.set(key, col(PAL.limeStone));
    else { const c = document.createElement('canvas'); c.width = w; c.height = h;
      paint(c.getContext('2d')!);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      if (o.rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.rep[0], o.rep[1]); }
      matCache.set(key, o.basic
        ? new THREE.MeshBasicMaterial({map: t, transparent: !!o.alpha, alphaTest: o.alpha ? 0.08 : 0, side: THREE.DoubleSide})
        : new THREE.MeshToonMaterial({gradientMap: RAMP, map: t, side: o.ds ? THREE.DoubleSide : THREE.FrontSide})); }
  }
  return matCache.get(key)!;
};
const speck = (g: CanvasRenderingContext2D, w: number, h: number, n: number, a: number,
  rnd: () => number, size = 2, rgb = '36,23,38') => {
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rgb},${a * (0.4 + rnd() * 0.6)})`;
    g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * size, 1 + rnd() * size); }
};

/** Readable diegetic sign face: auto-fits every line to 88% of canvas width, so long German words
 *  (ALLGEMEINES KRANKENHAUS) never clip. lines = [text, relativeWeight, colour?]. */
const signMat = (key: string, lines: [string, number, string?][], bg: string, border: string,
  o: {w?: number; h?: number; font?: string; weight?: number} = {}) => {
  const W = o.w ?? 1024, H = o.h ?? 512;
  return painted(`sign:${key}`, W, H, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const bw = Math.min(W, H) * 0.045;
    g.lineWidth = bw; g.strokeStyle = border; g.strokeRect(bw / 2, bw / 2, W - bw, H - bw);
    g.lineWidth = bw * 0.32; g.strokeRect(bw * 1.6, bw * 1.6, W - bw * 3.2, H - bw * 3.2);
    const tot = lines.reduce((a, l) => a + l[1], 0);
    let y = H * 0.07; const avail = H * 0.86;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [text, wt, colour] of lines) {
      const lh = (avail * wt) / tot; let fs = lh * 0.88;
      const setFont = () => { g.font = `${o.weight ?? 900} ${fs}px ${o.font ?? SANS}`; };
      setFont();
      while (g.measureText(text).width > W * 0.88 && fs > 8) { fs *= 0.94; setFont(); }
      g.fillStyle = colour ?? INK; g.fillText(text, W / 2, y + lh / 2 + 2);
      y += lh;
    }
  });
};

// ---------- tiny builders (flat toon + ink trim, offsets >= 0.01, never coplanar) ----------
const Bx: React.FC<{m: THREE.Material; p: V3; s: V3; r?: V3; sh?: boolean}> = ({m, p, s, r, sh = true}) =>
  <mesh geometry={BOX} material={m} position={p} scale={s} rotation={r} castShadow={sh} receiveShadow />;
const Pl: React.FC<{m: THREE.Material; p: V3; s: [number, number]; r?: V3}> = ({m, p, s, r}) =>
  <mesh geometry={PLANE} material={m} position={p} scale={[s[0], s[1], 1]} rotation={r} receiveShadow />;
const Cy: React.FC<{m: THREE.Material; p: V3; s: V3; r?: V3; tap?: boolean; sh?: boolean}> =
  ({m, p, s, r, tap, sh = true}) =>
  <mesh geometry={tap ? CYLT : CYL} material={m} position={p} scale={s} rotation={r} castShadow={sh} receiveShadow />;
const Sp: React.FC<{m: THREE.Material; p: V3; s: V3; sh?: boolean}> = ({m, p, s, sh = true}) =>
  <mesh geometry={SPH} material={m} position={p} scale={s} castShadow={sh} receiveShadow />;
const Disc: React.FC<{m: THREE.Material; p: V3; s: [number, number]; r?: V3}> = ({m, p, s, r}) =>
  <mesh geometry={CIRC} material={m} position={p} scale={[s[0], s[1], 1]} rotation={r} receiveShadow />;
const ArchPl: React.FC<{m: THREE.Material; p: V3; s: [number, number]; r?: V3}> = ({m, p, s, r}) =>
  <mesh geometry={ARCH} material={m} position={p} scale={[s[0], s[1], 1]} rotation={r} receiveShadow />;
/** tube between two points (rails, spokes, harness, branches, cobweb strands) */
const Tb: React.FC<{a: V3; b: V3; r?: number; m: THREE.Material}> = ({a, b, r = 0.014, m}) => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return <mesh geometry={CYL} material={m} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]}
    quaternion={q} scale={[r, len, r]} castShadow />;
};
/** framed sign: ink backing board + printed face offset in front (local +z); ry turns it to its wall */
const Sg: React.FC<{mat: THREE.Material; p: V3; ry?: number; w: number; h: number; tilt?: number}> =
  ({mat, p, ry = 0, w, h, tilt = 0}) => (
  <group position={p} rotation={[tilt, ry, 0]}>
    <Bx m={col(INK)} p={[0, 0, -0.025]} s={[w + 0.07, h + 0.07, 0.035]} sh={false} />
    <Pl m={mat} p={[0, 0, 0.006]} s={[w, h]} />
  </group>
);

// ---------- surface textures (no flat wall anywhere: joints + speckle + wear on every surface) ----------
const ashlarMat = painted('ashlar', 1024, 1024, (g) => {
  const rnd = rng(11); g.fillStyle = PAL.limeStone; g.fillRect(0, 0, 1024, 1024);
  const tones = ['#CDBD9E', '#C2AF8C', '#D6C6A6', '#BBA982', '#CFC0A2'];
  for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) {
    const x = c * 256 + (r % 2) * 128, y = r * 128;
    g.fillStyle = tones[Math.floor(rnd() * tones.length)]; g.fillRect(x + 3, y + 3, 250, 122);
    g.fillStyle = 'rgba(255,250,235,.20)'; g.fillRect(x + 3, y + 3, 250, 10);
    g.fillStyle = 'rgba(70,55,35,.18)'; g.fillRect(x + 3, y + 112, 250, 13);
  }
  g.strokeStyle = 'rgba(88,72,48,.65)'; g.lineWidth = 5;
  for (let r = 0; r <= 8; r++) { g.beginPath(); g.moveTo(0, r * 128); g.lineTo(1024, r * 128); g.stroke(); }
  speck(g, 1024, 1024, 5200, 0.16, rnd, 2.4); speck(g, 1024, 1024, 1800, 0.14, rnd, 2, '255,252,240');
  for (let i = 0; i < 7; i++) { // hairline cracks
    g.strokeStyle = 'rgba(60,48,32,.5)'; g.lineWidth = 2; g.beginPath();
    let x = rnd() * 1024, y = rnd() * 700; g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 46; y += 34 + rnd() * 40; g.lineTo(x, y); } g.stroke();
  }
  const moss = g.createLinearGradient(0, 830, 0, 1024); // damp + moss rising from the base
  moss.addColorStop(0, 'rgba(74,96,58,0)'); moss.addColorStop(1, 'rgba(74,96,58,.5)');
  g.fillStyle = moss; g.fillRect(0, 830, 1024, 194);
}, {rep: [4, 2.4]});
const rusticatedMat = painted('rusticated', 1024, 512, (g) => {
  const rnd = rng(23); g.fillStyle = '#B7A37E'; g.fillRect(0, 0, 1024, 512);
  for (let r = 0; r < 4; r++) for (let c = -1; c < 3; c++) {
    const x = c * 384 + (r % 2) * 192, y = r * 128;
    g.fillStyle = ['#BFAA85', '#AE986F', '#C6B28C'][Math.floor(rnd() * 3)];
    g.fillRect(x + 9, y + 9, 366, 110);
    g.fillStyle = 'rgba(255,250,235,.26)'; g.fillRect(x + 9, y + 9, 366, 9);
    g.fillStyle = 'rgba(50,38,20,.4)'; g.fillRect(x + 9, y + 104, 366, 15);
  }
  speck(g, 1024, 512, 3400, 0.2, rnd, 2.6);
  const damp = g.createLinearGradient(0, 330, 0, 512);
  damp.addColorStop(0, 'rgba(52,66,44,0)'); damp.addColorStop(1, 'rgba(52,66,44,.62)');
  g.fillStyle = damp; g.fillRect(0, 330, 1024, 182);
}, {rep: [4, 1]});
const slateMat = painted('slate', 1024, 512, (g) => {
  const rnd = rng(37); g.fillStyle = '#3E4A58'; g.fillRect(0, 0, 1024, 512);
  const tones = ['#46536A', '#38434F', '#4E5C6E', '#333E4C', '#55657A'];
  for (let r = 0; r < 10; r++) for (let c = -1; c < 9; c++) {
    const x = c * 128 + (r % 2) * 64, y = r * 52;
    g.fillStyle = tones[Math.floor(rnd() * tones.length)]; g.fillRect(x + 2, y, 124, 50);
    g.fillStyle = 'rgba(210,228,245,.20)'; g.fillRect(x + 2, y, 124, 6);   // wet sheen lip
    g.fillStyle = 'rgba(10,14,20,.45)'; g.fillRect(x + 2, y + 42, 124, 8);
  }
  speck(g, 1024, 512, 1400, 0.16, rnd, 2, '200,220,240');
}, {rep: [5, 2]});
const cobbleMat = painted('cobble', 1024, 1024, (g) => {
  const rnd = rng(41); g.fillStyle = '#4A4238'; g.fillRect(0, 0, 1024, 1024); // wet mud joints
  const tones = ['#8B7D68', '#7A6C58', '#97876E', '#6E6050', '#A08E72', '#83735E'];
  for (let r = 0; r < 10; r++) for (let c = -1; c < 8; c++) {
    const x = c * 146 + (r % 2) * 73 + (rnd() - 0.5) * 10, y = r * 104 + (rnd() - 0.5) * 8;
    g.fillStyle = tones[Math.floor(rnd() * tones.length)];
    g.beginPath(); g.ellipse(x + 68, y + 48, 64, 44, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(235,242,250,.30)'; // wet top highlight on every stone
    g.beginPath(); g.ellipse(x + 52, y + 30, 34, 15, -0.35, 0, 7); g.fill();
    g.fillStyle = 'rgba(20,16,12,.30)';
    g.beginPath(); g.ellipse(x + 78, y + 74, 40, 13, 0, 0, 7); g.fill();
  }
  speck(g, 1024, 1024, 2200, 0.18, rnd, 2.2);
}, {rep: [7, 4]});
const plasterMat = painted('plaster', 1024, 1024, (g) => {
  const rnd = rng(53); g.fillStyle = PAL.plaster; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 26; i++) { // tonal blotches + patched repair rectangles
    g.fillStyle = `rgba(${170 + rnd() * 40},${155 + rnd() * 30},${115 + rnd() * 25},.20)`;
    g.fillRect(rnd() * 900, rnd() * 900, 70 + rnd() * 190, 50 + rnd() * 130);
  }
  g.strokeStyle = 'rgba(120,104,76,.35)'; g.lineWidth = 3;
  for (let y = 0; y <= 1024; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  speck(g, 1024, 1024, 4600, 0.13, rnd, 2.2);
  for (let i = 0; i < 9; i++) {
    g.strokeStyle = 'rgba(96,80,56,.5)'; g.lineWidth = 2; g.beginPath();
    let x = rnd() * 1024, y = rnd() * 600; g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 52; y += 40 + rnd() * 46; g.lineTo(x, y); } g.stroke();
  }
  const scuff = g.createLinearGradient(0, 700, 0, 1024); // hand-height scuff band
  scuff.addColorStop(0, 'rgba(90,74,50,0)'); scuff.addColorStop(0.55, 'rgba(90,74,50,.20)');
  scuff.addColorStop(1, 'rgba(90,74,50,.42)');
  g.fillStyle = scuff; g.fillRect(0, 700, 1024, 324);
}, {rep: [6, 1.6]});
const slabMat = painted('slabs', 1024, 1024, (g) => {
  const rnd = rng(67); g.fillStyle = '#5C5244'; g.fillRect(0, 0, 1024, 1024);
  const tones = ['#A99B80', '#97876C', '#B4A68A', '#8B7B60', '#A2947A'];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const x = c * 256, y = r * 256, chequer = (r + c) % 2 === 0;
    g.fillStyle = chequer ? tones[Math.floor(rnd() * 3)] : tones[2 + Math.floor(rnd() * 3)];
    g.fillRect(x + 4, y + 4, 248, 248);
    g.fillStyle = 'rgba(255,250,238,.13)'; g.fillRect(x + 4, y + 4, 248, 14);
    if (rnd() < 0.5) { g.fillStyle = 'rgba(40,32,20,.35)'; // chipped corner
      g.beginPath(); g.moveTo(x + 252, y + 4); g.lineTo(x + 252, y + 44); g.lineTo(x + 212, y + 4); g.fill(); }
  }
  speck(g, 1024, 1024, 3800, 0.16, rnd, 2.4);
  for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(52,42,28,.55)'; g.lineWidth = 2.5; g.beginPath();
    let x = rnd() * 1024, y = rnd() * 1024; g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (rnd() - 0.5) * 160; y += (rnd() - 0.5) * 160; g.lineTo(x, y); } g.stroke(); }
}, {rep: [2.2, 8]});
const oakMat = painted('oak', 512, 512, (g) => {
  const rnd = rng(71); g.fillStyle = PAL.oak; g.fillRect(0, 0, 512, 512);
  for (let p = 0; p < 5; p++) { const x = p * 103;
    g.fillStyle = `rgba(${rnd() < 0.5 ? '255,220,170' : '18,8,2'},${0.06 + rnd() * 0.1})`;
    g.fillRect(x, 0, 103, 512);
    for (let k = 0; k < 12; k++) { g.strokeStyle = `rgba(24,12,4,${0.16 + rnd() * 0.2})`; g.lineWidth = 1.6;
      g.beginPath(); const gx = x + 8 + rnd() * 88; g.moveTo(gx, 0);
      g.bezierCurveTo(gx + (rnd() - 0.5) * 14, 170, gx + (rnd() - 0.5) * 14, 340, gx, 512); g.stroke(); }
    g.fillStyle = 'rgba(12,6,2,.75)'; g.fillRect(x, 0, 4, 512);
    const kx = x + 30 + rnd() * 44, ky = rnd() * 512; // knot
    g.strokeStyle = 'rgba(20,10,4,.6)'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(kx, ky, 9, 14, 0, 0, 7); g.stroke();
  }
}, {rep: [1, 1]});
const brickMat = painted('brick', 512, 512, (g) => {
  const rnd = rng(83); g.fillStyle = '#C9BBA0'; g.fillRect(0, 0, 512, 512);
  const tones = ['#9A5A44', '#8A4E3A', '#A8664E', '#7E4634'];
  for (let r = 0; r < 12; r++) for (let c = -1; c < 5; c++) {
    const x = c * 128 + (r % 2) * 64, y = r * 43;
    g.fillStyle = tones[Math.floor(rnd() * tones.length)]; g.fillRect(x + 3, y + 3, 122, 37);
    g.fillStyle = 'rgba(30,16,10,.28)'; g.fillRect(x + 3, y + 30, 122, 10);
  }
  speck(g, 512, 512, 1800, 0.2, rnd, 2.2);
}, {rep: [1.4, 1.4]});
/** painted view through glass / arches: dawn sky, rooftops, spire — so no window is a flat fill */
const viewMat = (key: string, warm: boolean) => painted(`view:${key}`, 512, 512, (g) => {
  const rnd = rng(warm ? 97 : 101);
  const sky = g.createLinearGradient(0, 0, 0, 512);
  if (warm) { sky.addColorStop(0, '#F6C98A'); sky.addColorStop(0.6, '#F2DFB4'); sky.addColorStop(1, '#E8E4CE'); }
  else { sky.addColorStop(0, '#A9BED2'); sky.addColorStop(0.6, '#D8DEDC'); sky.addColorStop(1, '#EDE6D2'); }
  g.fillStyle = sky; g.fillRect(0, 0, 512, 512);
  g.fillStyle = warm ? 'rgba(255,246,214,.95)' : 'rgba(250,250,246,.8)';
  g.beginPath(); g.arc(392, 104, 46, 0, 7); g.fill();                       // pale dawn sun
  for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(255,255,255,.55)';      // cloud bands
    g.beginPath(); g.ellipse(rnd() * 512, 50 + rnd() * 130, 110 + rnd() * 90, 17, 0, 0, 7); g.fill(); }
  let x = -20;
  while (x < 512) { const w = 70 + rnd() * 90, h = 120 + rnd() * 150;      // neighbour rooftops
    g.fillStyle = `rgba(${118 + rnd() * 30},${102 + rnd() * 24},${84 + rnd() * 20},.92)`;
    g.fillRect(x, 512 - h, w, h);
    g.fillStyle = 'rgba(66,58,66,.95)';
    g.beginPath(); g.moveTo(x - 6, 512 - h); g.lineTo(x + w / 2, 512 - h - 46); g.lineTo(x + w + 6, 512 - h); g.fill();
    g.fillStyle = 'rgba(255,214,140,.9)';
    for (let wy = 512 - h + 26; wy < 486; wy += 40)
      for (let wx = x + 14; wx < x + w - 16; wx += 34) if (rnd() < 0.55) g.fillRect(wx, wy, 13, 19);
    x += w + 8;
  }
  g.fillStyle = 'rgba(63,90,76,.95)';                                       // verdigris spire
  g.beginPath(); g.moveTo(74, 330); g.lineTo(98, 150); g.lineTo(122, 330); g.fill();
  g.fillRect(80, 330, 36, 182);
}, {basic: true});

// ---------- shared props (lamps, pigeons, cat, barrels, buckets...) ----------
const iron = () => col('#2E2A33'), brass = () => col(PAL.brass, 1), cream = () => col(PAL.enamel),
  stone = () => col(PAL.limeStone), stoneD = () => col('#A8946F'), oak = () => col(PAL.oak),
  greenPaint = () => col(PAL.green), linenM = () => col(PAL.linen);

/** lit gas lamp: fluted post, ladder bar, glass mantle, halo. `s` scales the whole lamp. */
const GasLamp: React.FC<{p: V3; s?: number; f: number; lit?: boolean}> = ({p, s = 1, f, lit = true}) => {
  const flick = lit ? 0.9 + 0.1 * Math.sin(f * 0.9 + p[0] * 3.1) : 0;
  return (<group position={p} scale={s}>
    <Cy m={iron()} p={[0, 0.16, 0]} s={[0.17, 0.32, 0.17]} tap />
    <Cy m={iron()} p={[0, 1.85, 0]} s={[0.055, 3.1, 0.055]} />
    {[0.62, 1.5, 2.6].map((y) => <Cy key={y} m={iron()} p={[0, y, 0]} s={[0.085, 0.07, 0.085]} sh={false} />)}
    <Tb a={[-0.3, 2.92, 0]} b={[0.3, 2.92, 0]} r={0.016} m={iron()} />   {/* ladder bar */}
    <Bx m={iron()} p={[0, 3.32, 0]} s={[0.4, 0.05, 0.4]} sh={false} />
    <Bx m={lit ? basic('#FFE3A0') : col('#5A6468')} p={[0, 3.58, 0]} s={[0.3, 0.46, 0.3]} sh={false} />
    {[-0.16, 0.16].map((dx) => [-0.16, 0.16].map((dz) =>
      <Bx key={`${dx}_${dz}`} m={iron()} p={[dx, 3.58, dz]} s={[0.035, 0.52, 0.035]} sh={false} />))}
    <mesh geometry={CONE} material={iron()} position={[0, 4.02, 0]} scale={[0.34, 0.42, 0.34]} castShadow />
    <Sp m={brass()} p={[0, 4.3, 0]} s={[0.05, 0.07, 0.05]} sh={false} />
    {lit && <Sp m={ghost('#FFD98A', 0.16 * flick)} p={[0, 3.58, 0]} s={[0.62, 0.62, 0.62]} sh={false} />}
  </group>);
};
/** wall lantern with bracket + halo (door pair, corridor sconces reuse the shape smaller) */
const WallLantern: React.FC<{p: V3; ry?: number; f: number; lit?: boolean; s?: number}> =
  ({p, ry = 0, f, lit = true, s = 1}) => (
  <group position={p} rotation={[0, ry, 0]} scale={s}>
    <Tb a={[0, 0.34, 0]} b={[0, 0.34, 0.34]} r={0.018} m={iron()} />
    <Tb a={[0, 0.02, 0]} b={[0, 0.34, 0.3]} r={0.012} m={iron()} />
    <mesh geometry={CONEO} material={iron()} position={[0, 0.3, 0.36]} scale={[0.2, 0.16, 0.2]} castShadow />
    <Cy m={lit ? basic('#FFE3A0') : col('#6A7276')} p={[0, 0.1, 0.36]} s={[0.085, 0.24, 0.085]} sh={false} />
    <Cy m={iron()} p={[0, -0.05, 0.36]} s={[0.11, 0.04, 0.11]} sh={false} />
    {lit && <Sp m={ghost('#FFD98A', 0.15 + 0.03 * Math.sin(f * 0.8 + p[2]))}
      p={[0, 0.1, 0.36]} s={[0.34, 0.34, 0.34]} sh={false} />}
    {!lit && <Pl m={ghost('#2A2422', 0.35)} p={[0, 0.52, 0.02]} s={[0.3, 0.44]} />}  {/* soot mark */}
  </group>
);
const Pigeon: React.FC<{p: V3; ry: number; f: number; phase: number; flying?: boolean}> =
  ({p, ry, f, phase, flying}) => {
  const flap = flying ? Math.sin(f * 0.85 + phase * 9) * 0.85 : 0;
  const peck = flying ? 0 : Math.max(0, Math.sin(f * 0.22 + phase * 7)) * 0.5;
  const grey = col('#7E8894'), dark = col('#4E5866');
  return (<group position={p} rotation={[0, ry, 0]}>
    <Sp m={grey} p={[0, 0.13, 0]} s={[0.085, 0.075, 0.13]} sh={false} />
    <Sp m={col('#5E7A72')} p={[0, 0.19 + (flying ? 0.02 : -peck * 0.05), 0.11]} s={[0.045, 0.045, 0.045]} sh={false} />
    <mesh geometry={CONE} material={col('#C98A3A')} position={[0, 0.185 - peck * 0.05, 0.17]}
      rotation={[Math.PI / 2.3, 0, 0]} scale={[0.016, 0.05, 0.016]} />
    <Bx m={dark} p={[0, 0.15, -0.16]} s={[0.09, 0.015, 0.13]} r={[-0.35, 0, 0]} sh={false} />
    {[-1, 1].map((sd) => <group key={sd} position={[sd * 0.05, 0.18, 0]} rotation={[0, 0, sd * (flying ? flap : 0.25)]}>
      <Bx m={sd < 0 ? grey : dark} p={[sd * 0.11, 0, -0.02]} s={[0.22, 0.012, 0.13]} sh={false} />
    </group>)}
    {!flying && [-0.03, 0.03].map((dx) =>
      <Tb key={dx} a={[dx, 0.07, 0.02]} b={[dx, 0, 0.02]} r={0.007} m={col('#B2543A')} />)}
  </group>);
};
const Cat: React.FC<{p: V3; ry: number; asleep?: boolean}> = ({p, ry, asleep}) => {
  const fur = col('#3A3436'), patch = col('#E8E0CC');
  return (<group position={p} rotation={[0, ry, 0]}>
    <Sp m={fur} p={[0, asleep ? 0.1 : 0.17, 0]} s={[0.13, asleep ? 0.09 : 0.17, 0.15]} />
    <Sp m={patch} p={[0, 0.13, 0.1]} s={[0.085, 0.12, 0.06]} sh={false} />
    <Sp m={fur} p={[0, asleep ? 0.14 : 0.38, asleep ? 0.13 : 0.03]} s={[0.095, 0.09, 0.09]} />
    {[-0.055, 0.055].map((dx) => <mesh key={dx} geometry={CONE} material={fur}
      position={[dx, (asleep ? 0.14 : 0.38) + 0.1, asleep ? 0.13 : 0.03]} scale={[0.035, 0.07, 0.035]} />)}
    {!asleep && <Tb a={[0.08, 0.24, 0.1]} b={[0.1, 0.4, 0.13]} r={0.028} m={fur} />}  {/* washing paw */}
    <Tb a={[-0.1, 0.06, -0.1]} b={[-0.24, 0.05, 0.08]} r={0.026} m={fur} />
    <Tb a={[-0.24, 0.05, 0.08]} b={[-0.16, 0.16, 0.16]} r={0.022} m={fur} />
  </group>);
};
const Barrel: React.FC<{p: V3; s?: number}> = ({p, s = 1}) => (
  <group position={p} scale={s}>
    <Cy m={oakMat} p={[0, 0.34, 0]} s={[0.27, 0.68, 0.27]} />
    <Cy m={oakMat} p={[0, 0.34, 0]} s={[0.295, 0.3, 0.295]} />
    {[0.1, 0.34, 0.58].map((y) => <Cy key={y} m={iron()} p={[0, y, 0]} s={[0.285, 0.035, 0.285]} sh={false} />)}
    <Disc m={col('#B8864E')} p={[0, 0.685, 0]} s={[0.25, 0.25]} r={[-Math.PI / 2, 0, 0]} />
  </group>
);
const Bucket: React.FC<{p: V3; label?: string; lime?: boolean; s?: number}> = ({p, label, lime, s = 1}) => (
  <group position={p} scale={s}>
    <Cy m={col('#8A9296')} p={[0, 0.17, 0]} s={[0.19, 0.34, 0.19]} tap />
    <Cy m={col('#6E767A')} p={[0, 0.345, 0]} s={[0.2, 0.03, 0.2]} sh={false} />
    {lime && <Disc m={col(PAL.limeWater)} p={[0, 0.325, 0]} s={[0.165, 0.165]} r={[-Math.PI / 2, 0, 0]} />}
    <Tb a={[-0.19, 0.34, 0]} b={[0, 0.56, 0]} r={0.01} m={iron()} />
    <Tb a={[0.19, 0.34, 0]} b={[0, 0.56, 0]} r={0.01} m={iron()} />
    {label && <Sg w={0.26} h={0.15} p={[0, 0.17, 0.185]}
      mat={signMat(`bucket-${label}`, [[label, 1, INK]], PAL.enamel, INK, {w: 512, h: 288})} />}
  </group>
);
const Sack: React.FC<{p: V3; ry?: number; label?: string; coal?: boolean}> = ({p, ry = 0, label, coal}) => (
  <group position={p} rotation={[0, ry, 0]}>
    <Sp m={col(coal ? '#4A4238' : '#C9B48A')} p={[0, 0.26, 0]} s={[0.3, 0.3, 0.26]} />
    <Cy m={col(coal ? '#3A342C' : '#B7A37E')} p={[0, 0.52, 0]} s={[0.16, 0.14, 0.14]} tap />
    {coal && [[0.34, 0.06, 0.16], [0.44, 0.05, -0.05], [0.3, 0.05, -0.2]].map(([x, y, z], i) =>
      <Sp key={i} m={col('#1E1C22')} p={[x, y, z]} s={[0.07, 0.055, 0.06]} sh={false} />)}
    {label && <Sg w={0.44} h={0.2} p={[0, 0.27, 0.255]}
      mat={signMat(`sack-${label}`, [[label, 1, '#4A3A22']], '#D8C49A', '#8A6E42', {w: 1024, h: 448})} />}
  </group>
);
const MilkCan: React.FC<{p: V3; s?: number; dented?: boolean}> = ({p, s = 1, dented}) => (
  <group position={p} scale={s} rotation={[0, 0, dented ? 0.05 : 0]}>
    <Cy m={col('#B9C0C2')} p={[0, 0.26, 0]} s={[0.17, 0.52, 0.17]} />
    <Cy m={col('#9AA2A6')} p={[0, 0.56, 0]} s={[0.12, 0.1, 0.12]} tap />
    <Cy m={col('#7E868A')} p={[0, 0.64, 0]} s={[0.13, 0.05, 0.13]} sh={false} />
    {[-1, 1].map((sd) => <Tb key={sd} a={[sd * 0.16, 0.44, 0]} b={[sd * 0.22, 0.3, 0]} r={0.013} m={iron()} />)}
    {dented && <Sp m={col('#8A9296')} p={[0.13, 0.3, 0.1]} s={[0.07, 0.1, 0.05]} sh={false} />}
  </group>
);
const Broom: React.FC<{p: V3; ry?: number; lean?: number}> = ({p, ry = 0, lean = 0.28}) => (
  <group position={p} rotation={[lean, ry, 0]}>
    <Cy m={col('#9A6A3C')} p={[0, 0.75, 0]} s={[0.02, 1.5, 0.02]} />
    <mesh geometry={CONEO} material={col('#C9A85A')} position={[0, 0.16, 0]} scale={[0.13, 0.36, 0.13]} castShadow />
    <Cy m={col('#8A5A30')} p={[0, 0.3, 0]} s={[0.075, 0.05, 0.075]} sh={false} />
  </group>
);
/** folded linen stack with seam lines — wards/midwife dressing reused in corridor */
const LinenStack: React.FC<{p: V3; ry?: number; n?: number; w?: number}> = ({p, ry = 0, n = 4, w = 0.52}) => (
  <group position={p} rotation={[0, ry, 0]}>
    {Array.from({length: n}, (_, i) => <group key={i}>
      <Bx m={i % 2 ? linenM() : cream()} p={[(i % 2 ? 0.015 : -0.015), 0.045 + i * 0.09, 0]}
        s={[w, 0.085, w * 0.72]} r={[0, (i - n / 2) * 0.03, 0]} sh={false} />
      <Bx m={col('#C9BCA0')} p={[0, 0.045 + i * 0.09, w * 0.365]} s={[w * 0.94, 0.016, 0.012]} sh={false} />
    </group>)}
  </group>
);

// ---------- A1 windows: every one dressed differently (spec items 17-25) ----------
type WinKind = 'lace' | 'open' | 'mother' | 'nurse' | 'shutters' | 'box' | 'candle' | 'reflect';
const WindowUnit: React.FC<{p: V3; kind: WinKind; w?: number; h?: number}> = ({p, kind, w = 1.25, h = 1.9}) => {
  const warm = kind === 'mother' || kind === 'nurse' || kind === 'candle';
  const glass = warm ? basic('#F2C878') : kind === 'reflect' ? col('#54687A', 1) : col('#3E5266', 1);
  const frame = col('#E4DCC4');
  const sill = p[1] - h / 2;
  return (<group position={p}>
    <Bx m={col('#6E5F45')} p={[0, 0, -0.05]} s={[w + 0.34, h + 0.3, 0.1]} sh={false} />  {/* deep reveal shadow */}
    <Bx m={frame} p={[0, 0, -0.01]} s={[w + 0.18, h + 0.14, 0.08]} sh={false} />
    <ArchPl m={frame} p={[0, h / 2 + 0.07, -0.01]} s={[w / 2 + 0.09, w / 2 + 0.09]} />
    <Pl m={glass} p={[0, 0, 0.035]} s={[w, h]} />
    <ArchPl m={glass} p={[0, h / 2, 0.035]} s={[w / 2, w / 2]} />
    <Bx m={frame} p={[0, h / 2 + w / 2 + 0.02, 0.02]} s={[0.2, 0.34, 0.1]} sh={false} />   {/* keystone */}
    <Bx m={stone()} p={[0, -h / 2 - 0.1, 0.07]} s={[w + 0.36, 0.11, 0.22]} sh={false} />   {/* sill */}
    <Pl m={ghost('#3A3226', 0.32)} p={[0, -h / 2 - 0.42, -0.005]} s={[w * 0.8, 0.55]} />    {/* soot streak */}
    {/* 3x4 pane mullions, in front of every dressing layer */}
    {[-w / 6, w / 6].map((dx) => <Bx key={dx} m={col('#3A3436')} p={[dx, 0.12, 0.075]}
      s={[0.035, h + w * 0.34, 0.03]} sh={false} />)}
    {[-h / 4, 0, h / 4].map((dy) => <Bx key={dy} m={col('#3A3436')} p={[0, dy, 0.075]}
      s={[w, 0.035, 0.03]} sh={false} />)}
    {kind === 'lace' && <>
      <Pl m={ghost('#FBF6E8', 0.88)} p={[-w * 0.24, 0.1, 0.055]} s={[w * 0.52, h * 0.92]} />
      <Pl m={ghost('#FBF6E8', 0.7)} p={[w * 0.34, h * 0.3, 0.055]} s={[w * 0.3, h * 0.42]} />
      {[-0.36, 0, 0.36].map((dx) => <group key={dx} position={[dx * w, -h / 2 - 0.02, 0.16]}>
        <Cy m={col('#A85A3A')} p={[0, 0.05, 0]} s={[0.075, 0.11, 0.075]} tap sh={false} />
        <Sp m={col('#4E7A3E')} p={[0, 0.16, 0]} s={[0.1, 0.08, 0.09]} sh={false} />
        <Sp m={col('#C23A3A')} p={[0.04, 0.2, 0.05]} s={[0.035, 0.035, 0.035]} sh={false} />
        <Sp m={col('#E86A7A')} p={[-0.05, 0.18, 0.04]} s={[0.03, 0.03, 0.03]} sh={false} />
      </group>)}
    </>}
    {kind === 'open' && <>
      <group position={[-w / 2, 0, 0.06]} rotation={[0, -0.85, 0]}>
        <Bx m={frame} p={[w * 0.24, 0, 0]} s={[w * 0.48, h * 0.94, 0.035]} sh={false} />
        <Pl m={col('#2E3E4E', 1)} p={[w * 0.24, 0, 0.025]} s={[w * 0.4, h * 0.86]} />
      </group>
      <Pl m={colDS('#FBF6E8')} p={[w * 0.22, 0.06, 0.16]} s={[w * 0.44, h * 0.8]} r={[0.12, -0.3, 0.08]} />
      <Pl m={colDS('#F2EAD6')} p={[w * 0.3, -0.12, 0.24]} s={[w * 0.34, h * 0.55]} r={[0.3, -0.55, 0.14]} />
    </>}
    {kind === 'mother' && <>
      <Sp m={col('#5A3A34')} p={[-0.08, 0.32, 0.055]} s={[0.19, 0.21, 0.05]} sh={false} />
      <Bx m={col('#7A4A42')} p={[-0.08, -0.28, 0.055]} s={[0.52, 0.85, 0.05]} sh={false} />
      <Sp m={col('#E8DCC4')} p={[0.22, -0.18, 0.07]} s={[0.2, 0.13, 0.05]} sh={false} />  {/* swaddled baby */}
      <Pl m={ghost('#FBF6E8', 0.55)} p={[-w * 0.38, 0.2, 0.06]} s={[w * 0.22, h * 0.8]} />
    </>}
    {kind === 'nurse' && <>
      <Sp m={col('#E8DCC4')} p={[0.05, 0.42, 0.055]} s={[0.16, 0.18, 0.05]} sh={false} />
      <Bx m={cream()} p={[0.05, 0.62, 0.06]} s={[0.34, 0.12, 0.05]} sh={false} />          {/* mob cap */}
      <Bx m={col('#8AA48E')} p={[0.05, -0.3, 0.055]} s={[0.46, 1.0, 0.05]} sh={false} />
      <Bx m={cream()} p={[0.05, -0.42, 0.07]} s={[0.36, 0.72, 0.04]} sh={false} />          {/* apron */}
    </>}
    {kind === 'shutters' && [-1, 1].map((sd) => (
      <group key={sd} position={[sd * (w / 2 + 0.3), sd > 0 ? -0.06 : 0, 0.05]}
        rotation={[0, sd * 0.18, sd > 0 ? 0.13 : 0]}>                                     {/* one hangs crooked */}
        <Bx m={greenPaint()} p={[0, 0, 0]} s={[0.52, h * 0.96, 0.04]} sh={false} />
        {Array.from({length: 9}, (_, i) => <Bx key={i} m={col('#2E463A')}
          p={[0, -h * 0.42 + i * h * 0.105, 0.03]} s={[0.44, 0.028, 0.02]} r={[0.5, 0, 0]} sh={false} />)}
      </group>
    ))}
    {kind === 'box' && <>
      <Bx m={oak()} p={[0, -h / 2 - 0.04, 0.2]} s={[w + 0.1, 0.2, 0.24]} sh={false} />
      {[-0.42, -0.21, 0, 0.21, 0.42].map((dx, i) => <group key={dx} position={[dx * w, -h / 2 + 0.1, 0.2]}>
        <Sp m={col('#4E7A3E')} p={[0, 0, 0]} s={[0.11, 0.09, 0.1]} sh={false} />
        <Sp m={col(i % 2 ? '#C23A3A' : '#E86A7A')} p={[0.03, 0.07, 0.05]} s={[0.04, 0.04, 0.04]} sh={false} />
        <Tb a={[0.06, -0.04, 0.08]} b={[0.1, -0.3, 0.1]} r={0.012} m={col('#4E7A3E')} />
      </group>)}
      <Pl m={ghost('#FBF6E8', 0.6)} p={[w * 0.36, 0.25, 0.055]} s={[w * 0.26, h * 0.66]} />
    </>}
    {kind === 'candle' && <>
      {[-1, 1].map((sd) => <Pl key={sd} m={ghost('#EAF2F6', 0.5)}
        p={[sd * w * 0.36, h * 0.36, 0.055]} s={[w * 0.3, h * 0.3]} />)}                  {/* frost corners */}
      <Cy m={cream()} p={[0, -h / 2 + 0.16, 0.1]} s={[0.035, 0.24, 0.035]} sh={false} />
      <Sp m={basic('#FFC95A')} p={[0, -h / 2 + 0.34, 0.1]} s={[0.032, 0.055, 0.032]} sh={false} />
      <Sp m={ghost('#FFD98A', 0.22)} p={[0, -h / 2 + 0.34, 0.1]} s={[0.2, 0.2, 0.1]} sh={false} />
    </>}
    {kind === 'reflect' && <>
      <Pl m={ghost('#DCEBF4', 0.4)} p={[-0.08, 0.18, 0.055]} s={[w * 0.34, h * 1.05]} r={[0, 0, 0.5]} />
      <Pl m={ghost('#DCEBF4', 0.22)} p={[0.24, -0.1, 0.055]} s={[w * 0.16, h * 0.9]} r={[0, 0, 0.5]} />
    </>}
    <Bx m={stoneD()} p={[0, sill - p[1] - 0.2, 0.02]} s={[w + 0.2, 0.07, 0.08]} sh={false} />{/* apron ledge */}
  </group>);
};

// ---------- A1: Vienna street + Allgemeines Krankenhaus exterior ----------
const FenceRun: React.FC<{x0: number; x1: number; z: number}> = ({x0, x1, z}) => {
  const n = Math.max(2, Math.round((x1 - x0) / 0.24));
  return (<group>
    {[0.32, 0.92].map((y) => <Bx key={y} m={iron()} p={[(x0 + x1) / 2, y, z]} s={[x1 - x0, 0.045, 0.045]} sh={false} />)}
    {Array.from({length: n + 1}, (_, i) => { const x = x0 + ((x1 - x0) * i) / n;
      return <group key={i}>
        <Cy m={iron()} p={[x, 0.62, z]} s={[0.018, 1.24, 0.018]} sh={false} />
        <mesh geometry={CONE} material={iron()} position={[x, 1.32, z]} scale={[0.04, 0.16, 0.04]} />
      </group>; })}
    <Bx m={stoneD()} p={[(x0 + x1) / 2, 0.09, z]} s={[x1 - x0, 0.18, 0.24]} sh={false} />  {/* plinth */}
  </group>);
};
const GateLeaf: React.FC<{hingeX: number; z: number; ry: number; dir: 1 | -1}> = ({hingeX, z, ry, dir}) => (
  <group position={[hingeX, 0, z]} rotation={[0, ry, 0]}>
    <group position={[dir * 0.55, 0, 0]}>
      {[0.3, 0.95].map((y) => <Bx key={y} m={iron()} p={[0, y, 0]} s={[1.1, 0.05, 0.05]} sh={false} />)}
      {[-0.48, -0.32, -0.16, 0, 0.16, 0.32, 0.48].map((dx) => <group key={dx}>
        <Cy m={iron()} p={[dx, 0.62, 0]} s={[0.017, 1.24, 0.017]} sh={false} />
        <mesh geometry={CONE} material={brass()} position={[dx, 1.31, 0]} scale={[0.038, 0.15, 0.038]} />
      </group>)}
      <mesh geometry={TORUS} material={iron()} position={[0, 0.66, 0.03]} scale={0.17} />
      <Tb a={[-0.52, 0.28, 0]} b={[0.52, 0.97, 0]} r={0.016} m={iron()} />   {/* diagonal brace */}
    </group>
  </group>
);
const Carriage: React.FC<{p: V3; ry: number; f: number}> = ({p, ry, f}) => {
  const cab = col('#2E2438'), trim = brass();
  const wheel = (x: number, r: number) => (
    <group position={[x, r, 0.62]}>
      <mesh geometry={TORUS} material={oak()} scale={r} castShadow />
      <mesh geometry={TORUS} material={iron()} scale={r * 1.02} />
      {Array.from({length: 6}, (_, i) => { const a = (i * Math.PI) / 3;
        return <Tb key={i} a={[-Math.cos(a) * r * 0.92, -Math.sin(a) * r * 0.92, 0]}
          b={[Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, 0]} r={0.02} m={oak()} />; })}
      <Cy m={trim} p={[0, 0, 0.03]} s={[0.09, 0.09, 0.09]} r={[Math.PI / 2, 0, 0]} sh={false} />
    </group>);
  return (<group position={p} rotation={[0, ry, 0]}>
    <Bx m={cab} p={[-0.2, 1.55, 0]} s={[2.0, 1.35, 1.15]} />
    <Cy m={cab} p={[-0.2, 2.24, 0]} s={[0.58, 2.0, 0.58]} r={[0, 0, Math.PI / 2]} />  {/* curved roof */}
    <Bx m={trim} p={[-0.2, 0.9, 0]} s={[2.06, 0.07, 1.2]} sh={false} />
    <Bx m={col('#F2C878')} p={[-0.45, 1.72, 0.59]} s={[0.72, 0.72, 0.03]} sh={false} />{/* curtained window, lit */}
    <Pl m={ghost('#FBF6E8', 0.75)} p={[-0.62, 1.72, 0.615]} s={[0.34, 0.7]} />
    <Bx m={iron()} p={[-0.45, 1.72, 0.62]} s={[0.04, 0.72, 0.02]} sh={false} />
    <Sp m={col('#4A3A34')} p={[-0.18, 1.66, 0.6]} s={[0.17, 0.2, 0.04]} sh={false} />  {/* passenger silhouette */}
    <Bx m={cab} p={[0.42, 1.5, 0.59]} s={[0.62, 1.1, 0.03]} sh={false} />              {/* door panel */}
    <Sp m={trim} p={[0.16, 1.5, 0.64]} s={[0.04, 0.04, 0.04]} sh={false} />
    {wheel(-0.85, 0.62)}{wheel(0.75, 0.42)}
    <group position={[-0.85, 0.62, -0.62]}><mesh geometry={TORUS} material={oak()} scale={0.62} /></group>
    <Bx m={oak()} p={[1.15, 1.28, 0]} s={[0.62, 0.1, 1.0]} />                          {/* driver box */}
    <Bx m={oak()} p={[1.32, 1.62, 0]} s={[0.1, 0.62, 1.0]} />
    <Bx m={col('#5A2E3A')} p={[1.12, 1.4, 0]} s={[0.5, 0.16, 0.9]} sh={false} />        {/* cushion */}
    <group position={[0.95, 1.85, 0.62]}>                                              {/* carriage lamp, lit */}
      <Bx m={iron()} p={[0, 0, 0]} s={[0.16, 0.24, 0.16]} sh={false} />
      <Bx m={basic('#FFE3A0')} p={[0, 0, 0.07]} s={[0.11, 0.17, 0.04]} sh={false} />
      <Sp m={ghost('#FFD98A', 0.18)} p={[0, 0, 0.1]} s={[0.3, 0.3, 0.3]} sh={false} />
    </group>
    <Tb a={[1.3, 0.95, 0.42]} b={[2.5, 1.0, 0.3]} r={0.028} m={oak()} />               {/* shafts */}
    <Tb a={[1.3, 0.95, -0.42]} b={[2.5, 1.0, -0.3]} r={0.028} m={oak()} />
    {/* horse: body, arched neck, head, mane, harness, feathered fetlocks, breath puff */}
    <group position={[3.35, 0, 0]}>
      <Sp m={col('#6E4A30')} p={[0, 1.42, 0]} s={[0.95, 0.5, 0.42]} />
      <Bx m={col('#6E4A30')} p={[0.92, 1.78, 0]} s={[0.72, 0.34, 0.3]} r={[0, 0, 0.72]} />
      <Bx m={col('#7A5438')} p={[1.38, 2.06, 0]} s={[0.62, 0.27, 0.25]} r={[0, 0, -0.38]} />
      <Sp m={col('#8A6444')} p={[1.66, 1.94, 0]} s={[0.17, 0.14, 0.14]} sh={false} />   {/* muzzle */}
      {[-0.09, 0.09].map((dz) => <mesh key={dz} geometry={CONE} material={col('#5A3C26')}
        position={[1.16, 2.34, dz]} scale={[0.045, 0.17, 0.045]} />)}
      <Sp m={inkEye()} p={[1.42, 2.14, 0.14]} s={[0.035, 0.035, 0.02]} sh={false} />
      <Bx m={col('#2E2018')} p={[0.78, 1.98, 0]} s={[0.72, 0.16, 0.12]} r={[0, 0, 0.72]} sh={false} />{/* mane */}
      <Tb a={[-0.92, 1.72, 0]} b={[-1.18, 0.86, 0.05]} r={0.07} m={col('#2E2018')} />    {/* tail */}
      {[[0.62, 0.24], [0.62, -0.24], [-0.66, 0.24], [-0.66, -0.24]].map(([x, z], i) => <group key={i}>
        <Cy m={col('#6E4A30')} p={[x, 0.55, z]} s={[0.085, 1.1, 0.085]} />
        <Sp m={col('#E8E0CC')} p={[x, 0.14, z]} s={[0.11, 0.13, 0.11]} sh={false} />     {/* feathered fetlock */}
        <Cy m={iron()} p={[x + 0.02, 0.045, z]} s={[0.095, 0.09, 0.095]} sh={false} />   {/* hoof */}
      </group>)}
      <mesh geometry={TORUS} material={col('#3A2A1C')} position={[0.62, 1.5, 0]}
        rotation={[0, Math.PI / 2, 0]} scale={[0.46, 0.52, 1]} />                        {/* collar */}
      <Tb a={[0.5, 1.62, 0.3]} b={[-0.85, 1.35, 0.34]} r={0.02} m={col('#3A2A1C')} />    {/* traces */}
      <Bx m={col('#3A2A1C')} p={[1.3, 2.16, 0.16]} s={[0.2, 0.2, 0.03]} sh={false} />    {/* blinker */}
      <Sp m={ghost('#FFFFFF', 0.34)} p={[1.95 + 0.1 * Math.sin(f * 0.16), 1.86, 0.1]}
        s={[0.2, 0.13, 0.13]} sh={false} />                                              {/* breath puff */}
    </group>
  </group>);
};
const inkEye = () => basic(INK);

export const SetAExterior: React.FC<SetAProps> = ({f = 0, position, rotation, scale, detail = 'full'}) => {
  const full = detail === 'full';
  const bays = [-6.2, -3.1, 0, 3.1, 6.2];
  const topKinds: WinKind[] = ['lace', 'mother', 'nurse', 'box', 'reflect'];
  const midKinds: WinKind[] = ['open', 'candle', 'shutters', 'lace', 'box'];
  const gndKinds: WinKind[] = ['reflect', 'candle', 'box', 'shutters'];   // centre bay is the door
  const rnd = rng(7);
  return (<group position={position} rotation={rotation} scale={scale}>
    {/* ===== ground: wet cobble street, pavement, kerb, gutter, puddles, drain ===== */}
    <Pl m={cobbleMat} p={[0, 0, 5.6]} s={[30, 12.4]} r={[-Math.PI / 2, 0, 0]} />
    <Bx m={col('#B9AB8E')} p={[0, 0.045, 1.55]} s={[19, 0.09, 3.1]} sh={false} />       {/* pavement */}
    {Array.from({length: 13}, (_, i) => <Bx key={i} m={col('#8E7F63')}
      p={[-8.4 + i * 1.4, 0.095, 1.55]} s={[0.035, 0.012, 3.0]} sh={false} />)}
    <Bx m={stoneD()} p={[0, 0.07, 3.18]} s={[19, 0.14, 0.22]} sh={false} />              {/* kerb */}
    <Bx m={col('#3E4A52')} p={[0, 0.015, 3.48]} s={[19, 0.03, 0.34]} sh={false} />       {/* gutter water line */}
    {[[-2.6, 6.4, 1.5], [3.4, 8.6, 1.9], [-6.8, 9.6, 1.2]].map(([x, z, r], i) => <group key={i}>
      <Disc m={ghost('#9FB6C4', 0.62)} p={[x, 0.02, z]} s={[r, r * 0.42]} r={[-Math.PI / 2, 0, 0]} />
      <Disc m={ghost('#FFE3A0', 0.3)} p={[x - r * 0.3, 0.028, z]} s={[r * 0.42, r * 0.16]} r={[-Math.PI / 2, 0, 0]} />
      <mesh geometry={TORUS} material={ghost('#EAF2F6', 0.5)} position={[x + r * 0.25, 0.035, z + 0.1]}
        rotation={[Math.PI / 2, 0, 0]} scale={[0.16 + 0.1 * loop(f, 46, i * 0.37), 0.07, 0.1]} />{/* ripple ring */}
    </group>)}
    <group position={[1.9, 0.025, 3.48]}>                                               {/* drain grate */}
      <Bx m={iron()} p={[0, 0, 0]} s={[0.72, 0.03, 0.4]} sh={false} />
      {[-0.24, -0.12, 0, 0.12, 0.24].map((dx) =>
        <Bx key={dx} m={col('#14181C')} p={[dx, 0.02, 0]} s={[0.055, 0.015, 0.32]} sh={false} />)}
    </group>
    {full && Array.from({length: 42}, (_, i) => {                                       /* foreground cobble bumps */
      const x = -9 + rnd() * 18, z = 4.4 + rnd() * 6.4, r = 0.16 + rnd() * 0.15;
      return <Sp key={i} m={col(['#8B7D68', '#7A6C58', '#97876E'][i % 3])}
        p={[x, 0.015, z]} s={[r, r * 0.34, r * 0.78]} sh={false} />;
    })}
    {full && Array.from({length: 16}, (_, i) =>                                          /* fallen leaves at kerb */
      <Disc key={i} m={col(['#B87A34', '#9A5A2E', '#C99A44'][i % 3])}
        p={[-8.6 + rnd() * 17, 0.03, 3.3 + rnd() * 0.7]} s={[0.09, 0.06]} r={[-Math.PI / 2, 0, rnd() * 3]} />)}
    <Pl m={cream()} p={[0.7, 0.03, 4.6]} s={[0.3, 0.4]} r={[-Math.PI / 2, 0, 0.5]} />     {/* paper scrap */}

    {/* ===== background: church spire, neighbour rooftops, sky birds ===== */}
    <group position={[-10.6, 0, -4.5]}>
      <Bx m={col('#B4A284')} p={[0, 3.4, 0]} s={[1.9, 6.8, 1.9]} />
      <Bx m={col('#F2C878')} p={[0, 5.4, 0.97]} s={[0.62, 1.1, 0.04]} sh={false} />      {/* lit belfry */}
      <ArchPl m={col('#F2C878')} p={[0, 5.95, 0.97]} s={[0.31, 0.31]} />
      <Disc m={cream()} p={[0, 4.15, 0.97]} s={[0.42, 0.42]} />                          {/* clock */}
      <Tb a={[0, 4.15, 1.0]} b={[0, 4.45, 1.0]} r={0.025} m={iron()} />
      <Tb a={[0, 4.15, 1.0]} b={[0.24, 4.02, 1.0]} r={0.025} m={iron()} />
      <mesh geometry={CONE} material={col('#3F6A5A')} position={[0, 8.9, 0]} scale={[1.35, 4.3, 1.35]} castShadow />
      <Sp m={brass()} p={[0, 11.2, 0]} s={[0.13, 0.13, 0.13]} sh={false} />              {/* ball finial */}
      <Bx m={brass()} p={[0, 11.62, 0]} s={[0.045, 0.62, 0.045]} sh={false} />            {/* cross */}
      <Bx m={brass()} p={[0, 11.72, 0]} s={[0.36, 0.045, 0.045]} sh={false} />
    </group>
    {[[10.4, -2.5, 5.6, '#B9A888'], [12.6, -4.5, 7.0, '#A89878'], [-12.8, -3.5, 4.6, '#B4A284']].map(
      ([x, z, h, c], i) => <group key={i} position={[x as number, 0, z as number]}>
        <Bx m={col(c as string)} p={[0, (h as number) / 2, 0]} s={[3.4, h as number, 2.6]} />
        <Bx m={col('#5A4A42')} p={[0, (h as number) + 0.62, 0]} s={[3.7, 0.16, 2.2]} r={[0, 0, 0.62]} />
        <Bx m={col('#4E4038')} p={[0, (h as number) + 0.62, 0]} s={[3.7, 0.16, 2.2]} r={[0, 0, -0.62]} />
        {[[-0.8, 0.62], [0.8, 0.62], [-0.8, 0.3], [0.8, 0.3]].map(([dx, fy], k) =>
          <Bx key={k} m={k % 2 ? col('#F2C878') : col('#3E5266')}
            p={[dx, (h as number) * fy, 1.32]} s={[0.52, 0.78, 0.04]} sh={false} />)}
      </group>)}
    {full && Array.from({length: 7}, (_, i) => {                                         /* pigeon flock */
      const t = loop(f, 620, i * 0.045);
      return <Pigeon key={i} flying f={f} phase={i} ry={Math.PI / 2}
        p={[-13 + t * 27, 11.6 + Math.sin(i * 2.3) * 0.7 + Math.sin(f * 0.05 + i) * 0.15, -7 + (i % 3) * 1.1]} />;
    })}

    {/* ===== facade: ashlar upper floors, rusticated ground floor, quoins, cornice ===== */}
    <Bx m={ashlarMat} p={[0, 4.8, -0.62]} s={[16, 9.6, 1.24]} />
    <Bx m={rusticatedMat} p={[0, 1.5, 0.04]} s={[16.06, 3.0, 0.14]} sh={false} />
    <Bx m={stone()} p={[0, 3.06, 0.08]} s={[16.2, 0.16, 0.3]} sh={false} />              {/* string courses */}
    <Bx m={stone()} p={[0, 5.62, 0.06]} s={[16.16, 0.13, 0.24]} sh={false} />
    {[-8.02, 8.02].map((x) => Array.from({length: 12}, (_, i) =>                       /* quoins */
      <Bx key={`${x}_${i}`} m={i % 2 ? stone() : stoneD()} p={[x, 0.42 + i * 0.8, 0.06]}
        s={[i % 2 ? 0.62 : 0.44, 0.72, 0.2]} sh={false} />))}
    <Bx m={stone()} p={[0, 9.72, 0.1]} s={[16.5, 0.26, 0.62]} />                         {/* cornice */}
    {Array.from({length: 39}, (_, i) => <Bx key={i} m={stoneD()}                         /* dentil row */
      p={[-7.9 + i * 0.416, 9.5, 0.16]} s={[0.2, 0.2, 0.3]} sh={false} />)}
    {/* ivy climbing the right corner, leaf by leaf */}
    {Array.from({length: 34}, (_, i) => { const t = i / 33;
      return <Sp key={i} m={col(i % 3 ? '#4E6E3E' : '#5E7F4A')}
        p={[7.55 - t * 0.9 + Math.sin(i * 2.7) * 0.34, 0.5 + t * 7.6, 0.16]}
        s={[0.17, 0.15, 0.07]} sh={false} />; })}
    <Pl m={col('#D8CCAE')} p={[-4.65, 5.0, 0.045]} s={[1.5, 1.1]} />                     {/* patched repair */}
    <Pl m={ghost('#4A5E3A', 0.4)} p={[0, 0.32, 0.12]} s={[15.8, 0.64]} />                 {/* moss/damp base */}

    {/* ===== roof: slate mansard, dormers, chimneys + smoke, pediment medallion ===== */}
    <Bx m={slateMat} p={[0, 10.85, -0.85]} s={[16.6, 0.18, 3.6]} r={[0.6, 0, 0]} />
    <Bx m={slateMat} p={[0, 10.85, -2.75]} s={[16.6, 0.18, 3.6]} r={[-0.6, 0, 0]} />
    <Bx m={col('#33404E')} p={[0, 11.82, -1.8]} s={[16.6, 0.16, 0.5]} sh={false} />       {/* ridge */}
    {[-3.4, 3.4].map((x, i) => <group key={x} position={[x, 10.62, 0.18]}>
      <Bx m={stone()} p={[0, 0, -0.2]} s={[0.94, 1.15, 0.7]} />
      <Bx m={i ? col('#2E3E4E', 1) : basic('#F2C878')} p={[0, 0.02, 0.17]} s={[0.62, 0.85, 0.04]} sh={false} />
      {i === 1 && <Pl m={ghost('#FBF6E8', 0.8)} p={[-0.14, 0.1, 0.2]} s={[0.3, 0.7]} />}
      <Bx m={col('#3E4A58')} p={[0, 0.72, -0.1]} s={[1.15, 0.12, 0.95]} r={[0.5, 0, 0]} sh={false} />
    </group>)}
    {[-5.6, 0.4, 5.9].map((x, i) => <group key={x} position={[x, 11.55, -1.8]}>
      <Bx m={brickMat} p={[0, 0.55, 0]} s={[0.85, 1.7, 0.85]} />
      <Bx m={stone()} p={[0, 1.46, 0]} s={[1.05, 0.14, 1.05]} sh={false} />
      {[-0.22, 0.22].map((dx) => <Cy key={dx} m={col('#8A5A44')} p={[dx, 1.68, 0]} s={[0.14, 0.32, 0.14]} tap sh={false} />)}
      {full && Array.from({length: 5}, (_, k) => { const t = loop(f, 210, k * 0.2 + i * 0.31);
        return <Sp key={k} m={ghost('#EDEAE2', 0.34 * (1 - t))}
          p={[t * 2.3, 2.0 + t * 2.4, 0]} s={[0.3 + t * 0.85, 0.24 + t * 0.6, 0.3 + t * 0.7]} sh={false} />; })}
    </group>)}
    <group position={[0, 10.35, 0.28]}>                                                  {/* pediment */}
      <Bx m={stone()} p={[-1.55, 0.42, 0]} s={[3.5, 0.22, 0.34]} r={[0, 0, 0.42]} />
      <Bx m={stone()} p={[1.55, 0.42, 0]} s={[3.5, 0.22, 0.34]} r={[0, 0, -0.42]} />
      <Disc m={cream()} p={[0, 0.34, 0.06]} s={[0.52, 0.52]} />
      <Disc m={col(PAL.green)} p={[0, 0.34, 0.03]} s={[0.6, 0.6]} />
      <Sg w={0.78} h={0.44} p={[0, 0.34, 0.1]}
        mat={signMat('medallion-1784', [['1784', 1, '#4A3A22']], PAL.enamel, PAL.brass, {w: 512, h: 288, font: SERIF})} />
      {Array.from({length: 9}, (_, i) => { const a = (i / 8) * Math.PI;                 /* carved wreath */
        return <Sp key={i} m={col('#5E7F4A')} p={[Math.cos(a) * 0.72, 0.34 + Math.sin(a) * 0.62, 0.05]}
          s={[0.09, 0.07, 0.04]} sh={false} />; })}
    </group>

    {/* ===== HERO SIGNS (readable at phone size, above caption zone) ===== */}
    <Sg w={11.6} h={1.42} p={[0, 8.72, 0.14]}
      mat={signMat('hero-allgemeines', [
        ['ALLGEMEINES KRANKENHAUS', 1.55, '#3A2E1C'],
        ['VIENNA  ·  1847', 0.85, PAL.oxblood],
      ], '#EFE6CE', '#8A6E42', {w: 2048, h: 512, font: SERIF, weight: 700})} />
    <Sg w={3.1} h={0.62} p={[-6.55, 5.95, 0.14]}
      mat={signMat('alser-strasse', [['ALSER STRASSE', 1, '#F2EFE6']], '#2E4A6E', '#F2EFE6', {w: 1024, h: 224})} />
    <Sg w={2.5} h={0.5} p={[6.35, 5.95, 0.14]}
      mat={signMat('vienna-1847-small', [['VIENNA · 1847', 1, PAL.enamel]], PAL.green, PAL.brass, {w: 1024, h: 224})} />

    {/* ===== windows: 3 floors x 5 bays, no two dressed alike ===== */}
    {bays.map((x, i) => <WindowUnit key={`t${i}`} p={[x, 6.62, 0.1]} kind={topKinds[i]} />)}
    {bays.map((x, i) => <WindowUnit key={`m${i}`} p={[x, 4.28, 0.1]} kind={midKinds[i]} />)}
    {[-6.2, -3.1, 3.1, 6.2].map((x, i) => <WindowUnit key={`g${i}`} p={[x, 1.86, 0.14]} kind={gndKinds[i]} h={1.7} />)}

    {/* ===== entrance: portico, fanlight, green double door, steps, lanterns, cat ===== */}
    <Bx m={col('#5E4F38')} p={[0, 1.72, 0.1]} s={[2.7, 3.6, 0.16]} sh={false} />
    {[-0.56, 0.56].map((dx) => <group key={dx} position={[dx, 0, 0.2]}>
      <Bx m={greenPaint()} p={[0, 1.42, 0]} s={[1.06, 2.84, 0.09]} />
      {[2.18, 1.42, 0.66].map((y) => <Bx key={y} m={col('#324A3E')} p={[0, y, 0.055]}
        s={[0.78, 0.62, 0.03]} sh={false} />)}
      <mesh geometry={TORUS} material={brass()} position={[-dx * 0.28, 1.42, 0.09]} scale={0.085} />
    </group>)}
    <ArchPl m={basic('#F2C878')} p={[0, 2.86, 0.2]} s={[1.12, 1.12]} />                  {/* fanlight glow */}
    {Array.from({length: 7}, (_, i) => { const a = (i / 6) * Math.PI;
      return <Tb key={i} a={[0, 2.86, 0.24]} b={[Math.cos(a) * 1.1, 2.86 + Math.sin(a) * 1.1, 0.24]}
        r={0.02} m={col('#3A3436')} />; })}
    <ArchPl m={ghost('#FFE9B8', 0.28)} p={[0, 2.86, 0.26]} s={[1.3, 1.3]} />
    {[-1.78, 1.78].map((x) => <group key={x} position={[x, 0, 0.95]}>                    {/* portico columns */}
      <Bx m={stone()} p={[0, 0.16, 0]} s={[0.56, 0.32, 0.56]} />
      <Cy m={col('#D8CCAE')} p={[0, 1.95, 0]} s={[0.21, 3.3, 0.21]} tap />
      {[-0.1, 0, 0.1].map((dx) => <Bx key={dx} m={stoneD()} p={[dx, 1.95, 0.2]} s={[0.03, 3.1, 0.02]} sh={false} />)}
      <Bx m={stone()} p={[0, 3.68, 0]} s={[0.58, 0.2, 0.58]} />
    </group>)}
    <Bx m={stone()} p={[0, 3.92, 0.72]} s={[4.4, 0.3, 1.35]} />                          {/* portico entablature */}
    <Sg w={3.4} h={0.44} p={[0, 3.92, 1.42]}
      mat={signMat('maternity-first', [['MATERNITY CLINIC — FIRST DIVISION', 1, PAL.enamel]],
        PAL.green, PAL.brass, {w: 1600, h: 224})} />
    {[0, 1, 2].map((i) => <group key={i}>                                                {/* worn steps */}
      <Bx m={i % 2 ? stone() : stoneD()} p={[0, 0.09 + i * 0.15, 1.78 - i * 0.34]}
        s={[3.3 - i * 0.3, 0.18, 0.72]} sh={false} />
      <Disc m={col('#CFC0A2')} p={[0, 0.185 + i * 0.15, 1.78 - i * 0.34]}
        s={[0.85, 0.24]} r={[-Math.PI / 2, 0, 0]} />                                     {/* hollowed wear */}
    </group>)}
    <group position={[1.95, 0.1, 2.05]}>                                                 {/* boot scraper */}
      {[-0.14, 0.14].map((dx) => <Tb key={dx} a={[dx, 0, 0]} b={[dx, 0.3, 0]} r={0.016} m={iron()} />)}
      <Tb a={[-0.16, 0.3, 0]} b={[0.16, 0.3, 0]} r={0.014} m={iron()} />
    </group>
    <WallLantern p={[-2.45, 2.72, 0.14]} f={f} s={1.25} />
    <WallLantern p={[2.45, 2.72, 0.14]} f={f} s={1.25} />
    <Cat p={[1.28, 0.42, 1.32]} ry={-0.5} />

    {/* ===== fence, open gate (parallax), piers, notice board ===== */}
    <FenceRun x0={-8.6} x1={-1.35} z={3.05} />
    <FenceRun x0={1.35} x1={8.6} z={3.05} />
    {[-1.28, 1.28].map((x) => <group key={x} position={[x, 0, 3.05]}>
      <Bx m={stone()} p={[0, 0.72, 0]} s={[0.46, 1.44, 0.46]} />
      <Bx m={stoneD()} p={[0, 1.5, 0]} s={[0.58, 0.13, 0.58]} sh={false} />
      <Sp m={stone()} p={[0, 1.72, 0]} s={[0.19, 0.19, 0.19]} />
    </group>)}
    <GateLeaf hingeX={-1.1} z={3.05} ry={0.95} dir={1} />                                {/* fix5: swung INWARD, behind cast (was toward camera = ghost band through torso) */}
    <GateLeaf hingeX={1.1} z={3.05} ry={-0.55} dir={-1} />                              {/* fix5: inward, clear of Klein */}
    <Sg w={1.7} h={0.42} p={[1.28, 1.06, 3.34]}
      mat={signMat('gate-plaque', [['MATERNITY CLINIC', 1, '#3A2E1C']], '#C9A85A', '#6E5426', {w: 1024, h: 256})} />
    <group position={[-2.7, 0, 3.35]} rotation={[0, 0.1, 0]}>                            {/* notice board */}
      {[-0.42, 0.42].map((dx) => <Cy key={dx} m={oak()} p={[dx, 0.65, 0]} s={[0.04, 1.3, 0.04]} />)}
      <Bx m={oak()} p={[0, 1.42, 0]} s={[1.15, 0.95, 0.06]} />
      {[[-0.28, 1.58, 0.05], [0.26, 1.62, -0.07], [-0.05, 1.2, 0.1]].map(([x, y, rz], i) =>
        <Pl key={i} m={cream()} p={[x, y, 0.045]} s={[0.42, 0.52]} r={[0, 0, rz]} />)}
      <Disc m={col(PAL.oxblood)} p={[0.26, 1.44, 0.06]} s={[0.055, 0.055]} />            {/* red wax seal */}
    </group>

    {/* ===== poster pillar (Litfasssaeule) with the CHILD-BED FEVER notice ===== */}
    <group position={[-7.3, 0, 4.9]}>
      <Cy m={col('#4E6E5E')} p={[0, 1.55, 0]} s={[0.56, 3.1, 0.56]} />
      <Cy m={stoneD()} p={[0, 0.14, 0]} s={[0.72, 0.28, 0.72]} />
      <mesh geometry={CONE} material={col('#2E463A')} position={[0, 3.42, 0]} scale={[0.78, 0.66, 0.78]} castShadow />
      <Sp m={brass()} p={[0, 3.82, 0]} s={[0.07, 0.09, 0.07]} sh={false} />
      <Sg w={0.92} h={1.3} p={[0, 2.12, 0.55]}
        mat={signMat('childbed-poster', [
          ['NOTICE', 0.62, '#FFFFFF'], ['CHILD-BED', 0.95, PAL.oxblood], ['FEVER', 1.25, PAL.oxblood],
          ['Notice to Midwives — 1847', 0.55, INK],
        ], '#F6EFE0', PAL.oxblood, {w: 768, h: 1024, font: SERIF, weight: 700})} />
      <Sg w={0.8} h={0.62} p={[0.42, 1.08, 0.42]} ry={0.72} tilt={0.04}
        mat={signMat('poster-1847', [['1847', 1.2, INK], ['FIRST DIVISION', 0.55, '#5A4A34']],
          '#EFE6CE', INK, {w: 640, h: 512, font: SERIF, weight: 700})} />
      <Sg w={0.72} h={0.56} p={[-0.44, 1.02, 0.4]} ry={-0.75} tilt={-0.05}
        mat={signMat('poster-wash', [['WASH', 1, PAL.green], ['HANDS', 1, PAL.green]],
          PAL.enamel, PAL.green, {w: 512, h: 448})} />
      <Pl m={cream()} p={[0.3, 2.72, 0.5]} s={[0.3, 0.4]} r={[0.2, 0.5, 0.24]} />         {/* torn overlapping handbill */}
    </group>

    {/* ===== street life: carriage, lamps, cart, pump, stores, laundry ===== */}
    <Carriage p={[4.1, 0, 5.9]} ry={-0.06} f={f} />
    <GasLamp p={[-6.1, 0, 8.1]} s={1.18} f={f} />                                        {/* foreground parallax lamp */}
    <GasLamp p={[7.1, 0, 4.15]} s={0.92} f={f} />                                        {/* smaller repeat = depth */}
    <group position={[-4.6, 0, 4.35]} rotation={[0, 0.35, 0]}>                           {/* handcart with sacks */}
      <Bx m={oak()} p={[0, 0.52, 0]} s={[1.5, 0.09, 0.95]} />
      {[-0.44, 0.44].map((dz) => <Bx key={dz} m={oak()} p={[0, 0.72, dz]} s={[1.5, 0.34, 0.05]} sh={false} />)}
      {[-0.52, 0.52].map((dz) => <group key={dz} position={[-0.25, 0.42, dz]}>
        <mesh geometry={TORUS} material={oak()} scale={0.42} castShadow />
        {[0, 1, 2].map((i) => { const a = (i * Math.PI) / 3;
          return <Tb key={i} a={[-Math.cos(a) * 0.38, -Math.sin(a) * 0.38, 0]}
            b={[Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0]} r={0.016} m={oak()} />; })}
      </group>)}
      <Tb a={[0.72, 0.5, 0.3]} b={[1.55, 0.04, 0.38]} r={0.026} m={oak()} />              {/* shafts resting */}
      <Tb a={[0.72, 0.5, -0.3]} b={[1.55, 0.04, -0.38]} r={0.026} m={oak()} />
      <Sack p={[-0.32, 0.56, 0]} ry={0.4} /><Sack p={[0.34, 0.56, -0.08]} ry={-0.3} />
    </group>
    <MilkCan p={[-3.35, 0.09, 2.5]} /><MilkCan p={[-3.02, 0.09, 2.62]} s={0.82} />
    <MilkCan p={[-3.62, 0.09, 2.78]} s={0.68} dented />
    <group position={[6.9, 0, 2.15]}>                                                    {/* cast-iron water pump */}
      <Cy m={col('#2E463A')} p={[0, 0.55, 0]} s={[0.13, 1.1, 0.13]} />
      <Cy m={col('#2E463A')} p={[0, 1.16, 0]} s={[0.17, 0.14, 0.17]} tap />
      <Tb a={[0, 0.92, 0]} b={[-0.42, 0.78, 0]} r={0.035} m={col('#2E463A')} />          {/* spout */}
      <Tb a={[0.1, 1.18, 0]} b={[0.78, 1.42, 0]} r={0.024} m={iron()} />                 {/* handle */}
      <Sp m={oak()} p={[0.82, 1.44, 0]} s={[0.05, 0.05, 0.05]} sh={false} />
      <Bucket p={[-0.48, 0, 0.12]} lime s={0.85} />
      <Disc m={ghost('#3E4A52', 0.55)} p={[0, 0.1, 0]} s={[0.72, 0.52]} r={[-Math.PI / 2, 0, 0]} />
    </group>
    <group position={[-6.9, 0, 1.7]}>                                                    {/* firewood stack + axe */}
      {[0, 1, 2, 3].map((row) => Array.from({length: 5 - (row > 2 ? 1 : 0)}, (_, i) =>
        <group key={`${row}_${i}`} position={[-0.62 + i * 0.31 + row * 0.07, 0.17 + row * 0.29, 0]}>
          <Cy m={oak()} p={[0, 0, -0.3]} s={[0.145, 0.72, 0.145]} r={[Math.PI / 2, 0, 0]} sh={false} />
          <Disc m={col('#D8B47E')} p={[0, 0, 0.07]} s={[0.135, 0.135]} />
          <Disc m={col('#B8864E')} p={[0, 0, 0.078]} s={[0.08, 0.08]} />
          <Disc m={col('#8A5A30')} p={[0, 0, 0.085]} s={[0.032, 0.032]} />
        </group>))}
      <Cy m={oak()} p={[1.15, 0.24, 0.25]} s={[0.26, 0.48, 0.26]} />
      <Tb a={[1.15, 0.48, 0.25]} b={[1.5, 1.12, 0.3]} r={0.026} m={col('#9A6A3C')} />     {/* axe haft */}
      <Bx m={col('#6E767A')} p={[1.18, 0.56, 0.26]} s={[0.2, 0.13, 0.035]} r={[0, 0, -0.5]} sh={false} />
    </group>
    <Sack p={[5.9, 0.09, 2.6]} ry={0.5} coal /><Sack p={[6.35, 0.09, 2.35]} ry={-0.4} coal />
    <Barrel p={[-5.85, 0.09, 2.45]} /><Barrel p={[-5.32, 0.09, 2.6]} s={0.86} />
    <group position={[5.15, 0.09, 2.5]}>                                                 {/* crate of bottles */}
      <Bx m={oakMat} p={[0, 0.24, 0]} s={[0.72, 0.48, 0.52]} />
      {[-0.22, 0, 0.22].map((dx) => [-0.13, 0.13].map((dz) =>
        <Cy key={`${dx}_${dz}`} m={col('#2E5A44', 1)} p={[dx, 0.58, dz]} s={[0.055, 0.26, 0.055]} sh={false} />))}
    </group>
    <Bucket p={[2.35, 0.09, 2.7]} label="LIME" lime />                                   {/* porter's lime bucket */}
    <Broom p={[-2.15, 0.09, 3.0]} ry={0.2} />
    <group position={[-1.92, 0.09, 3.02]} rotation={[0.24, -0.15, 0]}>                    {/* shovel */}
      <Cy m={col('#9A6A3C')} p={[0, 0.62, 0]} s={[0.02, 1.24, 0.02]} />
      <Bx m={col('#6E767A')} p={[0, 0.02, 0.02]} s={[0.24, 0.3, 0.03]} sh={false} />
    </group>
    <group position={[9.35, 4.55, 1.3]}>                                                 {/* laundry line, right wing */}
      <Tb a={[-1.5, 0.25, 0]} b={[1.5, 0.25, 0]} r={0.011} m={iron()} />
      {[[-1.05, 1.0, 1.25, '#F2EFE6'], [-0.25, 0.62, 0.8, '#DCE4E2'], [0.42, 0.55, 0.72, '#E8DCC4'],
        [1.02, 0.7, 0.55, '#C9D4C2']].map(([x, w, h, c], i) => (
        <group key={i} position={[x as number, 0.25, 0]} rotation={[0.05 * Math.sin(f * 0.07 + i * 1.7), 0.12, 0.03 * Math.sin(f * 0.09 + i)]}>
          <Pl m={colDS(c as string)} p={[0, -(h as number) / 2, 0]} s={[w as number, h as number]} />
          {[-0.32, 0.32].map((k) => <Bx key={k} m={oak()} p={[k * (w as number), 0.03, 0]}
            s={[0.035, 0.1, 0.035]} sh={false} />)}
        </group>))}
    </group>
    {full && [[-1.8, 7.6, 0.6], [-1.35, 7.95, 2.4], [2.2, 9.9, -0.8], [5.9, 7.2, 1.2], [-4.9, 9.2, -2.0]]
      .map(([x, z, ry], i) => <Pigeon key={i} p={[x, 0.02, z]} ry={ry} f={f} phase={i * 1.37} />)}
    {full && [[-3.5, 0.34, 6.9, 7.5], [2.5, 0.26, 8.9, 8.5], [-0.5, 0.44, 5.2, 6.0]].map(([x, y, z, w], i) =>
      <Pl key={i} m={ghost('#EDEAE2', 0.16)} p={[x + Math.sin(f * 0.012 + i * 2.1) * 0.7, y, z]}
        s={[w, 0.55]} />)}                                                               {/* ankle fog wisps */}
  </group>);
};

// ---------- A2: corridor arcade + staircase (autopsy door -> basin -> maternity) ----------
/** door on the right wall (inner face x=3.0), facing -x into the corridor; local +z = out of wall */
const CorridorDoor: React.FC<{z: number; kind: 'autopsy' | 'maternity' | 'plain'; f: number}> = ({z, kind, f}) => {
  const ajar = kind === 'maternity';
  return (<group position={[3.0, 0, z]} rotation={[0, -Math.PI / 2, 0]}>
    <Bx m={col('#5E4F38')} p={[0, 1.32, -0.06]} s={[1.34, 2.78, 0.14]} sh={false} />     {/* reveal */}
    <Bx m={stone()} p={[0, 2.78, 0.02]} s={[1.5, 0.18, 0.2]} sh={false} />                {/* lintel */}
    <Bx m={stoneD()} p={[0, 0.035, 0.24]} s={[1.4, 0.07, 0.5]} sh={false} />             {/* hollowed threshold */}
    <Disc m={col('#CFC0A2')} p={[0, 0.075, 0.26]} s={[0.42, 0.18]} r={[-Math.PI / 2, 0, 0]} />
    {ajar && <Pl m={basic('#F6C878')} p={[0, 1.32, -0.02]} s={[1.14, 2.6]} />}           {/* warm ward light */}
    {ajar && <Pl m={ghost('#FFD98A', 0.3)} p={[-0.2, 0.03, 1.05]} s={[1.1, 2.0]} r={[-Math.PI / 2, 0, 0.22]} />}
    <group position={[-0.57, 0, 0.02]} rotation={[0, ajar ? -0.62 : 0, 0]}>
      <group position={[0.57, 0, 0]}>
        <Bx m={kind === 'autopsy' ? oakMat : greenPaint()} p={[0, 1.32, 0]} s={[1.14, 2.64, 0.09]} />
        {[2.02, 1.32, 0.62].map((y) => <Bx key={y}
          m={kind === 'autopsy' ? col('#3E2A18') : col('#324A3E')} p={[0, y, 0.055]}
          s={[0.84, 0.56, 0.03]} sh={false} />)}
        {kind === 'autopsy' && <>
          {[0.35, 1.32, 2.3].map((y) => <Bx key={y} m={iron()} p={[-0.18, y, 0.07]}
            s={[0.78, 0.09, 0.025]} sh={false} />)}                                       {/* strap hinges */}
          {[-0.48, -0.2, 0.08].map((dx) => [0.35, 2.3].map((y) =>
            <Sp key={`${dx}_${y}`} m={iron()} p={[dx, y, 0.09]} s={[0.028, 0.028, 0.028]} sh={false} />))}
          <Bx m={basic('#E8B96A')} p={[0, 2.02, 0.06]} s={[0.44, 0.5, 0.03]} sh={false} />{/* frosted window glow */}
          {[-0.15, 0, 0.15].map((dx) => <Bx key={dx} m={iron()} p={[dx, 2.02, 0.085]}
            s={[0.03, 0.52, 0.02]} sh={false} />)}                                        {/* bars */}
        </>}
        <mesh geometry={TORUS} material={kind === 'autopsy' ? iron() : brass()}
          position={[0.42, 1.3, 0.1]} scale={0.085} />                                    {/* ring handle */}
      </group>
    </group>
    {kind === 'autopsy' && <Sg w={1.72} h={0.62} p={[0, 3.14, 0.1]}
      mat={signMat('autopsy-room', [['AUTOPSY ROOM', 1.25, INK], ['Pathological Anatomy', 0.62, '#5A4A34']],
        PAL.enamel, INK, {w: 1200, h: 448, font: SERIF, weight: 700})} />}
    {kind === 'maternity' && <Sg w={1.72} h={0.62} p={[0, 3.14, 0.1]}
      mat={signMat('maternity-door', [['MATERNITY', 1.25, PAL.enamel], ['First Clinic', 0.62, '#DDE8D8']],
        PAL.green, PAL.brass, {w: 1200, h: 448, font: SERIF, weight: 700})} />}
    {kind === 'plain' && <Sg w={1.2} h={0.4} p={[0, 2.98, 0.08]}
      mat={signMat('ward-2', [['WARD 2', 1, PAL.enamel]], PAL.green, PAL.brass, {w: 768, h: 256})} />}
    <Bx m={ghost('#241726', 0.001)} p={[0, 0, 0]} s={[0.001, 0.001, 0.001]} sh={false} />{/* f anchor (flicker upstream) */}
    <Sp m={ghost('#FFD98A', kind === 'autopsy' ? 0.1 + 0.02 * Math.sin(f * 0.5) : 0)}
      p={[0, 2.02, 0.3]} s={[0.42, 0.42, 0.42]} sh={false} />
  </group>);
};
/** THE thesis prop: enamel basin of chlorinated lime water on an iron stand, brightest thing in frame */
const BasinStation: React.FC<{p: V3; f: number}> = ({p, f}) => (
  <group position={p}>
    {[-0.3, 0.3].map((dx) => [-0.24, 0.24].map((dz) =>
      <Tb key={`${dx}_${dz}`} a={[dx * 1.18, 0, dz * 1.18]} b={[dx, 0.82, dz]} r={0.02} m={iron()} />))}
    <mesh geometry={TORUS} material={iron()} position={[0, 0.84, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.42, 0.42, 0.35]} />
    <Cy m={cream()} p={[0, 0.92, 0]} s={[0.46, 0.2, 0.46]} tap />                         {/* enamel basin */}
    <mesh geometry={TORUS} material={col('#D8D2C2')} position={[0, 1.02, 0]}
      rotation={[Math.PI / 2, 0, 0]} scale={[0.45, 0.45, 0.3]} />                                      {/* rolled rim */}
    <Disc m={basic('#EAF2E2')} p={[0, 1.0, 0]} s={[0.4, 0.4]} r={[-Math.PI / 2, 0, 0]} />{/* milky lime water */}
    {[0, 1].map((i) => { const t = loop(f, 52, i * 0.5);
      return <mesh key={i} geometry={TORUS} material={ghost('#FFFFFF', 0.55 * (1 - t))}
        position={[0, 1.015, 0]} rotation={[Math.PI / 2, 0, 0]}
        scale={[0.08 + t * 0.3, 0.08 + t * 0.3, 0.08]} />; })}                              {/* scrub ripples */}
    {[[0.14, 0.1], [-0.2, 0.06], [0.05, -0.22], [-0.1, -0.14], [0.24, -0.08]].map(([x, z], i) =>
      <Sp key={i} m={ghost('#FFFFFF', 0.75)} p={[x, 1.03, z]} s={[0.028, 0.02, 0.028]} sh={false} />)}
    <Sp m={ghost('#FFF6D8', 0.2)} p={[0, 1.12, 0]} s={[0.66, 0.4, 0.66]} sh={false} />    {/* light-shaft catch */}
    <group position={[0.62, 0, 0.34]}>                                                   {/* enamel jug */}
      <Cy m={cream()} p={[0, 0.24, 0]} s={[0.17, 0.48, 0.17]} tap />
      <Cy m={col('#2E5A7A')} p={[0, 0.44, 0]} s={[0.145, 0.05, 0.145]} sh={false} />
      <Tb a={[0.15, 0.4, 0]} b={[0.26, 0.22, 0]} r={0.018} m={cream()} />
    </group>
    <Tb a={[-0.42, 0.78, 0.3]} b={[0.42, 0.78, 0.3]} r={0.014} m={iron()} />              {/* towel rail */}
    <Pl m={colDS(PAL.linen)} p={[-0.12, 0.52, 0.32]} s={[0.44, 0.52]} r={[0.06, 0, 0.02]} />
    <Pl m={ghost('#B9C4B2', 0.55)} p={[-0.12, 0.38, 0.335]} s={[0.3, 0.24]} />            {/* damp patch */}
    <Tb a={[0.48, 1.5, -0.2]} b={[0.48, 1.06, -0.2]} r={0.006} m={col('#8A6E42')} />     {/* nail brush on string */}
    <Bx m={oak()} p={[0.48, 1.0, -0.2]} s={[0.16, 0.05, 0.07]} sh={false} />
    <Bx m={col('#D8CCAE')} p={[0.48, 0.96, -0.2]} s={[0.15, 0.04, 0.06]} sh={false} />
  </group>
);
const Trolley: React.FC<{p: V3; ry: number; covered?: boolean}> = ({p, ry, covered}) => (
  <group position={p} rotation={[0, ry, 0]}>
    <Bx m={oak()} p={[0, 0.72, 0]} s={[1.5, 0.07, 0.68]} />
    {[-0.66, 0.66].map((dx) => [-0.26, 0.26].map((dz) =>
      <Tb key={`${dx}_${dz}`} a={[dx, 0.7, dz]} b={[dx, 0.16, dz]} r={0.02} m={iron()} />))}
    {[-0.66, 0.66].map((dx) => [-0.26, 0.26].map((dz) =>
      <group key={`w${dx}_${dz}`} position={[dx, 0.15, dz]}>
        <mesh geometry={TORUS} material={iron()} scale={0.14} />
        <Cy m={brass()} p={[0, 0, 0]} s={[0.04, 0.05, 0.04]} r={[Math.PI / 2, 0, 0]} sh={false} />
      </group>))}
    <Tb a={[0.78, 0.78, -0.28]} b={[1.0, 1.02, -0.28]} r={0.018} m={iron()} />            {/* push handles */}
    <Tb a={[0.78, 0.78, 0.28]} b={[1.0, 1.02, 0.28]} r={0.018} m={iron()} />
    <Tb a={[1.0, 1.02, -0.28]} b={[1.0, 1.02, 0.28]} r={0.018} m={oak()} />
    {covered
      ? <><Sp m={linenM()} p={[-0.05, 0.88, 0]} s={[0.72, 0.2, 0.34]} />                  {/* respectful covered shape */}
          <Bx m={linenM()} p={[-0.05, 0.78, 0]} s={[1.42, 0.16, 0.66]} sh={false} />
          <Bx m={col('#C9BCA0')} p={[0.32, 0.86, 0]} s={[0.05, 0.3, 0.68]} sh={false} /></>
      : <LinenStack p={[-0.25, 0.76, 0]} n={5} w={0.78} />}
  </group>
);

export const SetACorridor: React.FC<SetAProps> = ({f = 0, position, rotation, scale, detail = 'full'}) => {
  const full = detail === 'full';
  const rnd = rng(19);
  const bays = [1, -3, -7, -11, -15];                    // arcade column z positions (left wall)
  const vaultStrips = Array.from({length: 11}, (_, i) => {
    const a = (i / 10) * Math.PI;                        // elliptical barrel vault, crown y=5.0
    return {x: 3.35 * Math.cos(a), y: 3.3 + 1.7 * Math.sin(a),
      rz: Math.atan2(1.7 * Math.cos(a), -3.35 * Math.sin(a) || -0.001)};
  });
  return (<group position={position} rotation={rotation} scale={scale}>
    {/* ===== floor: stone slabs, worn traffic path, mop sheen, boot prints, lime footprints ===== */}
    <Pl m={slabMat} p={[0, 0, -9]} s={[7.2, 25]} r={[-Math.PI / 2, 0, 0]} />
    <Pl m={ghost('#EDE2C8', 0.3)} p={[0.15, 0.012, -7.5]} s={[1.9, 17]} r={[-Math.PI / 2, 0, 0]} />
    <Disc m={ghost('#B9CBD2', 0.4)} p={[-1.4, 0.016, -6.2]} s={[1.15, 0.7]} r={[-Math.PI / 2, 0, 0]} />
    {Array.from({length: 9}, (_, i) => <Disc key={i} m={ghost('#4A3A28', 0.42 - i * 0.04)}
      p={[2.45 - (i % 2) * 0.34, 0.018, -4.2 - i * 0.52]} s={[0.09, 0.17]} r={[-Math.PI / 2, 0, 0.12]} />)}
    {Array.from({length: 7}, (_, i) => <Disc key={`l${i}`} m={ghost('#F2EFE6', 0.55 - i * 0.06)}
      p={[1.75 - (i % 2) * 0.3 - i * 0.14, 0.02, -5.6 - i * 0.5]} s={[0.085, 0.16]} r={[-Math.PI / 2, 0, -0.2]} />)}
    <Pl m={cream()} p={[-0.9, 0.025, 0.9]} s={[0.32, 0.44]} r={[-Math.PI / 2, 0, 0.7]} />  {/* fallen paper */}
    <group position={[1.15, 0.04, 1.5]} rotation={[0, 0.6, 0]}>                           {/* dropped glove */}
      <Bx m={col('#E8DCC4')} p={[0, 0, 0]} s={[0.13, 0.035, 0.24]} sh={false} />
      {[-0.045, -0.015, 0.015, 0.045].map((dx) =>
        <Bx key={dx} m={col('#E8DCC4')} p={[dx, 0, 0.17]} s={[0.024, 0.03, 0.11]} sh={false} />)}
    </group>

    {/* ===== right wall: plaster, green wainscot, skirting, doors ===== */}
    <Bx m={plasterMat} p={[3.28, 2.6, -9]} s={[0.56, 5.2, 25]} />
    <Bx m={greenPaint()} p={[2.99, 0.62, -9]} s={[0.05, 1.24, 25]} sh={false} />
    <Bx m={col('#324A3E')} p={[2.97, 1.28, -9]} s={[0.09, 0.09, 25]} sh={false} />        {/* chair rail */}
    {Array.from({length: 14}, (_, i) => <Bx key={i} m={col('#E8E0CC')}                   /* peeling paint flecks */
      p={[2.955, 0.25 + rnd() * 0.85, 1.5 - rnd() * 20]} s={[0.015, 0.07 + rnd() * 0.09, 0.1]} sh={false} />)}
    <Bx m={oak()} p={[2.98, 0.09, -9]} s={[0.07, 0.18, 25]} sh={false} />                 {/* skirting */}
    <CorridorDoor z={-5.5} kind="autopsy" f={f} />
    <CorridorDoor z={-11.5} kind="maternity" f={f} />
    <CorridorDoor z={-14.6} kind="plain" f={f} />

    {/* ===== left arcade: columns, arches, bright courtyard beyond ===== */}
    <Pl m={viewMat('courtyard', true)} p={[-7.6, 3.1, -7]} s={[19, 6.4]} r={[0, Math.PI / 2, 0]} />
    <Pl m={col('#A9B48E')} p={[-5.3, 0.01, -7]} s={[4.6, 19]} r={[-Math.PI / 2, 0, 0]} />  {/* courtyard grass */}
    <group position={[-5.6, 0, -9.5]}>                                                   {/* courtyard tree */}
      <Tb a={[0, 0, 0]} b={[0.25, 2.6, 0.1]} r={0.17} m={oak()} />
      <Tb a={[0.25, 2.6, 0.1]} b={[-0.9, 3.9, 0.4]} r={0.08} m={oak()} />
      <Tb a={[0.25, 2.6, 0.1]} b={[1.25, 4.1, -0.3]} r={0.075} m={oak()} />
      <Tb a={[0.25, 2.6, 0.1]} b={[0.35, 4.5, 0.5]} r={0.06} m={oak()} />
      {[[0, 4.3, 0, 1.25], [-1.0, 4.15, 0.4, 0.85], [1.3, 4.35, -0.3, 0.9], [0.4, 5.0, 0.3, 0.95]]
        .map(([x, y, z, r], i) => <Sp key={i} m={col(i % 2 ? '#5E7F4A' : '#4E6E3E')}
          p={[x, y, z]} s={[r, r * 0.78, r]} />)}
    </group>
    {bays.map((z, i) => <group key={z} position={[-3.0, 0, z]}>
      <Bx m={stone()} p={[0, 0.24, 0]} s={[0.62, 0.48, 0.62]} />                          {/* base, scuffed */}
      <Cy m={col('#D8CCAE')} p={[0, 1.85, 0]} s={[0.26, 2.85, 0.26]} tap />
      {[-0.13, 0, 0.13].map((dz) => <Bx key={dz} m={stoneD()} p={[0.25, 1.85, dz]}
        s={[0.025, 2.7, 0.035]} sh={false} />)}                                           {/* fluting */}
      <Bx m={stone()} p={[0, 3.38, 0]} s={[0.64, 0.24, 0.64]} />                          {/* capital */}
      <Pl m={ghost('#4A3A28', 0.3)} p={[0.27, 0.55, 0]} s={[0.4, 0.7]} r={[0, Math.PI / 2, 0]} />
      {i === 1 && <group position={[0.1, 2.35, 0.55]}>                                   {/* potted plant on ledge */}
        <Cy m={col('#A85A3A')} p={[0, 0, 0]} s={[0.15, 0.24, 0.15]} tap sh={false} />
        <Sp m={col('#4E7A3E')} p={[0, 0.24, 0]} s={[0.24, 0.2, 0.24]} sh={false} />
        <Tb a={[0.14, 0.16, 0.08]} b={[0.3, -0.42, 0.16]} r={0.014} m={col('#4E7A3E')} />
        <Tb a={[-0.1, 0.18, -0.06]} b={[-0.22, -0.3, -0.12]} r={0.012} m={col('#5E8A4E')} />
      </group>}
    </group>)}
    {[[-1, 1], [-5, 1], [-9, 1], [-13, 1]].map(([z], i) => <group key={z}>                {/* receding arches */}
      <mesh geometry={TORUSH} material={col('#D8CCAE')} position={[-3.0, 3.3, z]}
        rotation={[0, Math.PI / 2, 0]} scale={[2.0, 1.35, 1]} castShadow />
      <Bx m={plasterMat} p={[-3.0, 4.42, z]} s={[0.5, 0.85, 4.0]} sh={false} />           {/* spandrel band */}
      <Bx m={stone()} p={[-3.0, 3.3 + 1.32, z]} s={[0.56, 0.3, 0.34]} sh={false} />       {/* keystone */}
      {i === 0 && <Sg w={1.5} h={0.44} p={[-2.72, 4.42, z]} ry={Math.PI / 2}
        mat={signMat('first-clinic-arch', [['FIRST MATERNITY CLINIC', 1, PAL.enamel]],
          PAL.green, PAL.brass, {w: 1200, h: 320})} />}
    </group>)}
    <Bx m={plasterMat} p={[-3.28, 2.6, -18.6]} s={[0.56, 5.2, 5.4]} />                    {/* left wall past arcade */}
    <Bx m={greenPaint()} p={[-2.99, 0.62, -18.6]} s={[0.05, 1.24, 5.4]} sh={false} />

    {/* ===== barrel vault + transverse ribs + foreground arch/column (parallax frame) ===== */}
    {vaultStrips.map((v, i) => <Bx key={i} m={plasterMat} p={[v.x, v.y + 0.06, -9]}
      s={[1.42, 0.12, 25]} r={[0, 0, v.rz]} sh={false} />)}
    {[2.2, -1, -5, -9, -13, -16.5].map((z) =>
      <mesh key={z} geometry={TORUSH} material={col('#C4B494')} position={[0, 3.3, z]}
        scale={[3.35, 1.7, 1]} castShadow />)}
    {Array.from({length: 13}, (_, i) => { const a = (i / 12) * Math.PI;                  /* foreground voussoirs */
      return <Bx key={i} m={i % 2 ? stone() : stoneD()}
        p={[3.35 * Math.cos(a), 3.3 + 1.7 * Math.sin(a), 2.35]} s={[0.92, 0.42, 0.5]}
        r={[0, 0, a - Math.PI / 2]} />; })}
    <group position={[-3.25, 0, 2.35]}>                                                  {/* oversized FG column */}
      <Bx m={stone()} p={[0, 0.3, 0]} s={[0.95, 0.6, 0.95]} />
      <Cy m={col('#D8CCAE')} p={[0, 2.15, 0]} s={[0.4, 3.4, 0.4]} tap />
      {[-0.2, 0, 0.2].map((dz) => <Bx key={dz} m={stoneD()} p={[0.39, 2.15, dz]}
        s={[0.03, 3.2, 0.05]} sh={false} />)}
      <Bx m={stone()} p={[0, 3.98, 0]} s={[0.98, 0.3, 0.98]} />
      <Sg w={0.62} h={0.86} p={[0.44, 1.95, 0.18]} ry={Math.PI / 2 - 0.35} tilt={0.03}
        mat={signMat('fg-poster', [['CHILD-BED', 0.9, PAL.oxblood], ['FEVER', 1.2, PAL.oxblood],
          ['1847', 0.7, INK]], '#F6EFE0', PAL.oxblood, {w: 512, h: 704, font: SERIF, weight: 700})} />
    </group>
    <group position={[2.95, 3.55, 2.5]}>                                                 {/* FG hanging lantern */}
      <Tb a={[0, 1.15, 0]} b={[0, 0.32, 0]} r={0.014} m={iron()} />
      <mesh geometry={CONEO} material={iron()} position={[0, 0.26, 0]} scale={[0.34, 0.26, 0.34]} castShadow />
      <Cy m={basic('#FFE3A0')} p={[0, 0, 0]} s={[0.14, 0.34, 0.14]} sh={false} />
      <Cy m={iron()} p={[0, -0.2, 0]} s={[0.18, 0.05, 0.18]} sh={false} />
      <Sp m={ghost('#FFD98A', 0.15)} p={[0, 0, 0]} s={[0.52, 0.52, 0.52]} sh={false} />
    </group>
    {/* cobweb, top-right vault corner */}
    {Array.from({length: 6}, (_, i) => { const a = (i / 5) * Math.PI * 0.55;
      return <Tb key={i} a={[2.98, 4.72, 1.6]} b={[2.98 - Math.sin(a) * 0.85, 4.72 - Math.cos(a) * 0.85 + 0.3, 1.6]}
        r={0.004} m={ghost('#EDEAE2', 0.6)} />; })}
    {[0.3, 0.55, 0.8].map((r) => <mesh key={r} geometry={TORUSH} material={ghost('#EDEAE2', 0.45)}
      position={[2.98, 4.72, 1.6]} rotation={[0, 0, Math.PI]} scale={[r, r, 1]} />)}

    {/* ===== hanging direction sign: the film's thesis in one frame ===== */}
    <group position={[0.35, 4.62, -3.6]} rotation={[0, 0, Math.sin(f * 0.045) * 0.035]}>
      {[-0.95, 0.95].map((dx) => <Tb key={dx} a={[dx, 0, 0]} b={[dx, -0.72, 0]} r={0.011} m={iron()} />)}
      <Bx m={col('#2E463A')} p={[0, -1.02, 0]} s={[2.85, 0.58, 0.06]} />
      {[0.045, -0.045].map((dz) => <Pl key={dz}
        m={signMat('direction', [['← MATERNITY   ·   AUTOPSY →', 1, '#F2EFE6']],
          PAL.green, PAL.brass, {w: 1600, h: 320})}
        p={[0, -1.02, dz]} s={[2.72, 0.5]} r={dz < 0 ? [0, Math.PI, 0] : undefined} />)}
      {[-0.95, 0.95].map((dx) => <Sp key={dx} m={brass()} p={[dx, -0.72, 0]} s={[0.035, 0.035, 0.035]} sh={false} />)}
    </group>

    {/* ===== basin station + WASH HANDS HERE board + lime sack (hero dressing) ===== */}
    <BasinStation p={[2.12, 0, -5.5]} f={f} />
    <Sg w={1.95} h={0.72} p={[2.94, 2.42, -5.5]} ry={-Math.PI / 2}
      mat={signMat('wash-hands-here', [['WASH HANDS HERE', 1.3, PAL.oxblood],
        ['Chlorinated Lime', 0.72, PAL.green]], PAL.enamel, PAL.green, {w: 1400, h: 512})} />
    <Sack p={[2.55, 0, -6.55]} ry={-Math.PI / 2 + 0.2} label="CHLORINATED LIME" />
    <group position={[2.5, 0.52, -6.5]} rotation={[0.5, 0, 0.3]}>                         {/* scoop in sack top */}
      <Cy m={col('#8A9296')} p={[0, 0, 0]} s={[0.09, 0.1, 0.09]} tap sh={false} />
      <Tb a={[0, 0.05, 0]} b={[0.16, 0.24, 0]} r={0.012} m={oak()} />
    </group>
    <Bucket p={[1.55, 0, -6.7]} label="LIME" lime s={0.9} />

    {/* ===== right-wall dressing: chalkboard, anatomy chart, notices, hooks, keys, shelf ===== */}
    <group position={[2.95, 1.95, -8.3]} rotation={[0, -Math.PI / 2, 0]}>
      <Bx m={oak()} p={[0, 0, -0.03]} s={[1.3, 1.0, 0.05]} sh={false} />
      <Pl m={signMat('chalkboard', [['9 AM — Dissection', 1.05, '#F4F1E6'], ['Dr. Kolletschka', 0.8, '#DDE8D8']],
        '#2D4036', '#8A5A30', {w: 1024, h: 768, font: SERIF, weight: 700})} p={[0, 0, 0.005]} s={[1.18, 0.9]} />
      <Bx m={oak()} p={[0, -0.56, 0.05]} s={[1.3, 0.05, 0.12]} sh={false} />
      <Cy m={cream()} p={[0.4, -0.51, 0.06]} s={[0.016, 0.09, 0.016]} r={[0, 0, Math.PI / 2]} sh={false} />
    </group>
    <group position={[2.96, 2.0, -3.7]} rotation={[0, -Math.PI / 2, 0.02]}>
      <Pl m={painted('anatomy', 512, 768, (g) => {
        g.fillStyle = '#EFE6CE'; g.fillRect(0, 0, 512, 768);
        g.lineWidth = 8; g.strokeStyle = INK; g.strokeRect(6, 6, 500, 756);
        g.fillStyle = INK; g.font = `700 44px ${SERIF}`; g.textAlign = 'center';
        g.fillText('ANATOMY', 256, 62);
        g.strokeStyle = '#4A3A2A'; g.lineWidth = 7; g.lineCap = 'round';
        g.beginPath(); g.arc(256, 150, 52, 0, 7); g.stroke();                            /* skull */
        g.beginPath(); g.moveTo(256, 202); g.lineTo(256, 470); g.stroke();               /* spine */
        for (let i = 0; i < 6; i++) { const y = 240 + i * 38, w = 96 - i * 9;
          g.beginPath(); g.moveTo(256 - w, y); g.quadraticCurveTo(256, y + 34, 256 + w, y); g.stroke(); }
        g.beginPath(); g.moveTo(256, 250); g.lineTo(140, 430); g.moveTo(256, 250); g.lineTo(372, 430);
        g.moveTo(256, 470); g.lineTo(176, 680); g.moveTo(256, 470); g.lineTo(336, 680); g.stroke();
        g.fillStyle = 'rgba(90,74,52,.65)';
        for (let i = 0; i < 4; i++) g.fillRect(90, 700 + i * 0, 332, 5);
      }, {ds: true})} p={[0, 0, 0]} s={[0.78, 1.17]} />
      <Pl m={cream()} p={[0.34, -0.52, 0.03]} s={[0.2, 0.26]} r={[0.5, 0.2, 0.3]} />      {/* curling corner */}
      <Sp m={col(PAL.oxblood)} p={[0, 0.56, 0.03]} s={[0.03, 0.03, 0.03]} sh={false} />  {/* pin */}
    </group>
    <group position={[2.96, 2.05, -9.9]} rotation={[0, -Math.PI / 2, 0]}>                 {/* notice board */}
      <Bx m={oak()} p={[0, 0, -0.03]} s={[1.25, 0.95, 0.05]} sh={false} />
      {[[-0.38, 0.2, 0.06], [0.02, 0.24, -0.05], [0.4, 0.16, 0.09], [-0.2, -0.24, -0.08], [0.28, -0.26, 0.04]]
        .map(([x, y, rz], i) => <Pl key={i} m={cream()} p={[x, y, 0.01]} s={[0.34, 0.44]} r={[0, 0, rz]} />)}
      <Disc m={col(PAL.oxblood)} p={[0.4, 0.02, 0.03]} s={[0.05, 0.05]} />
    </group>
    <group position={[2.94, 2.15, -13.1]}>                                               {/* coat-hook rail */}
      <Bx m={oak()} p={[0, 0, 0]} s={[0.06, 0.14, 2.0]} sh={false} />
      {[['#3A3A44', 'coat'], ['#EDE6D6', 'apron'], ['#5A4632', 'coat'], ['#8AA48E', 'apron']]
        .map(([c, kind], i) => { const z = -0.75 + i * 0.5;
          return <group key={i} position={[-0.06, -0.05, z]}>
            <Tb a={[0.04, 0.05, 0]} b={[-0.14, 0.12, 0]} r={0.014} m={brass()} />
            <Bx m={col(c)} p={[-0.16, -0.52, 0]} s={[0.1, 1.0, kind === 'coat' ? 0.42 : 0.36]}
              r={[0, 0, 0.04 * (i - 1.5)]} />
            {kind === 'coat' && <Bx m={col('#2A2A32')} p={[-0.16, -0.16, 0]} s={[0.11, 0.3, 0.44]} sh={false} />}
          </group>; })}
      <group position={[-0.2, 0.02, 0.98]}>                                               {/* top hat */}
        <Cy m={col('#241E26')} p={[0, 0.14, 0]} s={[0.13, 0.3, 0.13]} />
        <Cy m={col('#241E26')} p={[0, 0.0, 0]} s={[0.21, 0.03, 0.21]} sh={false} />
        <Cy m={col(PAL.oxblood)} p={[0, 0.05, 0]} s={[0.135, 0.07, 0.135]} sh={false} />
      </group>
      <Pl m={colDS('#7A3A4A')} p={[-0.18, -0.42, -1.02]} s={[0.2, 0.85]} r={[0, Math.PI / 2, 0.06]} />{/* scarf */}
    </group>
    <group position={[2.96, 1.95, -7.15]} rotation={[0, -Math.PI / 2, 0]}>                {/* keys board */}
      <Bx m={oak()} p={[0, 0, -0.025]} s={[0.72, 0.62, 0.045]} sh={false} />
      {[-0.26, -0.09, 0.09, 0.26].map((dx, i) => <group key={dx} position={[dx, 0.16, 0.03]}
        rotation={[0, 0, Math.sin(f * 0.06 + i * 1.4) * 0.05]}>
        <mesh geometry={TORUS} material={brass()} scale={0.045} />
        <Cy m={brass()} p={[0, -0.13 - i * 0.015, 0]} s={[0.011, 0.17 + i * 0.03, 0.011]} sh={false} />
        <Bx m={brass()} p={[0.028, -0.2 - i * 0.03, 0]} s={[0.055, 0.032, 0.014]} sh={false} />
      </group>)}
    </group>
    <group position={[2.78, 1.05, -9.15]}>                                               {/* low shelf: jugs + bottles */}
      <Bx m={oak()} p={[0, 0, 0]} s={[0.42, 0.05, 1.15]} sh={false} />
      {[-0.42, 0.42].map((dz) => <Tb key={dz} a={[0.16, -0.02, dz]} b={[-0.14, -0.34, dz]} r={0.016} m={iron()} />)}
      <Cy m={cream()} p={[0, 0.2, -0.36]} s={[0.13, 0.36, 0.13]} tap sh={false} />
      <Cy m={col('#D8CCAE')} p={[0.02, 0.13, 0.02]} s={[0.15, 0.22, 0.15]} sh={false} />  {/* chamber pot */}
      {[-0.02, 0.16, 0.34].map((dz, i) => <group key={dz} position={[0, 0.03, 0.22 + dz]}>
        <Cy m={col(['#2E5A44', '#5A3A2E', '#2E4A6E'][i], 1)} p={[0, 0.14, 0]} s={[0.05, 0.28, 0.05]} sh={false} />
        <Bx m={cream()} p={[-0.052, 0.13, 0]} s={[0.012, 0.11, 0.06]} sh={false} />       {/* tiny label */}
      </group>)}
    </group>
    <WallLantern p={[2.98, 2.95, -2.2]} ry={-Math.PI / 2} f={f} s={1.15} />
    <WallLantern p={[2.98, 2.95, -9.2]} ry={-Math.PI / 2} f={f} s={1.15} />
    <WallLantern p={[2.98, 2.95, -14.0]} ry={-Math.PI / 2} f={f} lit={false} s={1.15} />  {/* unlit + soot */}
    <group position={[2.6, 0, -2.9]}>                                                    {/* bench + blanket/book/gloves/cat */}
      <Bx m={oak()} p={[0, 0.46, 0]} s={[0.52, 0.08, 2.1]} />
      {[-0.9, 0.9].map((dz) => <Bx key={dz} m={oak()} p={[0, 0.22, dz]} s={[0.46, 0.44, 0.09]} />)}
      <Bx m={oak()} p={[0.2, 0.82, 0]} s={[0.07, 0.72, 2.1]} sh={false} />
      <Bx m={col('#7E8894')} p={[0, 0.56, -0.55]} s={[0.46, 0.13, 0.72]} sh={false} />    {/* folded grey blanket */}
      <Bx m={col('#9AA4AE')} p={[0, 0.64, -0.55]} s={[0.4, 0.04, 0.64]} sh={false} />
      <group position={[0, 0.52, 0.28]} rotation={[0, 0.4, 0]}>                           {/* open book */}
        <Pl m={cream()} p={[-0.11, 0.015, 0]} s={[0.22, 0.3]} r={[-Math.PI / 2 + 0.16, 0, 0]} />
        <Pl m={cream()} p={[0.11, 0.015, 0]} s={[0.22, 0.3]} r={[-Math.PI / 2 - 0.16, 0, 0]} />
        <Bx m={col(PAL.oxblood)} p={[0, -0.005, 0]} s={[0.46, 0.025, 0.32]} sh={false} />
      </group>
      <Bx m={col('#E8DCC4')} p={[0.05, 0.53, 0.72]} s={[0.12, 0.04, 0.26]} r={[0, -0.3, 0]} sh={false} />
      <Cat p={[-0.02, 0.5, -0.02]} ry={2.6} asleep />
    </group>
    <group position={[2.62, 0, -12.85]}>                                                 {/* fire bucket + hand pump */}
      <Cy m={col(PAL.oxblood)} p={[0, 0.24, 0]} s={[0.24, 0.48, 0.24]} tap />
      <Sg w={0.34} h={0.18} p={[-0.235, 0.26, 0]} ry={-Math.PI / 2}
        mat={signMat('sand', [['SAND', 1, '#F2EFE6']], PAL.oxblood, '#F2EFE6', {w: 512, h: 256})} />
      <Cy m={col('#8A9296')} p={[0.42, 0.4, 0.1]} s={[0.09, 0.8, 0.09]} />
      <Tb a={[0.42, 0.82, 0.1]} b={[0.85, 1.05, 0.1]} r={0.02} m={iron()} />
    </group>
    <Trolley p={[2.15, 0, -13.6]} ry={Math.PI / 2} />                                    {/* linen trolley */}
    <group position={[2.55, 0, -12.35]}>                                                 {/* wicker laundry basket */}
      <Cy m={col('#B8864E')} p={[0, 0.3, 0]} s={[0.34, 0.6, 0.34]} tap />
      {[0.12, 0.3, 0.48].map((y) => <Cy key={y} m={col('#9A6E3A')} p={[0, y, 0]} s={[0.325, 0.035, 0.325]} sh={false} />)}
      <Sp m={linenM()} p={[0, 0.62, 0]} s={[0.28, 0.14, 0.28]} sh={false} />
    </group>
    <Trolley p={[-2.05, 0, -12.4]} ry={Math.PI / 2 + 0.06} covered />                    {/* covered trolley, left */}
    <group position={[2.66, 0, -15.35]}>                                                 {/* mop + bucket + broom corner */}
      <Bucket p={[0, 0, 0]} s={1.05} />
      <Tb a={[0.05, 0.3, 0]} b={[0.34, 1.62, -0.12]} r={0.018} m={col('#9A6A3C')} />
      <mesh geometry={CONEO} material={col('#C9BCA0')} position={[0.02, 0.42, 0]} scale={[0.13, 0.34, 0.13]} />
      <Broom p={[-0.42, 0, -0.3]} ry={2.8} lean={0.34} />
      <Bx m={col('#6E767A')} p={[-0.62, 0.03, 0.18]} s={[0.34, 0.05, 0.3]} r={[0, 0.4, 0]} sh={false} />
    </group>
    <group position={[-2.55, 0, -4.6]}>                                                  {/* boot scraper by arcade */}
      {[-0.14, 0.14].map((dx) => <Tb key={dx} a={[dx, 0, 0]} b={[dx, 0.3, 0]} r={0.016} m={iron()} />)}
      <Tb a={[-0.16, 0.3, 0]} b={[0.16, 0.3, 0]} r={0.014} m={iron()} />
    </group>

    {/* ===== staircase: worn treads, balustrade, landing window, under-stair niche ===== */}
    {Array.from({length: 12}, (_, i) => <group key={i}>
      <Bx m={i % 2 ? stone() : stoneD()} p={[0, 0.1 + i * 0.2, -15.7 - i * 0.34]}
        s={[3.3, 0.2 + i * 0.2, 0.38]} />
      <Disc m={col('#D8CCAE')} p={[0, 0.205 + i * 0.2, -15.7 - i * 0.34]}
        s={[0.8, 0.15]} r={[-Math.PI / 2, 0, 0]} />                                       {/* hollowed tread centre */}
    </group>)}
    <Bx m={stone()} p={[0, 2.32, -20.15]} s={[4.6, 0.24, 1.9]} />                         {/* landing */}
    {[1.72, -1.72].map((x) => <group key={x}>
      <Tb a={[x, 1.02, -15.45]} b={[x, 3.32, -19.75]} r={0.038} m={oak()} />              {/* handrail, polished */}
      <Tb a={[x, 1.07, -15.45]} b={[x, 3.37, -19.75]} r={0.014} m={col('#C9A85A')} />
      {Array.from({length: 11}, (_, i) => { const t = i / 10;
        return <Cy key={i} m={iron()} p={[x, 0.55 + t * 2.3, -15.6 - t * 4.0]}
          s={[0.02, 0.95, 0.02]} sh={false} />; })}                                       {/* balusters */}
      <Bx m={oak()} p={[x, 0.55, -15.4]} s={[0.16, 1.1, 0.16]} />                         {/* newel */}
      <Sp m={oak()} p={[x, 1.2, -15.4]} s={[0.11, 0.11, 0.11]} />
    </group>)}
    <Tb a={[2.92, 1.15, -15.5]} b={[2.92, 3.45, -19.8]} r={0.03} m={oak()} />              {/* wall handrail */}
    {Array.from({length: 5}, (_, i) => { const t = i / 4;
      return <Tb key={i} a={[3.0, 1.15 + t * 2.3, -15.5 - t * 4.3]}
        b={[2.9, 1.15 + t * 2.3, -15.5 - t * 4.3]} r={0.014} m={iron()} />; })}
    <group position={[0, 0, -21.1]}>                                                     {/* landing wall + tall window */}
      <Bx m={plasterMat} p={[-2.55, 2.6, 0]} s={[2.1, 5.2, 0.5]} />
      <Bx m={plasterMat} p={[2.55, 2.6, 0]} s={[2.1, 5.2, 0.5]} />
      <Bx m={plasterMat} p={[0, 4.95, 0]} s={[3.0, 0.7, 0.5]} sh={false} />
      <Pl m={viewMat('landing', true)} p={[0, 3.35, -0.12]} s={[2.0, 2.7]} />
      <ArchPl m={viewMat('landing-arch', true)} p={[0, 4.7, -0.12]} s={[1.0, 1.0]} />
      <Bx m={col('#3F5A4C')} p={[0, 3.35, 0.28]} s={[0.06, 2.7, 0.06]} sh={false} />      {/* mullions */}
      {[2.55, 3.35, 4.15].map((y) => <Bx key={y} m={col('#3F5A4C')} p={[0, y, 0.28]}
        s={[2.0, 0.06, 0.06]} sh={false} />)}
      {[-1.03, 1.03].map((x) => <Bx key={x} m={stone()} p={[x, 3.35, 0.2]} s={[0.14, 2.85, 0.3]} sh={false} />)}
      <Bx m={stone()} p={[0, 1.94, 0.24]} s={[2.3, 0.14, 0.4]} sh={false} />
      <Sg w={1.9} h={0.46} p={[0, 1.55, 0.3]}
        mat={signMat('first-maternity-plaque', [['FIRST MATERNITY CLINIC', 1, PAL.enamel]],
          PAL.green, PAL.brass, {w: 1400, h: 320})} />
    </group>
    <group position={[2.45, 0, -17.6]}>                                                  {/* under-stair niche */}
      <ArchPl m={col('#4A4238')} p={[0, 0.95, 0]} s={[0.52, 0.52]} r={[0, -Math.PI / 2, 0]} />
      <Bx m={col('#4A4238')} p={[0.28, 0.48, 0]} s={[0.1, 0.96, 1.04]} sh={false} />
      {[[-0.28, 0.16], [0.05, 0.13], [0.34, 0.18]].map(([dz, r], i) =>
        <Cy key={i} m={i % 2 ? cream() : col('#B9C0C2')} p={[-0.18, r, dz]} s={[r, r * 2, r]} tap sh={false} />)}
      <Bucket p={[-0.2, 0, -0.62]} s={0.8} />
    </group>

    {/* ===== light: courtyard shafts + dust, landing shaft, column floor stripes ===== */}
    {[-1, -5, -9].map((z, i) => <Pl key={z} m={ghost('#FFE9B8', 0.13 - i * 0.02)}
      p={[-1.35, 2.15, z]} s={[4.6, 1.75]} r={[0, 0.24, -0.62]} />)}
    <Pl m={ghost('#FFF2CC', 0.12)} p={[0, 2.9, -18.2]} s={[2.1, 5.2]} r={[0.72, 0, 0]} />
    {bays.slice(0, 4).map((z) => <Pl key={z} m={ghost('#4A4238', 0.2)}
      p={[-1.55, 0.014, z - 0.4]} s={[3.1, 0.62]} r={[-Math.PI / 2, 0, 0.5]} />)}         {/* column shadows */}
    {full && Array.from({length: 34}, (_, i) => {                                        /* dust motes in shafts */
      const bx = -2.4 + rnd() * 3.4, by = 0.7 + rnd() * 3.0, bz = 0.5 - rnd() * 13;
      return <Sp key={i} m={basic('#FFF2CC')}
        p={[bx + Math.sin(f * 0.03 + i * 1.9) * 0.09, by + Math.sin(f * 0.021 + i) * 0.07, bz]}
        s={[0.016, 0.016, 0.016]} sh={false} />;
    })}
    {full && [[-4.6, 3.4, -5], [-4.9, 2.9, -8.2]].map(([x, y, z], i) =>
      <Pigeon key={i} flying f={f} phase={i * 2.3} ry={Math.PI / 2 + Math.sin(f * 0.02 + i) * 0.4}
        p={[x + Math.sin(f * 0.018 + i * 3) * 0.8, y + Math.sin(f * 0.05 + i) * 0.12, z]} />)}
  </group>);
};

// ---------- combined entry + solids (piggly format; local coords, transform with the set) ----------
export const SetA: React.FC<SetACombinedProps> = ({variant, ...props}) =>
  variant === 'exterior' ? <SetAExterior {...props} /> : <SetACorridor {...props} />;

export const SET_A_SIGNS = {
  exterior: ['ALLGEMEINES KRANKENHAUS', 'VIENNA · 1847', 'ALSER STRASSE',
    'MATERNITY CLINIC — FIRST DIVISION', 'MATERNITY CLINIC', 'CHILD-BED FEVER',
    'Notice to Midwives — 1847', '1847', 'WASH HANDS', 'LIME', '1784'],
  corridor: ['← MATERNITY · AUTOPSY →', 'AUTOPSY ROOM', 'Pathological Anatomy', 'MATERNITY',
    'First Clinic', 'WASH HANDS HERE', 'Chlorinated Lime', 'CHLORINATED LIME', 'LIME',
    '9 AM — Dissection', 'Dr. Kolletschka', 'ANATOMY', 'SAND', 'WARD 2',
    'FIRST MATERNITY CLINIC', 'CHILD-BED FEVER 1847'],
} as const;
export const SET_A_CAMERA = {
  exterior: {pos: [0, 2.4, 17.5] as V3, target: [0, 4.8, 0] as V3,
    note: 'low street shot; FG lamp x=-6.1 z=8.1 and open gate give parallax; hero sign y=8.72'},
  corridor: {pos: [0.4, 2.0, 6.5] as V3, target: [0.6, 1.9, -8] as V3,
    note: 'one-point dolly; FG column/lantern frame shot; basin [2.12,1.0,-5.5] is hero, sign y=3.6'},
} as const;

export const SET_A_SOLIDS_EXTERIOR: SetASolid[] = [
  [-8, 8, 0, 9.6, -1.3, 0.1, 'hospital facade'],
  [-1.9, 1.9, 0, 3.8, 0.7, 1.2, 'portico columns+entablature'],
  [-1.7, 1.7, 0, 0.5, 1.1, 2.2, 'entrance steps'],
  [-8.6, -1.35, 0, 1.45, 2.95, 3.15, 'fence W'],          // gate gap x -1.1..1.1 stays open
  [1.35, 8.6, 0, 1.45, 2.95, 3.15, 'fence E'],
  [-1.55, -1.0, 0, 1.9, 2.8, 3.3, 'gate pier W'],
  [1.0, 1.55, 0, 1.9, 2.8, 3.3, 'gate pier E'],
  [-7.95, -6.65, 0, 3.4, 4.25, 5.55, 'poster pillar'],
  [-6.35, -5.85, 0, 5.1, 7.85, 8.35, 'foreground gas lamp'],
  [6.85, 7.35, 0, 4.0, 3.9, 4.4, 'gas lamp E'],
  [2.9, 6.3, 0, 2.6, 5.2, 6.6, 'carriage'],               // horse body approx below
  [6.2, 8.6, 0, 2.3, 5.35, 6.45, 'carriage horse'],
  [-5.5, -3.7, 0, 1.3, 3.8, 4.9, 'handcart'],
  [-3.9, -2.8, 0, 0.85, 2.25, 3.05, 'milk cans'],
  [6.55, 7.25, 0, 1.35, 1.8, 2.5, 'water pump'],
  [-7.7, -5.9, 0, 1.45, 1.25, 2.15, 'firewood stack'],
  [5.55, 6.75, 0, 0.85, 2.0, 3.0, 'coal sacks'],
  [-6.2, -5.0, 0, 0.8, 2.1, 3.0, 'barrels'],
  [4.75, 5.55, 0, 0.75, 2.2, 2.8, 'bottle crate'],
  [-3.35, -2.05, 0, 1.95, 3.1, 3.65, 'notice board'],
  [2.1, 2.6, 0, 0.55, 2.45, 2.95, 'lime bucket'],
  [-11.6, -9.6, 0, 11.9, -5.5, -3.5, 'church tower (background)'],
];
export const SET_A_SOLIDS_CORRIDOR: SetASolid[] = [
  [3.0, 3.6, 0, 5.2, -21.5, 3.5, 'corridor wall R (doors)'],
  [-3.6, -3.0, 0, 5.2, -21.4, -15.9, 'corridor wall L past arcade'],
  ...([1, -3, -7, -11, -15].map((z): SetASolid =>
    [-3.32, -2.68, 0, 3.5, z - 0.32, z + 0.32, `arcade column z=${z}`])),  // arch openings stay open
  [-3.75, -2.75, 0, 4.15, 1.85, 2.85, 'foreground column'],
  [1.55, 2.75, 0, 1.15, -6.15, -4.85, 'basin station'],   // centre lane x<1.5 stays passable
  [2.2, 2.95, 0, 0.85, -7.0, -6.1, 'lime sack'],
  [2.3, 2.9, 0, 1.0, -4.0, -0.85, 'bench'],
  [1.65, 2.7, 0, 1.15, -14.45, -12.75, 'linen trolley'],
  [-2.5, -1.6, 0, 1.1, -13.25, -11.55, 'covered trolley'],
  [2.2, 2.95, 0, 0.85, -12.75, -11.95, 'laundry basket'],
  [2.35, 2.95, 0, 0.7, -13.2, -12.55, 'fire bucket'],
  [2.3, 3.0, 0, 1.7, -15.75, -15.0, 'mop corner'],
  [-1.65, 1.65, 0, 0.45, -16.1, -15.45, 'stair step 1'],
  [-1.65, 1.65, 0, 1.25, -17.8, -16.1, 'staircase lower'],
  [-1.65, 1.65, 0, 2.45, -19.9, -17.8, 'staircase upper'],
  [-2.3, 2.3, 0, 2.45, -21.1, -19.2, 'landing'],
  [-3.6, 3.6, 0, 5.2, -21.4, -20.85, 'landing window wall'],
  [2.0, 2.95, 0, 1.0, -18.3, -16.9, 'under-stair niche'],
];
/** logic solids (piggly rule): body-height blockers only, high signs/headers excluded by the y0 test */
export const SET_A_LOGIC_SOLIDS = {
  exterior: SET_A_SOLIDS_EXTERIOR.filter((b) => b[2] < 1.0),
  corridor: SET_A_SOLIDS_CORRIDOR.filter((b) => b[2] < 1.0),
};
export const SET_A_ANCHORS = {
  exterior: {door: [0, 0, 0.4] as V3, gate: [0, 0, 3.05] as V3, heroSign: [0, 8.72, 0.14] as V3,
    posterPillar: [-7.3, 0, 4.9] as V3, carriage: [4.1, 0, 5.9] as V3, fgLamp: [-6.1, 0, 8.1] as V3},
  corridor: {basin: [2.12, 1.0, -5.5] as V3, autopsyDoor: [3.0, 0, -5.5] as V3,
    maternityDoor: [3.0, 0, -11.5] as V3, directionSign: [0.35, 3.6, -3.6] as V3,
    washSign: [2.94, 2.42, -5.5] as V3, staircase: [0, 0, -15.5] as V3, landingWindow: [0, 3.35, -21.1] as V3},
} as const;
export default SetA;
