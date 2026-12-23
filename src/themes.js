// Ambiente de cada circuito: luz, cielo, relieve, vegetación y gradas (posición en fracción de vuelta, lado -1 izquierda, longitud, filas).
// `sunE`: irradiancia del sol medida en el panorama de cada cielo, con la media esfera normalizada a pi·0,33. `sun`: rumbo libre, altura la del panorama.
const sol = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; };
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
};
