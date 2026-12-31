// Boxes: gasolina, desgaste, lo que se hace en una parada y el piloto automático que lleva el coche por la calle de boxes. Vale igual para ti y para los rivales. Sin dependencias gráficas.
import { Damage, SAVED, gripOn } from '../engine/index.ts';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** Parte de una carrera larga que se corre con un depósito, conduciendo normal: siempre toca parar una vez. */
export const TANK = .62;
/** En una carrera larga las gomas se gastan más deprisa que en la vida real: la distancia también es más corta. */
export const WEAR = 3;
/** Lo que se tarda, en segundos: gasolina (el depósito entero), gomas, cada arreglo con la pieza destrozada, y lo mínimo que se está parado. */
export const TIME = { fuel: 12, tyres: 4.2, engine: 10, suspension: 9, body: 7, broken: 6, least: 1.6 };
export const FIXES = [['no', 'Nada'], ['grave', 'Motor y suspensión'], ['todo', 'Todo, también la chapa']];
/** Avería grave: el coche ya no anda o no gira como debe. Con esto se puede entrar a boxes en cualquier carrera. */
export const graveOf = c => { const d = c.v.sim.damage; return !!c.broken || d.partLevel('engine') > .38 || d.partLevel('suspension') > .34; };
export const hurtOf = c => { const d = c.v.sim.damage; return d.partLevel('engine') > .04 || d.partLevel('suspension') > .04 || d.partLevel('body') > .06 || !!c.broken; };

const CONTRA = .9;
export class Pits {
  /** `mode`: «larga», con gasolina y paradas; «grave», solo por avería grave. */
  constructor(R, mode) {
    this.R = R; this.mode = mode; this.T = R.T; this.Q = R.T.pit; this.long = mode === 'larga'; this.log = []; const corta = !this.Q.kerbside && this.Q.limit < 20; this.dec = corta ? 8.5 : 13; this.antes = corta ? 36 : 14; /* en carretera y tierra la entrada es corta: se frena antes y más suave, y se busca el carril con tiempo */ this.cap = Math.max(1.7, R.laps * TANK); // vueltas que da un depósito
    for (const c of R.cars) { c.fuel = 1; c.want = false; c.stops = 0; c.pit = null; c.plan = null; const k = ((c.idx * 7) % 12) / 11; c.when = Math.round(R.laps * (1 - TANK) + .6 + k * (R.laps * (2 * TANK - 1) - 1.6)); } // `when`: vuelta en la que piensa parar cada rival, repartidas para que no entren todos juntos
  }
  rel(s) { return s > this.T.len / 2 ? s - this.T.len : s; }
  /** Vueltas que da lo que queda en el depósito. */
  lapsOf(c) { return c.fuel * this.cap; }
  left(c) { return this.R.laps - c.v.prog / this.T.len; }
  /** Gasolina que hace falta añadir para acabar, en parte del depósito, con un poco de reserva. */
  need(c) { return clamp((this.left(c) + .35) / this.cap - c.fuel, 0, 1 - c.fuel); }
  /** En las cortas y en las medias, solo con una avería grave o cuando el tiempo cambia en carrera: entonces se abren para cambiar gomas. */
  allowed(c) { return this.long || graveOf(c) || this.porTiempo(); }
  porTiempo() { return !!this.R.gomas?.abre; }
  /** Las gomas que pide el tiempo para un rival que ya va a parar o que entra por eso. */
  delTiempo(c) { const G = this.R.gomas; if (!G || c.player || !c.juegos) return null; if (c.toca) return c.toca; const q = G.compara(c, c.juegos.filter(t => t !== c.puestas).map(t => ({ t, w: 0 })), .8)[0]; return q && q.gana > 4 ? q : null; }
  /** Lo que el equipo haría: es lo que hacen los rivales y lo que sale elegido para ti. */
  advice(c) { const w = c.v.sim.tyres.reduce((n, t) => n + t.wear, 0) / 4; const q = this.delTiempo(c); return { fuel: this.long ? this.need(c) : 0, tyres: !!q || this.long && w > .22 && this.left(c) > 1.2, build: q ? this.R.gomas.build(c, q.t) : undefined, tipo: q?.t, worn: 0, fix: hurtOf(c) && (this.long || graveOf(c)) ? graveOf(c) ? 'grave' : this.long && c.v.sim.damage.partLevel('body') > .3 ? 'todo' : 'grave' : 'no' }; }
  /** Segundos parado con ese plan. */
  time(c, p) { const d = c.v.sim.damage, L = k => d.partLevel(k) > .02 ? 1.5 + TIME[k] * d.partLevel(k) : 0; return Math.max(TIME.least, p.fuel * TIME.fuel, p.tyres ? TIME.tyres : 0) + (p.fix === 'no' ? 0 : L('engine') + L('suspension') + (p.fix === 'todo' ? L('body') : 0) + (c.broken ? TIME.broken : 0)); }
  boxAt(c) { return this.Q.first - c.idx * this.Q.pitch; }

  /** ¿Hay curva en los próximos metros? */
  curva(s) { for (let x = 0; x < 45; x += 9) if (Math.abs(this.T.k[Math.round((s + x) / this.T.ds) % this.T.N]) > .003) return true; return false; }
  /** ¿Pasará por la entrada de boxes con carrera por delante? */
  llega(c) { const d = (this.Q.wall - 60 - this.rel(c.v.pr.s) + 2 * this.T.len) % this.T.len; return this.left(c) - d / this.T.len > .9; }
  /** Un rival decide si entra en la próxima pasada. */
  decide(c) {
    const left = this.left(c), fuel = this.lapsOf(c); if (left < .9 && fuel > left) return false; if (c.averia?.k === 'reventon' && c.broken) return left > .9; /* con una rueda reventada se entra siempre, aunque quede una sola vuelta */ if (graveOf(c) && left > 1.4) return true;
    if (left > 1 && (this.long || this.porTiempo()) && (c.toca = this.R.gomas?.quiere(c) || null)) return true;
    return this.long && (fuel < Math.min(left, 1.3) || !c.stops && c.laps + 1 >= c.when && fuel < left);
  }
  /** Mandos del coche mientras lo lleva el equipo, o nada si conduce quien toca. */
  control(c, dt) {
    const v = c.v, Q = this.Q, s = this.rel(v.pr.s), R = this.R; if (R.state !== 'race' || c.out || v.hold && !c.pit) return null;
    if (!c.pit) {
      if (c.done || s > Q.wall || s < Q.wall - 330) { c.asked = false; return null; }
      if (!c.player && !c.asked) { c.asked = true; c.want = this.decide(c); }
      const lat = v.pr.lat * Q.side, into = !Q.kerbside && c.player && this.T.lane[v.pr.i] === 1 && lat > this.T.half + 2.4 && s > Q.enter + 12, brake = Math.max(0, v.vx * v.vx - Q.limit * Q.limit) / this.frena(v), cruza = this.cruza(v, lat), pronto = Q.enter - 6 - this.antes - Math.max(0, v.vx * v.vx - cruza * cruza) / this.frena(v);
      if (!into && !(c.want && s > Math.min(Q.enter - this.antes, Q.wall - 26 - brake, pronto) && !(this.dec < 10 && s < Math.min(Q.enter - this.antes, Q.wall - 30 - brake * .8) && this.curva(v.pr.s)))) return null; // en plena curva sigue conduciendo quien sabe trazarla
      c.pit = { phase: 'in', from: s, lat: v.pr.lat * Q.side, at: this.boxAt(c), t: 0, need: 0, serve: this.allowed(c) }; if (!c.plan || !c.player) c.plan = this.advice(c); this.log.push({ c, k: c.pit.serve ? 'entra' : 'cerrado' });
    }
    const P = c.pit; v.sim.absent = s > Q.wall && s < Q.end && (!Q.kerbside || P.phase === 'stop'); /* ya en la calle nadie choca con nadie: van despacio y en fila */ if (P.phase === 'stop') return this.serve(c, dt);
    const edge = this.T.half - 1.5, lane = x => { if (P.phase === 'in') { const y = x < Q.wall ? Math.min(x < Q.enter ? Math.max(this.T.half - 1, P.lat) : 99, P.lat + (Q.fast - P.lat) * ease((x - Math.max(P.from, Q.enter + 10 - this.antes)) / (Q.wall - (this.dec < 10 ? 12 : 0) - Math.max(P.from, Q.enter + 10 - this.antes)))) : Q.fast; return P.serve ? y + (Q.box - y) * ease((x - P.at + 27) / 20) : y; } const y = Q.box + (Q.fast - Q.box) * ease((x - P.at - 3) / 17), z = P.serve ? y : Q.fast; return z + (edge - z) * ease((x - Q.end) / (Q.leave - Q.end)); };
    if (P.phase === 'in' && !P.serve && s > Q.first) P.phase = 'out';
    const sp = Math.max(2, v.vx), look = 5 + sp * .42, q = this.T.at((v.pr.s + look) % this.T.len, (lane(s + look) + (this.dec < 10 && s < Q.wall - 20 ? clamp((lane(s) - v.pr.lat * Q.side) * 1.2, -4, 4) : 0)) * Q.side), dx = q.x - v.x, dz = q.z - v.z, ct = Math.cos(v.th), st = Math.sin(v.th), lx = ct * dx + st * dz, ly = -st * dx + ct * dz, lm = v.steerLimit(), beta = Math.atan2(v.vy, sp), delta = clamp(Math.atan(2 * v.p.L * ly / (lx * lx + ly * ly)) * 1.05 + (v.arcade || Math.abs(beta) < .05 ? 0 : beta * CONTRA) - (v.sim.damage.toe[0] + v.sim.damage.toe[1]) / 2, -lm, lm); // si la cola se va al frenar y girar a la vez, contravolantea como cualquier piloto; y si un golpe ha torcido la dirección, lo compensa
    let tv = s > Q.end && P.phase === 'out' ? 99 : s < Q.wall ? Math.sqrt(Q.limit * Q.limit + this.frena(v) * Math.max(0, Q.wall - (this.dec < 10 ? 10 : 0) - s)) : Q.limit; const firme = this.agarra(v); if (s < Q.wall && firme < .97) { const V = this.cruza(v, P.lat); tv = Math.min(tv, Math.sqrt(V * V + this.frena(v) * Math.max(0, Q.enter - this.antes - s))); } if ((this.dec < 10 || firme < .97) && s < Q.wall) for (let x = 0; x < 45; x += 9) { const k = Math.abs(this.T.k[Math.round((v.pr.s + x) / this.T.ds) % this.T.N]); if (k > .003) tv = Math.min(tv, Math.sqrt(5.5 * firme / k + 10 * firme * x)); } /* la curva de antes, sin abrirse */ const d = P.at - s; if (P.phase === 'in' && P.serve) { tv = Math.min(tv, Math.sqrt(2 * 4 * Math.max(0, d - .25)) + .25); if (d < .9 && v.speed < 1.2) { P.phase = 'stop'; P.t = 0; P.need = this.time(c, c.plan); P.fuel0 = c.fuel; v.hold = true; this.log.push({ c, k: 'para' }); return { throttle: 0, brake: 1, delta: 0 }; } }
    for (const o of R.cars) if (o !== c && !o.out && o.pit?.phase !== 'stop') { const g = this.rel(o.v.pr.s) - s, l = Math.abs(o.v.pr.lat - v.pr.lat); { const largo = this.dec < 10 && s < Q.wall + 10; if (g > 0 && g < (largo ? 28 : 16) && l < (largo || s < Q.wall && Q.kerbside && P.phase === 'in' ? 3.2 : 2.1)) tv = Math.min(tv, Math.max(largo ? 3 : 0, (g - (largo ? 9 : 5.8) - Math.max(0, v.p.half + o.v.p.half - 4)) * 1.2)); } } // no se come al de delante
    const fuera = !Q.kerbside && P.phase === 'out' && s > Q.wall + 4 && s < Q.end && v.pr.lat * Q.side < Q.inner - 1.2; /* lo han recolocado en la pista: ya no está en boxes */ if (fuera || P.phase === 'out' && s >= Q.leave - 4 && s < Q.leave + 200) { c.pit = null; c.want = false; c.plan = null; if (c.ai) { c.ai.off = v.pr.lat; c.ai.mp = v.prog; c.ai.mt = R.t; c.ai.stuck = c.ai.rev = 0; } v.sim.absent = false; this.log.push({ c, k: 'sale' }); }
    if (!Q.kerbside && P.phase === 'in' && s > Q.wall + 5 && s < Q.end && v.pr.lat * Q.side < Q.inner - 1.2) { c.pit = null; v.sim.absent = false; return null; } // se ha pasado la entrada: sigue en la pista y lo intenta en la vuelta siguiente
    P.still = v.speed < .8 && tv > 1.5 ? (P.still || 0) + dt : 0; if (P.still > 2.5) { P.still = 0; const x = s + (s < Q.wall ? Q.wall + 4 - s : 5); v.place((v.pr.s + x - s) % this.T.len, lane(x) * Q.side, 6); } // clavado contra el muro: los mecánicos lo empujan hasta el carril
    const e = tv - v.vx; return { throttle: clamp(.25 + e * .5, 0, 1) * (e > -.2 ? 1 : 0), brake: e < -.4 ? clamp(-e * .35, 0, 1) * (v.arcade || s > Q.wall ? 1 : clamp(1.4 - Math.abs(beta) * 4, .35, 1)) : 0, delta }; // si la cola se va al frenar, suelta freno hasta que vuelve;
  }
  /** Parado en su box. */
  serve(c, dt) {
    const P = c.pit, p = c.plan, v = c.v; P.t += dt; if (p.fuel) c.fuel = Math.min(1, P.fuel0 + p.fuel * Math.min(1, P.t / Math.max(.1, p.fuel * TIME.fuel)));
    if (P.t < P.need) return { throttle: 0, brake: 1, delta: 0 };
    if (!P.done) { P.done = true; if (p.tyres) { v.shoes(p.build || v.build, p.worn || 0); c.shod = p; c.toca = null; c.puestas = v.sim.tyres[0].p.id; if (c.ai) this.R.pace(c); /* con otras gomas, otro ritmo */ } if (p.fix !== 'no') this.mend(c, p.fix); c.stops++; this.log.push({ c, k: 'listo', p }); }
    if (!this.Q.kerbside && P.t < P.need + 4 && this.R.cars.some(o => { if (o === c || !o.pit || o.pit.phase === 'stop') return false; const g = this.rel(o.v.pr.s) - this.rel(v.pr.s); return g < 3 && g > -17; })) return { throttle: 0, brake: 1, delta: 0 }; // deja pasar al que viene
    P.phase = 'out'; v.hold = false; return { throttle: .3, brake: 0, delta: 0 };
  }
  /** Arreglo de boxes: aguanta la carrera, pero el golpe se paga después en el taller (`scars`). */
  mend(c, how) { const d = c.v.sim.damage; c.scars = joined(c.scars, d.save()); for (const k of how === 'todo' ? ['engine', 'suspension', 'body', 'glass'] : ['engine', 'suspension']) d.repair(k); if (c.broken) { c.broken = false; this.log.push({ c, k: 'pieza' }); } }
  /** Gasto de cada paso: gasolina según el gas y, en las largas, las gomas más deprisa. */
  /** Lo que se cuenta con frenar al entrar: con las gomas frías o gastadas, menos. */
  frena(v) { return this.dec * .93 * clamp(v.tyreState, .7, 1) * this.agarra(v); }
  /** Lo que agarran sus gomas con el agua o la nieve que hay ahora, de .2 a 1 (en seco, 1). */
  agarra(v) { return this.R.weather.wet > .02 || this.R.weather.cover > .02 ? clamp(gripOn(v.sim.tyres[0].p, this.R.weather.materials[0]), .2, 1) * (this.R.weather.cover > .1 ? .85 : 1) : 1; }
  /** A cuánto se puede ir para cruzar hasta el carril sin irse de lado: con agua o con nieve hay que llegar mucho más despacio. En seco no manda. */
  cruza(v, lat) { const g = this.agarra(v); if (g > .97) return 99; const D = this.Q.wall - (this.dec < 10 ? 12 : 0) - (this.Q.enter + 10 - this.antes); return Math.max(this.Q.limit * .8, D * Math.sqrt(7.5 * g / (4 * Math.max(4, this.Q.fast - lat)))) * Math.max(1, .2 / (1 - g)); }
  use(c, dt) {
    c.v.sim.planted = !!c.pit;
    if (!this.long || c.done || c.pit?.phase === 'stop') return; const v = c.v; c.fuel = Math.max(0, c.fuel - Math.abs(v.vx) * dt / (this.cap * this.T.len) * (.66 + .5 * v.thr)); v.sim.fuel = c.fuel > 0 ? 1 : .24;
    for (const t of v.sim.tyres) { const w = t.wear, was = t.w0 ?? w; if (w > was) t.wear = Math.min(1, w + (w - was) * (WEAR - 1)); t.w0 = t.wear; }
  }
}
/** Junta dos listas de daños quedándose con lo peor de cada zona. */
function joined(a, b) { if (!a) return b; const L = b.slice(0, SAVED).map((v, i) => Math.max(v, a[i] || 0)); return [...L, ...(a.length > SAVED ? a.slice(SAVED) : b.slice(SAVED))]; }
/** Los daños con los que acaba un coche: los que se ven y los que en boxes solo se apañaron. */
export function scarsOf(c) { const now = c.v.sim.damage.save(); if (!c.scars) return now; const d = new Damage(); d.load(joined(c.scars, now)); return d.save(); }
