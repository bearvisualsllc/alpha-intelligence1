// Monsters of the outer islands: tide crabs, glass weavers, and Hullbreaker in its borrowed ship.
import * as THREE from './lib/three.js';
import { part, ball, cone, noUv, skinMat, glowSprite, tube, box } from './actors.js';
const { Group, Mesh } = THREE, { sin, cos, max, min } = Math;

function frame(opts) {
  const root = new Group(), body = new Group(), mat = skinMat(opts), J = {}, geos = []; root.add(body);
  const joint = (n, p, x, y, z, l, rot = [0, 0, 0]) => { const g = J[n] = new Group(); g.position.set(x, y, z); g.rotation.set(...rot); p.add(g); const geo = noUv(l), m = new Mesh(geo, mat); m.castShadow = m.receiveShadow = true; geos.push(geo); g.add(m); return g; };
  let atk = 0, last = 0, flash = 0, run = 0, ph = 0, wind = 0;
  const step = (dt, s, rate) => { if ((s.swing || 0) > last + .3) atk = 1; last = s.swing || 0; atk = max(0, atk - dt * 2.6); if (s.hit) flash = 1; flash = max(0, flash - dt * 5); run += ((s.moving ? 1 : 0) - run) * min(1, dt * 9); ph += dt * rate * run; wind += ((s.wind ? 1 : 0) - wind) * min(1, dt * 7); mat.emissive.setRGB(flash * .14 + wind * .14, flash * .05 + wind * .03, flash * .04); return { a: sin(atk * Math.PI), run, ph, wind }; };
  return { root, body, mat, J, joint, step, dispose() { geos.forEach(g => g.dispose()); mat.dispose(); } };
}
// A leg in two pieces, reaching out sideways and down to the ground.
function legs(f, n, out, high, r, col, tip, y = high * .55) {
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const k = i / (n - 1) - .5, yaw = -k * 1.5 * s, id = `${s > 0 ? 'L' : 'R'}${i}`, up = Math.atan2(high - y, out * .5), l1 = Math.hypot(out * .5, high - y), l2 = Math.hypot(out * .55, high);
    const hip = f.joint(id, f.body, s * out * .22, y, k * out * .8, [tube(r, r * .75, l1, col, { rot: [0, 0, s * (Math.PI / 2 + up)] }), ball(r * 1.1, col)], [0, yaw, 0]); hip.userData = { yaw, s, i };
    f.joint(id + 'b', hip, s * out * .5, high - y, 0, [tube(r * .75, r * .2, l2, tip, { rot: [0, 0, s * .5] }), ball(r * .85, col)]);
  }
}
const walk = (f, n, k, lift) => { for (const id of ['L', 'R']) for (let i = 0; i < n; i++) { const g = f.J[id + i], q = k.ph + (i % 2 ? Math.PI : 0) + (id === 'L' ? 0 : Math.PI); g.rotation.y = g.userData.yaw + sin(q) * .32 * k.run; g.rotation.z = g.userData.s * max(0, cos(q)) * lift * k.run; } };
function claw(f, id, s, x, y, z, r, col, tip) {
  const arm = f.joint('arm' + id, f.body, s * x, y, z, [tube(r * .42, r * .34, r * 2.1, col, { rot: [-1.35, 0, s * .5] }), ball(r * .5, col)]);
  const palm = f.joint('palm' + id, arm, s * r * .95, r * .35, r * 1.95, [ball(r, col, { scale: [.75, .8, 1.15] }), cone(r * .42, r * 1.5, tip, { at: [-s * r * .25, -.05 * r, r * 1.35], rot: [1.57, 0, -s * .25] }, 7)]);
  f.joint('nip' + id, palm, s * r * .35, r * .15, r * .55, [cone(r * .34, r * 1.45, tip, { at: [0, 0, r * .75], rot: [1.57, 0, s * .2] }, 7)]);
}
const snap = (f, id, s, t, k, big = 1) => { f.J['arm' + id].rotation.set(-.15 - k.wind * .75 + sin(t * 1.6 + s) * .05 + k.a * (s > 0 ? .1 : .3), s * (-.1 - k.a * .45), 0); f.J['nip' + id].rotation.y = s * (.18 + k.wind * .4 + max(0, sin(t * 2.3 + s * 2)) * .15 - k.a * .3) * big; };

export function crab() {
  const f = frame({ roughness: .5 }), c = '#4f7f86', d = '#2f5560', pale = '#d8b48a';
  f.joint('shell', f.body, 0, .42, 0, [part(new THREE.SphereGeometry(.46, 18, 10), c, { scale: [1.15, .55, .85], low: .55, y0: -.2, y1: .25, jit: .15 }), ball(.4, pale, { at: [0, -.08, .02], scale: [1.1, .42, .85] }), ...Array.from({ length: 9 }, (_, i) => cone(.05, .16, pale, { at: [(i - 4) * .12, .16 - Math.abs(i - 4) * .035, -.22 + Math.abs(i - 4) * .03], rot: [-.6, 0, -(i - 4) * .16] }, 5)), ball(.07, '#8ea79a', { at: [.2, .2, .1], scale: [1, .5, 1] }), ball(.05, '#8ea79a', { at: [-.18, .21, -.05], scale: [1, .5, 1] }), ...[-1, 1].flatMap(s => [tube(.022, .028, .17, d, { at: [s * .12, .3, .34] }), ball(.05, '#16110c', { at: [s * .12, .32, .35], low: 1 }), ball(.016, '#fff4dc', { at: [s * .12 + .015, .34, .392], low: 1 })])]);
  legs(f, 4, .85, .5, .055, d, pale, .34); claw(f, 'L', 1, .34, .4, .24, .22, c, pale); claw(f, 'R', -1, .34, .38, .24, .15, c, pale);
  return { group: f.root, height: .95, mat: f.mat, dispose: f.dispose, update(t, dt, s) { const k = f.step(dt, s, 12); walk(f, 4, k, .3); snap(f, 'L', 1, t, k); snap(f, 'R', -1, t, k); f.body.position.set(sin(k.ph * .5) * .05 * k.run, sin(t * 2 + (s.seed || 0)) * .015 - k.wind * .08, k.a * .25); f.J.shell.rotation.x = -k.wind * .2; } };
}

export function spider() {
  const f = frame({ roughness: .28 }), dk = '#23242f', gl = '#8fd0da';
  f.joint('trunk', f.body, 0, .62, .1, [ball(.24, dk, { scale: [1, .8, 1.1] }), ball(.15, '#30323f', { at: [0, .03, .26], scale: [1.1, .85, 1] }), ...[-1, 1].flatMap(s => [cone(.035, .2, '#c9cfd6', { at: [s * .06, -.1, .4], rot: [2.8, 0, s * .15] }, 6), ...[[.05, .1, .035], [.1, .06, .025], [.03, .14, .02]].map(([x, y, r]) => ball(r, '#ff6a4a', { at: [s * x, y, .39 - x * .4], low: 1 }))])]);
  const abdomen = f.joint('tail', f.J.trunk, 0, .1, -.24, [ball(.36, dk, { at: [0, .1, -.32], scale: [1, .95, 1.2] }), ...[[0, .5, -.3, .5], [.16, .42, -.18, .34], [-.16, .42, -.2, .36], [.12, .4, -.5, .38], [-.12, .4, -.52, .34], [0, .36, -.66, .3]].map(([x, y, z, h]) => cone(.075, h, gl, { at: [x, y, z], rot: [-.3 - z * .5, 0, -x * 2.4] }, 5))]);
  const e = glowSprite('#7fd6e4', .9, .35); e.position.set(0, .5, -.35); abdomen.add(e); legs(f, 4, 1.25, .95, .04, dk, gl, .62);
  return { group: f.root, height: 1.25, mat: f.mat, dispose: f.dispose, update(t, dt, s) { const k = f.step(dt, s, 14), i = t * 1.8 + (s.seed || 0); walk(f, 4, k, .32); f.body.position.set(0, sin(i) * .03 - k.a * .1, k.a * .4); f.J.trunk.rotation.x = -k.a * .5; abdomen.rotation.x = .1 + sin(i * .8) * .06; e.material.opacity = .28 + sin(i * 2) * .1; } };
}

export function hullbreaker() { // a hermit crab the size of a house, wearing Captain Roe's ship
  const f = frame({ roughness: .55 }), c = '#a5533a', d = '#6a3226', pale = '#e6c79a', w = '#4d4036', w2 = '#7a6350';
  f.joint('trunk', f.body, 0, 1.15, .7, [ball(.85, c, { scale: [1.15, .75, 1] }), ball(.7, pale, { at: [0, -.25, .15], scale: [1.1, .6, 1] }), ...Array.from({ length: 6 }, (_, i) => cone(.09, .35, pale, { at: [(i - 2.5) * .28, .55 - Math.abs(i - 2.5) * .08, .1], rot: [-.2, 0, -(i - 2.5) * .2] }, 6)), ...[-1, 1].flatMap(s => [tube(.05, .07, .6, d, { at: [s * .28, 1.05, .7], rot: [.25, 0, s * .15] }), ball(.13, '#ffd15a', { at: [s * .28, 1.08, .72], low: 1 }), ball(.06, '#1a0d0a', { at: [s * .28, 1.1, .82], low: 1 })])]);
  const ship = f.joint('ship', f.body, 0, 1.5, -.75, [part(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), w, { scale: [1.35, 1.7, 2.5], rot: [Math.PI + .28, 0, .12], low: .55, y0: -.3, y1: 1.8, jit: .2 }), ...Array.from({ length: 6 }, (_, i) => part(new THREE.TorusGeometry(1.36 - Math.abs(i - 2) * .16, .06, 5, 14, Math.PI), w2, { at: [0, .06 + (2 - i) * .18, -1.6 + i * .72], scale: [1, 1.22 - Math.abs(i - 2) * .06, 1], low: .8 })), tube(.1, .16, 2.6, w2, { at: [.3, 3.7, -.5], rot: [-.25, 0, -.3] }), box(2, .1, .1, w2, { at: [.6, 3.05, -.3], rot: [0, .2, -.3] }), ...[0, 1, 2, 3, 4, 5, 6].map(i => ball(.13 + (i % 3) * .05, i % 2 ? '#7f8d7a' : '#c9bfa5', { at: [cos(i * 2.4) * 1.1, .4 + (i % 3) * .35, sin(i * 2.4) * 1.5], scale: [1, .6, 1] }))]);
  const sail = new Mesh(new THREE.PlaneGeometry(1.7, 1.5, 6, 4), new THREE.MeshStandardMaterial({ color: '#8d9a97', side: THREE.DoubleSide, roughness: 1 })); sail.position.set(.75, 2.3, -.25); sail.rotation.set(0, .2, -.3); sail.castShadow = true; ship.add(sail);
  const lamp = glowSprite('#7fe0c8', 1.1, .7); lamp.position.set(0, .5, 1.95); ship.add(lamp); legs(f, 3, 2.7, 1.6, .17, c, pale, 1); claw(f, 'L', 1, .85, 1.05, 1.1, .62, c, pale); claw(f, 'R', -1, .85, 1, 1.1, .42, c, pale);
  const P = sail.geometry.attributes.position, z0 = [...P.array];
  return { group: f.root, height: 4.4, mat: f.mat, dispose() { f.dispose(); sail.geometry.dispose(); sail.material.dispose(); }, update(t, dt, s) { const k = f.step(dt, s, 6); walk(f, 3, k, .2); snap(f, 'L', 1, t, k); snap(f, 'R', -1, t, k); f.body.position.y = sin(t * 1.3) * .04 + Math.abs(sin(k.ph)) * .06 * k.run + k.wind * .3; f.J.trunk.rotation.x = -k.wind * .22 + k.a * .12; ship.rotation.set(-k.wind * .12, 0, sin(k.ph) * .05 * k.run + sin(t * .9) * .015); lamp.material.opacity = .5 + sin(t * 2.2) * .2; for (let i = 0; i < P.count; i++) P.setZ(i, z0[i * 3 + 2] + sin(t * 3 + z0[i * 3] * 2.5) * .12 * (.8 - z0[i * 3 + 1])); P.needsUpdate = true; } };
}
