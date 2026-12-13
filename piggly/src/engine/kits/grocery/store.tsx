// ENGINE kit "grocery": rebuilt as Clarence Saunders' first PIGGLY WIGGLY self-service store, Memphis 1916
// (79 Jefferson Ave): turnstile entrance, take-a-basket stack, one-way aisles of labelled goods with a price
// card on every shelf row, HELP YOURSELF / CASH AND CARRY posters, brass-register checkout, pig signage.
// The old workshop corner (x=12) is redressed as SMITH'S GROCERY, the rival clerk-only store (counter blocks
// the shelves) for before/after beats. Shell/shelf/product systems are kit geometry, redressed + extended.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {LOOK_RAMP as ramp, lookToon, LOOK_PREM, X} from '../../look/look';
import {drawSign, drawTiles, drawWallpaper, drawWire, drawAwning, drawValance, drawCalendar, drawCoin, drawBulb, drawWood, drawBrick, drawMatcap, drawTin, drawAsphalt, drawSidewalk, drawBurlap, drawCanLabel, drawBoxLabel, drawPrices, drawPlaque, drawChalk, drawDay, drawDisplay, drawInterior, drawSkyBack, drawPegboard, drawRegister, drawTag, drawDial, drawClock, drawBarrelEnd} from '../../look/draw';
import {shotAt, ease, pop, V, type V3} from '../../core/clock';
import {CART_K} from '../../chars/charparts';
/** shopping cart pose */
export type CartP = {p: V3; ry?: number; wood?: number; wheels?: number; b1?: number; b2?: number; fill?: number; dust?: number; spin?: number; sc?: number};
/** mood: 0 = warm store, 1 = blue night (video 1 day 3); the parking-meter story keeps 0 */
import {MOOD} from '@story/look';
export const moodAt = MOOD;
// ---------- Piggly Wiggly painted textures (local to this kit; each built once in useMats, no state to key) ----------
const FONT = '"Archivo Black", Impact, sans-serif', INK = '#241726';
const mkTex = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
/** pig-head medallion with the name under it (blade sign + facade discs + interior sign) */
const pigTex = (withText: boolean) => mkTex(512, withText ? 512 : 384, (g) => {
  g.fillStyle = '#27493f'; g.fillRect(0, 0, 512, withText ? 512 : 384);
  g.lineWidth = 14; g.strokeStyle = '#e9b64a'; g.strokeRect(10, 10, 492, (withText ? 512 : 384) - 20);
  g.lineJoin = g.lineCap = 'round'; const cx = 256, cy = 178;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 88, cy - 88); g.lineTo(cx + s * 138, cy - 152); g.lineTo(cx + s * 150, cy - 62); g.closePath();
    g.fillStyle = '#f2a0a8'; g.fill(); g.lineWidth = 9; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.moveTo(cx + s * 104, cy - 92); g.lineTo(cx + s * 130, cy - 128); g.lineTo(cx + s * 136, cy - 76); g.closePath(); g.fillStyle = '#d86a78'; g.fill(); }
  g.beginPath(); g.ellipse(cx, cy, 132, 118, 0, 0, 7); g.fillStyle = '#f6b8bc'; g.fill(); g.lineWidth = 10; g.strokeStyle = INK; g.stroke();
  g.fillStyle = 'rgba(216,106,120,.55)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 88, cy + 34, 30, 20, 0, 0, 7); g.fill(); }
  g.beginPath(); g.ellipse(cx, cy + 38, 52, 38, 0, 0, 7); g.fillStyle = '#f28a94'; g.fill(); g.lineWidth = 8; g.strokeStyle = INK; g.stroke();
  g.fillStyle = INK; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 20, cy + 38, 9, 14, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(cx + s * 56, cy - 34, 13, 17, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(cx + s * 84, cy - 66); g.quadraticCurveTo(cx + s * 56, cy - 80, cx + s * 30, cy - 66); g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); }
  g.beginPath(); g.arc(cx, cy + 66, 34, 0.25, Math.PI - 0.25); g.lineWidth = 8; g.strokeStyle = INK; g.stroke();
  if (withText) { g.fillStyle = '#f6e7b4'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `900 74px ${FONT}`; g.fillText('PIGGLY', cx, 356); g.fillText('WIGGLY', cx, 440); }
});
/** gold shop-window lettering on transparency (readable from the street, never mirrored: plane faces +z) */
const letterTex = (lines: string[]) => mkTex(1024, 256, (g) => {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  lines.forEach((t, i) => { let fs = lines.length > 1 ? 92 : 128; g.font = `900 ${fs}px ${FONT}`;
    while (g.measureText(t).width > 940 && fs > 24) { fs -= 4; g.font = `900 ${fs}px ${FONT}`; }
    const y = 256 * (i + 0.5) / lines.length; g.lineWidth = 14; g.strokeStyle = INK; g.strokeText(t, 512, y); g.fillStyle = '#f2d27a'; g.fillText(t, 512, y); });
});
/** painted one-way floor arrow on transparency; canvas top = direction of travel */
const arrowTex = () => mkTex(256, 256, (g) => {
  g.fillStyle = 'rgba(39,73,63,.92)'; g.strokeStyle = '#f6e7b4'; g.lineWidth = 10; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(128, 18); g.lineTo(222, 128); g.lineTo(160, 128); g.lineTo(160, 238); g.lineTo(96, 238); g.lineTo(96, 128); g.lineTo(34, 128); g.closePath(); g.fill(); g.stroke();
});
/** green/cream awning canvas (Piggly Wiggly identity colour, replaces the kit red) */
const greenAwning = (valance: boolean) => mkTex(512, valance ? 64 : 128, (g) => {
  if (!valance) { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#f4e8c8' : '#2e5a4a'; g.fillRect(i * 32, 0, 32, 128);
      g.fillStyle = 'rgba(36,23,38,.18)'; g.fillRect(i * 32, 0, 3, 128); g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(i * 32 + 14, 0, 6, 128); }
    const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(36,23,38,.28)'); gr.addColorStop(0.35, 'rgba(36,23,38,0)'); g.fillStyle = gr; g.fillRect(0, 0, 512, 128); }
  else for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 32, 0); g.lineTo(i * 32 + 32, 34); g.arc(i * 32 + 16, 34, 16, 0, Math.PI); g.closePath();
    g.fillStyle = i % 2 ? '#f4e8c8' : '#2e5a4a'; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); }
});
// ---------- geometry helpers (merged, built once) ----------
const cylS = new THREE.CylinderGeometry(1, 1, 1, 10), sph = new THREE.SphereGeometry(1, 10, 8), cyl16 = new THREE.CylinderGeometry(0.5, 0.5, 1, 16), sph12 = new THREE.SphereGeometry(0.5, 12, 9);
const cone = new THREE.CylinderGeometry(0.3, 1, 1, 18, 1, true);
const _m4 = new THREE.Matrix4(), _q4 = new THREE.Quaternion(), _e4 = new THREE.Euler();
const ni = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
const place = (g: THREE.BufferGeometry, p: V3, s: V3, r: V3 = [0, 0, 0]) => { const c = ni(g.clone()); _m4.compose(V(...p), _q4.setFromEuler(_e4.set(r[0], r[1], r[2])), V(...s)); c.applyMatrix4(_m4); return c; };
const tubeG = (a: V3, b: V3, r: number, sq = false) => {
  const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize());
  const c = ni((sq ? box : cylS).clone()); _m4.compose(V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, sq ? V(r * 2, len, r * 2) : V(r, len, r)); c.applyMatrix4(_m4); return c;
};
const sphG = (p: V3, r: number) => place(sph, p, [r, r, r]);
const merge = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs)!;
const GC: Record<string, THREE.BufferGeometry> = {};
const lazy = (k: string, f: () => THREE.BufferGeometry) => (GC[k] ??= f());
const planeUV = (uv: [number, number]) => { const c = plane.clone(); const a = c.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * uv[0], a.getY(i) * uv[1]); return c; };

// cart frame: scissor-X sides, rails, axles, handle. Same skeleton for the chrome cart and the wooden folding chair.
const frameG = (wood: boolean) => lazy(wood ? 'frW' : 'frC', () => {
  const gs: THREE.BufferGeometry[] = [], r = wood ? 0.015 : 0.0105, T = (a: V3, b: V3, rr = r) => gs.push(tubeG(a, b, rr, wood));
  for (const z of [-0.2, 0.2]) {
    T([-0.26, 0.07, z], [-0.3, 1.0, z]); T([0.26, 0.07, z], [0.26, 0.64, z]);
    T([-0.26, 0.08, z], [0.26, 0.62, z]); T([0.26, 0.08, z], [-0.26, 0.62, z]);
    T([-0.27, 0.62, z], [0.27, 0.62, z]); T([-0.27, 0.2, z], [0.27, 0.2, z]);
    if (!wood) { gs.push(sphG([0, 0.35, z], 0.019), sphG([0.26, 0.64, z], 0.015), sphG([-0.3, 1.0, z], 0.017), sphG([-0.27, 0.62, z], 0.013), sphG([0.27, 0.2, z], 0.013), sphG([-0.27, 0.2, z], 0.013)); }
  }
  for (const x of [-0.26, 0.26]) T([x, 0.08, -0.2], [x, 0.08, 0.2]);
  for (const x of [-0.27, 0.27]) { T([x, 0.62, -0.2], [x, 0.62, 0.2]); T([x, 0.2, -0.2], [x, 0.2, 0.2]); }
  T([-0.3, 1.0, -0.2], [-0.3, 1.0, 0.2], wood ? 0.016 : 0.013);
  return merge(gs);
});
const seatG = () => lazy('seat', () => {
  const gs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) gs.push(place(box, [-0.24 + i * 0.096, 0.645, 0], [0.082, 0.026, 0.43]));
  for (const z of [-0.17, 0.17]) gs.push(place(box, [0, 0.615, z], [0.58, 0.025, 0.03]));
  for (const y of [0.76, 0.85, 0.94]) gs.push(place(box, [-0.26 - 0.04 * (y - 0.07) / 0.93 - 0.012, y, 0], [0.022, 0.075, 0.4]));
  return merge(gs);
});
const basketMetalG = () => lazy('bkM', () => {
  const gs: THREE.BufferGeometry[] = [], r = 0.0085, T = (a: V3, b: V3) => gs.push(tubeG(a, b, r));
  for (const y of [0.12, -0.12]) { for (const z of [-0.17, 0.17]) T([-0.25, y, z], [0.25, y, z]); for (const x of [-0.25, 0.25]) T([x, y, -0.17], [x, y, 0.17]); }
  for (const x of [-0.25, 0.25]) for (const z of [-0.17, 0.17]) { T([x, -0.12, z], [x, 0.12, z]); gs.push(sphG([x, 0.12, z], 0.0125)); }
  for (let i = -2; i <= 2; i++) T([i * 0.1, -0.12, -0.17], [i * 0.1, -0.12, 0.17]);
  return merge(gs);
});
const basketWireG = () => lazy('bkW', () => merge([
  place(planeUV([2, 1]), [0, 0, 0.17], [0.5, 0.24, 1]), place(planeUV([2, 1]), [0, 0, -0.17], [0.5, 0.24, 1]),
  place(planeUV([1.4, 1]), [0.25, 0, 0], [0.34, 0.24, 1], [0, Math.PI / 2, 0]), place(planeUV([1.4, 1]), [-0.25, 0, 0], [0.34, 0.24, 1], [0, Math.PI / 2, 0]),
  place(planeUV([2, 1.4]), [0, -0.115, 0], [0.5, 0.34, 1], [-Math.PI / 2, 0, 0]),
]));
const pyramidG = () => lazy('pyr', () => { const gs: THREE.BufferGeometry[] = []; for (let l = 0; l < 4; l++) for (let i = 0; i < 4 - l; i++) for (let j = 0; j < 4 - l; j++) gs.push(place(cyl16, [(i - (3 - l) / 2) * 0.11, 0.065 + l * 0.125, (j - (3 - l) / 2) * 0.11], [0.1, 0.12, 0.1])); return merge(gs); });

// ---------- materials ----------
const toon = lookToon;   // LOOK
const useMats = () => useMemo(() => {
  const wp = drawWallpaper(1.333); wp.repeat.set(6, 1);
  const wpS = drawWallpaper(2); wpS.repeat.set(9, 1);
  const tiles = drawTiles(); tiles.repeat.set(8, 18);
  const wireT = drawWire(), brick = drawBrick(); brick.repeat.set(8.2, 4.6);
  const mc = (k: 'chrome' | 'brass') => new THREE.MeshMatcapMaterial({matcap: drawMatcap(k)});
  const wd = (c: string, o: any = {}, rx = 1, ry = 1) => { const t = drawWood(c, o); t.repeat.set(rx, ry); return toon({map: t}); };
  const plq = (l: [string, number, string?][], o: any = {}) => toon({map: drawPlaque(l, o), emissive: '#3a2410'});
  const planks = drawWood('#a87a48', {planks: 5, seed: 8}); planks.repeat.set(3, 3.6);
  const workWall = drawWood('#8a6a48', {planks: 6, vertical: true, seed: 17}); workWall.repeat.set(3, 1);
  const asphalt = drawAsphalt(LOOK_PREM.asphalt); asphalt.repeat.set(10, 4); const walk = drawSidewalk(); walk.repeat.set(10, 3);
  const tin = drawTin(); tin.repeat.set(8, 18);
  const prices = drawPrices();
  const mats = {
    floor: toon({map: tiles}), wall: toon({map: wp}), wallS: toon({map: wpS}),
    wood: wd('#a86f3e', {planks: 4, seed: 1}), woodD: wd('#6e3b22', {planks: 3, seed: 2}), shelf: wd('#c98a4a', {planks: 4, vertical: true, seed: 3}, 4, 1),
    shelfBoard: wd('#d29a58', {planks: 2, vertical: true, seed: 5}, 1, 6), crate: wd('#c79a5c', {planks: 3, seed: 14}),
    woodFrame: wd('#9a6a3c', {planks: 2, seed: 7}), woodFloor: toon({map: planks}), workWall: toon({map: workWall}),
    chrome: mc('chrome'), brass: mc('brass'), rubber: toon({color: '#2a2430'}), tire: toon({color: '#1f1a26'}),
    wire: new THREE.MeshToonMaterial({gradientMap: ramp, map: wireT, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, color: '#ffffff'}),
    facade: toon({map: brick}), brickS: toon({map: drawBrick('#a84a2a', '#cdbb98')}), trim: toon({color: '#f2e3c0'}), stone: toon({color: '#d8cdb4'}), green: toon({color: '#2e5a4a'}), greenD: toon({color: '#234639'}), iron: toon({color: '#2e2a33'}),
    glass: new THREE.MeshBasicMaterial({map: drawInterior(), color: new THREE.Color(0.9, 0.85, 0.8)}),
    street: toon({map: asphalt}), walk: toon({map: walk}), curb: toon({color: '#b8ad98'}), roof: toon({color: '#4a4650'}),
    counter: wd('#7a3b22', {planks: 3, seed: 21}), counterTop: toon({color: '#4a2416'}), counterP: wd('#8d4a2a', {planks: 2, seed: 22}), register: toon({color: '#b8b0a0'}),
    lamp: new THREE.MeshBasicMaterial({color: new THREE.Color(1.9, 1.5, 0.9), toneMapped: true}),
    shade: toon({color: '#2f6f73', side: THREE.DoubleSide}), cloth: toon({color: '#b2391f'}), cream: toon({color: '#f4ecd2'}), red: toon({color: '#c8432a'}), tin: toon({map: tin}),
    blob: new THREE.MeshBasicMaterial({color: '#000', transparent: true, opacity: 0.28, depthWrite: false}),
    dust: new THREE.MeshBasicMaterial({color: '#f6ead0', transparent: true, opacity: 0.7, depthWrite: false}),
    awning: toon({map: greenAwning(false), side: THREE.DoubleSide}), valance: toon({map: greenAwning(true), side: THREE.DoubleSide, transparent: true, alphaTest: 0.5}),
    sign: plq([['PIGGLY WIGGLY', 3, '#f6e7b4'], ['SELF-SERVICE GROCERY  ·  79 JEFFERSON AVE', 0.85, '#e9b64a']], {w: 2048, h: 320, bg: '#27493f', border: '#c8432a', inner: '#e9b64a', rivets: true}),
    sign2: plq([['MEMPHIS', 1.2, '#f2e3c0'], ['1916', 1.6, '#f2e3c0']], {w: 512, h: 640, bg: '#2f6f73', border: '#f2e3c0'}),
    chalk: toon({map: drawChalk()}),
    open: plq([['OPEN', 1, '#f6e7b4'], ['HELP YOURSELF', 0.7, '#f6e7b4']], {w: 512, h: 256, bg: '#b2391f', border: '#f6e7b4'}),
    help: toon({map: drawPlaque([['TAKE A BASKET', 1.1, '#b2391f'], ['HELP YOURSELF', 1, '#27493f'], ['NO CLERK NEEDED', 0.6, '#241726']], {w: 1024, h: 512, bg: '#f2e3c0', border: '#b2391f', inner: '#241726'})}),
    doormat: plq([['PIGGLY WIGGLY', 1, '#f6e7b4']], {w: 1024, h: 256, bg: '#27493f', border: '#e9b64a'}),
    ad: [
      plq([['COFFEE', 2, '#f6e7b4'], ['FRESH ROASTED  25¢ LB', 0.8, '#f6e7b4']], {w: 1024, h: 384, bg: '#b2391f', border: '#f6e7b4', rivets: true}),
      plq([['FRESH BREAD', 1.6, '#b2391f'], ['BAKED DAILY', 1, '#241726']], {w: 1024, h: 384, bg: '#f2e3c0', border: '#b2391f', inner: '#b2391f'}),
      plq([['CASH AND CARRY', 1.1, '#f6e7b4'], ['NO CREDIT · LOWER PRICES', 0.8, '#e9b64a']], {w: 1024, h: 384, bg: '#27493f', border: '#e9b64a'}),
      plq([['ICE COLD', 1, '#f6e7b4'], ['SODA  5¢', 1.5, '#f6e7b4']], {w: 1024, h: 384, bg: '#2a5f9a', border: '#f6e7b4', rivets: true}),
      plq([['FLOUR · SUGAR', 1, '#241726'], ['SALT · LARD', 1, '#b2391f']], {w: 1024, h: 384, bg: '#e9b64a', border: '#241726'}),
      plq([['TEA', 2, '#f6e7b4'], ['ORANGE PEKOE', 0.8, '#f6e7b4']], {w: 1024, h: 384, bg: '#2f6f73', border: '#f6e7b4'}),
    ],
    day: new THREE.MeshBasicMaterial({map: drawDay(), color: new THREE.Color(1.25, 1.2, 1.1)}),
    disp: new THREE.MeshBasicMaterial({map: drawDisplay(), color: new THREE.Color(0.95, 0.9, 0.85)}),
    sky: new THREE.MeshBasicMaterial({map: drawSkyBack(), fog: false}),
    peg: toon({map: drawPegboard()}), dial: toon({map: drawDial()}), clock: toon({map: drawClock()}), regKeys: toon({map: drawRegister()}), regTag: new THREE.MeshBasicMaterial({map: drawTag()}),
    barrel: toon({map: drawBarrelEnd()}), burlap: toon({map: drawBurlap()}),
    canLab: toon({map: drawCanLabel()}), boxLab: toon({map: drawBoxLabel()}), plain: toon({color: '#fff'}), prices: toon({map: prices, transparent: true, alphaTest: 0.5}),
    apple: toon({color: '#d83a2a'}), orange: toon({color: '#f2992a'}), cabbage: toon({color: '#7aa04a'}), bread: toon({color: '#d9a04a'}), bottle: toon({color: '#5b9aa0'}), paint: toon({color: '#2f6f73'}),
    weed: new THREE.MeshToonMaterial({gradientMap: ramp, color: '#a8783a', wireframe: true}), weedS: toon({color: '#8a5a28'}),
    coin: new THREE.MeshBasicMaterial({map: drawCoin(), transparent: true, alphaTest: 0.5}),
    bulb: new THREE.MeshBasicMaterial({map: drawBulb(), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide}),
    pig: toon({map: pigTex(true)}), pigDisc: toon({map: pigTex(false)}),
    posterHelp: plq([['HELP YOURSELF', 1.2, '#b2391f'], ['TAKE WHAT YOU NEED', 0.7, '#241726']], {w: 1024, h: 448, bg: '#f2e3c0', border: '#b2391f', inner: '#27493f'}),
    posterCash: plq([['CASH AND CARRY', 1.1, '#f6e7b4'], ['NO DELIVERY BOY · NO CREDIT', 0.65, '#e9b64a']], {w: 1024, h: 448, bg: '#27493f', border: '#e9b64a'}),
    posterPrices: plq([['EVERY ITEM MARKED', 1, '#27493f'], ['PLAIN PRICE TAGS', 0.8, '#b2391f']], {w: 1024, h: 448, bg: '#fbf3e0', border: '#27493f', inner: '#b2391f'}),
    posterNoClerk: plq([['NO CLERKS', 1.1, '#f6e7b4'], ['TO WAIT FOR', 0.9, '#e9b64a']], {w: 1024, h: 448, bg: '#b2391f', border: '#f6e7b4'}),
    entrance: plq([['ENTRANCE →', 1, '#f6e7b4']], {w: 768, h: 192, bg: '#27493f', border: '#e9b64a'}),
    exitSign: plq([['← EXIT', 1, '#f6e7b4']], {w: 768, h: 192, bg: '#27493f', border: '#e9b64a'}),
    payHere: plq([['PAY HERE', 1, '#f6e7b4'], ['CASH AND CARRY', 0.55, '#e9b64a']], {w: 1024, h: 384, bg: '#b2391f', border: '#f6e7b4'}),
    oneWay: plq([['ONE WAY', 1, '#f6e7b4'], ['PLEASE KEEP MOVING', 0.55, '#e9b64a']], {w: 1024, h: 384, bg: '#27493f', border: '#e9b64a'}),
    aisle: ['CANNED GOODS', 'COFFEE & TEA', 'FLOUR & SUGAR', 'SOAP & CLEANERS'].map((t) => plq([[t, 1, '#f6e7b4']], {w: 1024, h: 224, bg: '#27493f', border: '#e9b64a'})),
    rivalSign: plq([["SMITH'S GROCERY", 1.2, '#f2e3c0'], ['EST. 1898', 0.6, '#e9b64a']], {w: 1400, h: 384, bg: '#5a3a2a', border: '#e9b64a'}),
    rivalAsk: plq([['ASK THE CLERK', 1, '#5a3a2a'], ['PLEASE DO NOT TOUCH', 0.6, '#b2391f']], {w: 1024, h: 448, bg: '#efe0c0', border: '#5a3a2a'}),
    rivalCredit: plq([['CREDIT GIVEN', 1, '#f2e3c0'], ['PAY EVERY SATURDAY', 0.6, '#e9b64a']], {w: 1024, h: 448, bg: '#5a3a2a', border: '#e9b64a'}),
    rivalWait: plq([['PLEASE WAIT', 1, '#b2391f'], ['YOUR TURN', 1, '#241726']], {w: 768, h: 448, bg: '#f2e3c0', border: '#b2391f'}),
    crateLabel: plq([['MEMPHIS', 1, '#5a3a2a'], ['APPLES', 0.8, '#b2391f']], {w: 512, h: 320, bg: '#d8b078', border: '#5a3a2a'}),
    winSelf: new THREE.MeshBasicMaterial({map: letterTex(['SELF-SERVICE']), transparent: true, alphaTest: 0.08}),
    winHelp: new THREE.MeshBasicMaterial({map: letterTex(['HELP', 'YOURSELF']), transparent: true, alphaTest: 0.08}),
    arrow: new THREE.MeshBasicMaterial({map: arrowTex(), transparent: true, alphaTest: 0.08, depthWrite: false}),
    bag: toon({color: '#c9a068'}), pigPink: toon({color: '#f2a0a8'}),
    cal: [1, 2, 3].map((d) => toon({map: drawCalendar(d)})),
  };
  return mats;
}, []);
type Mats = ReturnType<typeof useMats>;
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 14), plane = new THREE.PlaneGeometry(1, 1), circ = new THREE.CircleGeometry(1, 24);
const weedG = [new THREE.IcosahedronGeometry(0.2, 1), new THREE.TorusGeometry(0.2, 0.012, 4, 14), new THREE.TorusGeometry(0.19, 0.012, 4, 14), new THREE.TorusGeometry(0.21, 0.012, 4, 14)];

// ---------- shelf runs: products (instanced) ----------
type Run = {ax: 'x' | 'z'; u0: number; len: number; base: number; dir: 1 | -1; levels: number; yb: number; pitch: number; seed: number; depth?: number; top?: boolean; cx?: number};
const RUNS: Run[] = [
  // central gondolas, inner faces (centre aisle x -1.13..1.13)
  {ax: 'z', u0: -11.85, len: 9.6, base: -1.3, dir: 1, levels: 4, yb: 0.2, pitch: 0.48, seed: 7, top: true},
  {ax: 'z', u0: -11.85, len: 9.6, base: 1.3, dir: -1, levels: 4, yb: 0.2, pitch: 0.48, seed: 31, top: true},
  // gondola outer faces (side aisles) - goods all round, as in the first self-service store
  {ax: 'z', u0: -11.85, len: 9.6, base: -1.87, dir: -1, levels: 4, yb: 0.2, pitch: 0.48, seed: 41},
  {ax: 'z', u0: -11.85, len: 9.6, base: 1.87, dir: 1, levels: 4, yb: 0.2, pitch: 0.48, seed: 53},
  // side-wall shelves (side aisles x -3.55..-2.04 and 2.04..3.55)
  {ax: 'z', u0: -11.5, len: 8.0, base: -3.72, dir: 1, levels: 4, yb: 0.2, pitch: 0.48, seed: 61},
  {ax: 'z', u0: -11.5, len: 8.0, base: 3.72, dir: -1, levels: 4, yb: 0.2, pitch: 0.48, seed: 71},
  {ax: 'x', u0: -3.9, len: 1.15, base: -13.7, dir: 1, levels: 4, yb: 0.2, pitch: 0.48, seed: 5},
  {ax: 'x', u0: -0.8, len: 4.7, base: -13.7, dir: 1, levels: 4, yb: 0.2, pitch: 0.48, seed: 9},
  {ax: 'z', u0: 0.55, len: 2.1, base: -3.72, dir: 1, levels: 3, yb: 0.95, pitch: 0.42, seed: 13},
];
const wpos = (r: Run, u: number, v: number, y: number): V3 => (r.ax === 'z' ? [r.base + r.dir * v, y, u] : [u, y, r.base + r.dir * v]);
const wsz = (r: Run, su: number, sy: number, sv: number): V3 => (r.ax === 'z' ? [sv, sy, su] : [su, sy, sv]);
type It = {p: V3; s: V3; c: string};
const inst = (g: THREE.BufferGeometry, mat: THREE.Material, items: It[], shadow = false) => {
  const m = new THREE.InstancedMesh(g, mat, Math.max(items.length, 1)); m.count = items.length; const o = new THREE.Object3D();
  items.forEach((it, i) => { o.position.set(...it.p); o.scale.set(...it.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, new THREE.Color(it.c)); });
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; m.castShadow = shadow; return m;
};
const CANS = ['#d0532f', '#f2b234', '#3f8a86', '#e9a090', '#b2391f', '#5b7fb5', '#7aa04a', '#e8483a', '#c9b25a'];
const BOXC = ['#f2c050', '#e8483a', '#5b9ac5', '#f2e3c0', '#7aa04a', '#d0532f', '#e08a5a', '#9a7ab5'];
const JARC = ['#b2391f', '#e8a02a', '#7aa04a', '#c9a068', '#8a3a5a'], BOTC = ['#4d8f5a', '#b8742a', '#5b8fb5', '#f2efe6', '#8a4a3a'], PRODC = ['#d83a2a', '#f2992a', '#e6d23a', '#8fb04a', '#d83a2a'];
const Products: React.FC<{m: Mats}> = ({m}) => {
  const meshes = useMemo(() => {
    const B: Record<string, It[]> = {can: [], box: [], sack: [], crate: [], jarB: [], jarL: [], botB: [], botN: [], prod: [], loaf: [], card: []};
    for (const r of RUNS) {
      let k = r.seed; const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647), pk = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
      const put = (b: string, u: number, y: number, su: number, sy: number, sv: number, c: string) => B[b].push({p: wpos(r, u, 0.14 - sv / 2 - 0.012, y), s: wsz(r, su, sy, sv), c});
      for (let l = 0; l < r.levels; l++) {
        const yb = r.yb + l * r.pitch; let u = r.u0 + 0.03; const end = r.u0 + r.len - 0.05;
        const pool = l === 0 && r.yb < 0.5 ? ['sack', 'crate', 'sack', 'crate', 'box', 'can'] : l === r.levels - 1 ? ['box', 'box', 'loaf', 'jar', 'can', 'bottle'] : ['can', 'can', 'box', 'jar', 'bottle', 'bigtin', 'box'];
        while (u < end - 0.1) {
          const t = pk(pool); let adv = 0.2;
          if (t === 'can' || t === 'bigtin') { const big = t === 'bigtin', d = big ? 0.17 : 0.075 + rnd() * 0.03, h = big ? 0.2 : 0.11 + rnd() * 0.04, n = big ? 2 + Math.floor(rnd() * 2) : 3 + Math.floor(rnd() * 4), st = Math.min(3, Math.floor(0.39 / h)), c = pk(CANS), stacks = big ? 1 + Math.floor(rnd() * 2) : Math.max(1, st - Math.floor(rnd() * 2));
            for (let i = 0; i < n; i++) for (let s = 0; s < stacks; s++) put('can', u + d / 2 + i * (d + 0.004), yb + h / 2 + s * h, d, h, d, i % 3 === 2 && rnd() < 0.5 ? pk(CANS) : c); adv = n * (d + 0.004) + 0.03; }
          else if (t === 'box') { const n = 2 + Math.floor(rnd() * 3), w = 0.1 + rnd() * 0.05, h = 0.2 + rnd() * 0.17, dp = 0.08 + rnd() * 0.07, c = pk(BOXC); for (let i = 0; i < n; i++) put('box', u + w / 2 + i * (w + 0.006), yb + h / 2, w, h, dp, i % 2 ? pk(BOXC) : c); adv = n * (w + 0.006) + 0.03; }
          else if (t === 'jar') { const n = 2 + Math.floor(rnd() * 2), c = pk(JARC); for (let i = 0; i < n; i++) { const x = u + 0.06 + i * 0.125; put('jarB', x, yb + 0.075, 0.1, 0.15, 0.1, c); put('jarL', x, yb + 0.16, 0.105, 0.03, 0.105, i % 2 ? '#c9d1da' : '#b2391f'); } adv = n * 0.125 + 0.04; }
          else if (t === 'bottle') { const n = 3 + Math.floor(rnd() * 3), c = pk(BOTC); for (let i = 0; i < n; i++) { const x = u + 0.04 + i * 0.085; put('botB', x, yb + 0.08, 0.065, 0.16, 0.065, c); put('botN', x, yb + 0.2, 0.03, 0.08, 0.03, c); } adv = n * 0.085 + 0.04; }
          else if (t === 'sack') { const w = 0.3 + rnd() * 0.08, h = 0.28 + rnd() * 0.1; put('sack', u + w / 2, yb + h / 2, w, h, 0.26, pk(['#ffffff', '#f2e3c0', '#e9d0a8', '#ffffff'])); adv = w + 0.04; }
          else if (t === 'crate') { const w = 0.42, h = 0.17; put('crate', u + w / 2, yb + h / 2, w, h, 0.28, '#ffffff'); const c = pk(PRODC), big = rnd() < 0.25;
            for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) B.prod.push({p: wpos(r, u + 0.06 + a * 0.1, 0.14 - 0.07 - b * 0.1, yb + h + 0.03), s: wsz(r, 0.11, 0.1, 0.11), c: big ? '#8fb04a' : c});
            for (let a = 0; a < 3; a++) B.prod.push({p: wpos(r, u + 0.11 + a * 0.1, 0.14 - 0.12, yb + h + 0.1), s: wsz(r, 0.1, 0.1, 0.1), c: big ? '#7aa04a' : pk(PRODC)}); adv = w + 0.05; }
          else if (t === 'loaf') { const n = 2 + Math.floor(rnd() * 2); for (let i = 0; i < n; i++) B.loaf.push({p: wpos(r, u + 0.12 + i * 0.25, 0.14 - 0.07, yb + 0.05), s: wsz(r, 0.22, 0.1, 0.12), c: pk(['#d9a04a', '#c4863a', '#e8b868'])}); adv = n * 0.25 + 0.04; }
          u += adv;
        }
      }
      // overstock boxes on top of the shelving (aisle runs)
      if (r.top) for (let u = r.u0 + 0.1; u < r.u0 + r.len - 0.3;) { const w = 0.25 + rnd() * 0.3, h = 0.14 + rnd() * 0.14; if (rnd() < 0.55) B.card.push({p: wpos(r, u + w / 2, -0.04, r.yb + r.levels * r.pitch + 0.1 + h / 2), s: wsz(r, w, h, 0.22), c: pk(['#c9a068', '#b8864e', '#d8b078', '#a8683a'])}); u += w + 0.08 + rnd() * 0.3; }
    }
    return [
      inst(cyl16, m.canLab, B.can), inst(box, m.boxLab, B.box), inst(sph12, m.burlap, B.sack, true), inst(box, m.crate, B.crate, true),
      inst(cyl16, m.plain, B.jarB), inst(cyl16, m.plain, B.jarL), inst(cyl16, m.plain, B.botB), inst(cyl16, m.plain, B.botN), inst(sph12, m.plain, B.prod), inst(sph12, m.plain, B.loaf), inst(box, m.plain, B.card, true),
    ];
  }, [m]);
  return <group>{meshes.map((o, i) => <primitive key={i} object={o} />)}</group>;
};

/** Smith's back shelves: labelled goods in rows behind the counter (instanced, same product system as the main store) */
const OldShelves: React.FC<{m: Mats}> = ({m}) => {
  const meshes = useMemo(() => {
    const B: Record<string, It[]> = {can: [], box: [], jarB: [], jarL: [], botB: [], botN: [], sack: []};
    let k = 1234; const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647), pk = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
    for (let l = 0; l < 4; l++) { const yb = 0.25 + l * 0.48; let x = 10.42;
      while (x < 13.45) { const t = pk(l === 0 ? ['sack', 'box', 'can'] : ['can', 'can', 'box', 'jar', 'bottle']);
        if (t === 'can') { const n = 3 + Math.floor(rnd() * 3), c = pk(CANS); for (let i = 0; i < n; i++) for (let st = 0; st < 2; st++)
          B.can.push({p: [x + 0.045 + i * 0.095, yb + 0.065 + st * 0.13, -1.18], s: [0.085, 0.13, 0.085], c}); x += n * 0.095 + 0.04; }
        else if (t === 'box') { const n = 2 + Math.floor(rnd() * 2), c = pk(BOXC); for (let i = 0; i < n; i++)
          B.box.push({p: [x + 0.07 + i * 0.145, yb + 0.16, -1.18], s: [0.13, 0.32, 0.1], c: i % 2 ? pk(BOXC) : c}); x += n * 0.145 + 0.04; }
        else if (t === 'jar') { const n = 3, c = pk(JARC); for (let i = 0; i < n; i++) { B.jarB.push({p: [x + 0.06 + i * 0.125, yb + 0.075, -1.18], s: [0.1, 0.15, 0.1], c});
          B.jarL.push({p: [x + 0.06 + i * 0.125, yb + 0.16, -1.18], s: [0.105, 0.03, 0.105], c: '#b2391f'}); } x += n * 0.125 + 0.04; }
        else if (t === 'bottle') { const n = 4, c = pk(BOTC); for (let i = 0; i < n; i++) { B.botB.push({p: [x + 0.04 + i * 0.085, yb + 0.08, -1.18], s: [0.065, 0.16, 0.065], c});
          B.botN.push({p: [x + 0.04 + i * 0.085, yb + 0.2, -1.18], s: [0.03, 0.08, 0.03], c}); } x += n * 0.085 + 0.04; }
        else { B.sack.push({p: [x + 0.17, yb + 0.17, -1.2], s: [0.34, 0.34, 0.28], c: '#ffffff'}); x += 0.42; } } }
    return [inst(cyl16, m.canLab, B.can), inst(box, m.boxLab, B.box), inst(cyl16, m.plain, B.jarB), inst(cyl16, m.plain, B.jarL),
      inst(cyl16, m.plain, B.botB), inst(cyl16, m.plain, B.botN), inst(sph12, m.burlap, B.sack, true)];
  }, [m]);
  return <group>
    <M m={m.shelf} p={[12, 1.18, -1.42]} s={[3.5, 2.15, 0.04]} />
    {[0, 1, 2, 3, 4].map((l) => <M key={l} m={m.shelfBoard} p={[12, 0.23 + l * 0.48, -1.24]} s={[3.5, 0.04, 0.4]} />)}
    {[10.28, 11.15, 12, 12.85, 13.72].map((x) => <M key={x} m={m.woodD} p={[x, 1.18, -1.06]} s={[0.055, 2.15, 0.055]} />)}
    <M m={m.trim} p={[12, 2.32, -1.2]} s={[3.6, 0.1, 0.46]} />
    {meshes.map((o, i) => <primitive key={i} object={o} />)}
  </group>;
};

// ---------- Piggly Wiggly dressing components ----------
/** framed poster: backing board + printed plane offset in front (never coplanar, text faces local +z) */
const Poster: React.FC<{m: Mats; mat: THREE.Material; p: V3; ry?: number; w: number; h: number}> = ({m, mat, p, ry = 0, w, h}) => (
  <group position={p} rotation={[0, ry, 0]}>
    <M m={m.woodD} p={[0, 0, -0.022]} s={[w + 0.07, h + 0.07, 0.03]} sh={false} />
    <M m={mat} g={plane} p={[0, 0, 0.004]} s={[w, h, 1]} sh={false} rc={false} />
  </group>
);
/** double-sided hanging sign (each face readable from its own side) with rods to the ceiling */
const HangSign: React.FC<{m: Mats; mat: THREE.Material; p: V3; w: number; h: number; drop?: number}> = ({m, mat, p, w, h, drop = 0.55}) => (
  <group position={p}>
    <M m={m.woodD} p={[0, 0, 0]} s={[w + 0.06, h + 0.06, 0.025]} sh={false} />
    <M m={mat} g={plane} p={[0, 0, 0.02]} s={[w, h, 1]} sh={false} rc={false} />
    <M m={mat} g={plane} p={[0, 0, -0.02]} s={[w, h, 1]} r={[0, Math.PI, 0]} sh={false} rc={false} />
    {[-w / 2 + 0.12, w / 2 - 0.12].map((x) => <Tb key={x} a={[x, h / 2, 0]} b={[x, h / 2 + drop, 0]} r={0.009} m={m.iron} />)}
  </group>
);
/** entrance turnstile + entry/exit lane rails just inside the door (entry lane x 0..1.2, exit lane x -1.2..0, z 2.55..3.85) */
const Turnstile: React.FC<{m: Mats}> = ({m}) => (
  <group>
    {[0, 1.2].map((x) => <group key={x}>
      {[2.6, 3.2, 3.8].map((z) => <group key={z}><M m={m.chrome} g={cyl} p={[x, 0.46, z]} s={[0.028, 0.92, 0.028]} /><M m={m.iron} g={cyl} p={[x, 0.03, z]} s={[0.09, 0.06, 0.09]} sh={false} />
        <mesh geometry={sph} material={m.brass} position={[x, 0.95, z]} scale={0.04} /></group>)}
      <Tb a={[x, 0.9, 2.6]} b={[x, 0.9, 3.8]} r={0.02} m={m.chrome} /><Tb a={[x, 0.5, 2.6]} b={[x, 0.5, 3.8]} r={0.013} m={m.chrome} />
    </group>)}
    <group position={[0.6, 0, 3.2]}>
      <M m={m.iron} g={cyl} p={[0, 0.04, 0]} s={[0.17, 0.08, 0.17]} /><M m={m.chrome} g={cyl} p={[0, 0.48, 0]} s={[0.045, 0.88, 0.045]} />
      <M m={m.brass} g={cyl} p={[0, 0.9, 0]} s={[0.085, 0.14, 0.085]} /><mesh geometry={sph} material={m.brass} position={[0, 1.0, 0]} scale={0.05} />
      {[0.5, 0.5 + 2.094, 0.5 + 4.189].map((a, i) => { const dx = Math.cos(a) * 0.47, dz = Math.sin(a) * 0.47; return <group key={i}>
        <Tb a={[0, 0.88, 0]} b={[dx, 0.88, dz]} r={0.016} m={m.chrome} /><Tb a={[dx, 0.88, dz]} b={[dx, 0.42, dz]} r={0.013} m={m.chrome} />
        <Tb a={[0, 0.45, 0]} b={[dx, 0.45, dz]} r={0.011} m={m.chrome} /><mesh geometry={sph} material={m.red} position={[dx, 0.9, dz]} scale={0.028} /></group>; })}
    </group>
    <Poster m={m} mat={m.entrance} p={[0.6, 2.32, 3.88]} w={1.15} h={0.29} />
    <Poster m={m} mat={m.exitSign} p={[-0.6, 2.32, 3.88]} ry={Math.PI} w={1.15} h={0.29} />
  </group>
);
/** stack of nested wire shopping baskets (the take-a-basket pile) */
const BasketStack: React.FC<{m: Mats; p: V3; n?: number}> = ({m, p, n = 5}) => (
  <group position={p}>
    <M m={m.woodD} p={[0, 0.03, 0]} s={[0.62, 0.06, 0.46]} />
    {Array.from({length: n}, (_, i) => <group key={i} position={[0, 0.2 + i * 0.095, 0]} rotation={[0, (i % 2 ? 0.06 : -0.05), 0]}><Basket m={m} p={[0, 0, 0]} fill={0} /></group>)}
  </group>
);
/** slatted wooden hand baskets, stacked */
const WoodBaskets: React.FC<{m: Mats; p: V3}> = ({m, p}) => (
  <group position={p}>{[0, 1, 2, 3].map((i) => <group key={i} position={[0, 0.1 + i * 0.11, 0]} rotation={[0, i % 2 ? 0.08 : -0.06, 0]}>
    {[0, 1, 2].map((j) => <M key={'f' + j} m={m.crate} p={[0, -0.05 + j * 0.055, 0.17]} s={[0.46, 0.04, 0.02]} sh={false} />)}
    {[0, 1, 2].map((j) => <M key={'b' + j} m={m.crate} p={[0, -0.05 + j * 0.055, -0.17]} s={[0.46, 0.04, 0.02]} sh={false} />)}
    <M m={m.crate} p={[0, -0.085, 0]} s={[0.46, 0.03, 0.36]} sh={false} />
    {[-0.22, 0.22].map((x) => <M key={x} m={m.woodD} p={[x, 0, 0]} s={[0.03, 0.17, 0.36]} sh={false} />)}
    <Tb a={[-0.22, 0.08, 0]} b={[0, 0.24, 0]} r={0.011} m={m.woodD} /><Tb a={[0.22, 0.08, 0]} b={[0, 0.24, 0]} r={0.011} m={m.woodD} />
  </group>)}</group>
);
/** barrel with iron hoops */
const Barrel: React.FC<{m: Mats; p: V3; s?: number}> = ({m, p, s = 1}) => (
  <group position={p} scale={s}>
    <M m={m.barrel} g={cyl16} p={[0, 0.3, 0]} s={[0.56, 0.6, 0.56]} />
    {[0.12, 0.48].map((y) => <M key={y} m={m.iron} g={cyl16} p={[0, y, 0]} s={[0.585, 0.035, 0.585]} sh={false} />)}
    <M m={m.cream} g={cyl16} p={[0, 0.61, 0]} s={[0.52, 0.02, 0.52]} sh={false} />
  </group>
);
/** produce crate with stencilled label + fruit */
const ProduceCrate: React.FC<{m: Mats; p: V3; ry?: number; fruit: THREE.Material}> = ({m, p, ry = 0, fruit}) => (
  <group position={p} rotation={[0, ry, 0]}>
    <M m={m.crate} p={[0, 0.11, 0]} s={[0.58, 0.22, 0.42]} />
    <M m={m.crateLabel} g={plane} p={[0, 0.11, 0.215]} s={[0.4, 0.18, 1]} sh={false} rc={false} />
    {[0, 1, 2, 3].map((a) => [0, 1].map((b) => <mesh key={a + '_' + b} geometry={sph12} material={fruit} position={[-0.2 + a * 0.135, 0.26, -0.1 + b * 0.19]} scale={0.13} castShadow />))}
  </group>
);

// ---------- the set ----------
const M: React.FC<{g?: THREE.BufferGeometry; m: THREE.Material; p: V3; s: V3; r?: V3; sh?: boolean; rc?: boolean}> = ({g = box, m, p, s, r, sh = true, rc = true}) =>
  <mesh geometry={g} material={m} position={p} scale={s} rotation={r} castShadow={sh} receiveShadow={rc} />;
const Tb: React.FC<{a: V3; b: V3; r?: number; m: THREE.Material; sq?: boolean}> = ({a, b, r = 0.012, m, sq}) => {
  const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize());
  return <mesh geometry={sq ? box : cyl} material={m} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} quaternion={q} scale={sq ? [r * 2, len, r * 2] : [r, len, r]} castShadow />;
};
/** window with daylight glass, frame, mullions, sill. +z of the group = the side the frame/sill stick out to. */
const Win: React.FC<{m: Mats; p: V3; ry?: number; w: number; h: number; gx?: number; gy?: number; frame?: THREE.Material; glass?: THREE.Material; curtain?: boolean}> = ({m, p, ry = 0, w, h, gx = 2, gy = 3, frame, glass, curtain}) => {
  const fm = frame ?? m.trim, t = 0.09, mu: React.ReactNode[] = [];
  for (let i = 1; i < gx; i++) mu.push(<M key={'v' + i} m={fm} p={[-w / 2 + (w * i) / gx, 0, 0.03]} s={[0.035, h, 0.05]} sh={false} />);
  for (let i = 1; i < gy; i++) mu.push(<M key={'h' + i} m={fm} p={[0, -h / 2 + (h * i) / gy, 0.03]} s={[w, 0.035, 0.05]} sh={false} />);
  return (
    <group position={p} rotation={[0, ry, 0]}>
      <M m={glass ?? m.day} g={plane} p={[0, 0, 0.005]} s={[w, h, 1]} sh={false} rc={false} />
      <M m={fm} p={[0, h / 2 + t / 2, 0.04]} s={[w + 2 * t, t, 0.09]} /><M m={fm} p={[0, -h / 2 - t / 2, 0.04]} s={[w + 2 * t, t, 0.09]} />
      <M m={fm} p={[-w / 2 - t / 2, 0, 0.04]} s={[t, h, 0.09]} /><M m={fm} p={[w / 2 + t / 2, 0, 0.04]} s={[t, h, 0.09]} />
      <M m={fm} p={[0, -h / 2 - t - 0.02, 0.1]} s={[w + 0.34, 0.05, 0.2]} />
      {mu}
      {curtain && <><M m={m.cloth} p={[-w / 2 + 0.06, 0, 0.14]} s={[0.2, h * 0.96, 0.05]} sh={false} /><M m={m.cloth} p={[w / 2 - 0.06, 0, 0.14]} s={[0.2, h * 0.96, 0.05]} sh={false} /><M m={m.cloth} p={[0, h / 2 - 0.08, 0.15]} s={[w + 0.1, 0.2, 0.06]} sh={false} /></>}
    </group>
  );
};
/** glazed shop door: kick panels, rails, brass push bar. z0 = plane of the glass, dz = +1 faces +z (street), -1 faces -z (store) */
const DoorFace: React.FC<{m: Mats; z: number; dz: number; fm: THREE.Material; gl: THREE.Material}> = ({m, z, dz, fm, gl}) => (
  <group position={[0, 0, z]} scale={[1, 1, dz]}>
    <M m={gl} g={plane} p={[0, 1.45, 0]} s={[2.34, 1.7, 1]} sh={false} rc={false} /><M m={gl} g={plane} p={[0, 2.45, 0]} s={[2.34, 0.3, 1]} sh={false} rc={false} />
    <M m={fm} p={[0, 0.3, 0.03]} s={[2.4, 0.6, 0.07]} />
    {[-1.2, -0.55, 0.55, 1.2].map((x) => <M key={x} m={fm} p={[x, 1.3, 0.04]} s={[0.1, 2.6, 0.09]} />)}
    <M m={fm} p={[0, 2.3, 0.04]} s={[2.4, 0.1, 0.09]} /><M m={fm} p={[0, 0.62, 0.04]} s={[2.4, 0.08, 0.09]} /><M m={fm} p={[0, 2.62, 0.04]} s={[2.5, 0.1, 0.09]} />
    {[0.4, -0.4].map((x) => <Tb key={x} a={[x, 0.85, 0.12]} b={[x, 1.35, 0.12]} r={0.016} m={m.brass} />)}
    <M m={m.brass} p={[0.0, 0.3, 0.075]} s={[1.0, 0.16, 0.01]} sh={false} />
  </group>
);
const Pendant: React.FC<{m: Mats; p: V3; s?: number}> = ({m, p, s = 1}) => (
  <group position={p} scale={s}>
    <M m={m.iron} g={cyl} p={[0, 0.3, 0]} s={[0.008, 0.6, 0.008]} sh={false} rc={false} /><M m={m.iron} g={cyl} p={[0, 0.6, 0]} s={[0.05, 0.03, 0.05]} sh={false} rc={false} />
    <M m={m.shade} g={cone} p={[0, 0.1, 0]} s={[0.46, 0.2, 0.46]} sh={false} rc={false} /><M m={m.iron} g={cyl} p={[0, 0.21, 0]} s={[0.025, 0.04, 0.025]} sh={false} rc={false} />
    <M m={m.lamp} g={circ} p={[0, 0.0, 0]} s={[0.2, 0.2, 1]} r={[Math.PI / 2, 0, 0]} sh={false} rc={false} /><M m={m.lamp} g={sph} p={[0, -0.04, 0]} s={[0.07, 0.07, 0.07]} sh={false} rc={false} />
  </group>
);
const PriceCards: React.FC<{m: Mats}> = ({m}) => {
  const meshes = useMemo(() => {
    const out: THREE.InstancedMesh[] = [], k0 = [[], [], [], []] as {p: V3; ry: number}[][]; let k = 99; const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647);
    for (const r of RUNS) for (let l = 0; l < r.levels; l++) for (let u = r.u0 + 0.22; u < r.u0 + r.len - 0.1; u += 0.42 + rnd() * 0.38) k0[Math.floor(rnd() * 4)].push({p: wpos(r, u, 0.175, r.yb + l * r.pitch), ry: r.ax === 'z' ? r.dir * Math.PI / 2 : 0});
    k0.forEach((arr, i) => { const g = plane.clone(); const a = g.attributes.uv; for (let j = 0; j < a.count; j++) a.setX(j, i * 0.25 + a.getX(j) * 0.25); const mm = new THREE.InstancedMesh(g, m.prices, Math.max(1, arr.length)); mm.count = arr.length; const o = new THREE.Object3D();
      arr.forEach((it, j) => { o.position.set(it.p[0], it.p[1] - 0.055, it.p[2]); o.rotation.set(0, it.ry, 0); o.scale.set(0.14, 0.085, 1); o.updateMatrix(); mm.setMatrixAt(j, o.matrix); }); mm.frustumCulled = false; out.push(mm); });
    return out;
  }, [m]);
  return <group>{meshes.map((o, i) => <primitive key={i} object={o} />)}</group>;
};
const ShelfUnits: React.FC<{m: Mats}> = ({m}) => (
  <group>
    {RUNS.map((r, ri) => {
      const aisle = !!r.top, uc = r.u0 + r.len / 2, y0 = r.yb - 0.02, H = r.levels * r.pitch, els: React.ReactNode[] = [];
      for (let l = 0; l <= r.levels; l++) { els.push(<M key={'b' + l} m={m.shelfBoard} p={wpos(r, uc, -0.03, y0 + l * r.pitch)} s={wsz(r, r.len, 0.04, 0.36)} />);
        if (l < r.levels) els.push(<M key={'l' + l} m={m.trim} p={wpos(r, uc, 0.158, y0 + l * r.pitch + 0.0275)} s={wsz(r, r.len, 0.055, 0.02)} sh={false} />); }
      const n = Math.round(r.len / 1.6);
      for (let i = 0; i <= n; i++) els.push(<M key={'u' + i} m={m.woodD} p={wpos(r, r.u0 + (r.len * i) / n, 0.18, y0 + H / 2 + 0.03)} s={wsz(r, 0.05, H + 0.1, 0.05)} />);
      if (aisle) {
        els.push(<M key="slab" m={m.shelf} p={[r.base * (1.5 / 1.3), 1.0, -7.1]} s={[0.12, 2.0, 9.8]} />);
        els.push(<M key="cor" m={m.trim} p={wpos(r, uc, 0.03, y0 + H + 0.08)} s={wsz(r, r.len + 0.05, 0.1, 0.46)} />);
        els.push(<M key="cor2" m={m.woodD} p={wpos(r, uc, 0.255, y0 + H + 0.06)} s={wsz(r, r.len + 0.05, 0.06, 0.03)} sh={false} />);
        [0, 1, 2, 3].forEach((i) => { els.push(<M key={'ad' + i} m={m.ad[(i + ri * 2 + 1) % 6]} p={wpos(r, -11.0 + i * 2.5, 0.12, y0 + H + 0.35)} s={wsz(r, 0.95, 0.36, 0.035)} />);
          els.push(<M key={'adb' + i} m={m.ad[(i + ri * 2 + 4) % 6]} p={wpos(r, -11.0 + i * 2.5, -0.52, y0 + H + 0.35)} s={wsz(r, 0.95, 0.36, 0.035)} />);
          els.push(<M key={'ads' + i} m={m.woodD} p={wpos(r, -11.0 + i * 2.5, -0.2, y0 + H + 0.16)} s={wsz(r, 0.05, 0.22, 0.7)} sh={false} />); });
        els.push(<M key="endcap" m={m.woodD} p={wpos(r, r.u0 + r.len + 0.03, -0.03, y0 + H / 2 + 0.03)} s={wsz(r, 0.05, H + 0.1, 0.4)} />);
      } else els.push(<M key="panel" m={m.shelf} p={wpos(r, uc, -0.2, y0 + H / 2 + 0.03)} s={wsz(r, r.len, H + 0.1, 0.03)} />);
      return <group key={ri}>{els}</group>;
    })}
  </group>
);

const Set: React.FC<{m: Mats; f: number}> = ({m, f}) => {
  const k = moodAt(f);
  m.day.color.setRGB(1.25 - 1.0 * k, 1.2 - 0.88 * k, 1.1 - 0.5 * k); m.disp.color.setRGB(0.95 - 0.55 * k, 0.9 - 0.5 * k, 0.85 - 0.3 * k); m.sky.color.setRGB(1 - 0.78 * k, 1 - 0.72 * k, 1 - 0.55 * k);
  m.chrome.color.set('#ffffff').lerp(new THREE.Color('#8091c8'), k); m.brass.color.set('#ffffff').lerp(new THREE.Color('#8091c8'), k);
  const pend: V3[] = [[0, 2.95, -10], [0, 2.95, -6], [0, 2.95, -2], [0, 2.95, 1.5], [-2.4, 2.95, 1.6], [2.6, 2.95, 1.5]];
  return (
    <group>
      {/* ---- store shell ---- */}
      <M m={m.floor} g={plane} p={[0, 0, -5]} s={[8, 18, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
      <M m={m.wall} p={[0, 1.8, -14]} s={[8, 3.6, 0.1]} />
      <M m={m.wallS} p={[-4, 1.8, -5]} s={[0.1, 3.6, 18]} /><M m={m.wallS} p={[4, 1.8, -5]} s={[0.1, 3.6, 18]} />
      <M m={m.wall} p={[-2.6, 1.8, 4]} s={[2.8, 3.6, 0.1]} /><M m={m.wall} p={[2.6, 1.8, 4]} s={[2.8, 3.6, 0.1]} /><M m={m.wall} p={[0, 3.1, 4]} s={[2.4, 1.0, 0.1]} />
      <M m={m.tin} g={plane} p={[0, 3.6, -5]} s={[8, 18, 1]} r={[Math.PI / 2, 0, 0]} sh={false} rc={false} />
      {[-13, -10, -7, -4, -1, 2].map((z) => <M key={z} m={m.woodD} p={[0, 3.5, z]} s={[8, 0.2, 0.26]} sh={false} rc={false} />)}
      <M m={m.woodD} p={[0, 3.5, -13.95]} s={[8, 0.2, 0.1]} sh={false} rc={false} />
      <M m={m.roof} p={[0, 3.72, -5]} s={[8.2, 0.2, 18.4]} sh={false} />
      {pend.map((p, i) => <Pendant key={i} m={m} p={p} s={i > 3 ? 0.8 : 1} />)}
      <M m={m.woodD} p={[-3.95, 0.07, -5]} s={[0.1, 0.14, 18]} sh={false} /><M m={m.woodD} p={[3.95, 0.07, -5]} s={[0.1, 0.14, 18]} sh={false} />
      {/* ---- shelving, products, ads ---- */}
      <ShelfUnits m={m} /><Products m={m} /><PriceCards m={m} />
      {/* ---- self-service dressing: posters, hanging aisle signs, one-way floor arrows ---- */}
      <Poster m={m} mat={m.posterHelp} p={[-2.4, 2.78, 3.93]} ry={Math.PI} w={1.7} h={0.74} />
      <Poster m={m} mat={m.posterCash} p={[2.4, 2.78, 3.93]} ry={Math.PI} w={1.7} h={0.74} />
      <Poster m={m} mat={m.posterPrices} p={[-3.93, 2.72, -9.25]} ry={Math.PI / 2} w={1.6} h={0.7} />
      <Poster m={m} mat={m.posterNoClerk} p={[3.93, 2.72, -5.75]} ry={-Math.PI / 2} w={1.6} h={0.7} />
      <Poster m={m} mat={m.help} p={[3.93, 1.95, -1.9]} ry={-Math.PI / 2} w={1.15} h={0.58} />
      {[-4.2, -6.7, -9.2, -11.4].map((z, i) => <HangSign key={z} m={m} mat={m.aisle[i]} p={[0, 2.62, z]} w={1.5} h={0.33} drop={0.82} />)}
      <HangSign m={m} mat={m.oneWay} p={[0, 2.42, -1.85]} w={1.25} h={0.47} drop={0.95} />
      {[-2.7, -6.2, -9.7].map((z) => <M key={'ar' + z} m={m.arrow} g={plane} p={[0, 0.008, z]} s={[0.62, 0.62, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} rc={false} />)}
      {[-2.8, 2.8].map((x) => [-3.4, -8.6].map((z) => <M key={x + '_' + z} m={m.arrow} g={plane} p={[x, 0.008, z]} s={[0.55, 0.55, 1]} r={[-Math.PI / 2, 0, Math.PI]} sh={false} rc={false} />))}
      {/* foreground parallax at the aisle mouths: barrels, crates, sacks (side aisles x +-2.8) */}
      <Barrel m={m} p={[-3.5, 0, -2.15]} /><Barrel m={m} p={[3.5, 0, -2.15]} />
      <ProduceCrate m={m} p={[-2.75, 0, -1.95]} ry={0.18} fruit={m.orange} /><ProduceCrate m={m} p={[2.75, 0, -1.95]} ry={-0.15} fruit={m.apple} />
      <M m={m.burlap} g={sph12} p={[-3.45, 0.2, -3.1]} s={[0.52, 0.4, 0.4]} /><M m={m.burlap} g={sph12} p={[3.45, 0.2, -3.1]} s={[0.52, 0.4, 0.4]} />
      <M m={m.burlap} g={sph12} p={[-3.4, 0.55, -3.15]} s={[0.44, 0.34, 0.36]} />
      {/* back-aisle dressing: hand truck + ladder against the rear shelves */}
      <group position={[-3.45, 0, -12.9]} rotation={[0.28, 0.3, 0]}>
        {[-0.18, 0.18].map((x) => <Tb key={x} a={[x, 0, 0]} b={[x, 1.25, 0]} r={0.022} m={m.woodD} sq />)}
        {[0.35, 0.7, 1.05].map((y) => <Tb key={y} a={[-0.18, y, 0]} b={[0.18, y, 0]} r={0.016} m={m.woodD} sq />)}
        <M m={m.iron} p={[0, 0.03, 0.16]} s={[0.42, 0.04, 0.34]} />
        {[-0.24, 0.24].map((x) => <M key={x} m={m.tire} g={cyl} p={[x, 0.12, -0.03]} s={[0.12, 0.05, 0.12]} r={[0, 0, Math.PI / 2]} />)}
      </group>
      <group position={[3.35, 0, -12.75]} rotation={[-0.22, 0, 0]}>
        {[-0.2, 0.2].map((x) => <Tb key={x} a={[x, 0, 0]} b={[x, 2.3, 0]} r={0.024} m={m.woodFrame} sq />)}
        {[0.3, 0.65, 1.0, 1.35, 1.7, 2.05].map((y) => <Tb key={y} a={[-0.2, y, 0]} b={[0.2, y, 0]} r={0.015} m={m.woodFrame} />)}
      </group>
      {/* side-wall decor above the shelves (visible from the aisle) */}
      {[-11, -7.5, -4].map((z, i) => <group key={z}>
        <M m={m.ad[(i + 3) % 6]} p={[-3.93, 2.95, z]} s={[0.04, 0.5, 1.3]} sh={false} /><M m={m.ad[(i + 1) % 6]} p={[3.93, 2.95, z + 0.6]} s={[0.04, 0.5, 1.3]} sh={false} />
        <M m={m.woodD} p={[-3.94, 2.95, z]} s={[0.03, 0.58, 1.38]} sh={false} /><M m={m.woodD} p={[3.94, 2.95, z + 0.6]} s={[0.03, 0.58, 1.38]} sh={false} />
      </group>)}
      <Win m={m} p={[-3.93, 1.75, -1.2]} ry={Math.PI / 2} w={1.3} h={1.2} gx={2} gy={2} curtain /><Win m={m} p={[3.93, 1.75, 0.5]} ry={-Math.PI / 2} w={1.3} h={1.2} gx={2} gy={2} curtain />
      {/* pyramids of cans at the end-caps */}
      <mesh geometry={pyramidG()} material={m.red} position={[-2.2, 0, -1.4]} castShadow /><mesh geometry={pyramidG()} material={m.shade} position={[2.2, 0, -1.4]} castShadow />
      <M m={m.ad[3]} p={[-2.2, 0.62, -1.4]} s={[0.5, 0.2, 0.03]} sh={false} r={[0, 0.3, 0]} /><M m={m.ad[0]} p={[2.2, 0.62, -1.4]} s={[0.5, 0.2, 0.03]} sh={false} r={[0, -0.3, 0]} />
      {/* ---- checkout counter + register ---- */}
      <M m={m.counter} p={[-2.4, 0.45, 1.6]} s={[1.6, 0.9, 0.7]} /><M m={m.counterTop} p={[-2.4, 1.015, 1.6]} s={[1.72, 0.07, 0.84]} />
      <M m={m.woodD} p={[-2.4, 0.04, 1.6]} s={[1.64, 0.08, 0.74]} />
      {[0, 1, 2, 3].map((i) => <group key={i}><M m={m.counterP} p={[-2.4 - 0.6 + i * 0.4, 0.46, 1.955]} s={[0.32, 0.62, 0.03]} /><M m={m.woodD} p={[-2.4 - 0.6 + i * 0.4, 0.46, 1.945]} s={[0.36, 0.66, 0.02]} sh={false} /></group>)}
      <Tb a={[-3.15, 0.16, 2.0]} b={[-1.65, 0.16, 2.0]} r={0.018} m={m.brass} />
      <group position={[-2.6, 1.05, 1.6]}>
        <M m={m.brass} p={[0, 0.1, 0]} s={[0.5, 0.2, 0.42]} /><M m={m.cream} p={[0, 0.07, 0.215]} s={[0.4, 0.04, 0.012]} sh={false} /><M m={m.iron} p={[0, 0.07, 0.222]} s={[0.04, 0.025, 0.01]} sh={false} />
        <M m={m.brass} p={[0, 0.27, -0.02]} s={[0.46, 0.15, 0.34]} /><M m={m.regKeys} g={plane} p={[0, 0.27, 0.16]} s={[0.42, 0.14, 1]} r={[-0.5, 0, 0]} sh={false} />
        <M m={m.brass} p={[0, 0.4, -0.04]} s={[0.34, 0.14, 0.14]} /><M m={m.regTag} g={plane} p={[0, 0.41, 0.032]} s={[0.28, 0.1, 1]} sh={false} /><M m={m.brass} p={[0, 0.49, -0.04]} s={[0.38, 0.035, 0.18]} />
        <mesh geometry={sph} material={m.brass} position={[0, 0.52, -0.04]} scale={0.03} /><Tb a={[0.26, 0.3, 0.0]} b={[0.34, 0.38, 0.0]} r={0.012} m={m.brass} /><mesh geometry={sph} material={m.red} position={[0.34, 0.39, 0]} scale={0.03} />
      </group>
      <group position={[-1.95, 1.05, 1.62]}>
        <M m={m.iron} g={cyl} p={[0, 0.02, 0]} s={[0.14, 0.04, 0.14]} /><M m={m.cream} p={[0, 0.2, -0.02]} s={[0.14, 0.34, 0.1]} /><M m={m.dial} g={plane} p={[0, 0.3, 0.04]} s={[0.2, 0.2, 1]} sh={false} /><M m={m.chrome} g={cyl} p={[0, 0.4, 0]} s={[0.14, 0.015, 0.14]} />
      </group>
      {[[-1.78, 0], [-1.9, 1], [-1.72, 2]].map(([x, i], j) => <group key={j} position={[x as number, 1.05, 1.95 - (j % 2) * 0.1]}><M m={m.plain} g={cyl16} p={[0, 0.08, 0]} s={[0.11, 0.16, 0.11]} sh={false} /><M m={[m.red, m.green, m.bread][i as number]} g={cyl16} p={[0, 0.17, 0]} s={[0.115, 0.035, 0.115]} sh={false} /></group>)}
      <M m={m.bread} p={[-3.05, 1.12, 1.8]} s={[0.22, 0.14, 0.14]} /><M m={m.bread} p={[-3.05, 1.26, 1.8]} s={[0.2, 0.1, 0.13]} />
      <HangSign m={m} mat={m.payHere} p={[-2.4, 2.35, 1.6]} w={1.35} h={0.5} drop={1.0} />
      {[0, 1, 2].map((i) => <M key={'bag' + i} m={m.bag} p={[-1.72 + i * 0.02, 1.19, 1.32 + i * 0.03]} s={[0.2, 0.28, 0.13]} r={[0, i * 0.14 - 0.1, 0]} sh={false} />)}
      <mesh geometry={sph} material={m.cream} position={[-2.15, 1.12, 1.9]} scale={0.055} />
      <M m={m.brass} g={cyl16} p={[-2.35, 1.07, 1.92]} s={[0.2, 0.025, 0.2]} sh={false} />
      <BasketStack m={m} p={[-1.3, 0, 2.55]} n={4} />
      {[-1.55, -0.95].map((x) => <group key={x}><M m={m.chrome} g={cyl} p={[x, 0.46, 2.15]} s={[0.026, 0.92, 0.026]} /><mesh geometry={sph} material={m.brass} position={[x, 0.95, 2.15]} scale={0.038} /></group>)}
      <Tb a={[-1.55, 0.9, 2.15]} b={[-0.95, 0.9, 2.15]} r={0.018} m={m.chrome} />
      {/* backbar on the left wall */}
      <M m={m.ad[2]} p={[-3.93, 2.7, 1.7]} s={[0.04, 0.4, 1.3]} sh={false} /><M m={m.clock} g={circ} p={[-3.9, 2.35, 0.8]} s={[0.25, 0.25, 1]} r={[0, Math.PI / 2, 0]} sh={false} rc={false} />
      <M m={m.chalk} g={plane} p={[-3.9, 1.85, 3.3]} s={[0.9, 0.68, 1]} r={[0, Math.PI / 2, 0]} sh={false} rc={false} />
      {/* ---- front wall interior: daylight windows + glazed door ---- */}
      <Win m={m} p={[-2.4, 1.5, 3.94]} ry={Math.PI} w={2.0} h={1.5} gx={3} gy={2} curtain /><Win m={m} p={[2.4, 1.5, 3.94]} ry={Math.PI} w={2.0} h={1.5} gx={3} gy={2} curtain />
      
      <M m={m.doormat} p={[0.6, 0.012, 3.55]} s={[1.1, 0.024, 0.62]} sh={false} />
      <Turnstile m={m} />
      <BasketStack m={m} p={[1.78, 0, 3.3]} n={6} />
      <WoodBaskets m={m} p={[2.5, 0, 3.35]} />
      {[-0.45, 0.45].map((dx) => <M key={dx} m={m.woodD} p={[2.05 + dx, 0.62, 3.78]} s={[0.045, 1.24, 0.045]} />)}
      <Poster m={m} mat={m.help} p={[2.05, 1.42, 3.76]} ry={Math.PI} w={1.3} h={0.65} />
      
      {/* pickle barrel + produce crates by the entrance */}
      <group position={[3.6, 0, 3.55]}><M m={m.barrel} g={cyl16} p={[0, 0.3, 0]} s={[0.56, 0.6, 0.56]} /><Tb a={[-0.28, 0.12, 0]} b={[0.28, 0.12, 0]} r={0.0001} m={m.iron} />
        {[0.12, 0.48].map((y) => <M key={y} m={m.iron} g={cyl16} p={[0, y, 0]} s={[0.585, 0.035, 0.585]} sh={false} />)}<M m={m.cream} g={cyl16} p={[0, 0.61, 0]} s={[0.52, 0.02, 0.52]} sh={false} /></group>
      {[[-3.45, 3.5, 0], [-3.45, 3.5, 1], [-3.35, 3.55, 2]].map(([x, z, i], j) => <group key={j}><M m={m.crate} p={[x as number, 0.1 + (i as number === 2 ? 0.2 : 0), (z as number) - (i as number === 1 ? 0.45 : 0)]} s={[0.55, 0.2, 0.4]} />
        {[0, 1, 2, 3].map((a) => <mesh key={a} geometry={sph12} material={[m.apple, m.orange, m.cabbage][i as number]} position={[(x as number) - 0.2 + a * 0.13, 0.25 + (i as number === 2 ? 0.2 : 0), (z as number) - (i as number === 1 ? 0.45 : 0) + (a % 2) * 0.04]} scale={0.14} castShadow />)}</group>)}
      {/* ---- back wall: delivery door, sconce, stacked stock ---- */}
      <M m={m.woodD} p={[-2.2, 1.1, -13.93]} s={[1.0, 2.2, 0.06]} />
      <M m={m.green} p={[-2.2, 1.14, -13.9]} s={[0.92, 2.12, 0.04]} />
      {[0.55, -0.45].map((y, i) => <M key={i} m={m.greenD} p={[-2.2, 1.1 + y * 0.8, -13.88]} s={[0.66, i ? 0.7 : 0.8, 0.03]} sh={false} />)}
      <M m={m.trim} p={[-2.2, 2.28, -13.9]} s={[1.3, 0.1, 0.1]} /><M m={m.trim} p={[-2.78, 1.1, -13.9]} s={[0.1, 2.3, 0.1]} /><M m={m.trim} p={[-1.62, 1.1, -13.9]} s={[0.1, 2.3, 0.1]} />
      <mesh geometry={sph} material={m.brass} position={[-1.88, 1.0, -13.86]} scale={0.04} /><M m={m.ad[4]} p={[-2.2, 2.62, -13.93]} s={[1.0, 0.26, 0.03]} sh={false} />
      <Tb a={[-1.3, 1.9, -13.9]} b={[-1.3, 1.9, -13.75]} r={0.012} m={m.iron} /><M m={m.lamp} g={sph} p={[-1.3, 1.9, -13.72]} s={[0.09, 0.09, 0.09]} sh={false} rc={false} />
      <M m={m.clock} g={circ} p={[2.15, 2.95, -13.92]} s={[0.3, 0.3, 1]} sh={false} rc={false} />
      <Poster m={m} mat={m.sign} p={[0.1, 2.95, -13.92]} w={2.6} h={0.62} />
      <M m={m.pigDisc} g={circ} p={[-1.62, 2.95, -13.9]} s={[0.34, 0.34, 1]} sh={false} rc={false} />
      <M m={m.ad[5]} p={[3.25, 2.95, -13.93]} s={[1.05, 0.42, 0.04]} sh={false} />
      {[[-1.3, 0], [-1.3, 1]].map(([x, i], j) => <M key={j} m={m.crate} p={[x as number, 0.15 + (i as number) * 0.3, -13.6]} s={[0.55, 0.28, 0.42]} />)}
      <M m={m.burlap} g={sph12} p={[-0.95, 0.15, -13.55]} s={[0.4, 0.3, 0.3]} />
      {/* ---- exterior facade ---- */}
      {[-1, 1].map((sx) => <group key={'fc' + sx}><M m={m.facade} p={[sx * 2.65, 2.3, 4.12]} s={[2.9, 4.6, 0.12]} />
        <M m={m.green} p={[sx * 2.65, 0.3, 4.22]} s={[2.9, 0.6, 0.1]} /><M m={m.stone} p={[sx * 2.65, 0.63, 4.24]} s={[2.9, 0.06, 0.16]} /></group>)}
      <M m={m.facade} p={[0, 3.6, 4.12]} s={[2.4, 2.0, 0.12]} />
      <Win m={m} p={[-2.4, 1.55, 4.2]} w={2.0} h={1.6} gx={3} gy={1} frame={m.greenD} glass={m.disp} /><Win m={m} p={[2.4, 1.55, 4.2]} w={2.0} h={1.6} gx={3} gy={1} frame={m.greenD} glass={m.disp} />
      {/* front door propped open (people walk in): two leaves swung inward */}
      {[-1, 1].map((sx) => <group key={sx} position={[sx * 1.17, 0, 4.1]} rotation={[0, sx * -1.35, 0]}><M m={m.greenD} p={[-sx * 0.58, 1.3, 0]} s={[1.16, 2.6, 0.06]} /><M m={m.glass} g={plane} p={[-sx * 0.58, 1.5, 0.035]} s={[0.9, 1.6, 1]} sh={false} rc={false} /></group>)}
      <M m={m.greenD} p={[0, 2.62, 4.2]} s={[2.5, 0.1, 0.12]} />
      <M m={m.stone} p={[0, 0.03, 4.55]} s={[2.7, 0.06, 0.7]} />
      {[-4.0, 4.0].map((x) => <M key={x} m={m.stone} p={[x, 2.2, 4.23]} s={[0.3, 4.2, 0.18]} />)}
      <M m={m.stone} p={[0, 4.46, 4.26]} s={[8.4, 0.14, 0.22]} /><M m={m.stone} p={[0, 4.66, 4.3]} s={[8.6, 0.18, 0.4]} /><M m={m.trim} p={[0, 4.78, 4.12]} s={[8.4, 0.14, 0.14]} />
      {Array.from({length: 18}, (_, i) => <M key={i} m={m.trim} p={[-3.85 + i * 0.45, 4.54, 4.32]} s={[0.12, 0.12, 0.12]} sh={false} />)}
      <M m={m.iron} p={[0, 3.72, 4.2]} s={[6.7, 1.14, 0.05]} /><M m={m.sign} p={[0, 3.72, 4.235]} s={[6.45, 1.0, 0.05]} />
      {[-3.62, 3.62].map((x) => <group key={x}><M m={m.iron} g={cyl} p={[x, 3.72, 4.24]} s={[0.46, 0.06, 0.46]} r={[Math.PI / 2, 0, 0]} />
        <M m={m.pigDisc} g={circ} p={[x, 3.72, 4.28]} s={[0.43, 0.43, 1]} sh={false} rc={false} /></group>)}
      <M m={m.winSelf} g={plane} p={[-2.4, 1.98, 4.3]} s={[1.85, 0.46, 1]} sh={false} rc={false} />
      <M m={m.winHelp} g={plane} p={[2.4, 1.9, 4.3]} s={[1.5, 0.75, 1]} sh={false} rc={false} />
      <M m={m.open} g={plane} p={[-1.62, 1.35, 4.3]} s={[0.62, 0.31, 1]} r={[0, 0, -0.04]} sh={false} rc={false} />
      {/* perpendicular blade sign with the pig, readable from both directions along the street */}
      <group position={[3.72, 3.55, 4.95]}>
        <Tb a={[0, 0.62, -0.8]} b={[0, 0.62, 0.1]} r={0.022} m={m.iron} /><Tb a={[0, 0.62, -0.8]} b={[0, 0.05, 0.05]} r={0.016} m={m.iron} />
        <M m={m.woodD} p={[0, 0, 0]} s={[0.05, 1.15, 1.05]} />
        <M m={m.pig} g={plane} p={[0.035, 0, 0]} s={[0.98, 1.08, 1]} r={[0, Math.PI / 2, 0]} sh={false} rc={false} />
        <M m={m.pig} g={plane} p={[-0.035, 0, 0]} s={[0.98, 1.08, 1]} r={[0, -Math.PI / 2, 0]} sh={false} rc={false} />
      </group>
      {/* upper storey over the shop so the building sits in the Memphis row (neighbours are 2 floors) */}
      <M m={m.facade} p={[0, 6.72, 4.02]} s={[8.2, 3.75, 0.24]} />
      {[-4.02, 4.02].map((x) => <M key={x} m={m.facade} p={[x, 6.72, 1.0]} s={[0.16, 3.75, 6.2]} />)}
      <M m={m.roof} p={[0, 4.82, 1.0]} s={[8.2, 0.14, 6.3]} sh={false} /><M m={m.roof} p={[0, 8.68, 1.0]} s={[8.4, 0.18, 6.5]} sh={false} />
      <M m={m.stone} p={[0, 8.52, 4.18]} s={[8.45, 0.16, 0.3]} /><M m={m.trim} p={[0, 4.92, 4.18]} s={[8.3, 0.12, 0.18]} />
      {[-3.2, -1.6, 0, 1.6, 3.2].map((x) => <Win key={x} m={m} p={[x, 7.05, 4.16]} w={0.95} h={1.65} gx={2} gy={2} frame={m.trim} />)}
      <Poster m={m} mat={m.posterCash} p={[0, 5.62, 4.16]} w={3.4} h={0.72} />
      {/* produce stand + barrels on the pavement (foreground layer for street shots) */}
      <group position={[-2.55, 0, 4.85]}>
        <M m={m.woodD} p={[0, 0.42, 0]} s={[2.2, 0.07, 0.72]} />
        {[[-1.0, -0.28], [1.0, -0.28], [-1.0, 0.28], [1.0, 0.28]].map(([x, z], i) => <M key={i} m={m.woodD} p={[x, 0.2, z]} s={[0.07, 0.42, 0.07]} />)}
        <ProduceCrate m={m} p={[-0.72, 0.46, 0]} ry={0.06} fruit={m.apple} /><ProduceCrate m={m} p={[0, 0.46, 0.02]} ry={-0.05} fruit={m.orange} />
        <ProduceCrate m={m} p={[0.72, 0.46, 0]} ry={0.1} fruit={m.cabbage} />
      </group>
      <Barrel m={m} p={[3.55, 0, 4.8]} /><ProduceCrate m={m} p={[2.75, 0, 4.85]} ry={-0.2} fruit={m.orange} />
      <M m={m.burlap} g={sph12} p={[-3.7, 0.2, 4.9]} s={[0.52, 0.4, 0.42]} />
      {[-1.4, 1.4].map((x) => <group key={x}><Tb a={[x, 4.3, 4.24]} b={[x, 4.36, 4.55]} r={0.012} m={m.iron} /><M m={m.shade} g={cone} p={[x, 4.3, 4.56]} s={[0.26, 0.14, 0.26]} sh={false} /><M m={m.lamp} g={sph} p={[x, 4.24, 4.56]} s={[0.05, 0.05, 0.05]} sh={false} rc={false} /></group>)}
      <M m={m.awning} g={plane} p={[0, 2.75, 4.7]} s={[8.2, 1.1, 1]} r={[-0.95, 0, 0]} /><M m={m.valance} g={plane} p={[0, 2.31, 5.16]} s={[8.2, 0.26, 1]} sh={false} />
      <Tb a={[-4.05, 2.43, 5.15]} b={[4.05, 2.43, 5.15]} r={0.02} m={m.iron} />
      {[-3.95, 3.95].map((x) => <Tb key={x} a={[x, 2.43, 5.15]} b={[x, 0.0, 5.15]} r={0.03} m={m.iron} />)}
      {/* A-frame boards on the pavement */}
      {[[2.6, -0.25, 'sign2'], [-2.7, 0.3, 'chalk']].map(([x, ry, mk]) => <group key={mk as string} position={[x as number, 0, 4.85]} rotation={[0, ry as number, 0]}>
        <mesh geometry={box} material={[m.woodD, m.woodD, m.woodD, m.woodD, (m as any)[mk as string], m.woodD]} position={[0, 0.46, 0.0]} rotation={[-0.12, 0, 0]} scale={[0.64, 0.92, 0.05]} castShadow />
        <M m={m.woodD} p={[0, 0.43, -0.2]} s={[0.58, 0.88, 0.03]} r={[0.2, 0, 0]} /></group>)}
      {/* street */}
      {/* street surfaces, lamps, hydrants and the neighbouring blocks live in town.tsx */}
      <group position={[-3.7, 0, 4.75]}><M m={(m as any).sign2} p={[0, 0.9, 0]} s={[0.4, 0.5, 0.4]} /><M m={m.iron} p={[0, 0.3, 0]} s={[0.06, 0.6, 0.06]} /></group>
      {/* ---- SMITH'S GROCERY (x = 12): the rival old-style store. Counter blocks the shelves; only the clerk
              may touch the goods. Cutaway stage behind its downtown facade (x 9.6..14.4, sign SMITH'S GROCERY). ---- */}
      <M m={m.woodFloor} g={plane} p={[12, 0, 0.85]} s={[4.2, 4.7, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
      <M m={m.workWall} p={[12, 1.6, -1.5]} s={[4.2, 3.2, 0.1]} /><M m={m.workWall} p={[9.95, 1.6, 1.25]} s={[0.1, 3.2, 5.5]} /><M m={m.workWall} p={[14.05, 1.6, 1.25]} s={[0.1, 3.2, 5.5]} />
      <M m={m.woodFloor} g={plane} p={[12, 0.002, 3.6]} s={[4.2, 0.9, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
      {[-1.2, 0.4, 2.0, 3.4].map((z) => <M key={z} m={m.woodD} p={[12, 3.14, z]} s={[4.2, 0.14, 0.2]} sh={false} rc={false} />)}
      <M m={m.woodD} p={[12, 0.08, -1.42]} s={[4.2, 0.16, 0.06]} sh={false} />
      <Poster m={m} mat={m.rivalSign} p={[12, 2.78, -1.43]} w={2.9} h={0.72} />
      <Poster m={m} mat={m.rivalAsk} p={[13.98, 2.0, 0.9]} ry={-Math.PI / 2} w={1.35} h={0.6} />
      <Poster m={m} mat={m.rivalCredit} p={[10.02, 2.0, 0.9]} ry={Math.PI / 2} w={1.35} h={0.6} />
      <Win m={m} p={[13.25, 2.35, -1.44]} w={0.85} h={0.75} gx={2} gy={2} frame={m.woodD} />
      {/* shelves of goods BEHIND the counter, out of customers' reach */}
      <OldShelves m={m} />
      {/* the long counter that blocks them */}
      <M m={m.counter} p={[12, 0.52, 0.65]} s={[3.4, 1.04, 0.6]} /><M m={m.counterTop} p={[12, 1.08, 0.65]} s={[3.55, 0.07, 0.74]} />
      <M m={m.woodD} p={[12, 0.04, 0.65]} s={[3.45, 0.08, 0.65]} />
      {[0, 1, 2, 3, 4, 5].map((i) => <group key={i}><M m={m.counterP} p={[10.72 + i * 0.51, 0.54, 0.965]} s={[0.42, 0.72, 0.03]} />
        <M m={m.woodD} p={[10.72 + i * 0.51, 0.54, 0.955]} s={[0.46, 0.76, 0.02]} sh={false} /></group>)}
      <Tb a={[10.4, 0.18, 1.02]} b={[13.6, 0.18, 1.02]} r={0.018} m={m.brass} />
      <Poster m={m} mat={m.rivalWait} p={[12, 0.58, 0.99]} w={0.85} h={0.5} />
      {/* on the counter: credit ledger, scale, coffee grinder, candy case, paper + string */}
      <group position={[11.15, 1.12, 0.68]} rotation={[0, 0.25, 0]}>
        <M m={m.cream} p={[-0.14, 0.02, 0]} s={[0.28, 0.025, 0.38]} r={[0, 0, 0.06]} sh={false} /><M m={m.cream} p={[0.14, 0.02, 0]} s={[0.28, 0.025, 0.38]} r={[0, 0, -0.06]} sh={false} />
        <M m={m.red} p={[0, 0.0, 0]} s={[0.58, 0.02, 0.4]} sh={false} /><Tb a={[0.3, 0.05, 0.12]} b={[0.44, 0.05, -0.06]} r={0.008} m={m.bread} />
      </group>
      <group position={[12.75, 1.12, 0.6]}>
        <M m={m.iron} g={cyl} p={[0, 0.02, 0]} s={[0.14, 0.04, 0.14]} /><M m={m.cream} p={[0, 0.2, -0.02]} s={[0.14, 0.34, 0.1]} />
        <M m={m.dial} g={plane} p={[0, 0.3, 0.04]} s={[0.2, 0.2, 1]} sh={false} /><M m={m.chrome} g={cyl} p={[0, 0.4, 0]} s={[0.15, 0.015, 0.15]} />
      </group>
      <group position={[13.35, 1.12, 0.62]}>
        <M m={m.woodD} p={[0, 0.14, 0]} s={[0.3, 0.28, 0.3]} /><M m={m.red} g={cyl16} p={[0, 0.36, 0]} s={[0.2, 0.16, 0.2]} />
        <M m={m.iron} g={cyl} p={[0, 0.48, 0]} s={[0.02, 0.1, 0.02]} /><Tb a={[0, 0.53, 0]} b={[0.22, 0.53, 0]} r={0.012} m={m.iron} />
        <mesh geometry={sph} material={m.woodD} position={[0.24, 0.53, 0]} scale={0.035} />
      </group>
      <group position={[11.95, 1.12, 0.78]}>
        <M m={m.woodD} p={[0, 0.03, 0]} s={[0.62, 0.06, 0.34]} />
        {[[-0.18, '#e8483a'], [0, '#f2b234'], [0.18, '#3f8a86']].map(([x, c], i) => <group key={i}>
          <mesh geometry={sph12} material={i === 0 ? m.apple : i === 1 ? m.orange : m.cabbage} position={[x as number, 0.14, 0]} scale={0.17} />
          <M m={m.glass} g={cyl16} p={[x as number, 0.17, 0]} s={[0.19, 0.26, 0.19]} sh={false} rc={false} /></group>)}
      </group>
      <mesh geometry={sph} material={m.cream} position={[10.65, 1.17, 0.85]} scale={0.05} />
      {/* clerk's stool behind the counter, ladder to the top shelf, cracker + pickle barrels */}
      <group position={[12.55, 0, -0.05]}><M m={m.woodFrame} g={cyl} p={[0, 0.62, 0]} s={[0.19, 0.05, 0.19]} />
        {[[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]].map(([x, z], i) => <M key={i} m={m.woodD} p={[x, 0.3, z]} s={[0.04, 0.6, 0.04]} />)}</group>
      <group position={[10.75, 0, -0.62]} rotation={[-0.2, 0, 0]}>
        {[-0.19, 0.19].map((x) => <Tb key={x} a={[x, 0, 0]} b={[x, 2.25, 0]} r={0.023} m={m.woodFrame} sq />)}
        {[0.3, 0.65, 1.0, 1.35, 1.7, 2.0].map((y) => <Tb key={y} a={[-0.19, y, 0]} b={[0.19, y, 0]} r={0.014} m={m.woodFrame} />)}
      </group>
      <Barrel m={m} p={[10.45, 0, 1.55]} /><Barrel m={m} p={[13.6, 0, 1.5]} s={0.9} />
      {/* customer-side foreground: sacks, crates, broom, hanging lamp */}
      <M m={m.burlap} g={sph12} p={[10.5, 0.2, 2.9]} s={[0.54, 0.4, 0.42]} /><M m={m.burlap} g={sph12} p={[10.55, 0.56, 2.85]} s={[0.46, 0.34, 0.38]} />
      <ProduceCrate m={m} p={[13.45, 0, 2.85]} ry={-0.25} fruit={m.cabbage} /><ProduceCrate m={m} p={[13.5, 0.24, 2.8]} ry={0.15} fruit={m.apple} />
      <group position={[13.85, 0, 2.2]} rotation={[0, 0, 0.22]}><Tb a={[0, 0.35, 0]} b={[0, 1.45, 0]} r={0.016} m={m.woodFrame} />
        <M m={m.bread} g={cone} p={[0, 0.18, 0]} s={[0.22, 0.38, 0.22]} r={[Math.PI, 0, 0]} /></group>
      <Pendant m={m} p={[10.55, 2.55, 0.9]} s={0.95} /><Pendant m={m} p={[11, 2.55, 2.6]} s={0.8} />
    </group>
  );
};

// ---------- the cart (folding chair + wheels + two wire baskets) ----------
const Basket: React.FC<{m: Mats; p: V3; fill: number}> = ({m, p, fill}) => (
  <group position={p}>
    <mesh geometry={basketWireG()} material={m.wire} />
    <mesh geometry={basketMetalG()} material={m.chrome} castShadow />
    {fill > 0 && <>
      {[[0, 0, 0.05], [0.06, 0, -0.05], [-0.06, 0.01, -0.03], [0, 0.09, 0]].map(([x, y, z], i) => <mesh key={i} geometry={sph12} material={m.apple} position={[-0.14 + x, -0.02 + y, z]} scale={0.12} castShadow />)}
      {fill * 3 > 1 && <><mesh geometry={cyl16} material={m.bread} position={[0.04, 0.04, -0.02]} rotation={[Math.PI / 2, 0, 0.25]} scale={[0.1, 0.3, 0.1]} castShadow /><mesh geometry={cyl16} material={m.bottle} position={[0.04, 0.02, 0.09]} scale={[0.07, 0.3, 0.07]} castShadow /></>}
      {fill * 3 > 2 && <mesh geometry={sph12} material={m.cabbage} position={[0.16, 0.02, 0]} scale={0.18} castShadow />}
    </>}
  </group>
);
const Cart: React.FC<{m: Mats; c: CartP; f: number}> = ({m, c, f}) => {
  const wood = (c.wood ?? 0) > 0.5, w = c.wheels ?? 1, b1 = c.b1 ?? 1, b2 = c.b2 ?? 1;
  return (
    <group position={c.p} rotation={[0, c.ry ?? 0, 0]} scale={(c.sc ?? 1) * CART_K}>
      <mesh geometry={circ} material={m.blob} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} scale={[0.42, 0.3, 1]} />
      <mesh geometry={frameG(wood)} material={wood ? m.woodFrame : m.chrome} castShadow receiveShadow />
      {!wood && <M m={m.rubber} g={cyl} p={[-0.3, 1.0, 0]} s={[0.021, 0.27, 0.021]} r={[Math.PI / 2, 0, 0]} />}
      {wood && b1 < 0.05 && <mesh geometry={seatG()} material={m.woodFrame} castShadow receiveShadow />}
      {w > 0.001 && [[-0.26, -0.2], [-0.26, 0.2], [0.26, -0.2], [0.26, 0.2]].map(([x, z], i) => <group key={i}>
        <M m={m.tire} g={cyl} p={[x, 0.055, z]} s={[0.055 * pop(w), 0.034 * pop(w), 0.055 * pop(w)]} r={[Math.PI / 2, 0, (c.spin ?? 0)]} />
        <M m={m.chrome} g={cyl} p={[x, 0.055, z]} s={[0.026 * pop(w), 0.04 * pop(w), 0.026 * pop(w)]} r={[Math.PI / 2, 0, (c.spin ?? 0)]} sh={false} />
        {!wood && <M m={m.chrome} p={[x, 0.11, z]} s={[0.04, 0.03, 0.045]} sh={false} />}</group>)}
      {b1 > 0.001 && <Basket m={m} p={[0, 0.62 + 0.14 + (1 - ease(b1)) * 1.4, 0]} fill={c.fill ?? 0} />}
      {b2 > 0.001 && <Basket m={m} p={[0, 0.2 + 0.12 + (1 - ease(b2)) * 1.4, 0]} fill={0} />}
      {(c.dust ?? 0) > 0 && Array.from({length: 26}, (_, i) => {
        const a = i * 2.39, r = 0.15 + (i % 5) * 0.06, y = 0.3 + ((i * 0.137 + f * 0.0012) % 1) * 0.9;
        return <mesh key={'d' + i} geometry={circ} material={m.dust} position={[Math.cos(a) * r, y, Math.sin(a) * r]} scale={0.006 + (i % 3) * 0.003} />;
      })}
    </group>
  );
};


// ---------- extras ----------
const Extras: React.FC<{m: Mats; f: number; x: string[]}> = ({m, f, x}) => {
  const s = shotAt(f);
  return (<>
    {x.map((e) => e.startsWith('cal') && <group key={e} position={[3.93, 1.8, 2.4]} rotation={[0, 0, Math.sin(s.lf * 0.6) * 0.05 * Math.max(0, 1 - s.lf / 15)]}>
      <mesh geometry={box} material={m.cal[+e[3] - 1]} position={[0, -0.25, 0]} scale={[0.04, 0.5, 0.4]} castShadow />
      <mesh geometry={box} material={m.cream} position={[0.02, -0.26, 0]} scale={[0.02, 0.5, 0.38]} />
      <mesh geometry={box} material={m.red} position={[-0.01, 0.03, 0]} scale={[0.07, 0.06, 0.46]} />
      <mesh geometry={sph} material={m.iron} position={[-0.05, 0.1, 0]} scale={0.018} />
    </group>)}
    {x.includes('weed') && <group position={[3.3 - s.lf * 0.06, 0.22 + Math.abs(Math.sin(s.lf * 0.25)) * 0.12, 1.9]} rotation={[0, 0, s.lf * 0.23]}>
      <mesh geometry={weedG[0]} material={m.weed} />{[0, 1, 2].map((i) => <mesh key={i} geometry={weedG[1 + i]} material={m.weedS} rotation={[i * 1.1, i * 0.7, i * 1.9]} />)}
    </group>}
    {x.includes('bulb') && <mesh geometry={plane} material={m.bulb} position={[-2.4, 2.0 + Math.sin(s.lf * 0.3) * 0.03, -0.3]} scale={0.36 * pop(s.lf / 8)} rotation={[0, 0.9, 0]} />}
    {x.includes('coins') && Array.from({length: 7}, (_, i) => { const t = (s.lf * 0.035 + i * 0.14) % 1;
      return <mesh key={i} geometry={plane} material={m.coin} position={[-2.4 + (i % 2 ? 0.45 : -0.45) + Math.sin(i * 2.1) * 0.1, 2.3 - t * 1.6, -13.0]} scale={0.12} rotation={[0, 0.6, t * 6]} />; })}
  </>);
};

export {useMats, Set, Cart, Extras};
export type {Mats};
