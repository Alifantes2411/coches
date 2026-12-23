// Fotos de los circuitos para las pantallas de carga y los menús, sacadas del propio juego: node tools/fondos.mjs <carpeta> <circuito> [<circuito>…]
import { open } from './play.mjs'; const [, , out, ...ids] = process.argv, { b, p } = await open(1600, 900, '#test', 1);
// clima, coche, metros recorridos y cámara respecto al coche: delante, al lado, altura, campo de visión
const SHOT = { autodromo: ['despejado', 'mini', 620, 9.5, -2.6, 1.0, 34], sierra: ['despejado', 'c3', 700, 9, -2.4, 1.1, 36], costa: ['despejado', 'clio', 800, 9.5, -2.4, 1.0, 34], roja: ['viento', 'delta', 700, 8.5, -2.7, .95, 36], bosque: ['lluvia', 'delta', 1150, 8.5, -2.5, 1.0, 36], puerto: ['cambiante', 'p206', 430, 8.5, -2.5, 1.0, 36], alcaniz: ['despejado', 'ibiza', 1930, 9.5, -2.8, 1.0, 38], riglos: ['despejado', 'clio', 60, 9.0, 3.2, .8, 46], ...JSON.parse(process.env.SHOT || '{}') };
for (const id of ids) {
  const [w, m, s, fx, fz, fy, fov] = SHOT[id]; await p.evaluate(async ([id, w, m]) => { const g = __game; g.cfg().model = m; g.cfg().line = 'off'; g.ui().o.setModel(m); g.S.drivers = null; await g.start(id, w); }, [id, w, m]);
  await p.evaluate(([s, fx, fz, fy, fov]) => {
    const g = __game, C = g.comp(), r = C.render, c = g.cam(), me = g.S.me; for (let n = 0; n < 200 && me.v.prog < s; n++) g.sim(.5, (R, q) => R.drive(q, 1 / 240)); C.render = () => { }; const I = g.input, po = I.poll; I.poll = function (dt) { po.call(this, dt); const d = g.S.race.drive(me, dt); this.out = d; }; g.frame(40); document.querySelector('#hud').style.visibility = 'hidden';
    C.render = (dt, pre) => { const R = me.car.root, P = R.localToWorld(c.position.set(fx, fy, fz)).clone().set(-1.5, .8, -2.6 * Math.sign(fz)); R.localToWorld(P); c.up.set(0, 1, 0); c.lookAt(P); c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld(true); r.call(C, dt, pre); }; g.frame(3); C.render = r; I.poll = po;
  }, [s, fx, fz, fy, fov]); await p.screenshot({ path: `${out}/${id}.png`, timeout: 100000 }); console.log(id); await p.evaluate(() => { document.querySelector('#hud').style.visibility = ''; __game.ui().o.menu(); });
}
await b.close();
