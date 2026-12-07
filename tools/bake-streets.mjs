// bake-streets.mjs: turn a download of OpenStreetMap ways into the small file the night map draws (src/night/map.js).
//
//   node tools/bake-streets.mjs <download.json> <out.json> [--home lat,lon] [--van lat,lon] [--info]
//
// The download is one answer from the Overpass API (roads, railway, rivers, water and place names in a box round
// Newcastle); it is kept outside the repo, in the client folder's notes\map-data. The data is © OpenStreetMap contributors
// and is published under the ODbL: the page that shows it has to say so.
//
// What comes out, all in whole steps of 0.1 m, east and south of the middle (origin, below):
//   lines    [class, x, y, dx, dy, dx, dy ...] one per stretch of road: 0 main road, 1 district road, 2 street, 3 service
//            road or track, 4 railway, 5 river, 6 stream
//   water    [x, y, dx, dy ...] the outline of each dam or pond
//   places   [name, kind, x, y]
//   room     the control room: the point of Scott Street nearest the site's own placeholder for number 89
//   home, van, route   (when --home and --van are given) a house, a response vehicle, and the way by road between them
//
// --home and --van are only where the preview's story is played out: any street will do. They are not a client's address
// and not where the vehicles wait; nothing on the page may say they are.
import fs from 'node:fs';
import path from 'node:path';

const [inPath, outPath, ...rest] = process.argv.slice(2);
const opt = (n) => {
  const i = rest.indexOf('--' + n);
  return i >= 0 ? rest[i + 1] : null;
};
const INFO = rest.includes('--info');
const data = JSON.parse(fs.readFileSync(inPath, 'utf8'));

// the middle of the map: the placeholder for 89 Scott Street in content/site.mjs (a city-centre point, not the exact pin)
const LAT0 = -27.7575;
const LON0 = 29.9319;
const KX = Math.cos((LAT0 * Math.PI) / 180) * 111320;
const KY = 110574;
const proj = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KY];

const ROAD = { motorway: 0, trunk: 0, primary: 0, motorway_link: 0, trunk_link: 0, primary_link: 0, secondary: 1, tertiary: 1, secondary_link: 1, tertiary_link: 1, unclassified: 2, residential: 2, living_street: 2, pedestrian: 2, service: 3, track: 3 };
const TOL = [1.0, 1.0, 1.2, 2.2, 3, 4, 5]; // how far (m) a simplified line may stray from the surveyed one, by class

// Ramer-Douglas-Peucker
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1e-9;
    let worst = 0;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / len;
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (worst > tol) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}
const pack = (pts) => {
  const out = [];
  let px = 0;
  let py = 0;
  for (const [x, y] of pts) {
    const ix = Math.round(x * 10);
    const iy = Math.round(y * 10);
    out.push(ix - px, iy - py);
    px = ix;
    py = iy;
  }
  return out;
};

const lines = [];
const water = [];
const places = [];
const stats = Array.from({ length: 7 }, () => ({ ways: 0, before: 0, after: 0, km: 0 }));
// the road network, for finding a way through it: a node for every surveyed point, joined along each road
const nodeOf = new Map();
const nodes = []; // [lat, lon]
const links = []; // per node: [other, metres, class] ...
const node = (lat, lon) => {
  const key = lat + ',' + lon;
  let i = nodeOf.get(key);
  if (i === undefined) {
    i = nodes.length;
    nodeOf.set(key, i);
    nodes.push([lat, lon]);
    links.push([]);
  }
  return i;
};
const scott = [];

for (const el of data.elements) {
  if (el.type === 'node' && el.tags && el.tags.place && el.tags.name) {
    const [x, y] = proj(el.lat, el.lon);
    places.push([el.tags.name, el.tags.place, Math.round(x * 10), Math.round(y * 10)]);
    continue;
  }
  if (el.type !== 'way' || !el.geometry || el.geometry.length < 2) continue;
  const t = el.tags || {};
  const pts = el.geometry.map((g) => proj(g.lat, g.lon));
  let cls = -1;
  if (t.highway in ROAD) cls = ROAD[t.highway];
  else if (t.railway === 'rail') cls = 4;
  else if (t.waterway === 'river') cls = 5;
  else if (t.waterway) cls = 6;
  if (cls < 0) {
    if (t.natural === 'water' && pts.length > 3) water.push(pack(simplify(pts, 4)));
    continue;
  }
  const slim = simplify(pts, TOL[cls]);
  lines.push([cls, ...pack(slim)]);
  const s = stats[cls];
  s.ways++;
  s.before += pts.length;
  s.after += slim.length;
  let km = 0;
  for (let i = 1; i < pts.length; i++) km += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  s.km += km / 1000;
  if (cls <= 2) {
    let prev = node(el.geometry[0].lat, el.geometry[0].lon);
    for (let i = 1; i < pts.length; i++) {
      const cur = node(el.geometry[i].lat, el.geometry[i].lon);
      const m = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      links[prev].push([cur, m, cls]);
      links[cur].push([prev, m, cls]);
      prev = cur;
    }
  }
  if (t.name && /^scott (street|st)\b/i.test(t.name)) scott.push(pts);
}

// the control room: the point on Scott Street nearest the middle of the map
let room = [0, 0];
let roomAway = Infinity;
for (const pts of scott)
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const dx = bx - ax;
    const dy = by - ay;
    const k = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1e-9)));
    const p = [ax + dx * k, ay + dy * k];
    const d = Math.hypot(p[0], p[1]);
    if (d < roomAway) {
      roomAway = d;
      room = p;
    }
  }

const nearest = (lat, lon) => {
  const [x, y] = proj(lat, lon);
  let best = -1;
  let away = Infinity;
  for (let i = 0; i < nodes.length; i++) {
    const [nx, ny] = proj(nodes[i][0], nodes[i][1]);
    const d = (nx - x) ** 2 + (ny - y) ** 2;
    if (d < away) {
      away = d;
      best = i;
    }
  }
  return best;
};
// the shortest way by road (Dijkstra, with a simple binary heap); main roads count as a little shorter than they are,
// the way a driver chooses them
function way(from, to) {
  const dist = new Float64Array(nodes.length).fill(Infinity);
  const prev = new Int32Array(nodes.length).fill(-1);
  const heap = [[0, from]];
  dist[from] = 0;
  const up = (i) => {
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const down = (i) => {
    for (;;) {
      const l = i * 2 + 1;
      const r = l + 1;
      let m = i;
      if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
      if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
      if (m === i) break;
      [heap[m], heap[i]] = [heap[i], heap[m]];
      i = m;
    }
  };
  while (heap.length) {
    const [d, u] = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      down(0);
    }
    if (d > dist[u]) continue;
    if (u === to) break;
    for (const [v, m, cls] of links[u]) {
      const nd = d + m * [0.8, 0.9, 1][cls];
      if (nd < dist[v]) {
        dist[v] = nd;
        prev[v] = u;
        heap.push([nd, v]);
        up(heap.length - 1);
      }
    }
  }
  if (!Number.isFinite(dist[to])) return null;
  const path = [];
  for (let u = to; u >= 0; u = prev[u]) path.push(proj(nodes[u][0], nodes[u][1]));
  return path.reverse();
}

const out = {
  about: 'Streets of Newcastle, KwaZulu-Natal. Map data (c) OpenStreetMap contributors, ODbL. Made by tools/bake-streets.mjs.',
  taken: data.osm3s && data.osm3s.timestamp_osm_base,
  origin: [LAT0, LON0],
  step: 0.1,
  lines,
  water,
  places,
  room: room.map((v) => Math.round(v * 10)),
};
const home = opt('home');
const van = opt('van');
if (home && van) {
  const a = nearest(...home.split(',').map(Number));
  const b = nearest(...van.split(',').map(Number));
  const path = way(b, a);
  if (!path) console.log('no way by road between those two points');
  else {
    let m = 0;
    for (let i = 1; i < path.length; i++) m += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    out.home = proj(nodes[a][0], nodes[a][1]).map((v) => Math.round(v * 10));
    out.van = proj(nodes[b][0], nodes[b][1]).map((v) => Math.round(v * 10));
    out.route = pack(simplify(path, 1));
    console.log(`route: ${(m / 1000).toFixed(2)} km by road, ${path.length} points`);
  }
}
fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out));

const names = ['main roads', 'district roads', 'streets', 'service and tracks', 'railway', 'rivers', 'streams'];
stats.forEach((s, i) => console.log(`${names[i].padEnd(20)} ${String(s.ways).padStart(5)} ways  ${String(s.before).padStart(6)} -> ${String(s.after).padStart(6)} points  ${s.km.toFixed(0)} km`));
console.log(`water ${water.length}  places ${places.length}  road nodes ${nodes.length}`);
console.log(`Scott Street: ${scott.length} stretches; control room ${room.map((v) => v.toFixed(0)).join(', ')} m from the middle (${roomAway.toFixed(0)} m away)`);
console.log(`written ${outPath}  ${(fs.statSync(outPath).size / 1024).toFixed(0)} KB`);
if (INFO) for (const p of places) console.log(`  ${p[1].padEnd(14)} ${p[0].padEnd(28)} ${(p[2] / 10000).toFixed(2)} km E  ${(p[3] / 10000).toFixed(2)} km S`);
