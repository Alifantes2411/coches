import { assemble, engineSpec } from '../../data/assembly.ts';
import { CARS } from '../../data/catalog.ts';
import { type Build, COMPONENTS, SLOTS, adjustments, conflicts, optionsFor, partIds, partSet } from '../../data/components.ts';
import assembly from '../../data/components/assembly.json' with { type: 'json' };
import { buildRating, matchBuild } from '../../data/rating.ts';
import type { CarData } from '../../data/schema.ts';
import tyreModel from '../../data/tyres/model.json' with { type: 'json' };
import { RAD_TO_RPM, RPM_TO_RAD } from '../../physics/math/scalar.ts';
import type { VehicleParams } from '../../physics/types.ts';
import { near, ok, test } from '../harness.ts';
import { SAMPLE } from '../rig.ts';

const formulas = assembly.assembly_formulas;
/** Evalúa las expresiones del JSON en orden, tal como las leería otro motor. */
function evaluate(c: CarData, build: Build): Record<string, any> {
  const parts = partSet(partIds(c, build)), adjust = Object.fromEntries(Object.entries(adjustments(parts, build)).map(([k, a]) => [k, a!.value]));
  const scope: Record<string, unknown> = { chassis: c, parts, stock: partSet(partIds(c)), slots: SLOTS, adjust, tyreModel, K: formulas.constants, rating: formulas.rating };
  for (const block of [formulas.helpers, formulas.FinalCarPhysics, formulas.DynamicPR_Calculator]) for (const [name, code] of Object.entries(block)) {
    try { scope[name] = new Function('scope', `with (scope) { return (${code}); }`)(scope); } catch (e) { throw new Error(`Fórmula "${name}": ${(e as Error).message}`); }
  }
  return scope;
}
/** El C3 con otra mecánica: prueba arquetipos que aún no lleva ningún coche. */
const lab = (engine: string, drive: CarData['drive'] = 'FWD', hp = 150, nm = 230): CarData => {
  const ev = engine.startsWith('Electric');
  return { ...CARS.c3, id: engine, drive, stock: { ...CARS.c3.stock, engine, gearbox: ev ? 'Gearbox_EV_Direct' : 'Gearbox_6MT_Stock' }, engine: { baseHorsepower: hp, baseTorqueNm: nm, displacementL: ev ? 0 : 2 } };
};
const LABS = [lab('NA_HighRev_VVL', 'FWD', 180, 178), lab('NA_Large_V6_V8', 'RWD', 230, 300), lab('Turbo_OldSchool_Lag', 'AWD', 220, 290), lab('Turbo_Modern_TwinScroll', 'FWD', 180, 250), lab('Diesel_Turbo', 'FWD', 130, 310), lab('Hybrid_HEV_PHEV', 'FWD', 140, 190), lab('Electric_EV_Single', 'FWD', 150, 250), lab('Electric_EV_Dual', 'AWD', 280, 450)];
const maxPower = (p: VehicleParams): number => { let b = 0; for (let w = 1; w <= p.engine.limiter; w++) b = Math.max(b, p.engine.torque.at(w) * w); return b / 735.5; };

test('las fórmulas del JSON dan lo mismo que el motor', () => {
  for (const c of [...SAMPLE, ...LABS]) for (let k = 0; k < 8; k++) {
    const build: Build = { parts: {}, settings: { frontBias: 0.62, rideHeightMm: -40, preloadNm: 100 } };
    if (k) SLOTS.forEach((s, i) => { const o = optionsFor(c, build, s); if (s !== 'engine' && o.length) build.parts![s] = o[(k * 5 + i * 3) % o.length]; });
    const p = assemble(c, build), f = evaluate(c, build), at = `${c.id} ${Object.values(build.parts!).join(' ')}`;
    const same = (a: number, b: number, what: string): void => ok(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)), `${at}: ${what} ${a} ≠ ${b}`);
    same(f.massKg, p.mass, 'masa'); same(p.wheelbase * (1 - f.frontWeight), p.cgToFront, 'reparto'); same(f.centerOfMassY, p.cgHeight, 'centro de gravedad');
    same(f.limiterRpm * RPM_TO_RAD, p.engine.limiter, 'corte'); same(f.torqueNm * 1.6, p.clutchCapacity, 'par'); same(f.throttleResponseS, p.engine.response, 'respuesta'); same(f.engineInertia, p.engine.inertia, 'inercia');
    p.engine.torque.xs.forEach((w, i) => same(f.torqueAt(w * RAD_TO_RPM), p.engine.torque.ys[i], 'curva de par')); p.engine.friction.xs.forEach((w, i) => same(f.engineBrakingAt(w * RAD_TO_RPM), p.engine.friction.ys[i], 'retención'));
    ok(f.gearRatios.length === p.gearbox.ratios.length, `${at}: marchas`); p.gearbox.ratios.forEach((r, i) => same(f.gearRatios[i], r, 'relación'));
    same(f.muLateral, p.front.tyre.muY, 'agarre'); same(f.muLongitudinal, p.front.tyre.muX, 'agarre'); same(f.springRateFront, p.front.springRate, 'muelle'); same(f.springRateRear, p.rear.springRate, 'muelle'); same(f.antiRollBarFront, p.front.antiRollBar, 'barra');
    same(f.brakeTorqueNm, p.brakes.torque, 'frenos'); same(f.frontBrakeBias, p.brakes.frontBias, 'reparto de frenada'); same(f.frontTorqueSplit, p.frontSplit, 'reparto de par');
    ok(Math.abs(f.PR / buildRating(c, build) - 1) <= 0.008, `${at}: PR ${f.PR} ≠ ${buildRating(c, build)}`);
  }
});
test('de serie, cada coche da su potencia y su par homologados a su régimen', () => {
  for (const c of Object.values(CARS)) {
    const p = assemble(c), e = c.engine; near(maxPower(p), e.baseHorsepower, Math.max(0.6, e.baseHorsepower * 0.012), c.id);
    near(p.engine.torque.at(e.peakTorqueRpm! * RPM_TO_RAD), e.baseTorqueNm, Math.max(0.5, e.baseTorqueNm * 0.012), c.id); near(p.engine.torque.at(e.peakPowerRpm! * RPM_TO_RAD) * e.peakPowerRpm! / 7023.5, e.baseHorsepower, Math.max(0.5, e.baseHorsepower * 0.012), c.id); near(p.mass, c.mass, 1e-6, c.id);
  }
});
test('cada arquetipo tiene su carácter', () => {
  const at = (c: CarData, rpm: number): number => { const s = engineSpec(c, partSet(partIds(c))); return assemble(c).engine.torque.at(rpm * RPM_TO_RAD) / s.nm; };
  const [vvl, v6, old, twin, diesel, hybrid, ev] = LABS;
  ok(at(vvl, 3000) < 0.86 && at(vvl, 6200) > 0.97, 'VVL: patada arriba'); ok(at(v6, 1500) > 0.8, 'V6: par desde abajo');
  ok(at(old, 2500) < 0.6 && at(old, 3850) > 0.97 && at(old, 6800) < 0.7, 'turbo antiguo'); ok(at(twin, 1800) > 0.97 && at(twin, 5000) > 0.95, 'turbo moderno: meseta');
  ok(at(diesel, 1800) > 0.97 && at(diesel, 2800) > 0.95 && at(diesel, 4500) < 0.6, 'diésel'); ok(at(ev, 0) === 1 && at(ev, 14000) < 0.4, 'eléctrico');
  ok(assemble(hybrid).engine.electric!.at(100) > 30 && assemble(hybrid).engine.electric!.at(5400 * RPM_TO_RAD) === 0, 'apoyo eléctrico solo abajo');
  for (const c of LABS) near(maxPower(assemble(c)), c.engine.baseHorsepower, c.engine.baseHorsepower * 0.02, c.id);
});
test('las mejoras suben lo que dice el catálogo', () => {
  const c = CARS.c3, base = assemble(c), hp = maxPower(base), gain = (parts: Build['parts']): number => maxPower(assemble(c, { parts })) / hp;
  near(gain({ airFilter: 'AirFilter_Sport' }), 1.04, 0.004); near(gain({ exhaust: 'Exhaust_Titanium' }), 1.10, 0.004); near(gain({ ecu: 'ECU_Standalone_Stage2' }), 1.10, 0.004);
  near(gain({ turbo: 'Turbo_Kit_LowBoost' }), 1.35, 0.005); near(gain({ turbo: 'Turbo_Kit_HighBoost' }), 1.65, 0.006);
  near(assemble(c, { parts: { ecu: 'ECU_Remap_Stage1' } }).engine.limiter * RAD_TO_RPM, 7000, 0.5); near(assemble(c, { parts: { weight: 'Weight_Reduction_Stage3' } }).mass, c.mass * 0.85, 1e-6);
  const turbo = LABS[3]; near(maxPower(assemble(turbo, { parts: { ecu: 'ECU_Standalone_Stage2' } })) / maxPower(assemble(turbo)), 1.22, 0.01);
  const low = assemble(c, { parts: { suspension: 'Susp_Coilover_Track' } }); near(base.cgHeight - low.cgHeight, 0.045, 1e-9); near(low.front.springRate / base.front.springRate, 1.8, 1e-6);
});
test('no se pueden montar piezas incompatibles', () => {
  const refuse = (c: CarData, parts: Build['parts']): void => { let threw = false; try { assemble(c, { parts }); } catch { threw = true; } ok(threw && conflicts(c, partIds(c, { parts })).length > 0, `${c.id} aceptó ${JSON.stringify(parts)}`); };
  for (const c of LABS.slice(2)) refuse(c, { turbo: 'Turbo_Kit_LowBoost' });
  refuse(LABS[6], { exhaust: 'Exhaust_Sport' }); refuse(LABS[6], { gearbox: 'Gearbox_DCT_Sport' }); refuse(CARS.c3, { gearbox: 'Gearbox_EV_Direct' }); refuse(CARS.c3, { differential: 'Diff_Clutch_2Way' }); refuse(LABS[1], { differential: 'Diff_Active_AWD_Rally' });
  ok(optionsFor(CARS.c3, {}, 'turbo').join() === 'Turbo_None,Turbo_Kit_LowBoost,Turbo_Kit_HighBoost,Supercharger_Kit' && optionsFor(LABS[4], {}, 'turbo').join() === 'Turbo_None,Turbo_Hybrid' && optionsFor(CARS.c3, { parts: { internals: 'Internals_Race' } }, 'turbo').includes('Turbo_Kit_Race') && optionsFor(CARS.c3, {}, 'cooling').join() === 'Cooling_Stock' && optionsFor(LABS[6], {}, 'ecu').join() === 'ECU_Stock,Inverter_Sport,Inverter_Race' && optionsFor(LABS[2], {}, 'differential').includes('Diff_Active_AWD_Rally'), 'opciones');
  for (const c of [...SAMPLE, ...LABS]) for (const s of SLOTS) for (const id of optionsFor(c, {}, s)) if (s !== 'engine') assemble(c, { parts: { [s]: id } });
  ok(Object.values(COMPONENTS).every(p => p.name && p.tier && SLOTS.includes(p.slot)), 'todas las piezas tienen nombre, nivel y hueco');
});
test('los PR suben con las piezas y los rivales se igualan', () => {
  const c = CARS.p206, base = buildRating(c), pr = (parts: Build['parts']): number => buildRating(c, { parts });
  ok(pr({ tyres: 'Tire_Eco_Hard' }) < base && pr({ tyres: 'Tire_Sport_Street' }) > base && pr({ tyres: 'Tire_SemiSlick_Track' }) > pr({ tyres: 'Tire_Sport_Street' }), 'gomas');
  ok(pr({ weight: 'Weight_Reduction_Stage1' }) > base && pr({ turbo: 'Turbo_Kit_LowBoost' }) > base + 20 && pr({ differential: 'Diff_Helical_Torsen' }) > base && pr({ brakes: 'Brakes_Disc_OEM' }) > base, 'peso, turbo, diferencial y frenos');
  for (const target of [345, 400, 470, 530]) for (const [i, id] of ['c3', 'fiesta', 'ibiza', 'clio', 'corsa', 'polo', 'punto'].entries()) near(buildRating(CARS[id], matchBuild(CARS[id], target, i)), target, 6, `${id} a ${target}`);
  const mine: Build = { parts: { turbo: 'Turbo_Kit_LowBoost', suspension: 'Susp_Coilover_Track', tyres: 'Tire_Sport_Street', brakes: 'Brakes_DrumRear_Stock' } }, goal = buildRating(CARS.c3, mine);
  for (const [i, id] of ['p206', 'fiesta', 'ibiza', 'clio', 'corsa', 'polo', 'punto'].entries()) near(buildRating(CARS[id], matchBuild(CARS[id], goal, i + 1, mine)), goal, 5, `${id} partiendo de tus piezas`);
  ok(buildRating(CARS.corsa, matchBuild(CARS.corsa, 200)) >= buildRating(CARS.corsa), 'nunca por debajo de la serie');
});
