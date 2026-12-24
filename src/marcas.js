// De dónde es cada marca del concesionario: país, ciudad en el mapa, año y una línea de historia.
import { BRANDS } from './cars/inventados/marcas.js';
import { brands } from './catalogo.js';
import { nationName } from './drivers.js';
const GENUINE = {
  'Citroën': { id: 'FR', at: [2.28, 48.84], city: 'París', since: 1919, note: 'André Citroën levantó su primera fábrica a orillas del Sena.' },
  Fiat: { id: 'IT', at: [7.69, 45.07], city: 'Turín', since: 1899, note: 'Sus siglas lo dicen todo: Fábrica Italiana de Automóviles de Turín.' },
  Ford: { id: 'US', at: [-83.18, 42.32], city: 'Dearborn, Míchigan', since: 1903, note: 'Puso el coche en cadena. El Fiesta lo pensó para las calles de Europa.' },
  Lancia: { id: 'IT', at: [7.69, 45.07], city: 'Turín', since: 1906, note: 'Seis mundiales de rally seguidos con el Delta.' },
  MINI: { id: 'GB', at: [-1.21, 51.73], city: 'Oxford', since: 1959, note: 'Nació para gastar poca gasolina y acabó ganando en Montecarlo.' },
  Opel: { id: 'DE', at: [8.41, 49.99], city: 'Rüsselsheim', since: 1862, note: 'Antes que coches hizo máquinas de coser y bicicletas.' },
  Peugeot: { id: 'FR', at: [6.83, 47.51], city: 'Sochaux', since: 1889, note: 'Una familia que hacía molinillos de café y bicicletas.' },
  Renault: { id: 'FR', at: [2.24, 48.83], city: 'Boulogne-Billancourt', since: 1899, note: 'Tres hermanos empezaron en el cobertizo del jardín.' },
  SEAT: { id: 'ES', at: [1.93, 41.47], city: 'Martorell, Barcelona', since: 1950, note: 'La marca que puso a España sobre ruedas.' },
  Volkswagen: { id: 'DE', at: [10.79, 52.42], city: 'Wolfsburgo', since: 1937, note: 'La ciudad entera creció alrededor de la fábrica.' },
};
export const ORIGIN = { ...GENUINE, ...Object.fromEntries(Object.values(BRANDS).map(b => [b.name, b])) };
/** Procedencia de las marcas que hay a la venta ahora. */
export const origins = () => brands().map(b => ORIGIN[b]);
/** País de una marca: {name, flag}. */
export const homeland = brand => { const flag = ORIGIN[brand].id.toLowerCase(); return { flag, name: nationName(flag) }; };
