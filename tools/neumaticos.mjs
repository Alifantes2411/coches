// Compara neumáticos dando vueltas en solitario:  node tools/run.mjs neumaticos <circuito> [coche] [ritmo 0..1] [vueltas]
import { COMPONENTS } from '../engine/index.ts'; import { makeTrack } from '../src/trackdata.js'; import { Race } from '../src/race.js';
const [, , track = 'autodromo', model = 'c3', pace = '.94', laps = '3'] = process.argv, T = makeTrack(track), dt = 1 / 240;
for (const id of Object.keys(COMPONENTS).filter(k => COMPONENTS[k].slot === 'tyres' && (!process.argv[6] || k.includes(process.argv[6])))) {
  const R = new Race(T, [{ model, rank: 0, build: { parts: { tyres: id } } }], +laps, 'hard', +pace), c = R.cars[0], t = c.v.sim.tyres, H = [0, 0, 0], M = []; R.begin(); let off = 0, n = 0, next = 0;
  while (R.t < 420 && !c.done) { R.step(dt, {}); if (R.state === 'race') { n++; if (c.v.off) off += dt; H[0] += t[0].condition(); if (R.t >= next) { M.push(`${Math.max(...t.map(q => q.surfaceTemp)).toFixed(0)}/${Math.max(...t.map(q => q.coreTemp)).toFixed(0)}`); next += 25; } } }
  console.log(`${id.slice(5).padEnd(18)} ${c.times.map(x => x.toFixed(2)).join('  ')} | fuera ${off.toFixed(1)} s | estado medio ${(H[0] / n).toFixed(3)} | desgaste ${t.map(q => (q.wear * 100).toFixed(1)).join(" ")} % | °C ${M.join(' ')}`);
}
