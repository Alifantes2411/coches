// Cómo se pinta el rendimiento de un coche: barras con lo que corre, hasta dónde llega con piezas y la diferencia con el tuyo.
import * as RD from './rendimiento.js';
import * as CR from './carrera.js';
const num = (v, d) => v.toFixed(d).replace('.', ',');
/** Cuadro de barras del coche `id`. En el modo carrera se compara con el coche con el que corres; en el garaje libre, con él mismo de serie. */
export function perfSheet(ui, id) {
  const o = ui.o, on = o.career.on(), C = o.cfg.career, V = o.view(), cat = on ? C.cat : 'X', mine = on && C.model && C.model !== id && C.owned[C.model] ? C.model : null, build = V.builds[id], look = V.looks[id];
  const L = RD.barras(id, { build, look, cat, vs: mine && { id: mine, build: C.builds[mine], look: C.looks[mine] } }), any = L.some(e => e.diff), far = L.some(e => e.far !== null), [n, all] = RD.puesto(id);
  const key = [far ? `<span class="tope-k">Con piezas${on ? ` en ${CR.catOf(cat).name}` : ''}</span>` : '', any ? `<span class="dif-k">Frente a ${mine ? `tu ${o.shortName(mine)}` : 'como salió de fábrica'}</span>` : ''].join('');
  return `<div class="perf${any ? '' : ' solo'}">${L.map(e => `<div class="pf${e.good === null ? '' : e.good ? ' sube' : ' baja'}" data-k="${e.k}"><span>${e.name}</span><i style="--b:${e.b.toFixed(3)};--c:${e.c.toFixed(3)}"></i><b>${num(e.value, e.dec)}${e.unit}</b><u>${e.far !== null ? num(e.far, e.dec) : ''}</u><em>${e.diff ? (e.diff > 0 ? '+' : '−') + num(Math.abs(e.diff), e.dec) : ''}</em></div>`).join('')}${key ? `<p class="pf-k">${key}</p>` : ''}${build ? '' : `<p class="pf-p">De fábrica es el <b>${n}.º</b> más rápido de los ${all} que se venden.</p>`}</div>`;
}
