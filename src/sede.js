// La sede del equipo: de un garaje alquilado a una fábrica. Lo que cuesta cada paso, lo que hay que mantener y lo que da a cambio. Sin dependencias gráficas.
import * as C0 from './carrera.js'; import * as M from './mundo.js'; import { people } from './personal.js';
/** need: fama que se pide; price: la obra; keep: lo que se paga cada mes; taller: descuento en reparaciones y revisiones; gym: lo que ayuda a entrenar; mood: ánimo que gana tu equipo cada semana; obra: lo que se ahorra en la restauración; plazas: coches que caben en el museo. */
export const SEDES = [
  { k: 'garaje', name: 'Garaje alquilado', the: 'el garaje', text: 'Una persiana, un gato hidráulico y sitio para un coche y medio.', need: 0, price: 0, keep: 0, taller: 0, gym: 1, mood: 0, obra: 0, plazas: 2 },
  { k: 'taller', name: 'Taller propio', the: 'el taller', text: 'Dos elevadores, herramienta de verdad y una mesa donde comer.', need: 6, price: 4500, keep: 60, taller: .04, gym: 1.08, mood: 0, obra: .05, plazas: 4 },
  { k: 'nave', name: 'Nave industrial', the: 'la nave', text: 'Zona de motores, almacén, gimnasio pequeño y el cartel con tu nombre.', need: 16, price: 18000, keep: 190, taller: .07, gym: 1.18, mood: .5, obra: .1, plazas: 8 },
  { k: 'cuartel', name: 'Cuartel general', the: 'el cuartel general', text: 'Oficinas, sala de reuniones, vestuarios y una recepción que impone.', need: 32, price: 62000, keep: 560, taller: .1, gym: 1.3, mood: 1, obra: .14, plazas: 14 },
  { k: 'fabrica', name: 'Fábrica', the: 'la fábrica', text: 'Naves unidas, banco de motores, túnel de aire y museo abierto al público.', need: 55, price: 190000, keep: 1600, taller: .13, gym: 1.42, mood: 1.5, obra: .18, plazas: 24 },
];
export const newSede = () => ({ lv: 0, at: 0, late: 0 });
export const now = C => SEDES[C.club?.sede?.lv || 0], next = C => SEDES[(C.club?.sede?.lv || 0) + 1] || null;
export const perk = (C, k) => now(C)[k];
export const blocked = C => { const n = next(C); return !n ? 'Ya tienes la sede más grande' : C.fame < n.need ? `Pide ${n.need} de fama: vas por ${Math.floor(C.fame)}` : C.money < n.price ? `Te faltan ${eur(n.price - C.money)}` : ''; };
const eur = v => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, '.') + ' €';
export function grow(C) { if (blocked(C)) return false; const n = next(C); C.money -= n.price; C.club.sede.lv++; C.club.sede.at = C0.absOf(C); for (const m of people(C)) m.mood = Math.min(100, m.mood + 12); if (C.world) M.report(C.world, C0.absOf(C), 'tu', `${C.pilot.last} estrena ${n.name.toLowerCase()}`, `${n.text} El equipo ha brindado con vasos de plástico.`, 'tu'); return true; }
/** Mudarse a algo más pequeño: devuelven una parte de la obra y se deja de pagar el mantenimiento. */
export const back = C => Math.round(now(C).price * .4 / 50) * 50;
export function shrink(C) { const S = C.club.sede; if (!S.lv) return false; C.money += back(C); S.lv--; S.at = C0.absOf(C); S.late = 0; for (const m of people(C)) m.mood = Math.max(1, m.mood - 10); return true; }
/** Una semana más. El primer día del mes se paga el mantenimiento; si no llega dos meses seguidos, el banco te muda a una más pequeña. Devuelve lo pagado. */
export function week(C) {
  const S = C.club.sede, q = now(C); if (q.mood) for (const m of people(C)) m.mood = Math.min(100, m.mood + q.mood); if (!q.keep || C0.dateOf(C0.absOf(C)).i !== 0) return 0;
  if (C.money >= q.keep) { C.money -= q.keep; S.late = 0; return q.keep; } S.late++; const mail = (t, x) => C0.MAIL.post(C, { k: 'compras', from: 'Inmobiliaria Pit Lane', t, x, same: 'sede' });
  if (S.late > 1) { const n = q.name.toLowerCase(); shrink(C); mail('Has tenido que mudarte', `Dos meses sin pagar. Dejas ${q.the} y te devolvemos ${eur(C.club.sede.lv >= 0 ? Math.round(q.price * .4 / 50) * 50 : 0)} de lo que costó.`); if (C.world) M.report(C.world, C0.absOf(C), 'tu', `El equipo de ${C.pilot.last} se muda a un sitio más pequeño`, `No podía mantener su ${n}.`, 'tu'); } else mail('Falta el pago de la sede', `Este mes no has pagado los ${eur(q.keep)} de ${q.the}. Si el mes que viene tampoco llega, tendrás que mudarte.`); return 0;
}
/** El sitio donde trabaja un rival: sale de su categoría, su fama y su dinero. Solo se cuenta; a él el dinero ya se le va en su equipo. */
export const deRival = p => SEDES[Math.max(0, Math.min(4, { P: 0, T: 1, X: 2 }[p.k] + ((p.fa || 0) > 45 ? 1 : 0) + ((p.e || 0) > { P: 4000, T: 16000, X: 60000 }[p.k] ? 1 : 0)))];
export function clean(raw) { const S = newSede(); if (raw && Number.isInteger(raw.lv) && SEDES[raw.lv]) S.lv = raw.lv; if (Number.isInteger(raw?.at) && raw.at >= 0) S.at = raw.at; if (Number.isInteger(raw?.late) && raw.late > 0) S.late = Math.min(1, raw.late); return S; }
