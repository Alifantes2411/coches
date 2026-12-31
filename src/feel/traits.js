// Qué lleva montado el coche, en lo que se oye y se ve: turbo, escape, petardeo y silbido de la caja.
import { CARS, COMPONENTS, partIds } from '../../engine/index.ts';
import { clamp } from './motion.js'; import { escapeDe, motorDe } from './motores.js';
export function traitsOf(id, build) {
  const P = partIds(CARS[id], build), part = slot => COMPONENTS[P[slot]] || {};
  const kit = { Turbo_Kit_LowBoost: .7, Turbo_Kit_HighBoost: 1, Turbo_Kit_Race: 1, Turbo_Hybrid: .75, Turbo_Hybrid_Race: 1 }[P.turbo] || 0, turbo = Math.max(kit, part('engine').aspiration === 'turbo' ? .55 : 0);
  const exhaust = { Exhaust_Sport: .65, Exhaust_Titanium: 1, Exhaust_Race: 1 }[P.exhaust] || 0, ecu = { ECU_Remap_Stage1: .15, ECU_Standalone_Stage2: .35, ECU_Race_Stage3: .45 }[P.ecu] || 0;
  const box = part('gearbox'); // relación cerrada y dientes rectos: se oye en todas las marchas
  return { motor: motorDe(id), escape: escapeDe(id, build), ev: part('engine').aspiration === 'electric', turbo, blower: id === 'mini' && !kit || P.turbo === 'Supercharger_Kit' ? 1 : 0, /* compresor de serie: gime con el régimen, sin esperar */ exhaust, pops: turbo || exhaust ? clamp(exhaust * .7 + turbo * .5 + ecu, 0, 1) : 0, gearWhine: box.direct ? .8 : box.tier === 'Stock' || !box.tier ? .25 : box.tier === 'Sport' || box.tier === 'Pro' ? 1 : .7 };
}
