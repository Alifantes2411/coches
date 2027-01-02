// Las normas de la carrera que se eligen en Opciones: estándar, permisivas o sin sanciones. Valen igual para ti y para los rivales, también en el modo carrera. Sin dependencias.
/** Segundos de cada sanción (`leve`, `grave`), lo que tardan en decidir, los avisos que se perdonan, el plazo para devolver un puesto, y a partir de qué golpe se mira (`golpe`) o es serio (`fuerte`), en m/s. `zona` y `atropello`: lo que cuesta meterse entre los conos o atropellar a un comisario, «fuera» o segundos. `bandera`: si la amarilla y el coche de seguridad obligan a no adelantar. */
export const SANCION = { leve: 5, grave: 10, piensa: [5, 9], avisos: 2, devolver: 12, golpe: 2.8, fuerte: 6.5, salida: 32, zona: 'fuera', atropello: 'fuera', bandera: true };
export const NORMAS = {
  estandar: SANCION,
  permisivas: { ...SANCION, leve: 3, grave: 5, avisos: 4, devolver: 20, golpe: 4, fuerte: 8.5, zona: 5, atropello: 10 },
  sin: { ...SANCION, leve: 0, grave: 0, golpe: 1e9, fuerte: 1e9, zona: 0, atropello: 0, bandera: false }
};
export const TIPOS = [['sin', 'Sin sanciones', 'Nadie pierde tiempo ni queda descalificado, y no sale el coche de seguridad. La bandera amarilla solo avisa del peligro.'], ['permisivas', 'Permisivas', 'Solo se castigan los golpes serios, con 3 o 5 segundos. Perdonan cuatro avisos y no descalifican a nadie.'], ['estandar', 'Estándar', 'Los golpes con culpa cuestan 5 o 10 segundos y perdonan dos avisos. Meterse entre los conos descalifica.']];
export const limpiaNormas = v => NORMAS[v] ? v : 'estandar', nombreNormas = v => TIPOS.find(t => t[0] === limpiaNormas(v))[1];
