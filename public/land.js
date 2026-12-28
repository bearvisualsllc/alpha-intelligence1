// The island in 3D: rolling painted ground, water, and scenery. Built once from the shared map, so what
// you see always matches what the server lets you walk through.
import * as THREE from './lib/three.js';
import { N, T, TOWN, LAIR, QUARTER, WRECK, hash, noise } from './shared/world.js';
import { groundPixels, leafCluster, tiled, LAYERS } from './paint.js';
import { places } from './places.js';
const { Color, Vector3, Matrix4, Quaternion, Euler } = THREE, TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const WATER = -.2;
const G = 2, V = N * G + 1; // two height samples per tile

let heights;
export function buildHeights(w) {
  const t = (x, y) => x < 0 || y < 0 || x >= N || y >= N ? 0 : w.tile[y * N + x], low = [-1.3, -.6, .0, .1];
  const dry = new Float32Array(N * N); // how far from water, 0 to 1
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let d = 6; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) if (t(x + i, y + j) < 2) d = Math.min(d, Math.hypot(i, j)); dry[y * N + x] = d < 2 ? 0 : (d - 2) / 4; }
  heights = new Float32Array(V * V); const big = w.props.filter(p => p.big);
  for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
    const x = i / G, y = j / G; let s = 0, k = 0, dr = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = Math.floor(x + a * .75), Y = Math.floor(y + b * .75), q = a || b ? 1 : 2; s += low[Math.min(3, t(X, Y))] * q; dr += (dry[clamp(Y, 0, N - 1) * N + clamp(X, 0, N - 1)] || 0) * q; k += q; }
    const d = Math.hypot(x - TOWN.x, y - TOWN.y), ramp = clamp((d - 11) / 9) * clamp((Math.hypot(x - LAIR.x, y - LAIR.y) - 6) / 6) * dr / k * clamp((Math.hypot(x - QUARTER.x, y - QUARTER.y) - 24) / 8 + .12) * clamp((Math.hypot(x - WRECK.x, y - WRECK.y) - 6) / 6) * big.reduce((s, p) => Math.min(s, clamp((Math.hypot(x - p.x, y - p.y + p.big / 2) - 3) / 3)), 1); // level ground under buildings and in the drowned streets
    heights[j * V + i] = s / k + (noise(x / 12, y / 12, 71) * 2.1 + noise(x / 5, y / 5, 72) * .45 - .5) * ramp * ramp;
  }
  return heights;
}
export function H(x, y) {
  const X = clamp(x * G, 0, V - 1.001), Y = clamp(y * G, 0, V - 1.001), i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, o = j * V + i;
  return heights[o] * (1 - u) * (1 - v) + heights[o + 1] * u * (1 - v) + heights[o + V] * (1 - u) * v + heights[o + V + 1] * u * v;
}

// Values every scenery shader shares.
export const U = { uTime: { value: 0 }, uHero: { value: new Vector3(0, 0, -999) }, uGlow: { value: 0 } };
const NOISE = 'float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}\n';
// sway: how much the wind moves it. see: fades out where it would hide the hero. round: soft, crown-shaped light.
export function scenery(opts, { sway = 0, see = true, glow = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: .95, vertexColors: true, ...opts });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      ${sway ? `vec3 wp = (modelMatrix * instanceMatrix * vec4(position,1.)).xyz; float gust = sin(uTime*1.3 + wp.x*.45 + wp.z*.3) + .5*sin(uTime*3.1 + wp.x*1.7 + wp.y*2.);
      transformed.x += gust * ${sway.toFixed(3)} * max(0., position.y); transformed.z += gust * ${(sway * .5).toFixed(3)} * max(0., position.y);` : ''}`);
    s.fragmentShader = 'uniform vec3 uHero; uniform float uGlow; uniform float uTime;\n' + s.fragmentShader
      .replace('#include <clipping_planes_fragment>', see ? `#include <clipping_planes_fragment>
      if (vViewPosition.z < uHero.z - 1.) { float d = length(vViewPosition.xy / vViewPosition.z * uHero.z - uHero.xy); float a = smoothstep(.7, 2., d);
        if (a < .98 && fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(.0671, .00583)))) > a * .85 + .12) discard; }` : '#include <clipping_planes_fragment>')
      .replace('#include <normal_fragment_begin>', sway ? 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;' : '#include <normal_fragment_begin>')
      .replace('#include <emissivemap_fragment>', glow ? 'totalEmissiveRadiance = diffuseColor.rgb * (.25 + uGlow * 2.2);' : '');
  };
  m.customProgramCacheKey = () => `sc${sway}${see}${glow}`;
  return m;
}
const texture = (c, rep) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

// ---- ground and water ----
export function ground(w) {
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(V * V * 3), idx = [];
  for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) pos.set([i / G, heights[j * V + i], j / G], (j * V + i) * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const C = 30, group = new THREE.Group(); // in blocks, so only the visible ones are drawn
  const all = new THREE.BufferGeometry(); all.setAttribute('position', geo.attributes.position);
  const full = []; for (let j = 0; j < V - 1; j++) for (let i = 0; i < V - 1; i++) { const o = j * V + i; full.push(o, o + V, o + 1, o + 1, o + V, o + V + 1); }
  all.setIndex(full); all.computeVertexNormals();
  const px = groundPixels(), layers = new THREE.DataArrayTexture(px.data, px.size, px.size, LAYERS.length);
  Object.assign(layers, { format: THREE.RGBAFormat, colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  const a = new Uint8Array(N * N * 4), b = new Uint8Array(N * N * 4), slot = { [T.GRASS]: [a, 0], [T.HEATHER]: [a, 1], [T.RUIN]: [a, 2], [T.ASH]: [a, 3], [T.SAND]: [b, 0], [T.SHALLOW]: [b, 0], [T.DEEP]: [b, 0], [T.PATH]: [b, 1], [T.PLAZA]: [b, 2], [T.BLACK]: [b, 3] };
  for (let i = 0; i < N * N; i++) { const [q, k] = slot[w.tile[i]]; q[i * 4 + k] = 255; }
  const wt = d => { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  const mat = new THREE.MeshStandardMaterial({ roughness: .97 }), wa = wt(a), wb = wt(b), shade = contact(w);
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { layers: { value: layers }, wa: { value: wa }, wb: { value: wb }, shade: { value: shade }, uTime: U.uTime });
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = 'varying vec3 vW; uniform mediump sampler2DArray layers; uniform sampler2D wa, wb, shade; uniform float uTime;\n' + NOISE + s.fragmentShader.replace('#include <map_fragment>', `
      vec2 p = vW.xz, gx = dFdx(p), gy = dFdy(p);
      vec2 q = p + (vec2(nn(p*1.3), nn(p*1.3+9.)) - .5) * 1.1 + (vec2(nn(p*4.), nn(p*4.+5.)) - .5) * .35;
      vec4 A = texture2D(wa, q/${N}.), B = texture2D(wb, q/${N}.); float w[8]; w[0]=A.r; w[1]=A.g; w[2]=A.b; w[3]=A.a; w[4]=B.r; w[5]=B.g; w[6]=B.b; w[7]=B.a;
      vec3 col = vec3(0.); float sum = 0.;
      for (int i = 0; i < 8; i++) { if (w[i] < .02) continue; float k = i == 6 ? .27 : .21;
        vec3 c = textureGrad(layers, vec3(p*k, float(i)), gx*k, gy*k).rgb;
        if (i != 6) { vec2 r = mat2(.8,.6,-.6,.8)*p*k*.43; c = mix(c, textureGrad(layers, vec3(r, float(i)), gx*k*.43, gy*k*.43).rgb, .45); }
        float h = pow(w[i], 3.) * (.35 + dot(c, vec3(1.2))); col += c*h; sum += h; }
      col /= max(sum, .0001);
      float big = nn(p*.09)*.6 + nn(p*.27+3.)*.4; col *= mix(vec3(.74,.84,.86), vec3(1.2,1.12,.92), big);
      col = mix(col, col*vec3(.5,.62,.6), smoothstep(${(WATER + .16).toFixed(2)}, ${(WATER - .02).toFixed(2)}, vW.y));
      col *= 1. - texture2D(shade, p/${N}.).r * .62;
      col *= mix(1., .66, smoothstep(.5, .72, nn(p*.075 + vec2(uTime*.035, uTime*.016))*.7 + nn(p*.19 + vec2(uTime*.05, 0.))*.3));
      if (vW.y < ${(WATER + .02).toFixed(2)}) { float ca = 1. - abs(nn(p*2.3 + uTime*.3) - nn(p*2.7 - uTime*.27 + 4.))*7.; col += vec3(.1,.15,.13) * max(0., ca) * smoothstep(-.9, ${WATER.toFixed(2)}, vW.y); }
      diffuseColor.rgb = col;`);
  };
  for (let cy = 0; cy < V - 1; cy += C) for (let cx = 0; cx < V - 1; cx += C) {
    const g = new THREE.BufferGeometry(), P = [], M = [], I = [], n = C + 1;
    for (let j = cy; j <= cy + C; j++) for (let i = cx; i <= cx + C; i++) { const o = Math.min(j, V - 1) * V + Math.min(i, V - 1); for (let k = 0; k < 3; k++) { P.push(pos[o * 3 + k]); M.push(all.attributes.normal.array[o * 3 + k]); } }
    for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const o = j * n + i; I.push(o, o + n, o + 1, o + 1, o + n, o + n + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); g.setIndex(I);
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; group.add(m);
  }
  return group;
}
// Soft shade where things meet the ground: painted once, costs nothing per frame.
function contact(w) {
  const K = 6, c = Object.assign(document.createElement('canvas'), { width: N * K, height: N * K }), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.scale(K, K);
  const spot = (x, y, r, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,0,0,${a})`); q.addColorStop(.45, `rgba(255,0,0,${a * .6})`); q.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  for (const p of w.props) {
    if (p.k === 'house' || p.big) { const W = p.k === 'house' ? 4 : 4.4, D = p.big || 3; g.save(); g.filter = 'blur(5px)'; g.fillStyle = 'rgba(255,0,0,.95)'; g.fillRect(p.x - W / 2 - .3, p.y - D - .2, W + .6, D + .7); g.restore(); spot(p.x, p.y - D / 2, 4.6, .5); }
    else if (p.k === 'oak' || p.k === 'pine') spot(p.x, p.y, 1.9, .7); else if (['rock', 'pillar', 'dead', 'needle', 'rib', 'well', 'stall', 'crates', 'barrel', 'dam', 'bell', 'winch', 'gate'].includes(p.k)) spot(p.x, p.y - .1, 1.15, .75);
  }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t;
}
export function water(sky) {
  const depth = new THREE.DataTexture(new Float32Array(heights), V, V, THREE.RedFormat, THREE.FloatType); depth.needsUpdate = true;
  const hd = new Uint16Array(heights.length); for (let i = 0; i < hd.length; i++) hd[i] = THREE.DataUtils.toHalfFloat(heights[i]);
  const d2 = new THREE.DataTexture(hd, V, V, THREE.RedFormat, THREE.HalfFloatType); d2.minFilter = d2.magFilter = THREE.LinearFilter; d2.needsUpdate = true; depth.dispose();
  const mat = new THREE.MeshStandardMaterial({ roughness: .22, metalness: 0, transparent: true });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: U.uTime, hmap: { value: d2 }, uSky: { value: sky } });
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = 'varying vec3 vW; uniform float uTime; uniform sampler2D hmap; uniform vec3 uSky;\n' + NOISE + s.fragmentShader
      .replace('#include <map_fragment>', `vec2 p = vW.xz; vec2 uv = (p*${G}.+.5)/${V}.; bool inside = uv.x>0.&&uv.y>0.&&uv.x<1.&&uv.y<1.;
        float dep = ${WATER.toFixed(2)} - (inside ? texture2D(hmap, uv).r : -1.3);
        float n1 = nn(p*.8 + vec2(uTime*.16, uTime*.1)), n2 = nn(p*2.1 - vec2(uTime*.2, uTime*.05));
        vec3 c = mix(vec3(.13,.34,.34), vec3(.03,.13,.17), smoothstep(.05, 1., dep));
        c = mix(c, uSky, .16 + .3*smoothstep(.45, .8, n1*.6+n2*.4));
        float foam = smoothstep(.62, .78, sin(dep*22. - uTime*1.1 + n2*3.)*.5+.5) * smoothstep(.3, .02, dep) + smoothstep(.05, .0, dep);
        float gl = nn(p*5.5 + vec2(uTime*.9, uTime*.35)) * nn(p*6.7 - vec2(uTime*.6, uTime*.8)); c += (uSky*1.6 + .25) * smoothstep(.62, .82, gl) * smoothstep(.1, .5, dep);
        c = mix(c, vec3(.75,.82,.76), clamp(foam*.55, 0., .6)); diffuseColor.rgb = c; diffuseColor.a = clamp(.35 + dep*2.2, 0., .94);`)
      .replace('#include <normal_fragment_maps>', `vec2 e = vec2(nn(p*2.6+uTime*.35)-nn(p*2.6+vec2(.6,0.)+uTime*.35), nn(p*2.6+7.-uTime*.3)-nn(p*2.6+vec2(7.,7.6)-uTime*.3));
        normal = normalize(normal + (viewMatrix*vec4(e.x*.35, 0., e.y*.35, 0.)).xyz);`);
  };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(320, 320).rotateX(-Math.PI / 2), mat); m.position.set(N / 2, WATER, N / 2); m.receiveShadow = true; return m;
}

// ---- building blocks ----
// Every shape is coloured per corner: darker towards the ground, with a little variation, like brushwork.
export function part(geo, col, { at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], low = .72, y0 = 0, y1 = 1, jit = 0 } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...rot)), new Vector3(...(typeof scale === 'number' ? [scale, scale, scale] : scale))));
  const p = g.attributes.position, c = new Float32Array(p.count * 3), base = new Color(col), q = new Color();
  for (let i = 0; i < p.count; i++) { const k = low + (1 - low) * clamp((p.getY(i) - y0) / (y1 - y0)), n = 1 + (hash(Math.round(p.getX(i) * 50), Math.round(p.getY(i) * 50 + p.getZ(i) * 90), 5) - .5) * jit; q.copy(base).multiplyScalar(k * n); c.set([q.r, q.g, q.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(k)) g.deleteAttribute(k);
  return g;
}
const tile2 = (g, u, v = 1) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v); return g; };
export const merge = l => THREE.mergeGeometries(l);
const cyl = (r0, r1, h, n = 8) => new THREE.CylinderGeometry(r0, r1, h, n).translate(0, h / 2, 0);
function rough(r, seed, sq = .75, det = 1) { // a boulder
  const g = new THREE.IcosahedronGeometry(r, det), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .78 + hash(Math.round(x * 40) + 7, Math.round(y * 40) * 3 + Math.round(z * 40), seed) * .42; p.setXYZ(i, x * k, y * k * sq, z * k); }
  g.computeVertexNormals(); return g;
}
// Leaves are many small painted cards whose lighting follows the whole crown, which is what makes it look soft.
function crown(blobs, n, size, seed, tint) {
  const P = [], M = [], UV = [], C = [], r = (() => { let i = 0; return () => hash(++i, seed, 91); })(), v = new Vector3(), q = new Quaternion(), c = new Color(), up = new Vector3(0, 1, 0);
  const total = blobs.reduce((s, b) => s + b[3] ** 2, 0), top = Math.max(...blobs.map(b => b[1] + b[3])), bot = Math.min(...blobs.map(b => b[1] - b[3]));
  for (const [bx, by, bz, br] of blobs) for (let i = 0; i < n * br * br / total; i++) {
    const a = r() * TAU, u = r() * 1.7 - .7, s = Math.sqrt(Math.max(0, 1 - u * u)), d = new Vector3(Math.cos(a) * s, u, Math.sin(a) * s), o = new Vector3(bx, by, bz).addScaledVector(d, br * (.72 + r() * .28));
    q.setFromUnitVectors(new Vector3(0, 0, 1), d.clone().lerp(new Vector3(r() - .5, r() - .1, r() - .2), .5).normalize()); const S = size * (.75 + r() * .5), rz = r() * TAU, nrm = d.clone().lerp(up, .25).normalize();
    const k = (.5 + .55 * clamp((o.y - bot) / (top - bot))) * (.88 + r() * .24); c.set(tint[Math.floor(r() * tint.length)]).multiplyScalar(k);
    for (const [x, y, uu, vv] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, -1, 0, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) { v.set(x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz), 0).multiplyScalar(S / 2).applyQuaternion(q).add(o); P.push(v.x, v.y, v.z); M.push(nrm.x, nrm.y, nrm.z); UV.push(uu, vv); C.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', M, 3], ['uv', UV, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); return g;
}
const limb = (pts, r0, r1, col) => { // a bending, tapering branch
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new Vector3(...p))), g = new THREE.TubeGeometry(curve, 6, 1, 6), p = g.attributes.position, c = new Vector3();
  for (let i = 0; i < p.count; i++) { const k = Math.floor(i / 7) / 6; curve.getPointAt(k, c); const r = r0 + (r1 - r0) * k; p.setXYZ(i, c.x + (p.getX(i) - c.x) * r, c.y + (p.getY(i) - c.y) * r, c.z + (p.getZ(i) - c.z) * r); }
  return part(g, col, { y1: 1.4, low: .6, jit: .25 });
};

export function kits() {
  const bark = scenery({ side: THREE.FrontSide }), stone = scenery({ flatShading: true }), leaf = c => scenery({ map: texture(c), alphaTest: .45, side: THREE.DoubleSide, roughness: 1 }, { sway: .018 });
  const broad = leaf(leafCluster(['#a9a9a9', '#d2d2d2', '#ffffff'])), needle = leaf(leafCluster(['#9a9a9a', '#c8c8c8', '#ffffff'], true));
  const plaster = scenery({ map: texture(tiled('plaster'), 1) }), wood = scenery({ map: texture(tiled('wood'), 1) }), roof = scenery({ map: texture(tiled('roof'), 1) }), wall = scenery({ map: texture(tiled('stone'), 1) }), lit = scenery({}, { glow: true });
  const kit = {};
  const autumn = [['#c4501f', '#dd6f27', '#a83a1c', '#e88f34'], ['#6f7d33', '#8b9440', '#58692f', '#a5a04a'], ['#d99a2c', '#edb94a', '#c07f22', '#e0a838']];
  kit.oak = autumn.map((t, i) => { const s = [1, 1.12, .95][i];
    return [[merge([limb([[0, -.2, 0], [.05, .6, .03], [-.04, 1.3, 0], [.05, 2, .1]], .19 * s, .09, '#5a4334'), limb([[0, .95, 0], [.4, 1.5, .1], [.75, 1.85, .2]], .09, .03, '#5a4334'), limb([[0, 1.05, 0], [-.4, 1.55, -.15], [-.7, 2, -.2]], .085, .03, '#5a4334'), limb([[0, .05, 0], [.22, -.02, .16], [.45, -.12, .3]], .11, .04, '#4a382c'), limb([[0, .05, 0], [-.25, -.02, .1], [-.42, -.12, .2]], .1, .04, '#4a382c')]), bark],
      [crown([[0, 2.35 * s, 0, .85 * s], [.68, 2 * s, .2, .58], [-.66, 2.08 * s, -.12, .6], [.1, 1.95 * s, .55, .52], [-.1, 2.2 * s, -.6, .55]], 150, .62, 20 + i, t), broad]]; });
  kit.pine = [0, 1, 2].map(i => { const h = [3.4, 4.1, 2.9][i], b = []; for (let k = 0; k < 7; k++) { const y = .75 + k * (h - .9) / 7, r = (1 - k / 7.4) * .98; const n = Math.max(3, Math.round(r * 8)); for (let j = 0; j < n; j++) { const a = j / n * TAU + k; b.push([Math.cos(a) * r * .62, y, Math.sin(a) * r * .62, .3 + r * .16]); } }
    return [[limb([[0, -.2, 0], [.02, 1, 0], [0, h - .2, 0]], .15, .03, '#4a382d'), bark], [crown(b, 175, .56, 30 + i, [['#3e6350', '#4d7359', '#33564a'], ['#46684a', '#5a7a52', '#395a44'], ['#3a5d54', '#4a6f60', '#2f5049']][i]), needle]]; });
  kit.rock = [0, 1, 2].map(i => [[merge([part(rough(.55, i + 1), '#838a86', { at: [0, .16, 0], y1: .5, low: .55, jit: .2 }), part(rough(.3, i + 5), '#777f7a', { at: [.5, .06, .22], y1: .4, low: .55, jit: .2 }), part(rough(.42, i + 1, .5), '#66783f', { at: [-.06, .3, -.04], y1: .5, jit: .3 })]), stone]]);
  const column = new THREE.LatheGeometry([[.3, 0], [.3, .12], [.24, .16], [.21, .3], [.19, 1.6]].map(p => new THREE.Vector2(...p)), 10);
  kit.pillar = [2.3, 1.4, .8].map((h, i) => [[merge([part(new THREE.BoxGeometry(.8, .22, .8), '#8d9689', { at: [0, .05, 0], low: .6, y1: .3 }), part(column.clone(), '#a5ad9f', { scale: [1, h / 1.7, 1], low: .55, jit: .15 }), i === 0 ? part(new THREE.BoxGeometry(.62, .2, .62), '#b0b7a8', { at: [0, h - .06, 0], rot: [.05, .2, .04] }) : part(rough(.24, 9 + i), '#a5ad9f', { at: [0, h - .1, 0] }), part(rough(.24, 12), '#8d9689', { at: [.55, .03, .3], low: .5 }), part(rough(.27, 14, .7), '#567044', { at: [-.12, h * .45, .1], scale: [.8, 1.2, .8], jit: .3 })]), stone]]);
  kit.dead = [0, 1, 2].map(i => [[merge([limb([[0, -.2, 0], [.04, .7, 0], [-.12, 1.5, .1], [-.05, 2.2, .05]], .15, .03, '#3a2f30'), limb([[0, .8, 0], [.4, 1.25, .1 * i], [.5, 1.9, 0]], .07, .02, '#3a2f30'), limb([[-.05, 1.1, 0], [-.45, 1.5, -.1], [-.7, 1.6, .1 * i]], .06, .015, '#3a2f30')]), bark]]);
  kit.vent = [[[merge([0, 1, 2, 3, 4, 5].map(i => part(rough(.26, i + 20), '#3b2f31', { at: [Math.cos(i) * .45, .06, Math.sin(i) * .45], low: .5, y1: .4 }))), stone], [part(new THREE.CircleGeometry(.42, 12), '#ff7a33', { at: [0, .09, 0], rot: [-Math.PI / 2, 0, 0], low: 1 }), lit]]];
  const iron = '#7c827d';
  kit.lamp = [[[merge([part(cyl(.05, .08, 1.7, 6), iron), part(cyl(.13, .16, .18, 6), iron, {}), part(new THREE.ConeGeometry(.23, .2, 6), iron, { at: [0, 2.14, 0] }), part(cyl(.13, .09, .06, 6), iron, { at: [0, 1.7, 0] })]), wood], [part(cyl(.13, .1, .3, 6), '#ffc877', { at: [0, 1.75, 0], low: 1 }), lit]]];
  kit.well = [[[merge([part(new THREE.TorusGeometry(.68, .16, 6, 18), '#e2e0d2', { at: [0, .56, 0], rot: [Math.PI / 2, 0, 0], low: .8 }), part(new THREE.CylinderGeometry(.76, .82, .6, 16, 1, true), '#dcd9ca', { at: [0, .28, 0], low: .65, y1: .6 })]), wall], [merge([part(new THREE.CircleGeometry(.6, 16), '#1c4a50', { at: [0, .42, 0], rot: [-Math.PI / 2, 0, 0] })]), wood],
    [merge([part(cyl(.06, .07, 1.75, 6), '#b8936f', { at: [-.68, .4, 0] }), part(cyl(.06, .07, 1.75, 6), '#b8936f', { at: [.68, .4, 0] }), part(cyl(.06, .06, 1.4, 6), '#c2a07c', { at: [.7, 1.62, 0], rot: [0, 0, Math.PI / 2] }), part(cyl(.012, .012, .7, 4), '#c9b68c', { at: [0, .95, 0] }), part(cyl(.13, .1, .22, 8), '#c2a07c', { at: [0, .78, 0] })]), wood],
    [merge([1, -1].map(s => part(new THREE.BoxGeometry(1.25, .07, 1.5), '#a9654a', { at: [s * .47, 2.28, 0], rot: [0, 0, -s * .62], y0: 1.7, y1: 2.6 }))), roof]]];
  const house = c => {
    const gable = new THREE.Shape(); gable.moveTo(-1.35, 0); gable.lineTo(1.35, 0); gable.lineTo(0, 1.45); gable.closePath();
    const g3 = s => part(new THREE.ExtrudeGeometry(gable, { depth: .08, bevelEnabled: false }), '#dfd0ae', { at: [s * 1.78 - (s < 0 ? 0 : .08), 1.75, 0], rot: [0, Math.PI / 2, 0], low: 1 });
    const beam = (x, y, z, w, h, d, r = 0) => part(new THREE.BoxGeometry(w, h, d), '#c4a27e', { at: [x, y, z], rot: [0, 0, r], y1: 1.7, low: .75 }), beams = [];
    for (const z of [1.37, -1.37]) { for (const x of [-1.76, -.58, .6, 1.76]) beams.push(beam(x, 1.05, z, .14, 1.45, .1)); beams.push(beam(0, 1.72, z, 3.7, .15, .12), beam(0, .42, z, 3.7, .13, .1), beam(-1.17, 1.05, z, 1.3, .1, .07, .85), beam(1.18, 1.32, z, 1.1, .1, .08)); }
    for (const x of [1.82, -1.82]) { beams.push(beam(x, 1.72, 0, .12, .15, 2.8), beam(x, 1.05, 0, .1, 1.4, .13), beam(x, 2.4, 0, .1, 1.35, .12)); }
    const win = [[-1.17, 1.37], [1.18, 1.37]];
    return [[merge([part(new THREE.BoxGeometry(3.6, 1.4, 2.7), '#dfd0ae', { at: [0, 1.05, 0], y1: 1.7, low: .66 }), g3(1), g3(-1)]), plaster],
      [merge([part(new THREE.BoxGeometry(3.8, .5, 2.9), '#a9a698', { at: [0, .15, 0], y1: .4, low: .55 }), part(new THREE.BoxGeometry(.55, 2.2, .55), '#d6d2c2', { at: [1.05, 2.9, -.5], low: 1 })]), wall],
      [merge([...beams, part(new THREE.BoxGeometry(.72, 1.15, .1), '#d08a58', { at: [0, .85, 1.36], y1: 1.5 }), ...win.flatMap(([x, z]) => [beam(x, 1.05, z + .04, .56, .06, .08), beam(x, 1.3, z + .02, .62, .08, .1), beam(x, .78, z + .05, .7, .08, .16), beam(x, 1.05, z + .04, .05, .5, .08)])]), wood],
      [merge([1, -1].map(s => tile2(part(new THREE.BoxGeometry(4.3, .1, 2.05), c, { at: [0, 2.42, s * .82], rot: [s * .82, 0, 0], y0: 1.4, y1: 3.4, low: .7 }), 1.5, .75)).concat(part(new THREE.BoxGeometry(4.36, .14, .2), c, { at: [0, 3.13, 0], low: .8 }))), roof],
      [merge([...win.map(([x, z]) => part(new THREE.PlaneGeometry(.5, .5), '#ffbe6a', { at: [x, 1.04, z + .02], low: 1 })), part(new THREE.PlaneGeometry(.5, .5), '#ffbe6a', { at: [1.84, 1.1, .65], rot: [0, Math.PI / 2, 0], low: 1 })]), lit]];
  };
  kit.house = [house('#b06a4c'), house('#5d7f82')];
  // story places
  kit.marker = [[[merge([part(new THREE.BoxGeometry(.55, 1.1, .2), '#8f978d', { at: [0, .5, 0], rot: [0, 0, .05], low: .55 }), part(new THREE.CylinderGeometry(.275, .275, .2, 12), '#8f978d', { at: [-.03, 1.05, 0], rot: [Math.PI / 2, 0, 0] }), part(new THREE.BoxGeometry(.06, .5, .03), '#39423f', { at: [-.02, .72, .11] }), part(new THREE.BoxGeometry(.06, .24, .03), '#39423f', { at: [-.09, .54, .11], rot: [0, 0, .7] }), part(new THREE.BoxGeometry(.06, .24, .03), '#39423f', { at: [.06, .54, .11], rot: [0, 0, -.7] })]), stone]]];
  const disc = (rx, rz, col, y) => part(new THREE.CircleGeometry(1, 20), col, { at: [0, y, 0], rot: [-Math.PI / 2, 0, 0], scale: [rx, rz, 1], low: 1 });
  const pebbles = (n, r, col, s) => Array.from({ length: n }, (_, i) => part(rough(s, i + 40), col, { at: [Math.cos(i * TAU / n) * r, .02, Math.sin(i * TAU / n) * r * .55], low: .6, y1: .2 }));
  kit.ditch = [[[merge([disc(1.35, .75, '#5b4a34', .02), ...pebbles(12, 1.35, '#7d7563', .16)]), stone], [disc(1.15, .6, '#4a8582', .05), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .15 })]]];
  kit.chalk = [[[merge([disc(1.3, .8, '#d8d3c2', .02), ...pebbles(9, 1.05, '#f1eddf', .15)]), stone]]];
  kit.pipe = [[[merge([part(new THREE.CylinderGeometry(.32, .32, 1.7, 12, 1, true), '#77614a', { at: [-.2, .28, 0], rot: [0, 0, Math.PI / 2], low: .6 }), ...[-.9, -.1, .6].map(x => part(new THREE.TorusGeometry(.33, .05, 6, 14), '#4c5a52', { at: [x, .28, 0], rot: [0, Math.PI / 2, 0] })), part(new THREE.CircleGeometry(.3, 12), '#1d1a16', { at: [.6, .28, 0], rot: [0, Math.PI / 2, 0] }), ...pebbles(5, .8, '#7d7563', .14)]), scenery({ side: THREE.DoubleSide })]]];
  kit.post = [[[merge([part(cyl(.17, .21, 1.05, 8), '#b8936f', { rot: [0, 0, .04] }), part(new THREE.TorusGeometry(.2, .035, 5, 12), '#c9b68c', { at: [-.02, .6, 0], rot: [Math.PI / 2, 0, 0] })]), wood]]];
  kit.ring = [[[merge([part(rough(.5, 50, .3), '#8c9490', { low: .6, y1: .3 }), part(new THREE.TorusGeometry(.2, .045, 6, 14), '#7a4a34', { at: [0, .32, .02], rot: [.15, 0, 0] })]), stone]]];
  kit.plank = [[[part(new THREE.BoxGeometry(1.25, .1, .3), '#d2ae88', { low: 1 }), wood]]];
  // small plants
  const blades = (n, h, w, cols, lean) => { const P = [], C = [], c = new Color(); for (let i = 0; i < n; i++) { const a = i * 2.4, r = .05 + .16 * hash(i, 1, 3), x = Math.cos(a) * r, z = Math.sin(a) * r, l = h * (.65 + hash(i, 2, 3) * .5), dx = Math.cos(a) * lean * l, dz = Math.sin(a) * lean * l, s = Math.sin(a + 1.2) * w, t = Math.cos(a + 1.2) * w; P.push(x - s, 0, z - t, x + s, 0, z + t, x + dx, l, z + dz); c.set(cols[i % cols.length]); C.push(c.r * .5, c.g * .5, c.b * .5, c.r * .5, c.g * .5, c.b * .5, c.r * 1.2, c.g * 1.2, c.b * 1.1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); return g; };
  const blade = scenery({ side: THREE.DoubleSide, roughness: 1 }, { sway: .12, see: false });
  const heads = (n, h, cols) => merge([blades(5, h, .014, ['#5d6f38'], .3), ...Array.from({ length: n }, (_, i) => { const a = i * 2.4, r = .05 + .16 * hash(i, 1, 3), l = h * (.65 + hash(i, 2, 3) * .5); const g = part(new THREE.IcosahedronGeometry(.045, 0), cols[i % cols.length], { at: [Math.cos(a) * (r + .3 * l), l, Math.sin(a) * (r + .3 * l)], low: 1 }); g.deleteAttribute('uv'); return g; })]);
  kit.tuft = [['#75863f', '#8b9547', '#66793a'], ['#a08f4c', '#b8a45a', '#8a8242'], ['#6f7f5a', '#7f8d62', '#5d7050']].map(c => [[blades(9, .34, .028, c, .35), blade]]);
  kit.flower = [['#f3e6c0', '#e9d4a0'], ['#dd7a4c', '#eda05a'], ['#a985b5', '#c7a3cc']].map(c => [[heads(5, .32, c), blade]]);
  kit.reed = [[[merge([blades(8, 1, .025, ['#8a8650', '#6f7a46', '#a5985c'], .14)]), blade]]];
  // The outer places use the same painted surfaces a little lighter, because they stand in more shade.
  const pale = (kind, k) => scenery({ map: texture(tiled(kind), 1), color: new Color(k, k, k) });
  return Object.assign(kit, places({ part, merge, rough, cyl, blades }, { stone, wood: pale('wood', 1.9), plaster, roof: pale('roof', 1.5), wall: pale('stone', 1.8), lit, blade }));
}

// ---- planting ----
export function plant(w, kit) {
  const group = new THREE.Group(), C = 24, bins = new Map(), m = new Matrix4(), q = new Quaternion(), e = new Euler(), v = new Vector3(), s = new Vector3();
  const put = (k, i, x, y, scale = 1, turn = 0, shadow = true) => { const key = `${k},${i},${Math.floor(x / C)},${Math.floor(y / C)}`; if (!bins.has(key)) bins.set(key, { k, i, shadow, list: [] }); bins.get(key).list.push(m.compose(v.set(x, H(x, y), y), q.setFromEuler(e.set(0, turn, 0)), s.setScalar(scale)).clone()); };
  for (const p of w.props) {
    const X = Math.floor(p.x), Y = Math.floor(p.y), n = kit[p.k].length, i = (p.v !== undefined ? p.v : Math.floor(hash(X, Y, 60) * 3)) % n, tree = ['oak', 'pine', 'dead', 'rock', 'pillar', 'needle', 'rib'].includes(p.k);
    if (p.k === 'house') put('house', i, p.x, p.y - 1.45, 1, 0);
    else if (p.big) put(p.k, i, p.x, p.y - p.big / 2);
    else put(p.k, i, p.x, p.y, tree ? .85 + hash(X, Y, 61) * .4 : 1, tree ? hash(X, Y, 62) * TAU : 0);
  }
  const tile = (x, y) => x < 0 || y < 0 || x >= N || y >= N ? 0 : w.tile[Math.floor(y) * N + Math.floor(x)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let i = 0; i < 4; i++) {
    const t = tile(x, y), r = hash(x * 4 + i, y, 81), px = x + hash(x * 4 + i, y, 82), py = y + hash(x * 4 + i, y, 83), thick = noise(px / 3, py / 3, 84);
    if (t === T.GRASS) { if (r < .25 + thick * .75) put('tuft', thick > .62 ? 1 : 0, px, py, .7 + r * .9, r * 40, false); else if (r > .955) put('flower', r > .975 ? 1 : 0, px, py, 1, r * 40, false); }
    if (t === T.HEATHER) { if (r < .5) put('flower', 2, px, py, .8 + thick * .6, r * 40, false); else if (r < .75) put('tuft', 1, px, py, .8, r * 40, false); }
    if (t === T.RUIN && r < .35) put('tuft', 2, px, py, .9, r * 40, false);
    if ((t === T.SAND || t === T.SHALLOW) && r < .12 * thick * (tile(x - 1, y) < 2 || tile(x + 1, y) < 2 || tile(x, y + 1) < 2 ? 3 : 0) && Math.abs(x - 30) > 4) put('reed', 0, px, py, .8 + r * 4, r * 90, false);
  }
  for (const b of bins.values()) for (const [geo, mat] of kit[b.k][b.i]) {
    const im = new THREE.InstancedMesh(geo, mat, b.list.length); b.list.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = b.shadow; im.receiveShadow = true; im.computeBoundingSphere(); im.userData.small = !b.shadow; group.add(im);
  }
  return group;
}
