// Mapa del modo carrera: países y provincias de España e Italia de Natural Earth (dominio público) → src/assets/mapa.json
//   node tools/recursos/mapa.mjs ne_50m_admin_0_countries.geojson ne_10m_admin_1_states_provinces.geojson
import fs from 'node:fs';
const [world, admin] = process.argv.slice(2).map(f => JSON.parse(fs.readFileSync(f, 'utf8')).features);
// proyección de Miller: se lee bien de lejos y al acercarse a un país no lo deforma
const X = lon => (lon + 180) * 10, Y = lat => { const f = Math.max(-60, Math.min(84, lat)) * Math.PI / 180; return 1320 - 1.25 * Math.log(Math.tan(Math.PI / 4 + .4 * f)) * 1800 / Math.PI; };
function thin(p, e) { // Douglas-Peucker
  const keep = new Uint8Array(p.length), S = [[0, p.length - 1]]; keep[0] = keep[p.length - 1] = 1;
  while (S.length) { const [a, b] = S.pop(), dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], l = Math.hypot(dx, dy); let m = 0, q = -1; for (let i = a + 1; i < b; i++) { const d = l < 1e-9 ? Math.hypot(p[i][0] - p[a][0], p[i][1] - p[a][1]) : Math.abs(dy * (p[i][0] - p[a][0]) - dx * (p[i][1] - p[a][1])) / l; if (d > m) { m = d; q = i; } } if (m > e) { keep[q] = 1; S.push([a, q], [q, b]); } }
  return p.filter((_, i) => keep[i]);
}
const area = p => Math.abs(p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2, rings = f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(p => p[0]);
/** Contorno de un conjunto de anillos: `e`, detalle; `min`, isla más pequeña que se dibuja (la mayor siempre). `move` recoloca los puntos. */
function draw(R, e, min, dec, move = q => q) {
  const P = R.map(r => r.map(([a, b]) => move([X(a), Y(b)]))).map(p => [p, area(p)]).sort((a, b) => b[1] - a[1]).filter(([, s], i) => !i || s > min), f = v => +v.toFixed(dec);
  return P.map(([p]) => { const t = thin(p, e).map(q => q.map(f)); if (t.length < 4) return ''; let s = 'M' + t[0].join(' '), [x, y] = t[0]; for (const q of t.slice(1, -1)) { s += `l${f(q[0] - x)} ${f(q[1] - y)}`; x = f(x + f(q[0] - x)); y = f(y + f(q[1] - y)); } return s.replace(/ -/g, '-') + 'z'; }).join('');
}
/** Centro del trozo más grande: ahí va el nombre y desde ahí se salta a los vecinos con el mando. */
const spot = R => { const r = R.map(q => q.map(([a, b]) => [X(a), Y(b)])).sort((a, b) => area(b) - area(a))[0], A = r.map(q => q[0]), B = r.map(q => q[1]); return [(Math.min(...A) + Math.max(...A)) / 2, (Math.min(...B) + Math.max(...B)) / 2, Math.max(...A) - Math.min(...A), Math.max(...B) - Math.min(...B)].map(v => +v.toFixed(1)); };
const CONT = { Europe: 'eu', Africa: 'af', Asia: 'as', 'North America': 'na', 'South America': 'sa', Oceania: 'oc' }, paises = [];
for (const f of world) {
  const p = f.properties, c = CONT[p.CONTINENT]; if (!c) continue; let R = rings(f), id = p.ISO_A2_EH || p.ISO_A2;
  if (id === 'FR') { const far = r => r[0][0] < -30 || r[0][1] < 25; paises.push({ id: '', n: '', c: 'sa', d: draw(R.filter(far), .5, 5, 1) }); R = R.filter(r => !far(r)); }
  paises.push({ id, n: p.NAME_ES, c, p: spot(R), d: draw(R, .45, 1.2, 1) });
}
// España e Italia con todo el detalle; Canarias, en su recuadro al suroeste de la península
const REG = { 'Canary Is.': 'Canarias', 'Foral de Navarra': 'Navarra', Valenciana: 'Comunidad Valenciana', 'Islas Baleares': 'Baleares' }, inset = ([x, y]) => [x + 54, y - 88];
const zone = a3 => admin.filter(f => f.properties.adm0_a3 === a3).map(f => { const p = f.properties, r = REG[p.region] || p.region; return { n: p.name_es || p.name, r, d: draw(rings(f), .025, .01, 2, r === 'Canarias' ? inset : undefined) }; });
const box = (w, s, e, n) => [X(w), Y(n), X(e) - X(w), Y(s) - Y(n)].map(v => +v.toFixed(1));
const out = { mundo: box(-169, -56, 180, 80), cont: { eu: box(-25, 34.5, 45, 71), af: box(-20, -36, 55, 38), as: box(26, -11, 150, 74), na: box(-168, 7, -52, 82), sa: box(-83, -56, -33, 13), oc: box(110, -48, 180, 0) }, caja: { ES: box(-10.2, 34.6, 4.8, 44.4), IT: box(6.2, 36.2, 18.8, 47.3) }, canarias: [...inset([X(-18.4), Y(29.6)]), X(-13.2) - X(-18.4), Y(27.4) - Y(29.6)].map(v => +v.toFixed(1)), paises, provincias: { ES: zone('ESP'), IT: zone('ITA') }, ciudad: Object.fromEntries(Object.entries({ alcaniz: [-.206, 41.08], riglos: [-.726, 42.349], autodromo: [11.37, 43.99], costa: [10.98, 42.72] }).map(([k, [a, b]]) => [k, [+X(a).toFixed(2), +Y(b).toFixed(2)]])) };
fs.writeFileSync('src/assets/mapa.json', JSON.stringify(out)); console.log(paises.length, 'países,', Object.values(out.provincias).flat().length, 'provincias,', (fs.statSync('src/assets/mapa.json').size / 1024).toFixed(0), 'KB');
