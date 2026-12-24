// Mapa del modo carrera: mundo → continente → país. Se maneja igual con ratón, teclado y mando. El dibujo sale de tools/recursos/mapa.mjs.
import M from './assets/mapa.json';
import { cupsIn } from './carrera.js';
const $ = s => document.querySelector(s), NAMES = { eu: 'Europa', af: 'África', as: 'Asia', na: 'Norteamérica', sa: 'Sudamérica', oc: 'Oceanía' }, SPOT = { eu: [2020, 690], af: [1990, 1190], as: [2720, 880], na: [800, 800], sa: [1240, 1470], oc: [3134, 1580] }, OPEN = { eu: ['ES', 'IT'] };
// de cada torneo, su región y dónde se clava cada circuito
const PIN = { alcaniz: ['Alcañiz', 'Teruel'], riglos: ['Mallos de Riglos', 'Huesca'], autodromo: ['Autódromo', 'Florencia'], costa: ['Circuito de la Costa', 'Grosseto'] }, name = id => M.paises.find(p => p.id === id).n, list = L => L.length > 1 ? L.slice(0, -1).join(', ') + ' e ' + L.at(-1) : L[0];
export const placeName = name;
const AT = ' transform="translate(124 -4)"'; // el recuadro de Canarias, a la derecha: a la izquierda lo tapa el menú
const still = matchMedia('(prefers-reduced-motion:reduce)');
export class WorldMap {
  /** `o`: enter(país) al entrar en uno abierto, home() al salir, ping() sonido, kbd() teclas de aceptar y volver. */
  constructor(o) {
    this.o = o; this.level = 'mundo'; this.cont = 'eu'; this.country = 'ES'; this.box = null; const box = $('#mapa');
    box.innerHTML = `<svg aria-hidden="true"><g class="red">${Array.from({ length: 13 }, (_, i) => `<path d="M${i * 300} -400V1900"/>`).join('')}${Array.from({ length: 9 }, (_, i) => `<path d="M-900 ${i * 220 - 100}H4500"/>`).join('')}</g><g class="tierra">${M.paises.map((p, i) => `<path data-i="${i}" data-c="${p.c}" d="${p.d}"/>`).join('')}</g>${Object.entries(M.provincias).map(([id, L]) => `<g class="es" data-p="${id}">${L.map(p => `<path data-r="${p.r}" d="${p.d}"${p.r === 'Canarias' ? AT : ''}/>`).join('')}${id === 'ES' ? `<rect x="${M.canarias[0]}" y="${M.canarias[1]}" width="${M.canarias[2]}" height="${M.canarias[3]}"${AT}/>` : ''}</g>`).join('')}</svg><div class="rotulos"></div><div class="cab"><p class="ruta"></p><h1></h1><p class="nota"></p><div class="pie"></div></div>`;
    this.svg = box.firstChild; this.tags = box.children[1]; this.head = box.children[2]; this.paths = [...this.svg.querySelectorAll('.tierra path')];
    const at = e => { const i = e.target.dataset?.i; return i === undefined ? null : M.paises[i]; }, hover = e => { const p = at(e); if (!p || this.busy) return; if (this.level === 'mundo') this.focus(p.c); else if (this.level === 'cont' && p.c === this.cont && p.id) this.focus(p.id); };
    this.svg.onpointermove = hover; this.svg.onclick = e => { const p = at(e); if (this.busy || this.level === 'es') return; if (!p) return; if (this.level === 'mundo') { this.focus(p.c); this.ok(); } else if (p.c === this.cont && p.id) { this.focus(p.id); this.ok(); } else if (p.c !== this.cont) this.back(); }; addEventListener('resize', () => { if (!box.classList.contains('off')) this.fit(true); });
  }
  target() { const b = this.level === 'mundo' ? M.mundo : this.level === 'cont' ? M.cont[this.cont] : M.caja[this.country], w = innerWidth, h = innerHeight, rem = parseFloat(getComputedStyle(document.documentElement).fontSize), l = w > 900 && this.level !== 'mundo' ? 33 * rem : 0, t = this.level === 'mundo' ? 9 * rem : 2 * rem, d = this.level === 'mundo' ? 2 * rem : 3 * rem, k = Math.min((w - l - 2 * rem) / b[2], (h - t - d) / b[3]); return [b[0] + b[2] / 2 - (l + (w - l) / 2) / k, b[1] + b[3] / 2 - (t + (h - t - d) / 2) / k, w / k, h / k]; }
  /** Encuadra el nivel actual; con movimiento salvo que se pida quieto. */
  fit(now) {
    clearTimeout(this.timer); const a = this.box, b = this.target(), set = v => { this.box = v; this.svg.setAttribute('viewBox', v.map(q => q.toFixed(2)).join(' ')); this.place(); }; $('#mapa').dataset.nivel = this.level; if (now || !a || still.matches) { this.busy = false; this.tags.style.opacity = 1; return set(b); }
    this.busy = true; this.tags.style.opacity = 0; const t0 = performance.now(), T = 750, c = v => [v[0] + v[2] / 2, v[1] + v[3] / 2], [ca, cb] = [c(a), c(b)], z = Math.log(b[2] / a[2]); // el acercamiento es parejo si se interpola el logaritmo del ancho
    const step = () => { const t = Math.min(1, (performance.now() - t0) / T), e = t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, w = a[2] * Math.exp(z * e), h = w * b[3] / b[2], q = Math.abs(z) < .01 ? e : (w - a[2]) / (b[2] - a[2]); set([ca[0] + (cb[0] - ca[0]) * q - w / 2, ca[1] + (cb[1] - ca[1]) * q - h / 2, w, h]); if (t < 1) this.timer = setTimeout(step, 14); else { set(b); this.busy = false; this.tags.style.opacity = 1; } }; step();
  }
  place() { const [x, y, w] = this.box, k = innerWidth / w; for (const e of this.tags.children) e.style.transform = `translate(${((e.dataset.x - x) * k).toFixed(1)}px,${((e.dataset.y - y) * k).toFixed(1)}px)`; }
  show(level) { $('#mapa').classList.remove('off'); this.level = level; this.draw(); this.fit(!this.box); }
  hide() { $('#mapa').classList.add('off'); }
  list() { return this.level === 'mundo' ? Object.entries(SPOT).map(([id, p]) => ({ id, p })) : M.paises.filter(q => q.c === this.cont && q.id && q.p); }
  get now() { return this.level === 'mundo' ? this.cont : this.country; }
  focus(id) { if (id === this.now) return; if (this.level === 'mundo') this.cont = id; else this.country = id; this.o.ping?.(); this.draw(); this.place(); }
  draw() {
    const w = this.level === 'mundo', open = OPEN[this.cont] || []; this.paths.forEach((e, i) => { const p = M.paises[i]; e.setAttribute('class', w ? (p.c === this.cont ? 'on' : '') + (OPEN[p.c]?.includes(p.id) ? ' abre' : '') : (p.c === this.cont ? 'cerca' : 'lejos') + (this.level === 'cont' && p.id && p.id === this.country ? ' on' : '') + (OPEN[p.c]?.includes(p.id) ? ' abre' : '')); }); this.svg.querySelectorAll('.es').forEach(g => { g.classList.toggle('off', g.dataset.p !== this.country); const R = cupsIn(g.dataset.p).map(c => c.region); g.querySelectorAll('path').forEach(e => e.classList.toggle('abre', R.includes(e.dataset.r))); });
    const tag = (x, y, t, s, c = '') => `<div class="${c}" data-x="${x}" data-y="${y}"><b>${t}</b><small>${s}</small></div>`, C = M.paises.find(p => p.id === this.country), h = this.head.children, k = this.o.kbd();
    this.tags.innerHTML = w ? Object.entries(SPOT).map(([id, [x, y]]) => tag(x, y, NAMES[id], OPEN[id] ? `${OPEN[id].length} países disponibles` : 'Próximamente', (id === this.cont ? 'on' : '') + (OPEN[id] ? ' abre' : ''))).join('') : this.level === 'cont' ? (C && C.c === this.cont && !open.includes(C.id) ? tag(C.p[0], C.p[1], C.n, 'Próximamente', 'on') : '') + open.map(id => tag(...M.paises.find(p => p.id === id).p.slice(0, 2), name(id), cupsIn(id).map(c => c.name).join(', '), 'abre' + (this.country === id ? ' on' : ''))).join('') : cupsIn(this.country).flatMap(c => c.rounds).map(({ track: t }) => tag(...M.ciudad[t], ...PIN[t], 'chincheta' + (t === 'autodromo' ? ' alta' : ''))).join('');
    if (this.level === 'es') return; const yes = w ? !!OPEN[this.cont] : open.includes(this.country); h[0].textContent = w ? 'Mapa' : 'Mundo'; h[1].textContent = w ? 'Elige continente' : NAMES[this.cont]; h[2].textContent = w ? `${NAMES[this.cont]}: ${yes ? `${list(open.map(name))} ya tienen campeonatos.` : 'todavía sin campeonatos.'}` : `${C?.c === this.cont ? C.n : ''}${C?.c === this.cont ? yes ? ': disponible.' : ': próximamente.' : ''}`;
    h[3].innerHTML = `<button class="back"><kbd>${k[1]}</kbd>Volver</button><button class="ok"${yes || w ? '' : ' disabled'}><kbd>${k[0]}</kbd>Entrar</button>`; h[3].children[0].onclick = () => this.back(); h[3].children[1].onclick = () => this.ok();
  }
  ok() { if (this.busy) return; if (this.level === 'mundo') { const L = M.paises.filter(p => p.c === this.cont && p.id && p.p); this.country = OPEN[this.cont]?.[0] || L.sort((a, b) => b.p[2] * b.p[3] - a.p[2] * a.p[3])[0].id; this.o.ping?.(true); this.show('cont'); } else if (OPEN[this.cont]?.includes(this.country)) { this.o.ping?.(true); this.o.enter(this.country); } else this.o.no?.(); }
  back() { if (this.busy) return; if (this.level === 'cont') this.show('mundo'); else this.o.home(); }
  nav(ev) {
    if (this.busy) return; if (ev.ok) return this.ok(); if (ev.back || ev.pause) return this.back(); const dx = (ev.right ? 1 : 0) - (ev.left ? 1 : 0), dy = (ev.down ? 1 : 0) - (ev.up ? 1 : 0); if (!dx && !dy) return;
    const L = this.list(), c = L.find(q => q.id === this.now) || L[0]; let best, m = 1e9; for (const q of L) { if (q === c) continue; const x = q.p[0] - c.p[0], y = q.p[1] - c.p[1], f = x * dx + y * dy, s = Math.abs(x * dy - y * dx), d = f + s * 2.2; if (f > .5 && s < f * 2.4 && d < m) { m = d; best = q; } } if (best) this.focus(best.id);
  }
}
