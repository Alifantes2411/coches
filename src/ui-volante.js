// Volante y pedales: su página en Opciones, la ventana que los ajusta paso a paso y el aviso al enchufar uno nuevo o si se suelta el cable en carrera. Leerlos y guardarlos está en volante.js.
import { ask, lay } from './ui-avisos.js';
import { Ajuste, BOTONES, EJES, FABRICA, FINOS, dice, nombreDe } from './volante.js';
const $ = s => document.querySelector(s), PAGINA = 'o-volante', pct = v => Math.round(v * 100) + ' %';
const conectados = V => V.L.filter(o => o.p.mapping !== 'standard' || V.suyo(o.p)).map(o => nombreDe(o.p.id));
/** Una línea para la lista de «Mando y teclas». */
export function volanteDice(ui) { const V = ui.o.volante, P = V.P; if (!P) return V.nuevo ? `${nombreDe(V.nuevo.id)}: falta ajustarlo` : 'Conéctalos por USB y ajústalos aquí'; return !P.on ? 'Ajustado, pero apagado' : V.busca(P.s.dir) ? `Listo: ${nombreDe(P.s.dir.d)}` : 'Ajustado. Ahora no está conectado'; }
const barra = (k, n, medio) => `<div class="eje-v${medio ? ' medio' : ''}"><span>${n}</span><i><b id="v-${k}"></b></i></div>`, BARRAS = barra('dir', 'Volante', true) + barra('gas', 'Acelerador') + barra('freno', 'Freno');
function pinta(st, gas, freno) { const d = $('#v-dir'); if (!d) return; d.style.left = 50 + Math.min(0, st) * 50 + '%'; d.style.width = Math.abs(st) * 50 + '%'; $('#v-gas').style.width = gas * 100 + '%'; $('#v-freno').style.width = freno * 100 + '%'; }
/** Las filas de la página. */
export function volanteRows(ui) {
  const o = ui.o, V = o.volante, P = V.P, C = conectados(V), pon = x => { o.setVolante({ ...V.P, ...x }); }, fino = ([k, n, a, b, paso, , nota]) => ({ label: n, kind: 'pick', text: () => pct(V.P[k]), extra: () => `<p class="note">${nota}</p>`, move: d => pon({ [k]: Math.round(Math.min(b, Math.max(a, V.P[k] + d * paso)) * 100) / 100 }) });
  const estado = C.length ? `Conectado: <b>${[...new Set(C)].join(', ')}</b>.` : 'No se ve ningún volante. Conéctalo por USB, espera a que Windows lo reconozca y pulsa uno de sus botones.';
  return [{ kind: 'html', html: () => `<p class="note">${estado}${P ? '' : ' Vale cualquier volante, con sus pedales o con pedales, palanca o freno de mano aparte.'}</p>${P ? `<div class="ejes-v">${BARRAS}</div>` : ''}` },
    { kind: 'link', text: P ? 'Volver a ajustarlo todo' : 'Ajustar el volante y los pedales', sub: 'Se gira, se pisa y se pulsa lo que va pidiendo. Es un minuto', act: () => ajusta(ui) },
    ...(P ? [{ label: 'Usar el volante', kind: 'pick', text: () => V.P.on ? 'Sí' : 'No', extra: () => '<p class="note">El mando y el teclado siguen funcionando a la vez.</p>', move: () => pon({ on: !V.P.on }) }, ...FINOS.map(fino),
      ...[...EJES, ...BOTONES].map(([k, n]) => ({ kind: 'link', text: n, sub: k === 'dir' ? 'Volver a medir el giro' : k === 'gas' || k === 'freno' ? 'Volver a medir el pedal' : dice(P.s[k]), act: () => ajusta(ui, k) })), { kind: 'go', plain: true, text: 'Dejar los ajustes finos como venían', act: () => { pon(FABRICA); ui.draw(); } }] : []),
    { kind: 'html', html: () => '<p class="note">El cambio de marchas es automático. El volante no empuja ni tiembla en las manos: el navegador no deja mover sus motores. Si va demasiado suelto, ponle fuerza de centrado en el programa del fabricante.</p>' }];
}
/** La ventana de ajuste, entera o para una sola cosa. Se salta con Intro y se sale con Escape; con el volante solo se responde a lo que pide. */
export function ajusta(ui, que = null) {
  const V = ui.o.volante, A = new Ajuste(V, que); let i = -2, nota = '';
  const m = lay(ui, 'pregunta ajuste-v', `<div role="dialog" aria-labelledby="q-t" aria-describedby="q-x"><small id="v-n"></small><h2 id="q-t"></h2><p id="q-x" aria-live="polite"></p><div class="avance-v"><i id="v-k"></i></div><p class="note" id="v-nota" aria-live="polite"></p><div class="acts"><button id="v-salta"><kbd>Intro</kbd>Saltar</button><button id="v-fin">Terminar aquí</button><button id="v-no"><kbd>Esc</kbd>Cancelar</button></div></div>`, ev => { if (ev.back || ev.pause) fuera(); else if (ev.ok) salta(); });
  const cierra = m.close; m.close = () => { V.ajustando = false; cierra(); }; // si algo cierra la ventana desde fuera, el volante vuelve a leerse
  const fuera = () => { m.close(); ui.o.ping(false); }, salta = () => { if (A.saltable) { A.salta(); ui.o.ping(false); m.tick(0); } }, guarda = () => { const P = A.perfil; m.close(); if (P) { ui.o.setVolante(P); ui.o.ping(true); } if (ui.page === PAGINA) ui.draw(); };
  $('#v-salta').onclick = salta; $('#v-fin').onclick = () => { if (A.vale) guarda(); }; $('#v-no').onclick = fuera;
  m.tick = dt => {
    if (!A.fin) { V.ajustando = true; A.tick(dt); } if (A.fin) return guarda();
    if (i !== A.i) { if (i >= 0) ui.o.ping(true); i = A.i; const [t, x] = A.texto; $('#v-n').textContent = A.L.length > 1 ? `Paso ${i + 1} de ${A.L.length}` : ''; $('#q-t').textContent = t; $('#q-x').textContent = x; $('#v-salta').classList.toggle('off', !A.saltable); $('#v-fin').classList.toggle('off', !!que || !A.vale); nota = null; }
    $('#v-k').style.width = A.k * 100 + '%'; const n = A.nota || (V.L.length ? '' : 'No se ve ningún volante. Conéctalo por USB y pulsa uno de sus botones.'); if (n !== nota) $('#v-nota').textContent = nota = n;
  }; m.tick(0);
}
let firma = '', avisado = '';
/** Cada fotograma: la ventana abierta, las barras de la página y los avisos. */
export function volanteTick(ui, mode, dt) {
  const V = ui.o.volante; if (ui.modal?.tick) return ui.modal.tick(dt);
  if (V.cayo) { if (mode === 'race') return; V.cayo = false; if (mode === 'pause' && !ui.modal) ask(ui, { title: 'Se ha soltado el volante', text: 'El juego ha dejado de ver el volante o los pedales. Revisa el cable USB. Al volver a conectarlos funcionan solos.', stay: 'De acuerdo', leave: 'Ver el volante', yes: () => { ui.aside('options'); ui.open(PAGINA); } }); }
  if (mode !== 'menu' && mode !== 'pause' || ui.modal) return; const n = V.nuevo;
  if (n && !V.P && mode === 'menu' && ui.page === 'home' && ui.screen === 'menu' && avisado !== n.id) { avisado = n.id; return ask(ui, { title: 'Has conectado un volante', text: `${nombreDe(n.id)}. Para usarlo hay que ajustarlo una vez: girar, pisar los pedales y pulsar los botones que quieras.`, stay: 'Ahora no', leave: 'Ajustarlo', on: 1, yes: () => { ui.open(PAGINA); ajusta(ui); } }); }
  if (ui.page !== PAGINA) return; const f = conectados(V).join() + '|' + !!V.P?.on; if (f !== firma) { firma = f; ui.draw(); } if (V.P) pinta(V.P.on ? V.gira() : 0, V.P.on ? V.val(V.P.s.gas) : 0, V.P.on ? Math.min(1, V.val(V.P.s.freno) * V.P.pie) : 0);
}
