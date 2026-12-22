// Compila y ejecuta una entrada del motor:  node engine/tests/run.mjs [tests|demo] [argumentos]
import esbuild from 'esbuild'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); process.chdir(path.resolve(here, '../..'));
const what = process.argv[2] === 'demo' ? 'demo.ts' : 'all.ts', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'engine-')), out = path.join(dir, 'run.mjs');
await esbuild.build({ entryPoints: [path.join(here, what)], bundle: true, format: 'esm', platform: 'node', outfile: out });
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
await import(pathToFileURL(out));
