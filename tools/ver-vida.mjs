// Fotos de lo que se mueve junto a la pista: por cada circuito, dos rebaños (dos instantes) y el vehículo del camino. node tools/ver-vida.mjs <carpeta> <circuito> …
import { open } from './play.mjs'; const [, , out, ...ids] = process.argv, { b, p } = await open(+process.env.W || 640, +process.env.H || 360, '#test', 1);
p.on('pageerror', e => console.log('ERROR', e.message.slice(0, 200))); p.on('console', m => { if (m.type() === 'error') console.log('ERROR', m.text().slice(0, 400)); });
for (const id of ids) {
  const L = await p.evaluate(async id => { const g = __game; await g.setWorld(id, 'despejado'); document.querySelectorAll('.ui,#hud,#load').forEach(e => e.style.cssText = 'display:none!important'); const v = g.world().vida, F = v.L.filter(q => q.k === 'fauna'); return { fauna: F.map(q => q.f), caminos: v.L.filter(q => q.k === 'camino').length, moviles: v.moviles?.length || 0 }; }, id); console.log(id, JSON.stringify(L));
  for (const q of ['f0', 'f0+', 'f1', 'c0', 'c1']) { const ok = await p.evaluate(async q => {
    const g = __game, C = g.comp(), T = g.track(), c = g.cam(), w = g.world(), r = C.render, H = (x, z) => w.height ? w.height(x, z) : 0, v = w.vida; let pos, look;
    if (q[0] === 'f') { const F = v.L.filter(k => k.k === 'fauna'), k = [...new Map(F.map(k => [k.f, k])).values()][+q[1]]; if (!k) return false; const d = k.r + 5, a = Math.atan2(T.x[k.i] - k.x, T.z[k.i] - k.z); pos = () => [k.x + Math.sin(a) * d, H(k.x, k.z) + 3, k.z + Math.cos(a) * d]; look = () => [k.x, H(k.x, k.z) + .8, k.z]; }
    else { const m = v.moviles?.[+q[1]]; if (!m) return false; pos = () => [m.x + m.vx * 1.1 + m.vz, m.y + 2.4, m.z + m.vz * 1.1 - m.vx]; look = () => [m.x, m.y + 1, m.z]; }
    C.render = (dt, pre) => { c.clearViewOffset(); c.up.set(0, 1, 0); c.fov = 55; c.position.set(...pos()); c.lookAt(...look()); c.updateProjectionMatrix(); c.updateMatrixWorld(true); g.sun().range(40); g.sun().place(c.position.x, c.position.y, c.position.z); w.update(c, false); r.call(C, dt, []); };
    g.comp().focus = null; g.tier('medio'); C.cut(); for (let i = 0, n = q.endsWith('+') ? 30 : 4; i < n; i++) { if (n > 9) { w.update(c, false); await new Promise(o => setTimeout(o, 100)); } if (i > n - 5) C.render(1 / 60, []); } C.render = r; return true; }, q); if (ok) await p.screenshot({ path: `${out}/${id}-${q}.png`, timeout: 100000 }); }
} await b.close();
