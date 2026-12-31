// El personal contratado del modo carrera: quién busca trabajo cada mes, si quiere venir contigo, la negociación, los contratos, los sueldos, el ánimo, los cursos y las compras y reparaciones automáticas. Sin dependencias gráficas.
import * as C0 from './carrera.js'; import * as M from './mundo.js'; import * as BOX from './almacen.js'; import * as CARE from './mantenimiento.js'; import * as MAIL from './correo.js'; import { bestFor, dayOf } from './familia.js';
import { CAP, KEYS, LEVELS, PAY, PERK, ROLES, manIn, perk, skill } from './plantilla.js'; import { NATIONS, firstNames, lastNames } from './drivers.js'; import { dateOf } from './calendario.js'; import { hardOf } from './temporada.js'; import { fitting } from './carrera.js'; import { trackInfo } from './trackdata.js';
export { CAP, KEYS, LEVELS, PERK, ROLES, manIn, perk, skill };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), r5 = v => Math.max(0, Math.round(v / 5) * 5), r10 = v => Math.max(0, Math.round(v / 10) * 10), hash = (a, b) => { let t = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x6D2B79F5, 0x85EBCA77); t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
/** Lo que cobra al mes cada nivel, antes de contar el puesto y el carácter. */
export { PAY };
/** Lo que hay que valer para que le interese (ver `worth`): por debajo se hace de rogar, y muy por debajo ni contesta. */
const NEED = [0, 0, 14, 40, 58, 78], SHY = 12;
export const needOf = l => NEED[l];
/** Qué busca cada persona en un contrato. */
export const TRAITS = { dinero: ['Mira el sueldo', 'Lo primero, lo que cobra cada mes.'], estable: ['Quiere estabilidad', 'Prefiere un contrato largo a cobrar más.'], ganador: ['Quiere ganar', 'Le gustan las primas por podio.'], proyecto: ['Busca un proyecto', 'Le importa tu categoría y adónde vas.'] };
export const MONTHS = [3, 6, 12];
export const newStaff = () => ({ hired: {}, no: {}, auto: { fix: 0, buy: false, tyres: false, budget: 200, keep: 300, wear: .7, min: { engine: 1, suspension: 1, body: 0, glass: 0 } }, spent: 0, radio: true, party: -1 });
export const people = C => KEYS.map(k => manIn(C, k)).filter(Boolean), roomFor = C => KEYS.length - people(C).length, nameOf = m => `${m.f} ${m.l}`, monthOf = abs => Math.floor(abs / C0.YEAR) * 12 + dateOf(abs).m;
/** Lo que se va cada mes en sueldos. */
export const payroll = C => people(C).reduce((n, m) => n + m.pay, 0);

// ---------- quién busca trabajo ----------
const ON = { P: [[1, 1, 2], [2, 2, 3]], T: [[2, 2, 3], [3, 3, 4]], X: [[3, 3, 4], [4, 5, 5]] };
/** Quien busca trabajo este mes: dos por puesto, uno a tu alcance y otro que cuesta más convencer. Los mismos todo el mes. */
export function market(C, role) {
  const mo = monthOf(C0.absOf(C)), out = []; for (const [ri, k] of KEYS.entries()) for (const j of [0, 1]) {
    if (role && k !== role) continue; const s = (C.world?.seed || 0) % 9973 + mo * 211, h = n => hash(s, ri * 100 + j * 50 + n), L = ON[C.cat][j], lv = L[Math.floor(h(1) * L.length)], n = NATIONS[Math.floor(h(2) * NATIONS.length)], F = firstNames(n), G = lastNames(n), T = Object.keys(TRAITS), id = `${mo}-${ri}-${j}`;
    if (KEYS.some(q => manIn(C, q)?.id === id)) continue; out.push({ id, role: k, lv, n, f: F[Math.floor(h(3) * F.length)], l: G[Math.floor(h(4) * G.length)], trait: T[Math.floor(h(5) * T.length)], age: 21 + lv * 6 + Math.floor(h(6) * 14), pay: r5(PAY[lv] * ROLES[k].pay * (.92 + h(7) * .16)), seed: Math.floor(h(8) * 1e6) });
  } return out;
}
/** Lo que vales para quien busca equipo, de 0 a 100, y de dónde sale: [[texto, puntos, máximo]]. */
export function worth(C) {
  const R = C0.standing(C), pos = R.find(q => !q.p.i)?.pos || R.length, pts = R.find(q => !q.p.i)?.pts || 0, s = C.form.v.s || 0, L = [[`Corres en ${C0.catOf(C.cat).name}`, { P: 0, T: 22, X: 40 }[C.cat], 40], [`Vas ${pos}.º de ${R.length}`, pts ? Math.round(20 * (1 - (pos - 1) / R.length) ** 1.6) : 0, 20], [`Tienes ${Math.round(C.fame)} de fama`, Math.round(C.fame * .25), 25], [C.form.n ? `Tu habilidad es ${Math.round(s)}` : 'Aún no te han valorado', Math.round(s * .15), 15]]; return { v: L.reduce((n, q) => n + q[1], 0), L };
}
/** ¿Quiere venir? {ok: se sienta a hablar, talk: hay que negociar, gap: lo que te sobra o te falta, why: por qué no}. */
export function interest(C, q) { const gap = worth(C).v - NEED[q.lv], no = (C.staff.no[q.id] || 0) > C0.absOf(C); const why = no ? 'No quiere volver a hablar contigo este mes' : gap < -SHY ? q.lv > 4 && C.cat !== 'X' ? 'Solo trabaja con equipos de Élite' : q.lv > 3 && C.cat === 'P' ? 'No trabaja con equipos de Amateur' : `Aún no le interesas: te faltan ${-gap - SHY} puntos de prestigio` : manIn(C, q.role) ? 'Ese puesto ya está ocupado' : ''; return { ok: !why, talk: q.lv > 2, gap, why }; }
/** Lo que pide de entrada. A quien no convences del todo, hay que pagarle más. */
export function asks(C, q) { const gap = worth(C).v - NEED[q.lv], k = (1 + clamp(-gap * .014, -.08, .2)) * (1 - perk(C, 'jefe', 'calma')), pay = r5(q.pay * k); return { pay, months: q.trait === 'estable' ? 12 : 6, prima: q.lv > 2 ? r10(pay * .6) : 0, podio: q.lv > 2 ? r5(pay * .06) : 0 }; }
/** Firma: paga la prima y el primer mes. Devuelve '' o por qué no se puede. */
export function hire(C, q, t = asks(C, q)) {
  const no = interest(C, q).why; if (no) return no; if (t.pay + t.prima > C.money) return `Hacen falta ${t.pay + t.prima} €: ${t.prima ? 'la prima y ' : ''}el primer mes`; C.money -= t.pay + t.prima;
  C.staff.hired[q.role] = { id: q.id, role: q.role, lv: q.lv, n: q.n, f: q.f, l: q.l, trait: q.trait, age: q.age, pay: t.pay, podio: t.podio, months: t.months, of: t.months, mood: 72, xp: 0, owe: 0, asked: -1 }; MAIL.post(C, { k: 'equipo', from: nameOf(q), t: 'Ya soy del equipo', x: `Gracias por contar conmigo. Desde hoy me encargo de lo mío: ${ROLES[q.role].what[0].toLowerCase()}${ROLES[q.role].what.slice(1)} Tengo contrato para ${t.months} meses.`, go: 'c-equipo' }); return '';
}
/** Lo que cuesta despedir: uno o dos meses, según lo que le quede. */
export const severance = m => m.months <= 1 ? 0 : m.pay * (m.months > 4 ? 2 : 1);
export function fire(C, role) { const m = manIn(C, role), p = m && severance(m); if (!m || p > C.money) return false; C.money -= p; C.staff.no[m.id] = C0.absOf(C) + 8; delete C.staff.hired[role]; for (const o of people(C)) o.mood = clamp(o.mood - 6, 0, 100); idle(C); return true; }
/** Sin quien lo lleve, lo automático se apaga. */
function idle(C) { const A = C.staff.auto; if (!manIn(C, 'mecanico')) A.fix = 0; if (!manIn(C, 'piezas')) A.buy = A.tyres = false; }
export const moodText = v => v >= 75 ? ['Con muchas ganas', '#6fdf92'] : v >= 50 ? ['A gusto', '#b9d95a'] : v >= 25 ? ['Con dudas', '#ffc73a'] : ['Quiere irse', '#ff5a3e'];
export const raised = m => Math.max(m.pay + 5, r5(m.pay * 1.1));
/** Subir el sueldo un 10 %: una vez al mes. */
export function raise(C, role) { const m = manIn(C, role), mo = monthOf(C0.absOf(C)); if (!m || m.asked === mo) return false; m.asked = mo; m.pay = raised(m); m.mood = clamp(m.mood + 20, 0, 100); return true; }
/** Lo que pide por seguir otros seis meses, según lo a gusto que esté. */
export const renewal = m => r5(m.pay * (m.mood >= 75 ? 1.03 : m.mood >= 50 ? 1.08 : 1.18));
export function renew(C, role) { const m = manIn(C, role); if (!m || m.months > 2 || m.mood < 25) return false; m.pay = renewal(m); m.months += 6; m.of = m.months; m.mood = clamp(m.mood + 8, 0, 100); return true; }
/** Una cena para todos: una vez al mes. */
export const partyPrice = C => 30 + 45 * people(C).length; export const partied = C => C.staff.party === monthOf(C0.absOf(C));
export function party(C) { const p = partyPrice(C); if (!people(C).length || partied(C) || p > C.money) return false; C.money -= p; C.staff.party = monthOf(C0.absOf(C)); for (const m of people(C)) m.mood = clamp(m.mood + 10, 0, 100); return true; }
/** Experiencia que hace falta para pasar de cada nivel al siguiente: una por semana y más con buenos torneos. */
export const XP = [0, 20, 36, 60, 95];
export const course = (C, m) => ({ price: r10(PAY[m.lv + 1] * 2.2), pay: r5(m.pay * 1.28), no: m.lv >= CAP[C.cat] ? m.lv > 4 ? 'Ya no puede aprender más' : `En ${C0.catOf(C.cat).name} no se pasa de ${LEVELS[CAP[C.cat]].toLowerCase()}` : m.xp < XP[m.lv] ? `Le falta experiencia: ${Math.floor(m.xp)} de ${XP[m.lv]}` : '' });
export function train(C, role) { const m = manIn(C, role), q = m && course(C, m); if (!m || q.no || q.price > C.money) return false; C.money -= q.price; m.lv++; m.xp = 0; m.pay = q.pay; m.mood = clamp(m.mood + 12, 0, 100); return true; }

// ---------- la negociación ----------
const SAY = { hola: ['He mirado lo que has hecho este año. Esto es lo que pido.', 'Tengo más equipos llamando. Cuéntame por qué el tuyo.', 'Me gusta cómo corres. Hablemos de números.'], no: ['Eso está lejos de lo que valgo.', 'Con eso no me muevo de casa.', 'No. Piénsalo mejor.'], casi: ['Nos vamos acercando.', 'Eso ya suena mejor. Falta un poco.', 'Casi. Un empujón más y firmo.'], si: ['Trato hecho.', 'Me parece justo. Firmo.', 'Me has convencido.'], bien: ['Eso no lo sabía. Me interesa.', 'Es un buen motivo.'], mal: ['Eso no es lo que me han contado.', 'No me vendas humo.'], adios: ['Lo dejamos aquí. Suerte.', 'He perdido la tarde. Adiós.'] };
export const ARGS = { proyecto: ['El proyecto', 'Adónde quieres llegar'], resultados: ['Tus resultados', 'Tus últimos torneos'], fama: ['Tu fama', 'La gente que te sigue'], equipo: ['Tu equipo', 'Lo a gusto que se trabaja'] };
export class Trato {
  constructor(C, q) { const g = interest(C, q).gap, s = q.seed + C0.absOf(C) * 31; Object.assign(this, { C, q, seed: s, n: 0, used: {}, end: null, first: asks(C, q), calm: Math.round(clamp(72 + g * .8, 48, 100)), min: clamp(.91 - g * .003 - hash(s, 3) * .07, .76, .97), hint: '' }); this.offer = { ...this.first }; this.hear('hola'); }
  rnd() { return hash(this.seed, 500 + ++this.n * 13); }
  hear(k) { this.mood = k; this.line = SAY[k][Math.floor(this.rnd() * SAY[k].length)]; }
  /** Lo que vale una oferta para esa persona: 1, lo que pide. Cada carácter valora más una cosa. */
  value(o) { const f = this.first, t = this.q.trait, W = { pay: t === 'dinero' ? .86 : .78, prima: .10, podio: t === 'ganador' ? .16 : .08 }, sum = W.pay + W.prima + W.podio, long = MONTHS.indexOf(o.months) - MONTHS.indexOf(f.months); return (W.pay * o.pay / f.pay + W.prima * o.prima / Math.max(10, f.prima) + W.podio * o.podio / Math.max(5, f.podio)) / sum + long * (t === 'estable' ? .06 : t === 'dinero' ? -.02 : .015); }
  move(k, d) { if (this.end) return false; const o = this.offer, f = this.first, was = o[k]; if (k === 'months') o.months = MONTHS[clamp(MONTHS.indexOf(o.months) + d, 0, 2)]; else { const s = k === 'pay' ? Math.max(5, r5(f.pay * .04)) : k === 'prima' ? Math.max(10, r10(f.pay * .12)) : Math.max(5, r5(f.pay * .02)); o[k] = clamp(o[k] + d * s, k === 'pay' ? r5(f.pay * .5) : 0, k === 'pay' ? f.pay * 2 : k === 'prima' ? f.pay * 3 : f.pay); } return o[k] !== was; }
  propose() { if (this.end) return null; const v = this.value(this.offer), short = this.min - v; if (short <= 0) { this.end = 'si'; this.hear('si'); return 'si'; } this.calm = Math.round(clamp(this.calm - 9 - short * 130, 0, 100)); if (!this.calm) { this.quit(); return 'adios'; } this.hear(short < .06 ? 'casi' : 'no'); this.hint = short < .03 ? 'Está a punto de decir que sí.' : short < .08 ? 'Le falta poco para aceptar.' : short < .18 ? 'Todavía estáis lejos.' : 'Eso le ha sentado mal: estáis muy lejos.'; return this.mood; }
  argue(k) {
    if (this.end || this.used[k] || !ARGS[k]) return null; this.used[k] = true; const C = this.C, L = C.pts.slice(-4), avg = L.length ? L.reduce((n, q) => n + q[3], 0) / L.length : 12, P = people(C), good = { proyecto: C.cat === 'X' || C.lic.some(k => k !== C.cat) || C0.myRank(C).pos <= M.CUT && C0.myRank(C).pts > 0, resultados: L.length > 1 && avg <= 5, fama: C.fame >= 8 + this.q.lv * 7, equipo: P.length > 0 && P.reduce((n, m) => n + m.mood, 0) / P.length >= 60 }[k], love = { proyecto: 'proyecto', resultados: 'ganador', fama: 'dinero', equipo: 'estable' }[k] === this.q.trait;
    if (good) { this.min -= love ? .07 : .035; this.calm = Math.min(100, this.calm + 6); } else { this.calm = Math.max(0, this.calm - 11); if (!this.calm) { this.quit(); return { good: false }; } } this.hear(good ? 'bien' : 'mal'); return { good };
  }
  quit() { this.end = 'adios'; this.hear('adios'); this.C.staff.no[this.q.id] = C0.absOf(this.C) + 6; }
  /** Te levantas: podrás volver a hablar la semana que viene. */
  leave() { if (this.end) return; this.end = 'fuera'; this.C.staff.no[this.q.id] = C0.absOf(this.C) + 1; }
  /** Lo que te cuesta firmar hoy. */
  get now() { return this.offer.pay + this.offer.prima; }
  sign() { const no = this.end === 'si' ? hire(this.C, this.q, this.offer) : 'Aún no hay trato'; if (!no) this.end = 'firmado'; return no; }
}

// ---------- compras y reparaciones automáticas ----------
/** Con qué se corre pronto: el torneo que viene, si es esta semana o la próxima. */
const soon = C => { const e = C0.nextEvent(C); return e && e.abs - C0.absOf(C) < 2 ? e : null; };
export const tyrePrice = (C, t) => { const p = C0.partPrice(t); return r5(p * (1 - perk(C, 'ruedas', 'goma'))); };
/** Hace lo que tenga encargado, sin pasarse del presupuesto de la semana ni bajar del dinero que se guarda. Devuelve [{text, cost}], y en `left`, lo que no ha podido hacer. */
export function auto(C) {
  const A = C.staff.auto, id = C.model, done = [], left = []; if (!id || !C.owned[id]) return { done, left }; const can = p => p > 0 && C.staff.spent + p <= A.budget && C.money - p >= A.keep, spend = (text, p) => { C.staff.spent += p; done.push({ text, cost: p }); }, miss = t => { if (!left.includes(t)) left.push(t); };
  if (A.fix && manIn(C, 'mecanico')) for (const q of BOX.parts(C, id).filter(q => q.need && q.cost && (A.fix > 1 || !q.hit || ['engine', 'suspension'].includes(q.k))).sort((a, b) => ['suspension', 'engine'].includes(b.k) - ['suspension', 'engine'].includes(a.k))) { const p = q.cost; if (!can(p)) miss(`reparar ${q.name.toLowerCase()}, ${p} €`); else if (BOX.repair(C, id, q.k)) spend(`Reparado: ${q.name.toLowerCase()}`, p); }
  if (A.tyres && manIn(C, 'piezas')) { const on = BOX.mounted(C, id); if (on.w >= A.wear) { const spare = BOX.setsOf(C, id).L.findIndex((q, i, L) => L[i] !== on && q.t === on.t && q.w < A.wear - .2); if (spare >= 0) { BOX.mount(C, id, spare); done.push({ text: 'Montado el juego de repuesto', cost: 0 }); } else { const t = wanted(C, id, on.t), p = tyrePrice(C, t); if (!can(p)) miss(`un juego de ruedas, ${p} €`); else if (!BOX.buySet(C, id, t, p, true)) spend(`Ruedas nuevas: ${BOX.tyreText({ t, w: 0 }).split(',')[0].toLowerCase()}`, p); } } }
  if (A.buy && manIn(C, 'piezas')) { const e = soon(C), risky = skill(C, 'piezas') > 2 && e?.rounds.some(q => hardOf(q.track) > 55 || q.weather !== 'despejado'); for (const k of ['suspension', 'engine', 'body', 'glass']) for (let want = A.min[k] + (risky && k === 'suspension' && A.min[k] ? 1 : 0); ;) { const q = BOX.partOf(C, id, k); if (q.have >= want) break; if (!can(q.spare)) { miss(`un recambio de ${q.name.toLowerCase()}, ${q.spare} €`); break; } const p = q.spare; if (BOX.stock(C, id, k, 1)) { miss(`un recambio de ${q.name.toLowerCase()}: no cabe en el almacén`); break; } spend(`Recambio: ${q.name.toLowerCase()}`, p); } }
  return { done, left };
}
/** Las ruedas que compra: las mismas, salvo que quien lleva los neumáticos sepa de unas mejores para el torneo que viene. */
function wanted(C, id, now) { const e = soon(C), road = e?.rounds.filter(q => !trackInfo(q.track).rally && q.weather !== 'nieve') || []; if (skill(C, 'ruedas') < 2 || !road.length) return now; const L = fitting(id, C.builds[id], 'tyres').list.filter(t => t !== 'Tire_Rally_Gravel' && !C0.lockOf(C, id, t) && tyrePrice(C, t) + C.staff.spent <= C.staff.auto.budget && C.money - tyrePrice(C, t) >= C.staff.auto.keep), votes = {}; if (!L.length) return now; for (const q of road) { const t = bestFor(C, id, L, q.weather, dayOf(C, q.track, e.abs ?? C.week))[0]; votes[t] = (votes[t] || 0) + 1; } return Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0]; }
const grouped = L => { const N = new Map(); for (const q of L) { const e = N.get(q.text) || { text: q.text, cost: 0, n: 0 }; e.cost += q.cost; e.n++; N.set(q.text, e); } return [...N.values()].map(e => e.n > 1 ? { ...e, text: e.text.replace('Recambio:', `${e.n} recambios:`) } : e); };
/** Lo automático, con su correo si ha hecho algo o se ha quedado algo sin hacer. */
export function runAuto(C) { const r = auto(C), sum = r.done.reduce((n, q) => n + q.cost, 0); if (r.done.length || r.left.length) MAIL.post(C, { k: 'compras', from: nameOf(manIn(C, 'piezas') || manIn(C, 'mecanico')), t: r.done.length ? `He gastado ${sum} € en tu coche` : 'No he podido comprar nada', x: `${grouped(r.done).map(q => `${q.text}${q.cost ? `, ${q.cost} €` : ''}.`).join(' ')}${r.left.length ? ` Se queda sin hacer: ${r.left.join('; ')}. Con el presupuesto y el mínimo que me has puesto no puedo más.` : ''} Esta semana llevamos ${C.staff.spent} € de ${C.staff.auto.budget} €.`.trim(), go: 'c-auto', same: 'auto' }); return r; }

// ---------- el paso del tiempo ----------
/** Se acaba un torneo: el ánimo y la experiencia cambian con el resultado. */
export function eventDone(C, place, n = 12) { for (const m of people(C)) { const v = place === 1 ? 9 : place < 4 ? 6 : place <= n / 2 ? 2 : place > n - 3 ? -4 : -1; m.mood = clamp(m.mood + (m.trait === 'ganador' ? v * 1.6 : v), 0, 100); m.xp = Math.min(200, m.xp + (place < 4 ? 2 : place <= n / 2 ? 1 : .5)); } }
/** Una carrera de torneo en el podio: se apunta la prima, que se paga con el sueldo. */
export function raced(C, place) { if (place < 4) for (const m of people(C)) m.owe = Math.min(9999, m.owe + m.podio); }
/** Una semana más, con la fecha ya cambiada. Devuelve {paid, gone: [frases]}. */
export function week(C) {
  const S = C.staff, abs = C0.absOf(C), out = { paid: 0, gone: [] }; S.spent = 0; for (const k in S.no) if (S.no[k] <= abs) delete S.no[k]; for (const m of people(C)) m.xp = Math.min(200, m.xp + 1); if (dateOf(abs).i === 0) for (const m of people(C)) {
    const go = (t, x) => { delete S.hired[m.role]; S.no[m.id] = abs + 8; out.gone.push(`${nameOf(m)} deja el equipo.`); MAIL.post(C, { k: 'equipo', from: nameOf(m), t, x, go: 'c-equipo' }); }; m.months--; const p = m.pay + m.owe, last = m.months < 1;
    if (last) { const due = Math.min(m.owe, C.money); C.money -= due; out.paid += due; if (m.owe > due) C.owed = (C.owed || 0) + m.owe - due; go('Se acaba mi contrato', `Ha terminado mi contrato y no hemos hablado de seguir. ${due ? `Me llevo las primas pendientes, ${due} €. ` : ''}Suerte.`); continue; }
    if (p <= C.money) { C.money -= p; out.paid += p; m.owe = 0; delete m.late; m.mood = clamp(m.mood - (m.mood > 60 ? 3 : 1), 0, 100); } else { m.owe = m.late = Math.min(9999, p); m.mood = clamp(m.mood - 34, 0, 100); if (m.mood > 0) MAIL.post(C, { k: 'equipo', from: nameOf(m), t: 'No he cobrado este mes', x: `Me debes ${m.owe} €. Si el mes que viene no está, tendré que buscarme otro equipo.`, go: 'c-equipo', same: 'debo' + m.role }); }
    if (m.mood <= 0) { C.owed = (C.owed || 0) + m.owe; go('Me voy', 'Así no se puede trabajar. Dejo el equipo hoy mismo.'); continue; }
    if (m.months === 1) MAIL.post(C, { k: 'contrato', from: nameOf(m), t: 'Mi contrato se acaba este mes', x: m.mood < 25 ? 'No estoy a gusto y no quiero seguir. Si cambias algo antes de fin de mes, hablamos.' : `Si quieres que siga otros seis meses, pido ${renewal(m)} € al mes. Si no me dices nada, me iré cuando acabe el mes.`, ...(m.mood < 25 ? { go: 'c-equipo' } : { ev: 'renueva', p: { r: KEYS.indexOf(m.role) } }) });
    else if (!course(C, m).no) MAIL.post(C, { k: 'equipo', from: nameOf(m), t: 'Quiero aprender más', x: `Ya tengo experiencia para pasar a ${LEVELS[m.lv + 1].toLowerCase()}. El curso cuesta ${course(C, m).price} €. Lo tienes en mi ficha.`, go: 'c-equipo', same: 'curso' + m.role });
  }
  idle(C); return out;
}
/** Lee lo guardado. Las partidas de antes empiezan sin nadie contratado. */
export function clean(raw) {
  const S = newStaff(), n = (v, a, b, d) => Number.isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : d, word = v => typeof v === 'string' ? v.replace(/[^\p{L}\p{M}' -]/gu, '').slice(0, 24) : ''; if (!raw || typeof raw !== 'object') return S;
  for (const k of KEYS) { const m = raw.hired?.[k]; if (!m || typeof m !== 'object' || !word(m.f) || !word(m.l) || !(m.lv >= 1 && m.lv <= 5) || !(m.months >= 1)) continue; S.hired[k] = { id: /^\d+-\d+-\d+$/.test(m.id) ? m.id : '0-0-0', role: k, lv: n(m.lv, 1, 5, 1), n: NATIONS.includes(m.n) ? m.n : 'es', f: word(m.f), l: word(m.l), trait: TRAITS[m.trait] ? m.trait : 'dinero', age: n(m.age, 18, 80, 35), pay: n(m.pay, 0, 5000, PAY[1]), podio: n(m.podio, 0, 5000, 0), months: n(m.months, 1, 24, 1), of: n(m.of, 1, 24, 6), mood: n(m.mood, 0, 100, 60), xp: Number.isFinite(m.xp) ? Math.max(0, Math.min(200, m.xp)) : 0, owe: n(m.owe, 0, 9999, 0), ...(n(m.late, 0, 9999, 0) ? { late: n(m.late, 0, 9999, 0) } : {}), asked: n(m.asked, -1, 1e6, -1) }; }
  for (const k in raw.no || {}) if (/^\d+-\d+-\d+$/.test(k) && Number.isInteger(raw.no[k])) S.no[k] = raw.no[k]; const a = raw.auto || {}, A = S.auto; A.fix = n(a.fix, 0, 2, 0); A.buy = !!a.buy; A.tyres = !!a.tyres; A.budget = n(a.budget, 0, 5000, 200); A.keep = n(a.keep, 0, 50000, 300); A.wear = Number.isFinite(a.wear) ? Math.max(.4, Math.min(.9, a.wear)) : .7; for (const k in A.min) A.min[k] = n(a.min?.[k], 0, 4, A.min[k]); S.spent = n(raw.spent, 0, 1e6, 0); S.radio = raw.radio !== false; S.party = n(raw.party, -1, 1e6, -1); idle({ staff: S }); return S;
}
