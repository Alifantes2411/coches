// Volante y pedales por USB (Gamepad API): qué aparato es, dónde está cada cosa y cuánto se pisa. No toca la física: da lo mismo que un mando, así que a los rivales no les cambia nada.
// Cada marca pone el volante, los pedales y los botones en un sitio distinto, y el navegador no dice cuál es cuál. Por eso no se adivina: se pregunta una vez, girando y pisando, y se guarda.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/** Lo que se puede poner en el volante: [clave, nombre, qué se pide, grupo]. Dentro de un grupo, un botón solo hace una cosa: 'c', al conducir; 'm', en los menús; 'cm', en los dos. */
export const BOTONES = [['ok', 'Aceptar en los menús', 'Pulsa el botón que quieras para aceptar en los menús', 'm'], ['back', 'Volver, y hablar con tu compañero', 'Pulsa el botón para volver atrás en los menús. En carrera sirve para hablar con tu compañero de escudería', 'cm'], ['up', 'Menú arriba', 'Pulsa arriba en la cruceta, o el botón que quieras', 'm'], ['down', 'Menú abajo', 'Pulsa abajo', 'm'], ['left', 'Menú izquierda', 'Pulsa izquierda', 'm'], ['right', 'Menú derecha', 'Pulsa derecha', 'm'],
  ['pausa', 'Pausa', 'Pulsa el botón para la pausa', 'cm'], ['mano', 'Freno de mano', 'Pulsa un botón, o tira de tu palanca de freno de mano y suéltala', 'c'], ['cam', 'Cambiar de cámara', 'Pulsa el botón para cambiar de cámara', 'c'], ['mirar', 'Mirar atrás', 'Pulsa el botón para mirar atrás', 'c'], ['prev', 'Boxes: abrir y bajar', 'Pulsa la leva izquierda, o el botón que quieras para abrir los boxes', 'cm'], ['next', 'Boxes: cambiar', 'Pulsa la leva derecha, o el botón que quieras para cambiar en los boxes', 'cm']];
export const EJES = [['dir', 'Volante'], ['gas', 'Acelerador'], ['freno', 'Freno']];
const GRUPO = Object.fromEntries(BOTONES.map(b => [b[0], b[3]])), NOMBRE = Object.fromEntries([...EJES, ...BOTONES].map(b => [b[0], b[1]]));
/** Ajustes finos: [clave, nombre, mínimo, máximo, paso, de fábrica, nota]. */
export const FINOS = [['giro', 'Sensibilidad del volante', .5, 2, .1, 1, 'Más alta, hace falta girar menos.'], ['centro', 'Suavidad cerca del centro', 0, 1, .1, .2, 'Más alta, el volante responde menos en las rectas y lo mismo al fondo.'], ['zona', 'Holgura del centro', 0, .1, .01, .01, 'Lo que se puede mover el volante sin que el coche gire. Súbela si se va solo hacia un lado.'], ['pie', 'Fuerza del freno', .5, 1.5, .1, 1, 'Más alta, frena a fondo pisando menos.']];
export const FABRICA = Object.fromEntries(FINOS.map(f => [f[0], f[5]]));

// ---------- qué aparato es ----------
const LOGI = ['c294', 'c295', 'c298', 'c299', 'c29a', 'c29b', 'c24f', 'c260', 'c261', 'c262', 'c266', 'c267', 'c268', 'c26d', 'c26e', 'c272'], MARCAS = ['0eb7', '346e', '30b7', '2433', '3670']; // Fanatec, Moza, Heusinkveld, Asetek y Simagic solo hacen volantes, pedales y palancas
const DATOS = /vendor:\s*([0-9a-f]{4})\s+product:\s*([0-9a-f]{4})|^([0-9a-f]{4})-([0-9a-f]{4})-/i, PALABRAS = /wheel|pedal|shifter|hand ?brake|steering|volante|simucube|moza|fanatec|simagic|cammus|heusinkveld|driving force|\bg2[579]\b|\bg92[03]\b/i;
/** ¿Es un volante, unos pedales o una palanca? Por la marca y el modelo, o por el nombre. */
export function esVolante(p) { const id = p?.id || '', m = DATOS.exec(id), v = (m?.[1] || m?.[3] || '').toLowerCase(), q = (m?.[2] || m?.[4] || '').toLowerCase(); return MARCAS.includes(v) || v === '046d' && LOGI.includes(q) || v === '044f' && /^b6[5-9]/.test(q) || PALABRAS.test(id); }
/** El nombre sin los números de fábrica. */
export const nombreDe = id => (id || '').replace(/\s*\((?:standard gamepad\s*)?vendor:.*$/i, '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').replace(/[<>&"]/g, '').trim().slice(0, 48) || 'Aparato USB';

// ---------- dónde está cada cosa: { d: aparato, n: cuál si hay dos iguales, y b: botón | a: eje con de y a | h: dirección de la cruceta, en el eje a } ----------
const num = (v, m = 2) => Number.isFinite(v) && Math.abs(v) <= m, ent = (v, m) => Number.isInteger(v) && v >= 0 && v < m;
function sitio(q) {
  if (!q || typeof q.d !== 'string' || !q.d || q.d.length > 200) return null; const r = { d: q.d, n: ent(q.n, 8) ? q.n : 0 };
  if (ent(q.b, 64)) return { ...r, b: q.b }; if (!ent(q.a, 32)) return null; if (ent(q.h, 8)) return { ...r, a: q.a, h: q.h };
  return num(q.de) && num(q.al) && Math.abs(q.al - q.de) >= .05 ? { ...r, a: q.a, de: q.de, al: q.al } : null;
}
/** Lo guardado, limpio; nada si falta el volante o un pedal. Una partida de antes no lo trae y se abre igual. */
export function cleanVolante(o) {
  const s = o?.s, d = sitio(s?.dir && { ...s.dir, de: 0, al: 1 }), gas = sitio(s?.gas), freno = sitio(s?.freno); if (!d || d.b !== undefined || !gas || !freno) return null;
  const { iz, ce, de } = s.dir; if (![iz, ce, de].every(v => num(v)) || Math.abs(iz - ce) < .05 || Math.abs(de - ce) < .05 || (iz < ce) === (de < ce)) return null;
  const r = { on: o.on !== false, s: { dir: { d: d.d, n: d.n, a: d.a, iz, ce, de }, gas, freno } }; for (const [k] of BOTONES) { const q = sitio(s[k]); if (q) r.s[k] = q; }
  for (const [k, , a, b, , f] of FINOS) r[k] = Number.isFinite(o[k]) ? clamp(o[k], a, b) : f; return r;
}
const mismo = (a, b) => a.d === b.d && a.n === b.n && a.b === b.b && a.a === b.a && a.h === b.h && (a.de === undefined || (a.al > a.de) === (b.al > b.de));
/** Qué es, en palabras: «Botón 5», «Cruceta arriba». */
export const dice = q => !q ? 'Sin poner' : q.b !== undefined ? `Botón ${q.b + 1}` : q.h !== undefined ? `Cruceta ${['arriba', 'arriba a la derecha', 'a la derecha', 'abajo a la derecha', 'abajo', 'abajo a la izquierda', 'a la izquierda', 'arriba a la izquierda'][q.h]}` : `Eje ${q.a + 1}`;

export class Volante {
  constructor() { this.P = null; this.L = []; this.vivos = new Map(); this.antes = {}; this.ajustando = false; this.visto = false; this.cayo = false; this.dir = { up: false, down: false, left: false, right: false }; }
  set(P) { this.P = cleanVolante(P); this.visto = this.cayo = false; this.antes = {}; return this.P; }
  get on() { return !!this.P?.on; }
  /** Los aparatos de este fotograma. `n`: cuál es entre los que se llaman igual. */
  mira(L) {
    const C = {}; this.L = []; for (const p of L || []) { if (!p || !p.connected) continue; const n = C[p.id] = (C[p.id] ?? -1) + 1, k = n + '|' + p.id; let v = this.vivos.get(k); if (!v || v.i !== p.index) this.vivos.set(k, v = { i: p.index, e: [] }); for (let a = 0; a < p.axes.length; a++) if (p.axes[a] !== 0) v.e[a] = true; this.L.push({ p, n, vivo: v.e }); }
    for (const k of this.vivos.keys()) if (!this.L.some(q => q.n + '|' + q.p.id === k)) this.vivos.delete(k);
  }
  busca(q) { return this.L.find(o => o.p.id === q.d && o.n === q.n); }
  /** Los que no son un mando: un volante sin ajustar se leería como un mando raro, con el gas a medio pisar. */
  suyo(p) { return p.mapping !== 'standard' && esVolante(p) || this.on && Object.values(this.P.s).some(q => q.d === p.id); }
  /** Un volante enchufado que todavía no se ha ajustado. */
  get nuevo() { return this.L.find(o => esVolante(o.p) && !(this.P && Object.values(this.P.s).some(q => q.d === o.p.id)))?.p || null; }
  /** Cuánto se pisa o se pulsa algo, de 0 a 1. Hasta que el aparato manda su primer dato, el navegador da un 0 que no es verdad: sería medio pedal. */
  val(q) {
    const o = q && this.busca(q); if (!o) return 0; if (q.b !== undefined) { const b = o.p.buttons[q.b]; return b ? b.value || (b.pressed ? 1 : 0) : 0; }
    if (!o.vivo[q.a]) return 0; const v = o.p.axes[q.a]; if (!Number.isFinite(v)) return 0; if (q.h !== undefined) { if (Math.abs(v) > 1.1) return 0; const c = Math.abs(Math.round((v + 1) * 3.5) - q.h); return Math.min(c, 8 - c) <= 1 ? 1 : 0; }
    return clamp(((v - q.de) / (q.al - q.de) - .04) / .92, 0, 1);
  }
  /** El volante, de -1 (izquierda) a 1. */
  gira() {
    const P = this.P, q = P.s.dir, o = this.busca(q); if (!o || !o.vivo[q.a]) return 0; const v = o.p.axes[q.a]; if (!Number.isFinite(v)) return 0; const x = v - q.ce, izq = (x < 0) === (q.iz < q.ce); let k = Math.abs(x / ((izq ? q.iz : q.de) - q.ce)) * P.giro;
    k = clamp((k - P.zona) / (1 - P.zona), 0, 1); k = k * (1 - P.centro) + k * k * P.centro; return izq ? -k : k;
  }
  /** Lo de este fotograma, o nada si no hay volante ajustado y enchufado. `ev`: lo que se acaba de pulsar. */
  lee() {
    if (!this.on || this.ajustando) { for (const k in this.dir) this.dir[k] = false; return null; } const P = this.P, s = P.s, falta = EJES.some(([k]) => !this.busca(s[k])); if (falta && this.visto) { this.cayo = true; this.visto = false; } if (!falta) this.visto = true;
    if (!this.busca(s.dir) && !this.busca(s.gas) && !this.busca(s.freno)) { for (const k in this.dir) this.dir[k] = false; return null; }
    const now = {}, ev = {}; for (const [k] of BOTONES) { now[k] = this.val(s[k]) > .5; if (now[k] && this.antes[k] === false) ev[k] = true; } this.antes = now; for (const k in this.dir) this.dir[k] = now[k]; // lo que ya estaba pulsado al enchufarlo no cuenta
    return { st: this.gira(), thr: this.val(s.gas), brk: clamp(this.val(s.freno) * P.pie, 0, 1), now, ev, boton: s.mano?.b !== undefined };
  }
}

// ---------- el ajuste guiado ----------
const QUIETO = .7, MINIMO = .1, PEDAL = .3; // s quieto para darlo por bueno, y lo que hay que mover como poco
const PASOS = { izq: ['Gira el volante a la izquierda', 'Hasta donde quieras que el coche gire del todo. Con un cuarto de vuelta basta. Déjalo quieto ahí un momento.'], der: ['Ahora, a la derecha', 'Lo mismo hacia el otro lado, y déjalo quieto.'], cen: ['Ponlo recto', 'Vuelve al centro y no lo muevas.'], gas: ['Pisa el acelerador a fondo y suéltalo', 'Hasta el final, y levanta el pie del todo.'], freno: ['Pisa el freno a fondo y suéltalo', 'Con la fuerza que harías en una frenada fuerte, y levanta el pie del todo.'] };
export class Ajuste {
  /** `V`: el volante. `que`: nada para ajustarlo todo, o una sola cosa ('dir', 'gas', 'mano'…). */
  constructor(V, que = null) { this.V = V; this.que = que; this.s = que ? { ...V.P?.s } : {}; this.L = !que ? ['izq', 'der', 'cen', 'gas', 'freno', ...BOTONES.map(b => b[0])] : que === 'dir' ? ['izq', 'der', 'cen'] : [que]; this.i = -1; this.fin = false; this.k = 0; this.nota = ''; V.ajustando = true; this.sigue(); }
  get paso() { return this.L[this.i]; }
  get texto() { const p = this.paso; return PASOS[p] || [NOMBRE[p], BOTONES.find(b => b[0] === p)?.[2] + '.']; }
  /** Volante y pedales puestos: ya se puede jugar. */
  get vale() { return !!(this.s.dir && this.s.gas && this.s.freno); }
  get saltable() { return !this.que && !!GRUPO[this.paso]; }
  sigue() { this.i++; this.k = 0; this.M = new Map(); if (this.i >= this.L.length) return this.acaba(); for (const o of this.aparatos) this.memo(o); /* lo que ya está pulsado al empezar el paso */ }
  acaba() { this.fin = true; this.V.ajustando = false; this.V.antes = {}; }
  salta() { if (this.saltable) { this.nota = ''; this.sigue(); } }
  /** Lo que se guarda: lo nuevo, con los ajustes finos que hubiera. */
  get perfil() { const P = this.V.P; return cleanVolante({ ...FABRICA, ...(P || {}), on: true, s: this.s }); }
  /** Memoria de cada eje y botón desde que empezó el paso. */
  memo(o) { const k = o.n + '|' + o.p.id; let m = this.M.get(k); if (!m) this.M.set(k, m = { e: [], b: o.p.buttons.map(b => b.pressed || b.value > .5), g: [] }); return m; }
  /** Dónde se busca: si hay un mando corriente además del volante, no cuenta. */
  get aparatos() { const L = this.V.L, W = L.filter(o => o.p.mapping !== 'standard' || esVolante(o.p)); return W.length ? W : L; }
  tick(dt) {
    if (this.fin) return; const p = this.paso, AP = this.aparatos, C = []; // C: los ejes que han hablado, con de dónde salieron, hasta dónde han llegado y cuánto llevan quietos
    for (const o of AP) { const m = this.memo(o); for (let a = 0; a < o.p.axes.length; a++) { const v = o.p.axes[a]; if (!o.vivo[a] || !Number.isFinite(v)) continue; const e = m.e[a] ||= { o, a, v0: v, min: v, max: v, ref: v, t: 0 }; e.v = v; e.min = Math.min(e.min, v); e.max = Math.max(e.max, v); if (Math.abs(v - e.ref) > .012) { e.ref = v; e.t = 0; } else e.t += dt; C.push(e); } }
    const id = e => ({ d: e.o.p.id, n: e.o.n }), cruceta = e => e.max > 1.1 || e.min < -1.1, es = (e, q) => q && q.d === e.o.p.id && q.n === e.o.n && q.a === e.a;
    if (p === 'izq') { const e = C.filter(e => !cruceta(e)).sort((a, b) => Math.abs(b.v - b.v0) - Math.abs(a.v - a.v0))[0], d = e ? Math.abs(e.v - e.v0) : 0; this.k = d >= MINIMO ? clamp(e.t / QUIETO, 0, 1) : 0; if (this.k >= 1) { this.D = { ...id(e), a: e.a, iz: e.v, ce: e.v0 }; this.sigue(); } return; }
    if (p === 'der' || p === 'cen') {
      const D = this.D, e = C.find(e => es(e, D)); if (!e) { this.k = 0; return; } const x = e.v - D.ce, otro = (x < 0) !== (D.iz < D.ce);
      if (p === 'der') { this.k = otro && Math.abs(x) >= MINIMO ? clamp(e.t / QUIETO, 0, 1) : 0; if (this.k >= 1) { D.de = e.v; this.sigue(); } return; }
      const a = Math.min(D.iz, D.de), b = Math.max(D.iz, D.de), r = (e.v - a) / (b - a); this.k = r > .3 && r < .7 ? clamp(e.t / QUIETO, 0, 1) : 0; if (this.k >= 1) { D.ce = e.v; this.s.dir = D; this.sigue(); } return;
    }
    if (p === 'gas' || p === 'freno') {
      const otro = this.s[p === 'gas' ? 'freno' : 'gas']; let mejor = null, f = 0; for (const e of C) { if (cruceta(e) || es(e, this.s.dir)) continue; const al = e.max - e.v > e.v - e.min ? e.max : e.min, r = Math.abs(al - e.v); if (r >= PEDAL && Math.abs(al - e.v0) < r * .25) { /* sigue pisado, o ya lo estaba al empezar */ if (e.t > 1.5) this.nota = 'Levanta el pie del todo.'; if (e.t > 4) { e.v0 = e.min = e.max = e.v; this.nota = ''; } continue; } if (es(e, otro) && (al > e.v) === (otro.al > otro.de)) continue; /* un solo eje para los dos: cada pedal, hacia un lado */ if (r > f) { f = r; mejor = { e, al }; } }
      if (mejor && f >= PEDAL) { this.k = clamp(mejor.e.t / QUIETO, 0, 1); if (this.k >= 1) { this.s[p] = { ...id(mejor.e), a: mejor.e.a, de: mejor.e.v, al: mejor.al }; this.nota = ''; this.sigue(); } return; } this.k = 0;
      for (const o of AP) if (o.p.mapping === 'standard') for (const b of [6, 7]) { const q = o.p.buttons[b], v = q ? q.value || +q.pressed : 0, m = this.memo(o); m.g[b] = Math.max(m.g[b] || 0, v); if (m.g[b] > .8 && v < .1 && !(otro && otro.d === o.p.id && otro.n === o.n && otro.b === b)) { this.s[p] = { d: o.p.id, n: o.n, b }; return this.sigue(); } } // volantes que se hacen pasar por un mando de Xbox: los pedales son sus gatillos
      return;
    }
    // botones: el primero que se pulse de nuevo; lo que ya venía apretado (una marcha metida) no cuenta
    let q = null; for (const o of AP) { const m = this.memo(o); o.p.buttons.forEach((b, i) => { const v = b.pressed || b.value > .5; if (!v) m.b[i] = false; else if (!m.b[i] && !q) { q = { d: o.p.id, n: o.n, b: i }; m.b[i] = true; } }); }
    if (!q) for (const e of C) { if (es(e, this.s.dir) || es(e, this.s.gas) || es(e, this.s.freno)) continue; const h = e.o.p.axes.length > 9 && e.a === 9 || cruceta(e); if (h) { if (Math.abs(e.v) > 1.1) e.hueco = true; else if (e.hueco) { q = { ...id(e), a: e.a, h: Math.round((e.v + 1) * 3.5) % 8 }; e.hueco = false; if (q.h % 2) { q = null; e.hueco = true; } } } else if (Math.abs(e.v - e.v0) > .5) q = { ...id(e), a: e.a, de: e.v0, al: e.v > e.v0 ? Math.max(e.v, Math.min(1, e.v0 + 1)) : Math.min(e.v, Math.max(-1, e.v0 - 1)) }; if (q) break; }
    if (!q) return; const g = GRUPO[p], choca = BOTONES.find(b => b[0] !== p && this.s[b[0]] && mismo(this.s[b[0]], q) && [...b[3]].some(c => g.includes(c)));
    if (choca && !this.que) { this.nota = `Ese ya lo usas para «${choca[1]}». Prueba con otro.`; this.M = new Map(); return; } if (choca) delete this.s[choca[0]]; this.nota = ''; this.s[p] = q; this.sigue();
  }
}
