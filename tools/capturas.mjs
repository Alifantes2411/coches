// Capturas para el repositorio: node tools/capturas.mjs <carpeta> menus | pista | taller | golpe <circuito> <coche> | garaje <coche> [<coche>…]
import { open } from './play.mjs'; const [, , out, kind, ...ids] = process.argv, { b, p } = await open(1280, 720, '#test', 1.5);
const shot = n => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 86, timeout: 120000 }), E = (f, a) => p.evaluate(f, a), page = q => E(q => { __game.ui().open(q); __game.S.orbit = .62; __game.frame(1, 0); __game.frame(1, 0); }, q);
// avanza sin pintar y pinta solo el último fotograma
await E(() => { window.skip = n => { const C = __game.comp(), r = C.render; C.render = () => { }; __game.frame(n); C.render = r; __game.frame(1); }; window.click = t => [...document.querySelectorAll('button')].filter(q => q.offsetParent).find(q => q.textContent.includes(t)).click(); 
  const btn = Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })), pad = { id: 'DualSense', connected: true, mapping: 'standard', buttons: btn, axes: [0, 0, 0, 0] }; let st = 0;
  window.auto = (frames, until) => { navigator.getGamepads = () => [pad, null, null, null]; const C = __game.comp(), r = C.render; C.render = () => { }; for (let f = 0; f < frames && !until?.(); f++) { const me = __game.S.me, c = __game.S.race.drive(me, 1 / 60); me.ai.prof = __game.S.race.cars.find(q => !q.player).ai.prof; st += (Math.max(-1, Math.min(1, c.delta / me.v.steerLimit() * 1.1)) - st) * .22; pad.axes[0] = Math.sign(st) * (Math.abs(st) ** (1 / 1.6) * .93 + .07); btn[7] = { value: c.throttle, pressed: c.throttle > .1 }; btn[6] = { value: c.brake, pressed: c.brake > .1 }; __game.frame(1); } C.render = r; __game.frame(1); }; });
const start = async (track, model) => { await E(([t, m]) => { __game.cfg().track = t; __game.cfg().model = m; __game.cfg().line = 'full'; __game.ui().open('race'); click('Empezar carrera'); }, [track, model]); await p.waitForFunction(() => __game.S.mode === 'race', null, { timeout: 60000, polling: 250 }); };
if (kind === 'menus') {
  await page('home'); await shot('menu'); await page('trophy'); await shot('trofeo'); await page('options'); await shot('opciones');
  await E(() => { __game.S.podium = null; __game.ui().open('trophy'); click('Empezar trofeo'); const T = __game.S.trophy; __game.sim(8); [[1, 0, 2, 3, 4, 5, 6, 7], [0, 1, 4, 2, 3, 5, 7, 6]].forEach(o => { T.score(o); T.next(); }); __game.S.race.cars.forEach((c, i) => { c.done = true; c.total = 350 + i; }); });
  await E(() => { document.querySelector('#r-next').click(); __game.frame(2); }); await shot('podio');
} else if (kind === 'pista') { // carrera con línea de ayuda: busca una frenada fuerte
  await start(ids[0], ids[1]); await E(() => { __game.S.camMode = 0; __game.sim(3.2); skip(4); }); await shot('parrilla-' + ids[0]);
  await E(() => { auto(60 * 12); auto(60 * 60, () => __game.S.me.v.brk > .3 && __game.S.me.v.kmh > 105); }); console.log('luces apagadas', await E(() => document.querySelector('#lights').classList.contains('off'))); await shot('frenada-' + ids[0]);
  await E(() => { __game.S.camMode = 2; auto(20); }); await shot('interior-' + ids[1]);
} else if (kind === 'taller') { // primera carrera del trofeo acabada con golpes
  await E(() => { __game.ui().open('trophy'); click('Empezar trofeo'); }); await p.waitForFunction(() => __game.S.mode === 'race', null, { timeout: 60000, polling: 250 });
  await E(() => { __game.sim(8); const D = __game.S.me.v.sim.damage; for (const h of [[1, -.6, 11, -1, 0], [.3, 1, 8, 0, -1]]) D.hit(...h); __game.S.race.cars.forEach((c, i) => { c.done = true; c.total = 350 + i; }); skip(2); for (let i = 0; i < 4 && __game.S.mode !== 'workshop'; i++) { document.querySelector('#r-next')?.click(); [...document.querySelectorAll('button')].filter(q => q.offsetParent).find(q => /taller/i.test(q.textContent))?.click(); } __game.S.orbit = .62; __game.frame(1, 0); __game.frame(1, 0); }); console.log(await E(() => __game.S.mode)); await shot('taller');
} else if (kind === 'golpe') { // choque frontal visto desde fuera, un instante después
  await start(ids[0], ids[1]); await E(() => { const g = __game, C = g.comp(), r = C.render, c = g.cam(); g.sim(9, (R, me) => R.drive(me, 1 / 240)); C.render = () => { }; g.frame(4); for (const h of [[1, -.6, 13, -1, 0], [-1, .3, 11, 1, 0], [.2, 1, 8, 0, -1]]) g.S.me.v.sim.damage.hit(...h); g.frame(16); document.querySelector('#hud').style.visibility = 'hidden';
    C.render = (dt, pre) => { const R = g.S.me.car.root, P = R.localToWorld(c.position.set(4.6, 1.25, 2.9)).clone().set(-.2, .62, 0); R.localToWorld(P); c.up.set(0, 1, 0); c.lookAt(P); c.fov = 40; c.updateProjectionMatrix(); c.updateMatrixWorld(true); C.cut(); r.call(C, dt, pre); r.call(C, dt); }; g.frame(1); C.render = r; }); await shot('golpe');
} else for (const id of ids) {
  await E(id => { __game.ui().open('garage'); const u = __game.ui(); u.view = id; u.o.focus(id); u.draw(); __game.S.orbit = .62; __game.frame(1, 0); __game.frame(1, 0); }, id); await shot('garaje-' + id);
}
await b.close();
