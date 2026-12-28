// The finishing pass: soft glow around bright things, a warm and teal grade like the book's paintings, and a
// gentle vignette. Only the higher quality levels use it; slower devices draw straight to the screen.
import * as THREE from './lib/three.js';
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

export function finish(R) {
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), stage = new THREE.Scene(), cam = new THREE.PerspectiveCamera(); quad.frustumCulled = false; stage.add(quad);
  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const full = rt({ depthBuffer: true, samples: 4 }), a = rt(), b = rt(), c = rt(), d = rt();
  const mat = (frag, u) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'varying vec2 vUv;\n' + frag, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
  const bright = mat(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 s = vec3(0.); for (int i=0;i<4;i++){ vec2 o = vec2(i<2?-1.:1., mod(float(i),2.)*2.-1.); vec3 q = min(texture2D(t, vUv + o*px).rgb, 6.); float l = max(q.r, max(q.g, q.b)); s += q * smoothstep(.85, 1.9, l); } gl_FragColor = vec4(s*.25, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
  const blur = mat(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 s = texture2D(t, vUv).rgb*.227; s += (texture2D(t, vUv+px*1.385).rgb + texture2D(t, vUv-px*1.385).rgb)*.316; s += (texture2D(t, vUv+px*3.231).rgb + texture2D(t, vUv-px*3.231).rgb)*.0703; gl_FragColor = vec4(s, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
  const last = mat(`uniform sampler2D t, g1, g2; uniform float night, asp;
    void main(){
      gl_FragColor = vec4(texture2D(t, vUv).rgb + texture2D(g1, vUv).rgb*.35 + texture2D(g2, vUv).rgb*.5, 1.);
      #include <tonemapping_fragment>
      vec3 q = pow(gl_FragColor.rgb, vec3(.86))*1.06; float l = dot(q, vec3(.3,.59,.11));
      q = mix(vec3(l), q, 1.12);
      q *= mix(vec3(.94,1.,1.05), vec3(1.04,1.,.95), smoothstep(.0, .45, l));
      vec2 v = (vUv-.5)*vec2(min(asp,1.4), min(1./asp,1.4)); q *= 1. - smoothstep(.32, .95, length(v))*(.24 + night*.18);
      gl_FragColor = vec4(max(q, 0.), 1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99,78.23)))*43758.5)-.5)/128.;
    }`, { t: { value: null }, g1: { value: null }, g2: { value: null }, night: { value: 0 }, asp: { value: 1 } });
  last.toneMapped = true;
  const pass = (m, to) => { quad.material = m; R.setRenderTarget(to); R.render(stage, cam); };
  let w = 0, h = 0;
  return {
    size(W, H, pr) { w = Math.max(4, Math.round(W * pr)); h = Math.max(4, Math.round(H * pr)); full.setSize(w, h); for (const t of [a, b]) t.setSize(Math.ceil(w / 4), Math.ceil(h / 4)); for (const t of [c, d]) t.setSize(Math.ceil(w / 10), Math.ceil(h / 10)); },
    render(scene, camera, dark) {
      const auto = R.shadowMap.autoUpdate; R.setRenderTarget(full); R.render(scene, camera); R.shadowMap.autoUpdate = false;
      bright.uniforms.t.value = full.texture; bright.uniforms.px.value.set(1 / w, 1 / h); pass(bright, a);
      const go = (from, to, x, y) => { blur.uniforms.t.value = from.texture; blur.uniforms.px.value.set(x / from.width, y / from.height); pass(blur, to); };
      go(a, b, 1, 0); go(b, a, 0, 1); go(a, c, 1, 0); go(c, d, 0, 1); go(d, c, 1.6, 0); go(c, d, 0, 1.6);
      Object.assign(last.uniforms.t, { value: full.texture }); last.uniforms.g1.value = a.texture; last.uniforms.g2.value = d.texture; last.uniforms.night.value = dark; last.uniforms.asp.value = w / h; pass(last, null);
      R.shadowMap.autoUpdate = auto;
    },
  };
}
