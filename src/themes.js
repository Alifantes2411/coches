// Ambiente de cada circuito: luz, cielo, relieve, vegetación y gradas (posición en fracción de vuelta, lado -1 izquierda, longitud, filas).
// `sunE`: irradiancia del sol medida en el panorama de cada cielo, con la media esfera normalizada a pi·0,33. `sun`: rumbo libre, altura la del panorama.
const sol = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; };
// Los de rally llevan además: `soil`, color de la tierra (albedo lineal); `barrier`, lo que cierra el camino; `rocks`, peñascos; `tufts`, parte de las matas de hierba.
import { trackInfo } from './trackdata.js';
import { NEW, URBAN } from './paises.js'; import { TRACKS } from '../engine/index.ts';
import { CITIES } from './urbes.js';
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
// ---------- los del campeonato: cada paisaje parte de uno de arriba y cada circuito lo varía un poco, siempre igual ----------
// `sand`: suelo de arena de ese color en vez de hierba; `snow`: altura (m) desde la que hay nieve; `tint`: color de las matas si no es el del suelo
const RED = [.33, .14, .066], T0 = { place: undefined, area: undefined, groves: undefined, wall: undefined, bridge: undefined, soil: undefined, barrier: undefined, sea: undefined }, SCENES = {
  verde: { base: 'autodromo' }, mar: { base: 'costa', sky: 'costa' }, sierra: { base: 'sierra', hills: [58, 860], snow: 330 }, medit: { base: 'costa', sky: 'autodromo', sea: undefined, dry: .8, villages: 6, trees: 1500, hills: [30, 420] },
  norte: { base: 'autodromo', sky: 'sierra', trees: 4600, wood: [.31, .37], pine: .14, grass: [.78, .92, .78], hills: [40, 430], forest: 10000, woodFar: .36, villages: 1, conifer: [[3, 4, .70, 1.15], [4, 3, .8, 1.3], [6, 3, .8, 1.3]], broad: [[1, 2, 1.7, 2.5], [6, 2, .7, 1.2]] },
  alpes: { base: 'sierra', hills: [66, 1250], snow: 300, trees: 2900, forest: 9000, pine: .22, villages: 3, grass: [.86, 1.0, .74], look: { exposure: .98 } },
  seco: { base: 'autodromo', sky: 'costa', grass: [1.40, 1.04, .66], dry: .95, trees: 700, wood: [.53, .58], pine: .75, forest: 2200, woodFar: .56, hills: [24, 420], villages: 3, broad: [[5, 3, 1.0, 1.6], [2, 3, .9, 1.5]], bush: [[7, 5, .4, 1.0]] },
  rojo: { base: 'roja', sky: 'costa', sand: [.300, .150, .078], trees: 420, rocks: 420, tufts: .30, tint: [1.42, 1.02, .60], hills: [36, 640] },
  desierto: { base: 'roja', sky: 'autodromo', sand: [.47, .335, .195], trees: 60, wood: [.60, .66], bushes: 420, forest: 120, woodFar: .70, rocks: 130, tufts: .07, tint: [1.6, 1.3, .8], hills: [26, 300], villages: 1, fog: .00052, look: { exposure: .92 } },
  costadesierto: { base: 'costa', sky: 'autodromo', sand: [.50, .385, .250], trees: 260, wood: [.58, .62], bushes: 260, forest: 100, rocks: 0, tufts: .07, tint: [1.6, 1.3, .8], hills: [10, 60], villages: 9, broad: [[2, 3, 1.1, 1.8]], conifer: [[2, 3, 1.1, 1.8]], fog: .00050, look: { exposure: .92 } },
  costaseca: { base: 'costa', sky: 'autodromo', grass: [1.34, 1.08, .70], dry: .9, trees: 700, hills: [12, 90], villages: 6 },
  sabana: { base: 'autodromo', sky: 'costa', grass: [1.52, 1.16, .62], dry: 1.0, trees: 620, wood: [.50, .56], pine: .9, forest: 2600, woodFar: .55, bushes: 900, hills: [18, 460], villages: 1, rocks: 60, broad: [[5, 6, 1.5, 2.6], [1, 1, 1.5, 2.1]], conifer: [[5, 3, 1.2, 2.0]], bush: [[7, 3, .5, 1.1], [5, 2, .5, .9]] },
  tropico: { base: 'autodromo', sky: 'costa', grass: [.80, 1.12, .66], dry: .1, trees: 4600, wood: [.33, .39], pine: .96, forest: 11000, woodFar: .36, bushes: 2200, hills: [40, 560], villages: 2, fog: .00046, broad: [[1, 5, 1.8, 3.0], [0, 3, .8, 1.3], [2, 2, 1.6, 2.4]], conifer: [[1, 2, 2.2, 3.2]], bush: [[0, 3, .28, .6], [7, 2, .6, 1.3], [1, 3, .5, 1.0]] },
  costatropico: { base: 'costa', sky: 'costa', grass: [.86, 1.10, .66], dry: .2, trees: 2600, wood: [.40, .46], pine: .95, forest: 6500, woodFar: .42, bushes: 1900, hills: [26, 340], broad: [[1, 5, 1.7, 2.8], [0, 2, .7, 1.1], [2, 2, 1.5, 2.3]], conifer: [[1, 2, 2.0, 3.0]], bush: [[1, 3, .5, 1.0], [0, 2, .25, .5], [7, 2, .5, 1.1]] },
}, SUNS = { autodromo: [[47.88], [3.24, 3.26, 2.96]], sierra: [[12.85], [7.46, 6.66, 4.30]], costa: [[19.09], [5.67, 4.57, 3.24]] }, SOILS = { desierto: [.44, .30, .17], rojo: RED, seco: [.30, .205, .125], sabana: [.34, .20, .11], tropico: [.25, .115, .060], norte: [.20, .165, .125], medit: [.30, .21, .13] };
const near = (v, k, d) => v * (1 + (k - .5) * d);
for (const n of [...NEW, ...Object.values(TRACKS).filter(t => t.base).map(t => ({ ...NEW.find(q => q.id === t.base), id: t.id }))]) { // las variantes, con el mismo ambiente que su circuito
  const S = SCENES[n.scene], B = THEMES[S.base], { deco = {}, flip } = trackInfo(n.id), road = n.kind !== 'c', r = [3, 7, 11, 17].map(q => ((n.seed >>> q) % 97) / 96), sky = S.sky || S.base, az = (flip ? -1 : 1) * (40 + 120 * r[0]), g = S.grass || B.grass;
  THEMES[n.id] = { ...B, ...T0, sea: B.sea, ...S, sky, sign: n.name.toUpperCase(), sun: sol(az, SUNS[sky][0][0]), sunE: SUNS[sky][1], grass: S.sand ? [1, 1, 1] : g.map((v, i) => near(v, r[1 + i % 2], .10)), trees: Math.round(near(S.trees || B.trees, r[2], .3)), hills: (S.hills || B.hills).map(v => near(v, r[3], .3)), stands: road ? [] : deco.stands || [], bridge: road ? undefined : deco.bridge, adBridge: deco.ad ?? 0,
    ...(flip ? { area: [-760, 760, -780, 130], sea: undefined } : {}), ...(road ? { barrier: n.kind === 't' ? ['muro', 'madera', 'acero'][n.scene === 'norte' || n.scene === 'tropico' ? 1 : n.scene === 'desierto' ? 2 : 0] : n.seed % 3 ? 'acero' : 'muro', rocks: S.rocks ?? (n.scene === 'alpes' || n.scene === 'sierra' ? 360 : 120), tufts: S.tufts ?? .8 } : { barrier: undefined, rocks: 0, tufts: S.tufts }), soil: n.kind === 't' ? SOILS[n.scene] || SOILS.norte : undefined };
}
for (const n of URBAN) { // las ciudades: sin campo alrededor; la luz es la de su hora
  const C = CITIES[n.id], sky = C.sky0 || 'autodromo', E = SUNS[sky][1], N = C.night; THEMES[n.id] = { ...THEMES.autodromo, sky: N ? 'noche' : sky, sign: n.name.toUpperCase(), sun: sol(...C.sun), sunE: N ? [.055, .065, .095] : E, fog: N ? .00055 : .00042, look: N ? { exposure: 1.0, key: .16, ev: .35, sat: 1.06, con: 1.10, vig: .4 } : C.dusk ? { exposure: .98 } : {}, night: N, shade: C.shade || (N ? 1 : 1.18), hills: [0, 150], trees: 0, bushes: 0, tufts: 0, forest: 1500, woodFar: .30, villages: 0, bridge: undefined, adBridge: 0, stands: [], rocks: 0, sea: undefined, barrier: 'bloques', grass: [.9, .98, .85] };
}
for (const id in THEMES) THEMES[id].sky ||= id;
/** Ambiente de un circuito con un clima: con el cielo cubierto apenas hay sol ni sombras, y la lluvia y la niebla cierran la vista. */
export function themeFor(id, w) {
  const t = w.snow ? { ...THEMES[id], tufts: (THEMES[id].tufts ?? 1) * .22, tint: [1.3, 1.2, .9], look: undefined } : THEMES[id], fog = t.fog + .0085 * w.fog ** 2.2; if (w.hot && !t.night) return { ...t, fog, sunE: t.sunE.map((v, i) => v * [1.10, 1.05, .96][i]), hot: 1, look: { ...t.look, exposure: (t.look?.exposure || 1.12) * 1.05, sat: (t.look?.sat ?? 1) * .96, gain: (t.look?.gain || [1, 1, 1]).map((v, i) => v * [1.03, 1, .94][i]) } }; /* calor: luz blanca y algo amarilla, y el aire que tiembla a lo lejos */ if (w.cloud < .7) return { ...t, fog };
  if (t.night) return { ...t, fog, sunE: t.sunE.map(v => v * .4), cover: 1 }; // de noche las nubes no cambian la luz: la ponen las farolas
  const rain = Math.max(...w.rain.map(r => r[1])), dark = rain > .9 ? 1 : 0, e = 1.05 - .55 * rain;
  return { ...t, fog, sky: dark ? 'tormenta' : 'nublado', sunE: [e * .97, e, e * 1.05], look: { exposure: w.snow ? 1.06 : dark ? 1.25 : 1.42, sat: .97, con: 1.14, vig: .20, gain: [.985, 1, 1.02], rays: 0 }, cover: 1 };
}
