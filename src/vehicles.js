/*
 * Voertuigsysteem voor Wegwijs.
 *
 * Dit bestand is bewust puur data en logica (geen DOM): catalogus,
 * voertuiginstanties, tuningsdelen, kleuren/velgen/paintjobs, accessoires,
 * prestatieberekeningen en het omrekenen naar een geluidsprofiel. Zo kan het
 * zowel in de browser als in Node-geteste modules worden gebruikt.
 */
import { clamp } from './utils.js';

/* Snelheid: 1 px/s komt overeen met 0,24 km/u (dezelfde schaal als de oude truck). */
export const KMH_PER_PX = 0.24;
export const PX_PER_KMH = 1 / KMH_PER_PX;
export const MAX_ROUTE_CAPACITY = 50;
export const COLOR_RESPRAY_PRICE = 350;

export const CATEGORY_LABELS = {
  motor: 'Motor',
  scooter: 'Scooter',
  auto: 'Auto',
  busje: 'Busje',
  bakwagen: 'Bakwagen',
  vrachtwagen: 'Vrachtwagen',
  trekker: 'Trekker',
  trailer: 'Trailer'
};

export const CATEGORY_ICONS = {
  motor: '🏍️', scooter: '🛵', auto: '🚗', busje: '🚐', bakwagen: '🚚',
  vrachtwagen: '🚛', trekker: '🚜', trailer: '🛻'
};

export const VEHICLE_MODELS = [
  {
    id: 'scooter-vega', name: 'Vega City 50', brand: 'Vega', category: 'scooter', style: 'scooter',
    price: 950,
    tankL: 7.5, fuelPer100km: 2.4, defaultColor: '#4fb7b1',
    desc: 'Wendbaar stadsautomaatje met een zuinige 50cc-motor. Klein, licht en ideaal voor pakjes tot 2 eenheden.',
    len: 21, wid: 11, mass: 105, capacity: 2, topSpeed: 48, accel: 115, brake: 520, reverse: 0.34,
    turn: 2.75, grip: 0.9, offroad: 0.55, wheelbase: 15, gears: 1, drivetrain: 'CVT',
    idleRpm: 1500, redlineRpm: 8200, cylinders: 1, engineType: '2t', engineNote: 1.28,
    wave: 'sawtooth', engineVolume: 0.72, engineFilter: 1.35, shiftTime: 0.09,
    exhaustAllowed: ['stock', 'sport', 'race'],
    accessoriesAllowed: ['rearBox', 'neon', 'tint'],
    trailerMax: 0
  },
  {
    id: 'motor-vortex', name: 'Vortex 650 Cruiser', brand: 'Vortex', category: 'motor', style: 'motor',
    price: 3400,
    tankL: 17, fuelPer100km: 5.2, defaultColor: '#26333f',
    desc: 'Relaxte V-twin cruiser met veel koppel onderin. Rijdt ontspannen en neemt een bescheiden lading mee.',
    len: 28, wid: 12.5, mass: 205, capacity: 3, topSpeed: 126, accel: 235, brake: 470, reverse: 0.18,
    turn: 2.35, grip: 0.82, offroad: 0.62, wheelbase: 20, gears: 6, drivetrain: '5-bak',
    idleRpm: 1100, redlineRpm: 6800, cylinders: 2, engineType: 'twin', engineNote: 0.82,
    wave: 'square', engineVolume: 1.08, engineFilter: 0.95, shiftTime: 0.18,
    exhaustAllowed: ['stock', 'sport', 'straight', 'race'],
    accessoriesAllowed: ['rearBox', 'saddlebags', 'windshield', 'neon'],
    trailerMax: 0
  },
  {
    id: 'motor-falcon', name: 'Falcon R1 Sport', brand: 'Falcon', category: 'motor', style: 'sportbike',
    price: 9800,
    tankL: 15, fuelPer100km: 6.2, defaultColor: '#d63c3c',
    desc: 'Scherpe viercilinder sportmotor. IJzingwekkend snel, maar met een klein laadrek achterop.',
    len: 27, wid: 12, mass: 178, capacity: 3, topSpeed: 188, accel: 365, brake: 530, reverse: 0.14,
    turn: 2.25, grip: 0.88, offroad: 0.5, wheelbase: 19, gears: 6, drivetrain: '6-bak',
    idleRpm: 1500, redlineRpm: 14000, cylinders: 4, engineType: 'inline4', engineNote: 1.62,
    wave: 'sawtooth', engineVolume: 1.04, engineFilter: 1.55, shiftTime: 0.1,
    exhaustAllowed: ['stock', 'sport', 'turbo', 'straight', 'race'],
    accessoriesAllowed: ['rearBox', 'neon', 'tint'],
    trailerMax: 0
  },
  {
    id: 'auto-kever', name: 'Kleine Kever 1.0', brand: 'Kleine', category: 'auto', style: 'car',
    price: 5600,
    tankL: 40, fuelPer100km: 7.2, defaultColor: '#f1c84a',
    desc: 'Vrolijke stadsauto met een luchtgekoelde boxermotor. Past op elke parkeerplek en laadt 6 eenheden.',
    len: 34, wid: 17.5, mass: 840, capacity: 6, topSpeed: 132, accel: 150, brake: 545, reverse: 0.36,
    turn: 2.15, grip: 0.87, offroad: 0.56, wheelbase: 22, gears: 5, drivetrain: '5-bak',
    idleRpm: 900, redlineRpm: 6200, cylinders: 4, engineType: 'boxer', engineNote: 1.05,
    wave: 'triangle', engineVolume: 0.94, engineFilter: 1.0, shiftTime: 0.2,
    exhaustAllowed: ['stock', 'sport', 'straight', 'race'],
    accessoriesAllowed: ['roofrack', 'spoiler', 'lightbar', 'neon', 'tint', 'sparewheel'],
    trailerMax: 0
  },
  {
    id: 'auto-zon', name: 'Zon Sedan 2.0', brand: 'Zon', category: 'auto', style: 'car',
    price: 12800,
    tankL: 55, fuelPer100km: 8.4, defaultColor: '#2f6fd0',
    desc: 'Comfortabele gezinsauto met een soepele viercilinder. Ruim genoeg voor 7 eenheden boodschappen.',
    len: 41, wid: 19.5, mass: 1320, capacity: 7, topSpeed: 172, accel: 225, brake: 590, reverse: 0.38,
    turn: 1.92, grip: 0.89, offroad: 0.5, wheelbase: 27, gears: 6, drivetrain: '6-bak',
    idleRpm: 800, redlineRpm: 6800, cylinders: 4, engineType: 'inline4', engineNote: 1.0,
    wave: 'sawtooth', engineVolume: 0.96, engineFilter: 1.08, shiftTime: 0.19,
    exhaustAllowed: ['stock', 'sport', 'turbo', 'straight', 'race'],
    accessoriesAllowed: ['roofrack', 'spoiler', 'lightbar', 'neon', 'tint', 'sidepipes', 'sparewheel'],
    trailerMax: 0
  },
  {
    id: 'auto-gt', name: 'Zonnekracht GT', brand: 'Zonnekracht', category: 'auto', style: 'sport',
    price: 38500,
    tankL: 70, fuelPer100km: 12.5, defaultColor: '#ff7a1a',
    desc: 'Achtcilinder gran turismo met een bloedstollende sound. Razendsnel, maar de kofferbak is bescheiden.',
    len: 44, wid: 20.5, mass: 1540, capacity: 4, topSpeed: 224, accel: 350, brake: 690, reverse: 0.32,
    turn: 2.02, grip: 0.93, offroad: 0.42, wheelbase: 28, gears: 7, drivetrain: '7-bak DCT',
    idleRpm: 900, redlineRpm: 7800, cylinders: 8, engineType: 'v8', engineNote: 0.88,
    wave: 'sawtooth', engineVolume: 1.18, engineFilter: 1.32, shiftTime: 0.09,
    exhaustAllowed: ['stock', 'sport', 'turbo', 'straight', 'race'],
    accessoriesAllowed: ['roofrack', 'spoiler', 'lightbar', 'neon', 'tint', 'sidepipes'],
    trailerMax: 0
  },
  {
    id: 'busje-caddy', name: 'Caddy Cargo 2.0', brand: 'Caddy', category: 'busje', style: 'van',
    price: 14900,
    tankL: 70, fuelPer100km: 8.8, defaultColor: '#e9e3d4',
    desc: 'Onverwoestbare bestelbus. Veel laadruimte (14), zes versnellingen en een kenmerkende dieselroffel.',
    len: 39, wid: 20.5, mass: 1680, capacity: 14, topSpeed: 146, accel: 172, brake: 520, reverse: 0.4,
    turn: 1.95, grip: 0.84, offroad: 0.6, wheelbase: 27, gears: 6, drivetrain: '6-bak diesel',
    idleRpm: 780, redlineRpm: 4600, cylinders: 4, engineType: 'diesel4', engineNote: 0.66,
    wave: 'square', engineVolume: 1.05, engineFilter: 0.82, shiftTime: 0.24,
    exhaustAllowed: ['stock', 'sport', 'straight', 'turbo', 'race'],
    accessoriesAllowed: ['roofrack', 'bullbar', 'lightbar', 'tint', 'sparewheel'],
    trailerMax: 0
  },
  {
    id: 'bakwagen-12', name: 'Wegwijs Bakwagen 12', brand: 'Wegwijs', category: 'bakwagen', style: 'boxtruck',
    price: 29500,
    tankL: 120, fuelPer100km: 16.5, defaultColor: '#f2b33d',
    desc: 'Je vertrouwde gele bakwagen. Evenwichtig, betrouwbaar en met 12 eenheden laadruimte de perfecte start.',
    len: 47, wid: 21, mass: 3200, capacity: 12, topSpeed: 86, accel: 128, brake: 485, reverse: 0.34,
    turn: 1.78, grip: 0.79, offroad: 0.54, wheelbase: 31, gears: 5, drivetrain: '5-bak diesel',
    idleRpm: 800, redlineRpm: 3600, cylinders: 4, engineType: 'diesel4', engineNote: 0.7,
    wave: 'square', engineVolume: 1.0, engineFilter: 0.86, shiftTime: 0.28,
    exhaustAllowed: ['stock', 'sport', 'straight', 'turbo'],
    accessoriesAllowed: ['roofrack', 'bullbar', 'lightbar', 'tint', 'sparewheel'],
    trailerMax: 0
  },
  {
    id: 'bakwagen-24', name: 'Bakwagen 24 XXL', brand: 'Zonnekracht', category: 'bakwagen', style: 'boxtruck',
    price: 44000,
    tankL: 200, fuelPer100km: 21, defaultColor: '#4f86a8',
    desc: 'Lange afstands-bakwagen met dubbele achteras. 24 eenheden laadruimte en een dikke zescilinder diesel.',
    len: 57, wid: 22.5, mass: 6400, capacity: 24, topSpeed: 102, accel: 112, brake: 440, reverse: 0.32,
    turn: 1.58, grip: 0.76, offroad: 0.48, wheelbase: 39, gears: 8, drivetrain: '8-bak diesel',
    idleRpm: 720, redlineRpm: 3400, cylinders: 6, engineType: 'diesel6', engineNote: 0.62,
    wave: 'square', engineVolume: 1.08, engineFilter: 0.8, shiftTime: 0.3,
    exhaustAllowed: ['stock', 'sport', 'straight', 'turbo'],
    accessoriesAllowed: ['bullbar', 'lightbar', 'tint', 'sparewheel'],
    trailerMax: 0
  },
  {
    id: 'vrachtwagen-34', name: 'Vrachtwagen 34 zwaar', brand: 'Zonnekracht', category: 'vrachtwagen', style: 'truck',
    price: 79000,
    tankL: 300, fuelPer100km: 26, defaultColor: '#c9533f',
    desc: 'Zware tweeassige bakwagen voor het echte werk. 34 eenheden lading, acht versnellingen en veel koppel.',
    len: 72, wid: 25, mass: 11800, capacity: 34, topSpeed: 92, accel: 86, brake: 370, reverse: 0.28,
    turn: 1.36, grip: 0.75, offroad: 0.42, wheelbase: 48, gears: 8, drivetrain: '8-bak zwaar',
    idleRpm: 600, redlineRpm: 2400, cylinders: 6, engineType: 'diesel6', engineNote: 0.52,
    wave: 'square', engineVolume: 1.16, engineFilter: 0.72, shiftTime: 0.34,
    exhaustAllowed: ['stock', 'sport', 'straight', 'turbo'],
    accessoriesAllowed: ['bullbar', 'lightbar', 'tint', 'sparewheel', 'sidepipes'],
    trailerMax: 0
  },
  {
    id: 'trekker-500', name: 'Trekker 500', brand: 'Zonnekracht', category: 'trekker', style: 'tractor',
    price: 69500,
    tankL: 400, fuelPer100km: 30, defaultColor: '#2f6f9b',
    desc: 'Krachtige trekker met zadelkoppeling. Koppel er een trailer achter (C) voor 18 tot 46 extra laadruimte.',
    len: 40, wid: 24, mass: 7200, capacity: 4, topSpeed: 108, accel: 98, brake: 400, reverse: 0.3,
    turn: 1.56, grip: 0.8, offroad: 0.46, wheelbase: 27, gears: 10, drivetrain: '10-bak zwaar',
    idleRpm: 620, redlineRpm: 2500, cylinders: 6, engineType: 'diesel6', engineNote: 0.56,
    wave: 'square', engineVolume: 1.1, engineFilter: 0.76, shiftTime: 0.32,
    exhaustAllowed: ['stock', 'sport', 'straight', 'turbo'],
    accessoriesAllowed: ['bullbar', 'lightbar', 'tint', 'sparewheel', 'sidepipes'],
    trailerMax: 46, fifthWheel: true
  },
  {
    id: 'trailer-open', name: 'Open Laadbak Trailer', brand: 'Aanhang', category: 'trailer', style: 'trailer',
    price: 17500,
    tankL: 0, fuelPer100km: 0, defaultColor: '#6b7d8a', trailerKind: 'open', capacity: 18, topSpeed: 100, mass: 2300,
    len: 45, wid: 22,
    desc: 'Lichte open trailer met houten laadvloer. Laadt 18 eenheden en is te koppelen aan elke Trekker 500.',
    gears: 0, idleRpm: 0, redlineRpm: 0, cylinders: 0, engineType: 'none', engineNote: 0, wave: 'sine',
    engineVolume: 0, engineFilter: 1, shiftTime: 0, exhaustAllowed: [], accessoriesAllowed: ['sparewheel'],
    compatibleTow: ['trekker-500']
  },
  {
    id: 'trailer-box', name: 'Gesloten KastenTrailer', brand: 'Aanhang', category: 'trailer', style: 'trailer',
    price: 27500,
    tankL: 0, fuelPer100km: 0, defaultColor: '#e7e1d2', trailerKind: 'box', capacity: 28, topSpeed: 100, mass: 3600,
    len: 57, wid: 24,
    desc: 'Weerbestendige gesloten trailer. Perfect voor meel, bloemen en groenten: 28 eenheden laadruimte.',
    gears: 0, idleRpm: 0, redlineRpm: 0, cylinders: 0, engineType: 'none', engineNote: 0, wave: 'sine',
    engineVolume: 0, engineFilter: 1, shiftTime: 0, exhaustAllowed: [], accessoriesAllowed: ['sparewheel'],
    compatibleTow: ['trekker-500']
  },
  {
    id: 'trailer-reefer', name: 'Koeloplegger 38', brand: 'Aanhang', category: 'trailer', style: 'trailer',
    price: 44500,
    tankL: 0, fuelPer100km: 0, defaultColor: '#f4f1e8', trailerKind: 'reefer', capacity: 38, topSpeed: 92, mass: 5600,
    len: 72, wid: 25,
    desc: 'Geïsoleerde koeloplegger met aggregaat. Houdt vis en bloemen vers en laadt maar liefst 38 eenheden.',
    gears: 0, idleRpm: 0, redlineRpm: 0, cylinders: 0, engineType: 'none', engineNote: 0, wave: 'sine',
    engineVolume: 0, engineFilter: 1, shiftTime: 0, exhaustAllowed: [], accessoriesAllowed: ['sparewheel'],
    compatibleTow: ['trekker-500']
  },
  {
    id: 'trailer-heavy', name: 'Zware Dieplader 46', brand: 'Aanhang', category: 'trailer', style: 'trailer',
    price: 62000,
    tankL: 0, fuelPer100km: 0, defaultColor: '#d99a2b', trailerKind: 'lowboy', capacity: 46, topSpeed: 82, mass: 8200,
    len: 78, wid: 26,
    desc: 'Enorme dieplader voor de grootste klussen. 46 eenheden capaciteit, drietal assen en een stevige koppeling.',
    gears: 0, idleRpm: 0, redlineRpm: 0, cylinders: 0, engineType: 'none', engineNote: 0, wave: 'sine',
    engineVolume: 0, engineFilter: 1, shiftTime: 0, exhaustAllowed: [], accessoriesAllowed: ['sparewheel'],
    compatibleTow: ['trekker-500']
  }
];

export const VEHICLES_BY_ID = new Map(VEHICLE_MODELS.map((m) => [m.id, m]));
export function getModel(modelId) { return VEHICLES_BY_ID.get(modelId) || VEHICLE_MODELS[0]; }
export function isTrailerModel(modelId) { return getModel(modelId).category === 'trailer'; }

/** Tankinhoud in liters; voertuigen zonder brandstoftank (aanhangers) geven 0 terug. */
export function getFuelCapacity(vehicleOrModel) {
  const m = typeof vehicleOrModel === 'string'
    ? getModel(vehicleOrModel)
    : (vehicleOrModel && vehicleOrModel.modelId ? getModel(vehicleOrModel.modelId) : vehicleOrModel);
  return Math.max(0, Number(m && m.tankL) || 0);
}

/** Fabrieksverbruik in liters per 100 km (metrywaarde, niet de spelbrandstofschaal). */
export function getFuelPer100Km(vehicleOrModel) {
  const m = typeof vehicleOrModel === 'string'
    ? getModel(vehicleOrModel)
    : (vehicleOrModel && vehicleOrModel.modelId ? getModel(vehicleOrModel.modelId) : vehicleOrModel);
  return Math.max(0, Number(m && m.fuelPer100km) || 0);
}

/** Houd de brandstof binnen de tank; ontbrekende waarden (oude saves) worden een volle tank. */
export function normalizeVehicleFuel(vehicle, savedFuel) {
  if (!vehicle) return 0;
  const cap = getFuelCapacity(vehicle);
  if (cap <= 0) { vehicle.fuel = 0; return 0; }
  const val = Number(savedFuel);
  vehicle.fuel = Number.isFinite(val) ? clamp(val, 0, cap) : cap;
  return vehicle.fuel;
}

/* ------------------------------------------------------------------ */
/*  Uiterlijk: kleuren, paintjobs, velgen                              */
/* ------------------------------------------------------------------ */

export const PAINT_COLORS = [
  { id: 'gold', name: 'Zonnegeel', hex: '#f2b33d' },
  { id: 'coral', name: 'Koraalrood', hex: '#ef6a52' },
  { id: 'teal', name: 'Zeegroen', hex: '#2f8f8c' },
  { id: 'ocean', name: 'Oceaanblauw', hex: '#2f6fd0' },
  { id: 'racing', name: 'Race rood', hex: '#d63c3c' },
  { id: 'forest', name: 'Bosgroen', hex: '#3f8a58' },
  { id: 'violet', name: 'Paars', hex: '#7a4fc0' },
  { id: 'orange', name: 'Vurig oranje', hex: '#ff7a1a' },
  { id: 'pink', name: 'Bubblegum', hex: '#f58bb0' },
  { id: 'cream', name: 'Romig wit', hex: '#f4efe2' },
  { id: 'silver', name: 'Zilvergrijs', hex: '#b7c2cc' },
  { id: 'graphite', name: 'Grafiet', hex: '#3b4650' },
  { id: 'midnight', name: 'Middernacht', hex: '#16212b' },
  { id: 'chocolate', name: 'Chocolade', hex: '#6b4a2f' }
];

export const PAINTJOBS = [
  { id: 'solid', name: 'Effen lak', price: 0, desc: 'Klassieke egale kleur.' },
  { id: 'pinstripe', name: 'Sierstriping', price: 900, desc: 'Dubbele gouden lijn over motorkap en flank.' },
  { id: 'stripe', name: 'Racingstrepen', price: 800, desc: 'Twee witte strepen over de rug.' },
  { id: 'twotone', name: 'Tweekleurig dak', price: 1400, desc: 'Contrasterend dak en motorkap.' },
  { id: 'sunburst', name: 'Zonnewijzer', price: 1900, desc: 'Zonnestralen in goud en teal.' },
  { id: 'rally', name: 'Rally-nummer', price: 2000, desc: 'Witte startnummers en sportieve panelen.' },
  { id: 'camo', name: 'Bos-camouflage', price: 2200, desc: 'Vlekkenpatroon in drie groentinten.' },
  { id: 'flame', name: 'Vlammen', price: 2600, desc: 'Vurige vlammen langs de neus.' },
  { id: 'delivery', name: 'Wegwijs Bezorgservice', price: 1500, desc: 'Huisstijl met teal band en zonlogo.' }
];

export const RIM_OPTIONS = [
  { id: 'stock', name: 'Standaard', price: 0, color: '#9aa5ad', spokes: 5 },
  { id: 'silver', name: 'Zilver', price: 350, color: '#d8e0e6', spokes: 5 },
  { id: 'black', name: 'Mat zwart', price: 450, color: '#222a30', spokes: 5 },
  { id: 'gold', name: 'Goud', price: 900, color: '#e4b64a', spokes: 6 },
  { id: 'chrome', name: 'Chroom', price: 1200, color: '#f6fbff', spokes: 8 },
  { id: 'sport', name: 'Sportief vertakt', price: 1500, color: '#c8d2d9', spokes: 10 }
];

export const EXHAUST_OPTIONS = [
  {
    id: 'stock', name: 'Standaard uitlaat', price: 0, desc: 'Stille, gebalanceerde fabriekssound.',
    tone: 1, volume: 1, rasp: 0.16, crackle: 0, filter: 1, power: 1, turbo: 0
  },
  {
    id: 'sport', name: 'Sportuitlaat', price: 650, desc: 'Diepere toon en een iets vollere brul.',
    tone: 1.08, volume: 1.2, rasp: 0.34, crackle: 0.16, filter: 1.18, power: 1.03, turbo: 0
  },
  {
    id: 'turbo', name: 'Turbo-back systeem', price: 1650, desc: 'Meer vermogen, een fluittoon en ploffen bij gas los.',
    tone: 0.93, volume: 1.12, rasp: 0.3, crackle: 0.34, filter: 1.12, power: 1.07, turbo: 0.58
  },
  {
    id: 'straight', name: 'Rechte pijp', price: 1250, desc: 'Luid, rauw en ongeremd. Elke cilinder is te horen.',
    tone: 1.02, volume: 1.42, rasp: 0.66, crackle: 0.48, filter: 1.32, power: 1.02, turbo: 0
  },
  {
    id: 'race', name: 'Race-uitlaat', price: 2850, desc: 'Extreem luid met knallen en een agressieve toon.',
    tone: 1.22, volume: 1.5, rasp: 0.86, crackle: 0.86, filter: 1.5, power: 1.09, turbo: 0.2
  }
];
export const EXHAUSTS_BY_ID = new Map(EXHAUST_OPTIONS.map((o) => [o.id, o]));
export const RIMS_BY_ID = new Map(RIM_OPTIONS.map((o) => [o.id, o]));
export const PAINTJOBS_BY_ID = new Map(PAINTJOBS.map((o) => [o.id, o]));

export const ACCESSORIES = {
  spoiler: {
    name: 'Achtervleugel', price: 950, icon: '🏎️',
    desc: 'Meer neerwaartse druk: +4% grip en iets scherper sturen.',
    allowed: ['car', 'sport']
  },
  roofrack: {
    name: 'Dakrek', price: 700, icon: '🧳', cap: 1,
    desc: 'Extra bagage op het dak: +1 laadcapaciteit.',
    allowed: ['car', 'sport', 'van']
  },
  bullbar: {
    name: 'Bullbar', price: 1100, icon: '🛡️',
    desc: 'Stoere beschermbeugel voorop.',
    allowed: ['van', 'boxtruck', 'truck', 'tractor']
  },
  lightbar: {
    name: 'LED-lightbar', price: 600, icon: '💡',
    desc: 'Extra heldere lampen voor nachtritten.',
    allowed: ['car', 'sport', 'van', 'boxtruck', 'truck', 'tractor']
  },
  rearBox: {
    name: 'Topkoffer', price: 420, icon: '📦', cap: 1,
    desc: 'Achterop de bagagedrager: +1 laadcapaciteit.',
    allowed: ['scooter', 'motor', 'sportbike']
  },
  saddlebags: {
    name: 'Leren zijtassen', price: 650, icon: '🎒', cap: 1,
    desc: 'Twee ruime zadeltassen: +1 laadcapaciteit.',
    allowed: ['motor']
  },
  sidepipes: {
    name: 'Chrome sidepipes', price: 1300, icon: '🔩',
    desc: 'Opvallende uitlaatpijpen langs de zijkant.',
    allowed: ['car', 'sport', 'truck', 'tractor']
  },
  neon: {
    name: 'Neon-ondergloed', price: 800, icon: '✨',
    desc: 'Gekleurde gloed onder het voertuig bij schemer en nacht.',
    allowed: ['scooter', 'motor', 'sportbike', 'car', 'sport', 'van']
  },
  tint: {
    name: 'Privacyglas', price: 350, icon: '🕶️',
    desc: 'Donkere ramen voor een stoere uitstraling.',
    allowed: ['scooter', 'motor', 'sportbike', 'car', 'sport', 'van', 'boxtruck', 'truck', 'tractor']
  },
  sparewheel: {
    name: 'Reservewiel', price: 300, icon: '🛞',
    desc: 'Zichtbaar reservewiel achterop.',
    allowed: ['car', 'van', 'boxtruck', 'truck', 'tractor', 'trailer']
  }
};

/* ------------------------------------------------------------------ */
/*  Kleurhulpen                                                        */
/* ------------------------------------------------------------------ */

function clampByte(v) { return Math.max(0, Math.min(255, Math.round(v))); }

export function hexToRgb(hex) {
  if (!hex || typeof hex !== 'string') return { r: 128, g: 128, b: 128 };
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  if (!Number.isFinite(n)) return { r: 128, g: 128, b: 128 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((v) => clampByte(v).toString(16).padStart(2, '0')).join('');
}

export function shadeHex(hex, amt) {
  const { r, g, b } = hexToRgb(hex);
  if (amt >= 0) return rgbToHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
  const k = 1 + amt;
  return rgbToHex(r * k, g * k, b * k);
}

export function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A.r + (B.r - A.r) * t, A.g + (B.g - A.g) * t, A.b + (B.b - A.b) * t);
}

export function isLightColor(hex) {
  const { r, g, b } = hexToRgb(hex);
  return (r * 0.299 + g * 0.587 + b * 0.114) > 165;
}

/* Kleurenschema voor zowel de top-down auto als de 3D-showroom. */
export function getPaintScheme(vehicle) {
  const base = vehicle.color || getModel(vehicle.modelId).defaultColor || '#f2b33d';
  const job = vehicle.paintjob || 'solid';
  const light = isLightColor(base);
  const scheme = {
    job, base, baseDark: shadeHex(base, -0.24), baseLight: shadeHex(base, 0.2),
    roof: shadeHex(base, 0.08), secondary: light ? '#2f6f9b' : '#f4efe2',
    accent: light ? '#ef6a52' : '#ffd45c', stripe: '#fff8ea',
    glass: vehicle.accessories && vehicle.accessories.tint ? '#16252f' : '#31556a',
    glassLight: vehicle.accessories && vehicle.accessories.tint ? '#2b4352' : '#7fb5cf',
    rim: (RIMS_BY_ID.get(vehicle.rims) || RIM_OPTIONS[0]).color,
    rimSpokes: (RIMS_BY_ID.get(vehicle.rims) || RIM_OPTIONS[0]).spokes,
    neon: '#3df5ff'
  };
  if (job === 'twotone') {
    scheme.roof = '#f7f1e4';
    if (light) scheme.roof = '#24313a';
    scheme.secondary = scheme.roof;
  } else if (job === 'sunburst') {
    scheme.roof = '#f6c84b';
    scheme.secondary = '#2f8f8c';
    scheme.accent = '#ffdf6b';
  } else if (job === 'rally') {
    scheme.secondary = '#f8f4e8';
    scheme.accent = '#e6412f';
  } else if (job === 'delivery') {
    scheme.secondary = '#2f8f8c';
    scheme.accent = '#fff2c9';
  } else if (job === 'flame') {
    scheme.accent = '#ffcb3d';
    scheme.secondary = '#e6412f';
  } else if (job === 'camo') {
    scheme.secondary = mixHex(base, '#3e5a35', 0.55);
    scheme.accent = mixHex(base, '#b8a56a', 0.45);
    scheme.roof = mixHex(base, '#2d3d2b', 0.3);
  } else if (job === 'stripe') {
    scheme.secondary = '#fff8ea';
    scheme.accent = light ? '#20303b' : '#ffd45c';
  }
  if (vehicle.modelId === 'bakwagen-12' && job === 'solid') {
    // De vertrouwde Wegwijs-huisstijl van de startbakwagen.
    scheme.roof = '#f2b33d';
    scheme.secondary = '#2f8f8c';
    scheme.accent = '#fff2c9';
  }
  return scheme;
}

/* ------------------------------------------------------------------ */
/*  Voertuiginstanties en statistieken                                 */
/* ------------------------------------------------------------------ */

let uidSeq = 0;
export function nextVehicleUid() { uidSeq += 1; return `voertuig-${uidSeq}`; }

export function createVehicleInstance(modelId, opts = {}) {
  const m = getModel(modelId);
  const accessories = {};
  for (const id of m.accessoriesAllowed || []) accessories[id] = !!(opts.accessories && opts.accessories[id]);
  const tankL = Math.max(0, Number(m.tankL) || 0);
  const savedFuel = Number(opts.fuel);
  const inst = {
    uid: opts.uid || nextVehicleUid(),
    modelId: m.id,
    name: opts.name || m.name,
    kind: m.style,
    category: m.category,
    style: m.style,
    isTrailer: m.category === 'trailer',
    x: opts.x ?? 0, y: opts.y ?? 0, angle: opts.angle ?? 0,
    speed: 0, vx: 0, vy: 0, steer: 0, heading: opts.angle ?? 0,
    gear: 0, rpm: m.idleRpm || 0, gearRatio: 0, shifting: 0, shiftCount: 0,
    throttle: 0, braking: false, hardBrake: false, handbrake: false, skid: 0,
    len: m.len, wid: m.wid, mass: m.mass,
    fuel: tankL <= 0 ? 0 : (opts.fuel != null && Number.isFinite(savedFuel) ? clamp(savedFuel, 0, tankL) : tankL),
    color: opts.color || m.defaultColor,
    paintjob: opts.paintjob && PAINTJOBS_BY_ID.has(opts.paintjob) ? opts.paintjob : 'solid',
    rims: opts.rims && RIMS_BY_ID.has(opts.rims) ? opts.rims : 'stock',
    exhaust: opts.exhaust && EXHAUSTS_BY_ID.has(opts.exhaust) ? opts.exhaust : 'stock',
    accessories,
    hitchedTo: null,
    wasOwned: true
  };
  if (!(m.exhaustAllowed || []).includes(inst.exhaust)) inst.exhaust = 'stock';
  return inst;
}

export function getExhaust(vehicle) {
  return EXHAUSTS_BY_ID.get(vehicle.exhaust) || EXHAUST_OPTIONS[0];
}

export function getVehicleStats(vehicle, trailer = null) {
  const m = getModel(vehicle.modelId);
  const ex = getExhaust(vehicle);
  const acc = vehicle.accessories || {};
  let accel = (m.accel || 0) * ex.power;
  let brake = (m.brake || 0) * (1 + (ex.power - 1) * 0.35);
  let turn = (m.turn || 0) * (1 + (acc.spoiler ? 0.045 : 0) + (vehicle.rims === 'sport' ? 0.018 : 0));
  let grip = (m.grip || 0.8) + (acc.spoiler ? 0.035 : 0);
  let topSpeed = (m.topSpeed || 0) * (1 + (ex.power - 1) * 0.62);
  let capacity = (m.capacity || 0) + Object.entries(acc).reduce((sum, [id, on]) => sum + (on && ACCESSORIES[id] && ACCESSORIES[id].cap ? ACCESSORIES[id].cap : 0), 0);
  let mass = m.mass || 1000;
  let gears = m.gears || 0;
  let offroad = m.offroad ?? 0.5;
  if (trailer) {
    const tm = getModel(trailer.modelId);
    capacity += (tm.capacity || 0) + Object.entries(trailer.accessories || {}).reduce((sum, [id, on]) => sum + (on && ACCESSORIES[id] && ACCESSORIES[id].cap ? ACCESSORIES[id].cap : 0), 0);
    topSpeed = Math.min(topSpeed, tm.topSpeed || topSpeed);
    const loadFactor = clamp(1.16 - mass / (mass + (tm.mass || 3000)) * 0.42, 0.68, 0.98);
    accel *= loadFactor;
    brake *= 1.06;
    turn *= 0.82;
    grip *= 0.94;
    mass += tm.mass || 0;
    offroad = Math.min(offroad, 0.4);
  }
  return {
    model: m,
    trailerModel: trailer ? getModel(trailer.modelId) : null,
    topSpeedKmh: topSpeed,
    topSpeedPx: topSpeed * PX_PER_KMH,
    accel, brake, turn, grip, capacity, mass, gears, offroad, drivetrain: m.drivetrain || '—',
    engineType: m.engineType, cylinders: m.cylinders || 0,
    exhaust: ex
  };
}

export function getVehicleCapacity(vehicle, trailer = null) {
  if (!vehicle) return 0;
  return getVehicleStats(vehicle, trailer).capacity;
}

/* Compacte 0-10 scores voor de showroomkaarten. */
export function getVehicleRatings(vehicle, trailer = null) {
  const s = getVehicleStats(vehicle, trailer || null);
  const accelRating = clamp(Math.round((s.accel / 36) * 10) / 10, 1, 10);
  const handlingRating = clamp(Math.round((s.turn * 2.7 + s.grip * 3.2) * 10) / 10, 1, 10);
  const speedRating = clamp(Math.round((s.topSpeedKmh / 23) * 10) / 10, 1, 10);
  return { speed: speedRating, accel: accelRating, handling: handlingRating, capacity: s.capacity, gears: s.gears };
}

export function canTow(vehicle) {
  if (!vehicle || vehicle.isTrailer) return false;
  const m = getModel(vehicle.modelId);
  return (m.trailerMax || 0) > 0;
}

export function canTowTrailer(vehicle, trailer) {
  if (!vehicle || !trailer || !trailer.isTrailer) return false;
  const vm = getModel(vehicle.modelId), tm = getModel(trailer.modelId);
  return (vm.trailerMax || 0) >= (tm.capacity || 0) && (!tm.compatibleTow || tm.compatibleTow.includes(vm.id));
}

/* Prijs van een set wijzigingen in de garage (alleen wat echt verandert). */
export function customizationCost(vehicle, draft) {
  let total = 0;
  if (draft.color !== vehicle.color) total += COLOR_RESPRAY_PRICE;
  if (draft.paintjob !== vehicle.paintjob) total += (PAINTJOBS_BY_ID.get(draft.paintjob)?.price || 0);
  if (draft.rims !== vehicle.rims) total += (RIMS_BY_ID.get(draft.rims)?.price || 0);
  if (draft.exhaust !== vehicle.exhaust) total += (EXHAUSTS_BY_ID.get(draft.exhaust)?.price || 0);
  const mod = getModel(vehicle.modelId);
  for (const id of mod.accessoriesAllowed || []) {
    const was = !!(vehicle.accessories && vehicle.accessories[id]);
    const now = !!(draft.accessories && draft.accessories[id]);
    if (was !== now) total += now ? ACCESSORIES[id].price : 0;
  }
  return total;
}

export function applyCustomization(vehicle, draft) {
  vehicle.color = draft.color || vehicle.color;
  vehicle.paintjob = draft.paintjob || vehicle.paintjob;
  vehicle.rims = draft.rims || vehicle.rims;
  vehicle.exhaust = draft.exhaust || vehicle.exhaust;
  vehicle.accessories = { ...(draft.accessories || {}) };
  return vehicle;
}

export function draftFromVehicle(vehicle) {
  return {
    color: vehicle.color,
    paintjob: vehicle.paintjob,
    rims: vehicle.rims,
    exhaust: vehicle.exhaust,
    accessories: { ...(vehicle.accessories || {}) }
  };
}

/* ------------------------------------------------------------------ */
/*  Geluidsprofiel: uniek per motor, cilinders, toeren en uitlaat      */
/* ------------------------------------------------------------------ */

export function getEngineProfile(vehicle, trailer = null) {
  const m = getModel(vehicle.modelId);
  const ex = getExhaust(vehicle);
  const stats = getVehicleStats(vehicle, trailer);
  const twoStroke = m.engineType === '2t';
  const boxer = m.engineType === 'boxer';
  const diesel = m.engineType.startsWith('diesel');
  return {
    id: vehicle.uid,
    modelId: m.id,
    style: m.style,
    category: m.category,
    cylinders: m.cylinders || 0,
    engineType: m.engineType || 'none',
    idleRpm: m.idleRpm || 0,
    redlineRpm: m.redlineRpm || 0,
    gears: m.gears || 0,
    note: (m.engineNote || 1) * ex.tone,
    wave: boxer ? 'triangle' : (m.wave || 'sawtooth'),
    volume: (m.engineVolume || 0.9) * ex.volume,
    filter: (m.engineFilter || 1) * ex.filter,
    rasp: ex.rasp,
    crackle: ex.crackle,
    turbo: ex.turbo || 0,
    twoStroke,
    diesel,
    boxer,
    shiftTime: m.shiftTime || 0.18,
    mass: stats.mass
  };
}
