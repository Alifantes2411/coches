// Cuenta en cada circuito lo que cabe del ambiente de su país y lo que cruza la pista: node tools/run.mjs vida [circuito…]
import { makeTrack, TRACK_IDS } from '../src/trackdata.js'; import { THEMES } from '../src/themes.js'; import { planLomas } from '../src/lomas.js'; import { planObras } from '../src/obras-pista.js'; import { planVida } from '../src/costumbres.js';
const want = process.argv.slice(2).filter(q => TRACK_IDS.includes(q)); let n = 0, c = 0;
for (const id of want.length ? want : TRACK_IDS) { const T = makeTrack(id), TH = THEMES[id]; if (T.data.street) continue; const kept = [], lomas = planLomas(T, TH); planObras(T, kept, TH, lomas); const p = planVida(T, TH, TH.zone, kept, lomas); n++; if (p?.cruce) c++; console.log(id.padEnd(20), p ? `${p.V.arco.padEnd(11)} ${p.cruce ? (p.cruce.i / T.N).toFixed(3) + ' a los lados ' + p.cruce.X.map(x => x | 0) : 'NO CABE'} · ${p.L.map(q => q.k[0]).join('')}` : 'sin país'); }
console.log(n + ' circuitos, ' + c + ' con algo que cruza');
