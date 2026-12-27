// Hoja «coche actual / coche nuevo» con el mismo golpe: `node tools/blender/compara.mjs praline salida.png [carpeta]`
import { abre } from './banco.mjs'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const RAIZ = path.resolve(import.meta.dirname, '../..'), [id, dir] = process.argv.slice(2), casos = process.argv[4]?.split(',');
const B = await abre({ ancho: 900, alto: 506, entrada: 'tools/blender/compara.js', cabeza: ['piezas.bin', ...fs.readdirSync(path.join(RAIZ, 'src/assets/coches')).filter(f => f === `${id}.bin` || /-/.test(f)).map(f => 'coches/' + f)].map(f => `<script type="text/plain" id="coche-${path.basename(f, '.bin')}">${fs.readFileSync(path.join(RAIZ, 'src/assets', f)).toString('base64')}</script>`).join('') });
const G = {
  serie: ['f34', null, null], serie2: ['r34', null, null],
  muro: ['f34', m => ({ punto: [0, .5, m.morro], direccion: [0, 0, -1], forma: 'muro' }), { x: 1, z: 0, nx: -1, nz: 0 }],
  solape: ['f34', m => ({ punto: [m.ancho * .5, .5, m.morro], direccion: [0, 0, -1], forma: { tipo: 'coche', a: .32, b: .45, k: 1.25 } }), { x: 1, z: -.6, nx: -1, nz: 0 }],
  poste: ['f34', m => ({ punto: [.12, .5, m.morro], direccion: [0, 0, -1], forma: 'poste' }), { x: 1, z: -.12, nx: -1, nz: 0 }],
  lateral: ['costado', m => ({ punto: [m.ancho / 2, .55, .05], direccion: [-1, 0, 0], forma: 'coche' }), { x: 0, z: -1, nx: 0, nz: 1 }],
  alcance: ['r34', m => ({ punto: [.1, .55, m.zaga], direccion: [0, 0, 1], forma: 'coche' }), { x: -1, z: -.1, nx: 1, nz: 0 }],
  roce: ['costado', m => ({ punto: [m.ancho / 2, .62, .2], direccion: [-1, 0, 0], largo: 2.6, alto: .09, roce: 1 }), { x: .1, z: -1, nx: 0, nz: 1 }],
};
const F = JSON.parse(fs.readFileSync(path.join(RAIZ, `modelos/coches/${id}.json`))), Z = F.medidas.largo / 4.0; await B.p.evaluate(i => trae(i), id); fs.mkdirSync(dir, { recursive: true });
for (const [k, [v, g, h]] of Object.entries(G)) { if (casos && !casos.includes(k)) continue; for (const dv of h ? [6, 14] : [0]) {
  const roce = k === 'roce', a = await B.p.evaluate(async ([id, h, v, z]) => { const ms = await viejo(id, h); foto(v, z); return { ms, ...foto(v, z), ...viejoCuenta(id) }; }, [id, h && { ...h, dv: roce ? dv * .14 : dv }, v, Z]); await B.foto(`${dir}/${id}_${k}${dv || ''}_actual.png`);
  const n = await B.p.evaluate(([id, F, g, v, z, dv]) => { const c = coches[id], mundo = new THREE.Group(); window.dd?.repara(); mundo.add(c.raiz); solo(mundo); const d = window.dd = new D.Destruccion(c, { ficha: F, mundo }); let ms = 0; if (g) { d.calienta(1e9); const q = new Function('m', `return (${g})(m)`)(F.medidas), t = performance.now(); q.roce ? d.roce({ ...q, fuerza: dv / 14 }) : d.golpe({ ...q, dv }); ms = performance.now() - t; for (let i = 0; i < 240; i++) d.paso(1 / 60); } return { ms: +ms.toFixed(1), ...foto(v, z), ...c.cuenta() }; }, [id, F, g?.toString() ?? null, v, Z, dv]); await B.foto(`${dir}/${id}_${k}${dv || ''}_nuevo.png`);
  console.log(id, k, dv, 'actual', JSON.stringify(a), 'nuevo', JSON.stringify(n));
} }
const e = [...new Set(B.errores)].filter(q => !/ReadPixels/.test(q)); if (e.length) console.log(e.join('\n')); await B.cierra();
