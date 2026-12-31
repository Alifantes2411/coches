// Temporal: en qué puesto acaba el coche del jugador llevado por el piloto automático, y a cuánto del primero
import { Race } from '../src/race.js'; import { makeTrack } from '../src/trackdata.js';
const [tr = 'autodromo', lv = 'normal', w = 'despejado', n = '4'] = process.argv.slice(2), T = makeTrack(tr), P = []; const M = ['clio', 'nopalera', 'verdial', 'akane'];
for (let k = 0; k < +n; k++) { const E = Array.from({ length: 12 }, (_, i) => ({ model: 'clio', player: i === 11 })), R = new Race(T, E, 3, lv, w), me = R.cars.find(c => c.player); R.begin(); let g = 0; while (g++ < 240 * 700 && !R.cars.every(c => c.done)) R.step(1 / 240, R.drive(me, 1 / 240)); const t = c => c.times.reduce((a, b) => a + b, 0); P.push([me.pos, me.times.map(x => +x.toFixed(1)).join('/'), +(t(me) - Math.min(...R.cars.filter(c => c.done).map(t))).toFixed(1)]); }
console.log(tr, lv, w, JSON.stringify(P));
