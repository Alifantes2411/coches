// Dirección de carrera: bandera amarilla donde hay un accidente, coche de seguridad si la pista queda cortada, y comisarios que revisan los toques y ponen sanciones de tiempo. Las mismas normas para ti y para los rivales. Sin dependencias gráficas.
import { roll } from './pronostico.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Metros de amarilla antes y después del accidente, por debajo de qué velocidad está parado un coche (m/s) y cuánto tiene que durar, lo menos que dura la bandera (s) y el ritmo con el que se pasa. */
export const BANDERA = { antes: 150, despues: 30, lento: 6.5, espera: 1.3, minimo: 6, ritmo: .88 };
/** Coche de seguridad: a cuánto va (m/s), a cuántos metros por delante del primero sale, lo que dura como poco y como mucho (s), y las vueltas que tienen que quedar para que merezca la pena. */
export const SEGURIDAD = { v: 25, sale: 240, minimo: 20, maximo: 80, quedan: 2.4, descanso: 80, coches: 5 };
/** Sanciones en segundos, lo que tardan en decidir, los avisos que se perdonan y el plazo para devolver un puesto. */
export const SANCION = { leve: 5, grave: 10, piensa: [5, 9], avisos: 2, devolver: 12, golpe: 2.8, fuerte: 6.5, salida: 32 };
export class Direccion {
  /** `R`: la carrera. `siempre`: el coche de seguridad sale en cuanto hay motivo, sin sorteo (para las pruebas). */
  constructor(R, siempre = false) { Object.assign(this, { R, siempre, T: R.T, log: [], zonas: [], casos: [], faltas: [], sc: null, mide: 0, ultimo: -99, num: 0, salidas: 0, antes: new Map(), pares: new Map() }); for (const c of R.cars) { c.pena = 0; c.avisos = 0; c.quieta = 0; } }
  apunta(k, q = {}) { this.log.push({ k, t: this.R.t, ...q }); }
  rel(a, b) { const L = this.T.len; return ((b - a + L * 1.5) % L) - L / 2; }
  corre(c) { return !c.done && !c.out && !c.pit && !c.adios && !c.v.sim.absent; }

  // ---------- banderas ----------
  /** La amarilla que hay donde está ese coche, o justo delante si se da `extra`. */
  amarilla(c, extra = 0) { const s = c.v.pr.s; for (const z of this.zonas) { const g = this.rel(s, z.s); if (g < BANDERA.antes + extra && g > -BANDERA.despues - z.largo) return z; } return null; }
  /** ¿Está prohibido adelantar donde está? */
  quieto(c, extra = 0) { return !!this.sc || !!this.zonas.length && !!this.amarilla(c, extra); }
  /** Está parado en la pista, o casi. */
  clavado(c) { return c.quieta > .3 || c.v.vx < 6 && this.R.t > 14; }
  /** A quién sí se puede pasar aunque haya bandera: al que está parado, averiado, fuera de la pista o en boxes. */
  vale(o) { return !this.corre(o) || !!o.limp || o.v.vx < 9 || Math.abs(o.v.pr.lat) > this.T.w[o.v.pr.i] + .2; }
  banderas(dt) {
    const { R } = this, A = R.averias, ve = new Set(); if (R.t < 14) return;
    for (const c of R.cars) { const v = c.v, W = this.T.w[v.pr.i], cerca = Math.abs(v.pr.lat) < W + 3; c.quieta = !c.pit && !c.done && !v.sim.absent && cerca && v.speed < BANDERA.lento ? c.quieta + dt : 0; if (c.quieta > BANDERA.espera || c.out && !v.sim.absent && cerca && !c.done) this.pon('c' + c.idx, v.pr.s, c, ve, Math.abs(v.pr.lat) < W - .4); }
    if (A) { for (const z of A.zonas) if (z.k === 'coche' && !z.limpia && !z.c.v.sim.absent) { const v = z.c.v, W = this.T.w[v.pr.i]; if (Math.abs(v.pr.lat) < W + 3) this.pon('c' + z.c.idx, v.pr.s, z.c, ve, Math.abs(v.pr.lat) < W - .4); } for (const q of A.cierres.L) this.pon('q' + q.id, q.s0, q.z.c, ve, true, q.largo); }
    for (const z of [...this.zonas]) { if (ve.has(z.id)) { z.visto = R.t; continue; } if (R.t - z.t > BANDERA.minimo && R.t - z.visto > 1.5) { this.zonas.splice(this.zonas.indexOf(z), 1); if (!this.sc && !this.zonas.some(o => Math.abs(this.rel(o.s, z.s)) < 160)) this.apunta('verde', { z }); } }
  }
  pon(id, s, c, ve, dentro, largo = 0) { ve.add(id); let z = this.zonas.find(q => q.id === id); if (!z) { z = { id, s, c, t: this.R.t, visto: this.R.t, largo, dentro: 0 }; const cerca = this.zonas.some(o => Math.abs(this.rel(o.s, s)) < 120); this.zonas.push(z); if (!this.sc && !cerca) this.apunta('amarilla', { z, c }); } z.s = s; z.largo = largo; z.dentro = dentro ? z.dentro + .1 : 0; }

  // ---------- adelantar cuando no se puede ----------
  pasos() {
    const { R } = this, V = R.cars.filter(c => this.corre(c)); for (const a of V) for (const b of V) if (a.idx < b.idx) { const k = a.idx * 32 + b.idx, g = a.v.prog - b.v.prog, w = this.antes.get(k); if (Math.abs(g) < 2) continue; const s = Math.sign(g); this.antes.set(k, s); if (w === undefined || w === s || Math.abs(g) > 70) continue; const [c, o] = s > 0 ? [a, b] : [b, a]; this.faltas = this.faltas.filter(f => { if (f.c !== o || f.o !== c) return true; if (o.player || c.player) this.apunta('devuelto', { c: o, o: c }); return false; }); const z = this.sc ? null : this.amarilla(c); if (!this.sc && (!z || R.t - z.t < 3) || this.vale(o) || R.t < 14 || this.sc && R.t - this.sc.t < 5 || this.faltas.some(f => f.c === c && f.o === o)) continue; if (this.zonas.length && !this.sc && !this.amarilla(o)) continue; this.faltas.push({ c, o, t: R.t, hasta: R.t + SANCION.devolver }); if (c.player || o.player) this.apunta('devuelve', { c, o }); }
    this.faltas = this.faltas.filter(f => { if (!this.corre(f.c) && !f.c.done || this.vale(f.o)) return false; if (R.t < f.hasta && !f.c.done) return true; this.sanciona(f.c, SANCION.leve, 'bandera', f.o); return false; });
  }

  // ---------- comisarios ----------
  /** Un toque entre dos coches: si es serio, lo apuntan para mirarlo. */
  toque(a, b, fuerza) {
    const { R } = this; if (fuerza < SANCION.golpe || !this.corre(a) || !this.corre(b) || this.clavado(a) || this.clavado(b) || R.t < SANCION.salida && fuerza < SANCION.fuerte) return; const k = Math.min(a.idx, b.idx) * 32 + Math.max(a.idx, b.idx); if (R.t - (this.pares.get(k) ?? -99) < 9) { const q = this.casos.find(q => q.k === k); if (q) q.fuerza = Math.max(q.fuerza, fuerza); return; } this.pares.set(k, R.t);
    const c = this.culpa(a, b), o = c === a ? b : a, n = ++this.num, [p0, p1] = SANCION.piensa; this.casos.push({ k, c, a, b, o, fuerza, t: R.t, hasta: R.t + p0 + (p1 - p0) * roll(n * 31 + k, 5), pos: o.pos, v: o.v.speed, min: o.v.speed }); if (c && (a.player || b.player) && fuerza > 3) this.apunta('investiga', { c, a, b });
  }
  /** De quién es la culpa, o nadie si es un lance de carrera: del que venía detrás, del que se echó encima del otro o del que volvía a la pista sin mirar. */
  culpa(a, b) {
    const g = this.rel(a.v.pr.s, b.v.pr.s), [back, front] = g > 0 ? [a, b] : [b, a], fuera = c => Math.abs(c.v.pr.lat) > this.T.w[c.v.pr.i] - .2, d = front.v.pr.lat - back.v.pr.lat, hacia = (c, s) => c.side * s; // `side`: lo que se mueve de lado
    if (fuera(front) !== fuera(back)) { const c = fuera(front) ? front : back, o = c === front ? back : front; if (hacia(c, Math.sign(o.v.pr.lat - c.v.pr.lat)) > .6) return c; }
    if (Math.abs(g) > 2.9 + Math.max(0, a.v.p.half + b.v.p.half - 3.9)) { if (Math.abs(d) > .7 && hacia(front, -Math.sign(d)) > 2.4) return front; return back.v.vx - front.v.vx > .8 || front.v.vx < back.v.vx + 3 ? back : null; }
    const s = Math.sign(b.v.pr.lat - a.v.pr.lat) || 1, va = hacia(a, s), vb = hacia(b, -s); return Math.abs(va - vb) < 1.2 ? null : va > vb ? a : b;
  }
  revisa() {
    const { R } = this; this.casos = this.casos.filter(q => {
      q.min = Math.min(q.min, q.o.v.speed); if (R.t < q.hasta && !q.a.done && !q.b.done) return true; const mio = q.a.player || q.b.player; if (!q.c) { if (mio && q.fuerza > 3.4) this.apunta('lance', q); return false; }
      const pierde = q.o.pos > q.pos || q.o.out || q.min < q.v * .45, peor = q.o.out || q.o.v.sim.tumbling || q.fuerza > SANCION.fuerte && pierde; if (peor) this.sanciona(q.c, SANCION.grave, 'toque', q.o); else if (pierde && q.fuerza > SANCION.golpe + .5 || q.fuerza > SANCION.fuerte) this.sanciona(q.c, SANCION.leve, 'toque', q.o); else if (++q.c.avisos > SANCION.avisos) { q.c.avisos = 0; this.sanciona(q.c, SANCION.leve, 'avisos', q.o); } else if (q.c.player) this.apunta('aviso', { c: q.c, o: q.o, n: q.c.avisos }); else if (q.o.player) this.apunta('lance', q); return false; });
  }
  sanciona(c, s, por, o) { if (c.out) return; c.pena += s; if (c.done) c.total += s; this.apunta('sancion', { c, o, s, por }); }
  /** Cuándo acaba la carrera cada uno, con sus sanciones: a quien le falta poco se le cuenta a su ritmo. */
  meta(c) { return c.done ? c.total : this.R.t + Math.max(0, this.R.laps * this.T.len - c.v.prog) / Math.max(12, c.v.prog / Math.max(1, this.R.t)) + c.pena; }

  // ---------- coche de seguridad ----------
  /** ¿Hace falta? La pista está cortada, quedan vueltas y no acaba de salir otro. */
  hace() { const { R } = this, a = R.order?.[0]; if (this.sc || !a || this.T.data.rally || R.cars.filter(c => this.corre(c)).length < SEGURIDAD.coches || R.t < 20 || R.t - this.ultimo < SEGURIDAD.descanso || R.laps - a.v.prog / this.T.len < SEGURIDAD.quedan) return false; if (this.salidas >= (R.laps >= 12 ? 2 : 1)) return false; return this.zonas.some(z => z.dentro > 4.5 && roll(z.id.length * 97 + Math.round(z.s0 ??= z.s), 9) < (this.siempre ? 1 : z.id[0] === 'c' ? .62 : .30)) || this.zonas.filter(z => z.id[0] === 'c').length > 2; } // con los conos puestos suele bastar la amarilla
  saca() { const a = this.R.order.find(c => this.corre(c) && !this.clavado(c)); if (!a) return; const L = this.T.len, s = a.v.prog + SEGURIDAD.sale; this.sc = { fase: 'sale', prog: s, s: (s % L + L) % L, v: SEGURIDAD.v, t: this.R.t, lat: 0, luces: true, dentro: true }; this.salidas++; this.apunta('sc'); }
  seguridad(dt) {
    const q = this.sc, { R, T } = this, a = R.order.find(c => this.corre(c) && !this.clavado(c)); if (!a) { this.sc = null; return; } const L = T.len, i = Math.floor(q.s / T.ds) % T.N, prof = R.cars.find(c => c.ai?.prof)?.ai.prof, d = q.prog - a.v.prog, curva = prof ? prof[i] * .64 : 20;
    let v = Math.min(SEGURIDAD.v * (R.weather.wet > .4 ? .85 : 1), curva); if (q.fase === 'entra') v = Math.min(37, prof ? prof[i] * .84 : 26); /* la última vuelta la da más deprisa, para que no se enfríen las gomas */ if (q.fase === 'fuera') { const Q = T.pit, p = q.s > L / 2 ? q.s - L : q.s; v = Math.min(44, prof ? prof[i] * .92 : 30, Q && !Q.kerbside && p > -900 && p < Q.end ? Math.sqrt(Q.limit * Q.limit + 11 * Math.max(0, Q.wall - p)) : 99); } else if (d < 12) v = Math.max(v, Math.min(a.v.vx + 2, curva * 1.35)); q.v += clamp(v - q.v, -7 * dt, 4.5 * dt); q.prog += q.v * dt; q.s = (q.prog % L + L) % L; const Q = T.pit, p = q.s > L / 2 ? q.s - L : q.s, calle = q.fase === 'fuera' && Q && !Q.kerbside && p > Q.enter - 12 && p < Q.end, l0 = q.lat, ir = (calle ? Q.side * Q.fast : T.racing.off[i]) - q.lat, k = calle ? Math.min(10, 1 + Math.abs(ir) * 1.9) : 1.6; q.lat += clamp(ir, -k * dt, k * dt); q.giro = (q.giro || 0) + (Math.atan2((q.lat - l0) / dt, Math.max(5, q.v)) - (q.giro || 0)) * Math.min(1, dt * 5);
    if (q.fase === 'sale' && d < 40) { q.fase = 'fila'; } if (q.fase === 'sale' && d < -20) { q.prog = a.v.prog + 60; }
    if (q.fase === 'fila') { const V = R.cars.filter(c => this.corre(c) && !c.limp && !this.clavado(c)), z = Math.min(...V.map(c => c.v.prog)), junta = a.v.prog - z < 17 * V.length + 40, limpia = !this.zonas.length, dura = R.t - q.t; if (dura > SEGURIDAD.minimo && limpia && junta || dura > SEGURIDAD.maximo) { const n = Math.ceil((a.v.prog + 160) / L); q.fase = 'entra'; q.linea = n * L; q.luces = false; this.apunta('entra'); } } // entra al acabar la vuelta: verde en la línea de meta
    if (q.fase === 'entra' && q.linea - q.prog < (Q && !Q.kerbside ? Math.max(170, 170 - Q.enter) : 170)) q.fase = 'fuera'; if (q.fase === 'fuera' && (calle ? p > Q.wall + 45 : !Q || Q.kerbside ? d > 130 || q.prog > q.linea - 6 : q.prog > q.linea - 6)) q.dentro = false; /* se mete en la calle de boxes, o se pierde de vista donde no la hay */ if (q.linea && a.v.prog >= q.linea) { this.sc = null; this.ultimo = R.t; this.antes.clear(); this.apunta('relanza'); }
  }
  /** El coche del jugador frena solo, lo justo, si se echa encima del coche de seguridad: no se le puede embestir ni adelantar. */
  freno(c, u) { const q = this.sc; if (!q?.dentro || c.pit) return u; const d = this.rel(c.v.pr.s, q.s); if (d < -4 || d > 100) return u; const e = c.v.vx - q.v - Math.max(0, d - 9) * .33; return e > 0 ? { ...u, throttle: 0, brake: Math.max(u.brake || 0, clamp(.08 + e * .11, 0, .85)) } : u; }
  /** Lo deprisa que puede ir un rival detrás del coche de seguridad: se coloca en la fila, a su distancia, y no adelanta. `suyo`: el ritmo que llevaría. */
  fila(c, suyo) {
    const q = this.sc; if (!q || !this.corre(c)) return suyo; const { R } = this; let o = null, g = 1e9; for (const p of R.cars) if (p !== c && this.corre(p) && !p.limp && !this.clavado(p)) { const d = p.v.prog - c.v.prog; if (d > 0 && d < g) { g = d; o = p; } } const sp = c.v.vx, sitio = (q.fase === 'fuera' ? 5 + .16 * sp : 7 + .30 * sp) + 4.4;
    if (!o) return q.dentro ? Math.min(suyo * .84, Math.max(8, q.v + (q.prog - c.v.prog - 24) * .32)) : Math.min(suyo, q.linea - c.v.prog > 120 ? 26 : 99); // el primero sigue al coche de seguridad y, cuando se va, elige cuándo tirar
    return Math.min(suyo * (g > 70 ? .99 : .90), Math.max(4, o.v.vx + clamp((g - sitio) * .38, -9, g > 90 ? 30 : 9)));
  }

  /** `dt`: un paso de la física. */
  step(dt) { if (this.sc) this.seguridad(dt); if ((this.mide -= dt) > 0) return; this.mide = .1; if (this.R.state === 'race' || this.R.state === 'end') { this.banderas(.1); this.pasos(); this.revisa(); if (this.hace()) this.saca(); } }
  /** Lo que hay que enseñar a un coche: {k: 'sc' | 'entra' | 'devuelve' | 'amarilla', d, o}, lo más importante primero, o nada. */
  ante(c) { const f = this.faltas.find(q => q.c === c); if (f) return { k: 'devuelve', o: f.o, d: Math.max(0, Math.ceil(f.hasta - this.R.t)) }; if (this.sc) return { k: this.sc.fase === 'entra' || this.sc.fase === 'fuera' ? 'entra' : 'sc', d: 0 }; const z = this.amarilla(c, 160); return z && z.c !== c ? { k: 'amarilla', d: Math.max(0, Math.round(this.rel(c.v.pr.s, z.s) / 10) * 10), o: z.c } : null; }
}
