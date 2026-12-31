// Lo que duran las carreras. Fuera del modo carrera se elige antes de correr; dentro, al crear el piloto y para siempre. Sin dependencias.
/** k: vueltas respecto a la corta; repair: lo que cuesta arreglar un golpe en el modo carrera. En una carrera larga hay más ocasiones de golpearse: así el gasto por carrera, el dinero y el progreso salen iguales se elija lo que se elija. */
export const LENGTHS = { corta: { name: 'Corta', k: 1, repair: 1 }, media: { name: 'Estándar', k: 2, repair: .7 }, larga: { name: 'Larga', k: 4, repair: .45 }, resistencia: { name: 'Resistencia', k: 6, repair: .35, libre: true } }; // `libre`: solo fuera del modo carrera
/** Con la que empieza una carrera nueva. Las partidas de antes conservan la suya, y las que no la tenían apuntada son cortas. */
export const LENGTH_NEW = 'media';
export const cleanLength = v => LENGTHS[v] ? v : 'corta', LENGTH_NOTE = { corta: 'Dos o tres vueltas, según el circuito.', media: 'El doble de vueltas que la corta.', larga: 'Cuatro veces más vueltas, con gasolina, desgaste y paradas en boxes.', resistencia: 'De día a noche: seis veces más vueltas, con dos paradas como poco. El depósito y las gomas no llegan, y refresca al irse el sol.' };
/** En el modo carrera no hay resistencia: el dinero y los ascensos están medidos con las otras tres. */
export const careerLength = v => LENGTHS[cleanLength(v)].libre ? 'larga' : cleanLength(v);
/** Lo de noche que es, de 0 a 1, cuando se lleva corrida la parte `p` de una carrera de resistencia. */
export const oscuro = p => { const t = Math.max(0, Math.min(1, (p - .28) / .5)); return t * t * (3 - 2 * t); };
