// People and creatures for the 3D view. Every body is built from joints, so it can really run, swing and fall.
// An actor looks towards +z when its turn is 0. Heights are in tiles: a grown person is about 1.6.
import { crab, spider, hullbreaker } from './beasts.js';
import * as THREE from './lib/three.js';
import { COSMETICS, FORM, cleanForm } from './shared/rules.js';
import { part, merge } from './land.js';
import { dotTexture } from './paint.js';
const { Group, Mesh, Vector3 } = THREE, TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, mix = (a, b, k) => a + (b - a) * k;

export const SKIN = ['#f6d7bd', '#eec3a0', '#dba67c', '#c68a5e', '#a56b45', '#845237', '#63402c', '#472d21'];
export const TINT = ['#2a211f', '#5a3a26', '#8a5a30', '#c08a3e', '#e2c27a', '#a5401f', '#8d8f92', '#ece6da'];
export const DYES = [null, '#a5402c', '#c27a2c', '#6d7d35', '#2f6d6a', '#36557f', '#6b4a78', '#4b4a4c'];
const CLASS_DYE = { warrior: '#8f3a2c', ranger: '#5d7038', mage: '#33567f', elder: '#5f4776', trader: '#a9742c', linn: '#4f6f70', bones: '#2f5e5c' };

const rim = { value: new THREE.Color('#ffd9a0') }, rimK = { value: .4 };
export const RIM = { color: rim, power: rimK };
const base = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, side: THREE.DoubleSide });
export function skinMat(extra = {}) {
  const m = base.clone(); Object.assign(m, extra);
  m.onBeforeCompile = s => { s.uniforms.uRim = rim; s.uniforms.uRimK = rimK; s.fragmentShader = 'uniform vec3 uRim; uniform float uRimK;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'float rimF = pow(1. - clamp(abs(dot(normalize(vViewPosition), normal)), 0., 1.), 3.); outgoingLight += diffuseColor.rgb * uRim * rimF * uRimK * (.4 + max(0., normal.y));\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'actor'; return m;
}
let dot; export const glowSprite = (c, s, o = .9) => { dot ||= new THREE.CanvasTexture(dotTexture()); const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: o })); p.scale.setScalar(s); return p; };

export { part };
export const ball = (r, col, o = {}) => part(new THREE.SphereGeometry(r, 14, 10), col, { low: .78, y0: (o.at?.[1] || 0) - r, y1: (o.at?.[1] || 0) + r, ...o });
export const tube = (r0, r1, len, col, o = {}) => part(new THREE.CylinderGeometry(r0, r1, len, 10).translate(0, -len / 2, 0), col, { low: .75, y0: -len, y1: 0, ...o });
export const box = (w, h, d, col, o = {}) => part(new THREE.BoxGeometry(w, h, d), col, { low: .8, y0: (o.at?.[1] || 0) - h / 2, y1: (o.at?.[1] || 0) + h / 2, ...o });
const spun = (pts, col, o = {}) => part(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 16), col, { low: .68, y0: Math.min(...pts.map(p => p[1])), y1: Math.max(...pts.map(p => p[1])), ...o });
export const cone = (r, h, col, o = {}, n = 8) => part(new THREE.ConeGeometry(r, h, n), col, { low: 1, ...o });
export const noUv = l => { for (const g of l) g.deleteAttribute('uv'); return merge(l); };
const lighter = (c, k) => '#' + new THREE.Color(c).lerp(new THREE.Color('#fff4dc'), k).getHexString(), darker = (c, k) => '#' + new THREE.Color(c).multiplyScalar(1 - k).getHexString();

function hair(f, tint) {
  const c = tint, d = darker(tint, .25), l = '#' + new THREE.Color(tint).multiplyScalar(1.22).getHexString(), shell = (th, s = 1, col = c) => part(new THREE.SphereGeometry(.166 * s, 18, 12, 0, TAU, 0, th), col, { at: [0, .022, -.02], rot: [-.42, 0, 0], scale: [1, 1.06, 1.02], y0: -.08, y1: .2, low: .7 });
  const lock = (x, y, z, r, len, rx, rz, col = c, flat = .55) => part(new THREE.CapsuleGeometry(r, len, 4, 8).scale(1, 1, flat), col, { at: [x, y, z], rot: [rx, Math.atan2(x, z || .001) * .6, rz], low: 1 });
  const fringe = (dir, y = .118) => [-.095, -.055, -.012, .035, .08].map((x, i) => lock(x, y - abs(x + dir * .05) * .25, .128 - abs(x) * .32, .036, .065, .35, dir * (.55 + i * .08), i % 2 ? c : l));
  const sides = len => [-1, 1].flatMap(s => [lock(s * .15, .02 - len / 2, .035, .034, len, .05, s * .04, d), lock(s * .148, -.005 - len / 2, -.03, .042, len, 0, s * .03)]);
  return [[], () => [shell(1.62), ...fringe(1), ...sides(.05)],
    () => [shell(1.6, 1.02), ...[-.09, -.035, .025, .08].map((x, i) => lock(x, .172 - abs(x) * .2, .055, .048, .15, 1.2, .35, i % 2 ? l : c, .8)), ...sides(.03)],
    () => [shell(1.75, 1.04), ...fringe(-1), ...[-.13, -.085, -.03, .03, .085, .13].map((x, i) => lock(x, -.12, -.125 + abs(x) * .55, .056, .27, -.1, x * .35, i % 2 ? d : c, .7)), ...sides(.2)],
    () => [shell(1.62, 1.02), ...fringe(1, .125), ball(.078, c, { at: [0, .16, -.155] }), part(new THREE.TorusGeometry(.05, .022, 6, 12), l, { at: [0, .175, -.165], rot: [.7, 0, 0] }), part(new THREE.TorusGeometry(.05, .013, 5, 10), '#b5522f', { at: [0, .118, -.125], rot: [.8, 0, 0] })],
    () => [shell(1.7, .98, d), ...Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, k = i / 33, th = Math.sqrt(k) * 1.75, x = cos(a) * sin(th), y = cos(th), z = sin(a) * sin(th); return z > .55 && y < .45 ? null : ball(.05, i % 3 ? c : l, { at: [x * .165, .03 + y * .175, z * .165 - .02] }); }).filter(Boolean)],
    () => [shell(1.68, 1.03), ...fringe(-1), ...sides(.06), ...Array.from({ length: 7 }, (_, i) => ball(.05 - i * .004, i % 2 ? d : c, { at: [.135 - i * .004, -.07 - i * .055, -.055 + i * .022], scale: [1, .85, 1] })), ball(.024, '#c9a03c', { at: [.105, -.45, .09] })],
    () => [...sides(.05), ...[-.09, -.03, .03, .09].map(x => lock(x, -.05, -.13 + abs(x) * .4, .045, .07, 0, 0, d, .7))],
    () => [...sides(.18), ...[-.12, -.07, -.02, .02, .07, .12].map((x, i) => lock(x, -.13, -.125 + abs(x) * .5, .05, .22, -.1, x * .35, i % 2 ? d : c, .7))]][f.hair];
}
function beard(f, tint) {
  if (!f.beard) return []; const d = darker(tint, .15), out = [part(new THREE.SphereGeometry(.118, 16, 8, 0, TAU, 1.72, 1.2), d, { at: [0, -.045, .03], scale: [1.05, .95, 1], low: 1 }), ...[-1, 1].map(s => part(new THREE.CapsuleGeometry(.012, .045, 3, 6), d, { at: [s * .026, -.052, .146], rot: [0, 0, 1.57 - s * .3], low: 1 }))];
  if (f.beard > 1) out.push(part(new THREE.SphereGeometry(.078, 12, 10), tint, { at: [0, -.145, .082], scale: [1.05, 1.35, .75], low: 1 }));
  if (f.beard > 2) out.push(ball(.04, d, { at: [0, -.27, .085] }), ball(.032, tint, { at: [0, -.33, .08] }), ball(.018, '#c9a03c', { at: [0, -.37, .078] }));
  return out;
}

// What each kind of person wears, listed by the joint it hangs from.
// Gear tiers: 0 nothing worn, 1 Common, 2 Fine, 3 Rare, 4 Legendary. Townsfolk use the plain look.
export const METAL = ['#6d655b', '#7b8182', '#98a3a6', '#587ea6', '#cf9f3f'], TRIM = ['#5d4634', '#75624a', '#c49a45', '#dfe8ee', '#8e2f22'], GLOW = [null, '#cfd8c8', '#a8e86a', '#58b4ff', '#ffb03a'];
export function helm(tier, c) {
  const steel = METAL[tier], brass = TRIM[tier];
  return [part(new THREE.SphereGeometry(.186, 16, 9, 0, TAU, 0, 1.5), steel, { at: [0, .03, -.005], low: .7, y0: 0, y1: .22 }), part(new THREE.TorusGeometry(.183, .018, 6, 18), brass, { at: [0, .045, -.005], rot: [1.57, 0, 0] }), box(.035, .14, .025, steel, { at: [0, .0, .178] }), ...[-1, 1].map(s => box(.03, .15, .12, steel, { at: [s * .165, -.04, .01], rot: [0, 0, s * .1] })), ...[0, 1, 2, 3, 4].map(i => part(new THREE.CapsuleGeometry(.03, .1, 3, 6), c, { at: [0, .235 - i * i * .009, .06 - i * .055], rot: [-.5 - i * .22, 0, 0], low: 1 }))];
}
function outfit(kind, dye, f, cloakCol, tier = 2) {
  const c = dye, d = darker(dye, .35), l = lighter(dye, .25), leather = '#6e4a30', dark = '#3f2d22', steel = METAL[tier], brass = TRIM[tier], cream = '#d9c9a5', b = [.88, 1, 1.16][f.build];
  const o = { torso: [], hips: [], head: [], upper: [], fore: [], thigh: [], shin: [] }, chest = (col, s = 1) => part(spun([[.1, 0], [.15, .02], [.142, .14], [.178, .32], [.165, .42], [.07, .5]], col), col, { scale: [b * s * 1.08, 1, b * s * .74], y0: 0, y1: .5, low: .62 });
  const belt = (col = dark) => [part(new THREE.CylinderGeometry(.158, .16, .07, 14), col, { at: [0, .03, 0], scale: [b * 1.08, 1, b * .8] }), box(.07, .07, .03, brass, { at: [0, .03, .13 * b] })];
  const boots = (col = dark) => { o.shin.push(tube(.075, .065, .33, col, { at: [0, -.02, 0] }), box(.12, .08, .21, darker(col, .15), { at: [0, -.335, .04] }), tube(.085, .08, .06, lighter(col, .15), { at: [0, -.01, 0] })); };
  const skirt = (len, r, col, n = 16) => part(new THREE.CylinderGeometry(.15, r, len, n, 3, true), col, { at: [0, .04 - len / 2, 0], scale: [b * 1.08, 1, b * .85], y0: -len, y1: .02, low: .55 });
  const spike = (x, y, z, h, rz, col = brass) => cone(.026, h, col, { at: [x, y, z], rot: [0, 0, rz] }, 6);
  if (kind === 'warrior') {
    const plate = (k, y, h, th = 1.75) => part(new THREE.SphereGeometry(.2, 20, 14, 0, TAU, 0, th), steel, { at: [0, y, .012], scale: [b * k, h, b * k * .835], low: .7, y0: .05, y1: .45 }), pad = (r, y, th = 1.6) => part(new THREE.SphereGeometry(r, 14, 8, 0, TAU, 0, th), tier ? steel : leather, { at: [0, y, 0], scale: [1.05, .95, 1.1], low: .7, y0: y - .1, y1: y + .1 });
    o.torso.push(chest(c), ...belt()); o.hips.push(skirt(.34, .22, c));
    o.upper.push(tube(.066, .056, .25, d), pad(tier ? [0, .1, .115, .13, .14][tier] : .088, -.02)); o.thigh.push(tube(.085, .07, .36, d)); boots('#59483c');
    o.fore.push(tube(.062, .052, .2, tier > 1 ? steel : leather));
    if (!tier) o.torso.push(chest('#7a5a3c', 1.04), ...[-1, 0, 1].map(i => box(.012, .3, .02, dark, { at: [i * .07, .26, .145 * b - abs(i) * .012] }))); // a quilted jack
    if (tier === 1) o.torso.push(chest('#6e5138', 1.03), plate(.98, .27, .85, 1.45));
    if (tier > 1) {
      o.torso.push(plate(1.03, .25, 1.05), part(new THREE.TorusGeometry(.09, .03, 6, 14), steel, { at: [0, .46, 0], rot: [1.57, 0, 0] }), box(.04, .19, .02, brass, { at: [0, .3, .168 * b], rot: [-.12, 0, 0] }));
      o.hips.push(...(tier > 2 ? [-2, -1, 0, 1, 2] : [-1, 0, 1]).map(i => box(.1, tier > 2 ? .24 : .2, .03, steel, { at: [i * .105, -.1, .155 * b - abs(i) * abs(i) * .025], rot: [-.14, i * .4, 0] })));
      o.upper.push(part(new THREE.TorusGeometry([0, 0, .105, .12, .13][tier], .014, 5, 16), brass, { at: [0, -.04, 0], rot: [1.57, 0, 0] })); o.fore.push(part(new THREE.TorusGeometry(.055, .012, 5, 10), brass, { at: [0, -.03, 0], rot: [1.57, 0, 0] }));
      o.shin.push(box(.09, .2, .04, steel, { at: [0, -.13, .06] }), ball(.055, steel, { at: [0, 0, .04] }));
    }
    if (tier > 2) { // layered shoulders, a high collar and a ridged breastplate
      o.upper.push(pad(.112, -.075, 1.5), part(new THREE.TorusGeometry(.112, .01, 5, 16), brass, { at: [0, -.085, 0], rot: [1.57, 0, 0] }));
      o.torso.push(part(new THREE.CylinderGeometry(.135, .1, .1, 16, 1, true, .9, TAU - 1.8), steel, { at: [0, .5, -.01], rot: [-.12, 0, 0], scale: [b, 1, .95] }), ...[-1, 1].flatMap(s => [0, 1].map(i => box(.1, .012, .012, brass, { at: [s * .07 * b, .33 - i * .07, .166 * b - i * .006], rot: [0, 0, s * .45] }))));
      o.fore.push(box(.03, .2, .05, brass, { at: [0, -.1, -.05] })); o.shin.push(spike(0, .05, .085, .1, 0));
    }
    if (tier > 3) { o.upper.push(spike(0, .15, 0, .17, 0), spike(0, .12, .07, .12, 0), spike(0, .12, -.07, .12, 0)); o.torso.push(ball(.036, GLOW[4], { at: [0, .37, .172 * b], low: 1 })); }
    if (f.hat) o.head.push(...helm(tier, c));
  } else if (kind === 'ranger') {
    o.torso.push(chest(cream), chest(leather, 1.05), box(.035, .52, .02, dark, { at: [0, .26, .148 * b], rot: [0, 0, .55] }), ...belt(), part(new THREE.CylinderGeometry(.06, .05, .4, 8), leather, { at: [-.1, .3, -.17], rot: [.1, 0, -.35] }), ...[0, 1, 2, 3].map(i => box(.012, .14, .035, ['#e9dfc6', '#b5522f'][i % 2], { at: [-.185 + i * .018, .53 + (i % 2) * .02, -.19 + (i % 2) * .03], rot: [.1, 0, -.35] })));
    o.torso.push(part(new THREE.TorusGeometry(.12, .055, 7, 14), c, { at: [0, .43, -.01], rot: [1.45, 0, 0], scale: [b, 1, .95], low: .8 }));
    const hide = ['', '#7a5233', '#86603a', '#35596a', '#4a1f1d'][tier]; // tougher hides, then scales
    if (tier) o.torso.push(chest(hide, 1.08), ...(tier > 1 ? [0, 1, 2].map(i => part(new THREE.TorusGeometry(.158 + i * .008, .012, 5, 20), tier > 2 ? steel : dark, { at: [0, .16 + i * .075, 0], rot: [1.57, 0, 0], scale: [b * 1.08, b * .78, 1] })) : []));
    if (tier > 1) o.upper.push(part(new THREE.SphereGeometry([0, 0, .095, .108, .115][tier], 12, 7, 0, TAU, 0, 1.55), tier > 2 ? steel : hide, { at: [0, -.015, 0], scale: [1, .9, 1.1], low: .75 }));
    if (tier > 2) { o.upper.push(part(new THREE.SphereGeometry(.09, 12, 7, 0, TAU, 0, 1.5), hide, { at: [0, -.07, 0], low: .75 })); o.fore.push(tube(.06, .053, .16, steel, { at: [0, -.02, 0] })); o.shin.push(box(.085, .2, .035, steel, { at: [0, -.13, .06] })); }
    if (tier > 3) { o.upper.push(spike(0, .13, 0, .15, 0), spike(0, .1, -.06, .11, 0)); o.torso.push(ball(.03, GLOW[4], { at: [0, .4, .16 * b], low: 1 })); }
    o.hips.push(skirt(.27, .215, c), box(.1, .11, .06, leather, { at: [.17 * b, -.05, .04] })); o.upper.push(tube(.066, .056, .26, c), ball(.076, c, { at: [0, 0, 0] })); o.fore.push(tube(.056, .048, .21, leather), part(new THREE.TorusGeometry(.053, .01, 5, 10), dark, { at: [0, -.08, 0], rot: [1.57, 0, 0] })); o.thigh.push(tube(.083, .066, .36, '#5d5140')); boots(leather);
    if (f.hat) o.head.push(part(new THREE.SphereGeometry(.186, 20, 12, 2.62, TAU - 2.1, 0, 2.3), darker(c, .7), { at: [0, .012, -.03], scale: [1, 1.05, 1.03], low: 1 }), part(new THREE.SphereGeometry(.198, 20, 12, 2.6, TAU - 2.06, 0, 2.2), c, { at: [0, .012, -.03], scale: [1, 1.05, 1.05], low: .6, y0: -.18, y1: .2 }), cone(.11, .2, c, { at: [0, .1, -.19], rot: [-2, 0, 0], low: 1 }), part(new THREE.TorusGeometry(.172, .024, 7, 22, Math.PI * 1.3), l, { at: [0, .025, .068], rot: [-.22, 0, -.47], scale: [.96, 1.04, 1], low: 1 }));
  } else if (kind === 'mage' || kind === 'elder') {
    o.torso.push(chest(c), box(.09, .4, .02, cream, { at: [0, .22, .135 * b] }), ...belt(kind === 'mage' ? leather : dark), part(new THREE.TorusGeometry(.115, .045, 7, 14), l, { at: [0, .44, 0], rot: [1.5, 0, 0], scale: [b, .95, 1] }), part(new THREE.CapsuleGeometry(.035, .07, 3, 6), '#7a4a34', { at: [-.17 * b, -.02, .05] }));
    o.hips.push(skirt(.68, .31, c, 20), part(new THREE.TorusGeometry(.305, .018, 5, 22), l, { at: [0, -.63, 0], rot: [1.57, 0, 0], scale: [b * 1.08, b * .85, 1] }), box(.12, .6, .015, cream, { at: [0, -.29, .2 * b], rot: [-.17, 0, 0] })); o.upper.push(tube(.07, .068, .26, c), ball(.085, c, { at: [0, 0, 0] })); o.fore.push(tube(.066, .1, .19, c), part(new THREE.TorusGeometry(.095, .014, 5, 12), l, { at: [0, -.185, 0], rot: [1.57, 0, 0] })); o.thigh.push(tube(.07, .06, .36, d)); boots(leather);
    if (kind === 'mage') {
      if (tier > 1) o.torso.push(part(new THREE.SphereGeometry(.21, 18, 8, 0, TAU, 0, 1.25), tier > 2 ? darker(c, .35) : l, { at: [0, .3, 0], scale: [b * 1.12, .95, b * .88], low: .75, y0: .3, y1: .5 }), part(new THREE.TorusGeometry(.2, .012, 5, 24), brass, { at: [0, .365, 0], rot: [1.57, 0, 0], scale: [b * 1.12, b * .88, 1] }));
      if (tier > 2) { o.upper.push(part(new THREE.SphereGeometry(.108, 12, 7, 0, TAU, 0, 1.5), steel, { at: [0, .01, 0], scale: [1.05, .9, 1.1], low: .75 }), part(new THREE.TorusGeometry(.108, .012, 5, 16), brass, { at: [0, .005, 0], rot: [1.57, 0, 0] })); for (let i = 0; i < 4; i++) o.hips.push(box(.045, .045, .012, GLOW[tier], { at: [0, -.08 - i * .13, .18 * b + i * .022], rot: [-.17, 0, .785], low: 1 })); }
      if (tier > 3) o.upper.push(part(new THREE.IcosahedronGeometry(.042, 0), GLOW[4], { at: [0, .15, 0], scale: [.7, 1.7, .7], low: 1 }));
    }
    if (kind === 'mage' && f.hat) o.head.push(part(new THREE.CylinderGeometry(.33, .345, .022, 20), c, { at: [0, .1, -.01], rot: [-.08, 0, 0], low: 1 }), part(spun([[.182, .1], [.15, .2], [.1, .34], [.05, .46], [.012, .52]], c), c, { low: .75, y0: .1, y1: .5 }), part(new THREE.CapsuleGeometry(.03, .14, 3, 6), c, { at: [0, .54, -.07], rot: [-1.15, 0, 0], low: 1 }), part(new THREE.CylinderGeometry(.18, .186, .045, 18), brass, { at: [0, .135, 0] }));
  } else if (kind === 'bones') {
    const bone = '#cfc9ae';
    o.torso.push(part(new THREE.CylinderGeometry(.025, .03, .46, 6), bone, { at: [0, .22, -.03] }), ...[0, 1, 2, 3].map(i => part(new THREE.TorusGeometry(.13 - i * .012, .016, 5, 14), bone, { at: [0, .4 - i * .075, 0], rot: [1.5, 0, 0], scale: [1.1, .8, 1] })), part(new THREE.SphereGeometry(.17, 12, 8, 0, Math.PI, .4, 1.6), '#5c7069', { at: [0, .25, 0], scale: [1, 1, .9], rot: [0, 0, 0] }), box(.4, .05, .1, '#5c7069', { at: [0, .44, 0] }));
    o.hips.push(skirt(.42, .2, c), box(.2, .06, .12, bone, { at: [0, 0, 0] })); o.upper.push(tube(.026, .024, .26, bone), ball(.09, '#5c7069', { at: [0, .01, 0] })); o.fore.push(tube(.024, .02, .22, bone), ball(.035, bone, { at: [0, -.24, 0] })); o.thigh.push(tube(.032, .028, .36, bone)); o.shin.push(tube(.028, .024, .34, bone), box(.08, .05, .18, bone, { at: [0, -.35, .04] }));
    o.head.push(ball(.15, bone, { at: [0, .03, 0] }), box(.13, .09, .13, bone, { at: [0, -.09, .045] }), ...[-1, 1].flatMap(s => [ball(.04, '#14211f', { at: [s * .055, .02, .122] })]), box(.09, .012, .02, '#14211f', { at: [0, -.085, .108] }), part(new THREE.SphereGeometry(.175, 12, 7, 0, TAU, 0, 1.45), '#5c7069', { at: [0, .05, -.01] }), part(new THREE.TorusGeometry(.17, .014, 5, 16), '#7f9086', { at: [0, .065, -.01], rot: [1.57, 0, 0] }));
  } else { // townsfolk
    o.torso.push(chest(cream), chest(c, 1.04), ...belt(leather)); if (kind === 'trader') o.torso.push(box(.22, .36, .02, '#e4d8bd', { at: [0, .2, .142 * b] }));
    o.hips.push(skirt(kind === 'linn' ? .52 : .3, kind === 'linn' ? .27 : .22, c)); if (kind === 'trader') o.hips.push(box(.24, .34, .02, '#e4d8bd', { at: [0, -.15, .16 * b], rot: [-.12, 0, 0] }), box(.1, .12, .07, leather, { at: [.18 * b, -.05, .03] }));
    o.upper.push(tube(.066, .056, .26, cream), ball(.074, cream, { at: [0, 0, 0] })); o.fore.push(tube(.056, .05, .12, cream)); o.thigh.push(tube(.08, .066, .36, '#5d5140')); boots(leather);
    if (kind === 'linn') o.torso.push(part(new THREE.TorusGeometry(.12, .045, 7, 14), '#b5522f', { at: [0, .44, 0], rot: [1.45, 0, 0], scale: [b, 1, 1] }));
    if (kind === 'trader') o.head.push(part(new THREE.CylinderGeometry(.18, .2, .1, 14), '#7a3b2c', { at: [0, .15, -.01], rot: [-.1, 0, .06] }));
  }
  if (kind !== 'bones') { o.fore.push(ball(.05, SKIN[f.skin], { at: [0, -.245, 0], low: .9 })); if (kind === 'warrior') o.fore.push(ball(.056, leather, { at: [0, -.24, 0] })); }
  return o;
}
function skull() { // one smooth shape: round above, narrowing to a chin
  const g = new THREE.SphereGeometry(.15, 26, 20), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const k = Math.max(0, -a.getY(i) / .15), z = a.getZ(i); a.setXYZ(i, a.getX(i) * (.97 - k * k * .16), a.getY(i) * (1.05 + k * .06), z * .98 + k * .014); } g.computeVertexNormals(); return g;
}
function face(f, tint, kind) {
  const s = SKIN[f.skin], d = darker(s, .22), out = [part(skull(), s, { low: .88, y0: -.17, y1: .05 }), tube(.06, .068, .12, d, { at: [0, -.1, -.01] }), ball(.019, darker(s, .04), { at: [0, -.016, .15], scale: [.85, 1.25, 1] }), box(.042, .007, .01, darker(s, .45), { at: [0, -.07, .134] })];
  for (const x of [-1, 1]) out.push(part(new THREE.SphereGeometry(.021, 10, 8), '#efe7d8', { at: [x * .054, .018, .131], scale: [1.15, .85, .6], low: 1 }), part(new THREE.SphereGeometry(.0145, 8, 8), '#2a211d', { at: [x * .052, .018, .1405], scale: [1, 1.1, .5], low: 1 }), box(.046, .01, .014, darker(tint, .25), { at: [x * .054, .05, .14], rot: [0, x * .3, x * -.12] }), ball(.032, s, { at: [x * .146, 0, -.005], scale: [.5, 1, .8] }));
  return out;
}

export function weapon(kind, dye, g, tier = 2, armor = 2) {
  const grip = '#5a3a26', brass = TRIM[tier], len = [.54, .6, .66, .74, .82][tier], wide = [.045, .05, .055, .066, .08][tier], blade = ['#a39c90', '#c3cac7', '#dfe6e2', '#a9d2f5', '#ffe3a0'][tier], edge = ['#7d766b', '#99a19f', '#b2bfbc', '#5b93c8', '#e08a35'][tier], rimC = armor > 3 ? METAL[4] : ['#7a5a3c', '#7b8182', '#a9b2b0', '#dfe8ee'][armor], boss = armor > 2 ? GLOW[armor] : TRIM[Math.max(1, armor)], big = [.88, .94, 1, 1.1, 1.18][armor];
  if (kind === 'warrior' || kind === 'bones') { const rust = kind === 'bones'; return { r: noUv([part(new THREE.BoxGeometry(wide, len, .014), rust ? '#7f9088' : blade, { at: [0, .09 + len / 2, 0], low: .8, y0: .1, y1: .8 }), cone(wide * .62, .1, rust ? '#7f9088' : blade, { at: [0, .14 + len, 0], scale: [.82, 1, .22] }, 4), box(wide * .33, len * .9, .018, rust ? '#5c7069' : edge, { at: [0, .08 + len * .45, 0] }), box([.14, .17, .2, .24, .28][tier], .035, .04, brass, { at: [0, .09, 0] }), ...(tier > 2 && !rust ? [-1, 1].map(s => cone(.022, .09, brass, { at: [s * (tier > 3 ? .14 : .12), .125, 0] }, 6)) : []), ...(tier > 2 && !rust ? [ball(.026, GLOW[tier], { at: [0, .09, .02], low: 1 })] : []), box(.032, .15, .032, grip), ball(.028, brass, { at: [0, -.09, 0] })]),
    l: noUv([part(new THREE.SphereGeometry(.26 * big, 18, 6, 0, TAU, 0, .95), rust ? '#5c7069' : dye, { rot: [Math.PI / 2, 0, 0], scale: [1, .5, 1.12], at: [0, 0, -.05], low: 1 }), part(new THREE.TorusGeometry(.212 * big, .02, 6, 20), rust ? '#7f9086' : rimC, { at: [0, 0, .025], scale: [1, 1.12, 1] }), ball(.05, rust ? '#7f9086' : boss, { at: [0, 0, .085 + (big - 1) * .1] }), ...(rust || armor < 2 ? [] : [box(.03, .4, .012, rimC, { at: [0, 0, .072 + (big - 1) * .1] }), box(.34, .03, .012, rimC, { at: [0, 0, .068 + (big - 1) * .1] }), ...(armor > 2 ? [0, 1, 2, 3].map(i => cone(.03, .1, rimC, { at: [Math.cos(i * 1.571 + .785) * .235 * big, Math.sin(i * 1.571 + .785) * .26 * big, .02], rot: [0, 0, i * 1.571 - .785] }, 5)) : [])])]) }; }
  if (kind === 'ranger') { const c = new THREE.CatmullRomCurve3([[0, -.52, .12], [0, -.42, .02], [0, -.2, -.1], [0, 0, -.07], [0, .2, -.1], [0, .42, .02], [0, .52, .12]].map(p => new Vector3(p[0], p[1], -p[2]))); return { l: noUv([part(new THREE.TubeGeometry(c, 20, [.016, .018, .02, .024, .028][tier], 6), ['#7a5a3a', '#8a5a30', '#6b3f22', '#3f6c8c', '#7c2a1e'][tier], { low: 1 }), ...(tier > 2 ? [-1, 1].flatMap(s => [cone(.03, .14, METAL[tier], { at: [0, s * .3, .1], rot: [1.2 * s, 0, s > 0 ? 0 : 3.14] }, 5), ball(.028, GLOW[tier], { at: [0, s * .12, .1], low: 1 })]) : []), tube(.028, .028, .14, grip, { at: [0, .07, .07] }), ...[-1, 1].map(s => ball(.026, brass, { at: [0, s * .52, -.12] }))]), string: true }; }
  if (kind === 'mage' || kind === 'elder') { const c = kind === 'mage' ? ['#c9b48a', '#ffb45e', '#8fe07a', '#5cb8ff', '#ff7a3a'][tier] : '#9fe8cf', orb = glowSprite(c, .62, .8); orb.position.set(0, .86, 0); g.orb = orb; return { r: noUv([tube(.022, .026, 1.41, tier > 2 ? darker(METAL[tier], .35) : '#7a583a', { at: [0, .78, 0] }), ...(kind === 'mage' && tier > 1 ? [part(new THREE.TorusGeometry(.032, .012, 5, 12), brass, { at: [0, .7, 0], rot: [1.57, 0, 0] }), part(new THREE.TorusGeometry(.032, .012, 5, 12), brass, { at: [0, .1, 0], rot: [1.57, 0, 0] })] : []), ...[0, 1, 2].map(i => part(new THREE.TorusGeometry(kind === 'mage' && tier > 2 ? .13 : .1, .014, 5, 10, 2.4), tier > 2 ? METAL[tier] : '#7a583a', { at: [0, .82, 0], rot: [0, i * 2.09, -.4], low: 1 })), part(new THREE.IcosahedronGeometry(kind === 'mage' ? [.045, .055, .062, .076, .09][tier] : .062, 1), c, { at: [0, .86, 0], low: 1 })]), orb }; }
  return {};
}

export function cloak(col, b) {
  const W = 7, R = 8, g = new THREE.PlaneGeometry(1, 1, W - 1, R - 1), c = new THREE.Color(), C = [], long = .84;
  for (let j = 0; j < R; j++) for (let i = 0; i < W; i++) { const fold = .82 + .2 * abs(sin(i * 1.7)), k = (1 - j / R * .4) * fold; c.set(j === R - 1 ? lighter(col, .3) : col).multiplyScalar(k); C.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const m = new Mesh(g); let sway = 0, flare = 0;
  return { mesh: m, update(t, dt, speed, turn) {
    flare += (speed - flare) * Math.min(1, dt * 6); sway += (turn - sway) * Math.min(1, dt * 6); const p = g.attributes.position;
    for (let j = 0; j < R; j++) for (let i = 0; i < W; i++) {
      const v = j / (R - 1), u = i / (W - 1) - .5, w = mix(.19, .33, v) * b, a = u * mix(2.5, 1.7, v);
      p.setXYZ(j * W + i, sin(a) * w * 1.15 + sway * v * v * .35, .45 - v * long * (1 - flare * .16 * v), -cos(a) * w * .72 - .03 - flare * v ** 1.4 * .42 - (.02 + flare * .035) * v * sin(t * (4 + flare * 7) - v * 4 + i * .9));
    }
    p.needsUpdate = true; g.computeVertexNormals();
  } };
}

// `form` and `dye` make another islander out of the trader or Linn; `ghost` is someone from the drowned watch.
export function person(kind, { form, look = {}, armed = true, hurt = false, gear, dye: own, ghost = false } = {}) {
  const [wt, at, ct] = ['warrior', 'ranger', 'mage'].includes(kind) ? gear || [0, 0, 0] : [2, 2, 0];
  const f = cleanForm(form), dye = own || DYES[f.dye] && CLASS_DYE[kind] && ['warrior', 'ranger', 'mage'].includes(kind) ? DYES[f.dye] : CLASS_DYE[kind], cloakCol = COSMETICS[look.cloak]?.color || darker(dye, .12);
  if (kind === 'elder') Object.assign(f, { hair: 3, tint: 7, skin: 2, beard: 0 }); if (kind === 'trader') Object.assign(f, { hair: 1, tint: 1, beard: 2, build: 2, skin: 2 }); if (kind === 'linn') Object.assign(f, { hair: 6, tint: 1, build: 0, skin: 1, beard: 0 }); if (own) Object.assign(f, form);
  const root = new Group(), body = new Group(), mat = skinMat(), geos = [], b = [.88, 1, 1.16][f.build], J = {}, o = outfit(kind, dye, f, cloakCol, at), tint = TINT[f.tint];
  const joint = (n, parent, x, y, z, list) => { const g = J[n] = new Group(); g.position.set(x, y, z); parent.add(g); if (list?.length) { const geo = noUv(list.map(q => q.clone())), m = new Mesh(geo, mat); m.castShadow = m.receiveShadow = true; geos.push(geo); g.add(m); } return g; };
  root.add(body); const hips = joint('hips', body, 0, .74, 0, o.hips), torso = joint('torso', hips, 0, .02, 0, o.torso);
  const covered = f.hat && ['warrior', 'ranger', 'mage'].includes(kind), h = kind === 'bones' ? [] : [...face(f, tint, kind), ...beard(f, tint), ...(covered ? (['ranger'].includes(kind) || !f.hair ? [] : hair({ hair: 7 + (f.hair === 3 || f.hair === 6) }, tint)()) : f.hair ? hair(f, tint)() : [])];
  const head = joint('head', torso, 0, .65, .015, [...h, ...o.head]); head.scale.setScalar(1.12);
  for (const [s, n] of [[1, 'L'], [-1, 'R']]) { const u = joint('arm' + n, torso, s * .215 * b, .4, 0, o.upper); joint('fore' + n, u, 0, -.25, 0, o.fore); const t = joint('leg' + n, body, s * .088 * b, .74, 0, o.thigh); joint('shin' + n, t, 0, -.36, 0, o.shin); }
  const extra = {}, w = armed ? weapon(kind, dye, extra, wt, at) : {};
  const hold = (geo, j, set) => { if (!geo) return null; const m = new Mesh(geo, mat); m.castShadow = true; geos.push(geo); const g = new Group(); g.add(m); set(g); J[j].add(g); return g; };
  const right = hold(w.r, 'foreR', g => { g.position.set(0, -.25, .02); g.rotation.x = 1.35; if (w.orb) { g.add(w.orb); } }), left = hold(w.l, 'foreL', g => { g.position.set(kind === 'ranger' ? 0 : .06, -.2, .03); });
  let string; if (w.string) { string = new Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3)), new THREE.MeshBasicMaterial({ color: '#efe6d0', side: THREE.DoubleSide })); left.add(string); }
  const cape = kind === 'bones' || kind === 'trader' || kind === 'linn' ? null : cloak(cloakCol, b); if (cape) { cape.mesh.material = mat; cape.mesh.castShadow = true; geos.push(cape.mesh.geometry); torso.add(cape.mesh); }
  if (kind === 'bones') for (const s of [-1, 1]) { const e = glowSprite('#6ff0d0', .12); e.position.set(s * .055, .02, .15); head.add(e); }
  if (hurt) { const g = noUv([part(new THREE.TorusGeometry(.15, .02, 5, 14), '#efe6d0', { at: [.05, .28, .06], rot: [.2, .3, .6], scale: [1, 1.3, 1] })]); const m = new Mesh(g, mat); torso.add(m); geos.push(g); }
  if (ct) { const p = new Mesh(noUv([part(new THREE.IcosahedronGeometry(.026 + ct * .004, 0), GLOW[ct], { low: 1 })]), mat), z = kind === 'warrior' && at > 1 ? .185 : .165; p.position.set(0, .4, z * b); torso.add(p); geos.push(p.geometry); if (ct > 1) { const e = glowSprite(GLOW[ct], .16 + ct * .05, .55); e.position.set(0, .4, z * b + .03); torso.add(e); } }
  if (wt > 2 && right && !w.orb) { for (let i = 0; i < 4; i++) { const e = glowSprite(GLOW[wt], .26, .22); e.position.set(0, .2 + i * .17, 0); right.add(e); } }
  const robe = kind === 'mage' || kind === 'elder';
  if (ghost) { Object.assign(mat, { transparent: true, opacity: .62, depthWrite: true }); mat.color.set('#9fe6da'); const e = glowSprite('#7fe0d0', 2.2, .3); e.position.y = 1; root.add(e); }
  let phase = 0, run = 0, fall = 0, atk = 0, last = 0, flash = 0; const R = (j, x, y = 0, z = 0) => J[j].rotation.set(x, y, z);
  root.scale.setScalar([.98, 1, 1.03][f.build]);
  // s: { moving, swing (1 to 0 after a blow), dead, turn, fast, cast }
  const update = (t, dt, s) => {
    run += ((s.moving ? 1 : 0) - run) * Math.min(1, dt * 10); phase += dt * (s.fast ? 15 : 11.5) * (run > .05 ? 1 : 0); fall += ((s.dead ? 1 : 0) - fall) * Math.min(1, dt * 7);
    if ((s.swing || 0) > last + .3) atk = 1; last = s.swing || 0; atk = Math.max(0, atk - dt * 2.6); flash = Math.max(0, flash - dt * 5); if (s.hit) flash = 1; mat.emissive.setRGB(flash * .11 + (ghost ? .02 : 0), flash * .03 + (ghost ? .13 : 0), flash * .03 + (ghost ? .12 : 0));
    const p = sin(phase), q = cos(phase), br = sin(t * 1.9 + s.seed || 0), a = atk > 0 ? 1 - atk : 0, stride = robe ? .36 : .9; // a runs 0 to 1 through the blow
    body.position.y = abs(q) * .055 * run - fall * .42; body.rotation.set(-fall * 1.5, 0, 0); body.position.z = -fall * .3;
    R('hips', run * .1, p * .16 * run, 0); R('torso', run * .1 + br * .012, -p * .26 * run, 0); R('head', -run * .12 + br * .015 + fall * .3, p * .1 * run + (1 - run) * sin(t * .5 + (s.seed || 0)) * .22, 0);
    for (const [n, k] of [['L', 1], ['R', -1]]) { R('leg' + n, -p * k * stride * run, 0, k * .045); R('shin' + n, Math.max(0, q * k + .25) * 1.25 * run + .04, 0, 0); }
    let ar = p * .8 * run, al = -p * .8 * run, fr = -.45 - run * .7, fl = fr, zr = -.08, zl = .08, yr = 0, yl = 0;
    if (kind === 'warrior' || kind === 'bones') { fr = -.75 - run * .3; al = -.25 + al * .35; fl = -1.15; yl = .5; zl = .2; ar = ar * .5; }
    if (kind === 'ranger') { fl = -.35 - run * .4; }
    if (robe) { ar = -.35 + ar * .25; fr = -1.05; }
    if (hurt) { al = -.4; fl = -1.7; yl = -.6; }
    if (a > 0) { const wind = Math.min(1, a / .28), hit = Math.max(0, Math.min(1, (a - .28) / .2)), back = Math.max(0, (a - .6) / .4), ease = 1 - back;
      if (kind === 'warrior' || kind === 'bones') { ar = mix(mix(ar, -2.7, wind), .5, hit) * ease + ar * back; fr = mix(mix(fr, -1.3, wind), -.15, hit) * ease + fr * back; zr = mix(-.5, .35, hit) * ease - .13 * back; J.torso.rotation.y += mix(-.7 * wind, .75, hit) * ease; J.torso.rotation.x += hit * .28 * ease; }
      else if (kind === 'ranger') { al = mix(al, -1.5, wind * ease); fl = mix(fl, -.05, wind * ease); yl = 0; ar = mix(ar, -1.45, wind * ease); fr = mix(fr, mix(-2.1, -1.2, hit), wind * ease); zr = mix(zr, -.75, wind * ease); J.torso.rotation.y += -.75 * wind * ease; J.head.rotation.y += .7 * wind * ease; }
      else { ar = mix(mix(ar, -2.3, wind), -1.35, hit) * ease + ar * back; fr = mix(mix(fr, -.5, wind), -.1, hit) * ease + fr * back; al = mix(al, -1.3, wind * ease); J.torso.rotation.x += mix(-.15, .25, hit) * ease; }
    }
    if (fall > .01) { ar = mix(ar, -.6, fall); al = mix(al, -.4, fall); zr = mix(zr, -1.1, fall); zl = mix(zl, 1.1, fall); }
    R('armR', ar, yr, zr); R('foreR', fr, 0, 0); R('armL', al, yl, zl); R('foreL', fl, 0, 0);
    if (right && !w.orb) right.rotation.x = a > 0 && a < .75 ? 1.5 : 2.25 - run * .5; if (right && w.orb) { right.rotation.x = -(ar + fr) - run * .2 + (a > .28 && a < .8 ? .55 : 0); w.orb.material.opacity = .65 + sin(t * 3) * .12 + (a > 0 ? .3 : 0); w.orb.scale.setScalar(.55 + (a > 0 ? .5 * (1 - a) : 0)); }
    if (left && kind !== 'ranger') left.rotation.set(1.42, .15, 0); if (left && kind === 'ranger') { left.rotation.x = -(al + fl) + (a > 0 ? 0 : .25); const pull = kind === 'ranger' && a > 0 && a < .3 ? a / .3 * .28 : 0, z = .02, P = string.geometry.attributes.position, e = .006, y = .52, k = -.12 - pull; [0, y, -.12, e, y, -.12, 0, 0, k, 0, 0, k, e, -y, -.12, 0, -y, -.12].forEach((v, i) => { P.array[i] = v; }); P.needsUpdate = true; }
    cape?.update(t, dt, run * (s.fast ? 1.25 : 1) + (s.dash || 0), s.turn || 0);
  };
  return { group: root, update, height: 1.72 + (kind === 'mage' && f.hat ? .35 : 0), dispose() { geos.forEach(g => g.dispose()); mat.dispose(); string?.geometry.dispose(); }, mat };
}

// ---- pets ----
export function pet(kind) {
  if (kind === 'wisp') { const g = new Group(), a = glowSprite('#a8f0d8', .8, .75), b = glowSprite('#ffffff', .28, 1); g.add(a, b); return { group: g, update(t) { g.position.y = .85 + sin(t * 2.2) * .12; a.scale.setScalar(.75 + sin(t * 3) * .1); }, dispose() {} }; }
  const a = beast({ body: '#d9672f', belly: '#f4e3cc', dark: '#5a2f1e', len: .4, r: .115, leg: .2, head: .11, snout: .1, ear: .11, tail: 'brush', neck: .13 }); a.group.scale.setScalar(.95); return a;
}

// ---- four-legged creatures ----
function beast(o) {
  const root = new Group(), body = new Group(), mat = skinMat(), geos = [], J = {}, H = o.leg + o.r * .8;
  const joint = (n, parent, x, y, z, list) => { const g = J[n] = new Group(); g.position.set(x, y, z); parent.add(g); const geo = noUv(list), m = new Mesh(geo, mat); m.castShadow = m.receiveShadow = true; geos.push(geo); g.add(m); return g; };
  root.add(body); const L = o.len, r = o.r, up = { y0: -r, y1: r, low: .55 };
  const trunk = joint('trunk', body, 0, H, 0, [part(new THREE.SphereGeometry(r, 14, 10), o.body, { at: [0, .02, L * .3], scale: [1.05, 1.12, 1.25], ...up }), part(new THREE.SphereGeometry(r * .92, 14, 10), o.body, { at: [0, 0, -L * .34], scale: [1, 1, 1.2], ...up }), part(new THREE.CylinderGeometry(r * .9, r * .95, L * .75, 12), o.body, { rot: [Math.PI / 2, 0, 0], ...up }), ball(r * .8, o.belly, { at: [0, -r * .3, L * .1], scale: [.95, .8, 2], low: .8 }),
    ...(o.mane ? Array.from({ length: o.mane }, (_, i) => cone(r * .28, r * (1.1 - abs(i / o.mane - .4) * .7), i % 2 ? o.dark : lighter(o.dark, .12), { at: [(i % 3 - 1) * r * .22, r * 1.02, L * .62 - i * L * 1.15 / o.mane], rot: [-.9, 0, 0] }, 5)) : [])]);
  const neck = joint('neck', trunk, 0, r * .45, L * .52, [part(new THREE.CapsuleGeometry(r * .62, o.neck, 4, 10), o.body, { at: [0, o.neck * .35, o.neck * .35], rot: [.8, 0, 0], low: 1 }), ...(o.ruff ? [ball(r * .85, o.ruff, { at: [0, .02, .04], scale: [1.05, 1, .8] })] : [])]), h = o.head;
  const head = joint('head', neck, 0, o.neck * .85, o.neck * .8, [ball(h, o.body, { scale: [1, .95, 1.1] }), part(new THREE.CapsuleGeometry(h * .52, o.snout, 4, 10), o.muzzle || o.belly, { at: [0, -h * .25, h * .75 + o.snout * .3], rot: [1.5, 0, 0], low: 1 }), ball(h * (o.disc || .2), o.disc ? '#c98f78' : '#1d1614', { at: [0, -h * .18, h * 1.3 + o.snout * .8], scale: [1, .85, .5] }), ...[-1, 1].flatMap(s => [part(new THREE.SphereGeometry(h * .13, 8, 6), o.eye || '#1d1614', { at: [s * h * .48, h * .28, h * .82], low: 1 }), cone(o.ear * .42, o.ear * 1.3, o.body, { at: [s * h * .58, h * .95, -h * .1], rot: [-.15, 0, -s * .25], scale: [1, 1, .5] }, 6), box(h * .3, h * .08, h * .1, o.dark, { at: [s * h * .46, h * .46, h * .84], rot: [0, 0, -s * .35] }), ...(o.tusk ? [part(new THREE.TorusGeometry(h * .32, h * .075, 6, 10, 2.1), '#efe3c4', { at: [s * h * .5, -h * .2, h * 1.05 + o.snout * .3], rot: [0, s * 1.2, s > 0 ? -1.4 : -1.7 + Math.PI], low: 1 })] : [])])]);
  for (const [n, x, z] of [['a', 1, 1], ['b', -1, 1], ['c', 1, -1], ['d', -1, -1]]) { const t = joint(n, body, x * r * .62, H - r * .3, z * L * .42, [tube(r * .42, r * .26, o.leg * .62, o.body)]); const k = joint(n + '2', t, 0, -o.leg * .55, 0, [tube(r * .24, r * .17, o.leg * .5, o.dark), ball(r * .24, o.dark, { at: [0, -o.leg * .5, r * .1], scale: [1, .6, 1.3] })]); }
  const tail = joint('tail', trunk, 0, r * .4, -L * .72, o.tail === 'brush' ? [part(new THREE.CapsuleGeometry(r * .5, L * .45, 4, 8), o.body, { at: [0, -.02, -L * .32], rot: [1.3, 0, 0], low: 1 }), ball(r * .42, o.belly, { at: [0, -L * .1, -L * .66], scale: [1, 1, 1.4] })] : [tube(r * .12, r * .05, L * .4, o.dark, { rot: [.7, 0, 0] })]);
  let phase = 0, run = 0, atk = 0, last = 0, flash = 0;
  return { group: root, height: H + r + o.neck + h, mat, dispose() { geos.forEach(g => g.dispose()); mat.dispose(); }, update(t, dt, s) {
    run += ((s.moving ? 1 : 0) - run) * Math.min(1, dt * 9); phase += dt * 12 * (run > .05 ? 1 : 0); if ((s.swing || 0) > last + .3) atk = 1; last = s.swing || 0; atk = Math.max(0, atk - dt * 3); if (s.hit) flash = 1; flash = Math.max(0, flash - dt * 5); mat.emissive.setRGB(flash * .11 + (s.wind ? .22 + sin(t * 20) * .1 : 0), flash * .03 + (s.wind ? .04 : 0), flash * .03);
    const p = sin(phase), a = sin(atk * Math.PI), i = t * 2 + (s.seed || 0);
    body.position.set(0, abs(cos(phase)) * .05 * run, a * .28); body.rotation.x = -a * .18 + p * .05 * run; for (const [n, k, z] of [['a', 1, 0], ['b', -1, .4], ['c', -1, 0], ['d', 1, .4]]) { const q = sin(phase + (k > 0 ? 0 : Math.PI) + z); J[n].rotation.x = q * .75 * run; J[n + '2'].rotation.x = Math.max(0, -cos(phase + (k > 0 ? 0 : Math.PI) + z)) * .9 * run; }
    J.neck.rotation.x = (s.wind ? .5 : sin(i) * .05) + a * .3 + run * .15 + (s.dead ? .4 : 0); J.head.rotation.set(.1 + sin(i * .7) * .06 - a * .5, sin(i * .4) * .25 * (1 - run), 0); J.tail.rotation.set(run * .3 + sin(i) * .08, sin(i * 1.7) * .35, 0); trunk.scale.setScalar(1 + sin(i) * .012);
  } };
}

function slime() {
  const g = new Group(), mat = new THREE.MeshStandardMaterial({ color: '#4fae97', roughness: .12, transparent: true, opacity: .82, emissive: '#0d3a33' }), geo = new THREE.SphereGeometry(.42, 24, 16), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < -.05) { p.setY(i, -.05 + (y + .05) * .25); p.setX(i, p.getX(i) * 1.14); p.setZ(i, p.getZ(i) * 1.14); } } geo.computeVertexNormals();
  const m = new Mesh(geo, mat); m.position.y = .14; m.castShadow = true; const core = new Mesh(noUv([ball(.13, '#c6f2dc', { at: [.05, .2, -.05] }), ball(.05, '#e9e0c4', { at: [-.16, .16, -.08] }), ball(.035, '#b5522f', { at: [.18, .1, .05] })]), new THREE.MeshBasicMaterial({ vertexColors: true }));
  const eyes = new Mesh(noUv([-1, 1].flatMap(s => [ball(.05, '#0e2320', { at: [s * .13, .3, .335], scale: [.8, 1.2, .5], low: 1 }), ball(.016, '#ffffff', { at: [s * .13 + .012, .33, .36], low: 1 })])), new THREE.MeshBasicMaterial({ vertexColors: true })); g.add(core, m, eyes); let atk = 0, last = 0, flash = 0, hop = 0;
  return { group: g, height: .8, mat, dispose() { geo.dispose(); mat.dispose(); }, update(t, dt, s) { if ((s.swing || 0) > last + .3) atk = 1; last = s.swing || 0; atk = Math.max(0, atk - dt * 3); if (s.hit) flash = 1; flash = Math.max(0, flash - dt * 5); mat.emissive.setRGB(.05 + flash * .8, .22 + flash * .5, .2 + flash * .4); hop += dt * (s.moving ? 8 : 2.6); const k = sin(hop + (s.seed || 0)) * (s.moving ? .17 : .05), a = sin(atk * Math.PI); g.scale.set(1 - k * .6 - a * .1, 1 + k + a * .2, 1 - k * .6 + a * .35); g.position.y = s.moving ? Math.max(0, k) * .9 : 0; } };
}
const wing = (span, h, col, bone, n = 4) => { // a leathery wing in the x direction, ready to flap around its root
  const P = [], C = [], c = new THREE.Color(), tip = i => { const a = mix(.95, -.75, i / n), l = span * (1 - i * .09); return [cos(a) * l, sin(a) * l * h, -i * .04 * span]; }, tri = (...v) => v.forEach(([q, k]) => { P.push(...q); c.set(col).multiplyScalar(k); C.push(c.r, c.g, c.b); });
  for (let i = 0; i < n; i++) { const a = tip(i), b = tip(i + 1), m = [(a[0] + b[0]) * .455, (a[1] + b[1]) * .455, (a[2] + b[2]) * .5 - .05 * span]; tri([[0, 0, 0], .55], [a, 1], [m, .8]); tri([[0, 0, 0], .55], [m, .8], [b, 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
  return noUvSafe([g, ...Array.from({ length: n + 1 }, (_, i) => { const e = tip(i), v = new Vector3(...e), q = new THREE.Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), v.clone().normalize()), r = new THREE.Euler().setFromQuaternion(q); return part(new THREE.CylinderGeometry(span * .008, span * .02, v.length(), 5), bone, { at: v.multiplyScalar(.5).toArray(), rot: [r.x, r.y, r.z], low: 1 }); })]);
};
const noUvSafe = l => { for (const g of l) if (g.attributes.uv) g.deleteAttribute('uv'); return merge(l); };
function imp() {
  const root = new Group(), body = new Group(), mat = skinMat(), red = '#a8392a', J = {}, geos = []; root.add(body);
  const joint = (n, p, x, y, z, l) => { const g = J[n] = new Group(); g.position.set(x, y, z); p.add(g); const geo = noUvSafe(l), m = new Mesh(geo, mat); m.castShadow = true; geos.push(geo); g.add(m); return g; };
  joint('torso', body, 0, .62, 0, [ball(.17, red, { scale: [1, 1.15, .85] }), ball(.12, '#d9764a', { at: [0, -.02, .07], scale: [1, 1.1, .8] }), ...[0, 1, 2, 3, 4].map(i => part(new THREE.SphereGeometry(.035 - i * .004, 8, 6), red, { at: [0, -.15 - i * .035, -.1 - i * .07], low: 1 })), cone(.045, .1, '#ff9a4a', { at: [0, -.3, -.46], rot: [-1.9, 0, 0] }, 4)]);
  joint('head', J.torso, 0, .3, .03, [ball(.15, red, { scale: [1.05, .95, 1] }), ...[-1, 1].flatMap(s => [cone(.035, .2, '#e9d6a8', { at: [s * .1, .17, .02], rot: [-.35, 0, -s * .5] }, 7), cone(.045, .18, red, { at: [s * .2, .02, -.02], rot: [0, 0, -s * 1.4], scale: [1, 1, .4] }, 5), ball(.034, '#ffe27a', { at: [s * .06, .02, .128], scale: [1, .7, .6], low: 1 })]), box(.12, .014, .02, '#3a1512', { at: [0, -.06, .135] })]);
  for (const [n, s] of [['L', 1], ['R', -1]]) { joint('arm' + n, J.torso, s * .17, .08, .02, [tube(.035, .028, .22, red, {}), ball(.045, '#7a261c', { at: [0, -.24, 0] })]); joint('leg' + n, body, s * .08, .5, 0, [tube(.05, .03, .26, red), ball(.045, '#7a261c', { at: [0, -.28, .03], scale: [1, .6, 1.5] })]); const w = joint('wing' + n, J.torso, s * .06, .1, -.13, [wing(.55, 1, '#8a2a22', '#5a1a16')]); if (s < 0) w.rotation.y = Math.PI; }
  const fire = glowSprite('#ff8a3a', .5); fire.position.set(0, -.27, .04); J.armR.add(fire); let atk = 0, last = 0, flash = 0;
  return { group: root, height: 1.25, mat, dispose() { geos.forEach(g => g.dispose()); mat.dispose(); }, update(t, dt, s) { if ((s.swing || 0) > last + .3) atk = 1; last = s.swing || 0; atk = Math.max(0, atk - dt * 2.6); if (s.hit) flash = 1; flash = Math.max(0, flash - dt * 5); mat.emissive.setRGB(.06 + flash * .115, .01 + flash * .1, flash * .05); const i = t * 9 + (s.seed || 0), a = sin(atk * Math.PI), f = sin(i); body.position.y = .2 + sin(t * 2.6 + (s.seed || 0)) * .07; body.rotation.x = s.moving ? .35 : .05; J.wingL.rotation.z = f * .5; J.wingR.rotation.z = -f * .5; J.armR.rotation.x = -.7 - a * 1.7; J.armL.rotation.x = -.4 + sin(t * 2) * .1; J.legL.rotation.x = .3 + f * .05; J.legR.rotation.x = .15 - f * .05; J.head.rotation.y = sin(t * .8 + (s.seed || 0)) * .2; fire.scale.setScalar(.42 + sin(t * 17) * .06 + a * .5); } };
}
function dragon() {
  const root = new Group(), body = new Group(), mat = skinMat({ roughness: .55 }), J = {}, geos = [], red = '#7d2a26', dk = '#43191b', belly = '#c98a52', horn = '#e0cfa2'; root.add(body);
  const joint = (n, p, x, y, z, l) => { const g = J[n] = new Group(); g.position.set(x, y, z); p.add(g); const geo = noUvSafe(l), m = new Mesh(geo, mat); m.castShadow = m.receiveShadow = true; geos.push(geo); g.add(m); return g; };
  const spikes = (n, z0, z1, y, h) => Array.from({ length: n }, (_, i) => { const k = i / Math.max(1, n - 1); return cone(.09, h * (1 - abs(k - .4) * .6), horn, { at: [0, y - (k - .35) ** 2 * .5, mix(z0, z1, k)], rot: [-.5, 0, 0], scale: [.5, 1, 1.3] }, 5); }), o = { y0: -.8, y1: .8, low: .5, jit: .12 };
  joint('trunk', body, 0, 1.45, 0, [part(new THREE.SphereGeometry(.78, 18, 14), red, { at: [0, .05, .55], scale: [1, 1.05, 1.15], ...o }), part(new THREE.SphereGeometry(.7, 18, 14), red, { at: [0, -.02, -.6], scale: [1, 1, 1.25], ...o }), part(new THREE.CapsuleGeometry(.7, 1.1, 6, 18), red, { rot: [Math.PI / 2, 0, 0], at: [0, .02, 0], ...o }), ball(.66, belly, { at: [0, -.34, .1], scale: [.86, .74, 1.7], low: .7 }), ...spikes(7, 1.1, -1.3, .92, .42)]);
  let p = J.trunk; const N = 5; for (let i = 0; i < N; i++) p = joint('neck' + i, p, 0, i ? .27 : .35, i ? .24 : 1.15, [part(new THREE.CapsuleGeometry(.36 - i * .032, .34, 5, 14), red, { rot: [.75, 0, 0], at: [0, .13, .12], scale: [1, 1, 1], ...o, y0: -.4, y1: .4 }), ball(.31 - i * .03, belly, { at: [0, -.1, .1] }), cone(.07, .28, horn, { at: [0, .4, -.1], rot: [-.6, 0, 0], scale: [.5, 1, 1.2] }, 5)]);
  joint('head', p, 0, .26, .3, [part(new THREE.SphereGeometry(.34, 14, 10), red, { scale: [1.05, .85, 1.15], ...o, y0: -.3, y1: .3 }), part(new THREE.CapsuleGeometry(.21, .42, 5, 12), red, { at: [0, -.03, .5], rot: [1.62, 0, 0], scale: [1.05, 1, 1], low: 1 }), ...[-1, 1].flatMap(s => [cone(.09, .8, horn, { at: [s * .22, .32, -.48], rot: [-1.1, 0, s * -.2] }, 7), cone(.055, .4, horn, { at: [s * .33, .02, -.28], rot: [-1.9, 0, s * -.7] }, 6), ball(.07, '#ffd75a', { at: [s * .235, .12, .24], low: 1 }), ball(.035, '#1a0d0a', { at: [s * .265, .12, .275], scale: [.5, 1.6, 1], low: 1 }), box(.16, .06, .24, dk, { at: [s * .2, .21, .22], rot: [.2, 0, -s * .3] }), ball(.035, dk, { at: [s * .08, .1, .9] }), ...[0, 1, 2, 3].map(i => cone(.022, .09, horn, { at: [s * .15, -.2, .42 + i * .11], rot: [Math.PI, 0, 0] }, 4))])]);
  joint('jaw', J.head, 0, -.17, .15, [part(new THREE.CapsuleGeometry(.15, .42, 5, 10), dk, { at: [0, -.04, .3], rot: [1.55, 0, 0], scale: [1.1, 1, .7], low: 1 })]); const fire = glowSprite('#ff7a2e', 1.4, 0); fire.position.set(0, 0, .8); J.jaw.add(fire);
  p = J.trunk; for (let i = 0; i < 8; i++) p = joint('tail' + i, p, 0, i ? 0 : -.05, i ? -.42 : -1.35, [part(new THREE.CylinderGeometry(.4 - i * .045, .36 - i * .045, .5, 14), red, { rot: [-Math.PI / 2, 0, 0], at: [0, 0, -.2] }), part(new THREE.SphereGeometry(.4 - i * .045, 14, 8), red, { scale: [1, 1, 1], ...o, y0: -.4, y1: .4 }), cone(.06, .26 - i * .015, horn, { at: [0, .38 - i * .04, 0], rot: [-.6, 0, 0], scale: [.5, 1, 1.2] }, 5), ...(i === 7 ? [cone(.2, .6, horn, { at: [0, 0, -.45], rot: [-1.57, 0, 0], scale: [1.4, 1, .3] }, 4)] : [])]);
  for (const [n, s, z] of [['fl', 1, .75], ['fr', -1, .75], ['bl', 1, -.8], ['br', -1, -.8]]) { joint(n, body, s * .62, 1.25, z, [part(new THREE.CapsuleGeometry(.27, .4, 4, 10), red, { at: [s * .05, -.25, 0], low: 1 })]); joint(n + '2', J[n], s * .08, -.62, .02, [tube(.18, .15, .5, dk, { at: [0, .05, 0] }), ball(.24, dk, { at: [0, -.5, .1], scale: [1.1, .5, 1.4] }), ...[-1, 0, 1].map(i => cone(.05, .2, horn, { at: [i * .13, -.55, .42], rot: [1.4, 0, 0] }, 5))]); }
  for (const [n, s] of [['L', 1], ['R', -1]]) { const w = joint('wing' + n, J.trunk, s * .45, .6, .55, [wing(3.3, .95, '#93342c', dk, 5)]); if (s < 0) w.scale.x = -1; }
  root.scale.setScalar(1.08); let atk = 0, last = 0, flash = 0, run = 0, ph = 0, mouth = 0;
  return { group: root, height: 4.1, mat, dispose() { geos.forEach(g => g.dispose()); mat.dispose(); }, update(t, dt, s) { if ((s.swing || 0) > last + .3) atk = 1; last = s.swing || 0; atk = Math.max(0, atk - dt * 2); if (s.hit) flash = 1; flash = Math.max(0, flash - dt * 5); run += ((s.moving ? 1 : 0) - run) * Math.min(1, dt * 5); ph += dt * 5 * run; mouth += (((s.wind || s.breath) ? 1 : 0) - mouth) * Math.min(1, dt * 6); mat.emissive.setRGB(flash * .4 + mouth * .12, flash * .15 + mouth * .03, flash * .1);
    const a = sin(atk * Math.PI), br = sin(t * 1.4); body.position.y = br * .03 + abs(sin(ph)) * .05 * run; J.trunk.rotation.x = -mouth * .16 - a * .1; for (let i = 0; i < 5; i++) J['neck' + i].rotation.set((i < 2 ? -.12 : .13) + br * .025 - mouth * (i < 3 ? .14 : -.24) + a * (i < 2 ? -.1 : .2), sin(t * .6 - i * .3) * .07, 0);
    J.head.rotation.set(.12 + a * .2 + mouth * .1, sin(t * .5) * .1, 0); J.jaw.rotation.x = .08 + mouth * .55 + a * .5; fire.material.opacity = mouth * (.7 + sin(t * 30) * .2); for (let i = 0; i < 8; i++) J['tail' + i].rotation.set(i < 3 ? .1 : -.07, sin(t * 1.2 - i * .5) * .17, 0);
    for (const [n, k] of [['fl', 0], ['fr', Math.PI], ['bl', Math.PI], ['br', 0]]) { J[n].rotation.x = sin(ph + k) * .4 * run; J[n + '2'].rotation.x = Math.max(0, cos(ph + k)) * .5 * run; } const f = sin(t * (2 + mouth * 3)) * (.16 + mouth * .22); J.wingL.rotation.set(-.35, -.35, .15 + f); J.wingR.rotation.set(-.35, .35, -.15 - f); } };
}
export function creature(kind) {
  if (kind === 'crab') return crab(); if (kind === 'spider') return spider(); if (kind === 'hull') return hullbreaker();
  if (kind === 'slime') return slime(); if (kind === 'imp') return imp(); if (kind === 'dragon') return dragon(); if (kind === 'bones') return person('bones', {});
  if (kind === 'boar') return beast({ body: '#6b4a38', belly: '#8a6650', muzzle: '#7d5946', dark: '#33241d', len: .62, r: .29, leg: .3, head: .21, snout: .17, ear: .15, neck: .12, mane: 11, tusk: true, disc: .42, tail: 'thin' });
  return beast({ body: '#5f6b78', belly: '#a5acaf', muzzle: '#8b949b', dark: '#363d47', len: .78, r: .2, leg: .46, head: .155, snout: .17, ear: .16, neck: .24, ruff: '#79848f', eye: '#ffd05a', tail: 'brush' });
}
