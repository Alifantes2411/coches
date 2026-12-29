// Los actos con público por dentro: la valla con la gente que espera y la exhibición con tu coche. Las reglas están en actos.js y la pantalla que los rodea, en ui-faena.js.
import * as CR from './carrera.js';
import { ACTS, CROWD, SPOTS, WANTS, actJobs, actVerdict, asksOf, playAct } from './actos.js';
import { DIRS } from './oficio.js';
import { ARROW, arc, at, clock, eur, faena, pol, put } from './ui-faena.js';
import { develop, frame, myShot } from './ui-hub.js';
import { STAGE as MORE } from './ui-pruebas.js';
const KEY = ['←', '↑', '→'], SKIN = ['#f1c7a3', '#d9a077', '#a9714b', '#74482f', '#f6d8bf'], CLOTH = ['#c8442f', '#2b8fc4', '#d0a312', '#2f8f55', '#8a55b0', '#d9dfe2', '#5d6b75'], HAIR = ['#2b1d14', '#6b4423', '#c99b4a', '#8f8f8f', '#1a1a1f'];
const pick = (L, n) => L[Math.floor(n) % L.length];
/** Una persona de la valla, dibujada: `look` decide la piel, la ropa, el pelo y si lleva gorra. */
const person = f => { const n = f.look, hair = pick(HAIR, n / 35), cloth = pick(CLOTH, n / 5), kid = /niña|chaval/.test(f.who), gorra = kid || n % 3 === 0; return `<svg viewBox="0 0 120 130"><g transform="${kid ? 'translate(12 26) scale(.8)' : ''}"><path d="M18 130c0-34 16-46 42-46s42 12 42 46z" fill="${cloth}"/><rect x="51" y="68" width="18" height="22" fill="${pick(SKIN, n)}"/><circle cx="60" cy="48" r="26" fill="${pick(SKIN, n)}"/>${gorra ? `<path d="M33 44a27 27 0 0 1 54 0l17 5-1 5-70-6z" fill="${f.gold ? '#ffc73a' : '#c8442f'}"/>` : `<path d="M33 50c-3-38 57-38 54 0-7-14-14-17-27-17s-20 3-27 17z" fill="${hair}"/>`}<circle cx="51" cy="52" r="2.8" fill="#1a1a1f"/><circle cx="69" cy="52" r="2.8" fill="#1a1a1f"/><path class="boca" d="M51 62q9 7 18 0" fill="none" stroke="#1a1a1f" stroke-width="2.4" stroke-linecap="round"/></g></svg>`; };
const SIGN = { firma: '<path d="M4 19c5-13 8-13 7-5s4 5 6 1 4 3 7 0"/><path d="M4 23h18"/>', foto: '<path d="M3 8h5l2-3h6l2 3h5v14H3z"/><circle cx="13" cy="14.5" r="4.4"/>', charla: '<path d="M3 4h20v14H12l-5 5v-5H3z"/><path d="M8 9h10M8 13h7"/>' };
const task = f => f.want === 'firma' ? `<h3>Firma: sigue las flechas</h3><div class="trazo">${f.seq.map(k => `<button data-d="${DIRS[k]}">${ARROW[k]}</button>`).join('')}</div>` : f.want === 'foto' ? `<h3>Foto: pulsa cuando el marco esté en el verde</h3><button class="marco-f" data-d="ok"><i class="buena" style="left:${(f.goal - f.half) * 100}%;width:${f.half * 200}%"></i><i class="marco"></i></button>` : `<h3>«${f.ask}»</h3><div class="dichos">${f.says.map((s, i) => `<button data-d="${SPOTS[i]}"><kbd>${KEY[i]}</kbd>${s}</button>`).join('')}</div>`;
const STAGE = {
  firmas: {
    html: () => `<div class="mesa firmas"><div class="valla">${SPOTS.map((d, i) => `<button class="fan" data-i="${i}"><span class="retrato-f"></span><b></b><small></small><span class="paciencia"><i></i></span><kbd>${KEY[i]}</kbd></button>`).join('')}</div><div class="gesto"></div><div class="marcha-a"><div class="reloj"><i></i></div><p></p><div class="grada"><i></i></div></div></div>`,
    paint(G, e) {
      e.querySelectorAll('.fan').forEach((b, i) => {
        const f = G.S[i], id = f ? String(f.look) + f.want : ''; if (b.dataset.id !== id) { b.dataset.id = id; b.querySelector('.retrato-f').innerHTML = f ? person(f) + `<svg class="pide-q" viewBox="0 0 26 26">${SIGN[f.want]}</svg>` : ''; put(b.querySelector('b'), f ? WANTS[f.want] : ''); put(b.querySelector('small'), f ? f.who + (f.gold ? '. Vale doble' : '') : ''); }
        const L = G.last, now = L && L.i === i && G.t - L.t < .9 && !f; b.className = `fan${f ? '' : ' hueco-f'}${G.at === i ? ' on' : G.at >= 0 ? ' espera' : ''}${f?.gold ? ' doble-f' : ''}${f && f.left < f.max * .3 ? ' apura-f' : ''}${now ? L.happy ? ' feliz' : ' harto' : ''}`; if (!f) put(b.querySelector('b'), now ? L.happy ? L.val > .9 ? '¡Encantado de verte!' : 'Bueno, gracias' : 'Se ha ido' : ''); clock(b.querySelector('.paciencia i'), f ? f.left / f.max : 0);
      });
      const f = G.cur, g = e.querySelector('.gesto'), id = f ? `${G.at} ${f.look}` : 'nadie'; if (g.dataset.id !== id) { g.dataset.id = id; g.innerHTML = f ? task(f) : '<h3>¿A quién atiendes?</h3><p>Pulsa su dirección: izquierda, arriba o derecha. La barra dice cuánto va a esperar.</p>'; }
      if (f?.want === 'firma') g.querySelectorAll('button').forEach((b, i) => { b.className = i < f.k ? 'bien' : i === f.k ? 'ya' : ''; }); if (f?.want === 'foto') g.querySelector('.marco').style.left = `${f.x * 100}%`;
      clock(e.querySelector('.reloj i'), 1 - G.t / G.max); put(e.querySelector('.marcha-a p'), G.ready > 0 ? 'Ya llega la gente…' : `${G.glad} ${G.glad === 1 ? 'atendido' : 'atendidos'}, ${G.lost} ${G.lost === 1 ? 'se ha ido' : 'se han ido'}`); clock(e.querySelector('.grada i'), G.q);
    },
    keys: ok => [['← ↑ →', 'Elegir y contestar'], ['↑ → ↓ ←', 'Firmar'], [ok, 'Hacer la foto']], ev(G, ev) { if (ev.rep) return; const d = DIRS.find(d => ev[d]) || (ev.ok ? 'ok' : ''), r = d ? G.press(d) : null; return r === null ? undefined : r; },
    wire(G, e, hit) { e.querySelectorAll('.fan').forEach((b, i) => { b.onpointerdown = () => { if (G.at < 0) hit({ [SPOTS[i]]: true }); }; }); e.querySelector('.gesto').onpointerdown = ev => { const b = ev.target.closest('[data-d]'); if (b) hit({ [b.dataset.d]: true }); }; },
  },
  exhibe: {
    html: () => `<div class="mesa exhibe"><div class="escena-a">${frame({})}<span class="humo"></span><span class="fuego"></span><div class="grito-a">¡Petardazo!</div></div><svg viewBox="0 0 300 300"><path class="aro" d="${arc(118, 0, 1)}"/><path class="rojo" d="${arc(134, .8, 1)}"/><path class="zona"/>${Array.from({ length: 9 }, (_, i) => `<path class="raya" d="M${pol(95, at(i / 8))}L${pol(107, at(i / 8))}"/>`).join('')}<g class="aguja"><path d="M147 150 150 40 153 150z"/><circle cx="150" cy="150" r="13"/></g><text x="150" y="218"></text></svg><div class="marcha-a"><div class="reloj"><i></i></div><h4>La grada</h4><div class="grada"><i></i></div><h4>Calor del motor</h4><div class="grada calor"><i></i></div><p></p></div></div>`,
    mount(ui, e) { develop(ui, [[e.querySelector('.escena-a'), { shot: myShot(ui, true) }]]); },
    paint(G, e) {
      const z = [Math.max(0, G.goal - G.half), Math.min(1, G.goal + G.half)], P = e.querySelector('.escena-a'); e.querySelector('.zona').setAttribute('d', arc(118, z[0], z[1])); e.querySelector('.aguja').style.transform = `rotate(${at(G.rpm)}rad)`; e.classList.toggle('bien', G.on); e.classList.toggle('mal', G.cut > 0);
      put(e.querySelector('text'), G.ready > 0 ? 'Prepara el gas' : G.cut > 0 ? '¡Motor cortado!' : G.on ? '¡Así, así!' : G.rpm < G.goal ? 'Piden más gas' : 'Baja un poco'); const s = Math.sin(G.t * 83) * G.rpm; P.querySelector('.fondo').style.transform = `translate(${(s * .22).toFixed(2)}rem,${(Math.cos(G.t * 71) * G.rpm * .16).toFixed(2)}rem)`; P.querySelector('.humo').style.opacity = (G.cut > 0 ? .9 : Math.max(0, G.rpm - .3) * .95).toFixed(2); P.querySelector('.fuego').style.opacity = G.flash > 0 ? 1 : 0; P.querySelector('.grito-a').classList.toggle('off', G.cue <= 0);
      clock(e.querySelector('.reloj i'), 1 - G.t / G.max); const [a, b] = e.querySelectorAll('.grada i'); clock(a, G.hype); clock(b, G.heat); e.querySelector('.calor').classList.toggle('alto', G.heat > .7); put(e.querySelector('.marcha-a p'), `${G.hits} de ${G.asked} ${G.asked === 1 ? 'petardazo' : 'petardazos'}`);
    },
    keys: ok => [['R2 o ↑', 'Gas'], [ok, 'Petardazo, cuando lo pidan']], ev: (G, ev) => ev.ok ? (r => r === null ? undefined : r)(G.press()) : undefined, sound(ui, G, still) { if (still) return ui.o.rev?.(null); const up = G.rpm - (G.was ?? G.rpm); G.was = G.rpm; ui.o.rev?.(G.rpm, Math.max(0, Math.min(1, .35 + up * 40)), G.flash > .34); }, shake: G => G.flash > 0 ? [1, .8] : [G.rpm * .4 + (G.heat > .85 ? .3 : 0), G.rpm * .3],
    wire(G, e, hit) { const v = e.querySelector('svg'); v.onpointerdown = () => { G.mouse = { throttle: 1 }; }; v.onpointerup = v.onpointerleave = () => { G.mouse = null; }; e.querySelector('.escena-a').onpointerdown = () => hit({ ok: true }); },
  },
};
const why = (G, k) => MORE[k] ? MORE[k].why(G) : k === 'firmas' ? `Has atendido a ${G.glad} ${G.glad === 1 ? 'persona' : 'personas'}${G.lost ? ` y ${G.lost} ${G.lost === 1 ? 'se ha cansado' : 'se han cansado'} de esperar` : ', y nadie se ha ido sin lo suyo'}.` : `${Math.round(G.part * 100)} % del tiempo con las vueltas donde pedían y ${G.hits} de ${G.asked} petardazos.`;
/** Abre un acto de la semana (`promo`, con aficionados, o `marca`, con tu patrocinador). `done(texto)`: al volver; sin texto si no se ha empezado nada. */
export function stageDoor(ui, id, done) {
  const o = ui.o, C = o.cfg.career, brand = id === 'marca', names = { car: m => o.MODELS[m].name, track: t => o.track(t).name, cars: o.IDS, tracks: o.TRACK_IDS }, asks = asksOf(C, names), gain = CR.actGain(C, id);
  faena(ui, {
    id, cls: 'acto', jobs: actJobs(C, id).map(j => ({ ...j, asks })), kinds: ACTS, stage: { ...STAGE, ...MORE }, levels: CROWD, make: playAct, verdict: actVerdict, icon: brand ? 'moneda' : 'casco', kicker: CR.TASKS[id].name, title: '¿Qué vas a hacer?', go: 'Empezar', card: j => ({ small: `${ACTS[j.k].what}.`, pay: gain }),
    ley: `Gasta una acción en cuanto empieces. Cuanta más fama tengas, más gente vendrá y más difícil será.${brand ? ' Si sale bien, tu patrocinador queda más contento.' : ''}`,
    quit: `La acción ya está gastada y te irías sin ${brand ? 'cobrar' : 'ganar fama'}.`, left: 'Te vas antes de tiempo y la gente se queda con las ganas.', why,
    end: (job, q, out) => ({ big: brand ? `+${eur(out.pay)}` : `+${String(out.fame).replace('.', ',')} de fama`, small: brand ? q >= .7 ? 'Tu patrocinador está encantado contigo.' : 'Con una tarde mejor habrían pagado más.' : `Ahora tienes ${Math.round(C.fame)} de 100.` }),
  }, done);
}
