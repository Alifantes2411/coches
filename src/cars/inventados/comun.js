// Lo que comparten todos los coches inventados: cabinas, piloto, llantas y mecánica a la vista. Solo lo usa tools/hornear.mjs; montar.js lo coloca en cada coche.
import * as THREE from 'three';
import { buildBody } from '../body.js';
import { buildInterior } from '../interior.js';
import { driverTemplate } from '../driver.js';
import { buildGuts } from '../guts.js';
import { buildWheel, REF } from '../wheel.js';
import { pack } from '../paint.js';
import { makeSpec } from './fabrica.js';
import { CABINS, lookOf } from './cabinas.js';
import { RIMS } from './caras.js';
const dummy = (body, g) => makeSpec({ id: 'x', brand: 'kronwerk', maker: 'x', model: 'x', name: 'x', year: 2000, body, color: '#888', motor: { k: 'a' }, plate: 'X', g });
/** Carrocería de muestra con la cabina en el origen: solo para medir. */
function shell(cab, doors) { const s = dummy(doors === 5 ? 'compacto' : 'tres', { cab, W: .818, cy: 0, hip: 0, doors: doors === 5 ? 5 : 3 }), B = buildBody({ ...s, cell: .05, cellLow: .08, fine: [] }), X = s.cx; return { hit(v, a, b) { const h = v === 'top' || v === 'side' ? B.hit(v, a + X, b) : B.hit(v, a, b); return h && [h[0] - X, h[1], h[2]]; } }; }
const seat = { dash: { x: .52, y: .945 }, eye: [-.19, 1.190, -.35], beltY: .91 };
export function bakeCabin(id) { const [cab, d] = CABINS[id], look = lookOf(id), I = buildInterior({ id: 'cabina', brand: 'kronwerk', look, dial: look.dial, ...seat, rugL: cab === 'clasica' ? 2.15 : 0 }, shell(cab, d)); return { group: I.group, steer: I.steer, lever: I.lever, mirror: I.mirror, roof: I.roof, trim: I.trim }; }
/** Colores de mentira: al cargar se cambian por los de la marca. */
export const SUIT = ['#ff00ff', '#00ffff'];
export function bakeCommon(cabin) {
  cabin.group.updateMatrixWorld(true); const driver = driverTemplate({ id: 'x', suit: SUIT, ...seat }, cabin.steer.matrixWorld.clone(), cabin.lever), s = dummy('compacto', {}), B = buildBody({ ...s, cell: .05, cellLow: .08, fine: [] }), lid = x => B.hit('top', x, .1)[1] - .075;
  const guts = pack(buildGuts({ ...s, twin: 0 }, B).map(([g, f]) => { g.computeBoundingBox(); return [g, { ...f, part: g.boundingBox.min.x + g.boundingBox.max.x > 0 ? 0 : 1 }]; })), rims = {};
  for (const k in RIMS) { const w = buildWheel({ wheelR: .31, tyreW: REF.w, rimR: REF.r, rim: RIMS[k] }); rims[k] = { near: w.near, far: w.far, cover: w.cover.map(v => Math.round(v * 1e3) / 1e3) }; }
  return { driver, rims, guts: { geo: guts.geo, range: guts.range, ref: [B.hit('front', .3, .48)[0], B.hit('rear', .3, .50)[0], s.axle, Math.min(lid(s.axle + .02), lid(s.axle + .28) + .02)] } };
}
export { THREE };
