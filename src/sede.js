// La sede del equipo: el almacén donde se guardan los trofeos y los coches que dejas de usar. Es igual de grande para todas las partidas, no cuesta nada y no da ventajas. Sin dependencias gráficas.
import * as MAIL from './correo.js';
/** Coches que caben, sin contar los de tu garaje. */
export const PLAZAS = 24;
/** Hasta la 1.22.5 la sede se ampliaba pagando: esto es lo que costó cada paso, y se devuelve entero. */
const OBRAS = [0, 4500, 18000, 62000, 190000];
/** Partida de antes con la sede ampliada (`raw`: lo que había guardado): se devuelve todo lo pagado, una sola vez, y se avisa por correo. Devuelve la cantidad. */
export function refund(C, raw) {
  const lv = Number.isInteger(raw?.lv) ? raw.lv : 0, v = OBRAS[lv] ? OBRAS.slice(0, lv + 1).reduce((a, b) => a + b, 0) : 0; if (!v) return 0; C.money += v;
  MAIL.post(C, { k: 'compras', from: 'Inmobiliaria Pit Lane', t: 'Te devolvemos lo que pagaste por la sede', x: `La sede ya no se amplía ni se mantiene: ahora es el almacén de tus trofeos y tus coches, con sitio para ${PLAZAS}. Te hemos ingresado ${String(v).replace(/\B(?=(\d{3})+$)/g, '.')} €, todo lo que habías pagado por las mejoras.`, go: 'c-sede', same: 'sede' }); return v;
}
