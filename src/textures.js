// Texturas pequeñas dibujadas al arrancar; las fotográficas están en assets.js.
import * as THREE from 'three';
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function canvasTex(w, h, fn, o = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = o.aniso || 8; if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

export function makeTextures() {
  const T = {};
  T.fence = canvasTex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(175,180,186,.95)'; g.lineWidth = 2.4; for (let i = -1; i <= 2; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 64, 64); g.moveTo(i * 32 + 64, 0); g.lineTo(i * 32, 64); g.stroke(); } }, { repeat: true });
  T.smoke = canvasTex(128, 128, g => { const q = rng(9); for (let i = 0; i < 46; i++) { const a = q() * 6.28, R = q() * 30, x = 64 + Math.cos(a) * R, y = 64 + Math.sin(a) * R, s = 14 + q() * 18, gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, 'rgba(255,255,255,.13)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } });
  // sombra de contacto (2,35 x 4,75 m): bajos del coche y, más marcada, la huella de cada neumático
  T.blob = canvasTex(256, 512, (g, w, h) => { const X = w / 2.35, Y = h / 4.75; g.filter = 'blur(15px)'; g.fillStyle = 'rgba(0,0,0,.90)'; g.beginPath(); g.roundRect(w / 2 - .74 * X, h / 2 - 1.80 * Y, 1.48 * X, 3.60 * Y, 34); g.fill(); for (const [b, rx, ry, a] of [[7, .165, .25, .80], [3, .120, .13, .97]]) { g.filter = `blur(${b}px)`; g.fillStyle = `rgba(0,0,0,${a})`; for (const sx of [-1, 1]) for (const sy of [-1, 1]) { g.beginPath(); g.ellipse(w / 2 + sx * .705 * X, h / 2 + sy * 1.226 * Y, rx * X, ry * Y, 0, 0, 7); g.fill(); } } });
  return T;
}
