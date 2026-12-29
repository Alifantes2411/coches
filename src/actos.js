// Los actos con público: qué pasa en una tarde de firmas, en una exhibición, haciendo trompos y grabando un anuncio (los dos últimos, en pruebas.js), con su reloj y su nota, y qué te pregunta la gente. Sin pantalla ni sonido; ui-actos.js lo pinta.
import * as C0 from './carrera.js'; import * as M from './mundo.js'; import * as FOE from './enemigo.js'; import { BRANDS } from './patrocinio.js'; import { DIRS, clamp, mix, seq } from './oficio.js'; import { Clap, Spin } from './pruebas.js';
/** Tipos de acto. `how`: lo que hay que hacer. */
export const ACTS = {
  firmas: { name: 'Firmas y fotos', icon: 'casco', what: 'Hay cola en la valla, y no todos van a esperar', how: 'Elige a quién atiendes antes de que se vaya. Cada persona quiere una cosa: una firma, una foto o hablar contigo.' },
  exhibe: { name: 'Exhibición con tu coche', icon: 'volante', what: 'La grada quiere ruido y humo', how: 'Gas con el gatillo para llevar las vueltas donde pide la grada, sin quemar el motor. Cuando te lo pidan, petardazo.' },
  trompos: { name: 'Trompos en la plaza', icon: 'rueda', what: 'Han cortado la plaza para verte girar', how: 'Gas para girar y dirección para que no se te vaya. Más gas gusta más, pero cuesta más sujetarlo.' },
  anuncio: { name: 'Grabar un anuncio', icon: 'imagen', what: 'Cámara, focos y un director con prisa', how: 'Los gestos van llegando a la claqueta. Pulsa la dirección de cada uno justo cuando llegue.' },
};
export const CROWD = ['Poca gente', 'Buen ambiente', 'Lleno', 'A reventar'];
/** Cuánta gente va: cuanta más fama, más gente y más difícil. */
export const crowdOf = fame => [0, 12, 30, 55].filter(n => fame >= n).length - 1;
export const actVerdict = q => q >= .9 ? 'Se van encantados' : q >= .7 ? 'Una buena tarde' : q >= .45 ? 'Ha pasado sin más' : 'Ha sido un desastre';
/** Por cuánto se multiplica lo que ganas según cómo salga: 1 es lo normal. */
export const actMult = q => .3 + 1.1 * clamp(q);
/** Los actos que se pueden elegir: tres de los cuatro, que cambian con la semana y con cada acción. Sin coche, solo las firmas. */
export const actJobs = (C, id) => { const seed = C0.absOf(C) * 53 + C.acts * 7 + (id === 'marca' ? 1000 : 0) + (C.world?.seed || 0) % 997, K = Object.keys(ACTS), out = Math.floor(seq(seed)() * 4); return (C.model ? K.filter((k, i) => i !== out) : ['firmas']).map((k, i) => ({ k, lv: crowdOf(C.fame), who: id === 'marca' ? `Con ${C.deals.map(d => d.name).join(' y ')}` : 'Con tus aficionados', seed: seed + i * 3 })); };

// ---------- lo que pregunta la gente ----------
/** Preguntas con una respuesta que se ve buena a la primera. La buena es la primera. */
const TALK = [
  ['Mi hija quiere ser piloto. ¿Qué le digo?', 'Que empiece en los karts', 'Que se le pasará', 'Que corra por la calle'], ['¿Corres también por la carretera?', 'No, solo en circuito', 'Claro, a tope', 'Cuando no miran'], ['¿Me dejas tocar el volante?', 'Sube, te lo enseño', 'Ni lo sueñes', 'Pregunta a otro'],
  ['Vine desde muy lejos solo para verte.', '¡Gracias! Hazte una foto', 'Pues qué ganas', '¿Y a mí qué?'], ['¿Te da miedo la lluvia?', 'Respeto, y voy con cuidado', 'Nunca me ha llovido', 'Me quedo en casa'], ['¿Quién prepara tu coche?', 'Mi equipo, y es muy bueno', 'Se prepara solo', 'Nadie, se nota'], ['El año pasado te silbé. Perdona.', 'Olvidado. ¿Una firma?', 'Fuera de aquí', 'Yo a ti también'], ['¿Qué haces antes de salir?', 'Repaso cada curva', 'Dormir en la parrilla', 'Discutir con todos'],
];
/** Preguntas para esta tarde: [{q, L: [la buena, otra, otra]}]. Muchas salen de tu carrera, así que hay que saberse la vida de tu piloto. `N`: nombres que solo tiene la pantalla: {car(id), track(id), cars: [id], tracks: [id]}. */
export function asksOf(C, N) {
  const out = TALK.map(([q, ...L]) => ({ q, L })), add = (q, good, others) => { const L = [...new Set(others.map(String))].filter(v => v && v !== String(good)); if (good && L.length > 1) out.push({ q, L: [String(good), L[0], L[1]] }); }, r = seq(C0.absOf(C) * 17 + C.acts), any = L => mix(r, L.length).slice(0, 6).map(i => L[i]), a = C.pilot?.age, cats = ['P', 'T', 'X'].map(k => M.catOf(k).name);
  if (a) add('¿Cuántos años tienes ya?', a, r() < .5 ? [a + 2, a - 1] : [a + 1, a + 3]); if (C.model && N) add('¿Con qué coche corres?', N.car(C.model), any(N.cars).map(N.car)); if (C.cat) add('¿En qué categoría estás?', M.catOf(C.cat).name, cats);
  if (C.world) { const ev = C0.nextEvent(C), pos = C0.myRank(C)?.pos; if (ev && N) add('¿Dónde empieza tu próximo torneo?', N.track(ev.rounds[0].track), any(N.tracks).map(N.track)); if (pos) add('¿En qué puesto vas ahora?', `${pos}.º`, [`${pos + 3}.º`, `${pos > 4 ? pos - 4 : pos + 6}.º`]); const foe = FOE.foeOf(C); if (foe) add('¿Quién es tu gran rival?', foe.l, any(C.world.ps).map(p => p.l)); }
  for (const d of C.deals || []) add(`¿A qué se dedica ${d.name}?`, BRANDS[d.name]?.what, any(Object.values(BRANDS)).map(b => b.what)); return out;
}

// ---------- firmas ----------
export const SPOTS = ['left', 'up', 'right'], WANTS = { firma: 'Una firma', foto: 'Una foto', charla: 'Hablar contigo' };
const FOLK = ['Una niña con tu gorra', 'Un padre con prisa', 'Una mecánica', 'Un abuelo', 'Una estudiante', 'Un vecino', 'Una piloto de karts', 'Un chaval con gorra'];
/** Tarde de firmas: tres sitios en la valla y cada persona con su paciencia. Se elige a quién atender y se le da lo que quiere; mientras, los demás se cansan. `gold`: alguien que vale el doble y espera menos. */
export class Fans {
  constructor(job) { const lv = job.lv; this.lv = lv; this.r = seq(job.seed); this.max = [42, 45, 48, 50][lv]; this.par = [9, 12, 15, 18][lv]; this.asks = job.asks?.length ? job.asks : TALK.map(([q, ...L]) => ({ q, L })); this.deck = mix(this.r, this.asks.length); this.t = 0; this.ready = 1.5; this.S = [null, null, null]; this.next = [0, .5, 1.6]; this.at = -1; this.lock = 0; this.pts = 0; this.glad = 0; this.lost = 0; this.last = null; this.n = 0; this.done = false; }
  spawn(i) { const r = this.r, gold = this.n > 1 && r() < .16, max = [15, 12.5, 10.5, 9][this.lv] * (gold ? .75 : .85 + r() * .35), K = Object.keys(WANTS); let want = K[Math.floor(r() * 3)]; if (want === this.was) want = K[(K.indexOf(want) + 1 + Math.floor(r() * 2)) % 3]; this.was = want; this.S[i] = { who: FOLK[Math.floor(r() * FOLK.length)], look: Math.floor(r() * 1e6), want, gold, max, left: max, worth: gold ? 2 : 1, val: 1 }; this.n++; }
  /** Quien estás atendiendo, o nada. */
  get cur() { return this.at < 0 ? null : this.S[this.at]; }
  begin(i) { const f = this.S[i], lv = this.lv; this.at = i; this.lock = .28; if (f.want === 'firma') { f.seq = Array.from({ length: [3, 4, 5, 6][lv] }, () => Math.floor(this.r() * 4)); f.k = 0; } else if (f.want === 'foto') { f.x = 0; f.time = [1.5, 1.25, 1.05, .9][lv]; f.half = [.1, .085, .07, .06][lv]; f.goal = .62 + this.r() * .24; } else { if (!this.deck.length) this.deck = mix(this.r, this.asks.length); const a = this.asks[this.deck.pop()], o = mix(this.r, 3); f.ask = a.q; f.says = o.map(k => a.L[k]); f.good = o.indexOf(0); } }
  end(i, f, happy) { if (happy) { this.glad++; this.pts += f.worth * f.val; } else { this.lost++; this.pts -= .35 * f.worth; } this.last = { i, happy, val: happy ? f.val : 0, gold: f.gold, t: this.t }; this.S[i] = null; this.next[i] = [1.5, 1.1, .8, .55][this.lv]; if (this.at === i) { this.at = -1; this.lock = .2; } }
  step(dt) {
    if (this.done) return; if (this.ready > 0) { this.ready -= dt; return; } this.t += dt; if (this.lock > 0) this.lock -= dt;
    for (let i = 0; i < 3; i++) { const f = this.S[i]; if (!f) { if ((this.next[i] -= dt) <= 0) this.spawn(i); continue; } if ((f.left -= dt * (this.at === i ? .4 : 1)) <= 0) this.end(i, f, false); }
    const f = this.cur; if (f?.want === 'foto' && this.lock <= 0 && (f.x += dt / f.time) >= 1) { f.x = 0; f.val = Math.max(.4, f.val - .1); } if (this.t >= this.max) this.done = true;
  }
  /** Devuelve true (bien), false (mal), 'mueve' (se ha elegido a alguien) o null si no cuenta. */
  press(d) {
    if (this.done || this.ready > 0 || this.lock > 0) return null; const f = this.cur, i = SPOTS.indexOf(d); if (!f) { if (i < 0 || !this.S[i]) return null; this.begin(i); return 'mueve'; }
    if (f.want === 'firma') { const k = DIRS.indexOf(d); if (k < 0) return null; if (k !== f.seq[f.k]) { f.k = 0; f.val = Math.max(.4, f.val - .2); this.lock = .3; return false; } if (++f.k < f.seq.length) return 'mueve'; this.end(this.at, f, true); return true; }
    if (f.want === 'foto') { if (d !== 'ok') return null; if (Math.abs(f.x - f.goal) <= f.half) { this.end(this.at, f, true); return true; } f.val = Math.max(.4, f.val - .25); f.x = 0; this.lock = .35; return false; }
    if (i < 0) return null; const right = i === f.good; if (!right) f.val = .15; this.end(this.at, f, true); return right;
  }
  get q() { return clamp(this.pts / this.par); }
}

// ---------- exhibición ----------
/** Exhibición: el gatillo lleva las vueltas (`rpm`, de 0 a 1) y la grada pide una zona que va cambiando (`goal`). Muy arriba el motor se calienta y, si llega al tope, se corta. De vez en cuando piden un petardazo (`cue`). */
export class Show {
  constructor(job) { const lv = job.lv; this.r = seq(job.seed); this.max = [28, 30, 32, 34][lv]; this.half = [.105, .09, .077, .067][lv]; this.pace = [4.2, 3.5, 2.9, 2.4][lv]; this.win = [1.15, .95, .8, .68][lv]; this.t = 0; this.ready = 1.5; this.rpm = .12; this.goal = this.to = .45; this.turn = 3; this.heat = 0; this.cut = 0; this.hype = .35; this.in = 0; this.cue = 0; this.nextCue = 5; this.asked = 0; this.hits = 0; this.flash = 0; this.done = false; }
  get on() { return this.cut <= 0 && Math.abs(this.rpm - this.goal) <= this.half; }
  step(dt, hand) {
    if (this.done) return; const gas = this.cut > 0 ? 0 : clamp(hand?.throttle || 0); this.rpm = clamp(this.rpm + (.1 + gas * .9 - this.rpm) * Math.min(1, dt * (gas > this.rpm ? 3.4 : 2.6))); if (this.flash > 0) this.flash -= dt; if (this.ready > 0) { this.ready -= dt; return; }
    this.t += dt; if ((this.turn -= dt) <= 0) { const was = this.to; this.to = .3 + this.r() * .58; if (Math.abs(this.to - was) < .16) this.to = was > .58 ? was - .24 : was + .24; this.turn = this.pace * (.8 + this.r() * .5); } this.goal += (this.to - this.goal) * Math.min(1, dt * 2.4);
    if (this.cut > 0) this.cut -= dt; this.heat = clamp(this.heat + dt * (this.rpm > .8 ? .26 : this.rpm > .62 ? .03 : -.16)); if (this.heat >= 1 && this.cut <= 0) { this.cut = 2.4; this.heat = .55; this.hype = Math.max(0, this.hype - .25); }
    if (this.on) this.in += dt; this.hype = clamp(this.hype + dt * (this.on ? .13 : -.11));
    if (this.cue > 0) { if ((this.cue -= dt) <= 0) this.hype = Math.max(0, this.hype - .08); } else if ((this.nextCue -= dt) <= 0 && this.t < this.max - 2) { this.cue = this.win; this.asked++; this.nextCue = 3.6 + this.r() * 2.6; }
    if (this.t >= this.max) this.done = true;
  }
  /** Petardazo: solo gusta cuando lo piden. */
  press() { if (this.done || this.ready > 0 || this.cut > 0) return null; if (this.cue > 0) { this.cue = 0; this.hits++; this.flash = .35; this.hype = clamp(this.hype + .12); return true; } this.hype = Math.max(0, this.hype - .06); this.heat = clamp(this.heat + .08); return false; }
  get part() { return this.t ? this.in / this.t : 0; }
  get q() { return clamp(.75 * clamp((this.in / this.max - .15) / .67) + .25 * (this.asked ? this.hits / this.asked : 0)); }
}
export const playAct = job => new ({ firmas: Fans, exhibe: Show, trompos: Spin, anuncio: Clap })[job.k](job);
