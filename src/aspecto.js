// Catálogo del taller de tuning: qué se puede poner en cada hueco, cómo se llama y cuánto cuesta. Sin dependencias gráficas.
// La forma de cada pieza la da src/cars/tuning.js, y los vinilos src/cars/vinilos.js. La primera opción de cada hueco es la de serie.
const o = (id, name, price = 0) => ({ id, name, price });
export const LOOK = {
  front: { name: 'Delantera', group: 'kit', list: [o('serie', 'De serie'), o('labio', 'Labio', 140), o('splitter', 'Splitter con tirantes', 420)] },
  skirts: { name: 'Faldones', group: 'kit', list: [o('serie', 'De serie'), o('calle', 'Faldón de calle', 180), o('circuito', 'Faldón de circuito', 460)] },
  rear: { name: 'Trasera', group: 'kit', list: [o('serie', 'De serie'), o('faldon', 'Faldón trasero', 160), o('difusor', 'Difusor con aletas', 480)] },
  spoiler: { name: 'Alerón', group: 'kit', list: [o('serie', 'De serie'), o('labio', 'Prolongación de techo', 130), o('techo', 'Alerón de rally', 390), o('gt', 'Alerón GT', 890), o('curvo', 'Alerón curvado', 720), o('calado', 'Alerón de circuito', 940), o('cuello', 'Alerón con soportes altos', 1050), o('cisne', 'Alerón de cuello de cisne', 1180)] },
  hood: { name: 'Capó', group: 'kit', list: [o('serie', 'De serie'), o('nervio', 'Con nervios', 260), o('rejillas', 'Con rejillas', 390), o('toma', 'Con toma de aire', 480)] },
  arches: { name: 'Aletas', group: 'kit', list: [o('serie', 'De serie'), o('anchas', 'Ensanchadas', 640)] },
  kit: { name: 'Acabado del kit', group: 'kit', list: [o('negro', 'Negro satinado'), o('color', 'Color del coche', 220), o('carbono', 'Fibra de carbono', 750)] },
  finish: { name: 'Acabado', group: 'color', list: [o('brillo', 'Brillo'), o('satinado', 'Satinado', 420), o('mate', 'Mate', 520), o('perlado', 'Perlado', 780), o('cromo', 'Cromado', 2100)] },
  hoodSkin: { name: 'Pintura del capó', group: 'color', list: [o('color', 'Como el coche'), o('negro', 'Negro', 110), o('carbono', 'Fibra de carbono', 620)] },
  roofSkin: { name: 'Pintura del techo', group: 'color', list: [o('color', 'Como el coche'), o('negro', 'Negro', 110), o('blanco', 'Blanco', 110), o('carbono', 'Fibra de carbono', 580)] },
  design: { name: 'Modelo de llanta', group: 'color', list: [o('serie', 'De serie'), o('estrella', 'Estrella', 480), o('ocho', 'Ocho radios', 460), o('doble', 'Radio doble', 540), o('turbina', 'Turbina', 520), o('cruzada', 'Radios cruzados', 690), o('malla', 'Malla dorada', 980), o('multi', 'Multirradio dorada', 1040)] },
  rims: { name: 'Color de llanta', group: 'color', list: [o('serie', 'De serie'), o('negro', 'Negras', 240), o('blanco', 'Blancas', 240), o('antracita', 'Antracita', 240), o('oro', 'Doradas', 290), o('bronce', 'Bronce', 290), o('rojo', 'Rojas', 240)] },
  tint: { name: 'Lunas', group: 'color', list: [o('serie', 'De serie'), o('claras', 'Sin tintar', 60), o('oscuras', 'Tintadas', 150)] },
  wrap: { name: 'Vinilo', group: 'vinilo', list: [o('nada', 'Sin vinilo'), o('bandas', 'Dos bandas', 180), o('banda', 'Banda a un lado', 150), o('lateral', 'Franja lateral', 130), o('bicolor', 'Dos colores', 340), o('cierzo', 'Cierzo', 320), o('barras', 'Barras de Aragón', 290), o('rally', 'Rally', 380), o('cuadros', 'Cuadros', 310), o('picos', 'Picos', 330), o('llamas', 'Llamas', 350), o('tribal', 'Tribal', 330), o('salpicado', 'Salpicado', 300)] },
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
export const turnLook = (L, slot, d) => { const K = LOOK[slot].list, i = K.findIndex(q => q.id === L[slot]); return { ...L, [slot]: K[(i + d + K.length) % K.length].id }; };
/** Aspecto de un rival de la carrera: siempre el mismo para el mismo hueco. */
export function rivalLook(slot) {
  const L = stockLook(), pick = (k, n) => LOOK[k].list[n % LOOK[k].list.length].id; if (slot % 3 === 0) return { ...L, num: 10 + slot * 7 };
  return { ...L, num: 3 + slot * 11, wrap: pick('wrap', 1 + slot * 5 % 12), c1: ['#f4f4f0', '#111315', '#e02d1b', '#ffc73a'][slot % 4], c2: ['#e02d1b', '#f4f4f0', '#111315', '#1a4fa8'][slot % 4], spoiler: pick('spoiler', slot), front: pick('front', slot), skirts: pick('skirts', slot + 1), rims: pick('rims', slot), design: pick('design', slot * 3), hood: pick('hood', slot + 2) };
}
