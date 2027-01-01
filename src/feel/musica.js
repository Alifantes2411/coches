// Música y sonidos de la interfaz. Las canciones son de dominio público (CC0), con licencia CC BY (las de la lista Fiesta, que obliga a nombrar a sus autores: salen en Créditos) o propias (las de la lista urbana, hechas con tools/recursos/musica): van en la carpeta musica/, junto a coches.html, y se leen de una en una.
// Suenan con un <audio> normal y no por la mesa del coche: abierto como archivo, el navegador no deja mezclarlas. Si falta la carpeta, el juego sigue sin música.
import SONGS from '../assets/musica/canciones.json';
export { SONGS };
/** Listas que se pueden elegir en Opciones: [id, nombre, de qué va]. */
export const LISTS = [['todas', 'Todas', 'Todo mezclado.'], ['urbana', 'Urbano flamenco', 'Reguetón, rumba, trap y dembow con guitarra y palmas. Canciones propias del juego.'], ['fiesta', 'Fiesta', 'Latino, ska, reggae, disco y house, todas con voz, para cantar en la grada.'], ['electronica', 'Electrónica', 'Europop, house y trance de los años 2000.'], ['rock', 'Rock y funk', 'Guitarras, punk y metal.']];
export const inList = (s, id) => id === 'todas' || s.list === id, cleanList = id => LISTS.some(l => l[0] === id) ? id : 'todas';

/** Sonidos de los menús: [onda, notas en Hz, segundos entre notas, duración de cada una, volumen]. */
const CUES = {
  mover: [['triangle', [660], 0, .035, .16], ['ruido', [3800], 0, .012, .10]], cambio: [['triangle', [880], 0, .03, .15], ['ruido', [5200], 0, .010, .10]], pestana: [['triangle', [520, 780], .035, .05, .15], ['ruido', [2600], 0, .03, .08]],
  entrar: [['triangle', [523, 784], .055, .10, .20], ['sine', [1047], .055, .14, .08], ['ruido', [1800], 0, .02, .12]], volver: [['triangle', [587, 392], .055, .09, .18], ['ruido', [1200], 0, .02, .10]],
  bien: [['triangle', [523, 659, 784, 1047], .06, .16, .18], ['sine', [2093], .19, .30, .06]], mal: [['square', [165, 139], .09, .10, .09], ['ruido', [420], 0, .04, .18]],
};
export class Music {
  /** `cfg`: { musica, pista, efectos }, de 0 a 10. `say`: avisa de la canción que empieza. */
  constructor(cfg, say = () => { }, list = 'todas') { this.cfg = cfg; this.say = say; this.sort(list); this.last = 0; this.where = 'menu'; this.fails = 0; this.old = []; }
  get song() { return this.on ? SONGS[this.on.i] : null; }
  /** Baraja las canciones de una lista. */
  sort(list) { const L = this.order = SONGS.map((_, i) => i).filter(i => inList(SONGS[i], list)); for (let i = L.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } this.at = -1; this.fails = 0; }
  /** Cambia de lista: si lo que suena también está en la nueva, sigue sonando. */
  setList(list) { const now = this.on?.i; this.sort(list); const k = now === undefined ? -1 : this.order.indexOf(now); if (k >= 0) { this.order.splice(k, 1); this.order.unshift(now); this.at = 0; } else if (this.on) this.next(); }
  /** Tras el primer gesto del usuario: antes, el navegador no deja sonar nada. */
  start(ctx) {
    if (this.ready) return; this.ready = true; const c = this.ctx = ctx; if (c) { this.fxOut = c.createGain(); this.fxOut.gain.value = (this.cfg.efectos / 10) ** 1.5 * 1.3; this.fxOut.connect(c.destination); const n = c.createBuffer(1, c.sampleRate * .1 | 0, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n; } if (this.cfg.musica) this.next();
  }
  /** Volumen al que tiende: en carrera manda el motor y la música queda detrás. */
  get goal() { return .8 * (this.cfg.musica / 10) ** 1.5 * (this.where === 'race' ? .6 * this.cfg.pista / 10 : this.where === 'pause' ? .4 : 1); }
  /** Pasa a la siguiente (o a la anterior), con un fundido si ya sonaba otra. */
  next(d = 1) {
    if (!this.ready || typeof Audio === 'undefined') return; const L = this.order; this.at = (this.at + d + L.length) % L.length; const i = L[this.at], a = new Audio('musica/' + SONGS[i].id + '.ogg'); this.drop(); this.on = { i, a, k: 0 }; a.volume = 0; const bad = () => { if (this.on?.a !== a) return; this.on = null; if (++this.fails < L.length) this.next(); };
    a.onended = () => { if (this.on?.a !== a) return; this.on = null; if (this.cfg.musica) this.next(); }; a.onerror = bad; a.onplaying = () => { if (this.fails) this.fails = 0; if (this.on?.a === a && !this.on.said) { this.on.said = true; this.say(SONGS[i]); } }; a.play().catch(e => { if (e?.name === 'NotAllowedError') { this.on = null; this.ready = false; } });
  }
  drop() { if (this.on) { this.old.push(this.on); this.on = null; } }
  /** Cada fotograma: fundidos y volumen. `where`: menu, race, pause o quiet. */
  tick(dt, where) {
    this.where = where; const m = this.cfg.musica; if (!m) this.drop(); else if (!this.on && this.ready && this.fails < this.order.length) this.next();
    const q = this.on; if (q) { q.k += (this.goal - q.k) * Math.min(1, dt * 2.5); q.a.volume = Math.max(0, Math.min(1, q.k)); } this.old = this.old.filter(o => { o.k -= dt * .9; if (o.k <= 0) { o.a.pause(); o.a.removeAttribute('src'); return false; } o.a.volume = o.k; return true; });
  }
  /** Con la ventana escondida, callada. */
  hush(on) { const a = this.on?.a; if (a) on ? a.pause() : a.play().catch(() => { }); }
  /** Un sonido de la interfaz. Nunca dos encima: manda el último y los repetidos muy seguidos se callan. */
  cue(id) {
    this.heard = id; if (this.fxOut) this.fxOut.gain.value = (this.cfg.efectos / 10) ** 1.5 * 1.3; const c = this.ctx, L = CUES[id]; if (!c || !L || !this.cfg.efectos || c.currentTime - this.last < .03 && id !== 'bien' && id !== 'mal') return; const t0 = this.last = c.currentTime;
    for (const [type, N, gap, len, vol] of L) N.forEach((f, i) => { const t = t0 + i * gap, g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .003); g.gain.exponentialRampToValueAtTime(.0008, t + .003 + len); let q; if (type === 'ruido') { q = c.createBufferSource(); q.buffer = this.noise; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 1.2; q.connect(b); b.connect(g); } else { q = c.createOscillator(); q.type = type; q.frequency.value = f; q.connect(g); } g.connect(this.fxOut); q.start(t); q.stop(t + len + .01); });
  }
}
