// Huella de la conducción realista: mismas carreras, mismas cifras hasta el último decimal. node tools/run.mjs huella-fisica
// Sirve para comprobar que un cambio en otro modo de conducción no toca este.
import { Race } from '../src/race.js'; import { makeTrack } from '../src/trackdata.js';
const HEX = new Float64Array(1), BYTES = new Uint8Array(HEX.buffer); let h = 0x811c9dc5; const add = x => { HEX[0] = x; for (const b of BYTES) h = Math.imul(h ^ b, 16777619) >>> 0; };
for (const [track, weather, cars] of [['autodromo', 'despejado', ['c3', 'delta', 'mini', 'corsa']], ['bosque', 'lluvia', ['p206', 'delta', 'polo', 'punto']]]) {
  const R = new Race(makeTrack(track), cars.map((model, i) => ({ model, player: !i, rank: i })), 1, 'normal', weather); R.begin();
  for (let n = 0; n < 240 * 34; n++) { const t = n / 240, me = R.cars[0], line = R.drive(me, 1 / 240); R.step(1 / 240, t % 9 < 6 ? { throttle: line.throttle, brake: line.brake, steer: Math.max(-1, Math.min(1, line.delta / me.v.steerLimit())), hand: t % 9 > 5.8 } : { throttle: line.throttle, brake: line.brake, delta: line.delta }); if (n % 24 === 0) for (const c of R.cars) { const b = c.v.sim.body; add(b.position.x); add(b.position.z); add(b.velocity.x); add(c.v.sim.yawRight); } }
  console.log(track.padEnd(10), R.cars.map(c => c.v.prog.toFixed(2)).join('  '), h.toString(16));
}
