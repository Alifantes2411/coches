// Fotos de un circuito para revisarlo: cámara libre, sin carrera. node tools/mirar-circuito.mjs <carpeta> <circuito>[:vista,vista…] … Una vista es la parte de la vuelta (0..1) a la altura del coche; con «a» delante, desde el aire; con «m», el mapa entero; «x», lo que cruza la pista (x70 = a 70 m); «q0», «q1»…, cada sitio con animales, cultivos o puestos.
import { open } from './play.mjs'; const [, , out, ...jobs] = process.argv, { b, p } = await open(+process.env.W || 800, +process.env.H || 450, '#test', 1);
for (const j of jobs) {
  const [id, v = 'm,.02,.25,.5,.75'] = j.split(':'); await p.evaluate(async id => { const g = __game; await g.setWorld(id, 'despejado'); document.querySelectorAll('.ui,#hud,#load').forEach(e => e.style.cssText = 'display:none!important'); }, id);
  for (const q of v.split(',')) { await p.evaluate(([q]) => {
    const g = __game, C = g.comp(), T = g.track(), c = g.cam(), kind = /^[a-z]/.test(q) ? q[0] : '', [u, side = 0, h = 1.6, turn = 0] = (kind ? q.slice(1) : q).split('/').map(Number), r = C.render;
    C.render = (dt, pre) => { c.clearViewOffset(); c.up.set(0, 1, 0); if (kind === 'm') { const X = [...T.x], Z = [...T.z], x = (Math.min(...X) + Math.max(...X)) / 2, z = (Math.min(...Z) + Math.max(...Z)) / 2, s = Math.max(Math.max(...X) - Math.min(...X), 1.5 * (Math.max(...Z) - Math.min(...Z))); c.fov = 50; c.position.set(x, s * .75, z - s * .62); c.lookAt(x, 0, z); }
      else if (kind === 'q') { const w = g.world().vida, k = w?.L[u]; if (k) { const d = 1.0 * k.r + 7, y = g.world().height ? g.world().height(k.x, k.z) : T.y[k.i]; c.fov = 58; c.position.set(k.x + Math.sin(k.a + .4) * d, Math.max(y, T.y[k.i]) + 4.5, k.z + Math.cos(k.a + .4) * d); c.lookAt(k.x, y + 1, k.z); } }
      else if (kind === 'x') { const w = g.world().vida?.cruce; if (w) { const s = w.i * T.ds, e = T.at(s - (u || 60), side), a = T.at(s, 0); c.fov = 62; c.position.set(e.x, e.y + h, e.z); c.lookAt(a.x, a.y + 5, a.z); } }
      else { const e = T.at(u * T.len, side), a = T.at(u * T.len + (kind === 'a' ? 70 : 30), 0), H = kind === 'a' ? 32 : h; c.fov = 62; c.position.set(e.x, e.y + H, e.z); const dx = a.x - e.x, dz = a.z - e.z, k = turn * Math.PI / 180; c.lookAt(e.x + dx * Math.cos(k) - dz * Math.sin(k), a.y + (kind === 'a' ? 0 : 1.6), e.z + dx * Math.sin(k) + dz * Math.cos(k)); }
      c.updateProjectionMatrix(); c.updateMatrixWorld(true); g.sun().range(kind === 'm' ? 400 : 62); g.sun().place(c.position.x, c.position.y, c.position.z); g.world().update(c, false); r.call(C, dt, []); };
    g.comp().focus = null; g.tier("medio"); C.cut(); for (let i = 0; i < 4; i++) C.render(1 / 60, []); C.render = r; }, [q]); await p.screenshot({ path: `${out}/${id}-${q.replace(/[^\w.-]/g, '_')}.png`, timeout: 100000 }); } console.log(id);
}
await b.close();
