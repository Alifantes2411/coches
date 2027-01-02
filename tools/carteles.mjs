// Fotos del concesionario, hechas con el propio juego: node tools/carteles.mjs [ids…]. Guarda src/assets/carteles.json. Antes hay que tener dist/coches.html montado.
import fs from 'fs'; import { fileURLToPath } from 'url'; import { open } from './play.mjs'; import { spawnSync } from 'child_process';
const OUT = fileURLToPath(new URL('../src/assets/carteles.json', import.meta.url)), was = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT)) : {}, N = +process.env.PAGINAS || 3, want = process.argv.slice(2), T = Date.now();
const DATA = JSON.parse(spawnSync(process.execPath, [fileURLToPath(new URL('./run.mjs', import.meta.url)), 'lista'], { encoding: 'utf8' }).stdout), L = want.length ? DATA.filter(q => want.includes(q.id)) : DATA; let k = 0;
await Promise.all(Array.from({ length: Math.min(N, L.length) }, async () => {
  const { b, p } = await open(360, 220, '#test', 1, "localStorage.setItem('juego-carreras', JSON.stringify({ gfx: 'medio', track: 'autodromo' }))"); await p.evaluate(() => { __game.frame(1); return __game.show().warm(); }); console.log('página lista', Date.now() - T);
  for (let q; q = L[k++];) was[q.id] = (await p.evaluate(async q => {
    const S = __game.show(), c = document.createElement('canvas'); document.body.append(c); await __game.need([q.id]); S.ask(c, { model: q.id, car: q.look, color: q.color, slot: 'cartel', big: true }, q.id); const t0 = performance.now(); while (performance.now() - t0 < 3e4 && S.shots.size && [...S.shots.values()].at(-1) === 1) { S.step(__game.shoot); await new Promise(r => setTimeout(r, 5)); }
    const o = document.createElement('canvas'); o.width = 432; o.height = 256; const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, 432, 256); c.remove(); if (!g.getImageData(216, 134, 1, 1).data[3]) throw Error('foto en blanco: ' + q.id); /* antes parar que guardarla así */ __game.tidy(); return o.toDataURL('image/webp', .78);
  }, q)).split(',')[1]; await b.close();
}));
fs.writeFileSync(OUT, JSON.stringify(Object.fromEntries(DATA.filter(q => was[q.id]).map(q => [q.id, was[q.id]])))); console.log(L.length, 'fotos', (fs.statSync(OUT).size / 1024).toFixed(0) + ' KB', ((Date.now() - T) / 1000).toFixed(0) + ' s');
