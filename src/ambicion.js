// Lo que quiere cada rival en su carrera deportiva: su forma de ser fuera de la pista, la meta de cada temporada, cuándo se compra un coche mejor y a qué carreras se apunta. Sin dependencias gráficas.
import { YEAR } from './calendario.js';
import * as HUM from './humanos.js';
import { own, placeKind, tasteOf } from './personalidad.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), eur = v => `${Math.round(v).toLocaleString('es-ES', { useGrouping: 'always' })} €`, r10 = v => Math.round(v / 10) * 10, nombre = p => `${p.f} ${p.l}`;

// ---------- cómo es fuera de la pista ----------
/** Lo que empuja cada carácter: [ambición, cabeza con el dinero, apego a su coche]. */
const PESO = { agresivo: [.16, -.12, -.06], fino: [0, .12, .06], constante: [-.1, .16, .14], temerario: [.12, -.24, -.1], defensivo: [-.08, .1, .1], nervioso: [-.04, -.04, 0], calculador: [.08, .22, -.06] };
/** Forma de ser, de 0 a 1: {amb, cabeza, apego}. Sale de su número, de su carácter y de su edad, así que también la tienen los de las partidas de antes y no ocupa sitio. */
export function ser(p) {
  const [a, c, f] = PESO[p.t] || [0, 0, 0], v = n => .5 + (own(p.i, n) - .5) * .9, joven = p.a < 24 ? .1 : p.a > 34 ? -.16 : 0, promete = Math.max(0, (p.g ?? p.s) - p.s) / 200;
  return { amb: clamp(v(21) + a + joven + promete), cabeza: clamp(v(22) + c + (p.a > 30 ? .05 : 0)), apego: clamp(v(23) + f) };
}
/** Su forma de ser, en una frase. */
export function serText(p) {
  const { amb, cabeza, apego } = ser(p), A = amb > .72 ? 'Muy ambicioso' : amb > .55 ? 'Con ganas de llegar lejos' : amb > .34 ? 'Sin prisa por llegar arriba' : 'Corre por gusto';
  const D = cabeza > .7 ? 'mira cada euro' : cabeza > .42 ? 'gasta con cabeza' : 'gasta sin pensarlo'; return `${A}: ${D}${apego > .72 ? ' y le tiene mucho cariño a su coche' : ''}.`;
}

// ---------- la meta de la temporada ----------
/** Se guardan por su número: las nuevas, siempre al final. */
export const METAS = ['subir', 'ganar', 'mejorar', 'salvarse', 'aprender', 'disfrutar', 'despedirse'];
const PIDE = { subir: () => 'subir de categoría', ganar: () => 'ganar el campeonato', mejorar: n => `acabar entre los ${n} primeros`, salvarse: () => 'no bajar de categoría', aprender: n => `aprender y acabar entre los ${n} primeros`, disfrutar: () => 'pasárselo bien', despedirse: () => 'despedirse a lo grande' };
export const metaCorta = i => (PIDE[METAS[i]] || (() => 'lo suyo'))(0).replace('acabar entre los 0 primeros', 'acabar más arriba');
export const metaOf = p => p.z?.me ? { k: METAS[p.z.me[0]], n: p.z.me[1] } : null, metaText = p => { const m = metaOf(p); return m ? PIDE[m.k](m.n) : ''; };
/** Lo que se propone para el año. `pos` y `n`: su puesto y cuántos son; `capaz`: de 0 a 1, lo bueno que es entre los suyos; `cut`: cuántos pueden subir; `top`: está en la categoría más alta; `low`: está en la más baja. */
export function propone(p, { pos, n, capaz, cut, top, low }) {
  const { amb } = ser(p), va = (1 - (pos - 1) / Math.max(1, n - 1)) * .55 + capaz * .45, cree = va + (amb - .5) * .3, set = (k, q = 0) => { (p.z || HUM.nueva(p)).me = [METAS.indexOf(k), q]; };
  if (p.a >= 39 && amb < .62) return set('despedirse'); if (top && cree > .93) return set('ganar'); if (!top && cree > .8) return set('subir'); if (!low && cree < .24) return set('salvarse');
  if (p.a < 22 && (p.q || 0) < 90) return set('aprender', Math.max(12, Math.round(n * clamp(1 - va) / 6) * 6 || 12)); if (amb < .28) return set('disfrutar');
  set('mejorar', Math.max(top ? 6 : cut, Math.round(Math.max(1, pos * (.88 - amb * .35)) / 6) * 6));
}
/** Si la ha cumplido con el año cerrado: 1 sí, 0 no, y -1 si no se mide. `sube` y `baja`: lo que le ha pasado en las fases. */
const cumple = (m, pos, sube, baja) => m.k === 'subir' ? +sube : m.k === 'ganar' ? +(pos === 1) : m.k === 'salvarse' ? +!baja : m.k === 'mejorar' || m.k === 'aprender' ? +(sube || !baja && pos <= m.n) : -1;
/** Lo que dice cada uno cuando le sale bien y cuando le sale mal. */
const DICE = {
  agresivo: ['Me decían que frenaba demasiado tarde. Pues aquí estoy.', 'El año que viene no pienso levantar el pie ni una vez.'], fino: ['Ha sido un año limpio, sin un roce de más.', 'Me ha faltado sacar los codos. Lo sé.'], constante: ['Carrera a carrera, sin hacer ruido. Así se llega.', 'He sumado siempre, pero no ha bastado.'],
  temerario: ['O ganaba o acababa en la grava. Esta vez ha tocado ganar.', 'He roto más de lo que he corrido.'], defensivo: ['Al que quería pasarme le ha costado un año entero.', 'No se puede estar todo el año mirando por el espejo.'], nervioso: ['Por fin he dormido antes de una carrera.', 'La cabeza me ha jugado malas pasadas.'], calculador: ['Lo tenía apuntado en la libreta desde enero.', 'Las cuentas no han salido. Las volveré a hacer.'],
};
/** Fin de temporada: cada uno mira si ha cumplido, lo celebra o lo paga con el ánimo, y se pone otra meta. `antes`: piloto → {pos, k} del cierre del año; `sitio(p)`: cómo está ahora, para `propone`. */
export function balance(W, abs, antes, orden, sitio, cuenta) {
  for (const p of W.ps) {
    const q = antes.get(p.i), m = metaOf(p); if (q && m) { const d = orden.indexOf(p.k) - orden.indexOf(q.k), v = cumple(m, q.pos, d > 0, d < 0), { amb } = ser(p); if (v >= 0) { HUM.anima(p, v ? 8 + amb * 6 : -4 - amb * 9); HUM.apunta(p, abs, v ? 'cumple' : 'falla', p.z.me[0]); cuenta(p, 'vida', v ? `${nombre(p)} cumple lo que se propuso` : `${nombre(p)} se queda sin su meta`, `Quería ${PIDE[m.k](m.n)}. «${(DICE[p.t] || DICE.constante)[v ? 0 : 1]}»`, v ? 1.2 : 1); } }
    propone(p, sitio(p));
  }
}

// ---------- comprar coche ----------
/** Lo que pone su patrocinador para cambiar de coche, de 0 a 1: más a quien es conocido y va arriba. */
const ayuda = (p, q) => clamp(.06 + (p.fa || 0) / 160 + q * .22, .05, .65);
/** Lo que le cuesta a él un cambio de coche: el nuevo, menos lo que le dan por el suyo, menos la parte de su patrocinador. */
export const cuesta = (p, m, q, price) => Math.max(100, r10((price(m) - price(p.m) * .6) * (1 - ayuda(p, q))));
/**
 * Lo que hace esta semana con su coche. `t`: {L: coches de su categoría, del más flojo al mejor; q: su sitio en la clasificación, de 0 a 1; capaz: lo bueno que es entre los suyos, de 0 a 1; price: precio de un coche; final: faltan pocas semanas para la fase y está cerca del corte}.
 * Devuelve {m, why} si cambia de coche, y si solo ahorra, lo apunta en `z.ah`.
 */
export function coche(p, t, r) {
  const z = p.z || HUM.nueva(p), { amb, cabeza, apego } = ser(p), { L, q, capaz, price } = t, n = L.length - 1; if (n < 1) return null; const i = L.indexOf(p.m), at = i < 0 ? 0 : i / n, sube = metaOf(p)?.k === 'subir' || metaOf(p)?.k === 'ganar';
  const cree = q + Math.max(0, capaz - q) * .3 + (amb - .5) * .14 + (sube ? .02 : -.05), falta = cree - at, at0 = v => L[Math.round(clamp(v) * n)];
  if (z.ah && (!L.includes(z.ah) || L.indexOf(z.ah) <= i || r() < .03)) delete z.ah; // se le ha quitado de la cabeza
  // quien no puede mantenerlo o se queda sin quien se lo pague lo cambia por uno más humilde
  if (at - q > .2 && r() < (p.e < price(p.m) * .12 ? .12 : .06) * (1.3 - apego * .5)) { const m = at0(Math.max(q, at - .5)); if (m !== p.m) { const pobre = p.e < price(p.m) * .3; if (pobre) p.e += r10(Math.max(0, price(p.m) - price(m)) * .35); delete z.ah; return { m, why: pobre ? 'vende' : 'retira' }; } }
  if (!z.ah) { const pide = (n > 7 ? .13 : .28) + apego * .08 - (t.final && sube ? .06 : 0); if (falta < pide || r() > .14 + amb * .16) return null; z.ah = at0(Math.min(cree, at + .5)); if (z.ah === p.m) { delete z.ah; return null; } }
  const c = cuesta(p, z.ah, q, price), colchon = c * (.05 + cabeza * .45) * (t.final ? .4 : 1); if (p.e < c + colchon) { /* no le llega: a veces se conforma con uno intermedio */ if (r() < .04) { const m = at0((at + L.indexOf(z.ah) / n) / 2); if (m !== p.m && m !== z.ah) z.ah = m; } return null; }
  const m = z.ah; delete z.ah; p.e = Math.max(0, p.e - c); return { m, c, why: t.final && sube ? 'fase' : sube ? 'subir' : capaz > q + .15 ? 'capaz' : 'mejor' };
}
/** Por qué ha cambiado de coche, para las noticias y el resumen de la semana. */
export const PORQUE = { fase: 'Quiere llegar a la fase de ascenso con algo mejor.', subir: 'Se ha propuesto pelear por lo más alto y con el suyo no llegaba.', capaz: 'Está convencido de que valía más que su coche.', mejor: 'Los resultados le pedían un coche mejor.', vende: 'No podía seguir pagando el que tenía.', retira: 'Los resultados no llegaban y su patrocinador le ha retirado el que llevaba.', premio: 'Lo ha ganado en una carrera.' };
export const CORTO = { fase: 'para la fase de ascenso', subir: 'para subir', capaz: 'se ve capaz de más', mejor: 'por sus resultados', vende: 'vendió el que tenía', retira: 'su marca le quitó el otro', premio: 'ganado en carrera' };
/** Ganas de meter una pieza nueva: multiplica lo normal. Quien ahorra para otro coche se aguanta. */
export const prisa = (p, final) => { const { amb, cabeza } = ser(p), sube = metaOf(p)?.k === 'subir'; return (.42 + amb * .5 + (1 - cabeza) * .25) * (p.z?.ah ? .45 : 1) * (final && sube ? 2.5 : 1); };
/** Cuánto quiere tener en el banco antes de gastar en una pieza, en veces su precio. */
export const reserva = p => 1.1 + ser(p).cabeza * .8;
/** Lo que cuenta para que le den la plaza libre de la categoría de arriba: lo bueno que es, lo que la desea y si puede pagarla. */
export const aspira = (p, nivel, precio) => nivel + (ser(p).amb - .5) * 14 + (p.e >= precio ? 5 : 0);

// ---------- a qué se apunta ----------
/** Ganas de correr una prueba. `e`: {k, track, mio: si entra con su coche, bet}. */
export function ganas(p, e, temper) {
  const { amb, cabeza } = ser(p), z = p.z || {}, { good, bad } = tasteOf(temper, p), k = placeKind(e.track); let w = .55 + amb * .5 + (k === good ? .3 : k === bad ? -.22 : 0) + (e.mio ? .3 : 0) + ((z.an ?? 50) - 50) / 220;
  if (z.av) w -= cabeza * .4; else if (z.w > .8) w -= cabeza * .3; if (p.e < 1500) w += .2; if (e.bet) w += (.5 - cabeza) * .9; if (e.k === 'premio') w += .35; if (metaOf(p)?.k === 'aprender') w += .2; return clamp(w, .06, 2.5);
}
/** Los que corren una prueba, sacados entre los que pueden: cuantas más ganas, más papeletas. */
export const elige = (L, n, peso, r) => L.map(p => [p, r() ** (1 / peso(p))]).sort((a, b) => b[1] - a[1]).slice(0, n).map(q => q[0]);

// ---------- cómo se cuenta ----------
/** Para su ficha: cómo es, qué busca este año, cómo lo lleva y para qué ahorra. `q`: su fila en la clasificación; `name(id)`: nombre de un coche. */
const falta = n => n === 1 ? 'falta un puesto' : `faltan ${n} puestos`;
export function ficha(p, q, n, name, price, cut) {
  const m = metaOf(p), z = p.z || {}, bien = !m ? '' : m.k === 'subir' ? q.pos <= cut ? 'Ahora mismo entraría en la fase de ascenso' : `Le ${falta(q.pos - cut)} para la fase de ascenso` : m.k === 'ganar' ? q.pos === 1 ? 'Va primero' : `Va ${q.pos}.º` : m.k === 'mejorar' || m.k === 'aprender' ? q.pos <= m.n ? 'De momento lo cumple' : `Le ${falta(q.pos - m.n)}` : m.k === 'salvarse' ? q.pos <= n - cut ? 'De momento se salva' : 'Está en la zona de descenso' : '';
  const c = z.ah ? cuesta(p, z.ah, 1 - (q.pos - 1) / Math.max(1, n - 1), price) : 0; return `<b>${serText(p).split(':')[0]}</b>${serText(p).split(': ')[1].replace(/^./, c => c.toUpperCase())}${m ? ` Este año quiere ${PIDE[m.k](m.n)}. ${bien ? bien + '.' : ''}` : ''}${z.ah ? ` Ahorra para un ${name(z.ah)}: ${p.e >= c ? 'ya tiene casi todo' : `lleva ${eur(p.e)} de ${eur(c)}`}.` : ''}`;
}
/** Lee lo guardado: la meta y el coche para el que ahorra. */
export function limpia(z, k, v, cars) { if (k === 'me' && Array.isArray(v) && METAS[v[0]] && Number.isFinite(v[1])) z.me = [v[0], clamp(Math.round(v[1]), 0, 200)]; if (k === 'ah' && typeof v === 'string' && Object.hasOwn(cars, v)) z.ah = v; }
export const lejos = abs => YEAR - 1 - abs % YEAR; // semanas que quedan para las fases
