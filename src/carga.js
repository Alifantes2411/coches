// Pantallas de carga: al abrir el juego y al cambiar de circuito. El trazado se dibuja a medida que avanza la carga.
import { weatherIcon } from './iconos.js';
import { FACTS } from './sabias.js';
const $ = s => document.querySelector(s);
const TIPS = [
  'Pegado a la trasera de otro coche vas a rebufo: el viento se calla y corres más en recta. Si se aparta, el hueco tarda un momento en cerrarse.',
  'La línea de ayuda va en verde donde puedes acelerar, en naranja donde toca levantar y en rojo donde hay que frenar.',
  'Los cuatro rectángulos junto al cuentavueltas son tus neumáticos: azul, fríos; verde, en su punto; rojo, pasados.',
  'Frena en línea recta y suelta antes de girar: a un neumático que frena a fondo le queda poco agarre para la curva.',
  'Hay cuatro cámaras: cercana, lejana, capó e interior. Se cambian con triángulo o con la C.',
  'Si la cámara o la vibración te molestan, en Opciones, Tacto al volante, hay tres perfiles y cada ajuste por separado.',
  'Fuera del modo carrera, los rivales se igualan a tu coche: si le montas piezas, ellos también.',
  'En el modo carrera cuenta la potencia: cualquier coche vale para una categoría si no pasa de sus CV, y en Élite no hay límite.',
  'Cada circuito tiene su récord. Está en el marcador, debajo de tu mejor vuelta.',
  'En el modo carrera el coche se gasta: cambia el aceite y los frenos a tiempo, en el taller, y no te dejará tirado.',
  'En la ciudad no hay escapatoria: los bloques de hormigón están a un metro del asfalto. Frena antes de lo que te pida el cuerpo.',
];
const RALLY = ['En tierra, un toque de freno de mano ayuda a cruzar el coche en las horquillas.', 'Los neumáticos de rally agarran en tierra y barro, pero en asfalto seco deslizan y se recalientan.', 'En los charcos el coche pierde apoyo: crúzalos recto y sin frenar.'];
const CUP = ['Los daños pasan de una carrera a otra. Entre carreras eliges en el taller qué reparar.'], SUELTO = ['Sales el último y puntúan los ocho primeros: 10, 8, 6, 5, 4, 3, 2 y 1.'], CARRERA = ['La parrilla sale de la clasificación. Si no la corres, cuentan tu coche y tu ritmo.', 'Banderas, sanciones y coche de seguridad: las normas son las mismas para ti y para los rivales.'];
let last = -1; const pick = L => { let i; do i = Math.random() * L.length | 0; while (L.length > 1 && L[i] === last); return last = L[i]; };
let path = null, dot = null;
// los consejos van pasando mientras dura la carga
let lista = [], reloj = 0; const pon = html => { const e = $('#l-tip'); e.classList.remove('entra'); void e.offsetWidth; e.innerHTML = html; e.classList.add('entra'); };
function consejos(L) { lista = L; pon(pick(lista)); clearInterval(reloj); reloj = setInterval(() => { if ($('#load').classList.contains('off')) return clearInterval(reloj); pon(pick(lista)); }, 6500); }
/** Mapa del circuito que se está cargando. */
function draw(o) {
  const [x, y, w, h] = o.box.split(' ').map(Number), k = Math.max(w, h) / 100, m = $('#l-map'); m.setAttribute('viewBox', `${x} ${y} ${w} ${h}`); m.setAttribute('preserveAspectRatio', 'xMaxYMin meet');
  m.innerHTML = `<path stroke-width="${2.6 * k}" d="${o.d}"/><path class="hecho" pathLength="100" stroke-width="${2.6 * k}" d="${o.d}"/><circle r="${2.9 * k}" stroke-width="${1.1 * k}"/>`; path = m.querySelector('.hecho'); dot = m.querySelector('circle');
}
/** Al abrir el juego. */
export function first(o) { draw(o); consejos(TIPS); progress(3); }
/** Antes de una carrera: circuito, clima, coche y, si toca, por dónde va el torneo. */
export function card({ id, track, km, laps, dirt, weather, weatherId, outline, car, tyre, cup, rally, record, carrera }) {
  $('#l-foto').className = 'foto'; void $('#l-foto').offsetWidth; $('#l-foto').className = 'foto f-' + id; draw(outline); $('#l-sub').textContent = cup || 'Carrera suelta'; $('#l-tit').className = ''; $('#l-tit').textContent = track.name; $('#l-desc').textContent = `${track.description}.`;
  const cell = (n, v) => `<div><small>${n}</small>${v}</div>`; $('#l-dat').innerHTML = cell('Longitud', `${km.toFixed(1).replace('.', ',')} km`) + cell('Vueltas', laps > 0 ? laps : laps ? 'Hasta que quede uno' : 'Las que quieras') + (dirt ? cell('Tierra', Math.round(dirt * 100) + ' %') : '') + '<hr>' + cell('Clima', weatherIcon(weatherId) + weather.name) + cell('Tu coche', car) + cell('Neumáticos', tyre) + (record ? '<hr>' + cell('Récord del circuito', record) : '');
  consejos(FACTS[id] ? FACTS[id].map(([t, x]) => `<b>${t}</b>${x}`) : cup ? [...(rally ? RALLY : CUP), ...CUP, ...(carrera ? CARRERA : SUELTO), ...TIPS] : rally ? [...RALLY, ...RALLY, ...TIPS] : TIPS); $('#bar i').style.transition = 'none'; progress(0); void $('#bar').offsetWidth; $('#bar i').style.transition = '';
}
export function progress(p, text) {
  $('#bar i').style.transform = `translateX(${p - 100}%)`; $('#l-pct').textContent = `${Math.round(p)} %`; if (text) $('#loadtxt').textContent = text;
  if (path) { path.style.strokeDashoffset = 100 - p; const q = path.getPointAtLength(path.getTotalLength() * p / 100); dot.setAttribute('cx', q.x); dot.setAttribute('cy', q.y); }
}
