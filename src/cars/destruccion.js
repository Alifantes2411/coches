// Destrucción de los coches 3D: mueve los vértices de verdad a partir de cada golpe (punto, dirección, fuerza y forma de lo golpeado) y los va acumulando.
//  · El campo de deformación es continuo en el espacio del coche: chapa, cantos y forros se mueven juntos y no se abren huecos por dentro.
//  · La chapa no se estira: lo que se acorta sale en pliegues y en bultos hacia fuera; el capó se dobla por su línea; el morro y la zaga absorben y el habitáculo aguanta.
//  · Faros, ruedas, motor y retrovisores no se arrugan: se mueven enteros, se tuercen, se rompen o se caen. Paragolpes, puertas, capó y portón se descuadran, cuelgan o se abren.
// El cálculo de vértices va en un Worker (deforma3d.js): aquí se manda el golpe, se reciben las mallas y se suben a la tarjeta poco a poco. Sin Worker trabaja igual, en el propio hilo.
// Vale para el coche completo (Coche3D) y para los ligeros (CocheLigero). Antes de la primera carrera: `const puerto = await preparaHilo()` y pasar `{ puerto }`.
import * as THREE from 'three';
import { nucleo, puertoAqui, preparaHilo } from './deforma3d.js';
export { preparaHilo };

const { abs, min, max, sqrt, exp, floor, hypot, sign, PI } = Math, { en, giro, AZAR, cl, sm } = nucleo(() => {});

/** Formas de lo golpeado: medio ancho y medio alto de la cara que empuja (m) y cuánto se hunde por la misma fuerza. */
export const FORMAS = { muro: { a: 9, b: 9, k: 1 }, coche: { a: .85, b: .34, k: .95 }, poste: { a: .13, b: 9, k: 1.35 }, esquina: { a: .10, b: .40, k: 1.18, cuña: .85 }, bordillo: { a: .6, b: .08, k: .5 } };
const LUNA = /^Glass_/, V = new THREE.Vector3(), V2 = new THREE.Vector3(), Q = new THREE.Quaternion(), M4 = new THREE.Matrix4(), OUT = new Float64Array(5), EJE = (x, y, z, a) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(x, y, z), a);
/** Tope por fotograma entre todos los coches: bytes que se suben a la tarjeta y milisegundos de recogida. Lo que no quepa espera al siguiente. */
export const CUPO = { bytes: 700 * 1024, ms: 1.5 }; let gastado = 0, desde = 0, pendiente = false, serie = 0; const gasta = n => { gastado += n; if (!pendiente) { pendiente = true; desde = performance.now(); queueMicrotask(() => { gastado = 0; pendiente = false; }); } };

export class Destruccion {
  /** @param coche Coche3D o CocheLigero. @param o puerto (de `preparaHilo`; si falta, calcula aquí mismo), ficha, mundo (grupo donde caen las piezas), alRomper(tipo, pieza, punto), alSoltar(pieza, objeto), suelo(x, z) o plano() ({ p, n } del suelo bajo el coche al soltarse la pieza), velocidad (vector o función que lo dé).
   *  ruedas: false, si las tuerce la física; lunas: false, si los cristales los rompe quien llama. `coche.extras`: [{ pieza, malla }], mallas añadidas que siguen a su pieza */
  constructor(coche, o = {}) {
    this.coche = coche; this.ligero = !!coche.cuerpo; const F = this.f = o.ficha ?? coche.ficha, m = F.medidas; this.o = o; this.puerto = o.puerto ?? puertoAqui(); this.c = ++serie; this.bases = {}; this.puerto.oyentes[this.c] = r => { if (r.base) this.bases[r.k] = r.base; if (r.e === this.epoca) this.llega.push(r); };
    const H = F.piezas?.Hood, piv = coche.pivotes?.Hood, zh = H?.pivote[2] ?? piv?.position.z ?? m.batalla / 2 - .5;
    this.m = { F: m.morro, B: m.zaga, W: m.ancho / 2, eje: m.batalla / 2, R: m.radio_rueda, alto: m.alto, zCab: zh + .02, cintura: H?.pivote[1] ?? piv?.position.y ?? m.alto * .66 };
    this.Lf = max(.62, this.m.F - this.m.zCab + .12); this.Lr = max(.62, (-this.m.eje + .22) - this.m.B); this.mallas = []; this.caja = {}; this.epoca = 0; this.registradas = 0; this.limpio();
    const mete = (malla, trozos) => { const g0 = malla.geometry; this.mallas.push({ k: this.mallas.length, malla, g0, g: null, trozos }); const P = g0.attributes.position.array; for (const t of trozos) { const c = this.caja[t.pieza] ??= [9, 9, 9, -9, -9, -9], n = t.nv < 0 ? P.length / 3 : t.nv; for (let i = t.v * 3; i < (t.v + n) * 3; i += 3) for (let k = 0; k < 3; k++) { const v = P[i + k] + t.off[k]; if (v < c[k]) c[k] = v; if (v > c[k + 3]) c[k + 3] = v; } } };
    if (this.ligero) for (const me of coche.cuerpo) mete(me, me.userData.tramos.map(t => ({ ...t, off: [0, 0, 0] }))); else for (const p of Object.values(coche.piezas)) if (!/^(Tire|Rim)/.test(p.nombre)) for (const me of p.mallas) mete(me, [{ pieza: p.nombre, v: 0, nv: -1, i: 0, ni: -1, off: p.centro.toArray() }]);
    for (const { pieza, malla, tramos } of coche.extras ?? []) if (malla.geometry.index.count) mete(malla, this.ligero ? (tramos ?? malla.userData.tramos).map(t => ({ ...t, off: [0, 0, 0] })) : [{ pieza, v: 0, nv: -1, i: 0, ni: -1, off: coche.piezas[pieza].centro.toArray() }]);
    const h = this.caja.Hood ?? [-.7, .8, .8, .7, 1, 1.8]; this.capo = { z0: h[2], z1: h[5] }; this.puerto.envia({ t: 'coche', c: this.c, m: this.m, caja: this.caja, capo: this.capo, ligero: this.ligero });
  }
  limpio() { this.golpes = []; this.usado = {}; this.sueltas = new Set(); this.volando = []; this.colgando = []; this.cola = []; this.llega = []; this.enCurso = null; this.marcos = {}; this.rotas = {}; this.torcida = {}; }
  /** ¿Queda algo por calcular o por subir? */
  get ocupado() { return !!(this.enCurso || this.cola.length || this.llega.length); }
  /** Manda al Worker las mallas de partida, por trozos de `ms`. Hay que llamarla en la parrilla hasta que devuelva true; si no, lo hace de golpe el primer choque. */
  calienta(ms = 2) {
    const t0 = performance.now();
    while (this.registradas < this.mallas.length) {
      const q = this.mallas[this.registradas++], a = q.g0.attributes, copia = x => x.array.slice(), pin = /^Paint/.test(q.malla.material.name), refina = !this.ligero && pin, N = copia(a.normal), P = copia(a.position), d = { k: q.k, P0: P, Nq: N, esc: N.BYTES_PER_ELEMENT === 1 ? 127 : 32767, I: q.g0.index.array.slice(), refina, vidrio: q.malla.material.name === 'Glass', trozos: q.trozos.map(t => ({ pieza: t.pieza, v: t.v, nv: t.nv, off: t.off, metal: !/^Bumper|^SideMirror/.test(t.pieza) })) }; if (refina) { d.U = copia(a.uv); d.C = copia(a.color); if (a.fab) d.F = copia(a.fab); }
      this.puerto.envia({ t: 'malla', c: this.c, q: d }, [P.buffer, N.buffer, d.I.buffer, ...(refina ? [d.U.buffer, d.C.buffer] : []), ...(d.F ? [d.F.buffer] : [])]); if (performance.now() - t0 > ms) return this.registradas === this.mallas.length;
    } return true;
  }
  /** Malla deformada recibida: cambia los datos de la geometría propia (la de fábrica se queda para reparar). */
  sube(r) {
    const q = this.mallas[r.k], at = (x, s, z) => new THREE.BufferAttribute(x, s, z); let g = q.g;
    if (!g) {
      g = q.g = new THREE.BufferGeometry(); const a = q.g0.attributes, b = this.bases[r.k]; delete this.bases[r.k]; g.setAttribute('position', at(r.P, 3)); g.setAttribute('normal', at(r.N, 4, true)); g.setAttribute('dano', at(r.D, 4, true)); for (const k in a) if (!g.attributes[k]) g.setAttribute(k, a[k]); if (b) { g.setAttribute('uv', at(b.U, 2)); g.setAttribute('color', at(b.C, 4, true)); if (b.F) g.setAttribute('fab', at(b.F, 4)); } g.setIndex(b ? at(b.I, 1) : this.ligero ? at(q.g0.index.array.slice(), 1) : q.g0.index);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...(this.ligero ? [0, .7, 0] : [0, 0, 0])), 9); if (b) gasta(b.U.byteLength + b.C.byteLength + b.I.byteLength);
    } else if (q.prestada) { q.prestada = false; g.setAttribute('position', at(r.P, 3)); g.setAttribute('normal', at(r.N, 4, true)); g.setAttribute('dano', at(r.D, 4, true));
    } else for (const [k, x] of [['position', r.P], ['normal', r.N], ['dano', r.D]]) { g.attributes[k].array = x; g.attributes[k].needsUpdate = true; }
    if (q.malla.geometry !== g) q.malla.geometry = g; gasta(r.P.byteLength + r.N.byteLength + r.D.byteLength);
  }
  /** Recoge lo que ha terminado el Worker, hasta agotar el cupo del fotograma, y manda lo siguiente de la cola. */
  recoge(todo) {
    for (;;) {
      while (this.llega.length) {
        gasta(0); if (!todo && (gastado > CUPO.bytes || performance.now() - desde > CUPO.ms)) return; const r = this.llega.shift();
        if (r.t === 'malla') this.sube(r); else if (r.t === 'sale') this.saleLigera(r); else if (r.t === 'fin') { const o = this.enCurso; this.enCurso = null; if (o?.fin) o.fin(r); }
      }
      if (this.enCurso || !this.cola.length) return; const o = this.enCurso = this.cola.shift(); this.calienta(1e9); o.envia(); if (!this.puerto.directo) return;
    }
  }
  /** Solo en el propio hilo: termina todo lo pendiente ahora. */
  vacia() { this.recoge(true); }

  // ------------------------------------------------------------------ golpes
  /** Prepara un golpe. Todo en ejes del coche (x izquierda, y arriba, z delante). */
  campo({ punto, direccion, dv, forma = 'muro' }) {
    const S = typeof forma === 'string' ? { ...FORMAS[forma] } : { ...FORMAS[forma.tipo ?? 'muro'], ...forma }, d = V.fromArray(direccion).normalize(), n = d.toArray(), m = this.m; let [ux, uz] = [n[2], -n[0]]; const l = hypot(ux, uz) || 1; ux /= l; uz /= l; if (hypot(n[0], n[2]) < .2) { ux = 1; uz = 0; }
    const fr = abs(n[2]), la = abs(n[0]), ve = abs(n[1]), leve = 1 - sm(1.5, 6, dv);     // un toque lento apoya solo una esquina y apenas marca
    const zona = `${fr > la ? (n[2] < 0 ? 'F' : 'T') : (n[0] < 0 ? 'I' : 'D')}${fr > la ? Math.round(cl(punto[0] / m.W, -1, 1) * 1.4) : Math.round(punto[2] / m.eje)}`; if (S.a < 2) S.a *= 1 - .45 * leve; if (S.b < 2) S.b *= 1 - .45 * leve;
    const Lz = n[2] < 0 ? this.Lf : this.Lr, L0 = 1 / sqrt((fr / Lz) ** 2 + (la / .62) ** 2 + (ve / .50) ** 2 + 1e-9);
    const base = max(0, dv - 1.1) * (1 - .68 * leve) * (fr * .036 * (n[2] < 0 ? 1 : .92) + la * .0225 + ve * .020) * S.k, prev = this.usado[zona] ?? 0, tot = min(L0 * .74, hypot(prev, base)), D = max(0, tot - prev);
    return { n, u: [ux, 0, uz], c: [...punto], D, L: max(.30, L0 - prev * .55), S, zona, tot, dv, fr, la, ve, front: n[2] < 0, s0: 0, a0: S.a0 ?? 0, lu: .13 + .07 * (1 - leve) + D * .42, lv: S.b < 2 ? .15 + .07 * (1 - leve) + D * .30 : 9, prev, fase: (this.golpes.length * 2.399) % 6.28 };
  }
  /** Un choque. `mudo`: es un golpe que ya pasó (otro nivel de detalle, partida guardada): deja su marca, pero nada sale volando ni se balancea. { punto, direccion, dv (cambio de velocidad en m/s), forma: 'muro' | 'coche' | 'poste' | 'esquina' | { tipo, a, b, a0 } } */
  golpe(q) {
    let C; this.cola.push({ envia: () => {
      C = this.campo(q); C.mudo = !!q.mudo; const g = { punto: [...q.punto], direccion: [...q.direccion], dv: q.dv, forma: q.forma ?? 'muro' }; this.golpes.push(g); this.usado[C.zona] = C.tot;
      if (C.D < .002) this.puerto.envia({ t: 'roce', c: this.c, q: { punto: g.punto, direccion: C.n, largo: .3, alto: .10, fuerza: min(.25, q.dv * .05) }, fuera: [...this.sueltas] }); else this.puerto.envia({ t: 'golpe', c: this.c, C, fuera: [...this.sueltas] });
    }, fin: r => { if (r.roce) return; C.s0 = r.s0; Object.assign(this.marcos, r.marcos); for (const [p, g] of r.rotas) this.avisa(p, g); this.piezas(C); } }); this.recoge(this.puerto.directo && !q.poco);
  }
  /** Roce: rasca la pintura a lo largo de la dirección de marcha y deja una hendidura larga y poco honda. { punto, direccion (hacia dentro del coche), largo, alto, fuerza 0..1 } */
  roce({ punto, direccion, largo = 1.2, alto = .10, fuerza = .6, mudo = false }) {
    const n = V.fromArray(direccion).normalize().toArray(); this.cola.push({ envia: () => { this.golpes.push({ roce: 1, punto: [...punto], direccion: [...direccion], largo, alto, fuerza }); this.puerto.envia({ t: 'roce', c: this.c, q: { punto: [...punto], direccion: n, largo, alto, fuerza }, fuera: [...this.sueltas] }); }, fin: () => {
      this.ops = []; for (const p of ['SideMirror_L', 'SideMirror_R']) { const b = this.caja[p]; if (b && fuerza > .45 && abs(n[0]) > .6 && (b[0] + b[3]) * n[0] < 0 && abs((b[2] + b[5]) / 2 - punto[2]) < largo / 2 + .3) this.suelta(p, { n, dv: 4, mudo }); } this.manda();
    } }); this.recoge(this.puerto.directo);
  }
  /** Manda de una vez lo que se haya pedido sobre los vértices (roturas, piezas de un coche ligero que se mueven o se desprenden). */
  manda() { const L = this.ops; this.ops = null; if (L?.length) this.cola.unshift({ envia: () => this.puerto.envia({ t: 'ops', c: this.c, L }) }); }
  op(...a) { if (this.ops) this.ops.push(a); else { this.ops = [a]; this.manda(); this.recoge(this.puerto.directo); } }
  avisa(n, g, p = n) { const antes = this.rotas[n] ?? 0; if (antes >= g) return false; this.rotas[n] = g; if (antes < .5 && g >= .5) { const b = this.caja[p]; this.o.alRomper?.(LUNA.test(p) ? 'cristal' : 'optica', p, [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], b); } return true; }
  /** Rompe una óptica o una luna. `g` 0..1. Las ventanillas de atrás de un tres puertas son una sola pieza: con «:L» o «:R» se rompe solo la de ese lado. */
  rompe(n, g) { const [p, l] = n.split(':'); if (this.caja[p] && this.avisa(n, g, p)) this.op('rompe', p, g, l ? l === 'L' ? 1 : -1 : 0); }
  /** El retrovisor cede: se pliega hacia atrás, se descuelga un poco y se le raja el espejo. El siguiente golpe se lo lleva. */
  pliega(p, mudo) {
    if (this.sueltas.has(p) || this.torcida[p]) return; const b = this.caja[p], s = p.endsWith('L') ? 1 : -1, ang = .65 + .5 * AZAR[(this.golpes.length * 31 + 9) & 4095], an = [s > 0 ? b[0] : b[3], b[1] + .04, (b[2] + b[5]) / 2]; this.rotas[p] = 1; this.o.alRomper?.('espejo', p);
    if (this.ligero) { this.torcida[p] = { meta: ang }; this.mueve(p, an, EJE(0, s, 0, ang).multiply(EJE(0, 0, -s, ang * .5))); return; }
    const o = this.coche.pivotes[p]; if (!o) return; const c = { p, a: 0, v: 5, meta: ang, k: 60, c: 5, ancla: this.enPadre(o, an), eje: [0, s, 0], eje2: [0, 0, -s], ya: mudo }; this.torcida[p] = c; this.colgando.push(c); if (mudo) this.mece(0);
  }
  /** El mismo punto del coche, visto desde la pieza de la que cuelga `o`: el retrovisor va en la puerta, no en el chasis. */
  enPadre(o, [x, y, z]) { for (let p = o.parent; p && p !== this.coche.raiz; p = p.parent) { const r = p.userData.reposo?.p ?? p.position; x -= r.x; y -= r.y; z -= r.z; } return [x, y, z]; }
  mueve(p, c, q, T = [0, 0, 0]) { this.op('mueve', p, [...c], T, q.toArray()); }
  /** Consecuencias del golpe en cada pieza: cierres que saltan, paragolpes que cuelgan, ruedas torcidas, cristales. */
  piezas(C) {
    this.ops = []; const m = this.m, K = this, lunas = this.o.lunas !== false, hay = (x, y, z) => { en(K, C, x, y, z, x, y, z, true, OUT); return hypot(OUT[0], OUT[1], OUT[2]); }, cen = p => { const b = this.caja[p]; return b && [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2]; }, az_ = i => AZAR[(this.golpes.length * 31 + i * 7) & 4095];
    // paragolpes
    for (const [p, z, s] of [['Bumper_Front', m.F, 1], ['Bumper_Rear', m.B, -1]]) { if (!this.caja[p]) continue; const h = [hay(m.W * .7, .45, z - s * .12), hay(-m.W * .7, .45, z - s * .12), hay(0, .45, z - s * .05)], mx = max(...h); if (mx > .36 || (this.torcida[p] && mx > .16)) this.suelta(p, C); else if (mx > .135) this.cuelga(p, h[0] > h[1] ? 1 : -1, s, .06 + .20 * sm(.13, .36, mx), C.mudo); }
    // capó y portón: salta el cierre
    if (this.caja.Hood) { const h = hay(0, m.cintura - .1, this.capo.z1 - .02); if (C.front && h > .14) this.entreabre('Hood', cl(.04 + (h - .06) * .36 + az_(1) * .05, 0, .38), C.mudo); }
    if (this.caja.Trunk_Lid) { const b = this.caja.Trunk_Lid, h = hay(0, b[1] + .1, b[2] + .03); if (!C.front && C.fr > .5 && h > .15) this.entreabre('Trunk_Lid', cl(.05 + (h - .08) * .75 + az_(2) * .10, 0, .7), C.mudo); }
    // puertas y sus lunas: solo estalla la del sitio golpeado, y con un golpe fuerte
    for (const p of ['Door_FL', 'Door_FR', 'Door_RL', 'Door_RR']) { const b = this.caja[p]; if (!b) continue; const lx = p.endsWith('L') ? b[3] : b[0], h = max(hay(lx, .55, b[2] + .1), hay(lx, .6, (b[2] + b[5]) / 2), hay(lx, .55, b[5] - .1)), del = C.fr > .5 ? h * .9 : h; if (h > .42 && C.la > .6) this.suelta(p, C); else if (del > .18) this.entreabre(p, cl(.02 + del * .42 * az_(p.charCodeAt(5)) + .03, 0, .5), C.mudo); else if (del > .03) this.descuadra(p, del); if (lunas && C.la > .35 && h > .21 && C.dv > 8.5 && C.c[2] > b[2] - .15 && C.c[2] < b[5] + .15) this.rompe('Glass_' + p.slice(5), min(1, .45 + h * 1.6)); }
    // retrovisores
    for (const p of ['SideMirror_L', 'SideMirror_R']) { const c = cen(p); if (!c) continue; const h = hay(...c), lado = C.la > .5 && sign(C.n[0]) === -sign(c[0]) && abs(c[2] - C.c[2]) < C.S.a + .1 ? C.dv : 0, ya = this.torcida[p]; if (h > .055 || lado > (ya ? 2.2 : 6)) this.suelta(p, C); else if (h > .018 || lado > 2.2) this.pliega(p, C.mudo); }
    // cristales: el parabrisas se agrieta cuando se tuerce su marco o el golpe de frente es muy fuerte; los demás estallan al deformarse su hueco
    const M = this.marcos, ed = lunas && C.dv > 7 ? 1 : 0, w = ed * (max(0, (M.Glass_Windshield ?? 0) - .035) * 7 + (C.front && C.fr > .5 ? sm(.27, .60, C.tot) * .95 : 0)); if (w > .22) { const G = this.coche.mat.Glass?.userData.golpe; if (G && !this.rotas.Glass_Windshield) G.value[0].set(cl(C.c[0], -.45, .45) * .8 + .08 * (az_(5) - .5), m.cintura + (m.alto - m.cintura) * (.32 + .3 * az_(6)), min(1, w), 1 + az_(7) * 90); this.rompe('Glass_Windshield', min(1, w)); }
    if (ed) for (const p in M) if (p !== 'Glass_Windshield' && M[p] > (p === 'Glass_Rear' ? .085 : .075) && (C.fr > .5 || p === 'Glass_Rear' || p.endsWith('L') === C.n[0] < 0)) this.rompe(p, min(1, .50 + M[p] * 2.5));
    // ruedas: se tuercen y, en golpes muy fuertes de esquina, se arrancan
    if (this.o.ruedas !== false) for (const w of ['FL', 'FR', 'RL', 'RR']) { const sx = w[1] === 'L' ? 1 : -1, sz = w[0] === 'F' ? 1 : -1, h = [sx * m.W * .92, m.R, sz * m.eje + (C.fr > .5 ? sz * m.R * .7 : 0)], G = giro(K, C, h, .62, .35); if (G.d < .015) continue; const T = this.torcida['Wheel_' + w] ??= { x: 0, z: 0, conv: 0, caida: 0 }; T.x += G.T[0]; T.z += G.T[2]; T.conv = cl(T.conv + sx * sz * G.d * (C.fr > .5 ? -1.0 : 1.2) * (.7 + .6 * az_(8)), -.42, .42); T.caida = cl(T.caida + sx * G.d * .9, -.30, .30); if (G.d > .30 && C.dv > 17) this.suelta('Wheel_' + w, C); else this.rueda(w); }
    this.manda();
  }
  rueda(w) {
    const T = this.torcida['Wheel_' + w]; if (!T) return; const o = this.ligero ? this.coche.ruedas[w]?.parent : this.coche.pivotes['Wheel_' + w]; if (!o) return; o.userData.reposo ??= { p: o.position.clone(), q: o.quaternion.clone() }; const R = o.userData.reposo;
    o.position.set(R.p.x + T.x, R.p.y, R.p.z + T.z); o.userData.torcida = T; o.rotation.set(0, T.conv, T.caida); // convergencia y caída: quien dirija la rueda debe sumarlas
  }
  /** Descuadra una puerta en su hueco sin llegar a abrirla. */
  descuadra(p, d) { const o = this.coche.pivotes?.[p]; if (!o || this.sueltas.has(p)) return; const s = p.endsWith('L') ? 1 : -1, r = o.userData.reposo, a = min(.05, d * .22); o.position.set(r.p.x + s * min(.014, d * .10), r.p.y - min(.012, d * .08), r.p.z); this.torcida[p] = a; this.pose(p, this.coche.abiertas[p] ?? 0, a); }
  pose(p, t, caida = 0) { const o = this.coche.pivotes[p], u = o.userData; o.quaternion.copy(u.reposo.q).multiply(Q.setFromAxisAngle(V.fromArray(u.eje), t * u.tope * PI / 180)); if (caida) o.quaternion.multiply(Q.setFromAxisAngle(V.set(1, 0, 0), -caida * .5)); }
  /** Salta el cierre: la pieza queda abierta `t` y se balancea. */
  entreabre(p, t, mudo) {
    if (this.sueltas.has(p)) return; if (this.ligero) { if (this.torcida[p]) return; this.torcida[p] = t; const F = this.f.piezas?.[p]; if (F?.eje) this.mueve(p, F.pivote, EJE(...F.eje, t * F.tope * PI / 180)); return; }
    const o = this.coche.pivotes[p]; if (!o) return; if (p.startsWith('Door')) this.descuadra(p, .12); const c = this.colgando.find(q => q.p === p); if (c) { c.meta = max(c.meta, t); c.quieta = false; c.ya = mudo; } else this.colgando.push({ p, a: this.coche.abiertas[p] ?? 0, v: 2.2, meta: t, k: p === 'Hood' ? 60 : 30, c: 3.2, bis: true, ya: mudo }); if (mudo) this.mece(0);
  }
  /** Cuelga de un lado: gira alrededor del anclaje que aguanta. */
  cuelga(p, lado, s, ang, mudo) {
    if (this.sueltas.has(p)) return; if (this.torcida[p]) { const c = this.torcida[p]; c.meta = max(c.meta, ang); c.quieta = false; c.ya = mudo; if (mudo && !this.ligero) this.mece(0); return; } const m = this.m, b = this.caja[p], an = [-lado * m.W * .80, (b[1] + b[4]) / 2 + .08, s > 0 ? m.F - .45 : m.B + .45];
    if (this.ligero) { this.torcida[p] = { meta: ang }; this.mueve(p, an, EJE(0, 0, 1, -lado * ang).multiply(EJE(0, 1, 0, lado * s * ang * .5))); return; }
    const o = this.coche.pivotes[p]; if (!o) return; const c = { p, a: 0, v: 1.5, meta: ang, k: 70, c: 4, ancla: this.enPadre(o, an), eje: [0, 0, -lado], eje2: [0, lado * s, 0], ya: mudo }; this.torcida[p] = c; this.colgando.push(c); if (mudo) this.mece(0);
  }
  /** Arranca una pieza: sale despedida y rueda por el suelo. Los cristales y el retrovisor de una puerta se van con ella. */
  suelta(p, C = { n: [0, 0, 0], dv: 3 }) {
    if (this.sueltas.has(p) || !(this.caja[p] || p.startsWith('Wheel'))) return; this.sueltas.add(p); this.colgando = this.colgando.filter(q => q.p !== p);
    let o;
    if (this.ligero) { if (!p.startsWith('Wheel')) { this.saliendo ??= {}; this.saliendo[p] = { n: C.n, dv: C.dv, mudo: C.mudo, nc: this.golpes.length }; this.op('saca', p); return; } o = this.coche.ruedas[p.slice(6)]; if (!o) return; o.userData.padre = o.parent; } else { o = this.coche.pivotes[p]; if (!o) return; o.userData.padre = o.parent; }
    this.lanza(p, o, C, this.golpes.length);
  }
  /** Coche ligero: la pieza ya recortada por el Worker pasa a ser un objeto propio y desaparece del cuerpo. */
  saleLigera({ p, L }) {
    const b = this.caja[p], c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], o = new THREE.Group(), at = (x, s, z) => new THREE.BufferAttribute(x, s, z); o.position.fromArray(c); this.coche.raiz.add(o); o.userData.nueva = true;
    for (const { k, P, N, D } of L) {
      const q = this.mallas[k], t = q.trozos.find(t => t.pieza === p), g = new THREE.BufferGeometry(), a = q.g0.attributes, J = new Uint32Array(t.ni), I0 = q.g0.index.array; for (let i = 0; i < t.ni; i++) J[i] = I0[t.i + i] - t.v;
      g.setAttribute('position', at(P, 3)); g.setAttribute('normal', at(N, 4, true)); g.setAttribute('dano', at(D, 4, true)); for (const k in a) if (!g.attributes[k]) { const { array: A, itemSize: s, normalized: z } = a[k]; g.setAttribute(k, at(A.slice(t.v * s, (t.v + t.nv) * s), s, z)); } g.setIndex(at(J, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...c), 2);
      const me = new THREE.Mesh(g, q.malla.material); me.position.set(-c[0], -c[1], -c[2]); me.castShadow = true; o.add(me);
      if (!q.g) { q.g = new THREE.BufferGeometry(); for (const k in a) q.g.setAttribute(k, a[k]); q.g.setAttribute('dano', at(new Uint8Array(a.position.count * 4), 4, true)); q.g.setIndex(at(I0.slice(), 1)); q.g.boundingSphere = q.g0.boundingSphere ?? new THREE.Sphere(new THREE.Vector3(0, .7, 0), 9); q.prestada = true; }
      q.g.index.array.fill(0, t.i, t.i + t.ni); q.g.index.needsUpdate = true; if (q.malla.geometry !== q.g) q.malla.geometry = q.g;
    } const C = this.saliendo[p]; this.lanza(p, o, C, C.nc);
  }
  lanza(p, o, C, nc) {
    const raiz = this.coche.raiz, de = x => typeof x === 'function' ? x() : x, mundo = de(this.o.mundo) ?? raiz.parent;
    o.userData.local ??= { p: o.position.clone(), q: o.quaternion.clone() }; raiz.updateWorldMatrix(true, true); (mundo ?? raiz).attach(o);
    const R = raiz.getWorldQuaternion(new THREE.Quaternion()), a = (i, k) => (AZAR[(nc * 53 + p.length * 17 + i) & 4095] - .5) * k, b = this.caja[p] ?? [-.2, 0, -.2, .2, .5, .2], out = V.set((b[0] + b[3]) / 2 * .8, 0, sign(b[2] + b[5]) * .4), vel = new THREE.Vector3(out.x * 1.4 - C.n[0] * C.dv * .16 + a(1, 1), 1.3 + a(2, 1.2) + C.dv * .06, out.z * 1.6 - C.n[2] * C.dv * .16 + a(3, 1)).applyQuaternion(R);
    const w0 = de(this.o.velocidad); if (w0) vel.add(w0); if (C.mudo) o.visible = false; this.volando.push({ p, o, quieto: !!C.mudo, plano: this.o.plano?.(), v: vel, w: new THREE.Vector3(a(4, 9), a(5, 5), a(6, 9)), local: this.esquinas(o), t: 0 }); this.o.alSoltar?.(p, o);
  }
  esquinas(o) { const L = [], inv = M4.copy(o.matrixWorld).invert().clone(), b = new THREE.Box3(); o.traverse(q => { if (!q.isMesh) return; const P = q.geometry.attributes.position, n = P.count, I = q.geometry.index, k = max(1, floor(I.count / 260)), T = inv.clone().multiply(q.matrixWorld); for (let i = 0; i < I.count; i += k) { V.fromBufferAttribute(P, I.getX(i)).applyMatrix4(T); b.expandByPoint(V); } }); for (let i = 0; i < 8; i++) L.push(new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)); return L; }

  /** Lo que cuelga o ha quedado entreabierto se balancea hasta pararse. */
  mece(dt) {
    for (const c of this.colgando) { if (c.quieta) continue; if (c.ya) { c.a = c.meta; c.v = 0; c.ya = false; } else c.v += (c.k * (c.meta - c.a) - c.c * c.v) * dt; c.a += c.v * dt; if (abs(c.v) < .004 && abs(c.meta - c.a) < .002) { c.a = c.meta; c.quieta = true; } const o = this.coche.pivotes[c.p];
      if (c.bis) { if (c.a < 0) { c.a = 0; c.v = abs(c.v) * .3; } this.coche.abiertas[c.p] = c.a; this.pose(c.p, c.a, typeof this.torcida[c.p] === 'number' ? this.torcida[c.p] : 0); }
      else { const r = o.userData.reposo; Q.setFromAxisAngle(V.fromArray(c.eje), c.a); o.quaternion.copy(Q).multiply(Q.setFromAxisAngle(V.fromArray(c.eje2), c.a * .5)).multiply(r.q); V.copy(r.p).sub(V2.fromArray(c.ancla)).applyQuaternion(o.quaternion).add(V2); o.position.copy(V); } }
  }
  /** Cada fotograma: recoge lo que ya está calculado y mueve lo que cuelga o rueda por el suelo. No reserva memoria. */
  paso(dt) {
    if (this.enCurso || this.llega.length || this.cola.length) this.recoge(); dt = min(dt, .05); this.mece(dt);
    for (const s of this.volando) {
      if (s.quieto) continue; s.t += dt; s.v.y -= 9.8 * dt; s.o.position.addScaledVector(s.v, dt); const w = s.w.length(); if (w > 1e-4) s.o.quaternion.premultiply(Q.setFromAxisAngle(V.copy(s.w).divideScalar(w), w * dt));
      let y = 1e9; for (const e of s.local) { V.copy(e).applyQuaternion(s.o.quaternion); if (V.y < y) { y = V.y; V2.copy(V); } } const suelo = s.plano ? s.plano.p.y - (s.plano.n.x * (s.o.position.x - s.plano.p.x) + s.plano.n.z * (s.o.position.z - s.plano.p.z)) / s.plano.n.y : this.o.suelo?.(s.o.position.x, s.o.position.z) ?? this.coche.raiz.position.y, h = s.o.position.y + y - suelo;
      if (h < 0) { s.o.position.y -= h; if (s.v.y < 0) s.v.y *= -.22; const r = exp(-dt * 7); s.v.x *= r; s.v.z *= r; s.w.multiplyScalar(exp(-dt * 6)); s.w.x += V2.z * -14 * dt; s.w.z += V2.x * 14 * dt; if (s.t > 1.2 && s.v.lengthSq() < .02 && s.w.lengthSq() < .25) s.quieto = true; if (s.t > 5) s.quieto = true; }
    }
  }
  /** Lo que ya se había soltado desaparece de la pista; al coche le sigue faltando. */
  recoge_restos() { for (const s of this.volando) { s.o.visible = false; s.quieto = true; } }
  /** Todo como de fábrica. */
  repara() {
    this.epoca++; this.puerto.envia({ t: 'repara', c: this.c, e: this.epoca }); for (const s of this.volando) { const o = s.o; o.visible = true; if (o.userData.nueva) { o.removeFromParent(); o.traverse(q => q.isMesh && q.geometry.dispose()); } else { o.userData.padre.add(o); o.position.copy(o.userData.local.p); o.quaternion.copy(o.userData.local.q); delete o.userData.local; } }
    for (const q of this.mallas) { q.malla.geometry = q.g0; if (q.prestada) { q.g.deleteAttribute('position'); q.g = null; q.prestada = false; } else if (this.ligero && q.g) { q.g.index.array.set(q.g0.index.array); q.g.index.needsUpdate = true; } }
    const piv = this.ligero ? Object.values(this.coche.ruedas).map(o => o?.parent) : Object.values(this.coche.pivotes); for (const o of piv) if (o?.userData.reposo) { o.position.copy(o.userData.reposo.p); o.quaternion.copy(o.userData.reposo.q); delete o.userData.torcida; }
    this.limpio(); if (this.coche.abiertas) for (const k in this.coche.abiertas) this.coche.pon(k, 0);
  }
  /** Al quitar el coche de la escena. */
  suelta_todo() { this.repara(); this.puerto.envia({ t: 'borra', c: this.c }); delete this.puerto.oyentes[this.c]; for (const q of this.mallas) q.g?.dispose(); }
  /** Lista de golpes para guardar la partida o para repetirlos en otro nivel de detalle. */
  estado() { return this.golpes.map(g => ({ ...g })); }
  carga(L) { this.repara(); for (const g of L) g.roce ? this.roce(g) : this.golpe(g); }
}

/** Golpe equivalente a las diez zonas de la física (0 del. izq., 1 delante … 9 lateral izq.), para partidas guardadas que solo tienen los números. `r[i]` 0..1. */
export function desdeZonas(r, m) {
  const W = m.ancho / 2, E = m.batalla / 2, L = []; const P = [[-.6, 0], [0, 0], [.6, 0], 0, 0, [.6, 1], [0, 1], [-.6, 1]];
  r.forEach((v, i) => { if (v < .04) return; if (i < 3 || (i > 4 && i < 8)) { const [x, t] = P[i]; L.push({ punto: [-x * W, .5, t ? m.zaga : m.morro], direccion: [0, 0, t ? 1 : -1], dv: 1.1 + v * 14, forma: { tipo: 'coche', a: i === 1 || i === 6 ? .5 : .3 } }); } else { const s = i < 5 ? -1 : 1; L.push({ punto: [s * W, .55, (i === 3 || i === 9 ? .55 : -.55) * E], direccion: [-s, 0, 0], dv: 1.1 + v * 13, forma: { tipo: 'coche', a: .45 } }); } }); return L;
}
