// Piezas del taller de tuning de la 1.22: más alerones, faldones, delanteras, traseras, capós, techos, faros y aletas. Los alerones y los faldones están modelados en Blender; las demás se generan a la medida de cada coche con las herramientas de tuning.js, tuning-mas.js y tuning-bajas.js.
import { anchoCola, fitAla, fitTapa, fitTira } from './piezas.js';
import { fitPaso } from './embellece.js';
const PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t;
/** `H`: las herramientas de los otros tres archivos. Devuelve las piezas por hueco, como MAKE. El principio del nombre importa: src/cars/encaja.js mide igual todas las que empiezan por «labio», «bajo», «difusor»… */
export function nuevasPiezas(H) {
  const { PART, Soup, sweep, plate, round, bumper, LABIO, sitio, sill, ends, foil, tilt, tube, disc3, disc, patch, roof, rearSkirt, lamps, pipesOf, smooth, clamp, make, along, cut, skin, slat, post, fin, blade, tope, tray, holeAtPipes, wing, endplate, strut, deckAt, vent, room, finita, hondo, piel, frente, escapes, libre, curva, hoja, aleta, orilla } = H;
  const F = PART.front, B = PART.rear, C = PART.hood, H0 = M => M.deck ? .09 : 0, half = M => M.T.spec.halfWidth, wide = M => M.edge.at(-1)[2], edge = (t, v) => smooth(0, .10, v) * smooth(0, .12, 1 - v) * smooth(0, .05, 1 - t);
  // ---------- alerones y faldones: modelados en Blender (tools/blender/tuning.py); aquí se dice por dónde van ----------
  const ala = id => (M, add) => fitAla(M, add, id), labio = id => (M, add) => fitTira(M, add, id, roof(M)), faldon = (id, y = .015) => (M, add) => fitTira(M, add, id, sill(M, M.yS + y), 0, .20);
  /** Faldón hondo: baja lo que deje el suelo y va por delante de los bajos que asoman. */
  const hondon = id => (M, add) => { const b = hondo(M, M.yS, .104), y = M.yS + .010; fitTira(M, add, id, orilla(M, () => b, y), y - b, .22); };
  const spoiler = {
    labiopicos: labio('labiopicos'), // borde de atrás en dientes
    labiopartido: labio('labiopartido'), // dos mitades altas con hueco en medio
    labiocuernos: labio('labiocuernos'), // casi plano en el centro y con las puntas levantadas
    labiovisera: labio('labiovisera'), // visera con ventanas abiertas
    bajodelta: ala('bajodelta'), // en flecha, se afila hacia las puntas
    bajoflotante: ala('bajoflotante'), // apoyado solo en las orillas
    gemelosuve: ala('gemelosuve'), // dos aletas inclinadas hacia fuera
    puentedoble: ala('puentedoble'), // un arco con otra ala encima
    ranurapersiana: ala('ranurapersiana'), // cuatro lamas en escalera
    onduladogaviota: ala('onduladogaviota'), // sube en el centro, baja y vuelve a subir
    ranuradoble: ala('ranuradoble'), // ala principal y dos alerillas
    biplano3: ala('biplano3'), // tres alas, una encima de otra
    gigantesubida: ala('gigantesubida'), // dos alas enormes, como en las subidas de montaña
  };
  const skirts = {
    sierra: faldon('sierra'), // canto en dientes
    triple: faldon('triple'), // tres hojas
    tiburon: faldon('tiburon'), // aletas que crecen hacia la rueda de atrás
    trestomas: faldon('trestomas', .022), // tres bocas con lamas
    canto: faldon('canto'), // borde levantado y tapa detrás
    tubolateral: faldon('tubolateral', .020), // escape a la vista con protector
    hpersiana: hondon('hpersiana'), // pared de lamas tumbadas
    hmuralla: hondon('hmuralla'), // pared lisa con costillas
    hturismo: hondon('hturismo'), // cajón de coche de turismos
    hondulado: hondon('hondulado'), // el borde de abajo sube y baja
  };
  // ---------- delanteras ----------
  const front = {
    frombos: frente('frombos', 1), // boca y esquinas con malla de rombos
    fgarras: frente('fgarras', 1), // tres garras curvas en cada esquina
    falaba: frente('falaba', 1), // un ala colgada delante del mentón
    fquilla: frente('fquilla', 1), // quilla en el centro y dos bocas inclinadas
    fcortinas: frente('fcortinas', 1), // cortinas de aire junto a la rueda y labio negro
    mostacho(M, add) { // labio que se levanta hacia las ruedas
      const S = new Soup(); sweep(S, bumper(M, 1, sitio(M, .012, .030), LABIO), t => { const e = smooth(.40, .78, t) * (1 - .30 * smooth(.90, 1, t)), w = .040 + .034 * e; return [[-.05, .030], [.002, .030], [.010, .016], [.012, .005], [w, .003 + .085 * e], [w + .005, .001 + .087 * e], [w + .003, -.006 + .080 * e], [.5 * w, -.008 + .010 * e], [-.07, -.010]]; }); add(S.mirror(), 'kit', F); },
    trespisos(M, add) { // labio y dos hojas cortas más en las esquinas
      const S = new Soup(), P = bumper(M, 1, sitio(M, .012, .030), LABIO); blade(S, P, 0, t => .040 + .024 * smooth(1, .7, t)); [.060, .108].forEach((h, i) => sweep(S, cut(bumper(M, 1, M.yF + .012 + h, [-.012, .012]), .60 + i * .04, .97, 22), t => { const w = .008 + (.050 - .008 * i) * smooth(0, .30, t) * (.6 + .4 * smooth(1, .75, t)); return [[-.03, .006], [w, .004], [w + .004, 0], [w, -.005], [-.03, -.007]]; })); for (const t of [.74, .88]) fin(S, P, t, [[-.02, 0], [.040, 0], [.036, .108], [-.02, .108]], .006); add(S.mirror(), 'kit', F); },
    splitterancho(M, add) { // hoja muy ancha con vallas de pie
      const S = new Soup(), P = bumper(M, 1, sitio(M, .010, .040), LABIO); blade(S, P, 0, t => .092 + .030 * smooth(.35, .75, t) * smooth(1, .88, t), .012, .040); for (const t of [.10, .24, .38, .52, .66]) fin(S, P, t, [[-.01, 0], [.088, 0], [.084, .014], [.010, .050], [-.01, .050]], .006); fin(S, P, .84, [[-.01, 0], [.106, 0], [.106, .040], [.064, .078], [-.01, .092]], .008); add(S.mirror(), 'kit', F); },
    dosbocas(M, add) { // dos bocas grandes separadas por un nervio, y otra en cada esquina
      const y = M.yF - .004, at = skin(M, 1, y, tope(M, 1, y, .160), (t, v) => .003 + .027 * edge(t, v), [[.045, .36, .22, .82], [.60, .74, .28, .78]], add, F, { lean: .03 }); if (!at) return; const S = new Soup(), D = new Soup(); for (let i = 1; i < 6; i++) post(D, at, .045 + i * .0525, .22, .82, -.014, .0026); slat(D, at, .050, .355, .52, -.012, .004); slat(S, at, .605, .735, .53); blade(S, bumper(M, 1, y + .012, LABIO), 0, t => .034 + .020 * smooth(1, .72, t)); add(D.mirror(), 'negro', F); add(S.mirror(), 'kit', F); },
    laminas(M, add) { // boca de lado a lado con lamas del color de la pieza
      const y = M.yF - .004, at = skin(M, 1, y, tope(M, 1, y, .165), (t, v) => .003 + .026 * edge(t, v), [[-1, .66, .20, .84]], add, F); if (!at) return; const S = new Soup(); for (const v of [.33, .46, .59, .72]) slat(S, at, 0, .652, v, -.003, .0055, .014); for (const t of [.22, .44]) post(S, at, t, .20, .84, -.010, .004); blade(S, bumper(M, 1, y + .012, LABIO), 0, t => .028 + .014 * smooth(1, .75, t)); add(S.mirror(), 'kit', F); },
    hcampeon(M, add) { // frontal entero de campeonato: boca central, tres cortes de pie y hoja con tapas
      const y = hondo(M, M.yF, .084), at = piel(M, 1, () => y, tope(M, 1, M.yF, .165), curva(.024, .022), [[-1, .40, .24, .72], [.58, .625, .26, .80], [.665, .71, .26, .80], [.75, .795, .26, .80]], add); if (!at) return; const S = new Soup(), D = new Soup(); hoja(S, at, 0, .955, 0, t => .066 + .032 * smooth(.2, .6, t) * smooth(1, .85, t), .014, .007); aleta(S, at, .925, [[-.03, .006], [.074, .006], [.074, .046], [.038, .082], [-.03, .090]], .010); for (const t of [.14, .28]) post(S, at, t, .24, .72, -.006, .006); for (const v of [.40, .56]) slat(D, at, 0, .395, v, -.013, .004); add(S.mirror(), 'kit', F); add(D.mirror(), 'negro', F); },
  };
  // ---------- traseras ----------
  const rear = {
    zrombos: frente('zrombos', -1, .110, .105), // esquinas de seis lados con malla de rombos
    zquillas: frente('zquillas', -1, .115, .105), // difusor negro con quillas curvas
    zala: frente('zala', -1, .095, .105), // ala baja de lado a lado
    zbranquias: frente('zbranquias', -1, .110, .105), // tres branquias altas en cada esquina
    zescamas: frente('zescamas', -1, .110, .105), // cuatro escalones montados unos sobre otros
    aletines(M, add) { // faldón con dos aletines en cada esquina
      rearSkirt(M, add, 0); const S = new Soup(); [.075, .150].forEach((h, k) => { const Q = cut(bumper(M, -1, M.yR + h), .62 + k * .03, .95, 14); sweep(S, Q.map((q, i) => ({ ...q, p: [q.p[0], q.p[1] - .010 + .040 * (1 - i / 14) ** 1.5, q.p[2]] })), t => { const w = (.070 - .010 * k) * Math.min(1, smooth(0, .40, t) + .15); return [[-.03, .006], [w * .7, .010], [w, .034], [w + .006, .033], [w + .003, .006], [w * .7, -.002], [-.03, -.007]]; }); }); add(S.mirror(), 'kit', B); },
    laminas(M, add) { // zaga con persianas a los lados
      const y = M.yR - .002, P = bumper(M, -1, y + .02), k = holeAtPipes(M, P), low = !M.T.spec.ev && M.T.spec.exhaust[1] > y + .02, at = skin(M, -1, y, tope(M, -1, y, .160), (t, v) => .003 + .025 * edge(t, v) * (low ? k(t) : 1), [[.56, .84, .20, .84]], add, B); if (!at) return; const S = new Soup(); for (const v of [.33, .46, .59, .72]) slat(S, at, .565, .835, v, -.003, .0055, .014); add(S.mirror(), 'kit', B); },
    cuchillasfinas(M, add) { // difusor de nueve cuchillas finas
      const { x, y, lo } = tray(M, add, .50), pipes = pipesOf(M.T.spec, M.tips), S = new Soup(); rearSkirt(M, add, .49); for (let i = 0; i < 5; i++) for (const s of i ? [1, -1] : [1]) { const z = s * i * .108, d = .012 * (4 - i); if (pipes.some(e => Math.abs(e - z) < .052 + anchoCola(M))) continue; plate(S, [[.004, y + .030], [-.030 - d, y + .004], [-.036 - d, y - .050], [.02, y - .066], [.34, lo - .004], [.40, lo + .016], [.18, y - .02]].map(([a, b]) => [a, Math.max(b, .105)]), (a, b, k) => [x + a, b, z + (k - .5) * .006]); } add(S, 'kit', B); },
    tunelescentral(M, add) { // un túnel ancho en medio, con las paredes abiertas y un ala entre ellas
      const { x, y, lo } = tray(M, add, .50), pipes = pipesOf(M.T.spec, M.tips), S = new Soup(), free = z => !pipes.some(e => Math.abs(e - z) < .052 + anchoCola(M)); rearSkirt(M, add, .49); for (const s of [1, -1]) { if (free(s * .25)) plate(S, [[.0, y + .034], [-.052, y + .010], [-.058, y - .052], [.03, y - .070], [.38, lo - .002], [.42, lo + .016], [.2, y - .01]].map(([a, b]) => [a, Math.max(b, .105)]), (a, b, k) => [x + a, b, s * (.25 - .07 * smooth(0, .40, a)) + (k - .5) * .013]); for (const z of [.37, .485]) if (free(s * z)) plate(S, [[-.010, y + .030], [-.024, y - .035], [.03, y - .052], [.36, lo], [.40, lo + .014], [.2, y - .01]].map(([a, b]) => [a, Math.max(b, .105)]), (a, b, k) => [x + a, b, s * z + (k - .5) * .008]); } if (free(.25) && free(-.25) && !pipes.some(e => Math.abs(e) < .24)) for (const [h, d] of [[-.016, .0], [-.046, .010]]) sweep(S, Array.from({ length: 13 }, (_, i) => ({ p: [x - .012 + d, Math.max(.118, y + h), -.25 + .50 * i / 12], o: [-1, 0, 0], u: [0, 1, 0] })), () => [[-.05, .004], [0, .008], [.034, .002], [.034, -.003], [-.05, -.006]]); add(S, 'kit', B); },
    hcostillas(M, add) { // zaga honda con costillas de lado a lado
      const y = hondo(M, M.yR, .130, .105), E = escapes(M), y1 = tope(M, -1, M.yR, .115), at = piel(M, -1, () => y, y1, curva(.012, .012), [], add, { cuts: E }); if (!at) return; const S = new Soup(), h = M.yR - y; for (let i = 0; i < 9; i++) { const t = .05 + i * .10; if (!E.some(e => t > e[0] - .025 && t < e[1] + .025)) aleta(S, at, t, [[-.04, .002], [.026, .002], [.030, h * .35], [.004, h + .020], [-.04, h + .020]], .011); } add(S.mirror(), 'kit', B); },
    hturismo(M, add) { // zaga de turismos: dos bocas altas en cada lado, hoja doble y tapas
      const y = hondo(M, M.yR, .132, .108), E = escapes(M), at = piel(M, -1, () => y, tope(M, -1, M.yR, .145), curva(.020, .022), [[.56, .68, .30, .80], [.73, .85, .30, .80]], add, { cuts: E }); if (!at) return; const S = new Soup(), pisa = E.some(e => e[2] < y + .060); for (const [a, b] of [[.565, .675], [.735, .845]]) for (const v of [.46, .63]) for (const [c, d] of libre(E, a, b, at(.7, v).p[1])) slat(S, at, c, d, v, -.004, .006); hoja(S, at, 0, .955, 0, t => .034 + .018 * smooth(1, .7, t), .014, .007); if (!pisa) hoja(S, at, .0, .955, .13, t => .018 + .012 * smooth(1, .7, t), .010); aleta(S, at, .94, [[-.05, .004], [.056, .004], [.056, .060], [.020, .096], [-.05, .096]], .010); add(S.mirror(), 'kit', B); },
  };
  // ---------- capós ----------
  /** Fondo oscuro de una boca que mira hacia delante, en `x`, de z = a a z = b y con la altura `t(z)`. */
  const boca = (M, D, x, a, b, t, n = 18) => { const y = z => M.top.at(x, z) ?? 1; for (let i = 0; i < n; i++) { const p = lerp(a, b, i / n), q = lerp(a, b, (i + 1) / n); D.quad([x - .016, y(p) - .002, p], [x - .016, y(q) - .002, q], [x - .016, y(q) + t(q), q], [x - .016, y(p) + t(p), p], [1, 0, 0]); } };
  const hood = {
    persiana(M, add) { // dos filas largas de lamas
      const q = room(M), [S, D] = vent(M, q.at(.16), Math.min(q.at(.84), q.f - .06), .21, .36, true, 9, .016); add(S.mirror(), 'kit', C); add(D.mirror(), 'dark', C); },
    redondas(M, add) { // dos salidas redondas con aspas
      const q = room(M), xc = q.at(.52), zc = .235, r0 = Math.min(.082, q.l * .16), S = new Soup(), D = new Soup(), e = r0 + .034; const y = (x, z) => (M.top.at(x, z) ?? 1); for (let i = 0; i < 28; i++) for (const [a, b, ha, hb, T] of [[0, r0, .003, .003, D], [r0 - .002, r0 + .004, .002, .015, S], [r0 + .004, r0 + .012, .015, .015, S], [r0 + .012, e, .015, -.002, S]]) { const g = i / 28 * 2 * PI, h = (i + 1) / 28 * 2 * PI, P = (w, r, d) => { const x = xc + Math.cos(w) * r, z = zc + Math.sin(w) * r; return [x, y(x, z) + d, z]; }; if (a) T.quad(P(g, a, ha), P(h, a, ha), P(h, b, hb), P(g, b, hb), [0, 1, 0]); else T.tri(P(g, 0, .003), P(g, b, hb), P(h, b, hb), [0, 1, 0]); } for (let i = 0; i < 6; i++) { const g = i / 6 * PI * 2; plate(S, [[.012, -.007], [r0, -.007], [r0, .007], [.012, .007]], (a, b, k) => { const x = xc + Math.cos(g) * a - Math.sin(g) * b, z = zc + Math.sin(g) * a + Math.cos(g) * b; return [x, y(x, z) + .005 + k * .006 + b * .3, z]; }); } disc(S, [xc, y(xc, zc) + .004, zc], .022, .010); add(S.mirror(), 'kit', C); add(D.mirror(), 'dark', C); },
    tomalarga(M, add) { // toma estrecha que recorre casi todo el capó
      const q = room(M), x1 = Math.min(q.at(.84), q.f - .06), x0 = q.c + .09, W = .085, T = .062, h = (x, z, u) => T * smooth(-.02, .62, u) * (1 - smooth(W - .028, W + .010, z)) - .0025 * smooth(W, W + .018, z) - .0004, S = new Soup(), D = new Soup(); patch(S, M, x0, x1, 0, W + .030, h, 40, 26); add(S.mirror(), 'kit', C); boca(M, D, x1, 0, W, z => h(x1, z, 1)); add(D.mirror(), 'dark', C); const L = new Soup(), y = z => M.top.at(x1, z) ?? 1; sweep(L, Array.from({ length: 19 }, (_, i) => { const z = W * i / 18; return { p: [x1, y(z) + h(x1, z, 1), z], o: [1, 0, 0], u: [0, 1, 0] }; }), () => [[-.03, .001], [-.004, .002], [.007, -.004], [.005, -.012], [-.03, -.012]], false); add(L.mirror(), 'kit', C); },
    canal(M, add) { // canal oscuro en el centro entre dos lomos
      const q = room(M), x0 = q.at(.14), x1 = Math.min(q.at(.88), q.f - .05), w = u => lerp(.150, .085, u), S = new Soup(), D = new Soup(); patch(S, M, x0, x1, .0, .235, (x, z, u) => { const m = w(u) + .030, e = smooth(0, .12, u) * smooth(0, .12, 1 - u); return .026 * e * smooth(.036, .006, Math.abs(z - m)) - (z < m - .020 ? .004 : .0045 * smooth(.030, .050, z - m)) - .0004; }, 54, 48); const n = 26, Y = (x, z) => (M.top.at(x, z) ?? 1) + .0028; for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { const a = lerp(.05, .95, i / n), b = lerp(.05, .95, (i + 1) / n), P = (u, v) => { const x = lerp(x0, x1, u), z = (w(u) + .006) * v; return [x, Y(x, z), z]; }; D.quad(P(a, j / 6), P(b, j / 6), P(b, (j + 1) / 6), P(a, (j + 1) / 6), [0, 1, 0]); } add(S.mirror(), 'kit', C); add(D.mirror(), 'dark', C); },
    bultos(M, add) { // dos lomos largos, uno a cada lado
      const q = room(M), S = new Soup(); patch(S, M, q.at(.05), q.at(.95), .08, .40, (x, z, u) => .034 * smooth(.120, .020, Math.abs(z - lerp(.255, .215, u))) * smooth(0, .22, u) * smooth(0, .34, 1 - u) - .004 * smooth(.108, .130, Math.abs(z - lerp(.255, .215, u))) - .0004, 54, 44); add(S.mirror(), 'paint', C); },
  };
  for (const id of ['hcobra', 'hfosas', 'hmalla', 'hresistencia', 'htrompetas', 'hflechas']) hood[id] = (M, add) => { const q = room(M); fitTapa(M, add, id, q.c + .045, q.f - .035, C); }; // modelados en Blender
  // ---------- techo, faros y aletas ----------
  const techo = {
    visera(M, add) { // visera sobre el parabrisas
      const x = M.roof[1] - .015, S = new Soup(), y = z => M.top.at(x - .03, z) ?? M.top.at(x - .03, .1) ?? 1.3; let W = .25; while (W < .62 && (M.top.at(x - .03, W + .03) ?? 0) > y(0) - .055) W += .01; sweep(S, Array.from({ length: 25 }, (_, i) => { const z = W * i / 24; return { p: [x - .035 * (z / W) ** 2, y(z), z], o: [1, 0, 0], u: [0, 1, 0] }; }), t => { const k = 1 - .45 * smooth(.70, 1, t); return [[-.070, .001], [-.045, .012], [.02, .020], [.165 * k, .008], [.172 * k, .002], [.163 * k, .000], [.02, .009], [-.02, -.006], [-.070, -.006]]; }); add(S.mirror(), 'kit', 0); },
    periscopio(M, add) { // toma alta y estrecha en el centro
      const x1 = M.roof[1] - .09, x0 = Math.max(M.roof[0] + .03, x1 - .46), W = .078, T = .115, h = (x, z, u) => T * smooth(-.02, .80, u) * (1 - smooth(W - .030, W + .010, z)) - .0025 * smooth(W, W + .018, z) - .0004, S = new Soup(), D = new Soup(); patch(S, M, x0, x1, 0, W + .028, h, 34, 26); add(S.mirror(), 'kit', 0); boca(M, D, x1, 0, W, z => h(x1, z, 1)); add(D.mirror(), 'dark', 0); },
    nervios(M, add) { // cuatro nervios a lo largo
      const S = new Soup(), a = M.roof[0] + .05, b = M.roof[1] - .05; for (const zc of [.13, .33]) patch(S, M, a, b, zc - .030, zc + .030, (x, z, u) => .014 * smooth(.024, .008, Math.abs(z - zc)) * smooth(0, .10, u) * smooth(0, .10, 1 - u) - .002 * smooth(.020, .030, Math.abs(z - zc)) - .0004, 40, 14); add(S.mirror(), 'kit', 0); },
  };
  for (const id of ['tbaca', 'ttabla', 'tfocos', 'tquillas', 'tconducto']) techo[id] = (M, add) => fitTapa(M, add, id, M.roof[0] + .04, M.roof[1] - .035); // modelados en Blender
  const lights = {
    ocho(M, add) { lamps(M, add, [.062, .186, .310, .434], .056, null); }, dobles(M, add) { lamps(M, add, [.36, .485], .050, M.yF + .09); },
    barra(M, add) { // barra de luces delante de la parrilla
      const m = M.T.ficha?.anclas?.matriculas?.del, y = m ? m[1] + .105 : M.yF + .24, W = .34, X = z => { let x = -9; for (let v = -.03; v <= .031; v += .015) x = Math.max(x, M.front.at(z, y + v) ?? -9); return x; }; let x = -9; for (let z = 0; z <= W; z += .04) x = Math.max(x, X(z)); x += .040; const S = new Soup(), G = new Soup(), R = new Soup(); sweep(S, [0, .5, 1].map(t => ({ p: [x, y, W * t], o: [1, 0, 0], u: [0, 1, 0] })), () => [[-.030, .018], [-.024, .024], [.014, .024], [.016, .020], [.016, -.020], [.014, -.024], [-.024, -.024], [-.030, -.018], [-.030, .018]]); const z = W * .70, x2 = Math.min(x - .02, X(z)); plate(R, [[x - .024, -.012], [x - .024, .012], [x2 - .012, .012], [x2 - .012, -.012]], (a, b, k) => [a, y + b, z + (k - .5) * .030]); for (let i = 0; i < 8; i++) disc3(G, [x + .0165, y, W * (i + .5) / 8.2], .0165, 1); add(S.mirror(), 'negro', F); add(R.mirror(), 'metal', F); add(G.mirror(), 'luz', F); },
  };
  const arches = {
    finas(M, add) { make.arches.anchas(M, add, 1, (k, e, out) => [[Math.max(-.05, out(.046 * k)) - .004, .046 * k], [Math.max(-.05, out(.040 * k)) + .003, .040 * k], [.013 * e, .028 * k], [.021 * e, .012], [.021 * e, .001], [.014 * e, -.004], [-.09, -.003]]); },
    bloque(M, add) { make.arches.anchas(M, add, 1.55, (k, e, out) => [[Math.max(-.06, Math.min(-.002, out(.098 * k))) - .004, .098 * k], [Math.max(-.05, out(.092 * k)) + .003, .092 * k], [.052 * e, .084 * k], [.060 * e, .074 * k], [.062 * e, .001], [.052 * e, -.004], [-.09, -.003]]); },
    ...Object.fromEntries(['mfina', 'mnegra', 'mdoble', 'mmetal', 'mlamas', 'mpernos', 'acaja', 'acapas', 'aremaches', 'apersiana', 'abranquias', 'aalerin'].map(id => [id, (M, add) => fitPaso(M, add, id)])), // embellecedores, modelados en Blender
  };
  return { front, skirts, rear, spoiler, hood, roof: techo, lights, arches };
}
