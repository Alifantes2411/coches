// Todo lo que rodea a la pista en el modo carrera, junto: rivalidades, forma física, ruedas de prensa, segunda mano, clásicos, fichajes, sede y legado. Aquí se crea, se limpia y se avisa a cada parte de lo que pasa. Sin dependencias gráficas.
import * as RIV from './rivalidades.js'; import * as FIS from './fisico.js'; import * as SEDE from './sede.js'; import * as USED from './segunda.js'; import * as CLAS from './clasicos.js'; import * as RUEDA from './conferencias.js'; import * as FICH from './fichajes.js'; import * as LEG from './legado.js'; import * as C0 from './carrera.js';
export { RIV, FIS, SEDE, USED, CLAS, RUEDA, FICH, LEG };
export const newClub = () => ({ vs: {}, fit: FIS.newFit(), rueda: RUEDA.newRueda(), used: USED.newUsed(), obra: null, hallazgo: null, obraAt: 0, hechos: 0, fich: FICH.newFich(), leg: LEG.newLeg(), sede: SEDE.newSede(), sueldo: 0 });
/** Lee lo guardado, con el resto de la partida ya limpio. Las de antes empiezan sin nada de esto. */
export function clean(C, raw) {
  const r = raw && typeof raw === 'object' ? raw : {}, n = v => Number.isFinite(v) && v > 0 ? Math.min(1e6, Math.round(v)) : 0, K = C.club = newClub(); K.vs = RIV.clean(r.vs, C); K.fit = FIS.clean(r.fit, C.pilot?.age); K.rueda = RUEDA.clean(r.rueda, C); K.used = USED.clean(r.used, C); K.obra = CLAS.cleanObra(r.obra, C); K.hallazgo = K.obra ? null : CLAS.cleanHallazgo(r.hallazgo, C); K.obraAt = n(r.obraAt); K.hechos = n(r.hechos); K.fich = FICH.clean(r.fich, C); K.sede = SEDE.clean(r.sede); K.leg = LEG.clean(r.leg); K.sueldo = n(r.sueldo); return K;
}
/** Al firmar el primer piloto: ya hay coches usados que mirar. */
export function start(C) { C.club.fit = FIS.newFit(C.pilot.age); USED.week(C); }
/** Una semana más, con la fecha ya cambiada. Devuelve lo que se ha cobrado y pagado. */
export function week(C, newYear) { if (!C.pilot || !C.world) return {}; RIV.week(C); FIS.week(C.club.fit, C.pilot.age); const sede = SEDE.week(C); USED.week(C); CLAS.week(C); FICH.week(C); const m = LEG.week(C); if (newYear) RIV.season(C); return { sede, museo: m.in, piloto: m.out }; }
/** Acaba una carrera del modo carrera. `min`: minutos que ha durado. */
export function raced(C, place, r = {}) { if (C.world) RIV.raced(C, place, r.field); if (r.min > 0) FIS.raced(C.club.fit, r.min); }
/** Acaba un torneo. `T`: la clasificación, [{p}] con 0 para ti; `hits`: golpes que has dado. */
export function eventDone(C, place, T, hits, l, the) { RIV.sync(C); if (place < 4) LEG.trophy(C, { t: the, p: place, k: 'gp' }); RUEDA.others(C, T.map(e => e.p)); return RUEDA.call(C, place, T.length, hits, l); }
/** Lo que se pierde al volver a empezar en Amateur: la sede, los usados y los fichajes. Los piques, los trofeos y la forma se quedan. */
export function restart(C) { const N = newClub(), K = C.club; Object.assign(K, { rueda: N.rueda, used: N.used, obra: null, hallazgo: null, fich: N.fich, sede: N.sede, sueldo: 0 }); K.leg.jefe = false; K.leg.cars = []; USED.week(C); }
/** ¿Hay algo esperando respuesta en este apartado? */
export const alerts = C => !!(C.club && (C.club.fich.of || C.club.hallazgo || C.club.sede.late));
/** Lo que se cansa cada coche en una carrera: la misma cuenta para ti (`p` vacío) y para un rival. */
export const stamina = (C, p) => p ? FIS.deRival(p, C0.absOf(C)) : FIS.ready(C.club.fit);
