import { open } from './play.mjs'; const [, , out, id] = process.argv; const { b, p } = await open();
await p.evaluate(id => { document.querySelector(`[data-m=${id}]`).click(); document.querySelector('.big').click(); __game.frame(1); const R = __game.S.race, me = __game.S.me; __game.sim(20, (R, me) => R.drive(me, 1 / 240)); // coloca un rival justo detrás
  const o = R.cars.find(c => !c.player), v = me.v; o.v.x = v.x - Math.cos(v.th) * 11 + Math.sin(v.th) * 1.4; o.v.z = v.z - Math.sin(v.th) * 11 - Math.cos(v.th) * 1.4; o.v.th = v.th; o.v.pr = __game.track().project(o.v.x, o.v.z, v.pr.i); o.prev = null; __game.S.camMode = 2; __game.S.acc = 0; __game.frame(1, 0); __game.S.acc = 0; __game.frame(1, 0); }, id);
await p.screenshot({ path: `${out}/mir_${id}.png` }); await b.close();
