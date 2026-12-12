// "One Stick. One Question. The Whole Earth." — Eratosthenes, ~240 BC (Agent 1/6 story+voice).
// SHARED LAYOUT stations (x): 0=Alexandria Library courtyard, 16=obelisk/shadow-stick plaza
// Alexandria, 32=desert caravan route, 48=Syene well, 64=giant Earth globe finale.
// Hero travels 0 -> 16 -> 32 -> 48 -> 64. u0/u1 are film fractions from the MEASURED
// Kokoro bm_george sentence timings (voice starts 0.30 s in; each beat owns its trailing pause).
// Soundtrack: public/eratosthenes/soundtrack.mp3, 58.993 s, -16.0 LUFS / -2.5 dBTP, 48 kHz stereo.
export const FPS = 30;
export const TOTAL = 1770; // round(58.993 s x 30) — soundtrack is the master clock
export const STATIONS = [0, 16, 32, 48, 64];
export type Beat = { u0: number; u1: number; station: number; line: string };
export const BEATS: Beat[] = [
  { u0: 0.0000, u1: 0.0483, station: 0, line: "How do you measure the whole Earth with one stick?" },
  { u0: 0.0483, u1: 0.1361, station: 0, line: "In 240 BC, Eratosthenes ran Alexandria's great library." },
  { u0: 0.1361, u1: 0.1772, station: 0, line: "One scroll described a well in Syene." },
  { u0: 0.1772, u1: 0.2279, station: 0, line: "At summer noon, sunlight fell straight to its water." },
  { u0: 0.2279, u1: 0.2768, station: 0, line: "No shadow anywhere. But how could that be?" },
  { u0: 0.2768, u1: 0.3294, station: 16, line: "So he planted a stick in Alexandria, and waited." },
  { u0: 0.3294, u1: 0.3737, station: 16, line: "At that same noon, his stick cast a shadow." },
  { u0: 0.3737, u1: 0.4257, station: 16, line: "Same sun, same moment. Why different shadows?" },
  { u0: 0.4257, u1: 0.4804, station: 16, line: "Unless the Earth itself was curving beneath him." },
  { u0: 0.4804, u1: 0.5350, station: 16, line: "His shadow measured one fiftieth of a full circle." },
  { u0: 0.5350, u1: 0.5693, station: 32, line: "Then the missing piece was distance." },
  { u0: 0.5693, u1: 0.6152, station: 32, line: "Men paced the road to Syene, counting steps." },
  { u0: 0.6152, u1: 0.6713, station: 32, line: "Five thousand stadia, about eight hundred kilometres." },
  { u0: 0.6713, u1: 0.7247, station: 48, line: "At Syene's well, the sun stared back from the water." },
  { u0: 0.7247, u1: 0.7740, station: 64, line: "So one fiftieth of Earth equalled that road." },
  { u0: 0.7740, u1: 0.8373, station: 64, line: "Multiply by fifty: forty thousand kilometres around." },
  { u0: 0.8373, u1: 0.8680, station: 64, line: "Satellites later agreed." },
  { u0: 0.8680, u1: 0.9418, station: 64, line: "The biggest answers often hide in small things, noticed carefully." },
  { u0: 0.9418, u1: 1.0000, station: 64, line: "One stick. One question. The whole Earth." },
];
