// Carrera: parrilla, semáforo, vueltas, posiciones e IA.
import { gripMap, makeWeather, speedProfile } from './trackdata.js';
import { GREEN, Vehicle } from './vehicle.js';
import { EDGE, PUSH, RIVAL, hardish } from './conduccion.js';
import { Pits } from './boxes.js'; import { Averias } from './averias.js';
import { LENGTHS, cleanLength } from './duracion.js';
import { SIMULATION, TRACKS, TrackGround, VehicleStage, WallStage, World } from '../engine/index.ts';
/** Vueltas de cada circuito: los tramos de rally son más largos. */
export const lapsOf = id => TRACKS[id].laps ?? (TRACKS[id].rally ? 2 : 3);
export { LENGTHS, cleanLength };
export const lapsFor = (id, len) => lapsOf(id) * LENGTHS[cleanLength(len)].k;
/** Eliminación: segundos hasta la primera y entre una y otra. */
export const KNOCK = { corta: [50, 25], media: [70, 45], larga: [90, 80] };
export const FULL = 12, MOST = 15; // coches de una carrera normal y los que puede llegar a haber en el último nivel de un torneo
/** Metros entre un coche y el siguiente: ocho y, donde la recta es corta, algo menos para que los de atrás no salgan en plena curva. */
const staggerOf = T => T.stagger ??= [8, 7.2, 6.5, 6].find(d => { for (let m = 9; m <= 9 + (MOST - 1) * d; m += 2) if (Math.abs(T.k[Math.floor((T.len - m) / T.ds) % T.N]) > .012) return false; return true; }) || 6;
/** Sitio de cada uno en la parrilla, a un lado y a otro: [metros por la pista, lado]. */
export const spotOf = (T, i) => [T.len - 9 - i * staggerOf(T), i % 2 ? 2.6 : -2.6];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// ritmo de los rivales, del mejor al peor: qué parte del agarre usan. En difícil todos ruedan cerca del límite y el primero, en él
export const SKILL = { easy: [.70, .68, .66, .64, .62, .60, .58], normal: [.88, .86, .84, .82, .80, .78, .76], hard: [1.02, 1.012, 1.004, .996, .988, .98, .97], elite: [.985, .982, .978, .974, .97, .965, .96] };
/** Ritmo del rival que hace el puesto `rank` de `n`: los mismos del mejor al peor, haya los que haya. */
export const skillOf = (level, rank = 0, n = 7) => { const L = SKILL[level], x = Math.min(1, Math.max(0, n > 1 ? rank / (n - 1) : 0)) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(x)); return L[i] + (L[i + 1] - L[i]) * (x - i); };
const TRAIL = 48, STEP = 2, REACH = 72, smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }; // estela: un punto cada dos metros, y hasta dónde llega
/** Carácter neutro, el de los rivales fuera del modo carrera. Los demás están en mundo.js. */
const CALM = { near: 1, room: 1, late: 1, err: 0, wet: 1, block: 0, nerve: 0, fold: 0, rage: 0, late2: 0, tow: .7, wait: 0, dive: .03, solo: 0, read: .6 };
/** En Élite todos aprietan más: se pegan, cierran la puerta y no se rinden, y casi no fallan. Cada uno sigue con su carácter. */
const fierce = M => { const F = { ...M, near: M.near * .85, room: Math.min(M.room, .96), err: (M.err || 0) * .4, nerve: (M.nerve || 0) * .3, fold: (M.fold || 0) * .4, block: Math.min(1, (M.block || 0) + .25), rage: Math.min(1, (M.rage || 0) + .4), late2: Math.min(1, (M.late2 || 0) + .4), tow: Math.max(M.tow ?? .7, .85), wait: (M.wait || 0) * .5, read: Math.max(M.read ?? .6, .8) }; for (const k in F) if (typeof F[k] === 'number') F[k] = F[k] * .85 + (M[k] ?? SOSO[k] ?? 0) * .15; return F; }, SOSO = { tow: .7, read: .6 }; // desde la 1.19.2, un 15 % menos de lo que aprietan de más
const WAKE_UP = 45; // segundos de salida: hasta ahí el pelotón ya es un caos él solo; después mandan las ganas de cada uno
export const LEVELS = [['easy', 'Fácil'], ['normal', 'Normal'], ['hard', 'Difícil'], ['elite', 'Élite']];
export class Race {
  constructor(track, entries, laps = lapsOf(track.data.id), level = 'normal', weather, arcade = null, rules = null) { this.notes = []; // rules: {knock: [primera, cada]} en las de eliminación, {pits: 'larga' | 'grave'} si hay boxes; arcade: ajustes del jugador en esa conducción, o nada en la realista; entries: [{model, player}]; level: dificultad; weather: id del clima
    this.T = track; this.laps = laps; this.level = level; this.t = 0; this.state = 'grid'; this.count = -1; this.lights = 0; this.finished = 0; this.weather = weather?.update ? weather : makeWeather(weather); /* o el tiempo de otra carrera, para correr a la vez con el mismo */ this.weatherId = weather || 'despejado'; this.knock = rules?.knock ? { at: rules.knock[0], each: rules.knock[1] } : null; if (this.knock) this.laps = 99; this.endless = !!rules?.endless; if (this.endless) this.laps = 999;
    const ground = new TrackGround(track, this.weather.materials, this.weather); this.world = new World(ground, SIMULATION.substeps, [new VehicleStage(), new WallStage(track)]);
    this.world.onContact = c => { const A = this.cars[c.vehicle].v, B = c.other >= 0 ? this.cars[c.other].v : null, h = Math.min(1, c.impactSpeed / (B ? 7 : 9)); A.hit = Math.max(A.hit, h); A.hitSide = c.side; if (B) { B.hit = Math.max(B.hit, h); if (c.impactSpeed > 1.8) { const a = this.cars[c.vehicle], b = this.cars[c.other]; for (const [p, q] of [[a, b], [b, a]]) if (this.t - (p.touchAt[q.idx] ?? -9) > 1.5) { p.touch[q.idx] = (p.touch[q.idx] || 0) + 1; p.touchAt[q.idx] = this.t; } } } }; // `touch`: golpes de cada uno con cada uno
    this.cars = entries.map((e, i) => {
      const v = new Vehicle(e.model, track, ground, e.build, arcade && (e.player ? arcade : RIVAL), level === 'elite' && !e.player ? EDGE : null), id = this.world.add(v.sim), tf = this.world.transforms[id]; v.in = this.world.inputs[id]; v.tf = tf; v.onPlace = () => tf.snap(); v.place(...spotOf(track, i)); v.sim.wind = this.weather.wind; v.prog = spotOf(track, i)[0] - track.len; v.hold = true; if (e.damage) v.sim.damage.load(e.damage);
      const c = { v, player: !!e.player, idx: i, laps: 0, lapStart: 0, lapT: 0, last: 0, best: 0, total: 0, done: false, pos: i + 1, ai: null, lastS: v.pr.s, times: [], trace: [], touch: [], touchAt: [], trail: new Float64Array(TRAIL * 3).fill(NaN), pull: new Float64Array(entries.length), ram: 0, hole: Math.min(1.08, Math.max(.86, Math.sqrt(v.sim.params.aero.cdA / .68))) }; // `hole`: un coche grande abre más hueco
      if (!e.player) { const k = e.hands?.k ?? skillOf(level, e.rank, entries.length - (entries.some(q => q.player) ? 1 : 0)); c.ai = { off: v.pr.lat, k, mood: level === 'elite' ? fierce(e.hands?.temper || CALM) : e.hands?.temper || CALM, slip: 0, next: 4 + i * 2.3, map: null, prof: null, t: i * 1.7, stuck: 0, rev: 0, press: 0, mad: 0, was: 0, foe: !!e.hands?.foe, start: e.hands?.start ?? .5, clock: 0 }; this.pace(c); }
      return c;
    }); this.pits = rules?.pits && !this.knock && !this.endless ? new Pits(this, rules.pits) : null; this.averias = rules?.averias && !this.knock && !this.endless ? new Averias(this, rules.averias, rules.cuantas) : null; // averias: semilla de lo que se rompe en esta carrera; cuantas: para forzar el número
  }
  /** Segundos que lleva perdidos `c` respecto al primero, medidos en el mismo punto de la pista. */
  gap(c) { const a = this.order[0]; if (a === c) return 0; if (c.done && a.done) return c.total - a.total; const t = a.trace[Math.floor(c.v.prog / 10)]; return t === undefined ? 0 : Math.max(0, this.t - t); }
  /** Ritmo de un rival con sus gomas y el suelo como está: se rehace cuando el agua cambia lo bastante. */
  pace(c) { const { ai, v } = c, M = ai.mood || CALM, k = ai.k * (v.arcade && hardish(this.level) ? PUSH : 1) * (1 + (M.wet - 1) * Math.min(1, this.weather.wet * 1.5)), dry = v.p.grip * .98 * k * (hardish(this.level) && !v.arcade && v.sim.params.drive === 'RWD' ? .96 : 1), stop = v.p.stop * .80 * k * M.late, deep = Math.max(stop * 1.08, v.p.stop * .93); /* frenando a tope, para tirarse por dentro */ ai.wet = this.weather.wet; const T0 = { N: this.T.N, ds: this.T.ds, grade: this.T.grade, racing: this.T }; /* la misma cuenta por el centro de la calzada, para cuando va fuera de la trazada */ if (!this.T.data.rally && !this.weather.wet) { ai.prof = speedProfile(this.T, dry, stop, 75); ai.mid = speedProfile(T0, dry * .97, stop * .9, 75); ai.deep = speedProfile(this.T, dry, deep, 75); return; } const sn = this.weather.spec.snow && this.T.data.rally ? .90 : 1; /* tierra nevada: cuesta más volver a la pista que llegar un poco más tarde */ ai.map = gripMap(this.T, v.p, this.weather, ai.map || undefined); ai.prof = speedProfile(this.T, dry * sn * (v.arcade ? .92 : .95), stop * sn * .87, 75, ai.map); ai.mid = speedProfile(T0, dry * sn * (v.arcade ? .89 : .92), stop * sn * .8, 75, ai.map); ai.deep = speedProfile(this.T, dry * sn * (v.arcade ? .92 : .95), deep * sn * .84, 75, ai.map); }
  /** Cada coche deja su hueco en el aire por donde pasa: se apunta cada dos metros por dónde iba y cuándo. */
  leave(c) { const v = c.v, n = Math.floor(v.prog / STEP), j = (n % TRAIL + TRAIL) % TRAIL * 3, L = c.trail; if (L[j] === n) return; L[j] = n; L[j + 1] = v.pr.lat; L[j + 2] = this.t; }
  /** Rebufo. Lo que encuentra un coche no es el sitio donde está ahora el de delante, sino el aire que dejó al pasar por aquí: ensanchado, medio deshecho y corrido por el viento. Quita resistencia, pero llega revuelto, sobre todo en el borde. */
  slipstream(c, dt) {
    const v = c.v, sp = Math.max(0, v.vx), W = this.weather.wind, side = -W.x * v.pr.tz + W.z * v.pr.tx, fast = smooth(5, 24, sp), ease = 1 - Math.exp(-dt / (.10 + 4 / Math.max(10, sp))); let clean = 1, rough = 0, draw = 0, ram = 0, most = .02; c.tow = null; // `ease`: lo que tarda el aire en acomodarse a lo largo de un coche
    for (const o of this.cars) if (o !== c && !o.out) {
      const g = o.v.prog - v.prog, i = o.idx; let k = 0, x = 0;
      if (g > 3 && g < REACH && fast) {
        const d = Math.max(0, g - 4), n = Math.floor(v.prog / STEP), L = o.trail, a = (n % TRAIL + TRAIL) % TRAIL * 3, b = ((n + 1) % TRAIL + TRAIL) % TRAIL * 3, has = L[a] === n, f = has && L[b] === n + 1 ? v.prog / STEP - n : 0;
        const lat = has ? L[a + 1] + (f ? (L[b + 1] - L[a + 1]) * f : 0) : o.v.pr.lat, age = has ? this.t - L[a + 2] : 0; x = (v.pr.lat - lat - side * .8 * age) / Math.hypot(.80 + .05 * d, .55);
        k = fast * smooth(4, 20, o.v.speed) * o.hole * .92 / (1 + d / 10) * (1 - smooth(REACH * .7, REACH, g)) * Math.exp(-x * x / 2); }
      else if (g < -3.5 && g > -8) { const l = v.pr.lat - o.v.pr.lat; ram += (1 - smooth(4.8, 8, -g)) * Math.exp(-l * l / 1.2); } // el que va pegado detrás rellena el hueco del de delante
      k = c.pull[i] += (k - c.pull[i]) * ease; if (k < .002) continue; clean *= 1 - k; const e = Math.min(2.2, Math.abs(x)); rough += k * (.30 + 1.15 * e * Math.exp(-e * e / 2)); draw -= k * Math.sign(x) * e * Math.exp(-e * e / 2); if (k > most) { most = k; c.tow = o; } }
    const t = this.t, q = c.idx * 2.1; v.sim.wake = 1 - clean; v.sim.turbulence = Math.min(1, rough); c.ram += (Math.min(1, ram) - c.ram) * ease; v.drag = (1 - .03 * c.ram) * (1 - .56 * (1 - clean));
    v.sim.eddy = sp * (.045 * rough * (.5 * Math.sin(t * 13.7 + q) + .3 * Math.sin(t * 24.9 + q * 1.7) + .2 * Math.sin(t * 43.3 + q * 2.3)) + .022 * draw); // remolinos, y el borde del hueco que tira hacia dentro
  }
  begin() { this.state = 'count'; this.count = 0; }
  /** Cómo sale un rival, según lo que se le da la salida (`ai.start`, de 0 a 1): `at`, segundos que tarda en soltar el embrague desde que se apaga el semáforo; `q`, lo buena que es la arrancada; `slip`, si la estropea por pasarse de gas y patina (si no, se queda corto). Los buenos casi siempre la clavan, pero a cualquiera se le puede atragantar. Cambia de una carrera a otra con quien corre. */
  start(c) {
    let h = 17; for (const o of this.cars) h = Math.imul(h ^ o.v.id.length * 31 + o.v.id.charCodeAt(0) + o.idx * 7, 48271) & 0x7fffffff; const roll = () => (h = Math.imul(h ^ (c.idx + 1) * 7919, 48271) & 0x7fffffff) / 0x7fffffff; const r = roll(), z = roll(), w = roll(), s = c.ai.start, bad = r < .20 - .16 * s;
    return { at: .055 + (1 - s) * .13 + z * (.02 + (1 - s) * .16), q: Math.max(.3, Math.min(1, .43 + c.ai.k * .6 + (s - .5) * .6 - (bad ? .35 : r * .3))), slip: bad && w < .55 };
  }
  step(dt, input) {
    if (this.state === 'count') { this.count += dt; this.lights = Math.min(5, Math.floor(this.count)); if (this.count > 5.9) { this.state = 'race'; this.lights = 0; for (const c of this.cars) if (c.ai && !c.player) c.go = this.start(c); else { const at = c.v.rpm / c.v.info.red, q = c.v.go(); c.go = { q, high: at > GREEN[1] }; } } }
    const run = this.state === 'race' || this.state === 'end'; if (run) this.t += dt; if (run && this.t < 1) for (const c of this.cars) if (c.ai && !c.player && c.v.hold && this.t >= c.go.at) c.v.go(c.go.q); // cada rival reacciona cuando puede
    this.weather.update(run ? dt : 0); const W = this.weather; if (Math.abs(W.wet - (this.wetSeen ??= W.wet)) > .04) { this.wetSeen = W.wet; this.queue = this.cars.filter(c => c.ai); } if (this.queue?.length) this.pace(this.queue.pop()); // uno por tick, para no dar tirones
    for (const c of this.cars) {
      if (c.out && !c.player) { c.v.hold = true; /* pisado sin embrague: con el freno solo, engranaba la marcha atrás */ c.v.control({ throttle: 0, brake: 1, delta: 0 }); continue; } // eliminado: se queda donde está hasta que se lo llevan
      this.leave(c); this.slipstream(c, dt);
      c.v.control(this.averias?.control(c, dt) || this.pits?.control(c, dt) || (!c.player || c.done ? this.drive(c, dt) : input)); this.pits?.use(c, dt);
    }
    this.world.tick(dt); this.averias?.step(dt); if (run) this.muro?.step(dt); /* las ruedas de los bordes: las pone main.js con lo que hay en el escenario */
    for (const c of this.cars) {
      c.v.sync(dt); if (run && c.v.sim.tumbling) this.righten(c, dt); else c.over = 0; const s = c.v.pr.s, L = this.T.len; let d = s - c.lastS; if (d > L / 2) d -= L; else if (d < -L / 2) d += L; c.lastS = s; c.v.prog += d;
      if (run && !c.done) {
        const q = Math.floor(c.v.prog / 10); if (q >= 0 && c.trace[q] === undefined) c.trace[q] = this.t; // cuándo pasó por cada punto, para las diferencias
        c.lapT = this.t - c.lapStart; const n = Math.floor(c.v.prog / L);
        if (n > c.laps) { c.laps = n; c.last = c.lapT; c.times.push(c.lapT); if (!c.best || c.last < c.best) c.best = c.last; c.lapStart = this.t; c.lapT = 0; c.newLap = true; if (n >= this.laps) { c.done = true; c.total = this.t; c.place = ++this.finished; if (c.player) this.state = 'end'; } }
      }
    }
    if (this.knock && this.state === 'race' && this.t >= this.knock.at) this.eliminate();
    const o = [...this.cars].sort((a, b) => a.out || b.out ? (a.out ? a.place : 0) - (b.out ? b.place : 0) : a.done && b.done ? a.place - b.place : a.done ? -1 : b.done ? 1 : b.v.prog - a.v.prog); o.forEach((c, i) => c.pos = i + 1); this.order = o;
  }
  /** Volcado y ya casi parado: al poco lo ponen sobre sus ruedas en la trazada, sin perder lo recorrido y con los golpes puestos. Espera a que haya hueco. */
  righten(c, dt) {
    const v = c.v; if (!v.sim.overturned) { c.over = 0; return; } c.rolled = this.t; const due = v.arcade ? 1.1 : 2; c.over = (c.over || 0) + (v.speed < 2.5 || c.over >= due ? dt : dt * .25); /* si ya toca, que otro lo vaya empujando no lo retrasa */ if (c.over < due) return;
    const S = v.pr.s, L = this.T.len, lim = this.T.room[v.pr.i] - 1.2, near = o => { const g = ((o.v.pr.s - S + L * 1.5) % L) - L / 2; return o !== c && !o.out && g < 7 && g > -7 - Math.max(0, o.v.vx) * .9; }; if (c.over < 6 && this.cars.some(near)) return;
    v.place(S, clamp(v.pr.lat, -lim, lim), 0); c.over = 0; c.righted = (c.righted || 0) + 1; if (c.ai) { c.ai.off = v.pr.lat; c.ai.rev = c.ai.stuck = 0; c.ai.mp = v.prog; c.ai.mt = this.t; }
  }
  /** Se acaba el plazo: el último que quede en pista se va fuera. Si solo queda uno, ha ganado. */
  eliminate() {
    const K = this.knock, L = this.order.filter(c => !c.done), c = L.at(-1); K.at = this.t + K.each; if (L.length > 1) { c.out = c.done = true; c.place = L.length; c.total = this.t; c.v.sim.absent = true; c.outAt = this.t; this.lastOut = c; if (c.player) this.state = 'end'; }
    if (L.length < 3) { const w = L[0]; w.done = true; w.place = 1; w.total = this.t; this.finished = 1; this.state = 'end'; }
  }
  /** Lo que siente un rival: la presión de tener a alguien pegado, que se acumula, y el enfado cuando le pasan. Con eso decide si falla, si se defiende o si va a por el otro. Nunca le cambia lo que corre su coche. */
  feel(c, dt, near) {
    const { ai } = c, M = ai.mood || CALM; ai.press = clamp(ai.press + (near ? dt / 7 : -dt / 5), 0, 1); ai.clock += dt * (1 + (hardish(this.level) ? 1.2 : 3.2) * (M.fold || 0) * ai.press); // con presión, los fallos llegan antes
    if (c.pos > ai.was && ai.was && this.t > 12) { const o = this.order?.find(q => q.pos === c.pos - 1); if (o && Math.abs(o.v.prog - c.v.prog) < 14) { ai.mad = 14 * (M.rage || 0); ai.prey = o; if (o.player && (M.rage || 0) >= .6) this.tell(c, 'enfado', 20); } } ai.was = c.pos; ai.mad = Math.max(0, ai.mad - dt);
  }
  /** Lado de dentro de la próxima curva que obliga a frenar (1, a la derecha; -1, a la izquierda), o 0 si queda lejos. */
  bend(idx, sp) { const T = this.T, K = T.racing.k, a = Math.round((8 + sp * .7) / T.ds), n = Math.round((20 + sp * 2.1) / T.ds); if (Math.abs(K[idx]) > .009) return 0; for (let j = a; j < n; j += 3) { const k = K[(idx + j) % T.N]; if (Math.abs(k) > .012) return Math.sign(k); } return 0; }
  /** Lo que queda de recta: metros hasta donde toca frenar para la próxima curva, y a qué lado gira. Se mira diez veces por segundo. */
  ahead(c, sp) { const { ai, v } = c, T = this.T; if (ai.lookT > this.t) return ai.run; ai.lookT = this.t + .1; const K = T.racing.k, n = Math.round(420 / T.ds), i0 = Math.floor(v.pr.s / T.ds); let j = 0; for (; j < n; j += 2) { const i = (i0 + j) % T.N; if (Math.abs(K[i]) > .006 || ai.prof[i] < sp + 2) break; } ai.run = j * T.ds; ai.turn = 0; for (let q = j; q < j + 60 / T.ds; q += 2) { const k = K[(i0 + q) % T.N]; if (Math.abs(k) > .010) { ai.turn = Math.sign(k); break; } } return ai.run; }
  /** Apunta algo que hace un rival cerca del jugador, para contarlo en pantalla. */
  tell(c, k, within) { const P = this.cars.find(q => q.player); if (P && !P.done && !c.done && Math.abs(P.v.prog - c.v.prog) < within) this.notes.push({ c, k }); }
  /** Azar propio de cada rival, siempre el mismo en la misma carrera. */
  luck(ai, idx) { ai.seed = Math.imul((ai.seed || idx * 9973 + 17) ^ ai.t * 1e3, 48271) & 0x7fffffff; return ai.seed / 0x7fffffff; }
  /** Las ganas de pasar. Crecen mientras tiene a alguien a tiro y no puede con él, y más si se acaba la carrera; se le van cuando se queda solo. Quien va solo un buen rato administra; quien ve a otro delante aprieta. Mira igual a todos, sea el jugador o no. */
  hunger(c, dt, M, last, hot) {
    const { ai, v } = c; let front = 1e9, back = 1e9; for (const o of this.cars) if (o !== c && !o.out && !o.done && !o.pit) { const g = o.v.prog - v.prog; if (g > 0) front = Math.min(front, g); else back = Math.min(back, -g); }
    const T = Math.max(12, v.vx), eager = (.6 + 10 * (M.dive ?? .03)) * (hot || last ? 1.7 : 1) * (1 - .55 * (M.wait || 0) * (last ? 0 : 1)); ai.want = clamp((ai.want || 0) + (front < T * 1.1 ? dt / 16 * eager : -dt / 25), 0, 1);
    ai.alone = front > T * 4 && back > T * 2 ? (ai.alone || 0) + dt : 0; const wave = Math.sin(this.t * (.085 + .03 * (c.idx * 7 % 5) / 4) + c.idx * 2.4), hard = hardish(this.level), off = 1 - (M.read ?? .6); // `wave`: nadie va igual de fino todo el rato, y menos quien tiene menos oficio
    ai.push = this.cars.length < 3 || this.t < WAKE_UP ? 1 : 1 + wave * (hard ? .008 + .012 * off : .009 + .014 * off) + (front < T * 4 ? (hard ? .012 : .016) * (.7 + ai.want) : 0) - (ai.alone > 5 ? this.level === 'elite' ? .018 : hard ? .024 : .030 : 0); if (hard) ai.push = Math.min(1.013, ai.push); // en difícil ya van al límite: más, se salen
  }
  /** Decide si se tira en la próxima frenada: hace falta tener al de delante a tiro, sitio por dentro y ganas. Se lo piensa una vez por curva. */
  lunge(c, M, sp, run, lim, last, hot) {
    const { ai, v } = c, T = this.T; if (ai.dive > ai.t || !ai.turn || run > sp * 1.1 || run < 3) return; const bend = Math.round((v.pr.s + run) / 60) + c.laps * 1e4; if (ai.asked === bend) return;
    let slow = 99; for (let j = 0, i = Math.floor((v.pr.s + run) / T.ds); j < 70 / T.ds; j += 2) slow = Math.min(slow, ai.prof[(i + j) % T.N]); if (sp - slow < 4) return; // solo donde se frena de verdad
    const crowd = this.cars.filter(q => q !== c && !q.out && Math.abs(q.v.prog - v.prog) < 11).length, bold = clamp((M.dive ?? .03) * 7 + .12 + .55 * (ai.want || 0) + (hot ? .15 : 0) + (last ? .12 : 0) - (M.wait > .5 && !last && ai.want < .8 ? .4 : 0) - (crowd > 2 ? .35 : 0) /* en el pelotón no cabe */, 0, 1), reach = 5.5 + (4 + 5 * bold) * Math.min(1, (sp - slow) / 11); let o = null, near = reach;
    for (const q of this.cars) if (q !== c && !q.out && !q.pit) { const g = q.v.prog - v.prog - Math.max(0, v.p.half + q.v.p.half - 3.9); if (g > 1 && g < near && Math.abs(q.v.vx - sp) < 7) { near = g; o = q; } } if (!o) return;
    ai.asked = bend; const side = ai.turn, room = side > 0 ? lim - o.v.pr.lat : lim + o.v.pr.lat; if (room < 2.35 || this.luck(ai, c.idx) > bold) return;
    ai.dive = ai.t + 1.2 + run / sp + (sp - slow) / 7; ai.at = o; ai.side = side; ai.sideT = ai.dive; ai.nerve = bold; ai.dives = (ai.dives || 0) + 1; // se tira
    if (this.luck(ai, c.idx) < clamp(.34 - .30 * (M.read ?? .6) + .14 * (M.wild || 0) + .08 * bold, .03, .5)) { ai.slip = ai.dive + .5; ai.over = 1.06; ai.wide = 1.6 + 1.4 * (1 - (M.read ?? .6)); ai.fails = (ai.fails || 0) + 1; this.tell(c, 'frenada', 45); } // calcula mal y se cuela
    if (o.ai) { const N = o.ai.mood || CALM; if (this.luck(ai, c.idx) < .5 + .5 * (N.read ?? .6) - .3 * (N.block || 0)) o.ai.gap = { by: c, side, till: ai.dive + .6 }; o.ai.press = Math.min(1, (o.ai.press || 0) + .25); o.ai.clock += 6 * (N.fold || 0) * o.ai.press; } // verlo venir por el espejo también pone nervioso
  }
  drive(c, dt) {
    const v = c.v, T = this.T, p = v.p, H = hardish(this.level), AV = H ? 4.4 : 3.4; const ai = c.ai ||= { off: v.pr.lat, prof: null, k: 0.8, t: 0, stuck: 0, rev: 0, press: 0, mad: 0, was: 0, clock: 0 }, M = ai.mood || CALM; let chased = false, tail = null; const end = (M.late2 || 0) * (c.laps >= this.laps - 1 && !this.knock || this.knock && this.knock.at - this.t < 9 && c.pos >= this.cars.filter(q => !q.done).length - 1 ? 1 : 0), hot = ai.mad > 0 || ai.foe && this.cars.some(o => o.player && Math.abs(o.v.prog - v.prog) < 30), near = M.near * (hot ? .8 : 1) * (1 - .12 * end), guard = Math.min(1, (M.block || 0) + (hot || end ? .35 : 0) * (M.block !== undefined && M !== CALM ? 1 : 0) + (H ? .25 : 0)); if (!ai.prof) { ai.prof = T.data.rally || this.weather.wet ? speedProfile(T, .8, .6, 30, gripMap(T, p, this.weather)) : speedProfile(T, .8, .6, 30); } ai.t += dt;
    if (v.hold) return { throttle: 0.35 + 0.25 * Math.sin(ai.t * 5), brake: 1, delta: 0 };
    const sp = Math.max(2, v.vx), L = T.len, S = v.pr.s, look = 5.5 + sp * 0.42;
    const idx = Math.floor((S + look) / T.ds) % T.N; let line = T.racing.off[idx], cap = 99;
    // tráfico
    let want = line, avoiding = false; const HALF = T.w[v.pr.i], lim = T.room[v.pr.i] - 1.05, turnIn = this.bend(idx, sp), read = M.read ?? .6, run = this.t > 6 && sp > 18 ? this.ahead(c, sp) : 0, last = this.laps - c.laps <= 1 || !!end; let mate = null, mateGap = 60;
    if (run > 40 && M.tow) for (const o of this.cars) if (o !== c && !o.out && !o.pit) { const g = o.v.prog - v.prog - Math.max(0, p.half + o.v.p.half - 3.9); if (g > 4.8 && g < mateGap && Math.abs(o.v.pr.lat - v.pr.lat) < 5 && o.v.vx > sp - 9) { mate = o; mateGap = g; } } // de quién coger el rebufo
    this.hunger(c, dt, M, last, hot); if (run && !c.done && this.t > WAKE_UP) this.lunge(c, M, sp, run, lim, last, hot); const diving = ai.dive > ai.t; let give = 1;
    for (const o of this.cars) if (o !== c && !o.out && !o.pit) {
      const g = o.v.prog - v.prog, raw = ((g + L * 1.5) % L) - L / 2, long = Math.max(0, p.half + o.v.p.half - 3.9), gap = Math.sign(raw) * Math.max(0, Math.abs(raw) - long) /* entre dos coches largos hay menos sitio */, dl = o.v.pr.lat - v.pr.lat, rel = v.vx - o.v.vx;
      if (Math.abs(gap) < 4.8) { if (Math.abs(dl) < 2.6) { want = clamp(v.pr.lat - Math.sign(dl || 1) * (2.7 - Math.abs(dl)), -lim, lim); avoiding = true; } else if (Math.sign(want - v.pr.lat) === Math.sign(dl) && Math.abs(want - o.v.pr.lat) < 2.4) { want = clamp(o.v.pr.lat - Math.sign(dl) * 2.4, -lim, lim); avoiding = true; } }
      else if (diving && o === ai.at && gap > 0) { want = clamp(o.v.pr.lat + ai.side * 2.45 * M.room, -lim, lim); avoiding = true; if (Math.abs(dl) < 1.7 && gap < 5 + Math.max(0, rel) * .9) cap = Math.min(cap, o.v.vx + .4); } // metiendo el coche por dentro
      else if (gap < 0 && gap > -Math.max(13, sp * .45) && o.v.vx > v.vx - 3) {
        if (gap > -13 && o.v.vx > v.vx - 1.5) chased = true; tail = !tail || gap > tail ? gap : tail;
        const threat = o.ai ? o.ai.k > ai.k + .11 : ai.press > (H ? .12 : .3); // taparse cuesta tiempo: solo ante quien corre bastante más, o ante el jugador si lleva un rato pegado
        if (guard && threat && gap < -5.2 && gap > -16 && !avoiding && o.v.vx > v.vx - 1.5) { // se defiende: antes de una curva cierra el interior, y en recta se pone delante. Un solo movimiento y nunca con el otro ya al lado
          if (turnIn) { if (!ai.shut || ai.shut === turnIn) { ai.shut = turnIn; want = clamp(line + (turnIn * lim * .72 - line) * .55 * guard, -lim, lim); } }
          else if (Math.abs(T.racing.k[idx]) < .004) { ai.shut = 0; if (Math.abs(dl) > .6 && Math.abs(dl) < 3.4) want = clamp(line + (o.v.pr.lat - line) * .55 * guard, -lim, lim); } }
      }
      else if (gap > 0 && gap < (7 + sp * 0.55) / near && rel > -1.2) {
        if (this.t > 6 && o.v.vx > 8) { const up = Math.max(0, rel), need = 6 + up * (1.1 * near + .6 + .8 * (1 - read)) + (turnIn ? (M.dive ?? .03) * 120 / near + (hot ? 3 : 0) : 0); /* no se abre en cuanto ve a otro cerca: lo sigue por la trazada, a rebufo en las rectas, y sale en el último momento, cuanto mejor lee la carrera, más tarde. Antes de una curva, el atrevido se tira desde más lejos */ const fed = (ai.itch || 0) > (last || hot ? .8 : 1.5 + 5 * (M.wait || 0)) && !(o === mate && gap > need && sp > 32 && run > sp * 5); /* lleva un rato pegado y sin poder correr más: ya no espera, salvo que quede mucha recta: entonces apura el rebufo */ if (gap < 13 && Math.abs(dl) < 4) ai.itch = Math.min(12, (ai.itch || 0) + dt * 1.5); if (!fed && (gap > need || o === mate && rel < .3 && run > sp * 1.8 || M.wait > .5 && !last && !hot && rel < 1.6)) { ai.sideT = 0; if (Math.abs(dl) < 1.75 && gap < 5.2 * (.7 + .3 * near) + Math.max(0, rel) * 1.1 * near) cap = Math.min(cap, o.v.vx - (gap < 5 ? .6 : -.4)); continue; } }
        if (Math.abs(want - o.v.pr.lat) < 2.2) { const room = [o.v.pr.lat + lim, lim - o.v.pr.lat]; const side = ai.side && ai.sideT > ai.t ? ai.side : turnIn && (turnIn > 0 ? room[1] : room[0]) > 2.9 ? turnIn : o === mate && read > .45 && ai.turn && (ai.turn > 0 ? room[1] : room[0]) > 3.4 ? ai.turn : (room[0] > room[1] ? -1 : 1); /* si cabe, ataca por dentro */ ai.side = side; ai.sideT = ai.t + 1.5; want = clamp(o.v.pr.lat + side * 2.45 * M.room, -lim, lim); avoiding = true; }
        if (Math.abs(dl) < 1.75 && gap < 5.2 * (.7 + .3 * near) + Math.max(0, rel) * 1.1 * near) cap = Math.min(cap, o.v.vx - (gap < 5 ? 0.6 : -0.4)); else if (Math.abs(dl) < 1.95 && this.t > 6) cap = Math.min(cap, o.v.vx + Math.sqrt((H ? 18 : 5.5) * Math.max(0, gap - 4.8)) / near); // sin haberse abierto del todo, no llega más deprisa de lo que puede frenar
      }
    }
    if (this.averias) { const w = this.averias.esquiva(c, want, lim, sp); if (w !== want) { want = w; avoiding = true; } } // aceite, piezas y coches parados
    ai.itch = Math.max(0, (ai.itch || 0) - dt * .5); ai.towT = ai.towing && mate?.player && mateGap < 22 ? (ai.towT || 0) + dt : 0; if (ai.towT > 1.5 && ai.towT - dt <= 1.5) this.tell(c, 'rebufo', 40); if (M.wait > .8 && last && !ai.final && c.laps > 0) { ai.final = true; this.tell(c, 'final', 60); } ai.towing = false; if (mate && !avoiding && want === line) { ai.towing = true; const apart = mate.v.pr.lat - T.racing.off[mate.v.pr.i]; /* lo que va él fuera de la trazada: si va por ella, basta con seguirla */ if (Math.abs(apart) > .6) want = clamp(line + apart * M.tow * Math.min(1, (run - 40) / 60), -lim, lim); } // se mete en el hueco del de delante mientras quede recta
    if (ai.gap) { const G = ai.gap, d = v.prog - G.by.v.prog; if (G.by.ai.t > G.till || d > 13 || d < -7) ai.gap = null; else if (d < 9 && !avoiding) { want = G.side > 0 ? Math.min(want, lim - 2.75) : Math.max(want, 2.75 - lim); give = Math.min(give, .97); } } // lo ve por el espejo: le deja el hueco de dentro en vez de cerrarle la puerta encima
    if (ai.t < ai.slip && ai.wide && !avoiding) want = clamp(line - Math.sign(T.racing.k[idx] || 1) * ai.wide, -lim, lim); // el que se pasa de frenada se va hacia fuera
    const cross = Math.min(avoiding ? AV : 2.2, this.t < 5 ? Math.max(0, v.vx) * (avoiding ? .20 : .085) : 9); /* recién salido va recto por su calle y se acerca a la trazada según coge velocidad: girar parado le quita tracción */ ai.off += clamp(want - ai.off, -dt * cross, dt * cross); if (want === line && Math.abs(line - ai.off) < 0.5) ai.off = line; /* solo se pega a la trazada si quiere ir por ella: así puede taparse o irse largo */
    const q = T.at(S + look, ai.off), dx = q.x - v.x, dz = q.z - v.z, head = v.arcade ? v.th + Math.atan2(v.vy, sp) : v.th, /* en arcade el morro va por delante de la curva: cuenta el rumbo */ ct = Math.cos(head), st = Math.sin(head), lx = ct * dx + st * dz, ly = -st * dx + ct * dz, d2 = lx * lx + ly * ly;
    let delta = Math.atan(2 * p.L * ly / d2) * 1.05 + (v.arcade ? 0 : clamp(.0036 * sp * sp * 2 * ly / d2, -.05, .05)) /* compensa el subviraje */ + clamp((T.racing.off[Math.floor(S / T.ds) % T.N] + ai.off - line - v.pr.lat) * .006, -.014, .014) /* error respecto a la trazada donde está el coche, no donde mira */; const beta = Math.atan2(v.vy, sp); if (Math.abs(beta) > 0.06 && !v.arcade) delta += beta * .6 + (H ? Math.sign(beta) * Math.max(0, Math.abs(beta) - .11) * .7 : 0); const lm = v.steerLimit(); delta = clamp(delta, -lm, lm); const dm = v.sim.damage; delta -= (dm.toe[0] + dm.toe[1]) / 2; // sujeta el volante si el golpe hace que tire
    // velocidad
    if (diving && (v.prog - ai.at.v.prog > 6 || ai.at.v.prog - v.prog > 16)) ai.dive = 0; // ya ha pasado, o se ha quedado sin opción
    if (diving && !run && ai.at.v.prog - v.prog > 3.4 + Math.max(0, p.half + ai.at.v.p.half - 3.9) && Math.abs(T.racing.k[v.pr.i]) > .008) { ai.dive = 0; ai.at = null; } // no ha llegado a ponerse al lado: se rinde y se queda detrás
    this.feel(c, dt, tail !== null);
    if (M.err && ai.clock > ai.next) { ai.seed = Math.imul((ai.seed || c.idx * 9973 + 17) ^ ai.t * 1e3, 48271) & 0x7fffffff; const r = ai.seed / 0x7fffffff; ai.next = ai.clock + (H ? 3 : 1) * (14 + 40 * r) / M.err; const P = ai.press * (M.fold || 0) * (H ? .5 : 1); ai.slip = ai.t + .7 + r * .8 + P * .9 + (H ? .5 : .3) * (1 - (M.skill ?? .5)); ai.over = r < .5 ? (H ? 1.035 : 1.09) + (M.wild || 0) * (H ? .015 : .05) : .88 - .10 * P; ai.wide = r < .5 ? (1 + P) * (1 + (M.wild || 0)) : 0; ai.fails = (ai.fails || 0) + 1; if (ai.wide) this.tell(c, 'frenada', 45); else if (ai.press > .5) this.tell(c, 'presion', 45); } // fallo: apura de más y se abre, o levanta antes de tiempo
    const vi = Math.floor((S + sp * (H ? .16 + .12 * (v.sim.wake || 0) * (1.3 - read) : .12)) / T.ds) % T.N; const late = !ai.deep || this.t < WAKE_UP ? 0 : diving ? H ? .3 + .5 * ai.nerve : .45 + .55 * ai.nerve : 0; /* quien se tira frena más tarde */ let tv = Math.min(ai.prof[vi] + (ai.deep ? ai.deep[vi] - ai.prof[vi] : 0) * late, cap); if (Math.abs(v.pr.lat) > HALF) tv = Math.min(tv, 22); tv *= .55 + .45 * Math.min(...dm.grip) - .06 * (1 - Math.min(...dm.damper)); tv *= Math.sqrt(clamp(v.tyreState, .6, 1.02)); // con la suspensión tocada o las gomas frías o gastadas, menos ritmo
    tv *= ai.push || 1; if (M.solo && !this.cars.some(o => o !== c && !o.out && Math.abs(o.v.prog - v.prog) < 35)) tv *= 1 + M.solo; if (M.wild) tv *= 1 + M.wild * (H ? .003 : .012); /* siempre al límite */ if (chased) tv *= 1 - M.nerve * ai.press * (H ? .4 : 1); tv *= give; if (ai.t < ai.slip) tv *= ai.over; const lo = Math.abs(ai.off - line); if (lo > 1 && Math.abs(T.racing.k[idx]) > 0.006) tv *= 1 - Math.min(0.08, lo * 0.014); if (ai.mid && lo > .8 && (H || avoiding)) tv = Math.min(tv, tv + (ai.mid[vi] - ai.prof[vi]) * Math.min(1, (lo - .8) / 3)); /* lejos de la trazada la curva es más cerrada: cuenta la de por donde va */ if (H) tv *= 1 - (v.arcade ? .03 : .11) * Math.min(1, Math.max((v.sim.wake || 0) * (.95 - .85 * read) * (this.t < WAKE_UP ? 1 : .4) /* quien sabe seguir a otro pierde menos en las curvas y llega a la recta con rebufo */, lo / 1.7, avoiding ? 1 - .6 * read : 0)) * (diving ? .7 : 1); if (avoiding && turnIn && ai.side === turnIn && ai.sideT > ai.t) tv *= 1 + (M.dive ?? .03) * (M.late || 1) + (hot ? .015 : 0); if (this.averias) tv = Math.min(tv, this.averias.cierres.tope(c)); if (c.limp) tv = Math.min(tv * c.limp, Math.max(30, c.punta || 90) * c.limp, c.tope || 1e3); /* averiado: va como puede, y en las rectas tampoco lo exprime */ else if (v.vx > (c.punta || 0)) c.punta = v.vx; // se tira por dentro: apura la frenada con el agarre que le queda
    const B = H || late > 0, e = tv - v.vx; let throttle = clamp(H ? .5 + e * 1.5 : .35 + e * .6, 0, 1), brake = e < (B ? -.3 : -.5) ? clamp(-e * (B ? .5 : .22), 0, 1) : 0; if (brake) throttle = 0; if (Math.abs(v.pr.lat) > HALF - (H ? .3 : .9)) brake = Math.min(brake, H ? .5 : .35); // con dos ruedas fuera, un frenazo lo hace trompear
    const D = v.sim.params.drive, slip = Math.max(...(D === 'RWD' ? [2, 3] : D === 'FWD' ? [0, 1] : [0, 1, 2, 3]).map(i => v.sr[i] > .02 ? v.sim.tyres[i].slip : 0)); const loose = 1.3 + (c.go && !c.go.slip ? 1.2 * clamp((2.5 - this.t) / 1.5, 0, 1) : 0); /* en la arrancada el embrague ya mide lo que aguantan las gomas */ if (slip > loose && !(c.go?.slip && this.t < 1.6)) throttle *= clamp(1 - (slip - loose) * .6, .25, 1); if (H && D === 'RWD' && Math.abs(beta) > .09 && !v.arcade) throttle = Math.min(throttle, clamp(1 - (Math.abs(beta) - .09) * 5, .3, 1)); if (H && brake > .3 && !v.arcade) brake = Math.min(brake, Math.max(.2, 1.15 - Math.abs(v.ay || 0) / (p.grip * 9.81 * .98) - Math.max(0, Math.abs(beta) - .06) * 4)); /* frena a fondo en recta y va soltando al girar */ // no quema rueda con motores potentes
    if (H && !c.done) { if (Math.abs(v.pr.lat) > HALF + .6 && !v.hold) { ai.lost = (ai.lost || 0) + dt; if (ai.lost > .35 && !ai.calm) { ai.calm = true; ai.k = Math.max(.88, ai.k * .985); this.pace(c); } } else if (ai.lost && Math.abs(v.pr.lat) < HALF - .4) { ai.lost = 0; ai.calm = false; } } // en difícil van al límite: el que se sale con ese coche afloja un poco desde ahí
    // desatasco
    // rescate: si lleva mucho sin avanzar, vuelve a la trazada en el primer hueco libre
    if (v.prog > (ai.mp ?? -1e9) + 4) { ai.mp = v.prog; ai.mt = this.t; } if (this.t - (ai.mt ?? this.t) > 9 && this.t > 8) { const s = S + 14, o = T.racing.off[Math.floor(s / T.ds) % T.N]; if (!this.cars.some(q => { if (q === c) return false; const g = ((q.v.pr.s - s + L * 1.5) % L) - L / 2; return Math.abs(g) < 12; })) { v.place(s % L, o, 8); v.prog += 14; c.lastS = v.pr.s; ai.mp = v.prog; ai.mt = this.t; ai.off = o; ai.rev = ai.stuck = 0; } }
    if (v.speed < 1.2 && this.t > 4) ai.stuck += dt; else ai.stuck = Math.max(0, ai.stuck - dt * 2); if (ai.stuck > 1.6) { ai.rev = 1.6; ai.stuck = 0; } if (ai.rev > 0) { ai.rev -= dt; return { throttle: 0, brake: 0.8, delta: -delta }; }
    if (v.gear < 0 && v.vx < -0.3) return { throttle: 1, brake: 0, delta };
    return { throttle, brake, delta };
  }
}
