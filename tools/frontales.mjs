// Comprueba que las delanteras del taller se ven: que en ningún coche que las admite queden metidas en el paragolpes ni en el labio de serie. node tools/frontales.mjs [coche,…] [archivo con las medidas]
import fs from 'node:fs'; import path from 'node:path'; import { abre } from './blender/banco.mjs'; import { LOOK, fitsCar } from '../src/aspecto.js';

const TOPE = 100; // centímetros cuadrados entre las tres vistas. Antes de la 1.22.6 el splitter pasaba de 400 en la mitad de los coches
const DIR = 'src/assets/coches', b64 = f => fs.readFileSync('src/assets/' + f).toString('base64'), [uno, salida] = process.argv.slice(2);
const cabeza = ['piezas.bin', ...fs.readdirSync(DIR).filter(f => /-/.test(f)).map(f => 'coches/' + f)].map(f => `<script type="text/plain" id="coche-${path.basename(f, '.bin')}">${b64(f)}</script>`).join('');
const ids = fs.readdirSync(DIR).filter(f => /^[^-]+\.bin$/.test(f)).map(f => f.replace('.bin', '')).filter(f => !uno || uno === 'todos' || uno.split(',').includes(f));
const B = await abre({ ancho: 64, alto: 64, entrada: 'tools/frontales-pagina.js', cabeza }), todo = {}, mal = []; let n = 0, suma = 0;
for (const id of ids) {
  const piezas = LOOK.front.list.map(p => p.id).filter(p => p !== 'serie' && fitsCar(id, 'front', p));
  try { await B.p.evaluate(([id, b]) => { (window.GARAJE ??= {})[id] = b; }, [id, b64(`coches/${id}.bin`)]); const r = await B.p.evaluate(([id, p]) => tapado(id, p), [id, piezas]); if (!r) continue; todo[id] = r; for (const p in r) { n++; if (!(r[p] <= TOPE)) mal.push(`${id} ${p}: ${r[p]}`); else suma += r[p]; } } catch (e) { mal.push(`${id} ERROR ${e.message.slice(0, 200)}`); }
}
await B.cierra(); if (salida) fs.writeFileSync(salida, JSON.stringify(todo));
console.log(`${n} delanteras en ${Object.keys(todo).length} coches, ${(suma / (n || 1)).toFixed(1)} cm² tapados de media`); for (const m of mal.slice(0, 20)) console.log('  ', m);
console.log(mal.length || !n ? `FALLO en ${mal.length}` : 'TODO OK'); if (mal.length || !n) process.exitCode = 1;
