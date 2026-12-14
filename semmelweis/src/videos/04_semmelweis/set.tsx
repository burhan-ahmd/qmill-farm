// Semmelweis set assembly — FIX ROUND 3 (set.tsx only; set_a..d/props/stage/takes untouched).
// Audit-v2 targets handled here by repositioning/scaling the built sets and adding
// overlay dressing in this file only:
//  * VOID: every beat gets a full floor apron (planks/stone/cobble/tile + runner)
//    running from behind the set to well past the camera, so no frame can end on
//    the blue gradient below a floating set. Low foreground dressing in the
//    bottom corners on every beat.
//  * BASIN/UFO + OVAL TABLE: the autopsy set is scaled 0.7 and pushed back so its
//    1.38 m white dome (sphere poking through the water disc = the UFO that ate
//    torsos) sits behind a new, smaller wash station built here: tiled
//    backsplash, cabinet labelled CHLORINATED LIME, OPEN bowl with a tilted,
//    visible milky-liquid surface, foam, an upright nail brush, lime jug and
//    towel. Rim y=0.76 (waist height), width 1.2 — torsos/heads stay clear.
//  * 18.3% -> 2.2%: beat 6 (clue) passes chart=0 and the blackboard's spoiler
//    zone (bars + "18.3% -> 2.2%" summary + "WASHING BEGINS MAY 1847") is covered
//    by a chalk "WHY?" panel; the foreground desk paper with the blurred giant
//    18.3% is covered by a book stack in both lecture beats. The numbers get
//    their hero board only on beat 9, popping in on "eighteen" (lf14-24, full scale 35.1s; underlying chart
//    complete 35.5s) and holding, fully readable, through the hero hold. Lecture set pushed back so benches no
//    longer eat the speaker's torso (head-on-desk in v2).
//  * SIGNS: background WASH HANDS is re-hung complete inside the frame on every
//    autopsy beat (the original at x=2.45 was right-edge cut for ~17 s; it is
//    covered by a framed anatomy panel). Direction signs re-hung lower.
//    Gate: exterior shifted so the gate sits BEHIND the cast, the cut gold
//    "MA..." plaque is stone-covered (Klein clear of it), and a complete
//    MATERNITY CLINIC plaque + lowered 1849 board are mounted centre-frame.
//    PASTEUR / AUGUST headers: set_d beats scaled down AND a complete header
//    board mounted lower, so push-ins cannot crop the only readable copy.
//  * ENDING: ModernHero is passed progress=0 so its title band (which rose
//    through the floor plane and ended sliced) stays below floor; a new
//    floor-standing title plaque (base on the floor, never behind it) rises
//    lf40-56 (fully up before the 60.2s camera lock) and holds to the last
//    frame, top at y=0.64 so mother+baby and
//    the doctor stay in frame above it. A complete MOTHER + BABY monitor
//    board, cradle and flowers are added in-frame.
//  * WARDS: doctors vs midwives now differ by props in frame, not just sign /
//    colour — overlay beds with mothers (fever-grey + damp cloth + bottles +
//    red-X chart vs sitting-up mother + baby bundle + flowers + cradle),
//    brought in from x=+-2.5 (off-frame in 9:16) to x=+-1.18.
import React from 'react';
import * as THREE from 'three';
import {shotAt, type V3} from '../../engine/core/clock';
import {lookToon} from '../../engine/look/look';
import {SetAExterior} from './set_a';
import {DoctorsWard, MidwivesWard} from './set_b';
import {AutopsyBasinSet, LectureHallSet} from './set_c';
import {ProfessorOffice, BudapestStudy, AsylumRoom, PasteurLab, ModernHero} from './set_d';
import {SignBoard, ViennaSign, WashHandsSign, DirectionSign, AnatomyChart,
  BottleSet, LimeJug, Book1861, EnvelopeStack} from './props';
export const AUDIO: {voice: string | null; bed: string | null} = {voice: 'semmelweis/voice.wav', bed: 'semmelweis/bed.wav'};
export const useSetData = () => null;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => { t = clamp01(t); return t * t * (3 - 2 * t); };

// ---------- tiny local builders (cached toon materials, shared geometry) ----------
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 18),
  CYLT = new THREE.CylinderGeometry(0.78, 1, 1, 18), SPH = new THREE.SphereGeometry(1, 14, 10),
  CIRC = new THREE.CircleGeometry(1, 28), TOR = new THREE.TorusGeometry(1, 0.05, 8, 32);
const MC = new Map<string, THREE.Material>();
const M = (c: string, gloss = 0) => { const k = `${c}:${gloss}`;
  if (!MC.has(k)) MC.set(k, lookToon({color: c}, gloss)); return MC.get(k)!; };
const Bx: React.FC<{m: THREE.Material; p: V3; s: V3; r?: V3; g?: THREE.BufferGeometry; sh?: boolean; rcv?: boolean}> =
  ({m, p, s, r, g = BOX, sh = true, rcv = true}) =>
    <mesh geometry={g} material={m} position={p} scale={s} rotation={r} castShadow={sh} receiveShadow={rcv} />;
const Tb: React.FC<{a: V3; b: V3; r?: number; m: THREE.Material}> = ({a, b, r = 0.016, m}) => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(),
    q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return <mesh geometry={CYL} material={m} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]}
    quaternion={q} scale={[r, len, r]} castShadow />;
};
const INK = '#241726';

// ---------- full-frame floor apron: kills the blue void on every beat ----------
const Apron: React.FC<{base: string; line: string; runner?: string; tile?: boolean}> =
  ({base, line, runner, tile}) => <>
    <Bx m={M(base)} p={[0, -0.03, 6.5]} s={[22, 0.028, 21]} sh={false} rcv={false} />
    {Array.from({length: 15}, (_, i) =>
      <Bx key={i} m={M(line)} p={[0, -0.013, -2.6 + i * 1.05]} s={[22, 0.006, 0.045]} sh={false} rcv={false} />)}
    {tile && Array.from({length: 15}, (_, i) =>
      <Bx key={`v${i}`} m={M(line)} p={[-7.35 + i * 1.05, -0.013, 6.5]} s={[0.045, 0.006, 21]} sh={false} rcv={false} />)}
    {runner && <>
      <Bx m={M(runner)} p={[0, 0.003, 5.2]} s={[1.15, 0.008, 15.5]} sh={false} rcv={false} />
      {Array.from({length: 13}, (_, i) =>
        <Bx key={`d${i}`} m={M('#f2e3c2')} p={[0, 0.01, 0.4 + i * 0.85]} s={[0.2, 0.006, 0.2]}
          r={[0, Math.PI / 4, 0]} sh={false} />)}
    </>}
  </>;

// low foreground corner dressing (no text; pushed to x*1.28/z2.5 in stills QA so bucket/crate clear hands/torsos)
const Corner: React.FC<{x: number; kind: 'crate' | 'bucket' | 'flowers' | 'books' | 'plant'}> = ({x, kind}) =>
  <group position={[x * 1.28, 0, 2.5]} rotation={[0, x < 0 ? 0.35 : -0.35, 0]}>
    {kind === 'crate' && <>
      <Bx m={M('#8a6a44')} p={[0, 0.17, 0]} s={[0.52, 0.34, 0.42]} />
      <Bx m={M('#75582f')} p={[0, 0.35, 0]} s={[0.56, 0.05, 0.46]} sh={false} />
      <Bx m={M('#c9b48a')} g={SPH} p={[-0.1, 0.42, 0]} s={[0.17, 0.1, 0.15]} />
      <Bx m={M('#e8dcc0')} g={SPH} p={[0.13, 0.41, 0.05]} s={[0.14, 0.09, 0.13]} /></>}
    {kind === 'bucket' && <>
      <Bx m={M('#7d8a94', 0.8)} g={CYLT} p={[0, 0.17, 0]} s={[0.21, 0.34, 0.21]} r={[Math.PI, 0, 0]} />
      <Bx m={M('#eef2e2', 0.8)} g={CIRC} p={[0, 0.335, 0]} s={[0.18, 0.18, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
      <Bx m={M('#f2f0e6')} p={[0.14, 0.3, 0.14]} s={[0.2, 0.3, 0.05]} r={[0.25, 0.2, 0.1]} /></>}
    {kind === 'flowers' && <>
      <Bx m={M('#a85a3a')} g={CYLT} p={[0, 0.14, 0]} s={[0.16, 0.28, 0.16]} r={[Math.PI, 0, 0]} />
      {[[-0.12, 0.52, '#e86aa8'], [0.02, 0.62, '#f2c46a'], [0.14, 0.5, '#e86a5a'], [-0.03, 0.44, '#ffffff']]
        .map(([dx, y, c], i) => <group key={i}>
          <Tb a={[0, 0.26, 0]} b={[dx as number, (y as number) - 0.06, 0]} r={0.011} m={M('#3f8a4e')} />
          <Bx m={M(c as string)} g={SPH} p={[dx as number, y as number, 0]} s={[0.075, 0.06, 0.075]} sh={false} />
        </group>)}</>}
    {kind === 'books' && <>
      {[['#6e2430', 0], ['#2e5a4a', 0.11], ['#3a4a5a', 0.22]].map(([c, y], i) =>
        <Bx key={i} m={M(c as string)} p={[(i - 1) * 0.03, 0.055 + (y as number), 0]}
          s={[0.5 - i * 0.05, 0.1, 0.36]} r={[0, (i - 1) * 0.14, 0]} />)}</>}
    {kind === 'plant' && <>
      <Bx m={M('#0e7c86')} g={CYLT} p={[0, 0.15, 0]} s={[0.18, 0.3, 0.18]} r={[Math.PI, 0, 0]} />
      {[-0.4, -0.15, 0.1, 0.35].map((a, i) => <group key={i}>
        <Tb a={[0, 0.3, 0]} b={[Math.sin(a) * 0.3, 0.68 - Math.abs(a) * 0.25, 0]} r={0.014} m={M('#2e7a4e')} />
        <Bx m={M(i % 2 ? '#3f9a5e' : '#2e7a4e')} g={SPH}
          p={[Math.sin(a) * 0.32, 0.7 - Math.abs(a) * 0.25, 0]} s={[0.09, 0.13, 0.05]} sh={false} />
      </group>)}</>}
  </group>;

// ---------- ward bed with mother (doctors: fever/grey/bottles; midwives: sitting/baby/flowers) ----------
const WardBed: React.FC<{x: number; z?: number; kind: 'doctors' | 'midwives'; plate: string; flip?: boolean}> =
  ({x, z = -2.05, kind, plate, flip}) => {
    const doc = kind === 'doctors', s = flip ? -1 : 1;
    return <group position={[x, 0, z]} rotation={[0, s * -0.22, 0]}>
      <Bx m={M(doc ? '#4a4238' : '#7a5a3a')} p={[s * -0.52, 0.52, 0]} s={[0.08, 1.04, 0.62]} />{/* headboard */}
      <Bx m={M(doc ? '#4a4238' : '#7a5a3a')} p={[s * 0.52, 0.34, 0]} s={[0.08, 0.68, 0.62]} />{/* footboard */}
      <Bx m={M('#e8e2d2')} p={[0, 0.42, 0]} s={[1.06, 0.16, 0.6]} />{/* mattress */}
      <Bx m={M(doc ? '#6e7c88' : '#d88a92')} g={SPH} p={[s * 0.14, 0.5, 0]} s={[0.42, 0.17, 0.31]} />{/* blanket mound */}
      <Bx m={M(doc ? '#54626e' : '#fbf2dc')} p={[s * 0.3, 0.56, 0.2]} s={[0.5, 0.05, 0.1]} sh={false} />
      <Bx m={M('#f7f1de')} p={[s * -0.36, 0.54, 0]} s={[0.3, 0.12, 0.44]} />{/* pillow */}
      {doc ? <>
        {/* fever mother lying flat, damp cloth, pale */}
        <Bx m={M('#e8e0d8')} g={SPH} p={[s * -0.36, 0.66, 0]} s={[0.15, 0.14, 0.14]} />
        <Bx m={M('#4a3a34')} g={SPH} p={[s * -0.42, 0.72, 0]} s={[0.13, 0.1, 0.14]} sh={false} />
        <Bx m={M('#cfe0da')} p={[s * -0.34, 0.78, 0.06]} s={[0.18, 0.04, 0.16]} r={[0.2, 0, 0.1]} sh={false} />
        <BottleSet p={[s * -0.62, 0.52, 0.42]} s={0.75} />
        <SignBoard p={[s * 0.52, 0.62, 0.34]} w={0.3} h={0.34} bg="#f4e8c8" fg={INK} border="#b2391f"
          lines={[{t: '✕ ✕', font: 'sans', size: 1.1, color: '#b2391f'}, {t: 'fever', size: 0.8}]} />
      </> : <>
        {/* mother sitting up, baby bundle in arms */}
        <Bx m={M('#c97a84')} p={[s * -0.34, 0.72, 0]} s={[0.3, 0.44, 0.34]} r={[0, 0, s * 0.16]} />
        <Bx m={M('#f2c6a0')} g={SPH} p={[s * -0.4, 1.02, 0]} s={[0.15, 0.15, 0.14]} />
        <Bx m={M('#5a3a2a')} g={SPH} p={[s * -0.46, 1.1, 0]} s={[0.14, 0.1, 0.14]} sh={false} />
        <Bx m={M('#fbf2dc')} g={SPH} p={[s * -0.16, 0.72, 0.18]} s={[0.2, 0.13, 0.14]} />{/* baby bundle */}
        <Bx m={M('#f2c6a0')} g={SPH} p={[s * -0.26, 0.8, 0.24]} s={[0.075, 0.07, 0.07]} sh={false} />
        <Bx m={M('#e8a8c0')} p={[s * -0.16, 0.66, 0.3]} s={[0.3, 0.05, 0.04]} sh={false} />
      </>}
      <SignBoard p={[0, 0.3, 0.34]} w={0.36} h={0.15} bg={doc ? '#e2e0d0' : '#fbf2dc'} fg={INK}
        border={doc ? '#43534a' : '#7a8c60'} lines={[{t: plate, font: 'sans', size: 1}]} />
    </group>;
  };
const Cradle: React.FC<{x: number; z: number}> = ({x, z}) => <group position={[x, 0, z]} rotation={[0, 0.3, 0]}>
  <Bx m={M('#a8743a')} p={[0, 0.3, 0]} s={[0.62, 0.24, 0.4]} />
  <Bx m={M('#fbf2dc')} g={SPH} p={[0, 0.42, 0]} s={[0.26, 0.1, 0.16]} />
  <Bx m={M('#f2c6a0')} g={SPH} p={[-0.16, 0.48, 0.05]} s={[0.07, 0.065, 0.065]} sh={false} />
  {[-0.24, 0.24].map((dx) => <Bx key={dx} m={M('#7a5a3a')} g={TOR} p={[dx, 0.1, 0]}
    s={[0.2, 0.2, 0.6]} r={[0, Math.PI / 2, 0]} sh={false} />)}
</group>;

// ---------- redesigned open wash basin (replaces the UFO dome read) ----------
const WashStation: React.FC<{f: number; scrub: number; labelled?: boolean; p?: V3; sc?: number}> = ({f, scrub, labelled = true, p = [0.25, 0, 0.98], sc = 1}) => {
  const bob = Math.sin(f * 0.3) * 0.008, brushA = -0.55 + Math.sin(f * 0.55) * 0.16 * scrub;
  return <group position={p} scale={sc}>
    {/* tiled backsplash hiding the old dome, small complete sign on it */}
    <Bx m={M('#e8e2d2')} p={[0, 0.8, -0.3]} s={[1.34, 0.66, 0.07]} />
    <Bx m={M('#2e6a4a')} p={[0, 1.1, -0.29]} s={[1.34, 0.07, 0.08]} sh={false} />
    {[-0.45, -0.15, 0.15, 0.45].map((dx) =>
      <Bx key={dx} m={M('#c9c2ae')} p={[dx, 0.8, -0.26]} s={[0.025, 0.6, 0.02]} sh={false} />)}
    {labelled && <SignBoard p={[0, 0.96, -0.24]} w={0.82} h={0.26} bg="#f6efdb" fg={INK} border="#2e6a4a"
      lines={[{t: 'WASH HANDS', font: 'sans', size: 1.1, color: '#2e6a4a'}]} />}
    {/* cabinet, waist height, labelled front */}
    <Bx m={M('#5a4632')} p={[0, 0.29, 0]} s={[1.22, 0.58, 0.56]} />
    <Bx m={M('#6e5438')} p={[0, 0.6, 0]} s={[1.3, 0.06, 0.64]} />
    {labelled ? <SignBoard p={[-0.16, 0.3, 0.31]} w={0.78} h={0.34} bg="#f6efdb" fg={INK} border="#2e6a4a"
      lines={[{t: 'CHLORINATED LIME', font: 'sans', size: 1, color: '#2e6a4a'},
        {t: 'scrub — or stay out', size: 0.72}]} />
      : <Bx m={M('#8a7a5c')} p={[-0.16, 0.3, 0.31]} s={[0.78, 0.34, 0.02]} sh={false} />}{/* blank panel pre-discovery: no spoiler */}
    {/* OPEN bowl: enamel shell, rim ring, tilted visible liquid, foam */}
    <Bx m={M('#f7f3e8', 0.7)} g={CYLT} p={[-0.14, 0.68, 0.02]} s={[0.44, 0.17, 0.4]} r={[Math.PI, 0, 0]} />
    <Bx m={M('#2e6a4a', 0.5)} g={TOR} p={[-0.14, 0.765, 0.02]} s={[0.43, 0.39, 0.55]} r={[Math.PI / 2, 0, 0]} sh={false} />
    <Bx m={M(INK)} g={TOR} p={[-0.14, 0.785, 0.02]} s={[0.44, 0.4, 0.4]} r={[Math.PI / 2, 0, 0]} sh={false} />
    <Bx m={M('#dcead2', 1.1)} g={CIRC} p={[-0.14, 0.772, 0.045]} s={[0.4, 0.36, 1]} r={[-Math.PI / 2 + 0.34, 0, 0]} sh={false} />
    {Array.from({length: 14}, (_, i) => { const a = i * 2.4, d = 0.1 + (i % 4) * 0.075;
      return <Bx key={i} m={M('#ffffff', 0.8)} g={SPH} sh={false}
        p={[-0.14 + Math.cos(a) * d, 0.79 + bob + (i % 3) * 0.012, 0.06 + Math.sin(a) * d * 0.7]}
        s={[0.032, 0.024, 0.032]} />; })}
    {/* upright nail brush standing in the liquid — reads at phone size */}
    <group position={[0.1, 0.8, 0.1]} rotation={[0.25, 0.3, brushA]}>
      <Bx m={M('#a8743a')} p={[0, 0.13, 0]} s={[0.07, 0.3, 0.045]} />
      {Array.from({length: 5}, (_, i) =>
        <Bx key={i} m={M('#e8d8ae')} p={[0, -0.03, -0.035 + i * 0.018]} s={[0.055, 0.07, 0.012]} sh={false} />)}
      <Bx m={M('#f6efdb')} p={[0, 0.2, 0.026]} s={[0.05, 0.1, 0.008]} sh={false} />
    </group>
    {/* lime jug + towel on the counter */}
    <LimeJug p={[0.42, 0.63, -0.05]} s={0.92} />
    <Bx m={M('#f7f1de')} p={[0.56, 0.44, 0.3]} s={[0.2, 0.4, 0.03]} r={[0.06, 0, 0.04]} />
    <Bx m={M('#2e6a4a')} p={[0.53, 0.3, 0.32]} s={[0.24, 0.05, 0.02]} sh={false} />
  </group>;
};


// ---------- fix5 story-beat props: act the verbs ----------
const AutopsyTable: React.FC<{f: number; nick?: boolean}> = ({f, nick}) => {
  const pulse = 0.5 + 0.5 * Math.sin(f * 0.35);
  return <group position={[-0.35, 0, 0.45]} rotation={[0, 0.18, 0]} scale={1.15}>
    <Bx m={M('#5a4632')} p={[0, 0.72, 0]} s={[1.7, 0.09, 0.72]} />
    {[-0.75, 0.75].map((dx) => [-0.28, 0.28].map((dz) =>
      <Bx key={`${dx}_${dz}`} m={M('#4a3826')} p={[dx, 0.36, dz]} s={[0.08, 0.72, 0.08]} />))}
    {/* covered corpse: sheet mound + head + feet bumps, unmistakable silhouette */}
    <Bx m={M('#e6dfcc')} g={SPH} p={[0.05, 0.88, 0]} s={[0.8, 0.26, 0.36]} />
    <Bx m={M('#c9c2ae')} g={SPH} p={[-0.28, 0.9, 0]} s={[0.3, 0.16, 0.3]} sh={false} />
    <Bx m={M('#f0e6d2')} g={SPH} p={[-0.72, 0.92, 0]} s={[0.2, 0.18, 0.19]} />{/* head */}
    <Bx m={M('#4a3a34')} g={SPH} p={[-0.8, 0.94, 0]} s={[0.13, 0.1, 0.15]} sh={false} />{/* hair */}
    <Bx m={M('#d8d2c2')} g={SPH} p={[0.78, 0.84, 0.1]} s={[0.12, 0.12, 0.1]} sh={false} />
    <Bx m={M('#d8d2c2')} g={SPH} p={[0.78, 0.84, -0.12]} s={[0.12, 0.12, 0.1]} sh={false} />
    <Bx m={M('#8a2a2a')} p={[0.1, 0.98, 0.2]} s={[0.5, 0.03, 0.12]} r={[0, 0.2, 0]} sh={false} />{/* incision cloth */}
    {/* instrument tray with scalpels at the head end */}
    <group position={[-0.55, 0.78, 0.48]} rotation={[0, -0.2, 0]}>
      <Bx m={M('#c8ccd4', 0.9)} p={[0, 0, 0]} s={[0.52, 0.03, 0.3]} />
      {[-0.14, 0, 0.14].map((dx, i) => <group key={dx} position={[dx, 0.03, 0]} rotation={[0, i * 0.25 - 0.2, 0]}>
        <Tb a={[0, 0, -0.1]} b={[0, 0, 0.06]} r={0.014} m={M('#6e4a2c')} />
        <Bx m={M('#e8ecec', 1.1)} p={[0, 0, 0.12]} s={[0.035, 0.008, 0.12]} sh={false} />
      </group>)}
    </group>
    {nick && <Bx m={M('#d83a2a', 1.2)} g={SPH} p={[-0.5, 0.84 + pulse * 0.01, 0.5]}
      s={[0.022 + pulse * 0.01, 0.022 + pulse * 0.01, 0.022]} sh={false} />}
    {/* scalpel held over the corpse, blade at the incision cloth */}
    <group position={[-0.15, 1.02, 0.28]} rotation={[0.3, 0.4, -0.5 + Math.sin(f * 0.5) * 0.08]}>
      <Tb a={[0, 0.12, 0]} b={[0, 0, 0]} r={0.016} m={M('#6e4a2c')} />
      <Bx m={M('#e8ecec', 1.1)} p={[0, -0.07, 0]} s={[0.04, 0.14, 0.01]} sh={false} />
    </group>
  </group>;
};
const Particles: React.FC<{f: number}> = ({f}) => <>
  {Array.from({length: 34}, (_, i) => {
    const a = i * 2.399, r = 0.12 + (i % 7) * 0.07, drift = ((f * 0.008 + i * 0.13) % 1);
    const x = 0.62 + Math.cos(a + f * 0.02) * r * 0.7 - drift * 0.55;   // trail from Klein's hands toward mother
    const y = 0.68 + Math.sin(a * 1.7 + f * 0.05) * 0.11 + drift * 0.12;
    return <Bx key={i} m={M(i % 3 ? '#ffd76a' : '#ff9a5a', 1.3)} g={SPH} sh={false}
      p={[x, y, 1.05 + Math.sin(a) * 0.1]} s={[0.019 + (i % 3) * 0.005, 0.019, 0.019]} />;
  })}
</>;
const Splash: React.FC<{f: number; x: number; z: number; y?: number}> = ({f, x, z, y = 0.85}) => <>
  {Array.from({length: 18}, (_, i) => {
    const a = (i / 18) * Math.PI * 2, ph = (f * 0.06 + i * 0.37) % 1;
    return <Bx key={i} m={M('#eaf8ff', 1.1)} g={SPH} sh={false}
      p={[x + Math.cos(a) * (0.08 + ph * 0.3), y + Math.sin(ph * Math.PI) * 0.24, z + Math.sin(a) * (0.06 + ph * 0.2)]}
      s={[0.022, 0.03, 0.022]} />;
  })}
  {Array.from({length: 10}, (_, i) =>
    <Bx key={`foam${i}`} m={M('#ffffff', 0.9)} g={SPH} sh={false}
      p={[x - 0.3 + (i % 5) * 0.15, y - 0.02 + Math.sin(f * 0.4 + i) * 0.015, z + (i > 4 ? 0.14 : -0.1)]}
      s={[0.045, 0.035, 0.045]} />)}
</>;
const FlyingLetters: React.FC<{lf: number}> = ({lf}) => <>
  {[0, 1, 2, 3].map((i) => {
    const u = Math.min(1, Math.max(0, (lf - 58 - i * 9) / 42));
    if (u <= 0) return null;
    return <group key={i} position={[-0.25 + u * (0.55 + i * 0.18), 0.82 + Math.sin(u * Math.PI) * (0.28 + i * 0.07), -0.45 + u * 0.35]}
      rotation={[-0.5 + u * 0.6, i * 0.5 - u, 0.2 * Math.sin(u * 9 + i)]}>
      <Bx m={M('#f4ecd6')} p={[0, 0, 0]} s={[0.34, 0.012, 0.23]} sh={false} />
      <Bx m={M('#a62b25')} g={SPH} p={[0.1, 0.012, 0]} s={[0.045, 0.012, 0.045]} sh={false} />
      <Bx m={M('#8a7a5a')} p={[-0.08, 0.01, 0]} s={[0.2, 0.008, 0.035]} sh={false} />
    </group>;
  })}
</>;

export const SetBefore: React.FC<any> = ({f}) => {
  const s = shotAt(f);
  const bi = Math.min(14, Math.max(0, parseInt(s.name.replace('beat', '')) - 1));
  const lf = s.lf;
  const autopsy = (wash: number, doorOpen: number) =>
    <group position={[0, 0, -0.35]} scale={0.7}><AutopsyBasinSet f={lf} wash={wash} doorOpen={doorOpen} /></group>;
  const lecture = (chart: number) =>
    <group position={[0, 0, -1.35]} scale={0.8}><LectureHallSet f={lf} chart={chart} /></group>;
  const sets = [
    <DoctorsWard key="0" f={lf} />,                                            // 1 hook
    <DoctorsWard key="1" f={lf} />,                                            // 2 Vienna 1847
    <MidwivesWard key="2" f={lf} />,                                           // 3 midwives
    autopsy(0.25, 0.55),                                                       // 4 students from corpses
    autopsy(0, 0.25),                                                          // 5 Kolletschka nick
    lecture(0),                                                                // 6 understood (NO spoiler chart)
    autopsy(0.4, 0.35),                                                        // 7 invisible particles
    autopsy(clamp01(lf / 45), 0),                                              // 8 guarded basin
    lecture(clamp01((lf - 6) / 30)),                                          // 9 proof: chart complete lf36=35.5s, before hero hold
    <group key="9" scale={0.82}><ProfessorOffice f={lf} /></group>,            // 10 mockery
    <SetAExterior key="10" f={lf} position={[0.45, 0, -1.1]} />,               // 11 gate behind cast
    <group key="11" scale={0.82}><BudapestStudy f={lf} /></group>,             // 12 Budapest 1861
    <group key="12" scale={0.74}><AsylumRoom f={lf} /></group>,                // 13 asylum 1865
    <group key="13" scale={0.68}><PasteurLab f={lf} /></group>,                // 14 Pasteur/Lister
    <group key="14" position={[0, 0, -0.35]} scale={0.82}><ModernHero f={lf} progress={0} /></group>, // 15 hero
  ];
  const aprons: {base: string; line: string; runner?: string; tile?: boolean}[] = [
    {base: '#a8835c', line: '#8a6a44', runner: '#8a4a3a'}, {base: '#a8835c', line: '#8a6a44', runner: '#8a4a3a'},
    {base: '#b08a5e', line: '#96754e', runner: '#c94a4a'},
    {base: '#8d8271', line: '#756a5a'}, {base: '#8d8271', line: '#756a5a'},
    {base: '#7a5a3a', line: '#64482c'}, {base: '#8d8271', line: '#756a5a'},
    {base: '#8d8271', line: '#756a5a', runner: '#2e6a4a'}, {base: '#7a5a3a', line: '#64482c'},
    {base: '#6e4a2c', line: '#5a3c22'}, {base: '#8b7d68', line: '#756a5a', runner: '#6e5a3a'},
    {base: '#4c3826', line: '#3e2c1e'}, {base: '#7a7468', line: '#655f54'},
    {base: '#8a6c48', line: '#755a3a'}, {base: '#dce9ea', line: '#9fb8ba', tile: true, runner: '#5e9ea6'},
  ];
  const isAutopsy = bi === 3 || bi === 4 || bi === 6 || bi === 7;
  const heroIn = ease((lf - 14) / 10);          // beat 9: numbers pop lf14-24 (34.8-35.1s, on "eighteen"), full before hero hold
  const titleIn = ease((lf - 54) / 14); // fix7: up 60.3s, after 'touch life,' caption ends // fix6: fully up ~59.75s, before caption hide, >=1.8s hold         // beat 15: plaque rises lf40-56 (59.6-60.13s) DURING pull-back, fully up before the 60.2s camera lock-off, then holds to last frame
  return <>{sets[bi]}<Apron {...aprons[bi]} />
    {/* ---- wards: beds/mothers/props in frame, doctors vs midwives ---- */}
    {(bi === 0 || bi === 1) && <>
      <WardBed x={-0.95} kind="doctors" plate="BED 4" />
      <WardBed x={0.95} kind="doctors" plate="BED 7" flip />
      <AnatomyChart p={[1.02, 1.95, -2.6]} s={1.0} title="ANATOMY" />{/* fix6: framed chart covers cut tally, no grey slab */}
      <Corner x={-1.4} kind="bucket" /><Corner x={1.4} kind="crate" />
    </>}
    {bi === 2 && <>
      <WardBed x={-0.95} kind="midwives" plate="BED 4" />
      <WardBed x={0.95} kind="midwives" plate="BED 7" flip />
      <AnatomyChart p={[1.02, 1.95, -2.6]} s={1.0} title="MIDWIFERY" />
      <Cradle x={-0.95} z={-0.45} />
      <Corner x={-1.4} kind="flowers" /><Corner x={1.4} kind="flowers" />
    </>}
    {/* ---- autopsy beats: open basin, complete signs ---- */}
    {isAutopsy && <>
      {(bi === 3 || bi === 4) && <AutopsyTable f={lf} nick={bi === 4 && lf >= 80} />}
      {bi === 6 && <Particles f={lf} />}
      {bi === 7 ? <WashStation f={lf} scrub={clamp01(lf / 45)} labelled />
        : <WashStation f={lf} scrub={0} labelled={false} p={[1.2, 0, -0.6]} sc={0.82} />}
      {bi === 7 && lf >= 78 && <Splash f={lf} x={0.15} z={1.05} />}
      {/* cover the right-edge-cut original WASH HANDS board (x=2.45 in set_c) */}
      <Bx m={M('#a99e86')} p={[1.72, 2.6, -1.42]} s={[1.75, 0.95, 0.06]} sh={false} />
      <AnatomyChart p={[1.15, 2.35, -1.36]} s={1.15} title="ANATOMY" />
      <DirectionSign p={[-0.35, 2.35, -1.34]} s={0.8} />
      {bi !== 7 && <><Bx m={M('#8a6a44')} p={[-1.3, 0.28, 1.12]} s={[0.62, 0.56, 0.06]} />
        <Bx m={M('#8a6a44')} p={[1.37, 0.26, 1.15]} s={[0.58, 0.52, 0.06]} /></>}{/* blank crates over lime labels: no spoiler */}
      <Corner x={1.4} kind="bucket" />
    </>}
    {/* ---- lecture beats: spoiler cover / hero numbers / desk-paper cover ---- */}
    {(bi === 5 || bi === 8) && <>
      {/* book stack over the foreground desk paper (blurred giant 18.3% in v2) */}
      <group position={[0, 0.72, 1.32]} rotation={[0, 0.1, 0]}>
        <Bx m={M('#5a3c22')} p={[0, 0, 0]} s={[1.25, 0.09, 0.7]} />
        {[['#6e2430', -0.32], ['#2e5a4a', 0.3]].map(([c, dx], i) =>
          <Bx key={i} m={M(c as string)} p={[dx as number, 0.11, 0]} s={[0.52, 0.13, 0.4]} r={[0, (i ? -1 : 1) * 0.12, 0]} />)}
        <Bx m={M('#f4ecd6')} p={[0, 0.09, 0.18]} s={[0.44, 0.03, 0.3]} r={[-0.12, 0.2, 0]} sh={false} />
      </group>
      <Corner x={-1.4} kind="books" /><Corner x={1.4} kind="books" />
    </>}
    {bi === 5 && /* chalk cover over bars/summary/WASHING line — no spoiler before the order */
      <SignBoard p={[0, 2.05, -1.15]} w={2.3} h={1.35} bg="#22332b" fg="#f4f1e6" border="#8a5a30"
        frame="#5a3c22" lines={[{t: 'WHY?', font: 'sans', size: 1.5, color: '#e9b64a'},
          {t: 'same hospital — two wards', size: 0.62}]} />}
    {bi === 8 && heroIn > 0.01 && <>
      <Bx m={M('#22332b')} p={[0.15, 1.95, -0.62]} s={[2.7, 2.6, 0.05]} sh={false} />
      <group position={[0.15, 1.82, 0.05]} scale={0.5 + heroIn * 0.22}>
        {[-0.62, 0.62].map((dx) => <Bx key={dx} m={M('#5a3c22')} p={[dx, -1.25, -0.06]} s={[0.07, 0.7, 0.07]} r={[0.18, 0, dx < 0 ? 0.12 : -0.12]} />)}
        <SignBoard w={1.5} h={1.82} bg="#22332b" fg="#f4f1e6" border="#e9b64a" frame="#5a3c22"
          lines={[{t: 'CHILD-BED FEVER DEATHS', size: 0.5, gap: 1.02},
            {t: '18.3%', font: 'sans', size: 0.78, color: '#ff8a66', gap: 1.02},
            {t: '↓', font: 'sans', size: 0.6, color: '#e9b64a', gap: 1.02},
            {t: '2.2%', font: 'sans', size: 0.92, color: '#8dff9a', gap: 1.02},
            {t: 'washing begins — May 1847', size: 0.52, color: '#e9b64a', gap: 1.02}]} />
      </group></>}
    {/* ---- office / Budapest / asylum / Pasteur dressing + headers ---- */}
    {bi === 9 && <><Corner x={-1.4} kind="books" /><Corner x={1.4} kind="crate" /></>}
    {bi === 11 && <>
      <SignBoard p={[0.45, 1.9, -1.35]} w={0.95} h={0.55} bg="#f4e8c8" fg={INK} border="#8a5a30"
        lines={[{t: '1861', font: 'sans', size: 1.5}, {t: 'THE CAUSE OF CHILD-BED FEVER', size: 0.5}]} />
      <FlyingLetters lf={lf} />
      <EnvelopeStack p={[-1.05, 0.02, 0.55]} s={1.15} />
      <Corner x={-1.4} kind="books" /><Corner x={1.4} kind="crate" />
    </>}
    {bi === 12 && <>
      <WardBed x={-0.85} z={-0.5} kind="doctors" plate="BED 1" />
      {lf >= 90 && <Bx m={M('#f2efe6')} g={TOR} p={[-0.62, 0.72, 0.02]} s={[0.09, 0.09, 0.5]} r={[0.4, 0.3, 0]} sh={false} />}{/* bandaged infected hand */}
      {/* complete AUGUST 1865 header, mounted below the crop line */}
      <SignBoard p={[-0.41, 2.3, -1.5]} w={1.35} h={0.32} bg="#eef0ea" fg="#3e4642" border="#5a625c"
        lines={[{t: '30 JULY → 13 AUG 1865', font: 'sans', size: 0.85}]} />
      {/* wainscot field + picture rail + stiles: breaks the flat back wall */}
      <Bx m={M('#8f978e')} p={[0, 0.52, -1.655]} s={[3.2, 0.96, 0.03]} sh={false} />
      <Bx m={M('#7a827a')} p={[0, 1.04, -1.645]} s={[3.2, 0.07, 0.05]} sh={false} />
      {[-1.15, -0.4, 0.4, 1.15].map((dx) =>
        <Bx key={dx} m={M('#7a827a')} p={[dx, 0.52, -1.64]} s={[0.06, 0.96, 0.04]} sh={false} />)}
      {/* framed landscape print, left wall (no text, crop-safe) */}
      <group position={[-0.98, 2.0, -1.64]}>
        <Bx m={M('#5e6660')} p={[0, 0, 0]} s={[0.5, 0.64, 0.05]} />
        <Bx m={M('#c4ccd2')} p={[0, 0, 0.02]} s={[0.42, 0.56, 0.02]} sh={false} />
        <Bx m={M('#f2e3c2')} g={CIRC} p={[0.1, 0.14, 0.035]} s={[0.07, 0.07, 1]} sh={false} />
        <Bx m={M('#8f9a94')} g={SPH} p={[-0.05, -0.3, 0.03]} s={[0.26, 0.13, 0.02]} sh={false} />
        <Bx m={M('#6e7c70')} g={SPH} p={[0.14, -0.34, 0.035]} s={[0.2, 0.1, 0.02]} sh={false} />
      </group>
      {/* coat hooks + hanging coat/hat under the window, right wall */}
      <group position={[0.95, 1.62, -1.64]}>
        <Bx m={M('#6a6058')} p={[0, 0, 0]} s={[0.56, 0.09, 0.05]} />
        {[-0.18, 0, 0.18].map((dx) =>
          <Tb key={dx} a={[dx, 0, 0.02]} b={[dx, 0.07, 0.16]} r={0.014} m={M('#8a8a92')} />)}
        <Bx m={M('#5e6660')} p={[-0.13, -0.46, 0.07]} s={[0.3, 0.76, 0.09]} r={[0.04, 0, 0.03]} />
        <Bx m={M('#4a5250')} p={[-0.13, -0.16, 0.12]} s={[0.32, 0.07, 0.03]} sh={false} />
        <Bx m={M('#3e4642')} g={CYL} p={[0.16, -0.1, 0.1]} s={[0.14, 0.035, 0.14]} sh={false} />
        <Bx m={M('#3e4642')} g={CYL} p={[0.16, -0.03, 0.1]} s={[0.09, 0.11, 0.09]} sh={false} />
      </group>
      {/* bedside table re-hung in frame (original sits at scaled x=-2.11):
          his closed book + white flower + water glass */}
      <group position={[-1.08, 0, -0.5]} rotation={[0, 0.18, 0]}>
        <Bx m={M('#6a6058')} p={[0, 0.56, 0]} s={[0.58, 0.05, 0.42]} />
        {[-0.24, 0.24].map((dx) => [-0.16, 0.16].map((dz) =>
          <Bx key={`${dx}_${dz}`} m={M('#6a6058')} p={[dx, 0.27, dz]} s={[0.045, 0.54, 0.045]} />))}
        <Bx m={M('#5e554c')} p={[0, 0.42, 0.2]} s={[0.46, 0.2, 0.03]} sh={false} />
        <Bx m={M('#8a8a92')} g={SPH} p={[0, 0.42, 0.23]} s={[0.025, 0.025, 0.025]} sh={false} />
        <Bx m={M('#2e4a3a')} p={[-0.11, 0.61, -0.02]} s={[0.3, 0.05, 0.4]} r={[0, 0.3, 0]} />
        <Bx m={M('#c9a24a')} p={[-0.11, 0.64, -0.02]} s={[0.26, 0.012, 0.36]} r={[0, 0.3, 0]} sh={false} />
        <Bx m={M('#7d8a7e')} g={CYLT} p={[0.17, 0.66, 0.08]} s={[0.055, 0.16, 0.055]} r={[Math.PI, 0, 0]} />
        <Tb a={[0.17, 0.72, 0.08]} b={[0.21, 0.94, 0.08]} r={0.008} m={M('#4a6a4e')} />
        {[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * Math.PI * 2;
          return <Bx key={i} m={M('#ffffff')} g={SPH} sh={false}
            p={[0.21 + Math.cos(a) * 0.045, 0.97, 0.08 + Math.sin(a) * 0.045]}
            s={[0.035, 0.018, 0.035]} />; })}
        <Bx m={M('#f2c46a')} g={SPH} p={[0.21, 0.98, 0.08]} s={[0.025, 0.02, 0.025]} sh={false} />
        <Bx m={M('#d4e2dc', 0.8)} g={CYL} p={[0.05, 0.65, -0.13]} s={[0.045, 0.13, 0.045]} sh={false} />
      </group>
      {/* wash basin stand re-hung in frame right (original at scaled x=1.32) —
          the washing rhyme, present at the end too */}
      <group position={[1.04, 0, -0.72]} rotation={[0, 0.25, 0]}>
        {[-0.2, 0, 0.2].map((dx, i) =>
          <Tb key={dx} a={[dx, 0, i === 1 ? -0.16 : 0.13]} b={[dx * 0.55, 0.58, 0]} r={0.017} m={M('#2b2b2e')} />)}
        <Bx m={M('#f2efe6')} g={CYLT} p={[0, 0.62, 0]} s={[0.3, 0.15, 0.3]} r={[Math.PI, 0, 0]} />
        <Bx m={M('#f2efe6')} g={TOR} p={[0, 0.695, 0]} s={[0.3, 0.3, 0.35]} r={[Math.PI / 2, 0, 0]} sh={false} />
        <Bx m={M('#d4e2dc', 0.9)} g={CIRC} p={[0, 0.688, 0]} s={[0.26, 0.26, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
        <Bx m={M('#ede6d6')} p={[0.3, 0.47, 0.08]} s={[0.05, 0.3, 0.2]} />
        <Bx m={M('#8aa0b4')} p={[0.3, 0.36, 0.08]} s={[0.055, 0.045, 0.2]} sh={false} />
      </group>
      {/* worn rug + fallen calendar pages: fills the empty foreground floor.
          Low contrast so the caption (CAP_Y 0.76) stays readable over it. */}
      <Bx m={M('#6e7c70')} p={[0, 0.006, 1.05]} s={[1.6, 0.012, 2.3]} sh={false} />
      {[-0.72, 0.72].map((dx) =>
        <Bx key={dx} m={M('#a8b2a8')} p={[dx, 0.013, 1.05]} s={[0.06, 0.006, 2.14]} sh={false} />)}
      <Bx m={M('#a8b2a8')} p={[0, 0.013, 2.08]} s={[1.5, 0.006, 0.06]} sh={false} />
      <group position={[-0.62, 0.016, 1.5]} rotation={[0, 0.45, 0]}>
        <Bx m={M('#eef0ea')} p={[0, 0, 0]} s={[0.34, 0.008, 0.46]} sh={false} />
        <Bx m={M('#9aa39c')} p={[0, 0.006, -0.1]} s={[0.22, 0.004, 0.05]} sh={false} />
        <Bx m={M('#9aa39c')} p={[0, 0.006, 0.05]} s={[0.18, 0.004, 0.04]} sh={false} />
      </group>
      <Bx m={M('#e4e8e2')} p={[0.66, 0.016, 1.32]} s={[0.32, 0.008, 0.44]} r={[0, -0.35, 0]} sh={false} />
      <Bx m={M('#9aa39c')} p={[0.66, 0.022, 1.26]} s={[0.2, 0.004, 0.05]} r={[0, -0.35, 0]} sh={false} />
    </>}
    {bi === 13 && <>
      {Array.from({length: 22}, (_, i) => { const u = ((lf * 0.012 + i / 22) % 1);
        return <Bx key={`germ${i}`} m={M(i % 3 ? '#7ee08a' : '#ffd76a', 1.2)} g={SPH} sh={false}
          p={[Math.sin(i * 2.4) * 0.28 * u, 1.05 + u * 0.95, -0.35 + Math.cos(i * 1.7) * 0.12]}
          s={[0.022 + u * 0.02, 0.022 + u * 0.02, 0.022]} />; })}
      <SignBoard p={[-0.55, 0.5, 0.78]} w={0.72} h={0.26} bg="#22332b" fg="#f4f1e6" border="#e9b64a"
        lines={[{t: 'PASTEUR', font: 'sans', size: 1.1}]} />
      <SignBoard p={[0.55, 0.5, 0.78]} w={0.72} h={0.26} bg="#22332b" fg="#f4f1e6" border="#7ee08a"
        lines={[{t: 'LISTER', font: 'sans', size: 1.1}]} />
      {/* NO overlay board: the set_d chalkboard (title + chalk germs) is the only
          board. Beam/frieze closes the blue strip above the scaled wall top. */}
      <Bx m={M('#5c4630')} p={[0, 3.12, -1.64]} s={[3.6, 0.32, 0.08]} sh={false} />
      <Bx m={M('#8a7a5c')} p={[0, 2.94, -1.63]} s={[3.6, 0.06, 0.1]} sh={false} />
      {/* two-tier bottle rack on the bare wall left of the board
          (original shelves sit on the left wall at scaled x=-2.60) */}
      {[1.3, 1.78].map((sy) => <group key={sy} position={[-0.84, sy, -1.56]}>
        <Bx m={M('#5c4630')} p={[0, 0, 0]} s={[0.38, 0.045, 0.22]} />
        {[-0.14, 0.14].map((dx) =>
          <Bx key={dx} m={M('#4a3a28')} p={[dx, -0.07, -0.04]} s={[0.04, 0.1, 0.14]} sh={false} />)}
        {[{dx: -0.12, h: 0.3, c: '#2e6a5c'}, {dx: 0, h: 0.24, c: '#b45a2a'}, {dx: 0.12, h: 0.34, c: '#2a5a8a'}]
          .map(({dx, h, c}) => <group key={dx} position={[dx, 0.02, 0]}>
            <Bx m={M(c, 0.7)} g={CYL} p={[0, h / 2, 0]} s={[0.045, h, 0.045]} sh={false} />
            <Bx m={M(c, 0.7)} g={CYL} p={[0, h + 0.035, 0]} s={[0.017, 0.07, 0.017]} sh={false} />
            <Bx m={M('#c8a878')} g={CYL} p={[0, h + 0.08, 0]} s={[0.02, 0.03, 0.02]} sh={false} />
            <Bx m={M('#f4ecd6')} p={[0, h * 0.48, 0.046]} s={[0.06, 0.09, 0.01]} sh={false} />
          </group>)}
      </group>)}
      {/* pendant lamp, top-left foreground corner */}
      <Tb a={[-0.94, 3.3, 0.4]} b={[-0.94, 2.58, 0.4]} r={0.01} m={M('#2b2b2e')} />
      <Bx m={M('#2e6a5c')} g={CYLT} p={[-0.94, 2.5, 0.4]} s={[0.2, 0.18, 0.2]} />
      <Bx m={M('#ffd98a', 1.2)} g={SPH} p={[-0.94, 2.4, 0.4]} s={[0.05, 0.06, 0.05]} sh={false} />
      {/* drawer strip + knobs on the plain bench front */}
      <Bx m={M('#6e5438')} p={[0.11, 0.65, -0.185]} s={[2.5, 0.13, 0.04]} sh={false} />
      {[-0.74, -0.19, 0.36, 0.91].map((dx) => <group key={dx}>
        <Bx m={M('#5c4630')} p={[dx + 0.27, 0.65, -0.16]} s={[0.025, 0.13, 0.02]} sh={false} />
        <Bx m={M('#b08d3e', 0.9)} g={SPH} p={[dx, 0.65, -0.155]} s={[0.026, 0.026, 0.026]} sh={false} />
      </group>)}
      {/* Lister tray table re-hung in frame right (original corner at scaled
          x=2.11): carbolic spray + clean instrument tray, no text to crop */}
      <group position={[1.02, 0, 0.28]} rotation={[0, -0.3, 0]}>
        <Bx m={M('#e8ecec')} p={[0, 0.66, 0]} s={[0.62, 0.05, 0.44]} />
        {[-0.26, 0.26].map((dx) => [-0.17, 0.17].map((dz) =>
          <Bx key={`${dx}_${dz}`} m={M('#2b2b2e')} g={CYL} p={[dx, 0.32, dz]} s={[0.022, 0.64, 0.022]} />))}
        <group position={[-0.17, 0.69, -0.08]}>
          <Bx m={M('#b08d3e', 0.9)} g={CYL} p={[0, 0.15, 0]} s={[0.095, 0.3, 0.095]} />
          <Bx m={M('#b08d3e', 0.9)} g={CYL} p={[0, 0.34, 0]} s={[0.035, 0.09, 0.035]} sh={false} />
          <Tb a={[0, 0.38, 0]} b={[0.26, 0.48, 0.05]} r={0.016} m={M('#b08d3e', 0.9)} />
          <Bx m={M('#f4ecd6')} p={[0, 0.15, 0.096]} s={[0.13, 0.09, 0.01]} sh={false} />
          {[0, 1, 2, 3, 4].map((i) =>
            <Bx key={i} m={M('#dff2ee')} g={SPH} sh={false}
              p={[0.3 + (i % 3) * 0.07, 0.48 - Math.floor(i / 3) * 0.1 - (i % 3) * 0.02, 0.05]}
              s={[0.02, 0.02, 0.02]} />)}
        </group>
        <group position={[0.14, 0.7, 0.1]} rotation={[0, 0.15, 0]}>
          <Bx m={M('#c8ccd4')} p={[0, 0, 0]} s={[0.34, 0.03, 0.26]} />
          <Bx m={M('#eef2f2')} p={[0, 0.02, 0]} s={[0.3, 0.012, 0.22]} sh={false} />
          {[-0.07, 0, 0.07].map((dz, i) =>
            <Bx key={dz} m={M('#d8dde4', 0.9)} p={[0.02, 0.035, dz]} s={[0.2, 0.01, 0.028]}
              r={[0, i * 0.12 - 0.1, 0]} sh={false} />)}
        </group>
      </group>
      {/* flask crate, low foreground left (original at scaled x=-1.89) */}
      <group position={[-0.98, 0, 1.18]} rotation={[0, 0.4, 0]}>
        <Bx m={M('#9a7a52')} p={[0, 0.19, 0]} s={[0.62, 0.38, 0.46]} />
        {[0.1, 0.24, 0.36].map((y) =>
          <Bx key={y} m={M('#7a5e3c')} p={[0, y, 0.24]} s={[0.64, 0.06, 0.03]} sh={false} />)}
        <Bx m={M('#d8ecec', 0.9)} g={SPH} p={[-0.14, 0.48, 0]} s={[0.13, 0.14, 0.13]} sh={false} />
        <Bx m={M('#e8b45a', 0.8)} g={SPH} p={[-0.14, 0.44, 0]} s={[0.11, 0.09, 0.11]} sh={false} />
        <Bx m={M('#d8ecec', 0.9)} g={CYL} p={[-0.14, 0.66, 0]} s={[0.035, 0.16, 0.035]} sh={false} />
        <Bx m={M('#c8a878')} g={CYL} p={[-0.14, 0.76, 0]} s={[0.04, 0.04, 0.04]} sh={false} />
        <Bx m={M('#d8ecec', 0.9)} g={SPH} p={[0.16, 0.45, 0.06]} s={[0.1, 0.11, 0.1]} sh={false} />
        <Bx m={M('#a8d8b8', 0.8)} g={SPH} p={[0.16, 0.42, 0.06]} s={[0.085, 0.07, 0.085]} sh={false} />
        <Tb a={[0.16, 0.54, 0.06]} b={[0.3, 0.68, 0.06]} r={0.024} m={M('#d8ecec', 0.9)} />
        <Tb a={[0.3, 0.68, 0.06]} b={[0.38, 0.58, 0.06]} r={0.02} m={M('#d8ecec', 0.9)} />
      </group>
      {/* lab rug: kills the peach apron foreground, caption-safe contrast */}
      <Bx m={M('#3f5a4c')} p={[0.1, 0.006, 1.0]} s={[1.7, 0.012, 2.2]} sh={false} />
      {[-0.65, 0.85].map((dx) =>
        <Bx key={dx} m={M('#c9b48a')} p={[dx, 0.013, 1.0]} s={[0.05, 0.006, 2.04]} sh={false} />)}
      <Bx m={M('#c9b48a')} p={[0.1, 0.013, 1.98]} s={[1.56, 0.006, 0.05]} sh={false} />
    </>}
    {/* ---- gate beat: stone-cover cut plaque, complete plaque centre-frame ---- */}
    {bi === 10 && <>
      <Bx m={M('#b9ab8e')} p={[1.73, 1.06, 2.26]} s={[1.78, 0.5, 0.08]} sh={false} />
      <Bx m={M('#a99e86')} p={[1.73, 1.34, 2.26]} s={[1.86, 0.07, 0.1]} sh={false} />
      <SignBoard posts p={[-0.05, 1.68, 0.35]} w={1.12} h={0.38} bg="#c9a85a" fg="#3a2e1c" border="#6e5426"
        frame="#6e5426" lines={[{t: 'MATERNITY CLINIC', font: 'sans', size: 1.05}]} />
      <Corner x={-1.45} kind="crate" /><Corner x={1.45} kind="bucket" />
    </>}
    {/* ---- modern hero: mother+baby in frame, floor-standing title plaque ---- */}
    {bi === 14 && <>
      <SignBoard p={[0, 1.92, -1.9]} w={1.35} h={0.36} bg="#f7f1de" fg={INK} border="#0e7c86"
        lines={[{t: 'IGNAZ SEMMELWEIS · 1818–1865', font: 'sans', size: 0.9}]} />
      <group position={[-0.95,0,1.45]} scale={0.95}><Cradle x={0} z={0} /></group>{/* baby payoff foreground-left of plaque */}
      {lf >= 50 && <group position={[0.74, 0.92, 1.42]} rotation={[0, -0.2, 0.15]}>{/* mother holding baby, alive */}
        <Bx m={M('#fbf2dc')} g={SPH} p={[0, 0, 0]} s={[0.21, 0.14, 0.15]} />
        <Bx m={M('#f2c6a0')} g={SPH} p={[-0.14, 0.1, 0.06]} s={[0.08, 0.075, 0.075]} sh={false} />
        <Bx m={M('#e8a8c0')} p={[0, -0.06, 0.13]} s={[0.32, 0.05, 0.04]} sh={false} /></group>}
      
      {lf < 58 && <Splash f={lf} x={0} z={0.5} y={0.92} />}
      <Corner x={-0.85} kind="plant" /><Corner x={0.85} kind="flowers" />
      {titleIn > 0.01 && <group position={[0, -0.6 + titleIn * 0.6, 1.95]}>
        {[-0.52, 0.52].map((dx) => <Bx key={dx} m={M('#0b3a44')} p={[dx, 0.13, -0.04]} s={[0.07, 0.28, 0.07]} />)}
        <SignBoard p={[0, 0.3, 0]} w={1.18} h={0.54} bg="#0b3a44" fg="#ffffff" border="#e86a5a"
          frame="#082830" lines={[{t: 'TRUTH CAN WAIT.', font: 'sans', size: 1.12},
            {t: 'MOTHERS CANNOT.', font: 'sans', size: 1.12, color: '#ffe9b8'}]} />
      </group>}
    </>}
    {/* ---- hero boards kept from v2 (they passed) ---- */}
    {bi === 0 && <SignBoard posts p={[-0.05, 1.95, -2.2]} w={1.3} h={1.05} bg="#f4e8c8" fg={INK} border="#b2391f"
      lines={[{t: 'DOCTORS’ WARD', size: 0.6}, {t: '18 / 100', font: 'sans', size: 1.55, color: '#b2391f'}]} />}
    {bi === 1 && <ViennaSign p={[0, 2.05, -2.55]} s={0.82} />}
    {bi === 2 && <SignBoard posts p={[-0.05, 1.95, -2.2]} w={1.3} h={1.05} bg="#fbf3e0" fg={INK} border="#2e5a4a"
      lines={[{t: 'MIDWIVES’ WARD', size: 0.6}, {t: '2 / 100', font: 'sans', size: 1.55, color: '#2e5a4a'}]} />}
    {bi === 7 && <WashHandsSign p={[0.05, 1.95, -1.15]} s={1.05} />}
    {bi === 10 && <SignBoard p={[0.05, 2.3, -0.55]} w={1.2} h={0.7} bg="#d8cdb4" fg="#3a3226" border="#8a7a5a"
      lines={[{t: '1849', font: 'sans', size: 1.5}, {t: 'VIENNA', size: 0.65, color: '#5a4a3a'}]} />}
  </>;
};
export const SetAfter: React.FC<any> = () => null;
