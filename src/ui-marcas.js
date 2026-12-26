// Concesionario: se elige la marca en una tira y el mapa del mundo vuela al país del que es. A la izquierda, sus coches.
import * as CR from './carrera.js';
import { ORIGIN, homeland } from './marcas.js';
import { flag } from './drivers.js';
import { emblem, emblems } from './emblemas.js';
import { stockLook } from './aspecto.js';
import { COLORS } from './catalogo.js';
import { PALETTE } from './ui.js';
const $ = s => document.querySelector(s), eur = v => String(v).replace(/\B(?=(\d{3})+$)/g, '.') + ' €';
/** Página de marcas. Cada fila es una marca con sus coches; la última, todos juntos con filtros. */
export function brandsPage(ui) {
  const o = ui.o, C = o.cfg.career; return { title: 'Concesionario', back: 'c-hub', marcas: true, fotos: true, rows: [...CR.brands().map(b => { const L = CR.browse(o.IDS, { ...CR.FILTERS, brand: b }), q = ORIGIN[b]; return { kind: 'marca', text: b, origin: q, cars: L, sub: `Desde ${eur(Math.min(...L.map(CR.carPrice)))}`, act: () => { const m = L[ui.brandCar] || L[0]; ui.view = m; ui.open('c-modelos'); } }; }),
    { kind: 'marca', text: 'Todos los coches', sub: 'Con filtros', act: () => { ui.open('c-comprar'); } }] };
}
export function brands(ui, box) {
  box.innerHTML = ''; ui.cards = ui.def.rows.map((r, i) => { const b = document.createElement('button'); b.className = 'carta marca'; b.innerHTML = `<span>${r.origin ? emblem(r.text, 1.8) + flag(homeland(r.text).flag) : ''}</span><b>${r.text}</b><small>${r.sub}</small>`; b.onclick = () => i === ui.row ? r.act() : pickBrand(ui, i); box.append(b); return b; }); emblems(box); pickBrand(ui, ui.row, true);
}
/** Pasa a la marca `i`: el mapa vuela a su país y la ficha enseña sus coches. */
export function pickBrand(ui, i, first) {
  const o = ui.o, C = o.cfg.career, r = ui.def.rows[i]; if (!first || ui.brand !== i) ui.brandCar = 0; ui.row = ui.brand = i; ui.cards.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-current', k === i); }); const b = ui.cards[i], box = b.parentElement; box.scrollTo({ left: b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2, behavior: first || matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  ui.world.brand(r.origin || null); if (!r.origin) { $('#ficha').innerHTML = `<div class="hoja-p marca-f"><h2>Todos los coches</h2><p class="note">Busca por precio, potencia o tracción entre las ${CR.brands().length} marcas.</p><button class="big">Ver la lista</button></div>`; $('#ficha .big').onclick = r.act; return; }
  const q = r.origin, home = homeland(r.text), now = ui.brandCar = Math.min(ui.brandCar || 0, r.cars.length - 1), max = CR.catOf(C.cat).max;
  $('#ficha').innerHTML = `<div class="hoja-p marca-f"><p class="origen">${flag(home.flag)}${home.name}, desde ${q.since}</p><h2>${emblem(r.text, 1.5)}${r.text}</h2>${q.gama ? `<p class="gama">${q.gama}</p>` : ''}<p class="note">${q.note}</p><div class="modelos${r.cars.length > 4 ? ' muchos' : ''}">${r.cars.map((m, k) => { const hp = CR.powerOf(m), s = o.stock(m); return `<button class="modelo${k === now ? ' on' : ''}"><canvas></canvas><span><b>${o.shortName(m)}</b><small>${s.year}, <i class="${hp > max ? 'ojo' : ''}">${hp} CV</i>, ${s.kg} kg</small><small>Con piezas, ${isFinite(CR.roomOf(C, m)) ? `hasta ${CR.limitOf(m)} CV` : 'sin límite'}</small></span><em>${C.owned[m] ? 'Tuyo' : eur(CR.carPrice(m))}</em></button>`; }).join('')}</div><button class="big ver">Entrar y ver sus coches</button></div>`;
  emblems($('#ficha')); { const L = $('#ficha .modelos'), e = L.children[now]; if (r.cars.length > 4) L.scrollTop = first && ui.listAt?.i === i ? ui.listAt.y : 0; if (e.offsetTop < L.scrollTop || e.offsetTop + e.offsetHeight > L.scrollTop + L.clientHeight) L.scrollTop = e.offsetTop - (L.clientHeight - e.offsetHeight) / 2; ui.listAt = { i, y: L.scrollTop }; L.onscroll = () => { ui.listAt = { i, y: L.scrollTop }; }; } $('#ficha .ver').onclick = r.act; document.querySelectorAll('#ficha .modelo').forEach((e, k) => { e.onclick = () => { if (ui.brandCar === k) return r.act(); ui.brandCar = k; pickBrand(ui, i, true); }; const m = r.cars[k]; o.photo(e.querySelector('canvas'), { model: m, car: stockLook(), color: COLORS[m], slot: 'cartel', stock: true }, m); });
}

// ---------- dentro de una marca: sus coches en una tira abajo, el elegido delante y su ficha a la izquierda ----------
const LOOK = { a: .62, d: 6.3, h: 1.35, y: .62, x: 0 };
/** Página con los coches de la marca del que se mira. */
export function modelsPage(ui, reach) {
  const o = ui.o, C = o.cfg.career, brand = ui.view && CR.brandOf(ui.view); if (!brand) return null;
  return { title: brand, back: 'c-marcas', coches: true, fotos: true, reach, rows: CR.browse(o.IDS, { ...CR.FILTERS, brand }).map(m => ({ kind: 'carta', id: m, text: o.shortName(m), act: () => order(ui) })) };
}
const order = ui => { const o = ui.o, m = ui.def.rows[ui.row].id; if (o.cfg.career.owned[m]) { ui.view = m; return ui.open('c-garaje'); } if (CR.carPrice(m) > o.cfg.career.money) return o.ping(null); if (o.career.buy(m)) ui.open('c-garaje'); };
export function models(ui, box) {
  const o = ui.o, C = o.cfg.career; box.innerHTML = ''; ui.cards = ui.def.rows.map((r, i) => { const b = document.createElement('button'), mine = C.owned[r.id], p = CR.carPrice(r.id); b.className = `carta ${mine ? 'mine' : p > C.money ? 'poor' : 'sale'}`; b.innerHTML = `<span class="foto-p"><canvas></canvas></span><b>${r.text}</b><small>${CR.powerOf(r.id)} CV, ${mine ? 'tuyo' : eur(p)}</small>`; b.onclick = () => pickModel(ui, i); o.photo(b.querySelector('canvas'), { model: r.id, car: stockLook(), color: COLORS[r.id], slot: 'cartel', stock: true }, r.id); box.append(b); return b; }); pickModel(ui, ui.row, true);
}
/** Pasa al coche `i` de la marca: entra en el escaparate y cambia la ficha. */
export function pickModel(ui, i, first) {
  const o = ui.o, C = o.cfg.career, m = ui.def.rows[i].id, n = ui.def.rows.length; ui.row = ui.brandCar = i; if (ui.view !== m || first) { ui.view = m; o.career.draft(null); o.focus(m); } o.career.aim(LOOK); ui.cards.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-current', k === i); }); const b = ui.cards[i], box = b.parentElement; box.scrollTo({ left: b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2, behavior: first || matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  const q = ORIGIN[CR.brandOf(m)], price = CR.carPrice(m), mine = C.owned[m], now = o.view().colors[m];
  $('#ficha').innerHTML = `<div class="hoja-p modelo-f"><p class="origen">${flag(homeland(CR.brandOf(m)).flag)}${CR.brandOf(m)}, ${o.stock(m).year}<em>${i + 1} de ${n}</em></p><div class="cabeza"><h2>${o.MODELS[m].name}</h2><strong class="${mine ? '' : price > C.money ? 'poor' : 'sale'}">${mine ? 'Tuyo' : eur(price)}</strong></div><div class="rollo">${ui.def.reach(m)}${ui.sheet(m)}</div>${mine ? '' : `<div class="sw">${PALETTE.map(([t, c]) => `<button style="--c1:${c}" class="${c === now ? 'sel' : ''}" data-c="${c}" title="${t}" aria-label="${t}"></button>`).join('')}</div>`}<button class="big comprar"${!mine && price > C.money ? ' disabled' : ''}>${mine ? 'Es tuyo. Ir al garaje' : price > C.money ? `Te faltan ${eur(price - C.money)}` : `Comprar por ${eur(price)}`}</button></div>`;
  $('#ficha .comprar').onclick = () => order(ui); document.querySelectorAll('#ficha .sw button').forEach(e => { e.onclick = () => dye(ui, e.dataset.c); }); $('#ficha').classList.remove('off'); ui.name(); ui.foot();
}
const dye = (ui, c) => { ui.o.career.draft({ id: ui.view, color: c }); document.querySelectorAll('#ficha .sw button').forEach(e => e.classList.toggle('sel', e.dataset.c === c)); };
/** Arriba y abajo cambian el color. */
export function turnColor(ui, d) { const m = ui.view; if (ui.o.cfg.career.owned[m]) return; const i = PALETTE.findIndex(p => p[1] === ui.o.view().colors[m]); dye(ui, PALETTE[(i + d + PALETTE.length) % PALETTE.length][1]); }
