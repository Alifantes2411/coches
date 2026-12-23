// Carga el exterior ya preparado de cada coche (src/cars/shell/*.bin, hecho por tools/forja.mjs) y sus materiales.
import * as THREE from 'three';
import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import c3 from './shell/c3.bin'; import p206 from './shell/p206.bin'; import fiesta from './shell/fiesta.bin'; import ibiza from './shell/ibiza.bin'; import clio from './shell/clio.bin'; import corsa from './shell/corsa.bin'; import polo from './shell/polo.bin'; import punto from './shell/punto.bin';
const BIN = { c3, p206, fiesta, ibiza, clio, corsa, polo, punto };
/** Hay que esperarla una vez antes de crear el primer coche. */
export const shellReady = MeshoptDecoder.ready;

/** { meta, near: {material: geometría}, far: {...} }. La mitad derecha se refleja para hacer la izquierda. */
export function loadShell(id) {
  const raw = gunzipSync(BIN[id]), n = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true), { meta, parts } = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), base = 4 + n, by = [{}, {}];
  for (const q of parts) { const V = new Int16Array(q.n * 8), I = new Uint32Array(q.k); MeshoptDecoder.decodeVertexBuffer(new Uint8Array(V.buffer), q.n, 16, raw.subarray(base + q.v[0], base + q.v[0] + q.v[1])); MeshoptDecoder.decodeIndexBuffer(new Uint8Array(I.buffer), q.k, 4, raw.subarray(base + q.i[0], base + q.i[0] + q.i[1])); const [side, mat] = q.name.split(':'); (by[q.lod][mat] ||= []).push({ V, I, n: q.n, both: side === 'h' }); }
  const build = L => { let nv = 0, ni = 0; for (const q of L) { const k = q.both ? 2 : 1; nv += q.n * k; ni += q.I.length * k; }
    const P = new Float32Array(nv * 3), N = new Int16Array(nv * 4), X = new Uint32Array(ni); let v = 0, x = 0;
    for (const q of L) for (const s of q.both ? [1, -1] : [1]) { for (let i = 0; i < q.n; i++) { const a = i * 8, b = (v + i) * 3, c = (v + i) * 4; P[b] = q.V[a] / 14000; P[b + 1] = q.V[a + 1] / 14000; P[b + 2] = q.V[a + 2] / 14000 * s; N[c] = q.V[a + 4]; N[c + 1] = q.V[a + 5]; N[c + 2] = q.V[a + 6] * s; N[c + 3] = q.V[a + 3]; } for (let i = 0; i < q.I.length; i += 3) { X[x++] = v + q.I[i]; X[x++] = v + q.I[i + (s > 0 ? 1 : 2)]; X[x++] = v + q.I[i + (s > 0 ? 2 : 1)]; } v += q.n; }
    const g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(N, 4); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 0, true)); g.setAttribute('aAo', new THREE.InterleavedBufferAttribute(ib, 1, 3, true)); g.setIndex(new THREE.BufferAttribute(X, 1)); return g; };
  const all = o => Object.fromEntries(Object.entries(o).map(([m, L]) => [m, build(L)])); return { meta, near: all(by[0]), far: all(by[1]) };
}

// ---------- materiales ----------
const std = (color, rough = .6, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
const H31 = 'float h31(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }';
/** Sombra propia guardada en la malla (ranuras, huecos, bajos). `inner`: por dentro se ve el tapizado. */
export function shade(m, o = {}) {
  const u = m.userData.u ||= {}; if (o.inner) Object.assign(u, { uInside: { value: .35 }, uRoof: { value: new THREE.Vector3(.4, .4, .4) }, uBelt: { value: 1 } });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAo; varying float vAo; varying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo = aAo; vObj = position;');
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vAo; varying vec3 vObj; ${H31} ${o.inner ? 'uniform float uInside, uBelt; uniform vec3 uRoof;' : ''} ${o.head || ''}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        ${o.color || ''} ${o.inner ? 'if (!gl_FrontFacing) diffuseColor.rgb = mix(vec3(0.030, 0.032, 0.036), uRoof * (.93 + .14 * h31(floor(vObj * 1400.0))), smoothstep(uBelt, uBelt + .05, vObj.y)) * mix(.5, 1.0, uInside); else' : ''} diffuseColor.rgb *= smoothstep(-.12, .45, vAo);`)
      .replace('#include <aomap_fragment>', `{ float ao = clamp(vAo, 0., 1.); reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao; reflectedLight.directSpecular *= smoothstep(.1, .6, ao);
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= ao * ao; clearcoatSpecularDirect *= smoothstep(.1, .6, ao);
        #endif
        }`);
    if (o.normal) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.normal}`); if (o.inner) f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gl_FrontFacing ? roughness : .95;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gl_FrontFacing ? metalness : 0.;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          if (!gl_FrontFacing) material.clearcoat = 0.;
        #endif`).replace('#include <opaque_fragment>', 'if (!gl_FrontFacing) outgoingLight = min(outgoingLight * .62, vec3(.75));\n#include <opaque_fragment>');
    if (o.glow) f = f.replace('#include <emissivemap_fragment>', o.glow); s.fragmentShader = f;
  };
  const key = 'chapa' + [!!o.inner, o.id || '']; m.customProgramCacheKey = () => key; return m;
}
export const paintMaterial = color => shade(new THREE.MeshPhysicalMaterial({ color, roughness: .45, clearcoat: 1, clearcoatRoughness: .025, side: THREE.DoubleSide }), { inner: true, id: 'pintura' });
// estrías de los reflectores y pilotos: se apagan a distancia para que no parpadeen
const flutes = (axis, freq, amp) => `{ float q = vObj.${axis} * ${freq.toFixed(1)}, fd = clamp(1.4 - fwidth(q) * .55, 0., 1.); vec3 ax = normalize((viewMatrix * vec4(${axis === 'z' ? '0.,0.,1.' : '0.,1.,0.'}, 0.)).xyz); normal = normalize(normal + ax * sin(q) * ${amp.toFixed(2)} * fd); }`;
// tallado del plástico transparente: celdas con el centro brillante, como en las fotos
const LENS = '{ vec2 c = vec2(vObj.y, abs(vObj.z) > .5 ? abs(vObj.z) * .8 - abs(vObj.x) : vObj.z) * 20.; vec2 w = fwidth(c); float fd = clamp(1.3 - max(w.x, w.y) * 1.2, 0., 1.), r = length(fract(c) - .5); diffuseColor.rgb *= mix(.8, .62 + .5 * smoothstep(.70, .15, r), fd); }';
let SM; export function solids() {
  if (SM) return SM; const D = { side: THREE.DoubleSide }, grain = { id: 'grano', normal: '{ vec3 q = vObj * 520.; float fd = clamp(1.2 - length(fwidth(q)) * .8, 0., 1.); normal = normalize(normal + (vec3(h31(floor(q)), h31(floor(q) + 7.), h31(floor(q) + 13.)) - .5) * .30 * fd); }' };
  SM = {
    rubber: shade(std('#08080a', .62, 0, D)), plastic: shade(std('#24272a', .62, 0, D), grain), black: shade(std('#0b0c0d', .5, 0, D)), dark: shade(std('#050506', .95, 0, D)), chrome: shade(std('#dfe2e5', .10, 1, D)), exhaust: shade(std('#77797c', .3, 1, D)),
    gloss: shade(new THREE.MeshPhysicalMaterial({ color: '#050607', roughness: .3, clearcoat: 1, clearcoatRoughness: .04, side: THREE.DoubleSide })), alu: shade(std('#b9bdc2', .28, .9, D)), silver: shade(std('#8f9397', .34, .72, D)), anthra: shade(std('#2b2d30', .5, .7, D)),
    housing: shade(std('#8f959a', .26, .85, D)), housingD: shade(std('#33373b', .4, .6, D)), housingB: shade(std('#101214', .35, .3, D)), reflector: shade(std('#eef2f5', .10, 1, { ...D, envMapIntensity: 1.35 }), { id: 'estria', normal: flutes('z', 520, .22) }), refS: shade(std('#cfd5da', .22, .9, D), { id: 'estriaf', normal: flutes('z', 900, .35) }), refO: shade(std('#e08a2c', .2, .6, D), { id: 'estriaf', normal: flutes('z', 900, .35) }),
    lensW: shade(new THREE.MeshPhysicalMaterial({ color: '#9aa1a6', roughness: .2, metalness: .75, clearcoat: 1, clearcoatRoughness: .03, side: THREE.DoubleSide }), { id: 'pilotoB', color: LENS, normal: flutes('y', 1500, .16) }), lensS: shade(new THREE.MeshPhysicalMaterial({ color: '#5d6066', roughness: .24, metalness: .45, clearcoat: 1, clearcoatRoughness: .03, side: THREE.DoubleSide }), { id: 'pilotoS', normal: flutes('y', 420, .10) }), lensO: shade(new THREE.MeshPhysicalMaterial({ color: '#d2600a', roughness: .25, clearcoat: 1, clearcoatRoughness: .03, side: THREE.DoubleSide }), { id: 'piloto', normal: flutes('y', 1500, .16) }),
  }; return SM;
}
/** Pilotos rojos: `k` es la luz que dan al frenar. */
export const tailMaterial = (color, k) => { const m = new THREE.MeshPhysicalMaterial({ color, roughness: .30, specularIntensity: .6, clearcoat: .55, clearcoatRoughness: .03, side: THREE.DoubleSide }); m.userData.u = { uBrake: { value: 0 }, uGlow: { value: k } };
  return shade(m, { id: 'freno', head: 'uniform float uBrake, uGlow;', color: `float gDead = 0.; { vec2 c = vec2(vObj.y, abs(vObj.z) > .5 ? (vObj.z < 0. ? -vObj.z : vObj.z) * .8 - vObj.x : vObj.z) * 130.; vec2 w = fwidth(c); float fd = clamp(1.3 - max(w.x, w.y) * 1.2, 0., 1.); vec2 g = abs(fract(c) - .5); float r = length(fract(c) - .5); diffuseColor.rgb *= mix(1., .86 + .26 * smoothstep(.60, .10, r) - .14 * smoothstep(.40, .5, max(g.x, g.y)), fd); }`, glow: 'totalEmissiveRadiance += diffuseColor.rgb * uGlow * (uBrake * 5. + .12) * (1. - gDead) * (gl_FrontFacing ? 1. : 0.);' }); };
export function glassMaterial(tint, k = 1) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#000', roughness: .02, metalness: 0, specularIntensity: 1, ior: 1.6, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.userData.u = { uTint: { value: tint }, uSpec: { value: k } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, m.userData.u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTint, uSpec;').replace('#include <opaque_fragment>', 'gl_FragColor = vec4(min(outgoingLight * uSpec, vec3(6.0)), uTint);'); };
  m.customProgramCacheKey = () => 'luna'; return m;
}
