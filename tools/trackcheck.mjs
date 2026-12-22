import { makeTrack, speedProfile } from '../src/trackdata.js'; import fs from 'fs';
console.time('t'); const T = makeTrack(); console.timeEnd('t'); const v = speedProfile(T, 0.95, 0.85);
let kmax = 0, gm = 0, tm = 0; for (let i = 0; i < T.N; i++) { kmax = Math.max(kmax, Math.abs(T.k[i])); gm = Math.max(gm, Math.abs(T.grade[i])); tm += T.ds / Math.min(46, v[i]); }
console.log('len', T.len.toFixed(0), 'N', T.N, 'Rmin', (1 / kmax).toFixed(1), 'grade', gm.toFixed(3), 'lap~', tm.toFixed(1), 'vmin', Math.min(...v) * 3.6);
fs.writeFileSync(process.argv[2], JSON.stringify({ x: [...T.x], z: [...T.z], tx: [...T.tx], tz: [...T.tz], off: [...T.racing.off], bL: [...T.bL], bR: [...T.bR], g: [...T.gravel], kb: [...T.kerb], v: [...v], y: [...T.y] }));
