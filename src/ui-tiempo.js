// Cómo se pinta la previsión de una carrera: tres momentos con su icono, qué suelo habrá y lo que dice quien la hace. Sin estado.
import { weatherIcon } from './iconos.js';
import { SUELO } from './cielo.js';
/** La previsión para el menú de antes de la carrera. `P`: lo que devuelve `previsionDe`. */
export const parteHtml = (P, title = 'Previsión del tiempo') => `<div class="meteo"><h3 class="grupo">${title}</h3><div>${P.tramos.map(q => `<span>${weatherIcon(q.icon)}<small>${q.name}</small><b>${q.cae}</b><em class="${q.suelo}">${SUELO[q.suelo]}</em></span>`).join('')}</div><p class="note">${P.text}${P.seguro < 100 ? ` <b>Seguridad: ${P.seguro} %.</b>` : ''}</p></div>`;
/** En una línea, para la pantalla de carga. */
export const parteLinea = P => P.tramos.map(q => weatherIcon(q.icon)).join('') + P.text.replace(/\.$/, '');
/** Lo que pone el marcador de la carrera: qué cae y cómo está la pista por donde se rueda. */
export const marcador = (cae, suelo) => cae === 'Seco' ? suelo === 'seco' ? SUELO.seco : `Ya no llueve, ${SUELO[suelo].toLowerCase()}` : `${cae}, ${SUELO[suelo].toLowerCase()}`;
