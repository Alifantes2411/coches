// Torneos: tres carreras con puntos, cada una con su circuito y su clima. Sin dependencias gráficas.
import { BUDGET } from './workshop.js';
export const POINTS = [10, 8, 6, 5, 4, 3, 2, 1, 0, 0, 0, 0], on = (track, weather = 'despejado') => ({ track, weather });
/** Trofeo de asfalto y rally de tres tramos que mezclan tierra y asfalto. */
export const ROUNDS = [on('autodromo'), on('sierra'), on('costa')], ARAGON = [on('zaragoza'), on('alcaniz'), on('riglos')], RALLY = [on('roja', 'viento'), on('bosque', 'lluvia'), on('puerto', 'cambiante')];
export class Trophy {
  /** `pts`: puntos por puesto de cada carrera. */
  constructor(slots, rounds = ROUNDS, pts = POINTS, rally = rounds === RALLY) { this.rounds = rounds; this.pts = pts; this.rally = rally; this.round = 0; this.table = slots.map(slot => ({ slot, points: 0, places: [], money: BUDGET, damage: null })); }
  get track() { return this.rounds[this.round].track; } get weather() { return this.rounds[this.round].weather; } get last() { return this.round === this.rounds.length - 1; }
  /** order: huecos por orden de llegada */
  score(order, nulos = []) { order.forEach((slot, i) => { const e = this.table.find(t => t.slot === slot); e.points += nulos.includes(slot) ? 0 : this.pts[i] || 0; e.places[this.round] = i + 1; }); }
  /** Carrera que tú (el hueco 0) no terminas: puntúan los demás, por orden, y tú quedas el último con 0 puntos. */
  absent(order) { this.score(order); this.entry(0).places[this.round] = this.table.length; }
  // a igualdad de puntos, manda quien tenga el mejor puesto, y luego la última carrera
  standings() { const key = e => { const p = [...e.places].sort((a, b) => a - b); return [-e.points, ...p, e.places.at(-1) || 99]; }; return [...this.table].sort((a, b) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; }); }
  entry(slot) { return this.table.find(t => t.slot === slot); }
  next() { this.round++; }
}
