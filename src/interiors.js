/*
 * Interieurs voor alle gebouwen in de Zonnevallei.
 *
 * Elk gebouw krijgt een eigen, deterministisch opgebouwd interieur: vloer en
 * wand in de kleuren van het pand, meubels die bij het type passen en twee
 * (of drie) personages met eigen namen, rollen en gesprekken. De seed komt uit
 * het gebouw-id, zodat de indeling per pand verschilt. Dit deel is puur data
 * (geen DOM), zodat indeling en bereikbaarheid ook in Node getest kunnen worden.
 */
import { clamp, mulberry32 } from './utils.js';

const WALL = 22;

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shade(hex, amt) {
  if (!hex || hex[0] !== '#') return '#888888';
  let h = hex.slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const r = clamp(parseInt(h.slice(0, 2), 16) * (1 + amt), 0, 255) | 0;
  const g = clamp(parseInt(h.slice(2, 4), 16) * (1 + amt), 0, 255) | 0;
  const b = clamp(parseInt(h.slice(4, 6), 16) * (1 + amt), 0, 255) | 0;
  return `rgb(${r},${g},${b})`;
}

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];

function shuffle(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ------------------------------------------------------------------ */
/*  Thema's                                                            */
/* ------------------------------------------------------------------ */

const ROLE_SETS = {
  house: [
    ['Bewoner', 'Bewoonster', 'Huisbaas', 'Huisvrouw', 'Gastheer', 'Gastvrouw', 'Klusser', 'Kookliefhebber'],
    ['Huisgenoot', 'Gezinslid', 'Bezoeker', 'Vriend', 'Vriendin', 'Buurtbewoner', 'Oppas', 'Hobbykok']
  ],
  bakery: [['Bakker', 'Bakkersvrouw', 'Banketbakker'], ['Klant', 'Vaste klant', 'Broodliefhebber']],
  cafe: [['Caféhouder', 'Caféhoudster', 'Barista', 'Ober', 'Serveerster'], ['Stamgast', 'Bezoeker', 'Muzikant', 'Wandelgast']],
  tearoom: [['Theeschenker', 'Theeschenkster', 'Banketbakker'], ['Theeliefhebber', 'Bezoeker', 'Stamgast']],
  florist: [['Bloemist', 'Bloemiste', 'Medewerker'], ['Klant', 'Tuiniersvriend', 'Bezoeker']],
  fish: [['Vishandelaar', 'Visboer', 'Visverkoopster'], ['Klant', 'Visser', 'Liefhebber', 'Bezoeker']],
  icecream: [['IJsbereider', 'IJsco-verkoopster', 'Medewerker'], ['Kind', 'Klant', 'IJsliefhebber', 'Bezoeker']],
  boutique: [['Boetiekhouder', 'Verkoopster', 'Stylist'], ['Klant', 'Modefan', 'Bezoeker', 'Vriendin']],
  office: [['Havenmeester', 'Kantoormedewerker', 'Administrateur'], ['Schipper', 'Bezoeker', 'Visser', 'Koerier']],
  beach: [['Paviljoenhouder', 'Barman', 'Serveerster', 'Strandtenthouder'], ['Strandgast', 'Vakantieganger', 'Wandelgast', 'Stamgast']],
  hotel: [['Receptionist', 'Hotelmanager', 'Conciërge', 'Portier'], ['Hotelgast', 'Gast', 'Reiziger', 'Bezoeker']],
  shop: [['Winkelier', 'Eigenaar', 'Medewerker', 'Verkoopster'], ['Klant', 'Bezoeker', 'Vaste klant', 'Buurtbewoner']],
  townhall: [['Ambtenaar', 'Gemeentesecretaris', 'Wethouder', 'Baliechef'], ['Bezoeker', 'Inwoner', 'Ondernemer', 'Bruidspaar']],
  church: [['Pastoor', 'Dominee', 'Kapelaan', 'Koster', 'Diaken'], ['Parochiaan', 'Bezoeker', 'Pelgrim', 'Bruidspaar']],
  museum: [['Conservator', 'Museumgids', 'Curator', 'Suppoost'], ['Bezoeker', 'Kunstliefhebber', 'Toerist', 'Leerling']],
  barn: [['Boer', 'Boerin', 'Stalknecht', 'Stalmeisje'], ['Knecht', 'Veearts', 'Helper', 'Bezoeker']],
  farmhouse: [['Boer', 'Boerin', 'Boerenzoon', 'Boerendochter'], ['Knecht', 'Buurtbewoner', 'Bezoeker', 'Hulpje']]
};

const THEMES = {
  home: {
    label: 'Woonkamer', floor: 'planks', floorA: '#c99a63', floorB: '#b78752', roles: 'house',
    lines: [
      'Kom binnen in {name}, {zone}. Doe je jas uit en voel je thuis.',
      'Welkom in onze woonkamer. Ik heb net thee gezet voor bezoek.',
      'Dit is {name}; een van de gezelligste huisjes van {zone}.',
      'Mijn favoriete plekje is de stoel naast het raam, vooral tegen de avond.'
    ]
  },
  cottage: {
    label: 'Knusse huiskamer', floor: 'planks', floorA: '#bb8755', floorB: '#a47144', roles: 'house',
    lines: [
      'Welkom in {name}! Alles hier is met de hand gemaakt en goed gebruikt.',
      'Het vuur brandt heerlijk in deze knusse kamer van {zone}.',
      'Mijn huisje in {name} ruikt altijd naar hout en verse kruiden.',
      'Pak gerust een stoel; hier luistert iedereen naar elkaar.'
    ]
  },
  villa: {
    label: 'Statige woonkamer', floor: 'checker', floorA: '#e9ddc6', floorB: '#c8b391', roles: 'house',
    lines: [
      'Welkom in {name}, een van de ruimere huizen van {zone}.',
      'Mijn familie woont hier met veel plezier; kijk gerust rond.',
      'De hoge ramen en het brede bureau geven {name} iets deftigs.',
      'We hebben de kamer zelf ingericht, met veel licht en ruimte.'
    ]
  },
  bakery: {
    label: 'Bakkerij', floor: 'tiles', floorA: '#e5cba4', floorB: '#cfae80', roles: 'bakery',
    lines: [
      'Ruik je dat? In {name} gaat de hele dag de oven aan.',
      'Vers brood, croissants en taart: alles wordt hier zelf gebakken.',
      'Welkom in {name}! Het deeg staat alweer te rijzen.',
      'Mijn favoriete broodje is nog warm; wil je soms proeven?'
    ]
  },
  cafe: {
    label: 'Café', floor: 'checker', floorA: '#d9b98c', floorB: '#8c6348', roles: 'cafe',
    lines: [
      'Welkom in {name}! Pak een tafeltje en geniet van de koffie.',
      'Hier in {name} komen mensen graag even bijpraten.',
      'Onze espresso is een van de beste van {zone}, zeggen ze.',
      'Zal ik een kopje koffie of thee voor je inschenken?'
    ]
  },
  tearoom: {
    label: 'Theehuis', floor: 'planks', floorA: '#c89a6b', floorB: '#ac8056', roles: 'tearoom',
    lines: [
      'Welkom bij {name}, waar de thee en gebakjes klaarstaan.',
      'We schenken hier wel twaalf soorten thee; ruik maar eens.',
      'Een warme scone met jam is het huisrecept van {name}.',
      'Ga zitten en laat de rust van {zone} even over je heen komen.'
    ]
  },
  florist: {
    label: 'Bloemenwinkel', floor: 'tiles', floorA: '#e8dfca', floorB: '#cfc3a9', roles: 'florist',
    lines: [
      'Welkom in {name}! Kijk gerust tussen de bloemen en planten.',
      'Deze bos is vanochtend vers gebracht; hij ruikt heerlijk.',
      'Bloemen maken van {zone} elke dag een beetje vrolijker.',
      'Wil je een boeket voor iemand meenemen? Ik maak het direct.'
    ]
  },
  fishshop: {
    label: 'Vishandel', floor: 'checker', floorA: '#e2ebea', floorB: '#adc6c8', roles: 'fish',
    lines: [
      'Welkom in {name}! De vangst van vandaag ligt al op ijs.',
      'Verse vis uit de buurt: daar draait het hier allemaal om.',
      'Onze haring is beroemd in {zone}; je moet hem eens proberen.',
      'De kraam wordt elke ochtend opnieuw gevuld met het beste van de zee.'
    ]
  },
  fishmarket: {
    label: 'Vishal', floor: 'tiles', floorA: '#dbe5e2', floorB: '#b7c9c6', roles: 'fish',
    lines: [
      'Welkom in {name}! Kies maar uit het verse aanbod van vandaag.',
      'De ijsbaan houdt alles koel, van garnalen tot zeebaars.',
      'In deze vishal van {zone} ruik je de zee nog het beste.',
      'Verser dan dit krijg je het bijna nergens, hoor.'
    ]
  },
  icecream: {
    label: 'IJssalon', floor: 'checker', floorA: '#fbe5e7', floorB: '#f0c0c8', roles: 'icecream',
    lines: [
      'Hoi! Welkom in {name}. Welke smaak mag het zijn?',
      'Aardbei, pistache, chocolade of een frisse sorbet: we hebben alles.',
      'Een ijsje bij {name} hoort erbij op een mooie dag in {zone}.',
      'Het ijs wordt hier dagelijks vers gedraaid in kleine bakken.'
    ]
  },
  boutique: {
    label: 'Boetiek', floor: 'planks', floorA: '#ddc7a8', floorB: '#c6aa85', roles: 'boutique',
    lines: [
      'Welkom in {name}! Deze week hangen er weer nieuwe kleren.',
      'We kiezen hier alles met zorg uit: kleding, sjaals en accessoires.',
      'Deze boetiek is een klein paradijsje voor wie van stijl houdt.',
      'Pas gerust even; achter het scherm is een pashokje.'
    ]
  },
  office: {
    label: 'Havenkantoor', floor: 'tiles', floorA: '#d8dad3', floorB: '#bcc2bc', roles: 'office',
    lines: [
      'Welkom op het kantoor van {name}. Waarmee kan ik helpen?',
      'Hier houden we alle scheepvaart, lading en bonnen van de haven bij.',
      'De kaarten aan de muur laten de vaarroutes bij {zone} zien.',
      'Het is hier misschien stil, maar buiten op de kade is het druk.'
    ]
  },
  beach: {
    label: 'Strandtent', floor: 'planks', floorA: '#d3aa7a', floorB: '#b98c5d', roles: 'beach',
    lines: [
      'Welkom bij {name}! Kom er gezellig bij zitten.',
      'Een koel drankje en een plekje uit de wind: dat vind je hier.',
      'Vanaf dit terras kijk je zo de zee in; het strand van {zone} lonkt.',
      'De zomeravonden hier zijn het mooist als de zon zakt.'
    ]
  },
  shop: {
    label: 'Winkel', floor: 'tiles', floorA: '#e3d7c0', floorB: '#cdbb9d', roles: 'shop',
    lines: [
      'Welkom in {name}! Kijk gerust even rond tussen de schappen.',
      'We hebben van alles wat: voor huis, tuin en onderweg.',
      'De winkel in {zone} draait al jaren op vertrouwde klanten.',
      'Kan ik je helpen iets lekkers of handigs te vinden?'
    ]
  },
  townhall: {
    label: 'Burgemeesterskamer', floor: 'tiles', floorA: '#d8cdb8', floorB: '#c6b8a0', roles: 'townhall',
    lines: [
      'Welkom in {name}, het bestuurscentrum van {zone}.',
      'Hier regelen we van bouwvergunningen tot dorpsfeesten.',
      'De kaart van de vallei hangt altijd binnen handbereik.',
      'De rode loper ligt uit; we ontvangen hier graag bezoekers.'
    ]
  },
  church: {
    label: 'Kerk', floor: 'tiles', floorA: '#ddd3bf', floorB: '#c6b89f', roles: 'church',
    lines: [
      'Welkom in {name}, de kerk van {zone}.',
      'Kom gerust even zitten; de stilte doet hier altijd goed.',
      'De gebrandschilderde ramen vertellen oude verhalen uit de streek.',
      'Boven bij het altaar branden kaarsen voor bezoekers en bewoners.'
    ]
  },
  museum: {
    label: 'Museum', floor: 'checker', floorA: '#e9e2d4', floorB: '#cfc4ae', roles: 'museum',
    lines: [
      'Welkom in {name}! De tentoonstelling over {zone} is net geopend.',
      'Kijk gerust rond langs de vitrines; alles heeft een eigen verhaal.',
      'Onze gidsen vertellen graag meer over de geschiedenis van de streek.',
      'De mooiste stukken staan achterin, bij de grote zaal.'
    ]
  },
  barn: {
    label: 'Schuur', floor: 'dirt', floorA: '#c2a36b', floorB: '#ad8e57', roles: 'barn',
    lines: [
      'Welkom in de schuur van {name}! Pas op voor het hooi.',
      'Hier staan gereedschap, balen en de voorraad voor de winter.',
      'In deze schuur van {zone} is altijd wel iets te doen.',
      'De geur van vers hooi hoort erbij, vinden wij.'
    ]
  },
  farmhouse: {
    label: 'Boerenkeuken', floor: 'tiles', floorA: '#dcc09a', floorB: '#c3a179', roles: 'farmhouse',
    lines: [
      'Welkom op de boerderij! De keuken is hier het hart van het huis.',
      'Zitten? De pannenkoeken staan bijna op tafel.',
      'Op {name} werken we van het vroege licht tot de avondklok.',
      'De oogst van {zone} ruik je hier in de keuken nog het best.'
    ]
  }
};

/* Verdiepingsgebonden thema's voor appartementsgebouwen en het hotel. */
const APARTMENT_GROUND_CFG = {
  label: 'Entreehal', floor: 'tiles', floorA: '#d9cdb8', floorB: '#c2b39a', roles: 'house', homeLike: false,
  lines: [
    'Dit is de gedeelde entreehal van {name}; de trap of lift zit links in de muur.',
    'Vanuit deze hal kom je op alle verdiepingen van {name}.',
    'De brievenbussen en kapstok staan hier beneden in de hal van {zone}.',
    'Neem de trap of de lift naar boven; daar liggen de woonkamers.'
  ]
};
const APARTMENT_FLOOR_CFG = {
  label: 'Woonverdieping', floor: 'planks', floorA: '#c99a63', floorB: '#b78752', roles: 'house', homeLike: true,
  lines: [
    'Dit is een woonverdieping van {name}; de trap of lift komt uit op de overloop.',
    'Boven woont het heerlijk rustig met uitzicht over {zone}.',
    'De woonkamer en keuken liggen aan de raamkant, de slaapkamer rechts.',
    'Alles is hier netjes ingericht; kijk gerust even rond.'
  ]
};
const HOTEL_LOBBY_CFG = {
  label: 'Hotellobby', floor: 'checker', floorA: '#e9ddc6', floorB: '#c8b391', roles: 'hotel', homeLike: false,
  lines: [
    'Welkom in de lobby van {name}! De receptie staat voor je klaar.',
    'Vanuit de lobby neem je de lift naar de hotelkamers op de bovenste verdiepingen.',
    'Gasten van {name} melden zich hier in de lobby van {zone} aan.',
    'Laat gerust je bagage even staan; de kamers zijn zo klaar.'
  ]
};
const HOTEL_ROOM_CFG = {
  label: 'Hotelkamer', floor: 'planks', floorA: '#c99a63', floorB: '#b78752', roles: 'hotel', homeLike: false,
  lines: [
    'Dit is een hotelkamer van {name}, met uitzicht over {zone}.',
    'De lift komt uit op de gang; vanaf hier stap je zo je kamer binnen.',
    'Het bed staat aan de raamkant en de kledingkast rechts bij de muur.',
    'Een verblijf in {name} voelt als thuiskomen aan zee.'
  ]
};

const SHOP_NAMES = {
  bakery: /bakker|bolletje/,
  cafe: /caf|branding|heuvelkling|zoete appel|bollenkroon/,
  tearoom: /thee/,
  florist: /bloem|tulp|flowers|bloesem/,
  icecream: /ijs/,
  boutique: /boetiek|mode|kleding/,
  office: /havenkantoor|kantoor/,
  beach: /paviljoen|strand|plein/,
  fish: /vis|haring|zee/,
  shop: /./
};

function themeFor(b) {
  const s = `${b.id} ${b.name}`.toLowerCase();
  switch (b.kind) {
    case 'townhall': return 'townhall';
    case 'church': return 'church';
    case 'museum': return 'museum';
    case 'barn': return 'barn';
    case 'farmhouse': return 'farmhouse';
    case 'cottage': return 'cottage';
    case 'market': return 'fishmarket';
    case 'kiosk': return 'beach';
    case 'shop': {
      for (const [key, re] of Object.entries(SHOP_NAMES)) {
        if (key === 'shop') continue;
        if (re.test(s) && !(key === 'beach' && /strandtent|strandpaviljoen/.test(s))) return key;
      }
      if (/strandtent|strandpaviljoen/.test(s)) return 'beach';
      return 'shop';
    }
    default: {
      if (b.garage || b.w >= 150 || /villa|toren|horizon|zonnewijde|wilgenhof|duinlicht|herenkade/.test(s)) return 'villa';
      if (/hut|riet|cottage|huisje|klein|knus/.test(s)) return 'cottage';
      return 'home';
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Personen en gesprekken                                             */
/* ------------------------------------------------------------------ */

const FIRST_NAMES = [
  'Anna', 'Bram', 'Clara', 'Daan', 'Eva', 'Finn', 'Griet', 'Hugo', 'Ines', 'Joris',
  'Kaat', 'Lars', 'Mila', 'Niels', 'Olga', 'Piet', 'Quinten', 'Rosa', 'Sem', 'Tessa',
  'Udo', 'Vera', 'Wim', 'Xander', 'Yara', 'Zeno', 'Aafke', 'Bart', 'Celine', 'Dirk',
  'Els', 'Femke', 'Gert', 'Hanne', 'Ivo', 'Joke', 'Koen', 'Lotte', 'Maarten', 'Nora',
  'Otto', 'Puck', 'Rens', 'Sofie', 'Tijn', 'Ulla', 'Veer', 'Wouter', 'Yfke', 'Zora',
  'Bente', 'Cas', 'Diede', 'Ewout', 'Fleur', 'Guus', 'Heleen', 'Ida', 'Jelle', 'Kiki'
];

const FACTS = [
  'Deze kamer heeft een eigen sfeer die je nergens anders in {zone} vindt.',
  'Ik heb alles zelf ingericht met spullen uit de buurt.',
  'Vanuit het raam kijk je uit op een rustig hoekje van {zone}.',
  'Bezoekers zeggen altijd dat {name} zo gastvrij voelt.',
  'Over de inrichting heb ik lang nagedacht; elk hoekje heeft een verhaal.',
  'Als je goed kijkt, zie je hier en daar een herinnering aan {zone}.',
  'Het licht valt hier vooral in de ochtend prachtig naar binnen.',
  'Ik ruim hier elke dag op, maar het blijft er altijd een beetje gezellig rommelig.'
];

const SKINS = ['#f2c19d', '#e6b08a', '#f7d3b5', '#cf976f', '#a9714f', '#8b5a3c'];
const HAIRS = ['#6a452c', '#3d2a1f', '#9b6c3f', '#c39158', '#4b3a32', '#7a4f35', '#d9b67a', '#2f2521'];
const JACKETS = ['#3f8f8c', '#c96a55', '#d9a441', '#6f8f68', '#4f6b8f', '#b26a7d', '#8a6f52', '#5b7f8a', '#e08a5c'];
const SHIRTS = ['#fff3df', '#f8e7c8', '#eef4f1', '#ffe7d1', '#f1ead9'];
const PANTS = ['#3b4f6b', '#4c4a55', '#5a4233', '#2f4a4a', '#6b5b4a'];
const LONG_HAIR = [true, false, false, true];
const SOFA_COLORS = ['#3f8f8c', '#c96a55', '#70866a', '#4f6f8f', '#b9825a', '#875a7a'];
const BLANKETS = ['#e08a6a', '#5c9a96', '#e6bc59', '#9a7ab8', '#7aa16f'];
const RUGS = [
  ['#d96b5a', '#f6d7a8', '#8f3f38'],
  ['#3f8f8c', '#f2e4c8', '#2a6462'],
  ['#b28cc7', '#f5e9f5', '#6d4d86'],
  ['#d9a441', '#7b5638', '#f8eed8'],
  ['#5b8f7a', '#f1e6c8', '#355f4f'],
  ['#d88a5a', '#fff1d6', '#9a5638']
];
const PLANTS = ['#4f8f5c', '#5fa36a', '#3f7f52', '#6aae6f'];

function makeLook(rng, theme, role) {
  const s = `${theme} ${role}`.toLowerCase();
  const look = {
    skin: pick(rng, SKINS),
    hair: pick(rng, HAIRS),
    hairLong: pick(rng, LONG_HAIR),
    jacket: pick(rng, JACKETS),
    shirt: pick(rng, SHIRTS),
    pants: pick(rng, PANTS)
  };
  if (theme === 'bakery' && /bakker|bakkers|banket/.test(s)) look.hatKind = 'chef';
  else if ((theme === 'barn' || theme === 'farmhouse') && /boer|knecht|stal/.test(s)) look.hatKind = 'straw';
  else if (theme === 'office' && /havenmeester|schipper/.test(s)) look.hatKind = 'captain';
  else {
    const r = rng();
    if (theme === 'cafe' && /café|barista|ober|serveer/.test(s)) look.hatKind = r < 0.45 ? 'cap' : (r < 0.7 ? 'beanie' : 'bun');
    else if (r < 0.28) look.hatKind = pick(rng, ['cap', 'beanie', 'bun', 'none', 'none']);
    else look.hatKind = 'none';
  }
  if (look.hatKind && look.hatKind !== 'none') look.hatColor = pick(rng, JACKETS);
  if (rng() < 0.26) look.glasses = true;
  if (rng() < 0.2) look.beard = look.hair;
  else if (rng() < 0.18) look.mustache = true;
  if (rng() < 0.28) look.scarf = pick(rng, ['#e7654f', '#3f8f8c', '#d9a441', '#8b6bb1']);
  if (rng() < 0.14) look.backpack = pick(rng, ['#d97a4a', '#4f7f8f', '#7a8f4f']);
  return look;
}

function fillTemplate(text, vars) {
  return text.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
}

function makeNpcs(I, b, themeCfg, theme, zoneName, rng, spots) {
  const homeLike = themeCfg.homeLike ?? ['home', 'cottage', 'villa', 'farmhouse'].includes(theme);
  const roles = ROLE_SETS[themeCfg.roles] || ROLE_SETS.shop;
  const names = shuffle(rng, FIRST_NAMES);
  const count = spots.length;
  const lines = themeCfg.lines;
  const npcs = [];
  for (let i = 0; i < count; i++) {
    const role = pick(rng, roles[Math.min(i, roles.length - 1)]);
    const name = names[i % names.length];
    const look = makeLook(rng, theme, role);
    const vars = { name: b.name, zone: zoneName, theme: themeCfg.label.toLowerCase(), npc: name };
    const greeting = i === 0
      ? `Welkom in ${b.name}! Ik ben ${name}, ${role.toLowerCase()}${homeLike ? ' van dit huis' : ' hier'}.`
      : `Hallo! Ik ben ${name}, ${role.toLowerCase()} in ${b.name}.`;
    const themeLine = fillTemplate(lines[(hashStr(b.id) + i * 2 + Math.floor(rng() * lines.length)) % lines.length], vars);
    const fact = fillTemplate(pick(rng, FACTS), vars);
    const other = count > 1 ? npcs[0] : null;
    const outro = other
      ? `Mijn ${homeLike ? 'huisgenoot' : 'collega'} ${other.name} is er ook; loop gerust even langs.`
      : `Kijk gerust even rond in ${b.name}.`;
    const pages = [greeting, themeLine, `${fact} ${outro}`];
    npcs.push({
      id: `${b.id}-npc${i}`,
      name,
      role,
      look,
      x: spots[i].x,
      y: spots[i].y,
      facing: Math.PI / 2,
      angle: Math.PI / 2,
      pages
    });
  }
  return npcs;
}

/* ------------------------------------------------------------------ */
/*  Indeling                                                           */
/* ------------------------------------------------------------------ */

const WALLPAPER = ['stripes', 'dots', 'plain', 'wainscot'];
const ART_MOTIFS = ['landscape', 'sun', 'boat', 'flowers', 'abstract', 'map', 'clock', 'portrait'];
const WALL_ART_COLORS = ['#e9b44c', '#d96b5a', '#3f8f8c', '#7a9a6a', '#9a7ab8', '#d88a5a'];

function buildInterior(b, opts = {}) {
  const zoneName = opts.zoneName || 'Zonnevallei';
  const floor = Math.max(0, Math.floor(opts.floor || 0));
  const rng = mulberry32(hashStr(`${b.id}|${b.name}|interior-v1${floor ? `|floor${floor}` : ''}`));
  const theme = themeFor(b);
  const baseCfg = THEMES[theme] || THEMES.home;
  const levelCount = Math.max(1, Math.floor(Number(b.levels) || 1));
  const maxFloor = Math.max(0, levelCount - 1);
  const isHotel = b.id === 'zhHotel';
  const multiLevelHouse = b.kind === 'house' && levelCount > 1;
  const cfg = multiLevelHouse
    ? (isHotel
        ? (floor === 0 ? HOTEL_LOBBY_CFG : HOTEL_ROOM_CFG)
        : (floor === 0 ? APARTMENT_GROUND_CFG : APARTMENT_FLOOR_CFG))
    : baseCfg;
  const npcTheme = isHotel ? 'hotel' : (multiLevelHouse ? 'home' : theme);
  const W = clamp(Math.round(360 + b.w * 1.2), 460, 660);
  const H = clamp(Math.round(240 + b.h * 1.0), 310, 410);
  const wall = shade(b.wall || '#f3e7d0', -0.08);
  const trim = shade(b.wall || '#f3e7d0', 0.1);
  const accent = b.accent || '#e9b44c';
  const roof = b.roof || '#c25f47';
  const wood = pick(rng, ['#b88753', '#a8764a', '#c4925d', '#9d6c43', '#8b5b3a']);
  const woodDark = shade(wood, -0.22);
  const spawn = { x: W / 2, y: H - WALL - 64 };
  const exitPoint = { x: W / 2, y: H - WALL - 26 };
  const items = [];
  const solids = [];
  const rugs = [];
  const hasVerticalAccess = maxFloor > 0 && (floor > 0 || b.elevator || b.stairs || levelCount > 1);
  const portalType = hasVerticalAccess ? (b.elevator ? 'elevator' : 'stairs') : null;
  const portalDirection = floor < maxFloor ? 'up' : 'down';
  // De lift/trap zit tegen de linkerzijwand, zoals een echt trappenhuis.
  const portal = portalType ? {
    type: portalType,
    x: WALL + 30, y: H - WALL - 96, w: 58, h: 46,
    direction: portalDirection,
    floor,
    label: portalType === 'elevator'
      ? (portalDirection === 'up' ? 'Lift naar boven' : 'Lift naar beneden')
      : (portalDirection === 'up' ? 'Trap naar boven' : 'Trap naar beneden')
  } : null;
  const portalStand = portal ? { x: portal.x + portal.w / 2 + 24, y: portal.y } : null;
  const portalZone = portal ? {
    x0: WALL + 4, x1: Math.max(portal.x + portal.w / 2 + 40, W / 2 - 64),
    y0: portal.y - portal.h / 2 - 16, y1: H - WALL - 4
  } : null;
  const I = {
    buildingId: b.id,
    name: floor > 0 ? `${b.name} · ${floor}e verdieping` : b.name,
    kind: b.kind,
    theme,
    themeLabel: floor > 0 ? `${cfg.label} · ${floor}e verdieping` : cfg.label,
    zoneName,
    level: floor,
    floorLabel: floor > 0 ? `${floor}e verdieping` : 'Begane grond',
    exitEnabled: floor === 0,
    portal: null,
    portalStand: null,
    w: W, h: H, wall, wallTrim: trim, accent, roof, wood, woodDark,
    wallPaper: pick(rng, WALLPAPER),
    floor: { style: cfg.floor, a: cfg.floorA, b: cfg.floorB, line: 'rgba(70,48,30,.16)' },
    rugs, items, solids, npcs: [], spawn, exitPoint,
    door: { x: W / 2, w: 78 },
    windows: [], wallArt: []
  };

  // Ramen en muurdecoratie op de bovenwand.
  const twoWindows = W < 540;
  const winXs = twoWindows ? [0.28, 0.72] : [0.24, 0.5, 0.76];
  I.windows = winXs.map((f) => ({ x: W * f, w: twoWindows ? 48 : 44, curtain: pick(rng, ['none', 'sage', 'coral', 'cream']) }));
  const artXs = twoWindows ? [0.09, 0.91] : [0.09, 0.91];
  I.wallArt = artXs.map((f) => ({
    x: W * f, w: 26, motif: pick(rng, ART_MOTIFS), color: pick(rng, WALL_ART_COLORS)
  }));
  if (theme === 'townhall') I.wallArt[0].motif = 'map';
  if (theme === 'church') { I.wallArt[0].motif = 'cross'; I.wallArt[1].motif = 'cross'; for (const win of I.windows) win.curtain = 'none'; }
  if (theme === 'museum') { I.wallArt[0].motif = 'portrait'; for (const win of I.windows) win.curtain = 'none'; }
  if (theme === 'office') I.wallArt[1].motif = 'map';

  const cxFix = (w, f) => {
    const start = WALL + 6 + w / 2;
    const range = W - 2 * (WALL + 6) - w;
    return start + Math.max(0, range) * clamp(f, 0, 1);
  };
  const cyFix = (h, f) => {
    const start = WALL + 6 + h / 2;
    const range = H - 2 * (WALL + 6) - h;
    return start + Math.max(0, range) * clamp(f, 0, 1);
  };

  function pointRect(px, py, r, cx, cy, w, h) {
    const nx = clamp(px, cx - w / 2, cx + w / 2);
    const ny = clamp(py, cy - h / 2, cy + h / 2);
    return (px - nx) * (px - nx) + (py - ny) * (py - ny) < r * r;
  }

  function rectFree(cx, cy, w, h, margin = 7) {
    const l = cx - w / 2, r = cx + w / 2, t = cy - h / 2, bt = cy + h / 2;
    if (l < WALL + 2 || r > W - WALL - 2 || t < WALL + 2 || bt > H - WALL - 2) return false;
    // Houd de deur en het looppad naar de deur vrij.
    if (r > W / 2 - 68 && l < W / 2 + 68 && bt > H - WALL - 112) return false;
    // Houd de trap/lift en de plek ervoor vrij voor de speler.
    if (portalZone && r > portalZone.x0 && l < portalZone.x1 && bt > portalZone.y0 && t < portalZone.y1) return false;
    if (pointRect(spawn.x, spawn.y, 28, cx, cy, w, h)) return false;
    if (pointRect(exitPoint.x, exitPoint.y, 24, cx, cy, w, h)) return false;
    for (const s of solids) {
      if (l < s.x + s.w / 2 + margin && r > s.x - s.w / 2 - margin &&
          t < s.y + s.h / 2 + margin && bt > s.y - s.h / 2 - margin) return false;
    }
    return true;
  }

  function addSolid(type, cx, cy, w, h, extra = {}) {
    if (!rectFree(cx, cy, w, h)) return null;
    const item = { type, x: cx, y: cy, w, h, ...extra };
    items.push(item);
    solids.push({ x: cx, y: cy, w, h });
    return item;
  }

  function addOn(side, f, type, w, h, extra = {}, jitter = 3) {
    const tries = [0, -0.06, 0.06, -0.12, 0.12];
    for (let ti = 0; ti < tries.length; ti++) {
      const f2 = clamp(f + tries[ti], 0, 1);
      const j = ti === 0 ? (rng() * 2 - 1) * jitter : 0;
      let cx, cy;
      if (side === 'top') { cx = cxFix(w, f2) + j; cy = cyFix(h, 0); }
      else if (side === 'bottom') { cx = cxFix(w, f2) + j; cy = cyFix(h, 1); }
      else if (side === 'left') { cx = cxFix(w, 0); cy = cyFix(h, f2) + j; }
      else { cx = cxFix(w, 1); cy = cyFix(h, f2) + j; }
      const placed = addSolid(type, cx, cy, w, h, extra);
      if (placed) return placed;
    }
    return null;
  }

  function addFree(type, cx, cy, w, h, extra = {}) {
    return addSolid(type, Math.round(cx), Math.round(cy), w, h, extra);
  }

  function addRug(cx, cy, w, h, shape, colors, style) {
    rugs.push({
      x: clamp(cx, WALL + w / 2 + 4, W - WALL - w / 2 - 4),
      y: clamp(cy, WALL + h / 2 + 4, H - WALL - h / 2 - 4),
      w, h, shape: shape || 'rounded', colors: colors || pick(rng, RUGS), style: style || 'border'
    });
  }

  if (portal) {
    items.push(portal);
    solids.push({ x: portal.x, y: portal.y, w: portal.w, h: portal.h });
    I.portal = portal;
    I.portalStand = portalStand;
  }

  let layoutTheme;
  if (multiLevelHouse) {
    layoutTheme = isHotel
      ? (floor === 0 ? LAYOUTS.hotelLobby : LAYOUTS.hotelRoom)
      : (floor === 0 ? LAYOUTS.apartmentGround : LAYOUTS.apartment);
  } else {
    layoutTheme = LAYOUTS[theme] || LAYOUTS.home;
  }
  layoutTheme({ I, b, rng, W, H, addOn, addFree, addRug, addSolid });

  // Rooster met vrije, bereikbare plekken voor de personages.
  const spots = pickNpcSpots(I, rng, theme === 'townhall' ? 3 : 2);
  I.npcs = makeNpcs(I, b, cfg, npcTheme, zoneName, rng, spots);
  return I;
}

function freeAt(I, x, y, r = 11) {
  if (x < WALL + r || x > I.w - WALL - r || y < WALL + r || y > I.h - WALL - r) return false;
  for (const s of I.solids) {
    const nx = clamp(x, s.x - s.w / 2, s.x + s.w / 2);
    const ny = clamp(y, s.y - s.h / 2, s.y + s.h / 2);
    const dx = x - nx, dy = y - ny;
    if (dx * dx + dy * dy < r * r) return false;
  }
  return true;
}

function reachableGrid(I, r = 11) {
  const step = 8;
  const minX = WALL + r, maxX = I.w - WALL - r;
  const minY = WALL + r, maxY = I.h - WALL - r;
  const cols = Math.floor((maxX - minX) / step) + 1;
  const rows = Math.floor((maxY - minY) / step) + 1;
  const free = new Uint8Array(cols * rows);
  for (let iy = 0; iy < rows; iy++) {
    for (let ix = 0; ix < cols; ix++) {
      free[iy * cols + ix] = freeAt(I, minX + ix * step, minY + iy * step, r) ? 1 : 0;
    }
  }
  const sx = Math.round((I.spawn.x - minX) / step);
  const sy = Math.round((I.spawn.y - minY) / step);
  const start = clamp(sy, 0, rows - 1) * cols + clamp(sx, 0, cols - 1);
  const seen = new Uint8Array(cols * rows);
  const queue = [start];
  seen[start] = 1;
  for (let qi = 0; qi < queue.length; qi++) {
    const idx = queue[qi];
    const ix = idx % cols, iy = (idx - ix) / cols;
    const neigh = [[ix - 1, iy], [ix + 1, iy], [ix, iy - 1], [ix, iy + 1]];
    for (const [nx, ny] of neigh) {
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const nidx = ny * cols + nx;
      if (!free[nidx] || seen[nidx]) continue;
      seen[nidx] = 1;
      queue.push(nidx);
    }
  }
  return { cols, rows, step, minX, minY, free, seen };
}

function pickNpcSpots(I, rng, count) {
  const grid = reachableGrid(I, 11);
  const { cols, rows, step, minX, minY, seen } = grid;
  const candidates = [];
  for (let iy = 0; iy < rows; iy++) {
    for (let ix = 0; ix < cols; ix++) {
      if (!seen[iy * cols + ix]) continue;
      const x = minX + ix * step, y = minY + iy * step;
      if (!freeAt(I, x, y, 16)) continue;
      const ds = Math.hypot(x - I.spawn.x, y - I.spawn.y);
      const de = Math.hypot(x - I.exitPoint.x, y - I.exitPoint.y);
      if (ds < 74 || de < 62) continue;
      candidates.push({ x, y });
    }
  }
  let pool = shuffle(rng, candidates);
  if (pool.length < count) {
    // Minder strenge selectie als de kamer vol staat.
    for (let iy = 0; iy < rows; iy++) {
      for (let ix = 0; ix < cols; ix++) {
        if (!seen[iy * cols + ix]) continue;
        const x = minX + ix * step, y = minY + iy * step;
        if (!freeAt(I, x, y, 13)) continue;
        if (Math.hypot(x - I.spawn.x, y - I.spawn.y) < 58) continue;
        pool.push({ x, y });
      }
    }
    pool = shuffle(rng, pool);
  }
  const spots = [];
  for (const p of pool) {
    if (spots.every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= 76)) spots.push(p);
    if (spots.length >= count) break;
  }
  while (spots.length < count && pool.length) spots.push(pool[spots.length % pool.length]);
  return spots.slice(0, count);
}

/* ------------------------------------------------------------------ */
/*  Themagerichte indelingen                                           */
/* ------------------------------------------------------------------ */

const LAYOUTS = {
  home({ I, rng, W, H, addOn, addFree, addRug }) {
    const flip = rng() < 0.5;
    const cx = W * (flip ? 0.36 : 0.64);
    addRug(cx, H * 0.60, Math.min(218, W * 0.44), 114, rng() < 0.5 ? 'rounded' : 'oval');
    addOn('top', flip ? 0.24 : 0.76, 'counter', 130, 44, { kind: 'kitchen' });
    addOn('top', flip ? 0.77 : 0.23, rng() < 0.55 ? 'fireplace' : 'bookshelf', 102, 36, {});
    addOn('bottom', flip ? 0.02 : 0.98, 'sofa', 110, 42, { color: pick(rng, SOFA_COLORS) });
    addOn(flip ? 'right' : 'left', 0.46, 'bed', 84, 106, { blanket: pick(rng, BLANKETS) });
    addFree('coffeeTable', cx, H * 0.60, 64, 38, { color: I.wood });
    addFree('diningTable', W * (flip ? 0.65 : 0.35), H * 0.38, 94, 70, { chairs: 4 });
    addFree('armchair', cx + (flip ? -82 : 82), H * 0.64, 44, 38, { color: pick(rng, SOFA_COLORS) });
    addOn('bottom', flip ? 0.86 : 0.14, 'wardrobe', 84, 36, { color: pick(rng, ['#8a5b3a', '#a8744a', '#6f7f8f']) });
    addFree('plant', W - WALL - 28, WALL + 30, 28, 28, { green: pick(rng, PLANTS) });
    addFree('plant', WALL + 28, H - WALL - 30, 26, 26, { green: pick(rng, PLANTS) });
    addFree('coatRack', W / 2 - 88, H - WALL - 30, 24, 24, {});
    if (rng() < 0.55) addFree('toyBox', W / 2 + 90, H - WALL - 32, 38, 28, { color: pick(rng, ['#d96b5a', '#3f8f8c', '#d9a441']) });
    if (rng() < 0.65) addFree('floorLamp', cx + (flip ? 86 : -86), H * 0.46, 24, 24, { color: I.accent });
    if (rng() < 0.5) addFree('cabinet', W * (flip ? 0.17 : 0.83), H * 0.72, 54, 32, { color: I.wood });
  },

  apartmentGround({ I, rng, W, H, addOn, addFree, addRug }) {
    addRug(W * 0.56, H * 0.58, Math.min(150, W * 0.30), Math.min(190, H * 0.42), 'rounded', pick(rng, RUGS), 'runner');
    addOn('top', 0.26, 'cabinet', 90, 36, { color: I.wood });
    addOn('top', 0.56, 'plant', 34, 34, { green: pick(rng, PLANTS) });
    addOn('top', 0.80, 'bench', 72, 28, { color: '#8a5b3a' });
    addOn('right', 0.42, 'cabinet', 34, 82, { color: I.wood });
    addFree('armchair', W * 0.76, H * 0.68, 44, 38, { color: pick(rng, SOFA_COLORS) });
    addFree('plant', W - WALL - 30, H - WALL - 34, 28, 28, { green: pick(rng, PLANTS) });
    addFree('coatRack', W * 0.64, H * 0.46, 24, 24, {});
    addFree('fileStack', W * 0.42, H * 0.56, 26, 26, {});
  },

  apartment({ I, rng, W, H, addOn, addFree, addRug }) {
    addRug(W * 0.62, H * 0.60, Math.min(216, W * 0.40), 112, rng() < 0.5 ? 'rounded' : 'oval');
    addOn('top', 0.78, 'counter', 132, 44, { kind: 'kitchen' });
    addOn('top', 0.18, 'sofa', 102, 42, { color: pick(rng, SOFA_COLORS) });
    addOn('right', 0.46, 'bed', 88, 108, { blanket: pick(rng, BLANKETS) });
    addFree('diningTable', W * 0.50, H * 0.40, 88, 62, { chairs: 4 });
    addFree('coffeeTable', W * 0.54, H * 0.64, 64, 38, { color: I.wood });
    addOn('right', 0.82, 'wardrobe', 76, 32, { color: pick(rng, ['#8a5b3a', '#a8744a', '#6f7f8f']) });
    addFree('armchair', W * 0.68, H * 0.78, 44, 38, { color: pick(rng, SOFA_COLORS) });
    addFree('floorLamp', W * 0.36, H * 0.44, 24, 24, { color: I.accent });
    addOn('left', 0.20, 'plant', 28, 28, { green: pick(rng, PLANTS) });
  },

  hotelLobby({ I, rng, W, H, addOn, addFree, addRug }) {
    addRug(W * 0.60, H * 0.60, Math.min(230, W * 0.42), 100, 'rounded', pick(rng, RUGS), 'runner');
    addOn('top', 0.72, 'counter', 164, 46, { kind: 'register' });
    addOn('top', 0.20, 'bench', 76, 28, { color: '#8a5b3a' });
    addOn('right', 0.48, 'sofa', 110, 42, { color: pick(rng, SOFA_COLORS) });
    addFree('coffeeTable', W * 0.58, H * 0.62, 64, 38, { color: I.wood });
    addOn('bottom', 0.90, 'cabinet', 72, 32, { color: I.wood });
    addFree('plant', W * 0.38, WALL + 42, 28, 28, { green: pick(rng, PLANTS) });
    addFree('plant', W - WALL - 30, H - WALL - 34, 28, 28, { green: pick(rng, PLANTS) });
  },

  hotelRoom({ I, rng, W, H, addOn, addFree, addRug }) {
    addRug(W * 0.58, H * 0.58, Math.min(190, W * 0.36), 100, 'rounded', pick(rng, RUGS), 'runner');
    addOn('top', 0.72, 'bed', 96, 108, { blanket: pick(rng, BLANKETS) });
    addOn('top', 0.22, 'cabinet', 64, 32, { color: I.wood });
    addOn('right', 0.68, 'wardrobe', 78, 32, { color: pick(rng, ['#8a5b3a', '#a8744a', '#6f7f8f']) });
    addFree('diningTable', W * 0.44, H * 0.44, 72, 58, { chairs: 2 });
    addFree('armchair', W * 0.72, H * 0.82, 44, 38, { color: pick(rng, SOFA_COLORS) });
    addFree('floorLamp', W * 0.34, H * 0.34, 24, 24, { color: I.accent });
    addFree('plant', W * 0.30, WALL + 44, 28, 28, { green: pick(rng, PLANTS) });
  },

  cottage({ I, rng, W, H, addOn, addFree, addRug }) {
    LAYOUTS.home({ I, rng, W, H, addOn, addFree, addRug });
    addOn('top', 0.5, 'fireplace', 92, 34, {});
    addFree('bench', W * 0.5, H - WALL - 96, 70, 26, {});
  },

  villa({ I, rng, W, H, addOn, addFree, addRug }) {
    LAYOUTS.home({ I, rng, W, H, addOn, addFree, addRug });
    addFree('armchair', W * 0.5, H * 0.27, 44, 38, { color: pick(rng, SOFA_COLORS) });
    addFree('plant', WALL + 28, WALL + 30, 28, 28, { green: pick(rng, PLANTS) });
    addFree('display', W - WALL - 60, H * 0.76, 92, 34, { kind: 'books' });
  },

  bakery({ I, rng, W, H, addOn, addFree, addRug }) {
    const flip = rng() < 0.5;
    addRug(W * 0.5, H * 0.67, 160, 66, 'rounded');
    addOn('top', flip ? 0.34 : 0.66, 'counter', 156, 46, { kind: 'bakery' });
    addOn('top', flip ? 0.77 : 0.23, 'display', 112, 40, { kind: 'bread' });
    addOn(flip ? 'left' : 'right', 0.44, 'shelf', 30, 106, { kind: 'bread' });
    addFree('roundTable', W * 0.20, H * 0.55, 72, 72, { color: I.wood, cups: true });
    addFree('roundTable', W * 0.80, H * 0.55, 72, 72, { color: I.wood, cups: true });
    addFree('oven', W * (flip ? 0.86 : 0.14), H * 0.76, 50, 42, {});
    addFree('plant', W - WALL - 26, H - WALL - 32, 26, 26, { green: pick(rng, PLANTS) });
    addFree('crate', W / 2 - 94, H - WALL - 34, 30, 30, {});
    addFree('coatRack', W / 2 + 92, H - WALL - 32, 24, 24, {});
  },

  cafe({ I, rng, W, H, addOn, addFree, addRug }, cake) {
    const flip = rng() < 0.5;
    addRug(W * 0.5, H * 0.60, 170, 84, 'rounded');
    addOn('top', flip ? 0.32 : 0.68, 'counter', 148, 46, { kind: cake ? 'cake' : 'bar' });
    addOn('top', flip ? 0.77 : 0.23, cake ? 'display' : 'shelf', 108, 38, { kind: cake ? 'cake' : 'bottles' });
    const spots = [[0.18, 0.48], [0.82, 0.48], [0.24, 0.79], [0.76, 0.79], [0.50, 0.42]];
    const order = shuffle(rng, spots);
    let placed = 0;
    for (const [fx, fy] of order) {
      if (placed >= 3) break;
      if (addFree('roundTable', W * fx, H * fy, 66, 66, { color: I.wood, cups: true })) placed++;
    }
    addFree('plant', WALL + 26, WALL + 32, 26, 26, { green: pick(rng, PLANTS) });
    addFree('plant', W - WALL - 26, H - WALL - 34, 26, 26, { green: pick(rng, PLANTS) });
    addFree('crate', WALL + 30, H - WALL - 34, 30, 30, {});
    addOn('bottom', flip ? 0.04 : 0.96, 'bench', 68, 26, { color: I.wood });
    if (rng() < 0.6) addFree('floorLamp', W * 0.5, H * 0.32, 24, 24, { color: I.accent });
  },

  tearoom(ctx) { return LAYOUTS.cafe(ctx, true); },

  florist({ I, rng, W, H, addOn, addFree, addRug }) {
    addRug(W * 0.5, H * 0.62, 150, 82, 'oval', pick(rng, RUGS));
    addOn('top', 0.32, 'counter', 120, 44, { kind: 'florist' });
    addOn('top', 0.72, 'flowerTable', 108, 40, {});
    addOn('left', 0.45, 'flowerTable', 36, 110, {});
    addOn('right', 0.45, 'flowerTable', 36, 110, {});
    addFree('plant', W * 0.22, H * 0.76, 30, 30, { green: pick(rng, PLANTS) });
    addFree('plant', W * 0.80, H * 0.76, 30, 30, { green: pick(rng, PLANTS) });
    addFree('plant', W * 0.5, H * 0.40, 28, 28, { green: pick(rng, PLANTS) });
    addFree('crate', W / 2 - 94, H - WALL - 34, 30, 30, {});
    addFree('wateringCan', W / 2 + 94, H - WALL - 34, 24, 24, { color: '#3f8f8c' });
  },

  fishshop({ I, rng, W, H, addOn, addFree, addRug }) {
    const flip = rng() < 0.5;
    addRug(W * 0.5, H * 0.66, 174, 70, 'rounded', ['#5b8fa8', '#e8f1f2', '#34637a']);
    addOn('top', flip ? 0.34 : 0.66, 'counter', 158, 46, { kind: 'fish' });
    addOn('top', flip ? 0.77 : 0.23, 'display', 110, 40, { kind: 'fish' });
    addOn(flip ? 'left' : 'right', 0.44, 'shelf', 30, 104, { kind: 'fish' });
    addFree('crate', W * 0.17, H * 0.60, 32, 32, {});
    addFree('crate', W * 0.22, H * 0.79, 32, 32, {});
    addFree('barrel', W * 0.83, H * 0.62, 30, 30, {});
    addFree('barrel', W * 0.78, H * 0.80, 30, 30, {});
    addFree('fishTank', W * 0.5, H * 0.34, 92, 34, {});
    addFree('plant', W - WALL - 26, WALL + 32, 26, 26, { green: pick(rng, PLANTS) });
  },

  fishmarket({ I, rng, W, H, addOn, addFree, addRug }) {
    const flip = rng() < 0.5;
    addRug(W * 0.5, H * 0.66, 180, 68, 'rounded', ['#5b8fa8', '#e8f1f2', '#34637a']);
    addOn('top', flip ? 0.34 : 0.66, 'counter', 158, 46, { kind: 'fish' });
    addOn('top', flip ? 0.77 : 0.23, 'display', 110, 40, { kind: 'fish' });
    addOn(flip ? 'left' : 'right', 0.44, 'shelf', 30, 104, { kind: 'fish' });
    addFree('crate', W * 0.17, H * 0.60, 32, 32, {});
    addFree('crate', W * 0.22, H * 0.79, 32, 32, {});
    addFree('barrel', W * 0.83, H * 0.62, 30, 30, {});
    addFree('barrel', W * 0.78, H * 0.80, 30, 30, {});
    addFree('plant', W - WALL - 26, WALL + 32, 26, 26, { green: pick(rng, PLANTS) });
    addFree('fishTank', W * 0.5, H * 0.32, 92, 34, {});
  },

  icecream({ I, rng, W, H, addOn, addFree, addRug }) {
    const flip = rng() < 0.5;
    addRug(W * 0.5, H * 0.63, 150, 74, 'oval', ['#f4b6c2', '#fff4e8', '#d97a92']);
    addOn('top', flip ? 0.34 : 0.66, 'counter', 140, 46, { kind: 'icecream' });
    addOn('top', flip ? 0.76 : 0.24, 'display', 108, 40, { kind: 'icecream' });
    addFree('roundTable', W * 0.21, H * 0.58, 64, 64, { color: '#f3c1c9', cups: true });
    addFree('roundTable', W * 0.79, H * 0.58, 64, 64, { color: '#b9dfe0', cups: true });
    addFree('shelf', W * 0.5, H * 0.33, 96, 32, { kind: 'jars' });
    addFree('plant', W - WALL - 26, H - WALL - 32, 26, 26, { green: pick(rng, PLANTS) });
    addFree('toyBox', W / 2 - 94, H - WALL - 32, 34, 26, { color: '#f2b33d' });
  },

  boutique({ I, rng, W, H, addOn, addFree, addRug }) {
    const flip = rng() < 0.5;
    addRug(W * 0.5, H * 0.63, 170, 88, 'rounded', ['#c9a2b8', '#f8ecdf', '#8f5f7a']);
    addOn('top', flip ? 0.30 : 0.70, 'counter', 112, 44, { kind: 'register' });
    addOn('top', flip ? 0.73 : 0.27, 'shelf', 112, 34, { kind: 'clothes' });
    addOn(flip ? 'right' : 'left', 0.44, 'shelf', 30, 108, { kind: 'clothes' });
    addOn(flip ? 'left' : 'right', 0.44, 'display', 104, 38, { kind: 'clothes' });
    addOn('bottom', flip ? 0.05 : 0.95, 'bench', 72, 26, { color: pick(rng, ['#d9a7b8', '#8f7aa8', '#c98c70']) });
    addFree('screen', W * 0.50, H * 0.36, 78, 26, { color: I.accent });
    addFree('plant', W - WALL - 26, WALL + 30, 26, 26, { green: pick(rng, PLANTS) });
    addFree('plant', WALL + 26, H - WALL - 32, 26, 26, { green: pick(rng, PLANTS) });
    addFree('display', W * 0.5, H * 0.74, 74, 32, { kind: 'clothes' });
  },

  office({ I, rng, W, H, addOn, addFree, addRug }) {
    const flip = rng() < 0.5;
    addRug(W * 0.5, H * 0.64, 180, 80, 'rounded', ['#4f6f8f', '#e6ecf0', '#2f4a63']);
    addOn('top', flip ? 0.34 : 0.66, 'desk', 124, 48, { kind: 'office' });
    addOn('top', flip ? 0.76 : 0.24, 'bookshelf', 104, 34, { kind: 'files' });
    addOn(flip ? 'left' : 'right', 0.42, 'cabinet', 38, 92, { color: '#5d7685' });
    addFree('desk', W * (flip ? 0.22 : 0.78), H * 0.68, 96, 44, { kind: 'map' });
    addFree('fishTank', W * (flip ? 0.76 : 0.24), H * 0.56, 86, 32, {});
    addFree('fileStack', W / 2 - 94, H - WALL - 34, 26, 26, {});
    addFree('plant', W - WALL - 26, WALL + 32, 26, 26, { green: pick(rng, PLANTS) });
    addFree('plant', WALL + 26, H - WALL - 32, 26, 26, { green: pick(rng, PLANTS) });
  },

  beach({ I, rng, W, H, addOn, addFree, addRug }) {
    const flip = rng() < 0.5;
    addRug(W * 0.5, H * 0.64, 170, 76, 'rounded', ['#e8c07a', '#fff2dc', '#3f8f9c']);
    addOn('top', flip ? 0.34 : 0.66, 'counter', 144, 46, { kind: 'bar' });
    addOn('top', flip ? 0.77 : 0.23, 'shelf', 106, 34, { kind: 'bottles' });
    const spots = [[0.20, 0.55], [0.80, 0.55], [0.26, 0.80], [0.74, 0.80], [0.5, 0.42]];
    const order = shuffle(rng, spots);
    let placed = 0;
    for (const [fx, fy] of order) {
      if (placed >= 2) break;
      if (addFree('roundTable', W * fx, H * fy, 68, 68, { color: '#e8d1a8', cups: true, parasol: true })) placed++;
    }
    addOn('bottom', flip ? 0.04 : 0.96, 'bench', 72, 26, { color: '#c99a6a' });
    addFree('barrel', W * (flip ? 0.86 : 0.14), H * 0.70, 30, 30, {});
    addFree('plant', W - WALL - 28, H - WALL - 34, 30, 30, { green: '#4f9a6a' });
    addFree('surfboard', WALL + 34, H * 0.72, 26, 76, { color: pick(rng, ['#3f8f9c', '#e07a5f', '#e9b44c']) });
    addFree('crate', W / 2 + 92, H - WALL - 34, 30, 30, {});
  },

  shop({ I, rng, W, H, addOn, addFree, addRug }) {
    const flip = rng() < 0.5;
    addRug(W * 0.5, H * 0.64, 160, 74, 'rounded');
    addOn('top', flip ? 0.34 : 0.66, 'counter', 134, 46, { kind: 'register' });
    addOn('top', flip ? 0.77 : 0.23, 'shelf', 110, 36, { kind: pick(rng, ['goods', 'jars', 'books']) });
    addOn(flip ? 'left' : 'right', 0.44, 'shelf', 32, 108, { kind: 'goods' });
    addOn(flip ? 'right' : 'left', 0.44, 'display', 100, 38, { kind: 'goods' });
    addFree('crate', W / 2 - 94, H - WALL - 34, 30, 30, {});
    addFree('crate', W / 2 + 94, H - WALL - 34, 30, 30, {});
    addFree('plant', W - WALL - 28, WALL + 32, 28, 28, { green: pick(rng, PLANTS) });
    addFree('plant', WALL + 28, H - WALL - 34, 26, 26, { green: pick(rng, PLANTS) });
  },

  church({ I, rng, W, H, addOn, addFree, addRug }) {
    addRug(W * 0.56, H * 0.58, Math.min(92, W * 0.2), Math.min(210, H * 0.56), 'rounded', ['#7a2b28', '#e9c46a', '#a83f3a'], 'runner');
    addOn('top', 0.56, 'desk', 112, 46, { kind: 'office' });
    addOn('top', 0.22, 'flowerTable', 62, 34, {});
    addOn('top', 0.88, 'flowerTable', 62, 34, {});
    addFree('flagStand', W * 0.56, H * 0.31, 28, 28, { color: pick(rng, ['#e9b44c', '#a83f3a', '#3f6f86']) });
    const rows = [0.43, 0.55, 0.67];
    for (const fy of rows) {
      addFree('bench', W * 0.27, H * fy, Math.min(86, W * 0.2), 25, { color: '#7a5230' });
      addFree('bench', W * 0.81, H * fy, Math.min(86, W * 0.2), 25, { color: '#7a5230' });
    }
    addOn('bottom', 0.10, 'bench', 64, 25, { color: '#7a5230' });
    addOn('bottom', 0.92, 'bench', 64, 25, { color: '#7a5230' });
    addFree('plant', W - WALL - 28, WALL + 32, 28, 28, { green: pick(rng, PLANTS) });
    addFree('plant', WALL + 26, WALL + 34, 26, 26, { green: pick(rng, PLANTS) });
  },

  museum({ I, rng, W, H, addOn, addFree, addRug }) {
    addRug(W * 0.56, H * 0.60, Math.min(168, W * 0.32), 94, 'rounded', ['#cfc4ae', '#f3ead8', '#8a6b4a'], 'border');
    addOn('top', 0.24, 'display', 92, 36, { kind: 'goods' });
    addOn('top', 0.54, 'display', 92, 36, { kind: 'goods' });
    addOn('top', 0.80, 'desk', 100, 44, { kind: 'office' });
    addOn('left', 0.28, 'display', 32, 88, { kind: 'goods' });
    addOn('right', 0.26, 'display', 32, 88, { kind: 'goods' });
    addFree('display', W * 0.34, H * 0.52, 38, 74, { kind: 'goods' });
    addFree('display', W * 0.76, H * 0.52, 38, 74, { kind: 'goods' });
    addFree('bench', W * 0.55, H * 0.48, 84, 26, { color: '#8a5b3a' });
    addFree('screen', W * 0.55, H * 0.70, 72, 24, { color: pick(rng, ['#c97b5a', '#5f8fa8', '#8f9a5a']) });
    addFree('plant', W - WALL - 28, WALL + 32, 28, 28, { green: pick(rng, PLANTS) });
    addFree('plant', WALL + 26, H - WALL - 34, 26, 26, { green: pick(rng, PLANTS) });
  },

  townhall({ I, rng, W, H, addOn, addFree, addRug }) {
    const flip = rng() < 0.5;
    addRug(W / 2, H * 0.66, 88, Math.min(214, H * 0.5), 'rounded', ['#a83f3a', '#e9c46a', '#7a2b28'], 'runner');
    addOn('top', flip ? 0.36 : 0.64, 'desk', 130, 50, { kind: 'office' });
    addOn('top', flip ? 0.76 : 0.24, 'bookshelf', 110, 36, { kind: 'books' });
    addOn(flip ? 'left' : 'right', 0.40, 'cabinet', 40, 96, { color: '#7a5b3e' });
    addOn(flip ? 'right' : 'left', 0.42, 'bench', 62, 28, { color: '#8a5b3a' });
    addOn('bottom', flip ? 0.04 : 0.96, 'bench', 76, 28, { color: '#8a5b3a' });
    addFree('plant', W - WALL - 28, WALL + 32, 28, 28, { green: pick(rng, PLANTS) });
    addFree('plant', WALL + 28, H - WALL - 34, 28, 28, { green: pick(rng, PLANTS) });
    addFree('plant', W - WALL - 28, H - WALL - 34, 28, 28, { green: pick(rng, PLANTS) });
    addFree('table', W * (flip ? 0.22 : 0.78), H * 0.64, 74, 62, { color: I.wood, chairs: 2, papers: true });
    addFree('flagStand', W * 0.5, H * 0.30, 30, 30, { color: pick(rng, ['#ef6f5b', '#3ba7a3', '#e9b44c']) });
  },

  barn({ I, rng, W, H, addOn, addFree, addRug }) {
    const flip = rng() < 0.5;
    addRug(W * 0.5, H * 0.58, 190, 104, 'rounded', ['#d8b86a', '#c49a4a', '#e6cc88'], 'hay');
    addOn('top', flip ? 0.36 : 0.64, 'desk', 118, 46, { kind: 'workbench' });
    addOn('top', flip ? 0.77 : 0.23, 'trough', 112, 40, {});
    addOn(flip ? 'left' : 'right', 0.42, 'shelf', 32, 108, { kind: 'tools' });
    addOn(flip ? 'right' : 'left', 0.46, 'haybale', 54, 38, {});
    addFree('haybale', W * 0.20, H * 0.76, 54, 38, {});
    addFree('haybale', W * 0.80, H * 0.76, 54, 38, {});
    addFree('barrel', W * 0.5, H * 0.35, 32, 32, {});
    addFree('crate', W / 2 - 96, H - WALL - 36, 32, 32, {});
    addFree('crate', W / 2 + 96, H - WALL - 36, 32, 32, {});
    addFree('woodpile', W - WALL - 34, H - WALL - 36, 41, 24, {});
    addFree('wheelbarrow', W * 0.5, H * 0.72, 46, 30, { color: '#b9825a' });
  },

  farmhouse({ I, rng, W, H, addOn, addFree, addRug }) {
    const flip = rng() < 0.5;
    addRug(W * 0.5, H * 0.60, 190, 100, 'rounded');
    addOn('top', flip ? 0.26 : 0.74, 'counter', 138, 46, { kind: 'kitchen' });
    addOn('top', flip ? 0.76 : 0.24, 'fireplace', 108, 36, {});
    addOn('bottom', flip ? 0.03 : 0.97, 'sofa', 104, 40, { color: pick(rng, SOFA_COLORS) });
    addOn(flip ? 'right' : 'left', 0.44, 'shelf', 34, 104, { kind: 'jars' });
    addFree('diningTable', W * (flip ? 0.64 : 0.36), H * 0.44, 100, 74, { chairs: 4 });
    addFree('armchair', W * (flip ? 0.23 : 0.77), H * 0.68, 44, 38, { color: pick(rng, SOFA_COLORS) });
    addOn('bottom', flip ? 0.84 : 0.16, 'cabinet', 62, 32, { color: I.wood });
    addFree('plant', W - WALL - 28, WALL + 32, 28, 28, { green: pick(rng, PLANTS) });
    addFree('coatRack', W / 2 - 90, H - WALL - 32, 24, 24, {});
    addFree('toyBox', W / 2 + 92, H - WALL - 34, 36, 28, { color: '#c96a55' });
  }
};
/* ------------------------------------------------------------------ */
/*  Botsing en weergavetransform                                       */
/* ------------------------------------------------------------------ */

export function interiorFree(I, x, y, r = 11) {
  return freeAt(I, x, y, r);
}

export function interiorView(view, I, isTouch) {
  // Liggende telefoons hebben weinig hoogte maar veel breedte: houd de kamer
  // tussen de boven-HUD en de lagere bediening, met een grotere zoom.
  const landscape = isTouch && view.w > view.h * 1.2;
  const top = isTouch ? (landscape ? 48 : 76) : 64;
  const bottom = isTouch ? (landscape ? 76 : 196) : 56;
  const availW = Math.max(160, view.w - 24);
  const availH = Math.max(120, view.h - top - bottom);
  const zoom = clamp(Math.min(availW / (I.w + 48), availH / (I.h + 48)), 0.32, 1.5);
  return { cx: view.w / 2, cy: top + availH / 2, zoom };
}

export { buildInterior, WALL };
