// El teléfono del modo carrera: suena, se coge o se cuelga, se contesta con el mando y al final se ve qué ha cambiado. Quién llama y qué pasa está en llamadas.js.
import * as CR from './carrera.js';
import { icon } from './iconos.js';
import { garbFor } from './equipacion.js';
import { lay } from './ui-avisos.js';
import { introduce } from './ui-empezar.js';
import { develop, frame, soloOf } from './ui-hub.js';
import { eur } from './ui-faena.js';
const $ = s => document.querySelector(s), TONE = ['#c8442f', '#2b7fb0', '#a8811c', '#2f8f55', '#8a55b0', '#5d6b75'], hue = s => TONE[[...s].reduce((n, c) => n * 31 + c.charCodeAt(0) >>> 0, 7) % TONE.length], short = s => { if (/desconocido|oculto/i.test(s)) return '?'; const L = s.replace(/^(Tu|Don|Doña|Número) /, '').split(' ').filter(w => /^[A-ZÁÉÍÓÚÑ]/i.test(w)); return (L[0]?.[0] || '?').toUpperCase() + (L[1] && /^[A-ZÁÉÍÓÚÑ]/.test(L[1]) ? L[1][0] : ''); };
/** Lo que ha cambiado, en una etiqueta: [icono, texto, si es bueno]. */
const CHIP = { money: v => ['moneda', `${v > 0 ? '+' : '−'}${eur(Math.abs(v))}`, v > 0], fame: v => ['estrella', `${v > 0 ? '+' : '−'}${String(Math.abs(v)).replace('.', ',')} de fama`, v > 0], acts: v => ['reloj', `${v > 0 ? '+' : '−'}${Math.abs(v)} ${Math.abs(v) === 1 ? 'acción' : 'acciones'}`, v > 0], mood: v => ['gente', v > 0 ? 'El equipo se anima' : 'El equipo se desanima', v > 0], sat: v => ['escudo', v > 0 ? 'Tus patrocinadores, contentos' : 'Tus patrocinadores se enfadan', v > 0], oath: t => ['meta', `Reto: ${t[0].toLowerCase()}${t.slice(1)}`, true] };
/** Suena el teléfono, si hay alguien esperando. `done`: al colgar. Devuelve si ha sonado. */
export function ring(ui, done) {
  const o = ui.o, C = o.cfg.career, S = o.career; let T = o.career.on() && o.prensa() && !ui.modal && CR.PHONE.talk(C); if (!T) return false; if (introduce(ui, 'telefono', () => ring(ui, done))) return true; const ok = ui.pd ? '✕' : 'Intro', no = ui.pd ? '○' : 'Esc'; let on = 0, mode = 'suena', bell = 0; const who = T, log = [], got = [], p = T.pi && C.world.ps.find(q => q.i === T.pi);
  const m = lay(ui, 'telefono', '', nav), e = $('#capa'), B = () => [...e.querySelectorAll('.opc button')], mark = () => B().forEach((b, i) => b.classList.toggle('on', i === on)), tone = () => { o.timbre?.(); o.shake?.(.5, .5); clearTimeout(bell); bell = setTimeout(() => { o.shake?.(0, 0); bell = setTimeout(tone, 1500); }, 420); }, quiet = () => { clearTimeout(bell); o.shake?.(0, 0); };
  const say = x => o.habla?.(x, who.name, p ? { sex: garbFor(p).sex, age: p.a } : { role: who.role }), shut = () => { quiet(); o.habla?.(''); m.close(); ui.money(); ui.draw(); done?.(); }, first = () => { const L = B(), i = L.findIndex(b => !b.classList.contains('no')); on = Math.max(0, i); };
  function paint() {
    const talk = mode === 'habla', end = mode === 'fin'; e.innerHTML = `<div class="movil ${mode === 'suena' ? 'suena' : ''}" role="alertdialog" aria-labelledby="tel-n"><section class="quien-t" style="--t:${hue(who.name)}">${p ? `<div class="foto-t">${frame({})}</div>` : `<div class="inicial"><span>${short(who.name)}</span></div>`}<h2 id="tel-n">${who.name}</h2><p>${who.role}</p><small>${mode === 'suena' ? 'Te está llamando…' : end ? 'Llamada terminada' : 'En línea'}</small></section><section class="charla-t"><div class="globos" aria-live="polite">${log.map(([me, x]) => `<p class="${me ? 'yo' : ''}">${x}</p>`).join('')}${end && got.length ? `<div class="cambios">${got.map(([i, t, good]) => `<span class="${good ? 'bien' : 'mal'}">${icon(i)}${t}</span>`).join('')}</div>` : ''}</div><div class="opc">${mode === 'suena' ? '<button class="coge"><b>Contestar</b></button><button class="cuelga"><b>No cogerlo</b><small>Si es importante, lo dejarán en el correo</small></button>' : talk ? T.ops.map(q => `<button class="${q.no ? 'no' : ''}"><b>${q.t}</b>${q.no || q.sub ? `<small>${q.no || q.sub}</small>` : ''}</button>`).join('') : '<button><b>Colgar</b></button>'}</div><footer>${[...(end ? [] : [['↑ ↓', 'Elegir']]), [ok, end ? 'Colgar' : 'Aceptar'], ...(mode === 'suena' ? [[no, 'No cogerlo']] : [])].map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join('')}</footer></section></div>`;
    first(); mark(); B().forEach((b, i) => { b.onclick = () => pick(i); b.onpointerenter = () => { on = i; mark(); }; }); if (p) develop(ui, [[e.querySelector('.foto-t'), { shot: { solo: soloOf(p), big: true } }]]); const g = e.querySelector('.globos'); g.scrollTop = g.scrollHeight;
  }
  function pick(i) {
    if (mode === 'suena') { quiet(); if (i) { S.phone('miss'); o.ping(false); return shut(); } mode = 'habla'; log.push([0, T.x]); o.ping(true); say(T.x); return paint(); }
    if (mode === 'fin') { o.ping(false); return shut(); } if (T.ops[i]?.no) return o.ping(null); const r = S.phone('reply', i); if (!r) return o.ping(null); o.ping(true); log.push([1, r.said], [0, r.x]); for (const [k, v] of r.L) got.push(CHIP[k](v)); say(r.x); T = r.more ? CR.PHONE.talk(C) : T; mode = r.more ? 'habla' : 'fin'; paint();
  }
  function nav(ev) { const n = B().length; if (ev.up || ev.left || ev.down || ev.right) { if (n > 1) { on = (on + (ev.up || ev.left ? n - 1 : 1)) % n; mark(); o.ping(false); } } else if (ev.rep) return; else if (ev.ok) pick(on); else if (ev.back || ev.pause) { if (mode === 'suena') pick(1); else if (mode === 'fin') pick(0); else o.ping(null); } }
  paint(); tone(); return true;
}
