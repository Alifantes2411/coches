// Cuánto cuesta un fotograma con doce coches dejando tierra, en el procesador: node tools/medir-tierra.mjs [circuito] [segundos]. Con HTML=<otra compilación> mide otra versión
import { open } from './play.mjs'; const [, , id = 'roja', seg = 40] = process.argv, { b, p } = await open(1280, 720, '#test', 1);
console.log(id, JSON.stringify(await p.evaluate(async ([id, seg]) => {
  const g = __game, t0 = performance.now(); await g.start(id, 'despejado'); const carga = performance.now() - t0; g.tier('alto'); const R = g.S.race, me = g.S.me, C = []; for (let n = 0; n < 2000 && !(R.state === 'race' && R.t > 20); n++) { me.player = false; g.frame(1, 1 / 60); }
  for (let n = 0; n < 60 * seg; n++) { me.player = false; const a = performance.now(); g.frame(1, 1 / 60); C.push(performance.now() - a); if (n % 30 === 0) await new Promise(r => setTimeout(r)); }
  C.sort((a, b) => a - b); const q = f => +C[Math.floor(C.length * f)].toFixed(2); return { carga: Math.round(carga), media: +(C.reduce((a, b) => a + b) / C.length).toFixed(2), mediana: q(.5), p95: q(.95), p99: q(.99), rodadas: g.restos().huellas?.n };
}, [id, +seg]))); await b.close();
