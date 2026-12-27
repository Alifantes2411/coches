// El rival personal: alguien que va a tu altura en la clasificación y con quien has tenido más que palabras en la pista. Nace de los toques y de las llegadas apretadas, lleva la cuenta de vuestros cruces, te provoca en las noticias y en carrera va a por ti (race.js). Si os separáis en la tabla o dejáis de cruzaros, se apaga. Sin dependencias gráficas.
import * as M from './mundo.js';
import { YEAR } from './mundo.js';
export const NEAR = 14, APART = 3, QUIET = 9, SPARK = 5; // puestos que os pueden separar, semanas que aguanta la rivalidad si os separáis más, semanas sin veros las caras y roce que hace falta para que nazca
const HOT = ['agresivo', 'temerario', 'defensivo', 'calculador'], pick = (L, s) => L[(s >>> 0) % L.length], hash = (a, b) => Math.imul(a * 2654435761 + b * 40503 + 7, 48271) >>> 8;
/** Lo que dice según lo que ha pasado. {t}: tu apellido; {e}: el suyo; {l}: lugar. Titular y texto. */
const SAYS = {
  toque: [['{e} señala a {t} tras los golpes de {l}', '«Me ha usado de freno. Le he apuntado la matrícula y ya sé dónde corre la próxima».'], ['Primer encontronazo entre {t} y {e}', 'Se tocaron en {l} y ninguno se disculpó: «Que no se cruce conmigo otra vez».']],
  codo: [['{e} y {t}, otra vez pegados', '«Siempre está ahí, en mi retrovisor o en mi parachoques. Pues vamos a ver quién se cansa antes».'], ['{e}, tras la llegada de {l}: «A {t} le voy a quitar las ganas»', 'Acabaron a un suspiro. «La próxima no le dejo ni soñar».'], ['Nace un pique: {t} contra {e}', 'Llevan carreras llegando juntos. «Solo cabe uno delante, y soy yo».']],
  frio: [['{e} pasa página con {t}', '«Ahora corremos en ligas distintas. Ya no me quita el sueño».'], ['Se enfría el pique entre {e} y {t}', 'Ya no coinciden ni en la tabla ni en la pista. «Le deseo suerte. Bueno, un poco».']],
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
/** Puestos que os separan en la clasificación, o nada si no estáis en la misma. `R`: la tabla de tu categoría. */
export const apart = (R, i) => { const me = R.find(q => !q.p.i), he = R.find(q => q.p.i === i); return me && he ? Math.abs(me.pos - he.pos) : null; };
/** Lo que ha pasado en una carrera con cada uno: los toques y llegar pegados van sumando roce. `L`: [{i, place, gap, hits}], con `gap` en segundos. */
export function rub(C, place, L) { const B = C.rub ||= {}; for (const e of L) { const near = Math.abs(e.place - place), s = Math.min(6, e.hits * 3) + (near === 1 && e.gap < 1.5 ? 3 : near < 3 && e.gap < 3 ? 1.5 : 0); if (s) { const q = B[e.i] ||= [0, 0]; q[0] = Math.min(20, +(q[0] + s).toFixed(1)); q[1] = Math.min(9, q[1] + e.hits); } } }
/** Si no tienes rival y ha habido roce de sobra con alguien que va a tu altura, ahí lo tienes. */
export function spark(C, abs, R, l) {
  if (C.foe || !C.world) return null; const L = Object.entries(C.rub || {}).map(([i, [v, hits]]) => { const q = R.find(k => k.p.i === +i); return q && q.p.a < 38 && v >= SPARK && apart(R, +i) <= NEAR ? [q.p, v * (HOT.includes(q.p.t) ? 1.35 : 1), hits] : null; }).filter(Boolean).sort((a, b) => b[1] - a[1]); if (!L.length) return null;
  const [p, v, hits] = L[0]; C.foe = { i: p.i, me: 0, he: 0, heat: Math.round(Math.min(60, 28 + v * 1.6)), since: abs, seen: abs, far: 0, said: '' }; C.rub = {}; speak(C, abs, hits > 1 ? 'toque' : 'codo', l); return p;
}
/** Os habéis cruzado en una carrera: `me` y `him` son los puestos; `hits`, los golpes entre los dos. Devuelve quién ha ganado el pique. */
export function met(C, abs, me, him, hits, l, quiet) { const F = C.foe; if (!F || !him) return null; const win = me < him; F[win ? 'me' : 'he']++; F.seen = abs; F.heat = Math.min(100, F.heat + (win ? 9 : 4) + Math.min(20, hits * 7)); if (!quiet) speak(C, abs, hits > 1 ? 'golpe' : win ? 'pierde' : 'gana', l); return win; }
/** Una semana más: entrena para ganarte, se calma un poco y a veces suelta algo. Si se ha ido, ha cambiado de categoría o lleváis semanas lejos en la tabla, se acabó: el siguiente saldrá de la pista. */
export function week(C, abs, R) {
  if (!C.world || !C.pilot) return; for (const i in C.rub ||= {}) if ((C.rub[i][0] = +(C.rub[i][0] * .85).toFixed(1)) < 1) delete C.rub[i];
  const F = C.foe, p = foeOf(C); if (!F) return; if (!p) { C.foe = null; return; } if (p.k !== C.cat) { speak(C, abs, 'PTX'.indexOf(p.k) > 'PTX'.indexOf(C.cat) ? 'sube' : 'baja', '', p); C.foe = null; return; }
  F.far = apart(R, F.i) > NEAR ? F.far + 1 : 0; if (F.far >= APART || abs - F.seen > QUIET) { speak(C, abs, 'frio', ''); C.foe = null; return; }
  p.s = +Math.min(99, p.s + .05 + F.heat / 2500).toFixed(2); F.heat = Math.max(20, F.heat - 1); if (!F.far && hash(abs, C.world.seed & 0xffff) % 100 < 18 + F.heat * .3) speak(C, abs, 'semana', '');
}
export function cleanFoe(raw, abs = 0) { const n = v => Number.isInteger(v) && v >= 0 ? Math.min(99999, v) : 0; return raw && n(raw.i) ? { i: raw.i, me: n(raw.me), he: n(raw.he), heat: Math.min(100, n(raw.heat)), since: n(raw.since), seen: n(raw.seen) || abs, far: Math.min(9, n(raw.far)), said: typeof raw.said === 'string' ? raw.said.replace(/[<>&"]/g, '').slice(0, 120) : '' } : null; }
export function cleanRub(raw, W) { const out = {}; for (const i in raw && typeof raw === 'object' ? raw : {}) { const q = raw[i]; if (Array.isArray(q) && q.every(v => Number.isFinite(v) && v >= 0) && W.ps.some(p => p.i === +i)) out[i] = [Math.min(20, q[0]), Math.min(9, q[1])]; } return out; }
/** Cuánto os lleváis de mal, en palabras. */
export const mood = F => F.heat > 80 ? 'Guerra abierta' : F.heat > 55 ? 'Os la tenéis jurada' : F.heat > 35 ? 'Hay pique' : 'Se vigilan de reojo'; export { YEAR };
