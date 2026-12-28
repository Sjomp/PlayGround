/*
 * GPS-navigatie over het wegennet.
 *
 * Pure geometrie en graaflogica (geen DOM), zodat de routeberekening los van
 * het spel getest kan worden. De graaf splitst wegen op kruisingen en
 * T-splitsingen, ook wanneer een weg eindigt op het midden van een andere weg.
 */

export const GPS_MODES = ['none', 'arrow', 'line'];
export const GPS_LABELS = { none: 'Geen', arrow: 'Pijl', line: 'Lijn' };
const NODE_MERGE = 6;
const PROJECT_SNAP = 6;

const clamp01 = (value) => Math.max(0, Math.min(1, value));

function addNode(nodes, x, y) {
  for (let i = 0; i < nodes.length; i++) {
    if (Math.hypot(nodes[i].x - x, nodes[i].y - y) <= NODE_MERGE) return i;
  }
  nodes.push({ x, y, adj: [] });
  return nodes.length - 1;
}

function addRoadSplit(road, px, py, snap = PROJECT_SNAP) {
  const t = ((px - road.ax) * road.dx + (py - road.ay) * road.dy) / (road.len * road.len);
  const tc = clamp01(t);
  const qx = road.ax + road.dx * tc;
  const qy = road.ay + road.dy * tc;
  if (Math.hypot(qx - px, qy - py) > snap) return;
  road.splits.push(tc);
}

export function buildRoadGraph(roads) {
  const list = (roads || []).map((r) => {
    const ax = r.a[0], ay = r.a[1], bx = r.b[0], by = r.b[1];
    const dx = bx - ax, dy = by - ay;
    const len = Math.max(0.001, Math.hypot(dx, dy));
    return {
      id: r.id, ax, ay, bx, by, dx, dy, len,
      splits: [0, 1]
    };
  });

  // Split every road at shared endpoints, endpoints lying on another road
  // (T-junctions) and proper crossings between two road segments.
  for (let i = 0; i < list.length; i++) {
    const ri = list[i];
    for (let j = 0; j < list.length; j++) {
      if (i === j) continue;
      const rj = list[j];
      addRoadSplit(ri, rj.ax, rj.ay);
      addRoadSplit(ri, rj.bx, rj.by);
    }
  }
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      const den = a.dx * b.dy - a.dy * b.dx;
      if (Math.abs(den) < 1e-7) continue;
      const qx = b.ax - a.ax, qy = b.ay - a.ay;
      const t = (qx * b.dy - qy * b.dx) / den;
      const u = (qx * a.dy - qy * a.dx) / den;
      if (t < -1e-5 || t > 1 + 1e-5 || u < -1e-5 || u > 1 + 1e-5) continue;
      const tc = clamp01(t), uc = clamp01(u);
      a.splits.push(tc);
      b.splits.push(uc);
    }
  }

  const nodes = [];
  const graphRoads = [];

  for (const road of list) {
    const sorted = road.splits
      .slice()
      .sort((a, b) => a - b)
      .filter((t, i, arr) => i === 0 || Math.abs(t - arr[i - 1]) > 1e-4);
    const points = sorted.map((t) => {
      const x = road.ax + road.dx * t;
      const y = road.ay + road.dy * t;
      return { t, node: addNode(nodes, x, y) };
    });
    for (let k = 0; k < points.length - 1; k++) {
      const from = points[k], to = points[k + 1];
      if (from.node === to.node) continue;
      const length = Math.max(0, (to.t - from.t) * road.len);
      if (length < 0.01) continue;
      nodes[from.node].adj.push({ to: to.node, length, roadId: road.id, road: graphRoads.length });
      nodes[to.node].adj.push({ to: from.node, length, roadId: road.id, road: graphRoads.length });
    }
    graphRoads.push({
      id: road.id, ax: road.ax, ay: road.ay, bx: road.bx, by: road.by,
      dx: road.dx, dy: road.dy, len: road.len, points
    });
  }

  return { nodes, roads: graphRoads };
}

function nearestOnRoad(road, x, y) {
  const t = clamp01(((x - road.ax) * road.dx + (y - road.ay) * road.dy) / (road.len * road.len));
  const px = road.ax + road.dx * t;
  const py = road.ay + road.dy * t;
  return { t, x: px, y: py, distance: Math.hypot(x - px, y - py) };
}

export function projectToRoads(graph, x, y) {
  if (!graph || !graph.roads.length) return null;
  let best = null;
  for (let i = 0; i < graph.roads.length; i++) {
    const road = graph.roads[i];
    const q = nearestOnRoad(road, x, y);
    if (!best || q.distance < best.distance) {
      best = { ...q, road, roadIndex: i };
    }
  }
  return best;
}

function edgeNeighbors(road, t) {
  const pts = road.points;
  let k = 0;
  while (k < pts.length - 2 && t > pts[k + 1].t) k++;
  const a = pts[k], b = pts[Math.min(pts.length - 1, k + 1)];
  const out = [{ node: a.node, cost: Math.abs(t - a.t) * road.len }];
  if (b.node !== a.node) out.push({ node: b.node, cost: Math.abs(b.t - t) * road.len });
  return out;
}

function dedupePoints(points) {
  const out = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.05) out.push([p[0], p[1]]);
  }
  return out;
}

export function findRoadRoute(graph, from, to) {
  if (!graph || !from || !to || !graph.roads.length || !graph.nodes.length) return null;
  const start = projectToRoads(graph, from.x, from.y);
  const end = projectToRoads(graph, to.x, to.y);
  const straightDistance = Math.hypot(to.x - from.x, to.y - from.y);
  if (!start || !end) {
    return {
      points: [[from.x, from.y], [to.x, to.y]],
      distance: straightDistance,
      straightDistance,
      fallback: true
    };
  }

  const baseCount = graph.nodes.length;
  const START = baseCount, END = baseCount + 1, total = baseCount + 2;
  const dist = new Float64Array(total).fill(Infinity);
  const prev = new Int32Array(total).fill(-1);
  const visited = new Uint8Array(total);
  dist[START] = 0;

  const relax = (fromNode, toNode, cost) => {
    const next = dist[fromNode] + cost;
    if (next < dist[toNode]) {
      dist[toNode] = next;
      prev[toNode] = fromNode;
    }
  };

  const endEdges = new Map(edgeNeighbors(end.road, end.t).map((edge) => [edge.node, edge.cost]));

  for (let iter = 0; iter < total; iter++) {
    let u = -1, best = Infinity;
    for (let i = 0; i < total; i++) {
      if (!visited[i] && dist[i] < best) { best = dist[i]; u = i; }
    }
    if (u < 0) break;
    if (u === END) { visited[u] = 1; break; }
    visited[u] = 1;
    if (u === START) {
      for (const edge of edgeNeighbors(start.road, start.t)) relax(u, edge.node, edge.cost);
      if (start.roadIndex === end.roadIndex) {
        relax(u, END, Math.abs(end.t - start.t) * start.road.len);
      }
    } else if (u < baseCount) {
      for (const edge of graph.nodes[u].adj) relax(u, edge.to, edge.length);
      if (endEdges.has(u)) relax(u, END, endEdges.get(u));
    }
  }

  if (!Number.isFinite(dist[END]) || prev[END] < 0) {
    return {
      points: [[from.x, from.y], [to.x, to.y]],
      distance: straightDistance,
      straightDistance,
      fallback: true
    };
  }

  const chain = [];
  let cur = END;
  let guard = 0;
  while (cur !== -1 && guard++ < total + 4) {
    chain.push(cur);
    if (cur === START) break;
    cur = prev[cur];
  }
  chain.reverse();
  if (chain[0] !== START) {
    return {
      points: [[from.x, from.y], [to.x, to.y]],
      distance: straightDistance,
      straightDistance,
      fallback: true
    };
  }

  const raw = [[from.x, from.y], [start.x, start.y]];
  for (const id of chain) {
    if (id === START || id === END) continue;
    raw.push([graph.nodes[id].x, graph.nodes[id].y]);
  }
  raw.push([end.x, end.y], [to.x, to.y]);
  const points = dedupePoints(raw);
  let distance = 0;
  for (let i = 0; i < points.length - 1; i++) {
    distance += Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
  }
  return {
    points,
    distance,
    straightDistance,
    startRoad: start.road.id,
    endRoad: end.road.id,
    fallback: false
  };
}
