// Piezas del garaje: qué hay montado en cada coche, qué cambia y con qué salen los rivales. Sin dependencias gráficas.
import { CARS, COMPONENTS, adjustments, brakingDistance, buildRating, lateralGrip, matchBuild, optionsFor, partIds, partSet, topSpeed, vehicleParams, zeroToHundred } from '../engine/index.ts';
import { specOf } from './vehicle.js';
export const ROWS = [['airFilter', 'Filtro de aire'], ['exhaust', 'Escape'], ['camshaft', 'Árbol de levas'], ['ecu', 'Centralita'], ['internals', 'Interior del motor'], ['turbo', 'Turbo'], ['cooling', 'Intercooler'], ['weight', 'Peso'], ['gearbox', 'Cambio'], ['clutch', 'Embrague y volante'], ['differential', 'Diferencial'], ['suspension', 'Suspensión'], ['tyres', 'Neumáticos'], ['brakes', 'Frenos']];
export const SETTINGS = { rideHeightMm: ['Altura de la suspensión', v => `${v < 0 ? '−' : ''}${Math.abs(v)} mm`], frontBias: ['Frenada delante', v => `${Math.round(v * 100)} %`], preloadNm: ['Precarga del diferencial', v => `${v} Nm`] };
const same = b => !b || !b.kit && !Object.keys(b.parts || {}).length && !Object.keys(b.settings || {}).length;

/** Deja solo piezas que existen y son compatibles: lo guardado en el navegador puede venir de otra versión. */
export function cleanBuild(id, raw) {
  const c = CARS[id], parts = {}, stock = partIds(c);
  for (const [slot] of ROWS) { const p = raw?.parts?.[slot]; if (typeof p === 'string' && p !== stock[slot] && optionsFor(c, { parts }, slot).includes(p)) parts[slot] = p; }
  const settings = {}, A = adjustments(partSet(partIds(c, { parts })), raw?.settings && typeof raw.settings === 'object' ? { settings: Object.fromEntries(Object.entries(raw.settings).filter(e => Number.isFinite(e[1]))) } : {});
  for (const k in A) if (A[k].value !== A[k].default) settings[k] = A[k].value;
  const b = { parts, settings }; return same(b) ? undefined : b;
}
export const choices = (id, build, slot) => { const c = CARS[id], now = partIds(c, build)[slot], stock = partIds(c)[slot]; return { now, stock, list: optionsFor(c, build, slot), name: COMPONENTS[now].name }; };
export const withPart = (id, build, slot, part) => cleanBuild(id, { parts: { ...build?.parts, [slot]: part }, settings: build?.settings });
export const knobs = (id, build) => adjustments(partSet(partIds(CARS[id], build)), build);
export function turnKnob(id, build, key, d) { const a = knobs(id, build)[key], v = Math.round(Math.min(a.max, Math.max(a.min, a.value + d * a.step)) * 1000) / 1000; return cleanBuild(id, { parts: build?.parts, settings: { ...build?.settings, [key]: v } }); }
export const changes = b => Object.keys(b?.parts || {}).length;

const memo = new Map(), measured = {};
const measure = (id, build) => { const p = vehicleParams(id, build); return [zeroToHundred(p), topSpeed(p)]; };
/** Ficha con las piezas puestas. De serie se enseñan los datos reales; modificado, el real por lo que cambia en el banco de pruebas. */
export function sheetOf(id, build) {
  const key = id + JSON.stringify(build || 0); if (memo.has(key)) return memo.get(key);
  const s = specOf(id, build), r = CARS[id].real; let sprint = r.zeroToHundred, top = r.topSpeed;
  if (!same(build)) { const a = measured[id] ||= measure(id), b = measure(id, build); sprint *= b[0] / a[0]; top *= b[1] / a[1]; }
  const out = { ...s, pr: buildRating(CARS[id], build), sprint, top: Math.round(top), stock: same(build) }; memo.set(key, out); return out;
}
const roads = new Map();
/** Lo que se nota al volante, medido en el banco: metros de 100 a 0 y aceleración lateral (g) que aguanta en curva. Se mide con el motor y el cambio de serie, que no agarran ni frenan: su efecto solo sería ruido del banco. Tarda unos 20 ms la primera vez. */
const MOTIVE = ['airFilter', 'exhaust', 'camshaft', 'ecu', 'internals', 'turbo', 'cooling', 'gearbox', 'clutch'];
export function roadOf(id, build) { if (build?.parts) { const parts = Object.fromEntries(Object.entries(build.parts).filter(([k]) => !MOTIVE.includes(k))); build = { ...build, parts }; if (!Object.keys(parts).length && !build.kit && !Object.keys(build.settings || {}).length) build = undefined; } const key = id + JSON.stringify(build || 0); if (!roads.has(key)) { const p = vehicleParams(id, build); roads.set(key, { stop: brakingDistance(p), grip: lateralGrip(p) }); } return roads.get(key); }
/** ¿Salen los rivales de serie? Sí con un utilitario sin tocar (de 290 a 330 PR). Si lo mejoras, o llevas el Delta o el Mini, montan piezas hasta igualar tus PR. */
export const stockRivals = (mine, myBuild) => same(myBuild) && buildRating(CARS[mine]) < 340;
export function rivalBuild(id, order, mine, myBuild, prep = 1) { return prep === 1 && stockRivals(mine, myBuild) ? undefined : cleanBuild(id, matchBuild(CARS[id], buildRating(CARS[mine], myBuild) * prep, order, myBuild)); }
let turn = 0; /** La próxima vez salen otros rivales de entre los parecidos. */
export const shuffle = () => { turn = Math.random() * 1e9 | 0; };
const FEWEST = 7; // con las marcas reales, que son diez modelos, salen los siete más parecidos y se repiten
/** Los modelos que salen contra ti: primero los que no te superan ya de serie, y entre ellos los de PR más parecidos. `among`: si pasa de `n`, se sortean entre esos tantos más parecidos. */
export function rivalsFor(ids, mine, myBuild, n, among = 0) {
  const me = buildRating(CARS[mine], myBuild), rank = id => { const d = buildRating(CARS[id]) - me; return d > 12 ? 1000 + d : Math.abs(d); }, L = ids.filter(id => id !== mine);
  let keep = [...L].sort((a, b) => rank(a) - rank(b)).slice(0, Math.max(n, among)); if (among > n) { let s = turn + 7; const r = () => (s = s * 48271 % 2147483647) / 2147483647; r(); keep = keep.map(id => [id, r()]).sort((a, b) => a[1] - b[1]).slice(0, n).map(q => q[0]); } if (L.length < n) return Array.from({ length: n }, (_, i) => keep[i % Math.min(FEWEST, keep.length)]); return L.filter(id => keep.includes(id));
}
/** El mismo coche con otras gomas, para los tramos de rally: las del garaje no se tocan. */
export const withTyres = (id, build, tyres) => withPart(id, build, 'tyres', tyres);
/** Lo que baja la carrocería (m) para dibujarla en su sitio. */
export const dropOf = (id, build) => vehicleParams(id, build).rideDrop;
