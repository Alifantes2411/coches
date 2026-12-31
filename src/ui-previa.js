// El menú de antes de cada carrera del modo carrera: pruebas libres, clasificación (una sola vez), cómo va la prueba, la previsión según los coches y el botón de empezar.
import * as CR from './carrera.js';
import { flag } from './drivers.js';
import { ask } from './ui-avisos.js';
import { careNote, eur } from './ui-carrera.js';
import { careRow } from './ui-almacen.js';
import { fmt } from './ui.js';
import { resetsText } from './reinicios.js';
import { placeRow } from './ui-datos.js';
import { peopleRow, wirePeople } from './ui-pilotos.js';
import { strip, summary } from './ui-pasos.js';
import { tipsRow } from './ui-equipo.js';
import { wetNote } from './ui-hub.js'; import { previsionDe } from './consejos.js'; import { cambia } from './tiempo.js'; import { parteHtml } from './ui-tiempo.js';
const cap = s => s[0].toUpperCase() + s.slice(1), $ = s => document.querySelector(s), W = CR.WORLD, num = v => v.toFixed(1).replace('.', ',');
const table = (title, head, L) => `<table class="cuadro parrilla"><caption>${title}</caption><tr>${head.map(t => `<th>${t}</th>`).join('')}</tr>${L.map(([mine, ...r]) => `<tr${mine?.i ? ` data-p="${mine.i}"` : ''} class="${mine === true ? 'yo' : ''}">${r.map(t => `<td>${t}</td>`).join('')}</tr>`).join('')}</table>`;
/** Los seis u ocho que interesan de una tabla larga: la cabeza y los que tienes alrededor. */
const near = (L, k, n = 8) => L.length <= n ? L.map((e, i) => [e, i]) : k < n - 2 ? L.slice(0, n).map((e, i) => [e, i]) : [...L.slice(0, 3).map((e, i) => [e, i]), ...L.slice(k - 2, k + 3).map((e, i) => [e, k - 2 + i])].slice(0, n);
/** Qué se puede esperar del coche, en una frase. */
export function outlook(L, k) {
  const n = L.length, me = L[k], best = L[k ? 0 : 1], d = Math.abs(best.t - me.t); if (!k) return d > .8 ? 'Llevas el mejor coche con diferencia: lo normal es ganar.' : `Llevas el mejor coche, pero solo por ${num(d)} s por vuelta.`;
  const gap = `El más rápido te saca ${num(d)} s por vuelta.`; return n > 9 ? `Tu coche es el ${k + 1}.º de ${n}. ${gap}` : k < 3 && n > 3 ? `Tu coche es para luchar por el podio. ${gap}` : k < n - 2 ? `Coche de mitad de parrilla. ${gap}` : n < 3 ? `Su coche es mejor. ${gap}` : `Con este coche toca sufrir. ${gap}`;
}
export function previa(ui) {
  const o = ui.o, S = o.career, C = o.cfg.career, Q = S.race(), T = Q.T, tt = T.tt, one = T.rounds.length === 1, name = p => `${flag(p ? p.n : C.pilot.nat)}${p ? W.shortOf(p) : `${C.pilot.first[0]}. ${C.pilot.last}`}`, grid = T.q?.round === T.round ? T.q.L : null, L = CR.forecast(C, Q.field, Q.round), k = L.findIndex(e => !e.p), spot = grid ? grid.findIndex(e => !e.p) + 1 : tt ? 0 : CR.gridPlace(C, Q.field.filter(e => e.p), Q.field.find(e => !e.p).pr, Q.round, T.round, o.cfg.level, T.bestAt === T.round ? T.best : 0), mine = C.laps[Q.round.track], ty = S.tyres(C.model);
  const lap = p => p ? W.bestLap(C.world, p, Q.round.track) : mine, pts = !one && !tt && new Map(T.standings().map((e, i) => [T.pilots[e.slot] || 0, [i, e.points]])), key = e => pts ? pts.get(e.p)[0] : lap(e.p) || 1e9, F = tt ? CR.trialTable(tt).map(e => ({ p: e.p, sum: e.sum })) : [...Q.field].sort((a, b) => key(a) - key(b));
  const state = tt ? T.round ? table('Así va la fase', ['', 'Piloto', 'Suma'], near(F, F.findIndex(e => !e.p)).map(([e, i]) => [!e.p, `${i + 1}.º`, name(e.p), fmt(e.sum)])) : table('Sus mejores vueltas aquí', ['', 'Piloto', 'Mejor vuelta'], F.filter(e => e.p).map(e => [e.p, lap(e.p)]).sort((a, b) => a[1] - b[1]).slice(0, 8).map(([p, t], i) => [false, `${i + 1}.º`, name(p), fmt(t)]))
    : table(pts ? `Clasificación de ${T.cup.the}`.replace("de el ", "del ") : 'Sus mejores vueltas aquí', ['', 'Piloto', ...(pts ? ['Puntos'] : []), pts ? 'Mejor vuelta aquí' : 'Tiempo'], F.map((e, i) => [e.p || true, `${i + 1}.º`, name(e.p), ...(pts ? [pts.get(e.p)[1]] : []), lap(e.p) ? fmt(lap(e.p)) : 'Sin tiempo']));
  const odds = table('Previsión según los coches', ['', 'Coche', 'Potencia', 'Valoración'], near(L, k).map(([e, i]) => [!e.p, `${i + 1}.º`, e.p ? `${o.MODELS[e.m].name}<small>${W.shortOf(e.p)}</small>` : `${o.MODELS[e.m].name}<small>Tú</small>`, `${e.hp} CV`, `${e.pr} PR`])), goal = T.gp && CR.scouted(C, T.gp.ev.abs) && Math.min(...Q.field.filter(e => e.p).map(e => W.expectLap(Q.round, e.p, o.cfg.level, CR.arcadeIn(C)))), start = grid && table('Parrilla de salida', ['', 'Piloto', 'Tiempo'], grid.map((e, i) => [!e.p, `${i + 1}.º`, name(e.p), e.t ? i ? '+' + (e.t - grid[0].t).toFixed(3) : fmt(e.t) : 'Sin tiempo']));
  const crowd = F.map((e, i) => ({ p: e.p, n: i + 1, x: pts ? pts.get(e.p)[1] : tt ? '' : lap(e.p) ? fmt(lap(e.p)) : '' }));
  const fixUp = careRow(ui); // si el coche está mal, repararlo es lo primero de la lista
  const rows = [{ kind: 'html', html: () => `${careNote(C, false)}<p class="note">${outlook(L, k)}</p>${!tt && !T.cup.bet && T.resets ? `<p class="note">${resetsText(T)}</p>` : ''}${!tt && cambia(Q.round.weather) ? parteHtml(previsionDe(C, Q.round)) : ''}` },
    ...(fixUp.hot ? [fixUp] : []),
    { kind: 'link', tarea: true, text: 'Pruebas libres', sub: `Sin límite de vueltas y las veces que quieras. ${T.best && T.bestAt === T.round ? `Tu mejor vuelta de hoy: ${fmt(T.best)}` : 'No gastan el coche'}`, act: () => S.session('libre') },
    ...(tt ? [] : [{ kind: 'link', tarea: true, text: 'Clasificación', off: !!grid, dim: !!grid, sub: grid ? `Hecha: sales el ${spot}.º` : `Solo una vez: tres vueltas y cuenta la mejor. Si no la haces, cuentan tu coche y tu ritmo: sales el ${spot}.º`, act: () => S.session('clasif') }]),
    ...(fixUp.hot ? [] : [fixUp]),
    ...(ty.length > 1 ? [{ label: 'Neumáticos', kind: 'pick', slim: true, text: () => (q => (Q.round.weather === 'nieve' ? q.t !== 'Tire_Snow_Chains' : o.track(Q.round.track).rally) ? 'Tacos prestados' : CR.BOX.tyreText(q))(CR.BOX.mounted(C, C.model)), move: d => { S.turnTyre(d); } }] : []),
    { kind: 'link', tarea: true, torneo: true, text: ty.length > 1 ? 'Comprar neumáticos' : 'Cambiar de neumáticos', sub: cambia(Q.round.weather) && !tt ? 'De lluvia, cadenas para la nieve o un juego nuevo. Lo que lleves en el almacén lo puedes montar en boxes si cambia el tiempo' : 'Comprar un juego y elegir cuál sale montado', act: () => { ui.tyreFrom = 'c-previa'; ui.open('c-gomas'); } },
    ...(tt ? [] : [tipsRow(ui, { name: T.cup.name, rounds: [Q.round], list: Q.field.map(e => e.p).filter(Boolean), abs: C.week, back: 'c-previa', live: true })]), ...placeRow(ui, Q.round.track, 'c-previa'), ...(crowd.length > 1 ? [peopleRow(ui, crowd.length > 2 ? 'Fichas de los pilotos' : 'Ficha de tu rival', T.cup.name, crowd)] : []),
    { kind: 'go', text: tt ? 'Empezar la contrarreloj' : 'Empezar carrera', act: () => S.go() }];
  return { title: tt ? 'Antes de la contrarreloj' : 'Antes de la carrera', back: 'c-hub', pared: true, rows, ready: () => wirePeople(ui, $('#lienzo'), T.cup.name, crowd), wall: () => summary(T.cup.name, one ? W.placeOf(Q.round.track) : `Carrera ${T.round + 1} de ${T.rounds.length}`, ui.roundList([Q.round], tt ? 3 : T.cup.kind === 'elim' ? 'sin límite de' : 0) + strip([...(tt ? [] : [[grid ? 'Parrilla' : 'Sales el', `${spot}.º`]]), ...(goal ? [['Vuelta para ganar', fmt(goal)]] : []), ['Previsión', `${k + 1}.º de ${L.length}`], ['Tu potencia', `${L[k].hp} CV`], ['Tu valoración', `${L[k].pr} PR`], ['Tu mejor vuelta aquí', mine ? fmt(mine) : 'Sin tiempo'], ...(T.gp ? [['El año pasado sumaste', (y => y?.cls === T.gp.cls ? `${y.pts} puntos` : 'Nada')(W.yearAgo(C.pts, T.gp.ev.abs))]] : []), ...(T.stake ? [['Apuesta', eur(T.stake)]] : [])]), state, start || odds) };
}
/** El informe del próximo torneo, si se ha estudiado: quién es más rápido en cada carrera y qué vuelta hace falta. */
export function report(ui) {
  const o = ui.o, C = o.cfg.career, Q = o.career.scout(), sec = v => Math.abs(v).toFixed(2).replace('.', ',') + ' s', wins = new Map(); Q.rounds.forEach(r => wins.set(r.L[0].p, (wins.get(r.L[0].p) || 0) + 1)); const [top, n] = [...wins].sort((a, b) => b[1] - a[1])[0], quick = [...Q.rounds[0].L].sort((a, b) => W.startOf(b.p) - W.startOf(a.p))[0].p, crowd = [...new Map(Q.rounds.flatMap(r => r.L).map(e => [e.p.i, e.p])).values()], place = new Map(CR.standing(C).map(q => [q.p.i, q.pos])), L = crowd.map(p => ({ p, n: place.get(p.i), x: '' })).sort((a, b) => a.n - b.n);
  return { title: 'Informe del torneo', back: 'c-tareas', pared: true, rows: [{ kind: 'html', html: () => `<p class="note"><b>${W.nameOf(top)}</b> es la referencia: el más rápido en ${n === 3 ? 'las tres carreras' : n === 2 ? 'dos de las tres carreras' : 'una carrera'}. ${quick === top ? 'También es quien mejor sale.' : `Cuidado en las salidas con <b>${W.nameOf(quick)}</b>.`}</p><p class="note">Son sus vueltas rápidas normales: en un día malo irán más despacio, y con una avería, mucho más.</p>` }, peopleRow(ui, 'Fichas de los rivales', Q.ev.name, L), { kind: 'link', tarea: true, text: 'Ver el torneo', sub: 'Puntos, premios y circuitos', act: () => { ui.gp = Q.ev.abs; ui.gpFrom = 'c-informe'; ui.open('c-gp'); } }],
    ready: () => wirePeople(ui, $('#lienzo'), Q.ev.name, L), wall: () => summary(Q.ev.name, cap(CR.weekText(Q.ev.abs % CR.YEAR)), `<div class="informe">${Q.rounds.map((r, i) => `<section><h3>${i + 1}. ${o.track(r.q.track).name}<small>${cap(wetNote(r.q.weather))}</small></h3><p>Para ganar, baja de<b>${fmt(r.L[0].t)}</b></p><p class="tuyo">${r.car === null ? 'Aún no tienes coche' : Math.abs(r.car) < .05 ? 'Tu coche corre lo mismo que el suyo' : `Tu coche es ${sec(r.car)} por vuelta <b class="${r.car < 0 ? 'bien' : 'mal'}">${r.car < 0 ? 'más rápido' : 'más lento'}</b> que el suyo`}</p>${table('Los más rápidos aquí', ['', 'Piloto', 'Vuelta'], r.L.slice(0, 5).map((e, k) => [e.p, `${k + 1}.º`, `${flag(e.p.n)}${W.shortOf(e.p)}<small>${o.MODELS[e.p.m].name}</small>`, k ? '+' + (e.t - r.L[0].t).toFixed(2).replace('.', ',') : fmt(e.t)]))}</section>`).join('')}</div>`) };
}
/** Tabla al acabar la clasificación. */
export function gridSheet(ui, T, best) {
  const s = T.ses, L = [...s.rivals.map(e => ({ p: e.p, t: e.times[0] })), { p: 0, t: best }].sort((a, b) => a.t - b.t), k = L.findIndex(e => !e.p) + 1, C = ui.o.cfg.career; $('#rtitle').textContent = k === 1 ? '¡Pole!' : `Sales el ${k}.º`; $('#r-rec').innerHTML = 'La clasificación ya está hecha: esta es la parrilla.'; $('#r-rec').classList.remove('nuevo');
  $('#rtab').innerHTML = '<tr class="h"><td></td><td>Piloto</td><td>Coche</td><td>Mejor vuelta</td><td>Diferencia</td></tr>' + L.map((e, i) => `<tr class="${e.p ? '' : 'me'}"><td>${i + 1}</td><td>${flag(e.p ? e.p.n : C.pilot.nat)}${e.p ? W.nameOf(e.p) : `${C.pilot.first} ${C.pilot.last}`}</td><td>${ui.o.MODELS[e.p ? e.p.m : C.model].name}</td><td>${fmt(e.t)}</td><td>${i ? '+' + (e.t - L[0].t).toFixed(3) : ''}</td></tr>`).join('');
}
/** Aviso al dejar la carrera desde este menú. */
export function quit(ui, T, stay, yes, no, cup) {
  if (cup) {
    const n = cup.left - (cup.now && !T.tt ? 1 : 0), rest = T.tt ? `en ${n === 1 ? 'el circuito que te falta' : `los ${n} circuitos que te faltan`} se te apunta el peor tiempo` : n ? `en ${n === 1 ? 'la carrera que te falta' : `las ${n} carreras que te faltan`} sumas 0 puntos` : '';
    return ask(ui, { title: 'Estás abandonando el torneo', text: `Si sales, lo pierdes: ${[cup.now && !T.tt ? 'esta carrera cuenta como abandono' : '', rest].filter(Boolean).join(' y ')}. Lo que ya has corrido cuenta, y ahora verás el resultado final.`, stay, leave: 'Abandonar y ver el resultado', yes, no });
  }
  ask(ui, { title: 'Estás abandonando la carrera', text: `${T.cup?.bet ? `Pierdes los ${eur(T.stake)} de la apuesta.` : T.rounds.length > 1 ? 'Dejas la prueba entera: ya no sumas nada más en ella.' : 'Te quedas sin premio.'} Las acciones de la semana ya están gastadas y no podrás repetirla.`, stay, leave: 'Abandonar y volver a la oficina', yes, no });
}
