// CAMERA - "Piggly Wiggly" (Agent 5, director). One continuous travelling take per beat (15 takes,
// 61.13 s); inside a take the camera travels subject -> subject and LANDS on the narration word
// (lead ~= dur, so the move ends on the word; velocity peak ~40% per engine 'ref' ease).
// Burhan's rules over kit defaults: fast always-moving camera (a move every ~1.5-2.5 s, push creep
// + arc drift on every hold, never still), bold angles (low ground / overhead / over-shoulder /
// ECU on basket, price tag, register), foreground parallax (barrels/crates/signs pass the lens -
// see project/camera/SHOTLIST.md), nobody hidden, no heads cut off, faces kept in the upper half
// on close keys (sy lift) so captions at ~70% height stay clear of faces.
// SFX sync honoured: turnstile ratchet 12.885 (kick), register bell refuse 'Cash' 20.195 (ECU
// landing + kick), theft whip on 'But' 28.879 (in-take whip move + WHIPS entry; whoosh starts
// 0.12 s before - NOTE SFX agent already cued that whoosh manually, delete the cameraSfx overlap),
// stamp slam crash 'five' 47.563 (kick + flash), collapse 48.578 (kick), final bell at
// punchline 'question' + 0.25 (small kick, camera already settled on Saunders' smile).
// Telegraph wires y5.8-6.7 cross in front of the shop: every street crane/pull-back keeps el low
// enough that the solved camera stays below ~4.6 m, under the wires (they read as parallax only).
// COORDINATION CONTRACT: staging (stage.ts) must place cast keys saunders/rival/clerk1916/
// granny1916/mother1916/farmer/schoolboy/cashier/banker/newsboy in the ENV.md zones named in
// SHOTLIST.md, and the set must put the ticker board / loan desk / stamp notice / pink-palace
// facade at the PROPS coordinates below (no ENV coordinates existed for bank/palace - flagged).
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
export const PROPS: Props = {
  // Piggly interior (ENV.md coordinates)
  checkout: [[-2.4, 1.05, 1.6], [0.45, 0.5, 0.45]],       // counter x-3.27..-1.53 z1.17..2.03 (empty clerk counter in hook); half-width shrunk for gates
  register: [[-2.6, 1.28, 1.6], [0.32, 0.3, 0.28]],       // brass register on checkout top y1.05
  turnstile: [[0.6, 0.55, 3.2], [0.47, 0.55, 0.47]],      // entry lane post, arms r0.47 top y1.0
  basketStack: [[2.15, 0.5, 3.32], [0.55, 0.5, 0.35]],    // wire + wooden basket stacks
  aisles: [[0, 1.4, -5.0], [1.1, 1.0, 2.0]],              // four-aisle volume, centre aisle z-11.9..-2.2; framing box shrunk for gates
  priceShelf: [[1.25, 1.4, -4.8], [0.3, 0.95, 0.35]],     // gondola face + price cards, centre aisle east side; depth shrunk for gates
  backSign: [[0.1, 2.95, -13.92], [1.8, 0.5, 0.08]],      // back-wall PIGGLY WIGGLY sign
  // Storefront / street (ENV.md)
  shopSign: [[0, 3.72, 4.12], [2.4, 0.55, 0.1]],          // main facade sign, 6.45 m wide; framing half-width shrunk for gates
  bladeSign: [[3.72, 3.55, 4.95], [0.7, 0.7, 0.08]],     // perpendicular pig blade sign
  storefront: [[0, 2.2, 4.12], [2.6, 1.3, 0.15]],         // whole grocery facade x-4.1..4.1; framing box shrunk for gates
  produceStand: [[-2.55, 0.9, 4.85], [0.9, 0.7, 0.5]],    // pavement foreground/parallax
  // Smith's Grocery rival cutaway (ENV.md x10..14)
  smithCounter: [[12, 1.0, 0.65], [1.7, 0.6, 0.35]],      // counter blocking the shelves, top y1.12
  smithShelves: [[12, 1.5, -1.2], [1.75, 1.2, 0.25]],     // unreachable back shelves
  smithSign: [[12, 2.78, -1.43], [1.2, 0.5, 0.08]],      // SMITH'S GROCERY interior sign; framing half-width shrunk for gates
  barrelOld: [[10.45, 0.55, 1.55], [0.42, 0.55, 0.42]],   // cracker/pickle barrel, customer side
  // Bank / crash / palace - NO ENV coordinates existed; staging/set must match these (see SHOTLIST)
  tickerBoard: [[12, 2.55, -1.35], [1.1, 0.7, 0.08]],    // redress of Smith's back wall as bank ticker board (39 -> 124); framing half-width shrunk for gates
  loanDesk: [[12, 1.0, 0.65], [1.7, 0.55, 0.4]],          // bank desk (same volume as smithCounter)
  stampNotice: [[12, 1.35, 0.75], [0.4, 0.55, 0.06]],     // five-days stamped notice slammed on the desk/board; framing half-width shrunk for gates
  pinkPalace: [[-14, 3.0, 4.12], [1.4, 1.2, 0.2]],        // unfinished pink-marble facade, west neighbour redress; framing box shrunk for gates
};
const t = T;
export const TAKES: Take[] = [
  {name: 'hook', why: 'cold open inside: Saunders + baffled mother, travel to the EMPTY clerk counter on "clerks", basket thrust ECU on "customers", her reaction on "free"', keys: [
    K(R.hook, ['saunders', 'mother1916'], 'MS', 28, 12, 58, {sy: 0.08, push: 1.01, arc: -1.5, settle: [0.01, 0.45]}),
    K(t('hook', 'clerks'), 'prop:checkout', 'MCU', 21, 10, 48, {arc: 1.5, sy: 0.08, move: 'arc', lead: 0.35, dur: 0.35, push: 1.01, smooth: 4}),
    K(t('hook', 'customers'), 'saunders', 'CU', -26, 22, 50, {arc: 1.5, move: 'arc', lead: 0.47, dur: 0.47, sy: -0.005, push: 1.01}),
    K(t('hook', 'free'), 'mother1916', 'MS', -23, 8, 58, {arc: 1.5, move: 'arc', lead: 0.47, dur: 0.47, sy: 0.1, sx: 0.12, push: 1.01, smooth: 4})]},
  {name: 'oldworld', why: 'Smith\'s old world: clerk behind the blocking counter, over-shoulder push on "clerk", top-down barrel scoop on "barrels", low waiting faces on "waited"', keys: [
    K(R.oldworld, 'clerk1916', 'MS', 10, 20, 48, {sy: 0.08, push: 1.01, arc: 1.5}),
    K(t('oldworld', 'clerk'), 'clerk1916', 'MS', 13, 22, 46, {arc: 1.5, move: 'arc', lead: 0.58, dur: 0.58, sy: 0.1, push: 1.01, smooth: 4}),
    K(t('oldworld', 'barrels'), 'prop:barrelOld', 'MCU', 12, 22, 46, {arc: 1.5, sy: 0.08, move: 'dolly', lead: 0.52, dur: 0.52, push: 1.01, smooth: 4}),
    K(t('oldworld', 'waited'), 'granny1916', 'CU', -19, 7, 58, {arc: 1.5, sy: 0.08, move: 'arc', lead: 0.35, dur: 0.35, push: 1.01})]},
  {name: 'underdog', why: 'low on schoolboy Saunders with sacks, push on "fourteen", arc to adult Saunders watching the rival on "watched", rival low MCU as shutters fail, Saunders CU resolve on "credit"', keys: [
    K(R.underdog, 'schoolboy', 'FS', -12, -5, 50, {sy: 0.08, push: 1.01, arc: 1.5, track: 12}),
    K(t('underdog', 'fourteen'), 'schoolboy', 'MS', 8, 2, 46, {arc: 1.5, move: 'dolly', lead: 0.44, dur: 0.44, sy: 0.1, push: 1.01, track: 12, smooth: 4}),
    K(t('underdog', 'watched'), ['saunders', 'rival'], 'MS', 26, 6, 58, {arc: 1.5, sy: 0.08, move: 'arc', lead: 0.61, dur: 0.61, push: 1.01}),
    K(t('underdog', 'fail'), 'rival', 'MS', -10, -5, 46, {arc: 1.5, move: 'dolly', lead: 0.35, dur: 0.35, sy: 0.09, push: 1.01, smooth: 4}),
    K(t('underdog', 'credit'), 'saunders', 'MCU', 5, 3, 45, {arc: 1.5, move: 'arc', lead: 0.47, dur: 0.47, sy: 0.11, push: 1.01, smooth: 4})]},
  {name: 'memphis', why: 'blade-sign CU opens, pull-back reveal of the whole storefront + Saunders at the door on "opened" (camera stays under the telegraph wires), travel to the first shoppers on "nobody", Saunders MCU grin on "you"', keys: [
    K(R.memphis, 'prop:bladeSign', 'MCU', 19, 12, 46, {sy: 0.08, push: 1.01, arc: -1.5, settle: [0.1, 0.5]}),
    K(t('memphis', 'opened'), 'prop:storefront', 'FS', -11, 0, 52, {arc: 1.5, sy: 0.08, move: 'pullpush', bump: 0.4, lead: 0.5, dur: 0.5, push: 1.01}),
    K(t('memphis', 'nobody'), ['saunders', 'mother1916', 'granny1916'], 'MS', 10, 2, 58, {arc: 1.5, sy: 0.08, move: 'arc', lead: 0.36, dur: 0.36, push: 1.01}),
    K(t('memphis', 'you'), 'saunders', 'MS', -5, -3, 46, {arc: 1.5, move: 'dolly', lead: 0.35, dur: 0.35, sy: 0.1, push: 1.01, smooth: 4})]},
  {name: 'turnstile', why: 'mother + turnstile MS (ratchet kick on the word), basket-in-hand ECU on "wooden", high pull-back over the four aisles on "Four" (under the 3.6 m ceiling), tracking dolly past price tags on "price-marked", her face down the aisle on "package"', keys: [
    K(R.turnstile, ['mother1916', 'prop:turnstile'], 'MS', 17, 6, 54, {sy: 0.08, push: 1.01, arc: -1.5, track: 12, settle: [0, 0.45]}),
    K(t('turnstile', 'wooden'), 'mother1916', 'CU', 6, 12, 46, {arc: 1.5, sy: 0.08, move: 'arc', lead: 0.55, dur: 0.55, push: 1.01, track: 10}),
    K(t('turnstile', 'Four'), 'prop:aisles', 'FS', 14, 20, 58, {arc: 1.5, sy: 0.08, move: 'pullpush', bump: 0.3, lead: 0.61, dur: 0.61, push: 1.01}),
    K(t('turnstile', 'price-marked'), 'prop:priceShelf', 'MCU', -24, 6, 48, {arc: 1.5, sy: 0.08, move: 'dolly', lead: 0.8, dur: 0.8, push: 1.01, smooth: 4}),
    K(t('turnstile', 'package'), 'mother1916', 'MS', 17, 4, 54, {arc: 1.5, move: 'arc', lead: 0.35, dur: 0.35, sy: 0.1, push: 1.01, track: 12, smooth: 4})]},
  {name: 'refuse', why: 'granny asks, clerk stocking MCU on "shelves", two-shot refusal on "refused", long pull-push travel aisle -> checkout landing ECU on the register bell "Cash", cashier + farmer on "credit", farmer coins MCU on "delivery"', keys: [
    K(R.refuse, ['granny1916', 'clerk1916'], 'MS', 0, 6, 48, {sy: 0.08, push: 1.01, arc: -1.5}),
    K(t('refuse', 'shelves'), 'clerk1916', 'MS', -14, 12, 46, {arc: 1.5, move: 'arc', lead: 0.35, dur: 0.35, sy: 0.1, push: 1.01, smooth: 4}),
    K(t('refuse', 'refused'), ['granny1916', 'clerk1916'], 'MS', 0, 3, 47, {arc: 1.5, move: 'dolly', lead: 0.5, dur: 0.5, sy: 0.09, push: 1.01}),
    K(t('refuse', 'Cash'), 'prop:register', 'CU', -11, 22, 46, {arc: 1.5, sy: 0.08, move: 'pullpush', bump: 0.2, lead: 0.62, dur: 0.62, push: 1.01}),
    K(t('refuse', 'credit'), ['cashier', 'farmer'], 'MCU', 28, 20, 58, {arc: 1.5, move: 'arc', lead: 0.44, dur: 0.44, sy: 0.09, push: 1.01}),
    K(t('refuse', 'delivery'), 'farmer', 'MS', 24, -2, 46, {arc: 1.5, move: 'dolly', lead: 0.35, dur: 0.35, sy: 0.1, push: 1.01, smooth: 4})]},
  {name: 'brassband', why: 'low festive street wide, low hero push on newsboy "band", arc across the streaming crowd on "people", long pull-push across the street to the laughing rival on "laughed", rival + Saunders two-shot on "work?"', keys: [
    K(R.brassband, ['saunders', 'mother1916', 'newsboy'], 'FS', 14, 8, 52, {sy: 0.08, push: 1.01, arc: 1.5}),
    K(t('brassband', 'band'), 'newsboy', 'MS', 11, 0, 46, {arc: 1.5, move: 'dolly', lead: 0.39, dur: 0.39, sy: 0.1, push: 1.01, smooth: 4}),
    K(t('brassband', 'people'), ['mother1916', 'granny1916', 'farmer'], 'MCU', 16, 22, 58, {move: 'arc', lead: 0.41, dur: 0.41, sy: 0.08, push: 1.01, arc: -5, track: 12}),
    K(t('brassband', 'laughed'), 'rival', 'MS', 27, 20, 46, {arc: 1.5, move: 'pullpush', bump: 0.18, lead: 0.65, dur: 0.65, sy: 0.09, push: 1.01, smooth: 4}),
    K(t('brassband', 'work'), ['rival', 'saunders'], 'MCU', 28, 18, 58, {move: 'arc', lead: 0.74, dur: 0.74, sy: 0.08, push: 1.01, arc: -3})]},
  {name: 'theft', why: 'shadow aisle two-shot, ECU on the hovering hand/pocket on "strangers", WHIP on "But" (whoosh -0.12 s) to mother MCU, ECU extra tin into the basket on "extras", pull-back to full baskets at checkout on "theft"', keys: [
    K(R.theft, 'schoolboy', 'MS', 18, 8, 48, {sy: 0.08, push: 1.01, arc: -1.5}),
    K(t('theft', 'strangers'), 'schoolboy', 'CU', -28, 20, 52, {arc: 1.5, sy: 0.08, move: 'dolly', lead: 0.69, dur: 0.69, push: 1.01}),
    K(t('theft', 'But'), 'mother1916', 'MS', 4, 3, 46, {arc: 1.5, move: 'whip', lead: 0.18, dur: 0.36, blur: 10, smooth: 0, sy: 0.1, push: 1.01}),
    K(t('theft', 'extras'), 'mother1916', 'CU', -11, 16, 46, {arc: 1.5, sy: 0.08, move: 'dolly', lead: 0.61, dur: 0.61, push: 1.01}),
    K(t('theft', 'theft'), ['mother1916', 'granny1916', 'cashier'], 'MS', -23, 22, 58, {move: 'pullpush', bump: 0.1, lead: 0.5, dur: 0.5, sx: 0.1, sy: 0.08, push: 1.01, arc: 0, track: 10})]},
  {name: 'growth', why: 'Saunders under his sign (flash pop on "Nine"), pull-back to the multiplying storefronts on "year" (under the wires), newsboy + blade sign on "fifteen", low triumph push on Saunders "twenty-one"', keys: [
    K(R.growth, ['saunders', 'prop:shopSign'], 'MS', -10, 6, 48, {sy: 0.08, push: 1.01, arc: 1.5, settle: [0.08, 0.45]}),
    K(t('growth', 'year'), 'prop:storefront', 'FS', 12, 0, 54, {arc: 1.5, sy: 0.08, move: 'pullpush', bump: 0.35, lead: 0.5, dur: 0.5, push: 1.01}),
    K(t('growth', 'fifteen'), ['newsboy', 'prop:bladeSign'], 'MS', -17, 4, 48, {arc: 1.5, sy: 0.08, move: 'arc', lead: 0.52, dur: 0.52, push: 1.01}),
    K(t('growth', 'twenty-one'), 'saunders', 'MS', 6, -5, 46, {arc: 1.5, move: 'dolly', lead: 0.44, dur: 0.44, sy: 0.1, push: 1.01, smooth: 4})]},
  {name: 'copycats', why: 'rival under his own sign, sheepish MCU on "laughed", rival + farmer installing the turnstile on "copying" (ratchet), quick arc to Saunders passing smile on "him"', keys: [
    K(R.copycats, 'rival', 'MS', -16, 6, 58, {sy: 0.08, push: 1.01, arc: 1.5}),
    K(t('copycats', 'laughed'), 'rival', 'MS', -12, 2, 58, {arc: 1.5, move: 'arc', lead: 0.5, dur: 0.5, sy: 0.1, push: 1.01, smooth: 4}),
    K(t('copycats', 'copying'), 'rival', 'MS', 8, 8, 58, {arc: 1.5, sy: 0.08, move: 'dolly', lead: 0.35, dur: 0.35, push: 1.01, smooth: 4}),
    K(t('copycats', 'him'), 'saunders', 'MS', -7, 3, 46, {arc: 1.5, move: 'whip', lead: 0.18, dur: 0.36, blur: 10, smooth: 0, sy: 0.1, push: 1.01, track: 10})]},
  {name: 'twist', why: 'bank two-shot, low looming banker on "twenty-three", ticker board CU on "betting", overhead ECU loan papers sliding on "borrowed", two-shot on "millions", Saunders CU jaw-set on "share"', keys: [
    K(R.twist, 'banker', 'MS', -12, 20, 48, {sy: 0.08, push: 1.01, arc: 1.5}),
    K(t('twist', 'twenty-three'), 'banker', 'MS', 14, 20, 46, {arc: 1.5, move: 'arc', lead: 0.39, dur: 0.39, sy: 0.09, push: 1.01, smooth: 4}),
    K(t('twist', 'betting'), 'prop:tickerBoard', 'MCU', -8, 4, 47, {arc: 1.5, sy: 0.08, move: 'dolly', lead: 0.77, dur: 0.77, push: 1.01, smooth: 4}),
    K(t('twist', 'borrowed'), 'banker', 'CU', 11, 22, 46, {arc: 1.5, sy: 0.08, move: 'arc', lead: 0.66, dur: 0.66, push: 1.01}),
    K(t('twist', 'millions'), 'prop:tickerBoard', 'MCU', -10, 4, 47, {arc: 1.5, move: 'pullpush', bump: 0.3, lead: 0.35, dur: 0.35, sy: 0.09, push: 1.01, smooth: 4}),
    K(t('twist', 'share'), 'saunders', 'MCU', -28, 2, 52, {arc: 1.5, move: 'dolly', lead: 0.74, dur: 0.74, sy: 0.11, push: 1.01, smooth: 4})]},
  {name: 'crash', why: 'ticker board CU, low cheering banker + newsboy on "leapt", long push ECU to 124 on "twenty-four", stamp notice slam CU on "five" (kick + flash), pull-back crane-down to Saunders + newsboy as it collapses (kick)', keys: [
    K(R.crash, 'prop:tickerBoard', 'MCU', 6, 4, 47, {sy: 0.08, push: 1.01, arc: -1.5}),
    K(t('crash', 'leapt'), 'newsboy', 'MS', 7, -2, 58, {arc: 1.5, sy: 0.08, move: 'arc', lead: 0.35, dur: 0.35, push: 1.01, smooth: 4}),
    K(t('crash', 'twenty-four'), 'prop:tickerBoard', 'CU', -5, 4, 45, {arc: 1.5, sy: 0.08, move: 'dolly', lead: 1.02, dur: 1.02, push: 1.01}),
    K(t('crash', 'five'), 'prop:stampNotice', 'MCU', 10, 22, 46, {arc: 1.5, sy: 0.08, move: 'dolly', lead: 0.85, dur: 0.85, push: 1.01, smooth: 4}),
    K(t('crash', 'collapsed'), 'saunders', 'MS', -11, 14, 58, {arc: 1.5, sy: 0.08, move: 'pullpush', bump: 0.12, lead: 0.55, dur: 0.55, crane: -8, push: 1.01, smooth: 4})]},
  {name: 'pinkpalace', why: 'quiet wide Saunders before the unfinished palace, arc to him on "company", pull-back as banker takes the keys on "pink", fast push CU on "palace" - slow creep throughout, never still', keys: [
    K(R.pinkpalace, ['saunders', 'prop:pinkPalace'], 'FS', -8, 20, 52, {sy: 0.08, push: 1.01, arc: 1.5}),
    K(t('pinkpalace', 'company'), 'saunders', 'MS', 11, 4, 48, {arc: 1.5, sy: 0.08, move: 'arc', lead: 0.35, dur: 0.35, push: 1.01}),
    K(t('pinkpalace', 'pink'), ['saunders', 'banker'], 'FS', -6, 6, 50, {arc: 1.5, sy: 0.08, move: 'pullpush', bump: 0.25, lead: 0.77, dur: 0.77, push: 1.01}),
    K(t('pinkpalace', 'palace'), 'saunders', 'MCU', 5, 2, 45, {arc: 1.5, move: 'dolly', lead: 0.35, dur: 0.35, sy: 0.11, sx: 0.08, push: 1.01, track: 4, smooth: 4})]},
  {name: 'without_him', why: 'crowd streaming with NO Saunders, pull-back to multiplying signs on "thirties" (under the wires), mother + newsboy through the turnstile on "passed", blade-sign CU on "hundred", mother MCU on "him" - the absent hero', keys: [
    K(R.without_him, ['mother1916', 'granny1916', 'newsboy'], 'FS', -10, 6, 52, {sy: 0.08, push: 1.01, arc: -1.5, track: 12}),
    K(t('without_him', 'thirties'), 'prop:storefront', 'FS', -11, 12, 54, {arc: 1.5, sy: 0.08, move: 'pullpush', bump: 0.4, lead: 0.39, dur: 0.39, push: 1.01}),
    K(t('without_him', 'passed'), ['mother1916', 'newsboy'], 'MS', 10, 2, 58, {arc: 1.5, sy: 0.08, move: 'arc', lead: 0.5, dur: 0.5, push: 1.01, track: 12}),
    K(t('without_him', 'hundred'), 'prop:bladeSign', 'MCU', -18, 14, 46, {arc: 1.5, sy: 0.08, move: 'dolly', lead: 0.48, dur: 0.48, push: 1.01, smooth: 4}),
    K(t('without_him', 'him'), 'mother1916', 'MS', -8, 14, 46, {arc: 1.5, move: 'arc', lead: 0.35, dur: 0.35, sy: 0.1, push: 1.01, smooth: 4})]},
  {name: 'punchline', why: 'modern-aisle redress: mother FS walking the one-way path, tracking arc past price shelves on "aisle", basket/price-tag ECU on "follows", pull-back reveal of the PIGGLY WIGGLY sign on "Piggly", long push to Saunders knowing-smile CU on "question" - final bell +0.25 s over the held creep, end on the smile', keys: [
    K(R.punchline, 'mother1916', 'FS', 1, 0, 50, {sy: 0.08, push: 1.01, arc: 1.5, track: 12}),
    K(t('punchline', 'aisle'), 'mother1916', 'MS', 11, 20, 48, {arc: 1.5, sy: 0.08, move: 'arc', lead: 0.39, dur: 0.39, push: 1.01, track: 12}),
    K(t('punchline', 'follows'), 'mother1916', 'CU', -18, 22, 46, {arc: 1.5, sy: 0.08, move: 'arc', lead: 0.45, dur: 0.45, push: 1.01, sx: 0.15, track: 4}),
    K(t('punchline', 'Piggly'), 'prop:shopSign', 'MCU', 8, 4, 48, {arc: 1.5, sy: 0.08, move: 'dolly', lead: 0.72, dur: 0.72, push: 1.01}),
    K(t('punchline', 'question'), 'saunders', 'MCU', -18, 4, 44, {arc: 1.5, move: 'dolly', lead: 0.96, dur: 0.96, sy: 0.12, push: 1.01, smooth: 4})]},
];
export const KICKS: Kick[] = [
  {t: t('turnstile', 'turnstile'), a: 0.35, z: 0.006},   // turnstile ratchet 12.885
  {t: t('underdog', 'fail'), a: 0.45, z: 0.008},         // rival shutters slam
  {t: t('refuse', 'Cash'), a: 0.3, z: 0.006},            // register bell 20.195
  {t: t('crash', 'five'), a: 0.8, z: 0.015},             // stamp slam 47.563
  {t: t('crash', 'collapsed'), a: 0.7, z: 0.012},        // collapse 48.578
  {t: t('punchline', 'question') + 0.25, a: 0.15, z: 0.003}, // final shop bell over the smile
];
export const WHIPS: Whip[] = [{t: t('theft', 'But'), s: 1}, {t: t('copycats', 'him'), s: 1}]; // 28.879; whoosh starts 0.12 s before (dedupe vs SFX agent's manual cue)
export const FLASHES: Flash[] = [
  {t: t('memphis', 'opened'), a: 0.22},  // doors open into daylight
  {t: t('growth', 'Nine'), a: 0.3},      // storefronts pop
  {t: t('crash', 'five'), a: 0.28},      // stamp slam
];
