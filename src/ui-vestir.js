// Vestuario: hombre o mujer, casco, mono y colores del piloto. Se abre al crearlo y, más tarde, desde la central.
import { GARB, HAIRS, TINTS, VISORS, cleanGarb, garbCode, garbOf, kitOf } from './equipacion.js';
const cap = s => s[0].toUpperCase() + s.slice(1), turn = (K, v, d) => K[(K.indexOf(v) + d + K.length) % K.length], PARTS = [['piloto', 'Piloto'], ['casco', 'Casco'], ['mono', 'Mono, guantes y botas']];
/** Lo que lleva puesto el piloto del jugador, o el que se está creando. */
export const wornBy = p => garbOf(p.nat, p.garb), mySolo = (p, pose = 'jarras') => `pilot:${p.nat}-${pose}-${garbCode(wornBy(p))}`;
/** Fila para elegir entre hombre y mujer. */
export const sexRow = (p, put, name) => ({ label: 'Piloto', kind: 'pick', text: () => garbOf(p.nat, p.garb).sex === 'm' ? 'Mujer' : 'Hombre', move: d => { put('sex', turn(['h', 'm'], garbOf(p.nat, p.garb).sex, d)); name?.(); } });
const mix = (L, not) => { let c; do c = L[Math.floor(Math.random() * L.length)]; while (not.includes(c)); return c; };
/** Colores al azar que casan: un tono fuerte, uno que contrasta y un ribete. */
function lucky(palette) { const dark = ['#17181b', '#0f1a33', '#2a2d31'], light = ['#e9ebec', '#d8dadc'], a = mix(palette, []), b = mix([...palette, ...light, ...dark], [a]), c = mix([...light, ...dark], [a, b]), h = Math.random() < .5 ? [b, a, c] : [a, b, c], one = K => K[Math.floor(Math.random() * K.length)][0]; return { helmet: one(GARB.helmet), art: one(GARB.art), suit: one(GARB.suit), visor: VISORS[Math.floor(Math.random() * VISORS.length)][1], c1: a, c2: b, c3: c, h1: h[0], h2: h[1], h3: h[2], g1: mix([...dark, ...light, a], []) }; }
/** Página del vestuario. `p`: piloto; `done`: se llama con cada cambio, para guardarlo. */
export function vestir(ui, p, palette, back, done = () => { }) {
  const put = (k, v) => { p.garb = cleanGarb({ ...p.garb, [k]: v }); done(); }, q = () => garbOf(p.nat, p.garb), tab = ui.ropero ||= 'piloto', name = (k, v) => GARB[k].find(e => e[0] === v)[1];
  const pick = (label, k) => ({ label, kind: 'pick', text: () => name(k, q()[k]), move: d => put(k, turn(GARB[k].map(e => e[0]), q()[k], d)) }), shade = (label, k, L) => ({ label, kind: 'pick', text: () => (e => `<i class="tono" style="background:${e[1]}"></i>${e[0]}`)(L.find(e => e[1] === q()[k])), move: d => put(k, turn(L.map(e => e[1]), q()[k], d)) }), paint = k => ({ label: TINTS.find(e => e[0] === k)[1], kind: 'color', get: () => q()[k], set: c => put(k, c) });
  const R = { piloto: [sexRow(p, put), pick('Pelo', 'hair'), shade('Color del pelo', 'hc', HAIRS)], casco: [pick('Casco', 'helmet'), pick('Dibujo', 'art'), shade('Visera', 'visor', VISORS), ...['h1', 'h2', 'h3'].map(paint)], mono: [pick('Corte', 'suit'), ...['c1', 'c2', 'c3', 'g1'].map(paint)] }[tab];
  return { title: 'Equipación', back, who: () => ({ garb: q(), pose: 'jarras', close: true }), rows: [{ label: 'Apartado', kind: 'pick', slim: true, lr: true, text: () => PARTS.find(e => e[0] === tab)[1], move: d => { ui.ropero = turn(PARTS.map(e => e[0]), tab, d); } }, ...R,
    { kind: 'go', plain: true, text: 'Combinar al azar', act: () => { p.garb = cleanGarb({ ...p.garb, ...lucky(palette) }); done(); ui.draw(); } }, { kind: 'go', plain: true, text: 'Colores de mi país', act: () => { const g = { ...p.garb }; for (const [k] of TINTS) delete g[k]; p.garb = cleanGarb(g); done(); ui.draw(); } }, { kind: 'go', text: 'Listo', act: () => ui.open(back) }] };
}
