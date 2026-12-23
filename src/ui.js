// Menús, marcador y cuentavueltas.
import { LINE_MODES } from './line.js';
import { LEVELS } from './race.js';
import { ROWS, SETTINGS, changes, choices, knobs, turnKnob, withPart } from './parts.js';
import { NATIONS, flag, nationName } from './drivers.js';
import { heatColor, turnTyre, tyreCard, tyreName, tyreShort } from './tyres.js';
import { CUSTOM, GROUPS, PARAMS } from './feel/tuning.js';
import { dirtShare } from './trackdata.js';
import { BUDGET, JOBS, damageOf, price } from './workshop.js';
import { weatherIcon } from './iconos.js';
export const PALETTE = [['Rojo', '#b0060d'], ['Negro', '#08090b'], ['Blanco', '#eceded'], ['Plata', '#9ea4aa'], ['Gris', '#3d4248'], ['Azul', '#1a4fa8'], ['Azul claro', '#4f9fd0'], ['Verde', '#0f5a34'], ['Amarillo', '#e0b008'], ['Naranja', '#d9560c']];
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], F = '"Barlow Condensed","Bahnschrift","Roboto Condensed","Arial Narrow",Arial,sans-serif', ARROW = [15, 9].map((x, i) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M${x} 4${i ? 'l8 8-8 8' : 'l-8 8 8 8'}"/></svg>`), DRIVE = { RWD: 'Trasera', AWD: 'Total', FWD: 'Delantera' }, num = (v, d = 0) => v.toFixed(d).replace('.', ',');
export const fmt = t => { if (!t && t !== 0) return '–'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(3).padStart(6, '0'); };
const eur = v => (v >= 1000 ? Math.floor(v / 1000) + '.' + String(v % 1000).padStart(3, '0') : v) + ' €', AID = a => [a.abs && 'ABS', a.tractionControl && 'control de tracción', a.stabilityControl && 'ESP'].filter(Boolean).join(' y ') || 'Ninguna';
const CUP = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 8h28v14c0 10-6 17-14 17S18 32 18 22z"/><path d="M18 12H8c0 11 4 17 12 18M46 12h10c0 11-4 17-12 18" fill="none" stroke="currentColor" stroke-width="4"/><path d="M29 38h6v9h-6zM21 47h22v8H21z"/></svg>';

export class UI {
  constructor(o) {
    this.o = o; this.screen = ''; this.page = 'home'; this.row = 0; this.sel = 0; this.lc = {}; this.g = $('#speedo').getContext('2d');
    const E = window.escritorio; this.up = E?.buscar ? { text: 'Pulsa para buscar una versión nueva', next: '', look: null, busy: false, ready: false } : null; E?.avance?.(p => this.upsay(`Descargando, ${p} %`));
    $$('[data-act]').forEach(b => { b.onclick = () => o[b.dataset.act](); b.onpointerenter = () => { this.sel = this.btns().indexOf(b); this.mark(); }; });
  }
  // ---------- páginas del menú: cada fila sabe pintarse, moverse a los lados y aceptar ----------
  pages() {
    const o = this.o, cfg = o.cfg, U = this.up, carRow = (label, get, set) => ({ label, kind: 'pick', text: () => o.MODELS[get()].name, move: d => { const K = o.IDS; set(K[(K.indexOf(get()) + d + K.length) % K.length]); } });
    const go = (text, act) => ({ kind: 'go', text, act }), link = (text, sub, page) => ({ kind: 'link', text, sub, act: () => this.open(page) }), mine = { ...carRow('Tu coche', () => cfg.model, m => o.setModel(m)), extra: () => { const s = o.spec(cfg.model); return `<p class="note">${s.pr} PR, ${!s.stock ? 'con piezas. Los rivales se igualan.' : o.stockRivals(cfg.model) ? 'de serie, como los rivales.' : 'de serie. Los rivales montan piezas para igualarte.'}</p>`; } };
    const level = { label: 'Dificultad', kind: 'pick', text: () => LEVELS.find(l => l[0] === cfg.level)[1], extra: () => `<p class="note">${{ easy: 'Los rivales corren más despacio.', normal: 'Rivales de distinto nivel.', hard: 'Todos los rivales van cerca del límite.' }[cfg.level]}</p>`, move: d => { const K = LEVELS.map(l => l[0]); o.setLevel(K[(K.indexOf(cfg.level) + d + K.length) % K.length]); } };
    const tyre = { label: 'Neumáticos', kind: 'pick', text: () => tyreName(cfg.model, cfg.builds[cfg.model]), extra: () => tyreCard(cfg.model, cfg.builds[cfg.model]), move: d => o.setBuild(cfg.model, turnTyre(cfg.model, cfg.builds[cfg.model], d)) };
    const mud = { label: 'Neumáticos para los tramos', kind: 'pick', text: () => tyreName(cfg.model, o.rallyBuild(cfg.model)), extra: () => tyreCard(cfg.model, o.rallyBuild(cfg.model)), move: d => o.turnRally(d) }, laps = id => `${num(o.length(id) / 1000, 1)} km, ${o.laps(id)} vueltas`, turn = (K, now, d) => K[(K.indexOf(now) + d + K.length) % K.length];
    const rounds = (L, tail) => ({ kind: 'html', html: () => `<ol class="rounds">${L.map(({ track: t, weather: w }) => `<li><div class="mini f-${t}">${this.map(t)}</div><span><b>${o.track(t).name.replace(/^Tramo del? (la )?/, '')}</b><small>${laps(t)}${L === o.RALLY ? `, ${Math.round(100 * dirtShare(t))} % tierra</small><small title="${o.weather(w).note}"><span class="clima">${weatherIcon(w)}</span>${o.weather(w).name}` : ''}</small></span></li>`).join('')}</ol><p class="note">Puntos: ${o.POINTS.join(', ')}. ${tail} Los daños pasan de una carrera a otra y tienes ${eur(BUDGET)} para todo el torneo.</p>` });
    return {
      home: { title: 'Coches', rows: [link('Trofeo', '3 carreras en circuitos de asfalto', 'trophy'), link('Rally', '3 tramos de tierra y asfalto con clima', 'rally'), link('Carrera suelta', 'Elige circuito y clima', 'race'), link('Garaje', `${o.IDS.length} coches: ficha, color y piezas`, 'garage'), link('Opciones', 'Línea de ayuda, imagen y controles', 'options'), ...(window.escritorio ? [{ ...go('Salir del juego', () => window.escritorio.salir()), plain: true }] : [])] }, // el programa instalado va a pantalla completa y necesita una salida
      trophy: { title: 'Trofeo', back: 'home', rows: [mine, tyre, level, rounds(o.ROUNDS, 'Sales el último.'), go('Empezar trofeo', () => o.startTrophy())] },
      rally: { title: 'Rally', back: 'home', rows: [mine, mud, level, rounds(o.RALLY, 'Sales el último.'), go('Empezar rally', () => o.startRally())] },
      race: { title: 'Carrera suelta', back: 'home', rows: [mine, o.track(cfg.track).rally ? mud : tyre, level, { label: 'Circuito', kind: 'pick', text: () => o.track(cfg.track).name, extra: () => `<div class="tinfo f-${cfg.track}">${this.map(cfg.track)}<small>${o.track(cfg.track).description}. ${laps(cfg.track)}.</small></div>`, move: d => o.setTrack(turn(o.TRACK_IDS, cfg.track, d)) }, { label: 'Clima', kind: 'pick', text: () => `<span class="clima">${weatherIcon(cfg.weather)}${o.weather(cfg.weather).name}</span>`, extra: () => `<p class="note">${o.weather(cfg.weather).note}.</p>`, move: d => o.setWeather(turn(o.WEATHERS.map(w => w[0]), cfg.weather, d)) }, go('Empezar carrera', () => o.startRace())] },
      garage: { title: 'Garaje', back: 'home', rows: [{ ...carRow(`Modelo<em>${o.IDS.indexOf(this.view) + 1} de ${o.IDS.length}</em>`, () => this.view, m => { this.view = m; o.focus(m); }), extra: () => this.sheet(this.view) }, { label: 'Color', kind: 'color', get: () => cfg.colors[this.view], set: c => o.setColor(this.view, c) }, { kind: 'link', text: 'Piezas', sub: (n => n ? `${n} ${n === 1 ? 'cambiada' : 'cambiadas'}, ${o.spec(this.view).pr} PR` : 'Todo de serie')(changes(cfg.builds[this.view])), act: () => this.open('parts') }, { kind: 'go', text: () => this.view === cfg.model ? 'Este es tu coche' : 'Elegir como mi coche', act: () => { o.setModel(this.view); this.draw(); } }] },
      parts: { title: 'Piezas', back: 'garage', top: () => this.board(this.view), rows: this.partRows() },
      options: { title: 'Opciones', back: 'home', rows: [{ label: 'Línea de ayuda en la pista', kind: 'pick', text: () => LINE_MODES.find(m => m[0] === cfg.line)[1], extra: () => '<div class="key"><i style="--c1:#1fe04f"></i>Acelera <i style="--c1:#ffb40a"></i>Levanta <i style="--c1:#ff2412"></i>Frena</div>', move: d => { const K = LINE_MODES.map(m => m[0]); o.setLine(K[(K.indexOf(cfg.line) + d + K.length) % K.length]); } }, { label: 'Calidad de imagen', kind: 'pick', text: () => o.GFX.find(m => m[0] === cfg.gfx)[1], extra: () => `<small class="note">${{ auto: 'Empieza en Ultra y baja sola si tu equipo no llega a mantener la fluidez.', ultra: 'Todo activado, con reflejos en vivo sobre tu coche.', alto: 'Sin reflejos en vivo y con menos resolución interna.', medio: 'Sin oclusión, desenfoque ni rayos de sol. Para equipos modestos.' }[cfg.gfx]}</small>`, move: d => { const K = o.GFX.map(m => m[0]); o.setGfx(K[(K.indexOf(cfg.gfx) + d + K.length) % K.length]); } }, { label: 'Tu bandera', kind: 'pick', text: () => flag(cfg.flag) + ' ' + nationName(cfg.flag), move: d => o.setFlag(NATIONS[(NATIONS.indexOf(cfg.flag) + d + NATIONS.length) % NATIONS.length]) }, link('Sensaciones al volante', `${o.tuning.name}: cámara, sonido, efectos y mando`, 'feel'), { kind: 'link', text: 'Gatillos del mando de PS5', sub: o.ps5.status, act: () => o.ps5.ask().then(() => { if (this.page === 'options') this.draw(); }) }, ...(U ? [{ kind: 'link', text: 'Actualizar el juego', sub: `<span id="upst" aria-live="polite">${U.text}</span>`, act: () => this.update() }] : []), { kind: 'html', html: () => $('#keys').innerHTML }] },
      ...this.feelPages(link),
    };
  }
  /** Sensaciones: un perfil para todo y, detrás, una página por grupo con cada parámetro dentro de su rango. Se abre desde Opciones o desde la pausa. */
  feelPages(link) {
    const T = this.o.tuning, own = T.profile === CUSTOM, note = { realista: 'Cámara firme, poco temblor y efectos discretos.', simcade: 'Se nota todo sin exagerar. Es el punto de partida.', arcade: 'Cámara suelta, mucho humo, mucho fogonazo y más vibración.', [CUSTOM]: 'Has cambiado algún ajuste. Elige un perfil para volver a sus valores.' };
    const G = Object.fromEntries(GROUPS.map(([g, title]) => ['feel-' + g, { title, back: 'feel', wide: true, rows: Object.entries(PARAMS).filter(([, p]) => p.group === g).map(([k, p]) => ({ label: p.label, kind: 'pick', slim: true, hot: own && T.v[k] !== p.simcade, text: T.text(k), move: d => { T.turn(k, d); this.o.saveFeel(); } })) }]));
    const sub = { camara: 'Altura, inercia, inclinación, velocidad y vibraciones', sonido: 'Motor, turbo, neumáticos, golpes y viento', efectos: 'Humo, polvo, chispas, marcas y frenos', mando: 'Vibración, dureza de los gatillos y balanceo' };
    return { feel: { title: 'Sensaciones', back: this.over ? 'pause' : 'options', rows: [{ label: 'Perfil', kind: 'pick', text: T.name, extra: () => `<p class="note">${note[T.profile]}</p>`, move: d => { T.cycle(d); this.o.saveFeel(); } }, ...GROUPS.map(([g, title]) => link(title, sub[g], 'feel-' + g))] }, ...G };
  }
  // ---------- actualizar: solo en el programa instalado ----------
  upsay(text) { this.up.text = text; const e = $('#upst'); if (e) e.textContent = text; }
  /** Mira si hay una versión posterior. Al abrir Opciones lo hace solo; no descarga nada. */
  lookUp() { const U = this.up; return U.look ??= U.busy || U.ready ? null : this.seek().finally(() => { U.look = null; }); }
  async seek() {
    const U = this.up; this.upsay('Buscando una versión nueva…');
    try { const r = await window.escritorio.buscar(); U.next = r.nueva; this.upsay(r.nueva ? `Hay una versión nueva, la ${r.nueva}. Pulsa para descargarla e instalarla (${r.mb} MB)` : `Tienes la última versión, la ${r.actual}`); } catch (e) { U.next = ''; this.upsay(e.message); }
  }
  async update() {
    const U = this.up; if (U.busy) return; if (!U.ready) { await this.lookUp(); if (!U.next || U.busy) return; }
    U.busy = true; try {
      if (!U.ready) { this.upsay('Descargando…'); await window.escritorio.descargar(); U.ready = true; }
      if (this.screen !== 'menu') this.upsay('Descargada. Pulsa para instalarla'); // te has ido a correr mientras bajaba: no se corta la carrera
      else { this.upsay('Instalando. El juego se cierra y se vuelve a abrir solo'); await window.escritorio.instalar(); return; }
    } catch (e) { U.ready = false; this.upsay(e.message); } U.busy = false;
  }
  /** Desde la pausa: la misma página, sobre la carrera parada. */
  feelOver() { this.show('menu'); $('#menux').classList.add('off'); this.over = true; this.open('feel'); }
  map(id) { const p = this.o.outline(id); return `<svg class="map" viewBox="${p.box}" aria-hidden="true"><path d="${p.d}"/></svg>`; }
  // una fila por hueco con más de una pieza posible, y detrás los reglajes de las piezas que se pueden ajustar
  partRows() {
    const o = this.o, id = this.view, b = () => o.cfg.builds[id], turn = (L, now, d) => L[(L.indexOf(now) + d + L.length) % L.length]; if (!id) return [];
    const rows = ROWS.map(([slot, label]) => ({ slot, label, c: choices(id, b(), slot) })).filter(r => r.c.list.length > 1).map(({ slot, label, c }) => ({ label, kind: 'pick', slim: true, hot: c.now !== c.stock, text: c.name, move: d => { const q = choices(id, b(), slot); o.setBuild(id, withPart(id, b(), slot, turn(q.list, q.now, d))); } }));
    for (const [k, a] of Object.entries(knobs(id, b()))) rows.push({ label: SETTINGS[k][0], kind: 'pick', slim: true, hot: a.value !== a.default, text: SETTINGS[k][1](a.value), move: d => o.setBuild(id, turnKnob(id, b(), k, d)) });
    if (b()) rows.push({ kind: 'go', plain: true, text: 'Volver a la serie', act: () => { o.setBuild(id); this.row = 0; this.draw(); } });
    return rows;
  }
  board(id) { // marcador de la pantalla de piezas: valor actual y diferencia con el coche de serie
    const s = this.o.spec(id), z = this.o.stock(id), cell = (n, v, dv, dec, unit, up) => { const d = +(v - dv).toFixed(dec); return `<div><small>${n}</small><b>${num(v, dec)}${unit}</b><i class="${!d ? '' : (d > 0) === up ? 'good' : 'bad'}">${d ? (d > 0 ? '+' : '−') + num(Math.abs(d), dec) : 'de serie'}</i></div>`; };
    return `<div class="board" aria-live="polite">${cell('Rendimiento', s.pr, z.pr, 0, ' PR', true)}${cell('Potencia', s.hp, z.hp, 0, ' CV', true)}${cell('Par', s.nm, z.nm, 0, ' Nm', true)}${cell('Peso', s.kg, z.kg, 0, ' kg', false)}${cell('0-100 km/h', s.sprint, z.sprint, 1, ' s', false)}${cell('Punta', s.top, z.top, 0, ' km/h', true)}</div>`;
  }
  /** Ficha del garaje: cinco barras comparadas con los demás coches de serie y, debajo, los datos. */
  sheet(id) {
    const o = this.o, s = o.spec(id), all = this.stocks ||= o.IDS.map(o.stock), bar = (n, k, txt, inv) => { const V = all.map(q => q[k]), a = Math.min(...V), b = Math.max(...V), t = inv ? (b - s[k]) / (b - a) : (s[k] - a) / (b - a); return `${n}<i style="--v:${(.10 + .90 * Math.max(0, Math.min(1, t))).toFixed(2)}"></i><b>${txt}</b>`; };
    const line = (n, v) => `<div><small>${n}</small>${v}</div>`; return `<div class="datos">${bar('Rendimiento', 'pr', s.pr + ' PR')}${bar('Potencia', 'hp', s.hp + ' CV')}${bar('Par máximo', 'nm', s.nm + ' Nm')}${bar('0-100 km/h', 'sprint', num(s.sprint, 1) + ' s', true)}${bar('Velocidad', 'top', s.top + ' km/h')}</div><div class="ficha">${line('Versión', s.version)}${line('Peso', s.kg + ' kg')}${line('Tracción', DRIVE[s.drive])}${line('Ayudas de serie', AID(s.aids))}${line('Zona roja', s.red + ' rpm')}${line('Corte', s.cut + ' rpm')}</div>`;
  }
  open(page) { if (page === 'pause') return this.show('pause'); this.page = page; if (page === 'garage' && this.was !== 'parts') this.view = this.o.cfg.model; const from = this.was; this.was = page; this.o.focus(page === 'garage' || page === 'parts' ? this.view : this.o.cfg.model); const R = this.pages()[page].rows; this.row = page === 'home' ? this.homeRow || 0 : page === 'garage' && from === 'parts' ? 2 : page === 'feel' ? Math.max(0, GROUPS.findIndex(g => 'feel-' + g[0] === from) + 1) : page === 'options' && from === 'feel' ? 3 : page.startsWith('feel-') || ['garage', 'options', 'parts'].includes(page) ? 0 : R.length - 1; this.draw(); if (page === 'options') this.up && this.lookUp(); this.reveal(); if (R[this.row].kind === 'go') $('#rows').scrollTop = 0; /* el botón de empezar va fijo abajo: se enseña la página desde el principio */ const m = $('#menu'); m.classList.remove('entra'); void m.offsetWidth; m.classList.add('entra'); }
  /** Deja a la vista la fila elegida; en la primera y en la última, también lo que haya por encima o por debajo. */
  reveal() { const R = this.def.rows, box = $('#rows'), can = r => r.kind !== 'html'; if (!R.slice(0, this.row).some(can)) box.scrollTop = 0; else if (!R.slice(this.row + 1).some(can)) box.scrollTop = 1e5; else $('#rows .on')?.scrollIntoView({ block: 'nearest' }); }
  draw() { // repinta la página entera: son pocas filas
    const pg = this.def = this.pages()[this.page], box = $('#rows'); $('#menu').classList.remove('entra'); $('#menu').classList.toggle('inicio', this.page === 'home'); const y = box.scrollTop; $('#menu h1').textContent = pg.title; box.innerHTML = pg.top ? pg.top() : ''; if (this.row >= pg.rows.length) this.row = pg.rows.length - 1; $('#menu').classList.toggle('wide', !!(pg.top || pg.wide)); $('#menu').classList.toggle('long', !!pg.wide); const E = [];
    pg.rows.forEach((r, i) => {
      const e = document.createElement('div'); e.style.setProperty('--i', Math.min(i, 9)); e.className = 'row ' + r.kind + (r.slim ? ' slim' : '') + (r.hot ? ' hot' : '') + (i === this.row ? ' on' : ''); const txt = typeof r.text === 'function' ? r.text() : r.text;
      if (r.kind === 'link') e.innerHTML = `<button><b>${txt}</b><small>${r.sub}</small></button>`; else if (r.kind === 'go') e.innerHTML = `<button class="big${r.plain ? ' plain' : ''}">${txt}</button>`; else if (r.kind === 'html') e.innerHTML = r.html();
      else if (r.kind === 'pick') e.innerHTML = `<span class="lab">${r.label}</span><div class="step"><button aria-label="Anterior">${ARROW[0]}</button><b aria-live="polite">${txt}</b><button aria-label="Siguiente">${ARROW[1]}</button></div>${r.extra ? r.extra() : ''}`;
      else if (r.kind === 'color') { const c = r.get(), hit = PALETTE.some(p => p[1] === c); e.innerHTML = `<span class="lab">${r.label}</span><div class="sw">${PALETTE.map(([n, q]) => `<button style="--c1:${q}" class="${q === c ? 'sel' : ''}" data-c="${q}" title="${n}" aria-label="${n}"></button>`).join('')}<label class="any ${hit ? '' : 'sel'}" title="Otro color" style="--c1:${hit ? 'transparent' : c}"><input type="color" aria-label="Otro color" value="${c}"></label></div>`; }
      box.appendChild(e); E.push(e); const B = [...e.querySelectorAll('button')], pick = () => { if (this.row !== i) { this.row = i; this.draw(); } };
      if (r.act) { B[0].onclick = () => { this.row = i; if (this.page === 'home') this.homeRow = i; r.act(); }; e.onpointerenter = () => { this.row = i; E.forEach((q, k) => q.classList.toggle('on', k === i)); }; }
      if (r.move) { B[0].onclick = () => { this.row = i; r.move(-1); this.draw(); }; B[1].onclick = () => { this.row = i; r.move(1); this.draw(); }; e.onpointerdown = ev => { if (ev.target === e) pick(); }; }
      if (r.kind === 'color') { B.forEach(b => b.onclick = () => { this.row = i; r.set(b.dataset.c); this.draw(); }); const inp = e.querySelector('input'); inp.oninput = () => r.set(inp.value); inp.onchange = () => this.draw(); }
    });
    box.scrollTop = y; this.foot();
    this.name();
  }
  /** Pie del menú: volver y qué pulsar, según tengas el mando o el teclado en la mano. */
  foot() {
    const k = this.pd ? ['✕', '○', '◀ ▶'] : ['Intro', 'Esc', '← →'], hint = (key, t) => `<span><kbd>${key}</kbd>${t}</span>`, pg = this.def, moves = pg.rows.some(r => r.move);
    $('#foot').innerHTML = (pg.back ? `<button class="back"><kbd>${k[1]}</kbd>Volver</button>` : '') + hint(k[0], 'Aceptar') + (moves ? hint(k[2], 'Cambiar') : '') + (this.page === 'home' ? `<span id="padst">${this.pd ? 'Mando conectado' : 'Conecta el mando y pulsa un botón'}</span>` : ''); const b = $('#foot .back'); if (b) b.onclick = () => this.open(pg.back);
  }
  name() { const o = this.o, id = this.page === 'garage' || this.page === 'parts' ? this.view : o.cfg.model, s = o.spec(id), key = id + s.pr + s.hp; if (key === this.shown) return; this.shown = key; $('#carname').textContent = o.MODELS[id].name; $('#carsub').textContent = `${s.version}, ${s.year}`; $('#carfacts').innerHTML = [['Rendimiento', s.pr + ' PR'], ['Potencia', s.hp + ' CV'], ['Peso', s.kg + ' kg'], ['Tracción', DRIVE[s.drive]]].map(([n, v]) => `<div><small>${n}</small>${v}</div>`).join(''); }
  btns() { return $$('#' + this.screen + ' :is([data-act],[data-fix])').filter(b => !b.classList.contains('off') && !b.disabled); }
  mark() { this.btns().forEach((b, i) => b.classList.toggle('on', i === this.sel)); }
  show(s) { this.screen = s; this.over = false; if (s === 'pause') { $('#p-sub').textContent = this.o.where(); $('#p-feel').textContent = 'Sensaciones: ' + this.o.tuning.name.toLowerCase(); } for (const k of ['menu', 'hud', 'pause', 'results', 'standings', 'workshop']) $('#' + k).classList.toggle('off', k !== s); $('#menux').classList.toggle('off', s !== 'menu'); this.sel = 0; if (s === 'menu') this.open('home'); else if (s !== 'hud') this.mark(); this.lastR = ''; this.lc = {}; }
  pad(on) { if (on !== this.pd) { this.pd = on; if (this.page === 'options') this.draw(); else if (this.def) this.foot(); } }
  nav(ev) {
    if (this.screen === 'menu') {
      const R = this.def.rows, can = i => R[i].kind !== 'html', mv = d => { let i = this.row; do i = (i + d + R.length) % R.length; while (!can(i)); this.row = i; if (this.page === 'home') this.homeRow = i; this.draw(); this.reveal(); };
      if (ev.down) mv(1); if (ev.up) mv(-1); const r = R[this.row], d = (ev.right ? 1 : 0) - (ev.left ? 1 : 0); if (d && r.move) { r.move(d); this.draw(); } if (d && r.kind === 'color') { const i = PALETTE.findIndex(p => p[1] === r.get()); r.set(PALETTE[(i + d + PALETTE.length) % PALETTE.length][1]); this.draw(); }
      if (ev.ok) { if (r.act) r.act(); else mv(1); } else if ((ev.back || ev.pause) && this.def.back) this.open(this.def.back);
    } else if (['pause', 'results', 'standings', 'workshop'].includes(this.screen)) { const b = this.btns(); if (!b.length) return; if (ev.down || ev.right) { this.sel = (this.sel + 1) % b.length; this.mark(); } if (ev.up || ev.left) { this.sel = (this.sel + b.length - 1) % b.length; this.mark(); } if (ev.ok) b[this.sel]?.click(); }
  }
  set(id, v) { if (this.lc[id] !== v) { this.lc[id] = v; $(id).textContent = v; } }
  toast(t, time) { const e = $('#toast'); e.innerHTML = t + (time ? `<b>${fmt(time)}</b>` : ''); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
  hud(R, me, green, dt) {
    this.set('#pos', String(me.pos)); this.set('#npos', '/' + R.cars.length); this.set('#lap', `${Math.min(R.laps, me.laps + 1)}/${R.laps}`); this.set('#tt', fmt(me.done ? me.total : R.t)); this.set('#tc', fmt(me.lapT)); this.set('#tl', me.last ? fmt(me.last) : '–'); this.set('#tb', me.best ? fmt(me.best) : '–');
    const L = $('#lights'), on = R.state === 'count' || green; L.classList.toggle('off', !on); L.classList.toggle('green', green); [...L.children].forEach((c, i) => c.classList.toggle('lit', green || i < R.lights)); this.live(R, me, dt); this.tacho(me.v, dt);
  }
  tacho(v, dt) { // cuentavueltas con la escala, la zona roja y el corte de cada coche; velocidad y marcha en el centro
    const c = this.g, I = v.info, W = 640, m = W / 2, r = 286, a0 = Math.PI * .75, a1 = Math.PI * 2.25, A = k => a0 + (a1 - a0) * Math.max(0, Math.min(1, k / I.max)), at = (a, d) => [m + Math.cos(a) * d, m + Math.sin(a) * d]; c.clearRect(0, 0, W, W); this.rv = (this.rv ?? v.rpm) + (v.rpm - (this.rv ?? v.rpm)) * Math.min(1, dt * 28); const hot = v.rpm > I.red - 60, a = A(this.rv);
    const g = c.createRadialGradient(m, m, 60, m, m, 318); g.addColorStop(0, 'rgba(8,11,13,.80)'); g.addColorStop(.86, 'rgba(8,11,13,.56)'); g.addColorStop(1, 'rgba(8,11,13,0)'); c.fillStyle = g; c.beginPath(); c.arc(m, m, 318, 0, 7); c.fill(); c.textAlign = 'center'; c.textBaseline = 'middle';
    const arc = (p, q, w, col) => { if (q <= p) return; c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.arc(m, m, r, p, q); c.stroke(); }; arc(a0, A(I.red), 20, 'rgba(255,255,255,.20)'); arc(A(I.red), a1, 20, 'rgba(224,45,27,.55)'); arc(a0, Math.min(a, A(I.red)), 20, hot ? '#ff4a2e' : '#f6f6f2'); arc(A(I.red), a, 20, '#ff4a2e'); // la banda se llena con el régimen
    for (let k = 0; k <= I.max; k += 500) { const q = A(k), b = k % 1000 === 0, red = k >= I.red; c.strokeStyle = red ? '#ff6a55' : b ? '#fff' : 'rgba(255,255,255,.5)'; c.lineWidth = b ? 5 : 3; c.beginPath(); c.moveTo(...at(q, r - 18)); c.lineTo(...at(q, r - (b ? 40 : 30))); c.stroke(); if (b) { c.fillStyle = red ? '#ff7a66' : '#fff'; c.font = '600 46px ' + F; c.fillText(k / 1000, ...at(q, r - 72)); } }
    c.strokeStyle = '#ff3b22'; c.lineWidth = 9; c.beginPath(); c.moveTo(...at(a, 150)); c.lineTo(...at(a, r + 12)); c.stroke();
    c.fillStyle = hot ? '#ff4a2e' : '#ffc73a'; c.font = 'italic 700 172px ' + F; c.fillText(v.hold ? 'N' : v.gear < 0 ? 'R' : v.gear || 'N', m - 6, m - 22);
    c.fillStyle = '#fff'; c.font = 'italic 700 118px ' + F; c.fillText(Math.round(v.kmh), m - 4, m + 130); c.font = '600 32px ' + F; c.fillStyle = 'rgba(255,255,255,.75)'; c.fillText('km/h', m, m + 206);
  }
  // ---------- en carrera: orden de los pilotos, mapa y neumáticos ----------
  grid(R, id) {
    const o = this.o, p = o.outline(id), [x, y, w, h] = p.box.split(' ').map(Number), k = Math.max(w, h) / 100, m = 9 * k, T = R.T, a = T.at(0, -9), b = T.at(0, 9); this.dt = 1; this.k = k;
    $('#mm').setAttribute('viewBox', `${x - m} ${y - m} ${w + 2 * m} ${h + 2 * m}`); $('#mm').innerHTML = `<path class="edge" stroke-width="${6.4 * k}" d="${p.d}"/><path class="road" stroke-width="${3.6 * k}" d="${p.d}"/><path class="goal" stroke-width="${1.6 * k}" d="M${a.x} ${a.z}L${b.x} ${b.z}"/>` + [...R.cars].sort((q, r) => q.player - r.player).map(c => `<g data-s="${c.slot}" class="${c.player ? 'me' : ''}" style="--c1:${o.colorOf(c.slot)}">${c.player ? `<path d="M${6.4 * k} 0L${-2.8 * k} ${-4.4 * k}L${-1.1 * k} 0L${-2.8 * k} ${4.4 * k}Z" stroke-width="${.9 * k}"/>` : `<line stroke-width="${.7 * k}"/><circle r="${2 * k}" stroke-width="${.6 * k}"/><g><circle r="${3.4 * k}" stroke-width="${.7 * k}"/><text font-size="${5.4 * k}" y="${1.9 * k}"></text></g>`}</g>`).join('');
    // los números van por fuera de la pista, sobre una paralela suavizada; así, en grupo, no se tapan
    const n = 180, P = d => Array.from({ length: n }, (_, i) => { const q = T.at(i * T.len / n, d); return [q.x, q.z]; }), area = A => Math.abs(A.reduce((s, p, i) => { const q = A[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)); let O = P(area(P(9)) > area(P(-9)) ? 8.2 * k : -8.2 * k); for (let j = 0; j < 14; j++) O = O.map((p, i) => [0, 1].map(e => (O[(i + n - 1) % n][e] + 2 * p[e] + O[(i + 1) % n][e]) / 4));
    let l = 0; this.out = O.map((p, i) => { const q = O[(i + 1) % n], r = [p[0], p[1], l]; l += Math.hypot(q[0] - p[0], q[1] - p[1]); return r; }); this.outL = l; this.at = {};
    $('#ord').innerHTML = R.cars.map((c, i) => `<li data-s="${c.slot}" class="${c.player ? 'me' : ''}" style="transform:translateY(${i * 100}%)"><b></b><i style="--c1:${o.colorOf(c.slot)}"></i>${flag(c.driver.nat)}<span>${c.driver.short}</span><em></em></li>`).join(''); const by = sel => Object.fromEntries($$(sel).map(e => [e.dataset.s, e])); this.dots = by('#mm g'); this.rows = by('#ord li');
    $('#wr').classList.toggle('off', R.weatherId === 'despejado'); $('#wi').classList.toggle('off', !R.weather.spec.wind);
    $('#ty span').textContent = tyreShort(R.cars.find(c => c.player).v.id, R.cars.find(c => c.player).v.build);
  }
  /** Sitio de cada número en la paralela: lo más cerca posible de su coche y sin pisar a los vecinos. */
  labels(R, me) {
    const O = this.out, n = O.length, L = this.outL, w = 7.6 * this.k, len = s => { const q = ((s / R.T.len) % 1 + 1) % 1 * n, i = Math.floor(q) % n; return O[i][2] + ((i + 1 < n ? O[i + 1][2] : L) - O[i][2]) * (q - Math.floor(q)); }, u0 = len(me.v.pr.s), B = [];
    for (const c of R.cars.filter(c => !c.player).map(c => ({ c, u: ((len(c.v.pr.s) - u0) % L + 1.5 * L) % L - L / 2 })).sort((a, b) => a.u - b.u)) { let b = { q: [c], m: c.u }; for (let a; (a = B.at(-1)) && b.m - a.m < (a.q.length + b.q.length) / 2 * w;) { B.pop(); b = { q: [...a.q, ...b.q], m: (a.m * a.q.length + b.m * b.q.length) / (a.q.length + b.q.length) }; } B.push(b); }
    return B.flatMap(b => b.q.map((q, i) => { const u = ((u0 + b.m + (i - (b.q.length - 1) / 2) * w) % L + L) % L; let j = O.findIndex(p => p[2] > u); j = (j < 0 ? n : j) - 1; const p = O[j], r = O[(j + 1) % n], t = (u - p[2]) / ((j + 1 < n ? r[2] : L) - p[2]); return [q.c, p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t]; }));
  }
  live(R, me, dt) { // mapa en cada fotograma; textos, cinco veces por segundo
    this.dots[me.slot].setAttribute('transform', `translate(${me.v.x.toFixed(1)} ${me.v.z.toFixed(1)}) rotate(${(me.v.th * 57.3).toFixed(0)})`);
    for (const [c, x, y] of this.labels(R, me)) { const a = this.at[c.slot] ||= [x, y], f = Math.min(1, dt * 9), [l, d, g] = this.dots[c.slot].children, X = c.v.x.toFixed(1), Z = c.v.z.toFixed(1); a[0] += (x - a[0]) * f; a[1] += (y - a[1]) * f; d.setAttribute('cx', X); d.setAttribute('cy', Z); l.setAttribute('x1', X); l.setAttribute('y1', Z); l.setAttribute('x2', a[0].toFixed(1)); l.setAttribute('y2', a[1].toFixed(1)); g.setAttribute('transform', `translate(${a[0].toFixed(1)} ${a[1].toFixed(1)})`); }
    this.dt += dt; if (this.dt < .2) return; this.dt = 0;
    R.order.forEach((c, i) => { const e = this.rows[c.slot], g = R.gap(c), t = i ? g ? '+' + num(g, 1) : '' : 'Líder'; e.style.transform = `translateY(${i * 100}%)`; e.children[0].textContent = i + 1; if (e.lastChild.textContent !== t) e.lastChild.textContent = t; const n = this.dots[c.slot].querySelector('text'); if (n) n.textContent = i + 1; });
    const W = R.weather, wind = Math.hypot(W.wind.x, W.wind.z), wake = me.v.wake; this.set('#wx', W.spec.name + (W.wet > .02 ? `, ${Math.round(W.wet * 100)} % mojado` : '')); this.set('#wv', Math.round(wind * 3.6) + ' km/h'); $('#wa').style.transform = `rotate(${(Math.atan2(W.wind.z, W.wind.x) - me.v.th).toFixed(2)}rad)`; $('#wk').style.setProperty('--v', wake.toFixed(2)); $('#wk').classList.toggle('on', wake > .15);
    me.v.sim.tyres.forEach((t, i) => { const e = $('#ty').children[i]; e.style.setProperty('--c1', heatColor(t)); e.style.setProperty('--w', (t.wear * 100).toFixed(0) + '%'); });
  }
  who(slot) { const d = this.o.driver(slot); return `<i style="--c1:${this.o.colorOf(slot)}"></i>${d.name}`; }
  nat(slot) { const n = this.o.driver(slot).nat; return `${flag(n)}${nationName(n)}`; }
  results(R, trophy) {
    const s = R.order.map(c => c.slot + (c.done ? 'd' : '')).join(); if (s === this.lastR) return; this.lastR = s; const me = R.cars.find(c => c.player); $('#rtitle').textContent = me.place === 1 ? 'Victoria' : me.place + '.º puesto'; const w = R.order[0].total;
    $('#rtab').innerHTML = `<tr class="h"><td></td><td>Piloto</td><td>País</td><td>Coche</td><td>Tiempo</td><td>Mejor vuelta</td>${trophy ? '<td>Puntos</td>' : ''}</tr>` + R.order.map((c, i) => `<tr class="${c.player ? 'me' : ''}"><td>${i + 1}</td><td>${this.who(c.slot)}</td><td>${this.nat(c.slot)}</td><td>${this.o.MODELS[c.v.id].name}</td><td>${c.done ? (i ? '+' + (c.total - w).toFixed(3) : fmt(c.total)) : 'en pista'}</td><td>${c.best ? fmt(c.best) : '–'}</td>${trophy ? `<td>${this.o.POINTS[i]}</td>` : ''}</tr>`).join('');
    $('#r-again').classList.toggle('off', !!trophy); $('#r-next').classList.toggle('off', !trophy); $('#r-menu').classList.toggle('off', !!trophy); this.sel = Math.min(this.sel, this.btns().length - 1); this.mark();
  }
  standings(T, final) {
    const S = T.standings(), pos = S.findIndex(e => !e.slot) + 1, o = this.o; $('#stitle').innerHTML = final ? `<span class="cup p${pos}">${pos < 4 ? CUP : ''}</span>${pos === 1 ? T.rally ? '¡Ganas el rally!' : '¡Ganas el trofeo!' : pos + (T.rally ? '.º en el rally' : '.º en el trofeo')}` : `Clasificación tras ${T.round + 1} de ${T.rounds.length}`;
    $('#stab').innerHTML = `<tr class="h"><td></td><td>Piloto</td><td>País</td><td>Coche</td>${T.rounds.map(({ track: t }) => `<td>${o.track(t).name.split(' ').at(-1)}</td>`).join('')}<td>Total</td></tr>` + S.map((e, i) => `<tr class="${e.slot ? '' : 'me'}"><td>${i + 1}</td><td>${this.who(e.slot)}</td><td>${this.nat(e.slot)}</td><td>${o.MODELS[o.modelOf(e.slot)].name}</td>${T.rounds.map((_, k) => `<td>${e.places[k] ? e.places[k] + '.º' : '–'}</td>`).join('')}<td><b>${e.points}</b></td></tr>`).join('');
    $('#s-next').classList.toggle('off', final); this.mark();
  }
  workshop(T, tyres) { // tyres: se acaba de tocar el botón de neumáticos, así que el foco se queda ahí
    const e = T.entry(0), d = damageOf(e), o = this.o, shod = T.rally ? o.rallyBuild(o.cfg.model) : o.cfg.builds[o.cfg.model], next = T.rounds[T.round + 1]; $('#w-money').textContent = eur(e.money);
    $('#w-jobs').innerHTML = JOBS.map(j => { const c = price(j, d), l = d.partLevel(j.part), no = c > e.money; return `<li><span><b>${j.name}</b><small>${c ? `${l < .3 ? 'Daño leve' : l < .65 ? 'Daño medio' : 'Daño grave'}. ${j.effect(d)}` : 'En buen estado'}</small><i class="vida" style="--v:${(1 - l).toFixed(2)};--col:${l < .01 ? '#6fdf92' : l < .3 ? '#ffc73a' : l < .65 ? '#ff9a3a' : '#ff5a3e'}"></i></span>${c ? `<button data-fix="${j.part}"${no ? ' disabled' : ''}>${no ? 'No te llega' : 'Reparar'}<br><b>${eur(c)}</b></button>` : ''}</li>`; }).join('') + `<li class="tyres"><span><b>Neumáticos: ${tyreName(o.cfg.model, shod).toLowerCase()}</b>${tyreCard(o.cfg.model, shod)}</span><button data-fix="tyres">Cambiar<br><b>Gratis</b></button></li>`;
    $$('#w-jobs button').forEach(b => { b.onclick = () => o.fix(b.dataset.fix); b.onpointerenter = () => { if (!b.disabled) { this.sel = this.btns().indexOf(b); this.mark(); } }; });
    $('#w-next').textContent = 'Siguiente: ' + o.track(next.track).name + (T.rally ? ` (${o.weather(next.weather).name.toLowerCase()})` : ''); const B = this.btns(); this.sel = tyres || B.some(b => b.dataset.fix && b.dataset.fix !== 'tyres') ? Math.min(this.sel, B.length - 1) : B.length - 1; this.mark();
  }
}
