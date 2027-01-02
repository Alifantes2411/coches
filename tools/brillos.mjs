// Brillos de los coches y espera al entrar en el modo carrera, en un navegador: que el reflejo en vivo no tenga puntos sin valor ni destellos en ningún sitio, que el suavizado siga a toda la parrilla y que al pulsar Carrera se vea que está cargando: node tools/brillos.mjs [circuitos]
import { createRequire } from 'module'; import { resolve } from 'path'; const { chromium } = createRequire(import.meta.url)('/opt/node-tools/node_modules/playwright');
const ids = (process.argv[2] || 'zaragoza,urbcasablanca,urbsidney,urbviena,urbbarcelona,urblondres,autodromo').split(','); let mal = 0; const ok = (t, v, d = '') => { if (!v) mal++; console.log(v ? '  ok  ' : ' FALLO', t, d); };
const b = await chromium.launch({}), p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => ok('sin errores', false, e.stack.slice(0, 300)));
await p.goto('file:///' + resolve(process.env.HTML || 'dist/coches.html').replaceAll('\\', '/') + '#test'); await p.waitForFunction("document.querySelector('#load').classList.contains('off')", null, { timeout: 120000, polling: 100 });
// aviso de carga: con partidas guardadas y sin ellas
const avisos = await p.evaluate(async () => {
  const u = __game.ui(), c = u.o.career, R = [], e = document.querySelector('#abre'), zz = ms => new Promise(r => setTimeout(r, ms)), pulsa = t => [...document.querySelectorAll('#menu .baldosa, #menu button, #menu .row')].find(x => x.textContent.includes(t)).click();
  const paso = async (n, t, page) => { pulsa(t); const ya = e.className === 'on' && getComputedStyle(e).visibility === 'visible', antes = u.page; u.nav({ back: true }); const quieto = u.page === antes; const t0 = performance.now(); while (u.abriendo && performance.now() - t0 < 15000) await zz(20); R.push([n, ya && quieto && !u.abriendo && e.className === '' && u.page === page, `${ya} ${quieto} ${u.page}, ${Math.round(performance.now() - t0)} ms`]); };
  u.avisa = true; u.show('menu', 'home'); await zz(300); await paso('aviso al crear la primera partida', 'Modo carrera', 'c-piloto');
  c.sign({ first: 'Ana', last: 'Gil', nat: 'es', age: 20, num: 20, from: 'taller' }); c.enter(false); u.show('menu', 'home'); await zz(300); await paso('aviso al buscar las partidas', 'Modo carrera', 'partidas'); await zz(300); await paso('aviso al abrir una partida', 'Partida 1', 'c-hub');
  c.enter(false); u.show('menu', 'home'); u.avisa = false; return R;
}); for (const [t, v, d] of avisos) ok(t, v, d);
// reflejo en vivo, que solo existe en Ultra
await p.evaluate(() => { window.requestAnimationFrame = f => 1; __game.tier('ultra'); });
for (const id of ids) {
  const [malos, max] = await p.evaluate(async id => {
    const g = __game; await g.setWorld(id, 'despejado'); g.S.mode = 'menu'; const u = g.ui(); if (u.page !== 'garage') u.open('garage'); for (let i = 0; i < 8; i++) { g.S.still = ''; g.frame(1, 1 / 60); await new Promise(r => setTimeout(r, 15)); }
    const r = g.renderer(), gl = r.getContext(), R = g.live().rt, t = r.properties.get(R.texture).__webglTexture, fb = gl.createFramebuffer(), was = gl.getParameter(gl.FRAMEBUFFER_BINDING); let bad = 0, max = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    for (let m = 0; R.width >> m; m++) for (let f = 0; f < 6; f++) { const n = R.width >> m, d = new Float32Array(n * n * 4); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, t, m); gl.readPixels(0, 0, n, n, gl.RGBA, gl.FLOAT, d); for (let i = 0; i < d.length; i++) if (i % 4 < 3) { if (!(d[i] >= 0 && d[i] < 6e4)) bad++; else if (d[i] > max) max = d[i]; } }
    gl.bindFramebuffer(gl.FRAMEBUFFER, was); gl.deleteFramebuffer(fb); return [bad, max];
  }, id); ok('reflejo limpio en ' + id, !malos && max > .05 && max < 14.5, `${malos} puntos sin valor, máximo ${max.toFixed(1)}`);
}
// el suavizado de la imagen sigue el movimiento de todos los coches: a los que no sigue se les ve borrosos de lejos
const par = await p.evaluate(async () => { const g = __game; g.tier('alto'); await g.start('autodromo', 'despejado'); g.frame(30, 1 / 30); return [g.S.race.cars.length, g.comp().movers.length, g.comp().nMov]; }); ok('el suavizado sigue a toda la parrilla', par[2] >= par[0], par.join(', '));
console.log(mal ? `${mal} FALLOS` : 'TODO OK'); await b.close(); process.exit(mal ? 1 : 0);
