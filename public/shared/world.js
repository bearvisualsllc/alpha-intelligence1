// The islands: terrain, props, collision. Deterministic, so server and client build the same map.
// Hollowmere sits around (60, 60). The Sunken Quarter lies east of it and the Black Strand south-east, across water.
export const N = 184;
export const T = { DEEP: 0, SHALLOW: 1, SAND: 2, GRASS: 3, HEATHER: 4, RUIN: 5, ASH: 6, PATH: 7, PLAZA: 8, BLACK: 9 };
export const TOWN = { x: 60, y: 60, r: 11 };
export const SPAWN = { x: 60.5, y: 63.5 };
export const LAIR = { x: 58, y: 100 };
export const WRECK = { x: 148, y: 160 }; // where Hullbreaker sleeps
export const QUARTER = { x: 152, y: 62, r: 26 }, STRAND = { x: 146, y: 146, r: 28 };
export const NPCS = [
  { id: 'elder', name: 'Elder Maren', role: 'Quests', x: 56.8, y: 58.2 },
  { id: 'trader', name: 'Osk the trader', role: 'Shop', x: 63.6, y: 58.4 },
  { id: 'miller', name: 'Hask the miller', role: 'Work', x: 26.5, y: 50.2, body: 'trader', form: { hair: 0, beard: 3, tint: 6, skin: 3 }, dye: '#8d8a78' },
  { id: 'wren', name: 'Wren of the kites', role: 'Work', x: 64.6, y: 26.4, body: 'linn', form: { hair: 5, tint: 0, skin: 5 }, dye: '#7a4f86' },
  { id: 'tobin', name: 'Tobin the salvager', role: 'Work', x: 103.4, y: 61.2, body: 'trader', form: { hair: 2, beard: 1, tint: 3, skin: 1 }, dye: '#3f6d73' },
  { id: 'ilse', name: 'Ilse at the kiln', role: 'Work', x: 57.4, y: 83.4, body: 'linn', form: { hair: 4, tint: 7, skin: 3 }, dye: '#8c4a2e' },
  { id: 'roe', name: 'Captain Roe', role: 'Work', x: 142.6, y: 125.6, body: 'trader', form: { hair: 3, beard: 2, tint: 7, skin: 6 }, dye: '#33485f' },
];
// Ring one waybell to travel to any other you know. `lvl` opens it without having been there.
export const LANDINGS = {
  town: { name: 'Market square', x: 58.2, y: 66.6, lvl: 1 }, mill: { name: 'West Mill', x: 28.6, y: 48.2 }, moor: { name: 'The windlass', x: 62.4, y: 24.4 },
  quay: { name: 'Drowned Quay', x: 101.4, y: 58.8 }, cinder: { name: 'Kiln road', x: 60, y: 82.4 },
  quarter: { name: 'Sunken Quarter', x: 131.5, y: 63.4, lvl: 9 }, strand: { name: 'Black Strand', x: 144.6, y: 125, lvl: 14 },
};
// Places the story uses. Kept clear of trees and rocks.
export const SITES = {
  well: { x: 60.5, y: 61.6 }, elder: { x: 56.8, y: 58.2 }, trader: { x: 63.6, y: 58.4 },
  marker: { x: 62.6, y: 74 }, ditch: { x: 65.5, y: 75.6 }, chalk: { x: 67.6, y: 72.6 }, pipe: { x: 70.5, y: 77 },
  oak: { x: 26.6, y: 43.8 }, ring: { x: 33.6, y: 43.8 }, race: { x: 30.1, y: 45.4 },
  dam: { x: 30.4, y: 33.6 }, sow: { x: 26.4, y: 32.4 }, lick: { x: 21.8, y: 34.6 }, braceA: { x: 27.8, y: 35.6 }, braceB: { x: 32.4, y: 35.6 },
  miller: { x: 26.5, y: 50.2 }, hopper: { x: 24.6, y: 54 }, gauge: { x: 29.2, y: 52.6 }, splitter: { x: 27, y: 53.2 },
  kite: { x: 55, y: 31 }, hideA: { x: 52.6, y: 28.8 }, hideB: { x: 50.4, y: 27 }, grate: { x: 47.6, y: 25.2 },
  windlass: { x: 68.6, y: 23.4 }, shutA: { x: 65.8, y: 20.4 }, shutB: { x: 68.4, y: 19.4 }, shutC: { x: 71, y: 20.4 }, hatch: { x: 71.4, y: 24.6 },
  crossing: { x: 106.4, y: 58.4 }, landing: { x: 130.6, y: 61.4 }, patrol: { x: 138, y: 61.4 }, post: { x: 144.8, y: 60.8 },
  lampA: { x: 146.4, y: 62 }, lampB: { x: 151, y: 58.4 }, lampC: { x: 156, y: 60 }, stair: { x: 158.6, y: 63.4 }, captain: { x: 161, y: 58.6 },
  belfry: { x: 166.4, y: 63.6 }, poolA: { x: 164, y: 68.6 }, poolB: { x: 159, y: 72 }, poolC: { x: 153.6, y: 74.4 }, sella: { x: 149, y: 78.6 },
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
  [[60, 60], [76, 60], [88, 55], [102, 58], [107, 58]],
  [[60, 60], [60, 76], [54, 88], [58, 100]],
  [[60, 60], [46, 60], [38, 50], [20, 46]],
  // old trails to the new places
  [[29, 47.5], [27.5, 52]], [[34, 47.5], [35, 40], [32, 34.5], [24, 34]], [[62, 30], [55, 30.5], [49, 26]], [[61, 22], [68, 22.5]],
  // the Sunken Quarter's dry walks
  [[130, 62], [138, 61.5], [147, 62], [152, 59], [162, 60], [167, 64], [163, 69], [156, 73], [149, 78]], [[147, 62], [146, 50], [154, 42]], [[162, 60], [168, 50]], [[138, 61.5], [139, 74], [149, 78]],
  // the Black Strand
  [[146, 121], [141, 133], [148, 146], [148, 153]], [[141, 133], [130, 142]], [[148, 146], [162, 142]],
];

export function zoneAt(x, y) {
  if (Math.hypot(x - QUARTER.x, y - QUARTER.y) < 32) return 'quarter';
  if (Math.hypot(x - STRAND.x, y - STRAND.y) < 36) return 'strand';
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
  quarter: 'The Sunken Quarter', strand: 'The Black Strand',
};
// Things to find. Each player picks their own, so nobody races for them.
const NODES = { sack: ['woods', 9], ribbon: ['moor', 8], brass: ['ruins', 9], stone: ['ruins', 4], cap: ['ash', 6], roll: ['quarter', 6], glass: ['strand', 11] };

export function makeWorld() {
  const tile = new Uint8Array(N * N), solid = new Uint8Array(N * N), props = [];
  const at = (x, y) => y * N + x;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = Math.hypot(x - 60, y - 60);
    const coast = 49 + noise(x / 9, y / 9, 1) * 10 - d;
    const lake = Math.hypot((x - 31) / 1.2, y - 65) - 6 - noise(x / 5, y / 5, 2) * 4;
    const z = zoneAt(x, y);
    let land = Math.min(coast, lake);
    if (z === 'quarter') { // blocks of drowned streets with canals between them
      const canal = (c, o) => { const k = ((c + 400) % 15) - 1.5; return Math.abs(k) + (noise(x / 4, y / 4, o) > .62 ? 3 : 0); };
      land = Math.min(QUARTER.r - 3 + noise(x / 7, y / 7, 11) * 6 - Math.hypot(x - QUARTER.x, y - QUARTER.y), Math.min(canal(x, 12), canal(y, 13)) * 1.2 - 1.6);
    }
    if (z === 'strand') land = Math.min(STRAND.r - 3 + noise(x / 7, y / 7, 14) * 6 - Math.hypot(x - STRAND.x, y - STRAND.y), Math.hypot(x - WRECK.x, y - WRECK.y) < 9 ? 9 : (.74 - noise(x / 6, y / 6, 15)) * 9);
    tile[at(x, y)] = land < -2 ? T.DEEP : land < 0 ? T.SHALLOW : z === 'strand' ? T.BLACK : z === 'quarter' ? T.RUIN : land < 1.6 ? T.SAND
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
  const keep = [...Object.values(SITES), ...Object.values(LANDINGS), ...NPCS];
  for (const s of keep) for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const i = at(Math.floor(s.x) + x, Math.floor(s.y) + y); if (s.x > 118 && tile[i] < T.SAND) tile[i] = T.RUIN; } // always a dry place to stand
  const clear = (x, y) => keep.some(s => Math.hypot(s.x - x - .5, s.y - y - .5) < 2.4) || (Math.abs(x - 30) < 5 && y > 38 && y < 48);
  const add = (k, x, y, block = true) => { props.push({ k, x: x + .5, y: y + .5 }); if (block) solid[at(x, y)] = 1; };
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const t = tile[at(x, y)], z = zoneAt(x, y), r = hash(x, y, 3), q = hash(x, y, 4);
    if (t <= T.SHALLOW) { solid[at(x, y)] = 1; continue; }
    if (t === T.PATH || t === T.PLAZA || z === 'town' || clear(x, y) || Math.hypot(x - WRECK.x, y - WRECK.y) < 9 || Math.hypot(x - LAIR.x, y - LAIR.y) < 8) continue;
    if (t === T.SAND) { if (r < .05) add('rock', x, y); continue; }
    const thick = .5 + noise(x / 6, y / 6, 6);
    if (z === 'meadow' && r < .05 * thick) add(q < .6 ? 'oak' : 'rock', x, y);
    if (z === 'woods' && r < .17 * thick) add(q < .55 ? 'pine' : q < .93 ? 'oak' : 'rock', x, y);
    if (z === 'moor' && r < .07 * thick) add(q < .5 ? 'pine' : 'rock', x, y);
    if (z === 'ruins' && r < .1 * thick) add(q < .55 ? 'pillar' : q < .8 ? 'rock' : 'oak', x, y);
    if (z === 'quarter' && r < .07 * thick) add(q < .5 ? 'pillar' : q < .8 ? 'rock' : 'dead', x, y);
    if (z === 'strand' && r < .08 * thick) add(q < .6 ? 'needle' : q < .85 ? 'rock' : 'rib', x, y);
    if (z === 'ash' && r < .09 * thick) add(q < .55 ? 'dead' : 'vent', x, y);
  }
  for (const [hx, hy] of HOUSES) {
    props.push({ k: 'house', x: hx + 2, y: hy + 2.9, v: props.length % 2 });
    for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) solid[at(hx + x, hy + y)] = 1;
  }
  // Buildings outside the town: [kind, left, top, width, depth]. The model stands on the middle of its front edge.
  const build = (k, x, y, w, d, v = 0) => {
    for (let b = y; b < y + d; b++) for (let a = x; a < x + w; a++) { solid[at(a, b)] = 1; if (tile[at(a, b)] < T.SAND) tile[at(a, b)] = T.RUIN; }
    for (let i = props.length - 1; i >= 0; i--) if (props[i].x > x - 1 && props[i].x < x + w + 1 && props[i].y > y - 1 && props[i].y < y + d + 1.5) { const p = props[i]; props.splice(i, 1); const X = Math.floor(p.x), Y = Math.floor(p.y); if (X < x || X >= x + w || Y < y || Y >= y + d) solid[at(X, Y)] = 0; }
    props.push({ k, x: x + w / 2, y: y + d, v, big: d });
  };
  build('mill', 19, 49, 5, 4); build('tower', 67, 20, 3, 2); build('kiln', 53, 81, 3, 2); build('belfry', 163, 57, 5, 5);
  const free = (x, y) => { for (let b = y - 1; b < y + 5; b++) for (let a = x - 1; a < x + 5; a++) { const t = tile[at(a, b)]; if (t < T.SAND || t === T.PATH || clear(a, b) || props.some(p => p.big && Math.abs(p.x - a) < 4 && Math.abs(p.y - b) < 4)) return false; } return true; };
  for (let y = 38; y < 86; y += 2) for (let x = 128; x < 176; x += 2) if (hash(x, y, 21) < .75 && free(x, y)) build('shell', x, y, 4, 3, Math.floor(hash(x, y, 22) * 3));
  build('hulk', 133, 128, 5, 3); build('hulk', 157, 134, 5, 3, 1);
  for (const [k, l] of Object.entries(LANDINGS)) props.push({ k: 'bell', x: l.x, y: l.y, v: 0, id: k });
  // Town life. None of it blocks the way.
  for (const [k, x, y, v] of [['stall', 65.2, 57, 0], ['stall', 54.6, 62.6, 1], ['crates', 66.2, 58.8, 0], ['crates', 54, 57.4, 1], ['barrel', 64.9, 60.9, 0], ['barrel', 53.8, 59.4, 0], ['crates', 27.9, 49.2, 0], ['crates', 102.4, 62.4, 1], ['crates', 141.4, 126.8, 0], ['barrel', 55.9, 84.6, 0], ['boat', 109.2, 56.4, 0], ['boat', 128.4, 64.6, 0], ['boat', 146.8, 118.6, 0]]) props.push({ k, x, y, v });
  for (const [k, s] of [['dam', 'dam'], ['gate', 'hopper'], ['gate', 'gauge'], ['gate', 'splitter'], ['kite', 'kite'], ['cover', 'hideA'], ['cover', 'hideB'], ['grate', 'grate'], ['shutter', 'shutA'], ['shutter', 'shutB'], ['shutter', 'shutC'], ['hatch', 'hatch'], ['shutter', 'lampA'], ['shutter', 'lampB'], ['shutter', 'lampC'], ['winch', 'poolA'], ['winch', 'poolB'], ['winch', 'poolC'], ['brace', 'braceA'], ['brace', 'braceB'], ['chalk', 'lick']]) props.push({ k, x: SITES[s].x, y: SITES[s].y - .7, v: 0 });
  for (const k of ['marker', 'ditch', 'chalk', 'pipe', 'ring']) props.push({ k, ...SITES[k], v: 0 });
  props.push({ k: 'post', ...SITES.oak, v: 0 });
  add('well', 60, 60);
  for (const [x, y] of [[56, 55], [64, 55], [55, 64], [65, 64]]) add('lamp', x, y);

  // Everything a player can walk to from the town square or a waybell. Monsters only spawn here.
  const reach = new Uint8Array(N * N), q = [[60, 63], [131, 63], [144, 124]].map(p => at(...p));
  for (const i of q) reach[i] = 1;
  while (q.length) {
    const i = q.pop();
    for (const j of [i - 1, i + 1, i - N, i + N]) if (!solid[j] && !reach[j]) { reach[j] = 1; q.push(j); }
  }
  const nodes = {};
  for (const [item, [zone, n]] of Object.entries(NODES)) {
    const l = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (reach[at(x, y)] && tile[at(x, y)] !== T.PATH && zoneAt(x, y) === zone && Math.hypot(x - LAIR.x, y - LAIR.y) > 12 && Math.hypot(x - WRECK.x, y - WRECK.y) > 12) l.push([hash(x, y, item.length * 7 + item.charCodeAt(0)), x + .5, y + .5]);
    l.sort((a, b) => a[0] - b[0]); const out = nodes[item] = [];
    for (const [, x, y] of l) if (out.length < n && out.every(o => Math.hypot(o.x - x, o.y - y) > 7)) out.push({ x, y });
  }
  return { tile, solid, props, reach, nodes };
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
