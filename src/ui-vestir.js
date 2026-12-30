// Vestuario: la cara rasgo a rasgo, el peinado, el casco, el mono y la ropa de calle del piloto, todo con el mando. Se abre al crearlo y, más tarde, desde la central.
import { GARB, TINTS, VISORS, cleanGarb, garbCode, garbOf } from './equipacion.js';
import { APARTADOS, RASGOS, caraAlAzar, cuanto, esLista, mueve, nombreDe, pone, tintaDe } from './rasgos.js';
const turn = (K, v, d) => K[(K.indexOf(v) + d + K.length) % K.length], PARTS = [...APARTADOS, ['casco', 'Casco'], ['mono', 'Mono de carreras'], ['ropa', 'Ropa de calle']], ES_CARA = new Set(APARTADOS.map(a => a[0]));
/** Lo que lleva puesto el piloto del jugador, o el que se está creando. */
export const wornBy = p => garbOf(p.nat, p.garb), mySolo = (p, pose = 'jarras') => `pilot:${p.nat}-${pose}-${garbCode(wornBy(p))}`;
/** Fila para elegir entre hombre y mujer. */
export const sexRow = (p, put, name) => ({ label: 'Piloto', kind: 'pick', text: () => garbOf(p.nat, p.garb).sex === 'm' ? 'Mujer' : 'Hombre', move: d => { const sex = turn(['h', 'm'], garbOf(p.nat, p.garb).sex, d); put('sex', sex); if (p.garb?.cara) put('cara', caraAlAzar({ nat: p.nat, sex, edad: p.age || 22 })); name?.(); } });
const mix = (L, not) => { let c; do c = L[Math.floor(Math.random() * L.length)]; while (not.includes(c)); return c; };
/** Colores al azar que casan: un tono fuerte, uno que contrasta y un ribete. */
function lucky(palette, tab) {
  const dark = ['#17181b', '#0f1a33', '#2a2d31'], light = ['#e9ebec', '#d8dadc'], a = mix(palette, []), b = mix([...palette, ...light, ...dark], [a]), c = mix([...light, ...dark], [a, b]), h = Math.random() < .5 ? [b, a, c] : [a, b, c], one = k => GARB[k][Math.floor(Math.random() * GARB[k].length)][0];
  if (tab === 'casco') return { helmet: one('helmet'), art: one('art'), acabado: one('acabado'), visor: VISORS[Math.floor(Math.random() * VISORS.length)][1], h1: h[0], h2: h[1], h3: h[2] };
  if (tab === 'mono') return { suit: one('suit'), c1: a, c2: b, c3: c, g1: mix([...dark, ...light, a], []) };
  let ropa; do ropa = one('ropa'); while (ropa === 'mono'); return { ropa, dibujo: one('dibujo'), pantalon: one('pantalon'), calzado: one('calzado'), r1: a, r2: b, p1: mix([...dark, '#2b3a55', '#6d6253', '#3d4248'], [a]), z1: mix([...dark, ...light, b], []) };
}
const barra = v => `<i class="mando"><i style="left:${Math.round(v * 100)}%"></i></i>`;
/** Página del vestuario. `p`: piloto; `done`: se llama con cada cambio, para guardarlo. */
export function vestir(ui, p, palette, back, done = () => { }) {
  const put = (k, v) => { p.garb = cleanGarb({ ...p.garb, [k]: v }); done(); }, q = () => garbOf(p.nat, p.garb), tab = PARTS.some(e => e[0] === ui.ropero) ? ui.ropero : ui.ropero = 'cabeza', name = (k, v) => GARB[k].find(e => e[0] === v)[1], cara = c => put('cara', c);
  const pick = (label, k) => ({ label, kind: 'pick', text: () => name(k, q()[k]), move: d => put(k, turn(GARB[k].map(e => e[0]), q()[k], d)) }), shade = (label, k, L) => ({ label, kind: 'pick', text: () => (e => `<i class="tono" style="background:${e[1]}"></i>${e[0]}`)(L.find(e => e[1] === q()[k])), move: d => put(k, turn(L.map(e => e[1]), q()[k], d)) }), paint = k => ({ label: TINTS.find(e => e[0] === k)[1], kind: 'color', get: () => q()[k], set: c => put(k, c) });
  const rasgo = r => ({ label: r[2], kind: 'pick', text: () => { const c = q().cara, t = tintaDe(c, r[0]); return esLista(r) ? `${t ? `<i class="tono" style="background:${t}"></i>` : ''}${nombreDe(c, r[0])}` : barra(cuanto(c, r[0])); }, move: d => cara(mueve(q().cara, r[0], d)) }), otra = () => { const o = caraAlAzar({ nat: p.nat, sex: q().sex, edad: p.age || 22 }); return pone(pone(o, 'gafas', nombreId('gafas')), 'gorra', nombreId('gorra')); }, nombreId = id => { const L = RASGOS.find(r => r[0] === id)[3], n = nombreDe(q().cara, id); return L.find(e => e[1] === n)[0]; };
  const calle = q().ropa !== 'mono', R = ES_CARA.has(tab) ? [...(tab === 'cabeza' ? [sexRow(p, put)] : []), ...RASGOS.filter(r => r[1] === tab && !(q().sex === 'm' && ['barba', 'barbaDensa', 'sombra'].includes(r[0]))).map(rasgo)]
    : tab === 'casco' ? [pick('Fuera del coche', 'casco'), pick('Forma', 'helmet'), pick('Dibujo', 'art'), pick('Acabado', 'acabado'), shade('Visera', 'visor', VISORS), ...['h1', 'h2', 'h3'].map(paint)] : tab === 'mono' ? [pick('Corte', 'suit'), ...['c1', 'c2', 'c3', 'g1'].map(paint)]
      : [pick('Qué lleva', 'ropa'), ...(calle ? [pick('Dibujo', 'dibujo'), paint('r1'), paint('r2'), ...(q().ropa === 'atado' ? [] : [pick('Pantalón', 'pantalon'), paint('p1'), pick('Calzado', 'calzado'), paint('z1')])] : [])];
  // cada apartado enseña lo suyo: la cara de cerca y sin casco, el casco puesto, el mono puesto
  const ver = () => ES_CARA.has(tab) ? { garb: { ...q(), casco: 'no' }, pose: 'jarras', close: true, zoom: 'cara' } : tab === 'casco' ? { garb: { ...q(), casco: 'puesto', ropa: 'mono' }, pose: 'jarras', close: true, zoom: 'cara' } : { garb: tab === 'mono' ? { ...q(), ropa: 'mono' } : q(), pose: 'jarras', close: true };
  const azar = ES_CARA.has(tab) ? [{ kind: 'go', plain: true, text: 'Otra cara al azar', act: () => { cara(otra()); ui.draw(); } }] : [{ kind: 'go', plain: true, text: 'Combinar al azar', act: () => { p.garb = cleanGarb({ ...p.garb, ...lucky(palette, tab) }); done(); ui.draw(); } }, { kind: 'go', plain: true, text: 'Colores de mi país', act: () => { const g = { ...p.garb }; for (const [k] of TINTS) delete g[k]; p.garb = cleanGarb(g); done(); ui.draw(); } }];
  return { title: 'Tu piloto', back, who: ver, rows: [{ label: 'Apartado', kind: 'pick', slim: true, lr: true, text: () => PARTS.find(e => e[0] === tab)[1], move: d => { ui.ropero = turn(PARTS.map(e => e[0]), tab, d); } }, ...R, ...azar, { kind: 'go', text: 'Listo', act: () => ui.open(back) }] };
}
