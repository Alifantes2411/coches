// Interiores de los coches inventados: diez cabinas que se comparten entre todos. Cada coche coloca la suya, la estira a su ancho y la tapiza con los colores de su marca.
const PI = Math.PI, GREY = { seat: '#d2d2d2', seat2: '#5b5b5b', acc: '#9a9da2' };
const DOOR = { 2: [[.845, -.390]], 5: [[.845, -.250], [-.300, -.95]] };
const LOOKS = {
  clas: { hood: 'box', pod: 0, vents: 'round', ends: 'round', ring: 'alu', panel: 'hard', split: .16, hub: 'round', spokes: [[.0, .014], [PI, .014], [-PI / 2, .016]], pal: { up: '#2b2622', low: '#4a4039', door: '#4a4039', roof: '#cfc8b6', rug: '#2a2420', wheel: '#17130f' }, dial: 'clas' },
  util: { hood: 'box', pod: 1, vents: 'rect', ends: 'rect', ring: 'slat', panel: 'hard', split: .30, hub: 'tri', spokes: [[.08, .026], [PI - .08, .026], [-PI / 2, .034]], pal: { up: '#2f3236', low: '#3b3e43', door: '#33363a', roof: '#a9aaa7', rug: '#1b1c1f', wheel: '#1d1e21' }, dial: 'util' },
  mod: { hood: 'box', pod: 3, vents: 'rect', ends: 'rect', ring: 'slat', panel: 'gloss', split: .23, hub: 'round', spokes: [[-.04, .030], [PI + .04, .030], [-PI / 2, .030]], pal: { up: '#25272a', low: '#4a4d51', door: '#3a3d41', roof: '#b7b8b5', rug: '#18191b', wheel: '#17181a' }, dial: 'digi' },
  dep: { hood: 'arc', pod: 0, vents: 'round', ends: 'round', ring: 'alu', panel: 'gloss', split: .34, hub: 'round', spokes: [[-.06, .022], [PI + .06, .022], [-PI / 2 + .26, .015], [-PI / 2 - .26, .015]], pal: { up: '#1d1e21', low: '#242629', door: '#212326', roof: '#2c2d30', rug: '#121315', wheel: '#111214' }, dial: 'c3' },
  tt: { hood: 'box', pod: 0, vents: 'rect', ends: 'rect', ring: 'slat', panel: 'black', split: .20, hub: 'box', spokes: [[-.05, .026], [PI + .05, .026], [-PI / 2, .032]], pal: { up: '#34352f', low: '#4c4c43', door: '#45463d', roof: '#a7a598', rug: '#20211d', wheel: '#1a1b19' }, dial: 'tt' },
};
/** Cabina: forma de los montantes, puertas y estilo. */
export const CABINS = { c2: ['clasica', 2, 'clas'], c5: ['clasica', 5, 'clas'], n2c: ['normal', 2, 'clas'], n2u: ['normal', 2, 'util'], n2m: ['normal', 2, 'mod'], n2s: ['normal', 2, 'dep'], n5u: ['normal', 5, 'util'], n5m: ['normal', 5, 'mod'], r2: ['recta', 2, 'tt'], r5: ['recta', 5, 'tt'] };
/** Cabina que le toca a un coche con las medidas `q`. */
export function cabinOf(car, q) { const cab = q.cab || 'normal', d = q.doors === 5 ? 5 : 2; if (cab === 'clasica') return 'c' + d; if (cab === 'recta') return 'r' + d; if (d === 5) return car.year < 2010 ? 'n5u' : 'n5m'; return car.year < 1985 ? 'n2c' : q.tail === 'mid' || q.tail === 'fast' || q.tail === 'sedan' ? 'n2s' : car.year < 2010 ? 'n2u' : 'n2m'; }
/** Rasgos de una cabina en el formato de interior.js. */
export function lookOf(id) { const [cab, d, s] = CABINS[id], L = LOOKS[s], r = cab !== 'normal'; return { ...L, pal: { ...GREY, ...L.pal }, doors: DOOR[d], belt: d === 5 ? -.27 : -.41, sill: .085, visor: r ? .42 : .175, mir: r ? .56 : .36, cowl: .93, res: L.hood === 'arc' ? .0105 : undefined }; }
/** Tapicería por marca: [asientos, mono del piloto, detalles del mono]. */
export const TRIM = {
  zalmora: ['#5c2a1c', '#d9541e', '#1b1d21'], clairval: ['#2f7378', '#0f7f86', '#f2f0e6'], moravik: ['#4c5a45', '#1e6b3c', '#e8eaec'], kronwerk: ['#33373d', '#1f3350', '#d8dadc'], nordhem: ['#8a7f6c', '#16407a', '#f7c500'],
  wexcombe: ['#6b2430', '#5b1220', '#d9c79a'], aldori: ['#7d1a1a', '#b10f1f', '#f4f6f8'], takumori: ['#4a4c50', '#ececec', '#a01622'], kazeno: ['#1f4f73', '#0b7fb8', '#f2f3f4'], sorabi: ['#6d6a86', '#3f3a8c', '#c9ccd4'],
  redmesa: ['#3a2a22', '#1b1d21', '#c8452a'], colterra: ['#7a5a38', '#9a5a16', '#1c1a17'], veldrand: ['#6e6a4a', '#4c5426', '#d8d2b4'], caipora: ['#3f6a48', '#1c8a3c', '#f1c40a'], cierzo: ['#3d4654', '#2b3038', '#f2c21a'], ilmari: ['#45596e', '#2a5f8f', '#f4f6f8'],
};
