// Props B (Agent 13, fix round SET DRESSING B): brass band + bunting/balloons/flowers (brassband),
// storefront-pop minis + grounded placard supports (growth / without_him), and the animated bits from
// STAGING.md missing list items 4-6: turnstile arm spin overlay, rival turnstile (copycats), shop doors
// opening (memphis 'opened'), roller shutter (underdog 'fail'), register receipt curl (refuse 'credit'),
// loose tin (refuse stocking / theft extras), scoop barrel behind Smith's counter
// (oldworld 'fetched'). Self-contained: own materials/textures, cached by state key, no per-frame
// allocation of textures, NO new solids (visual only), every prop kept out of the staged cast paths in
// project/staging/STAGING.md. Frame f is the identity timeline (30 fps, f = voice seconds * 30).
import React from 'react';
import * as THREE from 'three';
import {lookToon} from '../../engine/look/look';
import {shotAt, T, ease, pop, cl, type V3} from '../../engine/core/clock';

const F = (s: number) => s * 30;
const k01 = (f: number, a: number, b: number) => cl((f - a) / Math.max(1, b - a));
const INK = '#241726', FONT = '"Archivo Black", Impact, sans-serif';

// ---------- shared geometry (built once) ----------
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 14),
  SPH = new THREE.SphereGeometry(1, 14, 10), PLANE = new THREE.PlaneGeometry(1, 1),
  CIRC = new THREE.CircleGeometry(1, 24), CONE = new THREE.CylinderGeometry(0.3, 1, 1, 18, 1, true),
  TORUS = new THREE.TorusGeometry(0.34, 0.05, 10, 28);
const FLAG = (() => { const s = new THREE.Shape(); s.moveTo(-0.11, 0); s.lineTo(0.11, 0); s.lineTo(0, -0.26); s.closePath();
  return new THREE.ShapeGeometry(s); })();

// ---------- materials / textures, cached by full state key ----------
const MC = new Map<string, THREE.Material>();
const M = (c: string, gloss = 0) => { const k = `toon:${c}:${gloss}`; if (!MC.has(k)) MC.set(k, lookToon({color: c}, gloss)); return MC.get(k)!; };
const basic = (c: string, o: THREE.MeshBasicMaterialParameters = {}) => { const k = `basic:${c}:${JSON.stringify(o)}`;
  if (!MC.has(k)) MC.set(k, new THREE.MeshBasicMaterial({color: c, ...o})); return MC.get(k)!; };
const glassMat = () => { const k = 'glass:door'; if (!MC.has(k)) MC.set(k, new THREE.MeshBasicMaterial(
  {color: '#bfe0e8', transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide})); return MC.get(k)!; };

function canvasTex(key: string, w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  if (!MC.has(key)) {
    if (typeof document === 'undefined') { MC.set(key, M('#f2e3c0')); }
    else { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      MC.set(key, lookToon({map: t})); }
  }
  return MC.get(key)!;
}
/** painted sign board; key includes text + colours so states never share a texture */
const signMat = (text: string, bg: string, fg: string, pig = false) =>
  canvasTex(`sign:${text}|${bg}|${fg}|${pig}`, 512, 128, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, 512, 128); g.lineWidth = 8; g.strokeStyle = fg; g.strokeRect(8, 8, 496, 112);
    g.lineWidth = 3; g.strokeStyle = INK; g.strokeRect(2, 2, 508, 124);
    let tx = 256;
    if (pig) { g.beginPath(); g.ellipse(66, 64, 42, 38, 0, 0, 7); g.fillStyle = '#f6b8bc'; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke();
      g.beginPath(); g.ellipse(66, 76, 18, 13, 0, 0, 7); g.fillStyle = '#f28a94'; g.fill(); g.stroke();
      g.fillStyle = INK; for (const dx of [-7, 7]) { g.beginPath(); g.ellipse(66 + dx, 76, 3.5, 5, 0, 0, 7); g.fill(); }
      for (const dx of [-18, 18]) { g.beginPath(); g.ellipse(66 + dx, 50, 5, 7, 0, 0, 7); g.fill(); } tx = 302; }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 58; g.font = `900 ${fs}px ${FONT}`;
    while (g.measureText(text).width > (pig ? 370 : 460) && fs > 16) { fs -= 3; g.font = `900 ${fs}px ${FONT}`; }
    g.fillText(text, tx, 68);
  });
const stripeMat = () => { const m = canvasTex('awning:green-cream', 256, 64, (g) => {
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f4e8c8' : '#2e5a4a'; g.fillRect(i * 32, 0, 32, 64);
      g.fillStyle = 'rgba(36,23,38,.25)'; g.fillRect(i * 32, 0, 3, 64); }
  }) as THREE.MeshToonMaterial; m.side = THREE.DoubleSide; return m; };
const receiptMat = () => canvasTex('receipt:lines', 128, 256, (g) => {
  g.fillStyle = '#fbf3e0'; g.fillRect(0, 0, 128, 256); g.fillStyle = INK; g.textAlign = 'center';
  g.font = `900 20px ${FONT}`; g.fillText('PIGGLY', 64, 28); g.fillText('WIGGLY', 64, 52);
  g.fillStyle = 'rgba(36,23,38,.55)'; for (let i = 0; i < 7; i++) g.fillRect(16, 78 + i * 20, 96 - (i % 3) * 22, 6);
  g.fillStyle = '#b2391f'; g.font = `900 22px ${FONT}`; g.fillText('CASH', 64, 236);
});
const tinMat = (label: string, col: string) => canvasTex(`tin:${label}|${col}`, 256, 128, (g) => {
  g.fillStyle = '#f6f1e4'; g.fillRect(0, 0, 256, 128); g.fillStyle = col; g.fillRect(0, 18, 256, 92);
  g.fillStyle = INK; g.fillRect(0, 14, 256, 4); g.fillRect(0, 110, 256, 4);
  for (const cx of [64, 192]) { g.beginPath(); g.ellipse(cx, 64, 44, 36, 0, 0, 7); g.fillStyle = '#fbf3e0'; g.fill();
    g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#9a1f12'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `900 30px ${FONT}`; g.fillText(label, cx, 66); }
});
const noteMat = () => { const k = 'note:music';
  if (!MC.has(k)) { if (typeof document === 'undefined') MC.set(k, M('#241726'));
    else { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
      g.fillStyle = INK; g.font = '900 96px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♪', 64, 70);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      MC.set(k, new THREE.MeshBasicMaterial({map: t, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide})); } }
  return MC.get(k)!; };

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
const blob = (p: V3, s: number) => <mesh geometry={CIRC} material={basic('#000000', {transparent: true, opacity: 0.26, depthWrite: false})}
  position={[p[0], p[1] + 0.012, p[2]]} rotation={[-Math.PI / 2, 0, 0]} scale={[s, s * 0.8, 1]} />;

// =====================================================================
// 1. BRASS BAND (brassband 22.119-26.703) — west of the newsboy (-3.75,5.85), along the bakery
//    facade, clear of the door stream (x -0.5..1.7), rival group east (x 4.95..8.85) and the
//    youngwoman pavement line z 7.15. Figures face +z (street/camera), bob on the beat.
// =====================================================================
type Inst = 'trumpet' | 'cornet' | 'tuba' | 'drum';
const Musician: React.FC<{f: number; x: number; kind: Inst; phase: number; skin: string}> = ({f, x, kind, phase, skin}) => {
  const bob = Math.abs(Math.sin(f * 0.34 + phase)) * 0.028, sway = Math.sin(f * 0.34 + phase) * 0.045;
  const brass = M('#d9a83a', 1.2), red = M('#b2391f'), cream = M('#f2e3c0'), navy = M('#2c3449');
  const hands: Record<Inst, [V3, V3]> = {
    trumpet: [[-0.1, 1.44, 0.34], [0.1, 1.44, 0.42]], cornet: [[-0.1, 1.5, 0.3], [0.1, 1.52, 0.38]],
    tuba: [[-0.3, 1.12, 0.3], [0.28, 0.98, 0.34]], drum: [[-0.24, 1.34, 0.4], [0.24, 1.34, 0.4]]};
  const [hl, hr] = hands[kind], stick = Math.sin(f * 0.85 + phase);
  return (
    <group position={[x, bob, 5.1]} rotation={[0, 0, sway]}>
      {blob([0, -bob, 0], 0.34)}
      {[-0.1, 0.1].map((dx) => <group key={dx}>
        <Bx m={cream} p={[dx, 0.46, 0]} s={[0.15, 0.92, 0.17]} />
        <Bx m={M(INK)} p={[dx, 0.035, 0.05]} s={[0.15, 0.07, 0.3]} /></group>)}
      <Bx m={red} p={[0, 1.18, 0]} s={[0.44, 0.56, 0.26]} />
      <Bx m={navy} p={[0, 0.93, 0]} s={[0.46, 0.09, 0.28]} />
      {[1.06, 1.2, 1.34].map((y) => <mesh key={y} geometry={SPH} material={brass} position={[0, y, 0.14]} scale={0.028} />)}
      <Bx m={brass} p={[-0.24, 1.42, 0]} s={[0.14, 0.07, 0.28]} /><Bx m={brass} p={[0.24, 1.42, 0]} s={[0.14, 0.07, 0.28]} />
      <Tb a={[-0.24, 1.36, 0]} b={hl} r={0.055} m={red} /><Tb a={[0.24, 1.36, 0]} b={hr} r={0.055} m={red} />
      <mesh geometry={SPH} material={M(skin)} position={hl} scale={0.055} />
      <mesh geometry={SPH} material={M(skin)} position={hr} scale={0.055} />
      <mesh geometry={SPH} material={M(skin)} position={[0, 1.62, 0]} scale={[0.155, 0.17, 0.15]} castShadow />
      <mesh geometry={SPH} material={M(skin)} position={[0, 1.58, 0.15]} scale={0.04} />
      <Bx m={M('#3a2a22')} p={[0, 1.52, 0.13]} s={[0.16, 0.035, 0.05]} />
      <Bx m={navy} g={CYL} p={[0, 1.79, 0]} s={[0.16, 0.13, 0.16]} />
      <Bx m={navy} p={[0, 1.735, 0.17]} s={[0.24, 0.03, 0.14]} />
      <Bx m={brass} p={[0, 1.84, 0.155]} s={[0.07, 0.05, 0.02]} sh={false} />
      {(kind === 'trumpet' || kind === 'cornet') && <group rotation={[kind === 'cornet' ? -0.16 : 0.03 * Math.sin(f * 0.34 + phase), 0, 0]}>
        <Tb a={[0, 1.54, 0.1]} b={[0, 1.56, 0.66]} r={0.026} m={brass} />
        <Tb a={[0, 1.44, 0.3]} b={[0, 1.44, 0.56]} r={0.018} m={brass} />
        {[0.34, 0.42, 0.5].map((z) => <Bx key={z} m={brass} g={CYL} p={[0, 1.5, z]} s={[0.032, 0.13, 0.032]} />)}
        <Bx m={brass} g={CONE} p={[0, 1.56, 0.76]} s={[0.17, 0.24, 0.17]} r={[-Math.PI / 2, 0, 0]} />
      </group>}
      {kind === 'tuba' && <group>
        <mesh geometry={TORUS} material={brass} position={[0, 1.04, 0.24]} castShadow />
        <Tb a={[0, 1.52, 0.12]} b={[0.14, 1.34, 0.24]} r={0.028} m={brass} />
        <Tb a={[0.2, 1.3, 0.24]} b={[0.22, 1.62, 0.2]} r={0.034} m={brass} />
        <Bx m={brass} g={CONE} p={[0.22, 1.82, 0.2]} s={[0.31, 0.4, 0.31]} r={[0, 0, Math.PI]} />
        {[0.02, 0.12].map((dx) => <Bx key={dx} m={brass} g={CYL} p={[dx, 1.24, 0.3]} s={[0.03, 0.12, 0.03]} />)}
      </group>}
      {kind === 'drum' && <group>
        <Tb a={[-0.2, 1.44, 0.1]} b={[0.18, 1.02, 0.3]} r={0.022} m={cream} />
        <Bx m={red} g={CYL} p={[0, 1.0, 0.36]} s={[0.31, 0.3, 0.31]} r={[Math.PI / 2, 0, 0]} />
        <Bx m={cream} g={CIRC} p={[0, 1.0, 0.515]} s={[0.29, 0.29, 1]} sh={false} />
        <Bx m={cream} g={CIRC} p={[0, 1.0, 0.205]} s={[0.29, 0.29, 1]} r={[0, Math.PI, 0]} sh={false} />
        <Tb a={hl} b={[-0.13, 1.06 + Math.max(0, stick) * 0.14, 0.54]} r={0.014} m={M('#d8b078')} />
        <Tb a={hr} b={[0.13, 1.06 + Math.max(0, -stick) * 0.14, 0.54]} r={0.014} m={M('#d8b078')} />
      </group>}
    </group>
  );
};
const Bunting: React.FC<{f: number}> = ({f}) => {
  const cols = ['#c8432a', '#f2e3c0', '#2e5a4a', '#e9b64a', '#2a5f9a'], els: React.ReactNode[] = [];
  for (const [x0, x1] of [[-3.95, 0], [0, 3.95]] as [number, number][]) {
    let prev: V3 = [x0, 2.5, 5.24];
    for (let i = 1; i <= 14; i++) { const u = i / 14, x = x0 + (x1 - x0) * u, y = 2.5 - Math.sin(u * Math.PI) * 0.34;
      els.push(<Tb key={`s${x0}_${i}`} a={prev} b={[x, y, 5.24]} r={0.008} m={M(INK)} />); prev = [x, y, 5.24];
      if (i < 14) els.push(<mesh key={`f${x0}_${i}`} geometry={FLAG}
        material={basic(cols[(i + (x0 < 0 ? 0 : 2)) % 5], {side: THREE.DoubleSide})}
        position={[x, y - 0.01, 5.24]} rotation={[0, 0, Math.sin(f * 0.3 + i * 1.7) * 0.14]} />); }
  }
  return <group>{els}</group>;
};
const Balloons: React.FC<{f: number; anchor: V3; cols: string[]; seed: number}> = ({f, anchor, cols, seed}) => (
  <group>{cols.map((c, i) => { const sway = Math.sin(f * 0.16 + seed + i * 2.1) * 0.07;
    const p: V3 = [anchor[0] + (i - 1) * 0.24 + sway, 2.02 + (i % 2) * 0.3 + Math.sin(f * 0.22 + i) * 0.03, 5.38 + (i % 2) * 0.12];
    return <group key={i}><Tb a={anchor} b={[p[0], p[1] - 0.24, p[2]]} r={0.006} m={M(INK)} />
      <mesh geometry={SPH} material={M(c, 0.6)} position={p} scale={[0.17, 0.21, 0.17]} castShadow />
      <Bx m={M(c)} g={CONE} p={[p[0], p[1] - 0.23, p[2]]} s={[0.035, 0.06, 0.035]} r={[0, 0, Math.PI]} sh={false} /></group>; })}
  </group>
);
const FlowerPot: React.FC<{p: V3; cols: string[]}> = ({p, cols}) => (
  <group position={p}>{blob([0, 0, 0], 0.24)}
    <Bx m={M('#b85c38')} g={CYL} p={[0, 0.17, 0]} s={[0.19, 0.34, 0.19]} />
    <Bx m={M('#9a4a2c')} g={CYL} p={[0, 0.36, 0]} s={[0.215, 0.07, 0.215]} />
    <mesh geometry={SPH} material={M('#3f7a3a')} position={[0, 0.5, 0]} scale={[0.24, 0.17, 0.24]} castShadow />
    {cols.map((c, i) => { const a = i * 2.4; return <mesh key={i} geometry={SPH} material={M(c)}
      position={[Math.cos(a) * 0.17, 0.58 + (i % 2) * 0.07, Math.sin(a) * 0.17]} scale={0.055} />; })}
  </group>
);
const BrassBand: React.FC<{f: number}> = ({f}) => (
  <group>
    <Musician f={f} x={-7.45} kind="tuba" phase={0} skin="#e6b08a" />
    <Musician f={f} x={-6.5} kind="trumpet" phase={1.6} skin="#c98d68" />
    <Musician f={f} x={-5.55} kind="drum" phase={3.1} skin="#f2c6a0" />
    <Musician f={f} x={-4.62} kind="cornet" phase={4.7} skin="#d9a07a" />
    {Array.from({length: 6}, (_, i) => { const u = ((f * 0.012 + i / 6) % 1);
      return <mesh key={i} geometry={PLANE} material={noteMat()}
        position={[-7.3 + i * 0.55 + Math.sin(f * 0.2 + i * 2) * 0.08, 2.15 + u * 0.85, 5.35]}
        scale={0.16 + u * 0.1} rotation={[0, 0, Math.sin(f * 0.25 + i) * 0.3]} />; })}
    <Bunting f={f} />
    <Balloons f={f} anchor={[-2.25, 0.98, 4.9]} cols={['#c8432a', '#e9b64a', '#2a5f9a']} seed={0.7} />
    <Balloons f={f} anchor={[3.55, 0.68, 4.82]} cols={['#2e5a4a', '#f2a0a8', '#e9b64a']} seed={2.9} />
    <FlowerPot p={[-4.35, 0, 4.62]} cols={['#e8483a', '#f2b234', '#f2a0a8', '#ffffff', '#e8483a']} />
    <FlowerPot p={[4.35, 0, 4.62]} cols={['#f2b234', '#e8483a', '#ffffff', '#f2a0a8', '#f2b234']} />
    <FlowerPot p={[-1.48, 0, 4.48]} cols={['#f2a0a8', '#ffffff', '#e8483a', '#f2b234', '#f2a0a8']} />
    <FlowerPot p={[1.48, 0, 4.48]} cols={['#ffffff', '#f2a0a8', '#f2b234', '#e8483a', '#ffffff']} />
  </group>
);

// =====================================================================
// 2. STOREFRONT POPS (growth 31.626-35.025, without_him 52.189-55.679)
//    Mini Piggly facades on plinths along both neighbouring fronts, grounded at y=0, clear of
//    every staged path (cast stays x -4.15..3.1 / z >= 5.85 in growth; woman z 7.15 in without_him).
//    Row 1 (8 minis + the real store = 9) pops on 'Nine'; rows 2-3 multiply on 'six' (615);
//    without_him keeps all rows + a farther pair each side (2500), present from the cut.
// =====================================================================
const MiniStore: React.FC<{x: number; z: number; s: number; k: number}> = ({x, z, s, k}) => {
  if (k <= 0.01) return null;
  const sc = s * k;
  return (
    <group position={[x, 0, z]} scale={[sc, sc, sc]}>
      {blob([0, 0, 0], 0.5)}
      <Bx m={M('#d8cdb4')} p={[0, 0.025, 0]} s={[0.88, 0.05, 0.36]} />
      <Bx m={M('#f2e3c0')} p={[0, 0.56, 0]} s={[0.8, 1.02, 0.26]} />
      <Bx m={M('#27493f')} p={[0, 1.17, 0.09]} s={[0.86, 0.22, 0.06]} />
      <Bx m={signMat('PIGGLY WIGGLY', '#27493f', '#f6e7b4', true)} g={PLANE} p={[0, 1.17, 0.125]} s={[0.82, 0.2, 1]} sh={false} />
      <Bx m={M('#8a4a3a')} p={[0, 1.31, 0]} s={[0.86, 0.06, 0.3]} />
      {[-0.23, 0.23].map((dx) => <group key={dx}>
        <Bx m={M('#2c3a58')} g={PLANE} p={[dx, 0.62, 0.135]} s={[0.27, 0.44, 1]} sh={false} />
        <Bx m={M('#e9b64a')} p={[dx, 0.86, 0.14]} s={[0.3, 0.035, 0.02]} sh={false} /></group>)}
      <Bx m={M('#234639')} g={PLANE} p={[0, 0.36, 0.135]} s={[0.2, 0.62, 1]} sh={false} />
      <Bx m={M('#bfe0e8')} g={PLANE} p={[0, 0.5, 0.145]} s={[0.13, 0.3, 1]} sh={false} />
      <mesh geometry={PLANE} material={stripeMat()} position={[0, 0.92, 0.26]} rotation={[-0.95, 0, 0]} scale={[0.8, 0.32, 1]} castShadow />
    </group>
  );
};
const ROW1 = [-7.6, -6.7, -5.8, -4.9, 4.9, 5.8, 6.7, 7.6];
const ROW2 = [-8.05, -7.15, -6.25, -5.35, 5.35, 6.25, 7.15, 8.05];
const ROW3 = [-8.5, -7.6, -6.7, -5.8, 5.8, 6.7, 7.6, 8.5];
const StorePops: React.FC<{f: number; shot: string}> = ({f, shot}) => {
  if (shot === 'growth') {
    const nine = F(T('growth', 'Nine')), six = F(T('growth', 'six'));
    return <group>
      {ROW1.map((x, i) => <MiniStore key={x} x={x} z={4.62} s={1} k={pop(k01(f, nine + i * 3, nine + i * 3 + 9))} />)}
      {ROW2.map((x, i) => <MiniStore key={x} x={x} z={5.62} s={0.75} k={pop(k01(f, six + i * 2, six + i * 2 + 8))} />)}
      {ROW3.map((x, i) => <MiniStore key={x} x={x} z={6.35} s={0.55} k={pop(k01(f, six + 14 + i * 2, six + 22 + i * 2))} />)}
    </group>;
  }
  if (shot === 'without_him') return <group>
    {ROW1.map((x) => <MiniStore key={x} x={x} z={4.62} s={1} k={1} />)}
    {ROW2.map((x) => <MiniStore key={x} x={x} z={5.62} s={0.75} k={1} />)}
    {ROW3.map((x) => <MiniStore key={x} x={x} z={6.35} s={0.55} k={1} />)}
    {[-11, -10, 10, 11].map((x) => <MiniStore key={x} x={x} z={4.62} s={0.95} k={1} />)}
  </group>;
  return null;
};
/** weighted stand that grounds a ThingsView placard: pole clamped to its stick, tripod feet on the
 *  pavement. Placard stick spans centreY-0.9 .. centreY (street.tsx), so the pole tops at centreY-0.5. */
const PlacardSupport: React.FC<{x: number; z: number; cy: number}> = ({x, z, cy}) => {
  const top = cy - 0.5;
  return <group position={[x, 0, z]}>{blob([0, 0, 0], 0.26)}
    <Bx m={M('#5a4030')} g={CYL} p={[0, 0.025, 0]} s={[0.2, 0.05, 0.2]} />
    <Bx m={M('#7a5a3a')} g={CYL} p={[0, top / 2, -0.035]} s={[0.028, top, 0.028]} />
    <Bx m={M('#2e2a33')} g={CYL} p={[0, top - 0.06, -0.02]} s={[0.045, 0.09, 0.045]} sh={false} />
    {[0, 2.1, 4.2].map((a) => <Tb key={a} a={[0, 0.3, 0]} b={[Math.cos(a) * 0.3, 0.02, Math.sin(a) * 0.3]} r={0.016} m={M('#5a4030')} />)}
  </group>;
};
const PlacardSupports: React.FC<{f: number; shot: string}> = ({f, shot}) => {
  if (shot === 'growth') return <group>
    {f >= F(T('growth', 'Nine')) && <PlacardSupport x={-2.45} z={5.38} cy={2.55} />}
    {f >= F(T('growth', 'six')) && <PlacardSupport x={2.25} z={5.38} cy={2.8} />}
  </group>;
  if (shot === 'without_him') return <PlacardSupport x={-3.15} z={5.38} cy={2.5} />;
  return null;
};

// =====================================================================
// 3. ANIMATED BITS
// =====================================================================
/** three-arm rotor matching the kit turnstile pose (arms at 0.5 + i*120deg, r 0.47, rails y 0.88/0.45).
 *  On the main turnstile this overlays the kit's static arms with slightly thicker tubes, so at rest it
 *  envelops them exactly and a 120deg spin ends re-aligned; mid-spin the static arms show through as a
 *  second set (kit edit needed to remove them - see ENV-ADDENDUM-B.md). */
const Rotor: React.FC<{angle: number; r?: number}> = ({angle, r = 0.47}) => (
  <group rotation={[0, angle, 0]}>
    <Bx m={M('#8a6a2a', 1.2)} g={CYL} p={[0, 0.68, 0]} s={[0.105, 0.62, 0.105]} />
    {[0.5, 0.5 + 2.094, 0.5 + 4.189].map((a, i) => { const dx = Math.cos(a) * r, dz = Math.sin(a) * r;
      return <group key={i}>
        <Tb a={[0, 0.88, 0]} b={[dx, 0.88, dz]} r={0.024} m={M('#d8dde4', 1.5)} />
        <Tb a={[dx, 0.88, dz]} b={[dx, 0.42, dz]} r={0.02} m={M('#d8dde4', 1.5)} />
        <Tb a={[0, 0.45, 0]} b={[dx, 0.45, dz]} r={0.017} m={M('#d8dde4', 1.5)} />
        <mesh geometry={SPH} material={M('#c8432a')} position={[dx, 0.9, dz]} scale={0.036} /></group>; })}
  </group>
);
const MainTurnstileSpin: React.FC<{f: number}> = ({f}) => {
  // mother pushes beside the post (x 0.24, west side, heading -z): rotor turns -120deg per pass,
  // synced to the ratchet cues ('turnstile' 12.885, without_him 'stores' 53.571).
  const spin = ease(k01(f, F(T('turnstile', 'turnstile')), F(T('turnstile', 'turnstile')) + 27))
    + ease(k01(f, F(T('without_him', 'stores')), F(T('without_him', 'stores')) + 27));
  return <group position={[0.6, 0, 3.2]}><Rotor angle={-2.094 * spin} /></group>;
};
/** rival's copied turnstile inside Smith's (copycats): post west of the farmer's lane x 12.75,
 *  one entry rail west (east side is the crate stack), farmer pushes through on 'copying' 36.507. */
const RivalTurnstile: React.FC<{f: number}> = ({f}) => {
  const spin = ease(k01(f, F(T('copycats', 'copying')) - 2, F(T('copycats', 'copying')) + 24));
  return <group>
    <group position={[12.38, 0, 2.92]}>{blob([0, 0, 0], 0.3)}
      <Bx m={M('#2e2a33')} g={CYL} p={[0, 0.04, 0]} s={[0.17, 0.08, 0.17]} />
      <Bx m={M('#d8dde4', 1.5)} g={CYL} p={[0, 0.48, 0]} s={[0.045, 0.88, 0.045]} />
      <Bx m={M('#d9a83a', 1.2)} g={CYL} p={[0, 0.9, 0]} s={[0.085, 0.14, 0.085]} />
      <mesh geometry={SPH} material={M('#d9a83a', 1.2)} position={[0, 1.0, 0]} scale={0.05} />
      <Rotor angle={2.094 * spin} r={0.42} />
    </group>
    {[2.5, 3.34].map((z) => <group key={z}>
      <Bx m={M('#d8dde4', 1.5)} g={CYL} p={[12.02, 0.46, z]} s={[0.028, 0.92, 0.028]} />
      <Bx m={M('#2e2a33')} g={CYL} p={[12.02, 0.03, z]} s={[0.09, 0.06, 0.09]} sh={false} />
      <mesh geometry={SPH} material={M('#d9a83a', 1.2)} position={[12.02, 0.95, z]} scale={0.04} /></group>)}
    <Tb a={[12.02, 0.9, 2.5]} b={[12.02, 0.9, 3.34]} r={0.02} m={M('#d8dde4', 1.5)} />
    <Tb a={[12.02, 0.5, 2.5]} b={[12.02, 0.5, 3.34]} r={0.013} m={M('#d8dde4', 1.5)} />
  </group>;
};
/** shop doors swing open on memphis 'opened' 11.101. Overlay leaves (thicker than the kit's propped
 *  leaves, same hinges x +-1.17 z 4.1) start closed and land exactly on the kit pose (rotation
 *  sx*-1.35), enveloping the kit leaves; overlay renders only in memphis, kit leaves carry every
 *  other shot. Nobody passes through the doorway during memphis, so closed-then-open is safe. */
const ShopDoors: React.FC<{f: number}> = ({f}) => {
  const t0 = F(T('memphis', 'opened'));
  const open = ease(k01(f, t0 - 1, t0 + 19));
  const settle = f > t0 + 19 ? Math.sin((f - t0 - 19) * 0.55) * 0.025 * Math.exp(-(f - t0 - 19) / 9) : 0;
  return <group>{[-1, 1].map((sx) => (
    <group key={sx} position={[sx * 1.17, 0, 4.1]} rotation={[0, sx * (-1.35 * open + settle), 0]}>
      <Bx m={M('#234639')} p={[-sx * 0.58, 1.3, 0]} s={[1.16, 2.6, 0.08]} />
      <Bx m={M('#2e5a4a')} p={[-sx * 0.58, 0.32, 0.045]} s={[0.94, 0.5, 0.02]} sh={false} />
      <Bx m={M('#2e5a4a')} p={[-sx * 0.58, 0.32, -0.045]} s={[0.94, 0.5, 0.02]} sh={false} />
      <Bx m={glassMat()} g={PLANE} p={[-sx * 0.58, 1.62, 0.048]} s={[0.88, 1.62, 1]} sh={false} />
      <Bx m={glassMat()} g={PLANE} p={[-sx * 0.58, 1.62, -0.048]} s={[0.88, 1.62, 1]} r={[0, Math.PI, 0]} sh={false} />
      <Bx m={M('#d9a83a', 1.2)} p={[-sx * 0.58, 0.62, 0.05]} s={[0.98, 0.07, 0.02]} sh={false} />
      <Tb a={[-sx * 0.14, 0.92, 0.1]} b={[-sx * 0.14, 1.38, 0.1]} r={0.017} m={M('#d9a83a', 1.2)} />
      {sx > 0 && <Bx m={signMat('OPEN', '#b2391f', '#f6e7b4')} g={PLANE} p={[-0.58, 1.95, 0.055]} s={[0.5, 0.25, 1]} sh={false} />}
    </group>))}
  </group>;
};
/** roller shutter slams down over Smith's ground floor on underdog 'fail' 8.811 (facade x 9.6..14.4
 *  z 4.12, no awning on this unit; shutter plane z 4.32, behind the CLOSED placard at z 4.72). */
const RollerShutter: React.FC<{f: number}> = ({f}) => {
  const t0 = F(T('underdog', 'fail')), t = k01(f, t0 - 1, t0 + 8), k = Math.min(1, t * t * 1.03);
  const bounce = f > t0 + 8 && f < t0 + 22 ? Math.abs(Math.sin((f - t0 - 8) * 0.7)) * 0.025 * (1 - (f - t0 - 8) / 14) : 0;
  const top = 2.92, slatH = 2.86 / 14;
  return <group>
    <Bx m={M('#4a5a54')} g={CYL} p={[12, 3.02, 4.34]} s={[0.15, 4.45, 0.15]} r={[0, 0, Math.PI / 2]} />
    {[9.8, 14.2].map((x) => <group key={x}>
      <Bx m={M('#3a4a44')} p={[x, 1.48, 4.32]} s={[0.09, 2.96, 0.07]} />
      <Bx m={M('#2e2a33')} g={CYL} p={[x, 3.02, 4.34]} s={[0.17, 0.06, 0.17]} r={[0, 0, Math.PI / 2]} /></group>)}
    {Array.from({length: 14}, (_, i) => { const vis = cl(k * 14 - i); if (vis <= 0.01) return null;
      return <Bx key={i} m={M(i % 2 ? '#7a8a84' : '#687a72')} p={[12, top - (i + vis / 2) * slatH, 4.32]}
        s={[4.32, slatH * vis - 0.012, 0.04]} />; })}
    {k > 0.02 && <Bx m={M('#3a4a44')} p={[12, top - 2.86 * k + bounce, 4.34]} s={[4.36, 0.1, 0.07]} />}
    {k > 0.9 && <Bx m={signMat('CLOSED', '#5a3a2a', '#f2e3c0')} g={PLANE} p={[12, 1.55, 4.355]} s={[1.5, 0.38, 1]} sh={false} />}
  </group>;
};
/** receipt curls out of the brass register (top slot -2.6,1.54,1.5) toward the customer. */
const Receipt: React.FC<{f: number; t0: number}> = ({f, t0}) => {
  const k = ease(k01(f, t0, t0 + 17)); if (k <= 0.01) return null;
  const P0: V3 = [-2.6, 1.54, 1.5], P1: V3 = [-2.6, 1.8, 1.6], P2: V3 = [-2.6, 1.3, 2.0];
  const pt = (u: number): V3 => [P0[0], (1 - u) * (1 - u) * P0[1] + 2 * (1 - u) * u * P1[1] + u * u * P2[1],
    (1 - u) * (1 - u) * P0[2] + 2 * (1 - u) * u * P1[2] + u * u * P2[2]];
  return <group>{Array.from({length: 10}, (_, i) => { const u0 = i / 10, u1 = Math.min(k, (i + 1) / 10);
    if (u1 <= u0 + 0.001) return null;
    const a = pt(u0), b = pt(u1), dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dy, dz) + 0.004;
    return <mesh key={i} geometry={BOX} material={receiptMat()}
      position={[-2.6 + Math.sin(f * 0.4 + i * 1.3) * 0.004 * k, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]}
      rotation={[Math.atan2(dz, dy), 0, 0]} scale={[0.17, len, 0.005]} castShadow />; })}
  </group>;
};
const Tin: React.FC<{p: V3; r?: V3; s?: number}> = ({p, r, s = 1}) => (
  <group position={p} rotation={r} scale={s}>
    <Bx m={tinMat('PEAS', '#b2391f')} g={CYL} p={[0, 0, 0]} s={[0.055, 0.14, 0.055]} />
    <Bx m={M('#c9d1da', 1.2)} g={CYL} p={[0, 0.073, 0]} s={[0.057, 0.012, 0.057]} sh={false} />
    <Bx m={M('#c9d1da', 1.2)} g={CYL} p={[0, -0.073, 0]} s={[0.057, 0.012, 0.057]} sh={false} />
  </group>
);
/** refuse: clerk stocks the tin onto the east gondola shelf, thud on 'stocked' 17.847; it stays
 *  there through theft (continuity). Shelf board top y ~1.16 at x 1.15..1.51, z -5.0. */
const StockedTin: React.FC<{f: number}> = ({f}) => {
  const t0 = F(T('refuse', 'stocked')), k = ease(k01(f, t0 - 5, t0));
  const settle = f > t0 ? Math.sin(Math.min(1, (f - t0) / 7) * Math.PI) * 0.012 : 0;
  const p: V3 = [0.98 + 0.26 * k, 1.3 - 0.07 * k + Math.sin(k * Math.PI) * 0.05 - settle, -5.0];
  return <Tin p={p} r={[0, 0.4, (1 - k) * 0.35]} />;
};
/** theft: the extra tin drops into mother's basket on 'extras' 30.185 (she is at 0.55,-3.78). */
const ExtraTin: React.FC<{f: number}> = ({f}) => {
  const t0 = F(T('theft', 'extras')); if (f < t0 - 2 || f > t0 + 20) return null;
  const k = ease(k01(f, t0, t0 + 11));
  const p: V3 = [0.92 - 0.22 * k, 1.34 - 0.32 * k * k + Math.sin(k * Math.PI) * 0.06, -3.78 + 0.16 * k];
  return <Tin p={p} r={[k * 1.2, 0.3, k * 0.8]} s={1 - 0.55 * cl((k - 0.75) / 0.25)} />;
};
/** oldworld: cracker barrel BEHIND Smith's counter (clerk 11.55,-0.08; counter z 0.33..0.98;
 *  ladder x 10.75, stool 12.55) with a scoop that dips on 'fetched' 4.323. Oldworld only, so the
 *  bank redress (twist/crash) never inherits it. */
const ScoopBarrel: React.FC<{f: number}> = ({f}) => {
  const t0 = F(T('oldworld', 'fetched'));
  const dip = ease(k01(f, t0, t0 + 7)) * (1 - ease(k01(f, t0 + 13, t0 + 21)));
  return <group position={[11.24, 0, -0.58]}>{blob([0, 0, 0], 0.32)}
    <Bx m={M('#a8743a')} g={CYL} p={[0, 0.29, 0]} s={[0.26, 0.58, 0.26]} />
    {[0.11, 0.47].map((y) => <Bx key={y} m={M('#2e2a33')} g={CYL} p={[0, y, 0]} s={[0.272, 0.035, 0.272]} sh={false} />)}
    <Bx m={M('#e8d8ae')} g={CYL} p={[0, 0.585, 0]} s={[0.235, 0.025, 0.235]} sh={false} />
    {Array.from({length: 7}, (_, i) => { const a = i * 2.39;
      return <Bx key={i} m={M('#d9a860')} g={CYL} p={[Math.cos(a) * 0.13, 0.61 + (i % 3) * 0.012, Math.sin(a) * 0.13]}
        s={[0.045, 0.014, 0.045]} r={[(i % 3 - 1) * 0.25, 0, (i % 2) * 0.3]} sh={false} />; })}
    <group position={[0.1 - 0.06 * dip, 0.74 - 0.15 * dip, 0.08]} rotation={[0, 0, -0.45 - 0.5 * dip]}>
      <Tb a={[0, 0, 0]} b={[0.3, 0.16, 0]} r={0.016} m={M('#8a6a3a')} />
      <mesh geometry={SPH} material={M('#c9d1da', 1.2)} position={[-0.05, -0.02, 0]} scale={[0.09, 0.05, 0.09]} castShadow />
      {dip > 0.4 && <Bx m={M('#d9a860')} g={CYL} p={[-0.05, 0.03, 0]} s={[0.045, 0.014, 0.045]} sh={false} />}
    </group>
  </group>;
};

// ---------- entry point: one JSX line in set.tsx ----------
export const PropsB: React.FC<{f: number}> = ({f}) => {
  const shot = shotAt(f).name;
  return <group>
    <MainTurnstileSpin f={f} />
    {shot === 'brassband' && <BrassBand f={f} />}
    <StorePops f={f} shot={shot} />
    <PlacardSupports f={f} shot={shot} />
    {shot === 'copycats' && <RivalTurnstile f={f} />}
    {shot === 'memphis' && <ShopDoors f={f} />}
    {shot === 'underdog' && <RollerShutter f={f} />}
    {shot === 'refuse' && <><Receipt f={f} t0={F(T('refuse', 'credit'))} /><StockedTin f={f} /></>}
    {shot === 'theft' && <><Tin p={[1.24, 1.23, -5.0]} r={[0, 0.4, 0]} /><ExtraTin f={f} /></>}
    {/* punchline receipt is covered by Agent 12's Modern scanner overlay in set.tsx - not duplicated here */}
    {shot === 'oldworld' && <ScoopBarrel f={f} />}
  </group>;
};
