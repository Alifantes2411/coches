// El almacén del modo carrera: lo que lleva roto cada coche, los recambios que tienes y los juegos de neumáticos. Los golpes se quedan hasta que los arreglas, también entre las carreras de una prueba: con tus recambios o pagando al taller del circuito. Sin dependencias gráficas.
import { COMPONENTS, Damage, SAVED } from '../engine/index.ts';
import { JOBS, price } from './workshop.js';
import { careOf, isBad, nameOf, service, servicePrice, wear } from './mantenimiento.js';
import { carPrice } from './catalogo.js';
import { LENGTHS } from './duracion.js';
import { choices, withPart } from './parts.js';
import { SHORT } from './tyres.js'; import { perk } from './plantilla.js'; import { perk as casa } from './sede.js';
const cap = (v, a, b) => Math.max(a, Math.min(b, v)), JOB = Object.fromEntries(JOBS.map(j => [j.part, j]));
/** Lo que arregla un recambio, en daño de esa parte (0..1): un golpe fuerte pide dos o tres. */
export const FIX = .35;
/** Horas que hay en el circuito entre carrera y carrera para montar tus recambios. Ni cambiar ruedas ni pagar al taller del circuito las gastan. */
export const HOURS = 4;
/** Ampliaciones del almacén: huecos y lo que cuesta pasar a cada una. */
export const SHELVES = [[10, 0], [14, 900], [18, 2500], [24, 6000]];
const TYRE = 2; // huecos que ocupa un juego de neumáticos
/** size: huecos que ocupa un recambio; hours: lo que se tarda en montarlo; name: cómo se llama la pieza. */
const KITS = { engine: { name: 'Radiador y motor', size: 3, hours: 2 }, suspension: { name: 'Suspensión y dirección', size: 2, hours: 2 }, body: { name: 'Chapa', size: 2, hours: 1 }, glass: { name: 'Cristales y faros', size: 1, hours: 1 } };
/** Vida de cada goma: km de una carrera corta hasta gastarse del todo. Las que más agarran, menos. */
export const LIFE = { Tire_Eco_Hard: 130, Tire_AllSeason: 85, Tire_Comfort_Standard: 90, Tire_Sport_Street: 70, Tire_SemiSlick_Track: 42, Tire_Slick_Race: 28, Tire_Rally_Gravel: 45, Tire_Rain: 60 };
/** Lo que se paga de la tarifa del taller: menos en un utilitario que en un coche caro, y menos por golpe cuanto más largas son las carreras, porque hay más ocasiones. */
export const rateOf = (C, id) => LENGTHS[C.length].repair * .3 * cap(Math.sqrt(carPrice(id) / 7000), .8, 2.6) * (1 - casa(C, 'taller'));

// ---------- lo roto ----------
export function damageOf(C, id) { const d = new Damage(); d.load(C.dmg[id]); return d; }
/** Guarda los golpes con los que acaba un coche; si está entero, no guarda nada. */
export function setDamage(C, id, list) { if (!C.owned[id]) return; const L = (list || []).map(v => Math.round(v * 1e3) / 1e3); if (L.some((v, i) => i < SAVED && v > 0)) C.dmg[id] = L; else delete C.dmg[id]; }
/** Todo lo que se puede arreglar o cambiar en un coche: [{k, name, hit, level, need, have, size, hours, state, tone, cost, spare}]. `hit`: es de golpes y no de mantenimiento; `level`: 0, entero; `need`: recambios que hacen falta; `cost`: lo que cobra el taller por dejarlo nuevo; `spare`: lo que vale un recambio. */
export function parts(C, id) {
  const d = damageOf(C, id), r = rateOf(C, id), have = k => C.box.p[id]?.[k] || 0;
  return [...JOBS.map(j => { const l = d.partLevel(j.part), on = l >= .01; return { k: j.part, ...KITS[j.part], hit: true, level: l, need: on ? Math.max(1, Math.ceil((l - .05) / FIX)) : 0, have: have(j.part), state: !on ? 'Entero' : l < .3 ? 'Golpe leve' : l < .65 ? 'Golpe fuerte' : 'Destrozado', effect: on ? j.effect(d) : '', tone: !on ? '#6fdf92' : l < .3 ? '#ffc73a' : l < .65 ? '#ff9a3a' : '#ff5a3e', left: 1 - l, cost: price(j, d, r * (1 - perk(C, 'mecanico', 'taller'))), spare: Math.max(10, Math.round(j.full * r * .3 * (1 - perk(C, 'piezas', 'pieza')) / 10) * 10) }; }),
    ...careOf(id).map(q => { const w = wear(C, id, q.id), bad = isBad(C, id, q.id); return { k: q.id, name: nameOf(q, id), size: 1, hours: 1, hit: false, level: w, need: bad || w >= 1 ? 1 : 0, have: have(q.id), state: bad ? q.fail.name : w >= 1 ? 'Toca cambiarlo' : w >= .7 ? 'Toca pronto' : 'Bien', effect: '', tone: bad || w >= 1.3 ? '#ff5a3e' : w >= 1 ? '#ff9a3a' : w >= .7 ? '#ffc73a' : '#6fdf92', left: cap(1 - w, 0, 1), cost: w || bad ? servicePrice(C, id, q) : 0, spare: Math.round(servicePrice({ care: {} }, id, q) * (1 - perk(C, 'piezas', 'pieza')) / 5) * 5 }; })];
}
export const partOf = (C, id, k) => parts(C, id).find(q => q.k === k);
/** Golpes que quitan rendimiento o se ven mucho, para avisar. */
export const hurt = (C, id) => id && C.owned[id] ? parts(C, id).filter(q => q.hit && q.level >= .04) : [];
/** Lo que pierde ahora por los golpes: {power, grip, drag}, en tantos por uno. */
export function loss(C, id) { const d = damageOf(C, id); return { power: 1 - d.power, grip: 1 - (d.grip[0] + d.grip[1] + d.grip[2] + d.grip[3]) / 4, drag: d.drag - 1 }; }
function mend(C, id, k, share) { const d = damageOf(C, id); if (share <= 0) d.repair(k); else d.ease(k, share); setDamage(C, id, d.save()); }
/** Lo que cobra de más el taller del circuito, el que arregla en mitad de una prueba, frente al de la ciudad. */
export const TRACK = 1.25;
/** Precio de un arreglo. `live`: se hace en el circuito. */
export const bill = (cost, live) => live ? Math.ceil(cost * TRACK / 10) * 10 : cost;
/** El taller: paga y deja nuevo. */
export function repair(C, id, k, live) { const q = C.owned[id] && partOf(C, id, k), p = q && bill(q.cost, live); if (!q || !q.cost || p > C.money) return false; if (!q.hit) { if (!service(C, id, k)) return false; C.money -= p - q.cost; return true; } C.money -= p; mend(C, id, k, 0); return true; }
/** Lo que conviene arreglar, de lo que más se nota corriendo a lo que menos, y hasta dónde llega el dinero: {L, all, can, pay}. `hits`: solo los golpes. */
export function plan(C, id, live, hits) {
  const rank = q => q.k === 'engine' ? 0 : q.k === 'suspension' ? 1 : isBad(C, id, q.k) ? 2 : q.k === 'body' ? 3 : q.hit ? 5 : 4; let left = C.money;
  const L = parts(C, id).filter(q => q.cost && (q.hit ? q.need : !hits && (q.need || q.level >= .7))).map(q => ({ ...q, cost: bill(q.cost, live) })).sort((a, b) => rank(a) - rank(b)), can = L.filter(q => q.cost <= left && ((left -= q.cost), true)), sum = L => L.reduce((n, q) => n + q.cost, 0); return { L, all: sum(L), can, pay: sum(can) };
}
/** Paga de una vez todo lo que dice `plan` y se puede pagar. */
export function repairPlan(C, id, live, hits) { const { can } = plan(C, id, live, hits); let n = 0; for (const q of can) if (repair(C, id, q.k, live)) n++; if (n && !parts(C, id).some(q => q.hit && q.need)) delete C.dmg[id]; return n > 0; }
/** Lo que costaría dejar arreglados todos los golpes. */
export const repairAllPrice = (C, id) => parts(C, id).filter(q => q.hit).reduce((n, q) => n + q.cost, 0);
export function repairAll(C, id) { const p = repairAllPrice(C, id); if (!p || p > C.money) return false; C.money -= p; delete C.dmg[id]; return true; }
/** Monta un recambio tuyo. Con menos de los que hacen falta, se queda a medias. */
export function fit(C, id, k) {
  const q = C.owned[id] && partOf(C, id, k); if (!q || !q.have || !(q.need || !q.hit && q.level)) return false; take(C, id, k);
  if (q.hit) mend(C, id, k, (q.need - 1) / q.need); else { const B = C.care[id]; delete B.w[k]; B.bad = B.bad.filter(b => b !== k); } return true;
}
function take(C, id, k) { const L = C.box.p[id]; if (--L[k] < 1) delete L[k]; if (!Object.keys(L).length) delete C.box.p[id]; }

// ---------- recambios ----------
export const roomOf = C => SHELVES[C.box.lv][0];
const sizeOf = k => KITS[k]?.size || 1;
/** Huecos ocupados: los recambios de todos tus coches y los juegos de ruedas que no están puestos. */
export const usedOf = C => Object.values(C.box.p).reduce((n, L) => n + Object.entries(L).reduce((m, [k, v]) => m + v * sizeOf(k), 0), 0) + Object.keys(C.sets).reduce((n, id) => n + (C.sets[id].L.length - 1) * TYRE, 0);
export const freeOf = C => roomOf(C) - usedOf(C);
/** Compra un recambio (d = 1) o lo devuelve por lo que costó (d = -1). Devuelve '' o por qué no se puede. */
export function stock(C, id, k, d) {
  const q = partOf(C, id, k); if (!q) return 'No existe'; if (d < 0) { if (!q.have) return 'No tienes'; take(C, id, k); C.money += q.spare; return ''; }
  if (q.size > freeOf(C)) return 'No cabe'; if (q.spare > C.money) return 'No te llega'; C.money -= q.spare; const L = C.box.p[id] ||= {}; L[k] = (L[k] || 0) + 1; return '';
}
export function grow(C) { const n = SHELVES[C.box.lv + 1]; if (!n || n[1] > C.money) return false; C.money -= n[1]; C.box.lv++; return true; }
/** Recambios que se llevan para un coche. */
export const carried = (C, id) => Object.values(C.box.p[id] || {}).reduce((a, b) => a + b, 0);
/** Lo que conviene mirar antes de una prueba de varias carreras: [{icon, text}]. Vacío si vas bien. */
export function warnings(C, id, many) {
  const out = [], H = hurt(C, id), low = L => L.map(q => q.name.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' y $1'), on = mounted(C, id); if (H.length) out.push({ icon: 'llave', text: `Tu coche sale golpeado: <b>${low(H)}</b>.` });
  if (on.w >= .8) out.push({ icon: 'rueda', text: `Tus neumáticos están <b>casi gastados</b>: les queda un ${Math.round((1 - on.w) * 100)} %.` });
  if (many) { const no = ['engine', 'suspension'].filter(k => !(C.box.p[id]?.[k])); if (no.length > 1) out.push({ icon: 'ajustes', text: 'No llevas <b>recambios de motor ni de suspensión</b>. En el circuito, arreglarlo cuesta un 25 % más.' }); } return out;
}

// ---------- neumáticos ----------
/** Juegos de un coche: {on, L: [{t, w}]}. `w`: desgaste, de 0 a 1. Si no hay nada apuntado, lleva los que tiene montados, nuevos. */
export const setsOf = (C, id) => C.sets[id] ||= { on: 0, L: [{ t: choices(id, C.builds[id], 'tyres').now, w: 0 }] };
export const mounted = (C, id) => { const S = setsOf(C, id); return S.L[S.on]; };
export const tyreText = q => `${SHORT[q.t]}, al ${Math.round((1 - q.w) * 100)} %`;
const shoe = (C, id) => { const b = withPart(id, C.builds[id], 'tyres', mounted(C, id).t); if (b) C.builds[id] = b; else delete C.builds[id]; };
export function mount(C, id, i) { const S = setsOf(C, id); if (!S.L[i]) return false; S.on = i; shoe(C, id); return true; }
export const turn = (C, id, d) => { const S = setsOf(C, id); return mount(C, id, (S.on + d + S.L.length) % S.L.length); };
export function junk(C, id, i) { const S = setsOf(C, id); if (i === S.on || !S.L[i]) return false; S.L.splice(i, 1); if (S.on > i) S.on--; return true; }
/** El juego menos gastado de un tipo, o -1. */
export const bestSet = (C, id, t) => setsOf(C, id).L.reduce((k, q, i, L) => q.t === t && (k < 0 || q.w < L[k].w) ? i : k, -1);
/** Compra un juego nuevo por `cost` euros. `on`: se monta ya, y el que estaba puesto va al almacén o, si no cabe o está casi gastado, se tira. Devuelve '' o por qué no se puede. */
export function buySet(C, id, t, cost, on) {
  if (cost > C.money) return 'No te llega'; const S = setsOf(C, id), old = S.on; if (!on && TYRE > freeOf(C)) return 'No cabe'; const bin = on && (S.L[old].w >= .8 || TYRE > freeOf(C)); C.money -= cost; S.L.push({ t, w: 0 }); if (on) { S.on = S.L.length - 1; if (bin) junk(C, id, old); shoe(C, id); } return '';
}
/** Pone un tipo de goma desde el taller: el juego que ya tengas o uno nuevo, que ya se ha pagado. */
export function swapTo(C, id, t) { const S = setsOf(C, id), i = bestSet(C, id, t); if (i >= 0) S.on = i; else { S.L.push({ t, w: 0 }); const old = S.on; S.on = S.L.length - 1; if (S.L[old].w >= .8 || freeOf(C) < 0) junk(C, id, old); } }
/** Gasta las gomas puestas con los km de una carrera; `long`: cuántas veces más larga que la corta. */
export function roll(C, id, km, long = 1) { if (!C.owned[id] || !(km > 0)) return; const q = mounted(C, id); q.w = Math.min(1, Math.round((q.w + km / long / LIFE[q.t] * (1 - perk(C, 'ruedas', 'dura'))) * 1e3) / 1e3); }

// ---------- partidas guardadas ----------
/** Deja limpios los daños, los recambios y los juegos de ruedas. En las partidas de antes, cada tipo de goma comprado pasa a ser un juego nuevo. */
export function clean(C, raw) {
  const int = (v, m) => Number.isInteger(v) && v > 0 ? Math.min(m, v) : 0; C.box = { lv: Math.min(SHELVES.length - 1, int(raw.box?.lv, 9)), p: {} }; C.sets = {}; C.dmg = {};
  for (const id in C.owned) {
    const hurt = raw.dmg?.[id]; if (Array.isArray(hurt) && hurt.length >= SAVED && hurt.slice(0, SAVED).every(Number.isFinite)) { const d = new Damage(); d.load(hurt); setDamage(C, id, d.save()); } // `load` descarta los golpes de detrás si no cuadran
    const keys = [...JOBS.map(j => j.part), ...careOf(id).map(q => q.id)], p = {}; for (const k of keys) { const n = int(raw.box?.p?.[id]?.[k], 12); if (n) p[k] = n; } if (Object.keys(p).length) C.box.p[id] = p;
    const can = choices(id, C.builds[id], 'tyres'), ok = t => can.list.includes(t), now = can.now, S = raw.sets?.[id]; let L = (Array.isArray(S?.L) ? S.L : []).filter(q => q && ok(q.t)).slice(0, 12).map(q => ({ t: q.t, w: Number.isFinite(q.w) ? cap(q.w, 0, 1) : 0 })), on = S && L[S.on]?.t === now ? S.on : L.findIndex(q => q.t === now);
    if (!S) { const own = (raw.owned?.[id] || []).filter(t => ok(t) && t !== now); L = [now, ...new Set(own)].map(t => ({ t, w: 0 })); on = 0; } else if (on < 0) { L.push({ t: now, w: 0 }); on = L.length - 1; } C.sets[id] = { on, L }; C.owned[id] = C.owned[id].filter(k => COMPONENTS[k]?.slot !== 'tyres');
  }
}
/** Lo que se va con el coche al venderlo. */
export function drop(C, id) { delete C.box.p[id]; delete C.sets[id]; delete C.dmg[id]; }
