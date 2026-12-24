// Emblemas de las marcas inventadas dentro de los menús. Las reales no llevan: no se dibuja ningún logotipo ajeno.
import { crestOf } from './catalogo.js';
import { BRANDS } from './cars/inventados/marcas.js';
import { drawLogo } from './cars/inventados/logos.js';
/** Hueco para el emblema de una marca; se pinta con emblems(). Vacío en las reales. */
export const emblem = (brand, size = 1) => { const k = crestOf(brand); return k ? `<canvas class="emblema" data-m="${k}" style="--t:${size}" width="${Math.round(64 * size)}" height="${Math.round(64 * size)}" aria-hidden="true"></canvas>` : ''; };
/** Pinta los emblemas que haya dentro de un elemento. */
export function emblems(box) { box.querySelectorAll('canvas.emblema:not([data-ya])').forEach(e => { const c = e.getContext('2d'); e.dataset.ya = 1; drawLogo(c, e.dataset.m, e.width, { on: BRANDS[e.dataset.m].color }); }); }
