// Cómo va vestido un piloto: hombre o mujer, pelo, casco y su dibujo, mono y colores. Datos sueltos, sin gráficos; la figura la hace piloto.js.
/** Equipación de cada país: mono, segundo color y detalle. */
export const KIT = {
  es: ['#a30f16', '#e2a800', '#16181c'], it: ['#0d3f8f', '#e9ebec', '#0a7a3c'], fr: ['#14316e', '#e9ebec', '#c4161f'], pt: ['#0b5a34', '#b0121b', '#e2b100'], de: ['#17181b', '#c2121a', '#e0a400'], be: ['#1a1b1e', '#e0b000', '#c4141d'], nl: ['#e05a08', '#17181b', '#e9ebec'], ie: ['#0c6b3f', '#e9ebec', '#e0700c'], pl: ['#d9dbdd', '#c21030', '#17181b'], se: ['#0b4f8c', '#e6b800', '#e9ebec'], no: ['#a81426', '#13285c', '#e9ebec'], dk: ['#b01027', '#e9ebec', '#17181b'], fi: ['#dfe2e5', '#0b3c8a', '#17181b'], at: ['#c01226', '#e9ebec', '#17181b'], ch: ['#c21018', '#e9ebec', '#2a2d31'], hu: ['#0f5a3c', '#c02a34', '#e9ebec'], ro: ['#0b2f7c', '#e0b400', '#c01226'], cz: ['#123f7a', '#c91a20', '#e9ebec'], ee: ['#17181b', '#1a68c4', '#e9ebec'],
  jp: ['#e3e5e7', '#b8062a', '#17181b'], ar: ['#5b9fd2', '#e9ebec', '#e0a21c'], cl: ['#b8202a', '#123a86', '#e9ebec'], co: ['#e0b200', '#102f7c', '#c0121f'], pe: ['#b8131f', '#e9ebec', '#c9a227'], mx: ['#0a5a3a', '#e9ebec', '#b81420'], gb: ['#0c2a66', '#c1142a', '#e9ebec'], gr: ['#0f57a6', '#e9ebec', '#17181b'], tr: ['#c0101c', '#e9ebec', '#17181b'], ma: ['#a81826', '#0a5c36', '#d8b24a'], ae: ['#e4e5e6', '#0a6a36', '#c0121f'], th: ['#282a5e', '#b01a30', '#e9ebec'], au: ['#0a5238', '#e6b400', '#17181b'], ca: ['#c01420', '#e9ebec', '#17181b'], us: ['#1b2450', '#b01c30', '#e9ebec'], ke: ['#17181b', '#a81018', '#0a6632'], za: ['#0a6646', '#e0a81c', '#17181b'], br: ['#dfb800', '#0a8440', '#10307c'], kr: ['#e4e6e8', '#0c4592', '#c42c38'],
};
export const kitOf = nat => KIT[nat] || KIT.es;
/** Lo que se puede elegir: [id, nombre]. */
export const GARB = {
  sex: [['h', 'Hombre'], ['m', 'Mujer']],
  hair: [['corto', 'Recogido bajo el casco'], ['coleta', 'Coleta'], ['trenza', 'Trenza'], ['melena', 'Melena']],
  helmet: [['integral', 'Integral'], ['aero', 'Aerodinámico'], ['clasico', 'Clásico'], ['jet', 'De rally, con gafas']],
  art: [['franja', 'Franja'], ['liso', 'Liso'], ['mitades', 'Dos mitades'], ['anillos', 'Anillos'], ['rayo', 'Rayo'], ['estrella', 'Estrella'], ['cuadros', 'Bandera a cuadros']],
  suit: [['canesu', 'Canesú'], ['liso', 'Liso'], ['bandas', 'Banda cruzada'], ['mitades', 'Dos mitades'], ['retro', 'Rayas de carreras'], ['flecha', 'Flecha']],
};
export const HAIRS = [['Negro', '#17120f'], ['Castaño', '#4a2f1d'], ['Rubio', '#b98d4a'], ['Pelirrojo', '#8c3a17'], ['Gris', '#8f8f8d'], ['Azul', '#1f4fa8'], ['Rosa', '#c8407f']], VISORS = [['Ahumada', '#46566f'], ['Dorada', '#a8781c'], ['Roja', '#9a2418'], ['Verde', '#1f7a56'], ['Violeta', '#5a3a9c'], ['Plata', '#aab4bd']];
/** Colores que se eligen: canal y nombre. */
export const TINTS = [['c1', 'Mono'], ['c2', 'Segundo color del mono'], ['c3', 'Ribetes'], ['h1', 'Casco'], ['h2', 'Dibujo del casco'], ['h3', 'Filo del dibujo'], ['g1', 'Guantes y botas']];
const HEX = /^#[0-9a-f]{6}$/i, pick = (K, v) => K.some(q => q[0] === v) ? v : K[0][0], shade = (K, v) => K.some(q => q[1] === v) ? v : K[0][1];
/** Equipación completa: lo elegido y, en lo que falte, los colores de su país. */
export function garbOf(nat, g = {}) { const [a, b, c] = kitOf(nat), base = { c1: a, c2: b, c3: c, h1: b, h2: a, h3: c, g1: '#17181b' }, o = { nat: KIT[nat] ? nat : 'es' }; for (const k in GARB) o[k] = pick(GARB[k], g?.[k]); o.hc = shade(HAIRS, g?.hc); o.visor = shade(VISORS, g?.visor); for (const [k] of TINTS) o[k] = HEX.test(g?.[k]) ? g[k].toLowerCase() : base[k]; return o; }
/** Lo elegido, listo para guardar: solo lo que se ha cambiado, para que lo demás siga al país. */
export function cleanGarb(g) { const o = {}, ok = garbOf('es', g); if (!g || typeof g !== 'object') return null; for (const k in ok) if (k !== 'nat' && typeof g[k] === 'string' && g[k].toLowerCase() === ok[k]) o[k] = ok[k]; return Object.keys(o).length ? o : null; }
const ORDER = [...Object.keys(GARB), 'hc', 'visor', ...TINTS.map(t => t[0])];
/** La equipación en una palabra corta, para pedir su foto, y de vuelta. */
export const garbCode = q => ORDER.map(k => q[k].replace('#', '')).join('.'), garbFrom = (nat, code) => garbOf(nat, code ? Object.fromEntries(code.split('.').map((v, i) => [ORDER[i], /^[0-9a-f]{6}$/i.test(v) ? '#' + v : v])) : null);
const WOMEN = new Set('Nerea Olalla Vega Bianca Giada Silvia Camille Léa Beatriz Inês Matilde Annika Greta Nele Célestine Lotte Femke Lieke Aoife Niamh Hania Maja Ebba Linnea Tove Ingrid Tuva Freja Karla Signe Helmi Venla Elisa Marlene Flurina Nadja Dóra Réka Ioana Adéla Tereza Liis Triin Aoi Kaede Mei Sora Camila Martina Antonia Maite Catalina Juliana Fabiola Micaela Alejandra Mariana Ximena Eleanor Harriet Isla Poppy Dimitra Eleni Defne Selin Zeynep Nadia Salma Fatima Mariam Kanya Malee Suda Bridget Matilda Zoe Brooke Chloé Sophie Savannah Riley Achieng Faith Mercy Njeri Wanjiru Lerato Naledi Zanele Fernanda Larissa Eunji Jiwoo Yuna'.split(' '));
export const womanName = first => WOMEN.has(first);
/** Equipación de un rival: siempre la misma para cada uno, con los colores de su país repartidos a su manera. `p`: {i, n, f}. */
export function garbFor(p) {
  let s = (p.i * 2654435761 + 97) >>> 0; const r = n => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 >>> 0; return (s >>> 8) % n; }, [a, b, c] = kitOf(p.n), id = K => K[r(K.length)][0], sex = womanName(p.f) ? 'm' : 'h', K = [[a, b, c], [a, c, b], [b, a, c]][r(3)], H = [[b, a, c], [a, b, c], [c, a, b]][r(3)];
  return garbOf(p.n, { sex, hair: sex === 'm' ? id(GARB.hair) : r(9) ? 'corto' : 'coleta', helmet: ['integral', 'integral', 'aero', 'aero', 'clasico', 'jet'][r(6)], art: id(GARB.art), suit: id(GARB.suit), hc: HAIRS[r(5)][1], visor: VISORS[r(6)][1], c1: K[0], c2: K[1], c3: K[2], h1: H[0], h2: H[1], h3: H[2] });
}
