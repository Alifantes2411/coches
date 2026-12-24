// Neón: tubos bajo el coche, aros en las ruedas y luz en la cabina, con un color por zona. No es una luz de verdad: suma color al asfalto.
import * as THREE from 'three';
const PI = Math.PI, OFF = new THREE.Color(0, 0, 0), T = new THREE.Color();
const VERT = 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
// c: delante, derecha, detrás, izquierda y ruedas
const FRAG = `varying vec2 p; uniform vec3 c[5]; uniform vec2 h, s; uniform vec4 w; uniform float ox;
  float seg(vec2 q, vec2 a, vec2 b) { vec2 d = b - a, v = q - a; float t = clamp(dot(v, d) / dot(d, d), 0., 1.); return length(v - d * t); }
  float glow(float d) { return .055 / (.03 + d * d * 2.2) * .55 + .35 * exp(-d * 2.4); }
  void main() { vec2 q = p - vec2(ox, 0.); float e = smoothstep(0., .35, min(h.x - abs(q.x), h.y - abs(q.y)));
    vec3 o = c[0] * glow(seg(q, vec2(s.x, -s.y * .7), vec2(s.x, s.y * .7))) + c[2] * glow(seg(q, vec2(-s.x, -s.y * .7), vec2(-s.x, s.y * .7))) + c[1] * glow(seg(q, vec2(-s.x * .8, s.y), vec2(s.x * .8, s.y))) + c[3] * glow(seg(q, vec2(-s.x * .8, -s.y), vec2(s.x * .8, -s.y)));
    if (dot(c[4], vec3(1.)) > 0.) { vec2 k = vec2(abs(p.x), abs(p.y)); float d = length(k - vec2(w.x, w.y + .10)); o += c[4] * .10 / (.05 + d * d * 6.); }
    float m = max(o.r, max(o.g, o.b)); o *= 1. / (1. + .25 * m); gl_FragColor = vec4(o * e * 1.35, 1.); }`;
/** Neón de un coche. `set(aspecto)` lo enciende con sus colores, o lo apaga con nada; `move(t, vueltas)` hace el efecto. */
export function neonLight(spec, root, chassis, wheels) {
  const G = new THREE.Group(), am = spec.am || 0, L = spec.length / 2 + .75, W = spec.halfWidth + .75, plane = new THREE.PlaneGeometry(L * 2, W * 2); plane.rotateX(-PI / 2); plane.translate(am, 0, 0); root.add(G);
  const C = Array.from({ length: 5 }, () => new THREE.Color()), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7, uniforms: { c: { value: C }, h: { value: new THREE.Vector2(L, W) }, s: { value: new THREE.Vector2(spec.length / 2 - .30, spec.halfWidth - .12) }, w: { value: new THREE.Vector4(spec.axle, spec.track, 0, 0) }, ox: { value: am } }, vertexShader: VERT, fragmentShader: FRAG });
  const pool = new THREE.Mesh(plane, m); pool.position.y = .016; pool.renderOrder = 3; G.add(pool); const mats = [m], geos = [plane], bars = [], y = .155 + Math.max(0, spec.lift || 0);
  const lamp = () => { const b = new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }); mats.push(b); return b; }, geo = g => { geos.push(g); return g; };
  const rod = (len, x, z, turn, b) => { const o = new THREE.Mesh(geo(new THREE.CapsuleGeometry(.011, len, 4, 8)), b); o.rotation.set(0, turn ? PI / 2 : 0, PI / 2); o.position.set(x, y, z); G.add(o); return o; };
  { const b = [0, 1, 2, 3].map(lamp); bars.push(...b); rod(spec.halfWidth, am + spec.length / 2 - .42, 0, true, b[0]); rod(spec.halfWidth, am - spec.length / 2 + .42, 0, true, b[2]); for (const [s, k] of [[1, 1], [-1, 3]]) rod(spec.axle * 2 - .85, 0, s * (spec.halfWidth - .10), false, b[k]); }
  const ringM = lamp(), rr = (spec.rimR || .196) - .020, ringG = geo(new THREE.TorusGeometry(rr, .0055, 6, 40)), rings = wheels.map(q => { const o = new THREE.Mesh(ringG, ringM); o.position.z = q.side * ((spec.tyreW || .195) / 2 - .030); q.pivot.add(o); return o; });
  // cabina: dos tubos al pie del salpicadero y bajo los asientos, con su resplandor
  const cab = new THREE.Group(), cabM = lamp(), haze = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color() } }, vertexShader: 'varying vec2 q; void main() { q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 q; uniform vec3 c; void main() { float k = max(0., 1. - q.x * q.x) * max(0., 1. - q.y * q.y); gl_FragColor = vec4(c * k * k * .55, 1.); }' }); mats.push(haze); chassis.add(cab);
  { const cx = spec.cx || 0, cy = spec.cy || 0, z = .52 * (spec.zs || 1); for (const x of [cx + .58, cx - .42]) for (const s of [1, -1]) { const o = new THREE.Mesh(geo(new THREE.CapsuleGeometry(.006, .34, 3, 6)), cabM); o.rotation.x = PI / 2; o.position.set(x, cy + (x > cx ? .56 : .36), s * z * .7); cab.add(o); } const f = new THREE.Mesh(geo(new THREE.PlaneGeometry(1.7, z * 2.3).rotateX(-PI / 2)), haze); f.position.set(cx - .02, cy + .50, 0); cab.add(f); const d = new THREE.Mesh(geo(new THREE.PlaneGeometry(z * 2.3, .62).rotateY(-PI / 2)), haze); d.position.set(cx + .50, cy + .62, 0); cab.add(d); }
  for (const o of [...G.children, ...rings, ...cab.children]) { o.userData.near = true; o.frustumCulled = false; }
  const base = Array.from({ length: 6 }, () => new THREE.Color()); let mode = 'fijo', on = 0; // delante, derecha, detrás, izquierda, ruedas y cabina
  const put = (i, k, col) => { T.copy(col || base[i]).multiplyScalar(k); if (i < 5) C[i].copy(T); const b = i < 4 ? bars[i] : i < 5 ? ringM : cabM; b.color.copy(T).multiplyScalar(i === 5 ? 1.6 : 3); if (i === 5) haze.uniforms.c.value.copy(T); };
  const api = {
    set(L) {
      on = L ? 1 : 0; G.visible = !!L; for (const r of rings) r.visible = !!L && ['ruedas', 'completo'].includes(L.neon); cab.visible = L?.neon === 'completo'; if (!L) return; mode = L.glow; const all = L.neon !== 'lados'; base[0].copy(all ? T.set(L.n1) : OFF); base[1].set(L.n2); base[3].set(L.n2); base[2].copy(all ? T.set(L.n3) : OFF); base[4].copy(rings[0].visible ? T.set(L.n4) : OFF); base[5].set(L.n5); api.zones = [all, true, all, true, rings[0].visible, cab.visible]; api.move(0, 0);
    },
    move(t, rev) {
      if (!on) return; const w = i => i === 3 ? 3 : i, near = (a, b) => { const d = Math.abs(((a - b) % 4 + 6) % 4 - 2); return Math.max(.06, 1 - d * .95); };
      for (let i = 0; i < 6; i++) { if (!api.zones[i]) continue; const z = i < 4 ? w(i) : i === 4 ? 0 : 2; let k = 1, c = null; if (mode === 'pulso') k = .30 + .70 * (.5 + .5 * Math.sin(t * 2.6)) ** 1.4; else if (mode === 'ritmo') k = .25 + 1.15 * Math.min(1, rev) + .10 * Math.sin(t * 9); else if (mode === 'alterno') k = Math.floor(t * 2.2) % 2 === (i % 2) ? 1 : .08; else if (mode === 'giro') k = i > 3 ? 1 : near(z, t * 2.4 % 4); else if (mode === 'arco') c = HUE.setHSL((t * .10 + z * .12 + 1) % 1, 1, .5); put(i, k, c); }
    },
    dispose() { for (const q of mats) q.dispose(); for (const g of geos) g.dispose(); },
  }; return api;
}
const HUE = new THREE.Color();
