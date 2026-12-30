// Cabeza de los pilotos sin casco: moldea la cara a partir de sus rasgos, y le pone piel, ojos, pestañas, pelo y barba. El origen es el centro de la cabeza y mira hacia +x.
import * as THREE from 'three';
import tinte from './assets/cara-tinte.webp'; import zonas from './assets/cara-zonas.webp'; import relieve from './assets/cara-relieve.webp'; import grano from './assets/cara-grano.webp'; import cejas from './assets/cara-cejas.webp'; import mechones from './assets/cara-mechones.webp';
import { CEJAS, MARCAS, pesos, rasgosDe } from './rasgos.js';
import { barbea, contorno, peina, pintura } from './pelo.js';
import { gafas, gorra, tapaGorra } from './complementos.js';
let DATA = null;
/** Malla de control y deformaciones, horneadas por tools/hornear-cara.py. Nada si no están (en las pruebas sin página). */
export function molde() {
  if (DATA) return DATA; const raw = globalThis.CARA || (typeof document !== 'undefined' && document.getElementById('cara-bin')?.textContent); if (!raw) return null;
  const b = Uint8Array.from(atob(raw), c => c.charCodeAt(0)).buffer, n = new Uint32Array(b, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n, m = {};
  for (const k in h.m) { const [c, s, i, d] = h.m[k]; m[k] = { n: c, s, i: i < 0 ? null : new Uint16Array(b, o + i, c), d: new Int16Array(b, o + d, c * 3) }; }
  const quads = new Uint16Array(b, o + h.quads[0], h.quads[1] * 4), pos = new Float32Array(b, o + h.pos, h.n * 3);
  return DATA = { n: h.n, skin: h.skin, eye: h.eye, lash: h.lash, m, pos, quads, zona: new Uint8Array(b, o + h.zona[0], h.zona[1] ** 2 * 2), zonaN: h.zona[1], lashTri: new Uint16Array(b, o + h.lashTri[0], h.lashTri[1]), lashUv: new Float32Array(b, o + h.lashUv, h.lash * 2), ...lisa(quads, h.skin, pos) };
}
/** Una vuelta de Catmull-Clark, preparada como recetas para repetirla deprisa con cada cara. */
function lisa(Q, n, pos) {
  const F = Q.length / 4, E = new Map(), at = [], fv = Array.from({ length: n }, () => []), ev = Array.from({ length: n }, () => []);
  for (let f = 0; f < F; f++) for (let j = 0; j < 4; j++) { const a = Q[f * 4 + j], b = Q[f * 4 + (j + 1) % 4], k = Math.min(a, b) * 65536 + Math.max(a, b); let e = E.get(k); if (e === undefined) { E.set(k, e = at.length); at.push([a, b, f, -1]); ev[a].push(e); ev[b].push(e); } else at[e][3] = f; fv[a].push(f); }
  const all = n + F + at.length, tri = [], uvs = [], src = [], ids = new Map(), P = new Float32Array(all * 3), make = X => smoothInto(X, { Q, n, F, at, fv, ev }, P); make(pos); const B = P.slice(), UV = i => { const x = B[i * 3], y = B[i * 3 + 1], z = B[i * 3 + 2]; return [x, y, z]; };
  const put = (i, side) => { const [x, y, z] = UV(i), seam = Math.abs(x) < 1e-4 && z < 0, k = i * 3 + (seam ? side + 1 : 1); let v = ids.get(k); if (v === undefined) { ids.set(k, v = src.length); src.push(i); let lon = Math.atan2(x, z) / Math.PI; if (seam) lon = side; const lat = Math.asin(y / Math.hypot(x, y, z)) / (Math.PI / 2); uvs.push(.5 + .5 * Math.sign(lon) * Math.abs(lon) ** .75, .5 + .5 * Math.sign(lat) * Math.abs(lat) ** .85); } return v; };
  for (let f = 0; f < F; f++) { const c = n + f, side = B[c * 3] > 0 ? 1 : -1, q = [0, 1, 2, 3].map(j => Q[f * 4 + j]), e = q.map((a, j) => { const b = q[(j + 1) % 4]; return n + F + E.get(Math.min(a, b) * 65536 + Math.max(a, b)); }); for (let j = 0; j < 4; j++) { const v = [q[j], e[j], c, e[(j + 3) % 4]].map(i => put(i, side)); tri.push(v[0], v[1], v[2], v[0], v[2], v[3]); } }
  return { topo: { Q, n, F, at, fv, ev }, src: Uint32Array.from(src), uv: Float32Array.from(uvs), tri: Uint16Array.from(tri), base: B, all };
}
function smoothInto(X, { Q, n, F, at, fv, ev }, P) {
  for (let f = 0; f < F; f++) for (let k = 0; k < 3; k++) P[(n + f) * 3 + k] = (X[Q[f * 4] * 3 + k] + X[Q[f * 4 + 1] * 3 + k] + X[Q[f * 4 + 2] * 3 + k] + X[Q[f * 4 + 3] * 3 + k]) / 4;
  at.forEach(([a, b, f, g], e) => { for (let k = 0; k < 3; k++) P[(n + F + e) * 3 + k] = g < 0 ? (X[a * 3 + k] + X[b * 3 + k]) / 2 : (X[a * 3 + k] + X[b * 3 + k] + P[(n + f) * 3 + k] + P[(n + g) * 3 + k]) / 4; });
  for (let v = 0; v < n; v++) { const rim = ev[v].filter(e => at[e][3] < 0), m = fv[v].length; for (let k = 0; k < 3; k++) { let s = 0; if (rim.length) { for (const e of rim) s += X[(at[e][0] === v ? at[e][1] : at[e][0]) * 3 + k]; P[v * 3 + k] = X[v * 3 + k] * .75 + s * .25 / rim.length; continue; } for (const f of fv[v]) s += P[(n + f) * 3 + k]; for (const e of ev[v]) s += X[at[e][0] * 3 + k] + X[at[e][1] * 3 + k]; P[v * 3 + k] = X[v * 3 + k] * (m - 3) / m + s / m / m; } }
}
/** Suma deformaciones sobre la malla de control. `w`: {nombre: cuánto}; los de dos sentidos, sin signo, de -1 a 1. */
export function deforma(w) {
  const D = molde(), X = D.pos.slice(); for (const k in w) { const v = w[k]; if (!v) continue; const t = D.m[k] || D.m[k + (v < 0 ? '-' : '+')]; if (!t) continue; const s = t.s * (D.m[k] ? v : Math.abs(v)); for (let j = 0; j < t.n; j++) { const i = (t.i ? t.i[j] : j) * 3; X[i] += t.d[j * 3] * s; X[i + 1] += t.d[j * 3 + 1] * s; X[i + 2] += t.d[j * 3 + 2] * s; } }
  return X;
}
export function piel(X) {
  const D = molde(), P = new Float32Array(D.all * 3), N = new Float32Array(D.all * 3), S = D.src, T = D.tri; smoothInto(X, D.topo, P);
  for (let t = 0; t < T.length; t += 3) { const a = S[T[t]] * 3, b = S[T[t + 1]] * 3, c = S[T[t + 2]] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const i of [a, b, c]) { N[i] += x; N[i + 1] += y; N[i + 2] += z; } }
  const m = S.length, p = new Float32Array(m * 3), q = new Float32Array(m * 3), o = new Float32Array(m * 3); for (let i = 0; i < m; i++) { const s = S[i] * 3, l = Math.hypot(N[s], N[s + 1], N[s + 2]) || 1; for (let k = 0; k < 3; k++) { p[i * 3 + k] = P[s + k]; q[i * 3 + k] = N[s + k] / l; o[i * 3 + k] = D.base[s + k]; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('aB', new THREE.BufferAttribute(o, 3)); g.setAttribute('uv', new THREE.BufferAttribute(D.uv, 2)); g.setIndex(new THREE.BufferAttribute(T, 1)); return g;
}
// ---------- piel ----------
const carga = (url, srgb, rep) => { const t = new THREE.Texture(); t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (typeof Image === 'undefined') return { t, ok: Promise.resolve() }; const i = new Image(), ok = new Promise(r => { i.onload = () => { t.image = i; t.needsUpdate = true; r(); }; i.onerror = r; }); i.src = url; return { t, ok }; };
let TEX = null; const mapas = () => TEX ||= Object.fromEntries(Object.entries({ tinte, zonas, relieve, grano, cejas, mechones }).map(([k, u]) => [k, carga(u, false, k === 'grano')]));
/** Se cumple cuando los mapas de la cara están leídos. */
export const caraLista = () => Promise.all(Object.values(mapas()).map(m => m.ok));
/** Zonas de cada barba, en centímetros desde el centro de la cabeza (a: a un lado, y: arriba, z: delante); positivas por dentro. Vale igual en JavaScript y en el sombreador. */
const ZONA = {
  no: '-9.', dias: 'b', corta: 'b', larga: 'b', perilla: 'min(b, max(max(min(2.1 - a, -5.1 - y), min(min(3.25 - a, a - 2.3), -2.6 - y)), min(3.0 - a, -2.35 - y)))', menton: 'min(b, min(2.0 - a, -5.5 - y))', bigote: 'min(b, min(3.0 - a, min(-2.35 - y, y + 4.55 + .1 * a)))', manillar: 'min(b, max(min(3.2 - a, min(-2.35 - y, y + 4.35)), min(min(3.5 - a, a - 2.55), min(-2.6 - y, y + 6.6))))', mosca: 'min(b, max(min(3.0 - a, min(-2.35 - y, y + 4.55 + .1 * a)), min(.75 - a, min(-5.35 - y, y + 7.0))))', filo: 'min(b, max(max(-7.0 - y + .0 * a + .10 * (9. - z), 4.6 - z - .25 * (y + 3.)), min(3.2 - a, max(-2.35 - y - max(0., -4.5 - y) * 9., -6.3 - y))))', patillas: 'min(b, min(5.6 - z, y + 4.2))',
}, IDB = Object.keys(ZONA), zonaJs = Object.fromEntries(IDB.map(k => [k, new Function('a', 'y', 'z', 'b', 'const {min, max} = Math; return ' + ZONA[k])]));
const PIEL_F = `uniform sampler2D tTinte, tZonas, tRelieve, tGrano, tCejas; uniform vec3 uPelo, uBarbaC, uLabio; uniform vec4 uA /* rubor, pecas, arrugas, brillo */, uB /* corte del pelo, cuánto tapa, barba, su fuerza */, uC /* ceja: fila, canal, fuerza; ojos pintados */, uD /* marca, entradas, ojeras, canas */; varying vec3 vB; vec4 qT, qZ; float gPelo, gBarba, gCeja, gAlto;
float barbaEn(float a, float y, float z, float b) { int k = int(uB.z + .5); ${IDB.map((k, i) => `if (k == ${i}) return ${ZONA[k]};`).join(' ')} return -9.; }
float nacimiento(vec3 c, float s) { float a = abs(c.x); return s - uD.y * 3.4 * smoothstep(5.6, 3.4, a) * smoothstep(.2, 2.6, a) * smoothstep(3., 6., c.z) - uD.y * 1.1 * smoothstep(3., 6., c.z) - uD.y * uD.y * 4. * smoothstep(5., 1., length(vec2(a, c.z + 3.))) * smoothstep(9., 12., c.y); }`;
const COLOR_F = `{ vec3 c = vB * 100.; float a = abs(c.x); qT = texture2D(tTinte, vMapUv); qZ = texture2D(tZonas, vMapUv); vec3 g = texture2D(tGrano, vMapUv * 12.).rgb, g2 = texture2D(tGrano, vMapUv * 2.).rgb; vec3 piel = diffuseColor.rgb; float lum = dot(piel, vec3(.33));
  piel *= .93 + .14 * g2.b; piel = mix(piel, piel * vec3(1.10, .74, .68), qT.g * (.35 + .65 * uA.x)); piel = mix(piel, piel * vec3(.66, .50, .42), qT.b * uA.y); piel = mix(piel, piel * vec3(.74, .62, .64), clamp(uD.z, 0., 1.) * exp(-pow((a - 3.1) / 1.5, 2.) - pow((c.y - 1.55) / .55, 2.)) * smoothstep(5., 7., c.z));
  float cana = smoothstep(.62 - uD.w * .5, .75 - uD.w * .5, g.b * .4 + g2.g * .6 + .1) * uD.w; vec3 pelo = mix(uPelo, vec3(.62, .61, .60), cana), barba = mix(uBarbaC, vec3(.62, .61, .60), cana);
  float ps = pow(uC.w, .8) * smoothstep(6., 8., c.z); piel = mix(piel, piel * vec3(.42, .34, .36), ps * .85 * exp(-pow((a - 3.4) / 1.35, 2.) - pow((c.y - 3.0) / .42, 2.)));
  vec3 lb = mix(piel * vec3(1.02, .66, .62), uLabio, .55); piel = mix(piel, lb, qT.r * .85);
  int mk = int(uD.x + .5); float cic = 0.; if (mk == 1) cic = smoothstep(.10, .03, abs(c.x - 4.05 - (c.y - 4.) * .22)) * smoothstep(.95, .75, abs(c.y - 4.1)); if (mk == 2) cic = smoothstep(.10, .03, abs((c.y + 1.4) - (c.x + 4.6) * .55 - .1 * sin(c.x * 3.))) * smoothstep(1.35, 1.1, abs(c.x + 4.6)); if (mk == 3) cic = smoothstep(.09, .03, abs((c.y + 6.6) + (c.x - .6) * .8)) * smoothstep(.75, .55, abs(c.x - .6)); cic *= smoothstep(4., 6., c.z); piel = mix(piel, piel * 1.12 + vec3(.07, .035, .03), cic * .8); if (mk > 3) { float d = length(c.xy - (mk == 4 ? vec2(-3.7, -1.9) : vec2(1.75, -3.05))); piel = mix(piel, piel * .22, smoothstep(.17, .11, d) * smoothstep(4., 6., c.z)); }
  float h = nacimiento(c, (qZ.r - .5) * 8.); gPelo = smoothstep(uB.x - .30, uB.x + .45, h + (g.g - .5) * .7) * uB.y * mix(1., .35 + .9 * g.g, step(uB.y, .93)); float bb = barbaEn(a, c.y, c.z, (qZ.g - .5) * 8.); gBarba = smoothstep(-.12, .55, bb + (g.g - .5) * .5) * uB.w * mix(.42 + .75 * g.g, 1., max(0., uB.w * 2. - 1.));
  vec2 e = vec2((a - .6) / 6., (c.y - 2.4) / 3.); gCeja = 0.; if (e.x > 0. && e.x < 1. && e.y > 0. && e.y < 1. && c.z > 5.) { vec3 t = texture2D(tCejas, vec2(e.x, (e.y + 1. - uC.x) * .5)).rgb; gCeja = clamp((uC.y < .5 ? t.r : uC.y < 1.5 ? t.g : t.b) * uC.z, 0., 1.); if (mk == 1) gCeja *= 1. - cic; }
  piel = mix(piel, mix(piel, barba, .84), clamp(gBarba, 0., 1.)); piel = mix(piel, mix(piel, pelo, .92), clamp(gPelo, 0., 1.)); piel = mix(piel, barba * .8, gCeja * .92);
  if (c.z < 10.75 - a * a * .24 && a < 2.7 && abs(c.y + 4.4) < 1.3 && c.z > 5.) piel = vec3(.045, .012, .010); float ao = mix(.42, 1., smoothstep(.25, .95, qZ.b)); piel *= mix(vec3(1.), vec3(1.0, .82, .76), (1. - ao)) * ao; vec4 re = texture2D(tRelieve, vMapUv); piel *= mix(vec3(1.), vec3(.80, .66, .62), (1. - re.r) * uA.z);
  gAlto = (g.r - .5) * .00026 * (1. - qT.r) + (re.r - 1.) * .00085 * uA.z + (re.g - .5) * .00032 + g.g * .0003 * max(gBarba * .7, gPelo) + gCeja * .0004 - cic * .0003; diffuseColor.rgb = piel; }`;
/** Material de piel: la luz se cuela un poco por debajo, así que el borde de la sombra tira a rojo. */
function pielMat() {
  const T = mapas(), u = { tTinte: { value: T.tinte.t }, tZonas: { value: T.zonas.t }, tRelieve: { value: T.relieve.t }, tGrano: { value: T.grano.t }, tCejas: { value: T.cejas.t }, uPelo: { value: new THREE.Color() }, uBarbaC: { value: new THREE.Color() }, uLabio: { value: new THREE.Color() }, uA: { value: new THREE.Vector4() }, uB: { value: new THREE.Vector4() }, uC: { value: new THREE.Vector4() }, uD: { value: new THREE.Vector4() } }, m = new THREE.MeshPhysicalMaterial({ roughness: .5, specularIntensity: .75, map: T.zonas.t }); m.userData.u = u;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aB; varying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = aB;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PIEL_F).replace('#include <map_fragment>', COLOR_F)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness - .16 * uA.w + .10 * (qT.g - .3); { vec3 c = vB * 100.; float t = exp(-pow(c.x / 1.6, 2.)) * smoothstep(-3., 0., c.y) * smoothstep(6., 9., c.z); roughnessFactor -= .07 * t; roughnessFactor = mix(roughnessFactor, .46, qT.r * .8); roughnessFactor = mix(roughnessFactor, .62, clamp(gBarba + gPelo + gCeja, 0., 1.)); }')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection; vec3 gr = sign(det) * (dFdx(gAlto) * r1 + dFdy(gAlto) * r2); normal = normalize(abs(det) * normal - gr); }')
      .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\nvoid luzPiel(const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 cn, const in PhysicalMaterial M, inout ReflectedLight R) { RE_Direct_Physical(L, P, N, V, cn, M, R); float d = dot(N, L.direction); vec3 w = vec3(.42, .16, .10); vec3 extra = clamp((vec3(d) + w) / (1. + w), 0., 1.) - vec3(clamp(d, 0., 1.)); R.directDiffuse += max(extra, 0.) * .75 * L.color * BRDF_Lambert(M.diffuseColor); }\n#undef RE_Direct\n#define RE_Direct luzPiel'); };
  m.customProgramCacheKey = () => 'piel1'; return m;
}
// ---------- ojos ----------
const OJO_F = `uniform vec3 uIris; varying vec3 vO; float ruido(float x) { return fract(sin(floor(x) * 91.7) * 4375.5); } float ruidoS(float x) { float f = fract(x); return mix(ruido(x), ruido(x + 1.), f * f * (3. - 2. * f)); }`;
function ojoMat() {
  const u = { uIris: { value: new THREE.Color() } }, m = new THREE.MeshPhysicalMaterial({ roughness: .10, clearcoat: 1, clearcoatRoughness: .02 }); m.userData.u = u;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aO; varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = aO;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + OJO_F).replace('#include <map_fragment>', `{ vec3 o = normalize(vO); float r = acos(clamp(o.z, -1., 1.)) / .455, an = atan(o.y, o.x); vec3 bl = vec3(.74, .70, .67); bl = mix(bl, vec3(.62, .33, .28), smoothstep(1.5, 3.2, r) * (.35 + .4 * ruidoS(an * 9. + r * 3.) * ruidoS(an * 23.)));
      float f = ruidoS(an * 26.) * .5 + ruidoS(an * 61. + r * 2.) * .5; vec3 ir = uIris * (.55 + .95 * f) * mix(1.25, .8, smoothstep(.4, 1., r)); ir = mix(ir, ir * vec3(1.35, 1.05, .62) + vec3(.02, .01, 0.), smoothstep(.62, .40, r) * .55); ir *= mix(1., .22, smoothstep(.80, 1., r)); ir = mix(vec3(.004), ir, smoothstep(.33, .39, r)); vec3 c = mix(ir, bl, smoothstep(.95, 1.09, r)); c *= mix(1., .38, smoothstep(.16, .62, o.y + .10 * abs(o.x))) * mix(1., .72, smoothstep(-.25, -.6, o.y)); diffuseColor.rgb = c; }`); };
  m.customProgramCacheKey = () => 'ojo1'; return m;
}
const BOLA = new THREE.SphereGeometry(1, 40, 28).rotateX(Math.PI / 2);
/** Los dos ojos en una malla: esfera con la córnea abultada, en el sitio y del tamaño que manda la cara. */
function ojosGeo(X) {
  const D = molde(), P = BOLA.attributes.position, n = P.count, pos = new Float32Array(n * 6), nor = new Float32Array(n * 6), loc = new Float32Array(n * 6), idx = [], h = D.eye / 2, sitio = [];
  for (let e = 0; e < 2; e++) { const a = [9, 9, 9], b = [-9, -9, -9]; for (let i = 0; i < h; i++) for (let k = 0; k < 3; k++) { const v = X[(D.skin + e * h + i) * 3 + k]; a[k] = Math.min(a[k], v); b[k] = Math.max(b[k], v); } const c = a.map((v, k) => (v + b[k]) / 2), R = (b[0] - a[0]) / 2; sitio.push({ c, R }); const giro = (e ? -1 : 1) * .02;
    for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), t = Math.acos(Math.min(1, z)), k = R * (1 + .055 * Math.exp(-((t / .40) ** 4))), j = (e * n + i) * 3, zz = z * Math.cos(giro) - x * Math.sin(giro), xx = x * Math.cos(giro) + z * Math.sin(giro); pos[j] = c[0] + xx * k; pos[j + 1] = c[1] + y * k; pos[j + 2] = c[2] + zz * k; nor[j] = xx; nor[j + 1] = y; nor[j + 2] = zz; loc[j] = x; loc[j + 1] = y; loc[j + 2] = z; } for (const v of BOLA.index.array) idx.push(v + e * n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aO', new THREE.BufferAttribute(loc, 3)); g.setIndex(idx); g.userData.sitio = sitio; return g;
}
function pestanas(X) { const D = molde(), o = (D.skin + D.eye) * 3, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(X.slice(o, o + D.lash * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(D.lashUv, 2)); g.setIndex(new THREE.BufferAttribute(D.lashTri, 1)); g.computeVertexNormals(); return g; }
// ---------- pelo ----------
function peloMat(barba) {
  const u = { uTinte: { value: new THREE.Color() }, uCana: { value: 0 } }, m = new THREE.MeshPhysicalMaterial({ roughness: .55, specularIntensity: .4, map: mapas().mechones.t, side: THREE.DoubleSide, alphaTest: barba ? .32 : .40, alphaToCoverage: false }); m.userData.u = u;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aT; attribute float aC; varying vec3 vTg; varying float vTo;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvTg = normalize((modelViewMatrix * vec4(aT, 0.)).xyz); vTo = aC;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTinte; uniform float uCana; varying vec3 vTg; varying float vTo; float gHeb;')
      .replace('#include <map_fragment>', '{ vec4 h = texture2D(map, vMapUv); gHeb = h.g; diffuseColor.a = h.r; vec3 c = mix(uTinte, vec3(.60, .59, .58), step(1. - uCana, fract(h.g * 7.3 + vTo * 3.1)) * uCana); diffuseColor.rgb = c * (.45 + .95 * h.g) * vTo * .72; }')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (!gl_FrontFacing) normal = -normal;')
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\nvoid luzPelo(const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 cn, const in PhysicalMaterial M, inout ReflectedLight R) { float d = dot(N, L.direction), w = clamp((d + .30) / 1.30, 0., 1.); R.directDiffuse += w * w * L.color * BRDF_Lambert(M.diffuseColor) * 1.15; vec3 H = normalize(L.direction + V), T = normalize(vTg + N * (gHeb - .5) * .5); float th = dot(T, H), s = sqrt(max(0., 1. - th * th)), th2 = dot(normalize(T + N * .22), H), s2 = sqrt(max(0., 1. - th2 * th2)); vec3 brillo = vec3(.045) * pow(s, 90.) + (M.diffuseColor * .8 + .008) * pow(s2, 30.) * .42; R.directSpecular += ${barba ? '.25' : '.7'} * brillo * smoothstep(-.1, .4, d) * L.color * (.4 + 1.1 * gHeb); }\n#undef RE_Direct\n#define RE_Direct luzPelo`); };
  m.customProgramCacheKey = () => 'pelo1' + !!barba; return m;
}
function pestMat() {
  const m = new THREE.MeshStandardMaterial({ color: '#0c0807', roughness: .7, side: THREE.DoubleSide, alphaTest: .4 }); m.defines = { USE_UV: '' }; m.userData.u = { uLargo: { value: 0 } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, m.userData.u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLargo;').replace('#include <map_fragment>', '{ float x = vUv.x * 46., f = abs(fract(x) - .5) * 2., t = 1. - vUv.y; diffuseColor.a = smoothstep(.0, .35, f - t * 1.05 + .05 + uLargo * .25) * step(t, .55 + uLargo * .45); }'); }; m.customProgramCacheKey = () => 'pest1'; return m;
}
// ---------- la cabeza entera ----------
const geos = new Map(), guarda = (k, v) => { if (geos.size > 14) { const o = geos.keys().next().value; for (const g of Object.values(geos.get(o))) g?.dispose?.(); geos.delete(o); } geos.set(k, v); return v; };
/** Mallas de una cara. `gesto`: {risa, parpado, ceno, cejas}, de 0 a 1. */
function mallas(code, sex, gesto, tocado) {
  const key = [code, sex, tocado, ...Object.entries(gesto || {}).flat()].join(); if (geos.has(key)) return geos.get(key); const q = rasgosDe(code), D = molde(), w = pesos(q, sex); for (const [k, v] of Object.entries({ risa: .10, ceno: -.38, cejas: .12, ...gesto })) w['e_' + k] = v; const X = deforma(w);
  // el cuello acaba siempre en el mismo sitio, para que case con la ropa
  { const F = D.pos, c = [0, 0, 0, 0], f = [0, 0, 0]; for (let i = 0; i < D.skin; i++) if (Math.abs(F[i * 3 + 1] + .145) < .02) { for (let k = 0; k < 3; k++) { c[k] += X[i * 3 + k]; f[k] += F[i * 3 + k]; } c[3]++; } const d = [0, 1, 2].map(k => (f[k] - c[k]) / c[3]); for (let i = 0; i < D.n; i++) for (let k = 0; k < 3; k++) X[i * 3 + k] += d[k]; }
  // y no se abre hacia los hombros: por debajo de la nuca cabe siempre dentro del cuello de la ropa
  for (let i = 0; i < D.skin; i++) { const j = i * 3, x = X[j], z = X[j + 2] + .010, t = Math.min(1, Math.max(0, (-.088 - X[j + 1]) / .022)); if (!t) continue; const r = Math.hypot(x, z), m = .0565, q = r <= m - .008 ? r : m - .008 * Math.exp((m - .008 - r) / .008), k = 1 + t * (q / r - 1); X[j] = x * k; X[j + 2] = z * k - .010; }
  const g = piel(X), P = g.attributes.position.array, N = g.attributes.normal.array, R = contorno(P, g.attributes.aB.array), ojos = ojosGeo(X), tapa = tapaGorra(tocado), h = peina(D, P, N, R, q, tapa);
  return guarda(key, { piel: g, ojos, pest: pestanas(X), pelo: h.geo, barba: barbea(D, P, N, R, q, zonaJs[q.barba]), gafas: gafas(q.gafas, ojos.userData.sitio, P, R), gorra: gorra(tocado, R), goma: h.goma, sitio: ojos.userData.sitio });
}
export class Cabeza extends THREE.Group {
  constructor() {
    super(); const g = this.g = new THREE.Group(); g.rotation.y = Math.PI / 2; this.add(g); const add = (k, m) => { const e = this[k] = new THREE.Mesh(undefined, m); e.castShadow = e.receiveShadow = true; g.add(e); return e; };
    add('piel', pielMat()); add('ojos', ojoMat()).castShadow = false; add('pest', pestMat()).castShadow = false; add('pelo', peloMat()); add('barba', peloMat(true)).castShadow = false; this.acc = new THREE.Group(); g.add(this.acc);
  }
  /** Pone una cara. `o`: {sex, gesto, gorra: colores [tela, visera], tocado: otra gorra en vez de la suya} */
  set(code, { sex = 'h', gesto = null, colores = ['#16181c', '#a30f16'], tocado = null } = {}) {
    if (!molde()) return this; const key = [code, sex, JSON.stringify(gesto), colores, tocado].join(); if (this.key === key) return this; this.key = key; const q = rasgosDe(code), T = tocado || q.gorra, M = mallas(code, sex, gesto, T); this.sitio = M.sitio;
    for (const k of ['piel', 'ojos', 'pest', 'pelo', 'barba']) { this[k].visible = !!M[k]; if (M[k]) this[k].geometry = M[k]; }
    const u = this.piel.material.userData.u, pelo = new THREE.Color(q.peloHex), barba = new THREE.Color(q.barbaColorHex); this.piel.material.color.set(q.pielHex); u.uPelo.value.copy(pelo).multiplyScalar(.62); u.uBarbaC.value.copy(barba).multiplyScalar(.75); u.uA.value.set(q.rubor, q.pecas, .12 + .88 * q.arrugas, q.brillo);
    const [c0, tp] = pintura(q.peinado), b = { no: 0, dias: .42, corta: .9, larga: .95, perilla: .8, menton: .8, bigote: .8, manillar: .85, mosca: .8, filo: .72, patillas: .8 }[q.barba]; u.uB.value.set(c0, tp, Object.keys(ZONA).indexOf(q.barba), b * (1 + q.barbaDensa * .25)); const ce = CEJAS.findIndex(e => e[0] === q.ceja); u.uC.value.set(ce < 3 ? 0 : 1, ce % 3, 1.15, q.ojosPintados); u.uD.value.set(MARCAS.findIndex(e => e[0] === q.marca), q.entradas, Math.max(0, .35 + q.ojeras * .65), q.canas);
    { const c = new THREE.Color(q.pielHex), v = q.labio; u.uLabio.value.setRGB(c.r * .80, c.g * .42, c.b * .42).lerp(v > 0 ? new THREE.Color('#8e1424') : new THREE.Color(q.pielHex).multiplyScalar(.85), Math.abs(v) * .85); }
    this.ojos.material.userData.u.uIris.value.set(q.ojoHex); this.pest.material.userData.u.uLargo.value = (sex === 'm' ? .45 : .1) + q.ojosPintados * .5; for (const [m, c] of [[this.pelo, pelo], [this.barba, barba]]) { m.material.userData.u.uTinte.value.copy(c); m.material.userData.u.uCana.value = q.canas * .9; }
    this.acc.clear(); for (const L of [M.gafas, M.gorra]) for (const e of L?.piezas || []) { const m = new THREE.Mesh(e.geo, e.mat(colores)); m.castShadow = !e.fina; m.receiveShadow = true; m.renderOrder = e.fina ? 2 : 0; this.acc.add(m); }
    if (M.goma) for (const c of Array.isArray(M.goma[0]) ? M.goma : [M.goma]) { const t = new THREE.Mesh(GOMA, GOMAT); const o = new THREE.Vector3(...c), n = Array.isArray(M.goma[0]) && c === M.goma[1] ? new THREE.Vector3(0, 1, .2) : o.clone(); t.position.copy(o).multiplyScalar(.01); t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n.normalize()); if (c === M.goma[1]) t.scale.setScalar(.7); this.acc.add(t); } return this;
  }
}
const GOMA = new THREE.TorusGeometry(.0105, .0040, 8, 20), GOMAT = new THREE.MeshStandardMaterial({ color: '#141518', roughness: .8 });
