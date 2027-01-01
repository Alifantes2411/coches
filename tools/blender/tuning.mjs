// Mete en src/assets/piezas.bin las piezas del taller y las llantas que tools/blender/tuning.py modela en Blender. Van en un bloque aparte, detrás de las llantas y lo demás, que se queda tal cual.
//   node tools/run.mjs blender/tuning [mallas.json]     (sin archivo, llama a Blender; BLENDER=ruta si no está en su sitio)
import * as THREE from 'three'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib'; import { spawnSync } from 'node:child_process';
import { MeshoptEncoder } from 'meshoptimizer';
import { MeshoptSimplifier } from 'meshoptimizer'; import { write } from '../../src/cars/hornear.js'; import { acabaLlanta } from '../llanta.mjs';
const BIN = 'src/assets/piezas.bin'; let json = process.argv[2];
if (!json) {
  json = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tuning-')), 'mallas.json'); const dir = 'C:/Program Files/Blender Foundation', exe = process.env.BLENDER || (fs.existsSync(dir) ? path.join(dir, fs.readdirSync(dir).sort().at(-1), 'blender.exe') : 'blender');
  const r = spawnSync(exe, ['-b', '--factory-startup', '--python-exit-code', '1', '--python', 'tools/blender/tuning.py', '--', json], { encoding: 'utf8' }); if (r.status !== 0) throw new Error('Blender no ha terminado bien: ' + (r.error?.message || r.stderr || r.stdout).slice(-600));
}
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]); const u8 = zlib.inflateRawSync(fs.readFileSync(BIN)), T = { alas: {}, tiras: {}, tapas: {}, rims: {} }, antes = fs.statSync(BIN).size;
const n0 = u8.readUInt32LE(0), { bufs } = JSON.parse(u8.subarray(4, 4 + n0)), fin = 4 + n0 + (-n0 & 3) + bufs.reduce((m, [o, l]) => Math.max(m, o + l + (-l & 3)), 0); // donde acaba el primer bloque, el de tools/piezas.mjs
const geo = ({ p, n }) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g; };
const ACABADO = { plata: { color: '#a9adb2', rough: .27, metal: .62 }, plomo: { color: '#4a4e54', rough: .3, metal: .7 }, cromo: { color: '#d9dcdf', rough: .16, metal: .85 }, blanco: { color: '#e6e8e8', rough: .32, metal: 0 }, acero: { color: '#8d9196', rough: .32, metal: .9 }, negro: { color: '#16171a', rough: .45, metal: .5 } }; // los mismos que las llantas de tools/piezas.mjs
for (const [id, { tipo, mallas, ...q }] of Object.entries(JSON.parse(fs.readFileSync(json, 'utf8')))) {
  if (tipo === 'llanta') { T.rims[id] = acabaLlanta(id, Object.entries(mallas).map(([m, g]) => [g.p, ACABADO[m]]), { ...q, tris: 9000 }); continue; }
  let x1 = 9, x2 = -9, z1 = 0, n = 0; for (const { p } of Object.values(mallas)) { n += p.length / 9; for (let i = 0; i < p.length; i += 3) { if (p[i + 1] < .012) { x1 = Math.min(x1, p[i]); x2 = Math.max(x2, p[i]); z1 = Math.max(z1, Math.abs(p[i + 2])); } } }
  const L = Object.fromEntries(Object.entries(mallas).map(([m, g]) => [m, geo(g)])); if (tipo === 'wing') T.alas[id] = { ...q, pie: [x1, z1, x2].map(v => +v.toFixed(5)), mallas: L }; else T[tipo === 'strip' ? 'tiras' : 'tapas'][id] = { ...q, mallas: L }; console.log(id.padEnd(16), n, 'triángulos', tipo === 'wing' ? `pie ${x1.toFixed(3)} ${z1.toFixed(3)}` : '');
}
const z = zlib.deflateRawSync(Buffer.concat([u8.subarray(0, fin), write(T)]), { level: 9 }); fs.writeFileSync(BIN, z); console.log(BIN, (antes / 1024).toFixed(0), 'KB ->', (z.length / 1024).toFixed(0), 'KB');
