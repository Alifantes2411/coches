// Lo que rodea al comienzo del modo carrera: elegir la dificultad y si se podrá cambiar, encender el tutorial, los rótulos del acto de la firma, la explicación de cada panel, su bolita amarilla y la página para releerlo todo. Las reglas del tutorial están en tutorial.js y el acto en 3D, en firma.js.
import * as TUTO from './tutorial.js';
import { LEVELS } from './race.js';
import { nationName } from './drivers.js';
import { icon } from './iconos.js';
import { lay } from './ui-avisos.js';
import { wornBy } from './ui-vestir.js';
const $ = s => document.querySelector(s), LOOK = { easy: ['costa', 'Rivales más lentos, para aprender sin agobios.', 'Premios −10 %'], normal: ['autodromo', 'Rivales a su ritmo de siempre: hay que correr bien.', 'Premios normales'], hard: ['sierra', 'Los mismos rivales, al límite del agarre.', 'Premios +10 %'], elite: ['puerto', 'Lo más difícil del juego: mucho más rápidos, agresivos y con mejores coches.', 'Premios +20 %'] };
const levelName = k => LEVELS.find(l => l[0] === k)[1], pie = (b, s, e = '') => `<span class="pie"><b>${b}</b><small>${s}</small>${e ? `<em>${e}</em>` : ''}</span>`;
/** Los tres últimos pasos al crear el piloto. `W`: el borrador; `start`: firma y entra. */
export function startSteps(ui, W, start) {
  const page = (title, back, facts, tip, at, rows, cols) => ({ title, back, hub: true, clase: 'galeria sola duracion empezar', cols, filas: 1, facts, tip, start: at, rows: rows.map(([track, html, act]) => ({ kind: 'baldosa', P: { track }, tag: '', html, act })) });
  return {
    'c-dificultad': page('¿Con qué dificultad empiezas?', 'c-reinicios', [['Los rivales', 'y lo que se cobra']], 'Cuanto más difícil, más dinero dan los premios. En el siguiente paso decides si luego se podrá cambiar.', Math.max(0, LEVELS.findIndex(l => l[0] === (W.level || 'normal'))), LEVELS.map(([k, n]) => [LOOK[k][0], pie(n, LOOK[k][1], LOOK[k][2]), () => { W.level = k; ui.open('c-candado'); }]), 4),
    'c-candado': page('¿Podrás cambiar la dificultad?', 'c-dificultad', [['Has elegido', levelName(W.level || 'normal').toLowerCase()]], 'Esto se decide ahora y ya no se puede tocar en toda la partida.', W.fix ? 1 : 0, [['costa', pie('Sí, cuando quiera', 'Se cambia antes de cada carrera o en Opciones.'), () => { W.fix = false; ui.open('c-tutorial'); }], ['puerto', pie('No, se queda fija', `Toda la partida en ${levelName(W.level || 'normal').toLowerCase()}, pase lo que pase.`), () => { W.fix = true; ui.open('c-tutorial'); }]], 2),
    'c-tutorial': page('¿Quieres el tutorial?', 'c-candado', [['El modo carrera', 'explicado paso a paso']], 'Se puede encender y apagar cuando quieras, en Opciones, Juego.', W.tuto === false ? 1 : 0, [['autodromo', pie('Sí, explícamelo todo', 'La primera vez que entres en cada panel verás para qué sirve. Una bolita amarilla marca los que te faltan.'), () => { W.tuto = true; start(); }], ['sierra', pie('No, ya sé jugar', 'Sin explicaciones ni bolitas.'), () => { W.tuto = false; start(); }]], 2),
  };
}
/** La fila de la dificultad: si se dejó fija, solo lo cuenta. */
export const levelRow = (C, row, level) => C.pilot && C.fix ? { kind: 'html', html: () => `<p class="note">Dificultad: <b>${levelName(level)}</b>. La dejaste fija al empezar la partida.</p>` } : row;
/** El tutorial en Opciones, dentro de una partida. */
export const tutoRows = ui => { const C = ui.o.cfg.career, S = ui.o.career, put = v => { TUTO.setTuto(C, v); S.keep(); }; if (!C.pilot) return []; const [n, all] = TUTO.progress(C); return [{ label: 'Tutorial', kind: 'pick', text: () => C.tuto.on ? 'Sí' : 'No', extra: () => `<p class="note">Explica cada panel la primera vez que entras y marca con una bolita amarilla los que te faltan. Has visto ${n} de ${all}.</p>`, move: () => put(!C.tuto.on) }, ...(n ? [{ kind: 'link', text: 'Empezar el tutorial de cero', sub: 'Vuelve a explicarte todos los paneles', act: () => { put('otra'); ui.o.ping(true); ui.draw(); } }] : [])]; };
/** La bolita amarilla de lo que no se ha visitado. `k`: una página, un tema o varios. */
export const dot = (C, k) => [k].flat().some(q => q && TUTO.unseen(C, q)) ? '<i class="punto" title="Aún no lo has visitado"></i>' : '';
/** Se mira en cada fotograma: si se acaba de entrar en un panel sin visitar, sale su explicación. Devuelve si la ha sacado. */
export function tutor(ui) {
  const o = ui.o, C = o.cfg.career; if (!C?.tuto?.on || !o.career.on() || ui.over || ui.modal || ui.tec.open) return false; const s = ui.screen, k = s === 'menu' ? TUTO.topicOf(ui.page, ui.def?.tab) : s === 'mapa' || s === 'workshop' ? s : ''; if (!k || !TUTO.see(C, k)) return false; o.career.keep(); explain(ui, k); return true;
}
/** Explica algo que no es un panel, como el teléfono, justo antes de que salga por primera vez. `then`: lo que venía después. */
export const introduce = (ui, k, then) => { const C = ui.o.cfg.career; if (!TUTO.see(C, k)) return false; ui.o.career.keep(); explain(ui, k, then); return true; };
/** Lo que dice un tema. Sale igual en la tarjeta de la primera vez y en «Cómo se juega». */
const leaf = (k, id = '') => { const [title, text, points, tip] = TUTO.TOPICS[k]; return `<h2${id}>${title}</h2><p>${text}</p><ul>${points.map(([i, b, x]) => `<li>${icon(i)}<span><b>${b}</b>${x}</span></li>`).join('')}</ul>${tip ? `<p class="truco">${tip}</p>` : ''}`; };
/** «Cómo se juega»: todo el tutorial por apartados, para releerlo cuando haga falta. Se abre desde Opciones y desde la pausa. */
export function manualPage(ui) {
  const G = TUTO.GROUPS, now = ui.manual || (ui.over || !ui.o.career.on() ? 'pista' : ''), i = Math.max(0, G.findIndex(g => g[0] === now)), L = G[i][2], read = k => `<div class="explica leer"><div>${leaf(k)}</div></div>`;
  return { title: 'Cómo se juega', back: ui.over ? 'options' : 'o-juego', pared: true, start: 1, wall: () => read(ui.def?.rows[ui.row]?.tema || L[0]), rows: [{ label: 'Apartado', kind: 'pick', lr: true, text: () => G[i][1], move: d => { ui.manual = G[(i + d + G.length) % G.length][0]; if (ui.row) ui.row = 1; } },
    ...L.map(k => ({ kind: 'link', tarea: true, tema: k, text: TUTO.TOPICS[k][0], sub: '', focus: () => { $('#lienzo').innerHTML = read(k); }, act: () => ui.o.ping(false) }))] };
}
/** Antes de salir a la pista: lo que falte por explicar y venga a cuento, y luego `go`. `q`: {agua, larga, sola}, como en tutorial.js. */
export const toTrack = (ui, q, go) => { const k = TUTO.trackTopic(ui.o.cfg.career, q); if (!k || !introduce(ui, k, go)) go(); };
function explain(ui, k, then) {
  const C = ui.o.cfg.career, [n, all] = TUTO.progress(C); let on = 0; const close = i => { m.close(); if (i) { TUTO.setTuto(C, false); ui.o.career.keep(); } ui.o.ping(!!i); if (ui.screen === 'menu') ui.draw(); then?.(); }, mark = () => B.forEach((b, i) => b.classList.toggle('on', i === on));
  const m = lay(ui, 'explica', `<div role="dialog" aria-labelledby="x-t"><header><i class="punto"></i>Tutorial<small>${n} de ${all}</small></header>${leaf(k, ' id="x-t"')}<div class="acts"><button>Entendido</button><button>Apagar el tutorial</button></div></div>`, ev => { if (ev.left || ev.right || ev.up || ev.down) { on = 1 - on; mark(); ui.o.ping(false); } else if (ev.ok) close(on); else if (ev.back || ev.pause) close(0); }), B = [...document.querySelectorAll('#capa button')];
  B.forEach((b, i) => { b.onclick = () => close(i); b.onpointerenter = () => { on = i; mark(); }; }); mark();
}
/** El acto de la firma: rótulos por encima de la escena y, al final, la bienvenida. `then`: qué se abre después. */
export function signing(ui, then) {
  const o = ui.o, C = o.cfg.career, p = C.pilot, garb = wornBy(p), she = garb.sex === 'm', cat = o.catName(), show = o.signing({ first: p.first, last: p.last, name: `${p.first} ${p.last}`, nation: nationName(p.nat), age: p.age, cat, level: levelName(o.cfg.level) }, garb); document.body.classList.add('firmando'); let shot = -1, done = false;
  const say = (a, b) => { const e = $('#capa .rotulo'); e.innerHTML = `<small>${a}</small><b>${b}</b>`; e.classList.remove('sale'); void e.offsetWidth; e.classList.add('sale'); }, flash = () => { const e = $('#capa .flash'); e.classList.remove('salta'); void e.offsetWidth; e.classList.add('salta'); o.shutter(); };
  const end = () => { done = true; $('#capa .rotulo').classList.add('off'); $('#capa .salta-t').classList.add('off'); $('#capa .bienvenida').classList.remove('off'); }, leave = () => { m.close(); o.signing(null); document.body.classList.remove('firmando'); o.ping(true); then(); };
  const m = lay(ui, 'firma', `<div class="flash"></div><div class="rotulo"></div><button class="salta-t"><kbd>${ui.pd ? '✕' : 'Intro'}</kbd>Saltar</button><div class="bienvenida off"><small>Licencia de promoción firmada</small><h2>${she ? 'Bienvenida' : 'Bienvenido'} a las categorías oficiales</h2><p>${p.first} ${p.last}, desde hoy corres en <b>${cat}</b>. Tienes ${o.money()} para tu primer coche y 24 torneos por delante. Tres escuderías te esperan con un contrato.</p><button class="on">Ver las tres ofertas</button></div>`, ev => { if (ev.ok || ev.back || ev.pause) go(); }), close = m.close; m.close = () => { close(); o.signing(null); document.body.classList.remove('firmando'); }; /* por si se cierra desde otro sitio */
  const go = () => { if (done) return leave(); show.skip(); }; $('#capa .salta-t').onclick = go; $('#capa .bienvenida button').onclick = leave; let next = 0;
  show.each = () => { const i = show.shot; if (i !== shot) { shot = i; [() => say('Oficina de licencias', `${p.first} ${p.last}, ${cat}`), () => say('El contrato', 'Licencia de promoción'), () => { $('#capa .rotulo').classList.remove('sale'); flash(); }, () => { say('Ya es oficial', 'Piloto con licencia'); flash(); next = show.t + .7; }][i](); } if (i === 3 && next && show.t > next && !done) { flash(); next += .55 + (Math.floor(show.t * 7) % 3) * .22; } if (show.t > show.end - 2.2 && !done) end(); };
}
