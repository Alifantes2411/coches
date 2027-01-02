// Cómo se ve el brío del taller: la cámara que tiembla, las chispas, los fogonazos, los gritos, la racha y el borde rojo cuando se acaba el tiempo. Qué pasa y cuándo lo dice brio.js.
const quieta = () => !!globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
/** Cada clase de chispa: colores, velocidad (px/s), lo que pesa, lo que dura (s), grosor y si es una mota redonda. */
const TIPOS = { '': [['#ffe9b0', '#ffc73a', '#ff9a3a'], 460, 1100, .5, 2.2], oro: [['#fff6cf', '#ffd75a', '#ffb02e'], 620, 1000, .75, 2.8], roja: [['#ffd0b0', '#ff7a4a', '#ff3d24'], 560, 1200, .6, 2.6], arco: [['#ffffff', '#bfe2ff', '#ffe08a', '#ffb347'], 520, 1300, .5, 2], polvo: [['#b9c0c3', '#8a9499', '#d6dadb'], 190, -60, .9, 7, 1], pintura: [['#e02d1b', '#f0604e', '#b81f10'], 130, 60, .55, 3.4, 1] };
export class Escena {
  /** `root`: la capa entera; `mueve`: qué se mueve con la cámara, [[elemento, cuánto]…]; `v`: los ajustes, con shakeShop. */
  constructor(root, mueve, v) {
    this.root = root; this.mueve = mueve.filter(q => q[0]); this.v = v; this.P = []; this.t = 0; this.calma = quieta(); this.n = 0;
    root.insertAdjacentHTML('beforeend', '<div class="brio" aria-hidden="true"><i class="luz-b"></i><i class="apuro-b"></i><canvas></canvas><div class="racha-b off"><small>Racha</small><b></b></div></div>'); this.capa = root.lastElementChild; [this.luz, this.borde, this.lienzo, this.cuenta] = this.capa.children; this.ctx = this.lienzo.getContext('2d');
  }
  /** Lanza `n` chispas desde un elemento. */
  lanza(de, n, tipo) {
    const [s, i] = Array.isArray(de) ? de : [de, 0], e = this.root.querySelectorAll(s)[i]; if (!e) return; const b = e.getBoundingClientRect(), r = this.capa.getBoundingClientRect(), x = b.left + b.width / 2 - r.left, y = b.top + b.height / 2 - r.top, T = TIPOS[tipo] || TIPOS[''], ancho = s === '.fin .nota' ? b.width / 2 : 0; if (this.calma) n = Math.ceil(n / 4);
    for (let k = 0; k < n && this.P.length < 260; k++) { const a = Math.random() * 6.283, v = T[1] * r.height / 760 * (.25 + .75 * Math.random()), d = T[3] * (.5 + .5 * Math.random()); this.P.push({ x: x + (Math.random() * 2 - 1) * ancho, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - T[1] * .25, t: d, d, c: T[0][Math.floor(Math.random() * T[0].length)], T }); }
  }
  /** Un fotograma: `b` es el brío. */
  pinta(b, dt) {
    for (const q of b.salta) this.lanza(...q); b.salta.length = 0; for (const [t, ok] of b.gritos) { this.capa.querySelector('.grito-b')?.remove(); this.capa.insertAdjacentHTML('beforeend', `<div class="grito-b ${ok ? 'ok' : 'no'}">${t}</div>`); const g = this.capa.lastElementChild; g.onanimationend = () => g.remove(); } b.gritos.length = 0;
    const [x, y, a, z] = b.camara(this.calma ? 0 : (this.v?.shakeShop ?? 1) * Math.min(1.4, this.capa.clientHeight / 900)); for (const [e, k] of this.mueve) e.style.transform = x || y || a ? `translate(${(x * k).toFixed(1)}px,${(y * k).toFixed(1)}px) rotate(${(a * k).toFixed(3)}deg) scale(${(1 + (z - 1) * k).toFixed(4)})` : '';
    this.luz.className = `luz-b ${b.color}`; this.luz.style.opacity = (b.brillo * (this.calma ? .4 : 1)).toFixed(3); this.borde.style.opacity = (b.apuro * (this.calma ? .5 : .35 + .5 * b.lat)).toFixed(3); this.root.classList.toggle('apurado', b.apuro > 0);
    if (this.n !== b.racha) { const sube = b.racha > this.n; this.n = b.racha; this.cuenta.classList.toggle('off', b.racha < 2); this.cuenta.lastElementChild.textContent = `×${b.racha}`; if (sube && !this.calma) { this.cuenta.style.animation = 'none'; void this.cuenta.offsetWidth; this.cuenta.style.animation = ''; } this.cuenta.classList.toggle('ardiendo', b.racha >= 5); }
    this.vuela(dt);
  }
  vuela(dt) {
    const P = this.P, c = this.ctx, L = this.lienzo; if (!P.length && !this.sucio) return; const w = this.capa.clientWidth, h = this.capa.clientHeight, k = Math.min(2, globalThis.devicePixelRatio || 1); if (L.width !== Math.round(w * k) || L.height !== Math.round(h * k)) { L.width = Math.round(w * k); L.height = Math.round(h * k); }
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h); c.lineCap = 'round'; for (let i = P.length - 1; i >= 0; i--) { const p = P[i], T = p.T; if ((p.t -= dt) <= 0) { P[i] = P[P.length - 1]; P.pop(); continue; } p.vy += T[2] * h / 760 * dt; const f = Math.exp(-dt * (T[5] ? 3 : 1.4)); p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt; const q = p.t / p.d; c.globalAlpha = T[5] ? q * .55 : Math.min(1, q * 1.6); if (T[5]) { c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, T[4] * h / 760 * (1.6 - q * .6), 0, 6.283); c.fill(); } else { c.strokeStyle = p.c; c.lineWidth = T[4] * h / 760 * (.4 + .6 * q); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .045, p.y - p.vy * .045); c.stroke(); } }
    c.globalAlpha = 1; this.sucio = P.length > 0;
  }
}
