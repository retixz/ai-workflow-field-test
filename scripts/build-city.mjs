// Builds src/data/city.json from OpenStreetMap: street graph for central Bucharest,
// restaurant + address "places", and precomputed shortest routes between them.
// Run once: node scripts/build-city.mjs   (needs internet, hits the public Overpass API)
import { writeFileSync } from "node:fs";

const BBOX = [44.428, 26.085, 44.452, 26.115]; // south, west, north, east
const N_RESTAURANTS = 8;
const N_ADDRESSES = 40;

let seed = 42;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const dist = ([lng1, lat1], [lng2, lat2]) => {
  const R = 6371000, toRad = (d) => (d * Math.PI) / 180;
  const a = Math.sin(toRad(lat2 - lat1) / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lng2 - lng1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};

const query = `[out:json][timeout:90];
way["highway"~"^(primary|secondary|tertiary|residential|unclassified|living_street)$"](${BBOX.join(",")});
(._;>;);out body;`;

const res = await fetch(process.env.OVERPASS_URL ?? "https://overpass-api.de/api/interpreter", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "dispatch-demo-build/0.1" },
  body: "data=" + encodeURIComponent(query),
});
if (!res.ok) throw new Error(`overpass ${res.status}`);
const osm = await res.json();

const coords = new Map();
for (const el of osm.elements) if (el.type === "node") coords.set(el.id, [el.lon, el.lat]);

// undirected graph; shortcut: ignores one-way streets (fine for bike couriers), add oneway handling if cars are added
const adj = new Map();
const nodeStreet = new Map(); // node -> { name, highway }
const link = (a, b) => {
  const w = dist(coords.get(a), coords.get(b));
  if (!adj.has(a)) adj.set(a, []);
  if (!adj.has(b)) adj.set(b, []);
  adj.get(a).push([b, w]);
  adj.get(b).push([a, w]);
};
for (const el of osm.elements) {
  if (el.type !== "way") continue;
  for (let i = 1; i < el.nodes.length; i++) link(el.nodes[i - 1], el.nodes[i]);
  if (el.tags.name) for (const n of el.nodes) nodeStreet.set(n, { name: el.tags.name, highway: el.tags.highway });
}

// keep the largest connected component
let best = new Set();
const seen = new Set();
for (const start of adj.keys()) {
  if (seen.has(start)) continue;
  const comp = new Set([start]);
  const stack = [start];
  while (stack.length) for (const [n] of adj.get(stack.pop())) if (!comp.has(n)) { comp.add(n); stack.push(n); }
  comp.forEach((n) => seen.add(n));
  if (comp.size > best.size) best = comp;
}

const candidates = [...best].filter((n) => nodeStreet.has(n));
const places = [];
const pick = (count, kinds, kind) => {
  const pool = candidates.filter((n) => kinds.includes(nodeStreet.get(n).highway));
  let guard = 0;
  while (places.filter((p) => p.kind === kind).length < count && guard++ < 100000) {
    const n = pool[Math.floor(rand() * pool.length)];
    if (places.some((p) => dist(coords.get(p.node), coords.get(n)) < 150)) continue;
    places.push({ kind, node: n, street: nodeStreet.get(n).name });
  }
};
pick(N_RESTAURANTS, ["primary", "secondary", "tertiary"], "restaurant");
pick(N_ADDRESSES, ["residential", "living_street", "unclassified", "tertiary"], "address");

function dijkstra(src) {
  const d = new Map([[src, 0]]), prev = new Map(), done = new Set();
  const heap = [[0, src]];
  while (heap.length) {
    heap.sort((a, b) => b[0] - a[0]); // tiny graph, offline: a sorted array is fine
    const [du, u] = heap.pop();
    if (done.has(u)) continue;
    done.add(u);
    for (const [v, w] of adj.get(u)) {
      if (du + w < (d.get(v) ?? Infinity)) { d.set(v, du + w); prev.set(v, u); heap.push([du + w, v]); }
    }
  }
  return prev;
}

const used = new Map(); // osm node id -> index in output points
const idx = (n) => { if (!used.has(n)) used.set(n, used.size); return used.get(n); };
const routes = {};
const restaurants = places.map((p, i) => [p, i]).filter(([p]) => p.kind === "restaurant");
for (const [r, ri] of restaurants) {
  const prev = dijkstra(r.node);
  places.forEach((t, ti) => {
    if (ti <= ri && t.kind === "restaurant") return; // r->r stored once
    const path = [];
    for (let n = t.node; n !== undefined; n = prev.get(n)) path.push(n);
    routes[`${ri}>${ti}`] = path.reverse().map(idx);
  });
}
places.forEach((p) => idx(p.node));

const points = [...used.keys()].map((n) => coords.get(n).map((c) => +c.toFixed(6)));
const out = {
  city: "Bucharest",
  timezone: "Europe/Bucharest",
  center: [26.1, 44.44],
  attribution: "Street data © OpenStreetMap contributors (ODbL)",
  places: places.map((p) => ({ kind: p.kind, street: p.street, point: used.get(p.node) })),
  points,
  routes,
};
writeFileSync(new URL("../src/data/city.json", import.meta.url), JSON.stringify(out));
console.log(`places=${places.length} points=${points.length} routes=${Object.keys(routes).length}`);
