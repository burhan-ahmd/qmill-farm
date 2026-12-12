// "The Doctor Who Drank Bacteria": 17 shots, one per script line, each cut on the line's first word.
// Flat card characters (unique cast) acting in detailed 3D rooms; camera never stops.
import {
  animateFx, bubbles, Card, falling, film, frameShot, keyedCamera, makeNote, merge, onWords, PALETTE, puffCloud,
  soundRings, wordAt, World,
} from 'cutout';
import * as THREE from 'three';
import {
  bacterium, beaker, bed, bench, cage, capsulePill, medal, microscope, petri, pillBottle, poster, room,
  stamp, stomach, textbook,
} from './props.js';
import WORDS from './words.js';

const CAST = {
  marshall: { id: 'marshall', body: '#eef6f1', pattern: ['collar', 'buttons', 'belt'], hair: 'tuft', turn: 0.45 },
  warren: { id: 'warren', body: PALETTE.outfitPurple, pattern: ['vest', 'tie'], tie: PALETTE.tieYellow, hair: 'part', turn: -0.4 },
  professor: { id: 'professor', body: '#243b8f', pattern: ['pinstripe', 'tie', 'belt'], tie: PALETTE.tieRed, turn: -0.65 },
  patient: { id: 'patient', body: '#ff5a4e', pattern: ['stripes', 'belt'], patternColor: 'rgba(255,255,255,0.55)', hair: 'curls', turn: 0.25 },
  nurse: { id: 'nurse', body: PALETTE.roomHue, pattern: ['buttons'], hat: 'cap', hatColor: '#ffffff', turn: -0.2 },
  tech: { id: 'tech', body: '#2f8f4e', pattern: ['hivis', 'collar'], vestColor: '#ff7a1a', hat: 'hardhat', hatColor: PALETTE.hatYellow, turn: 0.3 },
  salesman: { id: 'salesman', body: '#e0259a', pattern: ['pinstripe', 'vest', 'tie'], tie: PALETTE.ink, hat: 'cap', hatColor: PALETTE.hatYellow, turn: 0.65 },
  mocker: { id: 'mocker', body: '#2f6fe0', pattern: ['collar', 'belt'], hat: 'hardhat', hatColor: PALETTE.outfitTeal, turn: -0.55 },
  journalist: { id: 'journalist', body: PALETTE.hatYellow, pattern: ['vest', 'belt'], hair: 'curls', turn: 0.15 },
  presenter: { id: 'presenter', body: '#8e1f3c', pattern: ['vest', 'tie', 'belt'], tie: '#ffd23f', hair: 'part', turn: -0.3 },
};

function card(w, id, pos, { pose = 'stand', expr = 'neutral', name } = {}) {
  const c = w.addCard(new Card(CAST[id], { pose, expr, name: name || id })).at(...pos);
  return c;
}
/** Settled first frame, one eased move at tm over dur, slow drift after (example pattern). */
function camera(w, A, B, { tm = 0.55, dur = 0.85, drift = [0.03, 0, -0.02], seed = 1 } = {}) {
  const nudge = (k, s) => ({ ...k, pos: k.pos.map((v, i) => v + drift[i] * s), look: k.look.map((v, i) => v + drift[i] * s) });
  w.cameraFn = keyedCamera(
    B ? [{ t: 0, ...A }, { t: tm, ...nudge(A, tm), ease: 'linear' }, { t: tm + dur, ...B }] : [{ t: 0, ...A }],
    { drift, seed, wobble: 0.14 });
}
const at = (i) => (shot) => wordAt(WORDS, shot, i);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { const u = clamp01(x); return u * u * (3 - 2 * u); };

function labWorld(wall = '#0e7c86') {
  const w = new World(); room(w, { wall, floor: '#e8b06a', accent: '#ffd23f', variant: 'lab' }); return w;
}
function addBench(w, x = 0, z = -1.15, opts) {
  const b = bench(opts); b.position.set(x, 0, z); w.scene.add(b); return b;
}
function addPoster(w, lines, pos, opts = {}) {
  const p = poster(lines, opts); p.position.set(...pos); w.scene.add(p); return p;
}
function swarm(w, n, { cx = 0, cy = 2.2, cz = -2.2, spread = 2.6, scale = 0.42, seed = 1 } = {}) {
  const bugs = [];
  for (let i = 0; i < n; i++) {
    const b = bacterium({ scale: scale * (0.75 + ((i * 37 + seed) % 10) / 22), color: i % 4 === 3 ? '#e84a8a' : '#57c93a' });
    const bx = cx + Math.sin(i * 2.4 + seed) * spread * 0.62;
    const by = cy + Math.cos(i * 1.7 + seed) * 0.85;
    const bz = cz + Math.sin(i * 3.1) * 0.35;
    b.position.set(bx, by, bz); b.rotation.y = Math.sin(i * 1.3) * 0.5;
    w.scene.add(b); bugs.push({ b, bx, by, bz, ph: i * 1.37 });
  }
  w.onUpdate((t) => bugs.forEach(({ b, bx, by, ph }) => {
    b.position.x = bx + Math.sin(t * 0.9 + ph) * 0.16;
    b.position.y = by + Math.sin(t * 1.6 + ph * 2) * 0.11;
    b.userData.swim(t, ph);
  }));
  return bugs;
}

const SHOTS = onWords(WORDS, [
  { word: 0, build(s) { // HOOK: Marshall drinks a beaker of bacteria
    const w = labWorld();
    addBench(w, 0.4, -1.3);
    addPoster(w, [['H. PYLORI?', '#14520c', 120], ['LIVE CULTURE', '#c81e1e', 92]], [-2.9, 3.6, -3.24], { w: 2.3, h: 1.35 });
    const m = card(w, 'marshall', [-0.35, 0, 0.1], { pose: 'lift', expr: 'neutral' });
    const bk = beaker(); m.hold(bk, { hand: 'lift', side: 'R', scale: 0.88 });
    m.motion.rock = 0.045; m.motion.rockHz = 1.3;
    m.swaps([{ t: at(2)(s), pose: 'lift', expr: 'surprised' }, { t: at(7)(s), pose: 'lift', expr: 'smug' }]);
    const wr = card(w, 'warren', [0.46, 0, -0.58], { pose: 'peek', expr: 'surprised' });
    wr.swaps([{ t: at(6)(s), pose: 'raise', expr: 'stunned' }]);
    const tc = card(w, 'tech', [-1.32, 0, -0.35], { pose: 'hold', expr: 'happy' });
    tc.hold(petri(), { hand: 'hold', scale: 0.9 });
    tc.motion.hop = { t0: 0, every: 0.55, dur: 0.18, h: 0.045 };
    w.scene.add(bubbles({ box: [-0.7, 0.2, 1.5, 2.6, -1.6, -0.6], n: 36, size: 0.045, speed: 0.55 }));
    animateFx(w);
    camera(w, frameShot([m, wr], { size: 'medium', angle: 'low', yaw: -0.35, x: 0.47 }),
      frameShot([m, wr], { size: 'medium', angle: 'low', yaw: -0.1, x: 0.5, fov: 52 }), { tm: 0.55, dur: 0.85, seed: 1 });
    return w; } },

  { word: 11, build(s) { // Warren spots spiral bacteria
    const w = labWorld('#14586e');
    addBench(w, -0.2, -1.25);
    const mic = microscope(); mic.position.set(-1.35, 1.05, -1.05); mic.rotation.y = 0.35; mic.scale.setScalar(1.25); w.scene.add(mic);
    swarm(w, 5, { cx: 1.5, cy: 2.45, cz: -2.5, spread: 2.2, scale: 0.62, seed: 2 });
    addPoster(w, [['SPIRALS!', '#14520c', 130], ['IN STOMACH TISSUE', '#1a1a1f', 72]], [2.6, 3.95, -3.24], { w: 2.5, h: 1.25 });
    const wr = card(w, 'warren', [-0.45, 0, -0.15], { pose: 'lean', expr: 'neutral' });
    wr.motion.lean = 0.1;
    wr.swaps([{ t: at(14)(s), pose: 'point', expr: 'surprised' }, { t: at(17)(s), pose: 'point', expr: 'happy' }]);
    const m = card(w, 'marshall', [0.42, 0, -0.45], { pose: 'peek', expr: 'surprised' });
    m.swaps([{ t: at(18)(s), pose: 'cheer', expr: 'happy' }]);
    camera(w, frameShot([wr], { size: 'close', yaw: 0.3, x: 0.5, fov: 58 }),
      frameShot([wr, m], { size: 'medium', yaw: 0.05, x: 0.48 }), { tm: 0.5, dur: 0.75, seed: 2 });
    return w; } },

  { word: 21, build(s) { // Together they blame the bacteria
    const w = labWorld('#0e6e5e');
    addBench(w, 0, -1.45);
    addPoster(w, [['BACTERIA', '#14520c', 150], ['= ULCERS?', '#c81e1e', 130]], [0, 3.75, -3.24], { w: 2.9, h: 1.6, bg: '#fff6e0' });
    swarm(w, 4, { cx: -2.7, cy: 2.5, cz: -2.4, spread: 1.5, scale: 0.5, seed: 3 });
    const m = card(w, 'marshall', [-0.42, 0, -0.1], { pose: 'point', expr: 'happy' });
    const wr = card(w, 'warren', [0.38, 0, -0.32], { pose: 'thumb', expr: 'smug' });
    const p = card(w, 'patient', [1.12, 0, -0.18], { pose: 'lean', expr: 'stunned' });
    p.motion.lean = 0.14; p.motion.bob = 0.03; p.motion.bobHz = 0.8;
    m.swaps([{ t: at(26)(s), pose: 'raise', expr: 'happy' }]);
    p.swaps([{ t: at(29)(s), pose: 'peek', expr: 'surprised' }]);
    camera(w, frameShot([m, wr, p], { size: 'medium', angle: 'high', yaw: -0.45, x: 0.45 }),
      frameShot([m, wr, p], { size: 'medium', angle: 'high', yaw: -0.15, x: 0.5, fov: 56 }), { tm: 0.5, dur: 0.85, seed: 3 });
    return w; } },

  { word: 32, build(s) { // Specialists laugh: "Bacteria cannot survive in acid!"
    const w = new World(); room(w, { wall: '#243b8f', floor: '#b87a4a', accent: '#ffd23f', variant: 'lecture' });
    const prof = card(w, 'professor', [0, 0, -0.7], { pose: 'shrug', expr: 'smug' });
    prof.hold(textbook(), { hand: 'hold', scale: 0.95 });
    prof.motion.rock = 0.07; prof.motion.rockHz = 2.1;
    prof.swaps([{ t: at(34)(s), pose: 'point', expr: 'shout' }, { t: at(37)(s), pose: 'hips', expr: 'angry' }]);
    const mk = card(w, 'mocker', [-0.78, 0, -0.3], { pose: 'point', expr: 'happy' });
    mk.motion.hop = { t0: 0.1, every: 0.42, dur: 0.16, h: 0.06 };
    const sl = card(w, 'salesman', [0.78, 0, -0.42], { pose: 'lift', expr: 'smug' });
    sl.hold(pillBottle({ label: 'ANTACID', color: '#e84a8a' }), { hand: 'lift', side: 'R', scale: 1.1 });
    sl.motion.rock = 0.06; sl.motion.rockHz = 1.6;
    w.scene.add(soundRings({ at: [0, 1.9, -0.7], t0: at(33)(s), t1: 99, every: 0.4, r0: 0.5, r1: 3.2, life: 0.9, mode: 'spread', vy: 0, color: '#ffd23f', k: 1.4 }));
    animateFx(w);
    camera(w, frameShot([prof, mk, sl], { size: 'medium', yaw: 0.42, x: 0.5, fov: 60 }),
      frameShot([prof, mk, sl], { size: 'medium', yaw: 0.12, x: 0.5 }), { tm: 0.45, dur: 0.9, seed: 4 });
    return w; } },

  { word: 39, build(s) { // They stamp every chart: STRESS!
    const w = new World(); room(w, { wall: '#34479a', floor: '#c98a5a', accent: '#ff5a4e', variant: 'lecture' });
    addBench(w, 0, -1.05, { color: '#243b8f', top: '#e9e2d2' });
    const chart = addPoster(w, [['ULCER CHART', '#1a1a1f', 84], ['PATIENT No. 42', '#5a707c', 64]], [-1.35, 2.5, -3.24], { w: 2.0, h: 1.35 });
    chart.rotation.z = -0.04;
    const prof = card(w, 'professor', [-0.3, 0, -0.15], { pose: 'lift', expr: 'angry' });
    const st = stamp(); prof.hold(st, { hand: 'lift', side: 'R', scale: 1.25 });
    prof.swaps([{ t: at(47)(s), pose: 'push', expr: 'shout' }]);
    const mk = card(w, 'mocker', [0.75, 0, -0.5], { pose: 'hold', expr: 'smug' });
    mk.hold(makeNote({ lines: 4, title: 'ULCER' }), { hand: 'hold', scale: 1.3 });
    const slam = at(47)(s);
    w.onUpdate((t) => { prof.group.position.y = -0.08 * smooth((t - slam + 0.12) / 0.14) * (t < slam + 0.55 ? 1 : Math.max(0, 1 - (t - slam - 0.55) / 0.4)); });
    w.scene.add(puffCloud({ at: [0.35, 1.05, -0.9], r: 0.7, h: 0.5, n: 14, size: 0.22, keys: [[0, 0], [slam, 0], [slam + 0.25, 0.8], [slam + 1.1, 0]] }));
    animateFx(w);
    camera(w, frameShot([prof, mk], { size: 'medium', yaw: -0.4, x: 0.47 }),
      frameShot([prof], { size: 'close', yaw: -0.12, x: 0.5, fov: 54 }), { tm: Math.max(0.45, slam - 0.7), dur: 0.8, seed: 5 });
    return w; } },

  { word: 48, build(s) { // Acid pills calm ulcers, but they keep coming back
    const w = new World(); room(w, { wall: '#2a7f9e', floor: '#d8c9a8', accent: '#ffffff', variant: 'ward' });
    const bd = bed(); bd.position.set(-0.7, 0, -1.7); bd.rotation.y = 0.12; w.scene.add(bd);
    addPoster(w, [['ACID PILLS', '#1a1a1f', 110], ['AGAIN?!', '#c81e1e', 120]], [2.5, 3.6, -3.24], { w: 2.2, h: 1.35 });
    const p = card(w, 'patient', [-0.55, 0, -0.35], { pose: 'lean', expr: 'stunned' });
    p.motion.lean = 0.16; p.motion.rock = 0.05; p.motion.rockHz = 0.9;
    p.swaps([{ t: at(53)(s), pose: 'shrug', expr: 'angry' }]);
    const n = card(w, 'nurse', [0.45, 0, -0.6], { pose: 'lift', expr: 'neutral' });
    n.hold(pillBottle({ label: 'ACID PILLS', color: '#2fb7d8' }), { hand: 'lift', side: 'R', scale: 1.1 });
    n.motion.bob = 0.035; n.motion.bobHz = 2.2;
    n.swaps([{ t: at(54)(s), pose: 'shrug', expr: 'surprised' }]);
    for (let i = 0; i < 7; i++) {
      const pill = capsulePill(i % 2 ? '#2fb7d8' : '#ff5a4e');
      pill.position.set(-1.5 + i * 0.42, 0.07, 0.55 + Math.sin(i * 2.2) * 0.22);
      pill.rotation.y = i * 0.9; w.scene.add(pill);
    }
    camera(w, frameShot([p, n], { size: 'medium', angle: 'high', yaw: 0.45, x: 0.47 }),
      frameShot([p, n], { size: 'medium', angle: 'high', yaw: 0.18, x: 0.5, fov: 56 }), { tm: 0.5, dur: 0.85, seed: 6 });
    return w; } },

  { word: 58, build(s) { // Marshall needs proof, or the cure stays locked away
    const w = labWorld('#175f6b');
    addBench(w, 0.9, -1.35);
    addPoster(w, [['CURE', '#14520c', 150], ['LOCKED!', '#c81e1e', 130]], [2.35, 3.7, -3.24], { w: 2.2, h: 1.5 });
    const bottle = pillBottle({ label: 'ANTIBIOTICS' });
    bottle.position.set(1.55, 1.05, -1.3); bottle.scale.setScalar(1.5); w.scene.add(bottle);
    // cage bars in front of the cure bottle
    const bars = [];
    for (let i = 0; i < 7; i++) bars.push(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 8).translate(1.08 + i * 0.16, 1.6, -0.82));
    bars.push(new THREE.BoxGeometry(1.15, 0.06, 0.06).translate(1.55, 2.18, -0.82));
    bars.push(new THREE.BoxGeometry(1.15, 0.06, 0.06).translate(1.55, 1.05, -0.82));
    const barMesh = new THREE.Mesh(merge(bars), new THREE.MeshLambertMaterial({ color: '#3a4656' }));
    barMesh.castShadow = true; w.scene.add(barMesh);
    const m = card(w, 'marshall', [-0.45, 0, -0.1], { pose: 'hold', expr: 'neutral' });
    m.hold(makeNote({ lines: 4, title: 'PROOF?' }), { hand: 'hold', scale: 1.35 });
    m.swaps([{ t: at(60)(s), pose: 'raise', expr: 'angry' }, { t: at(64)(s), pose: 'hips', expr: 'smug' }]);
    const prof = card(w, 'professor', [0.32, 0, -0.42], { pose: 'hips', expr: 'smug' });
    prof.motion.rock = 0.02;
    camera(w, frameShot([m, prof], { size: 'medium', angle: 'low', yaw: -0.42, x: 0.46 }),
      frameShot([m, prof], { size: 'medium', angle: 'low', yaw: -0.14, x: 0.5, fov: 52 }), { tm: 0.5, dur: 0.8, seed: 7 });
    return w; } },

  { word: 68, build(s) { // Animal tests fail; Marshall becomes his own guinea pig
    const w = labWorld('#0e7c86');
    const cg = cage(); cg.position.set(0.42, 0.55, -1.3); cg.scale.setScalar(1.18); cg.rotation.y = -0.18; w.scene.add(cg);
    addBench(w, 0.42, -1.5, { w: 2.6 });
    addPoster(w, [['ANIMAL TESTS', '#1a1a1f', 88], ['FAILED', '#c81e1e', 140]], [-2.6, 3.65, -3.24], { w: 2.4, h: 1.4 });
    const m = card(w, 'marshall', [-0.42, 0, -0.05], { pose: 'point', expr: 'neutral' });
    m.swaps([{ t: at(70)(s), pose: 'shrug', expr: 'stunned' }, { t: at(75)(s), pose: 'thumb', expr: 'smug' }]);
    const tc = card(w, 'tech', [1.02, 0, -0.45], { pose: 'peek', expr: 'surprised' });
    tc.motion.hop = { t0: 0.2, every: 0.6, dur: 0.18, h: 0.04 };
    w.onUpdate((t) => { cg.userData.pig.rotation.y = Math.sin(t * 1.4) * 0.35; cg.userData.pig.position.x = -0.15 + Math.sin(t * 0.8) * 0.12; });
    camera(w, frameShot([m, tc], { size: 'medium', yaw: 0.38, x: 0.48, fov: 58 }),
      frameShot([m, tc], { size: 'medium', yaw: 0.1, x: 0.47, fov: 54 }), { tm: 0.55, dur: 0.8, seed: 8 });
    return w; } },

  { word: 78, build(s) { // THE DRINK: he raises the murky beaker and gulps it like a shot
    const w = labWorld('#0a5e6e');
    addBench(w, 0.2, -1.5);
    addPoster(w, [['DO NOT', '#c81e1e', 120], ['DRINK!', '#c81e1e', 140]], [-2.8, 3.7, -3.24], { w: 2.1, h: 1.45 });
    const m = card(w, 'marshall', [-0.25, 0, 0.05], { pose: 'lift', expr: 'neutral' });
    const bk = beaker(); m.hold(bk, { hand: 'lift', side: 'R', scale: 0.98 });
    const gulp = at(83)(s);
    m.swaps([{ t: gulp - 0.15, pose: 'lift', expr: 'surprised' }, { t: gulp + 0.55, pose: 'cheer', expr: 'smug' }]);
    const wr = card(w, 'warren', [0.45, 0, -0.4], { pose: 'raise', expr: 'stunned' });
    wr.motion.rock = 0.08; wr.motion.rockHz = 2.4;
    const n = card(w, 'nurse', [-1.25, 0, -0.65], { pose: 'peek', expr: 'surprised' });
    w.onUpdate((t) => {
      bk.userData.setLevel(0.9 - 0.82 * smooth((t - gulp + 0.1) / 0.7));
      bk.userData.bugs.forEach((b, i) => b.userData.swim(t, i * 2));
      m.group.rotation.z = -0.06 * smooth((t - gulp + 0.1) / 0.5) * (t < gulp + 0.9 ? 1 : Math.max(0, 1 - (t - gulp - 0.9) / 0.5));
    });
    w.scene.add(bubbles({ box: [-0.55, -0.05, 1.7, 2.7, -1.7, -0.7], n: 30, size: 0.04, speed: 0.7 }));
    animateFx(w);
    camera(w, frameShot([m, wr], { size: 'medium', angle: 'low', yaw: -0.32, x: 0.47 }),
      frameShot([m, wr], { size: 'medium', angle: 'low', yaw: -0.06, x: 0.5, fov: 50 }), { tm: 0.6, dur: 0.9, seed: 9 });
    return w; } },

  { word: 89, build(s) { // Days later: putrid breath, vomiting every morning
    const w = new World(); room(w, { wall: '#5e7a8a', floor: '#c9b896', accent: '#ffd23f', variant: 'ward' });
    const bd = bed(); bd.position.set(0.9, 0, -1.9); bd.rotation.y = -0.1; w.scene.add(bd);
    addPoster(w, [['DAY 3', '#1a1a1f', 150], ['7:00 AM', '#c81e1e', 110]], [-2.7, 3.65, -3.24], { w: 2.1, h: 1.45 });
    const m = card(w, 'marshall', [-0.35, 0, -0.15], { pose: 'lean', expr: 'stunned' });
    m.motion.lean = 0.2; m.motion.rock = 0.06; m.motion.rockHz = 0.7; m.motion.bob = 0.03; m.motion.bobHz = 0.9;
    m.swaps([{ t: at(95)(s), pose: 'stunned', expr: 'stunned' }]);
    const n = card(w, 'nurse', [0.55, 0, -0.55], { pose: 'hold', expr: 'surprised' });
    n.hold(makeNote({ lines: 3, title: 'SICK!' }), { hand: 'hold', scale: 1.25 });
    n.motion.bob = 0.04; n.motion.bobHz = 2.4;
    const bucket = new THREE.Group();
    bucket.add(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.5, 20, 1, true).translate(0, 0.25, 0),
      new THREE.MeshLambertMaterial({ color: '#2fb7d8', side: THREE.DoubleSide })));
    bucket.position.set(-0.95, 0, 0.35); w.scene.add(bucket);
    w.scene.add(puffCloud({ at: [-0.35, 2.05, -0.5], r: 0.3, h: 0.32, n: 8, size: 0.09, color: '#b8e86a', shade: '#7ab84a', keys: [[0, 0.25], [2, 0.75], [4, 0.4]] }));
    animateFx(w);
    camera(w, frameShot([m, n], { size: 'medium', angle: 'high', yaw: 0.48, x: 0.46 }),
      frameShot([m, n], { size: 'medium', angle: 'high', yaw: 0.2, x: 0.5, fov: 56 }), { tm: 0.5, dur: 0.85, seed: 10 });
    return w; } },

  { word: 100, build(s) { // Ten days later, biopsy shows bacteria and severe gastritis
    const w = labWorld('#14586e');
    addBench(w, 0, -1.4);
    const mic = microscope(); mic.position.set(1.35, 1.05, -1.35); mic.rotation.y = -0.4; mic.scale.setScalar(1.2); w.scene.add(mic);
    addPoster(w, [['BIOPSY', '#1a1a1f', 130], ['BACTERIA +', '#14520c', 110], ['GASTRITIS!', '#c81e1e', 110]], [-2.2, 3.55, -3.24], { w: 2.6, h: 1.9 });
    swarm(w, 4, { cx: 2.5, cy: 2.9, cz: -2.5, spread: 1.4, scale: 0.55, seed: 11 });
    const wr = card(w, 'warren', [-0.4, 0, -0.15], { pose: 'point', expr: 'happy' });
    wr.swaps([{ t: at(105)(s), pose: 'raise', expr: 'happy' }]);
    const m = card(w, 'marshall', [0.45, 0, -0.45], { pose: 'thumb', expr: 'smug' });
    m.motion.hop = { t0: at(106)(s), every: 0.5, dur: 0.2, h: 0.07 };
    camera(w, frameShot([wr, m], { size: 'medium', yaw: -0.42, x: 0.48 }),
      frameShot([wr, m], { size: 'medium', yaw: -0.15, x: 0.5, fov: 54 }), { tm: 0.45, dur: 0.75, seed: 11 });
    return w; } },

  { word: 110, build(s) { // You see, that beaker holds about a billion H. pylori
    const w = labWorld('#0a5e6e');
    addBench(w, 0, -1.6);
    addPoster(w, [['1,000,000,000', '#14520c', 96], ['BACTERIA!', '#c81e1e', 120]], [0, 4.05, -3.24], { w: 3.2, h: 1.35 });
    swarm(w, 11, { cx: 0, cy: 2.3, cz: -2.1, spread: 4.2, scale: 0.58, seed: 12 });
    const m = card(w, 'marshall', [-0.3, 0, 0], { pose: 'lift', expr: 'smug' });
    const bk = beaker(); m.hold(bk, { hand: 'lift', side: 'R', scale: 1.02 });
    m.swaps([{ t: at(117)(s), pose: 'lift', expr: 'happy' }]);
    const wr = card(w, 'warren', [0.45, 0, -0.42], { pose: 'point', expr: 'happy' });
    w.onUpdate((t) => bk.userData.bugs.forEach((b, i) => b.userData.swim(t, i * 2.3)));
    camera(w, frameShot([m, wr], { size: 'medium', angle: 'low', yaw: 0.35, x: 0.47 }),
      frameShot([m, wr], { size: 'medium', angle: 'low', yaw: 0.1, x: 0.5, fov: 52 }), { tm: 0.5, dur: 0.85, seed: 12 });
    return w; } },

  { word: 120, build(s) { // They burrow under mucus like corkscrews under a raincoat
    const w = new World(); stomach(w);
    const m = card(w, 'marshall', [-0.55, 0.35, 0.15], { pose: 'point', expr: 'surprised' });
    m.swaps([{ t: at(125)(s), pose: 'raise', expr: 'happy' }]);
    const wr = card(w, 'warren', [0.55, 0.35, -0.25], { pose: 'peek', expr: 'surprised' });
    const drillers = [];
    for (let i = 0; i < 5; i++) {
      const b = bacterium({ scale: 1.12, color: i === 2 ? '#e84a8a' : '#57c93a' });
      const bx = -1.9 + i * 0.95, by = 1.5 + (i % 2) * 0.75;
      b.position.set(bx, by, -1.15); b.rotation.z = -0.7;
      w.scene.add(b); drillers.push({ b, bx, by, ph: i * 1.4 });
    }
    w.onUpdate((t) => drillers.forEach(({ b, bx, by, ph }) => {
      const u = (t * 0.55 + ph * 0.22) % 1;
      b.position.x = bx + u * 0.5; b.position.y = by - u * 0.55;
      b.rotation.x = t * 7 + ph;
      b.userData.swim(t, ph);
    }));
    w.scene.add(bubbles({ box: [-3.4, 3.4, 0.15, 1.5, -2.2, 0.6], n: 55, size: 0.07, speed: 0.85, seed: 13 }));
    animateFx(w);
    camera(w, frameShot([m, wr], { size: 'medium', yaw: -0.38, x: 0.47 }),
      frameShot([m, wr], { size: 'medium', yaw: -0.08, x: 0.5, fov: 54 }), { tm: 0.5, dur: 0.9, seed: 13 });
    return w; } },

  { word: 130, build(s) { // Antibiotics clear his bacteria; patients get a real cure
    const w = new World(); room(w, { wall: '#1e8a6e', floor: '#e8d9b0', accent: '#ffd23f', variant: 'ward' });
    const bd = bed(); bd.position.set(1.15, 0, -2.0); w.scene.add(bd);
    addPoster(w, [['REAL CURE!', '#14520c', 140]], [-2.55, 3.7, -3.24], { w: 2.5, h: 1.15 });
    const m = card(w, 'marshall', [-0.5, 0, -0.1], { pose: 'lift', expr: 'happy' });
    m.hold(pillBottle({ label: 'ANTIBIOTICS' }), { hand: 'lift', side: 'R', scale: 1.25 });
    const p = card(w, 'patient', [0.42, 0, -0.4], { pose: 'cheer', expr: 'happy' });
    p.motion.hop = { t0: 0.3, every: 0.48, dur: 0.2, h: 0.09 };
    const n = card(w, 'nurse', [0.94, 0, -0.6], { pose: 'cheer', expr: 'happy' });
    n.motion.hop = { t0: 0.55, every: 0.52, dur: 0.2, h: 0.07 };
    for (let i = 0; i < 9; i++) {
      const pill = capsulePill(i % 2 ? '#57c93a' : '#ff8a3d');
      pill.position.set(-1.7 + i * 0.44, 0.07, 0.6 + Math.cos(i * 1.9) * 0.24);
      pill.rotation.y = i * 1.1; w.scene.add(pill);
    }
    w.scene.add(soundRings({ at: [-0.5, 2.0, -0.1], t0: at(140)(s), t1: 99, every: 0.45, r0: 0.4, r1: 3.0, life: 1.0, mode: 'spread', vy: 0, color: '#8fe86a', k: 1.3 }));
    animateFx(w);
    camera(w, frameShot([m, p], { size: 'medium', angle: 'low', yaw: 0.4, x: 0.46 }),
      frameShot([m, p, n], { size: 'medium', angle: 'low', yaw: 0.12, x: 0.48, fov: 62 }), { tm: 0.5, dur: 0.85, seed: 14 });
    return w; } },

  { word: 141, build(s) { // 2005: Marshall and Warren share the Nobel Prize
    const w = new World(); room(w, { wall: '#1c2a52', floor: '#6e2436', accent: '#ffd23f', variant: 'nobel' });
    addPoster(w, [['NOBEL PRIZE', '#ffd23f', 128], ['2005', '#ffffff', 120]], [0, 3.95, -3.24],
      { w: 3.4, h: 1.6, bg: '#1c2a52' });
    const m = card(w, 'marshall', [-0.42, 0.55, -0.85], { pose: 'lift', expr: 'happy' });
    const md = medal(); m.hold(md, { hand: 'lift', side: 'R', scale: 1.45 });
    m.motion.hop = { t0: at(150)(s), every: 0.55, dur: 0.2, h: 0.06 };
    const wr = card(w, 'warren', [0.3, 0.55, -1.0], { pose: 'cheer', expr: 'happy' });
    const pr = card(w, 'presenter', [1.0, 0.55, -1.15], { pose: 'wave', expr: 'happy' });
    const jr = card(w, 'journalist', [-1.18, 0.55, -1.1], { pose: 'raise', expr: 'happy' });
    jr.motion.hop = { t0: 0.2, every: 0.45, dur: 0.18, h: 0.07 };
    w.onUpdate((t) => { md.rotation.z = Math.sin(t * 2.2) * 0.14; });
    w.scene.add(falling({ from: [0, 4.6, 0.8], t0: at(149)(s), every: 0.045, n: 70, size: [0.16, 0.02, 0.1], color: '#ffd23f', spread: 3.4, seed: 15 }));
    animateFx(w);
    camera(w, frameShot([m, wr, pr], { size: 'medium', yaw: -0.28, x: 0.48 }),
      frameShot([m, wr, pr], { size: 'medium', angle: 'high', yaw: -0.05, x: 0.5, fov: 62 }), { tm: 0.6, dur: 0.95, seed: 15 });
    return w; } },

  { word: 152, build(s) { // Sometimes one brave test proves the laughing textbook wrong
    const w = new World(); room(w, { wall: '#243b8f', floor: '#b87a4a', accent: '#57c93a', variant: 'lecture' });
    addPoster(w, [['TEXTBOOK', '#1a1a1f', 110], ['WRONG!', '#c81e1e', 140]], [2.55, 3.65, -3.24], { w: 2.3, h: 1.45 });
    const m = card(w, 'marshall', [-0.45, 0, -0.1], { pose: 'lift', expr: 'happy' });
    m.hold(beaker({ level: 0.12 }), { hand: 'lift', side: 'R', scale: 1.1 });
    m.swaps([{ t: at(156)(s), pose: 'cheer', expr: 'happy' }]);
    const prof = card(w, 'professor', [0.55, 0, -0.5], { pose: 'hold', expr: 'stunned' });
    prof.hold(textbook(), { hand: 'hold', scale: 1.0 });
    prof.motion.lean = 0.08;
    const p = card(w, 'patient', [1.02, 0, -0.6], { pose: 'cheer', expr: 'happy' });
    p.motion.hop = { t0: 0.4, every: 0.5, dur: 0.2, h: 0.08 };
    camera(w, frameShot([m, prof], { size: 'medium', yaw: 0.42, x: 0.46 }),
      frameShot([m, prof, p], { size: 'medium', yaw: 0.15, x: 0.5, fov: 62 }), { tm: 0.5, dur: 0.85, seed: 16 });
    return w; } },

  { word: 161, build(s) { // Payoff: the specialist slips, soot-faced, clutching his giant STRESS stamp
    const w = new World(); room(w, { wall: '#34479a', floor: '#c98a5a', accent: '#ff5a4e', variant: 'lecture' });
    addBench(w, 0.9, -1.5, { color: '#243b8f' });
    const prof = card(w, 'professor', [-0.05, 0, -0.2], { pose: 'lift', expr: 'smug' });
    prof.hold(stamp(), { hand: 'lift', side: 'R', scale: 1.12 });
    const slip = at(163)(s);
    prof.swaps([{ t: slip, pose: 'stunned', expr: 'stunned', marks: { soot: true, singed: true } }]);
    const m = card(w, 'marshall', [-0.85, 0, -0.55], { pose: 'shrug', expr: 'smug' });
    const wr = card(w, 'warren', [-1.38, 0, -0.8], { pose: 'thumb', expr: 'happy' });
    w.onUpdate((t) => {
      const u = smooth((t - slip) / 0.45);
      prof.group.rotation.z = 0.26 * u;
      prof.group.position.y = -0.18 * u;
      prof.group.position.x = -0.05 + 0.22 * u;
    });
    w.scene.add(puffCloud({ at: [0.55, 0.5, -0.1], r: 0.85, h: 0.7, n: 18, size: 0.26, color: '#d8d3c8', shade: '#9a948a', keys: [[0, 0], [slip + 0.3, 0], [slip + 0.55, 0.9], [slip + 1.6, 0.15]] }));
    w.scene.add(falling({ from: [0.4, 3.4, -0.6], t0: slip, every: 0.09, n: 26, size: [0.3, 0.02, 0.42], color: '#fff6e0', spread: 1.6, seed: 17 }));
    animateFx(w);
    camera(w, frameShot([prof, m, wr], { size: 'medium', angle: 'low', yaw: -0.35, x: 0.48 }),
      frameShot([prof, m, wr], { size: 'medium', angle: 'low', yaw: -0.08, x: 0.5, fov: 60 }), { tm: 0.5, dur: 0.8, seed: 17 });
    return w; } },
]);

export default film({ words: WORDS, shots: SHOTS.map((s) => ({ from: s.from, to: s.to, size: s.size, build: () => s.build(s) })) });
