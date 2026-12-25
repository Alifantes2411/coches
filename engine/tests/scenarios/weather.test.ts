/** Clima y firmes: tierra, agua, viento y rebufo sobre coches de verdad. */
import { Corridor, FlatGround, SOAKED, SURFACE, SIMULATION, TRACKS, Vehicle, WEATHER, Weather, World, gripMap, materials, puddle, speedProfile, vehicleParams } from '../../index.ts';
import type { GroundSample } from '../../index.ts';
import { near, ok, test } from '../harness.ts';
import { AIDED } from '../rig.ts';

const at = (id: string, seconds = 0): Weather => { const w = new Weather(WEATHER[id], materials, SOAKED); for (let i = 0; i < seconds * 60; i++) w.update(1 / 60); return w; };
/** Coche en una explanada con un firme, un clima y, si se pide, una capa de agua fija. */
function car(o: { weather?: Weather; surface?: number; tyres?: string; speed?: number; water?: number } = {}) {
  const w = o.weather ?? at('despejado'), ground = new FlatGround(w.materials, () => o.surface ?? 0), dry = ground.sample.bind(ground);
  ground.sample = (x, z, h, out: GroundSample) => { dry(x, z, h, out); out.water = o.water ?? 0; };
  const world = new World(ground, SIMULATION.substeps), v = new Vehicle(vehicleParams('c3', o.tyres ? { parts: { tyres: o.tyres } } : undefined), AIDED); v.place(0, 0, 0, ground, o.speed ?? 0); world.add(v);
  const run = (s: number, set: object, until?: () => boolean): number => { Object.assign(world.inputs[0], set); let t = 0; for (; t < s && !until?.(); t += 1 / 240) world.tick(1 / 240); return t; };
  return { v, run };
}
const stop = (o: Parameters<typeof car>[0]): number => { const c = car({ speed: 25, ...o }); c.run(12, { brake: 1, clutch: 1 }, () => c.v.speed < 0.3); return c.v.body.position.x; };

test('frenar en tierra y en mojado cuesta más que en asfalto seco', () => {
  const dry = stop({}), wet = stop({ weather: at('tormenta') }), dirt = stop({ surface: SURFACE.dirt }), mud = stop({ surface: SURFACE.dirt, weather: at('tormenta') });
  ok(wet > dry * 1.15 && dirt > dry * 1.15 && mud > dirt * 1.08, `seco ${dry.toFixed(0)}, mojado ${wet.toFixed(0)}, tierra ${dirt.toFixed(0)}, barro ${mud.toFixed(0)} m`);
});
test('cada goma a lo suyo: la de rally gana en tierra y barro, la slick en asfalto seco y se hunde con lluvia', () => {
  const R = 'Tire_Rally_Gravel', S = 'Tire_Slick_Race', T = 'Tire_Comfort_Standard', rain = () => at('tormenta');
  ok(stop({ surface: 4, tyres: R }) < stop({ surface: 4, tyres: T }) * 0.95, 'tierra'); ok(stop({ surface: 4, tyres: R, weather: rain() }) < stop({ surface: 4, tyres: T, weather: rain() }) * 0.95, 'barro');
  ok(stop({ tyres: R }) > stop({ tyres: T }), 'asfalto seco'); ok(stop({ tyres: S, weather: rain() }) > stop({ tyres: T, weather: rain() }) * 1.1, 'slick con lluvia');
});
test('charco: a poca velocidad se pisa, deprisa se flota, y el dibujo ayuda', () => {
  const float = (speed: number, tyres: string): number => { const c = car({ speed, tyres, water: 3, weather: at('tormenta') }); c.run(0.1, { throttle: 0.2 }); return c.v.tyres[0].floating; };
  ok(float(9, 'Tire_Comfort_Standard') < 0.05, 'despacio'); ok(float(34, 'Tire_Comfort_Standard') > 0.4, `deprisa ${float(34, 'Tire_Comfort_Standard')}`); ok(float(22, 'Tire_Slick_Race') > float(22, 'Tire_Rally_Gravel') + 0.2, 'dibujo');
});
test('el viento cruzado empuja hacia donde sopla y el de cara quita punta', () => {
  const side = car({ speed: 30 }); side.v.wind = { x: 0, y: 0, z: 12 }; side.run(2, { throttle: 0.4 }); ok(side.v.body.position.z > 0.15 && side.v.body.position.z < 12, `${side.v.body.position.z.toFixed(2)} m`);
  const pull = (x: number): number => { const c = car({ speed: 38 }); c.v.wind = { x, y: 0, z: 0 }; c.run(3, { throttle: 0, clutch: 1 }); return c.v.speed; }; ok(pull(-12) < pull(0) && pull(0) < pull(12), 'de cara, sin viento y de cola');
});
test('rebufo: menos resistencia y morro más ligero', () => {
  const free = car({ speed: 38 }), tow = car({ speed: 38 }); tow.v.draft = 0.6; tow.v.wake = 1; for (const c of [free, tow]) c.run(4, { throttle: 1 });
  ok(tow.v.speed > free.v.speed + 0.5, `${free.v.speed.toFixed(1)} y ${tow.v.speed.toFixed(1)} m/s`); ok(tow.v.aero.downFront < free.v.aero.downFront, 'apoyo delantero');
});
test('el suelo se empapa cuando rompe a llover y es siempre igual', () => {
  const a = at('cambiante', 40), b = at('cambiante', 200), c = at('cambiante', 200); ok(a.wet === 0 && a.rain === 0, 'empieza seco'); ok(b.wet > 0.7 && b.water > 0.8, `${b.wet.toFixed(2)}, ${b.water.toFixed(1)} mm`);
  near(b.wet, c.wet, 0); near(b.wind.x, c.wind.x, 0); near(b.materials[0].grip, c.materials[0].grip, 0); ok(b.materials[0].grip < materials[0].grip, 'agarra menos'); near(at('despejado', 60).materials[0].grip, materials[0].grip, 0, 'en seco no cambia nada');
});
test('los charcos cubren solo una parte del suelo', () => { let n = 0; for (let x = 0; x < 300; x++) for (let z = 0; z < 300; z++) if (puddle(x, z) > 0.3) n++; ok(n / 9e4 > 0.02 && n / 9e4 < 0.25, `${(n / 900).toFixed(1)} %`); });
test('tramos de rally: mezclan firmes, tienen saltos y el ritmo baja en tierra', () => {
  const R = Object.values(TRACKS).filter(t => t.rally); ok(R.length >= 3, `${R.length}`);
  for (const d of R) {
    const T = new Corridor(d), dirt = T.dirt.reduce((s, x) => s + x, 0) / T.N; ok(dirt > 0.3 && dirt < 0.9, `${d.name}: ${dirt}`); ok(T.len > (['roja', 'bosque', 'puerto'].includes(d.id) ? 3000 : 2300) && (d.crests?.length ?? 0) > 0, `${d.name}: ${T.len.toFixed(0)} m`); // los del campeonato son más cortos: van tres por torneo
    const tyre = vehicleParams('c3').front.tyre, slow = speedProfile(T, 0.8, 0.6, 75, gripMap(T, tyre, at('tormenta'))), fast = speedProfile(T, 0.8, 0.6, 75); let a = 0, b = 0; for (let i = 0; i < T.N; i++) { a += slow[i]; b += fast[i]; } ok(a < b * 0.97, d.name);
  }
});
test('viento: rachas irregulares, que suben deprisa y se van despacio, sin pasarse', () => {
  const w = new Weather(WEATHER.viento, materials, SOAKED), V: number[] = []; for (let i = 0; i < 240 * 60; i++) { w.update(1 / 60); if (i % 6 === 0) V.push(Math.hypot(w.wind.x, w.wind.z)); }
  const mean = V.reduce((a, b) => a + b) / V.length, top = Math.max(...V), up = Math.max(...V.map((v, i) => v - (V[i - 5] ?? v))), down = Math.max(...V.map((v, i) => (V[i - 5] ?? v) - v)), peaks: number[] = []; V.forEach((v, i) => { if (v > mean * 1.25 && v === Math.max(...V.slice(Math.max(0, i - 15), i + 16))) peaks.push(i / 10); });
  const gaps = peaks.slice(1).map((p, i) => p - peaks[i]); near(mean, 12, 1.8); ok(top > 15 && top < 24, `pico ${top.toFixed(1)} m/s`); ok(up > down * 1.2, `sube ${up.toFixed(1)}, baja ${down.toFixed(1)}`); ok(Math.max(...gaps) > Math.min(...gaps) * 1.8, `entre rachas ${gaps.map(g => g.toFixed(0)).join()}`);
});
