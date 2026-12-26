// Carrera en arcade con siete rivales y sus toques, llevada como con teclado (todo o nada) y como con mando: nadie debe dar la vuelta sin tirar del freno de mano. node tools/run.mjs derrapes [circuito…]
import { Race } from '../src/race.js'; import { makeTrack, speedProfile } from '../src/trackdata.js'; import { RIVAL } from '../src/conduccion.js';
const H = 1 / 240, D = 180 / Math.PI, cl = (v, a, b) => Math.max(a, Math.min(b, v)), SECS = 60, ARC = { ...RIVAL, angle: 34 / D, ease: 1 }, FIELD = ['c3', 'verdial', 'delta', 'rovente', 'clio', 'mudejar', 'norrsken'], where = process.argv.slice(2); let bad = 0;
function pilota(T, c, keys) { // reacciona con 0,15 s de retraso; el teclado sube y baja como en src/input.js
  const v = c.v, p = v.p, S = v.pr.s, sp = Math.max(0, v.vx), prof = c.hprof ||= speedProfile(T, p.grip * 1.06, p.stop * .86, 75), i = Math.floor((S + 6 + sp * .45) / T.ds) % T.N, off = T.racing.off[i], x = T.x[i] - T.tz[i] * off - v.x, z = T.z[i] + T.tx[i] * off - v.z, f = [Math.cos(v.th), Math.sin(v.th)], lx = x * f[0] + z * f[1], ly = -x * f[1] + z * f[0];
  const q = c.queue ||= []; q.push(cl(Math.atan(2 * p.L * ly / (lx * lx + ly * ly)) * 1.1 / v.steerLimit(), -1.3, 1.3)); const u = q.length > 36 ? q.shift() : 0, e = prof[Math.floor((S + sp * .15) / T.ds) % T.N] - sp; c.st ??= c.gas = c.brk = 0; c.on = e > 1 ? 1 : e < 0 ? 0 : c.on;
  if (keys) { const k = Math.abs(u) > .35 ? Math.sign(u) : 0, r = !k ? 5 : c.st && Math.sign(c.st) !== k ? 7 : 2.6; c.st += cl(k - c.st, -r * H, r * H); c.gas = cl(c.gas + (c.on ? 4.5 : -8) * H, 0, 1); c.brk = cl(c.brk + (e < -1.5 ? 4.5 : -9) * H, 0, 1); }
  else { c.st += cl(cl(u, -1, 1) - c.st, -8 * H, 8 * H); c.gas = c.on; c.brk = e < -1.5 ? cl(-e * .3, 0, 1) : 0; }
  return { throttle: c.gas, brake: c.brk, steer: c.st };
}
for (const id of where.length ? where : ['zaragoza', 'autodromo', 'costa']) { const T = makeTrack(id); let spins = 0, hits = 0, drift = 0, far = 1e9;
  for (const keys of [true, false]) for (const model of ['c3', 'rovente', 'saetta']) { const R = new Race(T, [...FIELD.map((model, rank) => ({ model, rank })), { model, player: true }], 99, 'hard', undefined, ARC), c = R.cars.find(q => q.player); R.begin(); let on = false, hit = 0;
    for (let i = 0; i < 240 * SECS; i++) { R.step(H, pilota(T, c, keys)); const v = c.v, b = Math.abs(Math.atan2(v.vy, v.vx)) * D; if (v.hit > .35 && hit <= .35) hits++; hit = v.hit; if (v.sim.arcade.side) drift += H; if (v.speed > 5 && b > 100) { if (!on) spins++; on = true; } else if (b < 30) on = false; } far = Math.min(far, c.v.prog); }
  const ok = spins <= 1 && far > 700; if (!ok) bad++; console.log(ok ? 'OK  ' : 'FALLO', `${id}: seis carreras de ${SECS} s, ${hits} golpes, ${drift.toFixed(0)} s derrapando y ${spins} vueltas; el que menos anda, ${(far / 1000).toFixed(1)} km`); }
console.log(bad ? `${bad} FALLOS` : 'TODO OK'); process.exitCode = bad ? 1 : 0;
