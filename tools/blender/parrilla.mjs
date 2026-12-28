// Parrilla de 12 con los coches ACTUALES y con los NUEVOS en las mismas condiciones (misma escena, luz, cámara de carrera y reparto de detalle): triángulos, llamadas y tiempo por fotograma.
// uso: node tools/blender/parrilla.mjs "id id … (12)" [carpeta para las fotos] [pasadas]
import { abre } from './banco.mjs'; import fs from 'node:fs'; import path from 'node:path';
const RAIZ = path.resolve(import.meta.dirname, '../..'), ids = process.argv[2].trim().split(/[ ,]+/).slice(0, 12), dir = process.argv[3], N = +(process.argv[4] ?? 10), b64 = f => fs.readFileSync(path.join(RAIZ, 'src/assets', f)).toString('base64');
const B = await abre({ ancho: 1280, alto: 720, entrada: 'tools/blender/compara.js', cabeza: ['piezas.bin', ...fs.readdirSync(path.join(RAIZ, 'src/assets/coches')).filter(f => /-/.test(f)).map(f => 'coches/' + f)].map(f => `<script type="text/plain" id="coche-${path.basename(f, '.bin')}">${b64(f)}</script>`).join('') });
await B.p.evaluate(G => { window.GARAJE = { ...window.GARAJE, ...G }; }, Object.fromEntries(ids.map(i => [i, b64(`coches/${i}.bin`)])));
const mide = q => B.p.evaluate(async ([ids, q, N]) => {
  const g = new THREE.Group(), T = {}, en = k => [(k % 2) * 3.6 - 1.8, -(k >> 1) * -8 - (k % 2) * 4], cam0 = [-1.8, 2.05, -6.4], C = [], t0 = performance.now();
  for (let k = 0; k < 12; k++) {       // el jugador va el último: tiene delante a los otros once, a 4, 8, 12… metros
    const [x, z] = en(k), d = Math.hypot(x - cam0[0], cam0[1], z - cam0[2]), i = ids[k % ids.length];
    if (q === 'actual') { const c = await viejoSuelto(i); c.root.position.set(x, 0, z); c.root.rotation.y = -Math.PI / 2; c.interior.visible = !k || d < 11; c.setFar(!!k && d > 15); g.add(c.root); }
    else { const [comp, lig] = await nuevoSuelto(i, k ? d > 15 ? 2 : 1 : 0); const c = comp ?? lig; c.raiz.position.set(x, 0, z); g.add(c.raiz); }
  }
  T.montar = Math.round(performance.now() - t0); solo(g); const sol = esc.children.find(o => o.isDirectionalLight), S = sol.shadow.camera; Object.assign(S, { left: -16, right: 16, top: 48, bottom: -16, far: 60 }); S.updateProjectionMatrix();
  cam.position.fromArray(cam0); cam.fov = 58; cam.updateProjectionMatrix(); cam.lookAt(-1.2, .9, 8); const gl = r.getContext(), px = new Uint8Array(4), una = () => { r.info.reset(); const a = performance.now(); r.render(esc, cam); const b = performance.now(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [b - a, performance.now() - a]; };
  for (const [n, som] of [['sinSombras', false], ['conSombras', true]]) { r.shadowMap.autoUpdate = som; sol.castShadow = som; una(); una(); const L = []; for (let i = 0; i < N; i++) L.push(una()); const med = k => +L.map(l => l[k]).sort((a, b) => a - b)[N >> 1].toFixed(1); T[n] = { triangulos: r.info.render.triangles, llamadas: r.info.render.calls, preparar: med(0), total: med(1) }; }
  T.geometrias = r.info.memory.geometries; return T;
}, [ids, q, N]);
const R = {}; for (const q of ['actual', 'nuevo', 'actual', 'nuevo']) { const t = await mide(q); R[q] = R[q] ? { ...t, sinSombras: { ...t.sinSombras, total: Math.min(t.sinSombras.total, R[q].sinSombras.total) }, conSombras: { ...t.conSombras, total: Math.min(t.conSombras.total, R[q].conSombras.total) }, montar: R[q].montar } : t; if (dir) await B.foto(`${dir}/parrilla_${q}.png`); }
for (const q in R) console.log(q, JSON.stringify(R[q]));
const e = [...new Set(B.errores)].filter(q => !/ReadPixels|404/.test(q)); if (e.length) console.log(e.slice(0, 5).join('\n')); await B.cierra();
