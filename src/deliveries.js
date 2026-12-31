/*
 * Bezorgsysteem en dynamische goederenbeurs voor Wegwijs.
 *
 * Dit deel is puur data en logica (geen DOM), zodat ritten, laadruimte,
 * marktprijzen en beloningen ook in Node getest kunnen worden. De wereld
 * levert een catalogus van gebouwen met deurcoördinaten; daarmee worden
 * ritten van 1-3 bezorgingen samengesteld die binnen één trucklading passen.
 */
import { clamp, mulberry32 } from './utils.js';

export const TRUCK_CAPACITY = 12;
export const TICK_MINUTES = 15;
export const PRODUCT_ORDER = ['meel', 'bloemen', 'vis', 'groenten'];

export const PRODUCTS = {
  meel: {
    id: 'meel', name: 'Meel', unit: 'zak', plural: 'zakken', emoji: '🌾',
    color: '#d99a2b', weight: 3, basePrice: 14, minQty: 1, maxQty: 3,
    blurb: 'Voor bakkerijen, cafés en theehuizen.'
  },
  bloemen: {
    id: 'bloemen', name: 'Bloemen', unit: 'bos', plural: 'bossen', emoji: '💐',
    color: '#d96187', weight: 2, basePrice: 20, minQty: 1, maxQty: 4,
    blurb: 'Verse boeketten voor de horeca en huisadressen.'
  },
  vis: {
    id: 'vis', name: 'Vis', unit: 'krat', plural: 'kratten', emoji: '🐟',
    color: '#3d93ad', weight: 3, basePrice: 26, minQty: 1, maxQty: 3,
    blurb: 'Koel vervoerd van de haven naar de keuken.'
  },
  groenten: {
    id: 'groenten', name: 'Groenten', unit: 'kist', plural: 'kisten', emoji: '🥕',
    color: '#5f9c55', weight: 2, basePrice: 18, minQty: 1, maxQty: 4,
    blurb: 'Van de boerderij naar cafés, bakkers en huizen.'
  }
};

const SUPPLIER_IDS = {
  meel: ['farmhouse', 'barn', 'klaverFarmhouse', 'klaverBarn', 'witteFarmhouse', 'witteBarn'],
  bloemen: ['flowershop', 'bollenBloemen', 'dsBloemen', 'zhBloemen'],
  vis: ['fishmarket', 'zuidVishandel'],
  groenten: ['barn', 'farmhouse', 'klaverFarmhouse', 'klaverBarn', 'witteFarmhouse', 'witteBarn']
};

const DEST_IDS = {
  meel: [
    'bakery', 'cafe', 'theehuis', 'cafeHeuvel', 'cafeAppel', 'strandtent',
    'dsBakkerij', 'dsStrandcafe', 'bollenCafe', 'bollenBakkerij',
    'strandpaviljoen', 'wilgenPaviljoen',
    'zhBakkerij', 'zhHotel', 'zhRestaurant1', 'zhRestaurant2', 'zhBrasserie',
    'zhBrasserie2', 'zhBistro', 'zhCafe'
  ],
  bloemen: [
    'cafe', 'theehuis', 'townhall', 'harboroffice', 'strandtent', 'cafeHeuvel',
    'cafeAppel', 'stadhuis', 'dsStrandcafe', 'dsBoetiek', 'bollenCafe',
    'wilgenPaviljoen', 'strandpaviljoen', 'bakery', 'dsBakkerij', 'bollenBakkerij',
    'zhStadhuis', 'zhHotel', 'zhBoetiek1', 'zhMode', 'zhRestaurant1', 'zhRestaurant2', 'zhCafe'
  ],
  vis: [
    'cafe', 'theehuis', 'strandtent', 'cafeHeuvel', 'cafeAppel', 'dsStrandcafe',
    'strandpaviljoen', 'wilgenPaviljoen', 'harboroffice', 'bollenCafe',
    'zhRestaurant1', 'zhRestaurant2', 'zhBrasserie', 'zhBrasserie2', 'zhBistro',
    'zhStrandpaviljoen', 'zhHotel'
  ],
  groenten: [
    'cafe', 'theehuis', 'bakery', 'strandtent', 'cafeHeuvel', 'cafeAppel',
    'dsStrandcafe', 'strandpaviljoen', 'bollenCafe', 'bollenBakkerij',
    'wilgenPaviljoen', 'dsBakkerij',
    'zhRestaurant1', 'zhRestaurant2', 'zhBrasserie', 'zhBrasserie2', 'zhBistro',
    'zhCafe', 'zhHotel', 'zhStrandpaviljoen'
  ]
};

const HOUSE_CHANCE = { meel: 0.28, bloemen: 0.44, vis: 0.18, groenten: 0.32 };

const MARKET_EVENTS = [
  {
    productId: 'meel', title: 'Bakkersfeest',
    text: 'De bakkerijen draaien overuren: meel is extra gevraagd op de markt.'
  },
  {
    productId: 'bloemen', title: 'Tulpenfeest in Bollenvallei',
    text: 'Bloemen vliegen over de toonbank; boeketten leveren meer op.'
  },
  {
    productId: 'vis', title: 'Verse vangst in de haven',
    text: 'De boten komen vol binnen: de vraag naar verse vis stijgt.'
  },
  {
    productId: 'groenten', title: 'Oogstdag op de boerderij',
    text: 'De oogst is binnen en de keukens kopen graag verse groenten in.'
  }
];

const EVENT_PERIOD = 6;
const EVENT_ACTIVE = 4;
const MARKET_HISTORY = 12;
const SEED_PHASES = { meel: 0.4, bloemen: 2.1, vis: 4.0, groenten: 5.3 };
const DIFFICULTY_LABELS = ['Makkelijk', 'Makkelijk', 'Gemiddeld', 'Pittig', 'Zwaar', 'Doorzetter'];
const LEVEL_TITLES = ['Stagiair', 'Bezorger', 'Koerier', 'Routekenner', 'Wijkbaas', 'Zonnekoerier', 'Legende van de Vallei'];

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function marketEventAt(tick) {
  const period = Math.floor(tick / EVENT_PERIOD);
  const offset = ((period % MARKET_EVENTS.length) + MARKET_EVENTS.length) % MARKET_EVENTS.length;
  if (tick % EVENT_PERIOD >= EVENT_ACTIVE) return null;
  const ev = MARKET_EVENTS[offset];
  return {
    ...ev,
    startedAt: period * EVENT_PERIOD * TICK_MINUTES,
    untilTick: (period * EVENT_PERIOD + EVENT_ACTIVE) * TICK_MINUTES
  };
}

function baseDemandAt(productId, tick, seed) {
  const phase = (SEED_PHASES[productId] || 0) + seed * 0.37;
  return clamp(
    0.98 +
      0.22 * Math.sin((tick + seed) * 0.21 + phase) +
      0.11 * Math.sin(tick * 0.47 + phase * 2.1) +
      0.06 * Math.sin(tick * 0.13 + phase * 3.2),
    0.6, 1.42
  );
}

function targetPriceFor(productId, demand, seed) {
  const base = PRODUCTS[productId].basePrice;
  return base * (0.52 + 0.48 * demand);
}

function buildMarket(clockMin, seed = 1) {
  const tick = Math.floor(clockMin / TICK_MINUTES);
  const market = {
    tick,
    lastStep: tick,
    seed,
    event: marketEventAt(tick),
    boosts: {},
    products: {}
  };
  for (const id of PRODUCT_ORDER) {
    const product = PRODUCTS[id];
    const history = [];
    const startTick = tick - (MARKET_HISTORY - 1);
    for (let t = startTick; t <= tick; t++) {
      const ev = marketEventAt(t);
      const demand = clamp(
        baseDemandAt(id, t, seed) + (ev && ev.productId === id ? 0.38 : 0),
        0.55, 1.8
      );
      history.push(Math.max(1, Math.round(targetPriceFor(id, demand, seed))));
    }
    const evNow = market.event;
    const demandNow = clamp(
      baseDemandAt(id, tick, seed) + (evNow && evNow.productId === id ? 0.38 : 0),
      0.55, 1.8
    );
    const price = history[history.length - 1];
    const prevPrice = history.length > 1 ? history[history.length - 2] : price;
    market.boosts[id] = 0;
    market.products[id] = {
      id, basePrice: product.basePrice, price, prevPrice,
      trend: price - prevPrice, demand: Math.round(demandNow * 100) / 100,
      history
    };
  }
  return market;
}

function tickMarket(market, tick) {
  market.tick = tick;
  market.event = marketEventAt(tick);
  for (const id of PRODUCT_ORDER) {
    const product = PRODUCTS[id];
    const p = market.products[id];
    const boost = market.boosts[id] || 0;
    const eventBoost = market.event && market.event.productId === id ? 0.38 : 0;
    const demand = clamp(baseDemandAt(id, tick, market.seed) + eventBoost + boost, 0.55, 1.8);
    const target = targetPriceFor(id, demand, market.seed);
    const old = p.price;
    const jitter = Math.sin(tick * 1.37 + (SEED_PHASES[id] || 0)) * 0.35;
    let next = old + (target - old) * 0.46 + jitter;
    next = clamp(next, product.basePrice * 0.66, product.basePrice * 1.58);
    p.prevPrice = old;
    p.price = Math.max(1, Math.round(next));
    p.trend = p.price - old;
    p.demand = Math.round(demand * 100) / 100;
    p.history.push(p.price);
    if (p.history.length > MARKET_HISTORY) p.history.shift();
    market.boosts[id] = boost * 0.86;
  }
}

export function advanceMarket(market, clockMin) {
  const target = Math.floor(clockMin / TICK_MINUTES);
  if (!Number.isFinite(market.lastStep)) market.lastStep = target;
  let changed = false;
  let guard = 0;
  while (market.lastStep < target && guard++ < 500) {
    market.lastStep += 1;
    tickMarket(market, market.lastStep);
    changed = true;
  }
  return changed;
}

export function marketDemandLabel(demand) {
  if (demand < 0.82) return 'Rustig';
  if (demand < 1.06) return 'Normaal';
  if (demand < 1.32) return 'Gevraagd';
  return 'Schaars';
}

export function createCatalog(world) {
  const buildings = world.buildings.map((b) => {
    const mx = b.x + b.w / 2;
    const my = b.y + b.h / 2;
    const z = world.zoneAt ? world.zoneAt(mx, my) : null;
    const doorY = b.baseY ?? (b.y + b.h + 18);
    return {
      id: b.id,
      name: b.name,
      kind: b.kind,
      x: mx,
      y: doorY,
      doorX: mx,
      doorY,
      w: b.w,
      h: b.h,
      zone: (z && z.name) || 'Zonnevallei'
    };
  });
  return { buildings, byId: new Map(buildings.map((b) => [b.id, b])) };
}

function supplierPool(catalog, productId) {
  const result = [];
  for (const id of SUPPLIER_IDS[productId] || []) {
    const b = catalog.byId.get(id);
    if (b) result.push(b);
  }
  return result;
}

function destinationPools(catalog, productId) {
  const supplierIds = new Set(SUPPLIER_IDS[productId] || []);
  const biz = [];
  for (const id of DEST_IDS[productId] || []) {
    const b = catalog.byId.get(id);
    if (b && !supplierIds.has(b.id) && !biz.includes(b)) biz.push(b);
  }
  const houses = catalog.buildings.filter((b) => b.kind === 'house' && !supplierIds.has(b.id));
  return { biz, houses };
}

function pickSupplier(catalog, productId, rng) {
  const pool = supplierPool(catalog, productId);
  if (pool.length) return pool[Math.floor(rng() * pool.length) % pool.length];
  // Noodfallback als een leverancier ontbreekt: kies een passend gebouw.
  const any = catalog.buildings.find((b) => ['farmhouse', 'barn', 'bakery', 'cafe'].includes(b.id));
  return any || catalog.buildings[0] || null;
}

function pickDestinations(catalog, productId, supplier, count, rng) {
  const { biz, houses } = destinationPools(catalog, productId);
  const houseChance = HOUSE_CHANCE[productId] ?? 0.25;
  const used = new Set([supplier.id]);
  const chosen = [];
  for (let i = 0; i < count; i++) {
    let candidate = null;
    for (let t = 0; t < 28; t++) {
      const useHouse = houses.length && rng() < houseChance;
      const pool = useHouse ? houses : biz;
      if (!pool.length) continue;
      const b = pool[Math.floor(rng() * pool.length) % pool.length];
      if (used.has(b.id)) continue;
      candidate = b;
      break;
    }
    // Ruimere terugval: liever een andere zaak dan een rit met te weinig stops.
    if (!candidate) {
      const fallback = [...biz, ...houses].find((b) => !used.has(b.id));
      candidate = fallback || null;
    }
    if (!candidate) break;
    used.add(candidate.id);
    chosen.push(candidate);
  }
  return chosen;
}

function buildRoute(state, catalog, productId, requestedDrops, capacity = TRUCK_CAPACITY) {
  const idNum = state.nextRouteId++;
  const cap = Math.max(1, Math.floor(Number(capacity) || TRUCK_CAPACITY));
  const rng = mulberry32(
    (state.seed * 7919 + idNum * 104729 + state.market.tick * 131 + state.level * 17) >>> 0
  );
  const product = PRODUCTS[productId];
  const supplier = pickSupplier(catalog, productId, rng);
  if (!supplier) return null;
  // Elke aflevering heeft minstens één eenheid nodig; grotere ladingen dan
  // het voertuig aankan worden dus nooit gegenereerd of geaccepteerd.
  const maxDropsByCapacity = Math.floor(cap / (product.weight * product.minQty));
  if (maxDropsByCapacity < 1) return null;
  const picked = pickDestinations(catalog, productId, supplier, Math.max(1, Math.min(3, requestedDrops, maxDropsByCapacity)), rng);
  if (!picked.length) return null;

  const dropCount = picked.length;
  const weight = product.weight;
  let usedVolume = 0;
  const rawDrops = [];
  for (let i = 0; i < dropCount; i++) {
    const remaining = dropCount - i - 1;
    const maxByCapacity = Math.floor((cap - usedVolume - remaining * weight) / weight);
    const maxQty = Math.max(product.minQty, Math.min(
      product.maxQty + (dropCount === 1 ? 2 : 0),
      maxByCapacity
    ));
    const span = Math.max(0, maxQty - product.minQty);
    const qty = product.minQty + Math.floor(rng() * (span + 1));
    const volume = qty * weight;
    usedVolume += volume;
    rawDrops.push({
      buildingId: picked[i].id,
      name: picked[i].name,
      zone: picked[i].zone,
      kind: picked[i].kind,
      x: picked[i].x,
      y: picked[i].y,
      qty,
      volume,
      done: false
    });
  }

  // Bezoek de stops in een logische, korte volgorde vanaf de leverancier.
  const ordered = [];
  const pool = rawDrops.slice();
  let current = supplier;
  let totalDistance = 0;
  while (pool.length) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < pool.length; i++) {
      const d = Math.hypot(pool[i].x - current.x, pool[i].y - current.y);
      if (d < bestDist) { bestDist = d; bestIdx = i; }
    }
    const [next] = pool.splice(bestIdx, 1);
    totalDistance += bestDist;
    ordered.push(next);
    current = next;
  }

  const difficulty = clamp(
    1 + totalDistance / 7000 + (dropCount - 1) * 0.55 + usedVolume / (cap * 3),
    1, 5
  );
  const stars = clamp(Math.round(difficulty), 1, 5);
  const difficultyLabel = DIFFICULTY_LABELS[stars] || 'Gemiddeld';
  const mp = state.market.products[productId];
  const demandMult = 0.86 + mp.demand * 0.22;
  const levelMult = 1 + (state.level - 1) * 0.05;
  const dropPayBase = (d) => Math.max(
    8,
    Math.round((10 + d.qty * mp.price * 0.24 * demandMult) * levelMult)
  );
  let totalMoney = 0;
  let totalXp = 0;
  for (const d of ordered) {
    d.rewardMoney = dropPayBase(d);
    d.rewardXp = Math.max(4, Math.round((5 + d.qty * 2 + d.volume * 0.35) * (0.9 + difficulty * 0.1)));
    totalMoney += d.rewardMoney;
    totalXp += d.rewardXp;
  }
  const bonusMoney = Math.max(12, Math.round((16 + totalDistance / 900 + difficulty * 12) * levelMult));
  const bonusXp = Math.max(8, Math.round((10 + difficulty * 10 + dropCount * 4) * (1 + (state.level - 1) * 0.05)));

  return {
    id: `rit-${idNum}`,
    productId,
    productName: product.name,
    supplier: {
      id: supplier.id, name: supplier.name, zone: supplier.zone, x: supplier.x, y: supplier.y
    },
    drops: ordered,
    dropCount,
    cargoVolume: usedVolume,
    capacity: cap,
    totalDistance,
    km: totalDistance / 1000,
    difficulty: Math.round(difficulty * 10) / 10,
    stars,
    difficultyLabel,
    bonusMoney,
    bonusXp,
    rewardMoney: totalMoney + bonusMoney,
    rewardXp: totalXp + bonusXp,
    marketTick: state.market.tick,
    phase: 'pickup',
    cargoLoaded: false,
    deliveredCount: 0
  };
}

export function refreshBoard(state, catalog, capacity = state.capacity || TRUCK_CAPACITY) {
  state.board = [];
  const cap = Math.max(1, Math.floor(Number(capacity) || TRUCK_CAPACITY));
  state.capacity = cap;
  if (!catalog || !catalog.buildings.length) {
    state.boardTick = state.market.tick;
    return state.board;
  }
  // Altijd een mix van kleine en grote ritten. De extra ritten zijn bewust
  // klein zodat ook scooters en motoren werk op maat kunnen vinden.
  const baseCounts = [2, 3, 1, 2];
  for (let i = 0; i < PRODUCT_ORDER.length; i++) {
    const productId = PRODUCT_ORDER[i];
    const base = buildRoute(state, catalog, productId, baseCounts[i], cap);
    if (base) state.board.push(base);
  }
  // Kleine rit(en) voor lichte voertuigen.
  const smallCap = Math.max(2, Math.min(cap, 4));
  for (let k = 0; k < 2; k++) {
    const rng = mulberry32((state.seed * 3571 + state.nextRouteId * 97 + state.market.tick * 53 + k * 19) >>> 0);
    const roll = rng();
    const dropCount = roll < 0.3 ? 1 : (roll < 0.72 ? 2 : 3);
    const productId = PRODUCT_ORDER[(state.market.tick + k + 1) % PRODUCT_ORDER.length];
    const extra = buildRoute(state, catalog, productId, dropCount, smallCap);
    if (extra) state.board.push(extra);
  }
  // Als de capaciteit zo klein is dat er nog geen rit past, voeg een
  // passende lichte rit toe (bijv. één bos bloemen of één kist groenten).
  if (!state.board.some((r) => r.cargoVolume <= cap)) {
    for (const productId of ['bloemen', 'groenten']) {
      const tiny = buildRoute(state, catalog, productId, 1, Math.max(1, cap));
      if (tiny) { state.board.push(tiny); break; }
    }
  }
  state.board.sort((a, b) => a.cargoVolume - b.cargoVolume || a.id.localeCompare(b.id));
  state.boardTick = state.market.tick;
  return state.board;
}

export function createDeliveryState(catalog, clockMin = 9 * 60 + 30, seed = 11, capacity = TRUCK_CAPACITY) {
  const state = {
    seed,
    money: 0,
    xp: 0,
    level: 1,
    totalXp: 0,
    deliveredCount: 0,
    completedRoutes: 0,
    activeRoute: null,
    board: [],
    boardTick: null,
    nextRouteId: 1,
    capacity: Math.max(1, Math.floor(Number(capacity) || TRUCK_CAPACITY)),
    market: buildMarket(clockMin, seed)
  };
  refreshBoard(state, catalog, state.capacity);
  return state;
}

export function syncDelivery(state, catalog, clockMin, capacity = state.capacity || TRUCK_CAPACITY) {
  if (!state) return { marketChanged: false, boardChanged: false };
  const cap = Math.max(1, Math.floor(Number(capacity) || TRUCK_CAPACITY));
  const marketChanged = advanceMarket(state.market, clockMin);
  let boardChanged = false;
  if (!state.board || !state.board.length) {
    refreshBoard(state, catalog, cap);
    boardChanged = true;
  } else if (!state.activeRoute && (state.market.tick - state.boardTick >= 2 || state.capacity !== cap)) {
    refreshBoard(state, catalog, cap);
    boardChanged = true;
  } else if (state.capacity !== cap) {
    state.capacity = cap;
  }
  if (state.activeRoute && state.activeRoute.cargoVolume <= cap) {
    state.activeRoute.capacity = cap;
  }
  return { marketChanged, boardChanged };
}

export function xpForNext(level) {
  return 90 + Math.max(0, level - 1) * 65;
}

export function levelTitle(level) {
  return LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, Math.max(0, level - 1))];
}

function awardRewards(state, money, xp) {
  state.money += money;
  state.totalXp += xp;
  state.xp += xp;
  let leveledUp = false;
  while (state.xp >= xpForNext(state.level)) {
    state.xp -= xpForNext(state.level);
    state.level += 1;
    leveledUp = true;
  }
  return { leveledUp, level: state.level };
}

function registerSale(state, productId, qty) {
  const market = state.market;
  const boost = qty * 0.018;
  market.boosts[productId] = clamp((market.boosts[productId] || 0) + boost, 0, 0.8);
  const p = market.products[productId];
  if (!p) return;
  const old = p.price;
  p.demand = Math.round(clamp(p.demand + boost, 0.55, 1.8) * 100) / 100;
  p.price = Math.max(1, Math.round(p.price * (1 + boost * 0.6)));
  p.trend = p.price - old;
  if (p.trend !== 0) {
    p.prevPrice = old;
    p.history.push(p.price);
    if (p.history.length > MARKET_HISTORY) p.history.shift();
  }
}

export function acceptRoute(state, routeId, capacity = state.capacity || TRUCK_CAPACITY) {
  if (state.activeRoute) return { ok: false, reason: 'active' };
  const idx = state.board.findIndex((r) => r.id === routeId);
  if (idx < 0) return { ok: false, reason: 'missing' };
  const cap = Math.max(1, Math.floor(Number(capacity) || TRUCK_CAPACITY));
  if (state.board[idx].cargoVolume > cap) return { ok: false, reason: 'capacity' };
  const route = clone(state.board[idx]);
  route.phase = 'pickup';
  route.cargoLoaded = false;
  route.deliveredCount = 0;
  route.drops.forEach((d) => { d.done = false; });
  state.activeRoute = route;
  state.board.splice(idx, 1);
  return { ok: true, route };
}

export function loadTruck(state, capacity = TRUCK_CAPACITY) {
  const route = state.activeRoute;
  if (!route || route.phase !== 'pickup') return { ok: false, reason: 'not-pickup' };
  const cap = Math.max(1, Math.floor(Number(capacity) || TRUCK_CAPACITY));
  if (route.cargoVolume > cap) return { ok: false, reason: 'capacity', capacity: cap, needed: route.cargoVolume };
  route.phase = 'deliver';
  route.cargoLoaded = true;
  const qty = route.drops.reduce((sum, d) => sum + d.qty, 0);
  return { ok: true, route, qty, product: PRODUCTS[route.productId] };
}

export function getActiveTarget(state) {
  const route = state && state.activeRoute;
  if (!route) return null;
  const product = PRODUCTS[route.productId];
  if (route.phase === 'pickup') {
    const qty = route.drops.reduce((sum, d) => sum + d.qty, 0);
    return {
      kind: 'pickup',
      x: route.supplier.x,
      y: route.supplier.y,
      buildingId: route.supplier.id,
      name: route.supplier.name,
      zone: route.supplier.zone,
      productId: route.productId,
      product,
      qty,
      unit: product.unit,
      plural: product.plural,
      delivered: 0,
      totalDrops: route.drops.length
    };
  }
  const idx = route.drops.findIndex((d) => !d.done);
  if (idx < 0) return null;
  const d = route.drops[idx];
  return {
    kind: 'drop',
    x: d.x,
    y: d.y,
    buildingId: d.buildingId,
    name: d.name,
    zone: d.zone,
    productId: route.productId,
    product,
    qty: d.qty,
    unit: product.unit,
    plural: product.plural,
    dropIndex: idx,
    delivered: route.deliveredCount,
    totalDrops: route.drops.length
  };
}

export function deliverCurrent(state, catalog) {
  const route = state.activeRoute;
  if (!route || route.phase !== 'deliver') return { ok: false, reason: 'not-delivering' };
  const drop = route.drops.find((d) => !d.done);
  if (!drop) return { ok: false, reason: 'nothing-left' };
  drop.done = true;
  route.deliveredCount += 1;
  const finished = route.drops.every((d) => d.done);
  let money = drop.rewardMoney;
  let xp = drop.rewardXp;
  let bonusMoney = 0;
  let bonusXp = 0;
  if (finished) {
    bonusMoney = route.bonusMoney || 0;
    bonusXp = route.bonusXp || 0;
    money += bonusMoney;
    xp += bonusXp;
  }
  const levelResult = awardRewards(state, money, xp);
  registerSale(state, route.productId, drop.qty);
  state.deliveredCount += 1;
  if (finished) {
    state.completedRoutes += 1;
    state.activeRoute = null;
    if (catalog) refreshBoard(state, catalog, state.capacity);
  }
  return {
    ok: true,
    productId: route.productId,
    product: PRODUCTS[route.productId],
    drop,
    route,
    money,
    xp,
    baseMoney: drop.rewardMoney,
    baseXp: drop.rewardXp,
    bonusMoney,
    bonusXp,
    finished,
    remaining: route.drops.filter((d) => !d.done).length,
    leveledUp: levelResult.leveledUp,
    level: state.level,
    levelTitle: levelTitle(state.level)
  };
}

export function abandonRoute(state, catalog) {
  if (!state.activeRoute) return { ok: false };
  const route = state.activeRoute;
  state.activeRoute = null;
  if (catalog) refreshBoard(state, catalog, state.capacity);
  return { ok: true, route };
}
