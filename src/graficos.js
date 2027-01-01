// Opciones gráficas sueltas: antialias, resolución interna, relieve, sombras, hierba… Lo que está en automático lo decide la calidad de imagen.

/** Cada opción: clave, nombre, explicación y valores [guardado, texto]. El primero es siempre el automático. */
export const GRAFICOS = [
  { k: 'aa', name: 'Suavizado de bordes', auto: q => q.taa ? q.samples ? `TAA y MSAA ${q.samples}x` : 'TAA' : 'FXAA', list: [['auto', 'Automático'], ['no', 'Apagado'], ['fxaa', 'FXAA'], ['smaa', 'SMAA'], ['msaa', 'MSAA 4x'], ['taa', 'TAA'], ['max', 'TAA, SMAA y MSAA 4x']],
    note: { auto: 'El que mejor le va a la calidad elegida.', no: 'Los bordes salen en escalera. Es lo que menos gasta.', fxaa: 'Muy ligero, pero emborrona un poco.', smaa: 'Suaviza los bordes sin emborronar y gasta poco.', msaa: 'Bordes limpios en los coches y los muros. Pide una tarjeta gráfica decente.', taa: 'Junta varios fotogramas: las vallas, los cables y las hojas dejan de parpadear.', max: 'El más avanzado: los tres a la vez. Para tarjetas gráficas potentes.' } },
  { k: 'escala', name: 'Resolución interna', auto: q => pct(q.taa ? q.scale || 1 : q.plain || 1), list: [['auto', 'Automática'], [1, '100 %'], [.77, '77 %'], [.67, '67 %'], [.58, '58 %'], [.5, '50 %']], // con TAA, la imagen final se reconstruye a tamaño completo
    note: 'Dibuja la escena más pequeña y, con TAA, la reconstruye a tamaño completo. Es lo que más fluidez da si la tarjeta gráfica va justa.' },
  { k: 'dinamica', name: 'Bajar la resolución si va lento', auto: () => 'sí', list: [['auto', 'Automático'], [1, 'Sí'], [0, 'No']], note: 'Cuando el juego pierde fluidez, baja la imagen de una vez hasta donde tu equipo llega. Si lo quitas, la calidad se queda fija aunque vaya a tirones.' },
  { k: 'fps', name: 'Límite de fotogramas', auto: () => 'sin límite', list: [['auto', 'Automático'], [30, '30 por segundo'], [60, '60 por segundo'], [120, '120 por segundo']], note: 'Si tu equipo no llega a 60, un límite de 30 va más regular que ir a saltos. También calienta menos el portátil.' },
  { k: 'relieve', name: 'Texturas con relieve', auto: q => ['no', 'normal', 'alto'][q.relief || 0], list: [['auto', 'Automático'], [0, 'No'], [1, 'Normal'], [2, 'Alto']], note: 'La grava, la tierra, la hierba, el asfalto y la piedra tienen hondura de verdad cerca de la cámara.' },
  { k: 'suelos', name: 'Texturas del suelo', auto: q => q.fine ? '2K' : '1K', list: [['auto', 'Automático'], [1, '1K'], [2, '2K']], note: 'Más detalle en el suelo a cambio de más memoria gráfica. Se nota al cargar el siguiente circuito.' },
  { k: 'filtro', name: 'Nitidez del suelo a lo lejos', auto: q => q.aniso + 'x', list: [['auto', 'Automático'], [2, '2x'], [4, '4x'], [8, '8x'], [16, '16x']], note: 'Filtrado anisótropo: el asfalto y las líneas no se emborronan al alejarse.' },
  { k: 'sombras', name: 'Sombras', auto: q => SOMBRA[q.shadow || 4096], list: [['auto', 'Automático'], [1024, 'Bajas'], [2048, 'Medias'], [4096, 'Altas']], note: 'Lo finas que son las sombras de los coches, los árboles y las vallas.' },
  { k: 'hierba', name: 'Hierba', auto: q => HIERBA[q.grass] || pct(q.grass), list: [['auto', 'Automático'], [.18, 'Poca'], [.45, 'Media'], [.75, 'Mucha'], [1, 'Toda']], note: 'Cuántas matas hay junto a la pista y hasta dónde se ven. Desde «Media», cerca de la cámara crece además césped hoja a hoja.' },
  { k: 'objetos', name: 'Objetos junto a la pista', auto: q => q.lean ? 'pocos' : 'todos', list: [['auto', 'Automático'], [0, 'Pocos'], [1, 'Todos']], note: 'Coches aparcados y la sombra de las carpas, los camiones y lo demás.' },
  { k: 'vivos', name: 'Reflejos en vivo en tu coche', auto: q => q.live ? 'sí' : 'no', list: [['auto', 'Automático'], [0, 'No'], [1, 'Sí']], note: 'La chapa refleja lo que tiene alrededor en cada momento, no solo el cielo.' },
  { k: 'cuenta', name: 'Ver los fotogramas por segundo', list: [['auto', 'No'], [1, 'Sí']], note: 'Un número en la esquina, con la resolución a la que se dibuja. Sirve para probar estas opciones.' },
];
const pct = v => Math.round(v * 100) + ' %', SOMBRA = { 1024: 'bajas', 2048: 'medias', 3072: 'altas', 4096: 'altas' }, HIERBA = { .18: 'poca', .45: 'media', .75: 'mucha', 1: 'toda' };
export const GRAF0 = Object.fromEntries(GRAFICOS.map(o => [o.k, 'auto']));
/** Lo guardado, limpio: lo que falte o no exista queda en automático. */
export const cleanGraf = g => Object.fromEntries(GRAFICOS.map(o => [o.k, o.list.some(v => v[0] === g?.[o.k]) ? g[o.k] : 'auto']));
const AA = { no: { samples: 0, taa: 0, fxaa: 0, smaa: 0 }, fxaa: { samples: 0, taa: 0, fxaa: 1, smaa: 0 }, smaa: { samples: 0, taa: 0, fxaa: 0, smaa: 1 }, msaa: { samples: 4, taa: 0, fxaa: 0, smaa: 0 }, taa: { samples: 0, taa: 1, fxaa: 0, smaa: 0 }, max: { samples: 4, taa: 1, fxaa: 0, smaa: 1 } };
/** Un nivel de calidad con las opciones sueltas encima. */
export function mezcla(q, g) {
  const o = { ...q }; if (AA[g.aa]) Object.assign(o, AA[g.aa], { aa: g.aa }); if (g.escala !== 'auto') o.scale = o.plain = g.escala; if (g.relieve !== 'auto') o.relief = g.relieve; if (g.suelos !== 'auto') o.fine = g.suelos > 1 ? 1 : 0;
  if (g.filtro !== 'auto') o.aniso = g.filtro; if (g.sombras !== 'auto') o.shadow = g.sombras; if (g.hierba !== 'auto') o.grass = g.hierba; if (g.objetos !== 'auto') o.lean = g.objetos ? 0 : 1; if (g.vivos !== 'auto') o.live = g.vivos; return o;
}
/** Reparte los fotogramas: dice si toca dibujar en el instante `t` (ms) con un límite de `fps`. */
export function ritmo() { let due = 0; return (t, fps) => { if (!(fps > 0)) return true; const step = 1000 / fps; if (t < due - 1.5) return false; due = Math.max(due, t - step) + step; return true; }; }
