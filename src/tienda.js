// Tienda de piezas: qué hay en cada estante, qué se prueba al mirar cada pieza y qué cambia en el coche. Sin dependencias gráficas.
import { COMPONENTS } from '../engine/index.ts';
import * as CR from './carrera.js';
import { loJusto, tocaSuelo } from './altura.js';
import * as PARTS from './parts.js';
import { LOOK, OWN_TONE, TONE, WRAP_PARTS, fitsCar, kitOf, styleOf } from './aspecto.js';
import { electric } from './catalogo.js';
const PALETTE = [['Rojo', '#b0060d'], ['Negro', '#08090b'], ['Blanco', '#eceded'], ['Plata', '#9ea4aa'], ['Gris', '#3d4248'], ['Azul', '#1a4fa8'], ['Azul claro', '#4f9fd0'], ['Verde', '#0f5a34'], ['Amarillo', '#e0b008'], ['Naranja', '#d9560c'], ['Burdeos', '#4a0a16'], ['Azul noche', '#0b1a3a'], ['Turquesa', '#0c8a8c'], ['Verde lima', '#7fb81a'], ['Verde oliva', '#4a5226'], ['Morado', '#4b1a86'], ['Rosa', '#d8558f'], ['Bronce', '#7a5230'], ['Arena', '#c2ab7c'], ['Crema', '#e6dcc0']];
const TONES = [['Blanco', '#f4f4f0'], ['Negro', '#111315'], ['Rojo', '#e02d1b'], ['Amarillo', '#ffc73a'], ['Azul', '#1a4fa8'], ['Azul claro', '#4f9fd0'], ['Verde', '#0f7a3c'], ['Naranja', '#e8640c'], ['Rosa', '#e0408a'], ['Plata', '#a8adb2'], ['Turquesa', '#12b5b0'], ['Verde lima', '#a6e022'], ['Morado', '#6a2bc0'], ['Gris', '#4a4f55'], ['Dorado', '#c89a3c'], ['Bronce', '#8a5a34']];
const NEON = [['Azul', '#1f6bff'], ['Cian', '#00e0ff'], ['Turquesa', '#18ffc0'], ['Verde', '#22ff5a'], ['Lima', '#b4ff1a'], ['Amarillo', '#ffd21a'], ['Naranja', '#ff7a10'], ['Rojo', '#ff1c12'], ['Rosa', '#ff2fa0'], ['Morado', '#a12bff'], ['Blanco', '#dfe9ff']];
const GLASS = [['Humo', '#101418'], ['Azul', '#0c2f6b'], ['Turquesa', '#0a5560'], ['Verde', '#0d4a2a'], ['Bronce', '#5a3510'], ['Ámbar', '#8a5a08'], ['Rojo', '#6b0d12'], ['Rosa', '#7a1f52'], ['Morado', '#3a1266'], ['Plata', '#8a949c']];
const BEAM = [['Azul hielo', '#8fd0ff'], ['Azul', '#4f8cff'], ['Morado', '#b07bff'], ['Verde', '#8dffb0'], ['Rosa', '#ff9ad0'], ['Ámbar', '#ffb84a'], ['Rojo', '#ff6a5a']];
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
const look = (D, q) => ({ ...D, look: { ...D.look, ...q } }), stop = v => Math.round(v * 1000) / 1000;
const ZONES = ['n1', 'n2', 'n3', 'n4', 'n5'];
const OWN = { num: ['Dorsal', 'Tu número en las puertas y en el techo.'] };
const TELL = { ck: 'Pinta los accesorios que has añadido, con el mismo acabado que el coche.', cw: 'Pinta las llantas.', cc: 'Pinta las pinzas de freno.', ch: 'Pinta solo el capó.', cr: 'Pinta solo el techo.', cd: 'El fondo del dibujo que lleva el número.', cn: 'Las cifras y los detalles del dorsal.', n1: 'Los tubos de debajo del morro.', n2: 'Los tubos de los faldones.', n3: 'Los tubos de debajo de la zaga.', n4: 'La luz de dentro de los pasos de rueda.', n5: 'La luz que baña los asientos.', ct: 'Tiñe las lunas. Cuanto más oscuro sea el tinte, más cuesta ver el color.', cb: 'Las bombillas de delante.', ...Object.fromEntries(Object.keys(OWN_TONE).map(k => [k, 'Pinta solo este accesorio, gratis y con el mismo acabado que el coche.'])) };
/** Las piezas y los reglajes que admite el coche del borrador: {key, name, note}. */
const shelves = D => [...PARTS.ROWS.filter(([s]) => { const c = PARTS.choices(D.id, D.build, s); return c.list.length > 1; }).map(([s, name]) => ({ key: 'part:' + s, name, note: ABOUT[s] })), ...Object.keys(PARTS.knobs(D.id, D.build)).map(k => ({ key: 'knob:' + k, name: PARTS.SETTINGS[k][0], note: KNOB[k] }))];
const toneNow = (D, a) => a === 'color' ? D.color : a === 'nx' ? (L => L.every(c => c === L[0]) ? L[0] : null)(ZONES.filter(k => TONE[k].on(D.look)).map(k => D.look[k])) : D.look[a];
const GLOW = { fijo: 'Fijo', pulso: 'Late', ritmo: 'Motor', alterno: 'Zonas', giro: 'Gira', arco: 'Arcoíris' }, suma = L => L.join(', ').toLowerCase().replace(/, ([^,]*)$/, ' y $1');
/** Dónde se elige el color de lo que lo tiene. */
const tip = (a, id) => a === 'neon' && id !== 'serie' ? 'El color de cada zona y cómo se mueve la luz se eligen debajo, en la lista.' : a === 'tint' && !['serie', 'claras'].includes(id) ? 'El color de la lámina se elige debajo, en la lista.' : a === 'wrap' && WRAP_PARTS[id] ? `${WRAP_PARTS[id].length === 1 ? 'Un color' : `${WRAP_PARTS[id].length} colores`}: ${suma(WRAP_PARTS[id])}. Se eligen debajo, en la lista.` : '';
/** Lo que hay en un estante: {id, name, note, put(borrador)} y, si no lleva foto, el texto grande `big`. */
export function goods(D, key) {
  const [a, b] = key.split(':'); if (a === 'part') return PARTS.choices(D.id, D.build, b).list.map(p => ({ id: p, name: COMPONENTS[p].name, note: NOTE[p] || '', put: d => { const n = { ...d, build: PARTS.withPart(d.id, d.build, b, p) }; return b === 'suspension' && PARTS.choices(d.id, d.build, b).now !== p ? loJusto(n) : n; } }));
  if (a === 'knob') { const q = PARTS.knobs(D.id, D.build)[b]; if (!q) return []; return Array.from({ length: Math.round((q.max - q.min) / q.step) + 1 }, (_, i) => stop(q.min + i * q.step)).map(v => ({ id: v, name: v === stop(q.default) ? 'De serie' : 'Reglaje', big: PARTS.SETTINGS[b][1](v), note: '', need: d => b in PARTS.knobs(d.id, d.build), put: d => { const n = PARTS.knobs(d.id, d.build)[b]; if (!n) return d; return { ...d, build: PARTS.turnKnob(d.id, d.build, b, (v - n.value) / n.step) }; } })); }
  if (a === 'num') return Array.from({ length: 100 }, (_, i) => ({ id: i, name: i ? 'Dorsal' : 'Sin dorsal', big: i ? String(i) : '–', note: '', put: d => look(d, { num: i }) }));
  return LOOK[a].list.filter(q => fitsCar(D.id, a, q.id)).map(q => ({ id: q.id, name: q.name, note: tip(a, q.id), ...(a === 'glow' ? { big: GLOW[q.id] } : {}), put: d => look(d, { [a]: q.id }) }));
}
/** Cuál de los de un estante lleva el borrador. */
export function wearing(D, key) { const [a, b] = key.split(':'); if (a === 'part') return PARTS.choices(D.id, D.build, b).now; if (a === 'knob') return stop(PARTS.knobs(D.id, D.build)[b]?.value); return D.look[a]; }
/** Montaje completo de un borrador, con lo que aportan las piezas de carrocería. */
export function worn(D) { const kit = kitOf(D.look); return kit ? { ...D.build, kit } : D.build; }
const BARS = [['hp', 'Potencia', ' CV', 0, 0, 1], ['kg', 'Peso', ' kg', 0, 1500, 720], ['sprint', '0-100 km/h', ' s', 1, 17, 4], ['top', 'Velocidad punta', ' km/h', 0, 130, 250], ['grip', 'Agarre en curva', ' g', 2, .65, 1.45], ['stop', 'Frenada desde 100', ' m', 1, 56, 28], ['style', 'Estilo', '', 0, 0, 100]], CARBARS = [['pr', 'Rendimiento', ' PR', 0, 200, 760], BARS[0], ['nm', 'Par motor', ' Nm', 0, 60, 900], ...BARS.slice(1, -1)];
const sheet = D => { const b = worn(D); return { ...PARTS.sheetOf(D.id, b), ...PARTS.roadOf(D.id, b), hp: CR.powerOf(D.id, D.build), style: styleOf(D.look) }; };
/** Barras de cómo queda el coche: `a` y `b`, de 0 a 1, antes y después (más larga, mejor), con la potencia sobre el límite `cap` de tu categoría; `diff` con el signo de la cifra y `good` si mejora. */
export function effects(D0, D, cap, rows = BARS) {
  const x = sheet(D0), y = sheet(D), free = cap === Infinity, max = Math.max(free ? 600 : Math.min(CR.limitOf(D.id), cap || 999), y.hp); return rows.map(([k, name, unit, dec, lo, hi]) => { if (k === 'hp') hi = max; const t = v => Math.max(.02, Math.min(1, (v - lo) / (hi - lo))), r = v => +v.toFixed(dec), d = r(r(y[k]) - r(x[k])); return { k, name, unit, dec, value: r(y[k]), diff: d, good: d ? (d > 0) === hi > lo : null, a: d ? t(x[k]) : t(y[k]), b: t(y[k]), max: k === 'hp' && cap && !free ? Math.min(CR.limitOf(D.id), cap) : null }; });
}
/** Aviso si con la pieza el coche se pasa del límite de tu categoría, o si vuelve a entrar en él. */
export function classMove(C, D0, D) { if (C.free) return ''; const c = CR.catOf(C.cat), a = CR.powerOf(D0.id, D0.build), b = CR.powerOf(D.id, D.build); return b > c.max ? `<b class="ojo">Con ${b} CV pasas de los ${c.max} de ${c.name}: no podrías correr.</b>` : a > c.max ? `Vuelves a cumplir el límite de ${c.name}, ${c.max} CV.` : ''; }
// ---------- fotos ----------
const BARE = { spoiler: 'wing', tips: 'tip', design: 'rim' }, SPOT = { plate: 'num' };
/** Qué se fotografía para la tarjeta de una pieza: {solo: 'tipo:id'} suelta o {car: aspecto, color} puesta en el coche. */
export function photo(D, key, g) {
  const [a, b] = key.split(':'); if (g.big) return null; if (a === 'part') return { solo: 'part:' + g.id }; if (a === 'knob') return { solo: { rideHeightMm: 'part:Susp_Coilover_Track', frontBias: 'part:Brakes_BigBrake_4Piston', preloadNm: 'part:Diff_Clutch_2Way' }[b] };
  if (BARE[a]) return { solo: `${BARE[a]}:${g.id}` + (a === 'design' || a === 'spoiler' ? ':' + D.id : '') }; const d = g.put(D); return { car: d.look, color: d.color, slot: SPOT[a] || a };
}
/** Nombre de lo que lleva puesto. */
export const nowName = (D, key) => { const g = goods(D, key).find(g => g.id === wearing(D, key)); return g ? key.startsWith('knob') ? g.big : key === 'num' ? D.look.num ? String(D.look.num) : 'Sin dorsal' : g.name : ''; };
// ---------- la pantalla del taller: a la izquierda, qué parte; abajo, cómo la quieres ----------
const SAME = 'Igual que la carrocería', BLACK = '#0c0d0f', CARBON = '#1b1d20', per = 11;
const SHORT = { tspoiler: 'Alerón', tfront: 'Delantera', tskirts: 'Faldones', trear: 'Trasera', thood: 'Piezas del capó', tarches: 'Aletas', troof: 'Lo del techo', tlights: 'Faros extra' };
/** Lo que se pinta. `slot`: hueco que además admite otras cosas, las de `extra` [opción, nombre, muestra]; `ink`: el color sale de la mano del pintor (se recuerda, puede igualar a la carrocería); `fin`: lleva el acabado del coche. */
export const PAINTS = {
  color: { name: 'Carrocería', group: 'Coche', note: 'Todo el coche, menos lo que pintes aparte.', tones: PALETTE, ink: 1, fin: 1 },
  ch: { name: 'Capó', group: 'Coche', slot: 'hoodSkin', extra: [['color', SAME], ['negro', 'Negro brillante', BLACK], ['carbono', 'Fibra de carbono', CARBON]], ink: 1, fin: 1 },
  cr: { name: 'Techo', group: 'Coche', slot: 'roofSkin', extra: [['color', SAME], ['negro', 'Negro brillante', BLACK], ['blanco', 'Blanco roto', '#d5d5d3'], ['carbono', 'Fibra de carbono', CARBON]], ink: 1, fin: 1 },
  ck: { name: 'Todos los accesorios', group: 'Accesorios', slot: 'kit', extra: [['color', SAME], ['negro', 'Sin pintar', BLACK], ['carbono', 'Fibra de carbono', CARBON]], ink: 1, fin: 1, note: 'Los pinta todos a la vez, y también los que pongas después.' },
  ...Object.fromEntries(Object.keys(OWN_TONE).map(k => [k, { name: SHORT[k], long: OWN_TONE[k][1], group: 'Accesorios', none: 'Como los demás accesorios', ink: 1, fin: 1, note: 'Solo este accesorio. Es gratis.' }])),
  cw: { name: 'Llantas', long: 'Color de las llantas', group: 'Ruedas', slot: 'rims', extra: [['serie', 'De serie', '#b9bdc2'], ['negro', 'Negro', '#0c0d0f'], ['blanco', 'Blanco', '#e9ebea'], ['antracita', 'Antracita', '#33363b'], ['oro', 'Dorado', '#b88a2c'], ['bronce', 'Bronce', '#6d4a2a'], ['rojo', 'Rojo', '#a30d10']], ink: 1, note: 'La llanta entera.' },
  cc: { name: 'Pinzas de freno', long: 'Color de las pinzas', group: 'Ruedas', slot: 'calipers', extra: [['serie', 'De serie', '#8f9499'], ['rojo', 'Rojo', '#b3100c'], ['amarillo', 'Amarillo', '#e0a800'], ['azul', 'Azul', '#1450b8'], ['oro', 'Dorado', '#b88a2c']], ink: 1, note: 'Se ven detrás de la llanta.' },
  ...Object.fromEntries(['c1', 'c2', 'c3', 'c4'].map((k, i) => [k, { group: 'Vinilo', part: i, ink: 1 }])),
  cd: { name: 'Fondo del dorsal', group: 'Dorsal', ink: 1, note: 'El dibujo que va detrás del número.' }, cn: { name: 'Cifras del dorsal', group: 'Dorsal', ink: 1, note: 'El número y sus detalles.' },
  nx: { name: 'Todo el neón', group: 'Neón', tones: NEON, note: 'Pone todas las zonas del mismo color.' }, n1: { name: 'Neón de delante', group: 'Neón', tones: NEON }, n2: { name: 'Neón de los lados', group: 'Neón', tones: NEON }, n3: { name: 'Neón de detrás', group: 'Neón', tones: NEON }, n4: { name: 'Neón de las ruedas', group: 'Neón', tones: NEON }, n5: { name: 'Neón de la cabina', group: 'Neón', tones: NEON },
  cb: { name: 'Luz de los faros', group: 'Luces y cristales', slot: 'beam', extra: [['serie', 'De serie', '#fff1d6'], ['blanco', 'Blanco frío', '#e4eeff'], ['amarillo', 'Amarillo de resistencia', '#ffd23f']], tones: BEAM }, ct: { name: 'Cristales', long: 'Color de los cristales', group: 'Luces y cristales', tones: GLASS },
};
for (const [k, q] of Object.entries(PAINTS)) { q.k = k; q.tones ||= TONES; q.note ||= TELL[k] || ''; }
/** Si con ese aspecto la parte existe. Las que llevan hueco están siempre. */
const paintable = (L, k) => k === 'color' || k === 'nx' ? k === 'color' || ZONES.filter(z => TONE[z].on(L)).length > 1 : k === 'ck' ? Object.values(OWN_TONE).some(q => L[q[0]] !== 'serie') : !!PAINTS[k].slot || TONE[k].on(L);
const wrapPart = (L, k) => WRAP_PARTS[L.wrap]?.[PAINTS[k].part] || '', titled = (L, k, long) => PAINTS[k].group === 'Vinilo' ? wrapPart(L, k) : long && PAINTS[k].long || PAINTS[k].name;
/** El borrador con la parte `k` de color `c`. */
export function tinted(D, k, c) { const q = PAINTS[k]; return k === 'color' ? { ...D, color: c } : k === 'nx' ? look(D, Object.fromEntries(ZONES.map(z => [z, c]))) : look(D, { ...(q.slot ? { [q.slot]: 'propio' } : {}), ...(k === 'ck' ? noOwn : {}), [k]: c }); }
const noOwn = Object.fromEntries(Object.keys(OWN_TONE).map(k => [k, ''])), rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), close = (L, c) => L.map(p => [p[0], rgb(p[1]).reduce((n, v, i) => n + Math.abs(v - rgb(c)[i]), 0)]).filter(p => p[1] < 80).sort((a, b) => a[1] - b[1])[0]?.[0], named = (q, c) => close([...q.tones, ...PALETTE], c) || 'A medida';
/** Cómo va pintada una parte: {text, color}. */
export function paintNow(D, k) {
  const q = PAINTS[k], L = D.look, v = q.slot ? L[q.slot] : 'propio'; if (v !== 'propio') { const e = q.extra.find(x => x[0] === v); return { text: e[1], color: e[2] || D.color }; }
  const c = toneNow(D, k); return c === '' ? { text: q.none, color: paintNow(D, 'ck').color } : !c ? { text: 'Varios colores', color: L.n1 } : { text: named(q, c), color: c };
}
const paintRow = (D, k, long) => { const q = paintNow(D, k), n = titled(D.look, k, long); return { key: 'z:' + k, paint: k, name: n, what: titled(D.look, k), group: PAINTS[k].group, sub: q.text, color: q.color, note: PAINTS[k].group === 'Vinilo' ? `Una parte del vinilo ${LOOK.wrap.list.find(w => w.id === D.look.wrap).name.toLowerCase()}.` : PAINTS[k].note }; };
/** Apartados del taller de tuning. */
export const ROOMS = { pintar: 'Pintar', vinilos: 'Vinilos y dorsal', piezas: 'Piezas', ruedas: 'Ruedas', luces: 'Luces y cristales' };
const PLACES = { pintar: ['color', 'ch', 'cr', 'ck', ...Object.keys(OWN_TONE), 'cw', 'cc', 'c1', 'c2', 'c3', 'c4', 'cd', 'cn', 'nx', ...ZONES, 'cb', 'ct'].map(k => 'z:' + k), vinilos: ['wrap', 'z:c1', 'z:c2', 'z:c3', 'z:c4', 'num', 'plate', 'z:cd', 'z:cn'], piezas: ['spoiler', 'z:tspoiler', 'front', 'z:tfront', 'skirts', 'z:tskirts', 'rear', 'z:trear', 'hood', 'z:thood', 'arches', 'z:tarches', 'roof', 'z:troof', 'lights', 'z:tlights', 'tips', 'z:ck'], ruedas: ['design', 'z:cw', 'z:cc'], luces: ['neon', 'glow', 'z:nx', ...ZONES.map(k => 'z:' + k), 'z:cb', 'tint', 'z:ct', 'wind'] };
/** Lo que aún no se puede pintar porque no lo llevas: dónde se pone. */
const LACK = { Accesorios: ['piezas', 'Accesorios', 'No llevas', 'No llevas alerón, faldones ni ningún otro accesorio. Cuando pongas uno, aquí saldrá su color.'], Vinilo: ['vinilos', 'Vinilo', 'No llevas', 'No llevas ningún vinilo. Cuando pongas uno, aquí saldrá el color de cada parte del dibujo.'], Dorsal: ['vinilos', 'Dorsal', 'Sin número', 'El coche no lleva número. Cuando lo pongas, aquí saldrán sus dos colores.'], Neón: ['luces', 'Neón', 'No llevas', 'No llevas neón. Cuando lo pongas, aquí saldrá el color de cada zona.'], Cristales: ['luces', 'Cristales', 'Sin tintar', 'Los cristales se tiñen al ponerles una lámina. Después eliges aquí el color.'] };
const shelfRow = (D, k) => ({ key: k, name: OWN[k]?.[0] || LOOK[k].name, sub: nowName(D, k), note: OWN[k]?.[1] || LOOK[k].note });
/** Las partes de un apartado del tuning, en orden y con su grupo. */
export function places(D, room, free = true) { // en la carrera el dorsal no se compra: se elige al empezar la temporada
  const L = D.look, on = k => k === 'tips' ? !electric(D.id) : k === 'glow' ? L.neon !== 'serie' : k === 'plate' ? L.num > 0 : k === 'num' ? free : true, R = PLACES[room].filter(k => k.startsWith('z:') ? paintable(L, k.slice(2)) : on(k)).map(k => k.startsWith('z:') ? { ...paintRow(D, k.slice(2), room !== 'pintar'), ...(room !== 'pintar' ? { under: true, group: '' } : {}) } : shelfRow(D, k)); if (room !== 'pintar') return R;
  const miss = (g, k = g) => { const [to, name, sub, note] = LACK[g]; return { key: 'no:' + k, go: to, name, sub: g === 'Neón' && L.glow === 'arco' && L.neon !== 'serie' ? 'Arcoíris' : sub, note: g === 'Neón' && L.neon !== 'serie' ? 'El neón va en modo arcoíris, que cambia solo de color. Para elegir tú, cambia el efecto.' : note, group: 'Aún no llevas', off: true }; }, out = [], lacks = [];
  for (const g of ['Coche', 'Accesorios', 'Ruedas', 'Vinilo', 'Dorsal', 'Neón', 'Luces y cristales']) { const M = R.filter(r => r.group === g); out.push(...M); if (!M.length && LACK[g]) lacks.push(miss(g)); if (g === 'Luces y cristales' && !M.some(r => r.paint === 'ct')) lacks.push(miss('Cristales')); } return [...out, ...lacks];
}
const AREAS = [['Motor', ['part:airFilter', 'part:exhaust', 'part:ecu', 'part:turbo']], ['Transmisión', ['part:gearbox', 'part:differential', 'knob:preloadNm']], ['Chasis', ['part:weight', 'part:suspension', 'knob:rideHeightMm']], ['Ruedas y frenos', ['part:brakes', 'knob:frontBias', 'part:tyres']]];
/** Las piezas del taller, por grupos. Los reglajes salen debajo de la pieza que los permite. */
export function bay(D) { const S = shelves(D); return AREAS.flatMap(([g, K]) => K.map(k => S.find(s => s.key === k)).filter(Boolean).map(s => ({ ...s, group: g, sub: nowName(D, s.key), under: s.key.startsWith('knob') }))); }
/** Las opciones de una parte, por filas: [{label, kind, items}]. Cada opción: {id, name, note, put(borrador)} y cómo se enseña: `photo`, `color` o `big`. `used`: los últimos colores. */
export function ways(D, key, used = []) {
  if (key.startsWith('z:')) {
    const k = key.slice(2), q = PAINTS[k], now = toneNow(D, k), own = !q.slot || D.look[q.slot] === 'propio', ink = c => ({ id: c, name: named(q, c), color: c, ink: q.ink, need: d => paintable(d.look, k), put: d => tinted(d, k, c) }), out = [], quick = [];
    for (const [v, name, c] of q.extra || []) quick.push({ id: '=' + v, name, color: c || D.color, special: v === 'carbono' ? 'carbono' : v === 'color' ? 'mismo' : '', put: d => look(d, { [q.slot]: v, ...(k === 'ck' ? noOwn : {}) }) }); if (q.none) quick.push({ id: '=', name: q.none, color: paintNow(D, 'ck').color, special: 'mismo', put: d => look(d, { [k]: '' }) });
    if (q.ink && k !== 'color' && !(q.extra || []).some(e => e[0] === 'color')) quick.push({ id: '=color', name: SAME, color: D.color, special: 'mismo', put: d => tinted(d, k, d.color) }); if (quick.length) out.push({ label: 'Habituales', kind: 'atajo', items: quick });
    const C = q.tones.map(p => ink(p[1])); if (own && now && !C.some(c => c.id === now)) C.push(ink(now)); C.push({ id: 'otro', name: 'Otro color', mix: true, from: now || D.color, make: c => d => tinted(d, k, c), put: d => d }); const row = C.length > per + 2 ? Math.ceil(C.length / 2) : C.length; for (let i = 0; i < C.length; i += row) out.push({ label: i ? '' : 'Colores', kind: 'color', items: C.slice(i, i + row) });
    const last = q.ink ? used.filter(c => !q.tones.some(p => p[1] === c)).slice(0, 8) : []; if (last.length) out.push({ label: 'Últimos', kind: 'color', mini: true, items: last.map(c => ({ ...ink(c), id: 'u' + c })) });
    if (q.fin) out.push({ label: 'Acabado', kind: 'llano', items: LOOK.finish.list.map(f => ({ id: 'f:' + f.id, name: f.name, fin: true, note: 'El acabado es el mismo en toda la pintura del coche.', put: d => look(d, { finish: f.id }) })) }); return out;
  }
  const G = goods(D, key), kind = key === 'glow' ? 'llano' : G[0]?.big ? 'cifra' : 'foto', items = G.map(g => ({ ...g, name: g.big && kind === 'cifra' ? key === 'num' ? g.id ? `Dorsal ${g.id}` : 'Sin dorsal' : g.big : g.name, note: g.note, photo: kind === 'foto' ? photo(D, key, g) : null }));
  if (kind !== 'cifra') return [{ label: '', kind, items }]; const n = key === 'num' ? 20 : 15, out = []; for (let i = 0; i < items.length; i += n) out.push({ label: '', kind, items: items.slice(i, i + n) }); return out;
}
/** Las piezas que no salen en un estante porque chocan con lo que llevas: {id, name, why}. */
export function clashes(D, key) { const [a, s] = key.split(':'); if (LOOK[a]) return LOOK[a].list.filter(q => !fitsCar(D.id, a, q.id)).map(q => ({ id: q.id, name: q.name, note: '', label: 'No encaja', clash: 'No encaja bien en la carrocería de este coche. En otros coches sí se puede poner.', put: d => look(d, { [a]: q.id }) })); if (a !== 'part') return []; const { list, now } = PARTS.choices(D.id, D.build, s); return PARTS.choices(D.id, undefined, s).list.filter(p => !list.includes(p) && p !== now).map(p => { const rival = PARTS.ROWS.find(([z]) => z !== s && PARTS.choices(D.id, D.build, z).now !== PARTS.choices(D.id, D.build, z).stock && PARTS.choices(D.id, PARTS.withPart(D.id, D.build, z, PARTS.choices(D.id, D.build, z).stock), s).list.includes(p)); return { id: p, name: COMPONENTS[p].name, note: NOTE[p] || '', clash: rival ? `No va con lo que llevas en ${rival[1].toLowerCase()}. Pon ahí lo de serie y podrás montarlo.` : 'No va con lo que llevas montado.' }; }); }
/** Lo que lleva puesto una parte, en palabras. */
export const nowOf = (D, key) => key.startsWith('z:') ? paintNow(D, key.slice(2)).text : nowName(D, key);
/** Las barras de todo el coche, de cómo está a cómo queda, con la potencia sobre el tope `cap` de la categoría. */
export const carBars = (D0, D, cap) => effects(D0, D, cap, CARBARS).filter(e => cap === Infinity || e.k !== 'nm');
/** Lo que se nota al cambiar de `D0` a `D`, en palabras: [{k, good, text, was, now}]. */
const SAY = { hp: ['Más potencia', 'Menos potencia'], kg: ['Más ligero', 'Más pesado'], sprint: ['Acelera antes', 'Tarda más en acelerar'], top: ['Más velocidad punta', 'Menos velocidad punta'], grip: ['Más agarre en curva', 'Menos agarre en curva'], stop: ['Frena en menos metros', 'Frena en más metros'], style: ['Más vistoso', 'Menos vistoso'] }, coma = (v, d) => v.toFixed(d).replace('.', ',');
export const notable = (D0, D) => effects(D0, D, Infinity).filter(e => e.good !== null).map(e => ({ k: e.k, good: e.good, text: SAY[e.k][e.good ? 0 : 1], was: coma(e.value - e.diff, e.dec), now: coma(e.value, e.dec) + e.unit }));
const lapCache = new Map(), rating = D => { const k = D.id + JSON.stringify([D.build, kitOf(D.look)]); if (!lapCache.has(k)) { if (lapCache.size > 400) lapCache.clear(); lapCache.set(k, PARTS.sheetOf(D.id, worn(D)).pr); } return lapCache.get(k); };
/** Segundos por vuelta que se ganan (en negativo) en el circuito `track`, con buenas manos y en seco. */
export const perLap = (D0, D, track, arcade) => { const t = d => CR.WORLD.carLap({ track, weather: 'despejado' }, rating(d), .84, arcade); return t(D) - t(D0); };
export const SLIPPY = ['Tire_SemiSlick_Track', 'Tire_Slick_Race'];
/** La pieza que más tiempo por vuelta da por cada euro de las que te venden, te llegan y caben en tu categoría: {key, id, name, gain, price}. `wet`: si llueve en lo próximo. */
export function bestBuy(C, D0, D, track, arcade, wet) {
  if (C.free) return null; const left = C.money - CR.bill(C, D.id, D).total, cap = Math.min(CR.roomOf(C, D.id), Math.max(CR.catOf(C.cat).max, CR.powerOf(D.id, D.build))); let top = null;
  for (const [s, shelf] of PARTS.ROWS) for (const p of PARTS.choices(D.id, D.build, s).list) { const now = PARTS.choices(D.id, D.build, s).now; if (p === now || wet && SLIPPY.includes(p)) continue; const N = { ...D, build: PARTS.withPart(D.id, D.build, s, p) }, b = CR.bill(C, D.id, { ...D0, build: PARTS.withPart(D.id, D0.build, s, p) }), price = b.items.reduce((n, q) => n + (q.vale ? 0 : q.price), 0); if (b.lock || price > left || CR.powerOf(D.id, N.build) > cap) continue; const gain = -perLap(D, N, track, arcade); if (gain < .12) continue; const v = gain / Math.max(price, 40); if (!top || v > top.v) top = { v, key: 'part:' + s, id: p, name: COMPONENTS[p].name, shelf, gain, price }; }
  return top;
}
/** Dos borradores llevan lo mismo. */
export const alike = (a, b) => JSON.stringify([a.build || 0, a.look, a.color]) === JSON.stringify([b.build || 0, b.look, b.color]);
/** Situación de una opción: `kept`, está puesta en el borrador; `mine`, es lo que llevas de verdad; si no, lo que añade a la cuenta o por qué no se puede. */
export function quote(C, D0, D, g) {
  if (g.clash) return { state: 'over', text: g.label || 'No va con lo tuyo', why: g.clash, price: 0 }; if (g.mix) return { state: '', text: '', price: 0 }; const N = g.put(D), kept = alike(N, D), mine = (!g.need || g.need(D0)) && alike(g.put(D0), D0); const suelo = !kept && tocaSuelo(D0, N) && tocaSuelo(D, N); if (suelo) return { state: 'over', text: 'Toca el suelo', why: `${suelo}.`, price: 0 }; if (kept || mine) return { state: kept ? 'on' : 'mine', kept, mine, text: mine || C.free ? 'Lo que llevas' : 'En la cuenta', price: 0 };
  if (C.free) return { state: '', text: '', price: 0 }; const b = CR.bill(C, D.id, N), was = CR.bill(C, D.id, D).items, fresh = b.items.filter(q => !q.vale && !was.some(o => o.key === q.key && o.name === q.name && o.price === q.price)), price = fresh.reduce((n, q) => n + q.price, 0), hp = CR.powerOf(D.id, N.build), max = CR.roomOf(C, D.id);
  if (b.lock) return { state: 'over', text: 'Más adelante', why: `${b.lock}.`, price }; if (hp > max) return { state: 'over', text: 'No se puede', why: `Este motor aguanta ${max} CV y así tendría ${hp}.`, price };
  return price ? { state: 'sale', text: '', price } : { state: '', text: fresh.some(q => q.own) ? 'Ya es tuyo' : 'Gratis', price };
}
