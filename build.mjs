// Empaqueta todo en un único archivo: dist/coches.html
import esbuild from 'esbuild'; import fs from 'fs';
const r = await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', legalComments: 'none', loader: { '.webp': 'dataurl' } });
fs.mkdirSync('dist', { recursive: true }); const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
fs.writeFileSync('dist/coches.html', fs.readFileSync('src/index.html', 'utf8').replace('/*APP*/', () => js)); console.log('dist/coches.html', (fs.statSync('dist/coches.html').size / 1024).toFixed(0) + ' KB');
