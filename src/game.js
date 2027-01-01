/* ==========================================================================
   WEGWIJS · Zonnevallei — main game
   ========================================================================== */
import {
  TAU, PI, clamp, lerp, smoothstep, formatTime, roundRectPath, angleLerp
} from './utils.js';
import { zones, buildingFront } from './data.js';
import {
  buildWorld, buildSolidGrid, circleHitsSolid, WORLD_W, WORLD_H, WORLD_SCALE
} from './world.js';
import { buildFloor, circleTouchesWater, insideWorld } from './floor.js';
import { createTreeSprites, treeSpriteKey } from './sprites.js';
import { buildGround, drawGround } from './ground.js';
import {
  drawBuilding, buildingRise, drawPerson, HERO_LOOK, drawVehicle,
  drawProp, drawTree, drawLamp, drawBoat, drawAnimal
} from './art.js';
import { createTraffic } from './traffic.js';
import { createPedestrianSystem } from './pedestrians.js';
import { GameAudio } from './audio.js';
import { buildInterior, interiorFree } from './interiors.js';
import { drawInteriorScene } from './interiorArt.js';
import {
  PRODUCTS, PRODUCT_ORDER, TRUCK_CAPACITY, createCatalog, createDeliveryState,
  syncDelivery, acceptRoute, loadTruck, deliverCurrent, getActiveTarget,
  abandonRoute, marketDemandLabel, xpForNext, levelTitle
} from './deliveries.js';
import { GPS_MODES, GPS_LABELS, buildRoadGraph, findRoadRoute } from './gps.js';
import {
  VEHICLE_MODELS, VEHICLES_BY_ID, getModel, CATEGORY_LABELS, CATEGORY_ICONS,
  PAINT_COLORS, PAINTJOBS, RIM_OPTIONS, EXHAUST_OPTIONS, ACCESSORIES,
  createVehicleInstance, getVehicleStats, getVehicleCapacity, getVehicleRatings,
  canTow, canTowTrailer, customizationCost, applyCustomization, draftFromVehicle,
  getEngineProfile, getExhaust, isTrailerModel,
  getFuelCapacity, getFuelPer100Km, normalizeVehicleFuel
} from './vehicles.js';
import { findNearestStationService, STATION_TRUCK_RANGE } from './stations.js';
import { drawShowroomTopDown, showroomStatsHtml } from './showroom.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d', { alpha: false });
const body = document.body;
const audio = new GameAudio();
const S = WORLD_SCALE;
/* ------------------------------------------------------------------ */
/*  Persistent state                                                   */
/* ------------------------------------------------------------------ */

const view = { w: window.innerWidth, h: window.innerHeight, dpr: 1 };
let world = null, floor = null, sprites = null, groundCanvas = null, staticItems = [], minimapBg = null;
let traffic = null, pedestrianSystem = null, ready = false, pendingStart = false;
let deliveryCatalog = null, deliveries = null, roadGraph = null;
let lastFrame = 0;
const interiorCache = new Map();
const upperInteriorCache = new Map();

const OPTIONS_STORAGE_KEY = 'wegwijs:options';
const SAVE_STORAGE_KEY = 'wegwijs:save';
const SAVE_VERSION = 1;
const options = { gps: 'arrow' };
const gpsRouteCache = { key: '', route: null };
let saveLoaded = false;
let saveDisabled = false;
let saveTimer = null;

const glowCache = {};

/* ------------------------------------------------------------------ */
/*  Voertuighelpers                                                    */
/* ------------------------------------------------------------------ */

const VEHICLE_POINT_KINDS = { garage: 'garage', dealer: 'dealer', vehicleSales: 'sales' };
const VEHICLE_POINT_LABELS = {
  garage: { text: 'Garage & tuning', label: 'Garage', sub: 'Openen' },
  dealer: { text: 'AutoPlaza · dealer', label: 'Dealer', sub: 'Openen' },
  sales: { text: 'Inruil & verkoop', label: 'Inruil', sub: 'Openen' }
};

function hitchedTrailer() {
  if (!G.trailer) return null;
  return G.trailer.hitchedTo === G.truck.uid ? G.trailer : null;
}

function activeStats() {
  return getVehicleStats(G.truck, hitchedTrailer());
}

function activeCapacity() {
  return Math.max(1, Math.floor(getVehicleCapacity(G.truck, hitchedTrailer())));
}

function activeFuel() {
  const cap = getFuelCapacity(G.truck);
  if (cap <= 0) return { cap: 0, value: 0, frac: 0 };
  let value = Number(G.truck.fuel);
  if (!Number.isFinite(value)) value = cap;
  value = clamp(value, 0, cap);
  G.truck.fuel = value;
  return { cap, value, frac: value / cap };
}

function refuelTruckStation(station) {
  if (!station || !G.truck || G.inTruck) return;
  const cap = getFuelCapacity(G.truck);
  const model = getModel(G.truck.modelId);
  if (cap <= 0) {
    toast(`${model.name} gebruikt geen brandstof.`, 'teal');
    return;
  }
  const dist = Math.hypot(G.truck.x - station.pump.x, G.truck.y - station.pump.y);
  if (dist > STATION_TRUCK_RANGE) {
    audio.sfx('deny');
    toast(`Parkeer ${model.name} naast de pomp van ${station.name} om te tanken.`, 'coral');
    return;
  }
  const before = clamp(Number.isFinite(G.truck.fuel) ? G.truck.fuel : 0, 0, cap);
  if (before >= cap - 0.05) {
    G.truck.fuel = cap;
    audio.sfx('click');
    toast(`⛽ De tank van ${model.name} is al vol (${cap.toFixed(0)} L).`, 'teal');
    return;
  }
  const added = cap - before;
  G.truck.fuel = cap;
  delete G.truck._fuelLowWarn;
  delete G.truck._fuelEmptyWarn;
  audio.sfx('buy');
  toast(`⛽ Volgetankt bij ${station.name} · +${added.toFixed(1)} L (${cap.toFixed(0)} L vol).`, 'teal');
  addFloatText(G.truck.x, G.truck.y - 48, 'VOLGETANKT', '#bff2c4');
  scheduleSave(0);
}

function refreshEngineProfile() {
  audio.setVehicleProfile(getEngineProfile(G.truck, hitchedTrailer()));
}

function truckHalfDims(v = G.truck) {
  return { hl: v.len || 46, hw: v.wid || 21 };
}

function fitsObbFree(x, y, angle, hl, hw, margin = 0) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const r = Math.max(7, Math.min(hw * 0.9, 22));
  const count = 4;
  for (let i = -count; i <= count; i++) {
    const off = (i / count) * Math.max(0, hl - r);
    const px = x + cos * off, py = y + sin * off;
    if (!insideWorld(px, py, r + 2 + margin)) return false;
    if (circleHitsSolid(world, px, py, r + margin)) return false;
    if (circleTouchesWater(floor, px, py, r + margin)) return false;
  }
  return true;
}

function ownedVehicle(uid) {
  return G.ownedVehicles.find((v) => v.uid === uid) || null;
}

function nextOwnedUid() {
  let max = 0;
  for (const v of G.ownedVehicles) {
    const m = /^voertuig-(\d+)$/.exec(v.uid);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `voertuig-${max + 1}`;
}

function freeSpotNearTruck(tr = G.truck) {
  const cos = Math.cos(tr.angle), sin = Math.sin(tr.angle);
  const { hl, hw } = truckHalfDims(tr);
  const ox = hw + 26, oy = hl + 18;
  const offsets = [
    [0, ox], [0, -ox], [-oy, 0], [oy, 0],
    [-hl * 0.5, ox], [-hl * 0.5, -ox], [hl * 0.5, ox], [hl * 0.5, -ox],
    [-oy * 1.3, 0], [oy * 1.3, 0], [-oy * 1.3, ox], [oy * 1.3, -ox]
  ];
  for (const [lx, ly] of offsets) {
    const wx = tr.x + cos * lx - sin * ly;
    const wy = tr.y + sin * lx + cos * ly;
    if (footFree(wx, wy)) return [wx, wy];
  }
  return null;
}

function ownedTrailers() {
  return G.ownedVehicles.filter((v) => v.isTrailer);
}

function ownedRoadVehicles() {
  return G.ownedVehicles.filter((v) => !v.isTrailer);
}

function attachTrailer(vehicle, trailer, opts = {}) {
  if (!vehicle || !trailer || !canTowTrailer(vehicle, trailer)) return false;
  if (trailer.hitchedTo && trailer.hitchedTo !== vehicle.uid) return false;
  trailer.hitchedTo = vehicle.uid;
  const hl = vehicle.len || 46;
  const thl = trailer.len || 40;
  const hx = vehicle.x - Math.cos(vehicle.angle) * (hl + 6);
  const hy = vehicle.y - Math.sin(vehicle.angle) * (hl + 6);
  trailer.angle = vehicle.angle;
  trailer.x = hx - Math.cos(vehicle.angle) * thl * 0.82;
  trailer.y = hy - Math.sin(vehicle.angle) * thl * 0.82;
  trailer.speed = 0;
  trailer.tx = hx; trailer.ty = hy;
  G.trailer = trailer;
  if (!opts.silent) refreshEngineProfile();
  return true;
}

function detachTrailer(opts = {}) {
  if (!G.trailer) return null;
  const t = G.trailer;
  if (t.hitchedTo === null) return null;
  t.hitchedTo = null;
  t.speed = 0;
  if (!opts.silent) refreshEngineProfile();
  return t;
}

function vehicleResaleValue(v) {
  const m = getModel(v.modelId);
  let value = m.price * 0.66;
  if (v.color !== m.defaultColor) value += 120;
  if (v.paintjob && v.paintjob !== 'solid') value += 240;
  if (v.rims && v.rims !== 'stock') value += 120;
  if (v.exhaust && v.exhaust !== 'stock') value += 160;
  let accVal = 0;
  for (const id of Object.keys(v.accessories || {})) {
    if (v.accessories[id] && ACCESSORIES[id]) accVal += ACCESSORIES[id].price * 0.5;
  }
  return Math.round((value + accVal) / 25) * 25;
}

function findParkSpotNearBuilding(b, v) {
  if (!b) return { x: G.truck.x, y: G.truck.y, angle: G.truck.angle };
  const hl = v.len || 40, hw = v.wid || 20;
  // De verplaatste dealer en het inruilplein hebben een parkeerstrook vóór
  // de deur; de garage houdt zijn bestaande parkeerplekken achter de deur.
  const spots = [];
  if (b.kind === 'dealer' || b.kind === 'vehicleSales') {
    spots.push(
      [b.x + b.w * 0.32, b.baseY + 47, 0],
      [b.x + b.w * 0.68, b.baseY + 47, 0],
      [b.x + b.w * 0.5, b.baseY + 47, 0]
    );
  }
  spots.push(
    [b.x + b.w * 0.5, b.baseY + 72, PI / 2],
    [b.x + b.w * 0.25, b.baseY + 74, PI / 2],
    [b.x + b.w * 0.75, b.baseY + 74, PI / 2],
    [b.x + b.w * 0.5, b.baseY + 104, 0],
    [b.x + b.w * 0.5, b.baseY + 132, PI]
  );
  for (const [x, y, angle] of spots) {
    if (fitsObbFree(x, y, angle, hl, hw, 2)) return { x, y, angle };
  }
  return { x: b.x + b.w * 0.5, y: b.baseY + 84, angle: PI / 2 };
}

function notifyVehicleChange() {
  refreshEngineProfile();
  if (deliveries) syncDelivery(deliveries, deliveryCatalog, G.clock, activeCapacity());
  updateDeliveryUI(true);
  if (G.modalOpen === 'modal-routes') renderRoutesPanel();
  updateContextUI(true);
  updateHud();
}

const starterVehicle = createVehicleInstance('bakwagen-12', {
  uid: 'voertuig-start', x: 1300 * S, y: 1258 * S, angle: PI,
  fuel: getFuelCapacity('bakwagen-12') * 0.82
});

const G = {
  state: 'title',
  animTime: 0,
  clock: 9 * 60 + 30,   // in-game minutes
  inTruck: false,
  modalOpen: null,
  dialogue: null,
  ctx: null,
  inside: null,
  // Spawn points move with the scaled valley; the truck keeps its local size.
  // Bram starts on the loading bay beside the truck so pedestrians keep the sidewalk clear.
  hero: { x: 1274 * S, y: 1258 * S, vx: 0, vy: 0, angle: 0, walkPhase: 0, moving: false },
  // Parked in the loading bay directly beside the main road at the Marktplein, facing west.
  truck: starterVehicle,
  ownedVehicles: [starterVehicle],
  trailer: null,
  vehicleModal: { mode: 'dealer', tab: 'dealer', previewKey: null, selectedUid: 'voertuig-start', previewModelId: 'bakwagen-12', filter: 'all', draft: null, yaw: -0.35, dragging: false, dragX: 0, dragY: 0, lastT: 0 },
  cam: { x: 1080 * S, y: 1020 * S, zoom: 0.8 },
  camTarget: { x: 1080 * S, y: 1020 * S, zoom: 0.8 },
  speedZoom: 0,
  shake: 0,
  zoneId: null,
  actorX: 1300 * S, actorY: 1214 * S,
  particles: [],
  floatTexts: [],
  flags: { enteredTruck: false, helpedTruck: false },
  env: { day: 1, night: 0, dusk: 0 },
  hornCooldown: 0,
  trafficHonkCd: 0,
  hudCache: {},
  zoneBannerTimer: null,
  toastCount: 0,
  engineTimer: 0,
  helpOpenBefore: false,
};

let isTouchLayout = false;
let isHandheldLayout = false;

// Performance/quality state. De handhelds (H700) krijgen een iets lagere
// interne renderresolutie en schakelen zware effecten uit. Als de frametijd
// alsnog te hoog oploopt, verlaagt de lus de resolutie automatisch verder.
const perf = {
  scale: 1,
  baseDpr: 1,
  initialized: false,
  sampleTime: 0,
  sampleFrames: 0,
  frameMs: 0,
  warmup: 0.8
};

function lowFx() {
  return isHandheldLayout || perf.scale < 0.99;
}

/* ------------------------------------------------------------------ */
/*  Input                                                              */
/* ------------------------------------------------------------------ */

const keys = {};
const joy = { active: false, pointerId: null, x: 0, y: 0, cx: 0, cy: 0, radius: 46 };
const touchDrive = { left: false, right: false, gas: false, brake: false };
const touchDrivePointers = { left: null, right: null, gas: null, brake: null };

const padState = {
  connected: false,
  id: '',
  buttons: [],
  prevButtons: [],
  stick: { x: 0, y: 0 },
  dpad: { x: 0, y: 0 },
  move: { x: 0, y: 0 },
  drive: { throttle: 0, steer: 0 },
  navHeld: null
};
let padFocusEl = null;

function resetTouchDrive() {
  touchDrive.left = touchDrive.right = touchDrive.gas = touchDrive.brake = false;
  for (const key of Object.keys(touchDrivePointers)) touchDrivePointers[key] = null;
  document.querySelectorAll('.drive-btn.pressed').forEach((el) => el.classList.remove('pressed'));
}

function resetPadInputs() {
  padState.stick.x = padState.stick.y = 0;
  padState.dpad.x = padState.dpad.y = 0;
  padState.move.x = padState.move.y = 0;
  padState.drive.throttle = padState.drive.steer = 0;
  padState.navHeld = null;
  // Onthoud de huidige knoppen zodat vasthouden na sluiten van een venster
  // niet meteen een actie in het volgende venster start.
  padState.prevButtons = padState.buttons.slice();
}

function detectTouch() {
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const noHover = window.matchMedia && window.matchMedia('(hover: none)').matches;
  const params = new URLSearchParams(location.search);
  const forceTouch = params.get('touch') === '1';
  const forceKey = params.get('touch') === '0';
  const forceHandheld = params.get('handheld') === '1';
  const shortLandscape = window.innerWidth <= 720 && window.innerHeight <= 540 && window.innerWidth > window.innerHeight;
  // De RG35XX SP (640×480), RG34XX SP (720×480) en vergelijkbare
  // H700-handhelds hebben fysieke knoppen. Toon daar geen virtuele
  // touch-knoppen, maar de compacte handheld-layout.
  isHandheldLayout = forceHandheld || (params.get('handheld') !== '0' && shortLandscape && !forceTouch);
  isTouchLayout = forceTouch || (!isHandheldLayout && !forceKey && (coarse || (noHover && window.innerWidth <= 1024) || window.innerWidth <= 900));
  body.classList.toggle('touch-ui', isTouchLayout);
  body.classList.toggle('handheld-ui', isHandheldLayout);
}

/* ---- Controller / gamepad (Gamepad API, standard mapping) ---- */

function activePadContainer() {
  if (G.modalOpen) return $(G.modalOpen);
  if (G.state === 'title') return $('title-overlay');
  return null;
}

function padElementVisible(el) {
  if (!el || !el.isConnected || el.disabled) return false;
  if (el.closest('.hidden')) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  const cs = window.getComputedStyle(el);
  return cs.display !== 'none' && cs.visibility !== 'hidden';
}

function padFocusables(container) {
  if (!container) return [];
  const selector = 'button:not([disabled]):not([tabindex="-1"]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  return Array.from(container.querySelectorAll(selector)).filter(padElementVisible);
}

function defaultPadFocus(container) {
  if (!container) return null;
  const pick = (sel) => {
    const el = container.querySelector(sel);
    return el && padElementVisible(el) && !el.disabled ? el : null;
  };
  if (!G.modalOpen) return pick('#btn-start');
  switch (G.modalOpen) {
    case 'modal-help': return pick('.modal-ok') || pick('.modal-close');
    case 'modal-options': return pick('.gps-choice[aria-checked="true"]') || pick('.gps-choice') || pick('.modal-ok');
    case 'modal-routes': return pick('.routes-active button:not([disabled])') || pick('.rc-take:not([disabled])') || pick('.modal-close');
    case 'modal-vehicles': return pick('.v-card.selected') || pick('.v-tab[aria-selected="true"]') || pick('.modal-close');
    case 'modal-map': return pick('#map-center') || pick('.modal-close');
    case 'modal-confirm': return pick('#confirm-cancel') || pick('button');
    default: return pick('.modal-ok') || pick('.modal-close') || padFocusables(container)[0] || null;
  }
}

function setPadFocus(el, scroll = false) {
  if (padFocusEl && padFocusEl !== el) padFocusEl.classList.remove('pad-focus');
  if (!el || !padElementVisible(el)) {
    padFocusEl = null;
    return;
  }
  padFocusEl = el;
  el.classList.add('pad-focus');
  try { el.focus({ preventScroll: true }); } catch (err) { try { el.focus(); } catch (e2) { /* ignore */ } }
  if (scroll) {
    try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (err) { /* ignore */ }
  }
}

function syncPadFocus(force = false) {
  const container = activePadContainer();
  if (!container) { setPadFocus(null); return; }
  if (!force && padFocusEl && container.contains(padFocusEl) && padElementVisible(padFocusEl)) return;
  const target = defaultPadFocus(container) || padFocusables(container)[0] || null;
  setPadFocus(target, true);
}

const PAD_FOCUS_ATTRS = ['data-vtab', 'data-vfilter', 'data-vselect-model', 'data-vselect-owned', 'data-vcolor', 'data-vpaintjob', 'data-vrims', 'data-vexhaust', 'data-vacc', 'data-gps', 'data-take'];

function capturePadFocus(el) {
  if (!el) return null;
  for (const attr of PAD_FOCUS_ATTRS) {
    if (el.hasAttribute(attr)) return { attr, value: el.getAttribute(attr) };
  }
  if (el.id) return { id: el.id };
  return null;
}

function findPadFocusMatch(container, info) {
  if (!container || !info) return null;
  if (info.id) {
    const el = container.querySelector('#' + info.id);
    return el && padElementVisible(el) ? el : null;
  }
  const list = Array.from(container.querySelectorAll('[' + info.attr + ']'));
  return list.find((el) => el.getAttribute(info.attr) === info.value && padElementVisible(el)) || null;
}

function movePadFocus(nx, ny) {
  const container = activePadContainer();
  if (!container) return;
  const list = padFocusables(container);
  if (!list.length) return;
  if (!padFocusEl || !list.includes(padFocusEl)) {
    setPadFocus(defaultPadFocus(container) || list[0], true);
    return;
  }
  const cr = padFocusEl.getBoundingClientRect();
  const cx = cr.left + cr.width / 2, cy = cr.top + cr.height / 2;
  let best = null, bestScore = Infinity;
  for (const el of list) {
    if (el === padFocusEl) continue;
    const r = el.getBoundingClientRect();
    const ex = r.left + r.width / 2, ey = r.top + r.height / 2;
    const vx = ex - cx, vy = ey - cy;
    const primary = nx ? vx * nx : vy * ny;
    if (primary <= 2) continue;
    const ortho = nx ? Math.abs(vy) : Math.abs(vx);
    // Naastliggende knoppen in dezelfde rij/kolom krijgen voorrang.
    let score = primary + ortho * 2.35;
    if (nx && Math.abs(vy) < Math.min(cr.height, r.height) * 0.55) score -= 8;
    if (ny && Math.abs(vx) < Math.min(cr.width, r.width) * 0.55) score -= 8;
    if (score < bestScore) { bestScore = score; best = el; }
  }
  if (!best) {
    best = (ny > 0 || nx > 0) ? list[0] : list[list.length - 1];
  }
  if (best) setPadFocus(best, true);
}

function activatePadFocus() {
  const container = activePadContainer();
  if (!container) return;
  syncPadFocus(false);
  if (!padFocusEl || !padElementVisible(padFocusEl)) return;
  const el = padFocusEl;
  const info = capturePadFocus(el);
  const modalBefore = G.modalOpen;
  el.click();
  if (G.modalOpen !== modalBefore) {
    padState.navHeld = null;
    syncPadFocus(true);
    return;
  }
  if (!el.isConnected || !padElementVisible(el)) {
    const nextContainer = activePadContainer();
    const match = findPadFocusMatch(nextContainer, info);
    setPadFocus(match || defaultPadFocus(nextContainer), true);
  }
}

function closeCurrentModal() {
  const id = G.modalOpen;
  if (!id) return;
  if (id === 'modal-help') closeHelp();
  else if (id === 'modal-options') closeOptions();
  else if (id === 'modal-routes') closeRoutes();
  else if (id === 'modal-vehicles') closeVehiclesModal();
  else if (id === 'modal-map') closeMap();
  else if (id === 'modal-confirm') cancelResetSavedGame();
}

function padAxisValue(v) {
  const a = Math.abs(v || 0);
  if (a < 0.22) return 0;
  return Math.sign(v) * Math.min(1, (a - 0.22) / 0.78);
}

function readGamepadButtons(gp) {
  const out = new Array(16).fill(false);
  if (!gp || !gp.buttons) return out;
  for (let i = 0; i < 16; i++) {
    const b = gp.buttons[i];
    if (typeof b === 'number') out[i] = b > 0.5;
    else if (b) out[i] = !!(b.pressed || b.value > 0.5);
  }
  return out;
}

function pollGamepad(dt) {
  let gp = null;
  if (navigator.getGamepads) {
    let pads = [];
    try { pads = navigator.getGamepads() || []; } catch (err) { pads = []; }
    for (const p of pads) {
      if (p && p.connected !== false) { gp = p; break; }
    }
  }
  if (!gp) {
    if (padState.connected) {
      padState.connected = false;
      padState.buttons = [];
      padState.prevButtons = [];
      padState.stick.x = padState.stick.y = 0;
      padState.dpad.x = padState.dpad.y = 0;
      padState.move.x = padState.move.y = 0;
      padState.drive.throttle = padState.drive.steer = 0;
      padState.navHeld = null;
    }
    return;
  }
  padState.connected = true;
  padState.id = gp.id || 'gamepad';
  const cur = readGamepadButtons(gp);
  const prev = padState.prevButtons;
  const just = (i) => !!cur[i] && !prev[i];
  const axes = gp.axes || [];
  const ax = Number(axes[0]) || 0;
  const ay = Number(axes[1]) || 0;

  const dpadX = (cur[15] ? 1 : 0) - (cur[14] ? 1 : 0);
  const dpadY = (cur[13] ? 1 : 0) - (cur[12] ? 1 : 0);
  const sx = padAxisValue(ax), sy = padAxisValue(ay);
  padState.stick.x = sx;
  padState.stick.y = sy;
  padState.dpad.x = dpadX;
  padState.dpad.y = dpadY;
  padState.move.x = clamp(sx + dpadX, -1, 1);
  padState.move.y = clamp(sy + dpadY, -1, 1);

  const gas = Math.max(cur[7] ? 1 : 0, dpadY < 0 ? 1 : 0, Math.max(0, -sy));
  const brake = Math.max(cur[6] ? 1 : 0, dpadY > 0 ? 1 : 0, Math.max(0, sy));
  padState.drive.throttle = clamp(gas - brake, -1, 1);
  padState.drive.steer = clamp(sx + dpadX, -1, 1);

  if (G.state === 'title') {
    if (just(0) || just(9)) startGame();
    else syncPadFocus(false);
  } else if (G.dialogue) {
    if (just(0)) advanceDialogue();
    else if (just(1)) closeDialogue();
  } else if (G.state === 'playing' && G.modalOpen) {
    const modal = G.modalOpen;
    if (just(0)) {
      activatePadFocus();
    } else if (just(1) || just(9)) {
      closeCurrentModal();
    } else if (modal === 'modal-map' && just(6)) {
      zoomMap(1 / 1.35);
    } else if (modal === 'modal-map' && just(7)) {
      zoomMap(1.35);
    }
    if (G.modalOpen) {
      syncPadFocus(false);
      // De linkerstick bedient de kaart (schuiven) en showroom (draaien);
      // de D-pad blijft door de knoppen navigeren.
      if (G.modalOpen === 'modal-map') {
        if (Math.abs(sx) > 0.05 || Math.abs(sy) > 0.05) {
          const m = clampMapView();
          const speed = 480 * dt / Math.max(0.0001, m.scale);
          mapState.cx += sx * speed;
          mapState.cy += sy * speed;
          clampMapView();
          drawBigMap();
        }
      } else if (G.modalOpen === 'modal-vehicles') {
        if (Math.abs(sx) > 0.05) G.vehicleModal.yaw += sx * dt * 2.4;
      }
      let nx = dpadX, ny = dpadY;
      if (G.modalOpen !== 'modal-map' && G.modalOpen !== 'modal-vehicles') {
        if (!nx && Math.abs(ax) > 0.55) nx = Math.sign(ax);
        if (!ny && Math.abs(ay) > 0.55) ny = Math.sign(ay);
      }
      if (nx || ny) {
        if (nx && ny) {
          if (Math.abs(nx) >= Math.abs(ny)) ny = 0; else nx = 0;
        }
        const now = performance.now();
        const held = padState.navHeld;
        if (!held || held.x !== nx || held.y !== ny) {
          padState.navHeld = { x: nx, y: ny, next: now + 360 };
          movePadFocus(nx, ny);
        } else if (now >= held.next) {
          held.next = now + 135;
          movePadFocus(nx, ny);
        }
      } else {
        padState.navHeld = null;
      }
    }
  } else if (G.state === 'playing') {
    if (just(0)) doAction();
    if (just(2)) horn();
    if (just(3)) toggleRoutes();
    if (just(4) || just(8)) toggleMap();
    if (just(5)) toggleTrailerHitch();
    if (just(9)) toggleOptions();
  }

  padState.buttons = cur;
  padState.prevButtons = cur.slice();
}

/* ------------------------------------------------------------------ */
/*  View / camera helpers                                              */
/* ------------------------------------------------------------------ */

function applyRenderScale() {
  view.dpr = Math.max(0.5, Math.min(2, perf.baseDpr * perf.scale));
  const bw = Math.max(1, Math.round(view.w * view.dpr));
  const bh = Math.max(1, Math.round(view.h * view.dpr));
  if (canvas.width !== bw) canvas.width = bw;
  if (canvas.height !== bh) canvas.height = bh;
}

function sizeMinimapCanvas() {
  const mc = $('minimap');
  if (!mc) return;
  // De HUD-minikaart is op handhelds maar ~98 px breed. Een kleinere
  // backing-store scheelt veel tekenwerk zonder zichtbaar verlies.
  const cssW = mc.clientWidth || 204;
  const cssH = mc.clientHeight || 153;
  const dpr = isHandheldLayout ? 1 : Math.min(1.5, perf.baseDpr);
  const bw = Math.max(96, Math.round(cssW * dpr));
  const bh = Math.max(72, Math.round(cssH * dpr));
  if (mc.width !== bw) mc.width = bw;
  if (mc.height !== bh) mc.height = bh;
}

function resize() {
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  perf.baseDpr = Math.min(2, window.devicePixelRatio || 1);
  detectTouch();
  if (!perf.initialized) {
    // 540×360 op 720×480 is duidelijk sneller en blijft scherp op het
    // kleine handheldscherm; desktop/tablet houden 1.0.
    perf.scale = isHandheldLayout ? 0.75 : 1;
    perf.initialized = true;
  }
  applyRenderScale();
  sizeMinimapCanvas();
}

function updateAdaptiveQuality(rawDt) {
  if (!ready || G.state !== 'playing' || G.modalOpen) {
    perf.sampleTime = 0;
    perf.sampleFrames = 0;
    return;
  }
  if (rawDt > 0.25) return;
  if (perf.warmup > 0) {
    perf.warmup = Math.max(0, perf.warmup - rawDt);
    return;
  }
  perf.sampleTime += rawDt;
  perf.sampleFrames++;
  if (perf.sampleTime < 1.2 || perf.sampleFrames < 8) return;
  const avgMs = (perf.sampleTime / perf.sampleFrames) * 1000;
  perf.frameMs = avgMs;
  perf.sampleTime = 0;
  perf.sampleFrames = 0;
  if (avgMs > 34 && perf.scale > 0.51) {
    perf.scale = Math.max(0.5, perf.scale * 0.8);
    applyRenderScale();
  }
}

function basePlayZoom() {
  if (isTouchLayout) return clamp(Math.min(view.w / 560, view.h / 900), 0.68, 0.92);
  return clamp(Math.min(view.w / 1350, view.h / 850), 0.8, 1.06);
}

function titleZoom() {
  if (isTouchLayout) return clamp(Math.min(view.w / 560, view.h / 760), 0.6, 0.8);
  return clamp(Math.min(view.w / 1700, view.h / 1000), 0.62, 0.86);
}

function clampCamera(c) {
  const hw = view.w / 2 / c.zoom;
  const hh = view.h / 2 / c.zoom;
  c.x = hw * 2 >= WORLD_W ? WORLD_W / 2 : clamp(c.x, hw, WORLD_W - hw);
  c.y = hh * 2 >= WORLD_H ? WORLD_H / 2 : clamp(c.y, hh, WORLD_H - hh);
}

/* ------------------------------------------------------------------ */
/*  Static drawable list                                               */
/* ------------------------------------------------------------------ */

const PROP_SORT_OFFSET = {
  fountain: 18, table: 10, bench: 6, flowerbed: 3, stall: 10, planter: 8, windmill: 14,
  haybale: 5, scarecrow: 4, crate: 6, gazebo: -34, tent: 12, campfire: 4, camper: 10,
  mushrooms: 2, lighthouse: 18, sign: 4, beachset: 6, cart: 8, farmstand: 8, telescope: 4,
  rock: 8, bin: 5, hydrant: 4, barrel: 6, rope: 2, buoy: 2, woodpile: 6, picnicbasket: 4,
  fuelpump: 8, fuelKiosk: 20, fuelSign: 6
};

function addStatic(kind, ref, sortY, x, y, x0, y0, x1, y1, extra = {}) {
  staticItems.push({ kind, ref, sortY, x, y, x0, y0, x1, y1, ...extra });
}

let staticGrid = null;
let staticQueryStamp = 0;
const STATIC_GRID_SIZE = 256;

function buildStaticItems() {
  staticItems = [];
  for (const b of world.buildings) {
    const pad = 26;
    const rise = buildingRise(b);
    addStatic('building', b, b.y + b.h + 18, b.x + b.w / 2, b.y + b.h / 2, b.x - pad, b.y - rise - pad, b.x + b.w + pad, b.y + b.h + 40, {});
  }
  for (const t of world.trees) {
    const sp = sprites[treeSpriteKey(t.type, t.variant)];
    if (!sp) continue;
    const s = t.scale;
    addStatic('tree', t, t.y, t.x, t.y, t.x - sp.ax * s, t.y - sp.ay * s, t.x + (sp.w - sp.ax) * s, t.y + (sp.h - sp.ay) * s, { sprite: sp });
  }
  for (const b of world.bushes) {
    const key = treeSpriteKey(b.type, b.type === 'bush' ? b.variant : b.bloomVariant);
    const sp = sprites[key];
    if (!sp) continue;
    const s = b.scale;
    addStatic('tree', b, b.y + 2, b.x, b.y, b.x - sp.ax * s, b.y - sp.ay * s, b.x + (sp.w - sp.ax) * s, b.y + (sp.h - sp.ay) * s, { sprite: sp, bush: true });
  }
  for (const p of world.props) {
    if (p.type === 'lamp') continue;
    const off = PROP_SORT_OFFSET[p.type] ?? 6;
    const big = p.type === 'lighthouse' ? 170 : (p.type === 'windmill' ? 70 : 64);
    const rx = p.w ? p.w / 2 + 8 : big;
    const ry = p.h ? p.h / 2 + 8 : big;
    addStatic('prop', p, p.y + off, p.x, p.y, p.x - rx, p.y - ry, p.x + rx, p.y + ry, {});
  }
  for (const l of world.lamps) {
    addStatic('lamp', l, l.y, l.x, l.y, l.x - 80, l.y - 90, l.x + 80, l.y + 70, {});
  }
  for (const b of world.boats) {
    addStatic('boat', b, b.y + 8, b.x, b.y, b.x - 70, b.y - 50, b.x + 70, b.y + 50, {});
  }
  staticItems.sort((a, b) => a.sortY - b.sortY);
  // Ruimtelijke index: scheelt elke frame het doorlopen van alle ~4400
  // statische objecten wanneer er maar een handvol in beeld is.
  staticGrid = new Map();
  for (const it of staticItems) {
    const c0 = Math.floor(it.x0 / STATIC_GRID_SIZE);
    const c1 = Math.floor(it.x1 / STATIC_GRID_SIZE);
    const r0 = Math.floor(it.y0 / STATIC_GRID_SIZE);
    const r1 = Math.floor(it.y1 / STATIC_GRID_SIZE);
    for (let gy = r0; gy <= r1; gy++) {
      for (let gx = c0; gx <= c1; gx++) {
        const key = gx + ',' + gy;
        let cell = staticGrid.get(key);
        if (!cell) { cell = []; staticGrid.set(key, cell); }
        cell.push(it);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/*  General helpers                                                    */
/* ------------------------------------------------------------------ */

function damp(cur, target, rate, dt) {
  return cur + (target - cur) * (1 - Math.exp(-rate * dt));
}
function inView(x, y, m = 40) {
  return x > view.x0 - m && x < view.x1 + m && y > view.y0 - m && y < view.y1 + m;
}
function randRange(a, b) { return a + Math.random() * (b - a); }
function wrapAngle(a) {
  a = (a + PI) % TAU;
  if (a < 0) a += TAU;
  return a - PI;
}
function obbDist(px, py, cx, cy, angle, hl, hw) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const dx = px - cx, dy = py - cy;
  const lx = dx * cos + dy * sin;
  const ly = -dx * sin + dy * cos;
  const qx = Math.max(Math.abs(lx) - hl, 0);
  const qy = Math.max(Math.abs(ly) - hw, 0);
  return Math.hypot(qx, qy);
}

function makeGlowCanvas(size, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [t, col] of stops) gr.addColorStop(t, col);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return c;
}

function initGlows() {
  glowCache.warm = makeGlowCanvas(128, [
    [0, 'rgba(255,240,185,0.95)'], [0.32, 'rgba(255,214,120,0.55)'],
    [0.68, 'rgba(255,190,90,0.18)'], [1, 'rgba(255,180,80,0)']
  ]);
  glowCache.cool = makeGlowCanvas(128, [
    [0, 'rgba(225,245,255,0.9)'], [0.4, 'rgba(180,225,255,0.4)'], [1, 'rgba(160,210,255,0)']
  ]);
  glowCache.red = makeGlowCanvas(128, [
    [0, 'rgba(255,120,90,0.85)'], [0.45, 'rgba(255,80,60,0.3)'], [1, 'rgba(255,60,40,0)']
  ]);
  glowCache.gold = makeGlowCanvas(128, [
    [0, 'rgba(255,236,160,0.9)'], [0.4, 'rgba(255,205,95,0.42)'], [1, 'rgba(255,190,70,0)']
  ]);
}

/* ------------------------------------------------------------------ */
/*  Toasts, banners, float texts                                       */
/* ------------------------------------------------------------------ */

function toast(text, kind = '') {
  const box = $('toasts');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast' + (kind ? ' ' + kind : '');
  el.textContent = text;
  box.appendChild(el);
  while (box.children.length > 3) box.removeChild(box.firstChild);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 420);
  }, 3300);
}

function showZoneBanner(name) {
  $('zone-banner-text').textContent = name;
  const b = $('zone-banner');
  b.classList.add('show');
  clearTimeout(G.zoneBannerTimer);
  G.zoneBannerTimer = setTimeout(() => b.classList.remove('show'), 2500);
}

function addFloatText(x, y, text, color = '#fff6e0') {
  if (G.floatTexts.length > 24) G.floatTexts.shift();
  G.floatTexts.push({ x, y, text, color, life: 1.35, maxLife: 1.35 });
}

/* ------------------------------------------------------------------ */
/*  Particles                                                          */
/* ------------------------------------------------------------------ */

function addParticle(p) {
  if (G.particles.length > 460) return;
  G.particles.push(p);
}

const PETAL_COLORS = ['#ffd0de', '#fff1f5', '#ffb3c9', '#ffe2a8', '#ffe9c9'];

function spawnPetal() {
  const x = randRange(view.x0 - 20, view.x1 + 20);
  const y = randRange(view.y0 - 20, view.y1 + 20);
  addParticle({
    type: 'petal', x, y, vx: randRange(10, 26), vy: randRange(8, 22),
    rot: Math.random() * TAU, vr: randRange(-2.5, 2.5),
    size: randRange(2.2, 3.6), color: PETAL_COLORS[(Math.random() * PETAL_COLORS.length) | 0],
    life: randRange(6, 10), maxLife: 10, wob: Math.random() * TAU
  });
}

function spawnSmoke(x, y, opts = {}) {
  addParticle({
    type: 'smoke', x: x + randRange(-3, 3), y: y + randRange(-2, 2),
    vx: randRange(6, 16) + (opts.vx || 0), vy: randRange(-20, -12) + (opts.vy || 0),
    rot: 0, vr: 0, size: opts.size || randRange(4, 6), grow: opts.grow || 5,
    color: opts.color || '236,232,224', life: opts.life || randRange(2.2, 3.2), maxLife: opts.life || 3.2, alpha: opts.alpha || 0.4
  });
}

function spawnDust(x, y, vx = 0, vy = 0, color = '196,174,132') {
  addParticle({
    type: 'dust', x: x + randRange(-6, 6), y: y + randRange(-6, 6),
    vx: vx + randRange(-16, 16), vy: vy + randRange(-16, 16),
    rot: 0, vr: 0, size: randRange(3.5, 6), grow: 9,
    color, life: randRange(0.45, 0.8), maxLife: 0.8, alpha: 0.42
  });
}

function spawnSparkles(x, y, n = 14, color = '#ffe27a') {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, sp = randRange(26, 95);
    addParticle({
      type: 'sparkle', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 22,
      rot: Math.random() * TAU, vr: randRange(-6, 6), grav: 55,
      size: randRange(2.6, 5.2), color, life: randRange(0.5, 0.95), maxLife: 0.95
    });
  }
}

const CONFETTI_COLORS = ['#f2b33d', '#ffd45c', '#ef6a52', '#3ba7a3', '#ff8fb0', '#fff3df', '#9a7bd0', '#7fd0a4'];
function spawnConfetti(x, y, n = 60) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, sp = randRange(30, 170);
    addParticle({
      type: 'confetti', x: x + randRange(-8, 8), y: y + randRange(-8, 8),
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 95,
      rot: Math.random() * TAU, vr: randRange(-9, 9), grav: 150,
      size: randRange(3, 5.6), color: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0],
      life: randRange(1.1, 2.1), maxLife: 2.1, drag: 0.7
    });
  }
}

function spawnFirefly() {
  let x = 0, y = 0, ok = false;
  for (let t = 0; t < 6; t++) {
    x = randRange(view.x0, view.x1);
    y = randRange(view.y0, view.y1);
    if (!insideWorld(x, y, 40)) continue;
    const s = floor.sample(x, y);
    if (s.water) continue;
    ok = true; break;
  }
  if (!ok) return;
  addParticle({
    type: 'firefly', x, y, vx: randRange(-10, 10), vy: randRange(-8, 8), baseX: x, baseY: y,
    rot: Math.random() * TAU, vr: 0.6, size: randRange(2.2, 3.4), color: '#fff2a0',
    life: randRange(4, 7), maxLife: 7, wob: Math.random() * TAU
  });
}

function updateParticles(dt) {
  const arr = G.particles;
  for (let i = arr.length - 1; i >= 0; i--) {
    const p = arr[i];
    p.life -= dt;
    if (p.life <= 0) { arr[i] = arr[arr.length - 1]; arr.pop(); continue; }
    if (p.drag) { const f = Math.max(0, 1 - p.drag * dt); p.vx *= f; p.vy *= f; }
    if (p.grav) p.vy += p.grav * dt;
    if (p.type === 'petal' || p.type === 'firefly') {
      p.wob += dt * 2.2;
      p.x += (p.vx + Math.sin(p.wob) * 12) * dt;
      p.y += (p.vy + Math.cos(p.wob * 0.8) * 6) * dt;
    } else {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    p.rot += p.vr * dt;
    if (p.grow) p.size += p.grow * dt;
    if (p.type === 'smoke' || p.type === 'dust') { p.vx *= Math.max(0, 1 - 0.7 * dt); p.vy *= Math.max(0, 1 - 0.3 * dt); }
  }
  const ft = G.floatTexts;
  for (let i = ft.length - 1; i >= 0; i--) {
    const f = ft[i];
    f.life -= dt;
    f.y -= 28 * dt;
    if (f.life <= 0) ft.splice(i, 1);
  }
}

function drawParticles(g) {
  for (const p of G.particles) {
    const k = clamp(p.life / p.maxLife, 0, 1);
    if (!inView(p.x, p.y, 60)) continue;
    g.save();
    if (p.type === 'petal') {
      g.globalAlpha = Math.min(1, k * 2.4) * 0.92;
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.fillStyle = p.color;
      g.beginPath();
      g.ellipse(0, 0, p.size * 1.5, p.size * 0.75, 0, 0, TAU);
      g.fill();
    } else if (p.type === 'smoke' || p.type === 'dust') {
      g.globalAlpha = Math.min(1, k * 1.8) * (p.alpha || 0.4);
      g.fillStyle = `rgb(${p.color})`;
      g.beginPath();
      g.arc(p.x, p.y, p.size, 0, TAU);
      g.fill();
    } else if (p.type === 'sparkle') {
      g.globalAlpha = Math.min(1, k * 1.6);
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.fillStyle = p.color;
      const s = p.size;
      g.beginPath();
      g.moveTo(0, -s); g.lineTo(s * 0.34, -s * 0.34); g.lineTo(s, 0); g.lineTo(s * 0.34, s * 0.34);
      g.lineTo(0, s); g.lineTo(-s * 0.34, s * 0.34); g.lineTo(-s, 0); g.lineTo(-s * 0.34, -s * 0.34);
      g.closePath(); g.fill();
    } else if (p.type === 'confetti') {
      g.globalAlpha = Math.min(1, k * 2.2);
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.fillStyle = p.color;
      g.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
    } else if (p.type === 'firefly') {
      const flick = 0.45 + 0.55 * Math.abs(Math.sin(p.wob * 1.7 + p.x));
      g.globalAlpha = Math.min(1, k * 2) * flick;
      g.globalCompositeOperation = 'lighter';
      g.drawImage(glowCache.gold, p.x - 18, p.y - 18, 36, 36);
      g.fillStyle = '#fffbe0';
      g.beginPath(); g.arc(p.x, p.y, p.size * 0.66, 0, TAU); g.fill();
    }
    g.restore();
  }
  // floating texts
  for (const f of G.floatTexts) {
    const a = clamp(f.life / f.maxLife, 0, 1);
    g.save();
    g.globalAlpha = Math.min(1, a * 2.2);
    g.font = '700 16px Fredoka, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(24,44,40,0.72)';
    g.lineWidth = 4.5;
    g.strokeText(f.text, f.x, f.y);
    g.fillStyle = f.color;
    g.fillText(f.text, f.x, f.y);
    g.restore();
  }
}

/* ------------------------------------------------------------------ */
/*  Dialogue                                                           */
/* ------------------------------------------------------------------ */

function openDialogue(name, role, pages, initial) {
  if (!pages || !pages.length) pages = ['...'];
  G.dialogue = { name, role, pages, index: 0 };
  G.dialogueGuard = performance.now() + 320;
  $('dlg-name').textContent = name;
  $('dlg-role').textContent = role || '';
  $('dlg-initial').textContent = (initial || name[0] || '?').toUpperCase();
  $('dlg-text').textContent = pages[0];
  $('dlg-count').textContent = `1 / ${pages.length}`;
  $('dlg-more').textContent = (isHandheldLayout || padState.connected) ? 'A om verder te gaan · B sluit' : 'Klik of tik om verder te gaan';
  $('dlg-more').style.visibility = pages.length > 1 ? 'visible' : 'hidden';
  $('dialogue').classList.remove('hidden');
  body.classList.add('dialogue-open');
  clearInputs();
  G.hero.vx = G.hero.vy = 0;
  G.hero.moving = false;
  audio.sfx('talk');
  updateContextUI(true);
}

function advanceDialogue() {
  if (!G.dialogue) return;
  G.dialogue.index++;
  if (G.dialogue.index >= G.dialogue.pages.length) { closeDialogue(); return; }
  $('dlg-text').textContent = G.dialogue.pages[G.dialogue.index];
  $('dlg-count').textContent = `${G.dialogue.index + 1} / ${G.dialogue.pages.length}`;
  audio.sfx('talk');
}

function closeDialogue() {
  if (!G.dialogue) return;
  G.dialogue = null;
  $('dialogue').classList.add('hidden');
  body.classList.remove('dialogue-open');
  audio.sfx('click');
  updateContextUI(true);
}

/* ------------------------------------------------------------------ */
/*  Modal helpers                                                      */
/* ------------------------------------------------------------------ */

function openModal(id) {
  clearInputs();
  G.modalOpen = id;
  body.classList.add('modal-open');
  const el = $(id);
  if (el) el.classList.remove('hidden');
  if (padState.connected || isHandheldLayout) {
    padState.navHeld = null;
    syncPadFocus(true);
  }
}

function closeModal(id) {
  if (G.modalOpen !== id) return;
  const el = $(id);
  if (el) el.classList.add('hidden');
  G.modalOpen = null;
  body.classList.remove('modal-open');
  clearInputs();
  setPadFocus(null);
  padState.navHeld = null;
}

function closeHelp() {
  if (G.modalOpen !== 'modal-help') return;
  closeModal('modal-help');
  audio.sfx('click');
}

function toggleHelp() {
  if (G.modalOpen === 'modal-help') { closeHelp(); return; }
  if (G.state !== 'playing') return;
  if (G.modalOpen && G.modalOpen !== 'modal-options') return;
  if (G.dialogue) closeDialogue();
  if (G.modalOpen === 'modal-options') {
    closeModal('modal-options');
    updateContextUI(true);
  }
  openModal('modal-help');
  audio.sfx('click');
  audio.setEngine(0, false);
}

/* ---- Options (GPS mode, persisted locally) ---- */

function loadOptions() {
  try {
    const raw = localStorage.getItem(OPTIONS_STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved && GPS_MODES.includes(saved.gps)) options.gps = saved.gps;
    if (saved && typeof saved.muted === 'boolean') audio.muted = saved.muted;
  } catch (err) { /* opslag kan geblokkeerd zijn; gebruik de standaardwaarde */ }
}

function saveOptions() {
  try {
    localStorage.setItem(OPTIONS_STORAGE_KEY, JSON.stringify({ gps: options.gps, muted: !!audio.muted }));
  } catch (err) { /* negeer geblokkeerde opslag */ }
}

/* ---- Spelstand: automatisch bewaren en verder spelen ---- */

function validSavedRoute(r) {
  if (!r || typeof r !== 'object' || !PRODUCTS[r.productId]) return false;
  if (!r.supplier || typeof r.supplier !== 'object' || typeof r.supplier.id !== 'string'
    || !Number.isFinite(r.supplier.x) || !Number.isFinite(r.supplier.y)) return false;
  if (!Array.isArray(r.drops) || !r.drops.length) return false;
  for (const d of r.drops) {
    if (!d || typeof d.buildingId !== 'string' || typeof d.name !== 'string'
      || !Number.isFinite(d.x) || !Number.isFinite(d.y) || !Number.isFinite(d.qty) || d.qty < 1) return false;
  }
  if (r.phase !== 'pickup' && r.phase !== 'deliver') return false;
  return Number.isFinite(r.cargoVolume) && Number.isFinite(r.capacity)
    && Number.isFinite(r.rewardMoney) && Number.isFinite(r.rewardXp);
}

function normalizeSavedRoute(r) {
  return {
    ...r,
    phase: r.phase === 'deliver' ? 'deliver' : 'pickup',
    cargoLoaded: r.phase === 'deliver' || !!r.cargoLoaded,
    deliveredCount: Math.max(0, Math.floor(Number(r.deliveredCount) || 0)),
    dropCount: Array.isArray(r.drops) ? r.drops.length : 0,
    bonusMoney: Number.isFinite(r.bonusMoney) ? r.bonusMoney : 0,
    bonusXp: Number.isFinite(r.bonusXp) ? r.bonusXp : 0,
    drops: r.drops.map((d) => ({
      ...d,
      qty: Math.max(1, Math.floor(Number(d.qty) || 1)),
      done: !!d.done
    }))
  };
}

function validSavedMarket(m) {
  if (!m || typeof m !== 'object' || !Number.isFinite(m.tick) || !Number.isFinite(m.lastStep)) return false;
  if (!m.products || typeof m.products !== 'object' || !m.boosts || typeof m.boosts !== 'object') return false;
  return PRODUCT_ORDER.every((id) => {
    const p = m.products[id];
    return p && typeof p === 'object' && Number.isFinite(p.price) && Number.isFinite(p.prevPrice)
      && Array.isArray(p.history) && p.history.length > 0;
  });
}

function scheduleSave(delay = 350) {
  if (saveDisabled || !ready || G.state !== 'playing') return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveGame();
  }, delay);
}

function saveGame() {
  if (saveDisabled || !ready || G.state !== 'playing' || !deliveries) return;
  try {
    let hero = { x: G.hero.x, y: G.hero.y, angle: G.hero.angle };
    if (G.inTruck) {
      const spot = freeSpotNearTruck(G.truck);
      if (spot) hero = { x: spot[0], y: spot[1], angle: G.truck.angle };
    }
    const payload = {
      v: SAVE_VERSION,
      savedAt: Date.now(),
      clock: G.clock,
      flags: { ...G.flags },
      inTruck: !!G.inTruck,
      hero,
      activeTruckUid: G.truck.uid,
      trailerUid: G.trailer ? G.trailer.uid : null,
      trailerHitchedTo: G.trailer ? G.trailer.hitchedTo : null,
      vehicles: G.ownedVehicles.map((v) => ({
        uid: v.uid,
        modelId: v.modelId,
        x: v.x,
        y: v.y,
        angle: v.angle,
        color: v.color,
        paintjob: v.paintjob,
        rims: v.rims,
        exhaust: v.exhaust,
        fuel: Number.isFinite(v.fuel) ? v.fuel : undefined,
        accessories: { ...(v.accessories || {}) }
      })),
      deliveries: {
        seed: deliveries.seed,
        money: deliveries.money,
        xp: deliveries.xp,
        level: deliveries.level,
        totalXp: deliveries.totalXp,
        deliveredCount: deliveries.deliveredCount,
        completedRoutes: deliveries.completedRoutes,
        activeRoute: deliveries.activeRoute,
        board: deliveries.board,
        boardTick: deliveries.boardTick,
        nextRouteId: deliveries.nextRouteId,
        capacity: deliveries.capacity,
        market: deliveries.market
      }
    };
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
  } catch (err) { /* opslag kan geblokkeerd of vol zijn; het spel loopt gewoon door */ }
}

function loadGame() {
  saveLoaded = false;
  let raw = null;
  try { raw = localStorage.getItem(SAVE_STORAGE_KEY); } catch (err) { return false; }
  if (!raw) return false;
  let data = null;
  try { data = JSON.parse(raw); } catch (err) { return false; }
  if (!data || data.v !== SAVE_VERSION) return false;

  const sd = data.deliveries;
  if (!sd || typeof sd !== 'object' || !Number.isFinite(sd.money) || !Number.isFinite(sd.xp)
    || !Number.isFinite(sd.level) || !Number.isFinite(sd.nextRouteId)) return false;
  if (!validSavedMarket(sd.market)) return false;
  let activeRoute = null;
  if (sd.activeRoute) {
    if (!validSavedRoute(sd.activeRoute)) return false;
    activeRoute = normalizeSavedRoute(sd.activeRoute);
  }
  const board = Array.isArray(sd.board) ? sd.board.filter(validSavedRoute).map(normalizeSavedRoute) : null;
  if (!board) return false;

  const source = Array.isArray(data.vehicles) ? data.vehicles : [];
  const owned = [];
  const seen = new Set();
  for (const sv of source) {
    if (!sv || typeof sv.uid !== 'string' || seen.has(sv.uid) || !VEHICLES_BY_ID.has(sv.modelId)) continue;
    const inst = createVehicleInstance(sv.modelId, {
      uid: sv.uid,
      x: Number.isFinite(sv.x) ? sv.x : 0,
      y: Number.isFinite(sv.y) ? sv.y : 0,
      angle: Number.isFinite(sv.angle) ? sv.angle : 0,
      color: typeof sv.color === 'string' ? sv.color : undefined,
      paintjob: typeof sv.paintjob === 'string' ? sv.paintjob : undefined,
      rims: typeof sv.rims === 'string' ? sv.rims : undefined,
      exhaust: typeof sv.exhaust === 'string' ? sv.exhaust : undefined,
      fuel: sv.fuel,
      accessories: sv.accessories
    });
    normalizeVehicleFuel(inst, sv.fuel);
    owned.push(inst);
    seen.add(sv.uid);
  }
  if (!owned.length || !owned.some((v) => !v.isTrailer)) return false;

  const active = owned.find((v) => v.uid === data.activeTruckUid && !v.isTrailer)
    || owned.find((v) => !v.isTrailer);
  const spawn = { x: 1300 * S, y: 1258 * S, angle: PI };
  const garage = world.buildings.find((x) => x.id === 'garageZon') || world.buildings.find((x) => x.kind === 'garage');
  for (const v of owned) {
    if (Number.isFinite(v.x) && Number.isFinite(v.y) && insideWorld(v.x, v.y, 8)) {
      if (!Number.isFinite(v.angle)) v.angle = 0;
      continue;
    }
    const spot = v.uid === active.uid ? spawn : findParkSpotNearBuilding(garage, v);
    v.x = spot.x; v.y = spot.y; v.angle = spot.angle;
  }

  const trailer = owned.find((v) => v.uid === data.trailerUid && v.isTrailer) || null;
  const hero = data.hero;
  const heroOk = hero && Number.isFinite(hero.x) && Number.isFinite(hero.y)
    && insideWorld(hero.x, hero.y, 6) && footFree(hero.x, hero.y);

  // Pas nadat alle onderdelen geldig zijn gebleken de spelstand overschrijven.
  G.ownedVehicles = owned;
  G.truck = active;
  G.trailer = trailer;
  if (trailer) {
    trailer.hitchedTo = null;
    if (data.trailerHitchedTo === active.uid && canTowTrailer(active, trailer)) {
      attachTrailer(active, trailer, { silent: true });
    }
  }
  if (heroOk) {
    G.hero.x = hero.x;
    G.hero.y = hero.y;
    G.hero.angle = Number.isFinite(hero.angle) ? hero.angle : 0;
    G.hero.vx = 0; G.hero.vy = 0; G.hero.moving = false;
  }
  G.inTruck = data.inTruck === true && heroOk;
  active.speed = 0;
  active.braking = false;
  active.throttle = 0;
  resetTouchDrive();
  if (Number.isFinite(data.clock) && data.clock >= 0) G.clock = data.clock;
  if (data.flags && typeof data.flags === 'object') {
    G.flags.enteredTruck = !!data.flags.enteredTruck;
    G.flags.helpedTruck = !!data.flags.helpedTruck;
  }
  Object.assign(deliveries, {
    seed: Number.isFinite(sd.seed) ? sd.seed : deliveries.seed,
    money: Math.max(0, sd.money),
    xp: Math.max(0, sd.xp),
    level: Math.max(1, Math.floor(sd.level)),
    totalXp: Math.max(0, Number(sd.totalXp) || 0),
    deliveredCount: Math.max(0, Math.floor(Number(sd.deliveredCount) || 0)),
    completedRoutes: Math.max(0, Math.floor(Number(sd.completedRoutes) || 0)),
    activeRoute,
    board,
    boardTick: Number.isFinite(sd.boardTick) ? sd.boardTick : null,
    nextRouteId: Math.max(1, Math.floor(sd.nextRouteId)),
    capacity: Math.max(1, Math.floor(Number(sd.capacity) || 1)),
    market: sd.market
  });
  syncDelivery(deliveries, deliveryCatalog, G.clock, activeCapacity());
  saveLoaded = true;
  return true;
}

function resetSavedGame() {
  if (G.state !== 'playing' || G.modalOpen === 'modal-confirm') return;
  if (G.dialogue) closeDialogue();
  if (G.modalOpen === 'modal-options') {
    closeModal('modal-options');
    audio.sfx('click');
  }
  if (G.modalOpen) return;
  openModal('modal-confirm');
  audio.sfx('click');
  audio.setEngine(0, false);
  updateContextUI(true);
}

function cancelResetSavedGame() {
  if (G.modalOpen !== 'modal-confirm') return;
  closeModal('modal-confirm');
  audio.sfx('click');
  updateContextUI(true);
}

function confirmResetSavedGame() {
  if (G.modalOpen !== 'modal-confirm') return;
  closeModal('modal-confirm');
  saveDisabled = true;
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  try { localStorage.removeItem(SAVE_STORAGE_KEY); } catch (err) { /* niets op te slaan */ }
  audio.sfx('click');
  location.reload();
}

function updateSaveUI() {
  const label = $('btn-start')?.querySelector('span:last-child');
  if (label) label.textContent = saveLoaded ? 'Verder spelen' : 'Start';
  const info = $('save-info');
  if (!info) return;
  if (saveLoaded && deliveries) {
    info.hidden = false;
    info.innerHTML = `💾 Opgeslagen voortgang · <b>€ ${deliveries.money}</b> · niveau ${deliveries.level}${deliveries.completedRoutes ? ` · ${deliveries.completedRoutes} rit${deliveries.completedRoutes === 1 ? '' : 'ten'}` : ''}`;
  } else {
    info.hidden = true;
    info.textContent = '';
  }
}

function syncClockUI() {
  const timeStr = formatTime(G.clock);
  const env = G.env || computeEnv();
  const icon = env.night > 0.55 ? '🌙' : (env.dusk > 0.32 ? '🌅' : '☀');
  const timeEl = $('clock-time');
  if (timeEl) timeEl.textContent = timeStr;
  const iconEl = $('clock-icon');
  if (iconEl) iconEl.textContent = icon;
  const descEl = $('opt-time-desc');
  if (descEl) {
    descEl.textContent = env.night > 0.5
      ? `Nu ${timeStr} · het is donker, de lantaarns branden`
      : `Nu ${timeStr} · +1,5 uur naar ${formatTime(G.clock + 90)}`;
  }
}

function syncOptionsUI() {
  document.querySelectorAll('.gps-choice').forEach((btn) => {
    const active = btn.getAttribute('data-gps') === options.gps;
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
    btn.classList.toggle('selected', active);
  });
  const btn = $('btn-options');
  if (btn) btn.title = `Opties (O) · GPS: ${GPS_LABELS[options.gps]}`;
  const soundOn = !audio.muted;
  const soundBtn = $('opt-sound');
  if (soundBtn) soundBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
  const soundIcon = $('opt-sound-icon');
  if (soundIcon) soundIcon.textContent = soundOn ? '🔊' : '🔇';
  const soundState = $('opt-sound-state');
  if (soundState) soundState.textContent = soundOn ? 'Geluid staat aan' : 'Geluid staat uit';
  const soundPill = $('opt-sound-pill');
  if (soundPill) soundPill.textContent = soundOn ? 'Aan' : 'Uit';
  syncClockUI();
  const note = $('gps-preview-note');
  if (!note) return;
  const target = deliveries && deliveries.activeRoute ? getActiveTarget(deliveries) : null;
  if (!target) {
    note.textContent = 'Kies een bezorgrit om de GPS te gebruiken.';
  } else if (options.gps === 'none') {
    note.innerHTML = `GPS staat uit. Je ziet alleen de marker bij <b>${escHtml(target.name)}</b>.`;
  } else if (options.gps === 'arrow') {
    note.innerHTML = `Een richtingpijl bij jou wijst naar <b>${escHtml(target.name)}</b>, ook buiten beeld.`;
  } else {
    note.innerHTML = `Een lichte lijn volgt de wegen van jou naar <b>${escHtml(target.name)}</b>.`;
  }
}

function setGpsMode(mode, opt = {}) {
  if (!GPS_MODES.includes(mode)) return false;
  const changed = options.gps !== mode;
  options.gps = mode;
  if (opt.save !== false) saveOptions();
  gpsRouteCache.key = '';
  gpsRouteCache.route = null;
  syncOptionsUI();
  if (changed && !opt.silent && G.state === 'playing' && !G.modalOpen) {
    toast(`GPS: ${GPS_LABELS[mode]}`, 'teal');
  }
  return changed;
}

function openOptions() {
  if (G.state !== 'playing' || G.modalOpen) return;
  if (G.dialogue) closeDialogue();
  syncOptionsUI();
  openModal('modal-options');
  audio.sfx('click');
  audio.setEngine(0, false);
  updateContextUI(true);
}

function closeOptions() {
  if (G.modalOpen !== 'modal-options') return;
  closeModal('modal-options');
  audio.sfx('click');
  updateContextUI(true);
}

function toggleOptions() {
  if (G.modalOpen === 'modal-options') { closeOptions(); return; }
  if (G.state !== 'playing' || G.modalOpen) return;
  openOptions();
}

function focusMapOnActor(zoom = 1.55) {
  mapState.zoom = zoom;
  mapState.cx = G.actorX;
  mapState.cy = G.actorY;
  mapState.selected = null;
  mapState.hit = [];
  clampMapView();
}

function openMap() {
  if (G.state !== 'playing' || G.modalOpen) return;
  if (G.inside) { toast('Je bent binnen. Ga naar buiten om de kaart te openen.', 'teal'); return; }
  if (G.dialogue) closeDialogue();
  openModal('modal-map');
  focusMapOnActor();
  updateMapReadout(null);
  audio.sfx('click');
  drawBigMap();
  updateContextUI(true);
}

function closeMap() {
  if (G.modalOpen !== 'modal-map') return;
  closeModal('modal-map');
  mapState.drag = null;
  mapState.pointers.clear();
  audio.sfx('click');
  updateContextUI(true);
  drawMinimap();
}

function toggleMap() {
  if (G.modalOpen === 'modal-map') { closeMap(); return; }
  if (G.state !== 'playing' || G.modalOpen) return;
  openMap();
}

/* ------------------------------------------------------------------ */
/*  Deliveries & market board                                          */
/* ------------------------------------------------------------------ */

function escHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function qtyLabel(qty, product) {
  return `${qty} ${qty === 1 ? product.unit : product.plural}`;
}

function marketSparkHtml(history, color) {
  if (!history || !history.length) return '';
  const min = Math.min(...history), max = Math.max(...history);
  const span = Math.max(1, max - min);
  return `<span class="mc-spark" style="--pc:${color}">` + history.map((v) => {
    const pct = 26 + ((v - min) / span) * 74;
    return `<i style="height:${pct.toFixed(0)}%"></i>`;
  }).join('') + '</span>';
}

function renderRoutesPanel() {
  if (!deliveries) return;
  const m = deliveries.market;
  const moneyEl = $('routes-money'), levelEl = $('routes-level');
  if (moneyEl) moneyEl.textContent = `€ ${deliveries.money}`;
  if (levelEl) levelEl.textContent = `Lv ${deliveries.level} · ${levelTitle(deliveries.level)}`;

  const evEl = $('market-event');
  if (evEl) {
    if (m.event) {
      evEl.classList.remove('hidden');
      evEl.innerHTML = `<span aria-hidden="true">📈</span><span><b>${escHtml(m.event.title)}</b> · ${escHtml(m.event.text)}</span>`;
    } else {
      evEl.classList.add('hidden');
      evEl.innerHTML = '';
    }
  }

  const strip = $('market-strip');
  if (strip) {
    strip.innerHTML = PRODUCT_ORDER.map((id) => {
      const p = PRODUCTS[id], mp = m.products[id];
      if (!mp) return '';
      const trendCls = mp.trend > 0 ? 'up' : (mp.trend < 0 ? 'down' : 'flat');
      const trendTxt = mp.trend > 0 ? `▲ ${mp.trend}` : (mp.trend < 0 ? `▼ ${Math.abs(mp.trend)}` : '• 0');
      return `<div class="market-card" style="--pc:${p.color}">
        <div class="mc-head"><span class="mc-emoji" aria-hidden="true">${p.emoji}</span><span>${escHtml(p.name)}</span></div>
        <div class="mc-price-row"><span class="mc-price">€ ${mp.price}</span><span class="mc-trend ${trendCls}">${trendTxt}</span></div>
        <div class="mc-meta">Vraag ${Math.round(mp.demand * 100)}% · ${marketDemandLabel(mp.demand)}</div>
        ${marketSparkHtml(mp.history, p.color)}
      </div>`;
    }).join('');
  }

  const capNow = activeCapacity();
  const capInfo = getModel(G.truck.modelId).name + ' · ' + capNow + ' eenh.' + (hitchedTrailer() ? ' (incl. trailer)' : '');
  if (moneyEl) moneyEl.title = 'Laadcapaciteit: ' + capInfo;

  const activeEl = $('routes-active');
  if (activeEl) {
    if (deliveries.activeRoute) {
      const r = deliveries.activeRoute;
      const p = PRODUCTS[r.productId];
      const t = getActiveTarget(deliveries);
      const phaseTxt = r.phase === 'pickup'
        ? `Laad in bij ${r.supplier.name}`
        : `Lever bij ${t ? t.name : '…'} (${r.deliveredCount + 1}/${r.dropCount})`;
      activeEl.classList.remove('hidden');
      activeEl.innerHTML = `<div><b>Actieve rit · ${p.emoji} ${escHtml(r.productName)}</b><br>${escHtml(phaseTxt)}</div>
        <button class="btn-secondary" data-abandon="1" type="button">Rit annuleren</button>`;
    } else {
      activeEl.classList.add('hidden');
      activeEl.innerHTML = '';
    }
  }

  const listEl = $('routes-list');
  if (listEl) {
    if (!deliveries.board.length) {
      listEl.innerHTML = '<div class="routes-empty">De bezorgbeurs is even leeg. Kom over een kwartier terug.</div>';
    } else {
      const busy = !!deliveries.activeRoute;
      listEl.innerHTML = deliveries.board.map((r, idx) => {
        const p = PRODUCTS[r.productId];
        const totalQty = r.drops.reduce((sum, d) => sum + d.qty, 0);
        const dropsTxt = r.drops.map((d) => `${d.qty} ${d.qty === 1 ? p.unit : p.plural} ${escHtml(d.name)}`).join(' → ');
        const stars = '★'.repeat(r.stars) + '☆'.repeat(Math.max(0, 5 - r.stars));
        const tooBig = r.cargoVolume > capNow;
        return `<div class="route-card${idx === 0 && !tooBig ? ' featured' : ''}" style="--pc:${p.color}${tooBig ? ';opacity:.72' : ''}">
          <div class="rc-head">
            <span class="rc-emoji" aria-hidden="true">${p.emoji}</span>
            <div class="rc-titles">
              <b>${escHtml(r.productName)} · ${r.dropCount} ${r.dropCount === 1 ? 'aflevering' : 'afleveringen'}</b>
              <small>${escHtml(r.supplier.name)} → ${dropsTxt}</small>
            </div>
            <span class="rc-stars" title="${escHtml(r.difficultyLabel)} · moeilijkheid ${r.difficulty}">${stars}</span>
          </div>
          <div class="rc-meta">
            <span>${qtyLabel(totalQty, p)} ${escHtml(r.productName.toLowerCase())}</span>
            <span>Lading ${r.cargoVolume}/${Math.min(r.capacity, capNow)}${tooBig ? ' · past niet' : ''}</span>
            <span>${r.km.toFixed(1)} km</span>
            <span>${escHtml(r.difficultyLabel)}</span>
          </div>
          <div class="rc-foot">
            <span class="rc-reward">€ ${r.rewardMoney} · ${r.rewardXp} XP</span>
            <button class="btn-primary rc-take" type="button" data-take="${escHtml(r.id)}"${busy || tooBig ? ' disabled' : ''}>${tooBig ? 'Te groot' : 'Kies rit'}</button>
          </div>
        </div>`;
      }).join('');
    }
  }
}

function updateDeliveryUI(force = false) {
  if (!deliveries) return;
  const hc = G.hudCache;
  const moneyEl = $('ps-money'), levelEl = $('ps-level'), xpEl = $('ps-xp'), xpFill = $('ps-xp-fill');
  if (!moneyEl) return;

  const moneyStr = `€ ${deliveries.money}`;
  if (force || hc.dMoney !== moneyStr) { hc.dMoney = moneyStr; moneyEl.textContent = moneyStr; }
  const lvlStr = `Lv ${deliveries.level} · ${levelTitle(deliveries.level)}`;
  if (force || hc.dLevel !== lvlStr) { hc.dLevel = lvlStr; levelEl.textContent = lvlStr; }
  const need = xpForNext(deliveries.level);
  const xpStr = `${deliveries.xp} / ${need} XP`;
  if (force || hc.dXp !== xpStr) { hc.dXp = xpStr; xpEl.textContent = xpStr; }
  const pct = Math.round(clamp(deliveries.xp / need, 0, 1) * 100);
  if (force || hc.dXpPct !== pct) { hc.dXpPct = pct; xpFill.style.width = pct + '%'; }

  const btnRoutes = $('btn-routes');
  const activeRoute = !!deliveries.activeRoute;
  if (hc.dBtnActive !== activeRoute) {
    hc.dBtnActive = activeRoute;
    if (btnRoutes) btnRoutes.classList.toggle('has-route', activeRoute);
    body.classList.toggle('has-route', activeRoute);
  }

  const card = $('route-hud');
  if (!card) return;
  const route = deliveries.activeRoute;
  if (!route) {
    if (force || hc.dRouteShown !== false) {
      hc.dRouteShown = false;
      card.classList.add('hidden');
    }
    return;
  }
  if (force || hc.dRouteShown !== true) {
    hc.dRouteShown = true;
    card.classList.remove('hidden');
  }
  const p = PRODUCTS[route.productId];
  const target = getActiveTarget(deliveries);
  const key = [
    route.id, route.phase, route.deliveredCount, route.rewardMoney, route.rewardXp,
    target ? `${target.buildingId}:${target.kind}:${target.qty}` : '-'
  ].join('|');
  if (!force && hc.dRouteKey === key) return;
  hc.dRouteKey = key;

  card.style.setProperty('--rc', p.color);
  $('rh-emoji').textContent = p.emoji;
  $('rh-title').textContent = `${route.productName} · ${route.dropCount} ${route.dropCount === 1 ? 'adres' : 'adressen'}`;
  $('rh-phase').textContent = route.phase === 'pickup'
    ? 'Inladen'
    : `Bezorgen · ${route.deliveredCount}/${route.dropCount}`;

  const targetEl = $('rh-target');
  if (target) {
    if (target.kind === 'pickup') {
      targetEl.innerHTML = `Laad in bij <b>${escHtml(target.name)}</b><small>${escHtml(target.zone)} · ${qtyLabel(target.qty, p)} ${escHtml(p.name.toLowerCase())}</small>`;
    } else {
      targetEl.innerHTML = `Lever bij <b>${escHtml(target.name)}</b><small>${escHtml(target.zone)} · aflevering ${target.dropIndex + 1} van ${target.totalDrops} · ${qtyLabel(target.qty, p)}</small>`;
    }
  }

  const dropsEl = $('rh-drops');
  if (dropsEl) {
    dropsEl.innerHTML = route.drops.map((d, i) => {
      const current = route.phase === 'deliver' && !d.done && i === route.deliveredCount;
      const cls = d.done ? 'done' : (current ? 'current' : '');
      const mark = d.done ? '✓ ' : (current ? '▸ ' : `${i + 1}. `);
      return `<span class="rh-chip ${cls}">${mark}${escHtml(d.name)}</span>`;
    }).join('');
  }

  const weight = p.weight;
  const remainingVolume = route.drops.reduce((sum, d) => sum + (d.done ? 0 : d.qty * weight), 0);
  const cargoLabel = route.phase === 'pickup' ? 'Te laden' : 'Lading in truck';
  const cargoText = `${remainingVolume} / ${route.capacity}`;
  if (hc.dCargoLabel !== cargoLabel) { hc.dCargoLabel = cargoLabel; $('rh-cargo-label').textContent = cargoLabel; }
  if (hc.dCargoText !== cargoText) { hc.dCargoText = cargoText; $('rh-cargo-text').textContent = cargoText; }
  const cargoPct = Math.round(clamp(remainingVolume / route.capacity, 0, 1) * 100);
  if (hc.dCargoPct !== cargoPct) { hc.dCargoPct = cargoPct; $('rh-cargo-fill').style.width = cargoPct + '%'; }
  $('rh-reward').textContent = `€ ${route.rewardMoney} · ${route.rewardXp} XP`;
}

function openRoutes() {
  if (G.state !== 'playing' || G.modalOpen || !deliveries) return;
  if (G.dialogue) closeDialogue();
  syncDelivery(deliveries, deliveryCatalog, G.clock, activeCapacity());
  renderRoutesPanel();
  openModal('modal-routes');
  audio.sfx('click');
  updateContextUI(true);
}

function closeRoutes() {
  if (G.modalOpen !== 'modal-routes') return;
  closeModal('modal-routes');
  audio.sfx('click');
  updateContextUI(true);
}

function toggleRoutes() {
  if (G.modalOpen === 'modal-routes') { closeRoutes(); return; }
  if (G.state !== 'playing' || G.modalOpen) return;
  openRoutes();
}

function takeRoute(id) {
  if (!deliveries) return;
  const cap = activeCapacity();
  const res = acceptRoute(deliveries, id, cap);
  if (!res.ok) {
    audio.sfx('deny');
    if (res.reason === 'capacity') {
      const r = deliveries.board.find((x) => x.id === id);
      toast(`Deze lading (${r ? r.cargoVolume : '?'} eenh.) past niet in ${getModel(G.truck.modelId).name} (${cap} eenh.). Kies een kleiner voertuig of koppel een grotere trailer.`, 'coral');
    } else {
      toast('Rond eerst je huidige rit af of annuleer hem.', 'coral');
    }
    return;
  }
  audio.init();
  audio.sfx('pickup');
  closeRoutes();
  const r = res.route;
  toast(`Rit gekozen: ${r.productName.toLowerCase()} · laad in bij ${r.supplier.name}.`, 'gold');
  updateDeliveryUI(true);
  updateContext();
  scheduleSave(0);
}

function abandonActiveRoute() {
  if (!deliveries || !deliveries.activeRoute) return;
  abandonRoute(deliveries, deliveryCatalog);
  audio.sfx('deny');
  toast('Rit geannuleerd. De rit staat weer op de bezorgbeurs.', 'teal');
  if (G.modalOpen === 'modal-routes') renderRoutesPanel();
  updateDeliveryUI(true);
  updateContext();
  scheduleSave(0);
}

function handleBuildingDelivery(b) {
  if (!deliveries || !deliveries.activeRoute) return null;
  const target = getActiveTarget(deliveries);
  if (!target || target.buildingId !== b.id) return null;

  if (target.kind === 'pickup') {
    const res = loadTruck(deliveries, activeCapacity());
    if (!res.ok) {
      if (res.reason === 'capacity') {
        audio.sfx('deny');
        toast(`Te grote lading: ${res.needed} eenh. nodig, maar de actieve capaciteit is ${res.capacity} eenh.`, 'coral');
      }
      return null;
    }
    const next = getActiveTarget(deliveries);
    audio.sfx('pickup');
    toast(`📦 ${qtyLabel(res.qty, res.product)} ${res.product.name.toLowerCase()} geladen · breng naar ${next ? next.name : 'de klant'}.`, 'gold');
    updateDeliveryUI(true);
    scheduleSave(0);
    return { kind: 'pickup', res };
  }

  const res = deliverCurrent(deliveries, deliveryCatalog);
  if (!res.ok) return null;
  if (res.finished) {
    audio.sfx('complete');
    let msg = `✅ Rit voltooid! +€${res.money} en +${res.xp} XP`;
    if (res.leveledUp) msg += ` · niveau ${res.level} (${res.levelTitle})`;
    toast(msg, 'gold');
  } else {
    audio.sfx('pickup');
    const next = getActiveTarget(deliveries);
    toast(`✅ Geleverd bij ${res.drop.name}: +€${res.baseMoney} · +${res.baseXp} XP · nog ${res.remaining} adres${res.remaining === 1 ? '' : 'sen'}${next ? ` (${next.name})` : ''}.`, 'gold');
  }
  updateDeliveryUI(true);
  scheduleSave(0);
  return { kind: 'deliver', res };
}

function deliveryNpcPages() {
  if (!deliveries || !deliveries.activeRoute || !G.inside) return null;
  const route = deliveries.activeRoute;
  const b = G.inside.building;
  const p = PRODUCTS[route.productId];
  if (b.id === route.supplier.id) {
    if (route.phase === 'deliver') {
      return ['Je lading is al ingeladen. Rij maar naar de adressen op je route!', 'De klanten in de vallei staan te wachten; kom veilig aan.'];
    }
    const qty = route.drops.reduce((sum, d) => sum + d.qty, 0);
    return [`De lading ${p.name.toLowerCase()} voor je rit staat klaar: ${qtyLabel(qty, p)}.`, 'Rijd voorzichtig en breng alles netjes naar de adressen op je route.'];
  }
  const drop = route.drops.find((d) => d.buildingId === b.id);
  if (drop) {
    if (drop.done) {
      return [`De ${qtyLabel(drop.qty, p)} ${p.name.toLowerCase()} zijn bezorgd. Bedankt!`, 'Kom gerust nog eens langs; er is altijd vraag naar goede waar.'];
    }
    return [`Heb je de ${qtyLabel(drop.qty, p)} ${p.name.toLowerCase()} bij je?`];
  }
  return null;
}

function syncDeliveries() {
  if (!deliveries || !deliveryCatalog) return;
  const res = syncDelivery(deliveries, deliveryCatalog, G.clock, activeCapacity());
  if (res.marketChanged) {
    const ev = deliveries.market.event;
    const key = ev ? `${ev.title}:${ev.startedAt}` : null;
    if (ev && key !== G.lastMarketKey) {
      G.lastMarketKey = key;
      toast(`📈 ${ev.title} · ${ev.text}`, 'gold');
    } else if (!ev) {
      G.lastMarketKey = null;
    }
    if (G.modalOpen === 'modal-routes') renderRoutesPanel();
    updateDeliveryUI(true);
  }
  if (res.boardChanged && G.modalOpen === 'modal-routes') renderRoutesPanel();
}

/* ------------------------------------------------------------------ */
/*  Voertuigpunt: dealer, garage, showroom, tuning & inruil             */
/* ------------------------------------------------------------------ */

function modalPreviewVehicle() {
  const vm = G.vehicleModal;
  if (vm.tab === 'dealer') {
    const m = getModel(vm.previewModelId);
    return {
      uid: 'showroom-preview', modelId: m.id, name: m.name, kind: m.style,
      category: m.category, style: m.style, isTrailer: m.category === 'trailer',
      len: m.len, wid: m.wid, mass: m.mass, color: m.defaultColor,
      paintjob: 'solid', rims: 'stock', exhaust: 'stock', accessories: {},
      x: 0, y: 0, angle: 0, speed: 0
    };
  }
  const base = ownedVehicle(vm.selectedUid) || G.truck;
  if (vm.tab === 'garage' && vm.draft) {
    return {
      ...base,
      color: vm.draft.color,
      paintjob: vm.draft.paintjob,
      rims: vm.draft.rims,
      exhaust: vm.draft.exhaust,
      accessories: { ...(vm.draft.accessories || {}) }
    };
  }
  return base;
}

function drawVehicleShowroom() {
  const vm = G.vehicleModal;
  if (G.modalOpen !== 'modal-vehicles') return;
  const canvas = $('showroom-canvas');
  if (!canvas) return;
  const v = modalPreviewVehicle();
  drawShowroomTopDown(canvas, v, { angle: vm.yaw, time: G.animTime });
}

function updateShowroom() {
  if (G.modalOpen !== 'modal-vehicles') return;
  drawVehicleShowroom();
}

function updateVehiclePreview() {
  const vm = G.vehicleModal;
  const v = modalPreviewVehicle();
  const m = getModel(v.modelId);
  const nameEl = $('v-preview-name'), catEl = $('v-preview-cat'), descEl = $('v-preview-desc');
  if (nameEl) nameEl.textContent = v.name || m.name;
  if (catEl) catEl.textContent = `${CATEGORY_LABELS[m.category] || m.category} · ${m.brand || 'Wegwijs'}`;
  if (descEl) descEl.textContent = m.desc || '';
  const emojiEl = $('v-preview-emoji');
  if (emojiEl) emojiEl.textContent = CATEGORY_ICONS[m.category] || '🚗';
  const trailer = v.uid === G.truck.uid ? hitchedTrailer() : null;
  const statsEl = $('v-preview-stats');
  if (statsEl) statsEl.innerHTML = showroomStatsHtml(v, trailer);
  const capEl = $('v-preview-cap');
  if (capEl) {
    const ownCap = getVehicleCapacity(v, null);
    const cap = getVehicleCapacity(v, trailer);
    let txt = `Laadcapaciteit: <b>${cap} eenheden</b>`;
    if (trailer) txt += ` (${ownCap} voertuig + ${cap - ownCap} trailer)`;
    else if (v.isTrailer) txt += ' · alleen bruikbaar als aanhanger achter een Trekker 500';
    else if (!m.trailerMax) txt += ' · geen trekhaak';
    else txt += ` · trekhaak tot ${m.trailerMax} eenh. trailer`;
    const accCap = cap - (m.capacity || 0) - (trailer ? getVehicleCapacity(trailer, null) : 0);
    if (accCap > 0) txt += ' · incl. accessoires';
    capEl.innerHTML = txt;
  }
  const badgeEl = $('showroom-badge');
  if (badgeEl) badgeEl.textContent = vm.tab === 'dealer' ? 'Bovenaanzicht · nieuw' : 'Bovenaanzicht';
}

function dealerPanelHtml() {
  const vm = G.vehicleModal;
  const cats = ['all', 'scooter', 'motor', 'auto', 'busje', 'bakwagen', 'vrachtwagen', 'trekker', 'trailer'];
  const filters = cats.map((c) => `<button class="v-filter" type="button" data-vfilter="${c}" aria-pressed="${vm.filter === c}">${c === 'all' ? 'Alles' : (CATEGORY_ICONS[c] + ' ' + CATEGORY_LABELS[c])}</button>`).join('');
  const list = VEHICLE_MODELS.filter((m) => vm.filter === 'all' || m.category === vm.filter);
  const cards = list.map((m) => {
    const owned = G.ownedVehicles.filter((v) => v.modelId === m.id).length;
    const sel = vm.previewModelId === m.id;
    const tow = m.trailerMax ? ` · trekhaak ${m.trailerMax}` : '';
    return `<button class="v-card${sel ? ' selected' : ''}" type="button" data-vselect-model="${m.id}">
      <span class="v-card-ico" aria-hidden="true">${CATEGORY_ICONS[m.category]}</span>
      <span class="v-card-copy">
        <b>${escHtml(m.name)}</b>
        <small>${CATEGORY_LABELS[m.category]} · ${m.capacity} eenh. · ${Math.round(m.topSpeed)} km/u${tow}</small>
      </span>
      <span class="v-card-meta">
        <span>€ ${m.price}</span>
        ${owned ? `<span class="owned-pill">${owned}× in bezit</span>` : ''}
      </span>
    </button>`;
  }).join('');
  const m = getModel(vm.previewModelId);
  const canAfford = deliveries && deliveries.money >= m.price;
  const ownedSame = G.ownedVehicles.filter((v) => v.modelId === m.id).length;
  return `
    <div class="v-filter-row">${filters}</div>
    <p class="v-panel-intro">Kies een model en bekijk het van bovenaf in de showroom. Accessoires en trailers verhogen later je totale laadcapaciteit.</p>
    <div class="v-list">${cards}</div>
    <div class="v-actions">
      <div class="v-action-copy">
        <b>${escHtml(m.name)}</b>
        <small>${ownedSame ? `Al ${ownedSame}× in je garage · ` : ''}${m.category === 'trailer' ? 'Trailer voor Trekker 500' : 'Prijs inclusief standaarduitrusting'}</small>
      </div>
      <button class="v-btn" type="button" data-vbuy="${m.id}"${canAfford ? '' : ' disabled'}>${canAfford ? `Koop · € ${m.price}` : `Tekort · € ${m.price}`}</button>
    </div>`;
}

function tuningSectionHtml(v) {
  const vm = G.vehicleModal;
  const draft = vm.draft;
  if (!draft) return '';
  const m = getModel(v.modelId);
  const colors = PAINT_COLORS.slice();
  if (!colors.some((c) => c.hex.toLowerCase() === (draft.color || '').toLowerCase())) {
    colors.unshift({ id: 'current', name: 'Huidige kleur', hex: draft.color || m.defaultColor });
  }
  const swatches = colors.map((c) => `<button class="v-swatch" type="button" title="${escHtml(c.name)}" aria-label="${escHtml(c.name)}" data-vcolor="${c.hex}" aria-pressed="${(draft.color || '').toLowerCase() === c.hex.toLowerCase()}" style="background:${c.hex}"></button>`).join('');
  const paintBtns = PAINTJOBS.map((p) => `<button class="v-opt" type="button" data-vpaintjob="${p.id}" aria-pressed="${draft.paintjob === p.id}" title="${escHtml(p.desc)}"><span class="v-opt-copy">${escHtml(p.name)}</span><small>${p.price ? '€ ' + p.price : 'inbegrepen'}</small></button>`).join('');
  const rimBtns = RIM_OPTIONS.map((r) => `<button class="v-opt" type="button" data-vrims="${r.id}" aria-pressed="${draft.rims === r.id}"><span class="v-opt-copy">${escHtml(r.name)}</span><small>${r.price ? '€ ' + r.price : 'inbegrepen'}</small></button>`).join('');
  const exhaustIds = m.exhaustAllowed || [];
  const exBtns = exhaustIds.length ? EXHAUST_OPTIONS.filter((e) => exhaustIds.includes(e.id)).map((e) => `<button class="v-opt full" type="button" data-vexhaust="${e.id}" aria-pressed="${draft.exhaust === e.id}" title="${escHtml(e.desc)}"><span class="v-opt-copy">${escHtml(e.name)}<small>${escHtml(e.desc)}</small></span><small>${e.price ? '€ ' + e.price : 'inbegrepen'}</small></button>`).join('') : '';
  const accIds = m.accessoriesAllowed || [];
  const accBtns = accIds.map((id) => {
    const a = ACCESSORIES[id];
    if (!a) return '';
    const on = !!(draft.accessories && draft.accessories[id]);
    return `<button class="v-opt full" type="button" data-vacc="${id}" aria-pressed="${on}" title="${escHtml(a.desc)}">
      <span class="v-opt-copy">${a.icon || '🔧'} ${escHtml(a.name)}<small>${escHtml(a.desc)}</small></span>
      <small>${on ? 'Aan' : (a.price ? '€ ' + a.price : 'Gratis')}</small>
    </button>`;
  }).join('');
  const cost = customizationCost(v, draft);
  const canAfford = deliveries && deliveries.money >= cost;
  return `
    <div class="v-section">
      <h4>🎨 Kleur & lakwerk <small>Respray € 350</small></h4>
      <div class="v-swatch-row">${swatches}</div>
      <div class="v-opt-grid">${paintBtns}</div>
    </div>
    <div class="v-section">
      <h4>🛞 Velgen & uitlaat <small>Prestaties en geluid</small></h4>
      <div class="v-opt-grid">${rimBtns}</div>
      ${exBtns ? `<div class="v-opt-grid">${exBtns}</div>` : ''}
    </div>
    ${accBtns ? `<div class="v-section">
      <h4>🧰 Accessoires <small>Capaciteit telt mee</small></h4>
      <div class="v-opt-grid">${accBtns}</div>
    </div>` : ''}
    <div class="v-actions">
      <div class="v-action-copy">
        <b>Tuning voor ${escHtml(v.name || m.name)}</b>
        <small>${m.category === 'trailer' ? 'Trailers hebben alleen uiterlijke opties.' : 'Uitlaat wijzigt vermogen en motorgeluid; accessoires wijzigen capaciteit en wegligging.'}</small>
      </div>
      <button class="v-btn secondary" type="button" data-vreset="1"${cost === 0 ? ' disabled' : ''}>Herstel</button>
      <button class="v-btn green" type="button" data-vapply="1"${cost > 0 && canAfford ? '' : ' disabled'}>${cost > 0 ? (canAfford ? `Toepassen · € ${cost}` : `Tekort · € ${cost}`) : 'Geen wijzigingen'}</button>
    </div>`;
}

function garagePanelHtml() {
  const vm = G.vehicleModal;
  const road = ownedRoadVehicles();
  const cards = road.map((v) => {
    const m = getModel(v.modelId);
    const active = v.uid === G.truck.uid;
    const sel = vm.selectedUid === v.uid;
    return `<button class="v-card${sel ? ' selected' : ''}${active ? ' active' : ''}" type="button" data-vselect-owned="${v.uid}">
      <span class="v-card-ico" aria-hidden="true">${CATEGORY_ICONS[m.category]}</span>
      <span class="v-card-copy">
        <b>${escHtml(v.name || m.name)}</b>
        <small>${CATEGORY_LABELS[m.category]} · ${getVehicleCapacity(v, null)} eenh. · ${m.topSpeed} km/u</small>
      </span>
      <span class="v-card-meta">${active ? '<span class="owned-pill">Actief</span>' : (v.uid === vm.selectedUid ? '<span>Gekozen</span>' : '<span>Bekijken</span>')}</span>
    </button>`;
  }).join('');

  const selected = ownedVehicle(vm.selectedUid) || G.truck;
  const isActiveSelected = selected.uid === G.truck.uid;
  const selM = getModel(selected.modelId);

  // Trailersectie
  const hitched = hitchedTrailer();
  const trailers = ownedTrailers();
  let trailerRows = '';
  if (!trailers.length) {
    trailerRows = '<div class="v-empty">Nog geen trailers in bezit. Koop een open, gesloten, koel- of diepladertrailer bij de dealer.</div>';
  } else {
    trailerRows = trailers.map((t) => {
      const tm = getModel(t.modelId);
      const isHitched = t.hitchedTo === G.truck.uid;
      const compatible = canTowTrailer(G.truck, t);
      const tuningSelected = vm.selectedUid === t.uid;
      return `<div class="v-actions">
        <div class="v-action-copy">
          <b>${CATEGORY_ICONS.trailer} ${escHtml(t.name || tm.name)}</b>
          <small>${tm.capacity} eenh. · max ${tm.topSpeed} km/u · ${isHitched ? 'gekoppeld aan ' + escHtml(G.truck.name || getModel(G.truck.modelId).name) : (compatible ? 'kan achter ' + escHtml(G.truck.name || getModel(G.truck.modelId).name) : 'niet koppelbaar aan huidige voertuig')}</small>
        </div>
        <div class="v-btn-row">
          <button class="v-btn secondary" type="button" data-vselect-owned="${t.uid}">${tuningSelected ? 'Gekozen' : 'Tunen'}</button>
          ${isHitched
            ? '<button class="v-btn secondary" type="button" data-vhitch="detach">Loskoppelen</button>'
            : `<button class="v-btn" type="button" data-vhitch="${t.uid}"${compatible ? '' : ' disabled'}>Koppelen</button>`}
        </div>
      </div>`;
    }).join('');
  }
  const towNote = canTow(G.truck)
    ? `<p class="v-note good">Getrokken combinatie: <b>${activeCapacity()} eenheden</b> totaal (${getVehicleCapacity(G.truck, null)} voertuig${hitched ? ' + ' + getVehicleCapacity(hitched, null) + ' trailer' : ''}).</p>`
    : '<p class="v-note">Je huidige voertuig heeft geen trekhaak. Alleen de <b>Trekker 500</b> kan trailers trekken (tot 46 eenheden).</p>';

  const activateBar = isActiveSelected ? '' : `<div class="v-actions">
    <div class="v-action-copy">
      <b>${escHtml(selected.name || selM.name)} activeren</b>
      <small>${selected.isTrailer ? 'Trailers koppel je hierboven aan een trekker.' : 'Maak dit je actieve voertuig; het neemt de plek van je huidige voertuig in.'}</small>
    </div>
    <button class="v-btn" type="button" data-vactivate="${selected.uid}"${selected.isTrailer ? ' disabled' : ''}>Rijd hiermee</button>
  </div>`;

  return `
    <p class="v-panel-intro">Al je voertuigen staan veilig gestald. Kies een voertuig om te bekijken, te activeren of te tunen.</p>
    <div class="v-list">${cards}</div>
    ${activateBar}
    <div class="v-section">
      <h4>🛻 Trailers &amp; koppeling <small>Capaciteit telt cumulatief</small></h4>
      ${trailerRows}
      ${towNote}
    </div>
    ${tuningSectionHtml(selected)}
  `;
}

function salesPanelHtml() {
  const vm = G.vehicleModal;
  const hitched = hitchedTrailer();
  const trailerNeededForRoute = (v) => !!(deliveries && deliveries.activeRoute && hitched && hitched.uid === v.uid && deliveries.activeRoute.cargoVolume > getVehicleCapacity(G.truck, null));
  const cards = G.ownedVehicles.map((v) => {
    const m = getModel(v.modelId);
    const active = v.uid === G.truck.uid;
    const sel = vm.selectedUid === v.uid;
    const lastRoad = !v.isTrailer && ownedRoadVehicles().length <= 1;
    const blocked = lastRoad || (active && deliveries && deliveries.activeRoute) || trailerNeededForRoute(v);
    return `<button class="v-card${sel ? ' selected' : ''}${active ? ' active' : ''}" type="button" data-vselect-owned="${v.uid}">
      <span class="v-card-ico" aria-hidden="true">${CATEGORY_ICONS[m.category]}</span>
      <span class="v-card-copy">
        <b>${escHtml(v.name || m.name)}</b>
        <small>${CATEGORY_LABELS[m.category]} · ${getVehicleCapacity(v, null)} eenh.${hitched && hitched.uid === v.uid ? ' · gekoppeld' : ''}</small>
      </span>
      <span class="v-card-meta">
        <span>€ ${vehicleResaleValue(v)}</span>
        ${active ? '<span class="owned-pill">Actief</span>' : (blocked ? '<span class="warn-pill">Kan niet weg</span>' : '')}
      </span>
    </button>`;
  }).join('');
  const selected = ownedVehicle(vm.selectedUid) || G.truck;
  const sm = getModel(selected.modelId);
  const lastRoad = !selected.isTrailer && ownedRoadVehicles().length <= 1;
  const activeRouteBlock = selected.uid === G.truck.uid && deliveries && deliveries.activeRoute;
  const trailerRouteBlock = trailerNeededForRoute(selected);
  const canSell = !lastRoad && !activeRouteBlock && !trailerRouteBlock;
  const value = vehicleResaleValue(selected);
  let note = '';
  if (lastRoad) note = '<p class="v-note">Dit is je laatste rijdende voertuig. Koop eerst een ander voertuig voordat je het verkoopt.</p>';
  else if (activeRouteBlock) note = '<p class="v-note">Rond eerst je actieve bezorgrit af voordat je dit voertuig verkoopt.</p>';
  else if (trailerRouteBlock) note = '<p class="v-note">Deze trailer is nodig voor de lading van je actieve bezorgrit. Rond de rit eerst af of koppel een grotere combinatie.</p>';
  else note = '<p class="v-note good">Inruilwaarde is circa 66% van de nieuwprijs plus een deel van kleur, lakwerk en accessoires.</p>';
  return `
    <p class="v-panel-intro">Verkoop voertuigen of trailers die je niet meer gebruikt. De opbrengst komt direct bij je spaargeld.</p>
    <div class="v-list">${cards}</div>
    <div class="v-actions">
      <div class="v-action-copy">
        <b>${escHtml(selected.name || sm.name)}</b>
        <small>Inruilwaarde · ${CATEGORY_LABELS[sm.category]}</small>
      </div>
      <button class="v-btn danger" type="button" data-vsell="${selected.uid}"${canSell ? '' : ' disabled'}>Verkoop · € ${value}</button>
    </div>
    ${note}`;
}

function renderVehicleModal() {
  if (!deliveries) return;
  const vm = G.vehicleModal;
  const moneyEl = $('vehicles-money');
  if (moneyEl) moneyEl.textContent = `€ ${deliveries.money}`;
  const activeLabel = $('vehicles-active-label');
  if (activeLabel) {
    const am = getModel(G.truck.modelId);
    const ht = hitchedTrailer();
    activeLabel.textContent = `Actief: ${G.truck.name || am.name} · ${activeCapacity()} eenh.${ht ? ' (met trailer)' : ''}`;
  }
  const kicker = $('vehicles-kicker'), title = $('vehicles-title');
  if (vm.tab === 'dealer') {
    if (kicker) kicker.textContent = 'AutoPlaza Zonnevallei';
    if (title) title.textContent = 'Nieuwe voertuigen & trailers';
  } else if (vm.tab === 'garage') {
    if (kicker) kicker.textContent = 'Garage Zonnekracht';
    if (title) title.textContent = 'Garage, stalling & tuning';
  } else {
    if (kicker) kicker.textContent = 'Inruilplein Zon';
    if (title) title.textContent = 'Verkoop & inruil';
  }
  document.querySelectorAll('.v-tab').forEach((btn) => {
    btn.setAttribute('aria-selected', btn.getAttribute('data-vtab') === vm.tab ? 'true' : 'false');
  });
  const panel = $('v-panel');
  if (panel) {
    if (vm.tab === 'dealer') panel.innerHTML = dealerPanelHtml();
    else if (vm.tab === 'garage') panel.innerHTML = garagePanelHtml();
    else panel.innerHTML = salesPanelHtml();
  }
  updateVehiclePreview();
  drawVehicleShowroom();
}

function ensureModalSelection(tab) {
  const vm = G.vehicleModal;
  if (tab === 'dealer') {
    if (!VEHICLES_BY_ID.has(vm.previewModelId)) vm.previewModelId = VEHICLE_MODELS[0].id;
  } else {
    if (!ownedVehicle(vm.selectedUid)) vm.selectedUid = G.truck.uid;
  }
  if (tab === 'garage') {
    const v = ownedVehicle(vm.selectedUid) || G.truck;
    vm.draft = draftFromVehicle(v);
  } else {
    vm.draft = null;
  }
}

function openVehiclesModal(tab = 'dealer') {
  if (G.state !== 'playing') return;
  if (G.dialogue) closeDialogue();
  const vm = G.vehicleModal;
  if (!['dealer', 'garage', 'sales'].includes(tab)) tab = 'dealer';
  vm.tab = tab;
  vm.filter = vm.filter || 'all';
  if (tab === 'dealer' && !VEHICLES_BY_ID.has(vm.previewModelId)) vm.previewModelId = VEHICLE_MODELS[0].id;
  if (tab !== 'dealer' && !ownedVehicle(vm.selectedUid)) vm.selectedUid = G.truck.uid;
  ensureModalSelection(tab);
  renderVehicleModal();
  openModal('modal-vehicles');
  audio.sfx('click');
  updateContextUI(true);
}

function closeVehiclesModal() {
  if (G.modalOpen !== 'modal-vehicles') return;
  G.vehicleModal.dragging = false;
  closeModal('modal-vehicles');
  audio.sfx('click');
  updateContextUI(true);
}

function bindVehicleModalUI() {
  const modal = $('modal-vehicles');
  if (!modal) return;
  modal.addEventListener('click', (e) => {
    if (e.target === modal) { closeVehiclesModal(); return; }
    const target = e.target.closest('button');
    if (!target || target.disabled) return;
    const attr = (name) => target.getAttribute(name);
    if (attr('data-vtab')) { setVehicleTab(attr('data-vtab')); return; }
    if (attr('data-vfilter')) {
      G.vehicleModal.filter = attr('data-vfilter');
      renderVehicleModal();
      audio.sfx('click');
      return;
    }
    if (attr('data-vselect-model')) { selectModalModel(attr('data-vselect-model')); return; }
    if (attr('data-vselect-owned')) { selectOwnedVehicle(attr('data-vselect-owned')); return; }
    if (attr('data-vbuy')) {
      buyVehicleModel(attr('data-vbuy'));
      return;
    }
    if (attr('data-vcolor')) { updateTuningDraft({ color: attr('data-vcolor') }); return; }
    if (attr('data-vpaintjob')) { updateTuningDraft({ paintjob: attr('data-vpaintjob') }); return; }
    if (attr('data-vrims')) { updateTuningDraft({ rims: attr('data-vrims') }); return; }
    if (attr('data-vexhaust')) { updateTuningDraft({ exhaust: attr('data-vexhaust') }); return; }
    if (attr('data-vacc')) {
      const id = attr('data-vacc');
      const draft = G.vehicleModal.draft;
      if (!draft) return;
      updateTuningDraft({ accessories: { [id]: !(draft.accessories && draft.accessories[id]) } });
      return;
    }
    if (attr('data-vreset')) {
      const v = ownedVehicle(G.vehicleModal.selectedUid);
      if (!v) return;
      G.vehicleModal.draft = draftFromVehicle(v);
      renderVehicleModal();
      audio.sfx('click');
      return;
    }
    if (attr('data-vapply')) { applyTuning(); return; }
    if (attr('data-vhitch')) {
      if (toggleTrailerHitch(true, attr('data-vhitch'))) renderVehicleModal();
      return;
    }
    if (attr('data-vactivate')) { activateRoadVehicle(attr('data-vactivate')); return; }
    if (attr('data-vsell')) { sellOwnedVehicle(attr('data-vsell')); return; }
  });

  const canvas = $('showroom-canvas');
  if (!canvas) return;
  const endDrag = (e) => {
    const vm = G.vehicleModal;
    if (!vm.dragging) return;
    vm.dragging = false;
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (G.modalOpen !== 'modal-vehicles') return;
    e.preventDefault();
    const vm = G.vehicleModal;
    vm.dragging = true;
    vm.dragX = e.clientX;
    vm.dragY = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });
  canvas.addEventListener('pointermove', (e) => {
    const vm = G.vehicleModal;
    if (!vm.dragging || G.modalOpen !== 'modal-vehicles') return;
    const dx = e.clientX - vm.dragX;
    if (!dx) return;
    vm.dragX = e.clientX;
    vm.dragY = e.clientY;
    vm.yaw += dx * 0.009;
  });
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', () => { G.vehicleModal.dragging = false; });
}

function setVehicleTab(tab) {
  if (!['dealer', 'garage', 'sales'].includes(tab)) return;
  const vm = G.vehicleModal;
  vm.tab = tab;
  ensureModalSelection(tab);
  renderVehicleModal();
  audio.sfx('click');
}

function selectModalModel(modelId) {
  if (!VEHICLES_BY_ID.has(modelId)) return;
  G.vehicleModal.previewModelId = modelId;
  renderVehicleModal();
  audio.sfx('click');
}

function selectOwnedVehicle(uid) {
  if (!ownedVehicle(uid)) return;
  const vm = G.vehicleModal;
  vm.selectedUid = uid;
  ensureModalSelection(vm.tab);
  renderVehicleModal();
  audio.sfx('click');
}

function buyVehicleModel(modelId) {
  const m = getModel(modelId);
  if (!deliveries) return;
  if (deliveries.money < m.price) {
    audio.sfx('deny');
    toast(`Niet genoeg geld voor ${m.name} (€ ${m.price}).`, 'coral');
    return;
  }
  const b = world.buildings.find((x) => x.id === 'dealerZon') || world.buildings.find((x) => x.kind === 'dealer');
  const inst = createVehicleInstance(m.id, { uid: nextOwnedUid() });
  const spot = findParkSpotNearBuilding(b, inst);
  inst.x = spot.x; inst.y = spot.y; inst.angle = spot.angle;
  deliveries.money -= m.price;
  G.ownedVehicles.push(inst);
  audio.sfx('buy');
  toast(`${CATEGORY_ICONS[m.category]} ${m.name} gekocht voor € ${m.price}! Staat klaar bij de dealer en in je garage.`, 'gold');
  notifyVehicleChange();
  renderVehicleModal();
  scheduleSave(0);
}

function activateRoadVehicle(uid) {
  const v = ownedVehicle(uid);
  if (!v || v.isTrailer || v.uid === G.truck.uid) return;
  const old = G.truck;
  const nextTrailer = G.trailer && G.trailer.hitchedTo === old.uid && canTowTrailer(v, G.trailer) ? G.trailer : null;
  if (deliveries && deliveries.activeRoute && deliveries.activeRoute.cargoVolume > getVehicleCapacity(v, nextTrailer)) {
    audio.sfx('deny');
    toast(`Actieve lading (${deliveries.activeRoute.cargoVolume} eenh.) past niet in ${v.name || getModel(v.modelId).name} (${getVehicleCapacity(v, nextTrailer)} eenh.).`, 'coral');
    return;
  }
  const oldPos = { x: old.x, y: old.y, angle: old.angle };
  const newPos = { x: v.x, y: v.y, angle: v.angle };
  old.speed = 0; old.braking = false; old.gear = 0; old.rpm = getModel(old.modelId).idleRpm || 0;
  v.speed = 0; v.braking = false; v.gear = 0; v.rpm = getModel(v.modelId).idleRpm || 0;
  if (fitsObbFree(oldPos.x, oldPos.y, oldPos.angle, v.len || 40, v.wid || 20, 1)) {
    v.x = oldPos.x; v.y = oldPos.y; v.angle = oldPos.angle;
    if (fitsObbFree(newPos.x, newPos.y, newPos.angle, old.len || 40, old.wid || 20, 1)) {
      old.x = newPos.x; old.y = newPos.y; old.angle = newPos.angle;
    } else {
      const park = findParkSpotNearBuilding(world.buildings.find((x) => x.id === 'garageZon'), old);
      old.x = park.x; old.y = park.y; old.angle = park.angle;
    }
  }
  // Trailer overdragen of loskoppelen.
  if (G.trailer && G.trailer.hitchedTo === old.uid) {
    G.trailer.hitchedTo = null;
    if (nextTrailer) {
      G.truck = v;
      attachTrailer(v, nextTrailer, { silent: true });
    } else {
      G.truck = v;
    }
  } else {
    G.truck = v;
  }
  // Als de speler niet in het voertuig zit en ver weg staat, verplaats hem naar de bestuurdersplek.
  if (!G.inTruck) {
    const { hl, hw } = truckHalfDims(v);
    G.hero.x = v.x - Math.sin(v.angle) * (hw + 24);
    G.hero.y = v.y + Math.cos(v.angle) * (hw + 24);
  }
  audio.sfx('hitch');
  toast(`${v.name || getModel(v.modelId).name} is nu je actieve voertuig · ${activeCapacity()} eenh. capaciteit.`, 'gold');
  notifyVehicleChange();
  renderVehicleModal();
  scheduleSave(0);
}

function sellOwnedVehicle(uid) {
  const v = ownedVehicle(uid);
  if (!v || !deliveries) return;
  if (!v.isTrailer && ownedRoadVehicles().length <= 1) {
    audio.sfx('deny');
    toast('Je laatste rijdende voertuig kan niet verkocht worden.', 'coral');
    return;
  }
  const active = v.uid === G.truck.uid;
  if (active && deliveries.activeRoute) {
    audio.sfx('deny');
    toast('Rond eerst je actieve bezorgrit af voordat je dit voertuig verkoopt.', 'coral');
    return;
  }
  const hitched = hitchedTrailer();
  if (hitched && hitched.uid === v.uid && deliveries.activeRoute && deliveries.activeRoute.cargoVolume > getVehicleCapacity(G.truck, null)) {
    audio.sfx('deny');
    toast('Deze trailer is nodig voor de lading van je actieve bezorgrit.', 'coral');
    return;
  }
  const value = vehicleResaleValue(v);
  const oldPos = { x: v.x, y: v.y, angle: v.angle };
  const nextRoad = active ? ownedRoadVehicles().find((x) => x.uid !== v.uid) : null;
  if (active && G.trailer && G.trailer.hitchedTo === v.uid) detachTrailer({ silent: true });
  if (G.trailer && G.trailer.uid === v.uid) G.trailer = null;
  G.ownedVehicles = G.ownedVehicles.filter((x) => x.uid !== v.uid);
  deliveries.money += value;
  if (active && nextRoad) {
    G.truck = nextRoad;
    if (fitsObbFree(oldPos.x, oldPos.y, oldPos.angle, nextRoad.len || 40, nextRoad.wid || 20, 1)) {
      nextRoad.x = oldPos.x; nextRoad.y = oldPos.y; nextRoad.angle = oldPos.angle;
    }
    nextRoad.speed = 0; nextRoad.braking = false; nextRoad.gear = 0;
  }
  if (!ownedVehicle(G.vehicleModal.selectedUid)) G.vehicleModal.selectedUid = G.truck.uid;
  ensureModalSelection(G.vehicleModal.tab);
  audio.sfx('sell');
  toast(`${CATEGORY_ICONS[getModel(v.modelId).category]} ${v.name || getModel(v.modelId).name} verkocht voor € ${value}.`, 'gold');
  notifyVehicleChange();
  renderVehicleModal();
  scheduleSave(0);
}

function updateTuningDraft(patch) {
  const vm = G.vehicleModal;
  if (!vm.draft) return;
  if (patch.accessories) vm.draft.accessories = { ...vm.draft.accessories, ...patch.accessories };
  const { accessories, ...rest } = patch;
  Object.assign(vm.draft, rest);
  renderVehicleModal();
  audio.sfx('click');
}

function applyTuning() {
  const vm = G.vehicleModal;
  const v = ownedVehicle(vm.selectedUid);
  if (!v || !vm.draft || !deliveries) return;
  const cost = customizationCost(v, vm.draft);
  if (cost <= 0) return;
  if (deliveries.money < cost) {
    audio.sfx('deny');
    toast(`Niet genoeg geld voor deze tuning (€ ${cost}).`, 'coral');
    return;
  }
  const preview = { ...v, ...vm.draft, accessories: { ...(vm.draft.accessories || {}) } };
  const trailer = v.uid === G.truck.uid ? hitchedTrailer() : null;
  if (v.uid === G.truck.uid && deliveries.activeRoute && deliveries.activeRoute.cargoVolume > getVehicleCapacity(preview, trailer)) {
    audio.sfx('deny');
    toast('Deze aanpassing verlaagt de capaciteit onder de actieve lading. Lever eerst af of kies een grotere trailer.', 'coral');
    return;
  }
  deliveries.money -= cost;
  applyCustomization(v, vm.draft);
  vm.draft = draftFromVehicle(v);
  audio.sfx('buy');
  toast(`Tuning toegepast op ${v.name || getModel(v.modelId).name} · -€ ${cost}.`, 'gold');
  notifyVehicleChange();
  renderVehicleModal();
  scheduleSave(0);
}

function toggleTrailerHitch(allowModal = false, explicitUid = null) {
  if (G.state !== 'playing' || G.inside) return false;
  if (G.modalOpen && !allowModal) return false;
  const active = hitchedTrailer();
  if (explicitUid === 'detach' || (!explicitUid && active)) {
    if (!active) return false;
    if (deliveries && deliveries.activeRoute && deliveries.activeRoute.cargoVolume > getVehicleCapacity(G.truck, null)) {
      audio.sfx('deny');
      toast('Loskoppelen kan niet: de actieve lading past niet meer in het voertuig zonder trailer.', 'coral');
      return false;
    }
    detachTrailer();
    audio.sfx('hitch');
    toast('Trailer losgekoppeld en gestald in de garage.', 'teal');
    notifyVehicleChange();
    scheduleSave(0);
    return true;
  }
  if (!canTow(G.truck)) {
    audio.sfx('deny');
    toast(`${getModel(G.truck.modelId).name} heeft geen trekhaak. Gebruik een Trekker 500 voor trailers.`, 'coral');
    return false;
  }
  const trailers = ownedTrailers();
  let trailer = explicitUid ? ownedVehicle(explicitUid) : trailers.find((t) => canTowTrailer(G.truck, t));
  if (!trailer || !trailer.isTrailer) {
    audio.sfx('deny');
    if (!trailers.length) toast('Je hebt nog geen trailer. Koop er een bij AutoPlaza Zonnevallei.', 'coral');
    else toast('Geen passende trailer voor deze trekker (maximaal 46 eenheden).', 'coral');
    return false;
  }
  if (!canTowTrailer(G.truck, trailer)) {
    audio.sfx('deny');
    toast(`${trailer.name || getModel(trailer.modelId).name} kan niet achter ${G.truck.name || getModel(G.truck.modelId).name}.`, 'coral');
    return false;
  }
  if (deliveries && deliveries.activeRoute && deliveries.activeRoute.cargoVolume > getVehicleCapacity(G.truck, trailer)) {
    audio.sfx('deny');
    toast('Deze trailer is te klein voor de actieve lading.', 'coral');
    return false;
  }
  // Eventueel een oudere trailer eerst loskoppelen.
  if (G.trailer && G.trailer.hitchedTo === G.truck.uid && G.trailer.uid !== trailer.uid) {
    G.trailer.hitchedTo = null;
  }
  attachTrailer(G.truck, trailer);
  audio.sfx('hitch');
  toast(`${trailer.name || getModel(trailer.modelId).name} gekoppeld · totale capaciteit ${activeCapacity()} eenh.`, 'gold');
  notifyVehicleChange();
  scheduleSave(0);
  return true;
}

function toggleSound() {
  audio.init();
  audio.setMuted(!audio.muted);
  if (!audio.muted) { audio.resume(); audio.sfx('click'); }
  saveOptions();
  syncOptionsUI();
  if (!G.modalOpen) toast(audio.muted ? 'Geluid uit' : 'Geluid aan', 'teal');
}

function advanceClock() {
  if (G.state !== 'playing') return;
  if (G.modalOpen && G.modalOpen !== 'modal-options') return;
  G.clock += 90;
  audio.sfx('click');
  const env = computeEnv();
  G.env = env;
  scheduleSave(0);
  if (G.modalOpen === 'modal-options') {
    syncOptionsUI();
    return;
  }
  syncClockUI();
  toast(`Tijd versneld · ${formatTime(G.clock)}${env.night > 0.5 ? ' · de lantaarns branden' : ''}`, 'teal');
}

/* ------------------------------------------------------------------ */
/*  Start                                                              */
/* ------------------------------------------------------------------ */

function startGame() {
  if (G.state === 'playing') return;
  // Unlock audio inside the user gesture as early as possible.
  audio.init();
  audio.resume();
  if (!ready) { pendingStart = true; $('title-loading').textContent = 'Bijna klaar…'; return; }
  audio.startMusic();
  audio.sfx('start');
  G.state = 'playing';
  body.classList.add('playing');
  body.classList.toggle('driving', G.inTruck);
  setPadFocus(null);
  $('btn-start').blur();
  if (G.inTruck) {
    refreshEngineProfile();
    audio.setEngineState(0.12, 0.2, true);
  }
  G.camTarget.zoom = basePlayZoom();
  G.cam.zoom = Math.min(G.cam.zoom, basePlayZoom());
  G.minimapAccum = 1;
  perf.warmup = 0.8;
  perf.sampleTime = 0;
  perf.sampleFrames = 0;
  updateZone(true);
  updateHud();
  updateDeliveryUI(true);
  scheduleSave(600);
  setTimeout(() => {
    if (G.state !== 'playing' || G.inTruck) return;
    toast(saveLoaded
      ? 'Welkom terug, Bram! Je opgeslagen voortgang is geladen.'
      : 'Welkom, Bram! Verken de vallei of kies een bezorgrit via Ritten (R).', 'teal');
  }, 650);
}

const NAME_PREFIXES = /^(Mevrouw|Meneer|De|Het|Bakker|Boerin|Dorpsbakker|Kweker|Boomgaardkweker|Stadsgids|Kampeerbaas|Wandelster|Strandgast|Imker|Opa|Bollenkweker|Parkwachter|Visserskapitein|Strandwacht)\s+/;
function initialFor(name) {
  const clean = name.replace(NAME_PREFIXES, '');
  return (clean[0] || name[0] || '?');
}

function enterTruck() {
  if (G.inTruck) return;
  G.inTruck = true;
  body.classList.add('driving');
  joyResetFn();
  resetTouchDrive();
  G.hero.vx = G.hero.vy = 0;
  G.hero.moving = false;
  G.truck.speed = 0;
  G.truck.braking = false;
  audio.sfx('enter');
  if (!G.flags.enteredTruck) {
    G.flags.enteredTruck = true;
    toast('Je zit achter het stuur. Veel rijplezier!', 'teal');
  }
  scheduleSave();
  addFloatText(G.truck.x, G.truck.y - 40, 'Vroem!', '#fff6dc');
  refreshEngineProfile();
  audio.setEngineState(0.12, 0.2, true);
  G.engineTimer = 0;
  updateContextUI(true);
  updateHud();
}

function exitTruck() {
  if (!G.inTruck) return;
  const tr = G.truck;
  const spot = freeSpotNearTruck(tr);
  if (!spot) {
    audio.sfx('deny');
    toast('Geen vrije ruimte om uit te stappen.', 'coral');
    return;
  }
  G.inTruck = false;
  body.classList.remove('driving');
  resetTouchDrive();
  tr.speed = 0;
  tr.braking = false;
  G.hero.x = spot[0];
  G.hero.y = spot[1];
  G.hero.angle = tr.angle;
  G.hero.vx = 0; G.hero.vy = 0; G.hero.moving = false;
  audio.sfx('enter');
  audio.setEngine(0, false);
  spawnDust(spot[0], spot[1], 0, 0);
  updateContextUI(true);
  updateHud();
  scheduleSave();
}

/* ------------------------------------------------------------------ */
/*  Player actions                                                     */
/* ------------------------------------------------------------------ */

function buildingDoor(b) {
  return { x: b.x + b.w / 2, y: b.y + b.h + buildingFront };
}

function getInteriorFor(b, level = 0) {
  const floorLevel = Math.max(0, Math.floor(level || 0));
  const cache = floorLevel > 0 ? upperInteriorCache : interiorCache;
  const key = floorLevel > 0 ? `${b.id}#${floorLevel}` : b.id;
  let I = cache.get(key);
  if (!I) {
    const midX = b.x + b.w / 2, midY = b.y + b.h / 2;
    const z = world && world.zoneAt ? world.zoneAt(midX, midY) : null;
    I = buildInterior(b, { zoneName: (z && z.name) || 'Zonnevallei', floor: floorLevel });
    for (const n of I.npcs) {
      n.angle = n.facing ?? PI / 2;
      n.talk = () => n.pages;
    }
    cache.set(key, I);
  }
  return I;
}

function enterBuilding(b) {
  if (G.inTruck || G.inside) return;
  if (VEHICLE_POINT_KINDS[b.kind]) { openVehiclesModal(VEHICLE_POINT_KINDS[b.kind]); return; }
  const I = getInteriorFor(b);
  G.inside = {
    buildingId: b.id,
    building: b,
    level: 0,
    floorDirection: 'up',
    interior: I,
    x: I.spawn.x, y: I.spawn.y,
    vx: 0, vy: 0,
    angle: -PI / 2,
    walkPhase: 0,
    moving: false,
    returnPos: { x: G.hero.x, y: G.hero.y, angle: G.hero.angle }
  };
  if (I.portal) {
    I.portal.direction = 'up';
    I.portal.label = I.portal.type === 'elevator' ? 'Lift naar boven' : 'Trap naar boven';
  }
  G.hero.vx = G.hero.vy = 0;
  G.hero.moving = false;
  body.classList.add('inside');
  $('zone-name').textContent = I.name;
  $('minimap-label').textContent = I.themeLabel;
  const deliveryRes = handleBuildingDelivery(b);
  if (!deliveryRes) {
    audio.sfx('enter');
    toast(`Binnen bij ${I.name} · ${I.themeLabel.toLowerCase()}`, 'teal');
  }
  G.ctx = null;
  updateDeliveryUI(true);
  updateContext();
}

function exitBuilding() {
  const s = G.inside;
  if (!s) return;
  const ret = s.returnPos;
  G.inside = null;
  body.classList.remove('inside');
  G.hero.x = ret.x; G.hero.y = ret.y; G.hero.angle = ret.angle;
  G.hero.vx = G.hero.vy = 0; G.hero.moving = false;
  G.actorX = G.hero.x; G.actorY = G.hero.y;
  const z = world.zoneAt ? world.zoneAt(G.actorX, G.actorY) : null;
  if (z) {
    G.zoneId = z.id;
    $('zone-name').textContent = z.name;
    $('minimap-label').textContent = z.name;
  }
  audio.sfx('click');
  updateContext();
}

function useFloorPortal() {
  const s = G.inside;
  if (!s) return;
  const b = s.building;
  const maxLevel = Math.max(0, Math.floor(Number(b.levels) || 2) - 1);
  if (maxLevel < 1) return;
  const currentLevel = Math.max(0, Math.floor(Number(s.level) || 0));
  let direction = s.floorDirection === 'down' ? 'down' : 'up';
  if (currentLevel <= 0) direction = 'up';
  else if (currentLevel >= maxLevel) direction = 'down';
  const nextLevel = currentLevel + (direction === 'down' ? -1 : 1);
  if (nextLevel === currentLevel) return;
  const I = getInteriorFor(b, nextLevel);
  s.level = nextLevel;
  s.floorDirection = nextLevel >= maxLevel ? 'down' : (nextLevel <= 0 ? 'up' : direction);
  s.interior = I;
  if (I.portal) {
    I.portal.direction = s.floorDirection;
    I.portal.label = I.portal.type === 'elevator'
      ? `Lift naar ${s.floorDirection === 'up' ? 'boven' : 'beneden'}`
      : `Trap naar ${s.floorDirection === 'up' ? 'boven' : 'beneden'}`;
  }
  if (I.portalStand) {
    s.x = I.portalStand.x; s.y = I.portalStand.y;
  } else {
    s.x = I.spawn.x; s.y = I.spawn.y;
  }
  s.vx = 0; s.vy = 0; s.moving = false; s.walkPhase = 0; s.angle = 0;
  $('zone-name').textContent = I.name;
  $('minimap-label').textContent = I.themeLabel;
  audio.sfx('click');
  const portal = I.portal;
  const kind = portal && portal.type === 'elevator' ? 'Lift' : 'Trap';
  toast(nextLevel ? `${kind} · ${I.floorLabel}` : 'Terug op de begane grond', 'teal');
  updateContext();
}

function updateInteriorFoot(dt, ix, iy) {
  const s = G.inside;
  if (!s) return;
  const I = s.interior;
  const speed = 154;
  const tvx = ix * speed, tvy = iy * speed;
  const k = 1 - Math.exp(-dt * 16);
  s.vx += (tvx - s.vx) * k;
  s.vy += (tvy - s.vy) * k;
  if (Math.abs(s.vx) < 1 && Math.abs(s.vy) < 1 && Math.abs(ix) + Math.abs(iy) < 0.01) { s.vx = 0; s.vy = 0; }
  const free = (x, y) => interiorFree(I, x, y, 11);
  const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt;
  if (free(nx, ny)) { s.x = nx; s.y = ny; }
  else if (free(nx, s.y) && Math.abs(s.vx) > 0.5) { s.x = nx; s.vy *= 0.4; }
  else if (free(s.x, ny) && Math.abs(s.vy) > 0.5) { s.y = ny; s.vx *= 0.4; }
  else { s.vx *= 0.2; s.vy *= 0.2; }
  const sp = Math.hypot(s.vx, s.vy);
  s.moving = sp > 14;
  if (sp > 12) {
    const want = Math.atan2(s.vy, s.vx);
    s.angle = angleLerp(s.angle, want, 1 - Math.exp(-dt * 15));
    s.walkPhase += dt * (6.5 + sp * 0.048);
  } else {
    s.walkPhase = 0;
  }
}

function doAction() {
  if (G.state !== 'playing' || G.modalOpen) return;
  if (G.dialogue) { advanceDialogue(); return; }
  const c = G.ctx;
  if (!c) return;
  if (c.type === 'npc') {
    const n = c.npc;
    const actor = G.inside || G.hero;
    n.angle = Math.atan2(actor.y - n.y, actor.x - n.x);
    const pages = deliveryNpcPages() || (typeof n.talk === 'function' ? n.talk(G) : null) || n.pages || ['...'];
    openDialogue(n.name, n.role, pages, initialFor(n.name));
  } else if (c.type === 'sign') {
    openDialogue(c.sign.title, 'Bord', [c.sign.text], 'i');
  } else if (c.type === 'truck') {
    enterTruck();
  } else if (c.type === 'exit') {
    exitTruck();
  } else if (c.type === 'fuel') {
    if (c.truckNear) {
      refuelTruckStation(c.station);
    } else {
      const st = c.station;
      openDialogue(st.name, 'Tankstation', [
        `Welkom bij ${st.name} van ${st.brand}.`,
        `Parkeer je voertuig naast de pomp en tank bij via de pomp of de ${st.kioskName}. De tank is daarna weer vol.`
      ], 'T');
    }
  } else if (c.type === 'vehiclePoint') {
    openVehiclesModal(G.modalOpen ? G.vehicleModal.tab : c.pointKind);
  } else if (c.type === 'building') {
    if (VEHICLE_POINT_KINDS[c.building.kind]) openVehiclesModal(VEHICLE_POINT_KINDS[c.building.kind]);
    else enterBuilding(c.building);
  } else if (c.type === 'exitBuilding') {
    exitBuilding();
  } else if (c.type === 'floorChange') {
    useFloorPortal();
  }
}

function horn() {
  if (G.state !== 'playing' || G.modalOpen || G.inside) return;
  if (G.hornCooldown > 0) return;
  G.hornCooldown = 0.45;
  audio.init();
  audio.sfx('horn');
  if (G.inTruck) {
    const tr = G.truck;
    addFloatText(tr.x + Math.cos(tr.angle) * 42, tr.y + Math.sin(tr.angle) * 42 - 26, 'TOET!', '#fff6dc');
    spawnDust(tr.x + Math.cos(tr.angle) * 48, tr.y + Math.sin(tr.angle) * 48, Math.cos(tr.angle) * 30, Math.sin(tr.angle) * 30, '240,238,228');
  } else {
    addFloatText(G.hero.x, G.hero.y - 34, 'Toet!', '#fff6dc');
  }
}

/* ------------------------------------------------------------------ */
/*  Environment (day / night)                                          */
/* ------------------------------------------------------------------ */

function computeEnv() {
  const mins = ((G.clock % 1440) + 1440) % 1440;
  const sun = -Math.cos(TAU * mins / 1440);
  const day = smoothstep(-0.22, 0.2, sun);
  const night = 1 - day;
  const dusk = clamp(1 - Math.abs(sun) / 0.4, 0, 1);
  return { mins, sun, day, night, dusk };
}

/* ------------------------------------------------------------------ */
/*  Collision helpers                                                  */
/* ------------------------------------------------------------------ */

function footFree(x, y) {
  if (!insideWorld(x, y, 14)) return false;
  if (circleTouchesWater(floor, x, y, 10)) return false;
  if (circleHitsSolid(world, x, y, 10)) return false;
  const { hl, hw } = truckHalfDims(G.truck);
  if (obbDist(x, y, G.truck.x, G.truck.y, G.truck.angle, hl, hw) <= 11.5) return false;
  if (G.trailer) {
    const td = truckHalfDims(G.trailer);
    if (obbDist(x, y, G.trailer.x, G.trailer.y, G.trailer.angle, td.hl, td.hw) <= 10.5) return false;
  }
  return true;
}

function truckFits(x, y, angle, vehicle = G.truck) {
  const hl = (vehicle && vehicle.len) || 46;
  const hw = (vehicle && vehicle.wid) || 21;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const r = Math.max(7, Math.min(21, hw * 0.88));
  const offsets = [-hl * 0.72, -hl * 0.3, 0, hl * 0.3, hl * 0.72];
  for (const off of offsets) {
    const px = x + cos * off, py = y + sin * off;
    if (!insideWorld(px, py, r + 3)) return false;
    if (circleHitsSolid(world, px, py, r)) return false;
    if (circleTouchesWater(floor, px, py, r)) return false;
  }
  return true;
}

function trailerFits(x, y, angle, trailer) {
  const tl = trailer.len || 40;
  const tw = trailer.wid || 20;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const r = Math.max(8, Math.min(22, tw * 0.88));
  for (const off of [-tl * 0.7, -tl * 0.25, tl * 0.25, tl * 0.7]) {
    const px = x + cos * off, py = y + sin * off;
    if (!insideWorld(px, py, r + 2)) return false;
    if (circleHitsSolid(world, px, py, r)) return false;
    if (circleTouchesWater(floor, px, py, r)) return false;
  }
  return true;
}

/* ------------------------------------------------------------------ */
/*  Movement                                                           */
/* ------------------------------------------------------------------ */

function updateFoot(dt, ix, iy) {
  const h = G.hero;
  const speed = 162;
  const tvx = ix * speed, tvy = iy * speed;
  const k = 1 - Math.exp(-dt * 16);
  h.vx += (tvx - h.vx) * k;
  h.vy += (tvy - h.vy) * k;
  if (Math.abs(h.vx) < 1 && Math.abs(h.vy) < 1 && Math.abs(ix) + Math.abs(iy) < 0.01) { h.vx = 0; h.vy = 0; }
  const nx = h.x + h.vx * dt, ny = h.y + h.vy * dt;
  if (footFree(nx, ny)) { h.x = nx; h.y = ny; }
  else if (footFree(nx, h.y) && Math.abs(h.vx) > 0.5) { h.x = nx; h.vy *= 0.4; }
  else if (footFree(h.x, ny) && Math.abs(h.vy) > 0.5) { h.y = ny; h.vx *= 0.4; }
  else { h.vx *= 0.2; h.vy *= 0.2; }
  const sp = Math.hypot(h.vx, h.vy);
  h.moving = sp > 14;
  if (sp > 12) {
    const want = Math.atan2(h.vy, h.vx);
    h.angle = angleLerp(h.angle, want, 1 - Math.exp(-dt * 15));
    h.walkPhase += dt * (6.5 + sp * 0.048);
  } else {
    h.walkPhase = 0;
  }
  G.actorX = h.x;
  G.actorY = h.y;
}

function updateTrailerPhysics(dt) {
  const tl = G.trailer;
  if (!tl || tl.hitchedTo !== G.truck.uid) return;
  const tr = G.truck;
  const hl = tr.len || 46;
  const thl = tl.len || 40;
  const thw = tl.wid || 20;
  const hx = tr.x - Math.cos(tr.angle) * (hl + 6);
  const hy = tr.y - Math.sin(tr.angle) * (hl + 6);
  // Het draaipunt van de trailer (de as) blijft zoveel mogelijk staan; de dissel
  // trekt de trailer mee achter de trekhaak. Zo ontstaat realistisch naloopgedrag.
  const axleX = tl.x - Math.cos(tl.angle) * thl * 0.35;
  const axleY = tl.y - Math.sin(tl.angle) * thl * 0.35;
  let want = Math.atan2(hy - axleY, hx - axleX);
  if (!Number.isFinite(want)) want = tr.angle;
  let diff = wrapAngle(want - tr.angle);
  const maxSwivel = 1.22;
  if (diff > maxSwivel) diff = maxSwivel;
  if (diff < -maxSwivel) diff = -maxSwivel;
  const targetAngle = tr.angle + diff;
  const k = 1 - Math.exp(-dt * 16);
  const newAngle = wrapAngle(tl.angle + wrapAngle(targetAngle - tl.angle) * k);
  const ncx = hx - Math.cos(newAngle) * thl * 0.82;
  const ncy = hy - Math.sin(newAngle) * thl * 0.82;
  const speed = Math.abs(tr.speed);
  if (speed < 8 || trailerFits(ncx, ncy, newAngle, tl)) {
    tl.angle = newAngle;
    tl.x = ncx;
    tl.y = ncy;
  } else {
    // Trailer loopt vast tegen een rand of gebouw: rem de combinatie af.
    tr.speed *= Math.max(0.55, 1 - dt * 7);
    G.shake = Math.max(G.shake, clamp(speed / 900, 0.08, 0.28));
    if (speed > 70 && Math.random() < dt * 12) {
      spawnDust(ncx - Math.cos(newAngle) * thl * 0.8, ncy - Math.sin(newAngle) * thl * 0.8, 0, 0, '206,194,168');
    }
  }
  tl.speed = tr.speed * 0.97;
  tl.braking = tr.braking;
  tl.steer = tr.steer * 0.4;
  tl.rpm = 0;
}

function updateTruck(dt, throttle, steer) {
  const tr = G.truck;
  const stats = activeStats();
  const model = stats.model;
  const fuelCap = getFuelCapacity(model);
  if (fuelCap > 0 && !Number.isFinite(tr.fuel)) tr.fuel = fuelCap;
  const fuelLeft = fuelCap > 0 ? Math.max(0, tr.fuel) : Infinity;
  const hasFuel = fuelLeft > 0;
  if (!hasFuel && Math.abs(throttle) > 0.1 && !tr._fuelEmptyWarn) {
    tr._fuelEmptyWarn = true;
    audio.sfx('deny');
    toast(`⛽ De tank van ${model.name} is leeg! Tank bij een pomp of tankwinkel.`, 'coral');
  }
  // Zonder brandstof kan de motor niet aanduwen; remmen blijft wel werken.
  const cmdThrottle = hasFuel ? throttle : (tr.speed > 2 && throttle < -0.04 ? throttle : 0);
  const oldX = tr.x, oldY = tr.y;
  const onPaved = floor.sample(tr.x, tr.y).paved;
  const offroad = stats.offroad ?? 0.5;
  const maxF = stats.topSpeedPx * (onPaved ? 1 : clamp(0.56 + offroad * 0.42, 0.58, 0.94));
  const reverseRatio = model.reverse ?? 0.34;
  const maxR = Math.max(28, maxF * reverseRatio);
  const accel = stats.accel * (onPaved ? 1.75 : 1.38);
  const brake = stats.brake * (onPaved ? 1.12 : 0.95);
  const drag = onPaved ? (36 + stats.mass * 0.0024) : (92 + stats.mass * 0.008);
  const shiftLock = tr.shifting > 0;
  if (tr.shifting > 0) tr.shifting = Math.max(0, tr.shifting - dt);
  tr.steer = steer;
  tr.handbrake = false;

  if (cmdThrottle > 0.04) {
    if (tr.speed < -2) tr.speed = Math.min(0, tr.speed + brake * cmdThrottle * dt);
    else if (!shiftLock) tr.speed = Math.min(maxF, tr.speed + accel * cmdThrottle * dt * (1 - 0.44 * clamp(tr.speed / maxF, 0, 1)));
  } else if (cmdThrottle < -0.04) {
    if (tr.speed > 2) tr.speed = Math.max(0, tr.speed + brake * cmdThrottle * dt);
    else tr.speed = Math.max(-maxR, tr.speed + accel * 0.74 * cmdThrottle * dt);
  } else {
    const d = drag * dt;
    if (Math.abs(tr.speed) <= d) tr.speed = 0;
    else tr.speed -= Math.sign(tr.speed) * d;
  }
  if (tr.speed > maxF) tr.speed = Math.max(maxF, tr.speed - brake * dt);
  if (tr.speed < -maxR) tr.speed = Math.min(-maxR, tr.speed + brake * dt);

  tr.throttle = cmdThrottle;
  tr.braking = (cmdThrottle < -0.05 && tr.speed > 4) || (Math.abs(cmdThrottle) <= 0.05 && Math.abs(tr.speed) > 12) || (cmdThrottle > 0.05 && tr.speed < -4);
  tr.hardBrake = tr.braking && Math.abs(tr.speed) > maxF * 0.45;

  // Transmissie & toeren voor HUD en geluid.
  const absSpeed = Math.abs(tr.speed);
  const speedRatio = clamp(absSpeed / Math.max(1, stats.topSpeedPx), 0, 1);
  const gears = Math.max(1, stats.gears || 1);
  let gear = 0;
  if (tr.speed < -3) gear = -1;
  else if (absSpeed > 3) gear = gears <= 1 ? 1 : clamp(Math.floor(speedRatio * gears) + 1, 1, gears);
  const prevGear = tr.gear || 0;
  if (gear > 0 && prevGear > 0 && gear > prevGear && tr.shifting <= 0) {
    tr.shifting = stats.model.shiftTime || 0.18;
    audio.sfx('shift');
    if (stats.exhaust.crackle > 0.3 && cmdThrottle < 0.25 && stats.exhaust.crackle > Math.random() * 0.55) {
      audio.sfx('backfire');
    }
  }
  tr.gear = gear;
  const gearFrac = gears > 1 && gear > 0 ? clamp(speedRatio * gears - (gear - 1), 0, 1) : speedRatio;
  const idle = stats.model.idleRpm || 0;
  const red = Math.max(idle + 300, stats.model.redlineRpm || 6000);
  const revRatio = gears > 1 ? clamp(gearFrac * 0.84 + speedRatio * 0.16, 0, 1) : speedRatio;
  const targetRpm = red > 0 ? idle + (red - idle) * clamp(revRatio * (cmdThrottle > 0.04 ? 1 : 0.72) + (cmdThrottle > 0.04 ? 0.12 : 0), 0, 1) : 0;
  tr.rpm += (targetRpm - tr.rpm) * (1 - Math.exp(-dt * 9));
  tr.gearRatio = speedRatio;

  const sp = absSpeed;
  if (Math.abs(steer) > 0.03 && sp > 3) {
    const grip = clamp(sp / (68 + stats.grip * 34), 0, 1);
    const hiDamp = 1 - 0.28 * clamp((sp - 110) / Math.max(20, maxF - 110), 0, 1);
    const gripFactor = clamp(0.72 + stats.grip * 0.34, 0.75, 1.12);
    const turn = stats.turn * gripFactor * Math.pow(grip, 0.68) * hiDamp * Math.sign(tr.speed) * (onPaved ? 1 : 0.86);
    const newAngle = tr.angle + steer * turn * dt;
    if (truckFits(tr.x, tr.y, newAngle)) tr.angle = newAngle;
    else tr.speed *= 0.94;
    tr.skid = clamp((sp / Math.max(1, maxF)) * (stats.grip < 0.8 ? 0.6 : 0.25), 0, 1);
  } else {
    tr.skid *= Math.max(0, 1 - dt * 6);
  }

  const step = tr.speed * dt;
  if (step !== 0) {
    const nx = tr.x + Math.cos(tr.angle) * step;
    const ny = tr.y + Math.sin(tr.angle) * step;
    if (truckFits(nx, ny, tr.angle)) {
      tr.x = nx; tr.y = ny;
    } else {
      const impact = Math.abs(tr.speed);
      if (impact > 60) {
        G.shake = Math.max(G.shake, clamp(impact / 520, 0.16, 0.5));
        audio.sfx('thud');
        const dir = Math.sign(tr.speed);
        for (let i = 0; i < 5; i++) {
          spawnDust(tr.x + Math.cos(tr.angle) * dir * 40, tr.y + Math.sin(tr.angle) * dir * 40,
            -Math.cos(tr.angle) * dir * 26, -Math.sin(tr.angle) * dir * 26, '214,204,178');
        }
      }
      tr.speed = -tr.speed * 0.28;
      if (Math.abs(tr.speed) < 14) tr.speed = 0;
    }
  }
  // Rollen op onverhard terrein voor lichte voertuigen.
  if (!onPaved && sp > 40 && Math.random() < dt * (model.category === 'scooter' || model.category === 'motor' ? 20 : 9)) {
    spawnDust(tr.x - Math.cos(tr.angle) * (tr.len || 40) * 0.7, tr.y - Math.sin(tr.angle) * (tr.len || 40) * 0.7,
      -Math.cos(tr.angle) * 16, -Math.sin(tr.angle) * 16, '196,178,140');
  }
  // Brandstofverbruik op basis van werkelijk afgelegde afstand, met extra
  // verbruik bij gas geven, onverhard rijden en een aangekoppelde trailer.
  if (fuelCap > 0) {
    const moved = Math.hypot(tr.x - oldX, tr.y - oldY);
    if (moved > 0.001 && tr.fuel > 0) {
      const km = moved * 0.24 / 3600;
      const base = km * getFuelPer100Km(model) * 55 / 100;
      const throttleFactor = 0.58 + 0.62 * clamp(Math.max(0, cmdThrottle), 0, 1);
      const offroadFactor = onPaved ? 1 : 1.45;
      const trailerFactor = hitchedTrailer() ? 1.4 : 1;
      tr.fuel = Math.max(0, tr.fuel - base * throttleFactor * offroadFactor * trailerFactor);
    }
    const frac = tr.fuel / fuelCap;
    if (frac > 0.25) delete tr._fuelLowWarn;
    if (tr.fuel <= 0) {
      if (!tr._fuelEmptyWarn) {
        tr._fuelEmptyWarn = true;
        audio.sfx('deny');
        toast(`⛽ Tank leeg! ${model.name} staat stil. Tank bij een pomp of tankwinkel.`, 'coral');
      }
    } else if (frac <= 0.2 && !tr._fuelLowWarn) {
      tr._fuelLowWarn = true;
      audio.sfx('deny');
      toast(`⛽ Brandstof laag (${Math.round(frac * 100)}%). Zoek een tankstation op de kaart.`, 'coral');
    }
  }
  updateTrailerPhysics(dt);
  G.actorX = tr.x;
  G.actorY = tr.y;
}

function checkTrafficCollision(dt) {
  if (G.crashCd > 0) G.crashCd = Math.max(0, G.crashCd - dt);
  if (!G.inTruck || !traffic) return;
  const tr = G.truck;
  const { hl, hw } = truckHalfDims(tr);
  const crashR = Math.max(24, Math.min(46, (hl + hw) * 0.62));
  const bodies = [{ x: tr.x, y: tr.y, r: crashR }];
  if (G.trailer) {
    const td = truckHalfDims(G.trailer);
    bodies.push({ x: G.trailer.x, y: G.trailer.y, r: Math.max(24, Math.min(46, (td.hl + td.hw) * 0.62)) });
  }
  for (const v of traffic.vehicles) {
    if (Math.abs(v.x - tr.x) > 140 || Math.abs(v.y - tr.y) > 140) continue;
    let hitBody = null;
    for (const body of bodies) {
      if (Math.hypot(v.x - body.x, v.y - body.y) < body.r + 6) { hitBody = body; break; }
    }
    if (hitBody && G.crashCd <= 0 && Math.abs(tr.speed) > 40) {
      G.crashCd = 0.7;
      tr.speed = -tr.speed * 0.34;
      G.shake = Math.max(G.shake, 0.42);
      audio.sfx('thud');
      spawnSparkles((hitBody.x + v.x) / 2, (hitBody.y + v.y) / 2, 9, '#ffe3a8');
      addFloatText(hitBody.x, hitBody.y - 42, 'Bots!', '#ffdcc2');
      break;
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Context & zone                                                     */
/* ------------------------------------------------------------------ */

function computeContext() {
  if (G.modalOpen || G.dialogue || G.state !== 'playing') return null;
  if (G.inside) {
    const s = G.inside, I = s.interior;
    let best = null;
    for (const n of I.npcs) {
      const range = 66;
      const d = Math.hypot(s.x - n.x, s.y - n.y);
      if (d < range) {
        const score = d / range - 0.05;
        if (!best || score < best.score) best = { type: 'npc', npc: n, score, text: `Praat met ${n.name}`, label: 'Praat', sub: 'Praten' };
      }
    }
    if (I.portal) {
      const range = 78;
      const dPortal = Math.hypot(s.x - I.portal.x, s.y - I.portal.y);
      if (dPortal < range) {
        const score = dPortal / range - 0.04;
        const kind = I.portal.type === 'elevator' ? 'Lift' : 'Trap';
        if (!best || score < best.score) {
          best = { type: 'floorChange', portal: I.portal, score, text: I.portal.label, label: kind, sub: I.portal.label };
        }
      }
    }
    if (I.exitEnabled !== false) {
      const dExit = Math.hypot(s.x - I.exitPoint.x, s.y - I.exitPoint.y);
      if (dExit < 36) {
        const score = dExit / 36;
        if (!best || score < best.score) best = { type: 'exitBuilding', score, text: 'Naar buiten', label: 'Uit', sub: 'Uitstappen' };
      }
    }
    return best;
  }
  if (G.inTruck) {
    return { type: 'exit', text: 'Stap uit de truck', label: 'Stap uit', sub: 'Uitstappen' };
  }
  const h = G.hero;
  let best = null;
  for (const n of world.npcs) {
    const range = 70 + (n.scale || 1) * 4;
    const d = Math.hypot(h.x - n.x, h.y - n.y);
    if (d < range) {
      const score = d / range - 0.05;
      if (!best || score < best.score) best = { type: 'npc', npc: n, score, text: `Praat met ${n.name}`, label: 'Praat', sub: 'Praten' };
    }
  }
  for (const s of world.signs) {
    const d = Math.hypot(h.x - s.x, h.y - s.y);
    if (d < 62) {
      const score = d / 62 + 0.03;
      if (!best || score < best.score) best = { type: 'sign', sign: s, score, text: 'Lees het bord', label: 'Lees', sub: 'Lezen' };
    }
  }
  const dims = truckHalfDims(G.truck);
  const dTruck = obbDist(h.x, h.y, G.truck.x, G.truck.y, G.truck.angle, dims.hl, dims.hw);
  if (dTruck < 48) {
    const score = 0.3 + Math.max(0, dTruck) / 190;
    const model = getModel(G.truck.modelId);
    if (!best || score < best.score) best = { type: 'truck', score, text: `Stap in · ${model.name}`, label: 'Instap', sub: 'Instappen' };
  }
  const stationHit = findNearestStationService(world.stations || [], h.x, h.y, G.truck);
  if (stationHit) {
    const st = stationHit.station;
    const truckNear = stationHit.truckNear;
    const cap = getFuelCapacity(G.truck);
    const fuelVal = Number.isFinite(G.truck.fuel) ? G.truck.fuel : cap;
    const need = cap > 0 && fuelVal < cap - 0.05;
    const dPump = Math.hypot(h.x - st.pump.x, h.y - st.pump.y);
    const dDoor = Math.hypot(h.x - st.kiosk.doorX, h.y - st.kiosk.doorY);
    const nearPump = dPump <= dDoor;
    const score = stationHit.distance / 72 + (truckNear && need ? -0.35 : 0.12);
    if (!best || score < best.score) {
      const canFuel = truckNear && need;
      best = {
        type: 'fuel', station: st, truckNear, need, nearPump, score,
        anchorX: nearPump ? st.pump.x : st.kiosk.doorX,
        anchorY: nearPump ? st.pump.y : st.kiosk.doorY,
        text: canFuel ? `Tank bijvullen · ${st.name}` : (truckNear ? `Tank vol · ${st.name}` : st.name),
        label: canFuel ? 'Tanken' : 'Info',
        sub: canFuel ? 'Tanken' : 'Bekijken'
      };
    }
  }
  const activeTarget = deliveries && deliveries.activeRoute ? getActiveTarget(deliveries) : null;
  for (const b of world.buildings) {
    if (h.x < b.x - 30 || h.x > b.x + b.w + 30 || h.y < b.y - 30 || h.y > b.baseY + 96) continue;
    const door = buildingDoor(b);
    const d = Math.hypot(h.x - door.x, h.y - door.y);
    const range = 58;
    if (d < range) {
      const isTarget = activeTarget && activeTarget.buildingId === b.id;
      const pointKind = VEHICLE_POINT_KINDS[b.kind];
      const score = d / range + (isTarget ? -0.45 : 0.14);
      if (!best || score < best.score) {
        if (!isTarget && pointKind) {
          const info = VEHICLE_POINT_LABELS[pointKind];
          best = { type: 'vehiclePoint', pointKind, building: b, score, text: `${info.text} · ${b.name}`, label: info.label, sub: info.sub };
        } else if (isTarget) {
          const pickup = activeTarget.kind === 'pickup';
          best = {
            type: 'building', building: b, score,
            text: pickup ? `Laad in · ${b.name}` : `Lever af · ${b.name}`,
            label: pickup ? 'Laad in' : 'Lever',
            sub: pickup ? 'Laden' : 'Bezorgen'
          };
        } else {
          best = { type: 'building', building: b, score, text: `Naar binnen · ${b.name}`, label: 'Binnen', sub: 'Binnen' };
        }
      }
    }
  }
  return best;
}

function updateContext() {
  G.ctx = computeContext();
  updateContextUI(false);
  if (G.inside) {
    const s = G.inside;
    for (const n of s.interior.npcs) {
      const dx = s.x - n.x, dy = s.y - n.y;
      if (dx * dx + dy * dy < 135 * 135) {
        n.angle = angleLerp(n.angle, Math.atan2(dy, dx), 0.12);
      } else {
        n.angle = angleLerp(n.angle, n.facing, 0.04);
      }
    }
    return;
  }
  // make nearby NPCs look at the player
  if (!G.inTruck) {
    const h = G.hero;
    for (const n of world.npcs) {
      const dx = h.x - n.x, dy = h.y - n.y;
      if (dx * dx + dy * dy < 135 * 135) {
        n.angle = angleLerp(n.angle, Math.atan2(dy, dx), 0.12);
      } else {
        n.angle = angleLerp(n.angle, n.facing, 0.04);
      }
    }
  } else {
    for (const n of world.npcs) n.angle = angleLerp(n.angle, n.facing, 0.04);
  }
}

function updateContextUI(force) {
  if (G.state === 'title') return;
  const c = G.modalOpen ? null : (G.dialogue ? null : G.ctx);
  const hint = $('context-hint'), keyEl = $('context-key'), textEl = $('context-text');
  const labelEl = $('btn-action-label'), subEl = $('btn-action-sub');
  const hc = G.hudCache;
  const usePad = isHandheldLayout || padState.connected;
  let key = '', text = '', label = 'Actie', sub = '', off = !c;
  if (G.dialogue) {
    key = ''; text = ''; label = 'Verder'; sub = usePad ? 'A' : (isTouchLayout ? 'Praten' : 'E'); off = true;
  } else if (c) {
    key = (isTouchLayout || usePad) ? 'A' : 'E';
    text = c.text;
    label = c.label;
    sub = isTouchLayout ? c.sub : (usePad ? 'A' : 'E');
  } else {
    sub = isTouchLayout ? '' : (usePad ? 'A' : 'E');
  }
  if (force || hc.ctxKey !== key) { hc.ctxKey = key; keyEl.textContent = key || 'E'; }
  if (force || hc.ctxText !== text) { hc.ctxText = text; textEl.textContent = text; }
  if (force || hc.ctxOff !== off) { hc.ctxOff = off; hint.classList.toggle('off', off); }
  if (force || hc.ctxLabel !== label) { hc.ctxLabel = label; labelEl.textContent = label; }
  if (force || hc.ctxSub !== sub) { hc.ctxSub = sub; subEl.textContent = sub; }
}

function updateZone(force = false) {
  const z = world && world.zoneAt ? world.zoneAt(G.actorX, G.actorY) : { id: 'valley', name: 'Zonnevallei' };
  if (!force && z.id === G.zoneId) return;
  G.zoneId = z.id;
  $('zone-name').textContent = z.name;
  $('minimap-label').textContent = z.name;
  if (G.state === 'playing') {
    if (force) setTimeout(() => { if (G.state === 'playing') showZoneBanner(z.name); }, 600);
    else showZoneBanner(z.name);
  }
}

/* ------------------------------------------------------------------ */
/*  HUD                                                                */
/* ------------------------------------------------------------------ */

function updateHud() {
  const hc = G.hudCache;

  const timeStr = formatTime(G.clock);
  if (hc.timeStr !== timeStr) { hc.timeStr = timeStr; $('clock-time').textContent = timeStr; }
  const icon = G.env.night > 0.55 ? '🌙' : (G.env.dusk > 0.32 ? '🌅' : '☀');
  if (hc.clockIcon !== icon) { hc.clockIcon = icon; $('clock-icon').textContent = icon; }

  // vehicle meter
  if (G.inTruck) {
    const tr = G.truck;
    const st = activeStats();
    const kmh = Math.round(Math.abs(tr.speed) * 0.24);
    const driveGear = tr.gear > 0 ? String(tr.gear) : ((tr.speed || 0) > 20 ? 'D' : (tr.speed < -4 ? 'R' : 'P'));
    const gear = tr.speed < -4 ? 'R' : (Math.abs(tr.speed) < 4 ? 'P' : (st.gears <= 1 ? 'D' : driveGear));
    const maxPx = Math.max(1, st.topSpeedPx);
    const fill = Math.round(clamp(Math.abs(tr.speed) / (tr.speed >= 0 ? maxPx : maxPx * (st.model.reverse || 0.34)), 0, 1) * 100);
    if (hc.gear !== gear) { hc.gear = gear; $('drive-gear').textContent = gear; }
    if (hc.kmh !== kmh) { hc.kmh = kmh; $('drive-speed').textContent = `${kmh} km/u`; }
    if (hc.fill !== fill) { hc.fill = fill; $('drive-meter-fill').style.width = fill + '%'; }
    const fuel = activeFuel();
    const fuelPct = Math.round(fuel.frac * 100);
    const fuelText = fuel.cap > 0 ? `${fuelPct}%` : '—';
    const fuelState = fuel.cap <= 0 ? 'none' : (fuel.frac <= 0.08 ? 'critical' : (fuel.frac <= 0.2 ? 'low' : 'ok'));
    if (hc.fuelText !== fuelText) {
      hc.fuelText = fuelText;
      $('drive-fuel-text').textContent = fuelText;
    }
    if (hc.fuelFill !== fuelPct) {
      hc.fuelFill = fuelPct;
      $('drive-fuel-fill').style.width = fuelPct + '%';
      const row = $('drive-fuel-row');
      if (row) row.setAttribute('aria-label', `Brandstof ${fuel.value.toFixed(0)} van ${fuel.cap.toFixed(0)} liter`);
    }
    if (hc.fuelState !== fuelState) {
      hc.fuelState = fuelState;
      const dm = $('drive-meter');
      if (dm) {
        dm.classList.toggle('low-fuel', fuelState === 'low' || fuelState === 'critical');
        dm.classList.toggle('critical-fuel', fuelState === 'critical');
      }
    }
  }
  updateDeliveryUI(false);
}

/* ------------------------------------------------------------------ */
/*  Animals & ambient effects                                          */
/* ------------------------------------------------------------------ */

function updateAnimals(dt) {
  for (const a of world.animals) {
    if (a.type !== 'chicken') continue;
    a.timer -= dt;
    if (a.timer <= 0 || a.tx === undefined) {
      a.timer = randRange(2.0, 5.2);
      a.tx = a.homeX + randRange(-44, 44);
      a.ty = a.homeY + randRange(-36, 36);
    }
    const dx = a.tx - a.x, dy = a.ty - a.y;
    const d = Math.hypot(dx, dy);
    if (d > 3) {
      const sp = 24;
      a.x += (dx / d) * sp * dt;
      a.y += (dy / d) * sp * dt;
      a.angle = Math.atan2(dy, dx);
    }
  }
}

function updateEffects(dt, throttle = 0) {
  if (!G.fx) G.fx = { petal: 0, smoke: 0, firefly: 0, exhaust: 0 };
  const fx = G.fx;
  const env = G.env;
  const wPx = view.x1 - view.x0, hPx = view.y1 - view.y0;

  // drifting blossom petals
  fx.petal -= dt;
  const petalTarget = clamp(Math.round((wPx * hPx) / 62000), 10, 46);
  let petalCount = 0;
  for (const p of G.particles) if (p.type === 'petal') petalCount++;
  if (fx.petal <= 0 && petalCount < petalTarget) {
    fx.petal = 0.1;
    spawnPetal();
  }

  // chimney smoke
  fx.smoke -= dt;
  if (fx.smoke <= 0) {
    fx.smoke = 0.3;
    for (const b of world.buildings) {
      if (!b.smoke) continue;
      if (!inView(b.smoke[0], b.smoke[1], 80)) continue;
      spawnSmoke(b.smoke[0], b.smoke[1], { size: randRange(3.6, 5.2), grow: 6.5, life: randRange(2.6, 3.8), alpha: 0.34 });
    }
  }

  // fireflies at night
  if (env.night > 0.4) {
    fx.firefly -= dt;
    let flyCount = 0;
    for (const p of G.particles) if (p.type === 'firefly') flyCount++;
    if (fx.firefly <= 0 && flyCount < 16) {
      fx.firefly = 0.35;
      spawnFirefly();
    }
  } else {
    fx.firefly = 0.2;
  }

  // truck exhaust & off-road dust (voertuigafhankelijk)
  if (G.state === 'playing' && G.inTruck) {
    const tr = G.truck;
    const st = activeStats();
    const model = st.model;
    const sp = Math.abs(tr.speed);
    const sr = clamp(sp / Math.max(1, st.topSpeedPx), 0, 1);
    const hl = tr.len || 46;
    fx.exhaust -= dt;
    if (fx.exhaust <= 0) {
      fx.exhaust = 0.09 + (1 - sr) * 0.2 + (model.category === 'scooter' ? 0.08 : 0);
      if (sp > 3 || Math.abs(throttle) > 0.1) {
        const rx = tr.x - Math.cos(tr.angle) * (hl + 2), ry = tr.y - Math.sin(tr.angle) * (hl + 2);
        spawnSmoke(rx, ry + 6, {
          size: 2.6 + sr * 1.6 + (st.exhaust.volume - 1) * 1.2, grow: 7, life: 0.55 + sr * 0.25, alpha: 0.18 + (st.exhaust.crackle * 0.08),
          color: model.engineType && model.engineType.startsWith('diesel') ? '72,74,76' : '228,226,220',
          vx: -Math.cos(tr.angle) * 12, vy: -Math.sin(tr.angle) * 12 - 5
        });
      }
    }
    if (sp > 70 && !floor.sample(tr.x, tr.y).paved) {
      if (Math.random() < dt * 30) {
        spawnDust(tr.x - Math.cos(tr.angle) * hl * 0.75, tr.y - Math.sin(tr.angle) * hl * 0.75,
          -Math.cos(tr.angle) * 22, -Math.sin(tr.angle) * 22, '198,180,140');
      }
    }
    if (tr.braking && sp > 60 && Math.random() < dt * 18) {
      spawnDust(tr.x + Math.cos(tr.angle) * Math.sign(tr.speed) * hl * 0.78, tr.y + Math.sin(tr.angle) * Math.sign(tr.speed) * hl * 0.78, 0, 0, '220,216,206');
    }
    if (G.trailer && tr.braking && Math.random() < dt * 10) {
      const tl = G.trailer;
      spawnDust(tl.x - Math.cos(tl.angle) * (tl.len || 40) * 0.6, tl.y - Math.sin(tl.angle) * (tl.len || 40) * 0.6, 0, 0, '214,208,194');
    }
  }

  // audio engine loop met voertuigprofiel (toeren, cilinders, uitlaat)
  G.engineTimer -= dt;
  if (G.engineTimer <= 0) {
    G.engineTimer = 0.05;
    const active = G.state === 'playing' && G.inTruck && !G.modalOpen;
    const st = activeStats();
    const tr = G.truck;
    const idle = st.model.idleRpm || 0;
    const red = Math.max(idle + 300, st.model.redlineRpm || 6000);
    const rpmRatio = red > 0 ? clamp((tr.rpm - idle) / (red - idle), 0, 1) : clamp(Math.abs(tr.speed) / Math.max(1, st.topSpeedPx), 0, 1);
    audio.setEngineState(active ? rpmRatio : 0, clamp(Math.abs(tr.throttle || 0), 0, 1), active);
  }
}

/* ------------------------------------------------------------------ */
/*  Minimap                                                            */
/* ------------------------------------------------------------------ */

function buildMinimapBg() {
  // One crisp drawn map reused by both the HUD minimap and the enlarged map.
  // Hoge resolutie zodat de grotere kaartweergave en diepe zoom scherp blijven.
  const c = document.createElement('canvas');
  c.width = 1600; c.height = Math.round(1600 * WORLD_H / WORLD_W);
  const g = c.getContext('2d');
  g.scale(c.width / WORLD_W, c.height / WORLD_H);

  g.fillStyle = '#9bc78b';
  g.fillRect(0, 0, WORLD_W, WORLD_H);
  // Regional colour washes (anchors use base-valley coordinates, scaled by S).
  const wash = (x, y, rx, ry, col) => {
    g.fillStyle = col;
    g.beginPath(); g.ellipse(x * S, y * S, rx * S, ry * S, 0, 0, TAU); g.fill();
  };
  wash(300, 620, 580, 760, 'rgba(66,116,80,.42)');       // Eikenwoud
  wash(1150, 250, 560, 380, 'rgba(148,170,102,.36)');    // heuvels
  wash(1100, 1750, 520, 470, 'rgba(246,220,126,.3)');    // zonneweide
  wash(2250, 1700, 760, 560, 'rgba(238,176,196,.34)');   // kersenpark
  wash(4420, 2500, 420, 800, 'rgba(244,226,186,.34)');   // strand
  wash(2300, 2680, 620, 360, 'rgba(116,182,202,.16)');   // spiegelmeer
  wash(750, 4070, 760, 480, 'rgba(246,212,132,.28)');     // Bollenvallei
  wash(2250, 3980, 790, 470, 'rgba(112,182,138,.30)');    // Wilgenmeer
  wash(3800, 3990, 820, 480, 'rgba(228,204,158,.30)');    // Zuidkaai
  wash(4580, 4370, 260, 170, 'rgba(236,212,160,.26)');    // Vuurtorenpunt
  wash(750, 5300, 760, 760, 'rgba(246,212,132,.28)');      // Klaverweiden
  wash(2250, 5300, 760, 760, 'rgba(92,148,102,.32)');     // Middenwoud
  wash(3820, 5250, 900, 820, 'rgba(228,204,158,.30)');    // Zonnehaven
  wash(2400, 6860, 2520, 760, 'rgba(76,128,90,.36)');     // Groot Zuidwoud
  wash(4680, 5250, 180, 900, 'rgba(236,212,160,.3)');     // Strand Zonnehaven

  // fields
  const fieldCol = { wheat: '#ecd27f', pasture: '#a9d792', veggie: '#b8d98a', sunflower: '#f6d45c', lavender: '#b7a1e4', tulips: '#f4a9be' };
  for (const f of world.fields) {
    g.fillStyle = fieldCol[f.type] || '#a9d792';
    if (f.round) {
      g.beginPath(); g.ellipse(f.x + f.w / 2, f.y + f.h / 2, f.w / 2, f.h / 2, 0, 0, TAU); g.fill();
    } else {
      roundRectPath(g, f.x, f.y, f.w, f.h, 14); g.fill();
    }
  }

  // water
  g.fillStyle = '#77bcd8';
  for (const w of world.water) {
    if (w.kind === 'ellipse') {
      g.beginPath(); g.ellipse(w.x, w.y, w.rx, w.ry, 0, 0, TAU); g.fill();
    } else if (w.kind === 'basin') {
      roundRectPath(g, w.x, w.y, w.w, w.h, w.r); g.fill();
    } else if (w.kind === 'poly') {
      g.beginPath();
      g.moveTo(w.pts[0][0], w.pts[0][1]);
      for (let i = 1; i < w.pts.length; i++) g.lineTo(w.pts[i][0], w.pts[i][1]);
      g.closePath(); g.fill();
    }
  }
  // island, bridges and piers back on top of water
  for (const w of world.water) {
    if (w.island) {
      g.fillStyle = '#a5d095';
      g.beginPath(); g.ellipse(w.island.x, w.island.y, w.island.rx, w.island.ry, 0, 0, TAU); g.fill();
    }
    if (w.bridge) {
      g.fillStyle = '#e6c795';
      roundRectPath(g, w.bridge.x, w.bridge.y, w.bridge.w, w.bridge.h, 6); g.fill();
    }
  }
  for (const p of world.piers) {
    g.fillStyle = '#e0bf8f';
    roundRectPath(g, p.x, p.y, p.w, p.h, 5); g.fill();
  }

  // paths
  g.strokeStyle = '#ecdab6';
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const p of world.paths) {
    g.lineWidth = Math.max(p.w, 18);
    g.beginPath();
    g.moveTo(p.pts[0][0], p.pts[0][1]);
    for (let i = 1; i < p.pts.length; i++) g.lineTo(p.pts[i][0], p.pts[i][1]);
    g.stroke();
  }

  // paved areas
  for (const a of world.pavedAreas) {
    g.fillStyle = (a.type === 'asphalt' || a.type === 'parking' || a.type === 'station') ? '#8c949d' : (a.type === 'deck' ? '#c99a67' : '#ebd9bb');
    roundRectPath(g, a.x, a.y, a.w, a.h, Math.min(a.r, 16)); g.fill();
  }

  // roads
  for (const r of world.roads) {
    g.strokeStyle = 'rgba(52,62,68,.42)';
    g.lineWidth = r.w + 24;
    g.beginPath(); g.moveTo(r.a[0], r.a[1]); g.lineTo(r.b[0], r.b[1]); g.stroke();
  }
  for (const r of world.roads) {
    g.strokeStyle = '#89919a';
    g.lineWidth = r.w;
    g.beginPath(); g.moveTo(r.a[0], r.a[1]); g.lineTo(r.b[0], r.b[1]); g.stroke();
  }
  // centre dashes
  g.strokeStyle = 'rgba(255,244,214,.66)';
  g.lineWidth = 7;
  g.setLineDash([50, 42]);
  for (const r of world.roads) {
    g.beginPath(); g.moveTo(r.a[0], r.a[1]); g.lineTo(r.b[0], r.b[1]); g.stroke();
  }
  g.setLineDash([]);

  // buildings
  for (const b of world.buildings) {
    g.fillStyle = b.roof || '#c25f47';
    roundRectPath(g, b.x, b.y, b.w, b.h + buildingFront, 8); g.fill();
    g.strokeStyle = 'rgba(60,34,26,.5)'; g.lineWidth = 5; g.stroke();
  }
  // lighthouse dot
  const lighthouse = world.props.find((p) => p.type === 'lighthouse');
  if (lighthouse) {
    g.fillStyle = 'rgba(255,246,220,.85)';
    g.beginPath(); g.arc(lighthouse.x, lighthouse.y, 50, 0, TAU); g.fill();
    g.fillStyle = '#e2574a';
    g.beginPath(); g.arc(lighthouse.x, lighthouse.y, 34, 0, TAU); g.fill();
    g.fillStyle = '#fff3df';
    g.beginPath(); g.arc(lighthouse.x, lighthouse.y, 15, 0, TAU); g.fill();
  }

  minimapBg = c;
}

const MINIMAP_LOCAL_ZOOM = 2.5;

function drawMinimap() {
  const mc = $('minimap');
  if (!mc) return;
  const g = mc.getContext('2d');
  const W = mc.width, H = mc.height;
  g.clearRect(0, 0, W, H);
  const baseSx = W / WORLD_W, baseSy = H / WORLD_H;
  // De vaste minikaart is ingezoomd rond de speler en zoomt bij snelheid
  // hetzelfde beetje uit als de camera; de grote kaart blijft volledig.
  const zoom = MINIMAP_LOCAL_ZOOM * (1 - G.speedZoom);
  const viewW = WORLD_W / zoom, viewH = WORLD_H / zoom;
  const cx = viewW >= WORLD_W ? WORLD_W / 2 : clamp(G.actorX, viewW / 2, WORLD_W - viewW / 2);
  const cy = viewH >= WORLD_H ? WORLD_H / 2 : clamp(G.actorY, viewH / 2, WORLD_H - viewH / 2);
  const scaleX = baseSx * zoom, scaleY = baseSy * zoom;
  const sx = (wx) => W / 2 + (wx - cx) * scaleX;
  const sy = (wy) => H / 2 + (wy - cy) * scaleY;

  // view frame
  g.save();
  g.beginPath(); g.rect(0, 0, W, H); g.clip();
  if (minimapBg) {
    g.save();
    g.translate(W / 2, H / 2);
    g.scale(zoom, zoom);
    g.translate(-cx * baseSx, -cy * baseSy);
    g.drawImage(minimapBg, 0, 0, W, H);
    g.restore();
  }
  const vx0 = sx(G.cam.x - view.w / 2 / G.cam.zoom);
  const vy0 = sy(G.cam.y - view.h / 2 / G.cam.zoom);
  const vw = (view.w / G.cam.zoom) * scaleX;
  const vh = (view.h / G.cam.zoom) * scaleY;
  g.strokeStyle = 'rgba(255,255,255,.5)';
  g.lineWidth = 1.2;
  g.strokeRect(vx0, vy0, vw, vh);

  const viewMinX = cx - viewW / 2 - 90, viewMaxX = cx + viewW / 2 + 90;
  const viewMinY = cy - viewH / 2 - 90, viewMaxY = cy + viewH / 2 + 90;

  // traffic
  if (traffic) {
    for (const v of traffic.vehicles) {
      if (v.x < viewMinX || v.x > viewMaxX || v.y < viewMinY || v.y > viewMaxY) continue;
      g.fillStyle = v.color || '#fff6e6';
      g.strokeStyle = 'rgba(36,48,54,.7)';
      g.lineWidth = 0.9;
      g.beginPath(); g.arc(sx(v.x), sy(v.y), 2, 0, TAU); g.fill(); g.stroke();
    }
  }

  // truck dot when on foot
  if (!G.inTruck) {
    g.fillStyle = '#f2b33d';
    g.strokeStyle = '#6a420c';
    g.lineWidth = 1;
    g.beginPath(); g.arc(sx(G.truck.x), sy(G.truck.y), 2.8, 0, TAU); g.fill(); g.stroke();
  }

  // Brandstofstations op de minikaart.
  for (const st of world.stations || []) {
    if (st.pump.x < viewMinX || st.pump.x > viewMaxX || st.pump.y < viewMinY || st.pump.y > viewMaxY) continue;
    const x = sx(st.pump.x), y = sy(st.pump.y);
    g.save();
    g.fillStyle = '#ffd45c';
    g.strokeStyle = '#3c2f16';
    g.lineWidth = 1;
    g.beginPath(); g.arc(x, y, 2.7, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#3c2f16';
    g.fillRect(x - 0.8, y - 1.4, 1.6, 2.8);
    g.restore();
  }

  // active delivery target
  if (deliveries && deliveries.activeRoute) {
    const t = getActiveTarget(deliveries);
    if (t) {
      const tx = sx(t.x), ty = sy(t.y);
      const pulse = 0.5 + 0.5 * Math.sin(G.animTime * 4);
      g.save();
      g.strokeStyle = t.product.color;
      g.lineWidth = 1.6;
      g.globalAlpha = 0.5 + 0.4 * pulse;
      g.beginPath(); g.arc(tx, ty, 3.4 + pulse * 2.6, 0, TAU); g.stroke();
      g.globalAlpha = 1;
      g.translate(tx, ty);
      g.rotate(Math.PI / 4);
      g.fillStyle = t.kind === 'pickup' ? '#ffd45c' : '#ef6a52';
      g.strokeStyle = '#fff8ea';
      g.lineWidth = 1.2;
      g.fillRect(-2.8, -2.8, 5.6, 5.6);
      g.strokeRect(-2.8, -2.8, 5.6, 5.6);
      g.restore();
    }
  }

  // actor arrow
  const ang = G.inTruck ? G.truck.angle : G.hero.angle;
  g.save();
  g.translate(sx(G.actorX), sy(G.actorY));
  g.rotate(ang);
  g.fillStyle = G.inTruck ? '#ffd45c' : '#ef6a52';
  g.strokeStyle = '#ffffff';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(7, 0); g.lineTo(-4.4, -4.6); g.lineTo(-1.8, 0); g.lineTo(-4.4, 4.6);
  g.closePath(); g.fill(); g.stroke();
  g.restore();
  g.restore();
}


/* ------------------------------------------------------------------ */
/*  Enlarged map (zoom, pan, inspect markers)                           */
/* ------------------------------------------------------------------ */

const MAP_MAX_ZOOM = 6;
const MAP_DEFAULT_READOUT = 'Klik op een marker voor info · sleep om te verschuiven';
const mapState = {
  zoom: 1.55, cx: 0, cy: 0,
  selected: null, hit: [],
  pointers: new Map(), drag: null, pinch: null
};

function mapMetrics() {
  const mc = $('map-canvas');
  if (!mc) return { mc: null, cw: 1, ch: 1, dpr: 1, fit: 1, minZoom: 0.5, scale: 1 };
  const cw = Math.max(1, Math.round(mc.clientWidth || 640));
  const ch = Math.max(1, Math.round(mc.clientHeight || 480));
  const dpr = Math.min(2, view.dpr || 1);
  const bw = Math.round(cw * dpr), bh = Math.round(ch * dpr);
  if (mc.width !== bw) mc.width = bw;
  if (mc.height !== bh) mc.height = bh;
  // Cover the viewport with the map at 100%; zooming out below 100% (down to
  // the contain scale) still lets players see the entire valley at once.
  const cover = Math.max(cw / WORLD_W, ch / WORLD_H);
  const contain = Math.min(cw / WORLD_W, ch / WORLD_H);
  const fit = cover;
  return { mc, cw, ch, dpr, fit, minZoom: Math.min(1, contain / cover), scale: fit * mapState.zoom };
}

function clampMapView() {
  const m = mapMetrics();
  mapState.zoom = clamp(mapState.zoom, m.minZoom, MAP_MAX_ZOOM);
  m.scale = m.fit * mapState.zoom;
  const vw = m.cw / m.scale, vh = m.ch / m.scale;
  // vw/vh are the full visible world span (not half-extents).
  mapState.cx = vw >= WORLD_W ? WORLD_W / 2 : clamp(mapState.cx, vw / 2, WORLD_W - vw / 2);
  mapState.cy = vh >= WORLD_H ? WORLD_H / 2 : clamp(mapState.cy, vh / 2, WORLD_H - vh / 2);
  return m;
}

function updateMapReadout(text) {
  const el = $('map-readout');
  if (el) el.textContent = text || MAP_DEFAULT_READOUT;
}

function updateMapZoomLabel() {
  const el = $('map-zoom-level');
  if (el) el.textContent = `${Math.round(mapState.zoom * 100)}%`;
}

function zoomMap(factor, px = null, py = null) {
  if (G.modalOpen !== 'modal-map') return;
  const m = clampMapView();
  const ax = px == null ? m.cw / 2 : px;
  const ay = py == null ? m.ch / 2 : py;
  const wx = mapState.cx + (ax - m.cw / 2) / m.scale;
  const wy = mapState.cy + (ay - m.ch / 2) / m.scale;
  mapState.zoom = clamp(mapState.zoom * factor, m.minZoom, MAP_MAX_ZOOM);
  const scale = m.fit * mapState.zoom;
  mapState.cx = wx - (ax - m.cw / 2) / scale;
  mapState.cy = wy - (ay - m.ch / 2) / scale;
  clampMapView();
  drawBigMap();
}

function mapPill(g, x, y, text, opt = {}) {
  const size = opt.size || 11;
  g.save();
  g.font = `700 ${size}px Fredoka, sans-serif`;
  const tw = g.measureText(text).width;
  const w = tw + 14, h = size + 9;
  roundRectPath(g, x - w / 2, y - h / 2, w, h, h / 2);
  g.fillStyle = opt.bg || 'rgba(18,44,42,.82)';
  g.fill();
  g.strokeStyle = opt.border || 'rgba(255,244,220,.5)';
  g.lineWidth = 1.2;
  g.stroke();
  g.fillStyle = opt.fg || '#fff4de';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y + 0.5);
  g.restore();
}

function drawBigMap() {
  if (!world || !minimapBg) return;
  const m = clampMapView();
  if (!m.mc) return;
  updateMapZoomLabel();
  const { mc, cw, ch, dpr, scale } = m;
  const g = mc.getContext('2d');
  const cx = mapState.cx, cy = mapState.cy;
  const sx = (wx) => (wx - cx) * scale + cw / 2;
  const sy = (wy) => (wy - cy) * scale + ch / 2;
  const t = G.animTime;

  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#7da974';
  g.fillRect(0, 0, cw, ch);

  // Map artwork in world coordinates.
  g.save();
  g.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * (cw / 2 - cx * scale), dpr * (ch / 2 - cy * scale));
  g.imageSmoothingEnabled = true;
  g.drawImage(minimapBg, 0, 0, WORLD_W, WORLD_H);
  g.restore();

  // Duidelijke rand rond de volledige wereld: zo is in overzichtszicht meteen
  // te zien hoe groot de kaart is en waar de rand van de vallei ligt.
  g.save();
  const wx0 = sx(0), wy0 = sy(0), wx1 = sx(WORLD_W), wy1 = sy(WORLD_H);
  g.strokeStyle = 'rgba(18, 56, 52, .58)';
  g.lineWidth = 3;
  g.strokeRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
  g.strokeStyle = 'rgba(255, 249, 234, .6)';
  g.lineWidth = 1.2;
  g.strokeRect(wx0 + 3, wy0 + 3, wx1 - wx0 - 6, wy1 - wy0 - 6);
  g.restore();

  // In overzichtszicht zijn de zonebeschrijvingen te klein; toon daar de
  // namen van de grote streken als leesbare schildjes, zodat ook de nieuwe
  // werelddelen meteen herkenbaar zijn.
  if (mapState.zoom < 1.5) {
    const regions = [
      ['Heuvelkling', 1140, 430], ['Appeldorp', 420, 3200], ['Duinstad Zonnekust', 4395, 2430],
      ['Bollenvallei', 640, 4120], ['Wilgenmeer', 2250, 3960], ['Zuidkaai', 4090, 4120],
      ['Klaverweiden', 750, 5300], ['Middenwoud', 2250, 5350], ['Zonnehaven', 3800, 5250], ['Groot Zuidwoud', 2400, 6850]
    ];
    for (const [label, bx, by] of regions) {
      const rx = sx(bx * S), ry = sy(by * S);
      if (rx < -80 || rx > cw + 80 || ry < -30 || ry > ch + 30) continue;
      mapPill(g, rx, ry, label, { size: 10, bg: 'rgba(18,44,42,.78)', border: 'rgba(255,244,220,.6)' });
    }
  }

  // Zone names fade in once zoomed in a little.
  if (mapState.zoom >= 1.5) {
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 12px Fredoka, sans-serif';
    g.lineJoin = 'round';
    for (const z of zones) {
      const zx = sx(((z.x0 + z.x1) / 2) * S);
      const zy = sy(((z.y0 + z.y1) / 2) * S);
      if (zx < -90 || zx > cw + 90 || zy < -30 || zy > ch + 30) continue;
      g.strokeStyle = 'rgba(255,250,238,.72)';
      g.lineWidth = 3.5;
      g.strokeText(z.name, zx, zy);
      g.fillStyle = 'rgba(30,60,58,.7)';
      g.fillText(z.name, zx, zy);
    }
    g.restore();
  }

  const hit = [];
  const ring = (x, y, r, key) => {
    if (mapState.selected !== key) return;
    g.save();
    g.strokeStyle = '#fff8e6';
    g.lineWidth = 4.5;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
    g.strokeStyle = '#f2b33d';
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
    g.restore();
  };

  // Current camera view frame.
  const camW = (view.w / G.cam.zoom) * scale;
  const camH = (view.h / G.cam.zoom) * scale;
  const camX = sx(G.cam.x - view.w / 2 / G.cam.zoom);
  const camY = sy(G.cam.y - view.h / 2 / G.cam.zoom);
  if (mapState.zoom >= 1.25) {
    g.save();
    g.strokeStyle = 'rgba(255,250,236,.85)';
    g.fillStyle = 'rgba(255,250,236,.08)';
    g.lineWidth = 1.6;
    g.setLineDash([6, 5]);
    g.fillRect(camX, camY, camW, camH);
    g.strokeRect(camX, camY, camW, camH);
    g.restore();
  }

  // Traffic dots.
  if (traffic) {
    for (const v of traffic.vehicles) {
      const x = sx(v.x), y = sy(v.y);
      if (x < -10 || x > cw + 10 || y < -10 || y > ch + 10) continue;
      g.fillStyle = v.color || '#fff6e6';
      g.strokeStyle = 'rgba(36,48,54,.65)';
      g.lineWidth = 1;
      g.beginPath(); g.arc(x, y, 2.4, 0, TAU); g.fill(); g.stroke();
    }
  }

  // Brandstofstations op de grote kaart.
  for (const st of world.stations || []) {
    const x = sx(st.pump.x), y = sy(st.pump.y);
    if (x < -40 || x > cw + 40 || y < -40 || y > ch + 40) continue;
    const r = mapState.zoom < 1.05 ? 5.5 : 8;
    g.save();
    g.shadowColor = 'rgba(8,26,22,.35)';
    g.shadowBlur = 6;
    g.shadowOffsetY = 2;
    g.fillStyle = '#f2b33d';
    g.strokeStyle = '#fff8e6';
    g.lineWidth = 2;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke();
    g.shadowColor = 'transparent';
    g.fillStyle = '#3c2f16';
    g.font = `700 ${Math.round(r * 1.15)}px Fredoka, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('⛽', x, y + 0.5);
    g.restore();
    if (mapState.zoom >= 1.35) {
      mapPill(g, x, y - 23, st.name, { size: 9.5, bg: 'rgba(18,44,42,.9)', border: 'rgba(255,208,92,.9)' });
    }
    ring(x, y, r + 5, 'station:' + st.id);
    hit.push({
      x, y, r: 16, key: 'station:' + st.id,
      info: `${st.name} · ${st.brand} · ${st.zoneName} · tanken bij de pomp`
    });
  }

  // Active delivery target on the enlarged map.
  const deliveryTarget = deliveries && deliveries.activeRoute ? getActiveTarget(deliveries) : null;
  if (deliveryTarget) {
    const x = sx(deliveryTarget.x), y = sy(deliveryTarget.y);
    if (x > -30 && x < cw + 30 && y > -30 && y < ch + 30) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 4);
      const col = deliveryTarget.product.color;
      g.save();
      g.strokeStyle = col;
      g.lineWidth = 2.4;
      g.globalAlpha = 0.45 + 0.45 * pulse;
      g.beginPath(); g.arc(x, y, 13 + pulse * 8, 0, TAU); g.stroke();
      g.globalAlpha = 1;
      g.translate(x, y);
      g.rotate(Math.PI / 4);
      g.fillStyle = deliveryTarget.kind === 'pickup' ? '#ffd45c' : '#ef6a52';
      g.strokeStyle = '#fff8ea';
      g.lineWidth = 2;
      g.fillRect(-6.5, -6.5, 13, 13);
      g.strokeRect(-6.5, -6.5, 13, 13);
      g.restore();
      const tag = deliveryTarget.kind === 'pickup' ? 'Inladen' : 'Afleveren';
      mapPill(g, x, y - 25, `${tag} · ${deliveryTarget.name}`, { size: 10, bg: 'rgba(18,44,42,.92)', border: col });
      ring(x, y, 16, 'delivery');
      hit.push({
        x, y, r: 18, key: 'delivery',
        info: `${tag} bij ${deliveryTarget.name} (${deliveryTarget.zone}) · ${qtyLabel(deliveryTarget.qty, deliveryTarget.product)} ${deliveryTarget.product.name.toLowerCase()}`
      });
    }
  }

  // Parked truck when on foot.
  if (!G.inTruck) {
    const x = sx(G.truck.x), y = sy(G.truck.y);
    g.save();
    g.translate(x, y);
    g.rotate(G.truck.angle);
    roundRectPath(g, -7, -4, 14, 8, 3);
    g.fillStyle = '#f2b33d';
    g.fill();
    g.strokeStyle = '#6a420c';
    g.lineWidth = 1.4;
    g.stroke();
    g.restore();
    ring(x, y, 11, 'truck');
    hit.push({ x, y, r: 14, key: 'truck', info: 'Je truck staat hier · stap in om te rijden' });
  }

  // Player / truck arrow.
  {
    const x = sx(G.actorX), y = sy(G.actorY);
    const ang = G.inTruck ? G.truck.angle : G.hero.angle;
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.fillStyle = G.inTruck ? '#ffd45c' : '#ef6a52';
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(11, 0); g.lineTo(-7, -7.2); g.lineTo(-2.8, 0); g.lineTo(-7, 7.2);
    g.closePath(); g.fill(); g.stroke();
    g.restore();
    mapPill(g, x, y + 20, 'Jij', { size: 10, bg: 'rgba(239,106,82,.94)', fg: '#fff8ee', border: 'rgba(255,255,255,.85)' });
    ring(x, y, 15, 'actor');
    const z = world.zoneAt ? world.zoneAt(G.actorX, G.actorY) : null;
    hit.push({ x, y, r: 18, key: 'actor', info: `Jij bent hier${z ? ' · ' + z.name : ''}${G.inTruck ? ' (in de truck)' : ''}` });
  }

  const zoneEl = $('map-zone');
  if (zoneEl && world.zoneAt) {
    const z = world.zoneAt(G.actorX, G.actorY);
    zoneEl.textContent = z.name;
  }
  mapState.hit = hit;
}

function mapClickAt(clientX, clientY) {
  const mc = $('map-canvas');
  if (!mc) return;
  const rect = mc.getBoundingClientRect();
  const px = clientX - rect.left, py = clientY - rect.top;
  let best = null, bestD = Infinity;
  for (const it of mapState.hit) {
    const d = Math.hypot(it.x - px, it.y - py);
    if (d <= Math.max(14, it.r) && d < bestD) { best = it; bestD = d; }
  }
  if (best) {
    mapState.selected = best.key;
    updateMapReadout(best.info);
  } else {
    mapState.selected = null;
    updateMapReadout(null);
  }
  drawBigMap();
}

function setupMapControls() {
  const vp = $('map-viewport');
  const mc = $('map-canvas');
  if (!vp || !mc) return;
  const local = (e) => {
    const r = mc.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const beginPinch = () => {
    const pts = [...mapState.pointers.values()];
    if (pts.length < 2) { mapState.pinch = null; return; }
    const m = clampMapView();
    const midX = (pts[0].x + pts[1].x) / 2, midY = (pts[0].y + pts[1].y) / 2;
    mapState.pinch = {
      d0: Math.max(12, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)),
      zoom0: mapState.zoom,
      wx: mapState.cx + (midX - m.cw / 2) / m.scale,
      wy: mapState.cy + (midY - m.ch / 2) / m.scale
    };
    mapState.drag = null;
  };
  const finishPointer = (e, allowClick) => {
    if (!mapState.pointers.has(e.pointerId)) return;
    mapState.pointers.delete(e.pointerId);
    const drag = mapState.drag;
    if (mapState.pointers.size === 0) {
      mapState.pinch = null;
      mapState.drag = null;
      vp.classList.remove('dragging');
      if (allowClick && drag && drag.id === e.pointerId && !drag.moved) mapClickAt(e.clientX, e.clientY);
    } else if (mapState.pointers.size === 1) {
      mapState.pinch = null;
      const [id, p] = [...mapState.pointers.entries()][0];
      mapState.drag = { id, x: p.x, y: p.y, startX: p.x, startY: p.y, cx: mapState.cx, cy: mapState.cy, moved: true };
    } else {
      beginPinch();
    }
  };

  mc.addEventListener('pointerdown', (e) => {
    if (G.modalOpen !== 'modal-map') return;
    e.preventDefault();
    const p = local(e);
    mapState.pointers.set(e.pointerId, p);
    try { mc.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    if (mapState.pointers.size === 1) {
      mapState.drag = { id: e.pointerId, x: p.x, y: p.y, startX: p.x, startY: p.y, cx: mapState.cx, cy: mapState.cy, moved: false };
      vp.classList.add('dragging');
    } else {
      beginPinch();
    }
  });
  mc.addEventListener('pointermove', (e) => {
    if (!mapState.pointers.has(e.pointerId)) return;
    const p = local(e);
    mapState.pointers.set(e.pointerId, p);
    if (mapState.pinch && mapState.pointers.size >= 2) {
      const pts = [...mapState.pointers.values()];
      const m = clampMapView();
      const d = Math.max(12, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
      mapState.zoom = clamp(mapState.pinch.zoom0 * (d / mapState.pinch.d0), m.minZoom, MAP_MAX_ZOOM);
      const scale = m.fit * mapState.zoom;
      const midX = (pts[0].x + pts[1].x) / 2, midY = (pts[0].y + pts[1].y) / 2;
      mapState.cx = mapState.pinch.wx - (midX - m.cw / 2) / scale;
      mapState.cy = mapState.pinch.wy - (midY - m.ch / 2) / scale;
      clampMapView();
      drawBigMap();
      return;
    }
    const drag = mapState.drag;
    if (!drag || drag.id !== e.pointerId) return;
    const dx = p.x - drag.startX, dy = p.y - drag.startY;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    const m = clampMapView();
    mapState.cx = drag.cx - dx / m.scale;
    mapState.cy = drag.cy - dy / m.scale;
    clampMapView();
    drawBigMap();
  });
  mc.addEventListener('pointerup', (e) => finishPointer(e, true));
  mc.addEventListener('pointercancel', (e) => finishPointer(e, false));
  mc.addEventListener('lostpointercapture', (e) => finishPointer(e, false));
  mc.addEventListener('wheel', (e) => {
    if (G.modalOpen !== 'modal-map') return;
    e.preventDefault();
    const p = local(e);
    zoomMap(Math.exp(-e.deltaY * 0.0012), p.x, p.y);
  }, { passive: false });
  mc.addEventListener('dblclick', (e) => {
    if (G.modalOpen !== 'modal-map') return;
    e.preventDefault();
    const p = local(e);
    zoomMap(1.5, p.x, p.y);
  });
  mc.addEventListener('contextmenu', (e) => e.preventDefault());
}

/* ------------------------------------------------------------------ */
/*  Scene rendering                                                    */
/* ------------------------------------------------------------------ */

const frameItems = [];

function drawNightLights(wx0, wx1, wy0, wy1, zoom, cx, cy, env) {
  const g = ctx;
  const t = G.animTime;
  const night = env.night;
  g.save();
  g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  g.translate(view.w / 2, view.h / 2);
  g.scale(zoom, zoom);
  g.translate(-cx, -cy);
  g.globalCompositeOperation = 'lighter';
  const lightScale = lowFx() ? 0.72 : 1;

  const drawGlow = (img, x, y, r, alpha) => {
    if (alpha <= 0.01) return;
    if (x + r < wx0 || x - r > wx1 || y + r < wy0 || y - r > wy1) return;
    g.globalAlpha = clamp(alpha, 0, 1);
    g.drawImage(img, x - r, y - r, r * 2, r * 2);
  };

  // street lamps
  for (const l of world.lamps) {
    drawGlow(glowCache.warm, l.x, l.y - 12, 142 * lightScale, (0.62 * night + 0.08 * env.dusk) * (lowFx() ? 0.88 : 1));
  }
  // lit windows (op handhelds alleen de grotere ramen/etalages houden de sfeer)
  if (!lowFx()) {
    for (const b of world.buildings) {
      if (!b.windowGlow) continue;
      drawGlow(glowCache.warm, b.x + b.w / 2, b.y + b.h + 24, 100 + b.w * 0.22, 0.5 * night);
    }
  }
  // camp fire & lighthouse (anchors move with the scaled valley)
  drawGlow(glowCache.warm, 2152 * S, 284 * S, 155 * lightScale, 0.72 * night + 0.28);
  drawGlow(glowCache.warm, 3550 * S, 645 * S, 235 * lightScale, 0.78 * night + 0.2);

  // rotating lighthouse beams
  const lx = 3550 * S, ly = 645 * S;
  if (night > 0.12 && lx > wx0 - 520 && lx < wx1 + 520 && ly > wy0 - 220 && ly < wy1 + 220) {
    const a = t * 0.55;
    for (const dir of [a, a + PI]) {
      g.save();
      g.translate(3550 * S, 645 * S);
      g.rotate(dir);
      const gr = g.createLinearGradient(0, 0, 380, 0);
      gr.addColorStop(0, `rgba(255,238,170,${0.28 * night})`);
      gr.addColorStop(1, 'rgba(255,238,170,0)');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(420, -80); g.lineTo(420, 80); g.closePath(); g.fill();
      g.restore();
    }
  }

  // vehicle lights
  const addHeadlights = (v, len, strength) => {
    g.save();
    g.translate(v.x + Math.cos(v.angle) * len * 0.6, v.y + Math.sin(v.angle) * len * 0.6);
    g.rotate(v.angle);
    const gr = g.createLinearGradient(0, 0, 240, 0);
    gr.addColorStop(0, `rgba(255,240,190,${0.3 * strength})`);
    gr.addColorStop(0.55, `rgba(255,236,180,${0.11 * strength})`);
    gr.addColorStop(1, 'rgba(255,240,190,0)');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, -9); g.lineTo(240, -56); g.lineTo(240, 56); g.lineTo(0, 9); g.closePath(); g.fill();
    g.restore();
    drawGlow(glowCache.cool, v.x + Math.cos(v.angle) * (len + 6), v.y + Math.sin(v.angle) * (len + 6), 52, 0.75 * strength);
  };
  if (night > 0.06) {
    if (G.inTruck) addHeadlights(G.truck, (G.truck.len || 46) + 2, night);
    if (hitchedTrailer() && G.trailer.x > wx0 - 120 && G.trailer.x < wx1 + 120 && G.trailer.y > wy0 - 120 && G.trailer.y < wy1 + 120) {
      const tx = G.trailer.x - Math.cos(G.trailer.angle) * ((G.trailer.len || 40) + 4);
      const ty = G.trailer.y - Math.sin(G.trailer.angle) * ((G.trailer.len || 40) + 4);
      drawGlow(glowCache.red, tx, ty, 34, (G.trailer.braking ? 0.6 : 0.26) * night);
    }
    if (traffic) {
      for (const v of traffic.vehicles) {
        if (v.x < wx0 - 260 || v.x > wx1 + 260 || v.y < wy0 - 260 || v.y > wy1 + 260) continue;
        addHeadlights(v, v.len / 2, night * 0.82);
        const tx = v.x - Math.cos(v.angle) * (v.len / 2 + 4);
        const ty = v.y - Math.sin(v.angle) * (v.len / 2 + 4);
        drawGlow(glowCache.red, tx, ty, 36, (v.braking ? 0.7 : 0.3) * night);
      }
    }
  }
  g.restore();
}

function drawPill(g, x, y, text, opt = {}) {
  const size = opt.size || 12;
  g.save();
  g.globalAlpha = opt.alpha ?? 1;
  g.font = `600 ${size}px Fredoka, sans-serif`;
  const tw = g.measureText(text).width;
  const w = tw + 20, h = size + 11;
  roundRectPath(g, x - w / 2, y - h / 2, w, h, h / 2);
  g.fillStyle = opt.bg || 'rgba(18,44,42,0.74)';
  g.fill();
  g.strokeStyle = opt.border || 'rgba(255,244,220,0.3)';
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = opt.fg || '#fff4de';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y + 0.5);
  g.restore();
}

function drawOwnedVehicleSign(g, x, tipY, time) {
  const label = 'Eigen voertuig';
  const size = 12;
  const bob = Math.sin(time * 2.4) * 2;
  const h = size + 13;
  g.save();
  g.font = `700 ${size}px Fredoka, sans-serif`;
  const tw = g.measureText(label).width;
  const starR = 4.8;
  const w = 12 + starR * 2 + 6 + tw + 14;
  const cy = tipY - 8 - h / 2 + bob;
  const bottom = cy + h / 2;
  const tip = bottom + 8;

  // small downward point so the sign clearly hangs above the parked truck
  g.beginPath();
  g.moveTo(x - 6, bottom - 3);
  g.lineTo(x, tip);
  g.lineTo(x + 6, bottom - 3);
  g.closePath();
  g.fillStyle = 'rgba(18,44,42,0.95)';
  g.fill();
  g.strokeStyle = '#ffd45c';
  g.lineWidth = 1.6;
  g.stroke();

  roundRectPath(g, x - w / 2, cy - h / 2, w, h, h / 2);
  const grad = g.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
  grad.addColorStop(0, 'rgba(26,58,54,0.96)');
  grad.addColorStop(1, 'rgba(14,36,34,0.96)');
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = '#ffd45c';
  g.lineWidth = 1.8;
  g.stroke();

  // little gold star marks it as your own vehicle
  const starX = x - w / 2 + 12 + starR;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 2.1 : starR;
    const a = (i / 8) * TAU - PI / 2;
    const px = starX + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  g.fillStyle = '#ffd45c';
  g.fill();

  g.fillStyle = '#fff6dc';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(label, starX + starR + 6, cy + 0.5);
  g.restore();
}

function drawKeyPrompt(g, x, y, key, label) {
  g.save();
  g.font = '700 14px Fredoka, sans-serif';
  const tw = g.measureText(label).width;
  const kw = Math.max(26, 15 + key.length * 9);
  const w = kw + 10 + tw + 20, h = 32;
  // pill
  roundRectPath(g, x - w / 2, y - h / 2, w, h, h / 2);
  g.fillStyle = 'rgba(18,44,42,0.9)';
  g.fill();
  g.strokeStyle = 'rgba(255,224,122,0.75)';
  g.lineWidth = 1.6;
  g.stroke();
  // key cap
  const kx = x - w / 2 + 4, ky = y - 13;
  roundRectPath(g, kx, ky, kw, 26, 8);
  const kg = g.createLinearGradient(0, ky, 0, ky + 26);
  kg.addColorStop(0, '#ffe07a'); kg.addColorStop(1, '#f2b33d');
  g.fillStyle = kg;
  g.fill();
  g.fillStyle = '#4a2e08';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(key, kx + kw / 2, y + 0.5);
  g.fillStyle = '#fff4de';
  g.textAlign = 'left';
  g.fillText(label, kx + kw + 9, y + 0.5);
  g.restore();
}

function drawWorldLabels() {
  if (!world) return;
  const g = ctx;
  const zoom = G.cam.zoom;
  const sx = (wx) => (wx - G.cam.x) * zoom + view.w / 2;
  const sy = (wy) => (wy - G.cam.y) * zoom + view.h / 2;
  g.save();
  g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);

  if (G.state === 'playing' && !G.modalOpen) {
    if (!G.inTruck) {
      const tr = G.truck;
      const halfL = tr.len || 46;
      const halfW = tr.wid || 21;
      const halfH = Math.abs(Math.sin(tr.angle)) * halfL + Math.abs(Math.cos(tr.angle)) * halfW;
      const tipY = sy(tr.y) - (halfH + 2) * zoom;
      drawOwnedVehicleSign(g, sx(tr.x), tipY, G.animTime);
    }
    if (!G.inTruck && !G.dialogue) {
      for (const n of world.npcs) {
        const d = Math.hypot(n.x - G.hero.x, n.y - G.hero.y);
        if (d > 170) continue;
        const px = sx(n.x), py = sy(n.y) - 48 * zoom;
        const a = clamp((170 - d) / 36, 0, 1);
        drawPill(g, px, py, n.name, { alpha: a, size: 12 });
      }
      // Naam van een woning of winkel wanneer je bij de voordeur in de buurt bent.
      const activeTarget = deliveries && deliveries.activeRoute ? getActiveTarget(deliveries) : null;
      let nearB = null, nearBd = 175;
      for (const b of world.buildings) {
        if (activeTarget && activeTarget.buildingId === b.id) continue;
        const door = buildingDoor(b);
        const d = Math.hypot(door.x - G.hero.x, door.y - G.hero.y);
        if (d < nearBd) { nearB = b; nearBd = d; }
      }
      if (nearB) {
        const door = buildingDoor(nearB);
        const a = clamp((175 - nearBd) / 42, 0, 1);
        drawPill(g, sx(door.x), sy(door.y) - 36 * zoom, nearB.name, { alpha: a, size: 12 });
      }
    }
    const c = G.ctx;
    const targetBuilding = c && c.type === 'building' && deliveries && deliveries.activeRoute
      ? getActiveTarget(deliveries) : null;
    const isTargetPrompt = targetBuilding && targetBuilding.buildingId === c.building.id;
    if (c && (c.type === 'npc' || c.type === 'sign' || c.type === 'building' || c.type === 'fuel') && !G.dialogue && !isTargetPrompt) {
      const tx = c.type === 'npc' ? c.npc.x : (c.type === 'sign' ? c.sign.x : (c.type === 'fuel' ? c.anchorX : buildingDoor(c.building).x));
      const ty = c.type === 'npc' ? c.npc.y : (c.type === 'sign' ? c.sign.y : (c.type === 'fuel' ? c.anchorY : buildingDoor(c.building).y));
      const lift = c.type === 'npc' ? 68 : (c.type === 'sign' ? 46 : (c.type === 'fuel' ? 62 : 62));
      const px = sx(tx);
      const py = sy(ty) - lift * zoom - Math.sin(G.animTime * 3.2) * 2.5;
      drawKeyPrompt(g, px, py, isTouchLayout ? 'A' : 'E', c.label);
    }
  }
  g.restore();
}

/* ---- sprite caches for static scenery (big software-raster win) ---- */
let SPR_SS = 2;
const buildingSprites = new Map();
const BLD_PAD = { l: 16, t: 18, r: 18, b: 22 };
function drawBuildingFast(g, b, night) {
  const nk = b.windowGlow && night > 0.45 ? 'n' : 'd';
  const key = b.id + ':' + nk;
  let sp = buildingSprites.get(key);
  if (!sp) {
    const rise = buildingRise(b);
    const w = b.w + BLD_PAD.l + BLD_PAD.r, h = b.h + 18 + rise + BLD_PAD.t + BLD_PAD.b;
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * SPR_SS); c.height = Math.ceil(h * SPR_SS);
    const sg = c.getContext('2d');
    sg.scale(SPR_SS, SPR_SS);
    sg.translate(-(b.x - BLD_PAD.l), -(b.y - rise - BLD_PAD.t));
    drawBuilding(sg, b, 0, nk === 'n' ? 1 : 0);
    sp = { canvas: c, x: b.x - BLD_PAD.l, y: b.y - rise - BLD_PAD.t, w, h };
    buildingSprites.set(key, sp);
  }
  g.drawImage(sp.canvas, sp.x, sp.y, sp.w, sp.h);
}

const lampSprites = new Map();
const LAMP_L = 64, LAMP_T = 86, LAMP_R = 64, LAMP_B = 46;
function drawLampFast(g, l, night) {
  const nk = night > 0.08 ? 'n' : 'd';
  const key = (l.variant || 'classic') + ':' + nk;
  let sp = lampSprites.get(key);
  if (!sp) {
    // Sprite is built around a fixed origin and blitted at each lamp's own
    // position; baking l.x/l.y into the cache would stack every lamp on one spot.
    const w = LAMP_L + LAMP_R, h = LAMP_T + LAMP_B;
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * SPR_SS); c.height = Math.ceil(h * SPR_SS);
    const sg = c.getContext('2d');
    sg.scale(SPR_SS, SPR_SS);
    drawLamp(sg, { x: LAMP_L, y: LAMP_T, variant: l.variant }, 0, nk === 'n' ? 1 : 0);
    sp = { canvas: c, w, h };
    lampSprites.set(key, sp);
  }
  g.drawImage(sp.canvas, l.x - LAMP_L, l.y - LAMP_T, sp.w, sp.h);
}

const propSprites = new Map();
const PROP_PAD = 60;
const PROP_STATIC = new Set([
  'table', 'bench', 'flowerbed', 'stall', 'planter', 'haybale', 'scarecrow', 'crate', 'gazebo',
  'tent', 'camper', 'mushrooms', 'sign', 'beachset', 'cart', 'farmstand', 'telescope', 'rock',
  'bin', 'hydrant', 'barrel', 'rope', 'buoy', 'woodpile', 'picnicbasket',
  'fuelpump', 'fuelKiosk', 'fuelSign', 'statue'
]);
function drawPropFast(g, p, time, night) {
  if (!PROP_STATIC.has(p.type)) { drawProp(g, p, time, night); return; }
  let sp = propSprites.get(p);
  if (!sp) {
    const w = PROP_PAD * 2;
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(w * SPR_SS);
    const sg = c.getContext('2d');
    sg.scale(SPR_SS, SPR_SS);
    sg.translate(PROP_PAD - p.x, PROP_PAD - p.y);
    drawProp(sg, p, 0, 0);
    sp = { canvas: c, x: p.x - PROP_PAD, y: p.y - PROP_PAD, w };
    propSprites.set(p, sp);
  }
  g.drawImage(sp.canvas, sp.x, sp.y, sp.w, sp.w);
}

function drawInteriorLabels(s, I, cx, cy, zoom) {
  const g = ctx;
  const sx = (x) => cx + (x - I.w / 2) * zoom;
  const sy = (y) => cy + (y - I.h / 2) * zoom;
  g.save();
  g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  if (!G.dialogue) {
    for (const n of I.npcs) {
      const d = Math.hypot(n.x - s.x, n.y - s.y);
      if (d > 170) continue;
      const a = clamp((170 - d) / 36, 0, 1);
      drawPill(g, sx(n.x), sy(n.y) - 48 * zoom, n.name, { alpha: a, size: 12 });
    }
    const c = G.ctx;
    if (c && c.type === 'npc') {
      drawKeyPrompt(g, sx(c.npc.x), sy(c.npc.y) - 68 * zoom - Math.sin(G.animTime * 3.2) * 2.5, isTouchLayout ? 'A' : 'E', c.label);
    } else if (c && c.type === 'exitBuilding') {
      drawKeyPrompt(g, sx(I.exitPoint.x), sy(I.exitPoint.y) - 40 * zoom - Math.sin(G.animTime * 3.2) * 2.5, isTouchLayout ? 'A' : 'E', c.label);
    } else if (c && c.type === 'floorChange' && I.portal) {
      drawKeyPrompt(g, sx(I.portal.x), sy(I.portal.y) - 34 * zoom - Math.sin(G.animTime * 3.2) * 2.5, isTouchLayout ? 'A' : 'E', c.label);
    }
  }
  g.restore();
}

function getGpsRoute() {
  if (!roadGraph || !deliveries || !deliveries.activeRoute) return null;
  const target = getActiveTarget(deliveries);
  if (!target) return null;
  const from = { x: G.actorX, y: G.actorY };
  const key = [
    target.buildingId, target.kind,
    Math.round(from.x), Math.round(from.y),
    Math.round(target.x), Math.round(target.y)
  ].join('|');
  if (gpsRouteCache.key !== key) {
    gpsRouteCache.key = key;
    gpsRouteCache.route = findRoadRoute(roadGraph, from, { x: target.x, y: target.y });
  }
  return gpsRouteCache.route;
}

function formatGpsDistance(distance) {
  if (!Number.isFinite(distance)) return '';
  if (distance < 1000) return `${Math.max(5, Math.round(distance / 5) * 5)} m`;
  return `${(distance / 1000).toFixed(1).replace('.', ',')} km`;
}

function traceGpsPath(g, pts, radius = 18) {
  if (!pts.length) return;
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1], cur = pts[i], next = pts[i + 1];
    const d1 = Math.hypot(cur.x - prev.x, cur.y - prev.y);
    const d2 = Math.hypot(next.x - cur.x, next.y - cur.y);
    const r = Math.min(radius, d1 / 2, d2 / 2);
    if (r < 0.5) { g.lineTo(cur.x, cur.y); continue; }
    const ax = cur.x + (prev.x - cur.x) / d1 * r;
    const ay = cur.y + (prev.y - cur.y) / d1 * r;
    const bx = cur.x + (next.x - cur.x) / d2 * r;
    const by = cur.y + (next.y - cur.y) / d2 * r;
    g.lineTo(ax, ay);
    g.quadraticCurveTo(cur.x, cur.y, bx, by);
  }
  const last = pts[pts.length - 1];
  g.lineTo(last.x, last.y);
}

function drawGpsOverlay() {
  if (!world || !deliveries || !deliveries.activeRoute || !roadGraph) return;
  if (G.state !== 'playing' || G.modalOpen || G.inside) return;
  if (options.gps === 'none') return;
  const target = getActiveTarget(deliveries);
  if (!target) return;

  const g = ctx;
  const zoom = G.cam.zoom;
  const sx = (wx) => (wx - G.cam.x) * zoom + view.w / 2;
  const sy = (wy) => (wy - G.cam.y) * zoom + view.h / 2;
  const color = target.product.color;
  const route = getGpsRoute();
  const actorX = G.actorX, actorY = G.actorY;
  const blur = lowFx() ? 0 : 1;

  g.save();
  g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);

  if (options.gps === 'line') {
    if (!route || route.points.length < 2) { g.restore(); return; }
    const pts = route.points.map(([x, y]) => ({ x: sx(x), y: sy(y) }));
    g.lineCap = 'round';
    g.lineJoin = 'round';

    // Zachte schaduw zodat de lijn ook op licht asfalt duidelijk blijft.
    g.beginPath(); traceGpsPath(g, pts);
    g.strokeStyle = 'rgba(18, 46, 42, .24)';
    g.lineWidth = 13;
    g.stroke();

    // Gekleurde gloed + heldere kern: een lichtende routelijn over de weg.
    g.beginPath(); traceGpsPath(g, pts);
    g.strokeStyle = color;
    g.globalAlpha = 0.4;
    g.lineWidth = 14;
    g.shadowColor = color;
    g.shadowBlur = 18 * blur;
    g.stroke();

    g.beginPath(); traceGpsPath(g, pts);
    g.globalAlpha = 0.97;
    g.strokeStyle = '#fff9e9';
    g.lineWidth = 5.4;
    g.shadowColor = '#ffe6a3';
    g.shadowBlur = 8 * blur;
    g.stroke();

    g.beginPath(); traceGpsPath(g, pts);
    g.globalAlpha = 0.9;
    g.strokeStyle = color;
    g.lineWidth = 3;
    g.shadowBlur = 0;
    g.setLineDash([7, 18]);
    g.lineDashOffset = -G.animTime * 42;
    g.stroke();
    g.setLineDash([]);
  } else {
    const px = clamp(sx(actorX), 46, view.w - 46);
    const pyBase = sy(actorY);
    const lift = Math.max(64, 72 * zoom);
    const bob = Math.sin(G.animTime * 2.6) * 2.2;
    const py = clamp(pyBase - lift + bob, 92, view.h - 132);
    const angle = Math.atan2(target.y - actorY, target.x - actorX);
    const pulse = 0.5 + 0.5 * Math.sin(G.animTime * 4);
    const routeDistance = route ? route.distance : Math.hypot(target.x - actorX, target.y - actorY);

    g.translate(px, py);
    // zachte halo
    g.globalAlpha = 0.2 + pulse * 0.08;
    g.fillStyle = color;
    g.shadowColor = color;
    g.shadowBlur = 18 * blur;
    g.beginPath(); g.arc(0, 0, 25 + pulse * 1.8, 0, TAU); g.fill();

    // kompasring
    g.globalAlpha = 1;
    g.shadowColor = 'rgba(8, 26, 22, .34)';
    g.shadowBlur = 9 * blur;
    g.shadowOffsetY = 3;
    g.fillStyle = '#fff9ea';
    g.strokeStyle = color;
    g.lineWidth = 3.2;
    g.beginPath(); g.arc(0, 0, 17.5, 0, TAU); g.fill(); g.stroke();
    g.shadowColor = 'transparent';
    g.shadowBlur = 0;
    g.shadowOffsetY = 0;

    // richtingpijl naar de bestemming
    g.save();
    g.rotate(angle);
    g.beginPath();
    g.moveTo(12.5, 0); g.lineTo(-10, -9); g.lineTo(-4.6, 0); g.lineTo(-10, 9);
    g.closePath();
    g.fillStyle = '#f2b33d';
    g.fill();
    g.strokeStyle = '#70470e';
    g.lineWidth = 1.8;
    g.lineJoin = 'round';
    g.stroke();
    g.restore();

    // afstand boven de pijl
    drawPill(g, 0, -32, `${target.product.emoji} ${formatGpsDistance(routeDistance)}`, {
      size: 10.5, bg: 'rgba(18,44,42,.9)', border: color
    });
  }
  g.restore();
}

function drawDeliveryBeacon() {
  if (!deliveries || !deliveries.activeRoute || !world) return;
  const t = getActiveTarget(deliveries);
  if (!t) return;
  const g = ctx;
  const blur = lowFx() ? 0 : 1;
  const zoom = G.cam.zoom;
  const sx = (t.x - G.cam.x) * zoom + view.w / 2;
  const sy = (t.y - G.cam.y) * zoom + view.h / 2;
  const padX = 58, padTop = 92, padBottom = 118;
  const offscreen = sx < padX || sx > view.w - padX || sy < padTop || sy > view.h - padBottom;
  const ex = clamp(sx, padX, view.w - padX);
  const ey = clamp(sy, padTop, view.h - padBottom);
  const bob = Math.sin(G.animTime * 3) * 2.5;
  const color = t.product.color;
  const label = `${t.kind === 'pickup' ? 'LAAD' : 'LEVER'} ${qtyLabel(t.qty, t.product)} ${t.product.name.toLowerCase()}`;

  g.save();
  g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);

  if (offscreen) {
    const ang = Math.atan2(sy - ey, sx - ex);
    g.save();
    g.translate(ex, ey);
    g.rotate(ang);
    g.fillStyle = color;
    g.strokeStyle = '#fff8ea';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(15, 0); g.lineTo(-7, -8); g.lineTo(-3, 0); g.lineTo(-7, 8);
    g.closePath(); g.fill(); g.stroke();
    g.restore();
    drawPill(g, ex, ey - 24, `${t.product.emoji} ${label}`, { size: 11, bg: 'rgba(18,44,42,.9)', border: color });
  } else {
    const pulse = 0.5 + 0.5 * Math.sin(G.animTime * 4);
    // ground ring bij de deur
    g.save();
    g.strokeStyle = color;
    g.globalAlpha = 0.45 + 0.35 * pulse;
    g.lineWidth = 2.4;
    g.beginPath();
    g.ellipse(ex, ey, 16 + pulse * 7, 9 + pulse * 4, 0, 0, TAU);
    g.stroke();
    g.restore();
    // pin
    const py = ey - 86 + bob;
    g.save();
    g.translate(ex, py);
    g.shadowColor = 'rgba(8,26,22,.35)';
    g.shadowBlur = 10 * blur;
    g.shadowOffsetY = 4;
    g.fillStyle = 'rgba(255,250,238,.96)';
    g.strokeStyle = color;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(0, 0, 17, 0, TAU);
    g.fill();
    g.stroke();
    g.shadowColor = 'transparent';
    g.font = '17px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(t.product.emoji, 0, 1);
    g.beginPath();
    g.moveTo(-6, 15); g.lineTo(0, 25); g.lineTo(6, 15);
    g.closePath();
    g.fillStyle = color;
    g.fill();
    g.restore();
    drawPill(g, ex, py - 34, label, { size: 11.5, bg: 'rgba(18,44,42,.92)', border: color });
  }
  g.restore();
}

function renderInterior() {
  const s = G.inside;
  const I = s.interior;
  const tr = drawInteriorScene(ctx, s, view, G.env, G.animTime, isTouchLayout);
  drawInteriorLabels(s, I, tr.cx, tr.cy, tr.zoom);
}

function render() {
  // Modals bedekken het speelveld; de laatste frame blijft staan en er is
  // geen reden om de wereld elke frame opnieuw te tekenen.
  if (G.modalOpen) return;
  if (G.inside) { renderInterior(); return; }
  const env = G.env;
  const cam = G.cam;
  const zoom = cam.zoom;
  const dpr = view.dpr;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, view.w, view.h);
  ctx.fillStyle = '#2f7459';
  ctx.fillRect(0, 0, view.w, view.h);

  let shx = 0, shy = 0;
  if (G.shake > 0.003) {
    const s = G.shake * 13;
    shx = (Math.random() - 0.5) * s / zoom;
    shy = (Math.random() - 0.5) * s / zoom;
  }
  const cx = cam.x + shx, cy = cam.y + shy;
  const wx0 = cx - view.w / 2 / zoom, wx1 = cx + view.w / 2 / zoom;
  const wy0 = cy - view.h / 2 / zoom, wy1 = cy + view.h / 2 / zoom;
  view.x0 = wx0; view.x1 = wx1; view.y0 = wy0; view.y1 = wy1;
  const t = G.animTime;

  ctx.save();
  ctx.translate(view.w / 2, view.h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -cy);

  // ---- ground (sub-rect / mobile-safe tiles) ----
  if (groundCanvas) drawGround(ctx, groundCanvas, wx0, wy0, wx1, wy1);

  // ---- gather frame items ----
  const items = frameItems;
  items.length = 0;
  const m = 120;
  if (staticGrid) {
    staticQueryStamp++;
    const c0 = Math.floor((wx0 - m) / STATIC_GRID_SIZE);
    const c1 = Math.floor((wx1 + m) / STATIC_GRID_SIZE);
    const r0 = Math.floor((wy0 - m) / STATIC_GRID_SIZE);
    const r1 = Math.floor((wy1 + m) / STATIC_GRID_SIZE);
    for (let gy = r0; gy <= r1; gy++) {
      for (let gx = c0; gx <= c1; gx++) {
        const cell = staticGrid.get(gx + ',' + gy);
        if (!cell) continue;
        for (const it of cell) {
          if (it._qstamp === staticQueryStamp) continue;
          it._qstamp = staticQueryStamp;
          if (it.x1 < wx0 - m || it.x0 > wx1 + m || it.y1 < wy0 - m || it.y0 > wy1 + m) continue;
          items.push(it);
        }
      }
    }
  } else {
    for (const it of staticItems) {
      if (it.x1 < wx0 - m || it.x0 > wx1 + m || it.y1 < wy0 - m || it.y0 > wy1 + m) continue;
      items.push(it);
    }
  }
  for (const n of world.npcs) {
    if (n.x < wx0 - 70 || n.x > wx1 + 70 || n.y < wy0 - 90 || n.y > wy1 + 70) continue;
    items.push({ kind: 'npc', ref: n, sortY: n.y + 5 });
  }
  if (pedestrianSystem) {
    for (const p of pedestrianSystem.peds) {
      if (p.x < wx0 - 60 || p.x > wx1 + 60 || p.y < wy0 - 80 || p.y > wy1 + 60) continue;
      items.push({ kind: 'pedestrian', ref: p, sortY: p.y + 5 });
    }
  }
  for (const a of world.animals) {
    if (a.x < wx0 - 90 || a.x > wx1 + 90 || a.y < wy0 - 90 || a.y > wy1 + 90) continue;
    const off = a.type === 'duck' ? 2 : (a.type === 'chicken' ? 4 : 9);
    items.push({ kind: 'animal', ref: a, sortY: a.y + off });
  }
  const tr = G.truck;
  if (tr.x > wx0 - 100 && tr.x < wx1 + 100 && tr.y > wy0 - 100 && tr.y < wy1 + 100) {
    items.push({ kind: 'truck', ref: tr, sortY: tr.y + 10 });
  }
  if (G.trailer && G.trailer.x > wx0 - 120 && G.trailer.x < wx1 + 120 && G.trailer.y > wy0 - 120 && G.trailer.y < wy1 + 120) {
    items.push({ kind: 'trailer', ref: G.trailer, sortY: G.trailer.y + 8 });
  }
  if (!G.inTruck) {
    items.push({ kind: 'hero', ref: G.hero, sortY: G.hero.y + 8 });
  }
  if (traffic) {
    for (const v of traffic.vehicles) {
      if (v.x < wx0 - 90 || v.x > wx1 + 90 || v.y < wy0 - 90 || v.y > wy1 + 90) continue;
      items.push({ kind: 'traffic', ref: v, sortY: v.y + 8 });
    }
  }
  items.sort((a, b) => a.sortY - b.sortY);

  for (const it of items) {
    const r = it.ref;
    switch (it.kind) {
      case 'building': drawBuildingFast(ctx, r, env.night); break;
      case 'tree': drawTree(ctx, it.sprite, r, t, !lowFx()); break;
      case 'prop': drawPropFast(ctx, r, t, env.night); break;
      case 'lamp': drawLampFast(ctx, r, env.night); break;
      case 'boat': drawBoat(ctx, r, t); break;
      case 'npc': drawPerson(ctx, r.x, r.y, r.angle, { look: r.look, scale: r.scale || 1, time: t }); break;
      case 'pedestrian':
        drawPerson(ctx, r.x, r.y, r.angle, {
          look: r.look, scale: r.scale || 1, walkPhase: r.walkPhase, moving: r.moving, time: t
        });
        break;
      case 'animal': drawAnimal(ctx, r, t); break;
      case 'truck':
      case 'trailer':
      case 'traffic': drawVehicle(ctx, r, t); break;
      case 'hero':
        drawPerson(ctx, r.x, r.y, r.angle, {
          look: HERO_LOOK, scale: 1, walkPhase: r.walkPhase, moving: r.moving, time: t, hero: true
        });
        break;
    }
  }

  drawParticles(ctx);
  ctx.restore();

  // ---- dusk & night tint ----
  if (env.dusk > 0.02) {
    ctx.save();
    ctx.fillStyle = `rgba(255,118,64,${env.dusk * 0.1})`;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.restore();
  }
  if (env.night > 0.02) {
    ctx.save();
    ctx.fillStyle = `rgba(10,24,58,${env.night * 0.58})`;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.restore();
  }
  if (env.night > 0.03 || env.dusk > 0.03) {
    drawNightLights(wx0, wx1, wy0, wy1, zoom, cx, cy, env);
  }

  // ---- GPS, labels & prompts ----
  drawGpsOverlay();
  drawWorldLabels();
  drawDeliveryBeacon();
}

/* ------------------------------------------------------------------ */
/*  Update loop                                                        */
/* ------------------------------------------------------------------ */

const KEY_DIR = {
  w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down',
  a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right'
};
const ATTRACT_SPOTS = [[1090, 1020], [2210, 1775], [3450, 930], [1105, 1690], [2470, 1065]]
  .map(([x, y]) => [x * S, y * S]);
let attractT = 0;

const trafficCtx = {
  actorX: -9999, actorY: -9999,
  onTrafficHonk: () => {}
};

function updateViewBounds() {
  const z = G.cam.zoom;
  view.x0 = G.cam.x - view.w / 2 / z;
  view.x1 = G.cam.x + view.w / 2 / z;
  view.y0 = G.cam.y - view.h / 2 / z;
  view.y1 = G.cam.y + view.h / 2 / z;
}

function smoothCamera(dt, rate) {
  const k = 1 - Math.exp(-dt * rate);
  G.cam.x += (G.camTarget.x - G.cam.x) * k;
  G.cam.y += (G.camTarget.y - G.cam.y) * k;
  G.cam.zoom += (G.camTarget.zoom - G.cam.zoom) * k;
  clampCamera(G.cam);
}

function updateAttractCamera(dt) {
  const n = ATTRACT_SPOTS.length;
  const dwell = 8.5;
  const idx = Math.floor(attractT / dwell) % n;
  const nxt = (idx + 1) % n;
  const local = (attractT % dwell) / dwell;
  const f = smoothstep(0.74, 1, local);
  const a = ATTRACT_SPOTS[idx], b = ATTRACT_SPOTS[nxt];
  const z = titleZoom();
  let x = lerp(a[0], b[0], f);
  let y = lerp(a[1], b[1], f);
  if (!isTouchLayout) {
    x -= (view.w * 0.13) / z;
    y += 66;
  }
  x += Math.sin(attractT * 0.23) * 15;
  y += Math.cos(attractT * 0.19) * 9;
  G.camTarget.x = x;
  G.camTarget.y = y;
  G.camTarget.zoom = z;
  clampCamera(G.camTarget);
}

function updatePlayCamera(dt = 0) {
  const z = basePlayZoom();
  let targetSpeedZoom = 0;
  if (G.inTruck) {
    const tr = G.truck;
    const sr = clamp(Math.abs(tr.speed) / Math.max(1, activeStats().topSpeedPx), 0, 1);
    // Pas bij hogere snelheden langzaam uitzoomen zodat je meer van de wereld ziet.
    // Op desktop maximaal 20% verder uitgezoomd, op touch 15% om alles leesbaar te houden.
    const maxOut = isTouchLayout ? 0.15 : 0.20;
    targetSpeedZoom = smoothstep(0.08, 0.95, sr) * maxOut;
    const lead = 26 + tr.speed * 0.15;
    G.camTarget.x = tr.x + Math.cos(tr.angle) * lead;
    G.camTarget.y = tr.y + Math.sin(tr.angle) * lead;
  } else {
    G.camTarget.x = G.hero.x + G.hero.vx * 0.16;
    G.camTarget.y = G.hero.y + G.hero.vy * 0.16;
  }
  // De zoom-overgang krijgt een eigen, rustiger tempo dan het volgen van de camera.
  const kz = dt > 0 ? 1 - Math.exp(-dt * 1.5) : 0;
  G.speedZoom += (targetSpeedZoom - G.speedZoom) * kz;
  G.camTarget.zoom = z * (1 - G.speedZoom);
  clampCamera(G.camTarget);
}

function updateTitle(dt) {
  G.clock += dt * 1.8;
  attractT += dt;
  updateAttractCamera(dt);
  smoothCamera(dt, 2.0);
  updateViewBounds();
  if (traffic) {
    trafficCtx.actorX = -9999; trafficCtx.actorY = -9999;
    traffic.update(traffic, dt, trafficCtx);
  }
  updateAnimals(dt);
  updateEffects(dt, 0);
  updateParticles(dt);
  updatePartHist();
}

function updatePartHist() {
  // pacing helper: nothing to do, kept for clarity/extensibility
}

function update(dt) {
  pollGamepad(dt);
  G.animTime += dt;
  if (ready && G.state === 'playing') {
    G.saveAccum = (G.saveAccum || 0) + dt;
    if (G.saveAccum >= 6) {
      G.saveAccum = 0;
      saveGame();
    }
  }
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 1.9);
  if (G.hornCooldown > 0) G.hornCooldown = Math.max(0, G.hornCooldown - dt);
  if (G.trafficHonkCd > 0) G.trafficHonkCd = Math.max(0, G.trafficHonkCd - dt);
  G.env = computeEnv();

  if (G.state === 'title') {
    if (pedestrianSystem) pedestrianSystem.update(dt);
    updateTitle(dt);
    return;
  }
  if (G.state !== 'playing') return;

  const paused = !!G.modalOpen;
  if (!paused) {
    G.clock += dt * 3.6;
    G.env = computeEnv();
    syncDeliveries();

    const inputAllowed = !G.dialogue;
    if (G.inside) {
      let ix = 0, iy = 0;
      if (inputAllowed) {
        if (keys.left) ix -= 1;
        if (keys.right) ix += 1;
        if (keys.up) iy -= 1;
        if (keys.down) iy += 1;
        ix += joy.x + padState.move.x;
        iy += joy.y + padState.move.y;
        const m2 = Math.hypot(ix, iy);
        if (m2 > 1) { ix /= m2; iy /= m2; }
      }
      updateInteriorFoot(dt, ix, iy);
      updateAnimals(dt);
      if (pedestrianSystem) pedestrianSystem.update(dt);
      if (traffic) {
        trafficCtx.actorX = G.hero.x;
        trafficCtx.actorY = G.hero.y;
        traffic.update(traffic, dt, trafficCtx);
      }
      updateContext();
      updateHud();
      updateParticles(dt);
    } else {
    let truckThrottle = 0;
    if (G.inTruck) {
      const kUp = keys.up ? 1 : 0, kDown = keys.down ? 1 : 0;
      const kLeft = keys.left ? 1 : 0, kRight = keys.right ? 1 : 0;
      const tGas = inputAllowed && touchDrive.gas ? 1 : 0;
      const tBrake = inputAllowed && touchDrive.brake ? 1 : 0;
      const tLeft = inputAllowed && touchDrive.left ? 1 : 0;
      const tRight = inputAllowed && touchDrive.right ? 1 : 0;
      const pThrottle = inputAllowed ? padState.drive.throttle : 0;
      const pSteer = inputAllowed ? padState.drive.steer : 0;
      const throttle = clamp((kUp - kDown) + (tGas - tBrake) + pThrottle, -1, 1);
      const steer = clamp((kRight - kLeft) + (tRight - tLeft) + pSteer, -1, 1);
      truckThrottle = throttle;
      updateTruck(dt, throttle, steer);
      checkTrafficCollision(dt);
      updateFoot(0, 0, 0); // keep hero parked inside the truck
      G.actorX = G.truck.x;
      G.actorY = G.truck.y;
    } else {
      let ix = 0, iy = 0;
      if (inputAllowed) {
        if (keys.left) ix -= 1;
        if (keys.right) ix += 1;
        if (keys.up) iy -= 1;
        if (keys.down) iy += 1;
        ix += joy.x + padState.move.x;
        iy += joy.y + padState.move.y;
        const m2 = Math.hypot(ix, iy);
        if (m2 > 1) { ix /= m2; iy /= m2; }
      }
      updateFoot(dt, ix, iy);
    }
    updateAnimals(dt);
    if (pedestrianSystem) pedestrianSystem.update(dt);
    updateZone();

    if (traffic) {
      trafficCtx.actorX = G.actorX;
      trafficCtx.actorY = G.actorY;
      traffic.update(traffic, dt, trafficCtx);
    }

    updateContext();
    updateHud();
    updatePlayCamera(dt);
    smoothCamera(dt, 5.2);
    updateViewBounds();
    updateEffects(dt, truckThrottle);
    updateParticles(dt);
    }
  } else {
    if (G.modalOpen === 'modal-vehicles') updateShowroom(dt);
    updateContextUI(false);
    smoothCamera(dt, 3.5);
    // slow particles down but keep the world alive behind modals
    updateParticles(dt * 0.35);
  }
}

/* ------------------------------------------------------------------ */
/*  Input bindings                                                     */
/* ------------------------------------------------------------------ */

let joyResetFn = () => {};

function clearInputs() {
  keys.up = keys.down = keys.left = keys.right = false;
  joyResetFn();
  resetTouchDrive();
  resetPadInputs();
  if (G.inTruck) audio.setEngine(0, false);
}

function onKeyDown(e) {
  const k = (e.key || '').toLowerCase();
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const dir = KEY_DIR[k];
  if (dir) {
    keys[dir] = true;
    if (k.startsWith('arrow')) e.preventDefault();
  }
  if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
  if (e.repeat) return;
  if (k === 'enter' || k === ' ') {
    if (G.state === 'title') { startGame(); return; }
    if (G.state === 'playing' && !G.modalOpen) { doAction(); return; }
    if (G.modalOpen === 'modal-help') { closeHelp(); return; }
    if (G.modalOpen === 'modal-map') {
      if (k === 'enter' || k === ' ') { $('map-center').click(); }
      return;
    }
  }
  if (k === 'e') {
    if (G.state === 'playing' && !G.modalOpen) doAction();
    return;
  }
  if (k === 'c') {
    if (G.state === 'playing' && !G.modalOpen && !G.dialogue) toggleTrailerHitch();
    return;
  }
  if (k === 'f' || k === 'x') { horn(); return; }
  if (k === 'h') { if (G.state === 'playing') toggleHelp(); return; }
  if (k === 'o') { toggleOptions(); return; }
  if (k === 'escape') {
    if (G.modalOpen === 'modal-help') closeHelp();
    else if (G.modalOpen === 'modal-map') closeMap();
    else if (G.modalOpen === 'modal-routes') closeRoutes();
    else if (G.modalOpen === 'modal-options') closeOptions();
    else if (G.modalOpen === 'modal-vehicles') closeVehiclesModal();
    else if (G.modalOpen === 'modal-confirm') cancelResetSavedGame();
    else if (G.dialogue) closeDialogue();
    return;
  }
  if (G.modalOpen === 'modal-map' && (k === '+' || k === '=')) { zoomMap(1.35); return; }
  if (G.modalOpen === 'modal-map' && (k === '-' || k === '_')) { zoomMap(1 / 1.35); return; }
  if (k === 'k') { toggleMap(); return; }
  if (k === 'r') { toggleRoutes(); return; }
  if (k === 'm') { toggleSound(); return; }
  if (k === 't') { advanceClock(); return; }
}

function onKeyUp(e) {
  const k = (e.key || '').toLowerCase();
  const dir = KEY_DIR[k];
  if (dir) keys[dir] = false;
}

function onResize() {
  resize();
  if (ready && minimapBg) drawMinimap();
  if (G.modalOpen === 'modal-map') {
    clampMapView();
    drawBigMap();
  }
  if (G.state === 'title') {
    updateAttractCamera(0);
  } else {
    updatePlayCamera();
  }
}

function bindUI() {
  $('btn-start').addEventListener('click', startGame);
  $('btn-options').addEventListener('click', toggleOptions);
  $('opt-sound').addEventListener('click', toggleSound);
  $('opt-help').addEventListener('click', toggleHelp);
  $('opt-time').addEventListener('click', advanceClock);
  $('opt-reset').addEventListener('click', resetSavedGame);
  $('confirm-cancel').addEventListener('click', cancelResetSavedGame);
  $('confirm-ok').addEventListener('click', confirmResetSavedGame);
  $('minimap-wrap').addEventListener('click', toggleMap);
  $('btn-routes').addEventListener('click', toggleRoutes);
  $('rh-open-board').addEventListener('click', openRoutes);
  $('rh-abandon').addEventListener('click', abandonActiveRoute);
  $('routes-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-take]');
    if (btn && !btn.disabled) takeRoute(btn.getAttribute('data-take'));
  });
  $('routes-active').addEventListener('click', (e) => {
    if (e.target.closest('[data-abandon]')) abandonActiveRoute();
  });

  document.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-close');
      if (id === 'modal-help') closeHelp();
      else if (id === 'modal-map') closeMap();
      else if (id === 'modal-routes') closeRoutes();
      else if (id === 'modal-options') closeOptions();
      else if (id === 'modal-vehicles') closeVehiclesModal();
    });
  });
  bindVehicleModalUI();
  $('modal-options').addEventListener('click', (e) => {
    if (e.target === $('modal-options')) { closeOptions(); return; }
    const choice = e.target.closest('[data-gps]');
    if (choice) {
      setGpsMode(choice.getAttribute('data-gps'));
      audio.sfx('click');
    }
  });
  $('modal-help').addEventListener('click', (e) => {
    if (e.target === $('modal-help')) closeHelp();
  });
  $('modal-map').addEventListener('click', (e) => {
    if (e.target === $('modal-map')) closeMap();
  });
  $('modal-routes').addEventListener('click', (e) => {
    if (e.target === $('modal-routes')) closeRoutes();
  });
  $('modal-confirm').addEventListener('click', (e) => {
    if (e.target === $('modal-confirm')) cancelResetSavedGame();
  });
  $('map-zoom-in').addEventListener('click', () => { zoomMap(1.35); audio.sfx('click'); });
  $('map-zoom-out').addEventListener('click', () => { zoomMap(1 / 1.35); audio.sfx('click'); });
  $('map-center').addEventListener('click', () => {
    if (G.modalOpen !== 'modal-map') return;
    focusMapOnActor(Math.max(2.2, mapState.zoom));
    updateMapReadout(null);
    drawBigMap();
    audio.sfx('click');
  });
  setupMapControls();
  $('dialogue').addEventListener('click', (e) => {
    e.preventDefault();
    if (performance.now() < (G.dialogueGuard || 0)) return; // ignore the synthetic click that opened it
    if (G.state === 'playing' && G.dialogue) advanceDialogue();
  });

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clearInputs);
  const onPadChange = () => {
    pollGamepad(0);
    updateContextUI(true);
    if (G.dialogue) {
      $('dlg-more').textContent = (isHandheldLayout || padState.connected) ? 'A om verder te gaan · B sluit' : 'Klik of tik om verder te gaan';
    }
    if (padState.connected) syncPadFocus(true);
    else setPadFocus(null);
  };
  window.addEventListener('gamepadconnected', onPadChange);
  window.addEventListener('gamepaddisconnected', onPadChange);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    clearInputs();
    saveGame();
  });
  window.addEventListener('pagehide', () => saveGame());
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 250));

  // ---- virtual joystick ----
  const joyEl = $('joystick');
  const knob = $('joystick-knob');
  const joyReset = () => {
    joy.active = false;
    joy.pointerId = null;
    joy.x = 0; joy.y = 0;
    joyEl.classList.remove('active');
    knob.style.transform = 'translate(-50%, -50%)';
  };
  joyResetFn = joyReset;

  const joyMove = (e) => {
    if (!joy.active || e.pointerId !== joy.pointerId) return;
    const dx = e.clientX - joy.cx, dy = e.clientY - joy.cy;
    const d = Math.hypot(dx, dy);
    const maxR = joy.radius || 40;
    let kx = dx, ky = dy;
    if (d > maxR) { kx = dx / d * maxR; ky = dy / d * maxR; }
    knob.style.transform = `translate(calc(-50% + ${kx.toFixed(1)}px), calc(-50% + ${ky.toFixed(1)}px))`;
    const mag = Math.min(1, d / maxR);
    const adj = clamp((mag - 0.14) / 0.86, 0, 1);
    if (d > 0.001 && adj > 0) {
      joy.x = (dx / d) * adj;
      joy.y = (dy / d) * adj;
    } else {
      joy.x = 0; joy.y = 0;
    }
  };

  joyEl.addEventListener('pointerdown', (e) => {
    if (G.state !== 'playing' || G.modalOpen || G.dialogue) return;
    e.preventDefault();
    const rect = joyEl.getBoundingClientRect();
    joy.cx = rect.left + rect.width / 2;
    joy.cy = rect.top + rect.height / 2;
    joy.radius = Math.max(26, rect.width * 0.28);
    joy.active = true;
    joy.pointerId = e.pointerId;
    try { joyEl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    joyEl.classList.add('active');
    joyMove(e);
  });
  joyEl.addEventListener('pointermove', joyMove);
  joyEl.addEventListener('pointerup', (e) => { if (e.pointerId === joy.pointerId) joyReset(); });
  joyEl.addEventListener('pointercancel', (e) => { if (e.pointerId === joy.pointerId) joyReset(); });
  joyEl.addEventListener('lostpointercapture', () => { if (joy.active) joyReset(); });

  // ---- separate truck buttons: steer left/right, brake, gas ----
  const driveButtons = [
    ['btn-steer-left', 'left'],
    ['btn-steer-right', 'right'],
    ['btn-brake', 'brake'],
    ['btn-gas', 'gas']
  ];
  for (const [id, key] of driveButtons) {
    const btn = $(id);
    const pressDrive = (e) => {
      if (G.state !== 'playing' || G.modalOpen || G.dialogue || !G.inTruck) return;
      if (touchDrivePointers[key] !== null) return;
      e.preventDefault();
      touchDrivePointers[key] = e.pointerId;
      touchDrive[key] = true;
      btn.classList.add('pressed');
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    };
    const releaseDrive = (e) => {
      if (touchDrivePointers[key] !== e.pointerId) return;
      touchDrivePointers[key] = null;
      touchDrive[key] = false;
      btn.classList.remove('pressed');
    };
    btn.addEventListener('pointerdown', pressDrive);
    btn.addEventListener('pointerup', releaseDrive);
    btn.addEventListener('pointercancel', releaseDrive);
    btn.addEventListener('lostpointercapture', releaseDrive);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    btn.addEventListener('click', (e) => e.preventDefault());
  }

  const actionBtn = $('btn-action');
  actionBtn.addEventListener('pointerdown', () => {
    actionBtn.classList.add('pressed');
  });
  const releaseAction = () => actionBtn.classList.remove('pressed');
  actionBtn.addEventListener('pointerup', releaseAction);
  actionBtn.addEventListener('pointercancel', releaseAction);
  actionBtn.addEventListener('pointerleave', releaseAction);
  // Trigger on click so a modal opened from the action button cannot receive
  // the same tap's trailing click on its backdrop and close immediately.
  actionBtn.addEventListener('click', (e) => {
    e.preventDefault();
    releaseAction();
    if (G.state === 'title') { startGame(); return; }
    doAction();
  });

  $('btn-horn').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    horn();
  });
  $('btn-horn').addEventListener('contextmenu', (e) => e.preventDefault());
}

/* ------------------------------------------------------------------ */
/*  Boot & main loop                                                   */
/* ------------------------------------------------------------------ */

let lastErrLog = 0;

function loop(now) {
  const rawDt = Math.max(0, (now - lastFrame) / 1000);
  const frameDt = Math.min(0.15, Math.max(0.0001, rawDt));
  lastFrame = now;
  try {
    // Bij lage fps in kleine stappen simuleren: de spelwereld blijft dan op
    // echte tijd lopen in plaats van in slow-motion te raken.
    let remaining = frameDt;
    while (remaining > 0.00001) {
      const step = Math.min(0.05, remaining);
      update(step);
      remaining -= step;
    }
    updateAdaptiveQuality(rawDt);
    render();
    if (ready && G.state === 'playing' && !G.modalOpen && !G.inside) {
      G.minimapAccum = (G.minimapAccum || 0) + frameDt;
      if (G.minimapAccum >= 0.12) {
        G.minimapAccum = 0;
        drawMinimap();
      }
    }
  } catch (err) {
    if (now - lastErrLog > 1000) {
      console.error('WEGWIJS loop error:', err);
      lastErrLog = now;
    }
  }
  requestAnimationFrame(loop);
}

function waitForPaint(ms = 300) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    const timer = setTimeout(finish, ms);
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        clearTimeout(timer);
        finish();
      }));
    } else {
      clearTimeout(timer);
      finish();
    }
  });
}

async function boot() {
  loadOptions();
  resize();
  initGlows();
  bindUI();
  G.env = computeEnv();
  syncOptionsUI();

  const loadingEl = $('title-loading');
  // Let the browser paint the title overlay before the heavy lifting starts.
  // Some kiosk/embedded browsers throttle rAF until after the first paint, so
  // never block startup on it indefinitely.
  await waitForPaint();
  if (loadingEl) loadingEl.textContent = 'De vallei wordt getekend…';
  await new Promise((r) => setTimeout(r, 40));

  world = buildWorld();
  world.solidGrid = buildSolidGrid(world);
  floor = buildFloor(world);
  roadGraph = buildRoadGraph(world.roads);
  deliveryCatalog = createCatalog(world);
  deliveries = createDeliveryState(deliveryCatalog, G.clock, 11, activeCapacity());
  loadGame();
  G.env = computeEnv();
  SPR_SS = isHandheldLayout ? 1 : 2;
  sprites = createTreeSprites(SPR_SS);
  for (const n of world.npcs) n.angle = n.facing ?? PI / 2;
  buildMinimapBg();
  buildStaticItems();
  updateZone(true);

  if (loadingEl) loadingEl.textContent = 'De wegen worden geasfalteerd…';
  await new Promise((r) => setTimeout(r, 30));
  groundCanvas = buildGround(world, floor, sprites, {
    tiled: isTouchLayout,
    handheld: isHandheldLayout
  });
  pedestrianSystem = createPedestrianSystem(world);
  traffic = createTraffic(world);
  trafficCtx.onTrafficHonk = (v) => {
    if (G.state !== 'playing' || G.modalOpen) return;
    if (G.trafficHonkCd > 0) return;
    G.trafficHonkCd = 7;
    audio.sfx('hornShort');
    addFloatText(v.x, v.y - 30, 'Toet!', '#fff0d0');
  };

  // initial title camera
  attractT = 0;
  updateAttractCamera(0);
  G.cam.x = G.camTarget.x;
  G.cam.y = G.camTarget.y;
  G.cam.zoom = G.camTarget.zoom;
  clampCamera(G.cam);
  updateViewBounds();
  drawMinimap();
  syncOptionsUI();
  updateSaveUI();

  ready = true;
  if (loadingEl) loadingEl.textContent = 'Klaar voor vertrek!';
  window.__wegwijs = {
    G, startGame,
    get world() { return world; },
    get floor() { return floor; },
    get view() { return view; },
    get staticItems() { return staticItems; },
    get traffic() { return traffic; },
    get pedestrians() { return pedestrianSystem ? pedestrianSystem.peds : []; },
    get pedestrianSystem() { return pedestrianSystem; },
    get mapState() { return mapState; },
    get inside() { return G.inside; },
    get interiors() { return interiorCache; },
    get deliveries() { return deliveries; },
    get deliveryCatalog() { return deliveryCatalog; },
    get activeTarget() { return deliveries ? getActiveTarget(deliveries) : null; },
    get roadGraph() { return roadGraph; },
    get options() { return options; },
    get gpsRoute() { return getGpsRoute(); },
    optionsState: options,
    loadOptions, setGpsMode,
    enterBuilding, exitBuilding, getInteriorFor, useFloorPortal,
    openRoutes, closeRoutes, takeRoute, abandonActiveRoute,
    openOptions, closeOptions, toggleOptions,
    renderRoutesPanel, updateDeliveryUI,
    saveGame, loadGame, resetSavedGame,
    get saveLoaded() { return saveLoaded; },
    get perf() { return perf; }
  };

  if (pendingStart) {
    pendingStart = false;
    startGame();
  }
  lastFrame = performance.now();
  requestAnimationFrame(loop);
}

boot().catch((err) => {
  console.error('WEGWIJS boot error:', err);
  const el = $('title-loading');
  if (el) el.textContent = 'Er ging iets mis bij het laden. Herlaad de pagina.';
});
