// Lancia Delta HF Integrale Evoluzione (1991-1992), 5 puertas. Contornos leídos sobre fotos reales (medidas en metros).
import * as THREE from 'three';
import { meshField, smooth, lerp } from './body.js';
import { ST, LENS, circle, widthOf, windowCut, tailLamp, headLamp, Z0, rectP } from './common.js';

const face = [[Z0, .748, 1], [.700, .738, 1], [.728, .700], [.728, .575, 1], [Z0, .566, 1]];                 // marco negro de los cuatro faros
const grille = [[Z0, .735, 1], [.330, .731, 1], [.322, .583, 1], [Z0, .578, 1]];
const slot = [[.300, .520, 1], [.728, .523, 1], [.722, .458, 1], [.300, .452, 1]];                              // rendijas del paragolpes, con el intermitente al final
const mouth = [[Z0, .385, 1], [.560, .385, 1], [.520, .292, 1], [Z0, .286, 1]];
const tail = [[.520, .812, 1], [.700, .800, 1], [.722, .560, 1], [.522, .556, 1]];
const doorF = [[.455, .872, 1], [.150, 1.262, 1], [-.236, 1.284, 1], [-.236, .884, 1]];
const doorR = [[-.292, .886, 1], [-.292, 1.285, 1], [-.800, 1.272, 1], [-.852, .902, 1]];
const quarter = [[-.888, .903, 1], [-.838, 1.270, 1], [-.905, 1.265, 1], [-1.145, .914, 1]];
const sq = (x, y, z, cx, cy, cz, a, b, c, r) => { const qx = Math.abs(x - cx) - a + r, qy = Math.abs(y - cy) - b + r, qz = Math.abs(z - cz) - c + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; };

export const DELTA = {
  id: 'delta', name: 'Lancia Delta', year: 1992, color: '#c4100d', axle: 1.240, halfWidth: .882, wheelR: .294, tyreW: .205, track: .751, rimR: .203, rim: { n: 16, w0: .0085, w1: .0125, pinch: .001, crown: .010, hub: .062, paint: 1 }, beltY: .85,
  arch: [{ x: 1.240, y: .30, rx: .345, ry: .340 }, { x: -1.240, y: .30, rx: .345, ry: .340 }], lampX: 1.62, lampY: .56, lampTop: .76,
  length: 3.898, height: 1.365, engine: { mass: 1300, cg: .53 },
  profile: [[1.88, .215, 1], [1.965, .245], [1.988, .30], [1.992, .42], [1.982, .535], [1.955, .553], [1.940, .60], [1.920, .730], [1.895, .762], [1.60, .822], [1.25, .876], [.93, .918], [.80, .965], [.55, 1.155], [.39, 1.272], [.28, 1.318], [0, 1.350], [-.35, 1.362], [-.75, 1.352], [-1.06, 1.322], [-1.14, 1.290], [-1.30, 1.165], [-1.52, .985], [-1.70, .845], [-1.745, .805], [-1.765, .70], [-1.785, .560], [-1.845, .540], [-1.880, .50], [-1.882, .38], [-1.850, .285], [-1.76, .262, 1]],
  warp(x, y, t) { return t ** 3 * (smooth(.1, 1.75, x) * lerp(.20, .12, smooth(.50, .72, y)) + smooth(.98, 1.2, y) * smooth(-.1, .5, x) * .05 - smooth(-.7, -1.65, x) * lerp(.18, .11, smooth(.88, 1.2, y))); },
  crown: (x, y) => smooth(.70, .92, y) * (.030 + .018 * smooth(1.1, 1.30, y)),
  WB: .822, plan: [[-1.88, .93], [-1.6, .965], [-1.2, .99], [-.6, 1], [0, 1], [.7, 1], [1.2, .99], [1.6, .965], [2, .93]], planTop: [[-1.88, .86], [-1.5, .91], [-1, .96], [-.3, .995], [.3, .995], [1, .965], [2, .93]],
  sect: [[.15, .94], [.24, .965], [.36, .985], [.52, 1], [.66, 1], [.76, .985], [.83, .960], [.875, .930], [.96, .895], [1.06, .850], [1.18, .795], [1.28, .745], [1.36, .69]], belt: [[-1.8, .915], [-.4, .888], [.7, .868], [1.8, .80]], belt0: .875, flare: [.056, .005, .185],
  round: (x, y) => lerp(lerp(.07, .13, smooth(.28, .55, y)), .10, smooth(.95, 1.2, y)),
  feat: [
    { view: 'front', pts: face, d: -.020, soft: .008, raw: 1 }, { view: 'front', pts: slot, d: -.022, soft: .008, raw: 1 }, { view: 'front', pts: mouth, d: -.030, soft: .010, raw: 1 },
    { view: 'rear', pts: rectP(-.1, .600, .310, .770), d: -.014, soft: .010, raw: 1 },
    { view: 'top', pts: [[.99, -.05, 1], [.99, .40], [1.10, .47], [1.42, .45], [1.56, .36], [1.60, .15], [1.60, -.05, 1]], d: .020, soft: .050 },
    { view: 'side', pts: [[-.105, .795, 1], [-.105, .748, 1], [-.205, .748, 1], [-.205, .795, 1]], d: -.012, soft: .010, raw: 1 }, { view: 'side', pts: [[-.945, .815, 1], [-.945, .768, 1], [-1.045, .768, 1], [-1.045, .815, 1]], d: -.012, soft: .010, raw: 1 },
  ],
  zones: [{ view: 'front', pts: [[Z0, .775, 1], [.76, .765, 1], [.76, .545, 1], [Z0, .545, 1]], to: 'front', raw: 1, g: .004 }, { view: 'rear', pts: tail, to: 'rear', raw: 1 }, { view: 'rear', pts: [[Z0, 1.31], [.50, 1.29], [.62, .90], [Z0, .88]], to: 'rear', raw: 1 }],
  draw(D) {
    windowCut(D, 'top', [[.852, Z0, 1], [.846, .25], [.815, .50], [.765, .650], [.58, .628], [.44, .598], [.335, .560], [.345, .30], [.350, Z0, 1]], .020);
    D.fill('top', [[.925, Z0, 1], [.918, .30], [.885, .52], [.815, .690], [.785, .680], [.832, .50], [.862, .25], [.868, Z0, 1]], ST.black);
    windowCut(D, 'rear', [[Z0, 1.245, 1], [.30, 1.242], [.452, 1.232], [.492, 1.10], [.536, .945], [.47, .925], [.25, .922], [Z0, .922, 1]], .018);
    // marcos negros y cristales laterales
    D.fill('side', [[.505, .860, 1], [.165, 1.282, 1], [-.236, 1.305, 1], [-.80, 1.294, 1], [-.915, 1.284, 1], [-1.185, .905, 1], [-.85, .888, 1], [-.236, .868, 1]], ST.rubber, { raw: true, grow: .004 });
    for (const w of [doorF, doorR, quarter]) D.fill('side', w, ST.glass, { n: 2 });
    D.fill('side', [[.530, .858, 1], [.470, .935, 1], [.415, .935, 1], [.415, .868, 1]], ST.black, { raw: true });
    for (let i = 0; i < 3; i++) { const o = .052 + i * .026; D.line('side', [[-.965 - o, 1.225, 1], [-1.185 - o, .925, 1]], .008, ST.dark, { cap: 'butt' }); } // branquias del montante
    // frente
    D.fill('front', face, ST.black, { raw: true, grow: .003 }); D.fill('front', grille, ST.dark, { raw: true }); D.fill('front', slot, ST.dark, { raw: true, grow: .003 }); D.fill('front', mouth, ST.dark, { raw: true, grow: .004 });
    D.fill('front', [[.600, .372, 1], [.690, .372, 1], [.680, .312, 1], [.596, .306, 1]], ST.dark, { raw: true });
    // bajos y zaga
    D.fill('rear', rectP(Z0, .604, .305, .766), ST.black, { raw: true }); D.fill('rear', rectP(Z0, .395, .070, .435), ST.dark, { raw: true });
    // juntas
    D.gap('front', [[Z0, .553], [.40, .553], [.76, .553]]); D.gap('front', [[Z0, .756], [.35, .755], [.70, .748]]);
    D.gap('top', [[1.860, .690], [1.60, .700], [1.25, .708], [.95, .712], [.86, .700]], { only: ['top'] });
    D.gap('side', [[.545, .900], [.605, .850], [.622, .70], [.622, .45], [.610, .318]]); D.gap('side', [[.610, .318], [.2, .314], [-.268, .316], [-.79, .322]]); D.gap('side', [[-.268, .316], [-.268, .60], [-.264, 1.300]]);
    D.gap('side', [[-.905, 1.292], [-1.140, .905], [-1.128, .830], [-1.060, .715], [-.920, .610], [-.835, .470], [-.79, .322]]); D.gap('side', [[.475, .885], [.155, 1.300], [-.25, 1.322], [-.905, 1.296]]);
    D.gap('side', [[-1.60, .553], [-1.86, .553]]); D.gap('rear', [[Z0, .553], [.45, .553], [.80, .553]]); D.gap('rear', [[.600, .905], [.560, .840], [.500, .826]]); D.gap('rear', [[.500, .826], [.503, .555]]);
    D.gap('side', circle(-1.360, .800, .062, 24), { closed: true, w: .0035 }); D.gap('top', [[.33, .575], [-.2, .600], [-.7, .592], [-1.08, .565]], { only: ['top'], w: .008 });
    // pliegue de cintura y nervio de las aletas
    D.crease('side', [[1.80, .700], [1.2, .755], [.60, .765], [0, .772], [-.8, .785], [-1.65, .800]], .030, .0026, { only: ['side'] }); D.crease('side', [[.60, .395], [0, .392], [-.78, .398]], .022, .0022, { only: ['side'] });
    // pilotos: intermitente arriba, rojo y blanco
    tailLamp(D, 'rear', tail, [{ pts: [[.530, .802, 1], [.692, .791, 1], [.699, .725, 1], [.530, .727, 1]], st: LENS.orange, o: { raw: true } }, { pts: [[.530, .718, 1], [.700, .716, 1], [.708, .640, 1], [.531, .640, 1]], st: LENS.red, o: { raw: true } }, { pts: [[.531, .631, 1], [.620, .631, 1], [.620, .567, 1], [.532, .566, 1]], st: LENS.white, o: { raw: true } }, { pts: [[.628, .631, 1], [.708, .631, 1], [.713, .570, 1], [.628, .568, 1]], st: LENS.red, o: { raw: true } }], { raw: true });
    for (const [z, r] of [[.620, .080], [.432, .072]]) headLamp(D, 'front', circle(z, .656, r, 36), [{ pts: circle(z, .656, r, 36), st: { color: '#d4d9dd', metal: .88, rough: .16 }, o: { raw: true } }, { pts: circle(z, .656, r * .30, 24), st: { color: '#eef1f3', metal: .9, rough: .1 }, o: { raw: true } }]);
  },
  trim(T) {
    // calandra: barrotes verticales, marco rojo y escudo
    for (let i = 0; i < 15; i++) { const z = .062 + i * .0185; T.ribbon('front', [[z, .588], [z, .724]], .0034, .010, 'black', { n: 6 }); }
    T.ribbon('front', [[.058, .727, 1], [.324, .724, 1], [.317, .588, 1], [.074, .584, 1]], .0042, .014, 'ribete', { n: 60 }); T.ribbon('front', [[.058, .727, 1], [.026, .640], [.074, .584, 1]], .0042, .014, 'ribete', { n: 20 });
    T.slab('front', [[-.038, .738, 1], [.038, .738, 1], [.039, .676], [.022, .626], [0, .606], [-.022, .626], [-.039, .676]], .018, 'chrome', { single: 1, plane: [0, .66] });
    for (const [z, r] of [[.620, .080], [.432, .072]]) T.slab('front', circle(z, .656, r + .009, 40), .010, 'chrome', { raw: true, holes: [circle(z, .656, r - .001, 40)] });
    // paragolpes: intermitentes, matrícula y lamas inferiores
    T.slab('front', [[.595, .512, 1], [.720, .514, 1], [.715, .466, 1], [.595, .463, 1]], .012, 'lensO', { raw: true });
    for (const y of [.312, .336, .360]) T.ribbon('front', [[-.545, y], [0, y], [.545, y]], .0055, .018, 'paint', { single: 1, n: 50 }); for (const z of [.14, .30, .44]) T.ribbon('front', [[z, .292], [z, .380]], .0035, .016, 'paint', { n: 8 });
    T.slab('front', [[.608, .365, 1], [.682, .365, 1], [.674, .318, 1], [.604, .313, 1]], .008, 'lensW', { raw: true });
    // capó: salidas de aire con lamas
    for (const [x0, x1, a, b] of [[1.30, 1.42, .200, .385], [1.46, 1.535, .090, .300]]) for (let i = 0; i < 4; i++) { const x = x0 + (x1 - x0) * (i + .5) / 4; T.ribbon('top', [[x, a], [x, b]], (x1 - x0) * .085, .006, 'vent', { n: 14 }); }
    // aletas ensanchadas: salida de aire tras la rueda delantera
    T.slab('side', [[.742, .735, 1], [.775, .735, 1], [.792, .610, 1], [.770, .560, 1], [.742, .560, 1]], .005, 'vent', { raw: true }); for (const y of [.595, .635, .675, .712]) T.ribbon('side', [[.746, y], [.778, y]], .0045, .011, 'black', { n: 8 });
    T.slab('side', circle(1.60, .640, .020, 20, .014), .008, 'lensO', { raw: true });
    for (const x of [-.155, -.995]) { const y = x < -.5 ? .792 : .772; T.slab('side', rectP(x - .046, y - .020, x + .046, y + .020), .005, 'black', { raw: true }); T.ribbon('side', [[x - .036, y + .006], [x + .036, y + .006]], .0085, .012, 'black', { n: 10 }); }
    T.ribbon('side', [[.880, .292], [.3, .288], [-.3, .288], [-.880, .292]], .026, .026, 'paint', { n: 60 });
    // alerón regulable en lo alto del portón
    const f = (x, y, z) => { const t = Math.min(1, Math.abs(z) / .56), a = x + 1.165 - .050 * t * t, b = y - 1.350 + .030 * t * t - a * .16; let d = Math.hypot(Math.max(0, Math.abs(a) - .085), Math.max(0, Math.abs(b) - .010 * (1 - .5 * smooth(0, -.085, a)), 0)) - .006; d = Math.max(d, Math.abs(z) - .575); const l = sq(x, y, Math.abs(z), -1.135, 1.300, .548, .070, .050, .016, .012); const h = .03, k = Math.max(h - Math.abs(d - l), 0) / h; return Math.min(d, l) - k * k * h / 4; };
    const m = meshField(f, [-1.31, 1.22, -.62, -1.02, 1.42, .62], .012, false, .003), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.N, 3)); g.setIndex(m.T); T.put(g, 'paint', 0);
    T.slab('rear', rectP(-.062, .578, .062, .598), .006, 'black', { raw: true, single: 1 });
  },
  lamps: { front: [{ p: [1.90, .656, .620], r: .066, back: -.006 }, { p: [1.92, .656, .432], r: .060, back: -.006 }], bucket: .07 }, lampWall: '#4b5157',
  mirror: [.470, .872, .800], mirrorPaint: true, mirrorShape: [1.05, 1.02, .82, .020, .004], plate: '7204 DHF', panels: [.553, .553, .700, [.76, .74, .70]], plateF: [2.0, .470], plateR: [-1.78, .688], plateRtilt: .06, exhaust: [-1.8207, .309, -.5727],
  externo: { third: [-1.190, 1.232], plateF: [2.012, .448, -.05, 1], plateR: [-1.832, .752, 0, 0], words: [['#integrale', .150, .042, -1.8365, .612, .46, 0, 0, 'italic 700 92px Arial'], ['#HF', .110, .034, -1.8365, .612, -.46, 0, 0, 'italic 900 108px Arial']] },
  badges: [['delta', 'front', 0, .674, .068, .118, .0225], ['#HF', 'front', .245, .612, .13, .036, .014, 'italic 900 108px Arial'], ['#integrale', 'rear', .400, .580, .17, .042, .003, 'italic 700 92px Arial'], ['delta', 'rear', 0, .815, .050, .064, .004]],
  shelfX: -1.30, cowl: .880, rwiper: [.02, -.36, .945, .985], antenna: [-.95, 1.330, 1.15], third: .905, thirdOut: .006, eye: [-.20, 1.130, -.345], rug: 1.50, dash: { x: .425, y: .885 }, bonnetCam: [.80, 1.120],
};
DELTA.width = widthOf(DELTA);
