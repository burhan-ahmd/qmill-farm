// SOUND EFFECTS - "Piggly Wiggly" (Agent 9). 29 cues, ~1 per 2.2 s, every cue on a
// VISIBLE event (references/09_VOICEOVER_CAPTIONS_SFX.md): volume 0.20-0.30 with the
// voice at 1.0, tonal sounds in breath gaps / on last words, whoosh only on the one
// documented whip (beat 8), starting WHOOSH_LEAD before it. Full cue table, bed and
// mix notes: project/sfx/SFX.md. New piggly_* sounds synthesised by
// project/sfx/synth_piggly.py, levelled like the library (active RMS -20 dBFS).
//
// SHOT NAMES: timeline.ts was still the template when this was written, so shot names reconciled by coordinator to timeline.ts (hook..punchline = beats 1..15);
// every cue locks to the spoken word via at() and moves with the voice. w() keeps an
// estimated-time fallback + console.warn only as a crash guard.
import {type Sfx, at, cue, WHOOSH_LEAD} from '../../engine/audio/sfx_api';

/** at(shot, word) with an estimated-time fallback until the timeline's shot names land */
const w = (shot: string, word: string, est: number, off = 0): number => {
  try {
    return at(shot, word, 1, off);
  } catch {
    console.warn(`sfx: ${shot}/"${word}" not in timeline yet - using estimate ${est}s (see project/sfx/SFX.md)`);
    return Math.max(0, est + off);
  }
};

export const SFX: Sfx[] = [
  // beat 1 - cold open: basket thrust toward camera, empty clerk counter behind
  cue(w('hook', 'customers', 2.0), 'piggly_basket', 'Saunders hands the wooden basket toward camera / to the baffled mother', 0.22),
  // beat 2 - old world: clerk scoops from barrels behind the high counter
  cue(w('oldworld', 'fetched', 5.1), 'piggly_scoop', 'old clerk scoops dry goods out of a barrel', 0.22),
  // beat 3 - grocers failing: neighbouring shutters come down
  cue(w('underdog', 'fail', 10.3), 'piggly_shutter', "neighbouring grocer's roller shutters come down", 0.24),
  // beat 4 - Memphis storefront reveal: doors open, crowd gathers, no counter inside
  cue(w('memphis', 'opened', 12.8), 'shop_bell', 'store doors open under the PIGGLY WIGGLY sign', 0.24),
  cue(w('memphis', 'store', 13.4), 'piggly_crowd', 'curious crowd murmurs at the open storefront', 0.2),
  // beat 5 - turnstile, basket, one-way aisles of price-marked packages
  cue(w('turnstile', 'turnstile', 15.4), 'piggly_turnstile', 'mother pushes through the turnstile, arm ratchets and clacks', 0.26),
  cue(w('turnstile', 'aisles', 18.0), 'piggly_steps', 'her footsteps on the shop tile down the one-way aisle', 0.2),
  cue(w('turnstile', 'price-marked', 19.4), 'paper', 'paper price tags flip past on the packages either side', 0.2),
  // beat 6 - staff stock but refuse to choose; cash-only checkout
  cue(w('refuse', 'stocked', 20.2), 'thud', 'clerk sets a tin down on the shelf while stocking', 0.22),
  cue(w('refuse', 'Cash', 22.8), 'cash', 'checkout register bell and drawer as the cashier rings up', 0.24),
  cue(w('refuse', 'credit', 23.7), 'piggly_receipt', 'printed receipt tears off and curls out of the adding machine', 0.2),
  cue(w('refuse', 'delivery', 24.2), 'coins', 'farmer counts out coins instead of credit, on the last word', 0.24),
  // beat 7 - opening spectacle vs rival mockery
  cue(w('brassband', 'played', 25.7), 'piggly_band', 'distant brass band plays outside to lure people in', 0.2),
  cue(w('brassband', 'laughed', 27.7), 'piggly_laugh', 'rival grocer laughs across the street, short and tasteful', 0.2),
  // beat 8 - theft tension, whip to baskets overflowing with extras
  cue(w('theft', 'But', 31.6, -WHOOSH_LEAD), 'whoosh', 'whip pan from the pocket-shadow to the mother buying extras', 0.22),
  cue(w('theft', 'extras', 33.4), 'pop_soft', 'unplanned extra tin drops into her overflowing basket', 0.22),
  // beat 9 - growth montage: storefronts pop up, numbers on signs
  cue(w('growth', 'Nine', 34.8), 'pop', 'storefronts pop up around Memphis toward nine', 0.24),
  cue(w('growth', 'six', 36.2), 'pop_soft', 'signs multiply across the map toward six hundred fifteen', 0.22),
  // beat 10 - karma: the rival installs his own turnstile
  cue(w('copycats', 'copying', 39.6), 'piggly_turnstile', "rival grocer's own turnstile ratchets as he copies Saunders", 0.22),
  // beat 11 - bank, ticker tape, borrowed millions
  cue(w('twist', 'betting', 42.2), 'piggly_ticker', 'ticker tape chatters past in the bank', 0.2),
  cue(w('twist', 'borrowed', 43.3), 'slide', 'banker slides the loan papers across the desk to Saunders', 0.22),
  // beat 12 - price leaps on the board, stamped notice, collapse
  cue(w('crash', 'leapt', 45.9), 'riser', 'ticker-board numbers visibly climb 39 toward 124', 0.22),
  cue(w('crash', 'exchange', 48.8), 'paper', "newsboy's headline flips from triumph to ruin", 0.22),
  cue(w('crash', 'five', 49.9), 'stamp', 'stamped five-days notice slams down', 0.28),
  cue(w('crash', 'collapsed', 51.0), 'piggly_collapse', 'board numbers tumble, papers flutter down, low thud', 0.28),
  // beat 13 - loss and stillness at the unfinished pink palace (one cue only)
  cue(w('pinkpalace', 'palace', 53.6), 'piggly_door', 'mansion gate/door closes with a long empty echo', 0.24),
  // beat 14 - thousands of stores without him, shoppers streaming through turnstiles
  cue(w('without_him', 'stores', 55.6), 'piggly_turnstile', 'shoppers stream through turnstiles down street after street', 0.2),
  // beat 15 - modern supermarket callback, final sign and smile
  cue(w('punchline', 'idea', 59.9), 'piggly_beep', 'modern checkout scanner beeps as she reaches it', 0.22),
  cue(w('punchline', 'question', 62.7, 0.25), 'shop_bell', 'final shop bell over the PIGGLY WIGGLY sign / knowing smile', 0.26),
];
