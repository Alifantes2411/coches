// Abre los coches exportados en un Chromium de verdad. Se usa como biblioteca: `import { abre } from './banco.mjs'`.
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import esbuild from 'esbuild';
const { chromium } = createRequire(import.meta.url)('/opt/node-tools/node_modules/playwright'), RAIZ = path.resolve(import.meta.dirname, '../..');
export async function abre({ ancho = 1100, alto = 620, entrada = 'tools/blender/banco.js', cabeza = '' } = {}) {
  const js = (await esbuild.build({ entryPoints: [path.join(RAIZ, entrada)], bundle: true, write: false, format: 'iife', loader: { '.webp': 'dataurl', '.ts': 'ts' } })).outputFiles[0].text;
  const s = http.createServer((q, a) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/modelos/banco/') return a.setHeader('content-type', 'text/html'), a.end(`<!doctype html><meta charset=utf8><body>${cabeza}<script src="b.js"></script>`); if (u === '/modelos/banco/b.js') return a.setHeader('content-type', 'text/javascript'), a.end(js); const f = process.env.COCHES && u.startsWith('/modelos/coches/') ? path.join(process.env.COCHES, path.basename(u)) : path.join(RAIZ, u); if (!f.startsWith(RAIZ) && !process.env.COCHES || !fs.existsSync(f)) return a.writeHead(404), a.end(); a.end(fs.readFileSync(f)); });
  await new Promise(k => s.listen(0, '127.0.0.1', k));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] }), p = await b.newPage({ viewport: { width: ancho, height: alto } }), errores = [];
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errores.push(m.text().slice(0, 1500)); }); p.on('pageerror', e => errores.push(e.stack.slice(0, 900)));
  await p.goto(`http://127.0.0.1:${s.address().port}/modelos/banco/`); await p.waitForFunction('window.listo', null, { timeout: 60000 }); await p.evaluate('prepara()');
  return { p, errores, foto: f => p.screenshot({ path: f }), cierra: async () => { await b.close(); s.close(); } };
}
