/*
 * Extra huizen en villa's langs de Kustweg (OK) en de zuidelijke ringweg
 * bij het Wilgenmeer (ZR2). De huizen gebruiken nieuwe dakvormen, garage-
 * deuren en inritten; de opritten staan hieronder als driveway-paden.
 */

const S = Math.sqrt(10);

const PALETTES = {
  terracotta: { roof: '#c95f45', roof2: '#a54834', wall: '#fbf0dc', accent: '#e9b44c' },
  slate: { roof: '#4e5d73', roof2: '#3a475a', wall: '#f3ede2', accent: '#d9a441' },
  thatch: { roof: '#b58a4f', roof2: '#8e6a3a', wall: '#f5e8cd', accent: '#5c8a6e' },
  modern: { roof: '#5b646e', roof2: '#434b54', wall: '#eef0ec', accent: '#e6a23c' },
  sage: { roof: '#6f8f68', roof2: '#557050', wall: '#f9f0df', accent: '#d97b4f' },
  navy: { roof: '#3f5d7a', roof2: '#2f485f', wall: '#f5ebd8', accent: '#e5b24c' },
  brick: { roof: '#8a4a3c', roof2: '#6b362c', wall: '#f1dfc4', accent: '#3f8f8c' },
  ochre: { roof: '#c98a3e', roof2: '#a16c2b', wall: '#fbf1dd', accent: '#4d8a7a' },
  rose: { roof: '#b95f72', roof2: '#944858', wall: '#fff1e5', accent: '#e8b84c' },
  teal: { roof: '#3d8685', roof2: '#2c6968', wall: '#f7ecd6', accent: '#f08a56' }
};

// Zet een huis op een vaste afstand (in eindbeeldpunten) van de noordrand
// van een oost-westweg, zodat de voordeur en oprit netjes op de weg uitkomen.
function frontRowY(roadBaseY, gap, h) {
  return roadBaseY - (58 + gap + h + 18) / S;
}

function house(id, name, cxBase, yBase, w, h, paletteName, extra = {}) {
  return {
    id, kind: 'house', name,
    x: cxBase - w / (2 * S), y: yBase, w, h,
    ...PALETTES[paletteName], windowGlow: true, ...extra
  };
}

const list = [];

/* --- Kustweg: nieuwe huizenrij ten noorden van de weg naar Zonnekust --- */
list.push(house('villaZon', 'Villa Zonnewijde', 3160, frontRowY(1900, 190, 128), 220, 128, 'terracotta', {
  roofStyle: 'cross', dormers: 2, upperRow: true, garage: true, garageSide: 1, chimneys: 2, porch: true,
  blurb: 'Een royale familievilla met dubbele gable, garage en een lange oprit aan de Kustweg.'
}));
list.push(house('kustToren', 'Huis met het Torentje', 3330, frontRowY(1900, 170, 108), 150, 108, 'navy', {
  roofStyle: 'tower', upperRow: true, dormers: 1, porch: true, chimneys: 1,
  blurb: 'Een herenhuis met een rond hoektorentje dat boven de daken uitkijkt.'
}));
list.push(house('kustModern', 'Het Zonnepaneel', 3490, frontRowY(1900, 165, 94), 150, 94, 'modern', {
  roofStyle: 'flat', solar: true, porch: true
}));
list.push(house('villaHorizon', 'Villa Horizon', 3670, frontRowY(1900, 190, 118), 214, 118, 'slate', {
  roofStyle: 'flat', solar: true, upperRow: true, garage: true, garageSide: -1, porch: true, chimneys: 1,
  blurb: 'Een moderne villa met platte daken, zonnepanelen en een brede inrit.'
}));
list.push(house('kustCottage', 'Rietendak', 3840, frontRowY(1900, 170, 92), 140, 92, 'thatch', {
  roofStyle: 'thatch', dormers: 1, porch: true, chimneys: 1
}));
list.push(house('kustGable', 'De Smalle Gevel', 3980, frontRowY(1900, 175, 104), 136, 104, 'brick', {
  roofStyle: 'gable', upperRow: true, dormers: 1
}));

/* --- Wilgenmeer: huizen en villa's aan de zuidelijke ringweg --- */
list.push(house('villaWilgen', 'Wilgenhof', 1610, frontRowY(4280, 190, 132), 224, 132, 'thatch', {
  roofStyle: 'thatch', dormers: 3, upperRow: true, garage: true, garageSide: 1, porch: true, chimneys: 2,
  blurb: 'Een grote rietgedekte villa met drie dakkapellen, garage en oprit aan de ringweg.'
}));
list.push(house('wilgenTown', 'Wilgenkade 2', 1780, frontRowY(4280, 175, 104), 142, 104, 'ochre', {
  roofStyle: 'cross', upperRow: true, dormers: 1
}));
list.push(house('wilgenBungalow', 'De Lage Horizon', 1920, frontRowY(4280, 170, 90), 172, 90, 'sage', {
  roofStyle: 'flat', solar: true, porch: true
}));
list.push(house('villaDuin', 'Villa Duinlicht', 2600, frontRowY(4280, 190, 126), 216, 126, 'rose', {
  roofStyle: 'hip', dormers: 2, upperRow: true, garage: true, garageSide: -1, porch: true, chimneys: 2,
  blurb: 'Een brede villa met een flauw schilddak, garage en een inrit aan de ringweg.'
}));
list.push(house('wilgenCottage', 'Het Wilgenhuisje', 2760, frontRowY(4280, 170, 92), 144, 92, 'teal', {
  roofStyle: 'thatch', dormers: 1, porch: true
}));
list.push(house('wilgenGable', 'Torentje aan de Ring', 2890, frontRowY(4280, 175, 102), 140, 102, 'brick', {
  roofStyle: 'tower', upperRow: true, dormers: 1
}));

export const varietyBuildings = list;

// Inritten voor de grote huizen met garage: van de garagedeur tot de weg.
function driveway(b, side, roadBaseY) {
  const finalLeft = b.x * S;
  const gxFinal = finalLeft + (side > 0 ? b.w - 26 : 26);
  const gxBase = gxFinal / S;
  const startBase = b.y + (b.h + 16) / S;
  return {
    pts: [[gxBase, startBase], [gxBase, roadBaseY]],
    w: 44,
    driveway: true
  };
}

export const varietyPaths = [];
for (const b of list) {
  if (b.garage) {
    const roadBaseY = b.id.startsWith('villaZon') || b.id.startsWith('kust') || b.id === 'villaHorizon' ? 1900 : 4280;
    varietyPaths.push(driveway(b, b.garageSide || 1, roadBaseY));
  }
}
