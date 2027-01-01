import {
  TAU, PI, clamp, lerp, mulberry32, rand, randInt, pick, rgba, roundRectPath, ellipse, fillEllipse,
  distToSegment, distToPolyline, pointInPolygon
} from './utils.js';
import { WORLD_W, WORLD_H, WORLD_SCALE } from './data.js';
import { distToPaths } from './world.js';
import { softBlob } from './sprites_helpers.js';

const S = WORLD_SCALE;
export const GROUND_SCALE = 0.5;
const sx = (v) => v * S;
const sblob = (g, x, y, rx, ry, col) => softBlob(g, sx(x), sx(y), rx * S, ry * S, col);
const fillCircleSimple = (g, x, y, r, fill) => fillEllipse(g, x, y, r, r, fill);

/* Smooth trail through points using midpoint quadratic curves */
function traceSmooth(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  if (pts.length === 2) {
    ctx.lineTo(pts[1][0], pts[1][1]);
    return;
  }
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const last = pts[pts.length - 1], prev = pts[pts.length - 2];
  ctx.quadraticCurveTo(prev[0], prev[1], last[0], last[1]);
}

function inFieldPoint(x, y, f, pad = 0) {
  return x > f.x - pad && x < f.x + f.w + pad && y > f.y - pad && y < f.y + f.h + pad;
}

/* ------------------------------------------------------------------ */
/*  Background washes                                                  */
/* ------------------------------------------------------------------ */

function drawBase(g, world) {
  const grad = g.createLinearGradient(0, 0, WORLD_W, WORLD_H);
  grad.addColorStop(0, '#8cc35e');
  grad.addColorStop(0.45, '#82ba59');
  grad.addColorStop(1, '#8fc35d');
  g.fillStyle = grad;
  g.fillRect(0, 0, WORLD_W, WORLD_H);

  // Broad landscape washes (authored in the original valley coordinates and
  // spread out with the world so the colour regions still cover the same areas)
  sblob(g, 330, 560, 650, 650, 'rgba(54,102,72,0.62)');
  sblob(g, 120, 960, 480, 420, 'rgba(63,112,76,0.42)');
  sblob(g, 1120, 990, 560, 470, 'rgba(156,205,105,0.42)');
  sblob(g, 1120, 1780, 500, 500, 'rgba(167,212,108,0.6)');
  sblob(g, 2250, 1770, 770, 560, 'rgba(104,169,95,0.38)');
  sblob(g, 2300, 960, 760, 380, 'rgba(196,213,112,0.32)');
  sblob(g, 2280, 2650, 620, 430, 'rgba(127,193,105,0.42)');
  sblob(g, 3440, 2660, 620, 460, 'rgba(142,182,128,0.45)');
  sblob(g, 3480, 690, 520, 390, 'rgba(96,166,170,0.28)');
  sblob(g, 2120, 280, 760, 290, 'rgba(198,204,106,0.38)');
  sblob(g, 1160, 300, 500, 340, 'rgba(136,176,104,0.3)');
  sblob(g, 4380, 2480, 560, 760, 'rgba(160,195,128,0.35)');
  sblob(g, 4300, 3300, 520, 300, 'rgba(238,214,158,0.3)');
  sblob(g, 2180, 3290, 980, 300, 'rgba(146,196,124,0.32)');
  sblob(g, 760, 3310, 720, 330, 'rgba(132,184,112,0.3)');

  // Uitbreiding: eigen kleurwaaiers voor de drie nieuwe kernen
  sblob(g, 1069, 400, 170, 115, 'rgba(236,220,170,0.42)');   // Heuvelkling
  sblob(g, 468, 3020, 200, 150, 'rgba(238,196,136,0.4)');     // Appeldorp
  sblob(g, 4300, 2380, 260, 360, 'rgba(224,206,170,0.42)');   // Duinstad Zonnekust
  sblob(g, 4413, 2165, 66, 100, 'rgba(122,182,110,0.5)');     // Duinpark

  // Zuidelijke uitbreiding: eigen kleurwaaiers voor de drie nieuwe streken
  sblob(g, 750, 4070, 760, 480, 'rgba(246,212,132,0.34)');   // Bollenvallei
  sblob(g, 2250, 3980, 780, 470, 'rgba(112,182,138,0.38)');  // Wilgenmeer
  sblob(g, 3800, 3990, 820, 480, 'rgba(228,204,158,0.36)');  // Zuidkaai
  sblob(g, 4580, 4370, 260, 170, 'rgba(236,212,160,0.32)');  // Vuurtorenpunt

  // Verre zuiden: Klaverweiden, Middenwoud, Zonnehaven en Groot Zuidwoud
  sblob(g, 750, 5300, 760, 760, 'rgba(236,212,140,0.3)');    // Klaverweiden
  sblob(g, 2250, 5300, 760, 760, 'rgba(74,130,86,0.4)');     // Middenwoud
  sblob(g, 3820, 5250, 900, 820, 'rgba(232,210,170,0.28)');  // Zonnehaven
  sblob(g, 2400, 6860, 2520, 760, 'rgba(58,108,74,0.44)');   // Groot Zuidwoud

  const rng = mulberry32(5511);
  for (let i = 0; i < 520; i++) {
    const x = rng() * WORLD_W, y = rng() * WORLD_H;
    const r = 60 + rng() * 190;
    const col = pick(rng, ['rgba(196,225,130,0.12)', 'rgba(68,120,75,0.10)', 'rgba(235,226,136,0.09)', 'rgba(111,165,86,0.12)']);
    softBlob(g, x, y, r, r * (0.55 + rng() * 0.4), col);
  }
}

/* ------------------------------------------------------------------ */
/*  Fields                                                             */
/* ------------------------------------------------------------------ */

function drawWheat(g, f, rng) {
  g.save();
  roundRectPath(g, f.x, f.y, f.w, f.h, f.r);
  g.clip();
  g.fillStyle = '#dcb452';
  g.fillRect(f.x, f.y, f.w, f.h);
  const gr = g.createLinearGradient(f.x, f.y, f.x, f.y + f.h);
  gr.addColorStop(0, 'rgba(255,231,144,.35)');
  gr.addColorStop(1, 'rgba(160,118,40,.22)');
  g.fillStyle = gr;
  g.fillRect(f.x, f.y, f.w, f.h);
  for (let x = f.x + 3; x < f.x + f.w; x += 8.5) {
    g.strokeStyle = 'rgba(172,128,42,.5)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(x, f.y);
    g.quadraticCurveTo(x + 4, f.y + f.h / 2, x + 1, f.y + f.h);
    g.stroke();
    g.strokeStyle = 'rgba(250,219,122,.55)';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(x + 2.5, f.y + 2);
    g.quadraticCurveTo(x + 6.5, f.y + f.h / 2, x + 3.5, f.y + f.h - 2);
    g.stroke();
  }
  // seed heads
  for (let i = 0; i < 460; i++) {
    const x = f.x + rng() * f.w, y = f.y + rng() * f.h;
    fillEllipse(g, x, y, 2.3, 1.2, 'rgba(255,229,132,.65)', 0.9 + (rng() - 0.5) * 0.4);
  }
  // small trodden path to the gate (relative to the field so it scales along)
  g.fillStyle = 'rgba(178,134,79,.68)';
  g.beginPath();
  g.moveTo(f.x, f.y + f.h * 0.40);
  g.quadraticCurveTo(f.x + f.w * 0.125, f.y + f.h * 0.438, f.x + f.w * 0.231, f.y + f.h * 0.505);
  g.quadraticCurveTo(f.x + f.w * 0.125, f.y + f.h * 0.59, f.x, f.y + f.h * 0.61);
  g.closePath();
  g.fill();
  g.restore();
  roundRectPath(g, f.x, f.y, f.w, f.h, f.r);
  g.strokeStyle = '#a3743f';
  g.lineWidth = 5;
  g.stroke();
}

function drawVeggie(g, f, rng) {
  g.save();
  roundRectPath(g, f.x, f.y, f.w, f.h, f.r);
  g.clip();
  g.fillStyle = '#b68a5c';
  g.fillRect(f.x, f.y, f.w, f.h);
  const rows = Math.max(7, Math.round((f.h / S - 30) / 34));
  const rowGap = (f.h - 30 * S) / Math.max(1, rows - 1);
  for (let i = 0; i < rows; i++) {
    const by = f.y + 15 * S + i * rowGap;
    roundRectPath(g, f.x + 12, by, f.w - 24, 14, 5);
    g.fillStyle = i % 2 ? '#936843' : '#8a603e';
    g.fill();
    g.fillStyle = 'rgba(255,220,170,.08)';
    roundRectPath(g, f.x + 12, by, f.w - 24, 4, 3);
    g.fill();
    for (let x = f.x + 28; x < f.x + f.w - 20; x += 23) {
      const kind = Math.floor((x - f.x) / 23 + i) % 4;
      const jx = x + (rng() - 0.5) * 4, jy = by + 7 + (rng() - 0.5) * 2;
      if (kind === 0) {
        fillEllipse(g, jx, jy + 1.5, 7.2, 6.4, 'rgba(40,70,35,.22)');
        fillEllipse(g, jx, jy, 7.2, 6.4, '#9fcb68');
        fillEllipse(g, jx - 2, jy - 2, 3.8, 3.2, '#c1df8b');
        g.strokeStyle = 'rgba(78,125,64,.55)'; g.lineWidth = 1;
        g.beginPath(); g.arc(jx, jy, 3.6, 0.4, 2.6); g.stroke();
      } else if (kind === 1) {
        g.strokeStyle = '#5b9a52'; g.lineWidth = 2.6; g.lineCap = 'round';
        for (const dx of [-2.5, 0, 2.5]) {
          g.beginPath(); g.moveTo(jx + dx, jy + 1); g.lineTo(jx + dx * 2.2, jy - 7); g.stroke();
        }
        g.fillStyle = '#f18b3d';
        g.beginPath(); g.moveTo(jx - 3, jy); g.lineTo(jx + 3, jy); g.lineTo(jx, jy + 7); g.closePath(); g.fill();
      } else if (kind === 2) {
        fillEllipse(g, jx, jy, 6.6, 5.2, 'rgba(40,70,35,.22)');
        fillEllipse(g, jx, jy, 6.6, 5.2, '#7fbd60');
        fillEllipse(g, jx - 1, jy - 1.5, 4, 2.8, '#b7de83');
      } else {
        fillEllipse(g, jx, jy + 1, 4.4, 4.2, '#d6495f');
        fillEllipse(g, jx - 1.2, jy - 1, 1.6, 1.3, '#ffb3bd');
        fillEllipse(g, jx + 3, jy - 3.5, 2.4, 1.5, '#70ac5a', -0.5);
      }
    }
  }
  g.restore();
  roundRectPath(g, f.x, f.y, f.w, f.h, f.r);
  g.strokeStyle = '#8f673e';
  g.lineWidth = 5;
  g.stroke();
}

function drawPasture(g, f, rng) {
  roundRectPath(g, f.x, f.y, f.w, f.h, f.r);
  g.fillStyle = '#8cc75e';
  g.fill();
  g.save();
  g.clip();
  softBlob(g, f.x + f.w * 0.4, f.y + f.h * 0.45, 130, 90, 'rgba(174,214,113,0.55)');
  // worn patch near gate
  softBlob(g, f.x + f.w * 0.367, f.y + f.h * 0.126, 70, 42, 'rgba(198,176,118,0.6)');
  for (let i = 0; i < 120; i++) {
    const x = f.x + rng() * f.w, y = f.y + rng() * f.h;
    g.strokeStyle = rng() < 0.5 ? 'rgba(183,216,106,.5)' : 'rgba(74,131,72,.35)';
    g.lineWidth = 1.7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 2, y - 4, x + (rng() - 0.5) * 4, y - 8); g.stroke();
  }
  for (let i = 0; i < 30; i++) {
    const x = f.x + 14 + rng() * (f.w - 28), y = f.y + 14 + rng() * (f.h - 28);
    if (rng() < 0.35) drawFlower(g, x, y, '#fff6df', 2.4);
    else fillEllipse(g, x, y, 2.5, 2, 'rgba(67,127,65,.35)');
  }
  g.restore();
  roundRectPath(g, f.x, f.y, f.w, f.h, f.r);
  g.strokeStyle = 'rgba(78,126,74,.5)';
  g.lineWidth = 4;
  g.stroke();
}

function drawTulips(g, f, rng) {
  // Concentric rings of tulips in the windmill garden (base grass stays visible)
  const cx = f.x + f.w * 0.485, cy = f.y + f.h * 0.512;
  const cols = ['#f26d6d', '#ffd166', '#ff9fc0', '#f7f1e4', '#e8505b', '#ffb347'];
  const rings = [
    { r: 58 * S, n: 64, c: 0 }, { r: 74 * S, n: 86, c: 1 }, { r: 90 * S, n: 104, c: 2 }
  ];
  // soft garden bed halo
  softBlob(g, cx, cy, 118 * S, 118 * S, 'rgba(120,170,96,0.5)');
  for (const ring of rings) {
    for (let i = 0; i < ring.n; i++) {
      const a = (i / ring.n) * TAU + ring.r * 0.03;
      // keep a little opening toward the farm lane south-west
      const x = cx + Math.cos(a) * ring.r + (rng() - 0.5) * 8;
      const y = cy + Math.sin(a) * ring.r * 0.94 + (rng() - 0.5) * 8;
      drawTulip(g, x, y, cols[(i + ring.c) % cols.length], 5.2 + rng() * 1.8);
    }
  }
}

function drawTulip(g, x, y, color, s = 4) {
  fillEllipse(g, x + 1.5, y + 3.5, s * 0.9, s * 0.55, 'rgba(35,65,40,.2)');
  g.strokeStyle = '#4d8d4d'; g.lineWidth = 2.2; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y + 2); g.lineTo(x, y - 3); g.stroke();
  fillEllipse(g, x - 3.5, y + 0.5, 3.4, 1.7, '#68a655', -0.6);
  fillEllipse(g, x + 3.5, y + 0.8, 3.4, 1.7, '#5b994e', 0.6);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x - s, y - 4);
  g.quadraticCurveTo(x - s * 0.9, y - 4 - s * 1.45, x - s * 0.25, y - 4 - s * 0.85);
  g.quadraticCurveTo(x, y - 4 - s * 1.55, x + s * 0.25, y - 4 - s * 0.85);
  g.quadraticCurveTo(x + s * 0.9, y - 4 - s * 1.45, x + s, y - 4);
  g.quadraticCurveTo(x, y - 1, x - s, y - 4);
  g.fill();
  fillEllipse(g, x - s * 0.25, y - 4 - s * 0.7, s * 0.35, s * 0.35, 'rgba(255,255,255,.35)');
}

function drawSunflowers(g, f, rng) {
  const grad = g.createLinearGradient(f.x, f.y, f.x + f.w, f.y + f.h);
  grad.addColorStop(0, 'rgba(130,169,84,0.4)');
  grad.addColorStop(0.5, 'rgba(214,185,86,0.22)');
  grad.addColorStop(1, 'rgba(130,170,85,0.3)');
  g.fillStyle = grad;
  roundRectPath(g, f.x - 14, f.y - 14, f.w + 28, f.h + 28, 26);
  g.fill();
  const cols = Math.ceil((f.w - 30) / 29.5);
  const rows = Math.ceil((f.h - 26) / 25.5);
  for (let row = 0; row < rows; row++) {
    const y = f.y + 14 + row * 25.5;
    for (let col = 0; col < cols; col++) {
      if (rng() < 0.08) continue;
      const x = f.x + 16 + col * 29.5 + (row % 2) * 14.7 + (rng() - 0.5) * 6;
      const yy = y + (rng() - 0.5) * 7;
      if (x > f.x + f.w - 4) continue;
      drawSunflower(g, x, yy, 5.2 + rng() * 1.6, rng);
    }
  }
}

function drawSunflower(g, x, y, s, rng) {
  g.save();
  g.translate(x, y);
  fillEllipse(g, 2.5, 3, s * 1.15, s * 0.8, 'rgba(40,62,35,.2)');
  g.strokeStyle = '#4e8a4b'; g.lineWidth = 2.4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, 3); g.lineTo(0, s * 1.1); g.stroke();
  fillEllipse(g, -s * 0.85, 2, s * 0.72, s * 0.36, '#5d9c52', -0.45);
  fillEllipse(g, s * 0.85, 2.4, s * 0.72, s * 0.36, '#4f8c4a', 0.45);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.2;
    g.save();
    g.translate(0, 0);
    g.rotate(a);
    fillEllipse(g, s * 0.78, 0, s * 0.48, s * 0.24, i % 2 ? '#ffd23e' : '#ffc22e');
    g.restore();
  }
  fillEllipse(g, 0, 0, s * 0.52, s * 0.52, '#7b4a2a');
  fillEllipse(g, -s * 0.14, -s * 0.16, s * 0.22, s * 0.2, '#a4683d');
  g.restore();
}

function drawLavender(g, f, rng) {
  const cols = ['#8d75c7', '#a48cdd', '#7b63b6', '#b5a0e8', '#9279cc'];
  for (let x = f.x + 28; x <= f.x + f.w - 24; x += 38) {
    const y0 = f.y + 22 + ((x * 7) % 17), y1 = f.y + f.h - 18 - ((x * 5) % 14);
    // row body
    roundRectPath(g, x - 11, y0, 22, y1 - y0, 11);
    g.fillStyle = '#7fa160';
    g.fill();
    roundRectPath(g, x - 7.5, y0 + 4, 15, y1 - y0 - 8, 7.5);
    g.fillStyle = 'rgba(112,92,166,.72)';
    g.fill();
    for (let y = y0 + 8; y < y1 - 6; y += 14) {
      const jx = x + (rng() - 0.5) * 12, jy = y + (rng() - 0.5) * 5;
      fillEllipse(g, jx, jy + 2, 5.4, 4.2, 'rgba(56,66,100,.2)');
      fillEllipse(g, jx, jy, 5.6, 4.8, pick(rng, cols));
      fillEllipse(g, jx - 1.4, jy - 1.6, 2.3, 1.7, 'rgba(236,224,255,.55)');
      if (rng() < 0.35) fillEllipse(g, x + (rng() - 0.5) * 18, jy + 4, 2.2, 3.6, '#6f9a60', 0.4);
    }
  }
}

function drawFields(g, world) {
  const rng = mulberry32(8181);
  for (const f of world.fields) {
    if (f.type === 'wheat') drawWheat(g, f, rng);
    else if (f.type === 'veggie') drawVeggie(g, f, rng);
    else if (f.type === 'pasture') drawPasture(g, f, rng);
    else if (f.type === 'tulips') drawTulips(g, f, rng);
    else if (f.type === 'sunflower') drawSunflowers(g, f, rng);
    else if (f.type === 'lavender') drawLavender(g, f, rng);
  }
}

/* ------------------------------------------------------------------ */
/*  Flowers, fences and small ground helpers                           */
/* ------------------------------------------------------------------ */

function drawFlower(g, x, y, color, s = 3, center = '#ffd45c') {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    fillEllipse(g, x + Math.cos(a) * s, y + Math.sin(a) * s, s * 0.85, s * 0.72, color, a);
  }
  fillEllipse(g, x, y, s * 0.62, s * 0.62, center);
}

function drawFences(g, world) {
  g.save();
  g.lineCap = 'round';
  for (const f of world.fences) {
    const dx = f.x2 - f.x1, dy = f.y2 - f.y1, len = Math.hypot(dx, dy);
    if (len < 1) continue;
    const ux = dx / len, uy = dy / len;
    // soft shadow
    g.strokeStyle = 'rgba(30,50,35,.18)';
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(f.x1 + 4, f.y1 + 5); g.lineTo(f.x2 + 4, f.y2 + 5); g.stroke();
    // lower rail
    g.strokeStyle = f.color;
    g.lineWidth = 5.2;
    g.beginPath(); g.moveTo(f.x1, f.y1); g.lineTo(f.x2, f.y2); g.stroke();
    // highlight rail
    g.strokeStyle = 'rgba(255,255,255,.35)';
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(f.x1, f.y1 - 1.6); g.lineTo(f.x2, f.y2 - 1.6); g.stroke();
    // rail gap between posts (second rail offset by a hair)
    g.strokeStyle = 'rgba(60,45,30,.12)';
    g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(f.x1, f.y1 + 1.6); g.lineTo(f.x2, f.y2 + 1.6); g.stroke();
    // posts
    const n = Math.max(2, Math.round(len / 46));
    for (let i = 0; i <= n; i++) {
      const t = i / n, px = f.x1 + dx * t, py = f.y1 + dy * t;
      fillEllipse(g, px + 2.5, py + 3, 4.8, 3.2, 'rgba(30,50,35,.25)');
      fillEllipse(g, px, py, 4.2, 4.2, 'rgba(255,255,255,.5)');
      fillEllipse(g, px, py, 3.4, 3.4, f.color);
      fillEllipse(g, px - 1, py - 1.2, 1.4, 1.1, 'rgba(255,255,255,.65)');
    }
  }
  g.restore();
}

/* ------------------------------------------------------------------ */
/*  Water                                                              */
/* ------------------------------------------------------------------ */

function drawRipple(g, cx, cy, rx, ry, color, lw = 2, dash = null) {
  g.save();
  ellipse(g, cx, cy, rx, ry);
  g.strokeStyle = color;
  g.lineWidth = lw;
  if (dash) g.setLineDash(dash);
  g.stroke();
  g.restore();
}

function drawLilyPad(g, x, y, s, withFlower, rng) {
  g.save();
  g.translate(x, y);
  g.rotate(rng() * TAU);
  g.beginPath();
  g.moveTo(0, 0);
  g.arc(0, 0, s, 0.28, TAU - 0.12);
  g.closePath();
  g.fillStyle = '#5da25a';
  g.fill();
  g.strokeStyle = 'rgba(42,96,56,.5)'; g.lineWidth = 1.2; g.stroke();
  if (withFlower) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      fillEllipse(g, Math.cos(a) * s * 0.25, Math.sin(a) * s * 0.25, s * 0.32, s * 0.2, i % 2 ? '#ffd0df' : '#ff9dbb', a);
    }
    fillEllipse(g, 0, 0, s * 0.2, s * 0.2, '#ffd45c');
  }
  g.restore();
}

function drawReeds(g, cx, cy, count, rng, color = '#3f7e4e') {
  for (let i = 0; i < count; i++) {
    const x = cx + (rng() - 0.5) * 20, y = cy + (rng() - 0.5) * 10;
    const h = 11 + rng() * 13;
    const bend = (rng() - 0.5) * 9;
    g.strokeStyle = i % 3 === 0 ? color : (i % 3 === 1 ? '#5c9960' : '#74ab6d');
    g.lineWidth = 1.8;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + bend * 0.3, y - h * 0.55, x + bend, y - h);
    g.stroke();
    if (i % 4 === 0) fillEllipse(g, x + bend, y - h - 2, 2.1, 5.4, '#8a623f', bend * 0.05);
  }
}

function drawPond(g, w, rng, opts = {}) {
  const { x, y, rx, ry } = w;
  const big = opts.big;
  // sandy / grassy rim
  softBlob(g, x, y, rx + (big ? 42 : 26), ry + (big ? 42 : 26), 'rgba(232,214,170,0.55)');
  fillEllipse(g, x, y, rx + (big ? 21 : 12), ry + (big ? 18 : 10), big ? '#ead7aa' : '#d9c596');
  fillEllipse(g, x, y, rx + (big ? 12 : 7), ry + (big ? 10 : 6), big ? '#efdfb8' : '#9c8f6a');
  // water body
  const gr = g.createRadialGradient(x - rx * 0.28, y - ry * 0.32, 8, x, y, Math.max(rx, ry) * 1.14);
  gr.addColorStop(0, '#83d5de');
  gr.addColorStop(0.45, '#51b6ce');
  gr.addColorStop(0.82, '#3695b7');
  gr.addColorStop(1, '#2a7fa2');
  ellipse(g, x, y, rx, ry);
  g.fillStyle = gr;
  g.fill();
  // bank rim & shallow band
  drawRipple(g, x, y, rx - 5, ry - 5, 'rgba(190,240,240,.28)', 5);
  drawRipple(g, x, y, rx, ry, 'rgba(31,89,112,.55)', 4);
  g.save();
  ellipse(g, x, y, rx - 8, ry - 8);
  g.clip();
  // ripples
  drawRipple(g, x - rx * 0.12, y + ry * 0.06, rx * 0.7, ry * 0.68, 'rgba(255,255,255,.16)', 2.2, [26, 18]);
  drawRipple(g, x + rx * 0.1, y - ry * 0.1, rx * 0.42, ry * 0.4, 'rgba(255,255,255,.15)', 2, [16, 14]);
  for (let i = 0; i < (big ? 34 : 12); i++) {
    const px = x + (rng() - 0.5) * rx * 1.45, py = y + (rng() - 0.5) * ry * 1.3;
    const len = (big ? 12 : 6) + rng() * (big ? 20 : 10);
    g.strokeStyle = `rgba(233,255,255,${0.12 + rng() * 0.2})`;
    g.lineWidth = 1.6;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(px - len / 2, py); g.quadraticCurveTo(px, py - 2.5, px + len / 2, py); g.stroke();
  }
  // sky reflection
  softBlob(g, x - rx * 0.35, y - ry * 0.36, rx * 0.32, ry * 0.42, 'rgba(225,250,255,0.3)');
  g.restore();
}

function drawIsland(g, isl, rng) {
  softBlob(g, isl.x, isl.y, isl.rx + 20, isl.ry + 16, 'rgba(235,218,175,0.7)');
  fillEllipse(g, isl.x, isl.y, isl.rx + 8, isl.ry + 7, '#d9c999');
  fillEllipse(g, isl.x, isl.y, isl.rx + 3, isl.ry + 3, '#9c8e69');
  fillEllipse(g, isl.x, isl.y, isl.rx, isl.ry, '#8bc75f');
  softBlob(g, isl.x - 15, isl.y - 12, 44, 35, 'rgba(190,224,126,0.55)');
  // stepping stones across the islet
  g.strokeStyle = 'rgba(232,213,164,.8)';
  g.lineWidth = 3.5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(isl.x - 44, isl.y + 20); g.quadraticCurveTo(isl.x - 8, isl.y + 36, isl.x + 30, isl.y + 22); g.stroke();
  for (let i = 0; i < 48; i++) {
    const a = rng() * TAU, rr = Math.sqrt(rng()) * 0.83;
    const x = isl.x + Math.cos(a) * isl.rx * rr, y = isl.y + Math.sin(a) * isl.ry * rr;
    if (rng() < 0.35) drawFlower(g, x, y, pick(rng, ['#ffd0de', '#fff1f5', '#ffd166']), 2.3);
    else {
      g.strokeStyle = rng() < 0.5 ? 'rgba(66,130,66,.45)' : 'rgba(190,224,128,.65)';
      g.lineWidth = 1.5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rng() - 0.5) * 4, y - 6); g.stroke();
    }
  }
}

function drawBridge(g, r) {
  g.save();
  // shadow on the water
  g.fillStyle = 'rgba(18,55,70,.28)';
  roundRectPath(g, r.x + 5, r.y + 8, r.w, r.h, 5);
  g.fill();
  // base beams
  g.fillStyle = '#8f633c';
  roundRectPath(g, r.x - 4, r.y - 3, r.w + 8, r.h + 6, 6);
  g.fill();
  // deck planks
  g.save();
  roundRectPath(g, r.x, r.y, r.w, r.h, 3);
  g.clip();
  g.fillStyle = '#cf9f65';
  g.fillRect(r.x, r.y, r.w, r.h);
  for (let x = r.x; x < r.x + r.w; x += 13) {
    g.fillStyle = (Math.floor(x / 13) % 2) ? '#d8aa70' : '#c7965c';
    g.fillRect(x, r.y, 12, r.h);
    g.fillStyle = 'rgba(86,54,30,.32)';
    g.fillRect(x + 12, r.y, 1.6, r.h);
  }
  g.strokeStyle = 'rgba(255,235,200,.2)';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(r.x, r.y + 5); g.lineTo(r.x + r.w, r.y + 5); g.stroke();
  g.restore();
  // railings
  for (const ry of [r.y + 1, r.y + r.h - 5]) {
    g.fillStyle = '#7f5636';
    roundRectPath(g, r.x - 3, ry - 2, r.w + 6, 6, 3);
    g.fill();
    g.fillStyle = 'rgba(255,224,177,.4)';
    roundRectPath(g, r.x - 1, ry - 1.5, r.w + 2, 2, 1);
    g.fill();
  }
  for (let x = r.x + 8; x < r.x + r.w; x += 44) {
    for (const py of [r.y + 2, r.y + r.h - 2]) {
      fillEllipse(g, x + 2, py + 2, 4.6, 3.2, 'rgba(25,35,30,.25)');
      fillEllipse(g, x, py, 4, 4, '#b58757');
      fillEllipse(g, x - 1, py - 1, 1.4, 1.2, 'rgba(255,235,200,.65)');
    }
  }
  g.restore();
}

function drawPier(g, x, y, w, h, horizontal, rng, opts = {}) {
  g.save();
  g.fillStyle = 'rgba(16,52,62,.3)';
  roundRectPath(g, x + 5, y + 8, w, h, 4);
  g.fill();
  if (horizontal) {
    g.fillStyle = '#8b613c';
    roundRectPath(g, x - 4, y - 3, w + 8, h + 6, 5); g.fill();
    g.save();
    roundRectPath(g, x, y, w, h, 3); g.clip();
    g.fillStyle = '#c99a63'; g.fillRect(x, y, w, h);
    for (let px = x; px < x + w; px += 14) {
      g.fillStyle = Math.floor(px / 14) % 2 ? '#d2a46d' : '#c3935b';
      g.fillRect(px, y, 13, h);
      g.fillStyle = 'rgba(70,45,25,.35)'; g.fillRect(px + 13, y, 1.5, h);
    }
    g.strokeStyle = 'rgba(255,235,200,.2)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, y + 5); g.lineTo(x + w, y + 5); g.stroke();
    g.restore();
    for (const ry of [y + 1, y + h - 5]) {
      g.fillStyle = '#7f5636';
      roundRectPath(g, x - 2, ry - 2, w + 4, 6, 3); g.fill();
      g.fillStyle = 'rgba(255,224,177,.35)';
      roundRectPath(g, x, ry - 1.5, w, 2, 1); g.fill();
    }
    for (let px = x + 10; px < x + w; px += 54) {
      for (const py of [y + 2, y + h - 2]) {
        fillEllipse(g, px, py, 4.4, 4.4, '#a87b4d');
        fillEllipse(g, px - 1, py - 1, 1.5, 1.3, 'rgba(255,235,200,.6)');
      }
      // rope gap between posts
      g.strokeStyle = 'rgba(92,62,38,.55)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(px + 4, y + 2); g.quadraticCurveTo(px + 29, y + 5, px + 50, y + 2); g.stroke();
      g.beginPath(); g.moveTo(px + 4, y + h - 2); g.quadraticCurveTo(px + 29, y + h - 5, px + 50, y + h - 2); g.stroke();
    }
  } else {
    g.fillStyle = '#8b613c';
    roundRectPath(g, x - 3, y - 4, w + 6, h + 8, 5); g.fill();
    g.save();
    roundRectPath(g, x, y, w, h, 3); g.clip();
    g.fillStyle = '#c99a63'; g.fillRect(x, y, w, h);
    for (let py = y; py < y + h; py += 14) {
      g.fillStyle = Math.floor(py / 14) % 2 ? '#d2a46d' : '#c3935b';
      g.fillRect(x, py, w, 13);
      g.fillStyle = 'rgba(70,45,25,.35)'; g.fillRect(x, py + 13, w, 1.5);
    }
    g.restore();
    for (const rx of [x + 1, x + w - 5]) {
      g.fillStyle = '#7f5636';
      roundRectPath(g, rx - 2, y - 2, 6, h + 4, 3); g.fill();
    }
    for (let py = y + 10; py < y + h; py += 46) {
      for (const px of [x + 2, x + w - 2]) {
        fillEllipse(g, px, py, 4.4, 4.4, '#a87b4d');
        fillEllipse(g, px - 1, py - 1, 1.5, 1.3, 'rgba(255,235,200,.6)');
      }
    }
  }
  if (opts.bollard) {
    fillEllipse(g, x + w - 8, y + 8, 5, 5, '#4d3b2e');
    fillEllipse(g, x + w - 9, y + 7, 2, 1.6, 'rgba(255,255,255,.35)');
  }
  g.restore();
}

function drawWater(g, world, rng) {
  const pierById = (id) => world.piers.find((p) => p.id === id);
  const forestDock = pierById('forestdock');
  const lakePier = pierById('lakepier');
  const harborPier = pierById('harborpier');

  // ---- Park pond and its island/bridge ----
  for (const w of world.water) {
    if (w.kind === 'ellipse' && w.park) {
      drawPond(g, w, rng, { big: false });
      g.save();
      ellipse(g, w.x, w.y, w.rx - 8, w.ry - 8); g.clip();
      const br = w.bridge;
      for (let i = 0; i < 36; i++) {
        const a = rng() * TAU, rr = 0.5 + rng() * 0.42;
        const px = w.x + Math.cos(a) * w.rx * rr, py = w.y + Math.sin(a) * w.ry * rr;
        if (br && px > br.x - 26 && px < br.x + br.w + 26 && py > br.y - 16 && py < br.y + br.h + 16) continue;
        drawLilyPad(g, px, py, 5 + rng() * 4.5, rng() < 0.25, rng);
      }
      g.restore();
      drawIsland(g, w.island, rng);
      drawBridge(g, w.bridge);
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * TAU + 0.2;
        const px = w.x + Math.cos(a) * (w.rx + 1), py = w.y + Math.sin(a) * (w.ry + 1);
        if (br && px > br.x - 18 && px < br.x + br.w + 18 && py > br.y - 12 && py < br.y + br.h + 12) continue;
        drawReeds(g, px, py, 4, rng);
      }
    }
  }
  // ---- Remaining ellipse water ----
  for (const w of world.water) {
    if (w.kind !== 'ellipse' || w.park) continue;
    const big = !!w.lake;
    drawPond(g, w, rng, { big });
    g.save();
    if (!w.lake) { ellipse(g, w.x, w.y, w.rx - 8, w.ry - 8); g.clip(); }
    else { ellipse(g, w.x, w.y, w.rx - 12, w.ry - 12); g.clip(); }
    const pads = w.id === 'townpond' ? 9 : (w.id === 'forestlake' ? 20 : 40);
    for (let i = 0; i < pads; i++) {
      const a = rng() * TAU, rr = 0.35 + rng() * 0.55;
      const px = w.x + Math.cos(a) * w.rx * rr, py = w.y + Math.sin(a) * w.ry * rr;
      if (w.id === 'forestlake' && forestDock && px > forestDock.x - 24 && px < forestDock.x + forestDock.w + 20 && py < forestDock.y + forestDock.h + 20) continue;
      if (w.id === 'lake' && lakePier && px > lakePier.x - 20 && px < lakePier.x + lakePier.w + 20 && Math.abs(py - (lakePier.y + lakePier.h / 2)) < 46) continue;
      drawLilyPad(g, px, py, 5 + rng() * (big ? 5.5 : 4), rng() < 0.22, rng);
    }
    g.restore();
    // reeds along the bank
    const clumps = big ? 44 : (w.id === 'townpond' ? 9 : 24);
    for (let i = 0; i < clumps; i++) {
      const a = (i / clumps) * TAU + rng() * 0.2;
      const px = w.x + Math.cos(a) * (w.rx + 2), py = w.y + Math.sin(a) * (w.ry + 2);
      if (w.id === 'forestlake' && forestDock && Math.abs(px - (forestDock.x + forestDock.w / 2)) < 34 && py > forestDock.y + forestDock.h - 40) continue;
      if (w.id === 'lake' && lakePier && Math.abs(py - (lakePier.y + lakePier.h / 2)) < 40 && px < lakePier.x + 50) continue;
      drawReeds(g, px, py, 4 + (rng() < 0.3 ? 2 : 0), rng);
    }
  }
  // ---- Forest dock & lake pier ----
  drawPier(g, forestDock.x, forestDock.y, forestDock.w, forestDock.h, false, rng);
  drawPier(g, lakePier.x, lakePier.y, lakePier.w, lakePier.h, true, rng, { bollard: true });

  // ---- Harbor basin ----
  const basin = world.water.find((w) => w.id === 'harborbasin');
  {
    g.save();
    roundRectPath(g, basin.x - 3, basin.y - 3, basin.w + 6, basin.h + 6, basin.r + 3);
    g.fillStyle = 'rgba(30,74,92,.35)'; g.fill();
    roundRectPath(g, basin.x, basin.y, basin.w, basin.h, basin.r);
    const gr = g.createLinearGradient(basin.x, basin.y, basin.x + basin.w, basin.y + basin.h);
    gr.addColorStop(0, '#56b6ce'); gr.addColorStop(0.5, '#3997b8'); gr.addColorStop(1, '#2a7fa2');
    g.fillStyle = gr; g.fill();
    g.save();
    roundRectPath(g, basin.x, basin.y, basin.w, basin.h, basin.r); g.clip();
    const waveRows = Math.ceil(basin.h / 44);
    for (let i = 0; i < waveRows; i++) {
      const yy = basin.y + 24 + i * 44;
      g.strokeStyle = `rgba(228,252,255,${0.12 + (i % 3) * 0.035})`;
      g.lineWidth = 2.2; g.lineCap = 'round';
      g.beginPath();
      for (let x = basin.x - 10; x <= basin.x + basin.w + 10; x += 18) {
        const y = yy + Math.sin(x * 0.06 + i * 1.7) * 4;
        if (x === basin.x - 10) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    // reflections of quay lights
    for (let i = 0; i < 38; i++) {
      fillEllipse(g, basin.x + basin.w * (0.12 + rng() * 0.68), basin.y + basin.h * (0.12 + rng() * 0.72), 12 + rng() * 16, 2.2, 'rgba(230,250,255,.18)', 0);
    }
    g.restore();
    roundRectPath(g, basin.x, basin.y, basin.w, basin.h, basin.r);
    g.strokeStyle = 'rgba(22,74,98,.6)'; g.lineWidth = 4; g.stroke();
    g.restore();
    // small buoys
    for (const [bx, by, col] of [[3420 * S, 864 * S, '#f26b5b'], [3610 * S, 950 * S, '#ffd166'], [3600 * S, 1170 * S, '#f26b5b']]) {
      drawReeds(g, bx, by + 2, 0, rng);
      fillEllipse(g, bx, by, 7, 5, 'rgba(20,55,70,.25)');
      fillEllipse(g, bx, by, 5.5, 5.5, col);
      fillEllipse(g, bx - 1.5, by - 1.5, 1.8, 1.5, 'rgba(255,255,255,.55)');
    }
  }
  // ---- Ocean on the east and south coast ----
  const ocean = world.water.find((w) => w.kind === 'poly');
  if (ocean) {
    // The final corner points close the ocean off the right and bottom edges.
    const shoreCount = ocean.shoreCount ?? (ocean.pts.length - 2);
    const shorePts = ocean.pts.slice(0, shoreCount);
    const traceShore = () => {
      g.beginPath();
      g.moveTo(ocean.pts[0][0], ocean.pts[0][1]);
      for (let i = 1; i < shoreCount; i++) g.lineTo(ocean.pts[i][0], ocean.pts[i][1]);
    };
    const coastXAt = (yy) => {
      for (let i = 0; i < shorePts.length - 1; i++) {
        const a = shorePts[i], b = shorePts[i + 1];
        if (a[0] < 4600 * S) continue;
        if ((yy >= a[1] && yy <= b[1]) || (yy >= b[1] && yy <= a[1])) {
          const t = (yy - a[1]) / ((b[1] - a[1]) || 1);
          return a[0] + (b[0] - a[0]) * t;
        }
      }
      return null;
    };
    // Brede stadsstranden langs de promenade van Zonnehaven.
    g.save();
    g.fillStyle = '#ecdbb2';
    g.beginPath();
    g.moveTo(4600 * S, 4410 * S);
    for (let i = 0; i <= 56; i++) {
      const yy = lerp(4410, 6140, i / 56) * S;
      const cx = coastXAt(yy);
      if (cx !== null) g.lineTo(cx, yy);
    }
    g.lineTo(4600 * S, 6140 * S);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(206,177,130,.35)';
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(4600 * S, 4410 * S); g.lineTo(4600 * S, 6140 * S); g.stroke();
    g.restore();
    // beach strip following the whole shoreline
    g.save();
    g.lineJoin = 'round'; g.lineCap = 'round';
    traceShore();
    g.strokeStyle = 'rgba(235,219,180,.55)'; g.lineWidth = 62; g.stroke();
    g.strokeStyle = '#ecdbb2'; g.lineWidth = 46; g.stroke();
    g.restore();
    g.save();
    g.beginPath();
    g.moveTo(ocean.pts[0][0], ocean.pts[0][1]);
    for (let i = 1; i < ocean.pts.length; i++) g.lineTo(ocean.pts[i][0], ocean.pts[i][1]);
    g.closePath();
    const og = g.createLinearGradient(3900 * S, 0, 4750 * S, WORLD_H * 0.72);
    og.addColorStop(0, '#5bb8d0'); og.addColorStop(0.45, '#3e9dbf'); og.addColorStop(1, '#287fa4');
    g.fillStyle = og; g.fill();
    g.clip();
    const xs = ocean.pts.map((p) => p[0]), ys = ocean.pts.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    for (let i = 0; i < 760; i++) {
      const x = lerp(minX, maxX, rng()), y = lerp(minY, maxY, rng());
      if (!pointInPolygon(x, y, ocean.pts)) continue;
      const len = 18 + rng() * 44;
      g.strokeStyle = `rgba(232,252,255,${0.12 + rng() * 0.22})`;
      g.lineWidth = 2;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len / 2, y - 3, x + len, y); g.stroke();
    }
    g.restore();
    // foam at the shoreline
    g.save();
    traceShore();
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 5; g.lineCap = 'round'; g.stroke();
    g.strokeStyle = 'rgba(220,250,250,.32)'; g.lineWidth = 12; g.stroke();
    g.restore();
    // scattered shells on the beach
    for (let i = 0; i < 140; i++) {
      const t = 0.03 + rng() * 0.94;
      const seg = Math.min(shoreCount - 2, Math.floor(t * (shoreCount - 1)));
      const u = t * (shoreCount - 1) - seg;
      const ax = ocean.pts[seg][0], ay = ocean.pts[seg][1];
      const bx = ocean.pts[seg + 1][0], by = ocean.pts[seg + 1][1];
      const sl = Math.hypot(bx - ax, by - ay) || 1;
      // Landzijde ligt links van de kustrichting (van noord naar zuid, dan westwaarts).
      const nx = -(by - ay) / sl, ny = (bx - ax) / sl;
      const off = 12 + rng() * 18;
      const px = lerp(ax, bx, u) + nx * off + (rng() - 0.5) * 8;
      const py = lerp(ay, by, u) + ny * off + (rng() - 0.5) * 8;
      fillEllipse(g, px, py, 2.6, 1.7, pick(rng, ['#fff3e2', '#f7d9c4', '#fff8ea']), rng() * 2);
      fillEllipse(g, px, py, 1, 0.7, 'rgba(190,148,110,.12)');
    }
  }
  // ---- Harbor pier ----
  drawPier(g, harborPier.x, harborPier.y, harborPier.w, harborPier.h, true, rng, { bollard: true });
  // bollards on the quay edge
  for (const by of [890 * S, 938 * S, 1058 * S, 1102 * S, 1150 * S, 1198 * S]) {
    const bx = harborPier.x + 32;
    fillEllipse(g, bx + 2, by + 3, 6, 4, 'rgba(25,35,40,.3)');
    fillEllipse(g, bx, by, 6, 6, '#3f4348');
    fillEllipse(g, bx - 1.5, by - 1.5, 2.2, 1.8, 'rgba(255,255,255,.35)');
    fillEllipse(g, bx, by, 3.3, 3.3, '#5c6268');
  }
}

/* ------------------------------------------------------------------ */
/*  Paths and yards                                                    */
/* ------------------------------------------------------------------ */

function drawPaths(g, world, rng) {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';

  // soft yard clearings first (scaled with the farm/camp anchors)
  sblob(g, 2418, 955, 160, 82, 'rgba(226,196,141,0.88)');
  fillEllipse(g, sx(2418), sx(956), 122 * S, 54 * S, '#e1c38c');
  sblob(g, 1838, 942, 116, 66, 'rgba(226,196,141,0.82)');
  fillEllipse(g, sx(1838), sx(944), 84 * S, 42 * S, '#e1c38c');
  sblob(g, 2120, 306, 230, 175, 'rgba(204,182,122,0.64)');
  fillEllipse(g, sx(2120), sx(306), 172 * S, 118 * S, 'rgba(222,205,154,0.58)');
  sblob(g, 2100, 300, 110, 80, 'rgba(230,216,168,0.55)');

  for (const p of world.paths) {
    if (p.driveway) {
      traceSmooth(g, p.pts);
      g.strokeStyle = 'rgba(88,82,72,.3)'; g.lineWidth = p.w + 8; g.stroke();
      traceSmooth(g, p.pts);
      g.strokeStyle = '#b7b0a2'; g.lineWidth = p.w; g.stroke();
      traceSmooth(g, p.pts);
      g.strokeStyle = 'rgba(236,232,220,.35)'; g.lineWidth = p.w * 0.45; g.stroke();
      // betonvoegen
      for (let i = 0; i < p.pts.length - 1; i++) {
        const a = p.pts[i], b = p.pts[i + 1];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const n = Math.max(1, Math.floor(len / 46));
        const ux = (b[0] - a[0]) / (len || 1), uy = (b[1] - a[1]) / (len || 1);
        g.strokeStyle = 'rgba(88,82,72,.28)';
        g.lineWidth = 1.4;
        for (let k = 1; k < n; k++) {
          const cx = a[0] + ux * (k * len / n), cy = a[1] + uy * (k * len / n);
          g.beginPath();
          g.moveTo(cx - uy * p.w * 0.46, cy + ux * p.w * 0.46);
          g.lineTo(cx + uy * p.w * 0.46, cy - ux * p.w * 0.46);
          g.stroke();
        }
      }
    } else if (p.stone) {
      traceSmooth(g, p.pts);
      g.strokeStyle = 'rgba(92,88,78,.3)'; g.lineWidth = p.w + 8; g.stroke();
      traceSmooth(g, p.pts);
      g.strokeStyle = '#cfc6b5'; g.lineWidth = p.w + 2; g.stroke();
      traceSmooth(g, p.pts);
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = p.w * 0.36; g.stroke();
    } else if (p.gravel) {
      traceSmooth(g, p.pts);
      g.strokeStyle = 'rgba(112,94,72,.28)'; g.lineWidth = p.w + 8; g.stroke();
      traceSmooth(g, p.pts);
      g.strokeStyle = '#d4c4a6'; g.lineWidth = p.w; g.stroke();
      traceSmooth(g, p.pts);
      g.strokeStyle = 'rgba(255,248,232,.22)'; g.lineWidth = p.w * 0.32; g.stroke();
    } else {
      traceSmooth(g, p.pts);
      g.strokeStyle = 'rgba(112,86,56,.28)'; g.lineWidth = p.w + 8; g.stroke();
      traceSmooth(g, p.pts);
      g.strokeStyle = '#c9a773'; g.lineWidth = p.w + 2; g.stroke();
      traceSmooth(g, p.pts);
      g.strokeStyle = '#e2c692'; g.lineWidth = p.w; g.stroke();
      traceSmooth(g, p.pts);
      g.strokeStyle = 'rgba(250,233,197,.34)'; g.lineWidth = p.w * 0.38; g.stroke();
    }
  }
  // pebbles & worn patches on paths
  for (const p of world.paths) {
    for (let i = 0; i < p.pts.length - 1; i++) {
      const a = p.pts[i], b = p.pts[i + 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(1, Math.floor(len / 32));
      for (let k = 0; k < n; k++) {
        const t = (k + rng()) / n;
        const x = lerp(a[0], b[0], t) + (rng() - 0.5) * p.w * 0.72;
        const y = lerp(a[1], b[1], t) + (rng() - 0.5) * p.w * 0.72;
        if (rng() < 0.55) {
          fillEllipse(g, x, y, 1.3 + rng() * 2.1, 1 + rng() * 1.3, p.stone ? 'rgba(120,112,98,.25)' : 'rgba(120,91,58,.24)', rng() * TAU);
        } else {
          softBlob(g, x, y, 12 + rng() * 10, 7 + rng() * 5, p.stone ? 'rgba(255,250,240,.2)' : 'rgba(244,222,182,.28)');
        }
      }
    }
  }
  g.restore();
}

/* ------------------------------------------------------------------ */
/*  Roads                                                              */
/* ------------------------------------------------------------------ */

function roadPoint(r, s, off = 0) {
  return [r.a[0] + r.ux * s - r.uy * off, r.a[1] + r.uy * s + r.ux * off];
}

function roadLine(g, r, s0, s1, off) {
  const p0 = roadPoint(r, s0, off), p1 = roadPoint(r, s1, off);
  g.beginPath();
  g.moveTo(p0[0], p0[1]);
  g.lineTo(p1[0], p1[1]);
  g.stroke();
}

function drawCrosswalk(g, cx, cy, horizontal, w = 116) {
  g.save();
  g.fillStyle = 'rgba(246,240,226,.86)';
  for (let i = 0; i < 5; i++) {
    if (horizontal) {
      roundRectPath(g, cx - 36 + i * 15.5, cy - (w / 2 - 12), 9.5, w - 24, 2.2);
      g.fill();
    } else {
      roundRectPath(g, cx - (w / 2 - 12), cy - 36 + i * 15.5, w - 24, 9.5, 2.2);
      g.fill();
    }
  }
  g.restore();
}

function drawRoadArrow(g, x, y, angle) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.fillStyle = 'rgba(245,238,219,.55)';
  g.beginPath();
  g.moveTo(15, 0); g.lineTo(1, -8); g.lineTo(1, -3); g.lineTo(-15, -3);
  g.lineTo(-15, 3); g.lineTo(1, 3); g.lineTo(1, 8); g.closePath();
  g.fill();
  g.restore();
}

function drawRoads(g, world, rng) {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';

  const strokeRoad = (r, width, style) => {
    g.strokeStyle = style;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(r.a[0], r.a[1]);
    g.lineTo(r.b[0], r.b[1]);
    g.stroke();
  };

  // Layer the network instead of painting complete roads one after another:
  // outer rims first (narrowest first, so a wider road wins at junctions),
  // then gravel shoulders, then paved sidewalks, and finally all asphalt.
  // This keeps round road ends from poking through a crossing sidewalk.
  const byWidth = [...world.roads].sort((a, b) => a.w - b.w);
  for (const r of byWidth) {
    strokeRoad(r, r.w + (r.sidewalk ? 38 : 32), r.sidewalk ? '#ad9f8c' : '#9f8f6f');
  }
  for (const r of world.roads) {
    if (!r.sidewalk) strokeRoad(r, r.w + 24, '#cdbc96');
  }
  for (const r of world.roads) {
    if (r.sidewalk) strokeRoad(r, r.w + 30, '#d9d1c2');
  }
  for (const r of world.roads) {
    strokeRoad(r, r.w, '#59616b');
  }
  // Sidewalk paver joints
  g.save();
  g.setLineDash([21, 4]);
  g.lineWidth = 12;
  for (const r of world.roads) {
    if (!r.sidewalk) continue;
    g.strokeStyle = 'rgba(105,93,78,.25)';
    const s0 = Math.max(8, (r.trimA || 0) - 12), s1 = Math.min(r.len - 8, r.len - (r.trimB || 0) + 12);
    roadLine(g, r, s0, s1, r.w / 2 + 8.5);
    roadLine(g, r, s0, s1, -(r.w / 2 + 8.5));
  }
  g.restore();

  // Subtle asphalt mottling
  for (const r of world.roads) {
    const s0 = (r.trimA || 0) + 30, s1 = r.len - (r.trimB || 0) - 30;
    const n = Math.floor((s1 - s0) / 42);
    for (let i = 0; i < n; i++) {
      const s = s0 + rng() * (s1 - s0);
      const off = (rng() - 0.5) * (r.w - 26);
      const [x, y] = roadPoint(r, s, off);
      const dark = rng() < 0.55;
      fillEllipse(g, x, y, 6 + rng() * 14, 2.5 + rng() * 3.5, dark ? 'rgba(34,42,52,.12)' : 'rgba(235,240,244,.055)', rng() * TAU);
    }
  }

  // Lane edge lines and dashed centre lines
  for (const r of world.roads) {
    const s0 = (r.trimA || 0) + 4, s1 = r.len - (r.trimB || 0) - 4;
    if (s1 - s0 < 30) continue;
    g.strokeStyle = 'rgba(246,240,222,.52)';
    g.lineWidth = 2.3;
    g.setLineDash([]);
    roadLine(g, r, s0, s1, r.w / 2 - 8);
    roadLine(g, r, s0, s1, -(r.w / 2 - 8));
    g.strokeStyle = 'rgba(250,233,188,.9)';
    g.lineWidth = 3.8;
    g.setLineDash([23, 21]);
    g.lineCap = 'butt';
    roadLine(g, r, s0, s1, 0);
    g.setLineDash([]);
    g.lineCap = 'round';
  }

  // Patched asphalt rectangles: anchors scale, patch size stays local.
  for (const [x, y, w, h, rot] of [[880, 1300, 36, 22, 0.02], [2020, 1300, 44, 20, -0.01], [2790, 1300, 34, 18, 0.015], [1500, 1960, 26, 40, 0.01], [2280, 2200, 42, 22, -0.01]]) {
    g.save();
    g.translate(sx(x), sx(y)); g.rotate(rot);
    roundRectPath(g, -w / 2, -h / 2, w, h, 4);
    g.fillStyle = 'rgba(40,47,56,.28)'; g.fill();
    g.strokeStyle = 'rgba(88,97,107,.7)'; g.lineWidth = 1.5; g.stroke();
    g.restore();
  }

  // Lane arrows: the road itself is longer, so arrows are spread along the
  // scaled lanes while their lateral offset (24 px) keeps the authored lane width.
  const lx = (v, off = 0) => sx(v) + off;
  drawRoadArrow(g, lx(1760), sx(1300) + 24, 0);
  drawRoadArrow(g, lx(2460), sx(1300) + 24, 0);
  drawRoadArrow(g, lx(2080), sx(1300) - 24, PI);
  drawRoadArrow(g, lx(2730), sx(1300) - 24, PI);
  drawRoadArrow(g, sx(1500) + 24, lx(1000), -PI / 2);
  drawRoadArrow(g, sx(1500) + 24, lx(760), -PI / 2);
  drawRoadArrow(g, sx(1500) - 24, lx(790), PI / 2);
  drawRoadArrow(g, sx(1500) - 24, lx(1080), PI / 2);
  drawRoadArrow(g, lx(2040), sx(600) + 24, 0);
  drawRoadArrow(g, lx(2460), sx(600) + 24, 0);
  drawRoadArrow(g, lx(2250), sx(600) - 24, PI);
  drawRoadArrow(g, lx(2730), sx(600) - 24, PI);
  drawRoadArrow(g, sx(3000) - 24, lx(820), PI / 2);
  drawRoadArrow(g, sx(3000) - 24, lx(1120), PI / 2);
  drawRoadArrow(g, sx(3000) + 24, lx(900), -PI / 2);
  drawRoadArrow(g, sx(3700) - 24, lx(780), PI / 2);
  drawRoadArrow(g, sx(3700) - 24, lx(1080), PI / 2);
  drawRoadArrow(g, lx(3370), sx(1300) - 24, PI);
  drawRoadArrow(g, sx(1500) - 24, lx(1620), PI / 2);
  drawRoadArrow(g, sx(1500) - 24, lx(1950), PI / 2);
  drawRoadArrow(g, lx(2200), sx(2200) + 24, PI);
  drawRoadArrow(g, sx(3000) + 24, lx(1650), PI / 2);
  drawRoadArrow(g, lx(950), sx(2200) + 24, PI);
  drawRoadArrow(g, sx(700) + 24, lx(1750), -PI / 2);

  // Zebra crossings at the main junctions (local offsets around the scaled junction)
  drawCrosswalk(g, sx(1500) - 118, sx(1300), true);
  drawCrosswalk(g, sx(1500) + 118, sx(1300), true);
  drawCrosswalk(g, sx(1500), sx(1300) - 118, false);
  drawCrosswalk(g, sx(1500), sx(1300) + 118, false);
  drawCrosswalk(g, sx(3000) - 92, sx(1300), true);
  drawCrosswalk(g, sx(3000), sx(1300) - 118, false);
  drawCrosswalk(g, sx(3000), sx(1300) + 118, false);
  drawCrosswalk(g, sx(3000) + 92, sx(1300), true);

  // Stop bars
  g.fillStyle = 'rgba(246,240,226,.68)';
  g.fillRect(sx(1500) - 178, sx(1300) + 2, 6, 52);
  g.fillRect(sx(1500) + 28, sx(1300) + 2, 6, 52);
  g.fillRect(sx(1500) - 48, sx(1300) - 180, 96, 5.5);
  g.fillRect(sx(1500) - 48, sx(1300) + 200, 96, 5.5);
  g.fillRect(sx(3000) - 152, sx(1300) - 50, 6, 48);
  g.fillRect(sx(3000) - 48, sx(1300) - 50, 6, 48);
  g.fillRect(sx(3000) - 48, sx(1300) - 180, 96, 5.5);
  g.fillRect(sx(3000) - 48, sx(1300) + 200, 96, 5.5);
  g.fillRect(sx(3000) + 130, sx(1300) - 50, 6, 48);

  // Manhole covers
  for (const [x, y] of [[sx(1130), sx(1300) + 38], [sx(1810), sx(1300) - 38], [sx(2600), sx(1300) + 38], [sx(1500) - 40, sx(1760)], [sx(1500) + 38, sx(860)], [sx(700) - 10, sx(1900)], [sx(3078), sx(1300) + 36]]) {
    fillEllipse(g, x, y, 8, 6.2, 'rgba(38,45,52,.55)');
    fillEllipse(g, x - 0.5, y - 0.5, 6.2, 4.8, '#4a535d');
    g.strokeStyle = 'rgba(180,188,194,.25)'; g.lineWidth = 1.2;
    ellipse(g, x - 0.5, y - 0.5, 4.2, 3.1); g.stroke();
  }
  g.restore();
}

/* ------------------------------------------------------------------ */
/*  Paved areas                                                        */
/* ------------------------------------------------------------------ */

const PLAZA_MOTIF_PALETTES = {
  sun: ['#c98548', '#3d8a8b', '#f6e8c8'], peak: ['#6f8290', '#4d6474', '#f4ead6'],
  apple: ['#c85f4b', '#5f8a52', '#f7e6c4'], crown: ['#d6a23d', '#3e7f92', '#fff0c8'],
  shell: ['#4f9aad', '#e8d8b8', '#fff4de'], tulip: ['#d56a86', '#6f9a5e', '#ffe7ef'],
  willow: ['#5f8e6c', '#3f7a7a', '#e8e2c2'], fish: ['#3f8d9c', '#d27b52', '#f2e7ce'],
  compass: ['#3f8f8c', '#d6a23d', '#f7ecd0'], flower: ['#d98aa8', '#e0b24a', '#fbe9d2'],
  wave: ['#4c9db5', '#e6c06a', '#f1ead6'], star: ['#d6a23d', '#3f8f8c', '#f9efd6']
};

function drawPlazaMotif(g, a, cx, cy) {
  const style = a.motifStyle || 'sun';
  const pal = PLAZA_MOTIF_PALETTES[style] || PLAZA_MOTIF_PALETTES.sun;
  const R = Math.min(120, Math.max(46, Math.min(a.w, a.h) * 0.3));
  g.save();
  fillEllipse(g, cx, cy, R * 1.16, R * 1.04, 'rgba(255,250,236,.24)');
  ellipse(g, cx, cy, R * 1.16, R * 1.04);
  g.strokeStyle = pal[0]; g.globalAlpha = 0.5; g.lineWidth = 3.5; g.stroke();
  ellipse(g, cx, cy, R * 0.92, R * 0.82);
  g.strokeStyle = pal[2]; g.globalAlpha = 0.55; g.lineWidth = 3; g.stroke();
  ellipse(g, cx, cy, R * 0.84, R * 0.75);
  g.strokeStyle = pal[1]; g.globalAlpha = 0.35; g.lineWidth = 1.8; g.stroke();
  g.globalAlpha = 0.55;
  if (style === 'peak') {
    for (let i = -1; i <= 1; i++) {
      const px = cx + i * R * 0.42, hh = i === 0 ? R * 0.62 : R * 0.44;
      g.beginPath();
      g.moveTo(px - R * 0.3, cy + R * 0.32);
      g.lineTo(px, cy - hh);
      g.lineTo(px + R * 0.3, cy + R * 0.32);
      g.closePath();
      g.fillStyle = i === 0 ? pal[1] : pal[0];
      g.fill();
      g.beginPath();
      g.moveTo(px - R * 0.1, cy - hh * 0.58);
      g.lineTo(px, cy - hh);
      g.lineTo(px + R * 0.1, cy - hh * 0.58);
      g.closePath();
      g.fillStyle = pal[2]; g.fill();
    }
  } else if (style === 'apple') {
    fillCircleSimple(g, cx - R * 0.2, cy + R * 0.05, R * 0.36, pal[0]);
    fillCircleSimple(g, cx + R * 0.2, cy + R * 0.05, R * 0.36, pal[0]);
    g.strokeStyle = pal[1]; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, cy - R * 0.2); g.quadraticCurveTo(cx + R * 0.06, cy - R * 0.5, cx + R * 0.3, cy - R * 0.62); g.stroke();
    g.fillStyle = pal[1];
    g.beginPath(); g.ellipse(cx - R * 0.16, cy - R * 0.42, R * 0.22, R * 0.11, -0.5, 0, TAU); g.fill();
  } else if (style === 'crown') {
    g.beginPath();
    g.moveTo(cx - R * 0.55, cy + R * 0.32);
    g.lineTo(cx - R * 0.48, cy - R * 0.28);
    g.lineTo(cx - R * 0.2, cy);
    g.lineTo(cx, cy - R * 0.45);
    g.lineTo(cx + R * 0.2, cy);
    g.lineTo(cx + R * 0.48, cy - R * 0.28);
    g.lineTo(cx + R * 0.55, cy + R * 0.32);
    g.closePath();
    g.fillStyle = pal[0]; g.fill();
    for (const [dx, dy] of [[0, 0.42], [-0.48, -0.28], [0.48, -0.28], [0, -0.45]]) {
      fillCircleSimple(g, cx + dx * R, cy + dy * R, R * 0.09, pal[1]);
    }
  } else if (style === 'shell') {
    for (let i = 0; i < 7; i++) {
      const an = PI + (i / 6) * PI;
      g.strokeStyle = i % 2 ? pal[0] : pal[2]; g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx, cy + R * 0.42); g.lineTo(cx + Math.cos(an) * R * 0.68, cy + Math.sin(an) * R * 0.56 + R * 0.12); g.stroke();
    }
    g.beginPath(); g.arc(cx, cy + R * 0.38, R * 0.42, PI, TAU);
    g.strokeStyle = pal[0]; g.lineWidth = 4; g.stroke();
  } else if (style === 'tulip') {
    g.strokeStyle = pal[1]; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, cy + R * 0.56); g.lineTo(cx, cy); g.stroke();
    g.beginPath(); g.moveTo(cx, cy + R * 0.34); g.quadraticCurveTo(cx - R * 0.36, cy + R * 0.18, cx - R * 0.34, cy + R * 0.52); g.stroke();
    g.beginPath(); g.moveTo(cx, cy + R * 0.34); g.quadraticCurveTo(cx + R * 0.36, cy + R * 0.18, cx + R * 0.34, cy + R * 0.52); g.stroke();
    g.fillStyle = pal[0];
    g.beginPath(); g.ellipse(cx, cy - R * 0.2, R * 0.18, R * 0.32, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(cx - R * 0.22, cy - R * 0.16, R * 0.14, R * 0.26, -0.55, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(cx + R * 0.22, cy - R * 0.16, R * 0.14, R * 0.26, 0.55, 0, TAU); g.fill();
  } else if (style === 'fish') {
    g.fillStyle = pal[0];
    g.beginPath(); g.ellipse(cx - R * 0.08, cy, R * 0.4, R * 0.22, 0, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(cx + R * 0.25, cy); g.lineTo(cx + R * 0.62, cy - R * 0.26); g.lineTo(cx + R * 0.62, cy + R * 0.26); g.closePath(); g.fill();
    fillCircleSimple(g, cx - R * 0.28, cy - R * 0.05, R * 0.05, pal[2]);
    g.strokeStyle = pal[1]; g.lineWidth = 3; g.lineCap = 'round';
    for (const yy of [0.42, 0.58]) {
      g.beginPath(); g.moveTo(cx - R * 0.56, cy + yy * R); g.quadraticCurveTo(cx - R * 0.22, cy + (yy - 0.14) * R, cx, cy + yy * R); g.quadraticCurveTo(cx + R * 0.26, cy + (yy + 0.12) * R, cx + R * 0.56, cy + yy * R); g.stroke();
    }
  } else if (style === 'compass') {
    for (let i = 0; i < 8; i++) {
      const an = i * PI / 4;
      const len = i % 2 === 0 ? R * 0.7 : R * 0.42;
      const w = i % 2 === 0 ? R * 0.13 : R * 0.08;
      const c = Math.cos(an), s = Math.sin(an);
      g.beginPath();
      g.moveTo(cx + c * len, cy + s * len);
      g.lineTo(cx + c * R * 0.13 - s * w, cy + s * R * 0.13 + c * w);
      g.lineTo(cx + c * R * 0.13 + s * w, cy + s * R * 0.13 - c * w);
      g.closePath();
      g.fillStyle = i % 2 === 0 ? pal[0] : pal[1];
      g.fill();
    }
    fillCircleSimple(g, cx, cy, R * 0.13, pal[2]);
  } else if (style === 'willow') {
    g.fillStyle = pal[0];
    g.beginPath(); g.ellipse(cx, cy - R * 0.12, R * 0.44, R * 0.36, 0, 0, TAU); g.fill();
    g.strokeStyle = pal[1]; g.lineWidth = 3.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, cy + R * 0.48); g.lineTo(cx, cy - R * 0.08); g.stroke();
    for (const dx of [-0.34, -0.18, 0, 0.18, 0.34]) {
      g.beginPath(); g.moveTo(cx + dx * R, cy - R * 0.18); g.quadraticCurveTo(cx + dx * R * 1.1, cy + R * 0.1, cx + dx * R * 0.9, cy + R * 0.36); g.stroke();
    }
  } else if (style === 'flower') {
    for (let i = 0; i < 8; i++) {
      const an = (i / 8) * TAU;
      fillEllipse(g, cx + Math.cos(an) * R * 0.32, cy + Math.sin(an) * R * 0.28, R * 0.17, R * 0.11, i % 2 ? pal[0] : pal[2], an);
    }
    fillCircleSimple(g, cx, cy, R * 0.16, pal[1]);
  } else if (style === 'wave') {
    g.strokeStyle = pal[0]; g.lineWidth = 4; g.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const yy = cy + (k - 1) * R * 0.22 + R * 0.06;
      g.beginPath();
      g.moveTo(cx - R * 0.5, yy);
      g.quadraticCurveTo(cx - R * 0.25, yy - R * 0.16, cx, yy);
      g.quadraticCurveTo(cx + R * 0.25, yy + R * 0.16, cx + R * 0.5, yy);
      g.stroke();
    }
    fillCircleSimple(g, cx + R * 0.36, cy - R * 0.36, R * 0.15, pal[1]);
  } else if (style === 'star') {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const an = -PI / 2 + i * PI / 5;
      const rr = i % 2 === 0 ? R * 0.62 : R * 0.27;
      if (i === 0) g.moveTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr);
      else g.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr);
    }
    g.closePath();
    g.fillStyle = pal[0]; g.fill();
  }
  g.restore();
}

function drawPaved(g, world, rng, layer = 'base') {
  for (const a of world.pavedAreas) {
    if (layer === 'base' && a.type === 'asphalt') continue; // laadbaaien snijden na de wegen in de stoep
    if (layer === 'after' && a.type !== 'asphalt') continue;
    g.save();
    roundRectPath(g, a.x, a.y, a.w, a.h, a.r);
    g.clip();

    if (a.type === 'plaza' || a.type === 'quay') {
      const quay = a.type === 'quay';
      const gr = g.createLinearGradient(a.x, a.y, a.x + a.w, a.y + a.h);
      if (quay) { gr.addColorStop(0, '#dcd5c6'); gr.addColorStop(0.55, '#d1cbbb'); gr.addColorStop(1, '#c7c2b6'); }
      else { gr.addColorStop(0, '#ecdfc8'); gr.addColorStop(0.55, '#e5d7c0'); gr.addColorStop(1, '#dfd0b7'); }
      g.fillStyle = gr;
      g.fillRect(a.x, a.y, a.w, a.h);
      const rh = quay ? 24 : 27;
      const bw = quay ? 46 : 50;
      g.strokeStyle = 'rgba(105,90,72,.16)';
      g.lineWidth = 1.25;
      let row = 0;
      for (let yy = a.y; yy < a.y + a.h + rh; yy += rh, row++) {
        g.beginPath(); g.moveTo(a.x, yy); g.lineTo(a.x + a.w, yy); g.stroke();
        for (let xx = a.x - bw + (row % 2) * (bw / 2); xx < a.x + a.w + bw; xx += bw) {
          g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx, yy + rh); g.stroke();
          const hsh = Math.abs(Math.sin((xx * 12.9898 + yy * 78.233) * 0.017));
          if (hsh > 0.955) {
            g.fillStyle = hsh > 0.985 ? 'rgba(190,104,82,.34)' : 'rgba(58,130,133,.26)';
            roundRectPath(g, xx + 4, yy + 4, bw - 8, rh - 8, 2);
            g.fill();
          } else if (hsh < 0.035) {
            g.fillStyle = 'rgba(255,250,238,.35)';
            roundRectPath(g, xx + 4, yy + 4, bw - 8, rh - 8, 2);
            g.fill();
          }
        }
      }
      softBlob(g, a.x + a.w * 0.45, a.y + a.h * 0.4, a.w * 0.55, a.h * 0.55, 'rgba(255,247,228,0.25)');

      // Eigen mozaïek per plein: elk dorp en elke stad heeft een ander
      // streekembleem in de bestrating rond zijn fontein of middelpunt.
      if (a.motif && a.id !== 'plaza') {
        drawPlazaMotif(g, a, sx(a.motif[0]), sx(a.motif[1]));
      }

      // Sun mosaic around the fountain on the main plaza. De kramen en het
      // meubilair houden hun lokale eindbeeldmaat, dus het mozaïek ook.
      if (a.id === 'plaza') {
        const cx = sx(1080), cy = sx(1035);
        for (let i = 0; i < 20; i++) {
          const a0 = (i / 20) * TAU, a1 = ((i + 0.5) / 20) * TAU, a2 = ((i + 1) / 20) * TAU;
          g.beginPath();
          g.moveTo(cx + Math.cos(a0) * 106, cy + Math.sin(a0) * 106);
          g.lineTo(cx + Math.cos(a1) * 142, cy + Math.sin(a1) * 142);
          g.lineTo(cx + Math.cos(a2) * 106, cy + Math.sin(a2) * 106);
          g.closePath();
          g.fillStyle = i % 2 ? 'rgba(222,153,62,.34)' : 'rgba(58,131,132,.25)';
          g.fill();
        }
        for (const [r, col, lw] of [[148, 'rgba(154,105,78,.32)', 4], [104, 'rgba(184,111,82,.6)', 5], [80, 'rgba(255,252,242,.55)', 3]]) {
          ellipse(g, cx, cy, r, r * 0.92);
          g.strokeStyle = col; g.lineWidth = lw; g.stroke();
        }
        fillEllipse(g, cx, cy, 100, 92, '#eddfc7');
        fillEllipse(g, cx, cy, 74, 68, '#e8d8bd');
        for (let i = 0; i < 12; i++) {
          const an = (i / 12) * TAU + 0.13;
          fillEllipse(g, cx + Math.cos(an) * 88, cy + Math.sin(an) * 81, 4.2, 4.2, i % 3 === 0 ? '#c66f53' : '#3d8a8b');
        }
      }
      if (quay) {
        const cx = sx(3220), cy = sx(1128);
        for (let i = 0; i < 8; i++) {
          const an = (i / 8) * TAU;
          const len = (i % 2 ? 30 : 46) * S;
          g.beginPath();
          g.moveTo(cx + Math.cos(an - 0.35) * 9 * S, cy + Math.sin(an - 0.35) * 9 * S);
          g.lineTo(cx + Math.cos(an) * len, cy + Math.sin(an) * len);
          g.lineTo(cx + Math.cos(an + 0.35) * 9 * S, cy + Math.sin(an + 0.35) * 9 * S);
          g.closePath();
          g.fillStyle = i % 2 ? 'rgba(58,126,154,.34)' : 'rgba(211,122,78,.3)';
          g.fill();
        }
        ellipse(g, cx, cy, 50 * S, 44 * S); g.strokeStyle = 'rgba(86,112,130,.35)'; g.lineWidth = 3; g.stroke();
        g.strokeStyle = 'rgba(233,179,61,.55)'; g.lineWidth = 5; g.setLineDash([14 * S, 10 * S]);
        g.beginPath(); g.moveTo(sx(3350), sx(838)); g.lineTo(sx(3350), sx(1236)); g.stroke();
        g.setLineDash([]);
      }
    } else if (a.type === 'deck') {
      g.fillStyle = '#c69460';
      g.fillRect(a.x, a.y, a.w, a.h);
      for (let yy = a.y; yy < a.y + a.h; yy += 11) {
        g.fillStyle = (Math.floor(yy / 11) % 2) ? 'rgba(255,224,178,.16)' : 'rgba(92,55,28,.15)';
        g.fillRect(a.x, yy, a.w, 11);
        g.fillStyle = 'rgba(88,56,32,.28)';
        g.fillRect(a.x, yy, a.w, 1.3);
      }
      for (let xx = a.x + 26; xx < a.x + a.w; xx += 44) {
        fillEllipse(g, xx, a.y + 7, 1.4, 1.4, 'rgba(60,40,25,.4)');
        fillEllipse(g, xx, a.y + a.h - 7, 1.4, 1.4, 'rgba(60,40,25,.4)');
      }
    } else if (a.type === 'asphalt' || a.type === 'parking' || a.type === 'station') {
      const gr = g.createLinearGradient(a.x, a.y, a.x + a.w, a.y + a.h);
      if (a.type === 'station') { gr.addColorStop(0, '#59656f'); gr.addColorStop(1, '#47535d'); }
      else { gr.addColorStop(0, '#646b74'); gr.addColorStop(1, '#59616a'); }
      g.fillStyle = gr;
      g.fillRect(a.x, a.y, a.w, a.h);
      for (let i = 0; i < 24; i++) {
        const x = a.x + rng() * a.w, y = a.y + rng() * a.h;
        fillEllipse(g, x, y, 6 + rng() * 12, 3 + rng() * 4, rng() < 0.5 ? 'rgba(30,38,46,.12)' : 'rgba(235,240,240,.06)', rng() * 3);
      }
      if (a.type === 'station') {
        const cx = a.x + a.w / 2;
        const pumpY = a.y + 58;
        const kioskDir = a.kioskDir || -1;
        const roadY = kioskDir < 0 ? a.y + a.h : a.y;
        const accent = a.accent || '#2f8f7f';
        // Brede inritmarkering vanaf de weg naar de pomp.
        const lineY = kioskDir < 0 ? roadY - 34 : roadY;
        g.fillStyle = 'rgba(247,240,224,.55)';
        g.fillRect(cx - 34, lineY, 3, 34);
        g.fillRect(cx + 31, lineY, 3, 34);
        // Pompeiland: lichtbetonnen voet met waarschuwingsrand.
        roundRectPath(g, cx - 31, pumpY - 25, 62, 50, 10);
        g.fillStyle = 'rgba(222,215,198,.92)'; g.fill();
        g.strokeStyle = 'rgba(255,214,92,.85)'; g.lineWidth = 2.4; g.stroke();
        // Geparkeerde geleidelijk aflopende accentstrook aan de kioskzijde.
        const stripeY = kioskDir < 0 ? a.y + 7 : a.y + a.h - 13;
        g.fillStyle = accent; g.globalAlpha = 0.8;
        roundRectPath(g, a.x + 14, stripeY, a.w - 28, 6, 3); g.fill();
        g.globalAlpha = 1;
        // Korte bays naast de pomp, zodat het voorplein herkenbaar is.
        g.strokeStyle = 'rgba(247,240,224,.42)'; g.lineWidth = 2; g.setLineDash([10, 8]);
        g.beginPath();
        g.moveTo(a.x + 18, a.y + 16); g.lineTo(a.x + 18, a.y + a.h - 16);
        g.moveTo(a.x + a.w - 18, a.y + 16); g.lineTo(a.x + a.w - 18, a.y + a.h - 16);
        g.stroke();
        g.setLineDash([]);
      }
      if (a.type === 'parking') {
        // Markeer de parkeervakken op ware grootte (wereld-px), ongeacht de
        // schaal van het plein: nette vakken van ~54 px breed en één of twee
        // rijen rond een middengang, met één blauw P-bord per parkeerplaats.
        const wide = a.w >= a.h;
        const longLen = wide ? a.w : a.h;
        const shortLen = wide ? a.h : a.w;
        const edge = 9;
        const signZone = 38;
        const stallStep = 54;
        const twoRows = shortLen >= 156;
        const depth = twoRows
          ? clamp((shortLen - 12 - 58) / 2, 46, 62)
          : clamp(shortLen - edge - 46, 42, 68);
        const aisle = twoRows ? shortLen - 2 * (edge + depth) : shortLen - edge - depth;
        const usable = Math.max(80, longLen - 2 * edge - signZone);
        const slots = Math.max(2, Math.round(usable / stallStep));
        const spacing = usable / slots;
        const ox = wide ? a.x + edge : a.x;
        const oy = wide ? a.y : a.y + edge;

        g.strokeStyle = 'rgba(247,240,224,.62)';
        g.lineWidth = 2.2;
        g.lineCap = 'butt';
        for (let i = 0; i <= slots; i++) {
          const t = i * spacing;
          if (wide) {
            const x = ox + t;
            g.beginPath(); g.moveTo(x, a.y + edge); g.lineTo(x, a.y + edge + depth); g.stroke();
            if (twoRows) {
              g.beginPath(); g.moveTo(x, a.y + a.h - edge - depth); g.lineTo(x, a.y + a.h - edge); g.stroke();
            }
          } else {
            const y = oy + t;
            g.beginPath(); g.moveTo(a.x + edge, y); g.lineTo(a.x + edge + depth, y); g.stroke();
            if (twoRows) {
              g.beginPath(); g.moveTo(a.x + a.w - edge - depth, y); g.lineTo(a.x + a.w - edge, y); g.stroke();
            }
          }
        }
        // Eén blauw parkeerbord in de vrije strook aan het uiteinde.
        const signX = wide ? a.x + a.w - edge - signZone / 2 : a.x + edge + depth + aisle / 2;
        const signY = wide ? a.y + (twoRows ? a.h / 2 : edge + depth + aisle / 2) : a.y + a.h - edge - signZone / 2;
        g.fillStyle = '#2878ad';
        roundRectPath(g, signX - 15, signY - 15, 30, 30, 6); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.8)';
        g.lineWidth = 1.6;
        roundRectPath(g, signX - 15, signY - 15, 30, 30, 6); g.stroke();
        g.fillStyle = '#fffaf0';
        g.font = 'bold 21px system-ui, -apple-system, "Segoe UI", sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('P', signX, signY + 1);
        g.textAlign = 'start';
        g.textBaseline = 'alphabetic';
      }
    }
    g.restore();

    if (a.noBorder) continue;
    if (a.type === 'plaza' || a.type === 'quay') {
      roundRectPath(g, a.x + 1.5, a.y + 1.5, a.w - 3, a.h - 3, Math.max(2, a.r - 2));
      g.strokeStyle = 'rgba(89,75,58,.35)'; g.lineWidth = 3; g.stroke();
      roundRectPath(g, a.x + 5.5, a.y + 5.5, a.w - 11, a.h - 11, Math.max(2, a.r - 4));
      g.strokeStyle = 'rgba(255,251,240,.28)'; g.lineWidth = 1.6; g.stroke();
    } else if (a.type === 'asphalt' || a.type === 'parking' || a.type === 'station') {
      roundRectPath(g, a.x + 1.5, a.y + 1.5, a.w - 3, a.h - 3, a.r);
      g.strokeStyle = 'rgba(34,40,47,.45)'; g.lineWidth = 3; g.stroke();
      if (a.type === 'asphalt') {
        // Laadbaai: alleen een dunne rand langs de bovenzijde, zodat de
        // inrit naar de rijbaan open en vloeiend blijft.
        g.strokeStyle = 'rgba(246,240,224,.42)'; g.lineWidth = 2;
        g.beginPath();
        g.moveTo(a.x + 9, a.y + 2);
        g.lineTo(a.x + a.w - 9, a.y + 2);
        g.stroke();
      }
    } else if (a.type === 'deck') {
      roundRectPath(g, a.x + 1.5, a.y + 1.5, a.w - 3, a.h - 3, a.r);
      g.strokeStyle = 'rgba(95,60,32,.45)'; g.lineWidth = 3; g.stroke();
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Final ground dressing                                              */
/* ------------------------------------------------------------------ */

function distToRoadsQuick(world, x, y) {
  let best = 1e9;
  for (const r of world.roads) {
    const d = distToSegment(x, y, r.a[0], r.a[1], r.b[0], r.b[1]);
    if (d < best) best = d;
    if (best < 86) return best;
  }
  return best;
}

function drawMushroomCluster(g, x, y, rng) {
  const n = 2 + Math.floor(rng() * 3);
  const capCols = ['#d9584f', '#e88a58', '#b56bc6', '#e6c06a'];
  for (let i = 0; i < n; i++) {
    const px = x + (rng() - 0.5) * 15, py = y + (rng() - 0.5) * 10;
    const s = 2.6 + rng() * 2.4;
    fillEllipse(g, px + 1, py + 2, s * 1.25, s * 0.7, 'rgba(20,40,25,.22)');
    g.strokeStyle = '#f1e6d2'; g.lineWidth = s * 0.7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(px, py + 1); g.lineTo(px, py - s * 0.6); g.stroke();
    fillEllipse(g, px, py - s * 0.8, s * 1.35, s * 0.85, pick(rng, capCols));
    fillEllipse(g, px - s * 0.35, py - s * 1.05, s * 0.28, s * 0.2, 'rgba(255,248,230,.8)');
  }
}

function drawGroundScatter(g, world, floor, rng) {
  const inField = (x, y, pad = 3) => {
    for (const f of world.fields) {
      if (f.type === 'tulips' || f.type === 'lavender' || f.type === 'sunflower') continue;
      if (inFieldPoint(x, y, f, pad)) return true;
    }
    return false;
  };
  const ok = (x, y, margin = 12) => {
    if (x < 14 || x > WORLD_W - 14 || y < 14 || y > WORLD_H - 14) return false;
    if (inField(x, y, 4)) return false;
    for (const [ox, oy] of [[0, 0], [margin, 0], [-margin, 0], [0, margin], [0, -margin]]) {
      const s = floor.sample(x + ox, y + oy);
      if (s.water || s.paved) return false;
    }
    if (distToPaths(world, x, y).d < 4) return false;
    if (distToRoadsQuick(world, x, y) < 86) return false;
    return true;
  };
  // Grass tufts
  let placed = 0, tries = 0;
  while (placed < 5200 && tries++ < 30000) {
    const x = 20 + rng() * (WORLD_W - 40), y = 20 + rng() * (WORLD_H - 40);
    if (!ok(x, y, 10)) continue;
    placed++;
    const forest = x < sx(700) && y < sx(1250);
    const dark = forest || rng() < 0.45;
    for (let i = 0; i < 3; i++) {
      const dx = (rng() - 0.5) * 8, h = 4.5 + rng() * 5;
      g.strokeStyle = dark ? 'rgba(46,96,55,.5)' : 'rgba(188,220,128,.55)';
      g.lineWidth = 1.5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x + dx, y); g.quadraticCurveTo(x + dx + 1, y - h * 0.6, x + dx + (rng() - 0.5) * 4, y - h); g.stroke();
    }
  }

  const palette = ['#fff5e2', '#ffd166', '#ff9fb5', '#c5b3ff', '#ffb56b', '#a9d8ff', '#ff8a8a', '#fff0a8'];
  const cluster = (x, y, cols, count = 4, size = 2.6) => {
    for (let i = 0; i < count; i++) {
      const px = x + (rng() - 0.5) * 28, py = y + (rng() - 0.5) * 20;
      if (!ok(px, py, 7)) continue;
      g.strokeStyle = 'rgba(70,128,68,.55)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(px, py + 5); g.lineTo(px + (rng() - 0.5) * 2, py); g.stroke();
      drawFlower(g, px, py, pick(rng, cols), size * (0.8 + rng() * 0.5));
    }
  };
  const scatterClusters = (region, n, cols, count = 4) => {
    const r = region.map((v) => v * S);
    let done = 0, t = 0;
    while (done < n && t++ < n * 14) {
      const x = lerp(r[0], r[2], rng()), y = lerp(r[1], r[3], rng());
      if (!ok(x, y, 16)) continue;
      done++;
      cluster(x, y, cols, count);
    }
  };

  scatterClusters([766, 1360, 1450, 2140], 900, ['#fff5e2', '#ffd166', '#ff9fb5', '#ffb56b', '#c5b3ff', '#ff8a8a'], 5);
  scatterClusters([1570, 1370, 2960, 2150], 360, ['#ffd0de', '#fff1f5', '#ffb3c9', '#c5b3ff', '#fff5e2'], 4);
  scatterClusters([770, 50, 2980, 555], 310, ['#ffd166', '#fff5e2', '#ffb56b', '#c5b3ff'], 4);
  scatterClusters([1570, 2230, 2970, 2980], 260, ['#fff5e2', '#ffd166', '#ff9fb5', '#a9d8ff'], 4);
  scatterClusters([40, 2230, 1480, 2980], 215, ['#fff5e2', '#ffd166', '#ff9fb5', '#c5b3ff'], 4);
  scatterClusters([3020, 2230, 3970, 2980], 190, ['#ffd166', '#fff5e2', '#c5b3ff'], 4);
  scatterClusters([4040, 1780, 4630, 2980], 170, ['#ffd166', '#fff5e2', '#ff9fb5', '#c5b3ff'], 4);
  scatterClusters([3060, 3020, 4620, 3500], 190, ['#fff5e2', '#ffd166', '#c5b3ff', '#a9d8ff'], 4);
  scatterClusters([50, 3020, 1460, 3520], 170, ['#fff5e2', '#ffd166', '#ff9fb5', '#c5b3ff'], 4);
  scatterClusters([720, 40, 2980, 2980], 400, palette, 3);
  // Klaverweiden: wilde bloemen langs akkers en lanen.
  scatterClusters([40, 4330, 1470, 6080], 150, ['#fff5e2', '#ffd166', '#ff9fb5', '#c5b3ff', '#ffb56b'], 4);

  // Forest floor: leaf litter, ferns and mushrooms
  for (let i = 0; i < 2300; i++) {
    const x = 24 + rng() * (660 * S), y = 24 + rng() * (1220 * S);
    const s = floor.sample(x, y);
    if (s.water || s.paved) continue;
    if (distToPaths(world, x, y).d < 2) continue;
    fillEllipse(g, x, y, 2 + rng() * 3.6, 1.2 + rng() * 1.8, rng() < 0.5 ? 'rgba(70,56,34,.25)' : (rng() < 0.5 ? 'rgba(54,96,50,.35)' : 'rgba(185,154,78,.25)'), rng() * TAU);
  }
  for (let i = 0; i < 130; i++) {
    let x = 0, y = 0, found = false;
    for (let t = 0; t < 20; t++) {
      x = 40 + rng() * (630 * S); y = 50 + rng() * (1180 * S);
      const s = floor.sample(x, y);
      const dp = distToPaths(world, x, y).d;
      if (!s.water && !s.paved && dp > 8 && dp < 110) { found = true; break; }
    }
    if (!found) continue;
    drawMushroomCluster(g, x, y, rng);
  }
  for (let i = 0; i < 320; i++) {
    const x = 30 + rng() * (660 * S), y = 40 + rng() * (1200 * S);
    if (floor.sample(x, y).water || distToPaths(world, x, y).d < 6) continue;
    for (let k = 0; k < 5; k++) {
      const an = -PI / 2 + (k - 2) * 0.42;
      g.strokeStyle = `rgba(${48 + Math.floor(rng() * 20)},${104 + Math.floor(rng() * 22)},60,.65)`;
      g.lineWidth = 2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(an) * 7, y + Math.sin(an) * 9, x + Math.cos(an) * 13, y + Math.sin(an) * 14 + 2); g.stroke();
    }
  }
  // Bosbodem in Middenwoud en Groot Zuidwoud
  const litter = (i0, i1, x0, x1, y0, y1) => {
    for (let i = 0; i < i0; i++) {
      const x = (x0 + rng() * (x1 - x0)) * S, y = (y0 + rng() * (y1 - y0)) * S;
      const s = floor.sample(x, y);
      if (s.water || s.paved) continue;
      if (distToPaths(world, x, y).d < 2) continue;
      fillEllipse(g, x, y, 2 + rng() * 3.6, 1.2 + rng() * 1.8, rng() < 0.5 ? 'rgba(70,56,34,.25)' : (rng() < 0.5 ? 'rgba(54,96,50,.35)' : 'rgba(185,154,78,.25)'), rng() * TAU);
    }
    for (let i = 0; i < i1; i++) {
      const x = (x0 + rng() * (x1 - x0)) * S, y = (y0 + rng() * (y1 - y0)) * S;
      const s = floor.sample(x, y);
      const dp = distToPaths(world, x, y).d;
      if (s.water || s.paved || dp < 8 || dp > 130) continue;
      const kind = rng();
      if (kind < 0.55) {
        for (let k = 0; k < 4; k++) {
          const an = -PI / 2 + (k - 1.5) * 0.45;
          g.strokeStyle = `rgba(${48 + Math.floor(rng() * 20)},${104 + Math.floor(rng() * 22)},60,.6)`;
          g.lineWidth = 2; g.lineCap = 'round';
          g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(an) * 7, y + Math.sin(an) * 9, x + Math.cos(an) * 12, y + Math.sin(an) * 14 + 2); g.stroke();
        }
      } else if (kind < 0.75) {
        drawMushroomCluster(g, x, y, rng);
      }
    }
  };
  litter(340, 45, 1560, 2940, 4340, 6070);
  litter(880, 95, 40, 4740, 6200, 7480);

  // Shells along the lake shore
  for (let i = 0; i < 170; i++) {
    const a = rng() * TAU;
    const x = sx(2280) + Math.cos(a) * (470 * S + 10 + rng() * 14), y = sx(2630) + Math.sin(a) * (235 * S + 8 + rng() * 12);
    if (distToPaths(world, x, y).d < 6) continue;
    if (floor.sample(x, y).water) continue;
    fillEllipse(g, x, y, 2 + rng() * 2, 1.4 + rng() * 1.2, pick(rng, ['#fff7e8', '#f8d7c7', '#ffe9c2']), rng() * TAU);
  }
}

/* ------------------------------------------------------------------ */
/*  Entry point                                                        */
/* ------------------------------------------------------------------ */

// Eén enorme canvas (7590 × 7115) is te groot voor veel mobiele browsers:
// Safari en Android laten hem stil leeg of gooien hem weg. Daarom knippen we
// de grondlaag in laagjes van maximaal 3800 px. Die passen ruim onder de
// 4096-px / 16-megapixel limieten van mobiele canvasimplementaties.
const MAX_GROUND_TILE = 3800;
// Houd elke tegel onder de 4096-px/16-megapixel limiet van mobiele canvassen.
const MAX_GROUND_TILE_PIXELS = 16_000_000;

function paintGround(g, world, floor) {
  const rng = mulberry32(987123);
  drawBase(g, world);
  drawFields(g, world);
  drawWater(g, world, rng);
  drawPaths(g, world, rng);
  // Paved areas first, roads on top: plazas and parkings sluiten zo naadloos
  // aan op de stoep/kerb zonder dat tegels of randen over het asfalt lopen.
  drawPaved(g, world, rng);
  drawRoads(g, world, rng);
  drawPaved(g, world, rng, 'after');
  drawFences(g, world);
  drawGroundScatter(g, world, floor, rng);
}

class MultiGradient {
  constructor(ctxs, kind, args) {
    this.gradients = ctxs.map((c) => c[kind](...args));
  }
  addColorStop(offset, color) {
    for (const gradient of this.gradients) gradient.addColorStop(offset, color);
  }
}

// Schrijft één tekenopdracht tegelijk naar alle tegel-canvassen. Zo tekenen we
// de grond in één pass (zelfde seed, zelfde details), maar zonder één te grote
// canvas te hoeven aanmaken.
function createMultiContext(ctxs) {
  const multi = {};
  for (const prop of ['fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin', 'font', 'textAlign', 'textBaseline']) {
    Object.defineProperty(multi, prop, {
      get() { return undefined; },
      set(value) {
        if (value instanceof MultiGradient) {
          ctxs.forEach((c, i) => { c[prop] = value.gradients[i]; });
        } else {
          for (const c of ctxs) c[prop] = value;
        }
      }
    });
  }
  for (const name of [
    'beginPath', 'closePath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'arc', 'ellipse', 'rect',
    'clip', 'fill', 'stroke', 'fillRect', 'fillText', 'save', 'restore',
    'translate', 'rotate', 'scale', 'setLineDash'
  ]) {
    multi[name] = (...args) => { for (const c of ctxs) c[name](...args); };
  }
  multi.createLinearGradient = (...args) => new MultiGradient(ctxs, 'createLinearGradient', args);
  multi.createRadialGradient = (...args) => new MultiGradient(ctxs, 'createRadialGradient', args);
  return multi;
}

function buildTiledGround(world, floor, scale) {
  const fullW = Math.ceil(WORLD_W * scale);
  const fullH = Math.ceil(WORLD_H * scale);
  let cols = Math.max(1, Math.ceil(fullW / MAX_GROUND_TILE));
  let rows = Math.max(1, Math.ceil(fullH / MAX_GROUND_TILE));
  while (Math.ceil(fullW / cols) * Math.ceil(fullH / rows) > MAX_GROUND_TILE_PIXELS) {
    if (Math.ceil(fullW / cols) >= Math.ceil(fullH / rows)) cols++;
    else rows++;
  }
  const tileW = Math.ceil(fullW / cols);
  const tileH = Math.ceil(fullH / rows);
  const tiles = new Map();
  const contexts = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const tx = col * tileW;
      const ty = row * tileH;
      const tw = Math.min(tileW, fullW - tx);
      const th = Math.min(tileH, fullH - ty);
      const canvas = document.createElement('canvas');
      canvas.width = tw;
      canvas.height = th;
      // De tegels worden één keer getekend en daarna alleen nog gelezen.
      // CPU-canvassen voorkomen trage GPU-uploads en falende grote allocaties.
      // De grond bedekt elke tegel volledig, dus een alpha-loze buffer scheelt
      // geheugen op handhelds.
      const g = canvas.getContext('2d', { willReadFrequently: true, alpha: false });
      g.scale(scale, scale);
      g.translate(-tx / scale, -ty / scale);
      tiles.set(col + ',' + row, canvas);
      contexts.push(g);
    }
  }
  paintGround(createMultiContext(contexts), world, floor);
  return { kind: 'tiles', scale, fullW, fullH, cols, rows, tileW, tileH, tiles };
}

export function buildGround(world, floor, sprites, options = {}) {
  // Altijd in tegels opbouwen: één enorme canvas faalt op veel mobiele
  // browsers en is bovendien traag om terug te lezen. Handhelds en telefoons
  // krijgen een lagere grondresolutie: de volledige wereld op 0,5 schaalt
  // anders naar ruim 360 MB canvasgeheugen en dat is te veel voor 1 GB-apparaten.
  let tileScale = GROUND_SCALE;
  if (options.handheld) tileScale = 0.3;
  else if (options.tiled) tileScale = 0.35;
  if (typeof options.scale === 'number') tileScale = options.scale;
  return buildTiledGround(world, floor, tileScale);
}

export function drawGround(g, store, wx0, wy0, wx1, wy1) {
  const scale = store.scale;
  const px0 = clamp(Math.floor(wx0 * scale), 0, store.fullW);
  const py0 = clamp(Math.floor(wy0 * scale), 0, store.fullH);
  const px1 = clamp(Math.ceil(wx1 * scale), 0, store.fullW);
  const py1 = clamp(Math.ceil(wy1 * scale), 0, store.fullH);
  const pw = px1 - px0, ph = py1 - py0;
  if (pw <= 0 || ph <= 0) return;

  const c0 = Math.max(0, Math.floor(px0 / store.tileW));
  const c1 = Math.min(store.cols - 1, Math.floor((px1 - 1) / store.tileW));
  const r0 = Math.max(0, Math.floor(py0 / store.tileH));
  const r1 = Math.min(store.rows - 1, Math.floor((py1 - 1) / store.tileH));
  for (let row = r0; row <= r1; row++) {
    const ty0 = row * store.tileH;
    const ty1 = Math.min(store.fullH, ty0 + store.tileH);
    for (let col = c0; col <= c1; col++) {
      const tx0 = col * store.tileW;
      const tx1 = Math.min(store.fullW, tx0 + store.tileW);
      const sx0 = Math.max(px0, tx0), sy0 = Math.max(py0, ty0);
      const sx1 = Math.min(px1, tx1), sy1 = Math.min(py1, ty1);
      const sw = sx1 - sx0, sh = sy1 - sy0;
      if (sw <= 0 || sh <= 0) continue;
      const tile = store.tiles.get(col + ',' + row);
      if (!tile) continue;
      g.drawImage(
        tile,
        sx0 - tx0, sy0 - ty0, sw, sh,
        sx0 / scale, sy0 / scale, sw / scale, sh / scale
      );
    }
  }
}
