// Boxes: gasolina, desgaste, lo que se hace en una parada y el piloto automático que lleva el coche por la calle de boxes. Vale igual para ti y para los rivales. Sin dependencias gráficas.
import { Damage, SAVED } from '../engine/index.ts'; import { RAIN, first, lapK, plan, tyreOf } from './gomas.js'; import { PACE } from './pronostico.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** Parte de una carrera larga que se corre con un depósito, conduciendo normal: siempre toca parar una vez. */
export const TANK = .62;
/** En resistencia, un depósito da para menos de la mitad: hay que parar dos veces. */
export const TANK2 = .42;
/** En una carrera larga las gomas se gastan más deprisa que en la vida real: la distancia también es más corta. */
export const WEAR = 3;
/** Lo que se tarda, en segundos: gasolina (el depósito entero), gomas, cada arreglo con la pieza destrozada, y lo mínimo que se está parado. */
export const TIME = { fuel: 12, tyres: 4.2, engine: 10, suspension: 9, body: 7, broken: 6, least: 1.6 };
export const FIXES = [['no', 'Nada'], ['grave', 'Motor y suspensión'], ['todo', 'Todo, también la chapa']];
/** Lo que se pierde por cambiar de goma, en segundos: pasar por la calle de boxes despacio, frenar, arrancar y lo que se está parado. */
export const stopLoss = Q => (Q.end - Q.wall) * (1 / Q.limit - 1 / 38) + 7 + TIME.tyres;
/** Avería grave: el coche ya no anda o no gira como debe. Con esto se puede entrar a boxes en cualquier carrera. */
export const graveOf = c => { const d = c.v.sim.damage; return !!c.broken || d.partLevel('engine') > .38 || d.partLevel('suspension') > .34; };
export const hurtOf = c => { const d = c.v.sim.damage; return d.partLevel('engine') > .04 || d.partLevel('suspension') > .04 || d.partLevel('body') > .06 || !!c.broken; };

export class Pits {
  /** `mode`: «larga», con gasolina y paradas; «resistencia», lo mismo con un depósito más corto; «grave», solo por avería grave. */
  constructor(R, mode) {
    this.R = R; this.mode = mode; this.T = R.T; this.Q = R.T.pit; this.long = mode !== 'grave'; this.log = []; const tanque = mode === 'resistencia' ? TANK2 : TANK, dos = tanque < .5; this.agua = !R.T.data.rally && !R.weather.spec.snow && R.parte.any; /* con agua en la carrera, boxes está abierto para cambiar de goma dure lo que dure */ this.lost = stopLoss(this.Q); const corta = !this.Q.kerbside && this.Q.limit < 20; this.dec = corta ? 8.5 : 13; this.antes = corta ? 36 : 14; /* en carretera y tierra la entrada es corta: se frena antes y más suave, y se busca el carril con tiempo */ this.cap = Math.max(1.7, R.laps * tanque); // vueltas que da un depósito
    for (const c of R.cars) { c.fuel = 1; c.gasto = [1, 1]; c.want = false; c.stops = 0; c.pit = null; c.plan = null; const k = ((c.idx * 7) % 12) / 11; c.when = dos ? Math.round(R.laps * (1 - 2 * tanque) + .6 + k * (R.laps * (3 * tanque - 1) - 1.6)) : Math.round(R.laps * (1 - TANK) + .6 + k * (R.laps * (2 * TANK - 1) - 1.6)); } // `when`: vuelta en la que piensa parar cada rival, repartidas para que no entren todos juntos
  }
  rel(s) { return s > this.T.len / 2 ? s - this.T.len : s; }
  /** Lo que bebe este coche con este piloto, contado desde la salida: 1 es lo normal. */
  bebe(c) { return c.gasto[1] / c.gasto[0]; }
  /** Vueltas que da lo que queda en el depósito. */
  lapsOf(c) { return c.fuel * this.cap / this.bebe(c); }
  left(c) { return this.R.laps - c.v.prog / this.T.len; }
  /** Lo más que pisa un rival para llegar al final: si va por los pelos ahorra lo que le falta, y si le falta mucho no merece la pena, porque tendrá que volver a parar. */
  justo(c) { const l = this.left(c), x = (l + .06 - this.lapsOf(c)) / Math.max(.5, l); return l > 0 && x > 0 && (x < .05 || l < 1) ? Math.max(.8, 1 - 3.4 * x) : 1; }
  /** Gasolina que hace falta añadir para acabar, en parte del depósito, con un poco de reserva. */
  need(c) { return clamp((this.left(c) + .35) * this.bebe(c) / this.cap - c.fuel, 0, 1 - c.fuel); }
  allowed(c) { return this.long || graveOf(c) || this.gomas(c); }
  /** ¿Puede cambiar de tipo de goma? Con agua hoy, o si ha salido con las de lluvia y no llueve. */
  gomas(c) { return this.agua || !this.R.T.data.rally && !this.R.weather.spec.snow && tyreOf(c.v.id, c.v.build) === RAIN; }
  /** Por dónde va el rival que quiere entrar: en la recta de antes se arrima al lado de los boxes, y así no tiene que cruzar toda la pista de golpe. */
  arrima(c, at, line) { const Q = this.Q; if (!c.want || c.pit || c.player || Q.kerbside) return line; const s = this.rel(at % this.T.len); if (s > Q.wall || s < Q.enter - 190 || this.curva(at % this.T.len)) return line; return line + ((this.T.half - 1.9) * Q.side - line) * ease((s - Q.enter + 190) / 130); }
  /** Lo que frena al entrar: con las gomas gastadas o con agua, menos, y por eso empieza antes. */
  slows(c) { return this.dec * (1 - .42 * Math.max(0, this.worn(c) - .25)) * (1 - .3 * this.R.weather.wet); }
  worn(c) { return c.v.sim.tyres.reduce((n, t) => n + t.wear, 0) / 4; }
  /** Las cuentas de las gomas para lo que queda, con lo que este piloto cree que va a hacer el tiempo. `L`: las que puede montar. */
  look(c, L) { const R = this.R, now = tyreOf(c.v.id, c.v.build), wear = this.worn(c), lapT = R.T.len / Math.max(20, Math.min(60, c.last ? R.T.len / c.last * lapK(now, R.weather.wet, wear) : PACE)); return { now, wear, L, laps: this.left(c), lapT, wetAt: i => R.parte.guess(R.t, i * lapT, c.err || 0), cost: this.lost, eat: this.long ? .06 : .02 }; }
  /** El mejor plan con las gomas: cuándo parar, cuál poner y cuánto se gana (gomas.js). */
  plan(c, L = c.sets) { return plan(this.look(c, L)); }
  /** Ya que para, cuál le conviene poner. */
  shoe(c, L = c.sets) { return first(this.look(c, L)); }
  /** Lo que el equipo haría: es lo que hacen los rivales y lo que sale elegido para ti. */
  advice(c) { const w = this.worn(c), q = !c.player && c.sets?.length > 1 && this.left(c) > .6 && this.gomas(c) ? this.shoe(c) : null, otra = q && q.t !== tyreOf(c.v.id, c.v.build) ? q : null; return { fuel: this.long ? this.need(c) : 0, tyres: !!otra || this.long && w > .22 && this.left(c) > 1.2, build: otra?.build, worn: 0, fix: hurtOf(c) ? graveOf(c) ? 'grave' : this.long && c.v.sim.damage.partLevel('body') > .3 ? 'todo' : 'grave' : 'no' }; }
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
    if (c.sets?.length > 1 && left > 1.1 && this.gomas(c)) { const p = this.plan(c), M = c.ai?.mood || {}; if (!p.k && p.gain > 3 + 7 * (1 - (M.read ?? .6)) + 6 * (M.dive || 0)) return true; /* el que lee bien la carrera para en cuanto compensa; el atrevido apura */ if (this.long && !c.stops && p.k > 0 && p.k <= 3 && fuel > p.k + .7) return false; /* ya que tiene que parar, espera a que cambie el suelo */ }
    return this.long && (fuel < Math.min(left, 1.3) || !c.stops && c.laps + 1 >= c.when && fuel < left);
  }
  /** Mandos del coche mientras lo lleva el equipo, o nada si conduce quien toca. */
  control(c, dt) { const q = this.guide(c, dt); c.v.sim.calm = c.pit ? 1 : 0; return q; }
  guide(c, dt) {
    const v = c.v, Q = this.Q, s = this.rel(v.pr.s), R = this.R; if (R.state !== 'race' || c.out || v.hold && !c.pit) return null;
    if (!c.pit) {
      if (c.done || s > Q.wall || s < Q.wall - 330) { c.asked = false; return null; }
      if (!c.player && !c.asked) { c.asked = true; c.want = this.decide(c); }
      const lat = v.pr.lat * Q.side, into = !Q.kerbside && c.player && this.T.lane[v.pr.i] === 1 && lat > this.T.half + 2.4 && s > Q.enter + 12, brake = Math.max(0, v.vx * v.vx - Q.limit * Q.limit) / this.slows(c);
      if (!into && !(c.want && s > Math.min(Q.enter - this.antes, Q.wall - 26 - brake) && !(this.dec < 10 && s < Math.min(Q.enter - this.antes, Q.wall - 30 - brake * .8) && this.curva(v.pr.s)))) return null; // en plena curva sigue conduciendo quien sabe trazarla
      c.pit = { phase: 'in', from: s, lat: v.pr.lat * Q.side, at: this.boxAt(c), t: 0, need: 0, serve: this.allowed(c) }; if (!c.plan || !c.player) c.plan = this.advice(c); this.log.push({ c, k: c.pit.serve ? 'entra' : 'cerrado' });
    }
    const P = c.pit; v.sim.absent = s > Q.wall && s < Q.end && (!Q.kerbside || P.phase === 'stop'); /* ya en la calle nadie choca con nadie: van despacio y en fila */ if (P.phase === 'stop') return this.serve(c, dt);
    const edge = this.T.half - 1.5, lane = x => { if (P.phase === 'in') { const y = x < Q.wall ? Math.min(x < Q.enter ? Math.max(this.T.half - 1, P.lat) : 99, P.lat + (Q.fast - P.lat) * ease((x - Math.max(P.from, Q.enter + 10 - this.antes)) / (Q.wall - (this.dec < 10 ? 12 : 0) - Math.max(P.from, Q.enter + 10 - this.antes)))) : Q.fast; return P.serve ? y + (Q.box - y) * ease((x - P.at + 27) / 20) : y; } const y = Q.box + (Q.fast - Q.box) * ease((x - P.at - 3) / 17), z = P.serve ? y : Q.fast; return z + (edge - z) * ease((x - Q.end) / (Q.leave - Q.end)); };
    if (P.phase === 'in' && !P.serve && s > Q.first) P.phase = 'out';
    const sp = Math.max(2, v.vx), look = 5 + sp * .42, q = this.T.at((v.pr.s + look) % this.T.len, (lane(s + look) + (this.dec < 10 && s < Q.wall - 20 ? clamp((lane(s) - v.pr.lat * Q.side) * 1.2, -4, 4) : 0)) * Q.side), dx = q.x - v.x, dz = q.z - v.z, ct = Math.cos(v.th), st = Math.sin(v.th), lx = ct * dx + st * dz, ly = -st * dx + ct * dz, lm = v.steerLimit(), delta = clamp(Math.atan(2 * v.p.L * ly / (lx * lx + ly * ly)) * 1.05, -lm, lm);
    let tv = s > Q.end && P.phase === 'out' ? 99 : s < Q.wall ? Math.sqrt(Q.limit * Q.limit + this.slows(c) * Math.max(0, Q.wall - (this.dec < 10 ? 10 : 0) - s)) : Q.limit; if (this.dec < 10 && s < Q.wall) for (let x = 0; x < 45; x += 9) { const k = Math.abs(this.T.k[Math.round((v.pr.s + x) / this.T.ds) % this.T.N]); if (k > .003) tv = Math.min(tv, Math.sqrt(5.5 / k + 10 * x)); } /* la curva de antes, sin abrirse */ const d = P.at - s; if (P.phase === 'in' && P.serve) { tv = Math.min(tv, Math.sqrt(2 * 4 * Math.max(0, d - .25)) + .25); if (d < .9 && v.speed < 1.2) { P.phase = 'stop'; P.t = 0; if (c.plan.fuel) c.plan.fuel = Math.max(c.plan.fuel, this.need(c)); /* lo gastado desde la entrada también se repone */ P.need = this.time(c, c.plan); P.fuel0 = c.fuel; v.hold = true; this.log.push({ c, k: 'para' }); return { throttle: 0, brake: 1, delta: 0 }; } }
    for (const o of R.cars) if (o !== c && !o.out && o.pit?.phase !== 'stop') { const g = this.rel(o.v.pr.s) - s, l = Math.abs(o.v.pr.lat - v.pr.lat); { const largo = this.dec < 10 && s < Q.wall + 10; if (g > 0 && g < (largo ? 28 : 16) && l < (largo ? o.pit && s < Q.wall ? 5.5 : 3.2 : 2.1)) /* los que entran a la vez acaban en el mismo carril: se ponen en fila antes de juntarse */ tv = Math.min(tv, largo ? Math.max(3, o.v.vx - 2 + (g - 9) * .9) /* a su paso, abriendo hueco poco a poco: clavando los frenos lo embestía el siguiente */ : Math.max(0, (g - 5.6) * 1.3)); } } // no se come al de delante
    const fuera = !Q.kerbside && P.phase === 'out' && s > Q.wall + 4 && s < Q.end && v.pr.lat * Q.side < Q.inner - 1.2; /* lo han recolocado en la pista: ya no está en boxes */ if (fuera || P.phase === 'out' && s >= Q.leave - 4 && s < Q.leave + 200) { c.pit = null; c.want = false; c.plan = null; if (c.ai) { c.ai.off = v.pr.lat; c.ai.mp = v.prog; c.ai.mt = R.t; c.ai.stuck = c.ai.rev = 0; } v.sim.absent = false; this.log.push({ c, k: 'sale' }); }
    if (!Q.kerbside && P.phase === 'in' && s > Q.wall + 5 && s < Q.end && v.pr.lat * Q.side < Q.inner - 1.2) { c.pit = null; v.sim.absent = false; return null; } // se ha pasado la entrada: sigue en la pista y lo intenta en la vuelta siguiente
    P.still = v.speed < .8 && tv > 1.5 ? (P.still || 0) + dt : 0; if (P.still > 2.5) { P.still = 0; const x = s + (s < Q.wall ? Q.wall + 4 - s : 5); v.place((v.pr.s + x - s) % this.T.len, lane(x) * Q.side, 6); } // clavado contra el muro: los mecánicos lo empujan hasta el carril
    const e = tv - v.vx, slide = v.vx > 9 ? Math.atan2(v.vy, v.vx) : 0, turn = clamp(Math.abs(delta) * v.vx * v.vx / (v.p.L * 7), 0, 1); let gas = clamp(.25 + e * .5, 0, 1) * (e > -.2 ? 1 : 0), stop = e < -.4 ? clamp(-e * .35, 0, 1) : 0;
    // en curva, quien lleva el coche levanta y frena poco a poco y sujeta la trasera: de golpe se cruzaría
    if (v.vx > 14 && !v.arcade) { gas = Math.max(gas, (P.gas ?? v.thr) - dt * (2 + 6 * (1 - turn))); stop = Math.min(stop, (P.stop || 0) + dt * (1.6 + 5 * (1 - turn)), 1.1 - .75 * turn, 1 - Math.max(0, Math.abs(slide) - .09) * 7); } P.gas = gas; P.stop = stop; if (stop > .05) gas = 0;
    return { throttle: gas, brake: Math.max(0, stop), delta: clamp(delta + (Math.abs(slide) > .035 ? slide : 0), -lm - Math.max(0, Math.abs(slide) - .06), lm + Math.max(0, Math.abs(slide) - .06)) };
  }
  /** Parado en su box. */
  serve(c, dt) {
    const P = c.pit, p = c.plan, v = c.v; P.t += dt; if (p.fuel) c.fuel = Math.min(1, P.fuel0 + p.fuel * Math.min(1, P.t / Math.max(.1, p.fuel * TIME.fuel)));
    if (P.t < P.need) return { throttle: 0, brake: 1, delta: 0 };
    if (!P.done) { P.done = true; if (p.tyres) { v.shoes(p.build || v.build, p.worn || 0); c.shod = p; if (c.ai && !c.player) this.R.pace(c); /* con otra goma, otro ritmo */ } if (p.fix !== 'no') this.mend(c, p.fix); c.stops++; this.log.push({ c, k: 'listo', p }); }
    if (!this.Q.kerbside && P.t < P.need + 4 && this.R.cars.some(o => { if (o === c || !o.pit || o.pit.phase === 'stop') return false; const g = this.rel(o.v.pr.s) - this.rel(v.pr.s); return g < 3 && g > -17; })) return { throttle: 0, brake: 1, delta: 0 }; // deja pasar al que viene
    P.phase = 'out'; v.hold = false; return { throttle: .3, brake: 0, delta: 0 };
  }
  /** Arreglo de boxes: aguanta la carrera, pero el golpe se paga después en el taller (`scars`). */
  mend(c, how) { const d = c.v.sim.damage; c.scars = joined(c.scars, d.save()); for (const k of how === 'todo' ? ['engine', 'suspension', 'body', 'glass'] : ['engine', 'suspension']) d.repair(k); if (c.broken) { c.broken = false; this.log.push({ c, k: 'pieza' }); } }
  /** Gasto de cada paso: gasolina según el gas y, en las largas, las gomas más deprisa. */
  use(c, dt) {
    if (!this.long || c.done || c.pit?.phase === 'stop') return; const v = c.v, d = Math.abs(v.vx) * dt / this.T.len, g = d * (.66 + .5 * v.thr); c.gasto[0] += d; c.gasto[1] += g; c.fuel = Math.max(0, c.fuel - g / this.cap); v.sim.fuel = c.fuel > 0 ? 1 : .24; if (!c.player) c.ahorra = this.justo(c);
    for (const t of v.sim.tyres) { const w = t.wear, was = t.w0 ?? w; if (w > was) t.wear = Math.min(1, w + (w - was) * (WEAR - 1)); t.w0 = t.wear; }
  }
}
/** Junta dos listas de daños quedándose con lo peor de cada zona. */
function joined(a, b) { if (!a) return b; const L = b.slice(0, SAVED).map((v, i) => Math.max(v, a[i] || 0)); return [...L, ...(a.length > SAVED ? a.slice(SAVED) : b.slice(SAVED))]; }
/** Los daños con los que acaba un coche: los que se ven y los que en boxes solo se apañaron. */
export function scarsOf(c) { const now = c.v.sim.damage.save(); if (!c.scars) return now; const d = new Damage(); d.load(joined(c.scars, now)); return d.save(); }
