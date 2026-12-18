// Cloud Lighthouse master clock: 59s, 1770f @30fps. Line timings measured
// from Kokoro bm_george voice.wav (audio/timings.json); words.ts derives from these.
export const TOTAL = 1770;
export const FPS = 30;
export type Line = { n: number; text: string; start: number; end: number };
// start/end in seconds, filled from measured voice (see audio/timings.json)
export const LINES: Line[] = [
  { n: 1, text: "The lighthouse lamp died, but its oil tank was full.", start: 0.244, end: 3.686 },
  { n: 2, text: "Below them, whale-ships sailed a sea of clouds.", start: 3.999, end: 6.858 },
  { n: 3, text: "Keeper Bram touched the wick: seawater.", start: 7.171, end: 9.777 },
  { n: 4, text: "How did ocean climb a tower above clouds?", start: 10.090, end: 13.053 },
  { n: 5, text: "Apprentice Mira found wet prints circling the lamp.", start: 13.366, end: 16.787 },
  { n: 6, text: "Yet no whale-ship had docked that night.", start: 17.100, end: 19.624 },
  { n: 7, text: "Then something huge cried beyond the glass.", start: 19.937, end: 22.816 },
  { n: 8, text: "A lost baby sky-whale circled, calling its mother.", start: 23.129, end: 26.404 },
  { n: 9, text: "Its spray had soaked the wick, killing light.", start: 26.717, end: 29.470 },
  { n: 10, text: "Mira relit it; the baby thrashed away, blinded.", start: 29.783, end: 33.267 },
  { n: 11, text: "Why did the light it needed hurt it?", start: 33.580, end: 35.770 },
  { n: 12, text: "Bram said, \"That beam guides ships, not eyes.\"", start: 36.083, end: 39.108 },
  { n: 13, text: "So they dimmed lamp and tilted mirror downward.", start: 39.421, end: 42.487 },
  { n: 14, text: "Soft light painted a path across cloud sea.", start: 42.800, end: 45.742 },
  { n: 15, text: "Baby followed, until deeper call answered from below.", start: 46.054, end: 49.601 },
  { n: 16, text: "At dawn, mother and child vanished together into gold.", start: 49.914, end: 53.231 },
  { n: 17, text: "The lamp had died to teach them: sometimes, to save someone, shine less.", start: 53.544, end: 58.300 },
];
export const lineAt = (f: number) => {
  const t = f / FPS;
  return LINES.find((l) => t >= l.start && t < l.end + 0.32) ?? LINES[LINES.length - 1];
};
export const RELIGHT_F = Math.round(30.7 * FPS); // Mira relights, line 10
export const DIM_F = Math.round(40.3 * FPS); // mirror tilt, line 13
export const DAWN_F = Math.round(49.9 * FPS);
