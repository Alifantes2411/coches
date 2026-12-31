// Neumáticos: qué se cuenta de cada tipo en los menús y cómo se pinta su estado en carrera. Los números salen del catálogo de piezas.
import { COMPONENTS } from '../engine/index.ts';
import { choices, withPart } from './parts.js';
export const NOTE = {
  Tire_Eco_Hard: 'Dura y con poco agarre. Avisa mucho antes de deslizar y casi no se gasta.', Tire_AllSeason: 'Agarra bien desde la salida, también con lluvia y en tierra. En asfalto seco se queda corta.', Tire_Comfort_Standard: 'La de serie. Equilibrada y previsible.',
  Tire_Sport_Street: 'Más agarre y dirección más directa, con poco desgaste.', Tire_SemiSlick_Track: 'Mucho agarre en asfalto. Rinde a tope tras media vuelta y se gasta.', Tire_Slick_Race: 'La más rápida en caliente. Sale fría, se gasta deprisa y con lluvia o en tierra no agarra.', Tire_Rally_Gravel: 'Tacos para tierra, barro y lluvia. En asfalto seco desliza y se recalienta.',
  Tire_Rain: 'Dibujo hondo que saca el agua: con lluvia es la que más agarra. En seco se recalienta y se gasta deprisa.', Tire_Snow_Chains: 'Neumáticos de invierno con cadenas: con nieve frenan y giran mejor que nada. En asfalto limpio agarran poco y corren menos.',
};
export const SHORT = { Tire_Eco_Hard: 'Económica', Tire_AllSeason: '4 estaciones', Tire_Comfort_Standard: 'Calle', Tire_Sport_Street: 'Deportiva', Tire_SemiSlick_Track: 'Semi-slick', Tire_Slick_Race: 'Slick', Tire_Rally_Gravel: 'Rally', Tire_Rain: 'Lluvia', Tire_Snow_Chains: 'Cadenas' };
const all = Object.values(COMPONENTS).filter(p => p.slot === 'tyres'), span = f => { const v = all.map(f); return [Math.min(...v), Math.max(...v)]; };
const lasting = p => -Math.log(p.wearRate * p.heatGain), start = p => 1 - (1 - p.coldGrip) * ((p.startTempC - p.optimalTempC) / p.tempRangeC) ** 2, loose = p => p.gripLat * (2 * (p.surfaceGrip.dirt ?? 1) + (p.surfaceGrip.grass ?? 1) + (p.surfaceGrip.gravel ?? 1)), rain = p => p.gripLat * p.wetGrip * (.8 + .2 * p.tread);
const BARS = [['Agarre', p => p.gripLat], ['En frío', start], ['Duración', lasting], ['Mojado', rain], ['Tierra', loose], ['Nieve', p => p.gripLat * (p.surfaceGrip.snow ?? p.surfaceGrip.dirt ?? 1)]].map(([n, f]) => [n, f, span(f)]);
/** Tarjeta con las cualidades de la goma montada. */
export function tyreCard(id, build) { const k = choices(id, build, 'tyres').now, p = COMPONENTS[k]; return `<div class="tyre">${BARS.map(([n, f, [a, b]]) => `<span>${n}</span><i style="--v:${(.12 + .88 * (f(p) - a) / (b - a)).toFixed(2)}"></i>`).join('')}</div><p class="note">${NOTE[k]}</p>`; }
export const tyreShort = (id, build) => SHORT[choices(id, build, 'tyres').now];
export const tyreName = (id, build) => choices(id, build, 'tyres').name;
/** Siguiente goma de la lista, `d` pasos. */
export function turnTyre(id, build, d) { const q = choices(id, build, 'tyres'); return withPart(id, build, 'tyres', q.list[(q.list.indexOf(q.now) + d + q.list.length) % q.list.length]); }
/** Color por temperatura respecto a la ideal de esa goma: azul fría, verde en su punto, rojo pasada. */
export function heatColor(t) { const p = t.p.thermal, d = (.6 * t.surfaceTemp + .4 * t.coreTemp - p.optimal) / p.range, k = Math.max(-1, Math.min(1, d / .55)); return `hsl(${k < 0 ? 135 + 75 * -k : 135 - 135 * k} 78% 52%)`; }
