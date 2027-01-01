// Luces y texturas que tiemblan: con todo parado y la cámara avanzando milímetros, cuenta los puntos de la imagen que saltan de un fotograma al siguiente. Nada debería cambiar más que un pelo.
// node tools/parpadeo.mjs [circuitos] [clima] [calidad] [sitios] [carpeta para las fotos]     COCHES=otro/dist/coches.html para medir otra versión
import { open } from './play.mjs'; import { writeFileSync } from 'fs';
const [, , ids = 'autodromo', clima = 'despejado', cal = 'alto', sitios = '8', fotos = ''] = process.argv; const { b, p } = await open(1280, 720); let peor = 0;
for (const id of ids.split(',')) {
  const r = await p.evaluate(async ([id, clima, cal, sitios]) => {
    let s = 12345; Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const g = __game, gl = g.renderer().getContext(); g.tier(cal); await g.comp().warm(); g.frame(2); await g.start(id, clima); g.frame(4, 1 / 60); const C = g.comp(), cam = g.cam(), sc = g.scene(), T = g.track(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, L = T.len, out = [];
    for (const c of g.cars()) c.root.visible = false; cam.near = .12; cam.fov = 60; cam.clearViewOffset(); cam.updateProjectionMatrix();
    for (let k = 0; k < sitios; k++) {
      const a = T.at(L * (k + .35) / sitios), q = T.at(L * (k + .35) / sitios + 6), dx = q.x - a.x, dz = q.z - a.z, n = Math.hypot(dx, dz), y = a.y + 1.5, px = []; C.cut(); g.sun().refresh(a.x, a.y, a.z);
      for (let i = 0; i < 34; i++) { const t = i * .002; cam.position.set(a.x + dx / n * t, y, a.z + dz / n * t); cam.lookAt(a.x + dx * 9, y + (q.y - a.y) * 9 * .6, a.z + dz * 9); cam.updateMatrixWorld(); g.sun().place(a.x + dx / n * 42, a.y, a.z + dz / n * 42); g.world().update(cam, false); C.render(1 / 60); if (i >= 26) { const d = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, d); px.push(d); } }
      const M = new Uint8Array(W * H); let malos = 0; for (let i = 0; i < W * H; i++) { let m = 0; for (let j = 1; j < px.length - 1; j++) { const v = (q, c) => px[q][i * 4 + c]; for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(v(j - 1, c) - 2 * v(j, c) + v(j + 1, c))); } M[i] = Math.min(255, m * 4); if (m > 24) malos++; } // segunda diferencia: el avance suave no cuenta, el salto de ida y vuelta sí
      const foto = D => { const e = document.createElement('canvas'); e.width = W; e.height = H; const x = e.getContext('2d'), I = x.createImageData(W, H); for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) { const o = (y * W + X) * 4, f = (H - 1 - y) * W + X; for (let c = 0; c < 3; c++) I.data[o + c] = D.length === W * H ? D[f] : D[f * 4 + c]; I.data[o + 3] = 255; } x.putImageData(I, 0, 0); return e.toDataURL('image/png').split(',')[1]; };
      out.push({ k, ppm: malos / W / H * 1e6, a: foto(px.at(-1)), m: foto(M) });
    } return out;
  }, [id, clima, cal, +sitios]);
  const media = r.reduce((a, q) => a + q.ppm, 0) / r.length; peor = Math.max(peor, media); console.log(`${id} ${clima} ${cal}: ${media.toFixed(0)} puntos por millón tiemblan; por sitio ${r.map(q => q.ppm.toFixed(0)).join(' ')}`);
  if (fotos) for (const q of r) for (const t of 'am') writeFileSync(`${fotos}/${id}-${clima}-${q.k}${t}.png`, Buffer.from(q[t], 'base64'));
}
if (peor > 2000) console.log('MAL: tiembla más de 2.000 puntos por millón (la 1.22.4 estaba en 4.274; la 1.22.5, en 894)'); await b.close(); process.exit(peor > 2000 ? 1 : 0);
