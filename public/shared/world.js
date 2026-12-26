// The island: terrain, props, collision. Deterministic, so server and client build the same map.
export const N = 120;
export const T = { DEEP: 0, SHALLOW: 1, SAND: 2, GRASS: 3, HEATHER: 4, RUIN: 5, ASH: 6, PATH: 7, PLAZA: 8 };
export const TOWN = { x: 60, y: 60, r: 11 };
export const SPAWN = { x: 60.5, y: 63.5 };
export const LAIR = { x: 58, y: 100 };
export const NPCS = [
  { id: 'elder', name: 'Elder Maren', role: 'Quests', x: 56.8, y: 58.2 },
  { id: 'trader', name: 'Osk the trader', role: 'Shop', x: 63.6, y: 58.4 },
];
// Places the story uses. Kept clear of trees and rocks.
export const SITES = {
  well: { x: 60.5, y: 61.6 }, elder: { x: 56.8, y: 58.2 }, trader: { x: 63.6, y: 58.4 },
  marker: { x: 62.6, y: 74 }, ditch: { x: 65.5, y: 75.6 }, chalk: { x: 67.6, y: 72.6 }, pipe: { x: 70.5, y: 77 },
  oak: { x: 26.6, y: 43.8 }, ring: { x: 33.6, y: 43.8 }, race: { x: 30.1, y: 45.4 },
};
export const HOUSES = [[50, 52], [66, 52], [50, 66], [66, 66]]; // top-left tile, 4 wide by 3 deep

export function hash(x, y, s = 0) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x, y, s = 0) {
  const X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  const a = hash(X, Y, s), b = hash(X + 1, Y, s), c = hash(X, Y + 1, s), d = hash(X + 1, Y + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const ROADS = [
  [[60, 60], [60, 46], [64, 34], [60, 18]],
  [[60, 60], [76, 60], [88, 55], [102, 58]],
  [[60, 60], [60, 76], [54, 88], [58, 100]],
  [[60, 60], [46, 60], [38, 50], [20, 46]],
];

export function zoneAt(x, y) {
  const dx = x - 60, dy = y - 60, d = Math.hypot(dx, dy);
  if (d < TOWN.r) return 'town';
  if (d < 21 + noise(x / 7, y / 7, 5) * 7) return 'meadow';
  if (-dy > Math.abs(dx)) return 'moor';
  if (dy > Math.abs(dx)) return 'ash';
  return dx > 0 ? 'ruins' : 'woods';
}
export const ZONES = {
  town: 'Hollowmere', meadow: 'Mere Meadows', woods: 'Tuskwood',
  moor: 'Heather Moor', ruins: 'Drowned Ruins', ash: 'The Cinderfall',
};

export function makeWorld() {
  const tile = new Uint8Array(N * N), solid = new Uint8Array(N * N), props = [];
  const at = (x, y) => y * N + x;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = Math.hypot(x - 60, y - 60);
    const coast = 49 + noise(x / 9, y / 9, 1) * 10 - d;
    const lake = Math.hypot((x - 31) / 1.2, y - 65) - 6 - noise(x / 5, y / 5, 2) * 4;
    const land = Math.min(coast, lake);
    const z = zoneAt(x, y);
    tile[at(x, y)] = land < -2 ? T.DEEP : land < 0 ? T.SHALLOW : land < 1.6 ? T.SAND
      : z === 'moor' ? T.HEATHER : z === 'ruins' ? T.RUIN : z === 'ash' ? T.ASH : T.GRASS;
  }
  for (const road of ROADS) for (let i = 1; i < road.length; i++) {
    const [ax, ay] = road[i - 1], [bx, by] = road[i], n = Math.ceil(Math.hypot(bx - ax, by - ay) * 3);
    for (let k = 0; k <= n; k++) {
      const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n;
      const wob = (noise(x / 5, y / 5, 9) - .5) * 3 * Math.sin(Math.PI * k / n);
      for (let oy = 0; oy < 2; oy++) for (let ox = 0; ox < 2; ox++)
        tile[at(Math.round(x + wob) + ox - 1, Math.round(y + wob) + oy - 1)] = T.PATH;
    }
  }
  for (let y = 53; y < 68; y++) for (let x = 53; x < 68; x++)
    if (Math.hypot(x + .5 - 60, y + .5 - 60) < 5.4) tile[at(x, y)] = T.PLAZA;

  for (let y = 36; y < 45; y++) for (const x of [29, 30]) tile[at(x, y)] = T.SHALLOW; // the mill race
  const clear = (x, y) => Object.values(SITES).some(s => Math.hypot(s.x - x - .5, s.y - y - .5) < 2.4) || (Math.abs(x - 30) < 5 && y > 38 && y < 48);
  const add = (k, x, y, block = true) => { props.push({ k, x: x + .5, y: y + .5 }); if (block) solid[at(x, y)] = 1; };
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const t = tile[at(x, y)], z = zoneAt(x, y), r = hash(x, y, 3), q = hash(x, y, 4);
    if (t <= T.SHALLOW) { solid[at(x, y)] = 1; continue; }
    if (t >= T.PATH || z === 'town' || clear(x, y) || Math.hypot(x - LAIR.x, y - LAIR.y) < 8) continue;
    if (t === T.SAND) { if (r < .05) add('rock', x, y); continue; }
    const thick = .5 + noise(x / 6, y / 6, 6);
    if (z === 'meadow' && r < .05 * thick) add(q < .6 ? 'oak' : 'rock', x, y);
    if (z === 'woods' && r < .17 * thick) add(q < .55 ? 'pine' : q < .93 ? 'oak' : 'rock', x, y);
    if (z === 'moor' && r < .07 * thick) add(q < .5 ? 'pine' : 'rock', x, y);
    if (z === 'ruins' && r < .1 * thick) add(q < .55 ? 'pillar' : q < .8 ? 'rock' : 'oak', x, y);
    if (z === 'ash' && r < .09 * thick) add(q < .55 ? 'dead' : 'vent', x, y);
  }
  for (const [hx, hy] of HOUSES) {
    props.push({ k: 'house', x: hx + 2, y: hy + 2.9, v: props.length % 2 });
    for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) solid[at(hx + x, hy + y)] = 1;
  }
  for (const k of ['marker', 'ditch', 'chalk', 'pipe', 'ring']) props.push({ k, ...SITES[k], v: 0 });
  props.push({ k: 'post', ...SITES.oak, v: 0 });
  add('well', 60, 60);
  for (const [x, y] of [[56, 55], [64, 55], [55, 64], [65, 64]]) add('lamp', x, y);

  // Everything a player can walk to from the town square. Monsters only spawn here.
  const reach = new Uint8Array(N * N), q = [at(60, 63)];
  reach[q[0]] = 1;
  while (q.length) {
    const i = q.pop();
    for (const j of [i - 1, i + 1, i - N, i + N]) if (!solid[j] && !reach[j]) { reach[j] = 1; q.push(j); }
  }
  return { tile, solid, props, reach };
}

const R = .28;
export function blocked(w, x, y) {
  for (const [ox, oy] of [[-R, -R], [R, -R], [-R, R], [R, R]]) {
    const X = Math.floor(x + ox), Y = Math.floor(y + oy);
    if (X < 0 || Y < 0 || X >= N || Y >= N || w.solid[Y * N + X]) return true;
  }
  return false;
}
// Moves o by (dx,dy), sliding along walls. Returns true if it moved.
export function step(w, o, dx, dy) {
  let ok = false;
  if (dx && !blocked(w, o.x + dx, o.y)) { o.x += dx; ok = true; }
  if (dy && !blocked(w, o.x, o.y + dy)) { o.y += dy; ok = true; }
  return ok;
}
