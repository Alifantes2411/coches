// Carrera completa solo de IA:  node tools/run.mjs sim [circuito] [vueltas]
import { SIMULATION, CARS } from '../engine/index.ts'; import { makeTrack } from '../src/trackdata.js'; import { Race } from '../src/race.js';
const T = makeTrack(process.argv[2]), laps = +process.argv[3] || 3, dt = 1 / SIMULATION.tickRate, ids = Object.keys(CARS).filter(c => CARS[c].real), R = new Race(T, ids.map((model, i) => ({ model, rank: Math.min(6, i) })), laps); R.begin();
let hits = 0, off = 0, swaps = 0, po = ''; const last = ids.map(() => 0), t0 = Date.now(), offBy = {}, res = {};
while (R.cars.some(c => !c.done) && R.t < 700) { R.step(dt, {}); R.cars.forEach((c, i) => { if (c.v.hit > .15 && last[i] <= .15) hits++; last[i] = c.v.hit; if (c.v.off) { off += dt; offBy[c.v.id] = (offBy[c.v.id] || 0) + dt; } if (!Number.isFinite(c.v.x + c.v.vx)) throw new Error('NaN ' + c.v.id); }); const o = R.order.map(c => c.v.id).join(); if (o !== po) { swaps++; po = o; } }
const ms = Date.now() - t0; console.log(`${T.data.name} ${T.len.toFixed(0)} m · carrera ${R.t.toFixed(1)} s · toques ${hits} · fuera ${off.toFixed(1)} s ${JSON.stringify(offBy)} · adelantamientos ${swaps} · ${(ms / (R.t + 6) / 60).toFixed(2)} ms de física por fotograma a 60 fps`);
for (const c of R.order) console.log(' ', c.pos, c.v.id.padEnd(7), c.times.map(t => t.toFixed(2)).join(' '), '| total', c.total.toFixed(1));
