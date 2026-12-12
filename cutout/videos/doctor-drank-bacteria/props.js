// Sets and props for "The Doctor Who Drank Bacteria" — flat card characters in detailed code-built 3D rooms.
// Units are metres; a card is 1.75 m tall and stands near the origin, camera looks toward -z.
import * as THREE from 'three';
import { contactShadow, glow, makePoster, merge, paintedTexture, PALETTE, rng, roundedBox } from 'cutout';

const L = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
const sh = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; return m; };
const box = (w, h, d, color, x = 0, y = 0, z = 0, o = {}) =>
  sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(x, y, z), L(color, o)));
const cyl = (rt, rb, h, color, x = 0, y = 0, z = 0, seg = 18, o = {}) =>
  sh(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z), L(color, o)));
const sph = (r, color, x = 0, y = 0, z = 0, o = {}) =>
  sh(new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14).translate(x, y, z), L(color, o)));

export const GREEN = '#57c93a';

/** Interior shell: saturated panelled walls, tiled floor, ceiling lights, one shadow key light. */
export function room(world, { wall = '#0e7c86', floor = '#e8b06a', accent = '#ffd23f', variant = 'lab' } = {}) {
  const s = world.scene; world.grade = 'interior';
  s.add(new THREE.HemisphereLight('#eaf4ff', '#40302a', 1.05));
  const key = new THREE.DirectionalLight('#fff1dc', 2.6);
  key.position.set(-4.5, 7.5, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02;
  key.userData.dir = key.position.clone().normalize();
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  s.add(key, key.target); world.sun = key;

  const wallTex = paintedTexture(`ddb-wall-${wall}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = wall; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let x = 0; x < w; x += 64) ctx.fillRect(x, 0, 4, h);
    ctx.fillRect(0, h * 0.62, w, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    for (let x = 6; x < w; x += 64) ctx.fillRect(x, 0, 3, h);
    ctx.fillStyle = accent; ctx.fillRect(0, h * 0.62 - 10, w, 6);
  });
  wallTex.repeat.set(5, 2);
  const floorTex = paintedTexture(`ddb-floor-${floor}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = floor; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(90,50,20,0.35)'; ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, w, h); ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
    const R = rng(7); ctx.fillStyle = 'rgba(255,255,255,0.10)';
    for (let i = 0; i < 40; i++) ctx.fillRect(R() * w, R() * h, 8, 3);
  });
  floorTex.repeat.set(6, 6);
  const wallMat = L('#ffffff', { map: wallTex });
  const floorMesh = sh(new THREE.Mesh(new THREE.BoxGeometry(16, 0.2, 13).translate(0, -0.1, 0.5),
    L('#ffffff', { map: floorTex })), false);
  s.add(floorMesh);
  s.add(sh(new THREE.Mesh(new THREE.BoxGeometry(16, 5.2, 0.25).translate(0, 2.6, -3.4), wallMat), false));
  s.add(sh(new THREE.Mesh(new THREE.BoxGeometry(0.25, 5.2, 13).translate(-5.2, 2.6, 0.5), wallMat), false));
  s.add(sh(new THREE.Mesh(new THREE.BoxGeometry(0.25, 5.2, 13).translate(5.2, 2.6, 0.5), wallMat), false));
  s.add(sh(new THREE.Mesh(new THREE.BoxGeometry(16, 0.2, 13).translate(0, 5.1, 0.5), L('#f4ead8')), false));
  for (const x of [-3, 0, 3]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.7).translate(x, 4.95, -0.6),
      glow(L('#ffffff', { emissive: '#fff3d0', emissiveIntensity: 1.5 }), 0.5));
    s.add(panel);
  }
  if (variant === 'lab') dressLab(s);
  if (variant === 'lecture') dressLecture(s);
  if (variant === 'ward') dressWard(s);
  if (variant === 'nobel') dressNobel(s);
  return { key };
}

function shelfBottles(s, x0, y, z, n, seed) {
  const R = rng(seed), cols = ['#57c93a', '#2fb7d8', '#ff8a3d', '#e84a8a', '#ffd23f', '#7a4ae0', '#e8f4ff'];
  const bodies = [], caps = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + i * 0.34, h = 0.34 + R() * 0.3, r = 0.09 + R() * 0.05;
    bodies.push(new THREE.CylinderGeometry(r, r * 1.08, h, 12).translate(x, y + h / 2, z));
    caps.push(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.09, 10).translate(x, y + h + 0.045, z));
  }
  // one merged mesh per colour band keeps draw calls low while bottles stay colourful
  const per = Math.ceil(n / cols.length);
  cols.forEach((c, k) => {
    const part = bodies.slice(k * per, (k + 1) * per);
    if (part.length) s.add(sh(new THREE.Mesh(merge(part), L(c, { emissive: c, emissiveIntensity: 0.14 }))));
  });
  s.add(sh(new THREE.Mesh(merge(caps), L('#22303c'))));
}

function dressLab(s) {
  // back bench run with cabinets, shelves of culture bottles, fridge with the joke badge, incubator glow
  const g = new THREE.Group(); s.add(g);
  g.add(box(8.6, 0.14, 1.15, '#e9e2d2', 0, 0.98, -2.75));
  g.add(box(8.4, 0.92, 1.0, '#175f6b', 0, 0.47, -2.8));
  for (let i = 0; i < 6; i++) {
    g.add(box(1.18, 0.68, 0.05, i % 2 ? '#1d7484' : '#14525d', -3.5 + i * 1.4, 0.5, -2.28));
    g.add(box(0.4, 0.05, 0.06, '#ffd23f', -3.5 + i * 1.4, 0.78, -2.24));
  }
  for (const y of [2.15, 3.05]) {
    g.add(box(5.6, 0.09, 0.55, '#8a5a34', -1.4, y, -3.05));
    shelfBottles(g, -4.0, y + 0.05, -3.05, 15, y * 10);
  }
  // fridge
  const fridge = new THREE.Group(); fridge.position.set(3.55, 0, -2.8); g.add(fridge);
  fridge.add(sh(new THREE.Mesh(roundedBox(1.35, 2.7, 0.95, 0.07).translate(0, 1.35, 0), L('#dfe9ee'))));
  fridge.add(box(1.2, 0.05, 0.04, '#9fb4c0', 0, 1.95, 0.5));
  fridge.add(box(0.06, 0.7, 0.06, '#5a707c', -0.52, 1.55, 0.52));
  const badge = makePoster({ lines: [['CULTURES', '#c81e1e', 92], ['DO NOT', '#1a1a1f', 92], ['DRINK!', '#c81e1e', 110]], bg: '#fff6e0', w: 0.95, h: 0.95, post: false, key: 'ddb-fridge' });
  badge.position.set(0.05, 2.25, 0.52); fridge.add(badge);
  // glowing incubator + flasks on the bench
  const inc = new THREE.Group(); inc.position.set(-3.4, 1.05, -2.8); g.add(inc);
  inc.add(box(1.15, 0.95, 0.8, '#2a3442', 0, 0.48, 0));
  inc.add(new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.68, 0.04).translate(0, 0.5, 0.42),
    glow(L('#ffb02e', { emissive: '#ff9a1e', emissiveIntensity: 1.1 }), 0.55)));
  for (let i = 0; i < 5; i++) {
    const x = -1.9 + i * 0.95;
    g.add(cyl(0.07, 0.17, 0.42, i % 2 ? '#57c93a' : '#2fb7d8', x, 1.27, -2.85, 14,
      { emissive: i % 2 ? '#57c93a' : '#2fb7d8', emissiveIntensity: 0.25, transparent: true, opacity: 0.88 }));
    g.add(cyl(0.055, 0.055, 0.2, '#e8f4ff', x, 1.56, -2.85, 10, { transparent: true, opacity: 0.55 }));
  }
  // wall clock + poster
  const clockTex = paintedTexture('ddb-clock', 128, 128, (ctx) => {
    ctx.fillStyle = '#fff8ea'; ctx.beginPath(); ctx.arc(64, 64, 58, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1a1a1f'; ctx.lineWidth = 8; ctx.stroke(); ctx.lineCap = 'round'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(64, 26); ctx.moveTo(64, 64); ctx.lineTo(94, 78); ctx.stroke();
  }, { repeat: false });
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28).translate(2.2, 3.9, -3.26), L('#ffffff', { map: clockTex }));
  g.add(clock);
}

function dressLecture(s) {
  const g = new THREE.Group(); s.add(g);
  // chalkboard
  const boardTex = paintedTexture('ddb-chalk', 1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#1e4d3a'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 4; ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.fillStyle = '#f4fff8'; ctx.textAlign = 'center';
    ctx.font = '900 92px Montserrat, sans-serif'; ctx.fillText('ULCERS = STRESS + ACID', w / 2, 150);
    ctx.font = '900 120px Montserrat, sans-serif'; ctx.fillStyle = '#ffd23f'; ctx.fillText('NO BUGS!', w / 2, 310);
    ctx.strokeStyle = '#ff5a4e'; ctx.lineWidth = 16; ctx.beginPath();
    ctx.arc(w / 2, 400, 52, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w / 2 - 38, 438); ctx.lineTo(w / 2 + 38, 362); ctx.stroke();
    ctx.strokeStyle = '#57c93a'; ctx.lineWidth = 13; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i <= 40; i++) { const x = w / 2 - 40 + i * 2, y = 400 + Math.sin(i * 0.55) * 20; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
  }, { repeat: false });
  g.add(box(6.4, 3.1, 0.14, '#8a5a34', 0, 2.75, -3.28));
  g.add(new THREE.Mesh(new THREE.PlaneGeometry(6.0, 2.75).translate(0, 2.75, -3.19), L('#ffffff', { map: boardTex })));
  g.add(box(6.2, 0.09, 0.22, '#a8743f', 0, 1.16, -3.14));
  // audience head banks left/right (merged silhouettes)
  for (const side of [-1, 1]) {
    const heads = [], shoulders = [];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) {
      const x = side * (2.6 + i * 0.62), y = 0.55 + r * 0.52, z = 1.9 - r * 0.75;
      heads.push(new THREE.SphereGeometry(0.21, 14, 10).scale(1, 1.08, 0.9).translate(x, y + 0.42, z));
      shoulders.push(roundedBox(0.52, 0.42, 0.3, 0.12).translate(x, y, z));
    }
    g.add(sh(new THREE.Mesh(merge(heads), L('#f2e3ce'))));
    g.add(sh(new THREE.Mesh(merge(shoulders), L(side < 0 ? '#34479a' : '#7a2f5e'))));
    g.add(box(2.9, 0.16, 2.6, '#5a3a24', side * 3.5, 0.22, 1.15));
  }
}

function dressWard(s) {
  const g = new THREE.Group(); s.add(g);
  const cross = makePoster({ lines: [['+', '#e02424', 300]], bg: '#ffffff', w: 0.85, h: 0.85, post: false, key: 'ddb-cross' });
  cross.position.set(-3.1, 3.55, -3.24); g.add(cross);
  // privacy curtain rail + curtain folds
  g.add(cyl(0.035, 0.035, 5.6, '#9fb4c0', 0, 3.55, -1.55, 10).rotateZ(Math.PI / 2));
  const folds = [];
  for (let i = 0; i < 16; i++) folds.push(new THREE.BoxGeometry(0.16, 2.5, 0.06).translate(2.35 + i * 0.17, 2.28, -1.55 + (i % 2) * 0.09));
  g.add(sh(new THREE.Mesh(merge(folds), L('#3fb7a8', { side: THREE.DoubleSide }))));
  // heartbeat monitor
  const mon = new THREE.Group(); mon.position.set(-2.9, 0, -2.2); g.add(mon);
  mon.add(cyl(0.05, 0.05, 1.7, '#5a707c', 0, 0.85, 0, 10));
  mon.add(box(1.15, 0.85, 0.16, '#22303c', 0, 1.95, 0));
  const ecgTex = paintedTexture('ddb-ecg', 512, 384, (ctx, w, h) => {
    ctx.fillStyle = '#06180e'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(60,255,150,0.25)'; ctx.lineWidth = 2;
    for (let x = 0; x < w; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    ctx.strokeStyle = '#3aff8a'; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.beginPath();
    const pts = [[0, 210], [90, 210], [120, 160], [150, 250], [180, 70], [215, 280], [245, 210], [340, 210], [370, 160], [400, 250], [430, 70], [465, 280], [495, 210], [512, 210]];
    pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    ctx.fillStyle = '#3aff8a'; ctx.font = '900 54px Montserrat, sans-serif'; ctx.fillText('72', 26, 74);
  }, { repeat: false });
  mon.add(new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.72).translate(0, 1.95, 0.09),
    glow(L('#ffffff', { map: ecgTex, emissive: '#ffffff', emissiveMap: ecgTex, emissiveIntensity: 0.55 }), 0.4)));
  // IV stand
  const iv = new THREE.Group(); iv.position.set(2.75, 0, -1.9); g.add(iv);
  iv.add(cyl(0.035, 0.035, 2.5, '#9fb4c0', 0, 1.25, 0, 10));
  iv.add(cyl(0.3, 0.34, 0.07, '#5a707c', 0, 0.04, 0, 14));
  iv.add(sh(new THREE.Mesh(roundedBox(0.34, 0.52, 0.1, 0.05).translate(0.22, 2.15, 0),
    L('#bfe8ff', { transparent: true, opacity: 0.75, emissive: '#7ac8ff', emissiveIntensity: 0.25 }))));
  iv.add(cyl(0.012, 0.012, 1.15, '#e8f4ff', 0.22, 1.32, 0, 6, { transparent: true, opacity: 0.8 }));
}

function dressNobel(s) {
  const g = new THREE.Group(); s.add(g);
  // stage platform + steps (cards stand at y=0.55)
  g.add(box(9.5, 0.55, 4.6, '#7a1f2e', 0, 0.275, -1.5));
  g.add(box(9.5, 0.1, 0.35, '#ffd23f', 0, 0.5, 0.82));
  g.add(box(2.4, 0.28, 0.8, '#8e2436', 0, 0.14, 1.15));
  // red curtain banks + valance
  for (const side of [-1, 1]) {
    const folds = [];
    for (let i = 0; i < 9; i++) folds.push(new THREE.BoxGeometry(0.3, 5.0, 0.22).translate(side * (4.15 + i * 0.24), 2.5, -2.9 + (i % 2) * 0.14));
    g.add(sh(new THREE.Mesh(merge(folds), L('#a31621', { side: THREE.DoubleSide }))));
  }
  const val = [];
  for (let i = 0; i < 22; i++) val.push(new THREE.SphereGeometry(0.34, 12, 8).scale(1, 0.72, 0.6).translate(-4.6 + i * 0.44, 4.72, -2.85));
  g.add(sh(new THREE.Mesh(merge(val), L('#c81e2e'))));
  // spotlight cones (geometry only, additive)
  for (const x of [-2.6, 2.6]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.5, 5.4, 24, 1, true).translate(0, -2.7, 0),
      new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }));
    cone.position.set(x * 0.55, 5.0, 1.6); cone.rotation.z = x > 0 ? 0.34 : -0.34; cone.rotation.x = -0.32;
    cone.renderOrder = 4; g.add(cone);
    g.add(sph(0.16, '#ffe9a8', x * 0.55, 5.0, 1.6, { emissive: '#ffd23f', emissiveIntensity: 1.4 }));
  }
  // audience silhouettes in front
  const heads = [], shoulders = [];
  for (let i = 0; i < 9; i++) {
    const x = -3.6 + i * 0.9;
    heads.push(new THREE.SphereGeometry(0.24, 14, 10).scale(1, 1.08, 0.9).translate(x, 0.62, 2.7));
    shoulders.push(roundedBox(0.62, 0.5, 0.34, 0.14).translate(x, 0.22, 2.75));
  }
  g.add(sh(new THREE.Mesh(merge(heads), L('#e8d5bc'))));
  g.add(sh(new THREE.Mesh(merge(shoulders), L('#22304f'))));
}

/** Bench / desk the cards stand behind. Top at y=0.98. */
export function bench({ w = 4.6, color = '#175f6b', top = '#e9e2d2' } = {}) {
  const g = new THREE.Group();
  g.add(box(w, 0.14, 1.1, top, 0, 0.98, 0));
  g.add(box(w - 0.25, 0.92, 0.95, color, 0, 0.47, -0.03));
  for (let i = 0; i < 3; i++) g.add(box(w / 3 - 0.35, 0.62, 0.05, '#ffffff', -w / 3 + i * (w / 3), 0.5, 0.46, { transparent: true, opacity: 0.14 }));
  const cs = contactShadow(w + 0.8, 1.9, { strength: 0.4 }); cs.position.y = 0.01; g.add(cs);
  return g;
}

export function bed() {
  const g = new THREE.Group();
  g.add(box(2.9, 0.22, 1.35, '#dfe9ee', 0, 0.72, 0));
  g.add(box(2.95, 0.34, 1.4, '#2f6fe0', 0.25, 0.82, 0));
  g.add(sh(new THREE.Mesh(roundedBox(0.75, 0.2, 1.05, 0.09).translate(-1.0, 0.95, 0), L('#ffffff'))));
  g.add(box(0.14, 1.25, 1.4, '#9fb4c0', -1.52, 0.85, 0));
  g.add(box(0.14, 0.8, 1.4, '#9fb4c0', 1.52, 0.62, 0));
  for (const [x, z] of [[-1.3, 0.55], [1.3, 0.55], [-1.3, -0.55], [1.3, -0.55]])
    g.add(cyl(0.045, 0.045, 0.62, '#5a707c', x, 0.31, z, 10));
  const cs = contactShadow(3.6, 2.0, { strength: 0.4 }); cs.position.y = 0.01; g.add(cs);
  return g;
}

/** Spiral H. pylori: helical tube body + flagella + angry eyes. Origin at centre, ~1 unit long. */
export function bacterium({ color = GREEN, scale = 1 } = {}) {
  const g = new THREE.Group(); g.name = 'bacterium';
  const pts = [];
  for (let i = 0; i <= 60; i++) {
    const u = i / 60, a = u * Math.PI * 5.2;
    pts.push(new THREE.Vector3((u - 0.5) * 1.0, Math.sin(a) * 0.16, Math.cos(a) * 0.16));
  }
  const body = sh(new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.115, 10),
    L(color, { emissive: color, emissiveIntensity: 0.28 })));
  g.add(body);
  const flag = [];
  for (let k = 0; k < 5; k++) {
    const fp = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      fp.push(new THREE.Vector3(-0.5 - u * 0.55, Math.sin(u * 9 + k * 1.3) * 0.1 + (k - 2) * 0.05, Math.cos(u * 9 + k * 1.3) * 0.1));
    }
    flag.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fp), 24, 0.022, 6));
  }
  g.add(sh(new THREE.Mesh(merge(flag), L('#1d5c10', { emissive: '#2f8f1e', emissiveIntensity: 0.3 }))));
  // angry eyes near the head end
  for (const dy of [0.09, -0.09]) {
    g.add(sph(0.075, '#ffffff', 0.44, dy + 0.1, 0.13));
    g.add(sph(0.036, '#14161c', 0.47, dy + 0.1, 0.2));
    const brow = box(0.16, 0.035, 0.03, '#14161c', 0.45, dy + 0.21, 0.19);
    brow.rotation.z = dy > 0 ? -0.55 : 0.55; g.add(brow);
  }
  g.scale.setScalar(scale);
  g.userData.swim = (t, phase = 0) => {
    g.rotation.x = Math.sin(t * 2.6 + phase) * 0.35;
    g.rotation.z = Math.sin(t * 1.9 + phase * 2) * 0.22;
  };
  return g;
}

/** The hero beaker of green bacteria soup. Origin at grip (bottom centre); setLevel(0..1). */
export function beaker({ level = 0.85 } = {}) {
  const g = new THREE.Group(); g.name = 'beaker';
  const liquid = cyl(0.145, 0.125, 0.34, GREEN, 0, 0.19, 0, 22,
    { emissive: '#3fae24', emissiveIntensity: 0.55, transparent: true, opacity: 0.94 });
  liquid.renderOrder = 1; g.add(liquid);
  const surface = cyl(0.148, 0.148, 0.02, '#8fe86a', 0, 0.36, 0, 22,
    { emissive: '#6ad84a', emissiveIntensity: 0.7 });
  surface.renderOrder = 1; g.add(surface);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.14, 0.44, 24, 1, true).translate(0, 0.22, 0),
    new THREE.MeshLambertMaterial({ color: '#dff4ff', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
  glass.renderOrder = 3; g.add(glass);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.014, 8, 28).rotateX(Math.PI / 2).translate(0, 0.44, 0),
    L('#eaf8ff', { transparent: true, opacity: 0.8 }));
  rim.renderOrder = 3; g.add(rim);
  g.add(cyl(0.145, 0.15, 0.035, '#cfe8f2', 0, 0.018, 0, 22, { transparent: true, opacity: 0.85 }));
  const label = makePoster({ lines: [['H. PYLORI', '#14520c', 96], ['LIVE!', '#c81e1e', 110]], bg: '#fff6e0', w: 0.27, h: 0.2, post: false, key: 'ddb-beaker-label' });
  label.position.set(0, 0.2, 0.165); label.renderOrder = 2; g.add(label);
  const bugs = [];
  for (let i = 0; i < 3; i++) {
    const b = bacterium({ scale: 0.16 });
    b.position.set((i - 1) * 0.06, 0.14 + i * 0.09, 0.03);
    b.rotation.y = i * 2.1; g.add(b); bugs.push(b);
  }
  g.userData.setLevel = (k) => {
    const kk = Math.max(0.02, Math.min(1, k));
    liquid.scale.y = kk; liquid.position.y = 0.02 + 0.17 * kk;
    surface.position.y = 0.03 + 0.33 * kk;
    bugs.forEach((b, i) => { b.visible = kk > 0.25 + i * 0.2; });
  };
  g.userData.setLevel(level);
  g.userData.bugs = bugs;
  g.userData.grips = [[-0.15, 0.1], [0.15, 0.1]];
  return g;
}

/** Giant STRESS stamp (taunt object). Origin at grip on the handle. */
export function stamp() {
  const g = new THREE.Group(); g.name = 'stamp';
  g.add(sh(new THREE.Mesh(roundedBox(0.62, 0.16, 0.4, 0.04).translate(0, -0.34, 0), L('#8a4f2c'))));
  g.add(box(0.56, 0.07, 0.34, '#c81e1e', 0, -0.455, 0));
  g.add(cyl(0.07, 0.1, 0.3, '#a8643a', 0, -0.12, 0, 14));
  g.add(sph(0.13, '#c81e1e', 0, 0.08, 0, { emissive: '#8e0f0f', emissiveIntensity: 0.3 }));
  const face = makePoster({ lines: [['STRESS!', '#ffffff', 150]], bg: '#c81e1e', w: 0.58, h: 0.34, post: false, key: 'ddb-stamp-face' });
  face.position.set(0, -0.34, 0.215); g.add(face);
  g.userData.grips = [[0, 0.05]];
  return g;
}

export function pillBottle({ label = 'ANTIBIOTICS', color = '#ff8a3d' } = {}) {
  const g = new THREE.Group(); g.name = 'pill-bottle';
  g.add(cyl(0.14, 0.15, 0.42, color, 0, 0.21, 0, 20, { emissive: color, emissiveIntensity: 0.18 }));
  g.add(cyl(0.145, 0.145, 0.1, '#ffffff', 0, 0.47, 0, 20));
  const lab = makePoster({ lines: [[label, '#1a1a1f', label.length > 9 ? 74 : 96]], bg: '#fff6e0', w: 0.26, h: 0.17, post: false, key: `ddb-pill-${label}` });
  lab.position.set(0, 0.22, 0.155); g.add(lab);
  g.userData.grips = [[-0.13, 0.12], [0.13, 0.12]];
  return g;
}

export function capsulePill(colorA = '#ff5a4e', colorB = '#ffffff') {
  const g = new THREE.Group();
  const a = sh(new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.09, 6, 12).rotateZ(Math.PI / 2).translate(-0.045, 0, 0), L(colorA)));
  const b = sh(new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.09, 6, 12).rotateZ(Math.PI / 2).translate(0.045, 0, 0), L(colorB)));
  g.add(a, b);
  return g;
}

export function microscope() {
  const g = new THREE.Group(); g.name = 'microscope';
  g.add(box(0.55, 0.09, 0.4, '#22303c', 0, 0.045, 0));
  g.add(box(0.5, 0.05, 0.36, '#34465a', 0, 0.42, 0.02));
  const tube = cyl(0.075, 0.09, 0.62, '#c8d4dc', 0, 0.82, -0.05, 16);
  tube.rotation.x = 0.42; g.add(tube);
  const eye = cyl(0.055, 0.055, 0.14, '#22303c', 0, 1.08, -0.18, 14); eye.rotation.x = 0.42; g.add(eye);
  g.add(cyl(0.11, 0.13, 0.14, '#ffd23f', 0, 0.56, 0.08, 16));
  const arm = box(0.11, 0.85, 0.14, '#22303c', 0, 0.55, -0.24); arm.rotation.x = -0.18; g.add(arm);
  g.add(sph(0.09, '#22303c', 0.17, 0.62, -0.2));
  g.add(sph(0.09, '#22303c', -0.17, 0.62, -0.2));
  // slide with green specimen + glowing mirror
  g.add(box(0.34, 0.02, 0.16, '#eaf8ff', 0, 0.46, 0.05, { transparent: true, opacity: 0.85 }));
  g.add(cyl(0.05, 0.05, 0.025, GREEN, 0, 0.48, 0.05, 14, { emissive: GREEN, emissiveIntensity: 0.8 }));
  g.add(new THREE.Mesh(new THREE.CircleGeometry(0.11, 20).rotateX(-0.7).translate(0, 0.22, 0.1),
    glow(L('#fff3d0', { emissive: '#ffe9a8', emissiveIntensity: 1.2 }), 0.5)));
  return g;
}

export function petri() {
  const g = new THREE.Group(); g.name = 'petri';
  const agarTex = paintedTexture('ddb-agar', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f2d98a'; ctx.fillRect(0, 0, w, h);
    const R = rng(31);
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = i % 3 ? 'rgba(87,201,58,0.85)' : 'rgba(31,120,20,0.9)';
      ctx.beginPath(); ctx.arc(R() * w, R() * h, 3 + R() * 9, 0, Math.PI * 2); ctx.fill();
    }
  }, { repeat: false });
  g.add(cyl(0.34, 0.36, 0.07, '#eaf8ff', 0, 0.035, 0, 28, { transparent: true, opacity: 0.5 }));
  const agar = new THREE.Mesh(new THREE.CircleGeometry(0.325, 28).rotateX(-Math.PI / 2).translate(0, 0.065, 0),
    L('#ffffff', { map: agarTex, emissive: '#ffffff', emissiveMap: agarTex, emissiveIntensity: 0.3 }));
  g.add(agar);
  const lid = cyl(0.36, 0.37, 0.05, '#dff4ff', 0.42, 0.1, -0.18, 28, { transparent: true, opacity: 0.4 });
  lid.rotation.z = 0.5; g.add(lid);
  g.userData.grips = [[-0.3, 0.03], [0.3, 0.03]];
  return g;
}

export function medal() {
  const g = new THREE.Group(); g.name = 'medal';
  // ribbon from origin (grip at top) down to the gold disc
  const ribTex = paintedTexture('ddb-ribbon', 128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#1f4fd8'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(w * 0.38, 0, w * 0.24, h);
  }, { repeat: false });
  const rib = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.52).translate(0, -0.26, 0),
    L('#ffffff', { map: ribTex, side: THREE.DoubleSide }));
  rib.castShadow = true; g.add(rib);
  const faceTex = paintedTexture('ddb-medal', 256, 256, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(100, 90, 20, 128, 128, 130);
    grad.addColorStop(0, '#ffe98a'); grad.addColorStop(1, '#d8a23a');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(128, 128, 126, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a5f10'; ctx.lineWidth = 8; ctx.stroke();
    ctx.fillStyle = '#8a5f10'; ctx.textAlign = 'center';
    ctx.font = '900 52px Montserrat, sans-serif'; ctx.fillText('NOBEL', 128, 118);
    ctx.font = '900 44px Montserrat, sans-serif'; ctx.fillText('2005', 128, 172);
    ctx.beginPath(); ctx.arc(128, 66, 26, 0, Math.PI * 2); ctx.fill();
  }, { repeat: false });
  const disc = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.045, 32).rotateX(Math.PI / 2).translate(0, -0.72, 0),
    L('#d8a23a', { emissive: '#a8741a', emissiveIntensity: 0.35 })));
  g.add(disc);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.205, 32).translate(0, -0.72, 0.026),
    L('#ffffff', { map: faceTex, emissive: '#ffffff', emissiveMap: faceTex, emissiveIntensity: 0.35 }));
  g.add(face);
  g.userData.grips = [[0, 0]];
  return g;
}

export function textbook() {
  const g = new THREE.Group(); g.name = 'textbook';
  g.add(sh(new THREE.Mesh(roundedBox(0.52, 0.68, 0.14, 0.03).translate(0, 0.1, 0), L('#243b8f'))));
  g.add(box(0.46, 0.62, 0.145, '#fff6e0', 0.02, 0.1, 0));
  const cover = makePoster({ lines: [['ULCERS', '#ffffff', 120], ['= STRESS', '#ffd23f', 104]], bg: '#243b8f', w: 0.5, h: 0.64, post: false, key: 'ddb-textbook' });
  cover.position.set(0, 0.1, 0.085); g.add(cover);
  g.userData.grips = [[-0.24, -0.18], [0.24, -0.18]];
  return g;
}

/** Guinea-pig cage with a round little pig (animal tests). */
export function cage() {
  const g = new THREE.Group(); g.name = 'cage';
  g.add(box(1.5, 0.12, 0.95, '#8a5a34', 0, 0.06, 0));
  g.add(box(1.42, 0.1, 0.87, '#f2d98a', 0, 0.16, 0));
  const bars = [];
  for (let i = 0; i < 11; i++) bars.push(new THREE.CylinderGeometry(0.018, 0.018, 0.85, 6).translate(-0.7 + i * 0.14, 0.62, 0.46));
  for (let i = 0; i < 11; i++) bars.push(new THREE.CylinderGeometry(0.018, 0.018, 0.85, 6).translate(-0.7 + i * 0.14, 0.62, -0.46));
  bars.push(new THREE.BoxGeometry(1.5, 0.05, 0.05).translate(0, 1.05, 0.46));
  bars.push(new THREE.BoxGeometry(1.5, 0.05, 0.05).translate(0, 1.05, -0.46));
  g.add(sh(new THREE.Mesh(merge(bars), L('#9fb4c0'))));
  const pig = new THREE.Group(); pig.position.set(-0.15, 0.21, 0); g.add(pig);
  pig.add(sh(new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 14).scale(1.25, 0.82, 0.9).translate(0, 0.24, 0), L('#e8a86a'))));
  pig.add(sh(new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 12).scale(1.1, 0.9, 0.9).translate(0.34, 0.3, 0), L('#f2c48f'))));
  pig.add(sph(0.07, '#c87a4a', 0.3, 0.5, 0.13)); pig.add(sph(0.07, '#c87a4a', 0.3, 0.5, -0.13));
  pig.add(sph(0.032, '#14161c', 0.48, 0.36, 0.1)); pig.add(sph(0.032, '#14161c', 0.48, 0.36, -0.1));
  pig.add(sph(0.045, '#e84a8a', 0.54, 0.27, 0));
  const patch = sh(new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 10).scale(1.1, 0.7, 0.95).translate(-0.18, 0.36, 0.05), L('#8a5a34')));
  pig.add(patch);
  g.userData.pig = pig;
  const cs = contactShadow(1.9, 1.3, { strength: 0.4 }); cs.position.y = 0.01; g.add(cs);
  return g;
}

/** Stomach interior: pink folded walls, acid pool, ulcer crater, mucus raft. Cards stand on the raft (y=0.35). */
export function stomach(world) {
  const s = world.scene; world.grade = 'interior';
  s.add(new THREE.HemisphereLight('#ffd9e2', '#5a1020', 1.15));
  const key = new THREE.DirectionalLight('#ffe2d0', 2.4);
  key.position.set(-4, 7, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  key.userData.dir = key.position.clone().normalize();
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  s.add(key, key.target); world.sun = key;
  const wallTex = paintedTexture('ddb-stomach-wall', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#c93a5e'; ctx.fillRect(0, 0, w, h);
    const R = rng(43);
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,150,175,0.35)' : 'rgba(140,20,55,0.35)';
      ctx.beginPath(); ctx.ellipse(R() * w, R() * h, 18 + R() * 60, 8 + R() * 22, R() * 3, 0, Math.PI * 2); ctx.fill();
    }
  });
  wallTex.repeat.set(4, 2);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(9, 36, 24).scale(1, 0.78, 1).translate(0, 2.2, -2.5),
    L('#ffffff', { map: wallTex, side: THREE.BackSide, emissive: '#7a1e3c', emissiveIntensity: 0.35 }));
  s.add(shell);
  // rugae folds: fat pink capsules along the walls
  const folds = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI - Math.PI / 2;
    folds.push(new THREE.CapsuleGeometry(0.42, 3.4, 6, 12)
      .rotateZ(0.5 + (i % 3) * 0.35).translate(Math.sin(a) * 4.6, 2.4 + (i % 2) * 0.8, -3.6 + Math.cos(a) * 0.7));
  }
  s.add(sh(new THREE.Mesh(merge(folds), L('#e85a7e', { emissive: '#a82a4e', emissiveIntensity: 0.3 }))));
  // acid pool
  const acid = new THREE.Mesh(new THREE.CircleGeometry(5.6, 36).rotateX(-Math.PI / 2).translate(0, 0.02, -0.6),
    glow(L('#c8e83a', { emissive: '#9ac81e', emissiveIntensity: 0.75, transparent: true, opacity: 0.94 }), 0.5));
  acid.receiveShadow = true; s.add(acid);
  // mucus raft the cards stand on
  const raft = sh(new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.2, 0.36, 28).translate(0, 0.17, 0.1),
    L('#f2e8c8', { emissive: '#c8b88a', emissiveIntensity: 0.25 })));
  s.add(raft);
  // ulcer crater on the back wall
  const crater = new THREE.Group(); crater.position.set(1.9, 2.5, -3.35); s.add(crater);
  crater.add(new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.2, 12, 28), L('#e85a7e', { emissive: '#a82a4e', emissiveIntensity: 0.4 })));
  crater.add(new THREE.Mesh(new THREE.CircleGeometry(0.6, 28).translate(0, 0, -0.05),
    glow(L('#ff3b3b', { emissive: '#e01e1e', emissiveIntensity: 1.0 }), 0.6)));
  crater.add(new THREE.Mesh(new THREE.CircleGeometry(0.3, 24).translate(0, 0, 0.02),
    glow(L('#ffd23f', { emissive: '#ffb02e', emissiveIntensity: 1.1 }), 0.6)));
  return { acid, crater };
}

export function poster(lines, { bg = '#fff6e0', w = 2.2, h = 1.4, key } = {}) {
  return makePoster({ lines, bg, w, h, post: false, key: key || `ddb-${lines.map((l) => l[0]).join('|')}` });
}
