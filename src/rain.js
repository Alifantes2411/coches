// Lluvia y nieve: gotas o copos estirados alrededor de la cámara. Todo se mueve en la tarjeta gráfica; aquí solo se acumula lo que han caído y hacia dónde van.
import * as THREE from 'three';
const BOX = new THREE.Vector3(34, 20, 34), FALL = 9.5, MANY = { ultra: 5200, alto: 3800, medio: 2200, bajo: 1200 }; // m, m/s y gotas con aguacero
export class Rain {
  constructor(scene) {
    const n = this.n = MANY.ultra, g = this.g = new THREE.InstancedBufferGeometry(), S = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) S[i] = Math.random();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(S, 4));
    this.u = { off: { value: new THREE.Vector3() }, vel: { value: new THREE.Vector3() }, box: { value: BOX }, tint: { value: new THREE.Color(.5, .55, .6) }, near: { value: .8 }, snow: { value: 0 } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `attribute vec4 seed; uniform vec3 off, vel, box; uniform float near, snow; varying float a; varying vec2 q;
      void main(){ vec3 r = mod(seed.xyz * box + off - cameraPosition, box) - box * .5; float d = length(r); a = smoothstep(near, near + 1.6, d) * smoothstep(17., 9., d) * (.45 + .55 * seed.w); q = vec2(position.x, position.y);
        vec3 s = vel * (.010 + .006 * seed.w); float sz = .012 + .020 * seed.y; if (snow > .5) { s = vel * .006 + vec3(sin(seed.x * 90. + off.y * 1.7), 0., cos(seed.z * 90. + off.y * 1.3)) * .004; s *= max(length(s), sz) / max(length(s), 1e-4); } vec3 side = normalize(cross(s, r) + vec3(1e-5)); vec3 p = cameraPosition + r + s * (position.y - .5) + side * position.x * mix(.0018 + .0008 * d, sz * .5, snow); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: 'uniform vec3 tint; uniform float snow; varying float a; varying vec2 q; void main(){ if (snow > .5) { vec2 p = vec2(q.x, q.y * 2. - 1.); gl_FragColor = vec4(tint, a * smoothstep(1., .25, dot(p, p)) * .95); return; } float k = (1. - q.x * q.x) * smoothstep(0., .25, q.y) * smoothstep(1., .7, q.y); gl_FragColor = vec4(tint, a * k * .8); }' }));
    this.m.frustumCulled = false; this.m.renderOrder = 8; this.m.visible = false; scene.add(this.m); this.last = new THREE.Vector3(); this.cv = new THREE.Vector3(); this.top = n;
  }
  set(weather) { this.w = weather; this.fresh = true; this.u.snow.value = weather?.spec.snow ? 1 : 0; if (this.haze) this.light(this.haze); }
  off() { this.w = null; this.m.visible = false; }
  setQuality(k) { this.top = MANY[k]; }
  light(haze) { this.haze = haze; const s = this.w?.spec.snow; this.u.tint.value.setRGB(...haze.map(v => s ? v * 1.7 + .30 : v * 1.5 + .05), THREE.LinearSRGBColorSpace); }
  /** `inside`: vista interior; las gotas no entran en el habitáculo. */
  update(dt, cam, inside) {
    const w = this.w, sn = w?.spec.snow || 0, k = w ? sn ? w.fall ?? sn : w.rain : 0, fall = sn ? 1.5 : FALL; this.m.visible = k > .02; const P = cam.position; if (!this.m.visible) { this.last.copy(P); this.fresh = true; return; }
    if (this.fresh || dt <= 0) this.cv.set(0, 0, 0); else { const f = 1 - Math.exp(-dt * 12); this.cv.x += ((P.x - this.last.x) / dt - this.cv.x) * f; this.cv.y += ((P.y - this.last.y) / dt - this.cv.y) * f; this.cv.z += ((P.z - this.last.z) / dt - this.cv.z) * f; if (this.cv.lengthSq() > 8100) this.cv.setLength(90); } this.fresh = false; this.last.copy(P);
    const o = this.u.off.value, wx = w.wind.x * .8, wz = w.wind.z * .8; o.x = (o.x + wx * dt) % BOX.x; o.y = (o.y - fall * dt) % BOX.y; o.z = (o.z + wz * dt) % BOX.z; this.u.vel.value.set(wx - this.cv.x, -fall - this.cv.y, wz - this.cv.z); this.u.near.value = inside ? 2.2 : .8; this.g.instanceCount = Math.min(this.top, Math.ceil(this.top * k));
  }
}
