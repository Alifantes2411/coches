// Ajustes de las sensaciones al volante: el equivalente al Inspector de un motor comercial.
// Cada parámetro declara su rango, su paso y lo que vale en los tres perfiles. 1 = intensidad de referencia.
// Los módulos reciben `tuning.v` (un objeto plano que nunca cambia de identidad) y lo leen cada fotograma: se puede ajustar en marcha.

export const PROFILES = [['realista', 'Suave'], ['simcade', 'Equilibrado'], ['arcade', 'Intenso']];
export const CUSTOM = 'propio';
/** Solo salen en la conducción arcade: cómo gira y cómo derrapa el coche. */
export const ARC_GROUP = 'derrape';
export const GROUPS = [[ARC_GROUP, 'Giro y derrapes'], ['camara', 'Cámara'], ['sonido', 'Sonido'], ['efectos', 'Efectos visuales'], ['mando', 'Mando y carrocería']];

const param = (group, label, min, max, step, realista, simcade, arcade, unit = '%') => ({ group, label, min, max, step, realista, simcade, arcade, unit });
export const PARAMS = {
  // giro y derrapes: solo en la conducción arcade. Agarre, motor y frenos no están aquí: son iguales para todos (conduccion.js)
  arcSteer: param('derrape', 'Rapidez del volante', .6, 1.6, .05, .85, 1.1, 1.2),
  arcAngle: param('derrape', 'Ángulo de los derrapes', 14, 50, 2, 24, 34, 40, '°'),
  arcEase: param('derrape', 'Facilidad para derrapar frenando', 0, 2, .1, .5, 1, 1.3), // a 0, solo con el freno de mano
  arcRecover: param('derrape', 'Rapidez al enderezarse', .4, 2, .1, 1.2, 1, 1),
  // cámara
  camHeight: param('camara', 'Altura de la cámara', .6, 1.8, .1, 1, 1, 1), // de las dos vistas traseras: más alta, más carretera
  camInertia: param('camara', 'Inercia al acelerar', 0, 2.5, .1, .6, 1, 1.6),
  camBrake: param('camara', 'Acercamiento al frenar', 0, 4, .25, 0, 1, 1.5), // 1 = diez centímetros en una frenada a fondo; 4 ya tapa la curva
  camRoll: param('camara', 'Inclinación y balanceo en curva', 0, 2.5, .1, .5, 1, 1.6),
  camLag: param('camara', 'Retraso al girar', .3, 2, .1, .8, 1, 1.3),
  camDamping: param('camara', 'Amortiguación del muelle', .3, 1.2, .05, .95, .75, .55), // 1 = vuelve sin rebote
  fovGain: param('camara', 'Campo de visión con la velocidad', 0, 2, .1, .6, 1, 1.5),
  fovStart: param('camara', 'Velocidad a la que empieza a abrirse', 0, 160, 10, 90, 60, 40, 'km/h'),
  fovKick: param('camara', 'Golpe de visión al cambiar o soplar el turbo', 0, 2, .1, .4, 1, 1.8),
  shakeEngine: param('camara', 'Vibración del motor', 0, 2, .1, .5, 1, 1.4),
  shakeRoad: param('camara', 'Sacudidas de pianos, baches y tierra', 0, 2, .1, .7, 1, 1.5),
  shakeLimit: param('camara', 'Temblor al límite de agarre', 0, 2, .1, .7, 1, 1.3),
  // sonido
  volEngine: param('sonido', 'Motor', 0, 1.5, .1, 1, 1, 1.1),
  volPops: param('sonido', 'Petardeo del escape', 0, 2, .1, .6, 1, 1.6),
  volTurbo: param('sonido', 'Turbo y silbido de la caja', 0, 2, .1, .7, 1, 1.5),
  volTyres: param('sonido', 'Neumáticos', 0, 2, .1, .9, 1, 1.2),
  volImpact: param('sonido', 'Gravilla y golpes de suspensión', 0, 2, .1, .9, 1, 1.2),
  volWind: param('sonido', 'Viento y rodadura', 0, 2, .1, 1, 1, 1.3),
  // efectos
  smoke: param('efectos', 'Humo de los neumáticos', 0, 2.5, .1, .7, 1, 1.7),
  dust: param('efectos', 'Polvo y tierra', 0, 2.5, .1, .8, 1, 1.5),
  sparks: param('efectos', 'Chispas de los bajos', 0, 2.5, .1, .6, 1, 1.8),
  skid: param('efectos', 'Marcas de goma', 0, 2, .1, .8, 1, 1.3),
  brakeGlow: param('efectos', 'Discos al rojo', 0, 2.5, .1, .8, 1, 1.5),
  flames: param('efectos', 'Fogonazos del escape', 0, 2, .1, .6, 1, 1.7),
  edgeBlur: param('efectos', 'Desenfoque en los bordes', 0, 2, .1, .5, 1, 1.6),
  lensDrops: param('efectos', 'Gotas de lluvia en la cámara', 0, 2, .1, .7, 1, 1.2),
  aberration: param('efectos', 'Aberración cromática', 0, 2, .1, .4, 1, 1.6),
  // mando y carrocería
  hapticLow: param('mando', 'Motor grave del mando', 0, 1.5, .1, .8, 1, 1.2),
  hapticHigh: param('mando', 'Motor agudo del mando', 0, 1.5, .1, .8, 1, 1.2),
  vibKerb: param('mando', 'Vibración de los bordillos', 0, 1.5, .1, .8, 1, 1.2),
  vibGravel: param('mando', 'Vibración de la grava, la hierba y la tierra', 0, 1.5, .1, .8, 1, 1.2),
  vibLock: param('mando', 'Vibración al bloquear ruedas', 0, 1.5, .1, 1, 1, 1.2),
  vibHit: param('mando', 'Vibración de los golpes', 0, 1.5, .1, .8, 1, 1.2),
  triggerBrake: param('mando', 'Dureza del gatillo de freno (PS5)', 0, 1.5, .1, 1.1, 1, .8),
  triggerGas: param('mando', 'Dureza del gatillo de gas (PS5)', 0, 1.5, .1, 1, 1, .7),
  triggerVib: param('mando', 'Vibración de los gatillos (PS5)', 0, 1.5, .1, .8, 1, 1.2),
  bodyPitch: param('mando', 'Cabeceo de la carrocería', 0, 3, .1, .5, 1, 1.8),
  bodyRoll: param('mando', 'Balanceo de la carrocería', 0, 3, .1, .5, 1, 1.8),
  exhaustShake: param('mando', 'Vibración del escape', 0, 2, .1, .8, 1, 1.5),
};
const KEYS = Object.keys(PARAMS), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), tidy = v => Math.round(v * 1000) / 1000;

export class Tuning {
  /** `saved`: lo que devolvió `save()`; puede venir de otra versión o estar estropeado. */
  constructor(saved, drive = 'real') { this.v = {}; this.use(drive, saved); }
  /** Pasa a los ajustes de otra conducción: cada una guarda los suyos. */
  use(drive, saved) {
    this.drive = drive; this.keys = KEYS.filter(k => drive === 'arcade' || PARAMS[k].group !== ARC_GROUP); this.apply(PROFILES.some(p => p[0] === saved?.profile) ? saved.profile : 'simcade'); if (saved?.profile !== CUSTOM) return;
    for (const k of this.keys) { const x = saved.values?.[k]; if (Number.isFinite(x)) this.v[k] = clamp(x, PARAMS[k].min, PARAMS[k].max); } this.settle();
  }
  apply(profile) { this.profile = profile; for (const k of KEYS) this.v[k] = PARAMS[k][this.keys.includes(k) ? profile : 'simcade']; }
  set(k, value) { this.v[k] = tidy(clamp(value, PARAMS[k].min, PARAMS[k].max)); this.settle(); }
  /** Un paso arriba o abajo dentro del rango. */
  turn(k, d) { this.set(k, this.v[k] + d * PARAMS[k].step); }
  /** Siguiente perfil; desde uno propio, vuelve a empezar por el primero. */
  cycle(d = 1) { const i = PROFILES.findIndex(p => p[0] === this.profile); this.apply(PROFILES[i < 0 ? (d > 0 ? 0 : PROFILES.length - 1) : (i + d + PROFILES.length) % PROFILES.length][0]); }
  /** El perfil que coincide con los valores actuales, o «propio». */
  settle() { this.profile = PROFILES.find(([id]) => this.keys.every(k => Math.abs(this.v[k] - PARAMS[k][id]) < 1e-6))?.[0] ?? CUSTOM; }
  get groups() { return GROUPS.filter(g => g[0] !== ARC_GROUP || this.drive === 'arcade'); }
  get name() { return PROFILES.find(p => p[0] === this.profile)?.[1] ?? 'A tu gusto'; }
  text(k) { const p = PARAMS[k]; return p.unit === '%' ? Math.round(this.v[k] * 100) + ' %' : p.unit === '°' ? this.v[k] + '°' : this.v[k] + ' ' + p.unit; }
  save() { return this.profile === CUSTOM ? { profile: CUSTOM, values: Object.fromEntries(this.keys.map(k => [k, this.v[k]])) } : { profile: this.profile }; }
}
