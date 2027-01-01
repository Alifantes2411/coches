// Lo que está tapado no se dibuja: cada pieza del escenario y cada rival lleva una caja invisible, y la tarjeta dice si se vería algún punto de ella detrás de lo que ya hay pintado. La respuesta llega unos fotogramas después, sin esperar; por eso las cajas van holgadas y lo que asoma vuelve antes de verse.
import * as THREE from 'three';
/** Capa de lo escondido: la cámara principal no la mira, pero sí las sombras, los espejos y los reflejos, donde sigue haciendo falta. */
export const CAPA_TAPADO = 3; const CAPA_SONDA = 4;
const CERCA = 45, PUNTO = .0008; // metros a los que nunca se esconde nada, y tamaño en pantalla (radio entre distancia) por debajo del cual ya no se ve
const _b = new THREE.Box3(), _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _e = new THREE.Sphere();
export class Oculta {
  constructor(renderer, scene, cam) {
    this.r = renderer; this.gl = renderer.getContext(); this.cam = cam; this.on = true; this.L = []; this.coches = new Map(); this.n = 0; this.tapados = 0; cam.layers.enable(CAPA_SONDA);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, colorWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, uniforms: { uC: { value: new THREE.Vector3(0, -9e5, 0) }, uH: { value: new THREE.Vector3(.01, .01, .01) } }, vertexShader: 'uniform vec3 uC, uH; void main(){ gl_Position = projectionMatrix * viewMatrix * vec4(uC + position * uH, 1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }' });
    const s = this.sonda = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), m); s.frustumCulled = false; s.renderOrder = 1e6; s.layers.set(CAPA_SONDA); s.name = 'sonda'; s.onAfterRender = (r, sc, c) => { if (c === this.cam) this.pregunta(m); }; scene.add(s);
  }
  /** Una ficha por pieza: su caja, su pregunta pendiente y cuántas veces seguidas ha salido tapada. */
  ficha(o) { return { o, c: new THREE.Vector3(), h: new THREE.Vector3(), r: 0, q: null, espera: false, viejo: false, ceros: 0, cambios: 0, tapado: false, i: this.n++ }; }
  /** Las piezas del escenario nuevo. Fuera queda lo que se mueve o cambia de forma (se sabe porque nunca se descarta por estar fuera de plano) y lo que ocupa medio circuito. */
  mundo(g) {
    this.todo(); for (const e of this.L) if (e.q) this.gl.deleteQuery(e.q); this.L = []; g.updateMatrixWorld(true);
    g.traverse(o => { if (o.isMesh && !o.renderOrder && o.material.customProgramCacheKey?.().startsWith('suelo-')) o.renderOrder = .5; }); // el suelo, el último de lo opaco: es lo más caro por punto, y así no se calcula donde luego lo tapa un coche, una grada o un edificio
    g.traverse(o => { if (!o.isMesh || o.isSkinnedMesh || !o.frustumCulled || !(o.layers.mask & 1) || o.userData.sinTapar) return; const e = this.ficha(o); if (this.caja(e) && e.r < 420) this.L.push(e); });
  }
  caja(e) { const o = e.o, G = o.geometry; if (!G.attributes.position) return false; if (G.isInstancedBufferGeometry) { const s = e.s = G.boundingSphere; if (!s || !(s.radius > 0)) return false; s.getBoundingBox(_b); e.sx = s.center.x; e.sz = s.center.z; e.sr = s.radius; } /* árboles, público y hierba se colocan en la tarjeta: la malla suelta solo mide uno, y la esfera abarca todos */ else if (o.isInstancedMesh) { if (!o.count) return false; if (!o.boundingBox) o.computeBoundingBox(); _b.copy(o.boundingBox); } else { if (!G.boundingBox) G.computeBoundingBox(); _b.copy(G.boundingBox); } if (_b.isEmpty() || !isFinite(_b.min.x + _b.max.x + _b.min.y + _b.max.y)) return false; _b.applyMatrix4(o.matrixWorld); _b.getCenter(e.c); _b.getSize(e.h).multiplyScalar(.5); e.r = e.h.length(); const k = 1.2 + .04 * e.r; e.h.addScalar(k); e.v = o.instanceMatrix?.version; e.x = o.matrixWorld.elements[12]; e.z = o.matrixWorld.elements[14]; e.y = o.matrixWorld.elements[13]; return true; }
  /** Enseña todo otra vez: saltos de cámara, cambios de circuito y ensayos. */
  todo() { for (const e of this.L) { this.pon(e, false); e.ceros = 0; e.viejo = e.espera; } for (const e of this.coches.values()) { this.pon(e, false); e.ceros = 0; e.viejo = e.espera; } }
  pon(e, v) { if (e.tapado === v) return; e.tapado = v; this.tapados += v ? 1 : -1; const pone = q => { const l = q.layers; if (v ? l.mask & 1 : q.userData.tapado && l.mask & 1 << CAPA_TAPADO) { l.toggle(0); l.toggle(CAPA_TAPADO); } q.userData.tapado = v && !!(l.mask & 1 << CAPA_TAPADO); }; if (e.coche) e.o.traverse(pone); else pone(e.o); } // solo cambia esas dos capas, y a las mallas que ya eran solo de sombra no las toca: la de las fotos de la asistencia se queda como está
  /** Antes de dibujar: recoge las respuestas que hayan llegado y decide qué se esconde. `rivales`: raíces de los otros coches. `salto`: la cámara acaba de cambiar de sitio. */
  antes(rivales = [], salto = false) {
    this.turno = (this.turno || 0) + 1; if (!this.on || salto) { this.todo(); this.pide = null; return; } const c = this.cam, gl = this.gl, P = c.position; c.updateMatrixWorld(); _f.setFromProjectionMatrix(_m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), c.coordinateSystem, c.reversedDepth); const pide = this.pide = [], chico = PUNTO * Math.min(1, c.fov / 55);
    for (const o of this.coches.keys()) if (!rivales.includes(o)) { const e = this.coches.get(o); this.pon(e, false); if (e.q) gl.deleteQuery(e.q); this.coches.delete(o); }
    for (const o of rivales) { let e = this.coches.get(o); if (!e) { e = this.ficha(o); e.coche = true; e.h.set(3.6, 1.9, 3.6); e.r = 3; this.coches.set(o, e); } e.c.copy(o.position); e.c.y += .7; this.mira(e, P, gl, chico, pide, 2); }
    let quita = false; for (const e of this.L) { const o = e.o; if (!o.visible) { if (e.tapado) this.pon(e, false); e.ceros = 0; continue; } const E = o.matrixWorld.elements; if (E[12] !== e.x || E[13] !== e.y || E[14] !== e.z || o.instanceMatrix && o.instanceMatrix.version !== e.v || e.s && (e.s !== o.geometry.boundingSphere || e.s.center.x !== e.sx || e.s.center.z !== e.sz || e.s.radius !== e.sr)) { if (++e.cambios > 3) { e.fuera = quita = true; this.pon(e, false); continue; } if (o.isInstancedMesh) o.boundingBox = null; this.caja(e); this.pon(e, false); e.ceros = 0; e.viejo = e.espera; continue; } this.mira(e, P, gl, chico, pide, 6); }
    if (quita) this.L = this.L.filter(e => { if (e.fuera && e.q) gl.deleteQuery(e.q); return !e.fuera; }); // lo que no para de moverse no compensa
  }
  mira(e, P, gl, chico, pide, cada) {
    if (e.espera && gl.getQueryParameter(e.q, gl.QUERY_RESULT_AVAILABLE)) { e.espera = false; const ve = gl.getQueryParameter(e.q, gl.QUERY_RESULT); if (e.viejo) e.viejo = false; else e.ceros = ve ? 0 : e.ceros + 1; }
    const dx = Math.abs(P.x - e.c.x), dy = Math.abs(P.y - e.c.y), dz = Math.abs(P.z - e.c.z), d = Math.hypot(Math.max(0, dx - e.h.x), Math.max(0, dy - e.h.y), Math.max(0, dz - e.h.z));
    if (!e.coche && e.r < chico * d) { this.pon(e, true); e.ceros = 0; e.viejo = e.espera; return; } // más pequeño que un píxel
    if (d < (e.coche ? 20 : CERCA) || (_e.center.copy(e.c), _e.radius = e.h.length(), !_f.intersectsSphere(_e))) { this.pon(e, false); e.ceros = 0; e.viejo = e.espera; return; } // junto a la cámara o fuera de plano no se pregunta: ya lo descarta el encuadre
    this.pon(e, e.ceros >= 2); if (!e.espera && (e.tapado || e.ceros || (this.turno + e.i) % cada === 0)) pide.push(e);
  }
  /** Con la escena ya pintada: una caja por pregunta. */
  pregunta(m) {
    const L = this.pide; if (!L?.length) return; this.pide = null; const gl = this.gl, pr = gl.getParameter(gl.CURRENT_PROGRAM); if (!pr) return; if (this.pr !== pr) { this.pr = pr; this.uC = gl.getUniformLocation(pr, 'uC'); this.uH = gl.getUniformLocation(pr, 'uH'); } if (!this.uC) { this.pr = null; return; } // el sombreador de las cajas aún no está listo: se pregunta en el siguiente fotograma
    for (const e of L) { e.q ||= gl.createQuery(); gl.uniform3f(this.uC, e.c.x, e.c.y, e.c.z); gl.uniform3f(this.uH, e.h.x, e.h.y, e.h.z); gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, e.q); gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0); gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); e.espera = true; }
    gl.uniform3f(this.uC, 0, -9e5, 0); gl.uniform3f(this.uH, .01, .01, .01);
  }
}
