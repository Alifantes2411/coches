// Cuánto se espera de verdad: abrir el juego, entrar en una carrera y repetir en otro circuito, con el juego normal (no el de pruebas, que comprueba cada sombreador y tarda más).
// node tools/cargas.mjs [circuitos]     HTML=/otro/dist/coches.html para medir otra versión
import { open } from './play.mjs'; const [, , ids = 'autodromo,highlands'] = process.argv; const { b, p } = await open(1280, 720, '#mide');
for (const id of ids.split(',')) console.log(id, 'carrera lista en', await p.evaluate(async id => { const a = performance.now(); await __game.start(id, 'despejado'); return Math.round(performance.now() - a); }, id), 'ms'); await b.close(); process.exit(0);
