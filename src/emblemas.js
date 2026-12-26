// Emblemas de las marcas inventadas, en relieve: los mismos en los menús y en los coches. Las reales no llevan: no se dibuja ningún logotipo ajeno.
import * as THREE from 'three';
import color from './assets/marca/emblemas.webp';
import relief from './assets/marca/emblemas_n.webp';
import { crestOf } from './catalogo.js';
import { BRAND_IDS } from './cars/inventados/marcas.js';
import { SHEET } from './cars/mats.js';
const load = (src, srgb) => { const t = new THREE.Texture(), i = new Image(); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.image = i; i.src = src; t.needsUpdate = true; return t; };
SHEET.map = load(color, true); SHEET.nor = load(relief);
document.documentElement.style.setProperty('--emblemas', `url(${color})`);
/** Emblema de una marca, para los menús. Vacío en las reales. */
export const emblem = (brand, size = 1) => { const i = BRAND_IDS.indexOf(crestOf(brand)); return i < 0 ? '' : `<i class="emblema" style="--t:${size};background-position:${i % 4 / 3 * 100}% ${(i >> 2) / 3 * 100}%" aria-hidden="true"></i>`; };
