/** Canales de telemetría: nombre, unidad y cómo se leen del coche. Añadir un canal es añadir una línea. */
import { GRAVITY, RAD_TO_RPM } from '../physics/math/scalar.ts';
import type { Vehicle } from '../physics/vehicle.ts';

export interface Channel { name: string; unit: string; read: (v: Vehicle) => number }
const WHEELS = ['DI', 'DD', 'TI', 'TD'];
const perWheel = (name: string, unit: string, read: (v: Vehicle, i: number) => number): Channel[] =>
  WHEELS.map((w, i) => ({ name: `${name}_${w}`, unit, read: v => read(v, i) }));

export const CHANNELS: Channel[] = [
  { name: 'x', unit: 'm', read: v => v.body.position.x },
  { name: 'z', unit: 'm', read: v => v.body.position.z },
  { name: 'speed', unit: 'm/s', read: v => v.speed },
  { name: 'gLong', unit: 'g', read: v => v.body.accel.x / GRAVITY },
  { name: 'gLat', unit: 'g', read: v => v.body.accel.z / GRAVITY },
  { name: 'gVert', unit: 'g', read: v => v.body.accel.y / GRAVITY },
  { name: 'yawRate', unit: 'rad/s', read: v => v.yawRight },
  { name: 'rpm', unit: 'rpm', read: v => v.engine.speed * RAD_TO_RPM },
  { name: 'gear', unit: '', read: v => v.gearbox.gear },
  { name: 'throttle', unit: '', read: v => v.throttle },
  { name: 'brake', unit: '', read: v => v.brake },
  { name: 'steer', unit: 'rad', read: v => v.steer.angle },
  { name: 'damage', unit: '', read: v => v.damage.level },
  { name: 'power', unit: '', read: v => v.damage.power },
  { name: 'boost', unit: '', read: v => v.engine.fill },
  { name: 'consumed', unit: 'L o kWh', read: v => v.engine.consumed },
  { name: 'brakeTemp_D', unit: '°C', read: v => v.brakes.temp[0] },
  { name: 'brakeTemp_T', unit: '°C', read: v => v.brakes.temp[1] },
  { name: 'downforce', unit: 'N', read: v => v.aero.downFront + v.aero.downRear },
  ...perWheel('slipRatio', '', (v, i) => v.tyres[i].slipRatio),
  ...perWheel('slipAngle', 'rad', (v, i) => v.tyres[i].slipAngle),
  ...perWheel('load', 'N', (v, i) => v.corners[i].load),
  ...perWheel('travel', 'm', (v, i) => v.corners[i].travel),
  ...perWheel('damper', 'N', (v, i) => v.corners[i].damper),
  ...perWheel('tyreTemp', '°C', (v, i) => v.tyres[i].surfaceTemp),
  ...perWheel('tyreWear', '', (v, i) => v.tyres[i].wear),
];
