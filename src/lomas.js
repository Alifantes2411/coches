// Montes de verdad que se suman al terreno: el que atraviesa un túnel, la ladera de una galería y los cerros donde se apoya un acueducto o un viaducto. Bajan solos hacia la pista, las gradas, los boxes, el mar y lo que ya esté reservado.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export function planLomas(T, TH) {
  const N = T.N, L = [], sinBoxes = !!(T.data.rally || T.data.road), xb = T.at(0).x - 50, PIT = T.data.pit || 1, gradas = (TH.stands || []).map(q => { const c = T.at(q.s * T.len, q.side * 30); return [c.x, c.z, q.len / 2 + 8]; });
  // metros hasta la barrera más cercana: dentro de ella (grava y césped incluidos) el terreno no se toca
  const hasta = (p, x, z) => { const a = x - p[0], b = z - p[1]; return Math.sqrt(a * a + b * b) - (a * p[2] + b * p[3] < 0 ? p[4] : p[5]); }, punto = i => [T.x[i], T.z[i], -T.tz[i], T.tx[i], T.edge(i, -1), T.edge(i, 1)];
  /** Sitio libre alrededor de un punto: metros a la barrera más cercana (sin contar el tramo `[a, b]`). */
  const claro = (x, z, tramo) => { let m = 1e12; for (let i = 0; i < N; i += 3) { if (tramo && i >= tramo[0] && i <= tramo[1]) continue; const d = hasta(todos[i] ||= punto(i), x, z); if (d < m) m = d; } return m; }, todos = [];
  const mar = z => TH.sea ? ss(-30, -95, z - TH.sea.z) : 1, boxes = (x, z) => sinBoxes ? 1 : ss(0, 45, Math.hypot(Math.max(0, Math.abs(x - xb) - 245), Math.max(0, -20 - z * PIT, z * PIT - 78)));
  /**
   * Un monte. (x, z): centro; (ux, uz): rumbo de la pista; ra y rl: radio a lo largo y a lo ancho; A: metros que sube, o cota: altura de la cima;
   * tramo: índices de pista que van por dentro; lado: solo a ese lado del tramo; c: a cuántos metros de la pista (de su barrera) empieza a subir y a cuántos llega arriba.
   */
  function pon(o, kept = []) {
    o.R = Math.max(o.ra, o.rl); o.c ||= [2, 46]; const lejos = o.R + o.c[1] + 30; o.P = []; o.D = []; for (let i = 0; i < N; i += 2) { if (Math.hypot(T.x[i] - o.x, T.z[i] - o.z) > lejos) continue; if (o.tramo && i >= o.tramo[0] && i <= o.tramo[1]) o.D.push([T.x[i], T.z[i], -T.tz[i], T.tx[i]]); else o.P.push(todos[i] ||= punto(i)); }
    o.K = [...kept.map(q => [...q]), ...gradas].filter(([x, z, r]) => Math.hypot(x - o.x, z - o.z) < o.R + r + 26); L.push(o); return o;
  }
  /** Cuánto manda un monte en un punto, de 0 a 1. */
  function peso(o, x, z) {
    const dx = x - o.x, dz = z - o.z; if (Math.abs(dx) > o.R || Math.abs(dz) > o.R) return 0; const u = dx * o.ux + dz * o.uz, v = dz * o.ux - dx * o.uz, e = Math.hypot(u / o.ra, v / o.rl); if (e >= 1) return 0; let k = (1 - ss(o.llano || 0, 1, e)) * mar(z) * boxes(x, z); if (k <= 0) return 0;
    let m = 1e12; for (const p of o.P) { const d = hasta(p, x, z); if (d < m) m = d; if (m <= o.c[0]) return 0; } k *= ss(o.c[0], o.c[1], m); for (const [a, b, r] of o.K) if (k > 0) k *= ss(r, r + 26, Math.hypot(a - x, b - z));
    if (o.lado && k > 0) { let g = 1e12, l = 0; for (const p of o.D) { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < g) { g = d; l = (x - p[0]) * p[2] + (z - p[1]) * p[3]; } } g = Math.sqrt(g); k *= ss(T.half + 2, T.half + 44, g) * ss(0, .6, o.lado * l / (g + .01)); }
    return k;
  }
  return { L, pon, claro, peso, mar, boxes,
    /** La altura del terreno con los montes encima. */
    alza(x, z, h) { for (const o of L) { const k = peso(o, x, z); if (k <= 0) continue; const n = vn(x * .013 + 5, z * .013) * .6 + vn(x * .031, z * .031 + 9) * .28 + vn(x * .08 + 3, z * .08) * .12, t = o.cota === undefined ? h + o.A * k * (.70 + .62 * n) : h + Math.max(0, o.cota - h) * k * (1 + .22 * n); if (t > h) h = t; } return h; },
    /** Sitios para árboles en las laderas, con la espesura de cada circuito. */
    arboles(R, vale) { const out = []; for (const o of L) { const n = Math.min(260, (TH.trees || 0) * .085 * (o.ra * o.rl) / 24000 + 5) | 0; for (let t = 0, q = 0; q < n && t < n * 5; t++) { const a = R() * 6.283, r = Math.sqrt(R()) * .95, u = Math.cos(a) * r * o.ra, v = Math.sin(a) * r * o.rl, x = o.x + u * o.ux - v * o.uz, z = o.z + u * o.uz + v * o.ux; if (peso(o, x, z) < .06 || vn(x * .03 + 40, z * .03) < .34 || !vale(x, z)) continue; out.push([x, z, 0]); q++; } } return out; } };
}
