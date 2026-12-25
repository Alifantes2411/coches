// Banco de pruebas de la imagen: siempre los mismos puntos, para comparar antes y después.
//   node tools/imagen.mjs <carpeta> [calidad] [escena]…      HTML=<ruta> para probar otra compilación; FX='{"taa":0}' para cambiar efectos
// De cada escena deja una captura y escribe: llamadas de dibujo, triángulos, texturas, tiempo de CPU por fotograma y parpadeo
// (cuánto tiembla cada píxel cuando la cámara gira muy despacio: los bordes dentados y el brillo que centellea lo suben).
import fs from 'node:fs'; import { open } from './play.mjs';
export const SCENES = {
  // circuito, clima, punto de la vuelta (fracción), velocidad (m/s), cámara (0 cerca, 1 capó, 2 interior, 3 lejos), coche
  recta: ['autodromo', 'despejado', .985, 48, 0, 'zambra'],
  curva: ['autodromo', 'despejado', .27, 33, 3, 'zambra'],
  contraluz: ['sierra', 'despejado', .40, 30, 0, 'zambra'],
  costa: ['costa', 'despejado', .55, 36, 0, 'zambra'],
  lluvia: ['bosque', 'lluvia', .30, 20, 0, 'zambra'],
  tierra: ['roja', 'despejado', .45, 22, 3, 'zambra'],
  noche: ['urbdubai', 'despejado', .20, 28, 0, 'zambra'],
  ciudad: ['urbnapoles', 'despejado', .30, 24, 3, 'zambra'],
  interior: ['autodromo', 'despejado', .30, 34, 2, 'zambra'],
  mojado: ['autodromo', 'lluvia', .985, 40, 0, 'zambra'],
  garaje: null,
};
const [, , out, gfx = 'ultra', ...want] = process.argv, names = want.length ? want : Object.keys(SCENES); fs.mkdirSync(out, { recursive: true });
const { b, p } = await open(+(process.env.W || 1280), +(process.env.H || 720), '#test', 1, `localStorage.setItem('juego-carreras', JSON.stringify({ gfx: '${gfx}', model: 'zambra' }))`), E = (f, a) => p.evaluate(f, a), rows = []; p.setDefaultTimeout(120000);
if (process.env.FX) await E(fx => { const u = __game.ui(); for (const k in fx) u.o.setFx?.(k, fx[k]); }, JSON.parse(process.env.FX));
for (const n of names) {
  const q = SCENES[n], t0 = Date.now(); if (q) {
    const [track, weather, at, speed, cam, model] = q;
    await E(async ([track, weather, model]) => { const g = __game; g.cfg().line = 'off'; g.ui().o.setLine('off'); g.cfg().weather = weather; g.cfg().model = model; await g.start(track, weather); }, [track, weather, model]); await p.waitForFunction(() => { const l = document.querySelector('#load'); return __game.S.mode === 'race' && (!l || getComputedStyle(l).display === 'none' || +getComputedStyle(l).opacity < .02); }, null, { polling: 200 }).catch(() => console.log('la pantalla de carga no se fue')); // en marcha y sin la pantalla de carga encima
    await E(([at, speed, cam]) => { const g = __game, S = g.S, C = g.comp(), r = C.render, T = S.race.T, len = T.N * T.ds, off = s => T.racing.off[Math.floor(((s % len + len) % len) / T.ds) % T.N]; C.render = () => { }; S.camMode = cam; for (let i = 0; i < 90 && S.race.state === 'count'; i++) g.sim(.1); g.sim(1.5); const s0 = at * len; const pf = S.race.cars.find(c => !c.player).ai.prof, fast = s => Math.min(speed, pf[Math.floor(((s % len + len) % len) / T.ds) % T.N] * .85); S.race.cars.forEach((c, i) => { const s = s0 + (c.player ? 0 : 6 + i * 11); c.v.place(s, off(s), Math.min(fast(s), fast(s + 25))); }); for (const q of Object.values(S.race.world).flat()) if (q?.hints) q.hints.length = 0; /* las barreras buscan a cada coche cerca de donde estaba */ g.chase().reset();
      const po = g.input.poll; g.input.poll = function (dt) { po.call(this, dt); const c = S.race.drive(S.me, 1 / 60); this.out = { throttle: c.throttle, brake: c.brake, steer: Math.max(-1, Math.min(1, c.delta / S.me.v.steerLimit())) }; }; g.frame(50); C.render = r; g.frame(10); g.input.poll = po; }, [at, speed, cam]);
  } else await E(() => { const u = __game.ui(); if (__game.S.mode === 'race') u.o.menu(); u.open('garage'); __game.S.orbit = .62; __game.frame(8); });
  await p.waitForTimeout(150); await p.evaluate(() => { const h = document.querySelector('#hud'); if (h) h.style.visibility = 'hidden'; }); await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 92 });
  // parpadeo: la misma cámara girando un cuarto de píxel por fotograma, sin que se mueva nada más
  const m = await E(frames => { const g = __game, C = g.comp(), cam = g.cam(), cv = document.querySelector('canvas'), w = 640, h = 360, a = document.createElement('canvas'); a.width = w; a.height = h; const x = a.getContext('2d', { willReadFrequently: true }), I = g.renderer().info, Y = [], q0 = cam.quaternion.clone(); I.autoReset = false; I.reset(); let cpu = 0, inf = null;
    for (let i = 0; i < frames; i++) { cam.quaternion.copy(q0); cam.rotateY(-i * .25 * (cam.fov * Math.PI / 180) / innerHeight); cam.updateMatrixWorld(true); const t = performance.now(); C.render(1 / 60); cpu += performance.now() - t; inf ||= { calls: I.render.calls, tris: I.render.triangles, geos: I.memory.geometries, tex: I.memory.textures }; if (i < frames - 7) continue; x.drawImage(cv, (cv.width - w) / 2, (cv.height - h) / 2, w, h, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, y = new Float32Array(w * h); for (let k = 0; k < y.length; k++) y[k] = .2126 * d[k * 4] + .7152 * d[k * 4 + 1] + .0722 * d[k * 4 + 2]; Y.push(y); }
    let s = 0, c = 0, hot = 0; for (let i = 1; i < Y.length - 1; i++) for (let k = 0; k < Y[0].length; k++) { const v = Math.abs(Y[i - 1][k] - 2 * Y[i][k] + Y[i + 1][k]); s += v; if (v > 12) hot++; c++; } cam.quaternion.copy(q0); cam.updateMatrixWorld(true); let lo = 0, hi = 0, mean = 0; const L = Y[0]; for (const v of L) { mean += v; if (v < 4) lo++; if (v > 251) hi++; }
    return { ...inf, cpu: cpu / frames, flick: s / c, hot: hot / c * 100, mean: mean / L.length, lo: lo / L.length * 100, hi: hi / L.length * 100 }; }, process.env.RAPIDO ? 8 : 14);
  rows.push({ n, ...m }); console.log(n.padEnd(10), `dibujos ${m.calls}  triángulos ${(m.tris / 1e6).toFixed(2)} M  geometrías ${m.geos}  texturas ${m.tex}  CPU ${m.cpu.toFixed(1)} ms  parpadeo ${m.flick.toFixed(3)}  píxeles que saltan ${m.hot.toFixed(2)} %  luz media ${m.mean.toFixed(0)}  negros ${m.lo.toFixed(2)} %  quemados ${m.hi.toFixed(2)} %`, `(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  await E(() => { const h = document.querySelector('#hud'); if (h) h.style.visibility = ''; if (__game.S.mode === 'race') __game.ui().o.menu(); });
}
fs.writeFileSync(`${out}/medidas-${names.length > 6 ? 'todas' : names.join('-')}.json`, JSON.stringify(rows, null, 1)); await b.close();
