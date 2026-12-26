// Materiales con nombre: la malla horneada guarda solo [nombre, datos] y el juego lo vuelve a crear al cargar.
import * as THREE from 'three';
import { BRANDS, BRAND_IDS } from './inventados/marcas.js';
const MAKE = {}, PI = Math.PI;
export const define = (name, fn) => { MAKE[name] = fn; };
export function mat(name, ...args) { const m = MAKE[name](...args); m.userData.src = [name, ...args]; return m; }
/** Textura dibujada en un lienzo. */
export const cv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

/** Lámina de emblemas en relieve de las marcas inventadas, 4 x 4: `map`, color; `nor`, relieve. La pone emblemas.js; en el horno no hace falta. */
export const SHEET = { map: null, nor: null }, crests = {};
const cell = (t, i) => { const c = t.clone(); c.repeat.set(.25, .25); c.offset.set(i % 4 * .25, .75 - (i >> 2) * .25); return c; };
/** Metal y esmalte de un emblema, con su relieve. */
export const crestMat = id => crests[id] ||= (i => new THREE.MeshStandardMaterial({ ...(SHEET.map ? { map: cell(SHEET.map, i), normalMap: cell(SHEET.nor, i) } : {}), normalScale: new THREE.Vector2(.9, .9), transparent: true, metalness: .45, roughness: .24, envMapIntensity: 1.15, polygonOffset: true, polygonOffsetFactor: -2 }))(BRAND_IDS.indexOf(id));
const badges = {}; export function badgeTex(id) {
  return badges[id] ||= cv(256, 256, (c) => {
    c.scale(2, 2); c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 5; c.shadowOffsetY = 2; c.strokeStyle = c.fillStyle = '#f4f6f8'; c.lineWidth = 15; c.lineJoin = 'miter';
    if (id === 'c3') for (const y of [58, 92]) { c.beginPath(); c.moveTo(24, y + 18); c.lineTo(64, y - 20); c.lineTo(104, y + 18); c.stroke(); }
    else if (id === 'fiesta') { const E = (a, b, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(64, 64, a, b, 0, 0, 7); c.fill(); }; E(62, 26, '#e8eaec'); E(58, 22.5, '#0d2f7a'); c.strokeStyle = '#dfe3ea'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(64, 64, 54, 19, 0, 0, 7); c.stroke(); c.fillStyle = '#f4f6f8'; c.font = 'italic 700 34px "Brush Script MT","Segoe Script","Snell Roundhand",cursive'; c.textAlign = 'center'; c.fillText('Ford', 64, 75); }
    else if (id === 'ibiza') { // S de dos bandas
      const B = p => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); c.fill(); }; B([[20, 14], [108, 14], [108, 34], [48, 34], [48, 38], [108, 64], [108, 81], [20, 43]]); B([[108, 114], [20, 114], [20, 94], [80, 94], [80, 90], [20, 64], [20, 47], [108, 85]]); }
    else if (id === 'clio') { c.lineWidth = 17; c.beginPath(); c.moveTo(50, 12); c.lineTo(78, 12); c.lineTo(106, 64); c.lineTo(78, 116); c.lineTo(50, 116); c.lineTo(22, 64); c.closePath(); c.moveTo(64, 34); c.stroke(); c.lineWidth = 9; c.beginPath(); c.moveTo(64, 30); c.lineTo(83, 64); c.lineTo(64, 98); c.lineTo(45, 64); c.closePath(); c.stroke(); }
    else if (id === 'corsa') { c.lineWidth = 10; c.beginPath(); c.arc(64, 64, 44, 0, 7); c.stroke(); c.beginPath(); c.moveTo(0, 72); c.lineTo(76, 72); c.lineTo(66, 60); c.lineTo(128, 56); c.lineTo(52, 56); c.lineTo(62, 68); c.closePath(); c.fill(); c.fillRect(6, 66, 66, 7); c.fillRect(56, 55, 66, 7); }
    else if (id === 'polo') { c.lineWidth = 8; c.beginPath(); c.arc(64, 64, 56, 0, 7); c.stroke(); c.lineWidth = 9; c.beginPath(); c.moveTo(43, 17); c.lineTo(64, 60); c.lineTo(85, 17); c.stroke(); c.beginPath(); c.moveTo(20, 34); c.lineTo(45, 100); c.lineTo(64, 66); c.lineTo(83, 100); c.lineTo(108, 34); c.stroke(); }
    else if (id === 'punto') { c.fillStyle = '#e8ebee'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.fillStyle = '#17408f'; c.beginPath(); c.arc(64, 64, 50, 0, 7); c.fill(); c.fillStyle = '#f4f6f8'; c.font = '700 36px "Arial Narrow", Arial'; c.textAlign = 'center'; c.fillText('FIAT', 64, 77); c.fillRect(30, 40, 68, 3); c.fillRect(30, 86, 68, 3); }
    else if (id === 'delta') { // escudo azul con el volante y la bandera
      const sh = () => { c.beginPath(); c.moveTo(14, 6); c.lineTo(114, 6); c.quadraticCurveTo(116, 74, 64, 124); c.quadraticCurveTo(12, 74, 14, 6); c.closePath(); }; c.fillStyle = '#e8ebee'; sh(); c.fill(); c.shadowBlur = 0; c.save(); c.translate(64, 60); c.scale(.88, .90); c.translate(-64, -60); c.fillStyle = '#123a86'; sh(); c.fill(); c.restore();
      c.strokeStyle = '#eef1f4'; c.lineWidth = 6; c.beginPath(); c.arc(64, 56, 30, 0, 7); c.stroke(); c.fillStyle = '#eef1f4'; c.fillRect(26, 45, 76, 20); c.fillStyle = '#123a86'; c.font = '700 17px "Arial Narrow", Arial'; c.textAlign = 'center'; c.fillText('LANCIA', 64, 61); }
    else if (id === 'mini') { // alas y círculo
      c.fillStyle = '#e4e7ea'; for (const s of [1, -1]) for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(64 + s * 20, 44 + k * 8.4); c.lineTo(64 + s * (62 - k * 5.5), 40 + k * 9.6); c.lineTo(64 + s * (60 - k * 5.5), 46 + k * 9.2); c.lineTo(64 + s * 20, 50 + k * 8); c.fill(); }
      c.beginPath(); c.arc(64, 64, 29, 0, 7); c.fill(); c.shadowBlur = 0; c.fillStyle = '#0b0c0e'; c.beginPath(); c.arc(64, 64, 24.5, 0, 7); c.fill(); c.fillStyle = '#f4f6f8'; c.font = '800 17px Arial'; c.textAlign = 'center'; c.fillText('MINI', 64, 70); }
    else { // silueta rampante simplificada
      c.lineCap = c.lineJoin = 'round'; const P = (w, p) => { c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 4) c.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]); c.stroke(); };
      P(27, [50, 88, 50, 66, 66, 44]); P(24, [66, 40, 72, 32, 80, 30]); P(13, [80, 30, 90, 28, 97, 34]); P(6, [58, 20, 52, 28, 48, 42]);
      P(11, [70, 56, 88, 60, 102, 50]); P(10, [64, 70, 84, 80, 100, 72]); P(14, [46, 94, 34, 104, 40, 116]); P(9, [40, 118, 46, 120, 54, 118]); P(13, [58, 92, 80, 92, 82, 108]); P(9, [82, 112, 88, 117, 96, 115]); P(6, [38, 88, 18, 84, 20, 60, 22, 46, 32, 44]);
    }
  });
}
const plateTex = t => cv(512, 112, (c, w, h) => { c.fillStyle = '#f1f2ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#123c9c'; c.fillRect(0, 0, 44, h); c.fillStyle = '#f7d21a'; for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(22 + 13 * Math.cos(i * PI / 6), 36 + 13 * Math.sin(i * PI / 6), 2.2, 0, 7); c.fill(); } c.fillStyle = '#111'; c.font = 'bold 84px Arial Narrow, Arial'; c.textAlign = 'center'; { const l = c.measureText(t).width; if (l > 436) { c.save(); c.translate(278, 0); c.scale(436 / l, 1); c.fillText(t, 0, 86); c.restore(); } else c.fillText(t, 278, 86); } c.lineWidth = 5; c.strokeStyle = '#111'; c.strokeRect(2, 2, w - 4, h - 4); });


// letras cromadas: canto oscuro, cara que va de cielo a suelo y un filo de luz arriba
const word = (t, font = '900 italic 92px Arial') => cv(512, 128, (c, w, h) => { c.font = font; c.textAlign = 'center'; c.lineJoin = 'round'; const l = c.measureText(t).width; if (l > 490) { c.translate(w / 2, 0); c.scale(490 / l, 1); c.translate(-w / 2, 0); } c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = 6; c.shadowOffsetY = 4; c.lineWidth = 7; c.strokeStyle = '#4b5056'; c.strokeText(t, w / 2, 98); c.shadowColor = 'transparent'; const g = c.createLinearGradient(0, 28, 0, 100); for (const [k, v] of [[0, '#ffffff'], [.38, '#dfe4e9'], [.52, '#8d959e'], [.60, '#b9c0c7'], [1, '#f1f3f5']]) g.addColorStop(k, v); c.lineWidth = 3; c.strokeStyle = '#f7f9fb'; c.strokeText(t, w / 2, 97); c.fillStyle = g; c.fillText(t, w / 2, 98); });
define('plate', t => new THREE.MeshPhysicalMaterial({ map: plateTex(t), roughness: .38, clearcoat: .6, clearcoatRoughness: .12 }));
define('decal', (t, font) => BRANDS[t] ? crestMat(t) : new THREE.MeshStandardMaterial({ map: t[0] === '#' ? word(t.slice(1), font ?? undefined) : badgeTex(t), transparent: true, metalness: .5, roughness: .26, polygonOffset: true, polygonOffsetFactor: -2 }));
