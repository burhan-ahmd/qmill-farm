// Solids for the checkers: downtown (townData) + the hand-built Piggly Wiggly store and Smith's rival store.
// Every box matches geometry actually built in kits/grocery/store.tsx (see project/env/ENV.md zone map).
// Box = [x0, x1, y0, y1, z0, z1, name]. No waivers: openings (door lanes, aisles) are left genuinely open.
import {townSolids} from '../../engine/kits/downtown/townData';
type Box = [number, number, number, number, number, number, string];

const GROCERY: Box[] = [
  // shell: side/back walls, front wall segments either side of the 2.4 m door opening (x -1.2..1.2)
  [-4.05, -3.95, 0, 3.6, -14, 4, 'store wall W'],
  [3.95, 4.05, 0, 3.6, -14, 4, 'store wall E'],
  [-4, 4, 0, 3.6, -14.05, -13.95, 'store wall back'],
  [-4, -1.2, 0, 3.6, 3.95, 4.2, 'store front W'],
  [1.2, 4, 0, 3.6, 3.95, 4.2, 'store front E'],
  [-1.2, 1.2, 2.6, 3.6, 3.95, 4.2, 'store front header'],
  // upper storey over the shop (street shots) + blade sign + awning
  [-4.1, 4.1, 4.75, 8.77, -2.1, 4.2, 'grocery upper storey'],
  [3.66, 3.78, 2.95, 4.15, 4.42, 5.48, 'pig blade sign'],
  [-4.1, 4.1, 2.25, 3.25, 4.15, 5.2, 'grocery awning'],
  // gondolas (inner + outer shelf faces): centre aisle x -1.13..1.13 and side aisles stay open
  [-2.08, -1.08, 0, 2.3, -11.9, -2.2, 'gondola W'],
  [1.08, 2.08, 0, 2.3, -11.9, -2.2, 'gondola E'],
  // side-wall shelves
  [-3.95, -3.5, 0, 2.2, -11.55, -3.45, 'wall shelves W'],
  [3.5, 3.95, 0, 2.2, -11.55, -3.45, 'wall shelves E'],
  // back-wall shelves (delivery door gap x -2.75..-0.8 left open)
  [-3.95, -2.7, 0, 2.2, -13.95, -13.5, 'back shelves W'],
  [-0.85, 3.95, 0, 2.2, -13.95, -13.5, 'back shelves E'],
  [-3.95, -3.5, 0.9, 2.3, 0.5, 2.7, 'backbar shelves'],
  // checkout counter + basket-return stack + queue rail
  [-3.27, -1.53, 0, 1.06, 1.17, 2.03, 'checkout counter'],
  [-1.62, -0.98, 0, 0.75, 2.3, 2.8, 'basket return stack'],
  [-1.58, -0.92, 0, 0.95, 2.1, 2.2, 'queue rail'],
  // turnstile + lane rails: entry lane x 0..1.2 and exit lane x -1.2..0 remain passable between the rails
  [-0.05, 0.05, 0, 0.98, 2.55, 3.85, 'lane rail centre'],
  [1.15, 1.25, 0, 0.98, 2.55, 3.85, 'lane rail entry'],
  [0.42, 0.78, 0, 1.02, 3.02, 3.38, 'turnstile post'],
  // basket stacks + take-a-basket sign stand beside the entrance
  [1.45, 2.11, 0, 0.85, 3.05, 3.55, 'wire basket stack'],
  [2.25, 2.75, 0, 0.75, 3.12, 3.58, 'wood basket stack'],
  [1.35, 2.75, 0, 1.8, 3.68, 3.84, 'take a basket sign'],
  // entrance + aisle-mouth foreground props
  [3.3, 3.9, 0, 0.65, 3.25, 3.85, 'pickle barrel'],
  [-3.78, -3.12, 0, 0.55, 2.8, 3.75, 'entrance crates'],
  [-2.5, -1.9, 0, 0.55, -1.7, -1.1, 'can pyramid W'],
  [1.9, 2.5, 0, 0.55, -1.7, -1.1, 'can pyramid E'],
  [-3.82, -3.18, 0, 0.65, -2.47, -1.83, 'aisle barrel W'],
  [3.18, 3.82, 0, 0.65, -2.47, -1.83, 'aisle barrel E'],
  [-3.05, -2.45, 0, 0.45, -2.2, -1.7, 'aisle crate W'],
  [2.45, 3.05, 0, 0.45, -2.2, -1.7, 'aisle crate E'],
  [-3.75, -3.15, 0, 0.8, -3.4, -2.8, 'flour sacks W'],
  [3.15, 3.75, 0, 0.45, -3.4, -2.8, 'flour sacks E'],
  [-3.7, -3.15, 0, 1.3, -13.35, -12.55, 'hand truck'],
  [3.1, 3.6, 0, 2.3, -13.3, -12.35, 'ladder'],
  [-1.6, -0.65, 0, 0.6, -13.85, -13.3, 'back crates + sack'],
  // pavement produce stand + barrels in front of the shop
  [-3.7, -1.4, 0, 0.85, 4.45, 5.25, 'produce stand'],
  [2.42, 3.9, 0, 0.7, 4.5, 5.15, 'pavement crates + barrel'],
  [-4.0, -3.4, 0, 0.45, 4.65, 5.15, 'pavement sack'],
];

const RIVAL: Box[] = [
  // Smith's Grocery cutaway (x 10..14, z -1.5..3.6): counter blocks the shelves, clerk side z < 0.35
  [9.9, 10.0, 0, 3.2, -1.5, 4.0, 'smith wall W'],
  [14.0, 14.1, 0, 3.2, -1.5, 4.0, 'smith wall E'],
  [10, 14, 0, 3.2, -1.55, -1.45, 'smith wall back'],
  [10.25, 13.75, 0, 2.4, -1.45, -1.0, 'smith back shelves'],
  [10.28, 13.72, 0, 1.12, 0.33, 0.98, 'smith counter'],
  [12.35, 12.75, 0, 0.68, -0.25, 0.15, 'clerk stool'],
  [10.5, 11.0, 0, 2.3, -1.05, -0.35, 'smith ladder'],
  [10.13, 10.77, 0, 0.65, 1.23, 1.87, 'cracker barrel'],
  [13.3, 13.9, 0, 0.6, 1.2, 1.8, 'pickle barrel smith'],
  [10.18, 10.85, 0, 0.85, 2.6, 3.2, 'smith sacks'],
  [13.12, 13.8, 0, 0.55, 2.55, 3.12, 'smith crates'],
];

export const SOLIDS: Box[] = [...townSolids(), ...GROCERY, ...RIVAL];
// Logic solids: things a person must not walk through at body height. High signs/awnings/headers excluded by
// the y0 test; far parked cars are background dressing. Floor arrows/trolley rails are flush, not solids.
export const LOGIC_SOLIDS: Box[] = SOLIDS.filter((b) => b[2] < 1.0 && !b[6].startsWith('far car'));
export const GATE_WAIVERS: {key: string; kind: string; why: string}[] = [];
