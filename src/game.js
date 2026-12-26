/* ==========================================================================
   WEGWIJS · Zonnevallei — main game
   ========================================================================== */
import {
  TAU, PI, clamp, lerp, smoothstep, formatTime, roundRectPath, angleLerp
} from './utils.js';
import { jobs as baseJobs, collectibleDefs, depots, zones, buildingFront } from './data.js';
import {
  buildWorld, buildSolidGrid, circleHitsSolid, WORLD_W, WORLD_H, WORLD_SCALE
} from './world.js';
import { buildFloor, circleTouchesWater, insideWorld } from './floor.js';
import { createTreeSprites, treeSpriteKey } from './sprites.js';
import { buildGround, GROUND_SCALE } from './ground.js';
import {
  drawBuilding, drawPerson, HERO_LOOK, drawCollectible, drawJobMarker, drawVehicle,
  drawProp, drawTree, drawLamp, drawBoat, drawAnimal
} from './art.js';
import { createTraffic } from './traffic.js';
import { GameAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
const body = document.body;
const audio = new GameAudio();
const S = WORLD_SCALE;
// Job definitions in data.js are authored in base-valley coordinates; the
// playable world (and all targets/markers) use the scaled valley.
const jobs = baseJobs.map((j) => ({ ...j, target: [j.target[0] * S, j.target[1] * S] }));

/* ------------------------------------------------------------------ */
/*  Persistent state                                                   */
/* ------------------------------------------------------------------ */

const view = { w: window.innerWidth, h: window.innerHeight, dpr: 1 };
let world = null, floor = null, sprites = null, groundCanvas = null, staticItems = [], minimapBg = null;
let traffic = null, ready = false, pendingStart = false;
let lastFrame = 0;

const glowCache = {};

const firstDepot = depots.find((d) => d.id === 'centrum') || depots[0] || null;
const firstRoute = firstDepot && firstDepot.routes ? firstDepot.routes[0] : null;
const initialJobIndex = Math.max(0, jobs.findIndex((j) => j.id === (firstRoute && firstRoute.job)));
const initialRoute = firstRoute
  ? { depotId: firstDepot.id, job: firstRoute.job, seconds: firstRoute.seconds, pay: firstRoute.pay }
  : null;

const G = {
  state: 'title',
  animTime: 0,
  time: 0,              // simulated play time in seconds (pauses during modals)
  playedSeconds: 0,
  clock: 9 * 60 + 30,   // in-game minutes
  money: 0,
  parcels: 0,
  collected: new Set(),
  completedJobs: [],
  jobIndex: initialJobIndex,
  activeRoute: initialRoute,
  depotTab: firstDepot ? firstDepot.id : null,
  jobStart: 0,
  jobTimes: [],
  inTruck: false,
  modalOpen: null,
  dialogue: null,
  ctx: null,
  // Spawn points move with the scaled valley; the truck keeps its local size.
  hero: { x: 1300 * S, y: 1214 * S, vx: 0, vy: 0, angle: PI * 0.5, walkPhase: 0, moving: false },
  // Parked in the loading lane just north of the main road, facing west toward the bakery court.
  truck: { x: 1300 * S, y: 1276 * S, angle: PI, speed: 0, steer: 0, braking: false, kind: 'hero', color: '#f2b33d', len: 92, wid: 42 },
  cam: { x: 1080 * S, y: 1020 * S, zoom: 0.8 },
  camTarget: { x: 1080 * S, y: 1020 * S, zoom: 0.8 },
  shake: 0,
  zoneId: null,
  actorX: 1300 * S, actorY: 1214 * S,
  particles: [],
  floatTexts: [],
  flags: { enteredTruck: false, helpedTruck: false, foundFirst: false, deliveredFirst: false },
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

/* ------------------------------------------------------------------ */
/*  Input                                                              */
/* ------------------------------------------------------------------ */

const keys = {};
const joy = { active: false, pointerId: null, x: 0, y: 0, cx: 0, cy: 0, radius: 46 };
const touchDrive = { left: false, right: false, gas: false, brake: false };
const touchDrivePointers = { left: null, right: null, gas: null, brake: null };

function resetTouchDrive() {
  touchDrive.left = touchDrive.right = touchDrive.gas = touchDrive.brake = false;
  for (const key of Object.keys(touchDrivePointers)) touchDrivePointers[key] = null;
  document.querySelectorAll('.drive-btn.pressed').forEach((el) => el.classList.remove('pressed'));
}

function detectTouch() {
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const noHover = window.matchMedia && window.matchMedia('(hover: none)').matches;
  const params = new URLSearchParams(location.search);
  const forceTouch = params.get('touch') === '1';
  const forceKey = params.get('touch') === '0';
  isTouchLayout = forceTouch || (!forceKey && (coarse || (noHover && window.innerWidth <= 1024) || window.innerWidth <= 900));
  body.classList.toggle('touch-ui', isTouchLayout);
}

/* ------------------------------------------------------------------ */
/*  View / camera helpers                                              */
/* ------------------------------------------------------------------ */

function resize() {
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  view.dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(view.w * view.dpr);
  canvas.height = Math.round(view.h * view.dpr);
  detectTouch();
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
  rock: 8, bin: 5, hydrant: 4, barrel: 6, rope: 2, buoy: 2, woodpile: 6, picnicbasket: 4
};

function addStatic(kind, ref, sortY, x, y, x0, y0, x1, y1, extra = {}) {
  staticItems.push({ kind, ref, sortY, x, y, x0, y0, x1, y1, ...extra });
}

function buildStaticItems() {
  staticItems = [];
  for (const b of world.buildings) {
    const pad = 26;
    addStatic('building', b, b.y + b.h + 18, b.x + b.w / 2, b.y + b.h / 2, b.x - pad, b.y - pad, b.x + b.w + pad, b.y + b.h + 40, {});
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
}

function closeModal(id) {
  if (G.modalOpen !== id) return;
  const el = $(id);
  if (el) el.classList.add('hidden');
  G.modalOpen = null;
  body.classList.remove('modal-open');
  clearInputs();
}

function closeHelp() {
  if (G.modalOpen !== 'modal-help') return;
  closeModal('modal-help');
  audio.sfx('click');
}

function toggleHelp() {
  if (G.modalOpen === 'modal-help') { closeHelp(); return; }
  if (G.state !== 'playing' || G.modalOpen) return;
  if (G.dialogue) closeDialogue();
  openModal('modal-help');
  audio.sfx('click');
  audio.setEngine(0, false);
}

/* ------------------------------------------------------------------ */
/*  Depot & route selection                                            */
/* ------------------------------------------------------------------ */

function depotById(id) {
  return depots.find((d) => d.id === id) || null;
}

function depotShortName(id) {
  const depot = depotById(id);
  return depot ? depot.short : '';
}

function routeInfoFor(depotId, jobId) {
  const depot = depotById(depotId);
  if (!depot) return null;
  const route = depot.routes.find((r) => r.job === jobId);
  if (!route) return null;
  return { depotId: depot.id, job: route.job, seconds: route.seconds, pay: route.pay };
}

function activeRouteInfo() {
  const job = jobs[G.jobIndex];
  if (!job) return null;
  if (G.activeRoute && G.activeRoute.job === job.id) {
    const fresh = routeInfoFor(G.activeRoute.depotId, G.activeRoute.job);
    if (fresh) return fresh;
  }
  for (const depot of depots) {
    const route = depot.routes.find((r) => r.job === job.id);
    if (route) return { depotId: depot.id, job: route.job, seconds: route.seconds, pay: route.pay };
  }
  return { depotId: null, job: job.id, seconds: job.bonusTime, pay: job.pay };
}

function nextAvailableRoute(preferredDepotId) {
  const isDone = (jobId) => G.completedJobs.includes(jobId);
  const preferred = depotById(preferredDepotId);
  if (preferred) {
    const route = preferred.routes.find((r) => !isDone(r.job));
    if (route) return { depotId: preferred.id, job: route.job, seconds: route.seconds, pay: route.pay };
  }
  for (const depot of depots) {
    const route = depot.routes.find((r) => !isDone(r.job));
    if (route) return { depotId: depot.id, job: route.job, seconds: route.seconds, pay: route.pay };
  }
  return null;
}

function renderDepotModal() {
  const depot = depotById(G.depotTab) || depots[0];
  if (!depot) return;
  G.depotTab = depot.id;
  $('depot-title').textContent = `Kies je rit bij ${depot.short}`;
  $('depot-blurb').textContent = depot.blurb;

  const tabsEl = $('depot-tabs');
  tabsEl.textContent = '';
  for (const d of depots) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.id = `depot-tab-${d.id}`;
    tab.className = 'depot-tab' + (d.id === depot.id ? ' active' : '');
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', d.id === depot.id ? 'true' : 'false');
    tab.dataset.depot = d.id;
    const name = document.createElement('span');
    name.textContent = d.short;
    const place = document.createElement('small');
    place.textContent = d.place;
    tab.append(name, place);
    tab.addEventListener('click', () => {
      if (G.modalOpen !== 'modal-depot' || G.depotTab === d.id) return;
      G.depotTab = d.id;
      audio.sfx('click');
      renderDepotModal();
    });
    tabsEl.appendChild(tab);
  }

  const routesEl = $('depot-routes');
  routesEl.textContent = '';
  const activeRoute = activeRouteInfo();
  let available = 0;
  for (const r of depot.routes) {
    const job = jobs.find((j) => j.id === r.job);
    if (!job) continue;
    const completed = G.completedJobs.includes(r.job);
    const isActive = !!activeRoute && activeRoute.job === r.job && !completed;
    if (!completed) available++;

    const card = document.createElement('button');
    card.type = 'button';
    card.id = `route-${depot.id}-${r.job}`;
    card.className = 'route-card' + (completed ? ' completed' : '') + (isActive ? ' active' : '');
    card.dataset.job = r.job;
    card.dataset.route = r.job;
    card.dataset.depot = depot.id;
    card.disabled = completed;
    card.setAttribute('aria-label', `${job.title}, verwachte tijd ${r.seconds} seconden, vergoeding € ${r.pay}`);

    const main = document.createElement('span');
    main.className = 'route-main';
    const title = document.createElement('span');
    title.className = 'route-job';
    title.textContent = job.title;
    const meta = document.createElement('span');
    meta.className = 'route-meta';
    meta.textContent = `${job.place} · ${job.cargo}`;
    const status = document.createElement('span');
    status.className = 'route-status';
    if (completed) status.textContent = 'Bezorgd';
    else if (isActive) status.textContent = activeRoute.depotId === depot.id ? 'Actieve rit' : `Actief vanaf ${depotShortName(activeRoute.depotId)}`;
    else status.textContent = 'Kies deze rit';
    main.append(title, meta, status);

    const stats = document.createElement('span');
    stats.className = 'route-stats';
    const timeStat = document.createElement('span');
    timeStat.className = 'route-stat';
    timeStat.title = `${r.seconds} seconden verwacht`;
    const timeLabel = document.createElement('small');
    timeLabel.textContent = 'Verwacht';
    const timeValue = document.createElement('b');
    timeValue.textContent = `${r.seconds} s`;
    timeStat.append(timeLabel, timeValue);
    const payStat = document.createElement('span');
    payStat.className = 'route-stat pay';
    const payLabel = document.createElement('small');
    payLabel.textContent = 'Vergoeding';
    const payValue = document.createElement('b');
    payValue.textContent = `€ ${r.pay}`;
    payStat.append(payLabel, payValue);
    stats.append(timeStat, payStat);

    card.append(main, stats);
    card.addEventListener('click', () => chooseDepotRoute(depot.id, r.job));
    routesEl.appendChild(card);
  }
  $('depot-empty').classList.toggle('hidden', available > 0);
}

function openDepotModal(depotId) {
  if (G.state !== 'playing' || G.modalOpen) return;
  if (G.dialogue) closeDialogue();
  G.depotTab = depotById(depotId) ? depotId : (firstDepot ? firstDepot.id : null);
  openModal('modal-depot');
  renderDepotModal();
  audio.sfx('click');
  updateContextUI(true);
}

function closeDepotModal() {
  if (G.modalOpen !== 'modal-depot') return;
  closeModal('modal-depot');
  G.ctx = null;
  audio.sfx('click');
  updateContextUI(true);
}

function chooseDepotRoute(depotId, jobId) {
  if (G.modalOpen !== 'modal-depot') return;
  const route = routeInfoFor(depotId, jobId);
  const jobIdx = jobs.findIndex((j) => j.id === jobId);
  if (!route || jobIdx < 0) return;
  if (G.completedJobs.includes(jobId)) { audio.sfx('deny'); return; }
  const current = activeRouteInfo();
  const sameActive = !!current && current.depotId === depotId && current.job === jobId && G.jobIndex === jobIdx;
  if (sameActive) { closeDepotModal(); return; }
  G.activeRoute = { ...route };
  G.jobIndex = jobIdx;
  G.jobStart = G.time;
  closeDepotModal();
  updateHud();
  audio.sfx('pickup');
  pulseObjective();
  toast(`Rit gekozen: ${jobs[jobIdx].title} · ${route.seconds}s · €${route.pay}`, 'gold');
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

function toggleSound() {
  audio.init();
  audio.setMuted(!audio.muted);
  $('sound-icon').classList.toggle('muted', audio.muted);
  if (!audio.muted) { audio.resume(); audio.sfx('click'); }
  toast(audio.muted ? 'Geluid uit' : 'Geluid aan', 'teal');
}

function advanceClock() {
  if (G.state !== 'playing' || G.modalOpen) return;
  G.clock += 90;
  audio.sfx('click');
  const env = computeEnv();
  toast(`Tijd versneld · ${formatTime(G.clock)}${env.night > 0.5 ? ' · de lantaarns branden' : ''}`, 'teal');
}

/* ------------------------------------------------------------------ */
/*  Start, transition & ending                                         */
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
  $('btn-start').blur();
  G.jobStart = G.time;
  G.camTarget.zoom = basePlayZoom();
  G.cam.zoom = Math.min(G.cam.zoom, basePlayZoom());
  updateZone(true);
  pulseObjective();
  updateHud();
  setTimeout(() => {
    if (G.state !== 'playing' || G.inTruck) return;
    toast('Welkom, Bram! Stap in je truck en begin aan rit 1.', 'teal');
  }, 650);
}

function pulseObjective() {
  const c = $('objective-card');
  if (!c) return;
  c.classList.remove('pulse');
  void c.offsetWidth;
  c.classList.add('pulse');
}

const NAME_PREFIXES = /^(Mevrouw|Meneer|De|Het|Bakker|Boerin|Kampeerbaas|Wandelster|Strandgast|Imker|Opa)\s+/;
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
    toast(G.jobIndex < jobs.length ? 'Je zit achter het stuur! Volg de gouden pijl naar de ring.' : 'Je zit achter het stuur. Veel rijplezier!', 'teal');
  }
  addFloatText(G.truck.x, G.truck.y - 40, 'Vroem!', '#fff6dc');
  audio.setEngine(0.15, true);
  G.engineTimer = 0;
  updateContextUI(true);
  updateHud();
}

function exitTruck() {
  if (!G.inTruck) return;
  const tr = G.truck;
  const cos = Math.cos(tr.angle), sin = Math.sin(tr.angle);
  const offsets = [
    [0, 47], [0, -47], [-63, 0], [63, 0],
    [-44, 50], [-44, -50], [48, 50], [48, -50],
    [-86, 0], [86, 0], [-86, 44], [86, -44]
  ];
  let spot = null;
  for (const [lx, ly] of offsets) {
    const wx = tr.x + cos * lx - sin * ly;
    const wy = tr.y + sin * lx + cos * ly;
    if (footFree(wx, wy)) { spot = [wx, wy]; break; }
  }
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
}

function completeDelivery() {
  if (G.inTruck === false) return;
  const job = jobs[G.jobIndex];
  if (!job) return;
  const tr = G.truck;
  const d = Math.hypot(tr.x - job.target[0], tr.y - job.target[1]);
  if (d > job.radius + 10) {
    audio.sfx('deny');
    toast('Rij eerst in de gouden ring!', 'coral');
    return;
  }
  const route = activeRouteInfo();
  const expectedSeconds = route ? route.seconds : job.bonusTime;
  const basePay = route ? route.pay : job.pay;
  const jobTime = G.time - G.jobStart;
  const timed = jobTime <= expectedSeconds;
  const bonus = timed ? 10 : 0;
  const pay = basePay + bonus;
  G.money += pay;
  if (!G.completedJobs.includes(job.id)) G.completedJobs.push(job.id);
  G.jobTimes.push(jobTime);
  resetTouchDrive();
  tr.speed = 0;
  tr.braking = false;
  audio.setEngine(0, false);
  audio.sfx('complete');
  G.shake = Math.max(G.shake, 0.22);
  spawnConfetti(tr.x, tr.y - 8, 80);
  spawnSparkles(tr.x, tr.y - 10, 18, '#ffe27a');
  addFloatText(tr.x, tr.y - 46, `+ €${pay}`, '#ffe27a');

  const allDone = G.completedJobs.length >= jobs.length;
  $('job-modal-kicker').textContent = `Rit ${G.completedJobs.length} van ${jobs.length} voltooid`;
  $('job-modal-title').textContent = timed ? 'Supersnel bezorgd!' : 'Bezorgd!';
  $('job-modal-sub').textContent = job.note + (timed ? ' En netjes binnen de verwachte tijd!' : ' De volgende keer vast binnen de verwachte tijd.');
  $('job-pay').textContent = `€ ${basePay}`;
  $('job-bonus').textContent = timed ? '+ € 10' : '–';
  $('job-bonus-row').classList.toggle('off', !timed);
  $('job-total').textContent = `€ ${pay}`;
  $('btn-job-continue').textContent = allDone ? 'Voltooien' : 'Volgende rit';
  openModal('modal-job');
  G.ctx = null;
  updateContextUI(true);
}

function onJobContinue() {
  if (G.modalOpen !== 'modal-job') return;
  const currentDepotId = G.activeRoute ? G.activeRoute.depotId : null;
  closeModal('modal-job');
  audio.sfx('click');
  if (G.completedJobs.length >= jobs.length) {
    G.jobIndex = jobs.length;
    G.activeRoute = null;
    updateZone(true);
    showEnding();
    return;
  }
  const next = nextAvailableRoute(currentDepotId);
  if (next) {
    G.activeRoute = { ...next };
    G.jobIndex = jobs.findIndex((j) => j.id === next.job);
    G.jobStart = G.time;
    pulseObjective();
    const nextJob = jobs[G.jobIndex];
    toast(`Nieuwe rit: ${nextJob.title} · ${next.seconds}s · €${next.pay}`, 'gold');
    G.camTarget.zoom = basePlayZoom() * (G.inTruck ? 0.95 : 1);
  }
  updateContextUI(true);
  updateHud();
}

function showEnding() {
  updateHud();
  $('ending-money').textContent = `€ ${G.money}`;
  $('ending-parcels').textContent = `${G.parcels} / ${collectibleDefs.length}`;
  $('ending-time').textContent = `${Math.max(1, Math.round(G.playedSeconds / 60))} min`;
  const left = collectibleDefs.length - G.parcels;
  $('ending-note').textContent = left <= 0
    ? 'Je hebt alle 16 verloren pakketjes gevonden! De hele vallei is je dankbaar.'
    : (left === 1
      ? 'Er ligt nog 1 pakketje verstopt in de vallei. Blijf rondrijden om het te vinden!'
      : `Er liggen nog ${left} pakketjes verstopt in de vallei. Blijf rondrijden om ze allemaal te vinden!`);
  resetTouchDrive();
  openModal('modal-ending');
  audio.setEngine(0, false);
  audio.sfx('complete');
  setTimeout(() => spawnConfetti(G.actorX, G.actorY - 10, 110), 120);
}

/* ------------------------------------------------------------------ */
/*  Player actions                                                     */
/* ------------------------------------------------------------------ */

function doAction() {
  if (G.state !== 'playing' || G.modalOpen) return;
  if (G.dialogue) { advanceDialogue(); return; }
  const c = G.ctx;
  if (!c) return;
  if (c.type === 'npc') {
    const n = c.npc;
    n.angle = Math.atan2(G.hero.y - n.y, G.hero.x - n.x);
    const pages = n.talk(G) || ['...'];
    openDialogue(n.name, n.role, pages, initialFor(n.name));
  } else if (c.type === 'sign') {
    openDialogue(c.sign.title, 'Bord', [c.sign.text], 'i');
  } else if (c.type === 'truck') {
    enterTruck();
  } else if (c.type === 'exit') {
    exitTruck();
  } else if (c.type === 'deliver') {
    completeDelivery();
  } else if (c.type === 'depot') {
    openDepotModal(c.depot.id);
  }
}

function horn() {
  if (G.state !== 'playing' || G.modalOpen) return;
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
  if (obbDist(x, y, G.truck.x, G.truck.y, G.truck.angle, 46, 21) <= 11.5) return false;
  return true;
}

function truckFits(x, y, angle) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  for (const [off, r] of [[0, 20], [22, 16], [-22, 16], [34, 12], [-34, 12]]) {
    const px = x + cos * off, py = y + sin * off;
    if (!insideWorld(px, py, r + 3)) return false;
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

function updateTruck(dt, throttle, steer) {
  const tr = G.truck;
  const onPaved = floor.sample(tr.x, tr.y).paved;
  const maxF = onPaved ? 332 : 192;
  const maxR = onPaved ? 138 : 108;
  const accel = onPaved ? 260 : 205;
  const brake = 580;
  const drag = onPaved ? 52 : 135;

  if (throttle > 0.04) {
    if (tr.speed < -2) tr.speed = Math.min(0, tr.speed + brake * throttle * dt);
    else tr.speed = Math.min(maxF, tr.speed + accel * throttle * dt * (1 - 0.4 * clamp(tr.speed / maxF, 0, 1)));
  } else if (throttle < -0.04) {
    if (tr.speed > 2) tr.speed = Math.max(0, tr.speed + brake * throttle * dt);
    else tr.speed = Math.max(-maxR, tr.speed + accel * 0.8 * throttle * dt);
  } else {
    const d = drag * dt;
    if (Math.abs(tr.speed) <= d) tr.speed = 0;
    else tr.speed -= Math.sign(tr.speed) * d;
  }
  if (tr.speed > maxF) tr.speed = Math.max(maxF, tr.speed - brake * dt);
  if (tr.speed < -maxR) tr.speed = Math.min(-maxR, tr.speed + brake * dt);

  tr.braking = (throttle < -0.05 && tr.speed > 4) || (Math.abs(throttle) <= 0.05 && Math.abs(tr.speed) > 12) || (throttle > 0.05 && tr.speed < -4);

  const sp = Math.abs(tr.speed);
  if (Math.abs(steer) > 0.03 && sp > 3) {
    const grip = clamp(sp / 92, 0, 1);
    const hiDamp = 1 - 0.3 * clamp((sp - 110) / (maxF - 110), 0, 1);
    const turn = 2.45 * Math.pow(grip, 0.68) * hiDamp * Math.sign(tr.speed);
    const newAngle = tr.angle + steer * turn * dt;
    if (truckFits(tr.x, tr.y, newAngle)) tr.angle = newAngle;
    else tr.speed *= 0.94;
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
  G.actorX = tr.x;
  G.actorY = tr.y;
}

function checkTrafficCollision(dt) {
  if (G.crashCd > 0) G.crashCd = Math.max(0, G.crashCd - dt);
  if (!G.inTruck || !traffic) return;
  const tr = G.truck;
  for (const v of traffic.vehicles) {
    if (Math.abs(v.x - tr.x) > 86 || Math.abs(v.y - tr.y) > 86) continue;
    const d = Math.hypot(v.x - tr.x, v.y - tr.y);
    if (d < 44 && G.crashCd <= 0 && Math.abs(tr.speed) > 40) {
      G.crashCd = 0.7;
      tr.speed = -tr.speed * 0.34;
      G.shake = Math.max(G.shake, 0.42);
      audio.sfx('thud');
      spawnSparkles((tr.x + v.x) / 2, (tr.y + v.y) / 2, 9, '#ffe3a8');
      addFloatText(tr.x, tr.y - 42, 'Bots!', '#ffdcc2');
      break;
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Collectibles, context, zone                                        */
/* ------------------------------------------------------------------ */

function collectParcel(c) {
  if (G.collected.has(c.id)) return;
  G.collected.add(c.id);
  G.parcels++;
  G.money += 5;
  audio.sfx('pickup');
  spawnSparkles(c.x, c.y - 6, 16, '#ffe27a');
  addFloatText(c.x, c.y - 28, '+ €5', '#ffe27a');
  toast(`Pakketje gevonden: ${c.name} · +€5`, 'gold');
  if (!G.flags.foundFirst) {
    G.flags.foundFirst = true;
    setTimeout(() => {
      if (G.state !== 'playing') return;
      const left = collectibleDefs.length - G.parcels;
      if (left > 0) toast(`Er ${left === 1 ? 'ligt nog 1 pakketje' : `liggen nog ${left} pakketjes`} verstopt in de vallei.`, 'teal');
    }, 2000);
  }
}

function updateCollectibles() {
  const ax = G.actorX, ay = G.actorY;
  const rad = G.inTruck ? 58 : 42;
  const r2 = rad * rad;
  for (const c of world.collectibles) {
    if (G.collected.has(c.id)) continue;
    const dx = c.x - ax, dy = c.y - ay;
    if (dx * dx + dy * dy < r2) collectParcel(c);
  }
}

function computeContext() {
  if (G.modalOpen || G.dialogue || G.state !== 'playing') return null;
  if (G.inTruck) {
    const tr = G.truck;
    const job = jobs[G.jobIndex];
    if (job) {
      const d = Math.hypot(tr.x - job.target[0], tr.y - job.target[1]);
      if (d <= job.radius + 10) return { type: 'deliver', job, text: 'Bezorg het pakket', label: 'Bezorg', sub: 'Bezorgen' };
    }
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
  for (const d of world.depots) {
    const [cx, cy] = d.counter;
    const nx = clamp(h.x, cx - 36, cx + 36);
    const ny = clamp(h.y, cy - 12, cy + 14);
    const dCounter = Math.hypot(h.x - nx, h.y - ny);
    if (dCounter < 72) {
      const score = dCounter / 72 - 0.03;
      if (!best || score < best.score) {
        best = {
          type: 'depot', depot: d, score,
          text: `Kies een rit bij Depot ${d.short}`, label: 'Ritten', sub: 'Rit kiezen'
        };
      }
    }
  }
  const dTruck = obbDist(h.x, h.y, G.truck.x, G.truck.y, G.truck.angle, 46, 21);
  if (dTruck < 48) {
    const score = 0.3 + Math.max(0, dTruck) / 190;
    if (!best || score < best.score) best = { type: 'truck', score, text: 'Stap in de truck', label: 'Instap', sub: 'Instappen' };
  }
  return best;
}

function updateContext() {
  G.ctx = computeContext();
  updateContextUI(false);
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
  let key = '', text = '', label = 'Actie', sub = '', off = !c;
  if (G.dialogue) {
    key = ''; text = ''; label = 'Verder'; sub = isTouchLayout ? 'Praten' : 'E'; off = true;
  } else if (c) {
    key = isTouchLayout ? 'A' : 'E';
    text = c.text;
    label = c.label;
    sub = isTouchLayout ? c.sub : 'E';
  } else {
    sub = isTouchLayout ? '' : 'E';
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
  if (hc.money !== G.money) { hc.money = G.money; $('stat-money').textContent = `€ ${G.money}`; }
  if (hc.parcels !== G.parcels) { hc.parcels = G.parcels; $('stat-parcels').textContent = `${G.parcels}/${collectibleDefs.length}`; }

  const timeStr = formatTime(G.clock);
  if (hc.timeStr !== timeStr) { hc.timeStr = timeStr; $('clock-time').textContent = timeStr; }
  const icon = G.env.night > 0.55 ? '🌙' : (G.env.dusk > 0.32 ? '🌅' : '☀');
  if (hc.clockIcon !== icon) { hc.clockIcon = icon; $('clock-icon').textContent = icon; }

  const total = jobs.length;
  const activeJob = G.jobIndex < total ? jobs[G.jobIndex] : null;
  let step, title, place, cargo, mode, bonusText, urgent = false, bonusOff = false;
  let gx = 0, gy = 0, showDist = true, distLabel = '0 m';
  const ax = G.actorX, ay = G.actorY;

  if (activeJob) {
    const route = activeRouteInfo();
    const expectedSeconds = route ? route.seconds : activeJob.bonusTime;
    step = `Rit ${G.completedJobs.length + 1} van ${total}`;
    title = activeJob.title;
    place = activeJob.place;
    cargo = activeJob.cargo;
    const jx = activeJob.target[0], jy = activeJob.target[1];
    if (G.inTruck) {
      gx = jx; gy = jy;
      const dRing = Math.hypot(G.truck.x - jx, G.truck.y - jy);
      mode = dRing <= activeJob.radius + 10 ? 'Bezorg de lading' : 'Rij naar de gouden ring';
    } else {
      const dTruck = Math.hypot(G.hero.x - G.truck.x, G.hero.y - G.truck.y);
      if (dTruck > 115) { gx = G.truck.x; gy = G.truck.y; }
      else { gx = jx; gy = jy; }
      mode = 'Stap in de truck';
    }
    const remaining = expectedSeconds - (G.time - G.jobStart);
    if (remaining > 0) {
      bonusText = `Bonus +€10 · ${Math.ceil(remaining)}s`;
      urgent = remaining <= 10;
    } else {
      bonusText = 'Bonus verlopen';
      bonusOff = true;
    }
  } else {
    step = 'Vrije rondrit';
    bonusText = 'Bonus verlopen';
    bonusOff = true;
    let near = null, bestD = Infinity;
    for (const c of world.collectibles) {
      if (G.collected.has(c.id)) continue;
      const d = Math.hypot(c.x - ax, c.y - ay);
      if (d < bestD) { bestD = d; near = c; }
    }
    if (near) {
      title = 'Verloren pakketje';
      place = near.name;
      cargo = `Nog ${collectibleDefs.length - G.parcels} van ${collectibleDefs.length} te vinden`;
      gx = near.x; gy = near.y;
      mode = G.inTruck ? 'Rij ernaartoe' : 'Wandel ernaartoe';
    } else {
      title = 'Alles bezorgd!';
      place = 'De hele vallei is trots op je';
      cargo = `Alle ${total} ritten en ${collectibleDefs.length} pakketjes`;
      mode = 'Geniet van de vallei';
      showDist = false;
      distLabel = 'Klaar';
    }
  }

  if (showDist) {
    const d = Math.hypot(gx - ax, gy - ay);
    distLabel = `${Math.max(0, Math.round(d * 0.08))} m`;
  }
  const key = [step, title, place, cargo, mode, bonusText, urgent, bonusOff].join('|');
  if (hc.objKey !== key) {
    hc.objKey = key;
    $('obj-step').textContent = step;
    $('obj-title').textContent = title;
    $('obj-place').lastChild.textContent = ' ' + place;
    $('obj-cargo-text').textContent = cargo;
    $('obj-mode').textContent = mode;
    const b = $('obj-bonus');
    b.textContent = bonusText;
    b.classList.toggle('urgent', urgent);
    b.classList.toggle('off', bonusOff);
  }
  if (hc.objDist !== distLabel) { hc.objDist = distLabel; $('obj-dist').textContent = distLabel; }
  if (showDist) {
    const ang = Math.atan2(gy - ay, gx - ax);
    $('obj-arrow').style.transform = `rotate(${ang}rad)`;
  } else {
    $('obj-arrow').style.transform = 'rotate(0rad)';
  }

  // vehicle meter
  if (G.inTruck) {
    const tr = G.truck;
    const kmh = Math.round(Math.abs(tr.speed) * 0.24);
    const gear = tr.speed < -4 ? 'R' : (Math.abs(tr.speed) < 4 ? 'P' : (Math.abs(tr.speed) < 95 ? '1' : (Math.abs(tr.speed) < 195 ? '2' : '3')));
    const fill = Math.round(clamp(Math.abs(tr.speed) / (tr.speed >= 0 ? 332 : 138), 0, 1) * 100);
    if (hc.gear !== gear) { hc.gear = gear; $('drive-gear').textContent = gear; }
    if (hc.kmh !== kmh) { hc.kmh = kmh; $('drive-speed').textContent = `${kmh} km/u`; }
    if (hc.fill !== fill) { hc.fill = fill; $('drive-meter-fill').style.width = fill + '%'; }
  }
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

  // truck exhaust & off-road dust
  if (G.state === 'playing' && G.inTruck) {
    const tr = G.truck;
    const sp = Math.abs(tr.speed);
    const sr = clamp(sp / 332, 0, 1);
    fx.exhaust -= dt;
    if (fx.exhaust <= 0) {
      fx.exhaust = 0.09 + (1 - sr) * 0.2;
      if (sp > 3 || Math.abs(throttle) > 0.1) {
        const rx = tr.x - Math.cos(tr.angle) * 44, ry = tr.y - Math.sin(tr.angle) * 44;
        spawnSmoke(rx, ry + 6, {
          size: 2.6 + sr * 1.6, grow: 7, life: 0.55 + sr * 0.25, alpha: 0.24,
          color: '228,226,220', vx: -Math.cos(tr.angle) * 12, vy: -Math.sin(tr.angle) * 12 - 5
        });
      }
    }
    if (sp > 70 && !floor.sample(tr.x, tr.y).paved) {
      if (Math.random() < dt * 30) {
        spawnDust(tr.x - Math.cos(tr.angle) * 34, tr.y - Math.sin(tr.angle) * 34,
          -Math.cos(tr.angle) * 22, -Math.sin(tr.angle) * 22, '198,180,140');
      }
    }
    if (tr.braking && sp > 60 && Math.random() < dt * 18) {
      spawnDust(tr.x + Math.cos(tr.angle) * Math.sign(tr.speed) * 36, tr.y + Math.sin(tr.angle) * Math.sign(tr.speed) * 36, 0, 0, '220,216,206');
    }
  }

  // audio engine loop
  G.engineTimer -= dt;
  if (G.engineTimer <= 0) {
    G.engineTimer = 0.1;
    const active = G.state === 'playing' && G.inTruck && !G.modalOpen;
    audio.setEngine(active ? clamp(Math.abs(G.truck.speed) / 332, 0, 1) : 0, active);
  }
}

/* ------------------------------------------------------------------ */
/*  Minimap                                                            */
/* ------------------------------------------------------------------ */

function buildMinimapBg() {
  // One crisp drawn map reused by both the HUD minimap and the enlarged map.
  // Hoge resolutie zodat de grotere kaartweergave en diepe zoom scherp blijven.
  const c = document.createElement('canvas');
  c.width = 2400; c.height = 1800;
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
    g.fillStyle = (a.type === 'asphalt' || a.type === 'parking') ? '#8c949d' : (a.type === 'deck' ? '#c99a67' : '#ebd9bb');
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

function drawMinimap() {
  const mc = $('minimap');
  if (!mc) return;
  const g = mc.getContext('2d');
  const W = mc.width, H = mc.height;
  g.clearRect(0, 0, W, H);
  if (minimapBg) g.drawImage(minimapBg, 0, 0, W, H);
  const sx = W / WORLD_W, sy = H / WORLD_H;

  // view frame
  g.save();
  g.beginPath(); g.rect(0, 0, W, H); g.clip();
  const vx0 = (G.cam.x - view.w / 2 / G.cam.zoom) * sx;
  const vy0 = (G.cam.y - view.h / 2 / G.cam.zoom) * sy;
  const vw = (view.w / G.cam.zoom) * sx;
  const vh = (view.h / G.cam.zoom) * sy;
  g.strokeStyle = 'rgba(255,255,255,.5)';
  g.lineWidth = 1.2;
  g.strokeRect(vx0, vy0, vw, vh);

  // uncollected parcels
  for (const c of world.collectibles) {
    if (G.collected.has(c.id)) continue;
    g.fillStyle = '#ffd45c';
    g.strokeStyle = 'rgba(110,66,14,.85)';
    g.lineWidth = 1;
    g.beginPath(); g.arc(c.x * sx, c.y * sy, 2.2, 0, TAU); g.fill(); g.stroke();
  }

  // depots
  for (const d of world.depots) {
    const b = world.buildings.find((bb) => bb.id === d.buildingId);
    if (!b) continue;
    const dx = (b.x + b.w / 2) * sx, dy = (b.y + b.h / 2) * sy;
    g.fillStyle = '#1f7f7c';
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.1;
    g.beginPath(); g.arc(dx, dy, 2.9, 0, TAU); g.fill(); g.stroke();
  }

  // active job target
  const job = jobs[G.jobIndex];
  if (job) {
    const px = job.target[0] * sx, py = job.target[1] * sy;
    const pulse = (G.animTime * 1.15) % 1;
    g.strokeStyle = `rgba(255,214,92,${1 - pulse})`;
    g.lineWidth = 2;
    g.beginPath(); g.arc(px, py, 3.5 + pulse * 8, 0, TAU); g.stroke();
    g.fillStyle = '#ffd45c'; g.strokeStyle = '#7a4a10'; g.lineWidth = 1.3;
    g.beginPath(); g.arc(px, py, 3.6, 0, TAU); g.fill(); g.stroke();
  }

  // traffic
  if (traffic) {
    for (const v of traffic.vehicles) {
      g.fillStyle = v.color || '#fff6e6';
      g.strokeStyle = 'rgba(36,48,54,.7)';
      g.lineWidth = 0.9;
      g.beginPath(); g.arc(v.x * sx, v.y * sy, 2, 0, TAU); g.fill(); g.stroke();
    }
  }

  // truck dot when on foot
  if (!G.inTruck) {
    g.fillStyle = '#f2b33d';
    g.strokeStyle = '#6a420c';
    g.lineWidth = 1;
    g.beginPath(); g.arc(G.truck.x * sx, G.truck.y * sy, 2.8, 0, TAU); g.fill(); g.stroke();
  }

  // actor arrow
  const ang = G.inTruck ? G.truck.angle : G.hero.angle;
  g.save();
  g.translate(G.actorX * sx, G.actorY * sy);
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
const MAP_DEFAULT_READOUT = 'Klik op een depot, doel of pakketje voor info · sleep om te verschuiven';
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
      ['Bollenvallei', 640, 4120], ['Wilgenmeer', 2250, 3960], ['Zuidkaai', 4090, 4120]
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

  // Uncollected parcels.
  for (const c of world.collectibles) {
    if (G.collected.has(c.id)) continue;
    const x = sx(c.x), y = sy(c.y);
    if (x < -20 || x > cw + 20 || y < -20 || y > ch + 20) continue;
    const key = 'c:' + c.id;
    g.fillStyle = '#ffd45c';
    g.strokeStyle = '#6e420e';
    g.lineWidth = 1.5;
    g.beginPath(); g.arc(x, y, 4.6, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.75)';
    g.beginPath(); g.arc(x - 1.4, y - 1.5, 1.3, 0, TAU); g.fill();
    ring(x, y, 10, key);
    hit.push({ x, y, r: 14, key, info: `${c.name} · nog te vinden (${G.parcels}/${collectibleDefs.length})` });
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

  // Depots.
  for (const d of world.depots) {
    const b = world.buildings.find((bb) => bb.id === d.buildingId);
    if (!b) continue;
    const x = sx(b.x + b.w / 2), y = sy(b.y + b.h / 2);
    if (x < -80 || x > cw + 80 || y < -60 || y > ch + 60) continue;
    const key = 'd:' + d.id;
    const isActiveDepot = G.activeRoute && G.activeRoute.depotId === d.id;
    g.save();
    roundRectPath(g, x - 10, y - 10, 20, 20, 6);
    g.fillStyle = isActiveDepot ? '#f2b33d' : '#1f7f7c';
    g.fill();
    g.strokeStyle = '#fff8ea';
    g.lineWidth = 2.2;
    g.stroke();
    g.fillStyle = isActiveDepot ? '#4b2f06' : '#fff8ea';
    g.font = '700 12px Fredoka, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('D', x, y + 0.5);
    g.restore();
    mapPill(g, x, y + 21, d.short, { size: 10, bg: 'rgba(255,248,234,.92)', fg: '#1f3c3a', border: 'rgba(31,127,124,.45)' });
    ring(x, y, 15, key);
    const left = d.routes.filter((r) => !G.completedJobs.includes(r.job)).length;
    hit.push({
      x, y, r: 20, key,
      info: `${d.name} · ${d.place} · ${left} van ${d.routes.length} ritten beschikbaar`
    });
  }

  // Active delivery target.
  const job = jobs[G.jobIndex];
  if (job) {
    const x = sx(job.target[0]), y = sy(job.target[1]);
    const pulse = (t * 0.95) % 1;
    const key = 'j:' + job.id;
    g.save();
    g.strokeStyle = `rgba(255,212,92,${1 - pulse})`;
    g.lineWidth = 2.4;
    g.beginPath(); g.arc(x, y, 8 + pulse * 15, 0, TAU); g.stroke();
    g.fillStyle = '#ffd45c';
    g.strokeStyle = '#7a4a10';
    g.lineWidth = 1.8;
    g.beginPath(); g.arc(x, y, 6.2, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#7a4a10';
    g.beginPath(); g.arc(x, y, 2.1, 0, TAU); g.fill();
    g.restore();
    mapPill(g, x, y - 22, `Doel: ${job.place}`, { size: 10, bg: 'rgba(60,40,8,.86)', border: 'rgba(255,220,130,.8)' });
    ring(x, y, 14, key);
    hit.push({ x, y, r: 22, key, info: `Doel van rit ${G.jobIndex + 1}: ${job.title} · ${job.place}` });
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
    hit.push({ x, y, r: 14, key: 'truck', info: `Je truck staat hier · ${G.truck.x < 0 ? '' : ''}${jobs[G.jobIndex] ? 'stap in om te rijden' : 'klaar voor een rondrit'}` });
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

  const drawGlow = (img, x, y, r, alpha) => {
    if (alpha <= 0.01) return;
    if (x + r < wx0 || x - r > wx1 || y + r < wy0 || y - r > wy1) return;
    g.globalAlpha = clamp(alpha, 0, 1);
    g.drawImage(img, x - r, y - r, r * 2, r * 2);
  };

  // street lamps
  for (const l of world.lamps) {
    drawGlow(glowCache.warm, l.x, l.y - 12, 142, 0.62 * night + 0.08 * env.dusk);
  }
  // lit windows
  for (const b of world.buildings) {
    if (!b.windowGlow) continue;
    drawGlow(glowCache.warm, b.x + b.w / 2, b.y + b.h + 24, 100 + b.w * 0.22, 0.5 * night);
  }
  // camp fire & lighthouse (anchors move with the scaled valley)
  drawGlow(glowCache.warm, 2152 * S, 284 * S, 155, 0.72 * night + 0.28);
  drawGlow(glowCache.warm, 3550 * S, 645 * S, 235, 0.78 * night + 0.2);

  // rotating lighthouse beams
  if (night > 0.12) {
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

  // collectibles & job ring
  for (const c of world.collectibles) {
    if (G.collected.has(c.id)) continue;
    drawGlow(glowCache.gold, c.x, c.y, 64, 0.32 + 0.34 * night);
  }
  const job = jobs[G.jobIndex];
  if (job) drawGlow(glowCache.gold, job.target[0], job.target[1], job.radius + 54, 0.24 + 0.34 * night);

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
    if (G.inTruck) addHeadlights(G.truck, 48, night);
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
    if (!G.inTruck && !G.dialogue) {
      for (const n of world.npcs) {
        const d = Math.hypot(n.x - G.hero.x, n.y - G.hero.y);
        if (d > 170) continue;
        const px = sx(n.x), py = sy(n.y) - 48 * zoom;
        const a = clamp((170 - d) / 36, 0, 1);
        drawPill(g, px, py, n.name, { alpha: a, size: 12 });
      }
    }
    const c = G.ctx;
    if (c && (c.type === 'npc' || c.type === 'sign') && !G.dialogue) {
      const tx = c.type === 'npc' ? c.npc.x : c.sign.x;
      const ty = c.type === 'npc' ? c.npc.y : c.sign.y;
      const px = sx(tx);
      const py = sy(ty) - (c.type === 'npc' ? 68 : 46) * zoom - Math.sin(G.animTime * 3.2) * 2.5;
      drawKeyPrompt(g, px, py, isTouchLayout ? 'A' : 'E', c.label);
    }
  }
  g.restore();
}

/* ---- sprite caches for static scenery (big software-raster win) ---- */
const SPR_SS = 2;
const buildingSprites = new Map();
const BLD_PAD = { l: 16, t: 18, r: 18, b: 22 };
function drawBuildingFast(g, b, night) {
  const nk = b.windowGlow && night > 0.45 ? 'n' : 'd';
  const key = b.id + ':' + nk;
  let sp = buildingSprites.get(key);
  if (!sp) {
    const w = b.w + BLD_PAD.l + BLD_PAD.r, h = b.h + 18 + BLD_PAD.t + BLD_PAD.b;
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * SPR_SS); c.height = Math.ceil(h * SPR_SS);
    const sg = c.getContext('2d');
    sg.scale(SPR_SS, SPR_SS);
    sg.translate(-(b.x - BLD_PAD.l), -(b.y - BLD_PAD.t));
    drawBuilding(sg, b, 0, nk === 'n' ? 1 : 0);
    sp = { canvas: c, x: b.x - BLD_PAD.l, y: b.y - BLD_PAD.t, w, h };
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
    const w = LAMP_L + LAMP_R, h = LAMP_T + LAMP_B;
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * SPR_SS); c.height = Math.ceil(h * SPR_SS);
    const sg = c.getContext('2d');
    sg.scale(SPR_SS, SPR_SS);
    sg.translate(LAMP_L - l.x, LAMP_T - l.y);
    drawLamp(sg, { x: l.x, y: l.y, variant: l.variant }, 0, nk === 'n' ? 1 : 0);
    sp = { canvas: c, x: l.x - LAMP_L, y: l.y - LAMP_T, w, h };
    lampSprites.set(key, sp);
  }
  g.drawImage(sp.canvas, sp.x, sp.y, sp.w, sp.h);
}

const propSprites = new Map();
const PROP_PAD = 60;
const PROP_STATIC = new Set([
  'table', 'bench', 'flowerbed', 'stall', 'planter', 'haybale', 'scarecrow', 'crate', 'gazebo',
  'tent', 'camper', 'mushrooms', 'sign', 'beachset', 'cart', 'farmstand', 'telescope', 'rock',
  'bin', 'hydrant', 'barrel', 'rope', 'buoy', 'woodpile', 'picnicbasket'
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

function render() {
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

  // ---- ground (sub-rect) ----
  if (groundCanvas) {
    const gx = clamp(Math.floor(wx0), 0, WORLD_W);
    const gy = clamp(Math.floor(wy0), 0, WORLD_H);
    const gw = clamp(Math.ceil(wx1) - gx + 1, 0, WORLD_W - gx);
    const gh = clamp(Math.ceil(wy1) - gy + 1, 0, WORLD_H - gy);
    if (gw > 0 && gh > 0) {
      const gs = GROUND_SCALE;
      ctx.drawImage(groundCanvas, gx * gs, gy * gs, gw * gs, gh * gs, gx, gy, gw, gh);
    }
  }

  // ---- active delivery ring ----
  const activeJob = G.jobIndex < jobs.length ? jobs[G.jobIndex] : null;
  if (activeJob) drawJobMarker(ctx, activeJob, t, true);

  // ---- gather frame items ----
  const items = frameItems;
  items.length = 0;
  const m = 120;
  for (const it of staticItems) {
    if (it.x1 < wx0 - m || it.x0 > wx1 + m || it.y1 < wy0 - m || it.y0 > wy1 + m) continue;
    items.push(it);
  }
  for (const n of world.npcs) {
    if (n.x < wx0 - 70 || n.x > wx1 + 70 || n.y < wy0 - 90 || n.y > wy1 + 70) continue;
    items.push({ kind: 'npc', ref: n, sortY: n.y + 5 });
  }
  for (const c of world.collectibles) {
    if (G.collected.has(c.id)) continue;
    if (c.x < wx0 - 60 || c.x > wx1 + 60 || c.y < wy0 - 60 || c.y > wy1 + 60) continue;
    items.push({ kind: 'collectible', ref: c, sortY: c.y + 6 });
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
      case 'tree': drawTree(ctx, it.sprite, r, t); break;
      case 'prop': drawPropFast(ctx, r, t, env.night); break;
      case 'lamp': drawLampFast(ctx, r, env.night); break;
      case 'boat': drawBoat(ctx, r, t); break;
      case 'npc': drawPerson(ctx, r.x, r.y, r.angle, { look: r.look, scale: r.scale || 1, time: t }); break;
      case 'collectible': drawCollectible(ctx, r, t, false); break;
      case 'animal': drawAnimal(ctx, r, t); break;
      case 'truck':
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

  // ---- labels & prompts ----
  drawWorldLabels();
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

function updatePlayCamera() {
  const z = basePlayZoom();
  if (G.inTruck) {
    const tr = G.truck;
    const sr = clamp(Math.abs(tr.speed) / 332, 0, 1);
    const lead = 26 + tr.speed * 0.15;
    G.camTarget.x = tr.x + Math.cos(tr.angle) * lead;
    G.camTarget.y = tr.y + Math.sin(tr.angle) * lead;
    G.camTarget.zoom = z * (1 - 0.06 * sr);
  } else {
    G.camTarget.x = G.hero.x + G.hero.vx * 0.16;
    G.camTarget.y = G.hero.y + G.hero.vy * 0.16;
    G.camTarget.zoom = z;
  }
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
  G.animTime += dt;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 1.9);
  if (G.hornCooldown > 0) G.hornCooldown = Math.max(0, G.hornCooldown - dt);
  if (G.trafficHonkCd > 0) G.trafficHonkCd = Math.max(0, G.trafficHonkCd - dt);
  G.env = computeEnv();

  if (G.state === 'title') {
    updateTitle(dt);
    return;
  }
  if (G.state !== 'playing') return;

  const paused = !!G.modalOpen;
  if (!paused) {
    G.time += dt;
    G.playedSeconds += dt;
    G.clock += dt * 3.6;
    G.env = computeEnv();

    const inputAllowed = !G.dialogue;
    let truckThrottle = 0;
    if (G.inTruck) {
      const kUp = keys.up ? 1 : 0, kDown = keys.down ? 1 : 0;
      const kLeft = keys.left ? 1 : 0, kRight = keys.right ? 1 : 0;
      const tGas = inputAllowed && touchDrive.gas ? 1 : 0;
      const tBrake = inputAllowed && touchDrive.brake ? 1 : 0;
      const tLeft = inputAllowed && touchDrive.left ? 1 : 0;
      const tRight = inputAllowed && touchDrive.right ? 1 : 0;
      const throttle = clamp((kUp - kDown) + (tGas - tBrake), -1, 1);
      const steer = clamp((kRight - kLeft) + (tRight - tLeft), -1, 1);
      truckThrottle = throttle;
      updateTruck(dt, throttle, steer);
      checkTrafficCollision(dt);
      updateCollectibles();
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
        ix += joy.x;
        iy += joy.y;
        const m2 = Math.hypot(ix, iy);
        if (m2 > 1) { ix /= m2; iy /= m2; }
      }
      updateFoot(dt, ix, iy);
      updateCollectibles();
    }
    updateAnimals(dt);
    updateZone();

    if (traffic) {
      trafficCtx.actorX = G.actorX;
      trafficCtx.actorY = G.actorY;
      traffic.update(traffic, dt, trafficCtx);
    }

    updateContext();
    updateHud();
    updatePlayCamera();
    smoothCamera(dt, 5.2);
    updateViewBounds();
    updateEffects(dt, truckThrottle);
    updateParticles(dt);
    drawMinimap();
  } else {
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
    if (G.modalOpen === 'modal-depot') {
      const ae = document.activeElement;
      if (ae && ae.tagName === 'BUTTON' && ae.closest && ae.closest('#modal-depot')) {
        ae.click();
      }
      return;
    }
    if (G.modalOpen === 'modal-job') { onJobContinue(); return; }
    if (G.modalOpen === 'modal-ending') {
      const btn = $('btn-ending-continue');
      if (btn) btn.click();
      return;
    }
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
  if (k === 'f' || k === 'x') { horn(); return; }
  if (k === 'h') { if (G.state === 'playing') toggleHelp(); return; }
  if (k === 'escape') {
    if (G.modalOpen === 'modal-help') closeHelp();
    else if (G.modalOpen === 'modal-map') closeMap();
    else if (G.modalOpen === 'modal-depot') closeDepotModal();
    else if (G.dialogue) closeDialogue();
    return;
  }
  if (G.modalOpen === 'modal-map' && (k === '+' || k === '=')) { zoomMap(1.35); return; }
  if (G.modalOpen === 'modal-map' && (k === '-' || k === '_')) { zoomMap(1 / 1.35); return; }
  if (k === 'k') { toggleMap(); return; }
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
  $('btn-clock').addEventListener('click', advanceClock);
  $('btn-sound').addEventListener('click', toggleSound);
  $('btn-help').addEventListener('click', toggleHelp);
  $('btn-map').addEventListener('click', toggleMap);
  $('minimap-wrap').addEventListener('click', toggleMap);

  document.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-close');
      if (id === 'modal-help') closeHelp();
      else if (id === 'modal-depot') closeDepotModal();
      else if (id === 'modal-map') closeMap();
    });
  });
  $('modal-help').addEventListener('click', (e) => {
    if (e.target === $('modal-help')) closeHelp();
  });
  $('modal-depot').addEventListener('click', (e) => {
    if (e.target === $('modal-depot')) closeDepotModal();
  });
  $('modal-map').addEventListener('click', (e) => {
    if (e.target === $('modal-map')) closeMap();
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
  $('btn-depot-close').addEventListener('click', closeDepotModal);
  $('btn-job-continue').addEventListener('click', onJobContinue);
  $('btn-ending-continue').addEventListener('click', () => {
    if (G.modalOpen !== 'modal-ending') return;
    closeModal('modal-ending');
    audio.sfx('click');
    pulseObjective();
    updateContextUI(true);
    updateHud();
    toast('Blijf de vallei verkennen en vind de laatste pakketjes!', 'teal');
  });
  $('btn-ending-restart').addEventListener('click', () => location.reload());
  $('dialogue').addEventListener('click', (e) => {
    e.preventDefault();
    if (performance.now() < (G.dialogueGuard || 0)) return; // ignore the synthetic click that opened it
    if (G.state === 'playing' && G.dialogue) advanceDialogue();
  });

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clearInputs);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearInputs(); });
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
  const dt = Math.min(0.05, Math.max(0.0001, (now - lastFrame) / 1000));
  lastFrame = now;
  try {
    update(dt);
    render();
  } catch (err) {
    if (now - lastErrLog > 1000) {
      console.error('WEGWIJS loop error:', err);
      lastErrLog = now;
    }
  }
  requestAnimationFrame(loop);
}

async function boot() {
  resize();
  initGlows();
  bindUI();
  G.env = computeEnv();

  const loadingEl = $('title-loading');
  // Let the browser paint the title overlay before the heavy lifting starts.
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  if (loadingEl) loadingEl.textContent = 'De vallei wordt getekend…';
  await new Promise((r) => setTimeout(r, 40));

  world = buildWorld();
  world.solidGrid = buildSolidGrid(world);
  floor = buildFloor(world);
  sprites = createTreeSprites();
  for (const n of world.npcs) n.angle = n.facing ?? PI / 2;
  buildMinimapBg();
  buildStaticItems();
  updateZone(true);

  if (loadingEl) loadingEl.textContent = 'De wegen worden geasfalteerd…';
  await new Promise((r) => setTimeout(r, 30));
  groundCanvas = buildGround(world, floor, sprites);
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

  ready = true;
  if (loadingEl) loadingEl.textContent = 'Klaar voor vertrek!';
  window.__wegwijs = {
    G, jobs, startGame,
    get world() { return world; },
    get floor() { return floor; },
    get view() { return view; },
    get staticItems() { return staticItems; },
    get traffic() { return traffic; },
    get mapState() { return mapState; }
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
