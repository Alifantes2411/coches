// Pantallas de lo que se rompe y se gasta en el modo carrera: reparar y revisar, el almacén de recambios, los neumáticos y el taller entre carreras. Todas enseñan lo mismo: qué está mal, qué pieza hace falta y cuántas tienes.
import * as CR from './carrera.js';
import { icon } from './iconos.js';
import { ask } from './ui-avisos.js';
import { eur } from './ui-carrera.js';
import { summary } from './ui-pasos.js';
import { tyreCard } from './tyres.js';
import { withPart } from './parts.js';
const B = CR.BOX, K = CR.CARE, pc = v => Math.round(v * 100), many = (n, a, b) => `${n} ${n === 1 ? a : b}`, bar = (left, tone) => `<i class="vida" style="--v:${left.toFixed(3)};--col:${tone}"></i>`, low = L => L.join(', ').replace(/, ([^,]*)$/, ' y $1');
const wearTone = w => w < .5 ? '#6fdf92' : w < .8 ? '#ffc73a' : '#ff5a3e', left = q => q.w >= 1 ? 'Gastadas' : `Les queda un ${pc(1 - q.w)} %`, room = C => `<b>${B.usedOf(C)}</b> de ${B.roomOf(C)} huecos`;
/** Aviso corto de cómo va el coche con el que corres, para las pantallas de antes de correr. */
export function hurtNote(C) {
  const m = C.model; if (!m || !C.owned[m]) return ''; const H = B.hurt(C, m), l = B.loss(C, m), t = B.mounted(C, m), bad = [l.power > .005 && `un ${pc(l.power)} % de potencia`, l.grip > .005 && `un ${Math.max(1, pc(l.grip))} % de agarre`].filter(Boolean);
  return `${H.length ? `<p class="note"><b class="ojo">Tu coche está golpeado: ${low(H.map(q => q.name.toLowerCase()))}.${bad.length ? ` Pierde ${low(bad)}.` : ''}</b></p>` : ''}${t.w >= .8 ? `<p class="note"><b class="ojo">Neumáticos casi gastados. ${left(t)}.</b></p>` : ''}`;
}
/** Antes de salir a correr avisa si el coche va roto o sin recambios. `many`: la prueba tiene varias carreras. */
export function depart(ui, more, go) {
  const C = ui.o.cfg.career, L = B.warnings(C, C.model, more); if (!L.length) return go();
  ask(ui, { title: more ? '¿Salimos así al torneo?' : '¿Corremos así?', text: more ? 'Entre carrera y carrera solo podrás arreglar el coche con lo que lleves en el almacén.' : 'Lo que se rompe se queda roto hasta que lo arreglas.', list: L.map(q => [q.icon, q.text]), stay: B.hurt(C, C.model).length ? 'Ir a reparar' : 'Ir al almacén', leave: 'Salir así', yes: go, no: () => { const p = ui.page; ui.view = C.model; if (B.hurt(C, C.model).length) { ui.careFrom = p; ui.open('c-cuidado'); } else { ui.boxFrom = p; ui.open('c-almacen'); } } });
}
/** Tabla del almacén: qué lleva mal el coche, qué recambios hacen falta y cuántos hay. */
const table = (C, id, on) => `<table class="cuadro recambios"><tr><th>Pieza</th><th>Cómo está</th><th>Hacen falta</th><th>Tienes</th><th>Ocupa</th><th>Precio</th></tr>${B.parts(C, id).map(q => `<tr class="${q.need > q.have ? 'falta ' : ''}${q.k === on ? 'yo' : ''}"><td>${q.name}</td><td>${bar(q.left, q.tone)}${q.state}</td><td>${q.need || '–'}</td><td><b>${q.have || '–'}</b></td><td>${q.size}</td><td>${eur(q.spare)}</td></tr>`).join('')}</table>`;
export function storePages(ui, { link, go, own }) {
  const o = ui.o, S = o.career, C = o.cfg.career, has = CR.garage(C), id = ui.view; if (!has.includes(id)) return { pages: {} }; const pick = has.length > 1 ? [own(`Coche<em>${has.indexOf(id) + 1} de ${has.length}</em>`)] : [], done = ok => { ui.money(); ui.draw(); return ok; }, name = o.MODELS[id].name, tyre = B.mounted(C, id);
  const toStore = page => ({ kind: 'link', text: 'Almacén', sub: `Recambios para los torneos: ${B.carried(C, id) ? `llevas ${B.carried(C, id)}` : 'no llevas ninguno'}. ${room(C)}`, act: () => { ui.boxFrom = page; ui.open('c-almacen'); } }), toTyres = page => ({ kind: 'link', text: 'Neumáticos', sub: `Puestos: ${B.tyreText(tyre)}. ${many(B.setsOf(C, id).L.length - 1, 'juego', 'juegos')} de repuesto`, act: () => { ui.tyreFrom = page; ui.open('c-gomas'); } });
  /** Arreglar una parte en la oficina: paga el taller o, si tienes el recambio, eliges. */
  const mend = q => { const pay = () => done(S.box('repair', id, q.k)); if (!q.have) return pay(); const all = q.have >= q.need || !q.hit; ask(ui, { title: q.name, text: `El taller lo deja nuevo por ${eur(q.cost)}. También puedes montar ${q.need > 1 ? `los recambios que tienes: hacen falta ${q.need} y tienes ${q.have}${all ? '' : ', así que quedaría a medias'}` : 'el recambio que tienes'}, pero no lo llevarás al próximo torneo.`, stay: q.need > 1 ? 'Montar recambios' : 'Montar el recambio', leave: q.cost > C.money ? 'No te llega' : `Pagar ${eur(q.cost)}`, on: 1, yes: pay, no: () => { let ok = false; for (let n = Math.max(1, Math.min(q.need, q.have)); n--;) ok = S.box('fit', id, q.k) || ok; done(ok); } }); };
  const P = {};
  P['c-cuidado'] = (() => {
    const L = B.parts(C, id), H = L.filter(q => q.hit && q.need), A = K.overhaul(C, id), hits = B.repairAllPrice(C, id), all = A.price + hits, r = K.reliability(C, id), [t, col] = K.grade(r), risk = K.riskAll(C, id), c = K.condition(C, id), l = B.loss(C, id), power = 1 - c.power * (1 - l.power), lost = [power > .005 && `un ${pc(power)} % de potencia`, c.stop < .995 && `un ${pc(1 - c.stop)} % de frenada`, l.grip > .005 && `un ${Math.max(1, pc(l.grip))} % de agarre`].filter(Boolean);
    const line = (text, sub, q, cost, off) => ({ kind: 'link', tarea: true, torneo: true, cuida: true, off, text, sub, right: q.have && !off ? `${eur(cost)}<small>o ${many(q.need || 1, 'recambio', 'recambios')}</small>` : cost ? eur(cost) : 'Nuevo', act: () => mend(q) });
    return { title: 'Reparar y revisar', back: ui.careFrom && ui.careFrom !== 'c-cuidado' ? ui.careFrom : 'c-taller', medio: true, rows: [...pick,
      { kind: 'html', html: () => `<div class="fiable" style="--v:${r / 100};--col:${col}"><b>${r}<small>%</small></b><span><strong>${H.length ? 'Golpeado' : t}</strong><i class="vida"></i><small>${name}, ${(C.care[id]?.km || 0).toFixed(0)} km de carrera. ${lost.length ? `Ahora mismo pierde ${low(lost)}.` : 'Rinde al cien por cien.'} ${risk < .01 ? 'No se espera ninguna avería.' : `Riesgo de avería en cada carrera: <b>${Math.max(1, pc(risk))} %</b>.`}</small></span></div>${H.length ? '<h3 class="grupo">Golpes</h3>' : ''}` },
      ...H.map(q => line(q.name, `${bar(q.left, q.tone)}<span class="est">${q.state}.</span> ${q.effect}`, q, q.cost, q.cost > C.money && !q.have)),
      ...(H.length ? [{ kind: 'html', html: () => '<h3 class="grupo">Desgaste</h3>' }] : []),
      ...K.careOf(id).map(p => { const [t, col] = K.stateOf(C, id, p), w = K.wear(C, id, p.id), q = L.find(q => q.k === p.id), fresh = !q.cost; return line(q.name, `${bar(Math.max(0, 1 - w), col)}<span class="est">${t}.</span> ${p.note}`, q, q.cost, fresh || q.cost > C.money && !q.have); }),
      { ...toTyres('c-cuidado'), tarea: true }, { ...toStore('c-cuidado'), tarea: true },
      { kind: 'go', off: !all || all > C.money, text: !all ? 'No hace falta tocar nada más' : all > C.money ? `Dejarlo todo listo cuesta ${eur(all)}. Te faltan ${eur(all - C.money)}` : `Dejarlo todo listo por ${eur(all)}`, act: () => { if (hits) S.box('repairAll', id); if (A.price) S.service(id); done(); } }] };
  })();
  P['c-almacen'] = (() => {
    const L = B.parts(C, id), next = B.SHELVES[C.box.lv + 1], move = (q, d) => { const why = B.stock(C, id, q.k, 0 + d); ui.say = why; S.kept(!why); };
    return { title: 'Almacén', back: ui.boxFrom && ui.boxFrom !== 'c-almacen' ? ui.boxFrom : 'c-cuidado', pared: true, rows: [...pick, { kind: 'html', html: () => `<div class="hueco"><i class="vida" style="--v:${Math.min(1, B.usedOf(C) / B.roomOf(C)).toFixed(3)};--col:${B.freeOf(C) > 0 ? '#ffc73a' : '#ff5a3e'}"></i><p class="note">${room(C)}. ${ui.say ? `<b class="ojo">${ui.say === 'No cabe' ? 'No cabe: amplía el almacén o devuelve algo.' : ui.say === 'No te llega' ? 'No te llega el dinero.' : ui.say === 'No tienes' ? 'No tienes ninguno que devolver.' : ui.say}</b>` : 'Con izquierda y derecha compras y devuelves.'}</p></div>` },
      ...L.map(q => ({ kind: 'pick', slim: true, label: q.name, text: () => String(q.have), move: d => move(q, d) })), { ...toTyres('c-almacen'), tarea: true },
      ...(next ? [{ kind: 'link', tarea: true, off: next[1] > C.money, text: 'Ampliar el almacén', sub: `De ${B.roomOf(C)} a ${next[0]} huecos por ${eur(next[1])}`, act: () => { if (S.shelf()) { ui.say = ''; done(); } } }] : [])],
      wall: () => summary(name, 'Lo que lleva mal y los recambios que tienes para él', `<p class="note">Entre las carreras de un torneo hay ${B.HOURS} horas de taller y solo puedes montar lo que traes. En la oficina, el taller lo arregla todo con dinero. Los recambios sirven solo para este coche.</p>`, table(C, id, L[ui.row - pick.length - 1]?.k)) };
  })();
  P['c-gomas'] = (() => {
    const Z = B.setsOf(C, id), can = CR.fitting(id, C.builds[id], 'tyres').list, shape = t => withPart(id, C.builds[id], 'tyres', t);
    const buy = t => { const cost = CR.partPrice(t), old = B.mounted(C, id), bin = old.w >= .8 || B.freeOf(C) < 2, room = B.freeOf(C) >= 2; ask(ui, { title: `Juego nuevo: ${B.tyreText({ t, w: 0 }).split(',')[0].toLowerCase()}`, text: `Cuesta ${eur(cost)}. Si lo montas ya, el que llevas ${bin ? old.w >= .8 ? 'se tira, porque está casi gastado' : 'se tira, porque no cabe en el almacén' : 'va al almacén'}.${room ? '' : ' De repuesto no cabe.'}`, stay: room ? 'Guardarlo de repuesto' : 'Dejarlo', leave: 'Montarlo ya', on: 1, yes: () => done(S.box('buySet', id, t, cost, true)), no: () => room && done(S.box('buySet', id, t, cost, false)) }); };
    return { title: 'Neumáticos', back: ui.tyreFrom && ui.tyreFrom !== 'c-gomas' ? ui.tyreFrom : 'c-almacen', medio: true, rows: [...pick, { kind: 'html', html: () => `${tyreCard(id, shape(tyre.t))}<h3 class="grupo">Tus juegos</h3>` },
      ...Z.L.map((q, i) => ({ kind: 'link', tarea: true, torneo: true, cuida: true, text: B.tyreText(q).split(',')[0], sub: `${bar(1 - q.w, wearTone(q.w))}${left(q)}`, right: i === Z.on ? 'Puestos' : 'Montar', act: () => i === Z.on ? o.ping(null) : ask(ui, { title: B.tyreText(q), text: 'Montarlos es gratis: los que llevas van al almacén en su lugar.', stay: 'Montar', leave: 'Tirar este juego', no: () => done(S.box('mount', id, i)), yes: () => done(S.box('junk', id, i)) }) })),
      { kind: 'html', html: () => `<h3 class="grupo">Comprar un juego nuevo<small>${room(C)}</small></h3>` }, ...can.map(t => { const cost = CR.partPrice(t), lock = CR.lockOf(C, id, t); return { kind: 'link', tarea: true, torneo: true, cuida: true, off: !!lock || cost > C.money, dim: !!lock, text: B.tyreText({ t, w: 0 }).split(',')[0], sub: `${lock ? `<b class="ojo">${lock}.</b> ` : ''}Duran unas ${Math.max(1, Math.round(B.LIFE[t] / 9))} carreras. ${CR.TYRE_NOTE[t]}`, right: eur(cost), act: () => buy(t) }; })] };
  })();
  return { pages: P, toStore };
}
/** Filas del taller entre carreras: solo se monta lo que se ha traído. `T.hours`: horas que quedan. */
export function paddock(ui, T) {
  const C = ui.o.cfg.career, id = C.model, ready = q => q.have && q.hours <= T.hours, L = B.parts(C, id).filter(q => q.need || !q.hit && q.level >= .7 && q.have).sort((a, b) => !!ready(b) - !!ready(a)), Z = B.setsOf(C, id), t = B.mounted(C, id);
  const next = T.rounds[T.round + 1], say = next && CR.TEAM.advice(C, [next], C.week).find(q => q.job === 'ruedas'), tip = say ? `<li class="tyres"><span><b>${say.who}</b><small>${say.text}</small></span></li>` : ''; // quien lleva las ruedas ya mira la carrera que viene
  return (L.length ? L.map(q => { const no = !q.have ? 'No llevas' : q.hours > T.hours ? 'Sin tiempo' : ''; return `<li><span><b>${q.name}</b><small>${q.state}${q.effect ? `. ${q.effect}` : ''}</small>${bar(q.left, q.tone)}<small class="${q.have < q.need ? 'falta' : ''}">${q.need > 1 ? `Hacen falta ${q.need} recambios` : 'Hace falta 1 recambio'} y ${q.have ? `llevas ${q.have}` : 'no llevas'}</small></span><button data-fix="fit:${q.k}"${no ? ' disabled' : ''}>${no || 'Montar uno'}<br><b>${many(q.hours, 'hora', 'horas')}</b></button></li>`; }).join('') : `<li><span><b>${icon('meta')}El coche está entero</b><small>No hay nada que arreglar.</small></span></li>`)
    + `<li class="tyres"><span><b>Neumáticos: ${B.tyreText(t).split(',')[0].toLowerCase()}</b><small>${left(t)}. ${Z.L.length > 1 ? `Llevas ${many(Z.L.length - 1, 'juego', 'juegos')} de repuesto` : 'No llevas otro juego'}</small>${bar(1 - t.w, wearTone(t.w))}</span>${Z.L.length > 1 ? '<button data-fix="tyres">Cambiar<br><b>Sin gastar horas</b></button>' : ''}</li>` + tip;
}
