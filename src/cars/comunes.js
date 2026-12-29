// Lo que comparten los coches de siempre (car.js) y los de Blender (coche-juego.js): acabados del taller, corona del disco al rojo y fogonazo del escape.
import * as THREE from 'three';
const PI = Math.PI;
export const FINISH = { brillo: [-1, -1, 1, 0, .02], satinado: [.40, -1, .30, 0, .42], mate: [.72, .12, .05, 0, .6], perlado: [-1, -1, 1, 1, .02], cromo: [.07, 1, .5, 0, .02] }, SKIN = { color: 0, negro: 1, carbono: 2, blanco: 3, propio: 4 }, RIM = { negro: ['#0c0d0f', .30, .2], blanco: ['#e9ebea', .34, 0], antracita: ['#33363b', .34, .6], oro: ['#b88a2c', .30, .75], bronce: ['#6d4a2a', .34, .75], rojo: ['#a30d10', .32, .1] };
export const CAL = { rojo: ['#b3100c', .30, .05], amarillo: ['#e0a800', .32, .05], azul: ['#1450b8', .30, .1], oro: ['#b88a2c', .30, .7] };
export const GILT = { malla: '#d2b06a', multi: '#d2b06a', brujula: '#d8c08a', cuatro: '#e0cc98', garganta: '#b08a66', seis: '#9a7450', rally: '#f4f4f4', disco: '#f4f4f4', tramo: '#f4f4f4' }; // llantas que vienen doradas: el velo al girar también
export const SHADE = { serie: .46, claras: .10, suaves: .56, medias: .70, oscuras: .86, negras: .97, espejo: .90 }, WRAPS = ['wrap', 'plate', 'c1', 'c2', 'c3', 'c4', 'cd', 'cn', 'num', 'fondo', 'ads'];
/** Corona que brilla encima del disco: más viva en la pista que barre la pastilla. */
export function glowRing(outer, to, mats, inner = .079) {
  const g = glowRing.g ||= new Map(); let geo = g.get(outer + inner); if (!geo) { geo = new THREE.RingGeometry(inner, outer, 48, 4); const P = geo.attributes.position, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const r = (Math.hypot(P.getX(i), P.getY(i)) - inner) / (outer - inner), a = Math.atan2(P.getY(i), P.getX(i)); c.fill((.35 + .65 * Math.sin(Math.min(1, r * 1.05) * PI * .86 + .22)) * (.90 + .10 * Math.sin(a * 5)), i * 3, i * 3 + 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.set(outer + inner, geo); }
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); mats.push(m); const o = new THREE.Mesh(geo, m); o.position.z = .0125; o.visible = false; o.userData.near = true; to.add(o); return o;
}
/** Fogonazo: tres láminas cruzadas a lo largo del chorro, con el núcleo azul junto al tubo y la punta naranja. */
export function flameGeo() {
  if (flameGeo.g) return flameGeo.g; const P = [], U = []; for (let i = 0; i < 3; i++) { const a = i * PI / 3, c = Math.cos(a) * .085, s = Math.sin(a) * .085, q = [[0, -1], [-1, -1], [-1, 1], [0, -1], [-1, 1], [0, 1]]; for (const [x, w] of q) { P.push(x * .44, w * c, w * s); U.push(-x, w); } }
  const g = flameGeo.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
}
export const flameMaterial = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, seed: { value: 0 } }, vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 q; uniform float k, seed; float n(float x){ return sin(x * 3.1 + seed * 7.) * .5 + sin(x * 7.7 + seed * 13.) * .3 + sin(x * 15. - seed * 5.) * .2; }
    void main(){ float x = q.x, w = (.30 + .75 * sqrt(x) * (1. - x * .72)) * (1. + .30 * n(x * 2.2)), r = abs(q.y + .16 * n(x * 1.7 + 3.) * x) / max(w, .02), e = pow(max(0., 1. - r), 1.6) * smoothstep(1., .35, x + .22 * n(q.y * 2.)) * smoothstep(0., .03, x);
      vec3 c = mix(vec3(.25, .55, 2.2), vec3(2.6, 1.05, .22), smoothstep(.02, .30, x)); c = mix(c, vec3(1.6, .28, .03), smoothstep(.45, 1., x)); c += vec3(1.4, 1.2, .9) * pow(e, 3.); gl_FragColor = vec4(c * e * k * 7., 1.); }` });
