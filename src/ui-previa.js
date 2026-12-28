// El menú de antes de cada carrera del modo carrera: pruebas libres, clasificación (una sola vez), cómo va la prueba, la previsión según los coches y el botón de empezar.
import * as CR from './carrera.js';
import { flag } from './drivers.js';
import { ask } from './ui-avisos.js';
import { careNote, eur } from './ui-carrera.js';
import { fmt } from './ui.js';
import { placeRow } from './ui-datos.js';
import { peopleRow, wirePeople } from './ui-pilotos.js';
import { strip, summary } from './ui-pasos.js';
const $ = s => document.querySelector(s), W = CR.WORLD, num = v => v.toFixed(1).replace('.', ',');
const table = (title, head, L) => `<table class="cuadro parrilla"><caption>${title}</caption><tr>${head.map(t => `<th>${t}</th>`).join('')}</tr>${L.map(([mine, ...r]) => `<tr${mine?.i ? ` data-p="${mine.i}"` : ''} class="${mine === true ? 'yo' : ''}">${r.map(t => `<td>${t}</td>`).join('')}</tr>`).join('')}</table>`;
/** Los seis u ocho que interesan de una tabla larga: la cabeza y los que tienes alrededor. */
const near = (L, k, n = 8) => L.length <= n ? L.map((e, i) => [e, i]) : k < n - 2 ? L.slice(0, n).map((e, i) => [e, i]) : [...L.slice(0, 3).map((e, i) => [e, i]), ...L.slice(k - 2, k + 3).map((e, i) => [e, k - 2 + i])].slice(0, n);
/** Qué se puede esperar del coche, en una frase. */
export function outlook(L, k) {
  const n = L.length, me = L[k], best = L[k ? 0 : 1], d = Math.abs(best.t - me.t); if (!k) return d > .8 ? 'Llevas el mejor coche con diferencia: lo normal es ganar.' : `Llevas el mejor coche, pero solo por ${num(d)} s por vuelta.`;
  const gap = `El más rápido te saca ${num(d)} s por vuelta.`; return n > 9 ? `Tu coche es el ${k + 1}.º de ${n}. ${gap}` : k < 3 && n > 3 ? `Tu coche es para luchar por el podio. ${gap}` : k < n - 2 ? `Coche de mitad de parrilla. ${gap}` : n < 3 ? `Su coche es mejor. ${gap}` : `Con este coche toca sufrir. ${gap}`;
}
export function previa(ui) {
  const o = ui.o, S = o.career, C = o.cfg.career, Q = S.race(), T = Q.T, one = T.rounds.length === 1, name = p => `${flag(p ? p.n : C.pilot.nat)}${p ? W.shortOf(p) : `${C.pilot.first[0]}. ${C.pilot.last}`}`, grid = T.q?.round === T.round ? T.q.L : null, L = CR.forecast(C, Q.field, Q.round), k = L.findIndex(e => !e.p), spot = grid ? grid.findIndex(e => !e.p) + 1 : Math.min(Q.field.length, CR.gridPlace(C, Q.field.length)), mine = C.laps[Q.round.track], ty = S.tyres(C.model), tt = T.tt;
  const lap = p => p ? W.bestLap(C.world, p, Q.round.track) : mine, pts = !one && !tt && new Map(T.standings().map((e, i) => [T.pilots[e.slot] || 0, [i, e.points]])), key = e => pts ? pts.get(e.p)[0] : lap(e.p) || 1e9, F = tt ? CR.trialTable(tt).map(e => ({ p: e.p, sum: e.sum })) : [...Q.field].sort((a, b) => key(a) - key(b));
  const state = tt ? T.round ? table('Así va la fase', ['', 'Piloto', 'Suma'], near(F, F.findIndex(e => !e.p)).map(([e, i]) => [!e.p, `${i + 1}.º`, name(e.p), fmt(e.sum)])) : table('Sus mejores vueltas aquí', ['', 'Piloto', 'Mejor vuelta'], F.filter(e => e.p).map(e => [e.p, lap(e.p)]).sort((a, b) => a[1] - b[1]).slice(0, 8).map(([p, t], i) => [false, `${i + 1}.º`, name(p), fmt(t)]))
    : table(pts ? `Clasificación de ${T.cup.the}`.replace("de el ", "del ") : 'Sus mejores vueltas aquí', ['', 'Piloto', ...(pts ? ['Puntos'] : []), pts ? 'Mejor vuelta aquí' : 'Tiempo'], F.map((e, i) => [e.p || true, `${i + 1}.º`, name(e.p), ...(pts ? [pts.get(e.p)[1]] : []), lap(e.p) ? fmt(lap(e.p)) : 'Sin tiempo']));
  const odds = table('Previsión según los coches', ['', 'Coche', 'Potencia', 'Valoración'], near(L, k).map(([e, i]) => [!e.p, `${i + 1}.º`, e.p ? `${o.MODELS[e.m].name}<small>${W.shortOf(e.p)}</small>` : `${o.MODELS[e.m].name}<small>Tú</small>`, `${e.hp} CV`, `${e.pr} PR`])), start = grid && table('Parrilla de salida', ['', 'Piloto', 'Tiempo'], grid.map((e, i) => [!e.p, `${i + 1}.º`, name(e.p), e.t ? i ? '+' + (e.t - grid[0].t).toFixed(3) : fmt(e.t) : 'Sin tiempo']));
  const crowd = F.map((e, i) => ({ p: e.p, n: i + 1, x: pts ? pts.get(e.p)[1] : tt ? '' : lap(e.p) ? fmt(lap(e.p)) : '' }));
  const rows = [{ kind: 'html', html: () => `${careNote(C, false)}<p class="note">${outlook(L, k)}</p>` },
    { kind: 'link', tarea: true, text: 'Pruebas libres', sub: `Sin límite de vueltas y las veces que quieras. ${T.best ? `Tu mejor vuelta de hoy: ${fmt(T.best)}` : 'No gastan el coche'}`, act: () => S.session('libre') },
    ...(tt ? [] : [{ kind: 'link', tarea: true, text: 'Clasificación', off: !!grid, dim: !!grid, sub: grid ? `Hecha: sales el ${spot}.º` : `Solo una vez: tres vueltas y cuenta la mejor. Si no la haces, sales el ${spot}.º`, act: () => S.session('clasif') }]),
    ...(ty.length > 1 ? [{ label: 'Neumáticos', kind: 'pick', slim: true, text: () => CR.BOX.tyreText(CR.BOX.mounted(C, C.model)), move: d => { S.turnTyre(d); } }] : []),
    ...placeRow(ui, Q.round.track, 'c-previa'), ...(crowd.length > 1 ? [peopleRow(ui, crowd.length > 2 ? 'Fichas de los pilotos' : 'Ficha de tu rival', T.cup.name, crowd)] : []),
    { kind: 'go', text: tt ? 'Empezar la contrarreloj' : 'Empezar carrera', act: () => S.go() }];
  return { title: tt ? 'Antes de la contrarreloj' : 'Antes de la carrera', back: 'c-hub', pared: true, rows, ready: () => wirePeople(ui, $('#lienzo'), T.cup.name, crowd), wall: () => summary(T.cup.name, one ? W.placeOf(Q.round.track) : `Carrera ${T.round + 1} de ${T.rounds.length}`, ui.roundList([Q.round], tt ? 3 : T.cup.kind === 'elim' ? 'sin límite de' : 0) + strip([...(tt ? [] : [[grid ? 'Parrilla' : 'Sales el', `${spot}.º`]]), ['Previsión', `${k + 1}.º de ${L.length}`], ['Tu potencia', `${L[k].hp} CV`], ['Tu valoración', `${L[k].pr} PR`], ['Tu mejor vuelta aquí', mine ? fmt(mine) : 'Sin tiempo'], ...(T.gp ? [['El año pasado sumaste', (y => y?.cls === T.gp.cls ? `${y.pts} puntos` : 'Nada')(W.yearAgo(C.pts, T.gp.ev.abs))]] : []), ...(T.stake ? [['Apuesta', eur(T.stake)]] : [])]), state, start || odds) };
}
/** Tabla al acabar la clasificación. */
export function gridSheet(ui, T, best) {
  const s = T.ses, L = [...s.rivals.map(e => ({ p: e.p, t: e.times[0] })), { p: 0, t: best }].sort((a, b) => a.t - b.t), k = L.findIndex(e => !e.p) + 1, C = ui.o.cfg.career; $('#rtitle').textContent = k === 1 ? '¡Pole!' : `Sales el ${k}.º`; $('#r-rec').innerHTML = 'La clasificación ya está hecha: esta es la parrilla.'; $('#r-rec').classList.remove('nuevo');
  $('#rtab').innerHTML = '<tr class="h"><td></td><td>Piloto</td><td>Coche</td><td>Mejor vuelta</td><td>Diferencia</td></tr>' + L.map((e, i) => `<tr class="${e.p ? '' : 'me'}"><td>${i + 1}</td><td>${flag(e.p ? e.p.n : C.pilot.nat)}${e.p ? W.nameOf(e.p) : `${C.pilot.first} ${C.pilot.last}`}</td><td>${ui.o.MODELS[e.p ? e.p.m : C.model].name}</td><td>${fmt(e.t)}</td><td>${i ? '+' + (e.t - L[0].t).toFixed(3) : ''}</td></tr>`).join('');
}
/** Aviso al dejar la carrera desde este menú. */
export function quit(ui, T, stay, yes, no) { ask(ui, { title: 'Estás abandonando la carrera', text: `${T.cup?.bet ? `Pierdes los ${eur(T.stake)} de la apuesta.` : T.rounds.length > 1 ? 'Dejas la prueba entera: ya no sumas nada más en ella.' : 'Te quedas sin premio.'} Las acciones de la semana ya están gastadas y no podrás repetirla.`, stay, leave: 'Abandonar y volver a la oficina', yes, no }); }
