// El trabajo en el taller: encargos de la semana y los tres oficios que hay detrás, cada uno con su reloj y su nota. Aquí solo está el juego, sin pantalla ni sonido; ui-oficio.js lo pinta.
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), seq = s => () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** Tipos de encargo. `how`: lo que hay que hacer, en una frase. */
export const TRADES = {
  par: { name: 'Apretar tuercas', icon: 'llave', what: 'Una culata recién montada', how: 'La aguja sube sola. Pulsa cuando esté en la zona verde.' },
  rueda: { name: 'Cambiar ruedas', icon: 'rueda', what: 'Ruedas nuevas y mucha prisa', how: 'Pulsa la dirección de la tuerca encendida. Al apretar se va en cruz: después de una, la de enfrente.' },
  averia: { name: 'Buscar la avería', icon: 'lupa', what: 'Un coche que falla y nadie sabe por qué', how: 'Elige qué mirar, compara las pistas y di qué pieza está mal.' },
};
export const LEVELS = ['Sencillo', 'Normal', 'Difícil'], BASE = [130, 190, 260], OPENS = [0, 3, 8]; // buenos trabajos que hacen falta para que te den cada dificultad
const CLIENTS = ['Una vecina del barrio', 'Un repartidor con prisa', 'Un taxista', 'Una piloto de rallies', 'Un coleccionista', 'La autoescuela', 'Un músico de gira', 'Una veterinaria rural'];
/** Lo que se cobra con una nota `q`, de 0 a 1. Hacerlo mal también se paga, pero poco. */
export const payFor = (lv, q, plus = 1) => Math.round(BASE[lv] * (.25 + .95 * clamp(q)) * plus / 5) * 5;
/** Los tres encargos que hay ahora: uno de cada oficio, y uno al menos de lo más difícil que ya te confían. `good`: trabajos bien hechos. */
export function offers(seed, good) { const r = seq(seed * 7919 + 13), top = OPENS.filter(n => good >= n).length - 1, K = Object.keys(TRADES), turn = Math.floor(r() * 3), L = [top, Math.max(0, top - 1), Math.floor(r() * (top + 1))]; return K.map((k, i) => ({ k, lv: L[(i + turn) % 3], who: CLIENTS[Math.floor(r() * CLIENTS.length)], seed: Math.floor(r() * 1e9) })); }
/** Cómo ha quedado, en palabras. */
export const verdict = q => q >= .9 ? 'Trabajo perfecto' : q >= .7 ? 'Buen trabajo' : q >= .45 ? 'Trabajo pasable' : 'Un desastre';
export const GOOD = .7;

/** Apretar tuercas: la aguja va de 0 a 1 y hay que pararla en su sitio. Pasarse del todo es romper la tuerca. */
export class Torque {
  constructor(job) { const r = seq(job.seed), lv = job.lv; this.n = [5, 6, 8][lv]; this.half = [.085, .062, .045][lv]; this.time = [1.75, 1.4, 1.15][lv]; this.L = Array.from({ length: this.n }, () => ({ goal: .5 + r() * .38, got: null, q: 0 })); this.i = 0; this.x = 0; this.wait = .7; this.done = false; }
  step(dt) { if (this.done) return; if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) { if (this.i >= this.n) this.done = true; else this.x = 0; } return; } this.x += dt / this.time * (.45 + 1.4 * this.x); if (this.x >= 1) { this.x = 1; this.press(); } }
  /** Da el toque donde esté la aguja. Devuelve lo bien que ha quedado, o nada si no tocaba. */
  press() { if (this.done || this.wait > 0 || this.i >= this.n) return null; const e = this.L[this.i], d = Math.abs(this.x - e.goal) / this.half; e.got = this.x; e.q = this.x >= 1 ? 0 : d < .35 ? 1 : d <= 1 ? .8 : d < 1.8 ? .35 : .05; this.i++; this.wait = .75; return e.q; }
  get q() { return this.L.reduce((n, e) => n + e.q, 0) / this.n; }
}
const DIRS = ['up', 'right', 'down', 'left'], facing = d => (d + 2) % 4;
/** Cambio de ruedas: aflojar las cuatro tuercas según se encienden, cambiar la rueda y apretarlas en cruz. Cuenta el tiempo, y cada error son 1,2 segundos. */
export class Wheels {
  constructor(job) { const lv = job.lv; this.lv = lv; this.r = seq(job.seed); this.wheels = [1, 2, 2][lv]; this.best = this.wheels * [7.6, 6.6, 6][lv]; this.max = this.best * 2.8; this.t = 0; this.miss = 0; this.w = 0; this.ready = .9; this.done = false; this.begin(); }
  begin() { this.phase = 'aflojar'; this.off = [false, false, false, false]; const L = [0, 1, 2, 3]; for (let i = 3; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } this.order = L; this.k = 0; this.last = -1; }
  /** Tuerca que toca ahora, o -1. Apretando, la segunda y la cuarta son las de enfrente. */
  get want() { return this.phase === 'rueda' ? -1 : this.phase === 'aflojar' ? this.order[this.k] : this.k % 2 ? facing(this.last) : this.order.find(d => this.off[d]); }
  /** Apretando en un encargo difícil no se enciende la de enfrente: hay que saberse la cruz. */
  get lit() { return this.phase === 'apretar' && this.lv === 2 && this.k % 2 ? -1 : this.want; }
  step(dt) { if (this.done) return; if (this.ready > 0) { this.ready -= dt; return; } this.t = Math.min(this.max, this.t + dt); if (this.t >= this.max) this.done = true; }
  /** `d`: una dirección, o 'ok' para cambiar la rueda. Devuelve true, false (error) o null si no cuenta. */
  press(d) {
    if (this.done || this.ready > 0) return null; if (this.phase === 'rueda') { if (d !== 'ok') return null; this.phase = 'apretar'; this.k = 0; this.last = -1; return true; } const i = DIRS.indexOf(d); if (i < 0) return null; if (i !== this.want) { this.miss++; this.t += 1.2; return false; }
    this.off[i] = this.phase === 'aflojar'; this.last = i; if (++this.k > 3) { if (this.phase === 'aflojar') this.phase = 'rueda'; else if (++this.w >= this.wheels) this.done = true; else this.begin(); } return true;
  }
  get q() { return this.w < this.wheels ? .3 * this.w / this.wheels : clamp(1.05 - (this.t - this.best) / this.best * .72); }
}
/** Averías: lo que cuenta el cliente, cuatro culpables posibles y cuatro cosas que mirar. Cada prueba da una pista según quién sea el culpable; con las dos buenas ya se sabe. */
export const FAULTS = [
  { say: 'En los atascos se me calienta muchísimo.', F: ['Radiador atascado', 'Ventilador quemado', 'Termostato cerrado', 'Bomba de agua rota'], T: [['Tocar los manguitos', ['Los dos arden', 'Los dos arden', 'Uno arde y el otro está frío', 'Uno arde y el otro está frío']], ['Conectar el ventilador a mano', ['Gira con fuerza', 'No se mueve', 'Gira con fuerza', 'Gira con fuerza']], ['Mirar cómo se mueve el agua', ['Pasa muy poca', 'Pasa bien', 'Pasa bien al abrirle el paso a mano', 'No se mueve nada']], ['Medir la batería', ['Está bien', 'Está bien', 'Está bien', 'Está bien']]] },
  { say: 'Cuando freno me tiembla todo el volante.', F: ['Discos deformados', 'Rótula con holgura', 'Rueda mal equilibrada', 'Pinza agarrotada'], T: [['Probarlo sin frenar', ['No tiembla', 'Tiembla un poco', 'Tiembla mucho', 'Se va hacia un lado']], ['Tocar las ruedas al volver', ['Templadas las dos', 'Templadas las dos', 'Templadas las dos', 'Una quema']], ['Mover la rueda con la mano', ['Firme', 'Baila', 'Firme', 'Firme']], ['Mirar el aceite', ['Limpio y a su nivel', 'Limpio y a su nivel', 'Limpio y a su nivel', 'Limpio y a su nivel']]] },
  { say: 'Por las mañanas no arranca ni a tiros.', F: ['Batería agotada', 'Motor de arranque roto', 'Bomba de gasolina muerta', 'Bujías gastadas'], T: [['Girar la llave y escuchar', ['Un quejido muy lento', 'Un clic y nada más', 'Gira alegre, pero no prende', 'Gira alegre, pero no prende']], ['Encender los faros', ['Casi no lucen', 'Lucen bien', 'Lucen bien', 'Lucen bien']], ['Oler el escape', ['Nada raro', 'Nada raro', 'No huele a gasolina', 'Huele mucho a gasolina']], ['Mirar los neumáticos', ['Correctos', 'Correctos', 'Correctos', 'Correctos']]] },
  { say: 'Acelero, sube de vueltas y no corre.', F: ['Embrague gastado', 'Turbo con fuga', 'Filtro de aire tapado', 'Escape aplastado'], T: [['Meter quinta y pisar a fondo', ['Suben las vueltas y no la velocidad', 'Suben a la vez, sin fuerza', 'Suben a la vez, sin fuerza', 'Suben a la vez, sin fuerza']], ['Escuchar el motor', ['Normal', 'Un silbido fuerte', 'Ahogado al aspirar', 'Resopla por detrás']], ['Mirar el humo', ['Ninguno', 'Un poco', 'Negro', 'Casi no sale']], ['Probar el claxon', ['Suena', 'Suena', 'Suena', 'Suena']]] },
  { say: 'Se me va solo hacia la derecha.', F: ['Dirección desalineada', 'Rueda baja de presión', 'Pinza de freno pegada', 'Amortiguador roto'], T: [['Soltar el volante en recta', ['Se va siempre igual', 'Se va siempre igual', 'Se va más cuanto más corres', 'Se va solo en los baches']], ['Medir la presión', ['Las cuatro iguales', 'Una muy baja', 'Las cuatro iguales', 'Las cuatro iguales']], ['Tocar las llantas', ['Todas frías', 'Todas frías', 'Una arde', 'Todas frías']], ['Mirar las bujías', ['Limpias', 'Limpias', 'Limpias', 'Limpias']]] },
  { say: 'Hace un ruido horrible por debajo.', F: ['Escape suelto', 'Rodamiento gastado', 'Junta de transmisión rota', 'Protector del motor colgando'], T: [['Dar vueltas en círculo', ['Suena igual', 'Zumba más hacia un lado', 'Clac, clac, clac', 'Suena igual']], ['Acelerar en parado', ['Vibra y retumba', 'No suena', 'No suena', 'No suena']], ['Subirlo y mirar debajo', ['Un tubo fuera de sitio', 'Todo en su sitio', 'Grasa por todas partes', 'Un plástico arrastrando']], ['Mirar el refrigerante', ['A su nivel', 'A su nivel', 'A su nivel', 'A su nivel']]] },
  { say: 'Gasta como un camión y echa humo.', F: ['Pistones gastados', 'Inyector que gotea', 'Junta de culata quemada', 'Sonda de escape rota'], T: [['Mirar el color del humo', ['Azulado', 'Negro', 'Blanco', 'Negro']], ['Mirar el nivel de agua', ['Correcto', 'Correcto', 'Falta mucha', 'Correcto']], ['Conectar el ordenador', ['Sin fallos', 'Un cilindro recibe demasiada gasolina', 'Sin fallos', 'No llega señal del escape']], ['Probar los frenos', ['Bien', 'Bien', 'Bien', 'Bien']]] },
  { say: 'Se han vuelto locas las luces del cuadro.', F: ['Alternador roto', 'Cable de masa suelto', 'Agua en los fusibles', 'Batería vieja'], T: [['Medir con el motor en marcha', ['No carga nada', 'La medida salta', 'Carga bien', 'Carga bien']], ['Mover los cables', ['Todo igual', 'Las luces parpadean', 'Todo igual', 'Todo igual']], ['Abrir la caja de fusibles', ['Seca', 'Seca', 'Mojada', 'Seca']], ['Mirar la correa', ['En su sitio', 'En su sitio', 'En su sitio', 'En su sitio']]] },
];
/** Buscar la avería: unas pocas pruebas, un reloj y una respuesta. */
export class Fault {
  constructor(job) { const r = seq(job.seed), c = FAULTS[Math.floor(r() * FAULTS.length)], mix = () => { const L = [0, 1, 2, 3]; for (let i = 3; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; }; this.say = c.say; this.bad = Math.floor(r() * 4); this.F = mix().map(i => ({ i, name: c.F[i] })); this.T = mix().map(i => ({ name: c.T[i][0], out: c.T[i][1][this.bad], seen: false })); this.left = [3, 2, 2][job.lv]; this.max = [75, 55, 35][job.lv]; this.t = 0; this.pick = -1; this.done = false; }
  step(dt) { if (this.done) return; this.t = Math.min(this.max, this.t + dt); if (this.t >= this.max) this.done = true; }
  test(k) { const e = this.T[k]; if (this.done || !e || e.seen || !this.left) return null; e.seen = true; this.left--; return e.out; }
  guess(k) { if (this.done || !this.F[k]) return null; this.pick = k; this.done = true; return this.right; }
  get right() { return this.pick >= 0 && this.F[this.pick].i === this.bad; }
  get truth() { return this.F.find(e => e.i === this.bad).name; }
  get q() { return this.right ? 1 - .3 * clamp((this.t / this.max - .45) / .55) : .1; }
}
export const play = job => new ({ par: Torque, rueda: Wheels, averia: Fault })[job.k](job);
