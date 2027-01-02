// El taller por dentro: cómo se pinta cada oficio y qué hace cada botón (con mando, teclado o ratón). Los juegos están en oficio.js y la pantalla que los rodea, en ui-faena.js.
import * as CR from './carrera.js';
import { DIRS, OPENS, SCREWS, TRADES, TWISTS, LEVELS, play, verdict } from './oficio.js';
import { STAGE as MORE } from './ui-pruebas.js';
import { STAGE_BOLLOS } from './ui-bollos.js';
import { ARROW, arc, at, clock, coma, eur, faena, pol, put } from './ui-faena.js';
const NUTS = [[150, 88], [212, 150], [150, 212], [88, 150]], NAMES = ['Arriba', 'Derecha', 'Abajo', 'Izquierda'], dirOf = ev => ev.rep ? '' : DIRS.find(d => ev[d]) || '';
/** Las cuatro cajas de «Montar de memoria»: nombre y dibujo de 40×40. */
const PARTS = [['Pistón', 'M10 6h20v14H10zM10 10h20M10 14h20M17 20l-3 14h12l-3-14'], ['Junta', 'M4 12h32v16H4zM13 15a5 5 0 1 0 .1 0zM27 15a5 5 0 1 0 .1 0z'], ['Muelle', 'M11 6h18L11 12h18L11 18h18L11 24h18L11 30h18v4H11'], ['Tornillo', 'M11 5h18v8H11zM16 13h8v18l-4 5-4-5zM16 18l8 3M16 23l8 3']], BOX = [[150, 52], [248, 150], [150, 248], [52, 150]];
/** Pantalla de cada oficio: `html`, lo que se pinta una vez, y `paint`, lo que cambia. */
const STAGE = {
  par: {
    html: G => `<div class="mesa par"><button class="lona" aria-label="Apretar"><svg viewBox="0 0 300 300"><path class="aro" d="${arc(118, 0, 1)}"/><path class="zona"/><path class="fino"/>${Array.from({ length: 11 }, (_, i) => `<path class="raya" d="M${pol(i % 5 ? 101 : 95, at(i / 10))}L${pol(107, at(i / 10))}"/>`).join('')}<g class="aguja"><path d="M147 150 150 40 153 150z"/><circle cx="150" cy="150" r="13"/></g><text x="150" y="218"></text></svg></button><ol class="tuercas">${G.L.map((_, i) => `<li>${i + 1}</li>`).join('')}</ol></div>`,
    paint(G, e) {
      const k = Math.min(G.n - 1, G.wait > 0 && G.i && G.L[G.i - 1].got !== null ? G.i - 1 : G.i), q = G.L[k], z = [q.goal - G.half, q.goal + G.half]; if (e.dataset.k !== `${k} ${q.goal}`) { e.dataset.k = `${k} ${q.goal}`; e.querySelector('.zona').setAttribute('d', arc(118, z[0], z[1])); e.querySelector('.fino').setAttribute('d', arc(118, q.goal - G.half * .35, q.goal + G.half * .35)); }
      e.querySelector('.aguja').style.transform = `rotate(${at(G.x)}rad)`; e.querySelector('text').textContent = q.got === null ? `Tuerca ${k + 1} de ${G.n}` : q.q >= 1 ? '¡Clavada!' : q.q > .7 ? 'Bien apretada' : q.got >= 1 ? 'Te has pasado de rosca' : q.got < q.goal ? 'Se queda floja' : 'Demasiado apretada'; e.classList.toggle('bien', q.got !== null && q.q > .7); e.classList.toggle('mal', q.got !== null && q.q <= .7);
      e.querySelectorAll('li').forEach((li, i) => { const t = G.L[i]; li.className = t.got === null ? i === k ? 'ya' : '' : t.q >= 1 ? 'oro' : t.q > .7 ? 'bien' : 'mal'; });
    },
    keys: ok => [[ok, 'Parar la aguja']], ev: (G, ev) => ev.ok ? (q => q === null ? undefined : q > .7)(G.press()) : undefined, wire(G, e, hit) { e.querySelector('.lona').onpointerdown = () => hit({ ok: true }); },
  },
  rueda: {
    html: () => `<div class="mesa rueda"><svg viewBox="0 0 300 300"><circle class="goma" cx="150" cy="150" r="140"/><circle class="llanta" cx="150" cy="150" r="103"/><circle class="buje" cx="150" cy="150" r="24"/>${[0, 1, 2, 3].map(i => `<path class="radio" d="M150 150 ${pol(99, i * Math.PI / 2 + Math.PI / 4)}"/>`).join('')}${NUTS.map(([x, y], i) => `<g class="tuerca" data-i="${i}" transform="translate(${x} ${y})" role="button" aria-label="${NAMES[i]}"><circle r="25"/><path d="M0-15 13-7.5 13 7.5 0 15-13 7.5-13-7.5z"/><path class="hacia" d="M0-7 6 2H2v6h-4V2h-4z" transform="rotate(${i * 90})"/></g>`).join('')}</svg><div class="orden"><b></b><p></p><button class="poner">Cambiar la rueda</button><div class="reloj"><i></i></div><strong></strong></div></div>`,
    paint(G, e) {
      const w = G.lit, ph = G.phase; e.querySelectorAll('.tuerca').forEach((g, i) => { g.classList.toggle('luz', i === w && G.ready <= 0 && !G.done); g.classList.toggle('fuera', G.off[i]); }); e.querySelector('svg').classList.toggle('quita', ph === 'rueda'); e.querySelector('.poner').classList.toggle('off', ph !== 'rueda' || G.done);
      const t = G.ready > 0 ? 'Preparado' : { aflojar: 'Afloja la que se enciende', rueda: 'Cambia la rueda', apretar: G.k % 2 ? 'Ahora, la de enfrente' : 'Aprieta la que se enciende' }[ph], b = e.querySelector('.orden b'); if (b.textContent !== t) b.textContent = t; e.querySelector('.orden p').textContent = `Rueda ${Math.min(G.wheels, G.w + 1)} de ${G.wheels}${G.miss ? `. ${G.miss} ${G.miss === 1 ? 'error' : 'errores'}, +${(G.miss * 1.2).toFixed(1).replace('.', ',')} s` : ''}`; e.querySelector('.reloj i').style.transform = `scaleX(${1 - G.t / G.max})`; e.querySelector('.reloj').style.setProperty('--m', 1 - G.best / G.max); e.querySelector('strong').textContent = G.t.toFixed(1).replace('.', ',') + ' s';
    },
    keys: ok => [['↑ → ↓ ←', 'Tuerca'], [ok, 'Cambiar la rueda']], ev(G, ev) { if (ev.rep) return; const d = DIRS.find(d => ev[d]) || (ev.ok ? 'ok' : ''); if (d) { const r = G.press(d); return r === null ? undefined : r; } },
    wire(G, e, hit) { e.querySelectorAll('.tuerca').forEach((g, i) => { g.onpointerdown = () => hit({ [DIRS[i]]: true }); }); e.querySelector('.poner').onpointerdown = () => hit({ ok: true }); },
  },
  averia: {
    html: G => `<div class="mesa averia"><blockquote>«${G.say}»</blockquote><div class="reloj"><i></i></div><section><h3>Qué puedes mirar <small></small></h3>${G.T.map(t => `<button data-c="0"><b>${t.name}</b><span></span></button>`).join('')}</section><section><h3>Qué está mal <small>Solo una respuesta</small></h3>${G.F.map(f => `<button data-c="1"><b>${f.name}</b></button>`).join('')}</section></div>`,
    paint(G, e) { const B = [...e.querySelectorAll('button')], c = G.at ||= [0, 0]; e.querySelector('h3 small').textContent = G.left ? `Te ${G.left === 1 ? 'queda 1 prueba' : `quedan ${G.left} pruebas`}` : 'No te quedan pruebas'; e.querySelector('.reloj i').style.transform = `scaleX(${1 - G.t / G.max})`; B.forEach((b, i) => { const col = i > 3 ? 1 : 0, t = !col && G.T[i]; b.classList.toggle('on', c[0] === col && c[1] === i % 4); if (t) { const s = t.seen ? t.out : ''; if (b.children[1].textContent !== s) b.children[1].textContent = s; b.classList.toggle('visto', t.seen); b.classList.toggle('nada', !t.seen && !G.left); } }); },
    keys: ok => [['↑ ↓ ← →', 'Moverse'], [ok, 'Mirar o responder']], ev(G, ev) { const c = G.at ||= [0, 0]; if (ev.up || ev.down) c[1] = (c[1] + (ev.up ? 3 : 1)) % 4; else if (ev.left || ev.right) c[0] = 1 - c[0]; else if (ev.ok) { if (c[0]) return G.guess(c[1]); const r = G.test(c[1]); return r === null ? null : true; } else return; return 'mueve'; },
    wire(G, e, hit) { e.querySelectorAll('button').forEach((b, i) => { b.onpointerenter = () => { G.at = [i > 3 ? 1 : 0, i % 4]; }; b.onclick = () => { G.at = [i > 3 ? 1 : 0, i % 4]; hit({ ok: true }); }; }); },
  },
  soldar: {
    html: () => `<div class="mesa soldar"><svg viewBox="0 0 300 300"><rect class="chapa" x="20" y="0" width="260" height="300"/><path class="ancho"/><path class="junta"/><g class="cordon"></g><g class="soplete"><circle class="halo" r="26"/><circle r="8"/><path d="M0 0 26 44 40 38 12-4z"/></g></svg><div class="orden"><b></b><p></p><div class="reloj"><i></i></div><strong></strong></div></div>`,
    paint(G, e) {
      const X = x => (150 + x * 112).toFixed(1), Y = t => 205 - (t - G.t) * 72, L = []; for (let t = G.t - 1.4; t <= G.t + 3; t += .06) L.push(`${X(G.s(t))} ${Y(t).toFixed(1)}`); const d = 'M' + L.join('L'), w = e.querySelector('.ancho'); w.setAttribute('d', d); w.style.strokeWidth = G.half * 224; e.querySelector('.junta').setAttribute('d', d);
      e.querySelector('.cordon').innerHTML = G.path.filter(q => q[0] > G.t - 1.4).map(q => `<circle class="${q[2] === 1 ? 'bien' : q[2] ? '' : 'mal'}" cx="${X(q[1])}" cy="${Y(q[0]).toFixed(1)}" r="6"/>`).join(''); e.querySelector('.soplete').setAttribute('transform', `translate(${X(G.x)} 205)`); const on = G.on; e.classList.toggle('bien', on === 1); e.classList.toggle('mal', !on);
      put(e.querySelector('.orden b'), G.ready > 0 ? 'Preparado' : on === 1 ? 'Buen cordón' : on ? 'Por el borde' : 'Te has salido'); put(e.querySelector('.orden p'), `Quedan ${Math.ceil(G.max - G.t)} segundos de junta`); clock(e.querySelector('.reloj i'), 1 - G.t / G.max); put(e.querySelector('strong'), `${Math.round(G.part * 100)} % bien soldado`);
    },
    keys: () => [['Stick o ← →', 'Llevar el soplete']], ev() { }, shake: G => G.ready > 0 ? null : [G.on ? 0 : .35, G.on === 1 ? .06 : .3],
    wire(G, e) { const v = e.querySelector('svg'); v.onpointermove = ev => { if (ev.pointerType === 'mouse' && !ev.movementX) return; const b = v.getBoundingClientRect(), x = ((ev.clientX - b.left) / b.width * 300 - 150) / 112; G.mouse = { get steer() { return Math.max(-1, Math.min(1, (x - G.x) * 5)); } }; }; v.onpointerleave = () => { G.mouse = null; }; },
  },
  reglar: {
    html: G => `<div class="mesa reglar par"><svg viewBox="0 0 300 300"><path class="aro" d="${arc(118, 0, 1)}"/><path class="zona" d="${arc(118, .9, 1)}"/>${Array.from({ length: 11 }, (_, i) => `<path class="raya" d="M${pol(i % 5 ? 101 : 95, at(i / 10))}L${pol(107, at(i / 10))}"/>`).join('')}<g class="aguja"><path d="M147 150 150 40 153 150z"/><circle cx="150" cy="150" r="13"/></g><text x="150" y="218"></text></svg><div class="tornillos"><div class="reloj"><i></i></div>${SCREWS.map(n => `<div class="tornillo"><b>${n}</b><button aria-label="Menos">−</button><i></i><button aria-label="Más">+</button><strong></strong></div>`).join('')}<p>${G.mixes ? 'Ojo: al cambiar el aire, cambia también la gasolina que hace falta.' : 'Cada mando va por su cuenta.'}${G.lv > 1 ? ' La aguja tarda en contestar.' : ''}</p><button class="vale">Dar por bueno</button></div></div>`,
    paint(G, e) {
      const x = G.x, w = Math.sin(G.t * 47) * (1 - x) * .035; e.querySelector('.aguja').style.transform = `rotate(${at(Math.max(0, Math.min(1, x + w)))}rad)`; put(e.querySelector('text'), x > .95 ? 'Gira fino' : x > .7 ? 'Casi está' : x > .5 ? 'Va a trompicones' : 'Se ahoga'); e.classList.toggle('bien', x > .95); clock(e.querySelector('.reloj i'), 1 - G.t / G.max);
      e.querySelectorAll('.tornillo').forEach((r, i) => { r.classList.toggle('on', i === G.i); r.querySelector('i').style.setProperty('--v', G.V[i] / 10); put(r.querySelector('strong'), String(G.V[i])); });
    },
    keys: ok => [['↑ ↓', 'Elegir mando'], ['← →', 'Moverlo'], [ok, 'Dar por bueno']], ev(G, ev) { if (ev.up || ev.down) { G.pick(ev.up ? -1 : 1); return 'mueve'; } if (ev.left || ev.right) return G.turn(ev.left ? -1 : 1) ? 'mueve' : null; if (ev.ok) return G.sign(); }, shake: G => [(1 - G.x) * .3, 0],
    wire(G, e, hit) { e.querySelectorAll('.tornillo').forEach((r, i) => { r.onpointerenter = () => { G.i = i; }; r.querySelectorAll('button').forEach((b, k) => { b.onclick = () => { G.i = i; hit(k ? { right: true } : { left: true }); }; }); }); e.querySelector('.vale').onclick = () => hit({ ok: true }); },
  },
  montar: {
    html: () => `<div class="mesa montar"><svg viewBox="0 0 300 300">${BOX.map(([x, y], i) => `<g class="caja" transform="translate(${x} ${y})" role="button" aria-label="${PARTS[i][0]}"><rect x="-47" y="-47" width="94" height="94" rx="8"/><path d="${PARTS[i][1]}" transform="translate(-24 -34) scale(1.2)"/><text y="36">${PARTS[i][0]}</text></g>`).join('')}<path class="cruz" d="M150 128v44M128 150h44"/></svg><div class="orden"><b></b><p></p><div class="reloj"><i></i></div><ol class="piezas"></ol><button class="poner">Mirar otra vez el manual</button></div></div>`,
    paint(G, e) {
      const see = G.phase === 'mirar', B = G.back[G.k]; e.querySelectorAll('.caja').forEach((g, i) => { g.classList.toggle('luz', G.lit === i); g.classList.toggle('puesta', !see && G.at > 0 && G.way[G.at - 1] === i); }); e.classList.toggle('mira', see);
      put(e.querySelector('.orden b'), see ? 'Mira el manual' : G.phase === 'listo' ? G.cur.q >= .99 ? '¡Perfecto!' : G.cur.q ? 'Montado' : 'Se ha caído todo' : B ? 'Ahora tú, al revés' : 'Ahora tú, en orden'); put(e.querySelector('.orden p'), `Motor ${G.R.length} de 3${B ? '. Este va al revés: empieza por la última' : ''}${G.cur.miss ? `. ${G.cur.miss} ${G.cur.miss === 1 ? 'error' : 'errores'}, al tercero se cae` : ''}`);
      clock(e.querySelector('.reloj i'), see ? 1 : G.phase === 'montar' ? G.left / (6 + G.L.length * 2) : 0); const h = G.L.map((_, i) => `<li class="${see ? '' : i < G.at ? 'bien' : i === G.at && G.phase === 'montar' ? 'ya' : ''}">${!see && i < G.at ? ARROW[G.way[i]] : i + 1}</li>`).join(''), o = e.querySelector('.piezas'); if (o.dataset.h !== h) { o.dataset.h = h; o.innerHTML = h; } e.querySelector('.poner').classList.toggle('off', G.phase !== 'montar');
    },
    keys: ok => [['↑ → ↓ ←', 'Coger la pieza'], [ok, 'Mirar otra vez el manual (resta)']], ev(G, ev) { const d = dirOf(ev) || (ev.ok ? 'ok' : ''), r = d ? G.press(d) : null; return r === null ? undefined : r === true && G.phase === 'montar' ? 'mueve' : r; },
    wire(G, e, hit) { e.querySelectorAll('.caja').forEach((g, i) => { g.onpointerdown = () => hit({ [DIRS[i]]: true }); }); e.querySelector('.poner').onpointerdown = () => hit({ ok: true }); },
  },
};
const WHY = {
  averia: G => G.right ? `Era eso: ${G.truth.toLowerCase()}.` : `${G.pick < 0 ? 'Se ha acabado el tiempo. ' : ''}La avería era otra: ${G.truth.toLowerCase()}.`,
  par: G => `${G.L.filter(e => e.q > .7).length} de ${G.n} tuercas en su sitio.`, rueda: G => G.w < G.wheels ? 'Se ha acabado el tiempo con el coche en el gato.' : `${coma(G.t)} segundos. Un buen mecánico tarda ${G.best.toFixed(0)}.`,
  soldar: G => `Has soldado bien el ${Math.round(G.part * 100)} % de la junta.`, reglar: G => `${G.ok ? '' : 'Se ha acabado el tiempo. '}${G.off ? `Te has quedado a ${Math.round(G.off)} ${Math.round(G.off) === 1 ? 'paso' : 'pasos'} del punto justo.` : `Clavado en ${Math.round(G.t)} segundos.`}`, montar: G => `${G.R.filter(e => e.q > 0).length} de 3 motores montados, ${G.R.filter(e => e.q === 1).length} sin un fallo.`,
};
const NEXT = ['', 'normales', 'difíciles', 'de maestro'], many = n => `${n} ${n === 1 ? 'buen trabajo' : 'buenos trabajos'}`;
/** Abre el taller para una acción de la semana (`trabajar` o `propio`). `done(texto)`: al volver; sin texto si no se ha empezado nada. */
export function shopFloor(ui, id, done) {
  const C = ui.o.cfg.career, own = id === 'propio', next = OPENS.findIndex(n => n > C.prep.good), soon = Object.values(TRADES).filter(t => (t.from || 0) > C.prep.good).sort((a, b) => a.from - b.from)[0];
  faena(ui, {
    id, brio: true, jobs: own ? [CR.TRADE_OF(C)] : CR.jobs(C), kinds: TRADES, stage: { ...STAGE, ...MORE, bollos: STAGE_BOLLOS }, twist: j => TWISTS[j.tw], levels: LEVELS, make: play, verdict, icon: 'llave', kicker: 'El taller del barrio', title: own ? 'Arreglar tu coche' : '¿Qué encargo coges?', go: own ? 'Empezar' : 'Coger el encargo',
    card: j => ({ small: `${j.who}. ${own ? 'Cuanto mejor salga, menos piezas gastas' : TRADES[j.k].what}.`, pay: j.pay && `De ${j.pay[0]} a ${eur(j.pay[1])}` }),
    ley: `Gasta una acción en cuanto empieces.${own ? '' : next > 0 ? ` Con ${many(OPENS[next] - C.prep.good)} más te darán encargos ${NEXT[next]}, que pagan más.` : ' Ya te confían los encargos de maestro.'}${own || !soon ? '' : ` Con ${many(soon.from - C.prep.good)}, un oficio nuevo: ${soon.name.toLowerCase()}.`}`,
    quit: 'La acción ya está gastada y te irías sin cobrar.', left: 'Dejas el encargo a medias y te vas sin cobrar.', why: (G, k) => (WHY[k] || (MORE[k] || STAGE_BOLLOS).why)(G),
    end: (job, q, out) => own ? { big: `Te ahorras ${eur(out.pay)}`, small: out.text } : { big: `+${eur(out.pay)}`, small: q >= .7 ? `Llevas ${many(C.prep.good)}: cuantos más, mejores encargos.` : `Bien hecho habrían sido ${eur(job.pay[1])}.` },
  }, done);
}
