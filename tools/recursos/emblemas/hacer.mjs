// Funde los emblemas de las marcas y los deja en una lámina de 4 x 4: color (emblemas.webp) y relieve (emblemas_n.webp). Uso: node tools/recursos/emblemas/hacer.mjs
import esbuild from 'esbuild'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), D = import.meta.dirname, OUT = D + '/../../../src/assets/marca/', { BRAND_IDS } = await import('../../../src/cars/inventados/marcas.js');
const js = (await esbuild.build({ stdin: { contents: "import { cast, toCanvas } from './fundir.js'; window.cast = cast; window.toCanvas = toCanvas;", resolveDir: D }, bundle: true, write: false, format: 'iife' })).outputFiles[0].text, b = await chromium.launch(), p = await b.newPage(); await p.setContent('<p>'); await p.addScriptTag({ content: js });
const [col, nor] = await p.evaluate(async ids => {
  const sheet = s => { const c = document.createElement('canvas'); c.width = c.height = s * 4; return c; }, A = sheet(384), N = sheet(256), a = A.getContext('2d'), n = N.getContext('2d'); a.imageSmoothingQuality = n.imageSmoothingQuality = 'high'; n.fillStyle = 'rgb(128,128,255)'; n.fillRect(0, 0, N.width, N.height);
  ids.forEach((id, i) => { const q = cast(id, 1024), x = i % 4, y = i >> 2; a.drawImage(toCanvas(q.out, 512), x * 384 + 3, y * 384 + 3, 378, 378); n.drawImage(toCanvas(q.nor, 256), x * 256 + 2, y * 256 + 2, 252, 252); }); return [A.toDataURL('image/webp', .92), N.toDataURL('image/webp', .9)];
}, BRAND_IDS); await b.close();
for (const [f, d] of [['emblemas.webp', col], ['emblemas_n.webp', nor]]) { const B = Buffer.from(d.split(',')[1], 'base64'); fs.writeFileSync(OUT + f, B); console.log(f, (B.length / 1024).toFixed(0) + ' KB'); }
