/*
 * Uitbreiding voor de tienvoudige vallei (oppervlakte ×10, elke as ×√10).
 *
 * Wegen, zones, velden, verharding en paden staan in oude vallei-coördinaten
 * (4800 × 3600) en worden door scaleWorld met WORLD_SCALE vermenigvuldigd.
 * Gebouwen en bewoners krijgen hun anker ook in die basiscoördinaten; hun
 * lokale maten (breedte, hoogte, meubels) blijven in eindbeeldpunten staan,
 * zodat de nieuwe kernen even fijn aanvoelen als de oude dorpen.
 *
 * Drie nieuwe kernen:
 *   - Heuvelkling: klein heuveldorp aan een landweg boven de stad.
 *   - Appeldorp: fruitdorp in het zuidwesten met plein, appelvijver en kwekerij.
 *   - Duinstad Zonnekust: stad aan zee met stadhuisplein, woonblokken,
 *     Duinpark en strandpromenade.
 */

export const S_EXP = Math.sqrt(10);
const S = S_EXP;
// Eindbeeldpunt -> basiscoördinaat, voor losse props en bewoners.
const P = (finalPx) => finalPx / S;

/* ------------------------------------------------------------------ */
/*  Wegen en verkeerslussen                                            */
/* ------------------------------------------------------------------ */

export const expansionRoads = [
  // Heuvelkling: landweg vanaf de noordelijke hoofdweg naar het heuveldorp
  { id: 'KL', a: [800, 480], b: [1500, 480], w: 116, sidewalk: true, trimA: 22, trimB: 66 },
  { id: 'KLV', a: [1500, 480], b: [1500, 600], w: 116, sidewalk: true, trimA: 66, trimB: 66 },

  // Appeldorp: dorpsstraten rond het plein, aangesloten op de oude wegen
  { id: 'AP1', a: [700, 2200], b: [700, 3220], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'AP2', a: [240, 2860], b: [700, 2860], w: 108, sidewalk: true, trimA: 48, trimB: 66 },
  { id: 'AP3', a: [240, 2860], b: [240, 3220], w: 108, sidewalk: true, trimA: 48, trimB: 48 },
  { id: 'AP4', a: [240, 3220], b: [1500, 3220], w: 116, sidewalk: true, trimA: 48, trimB: 66 },

  // Duinstad Zonnekust: stadsgrid tussen de kustweg en de strandpromenade
  { id: 'ZK1', a: [4140, 2380], b: [4140, 2780], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'ZK2', a: [4140, 2380], b: [4500, 2380], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'ZK3', a: [4140, 2780], b: [4500, 2780], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'ZK4', a: [4320, 1900], b: [4320, 2780], w: 116, sidewalk: true, trimA: 66, trimB: 66 }
];

export const expansionLoops = [
  { id: 'appel', x0: 264, y0: 2884, x1: 676, y1: 3196, r: 38, seed: [420, 3196], count: 4, kinds: ['van', 'hatch', 'car', 'pickup'] },
  { id: 'duinstad', x0: 4164, y0: 2404, x1: 4476, y1: 2756, r: 38, seed: [4300, 2756], count: 5, kinds: ['car', 'hatch', 'van', 'car', 'pickup'] }
];

/* ------------------------------------------------------------------ */
/*  Water, verharding, paden en velden                                 */
/* ------------------------------------------------------------------ */

export const expansionWater = [
  { id: 'appelvijver', kind: 'ellipse', x: 590, y: 3010, rx: 44, ry: 27 },
  { id: 'duinvijver', kind: 'ellipse', x: 4449, y: 2248, rx: 24, ry: 16 }
];

export const expansionPaved = [
  { id: 'heuvelplein', type: 'plaza', x: 1012, y: 356, w: 114, h: 86, r: 12, motif: [1069, 419], motifStyle: 'peak' },
  { id: 'dorpsplein', type: 'plaza', x: 398, y: 2950, w: 140, h: 94, r: 14, motif: [468, 3003], motifStyle: 'apple' },
  { id: 'stadhuisplein', type: 'plaza', x: 4040, y: 1970, w: 260, h: 390, r: 16, motif: [4165, 2157], motifStyle: 'crown' },
  { id: 'strandpromenade', type: 'plaza', x: 4020, y: 2800, w: 465, h: 125, r: 14, motif: [4252, 2862], motifStyle: 'wave' },
  { id: 'duinpark', type: 'plaza', x: 4386, y: 2132, w: 54, h: 64, r: 12, motif: [4413, 2164], motifStyle: 'shell' }
];

export const expansionPaths = [
  // Dorpslaantje van het plein naar de appelvijver in Appeldorp
  { pts: [[468, 3044], [468, 3072], [504, 3088], [560, 3092], [620, 3086], [662, 3068]], w: 28 },
  // Kustpad van de promenade naar de bestaande strandroute
  { pts: [[4330, 2925], [4330, 2998], [4282, 3070], [4196, 3148]], w: 32, stone: true },
  // Duinpark: kruisende grindpaadjes naar het centrale pleintje
  { pts: [[4413, 1952], [4413, 2030], [4413, 2132]], w: 26 },
  { pts: [[4413, 2196], [4413, 2280], [4413, 2344]], w: 26 },
  { pts: [[4336, 2164], [4392, 2164]], w: 26 },
  { pts: [[4434, 2164], [4488, 2164]], w: 26 }
];

export const expansionFields = [
  { type: 'veggie', x: 98, y: 2928, w: 96, h: 108, r: 10 }
];

/* ------------------------------------------------------------------ */
/*  Zones, borden en bewoners                                          */
/* ------------------------------------------------------------------ */

export const expansionZones = [
  { id: 'heuvelkling', name: 'Heuvelkling', x0: 700, y0: 280, x1: 1500, y1: 560 },
  { id: 'appeldorp', name: 'Appeldorp', x0: 0, y0: 2790, x1: 740, y1: 3600 },
  { id: 'orchard', name: 'Boomgaard Zoet & Zuur', x0: 740, y0: 2790, x1: 1560, y1: 3600 },
  { id: 'duinstad', name: 'Duinstad Zonnekust', x0: 3990, y0: 1850, x1: 4800, y1: 3000 }
];

export const expansionSigns = [
  { x: 818, y: 512, label: 'Heuvelkling', title: 'Heuvelkling', text: 'Een knus heuveldorp met een groen plein, een bakkertje en uitzicht over de vallei. Rij rustig door de smalle dorpsstraat.' },
  { x: 726, y: 2776, label: 'Appeldorp', title: 'Appeldorp', text: 'Fruitdorp aan de rand van de boomgaard. Het dorpsplein, de appelvijver en de kwekerij liggen achter de eerste huizenrij.' },
  { x: 3994, y: 1950, label: 'Duinstad', title: 'Duinstad Zonnekust', text: 'De stad aan zee: stadhuisplein, winkels, het groene Duinpark en de strandpromenade met uitzicht op de baai.' }
];

/* ------------------------------------------------------------------ */
/*  Gebouwen                                                           */
/* ------------------------------------------------------------------ */

const HOUSE_STYLES = [
  { roof: '#d26a4e', roof2: '#ad523b', wall: '#fbf0db', accent: '#f1b24a' },
  { roof: '#4f7fa8', roof2: '#3b6488', wall: '#f6e8cf', accent: '#ffd166' },
  { roof: '#6b9160', roof2: '#52774b', wall: '#f8eedf', accent: '#e98a4a' },
  { roof: '#d79a45', roof2: '#b17a30', wall: '#fbf0db', accent: '#4f9b95' },
  { roof: '#7b659d', roof2: '#5e4b7d', wall: '#f8eedf', accent: '#f2b33d' },
  { roof: '#c95d73', roof2: '#a1465a', wall: '#fff1e3', accent: '#ffd166' },
  { roof: '#3f8f8c', roof2: '#2f6f6c', wall: '#f7ead2', accent: '#ff8a5b' }
];

// cxBase en yBase staan in basiscoördinaten; w en h in eindbeeldpunten.
function houseB(id, name, cxBase, yBase, w, h, style, extra = {}) {
  const st = HOUSE_STYLES[style % HOUSE_STYLES.length];
  return { id, kind: 'house', name, x: cxBase - w / (2 * S), y: yBase, w, h, ...st, windowGlow: true, ...extra };
}

function shopB(id, name, kind, icon, awning, roof, roof2, cxBase, yBase, w, h, extra = {}) {
  return {
    id, kind, name, x: cxBase - w / (2 * S), y: yBase, w, h,
    roof, roof2, wall: '#fff2dd', accent: awning[0], awning, icon, windowGlow: true, ...extra
  };
}

const expansionBuildingList = [];

/* --- Heuvelkling: huizenrijen rond een groen plein en een dorpscafé --- */
// Voorste rij langs de landweg, met een open doorgang naar het plein.
const hkFront = [
  ['hk1', 'Huis aan de Landweg', 850, 421, 112, 86, 0],
  ['hk2', 'Het Blauwe Dak', 908, 419, 104, 88, 1],
  ['hk3', 'Klimopzicht', 966, 421, 108, 86, 2],
  ['hk4', 'Het Zonneklokje', 1146, 421, 108, 86, 3],
  ['hk5', 'Heuvelrust', 1204, 419, 104, 88, 4],
  ['hk6', 'De Kleine Klimmer', 1264, 422, 110, 84, 5]
];
for (const [id, name, cx, y, w, h, st] of hkFront) expansionBuildingList.push(houseB(id, name, cx, y, w, h, st));

const hkMiddle = [
  ['hk7', 'Het Groene Hek', 860, 352, 108, 84, 6],
  ['hk8', 'Bakkershuis', 920, 350, 104, 86, 1],
  ['hk9', 'Uitzicht aan de Brink', 980, 353, 100, 82, 4],
  ['hk10', 'Het Late Licht', 1152, 352, 106, 84, 0],
  ['hk11', 'Klimop & Koffie', 1212, 351, 98, 86, 2]
];
for (const [id, name, cx, y, w, h, st] of hkMiddle) expansionBuildingList.push(houseB(id, name, cx, y, w, h, st));

const hkBack = [
  ['hk12', 'Onder de Sterren', 878, 298, 112, 86, 3],
  ['hk13', 'Het Koperen Dak', 944, 300, 104, 84, 5],
  ['hk14', 'Heuvelkling 14', 1010, 299, 110, 86, 1],
  ['hk15', 'De Notenboom', 1218, 300, 100, 84, 4]
];
for (const [id, name, cx, y, w, h, st] of hkBack) expansionBuildingList.push(houseB(id, name, cx, y, w, h, st));

const hkSouth = [
  ['hk16', 'Het Zuidelijke Uitzicht', 850, 506, 96, 68, 2],
  ['hk17', 'Klein Heuvelkling', 912, 507, 90, 66, 0],
  ['hk18', 'De Groene Deur', 974, 506, 94, 68, 6]
];
for (const [id, name, cx, y, w, h, st] of hkSouth) expansionBuildingList.push(houseB(id, name, cx, y, w, h, st));

expansionBuildingList.push(shopB(
  'cafeHeuvel', 'Café De Heuvelkling', 'shop', 'cup', ['#ff8a5b', '#fff4e2'],
  '#2f8a87', '#226c6a', 1069, 326, 124, 86, {
    blurb: 'Koffie met uitzicht op het hele dorp.'
  }
));

/* --- Appeldorp: dorpshuizen rond plein, appelvijver en kwekerij --- */
const apNorth = [
  ['ap1', 'Appelhof', 300, 2800, 112, 86, 0],
  ['ap2', 'Het Rode Schuurhuis', 356, 2801, 98, 84, 1],
  ['ap3', 'Zoete Appel', 412, 2799, 108, 88, 2],
  ['ap4', 'Boerderijtje aan de Dijk', 468, 2800, 104, 86, 3],
  ['ap5', 'Het Fruitmandje', 524, 2801, 110, 84, 4],
  ['ap6', 'Bloesemhof', 580, 2799, 96, 88, 5]
];
for (const [id, name, cx, y, w, h, st] of apNorth) expansionBuildingList.push(houseB(id, name, cx, y, w, h, st));

const apInnerNorth = [
  ['ap7', 'De Groene Ladder', 286, 2890, 104, 84, 6],
  ['ap8', 'Het Appelraam', 340, 2892, 108, 82, 0],
  ['ap9', 'Kwekerij Klein', 394, 2889, 100, 86, 2],
  ['ap10', 'De Zoete Hoek', 552, 2890, 106, 84, 3],
  ['ap11', 'Het Prieeltje', 606, 2892, 104, 82, 4],
  ['ap12', 'Boomgaardzicht', 660, 2889, 98, 86, 1]
];
for (const [id, name, cx, y, w, h, st] of apInnerNorth) expansionBuildingList.push(houseB(id, name, cx, y, w, h, st));

const apInnerSouth = [
  ['ap13', 'Het Zuidend', 290, 3142, 104, 84, 5],
  ['ap14', 'Appeldorp 14', 348, 3144, 108, 86, 6],
  ['ap15', 'De Kleine Boomgaard', 406, 3140, 96, 82, 0],
  ['ap16', 'Het Groene Hart', 464, 3146, 110, 86, 1],
  ['ap17', 'Vijverzicht', 522, 3142, 102, 84, 3]
];
for (const [id, name, cx, y, w, h, st] of apInnerSouth) expansionBuildingList.push(houseB(id, name, cx, y, w, h, st));

const apSouth = [
  ['ap18', 'Het Laatste Huis', 300, 3248, 100, 68, 2],
  ['ap19', 'Onder de Appelboom', 360, 3248, 104, 68, 4],
  ['ap20', 'De Groene Kikker', 420, 3248, 96, 68, 6]
];
for (const [id, name, cx, y, w, h, st] of apSouth) expansionBuildingList.push(houseB(id, name, cx, y, w, h, st));

expansionBuildingList.push(shopB(
  'cafeAppel', 'Café De Zoete Appel', 'shop', 'cup', ['#f2b33d', '#fff7e8'],
  '#c95d73', '#a1465a', 468, 2922, 136, 86, {
    blurb: 'Appeltaart, koffie en het dorpsplein op een steenworp afstand.'
  }
));

/* --- Duinstad Zonnekust ------------------------------------------- */
/*
 * Straten in eindbeeldpunten:
 *   ZK1 x=13091, ZK4 x=13662, KK x=14232 (noord-zuid)
 *   OK  y=6008, ZK2 y=7527, ZK3 y=8790 (oost-west)
 * Stadsblokken:
 *   A: x 13149..13603, y 7585..8732 (twee kolommen, stadstuin middenin)
 *   B: x 13720..14173, y 7585..8732 (twee kolommen woningen)
 *   Park: x 13720..14173, y 6066..7468 (Duinpark met vijver)
 *   Stadhuisplein: x 12775..13566, y 6230..7417
 */

// Stadhuis midden op het plein.
expansionBuildingList.push({
  id: 'stadhuis', kind: 'townhall', name: 'Stadhuis Duinstad',
  x: 4165 - 208 / (2 * S), y: 2004, w: 208, h: 138,
  roof: '#b8583f', roof2: '#934331', wall: '#f7e8cf', accent: '#f0c14b', windowGlow: true
});

// Stadsblok A (west): woningen, boetiek en een groene stadstuin.
const dsBlockA = [
  ['dsA1', 'Stadswoning 1', 13302, 7605, 124, 84, 0],
  ['dsA2', 'Stadswoning 2', 13450, 7605, 120, 86, 1],
  ['dsA4', 'Stadswoning 4', 13450, 7782, 118, 84, 2],
  ['dsA5', 'Stadswoning 5', 13302, 8360, 122, 86, 3],
  ['dsA6', 'Stadswoning 6', 13450, 8362, 124, 84, 4],
  ['dsA7', 'Stadswoning 7', 13302, 8512, 120, 84, 5],
  ['dsA8', 'Stadswoning 8', 13450, 8514, 122, 84, 6]
];
for (const [id, name, cx, y, w, h, st] of dsBlockA) {
  expansionBuildingList.push(houseB(id, name, P(cx), P(y), w, h, st));
}
expansionBuildingList.push(shopB(
  'dsBloemen', 'Bloemen & Zee', 'shop', 'flower', ['#f7b4c8', '#fff5f8'],
  '#cf5d80', '#aa4665', P(13302), P(7780), 124, 84, {
    blurb: 'Verse bloemen en zeemanscadeaus aan de stadstuin.'
  }
));

// Stadsblok B (oost): twee kolommen stadswoningen, met bakkerij op de hoek.
const dsBlockB = [
  ['dsB1', 13842, 7605, 126, 86, 5],
  ['dsB2', 14050, 7605, 122, 86, 6],
  ['dsB3', 13842, 7750, 124, 84, 0],
  ['dsB4', 14050, 7750, 122, 86, 1],
  ['dsB5', 13842, 8050, 124, 84, 2],
  ['dsB6', 14050, 8050, 124, 86, 3],
  ['dsB7', 13842, 8200, 122, 84, 4],
  ['dsB8', 14050, 8200, 126, 84, 5],
  ['dsB9', 13842, 8350, 124, 86, 6],
  ['dsB10', 14050, 8350, 122, 84, 0],
  ['dsB11', 13842, 8500, 124, 84, 1],
  ['dsB12', 14050, 8500, 126, 86, 2]
];
for (const [id, cx, y, w, h, st] of dsBlockB) {
  expansionBuildingList.push(houseB(id, `Duinwoning ${id.slice(3)}`, P(cx), P(y), w, h, st));
}
expansionBuildingList.push(shopB(
  'dsBakkerij', 'Bakkerij Duinzicht', 'shop', 'croissant', ['#ffd166', '#fff6e5'],
  '#e58a3d', '#c56e28', P(13842), P(7900), 128, 84, {
    blurb: 'Elke ochtend vers brood en duinbroodjes.'
  }
));

// Strandpromenade: winkels en huizen aan de zuidkant van de boulevard.
const dsPromenade = [
  ['dsStrandcafe', 'Strandcafé De Branding', 'shop', 'cup', ['#ff7b5a', '#fff4e2'], '#2f8a87', '#226c6a', 12920, 8870, 150, 86,
    { blurb: 'Koffie, appeltaart en zeezicht op de promenade.' }],
  ['dsIjs', 'Ijs & Zon', 'shop', 'icecream', ['#45b8bd', '#fff7ea'], '#2f9aa0', '#237c82', 13340, 8870, 142, 84,
    { blurb: 'Huisgemaakt ijs met de zonnigste bolletjes van de kust.' }],
  ['dsBoetiek', 'Strandboetiek De Zeeschelp', 'shop', 'flower', ['#8fb7e8', '#f7fbff'], '#4f7fa8', '#3b6488', 13660, 8870, 130, 84,
    { blurb: 'Zeemanssouvenirs, hoedjes en handdoeken voor op het strand.' }]
];
for (const [id, name, kind, icon, awning, roof, roof2, cx, y, w, h, extra] of dsPromenade) {
  expansionBuildingList.push(shopB(id, name, kind, icon, awning, roof, roof2, P(cx), P(y), w, h, extra));
}
expansionBuildingList.push(houseB('dsProm4', 'Promenadehuis', P(13910), P(8870), 130, 86, 6));
expansionBuildingList.push(houseB('dsProm5', 'Het Laatste Zonnetje', P(14090), P(8870), 118, 82, 3));

/* --- Regionale landmarks: kerken en museum met een verhoogde voorgevel. --- */
function landmarkB(id, name, kind, xFinal, yFinal, w, h, extra = {}) {
  return {
    id, kind, name, x: P(xFinal), y: P(yFinal), w, h,
    windowGlow: true, ...extra
  };
}

expansionBuildingList.push(landmarkB(
  'valleiKerk', 'Sint-Joriskerk', 'church', 3384, 2801, 168, 108, {
    roof: '#b8583f', roof2: '#934331', wall: '#f3e7d0', accent: '#e9b44c', icon: 'cross',
    roofStyle: 'gable', facadeRise: 40, brick: true, stoneTrim: true,
    blurb: 'De dorpskerk aan het Marktplein, met hoge spitsboogvensters en een roosvenster.'
  }
));
expansionBuildingList.push(landmarkB(
  'hkKerk', 'Heuvelklingse Kerk', 'church', 3474, 945, 160, 104, {
    roof: '#7b659d', roof2: '#5e4b7d', wall: '#efe2ca', accent: '#e9b44c', icon: 'cross',
    roofStyle: 'gable', facadeRise: 34, timberFrame: true, stoneTrim: true,
    blurb: 'Het witte kerkje boven het dorpsplein van Heuvelkling.'
  }
));
expansionBuildingList.push(landmarkB(
  'apKerk', 'Appeldorpse Kerk', 'church', 1850, 9963, 160, 104, {
    roof: '#c95d73', roof2: '#a1465a', wall: '#f7ead2', accent: '#e9b44c', icon: 'cross',
    roofStyle: 'cross', facadeRise: 34, brick: true, steppedGable: true, stoneTrim: true,
    blurb: 'Kerk met trapgevel aan de hoofdstraat van Appeldorp.'
  }
));
expansionBuildingList.push(landmarkB(
  'dsMuseum', 'Museum Duin & Zee', 'museum', 12637, 8700, 150, 96, {
    roof: '#4f6f8b', roof2: '#3a556e', wall: '#f2e7d4', accent: '#e9b44c', icon: 'museum',
    roofStyle: 'hip', facadeRise: 34, stoneTrim: true, brick: true,
    blurb: 'Klein museum aan de strandpromenade over het duinlandschap en de zee.'
  }
));

// Regionale gevels en daken: vakwerk in de heuvels en boomgaarddorpen,
// baksteen en trapgevels in Appeldorp, zeegevels en steenbanden in Duinstad.
const archHash = (id) => {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (Math.imul(h, 31) + id.charCodeAt(i)) >>> 0;
  return h;
};
for (const b of expansionBuildingList) {
  const hh = archHash(b.id);
  if (b.id.startsWith('hk') || b.id === 'cafeHeuvel') {
    if (b.kind === 'house') {
      if (hh % 2 === 0) { b.roofStyle = 'gable'; b.timberFrame = true; }
      if (hh % 3 === 0) b.stoneTrim = true;
      if (hh % 5 === 0) b.dormers = 1;
    }
  } else if (b.id.startsWith('ap') || b.id === 'cafeAppel') {
    if (b.kind === 'house') {
      if (hh % 3 === 0) { b.roofStyle = 'gable'; b.timberFrame = true; }
      else if (hh % 3 === 1) { b.roofStyle = 'gable'; b.steppedGable = true; b.brick = true; }
      else { b.brick = true; }
      if (hh % 4 === 0) b.stoneTrim = true;
    }
  } else if (b.id.startsWith('ds') || b.id === 'stadhuis') {
    if (b.kind === 'house') {
      if (hh % 2 === 0) {
        b.brick = true;
        if (hh % 4 === 0) b.stoneTrim = true;
      } else if (hh % 3 === 0) {
        b.roofStyle = 'gable';
        b.seasideGable = true;
      } else {
        b.stoneTrim = true;
      }
      if (hh % 7 === 0 && b.roofStyle !== 'flat') b.dormers = 1;
    } else if (b.kind === 'shop') {
      b.brick = b.brick ?? (hh % 2 === 0);
      if (hh % 3 === 0) { b.roofStyle = 'gable'; b.seasideGable = true; }
      if (hh % 4 === 0) b.stoneTrim = true;
    } else if (b.id === 'stadhuis') {
      b.stoneTrim = true;
    }
  }
}

export const expansionBuildings = expansionBuildingList;

/* ------------------------------------------------------------------ */
/*  Straatmeubilair (coördinaten in eindbeeldpunten)                   */
/* ------------------------------------------------------------------ */

const ep = (type, fx, fy, extra = {}, solid = null) => ({ type, x: P(fx), y: P(fy), extra, solid });
const circle = (r) => ({ r });
const rect = (w, h) => ({ w, h });

export const expansionProps = [
  /* --- Heuvelkling: dorpsplein tussen de huizen --- */
  ep('fountain', 3380, 1298, { r: 24, variant: 'peak' }, circle(25)),
  ep('statue', 3428, 1264, { r: 16, variant: 'peak' }, circle(17)),
  ep('table', 3250, 1242, { r: 14, parasol: '#ff7b5a', parasol2: '#fff4e2' }, circle(10)),
  ep('table', 3512, 1242, { r: 14, parasol: '#3ba7a3', parasol2: '#fff4e2' }, circle(10)),
  ep('bench', 3250, 1352, { angle: 0.1, color: '#c98d55' }, circle(9)),
  ep('bench', 3512, 1352, { angle: Math.PI - 0.1, color: '#c98d55' }, circle(9)),
  ep('flowerbed', 3292, 1168, { r: 17, colors: ['#ffd166', '#ff9aa8', '#fff2f0'] }),
  ep('flowerbed', 3468, 1168, { r: 17, colors: ['#f7b4c8', '#ffd166', '#8ecbff'] }),
  ep('bin', 3494, 1172, {}, circle(5)),

  /* --- Appeldorp: dorpsplein, appelvijver en kwekerij --- */
  ep('fountain', 1480, 9474, { r: 27, variant: 'apple' }, circle(28)),
  ep('statue', 1417, 9477, { r: 16, variant: 'apple' }, circle(17)),
  ep('table', 1325, 9422, { r: 14, parasol: '#ffd166', parasol2: '#fff4e2' }, circle(10)),
  ep('table', 1635, 9422, { r: 14, parasol: '#ff8a5b', parasol2: '#fff4e2' }, circle(10)),
  ep('bench', 1325, 9555, { angle: 0.08, color: '#c98d55' }, circle(9)),
  ep('bench', 1635, 9555, { angle: Math.PI - 0.08, color: '#c98d55' }, circle(9)),
  ep('flowerbed', 1284, 9370, { r: 15, colors: ['#ffd166', '#ff9fb5', '#fff2f0'] }),
  ep('flowerbed', 1676, 9370, { r: 15, colors: ['#ff9fb5', '#fff0f5', '#ffd166'] }),
  ep('bench', 1870, 9648, { angle: -0.08, color: '#c98d55' }, circle(9)),
  ep('flowerbed', 1692, 9518, { r: 14, colors: ['#ffd166', '#ffb3c7', '#fff2f0'] }),
  ep('flowerbed', 1988, 9372, { r: 15, colors: ['#ff9fb5', '#ffe3ef', '#ffd166'] }),
  ep('crate', 640, 9700, { s: 22, color: '#c99a5e', kind: 'produce' }, circle(14)),

  /* --- Duinstad: stadhuisplein --- */
  ep('fountain', 13172, 7000, { r: 42, variant: 'crown' }, circle(44)),
  ep('statue', 13172, 6821, { r: 20, variant: 'crown' }, circle(21)),
  ep('stall', 12980, 7040, { w: 64, h: 40, colors: ['#ff8a5b', '#fff2de'], goods: 'fruit', icon: 'apple' }, rect(64, 40)),
  ep('stall', 13364, 7040, { w: 64, h: 40, colors: ['#48a5a0', '#fff2de'], goods: 'flowers', icon: 'flower' }, rect(64, 40)),
  ep('table', 12940, 7300, { r: 15, parasol: '#ff7b5a', parasol2: '#fff4e2' }, circle(10)),
  ep('table', 13400, 7300, { r: 15, parasol: '#3ba7a3', parasol2: '#fff4e2' }, circle(10)),
  ep('bench', 13020, 7380, { angle: 0.18, color: '#c98d55' }, circle(9)),
  ep('bench', 13324, 7380, { angle: Math.PI - 0.18, color: '#c98d55' }, circle(9)),
  ep('flowerbed', 12830, 6400, { r: 18, colors: ['#ffd166', '#ff9aa8', '#fff2f0'] }),
  ep('flowerbed', 13512, 6400, { r: 18, colors: ['#ffb3c7', '#fff0f5', '#ffd166'] }),
  ep('planter', 12960, 6620, { w: 46, h: 20, colors: ['#ffd166', '#ff8a5b', '#fff3e0'] }, rect(46, 20)),
  ep('planter', 13385, 6620, { w: 46, h: 20, colors: ['#f7b4c8', '#fff3e0', '#ffd166'] }, rect(46, 20)),
  ep('bench', 12860, 6790, { angle: 0, color: '#c98d55' }, circle(9)),
  ep('bench', 13485, 6790, { angle: 0, color: '#c98d55' }, circle(9)),
  ep('table', 12860, 6540, { r: 14, parasol: '#f2b33d', parasol2: '#fff4e2' }, circle(10)),
  ep('table', 13485, 6540, { r: 14, parasol: '#3ba7a3', parasol2: '#fff4e2' }, circle(10)),
  ep('flowerbed', 13075, 6915, { r: 15, colors: ['#ffd166', '#ff9aa8', '#fff2f0'] }),
  ep('flowerbed', 13270, 6915, { r: 15, colors: ['#ffb3c7', '#fff0f5', '#ffd166'] }),
  ep('flowerbed', 13075, 7165, { r: 15, colors: ['#ffd166', '#c5b3ff', '#fff2f0'] }),
  ep('flowerbed', 13270, 7165, { r: 15, colors: ['#ff9fb5', '#fff5e2', '#ffd166'] }),
  ep('stall', 12872, 7220, { w: 64, h: 40, colors: ['#ffd166', '#fff2de'], goods: 'flowers', icon: 'flower' }, rect(64, 40)),
  ep('stall', 13472, 7220, { w: 64, h: 40, colors: ['#5fb0a8', '#fff2de'], goods: 'fruit', icon: 'apple' }, rect(64, 40)),
  ep('bin', 12825, 7330, {}, circle(5)),
  ep('bin', 13520, 7330, {}, circle(5)),

  /* --- Duinstad: groene stadstuin in stadsblok A --- */
  ep('flowerbed', 13300, 8040, { r: 22, colors: ['#ffd0de', '#fff1f5', '#ffd166'] }),
  ep('flowerbed', 13445, 8105, { r: 22, colors: ['#c5b3ff', '#ffd166', '#fff5e2'] }),
  ep('flowerbed', 13376, 8215, { r: 16, colors: ['#ffd166', '#ff9fb5', '#fff2f0'] }),
  ep('bench', 13505, 8240, { angle: Math.PI, color: '#c98d55' }, circle(9)),
  ep('picnicbasket', 13240, 8015, { r: 7 }, circle(6)),

  /* --- Duinstad: Duinpark in het oosten --- */
  ep('fountain', 13952, 6842, { r: 24, variant: 'shell' }, circle(25)),
  ep('table', 13825, 6700, { r: 14, parasol: '#ffd166', parasol2: '#fff4e2' }, circle(10)),
  ep('table', 14075, 6700, { r: 14, parasol: '#ff7b5a', parasol2: '#fff4e2' }, circle(10)),
  ep('bench', 13895, 6972, { angle: 0, color: '#c98d55' }, circle(9)),
  ep('bench', 14008, 6972, { angle: 0, color: '#c98d55' }, circle(9)),
  ep('flowerbed', 13810, 6560, { r: 16, colors: ['#ffd166', '#ff9fb5', '#fff2f0'] }),
  ep('flowerbed', 14090, 6560, { r: 16, colors: ['#ffb3c7', '#fff0f5', '#ffd166'] }),
  ep('flowerbed', 13800, 7225, { r: 16, colors: ['#ffd166', '#ffb3c7', '#fff2f0'] }),
  ep('flowerbed', 14100, 7225, { r: 16, colors: ['#c5b3ff', '#ffe3ef', '#ffd166'] }),

  /* --- Duinstad: strandpromenade --- */
  ep('statue', 13447, 9052, { r: 18, variant: 'wave' }, circle(19)),
  ep('bench', 13055, 9188, { angle: -Math.PI / 2, color: '#c98d55' }, circle(9)),
  ep('bench', 13571, 9188, { angle: -Math.PI / 2, color: '#c98d55' }, circle(9)),
  ep('bench', 13833, 9188, { angle: -Math.PI / 2, color: '#c98d55' }, circle(9)),
  ep('flowerbed', 12778, 9178, { r: 18, colors: ['#ffd166', '#ff9fb5', '#fff5e2'] }),
  ep('flowerbed', 14152, 9178, { r: 16, colors: ['#ff9fb5', '#fff0f5', '#ffd166'] }),
  ep('hydrant', 13250, 9205, {}, null),
  ep('bin', 13698, 9188, {}, circle(5))
];

/* ------------------------------------------------------------------ */
/*  Nieuwe bewoners                                                    */
/* ------------------------------------------------------------------ */

export const expansionNpcs = [
  {
    id: 'bas', name: 'Bakker Bas', role: 'Dorpsbakker', x: P(3290), y: P(1300), facing: Math.PI / 2, scale: 0.98,
    look: { jacket: '#fff8ec', pants: '#6b5966', skin: '#f2bf99', hair: '#8a5a3a', hatKind: 'chef', hatColor: '#fffaf0', shirt: '#f5d7a3', mustache: true },
    talk: () => ['Welkom in Heuvelkling! Het plein is pas opgeknapt, vind je het niet prachtig?', 'Vanaf het bankje bij de fontein kijk je over de hele vallei. Neem gerust even pauze.']
  },
  {
    id: 'koen', name: 'Kweker Koen', role: 'Boomgaardkweker', x: P(1610), y: P(9520), facing: Math.PI, scale: 0.99,
    look: { jacket: '#7fae63', pants: '#5a5170', skin: '#eec09b', hair: '#8b5a3c', hatKind: 'straw', hatColor: '#e8c16b', shirt: '#fff1d6', hairLong: false },
    talk: () => ['Appeldorp ruikt in het najaar naar appeltaart en verse cider.', 'De appelvijver is net aangelegd. De eenden hebben hem al ontdekt!']
  },
  {
    id: 'mare', name: 'Stadsgids Mare', role: 'Stadsgids', x: P(13172), y: P(7240), facing: -Math.PI / 2, scale: 0.98,
    look: { jacket: '#3b7f9c', pants: '#35465f', skin: '#f1c09b', hair: '#5b3d2c', hatKind: 'cap', hatColor: '#e9b13d', shirt: '#fff3df', scarf: '#ff7b5a' },
    talk: () => ['Duinstad Zonnekust is de bruisendste plek van de vallei. Kijk eens rond op het stadhuisplein!', 'Loop gerust door de woonblokken naar de groene stadstuin, het Duinpark en de strandpromenade. De zee lonkt altijd.']
  }
];
