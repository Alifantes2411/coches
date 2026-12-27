// Las fichas de los pilotos de una prueba, por encima de cualquier pantalla: a la izquierda la lista y a la derecha la ficha del elegido. Al cerrar sigues justo donde estabas. Se abre desde los inscritos de un torneo, el menú de antes de la carrera, los resultados y las clasificaciones.
import * as CR from './carrera.js';
import { flag } from './drivers.js';
import { carShot, develop, pilotCard, pilotSheet, soloOf } from './ui-hub.js';
import { icon } from './iconos.js';
import { lay } from './ui-avisos.js';
const $ = s => document.querySelector(s), W = CR.WORLD;
/** `L`: [{p: piloto (0 eres tú), n: puesto en la prueba o nada, x: dato a la derecha}]; `title`: de qué es la lista; `pick`: número del piloto que se enseña primero. */
export function people(ui, title, L, pick) {
  const C = ui.o.cfg.career, live = i => C.world.ps.find(p => p.i === i); L = L.map(e => ({ ...e, p: e.p && (live(e.p.i) || 0), me: !e.p })).filter(e => e.p || e.me); if (!L.some(e => e.p)) return ui.o.ping(null);
  let at = L.findIndex(e => e.p && e.p.i === pick); if (at < 0) at = L.findIndex(e => e.p);
  const rank = Object.fromEntries(CR.CLASSES.map(c => [c.id, CR.standing(C, c.id)])), go = d => { let k = at; do k = (k + d + L.length) % L.length; while (L[k].me); set(k); ui.o.ping(false); };
  const m = lay(ui, 'pilotos', `<nav aria-label="${title}"><h2>${title}</h2><div class="lista">${L.map((e, i) => `<button data-i="${i}"${e.me ? ' disabled class="yo"' : ''}><b>${e.n || ''}</b>${flag(e.me ? C.pilot.nat : e.p.n)}<span>${e.me ? `${C.pilot.first[0]}. ${C.pilot.last}` : W.shortOf(e.p)}</span><small>${e.x ?? ''}</small></button>`).join('')}</div><button class="big cierra">Volver</button></nav><main></main>`, ev => { if (ev.down || ev.next) go(1); else if (ev.up || ev.prev) go(-1); else if (ev.left || ev.right) $('#capa main').scrollBy({ top: ev.right ? 220 : -220, behavior: 'smooth' }); else if (ev.ok || ev.back || ev.pause) { m.close(); ui.o.ping(false); } }); m.photos = true;
  const e = $('#capa'), B = [...e.querySelectorAll('.lista button')], box = e.querySelector('main');
  const set = k => { at = k; const p = L[k].p, q = rank[p.k].find(r => r.p.i === p.i) || { pos: '–', pts: 0 }; B.forEach((b, i) => b.classList.toggle('on', i === k)); B[k].scrollIntoView({ block: 'nearest' }); box.innerHTML = `<header><h2>${flag(p.n)}${W.nameOf(p)}</h2>${pilotCard(ui, p, q)}</header><div class="ficha-g">${pilotSheet(ui, p, q)}</div>`; box.scrollTop = 0; develop(ui, [...box.querySelectorAll('.fpil>div')].map((d, i) => [d, { shot: i ? carShot(p, true) : { solo: soloOf(p), big: true } }])); };
  B.forEach((b, i) => { if (!L[i].me) b.onclick = () => { set(i); ui.o.ping(false); }; }); e.querySelector('.cierra').onclick = () => { m.close(); ui.o.ping(false); }; set(at); return true;
}
/** Enlace para los menús: «Ver a los pilotos». */
export const peopleRow = (ui, text, title, L) => ({ kind: 'link', gente: true, text, sub: 'Su ficha, sus estadísticas y su coche', act: () => people(ui, title, typeof L === 'function' ? L() : L) });
/** Los de una tabla que está en pantalla: se pulsa una fila (`data-p`) o el botón, y sale la ficha. */
export function wirePeople(ui, box, title, L) { ui.crowd = { title, L }; box.querySelectorAll('[data-p]').forEach(r => { r.classList.add('pulsa'); r.onclick = () => people(ui, title, L, +r.dataset.p); }); }
