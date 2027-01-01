import {
  TAU, clamp, dist, distToPolyline, pointInPolygon, mulberry32, rand, randInt, pick, pickOne
} from './utils.js';
import {
  expansionRoads, expansionLoops, expansionWater, expansionPaved, expansionPaths,
  expansionBuildings, expansionNpcs, expansionSigns, expansionZones
} from './expansion.js';
import {
  expansion2Roads, expansion2Loops, expansion2Water, expansion2Paved, expansion2Paths, expansion2Fields,
  expansion2Buildings, expansion2Npcs, expansion2Signs, expansion2Zones
} from './expansion2.js';
import { varietyBuildings, varietyPaths } from './variety.js';

export const BASE_W = 4800;
// Onder de oude vallei ligt nu een brede zuidelijke band: boerenland, badstad en bos.
export const BASE_H = 7600;
// De vallei is minstens tien keer zo groot in oppervlakte: elke as wordt met √10 (~3,16) vermenigvuldigd.
// Met de zuidelijke streken erbij is de speelbare wereld ruim 21× de oorspronkelijke oppervlakte.
export const WORLD_SCALE = Math.sqrt(10);
export const WORLD_W = Math.round(BASE_W * WORLD_SCALE); // 15179
export const WORLD_H = Math.round(BASE_H * WORLD_SCALE); // 24033
export const ROAD_W = 116;
export const EXT_W = 92;

/* ------------------------------------------------------------------ */
/*  Static map description                                             */
/* ------------------------------------------------------------------ */

export const roadsRaw = [
  // Main loop roads (traffic drives these)
  { id: 'HA', a: [700, 1300], b: [1500, 1300], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'AD', a: [1500, 1300], b: [3000, 1300], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'DJ', a: [3000, 1300], b: [3700, 1300], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'AB', a: [1500, 1300], b: [1500, 600], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'BC', a: [1500, 600], b: [3000, 600], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'CD', a: [3000, 600], b: [3000, 1300], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'DL', a: [3000, 1300], b: [3000, 500], w: 116, sidewalk: true, trimA: 66, trimB: 46 },
  { id: 'LK', a: [3000, 500], b: [3700, 500], w: 116, sidewalk: true, trimA: 46, trimB: 46 },
  { id: 'KJ', a: [3700, 500], b: [3700, 1300], w: 116, sidewalk: true, trimA: 46, trimB: 66 },
  { id: 'GH', a: [700, 1300], b: [700, 2200], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'FG', a: [1500, 2200], b: [700, 2200], w: 116, sidewalk: false, trimA: 66, trimB: 66 },
  { id: 'AF', a: [1500, 1300], b: [1500, 3400], w: 116, sidewalk: false, trimA: 66, trimB: 66 },
  { id: 'EF', a: [3000, 2200], b: [1500, 2200], w: 116, sidewalk: false, trimA: 62, trimB: 66 },
  { id: 'DE', a: [3000, 1300], b: [3000, 3400], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  // Zonnekust loop: boulevard along the lake, coastal road and beach lane
  { id: 'ZW', a: [1500, 3400], b: [3000, 3400], w: 116, sidewalk: false, trimA: 66, trimB: 66 },
  { id: 'ZO', a: [3000, 3400], b: [4500, 3400], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'OK', a: [3000, 1900], b: [4500, 1900], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  { id: 'KK', a: [4500, 1900], b: [4500, 3400], w: 116, sidewalk: true, trimA: 66, trimB: 66 },
  // Scenic dead-end extensions
  { id: 'Hwest', a: [700, 1300], b: [160, 1300], w: 92, sidewalk: false, trimA: 66, trimB: 26, ext: true },
  { id: 'Bnorth', a: [1500, 600], b: [1500, 148], w: 92, sidewalk: false, trimA: 66, trimB: 22, ext: true },
  ...expansionRoads,
  ...expansion2Roads
];

// Traffic loops are clockwise rounded rectangles. Inset 24 from the centre line.
export const loopSpecs = [
  { id: 'sw', x0: 724, y0: 1324, x1: 1476, y1: 2176, r: 38, seed: [1220, 1324], count: 5, kinds: ['car', 'van', 'pickup', 'car', 'truck'] },
  { id: 'ne', x0: 1524, y0: 624, x1: 2976, y1: 1276, r: 38, seed: [1730, 1276], count: 7, kinds: ['truck', 'car', 'bus', 'van', 'hatch', 'pickup', 'car'] },
  { id: 'se', x0: 1524, y0: 1324, x1: 2976, y1: 2176, r: 38, seed: [1860, 1324], count: 7, kinds: ['van', 'car', 'hatch', 'truck', 'car', 'pickup', 'bus'] },
  { id: 'harbor', x0: 3024, y0: 524, x1: 3676, y1: 1276, r: 38, seed: [3310, 1276], count: 5, kinds: ['truck', 'car', 'van', 'hatch', 'car'] },
  { id: 'lake', x0: 1524, y0: 2224, x1: 2976, y1: 3376, r: 38, seed: [1820, 3376], count: 6, kinds: ['van', 'car', 'hatch', 'pickup', 'truck', 'car'] },
  { id: 'coast', x0: 3024, y0: 1924, x1: 4476, y1: 3376, r: 38, seed: [3260, 3376], count: 7, kinds: ['car', 'truck', 'van', 'hatch', 'pickup', 'car', 'bus'] },
  ...expansionLoops,
  ...expansion2Loops
];

// Kustlijn van de oostelijke en zuidelijke zee.
// De eerste punten volgen de kliffen en Zonnekust; daarna loopt de kust langs
// de strandboulevard van Zonnehaven en buigt hij rond Groot Zuidwoud naar het westen.
const OCEAN_PTS = [
  [4050, 70], [3990, 112], [3934, 300], [3896, 470], [3888, 650], [3918, 820],
  [3934, 1000], [3876, 1148], [3866, 1320], [3924, 1500], [4008, 1636], [4190, 1722],
  [4460, 1768], [4650, 1870], [4700, 2030], [4712, 2210], [4702, 2440], [4714, 2700],
  [4726, 2950], [4712, 3200], [4722, 3400], [4728, 3600],
  [4716, 3710], [4708, 3830], [4714, 3960], [4706, 4090], [4696, 4200], [4680, 4280],
  // Kaap bij de vuurtoren van Zuidkaai, daarna de strandboog van Zonnehaven.
  [4660, 4360], [4652, 4420], [4664, 4480], [4678, 4580], [4686, 4720], [4694, 4900],
  [4688, 5100], [4696, 5300], [4690, 5500], [4698, 5700], [4692, 5900], [4704, 6060],
  [4698, 6200],
  // Oostkust van Groot Zuidwoud tot de zuidpunt.
  [4712, 6360], [4704, 6520], [4718, 6680], [4708, 6840], [4722, 7000], [4712, 7160],
  [4684, 7310], [4620, 7436], [4490, 7496], [4280, 7520], [4000, 7512], [3650, 7524],
  [3300, 7516], [2950, 7528], [2600, 7518], [2250, 7530], [1900, 7520], [1550, 7530],
  [1200, 7520], [850, 7530], [500, 7520], [200, 7526], [0, 7500]
];
// De kustpunten hierboven; daarna sluiten drie randpunten de zee af langs
// de west- en zuidrand en de oostrand van de kaart.
const OCEAN_SHORE_COUNT = OCEAN_PTS.length;
OCEAN_PTS.push([0, BASE_H], [BASE_W, BASE_H], [BASE_W, 70]);

export const waterShapes = [
  { id: 'townpond', kind: 'ellipse', x: 815, y: 1148, rx: 52, ry: 36, pond: true },
  { id: 'parkpond', kind: 'ellipse', x: 2220, y: 1780, rx: 300, ry: 165, park: true, island: { x: 2220, y: 1782, rx: 72, ry: 58 }, bridge: { x: 1846, y: 1764, w: 326, h: 36 } },
  { id: 'forestlake', kind: 'ellipse', x: 250, y: 430, rx: 190, ry: 130, forest: true },
  { id: 'harborbasin', kind: 'basin', x: 3370, y: 800, w: 280, h: 410, r: 26 },
  { id: 'lake', kind: 'ellipse', x: 2280, y: 2630, rx: 470, ry: 235, lake: true },
  // De zee omsluit de oost- en zuidkust; de laatste drie punten sluiten de rand van de kaart.
  { id: 'ocean', kind: 'poly', pts: OCEAN_PTS, shoreCount: OCEAN_SHORE_COUNT },
  ...expansionWater,
  ...expansion2Water
];

// Piers and docks are local structures: their anchor scales with the world,
// their footprint keeps its original size so the player can still walk them.
export const pierDefs = [
  // Anchors sit where each pier meets the (scaled) bank, so the local
  // footprint stays connected to dry land after the valley grows.
  { id: 'forestdock', x: 230, y: 544, w: 40, h: 104, horizontal: false },
  { id: 'harborpier', x: 3350, y: 982, w: 168, h: 36, horizontal: true, bollard: true },
  { id: 'lakepier', x: 1798, y: 2610, w: 214, h: 40, horizontal: true, bollard: true }
];

export const pavedAreas = [
  // De zuidrand loopt door tot de hoofdweg, zodat het Marktplein naadloos op de stoep/weg aansluit.
  { id: 'plaza', type: 'plaza', x: 900, y: 938, w: 545, h: 344, r: 18, motif: [1080, 1035], motifStyle: 'sun' },
  { id: 'bakerycourt', type: 'plaza', x: 742, y: 1080, w: 158, h: 122, r: 14 },
  { id: 'cafedeck', type: 'deck', x: 1152, y: 880, w: 158, h: 58, r: 10 },
  // Laad-/parkeerbaai direct aan de hoofdweg langs het Marktplein.
  { id: 'truckbay', type: 'asphalt', x: 1150, y: 1234, w: 172, h: 48, r: 9 },
  // Drie losse, nette parkeerplaatsen op de autoboulevard: elk vóór een
  // eigen pand, direct aansluitend op de toegangspaden en zonder overlap.
  { id: 'garageParking', type: 'parking', x: 45, y: 1216, w: 133, h: 66, r: 10 },
  { id: 'autoboulevard', type: 'parking', x: 285, y: 1216, w: 133, h: 66, r: 10 },
  { id: 'inruilParking', type: 'parking', x: 544, y: 1216, w: 133, h: 66, r: 10 },
  // Nieuwe autoboulevard bij Wilgenmeer en inruilplein bij de haven: los van
  // het Marktplein, maar met eigen oprit en parkeerstrook voor de deur.
  { id: 'dealerParking', type: 'parking', x: 6198 / WORLD_SCALE, y: 13378 / WORLD_SCALE, w: 244 / WORLD_SCALE, h: 70 / WORLD_SCALE, r: 10 },
  { id: 'dealerAccess', type: 'asphalt', noBorder: true, x: 6286 / WORLD_SCALE, y: 13447 / WORLD_SCALE, w: 68 / WORLD_SCALE, h: 30.5 / WORLD_SCALE, r: 0 },
  { id: 'salesParking', type: 'parking', x: 10140 / WORLD_SCALE, y: 5847 / WORLD_SCALE, w: 220 / WORLD_SCALE, h: 70 / WORLD_SCALE, r: 10 },
  { id: 'salesAccess', type: 'asphalt', noBorder: true, x: 10212 / WORLD_SCALE, y: 5916 / WORLD_SCALE, w: 76 / WORLD_SCALE, h: 35.5 / WORLD_SCALE, r: 0 },
  // Parkeerplaatsen naast de weg in plaats van dwars over de rijbaan.
  { id: 'parkingNorth', type: 'parking', x: 1516, y: 98, w: 80, h: 86, r: 10 },
  { id: 'parkingSouth', type: 'parking', x: 1519, y: 2814, w: 88, h: 62, r: 10 },
  { id: 'harborQuay', type: 'quay', x: 3055, y: 838, w: 296, h: 398, r: 14 },
  { id: 'theePad', type: 'plaza', x: 2696, y: 1686, w: 148, h: 78, r: 12 },
  ...expansionPaved,
  ...expansion2Paved
];

// Dirt trails, gravel lanes and yard surfaces (not paved, just visual)
export const paths = [
  // Forest trails
  { pts: [[170, 1224], [195, 1120], [255, 1030], [320, 960], [300, 880], [245, 800], [205, 700], [235, 600], [250, 590]], w: 34 },
  { pts: [[330, 985], [390, 975], [450, 955], [505, 925], [562, 900]], w: 26 },
  // Hill viewpoint
  { pts: [[1450, 160], [1400, 165], [1350, 190], [1300, 200], [1240, 200]], w: 30, stone: true },
  // Camping
  { pts: [[2100, 545], [2095, 480], [2070, 430], [2075, 370], [2110, 330], [2128, 305]], w: 36 },
  // Farm lanes and yards
  { pts: [[2418, 1250], [2405, 1150], [2418, 1070], [2418, 995]], w: 52 },
  { pts: [[2500, 965], [2420, 960], [2350, 965]], w: 56 },
  { pts: [[2418, 960], [2250, 955], [2000, 950], [1870, 955], [1838, 945]], w: 32 },
  // Park service lane + trail network
  { pts: [[2770, 2142], [2770, 1950], [2772, 1780], [2772, 1760]], w: 46, gravel: true },
  { pts: [[1565, 1400], [1640, 1480], [1730, 1555], [1800, 1650], [1840, 1745], [1860, 1782]], w: 34 },
  { pts: [[1838, 1800], [1840, 1950], [1960, 2040], [2200, 2072], [2450, 2045], [2600, 1940], [2665, 1810], [2690, 1720], [2760, 1722]], w: 30 },
  { pts: [[1860, 1782], [1835, 1710], [1870, 1580], [2010, 1535], [2250, 1508], [2440, 1535], [2580, 1600], [2660, 1695], [2700, 1715]], w: 30 },
  // Sunflower meadow (SW)
  { pts: [[732, 1340], [800, 1430], [860, 1540], [930, 1650], [985, 1760], [1025, 1830]], w: 38 },
  { pts: [[1025, 1830], [1120, 1890], [1220, 1900], [1300, 1960]], w: 28 },
  { pts: [[1460, 2140], [1360, 2130], [1270, 2090], [1210, 2060]], w: 28 },
  // Orchard
  { pts: [[1520, 2760], [1440, 2770], [1330, 2725], [1210, 2700], [1110, 2690], [1055, 2690]], w: 32 },
  // Lake and pier
  { pts: [[1520, 2790], [1640, 2770], [1740, 2710], [1795, 2660], [1810, 2630]], w: 34 },
  // Lavender field
  { pts: [[2980, 2240], [3070, 2290], [3170, 2350], [3280, 2410], [3360, 2462]], w: 30 },
  // Lighthouse path
  { pts: [[3220, 860], [3270, 800], [3330, 740], [3400, 700], [3470, 690], [3535, 675]], w: 30, stone: true },
  // Cliff viewpoint
  { pts: [[3340, 448], [3355, 400], [3380, 345], [3405, 305]], w: 28, stone: true },
  // Zonnekust beach trail from the pavilion down to the shoreline
  { pts: [[4196, 3148], [4320, 3180], [4450, 3120], [4560, 3140], [4620, 3220]], w: 32 },
  // Meerzicht path to the lake boulevard
  { pts: [[2234, 3312], [2340, 3310], [2440, 3344], [2520, 3378]], w: 30 },
  ...expansionPaths,
  ...expansion2Paths,
  ...varietyPaths
];

export const buildings = [
  // Town
  // De gebouwen rond het Marktplein staan met hun voorgevel tegen het plein, het terras en het bakkerijplein.
  { id: 'townhall', kind: 'townhall', name: 'Gemeentehuis', x: 917.06, y: 887.97, w: 200, h: 140, roof: '#c25f47', roof2: '#a64b37', wall: '#f7ead2', accent: '#f6c545', icon: 'clock', roofStyle: 'hip', brick: true, stoneTrim: true },
  { id: 'bakery', kind: 'shop', name: 'Bakkerij De Gouden Korst', x: 805.75, y: 1041.02, w: 120, h: 105, roof: '#e58a3d', roof2: '#c56e28', wall: '#fff0d8', accent: '#ffd166', awning: ['#ffd166', '#fff6e5'], icon: 'croissant', windowGlow: true, roofStyle: 'gable', brick: true, stoneTrim: true, porch: true },
  { id: 'cafe', kind: 'shop', name: 'Café Het Zonnehoedje', x: 1207.99, y: 841.17, w: 145, h: 105, roof: '#2f8a87', roof2: '#226c6a', wall: '#fff1dc', accent: '#ff7b5a', awning: ['#ff7b5a', '#fff4e2'], icon: 'cup', windowGlow: true, roofStyle: 'gable', dormers: 1, timberFrame: true, porch: true },
  { id: 'flowershop', kind: 'shop', name: 'Tulp & Tijm', x: 1361.04, y: 899.04, w: 104, h: 105, roof: '#cf5d80', roof2: '#aa4665', wall: '#fff3e6', accent: '#f7b4c8', awning: ['#f7b4c8', '#fff5f8'], icon: 'flower', windowGlow: true, roofStyle: 'gable', timberFrame: true, dormers: 1, porch: true },
  { id: 'house1', kind: 'house', name: 'Huisje aan de Plas', x: 760, y: 680, w: 110, h: 90, roof: '#b8503f', roof2: '#963e32', wall: '#fbf0db', accent: '#f1b24a', windowGlow: true, roofStyle: 'gable', brick: true, dormers: 1 },
  { id: 'house2', kind: 'house', name: 'Blauw Dak', x: 900, y: 625, w: 105, h: 88, roof: '#4f7fa8', roof2: '#3d668a', wall: '#f6e8cf', accent: '#ffd166', windowGlow: true, roofStyle: 'hip', timberFrame: true, stoneTrim: true },
  { id: 'house3', kind: 'house', name: 'Het Groene Huis', x: 1052, y: 594, w: 115, h: 92, roof: '#5a9160', roof2: '#44754c', wall: '#fbf0db', accent: '#e98a4a', windowGlow: true, roofStyle: 'gable', brick: true, stoneTrim: true, dormers: 2 },
  { id: 'house4', kind: 'house', name: 'Zonnehoek', x: 1230, y: 604, w: 110, h: 90, roof: '#d28a3e', roof2: '#ad6c2b', wall: '#f9ecd4', accent: '#5f9b95', windowGlow: true, roofStyle: 'cross', timberFrame: true, dormers: 1 },
  { id: 'house5', kind: 'house', name: 'Het Kleine Huis', x: 758, y: 832, w: 100, h: 82, roof: '#7a5c9e', roof2: '#604780', wall: '#f8eedf', accent: '#f2b33d', windowGlow: true, roofStyle: 'gable', brick: true, dormers: 1 },
  // Garage blijft aan het Marktplein; dealer en inruilplein liggen nu aan de
  // doorgaande wegen bij Wilgenmeer (ZR2) en de Haven (OK), met eigen parkeerplein.
  { id: 'garageZon', kind: 'garage', name: 'Garage Zonnekracht', x: 78, y: 1092, w: 196, h: 108, roof: '#3f6f86', roof2: '#2c5367', wall: '#f7eddc', accent: '#f2b33d', roofStyle: 'flat', solar: true, windowGlow: true, icon: 'wrench', blurb: 'Tuning, onderhoud, showroom en stalling van al je voertuigen.' },
  { id: 'dealerZon', kind: 'dealer', name: 'AutoPlaza Zonnevallei', x: 6204 / WORLD_SCALE, y: 13232 / WORLD_SCALE, w: 232, h: 118, roof: '#c9583c', roof2: '#9f412a', wall: '#fff2dd', accent: '#ffd166', roofStyle: 'flat', solar: true, windowGlow: true, icon: 'car', blurb: 'Nieuwe scooters, motoren, auto\'s, busjes, bakwagens, vrachtwagens, trekkers en trailers.' },
  { id: 'inruilZon', kind: 'vehicleSales', name: 'Inruilplein Zon', x: 10173 / WORLD_SCALE, y: 5713 / WORLD_SCALE, w: 154, h: 106, roof: '#2f8f7f', roof2: '#226b60', wall: '#fff2dd', accent: '#ffe08a', roofStyle: 'flat', solar: true, windowGlow: true, icon: 'tag', blurb: 'Verkoop of ruil je voertuig en trailer in voor een eerlijke prijs.' },
  // Farm
  { id: 'barn', kind: 'barn', name: 'Grote Schuur', x: 2290, y: 720, w: 230, h: 160, roof: '#9c3f35', roof2: '#7c2e28', wall: '#c0483a', accent: '#fff3df', icon: 'barn', roofStyle: 'gable', timberFrame: true },
  { id: 'farmhouse', kind: 'farmhouse', name: 'Boerderij Zonnebloem', x: 1750, y: 750, w: 160, h: 120, roof: '#c96545', roof2: '#a54d33', wall: '#f6ead0', accent: '#4f8a7d', windowGlow: true, smoke: [1876, 760], roofStyle: 'gable', timberFrame: true, dormers: 1, chimneys: 2, porch: true },
  // Forest cottage
  { id: 'cottage', kind: 'cottage', name: 'Hut van Opa Eik', x: 500, y: 750, w: 125, h: 105, roof: '#6c8c57', roof2: '#527244', wall: '#e9d7b5', accent: '#d39b4a', windowGlow: true, smoke: [594, 762], roofStyle: 'thatch', timberFrame: true, dormers: 1, chimneys: 2 },
  // Park
  { id: 'theehuis', kind: 'shop', name: 'Theehuis De Kersenbloesem', x: 2668, y: 1548, w: 152, h: 114, roof: '#b34a5e', roof2: '#8f3749', wall: '#fff1dd', accent: '#ffc1c7', awning: ['#ffc1c7', '#fff7ef'], icon: 'tea', windowGlow: true, roofStyle: 'gable', timberFrame: true, dormers: 1, chimneys: 2, porch: true },
  // Harbor
  { id: 'harboroffice', kind: 'shop', name: 'Havenkantoor Zon', x: 3110, y: 690, w: 170, h: 125, roof: '#396d92', roof2: '#2b5677', wall: '#fff3df', accent: '#ffd166', awning: ['#5aa9d6', '#fff7ea'], icon: 'anchor', windowGlow: true, roofStyle: 'gable', seasideGable: true, brick: true, stoneTrim: true, chimneys: 2, porch: true },
  { id: 'fishmarket', kind: 'market', name: 'Vishal De Zoute Haring', x: 3100, y: 1010, w: 182, h: 110, roof: '#d8773f', roof2: '#b65d2c', wall: '#fbf0da', accent: '#f26b5b', awning: ['#f26b5b', '#fff7ea'], icon: 'fish', windowGlow: true, roofStyle: 'gable', brick: true, stoneTrim: true },
  // South lake kiosk
  { id: 'strandtent', kind: 'kiosk', name: 'Strandtent De Zoute Zoen', x: 1590, y: 2320, w: 122, h: 90, roof: '#2f9aa0', roof2: '#237c82', wall: '#fff2dc', accent: '#ffd166', awning: ['#45b8bd', '#fff7ea'], icon: 'icecream', windowGlow: true, roofStyle: 'gable', seasideGable: true, timberFrame: true },
  // Zonnekust pavilion
  { id: 'strandpaviljoen', kind: 'kiosk', name: 'Strandpaviljoen Zonnekust', x: 4050, y: 3040, w: 132, h: 94, roof: '#e07a52', roof2: '#bd5f3d', wall: '#fff2dc', accent: '#ffd166', awning: ['#e07a52', '#fff7ea'], icon: 'icecream', windowGlow: true, roofStyle: 'gable', seasideGable: true, timberFrame: true },
  ...expansionBuildings,
  ...expansion2Buildings,
  ...varietyBuildings
];

export const buildingFront = 18;

export const npcDefs = [
  {
    id: 'ria', name: 'Ria', role: 'Buurtbewoonster', x: 1250, y: 1136, facing: Math.PI / 2, scale: 1,
    look: { jacket: '#e7654f', pants: '#3c536e', skin: '#f3c19d', hair: '#f2cf7d', hatKind: 'bun', hairLong: true, shirt: '#fff3df' },
    talk: () => [
      'Môgge Bram! Trek eropuit: de hele Zonnevallei ligt voor je open.',
      'Wandel over de bospaadjes of spring in de truck. In het zuiden liggen Bollenvallei, Wilgenmeer en Zuidkaai te wachten!'
    ]
  },
  {
    id: 'bert', name: 'Bakker Bert', role: 'Bakker', x: 856, y: 1200, facing: Math.PI * 0.75, scale: 1.02,
    look: { jacket: '#fff8ec', pants: '#6b5966', skin: '#f2bf99', hair: '#8a5a3a', hatKind: 'chef', hatColor: '#fffaf0', shirt: '#f5d7a3', mustache: true },
    talk: () => [
      'Welkom bij De Gouden Korst! Ruik je die verse boter al?',
      'De appeltaart staat net in de oven. Ga gerust even op het Marktplein rondkijken.'
    ]
  },
  {
    id: 'bloem', name: 'Boerin Bloem', role: 'Boerin', x: 2352, y: 1008, facing: Math.PI * 0.45, scale: 1,
    look: { jacket: '#5e9a63', pants: '#4a5a78', skin: '#f2c29e', hair: '#b85d3c', hatKind: 'straw', hatColor: '#e8c16b', shirt: '#fff1d6', hairLong: true },
    talk: () => [
      'Welkom op de boerderij! De koeien en kippen zijn altijd nieuwsgierig.',
      'Kijk uit voor de modder, hè. En geniet even van het uitzicht over de Zonneweide.'
    ]
  },
  {
    id: 'kees', name: 'Kees de Visser', role: 'Visser', x: 3288, y: 1162, facing: Math.PI, scale: 0.98,
    look: { jacket: '#f1c644', pants: '#314a63', skin: '#eeb68f', hair: '#d9d6cf', hatKind: 'captain', hatColor: '#264a6b', beard: '#e7e2d8', shirt: '#fff5dd' },
    talk: () => [
      'Rustig aan op de kade, hè. De meeuwen hebben hier voorrang.',
      'Loop maar eens door naar de vuurtoren. Vanaf de pier zie je de boten het mooist liggen.'
    ]
  },
  {
    id: 'mol', name: 'Mevrouw Mol', role: 'Theehausbaas', x: 2658, y: 1718, facing: 0, scale: 0.97,
    look: { jacket: '#b58ac9', pants: '#514866', skin: '#f4c8a8', hair: '#d7d1d9', hatKind: 'bun', shirt: '#fff4e6', glasses: true },
    talk: () => [
      'Welkom in het Kersenpark! Voorzichtig met de vijver, hoor.',
      'Het theehuis ligt achter de roze bloesembomen. Ga lekker even zitten bij het water.'
    ]
  },
  {
    id: 'pip', name: 'Pip', role: 'Speurneus', x: 1936, y: 1652, facing: 0.2, scale: 0.78,
    look: { jacket: '#ff8a4c', pants: '#4b6b98', skin: '#f5c7a4', hair: '#6b4a34', hatKind: 'cap', hatColor: '#4b9d6d', shirt: '#fff2d8', backpack: '#f2b33d' },
    talk: () => [
      'Ik speur naar kikkers en libellen bij de vijver. Heb jij de kleine eilandjes al gezien?',
      'Steek de houten brug maar eens over. Daar schijnt de zon het mooist op het water!'
    ]
  },
  {
    id: 'opa', name: 'Opa Eik', role: 'Bosbewoner', x: 594, y: 908, facing: Math.PI, scale: 0.96,
    look: { jacket: '#6f8f5c', pants: '#6a5641', skin: '#eec19c', hair: '#e8e2d6', hatKind: 'cap', hatColor: '#5d7a4f', beard: '#efebe1', shirt: '#f5e7cc' },
    talk: () => ['Vroeger reed hier alleen een ezelskar. Nu scheuren ze voorbij met vrachtwagens!', 'Het bos is oud. Volg het pad maar eens naar het meertje; daar schijnt de zon het mooist.']
  },
  {
    id: 'lotte', name: 'Wandelster Lotte', role: 'Uitkijkster', x: 1272, y: 258, facing: -Math.PI / 2, scale: 0.98,
    look: { jacket: '#58a7cf', pants: '#d9c7a5', skin: '#f3c4a3', hair: '#8a5a3a', hatKind: 'none', hairLong: true, shirt: '#fff3df', backpack: '#c9743f' },
    talk: () => ['Vanaf dit bankje zie je de hele vallei liggen. Prachtig hè?', 'De wind neemt je zorgen mee. En je hoed, als je niet oppast.']
  },
  {
    id: 'daan', name: 'Strandgast Daan', role: 'Zwemmer', x: 1624, y: 2488, facing: -0.4, scale: 0.97,
    look: { jacket: '#ffb347', pants: '#3c7fa0', skin: '#eeb58d', hair: '#d8b36a', hatKind: 'none', shirt: '#ffd9a0', sunglasses: true },
    talk: () => ['Het water is heerlijk! Beetje koud, maar dat hoort erbij.', 'Bij de strandtent hebben ze het beste ijs van de zuidkust. Aardbei, natuurlijk.']
  },
  {
    id: 'sven', name: 'Kampeerbaas Sven', role: 'Kampbeheerder', x: 1998, y: 393, facing: 0.8, scale: 1,
    look: { jacket: '#8c9a55', pants: '#4a5f6e', skin: '#eeb993', hair: '#5b4634', hatKind: 'beanie', hatColor: '#d96b4a', shirt: '#f8ecd3', beard: '#6b5544' },
    talk: () => ['Kamperen onder de sterren, dat moet je eens doen.', 'Vanavond warme marshmallows bij het kampvuur. Je bent uitgenodigd!']
  },
  {
    id: 'jo', name: 'Imker Jo', role: 'Imker', x: 3316, y: 2476, facing: 0.1, scale: 0.98,
    look: { jacket: '#f5ebd6', pants: '#72644f', skin: '#eebc99', hair: '#b7824f', hatKind: 'straw', hatColor: '#f1d48a', shirt: '#fff7e8' },
    talk: () => ['De bijtjes houden van die paarse velden. En ik houd van hun honing.', 'Vergeet niet even tussen de lavendel door te lopen. Het ruikt er hemels.']
  },
  {
    id: 'brandaris', name: 'Brandaris', role: 'Vuurtorenwachter', x: 3578, y: 736, facing: Math.PI, scale: 0.99,
    look: { jacket: '#3f5d82', pants: '#2f3f57', skin: '#efbf9b', hair: '#e6e1d7', hatKind: 'beanie', hatColor: '#f3bf3f', shirt: '#f7ecd4', beard: '#ebe6dc' },
    talk: () => ['De lamp draait elke avond trouw haar rondjes.', 'Vanaf de pier heb je het mooiste uitzicht op de baai. Vooral bij zonsondergang.']
  },
  ...expansionNpcs,
  ...expansion2Npcs
];

export const signDefs = [
  { x: 722, y: 1218, label: 'Zonnevallei', title: 'Welkom in Zonnevallei', text: 'Een zonnig dorp tussen bos, bloemen en zee. Rij rustig, groet de buren en kijk af en toe even om je heen.' },
  { x: 302, y: 1210, label: 'Eikenwoud', title: 'Eikenwoud', text: 'Volg het kronkelende paadje naar het Bosmeer en de hut van Opa Eik. Alleen wandelaars komen hier graag.' },
  { x: 2500, y: 1212, label: 'Boerderij', title: 'Boerderij Zonnebloem', text: 'Vers van het land! Volg de oprit naar de grote rode schuur. Kijk uit voor kippen, koeien en losse hooibalen.' },
  { x: 3292, y: 886, label: 'Haven van Zon', title: 'Haven van Zon', text: 'Havenkantoor, vishal en de vuurtoren vind je op de kade. De pier steekt uit in de baai.' },
  { x: 2638, y: 1748, label: 'Kersenpark', title: 'Kersenpark', text: 'Een rondje om de vijver, picknicken onder de kersenbloesem of thee drinken bij Mevrouw Mol.' },
  { x: 1232, y: 2024, label: 'Zonneweide', title: 'Zonneweide', text: 'De bloemenweide rond de oude reuzenboom. In de lente staat alles hier in bloei.' },
  { x: 2034, y: 524, label: 'Camping', title: 'Camping De Zonnebloem', text: 'Tussen de zonnebloemen en de heuvels. Volg het paadje naar het kampvuur.' },
  { x: 3282, y: 438, label: 'Witte Kliffen', title: 'Witte Kliffen', text: 'Uitzicht over zee! Blijf achter de rotsen en geniet van de wind.' },
  { x: 1580, y: 2728, label: 'Spiegelmeer', title: 'Spiegelmeer & Boomgaard', text: 'Het meer ligt op een steenworp afstand: volg het pad naar de westelijke pier. De boomgaard ligt aan de overkant van de parkeerplaats.' },
  { x: 3036, y: 2300, label: 'Lavendel', title: 'Lavendelvelden', text: 'Paars tot aan de horizon. Loop tussen de rijen door en proef de honing bij Jo.' },
  { x: 1408, y: 132, label: 'Heuvelzicht', title: 'Heuvelzicht', text: 'Het hoogste bankje van de vallei. Vanaf hier zie je de wegen krioelen als mieren.' },
  { x: 4392, y: 3284, label: 'Zonnekust', title: 'Zonnekust', text: 'Zee, zand en zonnebloemen. Volg de kustweg langs de lavendelvelden naar het strandpaviljoen en de baai.' },
  ...expansionSigns,
  ...expansion2Signs
];

export const zones = [
  { id: 'town', name: 'Zonnevallei · Marktplein', x0: 700, y0: 560, x1: 1500, y1: 1250 },
  { id: 'forest', name: 'Eikenwoud', x0: 0, y0: 0, x1: 700, y1: 1250 },
  { id: 'hills', name: 'Heuvelzicht', x0: 700, y0: 0, x1: 1500, y1: 280 },
  { id: 'farm', name: 'Boerderij Zonnebloem', x0: 1540, y0: 640, x1: 2960, y1: 1250 },
  { id: 'park', name: 'Kersenpark', x0: 1540, y0: 1340, x1: 2960, y1: 2160 },
  { id: 'meadow', name: 'Zonneweide', x0: 740, y0: 1340, x1: 1460, y1: 2160 },
  { id: 'camp', name: 'Zonneheuvels', x0: 1540, y0: 0, x1: 3000, y1: 560 },
  { id: 'harbor', name: 'Haven van Zon', x0: 3000, y0: 480, x1: 4800, y1: 1850 },
  { id: 'cliffs', name: 'Witte Kliffen', x0: 3000, y0: 0, x1: 4000, y1: 480 },
  { id: 'orchard', name: 'Boomgaard Zoet & Zuur', x0: 0, y0: 2250, x1: 1560, y1: 2790 },
  { id: 'lake', name: 'Spiegelmeer', x0: 1560, y0: 2250, x1: 3000, y1: 3000 },
  { id: 'meerkust', name: 'Meerkust', x0: 1560, y0: 3000, x1: 3000, y1: 3600 },
  { id: 'lavender', name: 'Lavendelvelden', x0: 3000, y0: 2250, x1: 4000, y1: 3000 },
  { id: 'zeedijk', name: 'Zonnekust · Zeedijk', x0: 3000, y0: 1850, x1: 3990, y1: 3000 },
  { id: 'zonnekust', name: 'Zonnekust', x0: 3000, y0: 3000, x1: 4800, y1: 3600 },
  ...expansionZones,
  ...expansion2Zones
];

export const zoneForPoint = (x, y) => {
  for (const z of zones) if (x >= z.x0 && x < z.x1 && y >= z.y0 && y < z.y1) return z;
  return { id: 'valley', name: 'Zonnevallei' };
};
