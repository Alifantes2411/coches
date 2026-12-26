// Taller del trofeo: cuánto cuesta cada parte según lo rota que esté y cómo reparan los rivales. Sin dependencias gráficas.
import { Damage } from '../engine/index.ts';
export const BUDGET = 3000; // € para todo el trofeo, igual para todos y sin ingresos
// full: precio con la parte destrozada; la mano de obra mínima es el 15 %. Precios estimados para utilitarios de estos años.
export const JOBS = [
  { part: 'engine', name: 'Motor y radiador', full: 1400, effect: d => `−${Math.max(1, Math.round((1 - d.power) * 100))} % de potencia` },
  { part: 'suspension', name: 'Suspensión y dirección', full: 1200, effect: d => `−${Math.max(1, Math.round((1 - (d.grip[0] + d.grip[1] + d.grip[2] + d.grip[3]) / 4) * 100))} % de agarre y ruedas torcidas` },
  { part: 'body', name: 'Chapa y pintura', full: 1800, effect: d => d.drag > 1.005 ? `+${Math.round((d.drag - 1) * 100)} % de resistencia al aire` : 'Solo arañazos' },
  { part: 'glass', name: 'Cristales y faros', full: 700, effect: () => 'No afecta al rendimiento' },
];
/** `k`: parte del precio que se paga; en el modo carrera depende de lo que duren las carreras (duracion.js). */
export function price(job, d, k = 1) { const l = d.partLevel(job.part); return l < .01 ? 0 : Math.round(job.full * k * (.15 + .85 * l) / 10) * 10; }
export const damageOf = e => { const d = new Damage(); d.load(e.damage); return d; };
/** Repara una parte del coche de `e` (fila del trofeo) si le llega el dinero. */
export function repair(e, job) { const d = damageOf(e), c = price(job, d, e.rate); if (!c || c > e.money) return false; d.repair(job.part); e.money -= c; e.damage = d.save(); return true; }
/** Los rivales arreglan primero lo que les quita más tiempo, mientras les quede dinero. */
export function autoRepair(e) { for (const j of JOBS) repair(e, j); }
