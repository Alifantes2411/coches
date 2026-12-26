// node tools/run.mjs eje <pista.json>: el eje que de verdad traza el motor con esa pista, un punto cada dos metros. Lo usa recursos/zaragoza.py para medir los anchos donde caen y no donde los pone el plano
import fs from 'node:fs'; import { Corridor } from '../engine/index.ts';
const T = new Corridor(JSON.parse(fs.readFileSync(process.argv[2]))); console.log(JSON.stringify([...T.x].map((x, i) => [+x.toFixed(3), +T.z[i].toFixed(3)])));
