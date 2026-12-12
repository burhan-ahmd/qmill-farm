# Eratosthenes cast — REAL 3D, bean-head ink style (Agent 2/6)

`characters3d.ts` — 12 characters, **asal 3D geometry, flat card bilkul nahi**.
Maujooda pehchan barkarar: bean/gol sar (head H/W ~0.94, adults ~3.5 head-heights),
plum ink outline `#241726`, painted rang — lekin har cheez 3D hai: sphere-ish bean
sar + jabda/gaal, 3D naak/aankhein (safed + putli + chamak)/bhavein/munh/kaan,
dhad, baazu (upper/forearm/haath + ungliyan), taangein (thigh/shin), paon + sandals
(sole + straps), kapde 3D (lathe chiton/robe layers, diagonal sash jo peeche bhi
ghoomta hai, belt, gale/kinare ki trim, chaaron taraf fold strips, flared sleeves),
baal/daarhi 3D masses. Camera wide/close/orbit — har angle se sahi.

- **Ink outline**: inverted hull (BackSide, scaled) har mesh par, plum `#241726`.
- **Painted two-tone**: `MeshToonMaterial` + 3-step gradient map (DataTexture —
  document/canvas use nahi hota, headless chalta hai).
- **Contact shadow** blob har character ke neeche (bob ke saath scale hota hai).
- **Deterministic**: seeded rng, `update(frame, u, walking)` pure function hai.
- Origin soles par, ground `y=0`, character `+Z` ki taraf dekhta hai (yaw 0 par).

## API (scene ke liye)

```ts
import { buildCast, STATIONS } from "./characters3d";
const { root, hero, scribe, update } = buildCast();
scene.add(root);            // baqi cast apni stations par khada hai
scene.add(hero, scribe);    // hero/scribe root mein NAHI — scene position/rotate kare
// har frame:
hero.position.set(x, 0, z); hero.rotation.y = yaw;
scribe.position.set(x2, 0, z2); scribe.rotation.y = yaw2;
update(frame, u, walking);  // frame = 30fps frame number, u = story progress 0..1,
                            // walking = hero/scribe chal rahe hain ya nahi
```

Stations (shared layout): `STATIONS = { library: 0, obeliskPlaza: 16,
desertCaravan: 32, syeneWell: 48, earthGlobe: 64 }` (world x).
Hero default `(0,0,0)`, scribe `(0.95, 0, 0.15)` — scene inhein stations se guzare.
Har group ka `name` = character id, `userData = { id, name, height }`.

## Cast — har character EXTREMELY unique (chehra, baal, kapde, qad, rang sab alag)

| id | kaun / station | qad/build | chehra/baal | kapde (rang) | pehchan (prop) |
|---|---|---|---|---|---|
| `eratosthenes` | **hero**, boorha Greek scholar, safar karta hai | 1.68, jhuka hua | ganja sar, safed side-baal, lambi nok-daar safed daarhi, hook naak, ghani safed bhavein | gehra neela robe, sunehri trim, teal sash | scroll + khula hua hissa, ishara wali ungli |
| `scribe` | young scribe larka, hero ke saath | 1.30, chhota qad | gol sar, kaale ghungrale baal (curl cluster), badi aankhein, freckles | peela chiton (ghutno se upar), laal belt | wax tablet + qalam/stylus |
| `librarian` | librarian aurat, Library x=0 | 1.79, oonchi patli | lambe kaale-bhoore baal peeche tak, baalon mein sunehra band + jewel, sunehre jhumke | baingani robe, sunehra sash | god mein 3 scrolls |
| `camelDriver` | camel driver, caravan x=32 | 1.87, sab se lamba dubla | pagri (cream/narangi lapet + latka hua kapda), chhoti kaali daarhi, lambi naak | bhoora libaas, laal sash, pajama | lambi lathi + lauki/gourd |
| `wellKeeper` | Syene well-keeper, x=48 | 1.72, mazboot chauda jism | ganja chamakta sar, chaudi naak, ghani bhavein, moonchh | safed dhoti-jaisa libaas, nanga seena, teal sash, sunehra baazu-band | mitti ka ghara (paani samet) |
| `bazaarWali`→`bazaarWoman` | bazaar wali aurat, plaza x=16 | 1.62, bhara jism | ooncha jooda, laal scarf band, sunehre baale, gaal par til | sabz-teal dress, narangi shawl-sash | phalon ki tokri (seb/narangi/angoor) |
| `philosopher` | BG boorha Greek, Library | 1.58, sab se zyada jhuka | ganja + grey fringe, chaukor grey daarhi | cream robe, bhoora sash | mudi hui chhari |
| `guard` | BG Egyptian guard, plaza | 1.82, seedha mazboot | munda sar, sunehra circlet + chauda sunehra collar | safed pleated kilt, nanga seena, neela sash | neza + gol dhaal |
| `waterWoman` | BG paani wali aurat, plaza | 1.66, patli | sabz sar-kapda, lambi guthli choti peeche | eent-laal dress, sabz sash | kandhe par ghara/amphora |
| `merchant` | BG saudagar, caravan | 1.57, sab se mota, bada pait | chhoti sabz pagri + sunehra pin, moonchh | maroon robe, sunehra sash | sikkon ki thaili + peeche bori |
| `syeneChild` | BG Syene bacha, well | 1.16, sab se chhota | kaale chhote baal + cowlick, sab se badi aankhein, gehra rang | safed chhota kurta, laal sash | baalti, machhli ki dum bahar |
| `astronomer` | BG boorhi astronomer aurat, globe x=64 | 1.55, halki jhuki | grey jooda, indigo odhni peeche | indigo dress sunehre sitaron wali, baingani sash | sunehra astrolabe ring |

Station placement (root ke andar): librarian `(-1.15, z1.0)`, philosopher `(1.7, z0.55)` ·
bazaarWoman `(14.5, z1.5)`, waterWoman `(16.3, z2.1)`, guard `(17.9, z0.7)` ·
merchant `(30.3, z1.8)`, camelDriver `(32.9, z1.0)` · syeneChild `(46.8, z1.9)`,
wellKeeper `(48.9, z1.1)` · astronomer `(64.9, z1.2)`. Scene chahe to reposition kar sakta hai.

## Har character ki unique ACTIVITY (koi khada frozen nahi)

Activity loops musalsal chalte hain; u-window reactions un ke upar blend hote hain.
Is ke ilawa sab mein: saans (seena phoolna), idle sway, sar ghumana, blink
(har ek ka apna period/offset), baazuon ki halki harkat — kuch bhi 0.5s se zyada frozen nahi.

| id | activity loop | reaction (u window) |
|---|---|---|
| eratosthenes | **scroll parhna + naapna**: sar scroll par jhuka, ungli satron par phirti hai, phir naap ka ishara karke sar uthata hai | u .06–.24 samjhana (khula haath) · **.30–.46 saaye ki taraf ishara**, sar neeche · **.84–1 globe ki taraf ishara**, baazu buland |
| scribe | **likhna**: qalam tablet par musalsal chalta hai (scribble), kabhi sar utha kar hero ko sunta hai | .32–.48 aur .70–.86 tez likhai · .47–.53 hairat ki uchhal · aakhir mein globe ki taraf dekhna |
| librarian | **scrolls sambhalna**: god mein tartib dena, kabhi shelf ki taraf haath badhana | .02–.16 sar jhukana + scrolls aage badhana |
| camelDriver | **oont ki rassi kheenchna**: peeche jhuk kar zor lagana, qadam jamana, lathi thapthapana | .46–.60 lathi buland karke salaam |
| wellKeeper | **paani bharna**: jhukna, ghara uthana, rassi baari baari kheenchna, ghutne modna | .66–.80 kuan ki taraf ishara, ghara uthaye |
| bazaarWoman | **bechna**: haath se graahak bulana, phal dikhana, tokri uthana, idhar udhar dekhna | .24–.38 haath hila kar bulana |
| philosopher | sochna/baat cheet: daarhi par haath pherna, sar hilana | .05–.18 jhuk kar salaam |
| guard | pehra: jagah par march, neza thapthapana, nazar idhar udhar | .26–.40 salute |
| waterWoman | ghara kandhe par uthaye tawazun se chalna (qadam + azaad baazu jhoolna) | .30–.44 sar jhukana |
| merchant | sikke ginna: ungliyon par hisaab, thaili ki taraf jhukna, pait hilna | .50–.64 taali bajana |
| syeneChild | khelna: baalti jhulana, uchhalna | .68–.82 dono haath utha kar uchhalna |
| astronomer | aasmaan naapna: astrolabe uthana, ungli se sitaron ka naqsha banana | .84–1 globe/aasmaan ki taraf ishara |

**Walk cycle** (`walking=true`, sirf hero+scribe): taangein swing + ghutne modna,
baazu counter-swing (prop wala baazu sambhala rehta hai), bob, aage jhukao;
scribe ke qadam tez + zyada uchhal, hero ke sust + jhuke hue.

## Headless test (2026-12-12, tsx, koi canvas mock nahi laga)

`buildCast()` + `update()` sweep (frame 0–900, u 0–1, walking on/off): **throw nahi**,
NaN nahi, deterministic (same inputs → same pose), idle mein 0.5s ke andar har
character harkat karta hai. Mesh count: **2258 total** (root 1814 + hero/scribe),
jin mein **1123 ink hulls**; ~346k triangles. `tsc --strict` saaf.

## UPDATE 2026-12-12 — 2D flat style (Ustad Ji reference screenshots)
Characters ab 2D flat hain 3D world ke andar: bara gol safed chehra, moti
kaali outline, simple expressions, flat costume torso, patli kaali stick
baazu/taangein, unique costume+accessories har character ke (laurel+daarhi,
curls, sunehri band, pagri, helmet, scarf, veil...). Files: char2d-core.ts
(flat shapes/face/stick limbs), char2d-main.ts + char2d-bg.ts (12 costumes),
char2d-props.ts (12 flat props), char2d-anim.ts (activities/reactions 2D
plane mein), characters3d.ts assembly (API wahi buildCast). Scene har
character ko camera ki taraf billboard yaw karta hai.
