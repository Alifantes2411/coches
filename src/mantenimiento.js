// Mantenimiento de los coches del modo carrera: el aceite, los frenos y lo demás se gastan con los kilómetros de carrera. Pasarse de la revisión quita fiabilidad, y con ella potencia, frenada y seguridad de acabar bien. Sin dependencias gráficas.
import { YEAR } from './calendario.js';
import { carPrice, electric } from './catalogo.js'; import { perk } from './plantilla.js'; import { perk as casa } from './sede.js';
/** life: km de carrera entre revisiones; price: € en un utilitario; weight: puntos de fiabilidad que se pierden al dejarlo; power y stop: lo que quita de potencia y de frenada; week: lo que envejece parado, en revisiones por semana.
   fail: la avería, con la potencia y la frenada que quedan hasta arreglarla. */
export const CARE = [
  { id: 'oil', name: 'Aceite y filtro', ev: 'Aceite del reductor', note: 'Aceite nuevo: el motor roza menos y no se calienta.', life: 50, price: 60, weight: 28, power: .06, stop: 0, week: .012, fail: { name: 'Sin presión de aceite', text: 'Se enciende el testigo del aceite: el motor se protege y pierde mucha fuerza', power: .55, stop: 1 } },
  { id: 'brakes', name: 'Pastillas y líquido de frenos', note: 'Pastillas nuevas y líquido sin agua: el pedal no se hunde.', life: 75, price: 85, weight: 18, power: 0, stop: .20, week: .008, fail: { name: 'Pastillas acabadas', text: 'Las pastillas se han acabado: el coche frena mucho peor', power: 1, stop: .55 } },
  { id: 'spark', name: 'Bujías y filtro de aire', gas: true, note: 'Chispa fuerte y aire limpio: recupera la potencia.', life: 105, price: 65, weight: 14, power: .07, stop: 0, week: .004, fail: { name: 'Falla un cilindro', text: 'Falla una bujía: el motor va a tirones', power: .72, stop: 1 } },
  { id: 'water', name: 'Refrigerante y manguitos', ev: 'Refrigerante de la batería', note: 'Sin fugas ni burbujas, para que no se caliente.', life: 130, price: 60, weight: 16, power: .03, stop: 0, week: .010, fail: { name: 'Fuga de refrigerante', text: 'Se calienta: pierde agua por un manguito y hay que ir con cuidado', power: .62, stop: 1 } },
  { id: 'clutch', name: 'Embrague', gas: true, note: 'Disco y prensa nuevos: toda la fuerza llega a las ruedas.', life: 190, price: 130, weight: 8, power: .05, stop: 0, week: 0, fail: { name: 'El embrague patina', text: 'El embrague patina: el motor sube de vueltas y el coche no corre', power: .70, stop: 1 } },
  { id: 'belt', name: 'Correa de distribución', gas: true, note: 'La pieza que peor avisa: si salta, se dobla el motor.', life: 240, price: 180, weight: 22, power: .02, stop: 0, week: .003, fail: { name: 'Correa saltada', text: 'La correa ha saltado un diente: el motor apenas tira', power: .45, stop: 1 } },
];
export const nameOf = (q, id) => electric(id) && q.ev || q.name;
/** Lo que lleva cada coche: los eléctricos no tienen bujías, embrague ni correa. */
export const careOf = id => CARE.filter(q => !q.gas || !electric(id));
const cap = (v, a, b) => Math.max(a, Math.min(b, v)), book = (C, id) => C.care[id] ||= { w: {}, bad: [], km: 0 };
/** Desgaste de una parte: 0, recién hecha; 1, toca cambiarla; más, pasada. */
export const wear = (C, id, k) => C.care?.[id]?.w[k] || 0;
/** Cuánto daño hace estar pasado, de 0 a 1: hasta el 70 % de la vida, nada. */
const late = w => cap((w - .7) / .9, 0, 1);
export const isBad = (C, id, k) => !!C.care?.[id]?.bad.includes(k);
/** Fiabilidad del coche, de 0 a 100. */
export function reliability(C, id) { const L = careOf(id), all = L.reduce((n, q) => n + q.weight, 0), lost = L.reduce((n, q) => n + q.weight * (isBad(C, id, q.id) ? 1.4 : late(wear(C, id, q.id)) ** 1.15), 0); return Math.round(100 * (1 - Math.min(1, lost / all))); }
export const grade = r => r >= 90 ? ['Muy fiable', '#6fdf92'] : r >= 70 ? ['Fiable', '#b9d95a'] : r >= 50 ? ['Dudoso', '#ffc73a'] : r >= 30 ? ['Poco fiable', '#ff9a3a'] : ['Puede romperse', '#ff5a3e'];
/** Estado de una parte en palabras. */
export function stateOf(C, id, q) { const w = wear(C, id, q.id), left = Math.round(q.life * (1 - w)); return isBad(C, id, q.id) ? [q.fail.name, '#ff5a3e', 3] : w >= 1.3 ? [`Pasado de largo: ${-left} km de más`, '#ff5a3e', 2] : w >= 1 ? [left ? `Toca ya: ${-left} km de más` : 'Toca ya', '#ff9a3a', 2] : w >= .7 ? [`Toca pronto: quedan ${left} km`, '#ffc73a', 1] : [`Bien: quedan ${left} km`, '#6fdf92', 0]; }
/** Partes que ya tocan o están rotas. */
export const due = (C, id) => careOf(id).filter(q => isBad(C, id, q.id) || wear(C, id, q.id) >= 1);
/** Cambiarlo cuesta más en un coche caro, y mucho más si ya se ha roto. */
export const servicePrice = (C, id, q) => Math.round(q.price * cap(Math.sqrt(carPrice(id) / 7000), .8, 2.6) * (isBad(C, id, q.id) ? 2.6 : 1) * (1 - perk(C, 'mecanico', 'taller')) * (1 - casa(C, 'taller')) / 5) * 5;
export function service(C, id, k) { const q = careOf(id).find(q => q.id === k), p = q && servicePrice(C, id, q); if (!q || !C.owned[id] || p > C.money || !wear(C, id, k) && !isBad(C, id, k)) return false; C.money -= p; const B = book(C, id); delete B.w[k]; B.bad = B.bad.filter(b => b !== k); return true; }
/** Lo que conviene hacer de una vez: lo roto, lo que toca y lo que está a punto. */
export function overhaul(C, id) { const L = careOf(id).filter(q => isBad(C, id, q.id) || wear(C, id, q.id) >= .7); return { list: L, price: L.reduce((n, q) => n + servicePrice(C, id, q), 0) }; }
/** Motor cansado, de 0 a .6: lo traen los coches de segunda mano. Se gasta antes y corre algo menos, hasta que se rehace. */
export const isElectric = electric, tired = (C, id) => C.care?.[id]?.old || 0;
export function tire(C, id, v) { const B = book(C, id); B.old = Math.round(Math.min(.6, Math.max(B.old || 0, v)) * 100) / 100; if (!B.old) delete B.old; }
export const rebuildPrice = (C, id) => Math.max(60, Math.round(carPrice(id) * .2 * tired(C, id) * (1 - perk(C, 'mecanico', 'taller')) * (1 - casa(C, 'taller')) / 10) * 10);
export function rebuild(C, id) { const p = rebuildPrice(C, id); if (!tired(C, id) || p > C.money) return false; C.money -= p; delete C.care[id].old; return true; }
export function serviceAll(C, id) { const { list, price } = overhaul(C, id); if (!list.length || price > C.money) return false; list.forEach(q => service(C, id, q.id)); return true; }
/** Suma los km de una carrera. `long`: cuántas veces más larga que la corta; el desgaste por carrera no cambia con la duración. En la tierra y con el coche golpeado se gasta más. */
export function drive(C, id, km, hard = 1, long = 1) { if (!C.owned[id] || !(km > 0)) return; const B = book(C, id); B.km = Math.round((B.km + km) * 10) / 10; for (const q of careOf(id)) B.w[q.id] = Math.min(3, Math.round(((B.w[q.id] || 0) + km * hard / long / q.life * (1 + .5 * (B.old || 0))) * 1e4) / 1e4); }
/** Una semana en el garaje: los líquidos envejecen aunque no se corra. */
export function age(C) { for (const id in C.owned) { const B = book(C, id); for (const q of careOf(id)) if (q.week) B.w[q.id] = Math.min(3, Math.round(((B.w[q.id] || 0) + q.week) * 1e4) / 1e4); } }
/** Con qué sale el coche a correr: parte de la potencia y de la frenada que conserva. */
export function condition(C, id) { let power = 1 - .05 * tired(C, id), stop = 1; for (const q of careOf(id)) if (isBad(C, id, q.id)) { power *= q.fail.power; stop *= q.fail.stop; } else { const x = late(wear(C, id, q.id)); power *= 1 - q.power * x; stop *= 1 - q.stop * x; } return { power: Math.max(.35, power), stop: Math.max(.5, stop) }; }
/** Probabilidad de que una parte se rompa en una carrera. */
export const risk = (C, id, q) => isBad(C, id, q.id) ? 0 : .5 * q.weight / 20 * late(wear(C, id, q.id)) ** 2.6;
export const riskAll = (C, id) => 1 - careOf(id).reduce((n, q) => n * (1 - Math.min(.9, risk(C, id, q))), 1);
const roll = s => { let t = (s + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** Avería que habrá en la próxima carrera: {part, at}, con `at` de 0 a 1 de la distancia, o nada. Siempre la misma aunque se reinicie la carrera. */
export function breakdown(C, id) { const s = (C.races * 7919 + (C.season * YEAR + C.week) * 104729 + id.length * 31) >>> 0; let i = 0; for (const q of careOf(id)) if (roll(s + ++i * 6151) < risk(C, id, q)) return { part: q, at: .12 + .7 * roll(s + i * 911 + 5) }; return null; }
export function breakPart(C, id, k) { const B = book(C, id); if (!B.bad.includes(k)) B.bad.push(k); }
/** Datos guardados, limpios. Las partidas de antes empiezan con todos los coches recién revisados. */
export function cleanCare(raw, owned) { const out = {}; for (const id in owned) { const r = raw?.[id]; if (!r || typeof r !== 'object') continue; const w = {}; for (const q of careOf(id)) { const v = r.w?.[q.id]; if (Number.isFinite(v) && v > 0) w[q.id] = Math.min(3, v); } out[id] = { w, bad: careOf(id).map(q => q.id).filter(k => Array.isArray(r.bad) && r.bad.includes(k)), km: Number.isFinite(r.km) && r.km > 0 ? Math.min(1e6, r.km) : 0, ...(r.old > 0 ? { old: Math.min(.6, r.old) } : {}) }; } return out; }
