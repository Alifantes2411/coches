// Teclado en pantalla para escribir sin teclado: se maneja con el mando, con las flechas o con el ratón, y mientras está abierto se puede seguir tecleando en uno de verdad.
const LETRAS = ['qwertyuiop', 'asdfghjklñ', 'zxcvbnm', 'áéíóúüçàèö'], OTRAS = ['âêîôûäëïãõ', 'ìòùýåæøœßł', 'şšžčćğń', 'áéíóúüçàèö'];
const FIN = [['otras', 'âøš', 1], ["'", "'", 1], ['-', '-', 1], ['izq', '◀', 1], ['der', '▶', 1], ['espacio', 'Espacio', 3], ['listo', 'Listo', 2]];
const NAMES = { mayus: 'Mayúsculas', borra: 'Borrar', izq: 'Mover el cursor a la izquierda', der: 'Mover el cursor a la derecha', otras: 'Más letras', "'": 'Apóstrofo', '-': 'Guion' };
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
export class Keyboard {
  constructor(ping) { this.ping = ping; this.open = false; const e = this.el = document.createElement('section'); e.id = 'teclado'; e.className = 'off'; e.setAttribute('aria-label', 'Teclado en pantalla'); document.body.append(e); e.onpointerdown = ev => ev.preventDefault(); /* que el campo no pierda el foco */ e.onclick = ev => { const b = ev.target.closest('button'); if (b) { this.at = +b.dataset.i; this.press(); } }; }
  /** Empieza a escribir en un campo. `done(d)`: al acabar, con +1 si hay que pasar al siguiente. */
  show(q, label, pad, done) { this.q = q; this.label = label; this.done = done; this.open = true; this.more = false; this.typed = false; this.pad = pad; this.shift = null; this.keys(); this.at = pad ? 0 : this.K.length - 1; this.draw(); this.el.classList.remove('off'); }
  close(d) { if (!this.open) return; this.open = false; this.el.classList.add('off'); const f = this.done; this.q.blur(); f?.(d); }
  /** Mayúscula al empezar y después de un espacio o un guion, salvo que se cambie con su tecla. */
  get up() { if (this.shift !== null) return this.shift; const i = this.q.selectionStart; return !i || /[ '-]/.test(this.q.value[i - 1]); }
  keys() { // cada tecla con su fila, su columna y su ancho, en una rejilla de diez
    const R = this.more ? OTRAS : LETRAS, L = [], row = (r, K) => { let x = 0; for (const [id, t, w] of K) { L.push({ id, t, r, x, w }); x += w; } }, one = s => [...s].map(c => [c, c, 1]);
    row(0, one(R[0])); row(1, one(R[1])); row(2, [['mayus', '⇧', 1], ...one(R[2]), ['borra', '⌫', 2]]); row(3, one(R[3])); row(4, FIN.map(k => k[0] === 'otras' && this.more ? ['otras', 'abc', 1] : k)); this.K = L;
  }
  draw() {
    const q = this.q, up = this.up, v = q.value, a = q.selectionStart, b = q.selectionEnd, P = this.pad ? ['✕', '□', '△', 'L1 R1', '○'] : ['Intro', 'Retroceso', 'Espacio', '', 'Esc'];
    this.el.innerHTML = `<div class="caja"><p><span>${this.label}</span><em>${v.length} de ${q.maxLength}</em></p><div class="texto">${esc(v.slice(0, a))}${a === b ? '<i></i>' : `<mark>${esc(v.slice(a, b))}</mark>`}${esc(v.slice(b))}</div><div class="teclas">${this.K.map((k, i) => `<button type="button" tabindex="-1" data-i="${i}" class="${i === this.at ? 'on' : ''}${k.id.length > 1 ? ' esp ' + k.id : ''}${k.id === 'mayus' && up ? ' si' : ''}" style="grid-column:${k.x + 1}/span ${k.w};grid-row:${k.r + 1}"${NAMES[k.id] ? ` aria-label="${NAMES[k.id]}"` : ''}>${k.id.length === 1 && up && k.id !== 'ß' ? k.t.toUpperCase() : k.t}</button>`).join('')}</div><div class="pie">${[[P[0], 'Pulsar'], [P[1], 'Borrar'], [P[2], 'Espacio'], [P[3], 'Mover el cursor'], [P[4], 'Cerrar']].filter(k => k[0]).map(k => `<span><kbd>${k[0]}</kbd>${k[1]}</span>`).join('')}</div></div>`;
  }
  move(dx, dy) {
    const k = this.K[this.at], n = this.K.length; if (dx) { const R = this.K.filter(q => q.r === k.r); this.at = this.K.indexOf(R[(R.indexOf(k) + dx + R.length) % R.length]); this.mid = null; }
    else { const r = (k.r + dy + 5) % 5, c = this.mid ??= k.x + k.w / 2; this.at = this.K.findIndex(q => q.r === r && c > q.x && c <= q.x + q.w); } this.typed = false; this.ping(false); this.draw(); return n;
  }
  /** Cambia el texto donde está el cursor (o lo que está marcado) y avisa al campo, que lo limpia y lo guarda. */
  put(t, back) {
    const q = this.q; let a = q.selectionStart, b = q.selectionEnd; if (back && a === b) a = Math.max(0, a - 1); if (!back && q.value.length - (b - a) + t.length > q.maxLength) return this.ping(null);
    const was = q.value; q.value = was.slice(0, a) + t + was.slice(b); const at = a + t.length; this.own = true; q.dispatchEvent(new Event('input')); this.own = false; q.setSelectionRange(Math.min(at, q.value.length), Math.min(at, q.value.length)); if (q.value === was && !back) this.ping(null); this.shift = null;
  }
  press() {
    const { id } = this.K[this.at], q = this.q, a = q.selectionStart; this.typed = false; if (id === 'listo') return this.close(1);
    if (id === 'mayus') this.shift = !this.up; else if (id === 'otras') { this.more = !this.more; const p = this.K[this.at]; this.keys(); this.at = this.K.findIndex(k => k.r === p.r && k.x === p.x); } else if (id === 'borra') this.put('', true); else if (id === 'izq' || id === 'der') this.step(id === 'izq' ? -1 : 1); else this.put(id === 'espacio' ? ' ' : this.up && id !== 'ß' ? id.toUpperCase() : id);
    this.draw(); return a;
  }
  step(d) { const q = this.q, marked = q.selectionStart !== q.selectionEnd, i = marked ? (d < 0 ? q.selectionStart : q.selectionEnd) : Math.max(0, Math.min(q.value.length, q.selectionStart + d)); q.setSelectionRange(i, i); this.shift = null; }
  /** Botones del mando. */
  nav(ev) {
    if (!this.pad && Object.keys(ev).length) this.pad = true; if (ev.left || ev.right) this.move(ev.right ? 1 : -1, 0); else if (ev.up || ev.down) this.move(0, ev.down ? 1 : -1);
    if (ev.ok) this.press(); else if (ev.del) { this.put('', true); this.draw(); } else if (ev.cam) { this.put(' '); this.draw(); } else if (ev.prev || ev.next) { this.step(ev.next ? 1 : -1); this.draw(); } else if (ev.pause) this.close(1); else if (ev.back) this.close(0);
  }
  /** Teclas de un teclado de verdad: las flechas recorren la rejilla e Intro pulsa, salvo que se venga de teclear, que entonces acaba. */
  key(ev) {
    this.pad = false; const D = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key]; if (D) { ev.preventDefault(); this.move(...D); } else if (ev.key === 'Tab') { ev.preventDefault(); this.close(1); } else if (ev.key === 'Enter') { ev.preventDefault(); if (this.typed) this.close(1); else this.press(); } else if (ev.key === 'Escape') { ev.preventDefault(); this.close(0); }
  }
  /** Lo han tecleado o pegado. */
  wrote() { if (!this.open) return; if (!this.own) { this.typed = true; this.shift = null; this.at = this.K.length - 1; } this.draw(); }
}
