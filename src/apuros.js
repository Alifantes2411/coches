// Cuando no llega para pagar: lo que se debe al equipo, lo que se puede vender para pagarlo (recambios, coches y licencias) y, si ni así, volver a empezar en Amateur o declararse en quiebra. Sin dependencias gráficas.
import * as C0 from './carrera.js'; import * as M from './mundo.js'; import * as BOX from './almacen.js'; import * as MAIL from './correo.js'; import { people } from './personal.js'; import { valueOf } from './ventas.js';
/** Lo que se debe y ya tenía que estar pagado: sueldos y primas de los que siguen y de los que se han ido. */
export const debtOf = C => (C.owed || 0) + people(C).reduce((n, m) => n + (m.late || 0), 0);
/** A quién se le debe: [[nombre, euros]]. */
export const creditors = C => [...people(C).filter(m => m.late > 0).map(m => [`${m.f} ${m.l}`, m.late]), ...(C.owed ? [['Gente que ya no está en el equipo', C.owed]] : [])];
/** Los recambios guardados se devuelven por lo que costaron. */
const boxes = C => Object.keys(C.box.p).filter(id => C.owned[id]).flatMap(id => BOX.parts(C, id).filter(q => q.have > 0).map(q => [id, q.k, q.have, q.spare]));
export const sparesValue = C => boxes(C).reduce((n, q) => n + q[2] * q[3], 0);
export function sellSpares(C) { const L = boxes(C); for (const [id, k, n] of L) for (let i = 0; i < n; i++) BOX.stock(C, id, k, -1); return L.length > 0; }
/** Lo que se puede vender: {cars: [{id, v}], lic: {id, v, down} o nada, spares, all}. `all`: lo que habría en la cuenta vendiéndolo todo. */
export function assets(C) { const cars = C0.garage(C).map(id => ({ id, v: valueOf(C, id).total })).sort((a, b) => a.v - b.v), lic = C0.topLicense(C), spares = sparesValue(C); return { cars, lic, spares, all: C.money + spares + cars.reduce((n, q) => n + q.v, 0) + C.lic.reduce((n, k) => n + C0.licenseValue(k), 0) }; }
/** Ni vendiéndolo todo llega. */
export const ruined = C => debtOf(C) > assets(C).all;
/** Paga todo lo que se debe. Quien cobra tarde se queda algo molesto, pero sigue. */
export function settleDebt(C) { const v = debtOf(C); if (!v || v > C.money) return false; C.money -= v; C.owed = 0; for (const m of people(C)) if (m.late) { m.owe = Math.max(0, m.owe - m.late); delete m.late; m.mood = Math.min(100, m.mood + 24); } C.mail.L = C.mail.L.filter(q => !q.same?.startsWith('debo')); return true; }
/** Lo que se pierde al volver a empezar. Lo demás (piloto, rivales, calendario, récords y ajustes de la partida) sigue igual. */
const LOST = ['money', 'model', 'owned', 'builds', 'colors', 'looks', 'cups', 'prep', 'fame', 'buzz', 'talk', 'deals', 'livery', 'offers', 'brands', 'pts', 'tours', 'best', 'cat', 'lic', 'end', 'care', 'box', 'sets', 'dmg', 'paid', 'gift', 'staff', 'mail', 'ads', 'owed', 'phone', 'abajo'];
/** Vuelve a Amateur sin nada y con el dinero del principio. Solo si no hay forma de pagar. */
export function restart(C) { if (!ruined(C)) return false; const N = C0.newCareer(), was = C0.catOf(C.cat).name; if (C.esc) C0.ESC.despide(C); for (const k of LOST) C[k] = N[k]; C0.CLUB.restart(C); MAIL.welcome(C); M.report(C.world, C0.absOf(C), 'tu', `${C.pilot.first} ${C.pilot.last} lo pierde todo y vuelve a empezar`, `Su equipo no podía pagar lo que debía. Deja ${was} y empieza de cero en ${C0.catOf('P').name}, con ${C0.START} € y sin coche.`, 'tu'); return true; }
/** El balance de la carrera, para la despedida: [[texto, valor]]. */
export const farewell = C => [['Temporadas', C.season], ['Carreras', C.races], ['Victorias', C.wins], ['Categoría', C0.catOf(C.cat).name], ['Deuda', debtOf(C)]];
