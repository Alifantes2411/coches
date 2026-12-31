// Las ayudas de conducción que elige el jugador: cuatro niveles hechos o cada una por su cuenta. Solo tocan su coche, nunca a los rivales, y en la conducción arcade no pintan nada. Sin dependencias gráficas.
import { vehicleAssists } from '../engine/index.ts';
/** Cada ayuda, con lo que se puede elegir. En las tres primeras: 0 no, 1 la que lleve el coche, 2 sí. En el volante: 0 nada, 1 poca, 2 la normal, 3 mucha. */
export const KINDS = [
  { k: 'abs', name: 'Frenos (ABS)', list: ['Sin ABS', 'Como el coche', 'Con ABS'], note: ['Si pisas a fondo se clavan las ruedas, el coche sigue recto y el mando zumba: suelta un poco el freno.', 'Con ABS si tu coche lo traía. Si no, se frena a pulso, más basto.', 'Puedes frenar a fondo sin que se clave ninguna rueda.'] },
  { k: 'traccion', name: 'Control de tracción', list: ['No', 'Como el coche', 'Sí'], note: ['El gas lo dosificas tú: a fondo en primera, las ruedas patinan.', 'Solo si tu coche lo traía.', 'Quita gas cuando las ruedas patinan.'] },
  { k: 'estabilidad', name: 'Control de estabilidad', list: ['No', 'Como el coche', 'Sí'], note: ['Si la trasera se va, la recoges tú con el volante.', 'Solo si tu coche lo traía.', 'Endereza el coche cuando la trasera se va.'] },
  { k: 'volante', name: 'Ayuda al volante', list: ['Ninguna', 'Poca', 'Normal', 'Mucha'], note: ['Nada contravolantea por ti. Si sueltas el gas de golpe en plena curva, la trasera se va.', 'Un poco de contravolante solo. Al soltar el gas en curva, la trasera se mueve bastante.', 'El volante corrige un poco. Al soltar el gas en curva se nota que la trasera se aligera.', 'El volante corrige por ti y el peso del coche se nota menos.'] },
];
/** Los niveles hechos, de más a menos ayuda. */
export const PRESETS = [
  ['todas', 'Todas', { abs: 2, traccion: 2, estabilidad: 2, volante: 3 }, 'El coche te lo perdona casi todo. Para empezar.'],
  ['coche', 'Las del coche', { abs: 1, traccion: 1, estabilidad: 1, volante: 2 }, 'Cada coche con lo que traía de fábrica. Un coche viejo pide más cuidado que uno moderno.'],
  ['pocas', 'Pocas', { abs: 1, traccion: 0, estabilidad: 0, volante: 1 }, 'Sin control de tracción ni de estabilidad.'],
  ['ninguna', 'Ninguna', { abs: 0, traccion: 0, estabilidad: 0, volante: 0 }, 'Tú solo con el coche: las ruedas se clavan, patinan y la trasera se va.'],
];
export const DEF = PRESETS[1][2];
/** Lo guardado, venga de la versión que venga. */
export const cleanAids = o => Object.fromEntries(KINDS.map(({ k, list }) => [k, Number.isInteger(o?.[k]) && o[k] >= 0 && o[k] < list.length ? o[k] : DEF[k]]));
/** El nivel hecho que coincide con lo elegido, o nada si es a tu gusto. */
export const presetOf = a => PRESETS.find(([, , v]) => KINDS.every(({ k }) => v[k] === a[k]));
export const aidsName = a => presetOf(a)?.[1] || 'A tu gusto';
/** Siguiente nivel hecho; desde uno propio, el de siempre. */
export function turnPreset(a, d) { const i = PRESETS.findIndex(p => p === presetOf(a)); return { ...(i < 0 ? DEF : PRESETS[(i + d + PRESETS.length) % PRESETS.length][2]) }; }
/** Lo que hace el volante con cada nivel: cuánto sujeta el coche cruzado, cuánto contravolantea solo y cuánto se nota el peso. */
const WHEEL = [{ hands: 0, catch: .15, weight: 1.35 }, { hands: .13, catch: .6, weight: 1.15 }, { hands: .3, catch: 1, weight: 1 }, { hands: .7, catch: 1, weight: .4 }];
/** Las ayudas del coche `id` con lo elegido: lo que entiende el motor de física. */
export function assistsFor(id, aids) {
  const own = vehicleAssists(id), a = cleanAids(aids), pick = (v, car) => v === 1 ? car : v > 1;
  return { ...own, abs: a.abs > 0, pulse: a.abs > 1 ? 1 : own.pulse, tractionControl: pick(a.traccion, own.tractionControl), stability: a.estabilidad === 1 ? own.stability : a.estabilidad ? 1 : 0, ...WHEEL[a.volante] };
}
