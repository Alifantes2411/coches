// La boca de las fotos: quien llama por teléfono o contesta a la prensa mueve los labios mientras habla. Son tres fotos de la misma cara, cerrada, a medias y abierta, que se cambian al ritmo de las sílabas.
import { boquea } from './cabeza.js'; import { silabas, vozDe } from './voz.js';
/** Cuál de las tres fotos toca con la boca abierta `v`, de 0 a 1. */
export const fotoDe = v => v < .22 ? 0 : v < .62 ? 1 : 2;
/** Cuánto dura lo que dice, en segundos. */
export const durade = L => L.length ? L.at(-1)[0] + L.at(-1)[1] + .2 : 0;
let turno = 0;
/** Mueve la boca de la foto `solo` (pilot:…) que hay en `caja` mientras dice `text`. `who`: {sex, age, role}, como en voz.js. */
export function habla(ui, caja, solo, text, name, who) {
  const yo = ++turno, base = caja?.querySelector('canvas'); if (!base || !text || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const L = silabas(text, vozDe(name, who)), f = boquea(L), fin = durade(L), otras = [1, 2].map(n => { const c = document.createElement('canvas'); c.className = 'boca'; c.style.cssText = 'position:absolute;inset:0;opacity:0'; base.after(c); const [a, nat, pose, ...r] = solo.split(/[:-]/); ui.o.photo(c, { solo: `${a}:${nat}-${pose}~${n}-${r.join('-')}`, big: true }); return c; });
  let t0 = 0, era = 0; const paso = () => { const t = performance.now(); if (yo !== turno || !base.isConnected) return otras.forEach(c => c.remove()); t0 ||= t; const s = (t - t0) / 1000, n = s > fin ? 0 : fotoDe(f(s)); if (n !== era) { era = n; otras.forEach((c, i) => { c.style.opacity = i + 1 === n && lista(c) ? 1 : 0; }); } if (s <= fin) setTimeout(paso, 33); else otras.forEach(c => c.remove()); };
  // se espera a que las fotos estén hechas, como mucho un segundo
  const mira = k => { if (yo !== turno) return otras.forEach(c => c.remove()); k > 20 || otras.every(c => lista(c)) ? paso() : setTimeout(mira, 50, k + 1); }; mira(0);
}
const lista = c => { try { return c.width > 0 && c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3] > 0; } catch { return true; } };
/** Se calla. */
export const calla = () => { turno++; };
