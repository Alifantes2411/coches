// Cómo se ve el juego de sacar bollos: la chapa refleja un tablero de tubos de luz, como en un taller de verdad, y las líneas se tuercen donde está hundida. Las reglas están en bollos.js.
import { ALTO, GH, GW, MUELLE, PUNTA } from './bollos.js';
import { clock, put } from './ui-faena.js';
const W = 416, H = 260, K = .0052, PINT = ['#b3261a', '#1d4f9c', '#d9dde0', '#23282b', '#0f6b4a', '#c98a12', '#6b2f86'], smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Lo que no cambia de cada punto de la foto: su casilla del relieve y el reflejo de la chapa lisa, que ya trae la curva y el nervio de una puerta. */
const MAPA = (() => { const n = W * H, q = new Uint16Array(n), a = new Float32Array(n), b = new Float32Array(n), v0 = new Float32Array(n), luz = new Float32Array(n), grano = new Float32Array(n); let s = 7; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x, X = (x + .5) / W, Y = (y + .5) / H * ALTO, u = Math.max(0, Math.min(GW - 1.001, X * GW - .5)), v = Math.max(0, Math.min(GH - 1.001, Y * GW - .5)), i = Math.floor(u), j = Math.floor(v); q[k] = j * GW + i; a[k] = u - i; b[k] = v - j; v0[k] = Y + .10 * (X - .5) ** 2 + .035 * smooth(.40, .47, Y + .05 * X) - .10 * X * .25; luz[k] = .50 + .34 * (1 - Y / ALTO) - .5 * ((X - .5) ** 2 + (Y / ALTO - .5) ** 2) * .7; s = (s * 16807) % 2147483647; grano[k] = (s / 2147483647 - .5) * .05; } return { q, a, b, v0, luz, grano }; })(), GX = new Float32Array(GW * GH), GY = new Float32Array(GW * GH);
const rgb = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''), v = m ? parseInt(m[1], 16) : 0xb3261a; return [v >> 16 & 255, v >> 8 & 255, v & 255].map(q => (q / 255) ** 2.2); };
/** Pinta la chapa: cada punto mira al tablero de luces según lo inclinado que está. */
function refleja(ctx, img, G, color) {
  const Z = G.Z, D = img.data, m = MAPA, com = G.p * MUELLE, R2 = PUNTA * PUNTA, z = (i, j) => { const k = j * GW + i, dx = (i + .5) / GW - G.x, dy = (j + .5) / GW - G.y; return Z[k] + (com > .004 ? com * Math.exp(-(dx * dx + dy * dy) / R2) : 0); };
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const i0 = Math.max(0, i - 1), i1 = Math.min(GW - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(GH - 1, j + 1); GX[j * GW + i] = (z(i1, j) - z(i0, j)) / (i1 - i0) * GW; GY[j * GW + i] = (z(i, j1) - z(i, j0)) / (j1 - j0) * GW; }
  const [r, g, b] = color; for (let k = 0, o = 0; k < W * H; k++, o += 4) {
    const q = m.q[k], a = m.a[k], c = m.b[k], e = (1 - a) * (1 - c), f = a * (1 - c), h = (1 - a) * c, w = a * c, sy = GY[q] * e + GY[q + 1] * f + GY[q + GW] * h + GY[q + GW + 1] * w, sx = GX[q] * e + GX[q + 1] * f + GX[q + GW] * h + GX[q + GW + 1] * w;
    let t = (m.v0[k] + K * (sy + sx * .35)) / .0745; t = Math.abs(t - Math.floor(t) - .5) * 2; const I = t < .26 ? 1 : t > .56 ? 0 : 1 - smooth(.26, .56, t), L = Math.max(.10, Math.min(1.5, m.luz[k] - sy * .034 - sx * .020 + m.grano[k])), s = I * .60 + .03;
    D[o] = 255 * Math.min(1, r * L + s) ** .4545; D[o + 1] = 255 * Math.min(1, g * L + s) ** .4545; D[o + 2] = 255 * Math.min(1, b * L + s * 1.04) ** .4545; D[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
/** Lo que se le dice al jugador según lo que tiene bajo la palanca. */
const dice = G => { const z = G.aqui; return G.ready > 0 ? 'Mira dónde se tuercen las líneas' : G.p > .08 && z === 'bien' ? 'Ahí ya está lisa: no empujes' : G.p > .08 && z === 'bulto' ? 'Para, que sale un bulto' : G.p > .08 && !G.sube ? 'Aprieta más: solo se comba' : G.sube > 0 ? 'Eso es, sube poco a poco' : z === 'hondo' ? 'Aquí está hundida: empuja' : z === 'bulto' ? 'Un bulto: dale con el martillo' : G.liso > .86 ? 'Casi un espejo: dalo por bueno' : 'Busca dónde se tuercen las líneas'; };
export const STAGE_BOLLOS = {
  html: G => `<div class="mesa bollos"><div class="chapa-b"><canvas width="${W}" height="${H}"></canvas><span class="palanca"></span></div><div class="orden"><b></b><p></p><div class="reloj"><i></i></div><strong></strong><button class="poner martillo">Martillo</button><button class="poner listo">Dar por bueno</button></div></div>`,
  paint(G, e) {
    const c = e.querySelector('canvas'); if (!c.pinta) { c.pinta = c.getContext('2d'); c.img = c.pinta.createImageData(W, H); c.tono = rgb(G.job?.color || PINT[(G.job?.seed || 0) % PINT.length]); c.v = -1; } // solo se repinta cuando la chapa se mueve o se comba
    const com = G.p > .025 ? `${(G.p * 60).toFixed(0)},${(G.x * W).toFixed(0)},${(G.y * W).toFixed(0)}` : '', ya = `${G.v}/${com}`; if (c.v !== ya) { c.v = ya; refleja(c.pinta, c.img, G, c.tono); }
    const p = e.querySelector('.palanca'); p.style.left = `${(G.x * 100).toFixed(2)}%`; p.style.top = `${(G.y / ALTO * 100).toFixed(2)}%`; p.style.setProperty('--p', G.p.toFixed(2)); p.className = `palanca ${G.aqui}${G.sube > 0 ? ' sube' : ''}`; if (p.n !== G.golpes) { p.n = G.golpes; if (G.golpes) { p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; p.classList.add('toc'); } } else if (G.golpes && !G.p) p.classList.add('toc');
    put(e.querySelector('.orden b'), dice(G)); put(e.querySelector('.orden p'), `${G.n} bollos · ${Math.ceil(G.max - G.t)} s`); put(e.querySelector('.orden strong'), `${Math.round(G.liso * 100)} % lisa`); clock(e.querySelector('.orden .reloj i'), 1 - G.t / G.max); e.classList.toggle('bien', G.sube > 0 && G.aqui === 'hondo'); e.classList.toggle('mal', G.p > CASI && G.aqui !== 'hondo');
  },
  keys: ok => [['Stick o flechas', 'Mover la palanca'], ['R2 o Espacio', 'Empujar'], [ok, 'Martillo'], ['△ o C', 'Dar por bueno']],
  ev(G, ev) { if (ev.cam && !ev.rep) { const r = G.entrega(); return r === null ? undefined : r; } if (ev.ok && !ev.esp && !ev.rep) { const r = G.golpea(); return r === null ? undefined : r; } }, // el Espacio también es «aceptar» en los menús: aquí solo empuja
  shake: G => G.sube > 0 ? [G.aqui === 'hondo' ? .12 : .45, .12 + G.sube * .25] : G.p > .1 ? [0, G.p * .16] : null,
  wire(G, e, hit) {
    const v = e.querySelector('.chapa-b'), M = { ax: G.x, ay: G.y, gat: 0 }, va = ev => { const b = v.getBoundingClientRect(); M.ax = (ev.clientX - b.left) / b.width; M.ay = (ev.clientY - b.top) / b.height * ALTO; G.mouse = M; };
    v.onpointermove = ev => { if (ev.movementX || ev.movementY || ev.pointerType !== 'mouse') va(ev); }; v.onpointerdown = ev => { va(ev); if (ev.button === 2) return hit({ ok: true }); M.gat = 1; try { v.setPointerCapture(ev.pointerId); } catch { } }; v.onpointerup = v.onpointercancel = () => { M.gat = 0; }; v.oncontextmenu = ev => ev.preventDefault();
    e.querySelector('.martillo').onclick = () => hit({ ok: true }); e.querySelector('.listo').onclick = () => hit({ cam: true });
  },
  why: G => `La chapa ha quedado ${G.liso > .86 ? 'como un espejo' : G.liso > .7 ? 'casi lisa' : G.liso > .4 ? 'a medio enderezar' : 'peor que mal'}: ${Math.round(G.liso * 100)} % lisa en ${Math.round(G.t)} segundos.`,
};
const CASI = .3;
