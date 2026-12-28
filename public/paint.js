// Paints the textures used by the 3D island, stroke by stroke, so nothing has to be downloaded.
import { hash } from './shared/world.js';
const TAU = Math.PI * 2;
export const canvas = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });
function rng(s) { let i = 0; return () => hash(++i, s, 77); }
// Draws the same mark on every wrapped copy, so the picture tiles without a seam.
const wrap = (g, S, x, y, r, f) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) if (x + ox > -r && x + ox < S + r && y + oy > -r && y + oy < S + r) { g.save(); g.translate(x + ox, y + oy); f(); g.restore(); } };
function strokes(g, S, r, n, cols, len, wid, ang, spread, alpha = .5) {
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = r() * S, y = r() * S, a = ang + (r() - .5) * spread, l = len * (.5 + r()), c = cols[Math.floor(r() * cols.length)], w = wid * (.5 + r()), b = (r() - .5) * l * .5;
    wrap(g, S, x, y, l + w, () => { g.globalAlpha = alpha * (.5 + r() * .5); g.strokeStyle = c; g.lineWidth = w; g.rotate(a); g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(0, b, l / 2, 0); g.stroke(); });
  }
  g.globalAlpha = 1;
}
function stones(g, S, r, cells, base, hi, lo, gap, round = .3) {
  const c = S / cells;
  for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) {
    const w = c * (.82 + r() * .14) - gap, h = c * (.8 + r() * .14) - gap, px = (x + .5 + (y % 2) * .5 + (r() - .5) * .1) * c, py = (y + .5 + (r() - .5) * .1) * c, col = base[Math.floor(r() * base.length)], a = (r() - .5) * .14;
    wrap(g, S, px, py, c, () => {
      g.rotate(a); const box = (i, dx = 0, dy = 0) => { g.beginPath(); g.roundRect(-w / 2 + i + dx, -h / 2 + i + dy, w - i * 2, h - i * 2, c * round); };
      g.fillStyle = lo; box(0, 2, 3); g.fill(); g.fillStyle = col; box(0); g.fill();
      g.save(); box(0); g.clip(); g.globalAlpha = .5; g.fillStyle = hi; g.beginPath(); g.ellipse(-w * .18, -h * .24, w * .42, h * .28, -.3, 0, TAU); g.fill();
      for (let i = 0; i < 9; i++) { g.globalAlpha = .22; g.strokeStyle = r() < .5 ? hi : lo; g.lineWidth = 1 + r() * 3; const X = (r() - .5) * w, Y = (r() - .5) * h; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + (r() - .3) * w * .5, Y + (r() - .5) * h * .3); g.stroke(); }
      g.restore();
    });
  }
}
const S = 512;
const GROUND = {
  grass(g, r) { g.fillStyle = '#5e6239'; g.fillRect(0, 0, S, S); strokes(g, S, r, 700, ['#4a5433', '#6f6c3e', '#565f38', '#80713f', '#4b5a40'], 80, 30, .4, 3, .32); strokes(g, S, r, 2600, ['#424c2c', '#7d7d46', '#958a50', '#57623a', '#a8935a'], 20, 3, -1.45, 1.1, .55); strokes(g, S, r, 150, ['#b4582a', '#c98a35', '#8f3f22', '#a86a2c'], 9, 6, 0, 6, .85); },
  heather(g, r) { g.fillStyle = '#6b6450'; g.fillRect(0, 0, S, S); strokes(g, S, r, 600, ['#5b5a43', '#7a6a62', '#66593f'], 60, 24, .3, 3, .35); strokes(g, S, r, 1500, ['#59603c', '#8a8258', '#4c4a38'], 18, 3, -1.4, 1.2, .6); strokes(g, S, r, 1100, ['#8d6288', '#a87aa2', '#74506f', '#c299b4'], 6, 5, 0, 6, .65); },
  ruin(g, r) { g.fillStyle = '#566a5c'; g.fillRect(0, 0, S, S); stones(g, S, r, 5, ['#76857a', '#6a7a70', '#839084', '#5f7168'], '#a4b0a0', '#33443e', 9, .12); strokes(g, S, r, 900, ['#4f6b45', '#66804e', '#3f5a42'], 24, 7, .2, 6, .4); strokes(g, S, r, 500, ['#7d9458', '#4a6440'], 13, 3, -1.4, 1, .6); },
  ash(g, r) { g.fillStyle = '#45383a'; g.fillRect(0, 0, S, S); strokes(g, S, r, 800, ['#382d31', '#564446', '#4a3b3d', '#64504c'], 70, 24, .2, 2, .35); strokes(g, S, r, 900, ['#2b2327', '#776058', '#5b4a48'], 16, 4, .4, 3, .5);
    for (let i = 0; i < 16; i++) { let x = r() * S, y = r() * S, a = r() * 6; for (let k = 0; k < 6; k++) { const l = 14 + r() * 16; wrap(g, S, x, y, 60, () => { g.rotate(a); for (const [c, w, o] of [['#231a1d', 9, .8], ['#c2491f', 3.4, .85], ['#ffb35c', 1.3, .9]]) { g.globalAlpha = o; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.lineTo(l, 0); g.stroke(); } }); x += Math.cos(a) * l; y += Math.sin(a) * l; a += (r() - .5) * 1.7; } } g.globalAlpha = 1; },
  sand(g, r) { g.fillStyle = '#c0a878'; g.fillRect(0, 0, S, S); strokes(g, S, r, 700, ['#b29a6a', '#cdb888', '#a88f62', '#d8c597'], 80, 16, .1, .7, .3); strokes(g, S, r, 500, ['#8f7a55', '#e2d3aa'], 5, 4, 0, 6, .5); },
  path(g, r) { g.fillStyle = '#8d7350'; g.fillRect(0, 0, S, S); strokes(g, S, r, 800, ['#7a6243', '#9c825b', '#846b49', '#ab9068'], 70, 20, .2, 1.6, .35); strokes(g, S, r, 500, ['#66512f', '#b9a077'], 16, 4, .2, 2, .4);
    for (let i = 0; i < 90; i++) { const x = r() * S, y = r() * S, w = 5 + r() * 11; wrap(g, S, x, y, 30, () => { g.rotate(r() * 3); g.globalAlpha = .9; g.fillStyle = '#5c4830'; g.beginPath(); g.ellipse(2, 3, w, w * .7, 0, 0, TAU); g.fill(); g.fillStyle = ['#a3937a', '#8f8471', '#b5a68a'][Math.floor(r() * 3)]; g.beginPath(); g.ellipse(0, 0, w, w * .7, 0, 0, TAU); g.fill(); g.globalAlpha = .5; g.fillStyle = '#d6cbb2'; g.beginPath(); g.ellipse(-w * .2, -w * .22, w * .5, w * .25, 0, 0, TAU); g.fill(); }); } g.globalAlpha = 1; },
  plaza(g, r) { g.fillStyle = '#5d5a50'; g.fillRect(0, 0, S, S); stones(g, S, r, 8, ['#8b8779', '#7d7a6e', '#979182', '#857f70', '#a0957f'], '#c4bba3', '#45423c', -4, .26); strokes(g, S, r, 260, ['#5f6b43', '#4c5a3b'], 10, 5, 0, 6, .4); },
  black(g, r) { g.fillStyle = '#33323d'; g.fillRect(0, 0, S, S); strokes(g, S, r, 700, ['#2a2933', '#403f4b', '#383642', '#4a4854'], 90, 14, .15, .6, .35); strokes(g, S, r, 700, ['#24232c', '#575564', '#6b6a78'], 6, 4, 0, 6, .5); strokes(g, S, r, 90, ['#9fd3da', '#c9e6e6'], 4, 3, 0, 6, .7); },
};
export const LAYERS = Object.keys(GROUND);
export function groundPixels() { // every ground layer, one after another
  const out = new Uint8Array(S * S * 4 * LAYERS.length);
  LAYERS.forEach((k, i) => { const c = canvas(S), g = c.getContext('2d', { willReadFrequently: true }); GROUND[k](g, rng(i + 1)); out.set(g.getImageData(0, 0, S, S).data, i * S * S * 4); });
  return { data: out, size: S };
}
export function leafCluster(cols, needle) { // one spray of leaves on a clear background
  const c = canvas(256), g = c.getContext('2d'), r = rng(needle ? 31 : 30);
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < (needle ? 90 : 46); i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 96, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, s = needle ? 20 + r() * 14 : 15 + r() * 11;
    g.save(); g.translate(x, y); g.rotate(needle ? 1.2 + (r() - .5) * 1.3 : r() * TAU); g.fillStyle = cols[Math.min(cols.length - 1, pass + Math.floor(r() * 1.6))];
    g.beginPath(); if (needle) g.ellipse(0, 0, s, 3.4, 0, 0, TAU); else { g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * .8, s, 0); g.quadraticCurveTo(0, s * .8, -s, 0); } g.fill(); g.restore();
  }
  return c;
}
export function tiled(kind) {
  const c = canvas(512), g = c.getContext('2d'), r = rng({ roof: 41, plaster: 42, wood: 43, stone: 44 }[kind]);
  if (kind === 'roof') { g.fillStyle = '#5a3f36'; g.fillRect(0, 0, 512, 512); for (let y = 0; y <= 12; y++) for (let x = -1; x < 11; x++) { const w = 50 + r() * 6, X = x * 51.2 + (y % 2) * 25.6, Y = y * 42.67 - 20; for (const ox of x < 1 ? [0, 512] : [0]) { g.fillStyle = '#2c2020'; g.fillRect(X + ox, Y + 6, w - 3, 48); g.fillStyle = ['#9a9088', '#b3a89c', '#857b74', '#a39488', '#c2b5a4'][Math.floor(r() * 5)]; g.beginPath(); g.roundRect(X + ox, Y, w - 4, 46, [0, 0, 9, 9]); g.fill(); g.globalAlpha = .3; g.fillStyle = '#fff'; g.fillRect(X + ox + 4, Y + 30, w - 14, 7); g.globalAlpha = 1; } } strokes(g, 512, r, 260, ['#6d6660', '#d6cabb', '#7d8a5a'], 26, 5, 1.57, .3, .3); }
  if (kind === 'plaster') { g.fillStyle = '#cdbd9b'; g.fillRect(0, 0, 512, 512); strokes(g, 512, r, 700, ['#b9a783', '#dccfae', '#c4b28d', '#a8946f'], 70, 18, .3, 6, .25); }
  if (kind === 'wood') { g.fillStyle = '#6b5039'; g.fillRect(0, 0, 512, 512); strokes(g, 512, r, 900, ['#523b29', '#7f6248', '#5f4630', '#8f7253'], 170, 7, 1.57, .06, .5); }
  if (kind === 'stone') { g.fillStyle = '#4a4d48'; g.fillRect(0, 0, 512, 512); stones(g, 512, r, 6, ['#8b9089', '#7b817b', '#9a9d92', '#878878'], '#bfc1b2', '#363a37', 8, .2); }
  return c;
}
export function dotTexture(soft = 1) { const c = canvas(64), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 31); r.addColorStop(0, '#fff'); r.addColorStop(.35 * soft, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; }
