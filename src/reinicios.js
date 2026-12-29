// Reinicios de carrera permitidos por torneo en el modo carrera: se eligen al crear el piloto, para siempre, y la cuenta vale para todo el torneo empezado. Sin dependencias.
/** Lo que se puede elegir, de más a menos. 0: sin límite. */
export const RESETS = [0, 25, 10, 5, 1];
/** Las partidas de antes no lo tenían apuntado y se podía reiniciar siempre: siguen sin límite. */
export const cleanResets = v => RESETS.includes(v) ? v : 0;
/** Los que quedan en un torneo `T` (`resets`: los permitidos; `used`: los gastados). */
export const resetsLeft = T => T?.resets ? Math.max(0, T.resets - (T.used || 0)) : Infinity;
/** Gasta uno. Devuelve si se podía. */
export const spendReset = T => { if (resetsLeft(T) < 1) return false; if (T?.resets) T.used = (T.used || 0) + 1; return true; };
const many = n => n === 1 ? '1 reinicio' : `${n} reinicios`;
export const resetsText = T => !T?.resets ? '' : resetsLeft(T) ? `Te ${resetsLeft(T) === 1 ? 'queda' : 'quedan'} ${many(resetsLeft(T))} de ${T.resets} para todo el torneo.` : `Ya no te quedan reinicios en este torneo.`;
