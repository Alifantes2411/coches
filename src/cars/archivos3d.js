// De dónde salen los coches de Blender: un guion por coche en la carpeta coches3d, al lado de coches.html (los hace tools/coches3d.mjs). Cargados como guiones valen igual desde el disco que desde una web.
// Cada guion deja su texto en window.COCHES3D y aquí se borra en cuanto se lee: solo queda en memoria el coche ya abierto.
import { abreCoche, abreComun } from './formato3d.js';
import { cargaTexturas } from './materiales3d.js';
import { preparaHilo } from './destruccion.js';

const bytes = s => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const b = atob(s), n = b.length, o = new Uint8Array(n); for (let i = 0; i < n; i++) o[i] = b.charCodeAt(i); return o; };
function pide(n) { return new Promise((ok, no) => { const s = document.createElement('script'), fin = () => { s.remove(); const q = window.COCHES3D?.[n]; if (!q) return no(new Error(`coches3d/${n}.js está dañado`)); delete window.COCHES3D[n]; ok(q); }; s.src = `coches3d/${n}.js`; s.onload = fin; s.onerror = () => { s.remove(); no(new Error(`falta coches3d/${n}.js`)); }; document.head.appendChild(s); }); }
let comun = null;
/** Piezas y texturas que comparten todos, y el hilo que calcula los golpes. */
const base = () => comun ??= pide('comun').then(async q => { const [C, T, hilo] = await Promise.all([abreComun(bytes(q.piezas)), texturas(q.texturas), preparaHilo()]); return { C, T, hilo }; }).catch(e => { comun = null; throw e; });
async function texturas(Q) { const url = {}; for (const n in Q) url[n] = URL.createObjectURL(new Blob([bytes(Q[n])], { type: 'image/webp' })); try { return await cargaTexturas(n => url[n]); } finally { for (const n in url) URL.revokeObjectURL(url[n]); } }
/** Lee el coche `id`: { a: archivo abierto, T: texturas, hilo }. Falla si no está. */
export async function abre3d(id) { const [B, q] = await Promise.all([base(), pide(id)]); return { a: await abreCoche(bytes(q), B.C), T: B.T, hilo: B.hilo }; }
