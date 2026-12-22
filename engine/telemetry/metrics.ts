/** Resumen de una grabación: aceleración, frenada y fuerzas máximas. */
import type { Recorder } from './recorder.ts';

/** Segundos en pasar de `from` a `to` m/s, interpolados entre ticks. NaN si no llega. */
export function timeBetween(r: Recorder, from: number, to: number): number {
  let t0 = NaN;
  for (let i = 1; i < r.length; i++) {
    const a = r.get(i - 1, 'speed'), b = r.get(i, 'speed'), ta = r.get(i - 1, 'time'), tb = r.get(i, 'time');
    if (Number.isNaN(t0) && b > from) t0 = a >= from ? ta : ta + (tb - ta) * (from - a) / (b - a);
    if (b >= to) return ta + (tb - ta) * (to - a) / (b - a) - t0;
  }
  return NaN;
}
/** Metros recorridos entre dos muestras. */
export function distance(r: Recorder, from = 0, to = r.length - 1): number {
  let d = 0;
  for (let i = from + 1; i <= to; i++) d += Math.hypot(r.get(i, 'x') - r.get(i - 1, 'x'), r.get(i, 'z') - r.get(i - 1, 'z'));
  return d;
}
export function peak(r: Recorder, channel: string): number {
  let m = 0;
  for (let i = 0; i < r.length; i++) m = Math.max(m, Math.abs(r.get(i, channel)));
  return m;
}
/** Media de un canal en los últimos `seconds` segundos. */
export function average(r: Recorder, channel: string, seconds: number): number {
  const end = r.last('time');
  let s = 0, n = 0;
  for (let i = r.length - 1; i >= 0 && r.get(i, 'time') > end - seconds; i--) { s += r.get(i, channel); n++; }
  return s / Math.max(1, n);
}
