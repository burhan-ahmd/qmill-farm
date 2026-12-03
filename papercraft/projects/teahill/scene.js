// papercraft / projects / teahill / scene.js
// "The Tea Hill Line" - a dawn pop-up of a terraced tea farm and the little red mountain tram that climbs to
// its station. The 9:16 frame is only ~20 deg wide, so the hill is built as a paper theatre: a printed hillscape
// backdrop, cut-edge terrace risers in front of it, and the line running across the frame with the tram broadside.
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, platform, boxFold, prismFold } from 'papercraft/lib/paperkit-3d.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { polarCameraPos, checkContinuity } from 'papercraft/lib/paper-motion.js';
import { createHarness } from './harness.js';

const { shape, draw2, fromDrawing, rng, shade, mix, rgba } = P2;

// ---------------------------------------------------------------- 1. palette (dawn over a tea hill: deep tea greens
// lead, cream buds and tram red are the accents, shadow leaks cool lilac as the sun clears the ridge) --------------
const C = {
  ground: '#c6cca6', meadow: '#9fae76', meadowWarm: '#bfc590', grassCool: '#8ba078',
  terraceA: '#547f45', terraceB: '#66904d', terraceLip: '#9abf6f', terraceShade: '#3c6135',
  leafA: '#39543f', leafB: '#4c7449', leafLit: '#88b568', flower: '#f3ebc8',
  trunk: '#6b4a30', pine: '#31513c', pineLit: '#456b4c',
  ballast: '#8d7f66', sleeper: '#6d5a44', rail: '#584838',
  wall: '#eee2c6', beam: '#6d4a2e', roof: '#b05a3d', roofDark: '#7d3a26',
  door: '#2d6a63', window: '#f7c45f', tram: '#c05033', tramDark: '#7c3324', tramCream: '#f2e5c4',
  ink: '#2b2216', stone: '#c2b79a', wood: '#a8794f', cloth: '#f6eed4', teaLeaf: '#43644a',
  sign: '#ebddbd', lamp: '#ffd489', smoke: '#efe7d6',
  skyTop: '#9db6d0', skyLow: '#f9e6c6', ridgeFar: '#8ea5a4', ridgeNear: '#6f8b78',
};

// ---------------------------------------------------------------- 2. the harness -------------------------------------------------
const H = createHarness({
  bounds: { x0: -55, x1: 55, z0: -28, z1: 26 },
  ground: C.ground,
  autoOpen: false,
  roam: true,
  crossTurn: 40,
  view: { pitch: 36, dist: 34, target: [0, 2, -4] },
  light: {
    key: '#ffe8ca', keyIntensity: 3.0, keyDir: [-0.55, 0.9, 0.7],
    fill: '#b9c6e0', fillIntensity: 0.92, fillDir: [0.45, 0.4, 0.85],
    sky: '#fff2dc', ground: '#93a086', skyIntensity: 0.45,
    leak: '#7b86a8', softness: 0.32, maxPenumbra: 1.7,
  },
  lens: {
    haze: '#e3cba8', hazeStart: 40, hazeEnd: 110, hazeAmount: 0.2,
    focusBand: 0.42, ramp: 0.55, maxBlur: 7,
    tint: [1.0, 1.0, 1.0], saturation: 1.0, greenDesat: 0.12,
    exposure: 1.02, contrast: 1.16, vignette: 0.06,
  },
});
const { popup, cardOpts, paper, printGround, lamp, glowing, scene, THREE, bounds } = H;

// ---------------------------------------------------------------- 3. the line: mostly across the frame (so the tram reads
// broadside), drifting a little north as it climbs to the station ------------------------------------------------
const TRACK = { a: [-13.0, -6.6], c: [-1.0, -8.2], b: [7.2, -9.9] };
const trackAt = (s) => {
  const u = 1 - s;
  return [u * u * TRACK.a[0] + 2 * u * s * TRACK.c[0] + s * s * TRACK.b[0],
    u * u * TRACK.a[1] + 2 * u * s * TRACK.c[1] + s * s * TRACK.b[1]];
};
const trackTan = (s) => {
  const u = 1 - s;
  return [2 * (u * (TRACK.c[0] - TRACK.a[0]) + s * (TRACK.b[0] - TRACK.c[0])),
    2 * (u * (TRACK.c[1] - TRACK.a[1]) + s * (TRACK.b[1] - TRACK.c[1]))];
};
const unit = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smoothstep = (x) => { const u = clamp01(x); return u * u * (3 - 2 * u); };

const tramS = (t) => 0.06 + 0.94 * smoothstep((t - 0.35) / 8.3);
const tramPose = (t) => {
  const s = Math.min(1, Math.max(0, tramS(t))), p = trackAt(s), fw = unit(trackTan(s));
  return { s, x: p[0], z: p[1], yaw: Math.atan2(fw[0], fw[1]), fw };
};

// ---------------------------------------------------------------- 4. prints -------------------------------------------------

// Tea bush: a lobed sheet, leaf dabs, an inner mound on its own cut edge, cream buds.
const paintTea = ({ flower = true } = {}) => (P) => {
  const { box, r } = P, cx = (box.x0 + box.x1) / 2;
  P.gradient(shade(C.leafA, 0.3), shade(C.leafA, -0.2), 0.42);
  P.felt(1.1);
  P.marks('leaf', { color: shade(C.leafA, -0.3), alpha: 0.4, size: 0.07, density: 2.2, angle: 0.7 });
  P.marks('leaf', { color: mix(C.leafLit, C.flower, 0.25), alpha: 0.4, size: 0.05, density: 1.2, angle: 2.2 });
  P.marks('dab', { color: shade(C.leafA, 0.4), alpha: 0.25, size: 0.03, density: 0.5 });
  if (flower) {
    P.draw((g) => {
      for (let i = 0; i < Math.max(2, Math.round(box.w * 0.55)); i++) {
        const x = box.x0 + box.w * (0.16 + 0.68 * r()), y = box.y0 + box.h * (0.3 + 0.44 * r());
        g.fillStyle = C.flower;
        for (let k = 0; k < 5; k++) {
          const a2 = (k / 5) * Math.PI * 2 + r();
          g.beginPath(); g.arc(x + Math.cos(a2) * box.w * 0.02, y + Math.sin(a2) * box.w * 0.02, box.w * 0.016, 0, 7); g.fill();
        }
      }
    });
  }
  P.innerShade(shade(C.leafA, -0.62), { alpha: 0.34, blurPx: 9 });
};

const bush = (x, z, { w = 2.2, seed = 1, yaw = null, scale = 1, t = 1 } = {}) => {
  const r = rng(seed);
  const pts = shape.mound(r, { w, h: w * 0.44, lobes: 15, depth: 0.04, n: 200 });
  return add(popup(pts, paintTea({ flower: seed % 3 !== 0 }), { x, z, yaw, scale, sway: 0.4, res: 1, edge: 0.025 }), t);
};

// Terrace riser: one step of the tea hill. Only the top ~0.8 units of the card ever shows above the step in
// front, so the lip, the tea row and the shadow all live there.
const paintRiser = (seed) => (P) => {
  const { box, r, U } = P, ph = r() * 6.28, top = box.y1;
  P.gradient(shade(C.terraceB, 0.06), shade(C.terraceShade, -0.2), 0);
  P.felt(1.1);
  P.marks('leaf', { color: shade(C.leafA, 0.02), alpha: 0.4, size: 0.09, density: 1.5, angle: 1.5 });
  P.draw((g) => {                                    // the flat top of the terrace, then its tea rows
    g.fillStyle = 'rgba(255,249,228,0.34)'; g.fillRect(box.x0 - 1, top - U * 0.09, box.w + 2, U * 0.1);
    for (let i = 0; i < 210; i++) {
      const x = box.x0 + box.w * r(), y = top - U * (0.1 + r() * 0.86), s = U * (0.11 + r() * 0.06);
      g.fillStyle = r() < 0.45 ? shade(C.leafA, 0.16) : shade(C.leafB, 0.06);
      g.beginPath(); g.ellipse(x, y, s, s * 0.74, 0, 0, 7); g.fill();
      if (r() < 0.1) { g.fillStyle = mix(C.flower, C.leafLit, 0.35); g.beginPath(); g.arc(x, y - s * 0.35, s * 0.22, 0, 7); g.fill(); }
    }
  });
  P.layer((g) => {                                   // the pale cut lip: the terrace edge itself
    const pts = [];
    for (let i = 0; i <= 48; i++) { const t = i / 48; pts.push([box.x0 + t * box.w, top - U * (0.14 + 0.05 * Math.sin(t * 13 + ph))]); }
    g.beginPath(); g.moveTo(box.x0 - 2, top - U * 0.02); pts.forEach(([x, y]) => g.lineTo(x, y));
    g.lineTo(box.x1 + 2, top - U * 0.02); g.closePath(); g.fill();
  }, mix(C.flower, C.terraceLip, 0.72), { rim: 0.32, lip: 0.3 });
  P.innerShade(shade(C.terraceShade, -0.5), { alpha: 0.45, blurPx: Math.max(6, U * 0.5) });
};

// The sky sheet behind the ridge: dawn over the hills, warm at the horizon, cool overhead.
const paintSky = (P) => {
  const { box, r, U } = P, bot = box.y1, h = box.h;
  P.draw((g) => {
    const gr = g.createLinearGradient(0, bot, 0, box.y0);
    gr.addColorStop(0.00, '#f7dcb2');                 // warm air sitting on the ridge
    gr.addColorStop(0.20, '#f9e5c6');
    gr.addColorStop(0.38, '#efdfcb');
    gr.addColorStop(0.58, '#c6ccd0');
    gr.addColorStop(0.78, '#a2b7cd');
    gr.addColorStop(1.00, '#8aa6c6');
    g.fillStyle = gr; g.fillRect(box.x0 - 1, box.y0 - 1, box.w + 2, box.h + 2);
  });
  P.draw((g) => {                                    // the low sun: a broad warm glow, no hard disc
    const sx = box.x0 + box.w * 0.36, sy = bot - h * 0.1, rad = box.w * 0.3;
    const gr = g.createRadialGradient(sx, sy, 0, sx, sy, rad);
    gr.addColorStop(0, 'rgba(255,250,226,0.95)');
    gr.addColorStop(0.18, 'rgba(255,236,192,0.72)');
    gr.addColorStop(0.46, 'rgba(255,214,170,0.30)');
    gr.addColorStop(1, 'rgba(255,206,162,0)');
    g.fillStyle = gr; g.fillRect(box.x0, box.y0, box.w, box.h);
  });
  P.draw((g) => {                                    // thin dawn cloud bars, low over the hills
    for (let i = 0; i < 14; i++) {
      const y = bot - h * (0.1 + r() * 0.3), x = box.x0 + box.w * (0.0 + r() * 0.75), w = box.w * (0.12 + r() * 0.26);
      g.fillStyle = `rgba(255,246,230,${0.05 + r() * 0.08})`;
      g.beginPath(); g.ellipse(x + w / 2, y, w / 2, h * (0.006 + r() * 0.012), 0, 0, 7); g.fill();
    }
  });
};

// Broadleaf shade tree.
const treePts = (seed) => fromDrawing((g) => {
  draw2.rect(g, -0.2, 0, 0.4, 2.5);
  draw2.ell(g, 0.1, 3.7, 1.55, 1.35);
  draw2.ell(g, -1.0, 3.25, 0.95, 0.9);
  draw2.ell(g, 1.15, 3.15, 1.0, 0.92);
  draw2.ell(g, 0.15, 4.55, 0.95, 0.78);
  draw2.ell(g, -0.55, 4.2, 0.8, 0.6);
}, { w: 4.3, h: 5.4 });

const paintTree = (P) => {
  const { box, r } = P;
  P.gradient(shade(C.leafB, 0.22), shade(C.leafB, -0.16), 0.5);
  P.felt(1.1);
  P.marks('leaf', { color: shade(C.leafA, -0.1), alpha: 0.48, size: 0.08, density: 2.2, angle: 0.5 });
  P.marks('leaf', { color: mix(C.leafLit, C.flower, 0.35), alpha: 0.42, size: 0.06, density: 0.9, angle: 2.1 });
  P.draw((g) => {
    g.fillStyle = shade(C.trunk, -0.1);
    const cx = (box.x0 + box.x1) / 2, w = box.w * 0.09;
    g.beginPath(); g.moveTo(cx - w, box.y0 - 1); g.lineTo(cx - w * 0.55, box.y0 + box.h * 0.46);
    g.lineTo(cx + w * 0.5, box.y0 + box.h * 0.5); g.lineTo(cx + w, box.y0 - 1); g.closePath(); g.fill();
    g.lineWidth = box.w * 0.045; g.strokeStyle = shade(C.trunk, -0.1); g.lineCap = 'round';
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx, box.y0 + box.h * 0.44); g.lineTo(cx + s * box.w * 0.2, box.y0 + box.h * 0.62); g.stroke(); }
  });
  P.innerShade(shade(C.leafB, -0.55), { alpha: 0.26, blurPx: 10 });
};

// Pine: three tiers on a short trunk.
const pinePts = () => fromDrawing((g) => {
  draw2.rect(g, -0.15, 0, 0.3, 1.1);
  draw2.poly(g, [[-1.35, 0.9], [1.35, 0.9], [0, 3.0]]);
  draw2.poly(g, [[-1.05, 2.05], [1.05, 2.05], [0, 3.85]]);
  draw2.poly(g, [[-0.72, 2.95], [0.72, 2.95], [0, 4.7]]);
}, { w: 3.0, h: 4.8 });

const paintPine = (P) => {
  const { box } = P;
  P.gradient(shade(C.pine, 0.2), shade(C.pine, -0.18), 0);
  P.felt(1);
  P.marks('leaf', { color: C.pineLit, alpha: 0.4, size: 0.06, density: 1.8, angle: 1.5 });
  P.marks('tick', { color: shade(C.pine, -0.28), alpha: 0.34, size: 0.05, density: 1.3 });
  P.innerShade(shade(C.pine, -0.55), { alpha: 0.28, blurPx: 9 });
};

// Walls: lime render or planking, corner posts, an eave beam, a door and lit windows.
const paintWalls = ({ wall = C.wall, trim = C.beam, door = C.door, win = C.window, windows = 1, doorAt = 0.34, planks = false } = {}) => (P) => {
  const { box } = P;
  P.gradient(shade(wall, 0.08), shade(wall, -0.1), 0.4);
  P.felt(0.9);
  if (planks) P.marks('hatch', { color: shade(wall, -0.26), alpha: 0.2, size: 0.1, density: 1.2, angle: 1.57 });
  else P.marks('tick', { color: shade(wall, -0.28), alpha: 0.11, size: 0.06, density: 0.6 });
  P.layer((g) => {
    g.fillRect(box.x0 - 1, box.y0 + box.h * 0.94, box.w + 2, box.h * 0.06 + 1);
    g.fillRect(box.x0, box.y0, box.w * 0.042, box.h);
    g.fillRect(box.x1 - box.w * 0.042, box.y0, box.w * 0.042, box.h);
  }, trim, { lip: 0.5, depth: 0.5 });
  const dw = box.w * 0.22, dh = box.h * 0.54, dx = box.x0 + box.w * doorAt - dw / 2;
  P.layer(shape.roundedRect(dw, dh, dw * 0.1).map(([x, y]) => [x + dx, y + box.y0]), door, { rim: 0.8, lip: 0.6 });
  P.draw((g) => { g.fillStyle = shade(door, 0.4); g.fillRect(dx + dw * 0.62, box.y0 + dh * 0.46, dw * 0.12, dw * 0.12); });
  for (let i = 0; i < windows; i++) {
    const ww = box.w * 0.15, wh = box.h * 0.19;
    const wx = box.x0 + box.w * (doorAt > 0.5 ? 0.22 : 0.62) + (windows > 1 ? i * box.w * 0.16 : 0) - ww / 2;
    const wy = box.y0 + box.h * 0.54;
    P.layer(shape.rect(ww, wh).map(([x, y]) => [x + wx, y + wy]), win, { rim: 0.8, lip: 0.5 });
    P.draw((g) => {
      g.strokeStyle = shade(trim, -0.05); g.lineWidth = box.w * 0.011;
      g.beginPath(); g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh); g.moveTo(wx, wy + wh / 2); g.lineTo(wx + ww, wy + wh / 2); g.stroke();
      g.strokeRect(wx, wy, ww, wh);
    });
  }
  P.innerShade(shade(wall, -0.5), { alpha: 0.2, blurPx: 8 });
};

const paintGable = ({ wall = C.wall, trim = C.beam } = {}) => (P) => {
  const { box } = P;
  P.gradient(shade(wall, 0.1), shade(wall, -0.12), 0.5);
  P.felt(0.9);
  P.layer((g) => { g.fillRect(box.x0 - 1, box.y0, box.w + 2, box.h * 0.05); }, trim, { lip: 0.45 });
  P.innerShade(shade(wall, -0.5), { alpha: 0.24, blurPx: 8 });
};

const paintRoof = ({ roof = C.roof, rows = 6 } = {}) => (P) => {
  const { box } = P;
  P.gradient(shade(roof, 0.12), shade(roof, -0.14), 0.2);
  P.felt(0.8);
  for (let i = 0; i < rows; i++) {
    const y = box.y0 + (box.h * (i + 0.5)) / rows, h = (box.h / rows) * 0.92;
    P.layer((g) => {
      g.fillRect(box.x0 - 1, y, box.w + 2, h);
      g.fillStyle = shade(roof, -0.24);
      for (let x = box.x0; x < box.x1; x += box.w / 9) g.fillRect(x, y + h * 0.82, box.w / 18, h * 0.18);
    }, i % 2 ? shade(roof, -0.06) : roof, { rim: 0.6, lip: 0.45, depth: 0.55 });
  }
  P.innerShade(shade(roof, -0.55), { alpha: 0.26, blurPx: 7 });
};

const paintDeck = (base = C.stone) => (P) => {
  const { box } = P;
  P.gradient(shade(base, 0.1), shade(base, -0.12), 1.3);
  P.felt(0.9);
  P.marks('hatch', { color: shade(base, -0.28), alpha: 0.16, size: 0.09, density: 1.3, angle: 0 });
  P.innerShade(shade(base, -0.5), { alpha: 0.18, blurPx: 6 });
};

const paintRackDeck = () => (P) => {
  const { box, r } = P;
  P.gradient(shade(C.wood, 0.12), shade(C.wood, -0.14), 0.2);
  P.felt(0.8);
  for (let i = 0; i < 3; i++) {
    const y = box.y0 + box.h * (0.14 + i * 0.3), h = box.h * 0.22;
    P.layer((g) => { g.fillRect(box.x0 + box.w * 0.06, y, box.w * 0.88, h); }, C.cloth, { rim: 0.8, lip: 0.6, depth: 0.65 });
    P.draw((g) => {
      g.fillStyle = C.teaLeaf;
      for (let k = 0; k < Math.round(box.w * 9); k++) {
        g.beginPath(); g.ellipse(box.x0 + box.w * (0.1 + 0.8 * r()), y + h * (0.2 + 0.6 * r()), box.w * 0.012, box.w * 0.006, r() * 3, 0, 7); g.fill();
      }
    });
  }
};

// ---------------------------------------------------------------- 5. the printed page -------------------------------------------------
printGround(({ g, W, H: gh, ppu, X, Z, rnd, washes, torn, line, bandOf, drifts }) => {
  washes([C.meadow, C.meadowWarm, C.grassCool], { scales: [[80, 150, 420, 0.3], [220, 55, 170, 0.18], [600, 11, 38, 0.09]] });

  // the strip of meadow in front of the terraces (between the line and the first riser)
  for (let k = 0; k < 1; k++) {
    const zFront = -13.4, zBack = -16.0;
    const top = [], bot = [];
    for (let x = bounds.x0; x <= bounds.x1; x += 1.1) {
      top.push([x, zBack + Math.sin(x * 0.3 + k * 1.7) * 0.22]);
      bot.push([x, zFront + Math.sin(x * 0.24 + k * 2.2) * 0.26]);
    }
    torn([...top, ...bot.reverse()], mix(C.terraceB, C.leafA, 0.3), 'rgba(196,214,150,0.45)');
    g.fillStyle = 'rgba(34,48,30,0.2)';
    g.fillRect(X(bounds.x0), Z(zBack), W, 0.55 * ppu);
    for (let row = 0; row < 3; row++) {
      const zr = zFront - 0.55 - row * 1.05;
      for (let x = bounds.x0 + 0.3; x <= bounds.x1; x += 0.38) {
        const s = 0.15 + rnd() * 0.035;
        g.fillStyle = rnd() < 0.05 ? C.flower : (rnd() < 0.5 ? shade(C.leafA, 0.08) : shade(C.leafB, 0.05));
        g.beginPath(); g.ellipse(X(x + Math.sin((x + zr) * 1.5) * 0.07), Z(zr + Math.cos(x * 0.8) * 0.06), s * ppu, s * 0.78 * ppu, 0, 0, 7); g.fill();
      }
    }
  }

  // dry grass ticks and pale seed heads, clustered not sprinkled
  drifts((x, y) => {
    g.strokeStyle = rgba(shade(C.leafA, 0.1), 0.22); g.lineWidth = 0.8;
    const sc = 0.5 + rnd() * 0.9;
    for (let k = 0; k < 2; k++) { g.beginPath(); g.moveTo(x + k * 1.5, y); g.lineTo(x + (k - 0.5) * 5 * sc, y - (3 + rnd() * 4) * sc); g.stroke(); }
  }, { n: 5200, inside: 0.5, outside: 0.008, threshold: 0.66 });
  drifts((x, y) => {
    g.fillStyle = rgba(C.flower, 0.55); g.beginPath(); g.arc(x, y, 1.3, 0, 7); g.fill();
  }, { n: 1400, inside: 0.4, outside: 0.003, threshold: 0.7 });

  // the near field: tufts, clover and a few stones, denser toward the camera
  drifts((x, y) => {
    if (y < H * 0.56) return;                        // only the near field, in front of the line
    const sc = 0.55 + rnd() * 0.85;
    g.strokeStyle = rgba(shade(C.leafA, -0.16), 0.3); g.lineWidth = 1.2;
    for (let k = 0; k < 3; k++) {
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (k - 1) * (2.2 + rnd() * 2.6) * sc, y - (4 + rnd() * 5) * sc); g.stroke();
    }
  }, { n: 9000, inside: 0.4, outside: 0.015, threshold: 0.56 });
  drifts((x, y) => {
    if (y < H * 0.6) return;
    const r0 = 2.5 + rnd() * 4;
    g.fillStyle = rgba('#fffaf0', 0.42); g.beginPath(); g.arc(x, y, r0, 0, 7); g.fill();
    g.fillStyle = rgba(shade(C.stone, -0.28), 0.3); g.beginPath(); g.arc(x + r0 * 0.35, y + r0 * 0.5, r0 * 0.55, 0, 7); g.fill();
  }, { n: 420, inside: 0.6, outside: 0.01, threshold: 0.72 });

  // the line: ballast, sleepers, two rails
  const pts = []; for (let i = 0; i <= 90; i++) pts.push(trackAt(i / 90));
  torn(bandOf(pts, 2.05), C.ballast, 'rgba(255,250,236,0.22)');
  for (let i = 0; i <= 22; i++) {
    const s = i / 22, p = trackAt(s), d = unit(trackTan(s)), n = [-d[1], d[0]];
    const hw = 1.22, hl = 0.13;
    const quad = [[p[0] + n[0] * hw - d[0] * hl, p[1] + n[1] * hw - d[1] * hl], [p[0] + n[0] * hw + d[0] * hl, p[1] + n[1] * hw + d[1] * hl],
      [p[0] - n[0] * hw + d[0] * hl, p[1] - n[1] * hw + d[1] * hl], [p[0] - n[0] * hw - d[0] * hl, p[1] - n[1] * hw - d[1] * hl]];
    g.fillStyle = i % 2 ? C.sleeper : shade(C.sleeper, -0.1);
    g.beginPath(); quad.forEach(([x, z], k2) => (k2 ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.closePath(); g.fill();
  }
  const offsetLine = (k) => pts.map(([x, z], i) => { const d = unit(trackTan(i / (pts.length - 1))); return [x - d[1] * k, z + d[0] * k]; });
  line(offsetLine(0.5), 0.14, C.rail); line(offsetLine(-0.5), 0.14, C.rail);
  line(offsetLine(0.5), 0.05, 'rgba(255,240,205,0.5)');

  // the footpath from the platform round to the drying shed
  const path = [];
  for (let i = 0; i <= 26; i++) { const u = i / 26; path.push([4.0 - u * 14.0, -11.4 - Math.sin(u * 2.6) * 1.1]); }
  torn(bandOf(path, 0.62), '#dcccA6', 'rgba(255,250,238,0.5)');
}, { ppu: 22, seed: 11 });

// ---------------------------------------------------------------- 6. the pieces -------------------------------------------------
const rise = [];
const add = (h, t) => { rise.push({ h, t }); return h; };

// the hill: a sky sheet, then four cut-edge steps whose tops silhouette against it
add(popup(shape.rect(44, 19), paintSky, { x: -2, z: -27.6, res: 1.1, sway: 0 }), 0.05);
[[-16.3, 2.1, 3], [-19.1, 2.6, 5], [-21.9, 3.1, 7], [-24.7, 3.6, 9]].forEach(([z, hgt, seed], i) => {
  add(popup(shape.hill(rng(seed), { w: 44, h: hgt, bumps: 5, n: 200 }), paintRiser(seed), { x: -2, z, res: 1.3, sway: 0 }), 0.16 + i * 0.05);
});

// pines and a shade tree on the ridge, breaking the skyline
[[-21.0, -24.4, 1.3], [-13.0, -24.3, 1.15], [-4.5, -24.5, 1.35], [7.5, -24.4, 1.2], [16.5, -24.3, 1.25]]
  .forEach(([x, z, sc], i) => add(popup(pinePts(), paintPine, { x, z, cross: true, scale: sc, sway: 0 }), 0.3 + i * 0.03));
add(popup(treePts(11), paintTree, { x: 1.0, z: -24.5, cross: true, scale: 1.05, sway: 0 }), 0.3);

// a hedge of tea along the first terrace edge
const row = (z, w, n, x0, x1, seed0, t0) => {
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0.5 : i / (n - 1);
    const x = x0 + (x1 - x0) * u + Math.sin(i * 2.3 + seed0) * 0.35;
    bush(x, z, { w: w * (0.9 + 0.2 * Math.sin(i * 5.1 + seed0)), seed: seed0 + i * 13, t: t0 + i * 0.012 });
  }
};
row(-15.3, 2.1, 9, -22.0, 15.0, 101, 0.42);

// bushes along the near side of the line: a hedge that sweeps the bottom of the frame
row(-3.6, 2.9, 10, -17.0, 10.0, 401, 0.62);
row(-1.2, 3.2, 6, -15.0, 8.0, 451, 0.7);
row(2.4, 3.1, 5, -14.0, 7.0, 501, 0.78);

// the tea drying house at the top of the line: the destination, its chimney and its smoke
const SHED = { x: 6.3, z: -14.6, yaw: 0.19 };
const shedW = 4.7, shedD = 3.4, shedH = 2.5, shedRoof = 1.3;
{
  const co = cardOpts(SHED.x, SHED.z, 1, null, 1);
  const node = boxFold({
    w: shedW, d: shedD, wallH: shedH, roofH: shedRoof, paper, seed: 71, print: co,
    paints: { front: paintWalls({ windows: 2, doorAt: 0.34 }), gable: paintGable({}), roof: paintRoof({ rows: 6 }) },
  });
  const h = add(popup(null, null, { node, height: shedH + shedRoof, ...SHED, self: true }), 0.9);
  const chH = shedRoof * 1.5, cw = 0.5;
  const ch = makeCard(shape.rect(cw, chH), {
    paper, thickness: 0.08, edgeWidth: 0.06, back: 'kraft', seed: 73, folds: ['bottom'],
    pxPerUnit: co.pxPerUnit, effects: co.effects,
    paint: (P) => {
      const { box } = P;
      P.gradient(shade(C.roof, 0.02), shade(C.roofDark, -0.1), 0.4);
      P.marks('stripe', { color: shade(C.roofDark, -0.35), alpha: 0.32, size: 0.1 });
      P.layer((g) => g.fillRect(box.x0 - 1, box.y1 - box.h * 0.13, box.w + 2, box.h * 0.13), shade(C.ink, 0.16), { lip: 0.6 });
    },
  });
  ch.position.set(shedW * 0.26, shedH + shedRoof * 0.42, 0);
  h.group.add(ch);
}

// drying racks in the yard beside the shed
[[2.6, -13.4, 0.19], [0.4, -12.3, 0.19]].forEach(([x, z, yaw], i) => {
  const co = cardOpts(x, z, 1, null, 1);
  const node = platform({
    w: 2.9, d: 1.5, h: 0.55, paper, seed: 81 + i, print: co,
    paints: { face: paintWalls({ wall: C.wood, planks: true, windows: 0 }), deck: paintRackDeck(), support: paintWalls({ wall: shade(C.wood, -0.18), planks: true, windows: 0 }) },
  });
  add(popup(null, null, { node, height: 0.55, x, z, yaw, level: true }), 0.96 + i * 0.04);
});

// the arrival platform in front of the drying house
const YAW = Math.atan2(unit(trackTan(1))[0], unit(trackTan(1))[1]) - Math.PI / 2;
const PLAT = { x: 7.6, z: -11.9, yaw: YAW };
{
  const co = cardOpts(PLAT.x, PLAT.z, 1, null, 1);
  const node = platform({
    w: 6.2, d: 2.3, h: 0.42, paper, seed: 91, print: co,
    paints: { face: paintWalls({ wall: C.stone, windows: 0 }), deck: paintDeck(C.stone), support: paintWalls({ wall: shade(C.stone, -0.16), windows: 0 }) },
  });
  add(popup(null, null, { node, height: 0.42, ...PLAT, level: true }), 1.0);
}

// name board, lamp and crates at the platform
{
  const signPts = fromDrawing((g) => {
    draw2.rect(g, -0.07, 0, 0.14, 1.9);
    draw2.rect(g, -0.74, 1.36, 1.48, 0.54, 0.05);
  }, { w: 1.55, h: 1.95 });
  add(popup(signPts, (P) => {
    const { box } = P;
    P.gradient(shade(C.sign, 0.06), shade(C.sign, -0.1), 0.4); P.felt(0.8);
    P.draw((g) => {
      const bx = box.x0 + box.w * 0.04, bw = box.w * 0.92, by = box.y0 + box.h * 0.73, bh = box.h * 0.23;
      g.fillStyle = C.ink; g.fillRect(bx, by, bw, bh);
      g.fillStyle = C.sign; g.font = `${box.h * 0.14}px Georgia, 'Times New Roman', serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('TEA HILL', bx + bw / 2, by + bh * 0.54);
    });
  }, { x: 9.6, z: -12.5, yaw: YAW + Math.PI, scale: 1.0 }), 1.1);

  const lampPts = fromDrawing((g) => {
    draw2.rect(g, -0.065, 0, 0.13, 2.62);
    draw2.rect(g, -0.26, 2.3, 0.52, 0.66, 0.06);
    draw2.poly(g, [[-0.34, 2.96], [0.34, 2.96], [0.2, 3.16], [-0.2, 3.16]]);
  }, { w: 0.72, h: 3.2 });
  const lampH = popup(lampPts, (P) => {
    const { box } = P;
    P.gradient(shade(C.beam, 0.1), shade(C.beam, -0.18), 0);
    P.layer(shape.rect(box.w * 0.4, box.h * 0.17).map(([x, y]) => [x, y + box.h * 0.727]), C.window, { rim: 0.8, lip: 0.5 });
  }, { x: 4.9, z: -11.3, yaw: YAW, scale: 1.0 });
  add(lampH, 1.14);
  glowing(lampH.group);
  lamp(4.9, 2.95, -11.3, 0.8, 10);

  const crate = fromDrawing((g) => {
    draw2.rect(g, -0.3, 0, 0.6, 0.48, 0.03);
    draw2.rect(g, -0.34, 0.44, 0.68, 0.06);
  }, { w: 0.72, h: 0.54 });
  [[9.0, -12.0, 0.2], [9.5, -12.5, -0.4]].forEach(([x, z, yaw], i) => {
    add(popup(crate, paintWalls({ wall: C.wood, planks: true, windows: 0 }), { x, z, yaw, scale: 1 }), 1.18 + i * 0.02);
  });
}

// ---------------------------------------------------------------- 7. the tram (long side to the camera) -------------------------------------------------
const tramRig = new THREE.Group();
scene.add(tramRig);
const tramBodyH = 2.15, tramRoof = 0.16, tramLen = 4.3, tramWide = 1.95;
{
  const co = cardOpts(0, 0, 1, null, 1);
  const node = new THREE.Group();
  const body = boxFold({
    w: tramWide * 0.97, d: tramLen, wallH: tramBodyH, roofH: tramRoof, paper, seed: 111, print: co,
    paints: {
      front: (P) => {                                 // the cab end: a big windscreen, a cream band, a headlamp
        const { box } = P;
        P.gradient(shade(C.tram, 0.1), shade(C.tram, -0.14), 0.4); P.felt(0.8);
        P.layer(shape.roundedRect(box.w * 0.58, box.h * 0.3, box.w * 0.06).map(([x, y]) => [x, y + box.h * 0.52]), C.window, { rim: 0.9, lip: 0.5 });
        P.layer((g) => g.fillRect(box.x0 - 1, box.y0 + box.h * 0.15, box.w + 2, box.h * 0.11), C.tramCream, { lip: 0.5 });
        P.draw((g) => { g.fillStyle = C.lamp; g.beginPath(); g.arc(box.w * 0.29, box.y0 + box.h * 0.28, box.w * 0.05, 0, 7); g.fill(); });
        P.innerShade(shade(C.tram, -0.5), { alpha: 0.24, blurPx: 7 });
      },
      gable: (P) => {                                 // the long side: four windows, cream bands, a dark underframe
        const { box } = P;
        P.gradient(shade(C.tram, 0.1), shade(C.tram, -0.12), 0.5); P.felt(0.9);
        const n = 4, ww = box.w * 0.168, wh = box.h * 0.3, y0 = box.y0 + box.h * 0.48;
        for (let i = 0; i < n; i++) {
          const x = box.x0 + box.w * (0.11 + 0.78 * (i / (n - 1))) - ww / 2;
          P.layer(shape.roundedRect(ww, wh, ww * 0.1).map(([x2, y2]) => [x2 + x, y2 + y0]), C.window, { rim: 0.9, lip: 0.6 });
        }
        P.layer((g) => g.fillRect(box.x0 - 1, box.y0 + box.h * 0.36, box.w + 2, box.h * 0.075), C.tramCream, { lip: 0.55 });
        P.layer((g) => {                              // skirt, bogies, wheels
          g.fillStyle = shade(C.ink, 0.14); g.fillRect(box.x0 - 1, box.y0 - 1, box.w + 2, box.h * 0.16);
          for (const bx of [0.24, 0.76]) {
            g.beginPath(); g.ellipse(box.x0 + box.w * bx, box.y0 + box.h * 0.035, box.w * 0.06, box.w * 0.06, 0, 0, 7); g.fill();
            g.fillStyle = shade(C.ink, 0.5);
            g.beginPath(); g.arc(box.x0 + box.w * bx, box.y0 + box.h * 0.035, box.w * 0.022, 0, 7); g.fill();
            g.fillStyle = shade(C.ink, 0.14);
          }
        }, shade(C.ink, 0.14), { lip: 0.4 });
        P.innerShade(shade(C.tram, -0.5), { alpha: 0.24, blurPx: 8 });
      },
      roof: paintRoof({ roof: '#43414a', rows: 1 }),
    },
  });
  body.position.set(0, 0.26, tramLen / 2);           // body spans z in [-d,0]: centre it, lift it onto its bogies
  node.add(body);
  const rear = makeCard(shape.rect(tramWide, tramBodyH), {
    paper, thickness: 0.08, edgeWidth: 0.07, back: 'kraft', seed: 121, folds: ['bottom'],
    pxPerUnit: co.pxPerUnit, effects: co.effects,
    paint: (P) => {
      const { box } = P;
      P.gradient(shade(C.tram, 0.06), shade(C.tram, -0.18), 0.4); P.felt(0.8);
      P.layer(shape.rect(box.w * 0.62, box.h * 0.22, box.w * 0.05).map(([x, y]) => [x, y + box.h * 0.56]), C.window, { rim: 0.8, lip: 0.5 });
    },
  });
  rear.position.set(0, 0.26, -tramLen / 2 - 0.06);
  rear.rotation.y = Math.PI;
  node.add(rear);
  const cap = makeCard(shape.rect(tramWide * 0.86, 0.2), {
    paper, thickness: 0.07, edgeWidth: 0.05, back: 'kraft', seed: 113, folds: ['bottom'],
    pxPerUnit: co.pxPerUnit, effects: co.effects,
    paint: (P) => { P.gradient(shade(C.tramCream, 0.1), shade(C.tramCream, -0.12), 0.4); P.felt(0.7); },
  });
  // (no ridge cap: a flat-roofed railcar)
  add(popup(null, null, { node, height: tramBodyH + tramRoof + 0.26, x: 0, z: 0, yaw: 0, self: true, parent: tramRig }), 1.22);
}

// ---------------------------------------------------------------- 8. life: mist between the terraces, drifting leaves, birds, smoke -------------------------------------------------
const life = createLife({ scene, camera: H.camera, heroHeight: 3.2, seed: 41, wind: [0.92, 0.24], box: { w: 40, d: 26, h: 9 } });
life.mist({ count: 7, size: [6, 10], y: 1.4, alpha: 0.13, color: '#eef0e4', drift: 0.16 });
life.fallers({ count: 22, colors: [C.leafLit, C.flower, '#cfe0a0'], cut: 'leaf', size: [0.2, 0.34], fall: [0.5, 0.95], sway: 0.7 });
life.flock({ size: 5, every: 13, cross: 18, height: 6.2, span: 54, colors: ['#f8f3e8', '#e7e0d1'], flap: 7 });
life.puffs({
  at: [[SHED.x + Math.cos(SHED.yaw) * shedW * 0.24, shedH + shedRoof * 0.95, SHED.z - Math.sin(SHED.yaw) * shedW * 0.24]],
  perEmitter: 3, life: 4.2, rise: 0.72, size: [0.14, 0.3], drift: 0.36, wobble: 0.08, colors: ['#f6efe0', '#e6ddc9'],
});

// ---------------------------------------------------------------- 9. the film: travel with the tram, then open up on the station -------------------------------------------------
const camAt = (t) => {
  const u = clamp01(t / 10), pose = tramPose(t);
  const tgt = [pose.x, 3.5 - 0.6 * u, pose.z];
  const azim = 0.13 - 0.09 * u, pitchDeg = 20 + 2.2 * u, dist = 21 + 19 * u * u;
  return { tgt, pos: polarCameraPos({ target: tgt, azim, pitchDeg, dist, time: t, drift: 0.1 }), yaw: azim, pitchDeg, dist };
};
const check = checkContinuity(camAt, { duration: 10, fps: 30, maxPosStep: 1.2, maxDistStep: 0.9, maxAngleStep: 0.2, maxPitchStep: 1.2 });
if (!check.ok) console.warn('papercraft: the camera path jumps', check.issues);

H.setCameraController((t, dt, ctx) => {
  const c = camAt(t);
  ctx.target.set(c.tgt[0], c.tgt[1], c.tgt[2]);
  ctx.camera.position.set(c.pos[0], c.pos[1], c.pos[2]);
  ctx.camera.lookAt(ctx.target);
  ctx.setFocus(c.tgt[0], 1.4, c.tgt[2]);
  ctx.fitShadow(ctx.lights, ctx.target);
});

H.cue(0.1, () => {
  rise.sort((a, b) => a.t - b.t);
  const n = rise.length;
  rise.forEach((r, i) => H.fold(r.h, true, n > 1 ? Math.min(1.25, (i / (n - 1)) * 1.25) : 0));
});

// the tram runs on its own clock, so any chunk of the capture replays it exactly
H.onStep((t) => {
  const p = tramPose(t);
  tramRig.position.set(p.x, 0, p.z);
  tramRig.rotation.y = p.yaw;
});
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => {
  life.reset(H.target);
  const p = tramPose(0);
  tramRig.position.set(p.x, 0, p.z); tramRig.rotation.y = p.yaw;
});

H.start();
