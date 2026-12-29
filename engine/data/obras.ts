// Túneles y puentes de cada circuito, en partes de la vuelta. Los sitios salen de tools/sitios.mjs; cómo se dibujan, en src/obras-pista.js.
import type { TrackData } from './schema.ts';
type Obras = Pick<TrackData, 'tunnels' | 'bridges'>;
export const OBRAS: Record<string, Obras> = {
  sierra: { tunnels: [[0.612, 0.64, 'monte']] }, riglos: { tunnels: [[0.5, 0.526, 'monte']] },
  atlas: { tunnels: [[0.795, 0.831, 'monte']] },
  algarve: { bridges: [[0.603, 0.65, 'hormigon']] }, sintra: { bridges: [[0.626, 0.659, 'piedra']] },
  abudabi: { bridges: [[0.592, 0.642, 'acero']] }, hajar: { tunnels: [[0.344, 0.392, 'monte']] },
  phuket: { bridges: [[0.811, 0.847, 'hormigon']] },
  queensland: { bridges: [[0.633, 0.672, 'acero']] },
  fuji: { tunnels: [[0.408, 0.45, 'monte']] }, kioto: { bridges: [[0.351, 0.385, 'rojo']] },
  bosforo: { bridges: [[0.713, 0.76, 'acero']] }, tauro: { tunnels: [[0.514, 0.556, 'monte']] },
  tesalia: { bridges: [[0.235, 0.269, 'piedra']] },
  costa: { tunnels: [[0.361, 0.395, 'galeria']] }, autodromo: { bridges: [[0.526, 0.551, 'piedra']] },
  auvernia: { bridges: [[0.402, 0.442, 'piedra']] },
  estiria: { bridges: [[0.221, 0.262, 'hormigon']] }, tirol: { tunnels: [[0.799, 0.835, 'galeria']] },
  highlands: { bridges: [[0.541, 0.586, 'piedra']] },
  ardenas: { bridges: [[0.398, 0.426, 'piedra']] },
  eifel: { tunnels: [[0.343, 0.38, 'monte']] }, selvanegra: { tunnels: [[0.57, 0.593, 'madera']] },
  saimaa: { bridges: [[0.245, 0.295, 'hormigon']] },
  quebec: { tunnels: [[0.318, 0.339, 'madera']] }, rocosas: { tunnels: [[0.525, 0.565, 'monte']] },
  texas: { bridges: [[0.744, 0.783, 'acero']] }, colorado: { tunnels: [[0.766, 0.797, 'monte']] },
  montekenia: { bridges: [[0.459, 0.5, 'acero']] },
  cabo: { tunnels: [[0.437, 0.478, 'galeria']] },
  bahia: { bridges: [[0.688, 0.723, 'hormigon']] },
  patagonia: { bridges: [[0.589, 0.622, 'acero']] },
  santiago: { tunnels: [[0.627, 0.664, 'galeria']] }, valparaiso: { tunnels: [[0.802, 0.837, 'monte']] },
};
