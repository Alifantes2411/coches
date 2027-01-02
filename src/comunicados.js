// Lo que comunica la dirección de carrera durante la prueba: banderas, coche de seguridad, puestos que hay que devolver, investigaciones y sanciones. Sin dependencias gráficas.
import { SANCION } from './normas.js';
const SHOW = 4.6, m50 = d => Math.max(50, Math.round(d / 50) * 50);
export class Comunicados {
  /** `short(c)`: nombre corto de un piloto. */
  constructor(R, me, short) { Object.assign(this, { R, me, short, leido: 0, t: 0, off: 0, libre: 0, L: [], now: null }); }
  di(text, yo = false) { if (yo) this.L.unshift({ text, t: this.t, yo }); else this.L.push({ text, t: this.t }); }
  /** El texto de un suceso, o nada si a ti no te dice nada. Devuelve [texto, si va contigo]. */
  de(e) {
    const { me, short, R } = this, N = R.dire.N, n = c => c === me ? 'ti' : short(c), mio = e.c === me, conmigo = e.o === me;
    if (e.k === 'amarilla') { if (mio) return ['Estás parado en la pista. Apártate o sigue en cuanto puedas.', 1]; const L = R.T.len, d = ((e.z.s - me.v.pr.s) % L + L) % L; return [`Bandera amarilla por ${n(e.c)}, ${d < L * .6 ? `a ${m50(d)} metros` : 'detrás de ti'}. ${N.bandera ? 'En esa zona no se adelanta.' : 'Ojo al pasar.'}`, d < 600 ? 1 : 0]; }
    if (e.k === 'verde') return ['Bandera verde: la zona está limpia.', 0]; if (e.k === 'sc') return ['¡Coche de seguridad! Ponte en fila y no adelantes a nadie.', 1]; if (e.k === 'entra') return ['El coche de seguridad entra al acabar esta vuelta. La carrera sigue en la línea de meta.', 1]; if (e.k === 'relanza') return ['¡Bandera verde! Ya se puede adelantar.', 1];
    if (e.k === 'devuelve') return mio ? [`Has adelantado a ${n(e.o)} con bandera. Déjalo pasar o te caen ${N.leve} segundos.`, 1] : conmigo ? [`${n(e.c)} te ha pasado con bandera. Tiene que devolverte el puesto.`, 0] : null; if (e.k === 'devuelto') return mio ? [`Puesto devuelto a ${n(e.o)}. No hay sanción.`, 1] : [`${n(e.c)} te ha devuelto el puesto.`, 0];
    if (e.k === 'investiga') return [`Los comisarios miran el toque entre ${e.a === me ? 'tú' : n(e.a)} y ${e.b === me ? 'tú' : n(e.b)}.`.replace('entre tú y', 'entre tú y').replace(/entre (.+) y tú\./, 'entre tú y $1.'), 0]; if (e.k === 'lance') return ['El toque ha sido un lance de carrera: no hay sanción.', 0];
    if (e.k === 'aviso') return [`Aviso por el toque con ${n(e.o)}. Llevas ${e.n} de ${N.avisos}; al siguiente, ${N.leve} segundos.`, 1];
    if (e.k === 'sancion') { const por = e.por === 'bandera' ? 'por adelantar con bandera' : e.por === 'avisos' ? 'por acumular toques' : e.por === 'zona' ? 'por meterse en la zona cerrada' : e.por === 'atropello' ? 'por atropellar a un comisario' : `por el toque ${e.o === me ? 'contigo' : e.o ? `con ${n(e.o)}` : ''}`.trim(); return [mio ? `Sanción: ${e.s} segundos más ${por}.` : `${e.s} segundos a ${n(e.c)} ${por}.`, mio || conmigo ? 1 : 0]; }
    return null;
  }
  /** Devuelve el mensaje nuevo, null para callarse, o undefined si todo sigue igual. */
  tick(dt) {
    const { R, me } = this, D = R.dire; if (!D) return; this.t += dt; if (me.out) return this.now ? this.now = null : undefined;
    for (; this.leido < D.log.length; this.leido++) { const q = this.de(D.log[this.leido]); if (q && (!me.done || q[1])) this.di(...q); }
    this.L = this.L.filter(q => this.t - q.t < (q.yo ? 14 : 6)); if (this.L.length && this.t >= this.libre) { const q = this.L.shift(); this.off = this.t + SHOW; this.libre = this.t + 2.6; return this.now = { icono: 'bandera', who: 'Dirección de carrera', solo: true, text: q.text }; }
    if (this.now && this.t > this.off) return this.now = null;
  }
}
/** El cartel de la pantalla: [clase, título, detalle], o nada. */
export function cartel(q, short, N = SANCION) {
  if (!q) return null; if (q.k === 'devuelve') return ['mal', `Devuelve el puesto a ${short(q.o)}`, `Te quedan ${q.d} s, o ${N.leve} segundos de sanción`]; if (q.k === 'sc') return ['sc', 'Coche de seguridad', 'En fila y sin adelantar']; if (q.k === 'entra') return ['sc', 'Última vuelta en fila', 'Se relanza en la línea de meta']; if (q.k === 'verde') return ['verde', 'Bandera verde', 'Ya se puede adelantar']; if (q.libre) return ['', 'Bandera amarilla', q.d > 15 ? `Peligro a ${q.d} metros` : 'Peligro: cuidado al pasar'];
  return ['', 'Bandera amarilla', q.d > 15 ? `Peligro a ${q.d} metros. No adelantes` : 'No adelantes']; }
