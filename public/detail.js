// The detailed warrior: a sculpted, textured model. Gear, clothing colour and skin are changed on it live.
import * as THREE from './lib/three.js';
import { person, weapon, cloak, helm, SKIN, DYES, TRIM, GLOW, glowSprite, noUv, part, cone } from './actors.js';
import { cleanForm, COSMETICS } from './shared/rules.js';
const { Group, Mesh, Vector3, Quaternion, Color } = THREE, at = f => new URL(`./model/${f}`, import.meta.url).href, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// What each armour tier does to the sculpted plates: colour, how metallic, how rough.
const PLATE = [['#6b4a32', .1, .75], ['#5f5b57', .75, .62], ['#aeb6b8', 1, .4], ['#4f86bd', 1, .3], ['#e0a83c', 1, .26]];
let kit = null, loading = null, dark = 0;
export const detailReady = () => !!kit;
export const setDark = k => { dark = k; };
export function loadDetail() {
  return loading ||= (async () => {
    const tex = (f, srgb) => new Promise((ok, no) => new THREE.TextureLoader().load(at(f), t => { t.flipY = false; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; ok(t); }, undefined, no));
    const [gltf, map, normalMap, mr, mask] = await Promise.all([import('./model/warrior.js').then(m => new THREE.GLTFLoader().parseAsync(Uint8Array.from(atob(m.default), c => c.charCodeAt(0)).buffer, '')), tex('color.jpg', true), tex('normal.jpg'), tex('mr.jpg'), tex('mask.jpg')]);
    kit = { gltf, map, normalMap, mr, mask, env: sky() }; return true;
  })().catch(e => { console.warn('The detailed warrior could not load, so the custom one is used.', e); return false; });
}
// Metal needs something to reflect: a small painted dusk sky.
function sky() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 128);
  for (const [k, v] of [[0, '#9db6c4'], [.38, '#e9d3a8'], [.5, '#ffd9a0'], [.54, '#6d5a42'], [1, '#2b2620']]) l.addColorStop(k, v); g.fillStyle = l; g.fillRect(0, 0, 256, 128);
  for (const [x, y, r, v] of [[70, 34, 26, '#fff6e0'], [190, 30, 18, '#cfe6f0']]) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, v); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 128); }
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function plates(tier, f, cloth) {
  const [metal, how, rough] = PLATE[tier], u = { uMask: { value: kit.mask }, uMetal: { value: new Color(metal) }, uHow: { value: new THREE.Vector2(how, rough) }, uCloth: { value: new Color(cloth) }, uSkin: { value: new Color(SKIN[f.skin]) }, uEdge: { value: new Color(GLOW[tier] || '#000').multiplyScalar(tier > 2 ? .5 : 0) } };
  const m = new THREE.MeshStandardMaterial({ map: kit.map, normalMap: kit.normalMap, metalnessMap: kit.mr, roughnessMap: kit.mr, metalness: 1, roughness: 1, envMap: kit.env });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.fragmentShader = 'uniform sampler2D uMask; uniform vec3 uMetal, uCloth, uSkin, uEdge; uniform vec2 uHow;\n' + s.fragmentShader
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      vec3 what = texture2D(uMask, vMapUv).rgb; float plate = smoothstep(.3, .6, metalnessFactor) * (1. - what.g), lum = dot(diffuseColor.rgb, vec3(.3, .5, .2));
      diffuseColor.rgb = mix(diffuseColor.rgb, uMetal * clamp(lum * 5.5, .12, 1.5), plate);
      diffuseColor.rgb = mix(diffuseColor.rgb, uCloth * clamp(diffuseColor.r * 9., .25, 1.7), what.r);
      diffuseColor.rgb = mix(diffuseColor.rgb, uSkin * clamp(lum * 2.5, .1, 1.35), what.g);
      metalnessFactor = mix(metalnessFactor * .3, uHow.x, plate); roughnessFactor = mix(roughnessFactor, clamp(roughnessFactor * uHow.y * 1.9, .18, 1.), plate);`)
    .replace('#include <opaque_fragment>', 'outgoingLight += uEdge * plate * pow(1. - clamp(abs(dot(normalize(vViewPosition), normal)), 0., 1.), 2.5);\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'plates'; return m;
}

// Same shape of object as person(): a group and an update.
function detailed({ form, look = {}, gear = [0, 0, 0] }) {
  const f = cleanForm(form), [wt, tier, ct] = gear, root = new Group(), body = new Group(), model = THREE.cloneSkinned(kit.gltf.scene), geos = [], bone = {}, dye = DYES[f.dye] || '#8f3a2c'; root.add(body); body.add(model);
  const mat = plates(tier, f, dye), worn = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: tier || wt ? .75 : .2, roughness: .38, envMap: kit.env, side: THREE.DoubleSide }), soft = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide });
  model.traverse(o => { bone[o.name] = o; if (o.isMesh) { o.material = mat; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); model.updateMatrixWorld(true);
  const spot = n => bone[n].getWorldPosition(new Vector3());
  // Fix something to a bone, given its place and turn in the standing pose.
  const fix = (n, geo, p, q, scale = 1, m = worn) => { const g = new Group(), h = new Mesh(geo, m); h.castShadow = true; geos.push(geo); g.add(h); g.position.copy(p); g.quaternion.copy(q); g.scale.setScalar(scale); g.updateMatrixWorld(true); root.add(g); bone[n].attach(g); return g; };
  const basis = (x, y, z) => new Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)), none = new Quaternion();
  const arms = weapon('warrior', dye, {}, wt, tier);
  { // the blade leaves the fist on the thumb side
    const h = spot('RightHand'), d = spot('RightHand_End').sub(h).normalize(), y = new Vector3(0, 1, 0).addScaledVector(d, -d.y).normalize(), z = d.clone(), x = new Vector3().crossVectors(y, z);
    const s = fix('RightHand', arms.r, h.clone().addScaledVector(d, .085).add(new Vector3(0, 0, .025)), basis(x, y, z), 1.12); if (wt > 2) for (let i = 0; i < 5; i++) { const e = glowSprite(GLOW[wt], .3, .22); e.position.y = .22 + i * .16; s.add(e); } }
  { const e = spot('LeftForeArm'), h = spot('LeftHand'), d = h.clone().sub(e).normalize(), z = new Vector3(0, 0, -1).addScaledVector(d, d.z).normalize(), y = d.clone().negate(), x = new Vector3().crossVectors(y, z); fix('LeftForeArm', arms.l, e.lerp(h, .62).addScaledVector(z, .075), basis(x, y, z), 1.25); }
  if (tier > 2) for (const [n, s] of [['Left', 1], ['Right', -1]]) { // a row of blades along each shoulder
    const big = tier > 3, trim = TRIM[tier], n0 = big ? 5 : 4, fins = Array.from({ length: n0 }, (_, i) => { const k = i / (n0 - 1), h = (big ? .15 : .1) * (1 - Math.abs(k - .35) * .7); return cone(.024, h, trim, { at: [mixed(-.075, .1, k), .055 - k * k * .07 + h / 2 - .015, 0], rot: [0, 0, -.25 - k * .75], scale: [.8, 1, 1.5] }, 4); });
    const g = noUv(fins); if (s < 0) { g.scale(-1, 1, 1); } fix(n + 'Arm', g, spot(n + 'Arm').add(new Vector3(s * .01, .06, -.01)), none); }
  if (f.hat) fix('Head', noUv(helm(tier, dye)), spot('Head').lerp(spot('head_end'), .44).add(new Vector3(0, 0, .0)), none, .92);
  const chest = spot('Spine02'); let cape = null;
  if (ct) { const p = new Vector3(0, chest.y + .1, .175), g = fix('Spine02', noUv([part(new THREE.IcosahedronGeometry(.02 + ct * .004, 0), GLOW[ct], { low: 1 })]), p, none); if (ct > 1) { const e = glowSprite(GLOW[ct], .14 + ct * .04, .55); e.position.z = .03; g.add(e); } }
  if (look.cloak && COSMETICS[look.cloak]) { cape = cloak(COSMETICS[look.cloak].color, 1); cape.mesh.material = soft; cape.mesh.castShadow = true; geos.push(cape.mesh.geometry); const g = new Group(); g.add(cape.mesh); g.scale.setScalar(1.05); g.position.set(0, chest.y - .28, -.05); root.add(g); g.updateMatrixWorld(true); bone.Spine02.attach(g); }

  const mix = new THREE.AnimationMixer(model), act = n => mix.clipAction(kit.gltf.animations.find(a => a.name === n)), run = act('run'), slash = act('slash'), rest = bone.Hips.position.clone(); run.play(); slash.play(); run.setEffectiveWeight(0); slash.setEffectiveWeight(1); slash.paused = true;
  const [from, to] = SWING, X = new Quaternion(), E = new THREE.Euler(), extra = ['Spine01', 'Head'].map(n => [bone[n], new Quaternion()]), turn = (n, x, y, z) => bone[n].quaternion.multiply(X.setFromEuler(E.set(x, y, z)));
  extra.forEach(([b, q]) => q.copy(b.quaternion));
  let go = 0, blow = 0, last = 0, fall = 0, flash = 0;
  const update = (t, dt, s) => {
    go += ((s.moving ? 1 : 0) - go) * Math.min(1, dt * 10); fall += ((s.dead ? 1 : 0) - fall) * Math.min(1, dt * 6); if ((s.swing || 0) > last + .3) blow = 1; last = s.swing || 0; blow = Math.max(0, blow - dt * 1.7); flash = s.hit ? 1 : Math.max(0, flash - dt * 5);
    const hitting = clamp(blow * 6); run.setEffectiveWeight(go * (1 - hitting * .75)); slash.setEffectiveWeight(Math.max(.001, (1 - go) * mixed(.42, 1, hitting) + go * hitting * .75)); run.timeScale = s.fast ? 1.5 : 1.15; slash.time = blow > 0 ? from + (to - from) * (1 - blow) : from; 
    for (const [b, q] of extra) b.quaternion.copy(q); // undo last frame's breathing first: the mixer only writes what changed
    mix.update(dt); for (const [b, q] of extra) q.copy(b.quaternion);
    bone.Hips.position.x = rest.x; bone.Hips.position.z = rest.z; // the game decides where he stands
    const br = Math.sin(t * 1.8 + (s.seed || 0)) * (1 - go); turn('Spine01', br * .018, 0, 0); turn('Head', br * -.012, Math.sin(t * .5 + (s.seed || 0)) * .2 * (1 - go) * (1 - hitting), 0);
    body.rotation.x = -fall * 1.5; body.position.y = fall * .16; cape?.update(t, dt, go * (s.fast ? 1.25 : 1) + (s.dash || 0), s.turn || 0);
    mat.emissive.setRGB(flash * .25, flash * .05, flash * .04); mat.envMapIntensity = worn.envMapIntensity = s.bright ?? 1.15 - dark * .75;
  };
  return { group: root, update, height: 1.85, mat, dispose() { mix.stopAllAction(); mix.uncacheRoot(model); geos.forEach(g => g.dispose()); mat.dispose(); worn.dispose(); soft.dispose(); model.traverse(o => o.skeleton?.dispose()); } };
}
const mixed = (a, b, k) => a + (b - a) * k, SWING = [0, 2.1];

// The hero to show, and a key that changes when the choice does.
export const wants = (cls, form) => cls === 'warrior' && !!form?.real;
export const heroKey = (cls, form) => wants(cls, form) && kit ? 'd' : 'c';
export function hero(cls, o) { if (wants(cls, o.form)) { if (kit) return detailed(o); loadDetail(); } return person(cls, o); }
