// Fotos y tiempos de los coches en los menús: pegatinas con y sin coche, clasificación y fichas. node tools/ver-menus.mjs carpeta [ancho alto]
import { mkdirSync } from 'node:fs'; import { open } from './play.mjs';
const D = process.argv[2] || '/tmp/menus', { b, p } = await open(+process.argv[3] || 1280, +process.argv[4] || 720), E = (f, a) => p.evaluate(f, a); mkdirSync(D, { recursive: true });
const solo = process.argv[5] || ''; /* solo estas fotos: «2,4» */
/** Deja que lleguen el coche y las fotos de las tarjetas, y dispara. */
const shot = async (n, k = 8) => { if (solo && !solo.split(',').includes(n[0])) return; for (let i = 0; i < k; i++) { await E(() => { const g = __game; g.S.stills = 0; g.show().step(g.shoot); }); await p.waitForTimeout(250); } await E(() => { __game.S.still = ''; for (let i = 0; i < 4; i++) __game.frame(1, i < 3 ? 1.2 : 0); }); await p.screenshot({ path: `${D}/${n}.jpg`, type: 'jpeg', quality: 88, timeout: 90000 }); };
/** Milisegundos que el juego se queda parado al abrir una página. */
const mide = (n, f, a) => E(([n, s, a]) => { const t = performance.now(); new Function('g', 'u', 'a', s)(__game, __game.ui(), a); document.body.offsetHeight; return `${n}: ${Math.round(performance.now() - t)} ms`; }, [n, f, a]).then(t => console.log(t));
await E(() => { const g = __game, u = g.ui(); u.o.career.enter(true); u.o.career.sign({ first: 'Leo', last: 'Gil', nat: 'es', age: 20, num: 27, from: 'ahorros', drive: 'real' }); const C = g.cfg().career; C.tuto.on = false; C.fame = 30; C.deals = [['Bujías Chispa', 'techo'], ['Agua del Valle', 'costado']].map(([name, zone], i) => ({ name, weeks: 9, of: 16, pay: 200, win: 100, bonus: 900, goal: { k: 'puntos', n: 20 }, at: 1, sat: 60, owe: 0, zone })); });
await mide('pegatinas sin coche', "u.open('c-pegas')"); await shot('1-pegas-sin-coche');
await E(() => { const u = __game.ui(), C = __game.cfg().career; C.money = 90000; u.view = 'mirabelle'; u.o.career.buy('mirabelle'); u.open('c-hub'); }); await shot('0-hub', 2);
await mide('pegatinas', "u.open('c-pegas')"); await shot('2-pegas'); await mide('cambiar de sitio', "u.row = u.def.rows.findIndex(r => r.zone); u.def.rows[u.row].move(1); u.draw()"); await shot('3-pegas-sitio');
await mide('clasificación', "u.row = 0; u.open('c-ranking')"); await mide('bajar una fila', "u.nav({ down: 1 })"); await mide('otra', "u.nav({ down: 1 })"); await mide('otra categoría', "u.nav({ next: 1 })"); await mide('volver', "u.nav({ prev: 1 })");
await mide('piloto', "u.row = u.def.rows.findIndex(r => r.kind === 'puesto' && r.esc && r.i) + 6; u.draw()"); await p.waitForTimeout(1500); await shot('4-clasificacion', 10);
await mide('ficha', "u.def.rows[u.row].act()"); await shot('5-ficha', 14);
await mide('segunda mano', "u.open('c-segunda')"); await shot('6-segunda-mano', 14); await mide('concesionario', "u.open('c-marcas')"); await shot('7-concesionario', 14);
await b.close();
