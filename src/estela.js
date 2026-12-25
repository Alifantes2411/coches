// Rebufo a la vista: hilos de aire que se sueltan del coche de delante y pasan pegados al tuyo. Cuanto más metido vas en su hueco, más hilos y más marcados.
import * as THREE from 'three';
const N = 60, SEG = 26;
const VS = `attribute vec4 seed; uniform mat4 uCar; uniform vec3 uLead, uSize; uniform float uK, uTrip, uNear; varying float a; varying float v;
  // forma del coche vista de lado: morro bajo, techo en medio y caída hacia atrás
  float roof(float x){ float n = smoothstep(uSize.x + 1.6, uSize.x * .30, x), c = smoothstep(uSize.x * .85, -.3, x), r = smoothstep(-uSize.x * .45, -uSize.x * 1.15, x); return mix(mix(.62, .72, n), 1., c) - r * .26; }
  vec3 path(float x){
    float far = smoothstep(uSize.x, max(uLead.x, uSize.x + .5), x), s = sin(seed.x), c = cos(seed.x), gap = .07 + .16 * seed.w;
    vec3 mine = vec3(x, .30 + (uSize.y * roof(x) + gap - .30) * pow(s, .7), sign(c) * pow(abs(c), .5) * (uSize.z * mix(1., .93, smoothstep(.5, 1., s)) + gap));
    vec3 lead = vec3(x, .28 + .95 * s, c * .88); vec3 p = mix(mine, lead, far); p.yz += uLead.yz * far;
    float w = x * .9 + seed.y * 40. + uTrip * .55; p.y += sin(w) * .035 * (.2 + far); p.z += cos(w * 1.13) * .05 * (.2 + far); return p; }
  void main(){
    float tail = -uSize.x - 3.2, head = uLead.x, L = head - tail, len = 2.6 + 3.4 * seed.z, trip = (L + len) / 1.0, go = mod(uTrip * (.85 + .3 * seed.w) + seed.y * trip, trip), x = head + len - go - len * position.x;
    v = position.y; float on = smoothstep(seed.y - .06, seed.y + .06, uK * 1.12); x = clamp(x, tail, head);
    a = on * (.35 + .65 * uK) * sin(3.14159 * position.x) * smoothstep(tail, tail + 2.4, x) * smoothstep(head, head - 1.2, x);
    vec3 p = (uCar * vec4(path(x), 1.)).xyz, q = (uCar * vec4(path(x - .12), 1.)).xyz, e = p - cameraPosition; float d = length(e); a *= smoothstep(uNear, uNear * 3.2, d);
    vec3 side = normalize(cross(q - p, e) + vec3(1e-6)); p += side * position.y * (.0045 / (1. + uNear * uNear * 2.4) + .0016 * d) * (.7 + .6 * seed.w); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
const FS = 'uniform vec3 tint; varying float a, v; void main(){ float k = a * (1. - v * v); if (k < .004) discard; gl_FragColor = vec4(tint, k * .85); }';

export class Slipstream {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(), P = [], I = [], S = new Float32Array(N * 4);
    for (let i = 0; i <= SEG; i++) { P.push(i / SEG, -1, 0, i / SEG, 1, 0); if (i < SEG) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    for (let i = 0; i < N; i++) { const r = k => { const q = Math.sin((i + 1) * k) * 43758.5; return q - Math.floor(q); }; S.set([.16 + (i * .618034 % 1) * (Math.PI - .32), (i + .5) / N, r(12.9898), r(78.233)], i * 4); } // repartidos por todo el contorno
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.setAttribute('seed', new THREE.InstancedBufferAttribute(S, 4)); g.instanceCount = N;
    this.u = { uCar: { value: new THREE.Matrix4() }, uLead: { value: new THREE.Vector3(10, 0, 0) }, uSize: { value: new THREE.Vector3(2, 1.45, .85) }, uK: { value: 0 }, uTrip: { value: 0 }, uNear: { value: .5 }, tint: { value: new THREE.Color(1, 1, 1) } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: VS, fragmentShader: FS })); this.m.frustumCulled = false; this.m.renderOrder = 7; this.m.visible = false; scene.add(this.m); this.k = 0; this.v = new THREE.Vector3();
  }
  /** Blancos con la luz del circuito: ni apagados de día ni encendidos de noche. */
  light(sunE, haze) { this.u.tint.value.setRGB(...haze.map((h, i) => .25 + h * .7 + sunE[i] / Math.PI * .35), THREE.LinearSRGBColorSpace); }
  /** `me`: tu coche (root); `lead`: el que te abre hueco, o nada; `k`: cuánto rebufo, 0..1; `inside`: vista de capó o interior, con los hilos muy cerca del ojo. */
  update(dt, me, lead, k, speed, inside = false) {
    const u = this.u; let go = lead ? Math.min(1, Math.max(0, (k - .06) / .62)) : 0;
    if (lead) { me.root.updateMatrixWorld(); const v = me.root.worldToLocal(this.v.copy(lead.root.position)), a = Math.abs(v.z) / Math.max(1, v.x); v.x = Math.max(4.4, v.x - 1.7); v.z = Math.max(-.24 * v.x, Math.min(.24 * v.x, v.z)); go *= Math.min(1, Math.max(0, (.62 - a) / .3)); } // en curva, con el otro ya muy de lado, el aire no hace un codo: se va apagando
    this.k += (go - this.k) * (1 - Math.exp(-dt / (go > this.k ? .22 : .30))); this.m.visible = this.k > .01; if (!this.m.visible) { this.k = go ? this.k : 0; return; }
    u.uNear.value = inside ? .8 : .5; u.uK.value = this.k; u.uTrip.value = (u.uTrip.value + dt * (9 + speed * .42)) % 9973; me.root.updateMatrixWorld(); u.uCar.value.copy(me.root.matrixWorld);
    if (lead) { const v = this.v, L = u.uLead.value, f = 1 - Math.exp(-dt / .12); if (this.was !== lead) { this.was = lead; if (this.k < .1) L.copy(v); } L.lerp(v, f); }
    const s = me.size; if (s) u.uSize.value.set(s.x, s.y, s.z);
  }
  off() { this.k = 0; this.m.visible = false; }
}
