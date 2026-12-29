// Mide lo difícil que es cada circuito, de 0 a 100, y lo guarda en src/assets/dificultad.json: con eso se reparten los torneos por categorías (src/mundo.js). node tools/run.mjs dificultad
// Cuenta cuánto se gira por kilómetro, lo cerradas que son las curvas, lo estrecha que es la calzada, las cuestas, si hay muros o tierra y lo largo que es de aprender.
import fs from 'node:fs'; import { TRACKS } from '../engine/index.ts'; import { makeTrack } from '../src/trackdata.js'; import { COUNTRIES, URBAN } from '../src/paises.js';
const out = [], extra = [], ang = v => Math.atan2(Math.sin(v), Math.cos(v));
for (const id of [...COUNTRIES.flatMap(c => c.tracks.map(t => t[0])), ...URBAN.map(u => u.id), ...Object.keys(TRACKS).filter(id => TRACKS[id].base)]) {
  const T = makeTrack(id), D = TRACKS[id], n = Math.round(T.len / 5), P = Array.from({ length: n }, (_, i) => T.at(i * T.len / n, 0)); let turn = 0, tight = 0, slope = 0, wide = 0; // cada 5 m
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], d = Math.abs(ang(Math.atan2(b.tz, b.tx) - Math.atan2(a.tz, a.tx))); turn += d; if (d > 5 / 45) tight++; slope += Math.abs((b.y ?? 0) - (a.y ?? 0)); wide += T.w?.[Math.floor(i / n * T.w.length)] ?? T.half; }
  const km = T.len / 1000; (D.base ? extra : out).push({ id, km, turn: turn / km, tight: tight * 5 / T.len, slope: slope / T.len, half: wide / n, street: D.street ? 1 : 0, dirt: D.rally ? 1 : 0 });
}
const rank = k => { const S = out.map(q => q[k]).sort((a, b) => a - b); return q => S.filter(v => v < q[k]).length / (S.length - 1); }, R = Object.fromEntries(['km', 'turn', 'tight', 'slope', 'half'].map(k => [k, rank(k)]));
for (const q of [...out, ...extra]) q.v = 26 * R.turn(q) + 22 * R.tight(q) + 18 * (1 - R.half(q)) + 12 * R.slope(q) + 8 * R.km(q) + 14 * q.street + 10 * q.dirt;
const a = Math.min(...out.map(q => q.v)), b = Math.max(...out.map(q => q.v)); out.push(...extra); /* las variantes se puntúan con la misma vara, sin mover a los demás */ out.sort((p, q) => p.v - q.v); for (const q of out) { q.v = Math.max(0, Math.min(100, Math.round((q.v - a) / (b - a) * 100))); console.log(String(q.v).padStart(3), q.id.padEnd(14), `${q.km.toFixed(1)} km, ${q.turn.toFixed(1)} rad/km, ${(q.tight * 100).toFixed(0)} % cerrada, media calzada ${q.half.toFixed(1)}`); }
fs.writeFileSync('src/assets/dificultad.json', JSON.stringify(Object.fromEntries(out.map(q => [q.id, q.v]).sort())) + '\n');
