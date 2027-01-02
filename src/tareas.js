// Lo que se puede hacer en una semana del modo carrera, además de correr: unas cosas están siempre y otras solo algunas semanas. Sin dependencias gráficas.
import * as C0 from './carrera.js'; import * as M from './mundo.js'; import * as FAMA from './fama.js'; import * as CARE from './mantenimiento.js'; import * as BOX from './almacen.js'; import * as SPON from './patrocinio.js';
import { COMPONENTS } from '../engine/index.ts'; import { MARKS } from './valoracion.js'; import { styleOf } from './aspecto.js'; import * as PARTS from './parts.js';
import { GOOD, OPENS, TRADES, offers, payFor, seq, twistPay, verdict } from './oficio.js'; import { actMult, actVerdict, crowdOf } from './actos.js'; import { boost } from './semanas.js';
const eur = v => String(v).replace(/\B(?=(\d{3})+$)/g, '.') + ' €', r5 = v => Math.round(v / 5) * 5, one = v => String(v).replace('.', ','), hash = (a, b) => { let t = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x6D2B79F5, 0x85EBCA77); t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
/** Lo que se está preparando: `good`: trabajos de taller bien hechos; `did`: lo que ya se ha hecho esta semana y no se repite; `scout`: semana del torneo que se ha estudiado; `aim`: la clase en marcha, {k: nota, goal: a lo que hay que llegar}; `vale`: semana en que caduca el descuento en piezas, o 0; `seen`: los últimos oficios del taller, que no se repiten; `rush`: semana en que te espera un encargo pedido por teléfono, o 0. */
export const newPrep = () => ({ good: 0, did: [], scout: 0, aim: null, vale: 0, seen: [], rush: 0 });
export function cleanPrep(raw) { const P = newPrep(), n = v => Number.isInteger(v) && v > 0 ? Math.min(1e6, v) : 0; if (!raw || typeof raw !== 'object') return P; P.good = n(raw.good); P.scout = n(raw.scout); P.vale = n(raw.vale); P.rush = n(raw.rush); P.seen = (Array.isArray(raw.seen) ? raw.seen : []).filter(k => TRADES[k]).slice(0, SEEN); P.did = (Array.isArray(raw.did) ? raw.did : []).filter(k => TASKS[k]); if (AIMS[raw.aim?.k] && n(raw.aim.goal)) P.aim = { k: raw.aim.k, goal: Math.min(99, raw.aim.goal) }; return P; }

const SEEN = 3; // oficios que se recuerdan para no repetirlos

// ---------- el taller ----------
export const wage = C => C.pilot?.from === 'taller' ? 220 : 150;
const plus = C => C.pilot?.from === 'taller' ? 1.5 : 1;
/** Los encargos que hay ahora en el taller. Cambian cada vez que haces uno. */
export const jobs = C => offers(C0.absOf(C) * 11 + C.acts + C.world.seed % 997, C.prep.good, C.prep.seen).map((j, i) => !i && C.prep.rush === C0.absOf(C) ? { ...j, tw: 'llamada', who: 'Quien te llamó por teléfono' } : j).map(j => ({ ...j, pay: [0, 1].map(q => shopPay(C, j, q)) }));
/** Lo que se cobra por un encargo hecho con una nota `q`, con su condición y lo que pasa esa semana. */
const shopPay = (C, j, q) => r5(payFor(j.lv, q, plus(C)) * twistPay(j.tw, q) * boost(C, 'taller'));
/** Se empieza un encargo: desde aquí la acción está gastada, salga como salga. */
export function startJob(C, id) { if (!TASKS[id]?.play || taskBlocked(C, id)) return false; C.acts -= costOf(TASKS[id]); if (TASKS[id].once) C.prep.did.push(id); return true; }
/** Se acaba. `q`: lo bien que ha salido, de 0 a 1. Devuelve {pay, text}. */
export function endJob(C, id, job, q) {
  if (id === 'promo' || id === 'marca') { const r = perform(C, id, actMult(q)); return { ...r, text: `${actVerdict(q)}. ${r.text}` }; }
  if (TRIAL_OF[id]) return trialDone(C, id, q); if (job?.k && id === 'trabajar') { C.prep.seen = [job.k, ...C.prep.seen.filter(k => k !== job.k)].slice(0, SEEN); if (job.tw === 'llamada') C.prep.rush = 0; } if (q >= GOOD) C.prep.good++; if (id === 'propio') { const full = ownPrice(C), cost = ownCost(full, q); C.money += full; BOX.repairAll(C, C.model); CARE.serviceAll(C, C.model); C.money -= cost; return { pay: full - cost, text: `Tu coche está arreglado por ${eur(cost)}. En el taller te habría costado ${eur(full)}.` }; }
  const pay = shopPay(C, job, q); C.money += pay; return { pay, text: `${verdict(q)} en el taller: ganas ${eur(pay)}.` };
}
/** Arreglar tu coche: lo que cobraría el taller por los golpes y las revisiones, y lo que te cuesta a ti en piezas. Hacerlo mal estropea alguna. */
const ownPrice = C => C.model ? BOX.repairAllPrice(C, C.model) + CARE.overhaul(C, C.model).price : 0, ownCost = (full, q) => r5(full * (.4 + .45 * (1 - q)));

// ---------- los actos ----------
/** Un acto, con lo que multiplica lo bien que ha salido (`mult`, 1 es lo normal). Devuelve {pay, fame, text}. */
function perform(C, id, mult = 1) {
  if (id === 'marca') { const pay = r5(brandPay(C) * mult * boost(C, 'marca')); C.money += pay; SPON.appear(C, false, mult); return { pay, fame: 0, text: `Tarde de escaparate con tu patrocinador: ganas ${eur(pay)}${mult < .6 ? ', pero esperaban más.' : ' y quedan contentos.'}` }; }
  const style = styleOf(C.looks[C.model]), tired = C.buzz >= 1.5, fame = FAMA.promo(C, style, mult * boost(C, 'fama')); SPON.appear(C, true, mult); return { pay: 0, fame, text: `${tired ? 'Ha venido poca gente: ya te tienen muy vista la cara' : 'Fotos, firmas y muchas preguntas'}. Fama: +${one(fame)}.${style > 40 && !tired ? ' Tu coche ha llamado la atención.' : ''}` };
}
/** Lo que se puede ganar en un acto, de hacerlo mal a hacerlo perfecto, en palabras. */
export const actGain = (C, id) => { const [a, b] = [actMult(0), actMult(1)].map(v => v * boost(C, id === 'marca' ? 'marca' : 'fama')); if (id === 'marca') return `De ${r5(brandPay(C) * a)} a ${eur(r5(brandPay(C) * b))}`; const f = m => FAMA.gain({ fame: C.fame }, FAMA.promoOf(C, styleOf(C.looks[C.model])) * m); return `Fama: de +${one(f(a))} a +${one(f(b))}`; };

// ---------- estudiar el próximo torneo ----------
/** Qué vuelta puede hacer cada rival en las tres carreras: [{q: circuito y tiempo, L: [{p, t}] del más rápido al más lento, car: lo que da tu coche con las manos del mejor, menos lo que hace él}]. */
export function scout(C, level) {
  const ev = C0.nextEvent(C), arc = C0.arcadeIn(C), nv = C0.levelNow(C, Math.max(ev.abs, C0.absOf(C))), mine = C.model ? PARTS.sheetOf(C.model, C.builds[C.model]).pr : 0;
  return { ev: M.named(ev, nv.lv), rounds: ev.rounds.map(q => { const L = nv.list.filter(Boolean).map(p => { return { p, t: M.expectLap(q, p, level, arc) }; }).sort((a, b) => a.t - b.t), b = L[0]; return { q, L, car: mine ? M.carLap(q, mine, .84, arc) - M.carLap(q, M.rigOf(b.p, level).pr, .84, arc) : null }; }) };
}
/** Se ha estudiado el torneo que se corre en esa semana. */
export const scouted = (C, abs) => C.prep.scout === abs;

// ---------- clases ----------
const AIMS = { st: 'Salidas', reg: 'Regularidad', pel: 'Adelantar', lim: 'Correr sin golpes', fre: 'Frenar fuerte', gom: 'Cuidar los neumáticos' };
export const aimName = k => AIMS[k];
const weakest = C => Object.keys(AIMS).filter(k => C.form.v[k] !== undefined).sort((a, b) => C.form.v[a] - C.form.v[b])[0], aimFor = C => { const k = weakest(C); return k && { k, goal: Math.min(92, Math.round(C.form.v[k] + 8)) }; };
/** Al acabar un torneo con una clase pendiente: `got`, lo que ha sacado en esa nota. */
export function lesson(C, q) { const a = C.prep.aim; if (!a || !q) return null; const got = q.raw?.[a.k]; if (got === undefined) return null; C.prep.aim = null; const ok = got >= a.goal, pay = ok ? 150 : 0, fame = ok ? FAMA.gain(C, 1) : 0; C.money += pay; return { ...a, got: Math.round(got), ok, pay, fame }; }

// ---------- otras ----------
export const VALE = { off: .1, max: 300, weeks: 4 };
/** Lo que descuenta el vale de una compra de piezas. `items`: [{key, price}]. */
export const valeOff = (C, items) => C.prep.vale > C0.absOf(C) ? Math.min(VALE.max, r5(items.reduce((n, q) => n + (COMPONENTS[q.key] ? q.price : 0), 0) * VALE.off)) : 0;
/** Lo que hay esta semana en el desguace para tu coche: el recambio que más falta te hace, a un tercio de su precio. */
const junk = C => { if (!C.model) return null; const L = BOX.parts(C, C.model), need = L.filter(q => q.need > q.have), P = need.length ? need : L.filter(q => q.hit), q = P[Math.floor(hash(C0.absOf(C), C.world?.seed % 99991 || 1) * P.length)]; return q && { ...q, now: Math.max(5, r5(q.spare / 3)) }; };
const rideOf = C => C.model ? Math.min(320, r5(70 + C0.powerOf(C.model, C.builds[C.model]) * .55)) : 0, kartPay = C => C.pilot?.from === 'karting' ? 140 : 70, brandPay = C => Math.max(80, r5(C.deals.reduce((n, d) => n + d.pay, 0) * 1.2));
const SOME = ['desguace', 'vale', 'copiloto', 'karts', 'radio'];
/** Las que tocan esta semana entre las que no están siempre: dos de cinco, siempre las mismas en una semana y nunca las dos de la anterior. */
const pairOf = s => { const a = Math.floor(hash(s, 41) * 5), b = (a + 1 + Math.floor(hash(s, 97) * 4)) % 5; return [a, b]; }, turn = (C, id) => { const s = C0.absOf(C), was = pairOf(s - 1); let [a, b] = pairOf(s); if (was.includes(a) && was.includes(b)) b = [0, 1, 2, 3, 4].find(k => !was.includes(k)); return SOME[a] === id || SOME[b] === id; };

// ---------- las pruebas de una sola acción (pruebas.js) ----------
/** Qué se juega en cada actividad. */
const TRIAL_OF = { copiloto: 'paseo', karts: 'salida', vale: 'frenada', desguace: 'regateo', radio: 'radio' }, WHO = { copiloto: 'Tres clientes esperan en el paddock', karts: 'La escuela de karts', vale: 'La tienda de recambios', desguace: 'Desguaces Pinilla', radio: 'Radio Paddock, en directo' };
/** La prueba de esta semana, lista para jugar. Es más difícil cuanto más arriba corres; la radio, cuanta más gente te conoce. */
export const trialJob = (C, id) => { const s = C0.absOf(C) * 71 + SOME.indexOf(id) * 13 + C.world.seed % 997; return { k: TRIAL_OF[id], who: WHO[id], seed: s, lv: id === 'radio' ? crowdOf(C.fame) : Math.min(3, 'PTX'.indexOf(C.cat) + (seq(s)() < .45 ? 1 : 0)) }; };
/** Lo que vale nuevo el recambio que hay en el desguace. */
export const junkWorth = C => junk(C)?.spare || 0;
const JUNK = [.56, .18], ridePay = (C, q) => r5(rideOf(C) * (.45 + .85 * q) * boost(C, 'clientes')), kidPay = (C, q) => r5(kartPay(C) * (.5 + .8 * q)), testPay = q => r5(90 * q), airFame = q => 1.5 * actMult(q) - .35;
function trialDone(C, id, q) {
  const bad = q < .3, F = d => d ? `${d > 0 ? '+' : '−'}${one(Math.abs(d))} de fama` : 'Tu fama no cambia';
  if (id === 'copiloto') { const pay = ridePay(C, q); C.money += pay; CARE.drive(C, C.model, 4); BOX.roll(C, C.model, 4); return { pay, big: `+${eur(pay)}`, text: `${bad ? 'Se han bajado sin decir gran cosa' : q > .8 ? 'Han salido gritando de alegría' : 'Se han ido contentos'}: ganas ${eur(pay)}. Tu coche se ha gastado un poco.` }; }
  if (id === 'karts') { const pay = kidPay(C, q), fame = FAMA.gain(C, .5 * q); C.money += pay; return { pay, fame, big: `+${eur(pay)}`, text: `${bad ? 'Hoy han aprendido lo que no hay que hacer' : q > .8 ? 'Los niños salen como balas' : 'Una mañana de karts'}: ganas ${eur(pay)}${fame ? ` y ${one(fame)} de fama` : ''}.` }; }
  if (id === 'vale') { const pay = testPay(q), ok = q >= .4; C.money += pay; if (ok) C.prep.vale = C0.absOf(C) + VALE.weeks + 1; return { pay, big: ok ? `Vale del ${VALE.off * 100} %` : 'Sin vale', text: `${ok ? `Tu opinión les sirve: vale del ${VALE.off * 100} % en tu próxima compra de piezas, hasta ${eur(VALE.max)}` : 'No se fían de tus frenadas y no hay vale'}${pay ? `, y ${eur(pay)} por la mañana` : ''}.` }; }
  if (id === 'desguace') { const j = junk(C); if (!j) return { pay: 0, text: 'No había nada para tu coche.' }; const cost = Math.max(5, r5(j.spare * (JUNK[0] - (JUNK[0] - JUNK[1]) * q))); C.money += j.spare; BOX.stock(C, C.model, j.k, 1); C.money -= cost; return { pay: j.spare - cost, big: `Ahorras ${eur(j.spare - cost)}`, text: `Vuelves con un recambio por ${eur(cost)}: ${j.name.toLowerCase()}. Está en tu almacén.` }; }
  const fame = FAMA.gain(C, airFame(q) * (airFame(q) > 0 ? boost(C, 'fama') : 1)); return { pay: 0, fame, big: F(fame), text: `${bad ? 'Los oyentes todavía se ríen' : q > .8 ? 'La centralita se ha quedado sin líneas' : 'Un buen rato en antena'}. ${F(fame)}.` };
}
/** Los apartados del panel de acciones, en orden: [clave, nombre, icono, qué se dice si esta semana no hay nada]. Las carreras salen en el último, delante de lo que las prepara. */
export const GRUPOS = [['trabajo', 'Trabajo', 'moneda', 'Nada esta semana'], ['reparar', 'Reparaciones', 'llave', 'Aquí saldrá el taller cuando tengas coche'], ['fama', 'Fama', 'estrella', 'Nada esta semana'], ['correr', 'Carreras', 'meta', 'Nada abierto ahora']];
/** La pantalla de la semana (ui-semana.js) pinta una tarjeta por cada una sin saber cuáles son: para añadir otra basta con ponerla aquí.
 *  name   Título de la tarjeta.
 *  grupo  Apartado del panel donde sale: el de GRUPOS que le toque.
 *  icon   Icono de iconos.js.
 *  foto   Foto de fondo: {track: circuito}, {solo: 'part:…' | 'rim:…'} (una pieza), 'coche' (el tuyo) o 'piloto' (el tuyo). Sin foto sale el icono en grande.
 *  when   (C) => si está esta semana. Sin `when`, siempre.
 *  once   No se puede repetir en la misma semana.
 *  note   (C) => qué es y para qué sirve, en una frase corta.
 *  gain   (C) => qué ganas, en tres o cuatro palabras: «+150 €», «Fama 12 → 15». Opcional.
 *  cost   Acciones que gasta; si no se dice, 1.
 *  can    (C) => por qué no se puede hacer ahora, o '' si se puede. Que falten acciones no hace falta decirlo: ya se mira aparte.
 *  run    (C) => la hace y devuelve lo que ha pasado, en una frase. Las acciones las descuenta `act`.
 *  page   (C) => página a la que lleva la tarjeta en vez de hacerla al momento, o '' si se hace sin más. Si deja escrito `ui.news` sale en la pantalla de la semana al volver. Una tarea con `page` se puede abrir aunque no queden acciones, y abrirla no gasta. Opcional.
 *  door   Página desde la que se hace: la tarjeta la abre sin gastar nada y la acción se gasta allí dentro. Opcional.
 *  play   Se juega: 'taller' abre el taller (ui-oficio.js), 'acto', los actos con público (ui-actos.js) y 'prueba', una prueba de una sola acción (ui-pruebas.js). Todos llaman a `startJob` y `endJob`. Opcional. */
export const TASKS = {
  trabajar: { name: 'Trabajar en el taller', grupo: 'trabajo', icon: 'llave', foto: { solo: 'part:Turbo_Kit_HighBoost' }, play: 'taller', note: () => 'Tres encargos para elegir. Cuanto mejor lo hagas, más cobras.', gain: C => (L => `De ${Math.min(...L.map(j => j.pay[0]))} a ${eur(Math.max(...L.map(j => j.pay[1])))}`)(jobs(C)), can: () => '', run(C) { C.money += wage(C); return `Una jornada en el taller: ganas ${wage(C)} €.`; } },
  propio: { name: 'Arreglar tu coche', grupo: 'reparar', icon: 'llave', foto: 'coche', play: 'taller', once: true, when: C => ownPrice(C) >= 60, note: C => `El taller cobra ${eur(ownPrice(C))}. Con tus manos solo pagas las piezas.`, gain: C => `Ahorras hasta ${eur(ownPrice(C) - ownCost(ownPrice(C), 1))}`, can: C => C.money < ownCost(ownPrice(C), 0) ? 'No te llega para las piezas' : '', run(C) { return endJob(C, 'propio', null, .65).text; } },
  cuidado: { name: 'Llevarlo al taller', grupo: 'reparar', icon: 'llave', foto: 'coche', when: C => !!C.model, note: C => ownPrice(C) ? `Pagas y queda listo hoy. Ponerlo todo a punto cuesta ${eur(ownPrice(C))}.` : 'Tu coche está entero y con las revisiones al día.', gain: () => 'Sin gastar acciones', can: () => '', page: () => 'c-cuidado', run: () => '' },
  estudiar: { name: 'Estudiar el próximo torneo', grupo: 'correr', icon: 'meta', foto: { track: 'sierra' }, note: C => scouted(C, C0.nextEvent(C).abs) ? 'Ya tienes el informe: quién es más rápido y qué vuelta hace falta.' : 'Quién es más rápido y qué vuelta hace falta para ganar.', gain: C => scouted(C, C0.nextEvent(C).abs) ? 'Ver el informe' : 'La vuelta para ganar', can: () => '', page: C => scouted(C, C0.nextEvent(C).abs) ? 'c-informe' : '', run(C) { C.prep.scout = C0.nextEvent(C).abs; return 'Ya tienes el informe del próximo torneo. También saldrá antes de cada carrera.'; } },
  clase: { name: 'Clase con un veterano', grupo: 'correr', icon: 'volante', foto: { track: 'autodromo' }, note: C => C.prep.aim ? `Reto en marcha: saca ${C.prep.aim.goal} en ${MARKS[C.prep.aim.k].toLowerCase()} en tu próximo torneo.` : (a => a ? `Tu reto: sacar ${a.goal} en ${MARKS[a.k].toLowerCase()} en el próximo torneo. Cuesta 40 €.` : 'Te enseña lo que peor se te da y te pone un reto para el próximo torneo.')(aimFor(C)), gain: () => 'Si lo logras: 150 € y fama', can: C => C.prep.aim ? 'Tienes un reto sin acabar' : !aimFor(C) ? 'Primero corre un torneo y te valorarán' : C.money < 40 ? 'Cuesta 40 €' : '', run(C) { C.prep.aim = aimFor(C); C.money -= 40; return `Clase pagada, 40 €. Tu reto: sacar ${C.prep.aim.goal} o más en ${MARKS[C.prep.aim.k].toLowerCase()} en el próximo torneo.`; } },
  promo: { name: 'Acto con aficionados', grupo: 'fama', icon: 'casco', foto: 'piloto', play: 'acto', note: C => C.buzz >= 1.5 ? 'La gente ya te ha visto mucho: deja pasar unas semanas.' : 'Firmas, fotos y preguntas, o una exhibición con tu coche. Cuanto mejor salga, más fama.', gain: C => actGain(C, 'promo'), can: C => C.fame < 100 ? '' : 'Ya tienes toda la fama', run: C => perform(C, 'promo').text },
  patro: { name: 'Patrocinadores', grupo: 'fama', icon: 'moneda', foto: 'coche', note: C => C.offers.length ? `${C.offers.length === 1 ? `${C.offers[0].name} espera` : `${C.offers.length} marcas esperan`} tu respuesta. Contesta antes de pasar de semana.` : C.deals.length > 3 ? `Llevas ${C.deals.length} patrocinadores en el coche.` : C.deals.length ? `Tienes a ${C.deals.map(d => `${d.name}, ${d.weeks} ${d.weeks === 1 ? 'semana' : 'semanas'}`).join(', y a ')}.` : 'Sales a llamar puertas y te sientas a negociar con quien te reciba.', gain: C => C.offers.length ? 'Ver las ofertas' : C.deals.length >= SPON.capOf(C) ? 'Ver cómo van' : 'Dinero cada semana', can: C => C.deals.length >= SPON.capOf(C) ? 'No te caben más patrocinadores' : '', door: 'c-patro', run(C) { C.offers = SPON.pitch(C); return C.offers.length ? `${C.offers.length === 1 ? 'Una marca quiere' : `${C.offers.length} marcas quieren`} hablar contigo.` : 'Nadie te recibe ahora: hace falta más fama o que se les pase el enfado.'; } },
  marca: { name: 'Acto de tu patrocinador', grupo: 'fama', icon: 'moneda', foto: 'coche', play: 'acto', once: true, when: C => C.deals.length > 0, note: C => `${C.deals.length > 3 ? `Tus ${C.deals.length} patrocinadores` : C.deals.map(d => d.name).join(', ').replace(/, ([^,]*)$/, ' y $1')} ${C.deals.length > 1 ? 'quieren' : 'quiere'} verte con su gente. Cuanto mejor salga, más pagan.`, gain: C => actGain(C, 'marca'), can: C => C.model ? '' : 'Necesitas un coche', run: C => perform(C, 'marca').text },
  desguace: { name: 'Ir al desguace', grupo: 'reparar', play: 'prueba', icon: 'almacen', foto: { solo: 'part:Brakes_BigBrake_4Piston' }, once: true, when: C => turn(C, 'desguace'), note: C => (q => q ? `Hay un recambio usado para tu coche: ${q.name.toLowerCase()}. El precio depende de cómo regatees.` : 'Recambios usados, y se regatea.')(junk(C)), gain: C => (q => q ? `Ahorras de ${r5(q.spare * (1 - JUNK[0]))} a ${eur(r5(q.spare * (1 - JUNK[1])))}` : '')(junk(C)), can: C => (q => !q ? 'Necesitas un coche' : Math.max(5, r5(q.spare * JUNK[0])) > C.money ? 'No te llega' : q.size > BOX.freeOf(C) ? 'No te cabe en el almacén' : '')(junk(C)), run(C) { const q = junk(C); C.money += q.spare; BOX.stock(C, C.model, q.k, 1); C.money -= q.now; return `Vuelves con un recambio por ${eur(q.now)}: ${q.name.toLowerCase()}. Está en tu almacén.`; } },
  vale: { name: 'Probar frenos para una tienda', grupo: 'reparar', play: 'prueba', icon: 'ajustes', foto: { solo: 'part:Susp_Coilover_Track' }, once: true, when: C => turn(C, 'vale') || C.prep.vale > C0.absOf(C), note: C => C.prep.vale > C0.absOf(C) ? 'Tienes el vale sin usar. Se descuenta solo al comprar piezas en el taller.' : `Frenas en la raya en cuatro suelos distintos. Si lo haces bien, te dan un vale para piezas. Dura ${VALE.weeks} semanas.`, gain: () => `Un ${VALE.off * 100} % menos, hasta ${VALE.max} €`, can: C => C.prep.vale > C0.absOf(C) ? 'Ya tienes un vale' : '', run(C) { C.prep.vale = C0.absOf(C) + VALE.weeks + 1; return `Tienes un vale del ${VALE.off * 100} % para tu próxima compra de piezas, hasta ${VALE.max} €.`; } },
  copiloto: { name: 'Pasear a clientes', grupo: 'trabajo', play: 'prueba', icon: 'volante', foto: { track: 'costa' }, once: true, when: C => turn(C, 'copiloto'), note: () => 'Vueltas rápidas con gente de copiloto. Un coche potente cobra más, pero se gasta.', gain: C => `De ${ridePay(C, 0)} a ${eur(ridePay(C, 1))}`, can: C => !C.model ? 'Necesitas un coche' : BOX.hurt(C, C.model).length ? 'Tu coche está golpeado' : '', run(C) { const p = rideOf(C); C.money += p; CARE.drive(C, C.model, 4); BOX.roll(C, C.model, 4); return `Gritos, risas y vueltas rápidas: ganas ${eur(p)}. Tu coche se ha gastado un poco.`; } },
  karts: { name: 'Monitor en la escuela de karts', grupo: 'trabajo', play: 'prueba', icon: 'casco', foto: { track: 'zaragoza' }, once: true, when: C => C.pilot?.from === 'karting' || turn(C, 'karts'), note: C => C.pilot?.from === 'karting' ? 'Es la escuela donde empezaste: te llaman cada semana y te pagan el doble.' : 'Les enseñas a salir con el semáforo. Pagan poco, pero sus familias no te olvidan.', gain: C => `De ${kidPay(C, 0)} a ${eur(kidPay(C, 1))} y algo de fama`, can: () => '', run(C) { C.money += kartPay(C); const d = FAMA.gain(C, .3); return `Una mañana de karts: ganas ${eur(kartPay(C))}${d ? ` y ${one(d)} de fama` : ''}.`; } },
  radio: { name: 'Concurso en la radio', grupo: 'fama', play: 'prueba', icon: 'sonido', foto: 'piloto', once: true, when: C => turn(C, 'radio'), note: () => 'Siete preguntas en directo, muchas sobre ti. Quedar bien da fama; quedar mal, la quita.', gain: C => `Fama: de ${one(airFame(0).toFixed(1))} a +${one(FAMA.gain({ fame: C.fame }, airFame(1) * boost(C, 'fama')))}`.replace('-', '−'), can: () => '', run: C => trialDone(C, 'radio', .55).text },
};
/** Con qué oficio se arregla tu propio coche: si la chapa está tocada, sacando los bollos, que son más cuanto más le has dado y del color de tu coche. */
export const TRADE_OF = C => { const L = BOX.hurt(C, C.model), chapa = L.find(q => q.k === 'body')?.level || 0; return { k: chapa ? 'bollos' : (T => T[C0.absOf(C) % T.length])(L.length ? ['par', 'soldar', 'montar'] : ['rueda', 'reglar']), lv: Math.min(2, OPENS.filter(n => C.prep.good >= n).length - 1), who: 'Tu propio coche', seed: C0.absOf(C) * 31 + 7, ...(chapa ? { n: chapa > .4 ? 3 : 2, color: C.colors[C.model] } : {}) }; };
export const costOf = t => t.cost || 1;
/** Las que hay esta semana. */
export const tasksNow = C => Object.keys(TASKS).filter(k => !TASKS[k].when || TASKS[k].when(C));
/** Por qué no se puede hacer una acción de la semana, o '' si se puede. */
export const taskBlocked = (C, id) => { const t = TASKS[id]; return !t || t.when && !t.when(C) ? 'Esta semana no hay' : t.page?.(C) ? '' : t.once && C.prep.did.includes(id) ? 'Ya lo has hecho esta semana' : t.can(C) || (C.acts < costOf(t) ? C.acts ? `Necesitas ${costOf(t)} acciones` : 'Sin acciones esta semana' : ''); };
/** Hace una acción de la semana. Devuelve lo que ha pasado, o nada si no se puede. */
export function act(C, id) { const t = TASKS[id]; if (!t || taskBlocked(C, id) || t.page?.(C)) return ''; const text = t.run(C); C.acts -= costOf(t); if (t.once) C.prep.did.push(id); return text; }
