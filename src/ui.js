// Menús y marcador.
export const PALETTE = [['Rojo', '#b0060d'], ['Negro', '#08090b'], ['Blanco', '#eceded'], ['Plata', '#9ea4aa'], ['Gris', '#3d4248'], ['Azul', '#1a4fa8'], ['Azul claro', '#4f9fd0'], ['Verde', '#0f5a34'], ['Amarillo', '#e0b008'], ['Naranja', '#d9560c']];
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
export const fmt = t => { if (!t && t !== 0) return '–'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(3).padStart(6, '0'); };
export class UI {
  constructor(o) {
    this.o = o; this.row = 0; this.sel = 0; this.screen = ''; const m = $('#rows'); m.innerHTML = '';
    const mk = (cls, html) => { const d = document.createElement('div'); d.className = 'row ' + cls; d.innerHTML = html; m.appendChild(d); return d; };
    this.rows = []; const r0 = mk('model', '<span class="lab">Tu coche</span><div class="pick">' + Object.values(o.MODELS).map(s => `<button data-m="${s.id}">${s.name}</button>`).join('') + '</div>'); this.rows.push({ el: r0, kind: 'model', slot: 0 }); r0.querySelectorAll('button').forEach(b => b.onclick = () => { this.go(0); o.setModel(b.dataset.m); this.menu(); });
    for (let i = 0; i < 4; i++) { const el = mk('col', `<span class="lab"></span><div class="sw">${PALETTE.map(([n, c]) => `<button style="--c:${c}" data-c="${c}" title="${n}" aria-label="${n}"></button>`).join('')}<label class="any" title="Otro color"><input type="color" aria-label="Otro color"></label></div>`); this.rows.push({ el, kind: 'color', slot: i }); el.querySelectorAll('button').forEach(b => b.onclick = () => { this.go(i + 1); o.setColor(i, b.dataset.c); this.menu(); }); const inp = el.querySelector('input'); inp.onfocus = () => this.go(i + 1); inp.oninput = () => { this.go(i + 1); o.setColor(i, inp.value); this.menu(); }; }
    const go = mk('go', '<button class="big">Empezar carrera</button>'); this.rows.push({ el: go, kind: 'go', slot: 0 }); go.querySelector('button').onclick = () => o.start();
    this.rows.forEach((r, i) => r.el.addEventListener('pointerenter', () => { if (r.kind !== 'go') this.go(i); }));
    $$('[data-act]').forEach(b => { b.onclick = () => o[b.dataset.act](); b.onpointerenter = () => { this.sel = this.btns().indexOf(b); this.mark(); }; });
    this.g = $('#speedo').getContext('2d'); this.menu();
  }
  go(i) { this.row = i; this.o.focus(this.rows[i].slot); this.menu(); this.rows[i].el.scrollIntoView({ block: 'nearest' }); }
  btns() { return $$('#' + this.screen + ' [data-act]'); }
  mark() { this.btns().forEach((b, i) => b.classList.toggle('on', i === this.sel)); }
  show(s) { this.screen = s; for (const k of ['menu', 'hud', 'pause', 'results']) $('#' + k).classList.toggle('off', !(k === s || (k === 'hud' && s === 'pause'))); $('#menux').classList.toggle('off', s !== 'menu'); this.sel = 0; if (s === 'menu') this.go(0); else if (s !== 'hud') this.mark(); this.lastR = ''; this.lc = {}; }
  menu() {
    const o = this.o; this.rows.forEach((r, i) => { r.el.classList.toggle('on', i === this.row); if (r.kind === 'model') r.el.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.m === o.cfg.model)); if (r.kind === 'color') { const n = o.MODELS[o.modelOf(r.slot)].name, c = o.colorOf(r.slot); r.el.querySelector('.lab').innerHTML = r.slot ? `Rival ${r.slot} <em>${n}</em>` : 'Tu color'; let hit = false; r.el.querySelectorAll('button').forEach(b => { const s = b.dataset.c === c; hit ||= s; b.classList.toggle('sel', s); }); const a = r.el.querySelector('.any'); a.classList.toggle('sel', !hit); a.style.setProperty('--c', hit ? 'transparent' : c); const inp = a.querySelector('input'); if (document.activeElement !== inp) inp.value = c; } });
    const f = this.rows[this.row].slot; $('#carname').textContent = o.MODELS[o.modelOf(f)].name; $('#carsub').textContent = f ? 'Rival ' + f + ' · IA' : o.MODELS[o.modelOf(f)].year + ' · 1.6 · 110 CV';
  }
  pad(on) { if (on !== this.pd) { this.pd = on; $('#padst').textContent = on ? 'Mando conectado' : 'Conecta el mando y pulsa un botón'; } }
  nav(ev) {
    if (this.screen === 'menu') { if (ev.down) this.go((this.row + 1) % this.rows.length); if (ev.up) this.go((this.row + this.rows.length - 1) % this.rows.length); const r = this.rows[this.row], d = (ev.right ? 1 : 0) - (ev.left ? 1 : 0); if (d && r.kind === 'model') { const K = Object.keys(this.o.MODELS); this.o.setModel(K[(K.indexOf(this.o.cfg.model) + d + K.length) % K.length]); this.menu(); } if (d && r.kind === 'color') { const i = PALETTE.findIndex(p => p[1] === this.o.colorOf(r.slot)); this.o.setColor(r.slot, PALETTE[(i + d + PALETTE.length) % PALETTE.length][1]); this.menu(); } if (ev.ok) { if (r.kind === 'go') this.o.start(); else this.go(this.rows.length - 1); } }
    else if (this.screen === 'pause' || this.screen === 'results') { const b = this.btns(); if (ev.down || ev.right) { this.sel = (this.sel + 1) % b.length; this.mark(); } if (ev.up || ev.left) { this.sel = (this.sel + b.length - 1) % b.length; this.mark(); } if (ev.ok) b[this.sel]?.click(); }
  }
  set(id, v) { if (this.lc[id] !== v) { this.lc[id] = v; $(id).textContent = v; } }
  toast(t, time) { const e = $('#toast'); e.innerHTML = t + (time ? `<b>${fmt(time)}</b>` : ''); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
  hud(R, me, green, dt) {
    this.set('#pos', String(me.pos)); this.set('#lap', `${Math.min(R.laps, me.laps + 1)}/${R.laps}`); this.set('#tt', fmt(me.done ? me.total : R.t)); this.set('#tc', fmt(me.lapT)); this.set('#tl', me.last ? fmt(me.last) : '–'); this.set('#tb', me.best ? fmt(me.best) : '–');
    const L = $('#lights'), on = R.state === 'count' || green; L.classList.toggle('off', !on); L.classList.toggle('green', green); [...L.children].forEach((c, i) => c.classList.toggle('lit', green || i < R.lights)); if (R.state === 'count') this.sv = 0; this.speedo(me.v, dt);
  }
  speedo(v, dt) { // velocímetro analógico + cuentavueltas + marcha
    const c = this.g, W = 520, cx = 260, cy = 262, r = 224, a0 = Math.PI * .75, a1 = Math.PI * 2.25, A = (k, m) => a0 + (a1 - a0) * Math.min(1, k / m); c.clearRect(0, 0, W, W); this.sv = (this.sv ?? 0) + (v.kmh - (this.sv ?? 0)) * Math.min(1, dt * 14);
    let g = c.createRadialGradient(cx, cy, 40, cx, cy, 246); g.addColorStop(0, 'rgba(8,11,15,.86)'); g.addColorStop(.9, 'rgba(8,11,15,.62)'); g.addColorStop(1, 'rgba(8,11,15,0)'); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 246, 0, 7); c.fill(); c.textAlign = 'center'; c.textBaseline = 'middle';
    const rp = Math.min(1, v.rpm / 7000), red = 6300 / 7000; c.lineWidth = 13; c.strokeStyle = 'rgba(255,255,255,.13)'; c.beginPath(); c.arc(cx, cy, r + 6, a0, a1); c.stroke(); c.strokeStyle = 'rgba(232,52,38,.55)'; c.beginPath(); c.arc(cx, cy, r + 6, a0 + (a1 - a0) * red, a1); c.stroke(); c.strokeStyle = rp > red ? '#ff4030' : '#f2f5f7'; c.beginPath(); c.arc(cx, cy, r + 6, a0, a0 + (a1 - a0) * rp); c.stroke();
    for (let k = 0; k <= 220; k += 10) { const a = A(k, 220), b = k % 20 === 0; c.strokeStyle = b ? '#fff' : 'rgba(255,255,255,.5)'; c.lineWidth = b ? 4 : 2; c.beginPath(); c.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12)); c.lineTo(cx + Math.cos(a) * (r - (b ? 32 : 24)), cy + Math.sin(a) * (r - (b ? 32 : 24))); c.stroke(); if (b) { c.fillStyle = 'rgba(255,255,255,.88)'; c.font = '600 21px ' + F; c.fillText(k, cx + Math.cos(a) * (r - 54), cy + Math.sin(a) * (r - 54)); } }
    const a = A(this.sv, 220); c.strokeStyle = '#ff4a2e'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx + Math.cos(a) * 92, cy + Math.sin(a) * 92); c.lineTo(cx + Math.cos(a) * (r - 18), cy + Math.sin(a) * (r - 18)); c.stroke(); c.lineCap = 'butt';
    c.fillStyle = '#fff'; c.font = '700 104px ' + F; c.fillText(Math.round(v.kmh), cx, cy - 6); c.font = '600 24px ' + F; c.fillStyle = 'rgba(255,255,255,.7)'; c.fillText('km/h', cx, cy + 58); c.font = '700 70px ' + F; c.fillStyle = rp > red ? '#ff4a2e' : '#ffc73a'; c.fillText(v.hold ? 'N' : v.gear < 0 ? 'R' : v.gear, cx, cy + 142);
  }
  results(R) { const s = R.order.map(c => c.slot + (c.done ? 'd' : '')).join(); if (s === this.lastR) return; this.lastR = s; const me = R.cars.find(c => c.player); $('#rtitle').textContent = me.place === 1 ? 'Victoria' : me.place + '.º puesto'; const w = R.order[0].total; $('#rtab').innerHTML = '<tr class="h"><td></td><td></td><td></td><td>Tiempo</td><td>Mejor vuelta</td></tr>' + R.order.map((c, i) => `<tr class="${c.player ? 'me' : ''}"><td>${i + 1}</td><td><i style="--c:${this.o.colorOf(c.slot)}"></i>${c.name}</td><td>${this.o.MODELS[c.v.id].name}</td><td>${c.done ? (i ? '+' + (c.total - w).toFixed(3) : fmt(c.total)) : 'en pista'}</td><td>${c.best ? fmt(c.best) : '–'}</td></tr>`).join(''); }
}
const F = '"Bahnschrift","DIN Alternate","Roboto Condensed","Arial Narrow",Arial,sans-serif';
