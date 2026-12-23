// Ejecuta una herramienta de Node que use el juego o el motor:  node tools/run.mjs sim [argumentos]
import esbuild from 'esbuild'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), tool = process.argv[2], dir = fs.mkdtempSync(path.join(os.tmpdir(), 'coches-')), out = path.join(dir, 'run.mjs'); process.chdir(path.join(here, '..'));
await esbuild.build({ entryPoints: [path.join(here, tool + '.mjs')], bundle: true, format: 'esm', platform: 'node', outfile: out, external: ['esbuild', 'playwright'], loader: { '.webp': 'dataurl' } });
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true })); process.argv.splice(2, 1); await import(pathToFileURL(out));
