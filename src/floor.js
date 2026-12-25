import { clamp, roundRectPath, ellipse } from './utils.js';
import { BASE_W, BASE_H, WORLD_W, WORLD_H, PIERS, buildingFront } from './data.js';

/**
 * A quarter-resolution colour mask of the world.
 *   red channel   = water
 *   green channel = paved surface (asphalt, plaza, quay, parking)
 * Everything else is ordinary walkable ground.
 */
export function buildFloor(world) {
  const scale = 0.25;
  // The mask is painted in the authored design space (4800x3600) at quarter
  // resolution. The renderer magnifies it with the rest of the world.
  const worldW = world.baseW || world.W || BASE_W;
  const worldH = world.baseH || world.H || BASE_H;
  const k = 1;
  const mw = Math.ceil(worldW * scale);
  const mh = Math.ceil(worldH * scale);
  const canvas = document.createElement('canvas');
  canvas.width = mw;
  canvas.height = mh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.scale(scale, scale);

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, worldW, worldH);

  // Water first (red)
  ctx.fillStyle = '#ff0000';
  for (const w of world.water) fillWaterShape(ctx, w);
  // Hard cut-outs for walkable docks, bridges and the island
  ctx.fillStyle = '#000';
  for (const w of world.water) {
    if (w.island) {
      ellipse(ctx, w.island.x, w.island.y, w.island.rx, w.island.ry);
      ctx.fill();
    }
    if (w.bridge) {
      roundRectPath(ctx, w.bridge.x, w.bridge.y, w.bridge.w, w.bridge.h, 3);
      ctx.fill();
    }
  }
  // Docks & piers (scale with the world)
  for (const pier of PIERS) {
    roundRectPath(ctx, pier.x * k, pier.y * k, pier.w * k, pier.h * k, 4);
    ctx.fill();
  }

  // Paved areas (green)
  ctx.fillStyle = '#00ff00';
  for (const a of world.pavedAreas) {
    roundRectPath(ctx, a.x, a.y, a.w, a.h, a.r);
    ctx.fill();
  }
  // Roads
  ctx.strokeStyle = '#00ff00';
  ctx.lineCap = 'round';
  for (const r of world.roads) {
    ctx.lineWidth = r.w;
    ctx.beginPath();
    ctx.moveTo(r.a[0], r.a[1]);
    ctx.lineTo(r.b[0], r.b[1]);
    ctx.stroke();
  }

  const data = ctx.getImageData(0, 0, mw, mh).data;

  function sample(x, y) {
    const ix = clamp(Math.floor(x * scale), 0, mw - 1);
    const iy = clamp(Math.floor(y * scale), 0, mh - 1);
    const i = (iy * mw + ix) * 4;
    return { water: data[i] > 100, paved: data[i + 1] > 100 };
  }
  return { canvas, ctx, data, mw, mh, scale, sample };
}

export function fillWaterShape(ctx, w) {
  if (w.kind === 'ellipse') {
    ellipse(ctx, w.x, w.y, w.rx, w.ry);
    ctx.fill();
  } else if (w.kind === 'basin') {
    roundRectPath(ctx, w.x, w.y, w.w, w.h, w.r);
    ctx.fill();
  } else if (w.kind === 'poly') {
    ctx.beginPath();
    ctx.moveTo(w.pts[0][0], w.pts[0][1]);
    for (let i = 1; i < w.pts.length; i++) ctx.lineTo(w.pts[i][0], w.pts[i][1]);
    ctx.closePath();
    ctx.fill();
  }
}

/** True when the circle touches water (sampled on the mask). */
export function circleTouchesWater(floor, x, y, r) {
  if (floor.sample(x, y).water) return true;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    if (floor.sample(x + Math.cos(a) * r, y + Math.sin(a) * r).water) return true;
  }
  return false;
}

/** True when a point is fully inside the world bounds. */
export function insideWorld(x, y, margin = 12) {
  return x > margin && x < BASE_W - margin && y > margin && y < BASE_H - margin;
}

/** Rounded rectangle of a building footprint used by the debug/tests. */
export function buildingFootprint(b) {
  return { x: b.x, y: b.y, w: b.w, h: b.h + buildingFront };
}
