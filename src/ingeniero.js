// El ingeniero de pista por la radio: distancias con el de delante y el de detrás y si se acortan, tu ritmo, cuándo atacar o defenderte, cómo van las gomas y el tiempo que viene. Lo que calla la radio de los contratados lo dice él. Sin dependencias gráficas.
import { manIn, skill } from './plantilla.js'; import { nameOf } from './familia.js'; import { RAIN, plan, tyreOf } from './gomas.js'; import { stopLoss } from './boxes.js';
const SHOW = 5.2, s1 = v => v.toFixed(1).replace('.', ','), seg = v => { const n = Math.max(.1, Math.round(v * 10) / 10); return n < .95 ? `${['', 'una décima', 'dos décimas', 'tres décimas', 'cuatro décimas', 'cinco décimas', 'seis décimas', 'siete décimas', 'ocho décimas', 'nueve décimas'][Math.round(n * 10)]}` : `${s1(n)} segundos`; }, min = s => s < 75 ? 'un minuto' : `${Math.round(s / 60)} minutos`;
export class Ingeniero {
  /** `R`: la carrera; `me`: tu coche; `short(c)`: el nombre corto de un piloto; `C`: la partida del modo carrera, o nada; `mudo`: la radio está apagada; `jefe`: otro de la radio ya canta el puesto y las vueltas. */
  constructor(R, me, short, C = null, mudo = false, jefe = false) { const who = C && manIn(C, 'pista'); Object.assign(this, { R, me, short, mudo, jefe, t: 0, next: 5, off: 0, lap: 0, H: new Map(), dicho: new Map(), n: 0, solo: !who, who: who ? who.f : C?.team ? nameOf(C.team) : 'Tu ingeniero', lv: C ? Math.max(1, skill(C, 'pista')) : 3 }); }
  ya(k, s) { const t = this.dicho.get(k); if (t !== undefined && this.t - t < s) return true; this.dicho.set(k, this.t); return false; }
  say(text, wait = 11) { this.next = this.t + wait; this.off = this.t + SHOW; return this.now = { role: 'pista', who: this.who, solo: this.solo, text }; }
  /** Segundos que lleva `a` por delante de `b`: lo que hace que pasó por donde está ahora `b`. */
  hueco(a, b) { const t = a.trace[Math.floor(b.v.prog / 10)]; return t === undefined ? null : Math.max(0, this.R.t - t); }
  /** Lo que cambia por vuelta la distancia con ese coche: negativo si se acorta. Se mira en la misma referencia, cada vuelta. */
  trend(c, g) { const L = this.H.get(c.idx); return L && L.lap < this.me.laps ? (g - L.g) / (this.me.laps - L.lap) : null; }
  /** Devuelve el mensaje nuevo, null para callarse, o undefined si todo sigue igual. */
  tick(dt, otros = false) {
    const { R, me } = this; this.t += dt; const quiet = this.now && this.t > this.off ? (this.now = null) : undefined; if (this.mudo || R.state !== 'race' || me.done || me.out || me.pit) return this.now ? (this.now = null) : quiet;
    if (otros) { this.next = Math.max(this.next, this.t + 3); return quiet; } // está hablando otro
    const i = R.order?.indexOf(me) ?? -1, up = i > 0 ? R.order[i - 1] : null, down = i >= 0 ? R.order[i + 1] : null, gu = up && !up.done && !up.out ? this.hueco(up, me) : null, gd = down && !down.out ? this.hueco(me, down) : null, { v } = me, libre = this.t >= this.next, last = me.laps >= R.laps - 1 && !R.knock && !R.endless;
    // en cuanto pasa algo: el que tienes delante falla, o uno de detrás se te viene encima
    if (up && gu !== null && gu < 1.3 && up.ai && up.ai.t < up.ai.slip && up.ai.wide && R.t > 20 && !this.ya('falla', 85)) return this.say([`¡${this.short(up)} se ha pasado de frenada! Ve a por él.`, `¡Error de ${this.short(up)}! Ahora.`, `${this.short(up)} se ha ido largo. Métele el coche por dentro.`][this.n++ % 3], 6);
    if (down && gd !== null && gd < .45 && down.v.vx > v.vx + 1.5 && R.t > 25 && !this.ya('viene', 65)) return this.say([`${this.short(down)} viene más rápido. Cierra el interior, un solo movimiento.`, `Lo tienes encima: ${this.short(down)} busca hueco. Frena por dentro.`, `${this.short(down)} se te tira. Aguanta tu calle.`][this.n++ % 3], 7);
    if (!libre || R.t < 7) return quiet;
    // el cielo: con tiempo para pensarlo, y otra vez cuando está encima
    const q = R.parte && !R.parte.steady ? R.parte.next(R.t) : null, goma = tyreOf(v.id, v.build), seco = goma !== RAIN; if (q) {
      const que = { agua: 'llega lluvia', gotas: 'van a caer cuatro gotas', para: 'deja de llover', seca: 'la pista se queda seca' }[q.k], casi = q.sure > .8 ? 'Lo veo claro' : q.sure > .65 ? 'Es bastante probable' : 'No es seguro';
      if (q.in < 45 && !this.ya('ya' + q.n, 1e4)) return this.say(q.k === 'agua' ? 'Está aquí la lluvia. Frena antes, y piensa en las gomas.' : q.k === 'gotas' ? 'Caen cuatro gotas. Aguanta con lo que llevas.' : q.k === 'para' ? 'Deja de llover. La trazada se seca primero.' : 'La pista ya está para gomas de seco.');
      if (q.in > 45 && q.in < 330 && this.lv > 0 && !this.ya('ve' + q.n, 1e4)) return this.say(`En ${min(q.in)} ${que}. ${casi}.`); }
    if (R.pits && this.mal(goma) && !this.ya('goma' + (seco ? 's' : 'll'), 75)) return this.say(seco ? 'Con este agua pierdes mucho. Entra y ponemos las de lluvia.' : 'La pista se seca y esas gomas se queman. Entra y ponemos las de seco.');
    // las gomas
    const T = v.sim.tyres, w = Math.max(...T.map(t => t.wear)), hot = v.cooked ?? 0; if (R.t < 25 && R.t > 4 && (v.tyreState ?? 1) < .93 && !this.ya('frias', 1e4)) return this.say('Gomas frías: dos o tres curvas con calma y a tope.', 8);
    if (hot > .45 && !this.ya('calor', 70)) return this.say('Tienes las gomas ardiendo. Suaviza una vuelta y vuelven.'); if (w > .7 && !this.ya('gastadas', 1e4)) return this.say(R.pits && R.laps - me.laps > 2 ? `Gomas al ${Math.round((1 - w) * 20) * 5} %. Con tantas vueltas, te conviene parar.` : 'Las gomas están acabadas. Sin derrapar, llegan.');
    // al pasar por meta: distancias, si se acortan y tu ritmo
    if (me.laps > this.lap) { this.lap = me.laps; const a = up && gu !== null ? this.trend(up, gu) : null, b = down && gd !== null ? this.trend(down, gd) : null, out = this.vuelta({ up, down, gu, gd, a, b, last }); this.H.clear(); if (up && gu !== null) this.H.set(up.idx, { g: gu, lap: me.laps }); if (down && gd !== null) this.H.set(down.idx, { g: gd, lap: me.laps }); if (out) return this.say(out, 13); }
    // cuándo atacar: a tiro, con recta por delante
    if (up && gu !== null && gu < 1.1 && R.t > 40 && R.recta) { const m = R.recta(me); if (m > 260 && v.vx > 18 && !this.ya('ataca', last ? 26 : 48)) return this.say(gu < .55 ? m > 380 ? `Recta larga: rebufo hasta el final y le sales por dentro.` : `Estás encima de ${this.short(up)}. Tírate por dentro en la frenada.` : `${this.short(up)} a ${seg(gu)}. Pégate, que en esta recta le coges el rebufo.`, 9); }
    if (up && gu !== null && gu < 2.2 && this.lv > 1 && !this.ya('gomasde' + up.idx, 1e4)) { const wu = Math.max(...up.v.sim.tyres.map(t => t.wear)); if (wu > w + .22 && wu > .45) return this.say(`${this.short(up)} lleva las gomas peor que tú. Apriétale en las curvas lentas.`); }
    return quiet;
  }
  /** Lleva la goma que no toca: con la otra ganaría aunque pierda lo que cuesta parar. */
  mal(own) { const { R, me } = this, seco = own !== RAIN, k = R.parte ? n => R.parte.at(R.t + n * lapS) : () => R.weather.wet, lapS = R.T.len / 36, left = R.laps - me.v.prog / R.T.len; if (left < 1.4 || !R.parte?.any) return false; const L = [{ t: seco ? RAIN : 'Tire_Comfort_Standard' }], p = plan({ now: own, L, laps: Math.min(12, left), wetAt: k, lapT: lapS, cost: stopLoss(R.T.pit) }); return p.k === 0 && p.gain > 5; }
  /** Lo que se dice al pasar por meta. */
  vuelta({ up, down, gu, gd, a, b, last }) {
    const { R, me } = this, L = [], left = R.laps - me.laps, my = me.last, P = []; if (!this.jefe && !R.endless) P.push(last ? 'Última vuelta.' : R.knock ? '' : `Vas ${me.pos}.º, quedan ${left}.`);
    if (up && gu !== null && gu < 25) L.push([gu < 4 ? 3 : 1, `${this.short(up)}, a ${seg(gu)}${a === null ? '' : a < -.12 ? `: le quitas ${seg(-a)} por vuelta${!last && left > 0 && gu / -a < left + .5 ? ' y te da tiempo a cogerlo' : ''}` : a > .12 ? `: se te va ${seg(a)} por vuelta` : ': rodáis igual'}.`]);
    if (down && gd !== null && gd < 12) L.push([gd < 2.5 ? 2.6 : .8, `Detrás, ${this.short(down)} a ${seg(gd)}${b === null ? '' : b < -.12 ? ` y te come ${seg(-b)} por vuelta` : b > .12 ? ' y se queda' : ''}.`]);
    if (my && me.best && up?.last && this.lv > 1) { const d = my - up.last; L.push([1.5, my <= me.best + .001 && me.laps > 1 ? 'Ha sido tu mejor vuelta. Sigue así.' : my - me.best > 1.2 ? `Has perdido ${seg(my - me.best)} respecto a tu mejor vuelta.` : d < -.25 ? `Ruedas ${seg(-d)} más rápido que él.` : '']); }
    if (!up && me.pos === 1) L.push([2, gd !== null && gd > 4 ? 'Vas primero y con margen. No te la juegues.' : 'Vas primero. No le dejes el interior.']);
    const T = L.filter(q => q[1]).sort((x, y) => y[0] - x[0]).slice(0, this.lv > 2 ? 2 : 1).map(q => q[1]); return [...P.filter(Boolean), ...T].join(' ');
  }
}
