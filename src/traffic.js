import { TAU, clamp, mulberry32, pick } from './utils.js';
import { vehicleSpec } from './art.js';

/* Build a clockwise rounded-rectangle polyline and lookup table. */
function makeLoop(spec) {
  const { x0, y0, x1, y1, r } = spec;
  const pts = [];
  const push = (x, y) => pts.push({ x, y });
  const arc = (cx, cy, a0, a1, n = 7) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * (i / n);
      push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
  };
  // Start on top edge at x0 + r, move east (clockwise in screen coords).
  push(x0 + r, y0);
  push(x1 - r, y0);
  arc(x1 - r, y0 + r, -Math.PI / 2, 0);          // top-right corner
  push(x1, y1 - r);
  arc(x1 - r, y1 - r, 0, Math.PI / 2);           // bottom-right corner
  push(x0 + r, y1);
  arc(x0 + r, y1 - r, Math.PI / 2, Math.PI);     // bottom-left corner
  push(x0, y0 + r);
  arc(x0 + r, y0 + r, Math.PI, Math.PI * 1.5, 7); // top-left corner (ends near start)

  // cumulative distances
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  }
  const total = cum[cum.length - 1] + Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y);

  function pointAt(s) {
    s = ((s % total) + total) % total;
    // binary search
    let lo = 0, hi = cum.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= s) lo = mid; else hi = mid;
    }
    const a = pts[lo], b = pts[(lo + 1) % pts.length];
    const d = (lo + 1 < pts.length ? cum[lo + 1] : total) - cum[lo];
    const t = d > 0 ? (s - cum[lo]) / d : 0;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: Math.atan2(b.y - a.y, b.x - a.x) };
  }
  // sample loop points for minimap / spawn finding
  const route = [];
  for (let i = 0; i < pts.length; i++) route.push([pts[i].x, pts[i].y]);
  route.push([pts[0].x, pts[0].y]);
  return { ...spec, pts, total, pointAt, route };
}

const CRUISE = { car: 84, hatch: 88, van: 76, pickup: 78, truck: 67, bus: 63 };

export function createTraffic(world) {
  const rng = mulberry32(424242);
  // De wegen zijn langer geworden; iets meer verkeer houdt de rit levendig.
  const loops = world.loops.map((sp) => makeLoop({ ...sp, count: Math.max(5, Math.round(sp.count * 2.1)) }));
  const vehicles = [];
  for (const loop of loops) {
    // distribute vehicles evenly with a little seeded jitter
    for (let i = 0; i < loop.count; i++) {
      const kind = loop.kinds[i % loop.kinds.length];
      const spec = vehicleSpec(kind);
      const s0 = (i / loop.count) * loop.total + rng() * 70;
      const p = loop.pointAt(s0);
      const color = pick(rng, spec.body);
      const cruise = CRUISE[kind] * (0.9 + rng() * 0.2);
      vehicles.push({
        loop, s: s0, x: p.x, y: p.y, angle: p.angle,
        kind, color, len: spec.L * 2, wid: spec.W * 2,
        speed: cruise, cruise, braking: false, honkCooldown: 0,
        blockedTime: 0, lane: loop.id
      });
    }
  }
  return { loops, vehicles, update };
}

function update(traffic, dt, game) {
  // ---- car-following + yielding ----
  for (const loop of traffic.loops) {
    const list = traffic.vehicles.filter((v) => v.loop === loop).sort((a, b) => a.s - b.s);
    const n = list.length;
    for (let i = 0; i < n; i++) {
      const v = list[i];
      const ahead = list[(i + 1) % n];
      // gap along loop
      let gap = ahead.s - v.s;
      if (gap <= 0) gap += loop.total;
      gap -= (ahead.len / 2 + v.len / 2);

      let target = v.cruise;
      // slow for tight corners
      const insideCorner = (v.x < loop.x0 + loop.r + 6 || v.x > loop.x1 - loop.r - 6) && (v.y < loop.y0 + loop.r + 6 || v.y > loop.y1 - loop.r - 6);
      if (insideCorner) target *= 0.78;

      // follow the vehicle ahead
      if (gap < 30) target = 0;
      else if (gap < 30 + v.speed * 0.85) target = Math.min(target, ahead.speed * Math.max(0.15, (gap - 24) / (v.speed * 0.85 + 1)));

      // yield to the player / truck if it is on the road ahead of us
      const px = game.actorX, py = game.actorY;
      const lookX = v.x + Math.cos(v.angle) * 54;
      const lookY = v.y + Math.sin(v.angle) * 54;
      const aheadDot = (px - v.x) * Math.cos(v.angle) + (py - v.y) * Math.sin(v.angle);
      const lateral = Math.abs(-(px - v.x) * Math.sin(v.angle) + (py - v.y) * Math.cos(v.angle));
      let yielding = false;
      if (aheadDot > 0 && aheadDot < 112 && lateral < 40) {
        const stopDist = aheadDot - 62;
        if (stopDist < 4) { target = Math.min(target, 0); yielding = true; }
        else target = Math.min(target, Math.max(18, stopDist * 1.6));
      }
      // yield to other vehicles crossing the same junction (simple proximity)
      for (const o of traffic.vehicles) {
        if (o === v || o.loop === loop) continue;
        const dx = o.x - v.x, dy = o.y - v.y;
        const d = Math.hypot(dx, dy);
        if (d < 78) {
          const dot = dx * Math.cos(v.angle) + dy * Math.sin(v.angle);
          if (dot > 8) {
            target = Math.min(target, o.speed * 0.45);
          }
        }
      }

      // accelerate / brake with smoothing
      if (v.speed < target) v.speed = Math.min(target, v.speed + 60 * dt);
      else v.speed = Math.max(target, v.speed - 150 * dt);
      v.braking = v.speed < v.cruise * 0.86 || target < 6;
      v.blockedTime = v.speed < 4 ? v.blockedTime + dt : 0;
      v.honkCooldown = Math.max(0, v.honkCooldown - dt);
      if (v.blockedTime > 2.4 && v.honkCooldown <= 0 && game.onTrafficHonk && yielding) {
        v.honkCooldown = 4 + Math.random() * 2;
        game.onTrafficHonk(v);
      }
      v.s = (v.s + v.speed * dt) % loop.total;
      const p = loop.pointAt(v.s);
      v.x = p.x; v.y = p.y; v.angle = p.angle;
    }
  }
}
