// Ambiente de cada circuito: luz, cielo, relieve, vegetación y gradas (posición en fracción de vuelta, lado -1 izquierda, longitud, filas).
export const THEMES = {
  autodromo: {
    sign: 'AUTÓDROMO', sun: [-.52, .60, .61], sunColor: '#ffecd0', sunPower: 3.9, exposure: 1.06, fog: ['#c3d3e4', .00034], sky: { hor: [.50, .70, .95], zen: [.055, .20, .60], haze: [.86, .89, .92], cover: .50 },
    hills: [34, 420], trees: 2600, wood: [.44, .50], pine: .55, grass: [1, 1, 1], tint: ['#ffffff', '#e8f0d8', '#f6eccb', '#d9e6cf', '#fff6dd'],
    stands: [{ s: .9995, side: -1, len: 96, rows: 14, color: 'blue' }, { s: .969, side: -1, len: 96, rows: 14, color: 'red' }, { s: .030, side: -1, len: 96, rows: 14, color: 'red' }, { s: .128, side: -1, len: 60, rows: 11, color: 'blue' }, { s: .262, side: -1, len: 50, rows: 10, color: 'red' }, { s: .708, side: 1, len: 50, rows: 10, color: 'blue' }, { s: .836, side: -1, len: 50, rows: 10, color: 'red' }],
  },
  sierra: {
    sign: 'SIERRA', sun: [-.66, .50, .56], sunColor: '#fff0dc', sunPower: 3.7, exposure: 1.04, fog: ['#bccbd9', .00052], sky: { hor: [.56, .72, .90], zen: [.07, .20, .52], haze: [.84, .88, .92], cover: .44 },
    hills: [62, 760], trees: 3600, wood: [.36, .40], pine: .30, grass: [.80, .90, .80], tint: ['#ffffff', '#dfe9d6', '#e6ecd2', '#cfdccb', '#f3f0da'],
    stands: [{ s: .9995, side: -1, len: 96, rows: 12, color: 'red' }, { s: .966, side: -1, len: 60, rows: 10, color: 'blue' }, { s: .034, side: -1, len: 60, rows: 10, color: 'blue' }, { s: .205, side: -1, len: 40, rows: 8, color: 'red' }],
  },
  costa: {
    sign: 'COSTA', sun: [.60, .44, .58], sunColor: '#ffdcae', sunPower: 4.0, exposure: 1.05, fog: ['#d9d6cf', .00030], sky: { hor: [.58, .74, .92], zen: [.07, .27, .66], haze: [.97, .90, .80], cover: .58 },
    hills: [20, 230], trees: 1100, wood: [.52, .57], pine: .62, grass: [1.30, 1.10, .74], tint: ['#fff2cc', '#f1ecc4', '#e9e3b0', '#ded8a8', '#fff6dd'], sea: { z: 742, level: -3.2 },
    stands: [{ s: .9995, side: -1, len: 96, rows: 14, color: 'blue' }, { s: .971, side: -1, len: 96, rows: 14, color: 'blue' }, { s: .029, side: -1, len: 96, rows: 14, color: 'red' }, { s: .150, side: -1, len: 60, rows: 11, color: 'red' }, { s: .520, side: 1, len: 60, rows: 10, color: 'blue' }],
  },
};
