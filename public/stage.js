// The 3D view: camera, light, weather, actors and effects. It only shows what the game tells it; it decides nothing.
import * as THREE from './lib/three.js';
import { N, NPCS, SITES, hash, noise, zoneAt } from './shared/world.js';
import { COSMETICS } from './shared/rules.js';
import { buildHeights, H, U, ground, water, kits, plant } from './land.js';
import { person, pet, creature, RIM } from './actors.js';
import { dotTexture } from './paint.js';
import { finish } from './look.js';
import { hero, heroKey, wants, loadDetail, setDark } from './detail.js';
const { Vector3, Color } = THREE, FOV = 24, PITCH = .9, mix = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180;
const CROWD = 4; // at most this many other detailed heroes at once: each one is heavy to draw
export const parseGear = s => [...(s || '000')].map(Number);
export const parseForm = s => typeof s === 'string' ? Object.fromEntries(['build', 'skin', 'hair', 'tint', 'beard', 'dye', 'hat', 'real'].map((k, i) => [k, +s[i] || 0])) : s;

const LIGHT = [ // full day, dusk, night
  { sun: '#ffd193', k: 3.3, sky: '#a9c4cc', gnd: '#7a6a50', h: 1.75, fog: '#93a8a6', rim: .5 },
  { sun: '#ff9d5c', k: 2.7, sky: '#b79fae', gnd: '#6e5444', h: 1.6, fog: '#94705f', rim: .8 },
  { sun: '#86a5e0', k: 1.2, sky: '#4a6cae', gnd: '#26384c', h: 1.35, fog: '#16262f', rim: .35 },
].map(l => ({ ...l, sun: new Color(l.sun), sky: new Color(l.sky), gnd: new Color(l.gnd), fog: new Color(l.fog) }));

function renderer(canvas, alpha, strict = false) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, failIfMajorPerformanceCaveat: strict, powerPreference: 'high-performance' });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.outputColorSpace = THREE.SRGBColorSpace; return r;
}

export function createStage(canvas, world, { quality } = {}) {
  let R; try { R = renderer(canvas, false, !quality); } catch { return null; }
  if (!quality) { const gl = R.getContext(), i = gl.getExtension('WEBGL_debug_renderer_info'); if (i && /swiftshader|llvmpipe|softpipe|basic render/i.test(gl.getParameter(i.UNMASKED_RENDERER_WEBGL))) { R.dispose(); return null; } } // no graphics chip: the drawn view is far smoother
  if (!R.capabilities.isWebGL2 && R.capabilities.isWebGL2 !== undefined) return null;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
  buildHeights(world);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 1, 90), fog = scene.fog = new THREE.Fog('#9fb0a9', 20, 60); scene.background = new Color();
  const sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#fff', '#555', 1); scene.add(sun, sun.target, hemi);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .045; sun.shadow.radius = 3;
  const glowMap = new THREE.CanvasTexture(dotTexture()), lamps = Array.from({ length: 4 }, () => { const l = new THREE.PointLight('#ffb765', 0, 8, 1.6); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: '#ffb765', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); l.add(s); scene.add(l); return l; }), own = new THREE.PointLight('#ffc98a', 0, 6, 1.5), flash = new THREE.PointLight('#fff', 0, 9, 1.4); scene.add(own, flash);
  const kit = kits(), land = ground(world), sea = water(scene.background), green = plant(world, kit); scene.add(land, sea, green);
  const lit = world.props.filter(p => ['lamp', 'house', 'vent', 'mill', 'belfry', 'kiln', 'tower', 'shutter'].includes(p.k)), big = new Set(['mill', 'belfry', 'kiln', 'tower']);
  const post = finish(R), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // the mill's wheel, turning in the race it borrowed
  const wheels = world.props.filter(p => p.k === 'mill').map(p => { const m = new THREE.Mesh(...kit.wheel[0][0]); m.position.set(p.x + 2.75, H(p.x, p.y) + .95, p.y - p.big / 2); m.castShadow = m.receiveShadow = true; m.visible = true; scene.add(m); return m; }), chimneys = world.props.filter(p => p.k === 'kiln' || p.k === 'mill' || p.k === 'house');

  // ---- particles ----
  const CAP = 1100, P = { pos: new Float32Array(CAP * 3), col: new Float32Array(CAP * 4), sz: new Float32Array(CAP * 2) }, parts = [], pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(P.pos, 3)); pg.setAttribute('col', new THREE.BufferAttribute(P.col, 4)); pg.setAttribute('sz', new THREE.BufferAttribute(P.sz, 2));
  const pm = new THREE.ShaderMaterial({ uniforms: { map: { value: new THREE.CanvasTexture(dotTexture()) }, k: { value: 600 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec4 col; attribute vec2 sz; varying vec4 c; varying float a; uniform float k; void main(){ c=col; a=sz.y; vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=sz.x*k/-m.z; gl_Position=projectionMatrix*m; }',
    fragmentShader: 'uniform sampler2D map; varying vec4 c; varying float a; void main(){ float t=texture2D(map,gl_PointCoord).a; if(a>1.5) t=smoothstep(.16,.24,t); float o=t*c.a; gl_FragColor=vec4(c.rgb*o, a>.5&&a<1.5 ? 0. : o); }' });
  const cloud = new THREE.Points(pg, pm); cloud.frustumCulled = false; cloud.renderOrder = 5; scene.add(cloud);
  // kind: 0 soft, 1 glowing, 2 crisp (leaves, chips)
  const tmpC = new Color(), spark = (x, y, h, o) => { if (parts.length >= CAP) return; tmpC.set(o.c); parts.push({ x, y: H(x, y) + h, z: y, vx: 0, vy: 0, vz: 0, g: 0, drag: 1, s: .1, s1: 0, a: 1, d: .7, age: 0, kind: 1, r: tmpC.r, gg: tmpC.g, b: tmpC.b, ...o }); };
  const ring = (n, f) => { for (let i = 0; i < n; i++) f(i / n * Math.PI * 2, i, Math.random()); }, rnd = a => (Math.random() - .5) * 2 * a;
  function stepParts(dt, t) {
    let n = 0; for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.age += dt; if (p.age >= p.d) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; } const q = Math.exp(-p.drag * dt); p.vx *= q; p.vz *= q; p.vy = p.vy * q - p.g * dt; p.x += (p.vx + (p.sway ? Math.sin(t * 2 + p.sway) * .5 : 0)) * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
    for (const p of parts) { const k = p.age / p.d, a = p.a * Math.min(1, (1 - k) * 2.2) * Math.min(1, k * (p.slow ? 3 : 20)); P.pos.set([p.x, p.y, p.z], n * 3); P.col.set([p.r, p.gg, p.b, a], n * 4); P.sz.set([mix(p.s, p.s1, k), p.kind], n * 2); n++; }
    pg.setDrawRange(0, n); for (const k of ['position', 'col', 'sz']) pg.attributes[k].needsUpdate = true;
  }
  let blaze = 0; const boom = (x, y, c, k) => { flash.color.set(c); flash.position.set(x, H(x, y) + 1.2, y); blaze = k; };
  const shots = [], arrow = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .7, 5).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f3e6c6' }));
  const FX = {
    die(f) { const r = f.kind === 'dragon' || f.kind === 'hull' ? 3 : .8, c = { crab: '#8fc7c4', spider: '#a8e6ee', hull: '#bfeaf0', slime: '#7fd6bf', imp: '#ff8a4a', dragon: '#ff7a3a', bones: '#9fe8d6' }[f.kind] || '#d9ceb4'; ring(r > 1 ? 70 : 20, (a, i, q) => { spark(f.x, f.y, .3, { c: '#cfc8b4', kind: 0, a: .4, vx: Math.cos(a) * r * 2, vz: Math.sin(a) * r * 2, vy: .6 + q, drag: 3, s: .25 * r + .1, s1: .7 * r, d: .8 }); if (i % 2) spark(f.x, f.y, .4, { c, vx: rnd(1.5) * r, vz: rnd(1.5) * r, vy: 1.5 + q * 2, g: 3, s: .16, d: .9 }); }); },
    fireball(f) { ring(46, (a, i, q) => { const v = 2 + q * 5; spark(f.x, f.y, .5, { c: ['#ff5a1f', '#ff9a3a', '#ffd98a'][i % 3], vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: q * 4, drag: 4, s: .55 + q * .4, s1: .05, d: .55 + q * .3 }); if (i % 3 === 0) spark(f.x, f.y, .4, { c: '#4a4040', kind: 0, a: .35, vx: Math.cos(a) * 1.4, vz: Math.sin(a) * 1.4, vy: 1.3, drag: 1.5, s: .5, s1: 1.4, d: 1.3 }); }); spark(f.x, f.y, .6, { c: '#ffe2a8', s: 4, s1: 1, d: .22 }); boom(f.x, f.y, '#ff8a3a', 40); },
    volley(f) { for (let i = 0; i < 12; i++) { const a = i * 2.4, r = Math.sqrt(i / 12) * 2; shots.push({ x: f.x + Math.cos(a) * r - 2.2, y: f.y + Math.sin(a) * r - .6, h: 8, to: { x: f.x + Math.cos(a) * r, y: f.y + Math.sin(a) * r }, th: .1, d: .26 + i * .018, age: -i * .02, arrow: true, land: true }); } },
    cleave(f) { ring(26, (a, i, q) => { spark(f.x + Math.cos(a) * 1.9, f.y + Math.sin(a) * 1.9, .6 + q * .3, { c: i % 2 ? '#fff3cf' : '#ffcf7a', vx: -Math.sin(a) * 6, vz: Math.cos(a) * 6, drag: 4, s: .32, d: .35 }); if (i % 2) spark(f.x + Math.cos(a) * 1.6, f.y + Math.sin(a) * 1.6, .1, { c: '#b8a684', kind: 0, a: .4, vx: Math.cos(a) * 2, vz: Math.sin(a) * 2, vy: .7, drag: 3, s: .3, s1: .8, d: .7 }); }); },
    frost(f) { ring(56, (a, i, q) => { const v = 6 + q * 3; spark(f.x, f.y, .25 + q * .4, { c: ['#bfeaff', '#ffffff', '#7cc4ee'][i % 3], vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: q, drag: 2.6, s: .3 + q * .25, d: .7 + q * .4 }); if (i % 4 === 0) spark(f.x + Math.cos(a) * 2.6 * q, f.y + Math.sin(a) * 2.6 * q, .15, { c: '#dcefff', kind: 0, a: .35, vy: .35, s: .7, s1: 1.3, d: 1.4 }); }); boom(f.x, f.y, '#8fd0ff', 26); },
    heal(f) { ring(24, (a, i, q) => spark(f.x + Math.cos(a) * .5, f.y + Math.sin(a) * .5, q * .4, { c: i % 3 ? '#a8e88a' : '#f3f0b8', vy: 1.3 + q * 1.6, vx: rnd(.2), vz: rnd(.2), drag: .6, s: .2, d: .9 + q * .4 })); boom(f.x, f.y, '#9fe884', 9); },
    swift(f) { ring(20, (a, i, q) => spark(f.x + Math.cos(a) * .4, f.y + Math.sin(a) * .4, q, { c: '#e6f3e6', vx: -Math.sin(a) * 3, vz: Math.cos(a) * 3, vy: 1, drag: 2, s: .2, d: .7 })); },
    step(f) { ring(14, (a, i, q) => spark(f.x, f.y, .08, { c: '#c9b892', kind: 0, a: .5, vx: Math.cos(a) * 1.6, vz: Math.sin(a) * 1.6, vy: .4 + q * .5, drag: 3, s: .22, s1: .6, d: .6 })); },
    splash(f) { ring(22, (a, i, q) => spark(f.x, f.y, .5, { c: '#cfeee8', kind: i % 2, a: .8, vx: Math.cos(a) * (.6 + q), vz: Math.sin(a) * (.6 + q), vy: 2 + q * 2.4, g: 8, s: .13, d: .8 })); },
    breath(f) { for (let i = 0; i < 90; i++) { const q = Math.random(), a = f.a + rnd(.5), v = 6 + q * 9; spark(f.x + Math.cos(f.a) * 1.6, f.y + Math.sin(f.a) * 1.6, 1.1, { c: ['#ff4a1a', '#ff8a2e', '#ffd27a'][i % 3], vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(1.2) - .6, drag: 1.8, s: .5 + q * .6, s1: .1, d: .45 + q * .5, age: -q * .3 }); } boom(f.x + Math.cos(f.a) * 3, f.y + Math.sin(f.a) * 3, '#ff7a2e', 60); },
    brace(f) { ring(12, (a, i, q) => spark(f.x, f.y, .5 + q, { c: '#f3dfa8', vx: Math.cos(f.a + rnd(.9)) * 2.4, vz: Math.sin(f.a + rnd(.9)) * 2.4, drag: 4, s: .22, d: .6 })); },
    pin(f) { ring(16, (a, i, q) => spark(f.x, f.y, .3 + q * .6, { c: '#f3dfa8', vx: Math.cos(a) * 1.3, vz: Math.sin(a) * 1.3, vy: 1, g: 2, s: .16, d: .7 })); },
    ward(f) { ring(44, (a, i, q) => spark(f.x + Math.cos(a) * 2.9, f.y + Math.sin(a) * 2.9, q * .3, { c: i % 2 ? '#cfefff' : '#8fc8e8', vy: .5 + q * 1.4, drag: .5, s: .26, d: 1.2 + q * 1.4 })); boom(f.x, f.y, '#a8dcff', 16); },
    level(f) { ring(60, (a, i, q) => spark(f.x + Math.cos(a) * .7, f.y + Math.sin(a) * .7, q * .3, { c: i % 3 ? '#ffd97a' : '#fff6d8', vx: -Math.sin(a) * 1.3, vz: Math.cos(a) * 1.3, vy: 1.5 + q * 3.4, drag: .8, s: .24, d: 1.2 + q * .6 })); boom(f.x, f.y, '#ffd27a', 36); },
    hit(f) { ring(f.crit ? 16 : 8, (a, i, q) => spark(f.x, f.y, f.h, { c: f.crit ? '#ffe08a' : f.c || '#fff0d0', vx: rnd(3), vz: rnd(3), vy: 1 + q * 2.4, g: 7, s: f.crit ? .2 : .14, d: .35 + q * .2 })); },
  };
  Object.assign(FX, {
    gear(f) { ring(16, (a, i, q) => spark(f.x + Math.cos(a) * .3, f.y - .5 + Math.sin(a) * .3, .5 + q * .8, { c: i % 2 ? '#ffd98a' : '#fff3cf', vx: Math.cos(a) * 1.2, vz: Math.sin(a) * 1.2, vy: .8 + q, g: 2, s: .16, d: .7 })); },
    gust(f) { ring(46, (a, i, q) => spark(f.x - 5 + rnd(2), f.y + rnd(3.5), .3 + q * 1.6, { c: i % 3 ? '#e6eee8' : '#c9a7c4', kind: i % 3 ? 0 : 2, a: .5, vx: 9 + q * 6, vy: rnd(.6), drag: .8, s: i % 3 ? .5 : .14, s1: i % 3 ? 1 : .1, d: 1 })); },
    bell(f) { for (let k = 0; k < 3; k++) ring(34, (a, i, q) => spark(f.x, f.y, .2 + k * .5, { c: k ? '#ffe6a8' : '#ffc65a', vx: Math.cos(a) * (3 + k * 1.6), vz: Math.sin(a) * (3 + k * 1.6), vy: .5, drag: 2.2, s: .26, d: .9 + k * .25 })); boom(f.x, f.y, '#ffd27a', 30); },
    slam(f) { ring(80, (a, i, q) => { const b = f.a + (q - .5) * 1.3, v = 5 + Math.random() * 8; spark(f.x + Math.cos(b) * 1.8, f.y + Math.sin(b) * 1.8, .2, { c: i % 3 ? '#4a4854' : '#cfe9ea', kind: i % 3 ? 0 : 1, a: .7, vx: Math.cos(b) * v, vz: Math.sin(b) * v, vy: 1.5 + Math.random() * 3, g: 6, drag: 1.8, s: .4, s1: i % 3 ? 1.1 : .05, d: .9 }); }); boom(f.x, f.y, '#bfeaf0', 22); },
  });
  function shoot(from, to, kind) { shots.push({ x: from.x, y: from.y, h: kind === 'imp' ? .6 : 1.05, to, th: ['dragon', 'hull'].includes(to.kind) ? 1.4 : .55, d: kind === 'ranger' ? .16 : .24, age: 0, arrow: kind === 'ranger', c: kind === 'imp' ? '#ff6a2e' : '#ffb04a' }); }
  function stepShots(dt) {
    for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i]; s.age += dt; const k = s.age / s.d; if (k < 0) continue; if (k >= 1) { if (s.mesh) scene.remove(s.mesh); if (s.land) spark(s.to.x, s.to.y, .1, { c: '#c9b892', kind: 0, a: .5, vy: .6, s: .25, s1: .6, d: .5 }); shots.splice(i, 1); continue; }
      const x = mix(s.x, s.to.x, k), y = mix(s.y, s.to.y, k), h = mix(H(s.x, s.y) + s.h, H(s.to.x, s.to.y) + s.th, k) + (s.land ? 0 : Math.sin(k * Math.PI) * .25);
      if (s.arrow) { s.mesh ||= scene.add(arrow.clone()).children.at(-1); s.mesh.position.set(x, h, y); s.mesh.lookAt(s.to.x, H(s.to.x, s.to.y) + s.th, s.to.y); }
      else for (let j = 0; j < 3; j++) spark(x, y, h - H(x, y), { c: j ? s.c : '#fff0c8', s: .42 - j * .08, s1: .04, d: .22, vx: rnd(.5), vy: rnd(.5), vz: rnd(.5) }); }
  }

  // ---- things tied to this player's story ----
  const personal = new THREE.Group(); scene.add(personal);
  const plank = (g, x, y, z, rot = [0, 0, 0], s = 1) => { const m = new THREE.Mesh(kit.plank[0][0][0], new THREE.MeshStandardMaterial({ vertexColors: true, map: kit.plank[0][0][1].map, roughness: .9 })); m.position.set(x, y, z); m.rotation.set(...rot); m.scale.set(s, 1, 1); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const box = (g, w, h, d, c, x, y, z, rot = [0, 0, 0]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c, roughness: .9 })); m.position.set(x, y, z); m.rotation.set(...rot); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const B = { x: SITES.race.x - .1, y: SITES.race.y - 2.4 }, bridge = new THREE.Group(), broken = new THREE.Group(), whole = new THREE.Group(), cart = new THREE.Group(); bridge.position.set(B.x, H(B.x - 1.8, B.y) + .12, B.y); personal.add(bridge); bridge.add(broken, whole, cart);
  for (const s of [-1, 1]) for (const z of [-.75, .75]) { box(bridge, .14, .9, .14, '#8a6a4c', s * 1.5, .3, z); box(bridge, .1, .1, 1.5, '#94714c', s * 1.5, .68, 0); }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) plank(broken, s * (1.35 - (i % 2) * .12), .02 - (i % 3) * .03, -.62 + i * .31, [0, (i % 2 - .5) * .1, -s * (.12 + (i % 3) * .1)], .7);
  for (let i = 0; i < 10; i++) plank(whole, -1.5 + i * .33, .04, 0, [0, Math.PI / 2 + (i % 2 - .5) * .06, 0], 1.25); box(whole, 3.3, .05, .05, '#c9b68c', 0, .72, -.72); box(whole, 3.3, .05, .05, '#c9b68c', 0, .72, .72);
  box(cart, 1.3, .12, .9, '#a57e58', 0, 0, 0); for (const z of [-.42, .42]) box(cart, 1.3, .36, .07, '#b58d62', 0, .2, z); for (const x of [-.3, .12, .42]) { const m = new THREE.Mesh(new THREE.SphereGeometry(.23, 10, 8), new THREE.MeshStandardMaterial({ color: x > .3 ? '#c7b185' : '#d9c7a0', roughness: 1 })); m.position.set(x, .3, x * .2); m.scale.y = .8; m.castShadow = true; cart.add(m); } for (const z of [-.5, .5]) { const w = new THREE.Mesh(new THREE.TorusGeometry(.32, .045, 6, 16), new THREE.MeshStandardMaterial({ color: '#4f3a2a', roughness: .9 })); w.position.set(-.35, -.05, z); w.castShadow = true; cart.add(w); } cart.position.set(.35, -.08, 0); cart.rotation.set(.12, .2, -.42);
  const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[SITES.ring.x, SITES.ring.y, .32], [B.x + 1.9, B.y + .7, .55], [B.x - .5, B.y + .35, .1]].map(([x, y, h]) => new Vector3(x, H(x, y) + h, y))), 16, .03, 5), new THREE.MeshStandardMaterial({ color: '#d9c391', roughness: 1 })); rope.castShadow = true; personal.add(rope);
  const mark = new THREE.Mesh(new THREE.TorusGeometry(.24, .03, 5, 18), new THREE.MeshBasicMaterial({ color: '#fbf6e6' })); mark.position.set(SITES.pipe.x - .25, H(SITES.pipe.x, SITES.pipe.y) + .4, SITES.pipe.y + .32); personal.add(mark);
  const finds = new Map();
  const drops = new THREE.Group(); for (let i = 0; i <= 14; i++) { const k = i / 14, x = mix(SITES.chalk.x, SITES.pipe.x - .4, k) + Math.sin(i * 1.7) * .25, y = mix(SITES.chalk.y, SITES.pipe.y, k), m = new THREE.Mesh(new THREE.CircleGeometry(.15 + (i % 3) * .05, 12).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4f8f8c', roughness: .08, transparent: true, opacity: .8, polygonOffset: true, polygonOffsetFactor: -4 })); m.position.set(x, H(x, y) + .03, y); drops.add(m); } personal.add(drops);

  // ---- actors ----
  const cast = new Map(), leaving = [];
  function actor(id, sig, build) { let a = cast.get(id); if (a?.sig !== sig) { if (a) { scene.remove(a.body.group); a.body.dispose(); if (a.pet) { scene.remove(a.pet.group); a.pet.dispose(); } } const old = a; a = { sig, body: build(), dir: old?.dir ?? 0, turn: 0, px: old?.px, py: old?.py }; scene.add(a.body.group); cast.set(id, a); } a.seen = true; return a; }
  function pose(a, x, y, dir, t, dt, s, lift = 0) { let d = ((dir - a.dir + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; const step = d * Math.min(1, dt * 13); a.dir += step; a.turn = mix(a.turn, dt ? step / dt * .12 : 0, .2); a.body.group.position.set(x, H(x, y) + lift, y); a.body.group.rotation.y = a.dir; a.body.update(t, dt, { ...s, turn: a.turn }); }
  function follow(a, kind, x, y, t, dt) {
    if (a.petKind !== kind) { if (a.pet) { scene.remove(a.pet.group); a.pet.dispose(); a.pet = null; } a.petKind = kind; if (kind) { a.pet = pet(kind); a.pet.group.traverse(m => { m.castShadow = !!m.isMesh; }); scene.add(a.pet.group); a.px = x - .9; a.py = y + .3; } } if (!a.pet) return;
    const dx = x - a.px, dy = y - a.py, k = Math.hypot(dx, dy); if (k > 7) { a.px = x - .9; a.py = y; } const go = k > 1.15 ? Math.min(k - 1.05, dt * (3 + k * 1.6)) : 0; if (go) { a.px += dx / k * go; a.py += dy / k * go; a.pd = Math.atan2(dx, dy); } a.pet.update(t, dt, { moving: go > dt * .8 }); const g = a.pet.group; g.position.x = a.px; g.position.z = a.py; g.position.y = H(a.px, a.py) + (kind === 'wisp' ? g.position.y : 0); let d = (a.pd || 0) - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.rotation.y += d * Math.min(1, dt * 9);
  }

  // ---- camera ----
  let W = 1, HH = 1, S = 60, dist = 20; const v = new Vector3(), ndc = new Vector3(), ray = new THREE.Raycaster();
  function aimAt(x, y, focus) { dist = HH / (2 * S * Math.tan(FOV / 2 * RAD)); const h = H(x, y) + .5; camera.fov = FOV; camera.aspect = W / HH; camera.position.set(x, h + Math.sin(PITCH) * dist, y + Math.cos(PITCH) * dist); camera.lookAt(x, h, y); camera.far = dist + 60; camera.near = Math.max(1, dist - 14); camera.setViewOffset(W, HH, (.5 - focus.x) * W, (.5 - focus.y) * HH, W, HH); camera.updateMatrixWorld(); fog.near = dist + 1; fog.far = dist + 24; }
  const project = (x, y, h = 0) => { v.set(x, H(x, y) + h, y).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * HH]; };
  const pick = (cx, cy) => { ndc.set(cx / W * 2 - 1, 1 - cy / HH * 2, .5).unproject(camera).sub(camera.position).normalize(); let t = (camera.position.y - .2) / -ndc.y; for (let i = 0; i < 5; i++) { const x = camera.position.x + ndc.x * t, y = camera.position.z + ndc.z * t; t = (camera.position.y - Math.max(-.2, H(x, y))) / -ndc.y; } return { x: camera.position.x + ndc.x * t, y: camera.position.z + ndc.z * t }; };

  // ---- quality: steps down by itself if the device cannot keep up ----
  let level = { low: 3, least: 4 }[quality] || 0, slow = 0, frames = 0, pr = 1; const setQ = () => { pr = Math.min(devicePixelRatio || 1, [2, 1.5, 1.15, 1, .6][level]); R.setPixelRatio(pr); R.setSize(W, HH, false); if (level < 2) post.size(W, HH, pr); pm.uniforms.k.value = HH * pr / (2 * Math.tan(FOV / 2 * RAD)); const m = level > 1 ? 1024 : 2048; if (sun.shadow.mapSize.x !== m) { sun.shadow.mapSize.set(m, m); sun.shadow.map?.dispose(); sun.shadow.map = null; } sun.castShadow = level < 3; for (const g of green.children) if (g.userData.small) g.visible = level < 3; };
  const watch = dt => { if (quality || document.hidden) return; frames++; if (dt > .027) slow++; if (frames >= 90) { if (slow > 55 && level < 4) { level++; setQ(); } frames = slow = 0; } };

  // how each far place colours the air: [zone, colour, how much, how much sun gets through]
  const MOOD = [['ash', '#6a3a2e', .45, 1], ['quarter', '#4f8a86', .5, .85], ['strand', '#343a4a', .75, .5]], mood = {}, storm = { next: 0, at: -9 };
  const look = new Vector3(), L = { sun: new Color(), sky: new Color(), gnd: new Color() };
  return {
    fx: (k, f) => FX[k]?.(f), shoot, project, pick, H, size(w, h, s) { W = w; HH = h; S = s; setQ(); },
    frame({ t, dt, cam, focus, ents, me, pos, dark, story }) {
      U.uTime.value = t; aimAt(cam.x, cam.y, focus); watch(dt);
      const [a, b, k] = dark < .5 ? [LIGHT[0], LIGHT[1], dark * 2] : [LIGHT[1], LIGHT[2], dark * 2 - 1], away = Math.max(0, 1 - Math.abs(dark - .5) * 2);
      sun.color.copy(L.sun.lerpColors(a.sun, b.sun, k)); sun.intensity = mix(a.k, b.k, k); hemi.color.lerpColors(a.sky, b.sky, k); hemi.groundColor.lerpColors(a.gnd, b.gnd, k); hemi.intensity = mix(a.h, b.h, k); fog.color.lerpColors(a.fog, b.fog, k); const zone = zoneAt(cam.x, cam.y); for (const [z, c, q] of MOOD) if (zone === z) mood[z] = Math.min(1, (mood[z] || 0) + dt * 1.2); else mood[z] = Math.max(0, (mood[z] || 0) - dt * 1.2); for (const [z, c, q, sunK] of MOOD) if (mood[z]) { fog.color.lerp(tmpC.set(c), q * mood[z] * (1 - dark * .6)); sun.intensity *= mix(1, sunK, mood[z]); }
      if (mood.strand > .5 && !calm) { if (t > storm.next) { storm.next = t + 9 + Math.random() * 14; storm.at = t; } const f = Math.max(0, 1 - (t - storm.at) / 1.1); hemi.intensity += f * f * 1.6; fog.color.lerp(tmpC.set('#a9bccb'), f * f * .4); } scene.background.copy(fog.color); RIM.power.value = mix(a.rim, b.rim, k); RIM.color.value.copy(sun.color); U.uGlow.value = clamp(dark * 1.6);
      const q = 24 / 2048, sx = Math.round(cam.x / q) * q, sy = Math.round(cam.y / q) * q, ext = clamp(Math.max(W, HH) / S * .62, 9, 17); sun.target.position.set(sx, 0, sy); sun.position.set(sx - 13 - away * 6, 17 - away * 6, sy + 5); const sc = sun.shadow.camera; if (sc.right !== ext) { sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 60; sc.updateProjectionMatrix(); }
      // lamps light up at dusk; only the nearest few are real lights
      const near = lit.map(p => [p, Math.hypot(p.x - cam.x, p.y - cam.y)]).filter(p => p[1] < 17).sort((x, y) => x[1] - y[1]); lamps.forEach((l, i) => { const p = near[i]?.[0]; l.intensity = p ? (p.k === 'vent' ? 5 : p.k === 'lamp' || p.k === 'shutter' ? 10 : 6) * (p.k === 'vent' ? .5 + dark * .5 : clamp(dark * 1.5)) * (.93 + Math.sin(t * 9 + i * 3) * .05) : 0; l.children[0].material.opacity = l.intensity / 16; l.children[0].scale.setScalar(p?.k === 'lamp' ? 2.8 : 1.8); if (p) { l.color.set(p.k === 'vent' ? '#ff6a2e' : '#ffb765'); l.position.set(p.x + (p.k === 'house' ? .2 : 0), H(p.x, p.y) + (p.k === 'vent' ? .5 : p.k === 'house' ? 1 : 1.9), p.y + (p.k === 'house' ? 1.9 : big.has(p.k) ? .9 : 0)); } });
      if (pos) { own.position.set(pos.x, H(pos.x, pos.y) + 1.9, pos.y + .7); own.intensity = 5.5 * clamp(dark * 1.4 - .2); } blaze *= Math.exp(-dt * 7); flash.intensity = blaze;
      for (const c of cast.values()) c.seen = false;
      const say = s => JSON.stringify(s);
      for (const n of NPCS) { const c = actor('n' + n.id, 'n', () => person(n.body || n.id, { form: n.form, dye: n.dye })), d = pos ? Math.hypot(pos.x - n.x, pos.y - n.y) : 99; pose(c, n.x, n.y, d < 5 ? Math.atan2(pos.x - n.x, pos.y - n.y) : n.x < 60 ? .5 : -.5, t, dt, { seed: n.x }); if (Math.hypot(n.x - cam.x, n.y - cam.y) > 26) c.body.group.visible = false; else c.body.group.visible = true; }
      for (const o of story?.ghosts || []) { const c = actor('g' + o.id, 'g', () => person(o.body, { form: o.form, dye: o.dye, ghost: true, armed: false })); pose(c, o.x, o.y, pos && Math.hypot(pos.x - o.x, pos.y - o.y) < 6 ? Math.atan2(pos.x - o.x, pos.y - o.y) : 0, t, dt, { seed: o.x }); }
      const want = new Set(); for (const [k, x, y] of story?.finds || []) { const id = k + x + ',' + y; want.add(id); if (!finds.has(id)) { const g = new THREE.Group(); for (const [geo, mat] of kit[k][0]) { const m = new THREE.InstancedMesh(geo, mat, 1); m.setMatrixAt(0, new THREE.Matrix4()); m.castShadow = true; g.add(m); } g.position.set(x, H(x, y), y); g.rotation.y = hash(Math.floor(x), Math.floor(y), 3) * .8 - .4; scene.add(g); finds.set(id, g); } if (Math.hypot(x - cam.x, y - cam.y) < 14 && Math.random() < dt * 5) spark(x + rnd(.4), y + rnd(.4), .3, { c: '#ffe6a0', vy: .7, s: .15, d: 1.3, slow: 1 }); }
      for (const [id, g] of finds) if (!want.has(id)) { scene.remove(g); finds.delete(id); }
      if (story?.linn) { const c = actor('linn', 'l' + story.hurt, () => person('linn', { hurt: story.hurt })), o = story.linn; pose(c, o.x, o.y, pos ? Math.atan2(pos.x - o.x, pos.y - o.y) : 0, t, dt, { seed: 5 }); }
      setDark(dark); let fine = 0;
      for (const e of ents.values()) {
        const aim = e.aim && t - e.aim.at < .9 ? e.aim.o : null; let dir = e.dir ?? (e.face < 0 ? -1.1 : 1.1); const vx = e.x - (e.lx ?? e.x), vy = e.y - (e.ly ?? e.y); e.lx = e.x; e.ly = e.y; if (aim) dir = Math.atan2(aim.x - e.x, aim.y - e.y); else if (e.moving && Math.hypot(vx, vy) > .004) dir = Math.atan2(vx, vy); e.dir = dir;
        let f = e.p && parseForm(e.form); if (f && wants(e.cls, f) && e !== me && e.id !== me?.id && (level > 2 || ++fine > CROWD)) f = { ...f, real: 0 };
        const c = e.p ? actor(e.id, e.cls + e.form + e.gear + say(e.look?.cloak || 0) + heroKey(e.cls, f), () => hero(e.cls, { form: f, look: e.look, gear: parseGear(e.gear) })) : actor(e.id, e.kind + (e.elite ? '*' : ''), () => { const c = creature(e.kind); if (e.elite) { c.group.scale.multiplyScalar(1.35); const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: '#ffb04a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .3 })); m.scale.setScalar(2.4); m.position.y = .5; c.group.add(m); } return c; });
        const hit = e.flash && e.flash !== c.flash; c.flash = e.flash; pose(c, e.x, e.y, dir, t, dt, { moving: e.moving, swing: e.swing, dead: e.dead, fast: e.fast, dash: e.dash, seed: e.seed, hit, wind: e.wind > t, breath: e.breath > t });
        c.x = e.x; c.y = e.y; c.mob = !e.p; if (!e.p && e.slow && Math.random() < dt * 14) spark(e.x + rnd(.4), e.y + rnd(.4), .2 + Math.random() * .6, { c: '#cfeeff', vy: .3, s: .14, d: .7 });
        if (e.p) { follow(c, e.dead ? null : e.look?.pet || null, e.x, e.y, t, dt); if (e.look?.aura && !e.dead && Math.random() < dt * 16) { const col = COSMETICS[e.look.aura].color; e.look.aura === 'leaves' ? spark(e.x + rnd(.7), e.y + rnd(.7), 1.9, { c: ['#e8743b', '#d99a2c', '#b5422a'][Math.floor(Math.random() * 3)], kind: 2, vy: -.75, drag: 0, sway: Math.random() * 9 + 1, s: .17, s1: .13, d: 2.2, slow: 1 }) : spark(e.x + rnd(.3), e.y + rnd(.3), .05, { c: Math.random() < .4 ? '#ffc65a' : col, vy: .8 + Math.random(), sway: Math.random() * 9 + 1, s: .17, d: 1.2 }); } if (e.fast && e.moving && Math.random() < dt * 30) spark(e.x, e.y, .1, { c: '#d9ceb0', kind: 0, a: .4, vy: .4, s: .2, s1: .5, d: .5 }); }
      }
      for (const [id, c] of cast) if (!c.seen) { cast.delete(id); if (c.pet) { scene.remove(c.pet.group); c.pet.dispose(); } if (c.mob && Math.hypot(c.x - cam.x, c.y - cam.y) < 12) leaving.push({ c, age: 0 }); else { scene.remove(c.body.group); c.body.dispose(); } }
      for (let i = leaving.length - 1; i >= 0; i--) { const l = leaving[i], g = l.c.body.group; l.age += dt * 1.8; if (l.age >= 1) { scene.remove(g); l.c.body.dispose(); leaving.splice(i, 1); continue; } g.rotation.z = Math.min(1.4, l.age * 3); g.position.y -= dt * .5 * l.age; g.scale.multiplyScalar(1 - dt * 1.6 * l.age); }
      if (story) { const s = story.bridge; broken.visible = s !== 'seed'; whole.visible = s === 'seed'; cart.visible = s === 'open'; cart.position.y = -.08 + Math.sin(t * 2) * .015; rope.visible = !!story.rope; mark.visible = !!story.mark; drops.visible = !!story.trail; if (s === 'open') { const c = actor('hang', 'h', () => person('linn', {})); pose(c, B.x - .55, B.y + .1, .4, t, dt, { seed: 2 }, -.55 - H(B.x - .55, B.y + .1) + bridge.position.y + Math.sin(t * 2) * .03); }
        for (const [x, y, h, n] of story.steam) if (Math.hypot(x - cam.x, y - cam.y) < 13 && Math.random() < dt * n) spark(x + rnd(.3), y + rnd(.2), h, { c: dark > .6 ? '#8fa3ad' : '#eef0e8', kind: 0, a: .32, vy: .55, vx: .12, drag: .2, s: .3, s1: 1.2, d: 2.6, slow: 1 }); }
      for (const w of wheels) w.rotation.x = t * .7;
      for (const p of chimneys) if (Math.random() < dt * (p.k === 'kiln' ? 6 : 2.5) && Math.hypot(p.x - cam.x, p.y - cam.y) < 15) { const [x, y, h] = p.k === 'kiln' ? [p.x + .1, p.y - 1.2, 2.7] : p.k === 'mill' ? [p.x - 1.5, p.y - 2.9, 4.4] : [p.x + 1.05, p.y - 1.95, 4.1]; spark(x, y, h, { c: dark > .6 ? '#5a6470' : p.k === 'kiln' ? '#8d8480' : '#d5d3ca', kind: 0, a: .28, vx: .35, vy: .8, drag: .15, s: .35, s1: 1.3, d: 3.4, slow: 1 }); }
      if (zone === 'strand') for (let i = Math.random() < dt * 90 - Math.floor(dt * 90) ? -1 : 0; i < Math.floor(dt * 90); i++) spark(cam.x + rnd(11), cam.y + rnd(9), 5 + Math.random() * 3, { c: '#b9ccd8', a: .55, vx: 2.5, vy: -13, drag: 0, s: .07, s1: .05, d: .5 });
      if (zone === 'quarter' && Math.random() < dt * 7) spark(cam.x + rnd(9), cam.y + rnd(8), .2, { c: '#7fe0d0', vy: .35, sway: Math.random() * 9 + 1, s: .11, a: .8, d: 3.4, slow: 1 });
      // weather: leaves, embers, moths and lake mist drifting past
      if (Math.random() < dt * 9) { const x = cam.x + rnd(9), y = cam.y + rnd(8); if (zone === 'ash') spark(x, y, Math.random() * 2, { c: '#ff8a3a', vy: .5 + Math.random() * .6, sway: Math.random() * 9 + 1, s: .1, d: 3, slow: 1 }); else if (dark > .55) spark(x, y, .4 + Math.random() * 1.2, { c: '#ffe08a', vy: .08, sway: Math.random() * 9 + 1, s: .1, a: .8, d: 3.5, slow: 1 }); else if (!['ruins', 'quarter', 'strand'].includes(zone)) spark(x, y, 3.5 + Math.random(), { c: ['#c4501f', '#d99a2c', '#dd7a34', '#8b9440'][Math.floor(Math.random() * 4)], kind: 2, vx: .7, vz: .2, vy: -.65, drag: 0, sway: Math.random() * 9 + 1, s: .14, s1: .12, d: 5.5, slow: 1 }); }
      if (Math.random() < dt * 5) { const x = cam.x + rnd(11), y = cam.y + rnd(9), t0 = world.tile[Math.floor(clamp(y, 0, N - 1)) * N + Math.floor(clamp(x, 0, N - 1))]; if (t0 < 2 || zone === 'quarter' || zone === 'ruins' || zone === 'moor') spark(x, y, .5, { c: dark > .5 ? '#5f7a8c' : '#dfe6e0', kind: 0, a: t0 < 2 ? .13 : .07, vx: .25, s: 3, s1: 5, d: 7, slow: 1 }); }
      stepShots(dt); stepParts(dt, t);
      if (pos) { look.set(pos.x, H(pos.x, pos.y) + .8, pos.y).applyMatrix4(camera.matrixWorldInverse); U.uHero.value.set(-look.x, -look.y, -look.z); } else U.uHero.value.z = -999;
      if (level < 2) post.render(scene, camera, dark); else { R.setRenderTarget(null); R.render(scene, camera); }
    },
    clear() { for (const c of cast.values()) { scene.remove(c.body.group); c.body.dispose(); if (c.pet) scene.remove(c.pet.group); } cast.clear(); },
    stats: () => ({ level, calls: R.info.render.calls, tris: R.info.render.triangles }),
  };
}

// ---- a hero on its own: the creator, the Hero panel and the class cards ----
export function createPortrait() {
  const canvas = document.createElement('canvas'); let R; try { R = renderer(canvas, true); } catch { return null; }
  canvas.className = 'portrait'; canvas.setAttribute('aria-label', 'Your hero. Drag to turn.'); canvas.setAttribute('role', 'img');
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 30), key = new THREE.DirectionalLight('#ffdcae', 3.6), back = new THREE.DirectionalLight('#8fc4cf', 1.3); key.position.set(-2.5, 3.5, 4); back.position.set(3, 2.5, -4); scene.add(key, back, new THREE.HemisphereLight('#b9ccd0', '#6a5240', 2));
  let body = null, sig = '', spin = .35, drag = null, last = performance.now(), swing = 0, on = false, w = 0, h = 0;
  const set = (cls, form, look = {}, gear) => { const s = JSON.stringify([cls, form, look.cloak, gear, heroKey(cls, form)]); if (s === sig) return; if (wants(cls, form) && heroKey(cls, form) === 'c') { const f = { ...form }; loadDetail().then(ok => { if (ok && sig === s) set(cls, f, look, gear); }); } sig = s; if (body) { scene.remove(body.group); body.dispose(); } body = hero(cls, { form, look, gear }); scene.add(body.group); };
  const draw = (t, dt, W, HH, pr, close = 0) => { if (w !== W || h !== HH) { w = W; h = HH; R.setPixelRatio(pr); R.setSize(W, HH, false); } cam.aspect = W / HH; const tall = 2.35, d = tall / (2 * Math.tan(12 * RAD)) * Math.max(1, 1.02 / cam.aspect); cam.position.set(0, 1.15 + close * .35, d * (1 - close * .5)); cam.lookAt(0, .95 + close * .5, 0); cam.updateProjectionMatrix(); body.group.rotation.y = spin; body.update(t, dt, { swing, seed: 1 }); R.render(scene, cam); };
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, s: spin, far: 0 }; try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ } });
  canvas.addEventListener('pointermove', e => { if (drag) { spin = drag.s + (e.clientX - drag.x) * .012; drag.far = Math.max(drag.far, Math.abs(e.clientX - drag.x)); } });
  canvas.addEventListener('pointerup', () => { if (drag && drag.far < 5) swing = 1; drag = null; });
  const loop = ms => { if (!canvas.isConnected || !canvas.clientWidth) { on = false; return; } requestAnimationFrame(loop); const dt = Math.min(.05, (ms - last) / 1000); last = ms; swing = Math.max(0, swing - dt * 3); if (body) draw(ms / 1000, dt, canvas.clientWidth, canvas.clientHeight, Math.min(2, devicePixelRatio || 1)); };
  return { canvas, set, start() { if (!on) { on = true; last = performance.now(); requestAnimationFrame(loop); } }, act() { swing = 1; },
    card(cls, form, to, size) { const s = spin; set(cls, form, {}, [2, 2, 0]); spin = .45; for (let i = 0; i < 12; i++) body.update(i * .05, .05, {}); draw(.6, .05, size, size, 1, .55); to.drawImage(canvas, 0, 0, size, size); spin = s; w = 0; } };
}
