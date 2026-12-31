// Más juegos de fuera de la pista, sin pantalla ni sonido: grúa, cables, pintura y mostrador (taller); trompos y anuncio (actos); y las pruebas de una sola acción: pasear clientes, la salida en karts, frenar en la raya, regatear y el concurso de radio. ui-pruebas.js los pinta.
import { DIRS, clamp, mix, seq } from './oficio.js';
import { Dent } from './bollos.js';
const sum = L => L.reduce((a, b) => a + b, 0), lerp = (a, b, t) => a + (b - a) * t;

// ---------- taller ----------
/** Meter el motor con la grúa: el carro se mueve a los lados, el motor cuelga y se balancea, y el gatillo lo baja. Hay que posarlo en su sitio, quieto. `x`: carro; `th`: ángulo de la cadena; `y`: lo que ha bajado, de 0 a 1. */
export class Crane {
  constructor(job) { const lv = job.lv; this.r = seq(job.seed); this.n = [2, 2, 3, 3][lv]; this.half = [.14, .12, .105, .095][lv]; this.damp = [1.3, 1.05, .85, .7][lv]; this.max = [42, 40, 50, 46][lv]; this.L = []; this.t = 0; this.ready = 1.2; this.done = false; this.x = 0; this.begin(); }
  begin() { const s = this.r() < .5 ? -1 : 1; this.goal = s * (.25 + this.r() * .5); this.x = -s * (.5 + this.r() * .3); this.v = this.th = this.w = this.y = 0; this.wait = 0; }
  /** Por dónde va el motor, de -1 a 1. */
  get load() { return this.x + .38 * Math.sin(this.th); }
  step(dt, hand) {
    if (this.done) return; if (this.ready > 0) { this.ready -= dt; return; } this.t = Math.min(this.max, this.t + dt); if (this.t >= this.max) { this.done = true; return; }
    if (this.wait > 0) { if ((this.wait -= dt) <= 0) { if (this.L.length >= this.n) this.done = true; else this.begin(); } return; }
    const a = clamp((clamp(hand?.steer || 0, -1, 1) * .95 - this.v) * 7, -3.2, 3.2), was = this.load; this.v += a * dt; this.x += this.v * dt; if (Math.abs(this.x) > 1) { this.x = Math.sign(this.x); this.v = 0; } this.w += (-10 * Math.sin(this.th) - this.damp * this.w - a * 1.5) * dt; this.th += this.w * dt;
    this.y = clamp(this.y + dt * (hand?.throttle > .1 ? .62 * hand.throttle : -.22)); if (this.y >= 1) { const d = Math.abs(this.load - this.goal) / this.half, v = Math.abs(this.load - was) / dt; this.L.push({ d, v, q: clamp(d <= 1 ? 1 : 1 - (d - 1) / 1.6) * (v > .55 ? .55 : v > .28 ? .8 : 1) }); this.wait = 1; }
  }
  get q() { return sum(this.L.map(e => e.q)) / this.n * (1 - .25 * clamp((this.t / this.max - .6) / .4)); }
}
/** Lo que une cada cable: 1 arriba, 2 derecha, 4 abajo, 8 izquierda. */
const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]], turnOf = m => (m << 1 | m >> 3) & 15;
/** Rehacer los cables: un tablero de trozos que se giran hasta que la corriente llega de la batería (izquierda) al faro (derecha). Siempre tiene arreglo: se construye resuelto y se desordena. */
export class Wires {
  constructor(job) {
    const lv = job.lv, r = seq(job.seed); this.W = [4, 5, 5, 6][lv]; this.H = [3, 3, 4, 4][lv]; this.max = [50, 50, 55, 55][lv]; const n = this.W * this.H, M = Array(n).fill(0), seen = new Set(), go = i => { seen.add(i); for (const d of mix(r)) { const j = this.next(i, d); if (j < 0 || seen.has(j)) continue; M[i] |= 1 << d; M[j] |= 1 << (d + 2) % 4; go(j); } };
    this.from = Math.floor(r() * this.H) * this.W; this.to = (Math.floor(r() * this.H) + 1) * this.W - 1; go(this.from); M[this.from] |= 8; M[this.to] |= 2; this.sol = [...M]; let k = 0; do { this.M = M.map(m => { for (let i = Math.floor(r() * 4); i > 0; i--) m = turnOf(m); return m; }); this.trace(); } while (this.ok && k++ < 20); this.i = this.from; this.t = 0; this.moves = 0; this.wait = 0; this.done = false;
  }
  next(i, d) { const x = i % this.W + STEP[d][0], y = Math.floor(i / this.W) + STEP[d][1]; return x < 0 || y < 0 || x >= this.W || y >= this.H ? -1 : y * this.W + x; }
  /** Hasta dónde llega la corriente. */
  trace() { this.live = new Set(); if (this.M[this.from] & 8) { const Q = [this.from]; this.live.add(this.from); while (Q.length) { const i = Q.pop(); for (let d = 0; d < 4; d++) { const j = this.M[i] >> d & 1 ? this.next(i, d) : -1; if (j >= 0 && !this.live.has(j) && this.M[j] >> (d + 2) % 4 & 1) { this.live.add(j); Q.push(j); } } } } this.ok = this.live.has(this.to) && !!(this.M[this.to] & 2); }
  step(dt) { if (this.done) return; if (this.ok) { if ((this.wait += dt) > 1) this.done = true; return; } this.t = Math.min(this.max, this.t + dt); if (this.t >= this.max) this.done = true; }
  /** Una dirección mueve; 'ok' gira. */
  press(d) { if (this.done || this.ok) return null; if (d === 'ok') { const was = this.live.size; this.M[this.i] = turnOf(this.M[this.i]); this.moves++; this.trace(); return this.ok ? true : this.live.size < was && was > 3 ? false : 'mueve'; } const j = this.next(this.i, DIRS.indexOf(d)); if (j < 0) return null; this.i = j; return 'mueve'; }
  get q() { return this.ok ? 1 - .45 * clamp((this.t / this.max - .4) / .6) : .25 * this.live.size / this.M.length; }
}
export const COLS = 30;
/** Pintar un panel: la pistola lo recorre sola, unas veces deprisa y otras despacio, y el gatillo suelta la pintura. Poca se transparenta, mucha chorrea y en los cristales no puede caer nada. */
export class Paint {
  constructor(job) { const lv = job.lv; this.lv = lv; this.r = seq(job.seed); this.n = [2, 3, 3, 4][lv]; this.time = [6.4, 5.8, 5.2, 4.7][lv]; this.tol = [.4, .34, .29, .25][lv]; this.amp = [.25, .38, .48, .55][lv]; this.R = []; this.flow = 0; this.wait = 1.2; this.done = false; this.t = 0; this.begin(); }
  begin() { const r = this.r, gaps = [0, 1, 2, 2][this.lv], at = mix(r, 4).slice(0, gaps).map(k => 4 + k * 6 + Math.floor(r() * 2)); this.cur = { C: Array(COLS).fill(0), gap: Array.from({ length: COLS }, (_, i) => at.some(a => i >= a && i < a + 3)), ph: r() * 6.28, dir: this.R.length % 2 ? -1 : 1 }; this.R.push(this.cur); this.u = 0; }
  /** Lo deprisa que va la pistola, con 1 de media. */
  get pace() { return 1 + this.amp * Math.sin(this.u * 9 + this.cur.ph); }
  /** El gas que deja la capa justa ahora mismo. */
  get want() { return this.cur.gap[this.col] ? 0 : .55 * this.pace; }
  get col() { const k = Math.min(COLS - 1, Math.floor(this.u * COLS)); return this.cur.dir > 0 ? k : COLS - 1 - k; }
  step(dt, hand) { if (this.done) return; this.t += dt; this.flow += (clamp(hand?.throttle || 0) - this.flow) * Math.min(1, dt * 9); if (this.wait > 0) { if ((this.wait -= dt) <= 0 && this.u >= 1) { if (this.R.length >= this.n) this.done = true; else { this.begin(); this.wait = .7; } } return; } const c = this.col, du = this.pace * dt / this.time; this.cur.C[c] += this.flow / .55 * du * COLS / this.pace; this.u += du; if (this.u >= 1) { this.u = 1; this.wait = .8; } }
  grade(p) { return p.C.map((v, i) => p.gap[i] ? v < .3 ? 1 : 0 : Math.abs(v - 1) <= this.tol ? 1 : Math.abs(v - 1) <= this.tol * 1.7 ? .45 : 0); }
  get part() { const L = this.R.slice(0, this.u >= 1 ? undefined : -1).flatMap(p => this.grade(p)); return L.length ? sum(L) / L.length : 0; }
  get q() { return this.done ? clamp((sum(this.R.flatMap(p => this.grade(p))) / (this.n * COLS) - .3) / .6) : 0; }
}
export const BAYS = ['Motor', 'Electricidad', 'Ruedas y frenos', 'Chapa y pintura']; // arriba, derecha, abajo e izquierda
/** Lo que dice cada cliente y a qué puerta va. */
const SAYS = [
  ['Echa humo azul al arrancar', 'Se bebe un litro de aceite al mes', 'Se calienta en las cuestas', 'Le cuesta subir de vueltas', 'Hace un ruido de lata al acelerar', 'Silba el turbo', 'Toca cambiar la correa', 'Se cala en los semáforos', 'Pierde agua por debajo', 'Quiero que revisen los pistones', 'El filtro del aire está negro', 'Vibra al ralentí'],
  ['No funciona el elevalunas', 'La radio se apaga sola', 'Luce un faro y el otro no', 'La batería amanece muerta', 'El claxon suena cuando quiere', 'Se han encendido todos los testigos', 'No cierra con el mando', 'Los intermitentes van a toda prisa', 'El alternador no carga', 'Se funde siempre el mismo fusible', 'La pantalla se queda en negro', 'No va la luz de dentro'],
  ['Chirría al parar', 'Pierde aire una y no sé cuál', 'Tiembla al pisar el freno', 'El pedal se hunde', 'Tengo los dibujos lisos', 'Se va hacia un lado al frenar', 'El freno de mano no sujeta', 'He pillado un clavo', 'Tiembla el volante a cien', 'Huele a quemado bajando el puerto', 'Quiero las de invierno', 'Los discos tienen surcos'],
  ['Una columna se me echó encima', 'Me han rayado la puerta', 'El capó no cierra recto', 'Tiene óxido en las aletas', 'Me dieron por detrás', 'La quiero roja', 'El parachoques va atado con cinta', 'Granizó y parece una naranja', 'Se le cae el barniz', 'Falta un retrovisor', 'La aleta roza', 'Un carrito del súper contra la puerta'],
];
/** El mostrador: cada cliente cuenta lo que le pasa y hay que mandarlo a su puerta antes de que se canse. */
export class Desk {
  constructor(job) { const lv = job.lv, r = seq(job.seed); this.n = [10, 12, 14, 16][lv]; this.limit = [6, 4.8, 3.8, 3.1][lv]; const D = SAYS.map(L => mix(r, L.length)); let last = -1; this.L = Array.from({ length: this.n }, () => { let k; do k = Math.floor(r() * 4); while (k === last && r() < .6 || !D[k].length); last = k; return { k, say: SAYS[k][D[k].pop()], got: -1, q: 0 }; }); this.i = 0; this.left = this.limit; this.ready = 1.4; this.wait = 0; this.row = 0; this.done = false; this.t = 0; }
  get cur() { return this.L[Math.min(this.n - 1, this.i)]; }
  end(k) { const e = this.L[this.i], f = this.left / this.limit; e.got = k; e.q = k === e.k ? f > .45 ? 1 : .65 + .35 * f / .45 : 0; this.row = e.q ? this.row + 1 : 0; this.wait = .5; return !!e.q; }
  step(dt) { if (this.done) return; if (this.ready > 0) { this.ready -= dt; return; } this.t += dt; if (this.wait > 0) { if ((this.wait -= dt) <= 0) { if (++this.i >= this.n) this.done = true; else this.left = this.limit; } return; } if ((this.left -= dt) <= 0) this.end(-1); }
  press(d) { const k = DIRS.indexOf(d); return this.done || this.ready > 0 || this.wait > 0 || k < 0 ? null : this.end(k); }
  get right() { return this.L.filter(e => e.q).length; }
  get q() { return clamp((sum(this.L.map(e => e.q)) / this.n - .2) / .75); }
}

// ---------- actos ----------
/** Trompos en la plaza: con gas el coche gira y la gente grita, pero cuanto más gas, más se descontrola. Se sujeta con la dirección. `a`: lo que se ha ido, de -1 a 1. */
export class Spin {
  constructor(job) { const lv = job.lv; this.lv = lv; this.r = seq(job.seed); this.max = [26, 28, 30, 32][lv]; this.k = [2, 2.7, 3.4, 4.1][lv]; this.t = 0; this.ready = 1.5; this.a = .05; this.w = 0; this.gas = 0; this.push = 0; this.next = 1; this.out = 0; this.falls = 0; this.pts = 0; this.turn = 0; this.done = false; }
  get on() { return this.out <= 0 && Math.abs(this.a) < .5; }
  step(dt, hand) {
    if (this.done) return; const g = clamp(hand?.throttle || 0); this.gas += ((this.out > 0 ? 0 : g) - this.gas) * Math.min(1, dt * 5); if (this.ready > 0) { this.ready -= dt; return; } this.t += dt; if (this.t >= this.max) this.done = true; this.turn += dt * this.gas * 7;
    if (this.out > 0) { if ((this.out -= dt) <= 0) { this.a = .05 * (this.r() < .5 ? -1 : 1); this.w = 0; } return; }
    if ((this.next -= dt) <= 0) { this.push = (this.r() * 2 - 1) * (1.2 + this.lv * .5); this.next = .5 + this.r() * .9; } const f = .35 + this.gas; this.w += (this.k * f * this.a + this.push * f + clamp(hand?.steer || 0, -1, 1) * 7.5 - 1.6 * this.w) * dt; this.a += this.w * dt;
    this.pts += dt * this.gas * (this.on ? 1 : .35); if (Math.abs(this.a) >= 1) { this.a = Math.sign(this.a); this.out = 2.2; this.falls++; }
  }
  get q() { return clamp((this.pts / this.max - .08) / .74); }
}
export const POSES = ['Casco arriba', 'Mira al coche', 'Brazos cruzados', 'Mira a la cámara'];
/** Grabar un anuncio: el director pide gestos que van llegando a la claqueta; hay que hacer cada uno justo cuando llega. */
export class Clap {
  constructor(job) { const lv = job.lv, r = seq(job.seed), gap = [.95, .8, .68, .58][lv]; this.n = [18, 24, 30, 36][lv]; this.see = [2.4, 2.1, 1.8, 1.55][lv]; let t = 2.6, last = -1; this.L = Array.from({ length: this.n }, (_, i) => { let d = Math.floor(r() * (lv ? 4 : 3)) % 4; if (d === last && r() < .55) d = (d + 1) % 4; last = d; const q = { t, d, q: null }; t += gap * (i && r() < .16 + lv * .04 ? .5 : 1) * (r() < .1 ? 2 : 1); return q; }); this.max = t + .8; this.t = 0; this.bad = 0; this.row = 0; this.best = 0; this.last = null; this.done = false; }
  step(dt) { if (this.done) return; this.t += dt; for (const e of this.L) if (e.q === null && this.t - e.t > .17) { e.q = 0; this.row = 0; this.last = { t: this.t, q: 0 }; } if (this.t >= this.max) this.done = true; }
  press(d) { const k = DIRS.indexOf(d); if (this.done || k < 0 || this.t < 1) return null; const e = this.L.find(e => e.q === null && Math.abs(this.t - e.t) <= .17); if (!e || e.d !== k) { this.bad++; this.row = 0; if (e) e.q = 0; this.last = { t: this.t, q: 0 }; return false; } e.q = Math.abs(this.t - e.t) <= .085 ? 1 : .7; this.best = Math.max(this.best, ++this.row); this.last = { t: this.t, q: e.q }; return true; }
  get good() { return this.L.filter(e => e.q).length; }
  get q() { return clamp((sum(this.L.map(e => e.q || 0)) - this.bad * .35) / this.n * 1.06); }
}

// ---------- pruebas de una acción ----------
const RIDERS = [['Quiere pasar miedo', .8], ['Se marea con facilidad', .34], ['Va grabando un vídeo', .56], ['Es su cumpleaños', .7], ['Se lo han regalado y no quería venir', .42]];
/** Pasear a clientes: llevar el coche por la carretera con la dirección y, a la vez, la velocidad que le gusta a cada uno. */
export class Ride {
  constructor(job) { const lv = job.lv, r = seq(job.seed); this.P = mix(r, RIDERS.length).slice(0, 3).map(i => ({ say: RIDERS[i][0], want: RIDERS[i][1], pts: 0 })); this.each = [10, 11, 12, 12][lv]; this.half = [.2, .175, .155, .14][lv]; this.band = [.17, .15, .13, .12][lv]; const f = [.8, .95, 1.1, 1.25][lv]; this.W = [[.4, f, r() * 6.28], [.2, f * 2.1, r() * 6.28]]; this.t = 0; this.d = 0; this.v = .3; this.x = 0; this.vx = 0; this.ready = 1.6; this.pts = 0; this.offs = 0; this.was = true; this.done = false; }
  s(d) { return Math.min(1, Math.max(0, d) / 1.6) * sum(this.W.map(([a, w, p]) => a * Math.sin(w * d + p))); }
  get i() { return Math.min(2, Math.floor(this.t / this.each)); }
  get cur() { return this.P[this.i]; }
  get on() { return Math.abs(this.x - this.s(this.d)) <= this.half; }
  get happy() { return Math.abs(this.v - this.cur.want) <= this.band; }
  step(dt, hand) { if (this.done) return; const g = clamp(hand?.throttle || 0), b = clamp(hand?.brake || 0); this.v = clamp(this.v + (Math.max(0, g - b * 1.5) - this.v) * dt * (g > this.v ? 1 : .8), .08, 1); this.vx += (clamp(hand?.steer || 0, -1, 1) * 1.9 - this.vx) * Math.min(1, dt * 11); this.x = clamp(this.x + this.vx * dt, -1, 1); if (this.ready > 0) { this.ready -= dt; return; } this.t += dt; this.d += dt * (.45 + 1.15 * this.v); const on = this.on, k = dt * (on ? this.happy ? 1 : .3 : 0); if (!on && this.was) this.offs++; this.was = on; this.cur.pts += k; this.pts += k; if (this.t >= this.each * 3) this.done = true; }
  get q() { return clamp((this.pts / (this.each * 3) - .18) / .62); }
}
/** Enseñar a salir a los pequeños: cinco luces rojas que se apagan cuando quieren. Reaccionar tarde da mal ejemplo; adelantarse, peor. A veces parpadean y no hay que picar. */
export class Lights {
  constructor(job) { const lv = job.lv; this.lv = lv; this.r = seq(job.seed); this.n = 5; this.L = []; this.t = 0; this.done = false; this.begin(); }
  begin() { this.at = -.8; this.hold = 5 * .55 + .5 + this.r() * 2.4; this.fake = this.r() < [.2, .35, .5, .6][this.lv] ? 5 * .55 + .25 + this.r() * Math.max(.05, this.hold - 5 * .55 - .55) : -1; this.wait = 0; }
  /** Cuántas luces hay encendidas; al parpadear se apaga una sola. */
  get lit() { return this.wait > 0 || this.at >= this.hold || this.at < 0 ? 0 : Math.min(5, Math.floor(this.at / .55) + 1) - (this.fake > 0 && this.at > this.fake && this.at < this.fake + .16 ? 1 : 0); }
  get go() { return this.wait <= 0 && this.at >= this.hold; }
  end(ms, q) { this.L.push({ ms, q }); this.wait = 1.3; }
  step(dt) { if (this.done) return; this.t += dt; if (this.wait > 0) { if ((this.wait -= dt) <= 0) { if (this.L.length >= this.n) this.done = true; else this.begin(); } return; } this.at += dt; if (this.at > this.hold + 1.2) this.end(1200, 0); }
  press() { if (this.done || this.wait > 0 || this.at < 0) return null; const d = this.at - this.hold; if (d < 0) { this.end(-1, 0); return false; } this.end(Math.round(d * 1000), clamp(1 - (d - .27) / .45)); return d < .5; }
  get q() { return sum(this.L.map(e => e.q)) / this.n; }
}
const FLOOR = [['Asfalto seco', 1], ['Asfalto mojado', .68], ['Tierra', .56], ['Hielo', .32]];
/** Probar frenos: el coche llega lanzado y hay que pararlo en la raya. Si pisas más de lo que agarra el suelo, las ruedas se bloquean y frena peor. `x`: metros hasta la raya. */
export class Brakes {
  constructor(job) { const lv = job.lv; this.r = seq(job.seed); this.n = 4; this.tol = [4, 3, 2.3, 1.8][lv]; this.kinds = [[0, 0, 1, 0], [0, 1, 0, 2], [1, 0, 2, 3], [2, 1, 3, 2]][lv]; this.L = []; this.t = 0; this.done = false; this.begin(); }
  begin() { const k = this.kinds[this.L.length], [name, mu] = FLOOR[k]; this.floor = name; this.mu = mu; this.v = this.v0 = 22 + this.r() * 10; this.stop = this.v ** 2 / (2 * 9.8 * mu * .8); this.x = this.x0 = this.stop + this.v * (1.3 + this.r() * .9); this.pedal = 0; this.lock = false; this.wait = 0; this.ready = 1.1; }
  end(q) { this.L.push({ x: this.x, q }); this.wait = 1.3; }
  step(dt, hand) { if (this.done) return; this.t += dt; if (this.wait > 0) { if ((this.wait -= dt) <= 0) { if (this.L.length >= this.n) this.done = true; else this.begin(); } return; } if (this.ready > 0) { this.ready -= dt; return; } const p = clamp(Math.max(hand?.brake || 0, hand?.throttle || 0)); this.pedal += (p - this.pedal) * Math.min(1, dt * 8); this.lock = this.pedal > .86 && this.v > 1; const a = 9.8 * this.mu * (this.lock ? .62 : Math.min(1, this.pedal / .8)); this.v = Math.max(0, this.v - a * dt - .1 * dt); this.x -= this.v * dt; if (this.v <= .05) { const d = Math.abs(this.x) / this.tol; this.end(d <= 1 ? 1 : clamp(1 - (d - 1) / 3)); } else if (this.x < -25) this.end(0); }
  get q() { return sum(this.L.map(e => e.q)) / this.n; }
}
const DEALER = { gusta: ['Con gente así da gusto hablar.', 'Venga, me has pillado de buenas.', 'Vamos entendiéndonos.'], duda: ['Uf. Me estás apretando.', 'Eso es lo que me costó a mí.', 'No sé, no sé…'], ofende: ['¿Tú sabes lo que vale esto nuevo?', 'Por ese dinero se lo doy al perro.', 'Me voy a enfadar, ¿eh?'], harto: ['Se acabó. Este es mi precio y no hay otro.'], trato: ['¡Hecho! Llévatelo antes de que me arrepienta.'] };
/** Regatear en el desguace. Precios en tanto por uno de lo que vale nuevo: `ask`, lo que pide él; `bid`, lo que ofreces; `floor`, lo mínimo que aceptaría, que no lo dice. */
export class Haggle {
  constructor(job) { const lv = job.lv; this.r = seq(job.seed); this.ask = this.first = .56; this.floor = [.18, .2, .22, .24][lv] + this.r() * .1; this.bid = .3; this.calm = [100, 92, 84, 76][lv]; this.turns = 0; this.max = 60; this.t = 0; this.say = 'Esto está casi nuevo. ¿Cuánto me das?'; this.mood = 'duda'; this.deal = null; this.wait = 0; this.done = false; }
  step(dt) { if (this.done) return; if (this.deal !== null) { if ((this.wait -= dt) <= 0) this.done = true; return; } this.t += dt; if (this.t >= this.max) this.close(this.ask, 'harto'); }
  close(p, k) { this.deal = p; this.mood = k; this.say = DEALER[k][0]; this.wait = 1.4; }
  move(d) { if (this.deal !== null) return false; const v = Math.round((this.bid + d * .02) * 100) / 100; if (v < .04 || v > this.ask + .001) return false; this.bid = v; return true; }
  /** Dices tu oferta: si llega a lo que pide, trato; si no, baja algo según lo razonable que sea, y se cansa más cuanto más le ofende. */
  offer() { if (this.deal !== null) return null; if (this.bid >= this.ask - .005) { this.close(this.ask, 'trato'); return true; } const low = (this.floor - this.bid) / .12; this.turns++; this.calm -= low > .4 ? 26 + low * 12 : low > 0 ? 15 : 9; if (this.calm <= 0) { this.close(this.ask, 'harto'); return false; } const was = this.ask; this.ask = Math.max(this.floor, was - (was - Math.max(this.bid, this.floor)) * (low > .4 ? .08 : lerp(.34, .52, this.r()))); if (this.ask - this.bid < .012 && this.bid >= this.floor) { this.close(this.bid, 'trato'); return true; } this.ask = Math.round(this.ask * 100) / 100; this.mood = low > .4 ? 'ofende' : low > 0 || this.calm < 45 ? 'duda' : 'gusta'; this.say = DEALER[this.mood][Math.floor(this.r() * 3)]; return this.mood !== 'ofende'; }
  /** Te quedas con lo que pide ahora. */
  take() { if (this.deal !== null) return null; this.close(this.ask, 'trato'); return true; }
  get price() { return this.deal ?? this.ask; }
  get q() { return clamp((this.first - this.price) / (this.first - this.floor)); }
}
/** Concurso de radio: preguntas sobre ti y sobre las carreras, en directo y con reloj. */
export class Quiz {
  constructor(job) { const lv = job.lv, r = seq(job.seed); this.n = 7; this.limit = [9, 7.5, 6.3, 5.4][lv]; const A = job.asks || []; this.L = mix(r, A.length).slice(0, this.n).map(i => { const o = mix(r, 3); return { say: A[i].q, L: o.map(k => A[i].L[k]), k: o.indexOf(0), got: -1, q: 0 }; }); this.n = this.L.length; this.i = 0; this.left = this.limit; this.ready = 1.4; this.wait = 0; this.t = 0; this.done = !this.n; }
  get cur() { return this.L[Math.min(this.n - 1, this.i)]; }
  end(k) { const e = this.L[this.i]; e.got = k; e.q = k === e.k ? .7 + .3 * clamp(this.left / this.limit / .5) : 0; this.wait = .9; return !!e.q; }
  step(dt) { if (this.done) return; if (this.ready > 0) { this.ready -= dt; return; } this.t += dt; if (this.wait > 0) { if ((this.wait -= dt) <= 0) { if (++this.i >= this.n) this.done = true; else this.left = this.limit; } return; } if ((this.left -= dt) <= 0) this.end(-1); }
  press(d) { const k = ['left', 'up', 'right'].indexOf(d); return this.done || this.ready > 0 || this.wait > 0 || k < 0 ? null : this.end(k); }
  get right() { return this.L.filter(e => e.q).length; }
  get q() { return clamp((sum(this.L.map(e => e.q)) / this.n - .25) / .7); }
}
/** Las pruebas de una sola acción. `how`: lo que hay que hacer. */
export const TRIALS = {
  paseo: { name: 'Pasear a clientes', icon: 'volante', how: 'Dirección para seguir la carretera y gas para la velocidad que le gusta a cada uno.' }, salida: { name: 'Clase de salidas', icon: 'casco', how: 'Pulsa en cuanto se apaguen las cinco luces rojas. Si solo parpadean, quieto.' },
  frenada: { name: 'Probar frenos', icon: 'disco', how: 'Frena con cualquiera de los dos gatillos y para en la raya. A fondo se bloquean las ruedas.' }, regateo: { name: 'Regatear', icon: 'moneda', how: 'Elige tu oferta y dila. Si le ofendes, se cansa; si no aprietas, pagas de más.' }, radio: { name: 'Concurso en la radio', icon: 'sonido', how: 'Contesta antes de que se acabe el tiempo. Muchas preguntas son sobre ti.' },
};
export const GAMES = { bollos: Dent, grua: Crane, cables: Wires, pintar: Paint, mostrador: Desk, trompos: Spin, anuncio: Clap, paseo: Ride, salida: Lights, frenada: Brakes, regateo: Haggle, radio: Quiz };
export const tryOut = job => new GAMES[job.k](job);
