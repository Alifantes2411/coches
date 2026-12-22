/** Vuelca y recupera grabaciones en CSV. */
import type { Recorder } from './recorder.ts';

export function toCsv(r: Recorder, every = 1): string {
  const names = ['time', ...r.channels.map(c => c.name)], units = ['s', ...r.channels.map(c => c.unit)], rows = [names.join(','), units.join(',')];
  for (let i = 0; i < r.length; i += every) rows.push(names.map(n => +r.get(i, n).toFixed(5)).join(','));
  return rows.join('\n') + '\n';
}
export function parseCsv(text: string): { names: string[]; units: string[]; rows: number[][] } {
  const l = text.trimEnd().split('\n');
  return { names: l[0].split(','), units: l[1].split(','), rows: l.slice(2).map(r => r.split(',').map(Number)) };
}
