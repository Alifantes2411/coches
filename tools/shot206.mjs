import { open } from './play.mjs'; const out = process.argv[2]; const { b, p } = await open();
await p.evaluate(() => { document.querySelector('[data-m=p206]').click(); __game.frame(1); }); await p.screenshot({ path: out + '/m206.png' });
await p.evaluate(() => { __game.S.orbit = 2.5; __game.frame(1); }); await p.screenshot({ path: out + '/m206b.png' });
await p.evaluate(() => { document.querySelector('.big').click(); __game.frame(1); const f = (R, me) => R.drive(me, 1 / 240); __game.sim(48, f); __game.S.cy = null; __game.S.camMode = 1; __game.frame(2); }); await p.screenshot({ path: out + '/h206.png' });
await p.evaluate(() => { __game.S.camMode = 2; __game.frame(2); }); await p.screenshot({ path: out + '/c206.png' });
await b.close();
