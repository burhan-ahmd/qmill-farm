// "The Ball That Felt an Earthquake" — Zhang Heng, 132 AD (Agent C camera/captions).
// SHARED LAYOUT stations (x): 0=palace court Luoyang, 16=bronze workshop, 32=jar hall /
// observatory, 48=market / city, 64=west gate + messenger road (SCRIPT.md line list).
// ESTIMATED timings (voice not yet measured): 141 words over ~1770 frames (59 s at 30 fps),
// voice assumed to start ~0.30 s in and finish ~1 s before the end; each beat owns its
// trailing pause and beat lengths are weighted by spoken length (chars + per-word beat +
// sentence pause). REFINE u0/u1 from the measured Kokoro bm_george sentence timings when
// the soundtrack lands — keep station + line text, only the fractions move.
// Soundtrack (planned): public/zhangheng/soundtrack.mp3, ~59 s, -16 LUFS (SOUND.md).
export const FPS = 30;
export const TOTAL = 1770; // ~59.0 s at 30 fps — soundtrack is the master clock (refine with measured audio)
export const STATIONS = [0, 16, 32, 48, 64];
export type Beat = { u0: number; u1: number; station: number; line: string };
export const BEATS: Beat[] = [
  { u0: 0.0000, u1: 0.0734, station: 0, line: "How did a falling ball detect an earthquake nobody felt?" },
  { u0: 0.0734, u1: 0.1667, station: 0, line: "In 132 AD, in Luoyang, court astronomer Zhang Heng unveiled a strange bronze jar." },
  { u0: 0.1667, u1: 0.2559, station: 16, line: "Eight dragons circled its rim, each holding a ball above an open-mouthed toad." },
  { u0: 0.2559, u1: 0.3124, station: 16, line: "But what was hidden inside, waiting to move?" },
  { u0: 0.3124, u1: 0.4186, station: 32, line: "Therefore, when the ground trembled, an inner mechanism would tip one dragon and drop its ball." },
  { u0: 0.4186, u1: 0.4689, station: 32, line: "One day, a ball clanged into a toad." },
  { u0: 0.4689, u1: 0.5644, station: 48, line: "Yet Luoyang felt no shaking, so officials laughed: had Zhang Heng's invention failed?" },
  { u0: 0.5644, u1: 0.6379, station: 48, line: "But if nothing happened here, why had only that dragon moved?" },
  { u0: 0.6379, u1: 0.7712, station: 64, line: "Days later, a messenger arrived: an earthquake had struck about four hundred miles away, in exactly that dragon's direction." },
  { u0: 0.7712, u1: 0.8480, station: 64, line: "The jar had sensed distant tremors too faint for people to feel." },
  { u0: 0.8480, u1: 0.9169, station: 64, line: "Sometimes truth arrives quietly, before anyone believes it." },
  { u0: 0.9169, u1: 1.0000, station: 64, line: "A falling ball had detected an earthquake nobody felt." },
];
