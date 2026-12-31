// El trabajo en el taller: encargos de la semana y los once oficios que hay detrás (cuatro, en pruebas.js, y los bollos, en bollos.js), cada uno con su reloj y su nota. Aquí solo está el juego, sin pantalla ni sonido; ui-oficio.js lo pinta.
import { Crane, Desk, Paint, Wires } from './pruebas.js';
import { Dent } from './bollos.js';
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), seq = s => () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }, mix = (r, n = 4) => { const L = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; };
/** Tipos de encargo. `how`: lo que hay que hacer, en una frase; `from`: buenos trabajos que hacen falta para que te lo confíen. */
export const TRADES = {
  par: { name: 'Apretar tuercas', icon: 'llave', what: 'Una culata recién montada', how: 'La aguja sube sola. Pulsa cuando esté en la zona verde.' },
  rueda: { name: 'Cambiar ruedas', icon: 'rueda', what: 'Ruedas nuevas y mucha prisa', how: 'Pulsa la dirección de la tuerca encendida. Al apretar se va en cruz: después de una, la de enfrente.' },
  averia: { name: 'Buscar la avería', icon: 'lupa', what: 'Un coche que falla y nadie sabe por qué', how: 'Elige qué mirar, compara las pistas y di qué pieza está mal.' },
  soldar: { name: 'Soldar el escape', icon: 'rayo', what: 'Un tubo de escape partido en dos', how: 'El soplete avanza solo. Llévalo a izquierda y derecha, como el volante, para no salirte de la junta.' },
  reglar: { name: 'Poner a punto el motor', icon: 'ajustes', what: 'Un motor que gira a trompicones', how: 'Mueve la gasolina, el aire y la chispa hasta que la aguja llegue al verde, y da el trabajo por bueno.' },
  montar: { name: 'Montar de memoria', icon: 'almacen', what: 'Un motor desmontado en cuatro cajas', how: 'Mira en qué orden se encienden las cajas y repítelo. Si pone «al revés», empieza por la última.' },
  bollos: { name: 'Sacar bollos', icon: 'bollo', what: 'Una puerta abollada con la pintura sana', how: 'Las luces se tuercen donde la chapa está hundida. Pon la palanca justo detrás y empuja con tacto: si te pasas o fallas el sitio, sale un bulto.', from: 1 },
  mostrador: { name: 'Atender el mostrador', icon: 'gente', what: 'Una cola que llega hasta la calle', how: 'Lee qué le pasa a cada coche y mándalo a su puerta con la cruceta, antes de que el cliente se canse.', from: 1 },
  cables: { name: 'Rehacer los cables', icon: 'rayo', what: 'Un faro muerto y un nido de cables', how: 'Gira los trozos de cable hasta que la corriente llegue de la batería al faro.', from: 2 },
  pintar: { name: 'Pintar un panel', icon: 'pincel', what: 'Una puerta recién enderezada', how: 'La pistola se mueve sola. Aprieta el gatillo más cuando corre y menos cuando va despacio, y suelta en los cristales.', from: 3 },
  grua: { name: 'Meter el motor con la grúa', icon: 'almacen', what: 'Un motor colgando de una cadena', how: 'Lleva la grúa a los lados y baja con el gas. Pósalo en su sitio cuando deje de balancearse.', from: 5 },
};
/** Condiciones que a veces trae un encargo: [cómo se llama, qué cambia, por cuánto se multiplica lo que cobras, lo deprisa que va todo]. */
export const TWISTS = { prisa: ['Con prisa', 'Todo va un poco más deprisa', 1.3, 1.17], apagon: ['Con apagones', 'La luz del taller va y viene', 1.25, 1], propina: ['Cliente exigente', 'Perfecto deja propina; regular, paga menos', 1, 1], llamada: ['Te lo han pedido a ti', 'Paga más porque te ha llamado en persona', 1.6, 1] };
/** Lo que cambia el cobro la condición `tw` con una nota `q`. */
export const twistPay = (tw, q) => !tw ? 1 : tw === 'propina' ? q >= .9 ? 1.5 : q >= .7 ? 1.1 : .75 : TWISTS[tw][2];
export const LEVELS = ['Sencillo', 'Normal', 'Difícil', 'Maestro'], BASE = [130, 190, 260, 340], OPENS = [0, 3, 8, 15]; // buenos trabajos que hacen falta para que te den cada dificultad
const CLIENTS = ['Una panadera que reparte al alba', 'Un pescador', 'Una abuela con un deportivo', 'Un mago de feria', 'La cartera del pueblo', 'Una vecina del barrio', 'Un repartidor con prisa', 'Un taxista', 'Una piloto de rallies', 'Un coleccionista', 'La autoescuela', 'Un músico de gira', 'Una veterinaria rural'];
/** Lo que se cobra con una nota `q`, de 0 a 1. Hacerlo mal también se paga, pero poco. */
export const payFor = (lv, q, plus = 1) => Math.round(BASE[lv] * (.25 + .95 * clamp(q)) * plus / 5) * 5;
/** Los tres encargos que hay ahora: tres oficios distintos entre los que ya te confían, y uno al menos de lo más difícil. `good`: trabajos bien hechos; `skip`: los últimos oficios que has hecho, que no se repiten. Desde el tercer trabajo bueno, algunos traen condición (`tw`). */
export function offers(seed, good, skip = []) { const r = seq(seed * 7919 + 13), top = OPENS.filter(n => good >= n).length - 1, K = Object.keys(TRADES).filter(k => good >= (TRADES[k].from || 0) && !skip.includes(k)), L = [top, Math.max(0, top - 1), Math.floor(r() * (top + 1))], turn = Math.floor(r() * 3), T = ['prisa', 'apagon', 'propina']; return mix(r, K.length).slice(0, 3).map((k, i) => ({ k: K[k], lv: L[(i + turn) % 3], who: CLIENTS[Math.floor(r() * CLIENTS.length)], seed: Math.floor(r() * 1e9) })).map(j => { const h = seq(j.seed ^ 0x5bd1)(); return good >= 3 && h < .54 ? { ...j, tw: T[Math.floor(h / .18)] } : j; }); }
/** Cómo ha quedado, en palabras. */
export const verdict = q => q >= .9 ? 'Trabajo perfecto' : q >= .7 ? 'Buen trabajo' : q >= .45 ? 'Trabajo pasable' : 'Un desastre';
export const GOOD = .7;

/** Apretar tuercas: la aguja va de 0 a 1 y hay que pararla en su sitio. En los de maestro, la zona buena no se está quieta. Pasarse del todo es romper la tuerca. */
export class Torque {
  constructor(job) { const r = seq(job.seed), lv = job.lv; this.n = [5, 6, 8, 8][lv]; this.half = [.085, .062, .045, .042][lv]; this.time = [1.75, 1.4, 1.15, 1.15][lv]; this.sway = lv > 2 ? .05 : 0; this.t = 0; this.L = Array.from({ length: this.n }, () => ({ goal: .5 + r() * .38, got: null, q: 0 })); for (const e of this.L) e.mid = e.goal; this.i = 0; this.x = 0; this.wait = .7; this.done = false; }
  step(dt) { if (this.done) return; if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) { if (this.i >= this.n) this.done = true; else this.x = 0; } return; } if (this.sway) { this.t += dt; const e = this.L[this.i]; e.goal = e.mid + this.sway * Math.sin(this.t * 3.1); } this.x += dt / this.time * (.45 + 1.4 * this.x); if (this.x >= 1) { this.x = 1; this.press(); } }
  /** Da el toque donde esté la aguja. Devuelve lo bien que ha quedado, o nada si no tocaba. */
  press() { if (this.done || this.wait > 0 || this.i >= this.n) return null; const e = this.L[this.i], d = Math.abs(this.x - e.goal) / this.half; e.got = this.x; e.q = this.x >= 1 ? 0 : d < .35 ? 1 : d <= 1 ? .8 : d < 1.8 ? .35 : .05; this.i++; this.wait = .75; return e.q; }
  get q() { return this.L.reduce((n, e) => n + e.q, 0) / this.n; }
}
export const DIRS = ['up', 'right', 'down', 'left'], facing = d => (d + 2) % 4;
/** Cambio de ruedas: aflojar las cuatro tuercas según se encienden, cambiar la rueda y apretarlas en cruz. Cuenta el tiempo, y cada error son 1,2 segundos. */
export class Wheels {
  constructor(job) { const lv = job.lv; this.lv = lv; this.r = seq(job.seed); this.wheels = [1, 2, 2, 3][lv]; this.best = this.wheels * [7.6, 6.6, 6, 5.5][lv]; this.max = this.best * 2.8; this.t = 0; this.miss = 0; this.w = 0; this.ready = .9; this.done = false; this.begin(); }
  begin() { this.phase = 'aflojar'; this.off = [false, false, false, false]; this.order = mix(this.r); this.k = 0; this.last = -1; }
  /** Tuerca que toca ahora, o -1. Apretando, la segunda y la cuarta son las de enfrente. */
  get want() { return this.phase === 'rueda' ? -1 : this.phase === 'aflojar' ? this.order[this.k] : this.k % 2 ? facing(this.last) : this.order.find(d => this.off[d]); }
  /** Apretando en un encargo difícil o de maestro no se enciende la de enfrente: hay que saberse la cruz. */
  get lit() { return this.phase === 'apretar' && this.lv > 1 && this.k % 2 ? -1 : this.want; }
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
  { say: 'Las marchas entran a golpes, cuando entran.', F: ['Embrague que no suelta', 'Aceite de cambio perdido', 'Sincronizador gastado', 'Varilla doblada'], T: [['Cambiar con el motor parado', ['Entran todas suaves', 'Entran todas suaves', 'Entran todas suaves', 'La palanca no llega']], ['Cambiar en marcha', ['Rascan todas', 'Rascan todas', 'Solo rasca la segunda', 'Rascan dos']], ['Mirar debajo de la caja', ['Seco', 'Un charco de aceite', 'Seco', 'Seco']], ['Mirar los limpiaparabrisas', ['Funcionan', 'Funcionan', 'Funcionan', 'Funcionan']]] },
  { say: 'En cada bache da un golpe que asusta.', F: ['Amortiguador reventado', 'Muelle partido', 'Tirante suelto', 'Tope de goma deshecho'], T: [['Empujar la carrocería', ['Sigue botando', 'Bota una vez', 'Bota una vez', 'Topa en seco abajo']], ['Medir la altura de cada lado', ['Iguales', 'Un lado más bajo', 'Iguales', 'Iguales']], ['Hacer palanca por debajo', ['Todo firme', 'Todo firme', 'Una barra baila', 'Todo firme']], ['Mirar la batería', ['Bien cargada', 'Bien cargada', 'Bien cargada', 'Bien cargada']]] },
  { say: 'El pedal del freno se hunde hasta el suelo.', F: ['Fuga en un latiguillo', 'Aire en el circuito', 'Bomba de freno gastada', 'Pastillas acabadas'], T: [['Bombear el pedal tres veces', ['Sigue hundido', 'Se pone duro', 'Baja poco a poco', 'Sigue hundido']], ['Mirar el líquido', ['Casi vacío', 'A su nivel', 'A su nivel', 'Algo bajo']], ['Mirar detrás de las ruedas', ['Una está mojada', 'Todo seco', 'Todo seco', 'Metal contra metal']], ['Probar la bocina', ['Suena', 'Suena', 'Suena', 'Suena']]] },
  { say: 'A fondo se corta, como si no tuviera ganas.', F: ['Filtro de gasolina sucio', 'Bobina que falla', 'Sensor de aire sucio', 'Depósito casi seco'], T: [['Medir la presión de gasolina', ['Cae al acelerar', 'Constante', 'Constante', 'Va y viene en las curvas']], ['Leer los fallos', ['Ninguno', 'Un cilindro no quema', 'Lectura de aire imposible', 'Ninguno']], ['Mirar la aguja del depósito', ['Medio lleno', 'Medio lleno', 'Medio lleno', 'En la reserva']], ['Mirar los amortiguadores', ['Secos', 'Secos', 'Secos', 'Secos']]] },
];
/** Buscar la avería: unas pocas pruebas, un reloj y una respuesta. */
export class Fault {
  constructor(job) { const r = seq(job.seed), c = FAULTS[Math.floor(r() * FAULTS.length)]; this.say = c.say; this.bad = Math.floor(r() * 4); this.F = mix(r).map(i => ({ i, name: c.F[i] })); this.T = mix(r).map(i => ({ name: c.T[i][0], out: c.T[i][1][this.bad], seen: false })); this.left = [3, 2, 2, 2][job.lv]; this.max = [75, 55, 35, 26][job.lv]; this.t = 0; this.pick = -1; this.done = false; }
  step(dt) { if (this.done) return; this.t = Math.min(this.max, this.t + dt); if (this.t >= this.max) this.done = true; }
  test(k) { const e = this.T[k]; if (this.done || !e || e.seen || !this.left) return null; e.seen = true; this.left--; return e.out; }
  guess(k) { if (this.done || !this.F[k]) return null; this.pick = k; this.done = true; return this.right; }
  get right() { return this.pick >= 0 && this.F[this.pick].i === this.bad; }
  get truth() { return this.F.find(e => e.i === this.bad).name; }
  get q() { return this.right ? 1 - .3 * clamp((this.t / this.max - .45) / .55) : .1; }
}
/** Soldar: el soplete avanza solo por una junta torcida y se lleva a los lados con el stick. `s(t)`: por dónde va la junta, de -1 a 1; `x`: dónde está el soplete. */
export class Weld {
  constructor(job) { const r = seq(job.seed), lv = job.lv; this.max = [15, 17, 19, 21][lv]; this.half = [.15, .125, .108, .1][lv]; const f = [.9, 1.15, 1.45, 1.75][lv]; this.W = [[.42, f, r() * 6.28], [.2, f * 1.9, r() * 6.28], [lv > 1 ? .1 : 0, f * 3.1, r() * 6.28]]; this.t = 0; this.ready = 1.2; this.x = 0; this.v = 0; this.hot = 0; this.sum = 0; this.path = []; this.done = false; }
  s(t) { return Math.min(1, Math.max(0, t) / 1.6) * this.W.reduce((n, [a, w, p]) => n + a * Math.sin(w * t + p), 0); }
  /** Lo bien que va ahora mismo: 1 dentro, ,4 por el borde y 0 fuera. */
  get on() { const d = Math.abs(this.x - this.s(this.t)); return d <= this.half ? 1 : d <= this.half * 1.9 ? .4 : 0; }
  step(dt, hand) { if (this.done) return; this.v += (clamp(hand?.steer || 0, -1, 1) * 1.9 - this.v) * Math.min(1, dt * 11); this.x = clamp(this.x + this.v * dt, -1, 1); if (this.ready > 0) { this.ready -= dt; return; } this.t += dt; this.sum += this.on * dt; if (!this.path.length || this.t - this.path.at(-1)[0] >= .07) this.path.push([this.t, this.x, this.on]); if (this.t >= this.max) this.done = true; }
  get part() { return this.t ? this.sum / this.t : 0; }
  get q() { return clamp((this.sum / this.max - .2) / .72); }
}
export const SCREWS = ['Gasolina', 'Aire', 'Chispa'];
/** Poner a punto: tres mandos de 0 a 10 y una aguja que dice lo fino que gira el motor. Desde «Normal», el aire cambia la gasolina que hace falta; cuanto más difícil, más tarda la aguja en contestar. */
export class Tune {
  constructor(job) { const r = seq(job.seed), lv = job.lv; this.lv = lv; this.max = [40, 35, 31, 28][lv]; this.mixes = [0, .3, .4, .5][lv]; this.lag = [9, 6, 3.2, 2.4][lv]; this.goal = SCREWS.map(() => 2 + Math.floor(r() * 7)); this.V = this.goal.map(g => { const far = 2 + Math.floor(r() * 3); return g + far > 10 || r() < .5 && g - far >= 0 ? g - far : g + far; }); this.V = this.V.map(v => clamp(v, 0, 10)); this.i = 0; this.t = 0; this.x = this.fine; this.ok = false; this.done = false; }
  /** Pasos que faltan en total, con la gasolina que pide el aire que hay puesto. */
  get off() { const [g, a, c] = this.V, [G, A, S] = this.goal; return Math.abs(g - G - (a - A) * this.mixes) + Math.abs(a - A) + Math.abs(c - S); }
  get fine() { return 1 / (1 + .16 * this.off); }
  step(dt) { if (this.done) return; this.t = Math.min(this.max, this.t + dt); this.x += (this.fine - this.x) * Math.min(1, dt * this.lag); if (this.t >= this.max) this.done = true; }
  pick(d) { this.i = (this.i + d + 3) % 3; }
  /** Un paso en el mando elegido. Devuelve false si ya no da más. */
  turn(d) { const v = this.V[this.i] + d; if (this.done || v < 0 || v > 10) return false; this.V[this.i] = v; return true; }
  sign() { if (this.done) return null; this.ok = this.done = true; return this.off < 2; }
  get q() { return ([1, .72, .5, .35][Math.round(this.off)] ?? .1) * (1 - .45 * clamp((this.t / this.max - .5) / .5)); }
}
/** Montar de memoria: tres motores. El manual enciende las cajas en orden y luego se repite; alguno, al revés. Volver a mirar el manual y equivocarse restan. */
export class Build {
  constructor(job) { const lv = job.lv; this.r = seq(job.seed); this.long = [[3, 4, 5], [4, 5, 5], [4, 5, 6], [5, 6, 7]][lv]; this.back = [[0, 0, 0], [0, 0, 1], [0, 1, 1], [1, 0, 1]][lv]; this.beat = [.8, .68, .58, .5][lv]; this.R = []; this.t = 0; this.done = false; this.begin(); }
  begin() { this.k = this.R.length; let last = -1; this.L = Array.from({ length: this.long[this.k] }, () => last = (last + 1 + Math.floor(this.r() * 3.5)) % 4); this.cur = { miss: 0, peek: 0, q: null }; this.R.push(this.cur); this.show(); }
  show() { this.phase = 'mirar'; this.at = 0; this.wait = -.9; this.left = 6 + this.L.length * 2; }
  /** Las cajas en el orden en que hay que cogerlas. */
  get way() { return this.back[this.k] ? [...this.L].reverse() : this.L; }
  /** La caja que enciende el manual, o -1. */
  get lit() { if (this.phase !== 'mirar' || this.wait < 0) return -1; const i = Math.floor(this.wait / this.beat); return this.wait % this.beat < this.beat * .72 ? this.L[i] ?? -1 : -1; }
  get want() { return this.phase === 'montar' ? this.way[this.at] : -1; }
  step(dt) { if (this.done) return; this.t += dt; if (this.phase === 'mirar') { this.wait += dt; if (this.wait >= this.beat * this.L.length) this.phase = 'montar'; } else if (this.phase === 'montar') { if ((this.left -= dt) <= 0) this.close(0); } else if ((this.wait -= dt) <= 0) { if (this.R.length < 3) this.begin(); else this.done = true; } }
  close(q) { this.cur.q = q; this.phase = 'listo'; this.wait = 1; }
  /** `d`: una dirección, o 'ok' para volver a mirar el manual. */
  press(d) { if (this.done || this.phase !== 'montar') return null; if (d === 'ok') { this.cur.peek++; this.show(); return true; } const i = DIRS.indexOf(d); if (i < 0) return null; if (i !== this.want) { if (++this.cur.miss > 2) this.close(0); return false; } if (++this.at >= this.L.length) this.close(clamp(1 - .25 * this.cur.miss - .25 * this.cur.peek)); return true; }
  get q() { return this.R.reduce((n, e) => n + (e.q || 0), 0) / 3; }
}
export const play = job => new ({ par: Torque, rueda: Wheels, averia: Fault, soldar: Weld, reglar: Tune, montar: Build, mostrador: Desk, cables: Wires, pintar: Paint, grua: Crane, bollos: Dent })[job.k](job);
