// Emblemas de las quince marcas inventadas, dibujados con formas propias en un cuadro de 128 x 128.
// `ink` pinta el metal; `on` (color) pinta el esmalte de fondo. Sirven para la chapa, el volante y los menús.
const T = Math.PI * 2;
const poly = (c, p) => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); };
const ring = (n, r0, r1, a0 = 0, cx = 64, cy = 64) => Array.from({ length: n * 2 }, (_, i) => { const a = a0 + i * Math.PI / n, r = i % 2 ? r1 : r0; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
const disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, T); };
export const LOGO = {
  // estrella de azulejo de ocho puntas con una zeta en medio
  zalmora: { shape: c => poly(c, ring(8, 60, 46, Math.PI / 8)), draw(c) { c.lineWidth = 6; for (const a of [0, Math.PI / 4]) { poly(c, [0, 1, 2, 3].map(i => [64 + 52 * Math.cos(a + i * T / 4), 64 + 52 * Math.sin(a + i * T / 4)])); c.stroke(); } poly(c, [[43, 43], [85, 43], [85, 53], [61, 75], [85, 75], [85, 85], [43, 85], [43, 75], [67, 53], [43, 53]]); c.fill(); } },
  // concha de caracol
  clairval: { shape: c => disc(c, 64, 64, 60), draw(c) { c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 90; i++) { const t = i / 90, a = t * T * 2.15 - .5, r = 5 + 42 * t ** 1.15, x = 66 + Math.cos(a) * r, y = 62 + Math.sin(a) * r; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); } },
  // dos cumbres dentro de un hexágono
  moravik: { shape: c => poly(c, [0, 1, 2, 3, 4, 5].map(i => [64 + 60 * Math.cos(i * T / 6), 64 + 60 * Math.sin(i * T / 6)])), draw(c) { c.lineWidth = 6; poly(c, [0, 1, 2, 3, 4, 5].map(i => [64 + 54 * Math.cos(i * T / 6), 64 + 54 * Math.sin(i * T / 6)])); c.stroke(); poly(c, [[26, 84], [48, 40], [64, 66], [80, 40], [102, 84], [88, 84], [79, 64], [64, 88], [49, 64], [40, 84]]); c.fill(); } },
  // rueda dentada coronada
  kronwerk: { shape: c => disc(c, 64, 64, 60), draw(c) { c.lineWidth = 7; disc(c, 64, 68, 34); c.stroke(); for (let i = 0; i < 9; i++) { const a = Math.PI * (.02 + i / 8 * .96); c.save(); c.translate(64 + Math.cos(a) * 43, 68 + Math.sin(a) * 43); c.rotate(a); c.fillRect(-5, -5, 11, 10); c.restore(); } poly(c, [[34, 44], [26, 10], [46, 26], [64, 4], [82, 26], [102, 10], [94, 44]]); c.fill(); c.fillRect(45, 60, 38, 7); c.fillRect(45, 73, 38, 7); } },
  // estrella del norte sobre una aurora
  nordhem: { shape: c => { c.beginPath(); c.roundRect(5, 5, 118, 118, 30); }, draw(c) { poly(c, ring(4, 50, 9, -Math.PI / 2, 64, 56)); c.fill(); c.lineWidth = 6; c.lineCap = 'round'; for (const k of [0, 13]) { c.beginPath(); c.moveTo(20, 92 + k); c.bezierCurveTo(44, 76 + k, 84, 110 + k, 108, 92 + k); c.stroke(); } } },
  // bellota
  wexcombe: { shape: c => { c.beginPath(); c.ellipse(64, 64, 46, 60, 0, 0, T); }, draw(c) { c.lineWidth = 4; c.beginPath(); c.ellipse(64, 64, 41, 55, 0, 0, T); c.stroke(); c.beginPath(); c.moveTo(42, 60); c.bezierCurveTo(42, 92, 58, 98, 64, 108); c.bezierCurveTo(70, 98, 86, 92, 86, 60); c.closePath(); c.fill(); c.beginPath(); c.moveTo(36, 54); c.bezierCurveTo(38, 30, 90, 30, 92, 54); c.closePath(); c.fill(); c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(64, 34); c.quadraticCurveTo(64, 24, 72, 19); c.stroke(); } },
  // cometa de tres colas
  aldori: { shape: c => poly(c, [[64, 124], [8, 26], [36, 6], [92, 6], [120, 26]]), draw(c) { poly(c, ring(5, 21, 9, -Math.PI / 2, 44, 80)); c.fill(); for (const [x, y, k] of [[88, 20, 0], [104, 30, 9], [72, 16, -9]]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(70 + k, 44 + k * .3, 52 + k * .5, 66 + k * .2); c.lineTo(58 + k * .7, 73 + k * .4); c.quadraticCurveTo(80 + k, 50 + k * .5, x + 7, y + 4); c.closePath(); c.fill(); } } },
  // pino de tres copas
  takumori: { shape: c => disc(c, 64, 64, 60), draw(c) { c.lineWidth = 5; disc(c, 64, 64, 55); c.stroke(); for (const [y, w, h] of [[20, 24, 26], [42, 34, 28], [66, 44, 28]]) { c.beginPath(); c.moveTo(64, y); c.quadraticCurveTo(64 + w * .35, y + h * .55, 64 + w, y + h); c.quadraticCurveTo(64, y + h * .72, 64 - w, y + h); c.quadraticCurveTo(64 - w * .35, y + h * .55, 64, y); c.fill(); } c.fillRect(59, 90, 10, 18); } },
  // remolino de tres palas
  kazeno: { shape: c => disc(c, 64, 64, 60), draw(c) { for (let i = 0; i < 3; i++) { c.save(); c.translate(64, 64); c.rotate(i * T / 3); c.beginPath(); c.moveTo(6, -4); c.bezierCurveTo(14, -34, 44, -52, 54, -18); c.bezierCurveTo(40, -36, 24, -22, 20, 6); c.closePath(); c.fill(); c.restore(); } disc(c, 64, 64, 7); c.fill(); } },
  // alero doble sobre una gota
  sorabi: { shape: c => { c.beginPath(); c.moveTo(1, 64); c.quadraticCurveTo(34, 26, 64, 6); c.quadraticCurveTo(94, 26, 127, 64); c.quadraticCurveTo(94, 102, 64, 122); c.quadraticCurveTo(34, 102, 1, 64); }, draw(c) { c.lineWidth = 8; c.lineCap = 'round'; for (const k of [0, 16]) { c.beginPath(); c.moveTo(20 + k * .5, 44 + k); c.quadraticCurveTo(64, 62 + k * 1.1, 64, 36 + k); c.quadraticCurveTo(64, 62 + k * 1.1, 108 - k * .5, 44 + k); c.stroke(); } disc(c, 64, 90, 8); c.fill(); } },
  // meseta con el sol detrás
  redmesa: { shape: c => { c.beginPath(); c.roundRect(3, 26, 122, 76, 10); }, draw(c) { c.beginPath(); c.arc(64, 66, 27, Math.PI, 0); c.closePath(); c.fill(); poly(c, [[10, 94], [30, 70], [46, 70], [50, 76], [78, 76], [82, 70], [98, 70], [118, 94]]); c.fill(); for (const x of [0, 1, 2, 3, 4]) { const a = Math.PI * (1.12 + x * .19); c.save(); c.translate(64 + Math.cos(a) * 32, 66 + Math.sin(a) * 32); c.rotate(a); c.fillRect(0, -2, 6, 4); c.restore(); } } },
  // herradura con un cerro dentro
  colterra: { shape: c => { c.beginPath(); c.roundRect(8, 6, 112, 116, 26); }, draw(c) { c.lineWidth = 14; c.beginPath(); c.moveTo(34, 106); c.bezierCurveTo(12, 66, 26, 20, 64, 20); c.bezierCurveTo(102, 20, 116, 66, 94, 106); c.stroke(); poly(c, [[42, 92], [58, 56], [66, 68], [73, 58], [86, 92]]); c.fill(); } },
  // cuernos de antílope en uve
  veldrand: { shape: c => poly(c, [[14, 8], [114, 8], [114, 76], [64, 122], [14, 76]]), draw(c) { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(64 + s * 5, 92); c.bezierCurveTo(64 + s * 40, 70, 64 + s * 4, 48, 64 + s * 36, 16); c.bezierCurveTo(64 + s * 24, 46, 64 + s * 54, 66, 64 + s * 13, 100); c.closePath(); c.fill(); } poly(c, [[64, 84], [73, 98], [64, 114], [55, 98]]); c.fill(); } },
  // hoja con un ojo
  caipora: { shape: c => { c.beginPath(); c.moveTo(64, 4); c.bezierCurveTo(128, 40, 118, 104, 64, 124); c.bezierCurveTo(10, 104, 0, 40, 64, 4); }, draw(c) { c.lineWidth = 7; c.beginPath(); c.moveTo(20, 66); c.quadraticCurveTo(64, 24, 108, 66); c.quadraticCurveTo(64, 108, 20, 66); c.closePath(); c.stroke(); disc(c, 64, 66, 14); c.fill(); c.beginPath(); c.moveTo(64, 12); c.lineTo(64, 38); c.moveTo(64, 94); c.lineTo(64, 116); c.stroke(); } },
  // martillo de forja y chispa
  ilmari: { shape: c => poly(c, [[38, 5], [90, 5], [123, 38], [123, 90], [90, 123], [38, 123], [5, 90], [5, 38]]), draw(c) { c.save(); c.translate(64, 64); c.rotate(-Math.PI / 4); c.fillRect(-26, -38, 52, 24); c.fillRect(-6, -16, 12, 62); c.restore(); poly(c, ring(4, 20, 5, 0, 92, 90)); c.fill(); } },
};
/** Pinta el emblema de una marca a tamaño `s`. mode: 'chapa' (metal sobre esmalte), 'plano' (un solo color `ink`). */
export function drawLogo(c, id, s, { ink = '#f1f3f5', on, rim = '#dfe3e7', x = 0, y = 0 } = {}) {
  const L = LOGO[id]; if (!L) return; c.save(); c.translate(x, y); c.scale(s / 128, s / 128); c.lineJoin = 'round'; if (on) { L.shape(c); c.fillStyle = on; c.fill(); c.lineWidth = 5; c.strokeStyle = rim; c.save(); L.shape(c); c.clip(); L.shape(c); c.lineWidth = 9; c.stroke(); c.restore(); c.translate(64, 64); c.scale(.84, .84); c.translate(-64, -64); } c.fillStyle = c.strokeStyle = ink; c.lineCap = 'butt'; L.draw(c); c.restore();
}
