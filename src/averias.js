// Averías de los rivales en plena carrera: coches que pierden aceite, revientan una rueda, rompen el motor o sueltan una pieza. Lleva lo que queda tirado en la pista, lo que le hace a quien lo pisa, cómo lo esquivan los demás y cuándo lo limpian los comisarios. Sin dependencias gráficas.
import { newProjection } from '../engine/index.ts';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
/** Lo que puede quedar tirado. r: radio que ocupa (m); alto: se le da con el morro y sale despedido; h: bulto que nota la rueda al pisarlo (m); dano: cambio de velocidad del golpe por cada m/s; susto: lo fácil que es perder el coche al darle deprisa; name: cómo se dice por la radio. */
export const PIEZAS = {
  Bumper_Rear: { susto: .68, r: .8, alto: 1, h: .07, dano: .050, name: 'un paragolpes' }, Bumper_Front: { susto: .68, r: .8, alto: 1, h: .07, dano: .050, name: 'un paragolpes' }, Hood: { susto: .60, r: .7, alto: 0, h: .06, dano: .040, name: 'un capó' }, escape: { susto: .90, r: .7, alto: 1, h: .08, dano: .058, name: 'un tubo de escape' },
  goma: { susto: .24, r: .45, alto: 0, h: .07, dano: .012, name: 'trozos de rueda' }, motor: { susto: .75, r: .3, alto: 0, h: .10, dano: .034, name: 'restos del motor' }, chapa: { susto: .45, r: .5, alto: 0, h: .065, dano: .026, name: 'una chapa' },
};
/** Qué le puede pasar a un coche y cada cuánto, en partes. */
const TIPOS = [['aceite', .32], ['motor', .22], ['reventon', .22], ['pieza', .24]];
/** Lo que frena cada avería. power: fuerza que le queda; curva: parte de su velocidad de antes a la que se atreve a ir, en las curvas y en las rectas; tope: velocidad de la que no pasa (m/s); en lo que va a más, [al romperse, a los EMPEORA segundos]; tras: fuerza que le queda después de arreglarlo en boxes, donde solo se pone un parche. Lo que pierde por vuelta con cada una: node tools/run.mjs medir-averias */
export const RITMO = {
  aceite: { power: [.66, .46], curva: [.88, .80], tras: .92 }, /* cuanto menos aceite queda, más tiene que cuidar el motor */ motor: { power: .04, curva: .8 }, reventon: { power: .8, curva: .56, tope: 24 }, golpe: { power: .4, curva: .5, tope: 15 },
  Bumper_Rear: { power: .82, curva: .95 }, /* sin él, los bajos hacen de paracaídas */ Bumper_Front: { power: .88, curva: .90 }, /* el morro no apoya */ Hood: { power: .74, curva: .92 }, escape: { power: .66, curva: .97 },
};
const SPOTS = 96, SUELTAS = 16, EMPEORA = 45;
/** Segundos que tardan los comisarios en salir, y los que esperan como mucho si no deja de pasar gente. */
const LIMPIA = [38, 110], GRUA = 28, GRUA_FUERA = 100; // la grúa corre menos prisa si el coche está del todo fuera de la calzada
/** Parte de los reventones que se llevan también la llanta y la suspensión: con eso no se llega a boxes. Y daño de motor o de suspensión con el que un rival ya no puede seguir. */
export const MUY_GRAVE = .3, SINIESTRO = .72;

export class Averias {
  /** `seed`: la misma da siempre la misma carrera; `n`: cuántas averías, o las que toquen por la distancia. */
  constructor(R, seed = 1, n) {
    this.R = R; this.T = R.T; this.seed = seed >>> 0 || 1; this.manchas = []; this.piezas = []; this.zonas = []; this.log = []; this.celdas = Array.from({ length: Math.ceil(R.T.N / 8) + 1 }, () => []); this.v = 0; this.quien = 0; this.pr = newProjection(); this.j = { x: 0, y: 0, z: 0 }; this.b = { x: 0, y: 0, z: 0 };
    const km = R.laps * R.T.len / 1000, r = () => this.roll(); this.plan = []; const m = n ?? (R.cars.length < 5 ? 0 : (r() < .85 ? 1 : 0) + (km > 7 && r() < .5 ? 1 : 0) + (km > 16 && r() < .5 ? 1 : 0)); for (let i = 0; i < m; i++) this.plan.push(.13 + (i + r() * .8) / m * .62); // parte de la carrera en la que pasa cada una
    R.world.ground.litter = this;
  }
  roll() { this.seed = (this.seed + 0x6d2b79f5) >>> 0; let t = this.seed; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; }

  // ---------- lo que nota cada rueda ----------
  /** Lo llama el suelo por cada rueda y paso de física: aceite y bulto que hay en ese punto. */
  touch(i, x, z, out) {
    const L = this.celdas[i >> 3]; for (let k = 0; k < L.length; k++) { const m = L[k], dx = x - m.x, dz = z - m.z, u = (dx * m.c + dz * m.s) / m.a, v = (dz * m.c - dx * m.s) / m.b, q = u * u + v * v; if (q < 1) { const o = m.k * (1 - q * q) * (1 - .8 * m.polvo) * (out.surface === 0 ? 1 : .35); if (o > out.oil) out.oil = o; } }
    const P = this.piezas; for (let k = 0; k < P.length; k++) { const p = P[k]; if (p.y > .02) continue; const dx = x - p.x, dz = z - p.z, d = dx * dx + dz * dz, r = p.K.r; if (d < r * r) out.height += p.K.h * (1 - d / (r * r)) ** 2; }
  }
  /** En qué mancha está ese punto, y lo adentro que está (`q`, de 0 en el borde a 1 en medio). Para pintar las rodadas. */
  donde(i, x, z) { const L = this.celdas[i >> 3], D = this.D ||= { polvo: 0, agua: 0, q: 0 }; D.q = 0; for (let k = 0; k < L.length; k++) { const m = L[k], dx = x - m.x, dz = z - m.z, u = (dx * m.c + dz * m.s) / m.a, v = (dz * m.c - dx * m.s) / m.b, q = 1 - u * u - v * v; if (q > D.q) { D.q = q; D.polvo = m.polvo; D.agua = m.agua; } } return D.q > 0 ? D : null; }
  /** Una mancha alargada en el sentido de la marcha. `k`: lo que resbala; `agua`: 1 si es refrigerante. */
  mancha(z, x, zz, th, a, b, k, agua = 0) {
    if (this.manchas.length >= SPOTS) return; const T = this.T, pr = T.project(x, zz, -1, this.pr); if (Math.abs(pr.lat) > T.w[pr.i] + 1) return; const m = { x, z: zz, c: Math.cos(th), s: Math.sin(th), a, b, k, agua, polvo: 0, at: pr.s, lat: pr.lat, i: pr.i, n: this.manchas.length, seed: this.roll(), zona: z, t: this.R.t }; this.manchas.push(m); z.L.push(m); this.v++;
    const w = Math.ceil((a + 1) / T.ds), from = Math.floor((pr.i - w) / 8), to = Math.floor((pr.i + w) / 8), n = Math.ceil(T.N / 8); for (let q = from; q <= to; q++) this.celdas[(q % n + n) % n].push(m); return m;
  }
  /** Algo que se suelta de un coche y rueda por el suelo. */
  suelta(z, c, k, back = 1.6, side = 0, keep = .55) {
    if (this.piezas.length >= SUELTAS) return; const v = c.v, th = v.th, [vx, vz] = v.world(), x = v.x - Math.cos(th) * back - Math.sin(th) * side, w = v.z - Math.sin(th) * back + Math.cos(th) * side, pr = this.T.project(x, w, v.pr.i, this.pr), r = () => this.roll() - .5;
    const p = { k, K: PIEZAS[k], x, z: w, y: .3, vx: vx * keep + r() * 5, vz: vz * keep + r() * 5, vy: 1 + this.roll() * 1.6, yaw: th, w: r() * 9, tumba: 0, wt: 4 + this.roll() * 7, i: pr.i, at: pr.s, lat: pr.lat, zona: z, c, still: false, last: [], n: ++this.quien, golpes: 0 }; p.last[c.idx] = this.R.t + 2; this.piezas.push(p); z.L.push(p); this.log.push({ k: 'suelta', c, p }); return p;
  }
  zona(k, c) { const z = { id: this.zonas.length, k, c, L: [], t: this.R.t, limpia: false, polvo: 0, ve: new Map() }; this.zonas.push(z); return z; }

  // ---------- averías ----------
  /** Deja el coche con el ritmo de su avería, según el tiempo que lleva con ella. */
  frena(c, A) { const q = RITMO[A.pieza || A.k]; if (!q) return; const u = Math.min(1, A.t / EMPEORA), en = v => Array.isArray(v) ? v[0] + (v[1] - v[0]) * u : v; c.limp = en(q.curva); c.tope = q.tope || 0; c.v.power = (c.fuerza ?? 1) * en(q.power); }
  /** Rompe algo de un coche; `cual`, la pieza que se le cae, o una al azar. Devuelve la zona de peligro que deja. */
  rompe(c, k, cual, grave = this.roll() < MUY_GRAVE, rueda) {
    const v = c.v, r = () => this.roll(), z = this.zona(k, c), A = c.averia = { k, zona: z, t: 0, gota: 0, fuga: 0, box: false }, boxes = !!this.R.pits; this.log.push({ k: 'averia', c, z });
    if (k === 'aceite') { A.fuga = 7 + r() * 5; A.fuerte = .85; if (boxes) A.box = c.broken = true; else A.deja = r() < .5 ? A.fuga + 2 : 0; }
    else if (k === 'motor') { A.fuga = 1.1; A.fuerte = 1; const th = v.th; this.mancha(z, v.x - Math.cos(th), v.z - Math.sin(th), th, 3.4 + r(), 1.25 + r() * .5, 1); for (let i = 0; i < 3; i++) this.suelta(z, c, 'motor', .4 + i * .6, (r() - .5) * 1.2, .35 + r() * .3); this.retira(c); }
    else if (k === 'reventon') { const i = A.rueda = rueda ?? (r() * 4 | 0); A.grave = grave; A.lado = i % 2 ? 1 : -1; v.sim.flat[i] = 1; for (let q = 0; q < 4; q++) this.suelta(z, c, 'goma', (i > 1 ? 1.4 : -1) + q * .4, A.lado * .7, .3 + q * .17); const box = boxes && this.R.pits.llega(c); if (!grave && boxes && !box && this.R.pits.left(c) > .35) A.grave = grave = true; /* ya no pasa por boxes antes de la meta y le queda demasiado para ir a rastras */ if (grave) A.deja = 3 + r() * 4; else if (box) { A.box = c.broken = true; c.asked = false; } else if (!boxes) A.deja = 12; }
    else if (k === 'golpe') { A.grave = true; A.deja = 1.5; z.limpia = true; }
    else { const p = ['Bumper_Rear', 'Bumper_Rear', 'Bumper_Front', 'Hood', 'escape'][r() * 5 | 0], q = cual || p; A.pieza = q; this.suelta(z, c, q, q === 'Bumper_Front' ? 2.6 : q === 'Hood' ? 1.2 : 2.4, 0, .5); if (q === 'escape' || r() < .4) this.suelta(z, c, 'chapa', 2, (r() - .5) * 1.4, .4); }
    this.frena(c, A); if (A.grave) c.tope = Math.min(c.tope || 99, 15); return z;
  }
  /** Tu propia avería también se nota en la pista: gotea detrás de ti. */
  gotea(c, k = 'aceite') { const z = this.zona(k, c); c.averia = { k, zona: z, t: 0, gota: 0, fuga: 6, fuerte: k === 'agua' ? .6 : .85, agua: k === 'agua' ? 1 : 0 }; return z; }
  /** Una rueda pinchada por pisar algo. A un rival le pasa lo mismo que si le revienta sola; la tuya la cambian en boxes. */
  pincha(c, i) {
    if (c.averia || c.pit || c.done || c.adios) return; if (!c.player) return this.rompe(c, 'reventon', undefined, false, i); const z = this.zona('reventon', c); c.v.sim.flat[i] = 1; for (let q = 0; q < 2; q++) this.suelta(z, c, 'goma', (i > 1 ? 1.4 : -1) + q * .4, (i % 2 ? 1 : -1) * .7, .3 + q * .17);
    c.averia = { k: 'reventon', zona: z, t: 0, gota: 0, fuga: 0, rueda: i, lado: i % 2 ? 1 : -1, box: !!this.R.pits, mio: true }; if (this.R.pits) c.broken = true; this.log.push({ k: 'pinchas', c, z }); return z;
  }
  /** Se le mete la pieza debajo: el coche se levanta, pierde agarre y se cruza. Con suerte se sujeta; sin ella, trompo, golpe o rueda pinchada. `w`: por qué lado le ha dado. */
  accidente(c, p, rel, w) {
    const v = c.v, S = v.sim, f = S.body.fwd, m = S.params.mass, r = () => this.roll(), s = Math.sign(w) || (r() < .5 ? 1 : -1), H = S.params.halfLength, dv = (1.3 + 1.9 * r()) * Math.min(1, rel / 38);
    this.j.x = -f.z * -s * dv * m; this.j.z = f.x * -s * dv * m; this.b.x = f.x * H * .8; this.b.z = f.z * H * .8; S.takeHit(this.j, this.b, .8); for (let i = 0; i < 4; i++) S.oily[i] = Math.max(S.oily[i], .7); c.susto = this.R.t; this.log.push({ k: 'accidente', c, p }); if (r() < .4) this.pincha(c, (r() < .6 ? 0 : 2) + (s > 0 ? 1 : 0));
  }
  /** Se aparta y abandona. */
  retira(c) { if (c.adios || c.done || c.player) return; const v = c.v, T = this.T, i = v.pr.i, s = v.pr.lat > .4 ? 1 : v.pr.lat < -.4 ? -1 : T.bR[i] > T.bL[i] ? 1 : -1; c.adios = { s, t: 0 }; this.log.push({ k: 'abandona', c }); }
  /** Arreglado en boxes: vuelve a correr, aunque un parche no lo deja como nuevo. */
  cura(c) { const q = RITMO[c.averia?.k]; c.limp = c.tope = 0; if (!c.averia?.mio) c.v.power = (c.fuerza ?? 1) * (q?.tras || 1); c.v.sim.flat.fill(0); c.averia = null; }

  /** Mandos de quien se está retirando: se va a un lado y se para. Nada si sigue en carrera. */
  control(c, dt) {
    const a = c.adios; if (!a || c.out) return null; a.t += dt; const v = c.v, T = this.T, sp = Math.max(2, v.vx), i = v.pr.i, B = (a.s > 0 ? T.bR : T.bL)[i], lat = a.s * Math.min(B - 1.35, T.w[i] + 1.9), q = T.at(v.pr.s + 6 + sp * .55, lat), dx = q.x - v.x, dz = q.z - v.z, ct = Math.cos(v.th), st = Math.sin(v.th), lx = ct * dx + st * dz, ly = -st * dx + ct * dz, lm = v.steerLimit(), delta = clamp(Math.atan(2 * v.p.L * ly / (lx * lx + ly * ly)), -lm, lm);
    const there = Math.abs(v.pr.lat - lat) < 1, curva = Math.abs(T.k[(i + Math.round(25 / T.ds)) % T.N]) > .006, tv = there && !curva ? 0 : 13, e = tv - v.vx; if (v.speed < .7 && (there || a.t > 9) || a.t > 22) this.fuera(c);
    return { throttle: e > .5 && a.t < 16 ? .4 : 0, brake: e < 0 ? there ? .45 : clamp(-e * .03, .06, .3) : 0, delta };
  }
  fuera(c) { const R = this.R; c.retired = c.out = c.done = true; c.place = R.cars.length - R.cars.filter(o => o !== c && o.retired).length; c.total = R.t; c.outAt = R.t; const z = this.zona('coche', c); z.L.push({ coche: c }); this.log.push({ k: 'fuera', c, z }); }

  // ---------- cada paso ----------
  step(dt) {
    const R = this.R; if (R.state !== 'race' && R.state !== 'end') return; const me = R.cars.find(c => c.player) || R.order?.[R.order.length >> 1], run = me ? me.v.prog / (R.laps * this.T.len) : 0; if (this.plan.length && R.state === 'race' && run > this.plan[0]) { const c = this.elige(me); if (c) { this.plan.shift(); let r = this.roll(), k = 0; while (k < TIPOS.length - 1 && (r -= TIPOS[k][1]) > 0) k++; this.rompe(c, TIPOS[k][0]); } }
    for (const c of R.cars) { const A = c.averia; if (A) this.sigue(c, A, dt); if (c.retired && !c.grua && R.t > c.outAt + (Math.abs(c.v.pr.lat) > this.T.w[c.v.pr.i] + .9 ? GRUA_FUERA : GRUA) && this.solos(c.v.pr.s, 130)) { c.grua = true; c.v.sim.absent = true; this.log.push({ k: 'grua', c }); } }
    for (let i = this.piezas.length - 1; i >= 0; i--) this.rueda(this.piezas[i], dt); this.mide = (this.mide || 0) - dt; if (this.mide <= 0) { this.mide = .25; this.comisarios(); this.siniestros(); }
  }
  /** Un rival que se ha destrozado el coche en un golpe no sigue: se aparta y abandona. */
  siniestros() { for (const c of this.R.cars) { if (c.player || c.done || c.out || c.adios || c.pit) continue; const d = c.v.sim.damage; if (Math.max(d.partLevel('engine'), d.partLevel('suspension')) < SINIESTRO) continue; if (c.averia) { if (!c.averia.grave) { c.averia.grave = true; this.retira(c); } } else this.rompe(c, 'golpe'); } }
  /** A quién le toca: mejor alguien que vaya por delante de ti y cerca, para que te lo encuentres. */
  elige(me) { let best = null, n = 0; for (const c of this.R.cars) { if (c.player || c.done || c.out || c.pit || c.averia || c.adios || c.v.speed < 14) continue; if (Math.abs(this.T.k[c.v.pr.i]) > .02) continue; const g = c.v.prog - me.v.prog, w = (g > 25 && g < 450 ? 3 : g > 0 && g < 1200 ? 1.2 : .3) * (.4 + this.roll()) * (c.riesgo ?? 1); if (w > n) { n = w; best = c; } } return best; }
  sigue(c, A, dt) {
    A.t += dt; if (A.box && !c.broken) return this.cura(c); if (A.deja && A.t > A.deja && !c.adios) this.retira(c); if (A.k === 'aceite' && !c.player && A.t < EMPEORA + 1) this.frena(c, A); if (A.t > A.fuga || c.pit) return; A.gota -= c.v.speed * dt; if (A.gota > 0) return; // una mancha cada pocos metros, a chorro al principio y goteando al final
    const v = c.v, th = v.th, q = 1 - A.t / A.fuga, r = this.roll(); A.gota = 3.4 + r * 2.2 + (1 - q) * 7; this.mancha(A.zona, v.x - Math.cos(th) * 1.4 - Math.sin(th) * (r - .5) * .7, v.z - Math.sin(th) * 1.4 + Math.cos(th) * (r - .5) * .7, th, 1.5 + this.roll() * 1.5 + q, .28 + .42 * q * (.5 + this.roll() * .5), A.fuerte * (.55 + .45 * q), A.agua || 0);
  }
  /** Una pieza suelta: vuela, rebota, resbala, se para, y sale despedida si le da alguien. */
  rueda(p, dt) {
    const R = this.R, T = this.T; if (!p.still) {
      p.vy -= 9.81 * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = 0; if (p.vy < -.9) p.vy *= -.3; else p.vy = 0; const s = Math.hypot(p.vx, p.vz), f = Math.max(0, s - 7.5 * dt) / (s || 1); p.vx *= f; p.vz *= f; p.w *= Math.exp(-dt * 2.5); p.wt *= Math.exp(-dt * 7); if (s < .25 && !p.vy) p.still = true; }
      p.x += p.vx * dt; p.z += p.vz * dt; p.yaw += p.w * dt; p.tumba = p.y > 0 || p.wt > .8 ? p.tumba + p.wt * dt : p.tumba + (Math.round(p.tumba / TAU) * TAU - p.tumba) * Math.min(1, dt * 9); const q = T.project(p.x, p.z, p.i, this.pr); p.i = q.i; p.at = q.s; p.lat = q.lat; p.g = q.y;
      const o = q.lat < 0 ? -q.lat - q.bL + .5 : q.lat - q.bR + .5; if (o > 0) { const s = Math.sign(q.lat), nx = q.tz * s, nz = -q.tx * s, vn = p.vx * nx + p.vz * nz; p.x += nx * o; p.z += nz * o; if (vn < 0) { p.vx -= 1.4 * vn * nx; p.vz -= 1.4 * vn * nz; } }
    }
    for (const c of R.cars) {
      if (c.out || c.v.sim.absent || p.last[c.idx] > R.t) continue; const v = c.v, dx = p.x - v.x, dz = p.z - v.z; if (dx * dx + dz * dz > 12 || p.y > .9) continue; const S = v.sim, f = S.body.fwd, u = dx * f.x + dz * f.z, w = -dx * f.z + dz * f.x, H = S.params.halfLength, W = S.params.halfWidth; if (Math.abs(u) > H + .2 || Math.abs(w) > W + p.K.r * .4) continue;
      const [vx, vz] = v.world(), rel = Math.hypot(vx - p.vx, vz - p.vz); if (rel < 4) continue; p.last[c.idx] = R.t + 1.2; const sale = p.K.alto || this.roll() < .18; p.golpes++;
      const dv = Math.min(2.7, rel * p.K.dano * (sale ? 1 : .7)); if (dv > .15) { const m = S.params.mass, q = 1 / (rel || 1); this.j.x = -(vx - p.vx) * q * dv * m; this.j.z = -(vz - p.vz) * q * dv * m; const a = clamp(u, -H, H), b = clamp(w, -W, W); this.b.x = f.x * a - f.z * b; this.b.z = f.z * a + f.x * b; S.takeHit(this.j, this.b, .35); } v.hit = Math.max(v.hit, Math.min(.7, .1 + dv * .22)); v.hitSide = w;
      if (sale) { const k = .35 + this.roll() * .4; p.vx = vx * k + (this.roll() - .5) * 7; p.vz = vz * k + (this.roll() - .5) * 7; p.vy = 1.2 + rel * .05 + this.roll(); p.w = (this.roll() - .5) * 16; p.wt = 5 + this.roll() * 9; p.y = Math.max(p.y, .05); p.still = false; }
      this.log.push({ k: 'golpe', c, p, dv, sale }); if (!c.done && R.t - (c.susto ?? -9) > 6 && this.roll() < p.K.susto * clamp((rel - 14) / 30, 0, 1) * (c.player ? .75 : 1.2 - .6 * (c.ai?.mood?.read ?? .6))) this.accidente(c, p, rel, w);
    }
  }
  /** ¿No hay nadie en `d` metros a la redonda de ese punto de la pista? */
  solos(s, d) { const L = this.T.len; for (const c of this.R.cars) if (!c.out) { const g = Math.abs(((c.v.pr.s - s + L * 1.5) % L) - L / 2); if (g < d) return false; } return true; }
  /** Salen a limpiar cuando hay hueco: se llevan las piezas y echan arena absorbente en el aceite. */
  comisarios() {
    const R = this.R; for (const z of this.zonas) {
      z.L = z.L.filter(q => !q.fuera && !(q.coche?.grua)); if (z.k === 'coche') { z.limpia = !z.L.length; continue; } const age = R.t - z.t, A = z.c.averia; if (z.limpia || age < LIMPIA[0] || A?.zona === z && A.t < A.fuga) { if (z.polvo && z.polvo < 1) this.empolva(z); continue; }
      if (z.polvo) { this.empolva(z); continue; } let ok = true; for (const q of z.L) if (!this.solos(q.at, age > LIMPIA[1] ? 35 : 95)) { ok = false; break; } if (!ok) continue;
      for (const q of z.L) if (q.K) { q.fuera = true; this.piezas.splice(this.piezas.indexOf(q), 1); this.log.push({ k: 'recoge', p: q }); } z.L = z.L.filter(q => !q.K); if (z.L.length) this.empolva(z); else this.acaba(z);
    }
  }
  /** Echan la arena mancha a mancha, de la primera a la última, en unos siete segundos. Si viene alguien, se apartan y esperan. */
  empolva(z) { const L = z.L.filter(m => m.polvo !== undefined), n = L.length; z.tajo = L[Math.min(n - 1, Math.floor(z.polvo * n))]; if (z.polvo && z.tajo && this.R.t - z.t < LIMPIA[1] + 60 && !this.solos(z.tajo.at, 30)) return; z.polvo = Math.min(1, z.polvo + .036); L.forEach((m, i) => { m.polvo = z.polvo >= 1 ? 1 : clamp((z.polvo * (n + 1) - i) / 2, 0, 1); }); this.v++; if (z.polvo >= 1) { z.tajo = null; this.acaba(z); } }
  acaba(z) { z.limpia = true; this.log.push({ k: 'limpia', z }); }

  // ---------- los demás lo esquivan ----------
  /** Sitio por el que quiere ir un rival, contando con lo que hay en el suelo. Diez veces por segundo mira si algo le estorba. */
  esquiva(c, want, lim, sp) {
    const ai = c.ai, R = this.R; if (!this.zonas.length || c.pit || c.adios) return want; if ((ai.miraT ?? -1) <= R.t) {
      ai.miraT = R.t + .1; ai.estorba = null; const S = c.v.pr.s, L = this.T.len; let near = 12 + sp * 1.9; for (const z of this.zonas) if (!z.limpia || z.k === 'coche') for (const q of z.L) { const o = q.coche?.v, at = o ? o.pr.s : q.at, g = ((at - S + L * 1.5) % L) - L / 2; if (g < -2 || g > near) continue; const lat = o ? o.pr.lat : q.lat, half = o ? 1.15 : q.K ? q.K.r * .6 : q.b, w = this.ve(z, c) ? 1 : 0; if (!w || q.K && Math.hypot(q.vx, q.vz) > 14 || Math.abs(want - lat) > half + 1.25) continue; near = g; ai.estorba = { lat, half, z }; }
    }
    const e = ai.estorba; if (!e) return want; const d = e.half + 1.35; if (Math.abs(want - e.lat) > d) return want; let s = Math.sign(c.v.pr.lat - e.lat) || 1; if (s * (e.lat + s * d) > lim) s = -s; if (ai.ladoZ === e.z.id && ai.lado * (e.lat + ai.lado * d) <= lim) s = ai.lado; ai.lado = s; ai.ladoZ = e.z.id; return clamp(e.lat + s * d, -lim, lim);
  }
  /** Si lo ve a tiempo: depende de lo bien que lea la carrera. A partir de la segunda vez ya le han avisado. */
  ve(z, c) { const n = c.laps, k = z.ve.get(c.idx); if (k && k[0] === n) return k[1]; const old = !!k || this.R.t - z.t > 25, v = z.k === 'coche' || this.roll() < (old ? .96 : .5 + .42 * (c.ai.mood?.read ?? .6)); z.ve.set(c.idx, [n, v]); return v; }
}
