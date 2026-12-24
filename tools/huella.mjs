// Huella de los archivos que dan forma a los coches: si cambia, hay que volver a hornearlos.
import esbuild from 'esbuild'; import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path';
export const DIR = 'src/assets/coches';
/** Los archivos de src/cars que entran en el horno, en orden fijo. */
export function fingerprint() { const m = esbuild.buildSync({ entryPoints: ['src/cars/hornear.js'], bundle: true, write: false, metafile: true, format: 'iife' }).metafile, h = crypto.createHash('sha256'); for (const f of Object.keys(m.inputs).filter(f => f.startsWith('src/cars/')).sort()) h.update(f + '\0' + fs.readFileSync(f, 'utf8').replaceAll('\r\n', '\n') + '\0'); const E = 'src/assets/modelos3d'; for (const f of fs.existsSync(E) ? fs.readdirSync(E).sort() : []) h.update(f + '\0').update(fs.readFileSync(path.join(E, f))); return h.digest('hex').slice(0, 16); }
