/*
 * Voetgangers in de bebouwde kernen.
 *
 * De stoepen langs de wegen (road.sidewalk) vormen samen een netwerk van
 * linker- en rechterstoepranden. Op hoeken en T-splitsingen worden die
 * randpaden aan elkaar geknoopt. Elke woning, winkel of bezienswaardigheid
 * krijgt een vrije opstapplek bij de gevel en een korte, vrije verbinding
 * naar de dichtstbijzijnde stoep. Zo kunnen dorpelingen van huis naar winkel
 * of bezienswaardigheid wandelen en daarna weer naar huis.
 */
import {
  TAU, PI, clamp, distToSegment, mulberry32, pick
} from './utils.js';
import { circleHitsSolid, inWater } from './world.js';

const SIDEWALK_OFFSET = 8.5;
const WALK_PAD = 3.4;
const ACCESS_RANGE = 1400;

function catOf(b) {
  if (b.kind === 'house' || b.kind === 'farmhouse' || b.kind === 'cottage') return 'home';
  if (b.kind === 'shop' || b.kind === 'market' || b.kind === 'kiosk') return 'shop';
  if (b.kind === 'townhall' || b.kind === 'barn' || b.kind === 'church' || b.kind === 'museum') return 'landmark';
  return 'other';
}

function insideBounds(world, x, y) {
  return x > 16 && y > 16 && x < world.W - 16 && y < world.H - 16;
}

function onAsphalt(world, x, y, margin = 3) {
  for (const r of world.roads) {
    if (distToSegment(x, y, r.a[0], r.a[1], r.b[0], r.b[1]) < r.w / 2 + margin) return true;
  }
  return false;
}

function clearSpot(world, x, y) {
  if (!insideBounds(world, x, y)) return false;
  if (inWater(world, x, y, 4)) return false;
  if (onAsphalt(world, x, y, 1)) return false;
  if (circleHitsSolid(world, x, y, WALK_PAD)) return false;
  return true;
}

function clearLine(world, x1, y1, x2, y2, avoidRoads = true) {
  const d = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(1, Math.ceil(d / 7));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t;
    if (!insideBounds(world, x, y)) return false;
    if (inWater(world, x, y, 3)) return false;
    if (avoidRoads && onAsphalt(world, x, y, 2)) return false;
    if (circleHitsSolid(world, x, y, WALK_PAD)) return false;
  }
  return true;
}

function makeLanes(world) {
  const lanes = [];
  for (const r of world.roads) {
    if (!r.sidewalk) continue;
    const s0 = Math.max(8, (r.trimA || 0) - 12);
    const s1 = Math.min(r.len - 8, r.len - (r.trimB || 0) + 12);
    if (s1 - s0 < 24) continue;
    const nx = -r.uy, ny = r.ux;
    for (const side of [-1, 1]) {
      const off = side * (r.w / 2 + SIDEWALK_OFFSET);
      const x1 = r.a[0] + r.ux * s0 + nx * off;
      const y1 = r.a[1] + r.uy * s0 + ny * off;
      const x2 = r.a[0] + r.ux * s1 + nx * off;
      const y2 = r.a[1] + r.uy * s1 + ny * off;
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 16) continue;
      const lane = {
        id: lanes.length,
        roadId: r.id,
        road: r,
        side,
        x1, y1, x2, y2,
        ux: (x2 - x1) / len, uy: (y2 - y1) / len,
        len
      };
      // Sla dubbele stoepranden over waar twee wegen exact over elkaar lopen
      // (zoals de oude oostrand van de hoofdweg en de havendriehoek).
      const duplicate = lanes.some((o) => {
        if (o.roadId === r.id) return false;
        if (Math.abs(o.ux * lane.ux + o.uy * lane.uy) < 0.995) return false;
        const d1 = Math.abs((lane.x1 - o.x1) * -o.uy + (lane.y1 - o.y1) * o.ux);
        const d2 = Math.abs((lane.x2 - o.x1) * -o.uy + (lane.y2 - o.y1) * o.ux);
        if (d1 > 1.6 || d2 > 1.6) return false;
        const p1 = (lane.x1 - o.x1) * o.ux + (lane.y1 - o.y1) * o.uy;
        const p2 = (lane.x2 - o.x1) * o.ux + (lane.y2 - o.y1) * o.uy;
        const lo = clamp(Math.min(p1, p2), 0, o.len);
        const hi = clamp(Math.max(p1, p2), 0, o.len);
        return hi - lo > Math.min(lane.len, o.len) * 0.55;
      });
      if (!duplicate) lanes.push(lane);
    }
  }
  // Wandelpromenades over het Marktplein: een rondje om de kramen met een
  // aanloop naar de stoep langs de hoofdweg. Zo lopen bezoekers over het plein
  // in plaats van dwars over het gras naar de eerstvolgende autoweg.
  const plazaWalkways = [
    { id: 'markt-west', x1: 3000, y1: 3065, x2: 3000, y2: 3655 },
    { id: 'markt-noord', x1: 3000, y1: 3065, x2: 3830, y2: 3065 },
    { id: 'markt-oost', x1: 3830, y1: 3065, x2: 3830, y2: 3655 },
    { id: 'markt-zuid', x1: 3000, y1: 3655, x2: 3830, y2: 3655 },
    { id: 'markt-aanloop', x1: 3415, y1: 3655, x2: 3415, y2: 4048 }
  ];
  for (const w of plazaWalkways) {
    const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
    lanes.push({
      id: lanes.length,
      roadId: w.id,
      road: { id: w.id, a: [w.x1, w.y1], b: [w.x2, w.y2], w: 0, sidewalk: true },
      side: 0,
      x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2,
      ux: (w.x2 - w.x1) / len, uy: (w.y2 - w.y1) / len,
      len
    });
  }
  return lanes;
}

function lanePoint(lane, s) {
  return { x: lane.x1 + lane.ux * s, y: lane.y1 + lane.uy * s };
}

function projectOntoLane(lane, x, y) {
  const t = (x - lane.x1) * lane.ux + (y - lane.y1) * lane.uy;
  const s = clamp(t, 0, lane.len);
  return { s, ...lanePoint(lane, s) };
}

function buildingAccessPoints(b) {
  const x0 = b.x, x1 = b.x + b.w;
  const top = b.y, bot = b.baseY;
  const cx = b.x + b.w / 2;
  const midY = top + (bot - top) * 0.55;
  return [
    { x: cx, y: bot + 9, penalty: 0 },
    { x: x0 + 11, y: bot + 9, penalty: 12 },
    { x: x1 - 11, y: bot + 9, penalty: 12 },
    { x: x0 - 11, y: bot - 12, penalty: 28 },
    { x: x1 + 11, y: bot - 12, penalty: 28 },
    { x: x0 - 11, y: midY, penalty: 32 },
    { x: x1 + 11, y: midY, penalty: 32 },
    { x: x0 - 11, y: top + 16, penalty: 40 },
    { x: x1 + 11, y: top + 16, penalty: 40 },
    { x: x0 + 11, y: top - 11, penalty: 56 },
    { x: x1 - 11, y: top - 11, penalty: 56 },
    { x: cx, y: top - 11, penalty: 60 }
  ];
}

function findBuildingAccess(world, b, lanes) {
  let best = null;
  for (const cand of buildingAccessPoints(b)) {
    if (!clearSpot(world, cand.x, cand.y)) continue;
    const options = [];
    for (let li = 0; li < lanes.length; li++) {
      const lane = lanes[li];
      const pr = projectOntoLane(lane, cand.x, cand.y);
      const rough = Math.hypot(pr.x - cand.x, pr.y - cand.y);
      if (rough > ACCESS_RANGE) continue;
      for (const ds of [0, -20, 20, -42, 42]) {
        const s = clamp(pr.s + ds, 0, lane.len);
        const q = lanePoint(lane, s);
        const d = Math.hypot(q.x - cand.x, q.y - cand.y);
        if (d > ACCESS_RANGE) continue;
        options.push({ lane: li, s, x: q.x, y: q.y, d });
      }
    }
    if (!options.length) continue;
    options.sort((a, c) => a.d - c.d);
    const limit = Math.min(options.length, 14);
    for (let i = 0; i < limit; i++) {
      const o = options[i];
      if (!clearLine(world, cand.x, cand.y, o.x, o.y)) continue;
      const score = o.d + cand.penalty;
      if (!best || score < best.score) {
        best = {
          score,
          visit: { x: cand.x, y: cand.y },
          lane: o.lane,
          s: o.s,
          laneDist: o.d
        };
      }
      break;
    }
  }
  return best;
}

function addEdge(adj, a, b, w) {
  adj[a].push({ to: b, w });
  adj[b].push({ to: a, w });
}

class MinHeap {
  constructor() { this.a = []; }
  push(node, f) {
    const a = this.a;
    a.push({ node, f });
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].f <= a[i].f) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l].f < a[m].f) m = l;
        if (r < a.length && a[r].f < a[m].f) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
  get size() { return this.a.length; }
}

function findPath(graph, start, goal) {
  if (start === goal) return [start];
  const { nodes, adj } = graph;
  const n = nodes.length;
  const gScore = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const gx = nodes[goal].x, gy = nodes[goal].y;
  const heap = new MinHeap();
  gScore[start] = 0;
  heap.push(start, Math.hypot(nodes[start].x - gx, nodes[start].y - gy));
  while (heap.size) {
    const { node } = heap.pop();
    if (closed[node]) continue;
    closed[node] = 1;
    if (node === goal) break;
    const base = gScore[node];
    for (const e of adj[node]) {
      if (closed[e.to]) continue;
      const ng = base + e.w;
      if (ng < gScore[e.to]) {
        gScore[e.to] = ng;
        prev[e.to] = node;
        heap.push(e.to, ng + Math.hypot(nodes[e.to].x - gx, nodes[e.to].y - gy));
      }
    }
  }
  if (prev[goal] === -1) return null;
  const path = [goal];
  let cur = goal;
  while (cur !== start) {
    cur = prev[cur];
    if (cur < 0) return null;
    path.push(cur);
  }
  path.reverse();
  return path;
}

const JACKETS = [
  '#e7654f', '#4f8a8b', '#e9a23b', '#7d6bb3', '#5e9a63', '#d96b8a',
  '#4f7fbd', '#c97a4e', '#8a9a55', '#c95d73', '#3f8f8c', '#b8583f'
];
const PANTS = ['#3c536e', '#3b4f6b', '#5b4a56', '#4a5f6e', '#57556b', '#6a5641', '#314a63', '#4a6f62'];
const SKINS = ['#f3c19d', '#eeb68f', '#f5c7a4', '#f0bf98', '#d79a70', '#c98b62', '#f2c29e'];
const HAIRS = ['#4a3524', '#6a452c', '#8a5a3a', '#b85d3c', '#d9d6cf', '#2f2a28', '#c9a15a', '#7a4f35'];
const SHIRTS = ['#fff3df', '#fdf5e8', '#f7ead2', '#ffe8c8', '#f4f2e9'];
const HATS = ['none', 'none', 'none', 'cap', 'cap', 'beanie', 'bun', 'straw', 'none', 'cap'];
const HAT_COLORS = ['#4b9d6d', '#d96b4a', '#3f6f9e', '#e9b54c', '#8c5aa8', '#2f7d8c', '#c95742'];

function makePersonLook(rng) {
  const hairLong = rng() < 0.46;
  const hatKind = pick(rng, HATS);
  const look = {
    jacket: pick(rng, JACKETS),
    pants: pick(rng, PANTS),
    skin: pick(rng, SKINS),
    hair: pick(rng, HAIRS),
    shirt: pick(rng, SHIRTS),
    hairLong,
    hatKind
  };
  if (hatKind !== 'none' && hatKind !== 'bun') look.hatColor = pick(rng, HAT_COLORS);
  if (rng() < 0.22) look.backpack = pick(rng, ['#f2b33d', '#c9743f', '#4f7fbd', '#d96b8a', '#5e9a63']);
  if (rng() < 0.16) look.scarf = pick(rng, ['#e7654f', '#3ba7a3', '#ffd166', '#f7b4c8']);
  if (rng() < 0.13) look.glasses = true;
  if (rng() < 0.12) look.mustache = true;
  return look;
}

export function createPedestrianSystem(world, opts = {}) {
  const rng = mulberry32(opts.seed ?? 20261226);
  const lanes = makeLanes(world);

  // Unieke gebouwen (de dubbele strandpaviljoen-rij in de basisdata niet dubbel tellen).
  const seen = new Set();
  const uniqueBuildings = [];
  for (const b of world.buildings) {
    const key = b.id + '@' + Math.round(b.x) + ',' + Math.round(b.y);
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueBuildings.push(b);
  }

  const buildings = [];
  for (let i = 0; i < uniqueBuildings.length; i++) {
    const b = uniqueBuildings[i];
    const access = findBuildingAccess(world, b, lanes);
    buildings.push({
      idx: i,
      def: b,
      id: b.id,
      name: b.name,
      kind: b.kind,
      cat: catOf(b),
      zone: world.zoneAt(b.x + b.w / 2, b.baseY).id,
      access,
      node: -1
    });
  }

  // Splitspunten op elke stoeprand: uiteinden, woningopritten, en de
  // projecties van uiteinden van andere stoepranden (T-splitsingen/hoeken).
  const laneSplits = lanes.map((l) => [0, l.len]);
  for (let li = 0; li < lanes.length; li++) {
    const lane = lanes[li];
    for (const bi of buildings) {
      if (!bi.access || bi.access.lane !== li) continue;
      laneSplits[li].push(bi.access.s);
    }
    for (let lj = 0; lj < lanes.length; lj++) {
      if (li === lj) continue;
      const other = lanes[lj];
      if (other.roadId === lane.roadId) continue;
      for (const p of [{ x: other.x1, y: other.y1 }, { x: other.x2, y: other.y2 }]) {
        const pr = projectOntoLane(lane, p.x, p.y);
        const d = Math.hypot(pr.x - p.x, pr.y - p.y);
        if (d <= 135) laneSplits[li].push(pr.s);
      }
    }
  }

  const graph = { nodes: [], adj: [] };
  const addNode = (x, y, roadId = null) => {
    const id = graph.nodes.length;
    graph.nodes.push({ x, y, roadId });
    graph.adj.push([]);
    return id;
  };

  for (let li = 0; li < lanes.length; li++) {
    const lane = lanes[li];
    const uniq = [];
    laneSplits[li].sort((a, b) => a - b);
    for (const s of laneSplits[li]) {
      const sc = clamp(s, 0, lane.len);
      if (!uniq.length || sc - uniq[uniq.length - 1] > 0.8) uniq.push(sc);
    }
    let prevId = -1, prevS = 0;
    lane.nodeIds = [];
    for (const s of uniq) {
      const p = lanePoint(lane, s);
      const id = addNode(p.x, p.y, lane.roadId);
      lane.nodeIds.push({ s, id });
      if (prevId >= 0) {
        const w = s - prevS;
        if (w > 0.01) addEdge(graph.adj, prevId, id, w);
      }
      prevId = id;
      prevS = s;
    }
    lane.startNode = lane.nodeIds[0].id;
    lane.endNode = lane.nodeIds[lane.nodeIds.length - 1].id;
  }

  // Verbind elk gebouw met het dichtstbijzijnde splitspunt op zijn stoeprand.
  for (const bi of buildings) {
    if (!bi.access) continue;
    const lane = lanes[bi.access.lane];
    let bestId = -1, bestD = Infinity;
    for (const nd of lane.nodeIds) {
      const d = Math.abs(nd.s - bi.access.s);
      if (d < bestD) { bestD = d; bestId = nd.id; }
    }
    bi.laneNode = bestId;
  }

  // Buitenbochten bij L-splitsingen: twee stoepen die onder 90° bij
  // hetzelfde wegeinde samenkomen, lopen via de ronde stoeprand rond de
  // hoek. Binnenbochten worden hieronder al door de korte
  // nabijheidsverbindingen meegenomen.
  const endRecords = [];
  for (let li = 0; li < lanes.length; li++) {
    const lane = lanes[li];
    const endpoints = [
      { s: 0, id: lane.startNode },
      { s: lane.len, id: lane.endNode }
    ];
    const r = lane.road;
    for (const ep of endpoints) {
      const p = graph.nodes[ep.id];
      const da = Math.hypot(p.x - r.a[0], p.y - r.a[1]);
      const db = Math.hypot(p.x - r.b[0], p.y - r.b[1]);
      const atA = da <= db;
      const J = atA ? { x: r.a[0], y: r.a[1] } : { x: r.b[0], y: r.b[1] };
      const other = atA ? r.b : r.a;
      const ux0 = other[0] - J.x, uy0 = other[1] - J.y;
      const ul = Math.hypot(ux0, uy0) || 1;
      endRecords.push({
        node: ep.id, lane: li, x: p.x, y: p.y, J,
        ux: ux0 / ul, uy: uy0 / ul,
        lateral: {
          x: p.x - J.x - (ux0 / ul) * ((p.x - J.x) * ux0 / ul + (p.y - J.y) * uy0 / ul),
          y: p.y - J.y - (uy0 / ul) * ((p.x - J.x) * ux0 / ul + (p.y - J.y) * uy0 / ul)
        }
      });
    }
  }
  const cornerTried = new Set();
  for (let i = 0; i < endRecords.length; i++) {
    const A = endRecords[i];
    for (let j = i + 1; j < endRecords.length; j++) {
      const B = endRecords[j];
      if (A.lane === B.lane) continue;
      if (lanes[A.lane].roadId === lanes[B.lane].roadId) continue;
      if (Math.hypot(A.J.x - B.J.x, A.J.y - B.J.y) > 10) continue;
      const dAB = Math.hypot(A.x - B.x, A.y - B.y);
      if (dAB < 112 || dAB > 240) continue;
      // Beide uiteinden moeten aan de buitenkant van de andere weg liggen.
      if (A.lateral.x * B.ux + A.lateral.y * B.uy > -8) continue;
      if (B.lateral.x * A.ux + B.lateral.y * A.uy > -8) continue;
      const ra = Math.hypot(A.lateral.x, A.lateral.y);
      const rb = Math.hypot(B.lateral.x, B.lateral.y);
      if (ra < 35 || rb < 35) continue;
      const cosA = (A.lateral.x * B.lateral.x + A.lateral.y * B.lateral.y) / (ra * rb);
      if (Math.abs(cosA) > 0.35) continue;
      const key = [A.node, B.node].sort((a, b) => a - b).join(':');
      if (cornerTried.has(key)) continue;
      cornerTried.add(key);
      const a0 = Math.atan2(A.lateral.y, A.lateral.x);
      const a1 = Math.atan2(B.lateral.y, B.lateral.x);
      let diff = (a1 - a0 + PI * 3) % TAU - PI;
      // Kies de bocht die niet door het asfalt van een van beide wegen loopt.
      const testArc = (dd) => {
        const pts = [];
        for (let k = 1; k <= 4; k++) {
          const t = k / 5;
          const ang = a0 + dd * t;
          const rr = ra + (rb - ra) * t;
          pts.push({ x: A.J.x + Math.cos(ang) * rr, y: A.J.y + Math.sin(ang) * rr });
        }
        return pts;
      };
      const validArc = (dd) => {
        for (const pt of testArc(dd)) {
          for (const E of [A, B]) {
            const relx = pt.x - E.J.x, rely = pt.y - E.J.y;
            const along = relx * E.ux + rely * E.uy;
            const cross = Math.abs(-relx * E.uy + rely * E.ux);
            if (along > 4 && cross < 57) return false;
          }
        }
        return true;
      };
      if (!validArc(diff)) {
        if (!validArc(-diff)) continue;
        diff = -diff;
      }
      const PA = { x: A.J.x + A.lateral.x, y: A.J.y + A.lateral.y };
      const PB = { x: A.J.x + B.lateral.x, y: A.J.y + B.lateral.y };
      if (!clearLine(world, A.x, A.y, PA.x, PA.y)) continue;
      const arcPts = testArc(diff);
      let px = PA.x, py = PA.y;
      let ok = true;
      for (const pt of [...arcPts, PB]) {
        if (!clearLine(world, px, py, pt.x, pt.y)) { ok = false; break; }
        px = pt.x; py = pt.y;
      }
      if (!ok || !clearLine(world, PB.x, PB.y, B.x, B.y)) continue;
      // Werkelijke keten: bestaande eindknooppunten + nieuwe hoekpunten.
      const chain = [PA, ...arcPts, PB];
      let lastNode = A.node;
      let lastPt = graph.nodes[A.node];
      for (const pt of chain) {
        const nid = addNode(pt.x, pt.y);
        addEdge(graph.adj, lastNode, nid, Math.hypot(pt.x - lastPt.x, pt.y - lastPt.y));
        lastNode = nid;
        lastPt = pt;
      }
      addEdge(graph.adj, lastNode, B.node, Math.hypot(B.x - lastPt.x, B.y - lastPt.y));
    }
  }

  // Korte hoekverbindingen tussen stoepranden van verschillende wegen.
  const junctions = [];
  for (const r of world.roads) {
    for (const p of [r.a, r.b]) {
      let found = false;
      for (const j of junctions) {
        if (Math.hypot(j.x - p[0], j.y - p[1]) < 12) {
          j.n++;
          found = true;
          break;
        }
      }
      if (!found) junctions.push({ x: p[0], y: p[1], n: 1 });
    }
  }
  const laneNodes = [];
  for (let li = 0; li < lanes.length; li++) {
    for (const nd of lanes[li].nodeIds) {
      const p = graph.nodes[nd.id];
      const nearJ = junctions.filter((j) => Math.hypot(j.x - p.x, j.y - p.y) < 132);
      laneNodes.push({ ...nd, lane: li, roadId: lanes[li].roadId, nearJ });
    }
  }
  for (let i = 0; i < laneNodes.length; i++) {
    const a = laneNodes[i];
    const na = graph.nodes[a.id];
    for (let j = i + 1; j < laneNodes.length; j++) {
      const b = laneNodes[j];
      if (a.roadId === b.roadId) continue;
      const nb = graph.nodes[b.id];
      const dx = na.x - nb.x, dy = na.y - nb.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 185 * 185) continue;
      let ok = clearLine(world, na.x, na.y, nb.x, nb.y);
      if (!ok) {
        // Op kruispunten mogen voetgangers via het zebrapad de weg oversteken:
        // alleen tussen twee hoeken van hetzelfde kruispunt en nooit diagonaal
        // dwars over het asfalt.
        const shared = a.nearJ.some((ja) => b.nearJ.some((jb) => Math.hypot(ja.x - jb.x, ja.y - jb.y) < 12));
        if (shared && d2 <= 170 * 170 && clearLine(world, na.x, na.y, nb.x, nb.y, false)) ok = true;
      }
      if (!ok) continue;
      addEdge(graph.adj, a.id, b.id, Math.sqrt(d2));
    }
  }

  // Knooppunt per toegankelijk gebouw, met een korte opstap naar de stoep.
  const accessible = [];
  for (const bi of buildings) {
    if (!bi.access) continue;
    const id = addNode(bi.access.visit.x, bi.access.visit.y);
    bi.node = id;
    const ln = graph.nodes[bi.laneNode];
    const w = Math.hypot(bi.access.visit.x - ln.x, bi.access.visit.y - ln.y);
    addEdge(graph.adj, id, bi.laneNode, w);
    accessible.push(bi);
  }

  // Bepaal de grootste samenhangende componenten zodat we alleen routes
  // plannen tussen gebouwen die echt via stoepen bereikbaar zijn.
  const comp = new Int32Array(graph.nodes.length).fill(-1);
  let compCount = 0;
  const compBuildings = [];
  for (const bi of accessible) {
    if (comp[bi.node] !== -1) continue;
    const cid = compCount++;
    compBuildings.push([]);
    const stack = [bi.node];
    comp[bi.node] = cid;
    while (stack.length) {
      const n = stack.pop();
      for (const e of graph.adj[n]) {
        if (comp[e.to] !== -1) continue;
        comp[e.to] = cid;
        stack.push(e.to);
      }
    }
  }
  for (const bi of accessible) {
    const cid = comp[bi.node];
    if (cid >= 0) {
      bi.component = cid;
      compBuildings[cid].push(bi);
    }
  }

  const homes = accessible.filter((b) => b.cat === 'home');
  const shops = accessible.filter((b) => b.cat === 'shop');
  const landmarks = accessible.filter((b) => b.cat === 'landmark');

  const buildingsByComponent = compBuildings.map((list) => {
    const local = {
      all: list,
      homes: list.filter((b) => b.cat === 'home'),
      shops: list.filter((b) => b.cat === 'shop'),
      landmarks: list.filter((b) => b.cat === 'landmark'),
      others: list.filter((b) => b.cat === 'other')
    };
    return local;
  });

  function planStops(ped) {
    const home = buildings[ped.home];
    const compList = buildingsByComponent[home.component] || { all: [] };
    const hx = home.access.visit.x, hy = home.access.visit.y;
    const near = compList.all.filter((b) => {
      if (b.idx === home.idx) return false;
      const d = Math.hypot(b.access.visit.x - hx, b.access.visit.y - hy);
      return d <= 1900;
    });
    const local = near.length >= 3 ? near : compList.all.filter((b) => b.idx !== home.idx);
    const byDist = (a, b) => Math.hypot(a.access.visit.x - hx, a.access.visit.y - hy) - Math.hypot(b.access.visit.x - hx, b.access.visit.y - hy);
    const localShops = local.filter((b) => b.cat === 'shop').sort(byDist);
    const localLandmarks = local.filter((b) => b.cat === 'landmark').sort(byDist);
    const localHomes = local.filter((b) => b.cat === 'home').sort(byDist);
    const stops = [];
    const addStop = (b) => {
      if (!b) return;
      if (stops.length && stops[stops.length - 1] === b.idx) return;
      if (stops.includes(b.idx)) return;
      stops.push(b.idx);
    };
    const chooseNear = (list) => {
      if (!list.length) return null;
      const pool = list.slice(0, Math.min(list.length, 7));
      return pick(rng, pool);
    };
    if (localShops.length) addStop(chooseNear(localShops));
    if (localLandmarks.length && rng() < 0.75) addStop(chooseNear(localLandmarks));
    if (localHomes.length && rng() < 0.72) addStop(chooseNear(localHomes));
    const wanted = 2 + Math.floor(rng() * 3);
    let guard = 0;
    while (stops.length < wanted && local.length && guard++ < 20) {
      const b = pick(rng, local);
      if (!stops.includes(b.idx)) addStop(b);
    }
    if (!stops.length && local.length) addStop(pick(rng, local));
    return stops;
  }

  function faceBuilding(ped, bi) {
    const b = bi.def;
    const tx = b.x + b.w / 2;
    const ty = b.y + b.h * 0.55;
    ped.angle = Math.atan2(ty - ped.y, tx - ped.x);
    ped.faceAngle = ped.angle;
  }

  function buildLeg(ped, destIdx) {
    const from = buildings[ped.current];
    const dest = buildings[destIdx];
    const ids = findPath(graph, from.node, dest.node);
    if (!ids || ids.length < 2) return false;
    ped.target = destIdx;
    ped.returning = destIdx === ped.home;
    ped.path = ids.map((id) => ({ x: graph.nodes[id].x, y: graph.nodes[id].y }));
    ped.seg = 1;
    const p0 = ped.path[0];
    ped.x = p0.x;
    ped.y = p0.y;
    const p1 = ped.path[1];
    ped.angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    ped.state = 'walking';
    ped.timer = 0;
    return true;
  }

  function startNextLeg(ped) {
    if (ped.stops.length > 0) {
      const dest = ped.stops.shift();
      if (buildLeg(ped, dest)) return;
    }
    if (ped.current !== ped.home) {
      if (buildLeg(ped, ped.home)) return;
    }
    // Terug thuis (of geen route): plan een nieuw rondje.
    ped.stops = planStops(ped);
    while (ped.stops.length) {
      const dest = ped.stops.shift();
      if (buildLeg(ped, dest)) return;
    }
    ped.state = 'visiting';
    ped.timer = 3 + rng() * 4;
    faceBuilding(ped, buildings[ped.home]);
  }

  function jumpAlongPath(ped, fraction) {
    const path = ped.path;
    if (!path || path.length < 2) return;
    let total = 0;
    for (let i = 1; i < path.length; i++) total += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
    let remaining = clamp(fraction, 0, 0.96) * total;
    for (let seg = 1; seg < path.length; seg++) {
      const a = path[seg - 1], b = path[seg];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (remaining <= d || seg === path.length - 1) {
        const t = d > 0 ? clamp(remaining / d, 0, 1) : 1;
        ped.x = a.x + (b.x - a.x) * t;
        ped.y = a.y + (b.y - a.y) * t;
        ped.angle = Math.atan2(b.y - a.y, b.x - a.x);
        ped.seg = t >= 0.999 ? seg + 1 : seg;
        if (ped.seg >= path.length && path.length > 1) {
          ped.x = b.x; ped.y = b.y;
          ped.current = ped.target;
          ped.state = 'visiting';
          ped.timer = 0.5;
          ped.moving = false;
        }
        return;
      }
      remaining -= d;
    }
  }

  // Kies een verspreide set huizen, met nadruk op kernen waar stoepen lopen.
  const homePool = homes.filter((h) => h.component >= 0);
  const byZone = new Map();
  for (const h of homePool) {
    if (!byZone.has(h.zone)) byZone.set(h.zone, []);
    byZone.get(h.zone).push(h);
  }
  const desired = Math.min(opts.count ?? 42, Math.max(12, homePool.length));
  const chosenHomes = [];
  const zoneLists = [...byZone.values()].map((list) => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  });
  while (chosenHomes.length < desired) {
    let progressed = false;
    for (const list of zoneLists) {
      if (chosenHomes.length >= desired) break;
      if (list.length) { chosenHomes.push(list.shift()); progressed = true; }
    }
    if (!progressed) break;
  }

  const peds = [];
  for (let i = 0; i < chosenHomes.length; i++) {
    const home = chosenHomes[i];
    const speed = 38 + rng() * 20;
    const ped = {
      id: 'ped' + (i + 1),
      home: home.idx,
      current: home.idx,
      target: home.idx,
      stops: [],
      returning: false,
      x: home.access.visit.x,
      y: home.access.visit.y,
      angle: 0,
      faceAngle: 0,
      speed,
      baseSpeed: speed,
      scale: rng() < 0.16 ? 0.72 + rng() * 0.14 : 0.9 + rng() * 0.12,
      look: makePersonLook(rng),
      walkPhase: rng() * TAU,
      moving: false,
      state: 'visiting',
      timer: 0,
      path: null,
      seg: 0,
      homeName: home.name,
      destName: home.name,
      destKind: home.cat,
      visits: 0,
      paused: false
    };
    ped.stops = planStops(ped);
    if (ped.stops.length) {
      const first = ped.stops.shift();
      if (buildLeg(ped, first)) {
        const mode = rng();
        if (mode < 0.16) {
          // Meteen al even bij de bestemming staan.
          const bi = buildings[first];
          ped.current = first;
          ped.x = bi.access.visit.x;
          ped.y = bi.access.visit.y;
          ped.state = 'visiting';
          ped.target = first;
          ped.timer = 1.5 + rng() * 6;
          faceBuilding(ped, bi);
          ped.destName = bi.name;
          ped.destKind = bi.cat;
          ped.visits = 1;
        } else {
          jumpAlongPath(ped, 0.12 + rng() * 0.78);
          ped.moving = true;
          const dest = buildings[first];
          ped.destName = dest.name;
          ped.destKind = dest.cat;
        }
      }
    }
    // Kleine eigen loopsnelheid per wandelaar.
    ped.speed = ped.baseSpeed;
    peds.push(ped);
  }

  const stats = {
    lanes: lanes.length,
    nodes: graph.nodes.length,
    buildings: buildings.length,
    accessible: accessible.length,
    homes: homes.length,
    shops: shops.length,
    landmarks: landmarks.length,
    components: compCount,
    pedestrians: peds.length
  };

  function update(dt) {
    for (const p of peds) {
      if (p.paused) continue;
      if (p.state === 'visiting') {
        p.moving = false;
        p.timer -= dt;
        p.angle += ((p.faceAngle - p.angle + PI * 3) % TAU - PI) * Math.min(1, dt * 4);
        if (p.timer <= 0) {
          startNextLeg(p);
        }
        continue;
      }
      if (p.state !== 'walking' || !p.path) {
        p.state = 'visiting';
        p.timer = 0.5;
        continue;
      }
      let remaining = p.speed * dt;
      p.moving = true;
      while (remaining > 0 && p.seg < p.path.length) {
        const tgt = p.path[p.seg];
        const dx = tgt.x - p.x, dy = tgt.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.001) { p.seg++; continue; }
        const want = Math.atan2(dy, dx);
        let diff = (want - p.angle + PI * 3) % TAU - PI;
        p.angle += diff * Math.min(1, dt * 10);
        if (d <= remaining) {
          p.x = tgt.x; p.y = tgt.y;
          remaining -= d;
          p.seg++;
        } else {
          p.x += (dx / d) * remaining;
          p.y += (dy / d) * remaining;
          remaining = 0;
        }
      }
      if (p.seg >= p.path.length) {
        p.current = p.target;
        const bi = buildings[p.current];
        p.state = 'visiting';
        p.moving = false;
        p.x = bi.access.visit.x;
        p.y = bi.access.visit.y;
        p.timer = p.returning ? 2.5 + rng() * 4 : 4 + rng() * 6;
        faceBuilding(p, bi);
        p.destName = bi.name;
        p.destKind = bi.cat;
        p.visits++;
      } else {
        p.walkPhase += dt * (6.2 + p.speed * 0.055);
      }
    }
  }

  return {
    peds,
    buildings,
    accessible,
    lanes,
    graph,
    stats,
    update,
    planStops,
    _findPath: (a, b) => findPath(graph, a, b)
  };
}
