/*
 * Brandstofstations voor Wegwijs.
 *
 * De stations staan in eindbeeldcoördinaten (na scaleWorld) langs bestaande
 * wegen. Elk station heeft een verhard voorplein van 200 × 118, een pomp
 * halverwege het plein (rect.y + 58), een kiosk aan de van de weg afgekeerde
 * zijde en een korte inrit die de stoeprand als oprit doorsnijdt.
 */
import { ROAD_W } from './data.js';

export const STATION_APRON_W = 200;
export const STATION_APRON_H = 118;
export const STATION_PUMP_OFFSET_Y = 58;
export const STATION_KIOSK_W = 96;
export const STATION_KIOSK_H = 64;
export const STATION_FRONT = 18;
export const STATION_INTERACT_RANGE = 72;
export const STATION_TRUCK_RANGE = 230;

export const FUEL_STATION_DEFS = [
  {
    id: 'st-park', name: 'Tankenpark Kersenpark', kioskName: 'Tankwinkel Kersenpark',
    x: 6677, y: 6764, w: STATION_APRON_W, h: STATION_APRON_H,
    roadId: 'EF', kioskDir: -1, brand: 'Zon & Zoom',
    accent: '#2f8f7f', roof: '#2f8f7f', roof2: '#226b60', wall: '#fff2dc',
    awning: ['#45b8bd', '#fff7ea']
  },
  {
    id: 'st-appel', name: 'Tankstation Appeldorp West', kioskName: 'Tankwinkel Appeldorp',
    x: 1699, y: 10261, w: STATION_APRON_W, h: STATION_APRON_H,
    roadId: 'AP4', kioskDir: 1, brand: 'Zonnebrand',
    accent: '#e07a52', roof: '#d8773f', roof2: '#b65d2c', wall: '#fff2dc',
    awning: ['#f2a65a', '#fff4e2']
  },
  {
    id: 'st-appel2', name: 'Tankstation Appeldorp Oost', kioskName: 'Tankwinkel Boomgaard',
    x: 2899, y: 10261, w: STATION_APRON_W, h: STATION_APRON_H,
    roadId: 'AP4', kioskDir: 1, brand: 'Zonnebrand',
    accent: '#d4a12a', roof: '#c99a2e', roof2: '#a47b20', wall: '#fff3df',
    awning: ['#ffd166', '#fff7ea']
  },
  {
    id: 'st-kust', name: 'Tankstation Zonnekust', kioskName: 'Tankwinkel Zonnekust',
    x: 13017, y: 5812, w: STATION_APRON_W, h: STATION_APRON_H,
    roadId: 'OK', kioskDir: -1, brand: 'Zeezicht Energie',
    accent: '#2f6fa8', roof: '#396d92', roof2: '#2b5677', wall: '#fff3df',
    awning: ['#5aa9d6', '#fff7ea']
  },
  {
    id: 'st-wilgen', name: 'Tankstation Wilgenmeer', kioskName: 'Tankwinkel Wilgenmeer',
    x: 7023, y: 13613, w: STATION_APRON_W, h: STATION_APRON_H,
    roadId: 'ZR2', kioskDir: 1, brand: 'Groene Golf',
    accent: '#4f8f5f', roof: '#4c8a58', roof2: '#386b43', wall: '#f8f2e2',
    awning: ['#7fbf86', '#f8fff2']
  },
  {
    id: 'st-kaai', name: 'Tankstation Zuidkaai', kioskName: 'Tankwinkel Zuidkaai',
    x: 11847, y: 13613, w: STATION_APRON_W, h: STATION_APRON_H,
    roadId: 'ZR3', kioskDir: 1, brand: 'Havenbrandstof',
    accent: '#8b6fb0', roof: '#7a5c9e', roof2: '#604780', wall: '#fff3e2',
    awning: ['#b39bd6', '#fff8ff']
  }
];

export function stationGeometry(def, world = null) {
  const x = def.x, y = def.y, w = def.w || STATION_APRON_W, h = def.h || STATION_APRON_H;
  const pump = { x: x + w / 2, y: y + STATION_PUMP_OFFSET_Y };
  const kioskY = def.kioskDir < 0 ? y - STATION_KIOSK_H - 10 : y + h + 10;
  const kiosk = {
    x: x + (w - STATION_KIOSK_W) / 2,
    y: kioskY,
    w: STATION_KIOSK_W,
    h: STATION_KIOSK_H,
    doorX: x + w / 2,
    doorY: kioskY + STATION_KIOSK_H + STATION_FRONT
  };
  const walkway = {
    x: x + 32,
    y: def.kioskDir < 0 ? y - STATION_KIOSK_H - 10 : y + h,
    w: 136,
    h: def.kioskDir < 0 ? STATION_KIOSK_H + 20 : STATION_KIOSK_H + 40
  };
  const sign = {
    x: x + 22,
    y: def.kioskDir < 0 ? y + h - 34 : y + 42
  };

  let access = null;
  if (world && world.roads) {
    const road = world.roads.find((r) => r.id === def.roadId);
    if (road) {
      const roadY = (road.a[1] + road.b[1]) / 2;
      const roadEdge = def.kioskDir < 0 ? roadY - ROAD_W / 2 : roadY + ROAD_W / 2;
      const stationEdge = def.kioskDir < 0 ? y + h : y;
      const y0 = Math.min(roadEdge, stationEdge) - 1;
      const y1 = Math.max(roadEdge, stationEdge) + 1;
      access = { x: x + (w - 68) / 2, y: y0, w: 68, h: Math.max(2, y1 - y0), r: 0 };
    }
  }

  return {
    ...def,
    rect: { x, y, w, h },
    pump,
    kiosk,
    walkway,
    access,
    sign,
    x, y, w, h
  };
}

function inRect(x, y, r, pad = 0) {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

export function addFuelStations(world) {
  const stations = FUEL_STATION_DEFS.map((def) => {
    const st = stationGeometry(def, world);
    const z = world.zoneAt ? world.zoneAt(st.x + st.w / 2, st.y + st.h / 2) : null;
    st.zoneId = z ? z.id : null;
    st.zoneName = z ? z.name : 'Zonnevallei';
    return st;
  });

  // Ruim plantsoenmeubilair en lantaarnpalen die op het nieuwe voorplein of
  // naast de kiosk staan. Alleen objecten binnen de stationszones verdwijnen.
  const inStationZone = (x, y) => stations.some((st) =>
    inRect(x, y, st.rect, 4) || inRect(x, y, st.kiosk, 2) || inRect(x, y, st.walkway, 2));

  world.lamps = (world.lamps || []).filter((l) => !inStationZone(l.x, l.y));
  world.props = (world.props || []).filter((p) => {
    if (p.type === 'sign' || p.type === 'lighthouse') return true;
    if (p.type === 'lamp') return !inStationZone(p.x, p.y);
    return !inStationZone(p.x, p.y);
  });
  world.bushes = (world.bushes || []).filter((b) => !inStationZone(b.x, b.y));
  world.trees = (world.trees || []).filter((t) => !inStationZone(t.x, t.y));
  world.rocks = (world.rocks || []).filter((r) => !inStationZone(r.x, r.y));

  const hasPaved = (id) => world.pavedAreas.some((a) => a.id === id);
  for (const st of stations) {
    if (!hasPaved(st.id)) {
      world.pavedAreas.push({
        id: st.id, type: 'station', x: st.x, y: st.y, w: st.w, h: st.h, r: 10,
        stationId: st.id, kioskDir: st.kioskDir, accent: st.accent
      });
    }
    if (!hasPaved(`${st.id}-walk`)) {
      world.pavedAreas.push({
        id: `${st.id}-walk`, type: 'plaza', x: st.walkway.x, y: st.walkway.y,
        w: st.walkway.w, h: st.walkway.h, r: 10
      });
    }
    if (st.access && !hasPaved(`${st.id}-access`)) {
      world.pavedAreas.push({
        id: `${st.id}-access`, type: 'asphalt', noBorder: true,
        x: st.access.x, y: st.access.y, w: st.access.w, h: st.access.h, r: 0
      });
    }

    world.props.push({
      type: 'fuelpump', x: st.pump.x, y: st.pump.y, stationId: st.id,
      accent: st.accent, brand: st.brand
    });
    world.solids.push({
      type: 'circle', x: st.pump.x, y: st.pump.y, r: 16, tag: `station:pump:${st.id}`
    });

    world.props.push({
      type: 'fuelKiosk', x: st.kiosk.x + st.kiosk.w / 2, y: st.kiosk.y + st.kiosk.h / 2,
      w: st.kiosk.w, h: st.kiosk.h, stationId: st.id, kioskDir: st.kioskDir,
      accent: st.accent, brand: st.brand, roof: st.roof, roof2: st.roof2,
      wall: st.wall, awning: st.awning
    });
    world.solids.push({
      type: 'rect', x: st.kiosk.x + 3, y: st.kiosk.y + 3,
      w: st.kiosk.w - 6, h: st.kiosk.h + 13, tag: `station:kiosk:${st.id}`
    });

    world.props.push({
      type: 'fuelSign', x: st.sign.x, y: st.sign.y, stationId: st.id,
      accent: st.accent, brand: st.brand, side: st.kioskDir
    });
    world.solids.push({
      type: 'circle', x: st.sign.x, y: st.sign.y, r: 6, tag: `station:sign:${st.id}`
    });
  }

  world.stations = stations;
  return stations;
}

function distToRect(x, y, r) {
  const dx = Math.max(r.x - x, 0, x - (r.x + r.w));
  const dy = Math.max(r.y - y, 0, y - (r.y + r.h));
  return Math.hypot(dx, dy);
}

/** Afstand van een voetganger tot de pomp of kiosk van een station. */
export function stationServiceDistance(st, x, y) {
  const dPump = Math.hypot(x - st.pump.x, y - st.pump.y);
  const dDoor = Math.hypot(x - st.kiosk.doorX, y - st.kiosk.doorY);
  const dKiosk = distToRect(x, y, st.kiosk);
  return Math.min(dPump, dDoor, dKiosk);
}

/** Dichtstbijzijnde tankbediening op loopafstand, met check of de truck bij de pomp staat. */
export function findNearestStationService(stations, x, y, truck) {
  let best = null;
  for (const st of stations || []) {
    const d = stationServiceDistance(st, x, y);
    if (d > STATION_INTERACT_RANGE) continue;
    const truckDist = truck ? Math.hypot(truck.x - st.pump.x, truck.y - st.pump.y) : Infinity;
    const truckNear = truckDist <= STATION_TRUCK_RANGE;
    const score = d / STATION_INTERACT_RANGE + (truckNear ? 0 : 0.3);
    if (!best || score < best.score) {
      best = { station: st, distance: d, truckDistance: truckDist, truckNear, score };
    }
  }
  return best;
}
