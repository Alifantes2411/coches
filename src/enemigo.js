// El rival personal: un piloto de tu categoría que te la tiene jurada. Lleva la cuenta de vuestros cruces, te provoca en las noticias y en pista va a por ti (race.js). Sin dependencias gráficas.
import * as M from './mundo.js';
import { YEAR } from './mundo.js';
const HOT = ['agresivo', 'temerario', 'defensivo', 'calculador'], pick = (L, s) => L[(s >>> 0) % L.length], hash = (a, b) => Math.imul(a * 2654435761 + b * 40503 + 7, 48271) >>> 8;
/** Lo que dice según lo que ha pasado. {t}: tu apellido; {e}: el suyo; {l}: lugar. Titular y texto. */
const SAYS = {
  hola: [['{e}, sobre {t}: «¿Y ese quién es?»', '«Otro que se compra un coche y se cree piloto. En pista le enseñaré dónde está la salida».'], ['{e} recibe a {t} a su manera', '«Que venga, que venga. Aquí los nuevos aprenden comiéndose mi humo».'], ['{e} ya tiene a quien odiar', '«A {t} le tengo ganas desde los entrenos. No le voy a dejar ni un hueco».']],
  gana: [['{e} se ríe de {t} en {l}', '«Lo vi por el retrovisor un rato. Luego ya, ni eso».'], ['{e}: «{t} no está a mi altura»', '«Le he ganado en {l} y le ganaré en el próximo. Que se busque otro pasatiempo».'], ['{e} manda un recado a {t}', '«Le he dejado sitio al final para que saliera en la foto. De nada».'], ['«Dile a {t} que ya puede frenar»', '{e} no perdona ni después de la bandera: «En {l} se le hizo larga la carrera».']],
  pierde: [['{e}, tras perder con {t}: «Ha tenido suerte»', '«En {l} me ha salido todo mal. La próxima no acaba tan contento».'], ['{e} no da la mano a {t}', 'Mal perder en {l}: «Si cree que esto se queda así, no me conoce».'], ['{e} avisa a {t}: «Me la guardo»', '«Que disfrute de {l}. Ya nos veremos las caras».'], ['Bronca de {e} en el box de {t}', '«Me cerró la puerta tres veces. Yo también sé cerrar puertas».']],
  golpe: [['{e} estalla: «{t} es un peligro»', '«Me ha tocado a propósito en {l}. A partir de ahora, ojo por ojo».'], ['Chispas entre {e} y {t} en {l}', '«Si quiere jugar a los coches de choque, que venga: yo llevo el parachoques más duro».']],
  semana: [['{e}: «¿{t}? ¿Sigue por aquí?»', '«Pensaba que ya habría vendido el coche. Se lo compro yo, para piezas».'], ['{e} entrena con la foto de {t} en el volante', '«Me motiva. Cada vez que la veo, freno dos metros más tarde».'], ['{e} pica a {t} en directo', '«Que me rete si se atreve. Uno contra uno y con dinero encima de la mesa».'], ['{e}: «{t} conduce como mi abuela»', '«Y mi abuela, por lo menos, avisa con el intermitente».'], ['{e} apuesta contra {t}', '«Me juego lo que quiera a que acaba detrás de mí en la clasificación».']],
  record: [['{t} bate un récord y {e} ni lo mira', '«¿Una vuelta? Que haga veinte seguidas y hablamos».']],
  sube: [['{e} asciende y se despide de {t}', '«Ahí te quedas. Si algún día subes, te guardo un sitio detrás de mí».']],
  baja: [['{e} se queda atrás y {t} sube', '«Que no se confíe: ahí arriba le van a comer. Y yo volveré».']],
  adios: [['{e} se retira sin despedirse de {t}', '«Lo único bueno de dejarlo es no verle más la cara».']],
};
const fill = (s, C, p, l) => s.replaceAll('{t}', C.pilot.last).replaceAll('{e}', p.l).replaceAll('{l}', l || 'la pista');
export const foeOf = C => C.foe && C.world ? C.world.ps.find(p => p.i === C.foe.i) || null : null;
/** Dice algo en las noticias. */
export function speak(C, abs, kind, l, p = foeOf(C)) { if (!p || !C.pilot) return false; const F = C.foe, s = hash(C.world.seed + p.i, abs * 13 + (F?.me || 0) * 5 + (F?.he || 0) * 3), q = pick(SAYS[kind], s); let t = q; if (F && fill(q[0], C, p, l) === F.said) t = pick(SAYS[kind], s + 1); if (F) F.said = fill(t[0], C, p, l); M.report(C.world, abs, 'foe', fill(t[0], C, p, l), fill(t[1], C, p, l), 'car', p.i); return true; }
/** Elige rival: de tu categoría, cerca de ti en la tabla y con mal genio. */
export function choose(C, abs, R, not) {
  const me = R.find(q => !q.p.i), at = me?.pts ? me.pos : R.length, L = R.filter(q => q.p.i && q.p.i !== not && q.p.a < 36).map(q => [q.p, Math.abs(q.pos - at) + (HOT.includes(q.p.t) ? 0 : 14) + hash(q.p.i, C.world.seed & 0xffff) % 9]).sort((a, b) => a[1] - b[1]); if (!L.length) { C.foe = null; return null; }
  const p = L[0][0]; C.foe = { i: p.i, me: 0, he: 0, heat: 35, since: abs, said: '' }; speak(C, abs, 'hola', ''); return p;
}
/** Os habéis cruzado en una carrera: `me` y `him` son los puestos; `hits`, los golpes entre los dos. Devuelve quién ha ganado el pique. */
export function met(C, abs, me, him, hits, l, quiet) { const F = C.foe; if (!F || !him) return null; const win = me < him; F[win ? 'me' : 'he']++; F.heat = Math.min(100, F.heat + (win ? 9 : 4) + Math.min(20, hits * 7)); if (!quiet) speak(C, abs, hits > 1 ? 'golpe' : win ? 'pierde' : 'gana', l); return win; }
/** Una semana más: entrena para ganarte, se calma un poco y a veces suelta algo. Si se ha ido o ya no estáis en la misma categoría, sale otro. */
export function week(C, abs, R) {
  if (!C.world || !C.pilot) return; const F = C.foe, p = foeOf(C); if (!F || !p || p.k !== C.cat) { if (F && p) speak(C, abs, 'PTX'.indexOf(p.k) > 'PTX'.indexOf(C.cat) ? 'sube' : 'baja', '', p); choose(C, abs, R, F?.i); return; }
  p.s = +Math.min(99, p.s + .05 + F.heat / 2500).toFixed(2); F.heat = Math.max(20, F.heat - 1); if (hash(abs, C.world.seed & 0xffff) % 100 < 18 + F.heat * .3) speak(C, abs, 'semana', '');
}
export function cleanFoe(raw) { const n = v => Number.isInteger(v) && v >= 0 ? Math.min(99999, v) : 0; return raw && n(raw.i) ? { i: raw.i, me: n(raw.me), he: n(raw.he), heat: Math.min(100, n(raw.heat)), since: n(raw.since), said: typeof raw.said === 'string' ? raw.said.replace(/[<>&"]/g, '').slice(0, 120) : '' } : null; }
/** Cuánto os lleváis de mal, en palabras. */
export const mood = F => F.heat > 80 ? 'Guerra abierta' : F.heat > 55 ? 'Os la tenéis jurada' : F.heat > 35 ? 'Hay pique' : 'Se vigilan de reojo'; export { YEAR };
