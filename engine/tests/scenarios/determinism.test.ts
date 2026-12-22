import { FixedLoop } from '../../simulation/fixedLoop.ts';
import { newVisualState } from '../../simulation/transform.ts';
import { parseCsv, toCsv } from '../../telemetry/export.ts';
import { near, ok, test } from '../harness.ts';
import { rig } from '../rig.ts';

function drive(o = {}) {
  const r = rig('rwd300', { seconds: 12, ...o });
  r.run(4, { throttle: 1 }); r.run(2, { throttle: 0.4, steerAngle: 0.04 }); r.run(2, { throttle: 0, brake: 0.8, steerAngle: 0 });
  return r;
}
const hash = (r: ReturnType<typeof rig>): string => { let h = 2166136261; for (const c of toCsv(r.log, 7)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(16); };

test('dos ejecuciones iguales dan exactamente lo mismo', () => { const a = hash(drive()), b = hash(drive()); ok(a === b, `${a} ≠ ${b}`); });
test('converge: 240 Hz×2 y 360 Hz×4 acaban casi en el mismo sitio', () => {
  const a = drive().vehicle.body.position, b = drive({ rate: 360, substeps: 4 }).vehicle.body.position;
  near(Math.hypot(a.x - b.x, a.z - b.z), 0, 1.2, 'separación');
});
test('el resultado no depende del FPS', () => {
  const run = (fps: number): number => { let n = 0; const l = new FixedLoop(240, 1000, () => { n++; }); for (let i = 0; i < fps * 5; i++) l.advance(1 / fps); return n; };
  near(run(30), 1200, 1); near(run(60), 1200, 1); near(run(144), 1200, 1);
});
test('un tirón largo no bloquea el bucle', () => { let n = 0; const l = new FixedLoop(240, 24, () => { n++; }); l.advance(3); ok(n === 24 && l.dropped > 2.8, `${n}`); });
test('interpolación: alpha 0 y 1 devuelven los dos ticks', () => {
  const { world, run } = rig('rwd300', { speed: 30 }); run(0.5, {}); const o = newVisualState(), t = world.transforms[0];
  t.interpolate(0, o); near(o.position.x, t.prev.position.x, 1e-12); t.interpolate(1, o); near(o.position.x, t.curr.position.x, 1e-12);
  t.interpolate(0.5, o); near(o.position.x, (t.prev.position.x + t.curr.position.x) / 2, 1e-9);
});
test('la telemetría va y vuelve en CSV', () => { const { log } = drive(), c = parseCsv(toCsv(log, 50)); ok(c.names.length === log.channels.length + 1 && c.rows.every(r => r.every(Number.isFinite)), 'CSV'); });
