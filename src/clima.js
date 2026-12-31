// El clima de cada circuito según la época del año: temperatura y lluvia de enero y de julio en su sitio de verdad, y de ahí el cielo de cada semana. Con frío, la lluvia cae en forma de nieve. Sin dependencias.
import { YEAR } from './calendario.js';
import { landOf } from './paises.js';
// [°C de media en enero, °C en julio, días de lluvia en enero, días de lluvia en julio (0..1)]. En el hemisferio sur, julio es el invierno
const LANDS = {
  ES: [6, 25, .22, .08], MA: [12, 29, .16, .01], PT: [10, 23, .42, .04], AE: [19, 35, .04, 0], TH: [26, 29, .04, .55], AU: [20, 10, .16, .36], JP: [4, 25, .18, .42], TR: [5, 24, .40, .08], GR: [10, 28, .34, .02], IT: [6, 25, .32, .12], FR: [4, 21, .36, .22], AT: [-1, 20, .28, .38],
  GB: [5, 17, .46, .30], BE: [2, 18, .42, .32], DE: [0, 19, .36, .34], FI: [-7, 17, .36, .30], CA: [-7, 20, .36, .30], US: [4, 26, .22, .18], MX: [15, 22, .04, .45], KE: [19, 16, .14, .10], ZA: [21, 11, .26, .12], BR: [25, 21, .46, .20], AR: [23, 9, .22, .12], CL: [20, 9, .03, .26],
};
// los que se apartan de su país: montaña, desierto, costa o mucho más al norte
const SPOTS = {
  sierra: [0, 20, .34, .08], riglos: [1, 22, .24, .16], urbbarcelona: [9, 25, .18, .14], atlas: [2, 23, .26, .06], merzouga: [9, 34, .04, .02], urbcasablanca: [13, 23, .26, 0], alentejo: [9, 25, .34, .02], phuket: [27, 28, .10, .55], victoria: [20, 9, .16, .38], queensland: [27, 17, .52, .08], roja: [30, 13, .08, .03], urbsidney: [23, 13, .30, .24],
  fuji: [-1, 20, .20, .44], hokkaido: [-7, 20, .50, .30], tauro: [-1, 22, .34, .04], capadocia: [-1, 23, .28, .04], tesalia: [3, 25, .34, .10], puerto: [0, 19, .38, .22], urbnapoles: [9, 26, .36, .06], costa: [8, 25, .30, .06], auvernia: [-1, 17, .40, .28], camarga: [7, 24, .22, .05], normandia: [5, 18, .42, .26], estiria: [-3, 18, .28, .42], tirol: [-5, 16, .34, .46],
  highlands: [1, 13, .52, .40], ardenas: [0, 16, .46, .36], eifel: [-1, 16, .42, .36], selvanegra: [-2, 16, .44, .38], laponia: [-13, 14, .36, .34], quebec: [-12, 20, .42, .36], ontario: [-6, 21, .36, .26], rocosas: [-10, 14, .38, .32], mojave: [8, 32, .08, .02], colorado: [-5, 18, .28, .28], texas: [10, 30, .16, .10], urbnuevayork: [0, 25, .30, .26],
  yucatan: [23, 28, .08, .38], baja: [14, 29, .06, .01], montekenia: [12, 10, .16, .16], cabo: [21, 12, .06, .42], karoo: [23, 8, .10, .05], amazonas: [26, 26, .56, .22], patagonia: [13, 0, .14, .34], cordoba: [23, 9, .32, .04], santiago: [19, 5, .03, .28], valparaiso: [18, 11, .01, .34], atacama: [21, 13, 0, .01],
};
const placeOf = id => SPOTS[id] || LANDS[landOf(id)?.id] || LANDS.ES, mix = (a, b, k) => a + (b - a) * k, cap = v => Math.max(0, Math.min(1, v));
/** 0 en lo más crudo de enero, 1 en lo más caluroso de julio. */
const summer = week => (1 - Math.cos((week - 2.5) / YEAR * 2 * Math.PI)) / 2;
/** Temperatura media de un circuito en una semana, en °C. */
export const tempOf = (id, week) => { const p = placeOf(id); return Math.round(mix(p[0], p[1], summer(week))); };
/** Cuánto probable es cada cielo en un circuito una semana: {nieve, lluvia, cambiante, niebla, viento, calor}; lo que falta hasta 1, despejado. En Amateur hace mejor tiempo y en Élite, peor. */
export function oddsOf(id, week, cls = 'T') {
  const p = placeOf(id), s = summer(week), t = mix(p[0], p[1], s), rain = mix(p[2], p[3], s) * ({ P: .75, X: 1.3 }[cls] || 1), cold = cap((4.5 - t) / 5), lying = cap((1 - t) / 9) * .45 * ({ P: .8 }[cls] || 1); // con mucho frío, la nieve sigue en el suelo aunque no caiga
  const nieve = Math.min(.85, rain * cold + lying), agua = rain * (1 - cold), damp = t < 13 && p[2] + p[3] > .25 ? .06 + .05 * (1 - Math.abs(2 * s - 1)) : 0;
  const o = { nieve, lluvia: agua * .55, cambiante: agua * .45, niebla: damp * ({ P: .4, X: 1.6 }[cls] || 1), viento: .10 * ({ P: .6, X: 1.5 }[cls] || 1), calor: cap((t - 21) / 9) * .32 * (1 - agua) };
  const sum = Object.values(o).reduce((q, v) => q + v, 0); if (sum > .88) for (const q in o) o[q] *= .88 / sum; return o; // ni en lo peor del invierno falta algún día bueno
}
/** El cielo de una semana. `r`: un número de 0 a 1 ya sorteado, para que el calendario salga siempre igual. */
export function skyOf(id, week, cls, r) { for (const [k, v] of Object.entries(oddsOf(id, week, cls))) if ((r -= v) < 0) return k; return 'despejado'; }
/** Las cuatro estaciones donde está el circuito. En el trópico no hay invierno: hay época de lluvias y época seca. */
export function seasonOf(id, week) { const p = placeOf(id), s = summer(week), w = (week % YEAR + YEAR) % YEAR; if (Math.abs(p[1] - p[0]) < 6) return mix(p[2], p[3], s) > .28 ? 'época de lluvias' : 'época seca'; const q = Math.floor(((w - 11 + YEAR) % YEAR) / 13); return ['primavera', 'verano', 'otoño', 'invierno'][p[1] > p[0] ? q : (q + 2) % 4]; }
