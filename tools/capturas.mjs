// capturas para el repositorio: node tools/capturas.mjs <carpeta> <coche>
import { open } from './play.mjs'; const [, , out, id] = process.argv; const { b, p } = await open(1280, 720, '#test', 1.5);
await p.evaluate(id => { document.querySelector(`[data-m=${id}]`).click(); __game.S.orbit = .62; __game.frame(1, 0); __game.frame(1, 0); }, id); await p.screenshot({ path: `${out}/menu-${id}.jpg`, type: 'jpeg', quality: 88, timeout: 120000 });
await p.evaluate(() => { document.querySelector('.big').click(); __game.frame(1); __game.sim(19, (R, me) => R.drive(me, 1 / 240)); __game.S.camMode = 2; __game.S.acc = 0; const C = __game.comp(), r = C.render; C.render = () => { }; __game.frame(45); C.render = r; __game.frame(1, 0); }); await p.screenshot({ path: `${out}/interior-${id}.jpg`, type: 'jpeg', quality: 88, timeout: 120000 });
if (id === 'c3') { await p.evaluate(() => { document.querySelector('[data-act=menu]').click(); document.querySelector('.big').click(); __game.S.camMode = 0; __game.frame(1); __game.sim(3.2); __game.frame(2, 0); }); await p.screenshot({ path: `${out}/parrilla.jpg`, type: 'jpeg', quality: 88, timeout: 120000 }); }
await b.close();
