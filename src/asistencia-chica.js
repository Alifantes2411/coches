// Asistencia para donde no cabe la furgoneta: moto sanitaria y grúa pequeña con su brazo, para calles estrechas y carreteras con el muro pegado. Las coloca asistencia3d.js.
import * as THREE from 'three';
const PI = Math.PI, NEGRO = '#17181b', GOMA = '#141416', ACERO = '#b9bec3', CRISTAL = '#0b1218', FARO = { r: .15, e: .25 };
/** Lo que ocupa cada vehículo (m desde su centro): hacia delante, hacia atrás y a cada lado; `e`, a qué distancia de la barrera se prueba; `luz`, dónde lleva las luces y cómo son de grandes. */
export const TALLA = {
  furgon: { del: 3.6, tras: 4.6, medio: 1.25, bache: .55, e: [1.75, 2.4, 3.2, 4.4, 6, 8, 10.5], luz: [[.6, 2.55, .45, 1]] },
  grua: { del: 2.05, tras: 2.0, medio: .8, bache: .4, e: [1.12, 1.5, 2, 2.8, 3.8, 5.2, 7, 9], luz: [[.92, 1.92, .28, .62]] },
  moto: { del: 1.25, tras: 1.25, medio: .5, bache: .3, e: [.78, 1.05, 1.4, 1.9, 2.6, 3.6, 5, 7], luz: [[-.98, 1.42, .13, .34], [.70, .92, .17, .26]] },
};
TALLA.ambulancia = TALLA.asistencia = TALLA.furgon;
/** Qué se manda si no cabe lo de siempre. */
export const CHICA = { ambulancia: 'moto', asistencia: 'grua' };

/** Rueda de moto: goma redonda, llanta de radios y disco de freno, vista por los dos lados. */
function rueda(P, x, r, g) {
  P.at(x, r, 0, 0, () => { P.add(new THREE.TorusGeometry(r - g, g, 12, 32), GOMA, { r: .9 }); P.add(new THREE.TorusGeometry(r - g * 1.9, .016, 8, 28), '#2a2c30', { r: .35, m: .7 }); for (let k = 0; k < 10; k++) { const a = k * PI / 5; P.bar([0, 0, 0], [Math.cos(a) * (r - g * 1.8), Math.sin(a) * (r - g * 1.8), 0], .013, '#2a2c30', { r: .4, m: .7, n: 6 }); }
    for (const s of [-1, 1]) { const d = new THREE.RingGeometry(.075, .135, 26); if (s < 0) d.rotateY(PI); d.translate(0, 0, s * .062); P.add(d, ACERO, { r: .25, m: .9 }); } const b = new THREE.CylinderGeometry(.045, .045, .17, 14); b.rotateX(PI / 2); P.add(b, '#3a3d42', { r: .4, m: .7 }); });
}
/** Moto de sanitario: carenado, maletas con la cruz, cofre y luces azules en un mástil. `uv`: recuadro del rótulo «Ambulancia». */
export function moto(P, uv) {
  const B = '#f1f2f0', R = '#d8281f', Y = '#e6ee3a'; rueda(P, .80, .32, .062); rueda(P, -.70, .32, .078);
  for (const s of [-1, 1]) { P.bar([.80, .32, s * .11], [.58, .92, s * .10], .026, ACERO, { r: .25 }); P.bar([-.70, .32, s * .12], [-.16, .42, s * .13], .03, '#3a3d42', { m: .6 }); P.bar([-.62, .40, s * .14], [-.42, .80, s * .13], .022, NEGRO, { r: .5 }); } // horquilla, basculante y amortiguadores
  P.side([[.52, .60], [.96, .66], [1.0, .76], [.62, .74], [.46, .68]], -.085, .085, B, { r: .28, b: .02 }); // guardabarros
  P.side([[-.30, .30], [.36, .30], [.44, .48], [.34, .66], [-.28, .66]], -.17, .17, '#2b2e33', { r: .5, m: .5, b: .03 }); for (const s of [-1, 1]) { const c = new THREE.CylinderGeometry(.095, .085, .20, 16); c.rotateX(PI / 2); c.translate(.14, .42, s * .26); P.add(c, '#8d9298', { r: .4, m: .7 }); for (let k = 0; k < 4; k++) P.box(.04, .24, .33, .51, s * (.20 + k * .042) - .006, s * (.20 + k * .042) + .006, '#6d7277', { r: .5, m: .6, b: 0 }); } // motor con los dos cilindros a los lados
  P.side([[.18, .52], [.60, .50], [.80, .72], [.90, .92], [.70, 1.10], [.40, 1.06], [.12, .80]], -.245, .245, B, { r: .22, b: .10, s: 3 }); P.side([[-.12, .74], [.30, .76], [.44, 1.02], [.18, 1.08], [-.10, .92]], -.17, .17, B, { r: .22, b: .08, s: 3 }); // carenado y depósito
  P.side([[-.78, .80], [-.06, .74], [-.06, .88], [-.30, .87], [-.42, .95], [-.80, .97]], -.155, .155, NEGRO, { r: .85, b: .04, s: 3 }); // asiento de dos alturas
  P.face([.80, 1.02, .19], [.80, 1.02, -.19], [.56, 1.31, -.13], [.56, 1.31, .13], '#7f929c', { r: .06, m: .35 }); P.box(.80, .905, .80, .92, -.15, .15, '#eaf2f8', FARO); // parabrisas y faro
  for (const s of [-1, 1]) { P.bar([.42, 1.10, s * .10], [.26, 1.13, s * .38], .016, NEGRO, { r: .5 }); P.bar([.29, 1.125, s * .30], [.24, 1.13, s * .42], .024, GOMA, { r: .9 }); P.bar([.44, 1.12, s * .22], [.48, 1.26, s * .36], .01, NEGRO); P.box(.46, .50, 1.22, 1.32, s * .38 - .07, s * .38 + .07, NEGRO, { r: .35, b: .02 }); // manillar y retrovisores
    P.box(-1.0, -.42, .46, .82, s * .335 - .115, s * .335 + .115, B, { r: .3, b: .05, s: 3 }); P.plate(-.97, -.45, .47, .60, s * .452, s, '#ffffff', { r: .3, uv }); P.box(-.78, -.64, .64, .69, s * .452 - .004, s * .452 + .004, R, { b: 0 }); P.box(-.735, -.685, .60, .73, s * .452 - .004, s * .452 + .004, R, { b: 0 }); P.box(.30, .74, .72, .78, s * .247 - .004, s * .247 + .004, R, { r: .3, b: 0 }); P.box(.28, .72, .66, .71, s * .247 - .004, s * .247 + .004, Y, { r: .25, b: 0 }); P.bar([-.10, .30, s * .16], [-.98, .38, s * .17], .042, ACERO, { r: .22, n: 12, cap: 1 }); }
  P.box(-1.08, -.50, .94, .97, -.13, .13, NEGRO, { b: .01 }); P.box(-1.12, -.74, .96, 1.28, -.24, .24, B, { r: .3, b: .06, s: 3 }); P.box(-1.128, -1.118, 1.06, 1.18, -.18, .18, R, { b: 0 }); P.box(-1.128, -1.115, .99, 1.03, -.20, .20, '#a5100d', { r: .3, e: .2 }); P.bar([-1.0, 1.0, 0], [-1.0, 1.42, 0], .012, NEGRO); P.box(-1.09, -.88, 1.395, 1.425, -.24, .24, NEGRO, { b: .01 }); // cofre y barra de luces
  for (const s of [-1, 1]) P.bar([-.05, .34, s * .10], [-.16, .012, s * .22], .016, NEGRO, { r: .5 }); // caballete
}
/** Grúa pequeña de calle: cabina chata, caja baja con el brazo plegable, cadena y gancho, y patas de apoyo. `uv`: rótulo «Asistencia en pista». */
export function grua(P, uv) {
  const B = '#f1f2f0', N = '#f07a18', W = .68;
  P.side([[.62, .34], [1.86, .34], [1.93, .62], [1.86, 1.02], [1.60, 1.78], [1.48, 1.86], [.66, 1.86], [.62, 1.80]], -W, W, B, { r: .28, b: .08, s: 3 }); P.face([1.892, 1.05, W - .11], [1.892, 1.05, -W + .11], [1.655, 1.72, -W + .15], [1.655, 1.72, W - .15], CRISTAL, { r: .06, m: .35 }); // cabina y luna
  P.box(-1.90, .70, .42, .56, -.36, .36, NEGRO, { r: .6 }); P.box(-1.92, .56, .60, .70, -W, W, '#8d9298', { r: .55, m: .5, b: .02 }); // bastidor y piso de la caja
  for (const s of [-1, 1]) { P.plate(.76, 1.50, 1.08, 1.70, s * (W + .004), s, CRISTAL, { r: .06, m: .35 }); P.plate(.70, 1.80, .72, 1.0, s * (W + .004), s, '#ffffff', { r: .3, uv }); P.box(1.78, 1.94, .66, .84, s * .46 - .13, s * .46 + .13, '#eaf2f8', FARO); P.box(1.44, 1.54, 1.12, 1.36, s * (W + .11) - .06, s * (W + .11) + .06, NEGRO, { r: .4 }); // ventanas, faros y espejos
    for (const x of [1.24, -1.18]) { P.arch(x, .29, s * (W + .004), .29, s, .40, NEGRO); P.wheel(x, .29, s * (W - .09), .29, .18, s); } P.box(-1.92, .56, .70, .92, s * W - .025, s * W + .025, N, { r: .35, b: .01 }); P.plate(-1.85, .50, .71, .91, s * (W + .028), s, '#ffffff', { r: .3, uv }); P.box(-1.96, -1.90, .62, .80, s * .52 - .10, s * .52 + .10, '#a5100d', { r: .3, e: .2 }); // ruedas, laterales con el rótulo y pilotos
    P.box(.34, .46, .30, .42, s * .62 - .16, s * .62 + .16, N, { r: .4, b: .01 }); P.bar([.40, .36, s * .74], [.40, .02, s * .74], .035, ACERO, { r: .3 }); P.box(.31, .49, 0, .03, s * .74 - .08, s * .74 + .08, NEGRO, { r: .8, b: 0 }); } // patas de apoyo
  P.box(1.86, 1.96, .34, .52, -.62, .62, NEGRO, { r: .6 }); P.box(1.90, 1.945, .70, .80, -.28, .28, NEGRO, { r: .4 }); P.box(.74, 1.10, 1.86, 1.93, -.50, .50, NEGRO, { r: .5, b: .02 }); // parachoques, rejilla y puente de luces
  P.box(.12, .40, .70, 1.12, -.15, .15, N, { r: .35, b: .03 }); P.bar([.26, 1.12, 0], [.26, 1.72, 0], .085, N, { r: .35, m: .2, n: 12, cap: 1 }); P.bar([.26, 1.70, 0], [-1.05, 2.18, 0], .070, N, { r: .35, m: .2, n: 10, cap: 1 }); P.bar([-1.05, 2.18, 0], [-1.72, 1.98, 0], .052, N, { r: .35, m: .2, n: 10, cap: 1 }); P.bar([.20, 1.18, .09], [-.42, 1.90, .06], .032, ACERO, { r: .2, m: .9, n: 10 }); P.bar([-.70, 2.14, .06], [-1.34, 2.16, .05], .024, ACERO, { r: .2, m: .9 }); // columna, brazo y cilindros
  P.bar([-1.70, 1.97, 0], [-1.70, 1.34, 0], .010, '#4a4e53', { r: .4, m: .8 }); P.box(-1.75, -1.65, 1.25, 1.36, -.045, .045, '#e0b020', { r: .4 }); P.at(-1.70, 1.17, 0, 0, () => P.add(new THREE.TorusGeometry(.055, .015, 8, 16, PI * 1.5).rotateZ(PI * .85), ACERO, { r: .3, m: .9 })); // cadena y gancho
  P.at(-.75, .81, .30, .1, () => P.add(new THREE.TorusGeometry(.16, .075, 9, 20).rotateX(PI / 2), GOMA, { r: .92 })); P.box(-.35, .02, .70, .96, -.55, -.24, '#c3241d', { r: .35, b: .03 }); P.box(-1.45, -.95, .70, .78, -.50, -.12, '#cbbd9c', { r: .95, b: .03 }); // rueda, caja de herramientas y saco
}
