// Los circuitos de cada torneo según la categoría. En Amateur, los trazados más fáciles del país y de los vecinos; en Turismos entran las calles de la zona y las carreteras; en Élite, lo más difícil que haya cerca. Sin dependencias gráficas.
import { COUNTRIES, URBAN, landOf } from './paises.js';
import HARD from './assets/dificultad.json';
/** Dificultad de un circuito, de 0 a 100 (tools/dificultad.mjs), y en palabras. */
export const hardOf = id => HARD[id] ?? 50, hardText = id => { const v = hardOf(id); return v < 26 ? 'fácil' : v < 50 ? 'media' : v < 72 ? 'alta' : 'muy alta'; };
const ZONES = [['ES', 'PT', 'IT', 'GR', 'TR', 'FR'], ['GB', 'BE', 'DE', 'AT', 'FI'], ['MA', 'KE', 'ZA'], ['AE', 'TH', 'JP', 'AU'], ['CA', 'US', 'MX', 'BR', 'AR', 'CL']], CITY = new Set(URBAN.map(u => u.id));
const near = c => ZONES.find(z => z.includes(c.id)), ownOf = c => c.tracks.map(t => t[0]), cities = z => URBAN.filter(u => z.includes(u.country)).map(u => u.id), roads = z => COUNTRIES.filter(q => z.includes(q.id)).flatMap(ownOf);
/** Los tres circuitos de los 24 torneos de una categoría, del más fácil al más difícil. Se reparten para que salgan todos los que se pueda antes de repetir. */
function season(cls) {
  const used = {}, take = (L, cost, not) => { const id = L.filter(t => !not.includes(t)).sort((a, b) => cost(a) - cost(b) || (a < b ? -1 : 1))[0]; used[id] = (used[id] || 0) + 1; return id; }, n = id => used[id] || 0;
  return COUNTRIES.map(c => {
    const z = near(c), own = ownOf(c), out = [], add = (L, cost) => out.push(take(L, cost, out)); const home = URBAN.filter(u => u.country === c.id).map(u => u.id), street = home.length ? home : cities(z).length > 1 ? cities(z) : [...cities(z), ...cities(ZONES[0])];
    if (cls === 'P') { for (const t of own.filter(t => hardOf(t) <= 52)) add([t], () => 0); if (!out.length) add(own, hardOf); while (out.length < 3) add(roads(z), t => hardOf(t) + n(t) * 22); }
    else if (cls === 'T') { add(own, t => Math.abs(hardOf(t) - 60)); add(own, t => Math.abs(hardOf(t) - 60)); add(street, t => Math.abs(hardOf(t) - 60) + n(t) * 30); }
    else { add(own, t => -hardOf(t)); add(roads(z).filter(t => !own.includes(t)), t => n(t) * 26 - hardOf(t)); add([...cities(z), ...street], t => n(t) * 24 - hardOf(t) - (home.includes(t) ? 12 : 0)); }
    return out.sort((a, b) => hardOf(a) - hardOf(b));
  });
}
const PLAN = Object.fromEntries(['P', 'T', 'X'].map(k => [k, season(k)]));
export const planOf = (n, cls) => (PLAN[cls] || PLAN.P)[n], isStreet = id => CITY.has(id), homeId = id => landOf(id).id;
/** Cómo se llama el torneo de un país y qué se encuentra uno en él. */
export const TITLES = { P: ['Torneo', 'el Torneo', 'Trazados anchos y sencillos: lo mejor para aprender.'], T: ['Gran Trofeo', 'el Gran Trofeo', 'Carretera, curvas más cerradas y una carrera por las calles de la zona.'], X: ['Gran Premio', 'el Gran Premio', 'Lo más difícil de la zona: puertos, tierra y muros a un palmo, y con peor tiempo.'] };
