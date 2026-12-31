import {
  TAU, PI, clamp, dist, dist2, distToSegment, distToPolyline, pointInPolygon,
  mulberry32, rand, randInt, pick, lerp
} from './utils.js';
import {
  BASE_W, BASE_H, WORLD_W, WORLD_H, WORLD_SCALE, ROAD_W, EXT_W, roadsRaw, loopSpecs, waterShapes, pavedAreas, paths,
  buildings, buildingFront, npcDefs, signDefs, zones, zoneForPoint, pierDefs
} from './data.js';
import { expansionFields, expansionProps } from './expansion.js';
import { expansion2Fields, expansion2Props } from './expansion2.js';
import { addFuelStations } from './stations.js';

export { WORLD_W, WORLD_H, WORLD_SCALE, BASE_W, BASE_H, zoneForPoint };

/* ------------------------------------------------------------------ */
/*  Geometry helpers                                                   */
/* ------------------------------------------------------------------ */

export function prepareRoads() {
  const roads = roadsRaw.map((r) => {
    const dx = r.b[0] - r.a[0], dy = r.b[1] - r.a[1];
    const len = Math.hypot(dx, dy);
    return { ...r, len, ux: dx / len, uy: dy / len };
  });
  return roads;
}

export function distToRoads(world, x, y) {
  let best = Infinity;
  for (const r of world.roads) {
    const d = distToSegment(x, y, r.a[0], r.a[1], r.b[0], r.b[1]);
    if (d < best) best = d;
  }
  return best;
}

export function nearRoad(world, x, y, padding = 0) {
  for (const r of world.roads) {
    if (distToSegment(x, y, r.a[0], r.a[1], r.b[0], r.b[1]) < r.w / 2 + 16 + padding) return true;
  }
  return false;
}

export function distToPaths(world, x, y) {
  let best = Infinity;
  let which = null;
  for (const p of world.paths) {
    const d = distToPolyline(x, y, p.pts) - p.w / 2;
    if (d < best) { best = d; which = p; }
  }
  return { d: best, path: which };
}

export function inRoundedRect(x, y, rx, ry, w, h, r = 0) {
  if (x < rx || x > rx + w || y < ry || y > ry + h) return false;
  const cx = clamp(x, rx + r, rx + w - r);
  const cy = clamp(y, ry + r, ry + h - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.001 || (x >= rx + r && x <= rx + w - r) || (y >= ry + r && y <= ry + h - r);
}

export function inPavedArea(x, y, margin = 0, areas = pavedAreas) {
  for (const a of areas) {
    if (x >= a.x - margin && x <= a.x + a.w + margin && y >= a.y - margin && y <= a.y + a.h + margin) return true;
  }
  return false;
}

export function inWater(world, x, y, margin = 0) {
  // Use the world's own (possibly scaled) water and piers so the same check
  // works while building the base valley and while traversing the scaled one.
  const shapes = (world && world.water) || waterShapes;
  const piers = (world && world.piers) || pierDefs;
  // Walkable docks, piers and bridges punch holes in the water mask.
  for (const p of piers) {
    if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) return false;
  }
  for (const w of shapes) {
    if (w.kind === 'ellipse') {
      // cut-outs: island and bridge
      if (w.island) {
        const dx = (x - w.island.x) / (w.island.rx - 2);
        const dy = (y - w.island.y) / (w.island.ry - 2);
        if (dx * dx + dy * dy <= 1) continue;
      }
      if (w.bridge && x >= w.bridge.x && x <= w.bridge.x + w.bridge.w && y >= w.bridge.y && y <= w.bridge.y + w.bridge.h) continue;
      const dx = (x - w.x) / (w.rx + margin);
      const dy = (y - w.y) / (w.ry + margin);
      if (dx * dx + dy * dy <= 1) return true;
    } else if (w.kind === 'basin') {
      if (x >= w.x - margin && x <= w.x + w.w + margin && y >= w.y - margin && y <= w.y + w.h + margin) return true;
    } else if (w.kind === 'poly') {
      const pts = w.pts;
      if (pointInPolygon(x, y, pts)) return true;
      if (margin > 0) {
        for (let i = 0; i < pts.length - 1; i++) {
          if (distToSegment(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) < margin) return true;
        }
      }
    }
  }
  return false;
}

/* ------------------------------------------------------------------ */
/*  Spatial grid for solid collisions                                  */
/* ------------------------------------------------------------------ */

const CELL = 180;
function solidBounds(s) {
  if (s.type === 'rect') return [s.x, s.y, s.x + s.w, s.y + s.h];
  if (s.type === 'circle') return [s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r];
  const r = s.r || 6;
  return [Math.min(s.x1, s.x2) - r, Math.min(s.y1, s.y2) - r, Math.max(s.x1, s.x2) + r, Math.max(s.y1, s.y2) + r];
}

export function buildSolidGrid(world) {
  const cols = Math.ceil(world.W / CELL) + 1;
  const rows = Math.ceil(world.H / CELL) + 1;
  const grid = new Array(cols * rows);
  world.solids.forEach((s, idx) => {
    const [x0, y0, x1, y1] = solidBounds(s);
    const cx0 = Math.max(0, Math.floor(x0 / CELL)), cx1 = Math.min(cols - 1, Math.floor(x1 / CELL));
    const cy0 = Math.max(0, Math.floor(y0 / CELL)), cy1 = Math.min(rows - 1, Math.floor(y1 / CELL));
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const k = cy * cols + cx;
        (grid[k] || (grid[k] = [])).push(idx);
      }
    }
  });
  return { grid, cols, rows, cell: CELL };
}

export function circleHitsSolid(world, x, y, r) {
  const grid = world.solidGrid;
  if (!grid) {
    for (const s of world.solids) if (circleHitsOne(s, x, y, r)) return s;
    return null;
  }
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
  const seen = new Set();
  for (let gy = Math.max(0, cy - 1); gy <= Math.min(grid.rows - 1, cy + 1); gy++) {
    for (let gx = Math.max(0, cx - 1); gx <= Math.min(grid.cols - 1, cx + 1); gx++) {
      const cell = grid.grid[gy * grid.cols + gx];
      if (!cell) continue;
      for (const idx of cell) {
        if (seen.has(idx)) continue;
        seen.add(idx);
        const s = world.solids[idx];
        if (circleHitsOne(s, x, y, r)) return s;
      }
    }
  }
  return null;
}

export function circleHitsOne(s, x, y, r) {
  if (s.type === 'rect') {
    const nx = clamp(x, s.x, s.x + s.w), ny = clamp(y, s.y, s.y + s.h);
    return (x - nx) ** 2 + (y - ny) ** 2 < r * r;
  }
  if (s.type === 'circle') {
    const rr = r + s.r;
    return (x - s.x) ** 2 + (y - s.y) ** 2 < rr * rr;
  }
  if (s.type === 'segment') {
    return distToSegment(x, y, s.x1, s.y1, s.x2, s.y2) < r + (s.r || 5);
  }
  return false;
}

export function pointInSolid(world, x, y, pad = 0) {
  return !!circleHitsSolid(world, x, y, pad);
}

/* ------------------------------------------------------------------ */
/*  Automatic paths to every front door                                */
/* ------------------------------------------------------------------ */

function nearestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
  const x = ax + dx * t, y = ay + dy * t;
  return { x, y, d: Math.hypot(px - x, py - y) };
}

function nearestOnPolyline(px, py, pts) {
  let best = { d: Infinity, x: 0, y: 0 };
  for (let i = 0; i < pts.length - 1; i++) {
    const q = nearestOnSegment(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (q.d < best.d) best = q;
  }
  return best;
}

function nearestInRect(px, py, a) {
  const x = clamp(px, a.x, a.x + a.w);
  const y = clamp(py, a.y, a.y + a.h);
  return { x, y, d: Math.hypot(px - x, py - y) };
}

/*
 * Maakt voor ieder gebouw dat nog niet aan een weg, pad of plein grenst een
 * korte, vrije toegangsweg vanaf de voordeur. De route zoekt om gebouwen,
 * water, velden en vaste spullen heen en wordt daarna tot een nette lijn
 * versimpeld. De paden worden in basiscoördinaten opgeslagen, net als alle
 * andere paden, en schalen later mee met de wereld.
 */
function ensureBuildingPaths(world) {
  const S = WORLD_SCALE;
  const PATH_W = 26;
  const PATH_HALF = PATH_W / 2;
  const BUILD_CLEAR = PATH_HALF + 5;
  const PROP_CLEAR = PATH_HALF + 2;
  const CELL = 8;

  const roadsF = world.roads.map((r) => ({
    ...r, ax: r.a[0] * S, ay: r.a[1] * S, bx: r.b[0] * S, by: r.b[1] * S
  }));
  const pathsF = world.paths.map((p) => ({
    pts: p.pts.map(([x, y]) => [x * S, y * S]),
    w: p.w
  }));
  const pavedF = world.pavedAreas.map((a) => ({
    id: a.id, x: a.x * S, y: a.y * S, w: a.w * S, h: a.h * S
  }));
  const fieldsF = world.fields.map((f) => ({
    x: f.x * S, y: f.y * S, w: f.w * S, h: f.h * S
  }));
  const solidsF = world.solids.map((s) => ({
    ...s,
    x: s.x !== undefined ? s.x * S : undefined,
    y: s.y !== undefined ? s.y * S : undefined,
    x1: s.x1 !== undefined ? s.x1 * S : undefined,
    y1: s.y1 !== undefined ? s.y1 * S : undefined,
    x2: s.x2 !== undefined ? s.x2 * S : undefined,
    y2: s.y2 !== undefined ? s.y2 * S : undefined
  }));

  function isFree(x, y) {
    if (x < 18 || y < 18 || x > world.W * S - 18 || y > world.H * S - 18) return false;
    if (inWater(world, x / S, y / S, 7 / S)) return false;
    for (const f of fieldsF) {
      if (x > f.x - 2 && x < f.x + f.w + 2 && y > f.y - 2 && y < f.y + f.h + 2) return false;
    }
    for (const s of solidsF) {
      const clear = typeof s.tag === 'string' && s.tag.startsWith('building:') ? BUILD_CLEAR : PROP_CLEAR;
      if (s.type === 'rect') {
        if (x > s.x - clear && x < s.x + s.w + clear && y > s.y - clear && y < s.y + s.h + clear) return false;
      } else if (s.type === 'circle') {
        const dx = x - s.x, dy = y - s.y, rr = s.r + clear;
        if (dx * dx + dy * dy < rr * rr) return false;
      } else if (s.type === 'segment') {
        if (distToSegment(x, y, s.x1, s.y1, s.x2, s.y2) < (s.r || 5) + clear) return false;
      }
    }
    return true;
  }

  function segmentClear(x1, y1, x2, y2) {
    const d = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.max(2, Math.ceil(d / 5));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if (!isFree(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return false;
    }
    return true;
  }

  function nearestNetworkInfo(px, py) {
    let gap = Infinity;
    let best = null;
    for (const r of roadsF) {
      const q = nearestOnSegment(px, py, r.ax, r.ay, r.bx, r.by);
      const g = Math.max(0, q.d - r.w / 2);
      if (g < gap) { gap = g; best = { x: q.x, y: q.y, gap: g, d: q.d }; }
    }
    for (const p of pathsF) {
      const q = nearestOnPolyline(px, py, p.pts);
      const g = Math.max(0, q.d - p.w / 2);
      if (g < gap) { gap = g; best = { x: q.x, y: q.y, gap: g, d: q.d }; }
    }
    for (const a of pavedF) {
      const q = nearestInRect(px, py, a);
      if (q.d < gap) { gap = q.d; best = { x: q.x, y: q.y, gap: q.d, d: q.d }; }
    }
    return best || { x: px, y: py, gap: Infinity, d: Infinity };
  }

  function collectCandidates(px, py) {
    const out = [];
    for (const r of roadsF) {
      const q = nearestOnSegment(px, py, r.ax, r.ay, r.bx, r.by);
      out.push({ x: q.x, y: q.y, gap: Math.max(0, q.d - r.w / 2), d: q.d });
    }
    for (const p of pathsF) {
      const q = nearestOnPolyline(px, py, p.pts);
      out.push({ x: q.x, y: q.y, gap: Math.max(0, q.d - p.w / 2), d: q.d });
    }
    for (const a of pavedF) {
      const q = nearestInRect(px, py, a);
      out.push({ x: q.x, y: q.y, gap: q.d, d: q.d });
    }
    out.sort((a, b) => (a.gap - b.gap) || (a.d - b.d));
    return out;
  }

  function nearestNetworkPoint(px, py) {
    return nearestNetworkInfo(px, py);
  }

  function findStart(doorX, doorY) {
    for (const dy of [28, 34, 40, 48, 58, 70]) {
      if (isFree(doorX, doorY + dy)) return { x: doorX, y: doorY + dy };
    }
    for (const dx of [-12, 12, -24, 24]) {
      for (const dy of [28, 40, 56, 74]) {
        if (isFree(doorX + dx, doorY + dy)) return { x: doorX + dx, y: doorY + dy };
      }
    }
    return { x: doorX, y: doorY + 28 };
  }

  function markRect(grid, gw, gh, bx0, by0, x0, y0, x1, y1, mode) {
    const ix0 = Math.max(0, Math.floor((x0 - bx0) / CELL));
    const ix1 = Math.min(gw - 1, Math.floor((x1 - bx0) / CELL));
    const iy0 = Math.max(0, Math.floor((y0 - by0) / CELL));
    const iy1 = Math.min(gh - 1, Math.floor((y1 - by0) / CELL));
    for (let iy = iy0; iy <= iy1; iy++) {
      const cy = by0 + (iy + 0.5) * CELL;
      for (let ix = ix0; ix <= ix1; ix++) {
        const cx = bx0 + (ix + 0.5) * CELL;
        if (cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1) grid[iy * gw + ix] = mode;
      }
    }
  }

  function gridPath(start, candidates) {
    const nearestGap = candidates[0] ? candidates[0].gap : 300;
    const R = Math.min(1200, Math.max(560, nearestGap + 420));
    const bx0 = start.x - R, by0 = start.y - R;
    const bx1 = start.x + R, by1 = start.y + R;
    const gx0 = Math.floor(bx0 / CELL), gy0 = Math.floor(by0 / CELL);
    const gw = Math.ceil((bx1 - bx0) / CELL) + 1;
    const gh = Math.ceil((by1 - by0) / CELL) + 1;
    const N = gw * gh;
    const blocked = new Uint8Array(N);
    const goal = new Uint8Array(N);

    // Velden en vaste objecten als blokkades.
    for (const f of fieldsF) {
      if (f.x > bx1 || f.x + f.w < bx0 || f.y > by1 || f.y + f.h < by0) continue;
      markRect(blocked, gw, gh, bx0, by0, f.x - 2, f.y - 2, f.x + f.w + 2, f.y + f.h + 2, 1);
    }
    for (const s of solidsF) {
      const clear = typeof s.tag === 'string' && s.tag.startsWith('building:') ? BUILD_CLEAR : PROP_CLEAR;
      if (s.type === 'rect') {
        const ex0 = s.x - clear, ey0 = s.y - clear, ex1 = s.x + s.w + clear, ey1 = s.y + s.h + clear;
        if (ex0 > bx1 || ex1 < bx0 || ey0 > by1 || ey1 < by0) continue;
        markRect(blocked, gw, gh, bx0, by0, ex0, ey0, ex1, ey1, 1);
      } else if (s.type === 'circle') {
        const rr = s.r + clear;
        if (s.x + rr < bx0 || s.x - rr > bx1 || s.y + rr < by0 || s.y - rr > by1) continue;
        const ix0 = Math.max(0, Math.floor((s.x - rr - bx0) / CELL));
        const ix1 = Math.min(gw - 1, Math.floor((s.x + rr - bx0) / CELL));
        const iy0 = Math.max(0, Math.floor((s.y - rr - by0) / CELL));
        const iy1 = Math.min(gh - 1, Math.floor((s.y + rr - by0) / CELL));
        for (let iy = iy0; iy <= iy1; iy++) {
          const cy = by0 + (iy + 0.5) * CELL;
          for (let ix = ix0; ix <= ix1; ix++) {
            const cx = bx0 + (ix + 0.5) * CELL;
            const dx = cx - s.x, dy = cy - s.y;
            if (dx * dx + dy * dy < rr * rr) blocked[iy * gw + ix] = 1;
          }
        }
      } else if (s.type === 'segment') {
        const rr = (s.r || 5) + clear;
        const minx = Math.min(s.x1, s.x2) - rr, maxx = Math.max(s.x1, s.x2) + rr;
        const miny = Math.min(s.y1, s.y2) - rr, maxy = Math.max(s.y1, s.y2) + rr;
        if (maxx < bx0 || minx > bx1 || maxy < by0 || miny > by1) continue;
        const ix0 = Math.max(0, Math.floor((minx - bx0) / CELL));
        const ix1 = Math.min(gw - 1, Math.floor((maxx - bx0) / CELL));
        const iy0 = Math.max(0, Math.floor((miny - by0) / CELL));
        const iy1 = Math.min(gh - 1, Math.floor((maxy - by0) / CELL));
        for (let iy = iy0; iy <= iy1; iy++) {
          const cy = by0 + (iy + 0.5) * CELL;
          for (let ix = ix0; ix <= ix1; ix++) {
            const cx = bx0 + (ix + 0.5) * CELL;
            if (distToSegment(cx, cy, s.x1, s.y1, s.x2, s.y2) < rr) blocked[iy * gw + ix] = 1;
          }
        }
      }
    }
    // Water als blokkade.
    const waterPad = 6 / S;
    for (let iy = 0; iy < gh; iy++) {
      const cy = by0 + (iy + 0.5) * CELL;
      for (let ix = 0; ix < gw; ix++) {
        const idx = iy * gw + ix;
        if (blocked[idx]) continue;
        const cx = bx0 + (ix + 0.5) * CELL;
        if (inWater(world, cx / S, cy / S, waterPad)) blocked[idx] = 1;
      }
    }
    // Doelcellen: alles wat aan het bestaande netwerk grenst.
    const markLineGoal = (ax, ay, bx, by, half) => {
      const minx = Math.min(ax, bx) - half, maxx = Math.max(ax, bx) + half;
      const miny = Math.min(ay, by) - half, maxy = Math.max(ay, by) + half;
      if (maxx < bx0 || minx > bx1 || maxy < by0 || miny > by1) return;
      const ix0 = Math.max(0, Math.floor((minx - bx0) / CELL));
      const ix1 = Math.min(gw - 1, Math.floor((maxx - bx0) / CELL));
      const iy0 = Math.max(0, Math.floor((miny - by0) / CELL));
      const iy1 = Math.min(gh - 1, Math.floor((maxy - by0) / CELL));
      for (let iy = iy0; iy <= iy1; iy++) {
        const cy = by0 + (iy + 0.5) * CELL;
        for (let ix = ix0; ix <= ix1; ix++) {
          const cx = bx0 + (ix + 0.5) * CELL;
          if (distToSegment(cx, cy, ax, ay, bx, by) <= half + 2) goal[iy * gw + ix] = 1;
        }
      }
    };
    for (const r of roadsF) markLineGoal(r.ax, r.ay, r.bx, r.by, r.w / 2);
    for (const p of pathsF) {
      for (let i = 0; i < p.pts.length - 1; i++) {
        markLineGoal(p.pts[i][0], p.pts[i][1], p.pts[i + 1][0], p.pts[i + 1][1], p.w / 2);
      }
    }
    for (const a of pavedF) {
      if (a.x > bx1 || a.x + a.w < bx0 || a.y > by1 || a.y + a.h < by0) continue;
      const ix0 = Math.max(0, Math.floor((a.x - bx0) / CELL));
      const ix1 = Math.min(gw - 1, Math.floor((a.x + a.w - bx0) / CELL));
      const iy0 = Math.max(0, Math.floor((a.y - by0) / CELL));
      const iy1 = Math.min(gh - 1, Math.floor((a.y + a.h - by0) / CELL));
      for (let iy = iy0; iy <= iy1; iy++) {
        const cy = by0 + (iy + 0.5) * CELL;
        if (cy < a.y || cy > a.y + a.h) continue;
        for (let ix = ix0; ix <= ix1; ix++) {
          const cx = bx0 + (ix + 0.5) * CELL;
          if (cx >= a.x && cx <= a.x + a.w) goal[iy * gw + ix] = 1;
        }
      }
    }

    let six = Math.floor((start.x - bx0) / CELL);
    let siy = Math.floor((start.y - by0) / CELL);
    six = clamp(six, 0, gw - 1);
    siy = clamp(siy, 0, gh - 1);
    // Zoek een vrije startcel vlak bij de deur.
    let startIdx = -1;
    for (let ring = 0; ring <= 4 && startIdx < 0; ring++) {
      for (let dy = -ring; dy <= ring && startIdx < 0; dy++) {
        for (let dx = -ring; dx <= ring; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
          const ix = six + dx, iy = siy + dy;
          if (ix < 0 || iy < 0 || ix >= gw || iy >= gh) continue;
          const idx = iy * gw + ix;
          if (blocked[idx]) continue;
          const cx = bx0 + (ix + 0.5) * CELL, cy = by0 + (iy + 0.5) * CELL;
          if (ring === 0 || segmentClear(start.x, start.y, cx, cy)) { startIdx = idx; six = ix; siy = iy; break; }
        }
      }
    }
    if (startIdx < 0) return null;

    const gScore = new Float32Array(N);
    gScore.fill(Infinity);
    const cameFrom = new Int32Array(N);
    cameFrom.fill(-1);
    const closed = new Uint8Array(N);
    const heapIdx = [];
    const heapF = [];
    const push = (idx, f) => {
      let i = heapIdx.length;
      heapIdx.push(idx); heapF.push(f);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heapF[p] <= heapF[i]) break;
        [heapIdx[p], heapIdx[i]] = [heapIdx[i], heapIdx[p]];
        [heapF[p], heapF[i]] = [heapF[i], heapF[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = heapIdx[0];
      const lastIdx = heapIdx.pop(), lastF = heapF.pop();
      if (heapIdx.length) {
        heapIdx[0] = lastIdx; heapF[0] = lastF;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1, r = l + 1;
          let m = i;
          if (l < heapIdx.length && heapF[l] < heapF[m]) m = l;
          if (r < heapIdx.length && heapF[r] < heapF[m]) m = r;
          if (m === i) break;
          [heapIdx[m], heapIdx[i]] = [heapIdx[i], heapIdx[m]];
          [heapF[m], heapF[i]] = [heapF[i], heapF[m]];
          i = m;
        }
      }
      return top;
    };
    gScore[startIdx] = 0;
    push(startIdx, 0);
    let goalIdx = -1;
    while (heapIdx.length) {
      const idx = pop();
      if (closed[idx]) continue;
      closed[idx] = 1;
      if (goal[idx]) { goalIdx = idx; break; }
      const ix = idx % gw, iy = (idx - ix) / gw;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = ix + dx, ny = iy + dy;
          if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
          const nidx = ny * gw + nx;
          if (blocked[nidx] || closed[nidx]) continue;
          if (dx && dy && (blocked[iy * gw + nx] || blocked[ny * gw + ix])) continue;
          const step = (dx && dy ? 1.4142 : 1) * CELL;
          const ng = gScore[idx] + step;
          if (ng < gScore[nidx]) {
            gScore[nidx] = ng;
            cameFrom[nidx] = idx;
            push(nidx, ng);
          }
        }
      }
    }
    if (goalIdx < 0) return null;

    const cellPts = [];
    for (let idx = goalIdx; idx !== -1; idx = cameFrom[idx]) {
      const ix = idx % gw, iy = (idx - ix) / gw;
      cellPts.push({ x: bx0 + (ix + 0.5) * CELL, y: by0 + (iy + 0.5) * CELL });
      if (idx === startIdx) break;
    }
    cellPts.reverse();
    const gx = bx0 + (six + 0.5) * CELL, gy = by0 + (siy + 0.5) * CELL;
    const last = cellPts[cellPts.length - 1] || { x: gx, y: gy };
    const target = nearestNetworkPoint(last.x, last.y);
    const route = [{ x: start.x, y: start.y }];
    // Sla de eerste cel over als die vrijwel op het startpunt ligt.
    for (const p of cellPts) {
      const prev = route[route.length - 1];
      if (Math.hypot(p.x - prev.x, p.y - prev.y) > 1) route.push(p);
    }
    if (target && isFinite(target.d) && isFinite(target.x) && isFinite(target.y)) {
      const prev = route[route.length - 1];
      if (Math.hypot(target.x - prev.x, target.y - prev.y) > 1) route.push({ x: target.x, y: target.y });
    }
    return route;
  }

  function simplifyRoute(route) {
    if (route.length <= 3) return route;
    const out = [route[0], route[1]];
    let anchor = 1;
    while (anchor < route.length - 1) {
      let j = route.length - 1;
      while (j > anchor + 1 && !segmentClear(route[anchor].x, route[anchor].y, route[j].x, route[j].y)) j--;
      if (j === anchor) j = anchor + 1;
      out.push(route[j]);
      anchor = j;
    }
    return out;
  }

  let generated = 0, skipped = 0, failed = 0;
  for (const b of world.buildings) {
    const left = b.x * S, top = b.y * S;
    const doorX = left + b.w / 2;
    const doorY = top + b.h + buildingFront;
    const near = nearestNetworkInfo(doorX, doorY);
    if (near.gap <= 10) { skipped++; continue; }

    const candidates = collectCandidates(doorX, doorY);
    if (!candidates.length) { failed++; continue; }
    const start = findStart(doorX, doorY);
    let route = null;
    for (const c of candidates.slice(0, 18)) {
      if (segmentClear(start.x, start.y, c.x, c.y)) {
        route = [{ x: doorX, y: doorY }, start, { x: c.x, y: c.y }];
        break;
      }
    }
    if (!route) {
      const gridRoute = gridPath(start, candidates);
      if (gridRoute) route = [{ x: doorX, y: doorY }, ...gridRoute];
    }
    if (!route) {
      const c = candidates[0];
      route = [{ x: doorX, y: doorY }, start, { x: c.x, y: c.y }];
      failed++;
    }
    const simplified = simplifyRoute(route);
    const basePts = simplified.map((p) => [p.x / S, p.y / S]);
    const path = { pts: basePts, w: PATH_W, access: true };
    world.paths.push(path);
    pathsF.push({ pts: simplified.map((p) => [p.x, p.y]), w: PATH_W });
    generated++;
  }
  world.doorPathStats = { generated, skipped, failed };
}

/* ------------------------------------------------------------------ */
/*  World construction                                                 */
/* ------------------------------------------------------------------ */

export function buildWorldBase() {
  const world = {
    W: BASE_W, H: BASE_H,
    roads: prepareRoads(),
    loops: loopSpecs.map((sp) => ({ ...sp, seed: [...sp.seed] })),
    piers: pierDefs.map((p) => ({ ...p })),
    water: waterShapes,
    pavedAreas,
    paths: paths.map((p) => ({ ...p, pts: p.pts.map((q) => [...q]) })),
    buildings: buildings.map((b) => ({ ...b, baseY: b.y + b.h + buildingFront })),
    props: [], trees: [], bushes: [], lamps: [], signs: [], npcs: [],
    solids: [], fences: [], fields: [], reserved: [], rocks: [], boats: [], animals: []
  };
  world.zoneAt = (x, y) => zoneForPoint(x, y);

  const addRect = (x, y, w, h, tag = '') => { const s = { type: 'rect', x, y, w, h, tag }; world.solids.push(s); return s; };
  const addCircle = (x, y, r, tag = '') => { const s = { type: 'circle', x, y, r, tag }; world.solids.push(s); return s; };
  const addSegment = (x1, y1, x2, y2, r = 5, tag = '') => { const s = { type: 'segment', x1, y1, x2, y2, r, tag }; world.solids.push(s); return s; };
  // Basiscoördinaten (kaart) en lokale maten (objecten) leven in twee
  // eenheden: lokaal blijft na scaleWorld gelijk, basis groeit met S mee.
  // L() rekent een lokale maat om naar basiscoördinaten.
  const L = (localPx) => localPx / WORLD_SCALE;

  // Buildings block movement across their footprint and front facade.
  for (const b of world.buildings) {
    addRect(b.x + 3, b.y + 3, b.w - 6, b.h + buildingFront - 5, 'building:' + b.id);
  }

  /* ---------------- Fields (decorative zones and fence lines) ---------------- */
  world.fields = [
    { type: 'wheat', x: 2560, y: 980, w: 320, h: 210, r: 10 },
    { type: 'pasture', x: 2040, y: 980, w: 240, h: 190, r: 12 },
    { type: 'veggie', x: 1620, y: 1000, w: 360, h: 170, r: 12 },
    { type: 'sunflower', x: 2440, y: 100, w: 480, h: 330 },
    { type: 'lavender', x: 3220, y: 2310, w: 700, h: 600 },
    { type: 'tulips', x: 2660, y: 790, w: 165, h: 160, round: true },
    ...expansionFields.map((f) => ({ ...f })),
    ...expansion2Fields.map((f) => ({ ...f }))
  ];

  // Pasture fence with an opening at the top
  const fenceRuns = [
    // pasture
    { x1: 2040, y1: 980, x2: 2120, y2: 980, color: '#f7f1e2' }, { x1: 2166, y1: 980, x2: 2280, y2: 980, color: '#f7f1e2' },
    { x1: 2280, y1: 980, x2: 2280, y2: 1170, color: '#f7f1e2' }, { x1: 2280, y1: 1170, x2: 2040, y2: 1170, color: '#f7f1e2' },
    { x1: 2040, y1: 1170, x2: 2040, y2: 980, color: '#f7f1e2' },
    // wheat field with gate opening on west side
    { x1: 2560, y1: 980, x2: 2880, y2: 980, color: '#c89a5e' }, { x1: 2880, y1: 980, x2: 2880, y2: 1190, color: '#c89a5e' },
    { x1: 2880, y1: 1190, x2: 2560, y2: 1190, color: '#c89a5e' },
    { x1: 2560, y1: 1190, x2: 2560, y2: 1108, color: '#c89a5e' }, { x1: 2560, y1: 1062, x2: 2560, y2: 980, color: '#c89a5e' }
  ];
  for (const f of fenceRuns) {
    world.fences.push(f);
    addSegment(f.x1, f.y1, f.x2, f.y2, 5, 'fence');
  }

  /* ---------------- Buildings: extra markers ---------------- */
  // Ruimte rondom een pand in basiscoördinaten (de lokale pandmaat gaat
  // eerst door L(), zodat na scaleWorld een marge van 20 px overblijft).
  for (const b of world.buildings) {
    world.reserved.push({
      x: b.x - L(20), y: b.y - L(20),
      w: L(b.w + 40), h: L(b.h + buildingFront + 40)
    });
  }

  /* ---------------- Prop helpers ---------------- */
  const P = (type, x, y, extra = {}) => { const p = { type, x, y, ...extra }; world.props.push(p); return p; };
  // Na de wereldvergroting staan lokale objecten in eindbeelden; hun anker
  // wordt in basiscoördinaten teruggeschaald zodat scaleWorld ze op hun plek zet.
  const PF = (type, fx, fy, extra = {}) => {
    const p = { type, x: fx / WORLD_SCALE, y: fy / WORLD_SCALE, ...extra };
    world.props.push(p);
    return p;
  };
  const addCircleF = (fx, fy, r, tag = '') => addCircle(fx / WORLD_SCALE, fy / WORLD_SCALE, r, tag);
  const addRectF = (fx, fy, w, h, tag = '') => addRect((fx - w / 2) / WORLD_SCALE, (fy - h / 2) / WORLD_SCALE, w, h, tag);
  // Rechthoekige botsvlakken van props hebben een lokaal formaat; alleen het
  // anker schaalt mee. Corrigeer de halve breedte daarvoor in basiscoördinaten.
  const addRectCentered = (x, y, w, h, tag = '') => addRect(x - w / (2 * WORLD_SCALE), y - h / (2 * WORLD_SCALE), w, h, tag);
  const solidOnProp = (p, r) => { addCircle(p.x, p.y, r, 'prop:' + p.type); };
  const reserved = (x, y, w, h) => world.reserved.push({ x: x - w / 2, y: y - h / 2, w, h });

  // --- Town plaza props (Marktplein) ---
  // De markt staat als één samenhangend geheel rond de fontein: kramen in
  // rijen, het terras op het cafédak en bankjes, bloembakken en kisten op
  // ruime afstand daaromheen. Alle maten zijn lokale eindbeeldmaten.
  const MARKET_X = 3415, MARKET_Y = 3273;
  PF('fountain', MARKET_X, MARKET_Y, { r: 36 });
  addCircleF(MARKET_X, MARKET_Y, 38, 'fountain');

  const addStall = (fx, fy, colors, goods) => {
    PF('stall', fx, fy, { w: 64, h: 40, colors, goods, icon: goods === 'fruit' ? 'apple' : 'flower' });
    addRectF(fx, fy, 64, 40, 'stall');
  };
  // West- en oostrij met drie kramen, met de fontein als middelpunt.
  addStall(3135, 3145, ['#ff8a5b', '#fff2de'], 'fruit');
  addStall(3135, 3250, ['#48a5a0', '#fff2de'], 'flowers');
  addStall(3135, 3355, ['#ffd166', '#fff2de'], 'fruit');
  addStall(3695, 3145, ['#cf5d80', '#fff2de'], 'flowers');
  addStall(3695, 3250, ['#6ca85f', '#fff2de'], 'fruit');
  addStall(3695, 3355, ['#5f8fd0', '#fff2de'], 'flowers');
  // Noord- en zuidrij van twee kramen, met een vrije middenas naar de fontein.
  addStall(3345, 3030, ['#e58a3d', '#fff2de'], 'fruit');
  addStall(3485, 3030, ['#7a5c9e', '#fff2de'], 'flowers');
  addStall(3345, 3516, ['#f26b5b', '#fff2de'], 'fruit');
  addStall(3485, 3516, ['#3ba7a3', '#fff2de'], 'flowers');

  // Kratten en vaten op de hoeken van de kramenrijen.
  PF('crate', 3075, 3090, { s: 20, color: '#c99a5e', kind: 'produce' });
  addCircleF(3075, 3090, 13, 'crate');
  PF('crate', 3075, 3380, { s: 18, color: '#b98a4f', kind: 'pumpkin' });
  addCircleF(3075, 3380, 12, 'crate');
  PF('barrel', 3758, 3090, { r: 12 });
  addCircleF(3758, 3090, 11, 'barrel');
  PF('barrel', 3758, 3380, { r: 12 });
  addCircleF(3758, 3380, 11, 'barrel');

  // Caféterras op het houten dek, net boven de markt.
  const addTable = (fx, fy, parasol) => {
    PF('table', fx, fy, { r: 15, parasol, parasol2: '#fff4e2' });
    addCircleF(fx, fy, 11, 'table');
  };
  addTable(3745, 2880, '#ff7b5a');
  addTable(3893, 2882, '#3ba7a3');
  addTable(4040, 2880, '#ffd166');
  // Terras op de oosthelft van het plein, onder de bloemenwinkel.
  addTable(4110, 3165, '#ff8a5b');
  addTable(4270, 3165, '#3ba7a3');
  addTable(4110, 3315, '#ffd166');
  addTable(4270, 3315, '#cf5d80');

  const addBench = (fx, fy, angle, color = '#c98d55') => {
    PF('bench', fx, fy, { angle, color });
    addCircleF(fx, fy, 10, 'bench');
  };
  addBench(2968, 3300, -Math.PI / 2);
  addBench(3868, 3300, Math.PI / 2);
  addBench(4440, 3165, Math.PI / 2);
  addBench(4440, 3315, Math.PI / 2);
  addBench(3260, 3615, Math.PI);
  addBench(3570, 3615, Math.PI);
  addBench(4140, 3615, Math.PI);

  const addPlanter = (fx, fy, w, h, colors) => {
    PF('planter', fx, fy, { w, h, colors });
    addRectF(fx, fy, w, h, 'planter');
  };
  addPlanter(3208, 3870, 50, 22, ['#ff7a7a', '#ffd166', '#f7b4c8']);
  addPlanter(3512, 3870, 50, 22, ['#ffd166', '#ff8a5b', '#fff3e0']);
  addPlanter(4310, 3870, 50, 22, ['#ffd166', '#ff8a5b', '#fff3e0']);
  // Bloembak tussen de bloemenwinkel en het oosterras.
  addPlanter(4180, 3045, 150, 22, ['#f7b4c8', '#ffd166', '#8ecbff']);

  // --- Town signs of life ---
  PF('flowerbed', 2985, 3060, { r: 19, colors: ['#ff9aa8', '#ffd166', '#fff2f0'] });
  PF('flowerbed', 4470, 3060, { r: 19, colors: ['#f7b4c8', '#ffd166', '#8ecbff'] });
  PF('flowerbed', 2970, 3790, { r: 18, colors: ['#ffb3c7', '#fff0f5', '#ffd166'] });
  PF('flowerbed', 4420, 3560, { r: 18, colors: ['#ffb3c7', '#ffd166', '#fff2f0'] });
  PF('flowerbed', 4450, 3800, { r: 18, colors: ['#ffd166', '#ff9fb5', '#fff2f0'] });
  PF('bin', 4245, 3730);
  PF('bin', 3015, 3720);
  PF('hydrant', 4240, 3945);

  // --- Farm props ---
  P('windmill', 2740, 870, { r: 40 });
  addCircle(2740, 870, 42, 'windmill');
  P('haybale', 2552, 934, { r: 16 });
  solidOnProp(world.props[world.props.length - 1], 15);
  P('haybale', 2588, 950, { r: 15 });
  solidOnProp(world.props[world.props.length - 1], 14);
  P('haybale', 2540, 974, { r: 14 });
  solidOnProp(world.props[world.props.length - 1], 13);
  P('scarecrow', 1655, 1060, { hat: '#e9c56b' });
  addCircle(1655, 1060, 7, 'scarecrow');
  P('crate', 2502, 1008, { s: 22, color: '#c99a5e', kind: 'produce' });
  addCircle(2502, 1008, 14, 'crate');
  P('crate', 2536, 1018, { s: 18, color: '#b98a4f', kind: 'pumpkin' });
  addCircle(2536, 1018, 12, 'crate');
  P('bench', 1948, 918, { angle: 0, color: '#bd7f4c' });
  addCircle(1948, 918, 9, 'bench');

  // --- Park props ---
  P('gazebo', 1690, 1435, { r: 43 });
  for (const a of [0, 1.047, 2.094, 3.142, 4.189, 5.236]) {
    // thin posts; keep the centre walkable
    addCircle(1690 + Math.cos(a + 0.52) * 38, 1435 + Math.sin(a + 0.52) * 38, 4.5, 'gazebo-post');
  }
  P('bench', 1708, 1606, { angle: 0.95, color: '#c98d55' });
  addCircle(1708, 1606, 9, 'bench');
  P('bench', 2530, 1892, { angle: -0.65, color: '#c98d55' });
  addCircle(2530, 1892, 9, 'bench');
  P('bench', 2056, 1996, { angle: 0.1, color: '#c98d55' });
  addCircle(2056, 1996, 9, 'bench');
  P('flowerbed', 1798, 1852, { r: 28, colors: ['#ffb3c7', '#fff0f5', '#ffd166'] });
  P('flowerbed', 2620, 1770, { r: 24, colors: ['#ff9fb5', '#ffe3ef', '#ffd166'] });
  P('flowerbed', 2130, 1582, { r: 20, colors: ['#ffd166', '#ff9fb5', '#fff2f0'] });
  P('picnicbasket', 1000, 1886, { r: 8 });
  addCircle(1000, 1886, 7, 'picnicbasket');

  // --- Campsite props ---
  P('tent', 1966, 252, { angle: 0.24, color: '#ef7a5c', color2: '#ffd166', r: 24 });
  addCircle(1966, 252, 23, 'tent');
  P('tent', 2292, 252, { angle: -0.2, color: '#3d9a9a', color2: '#fff1c9', r: 24 });
  addCircle(2292, 252, 23, 'tent');
  P('campfire', 2152, 292, { r: 15 });
  addCircle(2152, 292, 14, 'campfire');
  P('camper', 2262, 366, { angle: 0.08, r: 28 });
  addRectCentered(2262, 366, 54, 34, 'camper');
  P('bench', 2102, 242, { angle: 0.35, color: '#b9804d' });

  // --- Forest cottage details ---
  P('woodpile', 476, 862, { angle: 0.1 });
  P('flowerbed', 618, 900, { r: 17, colors: ['#ffd166', '#fff1d6', '#f7b4c8'] });
  P('mushrooms', 366, 842, { kind: 'fairy' });

  // --- Harbor props ---
  P('lighthouse', 3550, 645, { r: 40 });
  addCircle(3550, 645, 38, 'lighthouse');
  P('crate', 3078, 936, { s: 24, color: '#c99a5e', kind: 'fish' });
  addCircle(3078, 936, 15, 'crate');
  P('crate', 3092, 962, { s: 20, color: '#b78a50', kind: 'produce' });
  addCircle(3092, 962, 13, 'crate');
  P('barrel', 3070, 1182, { r: 13 });
  addCircle(3070, 1182, 12, 'barrel');
  P('barrel', 3086, 1198, { r: 12 });
  addCircle(3086, 1198, 11, 'barrel');
  P('crate', 3320, 922, { s: 24, color: '#c99a5e', kind: 'fish' });
  addCircle(3320, 922, 15, 'crate');
  P('crate', 3338, 914, { s: 18, color: '#b78a50', kind: 'produce' });
  addCircle(3338, 914, 12, 'crate');
  P('barrel', 3328, 1196, { r: 13 });
  addCircle(3328, 1196, 12, 'barrel');
  P('rope', 3368, 760);
  P('buoy', 3380, 832, { color: '#f26b5b' });
  P('planter', 3304, 878, { w: 44, h: 20, colors: ['#ffd166', '#ff8a5b', '#fff3e0'] });
  addCircle(3304, 878, 10, 'planter');
  P('bench', 3420, 720, { angle: 2.3, color: '#c98d55' });

  // --- South lake / kiosk ---
  P('table', 1548, 2468, { r: 15, parasol: '#2f9aa0', parasol2: '#fff4e2' });
  addCircle(1548, 2468, 11, 'table');
  P('table', 1738, 2470, { r: 15, parasol: '#ffd166', parasol2: '#fff4e2' });
  addCircle(1738, 2470, 11, 'table');
  P('beachset', 2080, 2368, { color: '#ff7b5a' });
  P('beachset', 2450, 2358, { color: '#3ba7a3' });
  P('beachset', 2624, 2436, { color: '#f2b33d' });
  P('beachset', 1900, 2450, { color: '#9a7bd0' });

  // --- Orchard stand & lavender cart ---
  P('farmstand', 1085, 2662, { w: 60, h: 34 });
  addRectCentered(1085, 2662, 60, 34, 'farmstand');
  P('cart', 3392, 2466, { r: 24 });
  addCircle(3392, 2466, 19, 'cart');

  // --- Hill viewpoint bench & telescope ---
  P('bench', 1160, 208, { angle: 0, color: '#c98d55' });
  addCircle(1160, 208, 9, 'bench');
  P('telescope', 1208, 170, { angle: -0.25 });
  addCircle(1208, 170, 6, 'telescope');

  // --- Cliff viewpoint bench ---
  P('bench', 3332, 322, { angle: -0.6, color: '#c98d55' });
  addCircle(3332, 322, 9, 'bench');

  // --- Zonnekust beach props ---
  P('beachset', 4678, 2520, { color: '#ff7b5a' });
  P('beachset', 4684, 2960, { color: '#3ba7a3' });
  P('beachset', 4672, 3315, { color: '#f2b33d' });

  /* ---------------- Uitbreiding: meubilair in de nieuwe kernen ---------------- */
  for (const ep of expansionProps) {
    P(ep.type, ep.x, ep.y, { ...ep.extra });
    if (!ep.solid) continue;
    if (ep.solid.r !== undefined) {
      addCircle(ep.x, ep.y, ep.solid.r, 'prop:' + ep.type);
    } else if (ep.solid.w !== undefined) {
      addRectCentered(ep.x, ep.y, ep.solid.w, ep.solid.h, 'prop:' + ep.type);
    }
    // Houd echte stopplekken vrij van bomen en struiken.
    if (ep.type !== 'flowerbed' && ep.type !== 'hydrant') {
      reserved(ep.x, ep.y, 44, 44);
    }
  }

  /* ---------------- Zuidelijke uitbreiding: meubilair in de nieuwe streken ---------------- */
  for (const ep of expansion2Props) {
    P(ep.type, ep.x, ep.y, { ...ep.extra });
    if (!ep.solid) continue;
    if (ep.solid.r !== undefined) {
      addCircle(ep.x, ep.y, ep.solid.r, 'prop:' + ep.type);
    } else if (ep.solid.w !== undefined) {
      addRectCentered(ep.x, ep.y, ep.solid.w, ep.solid.h, 'prop:' + ep.type);
    }
    if (ep.type !== 'flowerbed' && ep.type !== 'hydrant') {
      reserved(ep.x, ep.y, 44, 44);
    }
  }

  // --- Signs ---
  for (const s of signDefs) {
    const sign = { ...s, type: 'sign' };
    world.signs.push(sign);
    world.props.push(sign);
    addCircle(s.x, s.y, 5, 'sign');
  }

  /* ---------------- NPCs, animals & boats ---------------- */
  for (const n of npcDefs) {
    const npc = { ...n, phase: (n.x * 0.013) % TAU };
    world.npcs.push(npc);
    addCircle(n.x, n.y, 10 * (n.scale || 1), 'npc:' + n.id);
    reserved(n.x, n.y, 54, 54);
  }

  // Camp clearing and viewpoints
  world.reserved.push({ x: 1880, y: 175, w: 450, h: 250 });   // camp
  world.reserved.push({ x: 1168, y: 152, w: 120, h: 100 });   // hill viewpoint
  world.reserved.push({ x: 3290, y: 270, w: 140, h: 110 });   // cliff viewpoint
  world.reserved.push({ x: 1630, y: 1380, w: 120, h: 115 });  // gazebo clearing
  world.reserved.push({ x: 1180, y: 1940, w: 160, h: 130 });  // meadow rest area

  // Cows and sheep in the pasture
  const animals = [
    { type: 'cow', x: 2084, y: 1052, angle: -0.35, variant: 0, phase: 0.4, solid: 16 },
    { type: 'cow', x: 2180, y: 1046, angle: 0.5, variant: 1, phase: 2.1, solid: 16 },
    { type: 'cow', x: 2238, y: 1122, angle: -0.9, variant: 2, phase: 4.4, solid: 16 },
    { type: 'sheep', x: 2088, y: 1122, angle: 0.2, variant: 0, phase: 1.2, solid: 12 },
    { type: 'sheep', x: 2142, y: 1100, angle: -0.6, variant: 1, phase: 3.7, solid: 12 },
    // Klaverweiden: vee in de weilanden tussen de akkers.
    { type: 'cow', x: 430, y: 4435, angle: -0.35, variant: 1, phase: 0.4, solid: 16 },
    { type: 'cow', x: 520, y: 4485, angle: 0.5, variant: 2, phase: 2.1, solid: 16 },
    { type: 'sheep', x: 400, y: 4525, angle: 1.2, variant: 0, phase: 1.2, solid: 12 },
    { type: 'sheep', x: 450, y: 5035, angle: 0.2, variant: 1, phase: 3.7, solid: 12 },
    { type: 'cow', x: 520, y: 5140, angle: -0.9, variant: 0, phase: 4.4, solid: 16 },
    { type: 'cow', x: 1080, y: 5680, angle: 0.35, variant: 2, phase: 0.8, solid: 16 },
    { type: 'cow', x: 1300, y: 5750, angle: -0.5, variant: 1, phase: 2.7, solid: 16 },
    { type: 'sheep', x: 1160, y: 5640, angle: 0.2, variant: 0, phase: 1.9, solid: 12 },
    { type: 'sheep', x: 1360, y: 5700, angle: -0.6, variant: 1, phase: 3.1, solid: 12 }
  ];
  for (const a of animals) {
    world.animals.push({ ...a, kind: 'grazing' });
    addCircle(a.x, a.y, a.solid, a.type);
  }
  const chickenHomes = [[2388, 1048], [2426, 1022], [2468, 1054], [2382, 1016], [2448, 1062]];
  chickenHomes.forEach((h, i) => {
    world.animals.push({ type: 'chicken', kind: 'chicken', x: h[0], y: h[1], homeX: h[0], homeY: h[1], angle: i * 1.3, timer: i * 0.7, variant: i % 3 });
  });
  // Ducks swim ellipses inside ponds and the lake
  const ducks = [
    { cx: 2040, cy: 1712, rx: 60, ry: 28, speed: 0.22, phase: 0.2, variant: 0 },
    { cx: 2390, cy: 1842, rx: 52, ry: 24, speed: -0.19, phase: 2.0, variant: 1 },
    { cx: 2438, cy: 1726, rx: 36, ry: 18, speed: 0.26, phase: 4.1, variant: 2 },
    { cx: 2190, cy: 2570, rx: 95, ry: 34, speed: 0.12, phase: 1.0, variant: 0 },
    { cx: 2500, cy: 2700, rx: 82, ry: 30, speed: -0.14, phase: 3.2, variant: 1 },
    { cx: 2135, cy: 3975, rx: 68, ry: 24, speed: 0.16, phase: 0.7, variant: 0 },
    { cx: 2380, cy: 3945, rx: 58, ry: 28, speed: -0.18, phase: 2.9, variant: 1 }
  ];
  for (const d of ducks) world.animals.push({ type: 'duck', kind: 'duck', ...d, x: d.cx + d.rx, y: d.cy });

  world.boats = [
    { type: 'fishing', x: 3508, y: 902, angle: 0.45, hull: '#f1e4c8', stripe: '#e85f4a' },
    { type: 'sail', x: 3552, y: 1072, angle: -0.3, hull: '#fff3df', stripe: '#3a87a8' },
    { type: 'row', x: 3512, y: 1168, angle: 0.5, hull: '#d99a58', stripe: '#8f5c34' },
    { type: 'sail', x: 2148, y: 2552, angle: 0.35, hull: '#fff3df', stripe: '#e85f4a' },
    { type: 'row', x: 2470, y: 2690, angle: -0.45, hull: '#e2a45f', stripe: '#8f5c34' },
    { type: 'fishing', x: 2604, y: 2492, angle: 2.65, hull: '#f4ebd8', stripe: '#3a87a8' },
    { type: 'row', x: 2428, y: 1812, angle: 2.5, hull: '#d99a58', stripe: '#8f5c34' },
    // Boten voor de kust van Zuidkaai en Zonnehaven
    { type: 'fishing', x: 4742, y: 4468, angle: 2.95, hull: '#f1e4c8', stripe: '#e85f4a' },
    { type: 'row', x: 4756, y: 4780, angle: -0.25, hull: '#d99a58', stripe: '#8f5c34' },
    { type: 'sail', x: 4762, y: 5210, angle: 2.7, hull: '#fff3df', stripe: '#3a87a8' },
    { type: 'fishing', x: 4758, y: 5730, angle: 2.8, hull: '#f1e4c8', stripe: '#3a87a8' }
  ];

  // Zorg dat elk gebouw een zichtbaar tuin-/toegangspad vanaf de deur naar
  // het dichtstbijzijnde pad, plein of de wegrand krijgt. Dit gebeurt vóór de
  // bomen en lampen, zodat die de nieuwe paden vrijhouden.
  ensureBuildingPaths(world);

  /* ---------------- Trees, bushes, rocks, lamps ---------------- */
  const rng = mulberry32(20261225);
  world.rng = rng;
  for (const f of world.fields) reserved(f.x + f.w / 2, f.y + f.h / 2, f.w + 18, f.h + 18);

  const TREE_DEFS = {
    oak: { trunk: 15 }, birch: { trunk: 8.5 }, pine: { trunk: 10 }, blossom: { trunk: 10.5 },
    willow: { trunk: 13.5 }, poplar: { trunk: 8 }, fruit: { trunk: 10 }
  };

  // Alle controles hieronder werken in basiscoördinaten; afstanden tot wegen,
  // paden en vaste objecten worden daarvoor uit lokale beeldmaten omgerekend.
  function nearRoadBase(x, y, padFinal = 0) {
    for (const r of world.roads) {
      if (distToSegment(x, y, r.a[0], r.a[1], r.b[0], r.b[1]) < L(r.w / 2 + padFinal)) return true;
    }
    return false;
  }
  function pathClearanceBase(x, y) {
    let best = Infinity;
    for (const p of world.paths) {
      const d = (distToPolyline(x, y, p.pts) - L(p.w / 2)) * WORLD_SCALE;
      if (d < best) best = d;
    }
    return best;
  }
  function inFieldBase(x, y, marginFinal = 0) {
    const m = L(marginFinal);
    for (const f of world.fields) {
      if (x > f.x - m && x < f.x + f.w + m && y > f.y - m && y < f.y + f.h + m) return true;
    }
    return false;
  }
  function hitsSolidBase(x, y, rFinal = 0) {
    const r = L(rFinal);
    for (const s of world.solids) {
      if (s.type === 'rect') {
        const nx = clamp(x, s.x, s.x + L(s.w));
        const ny = clamp(y, s.y, s.y + L(s.h));
        if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) return true;
      } else if (s.type === 'circle') {
        const rr = r + L(s.r);
        if ((x - s.x) ** 2 + (y - s.y) ** 2 < rr * rr) return true;
      } else if (s.type === 'segment') {
        if (distToSegment(x, y, s.x1, s.y1, s.x2, s.y2) < r + L(s.r || 5)) return true;
      }
    }
    return false;
  }

  function freeSpot(x, y, r, extra = {}) {
    const rb = L(r);
    if (x < L(26 + r) || x > BASE_W - L(26 + r) || y < L(26 + r) || y > BASE_H - L(26 + r)) return false;
    if (inWater(world, x, y, L(r + 12))) return false;
    if (inPavedArea(x, y, L(r + 8), world.pavedAreas)) return false;
    if (nearRoadBase(x, y, r + 12)) return false;
    if (pathClearanceBase(x, y) < r + 8) return false;
    if (hitsSolidBase(x, y, r + 5)) return false;
    if (!extra.ignoreReserved) {
      for (const z of world.reserved) {
        if (x > z.x - rb && x < z.x + z.w + rb && y > z.y - rb && y < z.y + z.h + rb) return false;
      }
    }
    if (extra.avoid && extra.avoid(x, y)) return false;
    return true;
  }

  function tryTree(x, y, type, scale = 1, opts = {}) {
    const def = TREE_DEFS[type];
    const trunk = opts.trunk ?? def.trunk * scale;
    const clearance = trunk + 9;
    if (!freeSpot(x, y, clearance, opts)) return false;
    const t = {
      type, x, y, scale, trunk,
      variant: opts.variant ?? Math.floor(rng() * 4),
      seed: rng() * TAU
    };
    world.trees.push(t);
    addCircle(x, y, trunk, 'tree');
    return true;
  }

  function scatter(region, count, types, scaleMin, scaleMax, extra = {}) {
    let placed = 0, tries = 0;
    const r = new RngStream(extra.seed ?? Math.floor(rng() * 1e9));
    const maxTries = count * 70;
    while (placed < count && tries < maxTries) {
      tries++;
      const x = lerp(region[0], region[2], r.next());
      const y = lerp(region[1], region[3], r.next());
      const type = types[Math.floor(r.next() * types.length)];
      const scale = lerp(scaleMin, scaleMax, r.next());
      if (tryTree(x, y, type, scale, extra)) placed++;
    }
    return placed;
  }

  // Landmark trees
  tryTree(1145, 1735, 'oak', 1.62, { trunk: 31, variant: 0 });
  tryTree(2198, 1762, 'blossom', 1.3, { trunk: 15, variant: 0 });
  tryTree(455, 622, 'oak', 1.36, { trunk: 24, variant: 1 });
  tryTree(92, 772, 'oak', 1.22, { trunk: 21, variant: 2 });
  tryTree(574, 432, 'birch', 1.14, { variant: 1 });
  tryTree(1668, 1404, 'blossom', 1.08, { variant: 0 });

  // Wild forest
  scatter([46, 70, 672, 1200], 112, ['oak', 'birch', 'pine', 'pine', 'oak', 'birch'], 0.84, 1.14, { seed: 11 });
  // Town greenery
  scatter([724, 596, 1438, 1232], 13, ['blossom', 'oak', 'birch', 'blossom'], 0.8, 1.02, { seed: 23 });
  // Farm edges and corners
  scatter([1584, 666, 2948, 1218], 12, ['poplar', 'oak', 'birch', 'poplar'], 0.82, 1.02, { seed: 37 });
  // Kersenpark
  scatter([1584, 1392, 2940, 2132], 27, ['blossom', 'blossom', 'blossom', 'oak', 'birch', 'willow'], 0.8, 1.1, { seed: 41 });
  // Sunflower meadow
  scatter([764, 1372, 1442, 2126], 13, ['blossom', 'oak', 'birch', 'blossom'], 0.82, 1.08, { seed: 53 });
  // Hills and campsite (camp clearing is reserved)
  scatter([756, 52, 2936, 552], 40, ['pine', 'oak', 'birch', 'poplar', 'pine'], 0.82, 1.1, {
    seed: 67, avoid: (x, y) => x > 770 && x < 1330 && y > 275 && y < 545
  });
  // Witte Kliffen
  scatter([3060, 58, 3872, 430], 14, ['pine', 'birch', 'oak'], 0.78, 1.02, { seed: 71 });
  // Spiegelmeer
  scatter([1572, 2232, 2938, 2966], 33, ['willow', 'oak', 'blossom', 'birch', 'willow'], 0.82, 1.1, { seed: 83 });
  // Orchard edges (keep the grid itself tidy)
  scatter([46, 2254, 1410, 2966], 15, ['oak', 'birch', 'willow', 'blossom'], 0.84, 1.08, {
    seed: 97, avoid: (x, y) => (x > 768 && x < 1408 && y > 2420 && y < 2966) || (x < 770 && y > 2760)
  });
  // Lavender borders
  scatter([3014, 2238, 3960, 2968], 15, ['poplar', 'oak', 'birch', 'poplar'], 0.82, 1.06, {
    seed: 101, avoid: (x, y) => x > 3190 && x < 3950 && y > 2280 && y < 2940
  });
  // Zonnekust coast, dunes and southern boulevards
  scatter([4020, 1780, 4610, 2980], 28, ['poplar', 'oak', 'birch', 'poplar', 'blossom'], 0.8, 1.08, { seed: 113 });
  // Duinpark: een handvol sierbomen tussen de grindpaadjes
  scatter([4340, 1940, 4480, 2350], 9, ['blossom', 'blossom', 'oak', 'birch', 'poplar'], 0.78, 1.0, { seed: 137 });
  scatter([3060, 3010, 4590, 3500], 34, ['poplar', 'oak', 'birch', 'willow', 'poplar', 'blossom'], 0.82, 1.1, { seed: 127 });
  scatter([50, 3010, 1460, 3510], 26, ['oak', 'birch', 'willow', 'oak'], 0.84, 1.12, { seed: 131 });

  // Zuidelijke uitbreiding: bomen rond Bollenvallei, Wilgenmeer en Zuidkaai
  scatter([50, 3625, 1440, 3890], 15, ['oak', 'birch', 'willow', 'blossom'], 0.82, 1.06, { seed: 151 });
  scatter([330, 4050, 1470, 4250], 7, ['blossom', 'willow', 'birch', 'oak'], 0.84, 1.05, { seed: 181 });
  scatter([40, 4320, 1440, 4480], 9, ['willow', 'oak', 'blossom', 'birch'], 0.82, 1.06, { seed: 157 });
  scatter([1560, 3610, 2940, 4250], 30, ['willow', 'oak', 'willow', 'birch', 'blossom'], 0.84, 1.1, { seed: 163 });
  scatter([3040, 3610, 4440, 3900], 12, ['poplar', 'oak', 'birch', 'blossom'], 0.82, 1.05, { seed: 167 });
  scatter([3040, 4050, 4460, 4250], 7, ['poplar', 'blossom', 'birch', 'oak'], 0.84, 1.04, { seed: 191 });
  scatter([3060, 4296, 4410, 4392], 5, ['poplar', 'willow', 'birch'], 0.8, 1.02, { seed: 173 });
  scatter([4350, 4290, 4570, 4380], 3, ['poplar', 'pine', 'birch'], 0.8, 0.98, { seed: 179 });

  // Klaverweiden: windbrekers en erfbeplanting langs de akkers.
  scatter([40, 4335, 1460, 6070], 38, ['poplar', 'oak', 'birch', 'willow', 'poplar'], 0.82, 1.08, {
    seed: 211, avoid: (x, y) => inFieldBase(x, y, 22)
  });
  // Zonnehaven: stadsbomen in de binnentuinen en langs de promenade.
  scatter([3035, 4300, 4615, 6070], 42, ['blossom', 'poplar', 'oak', 'birch', 'willow'], 0.8, 1.04, { seed: 223 });
  // Middenwoud: dicht bos tussen de Klaverweiden en Zonnehaven.
  scatter([1560, 4320, 2940, 6090], 280, ['oak', 'pine', 'pine', 'birch', 'oak', 'willow'], 0.86, 1.2, { seed: 229 });
  // Groot Zuidwoud: het grote zuidelijke bos rond de onverharde paden,
  // met open plekken bij de boswachtershut, het kampvuur en de zuidhut.
  scatter([40, 6180, 4750, 7500], 820, ['oak', 'pine', 'pine', 'birch', 'oak', 'willow', 'pine', 'birch'], 0.88, 1.24, {
    seed: 227,
    avoid: (x, y) => (x > 2110 && x < 2290 && y > 7245 && y < 7425) ||
      (x > 2895 && x < 3065 && y > 6900 && y < 7050) ||
      (x > 3945 && x < 4105 && y > 7115 && y < 7285)
  });

  // Orchard rows
  const orchardCols = [804, 894, 984, 1074, 1164, 1254, 1344, 1434];
  const orchardRows = [2470, 2560, 2820, 2902, 2984, 3066, 3148];
  for (let ri = 0; ri < orchardRows.length; ri++) {
    for (let ci = 0; ci < orchardCols.length; ci++) {
      const x = orchardCols[ci] + ((ri % 2) ? 10 : 0);
      const y = orchardRows[ri] + ((ci % 2) ? -4 : 4);
      tryTree(x, y, 'fruit', 0.86 + ((ci * 7 + ri * 3) % 5) * 0.025, { variant: (ci + ri) % 3, ignoreReserved: true });
    }
  }

  // Bushes (no collision, just soft greenery)
  function tryBush(x, y, scale, bloom, opts = {}) {
    if (!freeSpot(x, y, 12 * scale, opts)) return false;
    if (world.bushes.some((b) => dist(b.x, b.y, x, y) < L(46))) return false;
    world.bushes.push({ type: bloom ? 'bushFlower' : 'bush', x, y, scale, variant: Math.floor(rng() * 3), bloomVariant: Math.floor(rng() * 3), seed: rng() * TAU });
    return true;
  }
  const bushRegions = [
    [[60, 80, 680, 1180], 22, 0.25], [[720, 600, 1440, 1220], 10, 0.5], [[1580, 660, 2940, 1210], 9, 0.2],
    [[1580, 1380, 2940, 2120], 18, 0.55], [[760, 1370, 1440, 2120], 15, 0.6], [[760, 60, 2940, 550], 14, 0.4],
    [[3060, 60, 3860, 430], 7, 0.3], [[1572, 2230, 2940, 2960], 14, 0.55], [[50, 2250, 1400, 2960], 10, 0.35],
    [[3015, 2240, 3950, 2960], 9, 0.25], [[4030, 1780, 4600, 2980], 10, 0.45],
    [[3060, 3020, 4590, 3500], 15, 0.5], [[50, 3020, 1450, 3500], 11, 0.45],
    [[50, 3640, 1440, 4480], 15, 0.6], [[1560, 3620, 2940, 4260], 20, 0.45], [[3040, 3620, 4450, 4360], 15, 0.5],
    [[40, 4340, 1460, 6070], 24, 0.5, (x, y) => inFieldBase(x, y, 22)],
    [[3035, 4300, 4610, 6070], 22, 0.6],
    [[1560, 4330, 2940, 6060], 70, 0.2],
    [[40, 6190, 4740, 7470], 190, 0.15]
  ];
  for (const [region, count, bloomChance, avoid] of bushRegions) {
    let placed = 0, tries = 0;
    while (placed < count && tries++ < count * 55) {
      const x = lerp(region[0], region[2], rng()), y = lerp(region[1], region[3], rng());
      const opts = avoid ? { avoid } : {};
      if (tryBush(x, y, 0.8 + rng() * 0.45, rng() < bloomChance, opts)) placed++;
    }
  }

  // Rocks
  function tryRock(x, y, scale, opts = {}) {
    if (!freeSpot(x, y, 13 * scale, opts)) return false;
    const p = { type: 'rock', x, y, scale, variant: Math.floor(rng() * 3) };
    world.props.push(p);
    addCircle(x, y, 10 * scale, 'rock');
    return true;
  }
  const rockSpots = [
    [3140, 240, 1.2], [3202, 342, 0.9], [3640, 308, 1.35], [3720, 386, 0.85], [3484, 368, 0.75],
    [430, 520, 1.0], [146, 1030, 0.85], [602, 1110, 0.8], [486, 1010, 0.7],
    [1770, 1720, 0.8], [2730, 2050, 0.9], [1700, 2306, 0.85],
    [860, 2160, 0.8], [1380, 1460, 0.65], [3048, 2428, 0.9], [3660, 2262, 1.0],
    [1938, 2748, 0.75], [2780, 2900, 0.9],
    [4300, 1840, 0.9], [4610, 2560, 0.8], [4650, 2240, 0.75], [4300, 3100, 0.9],
    [3320, 3300, 0.7], [870, 3120, 0.8],
    [1680, 3850, 0.8], [2740, 4090, 0.9], [2640, 3690, 0.7], [4510, 4360, 0.85], [3300, 3640, 0.8], [4040, 4380, 0.75],
    // Groot Zuidwoud: rotsen en keien langs de bospaden.
    [1600, 6800, 0.9], [2800, 6900, 1.1], [3600, 6600, 0.85], [900, 7200, 1.0], [4200, 7240, 0.8], [2100, 6220, 0.9]
  ];
  for (const [x, y, s] of rockSpots) tryRock(x, y, s, { ignoreReserved: false });

  // Street lamps
  function pushLamp(x, y, opts = {}) {
    if (x < L(28) || x > BASE_W - L(28) || y < L(28) || y > BASE_H - L(28)) return false;
    if (inWater(world, x, y, L(14))) return false;
    if (!opts.allowPaved && inPavedArea(x, y, opts.manual ? 0 : L(4), world.pavedAreas)) return false;
    if (!opts.allowRoad && nearRoadBase(x, y, 17)) return false;
    if (!opts.allowPath && pathClearanceBase(x, y) < 10) return false;
    if (!opts.allowField) {
      for (const f of world.fields) {
        if (x > f.x - L(8) && x < f.x + f.w + L(8) && y > f.y - L(8) && y < f.y + f.h + L(8)) return false;
      }
    }
    if (!opts.ignoreSolid && hitsSolidBase(x, y, opts.manual ? 4 : 8)) return false;
    if (!opts.ignoreSpacing && world.lamps.some((l) => dist(l.x, l.y, x, y) < L(78))) return false;
    const lamp = { x, y, variant: opts.variant ?? 'classic' };
    world.lamps.push(lamp);
    world.props.push({ type: 'lamp', x, y, variant: lamp.variant });
    return true;
  }
  // A few hand-placed plaza and park lamps
  pushLamp(922, 962, { manual: true, allowPaved: true, allowPath: true, ignoreSolid: true });
  pushLamp(922, 1164, { manual: true, allowPaved: true, allowPath: true, ignoreSolid: true });
  pushLamp(1428, 1220, { manual: true, allowPaved: true, allowPath: true, allowRoad: true, ignoreSolid: true });
  pushLamp(1433, 1080, { manual: true, allowPaved: true, allowPath: true, allowRoad: true, ignoreSolid: true });
  pushLamp(1852, 1722, { manual: true, allowPaved: true, allowPath: true, allowField: true, ignoreSpacing: true });
  pushLamp(2226, 2044, { manual: true, allowPaved: true, allowPath: true, allowField: true, ignoreSpacing: true });
  pushLamp(2614, 1966, { manual: true, allowPaved: true, allowPath: true, allowField: true, ignoreSpacing: true });
  pushLamp(1782, 1516, { manual: true, allowPaved: true, allowPath: true, allowField: true, ignoreSpacing: true });
  pushLamp(2238, 1480, { manual: true, allowPaved: true, allowPath: true, allowField: true, ignoreSpacing: true });
  pushLamp(944, 1818, { manual: true, allowPaved: true, allowPath: true, allowField: true, ignoreSpacing: true });
  pushLamp(1644, 2728, { manual: true, allowPaved: true, allowPath: true, allowField: true, ignoreSpacing: true });
  pushLamp(2072, 452, { manual: true, allowPaved: true, allowPath: true, allowField: true, ignoreSpacing: true });
  pushLamp(214, 1084, { manual: true, allowPaved: true, allowPath: true, allowField: true, ignoreSpacing: true });
  pushLamp(3292, 760, { manual: true, allowPaved: true, allowPath: true, allowField: true, ignoreSpacing: true });

  // Lamps along the roads, both sides. De afstand tot de weg en de
  // onderlinge tussenruimte blijven lokale beeldmaten; de route loopt in
  // basiscoördinaten en wordt daarna met S meegeschaald.
  for (const r of world.roads) {
    const side = L(r.w / 2 + 22);
    const step = L(r.ext ? 290 : 240);
    const start = L((r.trimA || 0) + 72);
    const end = r.len - L((r.trimB || 0) + 46);
    const nx = -r.uy, ny = r.ux;
    for (const sgn of [-1, 1]) {
      for (let s = start; s <= end; s += step) {
        const x = r.a[0] + r.ux * s + nx * side * sgn;
        const y = r.a[1] + r.uy * s + ny * side * sgn;
        pushLamp(x, y, {});
      }
    }
  }

  return world;
}

/* ------------------------------------------------------------------ */
/*  World scaling (area x12.5: every axis x sqrt(10) ~ 3.16)          */
/* ------------------------------------------------------------------ */

/*
 * De vallei heeft tien keer zoveel oppervlakte gekregen: elke as is met
 * WORLD_SCALE (√10 ≈ 3,16) vermenigvuldigd. Ankerpunten, wegtracés, velden,
 * water en zones schalen mee, terwijl lokale objecten (gebouwen, bomen,
 * voertuigen, wegbreedte, paden, botsingen en loopafstanden) hun handgemaakte
 * maat houden. Zo blijft de bediening en de beeldtaal precies hetzelfde,
 * maar is er ruim drie keer zoveel afstand en tien keer zoveel land om te
 * doorkruisen, met drie nieuwe kernen (Heuvelkling, Appeldorp en Duinstad)
 * en de zuidelijke streken Bollenvallei, Wilgenmeer en Zuidkaai.
 */
export function scaleWorld(base) {
  const S = WORLD_SCALE;
  const w = JSON.parse(JSON.stringify(base));
  // Function-valued NPC dialogue is not preserved by JSON cloning.
  const npcTalk = new Map(npcDefs.map((n) => [n.id, n.talk]));
  for (const n of w.npcs) {
    if (npcTalk.has(n.id)) n.talk = npcTalk.get(n.id);
  }
  w.W = WORLD_W; w.H = WORLD_H;
  const pt = (p) => { p[0] *= S; p[1] *= S; return p; };

  // Roads keep their width and junction trims; only their course grows.
  for (const r of w.roads) {
    pt(r.a); pt(r.b);
    r.len *= S;
  }
  // Traffic loops sit 24px inside the road centre lines; keep that inset.
  for (const sp of w.loops) {
    sp.x0 = (sp.x0 - 24) * S + 24;
    sp.x1 = (sp.x1 + 24) * S - 24;
    sp.y0 = (sp.y0 - 24) * S + 24;
    sp.y1 = (sp.y1 + 24) * S - 24;
    sp.seed = sp.seed.map((v) => v * S);
  }
  for (const wt of w.water) {
    if (wt.kind === 'ellipse') { wt.x *= S; wt.y *= S; wt.rx *= S; wt.ry *= S; }
    if (wt.kind === 'basin') { wt.x *= S; wt.y *= S; wt.w *= S; wt.h *= S; }
    if (wt.pts) for (const p of wt.pts) { p[0] *= S; p[1] *= S; }
    if (wt.island) { wt.island.x *= S; wt.island.y *= S; wt.island.rx *= S; wt.island.ry *= S; }
    if (wt.bridge) { wt.bridge.x *= S; wt.bridge.y *= S; wt.bridge.w *= S; }
  }
  for (const a of w.pavedAreas) { a.x *= S; a.y *= S; a.w *= S; a.h *= S; }
  for (const p of w.paths) { for (const q of p.pts) { q[0] *= S; q[1] *= S; } }
  for (const f of w.fields) { f.x *= S; f.y *= S; f.w *= S; f.h *= S; }
  for (const f of w.fences) { f.x1 *= S; f.y1 *= S; f.x2 *= S; f.y2 *= S; }
  for (const p of w.piers) { p.x *= S; p.y *= S; }

  // Local objects: anchor moves, authored size stays.
  for (const b of w.buildings) {
    b.x *= S; b.y *= S;
    b.baseY = b.y + b.h + buildingFront;
    if (b.smoke) { b.smoke[0] *= S; b.smoke[1] *= S; }
  }
  for (const p of w.props) { p.x *= S; p.y *= S; }
  for (const t of w.trees) { t.x *= S; t.y *= S; }
  for (const b of w.bushes) { b.x *= S; b.y *= S; }
  for (const l of w.lamps) { l.x *= S; l.y *= S; }
  for (const s of w.signs) { s.x *= S; s.y *= S; }
  for (const n of w.npcs) { n.x *= S; n.y *= S; }
  for (const a of w.animals) {
    a.x *= S; a.y *= S;
    if (a.homeX !== undefined) { a.homeX *= S; a.homeY *= S; }
    if (a.cx !== undefined) { a.cx *= S; a.cy *= S; a.rx *= S; a.ry *= S; }
  }
  for (const b of w.boats) { b.x *= S; b.y *= S; }
  for (const r of w.reserved) { r.x *= S; r.y *= S; r.w *= S; r.h *= S; }

  // Collision geometry: positions/endpoints move with the world, footprints
  // keep the same local size as the drawn object they belong to.
  for (const s of w.solids) {
    if (s.type === 'rect') { s.x *= S; s.y *= S; }
    else if (s.type === 'circle') { s.x *= S; s.y *= S; }
    else if (s.type === 'segment') { s.x1 *= S; s.y1 *= S; s.x2 *= S; s.y2 *= S; }
  }

  w.zoneAt = (x, y) => zoneForPoint(x / S, y / S);
  return w;
}

export function buildWorld() {
  const world = scaleWorld(buildWorldBase());
  addFuelStations(world);
  return world;
}

class RngStream {
  constructor(seed) { this.seed = seed; this.rng = mulberry32(seed); }
  next() { return this.rng(); }
}
