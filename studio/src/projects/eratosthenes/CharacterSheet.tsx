// Character sheet — Ustad Ji ki bheji hui cast.ts ke saare 12 characters
// ek hi frame mein, naam ke saath, approval ke liye (2026-12-12).
// Asal CAST draw se canvas par render hota hai (wahi drawing jo video
// mein jayegi), har character bara, saaf, activity pose/expression mein,
// koi doosre ke peeche chhupa nahi. Video render sheet approve honay ke
// baad hoga.
import React, { useEffect, useRef } from "react";
import { AbsoluteFill, delayRender, continueRender } from "remotion";
import { Pen } from "./toon";
import type { FrontOpts } from "./toon";
import { CAST, NAMES } from "./cast";

export const SHEET_W = 1920;
export const SHEET_H = 1680;

type Id = keyof typeof CAST;
const ORDER: Id[] = [
  "eratosthenes", "scribeBoy", "librarian", "camelDriver",
  "wellKeeper", "bazaarWoman", "philosopher", "guard",
  "waterWoman", "merchant", "syeneChild", "astronomer",
];
// Activity pose har character ka: wahi harkat jo video mein hogi.
const POSES: Record<Id, FrontOpts> = {
  eratosthenes: { headTilt: 3, look: 0.5, facing: 1 },
  scribeBoy: { headTilt: 6, tilt: 2, look: 0.4 },
  librarian: { headTilt: 3, look: 0.6, facing: 1 },
  camelDriver: { tilt: -4, headTilt: 2, facing: -1 },
  wellKeeper: { tilt: 3, headTilt: 2 },
  bazaarWoman: { wave: 0.7, headTilt: 3 },
  philosopher: { tilt: 2.5, headTilt: -2, facing: -1 },
  guard: { look: 0.9, facing: 1 },
  waterWoman: { tilt: 2, headTilt: -2 },
  merchant: { headTilt: 6, tilt: 2 },
  syeneChild: { headTilt: 4, facing: 1 },
  astronomer: { headTilt: -5, look: 0.5, facing: -1 },
};
const ACTIVITY: Record<Id, string> = {
  eratosthenes: "measuring the shadow",
  scribeBoy: "writing the numbers",
  librarian: "carrying the scrolls",
  camelDriver: "pulling the rope",
  wellKeeper: "lifting the jar",
  bazaarWoman: "calling customers",
  philosopher: "thinking deeply",
  guard: "standing guard",
  waterWoman: "balancing the jar",
  merchant: "counting coins",
  syeneChild: "hopping with bucket",
  astronomer: "watching the stars",
};

/** fitText-style fit: largest px (<= start) whose measured text fits maxW. */
function fitText(g: CanvasRenderingContext2D, text: string, maxW: number, startPx: number, weight = 700) {
  let px = startPx;
  g.font = `${weight} ${px}px Georgia, serif`;
  while (g.measureText(text).width > maxW && px > 12) {
    px -= 2;
    g.font = `${weight} ${px}px Georgia, serif`;
  }
  return px;
}

function drawSheet(cv: HTMLCanvasElement) {
  const g = cv.getContext("2d")!;
  const bg = g.createLinearGradient(0, 0, 0, SHEET_H);
  bg.addColorStop(0, "#bfe3f2"); bg.addColorStop(0.62, "#f6e7c8"); bg.addColorStop(1, "#eed9ae");
  g.fillStyle = bg; g.fillRect(0, 0, SHEET_W, SHEET_H);

  g.textAlign = "center";
  g.fillStyle = "#26324a";
  fitText(g, "ERATOSTHENES — CHARACTER SHEET", SHEET_W - 160, 58);
  g.fillText("ERATOSTHENES — CHARACTER SHEET", SHEET_W / 2, 84);
  fitText(g, "12 characters · unique costumes & accessories · approval ke liye", SHEET_W - 200, 34, 400);
  g.fillStyle = "#5a4a38";
  g.fillText("12 characters · unique costumes & accessories · approval ke liye", SHEET_W / 2, 132);

  const cols = 4, rows = 3;
  const cellW = SHEET_W / cols;
  const top = 160, cellH = (SHEET_H - top) / rows;
  ORDER.forEach((id, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const cx = col * cellW + cellW / 2;
    const cellTop = top + row * cellH;
    g.fillStyle = "rgba(214,188,140,0.85)";
    g.beginPath();
    g.ellipse(cx, cellTop + 350, cellW * 0.4, 24, 0, 0, Math.PI * 2);
    g.fill();
    const tallProp = id === "guard" || id === "camelDriver" || id === "astronomer";
    const scale = ((cellH - 128) / 1000) * (id === "astronomer" ? 0.8 : id === "guard" ? 0.86 : tallProp ? 0.94 : 1);
    const dx = id === "guard" ? -42 : id === "astronomer" ? -48 : id === "camelDriver" ? -30 : 0;
    g.save();
    g.translate(cx + dx - 300 * scale, cellTop - 22 + (id === "astronomer" ? 86 : id === "guard" ? 52 : 0));
    g.scale(scale, scale);
    CAST[id](new Pen(g), { mode: "stand", ...POSES[id] });
    g.restore();
    const name = NAMES[id];
    fitText(g, name, cellW - 90, 40);
    const w = g.measureText(name).width + 52;
    const py = cellTop + 368;
    g.fillStyle = "rgba(255,250,235,0.92)";
    g.strokeStyle = "#26324a"; g.lineWidth = 3;
    g.beginPath();
    g.roundRect(cx - w / 2, py, w, 56, 28);
    g.fill(); g.stroke();
    g.fillStyle = "#26324a";
    g.fillText(name, cx, py + 41);
    fitText(g, ACTIVITY[id], cellW - 60, 27, 400);
    g.font = g.font.replace("400", "italic 400");
    g.fillStyle = "#6a5638";
    g.fillText(ACTIVITY[id], cx, py + 88);
  });
}

export const CharacterSheet: React.FC = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const handle = delayRender("character sheet draw");
    if (ref.current) drawSheet(ref.current);
    continueRender(handle);
  }, []);
  return (
    <AbsoluteFill>
      <canvas ref={ref} width={SHEET_W} height={SHEET_H} style={{ width: SHEET_W, height: SHEET_H }} />
    </AbsoluteFill>
  );
};
