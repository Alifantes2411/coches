// Empaqueta todo en un único archivo: dist/coches.html
import esbuild from 'esbuild'; import fs from 'fs'; import { fingerprint, DIR } from './tools/huella.mjs';
const mark = fingerprint(), marks = fs.existsSync(DIR + '/huella.json') ? JSON.parse(fs.readFileSync(DIR + '/huella.json')) : {}, old = ['c3', 'p206', 'fiesta', 'ibiza', 'clio', 'corsa', 'polo', 'punto', 'delta', 'mini'].filter(k => marks[k] !== mark);
if (old.length) { console.error('Los coches guardados no corresponden al código: ' + old.join(', ') + '. Ejecuta antes: node tools/hornear.mjs'); process.exit(1); }
const cars = Object.keys(marks).map(k => `<script type="text/plain" id="coche-${k}">${fs.readFileSync(`${DIR}/${k}.bin`).toString('base64')}</script>`).join('\n');
const r = await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', legalComments: 'none', loader: { '.webp': 'dataurl' } });
// letras y fotos van en la hoja de estilos, para que la pantalla de carga salga entera antes de que arranque el código
const data = (file, type) => `url(data:${type};base64,${fs.readFileSync(file).toString('base64')})`, FONTS = [['Barlow', 'barlow', 500, 'normal'], ['Barlow', 'barlow', 600, 'normal'], ['Barlow Condensed', 'barlow-condensed', 600, 'normal'], ['Barlow Condensed', 'barlow-condensed', 700, 'italic']];
const fonts = FONTS.map(([n, f, w, st]) => `@font-face{font-family:"${n}";font-weight:${w};font-style:${st};src:${data(`src/assets/fuentes/${f}-latin-${w}-${st}.woff2`, 'font/woff2')} format("woff2")}`).join('\n'), photos = fs.readdirSync('src/assets/fotos').map(f => `.f-${f.split('.')[0]}{background-image:${data('src/assets/fotos/' + f, 'image/webp')}}`).join('\n');
fs.mkdirSync('dist', { recursive: true }); const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
fs.writeFileSync('dist/coches.html', fs.readFileSync('src/index.html', 'utf8').replace('/*FUENTES*/', () => fonts).replace('/*FOTOS*/', () => photos).replace('<!--COCHES-->', () => cars).replace('/*APP*/', () => js)); console.log('dist/coches.html', (fs.statSync('dist/coches.html').size / 1024).toFixed(0) + ' KB');
