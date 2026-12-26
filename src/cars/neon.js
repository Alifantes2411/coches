// Neón: tubos bajo el coche, aros en las ruedas y luz en la cabina, con un color por zona. La luz del suelo se calcula tubo a tubo, con la sombra de las ruedas.
import * as THREE from 'three';
const PI = Math.PI, OFF = new THREE.Color(0, 0, 0), T = new THREE.Color();
const VERT = 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
// c: delante, derecha, detrás, izquierda y ruedas. Cada tubo se reparte en puntos de luz que alumbran el suelo según la distancia y el ángulo;
// las cuatro ruedas (r: medio largo, medio ancho y giro de las de delante) le cortan el paso y dejan su sombra, y el faldón tapa lo que se aleja
const FRAG = `varying vec2 p; uniform vec3 c[5]; uniform vec2 s; uniform vec4 w; uniform vec3 r; uniform vec2 e; uniform float ox; uniform vec3 b;
  float wheel(vec2 a, vec2 d, vec2 m, vec2 cs) { a -= m; a = vec2(a.x * cs.x - a.y * cs.y, a.x * cs.y + a.y * cs.x); d = vec2(d.x * cs.x - d.y * cs.y, d.x * cs.y + d.y * cs.x); d += vec2(1e-4) * (step(0., d) * 2. - 1.);
    vec2 u = (-r.xy - a) / d, v = (r.xy - a) / d, lo = min(u, v), hi = max(u, v); return 1. - smoothstep(0., .16, min(min(hi.x, hi.y), 1.) - max(max(lo.x, lo.y), 0.)); }
  float see(vec2 q, vec2 l) { vec2 d = l - q, cs = vec2(cos(r.z), sin(r.z)), o = vec2(1., 0.); return wheel(q, d, vec2(w.x, w.y), cs) * wheel(q, d, vec2(w.x, -w.y), cs) * wheel(q, d, vec2(-w.x, w.y), o) * wheel(q, d, vec2(-w.x, -w.y), o); }
  float lit(vec2 q, vec2 l, float h) { vec2 d = l - q; float k = dot(d, d) + h * h; return h * h * h / (k * sqrt(k)) * see(q, l); }
  void main() { vec2 q = p - vec2(ox, 0.), k = abs(q) - s + .30; float past = length(max(k, 0.)) + min(max(k.x, k.y), 0.) - .30; vec3 o = vec3(0.);
    for (int i = 0; i < 7; i++) { float t = (float(i) + .5) / 3.5 - 1.; o += c[1] * lit(p, vec2(t * e.x, b.y), w.z) + c[3] * lit(p, vec2(t * e.x, -b.y), w.z); if (i < 5) { float z = (float(i) - 2.) * .25 * s.y; o += (c[0] * lit(p, vec2(b.x, z), w.z) + c[2] * lit(p, vec2(b.z, z), w.z)) * .9; } }
    if (dot(c[4], vec3(1.)) > 0.) for (int i = 0; i < 4; i++) { vec2 g = vec2(i < 2 ? 1. : -1., i == 0 || i == 2 ? 1. : -1.), l = vec2(w.x, w.y + r.y + .015) * g; vec2 d = l - p; float n = dot(d, d) + e.y * e.y; o += c[4] * 1.6 * e.y * e.y * e.y / (n * sqrt(n)) * smoothstep(-.03, .05, (p.y - l.y) * g.y + .02); } // el aro solo alumbra hacia fuera: hacia dentro lo tapa su propia rueda
    float m = max(o.r, max(o.g, o.b)); o *= .75 / (1. + .38 * m) * smoothstep(.38, .0, past); gl_FragColor = vec4(o, 1.); }`;
/** Neón de un coche. `set(aspecto)` lo enciende con sus colores, o lo apaga con nada; `move(t, vueltas)` hace el efecto. */
export function neonLight(spec, root, chassis, wheels, path) {
  const G = new THREE.Group(), am = spec.am || 0, L = spec.length / 2 + .45, W = spec.halfWidth + .45, plane = new THREE.PlaneGeometry(L * 2, W * 2); plane.rotateX(-PI / 2); plane.translate(am, 0, 0); root.add(G);
  const C = Array.from({ length: 5 }, () => new THREE.Color()), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7, uniforms: { c: { value: C }, s: { value: new THREE.Vector2(spec.length / 2, spec.halfWidth) }, w: { value: new THREE.Vector4(spec.axle, spec.track, .185 + Math.max(0, spec.lift || 0), 0) }, r: { value: new THREE.Vector3((spec.wheelR || .3) * .84, (spec.tyreW || .195) / 2, 0) }, e: { value: new THREE.Vector2(spec.axle - .425, Math.max(.06, (spec.wheelR || .3) - (spec.rimR || .196) + .02)) }, ox: { value: am }, b: { value: new THREE.Vector3(1.8, .6, -1.8) } }, vertexShader: VERT, fragmentShader: FRAG });
  const pool = new THREE.Mesh(plane, m); pool.position.y = .016; pool.renderOrder = 3; G.add(pool); const mats = [m], geos = [plane], bars = [], under = new THREE.Group(); chassis.add(under); // los tubos van pegados al borde de abajo de la chapa, en un perfil negro, y se mueven con la carrocería
  const lamp = () => { const b = new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }); mats.push(b); return b; }, geo = g => { geos.push(g); return g; };
  bars.push(...[0, 1, 2, 3].map(lamp)); const holder = new THREE.MeshStandardMaterial({ color: '#08090a', roughness: .6 }), tubes = [], cases = []; mats.push(holder);
  for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.BufferGeometry(), bars[i]), h = new THREE.Mesh(new THREE.BufferGeometry(), holder); tubes.push(t); cases.push(h); under.add(t, h); }
  let laid = null; const lay = P => { // un tubo de luz de 7 mm y, encima, el perfil que lo sujeta a la chapa
    if (laid === P) return; laid = P; P.forEach((L, i) => { const at = up => new THREE.CatmullRomCurve3(L.map(p => new THREE.Vector3(p[0], p[1] + up, p[2]))), n = L.length * 2; tubes[i].geometry.dispose(); cases[i].geometry.dispose(); tubes[i].geometry = new THREE.TubeGeometry(at(-.004), n, .007, 7); cases[i].geometry = new THREE.TubeGeometry(at(.011), n, .013, 6); });
    const mid = L => L[L.length >> 1], mean = L => L.reduce((s, p) => s + p[2], 0) / L.length; m.uniforms.b.value.set(mid(P[0])[0], mean(P[1]) - .05, mid(P[2])[0]); m.uniforms.w.value.z = Math.max(.15, Math.min(.30, mid(P[1])[1])); };
  const ringM = lamp(), rr = (spec.rimR || .196) - .020, ringG = geo(new THREE.TorusGeometry(rr, .0055, 6, 40)), rings = wheels.map(q => { const o = new THREE.Mesh(ringG, ringM); o.position.z = q.side * ((spec.tyreW || .195) / 2 - .030); q.pivot.add(o); return o; });
  // cabina: dos tubos al pie del salpicadero y bajo los asientos, con su resplandor
  const cab = new THREE.Group(), cabM = lamp(), haze = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color() } }, vertexShader: 'varying vec2 q; void main() { q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 q; uniform vec3 c; void main() { float k = max(0., 1. - q.x * q.x) * max(0., 1. - q.y * q.y); gl_FragColor = vec4(c * k * k * .55, 1.); }' }); mats.push(haze); chassis.add(cab);
  { const cx = spec.cx || 0, cy = spec.cy || 0, z = .52 * (spec.zs || 1); for (const x of [cx + .58, cx - .42]) for (const s of [1, -1]) { const o = new THREE.Mesh(geo(new THREE.CapsuleGeometry(.006, .34, 3, 6)), cabM); o.rotation.x = PI / 2; o.position.set(x, cy + (x > cx ? .56 : .36), s * z * .7); cab.add(o); } const f = new THREE.Mesh(geo(new THREE.PlaneGeometry(1.7, z * 2.3).rotateX(-PI / 2)), haze); f.position.set(cx - .02, cy + .50, 0); cab.add(f); const d = new THREE.Mesh(geo(new THREE.PlaneGeometry(z * 2.3, .62).rotateY(-PI / 2)), haze); d.position.set(cx + .50, cy + .62, 0); cab.add(d); }
  for (const o of [...G.children, ...under.children, ...rings, ...cab.children]) { o.userData.near = true; o.frustumCulled = false; }
  const base = Array.from({ length: 6 }, () => new THREE.Color()); const dead = [0, 0, 0, 0]; let mode = 'fijo', on = 0; // delante, derecha, detrás, izquierda, ruedas y cabina
  const put = (i, k, col) => { T.copy(col || base[i]).multiplyScalar(k); if (i < 5) C[i].copy(T); const b = i < 4 ? bars[i] : i < 5 ? ringM : cabM; b.color.copy(T).multiplyScalar(i === 5 ? 1.6 : 3); if (i === 5) haze.uniforms.c.value.copy(T); };
  const api = {
    set(L) {
      for (const c of C) c.set(0, 0, 0); on = L ? 1 : 0; G.visible = under.visible = !!L; for (const r of rings) r.visible = !!L && ['ruedas', 'completo'].includes(L.neon); cab.visible = L?.neon === 'completo'; if (!L) return; lay(path(L)); for (const i of [0, 2]) tubes[i].visible = cases[i].visible = L.neon !== 'lados' && !dead[i]; mode = L.glow; const all = L.neon !== 'lados'; base[0].copy(all ? T.set(L.n1) : OFF); base[1].set(L.n2); base[3].set(L.n2); base[2].copy(all ? T.set(L.n3) : OFF); base[4].copy(rings[0].visible ? T.set(L.n4) : OFF); base[5].set(L.n5); api.zones = [all, true, all, true, rings[0].visible, cab.visible]; api.move(0, 0);
    },
    move(t, rev, steer = 0, over = false) {
      if (on) G.visible = !over; // volcado, la luz de los bajos no da en el suelo
      if (!on) return; m.uniforms.r.value.z = steer; const w = i => i === 3 ? 3 : i, near = (a, b) => { const d = Math.abs(((a - b) % 4 + 6) % 4 - 2); return Math.max(.06, 1 - d * .95); };
      for (let i = 0; i < 6; i++) { if (!api.zones[i]) continue; if (dead[i]) { put(i, 0, OFF); continue; } const z = i < 4 ? w(i) : i === 4 ? 0 : 2; let k = 1, c = null; if (mode === 'pulso') k = .30 + .70 * (.5 + .5 * Math.sin(t * 2.6)) ** 1.4; else if (mode === 'ritmo') k = .25 + 1.15 * Math.min(1, rev) + .10 * Math.sin(t * 9); else if (mode === 'alterno') k = Math.floor(t * 2.2) % 2 === (i % 2) ? 1 : .08; else if (mode === 'giro') k = i > 3 ? 1 : near(z, t * 2.4 % 4); else if (mode === 'arco') c = HUE.setHSL((t * .10 + z * .12 + 1) % 1, 1, .5); put(i, k, c); }
    },
    /** Un golpe fuerte apaga el tubo de ese lado. `L`: aplastamiento delante, a la derecha, detrás y a la izquierda. */
    hurt(L) { for (let i = 0; i < 4; i++) { dead[i] = L[i] > .19 ? 1 : 0; tubes[i].visible = cases[i].visible = !dead[i] && (i % 2 === 1 || api.zones?.[i]); } if (on) api.move(0, 0); },
    dispose() { for (const q of mats) q.dispose(); for (const g of [...geos, ...tubes.map(q => q.geometry), ...cases.map(q => q.geometry)]) g.dispose(); },
  }; return api;
}
const HUE = new THREE.Color();
