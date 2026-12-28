// Las fichas de los pilotos de una prueba, por encima de cualquier pantalla: a la izquierda la lista y a la derecha la ficha del elegido. Al cerrar sigues justo donde estabas. Se abre desde los inscritos de un torneo, el menú de antes de la carrera, los resultados y las clasificaciones.
import * as CR from './carrera.js';
import { flag } from './drivers.js';
import { develop, photoOf, pilotCard, pilotSheet } from './ui-hub.js';
import { icon } from './iconos.js';
import { lay } from './ui-avisos.js';
const $ = s => document.querySelector(s), W = CR.WORLD;
/** Las fotos de las fichas de una lista, el piloto y su coche, empezando por los de alrededor del puesto `at`. Primero todos los retratos, que salen enseguida; los coches tienen mientras su cartel. */
export function shotsOf(ui, L, at = 0) { const C = ui.o.cfg.career; if (!C?.world) return []; return L.map((e, i) => [Math.abs(i - at), e.p ? C.world.ps.find(p => p.i === e.p.i) : CR.meIn(C)]).filter(e => e[1]).sort((a, b) => a[0] - b[0]).slice(0, 15).map(e => e[1]).reduce((A, p) => (A[0].push(photoOf(ui, p, 0).shot), A[1].push(photoOf(ui, p, 1).shot), A), [[], []]).flat().filter(Boolean); }
/** Las va haciendo antes de que se abra ninguna ficha. */
export function ahead(ui, L) { clearTimeout(ui.soon); ui.soon = setTimeout(() => ui.o.early(shotsOf(ui, L)), 250); }
/** `L`: [{p: piloto (0 eres tú), n: puesto en la prueba o nada, x: dato a la derecha}]; `title`: de qué es la lista; `pick`: número del piloto que se enseña primero. */
export function people(ui, title, L, pick) {
  const C = ui.o.cfg.career, live = i => C.world.ps.find(p => p.i === i); L = L.map(e => ({ ...e, p: e.p && (live(e.p.i) || 0), me: !e.p })).filter(e => e.p || e.me); if (!L.some(e => e.p)) return ui.o.ping(null);
  let at = L.findIndex(e => pick !== undefined && (e.p ? e.p.i : 0) === pick); if (at < 0) at = L.findIndex(e => e.p);
  const rank = Object.fromEntries(CR.CLASSES.map(c => [c.id, CR.standing(C, c.id)])), go = d => { set((at + d + L.length) % L.length); ui.o.ping(false); };
  const m = lay(ui, 'pilotos', `<nav aria-label="${title}"><h2>${title}</h2><div class="lista">${L.map((e, i) => `<button data-i="${i}"${e.me ? ' class="yo"' : ''}><b>${e.n || ''}</b>${flag(e.me ? C.pilot.nat : e.p.n)}<span>${e.me ? `${C.pilot.first[0]}. ${C.pilot.last}` : W.shortOf(e.p)}</span><small>${e.x ?? ''}</small></button>`).join('')}</div><button class="big cierra">Volver</button></nav><main></main>`, ev => { if (ev.down || ev.next) go(1); else if (ev.up || ev.prev) go(-1); else if (ev.left || ev.right) $('#capa main').scrollBy({ top: ev.right ? 220 : -220, behavior: 'smooth' }); else if (ev.ok || ev.back || ev.pause) { m.close(); ui.o.ping(false); } }); m.photos = true;
  const e = $('#capa'), B = [...e.querySelectorAll('.lista button')], box = e.querySelector('main');
  const set = k => { at = k; const p = L[k].p || CR.meIn(C), q = rank[p.k].find(r => r.p.i === p.i) || { pos: '–', pts: 0 }; B.forEach((b, i) => b.classList.toggle('on', i === k)); B[k].scrollIntoView({ block: 'nearest' }); box.innerHTML = `<header><h2>${flag(p.n)}${W.nameOf(p)}</h2>${pilotCard(ui, p, q)}</header><div class="ficha-g">${pilotSheet(ui, p, q)}</div>`; box.scrollTop = 0; develop(ui, [...box.querySelectorAll('.fpil>div')].map((d, i) => [d, photoOf(ui, p, i)])); clearTimeout(ui.soon); ui.o.early(shotsOf(ui, L, k)); };
  B.forEach((b, i) => { b.onclick = () => { set(i); ui.o.ping(false); }; }); e.querySelector('.cierra').onclick = () => { m.close(); ui.o.ping(false); }; set(at); return true;
}
/** Enlace para los menús: «Ver a los pilotos». */
export const peopleRow = (ui, text, title, L) => ({ kind: 'link', gente: true, L: () => typeof L === 'function' ? L() : L, text, sub: 'Su ficha, sus estadísticas y su coche', act: () => people(ui, title, typeof L === 'function' ? L() : L) });
/** Los de una tabla que está en pantalla: se pulsa una fila (`data-p`) o el botón, y sale la ficha. */
export function wirePeople(ui, box, title, L) { ui.crowd = { title, L }; ahead(ui, L); box.querySelectorAll('[data-p]').forEach(r => { r.classList.add('pulsa'); r.onclick = () => people(ui, title, L, +r.dataset.p); }); }
