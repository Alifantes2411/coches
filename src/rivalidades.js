// Los piques largos del modo carrera: la cuenta con cada rival no se borra al separaros, vuelve cuando os volvéis a cruzar, aunque hayan pasado temporadas, y también puede acabar en respeto. Sin dependencias gráficas.
import * as C0 from './carrera.js'; import * as M from './mundo.js'; import * as FOE from './enemigo.js'; import * as FAMA from './fama.js';
const clamp = v => Math.max(0, Math.min(100, v)), hash = (a, b) => { let t = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x6D2B79F5, 0x85EBCA77); t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
/** Respeto desde el que un rival deja de ir a por ti en la pista, y rivales que se recuerdan como mucho. */
export const AMIGO = 65, KEEP = 10, PAUSA = 4, FRIO = 6; // PAUSA: semanas entre dos gestos con el mismo; FRIO: semanas separados antes de que el pique pueda volver
/** C.club.vs = { número de piloto: { r: respeto, 0 a 100; me, he: veces delante; h: lo caliente que quedó; y: temporada en que empezó; n: veces que ha vuelto; at: última semana en que contó; g: semana del último gesto; c: cruces limpios seguidos } } */
const nuevo = (C, i) => { const p = C.world.ps.find(q => q.i === i); return { r: { agresivo: 22, temerario: 24, calculador: 38, defensivo: 34 }[p?.t] ?? 30, me: 0, he: 0, h: 30, y: C.season, n: 1, at: C0.absOf(C), g: 0, c: 0 }; };
export const of = (C, i) => C.club?.vs?.[i] || null;
export const pilotOf = (C, i) => C.world?.ps.find(p => p.i === +i) || null;
/** Lo que te respeta alguien; quien no te conoce, ni bien ni mal. */
export const respect = (C, i) => of(C, i)?.r ?? 30;
export const respText = r => r >= 85 ? 'Os admiráis' : r >= AMIGO ? 'Te respeta' : r >= 45 ? 'Te toma en serio' : r >= 25 ? 'No se fía de ti' : 'No te soporta';
export function resp(C, i, d) { const e = of(C, i); if (!e) return 0; const was = e.r; e.r = Math.round(clamp(e.r + (d > 0 ? d * (1 - e.r / 130) : d)) * 10) / 10; return e.r - was; }
/** ¿Va a por ti en la carrera? Un rival que te respeta pelea limpio, como con cualquiera. */
export const targets = (C, i) => !!C.foe && C.foe.i === i && respect(C, i) < AMIGO;
/** Pasa la cuenta de ahora al libro. Si el pique acaba de volver, recupera la de antes. */
export function sync(C) {
  const F = C.foe, V = C.club.vs, abs = C0.absOf(C); if (!F) return; const e = V[F.i]; if (!e) { V[F.i] = { ...nuevo(C, F.i), me: F.me, he: F.he, h: F.heat, y: Math.max(1, Math.min(C.season, Math.floor(F.since / C0.YEAR) || C.season)) }; trim(C); return; }
  if (F.me + F.he < e.me + e.he && F.since >= e.at) { F.me += e.me; F.he += e.he; F.heat = Math.round(clamp(Math.max(F.heat, e.h * .75))); e.n = Math.min(99, e.n + 1); } e.me = Math.max(e.me, F.me); e.he = Math.max(e.he, F.he); e.h = F.heat; e.at = abs;
}
function trim(C) { const V = C.club.vs, K = Object.keys(V); if (K.length > KEEP) delete V[K.filter(k => +k !== C.foe?.i).sort((a, b) => weight(V[a]) - weight(V[b]))[0]]; }
const weight = e => e.me + e.he + Math.abs(e.r - 30) / 8 + e.n * 3 + e.at / 200;
/** Una carrera más. `field`: [{i, place, gap, hits}]. Pelear pegados y sin tocarse gana respeto; los golpes lo quitan. Vale para quien ya está en tu libro. */
export function raced(C, place, field) {
  sync(C); for (const f of field || []) { const e = of(C, f.i); if (!e) continue; const near = Math.abs(f.place - place); if (f.hits) { resp(C, f.i, -Math.min(9, 2.5 * f.hits)); e.c = 0; } else if (near < 3 && f.gap < 4) { e.c = Math.min(99, e.c + 1); resp(C, f.i, near === 1 && f.gap < 1.5 ? 4 : 2); } }
}
/** Lo que dices de tu rival en público también cuenta. `tone`: el de la respuesta (fama.js). */
export const spoken = (C, tone) => C.foe && of(C, C.foe.i) ? resp(C, C.foe.i, { h: 4, d: 2, s: 2, g: .5, a: -1, p: -6, x: -3, c: -1 }[tone] || 0) : 0;

// ---------- lo que puedes hacer tú ----------
const libre = (C, e) => C0.absOf(C) - e.g < PAUSA && e.g ? 'Deja pasar unas semanas' : '';
export const GESTOS = {
  felicita: { t: 'Llamarle para felicitarle', sub: 'Sube el respeto y baja la tensión', no: (C, p, e) => libre(C, e), run(C, p, e) { resp(C, p.i, 9); heat(C, p.i, -12); return `${p.f} se queda callado un momento. «Gracias. No me lo esperaba».`; } },
  pica: { t: 'Picarle en la prensa', sub: 'Se hablará de vosotros. Sube la tensión y baja el respeto', no: (C, p, e) => libre(C, e) || (C.foe?.i !== p.i ? 'Ahora mismo no es tu rival' : ''), run(C, p, e) { resp(C, p.i, -10); heat(C, p.i, 15); FAMA.gain(C, .8); M.report(C.world, C0.absOf(C), 'foe', `${C.pilot.last}, sobre ${p.l}: «Que mire bien, que me va a ver de espaldas»`, 'La frase ha llegado a su box antes que el café.', 'tu'); return `${p.l} ya lo ha leído. En la próxima carrera irá con más ganas.`; } },
  entrena: { t: 'Entrenar juntos un día', sub: 'Gasta 1 acción. Los dos mejoráis y te cuenta el próximo torneo', no: (C, p, e) => libre(C, e) || (e.r < AMIGO ? `Solo si te respeta: vas por ${Math.round(e.r)} de ${AMIGO}` : C.acts < 1 ? 'Sin acciones esta semana' : ''), run(C, p, e) { C.acts--; resp(C, p.i, 3); C.prep.scout = C0.nextEvent(C).abs; p.s = +Math.min(99, p.s + .25).toFixed(2); C.club.fit.v = clamp(C.club.fit.v + 2); return `Habéis rodado hasta que se ha hecho de noche. ${p.f} te ha contado cómo ve el próximo torneo: ya tienes el informe.`; } },
};
const heat = (C, i, d) => { const e = of(C, i); if (C.foe?.i === i) C.foe.heat = Math.max(20, clamp(C.foe.heat + d)); if (e) e.h = clamp(e.h + d); };
export function gesto(C, i, k) { const p = pilotOf(C, i), e = of(C, i), G = GESTOS[k]; if (!p || !e || !G || G.no(C, p, e)) return ''; const x = G.run(C, p, e); e.g = C0.absOf(C); return x; }
/** Los rivales de siempre, del que más cuenta al que menos: [{p, e, now: es tu rival de ahora, gone: ya no corre}]. */
export const list = C => Object.keys(C.club.vs).map(i => ({ i: +i, p: pilotOf(C, i), e: C.club.vs[i], now: C.foe?.i === +i })).filter(q => q.p).sort((a, b) => b.now - a.now || weight(b.e) - weight(a.e));
export const heatOf = (C, i) => C.foe?.i === i ? C.foe.heat : of(C, i)?.h || 0;

// ---------- el paso del tiempo ----------
/** Una semana más. Un pique dormido puede volver si os cruzáis otra vez en la misma categoría y a la misma altura, y tu rival también hace gestos por su cuenta. */
export function week(C) {
  if (!C.world || !C.pilot) return; sync(C); const V = C.club.vs, abs = C0.absOf(C), s = C.world.seed % 9973; for (const i in V) if (!pilotOf(C, i)) { if (V[i].me + V[i].he > 5) M.report(C.world, abs, 'foe', 'Se va un rival de los de siempre', `Se retira con ${V[i].he} victorias en vuestro duelo; tú te quedas con ${V[i].me}. Las carreras no serán lo mismo.`, 'tu'); delete V[i]; } else if (+i !== C.foe?.i) V[i].h = Math.max(0, V[i].h - .35);
  if (!C.foe) { const R = C0.standing(C), L = Object.keys(V).map(i => ({ i: +i, e: V[i], p: pilotOf(C, i) })).filter(q => q.p.k === C.cat && q.e.h >= 22 && abs - q.e.at > FRIO && (d => d !== null && d <= FOE.NEAR)(FOE.apart(R, q.i))).sort((a, b) => b.e.h - a.e.h); if (L.length && hash(s + abs, 71) < .3) again(C, L[0].i); }
  const F = C.foe, e = F && of(C, F.i), p = F && pilotOf(C, F.i); if (e && p && hash(s + abs * 3, p.i) < .07 && abs - e.g > PAUSA) { /* el rival también llama o pica, según cómo es */ if (hash(s, abs + p.i) < ({ agresivo: .15, temerario: .2, defensivo: .55, calculador: .7 }[p.t] ?? .5) + (e.r - 40) / 100) { resp(C, p.i, 5); heat(C, p.i, -8); M.report(C.world, abs, 'foe', `${p.l} habla bien de ${C.pilot.last}`, '«En la pista no le regalo nada, pero sabe correr. Eso se lo digo a quien quiera oírlo».', 'car', p.i); } else { resp(C, p.i, -4); heat(C, p.i, 8); } e.g = abs; }
}
/** Vuelve un pique que estaba dormido. */
export function again(C, i) { const e = of(C, i), p = pilotOf(C, i), abs = C0.absOf(C); if (C.foe || !e || !p || p.k !== C.cat) return false; C.foe = { i, me: e.me, he: e.he, heat: Math.round(Math.max(28, Math.min(80, e.h))), since: abs, seen: abs, far: 0, said: '' }; e.n = Math.min(99, e.n + 1); e.at = abs; M.report(C.world, abs, 'foe', `Vuelve el pique: ${C.pilot.last} contra ${p.l}`, `Van ${e.me} a ${e.he} desde la temporada ${e.y} y otra vez pelean por los mismos puestos. ${e.r >= AMIGO ? 'Esta vez se dan la mano antes de salir.' : 'Nadie ha olvidado nada.'}`, 'car', i); return true; }
/** Cierra el año: el balance de tu pique sale en las noticias, y también el de los otros. */
export function season(C) {
  if (!C.world || !C.pilot) return; const abs = C0.absOf(C), q = list(C).find(q => q.e.me + q.e.he > 3 && abs - q.e.at < C0.YEAR); if (q) { const { e, p } = q, y = C.season - e.y; M.report(C.world, abs, 'foe', `${C.pilot.last} y ${p.l}: ${y > 1 ? `${y} temporadas y ` : ''}${e.me} a ${e.he}`, e.r >= AMIGO ? 'Empezaron sin hablarse y ahora se buscan para tomar café. En la pista, eso sí, nadie levanta el pie.' : e.me > e.he ? `${p.f} promete que el año que viene se da la vuelta a la cuenta.` : e.me < e.he ? `${C.pilot.first} tiene trabajo para el año que viene.` : 'Empate, y ninguno piensa dejarlo así.', 'car', p.i); }
  const L = C.world.ps.filter(p => p.k === C.cat && p.z?.ri); if (L.length) { const p = L[Math.floor(hash(C.world.seed % 9973, abs) * L.length)], o = pilotOf(C, p.z.ri); if (o) M.report(C.world, abs, 'vida', `El otro pique del año: ${p.l} contra ${o.l}`, `Llevan meses buscándose en cada curva. En ${C0.catOf(C.cat).name} hay más de uno con cuentas pendientes.`, 'car', p.i); }
}
export function clean(raw, C) {
  const out = {}, n = (v, m) => Number.isFinite(v) && v >= 0 ? Math.min(m, v) : 0; if (raw && typeof raw === 'object') for (const i of Object.keys(raw)) { const e = raw[i]; if (e && typeof e === 'object' && C.world?.ps.some(p => p.i === +i)) out[i] = { r: n(e.r, 100), me: Math.round(n(e.me, 9999)), he: Math.round(n(e.he, 9999)), h: n(e.h, 100), y: Math.round(n(e.y, 999)) || 1, n: Math.round(n(e.n, 99)) || 1, at: Math.round(n(e.at, 1e6)), g: Math.round(n(e.g, 1e6)), c: Math.round(n(e.c, 99)) }; if (Object.keys(out).length >= KEEP + 1) break; } return out;
}
