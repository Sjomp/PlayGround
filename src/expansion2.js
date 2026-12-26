/*
 * Zuidelijke uitbreiding: drie nieuwe streken onder de oude vallei.
 *
 * De ontwerpkaart is nu 4800 × 4500; het gebied tussen y = 3600 en y = 4500
 * is helemaal nieuw. scaleWorld vermenigvuldigt alle coördinaten met √10,
 * terwijl lokale maten (gebouwen, meubels, voertuigen) hun handgemaakte
 * eindbeeldmaat houden.
 *
 * Nieuwe streken:
 *   - Bollenvallei: bloembollendorp Bollendam met velden, molen en plein.
 *   - Wilgenmeer: park met groot meer, wandelpad, gazebo en paviljoen.
 *   - Zuidkaai: vissersdorp aan zee met plein, winkels en vuurtoren.
 */

const S = Math.sqrt(10);

/* ------------------------------------------------------------------ */
/*  Wegen en verkeerslussen                                            */
/* ------------------------------------------------------------------ */

export const expansion2Roads = [
  // Drie noord-zuidverbindingen vanuit de bestaande zuidweg (y = 3400).
  { id: 'ZVW', a: [1500, 3400], b: [1500, 4280], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'ZVC', a: [3000, 3400], b: [3000, 4280], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'ZVE', a: [4500, 3400], b: [4500, 4280], w: 116, sidewalk: true, trimA: 66, trimB: 66 },

  // Zuidelijke ringweg dwars door de nieuwe streken.
  { id: 'ZR1', a: [300, 4280], b: [1500, 4280], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'ZR2', a: [1500, 4280], b: [3000, 4280], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'ZR3', a: [3000, 4280], b: [4500, 4280], w: 116, sidewalk: true, trimA: 66, trimB: 66 },

  // Bollenvallei-dorp: oost-weststraat en westelijke dorpsstraat.
  { id: 'BH', a: [300, 3980], b: [1500, 3980], w: 108, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'BV', a: [300, 3980], b: [300, 4280], w: 108, sidewalk: true, trimA: 66, trimB: 66 },

  // Zuidkaai-dorp: oost-weststraat tussen de singels.
  { id: 'ZH', a: [3000, 3980], b: [4500, 3980], w: 116, sidewalk: true, trimA: 66, trimB: 66 }
];

export const expansion2Loops = [
  { id: 'bollen', x0: 324, y0: 4004, x1: 1476, y1: 4256, r: 38, seed: [900, 4004], count: 2, kinds: ['van', 'hatch', 'pickup'] },
  { id: 'wilgen', x0: 1524, y0: 3424, x1: 2976, y1: 4256, r: 38, seed: [2200, 3424], count: 2, kinds: ['car', 'van', 'pickup'] },
  { id: 'zuidkaai', x0: 3024, y0: 4004, x1: 4476, y1: 4256, r: 38, seed: [3700, 4004], count: 2, kinds: ['hatch', 'van', 'pickup'] }
];

/* ------------------------------------------------------------------ */
/*  Water, verharding, paden en velden                                 */
/* ------------------------------------------------------------------ */

export const expansion2Water = [
  { id: 'wilgenmeer', kind: 'ellipse', x: 2250, y: 3970, rx: 280, ry: 155 }
];

export const expansion2Paved = [
  { id: 'bollenplein', type: 'plaza', x: 840, y: 4058, w: 230, h: 156, r: 14, motif: [955, 4132] },
  { id: 'wilgenTerras', type: 'plaza', x: 2130, y: 3652, w: 240, h: 76, r: 12, motif: [2250, 3688] },
  { id: 'zuidkaaiPlein', type: 'plaza', x: 3680, y: 4058, w: 230, h: 156, r: 14, motif: [3795, 4132] }
];

export const expansion2Paths = [
  // Bollenvallei: laantje van de molen naar de dorpsstraat en pad vanaf het plein.
  { pts: [[695, 3770], [695, 3980]], w: 28 },
  { pts: [[955, 4205], [955, 4280]], w: 30 },

  // Wilgenmeer: rondjes om het meer, met verbindingen naar de weg, het paviljoen en de gazebo.
  { pts: [[2250, 3770], [2475, 3820], [2600, 3970], [2475, 4120], [2250, 4170], [2025, 4120], [1900, 3970], [2025, 3820], [2250, 3770]], w: 30 },
  // De route van de weg naar het meer buigt oostelijk om het paviljoen heen.
  { pts: [[2250, 3412], [2250, 3480], [2300, 3540], [2300, 3710], [2250, 3770]], w: 32 },
  { pts: [[2250, 4170], [2250, 4255]], w: 30 },
  { pts: [[1900, 3970], [1830, 3970]], w: 26 },

  // Zuidkaai: pleinverbindingen en het pad naar de vuurtoren.
  { pts: [[3795, 4000], [3795, 4058]], w: 30 },
  { pts: [[3795, 4214], [3795, 4280]], w: 30 },
  { pts: [[4490, 4306], [4550, 4335], [4602, 4365]], w: 28, stone: true }
];

export const expansion2Fields = [
  // Bollenvallei: kleurige velden boven het dorp.
  { type: 'wheat', x: 45, y: 3665, w: 330, h: 200, r: 10 },
  { type: 'tulips', x: 430, y: 3635, w: 180, h: 180, round: true },
  { type: 'lavender', x: 770, y: 3635, w: 270, h: 240, r: 12 },
  { type: 'sunflower', x: 1080, y: 3640, w: 340, h: 235 },
  // Westrand en zuidrand van Bollenvallei.
  { type: 'wheat', x: 45, y: 4055, w: 190, h: 160, r: 10 },
  { type: 'pasture', x: 45, y: 4325, w: 190, h: 140, r: 10 },
  { type: 'tulips', x: 500, y: 4316, w: 180, h: 180, round: true },
  { type: 'lavender', x: 760, y: 4340, w: 300, h: 130, r: 10 },
  { type: 'sunflower', x: 1110, y: 4340, w: 310, h: 135 },

  // Zuidkaai: duinvelden boven het dorp.
  { type: 'sunflower', x: 3100, y: 3628, w: 330, h: 170 },
  { type: 'wheat', x: 3470, y: 3635, w: 300, h: 160, r: 10 },
  { type: 'lavender', x: 3810, y: 3628, w: 300, h: 165, r: 12 },
  { type: 'veggie', x: 4150, y: 3635, w: 210, h: 155, r: 10 }
];

/* ------------------------------------------------------------------ */
/*  Zones, borden en bewoners                                          */
/* ------------------------------------------------------------------ */

export const expansion2Zones = [
  { id: 'bollenvallei', name: 'Bollenvallei', x0: 0, y0: 3600, x1: 1500, y1: 4500 },
  { id: 'wilgenmeer', name: 'Wilgenmeer', x0: 1500, y0: 3600, x1: 3000, y1: 4500 },
  { id: 'zuidkaai', name: 'Zuidkaai', x0: 3000, y0: 3600, x1: 4800, y1: 4500 }
];

export const expansion2Signs = [
  { x: 1542, y: 3628, label: 'Bollenvallei', title: 'Bollenvallei', text: 'Achter de oude zuidweg ligt de Bollenvallei: velden vol tulpen, een molen en het gezellige dorpje Bollendam.' },
  { x: 2320, y: 3620, label: 'Wilgenmeer', title: 'Wilgenmeer', text: 'Een spiegel glad meer met een rond wandelpad, een theepaviljoen en een groene gazebo aan de westoever.' },
  { x: 3062, y: 3628, label: 'Zuidkaai', title: 'Zuidkaai', text: 'Vissersdorp aan de zuidkust. Loop langs de winkels op het plein naar de vuurtoren en het strand.' }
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

const list = [];

/* --- Bollendam: huizen aan de dorpsstraat en rond het bollenplein --- */
const bollenNorth = [
  ['hb1', 'Tulpenhof', 470, 0],
  ['hb2', 'Het Bollenhuis', 530, 1],
  ['hb3', 'De Gouden Krokus', 590, 2],
  ['hb4', 'Bollenveld', 650, 3],
  ['hb5', 'Het Zonnebolletje', 825, 4],
  ['hb6', 'Kwekerijzicht', 885, 5],
  ['hb7', 'De Kleine Tulp', 945, 6],
  ['hb8', 'Bollendam 8', 1120, 0],
  ['hb9', 'Het Rozenperk', 1180, 1],
  ['hb10', 'De Bloembol', 1240, 2],
  ['hb11', 'Zuidzicht', 1300, 3],
  ['hb12', 'Het Laatste Perk', 1360, 4]
];
for (const [id, name, cx, st] of bollenNorth) list.push(houseB(id, name, cx, 3918, 108, 84, st));

list.push(shopB(
  'bollenBloemen', 'Bloemenwinkel De Gouden Tulp', 'shop', 'flower', ['#f7b4c8', '#fff7ef'],
  '#cf5d80', '#aa4665', 740, 3914, 136, 84, {
    blurb: 'Verse bossen tulpen en zakjes bloembollen voor in eigen tuin.'
  }
));
list.push(shopB(
  'bollenCafe', 'Café De Bollenkroon', 'shop', 'cup', ['#ffd166', '#fff7ea'],
  '#2f8a80', '#246c64', 1035, 3912, 140, 86, {
    blurb: 'Koffie met appeltaart, pal aan de dorpsstraat van Bollendam.'
  }
));

const bollenInner = [
  ['hb13', 'Pleinwacht', 450, 5, 84],
  ['hb14', 'De Groene Stengel', 520, 6, 82],
  ['hb15', 'Bollen & Bijtjes', 590, 0, 86],
  ['hb16', 'Het Bloemenraam', 660, 1, 84],
  ['hb17', 'De Zonneborder', 730, 2, 82],
  ['hb18', 'Kleine Kweker', 792, 3, 84]
];
for (const [id, name, cx, st, h] of bollenInner) list.push(houseB(id, name, cx, 4010, 108, h, st));

list.push(shopB(
  'bollenBakkerij', 'Bakkerij \'t Bolletje', 'shop', 'croissant', ['#ffd166', '#fff6e5'],
  '#e58a3d', '#c56e28', 1155, 4008, 132, 84, {
    blurb: 'Bolletjes, tulpenbrood en zoete kaneelstol.'
  }
));
const bollenInnerEast = [
  ['hb19', 'Appelbol', 1240, 4],
  ['hb20', 'Kaneelzicht', 1300, 5],
  ['hb21', 'Suikerrand', 1360, 6]
];
for (const [id, name, cx, st] of bollenInnerEast) list.push(houseB(id, name, cx, 4010, 108, 84, st));

const bollenOuter = [
  ['hb22', 'Buitenplaats', 510, 0], ['hb23', 'Het Zuidperk', 600, 1], ['hb24', 'Molenuitzicht', 690, 2],
  ['hb25', 'De Bloeiende Dijk', 1170, 3], ['hb26', 'Bollenrust', 1260, 4], ['hb27', 'Het Laatste Veld', 1350, 5]
];
for (const [id, name, cx, st] of bollenOuter) list.push(houseB(id, name, cx, 4218, 108, 84, st));

/* --- Zuidkaai: vissershuizen en winkels aan de kust --- */
const zuidNorth = [
  [3170, 0], [3268, 1], [3366, 2], [3464, 3], [3562, 4], [3660, 5],
  [3758, 6], [3856, 0], [3954, 1], [4052, 2], [4150, 3], [4248, 4], [4346, 5]
];
zuidNorth.forEach(([cx, st], i) => {
  const name = i < 6
    ? ['Zeewind', 'Duinroos', 'Meeuwennest', 'Vissershuis', 'Zout & Zon', 'Strandzicht'][i]
    : `Duinwoning ${i + 1}`;
  list.push(houseB(`zkN${i + 1}`, name, cx, 3918, 108, 84, st));
});

const zuidInnerWest = [
  ['zkW1', 'Havenlicht', 3140, 0], ['zkW2', 'Het Nettenhuis', 3215, 1], ['zkW3', 'De Kleine Kade', 3290, 2], ['zkW4', 'Meeuwenhoek', 3365, 3]
];
for (const [id, name, cx, st] of zuidInnerWest) list.push(houseB(id, name, cx, 4010, 108, 84, st));

list.push(shopB(
  'zuidVishandel', 'Vishandel De Zoute Wind', 'shop', 'fish', ['#f26b5b', '#fff7ea'],
  '#d8773f', '#b65d2c', 3450, 4008, 144, 84, {
    blurb: 'Verse kibbeling, gerookte haring en wat de boten vanochtend meebrachten.'
  }
));

const zuidInnerMid = [
  ['zkW5', 'De Zilte Achtertuin', 3545, 4], ['zkW6', 'Kadezicht', 3620, 5]
];
for (const [id, name, cx, st] of zuidInnerMid) list.push(houseB(id, name, cx, 4010, 108, 84, st));

const zuidInnerEast = [
  ['zkO1', 'Strandkant', 3990, 0], ['zkO2', 'De Laatste Golf', 4065, 1]
];
for (const [id, name, cx, st] of zuidInnerEast) list.push(houseB(id, name, cx, 4010, 108, 84, st));

list.push(shopB(
  'zuidIjs', 'IJssalon Zuidkaai', 'shop', 'icecream', ['#45b8bd', '#fff7ea'],
  '#2f9aa0', '#237c82', 4155, 4008, 136, 84, {
    blurb: 'Zelfgedraaid zee-ijs, met een extra bolletje na een dag op het water.'
  }
));

const zuidInnerEnd = [
  ['zkO3', 'Duinheim', 4245, 2], ['zkO4', 'Onder de Vuurtoren', 4320, 3]
];
for (const [id, name, cx, st] of zuidInnerEnd) list.push(houseB(id, name, cx, 4010, 108, 84, st));

const zuidOuter = [
  ['zkZ1', 'Zuidkaai 1', 3200, 4], ['zkZ2', 'Zuidkaai 2', 3290, 5], ['zkZ3', 'Zuidkaai 3', 3380, 6], ['zkZ4', 'Zuidkaai 4', 3470, 0],
  ['zkZ5', 'Zuidkaai 5', 3970, 1], ['zkZ6', 'Zuidkaai 6', 4060, 2], ['zkZ7', 'Zuidkaai 7', 4150, 3], ['zkZ8', 'Zuidkaai 8', 4240, 4]
];
for (const [id, name, cx, st] of zuidOuter) list.push(houseB(id, name, cx, 4218, 108, 84, st));

/* --- Wilgenmeer: paviljoen aan de noordoever --- */
list.push(shopB(
  'wilgenPaviljoen', 'Paviljoen Wilgenmeer', 'shop', 'cup', ['#ffd166', '#fff7ea'],
  '#2f8a80', '#246c64', 2250, 3628, 176, 92, {
    blurb: 'Koffie, limonade en uitzicht over het Wilgenmeer.'
  }
));

export const expansion2Buildings = list;

/* ------------------------------------------------------------------ */
/*  Straatmeubilair (coördinaten in de ontwerpbasis)                   */
/* ------------------------------------------------------------------ */

const ep = (type, x, y, extra = {}, solid = null) => ({ type, x, y, extra, solid });
const circle = (r) => ({ r });
const rect = (w, h) => ({ w, h });

export const expansion2Props = [
  /* --- Bollenvallei: molen en velden --- */
  ep('windmill', 675, 3725, { r: 38 }, circle(38)),
  ep('haybale', 638, 3784, { r: 15 }, circle(14)),
  ep('crate', 712, 3760, { s: 20, color: '#c99a5e', kind: 'produce' }, circle(13)),

  /* --- Bollenvallei: bollenplein --- */
  ep('fountain', 955, 4132, { r: 28 }, circle(29)),
  ep('stall', 890, 4090, { w: 64, h: 40, colors: ['#f7b4c8', '#fff2de'], goods: 'flowers', icon: 'flower' }, rect(64, 40)),
  ep('stall', 1020, 4090, { w: 64, h: 40, colors: ['#ffd166', '#fff2de'], goods: 'flowers', icon: 'flower' }, rect(64, 40)),
  ep('table', 880, 4165, { r: 14, parasol: '#ff7b5a', parasol2: '#fff4e2' }, circle(10)),
  ep('table', 1030, 4165, { r: 14, parasol: '#3ba7a3', parasol2: '#fff4e2' }, circle(10)),
  ep('bench', 960, 4196, { angle: 0, color: '#c98d55' }, circle(9)),
  ep('flowerbed', 860, 4120, { r: 14, colors: ['#ffd166', '#ff9fb5', '#fff2f0'] }),
  ep('flowerbed', 1050, 4120, { r: 14, colors: ['#c5b3ff', '#ffd166', '#fff5e2'] }),
  ep('bin', 1052, 4196, {}, circle(5)),

  /* --- Wilgenmeer: terras, westoever en noordoever --- */
  ep('table', 2185, 3698, { r: 14, parasol: '#ffd166', parasol2: '#fff4e2' }, circle(10)),
  ep('table', 2315, 3698, { r: 14, parasol: '#3ba7a3', parasol2: '#fff4e2' }, circle(10)),
  ep('flowerbed', 2152, 3672, { r: 13, colors: ['#ffd166', '#ff9fb5', '#fff2f0'] }),
  ep('flowerbed', 2348, 3672, { r: 13, colors: ['#c5b3ff', '#ffe3ef', '#ffd166'] }),
  ep('bin', 2362, 3708, {}, circle(5)),
  ep('gazebo', 1770, 3970, { r: 36 }, null),
  ep('picnicbasket', 1810, 4020, { r: 7 }, circle(6)),
  ep('telescope', 1840, 4070, { angle: -0.2 }, circle(6)),
  ep('bench', 2060, 3835, { angle: -0.35, color: '#c98d55' }, circle(9)),
  ep('bench', 2440, 3835, { angle: Math.PI + 0.35, color: '#c98d55' }, circle(9)),

  /* --- Zuidkaai: velden en plein --- */
  ep('scarecrow', 3330, 3700, { hat: '#e9c56b' }, circle(7)),
  ep('haybale', 3590, 3840, { r: 15 }, circle(14)),
  ep('fountain', 3795, 4132, { r: 28 }, circle(29)),
  ep('stall', 3730, 4090, { w: 64, h: 40, colors: ['#f26b5b', '#fff2de'], goods: 'flowers', icon: 'flower' }, rect(64, 40)),
  ep('stall', 3860, 4090, { w: 64, h: 40, colors: ['#45b8bd', '#fff2de'], goods: 'flowers', icon: 'flower' }, rect(64, 40)),
  ep('table', 3735, 4165, { r: 14, parasol: '#ffd166', parasol2: '#fff4e2' }, circle(10)),
  ep('table', 3855, 4165, { r: 14, parasol: '#ff7b5a', parasol2: '#fff4e2' }, circle(10)),
  ep('bench', 3800, 4196, { angle: 0, color: '#c98d55' }, circle(9)),
  ep('flowerbed', 3700, 4120, { r: 14, colors: ['#ffd166', '#ff9fb5', '#fff2f0'] }),
  ep('flowerbed', 3890, 4120, { r: 14, colors: ['#c5b3ff', '#ffd166', '#fff5e2'] }),

  /* --- Zuidkaai: viskramen en havenkant --- */
  ep('crate', 3410, 4055, { s: 22, color: '#c99a5e', kind: 'fish' }, circle(14)),
  ep('crate', 3500, 4055, { s: 20, color: '#b98a4f', kind: 'fish' }, circle(13)),
  ep('barrel', 3525, 4075, { r: 12 }, circle(11)),
  ep('barrel', 3400, 4075, { r: 12 }, circle(11)),

  /* --- Zuidkaai: vuurtoren en strand --- */
  ep('lighthouse', 4610, 4365, { r: 38 }, circle(38)),
  ep('beachset', 4560, 4420, { color: '#ff7b5a' }),
  ep('beachset', 4470, 4414, { color: '#3ba7a3' }),
  ep('bench', 4560, 4372, { angle: 0, color: '#c98d55' }, circle(9))
];

/* ------------------------------------------------------------------ */
/*  Nieuwe bewoners                                                    */
/* ------------------------------------------------------------------ */

export const expansion2Npcs = [
  {
    id: 'bram', name: 'Bollenkweker Bram', role: 'Bollenkweker', x: 925, y: 4168, facing: -Math.PI / 2, scale: 0.98,
    look: { jacket: '#e9963f', pants: '#5b4a56', skin: '#f0bf98', hair: '#7a4f35', hatKind: 'straw', hatColor: '#e8c16b', shirt: '#fff1d6' },
    talk: () => ['Welkom in de Bollenvallei! De tulpen staan dit jaar weer prachtig in bloei.', 'Loop gerust even door naar de molen; vanaf de dorpsstraat zie je hem boven de velden uitsteken.']
  },
  {
    id: 'sanne', name: 'Parkwachter Sanne', role: 'Parkwachter', x: 1940, y: 3970, facing: 0, scale: 0.97,
    look: { jacket: '#4f8a6b', pants: '#57556b', skin: '#eec09b', hair: '#9a623c', hatKind: 'cap', hatColor: '#3f7a5c', shirt: '#f5ecd4', hairLong: true },
    talk: () => ['Het Wilgenmeer is het rustigste plekje van de hele vallei. Volg het pad maar eens rond.', 'Bij het paviljoen schenken ze limonade met verse munt. En kijk uit naar de reigers bij de westoever!']
  },
  {
    id: 'keesZuid', name: 'Visserskapitein Kees', role: 'Visser', x: 3800, y: 4074, facing: Math.PI / 2, scale: 0.99,
    look: { jacket: '#3d6f8c', pants: '#4a4f5e', skin: '#eab68f', hair: '#d9d3c8', hatKind: 'beanie', hatColor: '#c95742', shirt: '#f8ecd3', beard: '#d9d3c8' },
    talk: () => ['Zuidkaai ruikt naar zout, netten en verse vis. Mooier kan een ochtend niet beginnen.', 'Volg de weg naar het zuiden maar eens tot de vuurtoren. Vanaf daar zie je de schepen langs de kust varen.']
  },
  {
    id: 'noor', name: 'Strandwacht Noor', role: 'Vuurtorenwachter', x: 4570, y: 4410, facing: -Math.PI / 2, scale: 0.97,
    look: { jacket: '#ff8a4c', pants: '#3c5f7c', skin: '#f3c4a3', hair: '#7a4a32', hatKind: 'cap', hatColor: '#2f7d8c', shirt: '#fff3df', hairLong: true },
    talk: () => ['De vuurtoren van Zuidkaai staat al meer dan honderd jaar aan de branding.', 'Bij laag water kun je vanaf het strand de schelpen tot aan de duinvoet vinden. Pas wel op voor de golven!']
  }
];
