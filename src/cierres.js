// Zonas cerradas: antes de que nadie pise la pista para limpiar o atender un coche, los comisarios cortan medio carril con conos y lo avisan. Quien se mete en la zona o atropella a alguien queda descalificado. Los rivales levantan el pie y pasan por el hueco. Sin dependencias gráficas.
import { NORMAS, SANCION } from './normas.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Metros: lo que mide el embudo de conos antes de la zona, lo que se cierra por delante y por detrás del trabajo, lo más largo que se cierra de una vez, y el hueco que queda siempre para pasar. */
export const CIERRE = { embudo: 32, antes: 12, tras: 7, tramo: 55, hueco: 4.6, aviso: 260 };
/** Lo que se puede meter uno sin castigo (m y s), los segundos de cortesía desde que se ponen los conos, y los que dura la excusa si te han echado de un golpe. */
export const MANGA = { dentro: .45, tiempo: .28, cortesia: 6, golpe: 2.2 };
const PASA = 24, FRENA = 5.5, CONOS = 60; // m/s a los que pasan los rivales junto a la zona, y lo que frenan antes
export class Cierres {
  constructor(A) { this.A = A; this.R = A.R; this.T = A.T; this.L = []; this.conos = []; this.num = 0; this.mide = 0; }
  /** Metros de `a` a `b` por la pista, entre media vuelta atrás y media delante. */
  rel(a, b) { const L = this.T.len; return ((b - a + L * 1.5) % L) - L / 2; }
  /** ¿Viene alguien a menos de `d` metros, o está dentro? */
  viene(q, d) { return this.R.cars.some(c => { if (c.out || c.pit) return false; const g = this.rel(c.v.pr.s, q.s0); return g < d + Math.max(0, c.v.speed) * .6 && g > -(q.largo + 4); }); }

  // ---------- poner y quitar ----------
  /** Lo que hay que cerrar para trabajar en estos objetos: [{at, lat, b}] ya juntos. */
  traza(z, items) {
    const T = this.T, o = items[0].at, g = items.map(q => this.rel(o, q.at)), a = Math.min(...g), b = Math.max(...g), mid = T.at(o + (a + b) / 2).i, W = Math.min(...[a, (a + b) / 2, b].map(x => T.w[T.at((o + x + T.len) % T.len).i])), izq = Math.min(...items.map(q => q.lat - q.b)), der = Math.max(...items.map(q => q.lat + q.b)), aDer = izq + W, aIzq = W - der, boxes = T.lane[mid] ? T.pit.side : 0, side = boxes ? -boxes : aDer >= aIzq ? 1 : -1, hueco = side > 0 ? aDer : aIzq, x0 = Math.min(W - .15, Math.max(-W + CIERRE.hueco, hueco - W)); // x0: del eje a los conos, hacia el lado cerrado
    return { z, side, x0, W, s0: (o + a - CIERRE.antes + T.len) % T.len, largo: b - a + CIERRE.antes + CIERRE.tras, t: this.R.t, id: ++this.num, activo: true, libre: new Set(), dentro: [], avisado: [], multado: new Set(), conos: [] };
  }
  pon(q) {
    const T = this.T, R = this.R, pone = (g, x) => { if (q.conos.length >= CONOS) return; const s = (q.s0 + g + T.len) % T.len, p = T.at(s, q.side * x), k = { x: p.x, z: p.z, y: 0, vx: 0, vy: 0, vz: 0, i: p.i, g: T.project(p.x, p.z, p.i, this.A.pr).y, yaw: q.conos.length * 1.7, cae: 0, wc: 0, still: true, q, n: q.conos.length }; q.conos.push(k); this.conos.push(k); };
    { const s = (q.s0 + 1.5) % T.len, p = T.at(s, q.side * Math.min((q.x0 + q.W) / 2, q.x0 + 1.6)); q.senal = { x: p.x, z: p.z, y: 0, vx: 0, vy: 0, vz: 0, i: p.i, g: T.project(p.x, p.z, p.i, this.A.pr).y, yaw: Math.atan2(p.tz, p.tx), cae: 0, wc: 0, still: true, q, ancho: .75 }; }
    const fin = q.W + .3; for (let k = 0; k < 9; k++) { const u = k / 9; pone(-CIERRE.embudo * (1 - u), fin + (q.x0 - fin) * u); } for (let g = 0; g <= q.largo; g += 4) pone(g, q.x0); for (let k = 1; k <= 3; k++) pone(q.largo + k * 2.5, q.x0 + (fin - q.x0) * k / 3);
    for (const c of R.cars) if (this.esta(q, c.v) || c.v.pr.lat * q.side > q.x0 - .5 && Math.abs(this.rel(q.s0, c.v.pr.s)) < CIERRE.embudo + q.largo) q.libre.add(c); /* a quien le pilla dentro no se le castiga */ this.L.push(q); q.z.cierre = q; this.A.log.push({ k: 'cierra', q, z: q.z }); return q;
  }
  quita(q) { q.activo = false; if (q.z.cierre === q) q.z.cierre = null; this.L.splice(this.L.indexOf(q), 1); this.conos = this.conos.filter(k => k.q !== q); this.A.log.push({ k: 'abre', q, z: q.z }); }
  /** ¿Tiene el centro dentro de la zona? */
  esta(q, v) { const g = this.rel(q.s0, v.pr.s); return g > 0 && g < q.largo && v.pr.lat * q.side > q.x0 + MANGA.dentro; }
  /** Pide sitio para trabajar en `items`: devuelve el cierre si ya está puesto, o lo pone en cuanto no viene nadie. `urge`: segundos que lleva esperando. */
  pide(z, items, urge = 0) {
    const q = z.cierre; if (q) { if (items.every(i => { const g = this.rel(q.s0, i.at); return g > 0 && g < q.largo; })) return q; if (!this.viene(q, 45)) this.quita(q); return null; } const n = this.traza(z, items); if (this.L.some(o => o !== n && Math.abs(this.rel(o.s0, n.s0)) < 90 + o.largo && o.side !== n.side)) return null; // dos embudos seguidos, uno a cada lado, no hay quien los pase
    if (this.viene(n, urge > 45 ? 45 : urge > 20 ? 75 : 130)) return null; return this.pon(n);
  }

  // ---------- quién se la salta ----------
  step(dt) {
    for (const k of this.conos) this.cono(k, dt); for (const q of this.L) this.cono(q.senal, dt); if (!this.L.length) return; const R = this.R; for (const q of [...this.L]) for (const c of R.cars) {
      if (c.out || c.done || c.dq || c.pit || c.adios || c.v.sim.absent) continue; const n = c.idx, en = this.esta(q, c.v); if (!en) { q.dentro[n] = 0; if (q.libre.has(c) && c.v.pr.lat * q.side < q.x0 - .6) q.libre.delete(c); continue; } if (q.libre.has(c) || c.v.sim.tumbling || this.empujado(c)) continue;
      q.dentro[n] = (q.dentro[n] || 0) + dt; if (q.dentro[n] < MANGA.tiempo) continue; if (R.t - q.t < MANGA.cortesia) { if (!q.avisado[n] && (NORMAS[R.normas] || SANCION).zona) { q.avisado[n] = 1; this.A.log.push({ k: 'aviso', c, q }); } continue; } this.castiga(c, 'zona', q);
    }
  }
  /** Si acaban de darle un golpe, no es culpa suya. */
  empujado(c) { return this.R.t - Math.max(-9, ...c.touchAt.filter(t => t !== undefined)) < MANGA.golpe; }
  /** Lo que cuesta, según las normas elegidas: nada, unos segundos (una vez por zona cerrada) o quedar fuera de la carrera. */
  castiga(c, por, q) { const R = this.R, n = (NORMAS[R.normas] || SANCION)[por]; if (n === 'fuera') return this.descalifica(c, por); if (!n) return; if (q) { if (q.multado.has(c)) return; q.multado.add(c); } else { if (R.t - (c.multaAt ?? -99) < 15) return; c.multaAt = R.t; } R.dire?.sanciona(c, n, por); }
  /** Fuera de la carrera: `por`, «zona» o «atropello». Tú acabas aquí; un rival se aparta y se para. */
  descalifica(c, por) {
    if (c.dq || c.done || c.out) return; const R = this.R; c.dq = por; this.A.log.push({ k: 'descalifica', c, por }); if (!c.player) return this.A.retira(c); const v = c.v; c.adios = { s: v.pr.lat >= 0 ? 1 : -1, t: 0 }; c.done = c.out = c.retired = true; c.grua = false; c.place = R.cars.length + .5; c.total = R.t; c.outAt = R.t; v.sim.absent = true; R.state = 'end';
  }
  /** Un cono: quieto hasta que le dan; entonces salta, rueda y se queda tumbado. */
  cono(k, dt) {
    if (!k.still) { k.vy -= 9.81 * dt; k.y += k.vy * dt; k.x += k.vx * dt; k.z += k.vz * dt; if (k.y <= 0) { k.y = 0; k.vy = k.vy < -1 ? -k.vy * .35 : 0; const f = Math.exp(-dt * 2.6); k.vx *= f; k.vz *= f; k.wc *= f; } k.cae = Math.min(1, k.cae + dt * 5); k.yaw += k.wc * dt; const p = this.T.project(k.x, k.z, k.i, this.A.pr); k.i = p.i; k.g = p.y; const o = Math.abs(p.lat) - (p.lat < 0 ? p.bL : p.bR) + .3; if (o > 0) { const s = Math.sign(p.lat); k.x += p.tz * s * o; k.z -= p.tx * s * o; k.vx *= -.3; k.vz *= -.3; } if (Math.hypot(k.vx, k.vz) < .2 && !k.y) k.still = true; }
    for (const c of this.R.cars) { if (c.out || c.v.sim.absent) continue; const v = c.v, dx = k.x - v.x, dz = k.z - v.z; if (dx * dx + dz * dz > 10 || k.y > .8) continue; const f = v.sim.body.fwd, S = v.sim.params, u = dx * f.x + dz * f.z, w = -dx * f.z + dz * f.x; const m = k.ancho || .15; if (Math.abs(u) > S.halfLength + .15 || Math.abs(w) > S.halfWidth + m) continue; const [vx, vz] = v.world(), sp = Math.hypot(vx, vz); if (sp < 1 || k.pega > this.R.t) continue; k.pega = this.R.t + .5; const r = () => this.A.roll() - .5; k.still = false; k.vx = vx * (.7 + r() * .4) + r() * 3; k.vz = vz * (.7 + r() * .4) + r() * 3; k.vy = 1.2 + sp * .06 + r(); k.wc = r() * 24; if (!k.dado) { k.dado = true; this.A.log.push({ k: 'cono', c, q: k.q, x: k.x, z: k.z }); } }
  }

  /** Lo que hay que decirle a quien se acerca: por qué lado se pasa, a cuántos metros está y si ya está metido dentro. */
  ante(c) { const v = c.v, e = this.L.length && !c.pit && this.delante(c, Math.min(CIERRE.aviso, 60 + v.speed * 4)); if (!e) return null; const [q, d] = e; return { q, normas: this.R.normas, lado: q.side > 0 ? 1 : -1, d: Math.max(0, d - CIERRE.embudo), dentro: this.esta(q, v) && !q.libre.has(c) }; }

  // ---------- los rivales ----------
  /** El cierre que tiene por delante o al lado, si lo hay, y a cuántos metros empieza. */
  delante(c, d) { let best = null, n = d; for (const q of this.L) { const g = this.rel(c.v.pr.s, q.s0); if (g < n && g > -q.largo - 3) { n = g; best = q; } } return best && [best, n]; }
  lado(c, want, sp) { if (!this.L.length || c.pit || c.adios) return want; const e = this.delante(c, 40 + sp * 2.4); if (!e) return want; const [q] = e, lim = q.x0 - 1.45; return want * q.side > lim ? q.side * lim : want; }
  /** De qué velocidad no pasa: frena con tiempo para cruzar despacio junto a la gente. */
  tope(c) { if (!this.L.length || c.pit) return 1e3; const e = this.delante(c, 300); return e ? Math.sqrt(PASA * PASA + 2 * FRENA * Math.max(0, e[1] - 25)) : 1e3; }
}
