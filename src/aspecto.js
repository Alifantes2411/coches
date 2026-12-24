// Catálogo del taller de tuning: qué se puede poner en cada hueco, cómo se llama y cuánto cuesta. Sin dependencias gráficas.
// La forma de cada pieza la da src/cars/tuning.js, y los vinilos src/cars/vinilos.js. La primera opción de cada hueco es la de serie.
// `fx`: lo que cambia de verdad en la física. cd: resistencia; f y r: apoyo delante y detrás; kg: peso; w: kilos por rueda.
const o = (id, name, price = 0, fx) => ({ id, name, price, fx });
export const LOOK = {
  front: { name: 'Delantera', group: 'kit', note: 'Aprieta el morro contra el suelo y ayuda a entrar en las curvas rápidas.', list: [o('serie', 'De serie'), o('labio', 'Labio', 140, { cd: .002, f: .03, kg: 1 }), o('splitter', 'Splitter con tirantes', 420, { cd: .008, f: .10, kg: 3 })] },
  skirts: { name: 'Faldones', group: 'kit', note: 'Cierran el paso del aire por debajo del coche.', list: [o('serie', 'De serie'), o('calle', 'Faldón de calle', 180, { cd: -.003, kg: 4 }), o('circuito', 'Faldón de circuito', 460, { cd: -.006, f: .015, r: .015, kg: 5 })] },
  rear: { name: 'Trasera', group: 'kit', note: 'Ordena el aire que sale por detrás. El difusor pega la zaga al suelo casi sin frenar.', list: [o('serie', 'De serie'), o('faldon', 'Faldón trasero', 160, { cd: -.001, r: .01, kg: 2 }), o('difusor', 'Difusor con aletas', 480, { cd: -.004, r: .08, kg: 4 })] },
  spoiler: { name: 'Alerón', group: 'kit', note: 'Cuanto más grande, más sujeta la zaga en curva rápida y más velocidad punta quita.', list: [o('serie', 'De serie'), o('labio', 'Prolongación de techo', 130, { cd: -.003, r: .03, kg: 1 }), o('cola', 'Cola de pato', 290, { cd: .002, r: .06, kg: 2 }), o('techo', 'Alerón de rally', 390, { cd: .010, r: .12, kg: 3 }), o('curvo', 'Alerón curvado', 720, { cd: .014, r: .15, kg: 4 }), o('marco', 'Alerón de marco', 760, { cd: .015, r: .16, kg: 5 }), o('tramo', 'Alerón de tramo', 830, { cd: .017, r: .18, kg: 5 }), o('gt', 'Alerón GT', 890, { cd: .022, r: .23, kg: 6 }), o('calado', 'Alerón de circuito', 940, { cd: .022, r: .24, kg: 6 }), o('evo', 'Alerón de rally alto', 990, { cd: .025, r: .26, kg: 6 }), o('cuello', 'Alerón con soportes altos', 1050, { cd: .026, r: .28, kg: 7 }), o('cisne', 'Alerón de cuello de cisne', 1180, { cd: .024, r: .30, kg: 6 })] },
  hood: { name: 'Capó', group: 'kit', note: 'Saca el aire caliente del motor. Es de fibra y pesa menos que el de chapa.', list: [o('serie', 'De serie'), o('nervio', 'Con nervios', 260, { kg: -3 }), o('rejillas', 'Con rejillas', 390, { cd: .002, f: .02, kg: -5 }), o('toma', 'Con toma de aire', 480, { cd: .005, kg: -5 })] },
  arches: { name: 'Aletas', group: 'kit', note: 'Tapan las ruedas más separadas y dan aspecto de coche de rally.', list: [o('serie', 'De serie'), o('anchas', 'Ensanchadas', 640, { cd: .008, kg: 5 })] },
  tips: { name: 'Cola de escape', group: 'kit', note: 'Solo el remate que se ve. El sonido y los CV dependen del escape del taller.', list: [o('serie', 'De serie'), o('bote', 'Silencioso deportivo', 220, { kg: 2 }), o('doble', 'Doble salida', 260, { kg: 1 }), o('central', 'Doble salida central', 380, { kg: 2 }), o('cuatro', 'Cuatro salidas', 560, { kg: 3 })] },
  kit: { name: 'Acabado del kit', group: 'kit', note: 'De qué son las piezas que has añadido.', list: [o('negro', 'Negro satinado'), o('color', 'Color del coche', 220), o('carbono', 'Fibra de carbono', 750, { kg: -4 })] },
  design: { name: 'Llantas', group: 'ruedas', note: 'Una llanta ligera gira y frena con menos esfuerzo y copia mejor los baches.', list: [o('serie', 'De serie'), o('estrella', 'Estrella', 480), o('ocho', 'Ocho radios', 460), o('doble', 'Radio doble', 540, { w: -.3 }), o('turbina', 'Turbina', 520), o('petalo', 'Pétalos', 530, { w: .4 }), o('rally', 'Rally de cinco radios', 610, { w: -.8 }), o('cuatro', 'Cuatro puntas doradas', 640, { w: -.3 }), o('ventanas', 'Clásica de competición', 650, { w: -.6 }), o('cruzada', 'Radios cruzados', 690, { w: -.4 }), o('tuerca', 'Estrella con garganta', 720), o('brujula', 'Ocho puntas doradas', 760, { w: -.4 }), o('disco', 'Disco cerrado', 780, { cd: -.005, w: .3 }), o('tramo', 'Turbina de tramos', 820, { w: -.7 }), o('nueve', 'Nueve radios', 860, { w: -1 }), o('radial', 'Radios en Y', 900, { w: -1 }), o('remaches', 'Malla con remaches', 940, { w: -.5 }), o('malla', 'Malla dorada', 980, { w: -.7 }), o('garganta', 'Garganta honda', 1020, { w: -.6 }), o('multi', 'Multirradio dorada', 1040, { w: -.8 }), o('seis', 'Seis radios forjada', 1240, { w: -1.9 }), o('competicion', 'Competición ultraligera', 1390, { w: -2.2 })] },
  rims: { name: 'Color de llanta', group: 'ruedas', note: 'Pinta la llanta entera de un color.', list: [o('serie', 'De serie'), o('negro', 'Negras', 240), o('blanco', 'Blancas', 240), o('antracita', 'Antracita', 240), o('oro', 'Doradas', 290), o('bronce', 'Bronce', 290), o('rojo', 'Rojas', 240)] },
  calipers: { name: 'Pinzas de freno', group: 'ruedas', note: 'Pintura de alta temperatura para que se vean detrás de la llanta.', list: [o('serie', 'De serie'), o('rojo', 'Rojas', 90), o('amarillo', 'Amarillas', 90), o('azul', 'Azules', 90), o('oro', 'Doradas', 120)] },
  neon: { name: 'Neón', group: 'ruedas', note: 'Tubos de luz bajo el coche. Lucen más con poca luz.', list: [o('serie', 'Sin neón'), o('azul', 'Azul', 420), o('verde', 'Verde', 420), o('rojo', 'Rojo', 420), o('morado', 'Morado', 420), o('naranja', 'Naranja', 420), o('blanco', 'Blanco', 420)] },
  tint: { name: 'Lunas', group: 'ruedas', note: 'Lámina de color en los cristales.', list: [o('serie', 'De serie'), o('claras', 'Sin tintar', 60), o('oscuras', 'Tintadas', 150)] },
  finish: { name: 'Acabado', group: 'color', note: 'Cómo brilla la pintura.', list: [o('brillo', 'Brillo'), o('satinado', 'Satinado', 420), o('mate', 'Mate', 520), o('perlado', 'Perlado', 780), o('cromo', 'Cromado', 2100)] },
  hoodSkin: { name: 'Pintura del capó', group: 'color', note: 'El capó, del color del coche o a contraste.', list: [o('color', 'Como el coche'), o('negro', 'Negro', 110), o('carbono', 'Fibra de carbono', 620)] },
  roofSkin: { name: 'Pintura del techo', group: 'color', note: 'El techo, del color del coche o a contraste.', list: [o('color', 'Como el coche'), o('negro', 'Negro', 110), o('blanco', 'Blanco', 110), o('carbono', 'Fibra de carbono', 580)] },
  wrap: { name: 'Vinilo', group: 'color', note: 'Dibujo en dos tonos que cubre la carrocería.', list: [o('nada', 'Sin vinilo'), o('bandas', 'Dos bandas', 180), o('banda', 'Banda a un lado', 150), o('lateral', 'Franja lateral', 130), o('bicolor', 'Dos colores', 340), o('cierzo', 'Cierzo', 320), o('barras', 'Barras de Aragón', 290), o('rally', 'Rally', 380), o('cuadros', 'Cuadros', 310), o('picos', 'Picos', 330), o('llamas', 'Llamas', 350), o('tribal', 'Tribal', 330), o('salpicado', 'Salpicado', 300)] },
};
export const SLOTS = Object.keys(LOOK), PAINT = 350, NUMBER = 40;
/** Aspecto de fábrica. `c1` y `c2`: colores del vinilo; `num`: dorsal, 0 sin él. */
export const stockLook = () => ({ ...Object.fromEntries(SLOTS.map(k => [k, LOOK[k].list[0].id])), c1: '#f4f4f0', c2: '#111315', num: 0 });
const HEX = /^#[0-9a-f]{6}$/i;
/** Solo valores que existen: lo guardado puede venir de otra versión. Devuelve undefined si está todo de serie. */
export function cleanLook(raw) {
  const L = stockLook(); if (!raw || typeof raw !== 'object') return undefined;
  for (const k of SLOTS) if (LOOK[k].list.some(q => q.id === raw[k])) L[k] = raw[k]; for (const k of ['c1', 'c2']) if (HEX.test(raw[k])) L[k] = raw[k];
  if (Number.isInteger(raw.num) && raw.num > 0 && raw.num < 100) L.num = raw.num; return plain(L) ? undefined : L;
}
export const plain = L => !L || !L.num && SLOTS.every(k => L[k] === LOOK[k].list[0].id);
export const option = (slot, id) => LOOK[slot].list.find(q => q.id === id) || LOOK[slot].list[0];
/** Lo que cambia la conducción con ese aspecto, en el formato del motor de física; nada si no cambia. */
export function kitOf(L) {
  if (!L) return undefined; const k = { cd: 0, clFront: 0, clRear: 0, kg: 0, position: .5, wheelKg: 0 }; let back = 0, any = false; const bare = !['front', 'skirts', 'rear', 'spoiler', 'hood', 'arches'].some(s => L[s] !== 'serie');
  for (const s of SLOTS) { const q = option(s, L[s]).fx; if (!q || s === 'kit' && bare) continue; any = true; k.cd += q.cd || 0; k.clFront += q.f || 0; k.clRear += q.r || 0; k.wheelKg += q.w || 0; k.kg += q.kg || 0; back += (q.kg || 0) * ({ front: 0, hood: .1, spoiler: 1, rear: 1, tips: 1 }[s] ?? .5); }
  if (!any) return undefined; k.position = k.kg ? Math.max(0, Math.min(1, back / k.kg)) : .5; return k;
}
/** Estilo del coche, de 0 a 100: con más piezas a la vista, más gente se acerca en los actos. */
export const styleOf = L => !L ? 0 : Math.round(100 * (1 - Math.exp(-SLOTS.reduce((n, s) => n + option(s, L[s]).price, 0) / 3600)));
export const turnLook = (L, slot, d) => { const K = LOOK[slot].list, i = K.findIndex(q => q.id === L[slot]); return { ...L, [slot]: K[(i + d + K.length) % K.length].id }; };
/** Aspecto de un rival de la carrera: siempre el mismo para el mismo hueco. */
export function rivalLook(slot) {
  const L = stockLook(), pick = (k, n) => LOOK[k].list[n % LOOK[k].list.length].id; if (slot % 3 === 0) return { ...L, num: 10 + slot * 7 };
  return { ...L, num: 3 + slot * 11, wrap: pick('wrap', 1 + slot * 5 % 12), c1: ['#f4f4f0', '#111315', '#e02d1b', '#ffc73a'][slot % 4], c2: ['#e02d1b', '#f4f4f0', '#111315', '#1a4fa8'][slot % 4], spoiler: pick('spoiler', slot), front: pick('front', slot), skirts: pick('skirts', slot + 1), rims: pick('rims', slot), design: pick('design', slot * 3), hood: pick('hood', slot + 2) };
}
