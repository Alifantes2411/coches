// El panel de boxes en carrera: gasolina, estado de las gomas y lo que se va a hacer en la parada. Solo dos botones, sin soltar el volante: L1 (o Q) pasa a la línea siguiente y R1 (o E) la cambia. Parado o en la calle de boxes también vale la cruceta.
import { FIXES, TIME, graveOf } from './boxes.js';
import { SHORT } from './tyres.js'; import { tyreOf } from './gomas.js';
const $ = s => document.querySelector(s), SHOW = 7, num = (v, d = 1) => v.toFixed(d).replace('.', ','), eur = v => `${Math.round(v)}\u00a0€`;
const SAY = { entra: 'Entrando en boxes: conduce el equipo', cerrado: 'Boxes cerrados: en esta carrera solo se para por una avería grave', para: '', listo: 'Listo', sale: 'De vuelta a la pista: el coche es tuyo', pieza: 'Avería arreglada para acabar la carrera' };
export class PitPanel {
  /** `o`: {shoes(): [{t, w, price, build, i}], pay(q), usingPad(), ping(ok), toast(texto), sound(), fixed()} */
  constructor(R, me, o) { Object.assign(this, { R, me, P: R.pits, o, row: 0, open: 0, html: '', warned: new Set(), list: [] }); me.plan = null; this.touched = false; $('#boxes').className = 'off'; $('#depo').classList.toggle('off', !this.P?.long); }
  /** Plan de ahora: el que aconseja el equipo hasta que tú tocas algo. */
  plan() { const c = this.me; if (!this.touched && !(c.pit?.phase === 'stop')) { const a = this.P.advice(c), k = this.other(); this.shoe = k >= 0 ? k : a.tyres && this.list.length ? this.best() : -1; c.plan = this.dress(a); } return c.plan; }
  /** Otra goma que vaya mejor con el agua que hay o la que viene: su sitio en la lista, o -1. Se mira una vez por segundo. `this.when`: vueltas que conviene esperar, o -1. */
  other() {
    const c = this.me, P = this.P, R = this.R; if (R.t < (this.lookAt || 0) && this.lookOf === this.list) return this.otherK; this.lookAt = R.t + 1; this.lookOf = this.list; this.otherK = this.when = -1; this.gain = 0;
    const L = this.list.filter(q => q.ok && q.main), left = P.left(c); if (R.state !== 'race' || L.length < 2 || left < .7 || !P.gomas(c)) return -1; const now = tyreOf(c.v.id, c.v.build), q = P.shoe(c, L), p = P.plan(c, L); if (p.k >= 0 && p.to.t !== now) { this.when = p.k; this.gain = p.gain; this.goma = p.to.t; }
    return this.otherK = q.t !== now ? this.list.indexOf(q) : -1;
  }
  best() { const now = this.me.v.sim.tyres[0].p.name, L = this.list; let k = L.findIndex(q => !q.price && q.w < .3 && q.same); if (k < 0) k = L.findIndex(q => q.same && q.ok); return k < 0 && now ? L.findIndex(q => q.ok) : k; }
  dress(p) { const q = this.list[this.shoe]; return Object.assign(p, { tyres: !!q, build: q?.build, worn: q?.w || 0, shoe: q }); }
  rows() {
    const c = this.me, P = this.P, p = c.plan, can = P.allowed(c), laps = v => { const n = v * P.cap; return `${num(n)} ${n >= .95 && n < 1.05 ? 'vuelta' : 'vueltas'}`; }, L = [{ k: 'want', name: c.pit ? 'Boxes' : 'Entrar en esta vuelta', text: c.pit ? c.pit.phase === 'stop' ? 'Parado' : c.pit.phase === 'in' ? 'Entrando' : 'Saliendo' : !can ? 'Cerrados' : c.want ? 'Sí' : 'No', on: c.want && can }];
    if (!can) return L; if (P.long) L.push({ k: 'fuel', name: 'Gasolina', text: p.fuel < .01 ? 'No echar' : `+${laps(p.fuel)}`, on: p.fuel > .01 }); if (this.list.length) { const q = this.list[this.shoe]; L.push({ k: 'tyres', name: 'Neumáticos', text: !q ? 'No cambiar' : `${SHORT[q.t]}, ${q.w ? `al ${Math.round((1 - q.w) * 100)} %` : 'nuevos'}${q.price ? `, ${eur(q.price)}` : ''}`, on: !!q }); }
    L.push({ k: 'fix', name: 'Reparar', text: FIXES.find(f => f[0] === p.fix)[1], on: p.fix !== 'no' }); return L;
  }
  change(k, d) {
    const c = this.me, P = this.P, p = c.plan, was = c.pit?.phase; if (was === 'stop' || was === 'out') return this.o.ping(null); if (k === 'want') { if (c.pit) return this.o.ping(null); if (!P.allowed(c)) { this.o.toast(SAY.cerrado); return this.o.ping(null); } c.want = !c.want; this.o.toast(c.want ? P.Q.kerbside ? 'Boxes esta vuelta: al llegar a meta te lleva el equipo' : 'Boxes esta vuelta: en la entrada te lleva el equipo' : 'Seguimos en pista'); return this.o.ping(true); }
    this.touched = true; if (k === 'fuel') { const n = [0]; for (let v = 1; v / P.cap < 1 - c.fuel - .02; v++) n.push(v / P.cap); n.push(1 - c.fuel, P.need(c)); const S = [...new Set(n.map(v => +v.toFixed(3)))].sort((a, b) => a - b), i = S.reduce((b, v, j) => Math.abs(v - p.fuel) < Math.abs(S[b] - p.fuel) ? j : b, 0); p.fuel = S[(i + d + S.length) % S.length]; }
    if (k === 'tyres') { const n = this.list.length + 1; let i = this.shoe + 1; do i = (i + d + n) % n; while (i && !this.list[i - 1].ok); this.shoe = i - 1; this.dress(p); }
    if (k === 'fix') p.fix = FIXES[(FIXES.findIndex(f => f[0] === p.fix) + d + FIXES.length) % FIXES.length][0]; this.o.ping(true);
  }
  /** Cada fotograma: botones, avisos y dibujo. */
  tick(dt, ev) {
    const { P, me: c, R } = this; if (!P) return; for (const e of P.log.splice(0)) if (e.c === c) this.event(e);
    const busy = !!c.pit && c.pit.phase !== 'out', live = R.state === 'race' && !c.done; if (this.freshAt !== c.stops || !this.list.length) { this.freshAt = c.stops; this.list = this.o.shoes(); }
    if (live) {
      this.plan(); let L = this.rows(), dir = busy && !ev.prev && !ev.next; if (ev.prev || dir && ev.down) { if (this.open > 0 || busy) this.row = (this.row + 1) % L.length; else this.row = 0; this.open = SHOW; this.o.ping(false); } else if (dir && ev.up) { this.row = (this.row + L.length - 1) % L.length; this.o.ping(false); }
      else if ((ev.next || dir && (ev.right || ev.ok)) || dir && ev.left) { if (this.open <= 0 && !busy) this.row = 0; else this.change(L[Math.min(this.row, L.length - 1)].k, dir && ev.left ? -1 : 1); this.open = SHOW; }
      this.advise(); }
    this.open = Math.max(0, this.open - dt); const show = live && (this.open > 0 || busy); this.paint(show, busy); this.gauge(live);
  }
  /** Avisos del muro, una vez cada uno: poca gasolina, gomas gastadas y avería grave. */
  advise() {
    const { P, me: c } = this, once = (k, t) => { if (this.warned.has(k) || c.pit) return; this.warned.add(k); this.o.toast(t); this.open = SHOW; this.o.sound(); }, B = this.o.usingPad() ? 'L1' : 'Q', left = P.left(c), f = P.lapsOf(c); if (c.want) return;
    if (graveOf(c) && left > .6) return once('grave' + c.stops, `Avería grave: puedes entrar en boxes con ${B}`); if (P.gomas(c) && !this.when && this.gain > 4 && left > 1) once('agua' + this.goma + c.stops, `Toca poner ${SHORT[this.goma].toLowerCase() === 'lluvia' ? 'las de lluvia' : `las ${SHORT[this.goma].toLowerCase()}`}: entra en boxes (${B})`); if (!P.long) return; const w = c.v.sim.tyres.reduce((n, t) => n + t.wear, 0) / 4;
    if (f <= 0) return once('seco' + c.stops, 'Sin gasolina: llega como puedas a boxes'); if (f < left && f < 1.4) return once('gas' + c.stops, `Gasolina para ${num(f)} vueltas: entra en boxes (${B})`); if (w > .7 && left > 1.5) once('goma' + c.stops, `Neumáticos muy gastados: entra en boxes (${B})`);
  }
  event(e) { const t = SAY[e.k]; if (e.k === 'entra' && this.P.long && this.me.plan) { const c = this.me, p = c.plan; if (this.P.lapsOf(c) + p.fuel * this.P.cap < Math.min(this.P.left(c), 1.3)) { p.fuel = Math.max(p.fuel, this.P.need(c)); this.o.toast('El equipo te echa gasolina: con la que llevas no das otra vuelta'); return; } } if (e.k === 'listo') { this.touched = false; this.warned.delete('grave' + (this.me.stops - 1)); if (e.p.shoe) this.o.pay(e.p.shoe); this.o.toast(`Listo en ${num(this.me.pit.t)} segundos`); this.o.sound(true); return; } if (e.k === 'pieza') this.o.fixed(); if (t) this.o.toast(t); }
  paint(show, busy) {
    const e = $('#boxes'); if (!show) { if (this.html) { this.html = ''; e.className = 'off'; } return; } const c = this.me, L = this.rows(); this.row = Math.min(this.row, L.length - 1); const pad = this.o.usingPad(), p = c.plan, stop = c.pit?.phase === 'stop', T = stop ? Math.max(0, c.pit.need - c.pit.t) : this.P.allowed(c) ? this.P.time(c, p) : 0;
    const h = `<h3>Boxes${T ? `<b>${stop ? 'Quedan' : 'Parado'} ${num(T)} s</b>` : ''}</h3>${stop ? `<i class="bar" style="--p:${Math.min(100, c.pit.t / c.pit.need * 100).toFixed(0)}%"></i>` : ''}<ul>${L.map((r, i) => `<li class="${i === this.row && !stop ? 'sel' : ''}${r.on ? ' on' : ''}"><span>${r.name}</span><b>${r.text}</b></li>`).join('')}</ul><p>${stop || c.pit?.phase === 'out' ? 'Trabaja el equipo: espera la luz verde' : this.P.allowed(c) ? `<kbd>${pad ? 'L1' : 'Q'}</kbd> Bajar <kbd>${pad ? 'R1' : 'E'}</kbd> Cambiar${busy ? '' : this.P.Q.kerbside ? '' : '. También puedes entrar tú'}` : 'Solo se abren para ti con una avería grave'}</p>`;
    if (h !== this.html) { this.html = h; e.className = busy ? 'busy' : ''; e.innerHTML = h; }
  }
  gauge(live) { const { P, me: c } = this; if (!P.long) return; const f = P.lapsOf(c), low = live && f < Math.min(P.left(c), 1.4), t = `${num(f)}`; if (this.fuelText !== t + low) { this.fuelText = t + low; const e = $('#depo'); e.classList.toggle('poca', low); e.style.setProperty('--f', `${(c.fuel * 100).toFixed(0)}%`); e.querySelector('b').textContent = t; } }
}
