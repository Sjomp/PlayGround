import {
  TAU, PI, clamp, lerp, rgba, roundRectPath, ellipse, fillEllipse, pick, mulberry32
} from './utils.js';
import { getModel, getPaintScheme } from './vehicles.js';

/* ------------------------------------------------------------------ */
/*  Shared helpers                                                     */
/* ------------------------------------------------------------------ */

function shadow(g, rx, ry, a = 0.22) {
  g.save();
  g.fillStyle = `rgba(20,38,30,${a})`;
  g.beginPath();
  g.ellipse(3, 4, rx, ry, 0, 0, TAU);
  g.fill();
  g.restore();
}

function drawStar(g, x, y, r, color, rot = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const a = (i / 10) * TAU - PI / 2;
    if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = color;
  g.lineWidth = Math.max(1, r * 0.3);
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(120,72,22,.55)';
  g.stroke();
  g.fill();
  g.restore();
}

/* ------------------------------------------------------------------ */
/*  Buildings                                                          */
/* ------------------------------------------------------------------ */

function drawIcon(g, kind, x, y, r, color = '#fff4dc', accent = '#8a4a2a') {
  g.save();
  g.translate(x, y);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = Math.max(1.8, r * 0.16);
  if (kind === 'clock') {
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r * 0.62); g.moveTo(0, 0); g.lineTo(r * 0.45, r * 0.2); g.stroke();
  } else if (kind === 'croissant') {
    g.beginPath(); g.arc(0, r * 0.2, r, PI * 1.1, PI * 1.9); g.stroke();
    g.beginPath(); g.arc(0, -r * 0.2, r * 0.5, PI * 0.1, PI * 0.9); g.stroke();
  } else if (kind === 'cup') {
    roundRectPath(g, -r * 0.7, -r * 0.35, r * 1.3, r * 0.95, r * 0.3); g.stroke();
    g.beginPath(); g.arc(r * 0.65, r * 0.1, r * 0.32, -PI / 2, PI / 2); g.stroke();
    g.beginPath(); g.moveTo(-r * 0.3, -r * 0.65); g.quadraticCurveTo(-r * 0.1, -r * 0.92, -r * 0.3, -r * 1.05); g.stroke();
  } else if (kind === 'flower') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      fillEllipse(g, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.36, r * 0.28, color, a);
    }
    fillCircleSimple(g, 0, 0, r * 0.3, accent);
  } else if (kind === 'truck') {
    roundRectPath(g, -r, -r * 0.5, r * 1.35, r, r * 0.18); g.stroke();
    g.beginPath(); g.moveTo(r * 0.35, -r * 0.5); g.lineTo(r * 0.62, -r * 0.16); g.lineTo(r, -r * 0.16); g.lineTo(r, -r * 0.5); g.stroke();
    fillCircleSimple(g, -r * 0.45, r * 0.55, r * 0.22, color);
    fillCircleSimple(g, r * 0.55, r * 0.55, r * 0.22, color);
  } else if (kind === 'anchor') {
    g.beginPath(); g.arc(0, -r * 0.72, r * 0.2, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(0, -r * 0.5); g.lineTo(0, r * 0.8); g.moveTo(-r * 0.45, -r * 0.22); g.lineTo(r * 0.45, -r * 0.22); g.stroke();
    g.beginPath(); g.arc(0, r * 0.1, r * 0.75, PI * 0.15, PI * 0.85); g.stroke();
  } else if (kind === 'fish') {
    g.beginPath(); g.ellipse(-r * 0.15, 0, r * 0.62, r * 0.4, 0, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(r * 0.4, 0); g.lineTo(r * 0.95, -r * 0.45); g.lineTo(r * 0.95, r * 0.45); g.closePath(); g.fill();
    fillCircleSimple(g, -r * 0.42, -r * 0.1, r * 0.1, accent);
  } else if (kind === 'icecream') {
    g.beginPath(); g.moveTo(-r * 0.42, r * 0.05); g.lineTo(r * 0.42, r * 0.05); g.lineTo(0, r * 0.95); g.closePath(); g.stroke();
    g.beginPath(); g.arc(-r * 0.22, -r * 0.12, r * 0.36, 0, TAU); g.fill();
    g.beginPath(); g.arc(r * 0.22, -r * 0.12, r * 0.36, 0, TAU); g.fill();
    fillCircleSimple(g, 0, -r * 0.5, r * 0.26, color);
  } else if (kind === 'tea') {
    roundRectPath(g, -r * 0.72, -r * 0.2, r * 1.3, r * 0.85, r * 0.25); g.stroke();
    g.beginPath(); g.moveTo(r * 0.55, 0); g.quadraticCurveTo(r, 0, r * 0.65, r * 0.42); g.stroke();
    g.beginPath(); g.moveTo(-r * 0.15, -r * 0.55); g.quadraticCurveTo(r * 0.12, -r * 0.8, -r * 0.1, -r * 1.1); g.stroke();
  } else if (kind === 'barn') {
    g.beginPath(); g.moveTo(-r, r * 0.8); g.lineTo(-r, -r * 0.25); g.lineTo(0, -r); g.lineTo(r, -r * 0.25); g.lineTo(r, r * 0.8); g.closePath(); g.stroke();
    g.strokeRect(-r * 0.42, r * 0.1, r * 0.84, r * 0.7);
  } else if (kind === 'car') {
    roundRectPath(g, -r, -r * 0.18, r * 1.8, r * 0.72, r * 0.18); g.stroke();
    g.beginPath(); g.moveTo(-r * 0.45, -r * 0.18); g.lineTo(-r * 0.18, -r * 0.66); g.lineTo(r * 0.62, -r * 0.66); g.lineTo(r * 0.86, -r * 0.18); g.stroke();
    fillCircleSimple(g, -r * 0.5, r * 0.55, r * 0.2, color);
    fillCircleSimple(g, r * 0.5, r * 0.55, r * 0.2, color);
  } else if (kind === 'wrench') {
    g.beginPath(); g.moveTo(-r * 0.72, r * 0.72); g.lineTo(r * 0.28, -r * 0.28); g.stroke();
    g.beginPath(); g.arc(r * 0.45, -r * 0.45, r * 0.36, PI * 0.15, PI * 1.35); g.stroke();
    fillCircleSimple(g, -r * 0.72, r * 0.72, r * 0.16, color);
  } else if (kind === 'tag') {
    g.beginPath(); g.moveTo(-r * 0.82, -r * 0.28); g.lineTo(-r * 0.25, -r * 0.82); g.lineTo(r * 0.85, -r * 0.82); g.lineTo(r * 0.85, r * 0.35); g.lineTo(r * 0.3, r * 0.86); g.closePath(); g.stroke();
    fillCircleSimple(g, r * 0.28, -r * 0.3, r * 0.13, color);
  } else if (kind === 'dining') {
    g.beginPath(); g.arc(0, r * 0.05, r * 0.55, 0, TAU); g.stroke();
    g.beginPath(); g.arc(0, r * 0.05, r * 0.25, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(-r * 0.92, -r * 0.85); g.lineTo(-r * 0.92, -r * 0.25); g.moveTo(-r * 1.08, -r * 0.85); g.lineTo(-r * 1.08, -r * 0.25); g.moveTo(-r, -r * 0.85); g.lineTo(-r, r * 0.85); g.stroke();
    g.beginPath(); g.moveTo(r * 1.02, -r * 0.85); g.lineTo(r * 1.02, r * 0.85); g.stroke();
  } else if (kind === 'moon') {
    g.beginPath(); g.arc(0, 0, r * 0.78, PI * 0.25, PI * 1.75); g.stroke();
    g.beginPath(); g.arc(r * 0.28, 0, r * 0.58, PI * 0.62, PI * 1.38); g.stroke();
    fillCircleSimple(g, -r * 0.15, -r * 0.25, r * 0.14, color);
  } else if (kind === 'toy') {
    roundRectPath(g, -r * 0.9, r * 0.05, r * 0.8, r * 0.8, r * 0.14); g.stroke();
    roundRectPath(g, r * 0.05, -r * 0.2, r * 0.8, r * 0.8, r * 0.14); g.stroke();
    fillCircleSimple(g, -r * 0.5, r * 0.45, r * 0.14, color);
    fillCircleSimple(g, r * 0.45, r * 0.2, r * 0.14, color);
  } else if (kind === 'cross') {
    g.beginPath(); g.moveTo(0, -r); g.lineTo(0, r * 0.9); g.moveTo(-r * 0.55, -r * 0.28); g.lineTo(r * 0.55, -r * 0.28); g.stroke();
  } else if (kind === 'museum') {
    g.beginPath(); g.moveTo(-r, -r * 0.35); g.lineTo(0, -r); g.lineTo(r, -r * 0.35); g.closePath(); g.stroke();
    g.beginPath();
    for (let i = -1; i <= 1; i++) { g.moveTo(i * r * 0.58, -r * 0.28); g.lineTo(i * r * 0.58, r * 0.6); }
    g.moveTo(-r * 0.9, r * 0.68); g.lineTo(r * 0.9, r * 0.68); g.stroke();
  } else if (kind === 'apple') {
    g.beginPath(); g.arc(-r * 0.26, r * 0.1, r * 0.5, 0, TAU); g.arc(r * 0.26, r * 0.1, r * 0.5, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(0, -r * 0.3); g.quadraticCurveTo(r * 0.1, -r * 0.8, r * 0.35, -r * 0.9); g.stroke();
    g.beginPath(); g.ellipse(-r * 0.25, -r * 0.55, r * 0.28, r * 0.15, -0.5, 0, TAU); g.fill();
  } else if (kind === 'shell') {
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + (i / 4) * Math.PI;
      g.beginPath(); g.moveTo(0, r * 0.65); g.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9 + r * 0.2); g.stroke();
    }
    g.beginPath(); g.arc(0, r * 0.55, r * 0.5, PI, TAU); g.stroke();
  } else if (kind === 'honey') {
    // Honingpot met druipende lepel.
    roundRectPath(g, -r * 0.58, -r * 0.35, r * 1.16, r * 1.05, r * 0.28); g.stroke();
    g.beginPath(); g.moveTo(-r * 0.68, -r * 0.28); g.lineTo(r * 0.68, -r * 0.28); g.stroke();
    g.beginPath(); g.arc(0, r * 0.2, r * 0.22, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(r * 0.35, -r * 0.9); g.lineTo(r * 0.52, -r * 0.35); g.stroke();
    fillCircleSimple(g, r * 0.35, -r * 0.95, r * 0.2, color);
  } else if (kind === 'clover') {
    for (let i = 0; i < 3; i++) {
      const a = -PI / 2 + i * TAU / 3;
      g.beginPath(); g.arc(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.42, 0, TAU); g.stroke();
    }
    g.beginPath(); g.moveTo(0, r * 0.2); g.quadraticCurveTo(-r * 0.2, r * 0.72, r * 0.25, r * 0.95); g.stroke();
  }
  g.restore();
}

function fillCircleSimple(g, x, y, r, fill) {
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill();
}

export function buildingRise(b) {
  const levels = Math.max(1, Math.floor(Number(b.levels) || 1));
  // facadeRise maakt een hoge voorgevel (kerk, museum, pakhuis) zonder
  // verdiepingen toe te voegen: de spellogica blijft op één woonlaag.
  const facade = Math.min(52, Math.max(0, Number(b.facadeRise) || 0));
  if (levels <= 1) return facade;
  return Math.min(70, (levels - 1) * 14) + Math.min(24, facade);
}

export function drawBuilding(g, b, time, night = 0) {
  const { x, y, w, h } = b;
  const front = 18;
  const roofStyle = b.roofStyle || 'hip';
  const isFlat = roofStyle === 'flat';
  const levels = Math.max(1, Math.floor(Number(b.levels) || 1));
  const rise = buildingRise(b);
  const roofY = y - rise;
  const isChurch = b.kind === 'church';
  const isMuseum = b.kind === 'museum';
  const arch = b.arch || 'valley';
  g.save();
  // ground shadow
  g.fillStyle = 'rgba(22,42,34,.24)';
  roundRectPath(g, x - 8, roofY + 4, w + 18, h + rise + front + 10, 12);
  g.fill();

  // facade front strip (walls, doors, windows)
  const fy = y + h;
  if (rise > 0) {
    const wallTop = roofY + h - 4;
    const wallGradUp = g.createLinearGradient(0, wallTop, 0, fy + front);
    wallGradUp.addColorStop(0, shadeHex(b.wall, -0.03));
    wallGradUp.addColorStop(1, shadeHex(b.wall, -0.18));
    g.fillStyle = wallGradUp;
    g.fillRect(x + 3, wallTop, w - 6, fy + front - wallTop);
    const sideShade = g.createLinearGradient(x + 3, 0, x + w - 3, 0);
    sideShade.addColorStop(0, 'rgba(40,30,22,.2)');
    sideShade.addColorStop(0.12, 'rgba(40,30,22,0)');
    sideShade.addColorStop(0.88, 'rgba(40,30,22,0)');
    sideShade.addColorStop(1, 'rgba(40,30,22,.15)');
    g.fillStyle = sideShade;
    g.fillRect(x + 3, wallTop, w - 6, fy + front - wallTop);
  }
  const wallGrad = g.createLinearGradient(0, fy, 0, fy + front);
  wallGrad.addColorStop(0, b.wall);
  wallGrad.addColorStop(1, shadeHex(b.wall, -0.18));
  g.fillStyle = wallGrad;
  g.fillRect(x + 3, fy, w - 6, front);
  g.fillStyle = 'rgba(40,30,22,.25)';
  g.fillRect(x + 3, fy + front - 3, w - 6, 3.5);

  // stone plinth at corners
  g.fillStyle = 'rgba(60,48,36,.3)';
  g.fillRect(x + 3, fy + 3, 6, front - 4);
  g.fillRect(x + w - 9, fy + 3, 6, front - 4);

  // roof base
  const rg = g.createLinearGradient(x, roofY, x + w, roofY + h);
  rg.addColorStop(0, b.roof || '#c25f47');
  rg.addColorStop(1, b.roof2 || shadeHex(b.roof || '#c25f47', -0.2));
  g.fillStyle = rg;
  roundRectPath(g, x, roofY, w, h + 5, 9);
  g.fill();

  // roof texture: dakpannen, riet, plat dak of hout
  g.save();
  roundRectPath(g, x, roofY, w, h + 5, 9);
  g.clip();
  const roofCol = b.roof || '#c25f47';
  if (isFlat) {
    // Modern plat dak met dakrand en naden.
    g.fillStyle = 'rgba(255,255,255,.06)';
    g.fillRect(x + 8, roofY + 8, w - 16, h - 12);
    g.strokeStyle = 'rgba(35,40,46,.22)';
    g.lineWidth = 1.2;
    for (let yy = roofY + 20; yy < roofY + h; yy += 22) {
      g.beginPath(); g.moveTo(x + 10, yy); g.lineTo(x + w - 10, yy); g.stroke();
    }
    roundRectPath(g, x + 8, roofY + 8, w - 16, h - 12, 5);
    g.strokeStyle = 'rgba(255,250,240,.22)';
    g.lineWidth = 2;
    g.stroke();
  } else if (roofStyle === 'thatch') {
    // Rietdek: horizontale halmen met een zachte, dikke rand.
    g.lineCap = 'round';
    const bands = Math.max(6, Math.round(h / 12));
    for (let i = 0; i < bands; i++) {
      const yy = roofY + (i + 0.5) * (h / bands);
      g.strokeStyle = i % 2 ? 'rgba(255,232,186,.16)' : 'rgba(70,48,26,.18)';
      g.lineWidth = 2.2;
      g.beginPath();
      for (let xx = x - 4; xx <= x + w + 4; xx += 12) {
        const wob = Math.sin(xx * 0.17 + i * 1.7) * 3.2;
        if (xx === x - 4) g.moveTo(xx, yy + wob); else g.lineTo(xx, yy + wob);
      }
      g.stroke();
      g.strokeStyle = 'rgba(255,244,210,.14)';
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x + 6, yy + 4); g.lineTo(x + w - 6, yy + 4); g.stroke();
    }
  } else {
    const rows = Math.max(5, Math.round(h / 17));
    for (let i = 0; i < rows; i++) {
      const yy = roofY + (i + 0.35) * (h / rows);
      g.fillStyle = i % 2 ? 'rgba(255,255,255,.075)' : 'rgba(45,25,20,.075)';
      g.fillRect(x, yy, w, h / rows * 0.5);
      g.strokeStyle = 'rgba(50,28,22,.16)';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, yy + h / rows * 0.5); g.lineTo(x + w, yy + h / rows * 0.5); g.stroke();
      g.strokeStyle = 'rgba(50,28,22,.1)';
      const off = i % 2 ? 13 : 0;
      for (let xx = x + 12 + off; xx < x + w - 4; xx += 26) {
        g.beginPath(); g.moveTo(xx, yy - h / rows * 0.42); g.lineTo(xx, yy + h / rows * 0.08); g.stroke();
      }
    }
  }
  // sunlit slope
  const ridgeGrad = g.createLinearGradient(x, roofY, x + w * 0.5, roofY + h);
  ridgeGrad.addColorStop(0, 'rgba(255,244,214,.3)');
  ridgeGrad.addColorStop(0.45, 'rgba(255,244,214,0)');
  g.fillStyle = ridgeGrad;
  g.fillRect(x, roofY, w, h);

  if (!isFlat) {
    // dakvorm: horizontale nok, kruisgevel, topgevel of schilddak
    const ry = roofY + h * 0.3;
    g.lineCap = 'round';
    if (roofStyle === 'gable') {
      g.strokeStyle = 'rgba(255,240,215,.34)';
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(x + w / 2, roofY + 7); g.lineTo(x + w / 2, roofY + h - 2); g.stroke();
      g.strokeStyle = 'rgba(40,22,18,.28)';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(x + w / 2 + 3, roofY + 10); g.lineTo(x + w / 2 + 3, roofY + h); g.stroke();
      g.fillStyle = 'rgba(40,20,18,.14)';
      g.beginPath(); g.moveTo(x, roofY + 8); g.lineTo(x + w / 2, roofY + 8); g.lineTo(x + w / 2, roofY + h + 4); g.lineTo(x, roofY + h + 4); g.closePath(); g.fill();
    } else {
      g.strokeStyle = 'rgba(255,240,215,.34)';
      g.lineWidth = roofStyle === 'thatch' ? 5 : 3;
      g.beginPath(); g.moveTo(x + 8, ry); g.lineTo(x + w - 8, ry); g.stroke();
      g.strokeStyle = 'rgba(40,22,18,.25)';
      g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x + 8, ry + 3); g.lineTo(x + w - 8, ry + 3); g.stroke();
      if (roofStyle === 'cross') {
        g.strokeStyle = 'rgba(255,240,215,.3)';
        g.lineWidth = 3;
        g.beginPath(); g.moveTo(x + w / 2, roofY + 7); g.lineTo(x + w / 2, roofY + h * 0.58); g.stroke();
        g.strokeStyle = 'rgba(40,22,18,.22)';
        g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(x + w / 2 + 3, roofY + 10); g.lineTo(x + w / 2 + 3, roofY + h * 0.58); g.stroke();
      }
      // hip / thatch side shading
      g.fillStyle = 'rgba(40,20,18,.2)';
      g.beginPath(); g.moveTo(x, roofY + 8); g.lineTo(x + 16, roofY + 12); g.lineTo(x + 16, roofY + h + 4); g.lineTo(x, roofY + h + 4); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(x + w, roofY + 8); g.lineTo(x + w - 16, roofY + 12); g.lineTo(x + w - 16, roofY + h + 4); g.lineTo(x + w, roofY + h + 4); g.closePath(); g.fill();
      if (roofStyle === 'hip') {
        g.strokeStyle = 'rgba(40,22,18,.2)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(x + 14, roofY + 8); g.lineTo(x + 24, ry);
        g.moveTo(x + w - 14, roofY + 8); g.lineTo(x + w - 24, ry);
        g.stroke();
      }
    }
  }

  // Zonnepanelen op het dak.
  if (b.solar) {
    const sw = Math.min(Math.max(42, w * 0.36), 78);
    const sh = Math.min(30, h * 0.3);
    const px = x + 16, py = roofY + 13;
    roundRectPath(g, px, py, sw, sh, 3);
    g.fillStyle = '#284866';
    g.fill();
    g.strokeStyle = 'rgba(220,235,245,.65)';
    g.lineWidth = 1.4;
    g.stroke();
    g.strokeStyle = 'rgba(180,215,238,.45)';
    g.lineWidth = 1;
    const cols = sw > 54 ? 2 : 1;
    for (let c = 1; c < cols; c++) {
      g.beginPath(); g.moveTo(px + sw * c / cols, py); g.lineTo(px + sw * c / cols, py + sh); g.stroke();
    }
    g.beginPath(); g.moveTo(px, py + sh / 2); g.lineTo(px + sw, py + sh / 2); g.stroke();
  }

  // Dakkapellen.
  const dormers = b.dormers === true ? 1 : (b.dormers || 0);
  if (dormers > 0) {
    for (let i = 0; i < dormers; i++) {
      const fx = dormers === 1 ? 0.5 : 0.28 + (0.44 * i) / (dormers - 1);
      const cx = x + w * fx;
      const dy = roofY + h * 0.38;
      const dw = 22, dh = 15;
      roundRectPath(g, cx - dw / 2, dy, dw, dh, 3);
      g.fillStyle = shadeHex(b.wall || '#fbf0db', -0.05);
      g.fill();
      g.strokeStyle = 'rgba(55,34,24,.5)';
      g.lineWidth = 1.8;
      g.stroke();
      g.beginPath();
      g.moveTo(cx - dw / 2 - 3, dy + 1);
      g.lineTo(cx, dy - 8);
      g.lineTo(cx + dw / 2 + 3, dy + 1);
      g.closePath();
      g.fillStyle = b.roof2 || shadeHex(b.roof || '#c25f47', -0.2);
      g.fill();
      g.strokeStyle = 'rgba(45,28,20,.45)';
      g.lineWidth = 1.5;
      g.stroke();
      roundRectPath(g, cx - 7, dy + 4, 14, 9, 2);
      g.fillStyle = `rgba(${Math.round(lerp(120, 255, night))},${Math.round(lerp(190, 214, night))},${Math.round(lerp(214, 130, night))},.95)`;
      g.fill();
      g.strokeStyle = 'rgba(255,250,240,.8)';
      g.lineWidth = 1.2;
      g.stroke();
    }
  }

  // Extra ramen op de dakvoet voor enkelvoudige huizen met een zolderrij.
  const levelRows = rise === 0 && b.upperRow ? 1 : 0;
  if (levelRows > 0) {
    const count = Math.max(2, Math.floor(w / 42));
    for (let row = 0; row < levelRows; row++) {
      const yy = roofY + h - 24 - row * 19;
      if (yy < roofY + 8) break;
      if (row > 0) {
        // Subtiele verdiepingsband tussen de woonlagen.
        g.fillStyle = 'rgba(28,34,38,.12)';
        g.fillRect(x + 8, yy + 13, w - 16, 2.4);
        g.fillStyle = 'rgba(255,248,232,.16)';
        g.fillRect(x + 8, yy + 11.2, w - 16, 1.1);
      }
      for (let i = 0; i < count; i++) {
        const wx = x + 18 + i * ((w - 36 - 14) / (count - 1 || 1));
        roundRectPath(g, wx, yy, 14, 10, 2.5);
        g.fillStyle = `rgba(${Math.round(lerp(120, 255, night))},${Math.round(lerp(190, 214, night))},${Math.round(lerp(214, 130, night))},.95)`;
        g.fill();
        g.strokeStyle = 'rgba(255,250,240,.85)';
        g.lineWidth = 1.6;
        g.stroke();
        g.strokeStyle = 'rgba(70,58,46,.4)';
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(wx + 7, yy); g.lineTo(wx + 7, yy + 10); g.stroke();
      }
    }
  }
  // Dakterras met penthouse op de hoogste flats.
  if (isFlat && b.levels >= 4 && w >= 120) {
    const pw = Math.round(Math.min(w * 0.36, 68));
    const ph = Math.round(Math.min(h * 0.24, 30));
    const px = x + w / 2 - pw / 2;
    const py = roofY + Math.max(12, h * 0.16);
    roundRectPath(g, px + 4, py + 5, pw, ph, 6);
    g.fillStyle = 'rgba(18,24,28,.22)';
    g.fill();
    roundRectPath(g, px, py, pw, ph, 5);
    g.fillStyle = shadeHex(b.wall || '#fbf0db', -0.06);
    g.fill();
    g.strokeStyle = 'rgba(50,40,32,.45)';
    g.lineWidth = 1.8;
    g.stroke();
    roundRectPath(g, px + 8, py + 7, pw - 16, Math.max(6, ph - 14), 3);
    g.fillStyle = `rgba(${Math.round(lerp(110, 250, night))},${Math.round(lerp(175, 208, night))},${Math.round(lerp(205, 128, night))},.9)`;
    g.fill();
    g.strokeStyle = 'rgba(255,250,240,.75)';
    g.lineWidth = 1.2;
    g.stroke();
    if (b.levels >= 5) {
      g.strokeStyle = 'rgba(70,58,46,.55)';
      g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(px + pw - 12, py + 4); g.lineTo(px + pw - 12, py - 7); g.stroke();
      g.beginPath(); g.moveTo(px + pw - 16, py - 4); g.lineTo(px + pw - 8, py - 4); g.stroke();
    }
  }
  g.restore();

  // Rond hoektorentje bij een torenhuis.
  if (roofStyle === 'tower') {
    const tx = x + 21, ty = roofY + 23, tr = 18;
    g.fillStyle = 'rgba(22,42,34,.22)';
    g.beginPath(); g.arc(tx + 3, ty + 4, tr, 0, TAU); g.fill();
    g.beginPath(); g.arc(tx, ty, tr, 0, TAU);
    g.fillStyle = b.wall || '#f7ead2';
    g.fill();
    g.strokeStyle = 'rgba(55,34,24,.5)';
    g.lineWidth = 2.2;
    g.stroke();
    g.beginPath(); g.arc(tx, ty, tr * 0.78, 0, TAU);
    g.fillStyle = b.roof || '#c25f47';
    g.fill();
    g.strokeStyle = 'rgba(45,26,20,.42)';
    g.lineWidth = 1.8;
    g.stroke();
    g.beginPath(); g.arc(tx, ty, tr * 0.32, 0, TAU);
    g.fillStyle = b.roof2 || '#a54834';
    g.fill();
    g.beginPath(); g.moveTo(tx, ty - tr * 0.95); g.lineTo(tx, ty - tr - 10); g.strokeStyle = '#7a5a3a'; g.lineWidth = 2; g.stroke();
    g.fillStyle = b.accent || '#ffd166';
    g.beginPath(); g.moveTo(tx, ty - tr - 10); g.lineTo(tx + 12, ty - tr - 6); g.lineTo(tx, ty - tr - 2); g.closePath(); g.fill();
    roundRectPath(g, tx - 4, ty - 3, 8, 10, 2);
    g.fillStyle = `rgba(${Math.round(lerp(120, 255, night))},${Math.round(lerp(190, 214, night))},${Math.round(lerp(214, 130, night))},.9)`;
    g.fill();
  }

  // roof outline
  roundRectPath(g, x + 1.5, roofY + 1.5, w - 3, h + 3, 8);
  g.strokeStyle = 'rgba(50,28,20,.42)';
  g.lineWidth = 3;
  g.stroke();
  roundRectPath(g, x + 2.5, roofY + 2.5, w - 5, h + 1, 7);
  g.strokeStyle = 'rgba(255,240,215,.28)';
  g.lineWidth = 1.4;
  g.stroke();

  // Regionale dakornamenten: trapgevels (Hollandse steden), zeegevels langs
  // de kust en decoratieve noklijsten.
  if (b.steppedGable && !isFlat) {
    const stepH = 5.5;
    const stepW = Math.max(7, Math.min(15, w / 11));
    const steps = 4;
    for (let side = -1; side <= 1; side += 2) {
      for (let k = 0; k < steps; k++) {
        const bw = stepW;
        const bx = x + w / 2 + side * (k * stepW + (side < 0 ? stepW : 0));
        const by = roofY - (steps - k) * stepH;
        g.fillStyle = shadeHex(b.wall || '#f3e7d0', k % 2 ? 0.04 : -0.02);
        g.fillRect(bx, by, bw, (steps - k) * stepH + 3);
        g.strokeStyle = 'rgba(60,42,32,.32)';
        g.lineWidth = 1.2;
        g.strokeRect(bx, by, bw, (steps - k) * stepH + 3);
      }
    }
    // topsteen
    g.fillStyle = shadeHex(b.accent || b.roof || '#e9b44c', 0.05);
    g.fillRect(x + w / 2 - stepW / 2, roofY - steps * stepH - 4, stepW, 5);
  }
  if (b.seasideGable && !isFlat) {
    g.save();
    g.strokeStyle = 'rgba(255,250,238,.78)';
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    const gy = roofY + Math.min(22, h * 0.34);
    g.beginPath();
    g.moveTo(x + 12, gy);
    g.lineTo(x + w / 2, roofY + 5);
    g.lineTo(x + w - 12, gy);
    g.stroke();
    g.strokeStyle = 'rgba(70,48,34,.22)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x + 12, gy + 3);
    g.lineTo(x + w / 2, roofY + 8);
    g.lineTo(x + w - 12, gy + 3);
    g.stroke();
    // ronde zolderruit
    fillCircleSimple(g, x + w / 2, roofY + 25, 7, 'rgba(165,215,228,.85)');
    g.strokeStyle = 'rgba(255,250,238,.85)';
    g.lineWidth = 1.8;
    g.beginPath(); g.arc(x + w / 2, roofY + 25, 7, 0, TAU); g.stroke();
    g.restore();
  }
  if (b.roofFinial && !isFlat) {
    g.strokeStyle = b.accent || '#e9b44c';
    g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(x + w / 2, roofY + 4); g.lineTo(x + w / 2, roofY - 9); g.stroke();
    fillCircleSimple(g, x + w / 2, roofY - 10, 3.2, b.accent || '#e9b44c');
  }

  // Verdiepingsgevel: de bovenverdiepingen lopen zichtbaar tot aan het dak.
  if (rise > 0) {
    const facadeTop = roofY + h + 5;
    const facadeH = Math.max(6, fy - facadeTop);
    if (isChurch) {
      // Gebrandschilderde spitsboogvensters en een roosvenster in de hoge gevel.
      const wallH = Math.max(18, facadeH);
      const lancets = w >= 180 ? [0.14, 0.29, 0.71, 0.86] : [0.18, 0.82];
      for (const f of lancets) {
        const lx = x + w * f;
        const lw = 11;
        const lh = Math.max(12, wallH * 0.66);
        const ly = facadeTop + wallH * 0.14;
        g.save();
        roundRectPath(g, lx - lw / 2, ly + lw / 2, lw, lh - lw / 2, 1.5);
        g.fillStyle = '#2d4a7a';
        g.fill();
        g.beginPath();
        g.moveTo(lx - lw / 2, ly + lw / 2);
        g.quadraticCurveTo(lx, ly - 3, lx + lw / 2, ly + lw / 2);
        g.closePath();
        g.fillStyle = '#3a5f96';
        g.fill();
        g.strokeStyle = 'rgba(60,44,32,.72)';
        g.lineWidth = 1.6;
        g.stroke();
        // gekleurde glaspanelen
        const paneCols = ['#f2c14e', '#d95d7a', '#62b0c8', '#9a7bd0'];
        const panes = 4;
        for (let p = 0; p < panes; p++) {
          const py = ly + lw / 2 + p * ((lh - lw / 2 - 2) / panes);
          g.fillStyle = paneCols[p % paneCols.length];
          g.globalAlpha = 0.78;
          roundRectPath(g, lx - lw / 2 + 1.4, py + 0.8, lw - 2.8, Math.max(2, (lh - lw / 2) / panes - 1.6), 1);
          g.fill();
          g.globalAlpha = 1;
          g.strokeStyle = 'rgba(30,26,24,.5)';
          g.lineWidth = 0.9;
          g.beginPath(); g.moveTo(lx - lw / 2 + 1.4, py); g.lineTo(lx + lw / 2 - 1.4, py); g.stroke();
        }
        g.restore();
      }
      // Roosvenster hoog in het midden van de gevel.
      const rx = x + w / 2;
      const ry = facadeTop + wallH * 0.44;
      const rr = Math.min(13, Math.max(7, wallH * 0.32));
      fillCircleSimple(g, rx, ry, rr + 2.5, shadeHex(b.wall || '#f3e7d0', -0.2));
      fillCircleSimple(g, rx, ry, rr, '#2d4a7a');
      for (let i = 0; i < 6; i++) {
        const a0 = (i / 6) * TAU, a1 = ((i + 1) / 6) * TAU;
        g.beginPath();
        g.moveTo(rx, ry);
        g.arc(rx, ry, rr - 1, a0, a1);
        g.closePath();
        g.fillStyle = ['#f2c14e', '#d95d7a', '#62b0c8', '#9a7bd0'][i % 4];
        g.globalAlpha = 0.8;
        g.fill();
        g.globalAlpha = 1;
      }
      fillCircleSimple(g, rx, ry, rr * 0.32, '#f6d27a');
      g.strokeStyle = 'rgba(255,246,224,.65)';
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(rx, ry, rr, 0, TAU); g.stroke();
    } else if (isMuseum) {
      // Neoclassicistische gevel: galerijramen, pilasters en een kroonlijst.
      const wallTop = facadeTop + 1;
      const wallBottom = fy + front - 1;
      const wallH = Math.max(12, wallBottom - wallTop);
      const winFracs = [0.17, 0.35, 0.65, 0.83];
      for (const f of winFracs) {
        const wx = x + w * f;
        const ww = 12;
        const wh = Math.max(8, wallH * 0.46);
        const wy = wallTop + wallH * 0.2;
        roundRectPath(g, wx - ww / 2, wy, ww, wh, 2.5);
        g.fillStyle = `rgba(${Math.round(lerp(135, 250, night))},${Math.round(lerp(190, 214, night))},${Math.round(lerp(208, 138, night))},.95)`;
        g.fill();
        g.strokeStyle = 'rgba(255,250,238,.8)';
        g.lineWidth = 1.4;
        g.stroke();
        g.strokeStyle = 'rgba(70,58,46,.35)';
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx, wy + wh); g.stroke();
      }
      const cols = Math.max(4, Math.ceil(w / 42));
      for (let i = 0; i <= cols; i++) {
        const cxp = x + 9 + (w - 18) * (i / cols);
        if (Math.abs(cxp - (x + w / 2)) < 17) continue;
        g.fillStyle = shadeHex(b.wall || '#f3e7d0', 0.13);
        g.fillRect(cxp - 3, wallTop, 6, wallH);
        g.fillStyle = 'rgba(255,250,238,.55)';
        g.fillRect(cxp - 3, wallTop, 1.5, wallH);
        g.fillStyle = 'rgba(64,50,36,.3)';
        g.fillRect(cxp + 2.2, wallTop, 1.2, wallH);
        g.fillStyle = shadeHex(b.wall || '#f3e7d0', 0.04);
        g.fillRect(cxp - 5, wallTop - 2, 10, 3.5);
        g.fillRect(cxp - 5, wallBottom - 2.5, 10, 3);
      }
      g.fillStyle = 'rgba(255,250,238,.5)';
      g.fillRect(x + 5, wallTop - 3, w - 10, 2.4);
      g.fillStyle = 'rgba(60,46,32,.32)';
      g.fillRect(x + 5, wallTop - 0.8, w - 10, 1.2);
    } else {
      const rows = Math.max(1, levels - 1);
      const rowH = facadeH / rows;
      const count = Math.max(2, Math.floor((w - 28) / 34));
      for (let row = 0; row < rows; row++) {
        const bandY = facadeTop + row * rowH;
        if (row > 0) {
          g.fillStyle = 'rgba(30,36,40,.18)';
          g.fillRect(x + 4, bandY, w - 8, 1.5);
          g.fillStyle = 'rgba(255,248,232,.2)';
          g.fillRect(x + 4, bandY + 1.5, w - 8, 1);
        }
        const wh = clamp(rowH * 0.62, 6, 10);
        const wy = bandY + (rowH - wh) * 0.48;
        for (let i = 0; i < count; i++) {
          const wx = x + 18 + i * ((w - 36 - 14) / Math.max(1, count - 1 || 1));
          roundRectPath(g, wx, wy, 14, wh, 2);
          g.fillStyle = `rgba(${Math.round(lerp(120, 255, night))},${Math.round(lerp(190, 214, night))},${Math.round(lerp(214, 130, night))},.95)`;
          g.fill();
          g.strokeStyle = 'rgba(255,250,240,.85)';
          g.lineWidth = 1.4;
          g.stroke();
          g.strokeStyle = 'rgba(70,58,46,.38)';
          g.lineWidth = 1;
          g.beginPath(); g.moveTo(wx + 7, wy); g.lineTo(wx + 7, wy + wh); g.stroke();
        }
      }
    }
    // Kroonlijst tussen de woonlagen en de begane grond.
    g.fillStyle = 'rgba(40,30,22,.24)';
    g.fillRect(x + 3, fy - 2.5, w - 6, 2.5);
    g.fillStyle = 'rgba(255,248,232,.3)';
    g.fillRect(x + 3, fy - 4, w - 6, 1.5);
  }

  // eave shadow over facade
  const eaveY = rise > 0 ? roofY + h + 1 : fy;
  const ev = g.createLinearGradient(0, eaveY, 0, eaveY + 11);
  ev.addColorStop(0, 'rgba(28,20,16,.48)');
  ev.addColorStop(1, 'rgba(28,20,16,0)');
  g.fillStyle = ev;
  g.fillRect(x + 2, eaveY, w - 4, 12);

  // Regionale geveltextuur: baksteen, speklagen en vakwerkbalken.
  const wallTopY = rise > 0 ? roofY + h + 5 : fy;
  const wallBottomY = fy + front;
  if (b.brick) {
    g.save();
    g.beginPath(); g.rect(x + 3, wallTopY, w - 6, wallBottomY - wallTopY); g.clip();
    g.strokeStyle = 'rgba(112,62,42,.22)';
    g.lineWidth = 1;
    for (let yy = wallTopY + 7; yy < wallBottomY; yy += 6.5) {
      g.beginPath(); g.moveTo(x + 3, yy); g.lineTo(x + w - 3, yy); g.stroke();
    }
    g.strokeStyle = 'rgba(112,62,42,.16)';
    for (let yy = wallTopY + 7, row = 0; yy < wallBottomY; yy += 6.5, row++) {
      for (let xx = x + 14 + (row % 2) * 9; xx < x + w - 6; xx += 18) {
        g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx, Math.min(wallBottomY, yy + 6.5)); g.stroke();
      }
    }
    g.restore();
  }
  if (b.stoneTrim) {
    g.fillStyle = 'rgba(255,250,238,.55)';
    g.fillRect(x + 4, wallTopY, w - 8, 2.6);
    g.fillStyle = 'rgba(102,88,72,.34)';
    g.fillRect(x + 4, wallTopY + 2.4, w - 8, 1.2);
    g.fillStyle = 'rgba(255,250,238,.32)';
    g.fillRect(x + 4, fy + front - 5, w - 8, 1.8);
  }
  if (b.timberFrame) {
    g.save();
    g.strokeStyle = 'rgba(74,48,30,.72)';
    g.lineWidth = 2.1;
    g.lineCap = 'butt';
    const bays = Math.max(2, Math.round(w / 44));
    for (let i = 0; i <= bays; i++) {
      const bx = x + 8 + (w - 16) * (i / bays);
      g.beginPath(); g.moveTo(bx, wallTopY); g.lineTo(bx, wallBottomY); g.stroke();
    }
    // diagonale vakwerkstijlen in de onderste helft
    if (wallBottomY - wallTopY > 22) {
      g.lineWidth = 1.7;
      const y1 = wallTopY + (wallBottomY - wallTopY) * (isChurch ? 0.55 : 0.68);
      for (let i = 0; i < bays; i++) {
        const bx0 = x + 8 + (w - 16) * (i / bays);
        const bx1 = x + 8 + (w - 16) * ((i + 1) / bays);
        if (i % 2) { g.beginPath(); g.moveTo(bx0, wallBottomY - 2); g.lineTo(bx1, y1); g.stroke(); }
      }
    }
    g.restore();
  }
  if (b.shutters && b.shutterColor) {
    // Kleine luiken worden bij de ramen zelf getekend; hier alleen de kleur vastleggen.
  }

  // door(s) & windows along facade
  const doorW = isChurch ? 28 : (b.kind === 'townhall' || isMuseum ? 24 : 18);
  const dx = x + w * 0.5 - doorW / 2;
  if (isChurch) {
    // Grote spitsboogdeur met dubbele deur en stenen omlijsting.
    g.save();
    g.fillStyle = shadeHex(b.wall || '#f3e7d0', -0.22);
    roundRectPath(g, dx - 6, fy + 1, doorW + 12, front - 1, 7); g.fill();
    g.strokeStyle = 'rgba(58,40,28,.5)'; g.lineWidth = 1.8; g.stroke();
    roundRectPath(g, dx, fy + 3, doorW, front - 1, 8);
    g.fillStyle = shadeHex(b.roof2 || '#6b3f2f', -0.18); g.fill();
    g.strokeStyle = 'rgba(32,20,14,.65)'; g.lineWidth = 2; g.stroke();
    g.beginPath(); g.moveTo(x + w / 2, fy + 3.5); g.lineTo(x + w / 2, fy + front + 1); g.stroke();
    fillCircleSimple(g, dx + 5, fy + 11, 1.7, b.accent || '#ffd166');
    fillCircleSimple(g, dx + doorW - 5, fy + 11, 1.7, b.accent || '#ffd166');
    // stenen trap
    g.fillStyle = 'rgba(244,236,218,.78)';
    roundRectPath(g, dx - 10, fy + front - 2, doorW + 20, 4, 2); g.fill();
    g.restore();
  } else if (isMuseum) {
    g.save();
    roundRectPath(g, dx, fy + 3, doorW, front - 2, 3);
    g.fillStyle = shadeHex(b.roof2 || '#4a3a2e', -0.12); g.fill();
    g.strokeStyle = 'rgba(35,22,16,.55)'; g.lineWidth = 2; g.stroke();
    // timpaan boven de ingang
    g.fillStyle = shadeHex(b.wall || '#f3e7d0', 0.08);
    g.beginPath(); g.moveTo(dx - 8, fy + 3); g.lineTo(dx + doorW / 2, fy - 6); g.lineTo(dx + doorW + 8, fy + 3); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(58,40,28,.45)'; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = 'rgba(244,236,218,.78)';
    roundRectPath(g, dx - 6, fy + front - 2, doorW + 12, 4, 2); g.fill();
    g.restore();
  } else {
    roundRectPath(g, dx, fy + 3, doorW, front - 2, 4);
    g.fillStyle = shadeHex(b.roof2 || '#7a4b33', -0.12);
    g.fill();
    g.strokeStyle = 'rgba(35,22,16,.55)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#ffd166';
    g.beginPath(); g.arc(dx + doorW - 4.5, fy + 12, 1.6, 0, TAU); g.fill();
    // little step
    g.fillStyle = 'rgba(245,235,215,.7)';
    roundRectPath(g, dx - 5, fy + front - 2, doorW + 10, 4, 2); g.fill();
  }

  // garagepoort aan de zijkant van de voorgevel
  let garageX = null;
  if (b.garage) {
    const gw = Math.min(46, w * 0.3), gh = front - 4;
    garageX = b.garageSide > 0 ? x + w - gw - 10 : x + 10;
    roundRectPath(g, garageX, fy + 2, gw, gh, 3);
    g.fillStyle = '#d8d2c4';
    g.fill();
    g.strokeStyle = 'rgba(55,45,36,.5)';
    g.lineWidth = 1.8;
    g.stroke();
    g.strokeStyle = 'rgba(90,80,68,.35)';
    g.lineWidth = 1;
    for (let yy = fy + 6; yy < fy + 2 + gh - 2; yy += 4) {
      g.beginPath(); g.moveTo(garageX + 3, yy); g.lineTo(garageX + gw - 3, yy); g.stroke();
    }
    roundRectPath(g, garageX - 3, fy + front - 2, gw + 6, 4, 2);
    g.fillStyle = '#c4bcab';
    g.fill();
  }

  const winCount = Math.max(1, Math.floor((w - 40) / 38));
  for (let i = 0; i < winCount; i++) {
    const wx = x + 20 + i * ((w - 40 - 16) / Math.max(1, winCount - 1 || 1));
    if (Math.abs(wx + 8 - (x + w / 2)) < 22) continue;
    if (garageX !== null && wx + 16 > garageX - 4 && wx < garageX + 50) continue;
    const glow = b.windowGlow ? (0.25 + night * 0.75) : 0.2;
    roundRectPath(g, wx, fy + 4, 16, 11, 3);
    g.fillStyle = `rgba(${Math.round(lerp(120, 255, glow))},${Math.round(lerp(190, 214, glow))},${Math.round(lerp(214, 130, glow))},.95)`;
    g.fill();
    g.strokeStyle = 'rgba(255,250,240,.85)'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = 'rgba(70,58,46,.35)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(wx + 8, fy + 4); g.lineTo(wx + 8, fy + 15); g.stroke();
    if (b.windowGlow) {
      roundRectPath(g, wx - 3, fy + 13, 22, 4, 1.5);
      g.fillStyle = shadeHex(b.roof2 || '#7a4b33', -0.1); g.fill();
    }
  }

  // awning / sign band
  if (b.awning) {
    const aw = Math.min(w - 18, 76);
    const ax = x + w / 2 - aw / 2, ay = fy + 1;
    g.save();
    roundRectPath(g, ax, ay, aw, 11, 4);
    g.clip();
    for (let i = 0; i < 8; i++) {
      g.fillStyle = b.awning[i % 2];
      g.fillRect(ax + i * (aw / 8), ay, aw / 8 + 0.5, 11);
    }
    // scalloped edge
    g.fillStyle = 'rgba(20,14,12,.18)';
    g.fillRect(ax, ay + 9, aw, 2);
    g.restore();
    roundRectPath(g, ax, ay, aw, 11, 4);
    g.strokeStyle = 'rgba(60,40,30,.4)'; g.lineWidth = 1.5; g.stroke();
  }

  // signage plaque above door or on roof front
  if (b.icon) {
    const plaqueX = x + 16, plaqueY = roofY + h - 26;
    g.save();
    g.translate(plaqueX + 16, plaqueY + 13);
    // hanging sign with two chains
    g.strokeStyle = 'rgba(60,42,30,.8)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-11, -16); g.lineTo(-11, -9); g.moveTo(11, -16); g.lineTo(11, -9); g.stroke();
    roundRectPath(g, -19, -9, 38, 26, 7);
    g.fillStyle = b.accent || '#ffd166'; g.fill();
    g.strokeStyle = 'rgba(70,44,24,.6)'; g.lineWidth = 2.2; g.stroke();
    drawIcon(g, b.icon, 0, 4, 9, '#fff8ea', '#7a4a2a');
    g.restore();
  }

  // special architectural details
  if (b.kind === 'townhall') {
    // cupola with clock
    g.save();
    g.translate(x + w / 2, roofY + h * 0.32);
    shadow(g, 26, 12, 0.25);
    roundRectPath(g, -22, -22, 44, 44, 8);
    g.fillStyle = '#f5e8cf'; g.fill();
    g.strokeStyle = 'rgba(70,48,32,.5)'; g.lineWidth = 2.5; g.stroke();
    fillCircleSimple(g, 0, 0, 15, '#fff6e2');
    g.strokeStyle = '#8f5b34'; g.lineWidth = 2.5; g.stroke();
    g.strokeStyle = '#6b4327'; g.lineWidth = 2.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -9); g.moveTo(0, 0); g.lineTo(6, 3); g.stroke();
    // golden dome
    g.beginPath(); g.arc(0, 0, 21, PI, TAU); g.fillStyle = '#f0c14b'; g.fill();
    g.restore();
    // flags
    for (const fx of [x + 15, x + w - 15]) {
      g.strokeStyle = '#7a5a3a'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(fx, roofY + 10); g.lineTo(fx, roofY - 12); g.stroke();
      g.fillStyle = fx < x + w / 2 ? '#ef6f5b' : '#3ba7a3';
      g.beginPath(); g.moveTo(fx, roofY - 12); g.lineTo(fx + 15, roofY - 8); g.lineTo(fx, roofY - 3); g.closePath(); g.fill();
    }
  }
  if (b.kind === 'shop' || b.kind === 'barn' || b.kind === 'cottage' || b.kind === 'farmhouse' || b.kind === 'house') {
    // chimney with smoke hint
    const cx = x + w - 26, cy = roofY + 18;
    roundRectPath(g, cx - 8, cy - 10, 16, 20, 4);
    g.fillStyle = '#a8765a'; g.fill();
    g.strokeStyle = 'rgba(50,32,24,.5)'; g.lineWidth = 2; g.stroke();
    roundRectPath(g, cx - 10, cy - 12, 20, 7, 3);
    g.fillStyle = '#c99474'; g.fill();
    // skylight
    roundRectPath(g, x + 24, roofY + h * 0.42, 22, 15, 4);
    g.fillStyle = 'rgba(160,215,230,.8)'; g.fill();
    g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = 'rgba(80,100,110,.35)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x + 35, roofY + h * 0.42); g.lineTo(x + 35, roofY + h * 0.42 + 15); g.stroke();
  }
  if (b.kind === 'farmhouse') {
    // front porch
    g.fillStyle = '#7c5a3f';
    g.fillRect(x + w / 2 - 32, fy + front - 3, 64, 9);
    g.fillStyle = 'rgba(255,235,205,.35)';
    g.fillRect(x + w / 2 - 32, fy + front - 3, 64, 2);
  }
  if (b.kind === 'barn') {
    // big white X doors on facade
    g.save();
    roundRectPath(g, x + w / 2 - 26, fy + 2, 52, front - 1, 3);
    g.fillStyle = '#8a332b'; g.fill();
    g.strokeStyle = '#fff3df'; g.lineWidth = 2.6; g.stroke();
    g.beginPath();
    g.moveTo(x + w / 2 - 24, fy + 4); g.lineTo(x + w / 2 + 24, fy + front - 2);
    g.moveTo(x + w / 2 + 24, fy + 4); g.lineTo(x + w / 2 - 24, fy + front - 2);
    g.stroke();
    g.restore();
  }
  if (b.kind === 'market') {
    // striped roof panels
    g.save();
    roundRectPath(g, x, y, w, h, 9); g.clip();
    const stripeW = 26;
    for (let i = 0; i < Math.ceil(w / stripeW); i++) {
      if (i % 2) continue;
      g.fillStyle = 'rgba(255,244,222,.25)';
      g.fillRect(x + i * stripeW, y, stripeW * 0.5, h);
    }
    g.restore();
  }
  if (b.kind === 'kiosk') {
    // round roof window
    fillCircleSimple(g, x + w / 2, y + h * 0.5, 17, 'rgba(255,244,220,.55)');
    g.strokeStyle = 'rgba(70,44,28,.35)'; g.lineWidth = 2.5; g.beginPath(); g.arc(x + w / 2, y + h * 0.5, 17, 0, TAU); g.stroke();
  }
  // Extra schoorstenen (naast de standaardschoorsteen rechts).
  const extraChimneys = Math.max(0, Math.min(2, (Number(b.chimneys) || 1) - 1));
  for (let i = 0; i < extraChimneys; i++) {
    const ccx = x + (extraChimneys === 1 ? 30 : 30 + i * (w - 82));
    const ccy = roofY + 17 + (i % 2) * 4;
    roundRectPath(g, ccx - 7, ccy - 9, 14, 18, 3.5);
    g.fillStyle = b.brick ? '#b07a60' : '#a8765a'; g.fill();
    g.strokeStyle = 'rgba(50,32,24,.5)'; g.lineWidth = 1.8; g.stroke();
    roundRectPath(g, ccx - 9, ccy - 11, 18, 6, 2.5);
    g.fillStyle = b.brick ? '#cf957b' : '#c99474'; g.fill();
  }
  // Voortuinportaal: klein houten afdak boven de voordeur.
  if (b.porch && !isChurch && !isMuseum && b.kind !== 'garage') {
    const pcy = fy - 1;
    roundRectPath(g, x + w / 2 - 25, pcy - 9, 50, 11, 3);
    g.fillStyle = shadeHex(b.roof2 || '#6b4a32', -0.08); g.fill();
    g.strokeStyle = 'rgba(45,28,18,.5)'; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = 'rgba(255,244,220,.25)';
    g.fillRect(x + w / 2 - 22, pcy - 8, 44, 2);
    g.fillStyle = b.wall || '#f3e7d0';
    g.fillRect(x + w / 2 - 23, pcy + 1, 4, front - 2);
    g.fillRect(x + w / 2 + 19, pcy + 1, 4, front - 2);
    g.strokeStyle = 'rgba(55,36,24,.4)'; g.lineWidth = 1.2;
    g.strokeRect(x + w / 2 - 23, pcy + 1, 4, front - 2);
    g.strokeRect(x + w / 2 + 19, pcy + 1, 4, front - 2);
  }
  g.restore();
}

function shadeHex(hex, amt) {
  if (!hex || hex[0] !== '#') return hex;
  let h = hex.slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const r = clamp(parseInt(h.slice(0, 2), 16) * (1 + amt), 0, 255) | 0;
  const g2 = clamp(parseInt(h.slice(2, 4), 16) * (1 + amt), 0, 255) | 0;
  const b = clamp(parseInt(h.slice(4, 6), 16) * (1 + amt), 0, 255) | 0;
  return `rgb(${r},${g2},${b})`;
}

/* chimney smoke anchor points come from building metadata (smoke: [x,y]) */

/* ------------------------------------------------------------------ */
/*  People                                                             */
/* ------------------------------------------------------------------ */

export const HERO_LOOK = {
  jacket: '#2f8f8c', pants: '#3b4f6b', skin: '#f2c19d', hair: '#6a452c',
  hatKind: 'cap', hatColor: '#f2b33d', shirt: '#fff3df', backpack: '#d97a4a', scarf: '#ff7b5a'
};

export function drawPerson(g, x, y, angle, opt = {}) {
  const look = opt.look || HERO_LOOK;
  const scale = opt.scale || 1;
  const phase = opt.walkPhase || 0;
  const moving = opt.moving || false;
  const t = opt.time || 0;
  const hero = !!opt.hero;
  const front = Math.sin(angle) > -0.25;
  const bob = moving ? Math.abs(Math.sin(phase)) * 1.6 : Math.sin(t * 2 + x * 0.01) * 0.5;

  g.save();
  g.translate(x, y);
  // shadow (not rotated)
  g.fillStyle = 'rgba(18,36,28,.26)';
  g.beginPath();
  g.ellipse(2, 5 * scale, 13 * scale, 6.5 * scale, 0, 0, TAU);
  g.fill();

  g.scale(scale, scale);
  g.rotate(angle + PI / 2);
  g.translate(0, -bob);

  // feet / legs
  const swing = moving ? Math.sin(phase) * 5 : 0;
  for (const s of [-1, 1]) {
    g.save();
    g.translate(s * 5.5, 5 + (s * swing) * 0.5);
    g.fillStyle = shadeHex(look.pants, -0.15);
    roundRectPath(g, -4.2, 0, 8.4, 11, 3.5);
    g.fill();
    g.fillStyle = '#5b4030';
    roundRectPath(g, -4.6, 7.4, 9.2, 5, 2.4);
    g.fill();
    g.restore();
  }

  // arms (behind body for simplicity)
  for (const s of [-1, 1]) {
    g.save();
    g.translate(s * 11.5, 1);
    g.rotate(s * (moving ? Math.sin(phase) * 0.45 : 0.12));
    g.fillStyle = look.jacket;
    roundRectPath(g, -3.6, -3, 7.2, 15, 3.4);
    g.fill();
    fillEllipse(g, 0, 12.5, 3.6, 3.4, look.skin);
    g.restore();
  }

  // backpack (visible behind torso)
  if (look.backpack) {
    roundRectPath(g, -8.5, 1, 17, 10, 4);
    g.fillStyle = look.backpack;
    g.fill();
    g.strokeStyle = 'rgba(60,35,20,.35)'; g.lineWidth = 1.4; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.25)';
    roundRectPath(g, -5.5, 2.5, 11, 3, 1.5); g.fill();
  }

  // torso
  g.fillStyle = look.jacket;
  roundRectPath(g, -10.5, -9, 21, 21, 7.5);
  g.fill();
  g.strokeStyle = 'rgba(25,35,40,.28)'; g.lineWidth = 1.6; g.stroke();
  // shirt / collar on front side (toward facing = local -y)
  if (front) {
    g.fillStyle = look.shirt;
    g.beginPath();
    g.moveTo(-4.5, -9.4); g.lineTo(4.5, -9.4); g.lineTo(0, -2.5); g.closePath();
    g.fill();
    if (look.scarf) {
      g.strokeStyle = look.scarf; g.lineWidth = 3.6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-5.5, -8.5); g.quadraticCurveTo(0, -5.6, 5.5, -8.5); g.stroke();
      g.fillStyle = look.scarf;
      roundRectPath(g, 2, -7.5, 4, 8, 2); g.fill();
    }
  }
  // chest pocket stripe on back
  if (!front) {
    g.fillStyle = 'rgba(255,255,255,.16)';
    roundRectPath(g, -7, -6, 14, 5, 2.5); g.fill();
  }

  // head
  const hx = 0, hy = -15 - (front ? 1.2 : 0);
  // neck shadow
  fillEllipse(g, 0, -8.5, 5.5, 3.6, 'rgba(30,25,22,.18)');
  // hair back / shape
  fillCircleSimple(g, hx, hy, 10.6, look.hair);
  if (look.hairLong) {
    g.fillStyle = look.hair;
    roundRectPath(g, -11, hy + 1, 22, 13, 6); g.fill();
    roundRectPath(g, -12, hy + 6, 7, 15, 3.5); g.fill();
    roundRectPath(g, 5, hy + 6, 7, 15, 3.5); g.fill();
  } else if (!front) {
    g.fillStyle = look.hair;
    roundRectPath(g, -10.4, hy - 2, 20.8, 14, 6); g.fill();
  }
  // face circle (when front)
  if (front) {
    fillCircleSimple(g, hx, hy + 1.2, 8.4, look.skin);
    // ears
    fillCircleSimple(g, -9.2, hy + 1.5, 2.6, look.skin);
    fillCircleSimple(g, 9.2, hy + 1.5, 2.6, look.skin);
    // fringe
    g.fillStyle = look.hair;
    g.beginPath();
    g.arc(hx, hy - 0.5, 8.8, PI * 1.06, PI * 1.94);
    g.quadraticCurveTo(2, hy - 3.2, 0, hy - 6.2);
    g.quadraticCurveTo(-4, hy - 3, -8.4, hy - 3.6);
    g.closePath();
    g.fill();
    // eyes
    if (look.sunglasses) {
      g.fillStyle = '#2c3b47';
      roundRectPath(g, -7.2, hy - 0.5, 6, 4.2, 1.8); g.fill();
      roundRectPath(g, 1.2, hy - 0.5, 6, 4.2, 1.8); g.fill();
      g.fillRect(-1.4, hy + 0.4, 2.8, 1.3);
    } else {
      g.fillStyle = '#3a2b25';
      g.beginPath(); g.ellipse(-3.5, hy + 1.2, 1.45, 2.1, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(3.5, hy + 1.2, 1.45, 2.1, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.beginPath(); g.arc(-3.9, hy + 0.5, 0.55, 0, TAU); g.fill();
      g.beginPath(); g.arc(3.1, hy + 0.5, 0.55, 0, TAU); g.fill();
    }
    // cheeks
    g.fillStyle = 'rgba(240,130,110,.28)';
    g.beginPath(); g.ellipse(-5.6, hy + 4.1, 2.2, 1.4, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(5.6, hy + 4.1, 2.2, 1.4, 0, 0, TAU); g.fill();
    // mouth
    if (!look.mustache) {
      g.strokeStyle = 'rgba(90,52,40,.7)'; g.lineWidth = 1.3; g.lineCap = 'round';
      g.beginPath(); g.arc(0, hy + 3.6, 2.4, 0.25 * PI, 0.75 * PI); g.stroke();
    }
    if (look.mustache) {
      g.fillStyle = look.mustache === true ? look.hair : look.mustache;
      g.beginPath(); g.ellipse(-2.9, hy + 4.6, 3.1, 1.6, 0.25, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(2.9, hy + 4.6, 3.1, 1.6, -0.25, 0, TAU); g.fill();
    }
    if (look.glasses) {
      g.strokeStyle = '#4a4038'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(-3.5, hy + 1.2, 3, 0, TAU); g.stroke();
      g.beginPath(); g.arc(3.5, hy + 1.2, 3, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(-0.5, hy + 1); g.lineTo(0.5, hy + 1); g.stroke();
    }
    if (look.beard) {
      g.fillStyle = look.beard;
      g.beginPath();
      g.arc(0, hy + 3.4, 8.2, 0.05 * PI, 0.95 * PI);
      g.quadraticCurveTo(0, hy + 12.5, -7.8, hy + 7.5);
      g.closePath();
      g.fill();
      // mouth opening
      g.fillStyle = look.skin;
      g.beginPath(); g.ellipse(0, hy + 5.2, 2.8, 1.5, 0, 0, TAU); g.fill();
    }
  } else {
    // back of head: hair highlights
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 2.2; g.lineCap = 'round';
    g.beginPath(); g.arc(-2, hy - 2, 5.5, PI * 1.05, PI * 1.55); g.stroke();
  }

  // hats
  const hk = look.hatKind || 'none';
  const hc = look.hatColor || look.jacket;
  if (hk === 'cap') {
    g.fillStyle = hc;
    g.beginPath(); g.arc(hx, hy - 1.4, 9.6, PI * 0.98, PI * 2.02); g.closePath(); g.fill();
    fillCircleSimple(g, hx, hy - 10.2, 2, shadeHex(hc, -0.2));
    if (front) {
      roundRectPath(g, -8.5, hy - 4.6, 17, 4.4, 2.2);
      g.fillStyle = shadeHex(hc, -0.28); g.fill();
    } else {
      // cap back strap
      roundRectPath(g, -6, hy + 3.5, 12, 3.4, 1.6);
      g.fillStyle = shadeHex(hc, -0.3); g.fill();
    }
  } else if (hk === 'chef') {
    fillCircleSimple(g, hx, hy - 8.4, 8.2, hc || '#fffaf0');
    fillCircleSimple(g, hx - 6, hy - 9.5, 5.4, hc || '#fffaf0');
    fillCircleSimple(g, hx + 6, hy - 9.5, 5.4, hc || '#fffaf0');
    fillCircleSimple(g, hx, hy - 12.6, 5.8, hc || '#fffaf0');
    roundRectPath(g, -7.6, hy - 5.4, 15.2, 5, 2.2);
    g.fillStyle = '#e9dfce'; g.fill();
  } else if (hk === 'straw') {
    fillCircleSimple(g, hx, hy - 3.4, 16, hc || '#e8c16b');
    g.strokeStyle = 'rgba(120,86,36,.5)'; g.lineWidth = 1.6;
    g.beginPath(); g.arc(hx, hy - 3.4, 15, 0, TAU); g.stroke();
    fillCircleSimple(g, hx, hy - 4.6, 9.6, shadeHex(hc || '#e8c16b', -0.08));
    g.strokeStyle = '#c8564a'; g.lineWidth = 3.2;
    g.beginPath(); g.arc(hx, hy - 4.6, 9.2, PI * 0.06, PI * 0.94); g.stroke();
  } else if (hk === 'bun') {
    // hair bun visible on top
    fillCircleSimple(g, hx, hy - 11, 4.6, look.hair);
    g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 1.8;
    g.beginPath(); g.arc(hx, hy - 11, 3, PI, TAU); g.stroke();
    // scarf band
    g.strokeStyle = look.scarf || '#e7654f'; g.lineWidth = 3;
    g.beginPath(); g.arc(hx, hy - 1, 10, PI * 1.12, PI * 1.88); g.stroke();
  } else if (hk === 'captain') {
    g.fillStyle = hc || '#264a6b';
    roundRectPath(g, -10, hy - 12.5, 20, 9.5, 4.5); g.fill();
    roundRectPath(g, -11, hy - 5.5, 22, 4, 2); g.fillStyle = '#1c3550'; g.fill();
    fillCircleSimple(g, hx, hy - 8.4, 2.4, '#ffd166');
    if (front) {
      roundRectPath(g, -7.5, hy - 3.2, 15, 3.4, 1.6); g.fillStyle = '#152a3f'; g.fill();
    }
  } else if (hk === 'beanie') {
    g.fillStyle = hc || '#d96b4a';
    g.beginPath(); g.arc(hx, hy - 1.6, 9.8, PI * 0.95, PI * 2.05); g.closePath(); g.fill();
    roundRectPath(g, -10, hy - 4.3, 20, 4.6, 2.2);
    g.fillStyle = shadeHex(hc || '#d96b4a', -0.22); g.fill();
    fillCircleSimple(g, hx, hy - 11.8, 3.2, '#fff2dc');
  }

  // hero icon (little golden star badge on chest)
  if (hero && front) {
    drawStar(g, -6.2, -2.8, 2.6, '#ffd45c');
  }
  g.restore();
}

/* ------------------------------------------------------------------ */
/*  Vehicles                                                           */
/* ------------------------------------------------------------------ */

const VEHICLE_SPECS = {
  car: { L: 27, W: 14.5, body: ['#e5604f', '#f0b23f', '#4f8fbd', '#7c6bb0', '#58a86b', '#f2efe8', '#e77b9d'] },
  hatch: { L: 23, W: 13.5, body: ['#f1c84a', '#6cc0b8', '#ef8a6a', '#dfe5ea', '#b07bd0'] },
  van: { L: 31, W: 16, body: ['#e9e3d4', '#7fb7c9', '#f0a34b', '#93b76a', '#d96b6b'] },
  pickup: { L: 29, W: 15, body: ['#5f8fb0', '#c96a45', '#6e9a5e', '#d9b348', '#8e7b6a'] },
  truck: { L: 37, W: 17.5, body: ['#e7b13d', '#4f86a8', '#c9533f', '#5c9b6c', '#8b78b5'] },
  bus: { L: 43, W: 18.5, body: ['#f2c14a', '#59a9a3', '#ea7657'] },
  hero: { L: 46, W: 21, body: ['#f2b33d'] }
};

export function vehicleSpec(kind) {
  return VEHICLE_SPECS[kind] || VEHICLE_SPECS.car;
}

function drawOwnedWheel(g, x, y, r, rimColor, spokes = 5) {
  fillCircleSimple(g, x, y, r, '#20262b');
  fillCircleSimple(g, x, y, r * 0.58, rimColor || '#9aa5ad');
  fillCircleSimple(g, x, y, r * 0.22, '#2b3237');
  g.save();
  g.strokeStyle = 'rgba(30,38,42,.55)';
  g.lineWidth = Math.max(0.8, r * 0.12);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * TAU;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2);
    g.lineTo(x + Math.cos(a) * r * 0.56, y + Math.sin(a) * r * 0.56);
    g.stroke();
  }
  g.restore();
}

function drawOwnedVehicle(g, v, time) {
  const m = getModel(v.modelId);
  const sc = getPaintScheme(v);
  const style = m.style;
  const L = v.len || m.len || 40;
  const W = v.wid || m.wid || 20;
  const acc = v.accessories || {};
  const braking = !!v.braking;
  const rim = sc.rim;
  const spokes = sc.rimSpokes || 5;
  const wheelR = W * (style === 'scooter' ? 0.34 : style === 'motor' || style === 'sportbike' ? 0.34 : style === 'trailer' ? 0.32 : 0.28);
  const wheelW = Math.max(3, W * 0.2);

  g.save();
  g.translate(v.x, v.y);
  // schaduw
  g.save();
  g.rotate(v.angle);
  g.fillStyle = 'rgba(15,32,28,.26)';
  roundRectPath(g, -L - 3, -W + 2, L * 2 + 8, W * 2 + 3, 9);
  g.fill();
  g.restore();
  g.rotate(v.angle);

  const wheel = (wx, wy, r = wheelR) => {
    g.save();
    g.translate(wx, wy);
    g.rotate(PI / 2);
    // canvas cirkel blijft cirkel; tekenen op assen
    g.restore();
    drawOwnedWheel(g, wx, wy, r, rim, spokes);
  };

  if (style === 'trailer') {
    const kind = m.trailerKind || 'open';
    const axles = kind === 'lowboy' ? [-L * 0.44, -L * 0.16, L * 0.12] : [-L * 0.36, -L * 0.06];
    for (const az of axles) {
      for (const sy of [-W * 0.86, W * 0.86]) {
        g.fillStyle = '#23292e';
        roundRectPath(g, az - 6, sy - wheelW / 2, 12, wheelW, 2.5); g.fill();
      }
    }
    // dissel / koppeling vooraan
    g.fillStyle = '#3a4247';
    roundRectPath(g, L * 0.72, -W * 0.14, L * 0.34, W * 0.28, 3); g.fill();
    fillCircleSimple(g, L * 1.03, 0, W * 0.16, '#262d31');
    if (kind === 'open' || kind === 'lowboy') {
      g.fillStyle = kind === 'lowboy' ? sc.base : '#946f49';
      roundRectPath(g, -L, -W, L * 1.72, W * 2, 4); g.fill();
      g.strokeStyle = 'rgba(40,28,18,.5)'; g.lineWidth = 2; g.stroke();
      // houten/vloer latten
      g.strokeStyle = 'rgba(255,238,205,.18)'; g.lineWidth = 1.2;
      for (let x = -L + 6; x < L * 0.68; x += 7) {
        g.beginPath(); g.moveTo(x, -W + 3); g.lineTo(x, W - 3); g.stroke();
      }
      // zijwanden
      g.fillStyle = shadeHex(sc.base, -0.16);
      g.fillRect(-L, -W, L * 1.72, 2.8);
      g.fillRect(-L, W - 2.8, L * 1.72, 2.8);
      // achterklep
      g.fillRect(-L, -W, 3, W * 2);
    } else {
      const col = sc.base;
      const grad = g.createLinearGradient(0, -W, 0, W);
      grad.addColorStop(0, shadeHex(col, 0.18));
      grad.addColorStop(0.45, col);
      grad.addColorStop(1, shadeHex(col, -0.2));
      g.fillStyle = grad;
      roundRectPath(g, -L, -W, L * 1.78, W * 2, 4); g.fill();
      g.strokeStyle = 'rgba(30,36,38,.45)'; g.lineWidth = 2; g.stroke();
      g.fillStyle = sc.secondary || '#2f8f8c';
      g.fillRect(-L + 6, -W + 2, L * 1.66, 2.6);
      g.fillRect(-L + 6, W - 4.6, L * 1.66, 2.6);
      if (kind === 'reefer') {
        g.fillStyle = '#cbd5da';
        roundRectPath(g, L * 0.56, -W * 0.55, W * 0.55, W * 1.1, 3); g.fill();
        g.strokeStyle = 'rgba(50,60,64,.4)'; g.lineWidth = 1.2; g.stroke();
      }
      // dakribbels
      g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1.2;
      for (let x = -L + 10; x < L * 0.68; x += 9) {
        g.beginPath(); g.moveTo(x, -W + 5); g.lineTo(x, W - 5); g.stroke();
      }
    }
    if (acc.sparewheel) {
      drawOwnedWheel(g, -L + 6, 0, W * 0.3, rim, spokes);
    }
    // reflecterende achterlichten
    for (const sy of [-W + 3, W - 3]) {
      fillEllipse(g, -L + 1, sy, 1.6, 2.4, braking ? '#ff5a48' : '#b83a32');
    }
    return;
  }

  if (style === 'scooter') {
    wheel(L * 0.66, 0); wheel(-L * 0.66, 0);
    // achterbody
    g.fillStyle = sc.base;
    roundRectPath(g, -L * 0.72, -W * 0.48, L * 1.06, W * 0.96, W * 0.34); g.fill();
    g.strokeStyle = 'rgba(20,30,32,.35)'; g.lineWidth = 1.4; g.stroke();
    // treeplank
    g.fillStyle = '#2e3438';
    roundRectPath(g, -L * 0.2, -W * 0.32, L * 0.75, W * 0.64, 3); g.fill();
    // frontschild
    g.fillStyle = sc.baseLight || shadeHex(sc.base, 0.16);
    roundRectPath(g, L * 0.45, -W * 0.62, L * 0.2, W * 1.24, 4); g.fill();
    g.fillStyle = '#26333a';
    roundRectPath(g, L * 0.5, -W * 0.7, L * 0.07, W * 1.4, 2); g.fill();
    // zadel
    g.fillStyle = '#282d31';
    roundRectPath(g, -L * 0.55, -W * 0.34, L * 0.48, W * 0.68, 4); g.fill();
    // koplamp
    fillEllipse(g, L * 0.63, 0, 2.4, 3.1, '#fff2b0');
    if (acc.rearBox) {
      g.fillStyle = shadeHex(sc.base, -0.18);
      roundRectPath(g, -L * 0.95, -W * 0.45, L * 0.36, W * 0.9, 3); g.fill();
      g.strokeStyle = sc.accent || '#ffd45c'; g.lineWidth = 1.2; g.stroke();
    }
  } else if (style === 'motor' || style === 'sportbike') {
    const sport = style === 'sportbike';
    wheel(L * 0.64, 0, W * 0.36); wheel(-L * 0.62, 0, W * 0.38);
    const grad = g.createLinearGradient(0, -W * 0.7, 0, W * 0.7);
    grad.addColorStop(0, shadeHex(sc.base, 0.2));
    grad.addColorStop(0.5, sc.base);
    grad.addColorStop(1, shadeHex(sc.base, -0.22));
    g.fillStyle = grad;
    roundRectPath(g, -L * 0.6, -W * 0.48, L * 1.18, W * 0.96, W * 0.34); g.fill();
    g.strokeStyle = 'rgba(20,28,30,.4)'; g.lineWidth = 1.5; g.stroke();
    // tank
    g.fillStyle = sport ? sc.secondary || sc.base : sc.baseLight || shadeHex(sc.base, 0.16);
    roundRectPath(g, L * 0.02, -W * 0.42, L * 0.32, W * 0.84, 5); g.fill();
    // zadel
    g.fillStyle = '#24292d';
    roundRectPath(g, -L * 0.48, -W * 0.28, L * 0.5, W * 0.56, 4); g.fill();
    // stuur
    g.fillStyle = '#2b3236';
    roundRectPath(g, L * 0.34, -W * 0.86, 3.5, W * 1.72, 2); g.fill();
    // ruitje / kuip
    g.fillStyle = sc.glass;
    roundRectPath(g, L * 0.46, -W * 0.36, L * 0.16, W * 0.72, 4); g.fill();
    // koplamp
    fillEllipse(g, L * 0.58, 0, 2.6, 2.2, '#fff2b0');
    // uitlaat
    g.fillStyle = '#c7d0d6';
    roundRectPath(g, -L * 0.82, W * 0.3, L * 0.4, 3, 1.5); g.fill();
    if (acc.rearBox) {
      g.fillStyle = shadeHex(sc.base, -0.2);
      roundRectPath(g, -L * 0.95, -W * 0.44, L * 0.26, W * 0.88, 3); g.fill();
      g.strokeStyle = sc.accent || '#ffd45c'; g.lineWidth = 1.2; g.stroke();
    }
    if (acc.saddlebags) {
      g.fillStyle = '#6b4a2f';
      roundRectPath(g, -L * 0.68, -W * 0.62, L * 0.4, W * 0.22, 3); g.fill();
      roundRectPath(g, -L * 0.68, W * 0.4, L * 0.4, W * 0.22, 3); g.fill();
    }
    if (acc.windshield) {
      g.fillStyle = 'rgba(127,181,207,.55)';
      roundRectPath(g, L * 0.42, -W * 0.48, L * 0.1, W * 0.96, 3); g.fill();
    }
  } else if (style === 'tractor') {
    wheel(L * 0.58, -W * 0.82, W * 0.34); wheel(L * 0.58, W * 0.82, W * 0.34);
    wheel(-L * 0.42, -W * 0.84, W * 0.48); wheel(-L * 0.42, W * 0.84, W * 0.48);
    // chassis
    g.fillStyle = '#3e464b';
    roundRectPath(g, -L * 0.72, -W * 0.42, L * 1.5, W * 0.84, 4); g.fill();
    // motorkap
    g.fillStyle = sc.base;
    roundRectPath(g, L * 0.14, -W * 0.52, L * 0.78, W * 1.04, 6); g.fill();
    g.strokeStyle = 'rgba(20,30,32,.4)'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#2b3238';
    roundRectPath(g, L * 0.86, -W * 0.44, 3.5, W * 0.88, 2); g.fill();
    // cabine
    g.fillStyle = sc.baseLight || shadeHex(sc.base, 0.14);
    roundRectPath(g, -L * 0.56, -W * 0.66, L * 0.68, W * 1.32, 6); g.fill();
    g.strokeStyle = 'rgba(20,30,32,.42)'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = sc.glass;
    roundRectPath(g, -L * 0.5, -W * 0.54, L * 0.24, W * 1.08, 3); g.fill();
    g.fillStyle = 'rgba(180,225,240,.3)';
    roundRectPath(g, -L * 0.48, -W * 0.48, 2.5, W * 0.96, 1); g.fill();
    // uitlaatpijp
    fillCircleSimple(g, L * 0.28, -W * 0.56, 2.6, '#4a5257');
    // zadelkoppeling
    fillCircleSimple(g, -L * 0.62, 0, W * 0.2, '#5a6268');
    fillCircleSimple(g, -L * 0.62, 0, W * 0.09, '#252c30');
    fillEllipse(g, L * 0.9, 0, 2.4, 3.2, '#fff2b0');
  } else {
    // relativeer auto, sport, busje, bakwagen en vrachtwagen
    const isVan = style === 'van';
    const isBox = style === 'boxtruck';
    const isTruck = style === 'truck';
    const isSport = style === 'sport';
    const axles = isTruck ? [L * 0.62, -L * 0.28, -L * 0.62] : (isBox || isVan ? [L * 0.6, -L * 0.58] : [L * 0.58, -L * 0.58]);
    for (const az of axles) {
      for (const sy of [-W * 0.88, W * 0.88]) {
        g.save();
        g.translate(az, sy);
        g.fillStyle = '#22282d';
        const ww = isTruck ? 15 : 12;
        roundRectPath(g, -ww / 2, -wheelW / 2, ww, wheelW, 2.5); g.fill();
        g.fillStyle = rim;
        roundRectPath(g, -ww / 4, -wheelW / 4, ww / 2, wheelW / 2, 1); g.fill();
        g.restore();
      }
    }
    const grad = g.createLinearGradient(0, -W, 0, W);
    grad.addColorStop(0, shadeHex(sc.base, 0.18));
    grad.addColorStop(0.45, sc.base);
    grad.addColorStop(1, shadeHex(sc.base, -0.22));
    g.fillStyle = grad;
    roundRectPath(g, -L, -W, L * 2, W * 2, Math.min(9, W * 0.42)); g.fill();
    g.strokeStyle = 'rgba(20,28,30,.4)'; g.lineWidth = 1.8; g.stroke();

    const lightColor = sc.glass;
    const lightGlass = sc.glassLight;
    if (isVan || isBox || isTruck) {
      // laadbak / carrosserie
      const boxFront = isVan ? L * 0.48 : L * 0.36;
      const boxBack = -L;
      const boxCol = isVan ? shadeHex(sc.base, 0.08) : (sc.secondary || sc.baseLight);
      const boxGrad = g.createLinearGradient(0, -W, 0, W);
      boxGrad.addColorStop(0, shadeHex(boxCol, 0.18));
      boxGrad.addColorStop(0.5, boxCol);
      boxGrad.addColorStop(1, shadeHex(boxCol, -0.18));
      g.fillStyle = boxGrad;
      roundRectPath(g, boxBack, -W, boxFront - boxBack, W * 2, isVan ? 7 : 5); g.fill();
      g.strokeStyle = 'rgba(20,28,30,.42)'; g.lineWidth = 1.7; g.stroke();
      if (isBox || isTruck) {
        g.fillStyle = sc.accent || '#fff2c9';
        roundRectPath(g, -L * 0.3, -W * 0.34, L * 0.72, W * 0.68, 3); g.fill();
        g.strokeStyle = 'rgba(60,40,20,.3)'; g.lineWidth = 1.2; g.stroke();
        // dakribbels
        g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1.2;
        for (let rx = -L + 9; rx < boxFront - 6; rx += 9) {
          g.beginPath(); g.moveTo(rx, -W + 4); g.lineTo(rx, W - 4); g.stroke();
        }
      }
      // cabine
      const cabBack = isVan ? L * 0.38 : L * 0.28;
      const cabFront = L;
      const cabGrad = g.createLinearGradient(0, -W + 1, 0, W - 1);
      cabGrad.addColorStop(0, sc.baseLight || shadeHex(sc.base, 0.22));
      cabGrad.addColorStop(0.6, shadeHex(sc.base, 0.08));
      cabGrad.addColorStop(1, sc.baseDark || shadeHex(sc.base, -0.2));
      g.fillStyle = cabGrad;
      roundRectPath(g, cabBack, -W + 1, cabFront - cabBack, W * 2 - 2, 6); g.fill();
      g.strokeStyle = 'rgba(20,28,30,.45)'; g.lineWidth = 1.7; g.stroke();
      // voorruit
      g.fillStyle = lightColor;
      roundRectPath(g, cabFront - L * 0.15, -W + 4, Math.max(4, L * 0.08), W * 2 - 8, 2.5); g.fill();
      g.fillStyle = lightGlass;
      roundRectPath(g, cabFront - L * 0.14, -W + 5.2, 2, W * 2 - 10.4, 1); g.fill();
      // zijramen
      g.fillStyle = lightColor;
      for (const sy of [-W + 2.6, W - 5.2]) {
        roundRectPath(g, cabBack + 4, sy, Math.max(6, (cabFront - cabBack) * 0.42), 2.6, 1.2); g.fill();
      }
      // koplampen
      for (const sy of [-W + 4, W - 4]) fillEllipse(g, cabFront - 1.5, sy, 2.2, 3, '#fff2b0');
      if (isBox || isTruck) {
        // daklichtbalk
        g.fillStyle = '#f2b33d';
        roundRectPath(g, cabFront - L * 0.24, -W * 0.4, 3.5, W * 0.8, 2); g.fill();
      }
      // achterlichten
      for (const sy of [-W + 4, W - 4]) {
        roundRectPath(g, boxBack - 1, sy - 1.5, 2.2, 3, 1);
        g.fillStyle = braking ? '#ff5a4a' : '#c94a3d'; g.fill();
      }
    } else {
      // personenauto / sport
      const cabBack = -L * (isSport ? 0.42 : 0.5);
      const cabFront = L * (isSport ? 0.28 : 0.34);
      // motorkap / koffer
      g.fillStyle = shadeHex(sc.base, 0.12);
      roundRectPath(g, L * 0.22, -W + 3, L * 0.72, W * 2 - 6, 4); g.fill();
      g.strokeStyle = 'rgba(20,30,34,.18)'; g.lineWidth = 1.2; g.stroke();
      // cabine
      g.fillStyle = sc.roof || shadeHex(sc.base, 0.08);
      roundRectPath(g, cabBack, -W + 2.2, cabFront - cabBack, W * 2 - 4.4, 5.5); g.fill();
      g.strokeStyle = 'rgba(20,30,34,.32)'; g.lineWidth = 1.4; g.stroke();
      // ramen rondom
      g.fillStyle = lightColor;
      roundRectPath(g, cabFront - 1.5, -W + 3.5, 5, W * 2 - 7, 2); g.fill();
      roundRectPath(g, cabBack - 3.5, -W + 4, 4, W * 2 - 8, 1.8); g.fill();
      for (const sy of [-W + 2.4, W - 5]) {
        roundRectPath(g, cabBack + 3, sy, (cabFront - cabBack) * 0.72, 2.5, 1.1); g.fill();
      }
      g.fillStyle = lightGlass;
      roundRectPath(g, cabFront, -W + 4.6, 1.4, W * 2 - 9.2, 0.8); g.fill();
      // koplampen
      for (const sy of [-W + 4.1, W - 4.1]) fillEllipse(g, L - 2, sy, 2.1, 2.7, '#fff2b0');
      // achterlichten
      for (const sy of [-W + 4.1, W - 4.1]) {
        roundRectPath(g, -L + 0.4, sy - 1.6, 2.2, 3.2, 1);
        g.fillStyle = braking ? '#ff5a48' : '#b83a32'; g.fill();
      }
    }

    // Paintjob-details
    if (v.paintjob === 'stripe' || v.paintjob === 'rally') {
      const col = v.paintjob === 'rally' ? '#fff8ea' : (sc.secondary || '#fff8ea');
      g.fillStyle = col;
      g.fillRect(-L + 5, -W * 0.18, L * 2 - 12, W * 0.12);
      g.fillRect(-L + 5, W * 0.06, L * 2 - 12, W * 0.12);
    } else if (v.paintjob === 'pinstripe') {
      g.strokeStyle = sc.accent || '#ffd45c'; g.lineWidth = 1.6;
      for (const sy of [-W + 2, W - 2]) {
        g.beginPath(); g.moveTo(-L + 4, sy); g.lineTo(L - 4, sy); g.stroke();
      }
    } else if (v.paintjob === 'twotone') {
      g.fillStyle = sc.secondary || '#f7f1e4';
      roundRectPath(g, L * 0.2, -W + 2, L * 0.72, W * 2 - 4, 4); g.fill();
    } else if (v.paintjob === 'delivery') {
      g.fillStyle = sc.secondary || '#2f8f8c';
      g.fillRect(-L + 3, -W + 1.5, L * 2 - 6, 2.6);
      g.fillRect(-L + 3, W - 4.1, L * 2 - 6, 2.6);
    } else if (v.paintjob === 'camo') {
      g.save();
      roundRectPath(g, -L, -W, L * 2, W * 2, 8); g.clip();
      g.fillStyle = sc.secondary || '#466b3c';
      fillEllipse(g, -L * 0.35, -W * 0.2, L * 0.22, W * 0.42, sc.secondary || '#466b3c');
      fillEllipse(g, L * 0.25, W * 0.3, L * 0.2, W * 0.36, sc.accent || '#b8a56a');
      fillEllipse(g, -L * 0.05, -W * 0.55, L * 0.16, W * 0.28, sc.roof || '#3a5234');
      g.restore();
    }
    // Accessoires
    if (acc.roofrack) {
      g.strokeStyle = '#41494e'; g.lineWidth = 2;
      roundRectPath(g, -L * 0.45, -W * 0.66, L * 0.8, W * 1.32, 3); g.stroke();
      g.fillStyle = sc.secondary || '#d9b77a';
      roundRectPath(g, -L * 0.3, -W * 0.42, L * 0.5, W * 0.84, 3); g.fill();
    }
    if (acc.spoiler) {
      g.fillStyle = shadeHex(sc.base, -0.26);
      roundRectPath(g, -L - 1, -W * 0.86, 5, W * 1.72, 2); g.fill();
    }
    if (acc.bullbar) {
      g.strokeStyle = '#4b5257'; g.lineWidth = 3;
      roundRectPath(g, L - 1, -W * 0.78, 4, W * 1.56, 2); g.stroke();
    }
    if (acc.lightbar) {
      g.fillStyle = '#2f363b';
      roundRectPath(g, L * 0.48, -W * 0.48, 3, W * 0.96, 1.5); g.fill();
      g.fillStyle = '#fff6c8';
      for (let i = -2; i <= 2; i++) fillCircleSimple(g, L * 0.48 + 1.5, i * W * 0.16, 1.1, '#fff6c8');
    }
    if (acc.sidepipes) {
      g.fillStyle = '#dbe3e8';
      g.fillRect(-L * 0.55, -W - 1.4, L * 0.78, 2.2);
      g.fillRect(-L * 0.55, W - 0.8, L * 0.78, 2.2);
    }
    if (acc.sparewheel) {
      drawOwnedWheel(g, -L - 1.4, 0, W * 0.3, rim, spokes);
    }
  }

  // Neon-ondergloed
  if (acc.neon) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = 'rgba(61,245,255,.65)';
    g.lineWidth = 3;
    g.shadowColor = '#3df5ff';
    g.shadowBlur = 12;
    roundRectPath(g, -L + 3, -W + 1, L * 2 - 6, W * 2 - 2, 7);
    g.stroke();
    g.restore();
  }
  // Rem- en achteruitlichtgloed
  if (braking) {
    g.fillStyle = 'rgba(255,86,64,.22)';
    g.beginPath(); g.ellipse(-L - 4, 0, 6, W * 0.78, 0, 0, TAU); g.fill();
  }
  // Koplampgloed bij schemer (teken altijd heel subtiel)
  g.fillStyle = 'rgba(255,240,170,.08)';
  g.beginPath(); g.ellipse(L + 5, 0, 7, W * 0.7, 0, 0, TAU); g.fill();
  g.restore();
}

export function drawVehicle(g, v, time = 0) {
  if (v && v.style && v.style !== 'hero' && v.modelId) {
    drawOwnedVehicle(g, v, time);
    return;
  }
  const spec = vehicleSpec(v.kind);
  const L = spec.L, W = spec.W;
  const isHero = v.kind === 'hero';
  const main = v.color || spec.body[0];
  const braking = !!v.braking;
  g.save();
  g.translate(v.x, v.y);

  // ground shadow
  g.save();
  g.rotate(v.angle);
  g.fillStyle = 'rgba(15,32,28,.28)';
  roundRectPath(g, -L - 2, -W + 3, L * 2 + 8, W * 2 + 4, 10);
  g.fill();
  g.restore();

  g.rotate(v.angle);

  // wheels
  const wheelYs = [-W + 1.5, W - 1.5];
  for (const wy of wheelYs) {
    for (const wx of [-L * 0.62, L * 0.58]) {
      g.fillStyle = '#22282d';
      roundRectPath(g, wx - 6.5, wy - 3, 13, 6, 2.5);
      g.fill();
    }
  }

  if (isHero) {
    // -------- Hero truck: cargo box + cream cab --------
    // cargo box (rear, from -L to 8)
    const boxBack = -L, boxFront = 10;
    const boxGrad = g.createLinearGradient(0, -W, 0, W);
    boxGrad.addColorStop(0, '#ffd86b');
    boxGrad.addColorStop(0.5, '#f2b33d');
    boxGrad.addColorStop(1, '#d9972a');
    g.fillStyle = boxGrad;
    roundRectPath(g, boxBack, -W, boxFront - boxBack, W * 2, 5);
    g.fill();
    g.strokeStyle = 'rgba(92,60,18,.55)'; g.lineWidth = 2; g.stroke();
    // box roof highlight
    g.fillStyle = 'rgba(255,248,220,.28)';
    roundRectPath(g, boxBack + 4, -W + 3.5, boxFront - boxBack - 8, W * 2 - 7, 3);
    g.fill();
    // teal stripe along the sides
    g.fillStyle = '#2f8f8c';
    g.fillRect(boxBack + 2, -W + 1, boxFront - boxBack - 4, 2.6);
    g.fillRect(boxBack + 2, W - 3.6, boxFront - boxBack - 4, 2.6);
    // sun logo on the roof
    const sx = -13, sy = 0;
    g.save();
    g.translate(sx, sy);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      g.strokeStyle = i % 2 ? '#fff4d6' : '#2f8f8c';
      g.lineWidth = 2.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); g.lineTo(Math.cos(a) * 11.5, Math.sin(a) * 11.5); g.stroke();
    }
    fillCircleSimple(g, 0, 0, 6.4, '#fff6e0');
    g.strokeStyle = '#c97b1f'; g.lineWidth = 1.6; g.stroke();
    g.restore();
    // box ribs
    g.strokeStyle = 'rgba(110,72,22,.28)'; g.lineWidth = 1.6;
    for (const rx of [-30, -22, 2]) {
      g.beginPath(); g.moveTo(rx, -W + 3); g.lineTo(rx, W - 3); g.stroke();
    }
    // cab
    const cabBack = 8, cabFront = L;
    const cabGrad = g.createLinearGradient(0, -W + 1, 0, W - 1);
    cabGrad.addColorStop(0, '#fff8e8'); cabGrad.addColorStop(0.55, '#f9e5bd'); cabGrad.addColorStop(1, '#e8ce9f');
    g.fillStyle = cabGrad;
    roundRectPath(g, cabBack, -W + 1, cabFront - cabBack, W * 2 - 2, 7);
    g.fill();
    g.strokeStyle = 'rgba(80,56,28,.5)'; g.lineWidth = 2; g.stroke();
    // teal hood stripe
    g.fillStyle = '#2f8f8c';
    g.fillRect(cabFront - 12, -W + 4, 6, W * 2 - 8);
    // windshield
    g.fillStyle = '#2e4f63';
    roundRectPath(g, cabFront - 14, -W + 4.5, 7, W * 2 - 9, 2.5);
    g.fill();
    g.fillStyle = 'rgba(180,225,240,.4)';
    roundRectPath(g, cabFront - 13, -W + 6, 2.2, W * 2 - 12, 1); g.fill();
    // side windows
    g.fillStyle = '#33566b';
    for (const sy of [-W + 2.2, W - 5.4]) {
      roundRectPath(g, cabBack + 4, sy, 10, 3.2, 1.5); g.fill();
    }
    // headlights
    for (const sy of [-W + 4.5, W - 7.5]) {
      fillEllipse(g, cabFront - 1.5, sy, 2.4, 3.4, '#fff2b0');
      fillEllipse(g, cabFront - 0.8, sy, 1.2, 2.2, '#ffffff');
    }
    // roof light bar
    roundRectPath(g, cabFront - 20, -8, 4, 16, 2);
    g.fillStyle = '#f2b33d'; g.fill();
    // mirrors
    for (const sy of [-W - 2, W + 2]) {
      fillEllipse(g, cabFront - 8, sy, 2.6, 1.8, '#3a3f45');
    }
    // tail lights
    for (const sy of [-W + 4, W - 6]) {
      roundRectPath(g, boxBack - 1, sy, 2.4, 3, 1);
      g.fillStyle = braking ? '#ff5a4a' : '#c94a3d'; g.fill();
    }
    if (braking) {
      // reverse-light glow
      g.fillStyle = 'rgba(255,90,70,.25)';
      g.beginPath(); g.ellipse(boxBack - 5, 0, 5, W * 0.8, 0, 0, TAU); g.fill();
    }
  } else {
    // -------- Regular traffic vehicle --------
    const grad = g.createLinearGradient(0, -W, 0, W);
    grad.addColorStop(0, shadeHex(main, 0.16));
    grad.addColorStop(0.45, main);
    grad.addColorStop(1, shadeHex(main, -0.22));
    g.fillStyle = grad;
    roundRectPath(g, -L, -W, L * 2, W * 2, W * 0.52);
    g.fill();
    g.strokeStyle = 'rgba(20,28,30,.38)'; g.lineWidth = 1.8; g.stroke();
    // roof / cabin
    const roofCol = shadeHex(main, 0.12);
    if (v.kind === 'truck' || v.kind === 'van' || v.kind === 'bus') {
      // boxy roof
      g.fillStyle = 'rgba(255,255,255,.14)';
      roundRectPath(g, -L + 5, -W + 3.2, L * 2 - 10, W * 2 - 6.4, 4);
      g.fill();
      g.strokeStyle = 'rgba(30,35,38,.25)'; g.lineWidth = 1.4;
      roundRectPath(g, -L + 5, -W + 3.2, L * 2 - 10, W * 2 - 6.4, 4); g.stroke();
      // front windshield
      g.fillStyle = '#2c4d61';
      roundRectPath(g, L - 12, -W + 4, 6, W * 2 - 8, 2.4); g.fill();
      g.fillStyle = 'rgba(190,232,246,.35)';
      roundRectPath(g, L - 11, -W + 5.5, 1.8, W * 2 - 11, 1); g.fill();
      // rear window
      g.fillStyle = '#2c4d61';
      roundRectPath(g, -L + 5, -W + 6, 4, W * 2 - 12, 1.8); g.fill();
      // side windows
      g.fillStyle = 'rgba(40,72,92,.85)';
      const nWin = v.kind === 'bus' ? 4 : 1;
      for (let i = 0; i < nWin; i++) {
        const wx = 4 + i * 8;
        for (const sy of [-W + 1.6, W - 4.2]) {
          roundRectPath(g, wx, sy, 5.6, 2.6, 1.2); g.fill();
        }
      }
      if (v.kind === 'truck') {
        // cargo ribs
        g.strokeStyle = 'rgba(20,30,35,.25)'; g.lineWidth = 1.2;
        for (let rx = -L + 12; rx < 0; rx += 7) {
          g.beginPath(); g.moveTo(rx, -W + 4); g.lineTo(rx, W - 4); g.stroke();
        }
      }
    } else {
      // sedan / hatch / pickup cabin
      const cabBack = -L * (v.kind === 'pickup' ? 0.25 : 0.52);
      const cabFront = L * 0.38;
      g.fillStyle = '#2c4d61';
      roundRectPath(g, cabBack - 5, -W + 3, (cabFront - cabBack) + 8, W * 2 - 6, 4.5); g.fill();
      g.fillStyle = roofCol;
      roundRectPath(g, cabBack, -W + 3.8, cabFront - cabBack, W * 2 - 7.6, 4); g.fill();
      // windshield front frame
      g.fillStyle = '#33586d';
      roundRectPath(g, cabFront - 1, -W + 4, 5.5, W * 2 - 8, 2); g.fill();
      g.fillStyle = 'rgba(190,232,246,.35)';
      roundRectPath(g, cabFront + 0.4, -W + 5.4, 1.6, W * 2 - 10.8, 1); g.fill();
      // rear window
      g.fillStyle = '#33586d';
      roundRectPath(g, cabBack - 5, -W + 5, 4, W * 2 - 10, 1.8); g.fill();
      if (v.kind === 'pickup') {
        // open bed
        g.fillStyle = 'rgba(30,36,40,.35)';
        roundRectPath(g, -L + 5, -W + 4.5, L * 0.72, W * 2 - 9, 3); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1;
        for (let rx = -L + 10; rx < -L * 0.3; rx += 6) {
          g.beginPath(); g.moveTo(rx, -W + 5.5); g.lineTo(rx, W - 5.5); g.stroke();
        }
      }
      // white racing stripe
      if (v.stripe !== false) {
        g.fillStyle = 'rgba(255,255,255,.28)';
        g.fillRect(-L + 6, -2, L * 2 - 14, 4);
      }
    }
    // headlights & tail lights
    for (const sy of [-W + 4.2, W - 4.2]) {
      fillEllipse(g, L - 2.5, sy, 2.2, 2.8, '#fff2b0');
      roundRectPath(g, -L + 0.4, sy - 1.8, 2.4, 3.6, 1);
      g.fillStyle = braking ? '#ff5a48' : '#b83a32'; g.fill();
    }
    if (braking) {
      g.fillStyle = 'rgba(255,86,64,.22)';
      g.beginPath(); g.ellipse(-L - 4, 0, 6, W * 0.75, 0, 0, TAU); g.fill();
    }
    // bumpers
    g.fillStyle = 'rgba(25,30,34,.5)';
    roundRectPath(g, -L - 1.6, -W + 5, 3, W * 2 - 10, 1.4); g.fill();
    roundRectPath(g, L - 1.4, -W + 5, 3, W * 2 - 10, 1.4); g.fill();
    // chrome shine
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(-L + 8, -W + 2.2); g.quadraticCurveTo(0, -W + 1.4, L - 8, -W + 2.2); g.stroke();
  }
  g.restore();
}

/* ------------------------------------------------------------------ */
/*  Props                                                              */
/* ------------------------------------------------------------------ */

/* Symbolen voor standbeelden en fonteinmiddelpunten. Elk gebied heeft een
 * eigen bronzen embleem, zodat geen twee pleinmonumenten hetzelfde zijn. */
function drawEmblem(g, kind, x, y, r, color, accent = '#7c4a25') {
  g.save();
  g.translate(x, y);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = Math.max(1.3, r * 0.15);
  switch (kind) {
    case 'apple': {
      g.beginPath();
      g.arc(-r * 0.24, r * 0.12, r * 0.48, 0, TAU);
      g.arc(r * 0.24, r * 0.12, r * 0.48, 0, TAU);
      g.fill();
      g.strokeStyle = accent; g.lineWidth = Math.max(1.2, r * 0.13);
      g.beginPath(); g.moveTo(0, -r * 0.28); g.quadraticCurveTo(r * 0.06, -r * 0.72, r * 0.32, -r * 0.86); g.stroke();
      g.fillStyle = accent;
      g.beginPath(); g.ellipse(-r * 0.2, -r * 0.58, r * 0.27, r * 0.14, -0.5, 0, TAU); g.fill();
      break;
    }
    case 'tulip': {
      g.lineWidth = Math.max(1.4, r * 0.16);
      g.beginPath(); g.moveTo(0, r * 0.95); g.lineTo(0, r * 0.02); g.stroke();
      g.beginPath(); g.moveTo(0, r * 0.45); g.quadraticCurveTo(-r * 0.6, r * 0.3, -r * 0.55, r * 0.8); g.stroke();
      g.beginPath(); g.moveTo(0, r * 0.48); g.quadraticCurveTo(r * 0.55, r * 0.3, r * 0.5, r * 0.82); g.stroke();
      g.beginPath(); g.ellipse(0, -r * 0.32, r * 0.28, r * 0.5, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(-r * 0.34, -r * 0.28, r * 0.22, r * 0.42, -0.55, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(r * 0.34, -r * 0.28, r * 0.22, r * 0.42, 0.55, 0, TAU); g.fill();
      break;
    }
    case 'fish': {
      g.beginPath(); g.ellipse(-r * 0.12, 0, r * 0.58, r * 0.36, 0, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(r * 0.36, 0); g.lineTo(r * 0.92, -r * 0.42); g.lineTo(r * 0.92, r * 0.42); g.closePath(); g.fill();
      fillCircleSimple(g, -r * 0.38, -r * 0.08, r * 0.09, accent);
      g.strokeStyle = color; g.lineWidth = Math.max(1.2, r * 0.12);
      g.beginPath(); g.arc(0, r * 0.72, r * 0.62, PI * 0.12, PI * 0.88); g.stroke();
      break;
    }
    case 'windmill': {
      g.lineWidth = Math.max(1.3, r * 0.13);
      g.beginPath(); g.moveTo(-r * 0.2, r * 0.9); g.lineTo(-r * 0.12, r * 0.05); g.lineTo(r * 0.12, r * 0.05); g.lineTo(r * 0.2, r * 0.9); g.closePath(); g.stroke();
      for (let i = 0; i < 4; i++) {
        const a = i * PI / 2 + PI / 4;
        const c = Math.cos(a), s = Math.sin(a);
        g.beginPath(); g.moveTo(c * r * 0.18, s * r * 0.18 - r * 0.05); g.lineTo(c * r * 0.94, s * r * 0.94 - r * 0.05); g.stroke();
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(c * r * 0.45 - s * r * 0.16, s * r * 0.45 + c * r * 0.16 - r * 0.05);
        g.lineTo(c * r * 0.86 - s * r * 0.16, s * r * 0.86 + c * r * 0.16 - r * 0.05);
        g.lineTo(c * r * 0.86, s * r * 0.86 - r * 0.05);
        g.closePath(); g.fill();
      }
      fillCircleSimple(g, 0, -r * 0.05, r * 0.16, color);
      break;
    }
    case 'peak': {
      g.beginPath();
      g.moveTo(-r, r * 0.65);
      g.lineTo(-r * 0.34, -r * 0.65);
      g.lineTo(r * 0.04, r * 0.05);
      g.lineTo(r * 0.42, -r * 0.48);
      g.lineTo(r, r * 0.65);
      g.closePath(); g.fill();
      g.strokeStyle = accent; g.lineWidth = Math.max(1.1, r * 0.11);
      g.beginPath(); g.moveTo(-r * 0.52, -r * 0.22); g.lineTo(-r * 0.34, -r * 0.32); g.lineTo(-r * 0.18, -r * 0.2); g.stroke();
      g.beginPath(); g.moveTo(r * 0.27, -r * 0.16); g.lineTo(r * 0.42, -r * 0.25); g.lineTo(r * 0.55, -r * 0.12); g.stroke();
      break;
    }
    case 'shell': {
      for (let i = 0; i < 7; i++) {
        const a = PI + (i / 6) * PI;
        g.beginPath(); g.moveTo(0, r * 0.72); g.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86 + r * 0.18); g.stroke();
      }
      g.beginPath(); g.arc(0, r * 0.62, r * 0.55, PI, TAU); g.stroke();
      break;
    }
    case 'wave': {
      g.lineWidth = Math.max(1.3, r * 0.15);
      for (let k = 0; k < 3; k++) {
        const yy = r * (0.16 + k * 0.3);
        g.beginPath();
        g.moveTo(-r * 0.88, yy);
        g.quadraticCurveTo(-r * 0.45, yy - r * 0.26, 0, yy);
        g.quadraticCurveTo(r * 0.45, yy + r * 0.26, r * 0.88, yy);
        g.stroke();
      }
      fillCircleSimple(g, r * 0.46, -r * 0.48, r * 0.22, color);
      break;
    }
    case 'crown': {
      g.beginPath();
      g.moveTo(-r * 0.8, r * 0.5);
      g.lineTo(-r * 0.72, -r * 0.42);
      g.lineTo(-r * 0.32, -r * 0.02);
      g.lineTo(0, -r * 0.66);
      g.lineTo(r * 0.32, -r * 0.02);
      g.lineTo(r * 0.72, -r * 0.42);
      g.lineTo(r * 0.8, r * 0.5);
      g.closePath(); g.fill();
      fillCircleSimple(g, 0, r * 0.62, r * 0.14, accent);
      fillCircleSimple(g, -r * 0.72, -r * 0.46, r * 0.1, accent);
      fillCircleSimple(g, r * 0.72, -r * 0.46, r * 0.1, accent);
      break;
    }
    case 'compass': {
      for (let i = 0; i < 8; i++) {
        const a = i * PI / 4;
        const len = i % 2 === 0 ? r * 0.94 : r * 0.58;
        const w = i % 2 === 0 ? r * 0.16 : r * 0.1;
        const c = Math.cos(a), s = Math.sin(a);
        g.beginPath();
        g.moveTo(c * len, s * len);
        g.lineTo(c * r * 0.16 - s * w, s * r * 0.16 + c * w);
        g.lineTo(c * r * 0.16 + s * w, s * r * 0.16 - c * w);
        g.closePath(); g.fill();
      }
      fillCircleSimple(g, 0, 0, r * 0.2, accent);
      break;
    }
    case 'anchor': {
      g.lineWidth = Math.max(1.4, r * 0.16);
      g.beginPath(); g.arc(0, -r * 0.68, r * 0.2, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(0, -r * 0.46); g.lineTo(0, r * 0.78); g.moveTo(-r * 0.42, -r * 0.2); g.lineTo(r * 0.42, -r * 0.2); g.stroke();
      g.beginPath(); g.arc(0, r * 0.08, r * 0.72, PI * 0.15, PI * 0.85); g.stroke();
      break;
    }
    case 'cherry': {
      fillCircleSimple(g, -r * 0.3, r * 0.42, r * 0.34, color);
      fillCircleSimple(g, r * 0.34, r * 0.46, r * 0.32, color);
      g.lineWidth = Math.max(1.2, r * 0.12);
      g.beginPath(); g.moveTo(-r * 0.18, r * 0.14); g.quadraticCurveTo(-r * 0.02, -r * 0.45, r * 0.22, -r * 0.74); g.stroke();
      g.beginPath(); g.moveTo(r * 0.22, r * 0.18); g.quadraticCurveTo(r * 0.16, -r * 0.32, r * 0.22, -r * 0.74); g.stroke();
      g.fillStyle = accent;
      g.beginPath(); g.ellipse(r * 0.4, -r * 0.62, r * 0.28, r * 0.13, -0.4, 0, TAU); g.fill();
      break;
    }
    case 'wheat': {
      g.lineWidth = Math.max(1.2, r * 0.13);
      g.beginPath(); g.moveTo(0, r * 0.95); g.lineTo(0, -r * 0.7); g.stroke();
      for (let i = 0; i < 4; i++) {
        const yy = -r * 0.58 + i * r * 0.3;
        g.beginPath(); g.ellipse(-r * 0.2, yy, r * 0.18, r * 0.11, -0.55, 0, TAU); g.fill();
        g.beginPath(); g.ellipse(r * 0.2, yy, r * 0.18, r * 0.11, 0.55, 0, TAU); g.fill();
      }
      g.beginPath(); g.ellipse(0, -r * 0.82, r * 0.15, r * 0.26, 0, 0, TAU); g.fill();
      break;
    }
    case 'bee': {
      g.beginPath(); g.ellipse(0, r * 0.08, r * 0.48, r * 0.64, 0, 0, TAU); g.fill();
      g.strokeStyle = accent; g.lineWidth = Math.max(1.1, r * 0.12);
      for (let k = -1; k <= 1; k++) {
        g.beginPath(); g.moveTo(-r * 0.4, k * r * 0.22 + r * 0.08); g.lineTo(r * 0.4, k * r * 0.22 + r * 0.08); g.stroke();
      }
      g.fillStyle = accent;
      g.beginPath(); g.ellipse(-r * 0.42, -r * 0.48, r * 0.34, r * 0.2, -0.5, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(r * 0.42, -r * 0.48, r * 0.34, r * 0.2, 0.5, 0, TAU); g.fill();
      fillCircleSimple(g, 0, -r * 0.78, r * 0.2, color);
      break;
    }
    case 'heron': {
      g.beginPath(); g.ellipse(-r * 0.08, r * 0.3, r * 0.52, r * 0.32, -0.15, 0, TAU); g.fill();
      g.lineWidth = Math.max(1.4, r * 0.16);
      g.beginPath(); g.moveTo(r * 0.18, r * 0.14); g.quadraticCurveTo(r * 0.62, -r * 0.18, r * 0.4, -r * 0.68); g.stroke();
      fillCircleSimple(g, r * 0.38, -r * 0.74, r * 0.2, color);
      g.beginPath(); g.moveTo(r * 0.56, -r * 0.76); g.lineTo(r * 0.94, -r * 0.68); g.stroke();
      g.beginPath(); g.moveTo(-r * 0.1, r * 0.58); g.lineTo(-r * 0.1, r * 0.98); g.moveTo(r * 0.18, r * 0.56); g.lineTo(r * 0.18, r * 0.96); g.stroke();
      break;
    }
    case 'oak': {
      g.beginPath();
      g.moveTo(0, -r * 0.9);
      g.quadraticCurveTo(r * 0.65, -r * 0.42, r * 0.46, r * 0.28);
      g.quadraticCurveTo(r * 0.12, r * 0.18, 0, r * 0.72);
      g.quadraticCurveTo(-r * 0.12, r * 0.18, -r * 0.46, r * 0.28);
      g.quadraticCurveTo(-r * 0.65, -r * 0.42, 0, -r * 0.9);
      g.closePath(); g.fill();
      g.strokeStyle = accent; g.lineWidth = Math.max(1.1, r * 0.11);
      g.beginPath(); g.moveTo(0, -r * 0.66); g.lineTo(0, r * 0.48); g.stroke();
      fillCircleSimple(g, -r * 0.56, r * 0.6, r * 0.18, accent);
      fillCircleSimple(g, r * 0.56, r * 0.6, r * 0.18, accent);
      break;
    }
    case 'clover': {
      for (let i = 0; i < 3; i++) {
        const a = -PI / 2 + i * TAU / 3;
        g.beginPath(); g.arc(Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38 - r * 0.08, r * 0.4, 0, TAU); g.fill();
      }
      g.lineWidth = Math.max(1.3, r * 0.14);
      g.beginPath(); g.moveTo(0, r * 0.18); g.quadraticCurveTo(-r * 0.12, r * 0.62, r * 0.28, r * 0.92); g.stroke();
      break;
    }
    case 'flower': {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        g.beginPath(); g.ellipse(Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48, r * 0.3, r * 0.2, a, 0, TAU); g.fill();
      }
      fillCircleSimple(g, 0, 0, r * 0.24, accent);
      break;
    }
    case 'star': {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -PI / 2 + i * PI / 5;
        const rr = i % 2 === 0 ? r * 0.96 : r * 0.42;
        if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      g.closePath(); g.fill();
      break;
    }
    case 'sun':
    default: {
      fillCircleSimple(g, 0, 0, r * 0.36, color);
      g.lineWidth = Math.max(1.3, r * 0.15);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        g.beginPath();
        g.moveTo(Math.cos(a) * r * 0.54, Math.sin(a) * r * 0.54);
        g.lineTo(Math.cos(a) * (i % 2 ? r * 0.78 : r * 0.96), Math.sin(a) * (i % 2 ? r * 0.78 : r * 0.96));
        g.stroke();
      }
      break;
    }
  }
  g.restore();
}

const STATUE_STYLES = {
  sun: ['#d9a94e', '#8a4f22'], apple: ['#c97a4a', '#5f7d43'], tulip: ['#d98aa0', '#5e7d4a'],
  fish: ['#8fa8b5', '#3f6a7a'], windmill: ['#c6a36a', '#6c4d2e'], peak: ['#b9c1c7', '#546a7a'],
  shell: ['#e6cfae', '#9c7b58'], wave: ['#94c1d1', '#336a7d'], crown: ['#e2b64e', '#8a5a22'],
  compass: ['#d4b16a', '#4a6f78'], anchor: ['#93a4ad', '#3e5965'], cherry: ['#c96b72', '#5c864d'],
  wheat: ['#dcb75e', '#7c5a2e'], bee: ['#e0a83b', '#5c4222'], heron: ['#c8d0d2', '#526772'],
  oak: ['#b98d55', '#627a4d'], clover: ['#8fb389', '#4e6d48'], flower: ['#d998b4', '#618351'],
  star: ['#e2b64e', '#4a6f78']
};

function drawStatue(g, p) {
  const { x, y } = p;
  const r = p.r || 18;
  const variant = p.variant || 'sun';
  const [metal, accent] = STATUE_STYLES[variant] || STATUE_STYLES.sun;
  fillEllipse(g, x + 3, y + 7, r + 6, (r + 6) * 0.62, 'rgba(18,36,30,.25)');
  // Travertijnen voetstuk met staprand.
  fillCircleSimple(g, x, y + 4, r + 5, '#9a8f7d');
  fillCircleSimple(g, x, y + 1, r + 4, '#c8bca6');
  fillCircleSimple(g, x, y - 1, r + 1, '#e7dcc7');
  fillCircleSimple(g, x, y - 2, r - 2, '#d4c8b1');
  // Bronzen plaquette met uniek streekembleem.
  fillCircleSimple(g, x, y - 3, r - 4.5, '#6f5337');
  fillCircleSimple(g, x + 0.6, y - 4.2, r - 6, '#8a6844');
  drawEmblem(g, variant, x, y - 4.5, (r - 7) * 0.92, metal, accent);
  // Goudglans op de rand.
  g.strokeStyle = 'rgba(255,244,214,.72)';
  g.lineWidth = 1.4;
  g.beginPath(); g.arc(x, y - 2, r + 1, PI * 1.05, PI * 1.55); g.stroke();
}

const FOUNTAIN_STYLES = {
  sun: { stone: '#cfc3ae', rim: '#e9dfca', water: ['#9fe6ee', '#55b9d2', '#2e87a9'], metal: '#d8a94e', accent: '#8a4f22' },
  peak: { stone: '#c3c7c8', rim: '#e5e3dc', water: ['#b6ebef', '#66bfd1', '#377f98'], metal: '#c4ccd0', accent: '#506878' },
  apple: { stone: '#cfc2a4', rim: '#eee2c9', water: ['#b4ebdf', '#5cc3b5', '#2f8a84'], metal: '#cf8b5b', accent: '#5f7d43' },
  crown: { stone: '#d2c6b0', rim: '#f0e5cd', water: ['#a9e2f1', '#57b3d6', '#2c7fa8'], metal: '#e2b64e', accent: '#8a5a22' },
  shell: { stone: '#d8cdbb', rim: '#f3e9d6', water: ['#c2f0ef', '#7acdd2', '#3d97a8'], metal: '#eee0c2', accent: '#9c7b58' },
  tulip: { stone: '#d9c6bd', rim: '#f2e2dd', water: ['#bfe9f2', '#72c8dc', '#3d93b4'], metal: '#dc93a8', accent: '#5e7d4a' },
  fish: { stone: '#bfc6c5', rim: '#e4e8e3', water: ['#a8e4ea', '#59b9c9', '#2e8596'], metal: '#9fb6c1', accent: '#3f6a7a' },
  compass: { stone: '#cbc4b3', rim: '#ece5d4', water: ['#9fe3ee', '#58b6d3', '#2f86aa'], metal: '#d4b16a', accent: '#4a6f78' },
  tiered: { stone: '#c9beaa', rim: '#ece2ce', water: ['#a9e8ef', '#5fc0d6', '#338aa8'], metal: '#d8b567', accent: '#7a4f2b' },
  bee: { stone: '#d6c39c', rim: '#f3e4bf', water: ['#f2da8f', '#dfab52', '#b77d30'], metal: '#e0a83b', accent: '#5c4222' },
  cherry: { stone: '#d0c0ae', rim: '#efe2d3', water: ['#bfe9ef', '#6cc4d2', '#3a8fa4'], metal: '#c96b72', accent: '#5c864d' },
  flower: { stone: '#d4c4b8', rim: '#f1e3dc', water: ['#b5e8ef', '#64c0d4', '#368ba4'], metal: '#d998b4', accent: '#618351' },
  wave: { stone: '#c5c6bd', rim: '#e9eae0', water: ['#a7e6f0', '#59bdd8', '#2e87aa'], metal: '#94c1d1', accent: '#336a7d' },
  oak: { stone: '#c5bca5', rim: '#e9e0cb', water: ['#b3e6e1', '#63c0be', '#36898c'], metal: '#b98d55', accent: '#627a4d' }
};
const FOUNTAIN_EMBLEM = {
  sun: 'sun', peak: 'peak', apple: 'apple', crown: 'crown', shell: 'shell', tulip: 'tulip',
  fish: 'fish', compass: 'compass', tiered: 'sun', bee: 'bee', cherry: 'cherry',
  flower: 'flower', wave: 'wave', oak: 'oak'
};

function drawFountain(g, p, t) {
  const { x, y } = p;
  const variant = p.variant || 'sun';
  const st = FOUNTAIN_STYLES[variant] || FOUNTAIN_STYLES.sun;
  fillEllipse(g, x + 4, y + 7, 46, 30, 'rgba(18,36,30,.24)');
  // Buitenbek met streekgebonden steenkleur.
  fillCircleSimple(g, x, y, 42, st.stone);
  g.strokeStyle = 'rgba(88,76,60,.55)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 42, 0, TAU); g.stroke();
  fillCircleSimple(g, x, y, 38, st.rim);
  // Decoratieve rand per gebied.
  if (variant === 'shell') {
    g.strokeStyle = 'rgba(120,104,84,.32)'; g.lineWidth = 1.6;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * 34, y + Math.sin(a) * 34);
      g.lineTo(x + Math.cos(a) * 41, y + Math.sin(a) * 41);
      g.stroke();
    }
  } else if (variant === 'tulip') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.2;
      fillEllipse(g, x + Math.cos(a) * 39, y + Math.sin(a) * 39, 6.5, 4.2, '#e7b6c4', a);
    }
  } else if (variant === 'crown' || variant === 'compass') {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      fillCircleSimple(g, x + Math.cos(a) * 38.5, y + Math.sin(a) * 38.5, variant === 'crown' ? 2.1 : 1.7, variant === 'crown' ? '#e2b64e' : '#8a6844');
    }
  } else if (variant === 'tiered') {
    fillCircleSimple(g, x, y, 28, st.stone);
    fillCircleSimple(g, x, y, 24, st.rim);
    fillCircleSimple(g, x, y, 20, st.water[2]);
  } else if (variant === 'bee') {
    g.strokeStyle = 'rgba(120,88,38,.32)'; g.lineWidth = 1.4;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      g.beginPath(); g.arc(x + Math.cos(a) * 37, y + Math.sin(a) * 37, 3.2, 0, TAU); g.stroke();
    }
  }
  const inner = variant === 'tiered' ? 20 : 34;
  fillCircleSimple(g, x, y, inner, st.water[2]);
  const gr = g.createRadialGradient(x - 10, y - 10, 4, x, y, inner);
  gr.addColorStop(0, st.water[0]); gr.addColorStop(0.6, st.water[1]); gr.addColorStop(1, st.water[2]);
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, Math.max(8, inner - 1), 0, TAU); g.fill();
  // rimpels
  for (let i = 0; i < 3; i++) {
    const rr = 10 + ((t * 16 + i * 9) % (inner - 8));
    g.strokeStyle = `rgba(255,255,255,${0.4 * (1 - rr / (inner + 4))})`;
    g.lineWidth = 2;
    g.beginPath(); g.arc(x, y, rr, 0, TAU); g.stroke();
  }
  // waterstralen
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + t * 0.25;
    const r = 14 + Math.sin(t * 3 + i) * 3;
    g.strokeStyle = 'rgba(240,253,255,.72)'; g.lineWidth = 2.2; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, y - 2);
    g.quadraticCurveTo(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6 - 15, x + Math.cos(a) * r, y + Math.sin(a) * r);
    g.stroke();
  }
  // Middelste voetstuk met het unieke bronzen embleem.
  fillCircleSimple(g, x, y - 1, 13, '#c3b69f');
  fillCircleSimple(g, x, y - 2, 11, st.rim);
  fillCircleSimple(g, x, y - 2, 9.5, '#7b5c3d');
  drawEmblem(g, FOUNTAIN_EMBLEM[variant] || 'sun', x, y - 2.5, 7.4, st.metal, st.accent);
  for (let i = 0; i < 5; i++) {
    const a = t * 1.3 + i * 1.7;
    fillCircleSimple(g, x + Math.cos(a) * (17 + i * 3), y + Math.sin(a * 1.3) * (14 + i * 2), 1.5, 'rgba(255,255,255,.8)');
  }
  // randglans
  g.strokeStyle = 'rgba(255,252,242,.6)'; g.lineWidth = 2.4;
  g.beginPath(); g.arc(x, y, 40, PI * 1.05, PI * 1.55); g.stroke();
}

function drawParasolTable(g, p) {
  const { x, y } = p;
  fillEllipse(g, x + 4, y + 8, 20, 12, 'rgba(18,36,30,.22)');
  fillCircleSimple(g, x, y, 13, '#c99862');
  g.strokeStyle = 'rgba(88,58,30,.45)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 13, 0, TAU); g.stroke();
  // little plates
  fillCircleSimple(g, x - 4, y + 2, 2.6, '#fff6e6');
  fillCircleSimple(g, x + 5, y - 3, 2.6, '#fff6e6');
  // parasol
  const R = 24;
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * TAU, a1 = ((i + 1) / 8) * TAU;
    g.beginPath(); g.moveTo(x, y); g.arc(x, y, R, a0, a1); g.closePath();
    g.fillStyle = i % 2 ? p.parasol2 : p.parasol;
    g.fill();
  }
  g.strokeStyle = 'rgba(70,40,30,.3)'; g.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.stroke();
  }
  g.beginPath(); g.arc(x, y, R, 0, TAU); g.strokeStyle = 'rgba(60,40,30,.4)'; g.stroke();
  fillCircleSimple(g, x, y, 3, '#f6d27a');
}

function drawBench(g, p) {
  const a = p.angle || 0;
  g.save();
  g.translate(p.x, p.y);
  fillEllipse(g, 3, 6, 22, 9, 'rgba(18,36,30,.22)');
  g.rotate(a);
  // backrest
  roundRectPath(g, -18, -9, 36, 6, 2.5); g.fillStyle = '#8f5f36'; g.fill();
  // seat slats
  for (let i = 0; i < 3; i++) {
    roundRectPath(g, -19, -2 + i * 4, 38, 3.4, 1.5);
    g.fillStyle = i % 2 ? shadeHex(p.color || '#c98d55', -0.1) : (p.color || '#c98d55');
    g.fill();
  }
  // legs / armrests
  g.fillStyle = '#5f4a38';
  roundRectPath(g, -20, -7, 4, 16, 2); g.fill();
  roundRectPath(g, 16, -7, 4, 16, 2); g.fill();
  g.restore();
}

function drawFlowerbed(g, p, t) {
  const rng = mulberry32(Math.floor(p.x * 3 + p.y));
  fillEllipse(g, p.x + 3, p.y + 5, p.r + 4, p.r * 0.75 + 3, 'rgba(18,36,30,.22)');
  fillEllipse(g, p.x, p.y, p.r + 2, p.r * 0.82 + 2, '#b9976d');
  fillEllipse(g, p.x, p.y, p.r, p.r * 0.8, '#6f9a5e');
  const cols = p.colors || ['#ff9fb5', '#ffd166', '#fff2f0'];
  for (let i = 0; i < Math.floor(p.r * 0.9); i++) {
    const a = rng() * TAU, rr = Math.sqrt(rng()) * 0.82;
    const fx = p.x + Math.cos(a) * p.r * rr, fy = p.y + Math.sin(a) * p.r * rr * 0.78;
    const col = cols[i % cols.length];
    const s = 2.6 + rng() * 1.6;
    for (let k = 0; k < 5; k++) {
      const an = (k / 5) * TAU + rng();
      fillEllipse(g, fx + Math.cos(an) * s, fy + Math.sin(an) * s, s * 0.8, s * 0.66, col, an);
    }
    fillCircleSimple(g, fx, fy, s * 0.55, '#ffd45c');
  }
}

function drawStall(g, p, t) {
  const w = p.w, h = p.h;
  fillEllipse(g, p.x + 5, p.y + 8, w * 0.62, h * 0.62, 'rgba(18,36,30,.24)');
  // body/counter
  roundRectPath(g, p.x - w / 2, p.y - h / 2 + 4, w, h, 5);
  g.fillStyle = '#b98454'; g.fill();
  g.strokeStyle = 'rgba(70,44,24,.5)'; g.lineWidth = 2; g.stroke();
  // goods
  const goods = p.goods === 'fruit' ? ['#e25340', '#f0b43a', '#8fbf55', '#e25340', '#f0b43a'] : ['#ff8fb0', '#ffd166', '#ff7b5a', '#c5a3ff'];
  for (let i = 0; i < 9; i++) {
    const gx = p.x - w / 2 + 8 + (i % 5) * ((w - 16) / 4.4);
    const gy = p.y - h / 2 + 10 + Math.floor(i / 5) * 10;
    fillCircleSimple(g, gx, gy, 4, goods[i % goods.length]);
    fillCircleSimple(g, gx - 1.2, gy - 1.2, 1.2, 'rgba(255,255,255,.5)');
  }
  // canopy stripes
  const [c1, c2] = p.colors;
  g.save();
  roundRectPath(g, p.x - w / 2 - 3, p.y - h / 2 - 2, w + 6, h * 0.62, 4);
  g.clip();
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? c2 : c1;
    g.fillRect(p.x - w / 2 - 3 + i * ((w + 6) / 8), p.y - h / 2 - 2, (w + 6) / 8 + 0.5, h);
  }
  g.restore();
  roundRectPath(g, p.x - w / 2 - 3, p.y - h / 2 - 2, w + 6, h * 0.62, 4);
  g.strokeStyle = 'rgba(70,44,24,.45)'; g.lineWidth = 2; g.stroke();
}

function drawPlanter(g, p) {
  g.save();
  g.translate(p.x, p.y);
  fillEllipse(g, 3, 5, p.w * 0.6, p.h * 0.6 + 3, 'rgba(18,36,30,.2)');
  roundRectPath(g, -p.w / 2, -p.h / 2, p.w, p.h, 5);
  g.fillStyle = '#c9a074'; g.fill();
  g.strokeStyle = 'rgba(80,54,30,.5)'; g.lineWidth = 2; g.stroke();
  roundRectPath(g, -p.w / 2 + 4, -p.h / 2 + 4, p.w - 8, p.h - 8, 4);
  g.fillStyle = '#6f9a5e'; g.fill();
  const cols = p.colors || ['#ff7a7a', '#ffd166'];
  const n = Math.max(3, Math.floor(Math.max(p.w, p.h) / 8));
  const horiz = p.w >= p.h;
  for (let i = 0; i < n; i++) {
    const fx = horiz ? -p.w / 2 + 7 + i * ((p.w - 14) / (n - 1)) : 0;
    const fy = horiz ? 0 : -p.h / 2 + 7 + i * ((p.h - 14) / (n - 1));
    fillCircleSimple(g, fx + (horiz ? 0 : (i % 2 ? 4 : -4)), fy + (horiz ? (i % 2 ? 4 : -4) : 0), 4.2, cols[i % cols.length]);
    fillCircleSimple(g, fx + (horiz ? 0 : (i % 2 ? 4 : -4)), fy + (horiz ? (i % 2 ? 4 : -4) : 0), 1.5, '#ffe17a');
  }
  g.restore();
}

function drawWindmill(g, p, t) {
  const { x, y } = p;
  fillEllipse(g, x + 7, y + 10, 42, 26, 'rgba(18,36,30,.25)');
  // round base
  fillCircleSimple(g, x, y, 31, '#e7dcc6');
  g.strokeStyle = 'rgba(92,76,58,.55)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 31, 0, TAU); g.stroke();
  fillCircleSimple(g, x, y, 25, '#f2e8d4');
  fillCircleSimple(g, x, y, 17, '#c97b4d');
  g.strokeStyle = 'rgba(92,58,34,.5)'; g.lineWidth = 2.4; g.beginPath(); g.arc(x, y, 17, 0, TAU); g.stroke();
  // rotating sails
  const a0 = t * 0.7;
  for (let i = 0; i < 4; i++) {
    const a = a0 + i * (PI / 2);
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = 'rgba(60,40,25,.2)';
    roundRectPath(g, 4, -6.5, 37, 13, 2); g.fill();
    // wooden arm
    g.strokeStyle = '#7b5638'; g.lineWidth = 3.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(42, 0); g.stroke();
    // sail lattice
    roundRectPath(g, 12, -8, 30, 16, 2);
    g.fillStyle = '#fff4de'; g.fill();
    g.strokeStyle = '#b98c5a'; g.lineWidth = 1.6; g.stroke();
    g.strokeStyle = 'rgba(150,108,66,.55)'; g.lineWidth = 1;
    for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(12 + k * 7.5, -8); g.lineTo(12 + k * 7.5, 8); g.stroke(); }
    g.beginPath(); g.moveTo(12, 0); g.lineTo(42, 0); g.stroke();
    g.restore();
  }
  fillCircleSimple(g, x, y, 6, '#8a5a38');
  fillCircleSimple(g, x - 1.5, y - 1.5, 2.4, 'rgba(255,225,190,.5)');
}

function drawHaybale(g, p) {
  const r = p.r || 15;
  fillEllipse(g, p.x + 3, p.y + 5, r + 2, r * 0.8, 'rgba(18,36,30,.22)');
  fillCircleSimple(g, p.x, p.y, r, '#e3bd5c');
  g.strokeStyle = '#b58e3a'; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.stroke();
  g.strokeStyle = 'rgba(160,120,44,.55)'; g.lineWidth = 1.4;
  g.beginPath(); g.arc(p.x, p.y, r * 0.68, 0.3, 4.6); g.stroke();
  g.beginPath(); g.arc(p.x, p.y, r * 0.4, 1.4, 5.8); g.stroke();
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.3;
    g.beginPath(); g.moveTo(p.x + Math.cos(a) * r * 0.3, p.y + Math.sin(a) * r * 0.3); g.lineTo(p.x + Math.cos(a) * r * 0.92, p.y + Math.sin(a) * r * 0.92); g.stroke();
  }
}

function drawScarecrow(g, p) {
  fillEllipse(g, p.x + 4, p.y + 7, 13, 8, 'rgba(18,36,30,.24)');
  // post & arms
  g.strokeStyle = '#7b5638'; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(p.x, p.y + 8); g.lineTo(p.x, p.y - 8); g.moveTo(p.x - 15, p.y - 3); g.lineTo(p.x + 15, p.y - 5); g.stroke();
  // shirt
  roundRectPath(g, p.x - 10, p.y - 9, 20, 17, 5); g.fillStyle = '#d96b4f'; g.fill();
  g.fillStyle = '#f2c14a'; g.fillRect(p.x - 10, p.y - 1, 20, 4);
  // straw hands
  for (const sx of [-17, 17]) {
    g.strokeStyle = '#e9c35c'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(p.x + sx, p.y - 4); g.lineTo(p.x + sx + (sx > 0 ? 5 : -5), p.y - 8); g.moveTo(p.x + sx, p.y - 4); g.lineTo(p.x + sx + (sx > 0 ? 6 : -6), p.y - 1); g.stroke();
  }
  // head sack
  fillCircleSimple(g, p.x, p.y - 14, 8.4, '#f2dfbf');
  g.strokeStyle = 'rgba(90,68,40,.45)'; g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y - 14, 8.4, 0, TAU); g.stroke();
  fillCircleSimple(g, p.x - 3, p.y - 15, 1.4, '#4a3a2c');
  fillCircleSimple(g, p.x + 3, p.y - 15, 1.4, '#4a3a2c');
  g.strokeStyle = '#4a3a2c'; g.lineWidth = 1.2; g.beginPath(); g.arc(p.x, p.y - 12, 3.4, 0.2 * PI, 0.8 * PI); g.stroke();
  // hat
  fillEllipse(g, p.x, p.y - 21, 13, 4.5, p.hat || '#e9c56b');
  fillEllipse(g, p.x, p.y - 24, 7.5, 5.5, p.hat || '#e9c56b');
  g.fillStyle = '#c8564a'; g.fillRect(p.x - 7, p.y - 22.5, 14, 2.4);
}

function drawCrate(g, p) {
  const s = p.s || 20;
  g.save();
  g.translate(p.x, p.y);
  fillEllipse(g, 3, 5, s * 0.85, s * 0.6, 'rgba(18,36,30,.22)');
  roundRectPath(g, -s / 2, -s / 2, s, s, 3);
  g.fillStyle = p.color || '#c99a5e'; g.fill();
  g.strokeStyle = 'rgba(84,54,28,.55)'; g.lineWidth = 2; g.stroke();
  g.strokeStyle = 'rgba(84,54,28,.3)'; g.lineWidth = 1.4;
  for (let i = 1; i < 3; i++) {
    g.beginPath(); g.moveTo(-s / 2 + 2, -s / 2 + i * s / 3); g.lineTo(s / 2 - 2, -s / 2 + i * s / 3); g.stroke();
  }
  const kind = p.kind || 'produce';
  const cols = kind === 'fish' ? ['#8fb9cf', '#f2f2ee', '#6f9cb8'] : kind === 'pumpkin' ? ['#ef8a3d', '#ff9e4a', '#e2722b'] : ['#e25340', '#f0b43a', '#8fbf55'];
  for (let i = 0; i < 5; i++) {
    const fx = -s * 0.28 + (i % 3) * s * 0.28, fy = -s * 0.28 + Math.floor(i / 3) * s * 0.34;
    if (kind === 'fish') {
      fillEllipse(g, fx, fy, s * 0.2, s * 0.1, cols[i % 3], 0.3);
    } else {
      fillCircleSimple(g, fx, fy, s * 0.16, cols[i % 3]);
      fillCircleSimple(g, fx - 1, fy - 1, s * 0.055, 'rgba(255,255,255,.4)');
    }
  }
  g.restore();
}

function drawGazebo(g, p, t) {
  const { x, y } = p;
  const R = 43;
  fillEllipse(g, x + 5, y + 9, R + 4, R * 0.8, 'rgba(18,36,30,.22)');
  // wooden platform
  fillEllipse(g, x, y, R, R * 0.86, '#b98855');
  fillEllipse(g, x, y, R - 5, R * 0.86 - 5, '#d6ac78');
  g.strokeStyle = 'rgba(96,62,32,.35)'; g.lineWidth = 1.4;
  for (let i = -3; i <= 3; i++) {
    g.beginPath(); g.moveTo(x + i * 11, y - R * 0.78); g.lineTo(x + i * 11, y + R * 0.78); g.stroke();
  }
  // low railing segments with openings
  g.strokeStyle = '#8f6238'; g.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    if (i === 2 || i === 6) continue;
    const a0 = (i / 8) * TAU + 0.08, a1 = ((i + 1) / 8) * TAU - 0.08;
    g.beginPath(); g.ellipse(x, y, R - 3, R * 0.86 - 3, 0, a0, a1); g.stroke();
  }
  // posts
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.5;
    const px = x + Math.cos(a) * 36, py = y + Math.sin(a) * 36 * 0.86;
    fillEllipse(g, px + 2, py + 3, 5, 3.4, 'rgba(18,36,30,.22)');
    fillCircleSimple(g, px, py, 4.6, '#f6ead6');
    fillCircleSimple(g, px - 1, py - 1, 1.6, 'rgba(255,255,255,.6)');
    g.strokeStyle = 'rgba(96,70,44,.45)'; g.lineWidth = 1.3; g.beginPath(); g.arc(px, py, 4.6, 0, TAU); g.stroke();
  }
  // scalloped roof ring (keeps the centre open)
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * TAU, a1 = ((i + 1) / 12) * TAU;
    g.beginPath();
    g.arc(x, y, R + 2, a0, a1);
    g.arc(x, y, R - 21, a1, a0, true);
    g.closePath();
    g.fillStyle = i % 2 ? '#b34a5e' : '#9c3f51';
    g.fill();
    g.strokeStyle = 'rgba(70,30,40,.45)'; g.lineWidth = 1.5; g.stroke();
  }
  g.strokeStyle = '#ffd9a0'; g.lineWidth = 2.5;
  g.beginPath(); g.ellipse(x, y, R + 1, R + 1, 0, 0, TAU); g.stroke();
  // little pennant on top ring
  fillCircleSimple(g, x, y - R - 2, 5, '#ffd166');
  fillCircleSimple(g, x - 1, y - R - 3, 1.8, 'rgba(255,255,255,.6)');
}

function drawTent(g, p) {
  g.save();
  g.translate(p.x, p.y);
  g.rotate(p.angle || 0);
  fillEllipse(g, 5, 8, 32, 20, 'rgba(18,36,30,.24)');
  // tent body (triangle-ish)
  g.beginPath();
  g.moveTo(-26, 14); g.lineTo(0, -22); g.lineTo(26, 14); g.closePath();
  const gr = g.createLinearGradient(-26, -22, 26, 14);
  gr.addColorStop(0, p.color); gr.addColorStop(1, shadeHex(p.color, -0.2));
  g.fillStyle = gr; g.fill();
  g.strokeStyle = 'rgba(60,30,24,.55)'; g.lineWidth = 2.4; g.lineJoin = 'round'; g.stroke();
  // stripe
  g.beginPath(); g.moveTo(-9, 14); g.lineTo(0, -22); g.lineTo(9, 14); g.closePath();
  g.fillStyle = p.color2; g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1;
  // entrance flap
  g.beginPath(); g.moveTo(-7, 14); g.lineTo(0, 0); g.lineTo(7, 14); g.closePath();
  g.fillStyle = '#3a2c28'; g.fill();
  g.strokeStyle = 'rgba(255,240,210,.4)'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(-26, 14); g.lineTo(-34, 18); g.moveTo(26, 14); g.lineTo(34, 18); g.stroke();
  g.restore();
}

function drawCampfire(g, p, t) {
  const { x, y } = p;
  fillCircleSimple(g, x, y, 20, 'rgba(60,48,38,.25)');
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.3;
    fillEllipse(g, x + Math.cos(a) * 13, y + Math.sin(a) * 9, 5.5, 4, i % 2 ? '#8e8a84' : '#a6a19a');
  }
  // logs
  g.strokeStyle = '#7a5233'; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - 10, y + 4); g.lineTo(x + 9, y - 5); g.stroke();
  g.beginPath(); g.moveTo(x - 8, y - 6); g.lineTo(x + 10, y + 5); g.stroke();
  // flames
  const flick = Math.sin(t * 9) * 2;
  for (const [col, sc] of [['#ff7b3d', 1], ['#ffb347', 0.72], ['#ffe27a', 0.42]]) {
    g.beginPath();
    g.moveTo(x - 9 * sc, y + 2);
    g.quadraticCurveTo(x - 10 * sc + flick, y - 8 * sc, x + flick * 0.6, y - 21 * sc);
    g.quadraticCurveTo(x + 10 * sc + flick, y - 8 * sc, x + 9 * sc, y + 2);
    g.closePath();
    g.fillStyle = col; g.fill();
  }
  // embers
  for (let i = 0; i < 3; i++) {
    const a = t * 2.2 + i * 2.1;
    fillCircleSimple(g, x + Math.sin(a) * 8, y - 14 - ((t * 18 + i * 17) % 24), 1.5, `rgba(255,180,90,${0.7 - ((t * 18 + i * 17) % 24) / 34})`);
  }
  // glow
  const rg = g.createRadialGradient(x, y - 4, 2, x, y - 4, 70);
  rg.addColorStop(0, 'rgba(255,170,80,.3)'); rg.addColorStop(1, 'rgba(255,170,80,0)');
  g.fillStyle = rg; g.beginPath(); g.arc(x, y - 4, 70, 0, TAU); g.fill();
}

function drawCamper(g, p) {
  g.save();
  g.translate(p.x, p.y);
  g.rotate(p.angle || 0);
  fillEllipse(g, 5, 8, 38, 22, 'rgba(18,36,30,.24)');
  // wheels
  g.fillStyle = '#23282c';
  roundRectPath(g, -24, -21, 12, 6, 2.5); g.fill();
  roundRectPath(g, -24, 15, 12, 6, 2.5); g.fill();
  roundRectPath(g, 14, -21, 12, 6, 2.5); g.fill();
  roundRectPath(g, 14, 15, 12, 6, 2.5); g.fill();
  // body
  const gr = g.createLinearGradient(0, -18, 0, 18);
  gr.addColorStop(0, '#fff8ea'); gr.addColorStop(1, '#eadcc0');
  g.fillStyle = gr;
  roundRectPath(g, -32, -18, 64, 36, 9); g.fill();
  g.strokeStyle = 'rgba(80,66,44,.5)'; g.lineWidth = 2.2; g.stroke();
  // coral stripe
  g.fillStyle = '#ef7a5c'; g.fillRect(-30, -3, 60, 5);
  g.fillStyle = '#3ba7a3'; g.fillRect(-30, 3, 60, 2.4);
  // roof vent
  roundRectPath(g, -6, -8, 14, 16, 4); g.fillStyle = '#d9c8a8'; g.fill();
  g.strokeStyle = 'rgba(80,66,44,.4)'; g.lineWidth = 1.6; g.stroke();
  // windshield (front right)
  roundRectPath(g, 22, -12, 7, 24, 3); g.fillStyle = '#2e5266'; g.fill();
  g.fillStyle = 'rgba(190,232,246,.4)'; roundRectPath(g, 23, -10, 2, 20, 1); g.fill();
  // side windows
  for (const sy of [-17, 13]) {
    roundRectPath(g, -22, sy, 11, 4, 1.8); g.fillStyle = '#33586d'; g.fill();
    roundRectPath(g, -8, sy, 11, 4, 1.8); g.fill();
  }
  // headlights
  fillEllipse(g, 31, -11, 2, 2.6, '#fff2b0');
  fillEllipse(g, 31, 11, 2, 2.6, '#fff2b0');
  g.restore();
}

function drawMushroomRing(g, p) {
  const { x, y } = p;
  fillCircleSimple(g, x, y, 20, 'rgba(122,170,102,.35)');
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const px = x + Math.cos(a) * 16, py = y + Math.sin(a) * 11;
    const s = 3.6 + (i % 3) * 1.2;
    fillEllipse(g, px + 1, py + 2, s * 1.2, s * 0.7, 'rgba(18,36,30,.2)');
    g.strokeStyle = '#f4ead6'; g.lineWidth = 2.4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(px, py + 1); g.lineTo(px, py - 2); g.stroke();
    fillEllipse(g, px, py - 3, s * 1.4, s * 0.95, i % 2 ? '#e25340' : '#d96b7c');
    fillCircleSimple(g, px - s * 0.4, py - 3.6, s * 0.24, 'rgba(255,250,236,.9)');
    fillCircleSimple(g, px + s * 0.4, py - 2.6, s * 0.18, 'rgba(255,250,236,.9)');
  }
  // tiny fairy sparkle in the centre
  drawStar(g, x, y, 5, 'rgba(255,232,140,.9)');
}

function drawLighthouse(g, p, t) {
  const { x, y } = p;
  fillEllipse(g, x + 9, y + 12, 46, 30, 'rgba(18,36,30,.26)');
  // stone footing
  fillCircleSimple(g, x, y, 39, '#bfb5a2');
  g.strokeStyle = 'rgba(78,66,50,.55)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 39, 0, TAU); g.stroke();
  // striped tower
  fillCircleSimple(g, x, y, 33, '#fbf3e4');
  g.save();
  g.beginPath(); g.arc(x, y, 33, 0, TAU); g.clip();
  for (let i = 0; i < 4; i++) {
    g.fillStyle = '#e2574a';
    g.fillRect(x - 34, y - 34 + i * 18 + 4, 68, 9);
    g.fillRect(x - 34, y + 2 + i * 18, 68, 9);
  }
  g.restore();
  g.strokeStyle = 'rgba(78,66,50,.55)'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 33, 0, TAU); g.stroke();
  // gallery
  fillCircleSimple(g, x, y, 23, '#8a949a');
  fillCircleSimple(g, x, y, 19, '#2f4a5a');
  // lamp room
  const pulse = 0.75 + 0.25 * Math.sin(t * 2.4);
  const lg = g.createRadialGradient(x, y, 2, x, y, 18);
  lg.addColorStop(0, `rgba(255,250,210,${pulse})`);
  lg.addColorStop(0.6, 'rgba(255,210,90,.85)');
  lg.addColorStop(1, 'rgba(230,160,50,.85)');
  fillCircleSimple(g, x, y, 13, '#ffd45c');
  g.fillStyle = lg; g.beginPath(); g.arc(x, y, 13, 0, TAU); g.fill();
  g.strokeStyle = '#fff6d6'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 13, 0, TAU); g.stroke();
  g.strokeStyle = 'rgba(60,44,28,.5)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(x - 10, y); g.lineTo(x + 10, y); g.moveTo(x, y - 10); g.lineTo(x, y + 10); g.stroke();
  // roof lantern
  fillCircleSimple(g, x, y, 5, '#c94f43');
  // rotating beam (subtle by day, strong at night – extra pass in game)
  const a = t * 0.55;
  const beamGrad = g.createLinearGradient(x, y, x + Math.cos(a) * 170, y + Math.sin(a) * 170);
  beamGrad.addColorStop(0, 'rgba(255,240,170,.38)');
  beamGrad.addColorStop(1, 'rgba(255,240,170,0)');
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = beamGrad;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(180, -34); g.lineTo(180, 34); g.closePath(); g.fill();
  g.globalCompositeOperation = 'lighter';
  const lg2 = g.createLinearGradient(0, 0, -160, 0);
  lg2.addColorStop(0, 'rgba(255,240,170,.25)'); lg2.addColorStop(1, 'rgba(255,240,170,0)');
  g.fillStyle = lg2;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(-160, -28); g.lineTo(-160, 28); g.closePath(); g.fill();
  g.restore();
}

function drawSign(g, p) {
  const { x, y } = p;
  fillEllipse(g, x + 3, y + 5, 17, 9, 'rgba(18,36,30,.22)');
  // post
  roundRectPath(g, x - 3, y - 12, 6, 22, 2); g.fillStyle = '#7b5638'; g.fill();
  // board
  roundRectPath(g, x - 19, y - 27, 38, 20, 5);
  g.fillStyle = '#e8c487'; g.fill();
  g.strokeStyle = '#8a6238'; g.lineWidth = 2.4; g.stroke();
  g.strokeStyle = 'rgba(138,98,56,.55)'; g.lineWidth = 1.2;
  for (let i = 0; i < 2; i++) {
    g.beginPath(); g.moveTo(x - 13 + i * 3, y - 21 + i * 6); g.lineTo(x + 12 - (i ? 0 : 2), y - 21 + i * 6); g.stroke();
  }
  fillCircleSimple(g, x - 14, y - 24, 1.2, '#8a6238');
  fillCircleSimple(g, x + 14, y - 24, 1.2, '#8a6238');
}

function drawBeachset(g, p) {
  g.save();
  g.translate(p.x, p.y);
  g.rotate(p.x * 0.01);
  // towel
  roundRectPath(g, -20, -10, 34, 22, 4); g.fillStyle = p.color; g.fill();
  g.fillStyle = 'rgba(255,255,255,.55)';
  for (let i = 0; i < 3; i++) g.fillRect(-16 + i * 11, -10, 4, 22);
  // umbrella
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * TAU, a1 = ((i + 1) / 8) * TAU;
    g.beginPath(); g.moveTo(10, 2); g.arc(10, 2, 18, a0, a1); g.closePath();
    g.fillStyle = i % 2 ? '#fff6e6' : shadeHex(p.color, -0.12); g.fill();
  }
  g.strokeStyle = 'rgba(60,44,30,.4)'; g.lineWidth = 1.6; g.beginPath(); g.arc(10, 2, 18, 0, TAU); g.stroke();
  fillCircleSimple(g, 10, 2, 2.6, '#f6d27a');
  g.restore();
}

function drawCart(g, p) {
  const { x, y } = p;
  fillEllipse(g, x + 3, y + 6, 26, 16, 'rgba(18,36,30,.22)');
  // wheels
  g.fillStyle = '#5c4632';
  roundRectPath(g, x - 16, y - 14, 6, 28, 3); g.fill();
  // cart box
  roundRectPath(g, x - 20, y - 13, 40, 26, 6);
  g.fillStyle = '#b9895a'; g.fill();
  g.strokeStyle = 'rgba(70,44,24,.55)'; g.lineWidth = 2.2; g.stroke();
  // lavender bunches
  for (let i = 0; i < 12; i++) {
    const px = x - 15 + (i % 4) * 9 + (i % 2) * 2, py = y - 8 + Math.floor(i / 4) * 7;
    fillEllipse(g, px, py, 3.4, 5.4, i % 2 ? '#9a80d6' : '#8068bd', 0.25);
    fillEllipse(g, px - 0.8, py - 1.6, 1.3, 2, 'rgba(240,230,255,.6)');
  }
  // parasol mini
  g.strokeStyle = '#7b5638'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 16, y - 10); g.lineTo(x + 16, y - 26); g.stroke();
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * TAU, a1 = ((i + 1) / 6) * TAU;
    g.beginPath(); g.moveTo(x + 16, y - 26); g.arc(x + 16, y - 26, 14, a0, a1); g.closePath();
    g.fillStyle = i % 2 ? '#fff6e6' : '#b58ac9'; g.fill();
  }
}

function drawFarmstand(g, p) {
  const w = p.w, h = p.h;
  fillEllipse(g, p.x + 4, p.y + 6, w * 0.6, h * 0.62, 'rgba(18,36,30,.22)');
  roundRectPath(g, p.x - w / 2, p.y - h / 2 + 3, w, h, 4); g.fillStyle = '#b9895a'; g.fill();
  g.strokeStyle = 'rgba(70,44,24,.5)'; g.lineWidth = 2; g.stroke();
  // striped canopy
  const cols = ['#e25340', '#fff4e0'];
  g.save();
  roundRectPath(g, p.x - w / 2 - 3, p.y - h / 2 - 2, w + 6, h * 0.58, 4); g.clip();
  for (let i = 0; i < 9; i++) {
    g.fillStyle = cols[i % 2];
    g.fillRect(p.x - w / 2 - 3 + i * ((w + 6) / 9), p.y - h / 2 - 2, (w + 6) / 9 + 0.4, h);
  }
  g.restore();
  roundRectPath(g, p.x - w / 2 - 3, p.y - h / 2 - 2, w + 6, h * 0.58, 4);
  g.strokeStyle = 'rgba(70,44,24,.45)'; g.lineWidth = 2; g.stroke();
  // apples & pears on the counter
  for (let i = 0; i < 6; i++) {
    const fx = p.x - w / 2 + 10 + (i % 3) * ((w - 20) / 2.4), fy = p.y - h / 2 + 14 + Math.floor(i / 3) * 8;
    fillCircleSimple(g, fx, fy, 3.6, i % 2 ? '#e25340' : '#f0b43a');
    fillCircleSimple(g, fx - 1, fy - 1, 1.1, 'rgba(255,255,255,.5)');
  }
}

function drawTelescope(g, p) {
  const { x, y } = p;
  fillEllipse(g, x + 3, y + 5, 12, 8, 'rgba(18,36,30,.22)');
  // tripod
  g.strokeStyle = '#5d4a38'; g.lineWidth = 2.6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y); g.lineTo(x - 9, y + 8); g.moveTo(x, y); g.lineTo(x + 9, y + 8); g.moveTo(x, y); g.lineTo(x, y + 10); g.stroke();
  // tube
  g.save();
  g.translate(x, y - 3);
  g.rotate(p.angle || -0.25);
  const gr = g.createLinearGradient(0, -6, 0, 6);
  gr.addColorStop(0, '#f2c84b'); gr.addColorStop(1, '#c89122');
  roundRectPath(g, -14, -5.5, 32, 11, 5); g.fillStyle = gr; g.fill();
  g.strokeStyle = 'rgba(80,54,20,.55)'; g.lineWidth = 1.8; g.stroke();
  fillEllipse(g, 18, 0, 3, 5.6, '#3a5d74');
  fillEllipse(g, 17.4, 0, 1.6, 4.2, '#bfe4f2');
  g.restore();
  fillCircleSimple(g, x, y - 3, 4, '#8a5a38');
}

function drawRock(g, p) {
  const s = p.scale || 1;
  const v = p.variant || 0;
  g.save();
  g.translate(p.x, p.y);
  g.scale(s, s);
  fillEllipse(g, 4, 7, 18, 11, 'rgba(18,36,30,.25)');
  const base = ['#a9a79e', '#b3ada0', '#9fa49c'][v % 3];
  const light = ['#c9c7bd', '#d2ccbf', '#c0c5bd'][v % 3];
  const dark = ['#7d7c75', '#85807a', '#777c77'][v % 3];
  g.beginPath();
  g.moveTo(-17, 4); g.quadraticCurveTo(-18, -8, -6, -13);
  g.quadraticCurveTo(6, -17, 15, -7);
  g.quadraticCurveTo(22, 2, 12, 9);
  g.quadraticCurveTo(-2, 14, -17, 4);
  g.closePath();
  g.fillStyle = base; g.fill();
  g.strokeStyle = 'rgba(48,50,46,.45)'; g.lineWidth = 2; g.stroke();
  // facets
  g.beginPath(); g.moveTo(-12, -4); g.quadraticCurveTo(-4, -13, 6, -11); g.quadraticCurveTo(2, -3, -6, -1); g.closePath();
  g.fillStyle = light; g.fill();
  g.beginPath(); g.moveTo(4, 7); g.quadraticCurveTo(13, 3, 14, -2); g.quadraticCurveTo(6, 0, 2, 4); g.closePath();
  g.fillStyle = dark; g.globalAlpha = 0.5; g.fill(); g.globalAlpha = 1;
  // moss patch
  if (v % 2 === 0) {
    fillEllipse(g, -8, 5, 6, 3, 'rgba(110,150,86,.55)', -0.3);
  }
  g.restore();
}


/* ------------------------------------------------------------------ */
/*  Brandstofstations                                                  */
/* ------------------------------------------------------------------ */

function drawFuelpump(g, p) {
  const accent = p.accent || '#2f8f7f';
  fillEllipse(g, p.x + 3, p.y + 8, 28, 13, 'rgba(14,24,28,.28)');
  // Betonnen pompeiland met waarschuwingsrand.
  roundRectPath(g, p.x - 28, p.y - 12, 56, 25, 9);
  g.fillStyle = '#ded7c7'; g.fill();
  g.strokeStyle = 'rgba(66,74,78,.55)'; g.lineWidth = 1.6; g.stroke();
  roundRectPath(g, p.x - 24, p.y - 9, 48, 19, 7);
  g.fillStyle = 'rgba(255,250,238,.35)'; g.fill();
  // Paaltjes aan de uiteinden van het eiland.
  for (const bx of [p.x - 23, p.x + 23]) {
    fillEllipse(g, bx + 1, p.y + 3, 4.6, 3.4, 'rgba(20,30,34,.28)');
    fillCircleSimple(g, bx, p.y + 1, 3.6, '#f2b33d');
    fillCircleSimple(g, bx - 0.8, p.y, 1.5, 'rgba(255,255,255,.55)');
  }
  // Pompzuil.
  fillEllipse(g, p.x + 3, p.y + 5, 17, 8, 'rgba(14,24,28,.26)');
  const bodyGrad = g.createLinearGradient(p.x - 12, p.y - 26, p.x + 12, p.y + 18);
  bodyGrad.addColorStop(0, '#f8f1e2'); bodyGrad.addColorStop(1, '#d7cebb');
  roundRectPath(g, p.x - 12, p.y - 25, 24, 44, 6);
  g.fillStyle = bodyGrad; g.fill();
  g.strokeStyle = 'rgba(58,66,70,.65)'; g.lineWidth = 1.6; g.stroke();
  // Merkband en display.
  roundRectPath(g, p.x - 12, p.y - 9, 24, 9, 3);
  g.fillStyle = accent; g.fill();
  roundRectPath(g, p.x - 8, p.y - 20, 16, 9, 3);
  g.fillStyle = '#1d2a2c'; g.fill();
  g.fillStyle = '#8fe3a8';
  g.fillRect(p.x - 5.5, p.y - 17, 4, 2);
  g.fillRect(p.x, p.y - 17, 5, 2);
  g.fillStyle = 'rgba(143,227,168,.65)';
  g.fillRect(p.x - 5.5, p.y - 13.5, 9.5, 1.5);
  // Slang en pistool.
  g.strokeStyle = '#222b2e'; g.lineWidth = 2.4; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(p.x + 11, p.y - 6);
  g.quadraticCurveTo(p.x + 23, p.y - 2, p.x + 19, p.y + 10);
  g.quadraticCurveTo(p.x + 16, p.y + 18, p.x + 9, p.y + 17);
  g.stroke();
  roundRectPath(g, p.x + 4, p.y + 14, 9, 5, 2);
  g.fillStyle = '#f2b33d'; g.fill();
  g.strokeStyle = 'rgba(70,46,14,.6)'; g.lineWidth = 1.2; g.stroke();
  // Klein statuslampje bovenop.
  fillCircleSimple(g, p.x, p.y - 22, 2.6, '#bff2c4');
  fillCircleSimple(g, p.x - 0.7, p.y - 22.7, 0.9, 'rgba(255,255,255,.75)');
}

function drawFuelKiosk(g, p) {
  const x = p.x, y = p.y;
  const w = p.w || 96, h = p.h || 64;
  const x0 = x - w / 2, y0 = y - h / 2;
  const accent = p.accent || '#2f8f7f';
  const roof = p.roof || '#2f8f7f';
  const roof2 = p.roof2 || '#226b60';
  const wall = p.wall || '#fff2dc';
  const front = 18;
  // Grondschaduw.
  g.fillStyle = 'rgba(16,34,30,.24)';
  roundRectPath(g, x0 - 5, y0 + 2, w + 12, h + front + 9, 10); g.fill();
  // Plat dak met naden en daklicht.
  const rg = g.createLinearGradient(x0, y0, x0 + w, y0 + h);
  rg.addColorStop(0, roof); rg.addColorStop(1, roof2);
  g.fillStyle = rg;
  roundRectPath(g, x0, y0, w, h + 4, 8); g.fill();
  g.strokeStyle = 'rgba(34,40,46,.35)'; g.lineWidth = 2; g.stroke();
  g.save();
  roundRectPath(g, x0, y0, w, h + 4, 8); g.clip();
  g.fillStyle = 'rgba(255,255,255,.08)';
  g.fillRect(x0 + 8, y0 + 7, w - 16, h - 11);
  g.strokeStyle = 'rgba(28,36,42,.22)'; g.lineWidth = 1.2;
  for (let yy = y0 + 20; yy < y0 + h; yy += 22) {
    g.beginPath(); g.moveTo(x0 + 8, yy); g.lineTo(x0 + w - 8, yy); g.stroke();
  }
  roundRectPath(g, x0 + 7, y0 + 6, w - 14, h - 13, 5);
  g.strokeStyle = 'rgba(255,250,240,.24)'; g.lineWidth = 1.6; g.stroke();
  roundRectPath(g, x - 20, y0 + 11, 40, 16, 4);
  g.fillStyle = 'rgba(255,247,224,.28)'; g.fill();
  g.strokeStyle = 'rgba(255,250,238,.45)'; g.lineWidth = 1.2; g.stroke();
  g.restore();
  // Gevelstrook onder het dak.
  const fy = y0 + h;
  const wallGrad = g.createLinearGradient(0, fy, 0, fy + front);
  wallGrad.addColorStop(0, wall); wallGrad.addColorStop(1, '#c6b8a2');
  g.fillStyle = wallGrad;
  g.fillRect(x0 + 3, fy, w - 6, front);
  g.fillStyle = 'rgba(40,30,22,.24)';
  g.fillRect(x0 + 3, fy + front - 3, w - 6, 3.5);
  // Gestreepte luifel boven de pui.
  const aw = p.awning || ['#45b8bd', '#fff7ea'];
  g.save();
  roundRectPath(g, x0 + 6, fy - 1, w - 12, 7, 2); g.clip();
  for (let i = 0; i < 12; i++) {
    g.fillStyle = i % 2 ? aw[1] : aw[0];
    g.fillRect(x0 + 6 + i * ((w - 12) / 12), fy - 1, (w - 12) / 12 + 0.5, 7);
  }
  g.restore();
  g.strokeStyle = 'rgba(45,40,32,.28)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(x0 + 6, fy + 6); g.lineTo(x0 + w - 6, fy + 6); g.stroke();
  // Raam links en rechts, deur in het midden.
  for (const wx of [x0 + 12, x0 + w - 30]) {
    roundRectPath(g, wx, fy + 8, 18, 8, 2.5);
    g.fillStyle = '#ffe8ae'; g.fill();
    g.strokeStyle = 'rgba(66,50,34,.55)'; g.lineWidth = 1.2; g.stroke();
  }
  roundRectPath(g, x - 9, fy + 6, 18, front - 8, 2.5);
  g.fillStyle = '#43555b'; g.fill();
  g.strokeStyle = 'rgba(255,244,222,.5)'; g.lineWidth = 1.2; g.stroke();
  fillCircleSimple(g, x + 4.5, fy + 13, 1.2, '#ffd166');
  // Uithangbord met brandstofdruppel en mini-pomp.
  roundRectPath(g, x - 23, y0 + h - 17, 46, 15, 4);
  g.fillStyle = 'rgba(255,250,238,.94)'; g.fill();
  g.strokeStyle = accent; g.lineWidth = 2; g.stroke();
  g.fillStyle = accent;
  roundRectPath(g, x - 12, y0 + h - 12, 6, 7, 1.5); g.fill();
  g.strokeStyle = accent; g.lineWidth = 1.4; g.beginPath();
  g.moveTo(x - 6, y0 + h - 9); g.quadraticCurveTo(x - 2, y0 + h - 9, x - 2, y0 + h - 6); g.stroke();
  g.fillStyle = '#5d6a67';
  g.font = '700 7px Fredoka, sans-serif';
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText('FUEL', x + 1, y0 + h - 9.3);
  g.textAlign = 'start'; g.textBaseline = 'alphabetic';
}

function drawFuelSign(g, p) {
  const accent = p.accent || '#2f8f7f';
  fillEllipse(g, p.x + 2, p.y + 4, 13, 7, 'rgba(16,32,28,.26)');
  fillCircleSimple(g, p.x, p.y, 7, '#4e585d');
  fillCircleSimple(g, p.x - 1, p.y - 1, 4, '#717c80');
  // Mast en reclamebord.
  g.fillStyle = '#455155';
  roundRectPath(g, p.x - 2.5, p.y - 44, 5, 45, 2); g.fill();
  roundRectPath(g, p.x - 15, p.y - 46, 30, 32, 6);
  g.fillStyle = accent; g.fill();
  g.strokeStyle = 'rgba(255,249,234,.9)'; g.lineWidth = 2; g.stroke();
  roundRectPath(g, p.x - 11, p.y - 42, 22, 24, 3);
  g.fillStyle = 'rgba(255,247,232,.16)'; g.fill();
  // Wit pomp-silhouet.
  g.fillStyle = '#fff7e8';
  roundRectPath(g, p.x - 6, p.y - 37, 8, 13, 2); g.fill();
  g.strokeStyle = '#fff7e8'; g.lineWidth = 1.6; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(p.x + 2, p.y - 32);
  g.quadraticCurveTo(p.x + 8, p.y - 31, p.x + 7, p.y - 25);
  g.stroke();
  fillCircleSimple(g, p.x - 3.8, p.y - 34, 1.6, accent);
}

export function drawProp(g, p, time = 0, night = 0) {
  switch (p.type) {
    case 'fountain': return drawFountain(g, p, time);
    case 'statue': return drawStatue(g, p);
    case 'table': return drawParasolTable(g, p);
    case 'bench': return drawBench(g, p);
    case 'flowerbed': return drawFlowerbed(g, p, time);
    case 'stall': return drawStall(g, p, time);
    case 'planter': return drawPlanter(g, p);
    case 'windmill': return drawWindmill(g, p, time);
    case 'haybale': return drawHaybale(g, p);
    case 'scarecrow': return drawScarecrow(g, p);
    case 'crate': return drawCrate(g, p);
    case 'gazebo': return drawGazebo(g, p, time);
    case 'tent': return drawTent(g, p);
    case 'campfire': return drawCampfire(g, p, time);
    case 'camper': return drawCamper(g, p);
    case 'mushrooms': return drawMushroomRing(g, p);
    case 'lighthouse': return drawLighthouse(g, p, time);
    case 'sign': return drawSign(g, p);
    case 'beachset': return drawBeachset(g, p);
    case 'cart': return drawCart(g, p);
    case 'farmstand': return drawFarmstand(g, p);
    case 'telescope': return drawTelescope(g, p);
    case 'rock': return drawRock(g, p);
    case 'bin': return drawBin(g, p);
    case 'hydrant': return drawHydrant(g, p);
    case 'barrel': return drawBarrel(g, p);
    case 'rope': return drawRopeCoil(g, p);
    case 'buoy': return drawBuoyProp(g, p);
    case 'woodpile': return drawWoodpile(g, p);
    case 'picnicbasket': return drawPicnicBasket(g, p);
    case 'fuelpump': return drawFuelpump(g, p);
    case 'fuelKiosk': return drawFuelKiosk(g, p);
    case 'fuelSign': return drawFuelSign(g, p);
    case 'lamp': return; // lamps drawn by dedicated glow pass
    default: return;
  }
}

function drawBin(g, p) {
  fillEllipse(g, p.x + 2, p.y + 5, 9, 5, 'rgba(18,36,30,.22)');
  fillCircleSimple(g, p.x, p.y, 8, '#4f7a6a');
  fillCircleSimple(g, p.x, p.y, 6, '#2f4d43');
  g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1.6; g.beginPath(); g.arc(p.x, p.y, 7.4, PI * 1.1, PI * 1.6); g.stroke();
}

function drawHydrant(g, p) {
  fillEllipse(g, p.x + 2, p.y + 4, 7, 4, 'rgba(18,36,30,.22)');
  fillCircleSimple(g, p.x, p.y, 6, '#d9534a');
  fillCircleSimple(g, p.x, p.y, 3.6, '#f06a5e');
  fillCircleSimple(g, p.x - 1, p.y - 1, 1.4, 'rgba(255,255,255,.5)');
  g.fillStyle = '#c04138';
  roundRectPath(g, p.x - 9, p.y - 2, 18, 4, 2); g.fill();
}

function drawBarrel(g, p) {
  const r = p.r || 12;
  fillEllipse(g, p.x + 2, p.y + 5, r, r * 0.66, 'rgba(18,36,30,.22)');
  fillCircleSimple(g, p.x, p.y, r, '#a87445');
  g.strokeStyle = 'rgba(70,44,22,.6)'; g.lineWidth = 2.2; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.stroke();
  fillCircleSimple(g, p.x, p.y, r * 0.74, '#c6915a');
  g.strokeStyle = '#6b6f73'; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, r * 0.52, 0, TAU); g.stroke();
  fillCircleSimple(g, p.x, p.y, r * 0.2, '#7b5638');
}

function drawRopeCoil(g, p) {
  const { x, y } = p;
  fillEllipse(g, x + 2, y + 4, 13, 9, 'rgba(18,36,30,.2)');
  for (let r = 11; r >= 4; r -= 3) {
    g.strokeStyle = r % 2 ? '#d9b271' : '#c49a5c'; g.lineWidth = 2.6;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
  }
}

function drawBuoyProp(g, p) {
  fillEllipse(g, p.x + 2, p.y + 4, 10, 6, 'rgba(18,36,30,.22)');
  fillCircleSimple(g, p.x, p.y, 9, p.color || '#f26b5b');
  fillCircleSimple(g, p.x, p.y, 5.4, '#fff4e2');
  fillCircleSimple(g, p.x, p.y, 2.5, p.color || '#f26b5b');
  fillCircleSimple(g, p.x - 3, p.y - 3, 1.6, 'rgba(255,255,255,.55)');
}

function drawWoodpile(g, p) {
  g.save();
  g.translate(p.x, p.y);
  g.rotate(p.angle || 0);
  fillEllipse(g, 3, 8, 26, 12, 'rgba(18,36,30,.22)');
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 5 - row; i++) {
      const cx = -18 + i * 9 + row * 4.5, cy = 6 - row * 8;
      fillCircleSimple(g, cx, cy, 4.6, '#b9895a');
      g.strokeStyle = 'rgba(84,54,28,.55)'; g.lineWidth = 1.4; g.beginPath(); g.arc(cx, cy, 4.6, 0, TAU); g.stroke();
      fillCircleSimple(g, cx, cy, 2.4, '#e2bd8c');
    }
  }
  g.restore();
}

function drawPicnicBasket(g, p) {
  const { x, y } = p;
  fillEllipse(g, x + 2, y + 4, 13, 8, 'rgba(18,36,30,.22)');
  roundRectPath(g, x - 11, y - 7, 22, 15, 4); g.fillStyle = '#d9a45f'; g.fill();
  g.strokeStyle = 'rgba(96,62,28,.6)'; g.lineWidth = 2; g.stroke();
  g.strokeStyle = 'rgba(96,62,28,.4)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(x - 10, y - 1); g.lineTo(x + 10, y - 1); g.moveTo(x - 10, y + 3); g.lineTo(x + 10, y + 3);
  g.moveTo(x - 3.5, y - 7); g.lineTo(x - 3.5, y + 8); g.moveTo(x + 3.5, y - 7); g.lineTo(x + 3.5, y + 8); g.stroke();
  // red gingham cloth peeking out
  roundRectPath(g, x - 12, y - 9, 24, 5, 2); g.fillStyle = '#ef7a6a'; g.fill();
  // handle
  g.strokeStyle = '#a8743e'; g.lineWidth = 2.4; g.beginPath(); g.arc(x, y - 7, 8, PI, TAU); g.stroke();
}

/* ------------------------------------------------------------------ */
/*  Trees, bushes, lamps                                               */
/* ------------------------------------------------------------------ */

export function drawTree(g, sprite, tree, time = 0, swaying = true) {
  const s = tree.scale || 1;
  const sway = swaying ? Math.sin(time * 0.9 + tree.seed) * 0.012 : 0;
  g.save();
  g.translate(tree.x, tree.y);
  g.rotate(sway);
  g.drawImage(sprite.canvas, -sprite.ax * s, -sprite.ay * s, sprite.w * s, sprite.h * s);
  g.restore();
}

export function drawLamp(g, lamp, time = 0, night = 0) {
  const { x, y } = lamp;
  const accent = lamp.variant === 'harbor' ? '#3e6f8f' : '#3c5a52';
  fillEllipse(g, x + 4, y + 5, 10, 6, 'rgba(18,36,30,.26)');
  // pole base
  fillCircleSimple(g, x, y, 5.2, accent);
  fillCircleSimple(g, x, y, 3.2, '#7b8f87');
  fillCircleSimple(g, x - 1, y - 1, 1.2, 'rgba(255,255,255,.4)');
  // arm reaching over the road/path
  roundRectPath(g, x - 3, y - 17, 6, 16, 2);
  g.fillStyle = accent; g.fill();
  fillCircleSimple(g, x, y - 19, 6.4, accent);
  // lantern
  const lit = 0.35 + night * 0.65;
  fillCircleSimple(g, x, y - 19, 4.4, `rgba(${Math.round(lerp(255, 255, lit))},${Math.round(lerp(236, 226, lit))},${Math.round(lerp(190, 120, lit))},1)`);
  g.strokeStyle = 'rgba(40,52,48,.7)'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y - 19, 4.4, 0, TAU); g.stroke();
  if (night > 0.08) {
    const rg = g.createRadialGradient(x, y - 19, 2, x, y - 19, 60);
    rg.addColorStop(0, `rgba(255,225,140,${0.5 * night})`);
    rg.addColorStop(0.45, `rgba(255,205,110,${0.2 * night})`);
    rg.addColorStop(1, 'rgba(255,200,100,0)');
    g.fillStyle = rg;
    g.beginPath(); g.arc(x, y - 19, 60, 0, TAU); g.fill();
  }
}

/* ------------------------------------------------------------------ */
/*  Boats & animals                                                    */
/* ------------------------------------------------------------------ */

export function drawBoat(g, b, time = 0) {
  g.save();
  g.translate(b.x, b.y);
  const bob = Math.sin(time * 1.2 + b.x * 0.02) * 1.2;
  // wake ripples
  g.strokeStyle = 'rgba(230,250,255,.4)'; g.lineWidth = 2;
  g.beginPath(); g.ellipse(2, 6 + bob, 38, 14, 0, 0, TAU); g.stroke();
  g.strokeStyle = 'rgba(230,250,255,.22)';
  g.beginPath(); g.ellipse(2, 6 + bob, 46, 19, 0, 0, TAU); g.stroke();
  g.rotate(b.angle + Math.sin(time * 0.8 + b.x) * 0.03);
  g.translate(0, bob);
  const L = b.type === 'row' ? 20 : (b.type === 'sail' ? 30 : 32);
  const W = b.type === 'row' ? 8.5 : 11;
  // hull
  const gr = g.createLinearGradient(0, -W, 0, W);
  gr.addColorStop(0, shadeHex(b.hull, 0.12)); gr.addColorStop(1, shadeHex(b.hull, -0.2));
  g.beginPath();
  g.moveTo(-L, -W);
  g.quadraticCurveTo(-L - 5, 0, -L, W);
  g.lineTo(L - 10, W);
  g.quadraticCurveTo(L + 6, W * 0.5, L + 8, 0);
  g.quadraticCurveTo(L + 6, -W * 0.5, L - 10, -W);
  g.closePath();
  g.fillStyle = gr; g.fill();
  g.strokeStyle = 'rgba(50,40,30,.5)'; g.lineWidth = 2; g.stroke();
  // stripe
  g.strokeStyle = b.stripe; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-L + 4, 0); g.lineTo(L + 1, 0); g.stroke();
  if (b.type === 'row') {
    // two benches + oars
    g.fillStyle = '#9a6b3f';
    roundRectPath(g, -8, -W + 2, 5, W * 2 - 4, 2); g.fill();
    roundRectPath(g, 2, -W + 2, 5, W * 2 - 4, 2); g.fill();
    g.strokeStyle = '#c99a63'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(-2, -W - 5); g.lineTo(10, W + 5); g.moveTo(-2, W + 5); g.lineTo(10, -W - 5); g.stroke();
  } else if (b.type === 'sail') {
    // mast & triangular sail (seen from above at an angle)
    fillCircleSimple(g, 2, 0, 3.4, '#8a6238');
    g.beginPath(); g.moveTo(-2, -2); g.quadraticCurveTo(-14, -22, -26, -3); g.quadraticCurveTo(-13, 2, -2, -2); g.closePath();
    g.fillStyle = '#fffaf0'; g.fill();
    g.strokeStyle = 'rgba(90,70,50,.45)'; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = b.stripe;
    g.beginPath(); g.moveTo(-10, -11); g.lineTo(-16, -8); g.lineTo(-9, -3); g.closePath(); g.fill();
    // bow cabin
    roundRectPath(g, 6, -5, 12, 10, 4); g.fillStyle = '#f5ead4'; g.fill();
    g.strokeStyle = 'rgba(80,66,44,.45)'; g.lineWidth = 1.5; g.stroke();
  } else {
    // fishing boat cabin + nets
    roundRectPath(g, -4, -W + 2.5, 15, W * 2 - 5, 4);
    g.fillStyle = '#fdf4e3'; g.fill();
    g.strokeStyle = 'rgba(80,66,44,.45)'; g.lineWidth = 1.6; g.stroke();
    roundRectPath(g, 5, -W + 4.5, 4, W * 2 - 9, 1.5); g.fillStyle = '#3a6278'; g.fill();
    fillEllipse(g, -16, 0, 8, 5.5, 'rgba(76,126,118,.65)');
    g.strokeStyle = 'rgba(230,248,240,.4)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(-22, -3); g.lineTo(-10, 3); g.moveTo(-22, 3); g.lineTo(-10, -3); g.stroke();
    fillCircleSimple(g, 22, 0, 2.4, '#ffd45c');
  }
  g.restore();
}

export function drawAnimal(g, a, time = 0) {
  const t = time + (a.phase || 0);
  if (a.type === 'duck') {
    const ang = a.phase + time * a.speed * 2;
    const x = a.cx + Math.cos(ang) * a.rx;
    const y = a.cy + Math.sin(ang) * a.ry;
    const facing = ang + (a.speed > 0 ? PI / 2 : -PI / 2);
    a.x = x; a.y = y;
    g.save();
    g.translate(x, y);
    // wake
    g.strokeStyle = 'rgba(235,252,255,.35)'; g.lineWidth = 1.6;
    g.beginPath(); g.ellipse(0, 0, 12, 6, 0, 0, TAU); g.stroke();
    g.rotate(facing);
    // body
    fillEllipse(g, 0, 0, 8.6, 5.4, a.variant === 1 ? '#fff8ea' : (a.variant === 2 ? '#f2c46a' : '#f7efe0'));
    fillEllipse(g, -1, -1, 5.4, 2.6, 'rgba(255,255,255,.5)');
    // head
    fillCircleSimple(g, 6.5, 0, 3.8, a.variant === 1 ? '#fff8ea' : (a.variant === 2 ? '#f2c46a' : '#f7efe0'));
    fillEllipse(g, 9.6, 0, 2.2, 1.4, '#f08a3c');
    fillCircleSimple(g, 7.4, -1.2, 0.7, '#3a2e28');
    // tail
    fillEllipse(g, -8.4, 0, 2.4, 1.6, 'rgba(255,255,255,.6)', 0.4);
    g.restore();
    return;
  }
  if (a.type === 'chicken') {
    const x = a.x, y = a.y;
    const peck = Math.max(0, Math.sin(time * 2.6 + a.timer * 4)) * 1.6;
    g.save();
    g.translate(x, y);
    fillEllipse(g, 2, 6, 9, 5, 'rgba(18,36,30,.22)');
    g.rotate(a.angle - PI / 2);
    // tail feathers
    fillEllipse(g, 0, 6.5, 4.2, 5.4, a.variant === 2 ? '#c99762' : '#e8dcc4');
    // body
    fillEllipse(g, 0, 0, 7.4, 8.6, a.variant === 0 ? '#fffaf0' : (a.variant === 1 ? '#c98a52' : '#f2e6ce'));
    fillEllipse(g, -2.5, -2, 3.4, 4.2, 'rgba(255,255,255,.45)');
    // wings
    fillEllipse(g, -6, 1, 2.8, 5, 'rgba(160,120,84,.45)', 0.2);
    fillEllipse(g, 6, 1, 2.8, 5, 'rgba(160,120,84,.45)', -0.2);
    // head
    const hy = -7.5 + peck;
    fillCircleSimple(g, 0, hy, 4.2, a.variant === 1 ? '#c98a52' : '#fffaf0');
    // comb & beak
    fillEllipse(g, 0, hy - 4.2, 2.2, 1.8, '#e25340');
    g.fillStyle = '#f2a03d';
    g.beginPath(); g.moveTo(-1.6, hy + 2.6); g.lineTo(1.6, hy + 2.6); g.lineTo(0, hy + 5.6); g.closePath(); g.fill();
    fillCircleSimple(g, -2, hy - 0.4, 0.75, '#3a2e28');
    fillCircleSimple(g, 2, hy - 0.4, 0.75, '#3a2e28');
    // wattle
    fillCircleSimple(g, 0, hy + 2.8, 1.2, '#e25340');
    g.restore();
    return;
  }
  // Cow & sheep (grazing, subtle head bob)
  g.save();
  g.translate(a.x, a.y);
  g.rotate(a.angle);
  const graze = Math.sin(time * 1.1 + a.phase) > 0.35 ? 0.12 : 0;
  fillEllipse(g, 2, 5, a.type === 'cow' ? 22 : 17, a.type === 'cow' ? 12 : 10, 'rgba(18,36,30,.25)');
  if (a.type === 'cow') {
    const base = '#fffaf0';
    // legs
    g.fillStyle = '#3a3532';
    for (const [lx, ly] of [[-11, -9], [8, -9], [-11, 8], [8, 8]]) {
      roundRectPath(g, lx, ly, 6, 5, 2.5); g.fill();
    }
    // body
    fillEllipse(g, -2, 0, 19, 11.5, base);
    g.strokeStyle = 'rgba(80,70,60,.35)'; g.lineWidth = 1.6;
    g.beginPath(); g.ellipse(-2, 0, 19, 11.5, 0, 0, TAU); g.stroke();
    // patches
    const patches = a.variant === 0 ? [[-8, -3, 7, 5], [4, 4, 6, 4]] : (a.variant === 1 ? [[-3, -5, 9, 5], [7, 2, 5, 5], [-12, 4, 5, 4]] : [[-10, 2, 6, 5], [2, -5, 6, 5]]);
    for (const [px, py, rx, ry] of patches) fillEllipse(g, px, py, rx, ry, '#6b4a3a');
    // head
    g.save();
    g.translate(17, 0);
    g.rotate(graze);
    fillEllipse(g, 2, 0, 8.6, 7.2, '#fffaf0');
    fillEllipse(g, 6, 0, 4.6, 4.8, '#f2b9b0');
    fillCircleSimple(g, 7.6, -1.8, 1.1, '#7a5148');
    fillCircleSimple(g, 7.6, 1.8, 1.1, '#7a5148');
    fillCircleSimple(g, 1, -3.4, 1.1, '#3a2e28');
    fillCircleSimple(g, 1, 3.4, 1.1, '#3a2e28');
    // ears & horns
    fillEllipse(g, -2, -7.6, 4, 2.2, '#f0e6d6', -0.5);
    fillEllipse(g, -2, 7.6, 4, 2.2, '#f0e6d6', 0.5);
    g.strokeStyle = '#e6d6b6'; g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-2, -5); g.quadraticCurveTo(-5, -9, -2, -11); g.moveTo(-2, 5); g.quadraticCurveTo(-5, 9, -2, 11); g.stroke();
    g.restore();
    // tail
    g.strokeStyle = '#e8ddcc'; g.lineWidth = 2.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-20, 0); g.quadraticCurveTo(-26, 2 + Math.sin(t * 2) * 3, -25, 6 + Math.sin(t * 2) * 4); g.stroke();
    fillCircleSimple(g, -25, 7 + Math.sin(t * 2) * 4, 2, '#6b4a3a');
  } else {
    // sheep
    for (const [lx, ly] of [[-8, -7], [6, -7], [-8, 6], [6, 6]]) {
      g.fillStyle = '#4a4038';
      roundRectPath(g, lx, ly, 4.6, 4.2, 2); g.fill();
    }
    // fluffy wool
    const wool = '#fffaf0';
    fillEllipse(g, -3, 0, 16, 10.5, '#e8dfcc');
    for (let i = 0; i < 7; i++) {
      const an = (i / 7) * TAU;
      fillCircleSimple(g, -3 + Math.cos(an) * 10, Math.sin(an) * 6.5, 6, wool);
    }
    fillCircleSimple(g, -4, 0, 9, wool);
    fillEllipse(g, -6, -3, 5, 3.4, 'rgba(255,255,255,.6)', -0.3);
    // dark face
    g.save();
    g.translate(13, 0);
    g.rotate(graze * 1.4);
    fillEllipse(g, 1, 0, 6.8, 5.2, '#4b4038');
    fillEllipse(g, 1, -6, 3.2, 2, '#3f352e', -0.5);
    fillEllipse(g, 1, 6, 3.2, 2, '#3f352e', 0.5);
    fillCircleSimple(g, 4, -2, 0.9, '#fff');
    fillCircleSimple(g, 4, 2, 0.9, '#fff');
    fillCircleSimple(g, 4.3, -2, 0.5, '#1e1a18');
    fillCircleSimple(g, 4.3, 2, 0.5, '#1e1a18');
    fillEllipse(g, -5, 0, 3.4, 3.8, '#fffaf0');
    g.restore();
  }
  g.restore();
}
