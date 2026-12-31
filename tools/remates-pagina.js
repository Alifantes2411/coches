// Lo que se ejecuta en el navegador para tools/remates.mjs: monta faldón y embellecedor juntos y mide si rozan la rueda o el suelo.
import './blender/juego.js';
import { loadModel, modelOf, dropModel } from '../src/cars/car.js'; import { TALLER } from '../src/cars/tuning.js';
window.junta = async (id, F, A) => { await loadModel(id); const T = modelOf(id), M = TALLER.measure(T), S = T.spec, out = []; const R = S.wheelR || .3, z1 = S.track + (S.tyreW || .2) / 2, z0 = z1 - (S.tyreW || .2);
  for (const f of F) for (const a of A) { M.mal = ''; M.tips = 'serie'; M.union = null; M.aletas = true; const P = [[], []]; TALLER.MAKE.skirts[f](M, s => P[0].push(s.geo())); if (M.mal) { M.mal = ''; continue; } TALLER.MAKE.arches[a](M, s => P[1].push(s.geo())); let roce = 0, bajo = 9, malos = 0;
    for (const g of P[1]) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 3) { const [x, y, z] = [p[i], p[i + 1], Math.abs(p[i + 2])]; if (!Number.isFinite(x + y + z)) malos++; if (x < S.arch[0].x && x > S.arch[1].x) bajo = Math.min(bajo, y); if (z > z0 - .005 && z < z1 + .005) S.arch.forEach((q, k) => { if (Math.hypot(x - q.x, y - R) < R + (k ? 0 : .006)) roce++; }); } }
    let abajo = 9; for (const g of P[0]) { const p = g.attributes.position.array; for (let i = 1; i < p.length; i += 3) abajo = Math.min(abajo, p[i]); }
    if (malos || roce > 6 || bajo < abajo - .006 && bajo < M.yS - .05) out.push(`${f}+${a}: ${malos ? 'números ' + malos : ''} ${roce > 6 ? 'roce ' + roce : ''} ${bajo < abajo - .006 && bajo < M.yS - .05 ? 'bajo ' + bajo.toFixed(3) + '/' + abajo.toFixed(3) : ''}`); }
  M.union = null; M.aletas = false; dropModel(id); return out; };
