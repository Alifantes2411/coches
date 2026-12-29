// Cuánto se puede bajar un coche con las piezas que lleva: a partir de cierta altura, la delantera, los faldones o la trasera tocarían el suelo, y el taller no deja bajar más.
import { LOOK, stockLook } from './aspecto.js';
import { BAJAS } from './encaje.js';
import { dropOf, knobs, turnKnob } from './parts.js';
/** Milímetros que tienen que quedar siempre entre una pieza y el suelo: lo que se hunde el coche al frenar y en los baches. */
export const AIRE = 50;
const QUIEN = { front: 'la delantera', skirts: 'el faldón', rear: 'la trasera' }, mm = (id, build) => Math.round(dropOf(id, build) * 1000);
/** La pieza que más estorba para bajar: { slot, name, sobra }, con `sobra`, los milímetros que habría que subir el coche, o null si no toca ninguna. */
export function roce(id, look, build) {
  const B = BAJAS[id], L = look || stockLook(); if (!B) return null; let r = null; for (const slot in QUIEN) { const h = B[slot]?.[L[slot]]; if (h && h < (r?.h ?? 999)) r = { slot, h, name: LOOK[slot].list.find(q => q.id === L[slot]).name }; } if (!r) return null;
  const sobra = AIRE - (r.h - mm(id, build)); return sobra > 0 ? { ...r, sobra } : null;
}
/** Por qué no se puede pasar de `D0` a `D` ({ id, look, build }), o '' si se puede. Un coche que ya rozaba en una partida vieja se queda como está, pero no puede ir a peor. */
export function tocaSuelo(D0, D) {
  const r = roce(D.id, D.look, D.build); if (!r || r.sobra <= (roce(D.id, D0.look, D0.build)?.sobra || 0)) return ''; const quien = `${QUIEN[r.slot]} «${r.name}»`;
  if (mm(D.id, D.build) > mm(D.id, D0.build)) return `No se puede bajar más por ${quien}: tocaría el suelo`; return `Con el coche tan bajo, ${quien} tocaría el suelo. Sube antes la suspensión ${Math.ceil(r.sobra / 5) * 5} mm`;
}
/** Si la suspensión recién montada se puede regular y tal como viene haría tocar una pieza, la deja tan baja como se pueda sin tocar. */
export function loJusto(D) {
  let build = D.build, r = roce(D.id, D.look, build); if (!r) return D; const q = knobs(D.id, build).rideHeightMm; if (!q) return D;
  build = turnKnob(D.id, build, 'rideHeightMm', Math.min(Math.ceil(r.sobra / q.step), Math.round((q.max - q.value) / q.step))); return { ...D, build };
}
