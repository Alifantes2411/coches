// Sonido del coche, sintetizado entero (sin grabaciones): motor por capas de régimen y de carga, escape, turbo, caja, neumáticos, firme, viento y golpes.
// Todos los nodos se crean al arrancar y se reutilizan: conducir solo mueve parámetros, y los sonidos sueltos salen de unas cuantas voces en rotación.
import { clamp, noise, smooth } from './motion.js';
import { ESCAPES, voz } from './motores.js';

const BASE = [900, 1700, 2800, 4000, 5200, 6400]; // rpm a las que se sintetiza cada capa; entre dos, fundido
const TAU = 2 * Math.PI, VIEW_COCKPIT = 2;
export class ProceduralVehicleAudio {
  constructor(t) { this.t = t; this.near = [null, null, null]; this.time = 0; }
  /** Los navegadores solo dejan sonar tras un gesto del usuario. `ctx`: solo para medirlo en las pruebas. */
  start(ctx) {
    if (this.ctx) { this.ctx.resume?.(); return; } const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!ctx && !C) return; const c = this.ctx = ctx || new C();
    this.master = this.gain(0); const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; const top = this.limiter(), half = this.gain(.5, top); this.master.connect(comp); this.out = comp; comp.connect(half); top.connect(c.destination); // al final, un tope suave: por mucho que coincidan motor, golpe y petardeo, no distorsiona
    // mezcla: lo de fuera pasa por la carrocería cuando vas dentro
    this.cabin = this.filter('lowpass', 20000, .5, this.master); this.outside = this.gain(1, this.cabin); this.buildSpace();
    const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.white = n;
    this.bank = new Map(); this.mine = this.hub?.traits.motor || null; [this.on, this.off] = this.voices(this.mine);
    this.buildEngine(); this.others = this.near.map(() => this.rival()); this.buildDrivetrain(); this.buildTyres(); this.buildRoad(); this.buildVoices(); this.tune(this.pend);
  }

  /** El sitio: el sonido vuelve de muros, árboles y gradas. Sin esto, un motor sintetizado suena a aparato y no a coche. */
  buildSpace() {
    const c = this.ctx, sr = c.sampleRate, len = Math.round(sr * .9), b = c.createBuffer(2, len, sr); let seed = 11; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647 * 2 - 1;
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const t = i / sr, k = .55 * Math.exp(-t * 3) + .06; lp += (R() - lp) * k; d[i] = t < .012 ? 0 : lp * Math.exp(-t * 6.5) * .5; } for (const [t, a] of ch ? [[.019, .7], [.031, -.6], [.047, .45], [.067, -.32], [.109, .24]] : [[.023, .7], [.027, -.6], [.041, .45], [.073, -.32], [.101, .24]]) d[Math.round(t * sr)] += a; }
    const v = c.createConvolver(); v.buffer = b; this.echo = this.gain(0, this.master); v.connect(this.echo); this.space = this.gain(1, v); }
  /** Reparto entre izquierda y derecha; donde no existe el nodo, al centro. */
  panner(to) { const c = this.ctx; if (!c.createStereoPanner) return this.gain(1, to); const p = c.createStereoPanner(); p.connect(to); return p; }

  // ---------- piezas ----------
  gain(v, to) { const g = this.ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  filter(type, f, q, to) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; }
  tone(type, f, to) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; }
  loop(buffer, to, rate = 1) { const s = this.ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(0, Math.random() * buffer.duration); return s; }
  /** Ruido continuo → filtro → ganancia, en silencio. */
  hiss(type, f, q, to = this.outside) { const g = this.gain(0, to), b = this.filter(type, f, q, g); this.loop(this.white, b); return { b, g }; }
  set(param, v, tau = .05) { param.setTargetAtTime(v, this.ctx.currentTime, tau); }
  curve(k) { const a = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; a[i] = Math.tanh(x * k) / Math.tanh(k); } const w = this.ctx.createWaveShaper(); w.curve = a; return w; }

  /** Deja pasar tal cual hasta .7 y desde ahí se curva sin llegar nunca a 1. Espera la señal a la mitad (el rango útil del nodo es ±1). */
  limiter() { const N = 1025, a = new Float32Array(N); for (let i = 0; i < N; i++) { const x = (i / (N - 1) * 2 - 1) * 2, m = Math.abs(x); a[i] = m < .7 ? x : Math.sign(x) * (.7 + .26 * Math.tanh((m - .7) / .26)); } const w = this.ctx.createWaveShaper(); w.curve = a; return w; }

  /** Bucles de un motor, con carga y en retención; se sintetizan una vez y se guardan los últimos. `few`: solo los que usa un rival. */
  voices(m, few) {
    const key = (few ? 'r-' : 't-') + (m ? few ? m.key : m.key + m.u : ''), B = this.bank; let q = B.get(key); if (q) { B.delete(key); B.set(key, q); return q; } const L = BASE.length - 1, one = on => BASE.map((r, i) => few && i % 2 === 0 ? null : this.engineLoop(r, voz(few && m ? { ...m, u: .5 } : m, i / L, on))); q = few ? [one(true)] : [one(true), one(false)]; B.set(key, q); if (B.size > 18) B.delete(B.keys().next().value); return q;
  }
  /** Cambia los bucles de unas capas que ya están sonando. */
  swap(L, buffers) { for (const e of L) { const b = buffers[BASE.indexOf(e.r)]; if (!b || e.s.buffer === b) continue; try { e.s.stop(); e.s.disconnect?.(); } catch { } e.s = this.loop(b, e.g); } }
  /** El motor y el escape del coche que llevas. */
  tune(X) {
    this.pend = X; if (!this.ctx || !X) return; if (!X.ev && X.motor && X.motor !== this.mine) { this.mine = X.motor; [this.on, this.off] = this.voices(X.motor); this.swap(this.L, this.on); this.swap(this.M, this.off); if (this.stand) this.swap(this.stand.L, this.on); }
    const e = X.escape || ESCAPES.Exhaust_Stock, u = X.motor?.u ?? .5; this.set(this.pipe.frequency, e.hz * (.9 + .2 * u), .05); this.set(this.pipe.gain, e.db, .05); this.set(this.pipeTop.frequency, e.top, .05);
  }
  /** Deja hechos los timbres de los rivales, para que en carrera no haya que parar a sintetizarlos. */
  ready(list) { if (!this.ctx) return; for (const X of list) if (X && !X.ev) this.voices(X.motor, true); }

  /** Un trozo de motor a régimen fijo que se repite sin costura: un ciclo son dos vueltas y enciende tantas veces como cilindros. `voice`: lo que devuelve voz() en motores.js. */
  engineLoop(rpm, voice) {
    const sr = 22050, f0 = rpm / 120, cyc = Math.max(4, Math.round(f0 * 1.2)), len = Math.round(cyc / f0 * sr), b = this.ctx.createBuffer(1, len, sr), d = b.getChannelData(0), f = cyc * sr / len; let seed = voice.seed || 7; const C = voice.c || 4, R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const form = h => { let a = 0; for (const [fc, bw, g] of voice.form) a += g / (1 + ((h - fc) / bw) ** 2); return a; };
    for (let n = 1; n * f < voice.top; n++) { const main = n % C === 0, half = C % 2 === 0 && n % (C / 2) === 0 || voice.beat && n % voice.beat === 0, a = form(n * f) * (main ? 1 : half ? voice.half : voice.odd) * (.8 + .4 * R()) / (1 + n * f / 5200), w = TAU * n * f / sr, ph = main ? n * .35 : R() * 6.28; if (a < .0012) continue; let s0 = Math.sin(ph - w), s1 = Math.sin(ph); const k = 2 * Math.cos(w); for (let i = 0; i < len; i++) { d[i] += a * s1; const s2 = k * s1 - s0; s0 = s1; s1 = s2; } }
    const per = sr / (rpm / 120 * C); let lp = 0, m = 0, fire = -1, amp = 1; for (let i = 0; i < len; i++) { const q = Math.floor(i / per); if (q !== fire) { fire = q; amp = 1 - voice.uneven * R(); } const p = i / per - q; lp += ((R() * 2 - 1) - lp) * .35; d[i] = d[i] * (voice.uneven ? amp + (1 - amp) * p : 1) + lp * Math.exp(-p * 5) * voice.hiss + (voice.knock ? voice.knock * Math.exp(-p * 9) * Math.sin(p * per * TAU * 1850 / sr) : 0); m = Math.max(m, Math.abs(d[i])); } // soplido de cada explosión; en retención, unas suenan más que otras
    for (let i = 0; i < len; i++) d[i] = Math.tanh(d[i] / m * 1.7) * .8; const e = 400; for (let i = 0; i < e; i++) { const t = i / e; d[len - e + i] = d[len - e + i] * (1 - t) + d[0] * t; } return b;
  }
  layers(buffers, use, to) { return use.map(i => { const g = this.gain(0, to), s = this.loop(buffers[i], g); return { s, g, r: BASE[i], a: use[use.indexOf(i) - 1] === undefined ? 0 : BASE[use[use.indexOf(i) - 1]], b: BASE[use[use.indexOf(i) + 1]] ?? 1e5 }; }); }
  buildEngine() {
    const all = BASE.map((_, i) => i); this.engine = this.gain(0, this.master); this.engine.connect(this.space); this.tremor = this.gain(1, this.engine); // el corte de inyección lo parte a golpes
    this.chop = this.gain(0, this.tremor.gain); this.tone('square', 21, this.chop); this.onTone = this.filter('lowpass', 1500, .6, this.tremor); this.offTone = this.filter('lowpass', 900, .6, this.tremor); this.onBus = this.gain(0, this.onTone); this.offBus = this.gain(0, this.offTone);
    this.L = this.layers(this.on, all, this.onBus); this.M = this.layers(this.off, all, this.offBus);
    const pipe = this.pipe = this.filter('peaking', 145, 1.1, this.pipeTop = this.filter('lowpass', 3200, .5, this.exhaust = this.gain(0, this.tremor))); pipe.gain.value = 9; const drive = this.curve(3.2); drive.connect(pipe); this.onBus.connect(drive); this.offBus.connect(drive); // escape deportivo: saturado y con cuerpo
    this.intake = this.hiss('bandpass', 420, 1.4, this.tremor);
  }
  rival() { const own = this.voices(null, true)[0], out = this.gain(0), lp = this.filter('lowpass', 1500, .5, out), L = this.layers(own, [1, 3, 5], lp); let pan = null; if (this.ctx.createStereoPanner) { pan = this.ctx.createStereoPanner(); out.connect(pan); pan.connect(this.outside); } else out.connect(this.outside); out.connect(this.space); return { L, lp, out, pan, m: null, o: null }; }
  /** Un motor en parado, para la exhibición (ui-actos.js): va por su cuenta, aunque lo de la pista esté en silencio. `r`: vueltas, de 0 a 1, o nada para callarlo; `gas`: 0 a 1; `pop`: petardazo. */
  rev(r, gas = 0, pop = false) {
    if (r === null) { if (this.stand) this.set(this.stand.out.gain, 0, .08); return; } if (!this.ctx) return; const S = this.stand ||= (() => { const out = this.gain(0, this.out), lp = this.filter('lowpass', 1200, .6, out), pipe = this.curve(2.6); pipe.connect(lp); return { out, lp, L: this.layers(this.on, BASE.map((_, i) => i), pipe), bang: this.hiss('bandpass', 700, .7, this.out) }; })();
    this.set(S.out.gain, (.1 + .2 * r + .12 * gas) * this.t.volEngine, .05); this.set(S.lp.frequency, 700 + 2600 * r * (.4 + .6 * gas), .05); this.mixLayers(S.L, 900 + r * 5700, 1); if (pop) { const g = S.bang.g.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); for (const [d, v] of [[0, .7], [.09, .4], [.17, .55]]) { g.setValueAtTime(v * this.t.volEngine, t + d); g.exponentialRampToValueAtTime(.0001, t + d + .08); } }
  }
  buildDrivetrain() {
    this.whistleG = this.gain(0, this.master); this.whistle = this.tone('sine', 3000, this.whistleG); this.whistle2 = this.tone('sine', 3020, this.gain(.6, this.whistleG)); this.spool = this.hiss('bandpass', 4000, 6, this.master); // turbo
    this.blowerG = this.gain(0, this.master); this.blower = this.tone('triangle', 1400, this.blowerG); this.blower2 = this.tone('sine', 2800, this.gain(.5, this.blowerG)); // compresor mecánico: los lóbulos cantan a una nota atada al cigüeñal
    this.gearG = this.gain(0, this.filter('lowpass', 3400, .4, this.master)); this.gearA = this.tone('triangle', 400, this.gearG); this.gearB = this.tone('sine', 800, this.gain(.45, this.gearG));
    this.vent = this.hiss('bandpass', 2600, 1.1, this.master); this.vent.g.connect(this.space); this.flutter = this.gain(0, this.vent.g.gain); this.flutterO = this.tone('square', 27, this.flutter); // válvula de descarga
  }
  /** Chirrido: diente de sierra con el tono temblando (la goma pega y suelta) por una resonancia. Uno por eje, con notas distintas. */
  squeal(f) { const g = this.gain(0, this.outside), b = this.filter('bandpass', f, 5, g), o = this.tone('sawtooth', f, b), jitter = this.gain(38, o.frequency); this.loop(this.white, this.filter('lowpass', 42, .7, this.gain(14, jitter)), .5); return { o, b, g, jitter }; }
  buildTyres() { this.front = this.squeal(900); this.rear = this.squeal(700); this.front.g.connect(this.space); this.rear.g.connect(this.space); this.scrub = this.hiss('bandpass', 380, .7); this.howl = this.hiss('bandpass', 620, 1.6); this.absG = this.gain(0, this.master); this.absL = this.gain(0, this.absG.gain); this.tone('square', 13, this.absL); this.loop(this.white, this.filter('bandpass', 260, 1.2, this.absG)); }
  buildRoad() {
    this.lane = this.panner(this.master); this.lane2 = this.panner(this.outside); this.road = this.hiss('lowpass', 210, .8, this.master); this.gust = this.hiss('lowpass', 300, .5); this.air = this.hiss('bandpass', 1900, .5); this.grass = this.hiss('bandpass', 420, .6, this.lane2); this.sand = this.hiss('lowpass', 520, .6, this.lane2); this.shower = this.hiss('highpass', 2600, .4); this.drum = this.hiss('bandpass', 700, .8, this.master); this.spray = this.hiss('bandpass', 1500, .45); this.splash = this.hiss('lowpass', 900, .7);
    this.kerbG = this.gain(0, this.lane); this.kerbO = this.tone('square', 30, this.filter('lowpass', 260, .7, this.kerbG));
    // piedras contra los pasos de rueda: golpecitos metálicos al azar, ya mezclados en un bucle largo
    const c = this.ctx, sr = 22050, len = sr * 4, b = c.createBuffer(1, len, sr), d = b.getChannelData(0); for (let k = 0; k < 230; k++) { const at = Math.random() * len | 0, f = 420 + Math.random() ** 2 * 2900, a = .15 + Math.random() ** 3 * .85, q = 90 + Math.random() * 160; for (let i = 0; i < 1400; i++) d[(at + i) % len] += a * Math.exp(-i / q) * (Math.sin(TAU * f * i / sr) + .5 * Math.sin(TAU * f * 1.73 * i / sr)); } for (let i = 0; i < len; i++) d[i] = Math.tanh(d[i]) * .7;
    this.stones = this.gain(0, this.lane); this.stonesS = this.loop(b, this.stones);
    // chapa y plásticos sueltos después de un golpe: roces y toques secos de ruido apagado. Sin notas: con tonos puros se oía como un pitido que no paraba en toda la carrera
    const e = c.createBuffer(1, len, sr), q = e.getChannelData(0); for (let k = 0; k < 26; k++) { const at = Math.random() * len | 0, n = 2 + Math.random() * 7 | 0, step = 620 + Math.random() * 500, dull = .10 + Math.random() * .14; for (let m = 0; m < n; m++) { const a = (.4 + .6 * Math.random()) * (1 - m / n * .6), o = at + Math.round(m * step * (.8 + .4 * Math.random())); let lp = 0, low = 0; for (let i = 0; i < 900; i++) { lp += (Math.random() * 2 - 1 - lp) * dull; low += (lp - low) * .012; q[(o + i) % len] += a * 3.2 * (lp - low) * Math.min(1, i / 12) * Math.exp(-i / 170); } } } for (let i = 0; i < len; i++) q[i] = Math.tanh(q[i]) * .7;
    this.clatter = this.gain(0, this.master); this.clatterS = this.loop(e, this.clatter);
  }
  /** Voces sueltas en rotación: secas (ruido filtrado) y graves (un bombo). Nunca se crean al vuelo. */
  buildVoices() { this.cracks = Array.from({ length: 10 }, () => { const v = this.hiss('bandpass', 900, 1, this.master); v.g.connect(this.space); return v; }); this.thuds = Array.from({ length: 4 }, () => { const g = this.gain(0, this.master); return { g, o: this.tone('sine', 60, g) }; }); this.nc = this.nt = 0; }
  crack(vol, f, q, decay, delay = 0) { if (!this.ctx || vol < .004) return; const v = this.cracks[this.nc = (this.nc + 1) % this.cracks.length], t = this.ctx.currentTime + delay, p = v.g.gain; v.b.frequency.setValueAtTime(f, t); v.b.Q.setValueAtTime(q, t); p.cancelScheduledValues(t); p.setValueAtTime(vol, t); p.exponentialRampToValueAtTime(.0001, t + decay); p.setValueAtTime(0, t + decay + .001); }
  thud(vol, f, decay) { if (!this.ctx || vol < .004) return; const v = this.thuds[this.nt = (this.nt + 1) % this.thuds.length], t = this.ctx.currentTime, p = v.g.gain; v.o.frequency.cancelScheduledValues(t); v.o.frequency.setValueAtTime(f, t); v.o.frequency.exponentialRampToValueAtTime(f * .45, t + decay); p.cancelScheduledValues(t); p.setValueAtTime(vol, t); p.exponentialRampToValueAtTime(.0001, t + decay); p.setValueAtTime(0, t + decay + .001); }

  // ---------- avisos del coche ----------
  attach(hub) {
    this.hub = hub; const t = this.t, X = hub.traits; this.tune(X);
    hub.on('backfire', k => { const v = k * t.volPops; this.crack(v * .85, 700 + Math.random() * 900, .7, .07 + .06 * k); this.crack(v * .35, 2600 + Math.random() * 1200, .8, .035); this.thud(v * .45, 120, .09); });
    hub.on('blowoff', k => this.blow(k * t.volTurbo)); hub.on('shift', (rev, up) => { this.thud(.13 + .08 * X.gearWhine, 85, .07); this.crack((.05 + .04 * X.gearWhine) * t.volImpact, 1900, 3, .022); /* el clac de la palanca */ this.crack((.05 + .10 * X.exhaust * rev) * t.volEngine, up > 0 ? 900 : 620, 1.2, .05); });
    hub.on('kerb', k => { this.thud(.28 * k * t.volImpact, 78, .11); this.crack(.09 * k * t.volImpact, 420, 1, .06); }).on('bump', k => { this.thud(.42 * k * t.volImpact, 70, .14); this.crack(.08 * k * t.volImpact, 320, .8, .07); }).on('bottom', k => { this.thud(.60 * k * t.volImpact, 62, .20); this.crack(.30 * k * t.volImpact, 1500, .6, .16); }).on('land', k => { this.thud(.75 * k * t.volImpact, 58, .26); this.crack(.2 * k * t.volImpact, 380, .7, .14); }).on('surface', k => this.crack(.16 * k * t.volImpact, 520, .7, .16)); hub.on('hit', k => this.hit(k)); return this;
  }
  /** Descarga del turbo: suspiro que baja de tono y, con mucha presión, a tirones. */
  blow(k) { if (!this.ctx) return; const t = this.ctx.currentTime, g = this.vent.g.gain, f = this.vent.b.frequency, x = this.flutter.gain, d = .22 + .26 * k; for (const p of [g, f, x]) p.cancelScheduledValues(t); g.setValueAtTime(.0001, t); g.exponentialRampToValueAtTime(.30 * k + .001, t + .018); g.exponentialRampToValueAtTime(.0001, t + d); g.setValueAtTime(0, t + d + .001); f.setValueAtTime(3900, t); f.exponentialRampToValueAtTime(1100, t + d); x.setValueAtTime(.10 * k, t + .03); x.linearRampToValueAtTime(0, t + d * .8); }
  hit(p) { if (!this.ctx || p < .06) return; const t = this.ctx.currentTime; if (t - (this.lastHit ?? -1) < .12) return; this.lastHit = t; const v = this.t.volImpact; this.crack(clamp(p * 1.6, .1, 1) * v, 500 + p * 1500, .5, .28); this.crack(p * .5 * v, 2400, .9, .12); this.thud(clamp(p * 1.2, 0, 1) * v, 95, .22); }
  beep(f, d = .18, vol = .25) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; o.type = 'triangle'; g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + d); g.gain.exponentialRampToValueAtTime(.001, t + d + .08); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + d + .1); } // semáforo y avisos: no es parte de la conducción
  /** Un toque de la pistola de ruedas: zumbido que repica, con el soplido del aire. */
  pistola() { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, g = this.gain(0, this.master), b = this.filter('bandpass', 1500, .9, g), o = c.createOscillator(), k = c.createGain(), l = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(150, t); o.frequency.linearRampToValueAtTime(230, t + .12); l.type = 'square'; l.frequency.value = 34; k.gain.value = .5; l.connect(k.gain); o.connect(k); k.connect(b); const n = c.createBufferSource(); n.buffer = this.white; n.connect(b); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.10, t + .015); g.gain.setValueAtTime(.10, t + .13); g.gain.exponentialRampToValueAtTime(.0005, t + .20); for (const q of [o, l, n]) { q.start(t); q.stop(t + .21); } }
  setMaster(v) { if (this.ctx) this.set(this.master.gain, v, .12); }

  // ---------- cada imagen ----------
  mixLayers(L, rpm, rate) { for (let i = 0; i < L.length; i++) { const e = L[i]; let g = rpm < e.r ? (i === 0 ? 1 : (rpm - e.a) / (e.r - e.a)) : (i === L.length - 1 ? 1 : (e.b - rpm) / (e.b - e.r)); g = Math.sqrt(clamp(g, 0, 1)); this.set(e.g.gain, g, .03); this.set(e.s.playbackRate, clamp(rpm / e.r, .3, 3) * rate, .03); } }
  /** `rivals`: lista de { v, dist, dx, rel } de tamaño fijo; `view`: vista de la cámara. */
  update(dt, rivals, view) {
    if (!this.ctx) return; const h = this.hub, t = this.t, X = h.traits, inside = view === VIEW_COCKPIT, go = clamp(h.speed / 12, 0, 1), kmh = h.speed * 3.6; this.time += dt; const T = this.time;
    this.set(this.cabin.frequency, inside ? 1900 : 20000, .1); this.set(this.echo.gain, inside ? .16 : .55 * (1 - .4 * h.rain), .15);
    // motor: con carga y en retención son dos timbres distintos; el ralentí no es perfecto
    const load = h.held ? Math.max(h.load, .35) : h.load, sick = smooth(.25, .9, h.sick), lump = 1 + h.idle * .022 * noise(T * 5, 3) + sick * .012 * noise(T * 11, 9); /* un motor tocado ratea */ this.mixLayers(this.L, h.rpm, lump); this.mixLayers(this.M, h.rpm, lump);
    this.set(this.onBus.gain, Math.sqrt(clamp(load, 0, 1)), .035); this.set(this.offBus.gain, Math.sqrt(clamp(1 - load, 0, 1)) * (.42 + .30 * h.rev), .05); this.set(this.onTone.frequency, 700 + load * 2400 + h.rpm * .30, .05); this.set(this.offTone.frequency, 520 + h.rpm * .16 + X.exhaust * 500, .06);
    this.set(this.engine.gain, X.ev ? 0 : (inside ? .44 : .52) * (.72 + .28 * load) * (.62 + .42 * h.rev) * (1 - sick * .5 * smooth(.25, .8, noise(T * 9, 12))) * t.volEngine, sick ? .015 : .05); this.set(this.exhaust.gain, (X.exhaust * (.08 + .19 * load) + sick * .05) * (inside ? .6 : 1.15), .05); this.set(this.intake.g.gain, load * h.rev * (.05 + .05 * X.turbo), .05); this.set(this.intake.b.frequency, 240 + h.rpm * .11, .05); this.set(this.chop.gain, h.cutting * .55, .01); this.set(this.tremor.gain, 1 - h.cutting * .45, .01);
    // turbo y caja
    const b = h.boost; this.set(this.whistleG.gain, b ** 1.6 * .030 * t.volTurbo * (inside ? .8 : 1), .06); this.set(this.whistle.frequency, 1900 + b * 3600 + h.rpm * .42, .08); this.set(this.whistle2.frequency, (1900 + b * 3600 + h.rpm * .42) * 1.012, .08); this.set(this.spool.g.gain, b * .055 * t.volTurbo, .08); this.set(this.spool.b.frequency, 2300 + b * 3400, .08);
    this.set(this.blowerG.gain, X.blower ? (.12 + .88 * load) * h.rev ** 1.5 * .034 * t.volTurbo * (inside ? .8 : 1) : 0, .05); this.set(this.blower.frequency, clamp(h.rpm / 60 * 2.06 * 8, 80, 6000), .03); this.set(this.blower2.frequency, clamp(h.rpm / 60 * 2.06 * 16, 160, 9000), .03);
    if (X.ev) this.motor(h, t, inside, load); /* un eléctrico no tiene explosiones: canta el inversor */
    const high = X.gearWhine > .5 ? .55 + .45 * smooth(2, 5, h.gear) : smooth(2.6, 4.5, h.gear), mesh = h.reverse ? h.whine * 41 : h.whine * (18 + 1.6 * Math.max(1, h.gear)); this.set(this.gearA.frequency, clamp(mesh, 60, 5000), .04); this.set(this.gearB.frequency, clamp(mesh * 2.01, 60, 9000), .04); this.set(this.gearG.gain, (h.reverse ? .026 * smooth(.4, 3, h.speed) : X.gearWhine * high * .075 * smooth(5, 24, h.speed) * (.45 + .55 * load)) * (h.shifting ? .3 : 1) * t.volTurbo * (inside ? 1.6 : .75), .05); // dentro canta la caja; fuera manda el escape
    this.tyres(h, t, go); this.ground(h, t, go, kmh, inside, T);
    this.nearest(rivals); this.seat(); for (let i = 0; i < 3; i++) { const e = this.others[i], o = e.o; if (!o) { this.set(e.out.gain, 0, .1); continue; } const r = o.v.rpm, thr = o.v.thr, Y = o.x; if (Y?.motor && Y.motor.key !== e.m) { e.m = Y.motor.key; this.swap(e.L, this.voices(Y.motor, true)[0]); } const u = Y?.motor ? Y.motor.u - .5 : 0, open = Y?.exhaust || 0; this.mixLayers(e.L, r, clamp(1 - o.rel / 340, .85, 1.15) * (1 + u * .05)); this.set(e.lp.frequency, (500 + thr * 2600 + r * .28) * (1 + u * .3 + open * .45), .05); this.set(e.out.gain, Y?.ev ? 0 : .55 / (1 + (o.dist / 7) ** 1.7) * (.42 + .58 * thr) * (.6 + .4 * r / 6500) * (1 + open * .3), .05); if (e.pan) this.set(e.pan.pan, clamp(o.dx, -1, 1), .05); }
  }
  /** Motor eléctrico: dos notas atadas al giro y, por debajo, el zumbido con el que avisa a los peatones. */
  motor(h, t, inside, load) { const f = h.rpm / 60; this.set(this.whistleG.gain, (.006 + .030 * load) * (.35 + .65 * h.rev) * smooth(.01, .10, h.rev) * t.volEngine * (inside ? .8 : 1.1), .05); this.set(this.whistle.frequency, clamp(f * 12, 60, 9000), .03); this.set(this.whistle2.frequency, clamp(f * 16.02, 80, 9000), .03); this.set(this.blowerG.gain, (.030 * (1 - smooth(.10, .35, h.rev)) + .022 * load) * smooth(.2, 2, h.speed) * t.volEngine, .08); this.set(this.blower.frequency, 170 + f * 1.5, .05); this.set(this.blower2.frequency, 257 + f * 2.26, .05); }
  /** Neumáticos: roce → canto limpio que sube de tono justo antes del límite → aullido roto cuando ya se ha ido. El oído avisa antes que la vista. */
  tyres(h, t, go) {
    const V = t.volTyres * go * (1 - .72 * h.wet), lane = 1 - Math.min(1, h.grass + h.gravel + h.dirt), /* mojadas apenas chillan */ f = h.slipFront, r = h.slipRear, worst = Math.max(f, r), gone = smooth(1.35, 2.6, worst), lat = smooth(3, 8, Math.abs(h.gLat)), locked = h.lock;
    this.set(this.scrub.g.gain, (smooth(.35, 1.0, worst) * .16 + gone * .06) * V * lane, .06); this.set(this.scrub.b.frequency, 300 + 260 * clamp(worst, 0, 1.5), .08);
    this.axle(this.front, f, 830, V * lane, lat, locked); this.axle(this.rear, r, 640, V * lane * .95, lat, h.spin);
    this.set(this.howl.g.gain, gone * .30 * V * lane, .05); this.set(this.howl.b.frequency, 700 - 220 * gone - 120 * locked, .08); this.set(this.howl.b.Q, 2.4 - 1.4 * gone, .1);
    this.set(this.absL.gain, h.abs * go * .05 * t.volImpact, .02); this.set(this.absG.gain, h.abs * go * .05 * t.volImpact, .02);
  }
  axle(q, s, note, vol, lat, rough) {
    const sing = smooth(.78, 1.12, s) * (1 - .72 * smooth(1.45, 2.5, s)), pitch = note * (.90 + .24 * smooth(.78, 1.22, s) - .26 * smooth(1.4, 2.3, s)) * (.86 + .14 * lat) * (1 - .16 * rough); this.set(q.g.gain, sing * vol * (.25 + .15 * lat), .045); this.set(q.o.frequency, pitch, .05); this.set(q.b.frequency, pitch * 1.25, .05); this.set(q.b.Q, 7 - 5 * smooth(1.2, 2, s), .08); this.set(q.jitter.gain, 12 + 70 * smooth(1.15, 2, s) + 40 * rough, .06);
  }
  /** Rodadura, tierra, piedras, pianos y, desde 100 km/h, el viento. */
  ground(h, t, go, kmh, inside, T) {
    const W = t.volWind, I = t.volImpact, over = clamp((kmh - 100) / 110, 0, 1.4), lull = 1 - .38 * h.wake, turb = h.turb || 0, blow = clamp(Math.hypot(h.windSide, h.windHead) / 14, 0, 1), gust = .85 + (.15 + .22 * blow) * noise(T * 1.7, 5) + (.08 + .14 * turb) * noise(T * 5.7, 6); // tapado por otro coche el viento baja y se vuelve sordo; en el borde del hueco, golpea
    this.set(this.gust.g.gain, (.045 * clamp(kmh / 100, 0, 1) ** 2 + .30 * over ** 1.25 + .10 * blow) * W * gust * lull * (inside ? .9 : 1), .10); this.set(this.gust.b.frequency, (240 + kmh * 2.6) * (1 - .30 * h.wake), .1); this.set(this.air.g.gain, (.010 * clamp(kmh / 100, 0, 1) ** 2 + .10 * over ** 1.5) * W * gust * lull * (1 - .35 * h.wake), .10); this.set(this.air.b.frequency, (1300 + kmh * 7) * (1 - .25 * h.wake), .1);
    this.set(this.road.g.gain, (clamp(h.speed / 40, 0, 1) * (inside ? .34 : .20) + clamp(h.rough * .8, 0, .25) * go) * W * (1 - .5 * (h.grass + h.gravel + h.dirt)), .05); this.set(this.road.b.frequency, 180 + kmh * .8, .08);
    this.set(this.grass.g.gain, h.grass * clamp(h.speed / 14, 0, 1) * .46 * I, .06); this.set(this.sand.g.gain, (h.gravel * .85 + h.dirt * (.42 + .10 * h.wet)) * clamp(h.speed / 9, 0, 1) * I, .06);
    // agua: el chaparrón, su repiqueteo en el techo, la cortina que levantan las ruedas y el golpe de los charcos
    this.set(this.shower.g.gain, h.rain * .085 * (inside ? .5 : 1) * W, .2); this.set(this.drum.g.gain, h.rain * (inside ? .16 : .035) * (.85 + .15 * noise(T * 9, 8)) * W, .1); this.set(this.spray.g.gain, h.wet * (1 - h.dirt * .7) * clamp(h.speed / 30, 0, 1.2) ** 1.3 * .17 * I, .08); this.set(this.spray.b.frequency, 900 + kmh * 8, .1); this.set(this.splash.g.gain, clamp(h.puddle * 1.6, 0, 1) * clamp(h.speed / 18, 0, 1) * .75 * I, .03);
    const stones = (h.gravel * 1.0 + h.grass * .22 + h.dirt * .42 * (1 - .6 * h.wet)) * clamp(h.speed / 16, 0, 1) * I; this.set(this.stones.gain, stones * (inside ? .80 : .56), stones > this.lastStones ? .05 : .45); this.lastStones = stones; this.set(this.stonesS.playbackRate, .75 + clamp(h.speed / 45, 0, 1) * .75, .1); // al volver al asfalto aún caen unas cuantas
    if (this.lane.pan) { this.set(this.lane.pan, h.rub * .6, .06); this.set(this.lane2.pan, h.rub * .7, .06); } // se oye por el lado que pisa
    this.set(this.clatter.gain, smooth(.12, .7, h.broken) * go * (.06 + .22 * clamp(kmh / 130, 0, 1) + clamp(h.rough * 1.6, 0, .45)) * (.55 + .45 * noise(T * 1.3, 14)) * I, .05); this.set(this.clatterS.playbackRate, .8 + clamp(kmh / 160, 0, 1) * .5, .1);
    this.set(this.kerbO.frequency, clamp(h.speed / .75, 4, 90), .03); this.set(this.kerbG.gain, smooth(0, .25, h.kerb) * clamp(h.speed / 10, 0, 1) * .24 * I, .03);
  }
  /** Cada uno de los tres sigue en su sitio mientras esté cerca: así no cambia de motor a media frase. */
  seat() { const N = this.near, O = this.others; for (let i = 0; i < 3; i++) if (O[i].o && O[i].o !== N[0] && O[i].o !== N[1] && O[i].o !== N[2]) O[i].o = null; for (let i = 0; i < 3; i++) { const o = N[i]; if (!o || O[0].o === o || O[1].o === o || O[2].o === o) continue; for (let k = 0; k < 3; k++) if (!O[k].o) { O[k].o = o; break; } } }
  /** Los tres rivales más cercanos, sin ordenar listas ni reservar memoria. */
  nearest(list) { const N = this.near; N[0] = N[1] = N[2] = null; for (let i = 0; i < list.length; i++) { const o = list[i]; if (!o.v) continue; if (!N[0] || o.dist < N[0].dist) { N[2] = N[1]; N[1] = N[0]; N[0] = o; } else if (!N[1] || o.dist < N[1].dist) { N[2] = N[1]; N[1] = o; } else if (!N[2] || o.dist < N[2].dist) N[2] = o; } }
}
