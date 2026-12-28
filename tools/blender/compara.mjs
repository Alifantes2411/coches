// Coche ACTUAL y NUEVO juntos, con la misma cámara y la misma luz: `node tools/blender/compara.mjs salida "id id…" [vistas] [ancho]`. Escribe <salida>/<id>_<vista>_{actual,nuevo}.png y cuenta los triángulos en escena.
import { abre } from './banco.mjs'; import fs from 'node:fs'; import path from 'node:path';
const RAIZ = path.resolve(import.meta.dirname, '../..'), [dir, lista, vistas = 'f34,r34,cara,cola,costado,frente', ancho = '900'] = process.argv.slice(2), cual = process.argv[6] ?? 'actual,nuevo';
const LARGO = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'datos/catalogo.json'))).cars.map(c => [c.id, c.dims.len]));
const b64 = f => fs.readFileSync(path.join(RAIZ, 'src/assets', f)).toString('base64');
const B = await abre({ ancho: +ancho, alto: Math.round(ancho * 9 / 16), entrada: 'tools/blender/compara.js', cabeza: ['piezas.bin', ...fs.readdirSync(path.join(RAIZ, 'src/assets/coches')).filter(f => /-/.test(f)).map(f => 'coches/' + f)].map(f => `<script type="text/plain" id="coche-${path.basename(f, '.bin')}">${b64(f)}</script>`).join('') });
fs.mkdirSync(dir, { recursive: true }); const S = {};
for (const id of lista.trim().split(/[ ,]+/)) for (const q of cual.split(',')) try {
  await B.p.evaluate(async ([id, q, b]) => { if (q === 'actual') { (window.GARAJE ??= {})[id] = b; await viejo(id); } else { coches[id] ?? await trae(id); solo(coches[id].raiz); } }, [id, q, q === 'actual' ? b64(`coches/${id}.bin`) : 0]);
  (S[id] ??= {})[q] = await B.p.evaluate(([id, q]) => q === 'actual' ? viejoCuenta(id) : coches[id].cuenta(), [id, q]);
  for (const v of vistas.split(',')) {       // «@x/y/z/x/y/z/ángulo» es una cámara cualquiera (ojo y blanco); las que empiezan por «ab» (abf34, abr34) son con puertas, capó y portón abiertos (ab30… = al 30 %): solo las tiene el nuevo
    const ab = /^ab/.test(v); if (ab && q === 'actual') continue;
    await B.p.evaluate(([id, v, z, ab]) => { const c = coches[id]; const P = t => ab && c.bisagras.forEach(k => c.pon(k, t)); P((+/^ab(\d*)/.exec(v)?.[1] || 100) / 100); foto(ab ? v.replace(/^ab\d*/, '') : v, z); P(0); }, [id, v, /34/.test(v) ? (ab ? .98 : .80) * LARGO[id] / 4.4 : 1.06, ab]); await B.foto(`${dir}/${id}_${v.replace(/[@/]/g, '_')}_${q}.png`);
  }
} catch (e) { console.log(id, q, e.message.slice(0, 300)); }
for (const id in S) console.log(id, JSON.stringify(S[id]));
const e = [...new Set(B.errores)].filter(q => !/ReadPixels/.test(q)); if (e.length) console.log(e.slice(0, 5).join('\n')); await B.cierra();
