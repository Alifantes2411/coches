// Recursos fotográficos (CC0, de Poly Haven y ambientCG) incrustados en el propio juego. Se preparan con tools/recursos.
import * as THREE from 'three';
import arboles from './assets/arboles.webp'; import arbolesN from './assets/arboles_n.webp'; import hierba from './assets/hierba.webp'; import publico from './assets/publico.webp';
import asfalto from './assets/asfalto.webp'; import asfaltoN from './assets/asfalto_n.webp'; import asfalto2 from './assets/asfalto2.webp'; import asfalto2N from './assets/asfalto2_n.webp';
import cesped from './assets/cesped.webp'; import cespedN from './assets/cesped_n.webp'; import prado from './assets/prado.webp'; import pradoN from './assets/prado_n.webp';
import grava from './assets/grava.webp'; import gravaN from './assets/grava_n.webp'; import roca from './assets/roca.webp'; import rocaN from './assets/roca_n.webp'; import hormigon from './assets/hormigon.webp'; import hormigonN from './assets/hormigon_n.webp';
import manchas from './assets/manchas.webp'; import tierra from './assets/tierra.webp'; import tierraN from './assets/tierra_n.webp';
import cieloN from './assets/cielo_nublado.webp'; import cieloT from './assets/cielo_tormenta.webp'; import cieloA from './assets/cielo_autodromo.webp'; import cieloS from './assets/cielo_sierra.webp'; import cieloC from './assets/cielo_costa.webp';

// [archivo, es color, se repite, anisotropía]
const SRC = {
  arboles: [arboles, 1, 0, 4], arbolesN: [arbolesN, 0, 0, 2], hierba: [hierba, 1, 1, 4], publico: [publico, 1, 0, 4],
  asfalto: [asfalto, 1, 1, 16], asfaltoN: [asfaltoN, 0, 1, 16], asfalto2: [asfalto2, 1, 1, 16], asfalto2N: [asfalto2N, 0, 1, 8], cesped: [cesped, 1, 1, 12], cespedN: [cespedN, 0, 1, 8], prado: [prado, 1, 1, 12], pradoN: [pradoN, 0, 1, 8],
  manchas: [manchas, 0, 1, 8], tierra: [tierra, 1, 1, 12], tierraN: [tierraN, 0, 1, 8], grava: [grava, 1, 1, 12], gravaN: [gravaN, 0, 1, 8], roca: [roca, 1, 1, 8], rocaN: [rocaN, 0, 1, 4], hormigon: [hormigon, 1, 1, 8], hormigonN: [hormigonN, 0, 1, 4],
};
const SKY = { autodromo: cieloA, sierra: cieloS, costa: cieloC, nublado: cieloN, tormenta: cieloT };
const image = src => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('imagen dañada')); i.src = src; });
function texture(img, color, repeat, aniso) { const t = new THREE.Texture(img); if (color) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.needsUpdate = true; return t; }
// las que solo van a la tarjeta se decodifican fuera del hilo del juego y ya dadas la vuelta
const bitmap = async src => createImageBitmap(await (await fetch(src)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
/** Texturas ya decodificadas, por nombre. Se llenan una vez al arrancar. */
export const TEX = {};
let once; export const loadAssets = () => once ||= Promise.all(Object.entries(SRC).map(async ([k, [s, c, r, a]]) => { const b = await bitmap(s).catch(() => null), t = TEX[k] = texture(b || await image(s), c, r, a); if (b) { t.flipY = false; t.onUpdate = () => { t.onUpdate = null; b.close(); }; } })).then(() => TEX);
/** Panorama por nombre (theme.sky): media esfera, (v/(1+v))^(1/2,2) en 8 bits. El sol cae en u = 0,5. */
export async function loadSky(id) { const t = texture(await image(SKY[id]), 0, 0, 1); t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; }
