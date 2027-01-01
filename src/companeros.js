// Los compañeros de escudería en la pista: no se tiran por dentro el uno al otro, se dan rebufo, el de atrás cubre al de delante y el equipo ordena dejar pasar a quien va más rápido. Las reglas son las mismas para todas las escuderías, la tuya incluida. Sin dependencias gráficas.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** `cada`: segundos entre una mirada y otra; `cerca`: a cuántos segundos se cuenta que va pegado; `pegado`: lo que tiene que ir así para que haya orden; `harto`: lo que aguanta detrás antes de correr por su cuenta; `plazo`: lo que se espera a que se cumpla; `cubre`: lo que dura cubrirte cuando lo pides; `mejor`: lo que tiene que bajar la vuelta del otro; `seguro`: si lleva más de esto pegado, basta con que su vuelta sea mejor, porque el de delante lo está frenando. */
export const ORDEN = { cada: .5, cerca: 1.1, pegado: 8, harto: 30, plazo: 40, cubre: 60, arranca: 45, mejor: .15, seguro: 60 };

export class Companeros {
  /** `R`: la carrera. Cada coche lleva su escudería en `c.team`; `corto(c)`: el nombre corto de un piloto. */
  constructor(R, corto = () => 'Tu compañero') { Object.assign(this, { R, corto, t: 0, P: [], di: [], hechas: 0, pedidas: 0, guarda: null }); const L = R.cars.filter(c => c.team !== undefined && c.team !== null); for (const a of L) for (const b of L) if (a.idx < b.idx && a.team === b.team) this.P.push({ a, b, pega: 0, orden: null, hecho: false, roto: false }); }
  /** La pareja que forman dos coches, si son del mismo equipo. */
  par(a, b) { return a.team === undefined || a.team === null || a.team !== b.team ? null : this.P.find(p => p.a === a && p.b === b || p.a === b && p.b === a) || null; }
  /** ¿Se respetan? Sí, hasta que uno se harta de ir detrás o no se ha cumplido una orden. */
  amigos(a, b) { const p = this.par(a, b); return !!p && !p.roto && p.pega < ORDEN.harto; }
  fuera(c) { return c.done || c.out || !!c.pit || !!c.retired; }
  hueco(a, b) { return (a.v.prog - b.v.prog) / Math.max(12, b.v.vx); }
  /** ¿Le conviene al equipo que `b` pase a `a`? Si va más rápido y hay a quién alcanzar por delante o de quién escapar por detrás. */
  conviene(a, b, pega = 0) {
    const { R } = this, goma = c => Math.max(...c.v.sim.tyres.map(t => t.wear)), rapido = a.last && b.last && b.last < a.last - (pega > ORDEN.seguro ? 0 : ORDEN.mejor) || goma(b) < goma(a) - .2; if (!rapido) return false;
    const i = R.order.indexOf(a), up = R.order[i - 1], down = R.order[R.order.indexOf(b) + 1]; return !!(up && !this.fuera(up) && this.hueco(up, a) < 6 || down && !this.fuera(down) && this.hueco(b, down) < 1.8);
  }
  /** En la última vuelta ya no se cambian los puestos. */
  final(c) { return this.R.laps - c.laps <= 1 || !!this.R.knock; }
  manda(p, a, b) { p.orden = { a, b, t: this.R.t }; this.pedidas++; if (a.player) this.di.push(`${this.corto(b)}, tu compañero, va más rápido. Orden de equipo: déjalo pasar en la recta.`); else if (b.player) this.di.push(`${this.corto(a)} tiene orden de dejarte pasar. Sal a por el siguiente.`); else this.R.tell(a, 'paso', 60); }
  step(dt) {
    const { R } = this; if (!this.P.length || !R.order) return; this.t += dt; if (this.t < ORDEN.cada) return; const k = this.t; this.t = 0;
    if (this.guarda && R.t > this.guarda.till) this.guarda = null;
    for (const p of this.P) {
      if (this.fuera(p.a) || this.fuera(p.b)) { p.orden = null; p.pega = 0; continue; } const [a, b] = p.a.v.prog > p.b.v.prog ? [p.a, p.b] : [p.b, p.a], g = this.hueco(a, b), O = p.orden;
      if (O) {
        if (O.b.v.prog - O.a.v.prog > 7) O.ya = (O.ya || 0) + k; else O.ya = 0; if (O.ya >= 2) { /* dos segundos delante: ya no se lo devuelve en la frenada */ p.orden = null; p.hecho = true; p.pega = 0; this.hechas++; if (O.a.player) this.di.push('Gracias. El equipo te lo apunta: ahora te cubre la espalda.'); continue; }
        if (R.t - O.t > ORDEN.plazo || this.final(O.a) || g > 4) { p.orden = null; p.hecho = true; p.pega = 0; if (O.a.player && g < 2) { p.roto = true; this.di.push(`${this.corto(O.b)} no espera más. Ahora corre por su cuenta.`); } } continue;
      }
      if (p.va !== a) { p.va = a; p.pega = 0; } /* han cambiado de orden: se empieza a contar otra vez */ p.pega = g < ORDEN.cerca && R.t > ORDEN.arranca ? p.pega + k : Math.max(0, p.pega - k * 2);
      if (!p.hecho && !p.roto && p.pega > ORDEN.pegado && g > .12 && !this.final(a) && !R.dire?.sc && this.conviene(a, b, p.pega)) this.manda(p, a, b);
    }
  }
  /** A quién tiene que dejar pasar un rival ahora mismo, o null. */
  cede(c) { const p = this.P.find(p => p.orden?.a === c); return p ? p.orden.b : null; }
  /** ¿Cubre a un compañero? Lo tiene justo delante y a tiro, o le has pedido tú que te guarde la espalda. */
  cubre(c) { if (!this.P.length || !this.R.order) return false; if (this.guarda?.c === c) return true; const i = this.R.order.indexOf(c), up = this.R.order[i - 1]; return !!up && !this.fuera(up) && this.amigos(c, up) && this.hueco(up, c) < 2.5; }
  /** Tú hablas con tu equipo: con un compañero pegado delante pides paso; con uno cerca detrás, que te cubra; si no, te dicen por dónde van. Devuelve lo que contestan, o null si no tienes a nadie en la carrera. */
  pide(me) {
    const L = this.P.filter(p => p.a === me || p.b === me).map(p => ({ p, c: p.a === me ? p.b : p.a })); if (!L.length) return null; const vivos = L.filter(q => !this.fuera(q.c)); if (!vivos.length) return 'Ya no te queda ningún compañero en pista.';
    const q = vivos.sort((x, y) => Math.abs(x.c.v.prog - me.v.prog) - Math.abs(y.c.v.prog - me.v.prog))[0], { p, c } = q, n = this.corto(c), g = this.hueco(c, me);
    if (p.orden?.a === me) return `Deja pasar a ${n} en la recta, sin perder tiempo.`; if (p.orden?.b === me) return `${n} ya lo sabe. Pásalo en la recta.`;
    if (g > 0 && g < 2) { if (this.R.t < ORDEN.arranca) return 'Es pronto para cambiar los puestos. Dentro de un rato lo vemos.'; if (this.final(me)) return 'Es la última vuelta: se mantienen los puestos.'; if (p.hecho || p.roto) return `Hoy ya no hay más cambios con ${n}.`; if (c.last && me.last && me.last > c.last + .1) return `${n} va más rápido que tú. Sigue a su rebufo.`; this.manda(p, c, me); return this.di.pop(); }
    if (g <= 0 && g > -4) { if (p.roto) return `${n} corre hoy por su cuenta.`; this.guarda = { c, till: this.R.t + ORDEN.cubre }; return `${n} te cubre la espalda. Tira.`; }
    return `${n} va ${c.pos}.º, ${Math.abs(g) < 90 ? `a ${Math.round(Math.abs(g))} segundos ${g > 0 ? 'por delante' : 'por detrás'}` : 'muy lejos'}.`;
  }
}
/** Un rival que cede el paso: en la recta se aparta al lado contrario de la próxima curva y levanta un poco, y con el otro ya al lado no le discute la frenada. `recta`: metros que quedan hasta frenar. Devuelve [por dónde va, o null para seguir igual, y cuánto gas da], o null. */
export function aparte(c, b, recta, lim, turn, sp) { const g = c.v.prog - b.v.prog; if (g > 30 || g < -16) return null; if (recta < sp * 1.2) return g < 4 ? [null, .95] : null; const lado = turn ? -turn : b.v.pr.lat > c.v.pr.lat ? -1 : 1; return [lado * lim * .72, clamp(.985 - .004 * Math.max(0, g), .93, .985)]; }
