// Light presets per time of day. The sun is CAMERA-RELATIVE and frozen per shot (world.ts update()):
// az = degrees from the shot camera's forward axis (0 = sun straight ahead = backlight, +90 = screen right,
// 180 = behind camera), el = elevation. lit/shade/lift are LINEAR RGB multipliers for shade.ts (may exceed 1).
// Field names follow lighting.md 9.1 exactly (the CHAR and POST agents read them); values are tuned on renders.
type C3 = [number, number, number];
export type LightPreset = {
  az: number; el: number;
  lit: C3; shade: C3; lift: C3; lambert: number; sideK: number; term: number;      // world two-tone (shade.ts)
  charTint: C3; charShade: number; charGrad: number; bodyGrad: number; sideTint: C3; // character cards (cast.ts)
  blob: C3; actorShadow: boolean;                                                    // contact blobs / card shadows
  top: string; hor: string; skyCurve: C3; fog: string; fogNear: number; fogFar: number; sunDisc: string; // depth.md 6.5
  sunCol: string; sunI: number; sky: string; ground: string; hemiI: number;         // three lights (unpatched mats only)
  bias: number; normalBias: number;
};
export const LIGHTS: Record<"day" | "golden" | "interior" | "night" | "lamp", LightPreset> = {
  day: {
    az: 75, el: 48,
    // ROUND 4: day frames already measure pale+bright (test15 day sat 0.26-0.37,
    // lum 0.44-0.65 vs ref 0.52/0.372) so lit is NOT raised; only the blue lift
    // is flattened (B/R 2.2 -> 1.64) so shadow sides stop going deep blue, and
    // LOOK day sat goes back up (below). Shade a touch brighter/flatter.
    lit: [1.52, 1.47, 1.36], shade: [0.30, 0.31, 0.38], lift: [0.058, 0.063, 0.095], lambert: 0.35, sideK: 0.84, term: 0.2,
    charTint: [1.0, 0.95, 0.94], charShade: 0.86, charGrad: 0.07, bodyGrad: 0.2, sideTint: [0.94, 0.93, 0.98],
    blob: [0.62, 0.58, 0.58], actorShadow: false,
    top: "#3e7fd2", hor: "#b8d0ec", skyCurve: [0.0, 0.5, 0.6], fog: "#b8d0ec", fogNear: 25, fogFar: 300, sunDisc: "#000000",
    sunCol: "#fff3e0", sunI: 2.8, sky: "#dcecff", ground: "#a99a84", hemiI: 0.55,
    bias: -0.00025, normalBias: 0.015,
  },
  // Room with one window or a high lamp: warm key, cool shade, dark ceiling. (toonfacts v3.12 starting values — tune on real renders)
  interior: {
    az: 55, el: 32,
    lit: [1.42, 1.26, 1.00], shade: [0.24, 0.23, 0.32], lift: [0.05, 0.05, 0.08], lambert: 0.38, sideK: 0.80, term: 0.12,
    charTint: [1.0, 0.90, 0.78], charShade: 0.80, charGrad: 0.12, bodyGrad: 0.26, sideTint: [0.84, 0.82, 0.95],
    blob: [0.46, 0.43, 0.50], actorShadow: true,
    top: "#2a2030", hor: "#6b5648", skyCurve: [0.1, 0.55, 0.9], fog: "#4a3b3a", fogNear: 12, fogFar: 90, sunDisc: "#000000",
    sunCol: "#ffd9a0", sunI: 3.4, sky: "#4b4256", ground: "#5a4436", hemiI: 0.30,
    bias: -0.0004, normalBias: 0.02,
  },
  // A single practical in frame (candle, bulb, screen): tight warm pool, hard falloff. (toonfacts v3.12 starting values — tune on real renders)
  lamp: {
    az: 20, el: 18,
    // ROUND 4: same disease as golden, worse (lit B/R was 0.39, LOOK sat 1.10):
    // flatten lit/shade/lift chromaticity and raise shade so the lantern night
    // (u 0.505-0.62, not in test15) does not render orange-on-deep-blue.
    lit: [1.58, 1.24, 0.82], shade: [0.20, 0.20, 0.30], lift: [0.04, 0.04, 0.065], lambert: 0.42, sideK: 0.80, term: 0.08,
    charTint: [1.0, 0.89, 0.72], charShade: 0.76, charGrad: 0.15, bodyGrad: 0.30, sideTint: [0.85, 0.82, 0.95],
    blob: [0.38, 0.32, 0.34], actorShadow: true,
    top: "#241c2c", hor: "#6b4630", skyCurve: [0.1, 0.6, 1.0], fog: "#46322a", fogNear: 8, fogFar: 70, sunDisc: "#000000",
    sunCol: "#ffc070", sunI: 4.2, sky: "#3a2e3c", ground: "#4a3024", hemiI: 0.22,
    bias: -0.0005, normalBias: 0.025,
  },
  // ROUND-2: dawn/golden de-oranged. The bridge sunset values (lit blue 0.24,
  // sun #ffab5e) crushed every blue channel on the village lane (test sheet
  // u0-0.14 read solid orange). Same two-tone structure, repo anchors kept:
  // peach horizon, violet-blue shade, warm-but-not-orange lit.
  // ROUND 4 (R3 check_look sat 0.615 / lum 0.315, ref 0.520/0.372): the median
  // is set by the GOLDEN frames (7 of 12 sampled; day frames sat 0.26-0.37).
  // Root cause was NOT albedo saturation: uSat only mixes albedo toward its
  // luminance, but shade B/R 2.21 + lift B/R 4.0 (lift is ADDITIVE, not scaled
  // by albedo) turned every dark/shadowed surface deep blue (#224499 was a top
  // colour, blue share ~30% at sat ~0.73), and the Neutral toe crush on those
  // dark pixels + golden grade (mid sat x1.12, blue shadow tint) re-saturated
  // whatever uSat 0.88 removed. Fix is chromaticity flattening + shade lift:
  // lit B/R 0.60->0.68 (lum x1.10), shade B/R 2.21->1.61 (lum x1.54),
  // lift B/R 4.0->1.8. Lit/shade lum contrast 6.7x -> 4.8x (day is 4.9x), so
  // two-tone modelling survives; accent albedos stay saturated in lit
  // (brick sat ~0.84, grass ~0.66 in forward sim), shade reads violet-grey.
  golden: {
    az: 6, el: 7,
    lit: [1.41, 1.13, 0.96], shade: [0.23, 0.24, 0.37], lift: [0.05, 0.056, 0.09], lambert: 0.35, sideK: 0.86, term: 0.09,
    charTint: [1.0, 0.94, 0.88], charShade: 0.88, charGrad: 0.1, bodyGrad: 0.25, sideTint: [0.88, 0.87, 1.0],
    blob: [0.75, 0.74, 0.9], actorShadow: true,
    top: "#9d8aa6", hor: "#ffdaa0", skyCurve: [0.05, 0.6, 1.0], fog: "#eccdaa", fogNear: 50, fogFar: 380, sunDisc: "#ffd9a8",
    sunCol: "#ffc38a", sunI: 3.8, sky: "#c6c9e4", ground: "#85778a", hemiI: 0.55,
    bias: -0.0006, normalBias: 0.03,
  },
  // night (the Yakhchal short, 2026-11-14): MOONLIGHT, not a dimmed day. Blue key about #5b7fd6 raking the pools
  // (az -60 = screen left, el 42: long glints across the water sheets), deep blue-violet shade with a warm lift
  // left in for torch / lantern contrast; charTint cool so faces stay moonlit (the sun disc becomes the moon).
  night: {
    az: -60, el: 42,
    lit: [0.55, 0.72, 1.3], shade: [0.13, 0.16, 0.34], lift: [0.02, 0.03, 0.08], lambert: 0.3, sideK: 0.8, term: 0.12,
    charTint: [0.76, 0.85, 1.1], charShade: 0.8, charGrad: 0.09, bodyGrad: 0.24, sideTint: [0.84, 0.88, 1.02],
    blob: [0.46, 0.52, 0.72], actorShadow: false,
    top: "#070b1e", hor: "#2b3f76", skyCurve: [0.0, 0.45, 0.8], fog: "#26355e", fogNear: 18, fogFar: 210, sunDisc: "#cfe0ff",
    sunCol: "#8fa8e8", sunI: 1.7, sky: "#33436f", ground: "#1a2138", hemiI: 0.5,
    bias: -0.0005, normalBias: 0.03,
  },
};

/** world-only look per light (sky stops by elevation in degrees, river colours, cloud palette). All colours are
 *  ON-SCREEN targets under the current PBR-Neutral tone map; world.ts pre-inverts the tone map (shade.ts untone). */
export type WorldLook = {
  sky: { c: string[]; e: number[] };                         // 5 stops: c[i] at elevation e[i] (deg), smoothstep between
  water: { near: string; mid: string; far: string; crest: string; trough: string; glint: string; shade: C3 };
  bounce: C3;                                                 // shade.ts uBounce: albedo x bounce on shaded faces turned to the lens
  sat: number;                                                // shade.ts uSat: world albedo saturation (1 = as painted)
  cloud: { lit: string; mid: string; shade: string };
};
export const LOOK: Record<"day" | "golden" | "interior" | "night" | "lamp", WorldLook> = {
  day: {
    // depth.md 2.2: horizon #9fb6e6 just above the skyline, upper sky #5e93d9 at ~20 deg (grade: frame top #5997e2)
    sky: { c: ["#b8d0ec", "#9cbfea", "#6a9fe0", "#5b95dd", "#3f7fd0"], e: [0, 3, 8, 16, 40] },
    water: { near: "#22a7b6", mid: "#167fb2", far: "#1a5596", crest: "#7ddfe8", trough: "#0e4a80", glint: "#ffffff", shade: [0.5, 0.56, 0.72] },
    cloud: { lit: "#fbf8f1", mid: "#e1e5f3", shade: "#c3cbe9" },
    bounce: [0.012, 0.01, 0.008],
    // ROUND 4: 0.94 -> 1.00. Day frames measure sat 0.26-0.37 (pale), so
    // cutting day uSat further would kill colour; bridge original was 1.08.
    sat: 1.00,
  },
  // interior (toonfacts v3.12 starting values): warm practical-lit room — brown-amber sky dome, cool water, warm clouds.
  interior: {
    sky: { c: ["#6b5648", "#53423c", "#3e3139", "#2e2430", "#221a28"], e: [0, 4, 10, 20, 40] },
    water: { near: "#3a4f66", mid: "#2b3d53", far: "#22303f", crest: "#6d8aa6", trough: "#182331", glint: "#ffe6bd", shade: [0.42, 0.44, 0.60] },
    cloud: { lit: "#f0dcc0", mid: "#c9ab94", shade: "#8a7080" },
    bounce: [0.05, 0.03, 0.01],
    sat: 0.98,
  },
  golden: {
    // dawn/golden, not orange dusk (ROUND-2): peach horizon, soft peach
    // through ~10 deg, rose at 20, violet-blue (not brown/mauve) at the top so
    // the shade side of the frame reads cool against the warm lit side.
    // ROUND 4: every stop lightened + desaturated a step (top was the dark
    // #8a6f8a slab); horizon stays peach, top stays violet.
    sky: { c: ["#ffdaa0", "#f6cf9f", "#e8b995", "#bfa0a4", "#9d8aa6"], e: [0, 4, 10, 20, 40] },
    water: { near: "#1e3a6e", mid: "#355f96", far: "#c9a28e", crest: "#cfa08c", trough: "#16294f", glint: "#ffe2b0", shade: [0.42, 0.46, 0.72] },
    cloud: { lit: "#f9d8b2", mid: "#e5b49c", shade: "#a393ac" },
    bounce: [0.035, 0.03, 0.025],
    // ROUND 4: 0.88 -> 0.80 only. Forward sim: uSat 1.10->0.88 moved median
    // sat by ~0.01 because the median pixel's saturation comes from shade/
    // lift chromaticity, not albedo; the preset flattening above does the
    // work, this is a small extra so lit accents do not go neon.
    sat: 0.80,
  },
  // night (the Yakhchal short): deep blue -> near-black top, sat 1.0 (the grade adds the cool shadow tint);
  // water is a DARK sheet with a pale moon-glint channel, sand cools to blue-grey.
  night: {
    sky: { c: ["#2b3f76", "#22305e", "#131c40", "#0a0f2a", "#05081a"], e: [0, 3, 8, 16, 40] },
    water: { near: "#16305a", mid: "#0f2548", far: "#18294e", crest: "#9fc4e8", trough: "#0a1834", glint: "#e8f2ff", shade: [0.4, 0.45, 0.68] },
    cloud: { lit: "#3d4a78", mid: "#2b3560", shade: "#1c2448" },
    bounce: [0.0, 0.01, 0.04],
    sat: 1.0,
  },
  // lamp (toonfacts v3.12 starting values): single practical — deep warm brown dome, candle-lit water glint.
  lamp: {
    sky: { c: ["#6b4630", "#54382c", "#3f2c28", "#2e2126", "#241c2c"], e: [0, 4, 10, 20, 40] },
    water: { near: "#4a3324", mid: "#38261e", far: "#281c18", crest: "#c08a52", trough: "#1a1210", glint: "#ffd79a", shade: [0.40, 0.36, 0.44] },
    cloud: { lit: "#ffc894", mid: "#c08a64", shade: "#6e5058" },
    bounce: [0.06, 0.04, 0.015],
    sat: 0.96,
  },
};
