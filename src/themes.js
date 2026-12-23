// Ambiente de cada circuito: luz, cielo, relieve, vegetación y gradas (posición en fracción de vuelta, lado -1 izquierda, longitud, filas).
// `sunE`: irradiancia del sol medida en el panorama de cada cielo, con la media esfera normalizada a pi·0,33. `sun`: rumbo libre, altura la del panorama.
const sol = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; };
// Los de rally llevan además: `soil`, color de la tierra (albedo lineal); `barrier`, lo que cierra el camino; `rocks`, peñascos; `tufts`, parte de las matas de hierba.
export const THEMES = {
  autodromo: {
    sign: 'AUTÓDROMO', sun: sol(130, 47.88), sunE: [3.24, 3.26, 2.96], fog: .00030, look: {},
    hills: [34, 420], trees: 2600, wood: [.44, .50], pine: .60, grass: [1, 1, 1], dry: .25, bushes: 500, forest: 7000, woodFar: .46, villages: 5, bridge: .350, adBridge: 1,
    broad: [[0, 3, .55, .85], [1, 3, 1.8, 2.7], [2, 2, 1.5, 2.3], [5, 2, 2.0, 3.0]], conifer: [[3, 3, .6, .95], [4, 2, .7, 1.05], [6, 1, .7, 1.1]], bush: [[7, 3, .5, 1.1], [5, 1, .7, 1.1]],
    stands: [{ s: .9995, side: -1, len: 96, rows: 14, color: 'blue' }, { s: .969, side: -1, len: 96, rows: 14, color: 'red' }, { s: .030, side: -1, len: 96, rows: 14, color: 'red' }, { s: .128, side: -1, len: 60, rows: 11, color: 'blue' }, { s: .262, side: -1, len: 50, rows: 10, color: 'red' }, { s: .708, side: 1, len: 50, rows: 10, color: 'blue' }, { s: .836, side: -1, len: 50, rows: 10, color: 'red' }],
  },
  sierra: {
    sign: 'SIERRA', sun: sol(163, 12.85), sunE: [7.46, 6.66, 4.30], fog: .00036, look: { exposure: .94 },
    hills: [62, 760], trees: 3600, wood: [.36, .40], pine: .30, grass: [.80, .90, .80], dry: .4, bushes: 700, forest: 10000, woodFar: .38, villages: 2, bridge: .055, adBridge: 5,
    broad: [[1, 3, 1.7, 2.5], [5, 2, 1.8, 2.7], [6, 1, .7, 1.2]], conifer: [[3, 4, .65, 1.15], [4, 3, .8, 1.25], [6, 1, .8, 1.2]], bush: [[7, 2, .5, 1.1], [6, 1, .25, .5]],
    stands: [{ s: .9995, side: -1, len: 96, rows: 12, color: 'red' }, { s: .966, side: -1, len: 60, rows: 10, color: 'blue' }, { s: .034, side: -1, len: 60, rows: 10, color: 'blue' }, { s: .205, side: -1, len: 40, rows: 8, color: 'red' }],
  },
  costa: {
    sign: 'COSTA', sun: sol(44, 19.09), sunE: [5.67, 4.57, 3.24], fog: .00032, look: { exposure: 1.02 },
    hills: [20, 230], trees: 1100, wood: [.52, .57], pine: .80, grass: [1.24, 1.06, .74], dry: .7, bushes: 900, forest: 3000, woodFar: .54, villages: 9, bridge: .565, adBridge: 6,
    broad: [[2, 4, 1.4, 2.3], [5, 3, 1.8, 2.8], [1, 1, 1.6, 2.2]], conifer: [[3, 1, .5, .8], [2, 2, 1.5, 2.2]], bush: [[7, 3, .5, 1.2], [5, 2, .6, 1.1]], sea: { z: 742, level: -3.2 },
    stands: [{ s: .9995, side: -1, len: 96, rows: 14, color: 'blue' }, { s: .971, side: -1, len: 96, rows: 14, color: 'blue' }, { s: .029, side: -1, len: 96, rows: 14, color: 'red' }, { s: .150, side: -1, len: 60, rows: 11, color: 'red' }, { s: .520, side: 1, len: 60, rows: 10, color: 'blue' }],
  },
  roja: {
    sign: 'TIERRA ROJA', sky: 'costa', sun: sol(52, 19.09), sunE: [5.67, 4.57, 3.24], fog: .00042, look: { exposure: 1.0 }, soil: [.31, .135, .062], barrier: 'muro', rocks: 420, tufts: .42,
    hills: [30, 560], trees: 620, wood: [.50, .55], pine: .86, grass: [1.42, 1.02, .60], dry: .95, bushes: 1300, forest: 1500, woodFar: .58, villages: 3,
    broad: [[2, 4, 1.1, 1.9], [5, 3, 1.5, 2.3]], conifer: [[2, 2, 1.2, 1.9]], bush: [[7, 4, .5, 1.2], [5, 1, .5, .9]], stands: [],
  },
  bosque: {
    sign: 'BOSQUE NORTE', sky: 'autodromo', sun: sol(118, 47.88), sunE: [3.24, 3.26, 2.96], fog: .00055, look: { exposure: 1.02 }, soil: [.205, .165, .12], barrier: 'madera', rocks: 110, tufts: 1,
    hills: [40, 420], trees: 5200, wood: [.30, .36], pine: .20, grass: [.78, .92, .78], dry: .3, bushes: 1500, forest: 9000, woodFar: .36, villages: 1,
    broad: [[1, 3, 1.7, 2.5], [6, 2, .7, 1.2]], conifer: [[3, 4, .70, 1.15], [4, 4, .8, 1.3], [6, 2, .8, 1.3]], bush: [[7, 2, .5, 1.0], [6, 3, .18, .45]], stands: [],
  },
  puerto: {
    sign: 'PUERTO VIEJO', sky: 'sierra', sun: sol(163, 12.85), sunE: [7.46, 6.66, 4.30], fog: .00040, look: { exposure: .95 }, soil: [.27, .20, .13], barrier: 'acero', rocks: 380, tufts: .8,
    hills: [58, 880], trees: 2600, wood: [.42, .46], pine: .36, grass: [1.02, .98, .74], dry: .6, bushes: 1100, forest: 8000, woodFar: .42, villages: 2,
    broad: [[1, 3, 1.6, 2.4], [5, 2, 1.7, 2.6]], conifer: [[3, 4, .6, 1.05], [4, 2, .7, 1.1], [6, 1, .7, 1.1]], bush: [[7, 3, .5, 1.1], [6, 1, .25, .5]], stands: [],
  },
  // Aragón, del modo carrera. `place`: paisaje propio (aragon.js); `area`: terreno fino, x y z; `groves`: olivares; `wall`: muro de piedra, de y hasta en fracción de vuelta y lado
  alcaniz: {
    sign: 'ALCAÑIZ', place: 'alcaniz', area: [-680, 1460, -780, 560], sky: 'autodromo', sun: sol(-52, 47.88), sunE: [3.50, 3.36, 2.86], fog: .00026, look: { exposure: 1.0 },
    hills: [15, 330], trees: 500, wood: [.56, .60], pine: .62, grass: [1.40, 1.04, .66], dry: .97, bushes: 1100, forest: 1500, woodFar: .60, villages: 3, bridge: .885, adBridge: 5, groves: 34, wall: [.365, .452, 1],
    broad: [[5, 3, 1.0, 1.5], [2, 2, .9, 1.4]], conifer: [[2, 3, 1.1, 1.8], [6, 1, .6, 1.0]], bush: [[7, 5, .4, 1.0], [5, 1, .4, .7]],
    stands: [{ s: .9995, side: 1, len: 96, rows: 16, color: 'red' }, { s: .980, side: 1, len: 96, rows: 16, color: 'red' }, { s: .0195, side: 1, len: 96, rows: 16, color: 'blue' }, { s: .052, side: 1, len: 60, rows: 11, color: 'red' }, { s: .872, side: 1, len: 60, rows: 11, color: 'blue' }, { s: .640, side: 1, len: 50, rows: 9, color: 'red' }],
  },
  riglos: {
    sign: 'RIGLOS', place: 'riglos', sky: 'sierra', sun: sol(112, 14.5), sunE: [7.46, 6.40, 4.05], fog: .00026, look: { exposure: .92 }, barrier: 'acero', rocks: 420, tufts: .8,
    hills: [22, 620], trees: 2500, wood: [.42, .47], pine: .42, grass: [1.10, 1.0, .72], dry: .7, bushes: 1500, forest: 7000, woodFar: .44, villages: 0,
    broad: [[1, 3, 1.3, 2.1], [5, 3, 1.4, 2.2]], conifer: [[3, 3, .45, .8], [2, 3, 1.3, 2.1], [6, 1, .7, 1.1]], bush: [[7, 4, .5, 1.1], [5, 1, .4, .8]], stands: [],
  },
};
for (const id in THEMES) THEMES[id].sky ||= id;
/** Ambiente de un circuito con un clima: con el cielo cubierto apenas hay sol ni sombras, y la lluvia y la niebla cierran la vista. */
export function themeFor(id, w) {
  const t = THEMES[id], fog = t.fog + .0085 * w.fog ** 2.2; if (w.cloud < .7) return { ...t, fog };
  const rain = Math.max(...w.rain.map(r => r[1])), dark = rain > .9 ? 1 : 0, e = 1.05 - .55 * rain;
  return { ...t, fog, sky: dark ? 'tormenta' : 'nublado', sunE: [e * .97, e, e * 1.05], look: { exposure: dark ? 1.25 : 1.42, sat: .95, con: 1.04, vig: .24, gain: [.985, 1, 1.02], rays: 0 }, cover: 1 };
}
