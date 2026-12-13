// Props (Semmelweis agent 19/24): hero basin station (+modern sink echo), lime sack/jug/bottles,
// ledgers, mortality charts (100-dot 18/100 -> ~2/100 + blackboard bars), scalpel tray, letters
// (dismissal + open letters), 1861 book, flipping wall calendar, brass microscope (+germ inset),
// and every readable sign (wash-hands board, autopsy, directions, clinics, Vienna 1847, Budapest
// signpost, modern wash sign, memorial plaque, gravestone, Kolletschka nameplate, chalkboard).
// Format follows piggly props_b.tsx: self-contained, shared geometry built once, materials/textures
// cached by full state key, no per-frame texture allocation, NO solids (visual only).
// ASSEMBLY: drop into src/videos/<semmelweis>/props.tsx — imports assume that depth (same as props_b).
// CONVENTIONS: every export takes {f?, p?, r?, s?} (local shot frame, position, rotation, uniform
// scale) plus its own options. Floor props (BasinStation, LimeSack, BudapestSignpost, Gravestone)
// have origin at floor centre; desk props (Ledger, ScalpelTray, Letters, Book1861, Microscope)
// origin at the surface they rest on; wall props (charts, signs, calendar) origin at board centre,
// facing +z. Animation is driven by f (30fps local frames) or an explicit 0..1 progress prop where
// the beat timing belongs to staging — progress always wins over f. No gore anywhere.
import React from 'react';
import * as THREE from 'three';
import {lookToon} from '../../engine/look/look';
import {ease, pop, cl, type V3} from '../../engine/core/clock';

const INK = '#241726', SERIF = 'Georgia, "Times New Roman", serif', SANS = '"Archivo Black", Impact, sans-serif';
const PAPER = '#f4e8c8', CREAM = '#fbf3e0', RED = '#b2391f', GREEN = '#2e5a4a', GOLD = '#d9a83a', BRASS = '#b08d3e';
type Place = {f?: number; p?: V3; r?: V3; s?: number};

// ---------- shared geometry (built once) ----------
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 16),
  CYLT = new THREE.CylinderGeometry(0.72, 1, 1, 16), SPH = new THREE.SphereGeometry(1, 14, 10),
  PLANE = new THREE.PlaneGeometry(1, 1), CIRC = new THREE.CircleGeometry(1, 28),
  RING = new THREE.RingGeometry(0.9, 1, 36), CONE = new THREE.CylinderGeometry(0.25, 1, 1, 18, 1, true),
  TORUS = new THREE.TorusGeometry(1, 0.06, 10, 36);
const BOWL = new THREE.LatheGeometry(
  [[0.03, 0], [0.2, 0.01], [0.3, 0.05], [0.345, 0.13], [0.355, 0.2], [0.345, 0.21], [0.325, 0.14], [0.27, 0.07], [0.03, 0.045]]
    .map(([x, y]) => new THREE.Vector2(x, y)), 30);
const BLADE = (() => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.11, 0.012);
  sh.quadraticCurveTo(0.16, 0.02, 0.175, 0); sh.quadraticCurveTo(0.1, -0.016, 0, -0.014); sh.closePath();
  return new THREE.ShapeGeometry(sh); })();
const rnd = (i: number, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

// ---------- materials / textures, cached by full state key ----------
const MC = new Map<string, THREE.Material>();
const M = (c: string, gloss = 0) => { const k = `toon:${c}:${gloss}`;
  if (!MC.has(k)) MC.set(k, lookToon({color: c}, gloss)); return MC.get(k)!; };
const basic = (c: string, o: THREE.MeshBasicMaterialParameters = {}) => { const k = `basic:${c}:${JSON.stringify(o)}`;
  if (!MC.has(k)) MC.set(k, new THREE.MeshBasicMaterial({color: c, ...o})); return MC.get(k)!; };
const fade = (c: string, o: number) => basic(c, {transparent: true, opacity: Math.round(cl(o) * 20) / 20, depthWrite: false, side: THREE.DoubleSide});

function canvasTex(key: string, w: number, h: number, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  if (!MC.has(key)) {
    if (typeof document === 'undefined') { MC.set(key, M(PAPER)); }
    else { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!, w, h);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      MC.set(key, lookToon({map: t})); }
  }
  return MC.get(key)!;
}
const fit = (g: CanvasRenderingContext2D, text: string, maxW: number, weight: string, family: string, start: number) => {
  let fs = start; g.font = `${weight} ${fs}px ${family}`;
  while (g.measureText(text).width > maxW && fs > 10) { fs -= 2; g.font = `${weight} ${fs}px ${family}`; }
  return fs;
};
export type SignLine = {t: string; size?: number; color?: string; font?: 'serif' | 'sans'; weight?: string; gap?: number};
/** painted board texture; key includes every line + colours so states never share a texture */
const boardMat = (lines: SignLine[], bg: string, fg: string, border: string, aspect: number) =>
  canvasTex(`board:${JSON.stringify(lines)}|${bg}|${fg}|${border}|${aspect.toFixed(2)}`, 640, Math.max(96, Math.round(640 / aspect)), (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(36,23,38,${0.03 + rnd(i) * 0.05})`;
      g.fillRect(rnd(i, 1) * w, rnd(i, 2) * h, 2 + rnd(i, 3) * 5, 2); }
    g.lineWidth = 7; g.strokeStyle = border; g.strokeRect(9, 9, w - 18, h - 18);
    g.lineWidth = 2.5; g.strokeStyle = INK; g.strokeRect(2, 2, w - 4, h - 4);
    const total = lines.reduce((a, l) => a + (l.size ?? 1) * (l.gap ?? 1.28), 0);
    let y = h / 2 - (total * h * 0.34) / 2;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const l of lines) { const lh = (l.size ?? 1) * h * 0.34; y += lh / 2;
      g.fillStyle = l.color ?? fg;
      fit(g, l.t, w - 56, l.weight ?? '900', l.font === 'sans' ? SANS : SERIF, Math.round(lh * 0.92));
      g.fillText(l.t, w / 2, y + lh * 0.04); y += lh / 2 + lh * ((l.gap ?? 1.28) - 1); }
  });
const labelMat = (text: string, bg: string, fg: string) => boardMat([{t: text, font: 'sans'}], bg, fg, fg, 2.4);
const ruledMat = (title: string, red: boolean) => canvasTex(`ruled:${title}|${red}`, 384, 512, (g, w, h) => {
  g.fillStyle = CREAM; g.fillRect(0, 0, w, h); g.fillStyle = INK; g.textAlign = 'center';
  fit(g, title, w - 40, '900', SERIF, 44); g.fillText(title, w / 2, 52);
  g.fillStyle = RED; g.fillRect(36, 78, w - 72, 4);
  for (let i = 0; i < 13; i++) { const y = 118 + i * 29;
    g.fillStyle = 'rgba(36,23,38,.35)'; g.fillRect(34, y, w - 68 - (i % 4) * 26, 3);
    if (red) { g.strokeStyle = RED; g.lineWidth = 4; const n = 2 + (i * 7) % 9;
      for (let j = 0; j < n; j++) { const x = w - 52 - j * 13; g.beginPath(); g.moveTo(x, y - 13); g.lineTo(x - 4, y + 3); g.stroke(); } } }
});
const towelMat = () => canvasTex('towel:stripe', 256, 128, (g, w, h) => {
  g.fillStyle = '#f7f1de'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#3a6a9a'; g.fillRect(0, 14, w, 9); g.fillRect(0, h - 23, w, 9);
  g.fillStyle = 'rgba(36,23,38,.14)'; for (let i = 0; i < 8; i++) g.fillRect(i * 34, 0, 3, h);
});

// ---------- tiny mesh helpers (flat toon + ink pass, offsets instead of coplanar faces) ----------
const Bx: React.FC<{m: THREE.Material; p: V3; s: V3; r?: V3; g?: THREE.BufferGeometry; sh?: boolean}> =
  ({m, p, s, r, g = BOX, sh = true}) =>
    <mesh geometry={g} material={m} position={p} scale={s} rotation={r} castShadow={sh} receiveShadow />;
const Tb: React.FC<{a: V3; b: V3; r?: number; m: THREE.Material}> = ({a, b, r = 0.014, m}) => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(),
    q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return <mesh geometry={CYL} material={m} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]}
    quaternion={q} scale={[r, len, r]} castShadow />;
};
const blob = (p: V3, s: number) => <mesh geometry={CIRC} material={fade('#000000', 0.26)}
  position={[p[0], p[1] + 0.012, p[2]]} rotation={[-Math.PI / 2, 0, 0]} scale={[s, s * 0.8, 1]} />;
const Wrap: React.FC<Place & {children: React.ReactNode}> = ({p = [0, 0, 0], r, s = 1, children}) =>
  <group position={p} rotation={r} scale={s}>{children}</group>;

// =====================================================================
// 1. HERO BASIN STATION (Set C/D) — white enamel, green band, milky lime water, iron tripod,
//    towel shelf, nail brush. scrub 0..1 drives brush + ripples (hands belong to staging).
//    Origin floor centre, rim y~0.95, radius 0.36. ModernSink = same geography, steel + sensor tap.
// =====================================================================
export const BasinStation: React.FC<Place & {scrub?: number}> = ({f = 0, scrub = 0, ...pl}) => {
  const iron = M('#2e2a33'), enamel = M('#f7f3e8', 0.7);
  const brushX = Math.sin(f * 0.9) * 0.09 * scrub, brushZ = 0.16 + Math.cos(f * 0.9) * 0.05 * scrub;
  return <Wrap {...pl}>
    {blob([0, 0, 0], 0.52)}
    <Bx m={fade('#24382e', 0.4)} g={CIRC} p={[0, 0.014, 0]} s={[0.5, 0.42, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
    {Array.from({length: 16}, (_, i) => { const a = rnd(i, 5) * 6.28, d = 0.4 + rnd(i, 6) * 0.22;
      return <mesh key={i} geometry={SPH} material={M('#cfe4da', 0.8)}
        position={[Math.cos(a) * d, 0.016, Math.sin(a) * d]} scale={[0.016, 0.007, 0.016]} />; })}
    {[0.5, 2.6, 4.7].map((a) => <group key={a}>
      <Tb a={[Math.cos(a) * 0.3, 0.78, Math.sin(a) * 0.3]} b={[Math.cos(a) * 0.4, 0.03, Math.sin(a) * 0.4]} r={0.021} m={iron} />
      <Bx m={iron} g={CYL} p={[Math.cos(a) * 0.41, 0.018, Math.sin(a) * 0.41]} s={[0.055, 0.036, 0.055]} /></group>)}
    <Bx m={iron} g={TORUS} p={[0, 0.74, 0]} s={[0.315, 0.315, 0.5]} r={[Math.PI / 2, 0, 0]} />
    <Bx m={iron} g={TORUS} p={[0, 0.3, 0]} s={[0.36, 0.36, 0.35]} r={[Math.PI / 2, 0, 0]} />
    <Bx m={M('#7a5a3a')} g={CYL} p={[0, 0.32, 0]} s={[0.34, 0.03, 0.34]} />
    {[0, 1, 2].map((i) => <Bx key={i} m={towelMat()} p={[-0.1 + i * 0.012, 0.375 + i * 0.052, 0.04]}
      s={[0.34, 0.05, 0.24]} r={[0, (i - 1) * 0.07, 0]} />)}
    <group position={[0.2, 0.36, -0.12]} rotation={[0, 0.5, 0]}>
      <Bx m={M('#a8743a')} p={[0, 0, 0]} s={[0.17, 0.03, 0.055]} />
      {Array.from({length: 6}, (_, i) => <Bx key={i} m={M('#e8d8ae')} p={[-0.07 + i * 0.028, -0.028, 0]} s={[0.016, 0.03, 0.045]} sh={false} />)}
    </group>
    <mesh geometry={BOWL} material={enamel} position={[0, 0.74, 0]} castShadow receiveShadow />
    <Bx m={M(GREEN, 0.5)} g={TORUS} p={[0, 0.885, 0]} s={[0.352, 0.352, 0.55]} r={[Math.PI / 2, 0, 0]} sh={false} />
    <Bx m={M(INK)} g={TORUS} p={[0, 0.952, 0]} s={[0.35, 0.35, 0.32]} r={[Math.PI / 2, 0, 0]} sh={false} />
    <Bx m={M('#dcead2', 1.1)} g={CIRC} p={[0, 0.918, 0]} s={[0.315, 0.315, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
    <Bx m={M('#ffffff', 0.6)} g={TORUS} p={[0, 0.92, 0]} s={[0.3, 0.3, 0.3]} r={[Math.PI / 2, 0, 0]} sh={false} />
    {Array.from({length: 4}, (_, i) => { const u = ((f * 0.011 + i / 4) % 1), rr = 0.05 + u * (0.2 + scrub * 0.05);
      return <mesh key={i} geometry={RING} material={fade('#ffffff', (1 - u) * (0.35 + scrub * 0.5))}
        position={[brushX * 0.6, 0.924, brushZ * 0.5]} rotation={[-Math.PI / 2, 0, 0]} scale={[rr, rr, 1]} />; })}
    {Array.from({length: 34}, (_, i) => { const a = rnd(i, 7) * 6.28, d = Math.sqrt(rnd(i, 8)) * 0.27;
      return <mesh key={i} geometry={SPH} material={M('#f2f7e8', 0.9)}
        position={[Math.cos(a) * d, 0.922 + Math.sin(f * 0.24 + i * 2.2) * 0.004, Math.sin(a) * d]}
        scale={0.008 + rnd(i, 9) * 0.014} />; })}
    <group position={[brushX, 0.945 + Math.abs(Math.sin(f * 0.9)) * 0.02 * scrub, brushZ]} rotation={[0.15, 0.4 + Math.sin(f * 0.9) * 0.3 * scrub, 0]}>
      <Bx m={M('#a8743a')} p={[0, 0, 0]} s={[0.19, 0.032, 0.06]} />
      <Bx m={labelMat('brush', '#a8743a', CREAM)} g={PLANE} p={[0, 0.018, 0]} s={[0.1, 0.04, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
      {Array.from({length: 7}, (_, i) => <Bx key={i} m={M('#e8d8ae')} p={[-0.08 + i * 0.027, -0.03, 0]} s={[0.015, 0.032, 0.05]} sh={false} />)}
    </group>
  </Wrap>;
};
export const ModernSink: React.FC<Place & {flow?: number}> = ({f = 0, flow = 1, ...pl}) => {
  const steel = M('#c9d1da', 1.4), chrome = M('#e4eaf0', 1.6);
  return <Wrap {...pl}>{blob([0, 0, 0], 0.62)}
    <Bx m={M('#f7fafa')} p={[0, 0.42, 0]} s={[1.15, 0.84, 0.62]} />
    <Bx m={M('#0e7c86')} p={[0, 0.8, 0.315]} s={[1.15, 0.07, 0.012]} sh={false} />
    {[-0.29, 0.29].map((x) => <group key={x}>
      <Bx m={M('#e8f0f0')} p={[x, 0.4, 0.312]} s={[0.5, 0.66, 0.012]} sh={false} />
      <Bx m={chrome} g={CYL} p={[x + (x < 0 ? 0.18 : -0.18), 0.62, 0.33]} s={[0.016, 0.16, 0.016]} /></group>)}
    <Bx m={M('#ffffff', 0.8)} p={[0, 0.87, 0]} s={[1.24, 0.06, 0.7]} />
    <Bx m={steel} g={CYL} p={[0, 0.885, 0.02]} s={[0.42, 0.035, 0.3]} />
    <Bx m={M('#9fb4c0', 1.2)} g={CIRC} p={[0, 0.905, 0.02]} s={[0.37, 0.25, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
    <Bx m={M('#5a6a72')} g={CYL} p={[0, 0.908, 0.02]} s={[0.045, 0.008, 0.045]} sh={false} />
    <Tb a={[0, 0.9, -0.26]} b={[0, 1.34, -0.26]} r={0.032} m={chrome} />
    <Tb a={[0, 1.34, -0.26]} b={[0, 1.4, -0.1]} r={0.03} m={chrome} />
    <Tb a={[0, 1.4, -0.1]} b={[0, 1.3, 0.0]} r={0.028} m={chrome} />
    <Bx m={chrome} g={CYL} p={[0, 1.27, 0.01]} s={[0.045, 0.07, 0.045]} />
    <mesh geometry={SPH} material={basic('#37d67a')} position={[0, 1.31, 0.055]} scale={0.014} />
    <Bx m={labelMat('SENSOR TAP', '#0e7c86', '#ffffff')} g={PLANE} p={[0, 1.08, -0.225]} s={[0.24, 0.1, 1]} sh={false} />
    {flow > 0.02 && <group>
      <Bx m={fade('#bfe6f2', 0.55 * flow)} g={CYL} p={[0, 1.06, 0.01]} s={[0.026, 0.36, 0.026]} sh={false} />
      {Array.from({length: 3}, (_, i) => { const u = ((f * 0.02 + i / 3) % 1), rr = 0.05 + u * 0.2;
        return <mesh key={i} geometry={RING} material={fade('#ffffff', (1 - u) * 0.7 * flow)}
          position={[0, 0.912, 0.01]} rotation={[-Math.PI / 2, 0, 0]} scale={[rr, rr * 0.7, 1]} />; })}
      {Array.from({length: 18}, (_, i) => { const a = rnd(i, 11) * 6.28, d = rnd(i, 12) * 0.16;
        return <mesh key={i} geometry={SPH} material={M('#ffffff', 0.8)}
          position={[Math.cos(a) * d, 0.925 + Math.sin(f * 0.5 + i * 3) * 0.012, 0.01 + Math.sin(a) * d * 0.7]}
          scale={0.012 + rnd(i, 13) * 0.02} />; })}
    </group>}
    <group position={[0.48, 0.9, -0.18]}>
      <Bx m={M('#0e7c86', 0.6)} g={CYLT} p={[0, 0.09, 0]} s={[0.055, 0.18, 0.055]} />
      <Bx m={labelMat('SOAP', '#ffffff', '#0e7c86')} g={PLANE} p={[0, 0.09, 0.052]} s={[0.08, 0.035, 1]} sh={false} />
      <Tb a={[0, 0.2, 0]} b={[-0.07, 0.22, 0]} r={0.013} m={chrome} />
    </group>
    <Bx m={boardMat([{t: 'CLEAN HANDS · SAFE MOTHERS', font: 'sans', size: 0.8}], '#0e7c86', '#ffffff', '#ffffff', 6)}
      g={PLANE} p={[0, 0.14, 0.318]} s={[0.95, 0.16, 1]} sh={false} />
  </Wrap>;
};
export const LimeSack: React.FC<Place> = ({...pl}) => <Wrap {...pl}>{blob([0, 0, 0], 0.34)}
  <Bx m={M('#c9b48a')} g={CYLT} p={[0, 0.27, 0]} s={[0.27, 0.54, 0.24]} r={[0, 0.4, 0.03]} />
  <Bx m={M('#f2f0e2')} g={CIRC} p={[0, 0.545, 0]} s={[0.19, 0.17, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
  <Bx m={boardMat([{t: 'CHLORINATED', font: 'sans', size: 0.9}, {t: 'LIME · Chlorkalk', size: 0.75}], '#c9b48a', '#4a3a22', '#4a3a22', 1.7)}
    g={PLANE} p={[0, 0.28, 0.235]} s={[0.4, 0.24, 1]} sh={false} />
  <group position={[0.1, 0.56, 0.05]} rotation={[0.2, 0.6, -0.4]}>
    <Tb a={[0, 0, 0]} b={[0.22, 0.1, 0]} r={0.015} m={M('#8a6a3a')} />
    <mesh geometry={SPH} material={M('#c9d1da', 1.2)} position={[-0.04, 0, 0]} scale={[0.075, 0.035, 0.075]} castShadow />
    <Bx m={M('#f2f0e2')} g={CIRC} p={[-0.04, 0.03, 0]} s={[0.06, 0.06, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
  </group>
</Wrap>;
export const LimeJug: React.FC<Place> = ({...pl}) => <Wrap {...pl}>{blob([0, 0, 0], 0.2)}
  <Bx m={M('#f7f3e8', 0.7)} g={CYLT} p={[0, 0.17, 0]} s={[0.14, 0.34, 0.14]} />
  <Bx m={M(GREEN, 0.5)} g={TORUS} p={[0, 0.3, 0]} s={[0.115, 0.115, 0.4]} r={[Math.PI / 2, 0, 0]} sh={false} />
  <Bx m={M('#dcead2', 1)} g={CIRC} p={[0, 0.335, 0]} s={[0.1, 0.1, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
  <Tb a={[0.13, 0.28, 0]} b={[0.22, 0.18, 0]} r={0.018} m={M('#f7f3e8', 0.7)} />
  <Tb a={[0.22, 0.18, 0]} b={[0.13, 0.08, 0]} r={0.018} m={M('#f7f3e8', 0.7)} />
  <Bx m={labelMat('LIME WATER', CREAM, GREEN)} g={PLANE} p={[0, 0.17, 0.132]} s={[0.19, 0.08, 1]} sh={false} />
</Wrap>;
export const BottleSet: React.FC<Place> = ({...pl}) => {
  const bottles: [string, string][] = [['CHLOR.', '#3f7a4a'], ['CAMPH.', '#b07a2a'], ['SPIRIT', '#3a6a9a'], ['LAUDAN.', '#9a4a5a']];
  return <Wrap {...pl}>{bottles.map(([label, col], i) => { const x = (i - 1.5) * 0.17, h = 0.3 + (i % 2) * 0.05;
    return <group key={label} position={[x, 0, (i % 2) * 0.03]}>
      <Bx m={M(col, 1.1)} g={CYL} p={[0, h / 2, 0]} s={[0.062, h, 0.062]} />
      <Bx m={M(col, 1.1)} g={CYLT} p={[0, h + 0.035, 0]} s={[0.045, 0.07, 0.045]} />
      <Bx m={M('#c9a86a')} g={CYL} p={[0, h + 0.085, 0]} s={[0.026, 0.045, 0.026]} />
      <Bx m={labelMat(label, CREAM, INK)} g={PLANE} p={[0, h * 0.52, 0.064]} s={[0.105, 0.045, 1]} sh={false} />
      <Bx m={fade('#ffffff', 0.5)} p={[-0.035, h * 0.55, 0.055]} s={[0.014, h * 0.6, 0.006]} sh={false} />
    </group>; })}
  </Wrap>;
};
export const TowelRail: React.FC<Place & {f?: number}> = ({f = 0, ...pl}) => <Wrap {...pl}>
  <Tb a={[-0.45, 0, 0]} b={[0.45, 0, 0]} r={0.016} m={M('#2e2a33')} />
  {[-0.45, 0.45].map((x) => <mesh key={x} geometry={SPH} material={M(BRASS, 1.2)} position={[x, 0, 0]} scale={0.032} />)}
  {[-0.28, 0, 0.28].map((x, i) => <group key={x} position={[x, 0, 0.01]} rotation={[Math.sin(f * 0.1 + i * 2) * 0.03, 0, 0]}>
    <Bx m={towelMat()} p={[0, -0.24, 0.025]} s={[0.24, 0.48, 0.018]} />
    <Bx m={towelMat()} p={[0, -0.17, -0.025]} s={[0.24, 0.34, 0.018]} />
    <Bx m={M('#e8e0c8')} g={CYL} p={[0, 0, 0]} s={[0.035, 0.24, 0.035]} r={[0, 0, Math.PI / 2]} />
  </group>)}
  <Bx m={labelMat('clean towels', PAPER, GREEN)} g={PLANE} p={[0, -0.58, 0.02]} s={[0.34, 0.14, 1]} sh={false} />
</Wrap>;

// =====================================================================
// 2. LEDGERS — closed (spine label CLINIC I / 1847 / 1848) or open with ruled pages + red
//    tally marks; flip 0..1 turns one page. Origin at resting surface, front facing +z.
// =====================================================================
export const Ledger: React.FC<Place & {label?: string; color?: string; open?: boolean; flip?: number}> =
  ({label = '1847', color = '#5c3e28', open = false, flip = 0, ...pl}) => {
    if (!open) return <Wrap {...pl}>{blob([0, 0, 0], 0.3)}
      <Bx m={M('#e8dcc0')} p={[0.012, 0.045, 0]} s={[0.4, 0.07, 0.3]} />
      <Bx m={M(color)} p={[0, 0.088, 0]} s={[0.43, 0.018, 0.33]} />
      <Bx m={M(color)} p={[0, 0.004, 0]} s={[0.43, 0.014, 0.33]} />
      <Bx m={M(color)} p={[-0.21, 0.046, 0]} s={[0.03, 0.09, 0.33]} />
      {[-0.11, 0, 0.11].map((z) => <Bx key={z} m={M(GOLD, 1)} p={[-0.228, 0.046, z]} s={[0.008, 0.092, 0.02]} sh={false} />)}
      <Bx m={boardMat([{t: label, size: 0.9}], '#e8dcc0', INK, GOLD, 1.5)} g={PLANE}
        p={[0.02, 0.1, 0]} s={[0.3, 0.2, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
      <Bx m={M(RED)} p={[0.16, 0.02, 0.19]} s={[0.035, 0.006, 0.14]} r={[0, 0.15, 0]} sh={false} />
    </Wrap>;
    const page = (side: number, title: string) => <group position={[side * 0.21, 0.035, 0]} rotation={[0, 0, side * -0.07]}>
      <Bx m={M('#e8dcc0')} p={[0, -0.008, 0]} s={[0.42, 0.016, 0.32]} />
      <Bx m={ruledMat(title, true)} g={PLANE} p={[0, 0.002, 0]} s={[0.4, 0.3, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
    </group>;
    return <Wrap {...pl}>{blob([0, 0, 0], 0.5)}
      <Bx m={M(color)} p={[0, 0.008, 0]} s={[0.9, 0.016, 0.36]} />
      {page(-1, 'APR 1847 — 18')}{page(1, 'JUN 1847 — 2')}
      <Bx m={M('#c9b48a')} g={CYL} p={[0, 0.03, 0]} s={[0.016, 0.32, 0.016]} r={[Math.PI / 2, 0, 0]} sh={false} />
      {flip > 0.01 && flip < 0.99 && <group position={[0, 0.045, 0]} rotation={[0, 0, -Math.PI * ease(flip)]}>
        <Bx m={ruledMat('MAY 1847', true)} g={PLANE} p={[0.2, 0, 0]} s={[0.4, 0.3, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
        <Bx m={M(CREAM)} g={PLANE} p={[0.2, -0.002, 0]} s={[0.4, 0.3, 1]} r={[Math.PI / 2, 0, 0]} sh={false} />
      </group>}
    </Wrap>;
  };
export const LedgerStack: React.FC<Place> = ({...pl}) => <Wrap {...pl}>
  <Ledger label="1847" color="#3a4a5a" p={[0, 0, 0]} r={[0, 0.06, 0]} />
  <Ledger label="1848" color="#5c3e28" p={[0.02, 0.1, -0.01]} r={[0, -0.09, 0]} />
  <Ledger label="CLINIC I" color="#6a2a2a" p={[-0.01, 0.2, 0.01]} r={[0, 0.14, 0]} />
</Wrap>;

// =====================================================================
// 3. MORTALITY CHARTS — the proof beat. MortalityDots: 100-dot board, 18 red (APR 1847 — 18/100)
//    extinguishing one by one to ~2 (JUN 1847 — ~2/100). progress 0..1 (or f over `dur` frames
//    after `delay`). MortalityBars: lecture blackboard, bars draw on staggered.
//    Origin board centre, facing +z. Numbers locked: 18.3 / 15.8 / MAY 1847 / 2.2 / 1.2.
// =====================================================================
export const MortalityDots: React.FC<Place & {progress?: number; delay?: number; dur?: number}> =
  ({f = 0, progress, delay = 0, dur = 75, ...pl}) => {
    const k = ease(progress ?? cl((f - delay) / dur));
    const labelSwap = pop(cl((k - 0.55) / 0.3)), labelOut = 1 - cl((k - 0.45) / 0.2);
    return <Wrap {...pl}>
      <Bx m={M('#5c3e28')} p={[0, 0, -0.03]} s={[1.66, 1.24, 0.05]} />
      <Bx m={canvasTex('dots:bg', 768, 576, (g, w, h) => {
          g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
          for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(36,23,38,${0.03 + rnd(i, 21) * 0.05})`;
            g.fillRect(rnd(i, 22) * w, rnd(i, 23) * h, 3, 3); }
          g.fillStyle = INK; g.textAlign = 'center';
          fit(g, 'CHILD-BED FEVER DEATHS', w - 60, '900', SERIF, 52); g.fillText('CHILD-BED FEVER DEATHS', w / 2, 58);
          g.font = `700 30px ${SERIF}`; g.fillStyle = '#5a4a3a'; g.fillText('First Clinic — mothers lost in every hundred', w / 2, 102);
          g.fillStyle = RED; g.fillRect(60, 122, w - 120, 4);
        })} g={PLANE} p={[0, 0, 0.002]} s={[1.56, 1.14, 1]} sh={false} />
      {Array.from({length: 100}, (_, i) => {
        const col = i % 10, row = Math.floor(i / 10);
        const x = -0.56 + col * 0.124, y = 0.3 - row * 0.072;
        // dots 2..17 extinguish staggered across k; dots 0,1 stay red (~2/100)
        const die = i >= 2 && i < 18 ? cl((k - (i - 2) / 20) / 0.18) : 0;
        const red = i < 18 && die < 1, shrink = 1 - Math.sin(die * Math.PI) * 0.55;
        return <group key={i} position={[x, y, 0.012]}>
          <mesh geometry={CIRC} material={M(red ? RED : '#e2d4ae')} scale={0.045 * shrink} />
          <mesh geometry={RING} material={M(red ? '#7a1f12' : '#a8946a')} position={[0, 0, 0.002]} scale={0.045 * shrink} />
          {die > 0 && die < 1 && <mesh geometry={RING} material={fade('#3f7a3a', 1 - die)}
            position={[0, 0, 0.004]} scale={0.045 + die * 0.05} />}
        </group>; })}
      <Bx m={boardMat([{t: 'APR 1847 — 18/100', font: 'sans', size: 0.95}], '#7a1f12', '#f6e7b4', '#f6e7b4', 4.2)}
        g={PLANE} p={[-0.34, -0.47, 0.014]} s={[0.72 * Math.max(0.001, labelOut), 0.17 * Math.max(0.001, labelOut), 1]} sh={false} />
      <Bx m={M(GOLD)} p={[0.06, -0.47, 0.014]} s={[0.1, 0.035, 0.01]} sh={false} />
      <Bx m={M(GOLD)} g={CONE} p={[0.15, -0.47, 0.014]} s={[0.05, 0.09, 0.01]} r={[0, 0, -Math.PI / 2]} sh={false} />
      {labelSwap > 0.02 && <Bx m={boardMat([{t: 'JUN 1847 — ~2/100', font: 'sans', size: 0.95}], GREEN, '#f6e7b4', '#f6e7b4', 4.2)}
        g={PLANE} p={[0.42, -0.47, 0.016]} s={[0.72 * labelSwap, 0.17 * labelSwap, 1]} sh={false} />}
      {[-0.74, 0.74].map((x) => <mesh key={x} geometry={SPH} material={M(RED)} position={[x, 0.52, 0.02]} scale={0.025} />)}
    </Wrap>;
  };
export const MortalityBars: React.FC<Place & {progress?: number; delay?: number; dur?: number}> =
  ({f = 0, progress, delay = 0, dur = 90, ...pl}) => {
    const k = progress ?? cl((f - delay) / dur);
    const bars: [string, string, number, string][] = [
      ['1846', '18.3%', 0.62, '#e8483a'], ['1847', '15.8%', 0.54, '#e8862a'],
      ['Jun', '2.2%', 0.085, '#7ac74a'], ['Jul', '1.2%', 0.05, '#7ac74a']];
    return <Wrap {...pl}>
      <Bx m={M('#5c3e28')} p={[0, 0, -0.035]} s={[2.3, 1.5, 0.06]} />
      <Bx m={canvasTex('bars:bg', 1024, 640, (g, w, h) => {
          g.fillStyle = '#22302a'; g.fillRect(0, 0, w, h);
          for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(255,255,255,${0.02 + rnd(i, 31) * 0.05})`;
            g.fillRect(rnd(i, 32) * w, rnd(i, 33) * h, 4, 3); }
          g.textAlign = 'center'; g.fillStyle = '#f7f1de';
          fit(g, 'CHILD-BED FEVER DEATHS', w - 80, '900', SERIF, 58); g.fillText('CHILD-BED FEVER DEATHS', w / 2, 66);
          g.fillStyle = GOLD; g.fillRect(70, 92, w - 140, 4);
          g.font = `900 44px ${SERIF}`; g.fillText('WASHING BEGINS · MAY 1847', w / 2, h - 42);
          g.strokeStyle = 'rgba(247,241,222,.6)'; g.lineWidth = 3;
          g.beginPath(); g.moveTo(90, h - 110); g.lineTo(w - 90, h - 110); g.stroke();
          g.setLineDash([10, 9]); g.strokeStyle = GOLD;
          g.beginPath(); g.moveTo(w / 2, 120); g.lineTo(w / 2, h - 110); g.stroke(); g.setLineDash([]);
        })} g={PLANE} p={[0, 0, 0.002]} s={[2.18, 1.38, 1]} sh={false} />
      {bars.map(([yr, pct, bh, col], i) => {
        const grow = ease(cl((k - i * 0.16) / 0.3)), x = -0.78 + i * 0.52, base = -0.42;
        return <group key={yr}>
          <Bx m={M(col)} p={[x, base + (bh * grow) / 2, 0.014]} s={[0.3, Math.max(0.004, bh * grow), 0.012]} sh={false} />
          {grow > 0.85 && <Bx m={boardMat([{t: pct, font: 'sans', size: 0.95}], '#22302a', col, '#22302a', 2.2)}
            g={PLANE} p={[x, base + bh + 0.1, 0.016]} s={[0.34 * pop(cl((grow - 0.85) / 0.15)), 0.155, 1]} sh={false} />}
          <Bx m={boardMat([{t: yr, size: 0.95}], '#22302a', '#f7f1de', '#22302a', 2.2)}
            g={PLANE} p={[x, base - 0.09, 0.016]} s={[0.3, 0.14, 1]} sh={false} />
        </group>; })}
      <Bx m={M('#7a5a3a')} p={[0, -0.79, 0.05]} s={[2.2, 0.045, 0.12]} />
      {[-0.5, -0.38, 0.55].map((x, i) => <Bx key={x} m={M('#ffffff')} g={CYL} p={[x, -0.755, 0.06]}
        s={[0.014, 0.11, 0.014]} r={[0, 0, Math.PI / 2 + (i - 1) * 0.2]} sh={false} />)}
      <Bx m={M('#5c3e28')} p={[0.82, -0.75, 0.06]} s={[0.16, 0.04, 0.07]} />
    </Wrap>;
  };
export const ChartRoll: React.FC<Place> = ({...pl}) => <Wrap {...pl}>
  <Bx m={M(PAPER)} g={CYL} p={[0, 0, 0]} s={[0.055, 0.62, 0.055]} r={[0, 0, Math.PI / 2]} />
  <Bx m={canvasTex('roll:end', 128, 128, (g) => { g.fillStyle = PAPER; g.fillRect(0, 0, 128, 128);
      g.strokeStyle = RED; g.lineWidth = 6; g.beginPath(); g.moveTo(14, 30); g.lineTo(58, 38); g.lineTo(84, 96); g.lineTo(114, 102); g.stroke();
      g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke(); })}
    g={CIRC} p={[0.315, 0, 0]} s={[0.055, 0.055, 1]} r={[0, Math.PI / 2, 0]} sh={false} />
  <Bx m={M(RED)} g={TORUS} p={[0.08, 0, 0]} s={[0.058, 0.058, 0.5]} r={[0, Math.PI / 2, 0]} sh={false} />
</Wrap>;

// =====================================================================
// 4. SCALPEL TRAY (Kolletschka beat) — clean steel on cloth, no gore. lift 0..1 raises the
//    hero scalpel and tilts it (the nick); glint flashes at lift~0.8. Origin at resting surface.
// =====================================================================
const Scalpel: React.FC<{lift?: number}> = ({lift = 0}) => <group rotation={[0, 0, lift * 0.5]}>
  <Bx m={M('#8a6a3a')} g={CYL} p={[-0.09, 0, 0]} s={[0.016, 0.18, 0.016]} r={[0, 0, Math.PI / 2]} />
  {[0.02, 0.05].map((x) => <Bx key={x} m={M(BRASS, 1.2)} g={CYL} p={[x - 0.09, 0, 0]} s={[0.019, 0.014, 0.019]} r={[0, 0, Math.PI / 2]} sh={false} />)}
  <mesh geometry={BLADE} material={basic('#e8eef4', {side: THREE.DoubleSide})} position={[0.005, 0, 0]} scale={1.15} castShadow />
  <Bx m={M('#9fb4c0', 1.4)} p={[0.07, -0.004, 0]} s={[0.13, 0.005, 0.012]} sh={false} />
</group>;
export const ScalpelTray: React.FC<Place & {lift?: number}> = ({f = 0, lift = 0, ...pl}) => {
  const glint = Math.max(0, 1 - Math.abs(lift - 0.8) / 0.18) * (0.7 + Math.sin(f * 1.4) * 0.3);
  return <Wrap {...pl}>{blob([0, 0, 0], 0.42)}
    <Bx m={M('#9fb4c0', 1.2)} p={[0, 0.018, 0]} s={[0.72, 0.036, 0.46]} />
    <Bx m={M('#c9d1da', 1.3)} p={[0, 0.04, 0]} s={[0.66, 0.012, 0.4]} sh={false} />
    {[-0.345, 0.345].map((x) => <Bx key={x} m={M('#9fb4c0', 1.2)} p={[x, 0.045, 0]} s={[0.03, 0.055, 0.46]} />)}
    {[-0.215, 0.215].map((z) => <Bx key={z} m={M('#9fb4c0', 1.2)} p={[0, 0.045, z]} s={[0.72, 0.055, 0.03]} />)}
    <Bx m={towelMat()} p={[-0.05, 0.05, 0]} s={[0.56, 0.012, 0.34]} r={[0, 0.03, 0]} sh={false} />
    <group position={[-0.16, 0.075, -0.11]} rotation={[0, 0.12, 0]}><Scalpel /></group>
    <group position={[-0.17, 0.075, 0.13]} rotation={[0, -0.08, 0]}><Scalpel /></group>
    <group position={[-0.02 + lift * 0.1, 0.075 + lift * 0.3, 0.01]} rotation={[0, -0.35 + lift * 0.4, 0]}>
      <Scalpel lift={lift} />
      {glint > 0.05 && <mesh geometry={PLANE} material={fade('#ffffff', glint * 0.9)}
        position={[0.16, 0.05, 0.01]} scale={[0.09 * glint, 0.09 * glint, 1]} rotation={[0, 0, 0.7]} />}
    </group>
    <group position={[0.22, 0.07, -0.12]} rotation={[0, 0.5, 0]}>
      <Tb a={[-0.14, 0, -0.02]} b={[0.13, 0, -0.006]} r={0.009} m={M('#c9d1da', 1.4)} />
      <Tb a={[-0.14, 0, 0.02]} b={[0.13, 0, 0.006]} r={0.009} m={M('#c9d1da', 1.4)} />
      <Bx m={M('#9fb4c0', 1.2)} p={[-0.15, 0, 0]} s={[0.03, 0.014, 0.055]} sh={false} />
    </group>
    <group position={[0.24, 0.07, 0.12]} rotation={[0, -0.6, 0]}>
      {[-1, 1].map((sd) => <group key={sd} rotation={[0, sd * 0.16, 0]}>
        <Bx m={M('#c9d1da', 1.4)} p={[0.06, 0, 0]} s={[0.17, 0.006, 0.02]} sh={false} />
        <Bx m={M('#9fb4c0', 1.2)} g={TORUS} p={[-0.06, 0, sd * 0.012]} s={[0.032, 0.032, 0.3]} r={[Math.PI / 2, 0, 0]} sh={false} />
      </group>)}
      <mesh geometry={SPH} material={M(BRASS, 1.2)} scale={0.013} />
    </group>
    <Bx m={M('#c9d1da', 1.3)} g={CYLT} p={[0.28, 0.075, 0.0]} s={[0.085, 0.05, 0.06]} r={[0, 0.4, 0]} />
  </Wrap>;
};

// =====================================================================
// 5. LETTERS — dismissal letter (hero, slides with progress), addressed envelope stack,
//    open furious letter. Origin at resting surface unless noted; text faces +z / up.
// =====================================================================
const WaxSeal: React.FC<{p: V3; letter?: string; s?: number}> = ({p, letter = 'K', s = 1}) => <group position={p} scale={s}>
  <Bx m={M('#8a1f1f', 0.5)} g={CYL} p={[0, 0.008, 0]} s={[0.045, 0.016, 0.045]} />
  <Bx m={boardMat([{t: letter, size: 1}], '#8a1f1f', '#e8b8a8', '#8a1f1f', 1)} g={CIRC}
    p={[0, 0.017, 0]} s={[0.038, 0.038, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
</group>;
export const DismissalLetter: React.FC<Place & {progress?: number}> = ({progress = 1, ...pl}) => {
  const k = ease(progress);
  return <Wrap {...pl}><group position={[(1 - k) * -0.55, 0, (1 - k) * -0.18]} rotation={[0, (1 - k) * -0.3 + 0.12, 0]}>
    <Bx m={M(CREAM)} p={[0, 0.006, 0]} s={[0.52, 0.012, 0.36]} />
    <Bx m={canvasTex('dismissal', 640, 448, (g, w, h) => {
        g.fillStyle = CREAM; g.fillRect(0, 0, w, h); g.fillStyle = INK; g.textAlign = 'center';
        g.font = `700 34px ${SERIF}`; g.fillText('UNIVERSITY OF VIENNA', w / 2, 56);
        g.fillStyle = RED; g.fillRect(70, 76, w - 140, 4);
        g.fillStyle = INK; fit(g, 'Vienna, 1849', w - 90, '900', SERIF, 64); g.fillText('Vienna, 1849', w / 2, 158);
        fit(g, 'Your appointment', w - 90, '900', SERIF, 58); g.fillText('Your appointment', w / 2, 238);
        fit(g, 'is not renewed.', w - 90, '900', SERIF, 58); g.fillText('is not renewed.', w / 2, 306);
        g.font = `italic 700 32px ${SERIF}`; g.fillStyle = '#5a4a3a'; g.fillText('— Prof. Klein', w / 2 + 130, 386);
      })} g={PLANE} p={[0, 0.013, 0]} s={[0.5, 0.35, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
    <WaxSeal p={[-0.18, 0.012, 0.11]} letter="K" />
  </group></Wrap>;
};
export const EnvelopeStack: React.FC<Place & {top?: string; count?: number}> =
  ({top = 'To Professor Scanzoni —', count = 5, ...pl}) => <Wrap {...pl}>{blob([0, 0, 0], 0.36)}
    {Array.from({length: count}, (_, i) => <group key={i}
      position={[(rnd(i, 41) - 0.5) * 0.05, 0.008 + i * 0.013, (rnd(i, 42) - 0.5) * 0.04]} rotation={[0, (rnd(i, 43) - 0.5) * 0.35, 0]}>
      <Bx m={M(i % 2 ? '#efe2c2' : CREAM)} p={[0, 0, 0]} s={[0.46, 0.012, 0.3]} />
      {i === count - 1 && <group>
        <Bx m={canvasTex(`env:${top}`, 576, 384, (g, w, h) => {
            g.fillStyle = CREAM; g.fillRect(0, 0, w, h);
            g.strokeStyle = 'rgba(36,23,38,.35)'; g.lineWidth = 3;
            g.beginPath(); g.moveTo(0, 0); g.lineTo(w / 2, h * 0.52); g.lineTo(w, 0); g.stroke();
            g.fillStyle = INK; g.textAlign = 'center';
            fit(g, top, w - 70, 'italic 900', SERIF, 46); g.fillText(top, w / 2, h * 0.72);
            g.font = `700 30px ${SERIF}`; g.fillStyle = '#5a4a3a';
            g.fillText('VIENNA', w / 2 - 60, h * 0.86);
            g.strokeStyle = RED; g.lineWidth = 5;
            g.beginPath(); g.moveTo(w / 2 - 125, h * 0.86 - 12); g.lineTo(w / 2 + 8, h * 0.86 - 12); g.stroke();
            g.fillStyle = RED; g.font = `900 34px ${SERIF}`; g.fillText('BUDAPEST', w / 2 + 105, h * 0.86);
          })} g={PLANE} p={[0, 0.007, 0]} s={[0.45, 0.29, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
        <WaxSeal p={[0, 0.006, -0.02]} letter="S" s={0.85} />
      </group>}
    </group>)}
  </Wrap>;
export const OpenLetter: React.FC<Place & {address?: string}> = ({address = 'To the Mothers of Vienna —', ...pl}) =>
  <Wrap {...pl}>{blob([0, 0, 0], 0.4)}
    <Bx m={M(CREAM)} p={[0, 0.006, 0]} s={[0.56, 0.012, 0.4]} />
    <Bx m={canvasTex(`open:${address}`, 640, 448, (g, w, h) => {
        g.fillStyle = CREAM; g.fillRect(0, 0, w, h); g.fillStyle = INK; g.textAlign = 'left';
        fit(g, address, w - 80, 'italic 900', SERIF, 42); g.fillText(address, 44, 62);
        for (let i = 0; i < 8; i++) { const y = 116 + i * 36, hot = i === 3 || i === 6;
          g.fillStyle = hot ? RED : 'rgba(36,23,38,.55)';
          g.fillRect(44 + (i % 3) * 8, y, w - 100 - (i % 4) * 54, hot ? 8 : 6); }
        g.fillStyle = INK; g.font = `italic 900 36px ${SERIF}`; g.fillText('I. Semmelweis', w - 270, h - 34);
      })} g={PLANE} p={[0, 0.013, 0]} s={[0.55, 0.39, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
  </Wrap>;

// =====================================================================
// 6. BOOK 1861 — THE CAUSE OF CHILD-BED FEVER, I. P. Semmelweis. Lying (cover up) or standing
//    (cover +z, origin at bottom edge). Origin at resting surface.
// =====================================================================
export const Book1861: React.FC<Place & {standing?: boolean}> = ({standing = false, ...pl}) => {
  const cover = canvasTex('book1861:cover', 512, 704, (g, w, h) => {
    g.fillStyle = '#3a2a4a'; g.fillRect(0, 0, w, h);
    g.lineWidth = 6; g.strokeStyle = GOLD; g.strokeRect(22, 22, w - 44, h - 44);
    g.lineWidth = 2; g.strokeRect(38, 38, w - 76, h - 76);
    g.fillStyle = '#f6e7b4'; g.textAlign = 'center';
    g.font = `700 34px ${SERIF}`; g.fillText('THE CAUSE OF', w / 2, 130);
    fit(g, 'CHILD-BED', w - 90, '900', SERIF, 84); g.fillText('CHILD-BED', w / 2, 226);
    fit(g, 'FEVER', w - 90, '900', SERIF, 96); g.fillText('FEVER', w / 2, 330);
    g.fillStyle = RED; g.fillRect(w / 2 - 90, 372, 180, 6);
    g.fillStyle = '#f6e7b4'; g.font = `700 38px ${SERIF}`; g.fillText('I. P. SEMMELWEIS', w / 2, 462);
    fit(g, '1861', w - 160, '900', SERIF, 110); g.fillText('1861', w / 2, 596);
  });
  const spine = canvasTex('book1861:spine', 128, 704, (g, w, h) => {
    g.fillStyle = '#3a2a4a'; g.fillRect(0, 0, w, h); g.fillStyle = GOLD;
    g.fillRect(0, 60, w, 6); g.fillRect(0, h - 120, w, 6);
    g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center';
    g.fillStyle = '#f6e7b4'; fit(g, 'SEMMELWEIS · 1861', h - 180, '900', SERIF, 52);
    g.fillText('SEMMELWEIS · 1861', 0, 18); g.restore();
  });
  const body = <group>
    <Bx m={M('#e8dcc0')} p={[0.015, 0, 0]} s={[0.4, 0.55, 0.075]} />
    <Bx m={M('#3a2a4a')} p={[0, 0, 0.042]} s={[0.43, 0.58, 0.014]} />
    <Bx m={cover} g={PLANE} p={[0, 0, 0.05]} s={[0.42, 0.57, 1]} sh={false} />
    <Bx m={M('#3a2a4a')} p={[0, 0, -0.042]} s={[0.43, 0.58, 0.014]} />
    <Bx m={spine} g={PLANE} p={[-0.218, 0, 0]} s={[0.085, 0.57, 1]} r={[0, -Math.PI / 2, 0]} sh={false} />
    <Bx m={M(RED)} p={[0.1, -0.34, 0.02]} s={[0.04, 0.16, 0.006]} r={[0, 0, 0.1]} sh={false} />
  </group>;
  return <Wrap {...pl}>{standing
    ? <group position={[0, 0.29, 0]}>{body}</group>
    : <group position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>{body}</group>}
  </Wrap>;
};

// =====================================================================
// 7. WALL CALENDAR — pages flip with progress 0..1 revealing `next`; use MAY 1847 -> JUN 1847
//    or the asylum count to 13 AUG 1865. Origin board centre, facing +z.
// =====================================================================
const calMat = (big: string, small: string, accent: string) => canvasTex(`cal:${big}|${small}|${accent}`, 448, 512, (g, w, h) => {
  g.fillStyle = CREAM; g.fillRect(0, 0, w, h);
  g.fillStyle = accent; g.fillRect(0, 0, w, 92);
  g.fillStyle = '#f6e7b4'; g.textAlign = 'center';
  fit(g, small, w - 50, '900', SERIF, 48); g.fillText(small, w / 2, 60);
  g.fillStyle = INK; fit(g, big, w - 44, '900', SERIF, 150); g.fillText(big, w / 2, 268);
  g.strokeStyle = 'rgba(36,23,38,.3)'; g.lineWidth = 3;
  for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(40, 360 + i * 46); g.lineTo(w - 40, 360 + i * 46); g.stroke(); }
  g.strokeStyle = RED; g.lineWidth = 7; g.beginPath(); g.arc(w / 2, 392, 34, 0, 7); g.stroke();
});
export const WallCalendar: React.FC<Place & {big?: string; small?: string; nextBig?: string; nextSmall?: string; progress?: number; accent?: string}> =
  ({big = 'MAY', small = '1847', nextBig = 'JUN', nextSmall = '1847', progress = 0, accent = GREEN, ...pl}) => {
    const k = ease(progress);
    return <Wrap {...pl}>
      <Bx m={M('#5c3e28')} p={[0, 0.02, -0.025]} s={[0.56, 0.68, 0.04]} />
      <Bx m={calMat(nextBig, nextSmall, accent)} g={PLANE} p={[0, 0, 0.002]} s={[0.5, 0.57, 1]} sh={false} />
      {k < 0.99 && <group position={[0, 0.285, 0.012]} rotation={[-Math.PI * 0.92 * k, 0, 0]}>
        <Bx m={calMat(big, small, accent)} g={PLANE} p={[0, -0.285, 0]} s={[0.5, 0.57, 1]} sh={false} />
        <Bx m={M('#e8dcc0')} g={PLANE} p={[0, -0.285, -0.003]} s={[0.5, 0.57, 1]} r={[0, Math.PI, 0]} sh={false} />
      </group>}
      {[-0.18, 0, 0.18].map((x) => <Bx key={x} m={M(BRASS, 1.2)} g={TORUS} p={[x, 0.32, 0.01]} s={[0.032, 0.032, 0.35]} sh={false} />)}
      <mesh geometry={SPH} material={M(RED)} position={[0, 0.4, 0]} scale={0.028} />
    </Wrap>;
  };

// =====================================================================
// 8. BRASS MICROSCOPE (Pasteur beat) — tilted tube, stage, mirror, focus knob turning with f.
//    germs=true adds the circular microbe inset beside it. Origin at resting surface.
// =====================================================================
export const Microscope: React.FC<Place & {germs?: boolean}> = ({f = 0, germs = false, ...pl}) => {
  const brass = M(BRASS, 1.3), dark = M('#2e2a33');
  return <Wrap {...pl}>{blob([0, 0, 0], 0.3)}
    <Bx m={dark} g={CYL} p={[0, 0.025, 0]} s={[0.19, 0.05, 0.19]} />
    <Bx m={brass} g={CYL} p={[0, 0.065, 0]} s={[0.15, 0.035, 0.15]} />
    <Tb a={[0, 0.08, -0.1]} b={[0, 0.52, -0.13]} r={0.026} m={brass} />
    <Bx m={dark} p={[0, 0.3, 0.01]} s={[0.34, 0.025, 0.3]} />
    <Bx m={M('#bfe0e8', 1.2)} p={[0, 0.318, 0.03]} s={[0.2, 0.008, 0.09]} sh={false} />
    <mesh geometry={SPH} material={M(RED)} position={[0, 0.326, 0.03]} scale={[0.03, 0.008, 0.03]} />
    {[-0.13, 0.13].map((x) => <Bx key={x} m={brass} p={[x, 0.32, 0.03]} s={[0.07, 0.012, 0.03]} sh={false} />)}
    <group position={[0, 0.16, 0.02]} rotation={[0.5 + Math.sin(f * 0.06) * 0.08, 0, 0]}>
      <Bx m={M('#e4eaf0', 1.6)} g={CYL} p={[0, 0, 0]} s={[0.085, 0.012, 0.085]} />
      <Bx m={brass} g={TORUS} p={[0, 0, 0]} s={[0.088, 0.088, 0.35]} r={[Math.PI / 2, 0, 0]} sh={false} />
    </group>
    <group position={[0, 0.44, -0.05]} rotation={[0.42, 0, 0]}>
      <Bx m={brass} g={CYL} p={[0, 0.14, 0]} s={[0.052, 0.42, 0.052]} />
      <Bx m={dark} g={CYL} p={[0, 0.37, 0]} s={[0.042, 0.07, 0.042]} />
      <Bx m={M('#bfe0e8', 1.4)} g={CIRC} p={[0, 0.407, 0]} s={[0.032, 0.032, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
      <Bx m={brass} g={CYLT} p={[0, -0.1, 0]} s={[0.045, 0.09, 0.045]} r={[Math.PI, 0, 0]} />
      <Bx m={dark} g={CYL} p={[0, -0.155, 0]} s={[0.028, 0.03, 0.028]} />
      {[0.02, 0.3].map((y) => <Bx key={y} m={dark} g={TORUS} p={[0, y, 0]} s={[0.055, 0.055, 0.4]} r={[Math.PI / 2, 0, 0]} sh={false} />)}
    </group>
    {[-1, 1].map((sd) => <group key={sd} position={[sd * 0.09, 0.5, -0.12]} rotation={[0, 0, Math.PI / 2]}>
      <Bx m={dark} g={CYL} p={[0, 0, 0]} s={[0.045, 0.03, 0.045]} />
      {Array.from({length: 6}, (_, i) => { const a = f * 0.05 + i * 1.047;
        return <mesh key={i} geometry={SPH} material={brass}
          position={[Math.cos(a) * 0.045, 0.012, Math.sin(a) * 0.045]} scale={0.011} />; })}
    </group>)}
    {germs && <group position={[0.52, 0.62, 0.05]}>
      <Bx m={brass} g={TORUS} p={[0, 0, 0]} s={[0.27, 0.27, 0.3]} sh={false} />
      <Bx m={canvasTex('germs', 384, 384, (g, w, h) => {
          g.fillStyle = '#eef4e2'; g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, 7); g.fill();
          for (let i = 0; i < 26; i++) { const x = 50 + rnd(i, 51) * (w - 100), y = 50 + rnd(i, 52) * (h - 100), a = rnd(i, 53) * 3.14;
            g.save(); g.translate(x, y); g.rotate(a);
            g.fillStyle = i % 3 ? '#7a4a8a' : RED;
            g.beginPath(); g.ellipse(0, 0, 26, 9, 0, 0, 7); g.fill();
            g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(-8, -2, 8, 3.5, 0, 0, 7); g.fill();
            g.restore(); }
          for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(58,106,154,.5)';
            g.beginPath(); g.arc(rnd(i, 54) * w, rnd(i, 55) * h, 4, 0, 7); g.fill(); }
        })} g={CIRC} p={[0, 0, 0.004]} s={[0.26, 0.26, 1]} sh={false} />
      <Tb a={[-0.2, -0.18, -0.02]} b={[-0.42, -0.55, -0.02]} r={0.014} m={brass} />
    </group>}
  </Wrap>;
};

// =====================================================================
// 9. SIGNS — generic SignBoard + every locked preset. Origin board centre, facing +z,
//    unless noted (BudapestSignpost / Gravestone origin at floor).
// =====================================================================
export const SignBoard: React.FC<Place & {lines: SignLine[]; w?: number; h?: number; bg?: string; fg?: string; border?: string; frame?: string; posts?: boolean}> =
  ({lines, w = 1.2, h = 0.6, bg = PAPER, fg = INK, border = INK, frame = '#5c3e28', posts = false, ...pl}) => <Wrap {...pl}>
    {posts && [-w * 0.38, w * 0.38].map((x) => <Bx key={x} m={M(frame)} p={[x, -h / 2 - 0.3, -0.04]} s={[0.07, 0.75, 0.07]} />)}
    <Bx m={M(frame)} p={[0, 0, -0.028]} s={[w + 0.07, h + 0.07, 0.045]} />
    <Bx m={boardMat(lines, bg, fg, border, w / h)} g={PLANE} p={[0, 0, 0.002]} s={[w, h, 1]} sh={false} />
    {[[-w / 2 + 0.05, h / 2 - 0.05], [w / 2 - 0.05, h / 2 - 0.05], [-w / 2 + 0.05, -h / 2 + 0.05], [w / 2 - 0.05, -h / 2 + 0.05]]
      .map(([x, y], i) => <mesh key={i} geometry={SPH} material={M(BRASS, 1.2)} position={[x, y, 0.012]} scale={0.016} />)}
  </Wrap>;
export const WashHandsSign: React.FC<Place> = ({...pl}) => <SignBoard {...pl} w={1.25} h={0.78} bg="#27493f" fg="#f6e7b4" border="#f6e7b4"
  lines={[{t: 'WASH HANDS HERE', font: 'sans', size: 1.15}, {t: 'Chlorinated Lime Solution', size: 0.72},
    {t: 'Before entering the ward — I. Semmelweis', size: 0.52, color: '#cfe4da'}]} />;
export const AutopsyDoorSign: React.FC<Place> = ({...pl}) => <SignBoard {...pl} w={0.95} h={0.52} bg="#5a1f24" fg="#f2e3c0" border="#f2e3c0"
  lines={[{t: 'AUTOPSY ROOM', font: 'sans', size: 1.1}, {t: 'Students Only', size: 0.7}]} />;
export const DirectionSign: React.FC<Place> = ({...pl}) => <Wrap {...pl}>
  <SignBoard p={[0, 0.17, 0]} w={1.3} h={0.3} bg={GREEN} fg="#f6e7b4" border="#f6e7b4"
    lines={[{t: '← MATERNITY WARD', font: 'sans'}]} />
  <SignBoard p={[0, -0.17, 0]} w={1.3} h={0.3} bg="#5a1f24" fg="#f2e3c0" border="#f2e3c0"
    lines={[{t: 'AUTOPSY ROOM →', font: 'sans'}]} />
</Wrap>;
export const ClinicSign: React.FC<Place & {kind?: 'doctors' | 'midwives'}> = ({kind = 'doctors', ...pl}) =>
  kind === 'doctors'
    ? <SignBoard {...pl} w={1.15} h={0.55} bg="#2c3449" fg="#e8e2d2" border="#8a94a8"
        lines={[{t: 'DOCTORS', font: 'sans', size: 1.15}, {t: 'First Clinic', size: 0.7}]} />
    : <SignBoard {...pl} w={1.15} h={0.55} bg="#7a4a3a" fg="#fbe8d8" border="#f2c6a0"
        lines={[{t: 'MIDWIVES', font: 'sans', size: 1.15}, {t: 'Second Clinic', size: 0.7}]} />;
export const ViennaSign: React.FC<Place> = ({...pl}) => <SignBoard {...pl} w={1.7} h={0.85} bg="#d8cdb4" fg="#3a3226" border="#8a7a5a" frame="#a8946a"
  lines={[{t: 'VIENNA — 1847', size: 1.25}, {t: 'VIENNA GENERAL HOSPITAL', size: 0.62, color: '#5a4a3a'}]} />;
export const BudapestSignpost: React.FC<Place> = ({...pl}) => <Wrap {...pl}>{blob([0, 0, 0], 0.3)}
  <Bx m={M('#5c3e28')} g={CYL} p={[0, 0.85, 0]} s={[0.045, 1.7, 0.045]} />
  <mesh geometry={SPH} material={M(BRASS, 1.2)} position={[0, 1.74, 0]} scale={0.06} />
  <SignBoard p={[0.32, 1.5, 0]} w={1.05} h={0.32} bg={GREEN} fg="#f6e7b4" border="#f6e7b4"
    lines={[{t: 'BUDAPEST →', font: 'sans'}]} />
  <SignBoard p={[-0.3, 1.12, 0]} w={0.95} h={0.3} bg="#5a4a3a" fg="#e8dcc0" border="#c9b48a"
    lines={[{t: '← VIENNA', font: 'sans'}]} />
</Wrap>;
export const ModernWashSign: React.FC<Place> = ({...pl}) => <SignBoard {...pl} w={1.5} h={0.72} bg="#0e7c86" fg="#ffffff" border="#ffffff" frame="#0a5a62"
  lines={[{t: 'WASH YOUR HANDS', font: 'sans', size: 1.15}, {t: 'Save lives — clean your hands', size: 0.66, color: '#d8f2f2'}]} />;
export const MemorialPlaque: React.FC<Place> = ({...pl}) => <SignBoard {...pl} w={1.3} h={0.78} bg="#f7f1de" fg="#3a3226" border={GOLD} frame={BRASS}
  lines={[{t: 'Ignaz Semmelweis — 1847', size: 0.95}, {t: 'Hand hygiene saves mothers', size: 0.66, color: '#0e7c86'}]} />;
export const Gravestone: React.FC<Place> = ({...pl}) => <Wrap {...pl}>{blob([0, 0, 0], 0.55)}
  <Bx m={M('#9aa0a4')} p={[0, 0.06, 0]} s={[0.95, 0.12, 0.3]} />
  <Bx m={M('#b8bec2')} p={[0, 0.55, 0]} s={[0.78, 0.86, 0.14]} />
  <Bx m={M('#b8bec2')} g={CYL} p={[0, 0.98, 0]} s={[0.39, 0.14, 0.39]} r={[Math.PI / 2, 0, 0]} />
  <Bx m={boardMat([{t: 'IGNAZ SEMMELWEIS', size: 0.85}, {t: '1818 — 1865', size: 0.95},
      {t: 'Saviour of Mothers', size: 0.62, color: '#4a5a54'}], '#b8bec2', '#333a3e', '#8a9296', 0.95)}
    g={PLANE} p={[0, 0.58, 0.075]} s={[0.7, 0.74, 1]} sh={false} />
  {Array.from({length: 7}, (_, i) => { const x = -0.34 + i * 0.11;
    return <group key={i} position={[x, 0.1, 0.24]}>
      <Tb a={[0, 0, 0]} b={[(rnd(i, 61) - 0.5) * 0.06, 0.2, 0]} r={0.008} m={M('#3f7a3a')} />
      <mesh geometry={SPH} material={M(i % 2 ? '#ffffff' : '#f2a0a8')} position={[0, 0.23, 0]} scale={0.04} />
      <mesh geometry={SPH} material={M(GOLD)} position={[0, 0.245, 0.025]} scale={0.016} />
    </group>; })}
</Wrap>;
export const Nameplate: React.FC<Place & {name?: string; ribbon?: boolean}> =
  ({name = 'JAKOB KOLLETSCHKA', ribbon = true, ...pl}) => <Wrap {...pl}>
    <SignBoard w={1.05} h={0.34} bg="#3a2a22" fg="#f6e7b4" border={BRASS} frame="#2a1e16"
      lines={[{t: name, size: 0.95}]} />
    {ribbon && <group position={[0.42, -0.05, 0.03]} rotation={[0, 0, 0.2]}>
      <Bx m={M('#1c1c22')} p={[0, -0.12, 0]} s={[0.07, 0.3, 0.012]} r={[0, 0, 0.25]} sh={false} />
      <Bx m={M('#1c1c22')} p={[0.05, -0.12, 0]} s={[0.07, 0.3, 0.012]} r={[0, 0, -0.25]} sh={false} />
      <mesh geometry={SPH} material={M('#1c1c22')} position={[0.025, 0.02, 0]} scale={0.04} />
    </group>}
  </Wrap>;
export const ChalkboardNote: React.FC<Place> = ({...pl}) => <SignBoard {...pl} w={1.0} h={0.62} bg="#22302a" fg="#f7f1de" border="#7a5a3a"
  lines={[{t: '9 AM — Dissection', size: 0.95}, {t: 'Dr. Kolletschka', size: 0.8, color: GOLD}]} />;
export const AnatomyChart: React.FC<Place & {title?: string}> = ({title = 'ANATOMY', ...pl}) => <Wrap {...pl}>
  <Bx m={M('#5c3e28')} p={[0, 0, -0.02]} s={[0.72, 0.94, 0.035]} />
  <Bx m={canvasTex(`anatomy:${title}`, 448, 576, (g, w, h) => {
      g.fillStyle = PAPER; g.fillRect(0, 0, w, h); g.fillStyle = INK; g.textAlign = 'center';
      fit(g, title, w - 50, '900', SERIF, 52); g.fillText(title, w / 2, 58);
      g.strokeStyle = INK; g.lineWidth = 5;
      g.beginPath(); g.arc(w / 2, 150, 44, 0, 7); g.stroke();
      g.fillStyle = INK;
      for (const dx of [-17, 17]) { g.beginPath(); g.arc(w / 2 + dx, 142, 8, 0, 7); g.fill(); }
      g.fillRect(w / 2 - 22, 182, 44, 5);
      g.beginPath(); g.moveTo(w / 2, 198); g.lineTo(w / 2, 400); g.stroke();
      for (let i = 0; i < 5; i++) { const y = 228 + i * 34, rw = 96 - i * 9;
        g.beginPath(); g.ellipse(w / 2, y, rw, 26, 0, 0.15, Math.PI - 0.15); g.stroke(); }
      g.fillStyle = RED; g.beginPath(); g.ellipse(w / 2 - 26, 300, 24, 30, 0.3, 0, 7); g.fill();
      g.strokeStyle = INK;
      g.beginPath(); g.moveTo(w / 2 - 70, 220); g.lineTo(w / 2 - 140, 350); g.stroke();
      g.beginPath(); g.moveTo(w / 2 + 70, 220); g.lineTo(w / 2 + 140, 350); g.stroke();
      g.beginPath(); g.moveTo(w / 2, 400); g.lineTo(w / 2 - 62, 530); g.stroke();
      g.beginPath(); g.moveTo(w / 2, 400); g.lineTo(w / 2 + 62, 530); g.stroke();
      g.fillStyle = 'rgba(36,23,38,.45)';
      for (let i = 0; i < 4; i++) g.fillRect(36, 130 + i * 90, 62 - (i % 2) * 18, 5);
    })} g={PLANE} p={[0, 0, 0.002]} s={[0.66, 0.88, 1]} sh={false} />
  {[-0.28, 0.28].map((x) => <mesh key={x} geometry={SPH} material={M(RED)} position={[x, 0.42, 0.02]} scale={0.022} />)}
</Wrap>;

// =====================================================================
// 10. DESK BITS — inkwell + quill, candle (flame flickers with f). Origin at resting surface.
// =====================================================================
export const InkwellQuill: React.FC<Place> = ({...pl}) => <Wrap {...pl}>{blob([0, 0, 0], 0.16)}
  <Bx m={M('#1c2430', 1.1)} g={CYLT} p={[0, 0.045, 0]} s={[0.062, 0.09, 0.062]} />
  <Bx m={M('#0a0e16', 1.4)} g={CIRC} p={[0, 0.092, 0]} s={[0.042, 0.042, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
  <Bx m={M(BRASS, 1.2)} g={TORUS} p={[0, 0.09, 0]} s={[0.05, 0.05, 0.35]} r={[Math.PI / 2, 0, 0]} sh={false} />
  <group position={[0.02, 0.09, 0]} rotation={[0, 0.4, -0.7]}>
    <Tb a={[0, 0, 0]} b={[0, 0.34, 0]} r={0.007} m={M('#e8dcc0')} />
    {Array.from({length: 7}, (_, i) => { const y = 0.14 + i * 0.03, len = 0.05 + Math.sin(i / 6 * Math.PI) * 0.055;
      return <group key={i}>
        <Tb a={[0, y, 0]} b={[len, y + 0.045, 0]} r={0.006} m={M('#f7f1de')} />
        <Tb a={[0, y, 0]} b={[-len * 0.8, y + 0.04, 0]} r={0.006} m={M('#efe2c2')} />
      </group>; })}
  </group>
</Wrap>;
export const Candle: React.FC<Place> = ({f = 0, ...pl}) => {
  const flick = 1 + Math.sin(f * 0.9) * 0.1 + Math.sin(f * 2.3) * 0.06;
  return <Wrap {...pl}>{blob([0, 0, 0], 0.14)}
    <Bx m={M(BRASS, 1.2)} g={CYL} p={[0, 0.015, 0]} s={[0.085, 0.03, 0.085]} />
    <Bx m={M('#f2e8d2', 0.5)} g={CYL} p={[0, 0.13, 0]} s={[0.042, 0.2, 0.042]} />
    {Array.from({length: 4}, (_, i) => { const a = i * 1.7;
      return <mesh key={i} geometry={SPH} material={M('#f2e8d2', 0.5)}
        position={[Math.cos(a) * 0.04, 0.2 - rnd(i, 71) * 0.07, Math.sin(a) * 0.04]} scale={[0.014, 0.03, 0.014]} />; })}
    <Tb a={[0, 0.23, 0]} b={[0.004, 0.26, 0]} r={0.004} m={M(INK)} />
    <mesh geometry={SPH} material={basic('#ffb84a')} position={[0.006 + Math.sin(f * 0.7) * 0.004, 0.3, 0]}
      scale={[0.02 * flick, 0.042 * flick, 0.02 * flick]} />
    <mesh geometry={SPH} material={basic('#fff2c8')} position={[0.006, 0.29, 0]} scale={[0.01, 0.022, 0.01]} />
    <mesh geometry={SPH} material={fade('#ffcf7a', 0.16)} position={[0.006, 0.3, 0]} scale={0.11 * flick} />
  </Wrap>;
};
