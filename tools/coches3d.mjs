// Hace dist/coches3d: un guion por coche de Blender (modelos/coches/*.glb.gz) y otro con las piezas y las texturas comunes. La carpeta no se guarda en git: la generan `npm run build` y el instalador.
// node tools/coches3d.mjs [carpeta de los .glb.gz] [carpeta de salida]
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Genera la carpeta. Solo vuelve a escribir lo que haya cambiado. Devuelve { coches, bytes }, o nulo si aún no hay coches que empaquetar. */
export function hazCoches3d({ de = join(RAIZ, 'modelos/coches'), a = join(RAIZ, 'dist/coches3d'), texturas = join(RAIZ, 'modelos/texturas') } = {}) {
  if (!existsSync(join(de, 'comun.glb.gz'))) return null; mkdirSync(a, { recursive: true }); let bytes = 0, coches = 0; const b64 = f => readFileSync(f).toString('base64');
  const pon = (n, fuentes, texto) => { const s = join(a, n + '.js'), t = Math.max(...fuentes.map(f => statSync(f).mtimeMs)); if (!existsSync(s) || statSync(s).mtimeMs < t) writeFileSync(s, `(window.COCHES3D??={})[${JSON.stringify(n)}]=${texto()};\n`); bytes += statSync(s).size; };
  const T = readdirSync(texturas).filter(f => f.endsWith('.webp')); pon('comun', [join(de, 'comun.glb.gz'), ...T.map(f => join(texturas, f))], () => JSON.stringify({ piezas: b64(join(de, 'comun.glb.gz')), texturas: Object.fromEntries(T.map(f => [f.slice(0, -5), b64(join(texturas, f))])) }));
  for (const f of readdirSync(de)) if (f.endsWith('.glb.gz') && f !== 'comun.glb.gz') { pon(f.slice(0, -7), [join(de, f)], () => `"${b64(join(de, f))}"`); coches++; } return { coches, bytes };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const [de, a] = process.argv.slice(2), r = hazCoches3d({ ...(de && { de }), ...(a && { a }) }); console.log(r ? `coches3d: ${r.coches} coches, ${(r.bytes / 1e6).toFixed(1)} MB` : 'coches3d: aún no hay modelos en modelos/coches'); }
