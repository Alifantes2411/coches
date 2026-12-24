// Tienda de piezas: qué hay en cada estante, qué se prueba al mirar cada pieza y qué cambia en el coche. Sin dependencias gráficas.
import { COMPONENTS } from '../engine/index.ts';
import * as CR from './carrera.js';
import * as PARTS from './parts.js';
import { LOOK, kitOf, styleOf } from './aspecto.js';
const PALETTE = [['Rojo', '#b0060d'], ['Negro', '#08090b'], ['Blanco', '#eceded'], ['Plata', '#9ea4aa'], ['Gris', '#3d4248'], ['Azul', '#1a4fa8'], ['Azul claro', '#4f9fd0'], ['Verde', '#0f5a34'], ['Amarillo', '#e0b008'], ['Naranja', '#d9560c']];
const TONES = [['Blanco', '#f4f4f0'], ['Negro', '#111315'], ['Rojo', '#e02d1b'], ['Amarillo', '#ffc73a'], ['Azul', '#1a4fa8'], ['Azul claro', '#4f9fd0'], ['Verde', '#0f7a3c'], ['Naranja', '#e8640c'], ['Rosa', '#e0408a'], ['Plata', '#a8adb2']];
const ABOUT = { airFilter: 'Deja respirar mejor al motor.', exhaust: 'Saca antes los gases y cambia el sonido del coche.', ecu: 'Manda en la inyección y en el corte de revoluciones.', turbo: 'Mete aire a presión. Es lo que más CV da, y con más presión tarda más en responder.', weight: 'Con menos kilos corre más, frena antes y gira mejor.', gearbox: 'Con marchas más juntas el motor no cae de vueltas entre una y otra.', differential: 'Reparte la fuerza entre las dos ruedas para que no patine la de dentro al salir de la curva.', suspension: 'Cuanto más dura y baja, menos se inclina el coche. En tramos rotos conviene la blanda.', tyres: 'Lo que más cambia el agarre en curva y la frenada.', brakes: 'Frenan en menos metros y aguantan más vueltas sin calentarse.' };
const NOTE = {
  AirFilter_Stock: 'Caja de aire cerrada. Silenciosa.', AirFilter_Sport: 'Cono de algodón con más paso de aire.', Exhaust_Stock: 'Silencioso y pesado.', Exhaust_Sport: 'Línea más ancha y sonido más grave.', Exhaust_Titanium: 'Línea completa de titanio con cuatro salidas. La más ligera.',
  ECU_Stock: 'El programa original del fabricante.', ECU_Remap_Stage1: 'El mismo aparato con un programa más atrevido.', ECU_Standalone_Stage2: 'Centralita de competición, ajustada a tu motor.', Turbo_None: 'Tu motor, sin turbo añadido.', Turbo_Kit_LowBoost: 'Turbo pequeño: responde pronto y no castiga el motor.', Turbo_Kit_HighBoost: 'Turbo grande: empuja tarde, pero muy fuerte.',
  Weight_Stock: 'Con todos sus asientos y su aislante.', Weight_Reduction_Stage1: 'Fuera los asientos de atrás y dentro un baquet.', Weight_Reduction_Stage2: 'Además, puertas y capó de fibra.', Weight_Reduction_Stage3: 'Interior vacío con jaula de seguridad.',
  Gearbox_5MT_Stock: 'Cinco marchas de calle.', Gearbox_6MT_Stock: 'Una marcha más, con saltos más cortos.', Gearbox_6MT_CloseRatio: 'Seis marchas muy juntas, de competición.', Gearbox_DCT_Sport: 'Dos embragues: cambia casi sin cortar el empuje. Pesa más.',
  Diff_Open_Stock: 'Si una rueda patina, se pierde la fuerza.', Diff_Helical_Torsen: 'De engranajes. Suave y siempre atento.', Diff_Clutch_1_5Way: 'De discos. Bloquea al acelerar y algo al frenar.', Diff_Clutch_2Way: 'De discos. Bloquea igual al acelerar y al frenar.', Diff_Active_AWD_Rally: 'Manda la fuerza a las ruedas que agarran.',
  Susp_Comfort_Soft: 'Blanda y alta. Se traga los baches.', Susp_OEM_Sport: 'La deportiva que montaba el fabricante.', Susp_Street_Lowering: 'Muelles más cortos: baja el coche unos centímetros.', Susp_Coilover_Track: 'Altura regulable. Muy firme, para circuito.', Susp_Rally_Gravel: 'Alta y con mucho recorrido, para tierra.',
  Tire_Eco_Hard: 'Dura mucho y agarra poco.', Tire_AllSeason: 'Se defiende con lluvia.', Tire_Comfort_Standard: 'La que trae casi cualquier coche.', Tire_Sport_Street: 'Buen agarre en seco y en mojado.', Tire_SemiSlick_Track: 'Casi lisa. Mucho agarre en seco y poco con agua.', Tire_Slick_Race: 'Lisa, de carreras. Con lluvia patina muchísimo.', Tire_Rally_Gravel: 'Tacos para tierra. En asfalto agarra menos.',
  Brakes_DrumRear_Stock: 'Disco delante y tambor detrás.', Brakes_Disc_OEM: 'Cuatro discos de fábrica.', Brakes_Sport_Slotted: 'Discos rayados con pastillas deportivas.', Brakes_BigBrake_4Piston: 'Discos grandes con pinzas de cuatro pistones.',
};
const KNOB = { rideHeightMm: 'Más bajo gira mejor. Más alto pasa mejor los baches.', frontBias: 'Más delante es más estable. Más atrás ayuda a girar frenando.', preloadNm: 'Con más precarga tracciona mejor y le cuesta más girar.' };
export const SHOPS = { 'c-taller': 'Taller', 'c-tuning': 'Taller de tuning' };
const look = (D, q) => ({ ...D, look: { ...D.look, ...q } }), stop = v => Math.round(v * 1000) / 1000;
/** Estantes de una tienda para el coche del borrador: {key, name, note, now} */
export function shelves(D, page) {
  if (page === 'c-taller') return [...PARTS.ROWS.filter(([s]) => { const c = PARTS.choices(D.id, D.build, s); return c.list.length > 1; }).map(([s, name]) => ({ key: 'part:' + s, name, note: ABOUT[s] })), ...Object.keys(PARTS.knobs(D.id, D.build)).map(k => ({ key: 'knob:' + k, name: PARTS.SETTINGS[k][0], note: KNOB[k] }))];
  const L = D.look, order = ['spoiler', 'front', 'skirts', 'rear', 'hood', 'arches', 'tips', 'kit', 'design', 'rims', 'calipers', 'neon', 'tint', 'color', 'finish', 'hoodSkin', 'roofSkin', 'wrap', 'c1', 'c2', 'num'], own = { color: ['Pintura', 'Color de toda la carrocería.'], c1: ['Primer tono del vinilo', 'Color principal del dibujo.'], c2: ['Segundo tono del vinilo', 'Color de los detalles del dibujo.'], num: ['Dorsal', 'Tu número en las puertas y en el techo.'] };
  return order.filter(k => !['c1', 'c2'].includes(k) || !['nada', 'barras'].includes(L.wrap)).map(k => ({ key: k, name: own[k]?.[0] || LOOK[k].name, note: own[k]?.[1] || LOOK[k].note }));
}
/** Lo que hay en un estante: {id, name, note, put(borrador)} y, si no lleva foto, el texto grande `big`. */
export function goods(D, key) {
  const [a, b] = key.split(':'); if (a === 'part') return PARTS.choices(D.id, D.build, b).list.map(p => ({ id: p, name: COMPONENTS[p].name, note: NOTE[p] || '', put: d => ({ ...d, build: PARTS.withPart(d.id, d.build, b, p) }) }));
  if (a === 'knob') { const q = PARTS.knobs(D.id, D.build)[b]; if (!q) return []; return Array.from({ length: Math.round((q.max - q.min) / q.step) + 1 }, (_, i) => stop(q.min + i * q.step)).map(v => ({ id: v, name: v === stop(q.default) ? 'De serie' : 'Reglaje', big: PARTS.SETTINGS[b][1](v), note: '', put: d => { const n = PARTS.knobs(d.id, d.build)[b]; return { ...d, build: PARTS.turnKnob(d.id, d.build, b, (v - n.value) / n.step) }; } })); }
  if (a === 'num') return Array.from({ length: 100 }, (_, i) => ({ id: i, name: i ? 'Dorsal' : 'Sin dorsal', big: i ? String(i) : '–', note: '', put: d => look(d, { num: i }) }));
  if (a === 'color' || a === 'c1' || a === 'c2') { const now = a === 'color' ? D.color : D.look[a], K = a === 'color' ? PALETTE : TONES, put = c => d => a === 'color' ? { ...d, color: c } : look(d, { [a]: c }); return [...K.map(([name, c]) => ({ id: c, name, note: '', color: c, put: put(c) })), { id: 'otro', name: 'Otro color', note: 'Elige cualquier tono.', any: K.some(p => p[1] === now) ? '#777777' : now, make: put, put: put(now) }]; }
  return LOOK[a].list.map(q => ({ id: q.id, name: q.name, note: '', put: d => look(d, { [a]: q.id }) }));
}
/** Cuál de los de un estante lleva el borrador. */
export function wearing(D, key) { const [a, b] = key.split(':'); if (a === 'part') return PARTS.choices(D.id, D.build, b).now; if (a === 'knob') return stop(PARTS.knobs(D.id, D.build)[b]?.value); const v = a === 'color' ? D.color : D.look[a]; return ['color', 'c1', 'c2'].includes(a) && !(a === 'color' ? PALETTE : TONES).some(p => p[1] === v) ? 'otro' : v; }
/** Situación de una pieza: montada, tuya, a la venta o fuera de lo que aguanta el motor. `D0`: el coche como está; `D`: con la pieza puesta. */
export function offer(C, D0, D) {
  const b = CR.bill(C, D.id, D), hp = CR.powerOf(D.id, D.build), max = CR.limitOf(D.id); if (!b.changed) return { state: 'on', text: 'Montado', price: 0 }; if (hp > max) return { state: 'over', text: 'No se puede', price: b.total, why: `Este motor aguanta ${max} CV y así tendría ${hp}.` };
  if (b.total) return { state: b.total > C.money ? 'poor' : 'sale', text: '', price: b.total, lack: Math.max(0, b.total - C.money) }; return { state: 'mine', text: b.items.some(q => q.key && C.owned[D.id].includes(q.key)) ? 'Ya es tuyo' : b.items.length ? 'De serie' : 'Gratis', price: 0 };
}
/** Montaje completo de un borrador, con lo que aportan las piezas de carrocería. */
export function worn(D) { const kit = kitOf(D.look); return kit ? { ...D.build, kit } : D.build; }
const BARS = [['hp', 'Potencia', ' CV', 0, 0, 1], ['kg', 'Peso', ' kg', 0, 1500, 720], ['sprint', '0-100 km/h', ' s', 1, 17, 4], ['top', 'Velocidad punta', ' km/h', 0, 130, 250], ['grip', 'Agarre en curva', ' g', 2, .65, 1.45], ['stop', 'Frenada desde 100', ' m', 1, 56, 28], ['style', 'Estilo', '', 0, 0, 100]];
const sheet = D => { const b = worn(D); return { ...PARTS.sheetOf(D.id, b), ...PARTS.roadOf(D.id, b), hp: CR.powerOf(D.id, D.build), style: styleOf(D.look) }; };
/** Barras de cómo queda el coche: `a` y `b`, de 0 a 1, antes y después (más larga, mejor), con la potencia sobre el límite `cap` de tu categoría; `diff` con el signo de la cifra y `good` si mejora. */
export function effects(D0, D, cap) {
  const x = sheet(D0), y = sheet(D), max = Math.max(Math.min(CR.limitOf(D.id), cap || 999), y.hp); return BARS.map(([k, name, unit, dec, lo, hi]) => { if (k === 'hp') hi = max; const t = v => Math.max(.02, Math.min(1, (v - lo) / (hi - lo))), r = v => +v.toFixed(dec), d = r(r(y[k]) - r(x[k])); return { k, name, unit, dec, value: r(y[k]), diff: d, good: d ? (d > 0) === hi > lo : null, a: d ? t(x[k]) : t(y[k]), b: t(y[k]), max: k === 'hp' ? Math.min(CR.limitOf(D.id), cap || 999) : null }; });
}
/** Aviso si con la pieza el coche se pasa del límite de tu categoría, o si vuelve a entrar en él. */
export function classMove(C, D0, D) { const c = CR.catOf(C.cat), a = CR.powerOf(D0.id, D0.build), b = CR.powerOf(D.id, D.build); return b > c.max ? `<b class="ojo">Con ${b} CV pasas de los ${c.max} de ${c.name}: no podrías correr.</b>` : a > c.max ? `Vuelves a cumplir el límite de ${c.name}, ${c.max} CV.` : ''; }
// ---------- fotos ----------
const BARE = { spoiler: 'wing', tips: 'tip', design: 'rim', calipers: 'cal' };
/** Qué se fotografía para la tarjeta de una pieza: {solo: 'tipo:id'} suelta o {car: aspecto, color} puesta en el coche. */
export function photo(D, key, g) {
  const [a, b] = key.split(':'); if (g.big) return null; if (a === 'part') return { solo: 'part:' + g.id }; if (a === 'knob') return { solo: { rideHeightMm: 'part:Susp_Coilover_Track', frontBias: 'part:Brakes_BigBrake_4Piston', preloadNm: 'part:Diff_Clutch_2Way' }[b] };
  if (BARE[a]) return { solo: `${BARE[a]}:${g.id}` + (a === 'design' || a === 'spoiler' ? ':' + D.id : '') }; const d = g.put(D); return { car: d.look, color: d.color, slot: a };
}
/** La foto del estante: lo que llevas o, si va de serie y no hay nada que enseñar, una pieza de muestra. */
export function shelfPhoto(D, key) { const [a] = key.split(':'), L = goods(D, key), now = L.find(g => g.id === wearing(D, key)) || L[0]; if (a === 'knob') return photo(D, key, {}); if (a === 'num') return { car: { ...D.look, num: D.look.num || 7 }, color: D.color, slot: 'num' }; const bare = { spoiler: 'gt', tips: 'doble', front: 'splitter', skirts: 'circuito', rear: 'difusor', hood: 'toma', arches: 'anchas', calipers: 'rojo', neon: 'azul', wrap: 'bandas' }[a], id = now.id === L[0].id && bare ? bare : now.id === 'Turbo_None' ? 'Turbo_Kit_LowBoost' : now.id === 'Weight_Stock' ? 'Weight_Reduction_Stage1' : now.id; return photo(D, key, L.find(g => g.id === id) || { ...now, id }); }
/** Nombre de lo que lleva puesto. */
export const nowName = (D, key) => { const g = goods(D, key).find(g => g.id === wearing(D, key)); return g ? key.startsWith('knob') ? g.big : key === 'num' ? D.look.num ? String(D.look.num) : 'Sin dorsal' : g.name : ''; };

