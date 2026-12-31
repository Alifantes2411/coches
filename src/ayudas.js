// Ayudas al conducir del jugador en la conducción realista: antibloqueo, control de tracción, estabilidad y volante, con cuatro niveles hechos. A los rivales no les tocan: ellos llevan las que trae su coche. Sin dependencias gráficas.
import { vehicleAssists } from '../engine/index.ts';
/** «si»: la lleva siempre; «coche»: la que trae ese coche de fábrica; «no»: nunca, aunque el coche la traiga. */
export const CUANDO = [['si', 'Siempre'], ['coche', 'La del coche'], ['no', 'Nunca']];
/** Cuánto contravolantea solo y sujeta la trasera a quien lleva mando o teclado. */
export const VOLANTE = [['completa', 'Completa', 1], ['media', 'Media', .5], ['minima', 'Mínima', .1]];
export const NIVELES = {
  muchas: { name: 'Muchas', abs: 'si', tc: 'si', esp: 'si', volante: 'completa', note: 'El coche te sujeta siempre: ni bloquea ruedas, ni patina, ni se cruza al soltar gas. Para ir tranquilo o empezar.' },
  normales: { name: 'Normales', abs: 'coche', tc: 'coche', esp: 'coche', volante: 'completa', note: 'Cada coche con lo que trae de fábrica y la dirección con ayuda completa.' },
  pocas: { name: 'Pocas', abs: 'coche', tc: 'no', esp: 'no', volante: 'media', note: 'Sin control de tracción ni de estabilidad: si sueltas gas de golpe en plena curva, la trasera se va y la recoges tú.' },
  ninguna: { name: 'Ninguna', abs: 'no', tc: 'no', esp: 'no', volante: 'minima', note: 'El coche desnudo. Si pisas el freno a fondo, las ruedas se bloquean y sigues recto.' },
};
const KEYS = ['abs', 'tc', 'esp', 'volante'], ORDEN = Object.keys(NIVELES), de = n => Object.fromEntries(KEYS.map(k => [k, NIVELES[n][k]]));
export const AYUDAS0 = Object.freeze(de('normales'));
const vale = { abs: CUANDO, tc: CUANDO, esp: CUANDO, volante: VOLANTE };
/** Lo guardado, aunque venga de otra versión o estropeado. */
export const cleanAyudas = q => Object.fromEntries(KEYS.map(k => [k, vale[k].some(v => v[0] === q?.[k]) ? q[k] : AYUDAS0[k]]));
/** El nivel al que equivalen, o null si van a gusto del jugador. */
export const nivelDe = q => ORDEN.find(n => KEYS.every(k => NIVELES[n][k] === q[k])) || null;
export const nombreDe = q => NIVELES[nivelDe(q)]?.name || 'A tu gusto';
export const otroNivel = (q, d) => { const i = ORDEN.indexOf(nivelDe(q)); return de(i < 0 ? 'normales' : ORDEN[Math.max(0, Math.min(ORDEN.length - 1, i + d))]); };
export const otra = (q, k, d) => { const L = vale[k].map(v => v[0]); return { ...q, [k]: L[(L.indexOf(q[k]) + d + L.length) % L.length] }; };
export const textoDe = (q, k) => vale[k].find(v => v[0] === q[k])[1];
/** Las pone en el coche del jugador; se puede en marcha. En arcade no hacen nada: allí manda su propio control. */
export function ayudar(v, q) {
  if (v.arcade) return; const A = v.sim.assists, F = vehicleAssists(v.id), pon = (k, si, fabrica) => k === 'si' ? si : k === 'no' ? false : fabrica;
  Object.assign(A, { abs: pon(q.abs, true, F.abs), pulse: q.abs === 'si' ? 1 : F.pulse, tractionControl: pon(q.tc, true, F.tractionControl), stability: +pon(q.esp, 1, F.stability), steeringAssist: VOLANTE.find(x => x[0] === q.volante)[2] });
}
