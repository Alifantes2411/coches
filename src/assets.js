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
export async function loadSky(id) { const t = id === 'noche' ? nightSky() : texture(await image(SKY[id] || id), 0, 0, 1); /* los de las zonas llegan ya como imagen */ t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; }
/** Cielo de noche sobre una ciudad: azul casi negro con estrellas arriba, resplandor de las farolas abajo y nubes que lo recogen. Mismo formato que los fotográficos. */
function nightSky() {
  const W = 2048, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), I = g.createImageData(W, H), P = 64, r = Float32Array.from({ length: P * P }, (_, i) => { const s = Math.sin(i * 91.7 + 3) * 43758.5453; return s - Math.floor(s); }), n = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), q = (k, l) => r[((l % P + P) % P) * P + ((k % P + P) % P)]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = 1 - y / H, glow = Math.exp(-e * 5.2), u = x / W * 64, k = Math.max(0, Math.min(1, ((n(u * .25, e * 9) * .5 + n(u * .5, e * 21) * .3 + n(u, e * 44) * .2) - .46) * 3.2)) * (1 - e * .6), h = n(u * .125, 3) * .5 + .75, st = r[(x * 7 + y * 131) % (P * P)] > .9993 && e > .18 ? (1 - k) * .5 : 0; const v = [.0035 + .100 * glow * h + k * (.010 + .060 * glow) + st, .0050 + .066 * glow * h + k * (.009 + .040 * glow) + st, .0115 + .040 * glow * h + k * (.011 + .026 * glow) + st]; for (let j = 0; j < 3; j++) I.data[(y * W + x) * 4 + j] = Math.round(255 * Math.pow(v[j] / (1 + v[j]), 1 / 2.2) + (r[(x * 3 + y * 57 + j) % (P * P)] - .5)); I.data[(y * W + x) * 4 + 3] = 255; }
  g.putImageData(I, 0, 0); return texture(c, 0, 0, 1);
}
