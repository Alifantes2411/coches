// La forma física: entrenar, descansar y el cansancio que se nota en las carreras largas, igual para ti que para los rivales. Sin dependencias gráficas.
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v)), one = v => Math.round(v * 10) / 10;
/** C.club.fit = { v: forma, 0 a 100; t: fatiga acumulada, 0 a 100; w: semanas seguidas sin entrenar }. */
export const newFit = (age = 20) => ({ v: Math.round(clamp(54 - Math.max(0, age - 28) * .7, 25, 60)), t: 0, w: 0 });
/** Minutos de carrera que se aguantan sin notar nada, y lo que se tarda desde ahí en llegar al peor momento. */
const FRESCO = 3.5, LARGO = 11;
/** Agarre que se deja de usar por ir cansado tras `min` minutos de carrera, de 0 a poco más del 2 %. `v`: forma. Es la misma cuenta para todos. */
export function cansancio(v, min) { const t0 = FRESCO + clamp(v) * .05, k = clamp((min - t0) / LARGO, 0, 1); return k * (.022 - .0185 * clamp(v) / 100); }
/** Forma con la que sale alguien a correr: la suya menos la fatiga de la semana. */
export const ready = F => clamp(F.v - F.t * .45);
/** La forma de un rival: sale de su edad, su nivel y su manera de ser, y cambia algo de una semana a otra. */
export function deRival(p, abs = 0) { const h = Math.abs(Math.sin(p.i * 12.9898 + Math.floor(abs / 3) * 4.1) * 43758.5453) % 1; return clamp({ P: 44, T: 56, X: 68 }[p.k] + ((p.s || 50) - 50) * .22 - Math.max(0, (p.a || 25) - 31) * 1.1 + ({ calculador: 6, constante: 4, temerario: -5 }[p.t] || 0) + (h - .5) * 14, 12, 97); }
export const text = v => v >= 80 ? 'Como un toro' : v >= 60 ? 'En forma' : v >= 40 ? 'Normal' : v >= 22 ? 'Justo de fuerzas' : 'Sin fondo';
export const tiredText = t => t >= 60 ? 'Agotamiento' : t >= 30 ? 'Cansancio' : t >= 10 ? 'Algo de carga' : 'Descansado';
/** Maneras de pasar el día. Entrenar fuerte sube más y cansa más. */
export const PLANES = {
  suave: { name: 'Correr y estirar', text: 'Sube un poco la forma y apenas cansa', up: 2.6, tire: 6 }, fuerte: { name: 'Gimnasio y cuello', text: 'Sube bastante la forma, pero deja agujetas', up: 5, tire: 22 }, descanso: { name: 'Descanso y masaje', text: 'Quita el cansancio. No sube la forma', up: 0, tire: -45 },
};
/** Lo que se ganaría hoy: cuesta más cuanto mejor se está, con los años y si hay cansancio. `gym`: lo que ayuda tu sede. */
export const gain = (F, k, age, gym = 1) => one(PLANES[k].up * (1.25 - F.v / 100) * (1 - F.t / 140) * (age > 34 ? .8 : 1) * gym);
export function train(F, k, age, gym) { const d = gain(F, k, age, gym); F.v = one(clamp(F.v + d)); F.t = one(clamp(F.t + PLANES[k].tire)); if (k !== 'descanso') F.w = 0; return d; }
/** Una carrera también cansa: más si es larga y si falta forma. */
export const raced = (F, min) => { F.t = one(clamp(F.t + Math.min(9, min * .55) * (1.25 - F.v / 160))); F.v = one(clamp(F.v + Math.min(.4, min * .03))); };
/** Una semana más: el cansancio se va y la forma se pierde despacio si no se entrena. */
export function week(F, age) { F.w = Math.min(99, F.w + 1); F.t = one(clamp(F.t - 16)); const base = clamp(38 - Math.max(0, age - 30) * .6, 18, 40); if (F.w > 1 && F.v > base) F.v = one(Math.max(base, F.v - Math.min(1.3, .35 + F.w * .08))); }
export function clean(raw, age) { const F = newFit(age); if (!raw || typeof raw !== 'object') return F; for (const k of ['v', 't']) if (Number.isFinite(raw[k])) F[k] = one(clamp(raw[k])); if (Number.isFinite(raw.w)) F.w = Math.round(clamp(raw.w, 0, 99)); return F; }
