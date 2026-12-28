// Dorsales del campeonato: cada piloto lleva el suyo, del 1 al 999, y no hay dos iguales. Cada temporada se elige entre los que quedan libres.
export const LAST = 999, SPARE = 33; // de los 99 primeros, que son los más buscados, siempre quedan unos cuantos libres
const valid = n => Number.isInteger(n) && n > 0 && n <= LAST;
/** Azar propio de cada piloto y temporada: no toca el del resto del campeonato. */
const luck = (W, p, k) => { let s = ((W.seed >>> 0) % 99991 + p.i * 7919 + k * 104729) % 2147483646 + 1; for (let i = 0; i < 3; i++) s = s * 16807 % 2147483647; return () => (s = s * 16807 % 2147483647) / 2147483647; };
/** Quién lleva cada dorsal: Map(número, piloto). El tuyo no está aquí. */
export const owners = W => new Map(W.ps.filter(p => valid(p.d)).map(p => [p.d, p]));
/** Un dorsal libre al azar para un rival. */
function free(taken, r) {
  let low = 0; for (let n = 1; n < 100; n++) if (!taken.has(n)) low++; const small = low > SPARE && r() < .35, a = small ? 1 : 100, z = small ? 99 : LAST;
  for (let k = 0; k < 60; k++) { const n = a + Math.floor(r() * (z - a + 1)); if (!taken.has(n)) return n; } for (let n = LAST; n > 0; n--) if (!taken.has(n)) return n; return 0;
}
/** Da dorsal a quien no tiene, lo tiene repetido o lleva el tuyo (`W.mine`). Los demás conservan el suyo. */
export function deal(W, k = 0) {
  const taken = new Set(valid(W.mine) ? [W.mine] : []), out = []; for (const p of W.ps) if (valid(p.d) && !taken.has(p.d)) taken.add(p.d); else out.push(p);
  for (const p of out) { p.d = free(taken, luck(W, p, k)); taken.add(p.d); } return W;
}
/** Temporada nueva: uno de cada diez rivales cambia de dorsal, y el que deja puede cogerlo otro. */
export function shuffle(W, season) { const O = owners(W); for (const p of W.ps) { const r = luck(W, p, season); if (r() >= .1) continue; const taken = new Set(O.keys()); if (valid(W.mine)) taken.add(W.mine); const n = free(taken, r); if (n) { O.delete(p.d); p.d = n; O.set(n, p); } } return deal(W, season); }
/** Hay que elegir dorsal: es temporada nueva, o la partida es de antes de que hubiera que elegirlo. */
export const pending = C => !!(C.pilot && C.world) && C.numAt !== C.season;
export const isFree = (C, n) => valid(n) && !C.world.ps.some(p => p.d === n);
/** Te quedas con un dorsal para toda la temporada: va pintado, gratis, en todos tus coches. */
export function take(C, n, stock) { if (!pending(C) || !isFree(C, n)) return false; C.pilot.num = C.world.mine = n; C.numAt = C.season; for (const id in C.owned) C.looks[id] = { ...(C.looks[id] || stock()), num: n }; return true; }
