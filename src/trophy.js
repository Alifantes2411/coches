// Trofeo: tres carreras en tres circuitos, con puntos. Sin dependencias gráficas.
import { BUDGET } from './workshop.js';
export const POINTS = [10, 8, 6, 5, 4, 3, 2, 1], ROUNDS = ['autodromo', 'sierra', 'costa'];
export class Trophy {
  constructor(slots) { this.round = 0; this.table = slots.map(slot => ({ slot, points: 0, places: [], money: BUDGET, damage: null })); }
  get track() { return ROUNDS[this.round]; } get last() { return this.round === ROUNDS.length - 1; }
  /** order: huecos por orden de llegada */
  score(order) { order.forEach((slot, i) => { const e = this.table.find(t => t.slot === slot); e.points += POINTS[i] || 0; e.places[this.round] = i + 1; }); }
  // a igualdad de puntos, manda quien tenga el mejor puesto, y luego la última carrera
  standings() { const key = e => { const p = [...e.places].sort((a, b) => a - b); return [-e.points, ...p, e.places.at(-1) || 9]; }; return [...this.table].sort((a, b) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; }); }
  entry(slot) { return this.table.find(t => t.slot === slot); }
  next() { this.round++; }
}
