// Concesionario: se elige la marca en una tira y el mapa del mundo vuela al país del que es. A la izquierda, sus coches.
import * as CR from './carrera.js';
import { ORIGIN, homeland } from './marcas.js';
import { flag } from './drivers.js';
import { emblem, emblems } from './emblemas.js';
import { stockLook } from './aspecto.js';
import { COLORS } from './catalogo.js';
const $ = s => document.querySelector(s), eur = v => String(v).replace(/\B(?=(\d{3})+$)/g, '.') + ' €';
/** Página de marcas. Cada fila es una marca con sus coches; la última, todos juntos con filtros. */
export function brandsPage(ui) {
  const o = ui.o, C = o.cfg.career; return { title: 'Concesionario', back: 'c-hub', marcas: true, fotos: true, rows: [...CR.brands().map(b => { const L = CR.browse(o.IDS, { ...CR.FILTERS, brand: b }), q = ORIGIN[b]; return { kind: 'marca', text: b, origin: q, cars: L, sub: `Desde ${eur(Math.min(...L.map(CR.carPrice)))}`, act: () => { const m = L[ui.brandCar] || L[0]; ui.view = m; ui.buyFrom = 'c-marcas'; ui.open(C.owned[m] ? 'c-garaje' : 'c-ficha'); } }; }),
    { kind: 'marca', text: 'Todos los coches', sub: 'Con filtros', act: () => { ui.open('c-comprar'); } }] };
}
export function brands(ui, box) {
  box.innerHTML = ''; ui.cards = ui.def.rows.map((r, i) => { const b = document.createElement('button'); b.className = 'carta marca'; b.innerHTML = `<span>${r.origin ? emblem(r.text, 1.8) + flag(homeland(r.text).flag) : ''}</span><b>${r.text}</b><small>${r.sub}</small>`; b.onclick = () => i === ui.row ? r.act() : pickBrand(ui, i); box.append(b); return b; }); emblems(box); pickBrand(ui, ui.row, true);
}
/** Pasa a la marca `i`: el mapa vuela a su país y la ficha enseña sus coches. */
export function pickBrand(ui, i, first) {
  const o = ui.o, C = o.cfg.career, r = ui.def.rows[i]; if (!first || ui.brand !== i) ui.brandCar = 0; ui.row = ui.brand = i; ui.cards.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-current', k === i); }); const b = ui.cards[i], box = b.parentElement; box.scrollTo({ left: b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2, behavior: first || matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  ui.world.brand(r.origin || null); if (!r.origin) { $('#ficha').innerHTML = `<div class="hoja-p marca-f"><h2>Todos los coches</h2><p class="note">Busca por precio, potencia o tracción entre las ${CR.brands().length} marcas.</p><button class="big">Ver la lista</button></div>`; $('#ficha .big').onclick = r.act; return; }
  const q = r.origin, home = homeland(r.text), now = ui.brandCar, max = CR.catOf(C.cat).max;
  $('#ficha').innerHTML = `<div class="hoja-p marca-f"><p class="origen">${flag(home.flag)}${home.name}, desde ${q.since}</p><h2>${emblem(r.text, 1.5)}${r.text}</h2>${q.gama ? `<p class="gama">${q.gama}</p>` : ''}<p class="note">${q.note}</p><div class="modelos${r.cars.length > 4 ? ' muchos' : ''}">${r.cars.map((m, k) => { const hp = CR.powerOf(m), s = o.stock(m); return `<button class="modelo${k === now ? ' on' : ''}"><canvas></canvas><span><b>${o.shortName(m)}</b><small>${s.year}, <i class="${hp > max ? 'ojo' : ''}">${hp} CV</i>, ${s.kg} kg</small><small>Con piezas, hasta ${CR.limitOf(m)} CV</small></span><em>${C.owned[m] ? 'Tuyo' : eur(CR.carPrice(m))}</em></button>`; }).join('')}</div><button class="big ver">${C.owned[r.cars[now]] ? 'Ir a tu garaje' : 'Ver el coche de cerca'}</button></div>`;
  emblems($('#ficha')); { const L = $('#ficha .modelos'), e = L.children[now]; if (r.cars.length > 4) L.scrollTop = first && ui.listAt?.i === i ? ui.listAt.y : 0; if (e.offsetTop < L.scrollTop || e.offsetTop + e.offsetHeight > L.scrollTop + L.clientHeight) L.scrollTop = e.offsetTop - (L.clientHeight - e.offsetHeight) / 2; ui.listAt = { i, y: L.scrollTop }; L.onscroll = () => { ui.listAt = { i, y: L.scrollTop }; }; } $('#ficha .ver').onclick = r.act; document.querySelectorAll('#ficha .modelo').forEach((e, k) => { e.onclick = () => { if (ui.brandCar === k) return r.act(); ui.brandCar = k; pickBrand(ui, i, true); }; const m = r.cars[k]; o.photo(e.querySelector('canvas'), { model: m, car: stockLook(), color: COLORS[m], slot: 'cartel', stock: true }, m); });
}
