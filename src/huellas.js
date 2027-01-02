// Rodadas de los coches que pisan el aceite o la arena: el dibujo de la goma marcado en el charco, el surco en la arena y lo que cada rueda se lleva pegado y va dejando por el asfalto. Una sola malla que se va reutilizando.
import * as THREE from 'three';
import { newProjection } from '../engine/index.ts';
const TRAMOS = 9000, PASO = .28, LEJOS = 150 * 150, LARGO = 420 * 420; // m²: lo del aceite solo se marca cerca; la tierra, también la que dejan los de delante
/** Lo que marca cada rueda. aceite: goma negra y brillante que sale del charco; charco: la goma aparta el aceite; surco: arena aplastada; polvo: arena pegada que se va soltando; los tres últimos, lo que traen las ruedas de fuera del asfalto (src/barro.js). */
const TIPO = { aceite: 0, charco: 1, surco: 2, polvo: 3, tierra: 4, hierba: 5, grava: 6 };

function material(u) {
  const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .3, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aH; attribute float aT; varying vec4 vH; varying float vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = aH; vT = aT;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vH; varying float vT; uniform vec3 uTierra; uniform float uAgua; float gB, gAlt;
      float hh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float nh(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1,0)), f.x), mix(hh(i + vec2(0,1)), hh(i + vec2(1,1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `float u = vH.x, v = vH.y, f = vH.z, au = abs(u); vec2 q = vec2(u * .09, v) + vH.w * 37.; float n = nh(q * 26.) * .6 + nh(q * 70.) * .4, lejos = clamp(fwidth(v) * 22., 0., 1.);
        // dibujo de la goma: dos canales a lo largo y tacos en espiga
        float canal = smoothstep(.05, .10, abs(au - .34)), taco = smoothstep(.10, .24, abs(fract(v * 17. + au * 1.5) - .5) * 2.), dib = mix(canal * taco, .72, lejos), borde = smoothstep(1., .86, au + (n - .5) * .22);
        gAlt = 0.; float a = 0.; vec3 c = vec3(.012, .011, .010); gB = .16;
        if (vT < .5) { a = borde * dib * smoothstep(.0, .42, f * 1.25 - n * .55) * .88; c = mix(vec3(.026, .024, .021), vec3(.010), f); gB = mix(.62, .15, f); }
        else if (vT < 1.5) { float cresta = smoothstep(.62, .86, au) * smoothstep(1.02, .9, au); a = f * max(cresta * .9, borde * (1. - cresta) * mix(.62, .3, dib)); c = mix(mix(vec3(.050, .049, .047), vec3(.022), dib), vec3(.006), cresta); gB = mix(.42, .05, cresta); gAlt = cresta * .004; }
        else if (vT < 2.5) { float cresta = smoothstep(.70, .90, au) * smoothstep(1.06, .94, au); a = f * max(cresta, borde) * .95; c = mix(vec3(.315, .268, .192), vec3(.205, .172, .122), dib) * (.72 + .55 * n); c = mix(c, vec3(.40, .345, .255) * (.75 + .5 * n), cresta); gB = .95; gAlt = cresta * .010 - dib * .007 * borde; }
        else if (vT > 3.5) { vec3 t = vT < 4.5 ? uTierra : vT < 5.5 ? vec3(.175, .135, .075) : vec3(.36, .31, .23); float gr = nh(q * 9.); a = smoothstep(1.06, .55, au + (n - .5) * .7) * mix(mix(.45, 1., dib), 1., smoothstep(.55, .95, f)) * smoothstep(.02, .42, f * 1.25 - n * .32 - gr * .16) * .90; c = t * (.72 + .6 * n) * mix(1.12, .55, uAgua); gB = mix(.97, .42, uAgua); gAlt = a * n * .006; }
        else { a = borde * mix(.35, 1., dib) * smoothstep(.08, .55, f * 1.15 - n * .75) * .62; c = vec3(.40, .35, .265) * (.7 + .6 * n); gB = .97; }
        diffuseColor.rgb = c; diffuseColor.a = a; if (a < .012) discard;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (gAlt != 0. || vT > .5) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), rx = cross(sy, normal), ry = cross(normal, sx); float dt = dot(sx, rx) * faceDirection; vec3 gr = sign(dt) * (clamp(dFdx(gAlt), -.01, .01) * rx + clamp(dFdy(gAlt), -.01, .01) * ry); normal = normalize(mix(normal, normalize(abs(dt) * normal - gr), 1. - lejos * .8)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gB;');
  }; m.customProgramCacheKey = () => 'huellas'; return m;
}

export class Huellas {
  constructor(scene) {
    const g = this.g = new THREE.BufferGeometry(), n = TRAMOS * 4, I = new Uint32Array(TRAMOS * 6); for (let i = 0; i < TRAMOS; i++) I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6);
    for (const [k, z] of [['position', 3], ['normal', 3], ['aH', 4], ['aT', 1]]) { const a = new THREE.BufferAttribute(new Float32Array(n * z), z); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.setIndex(new THREE.BufferAttribute(I, 1));
    this.u = { uTierra: { value: new THREE.Color(.27, .20, .13) }, uAgua: { value: 0 } }; this.m = new THREE.Mesh(g, material(this.u)); this.m.frustumCulled = false; this.m.receiveShadow = true; this.m.renderOrder = 2; scene.add(this.m); this.pr = newProjection(); this.base = new Float32Array(TRAMOS * 4); this.at = new Int32Array(TRAMOS); this.para();
  }
  /** Todo fuera; queda una marca bajo el mapa para que el material se prepare con los demás. */
  para() { this.i = this.n = 0; this.W = []; this.g.attributes.position.array.fill(-600); for (const k in this.g.attributes) { this.g.attributes[k].clearUpdateRanges(); this.g.attributes[k].needsUpdate = true; } this.g.setDrawRange(0, 6); this.m.visible = true; }
  empieza(R) { this.para(); this.m.visible = false; this.W = R.cars.map(() => Array.from({ length: 4 }, () => ({ x: 0, y: 0, z: 0, rx: 0, rz: 0, f: 0, t: -1, v: 0, arena: 0, aceite: 0, on: false }))); }
  /** Une este punto con el anterior de esa rueda. */
  tramo(w, x, y, z, rx, rz, h, f, t, pr, id) {
    const d = Math.hypot(x - w.x, z - w.z); if (w.on && w.t === t && d < PASO) return; const v = w.v + d;
    if (w.on && w.t === t && d < 2.5 && (w.f > 0 || f > 0)) {
      const i = this.i, A = this.g.attributes; this.at[i] = pr.i; const P = A.position.array, N = A.normal.array, H = A.aH.array, T = A.aT.array, l = 1 / Math.hypot(1, pr.grade), nx = -pr.grade * pr.tx * l, nz = -pr.grade * pr.tz * l; this.i = (i + 1) % TRAMOS; this.n = Math.min(TRAMOS, this.n + 1); let p = i * 12, q = i * 16;
      for (let k = 0; k < 4; k++) { const b = k > 1, s = k % 2 ? 1 : -1; P[p] = b ? x + rx * h * s : w.x + w.rx * h * s; P[p + 1] = b ? y : w.y; P[p + 2] = b ? z + rz * h * s : w.z + w.rz * h * s; N[p] = nx; N[p + 1] = l; N[p + 2] = nz; H[q] = s * 1.08; H[q + 1] = b ? v : w.v; H[q + 2] = this.base[i * 4 + k] = b ? f : w.f; H[q + 3] = id; T[i * 4 + k] = t; p += 3; q += 4; }
      if (!this.sube) { this.sube = true; this.desde = i; this.son = 0; } this.son++;
    }
    w.x = x; w.y = y; w.z = z; w.rx = rx; w.rz = rz; w.f = f; w.t = t; w.v = v; w.on = true;
  }
  /** La arena que echan encima tapa las rodadas que ya había en el aceite. */
  tapa(A) { if (!A?.manchas.some(m => m.polvo > 0 && m.polvo < 1) && this.tapado === A.manchas.length) return; this.tapado = A.manchas.length; const T = this.g.attributes, P = T.position.array, H = T.aH; let v = false; for (let i = 0; i < this.n; i++) { if (T.aT.array[i * 4] > 1.5) continue; const p = i * 12, m = A.donde(this.at[i], (P[p] + P[p + 9]) / 2, (P[p + 2] + P[p + 11]) / 2), k = m ? 1 - Math.min(1, m.polvo * 1.6) : 1; if (k === 1) continue; for (let q = 0; q < 4; q++) H.array[(i * 4 + q) * 4 + 2] = this.base[i * 4 + q] * k; v = true; } if (v) { H.clearUpdateRanges(); H.needsUpdate = true; } }
  update(R, A, eye, fx, PUFF) {
    const T = R.T, aceite = !!A?.manchas.length; if (fx?.tierra) this.u.uTierra.value.setRGB(...fx.tierra, THREE.LinearSRGBColorSpace); this.u.uAgua.value = Math.min(1, (R.weather?.wet || 0) * 1.4); for (const c of R.cars) {
      const b = c.barro, trae = b && (b.suelta[0] > .05 || b.suelta[1] > .05 || b.suelta[2] > .05 || b.suelta[3] > .05); if (!aceite && !trae) { if (this.W[c.idx]?.[0].on || this.W[c.idx]?.[2].on) for (const w of this.W[c.idx]) w.on = false; continue; }
      if (c.out || c.grua) continue; const S = c.v.sim, B = S.body, W = this.W[c.idx]; if (!W || (B.position.x - eye.x) ** 2 + (B.position.z - eye.z) ** 2 > (trae ? LARGO : LEJOS)) { if (W) for (const w of W) w.on = false; continue; }
      const sp = c.v.speed; for (let i = 0; i < 4; i++) {
        const w = W[i], h = S.hub[i], x = B.position.x + h.x, z = B.position.z + h.z, oil = S.oily[i]; if (S.contacts[i].surface > 1 || S.corners && S.corners[i].load <= 0) { w.on = false; continue; } const m = aceite ? A.donde(c.v.pr.i, x, z) : null, lleva = trae ? b.suelta[i] : 0; if (!m && oil < .06 && w.arena < .05 && lleva < .05) { w.on = false; continue; }
        const d = w.on ? Math.hypot(x - w.x, z - w.z) : 0; if (w.on && d < (lleva && !m ? Math.min(1.6, Math.max(.5, sp * .035)) : PASO) && d > 0) continue; let t, f; if (m && m.polvo > .45) { t = TIPO.surco; f = Math.min(1, sp / 3) * Math.min(1, m.q * 3); w.arena = 1; if (fx && sp > 5 && Math.random() < .5) fx.puff(x, S.contacts[i].height + .06, z, B.velocity.x * .3, B.velocity.z * .3, PUFF.dirt, Math.min(.26, sp * .009), .8); } else if (m) { t = TIPO.charco; f = Math.min(1, m.q * 4) * (m.agua ? .5 : 1); w.aceite = 1; w.arena = 0; }
        else if (lleva >= .05 && oil < .3) { t = 3 + b.k[i]; f = lleva; } else if (w.arena > .05) { t = TIPO.polvo; w.arena *= Math.exp(-d / 16); f = w.arena; } else { t = TIPO.aceite; f = Math.min(1, oil * 1.1); }
        const pr = T.project(x, z, c.v.pr.i, this.pr); if (w.on && w.t !== t) w.t = t; /* sin hueco al cambiar de tipo */ this.tramo(w, x, pr.y + .017, z, B.right.x, B.right.z, .105 + .012 * (i > 1), f, t, pr, (c.idx * 4 + i) / 64);
      }
    }
    if (this.sube) { this.sube = false; const a = this.desde, n = Math.min(this.son, TRAMOS), fin = Math.min(n, TRAMOS - a); /* todo lo de este fotograma, de una vez y no rueda a rueda */ for (const k in this.g.attributes) { const A = this.g.attributes[k], z = A.itemSize * 4; A.addUpdateRange(a * z, fin * z); if (n > fin) A.addUpdateRange(0, (n - fin) * z); A.needsUpdate = true; } this.g.setDrawRange(0, this.n * 6); this.m.visible = true; }
  }
}
