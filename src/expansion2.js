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
  { id: 'ZH', a: [3000, 3980], b: [4500, 3980], w: 116, sidewalk: true, trimA: 66, trimB: 66 },

  // Klaverweiden: landelijke noord-zuidlaantjes en verbindingswegen.
  { id: 'KV1', a: [300, 4280], b: [300, 6120], w: 92, sidewalk: false, trimA: 60, trimB: 60 },
  { id: 'KV2', a: [900, 4280], b: [900, 6120], w: 92, sidewalk: false, trimA: 60, trimB: 60 },
  { id: 'KV3', a: [1500, 4280], b: [1500, 6120], w: 92, sidewalk: false, trimA: 60, trimB: 60 },
  { id: 'KW1', a: [300, 4920], b: [1500, 4920], w: 92, sidewalk: false, trimA: 60, trimB: 60 },
  { id: 'KW2', a: [300, 5520], b: [1500, 5520], w: 92, sidewalk: false, trimA: 60, trimB: 60 },
  { id: 'KW3', a: [300, 6120], b: [1500, 6120], w: 92, sidewalk: false, trimA: 60, trimB: 60 },

  // Zonnehaven: een dicht stadsraster met vijf oost-weststraten en drie extra avenues.
  { id: 'CN1', a: [3000, 4280], b: [3000, 6120], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'CN2', a: [3600, 4570], b: [3600, 6120], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'CN3', a: [4200, 4570], b: [4200, 6120], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'CN4', a: [4500, 4280], b: [4500, 6120], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'CE1', a: [3000, 4570], b: [4590, 4570], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'CE2', a: [3000, 4930], b: [4590, 4930], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'CE3', a: [3000, 5290], b: [4590, 5290], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'CE4', a: [3000, 5650], b: [4590, 5650], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'CE5', a: [3000, 6010], b: [4590, 6010], w: 116, sidewalk: true, trimA: 66, trimB: 66 },

  // Zonnehaven: smalle buurtlanen tussen de boulevards. Ze buigen om de
  // pleintjes heen en maken van het strakke raster een levendig stadsbeeld.
  { id: 'CL1W', a: [3000, 4770], b: [3235, 4770], w: 84, sidewalk: true, trimA: 54, trimB: 26 },
  { id: 'CL1E', a: [3520, 4770], b: [4590, 4770], w: 84, sidewalk: true, trimA: 24, trimB: 56 },
  { id: 'CL2W', a: [3000, 5110], b: [3740, 5110], w: 84, sidewalk: true, trimA: 54, trimB: 24 },
  { id: 'CL2E', a: [4025, 5110], b: [4590, 5110], w: 84, sidewalk: true, trimA: 24, trimB: 56 },
  { id: 'CL3W', a: [3000, 5450], b: [3220, 5450], w: 84, sidewalk: true, trimA: 54, trimB: 14 },
  { id: 'CL3A', a: [3220, 5450], b: [3370, 5515], w: 84, sidewalk: true, trimA: 14, trimB: 14 },
  { id: 'CL3M', a: [3370, 5515], b: [3970, 5515], w: 84, sidewalk: true, trimA: 14, trimB: 14 },
  { id: 'CL3B', a: [3970, 5515], b: [4100, 5450], w: 84, sidewalk: true, trimA: 14, trimB: 14 },
  { id: 'CL3E', a: [4100, 5450], b: [4590, 5450], w: 84, sidewalk: true, trimA: 14, trimB: 56 },
  { id: 'CL4W', a: [3000, 5800], b: [3600, 5800], w: 84, sidewalk: true, trimA: 54, trimB: 56 },
  { id: 'CL4E', a: [3880, 5800], b: [4590, 5800], w: 84, sidewalk: true, trimA: 24, trimB: 56 }
];

export const expansion2Loops = [
  { id: 'bollen', x0: 324, y0: 4004, x1: 1476, y1: 4256, r: 38, seed: [900, 4004], count: 2, kinds: ['van', 'hatch', 'pickup'] },
  { id: 'wilgen', x0: 1524, y0: 3424, x1: 2976, y1: 4256, r: 38, seed: [2200, 3424], count: 2, kinds: ['car', 'van', 'pickup'] },
  { id: 'zuidkaai', x0: 3024, y0: 4004, x1: 4476, y1: 4256, r: 38, seed: [3700, 4004], count: 2, kinds: ['hatch', 'van', 'pickup'] },

  // Klaverweiden: rustig boerenverkeer op de landelijke lusjes.
  { id: 'klaverWest', x0: 324, y0: 4304, x1: 876, y1: 4896, r: 38, seed: [620, 4304], count: 1, kinds: ['pickup', 'van', 'car'] },
  { id: 'klaverMidden', x0: 924, y0: 4944, x1: 1476, y1: 5496, r: 38, seed: [1210, 4944], count: 1, kinds: ['van', 'pickup', 'hatch'] },

  // Zonnehaven: druk stadsverkeer tussen de avenues.
  { id: 'stadWest', x0: 3024, y0: 4594, x1: 3576, y1: 4906, r: 38, seed: [3280, 4594], count: 1, kinds: ['car', 'hatch', 'van', 'bus'] },
  { id: 'stadMidden', x0: 3624, y0: 4954, x1: 4176, y1: 5266, r: 38, seed: [3880, 4954], count: 1, kinds: ['car', 'van', 'hatch', 'pickup'] },
  { id: 'stadOost', x0: 3624, y0: 5674, x1: 4176, y1: 5986, r: 38, seed: [3860, 5674], count: 1, kinds: ['hatch', 'car', 'bus', 'van'] },

  // Extra stadsverkeer op de buurtlanen tussen de boulevards.
  { id: 'stadPark', x0: 3624, y0: 4794, x1: 4176, y1: 4906, r: 34, seed: [3800, 4794], count: 1, kinds: ['car', 'hatch', 'van'] },
  { id: 'stadWestLaan', x0: 3024, y0: 4954, x1: 3576, y1: 5086, r: 34, seed: [3280, 5086], count: 1, kinds: ['hatch', 'car', 'pickup'] },
  { id: 'stadZuidWest', x0: 3024, y0: 5824, x1: 3576, y1: 5986, r: 34, seed: [3280, 5824], count: 1, kinds: ['van', 'car', 'hatch'] },
  { id: 'stadZuidOost', x0: 4224, y0: 5824, x1: 4476, y1: 5986, r: 34, seed: [4340, 5824], count: 1, kinds: ['hatch', 'van', 'car'] }
];

/* ------------------------------------------------------------------ */
/*  Water, verharding, paden en velden                                 */
/* ------------------------------------------------------------------ */

export const expansion2Water = [
  { id: 'wilgenmeer', kind: 'ellipse', x: 2250, y: 3970, rx: 280, ry: 155 }
];

export const expansion2Paved = [
  { id: 'bollenplein', type: 'plaza', x: 840, y: 4058, w: 230, h: 156, r: 14, motif: [955, 4132], motifStyle: 'tulip' },
  { id: 'wilgenTerras', type: 'plaza', x: 2130, y: 3652, w: 240, h: 76, r: 12, motif: [2250, 3688], motifStyle: 'willow' },
  { id: 'zuidkaaiPlein', type: 'plaza', x: 3680, y: 4058, w: 230, h: 156, r: 14, motif: [3795, 4132], motifStyle: 'fish' },

  // Zonnehaven: stadhuisplein met fontein, vlak boven de eerste boulevard.
  { id: 'zhStadhuisplein', type: 'plaza', x: 3150, y: 4308, w: 330, h: 132, r: 16, motif: [3315, 4374], motifStyle: 'compass' },

  // Zonnehaven: drie buurtpleintjes tussen de boulevards, voor terrassen en groen.
  { id: 'zhBinnenplein1', type: 'plaza', x: 3260, y: 4668, w: 220, h: 150, r: 14, motif: [3370, 4743], motifStyle: 'flower' },
  { id: 'zhBinnenplein2', type: 'plaza', x: 3760, y: 5028, w: 240, h: 150, r: 14, motif: [3880, 5103], motifStyle: 'wave' },
  { id: 'zhBinnenplein3', type: 'plaza', x: 3640, y: 5748, w: 220, h: 150, r: 14, motif: [3750, 5823], motifStyle: 'star' }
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
  { pts: [[4490, 4306], [4550, 4335], [4602, 4365]], w: 28, stone: true },

  // Zonnehaven: boulevardpromenade langs het strand en verbindingen met het stadhuisplein.
  { pts: [[4602, 4365], [4610, 4480], [4608, 4700], [4610, 4950], [4608, 5200], [4610, 5480], [4608, 5740], [4608, 5980], [4595, 6120]], w: 34, stone: true },
  { pts: [[3158, 4436], [3080, 4448], [3030, 4470]], w: 28, stone: true },
  { pts: [[3460, 4434], [3510, 4488], [3510, 4528]], w: 28, stone: true },

  // Klaverweiden: korte erfpaden naar de boerderijen.
  { pts: [[455, 5520], [455, 5432]], w: 28, gravel: true },
  { pts: [[1110, 5520], [1110, 5430]], w: 28, gravel: true },

  // Middenwoud en Groot Zuidwoud: een groot netwerk van onverharde bospaden.
  { pts: [[2250, 4280], [2250, 4460], [2370, 4620], [2320, 4800], [2180, 4970], [2240, 5180], [2420, 5340], [2380, 5560], [2250, 5740], [2330, 5940], [2480, 6120]], w: 46, gravel: true },
  { pts: [[1500, 5120], [1680, 5180], [1870, 5320], [2020, 5480], [2380, 5560]], w: 42, gravel: true },
  { pts: [[3000, 5120], [2820, 5160], [2640, 5280], [2450, 5420], [2380, 5560]], w: 42, gravel: true },
  { pts: [[1500, 6120], [1540, 6280], [1500, 6460], [1500, 6880]], w: 44, gravel: true },
  { pts: [[1100, 6120], [1040, 6280], [850, 6440], [780, 6620], [600, 6740], [560, 6920], [760, 7040], [1020, 7100], [1280, 7220], [1580, 7270], [1880, 7190], [2140, 7060], [2480, 7010], [2800, 7120], [3120, 7220], [3450, 7190], [3760, 7080], [4050, 6950], [4320, 6820], [4550, 6680], [4620, 6500], [4580, 6320], [4500, 6120]], w: 48, gravel: true },
  { pts: [[1280, 7220], [1320, 7040], [1500, 6880], [1780, 6780], [2100, 6770], [2380, 6860], [2480, 7010]], w: 42, gravel: true },
  { pts: [[2480, 6120], [2600, 6260], [2760, 6380], [2650, 6580], [2380, 6860]], w: 44, gravel: true },
  { pts: [[3600, 6120], [3500, 6280], [3300, 6370], [3050, 6440], [2760, 6380]], w: 44, gravel: true },
  { pts: [[4200, 6120], [4300, 6280], [4320, 6450], [4320, 6820]], w: 42, gravel: true },
  { pts: [[3000, 6120], [2920, 6280], [2760, 6380]], w: 42, gravel: true }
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
  { type: 'veggie', x: 4150, y: 3635, w: 210, h: 155, r: 10 },

  // Klaverweiden: akkers, weilanden en bloemperken in zes landelijke blokken.
  { type: 'pasture', x: 350, y: 4350, w: 235, h: 220, r: 10 },
  { type: 'wheat', x: 610, y: 4350, w: 235, h: 220, r: 10 },
  { type: 'veggie', x: 350, y: 4600, w: 495, h: 240, r: 10 },

  { type: 'tulips', x: 965, y: 4350, w: 220, h: 220, round: true },
  { type: 'sunflower', x: 1210, y: 4350, w: 230, h: 220 },
  { type: 'lavender', x: 960, y: 4600, w: 470, h: 235, r: 12 },

  { type: 'pasture', x: 345, y: 4990, w: 235, h: 210, r: 10 },
  { type: 'wheat', x: 600, y: 4990, w: 265, h: 210, r: 10 },
  { type: 'veggie', x: 345, y: 5230, w: 520, h: 160, r: 10 },

  { type: 'veggie', x: 960, y: 4990, w: 230, h: 210, r: 10 },
  { type: 'sunflower', x: 1210, y: 4990, w: 240, h: 210 },
  { type: 'lavender', x: 960, y: 5230, w: 470, h: 160, r: 12 },

  { type: 'wheat', x: 350, y: 5600, w: 430, h: 230, r: 10 },
  { type: 'lavender', x: 350, y: 5860, w: 220, h: 210, r: 12 },
  { type: 'tulips', x: 650, y: 5860, w: 190, h: 190, round: true },

  { type: 'pasture', x: 960, y: 5600, w: 490, h: 235, r: 10 },
  { type: 'veggie', x: 960, y: 5865, w: 230, h: 205, r: 10 },
  { type: 'sunflower', x: 1235, y: 5865, w: 220, h: 205 }
];

/* ------------------------------------------------------------------ */
/*  Zones, borden en bewoners                                          */
/* ------------------------------------------------------------------ */

export const expansion2Zones = [
  { id: 'bollenvallei', name: 'Bollenvallei', x0: 0, y0: 3600, x1: 1500, y1: 4500 },
  { id: 'wilgenmeer', name: 'Wilgenmeer', x0: 1500, y0: 3600, x1: 3000, y1: 4500 },
  { id: 'zuidkaai', name: 'Zuidkaai', x0: 3000, y0: 3600, x1: 4800, y1: 4500 },

  // Nieuwe zuidelijke band: boerenland in het westen, stad aan zee in het oosten
  // en een groot woud dat het zuiden en de middenstrook vult.
  { id: 'klaverweiden', name: 'Klaverweiden', x0: 0, y0: 4500, x1: 1500, y1: 6150 },
  { id: 'middenwoud', name: 'Middenwoud', x0: 1500, y0: 4500, x1: 3000, y1: 6150 },
  { id: 'zonnehaven', name: 'Zonnehaven', x0: 3000, y0: 4500, x1: 4800, y1: 6150 },
  { id: 'zuidwoud', name: 'Groot Zuidwoud', x0: 0, y0: 6150, x1: 4800, y1: 7600 }
];

export const expansion2Signs = [
  { x: 1542, y: 3628, label: 'Bollenvallei', title: 'Bollenvallei', text: 'Achter de oude zuidweg ligt de Bollenvallei: velden vol tulpen, een molen en het gezellige dorpje Bollendam.' },
  { x: 2320, y: 3620, label: 'Wilgenmeer', title: 'Wilgenmeer', text: 'Een spiegel glad meer met een rond wandelpad, een theepaviljoen en een groene gazebo aan de westoever.' },
  { x: 3062, y: 3628, label: 'Zuidkaai', title: 'Zuidkaai', text: 'Vissersdorp aan de zuidkust. Loop langs de winkels op het plein naar de vuurtoren en het strand.' },

  { x: 360, y: 4588, label: 'Klaverweiden', title: 'Klaverweiden', text: 'Boerenland vol akkers, weilanden en kronkelende landweggetjes. Volg de lanen langs de boerderijen en proef de oogst.' },
  { x: 770, y: 5572, label: 'Boerderij Klaverzicht', title: 'Boerderij Klaverzicht', text: 'Vers van het land: melk, kaas en groenten gaan rechtstreeks van de Klaverweiden naar de keukens van Zonnehaven.' },
  { x: 3050, y: 4438, label: 'Zonnehaven', title: 'Zonnehaven', text: 'Bruisende badstad aan zee. Winkels, nachtclubs, restaurants en appartementen liggen rond de boulevards; het strand is om de hoek.' },
  { x: 4550, y: 5010, label: 'Strandpromenade', title: 'Strandpromenade Zonnehaven', text: 'Langs de promenade loop je van de stad naar zee. Zoek een plekje op het strand of strijk neer bij een van de terrassen.' },
  { x: 1556, y: 6028, label: 'Groot Zuidwoud', title: 'Groot Zuidwoud', text: 'Een uitgestrekt bos met onverharde paden. Trek de natuur in en volg de bospaden naar de boswachtershut en de zuidkust.' }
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
    : `Duinwoning Zuid ${i - 5}`;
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

/* --- Klaverweiden: twee boerenerven. --- */
const laneFront = (roadY, h, roadW = 92, gap = 34) => roadY - (h + 18 + roadW / 2 + gap) / S;
const cityFront = (streetY, h, gap = 36) => roadY(streetY, h, gap);

function roadY(streetY, h, gap) {
  return streetY - (h + 18 + 58 + gap) / S;
}

function barnB(id, name, cxBase, yBase, w, h, st, extra = {}) {
  return {
    id, kind: 'barn', name, x: cxBase - w / (2 * S), y: yBase, w, h,
    roof: '#9c3f35', roof2: '#7c2e28', wall: '#c0483a', accent: '#fff3df', icon: 'barn', ...st, ...extra
  };
}

list.push({
  id: 'klaverFarmhouse', kind: 'farmhouse', name: 'Boerderij Klaverzicht',
  x: 470 - 160 / (2 * S), y: laneFront(5520, 120), w: 160, h: 120,
  roof: '#c96545', roof2: '#a54d33', wall: '#f6ead0', accent: '#4f8a7d', windowGlow: true,
  blurb: 'Melkveebedrijf midden in de Klaverweiden, met verse melk en kaas voor de stad.'
});
list.push(barnB(
  'klaverBarn', 'Schuur Klaverzicht', 650, laneFront(5520, 150), 210, 150, { wall: '#c0483a' }
));
list.push({
  id: 'witteFarmhouse', kind: 'farmhouse', name: 'Zuivelboerderij De Witte Klaver',
  x: 1110 - 150 / (2 * S), y: laneFront(5520, 116), w: 150, h: 116,
  roof: '#4f7fa8', roof2: '#3b6488', wall: '#f6e8cf', accent: '#ffd166', windowGlow: true,
  blurb: 'Witte hoeve met koeien in de wei en dagverse zuivel in de stalwinkel.'
});
list.push(barnB(
  'witteBarn', 'Melkschuur De Witte Klaver', 1320, laneFront(5520, 144), 196, 144,
  { roof: '#4f7fa8', roof2: '#3b6488', wall: '#dbe7ee' }
));

/* --- Zonnehaven: dichte badstad met appartementen, winkels, uitgaansleven en landmarks. --- */
const CITY_APT_NAMES = [
  'Appartementen Zeebries', 'Residentie Zonnehaven', 'De Boulevards', 'Duinresidentie',
  'Parelhof', 'Appartementen De Branding', 'Residentie Zuidstrand', 'Hof van Zonnehaven',
  'De Kade', 'Boulevardresidentie', 'Zeezichtflats', 'Torenzicht', 'Strandhof',
  'Residentie De Zeevonk', 'Appartementen Het Duin', 'De Zonneflat', 'Appartementen De Promenade',
  'Zout & Steen', 'Residentie Belvédère', 'De Golfbreker', 'Appartementen Horizon',
  'Residentie Zuid', 'Het Strandpaleis', 'Appartementen De Meeuw', 'Residentie De Branding',
  'Zeejuweel', 'De Duinrand', 'Appartementen Schelp & Zon', 'Residentie Boulevard Zuid',
  'De Zeeterras', 'Hof van de Kade', 'Appartementen De Vuurtoren', 'Residentie Parelstrand',
  'De Zonnehoek', 'Appartementen Waterzicht', 'Residentie Het Zand', 'De Badplaats',
  'Groot Zeezicht', 'Kleine Parel', 'Residentie De Promenade', 'Appartementen Zoutwater',
  'Hof van de Branding', 'De Strandflats'
];

let cityAptCount = 0;
// Gelijke boulevardrijen krijgen toch verschillende hoogtes: zo ontstaat een
// levendige skyline met lage hoekpanden, middelhoge flats en echte torens.
const APT_HEIGHT_BOOST = [0, 12, 28, 6, 42, 18, 0, 24, 52, 10, 34, 14, 46, 20, 38, 4];

function apartmentB(id, name, cxBase, yBase, w, h, style, extra = {}) {
  const st = HOUSE_STYLES[style % HOUSE_STYLES.length];
  const levels = extra.levels ?? Math.max(2, Math.min(6, Math.round((h - 48) / 20)));
  // Zes woonlagen krijgen altijd een lift; bij vijf lagen houden smallere,
  // historische panden een trap (portiekflat) en krijgen bredere flats een lift.
  const useLift = extra.elevator ?? (levels >= 6 || (levels === 5 && w >= 150 && style % 3 !== 1));
  return {
    id, kind: 'house', name, x: cxBase - w / (2 * S), y: yBase, w, h,
    ...st, roofStyle: 'flat', upperRow: true, windowGlow: true,
    levels,
    elevator: useLift,
    stairs: extra.stairs ?? !useLift,
    ...extra
  };
}

function cityApt(cxBase, streetY, w, h, style = 0, extra = {}) {
  const idx = cityAptCount++;
  const round = Math.floor(idx / CITY_APT_NAMES.length);
  const suffix = ['', ' II', ' III', ' IV', ' V', ' VI'][round] ?? ` ${round + 1}`;
  const boost = APT_HEIGHT_BOOST[(idx * 5 + style) % APT_HEIGHT_BOOST.length];
  const hh = h + boost;
  list.push(apartmentB(
    `zhApt${idx + 1}`, `${CITY_APT_NAMES[idx % CITY_APT_NAMES.length]}${suffix}`,
    cxBase, cityFront(streetY, hh), w, hh, style, extra
  ));
}

function cityShop(id, name, icon, awning, roof, roof2, cxBase, streetY, w, h, extra = {}) {
  list.push(shopB(id, name, 'shop', icon, awning, roof, roof2, cxBase, cityFront(streetY, h), w, h, extra));
}

// Eerste boulevard (y = 4570): stadhuis, bakkerij, speelgoedwinkel en de eerste woonblokken.
cityApt(3060, 4570, 160, 108, 4);
cityShop('zhBakkerij', 'Bakkerij De Zeevonk', 'croissant', ['#ffd166', '#fff6e5'],
  '#e58a3d', '#c56e28', 3150, 4570, 136, 86, { blurb: 'Krokante broodjes en zeezoutbrood, elke ochtend vers uit de oven.' });
cityApt(3240, 4570, 158, 106, 1);
list.push({
  id: 'zhStadhuis', kind: 'townhall', name: 'Stadhuis Zonnehaven',
  x: 3330 - 236 / (2 * S), y: cityFront(4570, 136), w: 236, h: 136,
  roof: '#c9583c', roof2: '#a3422d', wall: '#fff1dc', accent: '#f2b33d', icon: 'clock',
  roofStyle: 'tower', facadeRise: 26, stoneTrim: true, windowGlow: true,
  blurb: 'Het trotse stadhuis aan het fonteinplein van Zonnehaven.'
});
cityApt(3425, 4570, 154, 102, 6);
cityShop('zhSpeelgoed1', 'Speelgoedwinkel De Blokkenboot', 'toy', ['#ffd166', '#fff7ea'],
  '#2f8f9a', '#226b75', 3506, 4570, 132, 88, { blurb: 'Blokken, poppen, bootjes en spelletjes voor regenachtige middagen.' });
cityApt(3660, 4570, 166, 110, 0);
cityShop('zhRestaurant1', 'Restaurant Zeezicht', 'dining', ['#ef6f5b', '#fff4e2'],
  '#b84a3c', '#94382d', 3745, 4570, 148, 90, { blurb: 'Verse vis, pasta en een terras met uitzicht op de branding.' });
cityApt(3835, 4570, 164, 108, 2);
cityShop('zhBoetiek1', 'Boetiek Zonnehaven', 'flower', ['#f7b4c8', '#fff7ef'],
  '#cf5d80', '#aa4665', 3920, 4570, 130, 86, { blurb: 'Zomermode, zonnebrillen en strandkleding in hartje Zonnehaven.' });
cityApt(4000, 4570, 164, 112, 3);
cityApt(4085, 4570, 158, 104, 5);
cityApt(4160, 4570, 140, 98, 0);
cityApt(4260, 4570, 156, 106, 1);
cityApt(4350, 4570, 164, 108, 4);
cityApt(4440, 4570, 136, 98, 6);
cityApt(4550, 4570, 116, 96, 2);

// Tweede boulevard (y = 4930): nachtclub, brasserie, ijssalon en het Grand Hotel.
cityApt(3065, 4930, 158, 106, 5);
cityShop('zhClub1', 'Nachtclub De Late Golf', 'moon', ['#7b4fa0', '#f6d7ff'],
  '#3c2c5c', '#281d42', 3155, 4930, 148, 92, { blurb: 'Dans tot diep in de nacht op de muziek van de boulevard.' });
cityApt(3245, 4930, 162, 110, 0);
cityShop('zhBrasserie', 'Brasserie De Boulevards', 'dining', ['#ef6f5b', '#fff4e2'],
  '#b84a3c', '#94382d', 3335, 4930, 150, 90, { blurb: 'Stoofvlees, mosselen en een glas witte wijn aan de boulevard.' });
cityApt(3425, 4930, 164, 108, 3);
cityShop('zhIjs', 'IJssalon Zonnehaven', 'icecream', ['#45b8bd', '#fff7ea'],
  '#2f9aa0', '#237c82', 3512, 4930, 134, 86, { blurb: 'Zelfgedraaid zee-ijs en zonnige coupes voor op de promenade.' });
cityApt(3665, 4930, 166, 110, 2);
cityShop('zhBloemen', 'Bloemenatelier Zeebloem', 'flower', ['#f7b4c8', '#fff7ef'],
  '#cf5d80', '#aa4665', 3750, 4930, 132, 86, { blurb: 'Boeketten en planten voor op het balkon of in de vensterbank.' });
cityApt(3835, 4930, 164, 108, 6);
cityShop('zhClub2', 'Club Zoutwater', 'moon', ['#2f7d94', '#d9f5ff'],
  '#244a68', '#183249', 3925, 4930, 146, 92, { blurb: 'Cocktails, dj-sets en uitzicht over de haven van Zonnehaven.' });
cityApt(4015, 4930, 164, 112, 1);
cityApt(4098, 4930, 150, 102, 4);
list.push(apartmentB(
  'zhHotel', 'Grand Hotel Zonnehaven', 4265, cityFront(4930, 156), 198, 156, 0,
  { roofStyle: 'flat', accent: '#f2b33d', levels: 6, elevator: true, stairs: false,
    blurb: 'Het statige grand hotel met uitzicht over zee en boulevard.' }
));
cityApt(4370, 4930, 160, 108, 0);
cityApt(4446, 4930, 128, 100, 3);
cityApt(4552, 4930, 116, 98, 5);

// Derde boulevard (y = 5290): tweede speelgoedzaak, bistro, modehuis en museum.
cityApt(3060, 5290, 160, 108, 2);
cityShop('zhSpeelgoed2', 'Speelgoedpaleis Het Blokkenhuis', 'toy', ['#ffd166', '#fff7ea'],
  '#e06a4f', '#bd533b', 3150, 5290, 146, 90, { blurb: 'Het grootste speelgoedpaleis van de kust, van treinen tot teddyberen.' });
cityApt(3240, 5290, 164, 110, 5);
cityShop('zhBistro', 'Bistro Aan Zee', 'dining', ['#45b8bd', '#fff7ea'],
  '#2f7d75', '#225d57', 3330, 5290, 146, 88, { blurb: 'Franse klassiekers en dagverse vis, vlak bij de promenade.' });
cityApt(3425, 5290, 166, 110, 0);
cityApt(3515, 5290, 144, 100, 3);
cityApt(3665, 5290, 168, 110, 6);
cityShop('zhMode', 'Modehuis Zonnehaven', 'flower', ['#f7b4c8', '#fff7ef'],
  '#cf5d80', '#aa4665', 3750, 5290, 132, 86, { blurb: 'Nieuwe collecties, hoeden en tassen voor een avond uit.' });
list.push({
  id: 'zhMuseum', kind: 'museum', name: 'Museum Het Zoute Verleden',
  x: 3850 - 214 / (2 * S), y: cityFront(5290, 122), w: 214, h: 122,
  roof: '#3f6f86', roof2: '#2c5367', wall: '#f7ead2', accent: '#e9b44c', icon: 'museum',
  roofStyle: 'hip', facadeRise: 34, stoneTrim: true, brick: true, windowGlow: true,
  blurb: 'Scheepvaart, visserij en badkoorts: de geschiedenis van de kust in één museum.'
});
cityApt(3980, 5290, 164, 110, 4);
cityApt(4065, 5290, 160, 104, 1);
cityApt(4148, 5290, 146, 100, 2);
cityApt(4258, 5290, 154, 106, 5);
cityApt(4345, 5290, 162, 108, 0);
cityApt(4436, 5290, 138, 98, 3);
cityApt(4552, 5290, 116, 96, 1);
list.push(shopB(
  'zhStrandpaviljoen', 'Strandpaviljoen Zonnehaven', 'kiosk', 'icecream', ['#45b8bd', '#fff7ea'],
  '#e07a52', '#bd5f3d', 4652, 5372, 124, 86, { blurb: 'Strandstoelen, ijs en koude drankjes pal aan de vloedlijn.' }
));

// Vierde boulevard (y = 5650): warenhuis, café en nog een restaurant.
cityApt(3060, 5650, 160, 108, 6);
cityShop('zhWarenhuis', 'Warenhuis Zonnehaven', 'tag', ['#ffd166', '#fff7ea'],
  '#3f8f8c', '#2f6f6c', 3150, 5650, 170, 96, { blurb: 'Alles onder één dak: kleding, huishoudspullen en cadeaus.' });
cityApt(3245, 5650, 162, 110, 2);
cityShop('zhCafe', 'Café De Boulevards', 'cup', ['#ffd166', '#fff7ea'],
  '#2f8a80', '#246c64', 3335, 5650, 138, 86, { blurb: 'Koffie, gebak en een zonnig terras midden in de stad.' });
cityApt(3425, 5650, 166, 110, 1);
cityApt(3515, 5650, 144, 100, 4);
cityApt(3665, 5650, 168, 110, 0);
cityApt(3750, 5650, 162, 108, 3);
cityShop('zhRestaurant2', 'Restaurant De Zoute Tafel', 'dining', ['#ef6f5b', '#fff4e2'],
  '#b84a3c', '#94382d', 3835, 5650, 148, 90, { blurb: 'Proefmenu met vis uit de regio en groenten van de Klaverweiden.' });
cityApt(3925, 5650, 166, 112, 5);
cityApt(4010, 5650, 160, 104, 2);
cityApt(4095, 5650, 156, 102, 6);
cityApt(4260, 5650, 156, 106, 4);
cityApt(4345, 5650, 162, 108, 1);
cityApt(4436, 5650, 138, 98, 0);
cityApt(4552, 5650, 116, 98, 3);

// Vijfde boulevard (y = 6010): tuincentrum, brasserie en de zuidelijke stadsrand.
cityApt(3060, 6010, 160, 108, 0);
cityShop('zhTuin', 'Tuincentrum De Groene Zoom', 'flower', ['#8fc98a', '#f7fff0'],
  '#4f8a5c', '#3a6d45', 3150, 6010, 146, 88, { blurb: 'Planten, potgrond en tuinmeubels voor wie het groen de stad in haalt.' });
cityApt(3240, 6010, 164, 108, 4);
cityApt(3335, 6010, 160, 104, 1);
cityApt(3425, 6010, 166, 110, 6);
cityApt(3512, 6010, 146, 100, 2);
cityApt(3662, 6010, 168, 110, 3);
cityShop('zhBrasserie2', 'Brasserie Strandlust', 'dining', ['#ef6f5b', '#fff4e2'],
  '#b84a3c', '#94382d', 3748, 6010, 150, 90, { blurb: 'Lunch, taart en zeezicht aan de rand van het Zuidwoud.' });
cityApt(3835, 6010, 164, 108, 5);
cityApt(3920, 6010, 160, 104, 0);
cityApt(4005, 6010, 166, 110, 1);
cityApt(4090, 6010, 156, 102, 4);
cityApt(4260, 6010, 156, 106, 2);
cityApt(4345, 6010, 162, 108, 5);
cityApt(4436, 6010, 138, 98, 6);
cityApt(4552, 6010, 116, 96, 0);

// Zesde rij: buurtflats en kleine zaken langs de smalle lanen tussen de
// boulevards. Zo krijgt elke laan een eigen gevelwand en oogt de stad voller.
// Eerste laan (y = 4770): tussen de eerste en tweede boulevard.
cityApt(3060, 4770, 148, 96, 2);
cityApt(3178, 4770, 138, 90, 5);
cityApt(3660, 4770, 160, 104, 4);
cityApt(3752, 4770, 150, 98, 0);
cityShop('zhKoffiebar', 'Café De Binnenplaats', 'cup', ['#ffd166', '#fff7ea'],
  '#2f8a80', '#246c64', 3842, 4770, 142, 88, { blurb: 'Koffie en warme appeltaart in een rustig steegje achter de boulevard.' });
cityApt(3932, 4770, 152, 96, 1);
cityApt(4022, 4770, 156, 100, 3);
cityApt(4112, 4770, 150, 104, 5);
cityApt(4262, 4770, 150, 98, 2);
cityApt(4352, 4770, 152, 102, 0);
cityApt(4440, 4770, 136, 94, 6);
cityApt(4552, 4770, 116, 96, 4);

// Tweede laan (y = 5110): tussen de tweede en derde boulevard.
cityApt(3060, 5110, 150, 98, 6);
cityApt(3150, 5110, 150, 102, 2);
cityShop('zhBoekhandel', 'Boekhandel Zeevonk', 'tag', ['#45b8bd', '#fff7ea'],
  '#2f7d75', '#225d57', 3240, 5110, 146, 88, { blurb: 'Romans, reisgidsen en kinderboeken in een gezellige buurtwinkel.' });
cityApt(3330, 5110, 150, 100, 1);
cityApt(3418, 5110, 152, 104, 0);
cityApt(3508, 5110, 140, 94, 3);
cityApt(3685, 5110, 110, 90, 5);
cityShop('zhBanket', 'Banketbakkerij Het Laantje', 'croissant', ['#ffd166', '#fff6e5'],
  '#e58a3d', '#c56e28', 4090, 5110, 130, 86, { blurb: 'Klein banketbakkersatelier met taartjes, koekjes en kaneelbroodjes.' });
cityApt(4262, 5110, 152, 98, 4);
cityApt(4352, 5110, 150, 102, 6);
cityApt(4440, 5110, 136, 94, 2);
cityApt(4552, 5110, 116, 96, 0);

// Derde, gebogen laan (y = 5450/5515): kronkelend langs de binnenblokken.
cityApt(3060, 5450, 148, 94, 1);
cityApt(3152, 5450, 128, 90, 5);
cityApt(3435, 5515, 122, 88, 0);
cityApt(3528, 5515, 112, 92, 3);
cityApt(3685, 5515, 152, 100, 2);
cityApt(3773, 5515, 150, 96, 4);
cityApt(3861, 5515, 152, 102, 6);
cityApt(4262, 5450, 152, 96, 3);
cityShop('zhBoetiek2', 'Boetiek Het Steegje', 'flower', ['#f7b4c8', '#fff7ef'],
  '#cf5d80', '#aa4665', 4352, 5450, 142, 88, { blurb: 'Handgemaakte sieraden, tassen en zomerjurken in hartje Zonnehaven.' });
cityApt(4440, 5450, 136, 92, 1);
cityApt(4552, 5450, 116, 94, 4);

// Vierde laan (y = 5800): tussen de vierde en vijfde boulevard.
cityApt(3060, 5800, 150, 98, 5);
cityApt(3150, 5800, 152, 102, 0);
cityApt(3240, 5800, 148, 96, 2);
cityApt(3330, 5800, 150, 100, 4);
cityShop('zhBloemen2', 'Bloemenstal De Zonnesteeg', 'flower', ['#f7b4c8', '#fff7ef'],
  '#cf5d80', '#aa4665', 3418, 5800, 140, 86, { blurb: 'Verse boeketten en planten voor op het balkon of de vensterbank.' });
cityApt(3508, 5800, 140, 94, 1);
cityApt(3940, 5800, 120, 90, 4);
cityShop('zhSpeelgoed3', 'Speelgoedwinkel De Blokkensteeg', 'toy', ['#ffd166', '#fff7ea'],
  '#2f8f9a', '#226b75', 4050, 5800, 146, 88, { blurb: 'Houten blokken, poppen en bordspellen voor jonge speurneuzen.' });
cityApt(4138, 5800, 120, 90, 5);
cityApt(4262, 5800, 152, 100, 1);
cityApt(4352, 5800, 150, 102, 3);
cityApt(4440, 5800, 136, 94, 6);
cityApt(4552, 5800, 116, 96, 0);

/* --- Groot Zuidwoud: twee hutten in open plekken van het bos. --- */
list.push({
  id: 'boswacht', kind: 'cottage', name: 'Boswachtershut Zuidwoud',
  x: 2200 - 132 / (2 * S), y: 7290, w: 132, h: 104,
  roof: '#6c8c57', roof2: '#527244', wall: '#e9d7b5', accent: '#d39b4a', windowGlow: true,
  blurb: 'Het uitvalsbasisje van de boswachter, midden tussen de oude eiken.'
});
list.push({
  id: 'boshut', kind: 'cottage', name: 'Hut Aan De Zuidrand',
  x: 4050 - 124 / (2 * S), y: 7160, w: 124, h: 100,
  roof: '#8a5a3c', roof2: '#6b432c', wall: '#ead8b8', accent: '#e0aa55', windowGlow: true,
  blurb: 'Een rustige boswachtershut aan de zuidrand, vlak bij de kustpaden.'
});

/* --- Regionale landmarks in de zuidelijke streken --- */
function landmark2(id, name, kind, xFinal, yFinal, w, h, extra = {}) {
  return {
    id, kind, name, x: xFinal / S, y: yFinal / S, w, h,
    windowGlow: true, ...extra
  };
}

list.push(landmark2(
  'bollenKerk', 'Bollenkerk', 'church', 2800, 12664, 164, 106, {
    roof: '#c9657d', roof2: '#a44b60', wall: '#f6ead2', accent: '#e9b44c', icon: 'cross',
    roofStyle: 'gable', facadeRise: 36, brick: true, steppedGable: true, stoneTrim: true,
    blurb: 'De bloemenkerk aan het plein van Bollendam, met hoge spitsboogvensters.'
  }
));
list.push(landmark2(
  'zkKerk', 'Visserskerk Zuidkaai', 'church', 12067, 12664, 164, 106, {
    roof: '#3f6f86', roof2: '#2c5367', wall: '#f2e7d4', accent: '#e9b44c', icon: 'cross',
    roofStyle: 'cross', facadeRise: 34, stoneTrim: true,
    blurb: 'De witte visserskerk aan het plein van Zuidkaai, vlak bij de haven.'
  }
));
list.push(landmark2(
  'bosKapel', 'Boskapel van het Zuidwoud', 'church', 7540, 22038, 128, 88, {
    roof: '#6c8c57', roof2: '#527244', wall: '#efe2ca', accent: '#d39b4a', icon: 'cross',
    roofStyle: 'gable', facadeRise: 28, timberFrame: true,
    blurb: 'Een stil kapelletje langs de bospaden van het Groot Zuidwoud.'
  }
));

// Regionale gevels en daken in de zuidelijke streken: baksteen en trapgevels
// in Bollendam, zeegevels en steenbanden in Zuidkaai, en badstadsgevels in Zonnehaven.
const arch2Hash = (id) => {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (Math.imul(h, 31) + id.charCodeAt(i)) >>> 0;
  return h;
};
for (const b of list) {
  if (b.kind === 'church' || b.kind === 'museum' || b.kind === 'townhall') continue;
  const hh = arch2Hash(b.id);
  if (b.id.startsWith('hb') || b.id.startsWith('bollen')) {
    if (b.kind === 'house') {
      b.brick = true;
      if (hh % 3 === 0) { b.roofStyle = 'gable'; b.steppedGable = true; }
      else if (hh % 3 === 1) { b.roofStyle = 'gable'; }
      if (hh % 4 === 0) b.stoneTrim = true;
    } else if (b.kind === 'shop') {
      b.brick = true;
      if (hh % 2 === 0) { b.roofStyle = 'gable'; b.steppedGable = true; }
    }
  } else if (b.id.startsWith('zk') || b.id.startsWith('zuid')) {
    if (b.kind === 'house') {
      if (hh % 2 === 0) { b.roofStyle = 'gable'; b.seasideGable = true; b.stoneTrim = true; }
      else if (hh % 3 === 0) { b.roofStyle = 'gable'; b.brick = true; b.seasideGable = true; }
      else b.stoneTrim = true;
      if (hh % 5 === 0) b.brick = true;
    } else if (b.kind === 'shop') {
      b.brick = hh % 2 === 0;
      if (hh % 3 === 0) { b.roofStyle = 'gable'; b.seasideGable = true; }
      if (hh % 4 === 0) b.stoneTrim = true;
    }
  } else if (b.id.startsWith('zh')) {
    if (b.kind === 'shop') {
      b.brick = hh % 2 === 0;
      if (hh % 3 === 0 && b.roofStyle !== 'flat') { b.roofStyle = 'gable'; b.seasideGable = true; }
      if (hh % 4 === 0) b.stoneTrim = true;
    } else if (b.kind === 'house' && b.roofStyle !== 'flat') {
      if (hh % 2 === 0) b.seasideGable = true;
      else b.stoneTrim = true;
    }
  }
}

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
  ep('fountain', 955, 4132, { r: 28, variant: 'tulip' }, circle(29)),
  ep('statue', 976, 4136, { r: 16, variant: 'tulip' }, circle(17)),
  ep('stall', 890, 4090, { w: 64, h: 40, colors: ['#f7b4c8', '#fff2de'], goods: 'flowers', icon: 'flower' }, rect(64, 40)),
  ep('stall', 1020, 4090, { w: 64, h: 40, colors: ['#ffd166', '#fff2de'], goods: 'flowers', icon: 'flower' }, rect(64, 40)),
  ep('table', 880, 4165, { r: 14, parasol: '#ff7b5a', parasol2: '#fff4e2' }, circle(10)),
  ep('table', 1030, 4165, { r: 14, parasol: '#3ba7a3', parasol2: '#fff4e2' }, circle(10)),
  ep('bench', 960, 4196, { angle: 0, color: '#c98d55' }, circle(9)),
  ep('flowerbed', 860, 4120, { r: 14, colors: ['#ffd166', '#ff9fb5', '#fff2f0'] }),
  ep('flowerbed', 1050, 4120, { r: 14, colors: ['#c5b3ff', '#ffd166', '#fff5e2'] }),
  ep('bin', 1052, 4196, {}, circle(5)),

  /* --- Wilgenmeer: terras, westoever en noordoever --- */
  ep('statue', 2250, 3688, { r: 19, variant: 'oak' }, circle(20)),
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
  ep('fountain', 3795, 4132, { r: 28, variant: 'fish' }, circle(29)),
  ep('statue', 3815, 4136, { r: 16, variant: 'fish' }, circle(17)),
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
  ep('bench', 4560, 4372, { angle: 0, color: '#c98d55' }, circle(9)),

  /* --- Klaverweiden: molen, boerenerven en akkers --- */
  ep('windmill', 160, 5700, { r: 38 }, circle(38)),
  ep('farmstand', 560, 5572, { w: 60, h: 34 }, rect(60, 34)),
  ep('cart', 620, 5574, { r: 24 }, circle(19)),
  ep('barrel', 700, 5570, { r: 12 }, circle(11)),
  ep('woodpile', 545, 5470, { r: 22 }, circle(10)),
  ep('crate', 585, 5490, { s: 20, color: '#c99a5e', kind: 'produce' }, circle(13)),
  ep('haybale', 400, 4440, { r: 15 }, circle(14)),
  ep('haybale', 520, 4510, { r: 15 }, circle(14)),
  ep('haybale', 420, 5130, { r: 15 }, circle(14)),
  ep('haybale', 1120, 5660, { r: 15 }, circle(14)),
  ep('haybale', 1380, 5710, { r: 15 }, circle(14)),
  ep('scarecrow', 700, 4460, { hat: '#e9c56b' }, circle(7)),
  ep('scarecrow', 460, 5060, { hat: '#f2b33d' }, circle(7)),
  ep('scarecrow', 1200, 5750, { hat: '#e9c56b' }, circle(7)),
  ep('flowerbed', 210, 5610, { r: 14, colors: ['#ffd166', '#ff9fb5', '#fff2f0'] }),
  ep('bench', 175, 5628, { angle: 0.5, color: '#c98d55' }, circle(9)),

  /* --- Zonnehaven: stadhuisplein --- */
  ep('fountain', 3315, 4374, { r: 26, variant: 'compass' }, circle(27)),
  ep('statue', 3295, 4374, { r: 17, variant: 'compass' }, circle(18)),
  ep('table', 3210, 4374, { r: 14, parasol: '#ff7b5a', parasol2: '#fff4e2' }, circle(10)),
  ep('table', 3420, 4374, { r: 14, parasol: '#3ba7a3', parasol2: '#fff4e2' }, circle(10)),
  ep('bench', 3315, 4328, { angle: 0, color: '#c98d55' }, circle(9)),
  ep('bench', 3315, 4420, { angle: Math.PI, color: '#c98d55' }, circle(9)),
  ep('planter', 3175, 4330, { w: 44, h: 20, colors: ['#ffd166', '#ff8a5b', '#fff3e0'] }, rect(44, 20)),
  ep('planter', 3455, 4330, { w: 44, h: 20, colors: ['#f7b4c8', '#ffd166', '#8ecbff'] }, rect(44, 20)),
  ep('flowerbed', 3175, 4418, { r: 14, colors: ['#ffd166', '#ff9fb5', '#fff2f0'] }),
  ep('flowerbed', 3455, 4418, { r: 14, colors: ['#c5b3ff', '#ffd166', '#fff5e2'] }),

  /* --- Zonnehaven: drie buurtpleintjes tussen de boulevards --- */
  ep('statue', 3354, 4743, { r: 15, variant: 'flower' }, circle(16)),
  ep('table', 3300, 4745, { r: 14, parasol: '#ffd166', parasol2: '#fff4e2' }, circle(10)),
  ep('table', 3440, 4745, { r: 14, parasol: '#cf5d80', parasol2: '#fff4e2' }, circle(10)),
  ep('bench', 3370, 4692, { angle: 0, color: '#c98d55' }, circle(9)),
  ep('bench', 3370, 4794, { angle: Math.PI, color: '#c98d55' }, circle(9)),
  ep('flowerbed', 3290, 4698, { r: 13, colors: ['#ffd166', '#ff9fb5', '#fff2f0'] }),
  ep('flowerbed', 3450, 4698, { r: 13, colors: ['#c5b3ff', '#ffd166', '#fff5e2'] }),
  ep('flowerbed', 3370, 4743, { r: 14, colors: ['#ff9fb5', '#fff5e2', '#ffd166'] }),

  ep('statue', 3880, 5103, { r: 18, variant: 'wave' }, circle(19)),
  ep('table', 3815, 5110, { r: 14, parasol: '#45b8bd', parasol2: '#fff4e2' }, circle(10)),
  ep('table', 3945, 5110, { r: 14, parasol: '#f2b33d', parasol2: '#fff4e2' }, circle(10)),
  ep('bench', 3880, 5055, { angle: 0, color: '#c98d55' }, circle(9)),
  ep('bench', 3880, 5155, { angle: Math.PI, color: '#c98d55' }, circle(9)),
  ep('flowerbed', 3785, 5062, { r: 12, colors: ['#ffd166', '#ff9fb5', '#fff2f0'] }),
  ep('flowerbed', 3975, 5062, { r: 12, colors: ['#c5b3ff', '#ffd166', '#fff5e2'] }),
  ep('bin', 3988, 5148, {}, circle(5)),

  ep('statue', 3750, 5823, { r: 18, variant: 'star' }, circle(19)),
  ep('table', 3685, 5825, { r: 14, parasol: '#ff7b5a', parasol2: '#fff4e2' }, circle(10)),
  ep('table', 3815, 5825, { r: 14, parasol: '#3ba7a3', parasol2: '#fff4e2' }, circle(10)),
  ep('bench', 3750, 5772, { angle: 0, color: '#c98d55' }, circle(9)),
  ep('bench', 3750, 5874, { angle: Math.PI, color: '#c98d55' }, circle(9)),
  ep('flowerbed', 3662, 5780, { r: 12, colors: ['#ffd166', '#ff9fb5', '#fff2f0'] }),
  ep('flowerbed', 3838, 5780, { r: 12, colors: ['#c5b3ff', '#ffd166', '#fff5e2'] }),
  ep('bin', 3858, 5864, {}, circle(5)),

  /* --- Zonnehaven: strandpromenade en strand --- */
  ep('telescope', 4626, 4470, { angle: -0.3 }, circle(6)),
  ep('bench', 4628, 4660, { angle: -Math.PI / 2, color: '#c98d55' }, circle(9)),
  ep('bench', 4628, 4880, { angle: -Math.PI / 2, color: '#c98d55' }, circle(9)),
  ep('bench', 4628, 5140, { angle: -Math.PI / 2, color: '#c98d55' }, circle(9)),
  ep('bench', 4628, 5520, { angle: -Math.PI / 2, color: '#c98d55' }, circle(9)),
  ep('bench', 4628, 5840, { angle: -Math.PI / 2, color: '#c98d55' }, circle(9)),
  ep('bin', 4632, 4620, {}, circle(5)),
  ep('bin', 4632, 5560, {}, circle(5)),
  ep('beachset', 4640, 4560, { color: '#ff7b5a' }),
  ep('beachset', 4650, 4740, { color: '#3ba7a3' }),
  ep('beachset', 4645, 4810, { color: '#ffd166' }),
  ep('beachset', 4652, 5040, { color: '#9a7bd0' }),
  ep('beachset', 4648, 5120, { color: '#ff7b5a' }),
  ep('beachset', 4654, 5280, { color: '#3ba7a3' }),
  ep('beachset', 4648, 5450, { color: '#f2b33d' }),
  ep('beachset', 4656, 5620, { color: '#ff7b5a' }),
  ep('beachset', 4652, 5760, { color: '#9a7bd0' }),
  ep('beachset', 4658, 5950, { color: '#3ba7a3' }),
  ep('beachset', 4650, 6060, { color: '#ffd166' }),

  /* --- Groot Zuidwoud: boswachterspost en kampeerplek aan de bospaden --- */
  ep('woodpile', 2128, 7302, { r: 22 }, circle(10)),
  ep('mushrooms', 2470, 6975, { r: 14 }),
  ep('tent', 2960, 6950, { angle: 0.4, color: '#e07a52', color2: '#f7d9a8' }, circle(22)),
  ep('campfire', 3020, 6990, {}, circle(16)),
  ep('bench', 2905, 6995, { angle: -0.6, color: '#c98d55' }, circle(9))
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
  },
  {
    id: 'marieke', name: 'Boerin Marieke', role: 'Melkveehouder', x: 515, y: 5556, facing: 0.2, scale: 0.98,
    look: { jacket: '#6f9a5f', pants: '#4f5f6b', skin: '#f2c19d', hair: '#8a5a3a', hatKind: 'straw', hatColor: '#e8c16b', shirt: '#fff1d6', hairLong: true },
    talk: () => ['Welkom in de Klaverweiden! Onze koeien grazen tussen de akkers en de molen draait elke dag.', 'De melk en kaas van Klaverzicht gaan rechtstreeks naar de restaurants en hotels van Zonnehaven. Volg de laan maar eens naar het zuiden!']
  },
  {
    id: 'zora', name: 'Stadsgids Zora', role: 'Stadsgids', x: 3370, y: 4768, facing: 0, scale: 0.98,
    look: { jacket: '#e0705a', pants: '#3f4f6b', skin: '#eab68f', hair: '#3d2a1f', hatKind: 'bun', shirt: '#fff3df', glasses: true, scarf: '#3f8f8c' },
    talk: () => ['Zonnehaven bruist! Tussen de boulevards vind je appartementen, winkels, restaurants en twee nachtclubs.', 'Loop oostwaarts naar de promenade en het strand, of bezoek het stadhuis en het museum aan de volgende straat.']
  },
  {
    id: 'jip', name: 'Strandgast Jip', role: 'Badgast', x: 4640, y: 4970, facing: 0.3, scale: 0.96,
    look: { jacket: '#ffb347', pants: '#3c7fa0', skin: '#f5c7a4', hair: '#d8b36a', hatKind: 'none', shirt: '#ffd9a0', sunglasses: true },
    talk: () => ['Dit strand is veel breder dan bij Zuidkaai! Je kunt uren langs de vloedlijn wandelen.', 'Bij het strandpaviljoen haal je ijs en koude limonade. En in de avond schijnt de vuurtoren over de baai.']
  },
  {
    id: 'hugoBos', name: 'Boswachter Hugo', role: 'Boswachter', x: 2140, y: 7275, facing: 0.4, scale: 0.99,
    look: { jacket: '#4f7a52', pants: '#5b4a3c', skin: '#eab68f', hair: '#7a4f35', hatKind: 'cap', hatColor: '#3f6b45', shirt: '#f5ecd4', beard: '#6b4a32' },
    talk: () => ['Het Groot Zuidwoud is het grootste bos van de vallei. Verdwaal gerust even tussen de oude eiken!', 'De onverharde bospaden brengen je overal: langs mijn hut, het kampvuur en helemaal naar de zuidkust. Trek wel stevige schoenen aan.']
  }
];
