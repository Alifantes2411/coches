// Preparar una carrera por pasos: qué se corre, con qué coche, cómo y, al final, un resumen con todos los datos antes de salir. Lo usan todas las carreras, dentro y fuera del modo carrera.
const $ = s => document.querySelector(s), REST = ['Coche', 'Ajustes', 'Resumen'], flow = (first, one, base, end) => ({ pages: [first, base + '-coche', base + '-ajustes', end], names: [one, ...REST] }), solo = p => ({ pages: [p, p + '-coche', p + '-fin'], names: ['Circuito', 'Coche', 'Resumen'] });
const FLOWS = [flow('pistas', 'Circuito', 'race', 'race'), flow('torneos', 'Torneo', 'trophy', 'trophy'), flow('c-gp', 'Torneo', 'c-gp', 'c-gp-fin'), flow('c-copa', 'Carrera', 'c-copa', 'c-copa-fin'), solo('crono'), solo('c-crono')];
export const flowOf = page => FLOWS.find(f => f.pages.includes(page));
/** Página anterior y siguiente dentro de su recorrido. */
export const before = page => { const f = flowOf(page); return f?.pages[f.pages.indexOf(page) - 1]; }, after = page => { const f = flowOf(page); return f?.pages[f.pages.indexOf(page) + 1]; };
/** Botón para pasar al paso siguiente: dice cuál es. */
export const onward = (ui, page) => { const f = flowOf(page), i = f.pages.indexOf(page) + 1; return { kind: 'go', text: `Siguiente: ${f.names[i].toLowerCase()}`, act: () => ui.open(f.pages[i]) }; };
/** Barra de pasos bajo el título. Los que ya se han hecho se pueden pulsar para volver. */
export function steps(ui) {
  const e = $('#pasos'), f = ui.def.steps === false ? null : flowOf(ui.page); e.classList.toggle('off', !f); if (!f) return; const now = f.pages.indexOf(ui.page);
  e.innerHTML = f.names.map((n, i) => `<li class="${i === now ? 'ya aqui' : i < now ? 'ya' : ''}"><button${i < now ? '' : ' disabled'}${i === now ? ' aria-current="step"' : ''}><i>${i < now ? '✓' : i + 1}</i>${n}</button></li>`).join(''); [...e.querySelectorAll('button')].forEach((b, i) => { if (i < now) b.onclick = () => ui.open(f.pages[i]); });
}
/** Lo elegido en cada paso, en la página final: al pulsarlo se vuelve a él. `L`: [página, texto, detalle]. */
export const chosen = (ui, L) => L.map(([page, text, sub]) => ({ kind: 'link', tarea: true, text, sub, act: () => ui.open(page) }));
/** Tabla de dos columnas para el resumen. */
export const facts = (title, L) => `<table class="cuadro"><caption>${title}</caption>${L.filter(Boolean).map(([a, b]) => `<tr><td>${a}</td><td><b>${b}</b></td></tr>`).join('')}</table>`;
/** Los datos del coche en una tira, para verlos de un vistazo. */
export const strip = L => `<dl class="cifras">${L.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
/** Lienzo del resumen: título, circuitos y las tablas que toquen. */
export const summary = (title, sub, body, ...T) => `<div class="resumen"><header><h2>${title}</h2><span>${sub}</span></header>${body}<div class="dos">${T.join('')}</div></div>`;
