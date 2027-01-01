/*
 * Tekent de interieurs van alle gebouwen op het canvas: vloeren, muren,
 * ramen, vloerkleden, meubels en de aanwezige personages.
 */
import { TAU, PI, clamp, roundRectPath } from './utils.js';
import { drawPerson, HERO_LOOK } from './art.js';
import { interiorView, WALL } from './interiors.js';

function shade(hex, amt) {
  if (!hex || hex[0] !== '#') return '#888888';
  let h = hex.slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const r = clamp(parseInt(h.slice(0, 2), 16) * (1 + amt), 0, 255) | 0;
  const g = clamp(parseInt(h.slice(2, 4), 16) * (1 + amt), 0, 255) | 0;
  const b = clamp(parseInt(h.slice(4, 6), 16) * (1 + amt), 0, 255) | 0;
  return `rgb(${r},${g},${b})`;
}

function rr(g, x, y, w, h, r, fill, stroke, lw = 1.5) {
  roundRectPath(g, x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}

function shadowBox(g, x, y, w, h, r = 8) {
  rr(g, x + 3, y + 5, w, h, r, 'rgba(16,30,24,.22)');
}

function circle(g, x, y, r, fill, stroke, lw = 1.5) {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}

function ellipse(g, x, y, rx, ry, fill, rot = 0) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, TAU);
  g.fillStyle = fill;
  g.fill();
}

/* ------------------------------------------------------------------ */
/*  Scene en kamer                                                     */
/* ------------------------------------------------------------------ */

export function drawInteriorScene(g, inside, view, env, time, isTouch) {
  const I = inside.interior;
  const dpr = view.dpr;
  const { cx, cy, zoom } = interiorView(view, I, isTouch);
  const night = env ? env.night : 0;
  const day = env ? env.day : 1;

  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, view.w, view.h);
  const bg = g.createLinearGradient(0, 0, 0, view.h);
  bg.addColorStop(0, '#2f6a57');
  bg.addColorStop(1, '#1c423a');
  g.fillStyle = bg;
  g.fillRect(0, 0, view.w, view.h);
  // zachte lichtvlek achter de kamer
  const halo = g.createRadialGradient(cx, cy, 40, cx, cy, Math.max(view.w, view.h) * 0.62);
  halo.addColorStop(0, 'rgba(255,240,200,.16)');
  halo.addColorStop(1, 'rgba(255,240,200,0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, view.w, view.h);

  g.save();
  g.translate(cx, cy);
  g.scale(zoom, zoom);
  g.translate(-I.w / 2, -I.h / 2);

  drawRoom(g, I, inside, env, time, day);
  drawWindowBeams(g, I, day);

  // Meubels en personen samen op diepte sorteren.
  const entities = [];
  for (const it of I.items) entities.push({ kind: 'item', ref: it, sortY: it.y + it.h / 2 });
  for (const n of I.npcs) entities.push({ kind: 'npc', ref: n, sortY: n.y + 5 });
  entities.push({ kind: 'hero', sortY: inside.y + 8 });
  entities.sort((a, b) => a.sortY - b.sortY);
  for (const ent of entities) {
    if (ent.kind === 'npc') {
      const n = ent.ref;
      drawPerson(g, n.x, n.y, n.angle, { look: n.look, scale: 0.96, time });
    } else if (ent.kind === 'hero') {
      drawPerson(g, inside.x, inside.y, inside.angle, {
        look: HERO_LOOK, scale: 1, walkPhase: inside.walkPhase, moving: inside.moving, time, hero: true
      });
    } else {
      drawInteriorItem(g, ent.ref, I, time, night);
    }
  }

  // Warme binnenglans bij schemer/avond.
  if (night > 0.08) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    const warm = g.createRadialGradient(I.w * 0.5, I.h * 0.5, 30, I.w * 0.5, I.h * 0.5, Math.max(I.w, I.h) * 0.62);
    warm.addColorStop(0, `rgba(255,198,110,${0.12 * night})`);
    warm.addColorStop(1, 'rgba(255,198,110,0)');
    g.fillStyle = warm;
    g.fillRect(0, 0, I.w, I.h);
    g.restore();
  }

  g.restore();
  return { cx, cy, zoom };
}

function drawRoom(g, I, inside, env, time, day) {
  const { w: W, h: H, wall } = I;
  // buitenrand / schaduw
  rr(g, -10, -6, W + 20, H + 22, 20, 'rgba(8,22,18,.34)');
  rr(g, 0, 0, W, H, 16, wall, 'rgba(40,28,20,.55)', 3);

  // behangpatroon op de wandrand
  g.save();
  roundRectPath(g, 1.5, 1.5, W - 3, H - 3, 15);
  g.clip();
  if (I.wallPaper === 'stripes') {
    for (let x = 0; x < W; x += 16) {
      g.fillStyle = 'rgba(255,255,255,.08)';
      g.fillRect(x, 0, 5, H);
      g.fillStyle = 'rgba(40,26,18,.05)';
      g.fillRect(x + 9, 0, 2, H);
    }
  } else if (I.wallPaper === 'dots') {
    for (let y = 8; y < H; y += 16) {
      for (let x = (Math.round(y / 16) % 2 ? 16 : 8); x < W; x += 16) {
        circle(g, x, y, 1.8, 'rgba(255,255,255,.16)');
      }
    }
  } else if (I.wallPaper === 'wainscot') {
    g.fillStyle = 'rgba(255,255,255,.08)';
    g.fillRect(0, 0, W, WALL - 4);
  }
  g.restore();

  // vloer
  g.save();
  roundRectPath(g, WALL, WALL, W - 2 * WALL, H - 2 * WALL, 9);
  g.clip();
  drawFloor(g, I);
  // schaduw langs de muren
  const topSh = g.createLinearGradient(0, WALL, 0, WALL + 28);
  topSh.addColorStop(0, 'rgba(24,20,16,.3)');
  topSh.addColorStop(1, 'rgba(24,20,16,0)');
  g.fillStyle = topSh;
  g.fillRect(WALL, WALL, W - 2 * WALL, 28);
  const leftSh = g.createLinearGradient(WALL, 0, WALL + 22, 0);
  leftSh.addColorStop(0, 'rgba(24,20,16,.2)');
  leftSh.addColorStop(1, 'rgba(24,20,16,0)');
  g.fillStyle = leftSh;
  g.fillRect(WALL, WALL, 22, H - 2 * WALL);
  const rightSh = g.createLinearGradient(W - WALL, 0, W - WALL - 22, 0);
  rightSh.addColorStop(0, 'rgba(24,20,16,.2)');
  rightSh.addColorStop(1, 'rgba(24,20,16,0)');
  g.fillStyle = rightSh;
  g.fillRect(W - WALL - 22, WALL, 22, H - 2 * WALL);
  // vloerkleden onder de meubels
  for (const rug of I.rugs) drawRug(g, rug, time);
  // deurmat bij de uitgang
  drawDoorMat(g, I, inside, time);
  g.restore();

  // plint
  roundRectPath(g, WALL - 1.5, WALL - 1.5, W - 2 * WALL + 3, H - 2 * WALL + 3, 10);
  g.strokeStyle = I.wallTrim;
  g.lineWidth = 3;
  g.stroke();
  g.strokeStyle = 'rgba(40,28,20,.25)';
  g.lineWidth = 1.2;
  g.stroke();

  // raamwerk en schilderijtjes op de bovenwand
  for (const win of I.windows) drawWindow(g, I, win, env, time);
  for (const art of I.wallArt) drawWallArt(g, I, art, env);

  // deuropening onderaan
  drawDoorFrame(g, I, inside, time);
}

function drawFloor(g, I) {
  const f = I.floor;
  const x0 = WALL, y0 = WALL, w = I.w - 2 * WALL, h = I.h - 2 * WALL;
  g.fillStyle = f.a;
  g.fillRect(x0, y0, w, h);
  if (f.style === 'checker') {
    const s = 36;
    for (let iy = 0, y = y0; y < y0 + h; y += s, iy++) {
      for (let ix = 0, x = x0; x < x0 + w; x += s, ix++) {
        if ((ix + iy) % 2 === 0) {
          g.fillStyle = f.b;
          g.fillRect(x, y, s + 0.5, s + 0.5);
        }
      }
    }
    g.strokeStyle = 'rgba(70,48,30,.13)';
    g.lineWidth = 1;
    for (let x = x0; x <= x0 + w; x += s) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + h); g.stroke(); }
    for (let y = y0; y <= y0 + h; y += s) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + w, y); g.stroke(); }
  } else if (f.style === 'tiles') {
    const s = 32;
    for (let iy = 0, y = y0; y < y0 + h; y += s, iy++) {
      for (let ix = 0, x = x0; x < x0 + w; x += s, ix++) {
        if ((ix + iy) % 3 === 0) {
          g.fillStyle = 'rgba(255,255,255,.14)';
          g.fillRect(x, y, s, s);
        } else if ((ix + iy) % 3 === 1) {
          g.fillStyle = 'rgba(80,60,40,.06)';
          g.fillRect(x, y, s, s);
        }
      }
    }
    g.strokeStyle = 'rgba(70,52,36,.2)';
    g.lineWidth = 1.2;
    for (let x = x0; x <= x0 + w; x += s) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + h); g.stroke(); }
    for (let y = y0; y <= y0 + h; y += s) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + w, y); g.stroke(); }
  } else if (f.style === 'dirt') {
    for (let iy = 0; iy < 13; iy++) {
      for (let ix = 0; ix < 18; ix++) {
        const px = x0 + ((ix * 73 + iy * 37) % Math.max(1, w));
        const py = y0 + ((iy * 53 + ix * 29) % Math.max(1, h));
        const a = ((ix * 13 + iy * 7) % 10) / 10 * PI;
        g.strokeStyle = (ix + iy) % 2 ? 'rgba(238,212,142,.32)' : 'rgba(96,72,36,.2)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px + Math.cos(a) * 7, py + Math.sin(a) * 4);
        g.stroke();
      }
    }
  } else {
    // houten planken
    const pw = 28;
    for (let i = 0, x = x0; x < x0 + w; x += pw, i++) {
      if (i % 2) {
        g.fillStyle = 'rgba(60,36,18,.08)';
        g.fillRect(x, y0, pw, h);
      } else {
        g.fillStyle = 'rgba(255,240,210,.07)';
        g.fillRect(x, y0, pw, h);
      }
      g.strokeStyle = f.line;
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + h); g.stroke();
      for (let y = y0 + ((i * 71) % 110) + 40; y < y0 + h; y += 150) {
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + pw, y); g.stroke();
      }
    }
    g.strokeStyle = 'rgba(255,244,220,.08)';
    g.lineWidth = 2;
    for (let i = 0, x = x0; x < x0 + w; x += pw, i++) {
      g.beginPath(); g.moveTo(x + 4, y0 + ((i * 53) % 90)); g.lineTo(x + pw - 4, y0 + ((i * 53) % 90)); g.stroke();
    }
  }
  // subtiele glans over de vloer
  const sheen = g.createLinearGradient(x0, y0, x0 + w, y0 + h);
  sheen.addColorStop(0, 'rgba(255,248,228,.14)');
  sheen.addColorStop(0.45, 'rgba(255,248,228,0)');
  sheen.addColorStop(1, 'rgba(40,24,12,.1)');
  g.fillStyle = sheen;
  g.fillRect(x0, y0, w, h);
}

function drawRug(g, rug, time) {
  const { x, y, w, h, colors, style, shape } = rug;
  g.save();
  if (shape === 'oval') {
    ellipse(g, x + 3, y + 3, w / 2, h / 2, 'rgba(20,30,24,.18)');
    ellipse(g, x, y, w / 2, h / 2, colors[0], 0);
    g.strokeStyle = colors[2];
    g.lineWidth = 5;
    g.beginPath(); g.ellipse(x, y, w / 2 - 4, h / 2 - 4, 0, 0, TAU); g.stroke();
    g.strokeStyle = colors[1];
    g.lineWidth = 2;
    g.beginPath(); g.ellipse(x, y, w / 2 - 13, h / 2 - 13, 0, 0, TAU); g.stroke();
    ellipse(g, x, y, w * 0.22, h * 0.16, colors[1]);
    ellipse(g, x, y, w * 0.11, h * 0.08, colors[2]);
  } else {
    rr(g, x - w / 2 + 3, y - h / 2 + 3, w, h, 8, 'rgba(20,30,24,.18)');
    rr(g, x - w / 2, y - h / 2, w, h, 8, colors[0], colors[2], 4);
    if (style === 'runner') {
      g.save();
      roundRectPath(g, x - w / 2 + 6, y - h / 2 + 6, w - 12, h - 12, 5);
      g.clip();
      g.strokeStyle = colors[1];
      g.lineWidth = 2.2;
      for (let yy = y - h / 2 + 12; yy < y + h / 2; yy += 24) {
        const cx = x;
        g.beginPath();
        g.moveTo(cx, yy - 7); g.lineTo(cx + 13, yy); g.lineTo(cx, yy + 7); g.lineTo(cx - 13, yy); g.closePath();
        g.stroke();
      }
      g.restore();
      rr(g, x - w / 2 + 5, y - h / 2 + 5, w - 10, h - 10, 5, null, colors[1], 1.8);
    } else if (style === 'hay') {
      for (let i = 0; i < 22; i++) {
        const px = x + ((i * 37) % Math.max(1, w - 16)) - w / 2 + 8;
        const py = y + ((i * 23) % Math.max(1, h - 12)) - h / 2 + 6;
        g.strokeStyle = i % 2 ? 'rgba(250,231,168,.65)' : 'rgba(104,76,32,.35)';
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px + Math.cos(i * 1.7) * 7, py + Math.sin(i * 1.7) * 4);
        g.stroke();
      }
    } else {
      rr(g, x - w / 2 + 7, y - h / 2 + 7, w - 14, h - 14, 5, null, colors[1], 2.2);
      g.strokeStyle = colors[2];
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, y - h * 0.26); g.lineTo(x + w * 0.18, y); g.lineTo(x, y + h * 0.26); g.lineTo(x - w * 0.18, y); g.closePath();
      g.stroke();
      ellipse(g, x, y, w * 0.1, h * 0.11, colors[1]);
      ellipse(g, x, y, w * 0.045, h * 0.055, colors[2]);
    }
  }
  // franjes aan de korte kanten (niet bij ovalen)
  if (shape !== 'oval') {
    g.strokeStyle = colors[1];
    g.lineWidth = 1.5;
    for (let yy = y - h / 2 + 6; yy < y + h / 2 - 4; yy += 7) {
      g.beginPath();
      g.moveTo(x - w / 2, yy); g.lineTo(x - w / 2 - 5, yy + 1);
      g.moveTo(x + w / 2, yy); g.lineTo(x + w / 2 + 5, yy + 1);
      g.stroke();
    }
  }
  g.restore();
}

function drawDoorMat(g, I, inside, time) {
  if (I.exitEnabled === false) return;
  const ex = I.exitPoint.x, ey = I.exitPoint.y;
  const near = Math.hypot(inside.x - ex, inside.y - ey) < 58;
  const pulse = near ? 0.5 + 0.5 * Math.sin(time * 4) : 0;
  g.save();
  const w = 84, h = 26;
  rr(g, ex - w / 2, ey - h / 2, w, h, 7, shade('#2f6d63', near ? 0.12 + pulse * 0.16 : 0), '#d9b86a', 2.4);
  g.strokeStyle = 'rgba(255,244,214,.55)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(ex - 12, ey - 5); g.lineTo(ex, ey + 4); g.lineTo(ex + 12, ey - 5);
  g.stroke();
  g.strokeStyle = 'rgba(255,244,214,.32)';
  g.beginPath();
  g.moveTo(ex - 12, ey + 2); g.lineTo(ex, ey + 10); g.lineTo(ex + 12, ey + 2);
  g.stroke();
  g.restore();
}

function drawDoorFrame(g, I, inside, time) {
  // Bovenverdiepingen hebben geen buitendeur.
  if (I.exitEnabled === false) return;
  const d = I.door;
  const x0 = d.x - d.w / 2, y = I.h - WALL;
  // drempel
  rr(g, x0, y - 2, d.w, WALL + 2, 3, shade(I.wood, 0.08), 'rgba(50,34,20,.4)', 1.5);
  g.strokeStyle = 'rgba(60,40,24,.25)';
  g.lineWidth = 1.2;
  for (let x = x0 + 10; x < x0 + d.w - 4; x += 12) {
    g.beginPath(); g.moveTo(x, y + 1); g.lineTo(x, y + WALL - 3); g.stroke();
  }
  // deurposten
  rr(g, x0 - 5, y - 5, 10, WALL + 5, 3, I.wallTrim, 'rgba(50,34,20,.45)', 1.5);
  rr(g, x0 + d.w - 5, y - 5, 10, WALL + 5, 3, I.wallTrim, 'rgba(50,34,20,.45)', 1.5);
  // open deurblad naar buiten
  g.save();
  g.translate(x0 + d.w, I.h - 2);
  g.rotate(0.35);
  rr(g, 0, -4, 58, 9, 4, I.wood, 'rgba(50,34,20,.45)', 1.5);
  circle(g, 50, 0, 2.2, '#e9b44c');
  g.restore();
  // gloed op de drempel als je vlak bij de deur staat
  if (I.exitEnabled !== false && Math.hypot(inside.x - d.x, inside.y - I.exitPoint.y) < 58) {
    const a = 0.35 + 0.25 * Math.sin(time * 4);
    rr(g, x0 - 2, y - 2, d.w + 4, WALL + 4, 4, `rgba(255,220,130,${a * 0.22})`);
  }
}

function drawWindow(g, I, win, env, time) {
  const night = env ? env.night : 0;
  const w = win.w, h = 12;
  const x = win.x - w / 2, y = WALL / 2 - h / 2;
  g.save();
  // kozijn
  rr(g, x - 3, y - 3, w + 6, h + 6, 4, I.wallTrim, 'rgba(50,38,28,.5)', 1.5);
  // glas
  const gl = g.createLinearGradient(0, y, 0, y + h);
  if (I.theme === 'church') {
    gl.addColorStop(0, '#5c3c8a');
    gl.addColorStop(0.35, '#c94f68');
    gl.addColorStop(0.68, '#e8b84a');
    gl.addColorStop(1, '#3f7aa8');
  } else if (night > 0.4) {
    gl.addColorStop(0, '#243a63');
    gl.addColorStop(1, '#3d5b8a');
  } else {
    gl.addColorStop(0, '#a9dcf0');
    gl.addColorStop(0.55, '#d9f2f8');
    gl.addColorStop(1, '#8fc7dc');
  }
  g.fillStyle = gl;
  g.fillRect(x, y, w, h);
  if (night > 0.55) {
    for (let i = 0; i < 4; i++) {
      const sx = x + 6 + ((i * 17 + win.x) % (w - 12));
      const sy = y + 2 + ((i * 7 + win.x) % (h - 5));
      circle(g, sx, sy, 1, 'rgba(255,246,210,.85)');
    }
  } else {
    // wolkje
    ellipse(g, x + w * 0.3, y + h * 0.6, 8, 2.8, 'rgba(255,255,255,.65)');
    ellipse(g, x + w * 0.72, y + h * 0.4, 6, 2.2, 'rgba(255,255,255,.5)');
  }
  // kozijnlatten
  g.strokeStyle = 'rgba(255,250,238,.85)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(win.x, y); g.lineTo(win.x, y + h);
  g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2);
  g.stroke();
  // gordijntjes
  if (win.curtain !== 'none') {
    const col = win.curtain === 'sage' ? '#7fa085' : (win.curtain === 'coral' ? '#dc7d68' : '#efe0c2');
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x - 5, y - 2); g.lineTo(x + 10, y - 2); g.quadraticCurveTo(x + 1, y + h * 0.6, x - 5, y + h + 3); g.closePath(); g.fill();
    g.beginPath();
    g.moveTo(x + w + 5, y - 2); g.lineTo(x + w - 10, y - 2); g.quadraticCurveTo(x + w - 1, y + h * 0.6, x + w + 5, y + h + 3); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(60,40,28,.3)';
    g.lineWidth = 1;
    g.stroke();
  }
  g.restore();
}

function drawWallArt(g, I, art, env) {
  const x = art.x - art.w / 2, y = WALL / 2 - 7, w = art.w, h = 14;
  g.save();
  rr(g, x, y, w, h, 2.5, '#7a5a3a', 'rgba(40,26,16,.6)', 1.5);
  rr(g, x + 3, y + 3, w - 6, h - 6, 1.5, '#f7ecd6');
  const cx = art.x, cy = y + h / 2, s = 4;
  if (art.motif === 'landscape') {
    g.fillStyle = '#a9d3c4'; g.fillRect(x + 3, y + 3, w - 6, h - 6);
    ellipse(g, cx - 5, cy + 2, 6, 2.6, '#79ad7a');
    ellipse(g, cx + 6, cy + 2.5, 5, 2.2, '#5f9168');
    circle(g, cx + 6, cy - 1.5, 2, '#f2c14e');
  } else if (art.motif === 'sun') {
    circle(g, cx, cy, 4.2, '#f2b33d');
    g.strokeStyle = '#e09a2e'; g.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const a = i * PI / 4;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5); g.lineTo(cx + Math.cos(a) * 6.5, cy + Math.sin(a) * 6.5); g.stroke();
    }
  } else if (art.motif === 'boat') {
    g.fillStyle = '#bfe2ec'; g.fillRect(x + 3, y + 3, w - 6, h - 6);
    g.fillStyle = '#eef4f4'; g.beginPath(); g.moveTo(cx, cy - 3); g.lineTo(cx + 5, cy + 2); g.lineTo(cx - 4, cy + 2); g.closePath(); g.fill();
    g.strokeStyle = '#7a5a3a'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - 6, cy + 3); g.lineTo(cx + 6, cy + 3); g.stroke();
  } else if (art.motif === 'flowers') {
    for (let i = 0; i < 3; i++) {
      circle(g, cx - 5 + i * 5, cy - 1 + (i % 2) * 2, 2.4, i % 2 ? '#e57c8e' : '#f2c14e');
      g.strokeStyle = '#4f8f5c'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx - 5 + i * 5, cy + 1); g.lineTo(cx - 5 + i * 5, cy + 5); g.stroke();
    }
  } else if (art.motif === 'clock') {
    circle(g, cx, cy, 4.8, '#fff6e2', '#7a5a3a', 1.4);
    g.strokeStyle = '#6b4327'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy - 3); g.moveTo(cx, cy); g.lineTo(cx + 2.5, cy + 1); g.stroke();
  } else if (art.motif === 'portrait') {
    circle(g, cx, cy - 1.5, 2.8, '#f0c49d');
    ellipse(g, cx, cy + 4, 5, 3, art.color);
  } else if (art.motif === 'map') {
    g.fillStyle = '#f1e3c2'; g.fillRect(x + 3, y + 3, w - 6, h - 6);
    g.strokeStyle = '#8f6b45'; g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x + 6, y + 5); g.lineTo(x + w - 6, y + h - 5);
    g.moveTo(x + w - 7, y + 5); g.lineTo(x + 6, y + h - 5);
    g.stroke();
    circle(g, cx, cy, 1.6, '#c94b3f');
  } else if (art.motif === 'cross') {
    g.fillStyle = '#f4ead6'; g.fillRect(x + 3, y + 3, w - 6, h - 6);
    g.strokeStyle = '#a5763e'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(cx, y + 3); g.lineTo(cx, y + h - 3);
    g.moveTo(cx - 5, cy - 1.5); g.lineTo(cx + 5, cy - 1.5); g.stroke();
  } else {
    ellipse(g, cx, cy, s, 2.8, art.color);
    ellipse(g, cx + 3, cy - 2, 2, 2, '#fff4e0');
  }
  g.restore();
}

function drawWindowBeams(g, I, day) {
  if (day < 0.35) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const win of I.windows) {
    const x = win.x, half = win.w / 2;
    const gr = g.createLinearGradient(0, WALL, 0, WALL + 120);
    gr.addColorStop(0, `rgba(255,244,200,${0.12 * day})`);
    gr.addColorStop(1, 'rgba(255,244,200,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x - half, WALL);
    g.lineTo(x + half, WALL);
    g.lineTo(x + half * 1.55, WALL + 120);
    g.lineTo(x - half * 1.55, WALL + 120);
    g.closePath();
    g.fill();
  }
  g.restore();
}

/* ------------------------------------------------------------------ */
/*  Meubels                                                            */
/* ------------------------------------------------------------------ */

function drawInteriorItem(g, it, I, time, night) {
  switch (it.type) {
    case 'counter': return drawCounter(g, it, I);
    case 'shelf': case 'bookshelf': return drawShelf(g, it, I, it.type === 'bookshelf' ? 'books' : it.kind);
    case 'display': return drawDisplay(g, it, I);
    case 'roundTable': return drawRoundTable(g, it, I);
    case 'table': case 'diningTable': return drawRectTable(g, it, I);
    case 'desk': return drawDesk(g, it, I);
    case 'coffeeTable': return drawCoffeeTable(g, it, I);
    case 'sofa': return drawSofa(g, it);
    case 'armchair': return drawArmchair(g, it);
    case 'bed': return drawBed(g, it, I);
    case 'wardrobe': return drawWardrobe(g, it, I);
    case 'fireplace': return drawFireplace(g, it, I, time);
    case 'cabinet': return drawCabinet(g, it, I);
    case 'crate': return drawCrate(g, it, I);
    case 'barrel': return drawBarrel(g, it);
    case 'haybale': return drawHaybale(g, it);
    case 'bench': return drawBench(g, it, I);
    case 'plant': return drawPlant(g, it, time);
    case 'floorLamp': return drawFloorLamp(g, it, I, time, night);
    case 'toyBox': return drawToyBox(g, it);
    case 'coatRack': return drawCoatRack(g, it, I);
    case 'fishTank': return drawFishTank(g, it, time);
    case 'screen': return drawScreen(g, it, I);
    case 'flowerTable': return drawFlowerTable(g, it, I);
    case 'oven': return drawOven(g, it, I, time);
    case 'trough': return drawTrough(g, it, I);
    case 'wateringCan': return drawWateringCan(g, it);
    case 'fileStack': return drawFileStack(g, it);
    case 'surfboard': return drawSurfboard(g, it);
    case 'woodpile': return drawWoodpile(g, it);
    case 'wheelbarrow': return drawWheelbarrow(g, it);
    case 'flagStand': return drawFlagStand(g, it);
    case 'elevator': return drawElevator(g, it, I, time);
    case 'stairs': return drawStairs(g, it, I, time);
    default: return;
  }
}

function drawElevator(g, it, I, time) {
  const { x, y, w, h } = box(it);
  const up = it.direction !== 'down';
  g.save();
  // Schacht in de zijwand: omlijsting loopt door in de muur, geen losse doos.
  g.fillStyle = 'rgba(18,24,26,.32)';
  g.fillRect(2, y - 7, WALL + 12, h + 14);
  rr(g, WALL - 6, y - 8, w + 18, h + 16, 5, shade(I.wallTrim, -0.10), 'rgba(40,28,20,.5)', 1.8);
  rr(g, x - 1, y - 1, w + 2, h + 2, 4, '#4f5a5e', 'rgba(20,24,26,.55)', 1.8);
  rr(g, x + 3, y + 3, w - 6, h - 6, 3, '#a8b8bb', 'rgba(40,48,52,.5)', 1.4);
  const dw = (w - 14) / 2;
  rr(g, x + 6, y + 6, dw, h - 12, 2, '#dbe6e8', 'rgba(50,60,64,.45)', 1.2);
  rr(g, x + 7 + dw, y + 6, dw, h - 12, 2, '#cbd8db', 'rgba(50,60,64,.45)', 1.2);
  g.strokeStyle = 'rgba(60,72,76,.4)';
  g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(x + 7 + dw, y + 7); g.lineTo(x + 7 + dw, y + h - 7); g.stroke();
  // knoppenpaneel op de wand naast de lift
  rr(g, 4, y + h / 2 - 11, 7, 22, 2, '#68767a', 'rgba(30,36,38,.5)', 1);
  circle(g, 7.5, y + h / 2 - 4, 1.8, up ? '#ffd166' : '#c8d2d4');
  circle(g, 7.5, y + h / 2 + 4, 1.8, up ? '#c8d2d4' : '#ffd166');
  // indicatielampje en richtingpijl
  const glow = 0.5 + 0.5 * Math.sin(time * 4 + it.x);
  circle(g, x + w - 10, y + 9, 2.6, `rgba(255,211,105,${0.55 + glow * 0.4})`);
  g.strokeStyle = I.accent || '#ffd166';
  g.lineWidth = 2.2;
  g.lineCap = 'round';
  const ax = it.x, ay = it.y + 1;
  g.beginPath();
  if (up) {
    g.moveTo(ax - 6, ay + 4); g.lineTo(ax, ay - 4); g.lineTo(ax + 6, ay + 4);
  } else {
    g.moveTo(ax - 6, ay - 4); g.lineTo(ax, ay + 4); g.lineTo(ax + 6, ay - 4);
  }
  g.stroke();
  g.restore();
}

function drawStairs(g, it, I, time) {
  const { x, y, w, h } = box(it);
  const up = it.direction !== 'down';
  g.save();
  // Trapgat dat in de zijwand is uitgespaard, met een stevige wandboom links.
  g.fillStyle = 'rgba(18,22,18,.30)';
  g.fillRect(2, y - 6, WALL + 10, h + 12);
  rr(g, WALL - 6, y - 7, w + 16, h + 14, 4, shade(I.wallTrim, -0.12), 'rgba(40,28,20,.48)', 1.8);
  rr(g, x, y, w, h, 4, shade(I.wood, -0.20), 'rgba(50,34,20,.52)', 1.8);
  const steps = 6;
  for (let i = 0; i < steps; i++) {
    const sy = y + 3 + i * ((h - 6) / steps);
    const inset = up ? i * 1.8 : (steps - 1 - i) * 1.8;
    rr(g, x + 3, sy, w - 6 - inset, (h - 6) / steps - 1.3, 1.4,
      i % 2 ? shade(I.wood, 0.14) : shade(I.wood, 0.04), 'rgba(50,34,20,.32)', 1);
  }
  // wandboom links tegen de muur en leuning rechts
  rr(g, x - 4, y - 2, 6, h + 4, 2, shade(I.wood, -0.28), 'rgba(40,26,16,.55)', 1.4);
  g.strokeStyle = '#6f5138';
  g.lineWidth = 2.4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x + w - 3, y + 5); g.lineTo(x + w - 3, y + h - 5);
  g.stroke();
  // richtingpijl
  g.strokeStyle = I.accent || '#ffd166';
  g.lineWidth = 2;
  const ax = it.x, ay = it.y;
  g.beginPath();
  if (up) {
    g.moveTo(ax - 5, ay + 4); g.lineTo(ax + 5, ay + 4); g.moveTo(ax, ay + 4); g.lineTo(ax, ay - 5);
    g.moveTo(ax - 4, ay - 1); g.lineTo(ax, ay - 5); g.lineTo(ax + 4, ay - 1);
  } else {
    g.moveTo(ax - 5, ay - 4); g.lineTo(ax + 5, ay - 4); g.moveTo(ax, ay - 4); g.lineTo(ax, ay + 5);
    g.moveTo(ax - 4, ay + 1); g.lineTo(ax, ay + 5); g.lineTo(ax + 4, ay + 1);
  }
  g.stroke();
  g.restore();
}

function box(it) {
  return { x: it.x - it.w / 2, y: it.y - it.h / 2, w: it.w, h: it.h };
}

function drawCounter(g, it, I) {
  const { x, y, w, h } = box(it);
  const kind = it.kind || 'shop';
  const body = kind === 'fish' ? '#cfd9d8' : (kind === 'icecream' ? '#f3c9d0' : I.wood);
  const top = kind === 'fish' ? '#e7efee' : (kind === 'icecream' ? '#fff1f2' : shade(I.wood, 0.18));
  g.save();
  shadowBox(g, x, y, w, h, 7);
  rr(g, x, y, w, h, 7, body, 'rgba(50,34,20,.45)', 1.8);
  rr(g, x + 4, y + 3, w - 8, h - 10, 5, top);
  // voorrand
  g.fillStyle = 'rgba(40,24,12,.14)';
  g.fillRect(x + 4, y + h - 9, w - 8, 4);
  const midY = y + (h - 8) * 0.48;
  if (kind === 'kitchen') {
    // gootsteen links, fornuis rechts
    const sx = x + w * 0.22;
    rr(g, sx - 17, y + 7, 34, h - 20, 4, '#b9c6c9', 'rgba(60,70,70,.5)', 1.5);
    rr(g, sx - 12, y + 11, 24, h - 28, 3, '#8fa5aa');
    g.strokeStyle = '#6b7f84'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(sx, y + 11); g.lineTo(sx, y + 5); g.quadraticCurveTo(sx + 15, y + 5, sx + 17, y + 11); g.stroke();
    const stx = x + w * 0.72;
    rr(g, stx - 20, y + 7, 40, h - 20, 4, '#4f5a5e', 'rgba(20,24,26,.5)', 1.5);
    circle(g, stx - 9, y + 15, 4.2, '#2f373a', '#7d8b8f', 1);
    circle(g, stx + 9, y + 15, 4.2, '#2f373a', '#7d8b8f', 1);
    circle(g, stx - 9, y + 24, 3.4, '#2f373a');
    circle(g, stx + 9, y + 24, 3.4, '#2f373a');
    circle(g, stx - 9, y + 15, 1.6, '#e07a5f');
    circle(g, stx + 9, y + 15, 1.6, '#e07a5f');
  } else if (kind === 'bakery') {
    rr(g, x + 8, y + 6, w - 16, h - 20, 5, '#e8d0a8');
    for (let i = 0; i < 5; i++) {
      const bx = x + 20 + i * ((w - 40) / 4);
      ellipse(g, bx + 2, midY + 3, 12, 5, 'rgba(100,60,25,.2)');
      ellipse(g, bx, midY, 12, 6, i % 2 ? '#c98a45' : '#dba25a', i % 2 ? 0.3 : -0.2);
      g.strokeStyle = 'rgba(120,72,30,.5)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(bx - 5, midY - 2); g.lineTo(bx + 1, midY + 1); g.stroke();
    }
  } else if (kind === 'cake') {
    circle(g, x + w * 0.28, midY, 14, '#fff4e0', '#c9a26b', 1.6);
    circle(g, x + w * 0.28, midY, 9, '#e9a5b5');
    circle(g, x + w * 0.28, midY, 4, '#fff0f2');
    circle(g, x + w * 0.28, midY - 5, 2, '#d94f4f');
    rr(g, x + w * 0.44, midY - 2, 18, 12, 4, '#d9e4e6', 'rgba(80,90,90,.5)', 1.3);
    g.strokeStyle = '#8fa5aa'; g.lineWidth = 2;
    g.beginPath(); g.arc(x + w * 0.44 + 9, midY - 4, 6, 0, PI); g.stroke();
    circle(g, x + w * 0.68, midY, 6, '#fff7e8', '#c9a26b', 1.4);
    circle(g, x + w * 0.78, midY + 2, 5, '#fff7e8', '#c9a26b', 1.4);
  } else if (kind === 'fish') {
    rr(g, x + 8, y + 5, w - 16, h - 18, 5, '#eef6f6');
    for (let i = 0; i < 4; i++) {
      const fx = x + 24 + i * ((w - 52) / 3);
      g.save();
      g.translate(fx, midY + (i % 2 ? 3 : -1));
      g.rotate(i % 2 ? 0.25 : -0.2);
      ellipse(g, 3, 0, 11, 4.5, 'rgba(70,90,100,.2)');
      ellipse(g, 0, 0, 11, 4.6, i % 2 ? '#8fb6c4' : '#a9cad3');
      g.beginPath(); g.moveTo(10, 0); g.lineTo(17, -5); g.lineTo(17, 5); g.closePath();
      g.fillStyle = i % 2 ? '#759fae' : '#8eb3be'; g.fill();
      circle(g, -6, -1, 1.1, '#2f4048');
      g.restore();
    }
  } else if (kind === 'florist') {
    for (let i = 0; i < 4; i++) {
      const fx = x + 22 + i * ((w - 44) / 3);
      rr(g, fx - 8, midY - 3, 16, 13, 3, i % 2 ? '#3f8f8c' : '#c9b18a', 'rgba(50,40,30,.4)', 1.2);
      const cols = ['#e9768e', '#f2c14e', '#c69be0', '#f08a5c'];
      circle(g, fx - 4, midY - 8, 6, cols[i % 4]);
      circle(g, fx + 4, midY - 6, 5.5, cols[(i + 1) % 4]);
      circle(g, fx, midY - 10, 5, cols[(i + 2) % 4]);
      circle(g, fx, midY - 4, 2.2, '#4f8f5c');
    }
  } else if (kind === 'icecream') {
    const cols = ['#f3b6c5', '#fff0c9', '#bfe5cf', '#c8a27a', '#d9b8ee'];
    for (let i = 0; i < 5; i++) {
      const fx = x + 18 + i * ((w - 36) / 4);
      circle(g, fx, midY, 10, '#eef2f2', '#a9b8b8', 1.3);
      circle(g, fx, midY - 1, 7.5, cols[i]);
      circle(g, fx - 2, midY - 4, 2, 'rgba(255,255,255,.65)');
    }
  } else if (kind === 'bar') {
    for (let i = 0; i < 6; i++) {
      const bx = x + 17 + i * ((w - 34) / 5);
      const cols = ['#3f8f8c', '#e07a5f', '#d9a441', '#7a9a6a', '#b26a7d', '#4f6b8f'];
      rr(g, bx - 4, midY - 10, 8, 18, 3, cols[i], 'rgba(40,30,20,.4)', 1);
      rr(g, bx - 1.5, midY - 14, 3, 6, 1.5, '#e8e1d2');
    }
    circle(g, x + w - 18, midY + 1, 6, 'rgba(210,235,240,.65)', '#8fa5aa', 1.4);
  } else if (kind === 'register') {
    rr(g, x + 20, midY - 8, 28, 18, 4, '#5d6f78', 'rgba(20,30,34,.5)', 1.5);
    rr(g, x + 24, midY - 6, 20, 7, 2, '#b9e0de');
    for (let i = 0; i < 3; i++) circle(g, x + 27 + i * 6, midY + 6, 1.8, '#e9e2d2');
    rr(g, x + w - 48, midY - 6, 24, 15, 3, '#d9b86a', 'rgba(90,64,24,.4)', 1.2);
    circle(g, x + w - 30, midY - 1, 2.5, '#fff2c2');
  } else {
    for (let i = 0; i < 3; i++) {
      const bx = x + 24 + i * ((w - 48) / 2);
      rr(g, bx - 12, midY - 7, 24, 15, 4, ['#d9a441', '#c96a55', '#6f8f68'][i], 'rgba(50,34,20,.4)', 1.2);
    }
  }
  g.restore();
}

function drawShelf(g, it, I, kind) {
  const { x, y, w, h } = box(it);
  const vertical = h > w;
  g.save();
  shadowBox(g, x, y, w, h, 5);
  rr(g, x, y, w, h, 5, shade(I.wood, -0.06), 'rgba(50,34,20,.48)', 1.6);
  rr(g, x + 3, y + 3, w - 6, h - 6, 4, 'rgba(40,26,14,.16)');
  const cols = ['#e07a5f', '#3f8f8c', '#e9b44c', '#8fa86a', '#b26a7d', '#6f83a8', '#f0e2c8'];
  if (vertical) {
    const n = Math.max(2, Math.floor((h - 14) / 20));
    for (let i = 0; i < n; i++) {
      const sy = y + 14 + i * ((h - 22) / Math.max(1, n - 1));
      drawShelfSlot(g, it.x - 5, sy - 6, w - 18, 13, kind, cols, i);
    }
  } else {
    const n = Math.max(2, Math.floor((w - 14) / 20));
    for (let i = 0; i < n; i++) {
      const sx = x + 14 + i * ((w - 24) / Math.max(1, n - 1));
      drawShelfSlot(g, sx - 6, it.y - 4, 13, h - 16, kind, cols, i);
    }
  }
  g.restore();
}

function drawShelfSlot(g, x, y, w, h, kind, cols, i) {
  if (kind === 'books' || kind === 'files') {
    rr(g, x, y, w, h, 1.5, cols[i % cols.length], 'rgba(30,20,12,.3)', 1);
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.fillRect(x + 2, y + 2, w - 4, 2);
  } else if (kind === 'plants') {
    circle(g, x + w / 2, y + h / 2, Math.min(w, h) * 0.44, i % 2 ? '#5fa36a' : '#4f8f5c');
    circle(g, x + w / 2 - 2, y + h / 2 - 2, Math.min(w, h) * 0.16, 'rgba(255,255,255,.25)');
  } else if (kind === 'bread') {
    ellipse(g, x + w / 2, y + h / 2, w * 0.5, h * 0.38, i % 2 ? '#c98a45' : '#dba25a');
  } else if (kind === 'fish') {
    ellipse(g, x + w / 2, y + h / 2, w * 0.48, h * 0.3, i % 2 ? '#8fb6c4' : '#a9cad3');
  } else if (kind === 'clothes') {
    rr(g, x, y, w, h, 2.5, cols[(i + 2) % cols.length], 'rgba(40,28,20,.25)', 1);
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(x + 2, y + h * 0.4); g.lineTo(x + w - 2, y + h * 0.4); g.stroke();
  } else if (kind === 'jars' || kind === 'bottles') {
    rr(g, x + 1, y + 2, w - 2, h - 3, 3, cols[(i + 1) % cols.length], 'rgba(40,28,20,.28)', 1);
    rr(g, x + w * 0.3, y, w * 0.4, 3, 1, '#e9dfc8');
  } else if (kind === 'tools') {
    g.strokeStyle = '#8b9498'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(x + 2, y + h - 2); g.lineTo(x + w - 2, y + 2); g.stroke();
    g.strokeStyle = cols[i % cols.length]; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x + 2, y + h - 2); g.lineTo(x + w * 0.45, y + h * 0.55); g.stroke();
  } else {
    rr(g, x, y, w, h, 2.5, cols[(i + 3) % cols.length], 'rgba(40,28,20,.25)', 1);
    g.fillStyle = 'rgba(255,255,255,.32)';
    g.fillRect(x + 2, y + 3, w - 4, 3);
  }
}

function drawDisplay(g, it, I) {
  const { x, y, w, h } = box(it);
  const kind = it.kind || 'goods';
  g.save();
  shadowBox(g, x, y, w, h, 6);
  rr(g, x, y, w, h, 6, '#d5dedd', 'rgba(50,60,62,.5)', 1.7);
  rr(g, x + 4, y + 4, w - 8, h - 8, 4, 'rgba(226,246,248,.8)');
  if (kind === 'fish') {
    for (let i = 0; i < 4; i++) {
      const fx = x + 20 + i * ((w - 40) / 3);
      ellipse(g, fx, y + h / 2, 12, 5, i % 2 ? '#8fb6c4' : '#a9cad3');
      circle(g, fx - 7, y + h / 2 - 1, 1.1, '#2f4048');
    }
  } else if (kind === 'icecream') {
    const cols = ['#f3b6c5', '#fff0c9', '#bfe5cf', '#c8a27a', '#d9b8ee'];
    for (let i = 0; i < 5; i++) {
      const fx = x + 17 + i * ((w - 34) / 4);
      circle(g, fx, y + h / 2, 8, '#ffffff', '#b9c8c8', 1.2);
      circle(g, fx, y + h / 2 - 1, 6, cols[i]);
    }
  } else if (kind === 'bread' || kind === 'cake') {
    for (let i = 0; i < 4; i++) {
      const fx = x + 18 + i * ((w - 36) / 3);
      ellipse(g, fx, y + h / 2, 11, 5.5, kind === 'cake' ? (i % 2 ? '#f0b6c5' : '#fff0dc') : (i % 2 ? '#c98a45' : '#dba25a'));
      if (kind === 'cake') circle(g, fx, y + h / 2 - 2, 2.2, '#d94f4f');
    }
  } else if (kind === 'clothes') {
    const cols = ['#e07a5f', '#3f8f8c', '#e9b44c', '#9a7ab8', '#c98a70'];
    for (let i = 0; i < 4; i++) {
      const fx = x + 15 + i * ((w - 30) / 3);
      rr(g, fx - 8, y + 8, 16, h - 16, 3, cols[i], 'rgba(40,28,20,.25)', 1);
    }
  } else if (kind === 'books') {
    const cols = ['#e07a5f', '#3f8f8c', '#e9b44c', '#8fa86a', '#b26a7d'];
    for (let i = 0; i < 6; i++) {
      rr(g, x + 10 + i * ((w - 20) / 5) - 4, y + 9, 8, h - 18, 1.5, cols[i % cols.length]);
    }
  } else {
    for (let i = 0; i < 4; i++) {
      const fx = x + 18 + i * ((w - 36) / 3);
      rr(g, fx - 9, y + 9, 18, h - 18, 3, ['#d9a441', '#c96a55', '#6f8f68', '#4f6f8f'][i], 'rgba(30,24,18,.3)', 1);
    }
  }
  g.strokeStyle = 'rgba(255,255,255,.6)';
  g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(x + 10, y + h - 9); g.lineTo(x + w - 18, y + 9); g.stroke();
  g.restore();
}

function drawRoundTable(g, it, I) {
  g.save();
  const r = Math.min(it.w, it.h) * 0.34;
  shadowBox(g, it.x - it.w / 2, it.y - it.h / 2, it.w, it.h, 10);
  // krukjes rond de tafel
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + i * PI / 2;
    const sx = it.x + Math.cos(a) * r * 1.55, sy = it.y + Math.sin(a) * r * 1.55;
    circle(g, sx + 1, sy + 2, 9, 'rgba(20,30,24,.2)');
    circle(g, sx, sy, 8.5, shade(it.color || I.wood, -0.2), 'rgba(50,34,20,.4)', 1.2);
    circle(g, sx, sy, 5.5, shade(it.color || I.wood, 0.12));
  }
  if (it.parasol) {
    // gestreepte parasol boven de tafel
    const pr = r * 2.25;
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.moveTo(it.x, it.y);
      g.arc(it.x, it.y, pr, i * PI / 4, (i + 1) * PI / 4);
      g.closePath();
      g.fillStyle = i % 2 ? '#fff4e2' : (it.color || I.accent);
      g.fill();
    }
    circle(g, it.x, it.y, 4, '#7a5a3a');
    return g.restore();
  }
  circle(g, it.x + 2, it.y + 3, r + 2, 'rgba(20,30,24,.18)');
  circle(g, it.x, it.y, r, it.color || I.wood, 'rgba(50,34,20,.45)', 1.8);
  circle(g, it.x, it.y, r - 5, shade(it.color || I.wood, 0.16));
  if (it.cups) {
    circle(g, it.x - r * 0.3, it.y - r * 0.2, r * 0.2, '#fff8ea', '#b9a88a', 1.2);
    circle(g, it.x + r * 0.32, it.y + r * 0.24, r * 0.2, '#fff8ea', '#b9a88a', 1.2);
    circle(g, it.x - r * 0.3, it.y - r * 0.2, r * 0.09, '#c98a5a');
    circle(g, it.x + r * 0.32, it.y + r * 0.24, r * 0.09, '#6f6f6f');
  } else {
    circle(g, it.x, it.y, r * 0.18, I.accent);
  }
  g.restore();
}

function drawRectTable(g, it, I) {
  const { x, y, w, h } = box(it);
  g.save();
  shadowBox(g, x, y, w, h, 8);
  // stoelen rond de tafel
  const chairs = it.chairs || 2;
  if (chairs >= 4) {
    rr(g, x + 16, y - 10, 24, 12, 4, shade(I.wood, -0.2), 'rgba(50,34,20,.4)', 1.2);
    rr(g, x + w - 40, y - 10, 24, 12, 4, shade(I.wood, -0.2), 'rgba(50,34,20,.4)', 1.2);
    rr(g, x + 16, y + h - 2, 24, 12, 4, shade(I.wood, -0.2), 'rgba(50,34,20,.4)', 1.2);
    rr(g, x + w - 40, y + h - 2, 24, 12, 4, shade(I.wood, -0.2), 'rgba(50,34,20,.4)', 1.2);
  } else {
    rr(g, x + w / 2 - 24, y + h - 2, 48, 11, 4, shade(I.wood, -0.2), 'rgba(50,34,20,.4)', 1.2);
  }
  rr(g, x, y, w, h, 8, it.color || I.wood, 'rgba(50,34,20,.45)', 1.8);
  rr(g, x + 5, y + 5, w - 10, h - 10, 5, shade(it.color || I.wood, 0.16));
  if (it.papers) {
    rr(g, x + 16, y + 14, 26, 20, 2, '#fff7e6', 'rgba(120,100,70,.4)', 1);
    rr(g, x + w - 42, y + h - 30, 24, 16, 2, '#fff7e6', 'rgba(120,100,70,.4)', 1);
  } else {
    circle(g, x + w * 0.38, y + h * 0.5, 8, '#fff8ea', '#c9b898', 1.2);
    circle(g, x + w * 0.38, y + h * 0.5, 4, '#d9a441');
  }
  g.restore();
}

function drawDesk(g, it, I) {
  const { x, y, w, h } = box(it);
  g.save();
  shadowBox(g, x, y, w, h, 6);
  rr(g, x + w / 2 - 22, y + h - 2, 44, 10, 4, shade(I.wood, -0.28), 'rgba(40,26,14,.4)', 1.2);
  rr(g, x, y, w, h, 6, it.kind === 'workbench' ? I.wood : shade(I.wood, 0.02), 'rgba(50,34,20,.48)', 1.8);
  rr(g, x + 5, y + 5, w - 10, h - 12, 4, shade(I.wood, 0.18));
  if (it.kind === 'office') {
    rr(g, x + w * 0.22, y + 12, 34, 22, 3, '#3f4f5a', 'rgba(20,30,34,.5)', 1.4);
    rr(g, x + w * 0.22 + 4, y + 15, 26, 15, 2, '#bfe3e2');
    rr(g, x + w * 0.66, y + 14, 26, 22, 2, '#fff7e6', 'rgba(120,100,70,.35)', 1);
    for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(110,90,60,.35)'; g.fillRect(x + w * 0.66 + 4, y + 18 + i * 5, 18, 1.5); }
    circle(g, x + w * 0.55, y + h - 18, 5, '#e9dfce', '#8f7f6a', 1.2);
  } else if (it.kind === 'map') {
    rr(g, x + w * 0.18, y + 11, w * 0.54, h - 24, 3, '#f1e3c2', 'rgba(120,94,58,.4)', 1.2);
    g.strokeStyle = '#7a9a9a'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(x + w * 0.22, y + h * 0.58); g.quadraticCurveTo(x + w * 0.48, y + 14, x + w * 0.68, y + h * 0.42); g.stroke();
    circle(g, x + w * 0.44, y + h * 0.52, 2.5, '#c94b3f');
    circle(g, x + w * 0.82, y + h * 0.58, 7, '#fff4dc', '#8f7f6a', 1.2);
  } else if (it.kind === 'workbench') {
    rr(g, x + 14, y + 12, 30, 8, 2, '#8b9498');
    rr(g, x + 16, y + 22, 22, 6, 2, '#b9825a');
    circle(g, x + w * 0.68, y + h * 0.5, 11, '#c9b18a', '#7a5a3a', 1.4);
    circle(g, x + w * 0.68, y + h * 0.5, 5, '#8f7f6a');
    rr(g, x + w * 0.84, y + 12, 16, 24, 3, '#6f8f68');
  } else {
    rr(g, x + w * 0.24, y + 10, 28, 22, 2, '#fff7e6', 'rgba(120,100,70,.35)', 1);
  }
  g.restore();
}

function drawCoffeeTable(g, it, I) {
  const { x, y, w, h } = box(it);
  g.save();
  shadowBox(g, x, y, w, h, 7);
  rr(g, x, y, w, h, 7, I.wood, 'rgba(50,34,20,.45)', 1.6);
  rr(g, x + 4, y + 4, w - 8, h - 8, 4, shade(I.wood, 0.18));
  rr(g, x + 10, y + 9, 20, 14, 2, '#fff0dc', 'rgba(120,90,50,.35)', 1);
  rr(g, x + 15, y + 12, 20, 14, 2, '#3f8f8c', 'rgba(40,60,58,.4)', 1);
  circle(g, x + w - 15, y + h * 0.5, 6, '#fff8ea', '#c9b898', 1.2);
  circle(g, x + w - 15, y + h * 0.5, 3, '#9a6b43');
  g.restore();
}

function drawSofa(g, it) {
  const { x, y, w, h } = box(it);
  const col = it.color || '#3f8f8c';
  g.save();
  shadowBox(g, x, y, w, h, 8);
  rr(g, x, y, w, h, 8, shade(col, -0.12), 'rgba(30,36,32,.45)', 1.8);
  rr(g, x + 4, y + 3, w - 8, h * 0.46, 5, shade(col, 0.08));
  const n = 3;
  for (let i = 0; i < n; i++) {
    const cw = (w - 14) / n;
    rr(g, x + 7 + i * cw, y + h * 0.42, cw - 3, h * 0.48, 4, col, 'rgba(30,36,32,.25)', 1);
  }
  rr(g, x + 1, y + 4, 7, h - 8, 3, shade(col, -0.18));
  rr(g, x + w - 8, y + 4, 7, h - 8, 3, shade(col, -0.18));
  rr(g, x + 14, y + 8, 15, 13, 4, '#f2c14e', 'rgba(80,50,10,.35)', 1);
  g.restore();
}

function drawArmchair(g, it) {
  const { x, y, w, h } = box(it);
  const col = it.color || '#c96a55';
  g.save();
  shadowBox(g, x, y, w, h, 7);
  rr(g, x, y, w, h, 7, shade(col, -0.12), 'rgba(30,36,32,.45)', 1.6);
  rr(g, x + 4, y + 3, w - 8, h * 0.45, 4, shade(col, 0.08));
  rr(g, x + 6, y + h * 0.42, w - 12, h * 0.48, 4, col);
  rr(g, x + 1, y + 4, 6, h - 8, 3, shade(col, -0.18));
  rr(g, x + w - 7, y + 4, 6, h - 8, 3, shade(col, -0.18));
  g.restore();
}

function drawBed(g, it, I) {
  const { x, y, w, h } = box(it);
  const blanket = it.blanket || '#e08a6a';
  g.save();
  shadowBox(g, x, y, w, h, 7);
  rr(g, x, y, w, h, 7, I.wood, 'rgba(50,34,20,.5)', 1.8);
  rr(g, x + 5, y + 5, w - 10, h - 10, 5, '#f7efe0');
  rr(g, x + 3, y + 3, w - 6, 18, 4, shade(I.wood, -0.2));
  rr(g, x + w * 0.18, y + 10, w * 0.28, 20, 5, '#fffaf0', 'rgba(120,100,70,.3)', 1.2);
  rr(g, x + w * 0.54, y + 10, w * 0.28, 20, 5, '#fffaf0', 'rgba(120,100,70,.3)', 1.2);
  rr(g, x + 5, y + h * 0.38, w - 10, h * 0.58, 5, blanket, 'rgba(50,34,20,.3)', 1.4);
  rr(g, x + 5, y + h * 0.38, w - 10, 12, 4, shade(blanket, 0.18));
  g.strokeStyle = 'rgba(255,255,255,.24)'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(x + 10, y + h * 0.58); g.lineTo(x + w - 10, y + h * 0.58); g.stroke();
  g.restore();
}

function drawWardrobe(g, it, I) {
  const { x, y, w, h } = box(it);
  const col = it.color || I.wood;
  g.save();
  shadowBox(g, x, y, w, h, 5);
  rr(g, x, y, w, h, 5, col, 'rgba(50,34,20,.48)', 1.7);
  rr(g, x + 4, y + 4, w - 8, h - 8, 3, shade(col, 0.1));
  g.strokeStyle = 'rgba(50,34,20,.4)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(it.x, y + 4); g.lineTo(it.x, y + h - 4); g.stroke();
  circle(g, it.x - 5, it.y, 2, '#e9b44c');
  circle(g, it.x + 5, it.y, 2, '#e9b44c');
  rr(g, x + 10, y + 6, w - 20, 4, 2, 'rgba(255,255,255,.2)');
  g.restore();
}

function drawFireplace(g, it, I, time) {
  const { x, y, w, h } = box(it);
  g.save();
  shadowBox(g, x, y, w, h, 5);
  rr(g, x, y, w, h, 5, '#b7aa98', 'rgba(50,40,32,.5)', 1.8);
  for (let i = 0; i < 5; i++) {
    rr(g, x + 4 + i * ((w - 12) / 4), y + 4, (w - 16) / 4 - 2, 8, 2, 'rgba(255,255,255,.16)');
  }
  rr(g, it.x - w * 0.28, y + h * 0.28, w * 0.56, h * 0.58, 4, '#3a2b24', 'rgba(20,14,12,.6)', 1.4);
  const fl = 0.65 + 0.25 * Math.sin(time * 7 + it.x);
  rr(g, it.x - w * 0.18, y + h * 0.5, w * 0.36, h * 0.34, 4, '#d9662f');
  ellipse(g, it.x, y + h * 0.58, w * 0.1 * fl, h * 0.22 * fl, '#ffcf5a');
  ellipse(g, it.x - w * 0.06, y + h * 0.60, w * 0.05, h * 0.14, '#fff0b0');
  circle(g, it.x, y + h * 0.5, 3, 'rgba(255,220,140,.5)');
  // vloerkleedje/plateau voor de haard
  rr(g, it.x - w * 0.34, y + h - 2, w * 0.68, 6, 2, '#8f8070', 'rgba(40,30,22,.4)', 1);
  g.restore();
}

function drawCabinet(g, it, I) {
  const { x, y, w, h } = box(it);
  const col = it.color || I.wood;
  const vertical = h > w;
  g.save();
  shadowBox(g, x, y, w, h, 4);
  rr(g, x, y, w, h, 4, col, 'rgba(50,34,20,.46)', 1.5);
  if (vertical) {
    for (let i = 0; i < 3; i++) {
      rr(g, x + 4, y + 4 + i * ((h - 8) / 3), w - 8, (h - 8) / 3 - 3, 2, shade(col, i % 2 ? 0.08 : 0.14), 'rgba(40,28,18,.3)', 1);
      circle(g, it.x, y + 4 + i * ((h - 8) / 3) + (h - 8) / 6 - 1, 2, '#e9dfc8');
    }
  } else {
    rr(g, x + 4, y + 4, w / 2 - 6, h - 8, 2, shade(col, 0.1), 'rgba(40,28,18,.3)', 1);
    rr(g, x + w / 2 + 2, y + 4, w / 2 - 6, h - 8, 2, shade(col, 0.1), 'rgba(40,28,18,.3)', 1);
    circle(g, it.x - 4, it.y, 1.8, '#e9dfc8');
    circle(g, it.x + 4, it.y, 1.8, '#e9dfc8');
  }
  g.restore();
}

function drawCrate(g, it, I) {
  const { x, y, w, h } = box(it);
  g.save();
  shadowBox(g, x, y, w, h, 4);
  rr(g, x, y, w, h, 4, '#c3925a', 'rgba(80,52,26,.55)', 1.7);
  rr(g, x + 4, y + 4, w - 8, h - 8, 2, '#d8aa70');
  g.strokeStyle = 'rgba(94,62,30,.55)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(x + 5, y + 5); g.lineTo(x + w - 5, y + h - 5);
  g.moveTo(x + w - 5, y + 5); g.lineTo(x + 5, y + h - 5); g.stroke();
  g.restore();
}

function drawBarrel(g, it) {
  const r = Math.min(it.w, it.h) * 0.44;
  g.save();
  circle(g, it.x + 2, it.y + 4, r, 'rgba(20,30,24,.22)');
  circle(g, it.x, it.y, r, '#a87445', 'rgba(60,38,20,.6)', 1.8);
  circle(g, it.x, it.y, r * 0.74, '#c38f59');
  circle(g, it.x, it.y, r * 0.52, null, '#6b6f73', 2);
  circle(g, it.x, it.y, r * 0.22, '#7b5638');
  g.restore();
}

function drawHaybale(g, it) {
  const { x, y, w, h } = box(it);
  g.save();
  shadowBox(g, x, y, w, h, 6);
  rr(g, x, y, w, h, 6, '#d4ad58', 'rgba(100,74,26,.5)', 1.7);
  for (let i = 0; i < 6; i++) {
    g.strokeStyle = i % 2 ? 'rgba(255,235,160,.5)' : 'rgba(120,86,28,.35)';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(x + 5 + (i * 11) % (w - 10), y + 5);
    g.lineTo(x + 5 + ((i * 11) + 5) % (w - 10), y + h - 5);
    g.stroke();
  }
  g.strokeStyle = '#a26a3a'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(x + w * 0.25, y); g.lineTo(x + w * 0.25, y + h);
  g.moveTo(x + w * 0.75, y); g.lineTo(x + w * 0.75, y + h); g.stroke();
  g.restore();
}

function drawBench(g, it, I) {
  const { x, y, w, h } = box(it);
  const col = it.color || I.wood;
  g.save();
  shadowBox(g, x, y, w, h, 5);
  rr(g, x, y, w, h, 5, col, 'rgba(50,34,20,.48)', 1.6);
  g.strokeStyle = 'rgba(50,34,20,.28)'; g.lineWidth = 1.2;
  for (let i = 1; i < 3; i++) {
    g.beginPath(); g.moveTo(x + 3, y + i * h / 3); g.lineTo(x + w - 3, y + i * h / 3); g.stroke();
  }
  rr(g, x + 2, y, 5, h, 2, shade(col, -0.15));
  rr(g, x + w - 7, y, 5, h, 2, shade(col, -0.15));
  g.restore();
}

function drawPlant(g, it, time) {
  const r = Math.min(it.w, it.h) * 0.36;
  const col = it.green || '#4f8f5c';
  const sway = Math.sin(time * 1.3 + it.x * 0.05) * 1.2;
  g.save();
  circle(g, it.x + 2, it.y + 5, r * 0.9, 'rgba(20,30,24,.2)');
  circle(g, it.x, it.y + 1, r * 0.62, '#b56f45', 'rgba(80,44,24,.5)', 1.4);
  circle(g, it.x, it.y, r * 0.44, '#6b4329');
  for (let i = 0; i < 6; i++) {
    const a = i * PI / 3 + it.x * 0.02;
    const lx = it.x + Math.cos(a) * r * 0.72 + sway, ly = it.y - 2 + Math.sin(a) * r * 0.6;
    ellipse(g, lx, ly, r * 0.62, r * 0.32, i % 2 ? col : shade(col, -0.12), a);
  }
  circle(g, it.x + sway * 0.4, it.y - 3, r * 0.34, shade(col, 0.18));
  g.restore();
}

function drawFloorLamp(g, it, I, time, night) {
  g.save();
  circle(g, it.x + 2, it.y + 5, 11, 'rgba(20,30,24,.18)');
  circle(g, it.x, it.y, 8, shade(it.color || I.accent, -0.15), 'rgba(50,34,20,.4)', 1.2);
  circle(g, it.x, it.y, 4, '#fff4d4');
  if (night > 0.1) {
    const gr = g.createRadialGradient(it.x, it.y, 4, it.x, it.y, 68);
    gr.addColorStop(0, `rgba(255,212,120,${0.34 * night})`);
    gr.addColorStop(1, 'rgba(255,212,120,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(it.x, it.y, 68, 0, TAU); g.fill();
  }
  g.restore();
}

function drawToyBox(g, it) {
  const { x, y, w, h } = box(it);
  const col = it.color || '#d96b5a';
  g.save();
  shadowBox(g, x, y, w, h, 5);
  rr(g, x, y, w, h, 5, col, 'rgba(50,34,20,.45)', 1.6);
  rr(g, x + 3, y + 3, w - 6, h * 0.42, 3, shade(col, 0.16));
  circle(g, x + w * 0.32, y + h * 0.36, 7, '#f2c14e', 'rgba(90,60,10,.4)', 1.2);
  rr(g, x + w * 0.58, y + h * 0.2, 10, 10, 2, '#3f8f9c');
  circle(g, x + w * 0.76, y + h * 0.4, 5, '#eef4f1');
  g.restore();
}

function drawCoatRack(g, it, I) {
  g.save();
  circle(g, it.x + 2, it.y + 5, 12, 'rgba(20,30,24,.2)');
  circle(g, it.x, it.y, 10, shade(I.wood, 0.05), 'rgba(50,34,20,.45)', 1.5);
  circle(g, it.x, it.y, 3, '#6b4329');
  rr(g, it.x - 12, it.y - 15, 11, 22, 4, '#c96a55', 'rgba(50,30,20,.4)', 1.2);
  rr(g, it.x + 4, it.y - 12, 10, 19, 4, '#3f8f8c', 'rgba(30,50,50,.4)', 1.2);
  circle(g, it.x + 1, it.y - 15, 5, '#e9b44c', 'rgba(80,56,16,.4)', 1.2);
  g.restore();
}

function drawFishTank(g, it, time) {
  const { x, y, w, h } = box(it);
  g.save();
  shadowBox(g, x, y, w, h, 4);
  rr(g, x, y, w, h, 4, '#6f7f86', 'rgba(30,38,42,.55)', 1.6);
  const gr = g.createLinearGradient(0, y + 4, 0, y + h - 4);
  gr.addColorStop(0, '#8ccbd9');
  gr.addColorStop(1, '#3f8fa8');
  rr(g, x + 4, y + 4, w - 8, h - 8, 2, gr);
  for (let i = 0; i < 4; i++) {
    const fx = it.x + Math.sin(time * 0.9 + i * 1.7) * (w * 0.28);
    const fy = y + 12 + (i % 2) * (h - 24);
    ellipse(g, fx, fy, 6.5, 2.8, ['#f2a14e', '#f06a5e', '#f2d05a', '#e8e8e8'][i]);
    g.beginPath(); g.moveTo(fx + 6, fy); g.lineTo(fx + 10, fy - 3); g.lineTo(fx + 10, fy + 3); g.closePath();
    g.fillStyle = ['#d98534', '#d44f44', '#d9b23e', '#cfcfcf'][i]; g.fill();
  }
  for (let i = 0; i < 3; i++) {
    const by = y + h - 8 - ((time * 12 + i * 17) % (h - 14));
    circle(g, x + 16 + i * 18, by, 1.6, 'rgba(255,255,255,.65)');
  }
  g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(x + 8, y + 8); g.lineTo(x + 18, y + 8); g.stroke();
  g.restore();
}

function drawScreen(g, it, I) {
  const { x, y, w, h } = box(it);
  const col = it.color || I.accent;
  g.save();
  shadowBox(g, x, y, w, h, 4);
  const n = 3;
  for (let i = 0; i < n; i++) {
    const px = x + i * (w / n);
    rr(g, px, y + (i % 2 ? 2 : 0), w / n - 3, h - 3, 3, shade(col, i % 2 ? -0.12 : 0.08), 'rgba(50,34,20,.45)', 1.4);
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(px + 4, y + h / 2); g.lineTo(px + w / n - 7, y + h / 2); g.stroke();
  }
  g.restore();
}

function drawFlowerTable(g, it, I) {
  const { x, y, w, h } = box(it);
  const vertical = h > w;
  const cols = ['#e9768e', '#f2c14e', '#c69be0', '#f08a5c', '#fff4e8', '#7fb6e8'];
  g.save();
  shadowBox(g, x, y, w, h, 5);
  rr(g, x, y, w, h, 5, I.wood, 'rgba(50,34,20,.46)', 1.6);
  rr(g, x + 3, y + 3, w - 6, h - 6, 3, shade(I.wood, 0.16));
  const n = vertical ? 4 : 4;
  for (let i = 0; i < n; i++) {
    const fx = vertical ? it.x + (i % 2 ? 5 : -5) : x + 14 + i * ((w - 28) / (n - 1));
    const fy = vertical ? y + 16 + i * ((h - 28) / (n - 1)) : it.y + (i % 2 ? 4 : -4);
    rr(g, fx - 6, fy - 4, 12, 12, 3, i % 2 ? '#8fa5aa' : '#c9b18a', 'rgba(50,40,30,.35)', 1);
    circle(g, fx - 3, fy - 7, 5.5, cols[i % cols.length]);
    circle(g, fx + 3, fy - 5, 5, cols[(i + 2) % cols.length]);
    circle(g, fx, fy - 9, 2.2, '#4f8f5c');
  }
  g.restore();
}

function drawOven(g, it, I, time) {
  const { x, y, w, h } = box(it);
  g.save();
  shadowBox(g, x, y, w, h, 5);
  rr(g, x, y, w, h, 5, '#b7aa98', 'rgba(50,40,32,.5)', 1.8);
  rr(g, x + 6, y + 10, w - 12, h - 18, 4, '#3a2f28', 'rgba(20,14,10,.5)', 1.4);
  const fl = 0.6 + 0.3 * Math.sin(time * 5 + it.x);
  rr(g, x + 10, y + 15, w - 20, h - 28, 3, '#d9662f');
  ellipse(g, it.x, y + h * 0.58, w * 0.18 * fl, h * 0.14, '#ffcf5a');
  for (let i = 0; i < 3; i++) circle(g, x + 12 + i * 10, y + 5, 2.2, '#6f7f86');
  g.restore();
}

function drawTrough(g, it, I) {
  const { x, y, w, h } = box(it);
  g.save();
  shadowBox(g, x, y, w, h, 5);
  rr(g, x, y, w, h, 5, I.wood, 'rgba(50,34,20,.48)', 1.7);
  rr(g, x + 5, y + 5, w * 0.44, h - 10, 3, '#d9b86a');
  rr(g, x + w * 0.54, y + 5, w * 0.4, h - 10, 3, '#7fb6c9', 'rgba(40,70,80,.35)', 1.2);
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(x + w * 0.58, y + h * 0.42); g.lineTo(x + w * 0.86, y + h * 0.42); g.stroke();
  g.restore();
}

function drawWateringCan(g, it) {
  g.save();
  circle(g, it.x + 2, it.y + 5, 10, 'rgba(20,30,24,.18)');
  circle(g, it.x, it.y, 9, it.color || '#3f8f8c', 'rgba(30,50,50,.5)', 1.5);
  g.strokeStyle = it.color || '#3f8f8c'; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath(); g.moveTo(it.x + 7, it.y - 2); g.lineTo(it.x + 15, it.y - 9); g.stroke();
  g.strokeStyle = 'rgba(30,50,50,.5)'; g.lineWidth = 1.5;
  g.beginPath(); g.arc(it.x - 2, it.y - 8, 7, PI, TAU); g.stroke();
  g.restore();
}

function drawFileStack(g, it) {
  const { x, y, w, h } = box(it);
  g.save();
  shadowBox(g, x, y, w, h, 3);
  for (let i = 0; i < 4; i++) {
    rr(g, x + (i % 2) * 2, y + h - (i + 1) * (h / 4.4), w - 4, h / 4.8, 2, ['#c9b18a', '#d9c9a8', '#8fa5aa', '#b9825a'][i], 'rgba(40,30,20,.35)', 1);
  }
  g.restore();
}

function drawSurfboard(g, it) {
  const col = it.color || '#3f8f9c';
  g.save();
  roundRectPath(g, it.x - it.w / 2 + 2, it.y - it.h / 2 + 4, it.w, it.h, it.w / 2);
  g.fillStyle = 'rgba(20,30,24,.2)'; g.fill();
  roundRectPath(g, it.x - it.w / 2, it.y - it.h / 2, it.w, it.h, it.w / 2);
  g.fillStyle = col; g.fill();
  g.strokeStyle = 'rgba(30,40,44,.5)'; g.lineWidth = 1.6; g.stroke();
  g.strokeStyle = '#fff4e2'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(it.x, it.y - it.h / 2 + 8); g.lineTo(it.x, it.y + it.h / 2 - 8); g.stroke();
  g.restore();
}

function drawWoodpile(g, it) {
  g.save();
  shadowBox(g, it.x - it.w / 2, it.y - it.h / 2, it.w, it.h, 4);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 4 - row; i++) {
      const cx = it.x - it.w / 2 + 9 + i * 10 + row * 5;
      const cy = it.y + it.h / 2 - 9 - row * 9;
      circle(g, cx, cy, 5, '#b9895a', 'rgba(84,54,28,.55)', 1.4);
      circle(g, cx, cy, 2.5, '#e2bd8c');
    }
  }
  g.restore();
}

function drawWheelbarrow(g, it) {
  const col = it.color || '#b9825a';
  g.save();
  shadowBox(g, it.x - it.w / 2, it.y - it.h / 2, it.w, it.h, 6);
  rr(g, it.x - it.w * 0.4, it.y - it.h * 0.32, it.w * 0.62, it.h * 0.64, 6, col, 'rgba(50,34,20,.45)', 1.5);
  rr(g, it.x - it.w * 0.34, it.y - it.h * 0.24, it.w * 0.5, it.h * 0.48, 4, shade(col, 0.16));
  circle(g, it.x + it.w * 0.34, it.y + 2, 7, '#4f5a5e', '#2f373a', 1.5);
  g.strokeStyle = '#7a5a3a'; g.lineWidth = 2.5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(it.x - it.w * 0.36, it.y - 4); g.lineTo(it.x - it.w * 0.5, it.y - 8); g.stroke();
  g.restore();
}

function drawFlagStand(g, it) {
  const col = it.color || '#ef6f5b';
  g.save();
  circle(g, it.x + 2, it.y + 5, 10, 'rgba(20,30,24,.18)');
  circle(g, it.x, it.y, 9, '#e9dfc8', 'rgba(90,70,40,.4)', 1.4);
  g.strokeStyle = '#8a6a3a'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(it.x, it.y); g.lineTo(it.x + 14, it.y - 16); g.stroke();
  g.fillStyle = col;
  g.beginPath(); g.moveTo(it.x + 14, it.y - 16); g.lineTo(it.x + 32, it.y - 13); g.lineTo(it.x + 18, it.y - 4); g.closePath(); g.fill();
  g.restore();
}
