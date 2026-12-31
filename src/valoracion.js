// Lo que vales como piloto, medido por cómo corres: un ojo que mira cada carrera de los torneos (ritmo, salidas, adelantamientos, golpes, frenadas, lluvia, gomas) y las notas de tu ficha, con el mismo carácter que tienen los rivales. La habilidad es la media de tus últimas 24 carreras de torneo; las demás notas las pone el primer torneo, los dos siguientes las afinan y los otros las van moviendo poco a poco. Sin dependencias gráficas.
import { hardish } from './conduccion.js'; import { HANDS, TEMPERS, handsOf, levelFor, levelOf, timed } from './mundo.js';
import { Race } from './race.js';
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v)), mean = L => L.reduce((a, b) => a + b, 0) / L.length, median = L => { const s = [...L].sort((a, b) => a - b), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; }, num = (v, d = 1) => v.toFixed(d).replace('.', ','), many = (n, a, b) => `${n} ${n === 1 ? a : b}`;
/** Las notas, de 0 a 100: las que se ven, con su nombre, y otras tres que solo sirven para el carácter (def: aguantar a quien te persigue; ner: fallar con alguien detrás; cal: guardarse para el final). */
export const MARKS = { s: 'Habilidad', g: 'Potencial', st: 'Salida', reg: 'Regularidad', pel: 'Pelea', lim: 'Limpieza', fre: 'Frenada', llu: 'Con lluvia', gom: 'Neumáticos' };
const HIDDEN = ['def', 'ner', 'cal'], ALL = [...Object.keys(MARKS), ...HIDDEN];
/** `n`: torneos valorados; `v`: las notas que ya se saben; `t`: el carácter; `q`: las carreras del torneo en marcha; `r`: la nota de habilidad de cada una de las últimas 24 carreras, de la más vieja a la más nueva; `h`: [[semana, habilidad, potencial, salida]]; `last`: qué cambió en el último, {abs, first, t: el carácter de antes si ha cambiado, L: [{k, was, now, why}]}. */
export const newForm = () => ({ n: 0, v: {}, t: null, q: [], r: [], h: [], last: null });

// ---------- el ojo: mira al jugador en cada paso de la carrera y no toca nada ----------
const CUTS = 12;
/** Lo que tarda un coche en cada tramo de la carrera. */
class Splits { constructor(v, len) { Object.assign(this, { v, len, at: 0, t0: NaN, L: [] }); }
  step(t, dt) { const x = this.v.prog / this.len * CUTS, k = Math.floor(x); if (k <= this.at) return; const v = Math.max(1, this.v.vx) / this.len * CUTS, now = t - Math.min(dt, (x - k) / v); if (k === this.at + 1 && now > this.t0) this.L[this.at] = now - this.t0; this.at = k; this.t0 = now; } }
/** Cuánto más rápido vas que él, en %. De cada sitio de la pista se queda con tu mejor pasada (la mejor de cada tres, si hay más), contra la suya de esa misma vuelta: los dos llevan las gomas, los golpes y la lluvia igual, y lo que pierdes tapado por otro no cuenta. Luego hace la media de la mitad buena de los sitios, sin los dos mejores: donde peor sales es casi siempre porque ibas detrás de alguien, y donde mejor, porque llevabas su rebufo. */
function faster(me, he) { const at = Array.from({ length: CUTS }, () => []); me.L.forEach((t, k) => { if (t && k > 1 && he.L[k]) at[k % CUTS].push(100 * (he.L[k] / t - 1)); }); const best = at.filter(L => L.length).map(L => mean(L.sort((a, b) => b - a).slice(0, Math.ceil(L.length / 3)))).sort((a, b) => a - b); return best.length < 6 ? undefined : mean(best.slice(Math.floor(best.length / 2), Math.floor(best.length * .85))); }
/** De esa diferencia a la nota. En difícil: [lo que saca de media quien vale lo mismo que el de referencia, que va solo y sin rebufo; lo que añade cada punto de nota, algo por encima de lo medido para que una carrera rara no dispare la nota]. En normal y fácil la cuenta es la de HANDS: [lo mismo, y cuánto se comprimen las diferencias al correr en grupo: al lento lo remolcan y al rápido lo tapan]. Medido con pilotos de nivel conocido en más de noventa carreras de verdad (tools/calibrar-nota.mjs). */
const SCALE = { hard: { real: [.93, .035], arcade: [1.37, .043] }, normal: { real: [1.55, .75], arcade: [2.2, .75] } };
/** Un piloto medio, con manos conocidas, que corre a la vez que tú sin que se le vea: tu mismo coche, circuito y tiempo, pero sin nadie delante. Tu ritmo sale de compararte con él, y así no cuentan ni el coche ni los atascos. */
const PACER = { i: 0, s: 50, g: 50, q: 200, a: 25, t: 'constante', fa: 12 };
export class Eye {
  /** `entry`: con qué sale el jugador, {model, build}. */
  constructor(R, me, entry) { const lv = R.level === 'elite' ? 'hard' : R.level, hands = handsOf(PACER, lv, () => .5); this.ref = timed(hands.k, lv); this.hurt = ''; this.G = new Race(R.T, [{ model: entry.model, build: me.v.build || entry.build, hands, wets: false /* sale con tus mismas gomas, sean las que sean */ }], R.laps, lv, Object.create(R.weather, { update: { value() { } } }), me.v.arcade); this.mine = new Splits(me.v, R.T.len); this.his = new Splits(this.G.cars[0].v, R.T.len); Object.assign(this, { R, me, off: 0, walls: 0, won: 0, lost: 0, held: 0, near: 0, slips: 0, free: 0, calm: 0, dec: 0, decT: 0, lock: 0, wet: 0, wetT: 0, tick: 0, pos: 0, grid: R.cars.indexOf(me) + 1, first: null, late: null, hit: 0, was: false, chased: false }); this.pos = this.grid; this.worn = R.cars.map(c => c.v.tyreState); } // en Élite la referencia es la de Difícil: tu habilidad no baja porque los demás corran más
  shadow(dt) { const G = this.G; if (G.cars[0].done) return false; if (G.state === 'grid') G.begin(); G.step(dt); this.his.step(G.t, dt); return true; }
  step(dt) {
    const { R, me } = this, v = me.v; if (R.state !== 'grid') this.shadow(dt); if (R.state === 'race' && !me.done) this.mine.step(R.t, dt); if (R.state !== 'race' || me.done || me.out) return;
    const T = R.T, out = Math.abs(v.pr.lat) > T.w[v.pr.i] + .6; if (out) this.off += dt; if (out && !this.was) this.slip(); this.was = out; this.wet += R.weather.wet * dt; this.wetT += dt;
    if (v.hit > .3 && this.hit < .15 && !Object.values(me.touchAt).some(t => R.t - t < .4)) { this.walls++; this.slip(); } this.hit = v.hit;
    if (v.brk > .3 && v.vx > 12 && !out) { this.decT += dt; this.dec += clamp(-v.ax / (v.p.stop * (1 - R.weather.wet * .1) * 9.81), 0, 1.2) * dt; if (v.sim.tyres.some(t => t.slipRatio < -.4)) this.lock += dt; }
    if (++this.tick % 24) return; // lo demás, diez veces por segundo
    const dmg = v.sim.damage.save(), sum = String(dmg); if (sum !== this.hurt) { this.hurt = sum; this.G.cars[0].v.sim.damage.load(dmg); } // los golpes que llevas, él también
    { const g = this.G.cars[0]; if (me.shod && me.shod !== this.shod) { this.shod = me.shod; g.v.shoes(v.build, me.shod.worn || 0); this.G.pace(g); } if (R.pits?.long) v.sim.tyres.forEach((t, i) => { g.v.sim.tyres[i].wear = t.wear; }); } // y las gomas: si las cambias en boxes, él estrena las mismas
    const h = dt * 24, gap = o => o.v.prog - v.prog, L = R.cars.filter(c => c !== me && !c.out && !c.done); this.chased = L.some(o => gap(o) < 0 && gap(o) > -16); if (this.chased) this.held += h; else this.calm += h; if (L.some(o => gap(o) > 0 && gap(o) < 25)) this.near += h;
    if (R.t < 9) this.pos = me.pos; else { this.first ??= me.pos; const d = this.pos - me.pos; if (d && L.every(o => Math.abs(gap(o)) > 3)) { if (d > 0) this.won += d; else this.lost -= d; this.pos = me.pos; } } // un adelantamiento cuenta cuando los coches ya se han separado
    if (this.late === null && v.prog > R.laps * T.len * .66) this.late = me.pos;
  }
  slip() { if (this.chased) this.slips++; else this.free++; }
  /** Lo que se apunta al acabar: las notas que se han podido medir y los datos con los que se explican. */
  read() {
    const { R, me } = this, wet = this.wetT ? this.wet / this.wetT : 0, km = Math.max(2, me.v.prog / 1000), v = {}, D = { km };
    // ritmo: qué manos hacen falta para dar tu vuelta, sabiendo la que da con las suyas el piloto de referencia
    for (let i = 0; i < 240 * 400 && this.his.at < this.mine.at && this.shadow(1 / 240); i++); const raw = faster(this.mine, this.his), hard = hardish(R.level), K = SCALE[hard ? 'hard' : 'normal'][me.v.arcade ? 'arcade' : 'real']; if (raw !== undefined) { const dif = D.dif = raw - K[0]; v.pace = clamp(hard ? levelOf(PACER) + dif / K[1] : levelFor(this.ref * Math.max(.2, 1 + dif / 100 / (R.level === 'normal' ? K[1] : 1)) ** (1 / HANDS), R.level), 5, 99); }
    const F = me.times.slice(1); if (F.length > 1 && !R.knock) { D.reg = (mean(F) / Math.min(...F) - 1) * 100; v.reg = clamp(100 * Math.exp(-D.reg / 2), 5, 99); }
    if (me.go) { D.q = me.go.q; D.gain = this.grid - (this.first ?? me.pos); v.st = clamp(12 + D.q * 55 + D.gain * 7, 5, 99); }
    D.won = this.won; D.lost = this.lost; if (this.won + this.lost || this.held > 8 || this.near > 12) v.pel = clamp(46 + Math.min(6, this.won) * 9 - this.lost * 9 + Math.min(18, this.held / 4), 5, 99);
    D.hits = me.touch.reduce((a, b) => a + (b || 0), 0) + this.walls; D.off = this.off; v.lim = clamp(100 - (D.hits * 7 + this.off * 6) * 8 / km, 5, 99);
    if (this.decT > 4) { D.dec = this.dec / this.decT; D.lock = this.lock / this.decT; v.fre = clamp((D.dec - .28) / .46 * 100 - Math.max(0, D.lock - .05) * 130, 5, 99); }
    if (wet > .25) D.wet = wet;
    const lose = R.cars.map((c, i) => this.worn[i] - c.v.tyreState), typ = median(lose.filter((_, i) => R.cars[i] !== me)); if (typ > .004) { D.gom = (lose[R.cars.indexOf(me)] / typ - 1) * 100; v.gom = clamp(54 - D.gom * .4, 5, 99); }
    if (this.held > 10) { v.def = clamp(45 + this.held * .8 - this.lost * 16); v.ner = clamp(40 + 1350 * (this.slips / this.held - this.free / Math.max(10, this.calm))); }
    if (this.late !== null) v.cal = clamp(48 + 14 * (this.late - me.pos)); return { v, D };
  }
}

// ---------- las notas ----------
/** Parecido a cada carácter, según lo que se separa cada nota de 50. */
const LIKE = { agresivo: { pel: .6, lim: -.45, fre: .3 }, fino: { lim: .45, gom: .45, llu: .3, reg: .1 }, constante: { reg: .7, lim: .25 }, temerario: { lim: -.7, reg: -.5, s: .3 }, defensivo: { def: .9, pel: -.1 }, nervioso: { ner: 1, def: -.2 }, calculador: { cal: .9, reg: .15, lim: .1 } };
export function temperFrom(v, now = null) { let best = null, top = -9; for (const [id, W] of Object.entries(LIKE)) { const x = Object.entries(W).reduce((n, [k, w]) => n + w * ((v[k] ?? 50) - 50) / 50, 0) + (id === now ? .14 : 0); /* para cambiar de carácter tiene que notarse */ if (x > top) { top = x; best = id; } } return best; }
const pct = v => num(Math.abs(v), Math.abs(v) < 10 ? 1 : 0) + ' %';
/** Por qué ha quedado así cada nota, en una frase corta. `D`: los datos del torneo entero. */
const WHY = {
  s: D => (D.of > 3 ? `Media de tus últimas ${D.of} carreras. ` : '') + (D.dif === undefined ? 'Sin vueltas para comparar' : Math.abs(D.dif) < .1 ? 'Vas igual que un rival medio con tu coche' : `Tus vueltas, un ${pct(D.dif)} más ${D.dif > 0 ? 'rápidas' : 'lentas'} que las de un rival medio con tu coche`),
  g: () => 'Según tu mejor carrera y tu edad', st: D => `Arrancadas al ${Math.round(D.q * 100)} %. ${D.gain > 0 ? `Ganas ${many(D.gain, 'puesto', 'puestos')}` : D.gain < 0 ? `Pierdes ${many(-D.gain, 'puesto', 'puestos')}` : 'Ni ganas ni pierdes puestos'} al salir`,
  reg: D => D.reg === undefined ? '' : `De media, tus vueltas son un ${pct(D.reg)} peores que la mejor`, pel: D => `Has pasado a ${D.won} y te han pasado ${D.lost}`, lim: D => D.hits || D.off > 1 ? `${many(D.hits, 'golpe', 'golpes')} y ${Math.round(D.off)} s fuera de la pista` : 'Sin golpes y sin salirte',
  fre: D => D.dec === undefined ? '' : `Aprovechas el ${Math.round(clamp(D.dec * 100))} % de la frenada${D.lock > .08 ? ', pero bloqueas ruedas' : ''}`, llu: () => 'Por tu ritmo con la pista mojada', gom: D => D.gom === undefined ? '' : `Las gastas un ${pct(D.gom)} ${D.gom > 0 ? 'más' : 'menos'} que los demás`,
};
/** Junta las carreras de un torneo: la media de cada nota y la suma o la media de los datos. */
function join(Q) { const v = {}, D = {}, at = (f, k) => Q.map(q => q[f][k]).filter(Number.isFinite); for (const k of ['pace', 'reg', 'st', 'pel', 'lim', 'fre', 'gom', ...HIDDEN]) { const L = at('v', k); if (L.length) v[k] = mean(L); } for (const k of ['won', 'lost', 'hits', 'off', 'gain']) D[k] = at('D', k).reduce((a, b) => a + b, 0); for (const k of ['dif', 'reg', 'q', 'dec', 'lock', 'gom']) { const L = at('D', k); if (L.length) D[k] = mean(L); } return { v, D }; }
/** Cuántas carreras cuentan para la habilidad. */
export const RECENT = 24;
const skillOf = v => clamp(v.pace * .84 + ((v.reg ?? 50) + (v.fre ?? 50) + (v.pel ?? 50) + (v.lim ?? 50)) * .04, 5, 99);
/** Apunta una carrera de un torneo. */
export const note = (F, r) => { if (r?.v && r.D) F.q = [...F.q, r].slice(-6); };
/** Se acaba el torneo. La habilidad es la media de las últimas 24 carreras. En las demás notas, el primero las pone, el segundo y el tercero las corrigen bastante (hasta 16 y 11 puntos) y los siguientes las mueven un tercio de lo que se separan, seis puntos como mucho, o doce la que te está enseñando un veterano (`taught`). Devuelve lo que ha cambiado, o nada si no se ha podido medir el ritmo. */
export function judge(F, abs, age = 25, taught = '') {
  const Q = F.q; F.q = []; if (!Q.length) return null; const { v: N, D } = join(Q), paced = Q.filter(q => Number.isFinite(q.v.pace)), dry = paced.filter(q => !q.D.wet), rain = paced.filter(q => q.D.wet), was = { ...F.v }, old = F.t, first = !F.n, pace = dry.length ? mean(dry.map(q => q.v.pace)) : N.pace; delete N.pace; if (pace === undefined && first) return null;
  F.r = [...F.r, ...paced.map(q => +skillOf(q.v).toFixed(1))].slice(-RECENT); D.of = F.r.length; if (pace !== undefined) { N.s = mean(F.r); if (rain.length) N.llu = clamp(50 + (mean(rain.map(q => q.v.pace)) - (dry.length ? pace : F.v.s ?? pace)) * 1.5, 5, 99); }
  const [part, cap] = F.n === 1 ? [.5, 16] : F.n === 2 ? [.4, 11] : [.34, 6]; // el segundo y el tercero corrigen una primera medición mala; después, poco a poco
  for (const k of ALL) if (N[k] !== undefined) F.v[k] = F.v[k] === undefined || k === 's' ? N[k] : F.v[k] + clamp((N[k] - F.v[k]) * (k === taught ? .6 : part), -cap, k === taught ? Math.max(12, cap) : cap);
  if (N.s !== undefined) { const goal = Math.min(99, Math.max(...paced.map(q => q.v.pace), N.s + 2) + clamp((28 - age) * .9, 0, 9)); F.v.g = F.v.g === undefined ? goal : F.v.g + clamp((goal - F.v.g) * .25, -2, 3); } F.v.g = Math.max(F.v.g, F.v.s); for (const k in F.v) F.v[k] = +F.v[k].toFixed(1);
  F.n++; F.t = temperFrom(F.v, F.t); F.h = [...F.h, [abs, Math.round(F.v.s), Math.round(F.v.g), Math.round(F.v.st ?? 0)]].slice(-24);
  F.last = { abs, first, t: old && old !== F.t ? old : null, L: Object.keys(MARKS).filter(k => N[k] !== undefined || k === 'g' && N.s !== undefined).map(k => ({ k, was: was[k] === undefined ? null : Math.round(was[k]), now: Math.round(F.v[k]), why: WHY[k](D) })) }; return { ...F.last, raw: N };
}
export function cleanForm(raw) {
  const F = newForm(), n = Number.isFinite; if (!raw || typeof raw !== 'object') return F; for (const k of ALL) if (n(raw.v?.[k])) F.v[k] = +clamp(raw.v[k]).toFixed(1); F.n = n(raw.n) && raw.n > 0 ? Math.min(9999, Math.round(raw.n)) : 0; if (!F.n || F.v.s === undefined) return newForm(); F.v.g = Math.max(F.v.g ?? 0, F.v.s); F.t = TEMPERS[raw.t] ? raw.t : temperFrom(F.v);
  F.r = (Array.isArray(raw.r) ? raw.r : Array(Math.min(RECENT, F.n * 3)).fill(F.v.s)).filter(n).map(x => clamp(x, 5, 99)).slice(-RECENT); if (!F.r.length) F.r = [F.v.s]; // quien viene de antes empieza con la nota que tenía
  F.h = (Array.isArray(raw.h) ? raw.h : []).filter(q => Array.isArray(q) && q.length === 4 && q.every(n)).slice(-24); const l = raw.last; if (l && n(l.abs) && Array.isArray(l.L)) F.last = { abs: l.abs, first: !!l.first, t: TEMPERS[l.t] ? l.t : null, L: l.L.filter(e => MARKS[e?.k] && n(e.now)).map(e => ({ k: e.k, was: n(e.was) ? e.was : null, now: e.now, why: typeof e.why === 'string' ? e.why.replace(/[<>&"]/g, '').slice(0, 140) : '' })) }; return F;
}
