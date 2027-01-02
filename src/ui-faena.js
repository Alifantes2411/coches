// La pantalla de lo que se juega fuera de la pista (el taller y los actos): se elige qué hacer, se juega, se puede dejar a medias y al final se cuenta cómo ha ido. Qué se pinta en cada juego lo dicen ui-oficio.js y ui-actos.js.
import { icon } from './iconos.js';
import { gastar, lay, quedan } from './ui-avisos.js';
import { Brio } from './brio.js';
import { Escena } from './ui-brio.js';
const $ = s => document.querySelector(s);
export const eur = v => String(v).replace(/\B(?=(\d{3})+$)/g, '.') + ' €', coma = (v, n = 1) => v.toFixed(n).replace('.', ',');
export const ARC = 2.3, at = x => (x * 2 - 1) * ARC, pol = (r, a) => [150 + Math.sin(a) * r, 150 - Math.cos(a) * r].map(v => v.toFixed(1)).join(' '), arc = (r, a, b) => `M${pol(r, at(a))}A${r} ${r} 0 ${at(b) - at(a) > Math.PI ? 1 : 0} 1 ${pol(r, at(b))}`;
export const ARROW = ['↑', '→', '↓', '←'], put = (e, t) => { if (e && e.textContent !== t) e.textContent = t; }, clock = (e, v) => { e.style.transform = `scaleX(${Math.max(0, Math.min(1, v))})`; };
const stars = q => `<span class="nota" style="--v:${q.toFixed(2)}" aria-label="${Math.round(q * 100)} de 100"></span>`;
/** Abre la pantalla. `o`: {
 *    id, jobs, kinds (TRADES o ACTS), stage, levels: qué se puede elegir y cómo se pinta;
 *    twist(j): su condición, [nombre, qué cambia, por cuánto se cobra, lo deprisa que va], o nada;
 *    kicker, title, ley, go: los textos de la elección; card(j): {small, pay};
 *    quit: qué pasa si se deja a medias, en una frase; left: lo que se cuenta al volver;
 *    make(job): el juego; why(G, k), verdict(q), end(job, q, out): {big, small}: el final }.
 *    brio, opcional: con sonidos de taller, temblores, chispas y racha (brio.js); solo es cómo se siente, no cambia ni la nota ni el cobro.
 *  Cada escenario: `html(G)`, lo que se pinta una vez; `paint(G, e)`, lo que cambia; `keys(ok)`; `ev(G, ev)`, un botón: true, false, null, 'mueve' o nada; `wire(G, e, hit)`, el ratón; `mount(ui, e)`, opcional; `shake(G)`, opcional: vibración [grave, aguda]; `sound(ui, G, quieto)`, opcional.
 *  `done(texto)`: al volver; sin texto si no se ha empezado nada. */
export function faena(ui, o, done) {
  const S = ui.o.career, ok = ui.pd ? '✕' : 'Intro', no = ui.pd ? '○' : 'Esc', J = o.jobs, ping = v => ui.o.ping(v); let on = 0, G = null, job = null, raf = 0, last = 0, out = null, sure = -1, mode = 'elige', B = null, E = null;
  const m = lay(ui, `oficio${o.cls ? ` ${o.cls}` : ''}`, '', nav), root = $('#capa'), dots = lv => `<em class="dif d${lv}">${o.levels[lv]}</em>`, foot = L => `<footer>${L.map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join('')}</footer>`, close = text => { cancelAnimationFrame(raf); ui.o.rev?.(null); if (B) ui.o.shake?.(0, 0); ui.job = null; m.close(); done(text); };
  const mark = () => root.querySelectorAll('.pide').forEach((b, i) => b.classList.toggle('on', i === on)), tw = j => o.twist?.(j), T = () => o.stage[job.k], K = () => o.kinds[job.k];
  function choose() {
    root.innerHTML = `<header><p>${icon(o.icon)}${o.kicker}</p><h2>${o.title}</h2></header><div class="pides n${J.length}${J.length < 2 ? ' uno' : ''}">${J.map(j => { const c = o.card(j), t = o.kinds[j.k]; return `<button class="pide"><span class="cima">${icon(t.icon)}${dots(j.lv)}</span><b>${t.name}</b><small>${c.small}</small><p>${t.how}</p>${tw(j) ? `<em class="cond-f"><b>${tw(j)[0]}.</b> ${tw(j)[1]}</em>` : ''}<strong>${c.pay || 'Empezar'}</strong></button>`; }).join('')}</div><p class="ley">${o.ley}</p>${foot([...(J.length > 1 ? [['← →', 'Elegir']] : []), [ok, o.go], [no, 'Volver']])}<div class="corta off" role="alertdialog"><div><h3>${gastar(1)}</h3><p>${quedan(ui.o.cfg.career, 1)} Si lo dejas a medias, no se recupera.</p><button>Todavía no</button><button>Empezar</button></div></div>`; wireAsk(i => { ask(-1); if (i) begin(); });
    root.querySelectorAll('.pide').forEach((b, i) => { b.onpointerenter = () => { on = i; mark(); }; b.onclick = () => { on = i; mark(); ping(false); ask(0); }; }); mark();
  }
  function begin() {
    job = J[on]; if (!S.jobStart(o.id)) return ping(null); mode = 'juego'; G = o.make(job); ui.job = { G, k: job.k, step, hit };
    root.innerHTML = `<header><p>${icon(K().icon)}${K().name}${dots(job.lv)}</p><h2>${job.who}</h2><small>${K().how}</small></header>${T().html(G)}${foot([...T().keys(ok), [no, 'Dejarlo']])}<div class="corta off" role="alertdialog"><div><h3>¿Dejarlo a medias?</h3><p>${o.quit}</p><button>Seguir</button><button>Dejarlo</button></div></div>`;
    const e = root.querySelector('.mesa'); if (job.tw) e.classList.add(`tw-${job.tw}`); T().wire(G, e, hit); T().mount?.(ui, e); wireAsk(leave); T().paint(G, e); if (o.brio) { B = new Brio(job.k, ui.o.taller?.(), ui.o.rev); E = new Escena(root, [[e, 1], [root.querySelector('header'), .5]], ui.o.tuning?.v); ui.job.brio = B; } last = 0; raf = requestAnimationFrame(tick);
  }
  function tick(t) { if (mode !== 'juego') return; const dt = last ? Math.min(.05, (t - last) / 1000) : 0; last = t; step(dt); if (mode === 'juego') raf = requestAnimationFrame(tick); }
  function step(dt, hand = ui.o.hand?.()) { if (mode !== 'juego') return; if (sure < 0) { G.step(dt * (tw(job)?.[3] || 1), G.mouse ? { ...hand, ...G.mouse } : hand); const v = T().shake?.(G); if (B) { B.mira(G, dt); const [a, b] = B.mando; ui.o.shake?.(Math.max(a, v?.[0] || 0), Math.max(b, v?.[1] || 0)); } else if (v) ui.o.shake?.(...v); } else if (B) { B.pasa(dt); B.motor(null); ui.o.shake?.(0, 0); } T().sound?.(ui, G, sure >= 0); T().paint(G, root.querySelector('.mesa')); E?.pinta(B, dt); if (G.done && mode === 'juego') end(); }
  /** En el resultado: se posan las chispas y la cámara. */
  function calma(t) { if (mode !== 'fin') return; const dt = last ? Math.min(.05, (t - last) / 1000) : 0; last = t; B.pasa(dt); E.pinta(B, dt); ui.o.shake?.(...B.mando); if (B.trauma > 0 || B.brillo > 0 || E.P.length || E.sucio) raf = requestAnimationFrame(calma); }
  function hit(ev) { if (mode !== 'juego' || sure >= 0) return; const r = T().ev(G, ev); if (r === undefined) return; if (!B || r === 'mueve' && job.k !== 'montar') ping(r === 'mueve' ? false : r ? true : null); /* en el taller, acertar y fallar ya suenan a herramienta */ const e = root.querySelector('.mesa'); if (r === false && !B) { e.classList.remove('tiembla'); void e.offsetWidth; e.classList.add('tiembla'); } T().paint(G, e); }
  function wireAsk(f) { root.querySelectorAll('.corta button').forEach((b, i) => { b.onclick = () => f(i); b.onpointerenter = () => ask(i); }); }
  function ask(i) { sure = i; const e = root.querySelector('.corta'); e.classList.toggle('off', i < 0); e.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i)); }
  function leave(i) { ask(-1); if (i) close(o.left); }
  function end() {
    mode = 'fin'; cancelAnimationFrame(raf); ui.o.shake?.(0, 0); ui.o.rev?.(null); const q = G.q; out = S.jobEnd(o.id, job, q); const f = o.end(job, q, out);
    root.innerHTML = `<div class="fin"><p>${icon(K().icon)}${K().name}${dots(job.lv)}</p><h2>${o.verdict(q)}</h2>${stars(q)}<p class="q">${o.why(G, job.k)}${B?.mejor > 2 ? ` Mejor racha: ${B.mejor}.` : ''}</p><strong>${f.big}</strong><small>${f.small}</small><button class="on">Continuar</button></div>${foot([[ok, 'Continuar']])}`; root.querySelector('button').onclick = () => close(out.text); if (B) { root.classList.remove('apurado'); E = new Escena(root, [[root.querySelector('.fin'), 1]], ui.o.tuning?.v); E.n = B.racha; B.acaba(q); E.pinta(B, 0); last = 0; raf = requestAnimationFrame(calma); }
  }
  function nav(ev) {
    if (mode === 'elige') { if (sure >= 0) { if (ev.left || ev.up || ev.right || ev.down) { ask(1 - sure); ping(false); } else if (ev.ok) { const i = sure; ask(-1); i ? begin() : ping(false); } else if (ev.back || ev.pause) { ask(-1); ping(false); } return; } if (ev.left || ev.up || ev.right || ev.down) { if (J.length > 1) { on = (on + (ev.left || ev.up ? J.length - 1 : 1)) % J.length; mark(); ping(false); } } else if (ev.ok) { ping(false); ask(0); } else if (ev.back || ev.pause) { ping(false); close(''); } }
    else if (mode === 'juego') { if (sure >= 0) { if (ev.up || ev.down || ev.left || ev.right) { ask(1 - sure); ping(false); } else if (ev.ok) leave(sure); else if (ev.back || ev.pause) ask(-1); } else if (ev.back || ev.pause) ask(0); else hit(ev); }
    else if (ev.ok || ev.back || ev.pause) close(out.text);
  }
  ui.pedidos = J; choose(); ping(true);
}
