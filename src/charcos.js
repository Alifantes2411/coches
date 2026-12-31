// Por dónde pasan los rivales cuando hay charcos: se apartan lo justo de la trazada para pisar menos agua honda. Se calcula una vez por circuito. Sin dependencias gráficas.
import { puddle } from '../engine/index.ts';
const MAS = 1.3, PASO = .325, GIRA = 16; // lo más que se apartan (m), de cuánto en cuánto se mira y metros que tardan en moverse de lado
/** Metros a un lado de la trazada en cada muestra. */
function traza(T) {
  const { N } = T, off = T.racing.off, want = new Float32Array(N), out = new Float32Array(N), q = { x: 0, z: 0 }, n = Math.max(1, Math.round(GIRA / T.ds)); for (let i = 0; i < N; i++) {
    const lim = T.room[i] - 1.4; let best = 1e9; for (let d = -MAS; d <= MAS + 1e-6; d += PASO) { const l = off[i] + d; if (Math.abs(l) > lim) continue; let k = Math.abs(d) * .10; for (const r of [-.75, .75]) { const p = T.at(i * T.ds, l + r); k += puddle(p.x, p.z); } if (k < best - 1e-6) { best = k; want[i] = d; } } }
  let s = 0; for (let j = -n; j <= n; j++) s += want[(j + N) % N]; for (let i = 0; i < N; i++) { out[i] = s / (2 * n + 1); s += want[(i + n + 1) % N] - want[(i - n + N) % N]; } return out;
}
/** Lo que se aparta en el punto `i` con esa hondura de agua (mm). */
export function esquiva(T, i, water) { return (T.charcos ||= traza(T))[i] * Math.min(1, (water - .5) / 1.2); }
