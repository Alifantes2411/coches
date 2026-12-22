import { open } from './play.mjs'; const out = process.argv[2], want = (process.argv[3] || 'menu,grid,chase,hood,cock,air').split(','); const { b, p } = await open();
const shot = async (n) => { await p.screenshot({ path: `${out}/${n}.png`, timeout: 120000 }); console.log(n, await p.evaluate(() => { const i = __game.info().render; return i.calls + ' calls ' + i.triangles + ' tris'; })); };
const F = n => p.evaluate(n => { __game.frame(n); }, n);
if (want.includes('menu')) { await F(1); await shot('menu'); }
await p.evaluate(() => { [...document.querySelectorAll('.big')][0].click(); }); await F(2); if (want.includes('grid')) { await p.evaluate(() => __game.sim(3.2)); await F(2); await shot('grid'); }
await p.evaluate(() => { __game.S.me.ai = undefined; }); const auto = `(()=>{ const R=__game.S.race, me=__game.S.me; const f=(R,me)=>{ const c=R.drive(me,1/240); return c; }; return f; })()`;
const go = s => p.evaluate(`{ const f=${auto}; __game.sim(${s}, f); __game.S.cy=null; __game.S.me.ai && (__game.S.me.ai.k=1); }`);
await go(14); if (want.includes('chase')) { await F(2); await shot('chase'); } await go(22);
for (const [n, m] of [['chase2', 0], ['hood', 1], ['cock', 2]]) if (want.includes(n)) { await p.evaluate(m => { __game.S.camMode = m; __game.S.cy = null; }, m); await F(2); await shot(n); }
const T = { air: [[-60, 60, 160], [120, 0, -10]], s1: [[330, 9, -45], [470, 1, 40]], pits: [[-120, 6, -2], [60, 4, 30]], high: [[-700, 330, 1000], [0, 0, 280]], curve: [[590, 22, 480], [500, 14, 360]] };
for (const n in T) if (want.includes(n)) { await p.evaluate(([a, t]) => { const G = __game, c = G.cam(); G.S.mode = 'x'; c.near = .5; c.fov = 50; c.up.set(0, 1, 0); c.position.set(...a); c.lookAt(...t); c.updateProjectionMatrix(); G.frame(1); }, T[n]); await shot(n); }
await b.close();
