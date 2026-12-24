// Qué lleva montado el coche, en lo que se oye y se ve: turbo, escape, petardeo y silbido de la caja.
import { CARS, COMPONENTS, partIds } from '../../engine/index.ts';
import { clamp } from './motion.js';
export function traitsOf(id, build) {
  const P = partIds(CARS[id], build), part = slot => COMPONENTS[P[slot]] || {};
  const kit = { Turbo_Kit_LowBoost: .7, Turbo_Kit_HighBoost: 1 }[P.turbo] || 0, turbo = Math.max(kit, part('engine').aspiration === 'turbo' ? .55 : 0);
  const exhaust = { Exhaust_Sport: .65, Exhaust_Titanium: 1 }[P.exhaust] || 0, ecu = { ECU_Remap_Stage1: .15, ECU_Standalone_Stage2: .35 }[P.ecu] || 0;
  const box = part('gearbox'); // relación cerrada y dientes rectos: se oye en todas las marchas
  return { ev: part('engine').aspiration === 'electric', turbo, blower: id === 'mini' && !kit ? 1 : 0, /* compresor de serie: gime con el régimen, sin esperar */ exhaust, pops: turbo || exhaust ? clamp(exhaust * .7 + turbo * .5 + ecu, 0, 1) : 0, gearWhine: box.direct ? .8 : box.tier === 'Stock' || !box.tier ? .25 : box.tier === 'Sport' ? 1 : .7 };
}
