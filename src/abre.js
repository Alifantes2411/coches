// Aviso de que el juego está abriendo algo que tarda: tapa la pantalla al momento y se va cuando los menús vuelven a moverse con soltura.
const $ = s => document.querySelector(s), pinta = () => new Promise(r => { requestAnimationFrame(r); setTimeout(r, 120); }); // sin ventana a la vista no hay fotogramas: el reloj sigue
const TEST = location.hash.includes('test');
/** Enseña el aviso, hace `fn` y espera a que no quede nada cargando. Mientras tanto no se puede pulsar nada (`ui.abriendo`). En las pruebas se hace del tirón, salvo con `ui.avisa`. */
export async function abre(ui, titulo, texto, fn) {
  if (ui.abriendo) return; if (TEST && !ui.avisa) return fn(); const e = $('#abre'), t0 = performance.now(); ui.abriendo = true;
  try {
    e.querySelector('b').textContent = titulo; e.querySelector('span').textContent = texto; e.className = 'on'; await pinta(); await pinta(); fn(); // dos fotogramas, para que se vea antes de que el juego se pare a trabajar
    let bien = 0, last = performance.now(); while (bien < 6 && last - t0 < 12000) { await pinta(); const t = performance.now(); bien = t - last < 70 && !$('#trae').className ? bien + 1 : 0; last = t; }
  } finally { e.className = ''; ui.abriendo = false; }
}
