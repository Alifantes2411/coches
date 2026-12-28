// Coche ACTUAL y NUEVO juntos, con la misma cámara y la misma luz: `node tools/blender/compara.mjs salida "id id…" [vistas] [ancho]`. Escribe <salida>/<id>_<vista>_{actual,nuevo}.png y cuenta los triángulos en escena.
import { abre } from './banco.mjs'; import fs from 'node:fs'; import path from 'node:path';
const RAIZ = path.resolve(import.meta.dirname, '../..'), [dir, lista, vistas = 'f34,r34,cara,cola,costado,frente', ancho = '900'] = process.argv.slice(2), cual = process.argv[6] ?? 'actual,nuevo';
const b64 = f => fs.readFileSync(path.join(RAIZ, 'src/assets', f)).toString('base64');
const B = await abre({ ancho: +ancho, alto: Math.round(ancho * 9 / 16), entrada: 'tools/blender/compara.js', cabeza: ['piezas.bin', ...fs.readdirSync(path.join(RAIZ, 'src/assets/coches')).filter(f => /-/.test(f)).map(f => 'coches/' + f)].map(f => `<script type="text/plain" id="coche-${path.basename(f, '.bin')}">${b64(f)}</script>`).join('') });
fs.mkdirSync(dir, { recursive: true }); const S = {};
for (const id of lista.split(/[ ,]+/)) for (const q of cual.split(',')) try {
  await B.p.evaluate(async ([id, q, b]) => { if (q === 'actual') { (window.GARAJE ??= {})[id] = b; await viejo(id); } else { coches[id] ?? await trae(id); solo(coches[id].raiz); } }, [id, q, q === 'actual' ? b64(`coches/${id}.bin`) : 0]);
  (S[id] ??= {})[q] = await B.p.evaluate(([id, q]) => q === 'actual' ? viejoCuenta(id) : coches[id].cuenta(), [id, q]);
  for (const v of vistas.split(',')) { await B.p.evaluate(([v, z]) => foto(v, z), [v, 1.06]); await B.foto(`${dir}/${id}_${v}_${q}.png`); }
} catch (e) { console.log(id, q, e.message.slice(0, 300)); }
for (const id in S) console.log(id, JSON.stringify(S[id]));
const e = [...new Set(B.errores)].filter(q => !/ReadPixels/.test(q)); if (e.length) console.log(e.slice(0, 5).join('\n')); await B.cierra();
