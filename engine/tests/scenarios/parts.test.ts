/** Piezas en marcha: comprueba que cada una se nota como debe en la pista de pruebas. */
import { CARS, type Build } from '../../index.ts';
import { assemble } from '../../data/assembly.ts';
import type { CarData } from '../../data/schema.ts';
import { Engine } from '../../physics/drivetrain/engine.ts';
import { RPM_TO_RAD } from '../../physics/math/scalar.ts';
import { ok, test } from '../harness.ts';
import { AIDED, RAW, rig } from '../rig.ts';

const add = (id: string, engine: string, drive: CarData['drive'], hp: number, nm: number): string => {
  const ev = engine.startsWith('Electric');
  CARS[id] = { ...CARS.c3, id, drive, stock: { ...CARS.c3.stock, engine, gearbox: ev ? 'Gearbox_EV_Direct' : 'Gearbox_6MT_Stock' }, engine: { baseHorsepower: hp, baseTorqueNm: nm, displacementL: ev ? 0 : 2 } };
  return id;
};
const stop = (id: string, parts: Build['parts']): number => { const r = rig(id, { speed: 100 / 3.6, build: { parts } }); r.run(8, { brake: 1, clutch: 1 }, () => r.vehicle.speed < 0.3); return r.vehicle.body.position.x; };
const sprint = (id: string, parts: Build['parts'] = {}, assists = AIDED) => {
  const r = rig(id, { build: { parts }, assists }); r.run(1, {}); r.run(30, { throttle: 1 }, () => r.vehicle.speed > 100 / 3.6); return { time: r.world.time - 1, r };
};
/** Segundos hasta el 90 % del par a régimen fijo tras pisar a fondo. */
const spool = (c: CarData, rpm: number, parts: Build['parts'] = {}): number => {
  const p = assemble(c, { parts }).engine, e = new Engine(p); e.speed = rpm * RPM_TO_RAD;
  for (let i = 0; i < 4000; i++) if (e.update(1, true) > p.torque.at(e.speed) * 0.9) return i / 480; return 9;
};

test('el turbo antiguo tarda en soplar, el moderno menos y el atmosférico responde al momento', () => {
  add('t_old', 'Turbo_OldSchool_Lag', 'FWD', 180, 260); add('t_twin', 'Turbo_Modern_TwinScroll', 'FWD', 180, 270); add('t_ev', 'Electric_EV_Single', 'FWD', 150, 250);
  const na = spool(CARS.c3, 3500), old = spool(CARS.t_old, 3500), twin = spool(CARS.t_twin, 3500), kit = spool(CARS.c3, 3500, { turbo: 'Turbo_Kit_HighBoost' }), ev = spool(CARS.t_ev, 3500);
  ok(na < 0.25 && old > 1 && twin < old * 0.5 && twin > na && kit > 0.8 && ev < 0.1, `${na} ${old} ${twin} ${kit} ${ev}`);
  ok(spool(CARS.c3, 3500, { airFilter: 'AirFilter_Sport' }) < na, 'el filtro mejora la respuesta');
});
test('todos los motores arrancan, cambian y pasan de 100 km/h', () => {
  add('t_diesel', 'Diesel_Turbo', 'FWD', 130, 310); add('t_hybrid', 'Hybrid_HEV_PHEV', 'FWD', 140, 190); add('t_vvl', 'NA_HighRev_VVL', 'RWD', 180, 180); add('t_v6', 'NA_Large_V6_V8', 'RWD', 230, 300); add('t_ev2', 'Electric_EV_Dual', 'AWD', 280, 450);
  const T = Object.fromEntries(['t_old', 't_twin', 't_ev', 't_diesel', 't_hybrid', 't_vvl', 't_v6', 't_ev2'].map(id => { const { time, r } = sprint(id); ok(time > 3 && time < 13, `${id}: ${time.toFixed(1)} s`); ok(Math.abs(r.vehicle.body.position.z) < 2.5, `${id} no sigue recto`); return [id, time]; }));
  ok(T.t_ev2 < T.t_v6 && T.t_v6 < T.t_diesel, JSON.stringify(T));
});
test('el eléctrico se queda quieto sin gas, no cambia de marcha y recupera energía al soltar', () => {
  const r = rig('t_ev'); r.run(3, {}); ok(r.vehicle.speed < 0.2, `se mueve solo a ${r.vehicle.speed}`);
  r.run(12, { throttle: 1 }); const v = r.vehicle.speed, used = r.vehicle.engine.consumed; ok(r.vehicle.gearbox.gear === 1 && used > 0, `marcha ${r.vehicle.gearbox.gear}`);
  r.run(4, { throttle: 0 }); ok(r.vehicle.speed < v - 3 && r.vehicle.engine.consumed < used, `retención ${v} → ${r.vehicle.speed}, batería ${used} → ${r.vehicle.engine.consumed}`);
});
test('mejores frenos paran antes, y con buena goma aún más', () => {
  const street = stop('c3', {}), sport = stop('c3', { brakes: 'Brakes_Sport_Slotted' }), big = stop('c3', { brakes: 'Brakes_BigBrake_4Piston' }), semi = stop('c3', { brakes: 'Brakes_BigBrake_4Piston', tyres: 'Tire_SemiSlick_Track' });
  ok(sport < street - 1 && big < street - 1 && semi < sport - 2, `${street.toFixed(1)} ${sport.toFixed(1)} ${big.toFixed(1)} ${semi.toFixed(1)} m`);
});
test('frenar una y otra vez agota antes los tambores que los discos deportivos', () => {
  const fade = (brakes: string): number[] => { const r = rig('p206', { build: { parts: { brakes } }, seconds: 200 }); for (let i = 0; i < 6; i++) { r.run(25, { throttle: 1, brake: 0 }, () => r.vehicle.speed > 38); r.run(8, { throttle: 0, brake: 0.8 }, () => r.vehicle.speed < 12); } return [...r.vehicle.brakes.fade]; };
  const drum = fade('Brakes_DrumRear_Stock'), disc = fade('Brakes_Disc_OEM'), sport = fade('Brakes_Sport_Slotted');
  ok(drum[1] < 0.93 && disc[1] > drum[1] + 0.03 && sport[0] > disc[0], `tambor ${drum.map(v => v.toFixed(3))} disco ${disc.map(v => v.toFixed(3))} deportivo ${sport.map(v => v.toFixed(3))}`);
});
test('en un coche potente el Torsen saca más par de la curva que el abierto', () => {
  const exit = (differential: string): number => { const r = rig('corsa', { speed: 15, assists: RAW, build: { parts: { turbo: 'Turbo_Kit_LowBoost', differential } } }); r.run(2, { steerAngle: 0.075, throttle: 0.25 }); const v = r.vehicle.speed; r.run(2.5, { throttle: 1 }); return r.vehicle.speed - v; };
  const open = exit('Diff_Open_Stock'), torsen = exit('Diff_Helical_Torsen'); ok(torsen > open + 0.8, `${open.toFixed(2)} → ${torsen.toFixed(2)} m/s`);
});
test('los reglajes de las piezas ajustables cambian el coche', () => {
  const c = CARS.c3, big = (frontBias: number) => assemble(c, { parts: { brakes: 'Brakes_BigBrake_4Piston' }, settings: { frontBias } }).brakes.frontBias, low = (rideHeightMm: number) => assemble(c, { parts: { suspension: 'Susp_Coilover_Track' }, settings: { rideHeightMm } }).cgHeight;
  ok(Math.abs(big(0.6) - 0.6) < 1e-9 && Math.abs(big(0.95) - 0.8) < 1e-9 && low(-60) < low(-25), 'reparto y altura');
  ok(assemble(CARS.rwd300, { settings: { preloadNm: 150 } }).rearDiff.preload === 150 && assemble(c, { settings: { frontBias: 0.8 } }).brakes.frontBias === c.brakes.frontBias, 'solo con la pieza adecuada');
});
