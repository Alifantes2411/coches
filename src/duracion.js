// Lo que duran las carreras. Fuera del modo carrera se elige antes de correr; dentro, al crear el piloto y para siempre. Sin dependencias.
/** k: vueltas respecto a la corta; repair: lo que cuesta arreglar un golpe en el modo carrera. En una carrera larga hay más ocasiones de golpearse: así el gasto por carrera, el dinero y el progreso salen iguales se elija lo que se elija. */
export const LENGTHS = { corta: { name: 'Corta', k: 1, repair: 1 }, media: { name: 'Media', k: 2, repair: .7 }, larga: { name: 'Larga', k: 4, repair: .45 } };
export const cleanLength = v => LENGTHS[v] ? v : 'corta', LENGTH_NOTE = { corta: 'Dos o tres vueltas, según el circuito.', media: 'El doble de vueltas.', larga: 'Cuatro veces más vueltas: cuentan las gomas y los nervios.' };
