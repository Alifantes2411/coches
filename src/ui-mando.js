// Todo con el mando, sin ratón: pasar a lo que se puede pulsar en la parte derecha de la pantalla (pilotos de una tabla) y subir y bajar cualquier página con el stick derecho.
const $ = s => document.querySelector(s), seen = e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed' && !e.classList.contains('off');
/** Lo que se puede pulsar a la derecha de los botones en la pantalla de ahora. */
const targets = ui => { const box = { menu: '#lienzo', results: '#rtab', standings: '#stab' }[ui.screen], e = box && $(box); return e && seen(e) ? [...e.querySelectorAll('.pulsa, button:not([disabled])')].filter(seen) : []; };
const here = ui => `${ui.screen}|${ui.screen === 'menu' ? ui.page : ''}`;
/** Hay algo a la derecha adonde ir. */
export const beside = ui => targets(ui).length > 0;
function paint(ui, T, go) { document.querySelectorAll('.mira').forEach(e => e.classList.remove('mira')); document.body.classList.toggle('enzona', !!ui.zona); if (!ui.zona) return; T[ui.zona.i].classList.add('mira'); if (go) T[ui.zona.i].scrollIntoView({ block: 'nearest' }); }
export function leaveSide(ui) { if (ui.zona) { ui.zona = null; paint(ui); } }
/** Se pasa a la derecha: a tu lado de la tabla o a la primera fila. */
export function enterSide(ui) { const T = targets(ui); if (!T.length) return false; ui.zona = { at: here(ui), i: 0 }; paint(ui, T, true); ui.o.ping(false); return true; }
/** La siguiente en esa dirección: la más cercana en línea recta. */
function next(T, i, dx, dy) {
  const at = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r]; }, [x, y, a] = at(T[i]); let best = -1, score = 1e9;
  T.forEach((e, k) => { if (k === i) return; const [u, v, r] = at(e), go = dx ? (u - x) * dx : (v - y) * dy, off = dx ? Math.abs(v - y) : Math.max(0, r.left - a.right, a.left - r.right); if (go < 4 || dx && (dx > 0 ? r.left < a.right - 4 : r.right > a.left + 4)) return; const s = dx ? go * .2 + off : go + off * 6; if (s < score) { score = s; best = k; } }); return best;
}
/** Mientras se está a la derecha, las direcciones y los botones son para esa parte. Devuelve si se ha encargado. */
export function sideNav(ui, ev) {
  if (!ui.zona) return false; const T = targets(ui); if (ui.zona.at !== here(ui) || !T.length) { leaveSide(ui); return false; } ui.zona.i = Math.min(ui.zona.i, T.length - 1);
  const dx = (ev.right ? 1 : 0) - (ev.left ? 1 : 0), dy = (ev.down ? 1 : 0) - (ev.up ? 1 : 0); if (ev.back) { leaveSide(ui); ui.o.ping(false); return true; } if (ev.ok) { T[ui.zona.i].click(); return true; }
  if (dx || dy) { const k = next(T, ui.zona.i, dy ? 0 : dx, dy); if (k >= 0) { ui.zona.i = k; ui.o.ping(false); } else if (dx < 0 && !dy) { leaveSide(ui); ui.o.ping(false); return true; } }
  if (dx || dy || !T[ui.zona.i].classList.contains('mira')) paint(ui, T, dx || dy); return !(ev.pause || ev.start || ev.prev || ev.next);
}

// ---------- stick derecho ----------
let list = null;
/** Lo que se puede subir y bajar ahora, empezando por donde se está. */
function movable() {
  const top = $('#capa'), root = top && top.childElementCount && !top.classList.contains('off') && seen(top) ? top : document.body, L = [];
  for (const e of root.querySelectorAll('*')) if (e.scrollHeight > e.clientHeight + 6 && e.clientHeight > 40 && /auto|scroll/.test(getComputedStyle(e).overflowY) && seen(e)) { const r = e.getBoundingClientRect(); if (r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight) L.push([e.querySelector('.mira') ? 0 : root !== document.body && e.matches('main') ? 1 : e.querySelector('.on') ? 2 : 3, -r.width * r.height, e]); }
  return L.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(q => q[2]);
}
/** `v`: stick derecho de -1 (arriba) a 1 (abajo). Mueve lo primero que pueda ir hacia allí; al llegar al final sigue con lo siguiente al volver a empujar. */
export function scroll(v, dt) {
  if (Math.abs(v) < .12) { list = null; return; } if (!list) { const e = movable().find(e => v < 0 ? e.scrollTop > 1 : e.scrollTop < e.scrollHeight - e.clientHeight - 1); list = { e, y: e?.scrollTop || 0 }; } if (!list.e) return;
  list.y = Math.max(0, Math.min(list.e.scrollHeight - list.e.clientHeight, list.y + Math.sign(v) * v * v * innerHeight * 2.2 * dt)); list.e.scrollTo({ top: list.y, behavior: 'instant' });
}
