/*
 * Bovenaanzicht-showroom voor Wegwijs.
 *
 * Tekent het voertuig van bovenaf met dezelfde top-down tekening als in
 * het spel (drawVehicle uit art.js), gecentreerd in een parkeervak op een
 * stille vloer. Zo zie je direct wat een kleur-, lak- of accessoirekeuze
 * verandert. Op een gewone 2D-canvas, zonder WebGL of CDN.
 */
import { clamp } from './utils.js';
import {
  getModel, getVehicleStats, getVehicleRatings, PAINTJOBS_BY_ID
} from './vehicles.js';
import { drawVehicle } from './art.js';

export function drawShowroomTopDown(canvas, vehicle, opts = {}) {
  if (!canvas || !vehicle) return;
  const ctx = canvas.getContext('2d');
  const rect = canvas.getBoundingClientRect();
  const cssW = Math.max(220, rect.width || 360);
  const cssH = Math.max(150, rect.height || 260);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
  }
  const g = ctx;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, cssW, cssH);

  // Vloer van bovenaf: donkere ondergrond met een rustig raster.
  const bg = g.createLinearGradient(0, 0, 0, cssH);
  bg.addColorStop(0, '#1b4743');
  bg.addColorStop(1, '#11302e');
  g.fillStyle = bg;
  g.fillRect(0, 0, cssW, cssH);
  g.save();
  g.strokeStyle = 'rgba(255,244,214,0.055)';
  g.lineWidth = 1;
  g.beginPath();
  for (let x = cssW * 0.5 % 36; x < cssW; x += 36) { g.moveTo(x, 0); g.lineTo(x, cssH); }
  for (let y = cssH * 0.5 % 36; y < cssH; y += 36) { g.moveTo(0, y); g.lineTo(cssW, y); }
  g.stroke();
  g.restore();

  const m = getModel(vehicle.modelId);
  const halfL = vehicle.len || m.len || 40;
  const halfW = vehicle.wid || m.wid || 20;
  // Parkeervak iets groter dan het voertuig, met wat ademruimte eromheen.
  const bayL = halfL + Math.max(8, halfL * 0.16);
  const bayW = halfW + Math.max(7, halfW * 0.4);
  const angle = Number.isFinite(opts.angle) ? opts.angle : (Number.isFinite(opts.yaw) ? opts.yaw : -0.35);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  // Omvang van het gedraaide vak, zodat het altijd volledig in beeld past.
  const extX = Math.abs(cos) * bayL + Math.abs(sin) * bayW;
  const extY = Math.abs(sin) * bayL + Math.abs(cos) * bayW;
  const scale = Math.min((cssW * 0.9) / (2 * extX), (cssH * 0.84) / (2 * extY));

  g.save();
  g.translate(cssW * 0.5, cssH * 0.5);
  g.scale(scale, scale);
  g.rotate(angle);
  // Parkeervak onder het voertuig.
  g.fillStyle = 'rgba(9,26,25,0.35)';
  g.beginPath();
  if (g.roundRect) g.roundRect(-bayL, -bayW, bayL * 2, bayW * 2, Math.max(4, halfW * 0.45));
  else g.rect(-bayL, -bayW, bayL * 2, bayW * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,214,110,0.4)';
  g.lineWidth = Math.max(1.2, 1.4 / scale);
  g.setLineDash([Math.max(5, halfL * 0.22), Math.max(4, halfL * 0.16)]);
  g.stroke();
  g.setLineDash([]);
  g.restore();

  // Het voertuig zelf, met dezelfde tekening als op de weg.
  g.save();
  g.translate(cssW * 0.5, cssH * 0.5);
  g.scale(scale, scale);
  drawVehicle(g, { ...vehicle, style: vehicle.style || m.style, x: 0, y: 0, angle }, opts.time || 0);
  g.restore();

  // Label linksboven: merk en gekozen lakwerk.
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
