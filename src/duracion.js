// Lo que duran las carreras. Fuera del modo carrera se elige antes de correr; dentro, al crear el piloto y para siempre. Sin dependencias.
/** k: vueltas respecto a la corta; repair: lo que cuesta arreglar un golpe en el modo carrera. En una carrera larga hay más ocasiones de golpearse: así el gasto por carrera, el dinero y el progreso salen iguales se elija lo que se elija. */
export const LENGTHS = { corta: { name: 'Corta', k: 1, repair: 1 }, media: { name: 'Estándar', k: 2, repair: .7 }, larga: { name: 'Larga', k: 4, repair: .45 } };
/** Con la que empieza una carrera nueva. Las partidas de antes conservan la suya, y las que no la tenían apuntada son cortas. */
export const LENGTH_NEW = 'media';
export const cleanLength = v => LENGTHS[v] ? v : 'corta', LENGTH_NOTE = { corta: 'Dos o tres vueltas, según el circuito.', media: 'El doble de vueltas que la corta.', larga: 'Cuatro veces más vueltas, con gasolina, desgaste y paradas en boxes.' };
