/*
 * Lichte procedurele 3D-showroom voor Wegwijs.
 *
 * Tekent een voertuig als samengestelde blokken (cabine, laadbak, wielen,
 * accessoires) met perspectief, ronddraaiende turntable en belichting op een
 * gewone 2D-canvas. Zo werkt de showroom overal, ook zonder WebGL of CDN.
 */
import { clamp } from './utils.js';
import {
  getModel, getPaintScheme, getVehicleStats, getVehicleRatings,
  ACCESSORIES, RIMS_BY_ID, PAINTJOBS_BY_ID
} from './vehicles.js';

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shade(hex, amt) {
  const h = (hex || '#888888').replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return hex;
  const r = clamp(((n >> 16) & 255) * (1 + amt), 0, 255) | 0;
  const g = clamp(((n >> 8) & 255) * (1 + amt), 0, 255) | 0;
  const b = clamp((n & 255) * (1 + amt), 0, 255) | 0;
  return `rgb(${r},${g},${b})`;
}

function buildParts(vehicle) {
  const m = getModel(vehicle.modelId);
  const sc = getPaintScheme(vehicle);
  const style = m.style;
  const halfL = m.len || 40;
  const halfW = m.wid || 20;
  const parts = [];
  const add = (x, y, z, w, h, d, color, opt = {}) => {
    parts.push({ x, y, z, w, h, d, color, ...opt });
  };
  const wheel = (x, z, r, width, rimColor, spokes) => {
    add(x, r, z, width, r * 2, r * 2, '#20262b', { kind: 'wheel', wheelR: r, wheelW: width, rimColor, spokes });
  };
  const rim = (RIMS_BY_ID.get(vehicle.rims) || { color: '#9aa5ad', spokes: 5 }).color;
  const spokes = (RIMS_BY_ID.get(vehicle.rims) || { spokes: 5 }).spokes;
  const glass = sc.glass;
  const glassLight = sc.glassLight;
  const acc = vehicle.accessories || {};
  const glow = sc.neon;

  if (style === 'scooter') {
    wheel(0, halfL * 0.62, halfW * 0.62, halfW * 0.34, rim, spokes);
    wheel(0, -halfL * 0.62, halfW * 0.62, halfW * 0.34, rim, spokes);
    add(0, halfW * 0.9, -halfL * 0.08, halfW * 1.0, halfW * 0.62, halfL * 1.15, sc.base);
    add(0, halfW * 0.72, halfL * 0.58, halfW * 0.86, halfW * 1.0, halfL * 0.18, sc.base);
    add(0, halfW * 1.55, halfL * 0.68, halfW * 1.5, halfW * 0.14, halfW * 0.18, '#2c3338');
    add(0, halfW * 1.38, halfL * 0.78, halfW * 0.8, halfW * 0.55, halfL * 0.16, sc.secondary);
    add(0, halfW * 1.42, -halfL * 0.55, halfW * 0.72, halfW * 0.16, halfL * 0.55, '#2a3035');
    add(0, halfW * 1.15, halfL * 0.86, halfW * 0.55, halfW * 0.42, halfW * 0.16, '#fff2b0');
  } else if (style === 'motor' || style === 'sportbike') {
    const sport = style === 'sportbike';
    const r = halfW * 0.72;
    wheel(0, halfL * 0.66, r, halfW * 0.28, rim, spokes);
    wheel(0, -halfL * 0.64, r, halfW * 0.32, rim, spokes);
    add(0, r + halfW * (sport ? 0.2 : 0.35), 0, halfW * 0.62, halfW * (sport ? 0.9 : 1.1), halfL * 1.05, sc.base);
    add(0, r + halfW * (sport ? 0.92 : 1.08), halfL * 0.05, halfW * 0.8, halfW * 0.55, halfL * 0.62, sc.baseLight);
    add(0, r + halfW * (sport ? 0.52 : 0.78), -halfL * 0.46, halfW * 0.7, halfW * 0.28, halfL * 0.48, '#252b30');
    add(0, r + halfW * 1.15, halfL * 0.48, halfW * 1.25, halfW * 0.11, halfW * 0.12, '#2b3237');
    add(0, r + halfW * 1.46, halfL * 0.72, halfW * 0.78, halfW * (sport ? 0.48 : 0.62), halfW * 0.25, sport ? sc.secondary : glass);
    if (sport) {
      add(0, r + halfW * 1.08, -halfL * 0.58, halfW * 0.78, halfW * 0.14, halfL * 0.42, sc.baseDark || shade(sc.base, -0.25));
      add(0, r + halfW * 0.85, halfL * 0.85, halfW * 0.5, halfW * 0.36, halfW * 0.12, '#fff2b0');
      add(0, r + halfW * 0.5, -halfL * 0.78, halfW * 0.5, halfW * 0.28, halfW * 0.16, '#b83a32');
    }
    add(halfW * 0.44, r + halfW * 0.2, -halfL * 0.3, halfW * 0.16, halfW * 0.28, halfL * 0.55, '#c8d0d6');
  } else if (style === 'tractor') {
    // Chassis, cabine, motorkap en zadelkoppeling.
    const wr = halfW * 0.58;
    wheel(halfW * 0.83, halfL * 0.42, wr, halfW * 0.36, rim, spokes);
    wheel(-halfW * 0.83, halfL * 0.42, wr, halfW * 0.36, rim, spokes);
    const rw = halfW * 0.82;
    wheel(halfW * 0.86, -halfL * 0.36, rw, halfW * 0.46, rim, spokes);
    wheel(-halfW * 0.86, -halfL * 0.36, rw, halfW * 0.46, rim, spokes);
    add(0, rw * 0.9, halfL * 0.1, halfW * 1.0, halfW * 0.5, halfL * 1.65, '#3e464b');
    add(0, rw * 1.55, halfL * 0.85, halfW * 1.22, halfW * 1.0, halfL * 0.62, sc.base);
    add(0, rw * 1.6, halfL * 1.18, halfW * 1.05, halfW * 0.56, halfL * 0.08, '#2b3238');
    add(0, rw * 1.72, halfL * 0.08, halfW * 1.34, halfW * 1.95, halfL * 0.62, sc.base);
    add(0, rw * 2.72, halfL * 0.1, halfW * 1.15, halfW * 0.18, halfL * 0.7, sc.secondary);
    add(0, rw * 1.95, halfL * 0.41, halfW * 1.2, halfW * 0.72, halfL * 0.05, glass);
    add(0, rw * 1.94, halfL * 0.425, halfW * 1.08, halfW * 0.8, halfL * 0.04, glassLight);
    add(0, rw * 1.5, -halfL * 0.72, halfW * 0.78, halfW * 0.16, halfW * 1.3, '#5a6268');
    add(halfW * 0.56, rw * 2.25, halfL * 0.32, halfW * 0.16, halfW * 1.55, halfW * 0.16, '#434b50');
    add(0, rw * 1.55, halfL * 1.22, halfW * 1.0, halfW * 0.22, halfW * 0.14, '#fff2b0');
  } else if (style === 'trailer') {
    const kind = m.trailerKind || 'open';
    const wr = halfW * 0.48;
    const axleZ = [-halfL * 0.35, -halfL * 0.06];
    if (kind === 'lowboy') axleZ.push(halfL * 0.2);
    for (const az of axleZ) {
      wheel(halfW * 0.82, az, wr, halfW * 0.34, rim, spokes);
      wheel(-halfW * 0.82, az, wr, halfW * 0.34, rim, spokes);
    }
    if (kind === 'open' || kind === 'lowboy') {
      add(0, wr * 1.1, -halfL * 0.1, halfW * 1.75, halfW * 0.22, halfL * 1.65, kind === 'lowboy' ? sc.base : '#8a6a48');
      if (kind === 'lowboy') {
        add(0, wr * 0.82, -halfL * 0.55, halfW * 1.35, halfW * 0.22, halfL * 0.7, sc.base);
      }
      for (const sx of [-halfW * 0.86, halfW * 0.86]) {
        add(sx, wr * 1.72, -halfL * 0.1, halfW * 0.12, halfW * 0.95, halfL * 1.6, shade(sc.base, -0.08));
      }
      add(0, wr * 1.05, halfL * 0.78, halfW * 0.42, halfW * 0.32, halfL * 0.35, '#394146');
      add(0, wr * 0.82, halfL * 1.04, halfW * 0.7, halfW * 0.22, halfW * 0.16, '#2b3135');
    } else {
      const h = kind === 'reefer' ? halfW * 2.55 : halfW * 2.35;
      add(0, wr * 0.9 + h / 2, -halfL * 0.12, halfW * 1.86, h, halfL * 1.72, sc.base);
      add(0, wr * 0.9 + h * 0.56, halfL * 0.755, halfW * 1.62, h * 0.42, halfL * 0.03, shade(sc.base, 0.16));
      add(0, wr * 0.9 + h * 0.64, halfL * 0.77, halfW * 1.15, h * 0.2, halfL * 0.035, sc.secondary);
      add(0, wr * 1.05, halfL * 0.8, halfW * 0.36, halfW * 0.28, halfL * 0.3, '#394146');
      add(0, wr * 0.82, halfL * 1.04, halfW * 0.7, halfW * 0.22, halfW * 0.16, '#2b3135');
      if (kind === 'reefer') add(0, wr * 0.9 + h + halfW * 0.14, halfL * 0.62, halfW * 0.85, halfW * 0.28, halfW * 0.6, '#c8d2d8');
    }
  } else {
    // Auto, sportwagen, busje, bakwagen en vrachtwagen.
    const isVan = style === 'van';
    const isBox = style === 'boxtruck';
    const isTruck = style === 'truck';
    const isSport = style === 'sport';
    const bodyH = isVan || isBox || isTruck ? halfW * 1.15 : halfW * (isSport ? 0.72 : 0.92);
    const cabinH = isVan ? halfW * 1.35 : (isBox || isTruck ? halfW * 0.95 : halfW * (isSport ? 0.62 : 0.78));
    const wheelR = halfW * (isTruck ? 0.62 : (isBox ? 0.54 : (isSport ? 0.42 : 0.48)));
    const wheelW = halfW * 0.3;
    const axles = isTruck ? [halfL * 0.68, -halfL * 0.28, -halfL * 0.64] : (isBox ? [halfL * 0.68, -halfL * 0.58] : [halfL * 0.6, -halfL * 0.6]);
    for (const az of axles) {
      wheel(halfW * 0.84, az, wheelR, wheelW, rim, spokes);
      wheel(-halfW * 0.84, az, wheelR, wheelW, rim, spokes);
    }
    const ground = wheelR * 2;
    // Onderstel
    add(0, ground + bodyH * 0.45, 0, halfW * 1.72, bodyH, halfL * 1.82, sc.base);
    // Bumper / neus
    add(0, ground + bodyH * 0.36, halfL * 0.93, halfW * 1.78, bodyH * 0.42, halfL * 0.08, shade(sc.base, -0.18));
    add(0, ground + bodyH * 0.36, -halfL * 0.93, halfW * 1.78, bodyH * 0.42, halfL * 0.08, shade(sc.base, -0.18));
    // Koplampen en achterlichten
    for (const sx of [-halfW * 0.58, halfW * 0.58]) {
      add(sx, ground + bodyH * 0.62, halfL * 0.955, halfW * 0.3, bodyH * 0.28, halfL * 0.05, '#fff2b0', { emissive: true });
      add(sx, ground + bodyH * 0.62, -halfL * 0.955, halfW * 0.28, bodyH * 0.24, halfL * 0.05, '#c94a3d', { emissive: true });
    }
    if (isVan || isBox || isTruck) {
      const cargoLen = isVan ? halfL * 1.58 : halfL * 1.42;
      const cargoZ = isVan ? -halfL * 0.05 : -halfL * 0.25;
      const cargoH = isVan ? halfW * 1.9 : (isBox ? halfW * 2.1 : halfW * 2.35);
      const cargoW = halfW * 1.84;
      const cargoColor = isVan ? sc.base : sc.secondary;
      add(0, ground + bodyH * 0.35 + cargoH / 2, cargoZ, cargoW, cargoH, cargoLen, cargoColor);
      if (isBox || isTruck) {
        add(0, ground + bodyH * 0.35 + cargoH - halfW * 0.12, cargoZ, cargoW * 1.01, halfW * 0.14, cargoLen * 1.01, shade(cargoColor, -0.14));
        for (let i = -2; i <= 2; i++) {
          add(0, ground + bodyH * 0.35 + cargoH / 2, cargoZ + i * cargoLen * 0.17, cargoW * 1.015, cargoH * 0.86, 2, shade(cargoColor, -0.14));
        }
        const labelW = cargoW * (isTruck ? 0.54 : 0.46);
        add(0, ground + bodyH * 0.35 + cargoH * 0.64, cargoZ + cargoLen * 0.505, labelW, cargoH * 0.22, 1.5, sc.accent || '#fff2c9');
      }
      // Cabine voor
      const cabZ = isVan ? halfL * 0.63 : halfL * 0.68;
      const cabLen = isVan ? halfL * 0.62 : halfL * 0.48;
      add(0, ground + bodyH * 0.5 + cabinH / 2, cabZ, halfW * 1.78, cabinH, cabLen, shade(sc.base, 0.06));
      add(0, ground + bodyH * 0.5 + cabinH * 0.68, cabZ + cabLen * 0.505, halfW * 1.5, cabinH * 0.5, Math.max(1.5, halfL * 0.025), glass);
      add(0, ground + bodyH * 0.5 + cabinH * 0.68, cabZ + cabLen * 0.515, halfW * 1.34, cabinH * 0.44, Math.max(1, halfL * 0.02), glassLight);
      for (const sx of [-halfW * 0.895, halfW * 0.895]) {
        add(sx, ground + bodyH * 0.5 + cabinH * 0.68, cabZ + cabLen * 0.1, 1.5, cabinH * 0.44, cabLen * 0.6, glass);
      }
      if (isTruck) {
        add(0, ground + bodyH * 1.9, -halfL * 0.86, halfW * 0.32, halfW * 2.6, halfW * 0.32, '#b8c2c8');
        add(0, ground + bodyH * 1.9, halfL * 0.6, halfW * 1.45, halfW * 0.12, halfW * 0.7, '#e8c24a');
      }
    } else {
      // Personenauto / sportauto: motorkap, cabine en kofferbak.
      const hoodLen = halfL * (isSport ? 0.56 : 0.44);
      add(0, ground + bodyH * 0.95, halfL * 0.52, halfW * 1.58, bodyH * 0.28, hoodLen, sc.baseLight || shade(sc.base, 0.12));
      const cabLen = halfL * (isSport ? 0.82 : 0.92);
      const cabZ = isSport ? -halfL * 0.12 : -halfL * 0.05;
      add(0, ground + bodyH * 0.9 + cabinH / 2, cabZ, halfW * 1.55, cabinH, cabLen, sc.roof || sc.base);
      add(0, ground + bodyH * 0.9 + cabinH * 0.62, cabZ + cabLen * 0.505, halfW * 1.36, cabinH * 0.5, Math.max(1.5, halfL * 0.025), glass);
      add(0, ground + bodyH * 0.9 + cabinH * 0.62, cabZ - cabLen * 0.505, halfW * 1.34, cabinH * 0.46, Math.max(1.5, halfL * 0.025), glass);
      for (const sx of [-halfW * 0.785, halfW * 0.785]) {
        add(sx, ground + bodyH * 0.9 + cabinH * 0.62, cabZ, 1.4, cabinH * 0.44, cabLen * 0.72, glass);
      }
      if (isSport && !vehicle.accessories?.spoiler) {
        add(0, ground + bodyH * 1.2, -halfL * 0.82, halfW * 1.2, halfW * 0.08, halfL * 0.2, sc.accent || sc.baseLight);
      }
    }
    // Paintjob accenten
    if (vehicle.paintjob === 'stripe' || vehicle.paintjob === 'rally') {
      const stripeCol = vehicle.paintjob === 'rally' ? '#fff8ea' : sc.secondary || '#fff8ea';
      add(-halfW * 0.18, ground + bodyH * 0.93, 0, halfW * 0.12, 1.2, halfL * 1.75, stripeCol);
      add(halfW * 0.18, ground + bodyH * 0.93, 0, halfW * 0.12, 1.2, halfL * 1.75, stripeCol);
    } else if (vehicle.paintjob === 'pinstripe') {
      for (const sx of [-halfW * 0.87, halfW * 0.87]) {
        add(sx, ground + bodyH * 0.74, 0, 1.2, 2.2, halfL * 1.6, sc.accent || '#ffd45c');
      }
    } else if (vehicle.paintjob === 'twotone') {
      add(0, ground + bodyH * 0.96, halfL * 0.5, halfW * 1.6, 1.3, halfL * 0.42, sc.secondary || '#f7f1e4');
    } else if (vehicle.paintjob === 'delivery') {
      for (const sx of [-halfW * 0.875, halfW * 0.875]) {
        add(sx, ground + bodyH * 0.62, 0, 1.4, bodyH * 0.24, halfL * 1.6, sc.secondary || '#2f8f8c');
      }
    }
    if (acc.spoiler) {
      add(0, ground + bodyH * 1.72, -halfL * 0.78, halfW * 1.62, halfW * 0.1, halfL * 0.22, sc.baseDark || shade(sc.base, -0.25));
      add(-halfW * 0.55, ground + bodyH * 1.46, -halfL * 0.78, halfW * 0.1, halfW * 0.5, halfW * 0.3, '#30373c');
      add(halfW * 0.55, ground + bodyH * 1.46, -halfL * 0.78, halfW * 0.1, halfW * 0.5, halfW * 0.3, '#30373c');
    }
    if (acc.roofrack) {
      add(0, ground + bodyH * 0.9 + cabinH + halfW * 0.18, -halfL * 0.02, halfW * 1.25, halfW * 0.12, halfL * 1.0, '#40474c');
      for (const bz of [-halfL * 0.35, halfL * 0.3]) {
        add(0, ground + bodyH * 0.9 + cabinH + halfW * 0.42, bz, halfW * 1.1, halfW * 0.36, halfL * 0.32, sc.secondary || '#d9b77a');
      }
    }
    if (acc.bullbar) {
      add(0, ground + bodyH * 0.55, halfL * 1.01, halfW * 1.5, bodyH * 0.78, halfW * 0.14, '#464d52');
    }
    if (acc.lightbar) {
      add(0, ground + bodyH * 1.0 + cabinH + halfW * 0.14, halfL * 0.24, halfW * 1.3, halfW * 0.2, halfW * 0.2, '#30363b');
      for (let i = -2; i <= 2; i++) {
        add(i * halfW * 0.26, ground + bodyH * 1.0 + cabinH + halfW * 0.14, halfL * 0.27, halfW * 0.17, halfW * 0.12, halfW * 0.08, '#fff6c8', { emissive: true });
      }
    }
    if (acc.sidepipes) {
      for (const sx of [-halfW * 0.94, halfW * 0.94]) {
        add(sx, ground + bodyH * 0.42, -halfL * 0.1, halfW * 0.12, halfW * 0.16, halfL * 1.05, '#dbe3e8');
      }
    }
    if (acc.sparewheel) {
      add(0, ground + bodyH * 0.6, -halfL * 0.99, wheelR * 2, wheelR * 2, wheelW, '#22282d');
    }
  }

  // Motor/auto accessoires die overal passen
  if (acc.rearBox && (style === 'scooter' || style === 'motor' || style === 'sportbike')) {
    add(0, halfW * 1.55, -halfL * 0.78, halfW * 0.9, halfW * 0.66, halfL * 0.42, shade(sc.base, -0.18));
    add(0, halfW * 1.55, -halfL * 0.78, halfW * 0.94, halfW * 0.12, halfL * 0.44, sc.accent || '#ffd45c');
  }
  if (acc.saddlebags && style === 'motor') {
    for (const sx of [-halfW * 0.86, halfW * 0.86]) {
      add(sx, halfW * 0.78, -halfL * 0.48, halfW * 0.32, halfW * 0.68, halfL * 0.5, '#6b4a2f');
    }
  }
  if (acc.windshield && (style === 'motor' || style === 'sportbike')) {
    add(0, halfW * 1.86, halfL * 0.86, halfW * 0.82, halfW * 0.7, 1.5, glassLight, { translucent: true });
  }
  if (acc.sparewheel && style === 'trailer') {
    add(0, m.wid * 1.1, -m.len * 0.98, halfW * 0.9, halfW * 0.9, halfW * 0.2, '#22282d');
  }
  if (glow) parts.push({ kind: 'neon', color: glow });
  return { parts, halfL, halfW };
}

function faceNormalColor(base, orient, light) {
  let k = 1;
  if (orient === 'top') k = 1.2 * light;
  else if (orient === 'bottom') k = 0.45;
  else if (orient === 'front') k = 0.95 * light;
  else if (orient === 'back') k = 0.78;
  else k = 0.82 + 0.18 * light;
  return shade(base, k - 1);
}

export function drawShowroom3D(canvas, vehicle, opts = {}) {
  if (!canvas || !vehicle) return;
  const ctx = canvas.getContext('2d');
  const rect = canvas.getBoundingClientRect();
  const cssW = Math.max(220, rect.width || 360);
  const cssH = Math.max(180, rect.height || 260);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
  }
  const g = ctx;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, cssW, cssH);

  // Studio achtergrond
  const bg = g.createLinearGradient(0, 0, 0, cssH);
  bg.addColorStop(0, '#173f3d');
  bg.addColorStop(0.55, '#215955');
  bg.addColorStop(1, '#0f2f2e');
  g.fillStyle = bg;
  g.fillRect(0, 0, cssW, cssH);
  const spot = g.createRadialGradient(cssW * 0.5, cssH * 0.35, 10, cssW * 0.5, cssH * 0.35, cssW * 0.72);
  spot.addColorStop(0, 'rgba(255,238,190,0.34)');
  spot.addColorStop(0.55, 'rgba(255,220,140,0.09)');
  spot.addColorStop(1, 'rgba(255,220,140,0)');
  g.fillStyle = spot;
  g.fillRect(0, 0, cssW, cssH);
  // Decoratieve vloerlijnen
  g.save();
  g.strokeStyle = 'rgba(255,244,214,0.07)';
  g.lineWidth = 1;
  for (let i = -6; i <= 6; i++) {
    g.beginPath();
    g.moveTo(cssW / 2 + i * 42, cssH * 0.56);
    g.lineTo(cssW / 2 + i * 96, cssH);
    g.stroke();
  }
  for (let j = 0; j < 6; j++) {
    const y = cssH * 0.58 + j * j * 8 + j * 9;
    g.beginPath(); g.moveTo(0, y); g.lineTo(cssW, y); g.stroke();
  }
  g.restore();

  const m = getModel(vehicle.modelId);
  const { parts, halfL, halfW } = buildParts(vehicle);
  const yaw = opts.yaw ?? 0.7;
  const pitch = opts.pitch ?? 0.34;
  const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const span = Math.max(halfL * 2, halfW * 2.4, 42);
  const dist = span * 2.9;
  const focal = Math.min(cssW, cssH) * 2.82;
  const cx = cssW * 0.5;
  const baseFloor = cssH * 0.69;
  const project = (x, y, z) => {
    const rx = x * cyaw + z * syaw;
    const rz = -x * syaw + z * cyaw;
    const ry = (y - span * 0.22) * cp - rz * sp;
    const rz2 = (y - span * 0.22) * sp + rz * cp + dist;
    const p = focal / Math.max(40, rz2);
    return { x: cx + rx * p, y: baseFloor - ry * p, z: rz2 };
  };

  // Platform / schaduw
  g.save();
  g.translate(cx, baseFloor + span * 0.1);
  g.scale(1, 0.3);
  const plat = g.createRadialGradient(0, 0, span * 0.35, 0, 0, span * 1.25);
  plat.addColorStop(0, 'rgba(9,26,25,0.7)');
  plat.addColorStop(0.65, 'rgba(12,34,32,0.36)');
  plat.addColorStop(1, 'rgba(12,34,32,0)');
  g.fillStyle = plat;
  g.beginPath(); g.arc(0, 0, span * 1.25, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,214,110,0.26)';
  g.lineWidth = 5;
  g.beginPath(); g.arc(0, 0, span * 0.98, 0, Math.PI * 2); g.stroke();
  g.restore();

  // Neon ondergrond
  const neonPart = parts.find((p) => p.kind === 'neon');
  if (neonPart) {
    const pulse = 0.75 + Math.sin((opts.time || 0) * 2.5) * 0.25;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const ng = g.createRadialGradient(cx, baseFloor - 2, 4, cx, baseFloor - 2, span * 1.05);
    ng.addColorStop(0, `rgba(61,245,255,${0.45 * pulse})`);
    ng.addColorStop(0.55, `rgba(61,245,255,${0.18 * pulse})`);
    ng.addColorStop(1, 'rgba(61,245,255,0)');
    g.fillStyle = ng;
    g.beginPath(); g.ellipse(cx, baseFloor - 2, span * 1.05, span * 0.38, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  // Verzamel alle blokvlakken in cameraruimte
  const faces = [];
  const addFace = (pts, color, orient, opt = {}) => {
    const proj = pts.map(([x, y, z]) => project(x, y, z));
    const depth = proj.reduce((s, p) => s + p.z, 0) / proj.length;
    faces.push({ proj, depth, color, orient, ...opt });
  };
  for (const p of parts) {
    if (p.kind === 'neon') continue;
    if (p.kind === 'wheel') {
      // Wielen als donkere achthoekige schijf met velg-accents
      const { x, y, z, wheelR, wheelW, rimColor } = p;
      const sides = 10;
      for (const side of [-1, 1]) {
        const wx = x + side * wheelW / 2;
        const ring = [];
        for (let i = 0; i < sides; i++) {
          const a = (i / sides) * Math.PI * 2;
          ring.push([wx, y + Math.sin(a) * wheelR, z + Math.cos(a) * wheelR]);
        }
        const outer = ring.map(([px, py, pz]) => project(px, py, pz));
        const depth = outer.reduce((s, q) => s + q.z, 0) / outer.length;
        faces.push({ proj: outer, depth, color: side > 0 ? '#252c31' : '#1e2428', orient: side > 0 ? 'right' : 'left', wheelSide: true });
        // Velg
        const rimRing = [];
        for (let i = 0; i < sides; i++) {
          const a = (i / sides) * Math.PI * 2;
          rimRing.push(project(wx + side * 0.7, y + Math.sin(a) * wheelR * 0.56, z + Math.cos(a) * wheelR * 0.56));
        }
        const rdepth = rimRing.reduce((s, q) => s + q.z, 0) / rimRing.length;
        faces.push({ proj: rimRing, depth: rdepth - 0.5, color: rimColor, orient: side > 0 ? 'right' : 'left', wheelSide: true, rim: true });
      }
      // Loopvlak
      const tread = [];
      for (const side of [-1, 1]) {
        for (let i = 0; i < sides; i += 2) {
          const a = (i / sides) * Math.PI * 2;
          tread.push([x + side * wheelW / 2, y + Math.sin(a) * wheelR, z + Math.cos(a) * wheelR]);
        }
      }
      continue;
    }
    const hw = p.w / 2, hh = p.h / 2, hd = p.d / 2;
    const x0 = p.x - hw, x1 = p.x + hw;
    const y0 = p.y - hh, y1 = p.y + hh;
    const z0 = p.z - hd, z1 = p.z + hd;
    const baseColor = p.color;
    const alpha = p.translucent ? 0.52 : 1;
    // top
    addFace([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], faceNormalColor(baseColor, 'top', 1), 'top', { alpha, emissive: p.emissive });
    // bottom
    addFace([[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]], faceNormalColor(baseColor, 'bottom', 1), 'bottom', { alpha });
    // front (+z)
    addFace([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], faceNormalColor(baseColor, 'front', 1), 'front', { alpha, emissive: p.emissive });
    // back (-z)
    addFace([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], faceNormalColor(baseColor, 'back', 1), 'back', { alpha });
    // right (+x)
    addFace([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], faceNormalColor(baseColor, 'right', 0.9), 'right', { alpha });
    // left (-x)
    addFace([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], faceNormalColor(baseColor, 'left', 0.86), 'left', { alpha });
  }

  faces.sort((a, b) => b.depth - a.depth);
  for (const f of faces) {
    g.beginPath();
    f.proj.forEach((p, i) => { if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); });
    g.closePath();
    g.globalAlpha = f.alpha ?? 1;
    g.fillStyle = f.color;
    g.fill();
    if (f.emissive) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = 'rgba(255,244,190,0.22)';
      g.fill();
      g.restore();
    }
    if (!f.wheelSide) {
      g.strokeStyle = 'rgba(12,24,24,0.22)';
      g.lineWidth = 0.8;
      g.stroke();
    } else if (f.rim) {
      g.strokeStyle = 'rgba(20,28,32,0.55)';
      g.lineWidth = 1;
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  // Reflectie / glans op de vloer
  g.save();
  g.globalAlpha = 0.12;
  g.fillStyle = getPaintScheme(vehicle).base;
  g.beginPath();
  g.ellipse(cx, baseFloor + span * 0.14, span * 0.82, span * 0.12, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Badge in de hoek
  g.save();
  g.font = '700 11px Fredoka, sans-serif';
  g.fillStyle = 'rgba(255,246,222,0.72)';
  g.textAlign = 'left';
  g.textBaseline = 'top';
  const label = `${m.brand || 'Wegwijs'} · ${(PAINTJOBS_BY_ID.get(vehicle.paintjob) || { name: 'Effen lak' }).name}`;
  g.fillText(label, 12, 11);
  g.restore();
}

export function showroomStatsHtml(vehicle, trailer = null) {
  const s = getVehicleStats(vehicle, trailer);
  const r = getVehicleRatings(vehicle, trailer);
  const bar = (label, val, max, unit = '') => {
    const pct = Math.round(clamp(val / max, 0, 1) * 100);
    return `<div class="sh-stat"><span>${label}</span><div class="sh-bar"><i style="width:${pct}%"></i></div><b>${unit ? Math.round(val) + unit : val.toFixed(1)}</b></div>`;
  };
  return `
    ${bar('Topsnelheid', s.topSpeedKmh, 240, ' km/u')}
    ${bar('Acceleratie', r.accel, 10)}
    ${bar('Wegligging', r.handling, 10)}
    ${bar('Laadcapaciteit', r.capacity, 50, ' eenh.')}
    <div class="sh-stat-row"><span>Versnellingsbak</span><b>${s.drivetrain}</b></div>
    <div class="sh-stat-row"><span>Motor</span><b>${s.cylinders ? s.cylinders + ' cil. · ' + s.engineType : 'Geen motor'}</b></div>
    <div class="sh-stat-row"><span>Trekhaak</span><b>${s.model.category === 'trailer' ? 'Alleen als aanhanger' : (s.model.trailerMax ? 'Ja · tot ' + s.model.trailerMax + ' eenh. trailer' : 'Nee')}</b></div>
  `;
}
