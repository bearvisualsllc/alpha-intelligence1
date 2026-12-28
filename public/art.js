// Everything drawn in the game. No image files: terrain and characters are canvas shapes.
// Light comes from the upper left throughout.
import { N, T, hash, noise } from './shared/world.js';
import { COSMETICS } from './shared/rules.js';
const TAU = Math.PI * 2, CH = 10;
const RES = (globalThis.devicePixelRatio || 1) >= 2 ? 96 : 64; // sharper ground on phone and foldable screens
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

const LAYERS = [ // [tiles it covers, radius, two shades]
  [t => t >= T.SHALLOW, 1.15, ['#2f8f96', '#338f98']],
  [t => t >= T.SAND, 1.0, ['#5fb3ad', '#5fb3ad']],
  [t => t >= T.SAND, .82, ['#e3cf9a', '#dcc68f']],
  [t => t === T.GRASS, .85, ['#7fa648', '#6f9a43']],
  [t => t === T.HEATHER, .85, ['#8f6f9c', '#7a7a62']],
  [t => t === T.RUIN, .85, ['#7f9a86', '#6d8b7d']],
  [t => t === T.ASH, .85, ['#6b4a4c', '#573c42']],
  [t => t === T.BLACK, .85, ['#3d3b48', '#34323e']],
  [t => t === T.PATH, .76, ['#cfae7c', '#c6a472']],
  [t => t === T.PLAZA, .8, ['#c9c1ad', '#c9c1ad']],
];
const chunks = new Map();
let keep = 20;
function chunk(w, cx, cy) {
  const key = cx + ',' + cy;
  let c = chunks.get(key);
  if (c) { chunks.delete(key); chunks.set(key, c); return c; }
  c = canvas(CH * RES, CH * RES);
  const g = c.getContext('2d'), X = cx * CH, Y = cy * CH;
  g.fillStyle = '#1f7480'; g.fillRect(0, 0, c.width, c.height);
  g.scale(RES, RES); g.translate(-X, -Y);
  const tile = (x, y) => x < 0 || y < 0 || x >= N || y >= N ? 0 : w.tile[y * N + x];
  const each = f => { for (let y = Y - 2; y < Y + CH + 2; y++) for (let x = X - 2; x < X + CH + 2; x++) f(x, y, tile(x, y)); };
  const dot = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  for (const [on, r, cols] of LAYERS) for (const s of [0, 1]) each((x, y, t) => {
    if (on(t) && (noise(x / 3.5, y / 3.5, 21) > .52 ? 1 : 0) === s)
      dot(x + .5 + (hash(x, y, 11) - .5) * .2, y + .5 + (hash(x, y, 12) - .5) * .2, r, cols[s]);
  });
  each((x, y, t) => {
    const a = hash(x, y, 13), b = hash(x, y, 14), px = x + a, py = y + b;
    if (t === T.PLAZA) for (let i = 0; i < 4; i++) {
      g.fillStyle = ['#b9b09a', '#d8d1be', '#bfb7a2'][Math.floor(hash(x * 4 + i, y, 15) * 3)];
      g.beginPath(); g.roundRect(x + (i % 2) * .5 + .04 + (y % 2) * .2, y + (i >> 1) * .5 + .04, .42, .42, .12); g.fill();
    }
    if (t === T.GRASS || t === T.HEATHER || t === T.RUIN) {
      g.strokeStyle = t === T.GRASS ? '#567f36' : t === T.HEATHER ? '#5d4a6e' : '#55745f'; g.lineWidth = .045; g.lineCap = 'round';
      if (a < .55) { g.beginPath(); for (const o of [-.1, 0, .1]) { g.moveTo(px + o * .5, py); g.lineTo(px + o * 1.4, py - .2 + Math.abs(o)); } g.stroke(); }
    }
    if (t === T.GRASS && b < .12) for (let i = 0; i < 3; i++) dot(px + hash(x, i, 16) * .5, py + hash(y, i, 17) * .4, .055, a < .5 ? '#fbf3d5' : '#f08a6a');
    if (t === T.HEATHER && b < .6) for (let i = 0; i < 7; i++) dot(px + (hash(x, y, 30 + i) - .5) * .8, py + (hash(x, y, 40 + i) - .5) * .5, .06, i % 3 ? '#c97ab5' : '#e3a3cf');
    if (t === T.RUIN && b < .3) { g.fillStyle = '#a3b3a0'; g.beginPath(); g.roundRect(x + .1, y + .1, .8, .7, .1); g.fill(); g.fillStyle = '#8da08e'; g.fillRect(x + .16, y + .62, .7, .12); }
    if (t === T.ASH && b < .2) { g.strokeStyle = '#ff7a45'; g.lineWidth = .06; g.beginPath(); g.moveTo(x + .1, y + a); g.lineTo(x + .45, y + .5); g.lineTo(x + .9, y + .3 + a * .4); g.stroke(); }
    if (t === T.PATH && a < .4) dot(px, py, .06 + b * .05, '#b18f60');
  });
  chunks.set(key, c);
  while (chunks.size > keep) chunks.delete(chunks.keys().next().value);
  return c;
}
export function drawGround(g, w, x0, y0, x1, y1, t) {
  for (let cy = Math.floor(y0 / CH); cy <= Math.floor(y1 / CH); cy++) for (let cx = Math.floor(x0 / CH); cx <= Math.floor(x1 / CH); cx++)
    g.drawImage(chunk(w, cx, cy), cx * CH, cy * CH, CH + .02, CH + .02);
  // Paint at most one off-screen chunk per frame, so walking never has to stop for a new one.
  const ax = Math.floor((x0 - 4) / CH), bx = Math.floor((x1 + 4) / CH), ay = Math.floor((y0 - 4) / CH), by = Math.floor((y1 + 4) / CH);
  keep = Math.max(20, (bx - ax + 1) * (by - ay + 1) + 2);
  ahead: for (let cy = ay; cy <= by; cy++) for (let cx = ax; cx <= bx; cx++) if (!chunks.has(cx + ',' + cy)) { chunk(w, cx, cy); break ahead; }
  g.strokeStyle = '#ffffff55'; g.lineWidth = .05; g.lineCap = 'round'; g.beginPath();
  for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) {
    const T0 = x < 0 || y < 0 || x >= N || y >= N ? 0 : w.tile[y * N + x], h = hash(x, y, 50);
    if (T0 > 1 || h > .16) continue;
    const s = Math.sin(t * .8 + h * 70); if (s < 0) continue;
    g.moveTo(x + .5 - s * .35, y + .5); g.quadraticCurveTo(x + .5, y + .4, x + .5 + s * .35, y + .5);
  }
  g.stroke();
}

// ---- scenery, pre-drawn once ----
const cache = new Map();
function sprite(key, w, h, draw) { // origin is the ground point: centre, .5 above the bottom
  let c = cache.get(key);
  if (!c) { c = canvas(w * 80, h * 80); const g = c.getContext('2d'); g.scale(80, 80); g.translate(w / 2, h - .5); draw(g); c.w = w; c.h = h; cache.set(key, c); }
  return c;
}
const el = (g, x, y, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); };
const poly = (g, col, ...p) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
const line = (g, col, w, ...p) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
const shade = (g, x, y, r) => el(g, x, y, r, r * .4, '#0b252855');

const PROPS = {
  oak: (g, v) => {
    const [d, m, l] = [['#a8482b', '#cf6a34', '#eb9148'], ['#5b7d2f', '#769b3a', '#9aba52'], ['#b0772a', '#d69c38', '#efc25c']][v];
    shade(g, .25, .02, .85); line(g, '#5c3d2c', .24, 0, 0, 0, -.9); line(g, '#5c3d2c', .1, 0, -.6, .35, -1);
    for (const [x, y, r] of [[-.45, -1.05, .5], [.48, -1.05, .52], [0, -1.55, .68]]) el(g, x, y, r, r * .92, d);
    for (const [x, y, r] of [[-.5, -1.15, .4], [.38, -1.18, .4], [-.08, -1.65, .55]]) el(g, x, y, r, r * .9, m);
    for (const [x, y, r] of [[-.6, -1.28, .2], [-.24, -1.86, .27], [.25, -1.36, .15]]) el(g, x, y, r, r * .8, l);
  },
  pine: (g, v) => {
    shade(g, .2, .02, .65); line(g, '#4c3528', .2, 0, 0, 0, -.5);
    const c = ['#2c5a4d', '#2f6350', '#28524c'][v];
    for (let i = 0; i < 3; i++) { const y = -.3 - i * .55, w = .8 - i * .2;
      g.fillStyle = c; g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y + .22, w, y); g.quadraticCurveTo(.12, y - .4, 0, y - 1); g.quadraticCurveTo(-.12, y - .4, -w, y); g.fill();
      g.fillStyle = '#4d8a68'; g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(-.3, y + .1, -.12, y + .06); g.quadraticCurveTo(-.06, y - .4, 0, y - 1); g.quadraticCurveTo(-.12, y - .4, -w, y); g.fill(); }
  },
  rock: g => { shade(g, .12, .05, .55); poly(g, '#6d7a7c', -.5, .1, -.42, -.35, -.05, -.62, .35, -.42, .5, .08, 0, .2); poly(g, '#9aa8a6', -.42, -.35, -.05, -.62, .1, -.3, -.2, -.05, -.45, -.08); poly(g, '#7f9a5a', -.05, -.62, .35, -.42, .1, -.38); },
  pillar: (g, v) => { const h = [1.9, 1.2, .8][v]; shade(g, .2, .02, .5); g.fillStyle = '#8a9a92'; g.fillRect(-.28, -h, .56, h); g.fillStyle = '#c3cec1'; g.fillRect(-.28, -h, .18, h); g.fillStyle = '#6d7f7a'; g.fillRect(.12, -h, .16, h);
    g.fillStyle = '#aab8ac'; g.fillRect(-.4, -.18, .8, .22); if (!v) g.fillRect(-.4, -h - .1, .8, .22); el(g, -.12, -h * .4, .12, .22, '#5e8a4e'); },
  marker: g => { shade(g, .1, .04, .5); g.fillStyle = '#8f9a92'; g.beginPath(); g.roundRect(-.3, -1.15, .6, 1.2, [.28, .28, .05, .05]); g.fill(); g.fillStyle = '#b9c2b6'; g.beginPath(); g.roundRect(-.3, -1.15, .22, 1.2, [.28, 0, 0, .05]); g.fill(); line(g, '#4e5b58', .05, 0, -.85, 0, -.35); line(g, '#4e5b58', .05, -.13, -.5, 0, -.35, .13, -.5); },
  ditch: g => { el(g, 0, -.05, 1.5, .5, '#6b5a3c'); el(g, 0, .03, 1.25, .4, '#4f8f8c'); el(g, -.3, -.05, .6, .13, '#a9d8cf'); },
  chalk: g => { el(g, 0, -.05, 1.25, .5, '#ded9c8'); el(g, -.15, -.1, .95, .34, '#f3efe2'); for (let i = 0; i < 6; i++) el(g, Math.cos(i * 2.4) * .8, Math.sin(i * 2.4) * .35, .09, .05, '#c4bda8'); },
  pipe: g => { shade(g, .1, .06, 1); el(g, .2, .12, .9, .26, '#5a9a96'); g.fillStyle = '#5b4a3c'; g.beginPath(); g.roundRect(-1.05, -.62, 1.7, .62, .1); g.fill(); g.fillStyle = '#8a6f52'; g.fillRect(-1.02, -.56, 1.6, .17); for (const x of [-.95, -.2]) { g.fillStyle = '#43362c'; g.fillRect(x, -.68, .14, .74); } el(g, .65, -.31, .17, .32, '#2a211b'); line(g, '#a9d8cf', .05, .1, -.6, .2, -.36, .08, -.2, .18, 0); el(g, -.6, -.5, .3, .1, '#6f8f4a'); },
  post: g => { shade(g, .1, .03, .35); line(g, '#5c4632', .34, 0, 0, .04, -1); el(g, .04, -1.02, .17, .09, '#a38560'); el(g, 0, -.05, .24, .12, '#3d3226'); },
  ring: g => { el(g, 0, 0, .6, .28, '#77827f'); el(g, -.1, -.05, .4, .15, '#a3ada8'); g.strokeStyle = '#7a4a34'; g.lineWidth = .09; g.beginPath(); g.ellipse(0, -.22, .2, .24, 0, 0, TAU); g.stroke(); },
  dead: g => { shade(g, .15, .02, .45); line(g, '#2f2226', .18, 0, 0, .02, -.8, -.12, -1.5); line(g, '#2f2226', .1, .02, -.7, .45, -1.2, .4, -1.6); line(g, '#2f2226', .08, -.03, -1, -.5, -1.35); line(g, '#6b4a4c', .04, -.06, -.1, -.04, -.8); },
  vent: g => { el(g, 0, 0, .55, .3, '#2f2226'); el(g, 0, -.05, .4, .2, '#ff6a3a'); el(g, -.05, -.07, .22, .1, '#ffd27a'); },
  lamp: g => { shade(g, .1, 0, .25); const r = g.createRadialGradient(0, -1.35, 0, 0, -1.35, .7); r.addColorStop(0, '#ffe39a99'); r.addColorStop(1, '#ffe39a00'); g.fillStyle = r; g.fillRect(-.7, -2.05, 1.4, 1.4); line(g, '#33403f', .1, 0, 0, 0, -1.1); poly(g, '#ffe39a', -.13, -1.1, -.17, -1.5, .17, -1.5, .13, -1.1); poly(g, '#33403f', -.24, -1.5, 0, -1.7, .24, -1.5); },
  well: g => { shade(g, .1, .1, .8); el(g, 0, -.08, .72, .42, '#7f8a86'); el(g, 0, -.3, .72, .4, '#b7c0b5'); el(g, 0, -.3, .52, .27, '#164e58'); line(g, '#6a4632', .11, -.62, -.3, -.62, -1.4); line(g, '#6a4632', .11, .62, -.3, .62, -1.4); poly(g, '#a8482b', -.9, -1.3, 0, -1.9, .9, -1.3); poly(g, '#cf6a34', -.9, -1.3, 0, -1.9, -.1, -1.3); },
  house: (g, v) => {
    const [d, l] = v ? ['#37686d', '#4f8a8c'] : ['#a04a3a', '#c96a4c'];
    g.fillStyle = '#0b252844'; g.fillRect(-1.9, -.15, 4.2, .35);
    g.fillStyle = '#e9dcbb'; g.fillRect(-1.85, -1.6, 3.7, 1.6); g.fillStyle = '#cdbb94'; g.fillRect(.7, -1.6, 1.15, 1.6);
    for (const x of [-1.8, -.6, .65, 1.8]) line(g, '#5c3d2c', .12, x, -1.55, x, -.04); line(g, '#5c3d2c', .12, -1.8, -.85, -.6, -1.5);
    g.fillStyle = '#6a4632'; g.beginPath(); g.roundRect(-.32, -1.05, .7, 1.05, [.3, .3, 0, 0]); g.fill(); el(g, .24, -.5, .05, .05, '#f2c230');
    for (const x of [-1.4, 1]) { g.fillStyle = '#5c3d2c'; g.fillRect(x - .05, -1.1, .55, .55); g.fillStyle = '#ffe39a'; g.fillRect(x, -1.05, .45, .45); line(g, '#5c3d2c', .05, x + .22, -1.05, x + .22, -.6); }
    g.fillStyle = '#7f8a86'; g.fillRect(1, -3.7, .4, .9);
    poly(g, d, -2.2, -1.4, -1.6, -3.2, 1.6, -3.2, 2.2, -1.4); poly(g, l, -2.2, -1.4, -1.6, -3.2, .5, -3.2, .7, -1.4);
    for (let i = 1; i < 4; i++) line(g, '#00000022', .05, -2.2 + i * .15, -1.4 - i * .45, 2.2 - i * .15, -1.4 - i * .45);
  },
};
const SIZE = { marker: [1.4, 2], ditch: [3.4, 1.6], chalk: [3, 1.6], pipe: [2.6, 1.8], post: [1, 1.8], oak: [3, 3], pine: [2.4, 3.2], pillar: [1.6, 2.8], house: [5, 4.4], well: [2.2, 2.6], lamp: [1.6, 2.7], dead: [1.6, 2.4] };
// Places beyond the town, as [width, height, colour, shape]. Shapes: b building, r roofed building, s small thing, w wooden frame.
const PLAIN = { mill: [4.6, 3.4, '#dfd0ae', 'r'], tower: [2, 3.6, '#a7a89b', 'r'], kiln: [2.4, 1.7, '#a5674c', 'b'], belfry: [4, 6, '#8f9d93', 'r'], shell: [3.8, 1.8, '#8d9b90', 'b'], hulk: [4.6, 1.9, '#6f5643', 'b'], bell: [1, 1.6, '#e4b455', 'w'], stall: [1.7, 1.7, '#b5522f', 'w'], crates: [1.1, .8, '#b8936f', 's'], barrel: [.5, .7, '#a9805c', 's'], boat: [2.2, .6, '#8f6b4e', 's'],
  dam: [3.4, 1.2, '#86664c', 's'], brace: [.9, 1.3, '#b8936f', 'w'], gate: [1, 1.5, '#b98f3e', 'w'], kite: [1.2, 2.2, '#c9603a', 'w'], cover: [2, 1, '#a5985c', 's'], grate: [1.4, .3, '#4c5a52', 's'], shutter: [.7, 1.9, '#ffd58a', 'w'], hatch: [1.1, .6, '#8d7443', 's'], winch: [1, .9, '#d9c391', 'w'], needle: [.8, 2.4, '#3a3b47', 'n'], rib: [1.4, 1, '#cfc6ae', 'n'],
  sack: [.6, .5, '#d9c7a0', 's'], ribbon: [.7, .9, '#d0603a', 'w'], brass: [.6, .3, '#c99c44', 's'], stone: [.6, .8, '#9aa69a', 's'], cap: [.7, .3, '#ff7a33', 's'], roll: [.6, .4, '#efe3c4', 's'], glass: [.5, .8, '#bfe6ea', 'n'] };
for (const [k, [w, h, c, s]] of Object.entries(PLAIN)) { SIZE[k] = [w + 1.4, h + 1.6]; PROPS[k] = g => {
  shade(g, .1, .03, w * .6); const dark = '#0b252844';
  if (s === 'n') { poly(g, c, -w / 2, .05, -w * .1, -h, w * .15, -h * .55, w / 2, .05); poly(g, '#ffffff22', -w / 2, .05, -w * .1, -h, -w * .05, .05); return; }
  if (s === 'w') { line(g, '#8a6a4c', .1, -w * .4, 0, -w * .4, -h); line(g, '#8a6a4c', .1, w * .4, 0, w * .4, -h); g.fillStyle = c; g.beginPath(); g.roundRect(-w / 2, -h, w, h * .42, .08); g.fill(); return; }
  g.fillStyle = c; g.beginPath(); g.roundRect(-w / 2, -h, w, h, s === 's' ? h * .3 : .12); g.fill(); g.fillStyle = dark; g.fillRect(w * .18, -h * .98, w * .3, h * .96);
  if (s === 'r') { poly(g, '#6d4c40', -w / 2 - .3, -h, 0, -h - .9, w / 2 + .3, -h); g.fillStyle = '#ffe39a'; g.fillRect(-w * .3, -h * .6, .4, .45); }
  if (k === 'shell') for (let i = 0; i < 4; i++) poly(g, '#7f9a86', -w / 2 + i * .95, -h - .01, -w / 2 + i * .95 + .4, -h + .5, -w / 2 + i * .95 + .8, -h - .01);
}; }
export function drawProp(g, p) {
  const v = p.v ?? Math.floor(hash(Math.floor(p.x), Math.floor(p.y), 60) * 3), [w, h] = SIZE[p.k] || [1.6, 1.5];
  const c = sprite(p.k + v, w, h, g => PROPS[p.k](g, v)), y = p.k === 'house' || p.big ? p.y : p.y + .25;
  g.drawImage(c, p.x - w / 2, y - h + .5, w, h);
}

// The bridge in Tuskwood. Every player sees their own ending: state is null, 'open', 'linn' or 'seed'.
export function drawBridge(g, x, y, state, t) {
  g.save(); g.translate(x, y);
  const plank = (px, py, r) => { g.save(); g.translate(px, py); g.rotate(r); g.fillStyle = '#6a4e36'; g.fillRect(-.65, -.1, 1.3, .22); g.fillStyle = '#94714c'; g.fillRect(-.65, -.1, 1.3, .1); g.restore(); };
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) plank(s * (1.7 - i * .1), -.35 + i * .3, s * .08);
  if (state === 'seed') { for (let i = 0; i < 5; i++) plank(-1.2 + i * .6, -.12, Math.PI / 2 + (i % 2 - .5) * .1); line(g, '#c9a873', .05, -1.8, -.8, 0, -.6, 1.8, -.8); }
  else { plank(-.95, 0, .5); plank(1, .05, -.55); line(g, '#4a3626', .1, -1.7, -.9, -1, -.5); line(g, '#4a3626', .1, 1.7, -.9, 1.1, -.6); }
  if (state === 'open') {
    g.save(); g.translate(.1, .1); g.rotate(.45 + Math.sin(t * 2) * .03);
    g.fillStyle = '#7a5638'; g.fillRect(-.7, -.5, 1.4, .55); g.fillStyle = '#a57a50'; g.fillRect(-.7, -.5, 1.4, .16);
    for (const sx of [-.4, 0, .4]) el(g, sx, -.6, .22, .2, sx ? '#d9c7a0' : '#c7b185');
    g.strokeStyle = '#4a3626'; g.lineWidth = .1; g.beginPath(); g.arc(-.45, .15, .32, 0, TAU); g.stroke(); line(g, '#4a3626', .05, -.77, .15, -.13, .15); g.restore();
    drawHero(g, { cls: 'linn', x: -.75, y: .55 + Math.sin(t * 2) * .04, face: -1 }, t);
  }
  g.restore();
}
export function glow(g, x, y, r, a) { const c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, `rgba(255,205,120,${a})`); c.addColorStop(1, 'rgba(255,205,120,0)'); g.fillStyle = c; g.fillRect(x - r, y - r, r * 2, r * 2); }
export const drop = (g, x, y, s) => el(g, x, y, .13 * s, .07 * s, '#5fb3ad');

// ---- characters ----
const CLOAK = { linn: '#5a7a78', warrior: '#b5413a', ranger: '#4f7d3a', mage: '#3d63a8', elder: '#6d4b86', trader: '#c08a35' };
export function drawHero(g, o, t) {
  const cls = o.cls, col = COSMETICS[o.look?.cloak]?.color || o.dye || CLOAK[cls] || '#6fc9bb';
  g.save(); g.translate(o.x, o.y);
  if (o.look?.aura) for (let i = 0; i < 7; i++) {
    const c = COSMETICS[o.look.aura].color, k = (t * .5 + i / 7) % 1, a = i * 2.4 + t;
    g.globalAlpha = 1 - k;
    if (o.look.aura === 'leaves') el(g, Math.cos(a) * .6, -1.5 + k * 1.5, .1, .05, c); else el(g, Math.cos(a) * .45, .1 - k * 1.2, .08 * (1.2 - k), .1 * (1.2 - k), i % 2 ? '#ffc65a' : c);
    g.globalAlpha = 1;
  }
  if (o.look?.pet) {
    const px = -(o.face || 1) * .85, b = Math.sin(t * 4) * .06;
    if (o.look.pet === 'wisp') { el(g, px, -.8 + b * 2, .3, .3, '#a8f0d844'); el(g, px, -.8 + b * 2, .15, .17, '#d8fff0'); el(g, px - .05, -.82 + b * 2, .025, .04, '#164e58'); el(g, px + .05, -.82 + b * 2, .025, .04, '#164e58'); }
    else { g.save(); g.translate(px, .05); g.scale(o.face || 1, 1); shade(g, 0, .05, .35); line(g, '#e2683a', .16, -.25, -.2, -.5, -.35 + b); el(g, -.52, -.38 + b, .07, .07, '#fff4e2'); el(g, 0, -.2, .3, .16, '#e2683a'); el(g, .28, -.36, .16, .14, '#e2683a'); poly(g, '#e2683a', .16, -.42, .18, -.62, .28, -.46); poly(g, '#a5431f', .28, -.46, .38, -.62, .4, -.42); el(g, .4, -.32, .08, .05, '#fff4e2'); el(g, .32, -.39, .025, .03, '#222'); g.restore(); }
  }
  shade(g, .05, .03, .38);
  if (o.dead) { g.rotate(1.45); g.globalAlpha = .75; }
  g.scale(o.face || 1, 1);
  const w = o.moving ? Math.sin(t * 13) : 0, bob = o.moving ? Math.abs(w) * .06 : Math.sin(t * 2.4) * .015;
  line(g, '#4a3428', .13, -.1, -.25, -.1 + w * .1, -.02); line(g, '#4a3428', .13, .1, -.25, .1 - w * .1, -.02);
  g.translate(0, -bob);
  const robe = cls === 'mage' || cls === 'elder';
  g.fillStyle = col; g.beginPath(); g.moveTo(-.16, -.85); g.quadraticCurveTo(-.48, -.5, -.42 - w * .05, robe ? -.02 : -.12); g.quadraticCurveTo(0, .06, .3, robe ? -.02 : -.14); g.quadraticCurveTo(.34, -.5, .16, -.85); g.fill();
  g.fillStyle = '#00000026'; g.beginPath(); g.moveTo(.02, -.85); g.quadraticCurveTo(.1, -.4, .02, 0); g.lineTo(.3, -.08); g.quadraticCurveTo(.34, -.5, .16, -.85); g.fill();
  const body = { warrior: '#9fb0b6', ranger: '#8a6a45', mage: '#e8dfc8', elder: '#e8dfc8', trader: '#f3efdf', linn: '#d9c7a0' }[cls] || '#a8f0e0';
  g.fillStyle = body; g.beginPath(); g.roundRect(-.12, -.8, .34, .55, .1); g.fill(); g.fillStyle = '#4a3428'; g.fillRect(-.12, -.44, .34, .08);
  el(g, .04, -1.04, .25, .25, '#eec39a'); el(g, .12, -1.03, .028, .045, '#2b2320'); el(g, .22, -1.03, .022, .045, '#2b2320');
  if (cls === 'warrior') { g.fillStyle = '#9fb0b6'; g.beginPath(); g.arc(.02, -1.09, .29, Math.PI, 0); g.lineTo(.31, -1.02); g.lineTo(-.27, -.9); g.fill(); el(g, -.08, -1.25, .1, .06, '#dbe6e6'); poly(g, col, -.1, -1.36, -.4, -1.5, -.25, -1.2, 0, -1.33); }
  else if (cls === 'ranger') { g.fillStyle = col; g.beginPath(); g.moveTo(.3, -1.14); g.quadraticCurveTo(.1, -1.42, -.18, -1.3); g.quadraticCurveTo(-.42, -1.1, -.24, -.8); g.quadraticCurveTo(-.12, -1.1, .3, -1.14); g.fill(); }
  else if (cls === 'mage') { el(g, .02, -1.2, .46, .1, col); poly(g, col, -.24, -1.2, -.16, -1.55, -.36, -1.85, .06, -1.65, .28, -1.2); line(g, '#f2c230', .05, -.24, -1.24, .27, -1.24); }
  else if (cls === 'elder') { el(g, -.06, -1.16, .26, .18, '#eee9dc'); g.fillStyle = '#eee9dc'; g.beginPath(); g.arc(-.22, -1.0, .13, 0, TAU); g.fill(); el(g, .15, -1.03, .028, .045, '#2b2320'); }
  else if (cls === 'linn') { el(g, -.06, -1.16, .28, .2, '#7a4a2a'); el(g, -.26, -.95, .1, .2, '#7a4a2a'); if (o.hurt) line(g, '#fff4e2', .1, -.05, -.75, .2, -.5, .12, -.8); }
  else { el(g, 0, -1.23, .27, .12, '#7a3b2c'); el(g, .16, -.92, .13, .07, '#6a4030'); }
  const hit = Math.max(0, (o.swing || 0)); // 1 -> 0 after an attack
  g.save(); g.translate(.3, -.55); el(g, 0, 0, .08, .08, '#eec39a');
  if (cls === 'warrior') { g.rotate(-.3 + hit * 1.9); poly(g, '#e4eeee', -.05, -.1, -.05, -.75, 0, -.88, .05, -.75, .05, -.1); line(g, '#8a5a2c', .08, -.14, -.1, .14, -.1); }
  if (cls === 'ranger') { g.strokeStyle = '#7a4c28'; g.lineWidth = .07; g.beginPath(); g.arc(-.1, 0, .42, -1.2, 1.2); g.stroke(); line(g, '#f3efdf', .02, .05, -.39, -.02 - hit * .15, 0, .05, .39); }
  if (cls === 'mage' || cls === 'elder') { g.rotate(hit * .5); line(g, '#7a4c28', .07, 0, .5, 0, -.75); el(g, 0, -.85, .22, .22, cls === 'mage' ? '#ff9a5a55' : '#a8f0d855'); el(g, 0, -.85, .12, .12, cls === 'mage' ? '#ffb35c' : '#a8f0d8'); }
  g.restore();
  if (cls === 'warrior') { el(g, -.24, -.5, .2, .24, '#6a4632'); el(g, -.24, -.5, .15, .19, col); el(g, -.24, -.5, .05, .06, '#f2c230'); }
  g.restore();
}

export function drawMob(g, m, t) {
  g.save(); g.translate(m.x, m.y); g.scale(m.face, 1); if (m.elite) g.scale(1.35, 1.35);
  const w = Math.sin(t * (m.moving ? 11 : 2.6) + m.seed), k = m.moving ? w : 0; MOB[m.kind](g, w, k, m.swing || 0, t);
  if (m.slow) { g.globalAlpha = .4; el(g, 0, -.3, .55, .5, '#bfeaff'); }
  g.restore();
}
const MOB = {
  crab(g, w, k, a) { shade(g, 0, .04, .65); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) line(g, '#2f5560', .07, s * .3, -.25, s * (.6 + i * .06), -.42 + k * .06 * (i % 2 ? 1 : -1), s * (.7 + i * .08), .02); el(g, 0, -.35, .5, .28, '#4f7f86'); el(g, -.08, -.45, .3, .1, '#7fb0b2'); for (const s of [-1, 1]) { el(g, s * .55 + a * .15, -.5, .19, .15, '#4f7f86'); poly(g, '#d8b48a', s * .55, -.55, s * .8, -.75, s * .72, -.48); el(g, s * .12, -.62, .055, .06, '#123'); } },
  spider(g, w, k, a) { shade(g, 0, .04, .7); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) line(g, '#23242f', .06, s * .1, -.5, s * (.45 + i * .1), -.95 + k * .07 * (i % 2 ? 1 : -1), s * (.6 + i * .13), .02); el(g, -.28, -.58, .34, .28, '#23242f'); for (let i = 0; i < 4; i++) poly(g, '#8fd0da', -.5 + i * .13, -.78, -.45 + i * .13, -1.15, -.38 + i * .13, -.78); el(g, .18 + a * .2, -.5, .2, .17, '#30323f'); for (let i = 0; i < 3; i++) el(g, .22 + a * .2 + i * .07, -.55 + (i % 2) * .06, .03, .03, '#ff6a4a'); },
  hull(g, w, k, a) { shade(g, 0, .15, 2); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) line(g, '#a5533a', .22, s * .7, -.8, s * (1.5 + i * .2), -1.5 + k * .1, s * (1.8 + i * .3), .05); g.fillStyle = '#6f5643'; g.beginPath(); g.moveTo(-2, -1.4); g.quadraticCurveTo(-1.6, -3.5, .4, -3.3); g.quadraticCurveTo(1.5, -2.8, 1.4, -1.3); g.fill(); for (let i = 0; i < 4; i++) line(g, '#8a6d54', .09, -1.7 + i * .8, -1.4, -1.2 + i * .65, -3.1); line(g, '#8a6d54', .16, -.4, -3, -.9, -4.6); poly(g, '#8d9a97', -.8, -4.4, .5, -3.9, -.5, -3.4); el(g, .7, -1, .85, .6, '#a5533a'); el(g, .8, -.8, .6, .3, '#e6c79a'); for (const s of [0, .5]) { line(g, '#6a3226', .09, .6 + s, -1.4, .65 + s, -1.9); el(g, .65 + s, -1.95, .12, .12, '#ffd15a'); el(g, .69 + s, -1.95, .05, .05, '#111'); } el(g, 1.7 + a * .4, -1.1, .5, .4, '#a5533a'); poly(g, '#e6c79a', 1.9 + a * .4, -1.4, 2.7 + a * .4, -1.5, 2 + a * .4, -1); },
  slime(g, w) { shade(g, .05, .03, .45); const s = .05 * w; g.fillStyle = '#3aa58e'; g.beginPath(); g.moveTo(-.42 - s, 0); g.bezierCurveTo(-.5, -.7 + s * 2, .5, -.7 + s * 2, .42 + s, 0); g.quadraticCurveTo(0, .12, -.42 - s, 0); g.fill(); el(g, -.12, -.36 + s, .16, .09, '#a5ecd0'); el(g, .1, -.22, .045, .07, '#123'); el(g, .27, -.22, .045, .07, '#123'); },
  boar(g, w, k, a) { shade(g, .05, .03, .6); g.translate(a * .25, 0); for (const [x, s] of [[-.3, 1], [-.12, -1], [.18, 1], [.34, -1]]) line(g, '#3e2a22', .11, x, -.2, x + k * s * .09, 0); el(g, 0, -.42, .55, .34, '#7a5240'); el(g, -.12, -.56, .36, .16, '#97694f'); for (let i = 0; i < 5; i++) poly(g, '#3e2a22', -.35 + i * .14, -.68, -.36 + i * .14, -.86, -.22 + i * .14, -.7); el(g, .45, -.38, .27, .23, '#8a5f4a'); el(g, .69, -.32, .1, .12, '#c98f78'); line(g, '#fff4e2', .06, .58, -.24, .74, -.3, .74, -.46); el(g, .48, -.46, .035, .04, '#1b1210'); poly(g, '#5a3a2d', .26, -.54, .3, -.76, .42, -.56); },
  wolf(g, w, k, a) { shade(g, .05, .03, .6); g.translate(a * .3, 0); line(g, '#4c5866', .17, -.45, -.5, -.78, -.42 + w * .08); for (const [x, s] of [[-.35, 1], [-.2, -1], [.2, 1], [.32, -1]]) line(g, '#4c5866', .1, x, -.35, x + k * s * .15, 0); el(g, 0, -.5, .5, .25, '#66758a'); el(g, -.05, -.6, .36, .12, '#8c9cb0'); el(g, .28, -.55, .24, .26, '#7c8b9f'); el(g, .48, -.72, .22, .19, '#66758a'); poly(g, '#66758a', .55, -.8, .86, -.66, .56, -.58); el(g, .85, -.67, .04, .04, '#111'); poly(g, '#4c5866', .32, -.82, .36, -1.08, .48, -.86); poly(g, '#66758a', .46, -.86, .54, -1.08, .6, -.82); el(g, .56, -.75, .03, .035, '#ffd64a'); },
  bones(g, w, k, a) { shade(g, .05, .03, .4); line(g, '#d9d6c0', .1, -.1, -.4, -.12 + k * .1, 0); line(g, '#d9d6c0', .1, .1, -.4, .12 - k * .1, 0); g.fillStyle = '#2f6a6a'; g.beginPath(); g.roundRect(-.24, -.92, .46, .56, .1); g.fill(); for (let i = 0; i < 3; i++) line(g, '#d9d6c0', .05, -.14, -.82 + i * .13, .14, -.82 + i * .13); el(g, .02, -1.12, .22, .23, '#e9e6d2'); el(g, .06, -1.12, .055, .065, '#123'); el(g, .19, -1.12, .045, .065, '#123'); el(g, .07, -1.12, .022, .022, '#6ff0d0'); el(g, .2, -1.12, .02, .02, '#6ff0d0'); line(g, '#123', .025, .04, -.97, .2, -.97); g.fillStyle = '#5d7f7a'; g.beginPath(); g.arc(0, -1.18, .26, Math.PI, 0); g.fill(); g.save(); g.translate(.3, -.65); g.rotate(-.2 + a * 1.8); line(g, '#7fa39b', .09, 0, 0, 0, -.7); line(g, '#4a3428', .07, -.12, -.06, .12, -.06); g.restore(); el(g, -.26, -.62, .2, .25, '#5d7f7a'); el(g, -.26, -.62, .1, .13, '#8fb0a2'); },
  imp(g, w, k, a) { shade(g, 0, .05, .35); g.translate(0, -.25 + w * .06); const f = w * .15; poly(g, '#7a1f24', -.1, -.55, -.75, -.95 + f, -.6, -.4 + f); poly(g, '#9c2a2a', .05, -.55, .62, -.98 + f, .55, -.45 + f); line(g, '#d2432f', .07, -.15, -.1, -.45, .05, -.55, -.12); el(g, 0, -.35, .25, .3, '#d2432f'); el(g, -.06, -.42, .13, .16, '#f0704a'); el(g, .06, -.75, .24, .21, '#d2432f'); poly(g, '#ffe39a', -.1, -.9, -.2, -1.2, .02, -.95); poly(g, '#ffe39a', .14, -.94, .3, -1.2, .26, -.88); el(g, .12, -.77, .045, .055, '#ffe95a'); el(g, .25, -.77, .04, .055, '#ffe95a'); line(g, '#3a0d10', .035, .06, -.64, .24, -.65); el(g, .36, -.4, .13 + a * .1, .13 + a * .1, '#ffb35c'); el(g, .36, -.4, .07, .07, '#fff1c0'); },
  dragon(g, w, k, a, t) {
    shade(g, 0, .15, 2.1); const f = Math.sin(t * 2.2) * .3;
    const wing = (x, c1, c2, s) => { g.fillStyle = c1; g.beginPath(); g.moveTo(x, -1.6); g.quadraticCurveTo(x - 1.4 * s, -4 - f, x - 3 * s, -3.1 - f); g.quadraticCurveTo(x - 2.4 * s, -2.4, x - 2.5 * s, -1.6 - f * .5); g.quadraticCurveTo(x - 1.8 * s, -2, x - 1.5 * s, -1.1); g.quadraticCurveTo(x - .8 * s, -1.6, x, -1); g.fill(); line(g, c2, .1, x, -1.6, x - 1.2 * s, -3.1 - f * .8, x - 3 * s, -3.1 - f); };
    wing(.3, '#7a1f24', '#4a1218', -.75);
    line(g, '#5a1a22', .45, -1.1, -.7, -2, -.35, -2.7, -.7 + f * .4); poly(g, '#ff7a45', -2.6, -.9 + f * .4, -3.2, -1 + f * .5, -2.7, -.45 + f * .4);
    for (const x of [-.8, .7]) { line(g, '#4a1218', .42, x, -.7, x + .1, 0); line(g, '#ffe39a', .1, x + .1, .06, x + .38, .08); }
    el(g, 0, -1.05, 1.35, .85, '#8c2630'); el(g, -.25, -1.35, .95, .42, '#b53a3c'); el(g, .25, -.62, .9, .36, '#e59a5c');
    line(g, '#8c2630', .62, .9, -1.4, 1.35, -2.1, 1.7 + a * .3, -2.5); line(g, '#b53a3c', .22, .75, -1.6, 1.2, -2.25, 1.6 + a * .3, -2.65);
    for (let i = 0; i < 6; i++) poly(g, '#ff7a45', -.9 + i * .32, -1.75, -.8 + i * .32, -2.15, -.6 + i * .32, -1.75);
    wing(-.3, '#a02c30', '#5a1a22', 1);
    g.translate(1.8 + a * .35, -2.6); el(g, 0, 0, .52, .4, '#b53a3c'); g.fillStyle = '#8c2630'; g.beginPath(); g.roundRect(.1, -.18, .9, .34, .14); g.fill(); g.save(); g.translate(.1, .14); g.rotate(.12 + a * .4); g.fillStyle = '#5a1a22'; g.beginPath(); g.roundRect(0, 0, .8, .18, .08); g.fill(); g.restore();
    poly(g, '#ffe39a', -.2, -.3, -.85, -.85, .02, -.38); poly(g, '#ffe39a', .1, -.32, -.3, -.98, .28, -.3); el(g, .15, -.1, .1, .1, '#ffe95a'); el(g, .18, -.1, .03, .09, '#111'); el(g, .9, -.08, .04, .04, '#2a0d10');
  },
};

export function mapImage(w) {
  const c = canvas(N, N), g = c.getContext('2d'), col = ['#1f7480', '#338f98', '#e3cf9a', '#7fa648', '#8f6f9c', '#7f9a86', '#6b4a4c', '#e6cf9f', '#efe9d8', '#3d3b48'];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { g.fillStyle = col[w.tile[y * N + x]]; g.fillRect(x, y, 1, 1); }
  g.fillStyle = '#a04a3a'; for (const p of w.props) if (p.k === 'house') g.fillRect(p.x - 2, p.y - 3, 4, 3); else if (p.big) { g.fillStyle = p.k === 'shell' ? '#5f7168' : p.k === 'hulk' ? '#8a6d54' : '#a04a3a'; g.fillRect(p.x - 2, p.y - p.big, 4, p.big); }
  return c;
}
