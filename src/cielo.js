// El tiempo de una carrera concreta: cuándo empieza y para de llover o de nevar, cómo se cuenta en la previsión y si ha cambiado lo bastante como para abrir boxes. Sin dependencias gráficas.
import { SOAKED, TRACKS, WEATHER, Weather, materials } from '../engine/index.ts';
const cap = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Azar que se repite: con la misma semilla, el mismo tiempo. */
export const dado = s => { s = Math.imul(s | 0, 0x9E3779B1) ^ 0x51f15e; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, s | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; }; };
/** Una semilla a partir de un circuito y unos números. */
export const semilla = (id, ...n) => { let h = 7; for (const c of id) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; for (const v of n) h = Math.imul(h ^ (v | 0), 0x85EBCA77) ^ (h >>> 13); return h | 0; };
/** Segundos que viene a durar una carrera. */
export const duracion = (T, laps) => laps * T.len / (T.data.rally ? 22 : T.data.street ? 23 : 28);
/** Lo que puede pasar con cada cielo y cada cuánto. `llueve`, `nieva`: [parte de la carrera, fuerza]…; `amago`: se anunció agua y al final no llega. */
const GUION = {
  cambiante: [['llega', .42], ['chubasco', .26], ['escampa', .24], ['amago', .08]],
  lluvia: [['sigue', .48], ['escampa', .32], ['aprieta', .20]],
  tormenta: [['oleadas', .7], ['afloja', .3]],
  nieve: [['nieva', .42], ['despeja', .30], ['empieza', .28]],
};
/** Los datos del tiempo de una carrera: los de siempre de ese cielo, con su guion. `secs`: lo que durará. Los cielos en los que no cae nada se quedan como están. `guion`: para pedir uno. */
export function cielo(id, { seed = 1, secs = 300, guion } = {}) {
  const base = WEATHER[id] || WEATHER.despejado, G = GUION[id]; if (!G) return base; const r = dado(seed), u = (a, b) => a + (b - a) * r(); let q = r(), k = G[0][0]; for (const [n, p] of G) { k = n; if ((q -= p) < 0) break; } if (G.some(g => g[0] === guion)) k = guion;
  const T = Math.max(150, secs), ramp = cap(T * .08, 18, 45), at = L => { const O = [[0, L[0][1]]]; for (const [t, v] of L.slice(1)) O.push([Math.max(O.at(-1)[0] + 1, t), v]); return O; }, out = { ...base, live: true, guion: k, secs: T };
  if (id === 'cambiante') {
    const a = u(.14, .34) * T, f = u(.5, .95);
    if (k === 'llega') out.rain = at([[0, 0], [a, 0], [a + ramp, f], [T * .8, f * u(.6, 1)]]); else if (k === 'amago') out.rain = at([[0, 0], [a, 0], [a + 12, .05], [a + 40, .05], [a + 55, 0]]);
    else if (k === 'chubasco') { const b = a + u(.18, .28) * T; out.rain = at([[0, 0], [a, 0], [a + ramp * .7, f], [b, f], [b + ramp, 0]]); }
    else { const b = u(.10, .30) * T; out.wet = .72; out.rain = at([[0, f * .8], [b, f * .8], [b + ramp, 0]]); }
  } else if (id === 'lluvia') {
    const b = u(.28, .5) * T; out.rain = k === 'sigue' ? at([[0, .6], [T * .3, u(.42, .75)], [T * .6, u(.42, .75)], [T, .6]]) : k === 'escampa' ? at([[0, .6], [b, .55], [b + ramp, 0]]) : at([[0, .5], [b, .5], [b + ramp, u(.9, 1)], [T, .85]]);
  } else if (id === 'tormenta') { const b = u(.4, .65) * T; out.rain = k === 'oleadas' ? at([[0, 1], [T * .25, .7], [T * .45, 1], [T * .7, .75], [T, 1]]) : at([[0, 1], [b, .95], [b + ramp, .35]]); }
  else {
    const b = u(.16, .38) * T, a = u(.08, .24) * T, f = u(.7, 1); out.rain = [[0, 0]];
    if (k === 'nieva') out.fall = at([[0, .7], [T * .35, u(.5, 1)], [T * .7, u(.5, 1)], [T, .8]]); else if (k === 'despeja') out.fall = at([[0, .7], [b, .6], [b + ramp, 0]]); else { out.cover = .10; out.wet = .5; out.fall = at([[0, 0], [a, 0], [a + ramp, f], [T, f * .9]]); }
  }
  return out;
}
/** El tiempo de una carrera, listo para correr. */
export const hazCielo = spec => new Weather(spec, materials, SOAKED);
/** Cómo está el suelo por donde se rueda: seco, mojado o nieve. */
export const suelo = w => w.lineCover > .34 ? 'nieve' : w.lineWet > .36 ? 'mojado' : 'seco';
export const SUELO = { seco: 'Pista seca', mojado: 'Pista mojada', nieve: 'Pista nevada' };
/** Cómo se dice lo que cae: [nombre, icono]. */
export const cae = (w, spec) => spec.snow ? w.fall > .05 ? ['Nieva', 'nieve'] : ['No nieva', 'viento'] : w.rain > .8 ? ['Tormenta', 'tormenta'] : w.rain > .08 ? ['Llueve', 'lluvia'] : ['Seco', spec.live ? 'cambiante' : 'despejado'];
/** Repasa el tiempo de una carrera antes de correrla: una foto cada `cada` segundos. */
export function repasa(spec, cada = 5) { const w = hazCielo(spec), L = []; for (let t = 0; t <= (spec.secs || 300); t += cada) { L.push({ t, rain: w.rain, fall: w.fall, suelo: suelo(w), cae: cae(w, spec) }); w.update(cada); } return L; }
/** Los cambios de una carrera: [{t, k: 'llueve' | 'para' | 'aprieta' | 'nieva' | 'despeja'}], con el segundo en el que empiezan. */
export function cambios(spec) {
  if (!spec.live) return []; const L = spec.snow ? spec.fall : spec.rain, out = []; for (let i = 1; i < L.length; i++) { const [t, a] = L[i - 1], b = L[i][1]; if (a < .06 && b > .2) out.push({ t, k: spec.snow ? 'nieva' : 'llueve' }); else if (a > .2 && b < .06) out.push({ t, k: spec.snow ? 'despeja' : 'para' }); else if (!spec.snow && b > .85 && a < .6) out.push({ t, k: 'aprieta' }); else if (!spec.snow && a > .85 && b < .45) out.push({ t, k: 'afloja' }); } return out;
}
const DICE = { llueve: 'empezará a llover', para: 'dejará de llover', aprieta: 'caerá una tormenta', afloja: 'aflojará la lluvia', nieva: 'empezará a nevar', despeja: 'dejará de nevar' };
const minuto = s => { const m = Math.max(.5, Math.round(s / 30) / 2); return m === .5 ? 'medio minuto' : m === 1 ? 'un minuto' : `${Math.floor(m)} ${Math.floor(m) === 1 ? 'minuto' : 'minutos'}${m % 1 ? ' y medio' : ''}`; };
/**
 * La previsión, como la cuenta el equipo. `lv`: nivel de quien la hace, de 0 a 5: cuanto más sabe, menos se equivoca en la hora y más seguro está.
 * Devuelve {text, tramos: [{name, icon, cae, suelo}], seguro: tanto por ciento, sale: suelo al salir}.
 */
export function prevision(id, spec, seed = 1, lv = 0) {
  const r = dado(seed ^ 0x3779), T = spec.secs || 300, err = [.30, .24, .18, .12, .06, .02][lv] ?? .3, move = (r() * 2 - 1) * err * T * .5, S = repasa(spec), C = cambios(spec), pillar = f => S[Math.round(cap((f * T - move) / 5, 0, S.length - 1))];
  const amago = spec.guion === 'amago', seguro = C.length || amago ? amago ? 55 + lv * 3 : 70 + lv * 5 + Math.round(r() * 4) : 100, tramos = ['Salida', 'Mitad', 'Final'].map((name, i) => { const q = i ? pillar(i === 1 ? .5 : .95) : S[0], falso = amago && i === 1; return { name, cae: falso ? 'Llueve' : q.cae[0], icon: falso ? 'lluvia' : q.cae[1], suelo: falso ? 'mojado' : q.suelo }; });
  const cuando = c => { const t = Math.max(20, c.t + move); return t > 45 ? `a los ${minuto(t)}`.replace('a los un minuto', 'al minuto').replace('a los medio', 'al medio') : 'nada más salir'; };
  const text = amago ? `Puede que llueva hacia la mitad, pero no es seguro.` : C.length ? `${C.map((c, i) => `${i ? 'y ' : ''}${DICE[c.k]} ${i ? 'después' : cuando(c)}`).join(' ').replace(/^./, c => c.toUpperCase())}.` : spec.snow ? 'Nevará toda la carrera.' : id === 'tormenta' ? 'Tormenta de principio a fin.' : id === 'lluvia' ? 'Lloverá toda la carrera.' : 'Seco toda la carrera.';
  return { text, tramos, seguro, sale: S[0].suelo };
}
