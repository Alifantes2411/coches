import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('/opt/node-tools/node_modules/playwright'); import esbuild from 'esbuild'; import fs from 'fs';
const out = process.argv[2]; const ids = (process.argv[3] || 'c3,p206,fiesta,ibiza').split(','); const views = process.argv[4]?.split(','), look = JSON.parse(process.argv[5] || 'null'); // aspecto opcional: '{"spoiler":"gt"}'
const js = (await esbuild.build({ entryPoints: ['tools/viewer.js'], bundle: true, write: false, format: 'iife', loader: { '.webp': 'dataurl' } })).outputFiles[0].text;
fs.writeFileSync(out + '/viewer.html', '<!doctype html><meta charset=utf8><body><script type="text/plain" id="coche-piezas">' + fs.readFileSync('src/assets/piezas.bin').toString('base64') + '</script><script>' + js.replaceAll('</script', '<\\/script') + '</script>');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: 1000, height: 600 } });
p.on('console', m => console.log('LOG', m.text().slice(0, 900))); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 900)));
await p.goto('file://' + out + '/viewer.html'); await p.waitForFunction('window.ready');
const V = { side: [[0, .8, 9], [0, .72, 0], 28], f34: [[4.6, 1.5, 3.6], [0.1, .62, 0], 30], front: [[8, .9, 0], [0, .72, 0], 17], r34: [[-4.4, 1.7, 3.7], [0, .65, 0], 30], rear: [[-8, .9, 0], [0, .72, 0], 17], top: [[0.01, 9, 0], [0, 0, 0], 30], lamp: [[3.4, 1.1, 2.0], [1.6, .68, .5], 26], cock: null, bajo: [[4.2, .55, 2.6], [.9, .40, 0], 26], cola: [[-3.9, .60, 2.2], [-1.0, .45, 0], 28], capo: [[3.4, 2.0, 1.2], [1.0, .85, 0], 26], ala: [[-3.0, 2.0, 1.9], [-1.1, 1.35, 0], 30], rueda: [[1.9, .5, 2.6], [1.25, .30, .7], 22], pass: [[-.25, 1.22, .30], [.75, .80, -.12], 62, { cockpit: 1 }], cabin: [[.52, 1.24, .02], [-.6, .72, 0], 74, { cockpit: 1 }], door: [[-.02, 1.16, .32], [.25, .70, -.8], 62, { cockpit: 1 }], steer: [[3.6, .7, 4], [.4, .6, 0], 30, { steer: -.5, brake: 1 }] };
for (const id of ids) for (const k of (views || Object.keys(V))) {
  const col = await p.evaluate(id => window.spec(id).color, id);
  const r = await p.evaluate(([id, col, v, k, look]) => { if (k === 'cock') { const e = window.spec(id).eye; window.show(id, col, e, [2, e[1] - .28, e[2] + .0], 62, { cockpit: 1 }); window.cluster(id); return window.show(id, col, e, [2, e[1] - .28, e[2]], 62, { cockpit: 1 }); } return window.show(id, col, v[0], v[1], v[2], { ...v[3], look, color: look?.color }); }, [id, col, V[k], k, look]);
  console.log(id, k, r); await p.screenshot({ path: `${out}/${id}_${k}.png` });
}
await b.close();
