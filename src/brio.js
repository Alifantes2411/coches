// El brío de los trabajos del taller: qué suena, cuánto tiembla la cámara, qué chispas saltan y cómo va la racha, según lo que pasa en cada juego. Solo mira: nunca toca el juego, así que ni la nota ni lo que se cobra dependen de esto. Los sonidos están en sonido-taller.js y lo pinta ui-brio.js.
import { clamp } from './oficio.js';
const semi = n => 2 ** (n / 12), NOTAS = [0, 4, 7, 12], RACHAS = [3, 5, 8, 12, 16, 20, 25, 30];
/** Desde cuántos segundos antes del final late el reloj. */
export const APURO = 8;
/** Cómo suena cada cosa que se mira al buscar una avería, por lo que pone en el botón. Nunca dice si ahí está el fallo. */
export const MIRAR = [[/claxon|bocina/i, 'bocina'], [/llave|motor en marcha|acelerar en parado/i, 'llave'], [/medir|ordenador|fallos|faros|fusibles|ventilador|batería/i, 'bip'], [/mover|palanca|tocar|empujar|bombear|cambiar|subirlo/i, 'clonc']];
/** Lo que le queda al reloj que aprieta en cada juego, en segundos. */
export const queda = (G, k) => G.done || G.ready > 0 ? Infinity : k === 'montar' ? G.phase === 'montar' ? G.left : Infinity : k === 'mostrador' ? G.wait > 0 ? Infinity : G.left / G.limit * APURO * 1.6 : k === 'cables' && G.ok || k === 'soldar' || !(G.max > 0) ? Infinity : G.max - G.t;
/** Un vigilante por oficio. `m`: lo que recuerda del fotograma anterior (vacío la primera vez); `b`: el brío. */
export const OJOS = {
  par(G, m, b) {
    const c = Math.floor(G.x * 24); if (G.wait <= 0 && !G.done) { if (c > (m.c ?? 99)) b.suena('carraca', .3 + .4 * G.x, .8 + .8 * G.x); b.tiembla(G.x * .10); } m.c = c;
    if (G.i > (m.i ?? 0)) { const e = G.L[G.i - 1]; if (e.q >= 1) { b.suena('clavada'); b.golpe(.5); b.chispas('.fino', 30, 'oro'); b.luz(.22, 'oro'); b.bien(); } else if (e.q > .7) { b.suena('apretada'); b.golpe(.32); b.chispas('.fino', 12); b.bien(); } else if (e.got >= 1) { b.suena('crac'); b.golpe(.95); b.chispas('.fino', 26, 'roja'); b.grito('¡Crac!', false); b.fallo(); } else { b.suena('floja'); b.golpe(.4); b.fallo(); } } m.i = G.i;
  },
  rueda(G, m, b) {
    if (m.ph !== undefined) {
      if (G.miss > m.miss) { b.suena('resbala'); b.golpe(.6); b.chispas(['.tuerca', Math.max(0, m.want)], 16, 'roja'); b.fallo(); }
      else if (m.ph === 'rueda' && G.phase === 'apretar') { b.suena('rueda'); b.golpe(.65); b.chispas('.buje', 14, 'polvo'); }
      else if (G.k !== m.k || G.phase !== m.ph || G.w !== m.w) { const pone = m.ph === 'apretar'; b.suena('pistola', 1, pone ? 1.12 : .9); b.golpe(.3); b.chispas(['.tuerca', Math.max(0, m.want)], pone ? 18 : 10, pone ? 'oro' : ''); b.bien(); if (G.w > m.w) { b.suena('gato'); b.golpe(.55); b.grito(G.w < G.wheels ? '¡Otra rueda!' : '¡Abajo el coche!', true); } }
    } m.ph = G.phase; m.k = G.k; m.w = G.w; m.miss = G.miss; m.want = G.want;
  },
  averia(G, m, b) {
    G.T.forEach((t, i) => { if (t.seen && m.seen && !m.seen[i]) { b.suena('mira'); b.suena((MIRAR.find(q => q[0].test(t.name)) || [0, 'mira'])[1], .8); b.golpe(.16); } }); m.seen = G.T.map(t => t.seen);
    if (G.pick >= 0 && m.pick < 0) { if (G.right) { b.suena('arranque'); b.golpe(.45); b.bien(); } else { b.suena('vapor'); b.golpe(.85); b.fallo(); } } m.pick = G.pick;
  },
  soldar(G, m, b, dt) {
    if (G.ready > 0 || G.done) return; const on = G.on; b.fondo('arco', on === 1 ? .75 : on ? .9 : 1, on === 1 ? 1 : on ? .84 : .6); b.tiembla(on === 1 ? .10 : on ? .22 : .6); b.luz(.05 + .05 * Math.abs(Math.sin(G.t * 23) * Math.sin(G.t * 37)), on ? 'arco' : 'roja');
    m.s = (m.s || 0) + dt; while (m.s > .045) { m.s -= .045; b.chispas('.halo', on === 1 ? 4 : 7, on ? 'arco' : 'roja'); }
    if (!on && m.on) { b.suena('chispazo'); b.golpe(.4); b.fallo(); m.b = 0; } m.on = on; m.b = on === 1 ? (m.b || 0) + dt : m.b || 0; if (m.b > 2) { m.b = 0; b.bien(); }
  },
  reglar(G, m, b, dt) { // todo sale de la aguja, que es lo que ve el jugador: lo que de verdad falta no se oye antes de tiempo
    const x = G.x, mal = 1 - x; b.motor(.16 + .20 * x + Math.sin(G.t * 31) * Math.sin(G.t * 12.7) * mal * .16, .25 + .2 * x, false); b.tiembla(mal * .55); if (m.V && G.V.some((v, i) => v !== m.V[i])) b.suena('tornillo', .8, .9 + .05 * G.V[G.i]); m.V = [...G.V];
    m.p = (m.p ?? .5) - dt; if (m.p <= 0) { m.p = .28 + x * 1.1; if (x < .72) { b.suena('petardeo', .3 + .5 * mal, .85 + .3 * ((G.t * 7.7) % 1)); b.golpe(.10 + .22 * mal); b.chispas('.aguja circle', 4, 'polvo'); } } if (x > .95 && !(m.x > .95)) { b.luz(.14, 'oro'); b.chispas('.aguja circle', 14, 'oro'); } m.x = x;
    if (G.done && G.ok) { if (G.off < 2) { b.suena('arranque', .9); b.bien(); } else { b.suena('petardeo'); b.golpe(.5); b.fallo(); } }
  },
  montar(G, m, b) {
    if (G.lit >= 0 && G.lit !== m.lit) { b.suena('nota', .9, semi(NOTAS[G.lit])); b.chispas(['.caja', G.lit], 5, 'oro'); } m.lit = G.lit; if (m.cur !== G.cur) { m.cur = G.cur; m.at = 0; m.miss = 0; m.ph = ''; }
    if (G.at > m.at) { const d = G.way[G.at - 1]; b.suena('encaja', .9); b.suena('nota', .7, semi(NOTAS[d])); b.golpe(.2); b.chispas(['.caja', d], 9); b.bien(); } m.at = G.at; if (G.cur.miss > m.miss) { b.suena('cae'); b.golpe(.5); b.fallo(); } m.miss = G.cur.miss;
    if (G.phase === 'listo' && m.ph !== 'listo') { if (G.cur.q) { b.suena('motorlisto'); b.golpe(.4); b.chispas('.cruz', 34, 'oro'); b.luz(.2, 'oro'); } else { b.suena('derrumbe'); b.golpe(1); b.chispas('.cruz', 30, 'polvo'); b.grito('¡Cataplum!', false); b.fallo(); } } m.ph = G.phase;
  },
  bollos(G, m, b, dt) {
    const z = G.aqui; b.fondo('chapa', G.sube > 0 ? .35 + .65 * G.sube : G.p > .1 ? G.p * .35 : 0, 1 + G.sube * .45); b.tiembla(G.sube * (z === 'hondo' ? .22 : .5)); if (G.golpes > (m.g ?? 0)) { const bulto = m.z > .06; b.suena('martillo', 1, bulto ? 1 : .84); b.golpe(bulto ? .45 : .6); b.chispas('.palanca', bulto ? 12 : 8, bulto ? 'oro' : 'roja'); if (bulto) b.bien(); else b.fallo(); } m.g = G.golpes; m.z = G.z(G.x, G.y);
    if (m.v !== G.v) { m.v = G.v; const q = Math.floor(G.liso * 8); if (q > (m.q ?? q)) { b.suena('plop', .9, .8 + q * .07); b.golpe(.3); b.chispas('.palanca', 14, 'oro'); b.bien(); } m.q = Math.max(m.q ?? q, q); }
    m.c = Math.max(0, (m.c || 0) - dt); if (G.sube > .1 && z !== 'hondo' && !m.c) { m.c = .3; b.suena('cruje', .9, .9 + G.sube * .3); b.golpe(.24); b.racha = 0; }
  },
  mostrador(G, m, b) {
    if (!(G.ready > 0) && (m.ready || G.i > m.i)) b.suena('campanilla', .8); m.ready = G.ready > 0; m.i = G.i; const n = G.i + (G.wait > 0 ? 1 : 0); if (n > (m.n ?? 0) && G.wait > 0) { const e = G.L[G.i], p = ['.puertas button', e.k]; if (e.q) { b.suena('sello'); b.golpe(.28); b.chispas(p, 14, 'oro'); b.bien(); } else { b.suena('claxon'); b.golpe(.65); b.grito(e.got < 0 ? '¡Se ha ido!' : '¡A esa puerta no!', false); b.fallo(); } } m.n = n;
  },
  cables(G, m, b) {
    const n = G.live.size; b.fondo('zumbido', .2 + .8 * n / G.M.length, 1 + .5 * n / G.M.length); if (G.moves > (m.mv ?? 0)) { const d = n - m.n; b.suena('giro'); if (G.ok) { b.suena('luz'); b.golpe(.5); b.luz(.3, 'oro'); b.chispas('.faro', 40, 'oro'); b.bien(); } else if (d > 0) { b.suena('chispazo', Math.min(1, .35 + d * .12), 1 + d * .05); b.golpe(.12 + Math.min(.3, d * .05)); b.chispas('.tablero .on', 8 + d * 2, 'arco'); b.bien(); } else if (d < 0 && m.n > 3) { b.suena('apagon', .7); b.golpe(.35); b.fallo(); } } m.mv = G.moves; m.n = n;
  },
  pintar(G, m, b, dt) {
    const va = G.wait <= 0 && !G.done; b.fondo('spray', G.flow, .75 + G.flow * .5); b.tiembla(G.flow * .07); m.s = (m.s || 0) + dt * G.flow; while (m.s > .05) { m.s -= .05; b.chispas('.pistola', 2, 'pintura'); } m.c = Math.max(0, (m.c || 0) - dt); const gota = G.cur.C.reduce((n, v, i) => n + (v > 1.45 && !G.cur.gap[i]), 0); if (gota > (m.g || 0) && !m.c) { m.c = .6; b.suena('salpica', .8, .7); b.golpe(.36); b.fallo(); m.b = 0; } m.g = gota; /* ya chorrea */ if (va && G.cur.gap[G.col] && G.flow > .3 && !m.c) { m.c = .35; b.suena('salpica'); b.golpe(.36); b.fallo(); m.b = 0; }
    m.b = va && !G.cur.gap[G.col] && Math.abs(G.flow - Math.min(1, G.want)) <= .44 * G.tol ? (m.b || 0) + dt : 0; if (m.b > 1) { m.b = 0; b.bien(); } // un segundo seguido con la capa justa
    const fin = G.u >= 1; if (fin && m.u === false) { const L = G.grade(G.cur), q = L.reduce((n, v) => n + v, 0) / L.length; b.suena('pasada'); b.golpe(.3); if (q > .75) { b.bien(); b.grito('¡Pasada limpia!', true); } else b.fallo(); } m.u = fin;
  },
  grua(G, m, b, dt) {
    const baja = G.y > (m.y ?? 0) && G.wait <= 0; if (G.ready <= 0 && !G.done && G.wait <= 0) { b.fondo('grua', Math.min(1, Math.abs(G.v) * .7 + (baja ? .6 : 0)), baja ? 1.25 : .8 + Math.abs(G.v) * .4); b.tiembla(baja ? .16 : Math.abs(G.v) * .08); if (Math.sign(G.th) !== m.s && Math.abs(G.w) > .5) b.suena('cadena', Math.min(1, Math.abs(G.w) * .5), .9 + Math.abs(G.w) * .1); } m.s = Math.sign(G.th); m.y = G.y;
    if (G.L.length > (m.n ?? 0)) { const q = G.L.at(-1).q; if (q > .9) { b.suena('posa'); b.golpe(.55); b.chispas('.bloque', 26, 'oro'); b.grito('¡Clavado!', true); b.bien(); } else { b.suena(q > .5 ? 'golpazo' : 'derrumbe'); b.golpe(q > .5 ? .8 : 1); b.chispas('.bloque', 34, q > .5 ? 'polvo' : 'roja'); b.fallo(); } } m.n = G.L.length;
  },
};
/** Ruido suave de −1 a 1, siempre el mismo para el mismo momento. */
const onda = (t, a) => Math.sin(t * 61 + a) * .6 + Math.sin(t * 97 + a * 2.7) * .4;
export class Brio {
  /** `son`: {uno, fondo} del taller; `motor(r, gas, pop)`, opcional: un motor de verdad; `azar`: de 0 a 1. */
  constructor(k, son, motor = null, azar = Math.random) { this.k = k; this.son = son; this.echa = motor; this.azar = azar; this.m = {}; this.t = 0; this.trauma = 0; this.fino = 0; this.racha = this.mejor = 0; this.apuro = 0; this.late = 0; this.lat = 0; this.brillo = 0; this.color = ''; this.salta = []; this.gritos = []; this.ambiente = 2.5; this.ya = false; }
  suena(k, vol, tono) { this.son?.uno(k, vol, tono); }
  fondo(k, nivel, tono) { this.son?.fondo(k, nivel, tono); }
  motor(r, gas, pop) { this.echa?.(r, gas, pop); }
  /** Un golpe de cámara, de 0 a 1. Se suman hasta 1 y se van en menos de un segundo. */
  golpe(v) { this.trauma = Math.min(1, this.trauma + v); }
  /** Un temblor que dura mientras se pida. */
  tiembla(v) { this.fino = Math.max(this.fino, v); }
  /** Chispas que saltan de algo: su selector, o [selector, cuál]. Tipos: '', oro, roja, arco, polvo y pintura. */
  chispas(de, n, tipo = '') { if (this.salta.length < 12) this.salta.push([de, n, tipo]); }
  luz(v, color = 'oro') { if (v >= this.brillo) { this.brillo = v; this.color = color; } }
  grito(texto, bien) { this.gritos.push([texto, bien]); }
  bien() { this.racha++; this.mejor = Math.max(this.mejor, this.racha); if (RACHAS.includes(this.racha)) { this.suena('rachon', .8, semi(Math.min(7, this.racha / 3))); this.grito(`¡Racha de ${this.racha}!`, true); this.golpe(.2); this.luz(.2, 'oro'); } else if (this.racha > 1) this.suena('racha', .6, semi(Math.min(14, this.racha))); }
  fallo() { this.racha = 0; this.luz(.24, 'roja'); }
  /** Un fotograma: mira el juego y deja dicho qué se pinta. Hay que llamarlo después de `G.step`. */
  mira(G, dt) {
    if (!this.ya) { this.ya = true; this.suena('empieza', .8); this.golpe(.25); } this.pasa(dt); OJOS[this.k]?.(G, this.m, this, dt);
    const s = queda(G, this.k); this.apuro = s < APURO ? clamp(1 - s / APURO, .05, 1) : 0; if (this.apuro && (this.late -= dt) <= 0) { this.late = .95 - .6 * this.apuro; this.lat = 1; this.suena('latido', .45 + .55 * this.apuro, 1 + .25 * this.apuro); this.golpe(.05 + .1 * this.apuro); } if (!this.apuro) this.late = 0;
    if ((this.ambiente -= dt) <= 0) { this.ambiente = 3 + this.azar() * 5; this.suena('lejos', .5 + this.azar() * .5, .7 + this.azar() * .7); }
  }
  /** Lo que se va apagando solo. */
  pasa(dt) { this.t += dt; this.trauma = Math.max(0, this.trauma - dt * 1.5); this.fino = 0; this.brillo = Math.max(0, this.brillo - dt * .9); this.lat = Math.max(0, this.lat - dt * 3.2); }
  /** Cómo ha quedado el trabajo: el golpe del sello final. */
  acaba(q) { this.apuro = this.lat = 0; this.trauma = 0; this.suena(q >= .9 ? 'perfecto' : q >= .7 ? 'bueno' : q >= .45 ? 'pasable' : 'desastre'); this.golpe(q >= .9 ? .7 : q >= .45 ? .5 : .95); if (q >= .7) { this.chispas('.fin .nota', q >= .9 ? 90 : 40, 'oro'); this.luz(.2, 'oro'); } else this.chispas('.fin .nota', 24, 'polvo'); }
  /** Por dónde anda la cámara, en píxeles y grados, con la fuerza `f` (0 la deja quieta). */
  camara(f = 1) { const a = this.trauma ** 1.7 * 30 + this.fino * 4, t = this.t; return a * f < .05 ? [0, 0, 0, 1] : [onda(t, 1) * a * f, onda(t, 4) * a * f * .8, onda(t * .8, 9) * a * f * .05, 1 + this.trauma ** 2 * .012 * f]; }
  /** Lo que nota el mando: [grave, aguda]. */
  get mando() { return [Math.min(1, this.trauma * 1.1), Math.min(1, this.trauma * .6 + this.fino * .5)]; }
}
