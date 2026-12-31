// Tu equipo del modo carrera al empezar: una persona de la familia, la que elijas, que te aconseja sobre las ruedas, los recambios y cómo tomarte la carrera. Los consejos salen de las mismas cuentas que hace el juego al correr. Sin dependencias gráficas.
import { CARS } from '../engine/index.ts';
import * as BOX from './almacen.js';
import { tempOf } from './clima.js';
import { CADENAS, LLUVIA, media } from './gomas.js'; import { GOMAS as SAY } from './tiempo.js';
import { hardOf } from './temporada.js';
import { trackInfo } from './trackdata.js';
/** Quién puede estar en el equipo: [cómo se le llama, cómo es, si es mujer]. */
export const FAMILY = {
  padre: ['Tu padre', 'Te llevaba a los karts todos los sábados.'], madre: ['Tu madre', 'Lleva las cuentas de casa y no se le escapa nada.', 1], hermano: ['Tu hermano', 'Lleva desarmando motos desde los doce años.'], hermana: ['Tu hermana', 'Se sabe los tiempos de todos de memoria.', 1],
  tio: ['Tu tío', 'Tuvo un taller en el pueblo media vida.'], tia: ['Tu tía', 'Corrió rallies antes de que nacieras.', 1], abuelo: ['Tu abuelo', 'Ha visto más carreras que nadie.'], abuela: ['Tu abuela', 'Dice que corres poco. Y no va de broma.', 1], primo: ['Tu primo', 'Se apunta a todo si hay bocadillo.'], prima: ['Tu prima', 'Estudia mecánica y lo quiere medir todo.', 1],
};
/** De qué se encarga, hasta que contratas a un profesional para ese puesto: [puesto, qué hace, icono]. */
export const JOBS = { jefe: ['Jefe de equipo', 'Te dice qué tiempo va a hacer y cómo tomarte la carrera.', 'casco'], ruedas: ['Ruedas', 'Te dice qué neumáticos llevar a cada circuito.', 'rueda'], piezas: ['Recambios', 'Te dice qué recambios meter en el almacén.', 'llave'] };
const KEYS = Object.keys(FAMILY);
export const newTeam = () => ({ who: 'padre' });
/** Deja un equipo guardado con una persona. En las partidas de antes de la 1.18 había tres: se queda quien llevaba el equipo. */
export const cleanTeam = raw => ({ who: [raw?.who, raw?.jefe, raw?.ruedas, raw?.piezas].find(k => typeof k === 'string' && Object.hasOwn(FAMILY, k)) || 'padre' });
/** Cambia a quien te ayuda por el siguiente de la familia. */
export function turnTeam(T, d) { T.who = KEYS[(KEYS.indexOf(T.who) + d + KEYS.length) % KEYS.length]; }
export const nameOf = T => FAMILY[T.who][0];

const low = L => L.join(', ').replace(/, ([^,]*)$/, ' y $1'), some = (n, a, b) => `${n} ${n === 1 ? a : b}`, onAsphalt = L => L.filter(q => !trackInfo(q.track).rally && q.weather !== 'nieve');
/** Lo que agarra una goma en una carrera con ese tiempo, de principio a fin, contando con que puede cambiar. `weather`: el nombre de un cielo o el tiempo de una carrera concreta. */
export const holdOf = (id, build, t, weather) => media(id, build, t, weather);
/** La mejor de una lista de gomas para un tiempo: [tipo, agarre]. */
export const bestFor = (C, id, L, weather) => L.map(t => [t, holdOf(id, C.builds[id], t, weather)]).sort((a, b) => b[1] - a[1])[0];

/** Qué ruedas llevar a unas carreras. `shop`: las que ese coche puede comprar. */
function tyres(C, id, rounds, shop) {
  const road = onAsphalt(rounds), loose = rounds.filter(q => !road.includes(q)), out = [], snow = loose.some(q => q.weather === 'nieve'), many = rounds.length > 1;
  const own = t => BOX.setsOf(C, id).L.some(q => q.t === t && q.w < .95); if (loose.length) out.push(`${loose.length === rounds.length ? many ? 'Son todas' : 'Es' : `${low(loose.map(q => trackInfo(q.track).name))} ${loose.length > 1 ? 'son' : 'es'}`} ${snow ? 'con nieve' : 'de tierra'}: ahí las ruedas de tacos las pone la organización y no gastas las tuyas.`); if (snow) out.push(own(CADENAS) ? 'Para la nieve, monta tus cadenas: agarran más que los tacos.' : shop.includes(CADENAS) ? 'Con cadenas agarrarías más que con los tacos: se compran en el almacén.' : '');
  if (!road.length) return out.filter(Boolean).join(' ');
  const mine = [...new Set(BOX.setsOf(C, id).L.filter(q => q.w < .95).map(q => q.t))], on = BOX.mounted(C, id), use = road.map(q => bestFor(C, id, mine.length ? mine : [on.t], q.weather)[0]), kinds = [...new Set(use)];
  if (kinds.length > 1) out.push(`${low(kinds.map(k => `${SAY[k]} para ${low(road.filter((_, i) => use[i] === k).map(q => trackInfo(q.track).name))}`)).replace(/^./, c => c.toUpperCase())}.`);
  else out.push(kinds[0] === on.t ? `Con ${SAY[on.t]} que llevas puestas vas bien.` : `Pon ${SAY[kinds[0]]}, que ya las tienes.`);
  const wet = road.filter(q => ['lluvia', 'tormenta', 'cambiante'].includes(q.weather)), look = (wet.length ? wet : road)[0], have = holdOf(id, C.builds[id], use[road.indexOf(look)], look.weather), better = shop.filter(t => t !== 'Tire_Rally_Gravel' && t !== CADENAS && !mine.includes(t)); const top = better.length && bestFor(C, id, better, look.weather);
  if (top && top[1] > have * 1.04) out.push(`Si te llega el dinero, compra ${SAY[top[0]]}: ${wet.length ? 'con agua' : 'en seco'} agarran un ${Math.round((top[1] / have - 1) * 100)} % más.`);
  if (wet.length && own(LLUVIA)) out.push('Lleva puestas las que toquen al salir: si el tiempo cambia, abren los boxes y puedes poner las otras.'); else if (wet.length && shop.includes(LLUVIA) && top?.[0] !== LLUVIA) out.push('Con lluvia puede hacer falta un juego de lluvia: tenlo en el almacén por si toca cambiar en boxes.');
  if (on.w >= .6) out.push(on.w >= .8 ? 'Las que llevas están casi gastadas: cámbialas antes de salir.' : 'Las que llevas van por más de la mitad: cuenta con cambiarlas pronto.'); return out.filter(Boolean).join(' ');
}
/** Qué recambios meter en el almacén. */
function spares(C, id, rounds) {
  const L = BOX.parts(C, id), by = k => L.find(q => q.k === k), hits = L.filter(q => q.hit && q.need), due = L.filter(q => !q.hit && q.need), many = rounds.length > 1, risky = rounds.some(q => hardOf(q.track) > 55 || ['nieve', 'lluvia', 'tormenta', 'cambiante'].includes(q.weather));
  if (hits.length) return `Lo primero, arregla lo que está golpeado: ${low(hits.map(q => q.name.toLowerCase()))}.${many ? ' Si no, irá a peor carrera tras carrera.' : ''}`;
  if (due.length) return `Antes de correr cambia ${low(due.map(q => q.name.toLowerCase()))}, que ya toca. Si se rompe en carrera, pierdes más.`;
  if (!many) return 'Es una sola carrera: no hacen falta recambios. Lo que se rompa se arregla después en el taller.';
  const want = risky ? { suspension: 2, engine: 1 } : { suspension: 1, engine: 1 }, no = Object.entries(want).filter(([k, n]) => by(k).have < n), size = no.reduce((n, [k, v]) => n + (v - by(k).have) * by(k).size, 0), cost = no.reduce((n, [k, v]) => n + (v - by(k).have) * by(k).spare, 0), names = { suspension: 'de suspensión', engine: 'de motor' };
  if (!no.length) return 'Llevas recambios de suspensión y de motor. Con eso aguantamos las tres carreras.';
  return `${risky ? 'Aquí es fácil darse un golpe. ' : ''}Mete en el almacén ${low(no.map(([k, v]) => `${some(v - by(k).have, 'recambio', 'recambios')} ${names[k]}`))}: ${cost} € en total.${size > BOX.freeOf(C) ? ' No te cabe todo: vacía algo o amplía el almacén.' : ''}`;
}
const SKY = { nieve: ['nieve', 'Con nieve frena mucho antes, gira suave y no pises el gas de golpe.'], lluvia: ['lluvia', 'Con lluvia frena antes y no pises los charcos. Si escampa, la trazada se seca primero.'], tormenta: ['tormenta', 'Con tormenta, lo importante es acabar.'], cambiante: ['tiempo cambiante', 'La pista puede mojarse o secarse en plena carrera: mira la previsión y ten claro qué gomas llevas de repuesto.'], niebla: ['niebla', 'Con niebla, fíjate en los carteles de frenada.'], viento: ['viento', 'Con viento, sujeta bien el volante en las rectas.'] };
/** El tiempo que espera y cómo tomárselo. */
function plan(rounds, week) {
  const kinds = [...new Set(rounds.map(q => q.weather))].filter(w => SKY[w]), t = rounds.map(q => tempOf(q.track, week)), a = Math.min(...t), b = Math.max(...t), deg = a === b ? `${a} °C` : `entre ${a} y ${b} °C`, bad = ['nieve', 'tormenta', 'lluvia', 'cambiante', 'niebla', 'viento'].find(w => kinds.includes(w));
  if (!bad) return `Hará bueno, ${deg}. ${rounds.length > 1 ? 'Son varias carreras: suma puntos en todas y no te juegues el coche en la primera.' : 'Sal con calma: la carrera no se gana en la primera curva.'}`;
  const at = rounds.filter(q => q.weather === bad).map(q => trackInfo(q.track).name); return `${rounds.length > 1 ? `Esperamos ${SKY[bad][0]} en ${low(at)}` : `Esperamos ${SKY[bad][0]}`}, ${deg}. ${SKY[bad][1]}`;
}
/** Los tres consejos para unas carreras: [{job, who, text}]. Sin coche, solo habla el jefe. */
export function advice(C, rounds, week, shop = []) {
  const T = C.team, id = C.model, out = [{ job: 'jefe', text: plan(rounds, week) }]; if (id && C.owned[id] && CARS[id]) out.push({ job: 'ruedas', text: tyres(C, id, rounds, shop) }, { job: 'piezas', text: spares(C, id, rounds) }); else out[0].text = `Primero hay que comprar un coche. ${out[0].text}`; return out.map(q => ({ ...q, who: nameOf(T) }));
}
