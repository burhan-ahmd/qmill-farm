// STAGE - "Piggly Wiggly" (Clarence Saunders, Memphis 1916). Agent 6: staging / logic / motion.
// Identity timeline: frame f = voice time f / 30 (61.13 s, 15 shots, shotAt(f).name).
// Contract: Stage type is the template type set.tsx / Video.tsx / checkers expect.
//   people  - cast + bg shoppers, every person present for the whole shot (appear only on cuts),
//             unique activity each, spaced so nobody hides another (camera group keys, Agent 5).
//   carts   - ALWAYS []: CartP renders a wheeled folding-chair shopping cart; Burhan's rule and
//             beats.md say wooden baskets only, and the cart did not exist in 1916. Baskets are
//             PersonP.basket (woven basket card in the right hand, floor-guarded by the rig).
//   extra   - grocery Extras hooks: only 'sepia' (oldworld flashback grade, Video.tsx CSS filter).
//   things  - downtown Things props (placards / coins). NOTE: set.tsx does not render ThingsView
//             yet - coordinator/Agent 4 must wire it (see project/staging/STAGING.md).
//   cars    - two parked 1916 touring cars + one driving car on street beats (carOn lane paths).
// Logic (06_CHECKS / check_logic): person radius ~0.2*scale, solids expanded by 0.8*radius
// (~0.16 m); every position/path below keeps that clearance from walls, gondolas, counters,
// rails, barrels, crates and each other. Smith's counter x10.28..13.72 z0.33..0.98: clerk/banker
// z<0.17, customers z>1.14; its facade door is painted - nobody walks through it. Shopping flow
// door -> entry lane/turnstile (pass beside the post, x=0.24) -> basket stack -> front cross-aisle
// -> centre aisle (-z) -> side aisle back (+z) -> checkout (customer z~2.5) -> exit lane (x=-0.62).
// Bank beats use the Smith's cutaway redress per camera PROPS: tickerBoard [12,2.55,-1.35],
// loanDesk = counter volume [12,1.0,0.65], stampNotice [12,1.35,0.75]; pinkPalace [-14,3.0,4.12].
// Poses switch only via seq() (6-frame cross-fade, 10_STABILITY); positions move on pathAt keys.
// Constant seed per character so idle/blink phase does not drift while walking.
import {TOTAL, shotAt, T, type V3} from '../../engine/core/clock';
import {autoGaze, pathAt, carOn, type Key} from '../../engine/core/staging';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
export {TOTAL, shotAt};
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number};

const F = (s: number) => Math.round(s * 30);
/** frame at which word n of `word` in shot `shot` starts (voice-locked staging beats) */
const w = (shot: string, word: string, n = 1) => F(T(shot, word, n));
const k01 = (f: number, a: number, b: number) => Math.min(1, Math.max(0, (f - a) / Math.max(1, b - a)));
const ease = (t: number) => t * t * (3 - 2 * t);
type Act = Parameters<typeof seq>[1];
type Who = PersonP['who'];
const SEED: Partial<Record<Who, number>> = {saunders: 3.1, rival: 7.7, clerk1916: 5.3, granny1916: 9.2, mother1916: 4.6,
  farmer: 8.8, schoolboy: 2.4, cashier: 6.1, banker: 11.3, newsboy: 1.9, shopper: 13.7, shopper2: 15.1, youngwoman: 17.3, woman: 19.7};

export function stage(f: number): Stage {
  const s = shotAt(f), P: PersonP[] = [], extra: string[] = [], things: Things = {};
  const add = (who: Who, p: V3, list: Act, o: Partial<PersonP> = {}) =>
    P.push({who, p, seed: SEED[who], ...seq(f, list), ...o});
  const at = (keys: Key[]): V3 => { const [x, z] = pathAt(keys, f); return [x, 0, z]; };
  const K: CarP[] = [{p: [6.75, 0, 9.45], ry: Math.PI, col: '#2f4f6a'}, {p: [-6.75, 0, 9.45], ry: Math.PI, col: '#a8443a'}];

  switch (s.name) {
    case 'hook': { // cold open, front cross-aisle: basket thrust 'customers' 1.61, checkout counter empty
      const thrust = w('hook', 'customers');
      add('saunders', at([[0, -0.55, 0.55], [thrust, -0.55, 0.55], [thrust + 16, -0.35, 1.35]]),
        [[0, 'present', 'proud'], [thrust - 4, 'present', 'grin'], [w('hook', 'free'), 'proud', 'grin']],
        {basket: true, gaze: f < thrust ? 'cam' : [0.85, 1.35, 1.05]});
      add('mother1916', [0.85, 0, 1.05], [[0, 'idle', 'surprised'], [w('hook', 'clerks'), 'think', 'worried'],
        [thrust + 6, 'shrug', 'surprised'], [w('hook', 'free'), 'inspect', 'smirk']], {basket: true, gaze: [-0.45, 1.2, 0.9]});
      add('clerk1916', at([[0, -0.95, 1.15], [F(1.15), -0.45, 2.15], [F(2.75), -0.62, 3.75]]),
        [[0, 'tiredWalk', 'tired'], [F(2.75), 'slump', 'sad']], {pace: 1.15}); // fired clerk exits, counter empty
      add('granny1916', [-2.95, 0, -0.15], [[0, 'inspect', 'worried'], [thrust, 'inspect', 'surprised']],
        {basket: true, gaze: [-3.7, 1.3, -0.4]});
      add('farmer', [2.6, 0, 0.3], [[0, 'reach', 'neutral'], [w('hook', 'job'), 'inspect', 'surprised']],
        {basket: true, gaze: [3.7, 1.5, 0.1]});
      break;
    }
    case 'oldworld': { // Smith's cutaway clerk-only: scoop 'fetched' 4.32, queue customer-side z>1.14
      extra.push('sepia'); // flashback grade (look agent may veto - flagged in STAGING.md)
      add('clerk1916', [11.55, 0, -0.08],
        [[F(2.995), 'write', 'neutral'], [w('oldworld', 'fetched') - 4, 'reach', 'tired'],
         [w('oldworld', 'food'), 'count', 'neutral'], [w('oldworld', 'waited'), 'write', 'worried']],
        {gaze: f < w('oldworld', 'fetched') ? [11.9, 1.0, 0.65] : [10.45, 0.7, 1.55]});
      add('granny1916', [11.35, 0, 2.25], [[F(2.995), 'think', 'worried'], [w('oldworld', 'while'), 'cross', 'tired']],
        {gaze: [11.45, 1.35, -0.08]});
      add('farmer', [12.85, 0, 2.4], [[F(2.995), 'cross', 'neutral'], [w('oldworld', 'waited'), 'cross', 'angry']],
        {gaze: [11.6, 1.35, -0.08]});
      add('mother1916', [13.0, 0, 3.42], [[F(2.995), 'idle', 'worried'], [w('oldworld', 'waited') + 4, 'shrug', 'tired']],
        {gaze: [11.7, 1.35, -0.08]});
      break;
    }
    case 'underdog': { // street before Smith's facade: schoolboy carries, adult watches, shutters 'fail' 8.81
      const fail = w('underdog', 'fail');
      add('schoolboy', at([[F(6.21), 5.55, 6.25], [w('underdog', 'fourteen'), 6.95, 6.25], [w('underdog', 'clerk'), 7.75, 6.3]]),
        [[F(6.21), 'carry', 'grin'], [w('underdog', 'clerk'), 'proud', 'happy']], {basket: true, pace: 1.8});
      add('saunders', [9.25, 0, 6.15], [[F(6.21), 'think', 'neutral'], [w('underdog', 'watched'), 'present', 'worried'],
        [fail + 8, 'eureka', 'proud'], [w('underdog', 'credit'), 'proud', 'smirk']], {gaze: f < fail ? [11.7, 1.3, 5.9] : 'cam'});
      add('rival', [11.7, 0, 5.9], [[F(6.21), 'proud', 'smug'], [w('underdog', 'grocers'), 'cross', 'neutral'],
        [fail, 'slump', 'shock'], [w('underdog', 'wages'), 'slump', 'sad']], {gaze: [9.25, 1.4, 6.15]});
      add('clerk1916', at([[F(6.21), 13.35, 6.25], [fail + 20, 13.0, 6.45]]),
        [[F(6.21), 'tiredWalk', 'tired'], [fail + 20, 'slump', 'sad']], {pace: 1.05});
      add('mother1916', at([[F(6.21), 4.2, 7.15], [F(10.1), 1.0, 7.15]]),
        [[F(6.21), 'walk', 'neutral']], {basket: true, bg: true, pace: 1.0});
      if (f >= fail - 3) things.placards = [{p: [11.7, 2.45 - 0.95 * ease(k01(f, fail - 3, fail + 5)), 4.72], text: 'CLOSED'}];
      break;
    }
    case 'memphis': { // storefront reveal: doors 'opened' 11.10 + bell, Saunders holds door, shoppers gather
      const opened = w('memphis', 'opened');
      add('saunders', [1.55, 0, 5.15], [[F(10.183), 'present', 'proud'], [opened - 3, 'wave', 'grin'],
        [w('memphis', 'nobody'), 'present', 'grin'], [w('memphis', 'you'), 'proud', 'grin']],
        {gaze: f < w('memphis', 'nobody') ? 'cam' : [-0.4, 1.35, 5.95]});
      add('mother1916', at([[F(10.183), -1.7, 6.9], [opened + 14, -0.55, 5.95]]),
        [[F(10.183), 'walk', 'surprised'], [opened + 14, 'inspect', 'happy']], {basket: true, pace: 1.3, gaze: [0, 2.6, 4.12]});
      add('granny1916', at([[F(10.183), 1.25, 7.25], [F(12.3), 0.72, 6.45]]),
        [[F(10.183), 'walk', 'worried'], [w('memphis', 'serve'), 'inspect', 'surprised']], {basket: true, pace: 0.95, gaze: [0, 2.4, 4.12]});
      add('farmer', at([[F(10.183), -3.35, 7.05], [F(12.4), -2.35, 6.15]]),
        [[F(10.183), 'carry', 'neutral'], [F(12.4), 'proud', 'happy']], {basket: true, pace: 1.2});
      add('newsboy', [3.05, 0, 6.15], [[F(10.183), 'hawk', 'grin'], [w('memphis', 'store'), 'wave', 'happy']], {gaze: 'cam'});
      add('shopper', at([[F(10.183), -9.2, 7.15], [F(12.7), -5.6, 7.15]]),
        [[F(10.183), 'walk', 'neutral']], {basket: true, bg: true, pace: 1.35});
      break;
    }
    case 'turnstile': { // mother pushes beside post 'turnstile' 12.89, basket ECU, centre aisle + price tags
      const push = w('turnstile', 'turnstile');
      add('mother1916', at([[F(12.769), 0.24, 3.78], [w('turnstile', 'wooden'), 0.24, 2.85], [w('turnstile', 'hand'), 0.24, 2.72],
          [w('turnstile', 'aisles'), 0.3, 1.55], [w('turnstile', 'price-marked'), 0.35, -1.15], [F(17.55), 0.35, -2.85]]),
        [[F(12.769), 'walk', 'surprised'], [w('turnstile', 'wooden'), 'present', 'happy'],
         [w('turnstile', 'hand'), 'walk', 'happy'], [w('turnstile', 'price-marked'), 'walk', 'grin']],
        {basket: true, pace: 1.8, gaze: f > w('turnstile', 'aisles') ? [1.25, 1.4, -4.8] : undefined});
      add('granny1916', [-0.45, 0, -5.9],
        [[F(12.769), 'inspect', 'worried'], [w('turnstile', 'price-marked'), 'inspect', 'surprised']],
        {basket: true, gaze: [-1.25, 1.4, -6.2]});
      add('farmer', [2.8, 0, -4.6], [[F(12.769), 'reach', 'neutral'], [w('turnstile', 'every'), 'inspect', 'happy']],
        {basket: true, gaze: [3.7, 1.5, -4.6]});
      add('schoolboy', [-2.2, 0, -0.5], [[F(12.769), 'bounce', 'grin'], [w('turnstile', 'Four'), 'reach', 'happy']],
        {gaze: [-2.2, 0.6, -1.4]});
      add('cashier', [-2.4, 0, 0.72], [[F(12.769), 'count', 'neutral'], [w('turnstile', 'aisles'), 'talk', 'happy']],
        {gaze: [-2.6, 1.25, 1.6]});
      add('saunders', [2.0, 0, 0.9], [[F(12.769), 'present', 'proud'], [w('turnstile', 'Four'), 'proud', 'grin']],
        {gaze: [0.3, 1.3, 1.2]});
      break;
    }
    case 'refuse': { // tin stocked 'stocked' 17.85, polite refusal; checkout register/receipt/coins 20.20/21.02/21.55
      add('granny1916', [-0.45, 0, -4.7], [[F(17.613), 'point', 'worried'], [w('refuse', 'politely'), 'inspect', 'smirk'],
        [w('refuse', 'choose'), 'shrug', 'surprised']], {basket: true, gaze: [0.72, 1.35, -5.0]});
      add('clerk1916', [0.72, 0, -5.0], [[F(17.613), 'reach', 'neutral'], [w('refuse', 'shelves') + 6, 'reach', 'happy'],
        [w('refuse', 'refused') - 4, 'shrug', 'smirk'], [w('refuse', 'Cash'), 'present', 'happy']],
        {gaze: f < w('refuse', 'politely') ? [1.25, 1.6, -5.0] : [-0.45, 1.3, -4.7]});
      add('mother1916', at([[F(17.613), -2.8, -6.3], [w('refuse', 'Cash'), -2.8, -3.15]]),
        [[F(17.613), 'walk', 'happy'], [w('refuse', 'Cash'), 'reach', 'grin']],
        {basket: true, pace: 1.25, gaze: [-3.7, 1.5, -3.4]});
      add('schoolboy', [2.8, 0, -6.1], [[F(17.613), 'reach', 'grin'], [w('refuse', 'refused'), 'bounce', 'happy']],
        {gaze: [3.7, 1.4, -6.1]});
      add('cashier', [-2.4, 0, 0.72], [[F(17.613), 'count', 'neutral'], [w('refuse', 'Cash') - 4, 'count', 'smirk'],
        [w('refuse', 'credit'), 'present', 'happy'], [w('refuse', 'delivery'), 'talk', 'happy']],
        {gaze: f < w('refuse', 'credit') ? [-2.6, 1.25, 1.6] : [-2.15, 1.35, 2.5]});
      add('farmer', [-2.15, 0, 2.5], [[F(17.613), 'idle', 'neutral'], [w('refuse', 'Cash'), 'think', 'worried'],
        [w('refuse', 'credit'), 'shrug', 'surprised'], [w('refuse', 'delivery') - 4, 'count', 'proud']],
        {basket: true, gaze: [-2.45, 1.3, 0.8]});
      add('saunders', [1.9, 0, 0.6], [[F(17.613), 'proud', 'smug'], [w('refuse', 'Cash'), 'present', 'grin']],
        {gaze: [-2.3, 1.3, 1.4]});
      if (f >= w('refuse', 'delivery') - 4)
        things.coins = [{p: [-2.02, 1.08, 2.28], n: 5, t: (f - w('refuse', 'delivery')) / 30}];
      break;
    }
    case 'brassband': { // crowd streams in (band off-screen), rival laughs east 'laughed' 24.81, Saunders answers
      K.push(carOn([[F(22.119), -24, 11.7], [F(26.65), 24, 11.7]], f, '#7a2f2a', 0, '#3a2a1e'));
      add('saunders', at([[F(22.119), 1.7, 5.3], [w('brassband', 'people'), 1.7, 5.3], [w('brassband', 'laughed') + 12, 3.9, 5.9], [F(26.6), 3.9, 5.9]]),
        [[F(22.119), 'wave', 'grin'], [w('brassband', 'people'), 'walk', 'happy'], [w('brassband', 'laughed') + 12, 'present', 'smug'],
         [w('brassband', 'work'), 'proud', 'smirk']], {pace: 1.3, gaze: f < w('brassband', 'laughed') ? 'cam' : [6.3, 1.3, 6.0]});
      add('mother1916', at([[F(22.119), -1.5, 6.5], [w('brassband', 'people'), -0.55, 5.85], [F(26.6), -0.35, 5.15]]),
        [[F(22.119), 'walk', 'happy'], [F(26.6), 'present', 'grin']], {basket: true, pace: 1.4});
      add('granny1916', at([[F(22.119), 0.85, 7.3], [F(26.6), 0.45, 6.15]]),
        [[F(22.119), 'walk', 'surprised'], [w('brassband', 'people'), 'inspect', 'happy']], {basket: true, pace: 0.95});
      add('farmer', at([[F(22.119), -3.6, 7.1], [F(26.6), -2.15, 6.05]]),
        [[F(22.119), 'carry', 'happy'], [F(26.6), 'proud', 'grin']], {basket: true, pace: 1.25});
      add('newsboy', [-3.75, 0, 5.85], [[F(22.119), 'hawk', 'grin'], [w('brassband', 'band'), 'hawk', 'happy'],
        [w('brassband', 'people'), 'wave', 'grin']], {gaze: 'cam'});
      add('schoolboy', [4.95, 0, 6.35], [[F(22.119), 'bounce', 'grin'], [w('brassband', 'played'), 'cheer', 'happy']], {gaze: [1.7, 1.4, 5.3]});
      add('rival', [6.3, 0, 6.0], [[F(22.119), 'cross', 'smug'], [w('brassband', 'laughed') - 4, 'laugh', 'fake'],
        [w('brassband', 'work'), 'point', 'smug']], {gaze: [2.8, 1.35, 5.7]});
      add('clerk1916', [7.6, 0, 6.35], [[F(22.119), 'cross', 'neutral'], [w('brassband', 'laughed'), 'point', 'smirk']], {gaze: [2.8, 1.35, 5.7]});
      add('banker', [8.85, 0, 5.95], [[F(22.119), 'cross', 'smug'], [w('brassband', 'laughed') + 8, 'laugh', 'smug']], {gaze: [3.2, 1.35, 5.8]});
      add('youngwoman', at([[F(22.119), -11.5, 7.15], [F(26.6), -5.4, 7.15]]),
        [[F(22.119), 'walk', 'happy']], {basket: true, bg: true, pace: 1.4});
      break;
    }
    case 'theft': { // pocket-shadow west centre aisle, WHIP 'But' 28.88 to mother east, extras drop 30.19
      add('schoolboy', [-0.55, 0, -5.0], [[F(26.703), 'reach', 'neutral'], [w('theft', 'strangers'), 'lookSide', 'worried'],
        [w('theft', 'But') + 10, 'bounce', 'grin'], [w('theft', 'extras'), 'cheer', 'happy']], {gaze: [-1.25, 1.3, -5.0]});
      add('clerk1916', [-0.7, 0, -3.05], [[F(26.703), 'cross', 'neutral'], [w('theft', 'steal'), 'point', 'angry'],
        [w('theft', 'seeing'), 'present', 'happy']], {gaze: [-0.55, 1.1, -5.0]});
      add('mother1916', at([[F(26.703), 0.55, -4.05], [w('theft', 'But'), 0.55, -3.8], [w('theft', 'extras') + 12, 0.55, -3.65],
          [F(31.55), 0.6, -1.75]]),
        [[F(26.703), 'inspect', 'happy'], [w('theft', 'seeing'), 'reach', 'grin'], [w('theft', 'extras'), 'present', 'grin'],
         [w('theft', 'paying'), 'walk', 'grin'], [F(31.55), 'present', 'grin']],
        {basket: true, pace: 1.7, gaze: f < w('theft', 'paying') ? [1.25, 1.45, -4.8] : [-2.4, 1.3, 0.9]});
      add('granny1916', [-1.45, 0, -0.95],
        [[F(26.703), 'inspect', 'smirk'], [w('theft', 'extras'), 'reach', 'happy'], [w('theft', 'theft'), 'present', 'grin']],
        {basket: true, gaze: [-2.2, 0.7, -1.4]});
      add('cashier', [-2.4, 0, 0.72], [[F(26.703), 'count', 'neutral'], [w('theft', 'theft'), 'talk', 'happy']], {gaze: [-2.15, 1.35, 2.5]});
      add('farmer', [-2.15, 0, 2.5], [[F(26.703), 'idle', 'happy'], [w('theft', 'extras'), 'present', 'proud']], {basket: true, gaze: [0.55, 1.3, -3.5]});
      add('saunders', [2.2, 0, 0.5], [[F(26.703), 'think', 'worried'], [w('theft', 'seeing'), 'proud', 'grin']], {gaze: [0.55, 1.3, -4.2]});
      break;
    }
    case 'growth': { // placard storefront pops on 'Nine' 31.63 / 'six' 32.99 with pop SFX + flash
      add('saunders', [0, 0, 6.0], [[F(31.626), 'present', 'grin'], [w('growth', 'year'), 'eureka', 'grin'],
        [w('growth', 'twenty-one'), 'proud', 'grin']], {gaze: 'cam'});
      add('newsboy', [3.1, 0, 5.9], [[F(31.626), 'hawk', 'grin'], [w('growth', 'fifteen'), 'wave', 'happy']], {gaze: 'cam'});
      add('mother1916', at([[F(31.626), -2.5, 6.85], [F(34.95), -1.25, 5.85]]),
        [[F(31.626), 'walk', 'happy'], [F(34.95), 'present', 'grin']], {basket: true, pace: 1.3});
      add('farmer', at([[F(31.626), -4.15, 7.05], [F(34.95), -2.85, 6.2]]),
        [[F(31.626), 'carry', 'happy'], [F(34.95), 'proud', 'grin']], {basket: true, pace: 1.25});
      add('granny1916', at([[F(31.626), 2.25, 7.25], [F(34.95), 1.6, 6.25]]),
        [[F(31.626), 'walk', 'happy'], [F(34.95), 'inspect', 'grin']], {basket: true, pace: 0.95});
      add('shopper2', at([[F(31.626), -10.2, 7.15], [F(34.95), -6.8, 7.15]]),
        [[F(31.626), 'walk', 'happy']], {basket: true, bg: true, pace: 1.15});
      things.placards = [];
      if (f >= w('growth', 'Nine')) things.placards.push({p: [-2.45, 2.55, 5.38], text: '9 STORES'});
      if (f >= w('growth', 'six')) things.placards.push({p: [2.25, 2.8, 5.38], text: '615 STORES'});
      break;
    }
    case 'copycats': { // Smith's cutaway: rival copies, farmer pushes through 'copying' 36.51, Saunders passes
      add('rival', [11.85, 0, 2.05], [[F(35.025), 'cross', 'smug'], [w('copycats', 'laughed'), 'shrug', 'worried'],
        [w('copycats', 'copying') - 4, 'present', 'smirk'], [w('copycats', 'him'), 'slump', 'sad']],
        {basket: true, gaze: f < w('copycats', 'him') ? [12.75, 1.35, 2.6] : [10.85, 1.4, 3.2]});
      add('farmer', at([[F(35.025), 12.75, 3.35], [w('copycats', 'began'), 12.75, 3.35], [w('copycats', 'copying') + 16, 12.75, 2.45]]),
        [[F(35.025), 'idle', 'neutral'], [w('copycats', 'began'), 'walk', 'surprised'], [w('copycats', 'him'), 'present', 'happy']],
        {basket: true, pace: 1.3, gaze: [11.85, 1.3, 2.05]});
      add('clerk1916', [11.5, 0, -0.08], [[F(35.025), 'write', 'neutral'], [w('copycats', 'copying'), 'shrug', 'tired']],
        {gaze: [11.85, 1.3, 2.05]});
      add('saunders', at([[F(35.025), 10.45, 4.65], [F(37.45), 11.1, 4.65]]),
        [[F(35.025), 'walk', 'smirk'], [w('copycats', 'him'), 'wink', 'smirk']], {pace: 0.85, gaze: [11.85, 1.3, 2.05]});
      if (f >= w('copycats', 'copying'))
        things.placards = [{p: [12.75, 1.95, 1.55], text: 'SELF-SERVICE'}];
      break;
    }
    case 'twist': { // bank redress Smith's cutaway: tickerBoard [12,2.55,-1.35], loanDesk = counter, papers slide 40.90
      add('banker', [11.55, 0, -0.05], [[F(37.51), 'cross', 'smug'], [w('twist', 'twenty-three'), 'think', 'worried'],
        [w('twist', 'betting'), 'count', 'neutral'], [w('twist', 'borrowed') - 4, 'present', 'proud'],
        [w('twist', 'share'), 'proud', 'smug']], {gaze: f < w('twist', 'betting') ? [12.45, 1.4, 1.6] : [12, 2.55, -1.35]});
      add('saunders', [12.45, 0, 1.6], [[F(37.51), 'think', 'worried'], [w('twist', 'fought'), 'present', 'angry'],
        [w('twist', 'borrowed') + 10, 'write', 'neutral'], [w('twist', 'share'), 'proud', 'proud']],
        {gaze: f < w('twist', 'borrowed') ? [11.55, 1.4, -0.05] : [12.1, 1.15, 0.65]});
      add('rival', [11.15, 0, 3.05], [[F(37.51), 'cross', 'smug'], [w('twist', 'betting'), 'lookSide', 'smirk']], {gaze: [12.45, 1.4, 1.6]});
      add('clerk1916', [12.6, 0, 3.3], [[F(37.51), 'write', 'neutral'], [w('twist', 'millions'), 'think', 'worried']], {gaze: [12.45, 1.4, 1.6]});
      const slide = ease(k01(f, w('twist', 'borrowed'), w('twist', 'borrowed') + 18));
      things.placards = [{p: [11.35, 2.55, -1.18], text: '$39'},
        {p: [11.65 + 0.75 * slide, 1.32, 0.68], text: 'LOAN', tilt: 0.06}];
      break;
    }
    case 'crash': { // numbers climb 'leapt' 43.62, headline flips 'exchange' 46.58, stamp 'five', collapse 48.58
      const five = w('crash', 'five'), collapsed = w('crash', 'collapsed');
      add('banker', [11.55, 0, -0.05], [[F(43.171), 'count', 'happy'], [w('crash', 'leapt'), 'cheer', 'grin'],
        [w('crash', 'exchange'), 'think', 'worried'], [collapsed, 'shrug', 'shock']], {gaze: [12, 2.55, -1.35]});
      add('newsboy', [11.15, 0, 2.15], [[F(43.171), 'hawk', 'grin'], [w('crash', 'leapt'), 'cheer', 'happy'],
        [w('crash', 'exchange'), 'hawk', 'surprised'], [collapsed, 'idle', 'shock']], {gaze: 'cam'});
      add('saunders', [12.6, 0, 1.75], [[F(43.171), 'point', 'proud'], [w('crash', 'leapt'), 'cheer', 'grin'],
        [w('crash', 'losers'), 'think', 'worried'], [collapsed, 'slump', 'shock']], {gaze: [12, 2.55, -1.35]});
      add('rival', [13.45, 0, 2.15], [[F(43.171), 'cross', 'angry'], [w('crash', 'leapt'), 'cross', 'rage'],
        [collapsed, 'laugh', 'fake']], {gaze: [12.6, 1.4, 1.75]});
      const fall = ease(k01(f, collapsed, collapsed + 22));
      things.placards = [
        {p: [11.35, 2.55 - 0.55 * fall, -1.18], text: '$39', tilt: -0.35 * fall},
        {p: [10.5, 1.78 - 0.85 * fall, 2.15], text: f < w('crash', 'exchange') ? 'PRICE LEAPS' : 'RUIN', tilt: 0.5 * fall}];
      if (f >= w('crash', 'twenty-four') - 6)
        things.placards.push({p: [12.7, 2.55 - 1.0 * fall, -1.18], text: '$124', tilt: 0.65 * fall});
      if (f >= five - 4)
        things.placards.push({p: [12, 2.35 - 1.0 * ease(k01(f, five - 4, five + 3)), 0.78], text: '5 DAYS'});
      if (f >= collapsed)
        things.coins = [{p: [12.05, 2.1 - 0.95 * fall, 1.15], n: 7, t: (f - collapsed) / 30}];
      break;
    }
    case 'pinkpalace': { // pinkPalace [-14,3.0,4.12] west facade: keys over, gate closes 'palace' 51.49
      const palace = w('pinkpalace', 'palace');
      add('saunders', at([[F(49.172), -13.55, 6.2], [palace, -13.55, 6.2], [F(52.15), -14.35, 6.45]]),
        [[F(49.172), 'slump', 'sad'], [w('pinkpalace', 'company'), 'present', 'worried'],
         [w('pinkpalace', 'pink'), 'shrug', 'sad'], [palace, 'tiredWalk', 'sad']],
        {pace: 1.1, gaze: f < palace ? [-11.9, 1.4, 6.0] : [-14, 3.0, 4.12]});
      add('banker', at([[F(49.172), -11.9, 6.0], [palace + 4, -11.9, 6.0], [F(52.15), -11.3, 6.14]]),
        [[F(49.172), 'cross', 'neutral'], [w('pinkpalace', 'pink'), 'present', 'smug'],
         [palace - 3, 'point', 'neutral'], [palace + 4, 'walk', 'neutral']], {pace: 1.15, gaze: [-13.55, 1.4, 6.2]});
      break;
    }
    case 'without_him': { // NO Saunders: stream through turnstile 'stores' 53.57, 2500 placard present on cut
      K.push(carOn([[F(52.189), 24, 14.45], [F(55.65), -24, 14.45]], f, '#3f6a4a', Math.PI, '#2a1d1a'));
      add('mother1916', at([[F(52.189), 0.24, 4.85], [w('without_him', 'stores'), 0.24, 3.62], [F(54.7), 0.24, 2.55], [F(55.6), 0.5, 1.15]]),
        [[F(52.189), 'walk', 'happy'], [F(55.6), 'present', 'grin']], {basket: true, pace: 1.55});
      add('granny1916', at([[F(52.189), -0.62, 2.75], [F(55.6), -0.62, 5.55]]),
        [[F(52.189), 'walk', 'happy'], [F(55.6), 'inspect', 'grin']], {basket: true, pace: 1.05});
      add('farmer', at([[F(52.189), -3.75, 7.0], [F(55.6), -1.85, 6.0]]),
        [[F(52.189), 'carry', 'happy'], [F(55.6), 'proud', 'grin']], {basket: true, pace: 1.3});
      add('newsboy', [1.9, 0, 5.65], [[F(52.189), 'hawk', 'grin'], [w('without_him', 'passed'), 'wave', 'happy']], {gaze: 'cam'});
      add('schoolboy', [3.0, 0, 6.25],
        [[F(52.189), 'bounce', 'grin'], [w('without_him', 'hundred'), 'cheer', 'happy']], {basket: true});
      add('cashier', [-2.4, 0, 0.72], [[F(52.189), 'count', 'happy'], [w('without_him', 'without'), 'talk', 'grin']], {gaze: [-0.62, 1.3, 3.2]});
      add('rival', [12.0, 0, 6.15], [[F(52.189), 'cross', 'tired'], [w('without_him', 'hundred'), 'slump', 'sad']],
        {bg: true, gaze: [0.3, 1.4, 4.6]});
      add('woman', at([[F(52.189), 8.2, 7.15], [F(55.6), 4.7, 7.15]]),
        [[F(52.189), 'walk', 'happy']], {basket: true, bg: true, pace: 1.15});
      things.placards = [{p: [-3.15, 2.5, 5.38], text: '2500 STORES'}];
      break;
    }
    case 'punchline': { // modern-aisle callback (redress missing): checkout beep 'idea' 57.78, final smile 'question'
      add('mother1916', at([[F(55.679), 0.3, -0.9], [w('punchline', 'aisle'), 0.0, 0.55], [w('punchline', 'follows'), -0.45, 1.95],
          [w('punchline', 'idea'), -0.55, 3.02], [w('punchline', 'Piggly'), -2.0, 3.08], [F(58.9), -2.15, 2.52]]),
        [[F(55.679), 'walk', 'happy'], [w('punchline', 'aisle'), 'walk', 'grin'], [F(58.9), 'present', 'grin']],
        {basket: true, pace: 1.75, gaze: f < w('punchline', 'idea') ? [1.25, 1.45, -2.6] : [-2.45, 1.3, 0.9]});
      add('cashier', [-2.4, 0, 0.72], [[F(55.679), 'count', 'neutral'], [w('punchline', 'idea') - 3, 'count', 'happy'],
        [w('punchline', 'Piggly'), 'wave', 'grin']], {gaze: [-2.15, 1.35, 2.55]});
      add('saunders', [1.75, 0, 1.9], [[F(55.679), 'present', 'proud'], [w('punchline', 'Piggly'), 'present', 'grin'],
        [w('punchline', 'question') - 6, 'proud', 'grin']], {gaze: f < w('punchline', 'Piggly') ? [0.2, 1.35, -0.6] : 'cam'});
      add('granny1916', [-0.5, 0, -6.4], [[F(55.679), 'inspect', 'happy'], [w('punchline', 'idea'), 'reach', 'grin']],
        {basket: true, gaze: [-1.25, 1.45, -6.4]});
      add('schoolboy', [2.8, 0, -4.5], [[F(55.679), 'bounce', 'grin'], [w('punchline', 'aisle'), 'reach', 'happy']],
        {gaze: [3.7, 1.4, -4.5]});
      break;
    }
    default: break;
  }
  autoGaze(P, []);
  return {people: P, carts: [], extra, cars: K, meters: [], things, clock: 9 + f / 30 / 60, nStoryCars: K.length};
}
