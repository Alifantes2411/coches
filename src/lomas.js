// Montes de verdad que se suman al terreno: el que atraviesa un túnel, la ladera de una galería y los cerros donde se apoya un acueducto o un viaducto. Bajan solos hacia la pista, las gradas, los boxes, el mar y lo que ya esté reservado.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
/** Colinas del campo que también dan sombra, por circuito: [x, z, radio]. Casi ninguna lo necesita; en estas, el sol entraba por dentro del monte y dejaba franjas claras en mitad de la umbría. */
const SOMBRAS = { estiria: [[484, 271, 150]] };
/** Las mismas colinas como si fueran montes, con su peso, para `sombraDe`. `sube`: metros del terreno por encima de la pista. */
export const colinas = (id, sube) => (SOMBRAS[id] || []).map(([x, z, R]) => ({ o: { x, z, R }, peso: (o, a, b) => Math.hypot(a - o.x, b - o.z) < o.R && sube(a, b) > 1.5 ? 1 : 0 }));
/** La malla basta que da la sombra de un monte: cada punto, 1,5 m por debajo de lo más bajo que hay a su alrededor. `height`: el terreno con lo que tapa los túneles; `malla`: el terreno como se dibuja. */
export function sombraDe(o, peso, height, malla) {
  const n = Math.ceil(o.R * 2 / 9), P = [], I = [], k = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = o.x - o.R + i * 9, z = o.z - o.R + j * 9, w = peso(o, x, z); k.push(w > .04); let y = 0; if (w > .04) { y = height(x, z); for (const a of [-4.5, 0, 4.5]) for (const b of [-4.5, 0, 4.5]) { const h = height(x + a, z + b), v = malla(x + a, z + b); y = Math.min(y, h - v > 3 ? h : v); } /* encima de un túnel cuenta lo que lo tapa: con la zanja, el sol se colaba por dentro del monte */ y -= 1.5; } P.push(x, y, z); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * (n + 1) + i; if (k[q] && k[q + 1] && k[q + n + 1] && k[q + n + 2]) I.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } return { P, I };
}
/** Giro de una muestra de roca, que mira hacia +z, para que dé la cara cuesta abajo. (gx, gz): hacia dónde sube. */
export const cuestaAbajo = (gx, gz) => Math.atan2(-gx, -gz);
export function planLomas(T, TH) {
  const N = T.N, L = [], sinBoxes = !!(T.data.rally || T.data.road), xb = T.at(0).x - 50, PIT = T.data.pit || 1, gradas = (TH.stands || []).map(q => { const c = T.at(q.s * T.len, q.side * 30); return [c.x, c.z, q.len / 2 + 8]; });
  // metros hasta la barrera más cercana: dentro de ella (grava y césped incluidos) el terreno no se toca
  const hasta = (p, x, z) => { const a = x - p[0], b = z - p[1]; return Math.sqrt(a * a + b * b) - (a * p[2] + b * p[3] < 0 ? p[4] : p[5]); }, punto = i => [T.x[i], T.z[i], -T.tz[i], T.tx[i], T.edge(i, -1), T.edge(i, 1)];
  /** Sitio libre alrededor de un punto: metros a la barrera más cercana (sin contar el tramo `[a, b]`). */
  const todos = [], GRUPO = 48, grupos = []; let ultimo = 0; // el trazado, en grupos de puntos con su círculo: los que quedan más lejos que lo ya encontrado no se miran. Da lo mismo que mirarlos todos y tarda mucho menos
  for (let a = 0; a < N; a += GRUPO) { const b = Math.min(N, a + GRUPO); let X = 0, Z = 0, n = 0, r = 0, e = 0; for (let i = a; i < b; i += 3) { X += T.x[i]; Z += T.z[i]; n++; } X /= n; Z /= n; for (let i = a; i < b; i += 3) { r = Math.max(r, Math.hypot(T.x[i] - X, T.z[i] - Z)); e = Math.max(e, T.edge(i, -1), T.edge(i, 1)); } grupos.push([a, b, X, Z, r + e]); }
  const claro = (x, z, tramo) => { let m = 1e12; const n = grupos.length, j0 = ultimo; for (let k = 0; k < n; k++) { const j = (j0 + k) % n, g = grupos[j], dx = x - g[2], dz = z - g[3], R = m + g[4]; if (R < 0 || dx * dx + dz * dz > R * R) continue; for (let i = g[0]; i < g[1]; i += 3) { if (tramo && i >= tramo[0] && i <= tramo[1]) continue; const d = hasta(todos[i] ||= punto(i), x, z); if (d < m) { m = d; ultimo = j; } } } return m; };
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
  // ---------- el relieve del campo: colinas junto a la pista y sierras más altas detrás; en el desierto, dunas ----------
  // Se guarda en una rejilla de 8 m que se rellena según se pide: la cuenta mira todo el trazado y todo lo que hay puesto.
  const ESC = TH.zone?.scene || '', dunas = !!TH.sand && /desierto/.test(ESC), [h0, h1] = TH.hills || [0, 0], cerca = dunas ? 21 : clamp(h0 * .95, 21, 54), lejos = dunas ? 46 : clamp(h1 * .26, 64, 190) * (/sabana/.test(ESC) ? .7 : 1), PASO = 8, celdas = new Map(); let ocupa = null;
  const suave = (x, z) => vn(x, z) * .62 + vn(x * 2.1 + 7, z * 2.1 + 3) * .27 + vn(x * 4.3 + 1, z * 4.3 + 8) * .11, cresta = n => { const k = 1 - Math.abs(2 * n - 1); return k * k; };
  function campo(x, z) {
    const m = mar(z) * boxes(x, z); if (m <= 0) return 0; const d = claro(x, z); if (d < 7) return 0; let k = m; for (const [a, b, r] of ocupa) { const dx = a - x, dz = b - z, R = r + 34; if (dx * dx + dz * dz < R * R) { k *= ss(r + 1, R, Math.sqrt(dx * dx + dz * dz)); if (k <= 0) break; } }
    const sierra = lejos * ss(80, 440, d) * (dunas ? cresta(suave(x * .0045 + 3, z * .0062 + 1)) : ss(.30, .82, suave(x * .0034 + 11, z * .0034 + 4)) * .75 + .35 * cresta(suave(x * .0052 + 2, z * .0052)));
    if (k <= 0) return 0; const loma = cerca * ss(6, 74, d) * (dunas ? cresta(suave(x * .0095 + z * .003, z * .013 + 5)) : ss(.31, .70, suave(x * .0088 + 21, z * .0088 + 13)) + .16 * suave(x * .03, z * .03 + 2)); return (loma + sierra) * k;
  }
  const nudo = (i, j) => { const q = i * 65536 + j; let v = celdas.get(q); if (v === undefined) celdas.set(q, v = campo(i * PASO, j * PASO)); return v; };
  const relieve = (x, z) => { if (!ocupa) return 0; const u = x / PASO, v = z / PASO, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (nudo(i, j) * (1 - a) + nudo(i + 1, j) * a) * (1 - b) + (nudo(i, j + 1) * (1 - a) + nudo(i + 1, j + 1) * a) * b; };
  return { L, pon, claro, peso, mar, boxes, relieve,
    /** Se llama cuando ya está decidido dónde va todo: a partir de ahí el terreno tiene colinas, menos donde `kept` guarda sitio. */
    ondula(kept) { ocupa = [...kept, ...gradas]; celdas.clear(); },
    /** La altura del terreno con los montes encima. */
    alza(x, z, h) { h += relieve(x, z); for (const o of L) { const k = peso(o, x, z); if (k <= 0) continue; const n = vn(x * .013 + 5, z * .013) * .6 + vn(x * .031, z * .031 + 9) * .28 + vn(x * .08 + 3, z * .08) * .12, t = o.cota === undefined ? h + o.A * k * (.70 + .62 * n) : h + Math.max(0, o.cota - h) * k * (1 + .22 * n); if (t > h) h = t; } return h; },
    /** Sitios para árboles en las laderas, con la espesura de cada circuito. */
    arboles(R, vale) { const out = []; for (const o of L) { const n = Math.min(260, (TH.trees || 0) * .085 * (o.ra * o.rl) / 24000 + 5) | 0; for (let t = 0, q = 0; q < n && t < n * 5; t++) { const a = R() * 6.283, r = Math.sqrt(R()) * .95, u = Math.cos(a) * r * o.ra, v = Math.sin(a) * r * o.rl, x = o.x + u * o.ux - v * o.uz, z = o.z + u * o.uz + v * o.ux; if (peso(o, x, z) < .06 || vn(x * .03 + 40, z * .03) < .34 || !vale(x, z)) continue; out.push([x, z, 0]); q++; } } return out; } };
}
