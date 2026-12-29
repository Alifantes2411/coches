// Lo que cuesta dibujar y mover lo de alrededor de la pista: llamadas de dibujo, triángulos y milisegundos de procesador por imagen. node tools/medir-vida.mjs <circuito> …
import { open } from './play.mjs'; const { b, p } = await open(320, 180, '#test', 1);
for (const id of process.argv.slice(2)) console.log(id, await p.evaluate(async id => {
  const g = __game; await g.setWorld(id, 'despejado'); g.tier('medio'); const C = g.comp(), T = g.track(), c = g.cam(), w = g.world(), I = g.info(), r = C.render, D = [], X = []; C.focus = null; I.autoReset = false;
  C.render = dt => { c.updateProjectionMatrix(); c.updateMatrixWorld(true); g.sun().range(62); g.sun().place(c.position.x, c.position.y, c.position.z); w.update(c, false); I.reset(); r.call(C, dt, []); };
  const pon = u => { const e = T.at(u * T.len, 0), a = T.at(u * T.len + 30, 0); c.clearViewOffset(); c.fov = 62; c.position.set(e.x, e.y + 1.6, e.z); c.lookAt(a.x, a.y + 1.6, a.z); };
  for (let k = 0; k < 12; k++) { pon(k / 12); C.cut(); C.render(1 / 60); D.push(I.render.calls); X.push(I.render.triangles); } C.render = r; I.autoReset = true;
  let ms = 0, n = 0; const N = 3000; for (let k = 0; k < N; k++) { pon(k / N); c.updateMatrixWorld(true); const t = performance.now(); w.update(c, false); ms += performance.now() - t; n++; if (k % 100 === 0) await new Promise(o => setTimeout(o, 1)); }
  const m = L => Math.round(L.reduce((a, b) => a + b, 0) / L.length); return JSON.stringify({ llamadas: m(D), peor: Math.max(...D), triangulos: m(X), ms: +(ms / n).toFixed(3) }); }, id));
await b.close();
