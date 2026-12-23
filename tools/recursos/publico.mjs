// node tools/recursos/publico.mjs <salida.png>
import { createRequire } from 'module'; import esbuild from 'esbuild'; import fs from 'fs'; const { chromium } = createRequire(import.meta.url)('/opt/node-tools/node_modules/playwright');
const js = (await esbuild.build({ entryPoints: [new URL('publico.js', import.meta.url).pathname], bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('console', m => /error|ERROR/.test(m.text()) && console.log(m.text().slice(0, 1500))); await p.setContent('<body></body>'); await p.addScriptTag({ content: js });
fs.writeFileSync(process.argv[2], Buffer.from((await p.evaluate(() => crowd(6))).split(',')[1], 'base64')); await b.close();
