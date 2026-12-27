// Tienda de piezas: qué hay en cada estante, qué se prueba al mirar cada pieza y qué cambia en el coche. Sin dependencias gráficas.
import { COMPONENTS } from '../engine/index.ts';
import * as CR from './carrera.js';
import * as PARTS from './parts.js';
import { LOOK, kitOf, styleOf } from './aspecto.js';
import { OWN_TONE, TONE, TONES as PARTS_OF, WRAP_PARTS, toneName } from './aspecto.js';
import { electric } from './catalogo.js';
const PALETTE = [['Rojo', '#b0060d'], ['Negro', '#08090b'], ['Blanco', '#eceded'], ['Plata', '#9ea4aa'], ['Gris', '#3d4248'], ['Azul', '#1a4fa8'], ['Azul claro', '#4f9fd0'], ['Verde', '#0f5a34'], ['Amarillo', '#e0b008'], ['Naranja', '#d9560c'], ['Burdeos', '#4a0a16'], ['Azul noche', '#0b1a3a'], ['Turquesa', '#0c8a8c'], ['Verde lima', '#7fb81a'], ['Verde oliva', '#4a5226'], ['Morado', '#4b1a86'], ['Rosa', '#d8558f'], ['Bronce', '#7a5230'], ['Arena', '#c2ab7c'], ['Crema', '#e6dcc0']];
const TONES = [['Blanco', '#f4f4f0'], ['Negro', '#111315'], ['Rojo', '#e02d1b'], ['Amarillo', '#ffc73a'], ['Azul', '#1a4fa8'], ['Azul claro', '#4f9fd0'], ['Verde', '#0f7a3c'], ['Naranja', '#e8640c'], ['Rosa', '#e0408a'], ['Plata', '#a8adb2'], ['Turquesa', '#12b5b0'], ['Verde lima', '#a6e022'], ['Morado', '#6a2bc0'], ['Gris', '#4a4f55'], ['Dorado', '#c89a3c'], ['Bronce', '#8a5a34']];
const NEON = [['Azul', '#1f6bff'], ['Cian', '#00e0ff'], ['Turquesa', '#18ffc0'], ['Verde', '#22ff5a'], ['Lima', '#b4ff1a'], ['Amarillo', '#ffd21a'], ['Naranja', '#ff7a10'], ['Rojo', '#ff1c12'], ['Rosa', '#ff2fa0'], ['Morado', '#a12bff'], ['Blanco', '#dfe9ff']];
const GLASS = [['Humo', '#101418'], ['Azul', '#0c2f6b'], ['Turquesa', '#0a5560'], ['Verde', '#0d4a2a'], ['Bronce', '#5a3510'], ['Ámbar', '#8a5a08'], ['Rojo', '#6b0d12'], ['Rosa', '#7a1f52'], ['Morado', '#3a1266'], ['Plata', '#8a949c']];
const BEAM = [['Azul hielo', '#8fd0ff'], ['Azul', '#4f8cff'], ['Morado', '#b07bff'], ['Verde', '#8dffb0'], ['Rosa', '#ff9ad0'], ['Ámbar', '#ffb84a'], ['Rojo', '#ff6a5a']];
/** Muestrario de cada zona. */
const shades = k => k === 'color' ? PALETTE : /^n/.test(k) ? NEON : k === 'ct' ? GLASS : k === 'cb' ? BEAM : TONES;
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
export const SHOPS = { 'l-tuning': 'Personalizar', 'c-taller': 'Taller', 'c-tuning': 'Taller de tuning' };
const look = (D, q) => ({ ...D, look: { ...D.look, ...q } }), stop = v => Math.round(v * 1000) / 1000;
/** Apartados del taller de tuning. Los huecos de color solo salen cuando pintan algo: cada parte lleva el suyo. */
export const DEPTS = {
  carroceria: ['Carrocería', ['spoiler', 'front', 'skirts', 'rear', 'hood', 'arches', 'roof', 'tips']], ruedas: ['Ruedas', ['design', 'rims', 'cw', 'calipers', 'cc']], luces: ['Luces y neón', ['neon', 'nx', 'n1', 'n2', 'n3', 'n4', 'n5', 'glow', 'lights', 'beam', 'cb']],
  cristales: ['Cristales', ['tint', 'ct', 'wind']], pintura: ['Pintura', ['color', 'finish', 'kit', 'ck', ...Object.keys(OWN_TONE), 'hoodSkin', 'ch', 'roofSkin', 'cr']], vinilos: ['Vinilos', ['wrap', 'c1', 'c2', 'c3', 'c4', 'num', 'plate', 'cd', 'cn']],
};
const ZONES = ['n1', 'n2', 'n3', 'n4', 'n5'], isTone = k => k === 'color' || k === 'nx' || k in TONE;
const OWN = { color: ['Pintura', 'Color de toda la carrocería.'], num: ['Dorsal', 'Tu número en las puertas y en el techo.'], nx: ['Color del neón entero', 'Pone todas las zonas del mismo color. Al lado puedes cambiar cada una.'] };
const TELL = { ck: 'Pinta los accesorios que has añadido, con el mismo acabado que el coche.', cw: 'Pinta las llantas.', cc: 'Pinta las pinzas de freno.', ch: 'Pinta solo el capó.', cr: 'Pinta solo el techo.', cd: 'El fondo del dibujo que lleva el número.', cn: 'Las cifras y los detalles del dorsal.', n1: 'Los tubos de debajo del morro.', n2: 'Los tubos de los faldones.', n3: 'Los tubos de debajo de la zaga.', n4: 'La luz de dentro de los pasos de rueda.', n5: 'La luz que baña los asientos.', ct: 'Tiñe las lunas. Cuanto más oscuro sea el tinte, más cuesta ver el color.', cb: 'Las bombillas de delante.', ...Object.fromEntries(Object.keys(OWN_TONE).map(k => [k, 'Pinta solo este accesorio, gratis y con el mismo acabado que el coche.'])) };
/** Estantes de una tienda para el coche del borrador: {key, name, note}. `dept`: apartado del taller de tuning; sin él, todos. */
export function shelves(D, page, dept) {
  if (page === 'c-taller') return [...PARTS.ROWS.filter(([s]) => { const c = PARTS.choices(D.id, D.build, s); return c.list.length > 1; }).map(([s, name]) => ({ key: 'part:' + s, name, note: ABOUT[s] })), ...Object.keys(PARTS.knobs(D.id, D.build)).map(k => ({ key: 'knob:' + k, name: PARTS.SETTINGS[k][0], note: KNOB[k] }))];
  const L = D.look, zones = ZONES.filter(k => TONE[k].on(L)), show = k => k === 'tips' ? !electric(D.id) : k === 'nx' ? zones.length > 1 : k === 'glow' ? L.neon !== 'serie' : k === 'kit' ? Object.values(OWN_TONE).some(q => L[q[0]] !== 'serie') : k === 'plate' ? L.num > 0 : !TONE[k] || TONE[k].on(L);
  return (DEPTS[dept] ? DEPTS[dept][1] : Object.values(DEPTS).flatMap(q => q[1])).filter(show).map(k => ({ key: k, name: OWN[k]?.[0] || (TONE[k] ? toneName(L, k) : LOOK[k].name), note: OWN[k]?.[1] || TELL[k] || (TONE[k] ? `Color de esta parte del vinilo ${LOOK.wrap.list.find(q => q.id === L.wrap).name.toLowerCase()}.` : LOOK[k].note) }));
}
/** Apartado en el que está un estante. */
export const deptOf = key => Object.keys(DEPTS).find(d => DEPTS[d][1].includes(key));
const toneNow = (D, a) => a === 'color' ? D.color : a === 'nx' ? (L => L.every(c => c === L[0]) ? L[0] : null)(ZONES.filter(k => TONE[k].on(D.look)).map(k => D.look[k])) : D.look[a];
/** Aviso de que esa opción abre un estante de color. */
const NEXT = { kit: 'propio', rims: 'propio', calipers: 'propio', hoodSkin: 'propio', roofSkin: 'propio', beam: 'propio' }, GLOW = { fijo: 'Fijo', pulso: 'Late', ritmo: 'Motor', alterno: 'Zonas', giro: 'Gira', arco: 'Arcoíris' };
const tip = (a, id) => NEXT[a] === id ? 'Al montarlo eliges el color.' : a === 'neon' && id !== 'serie' ? 'Al montarlo eliges el color de cada zona y cómo se mueve la luz.' : a === 'tint' && !['serie', 'claras'].includes(id) ? 'Al montarlo eliges el color de la lámina.' : a === 'wrap' && WRAP_PARTS[id] ? `Lleva ${WRAP_PARTS[id].length} colores, y eliges cada uno: ${WRAP_PARTS[id].join(', ').toLowerCase().replace(/, ([^,]*)$/, ' y $1')}.` : '';
/** Estantes de color que abre lo que lleva puesto el estante `key`, en el orden en que se eligen. */
export function tonesFor(D, key) {
  const L = D.look, own = Object.keys(OWN_TONE).find(k => OWN_TONE[k][0] === key), zones = ZONES.filter(k => TONE[k].on(L)), one = { kit: 'ck', rims: 'cw', calipers: 'cc', hoodSkin: 'ch', roofSkin: 'cr', beam: 'cb', tint: 'ct', wind: 'ct' }[key];
  return key === 'neon' ? zones.length > 1 ? ['nx'] : zones : key === 'num' ? L.num ? ['plate', 'cd', 'cn'] : [] : key === 'plate' ? ['cd', 'cn'] : key === 'wrap' ? ['c1', 'c2', 'c3', 'c4'].filter(k => TONE[k].on(L)) : own ? TONE[own].on(L) ? [own] : [] : one && TONE[one].on(L) && (key !== 'wind' || L.wind === 'franja') ? [one] : [];
}
/** Lo que hay en un estante: {id, name, note, put(borrador)} y, si no lleva foto, el texto grande `big`. */
export function goods(D, key) {
  const [a, b] = key.split(':'); if (a === 'part') return PARTS.choices(D.id, D.build, b).list.map(p => ({ id: p, name: COMPONENTS[p].name, note: NOTE[p] || '', put: d => ({ ...d, build: PARTS.withPart(d.id, d.build, b, p) }) }));
  if (a === 'knob') { const q = PARTS.knobs(D.id, D.build)[b]; if (!q) return []; return Array.from({ length: Math.round((q.max - q.min) / q.step) + 1 }, (_, i) => stop(q.min + i * q.step)).map(v => ({ id: v, name: v === stop(q.default) ? 'De serie' : 'Reglaje', big: PARTS.SETTINGS[b][1](v), note: '', put: d => { const n = PARTS.knobs(d.id, d.build)[b]; return { ...d, build: PARTS.turnKnob(d.id, d.build, b, (v - n.value) / n.step) }; } })); }
  if (a === 'num') return Array.from({ length: 100 }, (_, i) => ({ id: i, name: i ? 'Dorsal' : 'Sin dorsal', big: i ? String(i) : '–', note: '', put: d => look(d, { num: i }) }));
  if (isTone(a)) { const now = toneNow(D, a), K = shades(a), put = c => d => a === 'color' ? { ...d, color: c } : a === 'nx' ? look(d, Object.fromEntries(ZONES.map(k => [k, c]))) : look(d, { [a]: c }), same = K.some(p => p[1] === now); return [...(OWN_TONE[a] ? [{ id: '', name: 'Como los demás', big: '=', note: 'Del color que hayas puesto a todos los accesorios.', put: put('') }] : []), ...K.map(([name, c]) => ({ id: c, name, note: '', color: c, put: put(c) })), { id: 'otro', name: 'Otro color', note: 'Elige cualquier tono.', any: same || !now ? '#777777' : now, make: put, put: now ? put(now) : d => d }]; }
  return LOOK[a].list.map(q => ({ id: q.id, name: q.name, note: tip(a, q.id), ...(a === 'glow' ? { big: GLOW[q.id] } : {}), put: d => look(d, { [a]: q.id }) }));
}
/** Cuál de los de un estante lleva el borrador. */
export function wearing(D, key) { const [a, b] = key.split(':'); if (a === 'part') return PARTS.choices(D.id, D.build, b).now; if (a === 'knob') return stop(PARTS.knobs(D.id, D.build)[b]?.value); if (!isTone(a)) return D.look[a]; const v = toneNow(D, a); if (v === '') return ''; return shades(a).some(p => p[1] === v) ? v : 'otro'; }
/** Situación de una pieza: montada, tuya, a la venta o fuera de lo que aguanta el motor. `D0`: el coche como está; `D`: con la pieza puesta. */
export function offer(C, D0, D) {
  const b = CR.bill(C, D.id, D), hp = CR.powerOf(D.id, D.build), max = CR.roomOf(C, D.id); if (!b.changed) return { state: 'on', text: 'Montado', price: 0 }; if (hp > max && !C.free) return { state: 'over', text: 'No se puede', price: b.total, why: `Este motor aguanta ${max} CV y así tendría ${hp}.` };
  if (b.lock) return { state: 'over', text: 'Más adelante', price: b.total, why: `${b.lock}.` };
  if (b.total) return { state: b.total > C.money ? 'poor' : 'sale', text: '', price: b.total, lack: Math.max(0, b.total - C.money) }; return { state: 'mine', text: C.free ? 'Gratis' : b.items.some(q => q.own) ? 'Ya es tuyo' : b.items.length ? 'De serie' : 'Gratis', price: 0 };
}
/** Montaje completo de un borrador, con lo que aportan las piezas de carrocería. */
export function worn(D) { const kit = kitOf(D.look); return kit ? { ...D.build, kit } : D.build; }
const BARS = [['hp', 'Potencia', ' CV', 0, 0, 1], ['kg', 'Peso', ' kg', 0, 1500, 720], ['sprint', '0-100 km/h', ' s', 1, 17, 4], ['top', 'Velocidad punta', ' km/h', 0, 130, 250], ['grip', 'Agarre en curva', ' g', 2, .65, 1.45], ['stop', 'Frenada desde 100', ' m', 1, 56, 28], ['style', 'Estilo', '', 0, 0, 100]];
const sheet = D => { const b = worn(D); return { ...PARTS.sheetOf(D.id, b), ...PARTS.roadOf(D.id, b), hp: CR.powerOf(D.id, D.build), style: styleOf(D.look) }; };
/** Barras de cómo queda el coche: `a` y `b`, de 0 a 1, antes y después (más larga, mejor), con la potencia sobre el límite `cap` de tu categoría; `diff` con el signo de la cifra y `good` si mejora. */
export function effects(D0, D, cap) {
  const x = sheet(D0), y = sheet(D), free = cap === Infinity, max = Math.max(free ? 600 : Math.min(CR.limitOf(D.id), cap || 999), y.hp); return BARS.map(([k, name, unit, dec, lo, hi]) => { if (k === 'hp') hi = max; const t = v => Math.max(.02, Math.min(1, (v - lo) / (hi - lo))), r = v => +v.toFixed(dec), d = r(r(y[k]) - r(x[k])); return { k, name, unit, dec, value: r(y[k]), diff: d, good: d ? (d > 0) === hi > lo : null, a: d ? t(x[k]) : t(y[k]), b: t(y[k]), max: k === 'hp' && cap && !free ? Math.min(CR.limitOf(D.id), cap) : null }; });
}
/** Aviso si con la pieza el coche se pasa del límite de tu categoría, o si vuelve a entrar en él. */
export function classMove(C, D0, D) { if (C.free) return ''; const c = CR.catOf(C.cat), a = CR.powerOf(D0.id, D0.build), b = CR.powerOf(D.id, D.build); return b > c.max ? `<b class="ojo">Con ${b} CV pasas de los ${c.max} de ${c.name}: no podrías correr.</b>` : a > c.max ? `Vuelves a cumplir el límite de ${c.name}, ${c.max} CV.` : ''; }
// ---------- fotos ----------
const BARE = { spoiler: 'wing', tips: 'tip', design: 'rim', calipers: 'cal' }, SPOT = { ck: 'kit', cw: 'rims', cc: 'calipers', ch: 'hoodSkin', cr: 'roofSkin', plate: 'num', cd: 'num', cn: 'num', ct: 'tint', cb: 'beam', nx: 'neon', n1: 'neon', n2: 'neonSide', n3: 'neonRear', n4: 'neonSide', n5: 'neonIn', tspoiler: 'trasera', tfront: 'front', tskirts: 'skirts', trear: 'rear', thood: 'hood', tarches: 'arches', troof: 'roof', tlights: 'lights', c1: 'wrap', c2: 'wrap', c3: 'wrap', c4: 'wrap' };
/** Qué se fotografía para la tarjeta de una pieza: {solo: 'tipo:id'} suelta o {car: aspecto, color} puesta en el coche. */
export function photo(D, key, g) {
  const [a, b] = key.split(':'); if (g.big) return null; if (a === 'part') return { solo: 'part:' + g.id }; if (a === 'knob') return { solo: { rideHeightMm: 'part:Susp_Coilover_Track', frontBias: 'part:Brakes_BigBrake_4Piston', preloadNm: 'part:Diff_Clutch_2Way' }[b] };
  if (BARE[a] && !(a === 'calipers' && g.id === 'propio')) return { solo: `${BARE[a]}:${g.id}` + (a === 'design' || a === 'spoiler' ? ':' + D.id : '') }; const d = g.put(D); return { car: d.look, color: d.color, slot: SPOT[a] || a };
}
const SHOW = { spoiler: 'gt', tips: 'doble', front: 'splitter', skirts: 'circuito', rear: 'difusor', hood: 'toma', arches: 'anchas', roof: 'led', lights: 'dos', calipers: 'rojo', neon: 'bajos', tint: 'oscuras', wind: 'franja', beam: 'amarillo', wrap: 'bandas' };
/** La foto del estante: lo que llevas o, si va de serie y no hay nada que enseñar, una pieza de muestra. */
export function shelfPhoto(D, key) {
  const [a] = key.split(':'), L = goods(D, key), now = L.find(g => g.id === wearing(D, key)) || L[0]; if (a === 'knob') return photo(D, key, {}); if (a === 'num') return { car: { ...D.look, num: D.look.num || 7 }, color: D.color, slot: 'num' }; if (isTone(a) || a === 'glow') return { car: D.look, color: D.color, slot: SPOT[a] || 'neon' };
  const id = now.id === L[0].id && SHOW[a] ? SHOW[a] : now.id === 'Turbo_None' ? 'Turbo_Kit_LowBoost' : now.id === 'Weight_Stock' ? 'Weight_Reduction_Stage1' : now.id; return photo(D, key, L.find(g => g.id === id) || { ...now, id });
}
/** Nombre de lo que lleva puesto. */
export const nowName = (D, key) => { const g = goods(D, key).find(g => g.id === wearing(D, key)); return key === 'nx' && !toneNow(D, key) ? 'Varios colores' : g ? key.startsWith('knob') ? g.big : key === 'num' ? D.look.num ? String(D.look.num) : 'Sin dorsal' : g.name : ''; };

