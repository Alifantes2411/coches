// Página para elegir el dorsal al empezar cada temporada: cien números por pestaña, los ocupados con el nombre de quien los lleva.
import { isFree, owners } from './dorsales.js';
import { nameOf } from './mundo.js';
import { catOf } from './carrera.js';
import { stockLook } from './aspecto.js';
import { dress } from './patrocinio.js';
import { develop, frame } from './ui-hub.js';
import { ask } from './ui-avisos.js';
const span = h => `${h * 100 || 1}-${h * 100 + 99}`;
export function dorsalPage(ui) {
  const C = ui.o.cfg.career, O = owners(C.world), mine = isFree(C, C.pilot.num) ? C.pilot.num : 0, tab = ui.dorTab ??= Math.floor(mine / 100), N = Array.from({ length: 100 }, (_, i) => tab * 100 + i).filter(Boolean), first = Math.max(0, N.indexOf(Math.floor(mine / 100) === tab && mine ? mine : N.find(n => !O.has(n)))), libres = h => { let k = 0; for (let n = h * 100 || 1; n < h * 100 + 100; n++) if (!O.has(n)) k++; return k; };
  const cells = Array.from({ length: 10 }, (_, j) => Array.from({ length: 10 }, (_, i) => tab || i || j ? `n${tab * 100 + j * 10 + i}` : '.').join(' ') + ' ficha');
  const card = n => { const p = O.get(n); return `<div class="d-num ${p ? 'pillado' : ''}">${n}</div><b>${p ? 'Ocupado' : 'Libre'}</b><p>${p ? `Lo lleva ${nameOf(p)}, de ${catOf(p.k).name}.` : n === mine ? 'Es el que ya llevabas. Puedes seguir con él.' : 'Nadie corre con él esta temporada.'}</p>${C.model ? `<div class="d-foto">${frame({})}</div>` : ''}<small>Irá pintado gratis en todos tus coches hasta que acabe la temporada.</small>`; };
  const over = r => { const e = document.querySelector('.d-ficha'); if (!e || +e.dataset.n === r.n) return; e.dataset.n = r.n; e.innerHTML = card(r.n); clearTimeout(ui.dorWait); const id = C.model; if (id) ui.dorWait = setTimeout(() => { if (e.isConnected && +e.dataset.n === r.n) develop(ui, [[e.querySelector('.d-foto'), { shot: { model: id, car: dress(C, { ...stockLook(), ...C.looks[id], num: r.n }), color: C.colors[id], slot: 'num' } }]]); }, 220); };
  const act = n => { if (O.has(n)) return ui.o.ping(null); ui.o.ping(false); ask(ui, { title: `¿Corres con el ${n}?`, text: `Será tu dorsal toda la temporada ${C.season}. No se puede cambiar hasta la siguiente.`, stay: 'Elegir otro', leave: `Quedarme el ${n}`, on: 1, yes: () => { const was = ui.news; if (!ui.o.career.number(n)) return ui.o.ping(null); ui.dorTab = undefined; ui.seat['c-dorsal'] = undefined; ui.open('c-hub'); if (!C.model) return; /* sin coche, el consejo de la oficina es comprarlo */ ui.news = `Corres con el ${n} toda la temporada ${C.season}. ${was || ''}`.trim(); ui.draw(); } }); };
  return { title: `Elige tu dorsal para la temporada ${C.season}`, back: 'home', hub: true, clase: 'dorsales', areas: cells, facts: [['Cada piloto', 'lleva el suyo'], [`${libres(tab)}`, `libres del ${span(tab).replace('-', ' al ')}`]], aside: '<aside class="d-ficha" aria-live="polite"></aside>', over, start: first,
    tab, tabs: Array.from({ length: 10 }, (_, h) => [h, span(h), '']), pick: h => { ui.dorTab = h; ui.seat['c-dorsal'] = undefined; ui.row = 0; ui.draw(); ui.row = ui.seat['c-dorsal'] = ui.def.start; ui.draw(); },
    rows: N.map(n => ({ kind: 'baldosa', n, area: `n${n}`, tag: '', dim: O.has(n), html: `<span class="cifra-d">${n}</span>${n === mine ? '<i class="tuyo-d">Tuyo</i>' : ''}`, act: () => act(n) })) };
}
