// La radio de la carrera: lo que te dicen los contratados mientras conduces. Las curvas, el ingeniero de pista; los rivales, el analista; el puesto y las vueltas, el jefe; las ruedas y la lluvia, el de neumáticos, y los golpes, el mecánico. Sin dependencias gráficas.
import * as TIPS from './consejos.js'; import * as STAFF from './personal.js'; import * as M from './mundo.js'; import * as BOX from './almacen.js'; import { trackInfo } from './trackdata.js';
const GAP = 9, SHOW = 5.5, sec = v => v.toFixed(1).replace('.', ',') + ' s';
export class Radio {
  /** `round`: {track, weather}; `list`: los pilotos que corren; `who`: qué piloto lleva un coche; `alone`: a solas en la pista. */
  constructor(C, round, list, level, who, alone) {
    const l = k => STAFF.skill(C, k); Object.assign(this, { C, round, who, alone, t: 0, next: 4, off: 0, lap: 0, pos: 0, dmg: null, said: new Set(), l: { pista: l('pista'), ojeador: l('ojeador'), jefe: l('jefe'), ruedas: l('ruedas'), mecanico: l('mecanico') } });
    this.turns = TIPS.track(C, round); this.foes = new Map(alone ? [] : TIPS.rivals(C, round, list, level).map(e => [e.p.i, e])); this.any = Object.values(this.l).some(Boolean); const on = C.model && C.owned[C.model] && BOX.mounted(C, C.model); this.tyre = on && !trackInfo(round.track).rally ? on : null;
  }
  say(role, text, wait = GAP) { this.next = this.t + wait; this.off = this.t + SHOW; return this.now = { role, who: STAFF.manIn(this.C, role).f, text }; }
  /** Avanza el reloj. Devuelve el mensaje nuevo, null para callarse, o undefined si todo sigue igual. */
  tick(dt, R, me) {
    if (!this.any) return; this.t += dt; const quiet = this.now && this.t > this.off ? (this.now = null) : undefined; if (R.state !== 'race' || me.done || me.out) return this.now ? (this.now = null) : quiet;
    const once = k => !this.said.has(k) && !!this.said.add(k), { l } = this, len = R.T.len, s = (me.v.prog % len + len) % len, v = Math.max(8, me.v.kmh / 3.6), lap = me.laps, D = me.v.sim.damage.power, free = this.t >= this.next;
    // un golpe fuerte se avisa enseguida
    if (this.dmg === null) this.dmg = D; if (this.dmg - D > .06 && !(this.now && this.t < this.off - SHOW + 2)) { /* sin pisar un mensaje recién dicho */ this.dmg = D; if (l.mecanico) return this.say('mecanico', l.mecanico > 2 ? `El motor ha perdido un ${Math.max(1, Math.round((1 - D) * 100))} % de fuerza. ${D < .75 ? 'Llévalo a casa, no lo aprietes.' : 'Aguanta, pero ni un golpe más.'}` : 'Ese golpe se ha notado. Cuida el coche.'); }
    // las curvas, a tiempo de reaccionar: dos vueltas en carrera y siempre a solas
    if (l.pista && (this.alone || lap < 2) && this.t > this.off - 1.5) for (const c of this.turns) { const to = ((c.s - (c.sayB || 0) - s) % len + len) % len; if (to > v * 2.6 && to < v * 4.6 && once(`c${c.n}-${lap}`)) return this.say('pista', `A ${c.dir}, ${c.sayV} por hora.${c.sayB ? ` Frena a ${c.sayB} metros.` : ''}${c.link ? ' Y otra detrás.' : ''}`, 4); }
    if (!free) return quiet; const W = R.weather; if (l.ruedas && !W.live && this.round.weather === 'cambiante' && W.rain > .05 && once('lluvia')) return this.say('ruedas', l.ruedas > 2 ? 'Empieza a llover. Frena antes y no pises los pianos.' : 'Empieza a llover. Con calma.');
    if (l.ruedas && lap < 1 && me.v.tyreState < .965 && !me.v.arcade && once('frias')) return this.say('ruedas', l.ruedas > 2 ? 'Las gomas están frías. Frena un poco antes esta vuelta y luego aprieta.' : 'Las gomas están frías. Con calma esta vuelta.');
    if (this.alone) return quiet;
    if (lap > this.lap || lap && !this.said.size) { this.lap = lap; const left = R.laps - lap, i = R.order.indexOf(me), up = R.order[i - 1], down = R.order[i + 1]; if (l.jefe && !R.knock) { const g = up && R.gap(me) - R.gap(up), b = down && R.gap(down) - R.gap(me); return this.say('jefe', `${left === 1 ? 'Última vuelta. ' : l.jefe > 1 ? `Quedan ${left}. ` : ''}${l.jefe > 1 ? `Vas ${me.pos}.º.` : left === 1 ? '' : `Vuelta ${lap + 1}.`}${l.jefe > 2 && up ? ` A ${sec(Math.max(.1, g))} del de delante.` : ''}${l.jefe > 3 && down && b < 3 ? ` Llevas a otro detrás, a ${sec(Math.max(.1, b))}.` : ''}`.trim()); } }
    if (l.ojeador) for (const c of R.cars) { const p = c !== me && !c.done && this.who(c.slot), e = p && this.foes.get(p.i), g = e ? c.v.prog - me.v.prog : 0; if (e && Math.abs(g) < 32 && once('r' + p.i)) return this.say('ojeador', `${g > 0 ? 'Delante' : 'Detrás'}, ${M.shortOf(p)}. ${g > 0 ? e.how : TIPS.HOLD[p.t]}.`, GAP + 3); }
    if (l.ruedas && this.tyre && !me.stops && lap >= Math.ceil(R.laps / 2) && R.laps > 2 && once('goma')) { const w = Math.min(1, this.tyre.w + me.v.prog / 1000 / BOX.LIFE[this.tyre.t]), k = Math.round((1 - w) * 20) * 5; if (l.ruedas > 1) return this.say('ruedas', k > 60 ? `Las ruedas van al ${k} %. Puedes apretar.` : k > 25 ? `Las ruedas van al ${k} %. Sin derrapar, llegan bien.` : `Las ruedas van al ${k} %. Mímalas en las curvas lentas.`); }
    return quiet;
  }
}
