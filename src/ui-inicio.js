// Portada, torneos, galería de circuitos y opciones por apartados: los mismos mosaicos con fotos del modo carrera.
import { LINE_MODES } from './line.js';
import { LEVELS } from './race.js';
import { NATIONS, flag, nationName } from './drivers.js';
import { DRIVES, DRIVE_NOTE, driveName } from './conduccion.js';
import { stockLook } from './aspecto.js';
import * as CR from './carrera.js';
import { COUNTRIES, URBAN, landOf } from './paises.js';
import { CUPS, KINDS, cupOf } from './torneos.js';
const $ = s => document.querySelector(s), eur = v => String(v).replace(/\B(?=(\d{3})+$)/g, '.') + ' €', many = (n, a, b) => `${n} ${n === 1 ? a : b}`, turn = (K, now, d) => K[(K.indexOf(now) + d + K.length) % K.length], tile = (area, q) => ({ kind: 'baldosa', area, ...q }), low = s => s.toLowerCase();
// ---------- circuitos por zonas, para elegirlos con foto ----------
const ZONES = [['sur', 'Sur de Europa', ['ES', 'PT', 'IT', 'GR', 'TR', 'FR']], ['norte', 'Norte de Europa', ['GB', 'BE', 'DE', 'AT', 'FI']], ['africa', 'África', ['MA', 'KE', 'ZA']], ['asia', 'Asia y Oceanía', ['AE', 'TH', 'JP', 'AU']], ['america', 'América', ['CA', 'US', 'MX', 'BR', 'AR', 'CL']], ['ciudades', 'Ciudades', []]];
const tracksIn = z => z === 'ciudades' ? URBAN.map(u => [landOf(u.id), u.id]) : COUNTRIES.filter(c => ZONES.find(q => q[0] === z)[2].includes(c.id)).flatMap(c => c.tracks.map(t => [c, t[0]])), zoneNow = id => (ZONES.find(z => tracksIn(z[0]).some(t => t[1] === id)) || ZONES[0])[0];
const ROAD = new Set(['riglos', ...COUNTRIES.flatMap(c => c.tracks.filter(t => t[4] === 'r').map(t => t[0]))]);
/** Medalla del mejor puesto en un torneo. */
const medal = n => n ? `<span class="medalla m${Math.min(n, 4)}">${n}.º</span>` : '';
export function startPages(ui, link, go, K) {
  const o = ui.o, cfg = o.cfg, C = cfg.career, U = ui.up, P = {}, on = ui.page, wins = cfg.medals || {}, num = (v, d) => v.toFixed(d).replace('.', ','), mine = big => ({ shot: { model: cfg.model, car: { ...stockLook(), ...cfg.looks[cfg.model] }, color: cfg.colors[cfg.model], slot: 'cartel', big } });
  if (on === 'home') {
    const won = Object.values(wins).filter(n => n === 1).length, cup = cupOf(ui.cupId || cfg.lastCup);
    P.home = { title: 'Coches', hub: true, fotos: true, clase: 'portada', areas: ['carr carr carr carr carr carr carr carr carr carr tor tor tor tor tor tor tor race race race race race race race', 'carr carr carr carr carr carr carr carr carr carr tor tor tor tor tor tor tor race race race race race race race', window.escritorio ? 'gar gar gar gar gar gar gar gar gar gar rally rally rally rally rally rally rally opt opt opt opt sal sal sal' : 'gar gar gar gar gar gar gar gar gar gar rally rally rally rally rally rally rally opt opt opt opt opt opt opt'],
      facts: [[`${o.IDS.length}`, 'coches'], [`${COUNTRIES.length * 3 + URBAN.length}`, 'circuitos'], [`${CUPS.length}`, 'torneos'], ...(won ? [[`${won}`, won === 1 ? 'torneo ganado' : 'torneos ganados']] : []), ['', `conducción ${low(driveName(cfg.drive))}`]], rows: [
        tile('carr', { P: { track: C.world && C.pilot ? CR.nextEvent(C).rounds[0].track : 'costa' }, icon: 'casco', big: true, tag: 'Modo carrera', name: C.pilot ? `${C.pilot.first} ${C.pilot.last}` : 'Empieza tu historia', text: C.pilot ? `${CR.weekText(C.week).replace(/^./, c => c.toUpperCase())}, temporada ${C.season}. ${eur(C.money)} en la cuenta y categoría ${CR.catOf(C.cat).name}.` : 'Ficha a tu piloto, compra el primer coche y sube de categoría.', cta: C.pilot ? 'Continuar' : 'Crear piloto', act: () => { o.career.enter(true); ui.show('menu', C.pilot ? 'c-hub' : 'c-piloto'); } }),
        tile('tor', { P: { tracks: cup.rounds.slice(0, 3).map(r => r.track) }, icon: 'copa', tag: 'Torneos', name: 'Elige tu torneo', text: `${CUPS.length} torneos: por país, especiales, de tierra y de ciudad.`, cta: 'Ver todos', act: () => ui.open('torneos') }),
        tile('race', { P: { track: cfg.track }, icon: 'meta', tag: 'Carrera suelta', name: 'Una carrera y ya', text: 'Elige circuito, tiempo y dificultad.', cta: 'Elegir circuito', act: () => { ui.zone = null; ui.open('pistas'); } }),
        tile('gar', { P: mine(true), icon: 'rueda', tag: 'Garaje', name: o.MODELS[cfg.model].name, text: 'Cambia de coche, de piezas y de aspecto.', act: () => ui.open('garage') }),
        tile('rally', { P: { track: 'laponia' }, icon: 'monte', tag: 'Rally', name: 'Tierra, barro y nieve', text: 'Tramos de tierra con su propio tiempo.', act: () => { ui.cupKind = 'tierra'; ui.seat.torneos = null; ui.open('torneos'); } }),
        tile('opt', { icon: 'ajustes', tag: 'Opciones', name: 'Ajustes', text: 'Juego, imagen, sonido y mando.', act: () => ui.open('options') }),
        ...(window.escritorio ? [tile('sal', { icon: 'salir', tag: 'Salir', name: 'Salir', text: 'Cierra el juego.', red: true, act: () => window.escritorio.salir() })] : [])] }; // el programa instalado va a pantalla completa y necesita una salida
  }
  if (on === 'torneos') {
    const now = ui.cupKind ||= cupOf(ui.cupId || cfg.lastCup).kind, L = CUPS.filter(c => c.kind === now);
    P.torneos = { title: 'Torneos', back: 'home', hub: true, clase: 'galeria', cols: L.length > 12 ? 6 : L.length > 6 ? 4 : 3, tab: now, tabs: KINDS.map(([k, n]) => [k, n, CUPS.filter(c => c.kind === k).length]), pick: k => { ui.cupKind = k; ui.seat.torneos = null; ui.draw(); }, start: Math.max(0, L.findIndex(c => c.id === (ui.cupId || cfg.lastCup))),
      rows: L.map(c => tile('', { P: { tracks: c.rounds.slice(0, 3).map(r => r.track) }, tag: (c.flag ? flag(c.flag) : '') + many(c.rounds.length, 'carrera', 'carreras'), badge: medal(wins[c.id]), name: c.name, text: L.length > 12 ? c.rounds.map(r => o.track(r.track).name).join(', ') : c.note, act: () => { ui.cupId = c.id; ui.open('trophy'); } })) };
  }
  const cup = on === 'rally' ? cupOf('rally') : cupOf(ui.cupId), dirt = cup.kind === 'tierra', best = wins[cup.id];
  const cupPage = { title: cup.kind === 'pais' ? `Torneo ${COUNTRIES.find(c => 'p-' + low(c.id) === cup.id).of}` : cup.name, flag: cup.flag ? flag(cup.flag) : '', back: 'torneos', medio: true, rows: [{ kind: 'html', html: () => `<p class="note">${cup.note}${best ? ` Tu mejor puesto: <b>${best}.º</b>.` : ''}</p>${ui.roundList(cup.rounds)}` }, ...K.mine, dirt ? K.mud : K.tyre, K.level, { kind: 'html', html: () => `<p class="note">Sales el último. Puntos: ${o.POINTS.join(', ')}. Los daños pasan de una carrera a otra y tienes ${eur(3000)} para reparar en todo el torneo.</p>` }, go(dirt ? 'Empezar rally' : 'Empezar torneo', () => o.startTrophy(cup.id))] };
  if (on === 'trophy' || on === 'rally') P[on] = cupPage;
  if (on === 'pistas') {
    const now = ui.zone ||= zoneNow(cfg.track), L = tracksIn(now);
    P.pistas = { title: 'Elige circuito', back: 'home', hub: true, clase: 'galeria', cols: L.length > 12 ? 6 : L.length > 9 ? 4 : 3, tab: now, tabs: ZONES.map(([k, n]) => [k, n, tracksIn(k).length]), pick: k => { ui.zone = k; ui.seat.pistas = null; ui.draw(); }, start: Math.max(0, L.findIndex(t => t[1] === cfg.track)),
      rows: L.map(([c, t]) => tile('', { P: { track: t }, tag: flag(c.flag) + c.name, name: o.track(t).name, text: `${num(o.length(t) / 1000, 1)} km, ${now === 'ciudades' ? 'por las calles' : o.track(t).rally ? 'tramo de tierra' : ROAD.has(t) ? 'carretera cerrada' : 'circuito'}`, plan: t, act: () => { o.setTrack(t); ui.open('race'); } })) };
  }
  // ---------- opciones: un apartado por asunto ----------
  if (on === 'options') P.options = { title: 'Opciones', back: 'home', hub: true, clase: 'ajustes', cols: U ? 4 : 3, facts: [['', 'Cada cosa en su apartado. Los cambios se guardan solos.']], rows: [
    tile('', { icon: 'volante', tag: 'Juego', name: 'Juego', text: `Conducción ${low(driveName(cfg.drive))}, dificultad ${low(LEVELS.find(l => l[0] === cfg.level)[1])}, ayudas y marcas de los coches`, act: () => ui.open('o-juego') }),
    tile('', { icon: 'imagen', tag: 'Imagen', name: 'Imagen', text: `Calidad ${low(o.GFX.find(m => m[0] === cfg.gfx)[1])}, cámara y efectos de la pista`, act: () => ui.open('o-imagen') }),
    tile('', { icon: 'sonido', tag: 'Sonido', name: 'Sonido', text: 'Motor, turbo, neumáticos, golpes y viento', act: () => ui.feel('sonido', 'options') }),
    tile('', { icon: 'mando', tag: 'Mando y teclas', name: 'Mando y teclas', text: 'Qué hace cada botón, vibración y gatillos del mando de PS5', act: () => ui.open('o-mando') }),
    tile('', { icon: 'linea', tag: 'Tacto al volante', name: 'Tacto al volante', text: `Perfil ${low(o.tuning.name)}: ajuste fino de todo lo que se nota al conducir`, act: () => ui.open('feel') }),
    ...(U ? [tile('', { icon: 'bajar', tag: 'Actualizar', name: 'Actualizar el juego', text: `<span id="upst" aria-live="polite">${U.text}</span>`, act: () => ui.update() })] : []), tile('', { icon: 'copa', tag: 'Créditos', name: 'Créditos', text: 'De dónde salen los mapas, los modelos y las fotos', act: () => ui.open('o-creditos') })] };
  if (on === 'o-juego') P[on] = { title: 'Juego', back: 'options', rows: [
    { label: 'Conducción', kind: 'pick', text: () => driveName(cfg.drive), extra: () => `<p class="note">${DRIVE_NOTE[cfg.drive]}${C.pilot ? ` Tu modo carrera es de conducción ${low(driveName(C.drive))} y no cambia.` : ''}</p>`, move: d => o.setDrive(turn(DRIVES.map(m => m[0]), cfg.drive, d)) },
    K.level, { label: 'Línea de ayuda en la pista', kind: 'pick', text: () => LINE_MODES.find(m => m[0] === cfg.line)[1], extra: () => '<div class="key"><i style="--c1:#1fe04f"></i>Acelera <i style="--c1:#ffb40a"></i>Levanta <i style="--c1:#ff2412"></i>Frena</div>', move: d => o.setLine(turn(LINE_MODES.map(m => m[0]), cfg.line, d)) },
    { label: 'Marcas reales', kind: 'pick', text: () => cfg.real ? 'Sí' : 'No', extra: () => `<p class="note">${cfg.real ? 'Salen los diez coches de marcas que existen.' : `Salen ${o.IDS.length} coches de ${o.brandsNow().length} marcas inventadas.`}${CR.garage(C).length ? ' Los que ya has comprado en el modo carrera siguen siendo tuyos.' : ''}</p>`, move: () => o.setReal(!cfg.real) },
    { label: 'Tu bandera', kind: 'pick', text: () => flag(cfg.flag) + ' ' + nationName(cfg.flag), extra: () => '<p class="note">La que sale junto a tu nombre fuera del modo carrera.</p>', move: d => o.setFlag(turn(NATIONS, cfg.flag, d)) }] };
  if (on === 'o-imagen') P[on] = { title: 'Imagen', back: 'options', rows: [
    { label: 'Calidad de imagen', kind: 'pick', text: () => o.GFX.find(m => m[0] === cfg.gfx)[1], extra: () => `<p class="note">${{ auto: 'Empieza en Ultra y baja sola si tu equipo no llega a mantener la fluidez.', ultra: 'Todo activado, con reflejos en vivo sobre tu coche.', alto: 'Sin reflejos en vivo y con menos resolución interna.', medio: 'Sin oclusión, desenfoque ni rayos de sol, y con menos paisaje. Para equipos modestos.' }[cfg.gfx]}</p>`, move: d => o.setGfx(turn(o.GFX.map(m => m[0]), cfg.gfx, d)) },
    { kind: 'link', text: 'Cámara', sub: 'Altura, inercia, inclinación, velocidad y vibraciones', act: () => ui.feel('camara', 'o-imagen') }, { kind: 'link', text: 'Efectos en la pista', sub: 'Humo, polvo, chispas, marcas y frenos', act: () => ui.feel('efectos', 'o-imagen') }] };
  if (on === 'o-mando') P[on] = { title: 'Mando y teclas', back: 'options', rows: [
    { kind: 'link', text: 'Gatillos del mando de PS5', sub: o.ps5.status, act: () => o.ps5.ask().then(() => { if (ui.page === 'o-mando') ui.draw(); }) }, { kind: 'link', text: 'Vibración', sub: 'Fuerza de la vibración, dureza de los gatillos y balanceo', act: () => ui.feel('mando', 'o-mando') }, { kind: 'html', html: () => $('#keys table').outerHTML }] };
  if (on === 'o-creditos') P[on] = { title: 'Créditos', back: 'options', medio: true, rows: [{ kind: 'html', html: () => `<div class="creditos">${[['Mapas', $('#keys .note').textContent], ['Paisajes, plantas, rocas y objetos', 'Poly Haven, licencia CC0.'], ['Suelos, muros y tejados', 'ambientCG y Poly Haven, licencia CC0.'], ['Coches y piezas', 'Las marcas inventadas y sus coches son propios. Los modelos de terceros, con su autor y su licencia, están en la página del proyecto.'], ['Letras', 'Barlow, de Jeremy Tribby, licencia OFL.'], ['Marcas y edificios', 'Los rótulos, los equipos y los pilotos son inventados.']].map(([t, x]) => `<p class="note"><b>${t}</b><br>${x}</p>`).join('')}</div>` }, go('Volver', () => ui.open('options'))] };
  return P;
}
