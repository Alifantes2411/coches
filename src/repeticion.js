// Repeticiones: mientras se corre se guarda lo último que ha pasado, y de ahí salen las mejores jugadas (la salida, adelantamientos, golpes, vuelcos y la llegada), que al acabar se ven con cámaras de televisión.
import * as THREE from 'three';
/** Fotogramas que se guardan por segundo, y segundos de antes y de después de cada jugada. */
export const CADA = 1 / 20, ANTES = 4.6, DESPUES = 3.4, CUANTAS = 5;
/** Lo que se guarda de cada coche: se ve o no, posición, giro, alto de la raíz y pendiente, suspensión, volante, velocidad y freno. */
export const CAMPOS = 20;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export class Grabadora {
  /** `saca(c, d, j)` escribe la postura del coche `c` en `d` desde `j`. */
  constructor(R, saca) { this.R = R; this.saca = saca; this.t = 0; this.acc = 0; this.i = -1; this.cinta = Array.from({ length: Math.ceil((ANTES + DESPUES + 1.5) / CADA) }, () => ({ t: -1, noche: 0, d: new Float32Array(R.cars.length * CAMPOS) })); this.esperan = []; this.jugadas = []; this.orden = null; this.roto = R.cars.map(() => 0); this.vuelca = R.cars.map(() => false); this.ultima = -99; this.fin = 0; }
  /** Apunta una jugada: `k`, qué es; `c`, de quién; `o`, el otro; `nota`, lo buena que es. Si acaba de pasar otra con el mismo coche, se juntan. */
  apunta(k, c, o, nota, t = this.t) { const q = this.esperan.find(e => Math.abs(e.t - t) < 2.6 && (e.c === c.idx || e.o === c.idx || o && (e.c === o.idx || e.o === o.idx))); if (q && q.k !== 'salida' && k !== 'meta') { if (nota > q.nota) Object.assign(q, { k, c: c.idx, o: o?.idx ?? null, puesto: this.R.order.indexOf(c) + 1 }); q.nota = Math.max(q.nota, nota) + .5; return; } this.esperan.push({ k, c: c.idx, o: o?.idx ?? null, nota, t, vuelta: Math.min(this.R.laps, (c.laps || 0) + 1), puesto: this.R.order.indexOf(c) + 1 }); }
  mira() {
    const R = this.R; if (R.state === 'count') return; const L = R.order, T = R.T.len; if (!this.orden) { this.orden = L.map(c => c.idx); this.apunta('salida', L[0], null, 3.2, this.t + 1.2); return; }
    const vale = c => !c.done && !c.out && !c.pit && !c.limp && !c.v.hold; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1]; if (R.t < 9 || !vale(a) || !vale(b) || this.orden.indexOf(a.idx) < this.orden.indexOf(b.idx)) continue; const g = a.v.prog - b.v.prog; if (g > 14 || b.v.vx < 7 || R.dire?.sc) continue; this.apunta('pasa', a, b, 2 + (a.player ? 3 : b.player ? 1.6 : 0) + (i === 0 ? 1.8 : i < 3 ? .9 : 0) + clamp((R.laps - a.v.prog / T) < 1 ? 1.5 : 0, 0, 2)); }
    this.orden = L.map(c => c.idx);
    for (const c of R.cars) { if (c.out && !c.averia) continue; const D = c.v.sim.damage, n = D.partLevel('body') + D.partLevel('suspension'), sube = n - this.roto[c.idx]; if (sube > .10) this.apunta('golpe', c, null, 2.2 + Math.min(4, sube * 7) + (c.player ? 1.2 : 0)); this.roto[c.idx] = sube > 0 ? n : Math.min(this.roto[c.idx], n); const v = !!c.v.sim.tumbling; if (v && !this.vuelca[c.idx]) this.apunta('vuelco', c, null, 6 + (c.player ? 1 : 0)); this.vuelca[c.idx] = v; }
    const F = R.cars.filter(c => c.done && !c.out).length; if (F > this.fin) { const c = L[0]; if (!this.fin && c.done) { const g = L[1] && !L[1].done ? (c.v.prog - L[1].v.prog) / Math.max(8, L[1].v.vx) : 9; this.apunta('meta', c, g < 2 ? L[1] : null, 3.6 + (g < 1 ? 3 : 0) + (c.player ? 1.5 : 0)); } this.fin = F; }
  }
  tick(dt) {
    this.t += dt; this.mira(); this.acc += dt; if (this.acc < CADA) return; this.acc = Math.min(this.acc - CADA, CADA); const q = this.cinta[this.i = (this.i + 1) % this.cinta.length]; q.t = this.t; q.noche = this.R.noche || 0; for (const c of this.R.cars) this.saca(c, q.d, c.idx * CAMPOS);
    for (let k = this.esperan.length; k--;) if (this.t > this.esperan[k].t + DESPUES) this.guarda(this.esperan.splice(k, 1)[0]);
  }
  guarda(e) { const F = this.cinta.filter(q => q.t >= Math.max(0, e.t - ANTES) && q.t <= e.t + DESPUES + .1).sort((a, b) => a.t - b.t); if (F.length < 30) return; this.jugadas.push({ ...e, F: F.map(q => ({ t: q.t, noche: q.noche, d: q.d.slice() })) }); if (this.jugadas.length > 14) this.jugadas.splice(this.jugadas.reduce((m, q, i, L) => q.nota < L[m].nota ? i : m, 0), 1); }
  /** Las que se enseñan: las de más nota que no se pisen, en el orden en que pasaron. Lo que aún se estaba grabando se cierra. */
  mejores(n = CUANTAS) { for (const e of this.esperan.splice(0)) this.guarda(e); const L = []; for (const q of [...this.jugadas].sort((a, b) => b.nota - a.nota)) if (L.length < n && !L.some(o => Math.abs(o.t - q.t) < 4)) L.push(q); return L.sort((a, b) => a.t - b.t); }
}
/** Lo que se lee debajo de cada jugada. `n(i)`: nombre corto del coche `i`. */
export function rotulo(q, n) { const A = n(q.c), B = q.o !== null && n(q.o); return { salida: ['La salida', 'Primera vuelta'], pasa: [`${A} pasa a ${B}`, `Vuelta ${q.vuelta}, por el puesto ${q.puesto}`], golpe: [`El golpe de ${A}`, `Vuelta ${q.vuelta}`], vuelco: [`${A} vuelca`, `Vuelta ${q.vuelta}`], meta: [`${A} gana la carrera`, B ? `Con ${B} pegado` : 'La llegada'] }[q.k]; }
/** Mezcla dos fotogramas del coche `i` en `o`: es lo que necesita el juego para colocarlo. */
const _a = new THREE.Quaternion(); export const nuevaPose = () => ({ visible: true, position: new THREE.Vector3(), orientation: new THREE.Quaternion(), y: 0, gx: 0, gz: 0, wheelTravel: [0, 0, 0, 0], steer: [0, 0, 0, 0], v: 0, freno: 0, delta: 0 });
export function entreDos(A, B, k, i, o) { const a = A.d, b = B.d, j = i * CAMPOS, m = n => a[j + n] + (b[j + n] - a[j + n]) * k; o.visible = a[j] > .5; o.position.set(m(1), m(2), m(3)); o.orientation.set(a[j + 4], a[j + 5], a[j + 6], a[j + 7]).slerp(_a.set(b[j + 4], b[j + 5], b[j + 6], b[j + 7]), k); o.y = m(8); o.gx = m(9); o.gz = m(10); for (let w = 0; w < 4; w++) o.wheelTravel[w] = m(11 + w); o.steer[0] = m(15); o.steer[1] = m(16); o.v = m(17); o.freno = m(18); o.delta = m(19); return o; }
/** El realizador: reparte cada jugada en planos y mueve la cámara. `suelo(x, z)`: altura del terreno; `T`: circuito. */
const PLANOS = { salida: [['grada', 0], ['heli', .52]], pasa: [['heli', 0], ['pista', .36], ['ras', .80]], golpe: [['sigue', 0], ['pista', .34], ['heli', .82]], vuelco: [['sigue', 0], ['pista', .34], ['heli', .80]], meta: [['heli', 0], ['pista', .30]] }, OTROS = { pasa: [['delante', 0], ['pista', .40], ['heli', .82]] };
export class Realizador {
  constructor(cam, T, suelo, L) { Object.assign(this, { cam, T, suelo, L }); this.n = -1; this.pose = nuevaPose(); this.otra = nuevaPose(); this.mira = new THREE.Vector3(); this.pie = new THREE.Vector3(); this.pasa(); }
  get q() { return this.L[this.n]; }
  get acaba() { return this.n >= this.L.length; }
  /** La jugada siguiente. */
  pasa() { this.n++; this.t = 0; this.plano = -1; this.corte = true; if (!this.acaba) { const F = this.q.F; this.dura = F.at(-1).t - F[0].t; this.clave = this.q.t - F[0].t; this.planos = this.n % 2 && OTROS[this.q.k] || PLANOS[this.q.k]; } }
  /** Los dos fotogramas de ahora y cuánto hay entre uno y otro. */
  ahora(t = this.t) { const F = this.q.F, x = F[0].t + clamp(t, 0, this.dura); let i = 0; while (i < F.length - 2 && F[i + 1].t <= x) i++; return [F[i], F[i + 1], clamp((x - F[i].t) / Math.max(1e-4, F[i + 1].t - F[i].t), 0, 1)]; }
  /** Avanza: en el momento bueno, a cámara lenta. Devuelve `true` si ha cambiado de plano. */
  tick(dt) {
    const q = this.q, d = Math.abs(this.t - this.clave), lenta = q.k === 'salida' ? 1 : .42 + .58 * ease((d - .5) / .7); this.ritmo = lenta; this.t += dt * lenta; if (this.t >= this.dura) { this.pasa(); if (this.acaba) return true; }
    const P = this.planos; let k = 0; while (k < P.length - 1 && this.t / this.dura >= P[k + 1][1]) k++; const corte = this.corte || k !== this.plano; this.corte = false; if (corte) { this.plano = k; this.coloca(P[k][0], k); } this.mueve(dt, corte); return corte;
  }
  /** Sitio de una cámara fija: al borde de la pista, por fuera de la valla, donde va a pasar el coche a mitad del plano. */
  coloca(k, n) {
    const T = this.T, q = this.q, fin = (this.planos[n + 1]?.[1] ?? 1) * this.dura, ini = this.planos[n][1] * this.dura, cuando = k === 'grada' ? Math.min(fin, ini + 1.6) : clamp(this.clave, ini, fin), p = entreDos(...this.ahora(cuando + (k === 'pista' ? .35 : 0)), q.c, this.otra), pr = T.project(p.position.x, p.position.z), s = pr.s + (k === 'grada' ? 46 : 9), w = T.at((s + T.len) % T.len), lado = (this.n + n) % 2 ? 1 : -1, fuera = Math.min(T.half + 9, (lado > 0 ? T.bR : T.bL)?.[w.i] ?? T.half + 3) + .8, x = T.at((s + T.len) % T.len, lado * fuera);
    this.k = k; const h = this.suelo(x.x, x.z); this.pie.set(x.x, (h > x.y + 3 ? x.y : Math.max(x.y, h)) + (k === 'grada' ? 5.5 : 1.75), x.z); /* en un túnel, `suelo` es el monte de encima */ this.vuelo = (this.n * 2.4 + n) % 6.28;
  }
  mueve(dt, corte) {
    const { cam, k } = this, q = this.q, [A, B, m] = this.ahora(), p = entreDos(A, B, m, q.c, this.pose), P = p.position, o = q.o !== null ? entreDos(A, B, m, q.o, this.otra) : null, f = _f.set(1, 0, 0).applyQuaternion(p.orientation); f.y = 0; f.normalize(); let fov = 40; _m.copy(P); _m.y = p.y + .7; if (o && o.position.distanceTo(P) < 30) _m.lerp(_c.set(o.position.x, o.y + .7, o.position.z), .38);
    if (k === 'pista' || k === 'grada') { _p.copy(this.pie); const d = _p.distanceTo(_m); fov = clamp(2 * Math.atan((k === 'grada' ? 13 : 4.6) / d) * 57.3, 11, k === 'grada' ? 60 : 66); }
    else if (k === 'heli') { this.vuelo += dt * .10; _p.set(P.x - f.x * 13 + Math.cos(this.vuelo) * 9, p.y + 15, P.z - f.z * 13 + Math.sin(this.vuelo) * 9); fov = 42; }
    else if (k === 'delante') { const Q = o || p, g = _g.set(1, 0, 0).applyQuaternion(Q.orientation); _p.set(Q.position.x + g.x * 5.2, Q.y + 1.25, Q.position.z + g.z * 5.2); _m.copy(Q.position); _m.y = Q.y + .75; _m.lerp(_c.copy(P).setY(p.y + .7), .5); fov = 58; }
    else if (k === 'ras') { _p.set(P.x - f.x * 5.4 + f.z * 2.3, p.y + .62, P.z - f.z * 5.4 - f.x * 2.3); fov = 56; }
    else { _p.set(P.x - f.x * 8.5, p.y + 2.6, P.z - f.z * 8.5); fov = 52; }
    { const h = this.suelo(_p.x, _p.z); if (h < p.y + 6) _p.y = Math.max(_p.y, h + .5); } const fija = k === 'pista' || k === 'grada', a = corte ? 1 : 1 - Math.exp(-dt * (k === 'heli' ? 3 : 9)); if (corte || fija) cam.position.copy(_p); else cam.position.lerp(_p, a); if (corte) this.mira.copy(_m); else this.mira.lerp(_m, 1 - Math.exp(-dt * (fija ? 14 : 9))); this.fov = corte ? fov : this.fov + (fov - this.fov) * (1 - Math.exp(-dt * 5));
    cam.up.set(0, 1, 0); cam.lookAt(this.mira); cam.near = .15; cam.fov = this.fov; cam.updateProjectionMatrix();
  }
}
const _f = new THREE.Vector3(), _g = new THREE.Vector3(), _m = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Vector3();
