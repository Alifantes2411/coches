// Semanas especiales del modo carrera: ferias, huelgas, olas de frío… Algunas semanas pasa algo que cambia lo que se gana en el taller, en los actos o con tus patrocinadores. Sale siempre lo mismo en la misma semana de la misma partida, así que no se guarda. Sin dependencias gráficas.
import { YEAR, dateOf } from './calendario.js';
const hash = (a, b) => { let t = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x6D2B79F5, 0x85EBCA77); t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
/** name: cómo se llama; t y x: la noticia; tip: qué cambia, en una frase; m: meses en los que puede pasar (0 es enero), o cualquiera; fx: por cuánto se multiplica cada cosa: `taller` (lo que cobras), `fama` (la de los actos), `marca` (el acto del patrocinador) y `clientes` (pasear gente). */
export const SPECIAL = {
  feria: { name: 'Feria del motor', t: 'Abre la feria del motor', x: 'Miles de aficionados llenan los pabellones y no se habla de otra cosa que de coches.', tip: 'Los actos dan un 40 % más de fama', m: [2, 3, 4, 8, 9], fx: { fama: 1.4 } },
  frio: { name: 'Ola de frío', t: 'La ola de frío deja medio país sin arrancar', x: 'Las baterías no aguantan y los talleres no dan abasto.', tip: 'El taller paga un 35 % más', m: [0, 1, 11], fx: { taller: 1.35 } },
  calor: { name: 'Ola de calor', t: 'Los coches hierven en los atascos', x: 'Radiadores, correas y aires acondicionados: cola en todos los talleres.', tip: 'El taller paga un 30 % más', m: [5, 6, 7], fx: { taller: 1.3 } },
  itv: { name: 'Semana de las revisiones', t: 'Se acaba el plazo de las revisiones y todos corren', x: 'Quien lo dejó para el último día busca ahora un mecánico como sea.', tip: 'El taller paga un 25 % más', fx: { taller: 1.25 } },
  puente: { name: 'Puente largo', t: 'El puente vacía las ciudades y llena los circuitos', x: 'Las tandas para el público están completas desde hace semanas.', tip: 'Pasear a clientes paga un 40 % más y los actos dan un 15 % más de fama', m: [3, 4, 9, 10, 11], fx: { clientes: 1.4, fama: 1.15 } },
  rebajas: { name: 'Campaña de publicidad', t: 'Las marcas se pelean por salir en todas partes', x: 'Empieza la campaña fuerte del año y los anuncios se pagan mejor.', tip: 'Los actos de tu patrocinador pagan un 40 % más', m: [0, 5, 10], fx: { marca: 1.4 } },
  futbol: { name: 'Final de fútbol', t: 'El país se para por la final', x: 'Las teles, las radios y los bares solo hablan de fútbol esta semana.', tip: 'Los actos dan un 25 % menos de fama', m: [4, 5, 6], fx: { fama: .75 } },
  huelga: { name: 'Huelga de grúas', t: 'Huelga de grúas: los coches se quedan donde se rompen', x: 'Los talleres mandan a su gente a la carretera y cobran el viaje.', tip: 'El taller paga un 20 % más, y pasear a clientes, un 15 % menos', fx: { taller: 1.2, clientes: .85 } },
  documental: { name: 'Documental de estreno', t: 'Un documental sobre carreras arrasa en la tele', x: 'De repente todo el mundo sabe lo que es un rebufo.', tip: 'Los actos dan un 25 % más de fama', fx: { fama: 1.25 } },
};
const ODDS = .24, KEYS = Object.keys(SPECIAL), roll = (s, abs) => { if (abs < YEAR + 4 || hash(s, abs * 3 + 1) >= ODDS) return ''; const m = dateOf(abs).m, L = KEYS.filter(k => !SPECIAL[k].m || SPECIAL[k].m.includes(m)); return L[Math.floor(hash(s, abs * 3 + 2) * L.length)]; };
/** Lo especial de una semana, o nada. No pasa nada en el primer mes, ni dos semanas seguidas. */
export const special = (C, abs = C.season * YEAR + C.week) => { const s = (C.world?.seed || 0) % 99991, k = C.world ? roll(s, abs) : ''; return k && !roll(s, abs - 1) ? { k, ...SPECIAL[k] } : null; };
/** Por cuánto se multiplica hoy una de las cosas de `fx`. */
export const boost = (C, k) => special(C)?.fx[k] || 1;
