// Lo que el coche trae de serie en el capó y en el techo, como rejillas, adornos y antena, y si una pieza del taller lo pisa: con eso se quita del dibujo o se decide que la pieza no encaja.
import { mallasN } from './coche3d.js';
/** Trozos sueltos de un tramo de malla: { b: caja en los ejes del juego, L: triángulos }. `vale(x, y, z)`: solo cuentan los triángulos que empiezan ahí. */
export function trozos(g, t, o, vale = null) {
  const P = g.attributes.position.array, I = g.index.array, W = new Map(), F = [], cabo = i => { while (F[i] !== i) i = F[i] = F[F[i]]; return i; }, id = v => { const k = [0, 1, 2].map(c => Math.round(P[v * 3 + c] * 5e3)).join(); let q = W.get(k); if (q === undefined) { W.set(k, q = F.length); F.push(q); } return q; }, fin = t.ni < 0 ? I.length : t.i + t.ni, D = new Map();
  const S = []; for (let i = t.i; i < fin; i += 3) { const v = I[i] * 3; if (!vale || vale(P[v + 2] + o[2], P[v + 1] + o[1], -P[v] - o[0])) S.push(i); }
  for (const i of S) { const p = cabo(id(I[i])); F[cabo(id(I[i + 1]))] = p; F[cabo(id(I[i + 2]))] = cabo(p); }
  for (const i of S) { const k = cabo(id(I[i])); let c = D.get(k); if (!c) D.set(k, c = { b: [9, -9, 9, -9, 9, -9], L: [] }); c.L.push(i); for (let j = 0; j < 3; j++) { const v = I[i + j] * 3; [P[v + 2] + o[2], P[v + 1] + o[1], -P[v] - o[0]].forEach((x, e) => { c.b[e * 2] = Math.min(c.b[e * 2], x); c.b[e * 2 + 1] = Math.max(c.b[e * 2 + 1], x); }); } }
  return [...D.values()];
}
/** ¿Están pegadas dos cajas, a menos de dos centímetros y medio? */
export const toca = (a, b) => [0, 2, 4].every(k => a[k] < b[k + 1] + .025 && b[k] < a[k + 1] + .025);
/** Junta los trozos que están pegados, como las lamas de una rejilla o la varilla y el pie de una antena: se quitan o se quedan todos a la vez. */
export function grupos(L) {
  const G = L.map(e => [e]); for (let i = 0; i < G.length; i++) for (let j = 0; j < G.length; j++) if (i !== j && G[i].length && G[j].some(a => G[i].some(b => toca(a.b, b.b)))) { G[i].push(...G[j].splice(0)); j = -1; }
  for (const g of G) for (const e of g) e.grupo = g; return L;
}
/** ¿Alguna pieza del taller de la parte `parte` pasa por `dentro(x, y, z)` cerca de la caja `b`? Recorre sus triángulos de centímetro en centímetro. */
export function pasa(kit, parte, b, dentro) {
  for (const [g, i0, n, p] of kit ?? []) if (p === parte) { const P = g.attributes.position.array, I = g.index?.array; for (let i = i0; i < i0 + n; i += 3) {
    const [A, B, C] = [0, 1, 2].map(k => (I ? I[i + k] : i + k) * 3), fuera = k => Math.max(P[A + k], P[B + k], P[C + k]) < b[k * 2] - .02 || Math.min(P[A + k], P[B + k], P[C + k]) > b[k * 2 + 1] + .02; if (fuera(0) || fuera(2)) continue;
    const l = Math.max(Math.hypot(P[A] - P[B], P[A + 1] - P[B + 1], P[A + 2] - P[B + 2]), Math.hypot(P[A] - P[C], P[A + 1] - P[C + 1], P[A + 2] - P[C + 2]), Math.hypot(P[C] - P[B], P[C + 1] - P[B + 1], P[C + 2] - P[B + 2])), m = Math.min(120, Math.max(1, Math.ceil(l / .01)));
    for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { const a = 1 - (u + v) / m, q = k => P[A + k] * a + P[B + k] * u / m + P[C + k] * v / m; if (dentro(q(0), q(1), q(2))) return true; } } } return false;
}
/** Parte de la caja `b` que tapa el capó del taller vista desde arriba, de 0 a 1. */
export function tapa(kit, b) { const S = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 12; j++) S.push([b[0] + (b[1] - b[0]) * (i + .5) / 6, b[4] + (b[5] - b[4]) * (j + .5) / 12, 0]); pasa(kit, 'Hood', b, (x, _, z) => { for (const q of S) if (!q[2] && Math.abs(x - q[0]) < .011 && Math.abs(z - q[1]) < .011) q[2] = 1; return false; }); return S.filter(q => q[2]).length / S.length; }
/** Rejillas hundidas y tomas del capó de serie, que son un hueco o un bulto de verdad en la chapa: sus cajas, en los ejes del juego. Quitar lo suelto deja el hueco a la vista. */
export const huecos = a => a.huecos ??= ['Detail', 'Paint'].map(m => mallasN(a, 1).cuerpo[m]).filter(Boolean).flatMap(g => g.userData.tramos.filter(t => t.pieza === 'Hood').flatMap(t => trozos(g, t, [0, 0, 0]))).map(q => q.b).filter(b => b[3] - b[2] > .028 && b[3] - b[2] < .065 && b[1] - b[0] > .04 && b[1] - b[0] < .26 && b[5] - b[4] > .12 && b[5] - b[4] < .34 && Math.abs(b[4] + b[5]) < .84);
/** ¿El capó del taller pisa esa rejilla o ese adorno del de serie? Si solo sobresale, basta con que tape un trozo, porque a medias queda peor que sin ella; si está hundida, se quita cuando queda casi toda debajo. */
export const cubierto = (kit, e) => e.hondo ? tapa(kit, e.b) > .5 : e.grupo.some(({ b }) => pasa(kit, 'Hood', b, (x, _, z) => x > b[0] + .004 && x < b[1] - .004 && z > b[4] + .004 && z < b[5] - .004));
/** ¿Algo del techo atraviesa la antena de serie? La varilla va inclinada: cuenta lo que pase junto a ella, no por toda su caja. */
export const cruza = (kit, e) => e.grupo.some(({ b }) => { const fina = b[5] - b[4] < .015 && b[1] - b[0] > .05; return pasa(kit, 'Chassis_Core', b, (x, y, z) => x > b[0] - .004 && x < b[1] + .004 && y > b[2] + .008 && y < b[3] + .004 && z > b[4] - .006 && z < b[5] + .006 && (!fina || Math.abs(y - b[3] + (b[3] - b[2]) * (x - b[0]) / (b[1] - b[0])) < .03)); });
